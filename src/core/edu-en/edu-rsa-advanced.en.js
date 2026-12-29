// English edu shard: Advanced RSA Cryptanalysis (Boneh-Durfee solver, Partial Key Exposure, ROCA CVE-2017-15361 audit & demo factorer). Pure data module, zero external dependencies, no side effects.
export default {
  rsaBonehDurfeeSolve: {
    what: "True RSA Boneh-Durfee Solver: recovers exact prime factors $p, q$ and private exponent $d$ when $d < N^{0.292}$ via bivariate modular lattice reduction and exact Sylvester Resultant elimination, genuinely surpassing Wiener's $d < N^{0.25}$ continued-fraction bound.",
    principle:
      "Implements the complete **Boneh-Durfee (EUROCRYPT 1999)** and **Herrmann-May (PKC 2010) Unravelled Linearization** attack pipeline:\n\n" +
      "1. **Bivariate Modular Formulation**: Starting from $e d = 1 + k \\varphi(N) = 1 + k(N + 1 - p - q)$, set $s_0 = \\lfloor \\sqrt{N} \\rfloor$, $A = N + 1 - 2 s_0$, $x = k$, and $y = 2 s_0 - (p + q)$ to obtain the bivariate modular polynomial\n" +
      "   $$f(x, y) = x(A + y) + 1 \\equiv 0 \\pmod{e}$$\n" +
      "   with small root bounds $|x_0| \\le X \\approx 2 e N^{\\delta}/N$ and $|y_0| \\le Y \\approx \\sqrt{N}/2$.\n\n" +
      "2. **Unravelled Linearization Lattice & LLL**: Introducing $u = 1 + x y$ linearizes the equation to $\\bar{f}(u, x) = u + A x \\equiv 0 \\pmod{e}$. A strictly lower-triangular $(w \\times w)$ integer basis combines $x$-shifts $g_{i,k} = x^i \\bar{f}^k e^{m-k}$ ($0 \\le k \\le m,\\; 0 \\le i \\le m-k$) with helpful $y$-shifts $h_{j,k} = y^j \\bar{f}^k e^{m-k}$ (unravelling $x y = u - 1$ for $k \\ge \\lceil j \\ln Y / (\\ln e - \\ln X - \\ln Y) \\rceil$). High-precision deterministic BigFloat LLL outputs short vectors below the Howgrave-Graham threshold $e^m / \\sqrt{w}$, yielding bivariate polynomials $g_1(x, y), g_2(x, y) \\in \\mathbb{Z}[x, y]$ that vanish exactly over $\\mathbb{Z}$ at $(x_0, y_0)$.\n\n" +
      "3. **Sylvester Resultant & Root Recovery**: Computes the exact **Sylvester Resultant** $R(x) = \\mathrm{Res}_y(g_1, g_2) \\in \\mathbb{Z}[x]$ via fraction-free Bareiss determinant (automatically switching to deterministic large-prime projection with exact $\\mathbb{Z}$ verification for higher degrees), extracts $x_0 = k$ via deterministic Cantor-Zassenhaus root finding, solves $g_1(x_0, y) = 0$ for $y_0$, factors $N$ via $p + q = 2 s_0 - y_0$, and verifies both $p \\cdot q = N$ and $e d \\equiv 1 \\pmod{\\varphi(N)}$.\n\n" +
      "4. **Scope & Hard Budgets**: Targets low secret exponents $d < N^{0.292}$ (practically $d \\le N^{0.28}$ for $m \\le 6$) when $e \\approx N$. Immediately rejects impossible exponents ($e < N^{0.70} \\Rightarrow d > N^{0.30}$) and enforces strict `maxDim` and `maxMs` caps so UI execution never hangs.",
    usage:
      "Enter `n` and `e` (decimal or `0x` hex, or paste Python/JSON/PEM dumps into the main input box), plus optional `c` to decrypt and verify the plaintext automatically. Leave `m=0` for progressive $m = 3 \\to 6$ search, set `delta` (default `0.275`), and adjust `maxDim`, `maxMs`, or `outputFormat` (`report` or `json`).",
    examples: [
      {
        in: "",
        param: "n=29037295412536063951059503917073611616990476938964431285472325556052609373689, e=2116386814261177874157786040166780717392188845413592811175517625770668009329, c=913227417036268952928002917417311922147505713306680964091722568481185094016, delta=0.275",
        out: "UTF-8 = HELLO",
        desc: "256-bit RSA key with d ~ N^0.2706 (where Wiener's attack fails): Herrmann-May lattice + exact Z[x] Sylvester Resultant recovers p, q, d and decrypts HELLO",
        run: {
          dir: "run",
          params: {
            n: "29037295412536063951059503917073611616990476938964431285472325556052609373689",
            e: "2116386814261177874157786040166780717392188845413592811175517625770668009329",
            c: "913227417036268952928002917417311922147505713306680964091722568481185094016",
            delta: 0.275,
            maxMs: 5000,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "f(x, y) = x(A + y) + 1 \\equiv 0 \\pmod{e}, \\quad A = N + 1 - 2\\lfloor\\sqrt{N}\\rfloor,\\; u = 1 + x y",
        caption: "Boneh-Durfee bivariate modular equation and Herrmann-May linearization",
      },
      {
        tex: "R(x) = \\mathrm{Res}_y\\big(g_1(x, y),\\; g_2(x, y)\\big) \\in \\mathbb{Z}[x], \\quad d < N^{1 - 1/\\sqrt{2}} \\approx N^{0.29289}",
        caption: "Sylvester Resultant elimination for x_0 = k and asymptotic bound",
      },
    ],
    tips: [
      "Key indicator: $e$ has nearly the same bit length as $N$, yet continued-fraction `rsaWiener` fails—pointing directly to $N^{0.25} < d < N^{0.292}$.",
      "Progressive `m=0` mode resolves $d \\approx N^{0.26}$ in hundreds of milliseconds and $d \\approx N^{0.27}$ at $m=5$ ($25 \\times 25$ lattice) in ~1–2 seconds.",
      "For exponents near $N^{0.28}$, raise `delta` to `0.282` and increase `maxDim` (e.g. `40`) and `maxMs`.",
    ],
    aka: [
      "Boneh-Durfee solver",
      "rsaBonehDurfeeSolve",
      "Herrmann-May attack",
      "unravelled linearization",
      "Sylvester resultant RSA",
      "bivariate Coppersmith",
      "small private exponent RSA",
      "low decryption exponent",
      "beyond Wiener bound",
      "d < N^0.292",
      "Boneh Durfee LLL",
      "RSA lattice small d",
      "sublattice Boneh Durfee",
      "modular bivariate roots",
      "EUROCRYPT 1999 RSA",
      "PKC 2010 Herrmann May",
    ],
  },

  rsaPartialKeyExposure: {
    what: "RSA Partial Key Exposure Attack (Boneh-Durfee-Frankel 1998): recovers full prime factors $p, q$ and private exponent $d$ for small public exponent $e$ when either least significant bits (LSB) or most significant bits (MSB) of $d$ are leaked.",
    principle:
      "Implements **Boneh, Durfee & Frankel (ASIACRYPT 1998)** and **Blömer-May (CRYPTO 2003)** partial key exposure cryptanalysis for small public exponent $e$:\n\n" +
      "1. **LSB Exposure Mode (known $d_0 = d \\bmod 2^t$)**: Iterates candidate $k = 2^v k' \\in [1, e-1]$ from $e d = 1 + k \\varphi(N)$. Filters immediately using $2^{v+2} \\mid (e d_0 - 1)$, computes $s_0 = (p+q) \\bmod 2^{t-v}$ via $O(\\log t)$ quadratic Newton 2-adic inversion, and forms the exact discriminant $\\Delta = (s_0^2 - 4N) \\bmod 2^{t-v+2}$. Checking 2-adic square conditions and lifting $\\sqrt{\\Delta}$ via quadratic Hensel lifting recovers $p_0 = p \\bmod 2^L$ ($L = t - v - v_2(\\Delta)/2$):\n" +
      "   - If $L \\ge \\lceil \\text{bitLen}(N)/2 \\rceil$, direct divisibility $p_0 \\mid N$ factors 1024-bit RSA in ~100 ms even for $e = 65537$;\n" +
      "   - If $\\text{bitLen}(N)/4 \\le L < \\text{bitLen}(N)/2$, univariate Coppersmith factoring on $p \\equiv p_0 \\pmod{2^L}$ recovers full $p, q, d$.\n\n" +
      "2. **MSB Exposure Mode (known approximation $\\tilde{d}$)**: Pins down the exact integer $k$ in a narrow window around $\\tilde{k} = \\lfloor (e \\tilde{d} - 1)/N \\rfloor$ using the range filter $\\tilde{s}(k) = N + 1 - \\lfloor (e \\tilde{d} - 1)/k \\rfloor \\in [2\\sqrt{N} - \\Delta_s,\\; 4\\sqrt{N} + \\Delta_s]$ (uniquely identifying $k$ in $O(1)$ even for $e = 65537$). Uses the free congruence $s \\equiv N + 1 + k^{-1} \\pmod{e}$ for direct scanning when the error interval is small, and Coppersmith near-$\\tilde{p}$ factoring when unknown LSBs satisfy $u < \\text{bitLen}(N)/4$ (~75%+ known MSBs).\n\n" +
      "3. **Boundaries**: LSB recovery reaches down toward $\\text{bitLen}(N)/4$ leaked bits for small $e$; MSB recovery with only ~50% MSBs still reports exact $k$ and the top-half approximation of $d$, explaining honestly why factoring $N$ from MSBs alone requires ~75%+ MSBs.",
    usage:
      "Select `mode` (`auto`, `lsb`, or `msb`), provide `n` and small `e` (plus optional `c` for automatic plaintext verification). Supply `dLow` + `dLowBits` for LSB mode, or `dHigh` (aligned or right-shifted) + `unknownBits` for MSB mode.",
    examples: [
      {
        in: "",
        param: "mode=lsb, n=29435294046685961187713352221820359442883173408848205806735139757707784890007, e=3, dLow=805950546409752783143835, dLowBits=80",
        out: "d = 19623529364457307458475568147880239628360023003267797742277989344180423017371",
        desc: "256-bit RSA with only 80 leaked LSBs (~31% of d, e=3): 2-adic Hensel lift + Coppersmith recovers full p, q, d",
        run: {
          dir: "run",
          params: {
            mode: "lsb",
            n: "29435294046685961187713352221820359442883173408848205806735139757707784890007",
            e: "3",
            dLow: "805950546409752783143835",
            dLowBits: 80,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "mode=msb, n=29549916429248703827308429852918284653395968577736684428554122337608513094437, e=17, dHigh=1929823387970653031526546685001804339161257169184061477818127, unknownBits=52",
        out: "d = 8691151890955501125678949956740671956780047780430304302000803837241958920653",
        desc: "256-bit RSA with 52 missing LSBs (shifted MSB leak, e=17): exact k recovery + Coppersmith near-p factors N and recovers d",
        run: {
          dir: "run",
          params: {
            mode: "msb",
            n: "29549916429248703827308429852918284653395968577736684428554122337608513094437",
            e: "17",
            dHigh: "1929823387970653031526546685001804339161257169184061477818127",
            unknownBits: 52,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "e d_0 \\equiv 1 + k(N + 1 - p - q) \\pmod{2^t} \\;\\Rightarrow\\; (p - q)^2 \\equiv s_0^2 - 4N \\pmod{2^{t - v + 2}}",
        caption: "2-adic discriminant and Hensel square-root lift for leaked LSBs of d",
      },
      {
        tex: "\\tilde{k} = \\left\\lfloor \\frac{e\\tilde{d} - 1}{N} \\right\\rfloor, \\quad \\tilde{s} = N + 1 - \\left\\lfloor \\frac{e\\tilde{d} - 1}{k} \\right\\rfloor, \\quad \\tilde{p} = \\left\\lfloor \\frac{\\tilde{s} + \\sqrt{\\tilde{s}^2 - 4N}}{2} \\right\\rfloor",
        caption: "Exact k pinning and prime approximation for MSB partial key exposure",
      },
    ],
    tips: [
      "Always specify `dLowBits` explicitly when the top bits of the leaked $t$-bit LSB chunk might be zero.",
      "MSB mode accepts both zero-padded aligned approximations (`(d >> u) << u`) and right-shifted prefixes (`d >> u`); passing exact `unknownBits` maximizes speed.",
      "Even with $e = 65537$, 1024-bit RSA falls in ~100 ms when $\\ge 512$ LSBs or $\\ge 80\\%$ MSBs of $d$ are exposed.",
    ],
    aka: [
      "RSA partial key exposure",
      "rsaPartialKeyExposure",
      "Boneh-Durfee-Frankel",
      "BDF 1998 attack",
      "known LSB of d",
      "known MSB of d",
      "d LSB leak",
      "d MSB leak",
      "Hensel lifting RSA",
      "2-adic RSA factor",
      "Blomer-May partial d",
      "leaked private exponent bits",
      "partial d recovery",
      "side-channel RSA key recovery",
      "ASIACRYPT 1998 RSA",
      "Coppersmith partial d",
    ],
  },

  rsaRocaAudit: {
    what: "RSA ROCA Vulnerability Detector & Demo Factorer (CVE-2017-15361): runs the official Nemec et al. (ACM CCS 2017) discrete-log CRT fingerprint test across all key sizes (512–4096 bit, ~2^-158 false-positive rate) plus a budgeted Coppersmith demonstration factorer.",
    principle:
      "Implements **Nemec, Sys, Svenda, Klinec & Matyas (ACM CCS 2017)** detection and Coppersmith demonstration factoring for **CVE-2017-15361 (ROCA — Return of Coppersmith's Attack)** in Infineon RSALib:\n\n" +
      "1. **ROCA Weak Prime Form**: Affected implementations generate primes of the form\n" +
      "   $$p = k \\cdot M_n + \\big(65537^{a_p} \\bmod M_n\\big), \\quad M_n = \\prod_{i=1}^{n} p_i$$\n" +
      "   where official primorial tiers are $M_{39} = 167\\#$ (512–960 bit), $M_{71} = 353\\#$ (1024-bit), $M_{126} = 701\\#$ (2048-bit), and $M_{225} = 1427\\#$ (4096-bit). Consequently $N = p q$ satisfies $N \\equiv 65537^{a_p + a_q} \\pmod{M_n}$.\n\n" +
      "2. **Three-Stage Zero-FP Fingerprinting**:\n" +
      "   - **Stage 1 (17-Prime Fast Filter)**: Tests all 17 non-primitive-root primes $\\le 167$, rejecting $1 - 4.5 \\times 10^{-10}$ of safe moduli instantly.\n" +
      "   - **Stage 2 (Universal 39-Prime 167# Discrete-Log CRT Check)**: Computes $c_i = \\log_{65537}(N \\bmod p_i) \\pmod{o_i}$ for all 39 primes $2 \\dots 167$ and verifies full generalized CRT consistency into a single exponent $c \\equiv a_p + a_q \\pmod{\\mathrm{ord}_{M_{39}}(65537)}$. Exact false-positive probability is $\\mathrm{ord}_{M_{39}}(65537) / M_{39} \\approx 2^{-158}$ across **all** key sizes (512/1024/2048/4096-bit).\n" +
      "   - **Stage 3 (Extended 225-Prime Tier Classification)**: Extends the CRT check up to prime $1427$ ($M_{225}$) to classify the exact Infineon RSALib tier (`M39`, `M71`, `M126`, or `M225`).\n\n" +
      "3. **Budgeted Coppersmith Demo Factorer**: Automatically selects an optimal smooth sub-primorial $M' \\mid M_n$ ($\\log_2 M' > \\text{bitLen}(N)/4$, minimal $\\mathrm{ord}_{M'}(65537)$), applies symmetry halving around $c/2$, and runs univariate Coppersmith on $f(x) = x + (65537^{a'} \\bmod M')(M')^{-1} \\equiv 0 \\pmod{p}$. Blindly factors small educational ROCA moduli and supports windowed `aStart` Coppersmith demos on genuine 512-bit $M_{39}$ keys under strict `maxTrials` and `maxMs` budgets.",
    usage:
      "Provide modulus `n` (decimal, `0x` hex, or paste PEM keys/certificates into the main input box). Use `mode=detect` for instant vulnerability screening, `mode=audit` to detect and attempt budgeted demo factoring, or `mode=factor` with optional `aStart`, `maxTrials`, and `maxMs` for 512-bit/toy Coppersmith demonstrations.",
    examples: [
      {
        in: "",
        param: "mode=detect, n=3351979870789354673856020856611559651576656403592833789246352588839148635111982574680050937689246683092413809967199871035452058641047802981156467185420309",
        out: "VULNERABLE to CVE-2017-15361 (ROCA)",
        desc: "Genuine 512-bit M39 (167#) ROCA modulus detected in <1 ms via full 39-prime discrete-log CRT consistency",
        run: {
          dir: "run",
          params: {
            mode: "detect",
            n: "3351979870789354673856020856611559651576656403592833789246352588839148635111982574680050937689246683092413809967199871035452058641047802981156467185420309",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "mode=factor, n=3351979870789354673856020856611559651576656403592833789246352588839148635111982574680050937689246683092413809967199871035452058641047802981156467185420309, aStart=123456788, maxTrials=20",
        out: "Coppersmith ROCA Factorization Succeeded",
        desc: "Windowed Coppersmith demo factoring on a 512-bit M39 ROCA modulus starting at aStart=123456788 (recovers exact 256-bit primes in 2 LLL trials)",
        run: {
          dir: "run",
          params: {
            mode: "factor",
            n: "3351979870789354673856020856611559651576656403592833789246352588839148635111982574680050937689246683092413809967199871035452058641047802981156467185420309",
            aStart: "123456788",
            maxTrials: 20,
            maxMs: 4000,
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "p = k \\cdot M_n + \\big(65537^{a_p} \\bmod M_n\\big) \\;\\Rightarrow\\; N \\equiv 65537^{a_p + a_q} \\pmod{M_n}",
        caption: "Infineon RSALib ROCA prime structure and public modulus discrete-log fingerprint",
      },
      {
        tex: "f(x) = x + \\big(65537^{a'} \\bmod M'\\big)\\cdot (M')^{-1} \\equiv 0 \\pmod{p}, \\quad |x_0| < \\frac{p}{M'} < N^{1/4}",
        caption: "Smooth sub-primorial M' order reduction and univariate Coppersmith equation",
      },
    ],
    tips: [
      "Use `mode=detect` to audit PEM certificates or public keys of any size (512/1024/2048/4096-bit) in under 1 ms.",
      "Full 39-prime generalized CRT consistency rejects forged moduli whose residues lie in individual prime subgroups without a shared exponent.",
      "Unassisted full factoring of 512-bit ROCA requires ~$6 \\times 10^5$ LLL runs (~$2^{33}$ for 1024-bit); use toy ROCA moduli or `aStart` windows for interactive browser demos.",
    ],
    aka: [
      "ROCA vulnerability",
      "CVE-2017-15361",
      "rsaRocaAudit",
      "Return of Coppersmith Attack",
      "Infineon RSALib",
      "ROCA detector",
      "ROCA fingerprint",
      "ROCA factorer",
      "Nemec CCS 2017",
      "DlogFprint 167",
      "primorial RSA prime",
      "YubiKey TPM ROCA",
      "ROCA Coppersmith",
      "RSA weak prime audit",
      "167# primorial check",
      "Infineon TPM RSA flaw",
    ],
  },
};
