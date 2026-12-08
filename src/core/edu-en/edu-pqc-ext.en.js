/*
 * edu-pqc-ext.en.js — English edu cards for RFC 10024 TLS 1.3 hybrid KEM and E91/B92 QKD simulations.
 * Pure data module, no imports or side effects.
 */
const DEMO_SEED = "010101010101010101010101010101010101010101010101010101010101010102020202020202020202020202020202020202020202020202020202020202020303030303030303030303030303030303030303030303030303030303030303";
const DEMO_ESEED = "04040404040404040404040404040404040404040404040404040404040404040505050505050505050505050505050505050505050505050505050505050505";
const DEMO_PK = "01775c733bc53663b6a804a9126827f4b27a36441ad32b3b8f1314903bb9137a80e27a5faa753c89dc8180708b55363b234814959190b84ac3fbc28cce9391c37b7940368125bb6fcc4152a0659447fb63de810730f227c198697f6c855c3a78fe10092356b52d1a17deb41942d09f25a84ed5f92922f7acd6913281a73c8221aca5091f51dc4438e326a3e90fcb5a1dda76c41e177640ccb0c247bae8b57f7e575d36a397fbf74eed81a5aed4962d9667b435707042b4f7192e5a4100b3209344029452754daf893eddf3c5a0da3cf02279a0fc693b821fea6b90c7216d3e14c8fc646dc1127d1cb2b4e1e85832530dedf95973b31aa46c5a02042858ecac1da0be8df88e3b5b0fcf5c9a28cb52d7642cc65949dd085d7b74329f4914182a1838471c94a4586101770c9252e774a7148a223858887c0c013b5482fcdc1419f377c2411cd4f69e0bab71f00c5e44399ffb696f844363aafc733a85aeb45b379f527617507c2b0649bab95f9e0c19124c7e96c679ad385e833acd1c8a00b907242cac23f592492f68b8d4a6a17a648604e7387b12a52606baf4361fce98cfb3caa678676a132145077748f93024221243d80895ce300c6bf6c5fec9c6d81646290036b985a433ba7ca7d42c919870a821b3a1513f48e9a16ab0ce3204a783c615cc74166baa6f574a63a19c8801e7b45b512370f7b4af1b1bab13a274122955298340c5889c0c5e7775809b5b607ef17ae64605ee167c6864b5cf9581edc2c4b3cb151c989d630c42dd3868a986787380b6366b352b8cce59d97622ec63fab4302ed7c6fa71530c4c30b2c040f577cd19695d14557d56b7191e559175322e46544e7b2a098a53b48a6c5377b096e4ea3577ac1208839861a86c1a9a82b0e9c9cc12b051292bc3770c60c47852b8c2b70a9c9cea0e65a47c17ea5924a62043cb506645098d016e973ab82a42976808428003c7b93a58a1da82c5096a9a60346a392cabb1a697a0c5455518fae3b3af74aa1d6c65604cc5b40a6e376965bf599ea7315d6c7b887148be19d991b3f3866a6acb82f091d0ec1385f36215f293fff3595cf80b03173fbd6035ab87509ab3071a78b377aace20295b5eb61fde654332ab2ec6bb00cb38243b10aa9885a7a50542ec8b553c602c6ef87347200d9f3b5776fc3fa573b56630045a44026c1362c3f4919a8546b6c4357506c47e9c71f050b8ea622a7a87361fa99a83b06602d82209d4b5dd885061325a854097e29289f68b4765566df2a70d4ed9c2bd719cd7d87dcc1a716df6ab6d52a3aa638336657800c38d08bc9e7208ac167127d1997b557894f7f98831119cf93a33b4f10fdb347c0474023d17a0285b2a3fd521620864aeb4c617d207660c4d8a5619ebda3dff5493f77035d91543bf425d4bb25fb1317d31c30cc0fb1078136416e9ad1be1cd16112d84da9d06456f2a28610b43cd0ce2b7fbd649d2291cc646548b5ccba6e663dc61277de1c1636a253c9b848f614ed5a245f7f359450c19b9903ae1e51f7d53321aa16785031fed9655cbbb970e1cbd445225f1a3a2be62a3b5205685b5738ec0788621092834bf3392b86df05c5068afb14aab49995e7159089cfc72c182941c895ce4b234c9759472998b2d30ca26ebdbec72bee7accb2c2f12721aa181525dfedd3b6bd47f6fa28ee15d969d5bb0ea53774d488bdaf9df1c6e0124b3ef22";
const DEMO_SK = "163b27ee06983c148bc1572e338c87df4ab705a8ae4e986a94916636a832bc79c5031408883c29f37b6759c14536349345abcb6c5a97f4ba8d24349b16c4bdcf2b4e0d763922073a6504a30f48c65ab8122c038eccf6c99df21e712b7b995a8b41430106b310092186378b35bec35dbdf9c8fda42bc483b0cdf0bd18b85339222f04b61258a5b705b1642f145fc55442abd88c3563950f6b1db68865bbbb07f3e4aecb3b2ad9d66bb1b957f8060f820577187ba2b6fcca37e7b7afa293355c9bdd46bbd61981367703cbf80d38c8279f678c17661378a14a379459b7459e6eda1942317ebf0ccbc8bb0ea3f6a6724c7190e2aea543800970b9a8bb5b7235cf9f2c4195e19c0ab5b1867689430643511b0c46d60b63f9ac51e730834c5379086bfd70523335353c673372136a5d1a777a433164eaae1c675c5108958fb764ae443c90699eec41894701addd12b144840c66c346278bbbfe38c356aa7a5e793da1856ed86088e7c272e6421dd1eb14b2b3274fb92a978619804b1d4138a970a5488f3c0d384246bcf6474a121586571536a108a3b5ac41ba6e4f5087919015134ac800465fef8897054b8145307c4748c8fc2428c1f791cac73d43c5448882649f63bf8968423e0ac4c6dbcef976a52244c688106e84f120c3440c2d9811430704ab34587982556f686e500054fcc29bda687022c11291720cce1500c82794a641c36e74afa9f62d40d4420f5420addb52633814788c7c12ea0bbcfa67d5eb248e1746ec964de1a2ae0ef1cae52bc916e9762a994570411aa6410f52e17757b086bcac2f6781347330b9bbd968552ac528b31426747a28d693430364ca5b2d91dc1680518e3a7bb11588695e0a7f5c137f88a72988b8875c3a236d93afda914d06ea8dda946fe1374329c899a252bb45319582097055020cd5bb783339559aabc76e7c59d97b622776926aeca1037ba60b66b92d309c43e5265dd83841859f7566c7ca656e38d43422fa57a0a617618a7f62ca9b4b367c8aca94dcb2891a037e573bb36b77c37539a5936608e8b0948276242e6a388764bb6616ae250c241336ac8292c3c7986fb75ba379a80500ad8650bb651c628a9a8c999782166a924407515a7ab46a429c997fbb140778b8a6f4050fec1816361aa9cbcde4647644f49cba842542b87e09762c37f63c2b755d149083766c4cf9c98082c967bce1511c26088e704cbb20130cebc341f006b38445951977dc2a60a654107ed990c6d9517956a3824816049158276228d2d43bff15c6e13583b4675e575825a470c13182848729762e11646891781305be1eb0c3f9a962fc1a9dbd578242f98628570dae9479c0179bc560bf0862c9b656743c59c60bfca6871589353124b3f43bea257896736ae4e67d4a6c9de1113bc73c4b8dca12003c9d8b56bf16c3906b9c469d346b4a0820da982541125fa6c314dee681b48998c5140c53f33d8957238844a186c720dd01ceda0232e8f3359bd94a2ff801b8bbaa3bcba00d0685d4fccb0d31343d60a5d7a7c06e25aa541a1323482f7f666779ac592be0b42bb797688a2fdeeb74e21aada067ba59b9177a6294a898783d298310a995ae1c82b0b210b9dac19cb52901775c733bc53663b6a804a9126827f4b27a36441ad32b3b8f1314903bb9137a80e27a5faa753c89dc8180708b55363b234814959190b84ac3fbc28cce9391c37b7940368125bb6fcc4152a0659447fb63de810730f227c198697f6c855c3a78fe10092356b52d1a17deb41942d09f25a84ed5f92922f7acd6913281a73c8221aca5091f51dc4438e326a3e90fcb5a1dda76c41e177640ccb0c247bae8b57f7e575d36a397fbf74eed81a5aed4962d9667b435707042b4f7192e5a4100b3209344029452754daf893eddf3c5a0da3cf02279a0fc693b821fea6b90c7216d3e14c8fc646dc1127d1cb2b4e1e85832530dedf95973b31aa46c5a02042858ecac1da0be8df88e3b5b0fcf5c9a28cb52d7642cc65949dd085d7b74329f4914182a1838471c94a4586101770c9252e774a7148a223858887c0c013b5482fcdc1419f377c2411cd4f69e0bab71f00c5e44399ffb696f844363aafc733a85aeb45b379f527617507c2b0649bab95f9e0c19124c7e96c679ad385e833acd1c8a00b907242cac23f592492f68b8d4a6a17a648604e7387b12a52606baf4361fce98cfb3caa678676a132145077748f93024221243d80895ce300c6bf6c5fec9c6d81646290036b985a433ba7ca7d42c919870a821b3a1513f48e9a16ab0ce3204a783c615cc74166baa6f574a63a19c8801e7b45b512370f7b4af1b1bab13a274122955298340c5889c0c5e7775809b5b607ef17ae64605ee167c6864b5cf9581edc2c4b3cb151c989d630c42dd3868a986787380b6366b352b8cce59d97622ec63fab4302ed7c6fa71530c4c30b2c040f577cd19695d14557d56b7191e559175322e46544e7b2a098a53b48a6c5377b096e4ea3577ac1208839861a86c1a9a82b0e9c9cc12b051292bc3770c60c47852b8c2b70a9c9cea0e65a47c17ea5924a62043cb506645098d016e973ab82a42976808428003c7b93a58a1da82c5096a9a60346a392cabb1a697a0c5455518fae3b3af74aa1d6c65604cc5b40a6e376965bf599ea7315d6c7b887148be19d991b3f3866a6acb82f091d0ec1385f36215f293fff3595cf80b03173fbd6035ab87509ab3071a78b377aace20295b5eb61fde654332ab2ec6bb00cb38243b10aa9885a7a50542ec8b553c602c6ef87347200d9f3b5776fc3fa573b56630045a44026c1362c3f4919a8546b6c4357506c47e9c71f050b8ea622a7a87361fa99a83b06602d82209d4b5dd885061325a854097e29289f68b4765566df2a70d4ed9c2bd719cd7d87dcc1a716df6ab6d52a3aa638336657800c38d08bc9e7208ac167127d1997b557894f7f98831119cf93a33b4f10fdb347c0474023d17a0285b2a3fd521620864aeb4c617d207660c4d8a5619ebda3dff5493f77035d91543bf425d4bb25fb1317d31c30cc0fb1078136416e9ad1be1cd16112d84da9d06456f2a28610b43cd0ce2b7fbd649d2291cc646548b5ccba6e663dc61277de1c1636a253c9b848f614ed5a245f7f359450c19b9903ae1e51f7d53321aa16785031fed9655cbbb970e1cbd445225f1a3a2be62a3b5205685b5738ec0788621092834bf3392b86df05c5068afb14aab49995e7159089cfc72c182941c895ce4b234c9759472998b2d30ca26ebdbec72bee7accb2c2f12721aa18152605a1583f2f42c2622d4bb3714033272ba2528b8257fe30aeca1f7d2d88d4d8b02020202020202020202020202020202020202020202020202020202020202020303030303030303030303030303030303030303030303030303030303030303";
const DEMO_CT = "1e6ccd36ad190a1724a2ef092f3c6c4bedd23c83ef534162e0be6ec6101cbe4812a4fe2faa071fab22b8e97c013c765993babfadc0345c7068b5d0f05a97907ec8d6cd78dbe87fd53ffa1eb33d21e3140d207e9cbffa01db8ce376a198ef1e65e02b7c6c440e291a3ca12775b07bba71a63d63ba33c0b8c0e275de8a01dae1c96650f31a997aba8ab3f480afa98cf178fd8a15d20b158ebe9f405443d2d822b4e93d71585ef3c8bc49121f7ef85d346ef0511b01634ab72ed2d60f4d97e0ab32ca260706719944f488494040d4245b4de6b7ae7a5134c75a7f0d677ec4d66f449e3c0b81bef9ec02b65c9be7df7e6af273749991249db02ea245b966dee48821511176f15125512b7e985c233ee73f5e91c3a7961dd74526fc41d8173b1472a647793402766100a96f7a6a96246e6659859c5094104170323753e68d3662d8927ca8738bae54bae4a3438f98ce8ccc20f0d74492b16851770f1e7d058ac0ef1758494bf1e6bdb7654e86173bc72417d0ee0020db79dfad836ca1ea42bce35f53999cbbea7800c96e6d910a4dc1d864fdd1b0f0d926c2275074da72f3ed160687c1321f438e47d01051f5b8d838a108c2165c011455fab3dae7dafee6df8561a329158bb900714ac7eda60c20f58424f0aabee9107cfbc2b9204df134cae072da7a6ea0d4b6b3b032b15920f4bfbe4d61f91795174f58e4b460cc4135d86c53ac617c21201b20a60189da5b581991c3d7ffe778c39267f447dda6354d8c3fc0abc47bae3e61395a11e7f41ab3c87221768a087f8fc0ca72b31a6fc960bd8e9ab90b6d8a5e2d0b99a3b166e029d699e87495a51747ec29dc60bf7bd22993427aa4881711c658eeab5ca39959b58043566bce976a0ee1a438307704ff2fe12b6e7ce939881769800fbdd6135d74a53e0617db53316166b3b203480379be72f3e52ee7b23c1119b09ddf69a9c6ddf26ab89c45ffe31117a904ca9ab1e7e4b7e55811e83c9de73ae3bb012ee24c698ade71e6b9cc77bea098fefb80f2f16aae0f6eb29f37b5fc39cd0cb892f18be353247e2c5680a02ac087ad4d0266626b508f6aceca7f158351822e115b2a54486e583c1d7348cdd412fc24f2c375112bc76f83695f05faa419291bc493ef853448c30862998fe7f2ae2afd20a55f5ebdb398e8ede76a3e03824120675aef54e9bda85fa01f37ad08499458490798cd234f0a3e87141427827e367e94dd465a93a29e57785b0cffe643cbc51c4e2265d77ad514a4ab76811405f032364bd7b7855f8cf675d60805517a80c05e7006d2cc37e715ec591eec105b19e23555f172e1fc4347478f0bd1f79ec983b6d10c8fac8decc2e9aa1e259e6976cb5a9bf62ac991b6f36b989e79e120a1ed4f9bd53b91a423698b9617060ca929956bba2c0796f39faf693fcd885e1949eb5332f29cb7fc60d8841759902a3aaa55fcf7066e490e2c415d51aee4251519db92e4473934871496fa46611910f7a9bf9feb4bad5b1081058789fa686e83a6a2119b930c815c52f17750a61409b1ddd0325e9b16b700e719e9772c07000b1bd7786e907c653d20495d";
const DEMO_SS = "f9997d4fab44d2403a8ebb4789deb8fb1107e1f24452c9aa6a49d8b995f402ef8a7eddf1d2e69d6c895a5e969092dd6be0caa725d435c0244fe33fc2259aa847";

export default {
  tlsHybridKemKeyGen: {
    what: "Generates RFC 10024 TLS 1.3 post-quantum hybrid client `keyShare` key pairs for `X25519MLKEM768` (`0x11EC`), `SecP256r1MLKEM768` (`0x11EB`), and `SecP384r1MLKEM1024` (`0x11ED`).",
    principle:
      "RFC 10024 (formerly `draft-ietf-tls-ecdhe-mlkem`) combines classical ECDHE with NIST FIPS 203 ML-KEM into TLS 1.3 hybrid named groups so handshake confidentiality holds if either component stays secure.\n\n" +
      "Wire ordering differs across the three groups and is critical for interoperability:\n\n" +
      "- `X25519MLKEM768` (`0x11EC`): **ML-KEM-768 first, X25519 second** (placing the FIPS-approved ML-KEM component first per NIST SP 800-56Cr2), giving $1184 + 32 = 1216$ B public keys and $2400 + 32 = 2432$ B private keys.\n" +
      "- `SecP256r1MLKEM768` (`0x11EB`): **uncompressed SecP256r1 (`0x04 ‖ x ‖ y`) first, ML-KEM-768 second**, giving $65 + 1184 = 1249$ B public keys and $32 + 2400 = 2432$ B private keys.\n" +
      "- `SecP384r1MLKEM1024` (`0x11ED`): **uncompressed SecP384r1 (`0x04 ‖ x ‖ y`) first, ML-KEM-1024 second**, giving $97 + 1568 = 1665$ B public keys and $48 + 3168 = 3216$ B private keys.\n\n" +
      "NIST P-256 and P-384 private scalars strictly satisfy $1 \\le d < n$, sampled via rejection sampling from `randSource.js`.",
    formulas: [
      {
        tex: "\\mathrm{pk}_{\\mathrm{X25519MLKEM768}} = \\mathrm{ek}_{768}\\,(1184\\text{ B}) \\mathbin{\\|} \\mathrm{pk}_{\\mathrm{X25519}}\\, (32\\text{ B}) = 1216\\text{ B}",
        caption: "`X25519MLKEM768` (`0x11EC`) client `keyShare` layout (ML-KEM first)",
      },
      {
        tex: "\\mathrm{pk}_{\\mathrm{SecP256r1MLKEM768}} = \\mathrm{pk}_{\\mathrm{P256}}\\, (65\\text{ B}) \\mathbin{\\|} \\mathrm{ek}_{768}\\,(1184\\text{ B}) = 1249\\text{ B}",
        caption: "`SecP256r1MLKEM768` (`0x11EB`) and `SecP384r1MLKEM1024` (`0x11ED`) place ECDHE before ML-KEM",
      },
    ],
    usage:
      "Select `group` and run directly (no primary input needed). Optional `seed` supports deterministic cross-implementation testing (`96 B` for `X25519MLKEM768` as `d‖z‖sk_X` or `SecP256r1MLKEM768` as `sk_P256‖d‖z`, `112 B` for `SecP384r1MLKEM1024` as `sk_P384‖d‖z`). Paste the output `pk` into TLS 1.3 Hybrid KEM Encapsulate.",
    examples: [
      {
        in: "",
        param: "group=X25519MLKEM768, seed=01×32B ‖ 02×32B ‖ 03×32B (public test seed)",
        out: "01775c733bc53663b6a804a9126827f4",
        desc: "Reproduces a 1216-byte `X25519MLKEM768` public key from a public test seed (not for production)",
        run: { dir: "run", params: { group: "X25519MLKEM768", seed: DEMO_SEED }, match: "contains" },
      },
    ],
    tips: [
      "`X25519MLKEM768` reverses component order relative to `SecP256r1MLKEM768` and `SecP384r1MLKEM1024` — verify offsets before slicing.",
      "RFC 10024 differs from X-Wing: X-Wing hashes components with `SHA3-256` into a 32-byte secret, whereas RFC 10024 concatenates raw shared secrets (64 B / 80 B) for TLS 1.3 `HKDF-Extract`.",
      "Private key `sk` and test `seed` are sensitive secrets excluded from automatic draft persistence.",
      "Standards: IETF RFC 10024, NIST FIPS 203, RFC 7748, RFC 8446 §4.2.8.2.",
    ],
    aka: [
      "RFC 10024", "TLS 1.3 hybrid key exchange", "TLS hybrid KEM keygen", "X25519MLKEM768",
      "SecP256r1MLKEM768", "SecP384r1MLKEM1024", "0x11EC", "0x11EB",
      "0x11ED", "draft-ietf-tls-ecdhe-mlkem", "post-quantum hybrid keygen", "ECDHE ML-KEM keyShare",
      "TLS 1.3 PQC keygen", "ML-KEM hybrid client keyShare",
    ],
  },

  tlsHybridKemEncaps: {
    what: "Performs RFC 10024 TLS 1.3 server-side hybrid encapsulation: validates the client `keyShare` and outputs server `keyShare` (`ct`) plus raw concatenated hybrid shared secret `ss`.",
    principle:
      "Before encapsulation, the client `keyShare` undergoes strict structural and mathematical validation:\n\n" +
      "1. Exact wire length: 1216 B (`X25519MLKEM768`), 1249 B (`SecP256r1MLKEM768`), or 1665 B (`SecP384r1MLKEM1024`).\n" +
      "2. ML-KEM modulus check (FIPS 203 §7.2): all 12-bit decoded coefficients must satisfy $c < q = 3329$.\n" +
      "3. Elliptic-curve validation: P-256 / P-384 require uncompressed `0x04` prefix, valid field coordinates on $y^2 \\equiv x^3 + ax + b \\pmod p$, and non-infinity; X25519 rejects low-order points and all-zero shared secrets (RFC 7748 §6.1).\n\n" +
      "The server performs ephemeral ECDHE and ML-KEM encapsulation, concatenating `ct` and `ss` in group-specified order.",
    formulas: [
      {
        tex: "\\mathrm{ss}_{\\mathrm{X25519MLKEM768}} = \\mathrm{ss}_{\\mathrm{MLKEM768}}\\, (32\\text{ B}) \\mathbin{\\|} \\mathrm{ss}_{\\mathrm{X25519}}\\, (32\\text{ B}) = 64\\text{ B}",
        caption: "`X25519MLKEM768` shared-secret concatenation order (ML-KEM first)",
      },
      {
        tex: "\\mathrm{ss}_{\\mathrm{SecP384r1MLKEM1024}} = x_{\\mathrm{P384}}\\, (48\\text{ B}) \\mathbin{\\|} \\mathrm{ss}_{\\mathrm{MLKEM1024}}\\, (32\\text{ B}) = 80\\text{ B}",
        caption: "NIST curve hybrid shared-secret order (big-endian X-coordinate first, ML-KEM second)",
      },
    ],
    usage:
      "Paste the client `keyShare` (`pk` hex) into the main input and pick the matching `group`. Optional `eseed` allows reproducible tests (`64 B` for `X25519MLKEM768`/`SecP256r1MLKEM768`, `80 B` for `SecP384r1MLKEM1024`). Pass the output `ct` to Decapsulate.",
    examples: [
      {
        in: DEMO_PK,
        param: "group=X25519MLKEM768, eseed=04×32B ‖ 05×32B (public test seed)",
        out: DEMO_SS,
        desc: "Encapsulates against the public test `pk`, producing 1120 B `ct` and 64 B `ss`",
        run: { dir: "run", params: { group: "X25519MLKEM768", eseed: DEMO_ESEED }, match: "contains" },
      },
    ],
    tips: [
      "Never use the bare concatenated 64 B / 80 B `ss` directly as a symmetric cipher key; RFC 10024 feeds it into the TLS 1.3 `HKDF-Extract` key schedule.",
      "Compressed points (`0x02`/`0x03`), infinity (`0x00`), off-curve points, low-order X25519 points, and ML-KEM keys with coefficients $\\ge 3329$ are explicitly rejected.",
      "Server `ct` sizes are 1120 B, 1153 B, and 1665 B (`SecP384r1MLKEM1024` has equal 1665 B client/server shares because ML-KEM-1024 `ek` and `ct` are both 1568 B).",
      "Cross-verified four-way against native OpenSSL 3.6.1 KEM implementations for all three RFC 10024 groups.",
    ],
    aka: [
      "RFC 10024 encaps", "TLS hybrid KEM encaps", "TLS 1.3 hybrid encapsulation", "X25519MLKEM768 encaps",
      "SecP256r1MLKEM768 encaps", "SecP384r1MLKEM1024 encaps", "TLS server keyShare", "hybrid key agreement encaps",
      "post-quantum hybrid encaps", "ECDHE ML-KEM encapsulation", "draft-ietf-tls-ecdhe-mlkem encaps", "TLS PQC encaps",
      "P-256 ML-KEM-768 encaps", "P-384 ML-KEM-1024 encaps",
    ],
  },

  tlsHybridKemDecaps: {
    what: "Performs RFC 10024 TLS 1.3 client-side hybrid decapsulation: validates server `keyShare` (`ct`) and client private key `sk` to recover the 64 B or 80 B concatenated shared secret `ss`.",
    principle:
      "Decapsulation splits `ct` and `sk` according to the negotiated hybrid group:\n\n" +
      "- ECDHE component: validates uncompressed `0x04` on-curve points for P-256 / P-384 and rejects low-order / all-zero X25519 shared secrets per RFC 7748 §6.1.\n" +
      "- ML-KEM component: runs FIPS 203 Alg 21 decapsulation with `H(ek)` verification and FO re-encryption; tampered ML-KEM ciphertexts trigger implicit rejection $\\bar{K} = \\mathrm{SHAKE256}(z \\mathbin{\\|} c, 32)$ without leaking the genuine secret.\n\n" +
      "The resulting component secrets are concatenated in exact RFC 10024 order.",
    formulas: [
      {
        tex: "\\mathrm{Decaps}(\\mathrm{sk}, \\mathrm{ct}) \\rightarrow \\begin{cases} \\mathrm{ss}_{\\mathrm{MLKEM}} \\mathbin{\\|} \\mathrm{ss}_{\\mathrm{X25519}}, & \\text{X25519MLKEM768} \\\\ \\mathrm{ss}_{\\mathrm{ECDHE}} \\mathbin{\\|} \\mathrm{ss}_{\\mathrm{MLKEM}}, & \\text{SecP256r1/SecP384r1} \\end{cases}",
        caption: "Shared-secret ordering per RFC 10024 named group",
      },
    ],
    usage:
      "Paste the server `keyShare` (`ct` hex) into the main input, select the matching `group`, and provide the client private key `sk` (marked sensitive, excluded from automatic caching).",
    examples: [
      {
        in: DEMO_CT,
        param: "group=X25519MLKEM768, sk=(public test 2432B private key)",
        out: DEMO_SS,
        desc: "Decapsulates the public test `ct` to recover the exact 64 B `ss` (public test key only)",
        run: { dir: "run", params: { group: "X25519MLKEM768", sk: DEMO_SK }, match: "contains" },
      },
    ],
    tips: [
      "Tampering with the ML-KEM ciphertext yields an unpredictable implicit-rejection secret rather than leaking the real shared key; malformed or low-order EC shares fail explicitly.",
      "Mismatched group selection or wrong private-key byte length (2432 B vs 3216 B) is rejected immediately.",
      "Production deployments require constant-time, masked implementations against timing and power side channels; this pure-JS module is for standards verification and education.",
      "Cross-verified four-way with OpenSSL 3.6.1 native `X25519MLKEM768`, `SecP256r1MLKEM768`, and `SecP384r1MLKEM1024`.",
    ],
    aka: [
      "RFC 10024 decaps", "TLS hybrid KEM decaps", "TLS 1.3 hybrid decapsulation", "X25519MLKEM768 decaps",
      "SecP256r1MLKEM768 decaps", "SecP384r1MLKEM1024 decaps", "TLS hybrid shared secret", "post-quantum hybrid decaps",
      "ECDHE ML-KEM decapsulation", "draft-ietf-tls-ecdhe-mlkem decaps", "ML-KEM implicit rejection", "TLS PQC decaps",
      "P-256 ML-KEM-768 decaps", "P-384 ML-KEM-1024 decaps",
    ],
  },

  e91Qkd: {
    what: "Local classical statistical simulation of Ekert 1991 (E91) entanglement-based QKD: singlet $|\\Psi^-\\rangle$ measurements, CHSH Bell test, and key sifting (educational simulation, not a physical quantum channel).",
    principle:
      "In the E91 protocol (A. K. Ekert, *Phys. Rev. Lett.* 67, 661, 1991), an entangled source distributes singlet pairs\n\n" +
      "$$|\\Psi^-\\rangle = \\frac{1}{\\sqrt{2}}(|01\\rangle - |10\\rangle).$$\n\n" +
      "Alice picks measurement angles uniformly from $\\{0, \\pi/4, \\pi/2\\}$ and Bob from $\\{\\pi/4, \\pi/2, 3\\pi/4\\}$. Ideal singlet correlation is $E(\\theta_A, \\theta_B) = -\\cos(\\theta_A - \\theta_B)$. Coincident settings $(\\pi/4, \\pi/4)$ and $(\\pi/2, \\pi/2)$ are perfectly anti-correlated ($E=-1$) and produce sifted key bits (about $2/9$ of pairs) after Bob flips his bit.\n\n" +
      "The four mismatched pairs $(0,\\pi/4),(0,3\\pi/4),(\\pi/2,\\pi/4),(\\pi/2,3\\pi/4)$ evaluate the CHSH Bell statistic $S$: clean quantum correlations achieve $|S| \\approx 2\\sqrt{2} \\approx 2.828 > 2$, whereas intercept-resend eavesdropping halves correlations to $|S| \\approx \\sqrt{2} \\approx 1.414 \\le 2$, triggering an alarm.",
    formulas: [
      {
        tex: "E(\\theta_A, \\theta_B) = -\\cos(\\theta_A - \\theta_B), \\quad P(b = -a) = \\cos^2\\!\\left(\\frac{\\theta_A - \\theta_B}{2}\\right)",
        caption: "Singlet $|\\Psi^-\\rangle$ correlation and anti-correlation probability",
      },
      {
        tex: "S = E(0, \\tfrac{\\pi}{4}) - E(0, \\tfrac{3\\pi}{4}) + E(\\tfrac{\\pi}{2}, \\tfrac{\\pi}{4}) + E(\\tfrac{\\pi}{2}, \\tfrac{3\\pi}{4}), \\quad |S_{\\text{theory}}| = 2\\sqrt{2}\\left(1 - \\frac{\\mathrm{eve}}{2}\\right)(1 - 2\\cdot\\mathrm{err})",
        caption: "CHSH value: ideal $2\\sqrt{2} \\approx 2.828 > 2$; full intercept-resend $\\sqrt{2} \\approx 1.414 \\le 2$",
      },
    ],
    usage:
      "No primary input required. Configure pair count `n` (1–50000), eavesdropping rate `eve` (0–1), channel error `err` (0–1), `chshThreshold` (default 2.0), and deterministic `seed` (default `e91-demo`). Compare `eve=0` and `eve=1` to see Bell-inequality violation vanish.",
    examples: [
      {
        in: "",
        param: "n=1024, eve=0, err=0, seed=e91-demo",
        out: "|S| = 2.7473",
        desc: "Clean baseline: $|S| = 2.7473 > 2$ violates the CHSH bound with 0.00% QBER",
        run: { dir: "run", params: { n: 1024, eve: 0, err: 0, chshThreshold: 2.0, seed: "e91-demo", tableRows: 0 }, match: "contains" },
      },
      {
        in: "",
        param: "n=1024, eve=1, err=0, seed=e91-demo",
        out: "|S| = 1.4431",
        desc: "Full intercept-resend: $|S| = 1.4431 \\le 2$ fails the Bell test and discards the key",
        run: { dir: "run", params: { n: 1024, eve: 1, err: 0, chshThreshold: 2.0, seed: "e91-demo", tableRows: 0 }, match: "contains" },
      },
    ],
    tips: [
      "Honest scope: deterministic SplitMix64 classical software simulation for teaching only — not a physical quantum channel, not suitable for real cryptography, and intentionally excluded from `RAND_OPS`.",
      "Finite-sample variance scales roughly as $1/\\sqrt{n/9}$; larger `n` (e.g., 10000) converges tightly to analytical expectations.",
      "Unlike BB84, E91 detects eavesdropping via Bell-inequality violation on non-key pairs rather than sacrificing key bits solely for QBER sampling.",
      "Candidate key output omits error correction and privacy amplification.",
    ],
    aka: [
      "E91", "Ekert 1991", "E91 protocol", "E91 QKD",
      "entanglement QKD", "CHSH Bell inequality", "CHSH QKD", "Bell inequality QKD",
      "singlet QKD", "Ekert protocol", "E91 simulation", "quantum entanglement simulation",
      "CHSH Bell test", "entanglement key distribution",
    ],
  },

  b92Qkd: {
    what: "Local classical statistical simulation of Bennett 1992 (B92) two non-orthogonal state QKD ($|0\\rangle, |+\\rangle$ with projective-POVM conclusive detection), showing 25% ideal conclusive rate / 0% QBER and eavesdropping alarms.",
    principle:
      "The B92 protocol (C. H. Bennett, *Phys. Rev. Lett.* 68, 3121, 1992) reduces BB84 to two non-orthogonal states: bit 0 maps to $|0\\rangle$ and bit 1 maps to $|+\\rangle = (|0\\rangle+|1\\rangle)/\\sqrt{2}$, whose overlap $|\\langle 0|+\\rangle| = 1/\\sqrt{2} \\neq 0$ prevents disturbance-free cloning.\n\n" +
      "Bob randomly measures in $Z$ ($\\{|0\\rangle,|1\\rangle\\}$) or $X$ ($\\{|+\\rangle,|-\\rangle\\}$):\n\n" +
      "- Measuring $|1\\rangle$ in $Z$ rules out $|0\\rangle$ and conclusively infers bit 1.\n" +
      "- Measuring $|-\\rangle$ in $X$ rules out $|+\\rangle$ and conclusively infers bit 0.\n" +
      "- Outcomes $|0\\rangle$ (in $Z$) and $|+\\rangle$ (in $X$) are inconclusive and discarded.\n\n" +
      "Without eavesdropping or noise, the theoretical conclusive rate is $25\\%$ and QBER is $0\\%$. Projective intercept-resend by Eve shifts the conclusive rate upward toward $37.5\\%$ and raises QBER toward $33.33\\%$, triggering dual alarms.",
    formulas: [
      {
        tex: "P_{\\text{conc}} = \\frac{1}{4} + \\frac{\\mathrm{eve}}{8} + \\frac{\\mathrm{err}}{2}\\left(1 - \\frac{\\mathrm{eve}}{2}\\right)",
        caption: "Theoretical conclusive detection rate ($25\\%$ clean; $37.5\\%$ under full intercept-resend)",
      },
      {
        tex: "\\mathrm{QBER}_{\\text{theory}} = \\frac{\\frac{\\mathrm{eve}}{4} + \\mathrm{err}\\left(1 - \\frac{\\mathrm{eve}}{2}\\right)}{\\frac{1}{2} + \\frac{\\mathrm{eve}}{4} + \\mathrm{err}\\left(1 - \\frac{\\mathrm{eve}}{2}\\right)}",
        caption: "Theoretical QBER on conclusive outcomes ($0\\%$ clean; $1/3 \\approx 33.33\\%$ under full intercept-resend)",
      },
    ],
    usage:
      "No primary input required. Set photon count `n` (1–50000), `eve` (0–1), `err` (0–1), `sampleRatio` (0–1], QBER `threshold` (default 0.11), `rateTolerance` (default 0.08), and deterministic `seed` (default `b92-demo`).",
    examples: [
      {
        in: "",
        param: "n=512, eve=0, err=0, seed=b92-demo",
        out: "24.61%",
        desc: "Clean baseline: 24.61% conclusive rate (near 25% ideal) and 0.00% sampled QBER",
        run: { dir: "run", params: { n: 512, eve: 0, err: 0, sampleRatio: 0.5, threshold: 0.11, rateTolerance: 0.08, seed: "b92-demo", tableRows: 0 }, match: "contains" },
      },
      {
        in: "",
        param: "n=512, eve=1, err=0, seed=b92-demo",
        out: "35.24%",
        desc: "Full intercept-resend: 41.02% conclusive rate and 35.24% sampled QBER trigger dual alarms",
        run: { dir: "run", params: { n: 512, eve: 1, err: 0, sampleRatio: 0.5, threshold: 0.11, rateTolerance: 0.08, seed: "b92-demo", tableRows: 0 }, match: "contains" },
      },
    ],
    tips: [
      "Honest scope: deterministic SplitMix64 classical software simulation for teaching only — not a physical quantum link and intentionally excluded from `RAND_OPS`.",
      "B92 demonstrates that two non-orthogonal states suffice for QKD, and eavesdropping perturbs both QBER and the conclusive detection rate.",
      "Ideal sifting efficiency is 25% versus BB84's 50%, trading raw rate for simpler state preparation.",
      "Candidate key output omits classical error correction and privacy amplification.",
    ],
    aka: [
      "B92", "Bennett 1992", "B92 protocol", "B92 QKD",
      "two non-orthogonal states QKD", "POVM conclusive detection", "unambiguous state discrimination", "B92 simulation",
      "non-orthogonal QKD", "two-state QKD", "Bennett 1992 protocol", "B92 quantum key distribution",
      "B92 eavesdropping detection", "B92 QKD simulator",
    ],
  },
};
