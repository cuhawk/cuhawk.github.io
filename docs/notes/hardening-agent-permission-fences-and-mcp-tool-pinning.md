---
description: What DeepCode's workspace fence checks, why generated scripts and manifests need format-specific escaping, and how to verify MCP tool drift.
---

# Hardening AI Agent Permission Fences, Shell Escaping & MCP Tool Pinning

**Published:** `2026-12-07` · **Merged fix:** [DeepCode #345](https://github.com/HKUDS/DeepCode/pull/345) · **Submitted patch:** [CLI-Anything #788](https://github.com/HKUDS/CLI-Anything/pull/788)

---

## Permission rules have to match what runs

A shell permission rule sees text. The shell sees executable paths, arguments and command segments. A regex or prefix applied to the raw request can return a different decision for equivalent command spellings, and a prefix on a file path can cover a sibling directory by accident. I fixed both sides in [DeepCode #345](https://github.com/HKUDS/DeepCode/pull/345), which merged on December 5.

DeepCode now evaluates parsed command segments individually, keeps full executable paths available for rule matching and takes the strictest result across the segments. For file tools, it resolves paths before checking policy and evaluates every target in a multi-file patch independently. Containment is a path-component check against the canonical workspace root.

A check at decision time still leaves time for a directory to change before the write. On POSIX the file tools walk from the workspace directory using descriptor-relative opens with `O_DIRECTORY` and `O_NOFOLLOW` on directory components. This ties traversal to the opened directories. The PR reports **152 passing tests** across permission rules, native file tools and file-processor fences.

## Escape for the parser that receives the data

In [CLI-Anything #788](https://github.com/HKUDS/CLI-Anything/pull/788), I submitted fixes for two generated formats. A FreeCAD macro is Python source. Using Python's string literal representation keeps an object label or export path in one string literal. Passing an argument vector to FFmpeg avoids a shell parse, and the concat manifest still has its own grammar. Its writer quotes each filename for that grammar and rejects control characters that would break the record format.

```python
label = "Builder's plate"
macro_line = f"part.Label = {label!r}"
```

The FFmpeg path removes the temporary manifest in a `finally` block around execution. For a generator that also needs to cover a partially written manifest, give the temp directory an owner before the first write and keep that scope open until the child process exits.

## Pin MCP tool definitions and compare session costs

MCP clients see a tool's name, description and schema. If the server makes a change under the same name, the old approval can outlive the definition it covered. [MCPShield](https://github.com/cuhawk/MCPShield) [v1.1.0](https://github.com/cuhawk/MCPShield/releases/tag/v1.1.0) records a canonical SHA-256 digest for each reviewed `tools/list` definition. It includes the name, description, input schema and annotations. Reordering JSON object keys leaves the digest stable.

```yaml
require_pinned_tools: true
tool_lockfile: mcpshield.tools.lock.json
```

With pinning required, the gateway checks the live catalog before forwarding an authorized call and blocks drifted, removed and unpinned tools. `mcpshield verify-tools --fail-on-drift` makes catalog drift fail a CI check and can emit SARIF for review. The release reports **158 passing tests**. The digest covers the advertised definition. The call still needs scoped authorization and an authenticated upstream.

[Lab Note 2](coding-agent-context-waste-ctx-profiler.md) profiled **8,501,429 tokens** across 182 turns using [ctx-profiler](https://github.com/cuhawk/ctx-profiler). The [v0.2.0](https://github.com/cuhawk/ctx-profiler/releases/tag/v0.2.0) adds `ctx-profiler diff` for baseline and candidate sessions. It reports candidate-minus-baseline changes across all six token categories, the waste rate and estimated cost. In this example CI fails when waste rises by more than two percentage points and keeps the JSON report for diagnosis.

```bash
ctx-profiler diff baseline/ candidate/ --format json --out context-diff.json \
  --max-waste-delta-pct 2
```

Keep the model and workload fixed. The comparison sums every session in each input, so an extra transcript can move the totals by itself.

[BastionAuth](https://github.com/cuhawk/BastionAuth) [v1.1.0](https://github.com/cuhawk/BastionAuth/releases/tag/v1.1.0) checks the strength and freshness of the user's authentication at the protected route. If a valid token falls short, the route returns HTTP 401 with the [RFC 9470](https://www.rfc-editor.org/rfc/rfc9470.html#section-3) error `insufficient_user_authentication` and the applicable `acr_values` or `max_age`. The client can use those requirements in its next authorization request. BastionAuth carries the original `acr` and `auth_time` claims through code redemption, refresh and introspection. Refreshing a token therefore leaves the original login time available for a freshness check.

| Failure mode | Deterministic control |
| --- | --- |
| Different command spellings produce different decisions | Normalize parsed commands and apply the strictest decision across segments |
| A file target resolves outside the workspace, or a directory changes before use | Check canonical containment and walk from the opened workspace directory |
| Generated text changes the structure of a macro or manifest | Serialize values for the receiving grammar and scope temporary files to the operation |
| An approved MCP tool definition changes | Recompute its canonical SHA-256 digest and compare it to the reviewed pin |
| Context grows after a harness change | Diff token counts by category on matched sessions |
| A resource requires stronger or fresher authentication | Issue an RFC 9470 challenge with the resource's requirements |

## What I'd distrust

I would distrust a fence test that covers only one spelling or one file per call. I would also distrust a context comparison that changes the model, task and harness at once. The permission tests tell me whether a specific boundary holds. The session counts tell me where the context went.
