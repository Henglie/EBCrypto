/*
 * edu-quantum-resource.en.js — English edu shard for quantumResourceEst.
 * Contract: pure data export default object, zero imports, zero side effects; aka >= 15; all examples runnable.
 */
export default {
  quantumResourceEst: {
    what: "Literature-traceable quantum cryptanalysis resource and HNDL risk calculator: models Shor factoring/DLP (Gidney & Ekerå 2021 + Gidney 2025 <1M physical qubits), Shor ECDLP (Roetteler 2017 / Häner 2020 + Google Quantum AI 2026 <500K physical qubits in minutes), Grover symmetric/hash search under NIST MAXDEPTH (Grassl 2016 / Jaques 2020), Mosca's inequality X + Y > Z, and the Dec 2026 AI-compressed migration horizon.",
    principle:
      "Realistic cryptanalytic risk planning separates **fault-tolerant CRQC hardware thresholds**, **classical/AI-assisted cryptanalysis horizon compression**, and **asymptotic post-quantum lattice theory**:\n\n" +
      "- **Planar Surface-Code QEC**: Below threshold $p < p_{\\mathrm{th}} = 10^{-2}$, the logical error rate per patch-cycle scales as $\\epsilon_{\\mathrm{cycle}}(p, d) \\approx \\frac{0.1}{d}\\left(\\frac{p}{10^{-2}}\\right)^{(d+1)/2}$, with roughly $2d^2$ physical qubits per standard logical patch.\n" +
      "- **RSA / DH (Shor's Algorithm)**: **Gidney & Ekerå 2021** (*Quantum* 5, 433) benchmarked `RSA-2048` at **~20M noisy physical qubits / ~8 hours** ($p=10^{-3}, t_c=1\\,\\mu\\mathrm{s}$, $d=27$). **Gidney 2025** (`arXiv:2505.15917`) combined approximate residue arithmetic (RNS), hot/cold **yoked surface codes**, and **magic state cultivation** to cut `RSA-2048` to **<1M (~898K) noisy physical qubits in <1 week (~5 days)**.\n" +
      "- **ECC / SM2 (Shor ECDLP)**: **Roetteler et al. 2017** requires $9n + 2\\lceil\\log_2 n\\rceil + 10$ logical qubits and **Häner et al. 2020** trims 256-bit curves to 2,124 logical qubits. **Google Quantum AI 2026** compresses 256-bit ECDLP (`P-256`, `secp256k1`, `SM2`, `Curve25519`) to **$\\le 1{,}200$ logical qubits and <500K noisy physical qubits in minutes** at superconducting cycle speed.\n" +
      "- **Symmetric / Hash (Grover under NIST `MAXDEPTH`)**: Under a hard serial depth cap $M \\in \\{2^{40}, 2^{64}, 2^{96}\\}$, Grover parallelization across $S = \\lceil (D_{\\mathrm{serial}}/M)^2 \\rceil$ instances incurs a quadratic overhead in parallel width and total $DW$-cost ($\\mathrm{DW} = D_{\\mathrm{eff}} \\cdot S \\cdot W_{\\mathrm{inst}}$), keeping `AES-256` and `SHA-384` practically infeasible.\n" +
      "- **Mosca's Inequality & Dec 2026 Accelerated Horizon**: Under the baseline model ($X$ shelf-life, $Y$ migration time, $Z$ CRQC horizon), $X + Y > Z$ signals HNDL exposure. Following the Dec 2026 U.S. ONCD/NSA/CISA joint advisory on non-public frontier AI-assisted cryptanalysis weaknesses in classical public-key math (notably ECC/factoring—no public exploit exists today, but operators pulled PQC targets to **H1 2027**), enabling `threatModel = accelerated_2026` evaluates the compressed planning horizon $Z_{\\mathrm{eff}} = \\min(Z, Z_{\\mathrm{ai}})$ ($2\\,\\text{yr}$ for ECC, $3\\,\\text{yr}$ for RSA/DH) while distinguishing it from late-Nov 2026 'galactic' ($>2^{1000}$) theoretical structured-lattice quantum bounds that leave NIST FIPS 203/204 practically secure.",
    formulas: [
      {
        tex: "\\epsilon_{\\mathrm{cycle}}(p, d) \\approx \\frac{0.1}{d}\\left(\\frac{p}{10^{-2}}\\right)^{(d+1)/2}, \\qquad Q_{\\mathrm{phys}} \\approx Q_{\\mathrm{patches}} \\cdot 2d^2",
        caption: "Planar surface-code logical error per cycle and physical qubit overhead (Fowler 2012 / Gidney-Ekerå 2021)",
      },
      {
        tex: "S = \\max\\!\\left(1,\\; \\left(\\frac{R_{\\mathrm{full}} \\cdot D_{\\mathrm{oracle}}}{M}\\right)^2\\right), \\qquad \\mathrm{DW} = D_{\\mathrm{eff}} \\cdot S \\cdot W_{\\mathrm{inst}}",
        caption: "Parallel Grover instances S and total DW-cost under NIST MAXDEPTH M (Jaques et al. 2020)",
      },
      {
        tex: "X + Y > Z \\implies \\text{HNDL Exposed}, \\qquad Z_{\\mathrm{eff}} = \\min(Z, Z_{\\mathrm{ai}}), \\qquad \\Delta = Z - (X + Y)",
        caption: "Mosca inequality with optional Dec 2026 AI-compressed planning horizon Z_eff",
      },
    ],
    usage:
      "Leave the input box empty to run directly from the parameter form, or supply a shorthand target name (`RSA-2048`, `P-256`, `SM2`, `AES-128`, `ALL_COMPARE`) or a JSON override object (e.g., `{\"target\":\"RSA-2048\",\"X\":15,\"Y\":4,\"Z\":12}`):\n" +
      "- `target`: choose an RSA/DH modulus, ECC/SM2 curve, symmetric cipher/hash, or `ALL_COMPARE` for a unified cross-primitive matrix;\n" +
      "- `customBitSize`: set `0` for the target's standard bit length, or supply a custom RSA/DH modulus (`512`–`16384`) or ECC curve size (`160`–`1024`);\n" +
      "- `physicalErrorRate` / `cycleTimeUs`: physical gate error rate $p \\in [10^{-6}, 5\\times 10^{-3}]$ and surface-code cycle duration $t_c$ (default `1` us superconducting; e.g. `100` us trapped-ion);\n" +
      "- `maxDepth`: NIST `MAXDEPTH` cap (`40` for $2^{40}$, `64` for $2^{64}$, `96` for $2^{96}$, or `unbounded`);\n" +
      "- `shelfLifeYears` ($X$), `migrationYears` ($Y$), `crqcHorizonYears` ($Z$): Mosca HNDL risk inputs;\n" +
      "- `threatModel`: `crqc_baseline` (default literature CRQC Mosca baseline) or `accelerated_2026` (adds the Dec 2026 ONCD/NSA/CISA compressed planning horizon $Z_{\\mathrm{eff}} = \\min(Z, Z_{\\mathrm{ai}})$).",
    examples: [
      {
        in: "",
        param: "target=RSA-2048, physicalErrorRate=0.001, cycleTimeUs=1, X=10, Y=5, Z=10",
        out: "898.7K",
        desc: "RSA-2048 benchmark: Gidney & Ekerå 2021 (~20M / 8h) vs Gidney 2025 (~898K / <1 week) and Mosca HNDL verdict",
        run: {
          dir: "run",
          params: {
            target: "RSA-2048",
            customBitSize: 0,
            physicalErrorRate: 0.001,
            cycleTimeUs: 1,
            maxDepth: "64",
            shelfLifeYears: 10,
            migrationYears: 5,
            crqcHorizonYears: 10,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
      {
        in: "P-256",
        param: "target=P-256, physicalErrorRate=0.001, cycleTimeUs=1",
        out: "Google Quantum AI 2026",
        desc: "NIST P-256 ECDLP comparison: Roetteler 2017 / Häner 2020 vs Google Quantum AI 2026 (<500K qubits, minutes)",
        run: {
          dir: "run",
          params: {
            target: "P-256",
            customBitSize: 0,
            physicalErrorRate: 0.001,
            cycleTimeUs: 1,
            maxDepth: "64",
            shelfLifeYears: 10,
            migrationYears: 5,
            crqcHorizonYears: 10,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
      {
        in: "AES-128",
        param: "target=AES-128, maxDepth=64",
        out: "2^97.92",
        desc: "AES-128 Grover search under NIST MAXDEPTH = 2^64 (Jaques et al. 2020 parallel instances and DW-cost)",
        run: {
          dir: "run",
          params: {
            target: "AES-128",
            customBitSize: 0,
            physicalErrorRate: 0.001,
            cycleTimeUs: 1,
            maxDepth: "64",
            shelfLifeYears: 10,
            migrationYears: 5,
            crqcHorizonYears: 10,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
      {
        in: "{\"target\":\"SM2\",\"X\":3,\"Y\":2,\"Z\":12}",
        param: "JSON override: SM2 with X=3, Y=2, Z=12",
        out: "HNDL_WINDOW_OPEN",
        desc: "JSON override estimating SM2 Google 2026 ECDLP resources and evaluating a positive Mosca margin (X+Y < Z)",
        run: {
          dir: "run",
          params: {
            target: "RSA-2048",
            customBitSize: 0,
            physicalErrorRate: 0.001,
            cycleTimeUs: 1,
            maxDepth: "64",
            shelfLifeYears: 10,
            migrationYears: 5,
            crqcHorizonYears: 10,
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
      {
        in: "{\"target\":\"P-256\",\"X\":3,\"Y\":2,\"Z\":12,\"threatModel\":\"accelerated_2026\"}",
        param: "JSON override: P-256 with X=3, Y=2, Z=12 under accelerated_2026",
        out: "ACCELERATED_2027_MIGRATION_REQUIRED",
        desc: "Compare the Dec 2026 AI-compressed horizon (Z_eff = 2 yr for ECC) against a standard Z = 12 yr CRQC estimate",
        run: {
          dir: "run",
          params: {
            target: "P-256",
            customBitSize: 0,
            physicalErrorRate: 0.001,
            cycleTimeUs: 1,
            maxDepth: "64",
            shelfLifeYears: 3,
            migrationYears: 2,
            crqcHorizonYears: 12,
            threatModel: "accelerated_2026",
            outputFormat: "markdown",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Comparing `RSA-2048` (~898K physical qubits, ~5 days) against `P-256` / `SM2` (~461K physical qubits, ~18 minutes) highlights that 256-bit elliptic curves fall to smaller fault-tolerant machines than RSA-2048.",
      "Separate three distinct late-2026 developments: Dec 2026 AI-assisted classical/ECC advisories (compressing migration timelines without a public exploit), fault-tolerant CRQC hardware thresholds (modeled in the tables above), and Nov 2026 theoretical 'galactic' ($>2^{1000}$) structured-lattice quantum results that do not practically break NIST FIPS 203/204.",
      "The physical error rate $p$ must remain strictly below the surface-code threshold $p_{\\mathrm{th}} = 10^{-2}$ (capped here at $5\\times 10^{-3}$); improving $p$ from $10^{-3}$ to $10^{-4}$ nearly halves required code distance.",
      "Digital signatures used purely for online authentication are primarily threatened when $Y > Z$ rather than via passive HNDL ciphertext recording, unless long-term non-repudiation is required.",
      "Under NIST `MAXDEPTH`, Grover parallelization carries a steep quadratic penalty—symmetric ciphers and hashes are unaffected by classical public-key AI advisories, though `AES-256` and `SHA-384`/`SHA-512` remain recommended for CNSA 2.0.",
    ],
    aka: [
      "Quantum Resource Estimator",
      "Shor Resource Calculator",
      "Grover Cost Estimator",
      "Gidney 2025 RSA-2048",
      "Gidney Ekera 2021",
      "Google Quantum AI 2026",
      "Roetteler Haner ECDLP",
      "Jaques 2020 AES Grover",
      "Grassl 2016 AES",
      "NIST MAXDEPTH",
      "Mosca Inequality",
      "HNDL Risk Calculator",
      "Harvest Now Decrypt Later",
      "CRQC Horizon Estimator",
      "Quantum Cryptanalysis Cost",
      "Surface Code Qubit Calculator",
      "DW-Cost Calculator",
      "Post-Quantum Threat Model",
    ],
  },
};
