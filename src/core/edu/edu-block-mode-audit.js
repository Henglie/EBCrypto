// 科普内容分片：分组密码模式证伪审计与攻击原语（blockModeAudit / cbcMacForge / keystreamReuse）。纯数据，无 import 无副作用。
const auditEcbRep = "025eb4a43cdfaa4713810ac5a8fd7822025eb4a43cdfaa4713810ac5a8fd7822a82679f39b30ef738000b5421e005672";
const cbcMacSm4A = "user=alice&role=guest";
const cbcMacSm4MacA = "5c461933342abaa1fedc05f81080a8ea";
const cbcMacSm4B = "admin=true&transfer=999999";
const ksCt1 = "a0a1a2a3a4a5a6a7a8a9aaabacadaeaf2bc685e530d42ca896d3e613eed6d82784faba77928277f42e319e94965d5082fa";
const ksPt1 = "XXADERuser=alice&role=guest&note=ok";
const ksCt2 = "oKGio6SlpqeoqaqrrK2ur4dNK8aF5SPLKL3Qwf4I6NKTCoTwuTmQg031P3SfjYdKCIns";

export default {
  blockModeAudit: {
    what: "分组密码工作模式证伪审计：利用密文长度对齐、内部重复块、跨样本关联、二分图单射配对以及受控扰动错误传播差分，从 ECB/CBC/CFB/OFB/CTR/GCM/XTS/CCM/OCB 九种模式中逐一证伪不可能候选，并标出高风险前提与配套攻击工具。",
    principle:
      "采用假设消除（证伪）而非臆测启发式，每条排除都对应明确的密码学代数性质：\n\n" +
      "① **结构与长度约束（`single` / `multi_independent`）**：无密文窃取的 `ECB`/`CBC` 要求密文长度满足 $|C| \\equiv 0 \\pmod b$；`XTS` 仅定义于 128 位分组（$b=16$）且 $|C| \\ge 16$；`GCM`/`CCM`/`OCB` 为 128 位认证加密模式且默认附带 $t$ 字节标签（$|C|-|P|=t$）。样本内重复 $b$ 字节块直接命中确定性 `ECB`（或同 tweak `XTS`），证伪随机化与链式模式。\n\n" +
      "② **跨样本与二分图单射配对（`multi_same_mode` / `one_to_one_pairing`）**：同模式下相同明文产出不同密文可直接证伪 `ECB`；分叉后同偏移重复块证伪 `CBC`/`CFB`；错位重复块证伪除 `ECB` 外的全部模式。`one_to_one_pairing` 通过精确二分图匹配与位掩码计数，沿 Hall 约束收缩每个样本的全局唯一可选模式。\n\n" +
      "③ **受控扰动实验（`perturbation_experiment`）**：同 key+IV 下于第 $j$ 块引入受控明文差分 $\\Delta P_j$。若全程 $\\Delta C = \\Delta P$ 且 $|C|=|P|$，则指向 `CTR`/`OFB` 并证伪 `ECB`/`CBC`/`XTS`（及存在后续未变块时的 `CFB`）；若附带 $|C|-|P|=t$ 且 $\\Delta T \\ne 0$，则指向 `GCM`/`CCM`；若仅第 $j$ 块呈 $\\Delta C_j = \\Delta P_j$ 而后续块雪崩，唯一命中 `CFB`；若仅第 $j$ 块雪崩且后续块零差分，无填充/填充零差分指向 `ECB`/`XTS`，伴随标签变化指向 `OCB`；若第 $j$ 块及全部后续块均雪崩，则命中 `CBC`。",
    usage:
      "在主输入框输入单组密文、多行密文或结构化 JSON，选择样本关系 `relation`（5 档）、分组长度 `blockSize`（16B 或 8B）、密文编码 `inputEnc` 与标签长度 `tagLength`。多组对照或扰动实验时，在 `plaintexts` 中按行填写对应明文并设置 `plaintextEnc`。可选限定 `selectedModes` 与 JSON 输出格式。",
    examples: [
      {
        in: auditEcbRep,
        param: "relation=single; blockSize=16; outputFormat=report",
        out: "ECB  [HIT]",
        desc: "OpenSSL SM4-ECB 含重复块样本：正命中 ECB 并证伪 CBC/CFB/OFB/CTR/GCM/CCM/OCB",
        run: { dir: "run", params: { relation: "single", blockSize: "16", outputFormat: "report" }, match: "contains" },
      },
    ],
    formulas: [
      { tex: "\\Delta C_j = \\Delta P_j,\\quad \\Delta C_{i>j} = 0", caption: "CTR / OFB / 剥离标签后的 GCM·CCM 正文：逐比特异或线性且无后向传播（NIST SP 800-38A/C/D）" },
      { tex: "\\Delta C_j = \\Delta P_j,\\quad \\Delta C_{i>j} \\ne \\Delta P_{i>j}", caption: "全块 CFB（如 CFB-128）：首扰动块线性异或，后续密文块因反馈发生雪崩" },
      { tex: "\\Delta C_{i<j}=0,\\quad \\Delta C_j \\ne \\Delta P_j,\\quad \\Delta C_{i>j} \\ne 0", caption: "CBC 模式：首扰动块雪崩且误差向所有后续块传播" },
      { tex: "|C| - |P| = t \\in \\{4,6,8,10,12,13,14,15,16\\},\\quad \\Delta T \\ne 0", caption: "AEAD 认证标签开销与完整性灵敏性（SP 800-38C/D、RFC 7253）" },
    ],
    tips: [
      "扰动实验至少使用 3 块以上明文并修改中间块，才能同时观测前序块零差分、扰动块线性/雪崩以及后续块是否传播，充分区分 CBC / CFB / CTR / ECB / OCB。",
      "权威标准依据：NIST SP 800-38A (ECB/CBC/CFB/OFB/CTR)、SP 800-38C (CCM)、SP 800-38D (GCM)、SP 800-38E (XTS)、RFC 7253 (OCB3) 及 GB/T 17964-2021。",
    ],
    aka: [
      "分组密码模式识别", "工作模式证伪", "block mode audit", "block cipher mode identification",
      "ECB CBC CTR 区分", "错误传播分析", "扰动差分分析", "密文模式审计",
      "SP 800-38A 模式检测", "AEAD 标签检测", "XTS OCB CCM 识别", "一一配对模式推理",
    ],
  },

  cbcMacForge: {
    what: "未隔离变长 CBC-MAC 拼接伪造攻击：已知合法消息 A 的认证码 MAC(A) 与目标消息 B，构造拼接消息 M* = pad(A) || (B_0 ⊕ MAC(A)) || B_1..B_k，在不掌握密钥的前提下令 CBC-MAC(M*) 严格等于 MAC(B)；附带可选测试密钥实算验证。",
    principle:
      "标准 CBC-MAC（ISO/IEC 9797-1 MAC 算法 1，IV=0）逐块计算链接状态 $Y_i = E_K(Y_{i-1} \\oplus M_i)$，最终输出 $T = Y_{n-1}$。\n\n" +
      "当系统允许可变长消息且未采用长度前置编码、不同密钥隔离（如 EMAC）或 CMAC 子密钥异或（RFC 4493）时，CBC 状态可被直接续接：先输入填充后的 $\\mathrm{pad}(A)$ 使内部状态恰好推进至 $\\mathrm{MAC}(A)$，再令下一块为 $B_0 \\oplus \\mathrm{MAC}(A)$，使加密核输入还原为 $\\mathrm{MAC}(A) \\oplus (B_0 \\oplus \\mathrm{MAC}(A)) = B_0$，后续块 $B_1\\dots B_{s-1}$ 的状态转移随即与单独计算 $B$ 完全同构。\n\n" +
      "注意：若验证端强制对输入再执行 PKCS#7 填充且 $|B| < b$（$B$ 仅 1 个填充块），则异或块位于末块会破坏填充尾字节；当 $B$ 经填充后至少占 2 块（$|B| \\ge b$）或采用 NoPadding 时，未填充版本 $M^*$ 经填充后与块级拼接版本逐字节相等。",
    usage:
      "主输入框填已知消息 A（可选编码 UTF-8/Hex/Base64），右侧填已知 MAC(A)（Hex/Base64）与目标消息 B，选择算法（SM4/AES-128/AES-192/AES-256/DES/3DES）及填充方式（默认 PKCS#7）。若同时提供可选测试密钥 `testKey`，工具会调用项目真实块核现场验算 `CBC-MAC(M*) === CBC-MAC(B)`。",
    examples: [
      {
        in: cbcMacSm4A,
        param: `cipher=SM4; padding=pkcs7; macA=${cbcMacSm4MacA}; msgB=${cbcMacSm4B}`,
        out: "CBC-MAC(B): true",
        desc: "无需密钥的 SM4 CBC-MAC 拼接构造（M* 可直接通过带 PKCS#7 的 CBC-MAC 验证且等于 MAC(B)）",
        run: {
          dir: "run",
          params: { cipher: "SM4", padding: "pkcs7", macA: cbcMacSm4MacA, msgB: cbcMacSm4B },
          match: "contains",
        },
      },
    ],
    formulas: [
      { tex: "Y_0 = E_K(M_0),\\quad Y_i = E_K(Y_{i-1} \\oplus M_i),\\quad \\mathrm{MAC}(M) = Y_{n-1}", caption: "CBC-MAC 链式状态定义（IV = 0^b，ISO/IEC 9797-1 MAC1）" },
      { tex: "M^* = \\mathrm{pad}(A) \\parallel (B_0 \\oplus \\mathrm{MAC}(A)) \\parallel B_1 \\parallel \\cdots \\parallel B_{s-1}", caption: "拼接伪造消息构造：抵消中间 chaining value" },
      { tex: "E_K\\big(\\mathrm{MAC}(A) \\oplus (B_0 \\oplus \\mathrm{MAC}(A))\\big) = E_K(B_0) \\implies \\mathrm{MAC}(M^*) = \\mathrm{MAC}(B)", caption: "同态抵消证明新拼接消息与 B 拥有相同 CBC-MAC" },
    ],
    tips: [
      "防御方法：使用 AES-CMAC/SM4-CMAC（RFC 4493 末块子密钥异或）、HMAC 或标准 AEAD（GCM/CCM），不要直接将裸 CBC-MAC 用于变长消息。",
      "标准依据：ISO/IEC 9797-1 MAC Algorithm 1、NIST SP 800-38B (CMAC 对照)、GB/T 17964-2021、GB/T 32907-2016。",
    ],
    aka: [
      "CBC-MAC 伪造", "CBC-MAC 长度扩展", "CBC-MAC forgery", "CBC-MAC length extension",
      "CBC-MAC concatenation attack", "变长 CBC-MAC 攻击", "SM4 CBC-MAC 伪造", "AES CBC-MAC 拼接",
      "DES CBC-MAC 伪造", "ISO 9797-1 MAC1 漏洞", "CMAC 对比漏洞", "CBC 状态续接伪造",
    ],
  },

  keystreamReuse: {
    what: "流密码与 CTR/OFB 模式密钥流复用工具组：同一 key+IV/nonce 下，支持四组可控字节偏移的密钥流恢复解密（recover_decrypt）、已知明文定向位翻转篡改（tamper）以及多行密文 Crib 同步传播表格输出（multi_crib）。",
    principle:
      "CTR、OFB 及各类同步流密码均按字节异或加密：$C = P \\oplus S$。\n\n" +
      "① **四偏移恢复解密（`recover_decrypt`）**：当样本含前置头或截取位置不一致时，按偏移提取密钥流切片 $KS[i] = C_1[o_{C1}+i] \\oplus P_1[o_{P1}+i]$，再以 $P_2[k] = C_2[o_{C2}+k] \\oplus KS[o_{KS}+k]$ 精准对齐恢复目标片段。\n\n" +
      "② **定向位翻转篡改（`tamper`）**：在无 MAC/AEAD 保护时，利用 $C^* = KS \\oplus P_{\\text{target}} = C \\oplus P_{\\text{known}} \\oplus P_{\\text{target}}$ 原位修改特定字段而完全不影响前后字节。\n\n" +
      "③ **多密文 Crib 传播（`multi_crib`）**：针对多条复用同一密钥流的密文，在指定行与偏移试填已知或猜测片段 `crib`，即时解出所有密文在同偏移窗口的 ASCII/Hex 结果并计算可打印率。",
    usage:
      "选定模式：`recover_decrypt` 填 `ct1`/`pt1`/`ct2`（`ct2` 留空取主输入）及 4 个 0 起偏移量；`tamper` 填 `ct1`/`pt1`/`targetPt`（可选跨密文 `ct2`）；`multi_crib` 在主输入框每行填一条 Hex/Base64 密文，右侧填 `crib`、`cribLine` 与 `cribOffset`。",
    examples: [
      {
        in: ksCt2,
        param: `mode=recover_decrypt; ct1=${ksCt1}; pt1=${ksPt1}; ct1Offset=16; pt1Offset=2; ct2Offset=22; ksOffset=4`,
        out: "UTF-8: flag{stream_offset_recovered}",
        desc: "AES-128-CTR 携带 16B IV 与错位报头，4 个偏移量联合对齐恢复目标 flag",
        run: {
          dir: "run",
          params: {
            mode: "recover_decrypt",
            ct1: ksCt1,
            pt1: ksPt1,
            ct1Offset: 16,
            pt1Offset: 2,
            ct2Offset: 22,
            ksOffset: 4,
          },
          match: "contains",
        },
      },
    ],
    formulas: [
      { tex: "KS[i] = C_1[o_{C1}+i] \\oplus P_1[o_{P1}+i]", caption: "带偏移密钥流切片恢复（NIST SP 800-38A CTR/OFB）" },
      { tex: "P_2[k] = C_2[o_{C2}+k] \\oplus KS[o_{KS}+k]", caption: "跨偏移复用恢复目标明文片段" },
      { tex: "C^*[w+k] = KS[o_{KS}+k] \\oplus P_{\\text{target}}[k]", caption: "无认证流密文定向替换篡改" },
    ],
    tips: [
      "所有偏移参数（`ct1Offset`/`pt1Offset`/`ct2Offset`/`ksOffset`/`cribLine`/`cribOffset`）均按从 0 起算并执行严格越界拒绝。",
      "若底层为 AEAD 模式（如 GCM/CCM/ChaCha20-Poly1305），即使恢复或翻转了密文载荷，篡改结果仍需配套伪造认证 tag 方可通过验证。标准依据：NIST SP 800-38A §§6.4–6.5、GB/T 17964-2021。",
    ],
    aka: [
      "密钥流复用", "CTR 复用攻击", "OFB 复用攻击", "many-time pad",
      "two-time pad", "keystream reuse", "流密码位翻转", "CTR bitflip",
      "multi crib drag", "多密文 crib 拖曳", "流偏移解密", "nonce reuse attack",
    ],
  },
};
