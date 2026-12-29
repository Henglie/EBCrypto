/*
 * edu-en-gap-asym.en.js — English educational cards for all 55 remaining
 * asymmetric cryptography, signature, PKI, and homomorphic operations.
 * Pure data module: no imports, no side effects.
 */
export default {
  rsaGenKeyPair: {
    what: "RSA Key Pair Generator creates a local RSA modulus, exponent pair, CRT components, and PEM/DER/JWK exports directly in the browser with no network transmission.",
    principle:
      "RSA chooses two distinct large random primes $p$ and $q$ verified with Miller-Rabin primality testing, forms the modulus $n = p \\cdot q$ and Euler totient $\\varphi(n) = (p - 1)(q - 1)$, pairs them with an odd public exponent $e$ (commonly $65537$, satisfying $\\gcd(e, \\varphi(n)) = 1$), and computes the private exponent $d = e^{-1} \\bmod \\varphi(n)$.\n\n" +
      "For fast Chinese Remainder Theorem (CRT) decryption and signing, it also derives $d_p = d \\bmod (p - 1)$, $d_q = d \\bmod (q - 1)$, and $q_{\\mathrm{inv}} = q^{-1} \\bmod p$, runs an internal consistency self-check (primality, $n = p \\cdot q$, $e \\cdot d \\equiv 1 \\pmod{\\varphi(n)}$, and encrypt/decrypt roundtrip), and serializes ASN.1 DER/PEM structures per ITU-T X.690, RFC 8017, RFC 5208, and RFC 5280.\n\n" +
      "Security sizing: `512`-bit and `1024`-bit moduli are practically factorable and intended strictly for classroom demos; real deployments require at least `2048` bits.",
    formulas: [
      {
        tex: "n = p \\cdot q, \\quad e \\cdot d \\equiv 1 \\pmod{(p - 1)(q - 1)}",
        caption: "Core RSA modulus and modular inverse relationship between public and private exponents",
      },
      {
        tex: "d_p = d \\bmod (p - 1), \\quad d_q = d \\bmod (q - 1), \\quad q_{\\mathrm{inv}} = q^{-1} \\bmod p",
        caption: "PKCS#1 CRT private key parameters for accelerated modular exponentiation",
      },
    ],
    usage:
      "Leave the main input empty, select `bits` (`512`, `1024`, `2048`, `3072`, or `4096`), set odd public exponent `e` (default `65537`), choose text `pemType` (`pkcs1`, `pkcs8`, or `spki`), and choose download bundle `dlFormat` (`pem`, `pem+der`, `pem+jwk`, or `pem+der+jwk`). Outputs decimal parameters, PEM text, and separate private/public download artifacts.",
    examples: [
      {
        in: "(no input)",
        param: "bits=512, e=65537, pemType=pkcs1, dlFormat=pem",
        out: "RSA-512 keypair (e = 65537) with decimal n, e, d, p, q, dp, dq, qinv + -----BEGIN RSA PRIVATE KEY----- PEM block",
        desc: "Generates a fresh random 512-bit teaching RSA key pair with PKCS#1 PEM output",
      },
    ],
    tips: [
      "Always check the bit length of `n` in CTF challenges: 512-bit or smaller moduli can often be factored quickly, whereas 2048-bit keys indicate structural/protocol attacks (small `e`, shared primes, leaked `dp`/`dq`).",
      "If a challenge gives `(n, e, d)` without primes, factor `n` using the probabilistic power-of-two extraction on $e \\cdot d - 1 = k \\cdot \\varphi(n)$.",
      "Distinguish PEM headers carefully: `RSA PRIVATE KEY` is PKCS#1, `PRIVATE KEY` is PKCS#8, and `PUBLIC KEY` is X.509 SPKI.",
    ],
    aka: [
      "RSA key pair generator", "RSA keygen", "generate RSA keys", "PKCS#1 keygen",
      "PKCS#8 RSA key", "openssl genrsa", "openssl genpkey", "RSA 2048 key",
      "RSA public private key", "RSA CRT key generation", "asymmetric keygen", "RFC 8017 keygen",
    ],
  },

  x25519KeyGen: {
    what: "X25519 Key Generation produces a 32-byte Curve25519 Diffie-Hellman private key and its corresponding 32-byte Montgomery u-coordinate public key per RFC 7748.",
    principle:
      "X25519 operates on the Montgomery curve $v^2 = u^3 + 486662 u^2 + u$ over $\\mathbb{F}_{2^{255}-19}$ using only the $u$-coordinate of the base point $G_u = 9$.\n\n" +
      "Before scalar multiplication, the 32-byte little-endian private scalar undergoes RFC 7748 clamping: clearing the lowest 3 bits (`k[0] &= 248`) to ensure multiplication by the cofactor 8, clearing bit 255 (`k[31] &= 127`), and setting bit 254 (`k[31] |= 64`) to guarantee constant-time ladder bounds and subgroup safety.",
    formulas: [
      {
        tex: "\\mathrm{pk} = \\mathrm{X25519}(\\mathrm{clamp}(\\mathrm{sk}), 9) \\in \\{0, 1\\}^{256}",
        caption: "RFC 7748 X25519 public key derivation from clamped 32-byte scalar and base coordinate 9",
      },
    ],
    usage:
      "Optionally enter a 32-byte (64-hex) private key in `priv` for reproducible vectors, or leave `priv` blank to generate a random key pair. Outputs 32-byte hex keys and separate `x25519_priv.hex` / `x25519_pub.hex` downloads.",
    examples: [
      {
        in: "",
        param: "priv=77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a",
        out: "8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a",
        desc: "Reproduces RFC 7748 Section 6.1 Alice public key from her 32-byte private scalar",
        run: { dir: "run", params: { priv: "77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a" }, match: "contains" },
      },
    ],
    tips: [
      "X25519 public keys are always 32 raw bytes (`u`-coordinate only); there is no `04` uncompressed prefix or `y`-coordinate.",
      "Do not reuse X25519 keys directly as Ed25519 signing keys: although Curve25519 and Edwards25519 are birationally equivalent, their clamping and key formats differ.",
      "Standard reference: IETF RFC 7748 Section 5 & Section 6.1.",
    ],
    aka: [
      "X25519 key generation", "X25519 keygen", "Curve25519 key pair", "RFC 7748 keygen",
      "X25519 public key", "Montgomery curve key", "ECDH Curve25519 key", "clamped scalar X25519",
      "X25519 private key", "Curve25519 base point 9",
    ],
  },

  x25519SharedFromPub: {
    what: "X25519 Shared Secret (Private + Peer Public) computes the 32-byte Curve25519 Diffie-Hellman shared secret from your local private key and a peer's public key.",
    principle:
      "In real-world ECDH (RFC 7748 Section 6.2), each participant holds only their own clamped private scalar $a$ and receives the peer's public $u$-coordinate $P_B = \\mathrm{X25519}(b, 9)$. Both sides compute the identical 32-byte shared coordinate $K = \\mathrm{X25519}(a, P_B) = \\mathrm{X25519}(b, P_A)$.\n\n" +
      "Raw Diffie-Hellman outputs have slight structural bias and should be passed through a KDF such as HKDF-SHA256 before being used as a symmetric encryption key.",
    formulas: [
      {
        tex: "K = \\mathrm{X25519}(a, P_B) = \\mathrm{X25519}(b, P_A)",
        caption: "Symmetric Curve25519 Diffie-Hellman shared secret derivation",
      },
    ],
    usage:
      "Enter your 32-byte (64-hex) private key in `priv` and the peer's 32-byte (64-hex) public key in `pub`, then run to obtain the 32-byte shared secret `K` in hex.",
    examples: [
      {
        in: "",
        param: "priv=77076d0a...92c2a (Alice), pub=de9edb7d...82b4f (Bob)",
        out: "4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742",
        desc: "Derives the exact RFC 7748 Section 6.1 shared secret `K` from Alice's private key and Bob's public key",
        run: {
          dir: "run",
          params: {
            priv: "77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a",
            pub: "de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "If the peer supplies a low-order point such as `00...00` or `0100...00`, X25519 produces the all-zero shared secret; production protocols must check for an all-zero output.",
      "Compare this output with the two-private-key simulation op (`x25519Shared`) to confirm identical derivation.",
      "Never feed raw `K` directly into AES or ChaCha20 in production; extract and expand via HKDF.",
    ],
    aka: [
      "X25519 shared secret", "X25519 ECDH", "Curve25519 key agreement", "RFC 7748 shared secret",
      "X25519 derive key", "X25519 from public key", "Montgomery ECDH", "Diffie-Hellman X25519",
      "Curve25519 shared key", "X25519 key exchange",
    ],
  },

  rsaCrt: {
    what: "Chinese Remainder Theorem (CRT) Solver reconstructs the unique integer $x \\bmod M$ satisfying a system of simultaneous congruences $x \\equiv r_i \\pmod{m_i}$ over pairwise coprime moduli.",
    principle:
      "Given residues $r_1, \\dots, r_k$ and pairwise coprime moduli $m_1, \\dots, m_k$, let $M = \\prod_{i=1}^k m_i$ and $M_i = M / m_i$. Since $\\gcd(M_i, m_i) = 1$, each $M_i$ has a modular inverse $t_i = M_i^{-1} \\bmod m_i$.\n\n" +
      "The unique solution modulo $M$ is $x \\equiv \\sum_{i=1}^k r_i M_i t_i \\pmod{M}$. In RSA cryptanalysis, CRT powers Hastad's broadcast attack (combining $c_i \\equiv m^e \\pmod{n_i}$ across $e$ coprime moduli to recover $m^e$ over $\\mathbb{Z}$) as well as fast RSA-CRT decryption.",
    formulas: [
      {
        tex: "x \\equiv \\sum_{i=1}^{k} r_i \\, M_i \\, (M_i^{-1} \\bmod m_i) \\pmod{M}, \\quad M = \\prod_{i=1}^{k} m_i",
        caption: "Constructive Chinese Remainder Theorem formula for pairwise coprime moduli",
      },
    ],
    usage:
      "Enter comma-separated residues `r1, r2, ...` in the first line (or `residues` slot) and comma-separated coprime moduli `m1, m2, ...` in the second line (or `moduli` slot). Outputs $M$, the unique solution $x$, and per-equation verification.",
    examples: [
      {
        in: "2,3,2\n3,5,7",
        param: "residues=2,3,2, moduli=3,5,7",
        out: "x = 23",
        desc: "Classic Sunzi Suanjing congruence system yielding $x = 23 \\pmod{105}$",
        run: { dir: "run", params: {}, match: "contains" },
      },
    ],
    tips: [
      "For Hastad's broadcast attack with $e = 3$ and three ciphertexts $(c_1, n_1), (c_2, n_2), (c_3, n_3)$, solve CRT here to get $m^3$ and take the exact integer cube root in `rsaSmallE` or `bigCalc`.",
      "CRT requires pairwise coprime moduli (`gcd(m_i, m_j) = 1`); if two RSA moduli share a prime factor, run `gcd` first to factor both moduli directly.",
      "Always inspect the verification block to confirm every $x \\bmod m_i = r_i$ holds.",
    ],
    aka: [
      "Chinese Remainder Theorem", "CRT solver", "Sunzi theorem", "simultaneous congruences",
      "Hastad broadcast CRT", "modular system solver", "coprime congruences", "RSA CRT solver",
      "Garner CRT", "remainder system",
    ],
  },

  pemToJwk: {
    what: "PEM to JWK converts RSA and EC private or public keys in PEM (or DER hex) format into RFC 7517 / RFC 7518 JSON Web Key (JWK) objects.",
    principle:
      "JWK encodes asymmetric key components as unpadded base64url strings (RFC 4648 Section 5). For RSA keys (`kty: \"RSA\"`), the converter extracts `n`, `e`, and—for private keys—`d`, `p`, `q`, `dp`, `dq`, and `qi` from PKCS#1 (RFC 8017), PKCS#8 (RFC 5208), or SPKI (RFC 5280).\n\n" +
      "For elliptic-curve keys (`kty: \"EC\"`), it parses SEC 1 (RFC 5915), PKCS#8, or SPKI, maps curve OIDs to `P-256`, `P-384`, `P-521` (RFC 5480), or `secp256k1` (RFC 8812 Section 3.2), derives $(x, y) = d \\cdot G$ if a private key omits its embedded public point, and cross-checks $n = p \\cdot q$ or $d \\cdot G = (x, y)$.",
    formulas: [
      {
        tex: "(x, y) = d \\cdot G \\pmod{p_{\\mathrm{curve}}}, \\quad \\mathrm{b64url}(v) = \\mathrm{Base64URL}(\\mathrm{BE}(v))",
        caption: "EC public point verification and fixed-width big-endian base64url JWK encoding",
      },
    ],
    usage:
      "Paste a PEM private or public key (PKCS#1, PKCS#8, SEC 1, or SPKI) into the input box and run. Outputs the formatted JWK JSON, modulus/coordinate hex diagnostics, self-check results, and a `.jwk` download file.",
    examples: [
      {
        in: "-----BEGIN PRIVATE KEY-----\nMIIBVAIBADANBgkqhkiG9w0BAQEFAASCAT4wggE6AgEAAkEAgHn4xT245EtQO1Hs\nN0KvWdYlomi+ZhCpHI4ORW64E06Piw5hNyN36gZdvFJBNVUCE/wp8YRzLqglc9+S\ngRrWUwIDAQABAkA/oyr0GCSTADMXjvagUKmmqAowLg3RZIM/n6W2Aqeu98meTu4T\n7WYytA3q1h8F25w5glridoJgleoB7sgOwMRhAiEAh6zeihQyeWnrjuTxhMOdpHor\ntK7Wicpyzx3caAuyNrsCIQDyarawvW9gYeYXk3pV7KwKXJTqIG09GiOu8ibbzk+B\nSQIgNph1pJKkDP92brXqCka9NOaEl9yTMDdrI7UccDHksOkCIQDjdzy7tNVodBRK\ndQjqzWxVQLA+zHSUTA3Fn9TUlc9GeQIgLmP5A7cwBg0FEgD21ztTukeB1kbjQkaq\nqZSaMx7wyPI=\n-----END PRIVATE KEY-----",
        param: "no parameters",
        out: "\"kty\": \"RSA\"",
        desc: "Parses a 512-bit PKCS#8 RSA private key PEM into an RFC 7518 JWK object with CRT fields",
        run: { dir: "run", params: {}, match: "contains" },
      },
    ],
    tips: [
      "JWK coordinates (`x`, `y`, `d`, `n`, `e`) use unpadded base64url (`-` and `_`, no `=`), never raw hex.",
      "Watch the self-check line (`n = p*q` or `d*G = (x,y)`): mismatched values reveal tampered or corrupted key blobs.",
      "For `secp256k1`, JWK uses `\"crv\": \"secp256k1\"` per RFC 8812.",
    ],
    aka: [
      "PEM to JWK", "PEM JWK converter", "JSON Web Key converter", "RFC 7517 converter",
      "RFC 7518 JWK", "PKCS#8 to JWK", "PKCS#1 to JWK", "SPKI to JWK",
      "SEC1 EC to JWK", "export JWK from PEM",
    ],
  },

  jwkToPem: {
    what: "JWK to PEM converts RSA and EC JSON Web Keys (RFC 7517 / RFC 7518) back into ASN.1 DER-encoded PEM blocks compatible with OpenSSL and standard PKI tools.",
    principle:
      "The converter decodes base64url integers (`n`, `e`, optional `d`, `p`, `q`, `dp`, `dq`, `qi` for RSA; `crv`, `x`, `y`, optional `d` for EC) and serializes standard ASN.1 DER structures.\n\n" +
      "For RSA private keys, it derives missing CRT values ($d_p = d \\bmod (p - 1)$, $d_q = d \\bmod (q - 1)$, $q_{\\mathrm{inv}} = q^{-1} \\bmod p$) and emits both PKCS#1 (`RSA PRIVATE KEY`) and PKCS#8 (`PRIVATE KEY`). For EC private keys, it computes $(x, y) = d \\cdot G$ if omitted and emits both SEC 1 (`EC PRIVATE KEY`) and PKCS#8 (`PRIVATE KEY`). Public JWKs emit X.509 SPKI (`PUBLIC KEY`).",
    usage:
      "Paste a JWK JSON object (`kty: \"RSA\"` or `\"EC\"`) and run. Outputs the corresponding PEM blocks and downloadable `.pem` files.",
    examples: [
      {
        in: "{\"kty\":\"EC\",\"crv\":\"P-256\",\"x\":\"YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y\",\"y\":\"eQP-EAi4vJmkGunpVii8ZPLxsgwtfp9Rd6PClNRGIpk\",\"d\":\"ya-p2EW6dRZrXCFXZ7HWk05Qw9s26JsSe4piKxIPZyE\"}",
        param: "no parameters",
        out: "-----BEGIN EC PRIVATE KEY-----",
        desc: "Converts the RFC 6979 P-256 JWK into both SEC 1 and PKCS#8 PEM blocks",
        run: { dir: "run", params: {}, match: "contains" },
      },
    ],
    tips: [
      "RSA private JWKs containing only `(n, e, d)` without `p` and `q` cannot be serialized into PKCS#1/PKCS#8 DER without factoring `n` first.",
      "Even if an EC private JWK omits `x` and `y`, the tool computes $d \\cdot G$ automatically to populate the public point.",
      "Legacy OpenSSL commands expect `RSA PRIVATE KEY` or `EC PRIVATE KEY`, while `openssl pkey` accepts `PRIVATE KEY` (PKCS#8).",
    ],
    aka: [
      "JWK to PEM", "JSON Web Key to PEM", "JWK to PKCS#8", "JWK to PKCS#1",
      "JWK to SPKI", "JWK to OpenSSL PEM", "EC JWK to SEC1", "RSA JWK export PEM",
      "RFC 7517 to PEM", "convert JWK private key",
    ],
  },

  sshHostKeyParse: {
    what: "SSH Public Key Parser decodes OpenSSH `authorized_keys`, `known_hosts`, RFC 4716 SSH2 blocks, or raw base64 blobs into algorithm parameters and `ssh-keygen`-compatible fingerprints.",
    principle:
      "OpenSSH public key payloads use the RFC 4251 Section 5 binary wire encoding: length-prefixed strings and big-endian MPInt values. The parser identifies `ssh-rsa` ($e, n$), `ssh-ed25519` (32-byte point $A$), `ecdsa-sha2-nistp256`/`384`/`521` (curve + point), `ssh-dss` ($p, q, g, y$), and FIDO `sk-*` variants.\n\n" +
      "Fingerprints are computed directly over the raw binary key blob (excluding hostnames and comments): unpadded base64 SHA-256 (`SHA256:...`, matching `ssh-keygen -lf`) and colon-separated lowercase hex MD5 (`MD5:...`, matching `ssh-keygen -E md5 -lf`).",
    usage:
      "Paste an `authorized_keys` line, `known_hosts` entry (including `@revoked` or `@cert-authority` prefixes), RFC 4716 `---- BEGIN SSH2 PUBLIC KEY ----` block, or bare base64 blob and run.",
    examples: [
      {
        in: "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIK/qogyXzVE4dZH7BEUErGYJ+ecdfryPGRu9Pav+SPMw demo@host",
        param: "no parameters",
        out: "SHA256:Xje16V8UER2L9XsqrCf8GbrEp4vuMdCFqcOncOIAA1M",
        desc: "Decodes an OpenSSH Ed25519 public key line and verifies its SHA-256 and MD5 fingerprints",
        run: { dir: "run", params: {}, match: "contains" },
      },
    ],
    tips: [
      "In forensic challenges with `known_hosts` or `authorized_keys`, match the `SHA256:` fingerprint against `ssh-keyscan` logs; comments at the end of a line are untrusted.",
      "An `ssh-rsa` key blob exposes `e` (typically `0x010001`) and `n` hex directly for further RSA analysis.",
      "SSH certificates (`*-cert-v01@openssh.com`) have a different binary format and are explicitly rejected.",
    ],
    aka: [
      "SSH public key parser", "authorized_keys parser", "known_hosts parser", "ssh-keygen fingerprint",
      "SSH host key", "RFC 4253 key parser", "RFC 4716 SSH2 key", "ssh-ed25519 parser",
      "ssh-rsa modulus extract", "OpenSSH key decoder",
    ],
  },

  sm2Cipher: {
    what: "SM2 Cipher performs bidirectional SM2 elliptic-curve public-key encryption (`encode`) and private-key decryption (`decode`) over the 256-bit curve `sm2p256v1` per GB/T 32918.4-2016.",
    principle:
      "Encryption selects random $k \\in [1, n-1]$, computes the ephemeral curve point $C_1 = [k]G = (x_1, y_1)$ and shared point $(x_2, y_2) = [k]P_B$, derives a keystream $t = \\mathrm{KDF}_{\\mathrm{SM3}}(x_2 \\parallel y_2, \\mathrm{len}(M))$, encrypts $C_2 = M \\oplus t$, and computes the integrity tag $C_3 = \\mathrm{SM3}(x_2 \\parallel M \\parallel y_2)$.\n\n" +
      "Decryption computes $(x_2, y_2) = [d_B]C_1$ using the receiver's private key $d_B$, recovers $M' = C_2 \\oplus t$, and rejects any ciphertext whose recomputed $C_3$ does not match. Both standard orders (`C1||C3||C2` from GB/T 32918.4 and `C1||C2||C3` from GM/T 0009-2023) and compressed-prefix vs raw `x||y` `C1` encodings are supported.",
    formulas: [
      {
        tex: "C_1 = [k]G, \\quad (x_2, y_2) = [k]P_B = [d_B]C_1, \\quad C_2 = M \\oplus \\mathrm{KDF}(x_2 \\parallel y_2), \\quad C_3 = \\mathrm{SM3}(x_2 \\parallel M \\parallel y_2)",
        caption: "GB/T 32918.4 SM2 public-key encryption and SM3 integrity tag equations",
      },
    ],
    usage:
      "Select `encode` to encrypt plaintext using the recipient's 32-byte hex coordinates `pubX` and `pubY`, choosing `format` (`c1c3c2` or `c1c2c3`), `dataEnc`, and `outEnc`. Select `decode` to decrypt ciphertext using `privKey`, matching `c1Encoding` (`04` for 65-byte `04||x||y`, or `xy` for 64-byte raw coordinates) and `format`.",
    examples: [
      {
        in: "04b93d9e317de56737075d24e74932dfd6da3b094fb563a800f6ae8bcc498e41166fb705c5a7453266b583f4ac9cfb2a7c6b9016188638dc68a7424122aaa1de86cb1691dfc4fcb4618e93cacba2d9ffcf543bc7a24a6130460f9577219ff1ba0b091f345c17",
        param: "dir=decode, privKey=bd4257...2257ae, c1Encoding=04, format=c1c3c2",
        out: "hello",
        desc: "Decrypts an SM2 `C1||C3||C2` ciphertext, verifies its SM3 `C3` tag, and recovers `hello`",
        run: {
          dir: "decode",
          params: {
            privKey: "bd4257d145febe076cb9ad31c375ca1dd1e3e351533d32fa76aff292db2257ae",
            c1Encoding: "04",
            format: "c1c3c2",
          },
          match: "exact",
        },
      },
    ],
    tips: [
      "Uncompressed SM2 ciphertexts typically begin with `04` (65-byte `C1`), followed by 32-byte `C3` and variable-length `C2` (or `C2` before `C3` in older GM/T 0009-2023 ordering).",
      "If decryption fails with a `C3` mismatch, try switching `format` between `c1c3c2` and `c1c2c3` before suspecting a wrong private key.",
      "Reusing ephemeral `k` across two encryptions under the same public key repeats the KDF keystream `t`, allowing known-plaintext XOR recovery of the other message (though unlike signature `k` reuse, encryption `k` reuse does not leak `d_B`).",
    ],
    aka: [
      "SM2 cipher", "SM2 encrypt", "SM2 decrypt", "GB/T 32918.4",
      "sm2p256v1 encryption", "SM2 C1C3C2", "SM2 C1C2C3", "SM2 asymmetric encryption",
      "Chinese national standard ECC", "SM2 public key decryption",
    ],
  },

  sm2Verify: {
    what: "SM2 Verify validates an SM2 digital signature `(r, s)` against a message, signer's user identifier `ID_A`, and public key `(pubX, pubY)` per GB/T 32918.2-2016.",
    principle:
      "The verifier computes the user identity hash $Z_A = \\mathrm{SM3}(\\mathrm{ENTL}_A \\parallel \\mathrm{ID}_A \\parallel a \\parallel b \\parallel x_G \\parallel y_G \\parallel x_A \\parallel y_A)$ and message digest $e = \\mathrm{SM3}(Z_A \\parallel M)$.\n\n" +
      "After checking $r, s \\in [1, n - 1]$, it computes $t = (r + s) \\bmod n$ (requiring $t \\neq 0$), evaluates the curve point $(x_1, y_1) = [s]G + [t]P_A$, and verifies $R = (e + x_1) \\bmod n \\stackrel{?}{=} r$.",
    formulas: [
      {
        tex: "Z_A = \\mathrm{SM3}(\\mathrm{ENTL}_A \\parallel \\mathrm{ID}_A \\parallel a \\parallel b \\parallel x_G \\parallel y_G \\parallel x_A \\parallel y_A), \\quad e = \\mathrm{SM3}(Z_A \\parallel M)",
        caption: "GB/T 32918.2 SM2 user-binding hash ZA and message representative e",
      },
      {
        tex: "t = (r + s) \\bmod n \\neq 0, \\quad (x_1, y_1) = [s]G + [t]P_A, \\quad (e + x_1) \\bmod n \\stackrel{?}{=} r",
        caption: "SM2 signature verification equation over sm2p256v1",
      },
    ],
    usage:
      "Enter the original message in the main input (matching `dataEnc`), provide 32-byte hex `pubX`, `pubY`, `r`, `s`, and matching `ida` (default `1234567812345678`), then run.",
    examples: [
      {
        in: "message",
        param: "pubX=0f916b...d715a6, pubY=2f4675...4647ec, ida=1234567812345678, r=ddd141..., s=fbacff...",
        out: "✓",
        desc: "Verifies a valid SM2 signature over `message` under the standard default `ID_A`",
        run: {
          dir: "run",
          params: {
            pubX: "0f916bde24dbd2a2de4a16f0f29ea9b3c8a01290bc9270214d59f58561d715a6",
            pubY: "2f46757c660d0308de397566e4b2c9bd5b0480e4a652a2d91871dd78cd4647ec",
            ida: "1234567812345678",
            r: "ddd1419e5031547557f2b58852cb986af77989a02fb5c89abc00ac8feb7c9e84",
            s: "fbacffb0782d70b15e1e23b7439d3081cc6bc9ed27136ddf1d8038aa95294a12",
            dataEnc: "utf8",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "SM2 binds `ID_A` into `Z_A`; using the wrong `ID_A` (such as empty string vs `1234567812345678`) causes verification to fail even with the right key and signature.",
      "If you receive a `130`-hex uncompressed public key starting with `04`, drop the `04` prefix and split the remaining 128 hex characters evenly into `pubX` and `pubY`.",
      "When signature verification fails in a CTF, check `dataEnc` (`utf8` vs `hex`), trailing newlines, and `ida` first.",
    ],
    aka: [
      "SM2 verify", "SM2 signature verification", "GB/T 32918.2", "SM2 ZA verify",
      "sm2p256v1 verify", "SM2 digital signature check", "verify SM2 r s", "SM2 check signature",
      "GM/T 0003.2 verify", "SM2 authentication",
    ],
  },

  sm2KeyExchange: {
    what: "SM2 Key Exchange simulates the GB/T 32918.3-2016 two-party authenticated elliptic-curve key agreement protocol, producing ephemeral points `R_A`/`R_B`, shared key `K`, and key confirmation tags `S1`/`S2`.",
    principle:
      "Each side generates an ephemeral key pair $R_A = [r_A]G$ and $R_B = [r_B]G$ and computes the identity digests $Z_A, Z_B$. Using non-linear point masking $t_A = (d_A + \\bar{x}_1 \\cdot r_A) \\bmod n$ and $U = [h \\cdot t_A](P_B + [\\bar{x}_2]R_B)$ (where $\\bar{x} = 2^w + (x \\mathbin{\\&} (2^w - 1))$ and $w = 127$ for 256-bit curves), both parties obtain the identical shared point $(x_U, y_U)$.\n\n" +
      "An SM3-based KDF stretches $x_U \\parallel y_U \\parallel Z_A \\parallel Z_B$ to `klen` bits (1..65536), and confirmation tags $S_1, S_2$ authenticate both peers against man-in-the-middle tampering.",
    formulas: [
      {
        tex: "t_A = (d_A + \\bar{x}_1 r_A) \\bmod n, \\quad U = [h \\cdot t_A](P_B + [\\bar{x}_2]R_B), \\quad K = \\mathrm{KDF}(x_U \\parallel y_U \\parallel Z_A \\parallel Z_B, k_{\\mathrm{len}})",
        caption: "GB/T 32918.3 SM2 key agreement shared point and KDF derivation",
      },
    ],
    usage:
      "Leave the main input empty and enter 32-byte hex private keys `privKey` ($d_A$) and `privKeyB` ($d_B$), identifiers `ida` and `idaB`, and desired bit length `klen` (default `128`). Because ephemeral scalars `r_A, r_B` are generated internally at random, each run yields fresh ephemeral points and session key.",
    examples: [
      {
        in: "(no input)",
        param: "privKey=6fcba2ef... (32B hex), privKeyB=5e35d7d3... (32B hex), klen=128",
        out: "R_A=04..., R_B=04..., K(128bit)=..., S1=..., S2=...",
        desc: "Simulates a full SM2 key agreement exchange producing ephemeral points, 128-bit session key, and S1/S2 confirmation tags",
      },
    ],
    tips: [
      "`ID_A` and `ID_B` affect both `Z_A`/`Z_B` inside the KDF and the confirmation hashes `S1`/`S2`; even a single-byte ID mismatch alters `K`.",
      "`klen` is specified in bits (1..65536); `128` bits produces 16 bytes (32 hex chars) suitable for SM4 or AES-128.",
      "Standard reference: GB/T 32918.3-2016 (Public Key Cryptographic Algorithm SM2 Based on Elliptic Curves — Part 3: Key Exchange Protocol).",
    ],
    aka: [
      "SM2 key exchange", "SM2 key agreement", "GB/T 32918.3", "SM2 KEX",
      "SM2 S1 S2 confirmation", "SM2 session key", "sm2p256v1 key exchange", "SM2 KDF",
      "authenticated ECDH SM2", "GM/T 0003.3 key exchange",
    ],
  },

  sm9KeyGen: {
    what: "SM9 Key Generation derives the complete Identity-Based Cryptography (IBC) master and user key pairs for both signing and encryption under GB/T 38635-2020.",
    principle:
      "SM9 operates over a 256-bit Barreto-Naehrig (BN) pairing curve with bilinear pairing $e: \\mathbb{G}_1 \\times \\mathbb{G}_2 \\to \\mathbb{G}_T$. The Key Generation Center (KGC) chooses master signing key $k_s \\in [1, N-1]$ and master encryption key $k_e \\in [1, N-1]$, publishing master public points $P_{\\mathrm{pub\\text{-}s}} = [k_s]g_2 \\in \\mathbb{G}_2$ and $P_{\\mathrm{pub\\text{-}e}} = [k_e]g_1 \\in \\mathbb{G}_1$.\n\n" +
      "A user's identity string `uid` (such as an email address) acts directly as their public key. The KGC derives private keys using $t_1 = (H_1(\\mathrm{uid} \\parallel \\mathrm{hid}, N) + k) \\bmod N$ and $t_2 = k \\cdot t_1^{-1} \\bmod N$: signing private key $d_A = [t_2]g_1$ (`hid=01`, 65B uncompressed $\\mathbb{G}_1$) and encryption private key $d_B = [t_2]g_2$ (`hid=03`, 129B uncompressed $\\mathbb{G}_2$).",
    formulas: [
      {
        tex: "t_1 = (H_1(\\mathrm{uid} \\parallel \\mathrm{hid}, N) + k) \\bmod N, \\quad t_2 = k \\cdot t_1^{-1} \\bmod N, \\quad d_A = [t_2]g_1",
        caption: "GB/T 38635 SM9 user signing private key derivation from KGC master secret k",
      },
    ],
    usage:
      "Specify the user identifier `uid` (default `Alice`). Optionally provide 32-byte hex `ks` and `ke` to reproduce official KAT vectors deterministically, or leave them blank to generate fresh random KGC master keys.",
    examples: [
      {
        in: "",
        param: "uid=Alice, ks=000130e7...2dc5f4, ke=0001edee...de1c22",
        out: "04a5702f05cf1315305e2d6eb64b0deb923db1a0bcf0caff90523ac8754aa6982078559a844411f9825c109f5ee3f52d720dd01785392a727bb1556952b2b013d3",
        desc: "Reproduces Alice's GB/T 38635 Appendix A user signing private key `dA` from fixed master secrets",
        run: {
          dir: "run",
          params: {
            uid: "Alice",
            ks: "000130E78459D78545CB54C587E02CF480CE0B66340F319F348A1D5B1F2DC5F4",
            ke: "0001EDEE3778F441F8DEA3D9FA0ACC4E07EE36C93F9A08618AF4AD85CEDE1C22",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Notice the group swap between signing and encryption: signing master public key is in $\\mathbb{G}_2$ (129B) and user private key is in $\\mathbb{G}_1$ (65B); encryption is reversed.",
      "If a CTF gives you `ks` or `ke` and a target `uid`, run this tool with those fixed master keys to derive the user's private key directly.",
      "Standard reference: GB/T 38635.2-2020 / GB/T 38635.4-2020 (ISO/IEC 14888-3 / 18033-5).",
    ],
    aka: [
      "SM9 keygen", "SM9 key generation", "SM9 IBC", "GB/T 38635",
      "SM9 KGC", "identity-based cryptography SM9", "SM9 master key", "SM9 user key derivation",
      "BN curve IBC", "SM9 signing key",
    ],
  },

  sm9Sign: {
    what: "SM9 Sign produces an identity-based digital signature `(h, S)` over a message using the system's signing master public key `Ppub_s` and the signer's $\\mathbb{G}_1$ private key `dA` per GB/T 38635.2-2020.",
    principle:
      "Signing evaluates the pairing $g = e(g_1, P_{\\mathrm{pub\\text{-}s}}) \\in \\mathbb{G}_T$, picks $r \\in [1, N-1]$, raises $w = g^r$, hashes $h = H_2(M \\parallel w, N)$, and computes the signature point $S = [(r - h) \\bmod N] d_A \\in \\mathbb{G}_1$ (retrying if $r - h \\equiv 0 \\pmod N$).\n\n" +
      "The signature consists of the 32-byte scalar `h` and the 65-byte uncompressed $\\mathbb{G}_1$ point `S` (`04||x||y`). Fixing `fixedR` makes the signature deterministic for KAT reproduction.",
    formulas: [
      {
        tex: "w = e(g_1, P_{\\mathrm{pub\\text{-}s}})^r, \\quad h = H_2(M \\parallel w, N), \\quad S = [(r - h) \\bmod N]d_A",
        caption: "GB/T 38635.2 SM9 identity-based signature generation equations",
      },
    ],
    usage:
      "Enter the message in the main input, supply `masterPub` (`Ppub_s`, 129B $\\mathbb{G}_2$ hex), `userPriv` (`dA`, 65B $\\mathbb{G}_1$ hex), `uid`, `hid` (default `01`), and optional `fixedR` for KAT reproduction.",
    examples: [
      {
        in: "Chinese IBS standard",
        param: "masterPub=049f64...3216d, userPriv=04a570...b013d3, uid=Alice, hid=01, fixedR=033c86...4b1cbe",
        out: "h = 823c4b21e4bd2dfe1ed92c606653e996668563152fc33f55d7bfbb9bd9705adb",
        desc: "Reproduces the GB/T 38635.2 Appendix A official SM9 signature test vector",
        run: {
          dir: "run",
          params: {
            masterPub: "049f64080b3084f733e48aff4b41b565011ce0711c5e392cfb0ab1b6791b94c40829dba116152d1f786ce843ed24a3b573414d2177386a92dd8f14d65696ea5e3269850938abea0112b57329f447e3a0cbad3e2fdb1a77f335e89e1408d0ef1c2541e00a53dda532da1a7ce027b7a46f741006e85f5cdff0730e75c05fb4e3216d",
            userPriv: "04a5702f05cf1315305e2d6eb64b0deb923db1a0bcf0caff90523ac8754aa6982078559a844411f9825c109f5ee3f52d720dd01785392a727bb1556952b2b013d3",
            uid: "Alice",
            hid: "01",
            fixedR: "033C8616B06704813203DFD00965022ED15975C662337AED648835DC4B1CBE",
            dataEnc: "utf8",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "SM9 signing private keys `dA` are 65-byte $\\mathbb{G}_1$ points (starting with `04`), whereas encryption private keys `dB` are 129-byte $\\mathbb{G}_2$ points.",
      "Reusing or leaking `r` across two signatures allows recovering `dA` linearly, similar to ECDSA nonce reuse.",
      "Always verify `hid` (`01` by standard for signing) matches the value used when `dA` was derived.",
    ],
    aka: [
      "SM9 sign", "SM9 signature", "SM9 IBS", "GB/T 38635.2 sign",
      "SM9 digital signature", "identity-based signature", "SM9 h S", "BN curve signature",
      "SM9 signing tool", "SM9 pairing signature",
    ],
  },

  sm9Verify: {
    what: "SM9 Verify validates an SM9 signature `(h, S)` against a message using only the signing master public key `Ppub_s` and the signer's identifier `uid` (no user certificate required).",
    principle:
      "The verifier computes $g = e(g_1, P_{\\mathrm{pub\\text{-}s}})$, reconstructs the signer's identity public point $P_A = [H_1(\\mathrm{uid} \\parallel \\mathrm{hid}, N)]g_2 + P_{\\mathrm{pub\\text{-}s}} \\in \\mathbb{G}_2$, evaluates $t = g^h$ and $w' = e(S, P_A) \\cdot t$, and checks whether $H_2(M \\parallel w', N) \\stackrel{?}{=} h$.\n\n" +
      "Bilinearity ensures $e(S, P_A) \\cdot g^h = e([(r-h)]d_A, [t_1]g_2) \\cdot g^h = g^{r-h} \\cdot g^h = g^r = w$, authenticating both the message and `uid`.",
    formulas: [
      {
        tex: "P_A = [H_1(\\mathrm{uid} \\parallel \\mathrm{hid}, N)]g_2 + P_{\\mathrm{pub\\text{-}s}}, \\quad w' = e(S, P_A) \\cdot e(g_1, P_{\\mathrm{pub\\text{-}s}})^h, \\quad H_2(M \\parallel w', N) \\stackrel{?}{=} h",
        caption: "GB/T 38635.2 SM9 pairing-based signature verification equation",
      },
    ],
    usage:
      "Enter the signed message in the main input, supply `masterPub` (`Ppub_s`), signer `uid`, `hid` (default `01`), 32-byte hex `sigH`, and 65-byte hex `sigS`, then run.",
    examples: [
      {
        in: "Chinese IBS standard",
        param: "masterPub=049f64...3216d, uid=Alice, hid=01, sigH=823c4b...705adb, sigS=0473bf...9baa05",
        out: "✓",
        desc: "Verifies the official GB/T 38635.2 SM9 signature for `Alice` over `Chinese IBS standard`",
        run: {
          dir: "run",
          params: {
            masterPub: "049f64080b3084f733e48aff4b41b565011ce0711c5e392cfb0ab1b6791b94c40829dba116152d1f786ce843ed24a3b573414d2177386a92dd8f14d65696ea5e3269850938abea0112b57329f447e3a0cbad3e2fdb1a77f335e89e1408d0ef1c2541e00a53dda532da1a7ce027b7a46f741006e85f5cdff0730e75c05fb4e3216d",
            uid: "Alice",
            hid: "01",
            sigH: "823c4b21e4bd2dfe1ed92c606653e996668563152fc33f55d7bfbb9bd9705adb",
            sigS: "0473bf96923ce58b6ad0e13e9643a406d8eb98417c50ef1b29cef9adb48b6d598c856712f1c2e0968ab7769f42a99586aed139d5b8b3e15891827cc2aced9baa05",
            dataEnc: "utf8",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Verification needs no per-user public key point—only `Ppub_s` and the signer's `uid` string.",
      "Changing a single character in the message, `uid`, or `hid` causes $H_2(M \\parallel w', N)$ to diverge from `h`.",
      "Verify `sigS` is 65 bytes (`04||x||y`) or 64 bytes raw `x||y` without extra whitespace.",
    ],
    aka: [
      "SM9 verify", "SM9 signature verification", "GB/T 38635.2 verify", "SM9 IBS verify",
      "identity-based signature verification", "SM9 pairing check", "SM9 verify h S", "BN curve verify",
      "SM9 H2 verification", "SM9 user ID verify",
    ],
  },

  sm9Cipher: {
    what: "SM9 Cipher performs bidirectional identity-based public-key encryption (`encode`, using recipient `uid` + encryption master public key `Ppub_e`) and decryption (`decode`, using user private key `dB` + `uid`) per GB/T 38635.4-2020.",
    principle:
      "Encryption computes the recipient's identity point $Q_B = [H_1(\\mathrm{uid} \\parallel \\mathrm{hid}, N)]g_1 + P_{\\mathrm{pub\\text{-}e}} \\in \\mathbb{G}_1$, draws $r \\in [1, N-1]$, sets $C_1 = [r]Q_B$ (64 bytes raw $x \\parallel y$ without a `04` prefix), computes $w = e(P_{\\mathrm{pub\\text{-}e}}, g_2)^r$, derives $(K_1, K_2) = \\mathrm{KDF}(C_1 \\parallel w \\parallel \\mathrm{uid})$, XORs $C_2 = M \\oplus K_1$, and appends MAC $C_3 = \\mathrm{SM3}(C_2 \\parallel K_2)$.\n\n" +
      "Decryption computes $w' = e(C_1, d_B) = w$, regenerates $(K_1, K_2)$, recovers $M = C_2 \\oplus K_1$, and rejects any ciphertext whose `C3` MAC check fails.",
    formulas: [
      {
        tex: "Q_B = [H_1(\\mathrm{uid} \\parallel \\mathrm{hid}, N)]g_1 + P_{\\mathrm{pub\\text{-}e}}, \\quad C_1 = [r]Q_B, \\quad w = e(P_{\\mathrm{pub\\text{-}e}}, g_2)^r = e(C_1, d_B)",
        caption: "GB/T 38635.4 SM9 identity-based KEM/DEM pairing consistency",
      },
    ],
    usage:
      "Select `encode` to encrypt plaintext with `masterPub` (`Ppub_e`, 65B $\\mathbb{G}_1$), `uid` (default `Bob`), `hid` (`03`), and optional `fixedR`. Select `decode` to decrypt `C1||C3||C2` ciphertext using `userPriv` (`dB`, 129B $\\mathbb{G}_2$) and matching `uid`.",
    examples: [
      {
        in: "Chinese IBE standard",
        param: "dir=encode, masterPub=04787e...57a7b1, uid=Bob, hid=03, fixedR=0000aa...d38e2c, outEnc=hex",
        out: "47a8794599ce42d5475ab140f935240cd55fd346c24a20f9f52cb16ba9a46b3f209797cac6648bdd636360c6011dc1d9ac9fdc60ba2ffd840454e28d96768a27aaa5b38c2cd561dfe37edb1733a87c0e89016dfb637a7acd3a706c6b98c7365a693e67c5127e7ffe09cb47779357315e651042a2",
        desc: "Reproduces the GB/T 38635.4 Appendix A official SM9 IBE encryption vector for `Bob`",
        run: {
          dir: "encode",
          params: {
            masterPub: "04787ed7b8a51f3ab84e0a66003f32da5c720b17eca7137d39abc66e3c80a892ff769de61791e5adc4b9ff85a31354900b202871279a8c49dc3f220f644c57a7b1",
            uid: "Bob",
            hid: "03",
            fixedR: "0000AAC0541779C8FC45E3E2CB25C12B5D2576B2129AE8BB58B29F91E5D38E2C",
            dataEnc: "utf8",
            outEnc: "hex",
          },
          match: "exact",
        },
      },
      {
        in: "47a8794599ce42d5475ab140f935240cd55fd346c24a20f9f52cb16ba9a46b3f209797cac6648bdd636360c6011dc1d9ac9fdc60ba2ffd840454e28d96768a27aaa5b38c2cd561dfe37edb1733a87c0e89016dfb637a7acd3a706c6b98c7365a693e67c5127e7ffe09cb47779357315e651042a2",
        param: "dir=decode, userPriv=049473...eb75c1 (Bob dB), uid=Bob",
        out: "Chinese IBE standard",
        desc: "Decrypts the SM9 `C1||C3||C2` ciphertext using Bob's $\\mathbb{G}_2$ private key and verifies `C3`",
        run: {
          dir: "decode",
          params: {
            userPriv: "0494736acd2c8c8796cc4785e938301a139a059d3537b6414140b2d31eecf41683115bae85f5d8bc6c3dbd9e5342979acccf3c2f4f28420b1cb4f8c0b59a19b1587aa5e47570da7600cd760a0cf7beaf71c447f3844753fe74fa7ba92ca7d3b55f27538a62e7f7bfb51dce08704796d94c9d56734f119ea44732b50e31cdeb75c1",
            uid: "Bob",
          },
          match: "exact",
        },
      },
    ],
    tips: [
      "Unlike SM2 ciphertexts, SM9 `C1` is 64 raw bytes (`x||y`) without a `04` prefix, followed by 32-byte `C3` and `C2`.",
      "`C3` verification failure happens when `uid` differs from encryption, `dB` belongs to another user, or the ciphertext is truncated.",
      "Legacy IDs `sm9Encrypt` and `sm9Decrypt` automatically map to `encode` and `decode` of `sm9Cipher`.",
    ],
    aka: [
      "SM9 cipher", "SM9 encrypt", "SM9 decrypt", "SM9 IBE",
      "GB/T 38635.4", "identity-based encryption", "SM9 C1C3C2", "SM9 pairing encryption",
      "SM9 KDF", "SM9 dB decrypt",
    ],
  },

  blsKeyGen: {
    what: "BLS Key Generation creates a BLS12-381 Boneh-Lynn-Shacham signature key pair (`sk` scalar in `[1, r-1]` and 48-byte compressed $\\mathbb{G}_1$ public key `pk = [sk]G1`) aligned with IETF `draft-irtf-cfrg-bls-signature`.",
    principle:
      "BLS signatures operate over the pairing-friendly BLS12-381 curve in the minimal-pubkey-size profile (`pk` in $\\mathbb{G}_1$, signatures in $\\mathbb{G}_2$), matching Ethereum consensus (`ETH2`).\n\n" +
      "The private key `sk` is a 32-byte scalar modulo the subgroup order $r$; the public key is compressed to 48 bytes (96 hex chars). Leaving `sk` empty generates a fresh random scalar via the unified random source; providing a fixed 32-byte hex `sk` deterministically derives its public key.",
    formulas: [
      {
        tex: "\\mathrm{sk} \\in [1, r - 1], \\quad \\mathrm{pk} = [\\mathrm{sk}]G_1 \\in \\mathbb{G}_1",
        caption: "BLS12-381 minimal-pubkey-size key generation over subgroup order r",
      },
    ],
    usage:
      "Leave the main input empty. Optionally pass a 32-byte hex `sk` for reproducible vectors or leave blank for random generation.",
    examples: [
      {
        in: "",
        param: "sk=0000...0001",
        out: "97f1d3a73197d7942695638c4fa9ac0fc3688c4f9774b905a14e3a3f171bac586c55e83ff97a1aeffb3af00adb22c6bb",
        desc: "Derives the 48-byte compressed BLS12-381 generator $G_1$ for `sk = 1`",
        run: { dir: "run", params: { sk: "0000000000000000000000000000000000000000000000000000000000000001" }, match: "contains" },
      },
    ],
    tips: [
      "Minimal-pubkey-size profile means `pk` is 48 bytes (96 hex chars) and signatures are 96 bytes (192 hex chars).",
      "Zero (`0`) and values $\\ge r$ are strictly rejected rather than silently reduced.",
      "Keys generated under legacy non-RFC-9380 constructions (pre-v0.1.9) are incompatible with this standard BLS12-381 profile.",
    ],
    aka: [
      "BLS keygen", "BLS key generation", "BLS12-381 key pair", "Boneh-Lynn-Shacham key",
      "ETH2 BLS key", "compressed G1 public key", "IETF BLS signature key", "pairing signature keygen",
      "minimal-pubkey-size BLS", "BLS secret key",
    ],
  },

  blsSign: {
    what: "BLS Sign deterministically computes a 96-byte compressed $\\mathbb{G}_2$ signature $\\sigma = [\\mathrm{sk}] \\cdot H(m)$ using RFC 9380 constant-time hash-to-curve.",
    principle:
      "The message is hashed into $\\mathbb{G}_2$ via RFC 9380 `expand_message_xmd(SHA-256)` + simplified SWU + isogeny map + cofactor clearing under the standard ciphersuite `BLS_SIG_BLS12381G2_XMD:SHA-256_SSWU_RO_`.\n\n" +
      "Because `H(m)` produces a point whose discrete logarithm is unknown (preventing rogue/cross-message forgery) and uses no random nonce, signing the same message with the same `sk` always yields the exact same 96-byte signature, enabling algebraic signature aggregation.",
    formulas: [
      {
        tex: "\\sigma = [\\mathrm{sk}] \\cdot H(m) \\in \\mathbb{G}_2, \\quad e(\\sigma, G_1) = e(H(m), \\mathrm{pk})",
        caption: "Deterministic BLS signing equation in G2 and pairing identity",
      },
    ],
    usage:
      "Enter the message to sign in the main input, supply the 32-byte hex private key `sk`, and run to obtain the 96-byte (192-hex) compressed $\\mathbb{G}_2$ signature.",
    examples: [
      {
        in: "hello",
        param: "sk=0000...0001",
        out: "8dbf4d3c426badac1e66421c7d65dc017c05fb7631833f3c9a72f531bedf7995f2309d2fd6831018c83de0c27b6a10c810946937ad15674b2f3976d10f50ae5a66a07f5da23a4f177870702d0dbf8463225a493a8c221032e15d445afeac748a",
        desc: "Signs `hello` deterministically with `sk = 1` under the standard BLS12-381 G2 ciphersuite",
        run: { dir: "run", params: { sk: "0000000000000000000000000000000000000000000000000000000000000001" }, match: "contains" },
      },
    ],
    tips: [
      "BLS signatures are completely deterministic: there is no nonce reuse leak, and identical `(sk, m)` pairs always produce identical signatures.",
      "Do not swap scalar multiplication order: $\\sigma = [\\mathrm{sk}] \\cdot H(m)$ hashes the message to the curve first, then scales by `sk`.",
      "Multiple signatures from different signers can be summed directly into one 96-byte aggregate signature (see `blsAggVerify`).",
    ],
    aka: [
      "BLS sign", "BLS signature", "BLS12-381 sign", "RFC 9380 hash-to-curve",
      "deterministic pairing signature", "compressed G2 signature", "ETH2 signature", "Boneh-Lynn-Shacham sign",
      "short signature BLS", "BLS_SIG_BLS12381G2",
    ],
  },

  blsVerify: {
    what: "BLS Verify checks a single BLS12-381 signature by testing the bilinear pairing equation $e(\\sigma, G_1) \\stackrel{?}{=} e(H(m), \\mathrm{pk})$ after validating `pk` via `KeyValidate`.",
    principle:
      "Before evaluating the pairing, `KeyValidate` (IETF draft Section 2.5) ensures `pk` decodes to a valid $\\mathbb{G}_1$ curve point in the prime-order-$r$ subgroup and is not the point at infinity.\n\n" +
      "Verification then hashes the message to $\\mathbb{G}_2$ with RFC 9380 and checks $e(\\sigma, G_1) = e(H(m), [\\mathrm{sk}]G_1) = e(H(m), G_1)^{\\mathrm{sk}} = e([\\mathrm{sk}]H(m), G_1)$.",
    formulas: [
      {
        tex: "e(\\sigma, G_1) \\stackrel{?}{=} e(H(m), \\mathrm{pk})",
        caption: "Bilinear pairing verification equation for a BLS signature",
      },
    ],
    usage:
      "Enter the original UTF-8 message in the main input, supply 48-byte compressed $\\mathbb{G}_1$ `pk` (96 hex chars) and 96-byte compressed $\\mathbb{G}_2$ `sig` (192 hex chars), then run.",
    examples: [
      {
        in: "hello",
        param: "pk=97f1d3...22c6bb, sig=8dbf4d...ac748a",
        out: "✓",
        desc: "Verifies a valid 96-byte BLS12-381 signature against `hello` and `pk`",
        run: {
          dir: "run",
          params: {
            pk: "97f1d3a73197d7942695638c4fa9ac0fc3688c4f9774b905a14e3a3f171bac586c55e83ff97a1aeffb3af00adb22c6bb",
            sig: "8dbf4d3c426badac1e66421c7d65dc017c05fb7631833f3c9a72f531bedf7995f2309d2fd6831018c83de0c27b6a10c810946937ad15674b2f3976d10f50ae5a66a07f5da23a4f177870702d0dbf8463225a493a8c221032e15d445afeac748a",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Rejecting infinity or off-subgroup public keys in `KeyValidate` prevents trivial signature forgery.",
      "If verification fails, check for trailing newlines in the message or whitespace/hex-length mismatches (`pk` must be 96 hex chars, `sig` 192 hex chars).",
      "For verifying multiple `(pk, msg, sig)` tuples in one pairing check, use `blsAggVerify`.",
    ],
    aka: [
      "BLS verify", "BLS signature verification", "BLS12-381 verify", "KeyValidate BLS",
      "pairing verification", "Boneh-Lynn-Shacham verify", "ETH2 signature verify", "IETF BLS verify",
      "G1 G2 pairing check", "verify BLS sig",
    ],
  },

  blsAggVerify: {
    what: "BLS Aggregate Verify (Basic Scheme) combines $n$ `(pk, msg, sig)` tuples into one aggregate signature $\\sigma_{\\mathrm{agg}} = \\sum \\sigma_i$ and verifies all $n$ signatures in a single multi-pairing check.",
    principle:
      "Using bilinearity, $e(\\sum_{i=1}^n \\sigma_i, G_1) = \\prod_{i=1}^n e(H(m_i), \\mathrm{pk}_i)$. Because signatures sum directly in $\\mathbb{G}_2$, verifying thousands of signatures requires only one final exponentiation instead of $n$.\n\n" +
      "Under the IETF `basic` scheme (draft Section 3.1.1), rogue-key attacks are prevented by requiring all messages $m_i$ to be pairwise distinct (duplicate messages are explicitly rejected) and running `KeyValidate` on every public key.",
    formulas: [
      {
        tex: "\\sigma_{\\mathrm{agg}} = \\sum_{i=1}^{n} \\sigma_i, \\quad e(\\sigma_{\\mathrm{agg}}, G_1) \\stackrel{?}{=} \\prod_{i=1}^{n} e(H(m_i), \\mathrm{pk}_i)",
        caption: "BLS aggregate verification equation over n pairwise-distinct messages",
      },
    ],
    usage:
      "In the main input, place one `<pk_hex> <sig_hex>` pair per line; in `msgs`, place the corresponding messages one per line (must be pairwise distinct and match line count).",
    examples: [
      {
        in: "97f1d3a73197d7942695638c4fa9ac0fc3688c4f9774b905a14e3a3f171bac586c55e83ff97a1aeffb3af00adb22c6bb 8dbf4d3c426badac1e66421c7d65dc017c05fb7631833f3c9a72f531bedf7995f2309d2fd6831018c83de0c27b6a10c810946937ad15674b2f3976d10f50ae5a66a07f5da23a4f177870702d0dbf8463225a493a8c221032e15d445afeac748a\na572cbea904d67468808c8eb50a9450c9721db309128012543902d0ac358a62ae28f75bb8f1c7c42c39a8c5529bf0f4e a900d929498e9b4026f26dd6cb06e7c8b4ad9db84885e502aaa8af9e3e67303522d1fd98ba270ed50074e344b893f02e17a1102d8fbaf7e7224cad542a186776f2011b34579500a452a91dff57894667f4da07acf5f416cbfcea4f99f5fac8e4",
        param: "msgs=hello\\nworld",
        out: "✓",
        desc: "Aggregates and batch-verifies two distinct BLS12-381 signatures in a single pairing check",
        run: { dir: "run", params: { msgs: "hello\nworld" }, match: "contains" },
      },
    ],
    tips: [
      "Duplicate messages are rejected under the `basic` scheme to block rogue-key cancellation attacks (`pk_rogue = [sk']G1 - pk_victim`).",
      "If aggregate verification fails, binary-search the list with `blsVerify` to isolate the invalid tuple.",
      "Reference: IETF `draft-irtf-cfrg-bls-signature` Section 3.1.1.",
    ],
    aka: [
      "BLS aggregate verify", "BLS batch verify", "signature aggregation", "BLS multi-pairing",
      "basic scheme BLS", "rogue-key protection", "ETH2 aggregate signature", "BLS12-381 aggregate",
      "batch signature verification", "multi-signature verify",
    ],
  },

  merkleProve: {
    what: "Merkle Inclusion Proof builds a SHA-256 Merkle tree from newline-separated leaves and outputs the logarithmic sibling path proving membership of a chosen leaf.",
    principle:
      "Each leaf is hashed as $h_i = \\mathrm{SHA256}(\\mathrm{leaf}_i)$, and internal parent nodes combine children as $\\mathrm{SHA256}(\\mathrm{left} \\parallel \\mathrm{right})$. When a tree level has an odd number of nodes, the trailing node is duplicated (`Bitcoin` convention).\n\n" +
      "An inclusion proof for index $i$ records the $\\lceil \\log_2 n \\rceil$ sibling hashes along the path to the root together with each sibling's `side` (`L` or `R`) so any verifier can recompute the root without seeing the rest of the tree.",
    formulas: [
      {
        tex: "\\mathrm{parent} = \\mathrm{SHA256}(\\mathrm{left} \\parallel \\mathrm{right}), \\quad |\\mathrm{proof}| = \\lceil \\log_2 n \\rceil",
        caption: "SHA-256 Merkle parent hashing and logarithmic proof length",
      },
    ],
    usage:
      "Enter one leaf string per line in the main input and set `leafIndex` (0-based). Outputs the root, leaf hash, sibling path, and a downloadable `merkle_proof.json` for `merkleVerify`.",
    examples: [
      {
        in: "a\nb\nc\nd",
        param: "leafIndex=2",
        out: "14ede5e8e97ad9372327728f5099b95604a39593cac3bd38a343ad76205213e7",
        desc: "Computes the SHA-256 Merkle root and 2-step sibling path for leaf `c` at index 2",
        run: { dir: "run", params: { leafIndex: 2 }, match: "contains" },
      },
    ],
    tips: [
      "Pay attention to `side` (`L` vs `R`): concatenation is non-commutative, so swapping sibling order yields an unrelated root.",
      "Odd-count layers duplicate the last node (Bitcoin style) rather than promoting it unchanged (Certificate Transparency style).",
      "Pass the generated `merkle_proof.json` directly into `merkleVerify` together with the leaf plaintext.",
    ],
    aka: [
      "Merkle inclusion proof", "Merkle tree proof", "Merkle path", "SHA-256 Merkle root",
      "Bitcoin Merkle proof", "audit path", "hash tree membership", "SPV proof",
      "Merkle prover", "cryptographic tree proof",
    ],
  },

  merkleVerify: {
    what: "Merkle Proof Verify checks a SHA-256 Merkle inclusion proof by hashing the candidate leaf and folding the sibling path up to the claimed root.",
    principle:
      "Starting from $\\mathrm{cur} = \\mathrm{SHA256}(\\mathrm{leaf})$, each proof step updates $\\mathrm{cur} \\leftarrow \\mathrm{SHA256}(\\mathrm{sibling} \\parallel \\mathrm{cur})$ when `side == \"L\"` or $\\mathrm{SHA256}(\\mathrm{cur} \\parallel \\mathrm{sibling})$ when `side == \"R\"`. The proof succeeds if the candidate leaf hash matches `proof.leaf` and the final value equals `proof.root`.",
    formulas: [
      {
        tex: "\\mathrm{cur}_{k+1} = \\begin{cases} \\mathrm{SHA256}(\\mathrm{sib}_k \\parallel \\mathrm{cur}_k) & \\text{side} = L \\\\ \\mathrm{SHA256}(\\mathrm{cur}_k \\parallel \\mathrm{sib}_k) & \\text{side} = R \\end{cases}",
        caption: "Directional Merkle path folding from leaf to root",
      },
    ],
    usage:
      "Enter the target leaf plaintext in the main input and paste the JSON produced by `merkleProve` into `proofJson`, then run.",
    examples: [
      {
        in: "c",
        param: "proofJson={\"root\":\"14ede5e8...\",\"leaf\":\"2e7d2c03...\",\"index\":2,\"path\":[...]}",
        out: "✓",
        desc: "Verifies membership of leaf `c` against the Merkle root from `merkleProve`",
        run: {
          dir: "run",
          params: {
            proofJson: "{\"root\":\"14ede5e8e97ad9372327728f5099b95604a39593cac3bd38a343ad76205213e7\",\"leaf\":\"2e7d2c03a9507ae265ecf5b5356885a53393a2029d241394997265a1a25aefc6\",\"index\":2,\"path\":[{\"index\":2,\"sibling\":\"18ac3e7343f016890c510e93f935261169d9e3f565436429830faf0934f4f8e4\",\"side\":\"R\"},{\"index\":1,\"sibling\":\"e5a01fee14e0ed5c48714f22180f25ad8365b53f9779f79dc4a3d7e93963f94a\",\"side\":\"L\"}]}",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Verification proves the leaf belongs to `proof.root`, so trust still depends on obtaining an authentic root hash.",
      "Altering even one character of the input leaf changes `SHA256(leaf)` and immediately fails the leaf-hash check.",
      "Always pair each leaf with the proof generated specifically for its index.",
    ],
    aka: [
      "Merkle verify", "Merkle proof verification", "hash tree verify", "Merkle root check",
      "SPV verification", "audit path verify", "inclusion proof check", "Merkle membership verify",
      "SHA-256 Merkle verify", "light client proof verify",
    ],
  },
  pedersenCommit: {
    what: "Pedersen Commitment computes and verifies information-theoretically hiding, computationally binding elliptic-curve commitments $C = [m]G + [r]H$ on BLS12-381 $\\mathbb{G}_1$.",
    principle:
      "Given a message scalar $m \\in [0, r - 1]$ and blinding scalar $r_{\\mathrm{blind}} \\in [1, r - 1]$, the commitment is $C = [m]G + [r_{\\mathrm{blind}}]H$. Because $r_{\\mathrm{blind}}$ is uniformly random, $C$ reveals zero information about $m$ (perfect hiding).\n\n" +
      "The second generator $H$ is derived via RFC 9380 hash-to-curve from a fixed domain-separation string so that $\\log_G H$ is unknown, ensuring that opening $C$ to a different $(m', r')$ is as hard as solving the discrete logarithm problem (computational binding). Pedersen commitments are additively homomorphic: $C(m_1, r_1) + C(m_2, r_2) = C(m_1 + m_2, r_1 + r_2)$.",
    formulas: [
      {
        tex: "C(m, r) = [m]G + [r]H \\in \\mathbb{G}_1, \\quad C(m_1, r_1) + C(m_2, r_2) = C(m_1 + m_2, r_1 + r_2)",
        caption: "Additively homomorphic Pedersen commitment on BLS12-381 G1",
      },
    ],
    usage:
      "Leave the main input empty. To commit, set integer `m` (< subgroup order $r$) and optional hex blinding factor `r` (leave blank for random) with `verify=false`. To open and verify, enable `verify=true` and provide `m`, `r`, and 48-byte compressed $\\mathbb{G}_1$ hex `cHex`.",
    examples: [
      {
        in: "",
        param: "m=42, r=0000...0007, verify=false",
        out: "b334f9f4d19c85bbab58e874e32ac41e854724feb8df8a3e2cee7d3837d28a89098e9afd0e387616706e7d6d2f24a460",
        desc: "Commits to `m = 42` with fixed blinding factor `r = 7` on BLS12-381 G1",
        run: {
          dir: "run",
          params: {
            m: 42,
            r: "0000000000000000000000000000000000000000000000000000000000000007",
            verify: false,
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "m=42, r=0000...0007, verify=true, cHex=b334f9...24a460",
        out: "✓",
        desc: "Verifies the opening `(m=42, r=7)` against the 48-byte compressed commitment `C`",
        run: {
          dir: "run",
          params: {
            m: 42,
            r: "0000000000000000000000000000000000000000000000000000000000000007",
            verify: true,
            cHex: "b334f9f4d19c85bbab58e874e32ac41e854724feb8df8a3e2cee7d3837d28a89098e9afd0e387616706e7d6d2f24a460",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Always save the blinding factor `r`: without `r`, even knowing `m` is insufficient to open the commitment.",
      "Additive homomorphism lets protocols prove balance conservation ($\\sum C_{\\mathrm{in}} = \\sum C_{\\mathrm{out}}$) without revealing individual values.",
      "Values of `m` at or above the BLS12-381 subgroup order `r` are explicitly rejected.",
    ],
    aka: [
      "Pedersen commitment", "elliptic curve commitment", "homomorphic commitment", "BLS12-381 commitment",
      "hiding and binding", "blinding factor commitment", "confidential transactions commitment", "Pedersen open verify",
      "hash-to-curve H generator", "zero knowledge commitment",
    ],
  },

  feldmanVss: {
    what: "Feldman Verifiable Secret Sharing (VSS) splits a secret $s$ into $n$ $(t, n)$-threshold shares with public BLS12-381 $\\mathbb{G}_1$ polynomial commitments $A_j = [a_j]G$ so every participant can verify their share.",
    principle:
      "Feldman VSS extends Shamir's degree-$(t - 1)$ polynomial $f(x) = (s + a_1 x + \\dots + a_{t-1} x^{t-1}) \\bmod r$ by publishing commitments $A_0 = [s]G, A_1 = [a_1]G, \\dots, A_{t-1} = [a_{t-1}]G$. Each participant receives share $(i, y_i = f(i))$.\n\n" +
      "Share verification checks $[y_i]G \\stackrel{?}{=} A_0 + [i]A_1 + [i^2]A_2 + \\dots + [i^{t-1}]A_{t-1}$ without learning $s$ or other shares. Fewer than $t$ shares yield zero information-theoretic knowledge of $s$, though $A_0 = [s]G$ exposes low-entropy secrets to offline guessing (an inherent property of Feldman's 1987 scheme).",
    formulas: [
      {
        tex: "f(x) = s + \\sum_{j=1}^{t-1} a_j x^j \\pmod{r}, \\quad A_j = [a_j]G, \\quad [y_i]G \\stackrel{?}{=} \\sum_{j=0}^{t-1} [i^j]A_j",
        caption: "Feldman VSS polynomial commitments and share verification equation in G1",
      },
    ],
    usage:
      "To split a secret (`verifyMode=false`), enter decimal `secret` (< $r$), threshold `t >= 1`, and share count `n >= t`. To verify a share (`verifyMode=true`), paste the JSON containing `commitments` into `commitJson` along with `shareIdx` (`i`) and hex `shareVal` (`y_i`).",
    examples: [
      {
        in: "",
        param: "verifyMode=true, commitJson={\"commitments\":[...]}, shareIdx=1, shareVal=187d2b...c6c6b3",
        out: "✓",
        desc: "Verifies share `i = 1` against three BLS12-381 G1 polynomial commitments $A_0, A_1, A_2$",
        run: {
          dir: "run",
          params: {
            verifyMode: true,
            commitJson: "{\"commitments\":[\"b32544d577b3df0aac659bef76bdb0e69c10cef5169802b3c94e6efc2a30c67ecb7419a65134cf14046895f34a0f5de7\",\"92b0bd7aff2d3a74bb79d3f736398454cbdc3841ebb245ab943557ed6fabc224af7d72d046cbf7b5d50b613c9b5a82c3\",\"b63f01d0e4cfc3a49d37462c8d5cb1efaefc982b37ef74e87d061c8a854d98767da60a6cec2ebac3ee63cd0a2c556287\"]}",
            shareIdx: 1,
            shareVal: "187d2bbf0a2d0e71b777cd479045781476171e1fde76a348be69697c2ac6c6b3",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "`commitments` are public $\\mathbb{G}_1$ points (48B each), while `shares` are private field scalars distributed to individual participants.",
      "Unlike plain Shamir secret sharing, Feldman VSS immediately catches a malicious dealer sending inconsistent shares.",
      "Do not use Feldman VSS with small predictable secrets like `42` if `A_0 = [s]G` is public; attackers can brute-force `[s]G` directly.",
    ],
    aka: [
      "Feldman VSS", "verifiable secret sharing", "threshold secret sharing", "Shamir verifiable shares",
      "BLS12-381 VSS", "polynomial commitment shares", "t-out-of-n VSS", "dealer verification",
      "Feldman 1987", "DKG building block",
    ],
  },

  lsagSign: {
    what: "LSAG Ring Signature generates a Linkable Spontaneous Anonymous Group signature (Liu-Wei-Wong 2004) over BLS12-381 $\\mathbb{G}_1$, proving a message was signed by one ring member without revealing which one.",
    principle:
      "Given a ring of $n$ public keys $L = (Y_0, \\dots, Y_{n-1})$ and signer secret $x_\\pi$ ($Y_\\pi = [x_\\pi]G$), LSAG derives a key image $\\tilde{y} = [x_\\pi] H_p(L)$ where $H_p$ is an RFC 9380 hash-to-curve point with unknown discrete log.\n\n" +
      "A non-interactive Schnorr-like ring of challenges $c_0, \\dots, c_{n-1}$ closes around the circle using random scalars for non-signers and closing the loop at index $\\pi$. Because $\\tilde{y}$ depends deterministically on $x_\\pi$ and $L$, two signatures by the same signer in the same ring share an identical key image $\\tilde{y}$ (linkability).",
    formulas: [
      {
        tex: "\\tilde{y} = [x_\\pi] H_p(L), \\quad c_{i+1} = H_n\\bigl(L \\parallel \\tilde{y} \\parallel m \\parallel [s_i]G + [c_i]Y_i \\parallel [s_i]H_p(L) + [c_i]\\tilde{y}\\bigr)",
        caption: "LSAG key image construction and cyclic ring challenge transition",
      },
    ],
    usage:
      "Enter the message to sign in the main input, supply at least two 48-byte (96-hex) compressed $\\mathbb{G}_1$ public keys in `ring` (one per line), your 32-byte hex private key `sk`, and your 0-based `index` in the ring. Outputs `ytilde`, `c0`, `s_i`, and a downloadable `lsag_sig.json`.",
    examples: [
      {
        in: "ring-msg",
        param: "ring=(2 compressed G1 keys), sk=0000...0001, index=0",
        out: "key image ytilde: 9117549f..., c0: ..., s0: ..., s1: ... (plus lsag_sig.json)",
        desc: "Creates an anonymous linkable ring signature for member 0 in a 2-member BLS12-381 ring",
      },
    ],
    tips: [
      "Ring signatures do not require multi-party coordination: you can spontaneously form a ring using any public keys.",
      "Compare the `ytilde` (key image) field across signatures to detect double-signing by the same member within the same ring.",
      "Ring signature size grows linearly ($O(n)$) with the number of ring members.",
    ],
    aka: [
      "LSAG ring signature", "linkable ring signature", "Liu-Wei-Wong 2004", "anonymous group signature",
      "key image signature", "spontaneous ring signature", "BLS12-381 ring sig", "Monero-style ring sig",
      "1-of-n signature", "linkable anonymity",
    ],
  },

  lsagVerify: {
    what: "LSAG Verify checks a Linkable Spontaneous Anonymous Group signature against the ring of public keys and message, confirming membership without identifying the signer.",
    principle:
      "Starting from $c_0$ in the signature JSON, the verifier recomputes $z_{1,i} = [s_i]G + [c_i]Y_i$, $z_{2,i} = [s_i]H_p(L) + [c_i]\\tilde{y}$, and $c_{i+1} = H_n(L \\parallel \\tilde{y} \\parallel m \\parallel z_{1,i} \\parallel z_{2,i})$ around the ring of length $n$.\n\n" +
      "The signature is valid if and only if the final recomputed challenge equals $c_0$. Every key in the ring is also validated for subgroup membership and non-infinity.",
    formulas: [
      {
        tex: "c_{i+1} = H_n\\bigl(L \\parallel \\tilde{y} \\parallel m \\parallel [s_i]G + [c_i]Y_i \\parallel [s_i]H_p(L) + [c_i]\\tilde{y}\\bigr), \\quad c_n \\stackrel{?}{=} c_0",
        caption: "LSAG cyclic ring closure verification condition",
      },
    ],
    usage:
      "Enter the original signed message in the main input, paste the newline-separated 96-hex public keys into `ring`, and paste the `lsagSign` JSON output into `sigJson`, then run.",
    examples: [
      {
        in: "ring-msg",
        param: "ring=97f1d3...22c6bb\\na572cb...bf0f4e, sigJson={\"ring\":[...],\"ytilde\":\"911754...\",...}",
        out: "✓",
        desc: "Verifies the 2-member LSAG ring signature over `ring-msg` and outputs its key image prefix",
        run: {
          dir: "run",
          params: {
            ring: "97f1d3a73197d7942695638c4fa9ac0fc3688c4f9774b905a14e3a3f171bac586c55e83ff97a1aeffb3af00adb22c6bb\na572cbea904d67468808c8eb50a9450c9721db309128012543902d0ac358a62ae28f75bb8f1c7c42c39a8c5529bf0f4e",
            sigJson: "{\"ring\":[\"97f1d3a73197d7942695638c4fa9ac0fc3688c4f9774b905a14e3a3f171bac586c55e83ff97a1aeffb3af00adb22c6bb\",\"a572cbea904d67468808c8eb50a9450c9721db309128012543902d0ac358a62ae28f75bb8f1c7c42c39a8c5529bf0f4e\"],\"message\":\"ring-msg\",\"ytilde\":\"9117549f881fa135edb99d07ae81b34bcb67b4cced4c40ce69c7db31511316bb5cbbe9b922bd2a482ef473383ce90197\",\"c0\":\"0fa6b7e911bcc23de9ab77667d5879da8d87be31806974e65267d50a94ca30ef\",\"s\":[\"510777da46ce42fb0463cd49747b34062fafc04a61234b2bad3ecbd4d60c4440\",\"70c35b3fb0a8cf18bec1e4ed5d29a37f16b19e12b26054ccd76055582934931e\"]}",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Verification reveals nothing about which index signed—not even narrowing down candidates.",
      "Modifying any ring member order, message byte, `c0`, or `s_i` breaks the cyclic loop $c_n = c_0$.",
      "To check whether two valid signatures came from the same private key, compare their `ytilde` values.",
    ],
    aka: [
      "LSAG verify", "ring signature verification", "verify linkable ring signature", "LSAG key image check",
      "anonymous signature verify", "BLS12-381 LSAG verify", "ring loop check", "1-of-n verify",
      "Liu-Wei-Wong verify", "ring membership verify",
    ],
  },

  elgamalKeyGen: {
    what: "ElGamal Key Generation builds an ElGamal public/private key pair `(p, g, x, y)` over a safe prime $p = 2q + 1$ with primitive root $g$ per HAC Section 8.4.1.",
    principle:
      "To guarantee a clean subgroup structure and fast primitive-root verification without factoring $p - 1$, the generator searches for a $(b - 1)$-bit prime $q$ such that $p = 2q + 1$ is also prime (safe prime).\n\n" +
      "An integer $g \\in [2, p - 2]$ is a primitive root modulo $p = 2q + 1$ if and only if $g^2 \\not\\equiv 1 \\pmod p$ and $g^q \\not\\equiv 1 \\pmod p$. It then draws a random private exponent $x \\in [2, q]$ and computes public key $y = g^x \\bmod p$.",
    formulas: [
      {
        tex: "p = 2q + 1, \\quad g^2 \\not\\equiv 1 \\pmod{p}, \\quad g^q \\not\\equiv 1 \\pmod{p}, \\quad y = g^x \\bmod p",
        caption: "Safe-prime ElGamal generator check and public key equation",
      },
    ],
    usage:
      "Leave the main input empty, pick `bits` (`128` for quick demos, `256` default, `512`, or `1024`), toggle `showQ`, and run. Outputs `p`, `g`, `y`, `x`, and separate `elgamal_pub_*.txt` and `elgamal_priv_*.txt` files ready for the `elgamal` cipher op.",
    examples: [
      {
        in: "(no input)",
        param: "bits=128, showQ=true",
        out: "p = 303424230213264651417773451274662581027, g = 2, y = ..., x = ..., q = ...",
        desc: "Generates a random 128-bit safe-prime ElGamal key pair with downloadable public/private files",
      },
    ],
    tips: [
      "Note that safe-prime searches at `1024` bits in pure JS can take several seconds; use `128` or `256` bits for classroom experimentation.",
      "ElGamal encryption is probabilistic (fresh ephemeral `k` per encryption), whereas `y = g^x mod p` is fixed for a given key pair.",
      "Reference: Menezes, van Oorschot, Vanstone, Handbook of Applied Cryptography Section 8.4.1.",
    ],
    aka: [
      "ElGamal keygen", "ElGamal key generation", "safe prime ElGamal", "Sophie Germain keygen",
      "primitive root generator", "HAC 8.4.1", "ElGamal public private key", "discrete log keygen",
      "ElGamal parameter generator", "modular exponentiation keypair",
    ],
  },

  rsaVerify: {
    what: "RSA Verify validates RSASSA-PKCS1-v1_5 and RSASSA-PSS digital signatures per RFC 8017 Section 8.2.2 and Section 8.1.2, reporting exact failure locations down to the byte.",
    principle:
      "Verification converts the signature $S$ to integer $s$, checks $0 \\le s < n$, computes $m = s^e \\bmod n$, and encodes $m$ as a $k$-byte representative `EM` ($k = \\lceil \\log_{256} n \\rceil$).\n\n" +
      "For `pkcs1v15`, it rebuilds the deterministic ASN.1 `DigestInfo` padded message `0x00 || 0x01 || FF...FF || 0x00 || DigestInfo(H(M))` and requires exact constant-time-style byte-for-byte equality (defeating Bleichenbacher `e=3` unpadded-suffix forgeries). For `pss`, it verifies trailing sentinel `0xBC`, leading zero mask bits, `PS || 0x01 || salt` structure in `DB`, and recomputed `H = Hash(0x00*8 || mHash || salt)`.",
    formulas: [
      {
        tex: "m = s^e \\bmod n, \\quad \\mathrm{EM} = \\mathrm{I2OSP}(m, k)",
        caption: "RFC 8017 RSAVP1 RSA signature representative recovery",
      },
    ],
    usage:
      "Enter the original message in the main input, select `mode` (`pkcs1v15` or `pss`), `hash`, `sigEnc` (`hex` or `dec`), `sig`, and `keyEnc` (`dec` with `n` and `e`, or `pem` with `pubPem`). For PSS, set `saltLen` (`hlen`, `auto`, `0`, or `saltLenCustom`).",
    examples: [
      {
        in: "attack at dawn",
        param: "mode=pkcs1v15, hash=sha256, sigEnc=hex, keyEnc=dec, n=999909...682927, e=65537",
        out: "✓",
        desc: "Verifies a 512-bit RSASSA-PKCS1-v1_5 SHA-256 signature against decimal `(n, e)`",
        run: {
          dir: "run",
          params: {
            mode: "pkcs1v15",
            hash: "sha256",
            sigEnc: "hex",
            sig: "2095605e93f5db69f22316e04d1e452789cf246f4ac35e64d14a44db293f60334e296ab885fcb82887161b81b1f74bdd0e67ebf21f0c326c984539c5cd93f8b8",
            keyEnc: "dec",
            n: "9999092558633379052889898804134130170783505760369134342452276069490111555919777375404857388818640550586491670661016288213277737687193786099752628956682927",
            e: "65537",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Strict `0xFF` padding verification is crucial in PKCS#1 v1.5; lenient verifiers that ignore trailing bytes after `DigestInfo` fall to Bleichenbacher's `e=3` signature forgery.",
      "For PSS signatures from unknown libraries, set `saltLen` to `auto` to scan for the `0x01` separator automatically.",
      "A valid signature only proves binding to `(n, e)`; verify key ownership separately via X.509 certificates (`x509Parse`).",
    ],
    aka: [
      "RSA verify", "RSASSA-PKCS1-v1_5 verify", "RSASSA-PSS verify", "RFC 8017 verify",
      "RSA signature verification", "verify RSA PEM signature", "PKCS#1 v1.5 EM check", "RSA PSS salt verify",
      "openssl dgst verify", "RSA public key verify",
    ],
  },

  ed448Sign: {
    what: "Ed448 Sign computes pure EdDSA signatures over Curve448 (`edwards448`, Goldilocks) using SHAKE-256 per RFC 8032 Section 5.2, yielding 57-byte public keys and 114-byte deterministic signatures.",
    principle:
      "Ed448 expands the 57-byte secret key via `SHAKE256(sk, 114)`: the lower 57 bytes are clamped into scalar $s$ (clearing lowest 2 bits and bit 447, setting bit 446), and the upper 57 bytes serve as `prefix`.\n\n" +
      "With domain prefix `dom4(0, ctx)` (`\"SigEd448\" || 0x00 || len(ctx) || ctx`), it computes $r = \\mathrm{SHAKE256}(\\mathrm{dom4} \\parallel \\mathrm{prefix} \\parallel M, 114) \\bmod L$, $R = [r]B$, $k = \\mathrm{SHAKE256}(\\mathrm{dom4} \\parallel \\mathrm{enc}(R) \\parallel A \\parallel M, 114) \\bmod L$, and $S = (r + k \\cdot s) \\bmod L$, outputting `enc(R) || enc(S)` (114 bytes).",
    formulas: [
      {
        tex: "r = H(\\mathrm{dom4} \\parallel \\mathrm{prefix} \\parallel M) \\bmod L, \\quad R = [r]B, \\quad S = (r + k \\cdot s) \\bmod L",
        caption: "RFC 8032 Section 5.2 deterministic Ed448 signature generation",
      },
    ],
    usage:
      "Enter the message in the main input (supports raw bytes or text), optionally enter a 57-byte (114-hex) `priv` key (leave blank for random) and optional hex `ctx` (up to 255 bytes), then run.",
    examples: [
      {
        in: "sample",
        param: "priv=6c82a5...98f95b (57B hex), ctx=''",
        out: "7d95518350ce7aa24eb1bb4215cccd369de4f7047af8b17e319a8e16cd6e2616143c4f055d2fba4c429702a9eb48552d3e823386c72512d38030342da3979e41ff16ba05cd68d93e0aeb009a82f88cc2f88999973bae0b6d65ae772a988ef7194231ef374a6fae86db1852fc2258e6752d00",
        desc: "Signs `sample` deterministically with a fixed 57-byte Ed448 private key",
        run: {
          dir: "run",
          params: {
            priv: "6c82a562cb808d10d632be89c8513ebf6c929f34ddfa8c9f63c9960ef6e348a3528c8a3fcc2f044e39a3fc5b94492f8f032e7549a20098f95b",
            ctx: "",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Ed448 offers ~224-bit security with 57-byte keys and 114-byte signatures, nearly double Ed25519's 32/64-byte sizes.",
      "Even an empty `ctx` vs a non-empty `ctx` changes `dom4`, so signing and verification must supply identical contexts.",
      "Reference: IETF RFC 8032 Section 5.2 & Section 7.4 test vectors.",
    ],
    aka: [
      "Ed448 sign", "Ed448 EdDSA", "Goldilocks Ed448", "RFC 8032 Ed448",
      "SHAKE-256 signature", "114-byte signature", "57-byte Ed448 key", "edwards448 sign",
      "pure Ed448", "224-bit security signature",
    ],
  },

  ed448Verify: {
    what: "Ed448 Verify validates a 114-byte Ed448 signature `(R, S)` against a 57-byte compressed public key `A`, message, and optional context `ctx` per RFC 8032 Section 5.2.7.",
    principle:
      "The verifier checks that `A` (57 bytes) and `R` (57 bytes) decompress to valid points on `edwards448`, enforces canonical scalar range $0 \\le S < L$ to reject malleable signatures, computes $k = \\mathrm{SHAKE256}(\\mathrm{dom4}(0, \\mathrm{ctx}) \\parallel R \\parallel A \\parallel M, 114) \\bmod L$, and tests the cofactor-4 group equation $[4][S]B \\stackrel{?}{=} [4]R + [4][k]A$.",
    formulas: [
      {
        tex: "0 \\le S < L, \\quad [4][S]B \\stackrel{?}{=} [4]R + [4][k]A",
        caption: "RFC 8032 Section 5.2.7 Ed448 canonical scalar bound and cofactor-4 group check",
      },
    ],
    usage:
      "Enter the original message in the main input, provide 57-byte (114-hex) `pub`, 114-byte (228-hex) `sig`, and matching optional hex `ctx`, then run.",
    examples: [
      {
        in: "sample",
        param: "pub=5fd744...256180, sig=7d9551...752d00, ctx=''",
        out: "✓",
        desc: "Verifies the 114-byte Ed448 signature over `sample` and checks canonical scalar `S < L`",
        run: {
          dir: "run",
          params: {
            pub: "5fd7449b59b461fd2ce787ec616ad46a1da1342485a70e1f8a0ea75d80e96778edf124769b46c7061bd6783df1e50f6cd1fa1abeafe8256180",
            sig: "7d95518350ce7aa24eb1bb4215cccd369de4f7047af8b17e319a8e16cd6e2616143c4f055d2fba4c429702a9eb48552d3e823386c72512d38030342da3979e41ff16ba05cd68d93e0aeb009a82f88cc2f88999973bae0b6d65ae772a988ef7194231ef374a6fae86db1852fc2258e6752d00",
            ctx: "",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Rejecting signatures with $S \\ge L$ prevents signature malleability attacks.",
      "Ed448 uses cofactor 4 (`[4]`), whereas Ed25519 uses cofactor 8 (`[8]`) and SHA-512.",
      "If verification fails, check `pub` length (114 hex chars), `sig` length (228 hex chars), and `ctx` match.",
    ],
    aka: [
      "Ed448 verify", "Ed448 signature verification", "RFC 8032 Section 5.2.7", "edwards448 verify",
      "Goldilocks verify", "Ed448 malleability check", "cofactor 4 EdDSA", "114-byte signature verify",
      "Ed448 SHAKE-256 verify", "Ed448 point decompression",
    ],
  },

  x448KeyGen: {
    what: "X448 Key Generation produces a 56-byte Curve448 Diffie-Hellman private scalar and its 56-byte Montgomery u-coordinate public key per RFC 7748.",
    principle:
      "X448 runs on the Montgomery curve $v^2 = u^3 + 156326 u^2 + u$ over the Goldilocks prime field $\\mathbb{F}_{2^{448} - 2^{224} - 1}$ with base point $G_u = 5$.\n\n" +
      "The 56-byte private scalar is clamped by clearing the lowest two bits (`k[0] &= 252`) and setting the most significant bit (`k[55] |= 128`) before computing $\\mathrm{pk} = \\mathrm{X448}(\\mathrm{clamp}(\\mathrm{sk}), 5)$.",
    formulas: [
      {
        tex: "\\mathrm{pk} = \\mathrm{X448}(\\mathrm{clamp}(\\mathrm{sk}), 5) \\in \\{0, 1\\}^{448}",
        caption: "RFC 7748 X448 public key derivation over the 448-bit Goldilocks prime field",
      },
    ],
    usage:
      "Leave the main input empty. Optionally supply a 56-byte (112-hex) `priv` key for reproducible vectors or leave blank for random generation. Outputs hex keys and `x448_priv.hex` / `x448_pub.hex` downloads.",
    examples: [
      {
        in: "",
        param: "priv=9a8f49...98726b (56B hex)",
        out: "9b08f7cc31b7e3e67d22d5aea121074a273bd2b83de09c63faa73d2c22c5d9bbc836647241d953d40c5b12da88120d53177f80e532c41fa0",
        desc: "Reproduces RFC 7748 Section 6.2 Alice X448 public key from her 56-byte private scalar",
        run: {
          dir: "run",
          params: { priv: "9a8f4925d1519f5775cf46b04b5800d4ee9ee8bae8bc5565d498c28dd9c9baf574a9419744897391006382a6f127ab1d9ac2d8c0a598726b" },
          match: "contains",
        },
      },
    ],
    tips: [
      "X448 keys are 56 bytes (112 hex chars), whereas Ed448 keys are 57 bytes (448 bits + 1 sign bit).",
      "Unlike X25519, X448 does not mask bit 447 of the `u`-coordinate because $2^{448} - 2^{224} - 1$ fills all 448 bits.",
      "Reference: IETF RFC 7748 Section 5 & Section 6.2.",
    ],
    aka: [
      "X448 keygen", "X448 key generation", "Curve448 key pair", "Goldilocks X448",
      "RFC 7748 X448", "56-byte ECDH key", "Montgomery Curve448", "X448 base point 5",
      "clamped X448 scalar", "224-bit ECDH keygen",
    ],
  },

  x448Shared: {
    what: "X448 Shared Secret computes the 56-byte Curve448 ECDH shared secret either from two private keys (simulation mode) or from your private key and a peer's public key.",
    principle:
      "Using the RFC 7748 Section 6.2 Montgomery ladder on Curve448, both parties compute $K = \\mathrm{X448}(a, P_B) = \\mathrm{X448}(b, P_A)$.\n\n" +
      "In `shared_from_privs` mode, the tool derives both public keys and verifies that both sides obtain identical 56-byte secrets; in `shared_priv_pub` mode, it derives $K$ directly from your `priv` and the peer's `pub`.",
    formulas: [
      {
        tex: "K = \\mathrm{X448}(a, P_B) = \\mathrm{X448}(b, P_A) \\in \\{0, 1\\}^{448}",
        caption: "RFC 7748 Section 6.2 Curve448 Diffie-Hellman shared secret",
      },
    ],
    usage:
      "Leave the main input empty. Choose `mode`: `shared_from_privs` (supply 56B hex `privA` and `privB`) or `shared_priv_pub` (supply 56B hex `priv` and `pub`). Outputs the 56-byte shared secret and `x448_shared.hex`.",
    examples: [
      {
        in: "",
        param: "mode=shared_priv_pub, priv=9a8f49...98726b, pub=3eb7a8...f33609",
        out: "07fff4181ac6cc95ec1c16a94a0f74d12da232ce40a77552281d282bb60c0b56fd2464c335543936521c24403085d59a449a5037514a879d",
        desc: "Reproduces the exact RFC 7748 Section 6.2 Curve448 shared secret between Alice and Bob",
        run: {
          dir: "run",
          params: {
            mode: "shared_priv_pub",
            priv: "9a8f4925d1519f5775cf46b04b5800d4ee9ee8bae8bc5565d498c28dd9c9baf574a9419744897391006382a6f127ab1d9ac2d8c0a598726b",
            pub: "3eb7a829b0cd20f5bcfc0b599b6feccf6da4627107bdb0d4f345b43027d8b972fc3e34fb4232a13ca706dcb57aec3dae07bdc1c67bf33609",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "As with X25519, pass the raw 56-byte shared secret through a KDF such as HKDF-SHA512 before deriving symmetric keys.",
      "Always reject an all-zero shared secret resulting from low-order peer points.",
      "Check `priv`, `pub`, `privA`, `privB` lengths: every parameter must be exactly 56 bytes (112 hex characters).",
    ],
    aka: [
      "X448 shared secret", "Curve448 ECDH", "RFC 7748 X448 shared", "Goldilocks ECDH",
      "X448 key agreement", "56-byte shared secret", "Curve448 Diffie-Hellman", "X448 derive",
      "X448 Montgomery ladder", "Curve448 key exchange",
    ],
  },

  gostSign: {
    what: "GOST R 34.10-2012 Sign generates Russian national standard elliptic-curve digital signatures paired with Streebog (GOST R 34.11-2012) over 256-bit or 512-bit curves per RFC 7091.",
    principle:
      "The message is hashed with Streebog-256 or Streebog-512 (matching the chosen parameter set), interpreted as little-endian integer $\\alpha$, and reduced to $e = \\alpha \\bmod q$ (using $e = 1$ if $e = 0$).\n\n" +
      "Using random (or fixed teaching) $k \\in [1, q-1]$, it computes $C = [k]P$, $r = x(C) \\bmod q$, and $s = (r \\cdot d + k \\cdot e) \\bmod q$, retrying if $r = 0$ or $s = 0$, and outputs big-endian signature $\\zeta = R \\parallel S$.",
    formulas: [
      {
        tex: "r = x([k]P) \\bmod q, \\quad s = (r \\cdot d + k \\cdot e) \\bmod q, \\quad \\zeta = R \\parallel S",
        caption: "RFC 7091 / GOST R 34.10-2012 signature generation equations",
      },
    ],
    usage:
      "Enter the message in the main input, select parameter `set` (`256` for RFC 7091 TestParamSet or `512` for `paramSetA`), optionally specify `priv` ($d$) and `k` in hex, then run. Outputs `Q.x`, `Q.y`, $\\zeta = R \\parallel S$, and a `gost_r3410.sig` download.",
    examples: [
      {
        in: "sample",
        param: "set=256, priv=7a929a...ec3b28, k=77105c...dceab3",
        out: "41aa28d2f1ab148280cd9ed56feda41974053554a42767b83ad043fd39dc049371214d541b6447ba2cb0c66066828ddcb069b54f536081caad33f1fb405d5ebd",
        desc: "Signs `sample` under the 256-bit RFC 7091 curve with fixed `priv` and `k`",
        run: {
          dir: "run",
          params: {
            set: "256",
            priv: "7a929ade789bb9be10ed359dd39a72c11b60961f49397eee1d19ce9891ec3b28",
            k: "77105c9b20bcd3122823c8cf6fcc7b956de33814e95b7fe64fed924594dceab3",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Watch signature half ordering when interoperating: this tool emits big-endian `R || S`, whereas some Python libraries (`pygost`) emit `s || r` and require swapping the two halves.",
      "GOST R 34.10-2012 always uses Streebog (GOST R 34.11-2012), not SHA-256/SHA-512.",
      "Reusing `k` across two messages leaks `d` identically to ECDSA/DSA nonce reuse.",
    ],
    aka: [
      "GOST R 34.10-2012 sign", "RFC 7091 sign", "Streebog EC signature", "Russian ECDSA",
      "GOST 2012 signature", "GOST 256 512 sign", "TC26 paramSetA", "GOST R || S",
      "GOST R 34.11-2012 sign", "GOST elliptic curve sign",
    ],
  },

  gostVerify: {
    what: "GOST R 34.10-2012 Verify validates a 64-byte (256-bit) or 128-byte (512-bit) `R || S` signature against a message and public point `Q = (pubx, puby)` per RFC 7091 Section 6.2.",
    principle:
      "After verifying that $Q$ lies on the selected curve and $0 < r, s < q$, the verifier computes Streebog digest $e = \\alpha \\bmod q$, $v = e^{-1} \\bmod q$, $z_1 = s \\cdot v \\bmod q$, $z_2 = -r \\cdot v \\bmod q$, and curve point $C = [z_1]P + [z_2]Q$.\n\n" +
      "Verification succeeds if and only if $x(C) \\bmod q \\stackrel{?}{=} r$.",
    formulas: [
      {
        tex: "v = e^{-1} \\bmod q, \\quad z_1 = s v \\bmod q, \\quad z_2 = -r v \\bmod q, \\quad x([z_1]P + [z_2]Q) \\bmod q \\stackrel{?}{=} r",
        caption: "RFC 7091 Section 6.2 GOST R 34.10-2012 verification condition",
      },
    ],
    usage:
      "Enter the original message in the main input, choose `set` (`256` or `512`), fill hex `pubx`, `puby`, and big-endian `sig` (`R || S`), then run.",
    examples: [
      {
        in: "sample",
        param: "set=256, pubx=7f2b49...6fd80b, puby=26f1b4...ff77da, sig=41aa28...5d5ebd",
        out: "✓",
        desc: "Verifies the 64-byte GOST R 34.10-2012 signature over `sample`",
        run: {
          dir: "run",
          params: {
            set: "256",
            pubx: "7f2b49e270db6d90d8595bec458b50c58585ba1d4e9b788f6689dbd8e56fd80b",
            puby: "26f1b489d6701dd185c8413a977b3cbbaf64d1c593d26627dffb101a87ff77da",
            sig: "41aa28d2f1ab148280cd9ed56feda41974053554a42767b83ad043fd39dc049371214d541b6447ba2cb0c66066828ddcb069b54f536081caad33f1fb405d5ebd",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "If verification throws `public key not on curve`, verify that `pubx`/`puby` match the selected parameter set (`256` vs `512`) and are big-endian hex.",
      "Signatures from `pygost` (`s || r`) must have their two halves swapped to `R || S` before verification here.",
      "Reference: IETF RFC 7091 Section 6.2 & Section 7.2.",
    ],
    aka: [
      "GOST R 34.10-2012 verify", "RFC 7091 verify", "GOST 2012 signature check", "Streebog EC verify",
      "Russian signature verify", "GOST Qx Qy verify", "GOST 256 verify", "GOST 512 verify",
      "RFC 7091 Section 6.2", "GOST curve point check",
    ],
  },

  pgpGenKeyPair: {
    what: "PGP Key Pair Generation creates OpenPGP ASCII-armored public and private key blocks (Curve25519 EdDSA/ECDH, RSA-1024..4096, or NIST P-256/P-384/P-521) using `openpgp.js` v5.11.3 per RFC 4880.",
    principle:
      "An OpenPGP key packet bundle consists of a primary signing/certification key, a User ID packet (`Name <email>`), self-signatures binding capabilities and preferences, and an encryption subkey (for example `eddsa` primary + `ecdh` subkey for `ecc`).\n\n" +
      "An optional passphrase encrypts the secret key material via S2K before armoring into `-----BEGIN PGP PRIVATE KEY BLOCK-----`, while the public key is exported as `-----BEGIN PGP PUBLIC KEY BLOCK-----` with its 40-hex V4 fingerprint.",
    usage:
      "Leave the main input empty, enter `name`, `email`, optional `passphrase`, and `alg` (default `ecc` Curve25519), then run. Outputs fingerprints, armored blocks, and separate `pgp_public.asc` / `pgp_private.asc` downloads.",
    examples: [
      {
        in: "(no input)",
        param: "name=DemoUser, email=demo@example.com, alg=ecc, passphrase=''",
        out: "-----BEGIN PGP PUBLIC KEY BLOCK----- ... + -----BEGIN PGP PRIVATE KEY BLOCK----- ...",
        desc: "Generates a random Curve25519 OpenPGP primary + subkey pair in ASCII Armor format",
      },
    ],
    tips: [
      "Always verify identity by the full 40-hex fingerprint rather than the short 8/16-hex KeyID, which is vulnerable to collision spoofing.",
      "Keep `pgp_private.asc` secret and back it up safely; losing it makes all messages encrypted to the public key unrecoverable.",
      "Use `ecc` (Curve25519) for compact keys and modern compatibility, or `rsa2048`/`rsa3072` for legacy PGP clients.",
    ],
    aka: [
      "PGP key pair generator", "OpenPGP keygen", "GPG key generator", "RFC 4880 keygen",
      "Curve25519 PGP key", "ASCII Armor keygen", "PGP RSA keypair", "generate GPG key",
      "openpgp.js keygen", "PGP certificate generation",
    ],
  },

  pgp: {
    what: "PGP Cipher provides bidirectional OpenPGP ASCII-armored encryption (`encode`) and decryption (`decode`) with optional embedded signatures per RFC 4880.",
    principle:
      "OpenPGP uses hybrid encryption: a fresh random symmetric session key encrypts the compressed literal message packet (CFB/AEAD), and that session key is encrypted under the recipient's public encryption subkey (`PKESK` packet).\n\n" +
      "In `encode`, the message is encrypted to `pubKey` (and optionally signed with `signPriv`); in `decode`, `privKey` (unlocked with `passphrase`) decrypts the `PGP MESSAGE` block and checks any attached signature if present.",
    usage:
      "Select `encode` to encrypt plaintext using the recipient's armored `pubKey` (and optional `signPriv`/`signPass`). Select `decode` to decrypt an ASCII-armored `PGP MESSAGE` using your `privKey` and optional `passphrase`.",
    examples: [
      {
        in: "-----BEGIN PGP MESSAGE-----\n\nwV4DuN9lyTdd8usSAQdAh0q1N7XhMWHs7DRWozMb36GIgc8Mj0CC4f0y/rym\nMzEwTH27zU3TLTGT44nXLUt8cMsbYDYZikGtD/QiRpqoPnvRAnUrY1yBa+JM\nvt7uokbE0j8BAnEC2vkOXZP5MRgQFzTaIa9vZVNZMh/6QYW7byvu7ys2rEUM\nWLh+Lpt2NkHZB4jCK4dB/lzHBid2txqmUHk=\n=PbN0\n-----END PGP MESSAGE-----",
        param: "dir=decode, privKey=(armored DemoUser Curve25519 private key), passphrase=''",
        out: "attack at dawn",
        desc: "Decrypts an OpenPGP ASCII-armored message with the matching Curve25519 private key",
        run: {
          dir: "decode",
          params: {
            privKey: "-----BEGIN PGP PRIVATE KEY BLOCK-----\n\nxVgEaxfPuxYJKwYBBAHaRw8BAQdAiGnfKj6zbESAVENl5FNAEgdUque/049f\nIO8waqxFIg4AAQDeT2pFbeHPanvqfRslZv0DxbOtT6MuLC1gQ9Tmk8F4lRBI\nzRtEZW1vVXNlciA8ZGVtb0BleGFtcGxlLmNvbT7CjAQQFgoAPgWCaxfPuwQL\nCQcICZDdvAyoppD9ZQMVCAoEFgACAQIZAQKbAwIeARYhBItKF6DZIcWF70sA\nUt28DKimkP1lAADFIgD8Dg6tdYqZKrJUZmPOXqD/HjG2BJs688Sf8NKXqrcZ\nlH8BAOrV2Nyxlzl4X/u9nxZ8ZaTuNwWyKX63gqJSIpXv9YQAx10EaxfPuxIK\nKwYBBAGXVQEFAQEHQAcWPXPAQba5fVpk6n2DXRxmXOI8D7rSUaeIBFwVx9Rm\nAwEIBwAA/0s4jQpt6bNwNXfGWhThqdKZ0cPNYoz1bTFlOz8zPKPQEQrCeAQY\nFgoAKgWCaxfPuwmQ3bwMqKaQ/WUCmwwWIQSLSheg2SHFhe9LAFLdvAyoppD9\nZQAAGioA/jHM2TnTWmGxTyr3oDWqczBwFQokyDuRnbw0lzBrmIHqAPwKh0+S\nEUYNYEs6x7ULsDHxK1Sn9saq47WH7Pkx85rUCw==\n=uPxZ\n-----END PGP PRIVATE KEY BLOCK-----",
            passphrase: "",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "OpenPGP chooses a fresh random session key every encryption, so encrypting the same plaintext twice always yields different ciphertext.",
      "Public-key encryption alone does not authenticate the sender; use `pgpEncryptAndSign` / `pgpDecryptAndVerify` when sender verification is required.",
      "Legacy IDs `pgpEncrypt` and `pgpDecrypt` map directly to `encode` and `decode` of `pgp`.",
    ],
    aka: [
      "PGP encrypt decrypt", "OpenPGP cipher", "GPG decrypt", "RFC 4880 message",
      "ASCII Armor PGP", "openpgp.js decrypt", "PGP public key encrypt", "PGP private key decrypt",
      "hybrid encryption PGP", "PGP message block",
    ],
  },

  pgpSign: {
    what: "PGP Sign creates OpenPGP ASCII-armored digital signatures in either `clear` (cleartext readable signed message) or `detached` (`.sig` signature block) mode per RFC 4880.",
    principle:
      "In `clear` mode (`-----BEGIN PGP SIGNED MESSAGE-----`), the plaintext remains human-readable with a `Hash:` header followed by a `PGP SIGNATURE` armor block. In `detached` mode (`-----BEGIN PGP SIGNATURE-----`), only the cryptographic signature packet is emitted, suitable for signing arbitrary files separately.\n\n" +
      "Modern `openpgp.js` defaults to SHA-512 for signing digests and uses the primary signing key.",
    usage:
      "Enter the message to sign in the main input, paste your armored private key into `privKey` (with optional `passphrase`), choose `mode` (`clear` or `detached`), and run.",
    examples: [
      {
        in: "attack at dawn",
        param: "privKey=(armored DemoUser private key), passphrase='', mode=clear",
        out: "-----BEGIN PGP SIGNED MESSAGE-----",
        desc: "Produces a cleartext-signed OpenPGP message block with embedded signature",
        run: {
          dir: "run",
          params: {
            privKey: "-----BEGIN PGP PRIVATE KEY BLOCK-----\n\nxVgEaxfPuxYJKwYBBAHaRw8BAQdAiGnfKj6zbESAVENl5FNAEgdUque/049f\nIO8waqxFIg4AAQDeT2pFbeHPanvqfRslZv0DxbOtT6MuLC1gQ9Tmk8F4lRBI\nzRtEZW1vVXNlciA8ZGVtb0BleGFtcGxlLmNvbT7CjAQQFgoAPgWCaxfPuwQL\nCQcICZDdvAyoppD9ZQMVCAoEFgACAQIZAQKbAwIeARYhBItKF6DZIcWF70sA\nUt28DKimkP1lAADFIgD8Dg6tdYqZKrJUZmPOXqD/HjG2BJs688Sf8NKXqrcZ\nlH8BAOrV2Nyxlzl4X/u9nxZ8ZaTuNwWyKX63gqJSIpXv9YQAx10EaxfPuxIK\nKwYBBAGXVQEFAQEHQAcWPXPAQba5fVpk6n2DXRxmXOI8D7rSUaeIBFwVx9Rm\nAwEIBwAA/0s4jQpt6bNwNXfGWhThqdKZ0cPNYoz1bTFlOz8zPKPQEQrCeAQY\nFgoAKgWCaxfPuwmQ3bwMqKaQ/WUCmwwWIQSLSheg2SHFhe9LAFLdvAyoppD9\nZQAAGioA/jHM2TnTWmGxTyr3oDWqczBwFQokyDuRnbw0lzBrmIHqAPwKh0+S\nEUYNYEs6x7ULsDHxK1Sn9saq47WH7Pkx85rUCw==\n=uPxZ\n-----END PGP PRIVATE KEY BLOCK-----",
            passphrase: "",
            mode: "clear",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Signing provides authenticity and integrity, not confidentiality: `clear` mode leaves the message readable.",
      "To verify a detached signature in `pgpVerify`, supply both the original message in the main input and the detached `PGP SIGNATURE` block in `signedOrSig`.",
      "If the private key is passphrase-protected, leaving `passphrase` empty will fail key decryption.",
    ],
    aka: [
      "PGP sign", "GPG clearsign", "PGP detached signature", "RFC 4880 sign",
      "cleartext signed message", "ASCII Armor signature", "openpgp.js sign", "create PGP signature",
      "GPG sign text", "PGP .asc signature",
    ],
  },

  pgpVerify: {
    what: "PGP Verify checks OpenPGP cleartext-signed messages, detached signatures, or inline signed messages against the signer's armored public key per RFC 4880.",
    principle:
      "The verifier automatically inspects armor headers to dispatch between `PGP SIGNED MESSAGE` (cleartext), `PGP SIGNATURE` (detached, paired with the main input text), and `PGP MESSAGE` (inline signed).\n\n" +
      "It checks cryptographic signature validity against the supplied `pubKey` and reports the signing `KeyID` alongside the recovered plaintext.",
    usage:
      "Paste the signer's armored public key into `pubKey`, and paste the signed message or detached signature into `signedOrSig` (for detached signatures, also put the original message in the main input), then run.",
    examples: [
      {
        in: "",
        param: "signedOrSig=(cleartext PGP SIGNED MESSAGE), pubKey=(DemoUser armored public key)",
        out: "✓",
        desc: "Verifies a cleartext-signed OpenPGP message against the signer's Curve25519 public key",
        run: {
          dir: "run",
          params: {
            signedOrSig: "-----BEGIN PGP SIGNED MESSAGE-----\nHash: SHA512\n\nattack at dawn\n-----BEGIN PGP SIGNATURE-----\n\nwnUEARYKACcFgmsXz7sJkN28DKimkP1lFiEEi0oXoNkhxYXvSwBS3bwMqKaQ\n/WUAAOoxAQDNHqTAXHGRFzA2mwpCeWDlsYxIB1IzrRJOpL8vlWIlHQEAzyWu\nBPihq76OrbBzzr5lpkBiFXjd1zbkF/lEOEV4yQQ=\n=vUqY\n-----END PGP SIGNATURE-----",
            pubKey: "-----BEGIN PGP PUBLIC KEY BLOCK-----\n\nxjMEaxfPuxYJKwYBBAHaRw8BAQdAiGnfKj6zbESAVENl5FNAEgdUque/049f\nIO8waqxFIg7NG0RlbW9Vc2VyIDxkZW1vQGV4YW1wbGUuY29tPsKMBBAWCgA+\nBYJrF8+7BAsJBwgJkN28DKimkP1lAxUICgQWAAIBAhkBApsDAh4BFiEEi0oX\noNkhxYXvSwBS3bwMqKaQ/WUAAMUiAPwODq11ipkqslRmY85eoP8eMbYEmzrz\nxJ/w0peqtxmUfwEA6tXY3LGXOXhf+72fFnxlpO43BbIpfreColIile/1hADO\nOARrF8+7EgorBgEEAZdVAQUBAQdABxY9c8BBtrl9WmTqfYNdHGZc4jwPutJR\np4gEXBXH1GYDAQgHwngEGBYKACoFgmsXz7sJkN28DKimkP1lApsMFiEEi0oX\noNkhxYXvSwBS3bwMqKaQ/WUAABoqAP4xzNk501phsU8q96A1qnMwcBUKJMg7\nkZ28NJcwa5iB6gD8CodPkhFGDWBLOse1C7Ax8StUp/bGquO1h+z5MfOa1As=\n=CQlW\n-----END PGP PUBLIC KEY BLOCK-----",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "A valid signature only proves the key in `pubKey` signed the message; confirm that `pubKey`'s fingerprint actually belongs to the expected sender.",
      "Cleartext verification is sensitive to trailing spaces or modified `Hash:` headers.",
      "When verifying a detached signature, make sure the main input has the exact original bytes/line endings.",
    ],
    aka: [
      "PGP verify", "GPG signature verify", "verify clearsign", "verify detached PGP sig",
      "RFC 4880 verify", "openpgp.js verify", "OpenPGP signature check", "PGP KeyID verify",
      "PGP signed message check", "GPG verify ASCII armor",
    ],
  },

  pgpEncryptAndSign: {
    what: "PGP Encrypt and Sign performs authenticated OpenPGP sign-then-encrypt in a single operation using the recipient's public key and sender's private signing key.",
    principle:
      "Following RFC 4880 best practice (`sign-then-encrypt`), the plaintext is first signed with the sender's private key (`signPriv`) and then encrypted under a random symmetric session key wrapped for the recipient's `pubKey`.\n\n" +
      "Because the signature packet resides inside the encrypted payload, eavesdroppers cannot inspect who signed the message, and the recipient can both decrypt and verify sender authenticity via `pgpDecryptAndVerify`.",
    usage:
      "Enter the plaintext in the main input, supply recipient's armored `pubKey`, sender's armored `signPriv`, and optional `signPass`, then run. Outputs an ASCII-armored `PGP MESSAGE` and `message.asc`.",
    examples: [
      {
        in: "attack at dawn",
        param: "pubKey=(recipient armored public key), signPriv=(sender armored private key)",
        out: "-----BEGIN PGP MESSAGE----- ... (sign-then-encrypted armored payload + message.asc)",
        desc: "Produces an authenticated, encrypted OpenPGP message block using sign-then-encrypt",
      },
    ],
    tips: [
      "Encrypt with the recipient's public key (`pubKey`) and sign with your own private key (`signPriv`); swapping them causes decryption/verification errors.",
      "Pair this op with `pgpDecryptAndVerify` on the receiving end.",
      "Each encryption picks a fresh random session key, so ciphertext changes on every run.",
    ],
    aka: [
      "PGP encrypt and sign", "OpenPGP sign-then-encrypt", "GPG encrypt sign", "authenticated PGP",
      "RFC 4880 encrypt sign", "openpgp.js sign and encrypt", "PGP confidential signed", "PGP message.asc",
      "PGP combined sign encrypt", "GPG armored encrypt sign",
    ],
  },

  pgpDecryptAndVerify: {
    what: "PGP Decrypt and Verify decrypts an ASCII-armored OpenPGP message using your private key and verifies any embedded signature against the sender's public key.",
    principle:
      "The recipient's `privKey` (unlocked via `passphrase`) unwraps the `PKESK` session key and decrypts the symmetric payload.\n\n" +
      "If `pubKey` is supplied, `openpgp.js` simultaneously verifies any embedded `OnePassSignature` / `Signature` packets and reports the signer's `KeyID` and validity status; if `pubKey` is omitted, decryption still succeeds while marking signatures unverified.",
    usage:
      "Paste the armored `PGP MESSAGE` into the main input, supply your armored `privKey` (with optional `passphrase`) and the sender's armored `pubKey`, then run.",
    examples: [
      {
        in: "-----BEGIN PGP MESSAGE-----\n\nwV4DuN9lyTdd8usSAQdAYH/fimklaNQ1l0QEEI8k/iAW92snFUsh7FEqgU56\n9xwwV3NWCbZ5Ny/7D2u5v0R5orWkAP8BiJipV0uIhSw0GJkiEIuWnV4ej9Vw\nkKANy6eS0sAFAS1aW5F4McxhCjjRrk9XHNA9IFwi0pM3Yqsgc7W71H1e6tuB\nwvKng4h80cng6RIXqGSkrwzZ7f/R5XCOjJVbCOvP+cwIp1jJPWAd4ClMGrFi\n342Il9IXVdqfVBUGeps9uLa6nJye232NO1c61PRUxS/bGRhBVSrR4uIs29nN\n9PkDUY0ThhUORfMFxvwSKCFaO18FfyJ7MGCmYMe9i7uGOidbo9F4qvpfDyUv\nPM4rKqdtAkUqwk++L+lqWN59wX1UlXx3ins=\n=tUgD\n-----END PGP MESSAGE-----",
        param: "privKey=(DemoUser private key), pubKey=(DemoUser public key), passphrase=''",
        out: "✓",
        desc: "Decrypts an authenticated OpenPGP message and verifies the embedded signature",
        run: {
          dir: "run",
          params: {
            privKey: "-----BEGIN PGP PRIVATE KEY BLOCK-----\n\nxVgEaxfPuxYJKwYBBAHaRw8BAQdAiGnfKj6zbESAVENl5FNAEgdUque/049f\nIO8waqxFIg4AAQDeT2pFbeHPanvqfRslZv0DxbOtT6MuLC1gQ9Tmk8F4lRBI\nzRtEZW1vVXNlciA8ZGVtb0BleGFtcGxlLmNvbT7CjAQQFgoAPgWCaxfPuwQL\nCQcICZDdvAyoppD9ZQMVCAoEFgACAQIZAQKbAwIeARYhBItKF6DZIcWF70sA\nUt28DKimkP1lAADFIgD8Dg6tdYqZKrJUZmPOXqD/HjG2BJs688Sf8NKXqrcZ\nlH8BAOrV2Nyxlzl4X/u9nxZ8ZaTuNwWyKX63gqJSIpXv9YQAx10EaxfPuxIK\nKwYBBAGXVQEFAQEHQAcWPXPAQba5fVpk6n2DXRxmXOI8D7rSUaeIBFwVx9Rm\nAwEIBwAA/0s4jQpt6bNwNXfGWhThqdKZ0cPNYoz1bTFlOz8zPKPQEQrCeAQY\nFgoAKgWCaxfPuwmQ3bwMqKaQ/WUCmwwWIQSLSheg2SHFhe9LAFLdvAyoppD9\nZQAAGioA/jHM2TnTWmGxTyr3oDWqczBwFQokyDuRnbw0lzBrmIHqAPwKh0+S\nEUYNYEs6x7ULsDHxK1Sn9saq47WH7Pkx85rUCw==\n=uPxZ\n-----END PGP PRIVATE KEY BLOCK-----",
            passphrase: "",
            pubKey: "-----BEGIN PGP PUBLIC KEY BLOCK-----\n\nxjMEaxfPuxYJKwYBBAHaRw8BAQdAiGnfKj6zbESAVENl5FNAEgdUque/049f\nIO8waqxFIg7NG0RlbW9Vc2VyIDxkZW1vQGV4YW1wbGUuY29tPsKMBBAWCgA+\nBYJrF8+7BAsJBwgJkN28DKimkP1lAxUICgQWAAIBAhkBApsDAh4BFiEEi0oX\noNkhxYXvSwBS3bwMqKaQ/WUAAMUiAPwODq11ipkqslRmY85eoP8eMbYEmzrz\nxJ/w0peqtxmUfwEA6tXY3LGXOXhf+72fFnxlpO43BbIpfreColIile/1hADO\nOARrF8+7EgorBgEEAZdVAQUBAQdABxY9c8BBtrl9WmTqfYNdHGZc4jwPutJR\np4gEXBXH1GYDAQgHwngEGBYKACoFgmsXz7sJkN28DKimkP1lApsMFiEEi0oX\noNkhxYXvSwBS3bwMqKaQ/WUAABoqAP4xzNk501phsU8q96A1qnMwcBUKJMg7\nkZ28NJcwa5iB6gD8CodPkhFGDWBLOse1C7Ax8StUp/bGquO1h+z5MfOa1As=\n=CQlW\n-----END PGP PUBLIC KEY BLOCK-----",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Treat decryption that succeeds with an invalid signature as tampered or spoofed—do not trust the recovered plaintext.",
      "If the ciphertext has no embedded signature, `pubKey` is optional and only decryption runs.",
      "Use `pgp` decode when you only need decryption without signature verification.",
    ],
    aka: [
      "PGP decrypt and verify", "OpenPGP decrypt verify", "GPG decrypt and check signature",
      "authenticated PGP decryption", "RFC 4880 decrypt verify", "openpgp.js decrypt verify",
      "verify embedded PGP sig", "PGP message verification", "PGP combined decrypt verify",
      "GPG decrypt check KeyID",
    ],
  },
  pgpParseKey: {
    what: "PGP Key Parser inspects OpenPGP ASCII-armored public or private key blocks and lists User IDs, primary and subkey algorithms, KeyIDs, creation timestamps, capabilities, and V4 fingerprints.",
    principle:
      "OpenPGP keyrings (RFC 4880 Section 5.5) store a primary key packet (`Public-Key` tag 6 or `Secret-Key` tag 5), User ID packets (`tag 13`), binding self-signatures (`tag 2`), and one or more subkey packets (`tag 14` / `tag 7`).\n\n" +
      "The parser decodes the armored packet stream with `openpgp.js` and inspects each key and subkey's algorithm identifier, creation timestamp, 160-bit SHA-1 V4 fingerprint, and inferred encrypt/sign capability.",
    usage:
      "Paste an ASCII-armored `PGP PUBLIC KEY BLOCK` or `PGP PRIVATE KEY BLOCK` into `armored` and run.",
    examples: [
      {
        in: "",
        param: "armored=(DemoUser Curve25519 armored public key block)",
        out: "8B4A17A0D921C585EF4B0052DDBC0CA8A690FD65",
        desc: "Inspects the DemoUser OpenPGP key block, printing primary EdDSA and ECDH subkey fingerprints",
        run: {
          dir: "run",
          params: {
            armored: "-----BEGIN PGP PUBLIC KEY BLOCK-----\n\nxjMEaxfPuxYJKwYBBAHaRw8BAQdAiGnfKj6zbESAVENl5FNAEgdUque/049f\nIO8waqxFIg7NG0RlbW9Vc2VyIDxkZW1vQGV4YW1wbGUuY29tPsKMBBAWCgA+\nBYJrF8+7BAsJBwgJkN28DKimkP1lAxUICgQWAAIBAhkBApsDAh4BFiEEi0oX\noNkhxYXvSwBS3bwMqKaQ/WUAAMUiAPwODq11ipkqslRmY85eoP8eMbYEmzrz\nxJ/w0peqtxmUfwEA6tXY3LGXOXhf+72fFnxlpO43BbIpfreColIile/1hADO\nOARrF8+7EgorBgEEAZdVAQUBAQdABxY9c8BBtrl9WmTqfYNdHGZc4jwPutJR\np4gEXBXH1GYDAQgHwngEGBYKACoFgmsXz7sJkN28DKimkP1lApsMFiEEi0oX\noNkhxYXvSwBS3bwMqKaQ/WUAABoqAP4xzNk501phsU8q96A1qnMwcBUKJMg7\nkZ28NJcwa5iB6gD8CodPkhFGDWBLOse1C7Ax8StUp/bGquO1h+z5MfOa1As=\n=CQlW\n-----END PGP PUBLIC KEY BLOCK-----",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Private PGP key blocks contain the public key packets too, so parsing a private key shows all public metadata as well.",
      "Always verify identity via the full 40-hex fingerprint rather than short 8-hex KeyIDs.",
      "Subkeys commonly separate roles: primary key for signing/certifying (`eddsa`), subkey for encryption (`ecdh`).",
    ],
    aka: [
      "PGP key parser", "OpenPGP key inspect", "GPG key info", "RFC 4880 packet parser",
      "PGP fingerprint reader", "PGP subkey list", "ASCII Armor key parser", "openpgp.js readKey",
      "PGP User ID extract", "PGP KeyID inspector",
    ],
  },

  ed25519KeyGen: {
    what: "Ed25519 Key Generation produces a 32-byte Ed25519 seed private key and its 32-byte compressed Edwards25519 public key per RFC 8032 Section 5.1.5.",
    principle:
      "Ed25519 hashes the 32-byte secret seed with SHA-512 to obtain 64 bytes `h`: the lower 32 bytes are clamped into scalar $a$ (`h[0] &= 248; h[31] &= 127; h[31] |= 64`) and the upper 32 bytes form the nonce prefix.\n\n" +
      "The public key `A` is the 32-byte compressed encoding of the curve point $A = [a]B$ on Twisted Edwards curve $-x^2 + y^2 = 1 + d x^2 y^2$ over $\\mathbb{F}_{2^{255}-19}$.",
    formulas: [
      {
        tex: "h = \\mathrm{SHA512}(\\mathrm{sk}), \\quad a = \\mathrm{clamp}(h_{0..31}), \\quad A = \\mathrm{encode}([a]B)",
        caption: "RFC 8032 Section 5.1.5 Ed25519 public key derivation from 32-byte seed",
      },
    ],
    usage:
      "Leave the main input empty. Optionally supply a 32-byte (64-hex) seed in `priv` for reproducible vectors or leave blank for random generation. Outputs hex keys and `ed25519_priv.hex` / `ed25519_pub.hex`.",
    examples: [
      {
        in: "",
        param: "priv=9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60",
        out: "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a",
        desc: "Reproduces the RFC 8032 Section 7.1 TEST 1 public key from the 32-byte private seed",
        run: {
          dir: "run",
          params: { priv: "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60" },
          match: "contains",
        },
      },
    ],
    tips: [
      "In Ed25519, the 32-byte `priv` seed is the private key itself; the 64-byte OpenSSH/libsodium private format is simply `seed || pub`.",
      "Public keys are always 32 bytes (64 hex chars) encoding $y$ in little-endian with the sign bit of $x$ in the MSB.",
      "Reference: IETF RFC 8032 Section 5.1.5 & Section 7.1.",
    ],
    aka: [
      "Ed25519 keygen", "Ed25519 key generation", "Edwards25519 key pair", "RFC 8032 keygen",
      "EdDSA key generator", "32-byte seed Ed25519", "Ed25519 public key", "Curve25519 EdDSA key",
      "SHA-512 clamped scalar", "Ed25519 seed to pubkey",
    ],
  },

  ed25519Sign: {
    what: "Ed25519 Sign deterministically generates a 64-byte `R || S` EdDSA signature over arbitrary messages using SHA-512 per RFC 8032 Section 5.1.6.",
    principle:
      "Using the 64-byte SHA-512 expansion $(a, \\mathrm{prefix})$ of the 32-byte private key `sk`, signing computes the deterministic nonce $r = \\mathrm{SHA512}(\\mathrm{prefix} \\parallel M) \\bmod L$, curve point $R = [r]B$, challenge $k = \\mathrm{SHA512}(R \\parallel A \\parallel M) \\bmod L$, and response $S = (r + k \\cdot a) \\bmod L$.\n\n" +
      "Because `r` is derived deterministically from `prefix` and `M`, Ed25519 eliminates ECDSA's random-nonce reuse vulnerability. The output concatenates 32-byte `R` and 32-byte little-endian `S` and runs a self-verification check.",
    formulas: [
      {
        tex: "r = \\mathrm{SHA512}(\\mathrm{prefix} \\parallel M) \\bmod L, \\quad R = [r]B, \\quad S = (r + \\mathrm{SHA512}(R \\parallel A \\parallel M) \\cdot a) \\bmod L",
        caption: "RFC 8032 Section 5.1.6 deterministic Ed25519 signing equations",
      },
    ],
    usage:
      "Enter the message in the main input (supports raw bytes or UTF-8 text; empty input signs the empty byte string `\"\"`), supply the 32-byte (64-hex) private key `priv`, and run.",
    examples: [
      {
        in: "",
        param: "priv=9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60 (empty message)",
        out: "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b",
        desc: "Reproduces RFC 8032 Section 7.1 TEST 1 official 64-byte Ed25519 signature for the empty message",
        run: {
          dir: "run",
          params: { priv: "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Ed25519 signatures are 64 bytes: the first 32 bytes are `R` and the last 32 bytes are little-endian scalar `S`.",
      "Deterministic signing means identical `(priv, message)` inputs always yield the exact same 64-byte signature.",
      "Reference: IETF RFC 8032 Section 7.1 official test vectors.",
    ],
    aka: [
      "Ed25519 sign", "Ed25519 signature", "RFC 8032 sign", "deterministic EdDSA",
      "64-byte R S signature", "Edwards25519 sign", "PureEdDSA sign", "Ed25519 SHA-512 sign",
      "Ed25519 test vector", "EdDSA signing tool",
    ],
  },

  ed25519Verify: {
    what: "Ed25519 Verify validates a 64-byte `R || S` signature against a 32-byte compressed public key `pub` and message per RFC 8032 Section 5.1.7.",
    principle:
      "The verifier checks that `pub` (32B) and `R` (first 32B of `sig`) decode to valid points on Edwards25519 and enforces canonical scalar range $0 \\le S < L$ (rejecting malleable encodings).\n\n" +
      "It computes $k = \\mathrm{SHA512}(R \\parallel A \\parallel M) \\bmod L$ and verifies the group equation $[S]B \\stackrel{?}{=} R + [k]A$ (or cofactored $[8][S]B = [8]R + [8][k]A$).",
    formulas: [
      {
        tex: "0 \\le S < L, \\quad k = \\mathrm{SHA512}(R \\parallel A \\parallel M) \\bmod L, \\quad [S]B \\stackrel{?}{=} R + [k]A",
        caption: "RFC 8032 Section 5.1.7 Ed25519 verification and malleability bound",
      },
    ],
    usage:
      "Enter the signed message in the main input (supports raw bytes or text), provide 32-byte (64-hex) `pub` and 64-byte (128-hex) `sig`, then run.",
    examples: [
      {
        in: "",
        param: "pub=d75a98...07511a, sig=e55643...7a100b (empty message)",
        out: "✓",
        desc: "Verifies the RFC 8032 Section 7.1 TEST 1 official Ed25519 signature",
        run: {
          dir: "run",
          params: {
            pub: "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a",
            sig: "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Make sure message bytes match exactly (text vs raw bytes view); even an added newline invalidates the signature.",
      "RFC 8032 strictly requires $S < L$ to defeat signature malleability ($S + L$ is rejected).",
      "Reference: IETF RFC 8032 Section 5.1.7.",
    ],
    aka: [
      "Ed25519 verify", "Ed25519 signature verification", "RFC 8032 Section 5.1.7", "Edwards25519 verify",
      "EdDSA verify", "Ed25519 malleability check", "64-byte signature verify", "PureEdDSA verify",
      "Ed25519 R S verify", "verify Ed25519 key",
    ],
  },

  dsaParamGen: {
    what: "DSA Parameter & Key Pair Generation produces DSA domain parameters `(p, q, g)` and key pair `(x, y)` for `(L, N)` sizes `(2048, 224)`, `(2048, 256)`, and `(3072, 256)`.",
    principle:
      "The generator creates an $N$-bit prime $q$, searches for an $L$-bit prime $p = k \\cdot q + 1$, finds a subgroup generator $g = h^{(p-1)/q} \\bmod p > 1$ of order $q$, draws private key $x \\in [1, q-1]$, and computes public key $y = g^x \\bmod p$.\n\n" +
      "Deprecated 1024-bit and smaller parameter sizes are disallowed per NIST SP 800-131A Rev.2 (and note that FIPS 186-5 retired DSA key generation altogether, retaining only legacy signature verification); use smaller toy parameters manually in `dsaSign`/`dsaVerify` for classroom exercises.",
    formulas: [
      {
        tex: "q \\mid (p - 1), \\quad g = h^{(p - 1)/q} \\bmod p > 1, \\quad y = g^x \\bmod p \\; (1 \\le x < q)",
        caption: "DSA subgroup generator and public key equations",
      },
    ],
    usage:
      "Leave the main input empty, select `ln` (`2048/256` default, `2048/224`, or `3072/256`), and run. Pure-JS prime search for 2048/3072-bit `p` can take several seconds; outputs decimal parameters and downloadable `dsa_pub_*.txt` / `dsa_priv_*.txt` files.",
    examples: [
      {
        in: "(no input)",
        param: "ln=2048/256",
        out: "p(2048-bit prime) = ..., q(256-bit prime) = ..., g = ..., x = ..., y = ...",
        desc: "Generates fresh 2048/256-bit DSA domain parameters and public/private key pair",
      },
    ],
    tips: [
      "Note the standard evolution: FIPS 186-4 allowed 2048/3072-bit generation, while FIPS 186-5 removed DSA generation entirely.",
      "For small CTF/textbook examples such as `p=283, q=47, g=60`, enter the parameters directly in `dsaSign`, `dsaVerify`, or `dsaReuseK`.",
      "Never reuse `g = 1` or degenerate small subgroups in real keys; `g^q mod p` must equal `1` with `g > 1`.",
    ],
    aka: [
      "DSA parameter generation", "DSA keygen", "FIPS 186-4 DSA", "DSA p q g generator",
      "DSA 2048 256", "SP 800-131A DSA", "finite field DSA key", "DSA subgroup generator",
      "generate DSA keypair", "Digital Signature Algorithm keygen",
    ],
  },

  dsaSign: {
    what: "DSA Sign computes a Digital Signature Algorithm `(r, s)` signature over either a direct integer hash $H(m)$ (`int`) or `SHA-1(text)` using parameters `(p, q, g)`, private key `x`, and per-message nonce `k`.",
    principle:
      "Given message digest integer $z$, random (or fixed teaching) nonce $k \\in [1, q - 1]$, and private key $x \\in [1, q - 1]$, DSA computes $r = (g^k \\bmod p) \\bmod q$ and $s = k^{-1}(z + x \\cdot r) \\bmod q$, retrying if $r = 0$ or $s = 0$.\n\n" +
      "Every signature must use an unpredictable, unique $k$; reusing $k$ across two different messages immediately exposes both $k$ and $x$ via `dsaReuseK`.",
    formulas: [
      {
        tex: "r = (g^k \\bmod p) \\bmod q, \\quad s = k^{-1}(z + x \\cdot r) \\bmod q",
        caption: "FIPS 186-4 DSA signature generation formulas",
      },
    ],
    usage:
      "Enter the integer `H(m)` (when `hashMode=int`) or plaintext message (when `hashMode=sha1`) in the main input, fill decimal `p`, `q`, `g`, `x`, and optional fixed `k` (leave blank for random), then run.",
    examples: [
      {
        in: "12345",
        param: "hashMode=int, p=283, q=47, g=60, x=24, k=7",
        out: "r = 28\ns = 40",
        desc: "Signs integer digest `12345` with toy DSA parameters and fixed `k = 7`, matching `r = 28, s = 40`",
        run: {
          dir: "run",
          params: { hashMode: "int", p: "283", q: "47", g: "60", x: "24", k: "7" },
          match: "contains",
        },
      },
    ],
    tips: [
      "The default demo parameters (`p=283, q=47, g=60, x=24`) allow instant hand-calculation cross-checks.",
      "Signing two different messages with the same `k` produces identical `r` values—an immediate tell for `dsaReuseK`.",
      "Both `r = 0` and `s = 0` are forbidden by FIPS 186-4 and rejected automatically.",
    ],
    aka: [
      "DSA sign", "Digital Signature Algorithm sign", "FIPS 186-4 sign", "DSA r s signature",
      "DSA fixed nonce", "DSA integer hash sign", "DSA SHA-1 sign", "modular DSA sign",
      "DSA teaching demo", "sub-group signature DSA",
    ],
  },

  dsaVerify: {
    what: "DSA Verify validates a DSA signature `(r, s)` against domain parameters `(p, q, g)`, public key `y`, and message digest `z` per FIPS 186-4 Section 4.",
    principle:
      "After verifying $0 < r < q$ and $0 < s < q$, the verifier computes $w = s^{-1} \\bmod q$, $u_1 = (z \\cdot w) \\bmod q$, $u_2 = (r \\cdot w) \\bmod q$, and $v = ((g^{u_1} y^{u_2}) \\bmod p) \\bmod q$.\n\n" +
      "Because $y = g^x \\bmod p$, $(g^{u_1} y^{u_2}) \\equiv g^{(z + x r) s^{-1}} \\equiv g^k \\pmod p$, so the signature is valid if and only if $v \\stackrel{?}{=} r$.",
    formulas: [
      {
        tex: "w = s^{-1} \\bmod q, \\quad u_1 = z w \\bmod q, \\quad u_2 = r w \\bmod q, \\quad v = ((g^{u_1} y^{u_2}) \\bmod p) \\bmod q \\stackrel{?}{=} r",
        caption: "FIPS 186-4 DSA signature verification equations",
      },
    ],
    usage:
      "Enter the integer `H(m)` or message text matching `hashMode`, fill `p`, `q`, `g`, `y`, `r`, `s`, and run.",
    examples: [
      {
        in: "12345",
        param: "hashMode=int, p=283, q=47, g=60, y=158, r=28, s=40",
        out: "✓",
        desc: "Verifies DSA signature `(r=28, s=40)` against public key `y = 158` (`v == 28`)",
        run: {
          dir: "run",
          params: { hashMode: "int", p: "283", q: "47", g: "60", y: "158", r: "28", s: "40" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Verification failure often stems from choosing `int` vs `sha1` inconsistently with signing.",
      "If `v` is constant regardless of `z`, inspect `g` and `y` for degenerate values (`0` or `1`).",
      "The tool prints intermediate `v` so you can verify hand calculations step by step.",
    ],
    aka: [
      "DSA verify", "DSA signature verification", "FIPS 186-4 verify", "DSA v equals r",
      "verify DSA r s", "DSA public key check", "modular DSA verify", "Digital Signature verify",
      "DSA u1 u2 w", "legacy DSA verification",
    ],
  },

  dsaReuseK: {
    what: "DSA Nonce Reuse Attack recovers the shared ephemeral nonce `k` and secret private key `x` algebraically from two DSA signatures that share the same `r` value.",
    principle:
      "When two distinct messages $z_1 \\neq z_2$ are signed with the same nonce $k$, both signatures share $r = (g^k \\bmod p) \\bmod q$, while $s_1 \\equiv k^{-1}(z_1 + x r) \\pmod q$ and $s_2 \\equiv k^{-1}(z_2 + x r) \\pmod q$.\n\n" +
      "Subtracting cancels $x r$: $k(s_1 - s_2) \\equiv z_1 - z_2 \\pmod q$, giving $k = (z_1 - z_2)(s_1 - s_2)^{-1} \\bmod q$ and immediately recovering the private key $x = (s_1 k - z_1) r^{-1} \\bmod q$.",
    formulas: [
      {
        tex: "k = (z_1 - z_2)(s_1 - s_2)^{-1} \\bmod q, \\quad x = (s_1 k - z_1) r^{-1} \\bmod q",
        caption: "Algebraic recovery of nonce k and DSA private key x from repeated r",
      },
    ],
    usage:
      "Provide subgroup order `q`, common `r`, and `(s1, z1)`, `(s2, z2)` (selecting `hashMode` `int` or `sha1`). Optionally fill `p`, `g`, `y` to cross-check $g^x \\bmod p \\stackrel{?}{=} y$.",
    examples: [
      {
        in: "",
        param: "hashMode=int, q=47, r=28, s1=40, z1=12345, s2=32, z2=67890, p=283, g=60, y=158",
        out: "x = 24",
        desc: "Recovers `k = 7` and private key `x = 24` from two DSA signatures sharing `r = 28`",
        run: {
          dir: "run",
          params: {
            hashMode: "int",
            q: "47",
            r: "28",
            s1: "40",
            z1: "12345",
            s2: "32",
            z2: "67890",
            p: "283",
            g: "60",
            y: "158",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Whenever two signatures under the same public key have identical `r` (`r1 == r2`), nonce reuse is guaranteed.",
      "The exact same elimination principle breaks ECDSA nonce reuse (see `ecdsaReuseK`) and Schnorr nonce reuse (`schnorrReuseK`).",
      "If `s1 == s2` and `z1 == z2`, the two signatures are for the same message and provide no second independent equation.",
    ],
    aka: [
      "DSA reuse k", "DSA nonce reuse attack", "repeated k DSA", "recover DSA private key",
      "same r DSA attack", "DSA k recovery", "PS3-style nonce reuse", "cryptanalysis DSA",
      "DSA signature leak x", "DSA two signatures same k",
    ],
  },

  csrParse: {
    what: "CSR Parser (PKCS#10) decodes X.509 Certificate Signing Requests in PEM or DER hex per RFC 2986, inspecting subject DN, public key, attributes, requested extensions, and self-signature.",
    principle:
      "A PKCS#10 `CertificationRequest` (RFC 2986 Section 4.1) contains `certificationRequestInfo` (version `0`, X.501 `subject` Name, `subjectPKInfo`, and `[0] attributes` such as PKCS#9 `challengePassword` OID `1.2.840.113549.1.9.7` or `extensionRequest` OID `1.2.840.113549.1.9.14`), followed by `signatureAlgorithm` and `signature`.\n\n" +
      "Unlike an X.509 certificate, a CSR is self-signed by the applicant's private key to prove possession of the key; the parser verifies RSASSA-PKCS1-v1_5 signatures (RFC 8017) and ECDSA `(r, s)` structural lengths against the curve.",
    usage:
      "Paste a PEM (`-----BEGIN CERTIFICATE REQUEST-----` or `NEW CERTIFICATE REQUEST`) or DER hex CSR into the input box and run. Outputs decoded fields and downloadable `request.der`.",
    examples: [
      {
        in: "-----BEGIN CERTIFICATE REQUEST-----\nMIGaME4CAQAwGzEZMBcGA1UEAwwQZGVtby5leGFtcGxlLmNvbTAqMAUGAytlcAMh\nABERERERERERERERERERERERERERERERERERERERERERoAAwBQYDK2VwA0EAIiIi\nIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIi\nIiIiIiIiIiIiIiIiIg==\n-----END CERTIFICATE REQUEST-----",
        param: "no parameters",
        out: "CN=demo.example.com",
        desc: "Parses a minimal Ed25519 PKCS#10 CSR and extracts its RFC 4514 subject DN and raw public key",
        run: { dir: "run", params: {}, match: "contains" },
      },
    ],
    tips: [
      "Inspect `extensionRequest` (`1.2.840.113549.1.9.14`) for requested Subject Alternative Names (SANs) or hidden extensions.",
      "Comparing a CSR against the final issued certificate highlights CA-added or altered fields.",
      "Do not expect a CA issuer chain inside a CSR: CSRs are self-signed by the requester, not signed by a CA.",
    ],
    aka: [
      "CSR parser", "PKCS#10 parser", "certificate signing request", "RFC 2986 parser",
      "openssl req text", "parse .csr PEM", "extensionRequest CSR", "challengePassword CSR",
      "X.509 request decoder", "PKI CSR inspector",
    ],
  },

  crlParse: {
    what: "X.509 CRL Parser decodes Certificate Revocation Lists in PEM or DER hex per RFC 5280 Section 5.1, listing issuer DN, update window, revoked serials, entry reasons, and CRL extensions.",
    principle:
      "An RFC 5280 `CertificateList` wraps `tbsCertList` (optional `version` defaulting to `v1` or `1` for `v2`, `signature`, `issuer`, `thisUpdate`, optional `nextUpdate`, `revokedCertificates`, and `[0] crlExtensions` such as `cRLNumber`, `deltaCRLIndicator`, and `authorityKeyIdentifier`), alongside outer `signatureAlgorithm` and `signatureValue`.\n\n" +
      "The parser checks outer vs inner `signatureAlgorithm` equality (RFC 5280 Section 5.1.1.2), computes expiration status relative to `nextUpdate`, and expands per-entry `cRLReason` codes and `invalidityDate`.",
    usage:
      "Paste a PEM (`-----BEGIN X509 CRL-----`) or DER hex CRL into the input box and run. Outputs decoded metadata, revoked certificate list, and `crl.der`.",
    examples: [
      {
        in: "-----BEGIN X509 CRL-----\nMIG4MGQCAQEwDQYJKoZIhvcNAQELBQAwGzEZMBcGA1UEAwwQZGVtby5leGFtcGxl\nLmNvbRcNMjYwOTAxMDAwMDAwWhcNMjYwOTE1MDAwMDAwWjAVMBMCAhmKFw0yNjA5\nMDIwMDAwMDBaMA0GCSqGSIb3DQEBCwUAA0EAMzMzMzMzMzMzMzMzMzMzMzMzMzMz\nMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMzMw==\n-----END X509 CRL-----",
        param: "no parameters",
        out: "19:8A",
        desc: "Parses an X.509 v2 CRL and displays issuer `demo.example.com`, update window, and revoked serial `19:8A`",
        run: { dir: "run", params: {}, match: "contains" },
      },
    ],
    tips: [
      "Always check both `nextUpdate` freshness and `cRLNumber`: an outdated CRL cannot prove a certificate has not since been revoked.",
      "If `revokedCertificates` is absent on a v1 CRL, zero certificates are revoked.",
      "Reference: IETF RFC 5280 Section 5 (CRL and CRL Extensions Profile).",
    ],
    aka: [
      "CRL parser", "X.509 CRL", "certificate revocation list", "RFC 5280 CRL",
      "openssl crl text", "parse .crl PEM", "revoked certificates parser", "cRLNumber parser",
      "cRLReason code", "PKI revocation inspector",
    ],
  },

  paillierKeyGen: {
    what: "Paillier Key Generation creates a Paillier additively homomorphic encryption key pair `(n, g)` and `(lambda, mu)` per Paillier (1999).",
    principle:
      "Choosing two equal-length random primes $p$ and $q$, the modulus is $n = p \\cdot q$, standard simplified generator is $g = n + 1$, private key exponent is $\\lambda = \\mathrm{lcm}(p - 1, q - 1)$, and decryption factor is $\\mu = (L(g^\\lambda \\bmod n^2))^{-1} \\bmod n$ where $L(u) = (u - 1) / n$.\n\n" +
      "Choosing $g = n + 1$ simplifies $(n + 1)^\\lambda \\equiv 1 + \\lambda n \\pmod{n^2}$, so $L(g^\\lambda \\bmod n^2) = \\lambda$ and $\\mu = \\lambda^{-1} \\bmod n$.",
    formulas: [
      {
        tex: "n = p \\cdot q, \\quad g = n + 1, \\quad \\lambda = \\mathrm{lcm}(p - 1, q - 1), \\quad \\mu = \\bigl(L(g^\\lambda \\bmod n^2)\\bigr)^{-1} \\bmod n",
        caption: "Paillier 1999 key generation equations with L(u) = (u - 1) / n",
      },
    ],
    usage:
      "Leave the main input empty, choose modulus size `bits` (`16..4096`, default `256` for fast demos), and run. Outputs `n`, `g`, `lambda`, `mu`, `p`, `q`, and separate `paillier_pub_*.txt` / `paillier_priv_*.txt` files.",
    examples: [
      {
        in: "(no input)",
        param: "bits=256",
        out: "n = ..., g = n+1, lambda = ..., mu = ... (plus paillier_pub_256.txt and paillier_priv_256.txt)",
        desc: "Generates a 256-bit teaching Paillier homomorphic key pair",
      },
    ],
    tips: [
      "Breaking Paillier without the private key is equivalent to factoring $n = p \\cdot q$ (Composite Residuosity assumption).",
      "For real-world security, `bits` should be at least `2048`; smaller values (`128`/`256`) are strictly for fast demos.",
      "Chain `paillierKeyGen` -> `paillierCipher` -> `paillierHomAdd` -> `paillierCipher` to test homomorphic addition end-to-end.",
    ],
    aka: [
      "Paillier keygen", "Paillier key generation", "homomorphic encryption keygen", "Paillier 1999",
      "composite residuosity key", "Paillier lambda mu", "additive homomorphic keypair", "Paillier modulus n",
      "e-voting crypto keygen", "Paillier generator n+1",
    ],
  },

  paillierCipher: {
    what: "Paillier Cipher performs bidirectional Paillier encryption (`encode`, probabilistic) and decryption (`decode`, deterministic) modulo $n^2$.",
    principle:
      "To encrypt plaintext integer $m \\in [0, n)$, `encode` draws random $r \\in \\mathbb{Z}_n^*$ and computes $c = g^m \\cdot r^n \\bmod n^2$. Because $r$ is fresh each time, Paillier is semantically secure and re-encrypting the same $m$ yields different ciphertexts.\n\n" +
      "To decrypt $c \\in [0, n^2)$, `decode` evaluates $m = L(c^\\lambda \\bmod n^2) \\cdot \\mu \\bmod n$, where $L(x) = (x - 1) / n$.",
    formulas: [
      {
        tex: "E(m, r) = g^m \\cdot r^n \\bmod n^2, \\quad D(c) = L(c^\\lambda \\bmod n^2) \\cdot \\mu \\bmod n, \\quad L(x) = \\frac{x - 1}{n}",
        caption: "Paillier probabilistic encryption and deterministic decryption formulas",
      },
    ],
    usage:
      "Enter integer `m` (for `encode`) or ciphertext `c` (for `decode`, decimal or `0x` hex) in the main input. Supply public key `n` (and optional `g`, defaulting to `n + 1`) for `encode`, or `n`, `lambda`, and `mu` for `decode`.",
    examples: [
      {
        in: "2849038",
        param: "dir=decode, n=3233, lambda=780, mu=1173",
        out: "15",
        desc: "Decrypts Paillier ciphertext `2849038` modulo $3233^2$ back to integer plaintext `15`",
        run: {
          dir: "decode",
          params: { n: "3233", lambda: "780", mu: "1173" },
          match: "contains",
        },
      },
    ],
    tips: [
      "Inputs must obey strict bounds: $0 \\le m < n$ for encryption and $0 \\le c < n^2$ for decryption.",
      "Encrypting the same plaintext twice intentionally outputs different ciphertexts due to random blinding `r`.",
      "Multiplying two ciphertexts modulo $n^2$ (`paillierHomAdd`) produces an encryption of their sum modulo `n`.",
    ],
    aka: [
      "Paillier cipher", "Paillier encrypt", "Paillier decrypt", "homomorphic cipher",
      "Paillier mod n squared", "probabilistic Paillier", "Paillier L function", "additive homomorphic encryption",
      "Paillier 1999 cipher", "integer homomorphic decrypt",
    ],
  },

  paillierHomAdd: {
    what: "Paillier Homomorphic Addition multiplies two Paillier ciphertexts modulo $n^2$ to produce a new ciphertext whose decryption is the sum $m_1 + m_2 \\bmod n$, without ever decrypting.",
    principle:
      "Because $(g^{m_1} r_1^n)(g^{m_2} r_2^n) \\equiv g^{m_1 + m_2} (r_1 r_2)^n \\pmod{n^2}$, multiplying two valid Paillier ciphertexts modulo $n^2$ yields a valid ciphertext of $m_1 + m_2 \\bmod n$ under the same public key $(n, g)$.\n\n" +
      "Similarly, raising a ciphertext to a scalar power $k$ modulo $n^2$ multiplies the underlying plaintext by $k$, and multiplying by $c_2^{-1} \\bmod n^2$ subtracts $m_2$.",
    formulas: [
      {
        tex: "E(m_1) \\cdot E(m_2) \\bmod n^2 = E\\bigl((m_1 + m_2) \\bmod n\\bigr)",
        caption: "Multiplicative ciphertext homomorphism yielding plaintext addition modulo n",
      },
    ],
    usage:
      "Enter two ciphertexts (separated by comma, space, or newline, decimal or `0x` hex) in the main input, supply public modulus `n`, and run. Decrypt the resulting ciphertext in `paillierCipher` to confirm $(m_1 + m_2) \\bmod n$.",
    examples: [
      {
        in: "2849038\n6279644",
        param: "n=3233",
        out: "1703819",
        desc: "Multiplies $E(15)$ and $E(20)$ modulo $3233^2$ to obtain ciphertext `1703819`, which decrypts to `35`",
        run: { dir: "run", params: { n: "3233" }, match: "contains" },
      },
    ],
    tips: [
      "Both ciphertexts must be encrypted under the exact same public modulus `n`.",
      "To subtract $m_2$, compute $c_2^{-1} \\bmod n^2$ via `rsaModinv` and multiply with `c_1` here.",
      "Homomorphic ciphertext malleability is a classic CTF web/crypto scenario: anyone with public `n` can tamper with encrypted votes or balances.",
    ],
    aka: [
      "Paillier homomorphic add", "Paillier E(m1)*E(m2)", "ciphertext addition", "encrypted tallying",
      "homomorphic tally", "Paillier malleability", "e-voting homomorphic add", "mod n squared multiply",
      "partial homomorphic encryption", "add encrypted integers",
    ],
  },

  schnorrKeyGen: {
    what: "Schnorr Key Generation creates a `secp256k1` Schnorr private scalar $d \\in [1, n - 1]$ and corresponding affine public point $P = [d]G = (P_x, P_y)$.",
    principle:
      "Schnorr signatures operate over the prime-order group `secp256k1` (curve order $n$). Choosing a uniform random private key $d \\in [1, n - 1]$, the public key is the elliptic-curve scalar product $P = [d]G = (P_x, P_y)$.\n\n" +
      "Unlike Bitcoin BIP-340 (which uses x-only 32-byte public keys and tagged hashes), this tool uses the classic full-point $(P_x, P_y)$ and $(e, s)$ teaching representation.",
    formulas: [
      {
        tex: "d \\in [1, n - 1], \\quad P = (P_x, P_y) = [d]G \\in \\mathrm{secp256k1}",
        caption: "secp256k1 Schnorr key pair relationship",
      },
    ],
    usage:
      "Leave the main input empty and run directly. Outputs 32-byte hex `d`, `Px`, `Py`, and separate `schnorr_priv.hex` / `schnorr_pub.hex` download files.",
    examples: [
      {
        in: "(no input)",
        param: "no parameters",
        out: "d = ..., Px = ..., Py = ... (32-byte secp256k1 scalars/coordinates)",
        desc: "Generates a fresh random secp256k1 Schnorr private scalar and public point",
      },
    ],
    tips: [
      "Note that this classic `(e, s)` representation differs from BIP-340's `(R_x, s)` x-only format used in Taproot.",
      "Keep `d` secret: anyone with two signatures sharing the same nonce `k` can recover `d` immediately using `schnorrReuseK`.",
      "The linear verification equation $s \\cdot G = R + e \\cdot P$ makes Schnorr naturally friendly to MuSig multi-signature aggregation.",
    ],
    aka: [
      "Schnorr keygen", "Schnorr key generation", "secp256k1 Schnorr key", "Schnorr public private key",
      "classic Schnorr keypair", "EC Schnorr key", "MuSig keygen basis", "Schnorr d Px Py",
      "elliptic curve Schnorr key", "generate Schnorr key",
    ],
  },

  schnorrSign: {
    what: "Schnorr Sign creates a classic `secp256k1` Schnorr signature `(e, s)` using challenge $e = H(R_x \\parallel P_x \\parallel M) \\bmod n$ and response $s = (k + e \\cdot d) \\bmod n$.",
    principle:
      "Given private key $d$ (with $P = [d]G$) and nonce $k \\in [1, n - 1]$ (random by default, or fixed for demonstrating nonce reuse), signing computes $R = [k]G$, hashes $e = \\mathrm{SHA256}(R_x \\parallel P_x \\parallel M) \\bmod n$, and computes $s = (k + e \\cdot d) \\bmod n$.\n\n" +
      "Because `s` is linear in both `k` and `d`, repeating `k` across two distinct messages allows algebraic recovery of `d` via `schnorrReuseK`.",
    formulas: [
      {
        tex: "R = [k]G, \\quad e = H(R_x \\parallel P_x \\parallel M) \\bmod n, \\quad s = (k + e \\cdot d) \\bmod n",
        caption: "Classic secp256k1 Schnorr signing equations",
      },
    ],
    usage:
      "Enter the message in the main input, provide 32-byte hex `priv` ($d$, leave blank for random) and optional `nonce` ($k$, leave blank for random), then run.",
    examples: [
      {
        in: "alpha",
        param: "priv=0000...0007, nonce=0000...0009",
        out: "e = 1c873cca937a4bcb089e3df742e92c6cd9eb677237066a0d5926c2b275cdb2b8\ns = c7b2a98a0858128d3c53b1c2d46036f9f56fd41f812ce65d700f52e1389fe311",
        desc: "Signs `alpha` deterministically with fixed `d = 7` and `k = 9` on secp256k1",
        run: {
          dir: "run",
          params: {
            priv: "0000000000000000000000000000000000000000000000000000000000000007",
            nonce: "0000000000000000000000000000000000000000000000000000000000000009",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Never fix or reuse `nonce` in production; use `nonce` only when demonstrating or reproducing nonce-reuse attacks.",
      "Signing outputs `(e, s)` in 64-char hex along with `(Px, Py)` for immediate verification in `schnorrVerify`.",
      "Note that `s = k + e*d` here has a `+` sign (so verification computes $R' = [s]G - [e]P$).",
    ],
    aka: [
      "Schnorr sign", "Schnorr signature", "secp256k1 Schnorr sign", "Schnorr e s",
      "classic Schnorr signature", "Fiat-Shamir Schnorr", "Schnorr fixed nonce", "EC Schnorr sign",
      "linear signature Schnorr", "Schnorr 91 sign",
    ],
  },

  schnorrVerify: {
    what: "Schnorr Verify validates a classic `secp256k1` Schnorr signature `(e, s)` against public key `(pubX, pubY)` and message by checking $H(R'_x \\parallel P_x \\parallel M) \\bmod n \\stackrel{?}{=} e$.",
    principle:
      "Using the linearity of $s \\equiv k + e \\cdot d \\pmod n$, the verifier reconstructs the commitment point $R' = [s]G - [e]P = [k + e d]G - [e d]G = [k]G = R$, recomputes challenge $e' = H(R'_x \\parallel P_x \\parallel M) \\bmod n$, and checks $e' \\stackrel{?}{=} e$.\n\n" +
      "Any alteration to the message, `P`, `e`, or `s` invalidates $e' = e$.",
    formulas: [
      {
        tex: "R' = [s]G - [e]P, \\quad e' = H(R'_x \\parallel P_x \\parallel M) \\bmod n \\stackrel{?}{=} e",
        caption: "Classic secp256k1 Schnorr verification equation",
      },
    ],
    usage:
      "Enter the original message in the main input, provide 32-byte hex `pubX`, `pubY`, `e`, and `s`, then run.",
    examples: [
      {
        in: "alpha",
        param: "pubX=5cbdf0...c4f9bc, pubY=6aebca...7264da, e=1c873c...cdb2b8, s=c7b2a9...9fe311",
        out: "✓",
        desc: "Verifies the secp256k1 Schnorr signature `(e, s)` over `alpha`",
        run: {
          dir: "run",
          params: {
            pubX: "5cbdf0646e5db4eaa398f365f2ea7a0e3d419b7e0330e39ce92bddedcac4f9bc",
            pubY: "6aebca40ba255960a3178d6d861a54dba813d0b813fde7b5a5082628087264da",
            e: "1c873cca937a4bcb089e3df742e92c6cd9eb677237066a0d5926c2b275cdb2b8",
            s: "c7b2a98a0858128d3c53b1c2d46036f9f56fd41f812ce65d700f52e1389fe311",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Verify `pubX`, `pubY`, `e`, and `s` are hexadecimal values (not decimal).",
      "Because this classic variant hashes `R_x || P_x || M`, it is not compatible with BIP-340 Taproot signatures.",
      "Changing a single byte of the message immediately breaks `e' == e`.",
    ],
    aka: [
      "Schnorr verify", "Schnorr signature verification", "secp256k1 Schnorr verify", "verify Schnorr e s",
      "R' = sG - eP", "EC Schnorr verify", "Schnorr check signature", "Fiat-Shamir verify",
      "Schnorr public key verify", "Schnorr equation check",
    ],
  },

  schnorrReuseK: {
    what: "Schnorr Nonce Reuse Attack algebraically recovers the `secp256k1` private key `d` and shared nonce `k` from two Schnorr signatures `(e1, s1)` and `(e2, s2)` produced with the same `k`.",
    principle:
      "When two distinct messages share nonce $k$, their responses satisfy $s_1 \\equiv k + e_1 \\cdot d \\pmod n$ and $s_2 \\equiv k + e_2 \\cdot d \\pmod n$.\n\n" +
      "Subtracting eliminates $k$: $s_1 - s_2 \\equiv (e_1 - e_2) \\cdot d \\pmod n$, giving private key $d = (s_1 - s_2)(e_1 - e_2)^{-1} \\bmod n$ and nonce $k = (s_1 - e_1 \\cdot d) \\bmod n$ in a single modular inverse.",
    formulas: [
      {
        tex: "d = (s_1 - s_2)(e_1 - e_2)^{-1} \\bmod n, \\quad k = (s_1 - e_1 \\cdot d) \\bmod n",
        caption: "Exact private key and nonce recovery from two Schnorr signatures sharing k",
      },
    ],
    usage:
      "Fill slots/params `e1`, `s1`, `e2`, `s2` (decimal or `0x`-prefixed hex) from two signatures that used the same nonce `k`, and run to recover `d` and `k` in 64-char hex.",
    examples: [
      {
        in: "",
        param: "e1=0x1c873c..., s1=0xc7b2a9..., e2=0xa37887..., s2=0x784bb1...",
        out: "0000000000000000000000000000000000000000000000000000000000000007",
        desc: "Recovers private key `d = 7` and nonce `k = 9` from two `secp256k1` Schnorr signatures sharing `k`",
        run: {
          dir: "run",
          params: {
            e1: "0x1c873cca937a4bcb089e3df742e92c6cd9eb677237066a0d5926c2b275cdb2b8",
            s1: "0xc7b2a98a0858128d3c53b1c2d46036f9f56fd41f812ce65d700f52e1389fe311",
            e2: "0xa37887137614de6587482d5dcac192d2d1ea575ff93b76be854d5bc0a33aff62",
            s2: "0x784bb1883a9214c6b2f93d908b4b03c8d2acf005137dbe46a5d4081135c3f6b3",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "Note the input parser: `schnorrReuseK` uses `parseBig`, so prefix hexadecimal values with `0x` (otherwise they are parsed as decimal!).",
      "For BIP-340-style `(R_x, s)` signatures, two signatures sharing the same `R_x` share the same nonce `k`.",
      "Even partial nonce leakage across multiple signatures can be escalated into full key recovery via lattice attacks.",
    ],
    aka: [
      "Schnorr reuse k", "Schnorr nonce reuse attack", "Schnorr private key recovery", "repeated nonce Schnorr",
      "recover d from e1 s1 e2 s2", "Schnorr linear key leak", "secp256k1 nonce reuse", "Schnorr k reuse",
      "Schnorr same R attack", "cryptanalysis Schnorr",
    ],
  },
};
