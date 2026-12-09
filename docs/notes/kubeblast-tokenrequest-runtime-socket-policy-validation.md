# Chaining Kubernetes `TokenRequest` & Runtime Sockets to Cloud Admin — and Validating Generated OPA/Kyverno Policies Against Real Binaries

**Date:** `2026-12-09` · **Release:** [KubeBlast v1.1.0](https://github.com/cuhawk/KubeBlast/releases/tag/v1.1.0) (`06541b4`) · **Validators:** `opa v1.4.2`, `kyverno v1.17.0`, `pytest 9.2.0`

Kubernetes authorization audits routinely flag `cluster-admin` bindings and `privileged: true` pods while missing two quieter paths that reach the same host or cloud-admin boundary:

1. **RBAC `create` on `serviceaccounts/token` (`TokenRequest` API):** A role with zero `impersonate` or `pods/exec` grants can mint a short-lived projected OIDC token for any ServiceAccount in scope — including one annotated for AWS IRSA, EKS Pod Identity, GKE Workload Identity, or Azure Entra Federated Identity — and step straight into cloud IAM.
2. **Non-privileged host escapes:** Containers with `privileged: false` still reach host root via `hostPath` mounts of container runtime sockets (`/var/run/docker.sock`, `/run/containerd/containerd.sock`, `/run/crio/crio.sock`, or parent `/var/run`, `/run`, `/`), Linux capabilities (`SYS_ADMIN`, `SYS_PTRACE`, `SYS_MODULE`, `DAC_READ_SEARCH`, `BPF`, `ALL`), or `hostPID: true` / `hostNetwork: true`.

In [KubeBlast v1.1.0](https://github.com/cuhawk/KubeBlast/releases/tag/v1.1.0), I added graph edges, minimum-cut remediation hooks, SARIF 2.1.0 output, and policy generators for all five vectors, then ran the generated policies through the real `opa` and `kyverno` CLIs rather than trusting string assertions.

---

## 1. Modeling Admission Asymmetry (Running `Pod` vs. Controller Template)

PodSecurity Admission (`pod-security.kubernetes.io/enforce: baseline` or `restricted`) rejects **new** `Deployment` or `DaemonSet` pods requesting `hostPID`, `hostNetwork`, `hostPath`, or dangerous Linux capabilities, but it **does not evict already-running `Pod` objects**.

KubeBlast models that split directly on graph edges:

| Edge Rule | Trigger | Impact | Blocked by `baseline`/`restricted` on Controllers? | Traversable on Existing `Pod`? |
| --- | --- | ---: | :---: | :---: |
| `k8s_runtime_socket` | `hostPath.path` mounts runtime socket or parent (`/var/run`, `/run`, `/`) | `9` | Yes | Yes |
| `k8s_dangerous_cap` | `capabilities.add` includes `SYS_ADMIN`, `SYS_PTRACE`, `SYS_MODULE`, `DAC_READ_SEARCH`, `BPF`, or `ALL` | `8` | Yes | Yes |
| `k8s_host_pid` | `spec.hostPID: true` | `8` | Yes | Yes |
| `k8s_host_network` | `spec.hostNetwork: true` | `7` | Yes | Yes |
| `k8s_token_create` | RBAC `create` on `serviceaccounts/token` / `*/token` | chained | N/A (RBAC) | N/A (RBAC) |

On the new `examples/v110/vulnerable` fixture, a plain namespaced user (`ci-bot`) bound to `Role/token-minter` reaches `aws:admin-capability` through `k8s_token_create -> aws_irsa -> aws_admin`, and `minimum_cut_set()` includes `k8s_token_create` as a remediable RBAC cut edge. On `examples/v110/hardened` (`restricted` namespace, `drop: ["ALL"]`, `add: ["NET_BIND_SERVICE"]`, read-only `pods` role), KubeBlast reports `0` paths and `0` findings.

---

## 2. Two Policy Bugs Only Real `kyverno apply` Caught

Unit tests that only parse YAML or check substrings miss real admission-engine behavior. Running `kyverno v1.17.0` (`kyverno apply`) in Docker against `examples/v110/hardened/cluster.yaml` caught two false positives immediately:

1. **Missing conditional anchor on `volumes`:** A legacy Kyverno pattern `{"volumes": [{"X(hostPath)": "null"}]}` fails on hardened `Deployment` workloads that omit `volumes` entirely (`rule autogen-k8s-hostpath failed at path /spec/template/spec/volumes/`). Switching to the conditional anchor `{"=(volumes)": [{"X(hostPath)": "null"}]}` makes the rule pass cleanly when no volumes are mounted while still rejecting any `hostPath`.
2. **Globbing in legacy Kyverno `AnyIn` vs. literal membership in CEL `ValidatingPolicy`:** In legacy Kyverno `ClusterPolicy`, putting literal `"*"` inside an `AnyIn` value list (for example `verbs: ["create", "*"]`) is evaluated as a wildcard glob — causing a harmless `Role` with `verbs: ["get", "list"]` and `resources: ["pods"]` to fail `k8s-token-create`. In contrast, KubeBlast's CEL `ValidatingPolicy` (`v in ["create", "*"]`) and OPA Rego (`verb in ["create", "*"]`) evaluate exact literal membership, matching Kubernetes RBAC `"*"` grants without false-positiving on ordinary read-only roles.

Both `opa check --strict` / `opa eval` (`opa v1.4.2`) and `kyverno apply` on `validating-policy.yaml` (`kyverno v1.17.0`) now run inside `tests/test_v110.py` and GitHub Actions CI across Python 3.12, 3.13, and 3.14.

---

## 3. Measured Verification (`06541b4`)

Measured in Docker (`python:3.12-bookworm`, Linux x86-64) with `python -m pytest -q` and `python benchmarks/run_bench.py --repetitions 10`:

| Check | Result |
| --- | --- |
| Full test suite (`pytest`, incl. real `opa v1.4.2` & `kyverno v1.17.0`) | `118 passed, 0 failed` (`3.45 s`) |
| Labeled `wave6` + `v110` corpora (`vulnerable` & `hardened`) | `100.0%` precision, `100.0%` recall, `0` false positives |
| Synthetic `500`-node graph (`499` edges) | Construction `1.753 ms` p50 · Pathfinding `4.185 ms` p50 |
| Synthetic `2,000`-node graph (`1,999` edges) | Construction `8.394 ms` p50 · Pathfinding `20.415 ms` p50 |
| GitHub Actions CI (`3.12` / `3.13` / `3.14` + `opa` + `kyverno`) | Green (`48292574205`, `48292574158`) |

---

## 4. Scope & Honest Limits

KubeBlast analyzes offline static Kubernetes manifests, Terraform HCL, and cloud IAM snapshots. It does not observe live mutating admission webhooks, runtime `exec` calls, or kernel syscalls inside running containers — pair offline graph cuts with runtime eBPF enforcement (`AegisMesh` / `Tetragon`) and CI supply-chain scanning (`ActionHound`).

- **Release & source:** [github.com/cuhawk/KubeBlast/releases/tag/v1.1.0](https://github.com/cuhawk/KubeBlast/releases/tag/v1.1.0)
- **Interactive demo:** [KubeBlast Browser Showcase](../demos/index.html)
