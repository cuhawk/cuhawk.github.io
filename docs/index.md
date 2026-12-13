# Soural D (`cuhawk`)

**AI Security, Agentic Infrastructure & Offensive Security Engineer**  
Go · Python · TypeScript · Kubernetes / Cilium / SPIFFE · OAuth 2.1 · MCP Security · LLM Inference

> **Verified Credentials & Track Record:** `OSCP` · `OSEP` · `CRTE` · `Synack Red Team (SRT L4)` · `#3 All-Time Netlify (HackerOne)` · `MSc Computer Science (Swansea University, UK)`

[Read AI Systems Lab Notes](notes/index.md){ .md-button .md-button--primary }
[Launch Core AI Calculators](tools/index.html){ .md-button }
[Evidence & Reproductions](evidence.md){ .md-button }
[Interactive Demos](demos/index.html){ .md-button }
[GitHub (`cuhawk`)](https://github.com/cuhawk){ .md-button }
[RSS Feed](feed.xml){ .md-button }
[Contact: `soural@sourald.com`](mailto:soural@sourald.com){ .md-button }

---

## Applied AI Systems Lab (Reproducible Core AI Research)

Alongside security engineering, I run an independent **Applied AI Systems Lab** focused on consumer-GPU inference economics, coding-agent context profiling, durable agent execution, GRPO/RLVR post-training, and evaluation integrity. The notes link to measurements, reproduction steps and upstream changes.

- **[Lab Note 10: 6.29M Context Slots at 361.8 tok/s on One 16 GB Laptop GPU](notes/basalt-6m-context-16gb-rtx5080.md)** — `4×1M + 2×512K + 4×256K` multi-agent serving (`5.17×` vs stock `6×1M`, `0.00 GiB` SSD spill, `9/9` simultaneous needles @ `900K+450K+200K`) via [`cuhawk/basalt`](https://github.com/cuhawk/basalt/tree/feat/kv-host-slab-pool) + [`cuhawk/basalt-swarm`](https://github.com/cuhawk/basalt-swarm) (`56.9 MiB` RSS).
- **[Lab Note 1: RTX 5080 16 GB Offload Cliff & `llama.cpp` KV Audit](notes/rtx5080-27b-offload-cliff-and-kv-audit.md)** — Live `Qwen3.8-27B` sweep (`-62.0%` decode collapse when spilling just 8 layers) + `<think>` reinjection penalty (`6.7×` re-evaluated tokens/turn).
- **[Lab Note 2: Coding-Agent Context Waste (`ctx-profiler`)](notes/coding-agent-context-waste-ctx-profiler.md)** — Exact MECE attribution across `8.5M` multi-agent tokens (`56.84%` avoidable waste, `-61.65%` under compaction).
- **[Lab Note 3: 240-Kill `SIGKILL` Agent Chaos & Hierarchical RAG](notes/agent-chaos-and-doc-hierarchy-rag.md)** — `160` naive vs `80` uncoordinated vs `0` WAL-journal duplicate side effects, plus `0.5208 → 1.0000` Recall@5 document-hierarchy ablation.
- **[Lab Note 4: GRPO 16 GB VRAM Ceilings & RLVR Reward-Gaming Audit](notes/grpo-16gb-vram-ceilings-and-reward-gaming.md)** — 30-row analytical RTX 5080/L4 ceiling sweep (`21/30` vs `27/30` fit), CPU 3-seed k3 KL stability, and `5/9` accepted adversarial verifier probes.
- **[Lab Note 5: Hardening AI Agent Permission Fences, Shell Escaping & MCP Tool Pinning](notes/hardening-agent-permission-fences-and-mcp-tool-pinning.md)** — Command matching and workspace fences from DeepCode #345, format-specific escaping and MCP tool integrity.
- **[Interactive Core AI Tools](tools/index.html)** — Zero-install KV-Cache & VRAM-Fit Calculator, Coding-Agent Token-Budget Simulator, and Prefix-Affinity Routing Estimator.
- **[`grpo-16gb`](https://github.com/cuhawk/grpo-16gb)** — Reproducible 16 GB / Colab GRPO & RLVR toolkit (`34` pytest in suite) with the [GRPO 16 GB audit](notes/grpo-16gb-vram-ceilings-and-reward-gaming.md), deterministic verifiers, and 3-seed bootstrap CIs.
- **[`ctx-profiler` v0.1.1](https://github.com/cuhawk/ctx-profiler)** — `58` pytest in suite, including the `gemini-cli` parser; [Lab Note 2](notes/coding-agent-context-waste-ctx-profiler.md) profiles `8.5M` coding-agent tokens.

---

## 30-Second Proof Snapshot

I break enterprise web, cloud, and AI systems offensively—and build the deterministic guardrails, zero-trust gateways, policy compilers, and evaluation harnesses that close those bug classes structurally.

| Track | Highlights & Measured Outcomes |
| :--- | :--- |
| **Offensive Security & Bug Bounty** | **Synack Red Team Level 4** across private NDA enterprise web/API/cloud engagements (invited to Synack Birmingham 2024 & 2025). Ranked **[#3 all-time on Netlify's HackerOne leaderboard](https://hackerone.com/netlify/thanks)** for OAuth 2.0/OIDC, multi-tenant authorization, IDOR/BOLA, SSRF, and CSPT disclosures. |
| **AI & Agentic Security Systems** | Built **[MCPShield](https://github.com/cuhawk/MCPShield)** (`4,000/4,000` unsafe MCP calls blocked, `91.6%` schema token cut, `2.525 ms` Bubblewrap sandbox p50), **[AgentReliabilityLab](https://github.com/cuhawk/AgentReliabilityLab)** (`92` deterministic eval scenarios / `17` categories, `276/276` guarded trials pass, `Inspect AI` export), and **[Harness3](https://github.com/cuhawk/Harness3)** (`6/6` crash replays w/ `0` duplicate side effects, `0.023 ms` signed HITL gate). |
| **Zero-Trust Auth, Cloud & Telemetry** | Built **[BastionAuth](https://github.com/cuhawk/BastionAuth)** (Go OAuth 2.1 PAR/RAR/JAR/DPoP/RFC 8693/MCP CIMD + Postgres 16 `FORCE RLS`, `4,365.89 req/s`, `99` `-race` subtests), **[AegisMesh](https://github.com/cuhawk/AegisMesh)** (`115/115` hostile policy mutations caught across Cilium/Istio/SPIFFE/Tetragon/Kyverno/AWS/GCP), and **[SignalLedger](https://github.com/cuhawk/SignalLedger)** (Go + DuckDB OCSF v1.1 + RFC 6962 Merkle proofs + `27` ISO 42001 / EU AI Act checks in `94.9 ms`). |
| **Program Analysis & LLM Serving** | Built **[PatchForge](https://github.com/cuhawk/PatchForge)** (`100%` P/R across `74` TS taint fixtures at `1.29 ms/file`), **[ASTRA](https://github.com/cuhawk/ASTRA)** (async JS callgraph & runtime taint), **[p2InferRoute](https://github.com/cuhawk/p2InferRoute)** (prefix-affinity routing cut `llama.cpp` p99 TTFT `2,992 -> 2,281 ms` & mean TPOT `-41.7%`), and **[Local AI benchmarks](local-ai/index.md)** (`DeepSeek-V4-Flash` `7.1 -> 14.05 tok/s` on 16 GB RTX 5080). |

---

## Featured Engineering Case Studies

1. **[Zero-Trust MCP Gateways & Sandboxing](writing/mcp-zero-trust-sandboxing.md)** — Enforcing OAuth 2.1 scope attenuation, upstream SPIFFE mTLS, indirect prompt-injection taint locks, BM25 schema pruning (`91.6%` token reduction), and Bubblewrap isolation (`2.525 ms` p50).
2. **[Hardening Multi-Tenant SaaS Auth with Go OAuth 2.1 + PostgreSQL 16 `FORCE RLS`](writing/oauth21-postgres-force-rls.md)** — Designing PAR, RAR, signed JAR, `private_key_jwt`, RFC 8693 delegated token exchange, DPoP sender-constrained tokens, and fail-closed database isolation (`4,365.89 req/s`, `99` `-race` subtests).
3. **[Deterministic Agent Reliability & Prefix-Affinity LLM Routing](writing/deterministic-agent-evals-and-kv-routing.md)** — Replacing noisy LLM-as-a-judge wrappers ($\kappa = 0.1027$) with ordinal-keyed fault injection (`92` scenarios, `100%` `pass^3`), SQLite crash-replay checkpoints, and prefix-aware SSE gateway routing.

---

## Open-Source Engineering Portfolio

| Repository | Focus | Core Technical Proof |
| :--- | :--- | :--- |
| **[`basalt-swarm`](https://github.com/cuhawk/basalt-swarm)** & **[`basalt` Fork](https://github.com/cuhawk/basalt/tree/feat/kv-host-slab-pool)** | Multi-Agent Tiered Context Serving (CUDA + Python) | `4×1M + 2×512K + 4×256K` (`6.29M` slots) on 16 GB RTX 5080 · `361.8 tok/s` (`5.17×`) · `0.00 GiB` SSD spill · `9/9` live needles @ `900K+450K+200K` · `0` memcheck errors · `46` pytest |
| **[MCPShield](https://github.com/cuhawk/MCPShield)** | Zero-Trust MCP & Streamable HTTP Proxy | `4,000/4,000` unsafe calls blocked · `91.6%` BM25 token cut (`12/12` Recall@5) · `2.525 ms` Bubblewrap p50 · `128` pytest |
| **[BastionAuth](https://github.com/cuhawk/BastionAuth)** | Go OAuth 2.1 + Postgres 16 `FORCE RLS` | PAR/RAR/JAR/DPoP/RFC 8693/7009/7662/8414/9728 + MCP CIMD · `4,365.89 req/s` (`16` workers) · `99` `-race` subtests |
| **[AegisMesh](https://github.com/cuhawk/AegisMesh)** | Zero-Trust Policy Compiler & Prover | Cilium L7, Istio, SPIFFE, Gateway API, Tetragon, Kyverno, AWS/GCP IAM · `115/115` hostile mutations caught · `10.83 ms` p95 (`1k` nodes) |
| **[SignalLedger](https://github.com/cuhawk/SignalLedger)** | OCSF Telemetry, Merkle Proofs & AI Compliance | Go + DuckDB (`1,539` events in `77.1 ms`, `0/1,452` FPs) · `16/16` tamper/rollback cases rejected · `27` ISO 42001 / EU AI Act checks (`94.9 ms`) |
| **[AgentReliabilityLab](https://github.com/cuhawk/AgentReliabilityLab)** | Deterministic Agent Eval & RLVR Harness | `92` offline scenarios / `17` categories · `276/276` guarded trials pass (`0.644 ms` p50) · `Inspect AI` export · Rogan–Gladen CI |
| **[Harness3](https://github.com/cuhawk/Harness3)** | Durable Multi-Tool Agent Runtime | SQLite crash-replay (`6/6` exits recovered, `0` duplicate side effects, `1.404 ms` p50) · signed HITL RBAC (`0.023 ms` p50) · `300` pytest |
| **[p2InferRoute](https://github.com/cuhawk/p2InferRoute)** | OpenAI-Compatible LLM Routing Gateway | SSE `TTFT`/`TPOT`/`SLO Goodput` · prefix-affinity (`46.74% -> 55.76%` KV hit, p99 TTFT `2,992 -> 2,281 ms`) · strict JSON Schema cascade |
| **[PatchForge](https://github.com/cuhawk/PatchForge)** & **[ASTRA](https://github.com/cuhawk/ASTRA)** | Static & Runtime JS/TS Security Analysis | TS Compiler API taint + `SARIF 2.1.0` (`100%` P/R across `74` fixtures, `1.29 ms/file`) · async JS callgraph & runtime coverage |
| **[KubeBlast](https://github.com/cuhawk/KubeBlast)** & **[ActionHound](https://github.com/cuhawk/ActionHound)** | Cloud IAM/K8s & CI/CD Supply-Chain Security | AWS/GCP/Azure ↔ K8s RBAC min-cut remediation (`98` pytest) · GitHub Actions/GitLab CI OIDC scanner (`148` pytest, `64/64` SARIF) |
| **[GraphRAGAgent](https://github.com/cuhawk/GraphRAGAgent)** & **[MCP-VulnLab](https://github.com/cuhawk/MCP-VulnLab)** | Provenance GraphRAG & Static MCP Auditing | Verbatim span citations (`41/41`), calibrated refusal (`13/13`), `0.9848` MRR@10 · interprocedural MCP static auditor (`104` pytest) |

---

## Verified Identity & Contact

* **Email:** [soural@sourald.com](mailto:soural@sourald.com)
* **Security Policy:** [`/.well-known/security.txt`](https://sourald.com/.well-known/security.txt)
* **GitHub:** <a rel="me" href="https://github.com/cuhawk">github.com/cuhawk</a>
* **X (Twitter):** <a rel="me" href="https://x.com/DandothiSoural">@DandothiSoural</a>
* **Hugging Face:** <a rel="me" href="https://huggingface.co/cuhawk17">huggingface.co/cuhawk17</a> · [Core AI Systems Benchmarks Dataset](https://huggingface.co/datasets/cuhawk17/core-ai-systems-benchmarks)
* **LinkedIn:** <a rel="me" href="https://www.linkedin.com/in/souralcuhawk/">linkedin.com/in/souralcuhawk</a>
* **HackerOne:** <a rel="me" href="https://hackerone.com/cuhawk">hackerone.com/cuhawk</a> (Netlify Hall of Fame #3 All-Time)
* **Bugcrowd:** <a rel="me" href="https://bugcrowd.com/Cuhawk">bugcrowd.com/Cuhawk</a> · **Hack The Box:** [Profile](https://app.hackthebox.eu/profile/542571)

*Available for AI Security, Application/Product Security, Offensive Security, Cloud Security, and Agentic Systems roles (Global Remote or sponsored relocation across the UK, EU, US, and Canada).*
