(function () {
  "use strict";

  const MODELS = {
    qwen38_27b: { name: "Qwen3.8-27B (Hybrid SSM/Attn)", totalB: 27.0, activeB: 27.0, attnLayers: 16, kvHeads: 4, headDim: 256, ssmStateGB: 0.45, note: "Hybrid architecture: only full-attention layers allocate growing KV cache; SSM layers hold constant recurrent state (~0.45 GB)." },
    deepseek_v4_flash: { name: "DeepSeek-V4-Flash (MoE)", totalB: 16.0, activeB: 2.4, attnLayers: 28, kvHeads: 4, headDim: 128, ssmStateGB: 0.0, note: "MoE model: all total parameters must live in VRAM or RAM, while only active parameters (~2.4B) are read per decoded token." },
    llama31_8b: { name: "Llama-3.1-8B (Dense GQA)", totalB: 8.03, activeB: 8.03, attnLayers: 32, kvHeads: 8, headDim: 128, ssmStateGB: 0.0, note: "Standard GQA dense model: 2 × 32 × 8 × 128 × 2 = 131,072 B (128 KiB/token at FP16)." },
    gemma4_12b: { name: "Gemma-4-12B (Dense GQA)", totalB: 12.2, activeB: 12.2, attnLayers: 48, kvHeads: 8, headDim: 256, ssmStateGB: 0.0, note: "Wider head_dim=256 increases KV footprint per token; Q8_0 KV quantization cuts it in half." },
    qwen25_14b: { name: "Qwen2.5-14B (Dense GQA)", totalB: 14.7, activeB: 14.7, attnLayers: 48, kvHeads: 8, headDim: 128, ssmStateGB: 0.0, note: "Fits cleanly on 16 GB VRAM at Q4_K_M (~8.9 GB weights) with room for 32K+ context." },
    llama33_70b: { name: "Llama-3.3-70B (Dense GQA)", totalB: 70.6, activeB: 70.6, attnLayers: 80, kvHeads: 8, headDim: 128, ssmStateGB: 0.0, note: "Requires 48–96 GB VRAM (e.g., Colab G4 96 GB) at Q4/Q8 without severe CPU offload." }
  };

  const GPUS = {
    rtx5080_16: { name: "RTX 5080 Laptop 16 GB", vramGB: 15.9, bwGBs: 960 },
    l4_24: { name: "Colab NVIDIA L4 24 GB", vramGB: 23.0, bwGBs: 300 },
    rtx4090_24: { name: "RTX 4090 24 GB", vramGB: 24.0, bwGBs: 1008 },
    rtx5090_32: { name: "RTX 5090 32 GB", vramGB: 32.0, bwGBs: 1792 },
    a100_40: { name: "Colab A100 40 GB", vramGB: 40.0, bwGBs: 1555 },
    a100_80: { name: "A100 80 GB", vramGB: 80.0, bwGBs: 2039 },
    g4_96: { name: "Colab G4 / RTX PRO 6000 96 GB", vramGB: 96.0, bwGBs: 1792 }
  };

  function card(k, v, sub) {
    return `<div class="metric"><div class="k">${k}</div><div class="v">${v}</div><div class="sub">${sub}</div></div>`;
  }

  function updateVram() {
    const m = MODELS[document.getElementById("vram-model").value];
    const g = GPUS[document.getElementById("vram-gpu").value];
    const bpw = parseFloat(document.getElementById("vram-quant").value);
    const kvBytesElem = parseFloat(document.getElementById("vram-kvq").value);
    const ctx = parseInt(document.getElementById("vram-ctx").value, 10);
    const slots = Math.max(1, parseInt(document.getElementById("vram-slots").value || "1", 10));
    const ramBW = Math.max(10, parseFloat(document.getElementById("vram-rambw").value || "60"));
    document.getElementById("vram-ctx-label").textContent = ctx.toLocaleString();

    const weightsGB = (m.totalB * 1e9 * (bpw / 8.0)) / 1073741824;
    const activeWeightsGB = (m.activeB * 1e9 * (bpw / 8.0)) / 1073741824;
    const kvBytesPerTok = 2 * m.attnLayers * m.kvHeads * m.headDim * kvBytesElem;
    const kvGB = ((kvBytesPerTok * ctx * slots) / 1073741824) + m.ssmStateGB * slots;
    const overheadGB = 1.15;
    const totalReqGB = weightsGB + kvGB + overheadGB;
    const spillGB = Math.max(0, totalReqGB - g.vramGB);
    const headroomGB = g.vramGB - totalReqGB;

    // Memory-bandwidth decode ceiling (assuming 78% practical bandwidth efficiency on VRAM, 80% on DDR5)
    const fracInRam = spillGB > 0 ? Math.min(1, spillGB / Math.max(0.01, weightsGB)) : 0;
    const activeGpuGB = activeWeightsGB * (1 - fracInRam);
    const activeRamGB = activeWeightsGB * fracInRam;
    const kvReadGB = Math.min(kvGB, (kvBytesPerTok * (ctx * 0.5)) / 1073741824);
    const secPerTok = ((activeGpuGB + kvReadGB) / (g.bwGBs * 0.78)) + (activeRamGB / (ramBW * 0.80));
    const ceilTps = 1.0 / Math.max(1e-6, secPerTok);
    const fullVramTps = 1.0 / Math.max(1e-6, (activeWeightsGB + kvReadGB) / (g.bwGBs * 0.78));

    const verdictEl = document.getElementById("vram-verdict");
    if (spillGB > 0) {
      verdictEl.className = "badge bad";
      verdictEl.textContent = `EXCEEDS VRAM BY ${spillGB.toFixed(2)} GB → CPU OFFLOAD REQUIRED`;
    } else if (headroomGB < 1.2) {
      verdictEl.className = "badge warn";
      verdictEl.textContent = `TIGHT FIT (${headroomGB.toFixed(2)} GB FREE — SPILL RISK)`;
    } else {
      verdictEl.className = "badge ok";
      verdictEl.textContent = `FITS 100% IN VRAM (${headroomGB.toFixed(2)} GB HEADROOM)`;
    }
    document.getElementById("vram-totals").textContent = `${totalReqGB.toFixed(2)} GB required / ${g.vramGB.toFixed(1)} GB usable VRAM`;

    const denom = Math.max(g.vramGB, totalReqGB);
    const wInVram = Math.max(0, weightsGB - spillGB);
    document.getElementById("vram-bar").innerHTML =
      `<div class="seg seg-w" style="width:${(100 * wInVram / denom).toFixed(1)}%" title="Weights in VRAM"></div>` +
      `<div class="seg seg-kv" style="width:${(100 * kvGB / denom).toFixed(1)}%" title="KV Cache"></div>` +
      `<div class="seg seg-oh" style="width:${(100 * overheadGB / denom).toFixed(1)}%" title="CUDA Overhead"></div>` +
      (spillGB > 0 ? `<div class="seg seg-spill" style="width:${(100 * spillGB / denom).toFixed(1)}%" title="Host RAM Spill"></div>` : "");

    document.getElementById("vram-cards").innerHTML =
      card("Model Weights", `${weightsGB.toFixed(2)} GB`, `${m.totalB}B @ ${bpw} bpw (${m.activeB}B active)`) +
      card("KV Cache Footprint", `${kvGB.toFixed(2)} GB`, `${(kvBytesPerTok / 1024).toFixed(1)} KiB/tok × ${ctx.toLocaleString()} × ${slots}`) +
      card("Decode BW Ceiling", `${ceilTps.toFixed(1)} tok/s`, spillGB > 0 ? `In-VRAM would be ~${fullVramTps.toFixed(1)} tok/s` : `Memory-BW bound @ ${g.bwGBs} GB/s`) +
      card("Offloaded Fraction", `${(fracInRam * 100).toFixed(1)}%`, spillGB > 0 ? `${spillGB.toFixed(2)} GB spilling over ${ramBW} GB/s RAM` : "0% host-RAM traffic");

    document.getElementById("vram-formula").innerHTML =
      `<p><strong>Exact KV Formula:</strong> <code>KV_bytes/tok = 2 × ${m.attnLayers} attn_layers × ${m.kvHeads} kv_heads × ${m.headDim} head_dim × ${kvBytesElem} B = ${kvBytesPerTok.toLocaleString()} B (${(kvBytesPerTok / 1024).toFixed(1)} KiB/tok)</code></p>` +
      `<p style="margin-top:.35rem;">${m.note}</p>`;
  }

  // TOOL 2: CODING-AGENT TOKEN-BUDGET SIMULATOR
  const PRESETS = {
    claude_debug: { file_rereads: 118400, tool_output_bloat: 54200, reasoning_think_replay: 12100, system_and_tool_schemas: 28400, history_replay: 39600, useful_new_work: 36800 },
    codex_refactor: { file_rereads: 94600, tool_output_bloat: 68900, reasoning_think_replay: 18400, system_and_tool_schemas: 22100, history_replay: 31200, useful_new_work: 41200 },
    mcp_heavy: { file_rereads: 48200, tool_output_bloat: 44100, reasoning_think_replay: 9500, system_and_tool_schemas: 142800, history_replay: 27400, useful_new_work: 29800 },
    think_loop: { file_rereads: 41200, tool_output_bloat: 32600, reasoning_think_replay: 138900, system_and_tool_schemas: 19200, history_replay: 33400, useful_new_work: 27500 }
  };

  function renderTokBar(elId, d, scaleTotal) {
    const segs = [
      ["seg-rr", d.file_rereads, "File Re-Reads"],
      ["seg-tb", d.tool_output_bloat, "Tool Bloat"],
      ["seg-th", d.reasoning_think_replay, "<think> Replay"],
      ["seg-sc", d.system_and_tool_schemas, "System/MCP Schemas"],
      ["seg-hi", d.history_replay, "History Replay"],
      ["seg-uw", d.useful_new_work, "Useful Work"]
    ];
    document.getElementById(elId).innerHTML = segs
      .map(([cls, val, lbl]) => `<div class="seg ${cls}" style="width:${(100 * val / Math.max(1, scaleTotal)).toFixed(2)}%" title="${lbl}: ${val.toLocaleString()} tok"></div>`)
      .join("");
  }

  function updateTokenSim() {
    const base = PRESETS[document.getElementById("tok-preset").value];
    const price = parseFloat(document.getElementById("tok-price").value);
    const sessions = Math.max(1, parseInt(document.getElementById("tok-sessions").value || "100", 10));

    const after = {
      file_rereads: document.getElementById("pol-reread").checked ? Math.round(base.file_rereads * 0.15) : base.file_rereads,
      tool_output_bloat: document.getElementById("pol-tool").checked ? Math.round(base.tool_output_bloat * 0.25) : base.tool_output_bloat,
      reasoning_think_replay: document.getElementById("pol-think").checked ? Math.round(base.reasoning_think_replay * 0.05) : base.reasoning_think_replay,
      system_and_tool_schemas: document.getElementById("pol-mcp").checked ? Math.round(base.system_and_tool_schemas * 0.20) : base.system_and_tool_schemas,
      history_replay: base.history_replay,
      useful_new_work: base.useful_new_work
    };

    const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    const totBefore = sum(base);
    const totAfter = sum(after);
    const savedTok = totBefore - totAfter;
    const savedPct = (100 * savedTok) / totBefore;
    const wasteBefore = (100 * (base.file_rereads + base.tool_output_bloat + base.reasoning_think_replay)) / totBefore;
    const costBeforeMo = (totBefore / 1e6) * price * sessions;
    const costAfterMo = (totAfter / 1e6) * price * sessions;

    document.getElementById("tok-before-total").textContent = `${totBefore.toLocaleString()} tokens / session`;
    document.getElementById("tok-after-total").textContent = `${totAfter.toLocaleString()} tokens / session (-${savedPct.toFixed(1)}%)`;
    renderTokBar("tok-bar-before", base, totBefore);
    renderTokBar("tok-bar-after", after, totBefore);

    document.getElementById("tok-cards").innerHTML =
      card("Avoidable Waste (Raw)", `${wasteBefore.toFixed(1)}%`, "Re-reads + tool dumps + <think> replay") +
      card("Tokens Saved / Session", `${savedTok.toLocaleString()}`, `-${savedPct.toFixed(1)}% total input footprint`) +
      card(`Monthly Cost (${sessions} runs)`, `$${costAfterMo.toFixed(2)}`, `Down from $${costBeforeMo.toFixed(2)}/mo`) +
      card("Monthly Savings", `$${(costBeforeMo - costAfterMo).toFixed(2)}`, price === 0 ? "Local GPU: frees KV & cuts prefill time" : `At $${price.toFixed(2)} / 1M input tokens`);
  }

  // TOOL 3: PREFIX-AFFINITY ROUTING ESTIMATOR
  function updateKvRoute() {
    const W = parseInt(document.getElementById("kvr-w").value, 10);
    const C = parseInt(document.getElementById("kvr-c").value, 10);
    const R = Math.max(2, parseInt(document.getElementById("kvr-r").value || "2", 10));
    const coldMs = parseFloat(document.getElementById("kvr-cold").value || "2400");
    const warmMs = parseFloat(document.getElementById("kvr-warm").value || "180");
    document.getElementById("kvr-w-lbl").textContent = String(W);
    document.getElementById("kvr-c-lbl").textContent = String(C);

    const hitAff = Math.min(1.0, C / (W / R));
    const hitRR = Math.min(1.0, C / W);
    const ttftAff = hitAff * warmMs + (1 - hitAff) * coldMs;
    const ttftRR = hitRR * warmMs + (1 - hitRR) * coldMs;
    const ttftCut = (100 * (ttftRR - ttftAff)) / Math.max(1, ttftRR);

    document.getElementById("kvr-cards").innerHTML =
      card("Prefix-Affinity Hit Rate", `${(hitAff * 100).toFixed(1)}%`, `Each replica tracks ~${(W / R).toFixed(1)} prefixes (C=${C})`) +
      card("Round-Robin Hit Rate", `${(hitRR * 100).toFixed(1)}%`, `Every replica thrashes across all ${W} prefixes`) +
      card("Expected Mean TTFT", `${Math.round(ttftAff)} ms`, `vs ${Math.round(ttftRR)} ms under round-robin`) +
      card("Mean TTFT Reduction", `-${ttftCut.toFixed(1)}%`, `${R}× effective cluster KV-cache capacity`);

    document.getElementById("kvr-formula").innerHTML =
      `<p><strong>Analytical Model:</strong> <code>Hit_affinity = min(1, C / (W / R)) = min(1, ${C} / ${(W / R).toFixed(1)}) = ${(hitAff * 100).toFixed(1)}%</code> vs <code>Hit_rr = min(1, C / W) = ${(hitRR * 100).toFixed(1)}%</code>.</p>` +
      `<p style="margin-top:.3rem;">Note: Real serving workloads exhibit skew (Zipfian prefix popularity) and KV-block fragmentation; always validate on live replicas via <code>kvroute-bench --mode live</code>.</p>`;
  }

  ["vram-model", "vram-gpu", "vram-quant", "vram-kvq", "vram-ctx", "vram-slots", "vram-rambw"].forEach(id => {
    document.getElementById(id).addEventListener("input", updateVram);
  });
  ["tok-preset", "tok-price", "tok-sessions", "pol-reread", "pol-tool", "pol-think", "pol-mcp"].forEach(id => {
    document.getElementById(id).addEventListener("input", updateTokenSim);
  });
  ["kvr-w", "kvr-c", "kvr-r", "kvr-cold", "kvr-warm"].forEach(id => {
    document.getElementById(id).addEventListener("input", updateKvRoute);
  });

  updateVram();
  updateTokenSim();
  updateKvRoute();
})();
