---
title: "Serving NemoChonk Nano Preview NVFP4 with vLLM on Blackwell (RTX PRO 5000 × 2)"
description: "A vLLM deployment recipe for Xylolabs/NemoChonk-Nano-95B-A7B-Preview-NVFP4: two power-limited 250 W RTX PRO 5000 Blackwell GPUs, a 3.1M-token FP8 KV pool, and 182.77 tok/s decode per chat. Compose requires the image build, patch, and portable paths."
date: "2026-12-26"
tags: ["LLM", "vLLM", "Inference", "Docker", "Blackwell"]
---

{{< recipe_banner alt="Main Lobe Labs banner showing nemochonk on two Blackwell GPUs, a 3,133,420-token KV pool, and decode-per-chat benchmarks" >}}

## More KV without dropping FP8

I wanted to maximise the KV pool on Hydrogen for large-context orchestrators. I didn’t need one massive chat; I needed a bunch of agents holding hundreds of thousands of tokens each at the same time. I was already running FP8 KV, and dropping precision further felt like a quality risk I wasn’t willing to take just to squeeze more out of the two cards I had.

The Preview NVFP4 repo is based on Mistral 5 Nano, which has one KV head, so with tensor parallelism set to `2` I was storing the same KV on both Blackwell cards. `--decode-context-parallel-size 2` (DCP2) splits the decode context across the pair instead of replicating that KV; the compromise is more pooled context in exchange for less dedicated compute per chat, which pushes prefill and decode latency up. At **8 concurrent chats**, batch tok/s only went from **180 to 178**, while decode per chat landed at **61.03 tok/s**. I’d take that for nearly double the KV, but the latency cost is real.

## Prerequisites

- Docker Compose with NVIDIA Container Toolkit.
- An NVFP4-capable vLLM build and the Mistral-format model directory. The model card recommends the [Mistral5-NemoChonk-Preview](https://github.com/mistral/Mistral5-NemoChonk-Preview) fork.
- Two NVIDIA RTX PRO 5000 Blackwell GPUs with sufficient memory for the recorded profile.

## Configuration

- Model: `Xylolabs/NemoChonk-Nano-95B-A7B-Preview-NVFP4`.
- Served model name: `nemochonk`.
- Image: `${VLLM_IMAGE}` (set this to the NVFP4-capable build you verified).
- API endpoint: `http://127.0.0.1:8000`.
- Hardware: two NVIDIA RTX PRO 5000 Blackwell GPUs with 48,935 MiB each.
- Power limit: 250 W per GPU.
- Parallelism: tensor parallelism `2` and decode context parallelism `2`.
- Context and concurrency: `524288` maximum model tokens and `16` sequences.

## Run

```bash
# Set this to the NVFP4-capable image you verified.
export VLLM_IMAGE="your-nvfp4-capable-vllm-image"
cd "$HOME/vllm"
docker compose -p vllm-nemochonk -f vllm-nemochonk.yml up -d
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
    "model": "nemochonk",
    "messages": [{"role": "user", "content": "Reply with exactly: hydrogen online"}],
    "max_tokens": 32
  }'
```

## Benchmark

{{< kv_pool total="3133420" label="3,133,420" gpus="2" contexts="262144,524288,1048576" capContext="1048576" capNote="* --max-model-len 524288 caps each session; tested with 5+ and 8+ sessions." >}}

### Decode per chat — DCP on

{{< recipe_chart data="decode.json" title="Decode per chat — DCP on" >}}

### Median TTFT — DCP on

{{< recipe_chart data="ttft.json" title="Median TTFT — DCP on" >}}

## What did the extra KV cost me?

I ran TP2 with 16,384 input tokens and 512 output tokens per chat, changing only `--decode-context-parallel-size 2`. The FP8 KV pool went from **1,603,741 to 3,133,420 tokens**.

{{< table_scroll label="DCP off versus on benchmark measurements" >}}

| Chats | DCP | Batch tok/s | Decode/chat | Aggregate decode | Prefill/chat | TTFT (s) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Off → On | 122.95 → 115.61 | 190.26 → 182.77 | 190.26 → 182.77 | 11,168 → 10,117 | 3.84 → 3.97 |
| 4 | Off → On | 163.28 → 160.31 | 111.78 → 110.39 | 447.12 → 441.56 | 5,903 → 5,296 | 11.67 → 11.71 |
| 8 | Off → On | 179.77 → 177.99 | 67.83 → 61.03 | 542.64 → 488.24 | 5,417 → 4,873 | 20.22 → 20.02 |

{{< /table_scroll >}}

Aggregate decode is decode/chat multiplied by the chat count; batch tok/s remains the end-to-end figure.

At eight chats I lost roughly 1% of batch tok/s, against roughly 10% in decode per chat. For 95% more KV, I’m happy with that trade; I only ran each configuration once.

**n.b.** TTFT is the median time until my client saw output; at one chat, vLLM recorded 1.62s of prefill and 2.80s of decode, yet my client saw first output at 3.97s and the last at 4.43s. That’s consistent with buffered delivery, not a direct measurement of model TTFT.

## Deployment profile

- Tensor parallelism `2` and decode context parallelism `2`.
- Maximum model length `524288` and maximum sequences `16`.
- Humming MoE backend with BF16 activations and selected BF16 projections.
- MTP speculative decoding with one draft token.
- Custom all-reduce disabled in favor of NCCL; PCIe only, with NCCL_IB_DISABLE=1 and no InfiniBand setup.
- Check the startup log for the actual KV-cache allocation before changing context or sequence limits.

## Active vLLM configuration

I’ve omitted `--kv-cache-dtype` deliberately. In the vLLM build I’m running, leaving it on auto selects `fp8_ds_mla` for Nano’s sparse attention layers. I verified `cache_dtype="fp8_ds_mla"` in vLLM’s `/metrics` output for both the baseline and DCP2 runs.

`NEMO_TRUNK=fp8` controls linear layers. The KV default comes from vLLM’s `model_executor/models/config.py:2121–2128`: when `index_topk` is set and the cache dtype is auto, it selects `fp8_ds_mla`.

```yaml
name: vllm-nemochonk

services:
  vllm-nemochonk:
    image: ${VLLM_IMAGE}
    container_name: vllm
    restart: unless-stopped
    ipc: host
    ports:
      - "8000:8000"
    volumes:
      - /models/NemoChonk-Nano-95B-A7B-Preview-NVFP4:/model:ro
      - ${HOME}/vllm-nemochonk/cache:/root/.cache
      - ${HOME}/.cache/huggingface:/root/.cache/huggingface
      - ${HOME}/vllm-nemochonk/tuning:/tuning:ro
      - ${HOME}/vllm-nemochonk/nvfp4_routed_experts.py:/usr/local/lib/python3.12/dist-packages/vllm/models/mistral/mistral_large5/nvidia/nvfp4_routed_experts.py:ro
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
      - nemochonk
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

### NVFP4 patch ([source](https://drop.cain.rocks/stanky/nvfp4_routed_experts.py))

```python
# Overlay for the NemoChonk SM12x image. Derived from nvfp4_routed_experts.py in sojufx/Mistral5-NemoChonk-Nano-NVFP4-DGX-Spark
# (Apache-2.0, see LICENSE-sojufx-patches.txt and NOTICE-sojufx.txt), which is part of the patch nemochonk-sm12x.diff.
# Changes by Primitive, 2026-12-18:
#  * NEMO_TRUNK=bf16 now leaves every text-model linear in BF16 (the original still quantized linears whose name starts with "model.").
#  * NEMO_KEEP_BF16: comma-separated regexes of linear prefixes that stay BF16 under any trunk setting.
#  * NEMO_EXPERT_A16=1: routed experts run with BF16 activations (W4A16_NVFP4), for use with --moe-backend humming.
import os
import json
import re
from pathlib import Path
from typing import Any, Literal

import torch
from torch import nn

from vllm.model_executor.kernels.linear.nvfp4.flashinfer import (
    FlashInferCutlassNvFp4LinearKernel,
    NvFp4LinearLayerConfig,
)
from vllm.model_executor.layers.fused_moe import RoutedExperts
from vllm.model_executor.layers.linear import LinearBase, UnquantizedLinearMethod
from vllm.model_executor.layers.quantization.base_config import (
    QuantizationConfig,
    QuantizeMethodBase,
)
from vllm.model_executor.layers.quantization.modelopt import (
    ModelOptNvFp4Config,
    ModelOptNvFp4FusedMoE,
)
from vllm.model_executor.layers.quantization.online.fp8 import (
    Fp8PtpcOnlineLinearMethod,
    OnlineLinearBase,
)
from vllm.model_executor.layers.quantization.online.nvfp4 import _quantize_nvfp4
from vllm.model_executor.layers.quantization.utils.nvfp4_emulation_utils import (
    ref_nvfp4_quant_dequant,
)
from vllm.model_executor.layers.vocab_parallel_embedding import ParallelLMHead
from vllm.model_executor.utils import replace_parameter

TEXT_LAYER = re.compile(r"(?:^|\.)language_model\.model\.layers\.(\d+)\.")
CALIBRATION = {}


class CalibratingFp8Linear(Fp8PtpcOnlineLinearMethod):
    def __init__(self, prefix):
        super().__init__()
        self.prefix = prefix

    def process_weights_after_loading(self, layer):
        if getattr(layer, "_already_called_process_weights_after_loading", False):
            return
        weight = self.get_weight_for_quantization(layer)
        if weight.shape[-1] % 32 == 0 and weight.shape[0] % 32 == 0:
            sample = weight[::max(1, weight.shape[0] // 64)][:64].float().contiguous()
            scale = 2688.0 / weight.abs().amax().float().clamp_min(1e-12)
            reconstructed = ref_nvfp4_quant_dequant(sample, scale, 16)
            error = (sample - reconstructed).norm() / sample.norm().clamp_min(1e-12)
            CALIBRATION[self.prefix] = {"weight_error": error.item()}
        super().process_weights_after_loading(layer)

    def apply(self, layer, x, bias=None):
        if self.prefix in CALIBRATION and Path("/tuning/calibrate").exists():
            rows = x.reshape(-1, x.shape[-1]).detach()
            amax = rows.abs().amax().float()
            entry = CALIBRATION[self.prefix]
            previous = entry.get("activation_amax", amax)
            entry["activation_amax"] = torch.maximum(previous, amax)
        return super().apply(layer, x, bias)


def save_calibration():
    if CALIBRATION:
        values = {
            name: {key: float(value) for key, value in entry.items()}
            for name, entry in CALIBRATION.items()
        }
        Path("/tuning/calibration.json").write_text(json.dumps(values, indent=2))


class MistralNvfp4Linear(OnlineLinearBase):
    def __init__(self, activation_amax):
        super().__init__()
        self.activation_amax = activation_amax

    def create_weights(self, layer, *args, **kwargs):
        super().create_weights(layer, *args, **kwargs)
        self.kernel = FlashInferCutlassNvFp4LinearKernel(NvFp4LinearLayerConfig())

    def process_weights_after_loading(self, layer):
        if getattr(layer, "_already_called_process_weights_after_loading", False):
            return
        weight = self.get_weight_for_quantization(layer)
        amax = weight.abs().amax().float()
        packed, scales, weight_scale = _quantize_nvfp4(weight, amax)
        input_scale = torch.tensor(
            max(self.activation_amax, 1e-6) / 2688.0,
            dtype=torch.float32, device=weight.device,
        )
        replace_parameter(layer, "weight", packed)
        replace_parameter(layer, "weight_scale", scales)
        replace_parameter(layer, "input_global_scale_inv", input_scale.reciprocal())
        replace_parameter(layer, "alpha", input_scale * weight_scale)
        self.kernel.process_weights_after_loading(layer)
        self.release_requantization_source_weights(layer)
        layer._already_called_process_weights_after_loading = True

    def apply(self, layer, x, bias=None):
        return self.kernel.apply_weights(layer, x, bias)


class MistralNvfp4FusedMoE(ModelOptNvFp4FusedMoE):
    def create_weights(self, layer, *args, **kwargs):
        super().create_weights(layer, *args, **kwargs)
        # The legacy RoutedExperts loader dispatches scales on `quant_method`.
        for name, kind in (("w13_weight_scale", "block"), ("w2_weight_scale", "block"),
                           ("w13_weight_scale_2", "tensor"), ("w2_weight_scale_2", "tensor"),
                           ("w13_input_scale", "tensor"), ("w2_input_scale", "tensor")):
            param = getattr(layer, name, None)
            if param is not None and getattr(param, "quant_method", None) is None:
                param.quant_method = kind

    def process_weights_after_loading(self, layer: RoutedExperts) -> None:
        layer.w13_input_scale.data.fill_(1.0)
        layer.w2_input_scale.data.fill_(1.0)
        super().process_weights_after_loading(layer)


class MistralFp8Head(Fp8PtpcOnlineLinearMethod):
    def apply_with_output_dtype(self, layer, hidden_states, bias, dtype):
        logits = self.apply(layer, hidden_states).to(dtype)
        return logits if bias is None else logits + bias.to(dtype)


class MistralNvfp4RoutedExpertsConfig(QuantizationConfig):
    def __init__(self, fp8_trunk: bool = True) -> None:
        super().__init__()
        self.fp8_trunk = fp8_trunk
        self.fp8_head = os.environ.get("NEMO_FP8_HEAD", "1") == "1"
        self.trunk = os.environ.get("NEMO_TRUNK", "fp8" if fp8_trunk else "bf16")
        self.calibrate = os.environ.get("NEMO_CALIBRATE") == "1"
        self.fp4_modules = (
            json.loads(Path("/tuning/fp4-modules.json").read_text())
            if self.trunk == "nvfp4" else {}
        )
        self.expert_config = ModelOptNvFp4Config(
            quant_method="W4A16_NVFP4" if os.environ.get("NEMO_EXPERT_A16") == "1" else "NVFP4",
            is_checkpoint_nvfp4_serialized=True,
        )

    def get_name(self) -> Literal["mistral_nvfp4_routed_experts"]:
        return "mistral_nvfp4_routed_experts"

    def get_supported_act_dtypes(self) -> list[torch.dtype]:
        return [torch.bfloat16]

    @classmethod
    def get_min_capability(cls) -> int:
        return 89

    @staticmethod
    def get_config_filenames() -> list[str]:
        return []

    @classmethod
    def from_config(cls, config: dict[str, Any]) -> "MistralNvfp4RoutedExpertsConfig":
        return cls(fp8_trunk=config.get("fp8_trunk", True))

    def get_quant_method(
        self, layer: nn.Module, prefix: str
    ) -> QuantizeMethodBase | None:
        if isinstance(layer, RoutedExperts):
            return MistralNvfp4FusedMoE(self.expert_config, layer.moe_config)
        if isinstance(layer, ParallelLMHead):
            return MistralFp8Head() if self.fp8_head else None
        if isinstance(layer, LinearBase):
            keep = os.environ.get("NEMO_KEEP_BF16", "")
            if keep and any(re.search(rx, prefix) for rx in keep.split(",") if rx):
                return UnquantizedLinearMethod()
            if self.trunk != "bf16" and not any(
                part in ("vision_encoder", "vision_language_adapter")
                for part in prefix.split(".")
            ):
                if prefix in self.fp4_modules:
                    return MistralNvfp4Linear(self.fp4_modules[prefix])
                if self.calibrate and TEXT_LAYER.search(prefix) and ".indexer." not in prefix:
                    return CalibratingFp8Linear(prefix)
                return Fp8PtpcOnlineLinearMethod()
            return UnquantizedLinearMethod()
        return None
```

## System configuration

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

## Deployment notes

- My Compose file isn’t standalone; reproduction needs the image build, patch, and portable paths. The patch only reads `/tuning/fp4-modules.json` for an NVFP4 trunk.
- The patch’s `NEMO_` switches are separate: `TRUNK=fp8` targets eligible linear layers, `KEEP_BF16` exempts selected layers, `FP8_HEAD=0` skips FP8 on the output head, `EXPERT_A16=1` selects BF16 expert activations, and `CALIBRATE=0` disables calibration.
- PCIe only, with `NCCL_IB_DISABLE=1` and no InfiniBand setup. To match the verified power caps: `sudo nvidia-smi -i 0,1 -pl 250`.
- `--max-model-len 524288` caps each session. The pool fits 5 × 524,288 on paper, not 2 × 1,048,576; I’ve run it with 5+ and 8+ sessions.
