---
title: "6.29M Context Slots at 361.8 tok/s on One 16 GB Laptop GPU"
description: "How heterogeneous --slot-tiers, a zero-recapture lazy pinned host KV slab pool, elastic 2 MiB VMM QSA indexers, and a 57 MiB zero-copy swarm router fit 4×1M + 2×512K + 4×256K multi-agent serving onto a single 16 GB RTX 5080 Laptop GPU with 0.00 GiB SSD spill and 9/9 simultaneous needle recall at 900K+450K+200K."
image: https://sourald.com/notes/assets/basalt_6m_og_card.png
---

# 6.29M Context Slots at 361.8 tok/s on One 16 GB Laptop GPU

**Published:** `2026-12-13` · **Hardware:** `NVIDIA GeForce RTX 5080 Laptop GPU (16,303 MiB VRAM, Blackwell sm_120, 120W)` + `AMD Ryzen AI 9 HX 370` + `60.9 GiB RAM` · **Model:** `Qwen4-35B-A3B-abliterated-NVFP4.basalt` (`32.02 GiB`) · **Engine:** [`cuhawk/basalt`](https://github.com/cuhawk/basalt) ([`feat/slot-tiers`](https://github.com/cuhawk/basalt/tree/feat/slot-tiers) `d42a0e5` + [`feat/kv-host-slab-pool`](https://github.com/cuhawk/basalt/tree/feat/kv-host-slab-pool) `6336292`, based on `jesdga95/basalt v0.7.3` `fc721de`) · **Swarm Router:** [`cuhawk/basalt-swarm`](https://github.com/cuhawk/basalt-swarm) (`bbc1b0f`) · **Raw Artifacts:** [`baseline.json`](https://github.com/cuhawk/basalt-swarm/blob/main/bench/baseline.json) · [`results_stock.json`](https://github.com/cuhawk/basalt-swarm/blob/main/bench/results_stock.json) · [`results_tiered_fork.json`](https://github.com/cuhawk/basalt-swarm/blob/main/bench/results_tiered_fork.json)

![6.29M Context Slots at 361.8 tok/s on One 16 GB Laptop GPU](assets/basalt_6m_hero_2x.png)

---

## Claim

Running a real multi-agent coding swarm locally — where **4 architects need full 1M-token repositories**, **2 reviewers hold 512K diffs**, and **4 fast tool callers fire parallel 256K loops** — should be impossible on a single **16 GB laptop GPU + 60 GB RAM** serving a **32 GiB MoE model** (`Qwen4-35B-A3B NVFP4`). On stock `basalt v0.7.3`, `6×1M` falls off an `8.5 GiB` SSD expert-spill cliff at **`70.0 tok/s`**, and `8×1M` dies with an instant **GPU OOM at boot**.

By combining three engine changes in C++/CUDA (**heterogeneous `--slot-tiers`**, a **fixed-directory lazy pinned host KV slab pool**, and **elastic `2 MiB` CUDA VMM backing for QSA `idx_pooled` landmarks**) with a **zero-copy OpenAI/Anthropic swarm router (`basalt-swarm`)**, a single 16 GB RTX 5080 Laptop GPU boots **`4×1M + 2×512K + 4×256K` (`10` concurrent slots, `6,291,456` virtual tokens)** with:

- **`361.76 tok/s`** 10-way concurrent aggregate decode (**`5.17×`** faster than stock `6×1M`'s `70.0 tok/s`)
- **`0.00 GiB` SSD expert spill** (`6,469` GPU experts / `10.66 GiB` VRAM + `100%` of the complement page-locked in RAM)
- **`9 / 9` (`100%`)** verbatim needle-in-a-haystack recall **simultaneously across live `900K` + `450K` + `200K` (`1,549,874` live tokens)** with `8.405 GiB` lazy host KV in use (`99.7%` slab utilization), **`0` `pswpout` swap-out**, **`0` CUDA Xid errors**, and **`56.94 MiB`** router RSS
- **`-92.7%` lower `256K` tool-runner p50 TTFT** on stock `5×1M` (`68.64 s → 5.03 s`) and **`-28.6%` lower p95 TTFT** on the 10-slot fork (`9.78 s → 6.98 s`) with **`24/24` (`100%`)** valid OpenAI & Anthropic tool calls and **`-1.62%`** decode overhead

---

## 1. The Two-Wall Scaling Law on 16 GB VRAM + 60 GB RAM

Before touching a single line of CUDA, I swept stock `basalt v0.7.3` (`--kv nvfp4 --kv-resident 20480 --resident-experts`) live on the RTX 5080 to measure the exact per-slot memory cost:

$$\text{VRAM/slot} \approx 0.16\text{ GiB} + 1.28\text{ GiB} \cdot \left(\frac{C}{1\text{M}}\right), \qquad \text{Host KV/slot} \approx 6.0\text{ GiB} \cdot \left(\frac{C}{1\text{M}}\right)$$

That linear law immediately explains why **neither static slot tiering nor lazy host KV works alone**:

1. **Why `--slot-tiers` alone fails:** `4×1M + 2×512K + 4×256K` (`6.29M` virtual tokens) shrinks standing KV VRAM from `14.4 GiB` (instant GPU OOM) down to `9.28 GiB`, so the GPU survives boot — *but* eager host KV still pins `36.0 GiB` of host RAM **before** `resident_load` runs. Out of `~51 GiB` available RAM, `36.0 GiB` empty KV + `16.9 GiB` host experts = `52.9 GiB > 51 GiB` → spills **`~8.5 GiB` of MoE experts to NVMe**, collapsing throughput right back down to `~70 tok/s`.
2. **Why lazy host slabs alone fail:** Keeping uniform `10×1M` slots still allocates `14.4 GiB` of standing VRAM structures before a single token is generated → instant **GPU OOM** (`8×1M` already OOMs at `11.5 GiB`).
3. **The hidden third cliff we hit live:** Even *after* combining `--slot-tiers` + `--kv-host-lazy` eliminated `100%` of SSD spill, `10` static QSA `idx_pooled` landmark tables (`10 layers × 262,144 rows × 128 floats × 4 B = 1.28 GiB/1M`) still ate **`7.86 GiB` of empty VRAM**! That left only **`816` GPU expert slots (`1.34 GiB`, 8%)**, which forced `basalt`'s prompt path to shrink `prompt chunk auto` down to **`256` tokens** (`665 tok/s` prefill — 22 minutes for one 900K prompt!).

Moving `idx_pooled` and idle slots `1..9` onto Basalt's existing `2 MiB` CUDA VMM `KvArena` shattered that third wall completely.

![Breaking the 16 GB VRAM and 60 GB RAM Offload Cliff](assets/basalt_6m_throughput_vram.png)

### Complete Hardware Scaling Table (`Qwen4-35B-A3B NVFP4`, RTX 5080 16 GB, 120W)

| Configuration | Slots (Virtual Context) | GPU Experts | Prompt Chunk | SSD Expert Spill | Aggregate Decode | Notes |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| Stock `v0.7.3` · `8×1M` streamed | `8` (`8.39M`) | — | — | — | **GPU OOM** | Fails at boot (`11.5 GiB` standing KV) |
| Stock `v0.7.3` · `6×1M` streamed | `6` (`6.29M`) | — | — | `8.50 GiB` | `70.0 tok/s` | SSD expert spill cliff |
| Stock `v0.7.3` · `5×1M` streamed | `5` (`5.24M`) | — | — | `0.00 GiB` | `193.6 tok/s` | `3.3 GiB` free RAM; uniform slots |
| Stock `v0.7.3` · `12×1M` elastic | `12` (`12.58M`) | `~7,900` | auto | `0.00 GiB` | `364.0 tok/s` | Hard `1.49M` total live-token VRAM ceiling |
| Fork PR 1+2 (`--kv-host-lazy`, static `idx_pooled`) | `10` (`6.29M`) | `816` (`1.34 GiB`) | `256` tok | `0.00 GiB` | `203.2 tok/s` | Prefill choked to `665 t/s` (`22 min` / 900K) |
| **Fork PR 1+2 + Elastic VMM `idx_pooled` (direct)** | **`10` (`6.29M`)** | **`6,469` (`10.66 GiB`)** | **`39,168` tok** | **`0.00 GiB`** | **`318.3 tok/s`** | `6.29M` VRAM ceiling · `23.6 GiB` lazy host KV |
| **Full Stack: Fork + `basalt-swarm` (`tiered_fork`)** | **`10` (`6.29M`)** | **`6,469` (`10.66 GiB`)** | **`39,168` tok** | **`0.00 GiB`** | **`361.76 tok/s`** | **`5.17×` vs Stock `6×1M` · `56.9 MiB` RSS** |

---

## 2. End-to-End System Architecture

Rather than bolting an external script onto an unmodified server or burying HTTP scheduling policies inside CUDA, the solution splits cleanly into two composable layers:

![End-to-End Architecture: Tiered Swarm Router + Zero-Recapture Lazy Slab Engine](assets/basalt_6m_architecture.png)

---

## 3. Inside the Engine Fork (`cuhawk/basalt`)

### PR 1: Heterogeneous `--slot-tiers` (`feat/slot-tiers`, `d42a0e5`)
- Parses `--slot-tiers 4x1m,2x512k,4x256k`, sorts capacities descending so `slot 0` (the solo session and shared RoPE owner) always holds the maximum context (`1,048,576`), and allocates each batch slot's QSA state strictly to `slot_cap[b]`.
- Fixes a latent mixed-tier bug in `batch_driver.hpp` (`decode_batch` and `decode_batch_stage0`) by adding `virtual int64_t slot_context() const` so per-segment bounds checks enforce each slot's own capacity instead of global `o.max_context`.
- Replaces FIFO head-of-line blocking in `serve/engine/slots.py` (`AdmissionQueue.may_go(..., max_free_cap)`) so a `256K` request never stalls behind a queued `1M` request waiting for a `1M` slot, and exposes `cap`, `tier`, and `reservation_class` (`guaranteed` vs `shared`) on `/slots`.

### PR 2: Zero-Recapture Lazy Pinned Host KV (`KvHostSlabPool`, `750deaa`)
Why couldn't we use `cuMemCreate(CU_MEM_LOCATION_TYPE_HOST)` VMM for host KV? On x86_64 PCIe Blackwell laptops, host-backed CUDA VMM is fragile and unmapped UVA addresses inside captured CUDA verify graphs trigger fatal Xid `CUDA_ERROR_ILLEGAL_ADDRESS` because QSA append kernels always write the authoritative host pool.

Instead, `--kv-host-lazy` uses a **fixed-address device chunk pointer directory** (`uint8_t** host_chunks_dev`, just `4 KiB` VRAM per 1M QSA layer):

1. **Load-order inversion:** At startup, `qsa_state_init` pins **`0 B`** of host KV. `resident_load` runs next with the full `~48 GiB` free RAM and page-locks **`100%` of the MoE expert complement (`17.10 GiB`)** — guaranteeing **`0.00 GiB` SSD spill**. Only *after* experts and checkpoint buffers are pinned does `Engine::init_host_slab_pool()` / `refresh_host_slab_budget()` carve `KvHostSlabPool` from the remaining `pinnable_memory() - max(ram_reserve + 1.5 GiB, 3.5 GiB)` (`~23.55 GiB` ≈ `4.39M` live `nvfp4` tokens across 10 QSA layers).
2. **64 MiB super-slabs → 2,048-cell (`1.125 MiB`) O(1) recycled sub-slabs:** Every 512 blocks (`kKvHostChunkShift = 9`, `2,048` cells) is packed into a single 256-byte-aligned chunk containing K, V, and optional scale arrays (`chunk_arr_off[4]`). All streamed kernels (`kv_stream.cu`, `kv_q4.cu`, `kv_q8.cu`, `kv_k8v5.cu`, `qsa.cu`, `qsa_dec_fused_body.inc`, `prefill/kernels_body.inc`) index `host.chunks[blk >> 9]` directly — so **growing a slot from chunk 0 → chunk 511 only updates `host_chunks_dev[ci]` and requires ZERO CUDA graph recapture**.
3. **Atomic growth + card-fenced recycling:** `Engine::slot_kv_back()` acquires all missing chunks across all layers atomically (rolling back cleanly on `Status::Refused` so Basalt's conversation cache parks an idle slot and retries), while `Engine::slot_kv_trim()` drains and fences every GPU stream, resets `st.map`, zeroes `host_chunks_dev[keep..have)`, and returns sub-slabs to the lock-protected O(1) free list.

### PR 2.5: Elastic `2 MiB` VMM `idx_pooled` + Lazy Idle Slots (`6336292`)
When `--kv-host-lazy` is active alongside `--kv-resident 20480`:
- Each slot's `20,480`-cell resident KV window (`~0.16 GiB`) and slot 0's shared RoPE table (`0.25 GiB`) stay static (`page_mul = 1`), preventing any cross-slot RoPE fault.
- Each slot's 10 QSA layers interleave their `idx_pooled` rows (`1.28 GiB/1M`) inside ONE shared `QsaKvGroup` `KvArena` (`2 MiB` granules), and slots `1..9` lazy-map their own `0.16 GiB` state arena on first use (`slot_state_remap` runs `kv_stream_reset` to initialize `-1` page tables on first touch).
- **Result:** Boot KV VRAM drops from `9.28 GiB → 0.42 GiB`. The freed `+8.8 GiB` flows straight into `xcache` (`816 → 6,469` GPU expert slots), prompt chunk size jumps `256 → 39,168` tokens, and `xcache`'s existing elastic tail dynamically yields `2 MiB` granules back to `idx_pooled` as contexts grow — with `100%` of the elastic tail mirrored in RAM so evicted experts **still never hit SSD**.

---

## 4. Inside the Swarm Router (`cuhawk/basalt-swarm`)

Engine slots solve memory physics, but **multi-agent contention is a scheduling problem**: if 4 architects dump 50K-token prefills into Basalt at `t=0`, every 256K tool caller stalls behind their prompt loans even when idle 256K slots exist.

[`basalt-swarm`](https://github.com/cuhawk/basalt-swarm) (`Starlette` + `httpx` + `uvloop` + `orjson`) sits on `0.0.0.0:8081` in front of either stock `basalt` or our fork:
- **Zero-copy OpenAI & Anthropic SSE passthrough:** Never translates between `/v1/chat/completions`, `/v1/responses`, and `/v1/messages`; streams raw upstream bytes verbatim and propagates client disconnects mid-prefill or mid-stream.
- **Deterministic tier resolution:** `X-Context-Tier` header → model alias (`qwen4:1m`, `qwen4:512k`, `qwen4:256k`, `qwen4:auto`) → sticky session history (85% promote / `<50%` post-compaction demote) → exact Qwen4 BPE count via `/tokenize` + output reserve + Basalt's 8-token slack.
- **Two real bugs caught and fixed by live Phase 5 benchmarks:**
  1. **`TIERED_FORK` large-prefill guard (`scheduler.py`):** In our first end-to-end fork benchmark, `256K` p50 TTFT unexpectedly regressed (`18.7 s → 96.9 s`) because `BackendMode.TIERED_FORK` wasn't invoking `_large_prefill_blocked` like `STOCK_STREAMED` and `STOCK_ELASTIC`. Adding that 2-line guard immediately dropped `256K` p95 TTFT to **`6.98 s` (`-28.6%` faster than direct fork)**.
  2. **The `0.22 MiB` RSS spike (`tokenizer.py`):** After processing simultaneous `900K + 450K + 200K` prompts (`7.2 MB` raw JSON), router RSS crossed our `<100 MiB` gate at `100.22 MiB`. Root cause: `orjson.loads(resp.content)` on Basalt's `/tokenize` response materialized a **900,000-element Python `list[int]` (`~35 MiB`)** just to call `len(tokens)`. Replacing it with a 45-line streaming byte counter (`_StreamingTokensCounter`) over `64 KiB` chunks dropped post-1.55M-load router RSS from **`100.22 MiB → 56.94 MiB`** (`-43.3 MiB`).

![Swarm Tail-Latency Protection and Simultaneous 1.55M-Token Needle Proof](assets/basalt_6m_needle_swarm.png)

---

## 5. Verification & Release-Gate Evidence

### A. Cold-vs-Cold 22-Event Multi-Agent Trace (`seed=42`, disjoint `prompt_salt`, 0 leaked cache hits)

| Backend Mode | Metric | Direct Basalt | `basalt-swarm` | Delta |
| :--- | :--- | ---: | ---: | ---: |
| Stock `5×1M` Streamed | `256k` Tool-Runner **p50 TTFT** | `68.64 s` | **`5.03 s`** | **`-92.7%` (`13.6×`)** |
| Stock `5×1M` Streamed | `256k` Tool-Runner **p95 TTFT** | `76.39 s` | **`29.67 s`** | **`-61.2%`** |
| Stock `12×1M` Elastic | `512k` Reviewer **p95 TTFT** | `73.87 s` | **`23.43 s`** | **`-68.3%`** |
| **Fork `4×1M+2×512K+4×256K`** | **22-Event Trace Wall Time** | `14.32 s` | **`15.05 s`** | **`6.2×` faster vs Stock `5×1M` (`93.3 s`)** |
| **Fork `4×1M+2×512K+4×256K`** | **`256k` Tool-Runner p95 TTFT** | `9.78 s` | **`6.98 s`** | **`-28.6%` (`10.9×` vs Stock `5×1M`)** |
| **Fork `4×1M+2×512K+4×256K`** | **Single-Stream Decode Overhead (512 tok)** | `161.79 t/s` | **`164.41 t/s`** | **`-1.62%` (`≤5%` gate)** |
| **Fork `4×1M+2×512K+4×256K`** | **10-Way Concurrent Mixed Decode** | `318.3 t/s` | **`361.76 t/s`** | **`5.17×` vs Stock `6×1M` (`70.0 t/s`)** |
| **Fork `4×1M+2×512K+4×256K`** | **Tool Calls / Errors / Router RSS** | `24/24` · `0` | **`24/24` · `0` · `53.3 MiB`** | **100% parity** |

### B. Simultaneous `900K + 450K + 200K` Live Needle-in-a-Haystack Gate (`1,549,874` Live Tokens)

All three contexts were held **simultaneously active** across `Slot 1 (1M)`, `Slot 5 (512K)`, and `Slot 7 (256K)` at `temperature=0.0`, with 3 unique passphrases embedded at 10%, 50%, and 90% depth in each haystack:

| Slot Tier | Live Context | Needles Recalled (10% / 50% / 90%) | Warm Concurrent Turn 2 | Cached Tokens |
| :--- | ---: | :--- | ---: | ---: |
| `1M` · Slot 1 | `899,938` tok | **`3 / 3`** (`cobalt-otter-7419`, `amber-falcon-3826`, `crimson-lynx-9154`) | **`2.70 s`** | `899,938 / 899,968` (`100.0%`) |
| `512K` · Slot 5 | `449,975` tok | **`3 / 3`** (`velvet-heron-6203`, `quartz-badger-1948`, `indigo-osprey-5572`) | **`2.70 s`** | `450,002 / 450,007` (`100.0%`) |
| `256K` · Slot 7 | `199,961` tok | **`3 / 3`** (`silver-marten-8301`, `copper-wren-4617`, `emerald-stoat-2789`) | **`2.77 s`** | `199,988 / 199,993` (`100.0%`) |
| `256K` · Sidecar Tool | `read_file` | Fired concurrently with all 3 warm Turn 2 queries | **`2.78 s`** | `valid_tool_call = True` |

**Live system invariants at peak `1.55M`-token residency:** `host_kv` = `8.405 GiB` in use / `8.429 GiB` committed / `23.545 GiB` budget (`99.7%` slab utilization), **`0.00 GiB` SSD spill**, `15,098 / 16,303 MiB` VRAM (`>1.2 GiB` headroom), **`0` `pswpout` swap-out**, **`0` CUDA Xid errors**, **`56.94 MiB`** router RSS.

### C. Kernel Parity, Memory Safety & Budget Recycling
- **`kv_host_slab_parity` under `compute-sanitizer --tool memcheck`:** **PASS (`ERROR SUMMARY: 0 errors`)** across `nvfp4`, `q4_0`, `int8`, `fp16`, `k8v5`, CUDA graph dynamic chunk growth without recapture, `conversation_snapshot` chunked roundtrips, and elastic grouped `idx_pooled` lazy remap.
- **26,000-token real-model CLI greedy parity** (`--max-context 65536 --kv nvfp4 --kv-resident 20480 --expert-cache 2000 --adapt-swaps 0 --spec 4 --temperature 0 --max-new 64`, spanning 13 host chunks + CLOCK eviction + PCIe streaming misses): **bitwise identical 64 output tokens** between eager and `--kv-host-lazy`.
- **Tight-budget (`--kv-host-budget-mib 256`) park & slab recycling:** 5 sequential ~10K-token sessions kept `committed_gib` flat at `0.246 GiB` (zero new super-slab allocations) while parking and verbatim-resuming Session 0 (`SESSION_TOKEN_0_KEY_0`).
- **Automated suites:** `kv_stream_parity`, `conversation_snapshot_test` (`3,835` checks), `kv_k8v5_parity`, `kv_nvfp4_parity`, `qsa_dec_fused_parity`, `qsa_seg_parity`, `flag_rules_test`, `serve/tests` (`242` Python tests), all 4 Basalt hygiene scripts, and `basalt-swarm` (`46/46` pytest, `0` ruff, `0` mypy).

---

## 6. One-Command Reproduction

```bash
# 1. Build forked Basalt (Blackwell sm_120) and launch 4×1M + 2×512K + 4×256K with 0.00 GiB SSD spill
git clone -b feat/kv-host-slab-pool https://github.com/cuhawk/basalt.git && cd basalt
cmake -B build -G Ninja -DBASALT_MODELS=qwen4exp -DCMAKE_CUDA_ARCHITECTURES=120a -DBUILD_TESTING=ON -DWERROR=ON
cmake --build build -j $(nproc) --target basalt kv_host_slab_parity
compute-sanitizer --tool memcheck ./build/kv_host_slab_parity

./bin/basalt serve /path/to/Qwen4-35B-A3B-abliterated-NVFP4.basalt \
  --host 127.0.0.1 --port 18081 \
  --slot-tiers 4x1m,2x512k,4x256k --kv nvfp4 --kv-resident 20480 --kv-host-lazy \
  --conversation-cache-disk-mib 32768 --resident-experts

# 2. Launch basalt-swarm on 0.0.0.0:8081 and watch the live TUI
git clone https://github.com/cuhawk/basalt-swarm.git && cd basalt-swarm
uv sync && uv run pytest -v
uv run basalt-swarm serve --host 0.0.0.0 --port 8081 --upstream http://127.0.0.1:18081 --model qwen4
uv run basalt-swarm top --url http://127.0.0.1:8081
```

---

## 7. What I'd Distrust in This Experiment

1. **Virtual vs. physical live-token ceiling (`6.29M` vs `~4.39M`):** All `10` slots (`6,291,456` tokens) fit in the VRAM elastic ceiling (`idx_pooled`), *not* simultaneously at 100% fill in host RAM on a 60 GB machine. After `17.1 GiB` locked host experts + `2.7 GiB` checkpoint pool + `3.5 GiB` OS RAM floor, `KvHostSlabPool` holds **`~23.55 GiB` (`~4.39M` simultaneous live `nvfp4` tokens)** in RAM; exceeding `~4.4M` live tokens cleanly triggers Basalt's NVMe conversation parking (`--conversation-cache-disk-mib 32768`) rather than swapping or spilling experts.
2. **Disk-cache hit on `450K` & `200K` in Run 2 of the needle gate:** In our first needle run (cold disk cache), `200K + 450K + 900K` took `24.6 s`, `95.2 s`, and `276.9 s` (`277.2 s` total wall, `9/9` recall). In the post-RSS-fix second run saved to `results_tiered_fork.json`, Basalt's `--conversation-cache-disk-mib 32768` automatically restored the `200K` and `450K` haystacks from NVMe into lazy host slabs in **`1.2 s` and `2.5 s`** while prefilling `900K` cold in **`169.6 s`** (`~5,306 tok/s`). That inadvertently proved full-scale disk-snapshot restore at `450K`/`200K`, so do not misread `1.2 s`/`2.5 s` as cold prefill times! (All `results_tiered_fork.json` Part 1 trace benchmarks used disjoint `prompt_salt` and cold restarts with **0** disk cache hits.)
3. **Scope:** Tested on a single Blackwell `sm_120` GPU (`qwen4exp` NVFP4 pack). Multi-GPU layer splits and upstream `main` rebases beyond `v0.7.3` (`fc721de`) remain to be validated before upstream merge.

---

[View `basalt-swarm` on GitHub](https://github.com/cuhawk/basalt-swarm){ .md-button .md-button--primary }
[View `basalt` Fork (`feat/kv-host-slab-pool`)](https://github.com/cuhawk/basalt/tree/feat/kv-host-slab-pool){ .md-button }
[Inspect Raw Benchmark JSON](https://github.com/cuhawk/basalt-swarm/blob/main/bench/results_tiered_fork.json){ .md-button }
