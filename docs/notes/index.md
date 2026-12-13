# Applied AI Systems Lab Notes

Reproducible experiments across **consumer-GPU LLM inference**, **coding-agent context economics**, **durable agent execution**, **post-training (GRPO/RLVR)**, and **hierarchy-aware retrieval**. Experiment notes link to their raw measurements and reproduction steps. Security engineering notes link to the changes and the evidence behind them.

- **RSS Feed:** [`https://sourald.com/feed.xml`](../feed.xml)
- **Interactive Calculators:** [KV-Cache/VRAM-Fit, Token-Budget & Prefix-Routing Tools](../tools/index.html)
- **Verification Ledger:** [Evidence, Benchmarks & Upstream OSS PRs](../evidence.md)

---

## December 2026

### 10. [6.29M Context Slots at 361.8 tok/s on One 16 GB Laptop GPU](basalt-6m-context-16gb-rtx5080.md)
**Date:** `2026-12-13` · **Hardware:** `NVIDIA RTX 5080 Laptop 16 GB (sm_120)` + `60.9 GiB RAM` · **Repos:** [`basalt-swarm`](https://github.com/cuhawk/basalt-swarm) · [`basalt` (`feat/slot-tiers` + `feat/kv-host-slab-pool`)](https://github.com/cuhawk/basalt/tree/feat/kv-host-slab-pool) · **Raw JSON:** [`results_tiered_fork.json`](https://github.com/cuhawk/basalt-swarm/blob/main/bench/results_tiered_fork.json)

Heterogeneous `--slot-tiers 4x1m,2x512k,4x256k`, a zero-recapture lazy pinned host KV slab pool (`KvHostSlabPool`), elastic `2 MiB` CUDA VMM QSA `idx_pooled` backing (`816 → 6,469` GPU experts), and a `56.9 MiB` zero-copy OpenAI/Anthropic swarm router run `10` concurrent tiered slots (`6.29M` virtual tokens) at **`361.76 tok/s`** (`5.17×` vs stock `6×1M`'s `70.0 t/s`) with **`0.00 GiB` SSD spill**, **`9/9`** verbatim needle recall simultaneously at **`900K + 450K + 200K`**, **`0` memcheck errors**, **`0` swap-out**, and **`0` CUDA Xid errors**.

### 9. [Compiling Tetragon eBPF Credential-File Guards & SARIF 2.1.0 Gates — Plus Fixing Denylist Bypass and FIFO Hangs in Nuclei](aegismesh-ebpf-fileguard-sarif.md)
**Date:** `2026-12-10` · **Release:** [AegisMesh v1.1.0](https://github.com/cuhawk/AegisMesh/releases/tag/v1.1.0) · **Upstream PR:** [projectdiscovery/nuclei#8732](https://github.com/projectdiscovery/nuclei/pull/8732)

Adds Tetragon `security_file_open` eBPF `fileGuard` policies (`96/96` hostile mutations caught, pinned Tetragon v1.5.0 CRD validated) and native SARIF 2.1.0 prover/drift export (`AEGIS-001`..`AEGIS-010`, `AEGIS-DRIFT-001`) in AegisMesh v1.1.0 — plus upstream Nuclei `file`-protocol denylist precedence and FIFO hang prevention (`go test -race` green).

### 8. [Closing MCP Streamable HTTP Auth Gaps: RFC 9728 Metadata, Principal-Bound Sessions & Fail-Closed Tool Permissions](mcpshield-rfc9728-oauth-session-binding.md)
**Date:** `2026-12-10` · **Release:** [MCPShield v1.2.0](https://github.com/cuhawk/MCPShield/releases/tag/v1.2.0) · **Upstream PR:** [BerriAI/litellm#57583](https://github.com/BerriAI/litellm/pull/57583)

Adds RFC 9728 Protected Resource Metadata, RFC 6750 step-up scope challenges, `RS256`/`ES256`/`EdDSA` + `kid` keyring + fail-closed `JTIReplayGuard` (`0.0964 ms` p50), and principal-bound `MCP-Session-Id` hijack/fixation blocking (`0.0004 ms` p50, `173/173` pytest) — plus why `None`-as-allow-all exception fallbacks fail open (`764/764` LiteLLM MCP auth tests).

### 7. [Chaining Kubernetes `TokenRequest` & Runtime Sockets to Cloud Admin — and Validating OPA/Kyverno Policies Against Real Binaries](kubeblast-tokenrequest-runtime-socket-policy-validation.md)
**Date:** `2026-12-09` · **Validators:** `opa v1.4.2`, `kyverno v1.17.0` · **Repo:** [KubeBlast v1.1.0](https://github.com/cuhawk/KubeBlast/releases/tag/v1.1.0)

Models `create serviceaccounts/token` -> IRSA/Workload Identity chains, container runtime socket mounts, dangerous Linux capabilities, and host namespace escapes (`118/118` pytest green, `100%` P/R, `0` FPs) — and documents two real Kyverno policy false positives caught only by running the real `kyverno` binary.

### 6. [vLLM 0.34.0 Prefix-Affinity Routing on a 15 GB Tesla T4](vllm-prefix-affinity-routing-t4-benchmark.md)
**Date:** `2026-12-08` · **Hardware:** `NVIDIA Tesla T4 15 GB` · **Engine:** `vLLM 0.34.0` · **Repo:** [p2InferRoute](https://github.com/cuhawk/p2InferRoute)

Across two live co-resident `vLLM 0.34.0` replicas (`120` SSE requests, `24` prefixes, concurrency `4`), prefix affinity cut p50 TTFT `-8.2%`, p95 `-7.1%`, p99 `-81.1%` vs round robin, and was the only policy with nonzero SLO goodput (`0.56 req/s` vs `0.00 req/s`), while `least_loaded` kept the tightest p99 (`276.83 ms`).

### 5. [Hardening AI Agent Permission Fences, Shell Escaping & MCP Tool Pinning](hardening-agent-permission-fences-and-mcp-tool-pinning.md)
**Date** `2026-12-07` · **Merged fix** [DeepCode #345](https://github.com/HKUDS/DeepCode/pull/345)

Canonical path checks, descriptor-relative file writes and format-specific escaping, plus MCP tool pinning, session regression diffs and OAuth step-up challenges.

### 4. [GRPO on 16 GB: Analytical VRAM Ceilings, KL Stability, and Five RLVR Reward-Gaming Leaks](grpo-16gb-vram-ceilings-and-reward-gaming.md)
**Date:** `2026-12-02` · **Repo:** [grpo-16gb](https://github.com/cuhawk/grpo-16gb) · **Audit:** [summary and three raw CSVs](https://github.com/cuhawk/grpo-16gb/tree/main/benchmarks)

Across 30 analytical NF4 configurations, `21/30` fit the RTX 5080's `15.2 GB` usable limit and `27/30` fit the L4's `22.8 GB` limit. The CPU three-arm KL sweep stayed finite in `24/24` runs, while deterministic RLVR verifiers accepted **`5/9`** crafted adversaries.

---

## November 2026

### 1. [The 8-Layer Offload Cliff on 16 GB VRAM & Multi-Turn KV-Cache Drift in `llama.cpp`](rtx5080-27b-offload-cliff-and-kv-audit.md)
**Date:** `2026-11-30` · **Hardware:** `NVIDIA RTX 5080 Laptop 16 GB (sm_120)` · **Engine:** `llama.cpp b12167 (240d68fcf)` · **Repo:** [p2InferRoute](https://github.com/cuhawk/p2InferRoute)  
Spilling just **8 of 64 layers** of `Qwen3.8-27B` from 16 GB VRAM into host RAM collapses decode throughput by **`-62.0%`** (`33.67 → 12.78 tok/s`), while prefill drops only `-34.2%`. Live multi-turn server telemetry also quantifies the `<think>` reinjection penalty (`6.7×` more tokens re-evaluated per turn, `+26%` prompt latency) and tests `llama.cpp#11970`.

### 2. [Where Did 56.8% of Your Coding-Agent Tokens Go? Profiling 8.5M Multi-Agent Tokens](coding-agent-context-waste-ctx-profiler.md)
**Date:** `2026-11-30` · **Turns:** `182` across `6` sessions (`Claude Code`, `Codex`, `Cline`, `OpenClaw`, `OpenAI`) · **Repo:** [ctx-profiler](https://github.com/cuhawk/ctx-profiler)  
MECE exact-sum token attribution (`sum(categories) == total_tokens` to the exact integer) shows **`56.84%`** pure avoidable waste (`27.47%` file re-reads, `21.57%` verbose tool dumps, `7.81%` `<think>` replay), with deterministic compaction policies cutting total tokens by **`-61.65%`** (`$36.38` saved per 100 sessions).

### 3. [Killing Agents with `SIGKILL` (240 Trials) & Why Flat Markdown Breaks Hierarchical RAG](agent-chaos-and-doc-hierarchy-rag.md)
**Date:** `2026-11-30` · **Repos:** [Harness3 (`agent-chaos`)](https://github.com/cuhawk/Harness3) · [GraphRAGAgent (`doc-hierarchy-bench`)](https://github.com/cuhawk/GraphRAGAgent) · [AgentReliabilityLab (`bench-audit`)](https://github.com/cuhawk/AgentReliabilityLab)  
240 real OS process kills across 4 crash boundaries produce `160` duplicate side effects on naive retries, `80` on uncoordinated checkpoints (`langgraph#8039/#7417`), and **`0`** on a SQLite WAL operation-ID journal; plus a 4-way retrieval ablation (`0.5208 → 1.0000` Recall@5) and denominator-integrity auditing.

---

Also see: **[Previous Local AI Hardware Benchmarks](../local-ai/index.md)** · **[Engineering Case Studies](../writing/index.md)** · **[Interactive Demos](../demos/index.html)**
