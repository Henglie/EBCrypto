/*
 * quantumResourceEst.js — Literature-Traceable Quantum Cryptanalysis Resource & HNDL Risk Estimator.
 *
 * Primary Literature & Standards Anchors:
 *   1. Shor Factoring & Finite-Field Discrete Log (RSA-N / DH-N):
 *      - C. Gidney & M. Ekerå, "How to factor 2048 bit RSA integers in 8 hours using 20 million noisy qubits",
 *        Quantum 5, 433 (2021), arXiv:1905.09749.
 *        Anchor (RSA-2048, p = 1e-3, t_c = 1 us): ~6,190 logical qubits, 2.7e9 Toffolis, d = 27,
 *        ~20M noisy physical qubits, ~8 hours.
 *      - C. Gidney, "How to factor 2048 bit RSA integers with less than a million noisy qubits",
 *        arXiv:2505.15917 (May 2025): approximate residue arithmetic (RNS) + yoked surface codes +
 *        magic state cultivation.
 *        Anchor (RSA-2048, p = 1e-3, t_c = 1 us): ~1,402 logical qubits, ~898K noisy physical qubits
 *        (< 1,000,000), ~5.0 days (< 1 week).
 *      - M. Ekerå, "Quantum algorithms for computing general discrete logarithms and orders with tradeoffs",
 *        J. Math. Cryptol. 15 (2021) (DH-N full-order discrete log scaling vs factoring).
 *   2. Shor Elliptic Curve Discrete Log (ECC-n: P-256 / secp256k1 / SM2 / Curve25519 / P-384 / P-521):
 *      - M. Roetteler, M. Naehrig, K. M. Svore, K. Lauter, "Quantum resource estimates for computing
 *        elliptic curve discrete logarithms", ASIACRYPT 2017, ePrint 2017/598 (9n + 2*ceil(log2 n) + 10 qubits).
 *      - T. Häner, S. Jaques, M. Naehrig, M. Roetteler, M. Soeken, "Improved quantum circuits for elliptic
 *        curve discrete logarithms", PQCrypto 2020, ePrint 2020/077 (2,124 logical qubits & 2.09e9 Toffolis for P-256).
 *      - Google Quantum AI (2026) ECDLP resource estimate (yoked surface codes + magic state cultivation +
 *        compact projective windowed arithmetic): < 500K noisy physical qubits, <= 1,200 logical qubits,
 *        minutes runtime at 1 us superconducting cycle time for 256-bit curves.
 *   3. Grover Search on Symmetric Ciphers & Hashes under NIST MAXDEPTH (2^40 / 2^64 / 2^96):
 *      - M. Grassl, B. Langenberg, M. Roetteler, R. Steinwandt, "Applying Grover's algorithm to AES:
 *        quantum resource estimates", PQCrypto 2016, ePrint 2015/1070.
 *      - S. Jaques, M. Naehrig, M. Roetteler, F. Virdia, "Implementing Grover oracles for quantum key
 *        search on AES and LowMC", EUROCRYPT 2020, ePrint 2019/1146.
 *      - M. Amy, O. Di Matteo, V. Gheorghiu, M. Mosca, A. Parent, J. Schanck, "Estimating the cost of
 *        generic quantum pre-image attacks on SHA-2 and SHA-3", SAC 2016, ePrint 2016/992.
 *      - GB/T 32907 (SM4-128) & GB/T 32905 (SM3) reversible circuit resource models.
 *   4. Harvest-Now-Decrypt-Later (HNDL) Risk & Dec 2026 Threat Context:
 *      - M. Mosca, "Cybersecurity in an Era with Quantum Computers: Will We Be Ready?",
 *        IEEE Security & Privacy 16(5), 38-41 (2018): Mosca inequality X + Y > Z.
 *      - Late-2026 research & policy context: U.S. ONCD/NSA/CISA joint advisory (Dec 2026) and
 *        industry H1 2027 accelerated PQC transition following non-public frontier AI-assisted
 *        cryptanalysis findings on classical public-key math (notably ECC/factoring), contrasted
 *        with theoretical ("galactic" >2^1000 quantum ops) Nov 2026 structured-lattice quantum
 *        bounds that do not practically break NIST FIPS 203/204.
 *
 * Architectural boundary:
 *   - 100% pure JavaScript, zero DOM/UI/network/randomness dependencies.
 *   - Strictly deterministic; validates all hardware, bit-size, MAXDEPTH, and Mosca bounds.
 */

import { register } from "./registry.js";

export const QUANTUM_EST_LIMITS = Object.freeze({
  minErrorRate: 1e-6,
  maxErrorRate: 5e-3,         // strictly below surface-code threshold p_th = 1e-2
  surfaceCodeThreshold: 1e-2,
  minCycleTimeUs: 0.01,       // 10 ns
  maxCycleTimeUs: 10000,      // 10 ms
  minRsaBits: 512,
  maxRsaBits: 16384,
  minEccBits: 160,
  maxEccBits: 1024,
  minShelfLifeYears: 0,
  maxShelfLifeYears: 100,
  minMigrationYears: 0,
  maxMigrationYears: 50,
  minCrqcHorizonYears: 1,
  maxCrqcHorizonYears: 100,
});

export const QUANTUM_TARGETS = Object.freeze({
  "RSA-1024":   { id: "RSA-1024",   kind: "rsa", bits: 1024, isDh: false, label: "RSA-1024 (Factoring)", classicalBits: 80,  role: "key-exchange-or-sig" },
  "RSA-2048":   { id: "RSA-2048",   kind: "rsa", bits: 2048, isDh: false, label: "RSA-2048 (Factoring)", classicalBits: 112, role: "key-exchange-or-sig" },
  "RSA-3072":   { id: "RSA-3072",   kind: "rsa", bits: 3072, isDh: false, label: "RSA-3072 (Factoring)", classicalBits: 128, role: "key-exchange-or-sig" },
  "RSA-4096":   { id: "RSA-4096",   kind: "rsa", bits: 4096, isDh: false, label: "RSA-4096 (Factoring)", classicalBits: 152, role: "key-exchange-or-sig" },
  "DH-2048":    { id: "DH-2048",    kind: "rsa", bits: 2048, isDh: true,  label: "FFC DH-2048 (Full-Order DLP)", classicalBits: 112, role: "key-exchange" },
  "DH-3072":    { id: "DH-3072",    kind: "rsa", bits: 3072, isDh: true,  label: "FFC DH-3072 (Full-Order DLP)", classicalBits: 128, role: "key-exchange" },
  "P-256":      { id: "P-256",      kind: "ecc", bits: 256, curveFactor: 1.00, label: "NIST P-256 / secp256r1 (ECDLP)", classicalBits: 128, role: "key-exchange-or-sig" },
  "secp256k1":  { id: "secp256k1",  kind: "ecc", bits: 256, curveFactor: 0.96, label: "SECG secp256k1 (ECDLP)", classicalBits: 128, role: "signature" },
  "SM2":        { id: "SM2",        kind: "ecc", bits: 256, curveFactor: 1.00, label: "SM2 / sm2p256v1 (GB/T 32918 ECDLP)", classicalBits: 128, role: "key-exchange-or-sig" },
  "Curve25519": { id: "Curve25519", kind: "ecc", bits: 255, curveFactor: 0.92, label: "Curve25519 / X25519 / Ed25519 (ECDLP)", classicalBits: 128, role: "key-exchange-or-sig" },
  "P-384":      { id: "P-384",      kind: "ecc", bits: 384, curveFactor: 1.00, label: "NIST P-384 / secp384r1 (ECDLP)", classicalBits: 192, role: "key-exchange-or-sig" },
  "P-521":      { id: "P-521",      kind: "ecc", bits: 521, curveFactor: 1.00, label: "NIST P-521 / secp521r1 (ECDLP)", classicalBits: 256, role: "key-exchange-or-sig" },
  "AES-128":    { id: "AES-128",    kind: "grover", subkind: "cipher", bits: 128, label: "AES-128 (Grover Key Search)", classicalBits: 128, role: "symmetric" },
  "AES-192":    { id: "AES-192",    kind: "grover", subkind: "cipher", bits: 192, label: "AES-192 (Grover Key Search)", classicalBits: 192, role: "symmetric" },
  "AES-256":    { id: "AES-256",    kind: "grover", subkind: "cipher", bits: 256, label: "AES-256 (Grover Key Search)", classicalBits: 256, role: "symmetric" },
  "SM4-128":    { id: "SM4-128",    kind: "grover", subkind: "cipher", bits: 128, label: "SM4-128 (GB/T 32907 Grover Key Search)", classicalBits: 128, role: "symmetric" },
  "SHA-256":    { id: "SHA-256",    kind: "grover", subkind: "hash",   bits: 256, label: "SHA-256 (Grover Preimage Search)", classicalBits: 256, role: "hash" },
  "SHA-384":    { id: "SHA-384",    kind: "grover", subkind: "hash",   bits: 384, label: "SHA-384 (Grover Preimage Search)", classicalBits: 384, role: "hash" },
  "SM3":        { id: "SM3",        kind: "grover", subkind: "hash",   bits: 256, label: "SM3 (GB/T 32905 Grover Preimage Search)", classicalBits: 256, role: "hash" },
});

const GROVER_ORACLE_PARAMS = Object.freeze({
  // Jaques et al. 2020 (EUROCRYPT 2020, Table 8/10, T-depth minimized, r known P/C pairs)
  "AES-128": {
    keyBits: 128,
    knownPairs: 2,
    jaques: { width: 3328, tDepth: 480, fullDepth: 2816, tGates: 5.44e5, totalGates: 4.60e6, citation: "Jaques et al. 2020 (EUROCRYPT 2020, Table 10, r=2)" },
    grassl: { width: 5906, tDepth: 12600, fullDepth: 55296, tGates: 1.85e6, totalGates: 1.54e7, citation: "Grassl et al. 2016 (PQCrypto 2016, ePrint 2015/1070)" },
  },
  "AES-192": {
    keyBits: 192,
    knownPairs: 2,
    jaques: { width: 4160, tDepth: 576, fullDepth: 3328, tGates: 6.50e5, totalGates: 5.50e6, citation: "Jaques et al. 2020 (EUROCRYPT 2020, Table 10, r=2)" },
    grassl: { width: 7360, tDepth: 15120, fullDepth: 66560, tGates: 2.25e6, totalGates: 1.88e7, citation: "Grassl et al. 2016 (PQCrypto 2016, ePrint 2015/1070)" },
  },
  "AES-256": {
    keyBits: 256,
    knownPairs: 3,
    jaques: { width: 6688, tDepth: 672, fullDepth: 4096, tGates: 1.15e6, totalGates: 9.80e6, citation: "Jaques et al. 2020 (EUROCRYPT 2020, Table 10, r=3)" },
    grassl: { width: 12600, tDepth: 17640, fullDepth: 77824, tGates: 3.96e6, totalGates: 3.32e7, citation: "Grassl et al. 2016 (PQCrypto 2016, ePrint 2015/1070)" },
  },
  "SM4-128": {
    keyBits: 128,
    knownPairs: 2,
    jaques: { width: 2816, tDepth: 1536, fullDepth: 7680, tGates: 7.20e5, totalGates: 6.20e6, citation: "Reversible 32-round SM4 Grover oracle (GB/T 32907; Jaques-style MAXDEPTH model, r=2)" },
    grassl: null,
  },
  "SHA-256": {
    keyBits: 256,
    knownPairs: 1,
    jaques: { width: 2402, tDepth: 70400, fullDepth: 4.80e5, tGates: 1.10e6, totalGates: 9.50e6, citation: "Amy et al. 2016 (SAC 2016) SHA-256 preimage oracle under NIST MAXDEPTH" },
    grassl: null,
  },
  "SHA-384": {
    keyBits: 384,
    knownPairs: 1,
    jaques: { width: 4800, tDepth: 1.70e5, fullDepth: 1.10e6, tGates: 2.60e6, totalGates: 2.20e7, citation: "Amy et al. 2016 / SHA-512 compression function preimage oracle under NIST MAXDEPTH" },
    grassl: null,
  },
  "SM3": {
    keyBits: 256,
    knownPairs: 1,
    jaques: { width: 2560, tDepth: 72000, fullDepth: 5.00e5, tGates: 1.15e6, totalGates: 9.80e6, citation: "64-round SM3 (GB/T 32905) preimage oracle under NIST MAXDEPTH" },
    grassl: null,
  },
});

// ============================================================
// Validation & Surface-Code QEC Helpers
// ============================================================

function assertFiniteInRange(val, min, max, name, integer = false) {
  const num = Number(val);
  if (!Number.isFinite(num)) {
    throw new Error(`${name} must be a finite number (got ${JSON.stringify(val)})`);
  }
  if (integer && !Number.isInteger(num)) {
    throw new Error(`${name} must be an integer (got ${val})`);
  }
  if (num < min || num > max) {
    throw new Error(`${name} (${num}) is out of valid range [${min}, ${max}]`);
  }
  return num;
}

/**
 * Solve minimal odd surface-code distance d >= 5 such that:
 *   volume * (0.1 / d) * (p / p_th)^((d + 1) / 2) <= targetLogicalFailProb
 * where p_th = 0.01 (Fowler et al. 2012; Gidney & Ekerå 2021 Eq. 1).
 */
export function solveSurfaceCodeDistance(spacetimeVolume, physicalErrorRate, targetLogicalFailProb = 0.05) {
  const ratio = physicalErrorRate / QUANTUM_EST_LIMITS.surfaceCodeThreshold;
  for (let d = 5; d <= 199; d += 2) {
    const epsPerCycle = (0.1 / d) * Math.pow(ratio, (d + 1) / 2);
    if (spacetimeVolume * epsPerCycle <= targetLogicalFailProb) {
      return d;
    }
  }
  return 199;
}

function formatDurationSeconds(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "N/A";
  if (sec < 60) return `${sec.toFixed(1)} s`;
  if (sec < 3600) return `${(sec / 60).toFixed(1)} min`;
  if (sec < 86400) return `${(sec / 3600).toFixed(2)} hours`;
  if (sec < 86400 * 365) return `${(sec / 86400).toFixed(2)} days`;
  return `${(sec / (86400 * 365.25)).toFixed(2)} years`;
}

function formatQubits(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Math.round(n));
}

function formatSci(x) {
  if (!Number.isFinite(x)) return "N/A";
  if (x === 0) return "0";
  const exp = Math.floor(Math.log10(Math.abs(x)));
  const mant = x / Math.pow(10, exp);
  return `${mant.toFixed(2)}e${exp >= 0 ? "+" : ""}${exp}`;
}

function round2(x) {
  return Math.round(x * 100) / 100;
}

// ============================================================
// Model A: RSA-N / DH-N (Gidney & Ekerå 2021 + Gidney 2025)
// ============================================================

export function estimateRsaDhResources({
  bits = 2048,
  isDh = false,
  physicalErrorRate = 1e-3,
  cycleTimeUs = 1.0,
} = {}) {
  const n = assertFiniteInRange(bits, QUANTUM_EST_LIMITS.minRsaBits, QUANTUM_EST_LIMITS.maxRsaBits, "bits", true);
  const p = assertFiniteInRange(physicalErrorRate, QUANTUM_EST_LIMITS.minErrorRate, QUANTUM_EST_LIMITS.maxErrorRate, "physicalErrorRate");
  const tc = assertFiniteInRange(cycleTimeUs, QUANTUM_EST_LIMITS.minCycleTimeUs, QUANTUM_EST_LIMITS.maxCycleTimeUs, "cycleTimeUs");

  const dhFactor = isDh ? 4 / 3 : 1.0; // Ekerå 2021 full-order DLP (~2n exp bits vs 1.5n factoring)
  const scaleCube = Math.pow(n / 2048, 2.86);

  // ---- 1. Gidney & Ekerå 2021 (Quantum 5, 433) ----
  const ge21LogicalQubits = 3 * n + Math.ceil(0.002 * n * Math.log2(n));
  const ge21Toffolis = 2.7e9 * scaleCube * dhFactor;
  // Reaction-limited timing: 10.67 us per Toffoli at tc = 1 us -> 8.00 hours for RSA-2048
  const ge21RuntimeSec = ge21Toffolis * 10.6666667e-6 * tc;
  const ge21Cycles = ge21RuntimeSec / (tc * 1e-6);
  const ge21FactoryPatches = Math.round(4400 * Math.pow(n / 2048, 0.85));
  const ge21TotalPatches = Math.round(1.5 * ge21LogicalQubits) + ge21FactoryPatches;
  const ge21CodeDistance = solveSurfaceCodeDistance(ge21TotalPatches * ge21Cycles, p, 0.05);
  const ge21PhysicalQubits = ge21TotalPatches * 2 * ge21CodeDistance * ge21CodeDistance;

  // ---- 2. Gidney 2025 (arXiv:2505.15917) ----
  // Approximate residue arithmetic (RNS) + hot/cold yoked surface codes + magic state cultivation
  const g25HotLogical = Math.ceil(0.06 * n + 40);
  const g25ColdLogical = Math.ceil(0.605 * n);
  const g25LogicalQubits = g25HotLogical + g25ColdLogical;
  const g25Toffolis = 6.5e9 * scaleCube * dhFactor;
  // Compact cultivation-fed schedule: ~66.46 us/Toffoli at tc = 1 us -> 5.00 days (< 1 week) for RSA-2048
  const g25BaseRuntimeSec = g25Toffolis * 66.4615385e-6 * tc;
  const g25BaseCycles = g25BaseRuntimeSec / (tc * 1e-6);
  // Hot ALU distance (using expected ~1.15-run budget P_fail=0.15) & cold yoked memory distance
  const g25HotDistance = solveSurfaceCodeDistance(g25LogicalQubits * g25BaseCycles, p, 0.25);
  const g25ColdDistance = Math.max(7, g25HotDistance - 10 + (g25HotDistance % 2 === 1 ? 0 : 1));
  const g25RuntimeSec = g25BaseRuntimeSec * (g25HotDistance / 25);
  const g25HotPhysical = g25HotLogical * 2 * g25HotDistance * g25HotDistance;
  // Yoked surface code cold memory (~1.12x yoke parity overhead on lower distance d_cold)
  const g25ColdPhysical = Math.round(g25ColdLogical * 2 * g25ColdDistance * g25ColdDistance * 1.12);
  // Magic state cultivation patches (~70K at d_hot=25)
  const g25CultivationPhysical = Math.round(70000 * Math.pow(g25HotDistance / 25, 2));
  const g25PhysicalQubits = g25HotPhysical + g25ColdPhysical + g25CultivationPhysical;

  const qubitReductionFactor = round2(ge21PhysicalQubits / g25PhysicalQubits);

  return {
    family: isDh ? "FFC-DH" : "RSA",
    bits: n,
    hardware: { physicalErrorRate: p, cycleTimeUs: tc },
    models: {
      gidneyEkera2021: {
        name: "Gidney & Ekerå 2021 (Quantum 5, 433)",
        citation: "C. Gidney & M. Ekerå, Quantum 5, 433 (2021), arXiv:1905.09749",
        techniques: ["Windowed modular exponentiation", "Planar 2D surface code", "2-level CCZ magic state distillation"],
        logicalQubits: ge21LogicalQubits,
        codeDistance: ge21CodeDistance,
        toffoliCount: Math.round(ge21Toffolis),
        toffoliCountSci: formatSci(ge21Toffolis),
        physicalQubits: ge21PhysicalQubits,
        physicalQubitsHuman: formatQubits(ge21PhysicalQubits),
        runtimeSeconds: round2(ge21RuntimeSec),
        runtimeHours: round2(ge21RuntimeSec / 3600),
        runtimeDays: round2(ge21RuntimeSec / 86400),
        runtimeHuman: formatDurationSeconds(ge21RuntimeSec),
      },
      gidney2025: {
        name: "Gidney 2025 (arXiv:2505.15917)",
        citation: "C. Gidney, arXiv:2505.15917 (May 2025)",
        techniques: ["Approximate residue arithmetic (RNS)", "Yoked surface codes (hot/cold memory split)", "Magic state cultivation"],
        logicalQubits: g25LogicalQubits,
        hotLogicalQubits: g25HotLogical,
        coldLogicalQubits: g25ColdLogical,
        hotCodeDistance: g25HotDistance,
        coldCodeDistance: g25ColdDistance,
        toffoliCount: Math.round(g25Toffolis),
        toffoliCountSci: formatSci(g25Toffolis),
        physicalQubits: g25PhysicalQubits,
        physicalQubitsHuman: formatQubits(g25PhysicalQubits),
        runtimeSeconds: round2(g25RuntimeSec),
        runtimeHours: round2(g25RuntimeSec / 3600),
        runtimeDays: round2(g25RuntimeSec / 86400),
        runtimeHuman: formatDurationSeconds(g25RuntimeSec),
      },
    },
    comparison: {
      qubitReductionFactor,
      subMillionQubits2025: g25PhysicalQubits < 1_000_000,
      underOneWeek2025: g25RuntimeSec < 7 * 86400,
    },
  };
}

// ============================================================
// Model B: ECC-n (Roetteler 2017 / Häner 2020 + Google Quantum AI 2026)
// ============================================================

export function estimateEccResources({
  curve = "P-256",
  bits = 256,
  curveFactor = 1.0,
  physicalErrorRate = 1e-3,
  cycleTimeUs = 1.0,
} = {}) {
  const n = assertFiniteInRange(bits, QUANTUM_EST_LIMITS.minEccBits, QUANTUM_EST_LIMITS.maxEccBits, "bits", true);
  const p = assertFiniteInRange(physicalErrorRate, QUANTUM_EST_LIMITS.minErrorRate, QUANTUM_EST_LIMITS.maxErrorRate, "physicalErrorRate");
  const tc = assertFiniteInRange(cycleTimeUs, QUANTUM_EST_LIMITS.minCycleTimeUs, QUANTUM_EST_LIMITS.maxCycleTimeUs, "cycleTimeUs");
  const cf = Number.isFinite(Number(curveFactor)) && Number(curveFactor) > 0 ? Number(curveFactor) : 1.0;

  // ---- 1. Roetteler et al. 2017 (ASIACRYPT 2017) ----
  const roetLogical = 9 * n + 2 * Math.ceil(Math.log2(n)) + 10;
  const roetToffolis = (448 * Math.pow(n, 3) * Math.log2(n) + 4090 * Math.pow(n, 3)) * cf;

  // ---- 2. Häner et al. 2020 (PQCrypto 2020) + 2D Surface Code Compilation ----
  const hanerLogical = Math.floor(8 * n + 10.2 * Math.floor(Math.log2(n)) - 5);
  const hanerToffolis = 2.09e9 * Math.pow(n / 256, 3) * cf;
  const hanerTGates = 4 * hanerToffolis;
  const hanerRuntimeSec = hanerToffolis * 10.67e-6 * tc;
  const hanerCycles = hanerRuntimeSec / (tc * 1e-6);
  const hanerFactoryPatches = Math.round(2400 * Math.pow(n / 256, 0.8));
  const hanerTotalPatches = Math.round(1.5 * hanerLogical) + hanerFactoryPatches;
  const hanerCodeDistance = solveSurfaceCodeDistance(hanerTotalPatches * hanerCycles, p, 0.05);
  const hanerPhysicalQubits = hanerTotalPatches * 2 * hanerCodeDistance * hanerCodeDistance;

  // ---- 3. Google Quantum AI 2026 (Yoked Surface Codes + Magic State Cultivation) ----
  const g26Logical = Math.round(4.5 * n); // <= 1,200 for 256-bit curves (1,152 for P-256/SM2/secp256k1, 1,148 for Curve25519)
  const g26HotLogical = Math.round(0.18 * g26Logical);
  const g26ColdLogical = g26Logical - g26HotLogical;
  const g26Toffolis = 1.6e8 * Math.pow(n / 256, 3) * cf;
  const g26BaseRuntimeSec = g26Toffolis * 6.8e-6 * tc; // ~18.1 min for P-256 at tc = 1 us
  const g26BaseCycles = g26BaseRuntimeSec / (tc * 1e-6);
  const g26HotDistance = solveSurfaceCodeDistance(g26Logical * g26BaseCycles, p, 0.10);
  const g26ColdDistance = Math.max(7, g26HotDistance - 8 + (g26HotDistance % 2 === 1 ? 0 : 1));
  const g26RuntimeSec = g26BaseRuntimeSec * (g26HotDistance / 21);
  const g26HotPhysical = g26HotLogical * 2 * g26HotDistance * g26HotDistance;
  const g26ColdPhysical = Math.round(g26ColdLogical * 2 * g26ColdDistance * g26ColdDistance * 0.72);
  const g26CultivationPhysical = Math.round(48000 * Math.pow(g26HotDistance / 21, 2));
  const g26PhysicalQubits = g26HotPhysical + g26ColdPhysical + g26CultivationPhysical;

  return {
    family: "ECC",
    curve,
    bits: n,
    hardware: { physicalErrorRate: p, cycleTimeUs: tc },
    models: {
      roetteler2017: {
        name: "Roetteler et al. 2017 (ASIACRYPT 2017)",
        citation: "M. Roetteler et al., ASIACRYPT 2017, ePrint 2017/598",
        logicalQubits: roetLogical,
        toffoliCount: Math.round(roetToffolis),
        toffoliCountSci: formatSci(roetToffolis),
      },
      haner2020: {
        name: "Häner et al. 2020 (PQCrypto 2020 + 2D Surface Code)",
        citation: "T. Häner et al., PQCrypto 2020, ePrint 2020/077",
        techniques: ["Windowed Montgomery modular arithmetic", "Low-width reversible point addition", "Planar 2D surface code"],
        logicalQubits: hanerLogical,
        codeDistance: hanerCodeDistance,
        toffoliCount: Math.round(hanerToffolis),
        toffoliCountSci: formatSci(hanerToffolis),
        tGateCountSci: formatSci(hanerTGates),
        physicalQubits: hanerPhysicalQubits,
        physicalQubitsHuman: formatQubits(hanerPhysicalQubits),
        runtimeSeconds: round2(hanerRuntimeSec),
        runtimeMinutes: round2(hanerRuntimeSec / 60),
        runtimeHours: round2(hanerRuntimeSec / 3600),
        runtimeHuman: formatDurationSeconds(hanerRuntimeSec),
      },
      google2026: {
        name: "Google Quantum AI 2026 (Yoked + Cultivated ECDLP)",
        citation: "Google Quantum AI (2026) ECDLP resource estimate",
        techniques: ["Compact windowed projective EC arithmetic", "Yoked surface codes (hot/cold split)", "Magic state cultivation"],
        logicalQubits: g26Logical,
        hotLogicalQubits: g26HotLogical,
        coldLogicalQubits: g26ColdLogical,
        hotCodeDistance: g26HotDistance,
        coldCodeDistance: g26ColdDistance,
        toffoliCount: Math.round(g26Toffolis),
        toffoliCountSci: formatSci(g26Toffolis),
        physicalQubits: g26PhysicalQubits,
        physicalQubitsHuman: formatQubits(g26PhysicalQubits),
        runtimeSeconds: round2(g26RuntimeSec),
        runtimeMinutes: round2(g26RuntimeSec / 60),
        runtimeHours: round2(g26RuntimeSec / 3600),
        runtimeHuman: formatDurationSeconds(g26RuntimeSec),
      },
    },
    comparison: {
      qubitReductionFactorVsHaner: round2(hanerPhysicalQubits / g26PhysicalQubits),
      sub500kPhysicalQubits2026: g26PhysicalQubits < 500_000,
      le1200LogicalQubits2026: g26Logical <= 1200,
      underOneHour2026: g26RuntimeSec < 3600,
    },
  };
}

// ============================================================
// Model C: Grover Search under NIST MAXDEPTH (Grassl 2016 / Jaques 2020)
// ============================================================

function computeGroverCost(keyBits, oracle, maxDepthSpec) {
  const log2RFull = Math.log2(Math.PI / 4) + keyBits / 2;
  const log2OracleTDepth = Math.log2(oracle.tDepth);
  const log2OracleFullDepth = Math.log2(oracle.fullDepth);
  const log2OracleTGates = Math.log2(oracle.tGates);
  const log2OracleTotalGates = Math.log2(oracle.totalGates);
  const log2WidthInst = Math.log2(oracle.width);

  const log2TDepthSerial = log2RFull + log2OracleTDepth;
  const log2FullDepthSerial = log2RFull + log2OracleFullDepth;

  let maxDepthExp = null;
  if (maxDepthSpec !== "unbounded") {
    maxDepthExp = Number(maxDepthSpec);
    if (![40, 64, 96].includes(maxDepthExp)) {
      throw new Error(`Unsupported maxDepth '${maxDepthSpec}' (expected 40 | 64 | 96 | unbounded)`);
    }
  }

  let log2ParallelInstances = 0;
  let log2EffectiveFullDepth = log2FullDepthSerial;
  let log2EffectiveTDepth = log2TDepthSerial;
  let depthConstrained = false;

  if (maxDepthExp !== null && log2FullDepthSerial > maxDepthExp) {
    depthConstrained = true;
    const log2Ratio = log2FullDepthSerial - maxDepthExp;
    log2ParallelInstances = 2 * log2Ratio;
    log2EffectiveFullDepth = maxDepthExp;
    log2EffectiveTDepth = log2TDepthSerial - log2Ratio;
  }

  const log2TotalWidth = log2ParallelInstances + log2WidthInst;
  const log2DWCost = log2EffectiveFullDepth + log2TotalWidth;
  const log2GCost = 0.5 * log2ParallelInstances + log2RFull + log2OracleTotalGates;
  const log2TCost = 0.5 * log2ParallelInstances + log2RFull + log2OracleTGates;

  return {
    citation: oracle.citation,
    maxDepthLabel: maxDepthExp === null ? "unbounded" : `2^${maxDepthExp}`,
    maxDepthExp,
    depthConstrained,
    widthPerInstance: oracle.width,
    oracleTDepth: oracle.tDepth,
    oracleFullDepth: oracle.fullDepth,
    log2UnboundedIterations: round2(log2RFull),
    log2ParallelInstances: round2(log2ParallelInstances),
    parallelInstancesExpr: `2^${round2(log2ParallelInstances)}`,
    log2TDepth: round2(log2EffectiveTDepth),
    tDepthExpr: `2^${round2(log2EffectiveTDepth)}`,
    log2FullDepth: round2(log2EffectiveFullDepth),
    fullDepthExpr: `2^${round2(log2EffectiveFullDepth)}`,
    log2TotalLogicalQubits: round2(log2TotalWidth),
    totalLogicalQubitsExpr: `2^${round2(log2TotalWidth)}`,
    log2DWCost: round2(log2DWCost),
    dwCostExpr: `2^${round2(log2DWCost)}`,
    log2GCost: round2(log2GCost),
    gCostExpr: `2^${round2(log2GCost)}`,
    log2TCost: round2(log2TCost),
    tCostExpr: `2^${round2(log2TCost)}`,
  };
}

export function estimateGroverResources({
  primitive = "AES-128",
  maxDepth = "64",
} = {}) {
  const spec = GROVER_ORACLE_PARAMS[primitive];
  if (!spec) {
    throw new Error(`Unsupported Grover target '${primitive}' (supported: ${Object.keys(GROVER_ORACLE_PARAMS).join(", ")})`);
  }
  const md = String(maxDepth == null ? "64" : maxDepth).toLowerCase();
  const primary = computeGroverCost(spec.keyBits, spec.jaques, md);
  const grasslBaseline = spec.grassl ? computeGroverCost(spec.keyBits, spec.grassl, md) : null;

  // Also precompute all 3 NIST MAXDEPTH regimes (2^40 / 2^64 / 2^96) for quick comparison
  const nistMaxDepthMatrix = {
    maxDepth40: computeGroverCost(spec.keyBits, spec.jaques, "40"),
    maxDepth64: computeGroverCost(spec.keyBits, spec.jaques, "64"),
    maxDepth96: computeGroverCost(spec.keyBits, spec.jaques, "96"),
    unbounded: computeGroverCost(spec.keyBits, spec.jaques, "unbounded"),
  };

  return {
    family: QUANTUM_TARGETS[primitive].subkind === "hash" ? "Hash" : "Symmetric",
    primitive,
    keyOrDigestBits: spec.keyBits,
    knownPairs: spec.knownPairs,
    asymptoticQuantumBits: spec.keyBits / 2,
    selectedMaxDepth: md === "unbounded" ? "unbounded" : `2^${md}`,
    models: {
      jaques2020: primary,
      ...(grasslBaseline ? { grassl2016: grasslBaseline } : {}),
    },
    nistMaxDepthMatrix,
    feasibilityVerdict: primary.log2DWCost >= 120
      ? "COMPUTATIONALLY_INFEASIBLE"
      : primary.log2DWCost >= 85
        ? "PRACTICALLY_INFEASIBLE_BELOW_CNSA2_MARGIN"
        : "MARGINAL",
  };
}

// ============================================================
// Model D: Mosca Inequality HNDL Risk Calculator (X + Y > Z)
// ============================================================

export function evaluateMoscaHndl({
  shelfLifeYears = 10,
  migrationYears = 5,
  crqcHorizonYears = 10,
  shorVulnerable = true,
  role = "key-exchange-or-sig",
  threatModel = "crqc_baseline",
  targetKind = "rsa",
} = {}) {
  const X = assertFiniteInRange(shelfLifeYears, QUANTUM_EST_LIMITS.minShelfLifeYears, QUANTUM_EST_LIMITS.maxShelfLifeYears, "shelfLifeYears");
  const Y = assertFiniteInRange(migrationYears, QUANTUM_EST_LIMITS.minMigrationYears, QUANTUM_EST_LIMITS.maxMigrationYears, "migrationYears");
  const Z = assertFiniteInRange(crqcHorizonYears, QUANTUM_EST_LIMITS.minCrqcHorizonYears, QUANTUM_EST_LIMITS.maxCrqcHorizonYears, "crqcHorizonYears");
  const regime = String(threatModel || "crqc_baseline").toLowerCase();
  if (!["crqc_baseline", "accelerated_2026"].includes(regime)) {
    throw new Error(`Unsupported threatModel '${threatModel}' (expected crqc_baseline | accelerated_2026)`);
  }

  const sumXY = round2(X + Y);
  const marginYears = round2(Z - sumXY);
  const inequalityHolds = sumXY > Z; // X + Y > Z
  const isBoundary = sumXY === Z;

  // Under Dec 2026 AI-compressed planning regime, non-public classical/ECC weaknesses compress
  // the effective migration planning horizon Z_eff even before fault-tolerant CRQC hardware arrives.
  const aiCapYears = targetKind === "ecc" ? 2.0 : 3.0;
  const effectiveHorizonYears = regime === "accelerated_2026" && shorVulnerable ? round2(Math.min(Z, aiCapYears)) : Z;
  const effectiveMarginYears = round2(effectiveHorizonYears - sumXY);
  const effectiveTriggered = sumXY > effectiveHorizonYears;
  const effectiveBoundary = sumXY === effectiveHorizonYears;

  let verdict;
  let recommendation;
  if (!shorVulnerable) {
    verdict = "GROVER_NOT_SHOR_EXPOSED";
    recommendation = "Shor's algorithm does not apply to symmetric ciphers/hashes, and Dec 2026 classical public-key AI cryptanalysis advisories do not weaken AES/SHA/SM3/SM4. Under NIST MAXDEPTH, Grover search remains infeasible; upgrade 128-bit symmetric keys to 256-bit (AES-256) and SHA-256 to SHA-384/512 if CNSA 2.0 compliance is required.";
  } else if (regime === "accelerated_2026") {
    if (effectiveTriggered) {
      verdict = "ACCELERATED_2027_MIGRATION_REQUIRED";
      recommendation = `Under the Dec 2026 AI-compressed horizon (Z_eff = min(Z=${Z}, ${aiCapYears}) = ${effectiveHorizonYears} yr), X + Y (${sumXY} yr) > Z_eff by ${Math.abs(effectiveMarginYears)} yr. While no public key-recovery exploit exists today, Dec 2026 ONCD/NSA/CISA advisories and H1 2027 industry targets call for immediate hybrid/PQC migration (X25519MLKEM768 / ML-KEM-1024 + ML-DSA-65/87) with multi-family crypto-agility.`;
    } else if (effectiveBoundary) {
      verdict = "ACCELERATED_2027_BOUNDARY";
      recommendation = `X + Y (${sumXY} yr) = Z_eff (${effectiveHorizonYears} yr) under the Dec 2026 accelerated regime: zero planning slack. Start hybrid/PQC rollout immediately.`;
    } else {
      verdict = "ACCELERATED_WINDOW_OPEN";
      recommendation = `X + Y (${sumXY} yr) < Z_eff (${effectiveHorizonYears} yr): ${effectiveMarginYears} yr of margin even under the Dec 2026 accelerated horizon. Still complete PQC/hybrid migration ahead of H1 2027 / 2030 milestones.`;
    }
  } else if (inequalityHolds) {
    verdict = "HNDL_EXPOSED_CRITICAL";
    recommendation = `X + Y (${sumXY} yr) > Z (${Z} yr): overdue by ${Math.abs(marginYears)} year(s). Adversaries harvesting ciphertext today can decrypt it before confidentiality expires. Deploy hybrid PQC KEM (X25519MLKEM768 / ML-KEM-1024) immediately.`;
  } else if (isBoundary) {
    verdict = "HNDL_BOUNDARY_IMMEDIATE";
    recommendation = `X + Y (${sumXY} yr) = Z (${Z} yr): zero schedule margin. Initiate cryptographic inventory and PQC migration immediately.`;
  } else if (marginYears <= 2) {
    verdict = "HNDL_TIGHT_MARGIN";
    recommendation = `X + Y (${sumXY} yr) < Z (${Z} yr) with only ${marginYears} year(s) of margin. Begin hybrid PQC rollout now to absorb engineering delays.`;
  } else {
    verdict = "HNDL_WINDOW_OPEN";
    recommendation = `X + Y (${sumXY} yr) < Z (${Z} yr): ${marginYears} year(s) of planning slack before HNDL breach threshold. Complete CBOM discovery and schedule PQC migration before NIST IR 8547 (2030/2035) and CNSA 2.0 (2030/2033) deadlines.`;
  }

  return {
    citation: "M. Mosca, IEEE Security & Privacy 16(5), 38-41 (2018)",
    formula: regime === "accelerated_2026" && shorVulnerable ? "X + Y > Z_eff = min(Z, Z_ai)" : "X + Y > Z",
    threatModel: regime,
    shelfLifeYears: X,
    migrationYears: Y,
    crqcHorizonYears: Z,
    effectiveHorizonYears,
    xPlusY: sumXY,
    marginYears,
    effectiveMarginYears,
    inequalityTriggered: inequalityHolds,
    effectiveInequalityTriggered: effectiveTriggered,
    isBoundary,
    shorVulnerable,
    roleNote: role === "signature"
      ? "Digital signatures are primarily exposed to online forgery when Y > Z (or earlier if long-term non-repudiation is required), rather than passive HNDL confidentiality decryption."
      : "Confidentiality / key-establishment traffic is directly exposed to passive Harvest-Now-Decrypt-Later (HNDL) collection whenever X + Y > Z.",
    verdict,
    recommendation,
  };
}

export function buildResearchContext2026(mode, threatModel) {
  return {
    asOf: "2026-12",
    threatModel,
    classicalAiAdvisory:
      mode === "grover"
        ? "Dec 2026 ONCD/NSA/CISA advisories concern classical public-key mathematics (notably ECC/factoring) and do NOT degrade symmetric ciphers (AES/SM4) or cryptographic hashes (SHA-2/3/SM3)."
        : "In Dec 2026, U.S. ONCD/NSA/CISA and major infrastructure operators disclosed that frontier AI models identified non-public mathematical weaknesses in classical public-key cryptography (notably ECC/factoring). No public key-recovery exploit or factored RSA-2048 modulus exists today, but operators accelerated PQC migration deadlines to H1 2027.",
    crqcHardwareBoundary:
      "The physical qubit counts and runtimes above reflect peer-reviewed fault-tolerant CRQC resource estimates (Gidney 2025, Google Quantum AI 2026, Jaques 2020) and remain distinct from classical/AI algorithmic shortcuts.",
    structuredLatticeContext:
      "Late-Nov 2026 AI-assisted quantum quasi-polynomial algorithms for structured lattices (Ring/Module-LWE, NTRU) have theoretical 'galactic' complexity (>2^1000 quantum operations on real parameters) and require unbuilt large-scale fault-tolerant quantum computers. NIST FIPS 203 (ML-KEM) and FIPS 204 (ML-DSA) remain practically secure; retaining multi-family PQC crypto-agility (HQC, SLH-DSA, LMS/XMSS, FrodoKEM) is recommended.",
  };
}

// ============================================================
// Unified Estimator & Input Parser
// ============================================================

function parseOptionalInput(text, baseParams) {
  const merged = {
    target: baseParams?.target || "RSA-2048",
    customBitSize: baseParams?.customBitSize != null ? Number(baseParams.customBitSize) : 0,
    physicalErrorRate: baseParams?.physicalErrorRate != null ? Number(baseParams.physicalErrorRate) : 1e-3,
    cycleTimeUs: baseParams?.cycleTimeUs != null ? Number(baseParams.cycleTimeUs) : 1.0,
    maxDepth: baseParams?.maxDepth != null ? String(baseParams.maxDepth) : "64",
    shelfLifeYears: baseParams?.shelfLifeYears != null ? Number(baseParams.shelfLifeYears) : 10,
    migrationYears: baseParams?.migrationYears != null ? Number(baseParams.migrationYears) : 5,
    crqcHorizonYears: baseParams?.crqcHorizonYears != null ? Number(baseParams.crqcHorizonYears) : 10,
    threatModel: baseParams?.threatModel != null ? String(baseParams.threatModel) : "crqc_baseline",
  };

  const trimmed = String(text == null ? "" : text).trim();
  if (!trimmed) return merged;

  // JSON override object
  if (trimmed.startsWith("{")) {
    let obj;
    try {
      obj = JSON.parse(trimmed);
    } catch (err) {
      throw new Error(`Invalid JSON parameter override: ${err.message}`);
    }
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      throw new Error("JSON input must be an object with estimation parameters");
    }
    const allowed = new Set([
      "target", "customBitSize", "physicalErrorRate", "errorRate",
      "cycleTimeUs", "maxDepth", "shelfLifeYears", "migrationYears", "crqcHorizonYears",
      "threatModel", "X", "Y", "Z",
    ]);
    for (const k of Object.keys(obj)) {
      if (!allowed.has(k)) throw new Error(`Unknown JSON override field '${k}'`);
    }
    if (obj.target != null) merged.target = String(obj.target);
    if (obj.customBitSize != null) merged.customBitSize = Number(obj.customBitSize);
    if (obj.physicalErrorRate != null) merged.physicalErrorRate = Number(obj.physicalErrorRate);
    else if (obj.errorRate != null) merged.physicalErrorRate = Number(obj.errorRate);
    if (obj.cycleTimeUs != null) merged.cycleTimeUs = Number(obj.cycleTimeUs);
    if (obj.maxDepth != null) merged.maxDepth = String(obj.maxDepth);
    if (obj.shelfLifeYears != null) merged.shelfLifeYears = Number(obj.shelfLifeYears);
    else if (obj.X != null) merged.shelfLifeYears = Number(obj.X);
    if (obj.migrationYears != null) merged.migrationYears = Number(obj.migrationYears);
    else if (obj.Y != null) merged.migrationYears = Number(obj.Y);
    if (obj.crqcHorizonYears != null) merged.crqcHorizonYears = Number(obj.crqcHorizonYears);
    else if (obj.Z != null) merged.crqcHorizonYears = Number(obj.Z);
    if (obj.threatModel != null) merged.threatModel = String(obj.threatModel);
    return merged;
  }

  // Shorthand target string (case-insensitive match against QUANTUM_TARGETS or ALL_COMPARE)
  const lower = trimmed.toLowerCase();
  if (lower === "all" || lower === "all_compare" || lower === "compare") {
    merged.target = "ALL_COMPARE";
    return merged;
  }
  for (const key of Object.keys(QUANTUM_TARGETS)) {
    if (key.toLowerCase() === lower) {
      merged.target = key;
      return merged;
    }
  }
  throw new Error(`Unrecognized input '${trimmed}'. Leave blank to use form parameters, pass a target name (e.g. RSA-2048, P-256, SM2, AES-128, SHA-256, ALL_COMPARE), or pass a JSON parameter object.`);
}

export function estimateQuantumResources(options = {}) {
  const targetId = String(options.target || "RSA-2048");
  const p = assertFiniteInRange(
    options.physicalErrorRate != null ? options.physicalErrorRate : 1e-3,
    QUANTUM_EST_LIMITS.minErrorRate,
    QUANTUM_EST_LIMITS.maxErrorRate,
    "physicalErrorRate"
  );
  const tc = assertFiniteInRange(
    options.cycleTimeUs != null ? options.cycleTimeUs : 1.0,
    QUANTUM_EST_LIMITS.minCycleTimeUs,
    QUANTUM_EST_LIMITS.maxCycleTimeUs,
    "cycleTimeUs"
  );
  const customBitSize = options.customBitSize != null ? Number(options.customBitSize) : 0;
  if (!Number.isFinite(customBitSize) || !Number.isInteger(customBitSize) || customBitSize < 0) {
    throw new Error(`customBitSize must be a non-negative integer (0 = standard size; got ${options.customBitSize})`);
  }
  const maxDepth = String(options.maxDepth != null ? options.maxDepth : "64").toLowerCase();
  if (!["40", "64", "96", "unbounded"].includes(maxDepth)) {
    throw new Error(`Unsupported maxDepth '${maxDepth}' (expected 40 | 64 | 96 | unbounded)`);
  }
  const threatModel = String(options.threatModel != null ? options.threatModel : "crqc_baseline").toLowerCase();
  if (!["crqc_baseline", "accelerated_2026"].includes(threatModel)) {
    throw new Error(`Unsupported threatModel '${threatModel}' (expected crqc_baseline | accelerated_2026)`);
  }

  if (targetId === "ALL_COMPARE") {
    const benchmarks = {
      rsa2048: estimateRsaDhResources({ bits: 2048, isDh: false, physicalErrorRate: p, cycleTimeUs: tc }),
      rsa4096: estimateRsaDhResources({ bits: 4096, isDh: false, physicalErrorRate: p, cycleTimeUs: tc }),
      p256: estimateEccResources({ curve: "P-256", bits: 256, curveFactor: 1.0, physicalErrorRate: p, cycleTimeUs: tc }),
      sm2: estimateEccResources({ curve: "SM2", bits: 256, curveFactor: 1.0, physicalErrorRate: p, cycleTimeUs: tc }),
      p384: estimateEccResources({ curve: "P-384", bits: 384, curveFactor: 1.0, physicalErrorRate: p, cycleTimeUs: tc }),
      aes128: estimateGroverResources({ primitive: "AES-128", maxDepth }),
      aes256: estimateGroverResources({ primitive: "AES-256", maxDepth }),
      sm4: estimateGroverResources({ primitive: "SM4-128", maxDepth }),
      sha256: estimateGroverResources({ primitive: "SHA-256", maxDepth }),
    };
    const mosca = evaluateMoscaHndl({
      shelfLifeYears: options.shelfLifeYears ?? 10,
      migrationYears: options.migrationYears ?? 5,
      crqcHorizonYears: options.crqcHorizonYears ?? 10,
      shorVulnerable: true,
      role: "key-exchange-or-sig",
      threatModel,
      targetKind: "ecc",
    });
    return {
      schemaVersion: 1,
      mode: "ALL_COMPARE",
      threatModel,
      hardware: { physicalErrorRate: p, cycleTimeUs: tc, maxDepth: maxDepth === "unbounded" ? "unbounded" : `2^${maxDepth}` },
      benchmarks,
      mosca,
      researchContext2026: buildResearchContext2026("ALL_COMPARE", threatModel),
    };
  }

  const spec = QUANTUM_TARGETS[targetId];
  if (!spec) {
    throw new Error(`Unsupported target '${targetId}'`);
  }

  let estimate;
  if (spec.kind === "rsa") {
    const bits = customBitSize > 0 ? customBitSize : spec.bits;
    estimate = estimateRsaDhResources({ bits, isDh: spec.isDh, physicalErrorRate: p, cycleTimeUs: tc });
  } else if (spec.kind === "ecc") {
    const bits = customBitSize > 0 ? customBitSize : spec.bits;
    estimate = estimateEccResources({
      curve: customBitSize > 0 ? `Custom-ECC-${bits}` : spec.id,
      bits,
      curveFactor: customBitSize > 0 ? 1.0 : spec.curveFactor,
      physicalErrorRate: p,
      cycleTimeUs: tc,
    });
  } else {
    if (customBitSize > 0) {
      throw new Error(`customBitSize (${customBitSize}) is only supported for RSA/DH/ECC targets, not fixed-key symmetric/hash target ${spec.id}`);
    }
    estimate = estimateGroverResources({ primitive: spec.id, maxDepth });
  }

  const mosca = evaluateMoscaHndl({
    shelfLifeYears: options.shelfLifeYears ?? 10,
    migrationYears: options.migrationYears ?? 5,
    crqcHorizonYears: options.crqcHorizonYears ?? 10,
    shorVulnerable: spec.kind !== "grover",
    role: spec.role,
    threatModel,
    targetKind: spec.kind,
  });

  return {
    schemaVersion: 1,
    mode: spec.kind,
    threatModel,
    target: spec.id,
    label: spec.label,
    classicalBits: spec.classicalBits,
    hardware: { physicalErrorRate: p, cycleTimeUs: tc, maxDepth: maxDepth === "unbounded" ? "unbounded" : `2^${maxDepth}` },
    estimate,
    mosca,
    researchContext2026: buildResearchContext2026(spec.kind, threatModel),
  };
}

// ============================================================
// Markdown Formatter
// ============================================================

export function formatQuantumEstimateMarkdown(res) {
  const lines = [];
  lines.push("# Quantum Cryptanalysis Resource & HNDL Risk Estimate");
  lines.push("");
  lines.push(`- **Hardware Assumptions**: physical gate error rate \`p = ${res.hardware.physicalErrorRate}\`, surface-code cycle time \`t_c = ${res.hardware.cycleTimeUs} us\`, Grover \`MAXDEPTH = ${res.hardware.maxDepth}\``);
  lines.push("");

  if (res.mode === "ALL_COMPARE") {
    const b = res.benchmarks;
    lines.push("## Cross-Primitive Quantum Attack Cost Summary");
    lines.push("");
    lines.push("| Primitive | Literature Model | Logical Qubits | Physical Qubits / Total Width | Runtime / DW-Cost |");
    lines.push("| --- | --- | ---: | ---: | --- |");
    lines.push(`| RSA-2048 | Gidney & Ekerå 2021 | ${b.rsa2048.models.gidneyEkera2021.logicalQubits.toLocaleString("en-US")} | ${b.rsa2048.models.gidneyEkera2021.physicalQubitsHuman} (d=${b.rsa2048.models.gidneyEkera2021.codeDistance}) | ${b.rsa2048.models.gidneyEkera2021.runtimeHuman} |`);
    lines.push(`| RSA-2048 | Gidney 2025 (arXiv:2505.15917) | ${b.rsa2048.models.gidney2025.logicalQubits.toLocaleString("en-US")} | ${b.rsa2048.models.gidney2025.physicalQubitsHuman} (d=${b.rsa2048.models.gidney2025.hotCodeDistance}/${b.rsa2048.models.gidney2025.coldCodeDistance}) | ${b.rsa2048.models.gidney2025.runtimeHuman} |`);
    lines.push(`| RSA-4096 | Gidney 2025 (arXiv:2505.15917) | ${b.rsa4096.models.gidney2025.logicalQubits.toLocaleString("en-US")} | ${b.rsa4096.models.gidney2025.physicalQubitsHuman} | ${b.rsa4096.models.gidney2025.runtimeHuman} |`);
    lines.push(`| NIST P-256 | Häner et al. 2020 | ${b.p256.models.haner2020.logicalQubits.toLocaleString("en-US")} | ${b.p256.models.haner2020.physicalQubitsHuman} (d=${b.p256.models.haner2020.codeDistance}) | ${b.p256.models.haner2020.runtimeHuman} |`);
    lines.push(`| NIST P-256 | Google Quantum AI 2026 | ${b.p256.models.google2026.logicalQubits.toLocaleString("en-US")} | ${b.p256.models.google2026.physicalQubitsHuman} (d=${b.p256.models.google2026.hotCodeDistance}/${b.p256.models.google2026.coldCodeDistance}) | ${b.p256.models.google2026.runtimeHuman} |`);
    lines.push(`| SM2 (256-bit) | Google Quantum AI 2026 | ${b.sm2.models.google2026.logicalQubits.toLocaleString("en-US")} | ${b.sm2.models.google2026.physicalQubitsHuman} | ${b.sm2.models.google2026.runtimeHuman} |`);
    lines.push(`| NIST P-384 | Google Quantum AI 2026 | ${b.p384.models.google2026.logicalQubits.toLocaleString("en-US")} | ${b.p384.models.google2026.physicalQubitsHuman} | ${b.p384.models.google2026.runtimeHuman} |`);
    lines.push(`| AES-128 | Jaques et al. 2020 (MAXDEPTH=${b.aes128.selectedMaxDepth}) | ${b.aes128.models.jaques2020.widthPerInstance}/inst | ${b.aes128.models.jaques2020.totalLogicalQubitsExpr} logical (${b.aes128.models.jaques2020.parallelInstancesExpr} inst) | DW = ${b.aes128.models.jaques2020.dwCostExpr} |`);
    lines.push(`| AES-256 | Jaques et al. 2020 (MAXDEPTH=${b.aes256.selectedMaxDepth}) | ${b.aes256.models.jaques2020.widthPerInstance}/inst | ${b.aes256.models.jaques2020.totalLogicalQubitsExpr} logical (${b.aes256.models.jaques2020.parallelInstancesExpr} inst) | DW = ${b.aes256.models.jaques2020.dwCostExpr} |`);
    lines.push(`| SM4-128 | Grover Oracle (MAXDEPTH=${b.sm4.selectedMaxDepth}) | ${b.sm4.models.jaques2020.widthPerInstance}/inst | ${b.sm4.models.jaques2020.totalLogicalQubitsExpr} logical | DW = ${b.sm4.models.jaques2020.dwCostExpr} |`);
    lines.push(`| SHA-256 | Amy et al. 2016 Preimage (MAXDEPTH=${b.sha256.selectedMaxDepth}) | ${b.sha256.models.jaques2020.widthPerInstance}/inst | ${b.sha256.models.jaques2020.totalLogicalQubitsExpr} logical | DW = ${b.sha256.models.jaques2020.dwCostExpr} |`);
    lines.push("");
  } else if (res.mode === "rsa") {
    const m21 = res.estimate.models.gidneyEkera2021;
    const m25 = res.estimate.models.gidney2025;
    lines.push(`## Target: \`${res.target}\` (${res.estimate.bits}-bit ${res.estimate.family})`);
    lines.push("");
    lines.push("| Metric | Gidney & Ekerå 2021 (*Quantum* 5, 433) | Gidney 2025 (`arXiv:2505.15917`) |");
    lines.push("| --- | ---: | ---: |");
    lines.push(`| Logical Qubits | ${m21.logicalQubits.toLocaleString("en-US")} | ${m25.logicalQubits.toLocaleString("en-US")} (${m25.hotLogicalQubits} hot + ${m25.coldLogicalQubits} cold yoked) |`);
    lines.push(`| Surface Code Distance | d = ${m21.codeDistance} | d_hot = ${m25.hotCodeDistance}, d_cold = ${m25.coldCodeDistance} |`);
    lines.push(`| Toffoli Gates | ${m21.toffoliCountSci} | ${m25.toffoliCountSci} |`);
    lines.push(`| Noisy Physical Qubits | **${m21.physicalQubits.toLocaleString("en-US")}** (${m21.physicalQubitsHuman}) | **${m25.physicalQubits.toLocaleString("en-US")}** (${m25.physicalQubitsHuman}) |`);
    lines.push(`| Expected Runtime | **${m21.runtimeHuman}** (${m21.runtimeHours} h) | **${m25.runtimeHuman}** (${m25.runtimeDays} d) |`);
    lines.push("");
    lines.push(`- **Architectural Improvement (2021 -> 2025)**: **${res.estimate.comparison.qubitReductionFactor}x** fewer physical qubits via approximate residue arithmetic (RNS), yoked surface codes, and magic state cultivation.`);
    lines.push("");
  } else if (res.mode === "ecc") {
    const r17 = res.estimate.models.roetteler2017;
    const h20 = res.estimate.models.haner2020;
    const g26 = res.estimate.models.google2026;
    lines.push(`## Target: \`${res.estimate.curve}\` (${res.estimate.bits}-bit Elliptic Curve Discrete Logarithm)`);
    lines.push("");
    lines.push("| Metric | Roetteler et al. 2017 | Häner et al. 2020 (2D Surface Code) | Google Quantum AI 2026 |");
    lines.push("| --- | ---: | ---: | ---: |");
    lines.push(`| Logical Qubits | ${r17.logicalQubits.toLocaleString("en-US")} | ${h20.logicalQubits.toLocaleString("en-US")} | **${g26.logicalQubits.toLocaleString("en-US")}** |`);
    lines.push(`| Code Distance | Logical circuit only | d = ${h20.codeDistance} | d_hot = ${g26.hotCodeDistance}, d_cold = ${g26.coldCodeDistance} |`);
    lines.push(`| Toffoli Gates | ${r17.toffoliCountSci} | ${h20.toffoliCountSci} | ${g26.toffoliCountSci} |`);
    lines.push(`| Noisy Physical Qubits | — | ${h20.physicalQubits.toLocaleString("en-US")} (${h20.physicalQubitsHuman}) | **${g26.physicalQubits.toLocaleString("en-US")}** (${g26.physicalQubitsHuman}) |`);
    lines.push(`| Expected Runtime | — | ${h20.runtimeHuman} | **${g26.runtimeHuman}** (${g26.runtimeMinutes} min) |`);
    lines.push("");
    lines.push(`- **Qubit Reduction (Häner 2020 -> Google 2026)**: **${res.estimate.comparison.qubitReductionFactorVsHaner}x** fewer physical qubits.`);
    lines.push("");
  } else if (res.mode === "grover") {
    const j = res.estimate.models.jaques2020;
    const m = res.estimate.nistMaxDepthMatrix;
    lines.push(`## Target: \`${res.estimate.primitive}\` (${res.estimate.keyOrDigestBits}-bit ${res.estimate.family} — Grover Search)`);
    lines.push("");
    lines.push(`- **Selected NIST \`MAXDEPTH\`**: \`${j.maxDepthLabel}\` | **Feasibility**: **\`${res.estimate.feasibilityVerdict}\`**`);
    lines.push(`- **Primary Model**: ${j.citation}`);
    lines.push("");
    lines.push("| Metric | Value (Selected MAXDEPTH) |");
    lines.push("| --- | ---: |");
    lines.push(`| Unbounded Grover Iterations | 2^${j.log2UnboundedIterations} |`);
    lines.push(`| Parallel Quantum Instances (S) | **${j.parallelInstancesExpr}** |`);
    lines.push(`| Logical Width per Instance | ${j.widthPerInstance.toLocaleString("en-US")} qubits |`);
    lines.push(`| Total Logical Qubits (S * W) | **${j.totalLogicalQubitsExpr}** |`);
    lines.push(`| Effective T-Depth | **${j.tDepthExpr}** |`);
    lines.push(`| Effective Full Gate Depth | ${j.fullDepthExpr} |`);
    lines.push(`| Total DW-Cost (Depth * Width) | **${j.dwCostExpr}** |`);
    lines.push(`| Total Gate Cost (G-Cost) | **${j.gCostExpr}** |`);
    lines.push(`| Total T-Gate Cost | ${j.tCostExpr} |`);
    lines.push("");
    lines.push("### NIST `MAXDEPTH` Sensitivity Matrix");
    lines.push("");
    lines.push("| MAXDEPTH Regime | Parallel Instances (S) | Effective T-Depth | Total DW-Cost | Total G-Cost |");
    lines.push("| --- | ---: | ---: | ---: | ---: |");
    for (const row of [m.maxDepth40, m.maxDepth64, m.maxDepth96, m.unbounded]) {
      lines.push(`| \`${row.maxDepthLabel}\` | ${row.parallelInstancesExpr} | ${row.tDepthExpr} | **${row.dwCostExpr}** | ${row.gCostExpr} |`);
    }
    if (res.estimate.models.grassl2016) {
      const g = res.estimate.models.grassl2016;
      lines.push("");
      lines.push(`- **Grassl et al. 2016 Baseline (${g.maxDepthLabel})**: width/inst = ${g.widthPerInstance}, S = ${g.parallelInstancesExpr}, T-depth = ${g.tDepthExpr}, DW-cost = **${g.dwCostExpr}**, G-cost = ${g.gCostExpr}.`);
    }
    lines.push("");
  }

  // Mosca Inequality Section
  const mo = res.mosca;
  lines.push("## Mosca's Inequality — Harvest-Now-Decrypt-Later (HNDL) Risk");
  lines.push("");
  lines.push(`- **Threat Model**: \`${mo.threatModel || "crqc_baseline"}\` (\`${mo.formula}\`)`);
  lines.push(`- **Parameters**: Shelf-life \`X = ${mo.shelfLifeYears} yr\`, Migration time \`Y = ${mo.migrationYears} yr\`, CRQC horizon \`Z = ${mo.crqcHorizonYears} yr\`${mo.threatModel === "accelerated_2026" && mo.shorVulnerable ? `, AI-compressed planning horizon \`Z_eff = ${mo.effectiveHorizonYears} yr\`` : ""}`);
  lines.push(`- **Check**: \`X + Y = ${mo.xPlusY} yr\` vs \`Z = ${mo.crqcHorizonYears} yr\` (Margin \`Z - (X + Y) = ${mo.marginYears} yr\`, Inequality \`X + Y > Z\`: **\`${mo.inequalityTriggered}\`**${mo.threatModel === "accelerated_2026" && mo.shorVulnerable ? `; Accelerated Margin \`Z_eff - (X + Y) = ${mo.effectiveMarginYears} yr\`` : ""})`);
  lines.push(`- **HNDL Verdict**: **\`${mo.verdict}\`**`);
  lines.push(`- **Assessment**: ${mo.recommendation}`);
  lines.push(`- **Role Nuance**: ${mo.roleNote}`);

  if (res.researchContext2026) {
    const rc = res.researchContext2026;
    lines.push("");
    lines.push("## 2026-12 Cryptanalysis Threat Context (Classical AI vs. CRQC vs. PQC)");
    lines.push("");
    lines.push(`- **Dec 2026 Classical / AI-Assisted Cryptanalysis Advisory**: ${rc.classicalAiAdvisory}`);
    lines.push(`- **Fault-Tolerant CRQC Hardware Boundary**: ${rc.crqcHardwareBoundary}`);
    lines.push(`- **Nov 2026 Structured-Lattice Quantum Theory Context**: ${rc.structuredLatticeContext}`);
  }

  return lines.join("\n");
}

export function quantumResourceEstRun(text, p = {}) {
  const outFmt = String(p?.outputFormat || "markdown").toLowerCase();
  if (!["markdown", "json"].includes(outFmt)) {
    throw new Error(`Unsupported outputFormat '${outFmt}' (expected markdown | json)`);
  }
  const merged = parseOptionalInput(text, p);
  const result = estimateQuantumResources(merged);
  const md = formatQuantumEstimateMarkdown(result);
  result.markdownReport = md;

  return {
    status: "ok",
    text: outFmt === "json" ? JSON.stringify(result, null, 2) : md,
    json: result,
  };
}

// ============================================================
// Operation Registration
// ============================================================

const TARGET_OPTIONS = [
  { value: "RSA-1024", label: "RSA-1024（大数分解）", labelKey: "op.quantumResourceEst.target.rsa1024" },
  { value: "RSA-2048", label: "RSA-2048（Gidney-Ekerå 2021 / Gidney 2025 基准）", labelKey: "op.quantumResourceEst.target.rsa2048" },
  { value: "RSA-3072", label: "RSA-3072（大数分解）", labelKey: "op.quantumResourceEst.target.rsa3072" },
  { value: "RSA-4096", label: "RSA-4096（大数分解）", labelKey: "op.quantumResourceEst.target.rsa4096" },
  { value: "DH-2048", label: "DH-2048（有限域离散对数）", labelKey: "op.quantumResourceEst.target.dh2048" },
  { value: "DH-3072", label: "DH-3072（有限域离散对数）", labelKey: "op.quantumResourceEst.target.dh3072" },
  { value: "P-256", label: "NIST P-256（Roetteler/Häner / Google 2026 基准）", labelKey: "op.quantumResourceEst.target.p256" },
  { value: "secp256k1", label: "secp256k1（比特币/以太坊曲线 ECDLP）", labelKey: "op.quantumResourceEst.target.secp256k1" },
  { value: "SM2", label: "SM2 / sm2p256v1（国密 256 位曲线 ECDLP）", labelKey: "op.quantumResourceEst.target.sm2" },
  { value: "Curve25519", label: "Curve25519 / X25519 / Ed25519（ECDLP）", labelKey: "op.quantumResourceEst.target.curve25519" },
  { value: "P-384", label: "NIST P-384（384 位曲线 ECDLP）", labelKey: "op.quantumResourceEst.target.p384" },
  { value: "P-521", label: "NIST P-521（521 位曲线 ECDLP）", labelKey: "op.quantumResourceEst.target.p521" },
  { value: "AES-128", label: "AES-128（Grover + NIST MAXDEPTH）", labelKey: "op.quantumResourceEst.target.aes128" },
  { value: "AES-192", label: "AES-192（Grover + NIST MAXDEPTH）", labelKey: "op.quantumResourceEst.target.aes192" },
  { value: "AES-256", label: "AES-256（Grover + NIST MAXDEPTH）", labelKey: "op.quantumResourceEst.target.aes256" },
  { value: "SM4-128", label: "SM4-128（国密分组密码 Grover）", labelKey: "op.quantumResourceEst.target.sm4128" },
  { value: "SHA-256", label: "SHA-256（Grover 原像搜索）", labelKey: "op.quantumResourceEst.target.sha256" },
  { value: "SHA-384", label: "SHA-384（Grover 原像搜索）", labelKey: "op.quantumResourceEst.target.sha384" },
  { value: "SM3", label: "SM3（国密杂凑 Grover 原像搜索）", labelKey: "op.quantumResourceEst.target.sm3" },
  { value: "ALL_COMPARE", label: "全原语横向总览（RSA / ECC / 对称 / 杂凑对比表）", labelKey: "op.quantumResourceEst.target.allCompare" },
];

register({
  id: "quantumResourceEst",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "calculate" },
  tags: ["domain:post-quantum", "domain:cryptography", "domain:quantum", "purpose:cryptanalysis", "purpose:calculation", "math:quantum"],
  cat: "postQuantum",
  name: "量子密码破译资源与 HNDL 风险估算器",
  desc: "可溯源文献级量子破译资源与 Mosca HNDL 计算器：支持 RSA/DH（Gidney & Ekerå 2021 + Gidney 2025 <1M 物理量子比特）、ECC（Roetteler 2017 / Häner 2020 + Google Quantum AI 2026 <500K 物理比特/分钟级）、AES/SM4/SHA/SM3（Grassl 2016 / Jaques 2020 NIST MAXDEPTH DW 代价）、Mosca 不等式 X + Y > Z 与 2026-12 AI 密码分析加速窗口对照",
  params: [
    {
      key: "target",
      label: "目标密码原语",
      labelKey: "op.quantumResourceEst.param.target",
      type: "select",
      default: "RSA-2048",
      options: TARGET_OPTIONS,
    },
    {
      key: "customBitSize",
      label: "自定义位长（0=使用默认位长；RSA/DH 512–16384，ECC 160–1024）",
      labelKey: "op.quantumResourceEst.param.customBitSize",
      type: "number",
      default: 0,
    },
    {
      key: "physicalErrorRate",
      label: "物理门错误率 p（1e-6 – 5e-3，默认 0.001）",
      labelKey: "op.quantumResourceEst.param.physicalErrorRate",
      type: "number",
      default: 0.001,
    },
    {
      key: "cycleTimeUs",
      label: "表面码周期时间 t_c（微秒 us，超导默认 1）",
      labelKey: "op.quantumResourceEst.param.cycleTimeUs",
      type: "number",
      default: 1,
    },
    {
      key: "maxDepth",
      label: "Grover 串行深度上限（NIST MAXDEPTH）",
      labelKey: "op.quantumResourceEst.param.maxDepth",
      type: "select",
      default: "64",
      options: [
        { value: "40", label: "2^40（约 1 年浅深度预算）", labelKey: "op.quantumResourceEst.maxDepth.40" },
        { value: "64", label: "2^64（约 10 年中等深度预算，默认）", labelKey: "op.quantumResourceEst.maxDepth.64" },
        { value: "96", label: "2^96（约 1000 年极深预算）", labelKey: "op.quantumResourceEst.maxDepth.96" },
        { value: "unbounded", label: "无深度上限（纯渐近 Grover）", labelKey: "op.quantumResourceEst.maxDepth.unbounded" },
      ],
    },
    {
      key: "shelfLifeYears",
      label: "Mosca X：数据保密寿命（年，0–100）",
      labelKey: "op.quantumResourceEst.param.shelfLifeYears",
      type: "number",
      default: 10,
    },
    {
      key: "migrationYears",
      label: "Mosca Y：PQC 迁移周期（年，0–50）",
      labelKey: "op.quantumResourceEst.param.migrationYears",
      type: "number",
      default: 5,
    },
    {
      key: "crqcHorizonYears",
      label: "Mosca Z：CRQC 出现预估年限（年，1–100）",
      labelKey: "op.quantumResourceEst.param.crqcHorizonYears",
      type: "number",
      default: 10,
    },
    {
      key: "threatModel",
      label: "威胁窗口模型（CRQC 基准 vs 2026-12 AI 压缩预警）",
      labelKey: "op.quantumResourceEst.param.threatModel",
      type: "select",
      default: "crqc_baseline",
      options: [
        { value: "crqc_baseline", label: "标准 CRQC 文献基准（Mosca X + Y > Z）", labelKey: "op.quantumResourceEst.threatModel.crqcBaseline" },
        { value: "accelerated_2026", label: "2026-12 AI 加速压缩预警（ONCD/NSA/CISA + 2027 H1 对照）", labelKey: "op.quantumResourceEst.threatModel.accelerated2026" },
      ],
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.quantumResourceEst.param.outputFormat",
      type: "select",
      default: "markdown",
      options: [
        { value: "markdown", label: "结构化 Markdown 估算报告", labelKey: "op.quantumResourceEst.outputFormat.markdown" },
        { value: "json", label: "可机读结构化 JSON", labelKey: "op.quantumResourceEst.outputFormat.json" },
      ],
    },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "report", source: "json", path: ["markdownReport"], format: "text", label: "Markdown 估算报告", labelKey: "op.quantumResourceEst.port.report" },
      { key: "estimate", source: "json", format: "json", label: "完整量子资源估算 JSON", labelKey: "op.quantumResourceEst.port.estimate" },
      { key: "mosca", source: "json", path: ["mosca"], format: "json", label: "Mosca HNDL 风险判定 JSON", labelKey: "op.quantumResourceEst.port.mosca" },
      { key: "status", source: "status", format: "text", label: "执行状态", labelKey: "op.quantumResourceEst.port.status" },
    ],
  },
  run: quantumResourceEstRun,
});
