# Engineering Evidence, Benchmarks & Upstream Contributions

A single verification ledger linking every public Core AI benchmark, interactive tool, passing test suite, and upstream open-source reproduction/patch maintained by **Soural D (`cuhawk`)**.

- **Lab Notes & RSS:** [All Lab Notes](notes/index.md) · [`feed.xml`](feed.xml)
- **Hugging Face Dataset:** [`cuhawk17/core-ai-systems-benchmarks`](https://huggingface.co/datasets/cuhawk17/core-ai-systems-benchmarks)
- **Zero-Install Calculators:** [Core AI Systems Tools](tools/index.html)

---

## 1. Public Core AI Repositories & Verified Test Suites

| Repository | Scope | Verified Automated Checks | Key Empirical Artifact |
| :--- | :--- | :--- | :--- |
| **[`cuhawk/basalt-swarm`](https://github.com/cuhawk/basalt-swarm)** + **[`cuhawk/basalt`](https://github.com/cuhawk/basalt/tree/feat/kv-host-slab-pool)** | Tiered `--slot-tiers` + lazy pinned `KvHostSlabPool` + elastic VMM `idx_pooled` CUDA fork & zero-copy OpenAI/Anthropic swarm router | **`46` pytest** (`0` ruff/mypy) · `kv_host_slab_parity` (**`0` `compute-sanitizer memcheck` errors**) · `242` `serve/tests` · `26K`-tok bitwise CLI greedy parity | `4×1M+2×512K+4×256K` (`6.29M` slots) on 16 GB RTX 5080: **`361.76 tok/s`** (`5.17×` vs stock `6×1M`), **`0.00 GiB` SSD spill**, **`9/9`** simultaneous needles @ `900K+450K+200K`, `56.9 MiB` RSS · [`results_tiered_fork.json`](https://github.com/cuhawk/basalt-swarm/blob/main/bench/results_tiered_fork.json) |
| **[`cuhawk/ctx-profiler`](https://github.com/cuhawk/ctx-profiler)** (`v0.1.1`) | Multi-agent coding-session token profiler, `gemini-cli` parser, compaction simulator, stdio MCP server & agent skill | **`58` pytest in suite** · exact MECE integer token-sum invariant | `8,501,429` tokens / `182` turns (`56.84%` avoidable waste; `-61.65%` under `combined-all`) · [`context_waste_report.csv`](https://github.com/cuhawk/ctx-profiler/blob/main/benchmarks/context_waste_report.csv) |
| **[`cuhawk/p2InferRoute`](https://github.com/cuhawk/p2InferRoute)** (`v0.2.0`) | Prefix-affinity LLM routing gateway, `kvroute-bench`, `<think>` strip & `oneOf` schema normalization | **`199` pytest passed** · `0` ruff · `0` mypy (`48` files) | Live `llama.cpp` prefix routing (`46.74% → 55.76%` KV hit, p99 TTFT `-23.8%`, TPOT `-41.7%`) + live **RTX 5080** offload cliff (`-62.0%` decode at 8 CPU layers) · [`rtx5080_27b_offload_sweep.csv`](https://github.com/cuhawk/p2InferRoute/blob/main/benchmarks/rtx5080_27b_offload_sweep.csv) |
| **[`cuhawk/Harness3`](https://github.com/cuhawk/Harness3)** (`v0.2.0`) | Durable SQLite WAL agent runtime + `agent-chaos` real OS `SIGKILL` fault-injection harness | **`317` pytest + `13` subtests passed** | **240 live OS process kills** across 4 crash boundaries (`160` naive dups vs `80` uncoordinated dups vs **`0`** WAL-journal dups) · [`agent_chaos_matrix.csv`](https://github.com/cuhawk/Harness3/blob/master/benchmarks/agent_chaos_matrix.csv) |
| **[`cuhawk/AgentReliabilityLab`](https://github.com/cuhawk/AgentReliabilityLab)** (`v0.2.0`) | Deterministic eval & RLVR verifier harness + `bench-audit` reproducibility & denominator checker | **`74` pytest passed** · `0` ruff · `0` mypy (`55` files) | `LongMemEval`/`LoCoMo`/RAG audit catching `+10.77 pp` silent denominator inflation + Wilson & paired bootstrap 95% CIs · [`bench_audit_sample_report.csv`](https://github.com/cuhawk/AgentReliabilityLab/blob/main/benchmarks/bench_audit_sample_report.csv) |
| **[`cuhawk/GraphRAGAgent`](https://github.com/cuhawk/GraphRAGAgent)** (`v0.2.0`) | Hybrid GraphRAG + SPARQL/SQL MCP agent + `doc-hierarchy-bench` 4-way retrieval ablation | **`129` pytest passed** · `0` ruff · `0` mypy (`71` files) | 48-query hierarchy ablation (`0.5208 → 1.0000` Recall@5, `0.4050 → 0.9167` MRR@10, `0.1458 → 0.8542` section attribution) · [`doc_hierarchy_ablation.csv`](https://github.com/cuhawk/GraphRAGAgent/blob/main/benchmarks/doc_hierarchy_ablation.csv) |
| **[`cuhawk/grpo-16gb`](https://github.com/cuhawk/grpo-16gb)** (`v0.1.0`) | Reproducible 16 GB / Colab GRPO & RLVR post-training harness with deterministic verifiers & 3-seed CIs | **`34` pytest in suite** · `0` ruff | [GRPO 16 GB audit](notes/grpo-16gb-vram-ceilings-and-reward-gaming.md): [summary JSON](https://github.com/cuhawk/grpo-16gb/blob/main/benchmarks/grpo_audit_summary.json) + [VRAM](https://github.com/cuhawk/grpo-16gb/blob/main/benchmarks/grpo_vram_ceiling_sweep.csv), [KL](https://github.com/cuhawk/grpo-16gb/blob/main/benchmarks/rlvr_kl_stability_3seed.csv), and [verifier](https://github.com/cuhawk/grpo-16gb/blob/main/benchmarks/rlvr_reward_gaming_audit.csv) CSVs |

### 2026-12-02 verification note

At `grpo-16gb` commit `671afc377a5a`, the checked-in audit summary and CSVs agree on **30 analytical VRAM rows** (`21/30` estimated fits for the 16 GB RTX 5080; `27/30` for the 24 GB L4), **24 finite CPU three-arm Schulman $k_3$ rows** across seeds `42/137/2026`, and **5 accepted adversaries out of 9** fixed reward-gaming probes. The suite collects `34` pytest cases. These audit numbers are analytical or CPU simulation results; [Lab Note 4](notes/grpo-16gb-vram-ceilings-and-reward-gaming.md) records the live-GPU and verifier limits. `ctx-profiler` is listed at `v0.1.1` with its `gemini-cli` parser and `58` pytest cases.

---

## 2. Live Hardware Experiments (Reproducible Raw Data)

| Experiment | Hardware & Engine | Key Verified Measurement | Lab Note |
| :--- | :--- | :--- | :--- |
| **6.29M Tiered Context Serving & 1.55M Live Needle Gate** | `RTX 5080 Laptop 16 GB (sm_120)` + `60.9 GiB RAM` · `cuhawk/basalt` (`v0.7.3` + `feat/kv-host-slab-pool`) + `basalt-swarm` | `4×1M+2×512K+4×256K` at **`361.76 tok/s`** (`5.17×` vs stock `6×1M`), **`0.00 GiB` SSD spill**, `6,469` GPU experts, **`9/9`** verbatim needles @ `900K+450K+200K`, `0` swap, `0` Xid | [Read Note →](notes/basalt-6m-context-16gb-rtx5080.md) |
| **27B Offload Cliff Sweep** | `RTX 5080 Laptop 16 GB (sm_120)` · `llama.cpp b12167 (240d68fcf)` | `IQ4_XS-16GB-Turbo`: `33.67 tok/s` (`ngl=99`) → `12.78 tok/s` (`ngl=56`, **`-62.0%`**) → `2.91 tok/s` (`ngl=0`) | [Read Note →](notes/rtx5080-27b-offload-cliff-and-kv-audit.md) |
| **Multi-Turn KV & `<think>` Audit** | `RTX 5080 16 GB` · live `llama-server b12167` | `<think>` reinjection forces **`6.7×`** more re-evaluated tokens/turn (`33 → 220`) and `+26%` prompt latency; `--cache-reuse 256` saves `~10%` latency for `+273 MiB` VRAM | [Read Note →](notes/rtx5080-27b-offload-cliff-and-kv-audit.md) |
| **DeepSeek-V4-Flash & Qwen3.8-27B Residency** | `RTX 5080 16 GB` | Raised `DeepSeek-V4-Flash` MoE decode `7.1 → 14.05 tok/s`; tuned `Qwen3.8-27B` `127k` context residency | [Local AI Notes →](local-ai/index.md) |

---

## 3. Upstream Core AI Issue Reproductions & Verified Patches (Prepared Against Live `HEAD`)

Every patch below was verified against live upstream `HEAD` on `2026-11-30` with local fail-before / pass-after tests and clean `git apply --reverse --check`:

| Upstream Repo & Issue | Audited `HEAD` | Verified Reproduction / Surgical Patch | Status |
| :--- | :---: | :--- | :--- |
| **`ggml-org/llama.cpp`** [#11970](https://github.com/ggml-org/llama.cpp/issues/11970) | `808d1fed` | `+97` line `ServerPreset.tinyllama2()` server test reproducing Turn-2 BPE re-tokenization KV truncation (`72/99` cached tokens, `28` discarded, `f_keep = 0.720`; `2 passed, 1 strict xfail in 5.44s`) | **[PR #33368 Open ↗](https://github.com/ggml-org/llama.cpp/pull/33368)** |
| **`huggingface/trl`** [#7274](https://github.com/huggingface/trl/issues/7274) | `ed2a2497` | `+15` net production lines + `122` CPU unit test lines fixing `AsyncGRPOTrainer` & `AsyncDistillationTrainer` stale-dropped rollout resume cursor (`2 failed` → `10 passed in 6.41s`) | **[Repro Comment Live ↗](https://github.com/huggingface/trl/issues/7274#issuecomment-7277276240)** · awaiting assignment |
| **`langchain-ai/langgraph`** [#8039](https://github.com/langchain-ai/langgraph/issues/8039) | `3e3dbd42` (`v1.2.24`) | `+147` line zero-sleep `InMemorySaver` sync+async persistence-ordering regression suite (`4 failed in 1.45s` on unmodified `HEAD` → `15 passed in 1.72s` with 2-line guard) | **[Repro Comment Live ↗](https://github.com/langchain-ai/langgraph/issues/8039#issuecomment-7277276977)** · awaiting assignment |
| **`vllm-project/vllm`** [#27433](https://github.com/vllm-project/vllm/issues/27433) | `18936e9e` | Audited `tests/v1/determinism/` contract + built `benchmarks/batch_invariance_audit.py` for `VLLM_BATCH_INVARIANT=1` SM120 / Colab L4 runs | Audit complete · queued for off-peak Colab |

---

## 4. Zero-Install Interactive Browser Tools

- **[KV-Cache, VRAM-Fit & Offload Ceiling Calculator](tools/index.html#vram-calc)** — Exact GQA/Hybrid-SSM KV bytes/token + host-RAM spill decode ceiling across `RTX 5080`, `L4`, `4090`, `5090`, `A100`, `G4`.
- **[Coding-Agent Token-Budget & Compaction Simulator](tools/index.html#token-sim)** — Interactive `ctx-profiler` waste breakdown & monthly dollar savings estimator.
- **[Prefix-Affinity KV Routing Estimator](tools/index.html#kv-route)** — Analytical cluster cache hit rate & TTFT reduction across `R` replicas (`p2InferRoute`).
