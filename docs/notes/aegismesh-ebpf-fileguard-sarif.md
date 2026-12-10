# Compiling Tetragon eBPF Credential-File Guards & SARIF 2.1.0 Gates — Plus Fixing Denylist Bypass and FIFO Hangs in Nuclei

**Date:** `2026-12-10` · **Release:** [AegisMesh v1.1.0](https://github.com/cuhawk/AegisMesh/releases/tag/v1.1.0) · **Upstream PR:** [projectdiscovery/nuclei#8732](https://github.com/projectdiscovery/nuclei/pull/8732) · **Checks:** `96/96` AegisMesh hostile mutations caught (`go test -race`) + `44/44` Nuclei file-protocol `-race` tests

---

## 1. Two Recurring Failures in Static & Runtime Security Tooling

Across Kubernetes runtime enforcement and local file-protocol scanning, two opposite but closely related bugs keep surfacing in production security tooling:

1. **Network + exec isolation without credential-file open guards (and non-SARIF CLI exits):** A pod running an untrusted or MCP-connected agent may already have Cilium L7/DNS policies and a Tetragon `bprm_check_security` exec allowlist, yet an allowed interpreter or helper process can still `open()` `/var/run/secrets/kubernetes.io/serviceaccount/token` or `/proc/self/environ`. Meanwhile, teams wiring static policy provers into GitHub Actions need native SARIF 2.1.0 output with stable rule IDs and CVSS-mapped severities rather than scraping stderr.
2. **Allowlist-before-denylist short circuits & blocking opens on special files:** In `projectdiscovery/nuclei`'s `file` protocol (`#8728`), `validatePath` returned `true` as soon as an extension or MIME allowlist matched — before ever checking path, directory, or filename `denylist` exclusions — while `findDirectoryMatches` passed FIFOs and device nodes straight into `os.Open`, hanging scan workers indefinitely.

---

## 2. What Shipped in AegisMesh v1.1.0 (Wave 7)

In [AegisMesh v1.1.0](https://github.com/cuhawk/AegisMesh/releases/tag/v1.1.0) (CI run [`48613620823`](https://github.com/cuhawk/AegisMesh/actions/runs/48613620823) green across Go 1.24 `-race`, `opa v1.4.2 --strict`, `kyverno v1.16.0`, `terraform v1.12.2`, and pinned Tetragon v1.5.0 / Cilium v1.19.6 / Istio 1.31.4 CRDs):

- **Tetragon `security_file_open` eBPF `fileGuard` (`internal/prover/wave7.go`, `internal/compiler/wave7.go`):**
  - Workloads declare `fileGuard.denyPaths`, optional `allowBinaries`, and `action` (`Override` EACCES `-13` or `Sigkill`).
  - The static Go prover enforces **14 new hostile-mutation invariants** (expanding coverage from `82/82` to **`96/96`** hostile mutations caught): rejects empty/relative/traversal/glob/root-wildcard/duplicate `denyPaths`, rejects any `allowBinaries` entry outside `execAllowlist`, and requires any `untrusted` workload declaring `fileGuard` to cover both Kubernetes ServiceAccount token paths (`/var/run/secrets/kubernetes.io/serviceaccount`) and `/proc/self/environ`.
  - Compiles a Tetragon v1.5.0 CRD-validated `TracingPolicyNamespaced` (`<workload>-fileguard`) hooking `security_file_open` with `Prefix` path matching and `matchBinaries` `NotIn` scoping.
- **Native SARIF 2.1.0 Prover & Drift Export (`internal/sarif`):**
  - Both `aegismesh prove` and `aegismesh drift` now accept `-format text|json|sarif` and `-sarif FILE`.
  - Classifies prover violations deterministically into `AEGIS-001`..`AEGIS-010` (and live cluster drift into `AEGIS-DRIFT-001`) with `security-severity` CVSS metadata and witness chains while still exiting non-zero for CI gates.

### Reproducible Commands & Measured Latency (`go1.24.13`, Linux Docker, 50 runs/row)

```sh
go run ./cmd/aegismesh prove -intent examples/wave7.json -format sarif -sarif prove.sarif.json
go run ./cmd/aegismesh compile -intent examples/wave7.json -previous-tf examples/legacy-iam.tf.json -out ./compiled-wave7
go run ./cmd/aegismesh drift -intent examples/wave7.json -live ./compiled-wave7/verified-live.json -format sarif -sarif drift.sarif.json
```

| Workload Nodes | Operation | p50 (ms) | p95 (ms) | p99 (ms) | Allocated (MiB/run) |
| ---: | --- | ---: | ---: | ---: | ---: |
| 50 | Proof | 0.47 | 1.81 | 3.22 | 0.08 |
| 50 | Compile | 2.59 | 8.87 | 13.02 | 1.12 |
| 250 | Proof | 2.12 | 6.30 | 14.63 | 0.74 |
| 250 | Compile | 19.81 | 33.12 | 36.65 | 5.90 |
| 1,000 | Proof | 32.62 | 46.88 | 60.63 | 5.90 |
| 1,000 | Compile | 71.50 | 112.52 | 146.67 | 26.32 |

---

## 3. Fixing Denylist Precedence & FIFO Hangs Upstream (`projectdiscovery/nuclei#8732`)

In [projectdiscovery/nuclei#8732](https://github.com/projectdiscovery/nuclei/pull/8732) (fixing `#8728` on `dev`), we separated built-in `defaultDenylist` extensions (`defaultDenyExtensions`) from user-configured `denylist` rules so `validatePath` enforces a clean 4-tier precedence:

1. **Explicit path / directory / filename denylist (`isPathInDenyList`)** — evaluated first, before extension checks or `readChunk` MIME reads.
2. **Explicit user extension (`denyExtensions`) and MIME (`denyMimeTypesChecks`) denylists** — user denies always win over allowlists (e.g., blocking a PNG disguised as `.txt` when `image/png` is denied).
3. **Explicit extension (`extensions`) and MIME (`mimeTypesChecks`) allowlists** — still override `defaultDenyExtensions` so `extensions: [".png"]` continues to scan images intentionally.
4. **Default extension denylist (`defaultDenyExtensions`)** — excludes media/archive types under `extensions: ["all"]`.

For filesystem traversal, `isRegularFile(path, d)` skips named pipes (FIFOs), sockets, and device nodes in directory walks (`findDirectoryMatches`), glob expansion (`findGlobPathMatches`), and direct targets (`findFileMatches`) without opening them, while resolving symlinks via `os.Stat` so symlinks to regular files keep working and symlinks to FIFOs are skipped immediately. Verified with `go vet` and `go test -race -v ./pkg/protocols/file/...` including a live Unix `syscall.Mkfifo` test (`find_unix_test.go`).
