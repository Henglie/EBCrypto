/*
 * edu-ecc-attacks-ext.en.js — English edu card shard for classic ECC attacks & Poly1305 nonce-reuse suite
 * (eccSmartAttack / eccPohligHellman / eccMovAttack / poly1305NonceReuse).
 * Pure data shard: zero dependencies, no side effects.
 */
export default {
  eccSmartAttack: {
    what:
      "Smart's Anomalous Curve Attack (independently discovered by Nigel Smart 1999, Semaev 1998, and Satoh–Araki 1998) breaks the Elliptic Curve Discrete Logarithm Problem (ECDLP) in $O(\\log p)$ time whenever a prime-field curve $E/\\mathbb{F}_p$ is **anomalous**, meaning its group order equals the field characteristic ($\\#E(\\mathbb{F}_p) = p$, Frobenius trace $t = 1$). Using $p$-adic Hensel lifting and the formal group logarithm, even 256-bit anomalous curves are solved in milliseconds.",
    principle:
      "Whereas generic prime-order curves require $O(\\sqrt{n})$ group operations, an anomalous curve satisfies $E(\\mathbb{F}_p) \\cong (\\mathbb{Z}/p\\mathbb{Z}, +)$ via an explicit, efficiently computable $p$-adic homomorphism:\n\n" +
      "- **Hensel Lift to $\\mathbb{Z}/p^2\\mathbb{Z}$**: Choose a non-canonical lifted curve $\\tilde{E}: y^2 = x^3 + \\tilde{a}x + \\tilde{b} \\pmod{p^2}$ with $\\tilde{a} \\equiv a, \\tilde{b} \\equiv b \\pmod p$. Lift $P=(x_P, y_P)$ and $Q=(x_Q, y_Q)$ with fixed $x$-coordinates via $y_1 = y_0 + k p$ where $2 y_0 k \\equiv (x_0^3 + \\tilde{a}x_0 + \\tilde{b} - y_0^2)/p \\pmod p$.\n" +
      "- **Kernel Multiplication & Formal Group Log**: Because $[p]P = \\mathcal{O} \\pmod p$, the lifted multiple $[p]\\tilde{P}$ falls into the kernel of reduction $E_1(\\mathbb{Q}_p)$, where $\\psi: E_1(\\mathbb{Q}_p)/E_2(\\mathbb{Q}_p) \\xrightarrow{\\sim} p\\mathbb{Z}_p/p^2\\mathbb{Z}_p$ is given by $\\psi(\\tilde{R}) = -\\tilde{x}/\\tilde{y} \\pmod{p^2}$. Computing $[p-1]\\tilde{P} = (x_{p-1}, y_{p-1}) \\pmod{p^2}$ in Jacobian coordinates and adding $\\tilde{P}$ yields the exact identity $\\phi(P) = \\psi([p]\\tilde{P})/p \\equiv \\frac{(x_P - x_{p-1})/p}{2 y_P} \\pmod p$.\n" +
      "- **Linear Recovery & Canonical-Lift Avoidance**: Homomorphism linearity gives $\\phi(Q) \\equiv d \\cdot \\phi(P) \\pmod p$, so $d \\equiv \\phi(Q)\\,\\phi(P)^{-1} \\pmod p$. If the initial lift hits the canonical lift ($\\phi(P) \\equiv 0 \\pmod p$), deterministic perturbations $(\\tilde{a}, \\tilde{b}) = (a + c_a p, b + c_b p)$ automatically escape it, and the recovered $d$ is verified on $E(\\mathbb{F}_p)$ via $[d]P = Q$.",
    usage:
      "- **Presets or Custom Curves**: Pick `preset=safecurves-anomalous` (204-bit SafeCurves illustrative anomalous curve) or `preset=anomalous-256` (256-bit CM $D=11$ anomalous curve), or select `custom` and supply prime `p`, coefficients `a`, `b`, base point `P`, and target point `Q` (decimal or `0x` hex; points as `(x, y)` or `x, y`).\n" +
      "- **JSON Bundle Input**: You may also paste a JSON object into the main input field (`{\"p\":\"...\",\"a\":\"...\",\"b\":\"...\",\"P\":[...],\"Q\":[...]}`); populated parameter fields override matching keys.\n" +
      "- **Domain & Safety Limits**: Requires prime $p \\ge 5$ (capped at `1024` bits) and $[p]P = \\mathcal{O}$. Non-anomalous curves (such as secp256k1 or NIST P-256) are rejected explicitly before lifting.",
    examples: [
      {
        in: "",
        param: "preset=safecurves-anomalous; Q=(0x81e81f..., 0x502ea1...); outputFormat=text",
        out: "0x5a1f2026c0ffee123456789abcdef0123456789abcdef0123",
        desc: "Recovers a 195-bit scalar $d$ on the 204-bit `SafeCurves-Anomalous` curve in milliseconds and verifies $[d]P = Q$",
        run: {
          dir: "run",
          params: {
            preset: "safecurves-anomalous",
            Q: "(0x81e81fbca084241b558f657093e8a88259d47c6de945fc0b95f, 0x502ea114aad161bd66faddba15ef3d1297187310c72a9692039)",
            outputFormat: "text",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "preset=anomalous-256; Q=(0x4592e9..., 0x7cfa94...); outputFormat=json",
        out: "0x7319a8b4c5d6e7f80123456789abcdef0fedcba9876543210abcdef123456789",
        desc: "Recovers a full 255-bit discrete logarithm on a 256-bit CM ($D=11$) anomalous curve via $p$-adic Hensel lifting",
        run: {
          dir: "run",
          params: {
            preset: "anomalous-256",
            Q: "(0x4592e9ccffc55a3470f4f1c1843022899741d8d93f22d8b8734b05e055bfcede, 0x7cfa94382256d7932114c231d5593bce81404e5c7e247a3bc05949e152c5fc)",
            outputFormat: "json",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "\\#E(\\mathbb{F}_p) = p \\iff t = p + 1 - \\#E(\\mathbb{F}_p) = 1, \\quad [p]P = \\mathcal{O}",
        caption: "Defining condition of an anomalous prime-field curve: Frobenius trace $t = 1$",
      },
      {
        tex: "\\tilde{y} \\equiv y_0 + p \\cdot \\frac{x_0^3 + \\tilde{a}x_0 + \\tilde{b} - y_0^2}{p} (2y_0)^{-1} \\pmod{p^2}",
        caption: "Hensel lift of affine point $(x_0, y_0) \\in E(\\mathbb{F}_p)$ onto $\\tilde{E}(\\mathbb{Z}/p^2\\mathbb{Z})$",
      },
      {
        tex: "\\psi(\\tilde{R}) = -\\frac{\\tilde{x}}{\\tilde{y}} \\in p\\mathbb{Z}_p / p^2\\mathbb{Z}_p, \\qquad d \\equiv \\frac{\\psi([p]\\tilde{Q})}{\\psi([p]\\tilde{P})} \\equiv \\frac{(x_Q - x_{[p-1]\\tilde{Q}})/(2p y_Q)}{(x_P - x_{[p-1]\\tilde{P}})/(2p y_P)} \\pmod{p}",
        caption: "Linear discrete-log recovery via the formal group logarithm in $O(\\log p)$ time",
      },
    ],
    tips: [
      "Audit signal: whenever a custom Weierstrass curve satisfies $n = p$ (or $[p]P = \\mathcal{O}$), Smart's attack solves ECDLP instantaneously regardless of prime bit length.",
      "Canonical lift caveat: lifting $(a, b)$ verbatim mod $p^2$ can occasionally hit the unique canonical lift where $[p]\\tilde{P} \\in E_2(\\mathbb{Q}_p)$ and $\\phi(P) = 0$; shifting $\\tilde{a}$ or $\\tilde{b}$ by a multiple of $p$ resolves this deterministically.",
      "Standard defense: SEC 1, FIPS 186-5, and SafeCurves strictly forbid trace-one curves ($\\#E(\\mathbb{F}_p) = p$) in all production parameter sets.",
    ],
    aka: [
      "Smart attack",
      "Smart's attack",
      "Anomalous curve attack",
      "SSSA attack",
      "Satoh-Araki attack",
      "Semaev attack",
      "Trace one curve ECDLP",
      "p-adic Hensel lift",
      "Formal group logarithm",
      "SafeCurves-Anomalous",
      "Order equals prime ECDLP",
      "Anomalous elliptic curve",
      "Smart 1999 ECDLP",
      "Hensel lifting attack",
    ],
  },

  eccPohligHellman: {
    what:
      "The Pohlig–Hellman ECDLP Attack (Stephen Pohlig & Martin Hellman, 1978) exploits elliptic curves whose base-point order $n_G = \\mathrm{ord}(G)$ is **smooth** (factoring into small prime powers $q_i^{e_i}$). It projects the discrete logarithm into each prime-order subgroup, lifts prime-power residues via $q$-adic expansion, and recombines the full scalar $d$ through the Chinese Remainder Theorem (CRT).",
    principle:
      "Given base point $G \\in E(\\mathbb{F}_p)$ of exact order $n_G = \\prod_{i=1}^{k} q_i^{e_i}$ and target $Q = [d]G \\in \\langle G \\rangle$:\n\n" +
      "- **Factorization & Exact Order Reduction**: Factors $n$ via trial division (up to $10^4$) and deterministic Brent–Pollard Rho under a hard step budget (`maxSteps`), then divides out prime factors satisfying $[n/q]G = \\mathcal{O}$ so subgroup projections operate on the exact order $n_G$ of $G$.\n" +
      "- **Prime-Power $q$-adic Lifting**: For each $q^e \\parallel n_G$, sets $G_0 = [n_G / q]G$ of exact order $q$ and writes $d \\bmod q^e = \\sum_{j=0}^{e-1} c_j q^j$ ($0 \\le c_j < q$). At step $j$, computes $H_j = [n_G / q^{j+1}](Q - [d^{(j)}]G) = [c_j]G_0$ and solves for $c_j$ via Baby-Step Giant-Step ($O(\\sqrt{q})$) with a deterministic Pollard Rho fallback.\n" +
      "- **CRT Synthesis & Verification**: Combines all congruences $d \\equiv d_i \\pmod{q_i^{e_i}}$ using CRT to obtain $d \\in [0, n_G - 1]$, and verifies $[d]G = Q$ on $E(\\mathbb{F}_p)$ before returning.",
    usage:
      "- Provide curve parameters `p`, `a`, `b`, points `G` and `Q`, and group/subgroup order `n` (for small primes $p \\le 10^8$, `n` may be omitted and is determined automatically via Hasse-interval BSGS).\n" +
      "- Optionally pass a known factorization in `factors` (such as `2^2 * 3^2 * 5 * 1051` or JSON `[[2,2],[3,2]]`). Use `maxSteps` (default `200000`, hard cap `1000000`) to bound factorization and per-prime BSGS/Rho work.\n" +
      "- Curves containing a large prime factor ($\\sqrt{q} > \\text{maxSteps}$) or targets $Q \\notin \\langle G \\rangle$ fail cleanly with an explicit diagnostic.",
    examples: [
      {
        in: "",
        param: "69-bit smooth supersingular curve y^2 = x^3 + x (auto-factors 15 primes and reduces ord(G))",
        out: "123456789012345678901",
        desc: "Automatically factors the 69-bit smooth order, solves each prime-power subgroup, and recovers $d$ via CRT",
        run: {
          dir: "run",
          params: {
            p: "412499464787556045899",
            a: "1",
            b: "0",
            G: "(10, 159342225154137699837)",
            Q: "(215968952862838732161, 190568633081149496983)",
            n: "412499464787556045900",
            outputFormat: "text",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "Explicit prime-power factorization in factors parameter with structured JSON output",
        out: "\"verified\": true",
        desc: "Accepts explicit `factors` syntax and outputs per-subgroup congruences plus `[d]G == Q` verification in JSON",
        run: {
          dir: "run",
          params: {
            p: "412499464787556045899",
            a: "1",
            b: "0",
            G: "(10, 159342225154137699837)",
            Q: "(215968952862838732161, 190568633081149496983)",
            factors: "2^2 * 3 * 5^2 * 7 * 11 * 13 * 17 * 19 * 23 * 29 * 31 * 37 * 41 * 43 * 1051",
            outputFormat: "json",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "n_G = \\prod_{i=1}^{k} q_i^{e_i}, \\qquad T_{\\mathrm{PH}} = O\\!\\left(\\sum_{i=1}^{k} e_i \\left(\\log n_G + \\sqrt{q_i}\\right)\\right)",
        caption: "Complexity depends only on the largest prime factor $\\max_i q_i$, not on the full group order $n_G$",
      },
      {
        tex: "d \\bmod q^e = \\sum_{j=0}^{e-1} c_j q^j, \\qquad \\left[\\frac{n_G}{q^{j+1}}\\right]\\!\\left(Q - \\left[\\sum_{t=0}^{j-1} c_t q^t\\right]G\\right) = [c_j]\\!\\left(\\left[\\frac{n_G}{q}\\right]G\\right)",
        caption: "Iterative $q$-adic lifting within each prime-power subgroup $q^e$",
      },
      {
        tex: "d \\equiv d_i \\pmod{q_i^{e_i}} \\quad (1 \\le i \\le k) \\;\\xRightarrow{\\mathrm{CRT}}\\; d \\in [0,\\, n_G - 1]",
        caption: "CRT reconstruction yields the unique discrete logarithm $d \\bmod n_G$",
      },
    ],
    tips: [
      "Elliptic curve security is governed by the **largest prime factor** $q_{\\max}$ of the subgroup order: even a 256-bit field prime offers negligible security if $\\#E(\\mathbb{F}_p)$ is $B$-smooth.",
      "Passing the full curve order $N = h \\cdot n_G$ with cofactor $h > 1$ is safe: the solver automatically reduces $N$ to the exact order $n_G$ of $G$ before projecting.",
      "Pairs naturally with Invalid Curve Attacks, where an oracle lacking point-on-curve validation is queried on smooth-order twists and reassembled via CRT.",
    ],
    aka: [
      "Pohlig-Hellman attack",
      "Pohlig-Hellman ECDLP",
      "Smooth-order ECDLP",
      "Smooth order curve attack",
      "Subgroup decomposition DLP",
      "BSGS CRT ECDLP",
      "Small subgroup ECDLP",
      "Pohlig Hellman 1978",
      "ECC CRT key recovery",
      "Prime-power subgroup lifting",
      "B-smooth elliptic curve",
      "Composite order ECDLP",
      "Factorized order ECDLP",
      "ECC baby-step giant-step CRT",
    ],
  },

  eccMovAttack: {
    what:
      "The MOV Pairing Reduction Attack (Menezes–Okamoto–Vanstone, 1993) targets elliptic curves with a **small embedding degree $k$** (especially $k = 1$ and supersingular $k = 2$). This tool implements full **Miller's algorithm** over $\\mathbb{F}_p$ ($k=1$) and $\\mathbb{F}_{p^2}$ (canonically $\\mathbb{F}_p[i]/(i^2+1)$ whenever $p \\equiv 3 \\pmod 4$) to compute real **Weil** and **Reduced Tate** pairings, mapping ECDLP $(P, Q)$ to the finite-field DLP $\\mu_1^d = \\mu_2 \\in \\mathbb{F}_{p^k}^{\\times}$ and verifying $[d]P = Q$.",
    principle:
      "Let $P \\in E(\\mathbb{F}_p)$ have order $n$ with $\\gcd(n, p) = 1$, and let $k$ be the smallest positive integer with $n \\mid (p^k - 1)$:\n\n" +
      "- **Miller's Algorithm over $\\mathbb{K} = \\mathbb{F}_{p^k}$**: Evaluates the rational function $f_{n, A}$ with divisor $\\mathrm{div}(f_{n, A}) = n(A) - n(\\mathcal{O})$ via double-and-add accumulation of tangent/chord lines $\\ell_{T_1, T_2}(B)$ divided by vertical lines $v_T(B)$.\n" +
      "  - **Weil Pairing**: For independent $A, B \\in E(\\mathbb{K})[n]$, computes $e_n(A, B) = (-1)^n f_{n, A}(B)/f_{n, B}(A) \\in \\mu_n$ (falling back to shifted divisors if supports overlap).\n" +
      "  - **Reduced Tate Pairing**: Computes $e_T(A, B) = f_{n, A}(D_B)^{(p^k - 1)/n} \\in \\mu_n$, supporting even cyclic $k = 1$ groups via shifted self-pairing.\n" +
      "- **Distortion Maps & Exact Torsion Projection**: Applies $\\phi(x, y) = (-x, i y)$ on supersingular $y^2 = x^3 + ax$ ($p \\equiv 3 \\pmod 4$) and $\\phi(x, y) = (\\zeta_3 x, y)$ on $y^2 = x^3 + b$ ($p \\equiv 2 \\pmod 3$); for general $k \\in \\{1, 2\\}$ curves, deterministically samples $E(\\mathbb{F}_{p^k})$ and projects cleanly into $E(\\mathbb{K})[n]$ (combining via CRT if needed).\n" +
      "- **Multiplicative DLP & Verification**: Bilinearity yields $\\mu_2 = e(Q, R) = e(P, R)^d = \\mu_1^d \\in \\mathbb{F}_{p^k}^{\\times}$, solved by Pohlig–Hellman + BSGS under `maxSteps` and verified via $[d]P = Q$.",
    usage:
      "- Supply `p`, `a`, `b`, base point `P`, target point `Q`, and subgroup order `n` (for known supersingular forms $y^2 = x^3 + ax, p \\equiv 3 \\pmod 4$ or $y^2 = x^3 + b, p \\equiv 2 \\pmod 3$, `n` may be omitted and is reduced automatically from $p + 1$).\n" +
      "- Select `pairing`: `auto`, `weil`, or `tate`. Optional `curveOrder` ($\\#E(\\mathbb{F}_p) = N$) enables exact $E(\\mathbb{F}_{p^2})$ cofactor projection via $\\#E(\\mathbb{F}_{p^2}) = N(2p + 2 - N)$.\n" +
      "- **Scope & Budget**: Strictly supports embedding degrees $k \\in \\{1, 2\\}$; higher embedding degrees are rejected explicitly. The $\\mathbb{F}_{p^k}^{\\times}$ DLP solver enforces `maxSteps` (default `200000`, cap `1000000`).",
    examples: [
      {
        in: "",
        param: "62-bit supersingular y^2 = x^3 + x (p ≡ 3 mod 4, k=2), prime n=100000007, pairing=weil",
        out: "42424242",
        desc: "Maps ECDLP into $\\mathbb{F}_{p^2}^{\\times} = (\\mathbb{F}_p[i]/(i^2+1))^{\\times}$ via distortion map and Miller's Weil pairing",
        run: {
          dir: "run",
          params: {
            p: "3435974087718169303",
            a: "1",
            b: "0",
            P: "(2366419312315591508, 2395750755701065576)",
            Q: "(960937620971037931, 690367111115247387)",
            n: "100000007",
            pairing: "weil",
            outputFormat: "text",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "Same supersingular curve with pairing=tate (Reduced Tate pairing) and JSON trace",
        out: "\"pairingUsed\": \"tate\"",
        desc: "Solves the same 62-bit supersingular ECDLP via Reduced Tate pairing $e_T(P, R) = f_{n,P}(R)^{(p^2-1)/n}$",
        run: {
          dir: "run",
          params: {
            p: "3435974087718169303",
            a: "1",
            b: "0",
            P: "(2366419312315591508, 2395750755701065576)",
            Q: "(960937620971037931, 690367111115247387)",
            n: "100000007",
            pairing: "tate",
            outputFormat: "json",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "k = \\min\\{\\, m \\ge 1 \\mid n \\mid (p^m - 1) \\,\\}, \\qquad e\\colon E[n] \\times E[n] \\to \\mu_n \\subset \\mathbb{F}_{p^k}^{\\times}",
        caption: "Embedding degree $k$ determines the target extension field; supersingular prime curves ($p \\ge 5$) have $k = 2$",
      },
      {
        tex: "e_n(A, B) = (-1)^n \\frac{f_{n, A}(B)}{f_{n, B}(A)}, \\qquad e_T(A, B) = \\left(\\frac{f_{n, A}(B + S)}{f_{n, A}(S)}\\right)^{\\!(p^k - 1)/n}",
        caption: "Weil and Reduced Tate pairings computed via Miller's algorithm ($\\mathrm{div}(f_{n, A}) = n(A) - n(\\mathcal{O})$)",
      },
      {
        tex: "\\mu_1 = e(P, R), \\quad \\mu_2 = e(Q, R) = e([d]P, R) = \\mu_1^d \\in \\mathbb{F}_{p^k}^{\\times}",
        caption: "Bilinearity reduces elliptic-curve scalar multiplication to finite-field exponentiation",
      },
    ],
    tips: [
      "Supersingular curves over $\\mathbb{F}_p$ ($p \\ge 5$) always have trace $t = 0$ and $\\#E(\\mathbb{F}_p) = p + 1 \\mid (p^2 - 1)$, forcing embedding degree $k = 2$ and exposing ECDLP to sub-exponential index calculus in $\\mathbb{F}_{p^2}^{\\times}$.",
      "The Frey–Rück variant uses the Reduced Tate pairing, which remains non-degenerate even on cyclic $k = 1$ curves where the $\\mathbb{F}_p$-rational Weil pairing is trivial.",
      "Modern pairing-friendly curves (e.g., BLS12-381) deliberately choose a balanced embedding degree ($k = 12$) so both $E(\\mathbb{F}_p)$ and $\\mathbb{F}_{p^{12}}^{\\times}$ achieve 128-bit security.",
    ],
    aka: [
      "MOV attack",
      "Menezes-Okamoto-Vanstone",
      "Miller pairing reduction",
      "Miller's algorithm",
      "Weil pairing ECDLP",
      "Tate pairing ECDLP",
      "Frey-Ruck attack",
      "Supersingular curve attack",
      "Embedding degree attack",
      "Bilinear pairing reduction",
      "Distortion map attack",
      "MOV 1993",
      "ECC pairing transfer",
      "Fp2 Weil Tate pairing",
    ],
  },

  poly1305NonceReuse: {
    what:
      "The Poly1305 Nonce-Reuse Attack (the RFC 8439 ChaCha20-Poly1305 **Forbidden Attack**) exploits reuse of the 32-byte Poly1305 one-time authenticator key $(r, s)$ across two distinct messages or ciphertexts. By enumerating all 9 carry differences $k \\in \\{-4..4\\}$, finding all polynomial roots in $\\mathbb{F}_{2^{130}-5}[x]$ via deterministic Cantor–Zassenhaus factorization, filtering by the RFC 8439 clamped-$r$ mask, and verifying against `poly1305Mac`, it recovers exact $(r, s)$ and forges a valid 16-byte tag for any target message.",
    principle:
      "Under RFC 8439 §2.5, Poly1305 encodes 16-byte message blocks into a polynomial $P(r) = \\sum_{i=1}^{q} c_i r^{q + 1 - i} \\bmod p$ over $p = 2^{130} - 5$ and outputs $t = (a + s) \\bmod 2^{128}$ where $a = P(r) \\bmod p \\in [0, 2^{130} - 6]$ and $s \\in [0, 2^{128} - 1]$:\n\n" +
      "- **Eliminating $s$ & Exact Carry Bounds**: Since $0 \\le a + s < 5 \\cdot 2^{128} - 5$, each tag satisfies $a_i + s = t_i + u_i \\cdot 2^{128}$ with $u_i \\in \\{0, 1, 2, 3, 4\\}$. Subtracting two message equations removes $s$ and yields $f_k(r) = P_1(r) - P_2(r) - (t_1 - t_2 + k \\cdot 2^{128}) \\equiv 0 \\pmod{2^{130}-5}$ for $k = u_1 - u_2 \\in \\{-4, \\dots, 4\\}$.\n" +
      "- **Deterministic Cantor–Zassenhaus over $\\mathbb{F}_{2^{130}-5}[x]$**: For each $k$, isolates distinct linear factors via $g(x) = \\gcd(f_k(x),\\, x^p - x)$, solves quadratics directly using $p \\equiv 3 \\pmod 4$ modular square roots, and splits degree $\\ge 3$ factors with zero-`Math.random()` deterministic Cantor–Zassenhaus shifts $\\gcd(g(x), (x + a)^{(p-1)/2} - 1)$.\n" +
      "- **Clamped-$r$ Filtering & Authoritative MAC Verification**: Retains roots satisfying `r < 2^128` and `r & 0x0ffffffc0ffffffc0ffffffc0fffffff === r`, derives $s = (t_1 - a_1) \\bmod 2^{128}$, verifies both authentic tags directly against `poly1305Mac`, and computes the exact forged tag for any supplied target payload.",
    usage:
      "- **Framing Mode (`mode`)**: Choose `raw` for bare Poly1305 `(msg, tag)` pairs (`inputFormat`: `hex` or `utf8`), or `aead` for RFC 8439 §2.8 ChaCha20-Poly1305 where MAC input is automatically framed as `aad || pad16 || ct || pad16 || le64(|aad|) || le64(|ct|)`.\n" +
      "- **Recovery & Tag Forgery**: Supply `msg1`/`tag1` and `msg2`/`tag2` (ciphertext hex plus optional `aad1`/`aad2` in `aead` mode). Adding `targetMsg` (and optional `targetAad`) outputs the forged 16-byte tag cross-checked against `poly1305Mac`.\n" +
      "- **Budgets & Rejections**: Polynomial degree is budgeted at `512` blocks default (`1024` hard cap). Identical messages ($P_1 = P_2$), tampered tags, or tags generated under different one-time keys are explicitly rejected.",
    examples: [
      {
        in: "",
        param: "mode=raw; inputFormat=utf8; RFC 8439 §2.5.2 key reused on 2 messages + forge 3rd tag",
        out: "e5cc276341857b4d6b2a29ace55d4d3e",
        desc: "Recovers the clamped RFC 8439 §2.5.2 key `(r, s)` from two messages and forges a verified tag for a third message",
        run: {
          dir: "run",
          params: {
            mode: "raw",
            inputFormat: "utf8",
            msg1: "Cryptographic Forum Research Group",
            tag1: "a8061dc1305136c6c22b8baf0c0127a9",
            msg2: "Poly1305 one-time key reuse breaks authenticity completely!",
            tag2: "d6ec4ebd124824dd8181a727fdd30cd1",
            targetMsg: "Forged RFC 8439 Poly1305 message verified cleanly",
            outputFormat: "text",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "mode=aead; ChaCha20-Poly1305 reused nonce (non-zero carry k=2) forging target ciphertext+AAD tag",
        out: "883f2954fdeefeb713dccd794f401fda",
        desc: "Recovers the RFC 8439 §2.8 AEAD one-time key across non-zero carry $k=2$ and forges a tag accepted by `chacha20Poly1305Decrypt`",
        run: {
          dir: "run",
          params: {
            mode: "aead",
            msg1: "d31a8d34648e60db7b86afbc53ef7ec2a4aded51296e08fea9e2b5a736ee62d63dbea45e8cb767119893d42fb3fb31870068d64ed10f0b2a1284fca06498743790c8e4302c7cced8851af0",
            aad1: "50515253c0c1c2c3c4c5c6c7",
            tag1: "b1700b4f43da01a6606a8d1a074d6961",
            msg2: "d11e9f3873dd32df6091eadb57a149c6a083e05e3b31438eb2e6a9b666b2368520f1a55bc9ae2b45dcbfc02f8eb337c80665df0b9e02083641",
            aad2: "feedface01020304",
            tag2: "bff91e4678ebfa873bedcd9e0c1271d3",
            targetMsg: "deadbeefcafebabe00112233445566778899aabbccddeeff",
            targetAad: "aabbccdd",
            outputFormat: "text",
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "a = P(r) \\bmod (2^{130} - 5) = \\sum_{i=1}^{q} c_i r^{q + 1 - i} \\bmod p, \\qquad t = (a + s) \\bmod 2^{128}",
        caption: "RFC 8439 §2.5 Poly1305 polynomial evaluation mod $p = 2^{130}-5$ followed by mod $2^{128}$ pad addition",
      },
      {
        tex: "P_1(r) - P_2(r) - \\left(t_1 - t_2 + k \\cdot 2^{128}\\right) \\equiv 0 \\pmod{2^{130}-5}, \\qquad k = u_1 - u_2 \\in \\{-4,\\,-3,\\dots,4\\}",
        caption: "Key-difference polynomial eliminating $s$ across all 9 possible carry differences $k$",
      },
      {
        tex: "r \\mathbin{\\&} \\mathtt{0x0ffffffc0ffffffc0ffffffc0fffffff} = r, \\qquad s = (t_1 - (P_1(r) \\bmod p)) \\bmod 2^{128}",
        caption: "RFC 8439 clamped-$r$ mask filter and exact one-time pad $s$ recovery",
      },
    ],
    tips: [
      "Reusing a nonce in ChaCha20-Poly1305 breaks both confidentiality (keystream XOR leakage) and authenticity (identical Poly1305 one-time key `(r, s)` enables arbitrary tag forgery under that nonce).",
      "Unlike AES-GCM's Forbidden Attack over $\\mathrm{GF}(2^{128})$ (where XOR cancels the pad with zero carry), Poly1305 mixes modular arithmetic mod $2^{130}-5$ with addition mod $2^{128}$, requiring the 9-way carry search $k \\in \\{-4..4\\}$.",
      "In the rare event that two very short messages yield multiple clamped candidates, supply a third `(msg3, tag3)` pair under the same nonce to isolate the unique key.",
    ],
    aka: [
      "Poly1305 nonce reuse",
      "Poly1305 Forbidden Attack",
      "ChaCha20-Poly1305 nonce reuse",
      "Poly1305 key recovery",
      "Poly1305 tag forgery",
      "Poly1305 polynomial roots",
      "Cantor-Zassenhaus Poly1305",
      "RFC 8439 nonce reuse attack",
      "AEAD Forbidden Attack",
      "One-time MAC key reuse",
      "Poly1305 r s recovery",
      "2^130-5 root finding",
      "Poly1305 MAC forgery",
      "Procter Poly1305 attack",
    ],
  },
};
