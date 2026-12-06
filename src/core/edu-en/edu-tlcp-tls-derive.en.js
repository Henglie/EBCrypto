/*
 * edu-tlcp-tls-derive.en.js — English edu cards for TLS/TLCP PRF, Session Key Expansion, and TLCP Capture Analysis.
 */
export default {
  "tlsPrf": {
    "what": "TLS & TLCP Pseudorandom Function (PRF) key-derivation tool implementing RFC 5246 §5, RFC 4346 §5, and GM/T 0024-2014 / GB/T 38636-2020: supports single-hash $P_{\\mathrm{hash}}$ expansion over SM3, SHA-256, SHA-384, SHA-512, SHA-224, SHA-1, and MD5, plus the TLS 1.0 / 1.1 $\\mathrm{MD5} \\oplus \\mathrm{SHA\\text{-}1}$ split PRF.",
    "principle": "**1. Core Expansion Function $P_{\\mathrm{hash}}(\\mathrm{secret}, \\mathrm{seed})$ (RFC 5246 §5 / GM/T 0024-2014 §5 / GB/T 38636-2020)**:\nDefine the feedback sequence $A(0) = \\mathrm{seed}$ and $A(i) = \\mathrm{HMAC}_H(\\mathrm{secret}, A(i-1))$ for $i \\ge 1$. The output byte stream concatenates keyed HMAC blocks and truncates to `outLen` bytes —\n\n$$P_{\\mathrm{hash}}(\\mathrm{secret}, \\mathrm{seed}) = \\mathrm{HMAC}_H(\\mathrm{secret}, A(1) \\parallel \\mathrm{seed}) \\parallel \\mathrm{HMAC}_H(\\mathrm{secret}, A(2) \\parallel \\mathrm{seed}) \\parallel \\cdots$$\n\n**2. Single-Hash TLS 1.2 & TLCP PRF**:\nThe ASCII label bytes are prepended verbatim (without NUL termination) to the seed —\n\n$$\\mathrm{PRF}(\\mathrm{secret}, \\mathrm{label}, \\mathrm{seed}) = P_H(\\mathrm{secret}, \\mathrm{label} \\parallel \\mathrm{seed})$$\n\n- **GM/T 0024-2014 / GB/T 38636-2020 (TLCP 1.1)** defaults to $H = \\mathrm{SM3}$ (64-byte block, 32-byte digest);\n- **RFC 5246 (TLS 1.2)** uses $H = \\mathrm{SHA\\text{-}256}$ by default (or $H = \\mathrm{SHA\\text{-}384}$ for SHA-384 cipher suites).\n\n**3. TLS 1.0 / 1.1 Split PRF (RFC 4346 §5 / RFC 2246 §5)**:\nSplits the secret into two halves of length $L_{S_1} = L_{S_2} = \\lceil |\\mathrm{secret}| / 2 \\rceil$ (sharing the center byte when the length is odd), runs $P_{\\mathrm{MD5}}$ on $S_1$ and $P_{\\mathrm{SHA\\text{-}1}}$ on $S_2$, and XORs both byte streams together.",
    "usage": "Parameters —\n- `hashAlg`: Select `SM3`, `SHA-256`, `SHA-384`, `SHA-512`, `SHA-224`, `SHA-1`, `MD5`, or `MD5+SHA1` (TLS 1.0/1.1 split PRF).\n- `secret` & `secretEnc`: Secret keying material (Hex default, or UTF-8/Base64; marked `sensitive: true` so it is excluded from persistent drafts).\n- `label` & `labelEnc`: Protocol ASCII label such as `master secret`, `extended master secret`, `key expansion`, or `client finished`.\n- `seed` (falls back to main input when blank) & `seedEnc`: Context seed bytes.\n- `outLen` & `iterations`: Desired byte length (e.g., `48`) and optional explicit iteration count (strictly errors if `iterations * digestLen < outLen`).",
    "examples": [
      {
        "in": "secret = 48B Hex, label = \"master secret\", seed = client_random || server_random (64B), hashAlg = SM3, outLen = 48",
        "out": "SM3",
        "desc": "GM/T 0024-2014 / GB/T 38636-2020 SM3-PRF master secret computation",
        "run": {
          "dir": "run",
          "inputHex": "01010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101",
          "params": {
            "hashAlg": "SM3",
            "secret": "0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b",
            "label": "master secret",
            "outLen": 48
          },
          "match": "contains"
        }
      },
      {
        "in": "secret = 47B (odd length), hashAlg = MD5+SHA1, label = \"test label\", outLen = 64",
        "out": "MD5+SHA1",
        "desc": "RFC 4346 TLS 1.0/1.1 odd-length split PRF",
        "run": {
          "dir": "run",
          "inputHex": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          "params": {
            "hashAlg": "MD5+SHA1",
            "secret": "1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111",
            "label": "test label",
            "outLen": 64
          },
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "A(0)=\\mathrm{seed},\\quad A(i)=\\mathrm{HMAC}_H(\\mathrm{secret}, A(i-1))",
        "caption": "RFC 5246 §5 / GM/T 0024-2014 A(i) recursive HMAC seed chain"
      },
      {
        "tex": "\\mathrm{PRF}_{\\mathrm{TLCP}}(\\mathrm{secret}, \\mathrm{label}, \\mathrm{seed}) = P_{\\mathrm{SM3}}(\\mathrm{secret}, \\mathrm{label} \\parallel \\mathrm{seed})",
        "caption": "TLCP SM3-PRF expansion formula"
      },
      {
        "tex": "\\mathrm{PRF}_{\\mathrm{TLS1.0}}(\\mathrm{secret}, L, S) = P_{\\mathrm{MD5}}(S_1, L\\parallel S) \\oplus P_{\\mathrm{SHA\\text{-}1}}(S_2, L\\parallel S),\\quad |S_1|=|S_2|=\\lceil |\\mathrm{secret}|/2\\rceil",
        "caption": "RFC 4346 split PRF (including 1-byte overlap on odd secret lengths)"
      }
    ],
    "tips": [
      "Protocol `label` strings contain no trailing NUL byte — RFC 5246 and GM/T 0024 prepend raw ASCII characters directly before `seed`.",
      "`master secret` and `extended master secret` always produce 48 bytes; TLS 1.2/TLCP Finished `verify_data` produces 12 bytes.",
      "TLS 1.3 replaces `P_hash` PRF with HKDF (`HKDF-Extract` / `HKDF-Expand-Label`); use the HKDF operation for TLS 1.3 key schedule steps."
    ],
    "aka": [
      "TLS PRF",
      "TLCP PRF",
      "P_hash",
      "SM3-PRF",
      "RFC 5246 PRF",
      "RFC 4346 PRF",
      "GM/T 0024 PRF",
      "GB/T 38636 PRF",
      "TLS 1.2 key derivation",
      "TLS 1.0 split PRF",
      "HMAC expansion",
      "TLS 密钥派生",
      "tlsPrf"
    ]
  },
  "tlsKeyGen": {
    "what": "TLS & TLCP session key schedule expander — derives the 48-byte Standard or Extended Master Secret (RFC 7627 / GM/T 0024) from `pre_master_secret` (or accepts a known `master_secret`) and slices the RFC 5246 §6.3 / RFC 5288 `key_block` into `client_write_MAC_key`, `server_write_MAC_key`, `client_write_key`, `server_write_key`, `client_write_IV`, and `server_write_IV` across SM4-CBC-SM3, SM4-GCM-SM3, and AES-CBC/GCM cipher suites.",
    "principle": "**1. Standard vs. Extended Master Secret (EMS, RFC 7627 / GM/T 0024-2014 / GB/T 38636-2020)**:\n- **Standard Master Secret (RFC 5246 §8.1)**: $\\mathrm{master\\_secret} = \\mathrm{PRF}(\\mathrm{pms}, \\text{\"master secret\"}, \\mathrm{client\\_random} \\parallel \\mathrm{server\\_random})[0..48)$.\n- **Extended Master Secret (RFC 7627 §4)**: Binds the master secret to the complete negotiated handshake transcript to mitigate triple-handshake synchronization attacks —\n\n$$\\mathrm{session\\_hash} = \\mathrm{Hash}(\\mathrm{handshake\\_messages}), \\quad \\mathrm{ms} = \\mathrm{PRF}(\\mathrm{pms}, \\text{\"extended master secret\"}, \\mathrm{session\\_hash})[0..48)$$\n\nPass either a precomputed fixed-length digest or raw concatenated handshake bytes (`auto` mode hashes raw transcripts automatically with SM3 / SHA-256 / SHA-384).\n\n**2. Key Block Slicing Order (RFC 5246 §6.3 / GM/T 0024-2014 §6.3)**:\nNote that `key expansion` reverses the random nonce order (`server_random || client_random`):\n\n$$\\mathrm{key\\_block} = \\mathrm{PRF}(\\mathrm{ms}, \\text{\"key expansion\"}, \\mathrm{server\\_random} \\parallel \\mathrm{client\\_random})$$\n\nSlices in order: `client_write_MAC_key`, `server_write_MAC_key`, `client_write_key`, `server_write_key`, `client_write_IV`, `server_write_IV`.\n\n**3. CBC vs. AEAD (GCM/CCM) Key Block Layout**:\n- **CBC suites (`SM4-CBC-SM3`, `AES-*-CBC-SHA*`)**: TLCP 1.1 and TLS 1.1/1.2 carry a 16-byte explicit IV per encrypted record, so `fixed_iv_length = 0` in `key_block` (`macKeyLen = 32` for SM3/SHA-256, `48` for SHA-384; `encKeyLen = 16` for SM4/AES-128, `32` for AES-256).\n- **GCM AEAD suites (`SM4-GCM-SM3`, `AES-128/256-GCM`)**: No separate MAC keys (`macKeyLen = 0`) and a 4-byte fixed Salt (`ivLen = 4`) per RFC 5288 §3, combined with an 8-byte per-record explicit nonce.",
    "usage": "Parameters —\n- `mode`: `full` (PMS -> Master Secret -> Key Block), `masterOnly` (outputs 48B Master Secret + NSS `CLIENT_RANDOM` line), or `keyBlockOnly` (expands an existing 48B Master Secret).\n- `cipherSuite`: Presets for `SM4-CBC-SM3`, `SM4-GCM-SM3`, `SM4-CCM-SM3`, `AES-128/256-GCM`, `AES-128/192/256-CBC`, TLS 1.0 implicit-IV presets, or `custom`.\n- `extended` + `sessionHash` + `sessionHashMode`: Enable RFC 7627 EMS with either precomputed digest hex or full concatenated handshake transcript hex.\n- `preMasterSecret` and `masterSecret` are marked `sensitive: true` and stripped before persistent draft storage.",
    "examples": [
      {
        "in": "cipherSuite = SM4-GCM-SM3, extended = true, sessionHash = <raw handshake bytes>, preMasterSecret = <48B>, clientRandom + serverRandom",
        "out": "Extended Master Secret",
        "desc": "Full TLCP SM4-GCM-SM3 Extended Master Secret key schedule",
        "run": {
          "dir": "run",
          "params": {
            "mode": "full",
            "cipherSuite": "SM4-GCM-SM3",
            "extended": true,
            "sessionHash": "abababababababababababababababababababababababababababababababab",
            "preMasterSecret": "010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101010101",
            "clientRandom": "1111111111111111111111111111111111111111111111111111111111111111",
            "serverRandom": "2222222222222222222222222222222222222222222222222222222222222222"
          },
          "match": "contains"
        }
      },
      {
        "in": "mode = keyBlockOnly, cipherSuite = SM4-CBC-SM3, masterSecret = <48B>, clientRandom + serverRandom",
        "out": "TLCP SM4-CBC-SM3",
        "desc": "Expand SM4-CBC-SM3 key block from known Master Secret",
        "run": {
          "dir": "run",
          "params": {
            "mode": "keyBlockOnly",
            "cipherSuite": "SM4-CBC-SM3",
            "masterSecret": "333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333333",
            "clientRandom": "1111111111111111111111111111111111111111111111111111111111111111",
            "serverRandom": "2222222222222222222222222222222222222222222222222222222222222222"
          },
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "\\mathrm{ms}_{\\mathrm{std}} = \\mathrm{PRF}(\\mathrm{pms}, \\text{\"master secret\"}, \\mathrm{CR} \\parallel \\mathrm{SR})[0..48)",
        "caption": "RFC 5246 / GM/T 0024 standard Master Secret derivation"
      },
      {
        "tex": "\\mathrm{ms}_{\\mathrm{EMS}} = \\mathrm{PRF}(\\mathrm{pms}, \\text{\"extended master secret\"}, H(\\mathrm{HS\\_msgs}))[0..48)",
        "caption": "RFC 7627 Extended Master Secret (transcript-bound)"
      },
      {
        "tex": "\\mathrm{key\\_block} = \\mathrm{PRF}(\\mathrm{ms}, \\text{\"key expansion\"}, \\mathrm{SR} \\parallel \\mathrm{CR})",
        "caption": "RFC 5246 §6.3 / GM/T 0024 key expansion (server_random first)"
      }
    ],
    "tips": [
      "Random ordering flips between the two stages: `client_random || server_random` for Master Secret vs. `server_random || client_random` for Key Expansion.",
      "Override `encKeyLen`, `macKeyLen`, or `ivLen` explicitly when inspecting custom or Encrypt-Then-MAC suites.",
      "`preMasterSecret` and `masterSecret` stay strictly in transient runtime memory and never write into persistent storage."
    ],
    "aka": [
      "TLS key_block",
      "TLS Master Secret",
      "Extended Master Secret",
      "RFC 7627 EMS",
      "TLCP key schedule",
      "SM4-CBC-SM3 key expansion",
      "SM4-GCM-SM3 key expansion",
      "client_write_key",
      "server_write_key",
      "client_write_MAC_key",
      "Key Expansion",
      "TLCP 密钥展开",
      "tlsKeyGen"
    ]
  },
  "tlcpAnalyze": {
    "what": "TLCP 1.1 (GM/T 0024-2014 / GB/T 38636-2020) and TLS 1.2 / 1.3 packet/record capture analyzer with double-certificate compliance auditing and known-key offline decryption — parses PCAP, PCAPNG, or raw TLS/TLCP record streams, recognizes official Chinese SM4/SM2/SM3 suites, extracts both TLCP Signing (#1) and Encryption (#2) certificates, filters by IP/port/state, and decrypts `ECC_SM4_CBC_SM3`, `ECC_SM4_GCM_SM3`, and TLS 1.2 AES-GCM/CBC application data when given `keylog`, `masterSecret`, or `preMasterSecret`.",
    "principle": "**1. Container & Record Layer Dissection (RFC 5246 / GM/T 0024-2014 / GB/T 38636-2020)**:\n- Supports PCAP (LE/BE, micro/nanosecond), PCAPNG (SHB/IDB/EPB/SPB), and raw TLS/TLCP record byte streams, explicitly flagging container truncation or length corruption instead of silently passing partial files.\n- Identifies **TLCP 1.1 (`0x0101`)** alongside **TLS 1.0–1.3 (`0x0301..0x0304`)**, covering GM/T 0024-2014 / GB/T 38636-2020 suites (`0xE011 ECDHE_SM4_CBC_SM3`, `0xE013 ECC_SM4_CBC_SM3`, `0xE019 IBC_SM4_CBC_SM3`, `0xE01B RSA_SM4_CBC_SM3`, `0xE051 ECDHE_SM4_GCM_SM3`, `0xE053 ECC_SM4_GCM_SM3`, `0xE059 IBC_SM4_GCM_SM3`, `0xE05B RSA_SM4_GCM_SM3`, `0x00C6 TLS_SM4_GCM_SM3`, `0x00C7 TLS_SM4_CCM_SM3`) and standard TLS cipher suites.\n- Splits handshake plaintext parsing cleanly at `ChangeCipherSpec (type=20)` so post-CCS encrypted `Finished` records are authenticated with sequence number `seq = 0` without corrupting handshake disassembly.\n\n**2. TLCP Double-Certificate Auditing (GM/T 0024-2014 §7.4.2)**:\nTLCP mandates two distinct leaf certificates inside the server's `Certificate` message: **Certificate #1 (Signing Cert)** with `digitalSignature` KeyUsage and **Certificate #2 (Encryption Cert)** with `keyEncipherment` or `keyAgreement` KeyUsage. The analyzer extracts subjects, issuers, SM2 curve OID (`1.2.156.10197.1.301`), `SM2-with-SM3` OID (`1.2.156.10197.1.501`), validity windows, SHA-256 fingerprints, and flags missing, duplicated, or KeyUsage-swapped certificates.\n\n**3. Authenticated Offline Decryption (CBC HMAC-SM3 & GCM AEAD, RFC 7627 EMS)**:\n- Accepts NSS `CLIENT_RANDOM` keylog lines, 48-byte `masterSecret`, or `preMasterSecret` (automatically computing `SM3(handshake_messages)` when EMS extension `0x0017` is negotiated).\n- **`ECC_SM4_CBC_SM3`**: Uses the per-record 16-byte explicit IV for unpadded SM4-CBC decryption, validates constant-time TLS padding ($p+1$ trailing bytes equal to $p$), and verifies $\\mathrm{HMAC}_{\\mathrm{SM3}}(K_{\\mathrm{mac}}, \\mathrm{seq}_{64} \\parallel \\mathrm{type} \\parallel 0x0101 \\parallel |P| \\parallel P)$.\n- **`ECC_SM4_GCM_SM3`**: Combines the 4-byte fixed Salt with each record's 8-byte explicit nonce and verifies the 16-byte SM4-GCM authentication tag over the 13-byte TLS AAD $\\mathrm{seq}_{64} \\parallel \\mathrm{type} \\parallel \\mathrm{ver} \\parallel |P|$ before releasing plaintext payloads as downloadable artifacts.",
    "usage": "Input: drop a `.pcap` / `.pcapng` file or paste Hex / Base64 capture or raw record bytes.\n\nOptional parameters —\n- `srcIp`, `dstIp`, `port`, `sessionState` (`all` / `complete` / `incomplete`): Filter sessions across multi-flow captures.\n- `keylog`, `masterSecret`, or `preMasterSecret` (all marked `sensitive: true`): Supply offline secret material to verify MAC/GCM tags and recover bilateral `c2s` / `s2c` application data.",
    "examples": [
      {
        "in": "TLCP 1.1 ECC_SM4_CBC_SM3 (0xE013) PCAP + CLIENT_RANDOM keylog or masterSecret",
        "out": "TLCP 1.1 (0x0101)",
        "desc": "Analyze & decrypt TLCP SM4-CBC-SM3 session",
        "run": {
          "dir": "run",
          "inputHex": "160101061302000036010122222222222222222222222222222222222222222222222222222222222222221022222222222222222222222222222222e013000b0005d10005ce0001ff308201fb308201a1a003020102021404fd953222d0c9ba84e4d4ad3e24c09ecf27016a300a06082a811ccf550183753040310b300906035504061302434e31163014060355040a0c0d544c4350205465737420504b493119301706035504030c10544c435020534d3220526f6f74204341301e170d3236313230353039303135345a170d3239313230343039303135345a3044310b300906035504061302434e31163014060355040a0c0d544c43502054657374204f7267311d301b06035504030c14746c63702d7369676e2e6578616d706c652e636e3059301306072a8648ce3d020106082a811ccf5501822d03420004e6fbb95faca88fe44c4831c00ef26a76665e738684deba3d518da2479ad36e2a4d1962b30a2641f8a0b03e9474da1891dccb976291eba6f46c0b427c481bb171a3753073300c0603551d130101ff04023000300e0603551d0f0101ff0404030206c030130603551d25040c300a06082b06010505070301301d0603551d0e041604143b24960b62434ebd944ffe56c055a40f9638c224301f0603551d23041830168014482ff30a827672951a9e51100fc7caafc89b6e39300a06082a811ccf55018375034800304502207640a33ac60cdb6d71cf306175464313b652d4967affb01211a028157545bce5022100f0f35a640ec70a653c49619b809f3317dd642e027527ca7b42ecbcc5c5c3a8a70001fe308201fa308201a0a003020102021404fd953222d0c9ba84e4d4ad3e24c09ecf27016b300a06082a811ccf550183753040310b300906035504061302434e31163014060355040a0c0d544c4350205465737420504b493119301706035504030c10544c435020534d3220526f6f74204341301e170d3236313230353039303135345a170d3239313230343039303135345a3043310b300906035504061302434e31163014060355040a0c0d544c43502054657374204f7267311c301a06035504030c13746c63702d656e632e6578616d706c652e636e3059301306072a8648ce3d020106082a811ccf5501822d034200041aa53af0f1d749134d036663120d67dee36583435ccb547fd8417a8b67ece16b0006dac720d5a01fe50eadc5ba9436c7b5abf6af28317a5995acd18bff58b6a2a3753073300c0603551d130101ff04023000300e0603551d0f0101ff04040302033830130603551d25040c300a06082b06010505070301301d0603551d0e041604145b13b7f091b327d5a4861dca8368b8beca4d9500301f0603551d23041830168014482ff30a827672951a9e51100fc7caafc89b6e39300a06082a811ccf550183750348003045022019f0d9ec18b057ab756a1b790cd5a99c97b10fb50781ac725d3f74369edbae39022100868a2da5d1962e3c938e03ee03c0b4914acffe855e072b8875a843ba51277a810001c8308201c43082016aa003020102021432e3326da1fa7290f1b1484151182c550ec15de7300a06082a811ccf550183753040310b300906035504061302434e31163014060355040a0c0d544c4350205465737420504b493119301706035504030c10544c435020534d3220526f6f74204341301e170d3236313230353039303135345a170d3336313230323039303135345a3040310b300906035504061302434e31163014060355040a0c0d544c4350205465737420504b493119301706035504030c10544c435020534d3220526f6f742043413059301306072a8648ce3d020106082a811ccf5501822d034200040fd3f0a8320866ee2b6da25d518c11398e81eb18cdf768a92b88fa5f89e27d5d5cbae07f3528dd6bace65305a9cf6a7a21bd4efaf995f9d301fb764a5e295674a3423040300f0603551d130101ff040530030101ff300e0603551d0f0101ff040403020106301d0603551d0e04160414482ff30a827672951a9e51100fc7caafc89b6e39300a06082a811ccf550183750348003045022100c7fabe6118b9ed0e339247fd0897f36ea41e45534643f47c0b598e3cfe84c9be02204b807e963090cbcb5f5fdbd3894d4829eb2bec279b37d0c66ce224eeab18eb890e0000001401010001011601010050b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b05286d8c9fac02a9ce327f8a5916447492743a32be888b253bdc3d844bfceb34f94091e7832897e204a7be2408928c9e4a61ed60f9f5d651073ebd5ae565c45c41701010090b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b188445d016b62dfb782181cf064e522d0e51524a531ff3b911c0e88c67c5666d09934b223c62e91e50c5e314ab0270556bf29d1b8279939ae385a0c26f025225068c864e5295b1f7ac873f3fd708a2dc5c4a823bde806dab9f034fa9adcd7c980ca006ebe520493b2c4b2a4560966205f7ea1131a6c413ebee9215fe4a67ddf42",
          "params": {},
          "match": "contains"
        }
      },
      {
        "in": "TLCP 1.1 ECC_SM4_GCM_SM3 (0xE053, EMS) PCAPNG + preMasterSecret",
        "out": "TLS_SM4_GCM_SM3 (0x00c6)",
        "desc": "Decrypt TLCP SM4-GCM-SM3 capture using PMS + EMS transcript",
        "run": {
          "dir": "run",
          "inputHex": "d4c3b2a1020004000000000000000000ffff00000100000000f1536500000000360000003600000002000000000202000000000108004500002800010000400600000a1400010a140002c35101bb000003e8000000005002ffff0000000000f15365e8030000360000003600000002000000000102000000000208004500002800010000400600000a1400020a14000101bbc35100001388000003e95012ffff0000000000f15365d0070000360000003600000002000000000202000000000108004500002800010000400600000a1400010a140002c35101bb000003e9000013895010ffff0000000000f15365b80b0000730000007300000002000000000202000000000108004500006500010000400600000a1400010a140002c35101bb000003e9000013895018ffff000000001603030038010000340303e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e100000400c6130101000007002b000302030400f15365a00f00007d0000007d00000002000000000102000000000208004500006f00010000400600000a1400020a14000101bbc35100001389000004265018ffff0000000016030300420200003e0303e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2102222222222222222222222222222222200c6000006002b0002030400f1536588130000630000006300000002000000000102000000000208004500005500010000400600000a1400020a14000101bbc351000013d0000004265018ffff0000000017030300287a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a7a00f1536570170000360000003600000002000000000202000000000108004500002800010000400600000a1400010a140002c35101bb00000426000013fd5011ffff0000000000f15365581b0000360000003600000002000000000102000000000208004500002800010000400600000a1400020a14000101bbc351000013fd000004275011ffff00000000",
          "params": {},
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "\\mathrm{MAC}_{\\mathrm{TLCP\\text{-}CBC}} = \\mathrm{HMAC}_{\\mathrm{SM3}}(K_{\\mathrm{mac}},\\; \\mathrm{seq}_{64} \\parallel \\mathrm{type} \\parallel \\mathrm{ver} \\parallel \\mathrm{len}(P) \\parallel P)",
        "caption": "GM/T 0024-2014 TLCP CBC record MAC input"
      },
      {
        "tex": "\\mathrm{Nonce}_{96} = \\mathrm{write\\_IV}_{32} \\parallel \\mathrm{nonce\\_explicit}_{64}, \\qquad \\mathrm{AAD}_{13} = \\mathrm{seq}_{64} \\parallel \\mathrm{type} \\parallel \\mathrm{ver} \\parallel \\mathrm{len}(P)",
        "caption": "SM4-GCM / AES-GCM 12-byte nonce and 13-byte AAD"
      }
    ],
    "tips": [
      "TLS/TLCP CBC padding differs by 1 from PKCS#7: 1 padding byte is `0x00` and a full 16-byte pad block is sixteen `0x0f` bytes; tampered MACs or invalid padding fail authentication with zero plaintext output.",
      "TLS 1.3 (`0x0304`, `0x1301`, `0x00C6`) sessions are parsed and identified cleanly, while keylog decryption explicitly rejects TLS 1.3 because it uses HKDF traffic secrets rather than TLCP/TLS 1.2 PRF.",
      "Single-certificate or swapped KeyUsage TLCP servers fail the double-certificate compliance audit clearly."
    ],
    "aka": [
      "TLCP capture analyzer",
      "Chinese SSL PCAP",
      "GM/T 0024",
      "GB/T 38636",
      "TLCP double certificate",
      "Signing and Encryption certs",
      "ECC_SM4_CBC_SM3",
      "ECC_SM4_GCM_SM3",
      "ECDHE_SM4_GCM_SM3",
      "SM4 TLS decryption",
      "TLCP keylog decrypt",
      "TLCP 双证书解析",
      "tlcpAnalyze"
    ]
  }
};
