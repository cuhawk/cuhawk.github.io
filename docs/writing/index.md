# Engineering Case Studies

Deep technical teardowns of production-grade security and AI infrastructure systems I designed, built, and benchmarked. Every number below comes from reproducible test suites and committed benchmark runs—never synthetic estimates.

---

## 1. [Zero-Trust MCP Gateways: Blocking 4,000 Unsafe Tool Calls with OAuth 2.1, SPIFFE mTLS & 2.5 ms Sandboxing](mcp-zero-trust-sandboxing.md)
**Systems:** [MCPShield](https://github.com/cuhawk/MCPShield) · [MCP-VulnLab](https://github.com/cuhawk/MCP-VulnLab)  
**Topics:** Model Context Protocol (`2025-11-25`), Streamable HTTP Host/Origin hardening, OAuth 2.1 capability attenuation, upstream SPIFFE X.509-SVID mTLS, indirect prompt-injection & canary taint locking, BM25 schema pruning (`91.6%` token reduction), Linux Bubblewrap `SandboxRunner` (`2.525 ms` p50).

## 2. [Hardening Multi-Tenant SaaS Auth: Building a 4,365 req/s Go OAuth 2.1 + PostgreSQL 16 `FORCE RLS` Server](oauth21-postgres-force-rls.md)
**Systems:** [BastionAuth](https://github.com/cuhawk/BastionAuth) · [AegisMesh](https://github.com/cuhawk/AegisMesh)  
**Topics:** RFC 9126 PAR, RFC 9396 RAR, RFC 9101 Signed JAR, RFC 7523 `private_key_jwt`, RFC 8693 Delegated Token Exchange, DPoP sender-constrained tokens, MCP Client ID Metadata Documents (CIMD), PostgreSQL 16 `FORCE ROW LEVEL SECURITY`, and formal policy compilation (`115/115` hostile mutations caught).

## 3. [Deterministic AI Agent Reliability & Prefix-Affinity LLM Routing](deterministic-agent-evals-and-kv-routing.md)
**Systems:** [AgentReliabilityLab](https://github.com/cuhawk/AgentReliabilityLab) · [Harness3](https://github.com/cuhawk/Harness3) · [p2InferRoute](https://github.com/cuhawk/p2InferRoute)  
**Topics:** Ordinal-keyed fault injection (`92` scenarios, `21` fault types), `pass@k` / `pass^k`, Rogan–Gladen judge calibration ($\kappa = 0.1027$ failure analysis), UK AISI `Inspect AI` export, SQLite crash-replay checkpoints (`6/6` exits recovered, `0` duplicate side effects), and prefix-affinity SSE routing (`-23.8%` p99 TTFT, `-41.7%` mean TPOT on live `llama.cpp` replicas).

---

Also see: **[Interactive Browser Demos](../demos/index.html)** · **[Local AI & GPU Optimization Notes](../local-ai/index.md)** · **[Offensive Security & Red-Team Notes](../pentesting/index.md)**
