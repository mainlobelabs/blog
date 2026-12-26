---
title: "Serving NemoChonk Nano with vLLM on Blackwell (RTX PRO 5000 × 2)"
description: "A reproducible vLLM recipe for NemoChonk Nano: two power-limited 250 W RTX PRO 5000 Blackwell GPUs, a 3.1M-token FP8 KV pool, and 182.77 tok/s decode per chat."
date: "2026-12-26"
draft: true
tags: ["LLM", "vLLM", "Inference", "Docker", "Blackwell"]
---

{{< recipe_banner alt="Main Lobe Labs banner showing mistral-5-nano on two Blackwell GPUs, a 3,133,420-token KV pool, and decode-per-chat benchmarks" >}}

## More KV without dropping FP8

I keep having to explain to large-context orchestrators why 1.60M tokens of KV is not enough when each agent needs hundreds of thousands of tokens alive at once. I wasn’t after one giant chat; I needed a bunch of them running concurrently. I was already using FP8 for the KV, and dropping precision further felt like a quality risk I wasn’t willing to take just to squeeze more out of the two cards I had.

NemoChonk Nano runs on Mistral 5 Nano, which has one KV head. With tensor parallelism set to `2`, I was storing the same KV on both Blackwell cards. Enabling decode context parallelism (`--decode-context-parallel-size 2`) split the cache across the pair instead, taking the pool from **1.60M to 3.13M tokens** without dropping FP8. It wasn’t free: prefill and decode per chat got worse. At **8 concurrent chats**, total output only went from **180 to 178 tok/s**, while decode per chat landed at **61.03 tok/s**. I’d take that for nearly double the KV, but the latency cost is real.

## Prerequisites

- Docker Compose with NVIDIA Container Toolkit.
- The local `nemochonk-rtx:sm120` image and Mistral-format model directory.
- Two NVIDIA RTX PRO 5000 Blackwell GPUs with sufficient memory for the recorded profile.

## Configuration

- Model: `NemoChonk-Nano-95B-A7B-Uncensored-NVFP4A16`.
- Served model name: `mistral-5-nano`.
- Image: `nemochonk-rtx:sm120`.
- API endpoint: `http://127.0.0.1:8000`.
- Hardware: two NVIDIA RTX PRO 5000 Blackwell GPUs with 48,935 MiB each.
- Power limit: 250 W per GPU.
- Parallelism: tensor parallelism `2` and decode context parallelism `2`.
- Context and concurrency: `524288` maximum model tokens and `16` sequences.

## Run

```bash
cd /home/andryo/vllm
docker compose -p vllm-nemochonk -f vllm-nemochonk-nano.yml up -d
docker logs -f vllm
```

## Verify

```bash
curl -fsS http://127.0.0.1:8000/v1/models
```

```bash
curl -fsS http://127.0.0.1:8000/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "mistral-5-nano",
    "messages": [{"role": "user", "content": "Reply with exactly: hydrogen online"}],
    "max_tokens": 32
  }'
```

## Benchmark

These are the measurements from that deployment. The pool came to **3,133,420 tokens** across both GPUs, with **16,384 input and 512 output tokens** per chat. The table keeps total output alongside decode/chat so the aggregate number doesn’t hide the per-chat cost.

{{< kv_pool total="3133420" label="3,133,420" gpus="2" contexts="262144,524288,1048576" >}}

### Decode per chat

{{< recipe_chart data="decode.json" title="Decode per chat throughput" >}}

### Median time to first token

{{< recipe_chart data="ttft.json" title="Median time to first token" >}}

{{< table_scroll label="Benchmark measurements" >}}

| Chats | Total output (tok/s) | Decode/chat (tok/s) | Prefill/chat (tok/s) | Median TTFT (s) |
| --- | ---: | ---: | ---: | ---: |
| 1 | 115.61 | 182.77 | 10,116.51 | 3.97 |
| 4 | 160.31 | 110.39 | 5,296.39 | 11.71 |
| 8 | 177.99 | 61.03 | 4,872.85 | 20.02 |

{{< /table_scroll >}}

The KV-pool panel is just a visual summary; the charts are interactive, and the table keeps the raw values visible. One chat is best for per-chat decode and TTFT. Eight chats maximises aggregate output. Four chats is the compromise I’d actually start with when latency matters, rather than treating the highest total as the only number worth quoting.

## Deployment profile

These are the values I ran. They are not universal defaults; your hardware and workload get a vote.

- Tensor parallelism `2` and decode context parallelism `2`.
- Maximum model length `524288` and maximum sequences `16`.
- Humming MoE backend with BF16 activations and selected BF16 projections.
- MTP speculative decoding with one draft token.
- Custom all-reduce disabled in favor of NCCL; configure InfiniBand settings for the host.

## Active vLLM configuration

I’ve removed the comments from the active Compose file; these are the flags I actually ran.

```yaml
name: vllm-nemochonk

services:
  vllm-nemochonk-nano:
    image: nemochonk-rtx:sm120
    container_name: vllm
    restart: unless-stopped
    ipc: host
    ports:
      - "8000:8000"
    volumes:
      - /data/models/NemoChonk-Nano-95B-A7B-Uncensored-NVFP4A16:/model:ro
      - /home/andryo/vllm-nemochonk/cache:/root/.cache
      - /home/andryo/.cache/huggingface:/root/.cache/huggingface
      - /home/andryo/vllm-nemochonk/tuning:/tuning:ro
      - /home/andryo/vllm-nemochonk/nvfp4_routed_experts.py:/usr/local/lib/python3.12/dist-packages/vllm/models/mistral/mistral_large5/nvidia/nvfp4_routed_experts.py:ro
    environment:
      NEMO_TRUNK: fp8
      NEMO_FP8_HEAD: "0"
      NEMO_KEEP_BF16: '\.self_attn\.o_proj$$,\.mlp\.routed_expert_(down|up)_proj$$,\.mlp\.shared_experts\.'
      NEMO_EXPERT_A16: "1"
      NEMO_CALIBRATE: "0"
      OMP_NUM_THREADS: "8"
      VLLM_MISTRAL_FUSED_AR_WIDE_RESIDUAL: "0"
      NCCL_IB_DISABLE: "1"
      PYTORCH_CUDA_ALLOC_CONF: "expandable_segments:True"
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
    command:
      - serve
      - /model
      - --host
      - 0.0.0.0
      - --port
      - "8000"
      - --served-model-name
      - mistral-5-nano
      - --tokenizer-mode
      - mistral
      - --config-format
      - mistral
      - --load-format
      - mistral
      - --reasoning-parser
      - mistral
      - --enable-auto-tool-choice
      - --tool-call-parser
      - mistral
      - --moe-backend
      - humming
      - --dtype
      - bfloat16
      - --mm-encoder-attn-backend
      - TORCH_SDPA
      - --tensor-parallel-size
      - "2"
      - --decode-context-parallel-size
      - "2"
      - --disable-custom-all-reduce
      - --max-model-len
      - "524288"
      - --max-num-seqs
      - "16"
      - --gpu-memory-utilization
      - "0.95"
      - --enable-chunked-prefill
      - --max-num-batched-tokens
      - "8192"
      - --enable-log-requests
      - --enable-prompt-tokens-details
      - --override-generation-config
      - '{"temperature":1.0,"top_p":1.0,"min_p":0.005}'
      - --speculative-config
      - '{"method":"mtp","num_speculative_tokens":1}'
```

## System configuration

I pulled the useful bits from `/etc/os-release`, `uname`, `nvidia-smi`, and `docker version` and left the rest of the dump out.

{{< table_scroll label="System specifications" >}}

| Component | Value |
| --- | --- |
| OS | Fedora Linux 42 (Workstation Edition) |
| Kernel | 6.14.0-63.fc42.x86_64 |
| GPUs | 2 × NVIDIA RTX PRO 5000 Blackwell |
| GPU memory | 48,935 MiB each |
| Power limit | 250 W per GPU |
| NVIDIA driver | 590.48.01 |
| CUDA | 13.1 |
| Docker Engine | 29.3.1 (API 1.54) |

{{< /table_scroll >}}

## Notes

- The image `nemochonk-rtx:sm120` is local to the deployment host, not a registry image.
- The model is mounted read-only at `/model`; cache and tuning mounts are listed in the Compose file.
- Check the startup log for the actual KV-cache allocation before changing context or sequence limits.
- Stop the deployment with `docker compose -p vllm-nemochonk -f vllm-nemochonk-nano.yml down`.
