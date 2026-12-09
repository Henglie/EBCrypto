// Edu content shard (en): Exact BigInt BKZ-β lattice reduction and 256-bit HNP biased-nonce lattice attack. Pure data, no import, no side effects.
export default {
  bkzReduce: {
    what: "BKZ-$\\beta$ exact `BigInt` lattice basis reduction (Block Korkine–Zolotarev): maintains an exact `BigInt` basis and Gram matrix with adaptive multi-precision $L^2$ `LLL` preprocessing plus Schnorr–Euchner projected-block SVP enumeration ($\\beta \\in [2, 24]$), overcoming plain `LLL` approximation limits on high-dimensional 256-bit lattices.",
    principle:
      "Plain `LLL` checks the Lovász condition only on adjacent 2D projections, yielding a practical root Hermite factor around $\\delta_0 \\approx 1.0219$ that often misses short target vectors in $45\\text{–}80$-dimensional 256-bit cryptanalytic lattices. `BKZ`-$\\beta$ (Schnorr–Euchner 1994) strengthens local optimality across sliding $\\beta$-dimensional projected blocks:\n\n" +
      "- **Adaptive multi-precision $L^2$ preprocessing**: the basis $B$ and Gram matrix $G = B B^T$ remain exact `BigInt` values throughout. Floating-point GSO applies uniform bit-scaling to prevent `Infinity` overflow above 512 bits, and automatically escalates to fixed-point `BigInt` Cholesky GSO whenever cancellation threatens precision — eliminating `Number.MAX_SAFE_INTEGER` ($2^{53}-1$) truncation errors.\n" +
      "- **Schnorr–Euchner projected-block SVP enumeration**: on each window $[j, \\min(j+\\beta-1, d-1)]$, an iterative zig-zag enumerator searches over Gram–Schmidt coefficients $\\mu_{i,t}$ and orthogonal squared norms $B_t = \\|b_t^*\\|^2$ for a shorter nonzero integer combination satisfying $\\|\\pi_j(\\sum v_t b_{j+t})\\|^2 < 0.99\\,B_j$. Blocks with $\\beta \\le 20$ run exact unpruned enumeration by default; $\\beta \\in [21, 24]$ uses gentle concave pruning (Gama–Nguyen–Regev 2010) with a top-level floor that preserves leading unit coordinates.\n" +
      "- **Exact unimodular Euclidean insertion**: the discovered vector coefficients are divided by their $\\gcd$ to obtain a primitive integer vector and completed into $GL_L(\\mathbb{Z})$ via elementary row operations directly on block $[j, k]$, preserving $\\det(L)$ identically without introducing linearly dependent rows, followed by local `LLL` cleanup.\n" +
      "- **Deterministic hard budgets**: `maxTours`, `maxNodes`, and `timeoutMs` are enforced strictly, returning the valid reduced basis so far plus structured budget metadata without hanging.",
    usage:
      "- **Input format**: whitespace/comma-separated integers per row (decimal or `0x` hex, newline or semicolon delimited), or a 2D array `[[...], [...]]`.\n" +
      "- **Parameters**: `beta` (`2..24`, default `12`; `2` runs pure `LLL`), `delta` (`0.99` or `0.75`), `pruning` (`auto` / `none` / `gentle`), `progressive` (optional step-up warmup `10 → 14 → 18 → β`), and hard limits `maxTours`, `maxNodes`, `timeoutMs`.\n" +
      "- **Output**: reduced basis, shortest nonzero vector $b_0$, before/after $\\log_2(\\|b_0\\|)$ and root Hermite factor $\\delta_0$, plus machine-readable JSON ports.",
    examples: [
      {
        in: "1 1 1\n-1 0 2\n3 5 6",
        param: "beta=3, delta=0.99",
        out: "Shortest nonzero basis vector b_0 = [0, 1, 0]",
        desc: "Classic 3×3 integer lattice where BKZ-3 recovers the exact global shortest vector (‖b_0‖=1)",
      },
      {
        in: "1000000007 0 0\n0 1000000007 0\n123456789 987654321 1",
        param: "beta=3, delta=0.99",
        out: "Reduced basis, root Hermite factor δ_0, and structured budget JSON",
        desc: "3D modular congruence lattice; scales seamlessly to 50+ dimensional 256-bit bases",
      },
    ],
    formulas: [
      {
        tex: "\\left\\|\\pi_j\\!\\left(\\sum_{t=j}^{k} v_t\\, b_t\\right)\\right\\|^2 = \\sum_{t=j}^{k} \\left(v_t + \\sum_{i=t+1}^{k} v_i\\, \\mu_{i,t}\\right)^2 \\|b_t^*\\|^2",
        caption: "Projected squared-norm objective for Schnorr–Euchner enumeration on block [j, k]",
      },
      {
        tex: "\\delta_0 = \\left(\\frac{\\|b_0\\|}{\\det(L)^{1/r}}\\right)^{1/r}, \\qquad \\log_2 \\det(L) = \\frac{1}{2}\\sum_{i=0}^{r-1} \\log_2 \\|b_i^*\\|^2",
        caption: "Basis quality metric: root Hermite factor δ_0 (lower is stronger)",
      },
    ],
    tips: [
      "Start with `beta=2` (`LLL`) or `beta=10` for dimensions under 20; raise `beta` to `14..22` for tight 45–75 dimensional cryptanalytic lattices.",
      "If `budgetHit` is `true`, the returned matrix is still an exact unimodularly reduced basis; increase `maxNodes` or `timeoutMs` for deeper reduction.",
      "Rank-deficient or zero-row inputs are handled via MLLL elimination: zero rows are retired to the end and true lattice `rank` is reported explicitly.",
    ],
    aka: [
      "bkz",
      "bkz reduce",
      "bkz-beta",
      "block korkine zolotarev",
      "schnorr euchner",
      "svp enumeration",
      "pruned enumeration",
      "exact bigint lll",
      "l2 lll",
      "root hermite factor",
      "lattice basis reduction",
      "shortest vector problem",
      "bkz归约",
      "bkz格基归约",
      "剪枝枚举",
      "高精度格归约",
    ],
  },

  hnpLattice256: {
    what: "256-bit Hidden Number Problem (HNP) biased-nonce lattice attack: recovers the full 256-bit private key $d$ for `ECDSA`, `DSA`, and `SM2` signatures when ephemeral nonces $k_i$ leak `MSB` (high bits), `LSB` (low bits), or an arbitrary contiguous bit window, using recentered Kannan embedding with `LLL` and `BKZ`-$\\beta$.",
    principle:
      "Elliptic-curve signature schemes require uniformly random per-signature nonces $k_i$. Leaking as few as $4\\text{–}8$ bits per nonce across $40\\text{–}75$ signatures (e.g., via timing side channels, truncated RNGs, or biased generation) enables complete key recovery:\n\n" +
      "- **Unified modular congruence**:\n" +
      "  - `ECDSA` / `DSA` (FIPS 186-5): $s_i k_i \\equiv z_i + r_i d \\pmod n$ yields $k_i \\equiv (s_i^{-1} r_i) d + (s_i^{-1} z_i) \\pmod n$.\n" +
      "  - `SM2` (GB/T 32918.2-2016 §6.1): $s_i(1 + d) \\equiv k_i - r_i d \\pmod n$ rearranges directly to $k_i \\equiv (r_i + s_i) d + s_i \\pmod n$ (no digest $e_i$ is needed to build the lattice; supplying $e_i$ enables full curve-point signature checks).\n" +
      "- **Compact and split-window lattice embeddings**:\n" +
      "  - `MSB` (top $\\ell$ bits known): subtracting the known prefix leaves $0 \\le x_i < B = 2^{L-\\ell}$; eliminating $d$ via a pivot signature yields a compact $(m+1)\\times(m+1)$ basis.\n" +
      "  - `LSB` (bottom $\\ell$ bits known): multiplying by $2^{-\\ell} \\bmod n$ maps $x_i = (k_i - \\text{known}_i)/2^\\ell < \\lceil n / 2^\\ell \\rceil$ into the same compact $(m+1)\\times(m+1)$ basis.\n" +
      "  - `window` (interior window $[w, w+\\ell)$ known): splits each nonce into $k_i^{\\mathrm{lo}} < 2^w$ and $k_i^{\\mathrm{hi}} < 2^{L-w-\\ell}$ inside an exact balanced $(2m+2)\\times(2m+2)$ Kannan lattice (edge-aligned windows automatically use the compact $(m+1)$ layout).\n" +
      "- **Recentering ($B/2$ shift) and optimal Kannan weight**: shifting $e_i = x_i - \\lfloor B/2 \\rfloor \\in [-B/2, B/2]$ halves the target norm, while setting $W_K = \\lfloor B / \\sqrt{12} \\rfloor$ maximizes the Gaussian-heuristic gap $\\mathrm{GH}(L)/\\|v\\|$ by AM-GM before running two-stage `LLL` and progressive `BKZ`-$\\beta$ with early-exit verification.\n" +
      "- **Zero-false-positive verification**: every candidate $d$ must pass exact nonce bit-bias checks on all $m$ signatures, curve-point signature verification ($x(k_i G) \\bmod n = r_i$ for `ECDSA`, $(e_i + x(k_i G)) \\bmod n = r_i$ for `SM2`), and optional public-key verification $d G = Q$.",
    usage:
      "- **Input format**: JSON array `[{\"r\":\"0x...\",\"s\":\"0x...\",\"z\":\"0x...\",\"known\":\"0x0\"}]` or one signature per line (`r s z [known]` for `ECDSA`, `r s [e] [known]` for `SM2`; decimal or `0x` hex; `#` comments ignored).\n" +
      "- **Parameters**: `curve` (`secp256k1` / `p256` / `sm2p256v1` / `custom`), `scheme` (`auto` / `ecdsa` / `sm2`), `biasMode` (`msb` / `lsb` / `window`), `knownBits` ($\\ell$), `bitOffset`, `knownValue`, optional `pubKey` for $dG=Q$ verification, plus `beta`, `maxTours`, `maxNodes`, and `timeoutMs`.\n" +
      "- **Security scope**: built for cryptography education, CTF lattice challenges, and auditing nonce uniformity in owned implementations. Production signers should use RFC 6979 deterministic nonces or constant-time unbiased CSPRNG sampling.",
    examples: [
      {
        in: "0x7f1a... 0x3b2c... 0x9e01...\n0x4a88... 0x1d9f... 0x5c30...",
        param: "curve=secp256k1, biasMode=msb, knownBits=8, beta=16",
        out: "Recovered & verified 256-bit private key d (hex/dec) + Q + curve verification report",
        desc: "secp256k1 8-bit MSB-zero biased nonces (~36–45 signatures, sub-second recovery)",
      },
      {
        in: "[{\"r\":\"0x...\",\"s\":\"0x...\",\"e\":\"0x...\"}]",
        param: "curve=sm2p256v1, scheme=sm2, biasMode=lsb, knownBits=6, beta=16",
        out: "Recovered SM2 key d verified against d·G = Q and all (e_i + x(k_i·G)) mod n = r_i",
        desc: "SM2 6-bit LSB-known biased nonces (~48–55 signatures, recovered via BKZ-16)",
      },
    ],
    formulas: [
      {
        tex: "\\text{ECDSA: } k_i \\equiv s_i^{-1} r_i\\, d + s_i^{-1} z_i \\pmod n, \\qquad \\text{SM2: } k_i \\equiv (r_i + s_i)\\, d + s_i \\pmod n",
        caption: "Unified HNP modular linear congruences for ECDSA and SM2 (GB/T 32918.2)",
      },
      {
        tex: "e_i = x_i - \\left\\lfloor \\frac{B}{2} \\right\\rfloor \\in \\left[-\\frac{B}{2}, \\frac{B}{2}\\right], \\qquad W_K = \\left\\lfloor \\frac{B}{\\sqrt{12}} \\right\\rfloor",
        caption: "Recentered error coordinates and AM-GM optimal Kannan embedding weight",
      },
      {
        tex: "\\frac{\\mathrm{GH}(L)}{\\|v_{\\text{target}}\\|} \\approx \\sqrt{\\frac{12}{2\\pi e}}\\; 2^{\\frac{m\\ell - L - 1}{m + 1}}",
        caption: "Gaussian-heuristic gap of the compact (m+1)-dimensional HNP lattice (information-theoretic bound m·ℓ > L)",
      },
    ],
    tips: [
      "Sample-count rule of thumb on 256-bit curves: `ℓ=8` needs ~36–42 signatures (`LLL` succeeds); `ℓ=6` needs ~46–52 (`BKZ-14`); `ℓ=5` needs ~58–65 (`BKZ-18`); `ℓ=4` sits near the lattice barrier and requires 75–90+ signatures with larger `beta`.",
      "Low-$s$ canonicalization ($s \\mapsto n - s$) negates $k_i \\mapsto n - k_i$, breaking one-sided MSB-zero bias unless un-normalized signing $s_i$ values are supplied.",
      "For `SM2`, omitting digest `e` still solves the lattice and filters candidates across all $m$ nonce bias constraints; providing `pubKey` or `e` adds full elliptic-curve verification.",
    ],
    aka: [
      "hnp 256",
      "hnp lattice attack",
      "hidden number problem",
      "ecdsa biased nonce",
      "biased nonce attack",
      "ecdsa lattice recovery",
      "sm2 biased nonce",
      "sm2 hnp",
      "minerva lattice",
      "kannan embedding",
      "msb nonce leak",
      "lsb nonce leak",
      "bit window nonce leak",
      "dsa biased nonce",
      "256位hnp",
      "隐藏数问题格攻击",
      "ecdsa偏置nonce",
      "sm2偏置nonce",
    ],
  },
};
