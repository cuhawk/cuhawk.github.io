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

MCP clients see a tool's name, description and schema. If a server changes what it advertises under an approved name, approval can outlive the definition it was based on. The control I'm targeting for [MCPShield](https://github.com/cuhawk/MCPShield) **v1.1.0** is a SHA-256 pin over a canonical representation of the reviewed `tools/list` definition, including its description and input schema. Recompute it for later listings and require review when a digest changes. The digest covers the advertised definition. The call still needs its own policy and execution isolation.

```text
reviewed definition -> canonical bytes -> SHA-256 -> approved pin
current definition  -> canonical bytes -> SHA-256 -> compare with pin
```

[Lab Note 2](coding-agent-context-waste-ctx-profiler.md) profiled **8,501,429 tokens** across 182 turns using [ctx-profiler](https://github.com/cuhawk/ctx-profiler). For **v0.2.0**, the target is to diff two captured sessions by category. Compare the total alongside deltas for file re-reads, tool-output bloat and repeated schemas. I would keep the task and model fixed when using that diff to judge a change in the harness.

The [BastionAuth](https://github.com/cuhawk/BastionAuth) **v1.1.0** target covers a different check: whether the current authentication meets the assurance or freshness required by a sensitive resource. [RFC 9470](https://www.rfc-editor.org/rfc/rfc9470.html#section-3) defines a Bearer challenge with `insufficient_user_authentication` and the required `acr_values`, `max_age`, or both. The client can request a token that satisfies the challenge before retrying.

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
