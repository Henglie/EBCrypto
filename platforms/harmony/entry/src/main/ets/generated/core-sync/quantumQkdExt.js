/*
 * quantumQkdExt.js — E91 & B92 Quantum Key Distribution Classical Statistical Simulations
 *
 * Honest scope declaration:
 *   Both operations are deterministic local classical software Monte Carlo simulations
 *   for cryptographic education and protocol illustration, NOT physical quantum channels,
 *   NOT hardware entanglement sources, and NOT suitable for real key establishment.
 *   They use a seeded deterministic SplitMix64 PRNG (never calling CSPRNG / randSource)
 *   so every run is reproducible and does not enter cryptographic RAND_OPS.
 *
 * Authoritative references:
 *   - E91: A. K. Ekert, "Quantum cryptography based on Bell's theorem",
 *     Phys. Rev. Lett. 67, 661-663 (1991), DOI: 10.1103/PhysRevLett.67.661.
 *     Singlet state |Psi^-> = (|01> - |10>) / sqrt(2), Alice bases {0, pi/4, pi/2},
 *     Bob bases {pi/4, pi/2, 3pi/4}, quantum correlation E(theta_A, theta_B) = -cos(theta_A - theta_B),
 *     CHSH parameter S = E(0, pi/4) - E(0, 3pi/4) + E(pi/2, pi/4) + E(pi/2, 3pi/4).
 *     Clean ideal |S| = 2*sqrt(2) ~= 2.8284 > 2; full intercept-resend |S| = sqrt(2) ~= 1.4142 <= 2.
 *   - B92: C. H. Bennett, "Quantum cryptography using any two nonorthogonal states",
 *     Phys. Rev. Lett. 68, 3121-3124 (1992), DOI: 10.1103/PhysRevLett.68.3121.
 *     Two non-orthogonal states |0> (bit 0) and |+> = (|0>+|1>)/sqrt(2) (bit 1),
 *     Bob projective-POVM unambiguous state discrimination ({|0>,|1>} vs {|+>,|->}).
 *     Clean ideal conclusive detection rate = 25%, QBER = 0%.
 *     Projective intercept-resend by Eve raises conclusive rate toward 37.5% and QBER toward 33.33%.
 *
 * Pure JS, zero UI/DOM dependency, zero external calls.
 */

import { register } from "./registry.js";

// ============================================================
// Deterministic SplitMix64 PRNG (simulation-only, non-cryptographic)
// ============================================================

function fnv1a64(str) {
  let h = 0xcbf29ce484222325n;
  const bytes = new TextEncoder().encode(String(str));
  for (let i = 0; i < bytes.length; i++) {
    h ^= BigInt(bytes[i]);
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return h;
}

function makeDeterministicRng(seedLabel) {
  let state = fnv1a64(seedLabel);
  return function next() {
    state = (state + 0x9e3779b97f4a7c15n) & 0xffffffffffffffffn;
    let z = state;
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & 0xffffffffffffffffn;
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & 0xffffffffffffffffn;
    z = z ^ (z >> 31n);
    return Number(z & 0xfffffffffffffn) / 4503599627370496; // [0, 1)
  };
}

function bitsToHex(bits) {
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    out.push(v.toString(16).padStart(2, "0"));
  }
  const rem = bits.length % 8;
  if (rem > 0) {
    let v = 0;
    for (let j = 0; j < rem; j++) v = (v << 1) | bits[bits.length - rem + j];
    v <<= 8 - rem;
    out.push(v.toString(16).padStart(2, "0"));
  }
  return out.join("");
}

// ============================================================
// Strict Parameter Validation
// ============================================================

function parseStrictInt(raw, defVal, minVal, maxVal, name) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return defVal;
  const num = Number(raw);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < minVal || num > maxVal) {
    throw new Error(`${name} 须为 [${minVal}, ${maxVal}] 内的整数，实得 ${raw}`);
  }
  return num;
}

function parseStrictFloat(raw, defVal, minVal, maxVal, name, minInclusive = true) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return defVal;
  const num = Number(raw);
  const lowOk = minInclusive ? num >= minVal : num > minVal;
  if (!Number.isFinite(num) || !lowOk || num > maxVal) {
    const lb = minInclusive ? "[" : "(";
    throw new Error(`${name} 须在 ${lb}${minVal}, ${maxVal}] 范围内，实得 ${raw}`);
  }
  return num;
}

function resolveSeed(raw, defaultSeed) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return defaultSeed;
  return String(raw).trim();
}

// ============================================================
// E91 (Ekert 1991) Entanglement-Based QKD Statistical Simulation
// ============================================================

const E91_ALICE_ANGLES = Object.freeze([0, Math.PI / 4, Math.PI / 2]);
const E91_ALICE_LABELS = Object.freeze(["0", "π/4", "π/2"]);
const E91_BOB_ANGLES = Object.freeze([Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]);
const E91_BOB_LABELS = Object.freeze(["π/4", "π/2", "3π/4"]);
const E91_EVE_ANGLES = Object.freeze([0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]);

export function simulateE91(opts = {}) {
  const n = parseStrictInt(opts.n, 1024, 1, 50000, "纠缠对数 n");
  const eve = parseStrictFloat(opts.eve, 0, 0, 1, "Eve 窃听率 eve", true);
  const err = parseStrictFloat(opts.err, 0, 0, 1, "信道误码率 err", true);
  const chshThreshold = parseStrictFloat(opts.chshThreshold, 2.0, 0, 4, "CHSH 安全门限 chshThreshold", true);
  const tableRows = parseStrictInt(opts.tableRows, 24, 0, 500, "过程表显示行数 tableRows");
  const seed = resolveSeed(opts.seed, "e91-demo");
  const rng = makeDeterministicRng(seed);

  // CHSH bins: (A1,B1)=(0,0), (A1,B3)=(0,2), (A3,B1)=(2,0), (A3,B3)=(2,2)
  const chshSums = { "0,0": 0, "0,2": 0, "2,0": 0, "2,2": 0 };
  const chshCounts = { "0,0": 0, "0,2": 0, "2,0": 0, "2,2": 0 };

  let eveInterceptCount = 0;
  let keyMismatchCount = 0;
  const aliceKeyBits = [];
  const bobKeyBits = [];
  const trace = [];

  for (let i = 0; i < n; i++) {
    const ai = Math.floor(rng() * 3);
    const bi = Math.floor(rng() * 3);
    const thetaA = E91_ALICE_ANGLES[ai];
    const thetaB = E91_BOB_ANGLES[bi];
    const intercepted = rng() < eve;

    let aSpin;
    let bSpin;
    let eveLabel = "-";

    if (intercepted) {
      eveInterceptCount++;
      const ei = Math.floor(rng() * 4);
      const thetaE = E91_EVE_ANGLES[ei];
      eveLabel = ["0", "π/4", "π/2", "3π/4"][ei];
      const eSpin = rng() < 0.5 ? 1 : -1;
      // Particle A collapses to opposite spin along thetaE; B is re-prepared with spin eSpin along thetaE
      const pAOpp = Math.cos((thetaA - thetaE) / 2) ** 2;
      aSpin = rng() < pAOpp ? -eSpin : eSpin;
      const pBSame = Math.cos((thetaB - thetaE) / 2) ** 2;
      bSpin = rng() < pBSame ? eSpin : -eSpin;
    } else {
      // Singlet |Psi^->: P(b = -a) = cos^2((thetaA - thetaB)/2), so E(thetaA, thetaB) = -cos(thetaA - thetaB)
      aSpin = rng() < 0.5 ? 1 : -1;
      const pOpp = Math.cos((thetaA - thetaB) / 2) ** 2;
      bSpin = rng() < pOpp ? -aSpin : aSpin;
    }

    if (err > 0 && rng() < err) {
      bSpin = -bSpin;
    }

    const pairKey = `${ai},${bi}`;
    let role = "discard";
    if ((ai === 1 && bi === 0) || (ai === 2 && bi === 1)) {
      role = "key";
      // Singlet anti-correlation: Alice maps +1->0, -1->1; Bob flips to match (+1->1, -1->0)
      const aBit = aSpin === 1 ? 0 : 1;
      const bBit = bSpin === 1 ? 1 : 0;
      aliceKeyBits.push(aBit);
      bobKeyBits.push(bBit);
      if (aBit !== bBit) keyMismatchCount++;
    } else if (Object.prototype.hasOwnProperty.call(chshSums, pairKey)) {
      role = "chsh";
      chshSums[pairKey] += aSpin * bSpin;
      chshCounts[pairKey]++;
    }

    if (i < tableRows) {
      trace.push({
        idx: i,
        aAngle: E91_ALICE_LABELS[ai],
        bAngle: E91_BOB_LABELS[bi],
        aSpin,
        bSpin,
        intercepted,
        eveAngle: eveLabel,
        role,
      });
    }
  }

  const corr = {};
  let chshComplete = true;
  for (const key of ["0,0", "0,2", "2,0", "2,2"]) {
    if (chshCounts[key] === 0) {
      corr[key] = 0;
      chshComplete = false;
    } else {
      corr[key] = chshSums[key] / chshCounts[key];
    }
  }

  const S = corr["0,0"] - corr["0,2"] + corr["2,0"] + corr["2,2"];
  const absS = Math.abs(S);
  const theoryAbsS = 2 * Math.SQRT2 * (1 - eve / 2) * (1 - 2 * err);
  const keyCount = aliceKeyBits.length;
  const qber = keyCount > 0 ? keyMismatchCount / keyCount : 0;
  const theoryQber = eve / 4 + (1 - eve / 2) * err;
  const eveDetected = !chshComplete || absS <= chshThreshold;

  return {
    protocol: "E91",
    n,
    eve,
    err,
    chshThreshold,
    seed,
    eveInterceptCount,
    correlators: {
      E_A1_B1: corr["0,0"],
      E_A1_B3: corr["0,2"],
      E_A3_B1: corr["2,0"],
      E_A3_B3: corr["2,2"],
    },
    chshCounts: {
      n_A1_B1: chshCounts["0,0"],
      n_A1_B3: chshCounts["0,2"],
      n_A3_B1: chshCounts["2,0"],
      n_A3_B3: chshCounts["2,2"],
    },
    chshComplete,
    S,
    absS,
    theoryAbsS,
    keyCount,
    keyMismatchCount,
    qber,
    theoryQber,
    eveDetected,
    aliceKeyBits,
    bobKeyBits,
    finalKeyHex: eveDetected ? "" : bitsToHex(aliceKeyBits),
    trace,
  };
}

// ============================================================
// B92 (Bennett 1992) Two Non-Orthogonal State QKD Simulation
// ============================================================

export function simulateB92(opts = {}) {
  const n = parseStrictInt(opts.n, 512, 1, 50000, "发送光子数 n");
  const eve = parseStrictFloat(opts.eve, 0, 0, 1, "Eve 窃听率 eve", true);
  const err = parseStrictFloat(opts.err, 0, 0, 1, "信道误码率 err", true);
  const sampleRatio = parseStrictFloat(opts.sampleRatio, 0.5, 0, 1, "抽样比例 sampleRatio", false);
  const threshold = parseStrictFloat(opts.threshold, 0.11, 0, 1, "QBER 检出门限 threshold", false);
  const rateTolerance = parseStrictFloat(opts.rateTolerance, 0.08, 0, 0.75, "确凿率偏离门限 rateTolerance", false);
  const tableRows = parseStrictInt(opts.tableRows, 24, 0, 500, "过程表显示行数 tableRows");
  const seed = resolveSeed(opts.seed, "b92-demo");
  const rng = makeDeterministicRng(seed);

  let eveInterceptCount = 0;
  const conclusiveIndices = [];
  const aliceBits = [];
  const bobBits = [];
  const trace = [];

  for (let i = 0; i < n; i++) {
    // Alice encodes 0 -> |0> (basis 0, val 0), 1 -> |+> (basis 1, val 0)
    const aBit = rng() < 0.5 ? 0 : 1;
    let stBasis = aBit;
    let stVal = 0;

    const intercepted = rng() < eve;
    let eBasisLabel = "-";
    if (intercepted) {
      eveInterceptCount++;
      const eb = rng() < 0.5 ? 0 : 1; // 0=Z, 1=X
      eBasisLabel = eb === 0 ? "Z" : "X";
      if (eb !== stBasis) {
        stVal = rng() < 0.5 ? 0 : 1;
        stBasis = eb;
      }
    }

    // Bob projective-POVM measurement: randomly picks basis Z (0) or X (1)
    const bBasis = rng() < 0.5 ? 0 : 1;
    let mVal = bBasis === stBasis ? stVal : (rng() < 0.5 ? 0 : 1);
    if (err > 0 && rng() < err) {
      mVal ^= 1;
    }

    // Conclusive iff mVal === 1: |1> in Z => inferred 1 (|+>); |-> in X => inferred 0 (|0>)
    const conclusive = mVal === 1;
    const inferred = conclusive ? (bBasis === 0 ? 1 : 0) : null;
    if (conclusive) {
      conclusiveIndices.push(i);
      aliceBits.push(aBit);
      bobBits.push(inferred);
    }

    if (i < tableRows) {
      trace.push({
        idx: i,
        aBit,
        aState: aBit === 0 ? "|0⟩" : "|+⟩",
        intercepted,
        eBasis: eBasisLabel,
        bBasis: bBasis === 0 ? "Z" : "X",
        outcome: bBasis === 0 ? (mVal === 0 ? "|0⟩" : "|1⟩") : (mVal === 0 ? "|+⟩" : "|−⟩"),
        conclusive,
        inferred,
        match: conclusive ? inferred === aBit : null,
      });
    }
  }

  const conclusiveCount = conclusiveIndices.length;
  const conclusiveRate = conclusiveCount / n;
  const theoryConclusiveRate = 0.25 + eve / 8 + (err / 2) * (1 - eve / 2);
  const theoryWrong = eve / 4 + err * (1 - eve / 2);
  const theoryQber = theoryWrong / (0.5 + theoryWrong);

  // Sample conclusive bits for public QBER estimation (Fisher-Yates)
  const order = Array.from({ length: conclusiveCount }, (_, k) => k);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  const sampleCount = conclusiveCount > 0 ? Math.max(1, Math.floor(conclusiveCount * sampleRatio)) : 0;
  const sampledSet = new Set(order.slice(0, sampleCount));
  let sampleMismatch = 0;
  let totalMismatch = 0;
  const finalAliceBits = [];
  for (let k = 0; k < conclusiveCount; k++) {
    const mismatch = aliceBits[k] !== bobBits[k];
    if (mismatch) totalMismatch++;
    if (sampledSet.has(k)) {
      if (mismatch) sampleMismatch++;
    } else {
      finalAliceBits.push(aliceBits[k]);
    }
  }

  const sampleQber = sampleCount > 0 ? sampleMismatch / sampleCount : 0;
  const overallQber = conclusiveCount > 0 ? totalMismatch / conclusiveCount : 0;
  const rateDeviation = Math.abs(conclusiveRate - 0.25);
  const qberAlarm = sampleQber > threshold;
  const rateAlarm = rateDeviation > rateTolerance;
  const eveDetected = qberAlarm || rateAlarm || conclusiveCount === 0;

  return {
    protocol: "B92",
    n,
    eve,
    err,
    sampleRatio,
    threshold,
    rateTolerance,
    seed,
    eveInterceptCount,
    conclusiveCount,
    conclusiveRate,
    theoryConclusiveRate,
    rateDeviation,
    sampleCount,
    sampleMismatch,
    sampleQber,
    overallQber,
    theoryQber,
    qberAlarm,
    rateAlarm,
    eveDetected,
    finalKeyBits: finalAliceBits,
    finalKeyHex: eveDetected ? "" : bitsToHex(finalAliceBits),
    trace,
  };
}

// ============================================================
// Operation Registrations
// ============================================================

register({
  id: "e91Qkd",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "simulate" },
  tags: ["domain:cryptography", "domain:quantum", "scope:simulation"],
  family: "quantumSimulation",
  familyLabel: "e91Qkd",
  io: "none",
  cat: "teaching",
  name: "E91 纠缠量子密钥分发仿真",
  desc: "Ekert 1991 纠缠态 |Ψ−⟩ 与 CHSH 贝尔不等式检验本地经典统计仿真：无窃听时 |S|≈2√2≈2.828>2，截获重发窃听导致 |S|≤2 触发告警（纯教学仿真，非物理量子信道）",
  params: [
    { key: "n", label: "纠缠光子对数 n (1~50000)", type: "number", default: 1024 },
    { key: "eve", label: "Eve 窃听率 (0~1)", type: "number", default: 0 },
    { key: "err", label: "信道误码率 (0~1)", type: "number", default: 0 },
    { key: "chshThreshold", label: "CHSH 告警门限 (默认 2.0)", type: "number", default: 2.0 },
    { key: "seed", label: "确定性种子 (默认 e91-demo)", type: "text", default: "e91-demo", placeholder: "固定种子可完全复现统计结果" },
    { key: "tableRows", label: "过程表显示行数 (0~500)", type: "number", default: 24 },
  ],
  run: (_text, p = {}) => {
    const r = simulateE91(p);
    const L = [
      "=== E91 量子密钥分发统计仿真（Ekert 1991 · CHSH 贝尔检验）===",
      "声明: 本工具为本地经典软件概率仿真（确定性 SplitMix64 PRNG），用于教学演示，非物理量子信道。",
      `参数: n=${r.n} 对, Eve 窃听率=${r.eve}, 信道误码率=${r.err}, CHSH 门限=${r.chshThreshold}, seed="${r.seed}"`,
      `测量角设置: Alice ∈ {0, π/4, π/2}, Bob ∈ {π/4, π/2, 3π/4}; 理想单态关联 E(θA,θB) = -cos(θA - θB)`,
      "",
      `① CHSH 贝尔检验统计（4 组不重合角对）:`,
      `   E(0, π/4)    = ${r.correlators.E_A1_B1.toFixed(4)}  (样本 ${r.chshCounts.n_A1_B1})`,
      `   E(0, 3π/4)   = ${r.correlators.E_A1_B3.toFixed(4)}  (样本 ${r.chshCounts.n_A1_B3})`,
      `   E(π/2, π/4)  = ${r.correlators.E_A3_B1.toFixed(4)}  (样本 ${r.chshCounts.n_A3_B1})`,
      `   E(π/2, 3π/4) = ${r.correlators.E_A3_B3.toFixed(4)}  (样本 ${r.chshCounts.n_A3_B3})`,
      `   实测 S = E(A1,B1) - E(A1,B3) + E(A3,B1) + E(A3,B3) = ${r.S.toFixed(4)} → |S| = ${r.absS.toFixed(4)}`,
      `   理论 |S| = 2√2·(1 - eve/2)·(1 - 2·err) = ${r.theoryAbsS.toFixed(4)}（无窃听无噪 2√2 ≈ 2.8284；全拦 √2 ≈ 1.4142）`,
      "",
      `② 密钥筛选统计（共基对 (π/4,π/4) 与 (π/2,π/2)，Bob 反转反关联比特）:`,
      `   Eve 拦截次数: ${r.eveInterceptCount}/${r.n}`,
      `   筛得密钥位: ${r.keyCount} bit（理论期望 ≈ 2n/9 = ${Math.round((2 * r.n) / 9)}）`,
      `   筛后误码数: ${r.keyMismatchCount}/${r.keyCount} → 实测 QBER = ${(r.qber * 100).toFixed(2)}%（理论 ${(r.theoryQber * 100).toFixed(2)}%）`,
      "",
      `③ 安全判定: ${r.eveDetected ? "⚠ 告警：|S| ≤ 门限（或样本不足）——未违背贝尔不等式，疑似窃听/退相干，密钥作废" : "✓ |S| > 2 违背贝尔不等式，未检出窃听"}`,
      r.eveDetected ? "最终候选密钥: （已作废）" : `最终候选密钥 (${r.keyCount} bit, 未经纠错/隐私放大) hex = ${r.finalKeyHex}`,
    ];
    if (r.trace.length > 0) {
      L.push("", `── 过程表（前 ${r.trace.length} / ${r.n} 对）──`);
      L.push("idx | A角   A结果 | E拦 E角  | B角   B结果 | 用途");
      for (const row of r.trace) {
        const as = row.aSpin === 1 ? "+1" : "-1";
        const bs = row.bSpin === 1 ? "+1" : "-1";
        const roleTag = row.role === "key" ? "KEY" : row.role === "chsh" ? "CHSH" : "弃";
        L.push(`${String(row.idx).padStart(3)} | ${row.aAngle.padEnd(4)}  ${as}    | ${row.intercepted ? "是" : "- "}  ${row.eveAngle.padEnd(4)} | ${row.bAngle.padEnd(4)}  ${bs}    | ${roleTag}`);
      }
    }
    return { text: L.join("\n") };
  },
});

register({
  id: "b92Qkd",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "simulate" },
  tags: ["domain:cryptography", "domain:quantum", "scope:simulation"],
  family: "quantumSimulation",
  familyLabel: "b92Qkd",
  io: "none",
  cat: "teaching",
  name: "B92 两非正交态量子密钥分发仿真",
  desc: "Bennett 1992 两非正交态 |0⟩, |+⟩ 与 POVM 确凿探测本地经典统计仿真：无窃听理论确凿率 25% / QBER 0%，截获重发窃听引发 QBER 与确凿率双偏离告警（纯教学仿真）",
  params: [
    { key: "n", label: "发送光子数 n (1~50000)", type: "number", default: 512 },
    { key: "eve", label: "Eve 窃听率 (0~1)", type: "number", default: 0 },
    { key: "err", label: "信道误码率 (0~1)", type: "number", default: 0 },
    { key: "sampleRatio", label: "抽样公开比例 (0~1]", type: "number", default: 0.5 },
    { key: "threshold", label: "QBER 告警门限 (0~1]", type: "number", default: 0.11 },
    { key: "rateTolerance", label: "确凿率偏离门限 (默认 0.08)", type: "number", default: 0.08 },
    { key: "seed", label: "确定性种子 (默认 b92-demo)", type: "text", default: "b92-demo", placeholder: "固定种子可完全复现统计结果" },
    { key: "tableRows", label: "过程表显示行数 (0~500)", type: "number", default: 24 },
  ],
  run: (_text, p = {}) => {
    const r = simulateB92(p);
    const alarmReasons = [];
    if (r.conclusiveCount === 0) alarmReasons.push("无确凿探测样本");
    if (r.qberAlarm) alarmReasons.push(`抽样 QBER ${(r.sampleQber * 100).toFixed(2)}% > ${(r.threshold * 100).toFixed(1)}%`);
    if (r.rateAlarm) alarmReasons.push(`确凿率偏离 ${(r.rateDeviation * 100).toFixed(2)}% > ${(r.rateTolerance * 100).toFixed(1)}%`);
    const L = [
      "=== B92 两非正交态量子密钥分发统计仿真（Bennett 1992）===",
      "声明: 本工具为本地经典软件概率仿真（确定性 SplitMix64 PRNG），用于教学演示，非物理量子信道。",
      `参数: n=${r.n} 光子, Eve 窃听率=${r.eve}, 信道误码率=${r.err}, 抽样比例=${r.sampleRatio}, QBER门限=${r.threshold}, 确凿率容差=${r.rateTolerance}, seed="${r.seed}"`,
      "编码约定: Alice 比特 0 → |0⟩，比特 1 → |+⟩；Bob 随机选 Z/X 基做 POVM 确凿探测（Z得|1⟩⇒1，X得|−⟩⇒0）",
      "",
      `① Eve 截获重发拦截: ${r.eveInterceptCount}/${r.n}`,
      `② 确凿探测统计: ${r.conclusiveCount}/${r.n} → 实测确凿率 = ${(r.conclusiveRate * 100).toFixed(2)}%（理论 ${(r.theoryConclusiveRate * 100).toFixed(2)}%，无窃听基准 25.00%）`,
      `③ 抽样公开比对 (${r.sampleCount} bit): 不一致 ${r.sampleMismatch} bit → 抽样 QBER = ${(r.sampleQber * 100).toFixed(2)}%（全体确凿位 QBER ${(r.overallQber * 100).toFixed(2)}%，理论 ${(r.theoryQber * 100).toFixed(2)}%）`,
      `④ 安全判定: ${r.eveDetected ? `⚠ 告警（${alarmReasons.join("；")}）——疑似窃听或噪声过高，密钥作废` : "✓ QBER 与确凿率均在安全门限内，未检出窃听"}`,
      r.eveDetected ? "最终候选密钥: （已作废）" : `最终候选密钥 (${r.finalKeyBits.length} bit, 剔除抽样位，未经纠错/隐私放大) hex = ${r.finalKeyHex}`,
    ];
    if (r.trace.length > 0) {
      L.push("", `── 过程表（前 ${r.trace.length} / ${r.n} 光子）──`);
      L.push("idx | A比特 A态 | E拦 E基 | B基 测量  | 确凿 推断");
      for (const row of r.trace) {
        const inf = row.conclusive ? `${row.inferred} (${row.match ? "✓" : "✗"})` : "-";
        L.push(`${String(row.idx).padStart(3)} |   ${row.aBit}   ${row.aState} | ${row.intercepted ? "是" : "- "}  ${row.eBasis}   |  ${row.bBasis}  ${row.outcome} | ${row.conclusive ? "是" : "否"}   ${inf}`);
      }
    }
    return { text: L.join("\n") };
  },
});
