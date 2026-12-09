# Closing MCP Streamable HTTP Auth Gaps: RFC 9728 Metadata, Principal-Bound Sessions & Fail-Closed Tool Permissions

**Date:** `2026-12-10` · **Release:** [MCPShield v1.2.0](https://github.com/cuhawk/MCPShield/releases/tag/v1.2.0) · **Upstream PR:** [BerriAI/litellm#57583](https://github.com/BerriAI/litellm/pull/57583) · **Suites:** `173/173` MCPShield pytest + `764/764` LiteLLM MCP auth pytest

---

## 1. Two Distinct Failure Modes in Production MCP Gateways

Most Model Context Protocol (MCP) gateways verify a Bearer token on entry and call it done. In practice, two failure modes keep showing up once an MCP gateway fronts real multi-tenant tools over Streamable HTTP (`2025-11-25`):

1. **Unbound `MCP-Session-Id` & loose OAuth 2.1 plumbing**: A client passes a server-issued `MCP-Session-Id` across requests, or supplies its own session ID during `initialize` (session fixation). If the gateway does not bind each `MCP-Session-Id` to the authenticated `(sub, client_id)` principal, a leaked or guessed session ID can be replayed by another caller — and without RFC 9728 Protected Resource Metadata + RFC 6750 `insufficient_scope` challenges, clients cannot perform clean OAuth 2.1 discovery or scope step-up.
2. **Fail-open exception fallbacks on tool allowlists**: When a gateway represents "unrestricted access" as `None` and "deny all tools" as `[]`, any `except Exception: return None` turns a transient database, cache, or toolset-lookup fault into full-server tool execution for a read-only virtual key.

---

## 2. What Shipped in MCPShield v1.2.0

In [MCPShield v1.2.0](https://github.com/cuhawk/MCPShield/releases/tag/v1.2.0), we closed the Streamable HTTP auth and session layer without breaking backwards compatibility for existing JSON-RPC callers:

- **RFC 9728 Protected Resource Metadata & RFC 6750 Challenges (`oauth_metadata.py`)**:
  - Serves `GET /.well-known/oauth-protected-resource` (and the resource subpath `/.well-known/oauth-protected-resource/mcp`) behind `TransportGuard` Host/Origin checks with `Cache-Control: no-store`.
  - Rejects non-HTTPS non-loopback URIs, embedded userinfo, query strings, fragments, and control characters (preventing header splitting in `WWW-Authenticate`).
  - Emits `WWW-Authenticate: Bearer resource_metadata="..."` on missing tokens, adds `error="invalid_token"` on rejected tokens, and supports opt-in HTTP `403` `error="insufficient_scope", scope="..."` step-up challenges (`--http-step-up`).
- **Multi-Algorithm `JWTBearer`, `kid` Rotation Keyring & Fail-Closed `JTIReplayGuard` (`oauth.py`)**:
  - Supports `RS256` (`>=2048`-bit RSA), `ES256` (EC P-256), and `EdDSA` (Ed25519) with strict **key-type-to-algorithm pinning** so a `kid` entry can never be abused for algorithm confusion.
  - Unknown or missing `kid` headers fail closed.
  - `JTIReplayGuard` provides bounded-memory token revocation and optional single-use `jti` replay blocking (`--single-use-jti`). When capacity fills with unexpired entries, it fails closed rather than evicting active entries.
- **Principal-Bound `MCP-Session-Id` Lifecycle (`session_guard.py`)**:
  - Rejects client-supplied `MCP-Session-Id` headers on `initialize` (`400`, blocking session fixation).
  - Generates a 256-bit CSPRNG `MCP-Session-Id` bound to `jwt:<sub>\x00<client_id>` (or SHA-256 hash of a static bearer) with an absolute TTL and bounded session cap (`503` fail-closed at limit).
  - Cross-principal replay on `POST /mcp` or `DELETE /mcp` is blocked with HTTP `403` and logged as `session_hijack_blocked`; expired or terminated sessions fail closed with HTTP `404`.
  - Notice that when the **same** principal (`alice`, `cli-1`) steps up from a read-only token to a write-scoped token, the session remains valid without re-initializing, while a different principal (`mallory`, `cli-2`) is rejected immediately.

---

## 3. Empirical Benchmarks (`1,000` Measured Iterations, `100` Warm-Up, Python 3.12 Linux Docker)

Full reproducible command: `python benchmarks/run_bench.py --iterations 1000 --warmup 100` ([`benchmarks/RESULTS.md`](https://github.com/cuhawk/MCPShield/blob/main/benchmarks/RESULTS.md)).

| Operation | Samples | Intercepted | p50 (ms) | p95 (ms) | p99 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Compliant ASGI requests (`read` + `write`) | 2,000 | 0 (`0.0%`) | 0.922 | 2.001 | 4.246 |
| Non-compliant ASGI requests (Origin, version, tool, canary) | 4,000 | 4,000 (`100.0%`) | 0.722 | 1.616 | 3.537 |
| **EdDSA `JWTBearer` + `kid` keyring + `JTIReplayGuard`** | 1,000 | — | **0.0964** | 0.2119 | 0.3670 |
| **`SessionBinder` `MCP-Session-Id` principal validation** | 1,000 | — | **0.0004** | 0.0004 | 0.0005 |
| SPIFFE SVID peer verification | 1,000 | — | 0.172 | 0.313 | 0.541 |
| BM25 tool pruning (`k=5`, 60 tools) | 6 queries | `12/12` Recall@5 | — | — | `91.6%` token cut |

The entire EdDSA + `kid` keyring + JTI replay check adds under **0.10 ms** at median, and constant-time `MCP-Session-Id` principal binding adds **0.4 microseconds** — effectively free compared to network or LLM latency.

---

## 4. Real-World Fail-Open Lesson from `BerriAI/litellm#57460`

While auditing LiteLLM's MCP authorization layer for [issue #57460](https://github.com/BerriAI/litellm/issues/57460) (fixed in [PR #57583](https://github.com/BerriAI/litellm/pull/57583)), `MCPRequestHandler.get_allowed_tools_for_server` used `None` to mean "allow all tools" and `[]` to mean "deny all tools". Its outer `except Exception` block returned `[]` for keyless admitted subjects and `UnloadableEntitlementError`, but fell back to `None` for plain virtual keys and JWTs on any unexpected exception (such as a transient DB or cache error during team or toolset lookup).

Running all `764` tests in LiteLLM's MCP auth suite after switching that catch block to unconditional `return []` exposed an instructive surprise:

1. One recovery test (`test_catalog_entitlement_transient_failure_recovers_for_next_caller`) had explicitly asserted the old fail-open `None` on the first call's `RuntimeError` before asserting recovery to `["allowed"]` on the second call.
2. Three parameterized cases of `test_token_minted_credential_lists_tools_for_every_scope_shape` had never seeded `team-eng` into their fake store. Every run had been throwing `HTTPException(404: "Team doesn't exist in db")` inside `get_allowed_tools_for_server` and silently passing only because the outer `except Exception` swallowed the 404 and returned `None` (allow-all).

Seeding `team-eng` cleanly and updating the transient-fault assertion brought all **`764/764`** tests green — a strong reminder that `None`-as-allow-all return contracts should **never** share an exception fallback with error recovery.
