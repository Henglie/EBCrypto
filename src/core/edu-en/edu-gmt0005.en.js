export default {
  gmt0005: {
    what: 'Full GM/T 0005-2021 Randomness Testing Suite implementing all 15 normative binary-sequence statistical tests (§5.1–§5.15), Annex A profiles (A.1 / A.2 / A.3), and §6 sample-set pass-rate and $Q$-value uniformity criteria.',
    principle: 'Inputs are unpacked in explicit MSB-first bit order to an $n$-bit sequence $\\varepsilon_1\\dots\\varepsilon_n$. Normal-distribution tests (M01 Monobit, M05 Runs Total, M08 Binary Derivative, M09 Autocorrelation, M14 Maurer Universal, M15 Discrete Fourier Transform) compute $P=\\operatorname{erfc}(|V|/\\sqrt{2})$ and signed $Q=\\tfrac{1}{2}\\operatorname{erfc}(V/\\sqrt{2})$. Chi-square tests (M02 Block Frequency, M03 Poker, M04 Overlapping Subsequence, M06 Runs Distribution, M07 Longest Run, M10 Matrix Rank, M12 Approximate Entropy, M13 Linear Complexity) evaluate $\\operatorname{igamc}(df/2, V/2)$. M15 runs an exact $n$-point DFT via Bluestein Chirp-Z over all $j\\in[0, n/2-1]$ without power-of-two zero-padding distortion; M13 uses the normative mean $\\mu=\\tfrac{m}{2}+\\tfrac{9+(-1)^{m+1}}{36}-2^{-m}(\\tfrac{m}{3}+\\tfrac{2}{9})$. Section 6 evaluates sample sets on both pass rate $\\ge\\lceil s(1-\\alpha-3\\sqrt{\\alpha(1-\\alpha)/s})\\rceil$ ($\\ge 981$ at $s=1000,\\alpha=0.01$) and 10-bin $Q$-value uniformity $P_T=\\operatorname{igamc}(9/2, V/2)\\ge\\alpha_T=0.0001$.',
    usage: 'Accepts binary files, `0/1` bit strings, or hex strings. `inputFormat` defaults to `auto` (`binary`/`hex`/`raw`/`sampleSet` for multi-line sample sets). `profile` selects `auto`, `A1` (20,000 bits; explicitly marks M10/M13/M14 not applicable), `A2` (1,000,000 bits), or `A3` (100,000,000 bits). Set `method` to `all` or a single method `M01`–`M15` with optional `paramM`/`paramQ` (`m`/`k`/`d`/`L`/`Q`/`ones`/`zeros`/`forward`/`backward`). Leave `bitLength` blank for all bits or specify exact valid bits; set `outputFormat=json` for machine-readable output.',
    examples: [
      {
        in: '11001100000101010110110001001100111000000000001001001101010100010001001111010110100000001101011111001100111001101101100010110010',
        param: 'inputFormat=binary; method=M01; outputFormat=report',
        out: 'V=-1.237437, P=0.215925, Q=0.892038 (PASS)',
        desc: 'Appendix C.1 Monobit Frequency test (128 bits), verifying signed Q > 0.5 for negative V',
      },
      {
        in: '1100100100001111110110101010001000100001011010001100001000110100110001001100011001100010100010111000',
        param: 'inputFormat=binary; method=M15; outputFormat=report',
        out: 'V=0.447214, P=0.654721, Q=0.327360 (PASS)',
        desc: 'Appendix C.15 Discrete Fourier Transform test (exact 100-point DFT)',
      },
    ],
    tips: [
      'Reference: GM/T 0005-2021 Randomness Test Specification (State Cryptography Administration, superseding GM/T 0005-2012).',
      'Passing statistical tests on a single sample does not prove cryptographic unpredictability or certified RNG compliance.',
      'For A.3 (100M bits), in-memory M15 DFT enforces a 4,000,000-bit browser memory guard and reports not-applicable rather than silently distorting the transform grid.',
    ],
    aka: [
      'GM/T 0005', 'GMT0005', 'GM/T 0005-2021', 'Chinese randomness test', 'randomness test suite',
      'monobit frequency', 'block frequency', 'poker test', 'overlapping subsequence',
      'runs distribution', 'binary derivative', 'linear complexity test', 'Maurer universal',
      'DFT randomness test', '国密随机性检测', '随机性检测规范', '二元序列随机性检测',
    ],
  },
};
