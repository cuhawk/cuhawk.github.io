---
description: "Live two-replica vLLM 0.34.0 benchmark on a Tesla T4 comparing prefix affinity, least-loaded routing, and round robin on a shared-prefix workload."
---

# vLLM 0.34.0 Prefix-Affinity Routing on a 15 GB Tesla T4

**Published:** `2026-12-08` · **Hardware:** `NVIDIA Tesla T4 15,360 MiB (driver 580.82.07)` · **Engine:** `vLLM 0.34.0` · **Repo:** [p2InferRoute](https://github.com/cuhawk/p2InferRoute)

---

This run tested whether routing recurring system prefixes to the same replica improves streaming latency when both vLLM replicas share one GPU. Prefix affinity delivered the lowest median and p95 time to first token and was the only policy with nonzero SLO goodput. Least-loaded routing had the lowest p99. All numbers come from live HTTP streams at commit [`cd5c76c`](https://github.com/cuhawk/p2InferRoute/commit/cd5c76ca4576bbab3ece12c188ac47f350d62b23).

## Setup

Two live `vLLM 0.34.0` replicas served `Qwen/Qwen2.5-0.5B-Instruct` on one Tesla T4 (`15,360 MiB`). Each replica ran in eager mode with prefix caching enabled and identical batching and memory caps. Each maintained its own KV cache, so steering repeated prefixes back to the same endpoint let that replica reuse prefill work.

```text
--dtype float16
--enable-prefix-caching
--enforce-eager
--max-num-seqs 16
--max-num-batched-tokens 2048
--max-model-len 2048
--gpu-memory-utilization 0.42
```

Each policy arm ran the same seeded workload of `120` OpenAI-compatible streaming SSE requests across `24` distinct system prefixes at concurrency `4` (`seed=42`). Both replicas were restarted cleanly between arms so every policy started from a cold prefix cache.

`round_robin` cycled requests across both endpoints. `least_loaded` picked the replica with fewer in-flight requests. `prefix_affinity` favored the replica associated with the request's system prefix.

## Live results

Time to first token (TTFT) measures client send through receipt of the first streamed token, including queue wait. Time per output token (TPOT) measures output pacing after the first token. SLO goodput counts only requests that satisfy both the TTFT and TPOT targets individually, divided by elapsed wall time. Percentages in the table are relative to `round_robin`.

| Policy | p50 TTFT (ms) | p95 TTFT (ms) | p99 TTFT (ms) | Mean TPOT (ms) | SLO goodput (req/s) | Wall time (s) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `round_robin` | 146.55 | 255.52 | 1,625.20 | 49.73 | 0.00 | 47.51 |
| `least_loaded` | 146.20 | 261.94 | 276.83 | 49.12 | 0.00 | 46.03 |
| `prefix_affinity` | **134.50 (-8.2%)** | **237.36 (-7.1%)** | 306.53 (-81.1%) | **46.51 (-6.5%)** | **0.56** | **43.19 (-9.1%)** |

Prefix affinity won median TTFT, p95 TTFT, mean TPOT, total wall time, and was the only policy with nonzero SLO goodput (`0.56 req/s` vs `0.00 req/s`).

The tail trade-off matters: `least_loaded` kept p99 TTFT slightly tighter (`276.83 ms` vs `306.53 ms`). At concurrency `4`, pinning shared prefixes to one replica can create short local bursts while the second replica sits idle. Against round robin, prefix affinity cut p99 by `81.1%`; against least-loaded, load balance still produced the tightest worst-case tail.

## Cache telemetry

`kv_cache_hit_rate` logged `0.0` in the OpenAI-compatible SSE output because the streaming usage payload available on this client path omitted per-request cached-token counts. Treat that field as missing telemetry rather than zero reuse; the observed gains come directly from end-to-end TTFT, TPOT, SLO goodput, and wall-clock measurements.

## SGLang 1.0 co-residency ceiling on 15 GB T4

Attempting a paired two-replica `SGLang 1.0` arm on the same Turing `sm_75` Tesla T4 required disabling CUDA graphs and selecting Triton attention:

```text
--disable-decode-cuda-graph
--disable-prefill-cuda-graph
--attention-backend triton
--sampling-backend pytorch
```

One `SGLang 1.0` replica consumed roughly `35.3%` of VRAM in static model weights and Triton runtime allocations, leaving insufficient headroom for two co-resident replicas on a single `15,360 MiB` T4. A paired two-replica SGLang comparison requires at least a `24 GB` GPU (`L4` or `A100`).

## Artifacts

- [benchmarks/vllm_prefix_routing_t4.csv](https://github.com/cuhawk/p2InferRoute/blob/main/benchmarks/vllm_prefix_routing_t4.csv)
- [benchmarks/vllm_prefix_routing_t4.json](https://github.com/cuhawk/p2InferRoute/blob/main/benchmarks/vllm_prefix_routing_t4.json)
- [benchmarks/RESULTS.md](https://github.com/cuhawk/p2InferRoute/blob/main/benchmarks/RESULTS.md)
