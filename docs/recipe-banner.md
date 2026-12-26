# Recipe banner reproduction

The recipe OG banner has one checked-in input: `content/recipes/serving-nemochonk-nano-blackwell-rtx-pro-5000-x2/banner.json`. The layout script does not hide benchmark values or hardware details.

## Regenerate the banner

From the repository root:

```bash
bun run scripts/recipe-og.mjs \
  --input content/recipes/serving-nemochonk-nano-blackwell-rtx-pro-5000-x2/banner.json \
  --output content/recipes/serving-nemochonk-nano-blackwell-rtx-pro-5000-x2
```

This writes `banner.svg` for the page and `og.png` for social sharing. The SVG is self-contained, including the logo and font outlines.

The `bun run og:recipe` package command uses those same explicit input and output paths for CI.

## Benchmark inputs

`scripts/v1bench.py` is the downloaded Python 3 standard-library benchmark client from https://drop.cain.rocks/stanky/v1bench.py. With the recipe API running, the matching workload command is:

```bash
python3 scripts/v1bench.py http://127.0.0.1:8000/v1 --model mistral-5-nano --input 16384 --output 512 -c 1,4,8
```

Add `--vllm` and the appropriate `--id-range` when using exact-token vLLM completions mode.

Copy the measured values into `banner.json` in the same concurrency order as `chats`:

- `decode/chat` becomes `decodePerChat`.
- Aggregate decode in the post table is calculated as `decodePerChat[index] × chats[index]`; it is not a separate benchmark input.
- `TTFT(median)` becomes `ttftSeconds`; convert milliseconds to seconds.
- `kv_cache_size_tokens` becomes `kvPoolTokens`.
- The command’s input and output lengths become the `workload` label.
- The concurrency levels become `chats`.

Update the JSON and rerun the explicit generation command. The generator does not silently rerun the API or invent measurements.

## Input fields

| Field | Required | Meaning |
| --- | --- | --- |
| `model` | Yes | Served model name |
| `fullModel` | Yes | Full checkpoint identifier |
| `hardware` | Yes | Hardware label |
| `gpuMemory` | Yes | Memory per GPU |
| `powerLimit` | Yes | Power limit per GPU |
| `parallelism` | Yes | Tensor/decode parallelism label |
| `kvPoolTokens` | Yes | Measured KV pool token count |
| `kvContexts` | Yes | Context lengths used for session cubes |
| `precision` | Yes | KV precision label |
| `workload` | Yes | Input/output workload label |
| `chats` | Yes | Concurrency levels |
| `decodePerChat` | Yes | Decode/chat tok/s values aligned with `chats` |
| `ttftSeconds` | Yes | Median TTFT seconds aligned with `chats` |
| `eyebrow` | No | Optional banner eyebrow text |

`chats`, `decodePerChat`, and `ttftSeconds` must be non-empty arrays of equal length. The KV pool number is formatted from `kvPoolTokens`; there is no separate label input. Optional `capContext` marks a context row in the OG banner; the page shortcode accepts `capContext` and `capNote` for its cap explanation.

## Outputs

- `banner.svg`: self-contained 1200×630 page banner.
- `og.png`: PNG social card rendered from the same SVG.

The same input, script, fonts, and logo produce the same banner layout. Benchmark measurements remain explicit JSON inputs so each regeneration is reviewable.
