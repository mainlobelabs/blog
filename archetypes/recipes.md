+++
date = '{{ .Date }}'
draft = true
title = '{{ replace .File.ContentBaseName "-" " " | title }}'
description = ''
tags = []
architecture = ''
hardware = ''
+++

## Summary

<!-- Describe the recipe in one paragraph. Keep host-specific details out of the public text. -->

## Prerequisites

<!-- List the software, model, hardware, credentials, and access required to reproduce the recipe. -->

- [ ]

## Configuration

<!-- Replace each bracketed placeholder with the value for this deployment. -->

- Model: `[model-name]`
- Image: `[image-name]`
- API endpoint: `http://127.0.0.1:[port]`
- Architecture: `[architecture]`
- Hardware: `[hardware]`

## Run

```bash
# Add the commands needed to reproduce the deployment.
```

## Verify

```bash
# Add a health check, API smoke test, or expected result.
```

## Benchmark

<!-- Optional: add JSON page resources and use the recipe_chart, kv_pool, and table_scroll shortcodes. -->

## Deployment configuration

<!-- Paste the actual Compose or deployment file in a fenced code block. -->

```yaml
# Replace with the actual deployment configuration.
```

## System configuration

<!-- Record the relevant OS, kernel, GPU/driver, and container runtime details. -->

```text
# Replace with the actual system inventory.
```

## Notes

<!-- Record constraints, tradeoffs, rollback steps, and environment-specific caveats. -->
