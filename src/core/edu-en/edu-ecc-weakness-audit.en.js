export default {
  eccWeaknessAudit: {
    what: "Unified ECC and SM2 cryptographic weakness auditor supporting public-key extraction, live attack recommendation, and 8 verified key/plaintext recovery and container inspection vectors.",
    principle: "Although ECDSA and SM2 operate over prime-order elliptic curve groups (sm2p256v1, P-224, P-256, P-384, P-521, secp256k1), their signing equations and ciphertext containers differ fundamentally. After parsing public keys from compressed (02/03), uncompressed (04), raw x||y hex, Base64, SPKI PEM, or X.509 PEM/DER certificates, the auditor scores attack readiness from populated inputs and verifies every recovered private scalar d, server share d2, nonce k, or SM2 plaintext via elliptic-curve point multiplication and SM3 C3 authentication.\n\nSignature vectors cover nonce reuse (rrss_d with automatic low-s sign-flip testing for ECDSA and the SM2 invariant r1 - e1 ≡ r2 - e2 (mod n)), r-omitted SM2 fixed-k recovery (eess_d), affine nonce relations k2 = a*k1 + b (linear_k_d), known-k to private-key recovery (rsk_d), known-d to nonce recovery (rsd_k), and two-party SM2 collaborative signing attacks (k3 = k2 leakage and rsd1_d2 share extraction). Encryption vectors provide ASN.1 DER vs. raw SM2 ciphertext inspection and bounded Jacobian incremental weak-k search with AbortSignal support.",
    usage: "Enter parameters directly in the parameter fields or paste a JSON parameter object, PEM SPKI/X.509 certificate, or SM2 ciphertext into the main input. When curve is set to auto, it is inferred from OIDs, point lengths, or SM2 hints. Use mode=recommend to preview ranked attack readiness without executing searches, or mode=auto to audit all applicable vectors (subsequent redundant recoveries are marked skipped_recovered once a secret is verified). Bounded weak-k brute force defaults to maxKRange=100000 starting at startK.",
    examples: [
      {
        in: "",
        param: "mode=rrss_d; curve=p256; P-256 low-s normalized nonce reuse with compressed pubkey verification",
        out: "519b423d715f8b581f4fa8ee59f4771a5b44c8130b4e3eacca54a56dba72b229",
        desc: "ECDSA P-256 nonce reuse with one low-s normalized signature; verifies [d]G == P",
        run: {
          dir: "run",
          params: {
            mode: "rrss_d",
            curve: "p256",
            pubkey: "024457211338ab21c1139c5002f9c95fe4fd46fce4de16986fb8ae4f968cd4d505",
            r1: "8a386d5860becf4c322ac14b515d14e43a762954c31c789711f2b38d3100eeed",
            s1: "99522e0c63b1b634f1702f923c620bcd4035c56e4b50eca32fd50d583af09b75",
            z1: "a59a87d8123c28864a05aa614f332b01995c4bf20e391f3ee529df9cba1d0c5c",
            r2: "8a386d5860becf4c322ac14b515d14e43a762954c31c789711f2b38d3100eeed",
            s2: "74a446e22947126268e3712d1d19992b10803897984e0a94e132f68077cbe773",
            z2: "eb1d35f10a9e5b58c0d16e071b39d70658e42f16a7b922697da372fab2d3b69c",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "mode=eess_d; curve=sm2p256v1; recover SM2 d from (e1,s1,e2,s2) without r1/r2",
        out: "3945208f7b213123acf663123f7f13a9f14d1f4d5b7c2b3a19b2b4e5e6f70819",
        desc: "SM2 r-omitted fixed-k recovery eliminating r via r1 - r2 ≡ e1 - e2, verified against compressed pubkey",
        run: {
          dir: "run",
          params: {
            mode: "eess_d",
            curve: "sm2p256v1",
            pubkey: "039097793008970ba03556ffc30ac845b9af5c4df93254bbb3a0fd4bfa1669c664",
            s1: "63ff8327d2d9e4eb456a8794765bbb256ab81905d8c6251b3b8444ef1efe7df2",
            z1: "94416e788bc73f5e0730c6fb979ea4b3b6c9153a08648e8251fc03a108f1f793",
            s2: "6eb79673bc87a5994d3a3c7312c3c1517641e85c872f498c5761fd9297de35df",
            z2: "d981da9210c5f42839d81908b9c7b2a0aff19cb363326645effc8cd2ed5a3e74",
          },
          match: "contains",
        },
      },
      {
        in: "0432c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7bc3736a2f4f6779c59bdcee36b692153d0a9877cc62a474002df32e52139f0a087bb200f264b5435060ccbed5478586d31da50c344cb23746ee8c81369b016617cfc3ff7145f8576562b29fc7461f195ac19",
        param: "mode=sm2_weak_k_brute; curve=sm2p256v1; startK=1; maxKRange=100; with pubkey",
        out: "flag{sm2_weak_k_1}",
        desc: "SM2 weak encryption nonce search finding k=1, decrypting plaintext, and verifying SM3 C3",
        run: {
          dir: "run",
          params: {
            mode: "sm2_weak_k_brute",
            curve: "sm2p256v1",
            pubkey: "049097793008970ba03556ffc30ac845b9af5c4df93254bbb3a0fd4bfa1669c664360658c569c815fc896c3bd78e530d56ff5cd2df04ea5f701a14cbf685d761ef",
            startK: "1",
            maxKRange: 100,
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      {
        tex: "k \\equiv (z_1 - z_2)(s_1 - s_2)^{-1} \\pmod n,\\quad d \\equiv (s_1 k - z_1) r^{-1} \\pmod n",
        caption: "ECDSA nonce reuse (rrss_d, FIPS 186-5); sign pairs (±s1, ±s2) are tested for low-s normalization",
      },
      {
        tex: "r_1 - e_1 \\equiv r_2 - e_2 \\pmod n,\\quad d \\equiv (s_2 - s_1)(s_1 - s_2 + r_1 - r_2)^{-1} \\pmod n",
        caption: "SM2 nonce reuse (rrss_d, GB/T 32918.2-2016 section 6.1)",
      },
      {
        tex: "d \\equiv (s_2 - s_1)(s_1 - s_2 + e_1 - e_2)^{-1} \\pmod n",
        caption: "SM2 r-omitted fixed-k recovery (eess_d) substituting r1 - r2 ≡ e1 - e2 (mod n)",
      },
      {
        tex: "d_{\\mathrm{ECDSA}} \\equiv (a s_2 z_1 - s_1 z_2 + b s_1 s_2)(s_1 r_2 - a s_2 r_1)^{-1} \\pmod n,\\quad d_{\\mathrm{SM2}} \\equiv (s_2 - a s_1 - b)\\bigl(a(r_1 + s_1) - r_2 - s_2\\bigr)^{-1} \\pmod n",
        caption: "Affine nonce relation k2 = a·k1 + b (linear_k_d) for both ECDSA and SM2 via modular inverses mod n",
      },
      {
        tex: "d_{\\mathrm{ECDSA}} \\equiv (s k - z) r^{-1} \\pmod n,\\quad d_{\\mathrm{SM2}} \\equiv (k - s)(s + r)^{-1} \\pmod n",
        caption: "Known nonce k -> private key d (rsk_d)",
      },
      {
        tex: "k_{\\mathrm{ECDSA}} \\equiv (z + r d) s^{-1} \\pmod n,\\quad k_{\\mathrm{SM2}} \\equiv s(1 + d) + r d \\pmod n",
        caption: "Known private key d -> nonce k (rsd_k)",
      },
      {
        tex: "s_2 \\equiv d_2^{-1} k_3,\\; s_3 \\equiv d_2^{-1}(r + k_2) \\pmod n,\\; k_3 = k_2 \\implies d_2 \\equiv r (s_3 - s_2)^{-1} \\pmod n,\\quad d \\equiv d_1 d_2 - 1 \\pmod n",
        caption: "SM2 2-party collaborative signing attacks: Variant A (k3=k2) and Variant B (rsd1_d2)",
      },
      {
        tex: "Q_{k+1} = Q_k + G,\\quad Q_k \\stackrel{?}{=} C_1 \\implies M = C_2 \\oplus \\mathrm{KDF}(x([k]P) \\parallel y([k]P)),\\ C_3 \\stackrel{?}{=} \\mathrm{SM3}(x_2 \\parallel M \\parallel y_2)",
        caption: "SM2 bounded weak-k encryption search (sm2_weak_k_brute, GB/T 32918.4 / GM/T 0009-2023)",
      },
    ],
    tips: [
      "Real ECDSA implementations commonly normalize s into the lower half (s <= n/2); this auditor tests all ±s1/±s2 combinations and confirms uniqueness via [k]G.x ≡ r and optional [d]G == P.",
      "In SM2, reusing k across two different digests does not produce equal r values (instead r1 - e1 ≡ r2 - e2 (mod n)); never apply ECDSA's r1 == r2 test to SM2.",
      "NIST P-224 has p ≡ 1 (mod 4), so compressed 02/03 decompression requires Tonelli–Shanks modular square root rather than the (p+1)/4 shortcut.",
      "Standards: GB/T 32918.2/4/5-2016, GM/T 0009-2023, FIPS 186-5, SEC 1 v2, RFC 5280, RFC 5480.",
    ],
    aka: [
      "ECC weakness audit",
      "ECDSA nonce reuse",
      "SM2 nonce reuse",
      "affine nonce attack",
      "linear k attack",
      "related nonce recovery",
      "eess_d",
      "rrss_d",
      "rsk_d",
      "rsd_k",
      "SM2 collaborative signing attack",
      "sm2_coop_attack",
      "SM2 weak k brute force",
      "SM2 ciphertext inspect",
      "NIST curve key recovery",
      "secp256k1 nonce reuse",
    ],
  },
};
