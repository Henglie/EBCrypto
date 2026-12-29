// English edu shard: RSA smart weakness audit & automated solver (rsaWeaknessAudit). Pure data, no imports, no side effects.
export default {
  "rsaWeaknessAudit": {
    "what": "RSA Smart Weakness Audit & Auto-Solver: paste free-form CTF challenge dumps, Python assignments/dicts/lists, JSON, or PEM/DER certificates and keys directly into the input box; automatically extracts parameters, prioritizes 15 RSA weakness vectors, runs budgeted verified cryptanalysis, and extracts UTF-8/ASCII/`flag{...}` plaintexts.",
    "principle": "Execution proceeds in three deterministic stages: **Parameter Normalization → Readiness Recommendation → Budgeted Verified Solving**.\n\n1. **Flexible Multi-Format Parsing**: Accepts decimal, `0x` hex, bare hex, Base64, trailing `L`, commas/underscores, and safe power expressions (`2**1024`, `2^512 + 1`), grouping numbered tuples (`n1/e1/c1`, `n2/e2/c2`), multi-block dumps, and X.509/PKCS#1/PKCS#8/SPKI/JWK keys or certificates.\n\n2. **Orchestrated Cryptanalysis**: Starts with modulus/exponent/primality/power advisories and known-secret decryption, then tests multi-modulus Batch GCD, $dp/dq$ CRT exponent leaks, common-modulus & generalized $\\gcd(e_1,e_2)>1$ root extraction, Håstad broadcast, Franklin-Reiter related-message polynomial GCD ($\\gcd(x^{e_1}-c_1, (ax+b)^{e_2}-c_2)$), small-$e$ root search, prime-power $n=p^k$ & small $\\gcd(e,\\varphi(n))$ root extraction (Adleman-Manders-Miller + Hensel lifting + CRT), Wiener continued fractions ($d < n^{1/4}/3$), Coppersmith partial-$p$ (MSB/LSB via Howgrave-Graham + LLL) and stereotyped message LLL, followed by bounded Fermat, Pollard $p-1$, and deterministic Pollard Rho.\n\n3. **Verification & Honest Boundaries**: Every factor or plaintext recovery is strictly verified ($p\\cdot q = n$ or $m^e \\equiv c \\pmod n$); execution honors `maxMs` and `AbortSignal` caps and short-circuits once targets are solved. Runs 100% locally and deterministically with zero network requests, and will not factor properly generated 2048+ bit strong RSA keys without structural weaknesses.",
    "usage": "Paste challenge output (Python variables, JSON, key:value lines, or PEM/DER keys/certs) into the main input box. Choose `mode` (`audit` for full automated solving or `recommend` for parsing and attack ranking only), adjust `maxMs`, optionally filter `selectedAttacks` (comma-separated IDs), and select `report` or `json` output.",
    "examples": [
      {
        "in": "n = 3233\ne1 = 17\nc1 = 2790\ne2 = 13\nc2 = 1666",
        "param": "mode=audit, maxMs=5000, outputFormat=report",
        "out": "Recovered 2 verified plaintext(s)",
        "desc": "Common modulus attack: two coprime exponents e1=17, e2=13 encrypting the same m=65 under n=3233",
        "run": {
          "dir": "run",
          "params": {
            "mode": "audit",
            "maxMs": 5000,
            "outputFormat": "report"
          },
          "match": "contains"
        }
      },
      {
        "in": "n = 1000036000099\ne = 3\nc1 = 224755712\nc2 = 225866529\na = 1\nb = 1",
        "param": "mode=audit, selectedAttacks=franklin_reiter",
        "out": "Recovered 2 verified plaintext(s)",
        "desc": "Franklin-Reiter related-message attack with m2 = m1 + 1 and e=3 via polynomial GCD in Z_n[x]",
        "run": {
          "dir": "run",
          "params": {
            "mode": "audit",
            "selectedAttacks": "franklin_reiter",
            "outputFormat": "report"
          },
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "a e_1 + b e_2 = g = \\gcd(e_1, e_2) \\;\\Rightarrow\\; m^g \\equiv c_1^a c_2^b \\pmod{n}",
        "caption": "Common-modulus & generalized small-gcd attack (direct m when g=1)"
      },
      {
        "tex": "\\gcd\\big(x^{e_1} - c_1,\\; (ax+b)^{e_2} - c_2\\big) \\equiv (x - m_1)\\cdot h(x) \\pmod{n}",
        "caption": "Franklin-Reiter related-message polynomial GCD"
      },
      {
        "tex": "n = p^k \\;\\Rightarrow\\; \\varphi(p^k) = p^{k-1}(p-1),\\quad x_{j+1} = \\big(x_j - f(x_j) f'(x_j)^{-1}\\big) \\bmod p^{j+1}",
        "caption": "Prime-power totient and Hensel root lifting"
      }
    ],
    "tips": [
      "You can mix PEM public keys/certificates and Python `c = ...` assignments in a single paste; they are automatically merged.",
      "Provide leaked prime bits via `pHigh`/`p_high` or `pLow`/`p_low` (optionally with `unknownBits`) to trigger Coppersmith partial-p factorization.",
      "When $\\gcd(e, \\varphi(n)) > 1$ (e.g. even `e` or deliberate shared factor with $p-1$) and factors are known or recovered, Adleman-Manders-Miller + CRT extracts verified plaintext roots automatically.",
      "Strong 2048-bit+ RSA keys without structural flaws emit bit-length advisories and halt cleanly within the time budget."
    ],
    "aka": [
      "RSA智能审计",
      "RSA自动攻破",
      "RSA综合攻击",
      "RSA弱点审计",
      "rsaWeaknessAudit",
      "RSA Smart Audit",
      "RSA Auto Attack",
      "RSA Weakness Audit",
      "Franklin-Reiter",
      "Håstad broadcast",
      "Batch GCD",
      "Coppersmith partial p",
      "Prime power RSA",
      "RSA CTF solver",
      "RSA parameter audit",
      "Non-coprime e RSA"
    ]
  }
};
