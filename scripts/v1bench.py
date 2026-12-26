#!/usr/bin/env python3
"""Benchmark a streaming OpenAI-compatible API using only Python 3's standard library."""
import argparse
import http.client as http
import json
import math
import os
import random
import re
import secrets
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from statistics import median
from threading import Barrier
from urllib.parse import urlsplit

clock = time.monotonic


def options():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog='''Examples:
  python3 v1bench.py http://localhost:8000/v1 --model NAME
  python3 v1bench.py http://localhost:8000/v1 --input 2048 --output 128 -c 1,2
  python3 v1bench.py http://localhost:8000/v1 --vllm --id-range 2000 28000

OPENAI_API_KEY is optional. Use HTTPS for remote APIs. Redirects are not followed.
Each level launches one simultaneous request per chat. Use an idle server for
server timings. Chat lengths depend on the tokenizer and chat template. Allow
room for both input and output in the context window. Requests may incur costs.''')
    p.add_argument('base', help='API base URL ending in /v1')
    p.add_argument('--model', help='default: auto-select the only model from /models')
    p.add_argument('--input', type=int, default=16384, help='input tokens (approximate in chat mode, default 16384)')
    p.add_argument('--output', type=int, default=512, help='output token limit (default 512)')
    p.add_argument('-c', '--concurrency', default='1,4,8', help='comma-separated levels (default 1,4,8)')
    p.add_argument('--timeout', type=float, default=180, help='socket timeout in seconds (default 180)')
    p.add_argument('--vllm', action='store_true', help='use /completions with exact token IDs, cache salt and forced output length')
    p.add_argument('--id-range', nargs=2, type=int, default=(2000, 28000), metavar=('LOW', 'HIGH'),
                   help='safe vocabulary interval for --vllm, HIGH excluded (default 2000 28000)')
    a = p.parse_args()
    try:
        a.levels = [int(x) for x in a.concurrency.split(',')]
        a.url = urlsplit(a.base.rstrip('/'))
        if not (a.url.scheme in ('http', 'https') and a.url.hostname and a.url.port != 0
                and a.url.username is None and not a.url.query and not a.url.fragment
                and a.url.path.endswith('/v1')):
            raise ValueError
    except ValueError:
        p.error('check the /v1 URL and comma-separated concurrency levels')
    if min(a.input, a.output, a.timeout, *a.levels) <= 0 or not math.isfinite(a.timeout):
        p.error('lengths, concurrency and timeout must be positive and finite')
    if not 0 <= a.id_range[0] < a.id_range[1]:
        p.error('require 0 <= LOW < HIGH')
    return a


@contextmanager
def request(a, path, data=None):
    # Direct connection to the supplied origin only. No proxy, redirect or URL joins.
    cls = http.HTTPSConnection if a.url.scheme == 'https' else http.HTTPConnection
    conn = cls(a.url.hostname, a.url.port, timeout=min(5, a.timeout) if path == '/metrics' else a.timeout)
    headers = {'Content-Type': 'application/json'}
    key = os.getenv('OPENAI_API_KEY')
    if key:
        if not key.isascii() or not key.isprintable():
            raise ValueError('invalid API key format')
        headers['Authorization'] = 'Bearer ' + key
    target = path if path == '/metrics' else a.url.path + path
    try:
        conn.request('POST' if data else 'GET', target, data, headers)
        with conn.getresponse() as response:
            yield response
    finally:
        conn.close()


def choose_model(a):
    with request(a, '/models') as r:
        if r.status != 200:
            raise ValueError(f'/models HTTP {r.status}; pass --model NAME')
        models = [m['id'] for m in json.load(r)['data']]
    if len(models) != 1:
        raise ValueError('pass --model NAME; available: ' + (ascii(models) if models else 'none'))
    return models[0]


WORDS = ('rain snow wind lake ice stone cloud river sun path tree field road hill sea sky '
         'light dark green blue cold warm red leaf sand wood grass fire dust air water earth '
         'bird fish rock land wave star moon day night deep high slow fast north south east west').split()


def payload(a, n, i, size, limit):
    d = dict(model=a.model, max_tokens=limit, stream=True)
    if a.include_usage:
        d['stream_options'] = {'include_usage': True}
    if a.vllm:
        rng = random.Random(137*n + i)
        d.update(prompt=[rng.randrange(*a.id_range) for _ in range(size)], min_tokens=limit,
                 ignore_eos=True, temperature=0, seed=42, add_special_tokens=False,
                 cache_salt=secrets.token_hex(16), return_token_ids=True)
    else:
        instruction = ('Write a detailed numbered list of 1000 distinct long sentences using the words above. '
                       'Start immediately and keep going until the output limit. Do not summarize.')
        words = random.choices(WORDS, k=max(1, size - 40))
        d['messages'] = [dict(role='user', content=' '.join(words) + '\n' + instruction)]
    return json.dumps(d).encode()


def stream(a, data, barrier):
    barrier.wait(timeout=a.timeout)
    start = clock()
    first = last = finish = None
    usage = {}
    ids = 0
    path = '/completions' if a.vllm else '/chat/completions'
    with request(a, path, data) as r:
        if r.status in (400, 422) and a.include_usage:
            raise UnsupportedOptions(f'HTTP {r.status}')
        if r.status != 200:
            raise ValueError(f'{path} HTTP {r.status}')
        for line in r:
            if not line.startswith(b'data:'):
                continue
            raw = line[5:].strip()
            if raw == b'[DONE]':
                break
            if not raw:
                continue
            event = json.loads(raw)
            if event.get('error'):
                raise ValueError('API returned a streaming error')
            usage.update(event.get('usage') or {})
            for c in event.get('choices') or []:
                finish = c.get('finish_reason') or finish
                delta = c.get('delta') or {}
                tokens = c.get('token_ids') or []
                ids += len(tokens)
                if tokens or c.get('text') or any(delta.get(k) for k in ('content', 'reasoning_content', 'reasoning')):
                    last = clock()
                    first = first or last
        else:
            if not finish:
                raise ValueError('stream ended without a finish reason or [DONE]')
    if first is None:
        raise ValueError('no content, reasoning or token IDs in stream')
    inp, out = usage.get('prompt_tokens'), usage.get('completion_tokens')
    cached = (usage.get('prompt_tokens_details') or {}).get('cached_tokens')
    return start, first, last, inp, out, cached, finish, ids


class UnsupportedOptions(ValueError):
    pass


P = 'request_prefill_time_seconds_'
D = 'request_decode_time_seconds_'
RUN, WAIT = 'num_requests_running', 'num_requests_waiting'
PROMPT, CACHE, PREEMPT = 'prompt_tokens_total', 'prompt_tokens_cached_total', 'num_preemptions_total'
REQUIRED = {P+'sum', D+'sum', D+'count', PROMPT, CACHE, PREEMPT, RUN, WAIT}
OPTIONAL = {P+'count', 'generation_tokens_total'}


def metrics(a):
    values, capacities = Counter(), set()
    try:
        with request(a, '/metrics') as r:
            if r.status != 200:
                return {}, None
            for line in r:
                m = re.match(r'^vllm:(\w+)(\{.*\})?\s+(\S+)', line.decode())
                if not m:
                    continue
                name, labels, value = m.groups()
                if name == 'kv_cache_size_tokens' and float(value).is_integer():
                    capacities.add(int(float(value)))
                if name in ('cache_config_info', 'cache_config'):
                    capacities.update(map(int, re.findall(r'\bkv_cache_size_tokens="(\d+)"', labels or '')))
                if name in REQUIRED | OPTIONAL:
                    values[name] += float(value)
    except (OSError, http.HTTPException, ValueError):
        return {}, None
    return values, capacities.pop() if len(capacities) == 1 else None


def server_rates(a, before, inputs, outputs, cached):
    n = len(inputs)
    if not REQUIRED <= before.keys() or before[RUN] or before[WAIT] or any(cached):
        return None
    for _ in range(25):
        after, _ = metrics(a)
        if set(after) != set(before):
            return None
        d = {k: after[k] - before[k] for k in before}
        if d[D+'count'] >= n:
            break
        time.sleep(.25)
    if (after[RUN] or after[WAIT] or d[CACHE] or d[PREEMPT] or d[D+'count'] != n
            or d.get(P+'count', n) != n or d[P+'sum'] <= 0 or d[D+'sum'] <= 0
            or not all(map(math.isfinite, d.values())) or not all(inputs) or not all(outputs)
            or d[PROMPT] != sum(inputs) or d.get('generation_tokens_total', sum(outputs)) != sum(outputs)):
        return None
    return sum(inputs)/d[P+'sum'], (sum(outputs)-n)/d[D+'sum']


def fmt(x):
    return 'n/a' if x is None else f'{x:.2f}'


def batch(a, n, size, limit, warm=False):
    bodies = [payload(a, n, i, size, limit) for i in range(n)]
    barrier = Barrier(n)
    before, capacity = metrics(a) if a.metrics else ({}, None)
    if capacity and not a.capacity:
        print(f'kv_cache_size_tokens={capacity}')
        a.capacity = capacity
    with ThreadPoolExecutor(n) as pool:
        rows = list(pool.map(lambda body: stream(a, body, barrier), bodies))
    starts, firsts, lasts, inputs, outputs, cached, finishes, ids = zip(*rows)
    wall = max(lasts) - min(starts)
    ttft = [f-s for f, s in zip(firsts, starts)]
    decode = [l-f for l, f in zip(lasts, firsts)]
    rates = server_rates(a, before, inputs, outputs, cached)
    if rates:
        pre, dec = rates
        source = 'server'
    else:
        source = 'client-effective'
        pre = median(x/t for x, t in zip(inputs, ttft)) if all(inputs) else None
        dec = median((y-1)/t for y, t in zip(outputs, decode)) if all(decode) and all(y and y > 1 for y in outputs) else None
    throughput = sum(outputs)/wall if all(outputs) else None
    lengths = []
    for x, y, reason in zip(inputs, outputs, finishes):
        flag = 'unknown' if y is None else 'early' if y < limit else 'over' if y > limit else 'full'
        lengths.append(f'{x if x is not None else "?"}/{y if y is not None else "?"}:{flag}')
    print(f'{"warmup" if warm else "batch"} c={n} usage(in/out)={",".join(lengths)} '
          f'wall={wall:.3f}s output/s={fmt(throughput)} TTFT(median)={median(ttft)*1000:.1f}ms '
          f'prefill/chat={fmt(pre)} decode/chat={fmt(dec)} tok/s [{source}]', flush=True)
    if a.vllm and (any(x != size for x in inputs) or any(y != limit for y in outputs)
                   or any(k and k != limit for k in ids) or any(cached)):
        raise ValueError('exact mode requires matching usage, output length and no reported cache hits')


def main():
    a = options()
    a.model = a.model or choose_model(a)
    a.include_usage = True
    probe, a.capacity = metrics(a)
    a.metrics = bool(probe)
    print(f'model={ascii(a.model)} mode={"exact" if a.vllm else "chat"} input={a.input} output={a.output} '
          f'kv_cache_size_tokens={a.capacity or "n/a"}', flush=True)
    print('Wall ends at last content. Client-effective rates are medians including transport; '
          'prefill includes queue time. Server rates use validated batch deltas.', flush=True)
    try:
        batch(a, 1, min(512, a.input), min(32, a.output), True)
    except UnsupportedOptions as e:
        print(f'Warmup {e}; retrying without stream_options. Missing usage will show as unknown.', flush=True)
        a.include_usage = False
        batch(a, 1, min(512, a.input), min(32, a.output), True)
    for n in a.levels:
        batch(a, n, a.input, a.output)


if __name__ == '__main__':
    try:
        main()
    except TimeoutError:
        raise SystemExit('Request timed out. Increase --timeout or reduce the workload.')
    except (OSError, http.HTTPException, RuntimeError, KeyError, TypeError, AttributeError) as e:
        raise SystemExit(f'Connection or response error: {type(e).__name__}')
    except ValueError as e:
        raise SystemExit(f'Error: {e}')
