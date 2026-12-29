/*
 * edu-pqc-ext.js — RFC 10024 TLS 1.3 混合 KEM 三档与 E91 / B92 量子密钥分发仿真科普卡（中文）。
 * 纯数据模块，无 import、无副作用。
 */
const DEMO_SEED = "010101010101010101010101010101010101010101010101010101010101010102020202020202020202020202020202020202020202020202020202020202020303030303030303030303030303030303030303030303030303030303030303";
const DEMO_ESEED = "04040404040404040404040404040404040404040404040404040404040404040505050505050505050505050505050505050505050505050505050505050505";
const DEMO_PK = "01775c733bc53663b6a804a9126827f4b27a36441ad32b3b8f1314903bb9137a80e27a5faa753c89dc8180708b55363b234814959190b84ac3fbc28cce9391c37b7940368125bb6fcc4152a0659447fb63de810730f227c198697f6c855c3a78fe10092356b52d1a17deb41942d09f25a84ed5f92922f7acd6913281a73c8221aca5091f51dc4438e326a3e90fcb5a1dda76c41e177640ccb0c247bae8b57f7e575d36a397fbf74eed81a5aed4962d9667b435707042b4f7192e5a4100b3209344029452754daf893eddf3c5a0da3cf02279a0fc693b821fea6b90c7216d3e14c8fc646dc1127d1cb2b4e1e85832530dedf95973b31aa46c5a02042858ecac1da0be8df88e3b5b0fcf5c9a28cb52d7642cc65949dd085d7b74329f4914182a1838471c94a4586101770c9252e774a7148a223858887c0c013b5482fcdc1419f377c2411cd4f69e0bab71f00c5e44399ffb696f844363aafc733a85aeb45b379f527617507c2b0649bab95f9e0c19124c7e96c679ad385e833acd1c8a00b907242cac23f592492f68b8d4a6a17a648604e7387b12a52606baf4361fce98cfb3caa678676a132145077748f93024221243d80895ce300c6bf6c5fec9c6d81646290036b985a433ba7ca7d42c919870a821b3a1513f48e9a16ab0ce3204a783c615cc74166baa6f574a63a19c8801e7b45b512370f7b4af1b1bab13a274122955298340c5889c0c5e7775809b5b607ef17ae64605ee167c6864b5cf9581edc2c4b3cb151c989d630c42dd3868a986787380b6366b352b8cce59d97622ec63fab4302ed7c6fa71530c4c30b2c040f577cd19695d14557d56b7191e559175322e46544e7b2a098a53b48a6c5377b096e4ea3577ac1208839861a86c1a9a82b0e9c9cc12b051292bc3770c60c47852b8c2b70a9c9cea0e65a47c17ea5924a62043cb506645098d016e973ab82a42976808428003c7b93a58a1da82c5096a9a60346a392cabb1a697a0c5455518fae3b3af74aa1d6c65604cc5b40a6e376965bf599ea7315d6c7b887148be19d991b3f3866a6acb82f091d0ec1385f36215f293fff3595cf80b03173fbd6035ab87509ab3071a78b377aace20295b5eb61fde654332ab2ec6bb00cb38243b10aa9885a7a50542ec8b553c602c6ef87347200d9f3b5776fc3fa573b56630045a44026c1362c3f4919a8546b6c4357506c47e9c71f050b8ea622a7a87361fa99a83b06602d82209d4b5dd885061325a854097e29289f68b4765566df2a70d4ed9c2bd719cd7d87dcc1a716df6ab6d52a3aa638336657800c38d08bc9e7208ac167127d1997b557894f7f98831119cf93a33b4f10fdb347c0474023d17a0285b2a3fd521620864aeb4c617d207660c4d8a5619ebda3dff5493f77035d91543bf425d4bb25fb1317d31c30cc0fb1078136416e9ad1be1cd16112d84da9d06456f2a28610b43cd0ce2b7fbd649d2291cc646548b5ccba6e663dc61277de1c1636a253c9b848f614ed5a245f7f359450c19b9903ae1e51f7d53321aa16785031fed9655cbbb970e1cbd445225f1a3a2be62a3b5205685b5738ec0788621092834bf3392b86df05c5068afb14aab49995e7159089cfc72c182941c895ce4b234c9759472998b2d30ca26ebdbec72bee7accb2c2f12721aa181525dfedd3b6bd47f6fa28ee15d969d5bb0ea53774d488bdaf9df1c6e0124b3ef22";
const DEMO_SK = "163b27ee06983c148bc1572e338c87df4ab705a8ae4e986a94916636a832bc79c5031408883c29f37b6759c14536349345abcb6c5a97f4ba8d24349b16c4bdcf2b4e0d763922073a6504a30f48c65ab8122c038eccf6c99df21e712b7b995a8b41430106b310092186378b35bec35dbdf9c8fda42bc483b0cdf0bd18b85339222f04b61258a5b705b1642f145fc55442abd88c3563950f6b1db68865bbbb07f3e4aecb3b2ad9d66bb1b957f8060f820577187ba2b6fcca37e7b7afa293355c9bdd46bbd61981367703cbf80d38c8279f678c17661378a14a379459b7459e6eda1942317ebf0ccbc8bb0ea3f6a6724c7190e2aea543800970b9a8bb5b7235cf9f2c4195e19c0ab5b1867689430643511b0c46d60b63f9ac51e730834c5379086bfd70523335353c673372136a5d1a777a433164eaae1c675c5108958fb764ae443c90699eec41894701addd12b144840c66c346278bbbfe38c356aa7a5e793da1856ed86088e7c272e6421dd1eb14b2b3274fb92a978619804b1d4138a970a5488f3c0d384246bcf6474a121586571536a108a3b5ac41ba6e4f5087919015134ac800465fef8897054b8145307c4748c8fc2428c1f791cac73d43c5448882649f63bf8968423e0ac4c6dbcef976a52244c688106e84f120c3440c2d9811430704ab34587982556f686e500054fcc29bda687022c11291720cce1500c82794a641c36e74afa9f62d40d4420f5420addb52633814788c7c12ea0bbcfa67d5eb248e1746ec964de1a2ae0ef1cae52bc916e9762a994570411aa6410f52e17757b086bcac2f6781347330b9bbd968552ac528b31426747a28d693430364ca5b2d91dc1680518e3a7bb11588695e0a7f5c137f88a72988b8875c3a236d93afda914d06ea8dda946fe1374329c899a252bb45319582097055020cd5bb783339559aabc76e7c59d97b622776926aeca1037ba60b66b92d309c43e5265dd83841859f7566c7ca656e38d43422fa57a0a617618a7f62ca9b4b367c8aca94dcb2891a037e573bb36b77c37539a5936608e8b0948276242e6a388764bb6616ae250c241336ac8292c3c7986fb75ba379a80500ad8650bb651c628a9a8c999782166a924407515a7ab46a429c997fbb140778b8a6f4050fec1816361aa9cbcde4647644f49cba842542b87e09762c37f63c2b755d149083766c4cf9c98082c967bce1511c26088e704cbb20130cebc341f006b38445951977dc2a60a654107ed990c6d9517956a3824816049158276228d2d43bff15c6e13583b4675e575825a470c13182848729762e11646891781305be1eb0c3f9a962fc1a9dbd578242f98628570dae9479c0179bc560bf0862c9b656743c59c60bfca6871589353124b3f43bea257896736ae4e67d4a6c9de1113bc73c4b8dca12003c9d8b56bf16c3906b9c469d346b4a0820da982541125fa6c314dee681b48998c5140c53f33d8957238844a186c720dd01ceda0232e8f3359bd94a2ff801b8bbaa3bcba00d0685d4fccb0d31343d60a5d7a7c06e25aa541a1323482f7f666779ac592be0b42bb797688a2fdeeb74e21aada067ba59b9177a6294a898783d298310a995ae1c82b0b210b9dac19cb52901775c733bc53663b6a804a9126827f4b27a36441ad32b3b8f1314903bb9137a80e27a5faa753c89dc8180708b55363b234814959190b84ac3fbc28cce9391c37b7940368125bb6fcc4152a0659447fb63de810730f227c198697f6c855c3a78fe10092356b52d1a17deb41942d09f25a84ed5f92922f7acd6913281a73c8221aca5091f51dc4438e326a3e90fcb5a1dda76c41e177640ccb0c247bae8b57f7e575d36a397fbf74eed81a5aed4962d9667b435707042b4f7192e5a4100b3209344029452754daf893eddf3c5a0da3cf02279a0fc693b821fea6b90c7216d3e14c8fc646dc1127d1cb2b4e1e85832530dedf95973b31aa46c5a02042858ecac1da0be8df88e3b5b0fcf5c9a28cb52d7642cc65949dd085d7b74329f4914182a1838471c94a4586101770c9252e774a7148a223858887c0c013b5482fcdc1419f377c2411cd4f69e0bab71f00c5e44399ffb696f844363aafc733a85aeb45b379f527617507c2b0649bab95f9e0c19124c7e96c679ad385e833acd1c8a00b907242cac23f592492f68b8d4a6a17a648604e7387b12a52606baf4361fce98cfb3caa678676a132145077748f93024221243d80895ce300c6bf6c5fec9c6d81646290036b985a433ba7ca7d42c919870a821b3a1513f48e9a16ab0ce3204a783c615cc74166baa6f574a63a19c8801e7b45b512370f7b4af1b1bab13a274122955298340c5889c0c5e7775809b5b607ef17ae64605ee167c6864b5cf9581edc2c4b3cb151c989d630c42dd3868a986787380b6366b352b8cce59d97622ec63fab4302ed7c6fa71530c4c30b2c040f577cd19695d14557d56b7191e559175322e46544e7b2a098a53b48a6c5377b096e4ea3577ac1208839861a86c1a9a82b0e9c9cc12b051292bc3770c60c47852b8c2b70a9c9cea0e65a47c17ea5924a62043cb506645098d016e973ab82a42976808428003c7b93a58a1da82c5096a9a60346a392cabb1a697a0c5455518fae3b3af74aa1d6c65604cc5b40a6e376965bf599ea7315d6c7b887148be19d991b3f3866a6acb82f091d0ec1385f36215f293fff3595cf80b03173fbd6035ab87509ab3071a78b377aace20295b5eb61fde654332ab2ec6bb00cb38243b10aa9885a7a50542ec8b553c602c6ef87347200d9f3b5776fc3fa573b56630045a44026c1362c3f4919a8546b6c4357506c47e9c71f050b8ea622a7a87361fa99a83b06602d82209d4b5dd885061325a854097e29289f68b4765566df2a70d4ed9c2bd719cd7d87dcc1a716df6ab6d52a3aa638336657800c38d08bc9e7208ac167127d1997b557894f7f98831119cf93a33b4f10fdb347c0474023d17a0285b2a3fd521620864aeb4c617d207660c4d8a5619ebda3dff5493f77035d91543bf425d4bb25fb1317d31c30cc0fb1078136416e9ad1be1cd16112d84da9d06456f2a28610b43cd0ce2b7fbd649d2291cc646548b5ccba6e663dc61277de1c1636a253c9b848f614ed5a245f7f359450c19b9903ae1e51f7d53321aa16785031fed9655cbbb970e1cbd445225f1a3a2be62a3b5205685b5738ec0788621092834bf3392b86df05c5068afb14aab49995e7159089cfc72c182941c895ce4b234c9759472998b2d30ca26ebdbec72bee7accb2c2f12721aa18152605a1583f2f42c2622d4bb3714033272ba2528b8257fe30aeca1f7d2d88d4d8b02020202020202020202020202020202020202020202020202020202020202020303030303030303030303030303030303030303030303030303030303030303";
const DEMO_CT = "1e6ccd36ad190a1724a2ef092f3c6c4bedd23c83ef534162e0be6ec6101cbe4812a4fe2faa071fab22b8e97c013c765993babfadc0345c7068b5d0f05a97907ec8d6cd78dbe87fd53ffa1eb33d21e3140d207e9cbffa01db8ce376a198ef1e65e02b7c6c440e291a3ca12775b07bba71a63d63ba33c0b8c0e275de8a01dae1c96650f31a997aba8ab3f480afa98cf178fd8a15d20b158ebe9f405443d2d822b4e93d71585ef3c8bc49121f7ef85d346ef0511b01634ab72ed2d60f4d97e0ab32ca260706719944f488494040d4245b4de6b7ae7a5134c75a7f0d677ec4d66f449e3c0b81bef9ec02b65c9be7df7e6af273749991249db02ea245b966dee48821511176f15125512b7e985c233ee73f5e91c3a7961dd74526fc41d8173b1472a647793402766100a96f7a6a96246e6659859c5094104170323753e68d3662d8927ca8738bae54bae4a3438f98ce8ccc20f0d74492b16851770f1e7d058ac0ef1758494bf1e6bdb7654e86173bc72417d0ee0020db79dfad836ca1ea42bce35f53999cbbea7800c96e6d910a4dc1d864fdd1b0f0d926c2275074da72f3ed160687c1321f438e47d01051f5b8d838a108c2165c011455fab3dae7dafee6df8561a329158bb900714ac7eda60c20f58424f0aabee9107cfbc2b9204df134cae072da7a6ea0d4b6b3b032b15920f4bfbe4d61f91795174f58e4b460cc4135d86c53ac617c21201b20a60189da5b581991c3d7ffe778c39267f447dda6354d8c3fc0abc47bae3e61395a11e7f41ab3c87221768a087f8fc0ca72b31a6fc960bd8e9ab90b6d8a5e2d0b99a3b166e029d699e87495a51747ec29dc60bf7bd22993427aa4881711c658eeab5ca39959b58043566bce976a0ee1a438307704ff2fe12b6e7ce939881769800fbdd6135d74a53e0617db53316166b3b203480379be72f3e52ee7b23c1119b09ddf69a9c6ddf26ab89c45ffe31117a904ca9ab1e7e4b7e55811e83c9de73ae3bb012ee24c698ade71e6b9cc77bea098fefb80f2f16aae0f6eb29f37b5fc39cd0cb892f18be353247e2c5680a02ac087ad4d0266626b508f6aceca7f158351822e115b2a54486e583c1d7348cdd412fc24f2c375112bc76f83695f05faa419291bc493ef853448c30862998fe7f2ae2afd20a55f5ebdb398e8ede76a3e03824120675aef54e9bda85fa01f37ad08499458490798cd234f0a3e87141427827e367e94dd465a93a29e57785b0cffe643cbc51c4e2265d77ad514a4ab76811405f032364bd7b7855f8cf675d60805517a80c05e7006d2cc37e715ec591eec105b19e23555f172e1fc4347478f0bd1f79ec983b6d10c8fac8decc2e9aa1e259e6976cb5a9bf62ac991b6f36b989e79e120a1ed4f9bd53b91a423698b9617060ca929956bba2c0796f39faf693fcd885e1949eb5332f29cb7fc60d8841759902a3aaa55fcf7066e490e2c415d51aee4251519db92e4473934871496fa46611910f7a9bf9feb4bad5b1081058789fa686e83a6a2119b930c815c52f17750a61409b1ddd0325e9b16b700e719e9772c07000b1bd7786e907c653d20495d";
const DEMO_SS = "f9997d4fab44d2403a8ebb4789deb8fb1107e1f24452c9aa6a49d8b995f402ef8a7eddf1d2e69d6c895a5e969092dd6be0caa725d435c0244fe33fc2259aa847";

export default {
  tlsHybridKemKeyGen: {
    what: "按 RFC 10024 生成 TLS 1.3 后量子混合密钥交换的客户端 `keyShare` 密钥对，完整覆盖 `X25519MLKEM768` (`0x11EC`)、`SecP256r1MLKEM768` (`0x11EB`) 与 `SecP384r1MLKEM1024` (`0x11ED`) 三组正式规范。",
    principle:
      "RFC 10024（原 `draft-ietf-tls-ecdhe-mlkem`）将经典椭圆曲线 ECDHE 与 NIST FIPS 203 ML-KEM 串联为 TLS 1.3 的混合命名组，确保只要两条路径之一安全，握手密钥交换即保持机密性。\n\n" +
      "三组的线编码拼接顺序并非完全一致——这是实现与互操作中最关键的规范细节：\n\n" +
      "- `X25519MLKEM768` (`0x11EC`)：**ML-KEM-768 在前、X25519 在后**（顺应 NIST SP 800-56Cr2 将 FIPS 批准分量置前的合规要求），公钥长度 $1184 + 32 = 1216$ 字节，私钥 $2400 + 32 = 2432$ 字节。\n" +
      "- `SecP256r1MLKEM768` (`0x11EB`)：**SecP256r1 非压缩点 (`0x04 ‖ x ‖ y`) 在前、ML-KEM-768 在后**，公钥长度 $65 + 1184 = 1249$ 字节，私钥 $32 + 2400 = 2432$ 字节。\n" +
      "- `SecP384r1MLKEM1024` (`0x11ED`)：**SecP384r1 非压缩点 (`0x04 ‖ x ‖ y`) 在前、ML-KEM-1024 在后**，公钥长度 $97 + 1568 = 1665$ 字节，私钥 $48 + 3168 = 3216$ 字节。\n\n" +
      "NIST P-256 / P-384 私钥标量严格落在区间 $1 \\le d < n$，随机生成路径统一经由 `randSource.js` 拒绝采样，绝不直连弱随机源。",
    formulas: [
      {
        tex: "\\mathrm{pk}_{\\mathrm{X25519MLKEM768}} = \\mathrm{ek}_{768}\\,(1184\\text{ B}) \\mathbin{\\|} \\mathrm{pk}_{\\mathrm{X25519}}\\, (32\\text{ B}) = 1216\\text{ B}",
        caption: "`X25519MLKEM768` (`0x11EC`) 客户端 `keyShare` 拼接顺序（ML-KEM 在前）",
      },
      {
        tex: "\\mathrm{pk}_{\\mathrm{SecP256r1MLKEM768}} = \\mathrm{pk}_{\\mathrm{P256}}\\, (65\\text{ B}) \\mathbin{\\|} \\mathrm{ek}_{768}\\,(1184\\text{ B}) = 1249\\text{ B}",
        caption: "`SecP256r1MLKEM768` (`0x11EB`) 与 `SecP384r1MLKEM1024` (`0x11ED`) 为 ECDHE 在前、ML-KEM 在后",
      },
    ],
    usage:
      "选择 `group` 后直接运行，无需填写主输入框。可选 `seed` 参数用于跨实现确定性复现（`X25519MLKEM768` 填 96B `d‖z‖sk_X`，`SecP256r1MLKEM768` 填 96B `sk_P256‖d‖z`，`SecP384r1MLKEM1024` 填 112B `sk_P384‖d‖z`）；留空则走统一安全随机源。生成的 `pk` 可直接粘贴至「TLS 1.3 混合 KEM 封装」主输入框。",
    examples: [
      {
        in: "",
        param: "group=X25519MLKEM768, seed=01×32B ‖ 02×32B ‖ 03×32B（公开测试种子）",
        out: "01775c733bc53663b6a804a9126827f4",
        desc: "公开固定种子复现 `X25519MLKEM768` 客户端 1216B 公钥与 2432B 私钥（测试种子不可用于生产）",
        run: { dir: "run", params: { group: "X25519MLKEM768", seed: DEMO_SEED }, match: "contains" },
      },
    ],
    tips: [
      "`X25519MLKEM768` 与两个 NIST 曲线组的拼接顺序恰好相反：前者 ML-KEM 在前、后者 ECDHE 在前，切勿混用偏移量。",
      "RFC 10024 与 X-Wing 是不同协议：X-Wing 使用 32B 单一种子与 `SHA3-256` 组合器输出 32B 共享密钥，而 RFC 10024 直接拼接裸共享密钥（64B/80B）交由 TLS 1.3 `HKDF-Extract` 处理。",
      "私钥 `sk` 与确定性 `seed` 属于敏感材料，结果与附件受敏感策略保护，不进入自动草稿持久化。",
      "标准参考：IETF RFC 10024、NIST FIPS 203（ML-KEM）、RFC 7748（X25519）、RFC 8446 §4.2.8.2。",
    ],
    aka: [
      "RFC 10024", "TLS 1.3 混合密钥交换", "TLS hybrid KEM keygen", "X25519MLKEM768",
      "SecP256r1MLKEM768", "SecP384r1MLKEM1024", "0x11EC", "0x11EB",
      "0x11ED", "draft-ietf-tls-ecdhe-mlkem", "后量子混合协商密钥生成", "ECDHE ML-KEM keyShare",
      "TLS 1.3 PQC keygen", "ML-KEM hybrid client keyShare",
    ],
  },

  tlsHybridKemEncaps: {
    what: "执行 RFC 10024 TLS 1.3 服务端混合封装：校验客户端 `keyShare` 合法性后分别运行 ECDHE 与 ML-KEM 封装，输出服务端 `keyShare` (`ct`) 与原样拼接的混合共享密钥 `ss`。",
    principle:
      "封装前必须对客户端 `keyShare` 执行严格的结构与数学域检查：\n\n" +
      "1. 精确长度校验：`X25519MLKEM768` 须为 1216 B，`SecP256r1MLKEM768` 须为 1249 B，`SecP384r1MLKEM1024` 须为 1665 B。\n" +
      "2. ML-KEM 公钥模数检查（FIPS 203 §7.2）：解码后全部 12 位多项式系数须严格满足 $c < q = 3329$。\n" +
      "3. 经典椭圆曲线校验：P-256 / P-384 须以 `0x04` 开头（RFC 8446 仅允许非压缩点）且满足曲线方程 $y^2 \\equiv x^3 + ax + b \\pmod p$ 且非无穷远点；X25519 拒绝低阶点及产生全零共享密钥的输入（RFC 7748 §6.1）。\n\n" +
      "服务端生成临时 ECDHE 密钥对并运行 ML-KEM 封装，按各组约定顺序拼接 `ct` 与 `ss`（64B 或 80B）。",
    formulas: [
      {
        tex: "\\mathrm{ss}_{\\mathrm{X25519MLKEM768}} = \\mathrm{ss}_{\\mathrm{MLKEM768}}\\, (32\\text{ B}) \\mathbin{\\|} \\mathrm{ss}_{\\mathrm{X25519}}\\, (32\\text{ B}) = 64\\text{ B}",
        caption: "`X25519MLKEM768` 共享密钥顺序（ML-KEM 在前）",
      },
      {
        tex: "\\mathrm{ss}_{\\mathrm{SecP384r1MLKEM1024}} = x_{\\mathrm{P384}}\\, (48\\text{ B}) \\mathbin{\\|} \\mathrm{ss}_{\\mathrm{MLKEM1024}}\\, (32\\text{ B}) = 80\\text{ B}",
        caption: "NIST 曲线混合组共享密钥顺序（大端 X 坐标在前、ML-KEM 在后）",
      },
    ],
    usage:
      "主输入框粘贴客户端 `keyShare` (`pk` hex)，选择对应 `group`。可选 `eseed` 参数用于确定性测试（`X25519MLKEM768` 为 64B `m‖ek_X`，`SecP256r1MLKEM768` 为 64B `ek_P256‖m`，`SecP384r1MLKEM1024` 为 80B `ek_P384‖m`）。输出 `ct` 可交由解封装端还原同一 `ss`。",
    examples: [
      {
        in: DEMO_PK,
        param: "group=X25519MLKEM768, eseed=04×32B ‖ 05×32B（公开测试种子）",
        out: DEMO_SS,
        desc: "使用公开测试客户端 `pk` 与 `eseed` 封装，产出 1120B 服务端 `ct` 与 64B 混合共享密钥 `ss`",
        run: { dir: "run", params: { group: "X25519MLKEM768", eseed: DEMO_ESEED }, match: "contains" },
      },
    ],
    tips: [
      "严禁把 RFC 10024 裸拼接的 64B/80B `ss` 直接当作 AES/ChaCha20 密钥——在 TLS 1.3 中它只是输入给 `HKDF-Extract` 的原始共享秘密。",
      "若输入压缩格式 EC 点（前缀 `0x02`/`0x03`）、全零无穷远点、离群点、X25519 低阶点或含 $\\ge 3329$ 系数的 ML-KEM 公钥，本工具将立即报错拒绝。",
      "三组服务端 `ct` 长度分别为 1120 B、1153 B 与 1665 B（注意 `SecP384r1MLKEM1024` 的客户端 `pk` 与服务端 `ct` 恰好同为 1665 B，因为 ML-KEM-1024 的 `ek` 与 `ct` 均为 1568 B）。",
      "与 OpenSSL 3.6.1 原生 `EVP_PKEY_encapsulate` / `EVP_PKEY_decapsulate` 完成三组四向互通对拍。",
    ],
    aka: [
      "RFC 10024 封装", "TLS hybrid KEM encaps", "TLS 1.3 混合封装", "X25519MLKEM768 encaps",
      "SecP256r1MLKEM768 encaps", "SecP384r1MLKEM1024 encaps", "TLS server keyShare", "hybrid key agreement encaps",
      "后量子混合封装", "ECDHE ML-KEM encapsulation", "draft-ietf-tls-ecdhe-mlkem encaps", "TLS PQC encaps",
      "P-256 ML-KEM-768 封装", "P-384 ML-KEM-1024 封装",
    ],
  },

  tlsHybridKemDecaps: {
    what: "执行 RFC 10024 TLS 1.3 客户端混合解封装：输入服务端 `keyShare` (`ct`) 与客户端私钥 `sk`，严格校验后还原 64B 或 80B 混合共享密钥 `ss`。",
    principle:
      "解封装按所属混合组拆分服务端 `ct` 与客户端私钥 `sk`：\n\n" +
      "- ECDHE 分量：对 P-256 / P-384 验证 `0x04` 前缀与点在曲线上，计算大端 X 坐标共享秘密；对 X25519 计算 Montgomery ladder 并按 RFC 7748 §6.1 显式拒绝全零共享密钥与低阶点。\n" +
      "- ML-KEM 分量：执行 FIPS 203 Alg 21 解封装（含 `H(ek)` 一致性检查与 FO 重加密校验）。若 ML-KEM 密文被篡改，不抛出错误且不泄露真实密钥，而是走隐式拒绝路径输出伪随机值 $\\bar{K} = \\mathrm{SHAKE256}(z \\mathbin{\\|} c, 32)$，使拼接后的混合共享密钥与封装方完全背离。\n\n" +
      "最终按与封装方严格一致的分量顺序输出 `ss`。",
    formulas: [
      {
        tex: "\\mathrm{Decaps}(\\mathrm{sk}, \\mathrm{ct}) \\rightarrow \\begin{cases} \\mathrm{ss}_{\\mathrm{MLKEM}} \\mathbin{\\|} \\mathrm{ss}_{\\mathrm{X25519}}, & \\text{X25519MLKEM768} \\\\ \\mathrm{ss}_{\\mathrm{ECDHE}} \\mathbin{\\|} \\mathrm{ss}_{\\mathrm{MLKEM}}, & \\text{SecP256r1/SecP384r1} \\end{cases}",
        caption: "按 RFC 10024 组定义还原双组件共享密钥顺序",
      },
    ],
    usage:
      "主输入框粘贴服务端 `keyShare` (`ct` hex)，参数区选择一致的 `group` 并粘贴客户端私钥 `sk`（标记为敏感参数，不自动缓存）。正常密文将还原出与封装端逐字节一致的 `ss`。",
    examples: [
      {
        in: DEMO_CT,
        param: "group=X25519MLKEM768, sk=（公开测试种子对应的 2432B 私钥）",
        out: DEMO_SS,
        desc: "解封装公开测试密文，还原出与封装示例逐字节一致的 64B 共享密钥（测试私钥不可用于真实通信）",
        run: { dir: "run", params: { group: "X25519MLKEM768", sk: DEMO_SK }, match: "contains" },
      },
    ],
    tips: [
      "篡改 ML-KEM 密文不会泄露原共享密钥，输出区会标注已触发 FIPS 203 隐式拒绝路径；若篡改 EC 点为非法点或低阶点则会显式报错拒绝。",
      "若组名选错或私钥长度不匹配（2432 B vs 3216 B），会在解码阶段立刻拒绝。",
      "生产环境须使用常时间与掩码实现的密码库以防御时序与电磁侧信道；本纯 JS 实现面向协议合规校验与教学研究。",
      "与 OpenSSL 3.6.1 原生三组实现完成双向封装/解封装互通验证。",
    ],
    aka: [
      "RFC 10024 解封装", "TLS hybrid KEM decaps", "TLS 1.3 混合解封装", "X25519MLKEM768 decaps",
      "SecP256r1MLKEM768 decaps", "SecP384r1MLKEM1024 decaps", "TLS hybrid shared secret", "后量子混合解封装",
      "ECDHE ML-KEM decapsulation", "draft-ietf-tls-ecdhe-mlkem decaps", "ML-KEM implicit rejection", "TLS PQC decaps",
      "P-256 ML-KEM-768 解封装", "P-384 ML-KEM-1024 解封装",
    ],
  },

  e91Qkd: {
    what: "Ekert 1991（E91）纠缠态量子密钥分发本地经典统计仿真：模拟单态 $|\\Psi^-\\rangle$ 测量、CHSH 贝尔不等式检验与密钥筛选（纯教学仿真，非物理量子信道）。",
    principle:
      "E91 协议（A. K. Ekert, *Phys. Rev. Lett.* 67, 661, 1991）由纠缠源向 Alice 与 Bob 分发自旋单态\n\n" +
      "$$|\\Psi^-\\rangle = \\frac{1}{\\sqrt{2}}(|01\\rangle - |10\\rangle).$$\n\n" +
      "Alice 随机在 $\\{0, \\pi/4, \\pi/2\\}$ 中选角测量，Bob 随机在 $\\{\\pi/4, \\pi/2, 3\\pi/4\\}$ 中选角测量。无窃听理想量子关联为 $E(\\theta_A, \\theta_B) = -\\cos(\\theta_A - \\theta_B)$，其中共基对 $(\\pi/4, \\pi/4)$ 与 $(\\pi/2, \\pi/2)$ 严格反关联（$E=-1$），Bob 翻转比特即筛出共享密钥（期望占比 $2/9$）。\n\n" +
      "其余四组角度 $(0,\\pi/4),(0,3\\pi/4),(\\pi/2,\\pi/4),(\\pi/2,3\\pi/4)$ 用来计算 CHSH 检验量 $S$：无窃听时 $|S| \\approx 2\\sqrt{2} \\approx 2.828 > 2$，违背经典局域隐变量上界；若 Eve 截获重发（随机选测量角并重发坍缩态），关联衰减为原来的 $1/2$，全拦时 $|S| \\approx \\sqrt{2} \\approx 1.414 \\le 2$，立即触发窃听告警。",
    formulas: [
      {
        tex: "E(\\theta_A, \\theta_B) = -\\cos(\\theta_A - \\theta_B), \\quad P(b = -a) = \\cos^2\\!\\left(\\frac{\\theta_A - \\theta_B}{2}\\right)",
        caption: "单态 $|\\Psi^-\\rangle$ 联合测量期望与反关联概率",
      },
      {
        tex: "S = E(0, \\tfrac{\\pi}{4}) - E(0, \\tfrac{3\\pi}{4}) + E(\\tfrac{\\pi}{2}, \\tfrac{\\pi}{4}) + E(\\tfrac{\\pi}{2}, \\tfrac{3\\pi}{4}), \\quad |S_{\\text{theory}}| = 2\\sqrt{2}\\left(1 - \\frac{\\mathrm{eve}}{2}\\right)(1 - 2\\cdot\\mathrm{err})",
        caption: "CHSH 统计量：理想值 $2\\sqrt{2} \\approx 2.828 > 2$；全窃听降至 $\\sqrt{2} \\approx 1.414 \\le 2$",
      },
    ],
    usage:
      "无需主输入。设置纠缠对数 `n`（1~50000，建议 $\\ge 512$ 以减小 CHSH 统计涨落）、Eve 窃听率 `eve`（0~1）、信道误码率 `err`（0~1）、CHSH 门限 `chshThreshold`（默认 2.0）及确定性 `seed`（默认 `e91-demo`）。对比 `eve=0` 与 `eve=1` 即可直观观察贝尔违背消失与告警触发。",
    examples: [
      {
        in: "",
        param: "n=1024, eve=0, err=0, seed=e91-demo",
        out: "|S| = 2.7473",
        desc: "无窃听基线：$|S| = 2.7473 > 2$ 违背贝尔不等式，QBER 0.00%，筛得 260 bit 候选密钥",
        run: { dir: "run", params: { n: 1024, eve: 0, err: 0, chshThreshold: 2.0, seed: "e91-demo", tableRows: 0 }, match: "contains" },
      },
      {
        in: "",
        param: "n=1024, eve=1, err=0, seed=e91-demo",
        out: "|S| = 1.4431",
        desc: "全截获重发窃听：$|S| = 1.4431 \\le 2$ 无法违背贝尔不等式，触发告警并作废密钥",
        run: { dir: "run", params: { n: 1024, eve: 1, err: 0, chshThreshold: 2.0, seed: "e91-demo", tableRows: 0 }, match: "contains" },
      },
    ],
    tips: [
      "明确边界：本工具是纯经典软件上的确定性 SplitMix64 概率仿真，不具备物理量子纠缠源，不产生真实安全密钥，也不接入密码学 `RAND_OPS`。",
      "CHSH 统计存在有限样本方差（约 $1/\\sqrt{n/9}$），样本 `n` 过小时统计值波动较大；增大 `n`（如 10000）可看到结果稳定收敛至理论值。",
      "E91 与 BB84 的核心差异：BB84 靠抽样比对筛后位测 QBER 发现窃听，而 E91 利用未用于成键的纠缠对检验 CHSH 贝尔不等式违背。",
      "输出候选密钥未执行信息协调（纠错）与隐私放大，仅演示协议的筛密与贝尔检验阶段。",
    ],
    aka: [
      "E91", "Ekert 1991", "E91 协议", "E91 QKD",
      "纠缠量子密钥分发", "CHSH 贝尔不等式", "CHSH QKD", "Bell inequality QKD",
      "单态纠缠密钥分发", "Ekert protocol", "E91 仿真", "量子纠缠仿真",
      "entanglement QKD", "CHSH Bell test",
    ],
  },

  b92Qkd: {
    what: "Bennett 1992（B92）两非正交态量子密钥分发本地经典统计仿真：模拟 $|0\\rangle, |+\\rangle$ 发送与 POVM 确凿探测，展示无窃听 25% 确凿率 / 0% QBER 与窃听双偏离告警。",
    principle:
      "B92 协议（C. H. Bennett, *Phys. Rev. Lett.* 68, 3121, 1992）将 BB84 的四个态简化为仅两个非正交态：Alice 发比特 0 对应 $|0\\rangle$，发比特 1 对应 $|+\\rangle = (|0\\rangle+|1\\rangle)/\\sqrt{2}$，二者内积 $|\\langle 0|+\\rangle| = 1/\\sqrt{2} \\neq 0$，不可无扰动区分。\n\n" +
      "Bob 随机选择 $Z$ 基（$\\{|0\\rangle, |1\\rangle\\}$）或 $X$ 基（$\\{|+\\rangle, |-\\rangle\\}$）做无歧义探测（POVM）：\n\n" +
      "- 选 $Z$ 基测得 $|1\\rangle$：因 $\\langle 1|0\\rangle = 0$，必来自 $|+\\rangle$（确凿判为 1）；测得 $|0\\rangle$ 则不确凿丢弃。\n" +
      "- 选 $X$ 基测得 $|-\\rangle$：因 $\\langle -|+\\rangle = 0$，必来自 $|0\\rangle$（确凿判为 0）；测得 $|+\\rangle$ 则不确凿丢弃。\n\n" +
      "无窃听无噪时理论确凿探测率恒为 $25\\%$、QBER 为 $0\\%$。当 Eve 以概率 `eve` 随机选基截获并转发坍缩态时，既把确凿率拉高至 $25\\% + 12.5\\%\\cdot\\mathrm{eve}$（全拦 $37.5\\%$），又把 QBER 推升至 $\\frac{\\mathrm{eve}/4}{1/2+\\mathrm{eve}/4}$（全拦 $33.33\\%$），触发双重告警。",
    formulas: [
      {
        tex: "P_{\\text{conc}} = \\frac{1}{4} + \\frac{\\mathrm{eve}}{8} + \\frac{\\mathrm{err}}{2}\\left(1 - \\frac{\\mathrm{eve}}{2}\\right)",
        caption: "B92 理论确凿探测率（无窃听无噪 $25\\%$；全截获重发 $37.5\\%$）",
      },
      {
        tex: "\\mathrm{QBER}_{\\text{theory}} = \\frac{\\frac{\\mathrm{eve}}{4} + \\mathrm{err}\\left(1 - \\frac{\\mathrm{eve}}{2}\\right)}{\\frac{1}{2} + \\frac{\\mathrm{eve}}{4} + \\mathrm{err}\\left(1 - \\frac{\\mathrm{eve}}{2}\\right)}",
        caption: "确凿探测位上的理论误码率（无窃听无噪 $0\\%$；全截获重发 $1/3 \\approx 33.33\\%$）",
      },
    ],
    usage:
      "无需主输入。设置光子数 `n`（1~50000）、Eve 窃听率 `eve`（0~1）、信道误码率 `err`（0~1）、抽样公开比例 `sampleRatio`（0~1]、QBER 告警门限 `threshold`（默认 0.11）、确凿率偏离门限 `rateTolerance`（默认 0.08）及确定性 `seed`（默认 `b92-demo`）。",
    examples: [
      {
        in: "",
        param: "n=512, eve=0, err=0, seed=b92-demo",
        out: "实测确凿率 = 24.61%",
        desc: "无窃听基线：确凿率 24.61%（近理论 25%）、抽样 QBER 0.00%，输出 63 bit 候选密钥",
        run: { dir: "run", params: { n: 512, eve: 0, err: 0, sampleRatio: 0.5, threshold: 0.11, rateTolerance: 0.08, seed: "b92-demo", tableRows: 0 }, match: "contains" },
      },
      {
        in: "",
        param: "n=512, eve=1, err=0, seed=b92-demo",
        out: "抽样 QBER = 35.24%",
        desc: "全截获重发窃听：确凿率升至 41.02% 且抽样 QBER 升至 35.24%，触发双重告警并作废密钥",
        run: { dir: "run", params: { n: 512, eve: 1, err: 0, sampleRatio: 0.5, threshold: 0.11, rateTolerance: 0.08, seed: "b92-demo", tableRows: 0 }, match: "contains" },
      },
    ],
    tips: [
      "明确边界：本工具是本地经典软件统计仿真（确定性 SplitMix64 PRNG），非物理量子信道或单光子探测器，不接入密码学 `RAND_OPS`。",
      "B92 的关键教学亮点：仅用两个非正交态就能完成密钥分发，且窃听不仅提高 QBER，还会改变确凿探测概率（真实光学链路中还须监测损耗以防无歧义态区分+丢弃攻击）。",
      "与 BB84 相比，B92 在理想无损信道下的理论成键效率由 50% 降至 25%，但制备与测量态更简洁。",
      "输出候选密钥未执行纠错与隐私放大，仅演示确凿筛选与统计窃听检出。",
    ],
    aka: [
      "B92", "Bennett 1992", "B92 协议", "B92 QKD",
      "两非正交态量子密钥分发", "POVM 确凿探测", "unambiguous state discrimination", "B92 仿真",
      "非正交态 QKD", "two-state QKD", "Bennett 1992 protocol", "B92 quantum key distribution",
      "B92 窃听检测", "B92 simulation",
    ],
  },
};
