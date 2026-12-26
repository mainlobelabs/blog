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

- Model: `[model-name]`
- Served model name: `[served-model-name]`
- Image: `[image-name]`
- API endpoint: `http://127.0.0.1:[port]`
- Hardware: `[hardware]`
- Power limit: `[power-limit]`
- Parallelism: `[parallelism]`
- Context and concurrency: `[max-model-len]` maximum model tokens and `[max-num-seqs]` sequences.

## Run

```bash
# Add the commands needed to reproduce the deployment.
```

## Verify

```bash
# Add a health check, API smoke test, or expected result.
```

## Benchmark

<!-- Record the workload and measured values. Use decode/chat alongside total output. -->

<!-- Add decode.json and ttft.json page resources, then use recipe_chart for both graphs and table_scroll for the raw measurements. -->

## Deployment profile

- Tensor parallelism `[tensor-parallel-size]` and decode context parallelism `[decode-context-parallel-size]`.
- Maximum model length `[max-model-len]` and maximum sequences `[max-num-seqs]`.
- [other deployment flags]
- Check the startup log for the actual KV-cache allocation before changing context or sequence limits.

## Active vLLM configuration

```yaml
# Replace with the active deployment configuration.
```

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
