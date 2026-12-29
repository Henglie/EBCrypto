/*
 * edu-classic-dh.en.js — English edu shard for classicDh.
 * Contract: pure data export default object, zero imports, zero side effects; aka >= 12; all examples runnable.
 */
export default {
  classicDh: {
    what: "Classic Finite-Field Diffie-Hellman (DH) key agreement: two parties exchange $Y = g^x \\bmod p$ over a multiplicative prime field group $\\mathbb{Z}_p^*$ and independently derive the shared secret $S = g^{x_A x_B} \\bmod p$.",
    principle: "Introduced in 1976 and standardized in RFC 2631 / RFC 3526, finite-field Diffie-Hellman relies on the Discrete Logarithm Problem (DLP) and Computational Diffie-Hellman assumption (CDH): recovering $g^{ab} \\bmod p$ from public $(p, g, g^a \\bmod p, g^b \\bmod p)$ without either private exponent is infeasible for sufficiently large safe primes.\n\nRFC 3526 specifies standardized safe-prime MODP groups ($p = 2q + 1$ with prime $q$) where $g = 2$ generates the prime-order-$q$ subgroup. Failing to validate the received peer public key $Y_{\\text{peer}}$ allows small-subgroup confinement or degenerate $S \\in \\{0, 1, p-1\\}$ attacks, so implementations must enforce $1 < Y_{\\text{peer}} < p - 1$ and check $Y_{\\text{peer}}^q \\equiv 1 \\pmod p$ on safe-prime groups.",
    formulas: [
      { tex: "Y_A = g^{x_A} \\bmod p, \\qquad Y_B = g^{x_B} \\bmod p", caption: "Public key computation (1 < x < p - 1)" },
      { tex: "S = Y_B^{x_A} \\bmod p = (g^{x_B})^{x_A} \\bmod p = Y_A^{x_B} \\bmod p", caption: "Shared secret derivation" },
      { tex: "1 < Y_{\\text{peer}} < p - 1 \\quad \\land \\quad Y_{\\text{peer}}^{(p-1)/2} \\equiv 1 \\pmod p", caption: "Peer public key range and safe-prime subgroup validation" },
    ],
    usage: "Select an operation `mode`:\n- `keygen`: generate private exponent $x$ using the unified random source (`randSource.randomBytes`) and public key $Y = g^x \\bmod p$ for RFC 3526 (`modp2048`/`modp3072`/`modp4096`/`modp1536`), `small_demo`, or `custom` $(p, g)$;\n- `computePub`: deterministically compute $Y = g^x \\bmod p$ from `privKey`;\n- `deriveShared`: validate `peerPub` and compute shared secret $S = Y_{\\text{peer}}^x \\bmod p$;\n- `verifyParams`: test primality of $p$, safe-prime structure $q=(p-1)/2$, generator bounds, and optional public-key subgroup membership. Supports `hex`, `dec`, and `base64` I/O.",
    examples: [
      {
        in: "",
        param: "mode=computePub, group=custom, p=23, g=5, privKey=6, inEnc=dec, outEnc=dec",
        out: "Public Y  : 8",
        desc: "Textbook parameters p=23, g=5, privKey=6 yield Y = 5^6 mod 23 = 8",
        run: {
          dir: "run",
          params: {
            mode: "computePub",
            group: "custom",
            p: "23",
            g: "5",
            privKey: "6",
            inEnc: "dec",
            outEnc: "dec",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "mode=deriveShared, group=custom, p=23, g=5, privKey=6, peerPub=19, inEnc=dec, outEnc=dec",
        out: "Shared S  : 2",
        desc: "With peer public key Y_B = 5^15 mod 23 = 19, shared secret is S = 19^6 mod 23 = 2",
        run: {
          dir: "run",
          params: {
            mode: "deriveShared",
            group: "custom",
            p: "23",
            g: "5",
            privKey: "6",
            peerPub: "19",
            inEnc: "dec",
            outEnc: "dec",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "mode=verifyParams, group=small_demo",
        out: "Verdict      : PASS",
        desc: "Verifies the 128-bit educational safe-prime group p = 2q + 1 and g = 2",
        run: {
          dir: "run",
          params: {
            mode: "verifyParams",
            group: "small_demo",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Never use the raw Diffie-Hellman integer $S$ directly as a block cipher key; derive fixed-length session keys through `HKDF` or `SM3-KDF`.",
      "Primes smaller than 2048 bits are vulnerable to precomputed number-field sieve attacks (Logjam); use `modp2048` (Group 14) or higher for modern interoperability.",
      "Always reject degenerate peer public values `0`, `1`, and `p - 1` before exponentiation.",
    ],
    aka: [
      "Classic DH", "Diffie-Hellman", "Finite Field DH", "MODP Diffie-Hellman", "FFC Key Exchange",
      "RFC 3526", "Group 14", "modp2048", "modp3072", "modp4096",
      "modp1536", "DH Key Agreement", "Classic Diffie-Hellman", "Modular Exponentiation DH",
    ],
  },
};
