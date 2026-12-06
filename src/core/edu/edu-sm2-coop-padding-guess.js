/*
 * edu-sm2-coop-padding-guess.js — hashGuess / dataPadding / sm2ZeCalc / sm2CoopSign 科普卡分片。
 * 契约：纯数据导出对象、无 import、无副作用；aka >= 12；所有示例附可执行 run 规格。
 */
export default {
  hashGuess: {
    what: "已知明文与未知目标摘要时，一次性并发计算 23 种常用密码学哈希与校验和并高亮命中算法，省去逐个试跑。",
    principle: "密码学散列函数具有单向性，拿到摘要值本身无法直接逆推出原文；但若手里同时掌握嫌疑明文 $M$ 与未知算法产出的摘要 $H$，只需对 $M$ 计算各标准算法 $h_i(M)$ 并对比摘要字节序列即可精确识别算法。\n\n长度能缩小范围，但不能唯一确定算法：例如 `SM3`、`SHA-256`、`SHA3-256`、`Keccak-256`、`SHA-512/256`、`BLAKE2s-256` 与 `BLAKE3` 均输出 256 位（32 字节），唯有结合域规则与压缩函数对照才能区分。本工具统一支持大小写无关 Hex 与 Base64 自动解码比对。",
    formulas: [
      { tex: "H_{\\text{target}} \\stackrel{?}{=} h_i(M), \\quad h_i \\in \\{\\text{MD5}, \\text{SM3}, \\text{SHA-1/2/3}, \\text{Keccak}, \\text{RIPEMD}, \\text{BLAKE2/3}, \\text{CRC32}, \\dots\\}", caption: "已知明文摘要比对判定" },
    ],
    usage: "主输入框填已知明文（或直接导入原始文件 `rawBytes`），在「明文编码」选 `utf8`/`hex`/`base64`；参数 `targetHash` 粘贴待识别的目标摘要（支持大小写 Hex、0x 前缀、空格冒号分隔或 Base64，选 `auto` 自动识别）。命中算法会以 `[MATCH]` 置顶高亮，同时附上完整 23 种算法对照表（也可选 JSON 输出）。",
    examples: [
      {
        in: "hello",
        param: "targetHash=2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824, targetEnc=auto",
        out: "★ MATCH  SHA-256 (256 bit / 32 B · FIPS 180-4) [匹配编码: hex]",
        desc: "同长度 256 位摘要中精准命中 SHA-256",
        run: {
          dir: "run",
          params: {
            targetHash: "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
            msgEnc: "utf8",
            targetEnc: "auto",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
      {
        in: "abc",
        param: "targetHash=Zsfw9GLu7dnR8tRr3BDk4kFnxIdc8veiKX2gK49LqOA=, targetEnc=base64",
        out: "★ MATCH  SM3 [国密] (256 bit / 32 B · GB/T 32905-2016) [匹配编码: base64]",
        desc: "Base64 编码目标摘要命中 256 位国密 SM3",
        run: {
          dir: "run",
          params: {
            targetHash: "Zsfw9GLu7dnR8tRr3BDk4kFnxIdc8veiKX2gK49LqOA=",
            msgEnc: "utf8",
            targetEnc: "base64",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "CTF 中若明明算法常见却「一个都对不上」，优先排查末尾是否多了换行符（`\\n` 或 `\\r\\n`）、前导空格，或目标实际是带密钥的 `HMAC` / 加盐密码哈希。",
      "以太坊与 Solidity 使用 `Keccak-256`（填充字节 `0x01`），与 NIST `FIPS 202` 标准的 `SHA3-256`（填充字节 `0x06`）摘要完全不同。",
      "若手里还没有目标摘要、只想知道一段未知二进制字节可能是什么算法产出的定长值，可用「快速换算 → 编码与长度识别」按字节长度反查。",
    ],
    aka: [
      "哈希算法识别", "已知明文猜哈希", "Hash Guesser", "Hash Identifier", "哈希类型猜测",
      "摘要算法识别", "已知明文比对摘要", "SM3 SHA-256 SHA3 BLAKE3 辨识", "MD5 SHA1 CRC32 识别",
      "未知哈希猜解", "Known-Plaintext Hash Identification", "Hash Matcher", "哈希对比器",
    ],
  },
  dataPadding: {
    what: "按标准分组长度独立对任意字节执行填充（encode）或严格校验并剥离填充（decode），支持 PKCS#7、ISO/IEC 7816-4、ISO 10126、ANSI X9.23 与 Zero 五种方案。",
    principle: "AES、SM4、DES 等分组密码只能处理固定块大小 $B$（如 AES/SM4 为 $16$ 字节，DES 为 $8$ 字节）的整数倍输入，必须先把长度 $|M|$ 补齐到 $B$ 的整数倍。设填充长度 $p = B - (|M| \\bmod B) \\in [1, B]$：除了 Zero 填充在对齐时不追加整块外，其余 4 种方案在 $|M|$ 恰好为 $B$ 的倍数时都必须追加整整一块 $B$ 字节填充以消除歧义。\n\n常见方案差异：\n- `PKCS#7`（RFC 5652）：补 $p$ 个字节，每个字节均为 $p$。\n- `ISO/IEC 7816-4`：首填充字节为 `0x80`，其余补 `0x00`。\n- `ISO 10126`：前 $p-1$ 字节取密码学随机字节，末字节写入 $p$。\n- `ANSI X9.23`：前 $p-1$ 字节为 `0x00`，末字节写入 $p$。\n- `Zero`：末尾补 `0x00` 至 $B$ 倍数，原文末尾若原本含 `0x00` 则去填充时无法无损区分。",
    formulas: [
      { tex: "p = B - (|M| \\bmod B) \\in \\{1, 2, \\dots, B\\}, \\quad B \\in [2, 255]", caption: "标准可逆填充长度计算" },
      { tex: "\\text{PKCS\\#7}: \\; \\underbrace{p \\parallel p \\parallel \\cdots \\parallel p}_{p \\text{ bytes}}, \\qquad \\text{ISO/IEC 7816-4}: \\; \\mathtt{0x80} \\parallel \\underbrace{\\mathtt{0x00} \\cdots \\mathtt{0x00}}_{p-1}", caption: "两种最常见的可验证字节填充布局" },
    ],
    usage: "方向选择「编码」= 填充（输入走 `inEnc`，输出走 `outEnc`）；「解码」= 严格去填充（输入走 `outEnc`，还原结果按 `inEnc` 输出）。`blockSize` 支持 $2 \\sim 255$ 任意整数，默认 `16`（AES/SM4 分组大小）。若解开时字节篡改或非整数倍长度，严格校验模式会直接报错拒绝（不静默截断）。",
    examples: [
      {
        in: "hello",
        param: "编码(填充), scheme=pkcs7, blockSize=16, inEnc=utf8, outEnc=hex",
        out: "68656c6c6f0b0b0b0b0b0b0b0b0b0b0b",
        desc: "5 字节 UTF-8 明文按 16 字节块做 PKCS#7 填充，末尾补 11 个 0x0b",
        run: {
          dir: "encode",
          params: { scheme: "pkcs7", blockSize: 16, inEnc: "utf8", outEnc: "hex" },
          match: "exact",
        },
      },
      {
        in: "68656c6c6f0b0b0b0b0b0b0b0b0b0b0b",
        param: "解码(去填充), scheme=pkcs7, blockSize=16, inEnc=utf8, outEnc=hex",
        out: "hello",
        desc: "严格校验全部 11 个填充字节均为 0x0b 后恢复原文",
        run: {
          dir: "decode",
          params: { scheme: "pkcs7", blockSize: 16, inEnc: "utf8", outEnc: "hex" },
          match: "exact",
        },
      },
      {
        in: "abc",
        param: "编码(填充), scheme=iso7816_4, blockSize=8, inEnc=utf8, outEnc=hex",
        out: "6162638000000000",
        desc: "8 字节分组执行 ISO/IEC 7816-4：首补 0x80，后补 4 个 0x00",
        run: {
          dir: "encode",
          params: { scheme: "iso7816_4", blockSize: 8, inEnc: "utf8", outEnc: "hex" },
          match: "exact",
        },
      },
    ],
    tips: [
      "`PKCS#5` 专指 $8$ 字节分组，本质与 $B=8$ 时的 `PKCS#7` 完全一致；现代 `AES`/`SM4` 使用 $B=16$，规范名称为 `PKCS#7`。",
      "Padding Oracle 攻击之所以能逐字节破解 CBC 密文，正是利用了服务端在 `PKCS#7` 去填充校验失败时暴露的差异化错误。",
      "用 `AES-NoPadding` / `SM4-NOPAD` 手工分步调试加解密时，可先用本工具独立核对填充前后的精确字节序列。",
    ],
    aka: [
      "数据填充", "分组填充", "Data Padding", "PKCS7 填充", "PKCS#7 Padding",
      "PKCS#5", "ISO 7816-4", "ISO/IEC 7816-4", "ISO 10126", "ANSI X9.23",
      "Zero Padding", "去填充 Unpad", "块密码填充", "RFC 5652 Padding",
    ],
  },
  sm2ZeCalc: {
    what: "依据国密标准 GB/T 32918.2-2016，将签名者身份 ID_A、曲线参数与公钥绑定计算预处理杂凑值 Z_A 与最终待签名摘要 e = SM3(Z_A || M)。",
    principle: "与 ECDSA 直接对消息做哈希 $e = H(M)$ 不同，国密 SM2 要求在签名前把曲线域参数 $(a, b, x_G, y_G)$、签名者公钥 $(x_A, y_A)$ 与身份标识 $ID_A$ 一起杂凑进预处理摘要 $Z_A$，再算 $e = \\mathrm{SM3}(Z_A \\parallel M)$。其中 $\\mathrm{ENTL}_A$ 是 $ID_A$ 比特长度的 16 位大端编码（因此字节对齐接口最多接受 $8191$ 字节）。\n\n这使同一个私钥在更换身份标识、使用不同密钥派生渠道时摘要域相互隔离，能防御跨用户替代标识替换风险。",
    formulas: [
      { tex: "Z_A = \\mathrm{SM3}(\\mathrm{ENTL}_A \\parallel ID_A \\parallel a \\parallel b \\parallel x_G \\parallel y_G \\parallel x_A \\parallel y_A)", caption: "GB/T 32918.2-2016 §5.5 用户杂凑值 Z_A" },
      { tex: "e = \\mathrm{SM3}(Z_A \\parallel M)", caption: "用于 SM2 签名与验签的 256 位消息摘要 e" },
    ],
    usage: "参数 `pubkey` 填入 SM2 公钥或证书：统一支持 `04||x||y` 非压缩点、压缩点 `02/03||x`、裸 64B `x||y`、Base64、SPKI PEM 与 X.509 证书 PEM/DER。`userId` 默认官方测试标识 `1234567812345678`（也可切换 Hex），主输入框填待签消息 `M`（默认 UTF-8）。输出精确给出 `Z_A` 与 `e` 的 Hex / Base64 及公钥规格化坐标。",
    examples: [
      {
        in: "message digest",
        param: "pubkey=GB/T 32918.5 附录 A.2 公钥 (04||x||y), userId=1234567812345678",
        out: "Z_A (Hex)      : b2e14c5c79c6df5b85f4fe7ed8db7a262b9da7e07ccb0ea9f4747b8ccda8a4f3\nZ_A (Base64)   : suFMXHnG31uF9P5+2Nt6Jiudp+B8yw6p9HR7jM2opPM=\ne = SM3(ZA||M) : f0b43e94ba45accaace692ed534382eb17e6ab5a19ce7b31f4486fdfc0d28640",
        desc: "GB/T 32918.5-2017 附录 A.2 官方向量逐字节复现",
        run: {
          dir: "run",
          params: {
            pubkey: "0409F9DF311E5421A150DD7D161E4BC5C672179FAD1833FC076BB08FF356F35020CCEA490CE26775A52DC6EA718CC1AA600AED05FBF35E084A6632F6072DA9AD13",
            userId: "1234567812345678",
            userIdEnc: "utf8",
            msgEnc: "utf8",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "对接 OpenSSL 或第三方网关出现 SM2 验签失败时，90% 以上原因出自双方对 `ID_A`（是否带默认 `1234567812345678` 或自定义 distid）、`Z_A` 或裸摘要 vs `SM3(Z_A||M)` 理解不一致；先用本工具对齐 `Z_A` 与 `e`。",
      "注意 `ID_A` 按 UTF-8 编码，若设为空字符串 `\"\"`，`ENTL_A = 0x0000` 依然参与 `Z_A` 计算，不能直接省略 $Z_A$ 段。",
      "若手里有 ASN.1/X.509 证书 PEM 或 `.der` 字节流，可直接把证书塞进 `pubkey` 参数，内部会自动校验 `sm2p256v1` OID (`1.2.156.10197.1.301`) 并提取坐标。",
    ],
    aka: [
      "SM2 ZA 计算", "SM2 e 值计算", "SM2 预处理摘要", "SM2 Z_A", "SM2 Digest e",
      "GB/T 32918.2 ZA", "GB/T 32918.5 附录 A.2", "SM2 distid 摘要", "国密 ZA",
      "SM2 身份杂凑", "SM2 Certificate Public Key ZA", "sm2ZeCalc",
    ],
  },
  sm2CoopSign: {
    what: "在客户端与服务端之间执行标准 SM2 两方协同签名协议：双方分持私钥份额 d1 / d2 与临时标量，在不拼出完整私钥的前提下协作生成标准 SM2 签名 (r, s) 并自动经真实 sm2Verify 验签。",
    principle: "两方协同门限签名把单个私钥 $d$ 拆为两片代数份额 $d_1, d_2 \\in [1, n-1]$。以默认协议约定 `inv_sign`（$1+d \\equiv d_1 d_2 \\pmod n$，即 $d = (d_1 d_2 - 1) \\bmod n$）为例，双方先公布公钥份额 $P_1=[d_1]G, P_2=[d_2]G$ 并合成联合公钥 $P = [d_1]P_2 - G = [d]G$；签名轮交互生成 $Q_1=[k_1]G, Q_2=[k_2]G, Q=[k_3]Q_1+Q_2$（等价总随机数 $k = (k_1 k_3 + k_2) \\bmod n$），由 $r=(e+x_Q)\\bmod n$ 后，服务端给出局部响应 $s_2 = d_2^{-1}k_3 \\bmod n$、$s_3 = d_2^{-1}(r+k_2)\\bmod n$，客户端解出 $s = \\bigl(d_1^{-1}(k_1 s_2 + s_3) - r\\bigr) \\bmod n$。\n\n若在协议实现中误把服务端盲化因子取为 $k_3 = k_2$，则由 $s_3 - s_2 \\equiv d_2^{-1} r \\pmod n$ 可直接代数还原服务端私钥份额 $d_2 = r(s_3 - s_2)^{-1} \\bmod n$；本工具既支持全自动真随机演练（缺失标量经 `randSource.randomBytes` 生成），也允许手工注入固定 $k_3=k_2$ 验证漏洞与告警。",
    formulas: [
      { tex: "P = [d_1 d_2]G - G = [d]G, \\quad d \\equiv d_1 d_2 - 1 \\pmod n", caption: "默认协同公钥合成（inv_sign 约定；另有公钥取逆模式 inv_key）" },
      { tex: "s_2 \\equiv d_2^{-1} k_3, \\quad s_3 \\equiv d_2^{-1}(r + k_2), \\quad s \\equiv d_1^{-1}(k_1 s_2 + s_3) - r \\pmod n", caption: "服务端局部响应与客户端最终合并签名（等价标准 SM2 验证 s(1+d) ≡ k - rd (mod n)）" },
    ],
    usage: "输入待签名消息（选 `msgEnc`），选协议约定 `inv_sign`（默认，对应 $1+d \\equiv d_1 d_2 \\pmod n$）或 `inv_key`（$1+d \\equiv (d_1 d_2)^{-1} \\pmod n$）。份额与随机数 `d1`、`d2`、`k1`、`k2`、`k3` 全部留空时由统一随机源 `randSource.randomBytes` 自动生成，也可填一部分或全部固定 16 进制标量；若传入 `k3 == k2` 将自动触发安全告警。每次输出前均强制用真实 `sm2Verify` 对联合公钥 `P` 验签确认。敏感标量仅驻留当次内存，不随草稿自动落盘。",
    examples: [
      {
        in: "hello sm2 coop",
        param: "protocolMode=inv_sign + 固定演示标量 d1/d2/k1/k2/k3",
        out: "r                : 91a455bebea865efa765c7922ac3ed4eeb106f5da6a28112dcfe7130e2a8681a\ns                : 6a261977b8dd34a8bf4cf2b196971f4f6148ac69b69399fe83e2424e18a061ff",
        desc: "两方协同算出有效 SM2 签名 (r,s) 并通过真实 sm2Verify 验签",
        run: {
          dir: "run",
          params: {
            protocolMode: "inv_sign",
            d1: "128b2fa8bd433c6c068c8d803dff79792a519a55171b1b650c23661d15897263",
            d2: "3945208f7b2144b13f36e38ac6d39f95889393692860b51a42fb81ef4df7c5b8",
            k1: "59276e27d506861a16680f3ad9c02dccef3cc1fa3cbae4ce6d54b80deac1bc21",
            k2: "6cb28d99385c175c94f94e934817663fc176d925dd72b727260dbaae1fb2f96f",
            k3: "7b3e9d9e0f235f8a22bc48a6b5f861d8388d82a9a7d6f5c4b3a2918071625344",
            userId: "1234567812345678",
            userIdEnc: "utf8",
            msgEnc: "utf8",
            outputFormat: "report",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "两种协同约定数学上完全等价：一种把逆运算留在签名阶段 (`s2=d2⁻¹·k3`)，另一种把逆运算放在密钥生成阶段 (`P1=[d1⁻¹]G`)——切勿混用两套表达式，否则无法验签通过。",
      "若固定设 `k3` 等于 `k2`，可将报告里的 `(P, r, s2, s3)` 交给本工具箱的「ECC/SM2 弱点审计」做协同泄露还原 `d2` 对拍。",
      "若 $d_1 d_2 \\equiv 1 \\pmod n$ 会导致等效私钥 $d=0$ 退化无效，工具会明确抛错拒绝。",
    ],
    aka: [
      "SM2 协同签名", "SM2 两方签名", "SM2 门限签名", "Two-Party SM2 Signing",
      "SM2 Collaborative Signature", "d1 d2 s2 s3 k1 k2 k3", "协同签发 SM2",
      "无中心单点私钥 SM2", "国密两方协同", "SM2 Split-Key Signing",
      "SM2 Co-Signing", "sm2CoopSign",
    ],
  },
};
