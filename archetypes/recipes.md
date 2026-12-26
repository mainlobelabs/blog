+++
date = '{{ .Date }}'
draft = true
title = '{{ replace .File.ContentBaseName "-" " " | title }}'
description = ''
tags = []
+++

<!-- After generating banner.svg, add the recipe_banner shortcode here with specific alt text. -->

## More KV without dropping FP8

<!-- Replace this heading and explain the hardware constraint, what DCP2 changes, and the measured compromise in your own voice. -->

## Prerequisites

- Docker Compose with NVIDIA Container Toolkit.
- [model, image, hardware, and access requirements]

## Configuration

- Model: `[exact-hugging-face-repo]`
- Served model name: `[served-model-alias]`
- Image: `${VLLM_IMAGE}`
- API endpoint: `http://127.0.0.1:[port]`
- Hardware: `[hardware]`
- Power limit: `[power-limit]`
- Parallelism: `[parallelism]`
- Context and concurrency: `[max-model-len]` maximum model tokens and `[max-num-seqs]` sequences.

## Run

```bash
# Set VLLM_IMAGE to your verified NVFP4-capable build.
export VLLM_IMAGE="your-nvfp4-capable-vllm-image"
# Add the commands needed to reproduce the deployment.
```

## Verify

```bash
# Add a health check, API smoke test, or expected result.
```

## Benchmark

<!-- Add the KV pool, DCP-on decode chart, and DCP-on TTFT chart resources. Pass capContext and capNote when documenting a max-model-len cap. -->

## What did the extra KV cost me?

<!-- Explain the DCP off→on comparison in your own voice. Use batch tok/s and aggregate decode = decode/chat × chats. -->

{{< table_scroll label="DCP off versus on benchmark measurements" >}}

| Chats | DCP | Batch tok/s | Decode/chat | Aggregate decode | Prefill/chat | TTFT (s) |
| --- | --- | --- | --- | --- | --- | --- |
| [chats] | Off → On | [batch-off → batch-on] | [decode-off → decode-on] | [aggregate-off → aggregate-on] | [prefill-off → prefill-on] | [ttft-off → ttft-on] |

{{< /table_scroll >}}

## Deployment profile

- Tensor parallelism `[tensor-parallel-size]` and decode context parallelism `[decode-context-parallel-size]`.
- Maximum model length `[max-model-len]` and maximum sequences `[max-num-seqs]`.
- [other deployment flags]
- Check the startup log for the actual KV-cache allocation before changing context or sequence limits.

## Active vLLM configuration

<!-- Document --kv-cache-dtype, the vLLM config.py source, and why NEMO_TRUNK=fp8 does not control KV dtype. -->

```yaml
# Replace with the active deployment configuration.
```

### NVFP4 patch

<!-- Add the complete patch and its source link. -->

## System configuration

<!-- Replace the table with the relevant OS, kernel, GPU, driver, CUDA, and container details. -->

| Component | Value |
| --- | --- |
| OS | `[os]` |
| Kernel | `[kernel]` |
| GPUs | `[gpus]` |
| GPU memory | `[gpu-memory]` |
| Power limit | `[power-limit]` |
| NVIDIA driver | `[driver]` |
| CUDA | `[cuda]` |
| Docker Engine | `[docker]` |

## Deployment notes

<!-- Add reproduction constraints, precision switches, power caps, and session-limit caveats. -->
