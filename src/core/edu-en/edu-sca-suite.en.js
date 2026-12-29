/*
 * edu-sca-suite.en.js — English edu card shard for Pure-JS Offline Side-Channel Analysis Suite
 * (scaCpa / scaDpa / scaTvla / scaTimingTest).
 * Pure data shard: zero dependencies, no side effects.
 */

const SAMPLE_TIMING_LEAK =
  "fixed_A: 1198, 1201, 1195, 1204, 1199, 1202, 1197, 1203, 1200, 1196, 1205, 1198\n" +
  "random_B: 1228, 1232, 1226, 1235, 1229, 1231, 1227, 1234, 1230, 1225, 1233, 1229";

const SAMPLE_TVLA_LEAK = JSON.stringify({
  fixed: [
    [50.1, 56.2, 49.8, 50.0],
    [49.9, 55.8, 50.2, 49.9],
    [50.0, 56.5, 49.9, 50.1],
    [50.2, 56.0, 50.1, 49.8],
    [49.8, 55.9, 50.0, 50.2],
    [50.1, 56.3, 49.7, 50.0],
  ],
  random: [
    [50.0, 50.1, 49.9, 50.1],
    [50.1, 49.8, 50.0, 49.8],
    [49.8, 50.2, 50.1, 50.0],
    [50.2, 49.9, 49.8, 50.2],
    [49.9, 50.0, 50.2, 49.9],
    [50.0, 50.1, 49.9, 50.1],
  ],
});

export default {
  scaCpa: {
    what:
      "Correlation Power Analysis (CPA, Brier et al., CHES 2004) is a foundational offline side-channel analysis technique. By modeling CMOS dynamic power consumption via Hamming Weight (HW) or Hamming Distance (HD) of cryptographic S-box intermediates and computing Pearson correlation across all 256 byte hypotheses and time samples, it recovers AES-128 (FIPS 197) and SM4 (GB/T 32907-2016) key bytes while reporting Top-5 candidates, POI sample indices, and SNR.",
    principle:
      "CMOS switching power correlates linearly with the number of set bits or bit transitions on internal buses and registers:\n\n" +
      "- **Targeted S-box intermediates**:\n" +
      "  - **AES-128 Round-1 SubBytes**: $v_{i,k} = \\mathrm{Sbox}_{\\text{AES}}(p_{i,b} \\oplus k)$ for byte $b \\in [0, 15]$;\n" +
      "  - **SM4 Round-1 $\\tau$ S-box (GB/T 32907-2016)**: splitting the 128-bit plaintext into four big-endian 32-bit words $(X_0, X_1, X_2, X_3)$ yields $a_{i,b} = x_{1,b} \\oplus x_{2,b} \\oplus x_{3,b} \\oplus rk_{0,b}$ ($b \\in [0, 3]$) and $v_{i,k} = \\mathrm{Sbox}_{\\text{SM4}}(a_{i,b})$. In `sm4_full` mode, sequentially recovering $rk_0, rk_1, rk_2, rk_3$ and applying exact inverse key expansion reconstructs the full 16-byte master key $MK$.\n" +
      "- **Leakage models**: `hw` evaluates $H = \\mathrm{HW}(v)$; `hd` evaluates in-place register overwrite $H = \\mathrm{HW}(v \\oplus u)$; `hd_pt` evaluates distance against plaintext or prior word byte ($\\mathrm{HW}(v \\oplus p_b)$ for AES, $\\mathrm{HW}(v \\oplus x_{0,b})$ for SM4).\n" +
      "- **Numerically stable correlation**: Each sample column is centered and normalized using Welford's single-pass algorithm before computing Pearson $r_{k,t}$, preventing catastrophic cancellation under large DC offsets, and Mangard's $\\mathrm{SNR}(t^*)$ is computed at every recovered Point of Interest (POI).",
    usage:
      "- **Offline trace parsing (`inputMode=parse`)**: Supply up to `20,000` traces, `4,096` samples/trace, and `4,000,000` total floats in any of three formats:\n" +
      "  - **CSV**: `<32-hex-pt>,s0,s1,...,s_{M-1}` per line (optional header `plaintext,t0,...`);\n" +
      "  - **JSON**: `{\"plaintexts\":[\"...\"],\"traces\":[[...],...]}` or `[{\"pt\":\"...\",\"trace\":[...]}]`;\n" +
      "  - **Compact Hex-Float**: `<32-hex-pt>:<IEEE-754 f32le hex>` per line (8 hex chars per sample; optional `f32be:` prefix).\n" +
      "- **Deterministic synthetic mode (`inputMode=synthetic`)**: Reproducibly generates noisy AES-128 or SM4 traces from integer `synthSeed` and noise $\\sigma$ (`synthNoise`) and immediately runs full CPA recovery (leave input empty for standard FIPS 197 / GB/T 32907 keys, or enter a 32-hex custom test key).",
    examples: [
      {
        in: "",
        param: "cipher=aes128; model=hw; inputMode=synthetic; synthTraces=120; synthNoise=1.2; synthSeed=20260401",
        out: "Recovered AES-128 Key:           2b7e151628aed2a6abf7158809cf4f3c",
        desc: "Recovers all 16/16 AES-128 key bytes (FIPS 197 Appendix B) from 120 noisy synthetic traces ($\\sigma=1.2$)",
        run: {
          dir: "run",
          params: {
            cipher: "aes128",
            model: "hw",
            inputMode: "synthetic",
            polarity: "abs",
            targetByte: -1,
            synthTraces: 120,
            synthNoise: 1.2,
            synthSeed: 20260401,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "cipher=sm4; model=hw; inputMode=synthetic; synthTraces=120; synthNoise=1.2; synthSeed=20260401",
        out: "Recovered SM4 Round-Key 0 (rk0): f12186f9",
        desc: "Recovers all 4/4 bytes of SM4 round key $rk_0 = \\text{0xf12186f9}$ (GB/T 32907-2016 Appendix A.1)",
        run: {
          dir: "run",
          params: {
            cipher: "sm4",
            model: "hw",
            inputMode: "synthetic",
            polarity: "abs",
            targetByte: -1,
            synthTraces: 120,
            synthNoise: 1.2,
            synthSeed: 20260401,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "r_{k,t} = \\frac{\\sum_{i=1}^{N} (H_{i,k} - \\bar{H}_k)(T_{i,t} - \\bar{T}_t)}{\\sqrt{\\sum_{i=1}^{N} (H_{i,k} - \\bar{H}_k)^2 \\cdot \\sum_{i=1}^{N} (T_{i,t} - \\bar{T}_t)^2}}",
        caption: "Sample Pearson correlation between hypothetical leakage $H_{i,k}$ and trace sample $T_{i,t}$ (Brier et al. CHES 2004)",
      },
      {
        tex: "\\mathrm{SNR}(t) = \\frac{\\mathrm{Var}_l\\!\\left(\\mathbb{E}[T_t \\mid L = l]\\right)}{\\mathbb{E}_l\\!\\left(\\mathrm{Var}[T_t \\mid L = l]\\right)}, \\quad z = \\frac{1}{2}\\ln\\!\\left(\\frac{1+|r|}{1-|r|}\\right)\\sqrt{N-3}",
        caption: "Mangard (2007) side-channel Signal-to-Noise Ratio and Fisher-$z$ significance statistic",
      },
      {
        tex: "v_{\\text{SM4}} = \\mathrm{Sbox}_{\\text{SM4}}\\!\\left(x_{1,b} \\oplus x_{2,b} \\oplus x_{3,b} \\oplus rk_{0,b}\\right), \\quad b \\in \\{0,1,2,3\\}",
        caption: "SM4 first-round $\\tau$ S-box intermediate for round-key byte $rk_{0,b}$ (GB/T 32907-2016 §7.2)",
      },
    ],
    tips: [
      "Inverted shunt/EM probes produce negative correlation peaks; default `polarity=abs` detects both signs while reporting the signed $r$ value.",
      "Countermeasures: first- and higher-order Boolean masking (e.g. DOM/TI), operation shuffling, dual-rail precharge logic, and random clock jitter reduce or eliminate first-order CPA leakage.",
      "All calculations run 100% offline in pure JS with strict memory/CPU caps; crop oscilloscope captures to the target round window before importing.",
    ],
    aka: [
      "CPA", "Correlation Power Analysis", "Brier CHES 2004", "Hamming Weight CPA",
      "Hamming Distance CPA", "AES CPA", "SM4 CPA", "Pearson Side-Channel",
      "Power Analysis Attack", "S-box Correlation", "POI SNR Analysis",
      "Offline Power Trace Analyzer", "Hardware Side-Channel CPA", "Key Byte Recovery CPA",
    ],
  },

  scaDpa: {
    what:
      "Differential Power Analysis (DPA, Kocher et al., CRYPTO 1999) is the pioneering statistical power-analysis method. It partitions power traces into two subsets according to a key-dependent selection function on an S-box intermediate and computes the per-sample Difference of Means (DoM) to uncover AES-128 and SM4 key bytes.",
    principle:
      "For each byte hypothesis $k \\in [0, 255]$, an S-box output $v_{i,k}$ is evaluated and mapped into subsets $S_{1,k}$ and $S_{0,k}$:\n\n" +
      "- **Single-bit DPA (Kocher 1999)**: `lsb` targets bit $0$, `msb` targets bit $7$, and `bit` targets any chosen bit $j \\in [0, 7]$. Under the true key byte, a sharp DoM peak $\\Delta_k(t^*)$ emerges at the S-box processing instant; wrong guesses yield random partitions whose means cancel toward zero.\n" +
      "- **Multi-bit DPA (Messerges 2002 / Bevan-Knudsen 2002)**: `multibit_hw` partitions extreme Hamming weights ($\\mathrm{HW}(v) \\ge 5$ vs $\\mathrm{HW}(v) \\le 3$, discarding neutral $\\mathrm{HW}=4$) to boost peak height; `multibit_sum` sums all 8 single-bit DoM curves coherently, achieving roughly $\\sqrt{8} \\approx 2.83\\times$ SNR gain under HW leakage.\n" +
      "- **DC-offset immunity**: Global Welford sample means are subtracted prior to partitioning (algebraically invariant for $\\mu_1 - \\mu_0$), preventing floating-point cancellation on high-offset oscilloscope traces.",
    usage:
      "- Accepts the same **CSV / JSON / Compact Hex-Float** trace formats as `scaCpa`, plus `inputMode=synthetic` for deterministic noisy-trace demonstrations.\n" +
      "- Choose `cipher` (`aes128`, `sm4`, or `sm4_full`) and `selection` (`lsb`, `msb`, `bit`, `multibit_hw`, or `multibit_sum`); set `targetBit` ($0 \\dots 7$) when using `bit`.\n" +
      "- Reports the recovered key hex, per-byte peak DoM, POI sample index, partition sizes $(n_1, n_0)$, and Top-5 hypotheses.",
    examples: [
      {
        in: "",
        param: "cipher=aes128; selection=lsb; inputMode=synthetic; synthTraces=800; synthNoise=1.0; synthSeed=20260402",
        out: "Recovered AES-128 Key:           2b7e151628aed2a6abf7158809cf4f3c",
        desc: "Classic Kocher single-bit LSB DPA recovering all 16/16 AES-128 key bytes from 800 noisy synthetic traces",
        run: {
          dir: "run",
          params: {
            cipher: "aes128",
            selection: "lsb",
            targetBit: 0,
            inputMode: "synthetic",
            targetByte: -1,
            synthTraces: 800,
            synthNoise: 1.0,
            synthSeed: 20260402,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "cipher=sm4; selection=multibit_hw; inputMode=synthetic; synthTraces=200; synthNoise=1.0; synthSeed=20260402",
        out: "Recovered SM4 Round-Key 0 (rk0): f12186f9",
        desc: "Messerges multi-bit HW threshold DPA recovering all 4/4 bytes of SM4 round key $rk_0$",
        run: {
          dir: "run",
          params: {
            cipher: "sm4",
            selection: "multibit_hw",
            targetBit: 0,
            inputMode: "synthetic",
            targetByte: -1,
            synthTraces: 200,
            synthNoise: 1.0,
            synthSeed: 20260402,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "\\Delta_k(t) = \\frac{1}{|S_{1,k}|}\\sum_{i \\in S_{1,k}} T_{i,t} - \\frac{1}{|S_{0,k}|}\\sum_{i \\in S_{0,k}} T_{i,t}",
        caption: "Kocher et al. (CRYPTO 1999) Difference-of-Means (DoM) differential trace",
      },
      {
        tex: "\\Delta_k^{\\text{multi}}(t) = \\sum_{j=0}^{7} \\left(\\mu_{1,k}^{(j)}(t) - \\mu_{0,k}^{(j)}(t)\\right)",
        caption: "Bevan & Knudsen (2002) summed all-bit multi-bit DPA statistic",
      },
    ],
    tips: [
      "Single-bit DPA exploits only 1 bit per byte and typically requires $4\\text{--}8\\times$ more traces than CPA; under higher noise, switch to `multibit_hw`, `multibit_sum`, or `scaCpa`.",
      "Ghost peaks caused by partial bit correlation can be ruled out by cross-checking recovered candidates across multiple `targetBit` indices.",
      "Defensive engineering: mask S-box inputs and outputs with fresh random shares and prevent register transitions between secret-dependent shares to neutralize first-order DoM peaks.",
    ],
    aka: [
      "DPA", "Differential Power Analysis", "Kocher CRYPTO 1999", "Difference of Means",
      "DoM Power Analysis", "Single-Bit DPA", "Multi-Bit DPA", "Messerges DPA",
      "AES DPA", "SM4 DPA", "Selection Function Attack", "Side-Channel DoM",
      "Hardware Power Differential", "LSB MSB DPA",
    ],
  },

  scaTvla: {
    what:
      "Test Vector Leakage Assessment (TVLA, Goodwill et al., NIST 2011; ISO/IEC 17825) is the standard defensive conformance methodology for detecting statistical side-channel leakage without guessing keys. It runs a per-sample Welch's $t$-test between Fixed and Random trace sets and flags every sample exceeding $|t| > 4.5$.",
    principle:
      "Non-specific fixed-vs-random TVLA tests the null hypothesis $H_0: \\mu_F(t) = \\mu_R(t)$ across every time sample:\n\n" +
      "- **1st-order TVLA (`order=1`)**: Computes group means and unbiased variances $s_F^2(t), s_R^2(t)$ via Welford's numerically stable single-pass algorithm, then evaluates Welch's unequal-variance $t$-statistic, Welch-Satterthwaite degrees of freedom $\\nu(t)$, and exact two-sided $p$-values via the regularized incomplete beta function.\n" +
      "- **2nd-order central-moment TVLA (`order=2`, Schneider & Moradi CHES 2015)**: Transforms each sample into $(T_{i,t} - \\mu_{g,t})^2$ prior to Welch's $t$-test, exposing variance/second-moment leakage even when first-order Boolean masking hides mean differences.\n" +
      "- **NIST 4.5 threshold**: For large $\\nu$, $|t| > 4.5$ corresponds to two-sided $p \\approx 6.8 \\times 10^{-6}$ ($> 99.999\\%$ confidence) of statistically significant leakage.",
    usage:
      "- **Offline parsing (`inputMode=parse`)**: Accepts four offline formats:\n" +
      "  - **JSON**: `{\"fixed\":[[...]], \"random\":[[...]]}` or `{\"labels\":[0,1,...], \"traces\":[[...]]}`;\n" +
      "  - **Labeled CSV**: `fixed,s0,s1,...` / `random,s0,s1,...` (also accepts `0`/`1`/`F`/`R`);\n" +
      "  - **Compact Hex-Float**: `F:<f32le_hex>` and `R:<f32le_hex>` per line;\n" +
      "  - **Split text**: fixed traces, a separator line `---`, then random traces.\n" +
      "- **Deterministic controls**: Use `synthetic_leaky` and `synthetic_clean` to verify leakage detection ($|t| > 4.5$) versus clean null-hypothesis control ($|t| \\le 4.5$).",
    examples: [
      {
        in: SAMPLE_TVLA_LEAK,
        param: "inputMode=parse; order=1; threshold=4.5",
        out: "Verdict: FAIL_LEAKAGE_DETECTED",
        desc: "Offline JSON Fixed-vs-Random dataset: sample #1 exhibits a strong mean shift and is flagged at $|t| > 4.5$",
        run: {
          dir: "run",
          params: {
            inputMode: "parse",
            order: "1",
            threshold: 4.5,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "inputMode=synthetic_clean; order=1; threshold=4.5; synthTraces=200; synthSeed=20260403",
        out: "Verdict: PASS_NO_SIGNIFICANT_LEAKAGE",
        desc: "Clean non-leaky control (200 traces per group): all 32 samples remain within $|t| \\le 4.5$",
        run: {
          dir: "run",
          params: {
            inputMode: "synthetic_clean",
            order: "1",
            threshold: 4.5,
            synthTraces: 200,
            synthSeed: 20260403,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "t(j) = \\frac{\\mu_{F,j} - \\mu_{R,j}}{\\sqrt{\\dfrac{s_{F,j}^2}{n_F} + \\dfrac{s_{R,j}^2}{n_R}}}",
        caption: "Per-sample Welch's $t$-statistic (Goodwill et al. NIST 2011; $|t| > 4.5$ threshold)",
      },
      {
        tex: "\\nu(j) = \\frac{\\left(\\dfrac{s_{F,j}^2}{n_F} + \\dfrac{s_{R,j}^2}{n_R}\\right)^2}{\\dfrac{(s_{F,j}^2/n_F)^2}{n_F - 1} + \\dfrac{(s_{R,j}^2/n_R)^2}{n_R - 1}}, \\quad p = I_{\\frac{\\nu}{\\nu + t^2}}\\!\\left(\\frac{\\nu}{2},\\, \\frac{1}{2}\\right)",
        caption: "Welch-Satterthwaite degrees of freedom $\\nu$ and exact two-sided Student-$t$ $p$-value",
      },
    ],
    tips: [
      "Passing TVLA on a small trace count does not certify side-channel security; conversely, failing TVLA proves detectable statistical leakage but does not automatically quantify key-recovery exploitability.",
      "To control false positives across long traces (multiple testing), confirm any $|t| > 4.5$ POI on a second independently captured trace set at the exact same sample index.",
      "Switch `order=2` to evaluate masked implementations where first-order means match but second-order variances leak secret shares.",
    ],
    aka: [
      "TVLA", "Test Vector Leakage Assessment", "Welch t-test SCA", "NIST 2011 TVLA",
      "ISO 17825", "Fixed vs Random Test", "Non-Specific TVLA", "4.5 Sigma Leakage",
      "Welford Welch t-test", "Second-Order TVLA", "Side-Channel Conformance",
      "Goodwill Leakage Test", "Hardware Leakage Evaluation", "T-Test POI Detector",
    ],
  },

  scaTimingTest: {
    what:
      "The Timing Side-Channel Statistical Analyzer audits cryptographic implementations for constant-time violations offline. Combining the statistical methodology behind `dudect` (DATE 2017), KyberSlash, Marvin, and EUCLEAK, it runs Welch's $t$-test, tie-corrected non-parametric Mann-Whitney $U$, and percentile comparisons (p10/p50/p90/p95/p99) on nanosecond or CPU-cycle timing arrays.",
    principle:
      "Real execution-time distributions are heavily right-skewed by OS interrupts, cache evictions, and turbo frequency shifts. Running three complementary tests prevents both missed tail leaks and outlier-induced false alarms:\n\n" +
      "- **Welch's two-sample $t$-test**: Uses Welford's stable variance, Welch-Satterthwaite $\\nu$, and exact incomplete-beta $p$-values; optional `cropPercent` applies `dudect`-style pooled upper-tail cropping to discard extreme preemption spikes.\n" +
      "- **Non-parametric Mann-Whitney $U$ test**: Runs in $O(N \\log N)$ with exact midranks and cubic tie-variance correction, outputting $U$, standardized $z$-score, two-sided $p$-value, and rank-biserial effect size $r_{\\text{rb}} \\in [-1, 1]$ without requiring Gaussian timing distributions.\n" +
      "- **Percentile profile (p10 / p50 / p90 / p95 / p99)**: Linear-interpolated quantiles (Hyndman-Fan Type 7) highlight differences concentrated in specific tails, such as rare carry/division branches or error-handling timing discrepancies.",
    usage:
      "- **Offline parsing (`inputMode=parse`)**: Accepts 2 to 16 timing groups (up to `100,000` samples/group) in any of four formats:\n" +
      "  - **Named lines**: `groupA: 1200, 1205, ...` and `groupB: 1230, 1228, ...`;\n" +
      "  - **JSON**: `{\"groupA\":[...], \"groupB\":[...]}`, `{\"groups\":{...}}`, or `[[...],[...]]`;\n" +
      "  - **`---`-delimited sections**: numeric values separated by whitespace, commas, or newlines;\n" +
      "  - **Labeled CSV**: `group,time_ns` rows with optional header.\n" +
      "- **Deterministic controls**: Switch to `synthetic_leaky` (15 ns branch shift) or `synthetic_clean` (constant-time identical distributions) for instant reproducible verification.",
    examples: [
      {
        in: SAMPLE_TIMING_LEAK,
        param: "inputMode=parse; threshold=4.5; unit=ns",
        out: "Verdict: FAIL_TIMING_LEAK_DETECTED",
        desc: "Offline nanosecond arrays (~30 ns shift): both Welch's $t$-test and Mann-Whitney $U$ decisively detect timing leakage",
        run: {
          dir: "run",
          params: {
            inputMode: "parse",
            threshold: 4.5,
            cropPercent: 0,
            unit: "ns",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "inputMode=synthetic_clean; threshold=4.5; unit=ns; synthSamples=300; synthSeed=20260404",
        out: "Verdict: PASS_NO_SIGNIFICANT_TIMING_LEAK",
        desc: "Constant-time synthetic control (300 samples/group): both Welch $|t|$ and Mann-Whitney $|z|$ stay well below threshold",
        run: {
          dir: "run",
          params: {
            inputMode: "synthetic_clean",
            threshold: 4.5,
            cropPercent: 0,
            unit: "ns",
            synthSamples: 300,
            synthSeed: 20260404,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "U_1 = R_1 - \\frac{n_1(n_1 + 1)}{2}, \\quad U = \\min(U_1,\\, n_1 n_2 - U_1)",
        caption: "Mann-Whitney $U$ non-parametric rank-sum statistic ($R_1$: rank sum of group A)",
      },
      {
        tex: "\\sigma_U^2 = \\frac{n_1 n_2}{12}\\!\\left[(N + 1) - \\frac{\\sum_r (t_r^3 - t_r)}{N(N - 1)}\\right], \\quad z = \\frac{U_1 - n_1 n_2 / 2}{\\sigma_U}",
        caption: "Tie-corrected Mann-Whitney $U$ variance ($t_r$: tie-group lengths) and normal approximation $z$-score",
      },
      {
        tex: "r_{\\text{rb}} = \\frac{2 U_1}{n_1 n_2} - 1 \\in [-1,\\, 1]",
        caption: "Rank-biserial effect size (Cliff's $\\delta$) measuring practical stochastic separation",
      },
    ],
    tips: [
      "Constant-time remediation: eliminate secret-dependent branches and table lookups, replace variable-cycle division instructions with constant-time Barrett/Montgomery reductions (KyberSlash), use bitmask conditional moves (`cmov`), and unify padding/error paths (Marvin).",
      "Always interleave group A and group B measurements randomly during collection; measuring all A then all B lets thermal throttling masquerade as a timing leak.",
      "When OS scheduler noise creates sparse extreme spikes, compare uncropped results (`cropPercent=0`) alongside `dudect`-style upper-tail cropping (`cropPercent=5`).",
    ],
    aka: [
      "Timing Side-Channel", "Constant-Time Test", "dudect", "Mann-Whitney U",
      "Welch t-test Timing", "KyberSlash Analysis", "Marvin Timing Audit",
      "EUCLEAK Statistical Test", "Nanosecond Timing Diff", "CPU Cycle Leakage",
      "Percentile Timing Comparison", "Non-Parametric Timing Test",
      "Rank-Sum Side-Channel", "Timing Leak Detector",
    ],
  },
};
