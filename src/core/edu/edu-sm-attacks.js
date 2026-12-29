const c1 = "0432c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7bc3736a2f4f6779c59bdcee36b692153d0a9877cc62a474002df32e52139f0a011aa1c7617e415694b8339acabe65f78358eb279b2124fbe50cfcadb55037254ac673c75e0dc0c38bdd4e09ad3050579";
const c2 = "0432c4ae2c1f1981195f9904466a39c9948fe30bbff2660be1715a4589334c74c7bc3736a2f4f6779c59bdcee36b692153d0a9877cc62a474002df32e52139f0a0d33fdeff7a244f5476bd7305f1be365bbd73c2b3fdfc1c0dcb1eac15d92849c7a1653265f58f116683cfeb9bc5185025";
const pub = c1.slice(0, 130);
const sig = { r1: "7a50ef8fcace56ee4a737aa160915c4d19df461dddbcb8096e5c4ec6a51bbbed", s1: "c2d788371a98d488dac642af4fb751d8e5143c5c32e7a9269c8dcca5e747632d", e1: "478c4163abb4d5d4eada765af65792b889fc3a5deb56ac27fd02093d71cf4726", k: "1" };
const samples = "|bd59335a26cd7f44a26b6722d27f00c6|41a5e0e86fc0211a93147052abb92ffa\n|bc58325b27cc7e45a36a6623d37e01c7|60981ad27d555fe21e877262a1bd2a44\n|bf5b315824cf7d46a0696520d07d02c4|03de149c4aeadceb88327432bfb12486";
export default {
  sm2KnownPlaintext: {
    what: "SM2 加密错误复用临时随机数 $k$ 时的已知明文恢复：需满足同一接收方公钥与相同临时点 $C_1$，不能仅凭一组明密文破解正常 SM2。",
    principle: "GB/T 32918.4 公钥加密满足 $C_1 = [k]G$ 与 $C_2 = M \\oplus S$，其中密钥流 $S = \\mathrm{KDF}(x_2 \\parallel y_2)$ 由共享点 $(x_2, y_2) = [k]P$ 派生。当两条密文使用同一接收方公钥 $P$ 与同一随机数 $k$ 时，密钥流 $S$ 完全相同，从而两次异或抵消密钥流：\n\n1. 先由已知明密文还原覆盖区间的密钥流 $S = C_{2,1} \\oplus M_1$。\n2. 再与目标密文的 $C_{2,2}$ 异或得到 $M_2 = C_{2,2} \\oplus C_{2,1} \\oplus M_1$。\n\n相同的 $C_1$ 仅能核对临时随机数点，无法单独证明两条密文使用了同一接收方公钥，也不能验证认证摘要 $C_3$。",
    usage: "在平级双密文槽中分别填入两段密文 hex：\n\n- **`ct1`（目标密文槽）**：待恢复明文对应的完整 SM2 密文或裸 `C2` hex。\n- **`ct2`（已知密文槽）**：与已知明文对应的 SM2 密文 hex（兼容旧参数 `knownCipher`）。\n- **核心参数**：`cipherFormat` 选择 `full`（完整密文，核对两条 `C1` 一致）或 `c2`（仅 `C2`，跳过 `C1` 检查，须由题面确认同公钥/同 $k$）；在 `known` 填入已知明文或片段，配合 `knownEncoding`（`text`/`hex`）与起始字节 `offset`（默认 `0`）。\n- **编码选项**：`order1`/`order2` 分别设置已知/目标密文的 `c1c3c2` 或 `c1c2c3` 顺序；`c1Encoding` 选 `04`（65 B 带 `04` 前缀）或 `xy`（64 B 无前缀）。\n\n工具仅恢复已知明文覆盖的字节区间并提供二进制下载，每条输入上限 `1 MiB`。",
    examples: [{ in: c2, param: `knownCipher=${c1}; known=known plaintext!; offset=0; 其余默认`, out: "UTF-8: flag{sm2_reuse!}", desc: "独立 gmssl 确定性测试，d=k=1 仅用于演示", run: {dir: "run", params: {knownCipher: c1, known: "known plaintext!", offset: 0}, match: "contains"} },
      { in: "d87dc23dee4a1dc8d1df41f6c9083a28b2eeecbfe284b39c35fb102e243e473c819dc0e98b33", param: "cipherFormat=c2; knownCipher=e974cf39fa4541dd928300e690552e02e1bfe8b4a3aaeac939b2767f24605605d79094ffad371c637fc4912f1fd06a1a8e2fccdf1ee9b4ab9f2ac0cdc199; known=Welcome to the Hefei High-Tech Zone Cybersecurity Competition.", out: "UTF-8: flag{b9573ad184b67abaf02dd24c61c9c16e}", desc: "用户提供真题题面；62B已知明文恢复38B目标。未给C3，不声称认证通过", run: {dir: "run", params: {cipherFormat: "c2", knownCipher: "e974cf39fa4541dd928300e690552e02e1bfe8b4a3aaeac939b2767f24605605d79094ffad371c637fc4912f1fd06a1a8e2fccdf1ee9b4ab9f2ac0cdc199", known: "Welcome to the Hefei High-Tech Zone Cybersecurity Competition."}, match: "contains"} }],
    formulas: [
      { tex: "C_1 = [k]G,\\quad C_2 = M \\oplus \\mathrm{KDF}(x_2 \\parallel y_2)", caption: "GB/T 32918.4 加密：临时点 C1 与密钥流异或得到的 C2（§7.2.1）" },
      { tex: "S = \\mathrm{KDF}(x_2 \\parallel y_2)", caption: "同一公钥、复用 k ⇒ 同一临时点 (x2,y2) ⇒ 同一密钥流 S" },
      { tex: "M_2 = C_{2,2} \\oplus C_{2,1} \\oplus M_1", caption: "复用 k 时两次异或抵消同一密钥流，用已知 M1 恢复目标 M2" },
    ],
    tips: ["不恢复私钥；不验证 C3。已知明文更短时只恢复前缀/指定片段，标 partial。", "仅支持 sm2p256v1 原始密文，不自动猜 DER/压缩点或接收方。来源：https://www.ietf.org/archive/id/draft-shen-sm2-ecdsa-02.txt §7.2.1（历史草案，非正式 RFC）。"],
    aka: ["SM2 已知明文攻击", "SM2 known plaintext", "SM2 KPA", "SM2 随机数复用", "SM2 encryption nonce reuse", "SM2 C1 重复", "SM2 密钥流复用", "SM2 C2 XOR", "国密已知明文恢复", "SM2 明文片段恢复", "SM2 repeated ephemeral key"],
  },
  sm2NonceRecover: {
    what: "SM2 签名的临时随机数 $k$ 泄露、复用、存在仿射关联或跨用户共用时，按签名方程代数恢复签名私钥 $d$。",
    principle: "GB/T 32918.2 签名满足 $s(1+d) \\equiv k - rd \\pmod n$（在模 $n$ 下以乘法逆元求解，不用普通除法）：\n\n- **泄露 $k$（`known`）**：$d = (k - s)(r + s)^{-1} \\bmod n$。\n- **同用户复用 $k$（`reuse`）**：两式相减消去 $k$，得 $d = (s_2 - s_1)(r_1 + s_1 - r_2 - s_2)^{-1} \\bmod n$。\n- **仿射关联（`related`）**：若 $k_2 = a k_1 + b$，则 $d = (s_2 - a s_1 - b)\\bigl(a(r_1 + s_1) - r_2 - s_2\\bigr)^{-1} \\bmod n$。\n- **跨用户共用 $k$（`cross`）**：凭已知一方私钥 $d_1$ 先还原 $k = \\bigl(s_1(1 + d_1) + r_1 d_1\\bigr) \\bmod n$，再反解另一方私钥 $d_2$。\n\n恢复后逐条校验 $r = (e + x([k]G)) \\bmod n$ 与签名方程，并支持传入 `publicKey` 交叉比对。",
    usage: "本算子采用免主输入框（`io: \"none\"`）设计，直接在参数面板按 `mode` 逐项填写 hex 整数（可带 `0x`）：\n\n- **`known`**：填 `r1`、`s1`、`e1` 与泄露的 `k`。\n- **`reuse`**：在两组签名中填 `r1`/`s1`/`e1` 与 `r2`/`s2`/`e2`。\n- **`related`**：除两组签名外另填线性系数 `a`、`b`（满足 $k_2 = a k_1 + b$）。\n- **`cross`**：填已知方私钥 `d1` 及双方签名（`e` 可留空改为自动结合消息计算）。\n\n摘要 $e$ 须为完整 $e = \\mathrm{SM3}(Z_A \\parallel M)$；程序化调用仍兼容旧版 JSON 输入。若模逆不存在或方程校验失败会明确拒绝。",
    examples: [{ in: "", param: "mode=known；r1/s1/e1 见下，k=1（主输入留空）", out: "d = 0000000000000000000000000000000000000000000000000000000000000001", desc: "gmssl 对 known plaintext! 的签名，默认 ID=1234567812345678，演示 k=1", run: {dir: "run", params: {mode: "known", r1: sig.r1, s1: sig.s1, e1: sig.e1, k: sig.k}, match: "contains"} }],
    formulas: [
      { tex: "s(1+d) \\equiv k - rd \\pmod n", caption: "SM2 签名方程（GB/T 32918.2，draft-shen §5.2.1）" },
      { tex: "d = (k - s)(r + s)^{-1} \\bmod n", caption: "已知 k：由签名方程移项并对 (r + s) 求模 n 乘法逆元解出私钥 d" },
      { tex: "d = (s_2 - s_1)(r_1 + s_1 - r_2 - s_2)^{-1} \\bmod n", caption: "两次签名复用 k：两式相减消去 k，再乘模 n 乘法逆元解出 d" },
      { tex: "d = (s_2 - a s_1 - b)\\bigl(a(r_1 + s_1) - r_2 - s_2\\bigr)^{-1} \\bmod n", caption: "关联随机数 k2 = a·k1 + b：代入消去 k1 后乘模 n 乘法逆元解出 d" },
      { tex: "r = (e + x([k]G)) \\bmod n", caption: "恢复后用给定 k 重算临时点，核对 r 与签名方程" },
    ],
    tips: ["SM2 同 k 不要求 r 相同，不套用 ECDSA 的重复 r 公式。默认 sm2p256v1，不接受 DER 签名；r/s 拆为 hex。", "仅验证所给 e 的方程，消息和 ZA 的绑定仍由输入者确认。来源：draft-shen-sm2-ecdsa-02 §5.2.1；公式直接移项推导。"],
    aka: ["SM2 签名随机数攻击", "SM2 nonce reuse", "SM2 k 泄露", "SM2 private key recovery", "SM2 重复签名随机数", "SM2 related nonce", "SM2 关联随机数", "SM2 affine nonce", "国密签名私钥恢复", "SM2 leaked k", "SM2 signing key extraction"],
  },
  sm2LeakedK: {
    what: "SM2 加密临时随机数 $k$ 泄露后，凭公开接收方公钥 $P$ 直接恢复明文并完整校验认证摘要 $C_3$。",
    principle: "无需接收方长期私钥，按以下三步直接解密并认证：\n\n1. 验证临时点 $[k]G \\stackrel{?}{=} C_1$，确保泄露的 $k$ 与密文匹配。\n2. 计算共享点 $(x_2, y_2) = [k]P$，派生密钥流 $S = \\mathrm{KDF}(x_2 \\parallel y_2)$ 并以 $M = C_2 \\oplus S$ 解出明文。\n3. 重新计算并核验 $\\mathrm{SM3}(x_2 \\parallel M \\parallel y_2) \\stackrel{?}{=} C_3$。\n\n与仅凭已知明文异或恢复不同，此路径可完整核验密文的认证摘要。",
    usage: "在输入框中填入完整 SM2 密文 hex，并在参数栏配置：\n\n- **`k`**：泄露的临时随机数 hex（敏感参数）。\n- **`publicKey`**：接收方公钥 hex（`04||x||y` 65 B 或 `x||y` 64 B）。\n- **`order`** / **`c1Encoding`**：密文顺序（默认 `c1c3c2`）与 `C1` 编码（默认 `04` 前缀）。\n\n校验通过后输出完整字节、`UTF-8` 文本（有效时）与二进制下载文件。",
    examples: [{ in: c2, param: `k=1; publicKey=${pub}; 其余默认`, out: "UTF-8: flag{sm2_reuse!}", desc: "d=k=1 的确定性演示密文，C1/C3 均核验", run: {dir: "run", params: {k: "1", publicKey: pub}, match: "contains"} }],
    formulas: [
      { tex: "C_1 \\stackrel{?}{=} [k]G", caption: "先用给定 k 核对临时点等于 C1，不符则 k 或密文有误" },
      { tex: "S = \\mathrm{KDF}\\big(x([k]P)\\,\\parallel\\,y([k]P)\\big),\\quad M = C_2 \\oplus S", caption: "用 [k]P 生成密钥流，异或 C2 得明文" },
      { tex: "C_3 \\stackrel{?}{=} \\mathrm{SM3}(x_2 \\parallel M \\parallel y_2)", caption: "核对 SM3 摘要，验证完整密文的认证" },
    ],
    tips: ["加密 k 不是接收方私钥；不因此恢复接收方长期私钥。", "错误 k、公钥、C3 与越界点均报错。来源：draft-shen-sm2-ecdsa-02 §7.2.1/7.3.1。"],
    aka: ["SM2 加密随机数泄露", "SM2 leaked encryption nonce", "SM2 known k decryption", "SM2 临时密钥泄露", "SM2 k 泄露解密", "SM2 ephemeral scalar leak", "SM2 公钥加 k 解密", "SM2 C3 校验解密", "国密随机数泄露解密", "SM2 encryption k compromise"],
  },
  sm3LengthExtension: {
    "what": "SM3 的 Merkle–Damgård 长度扩展：从完整摘要继续压缩，构造追加数据后的摘要。",
    "principle": "SM3 的完整 256 位摘要给出处理完原消息及其填充后的 8 个 32 位链接状态字。设原消息为 $M$，原填充为 $g$，追加数据为 $A$。已知 $h=\\mathrm{SM3}(M)$ 与原始总字节数，就能从 $h$ 继续压缩 $A$ 和新的末尾填充，得到 $\\mathrm{SM3}(M\\parallel g\\parallel A)$。原填充 $g$ 已包含在 $h$ 对应的历史状态中，不能再次送入继续压缩的块序列。",
    "usage": "主输入填写追加数据。`digest` 填原始 64 个 hex 字符的完整摘要；`originalLength` 是包含秘密前缀的原始总字节数，以十进制文本填写，默认 `0`。追加数据可选 UTF-8 或 hex，默认 UTF-8，上限 1 MiB。输出新摘要，以及原填充与追加数据组成的 `suffix` 文件；把该文件原样附到已知公开消息之后。长度按整数精确计算，新末尾填充的长度字段还要计入旧填充。",
    "examples": [
      {
        "in": "d",
        "param": "digest=66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0; originalLength=3",
        "out": "newHash: 631665d64651d487cb4a1efd330705bf5151b3e0db48691b62681d0758784e0f",
        "desc": "原消息 abc；OpenSSL SM3 独立核对",
        "run": {
          "dir": "run",
          "params": {
            "digest": "66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0",
            "originalLength": "3"
          },
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "h=\\mathrm{SM3}(M),\\quad g=\\mathrm{pad}(|M|)",
        "caption": "h 是处理完 M 与原填充 g 后的链接状态；长度以字节计。"
      },
      {
        "tex": "\\mathrm{pad}(L)=\\mathtt{80}\\parallel\\mathtt{00}^{k}\\parallel\\operatorname{BE64}(8L),\\quad k=(55-L)\\bmod 64",
        "caption": "字节对齐输入的填充；k 取 0 至 63，长度字段保存原长度的比特数。"
      },
      {
        "tex": "g^{\\prime}=\\mathrm{pad}(|M|+|g|+|A|)",
        "caption": "追加后新末尾填充使用 M、旧填充和追加数据的总长度。"
      },
      {
        "tex": "h^{\\prime}=\\mathrm{CF}^{*}(h,A\\parallel g^{\\prime})=\\mathrm{SM3}(M\\parallel g\\parallel A)",
        "caption": "CF* 表示逐个 512 位块继续迭代；从 h 出发不再重复处理 g。"
      }
    ],
    "tips": [
      "此构造针对错误的 `SM3(secret || message)` 前缀 MAC，不适用于 HMAC-SM3，也不是碰撞或原像恢复。",
      "原始总长度必须猜对。依据：SM3 历史公开草案 draft-sca-cfrg-sm3-02 §5.2、§5.3；该草案不是正式 RFC。"
    ],
    "aka": [
      "SM3 长度扩展",
      "SM3 length extension",
      "SM3 prefix MAC",
      "SM3 前缀 MAC 伪造",
      "SM3 glue padding",
      "SM3 状态续算",
      "国密哈希长度扩展",
      "SM3 hash continuation",
      "SM3 secret-prefix attack",
      "SM3 padding append"
    ]
  },

  sm4CtrReuse: {
    what: "SM4-CTR / SM4-OFB 在同一密钥 $k$、同一初始 `IV`/计数器与相同流位置复用密钥流时，凭一侧已知明文恢复另一侧对应明文。",
    principle: "CTR 与 OFB 均以分组密码生成与明文等长的密钥流 $S$ 并执行逐字节异或 $C = P \\oplus S$：\n\n1. 已知明密文对 $(P_1, C_1)$ 直接揭示对应位置的密钥流 $S = C_1 \\oplus P_1$。\n2. 将 $S$ 与目标密文 $C_2$ 异或即得 $P_2 = C_2 \\oplus S = C_2 \\oplus C_1 \\oplus P_1$。\n\n该过程不需要 SM4 密钥，但「同密钥、同初始计数器/IV 与流起点对齐」的前提必须由外部条件确认。",
    usage: "在平级双密文槽中输入不含 `IV`/认证标签的裸密文 hex：\n\n- **`ct1`（目标密文槽）**：待恢复明文对应的目标密文 raw hex。\n- **`ct2`（已知密文槽）**：与已知明文对应的密文 raw hex（兼容旧参数 `cipher1`）。\n- **`known`** / **`offset`**：填入已知明文片段 hex 及其起始字节偏移（默认 `0`）。\n\n输出覆盖字节、`partial` 标记与二进制下载，单条输入上限 `1 MiB`。",
    examples: [{ in: "01000302", param: "cipher1=00010203; known=61626364; offset=0", out: "Hex: 60636265", desc: "相同密钥流条件下的 XOR 构造示例", run: {dir: "run", params: {cipher1: "00010203", known: "61626364", offset: 0}, match: "contains"} }],
    formulas: [
      { tex: "C = P \\oplus S", caption: "流模式：密文等于明文异或密钥流 S（NIST SP 800-38A）" },
      { tex: "S = C_1 \\oplus P_1", caption: "一侧已知明密文即可还原复用位置的密钥流" },
      { tex: "P_2 = C_2 \\oplus S = C_2 \\oplus C_1 \\oplus P_1", caption: "同 key/IV/流位置复用时恢复目标明文" },
    ],
    tips: ["不用于 CBC/ECB，不验证认证码，不恢复 SM4 key。", "不同初始计数器/IV 或偏移错位时结果无效。来源：NIST SP 800-38A CTR/OFB 方程。"],
    aka: ["SM4 CTR 重用", "SM4 OFB 重用", "SM4 nonce reuse", "SM4 keystream reuse", "SM4 已知明文攻击", "SM4 counter reuse", "SM4 IV 重复", "SM4 密钥流恢复", "国密流模式复用", "SM4 two-time pad"],
  },
  zucNonceReuse: {
    what: "ZUC（祖冲之）流密码重用同一 `key + IV` 与流起点的两条密文时，利用一侧已知明文恢复另一侧对应片段。",
    principle: "ZUC（GB/T 33133.1）按密钥与初始向量生成 32 位密钥流字 $Z_i = \\mathrm{ZUC}(k, \\mathrm{IV})_i$ 并与明文逐比特异或。一旦两组通信复用同一 `(k, IV)`，密钥流完全重合，满足 $P_2 = C_2 \\oplus C_1 \\oplus P_1$。此攻击属于密钥流复用误用分析，不会恢复 ZUC 密钥或逆向 LFSR 内部状态。",
    usage: "在平级双密文槽中输入不含 MAC 的裸密文 hex（须对齐相同流起点）：\n\n- **`ct1`（目标密文槽）**：待恢复明文对应的目标密文 raw hex。\n- **`ct2`（已知密文槽）**：与已知明文对应的密文 raw hex（兼容旧参数 `cipher1`）。\n- **`known`** / **`offset`**：填入已知明文片段 hex 及起始字节偏移（默认 `0`）。\n\n仅恢复已知明文覆盖的字节区间并提供二进制下载。",
    examples: [{ in: "01000302", param: "cipher1=00010203; known=61626364", out: "Hex: 60636265", desc: "密钥流复用的 XOR 构造示例", run: {dir: "run", params: {cipher1: "00010203", known: "61626364"}, match: "contains"} }],
    formulas: [
      { tex: "Z_i = \\mathrm{ZUC}(k, IV)_i", caption: "ZUC 按 key+IV 生成密钥流字（GB/T 33133.1）" },
      { tex: "P_2 = C_2 \\oplus C_1 \\oplus P_1", caption: "同 key 同 IV 复用密钥流时，用已知明文恢复另一侧" },
    ],
    tips: ["同 key 不同 IV 不满足前提。EEA3 的 COUNT/BEARER/DIRECTION 参与 IV 构造，必须一致。", "来源：GB/T 33133.1 ZUC 密钥流构造；不是 ZUC 本体破解。"],
    aka: ["ZUC nonce reuse", "ZUC IV 重用", "祖冲之密钥流复用", "ZUC known plaintext", "ZUC 已知明文攻击", "ZUC two-time pad", "ZUC keystream recovery", "ZUC 同密钥同 IV", "祖冲之明文恢复", "ZUC ciphertext XOR"],
  },
  sm4CbcBitflip: {
    "what": "SM4-CBC 未认证密文的位翻转构造：修改 IV 或前一密文块，定点替换一段已知明文。",
    "principle": "CBC 解密满足 $P_i=D_k(C_i)\\oplus C_{i-1}$，约定 $C_0=IV$。要将目标片段从已知明文改为等长目标明文，在前一块对应位置异或两段明文的差。修改 IV 仅影响首明文块；修改密文块 $C_{i-1}$，除了按预期改变 $P_i$，还会使 $P_{i-1}$ 不可控地改变，因为解密函数收到的是修改后的 $C_{i-1}^{\\prime}$。",
    "usage": "主输入是 `IV || ciphertext` 的 hex：16 字节 IV 后必须跟完整的密文分组。`known` 和 `desired` 分别填写非空、等长的已知片段与目标片段 hex；`offset` 是从明文开头计数的字节偏移，默认 `0`。替换片段不能跨越 16 字节分组边界。输出改写后的 IV 与密文，以及可能受损的前一明文块索引（从 `0` 起）。",
    "examples": [
      {
        "in": "00000000000000000000000000000000681edf34d206965e86b3e94f536e4246",
        "param": "known=01; desired=00; offset=0",
        "out": "IV||ciphertext: 01000000000000000000000000000000681edf34d206965e86b3e94f536e4246",
        "desc": "官方 SM4 块向量，IV=0；首字节 00→01（IV 首字节变 01，其余不变）",
        "run": {
          "dir": "run",
          "params": {
            "known": "01",
            "desired": "00",
            "offset": 0
          },
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "P_i=D_k(C_i)\\oplus C_{i-1},\\quad C_0=IV",
        "caption": "CBC 解密方程，依据 NIST SP 800-38A §6.2。"
      },
      {
        "tex": "C_{i-1}^{\\prime}=C_{i-1}\\oplus P_i\\oplus P_i^{\\prime}",
        "caption": "目标片段外的差值为零；修改前一块使目标片段得到期望变化。"
      },
      {
        "tex": "P_{i-1}^{\\prime}=D_k(C_{i-1}^{\\prime})\\oplus C_{i-2},\\quad i\\ge 2",
        "caption": "被改的是解密函数的输入 C′，而不是更前面的异或项；该块的变化不可控。"
      }
    ],
    "tips": [
      "只描述未认证 CBC 的可塑性；不能绕过正确的 MAC 或 AEAD 验证，也不保证修改后业务格式或填充有效。",
      "修改 IV 不存在前一明文块的损坏；修改实际密文块时必须考虑前一块损坏。依据：NIST SP 800-38A §6.2 与附录 D。"
    ],
    "aka": [
      "SM4 CBC bit flipping",
      "SM4 CBC 位翻转",
      "SM4 IV 篡改",
      "SM4 CBC malleability",
      "国密 CBC 篡改",
      "SM4 明文定点替换",
      "SM4 CBC forgery",
      "SM4 前置块异或",
      "SM4 CBC 未认证攻击",
      "SM4 known plaintext modification"
    ]
  },

  sm4EcbCodebook: {
    what: "同一 SM4-ECB 密钥下，将已知完整 16 字节明密文块构建码本字典，反查并恢复目标密文中的已知分组。",
    principle: "ECB 模式对每个 16 字节分组独立执行确定性加密 $C_i = E_k(P_i)$，不含随机化 IV 或链接状态。因此同一密钥下相同的明文分组必然产生相同的密文分组；建立已知映射表 $\\mathrm{codebook}[C] = P$ 后即可反查 $P_i = \\mathrm{codebook}^{-1}(C_i)$。未命中分组标为 `UNKNOWN`，若输入存在相互冲突的明密文对则明确拒绝。",
    usage: "在输入框中填入非空、按 16 字节对齐（32 个 hex 字符的整数倍）的目标密文 hex，并在 `pairs` 参数中逐行填入已知明密文对（最多 `4096` 行）：\n\n```text\nplaintextHex|ciphertextHex\n0123456789abcdeffedcba9876543210|681edf34d206965e86b3e94f536e4246\n```\n\n输出逐块明文 hex 或 `UNKNOWN`；仅当全部块均命中时才提供保留原始填充的二进制下载。",
    examples: [{ in: "681edf34d206965e86b3e94f536e4246", param: "pairs=0123456789abcdeffedcba9876543210|681edf34d206965e86b3e94f536e4246", out: "0: 0123456789abcdeffedcba9876543210", desc: "GB/T 32907 官方块向量", run: {dir: "run", params: {pairs: "0123456789abcdeffedcba9876543210|681edf34d206965e86b3e94f536e4246"}, match: "contains"} }],
    formulas: [
      { tex: "C_i = E_k(P_i)", caption: "ECB 每 16B 块独立加密，同 key 下相同明文块必得相同密文块" },
      { tex: "P_i = \\mathrm{codebook}^{-1}(C_i)", caption: "已知明密文对建成码本后反查目标密文块" },
    ],
    tips: ["非同 key、错块边界、CBC/CTR 都不能用。不能凭短明文推断整块。", "不包含在线 chosen-plaintext oracle，不恢复密钥。来源：NIST SP 800-38A ECB。"],
    aka: ["SM4 ECB 码本攻击", "SM4 ECB codebook", "SM4 已知分组恢复", "SM4 block dictionary", "SM4 ECB 已知明文", "SM4 重复块识别", "国密码本攻击", "SM4 plaintext block lookup", "SM4 deterministic block leak", "SM4 ECB pattern leak"],
  },
  sm4GcmForgery: {
    what: "SM4-GCM 在同一 `key + nonce` 重用时（Forbidden Attack），在 $\\mathrm{GF}(2^{128})$ 上恢复 GHASH 子密钥 $H$ 与掩码并伪造合法认证标签。",
    principle: "GCM 认证标签满足 $T = E_k(J_0) \\oplus \\mathrm{GHASH}_H(A, C)$，该代数结构与底层分组密码是 AES 还是 SM4 无关：\n\n1. 取两条同 `(key, nonce)` 样本异或消去相同掩码 $E_k(J_0)$，得 $T_1 \\oplus T_2 = \\mathrm{GHASH}_H(A_1, C_1) \\oplus \\mathrm{GHASH}_H(A_2, C_2)$。\n2. 将该式改写为 $\\mathrm{GF}(2^{128})$ 上关于 $H$ 的一元多项式方程并求根，得到所有候选 $H$。\n3. 用全部样本交叉筛选候选并还原掩码 $E_k(J_0)$；若存在多个候选会分别列出，绝不冒称唯一。",
    usage: "在输入框或 `samples` 参数中逐行提供同一 `key + nonce` 下的样本（至少 `2` 条、推荐 `3` 条以消除多根；最多 `32` 条 / `64 KiB`，单条多项式最高 `256` 次，仅支持完整 `16 B` tag）：\n\n```text\naadHex|ctHex|tagHex\n|bd59335a26cd7f44a26b6722d27f00c6|41a5e0e86fc0211a93147052abb92ffa\n```\n\n其中 `aadHex` 可留空；填入目标 `newAad`（可选）与 `newCt` hex 后，工具将按筛选后的每个候选 $H$ 输出对应伪造标签。",
    examples: [{ in: samples, param: "newCt=db35523d5dab1036c50e037da11234e7ee; newAad=空; samples=空", out: "伪造 tag（候选 H1）= 5ba2ff5ecca5a2b463e2914d481b4cda", desc: "OpenSSL SM4-GCM 同 key/nonce 独立生成与验签", run: {dir: "run", params: {samples: "|bd59335a26cd7f44a26b6722d27f00c6|41a5e0e86fc0211a93147052abb92ffa\n|bc58325b27cc7e45a36a6623d37e01c7|60981ad27d555fe21e877262a1bd2a44\n|bf5b315824cf7d46a0696520d07d02c4|03de149c4aeadceb88327432bfb12486", newCt: "db35523d5dab1036c50e037da11234e7ee"}, match: "contains"} }],
    formulas: [
      { tex: "T = E_k(J_0) \\oplus \\mathrm{GHASH}_H(A,C)", caption: "GCM 认证 tag 由掩码 E_k(J0) 与 GHASH 异或得到，与块密码种类无关" },
      { tex: "T_1 \\oplus T_2 = \\mathrm{GHASH}_H(A_1,C_1) \\oplus \\mathrm{GHASH}_H(A_2,C_2)", caption: "同 key+nonce 时掩码相同，两 tag 相减消去 E_k(J0)" },
      { tex: "H = \\mathrm{root}_{\\mathrm{GF}(2^{128})}(\\, \\Delta T \\oplus \\Delta\\mathrm{GHASH}(H)\\, )", caption: "在 GF(2^128) 上解出 GHASH 子密钥 H，再用全部样本筛选候选" },
    ],
    tips: ["换 key 或 nonce 即失效；恢复的是 GHASH H，不是 SM4 key。未知/截断 tag 不支持。", "来源：RFC 8998 §3.5.1、SP 800-38D、Joux 2006 forbidden attack。"],
    aka: ["SM4 GCM nonce reuse", "SM4 GCM forbidden attack", "SM4 GCM 认证伪造", "SM4 GHASH 子密钥恢复", "SM4 GCM tag forgery", "国密 GCM 重用攻击", "SM4 authentication mask", "SM4 Joux attack", "SM4 GCM H recovery", "SM4 GCM 随机数复用"],
  },
};
