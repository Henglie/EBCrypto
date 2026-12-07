// 科普内容分片：现代手工 / 纸笔密码包（LC4 / ElsieFour、Gromark、Mirdek、DIANA、CipherSaber）。
// 纯数据，无 import、无副作用。
export default {
  lc4: {
    what: "LC4（ElsieFour）是由 Alan Kaminsky 于 2017 年（IACR ePrint 2017/339）提出的现代手工认证加密（AEAD）密码，仅凭纸笔或 36 块字符牌即可完成机密性与完整性保护，是 7×7 扩展版 LS47 的直接母体。",
    principle:
      "LC4 将现代流密码的动态内部状态（类似 RC4）、二维网格查表（类似 Playfair）与认证标签思想浓缩进 6×6 字符盘中，兼顾人工可执行性与强雪崩扩散：\n\n" +
      "1. **字母表与固有坐标**：采用 36 字符表 `#_23456789abcdefghijklmnopqrstuvwxyz`（按 0–35 编号，刻意省略易混淆的 `0` 与 `1`，`_` 兼作空格，`#` 兼作签名起始符）。每个字符 $c$ 具有固有坐标 $(r_{\\text{ix}}(c), c_{\\text{ix}}(c)) = (\\lfloor \\text{val}(c) \\cdot 6^{-1} \\rfloor, \\text{val}(c) \\bmod 6)$。密钥是这 36 个字符的随机排列，排成 6×6 牌面 $S$；标记指针（marker）初始位于 $(0,0)$。\n\n" +
      "2. **单字符加解密与状态演化**：设当前 marker 指向牌面字符 $M = S[m_i, m_j]$，其固有偏移为 $(r_m, c_m)$。加密明文字符 $p$（牌面坐标 $(r_p, c_p)$）时，密文坐标为 $r_c = (r_p + r_m) \\bmod 6$、$c_c = (c_p + c_m) \\bmod 6$，输出密文 $x = S[r_c, c_c]$；解密则反向求 $r_p = (r_c - r_m + 6) \\bmod 6$、$c_p = (c_c - c_m + 6) \\bmod 6$。随后执行三步严格状态更新：\n" +
      "- 将明文所在行 $r_p$ 循环右移 1 格；若 $m_i = r_p$ 则 marker 同步右移 $m_j \\leftarrow (m_j + 1) \\bmod 6$；若 $r_c = r_p$ 则密文列号同步右移 $c_c \\leftarrow (c_c + 1) \\bmod 6$；\n" +
      "- 将密文当前所在列 $c_c$ 循环下移 1 格；若 $m_j = c_c$ 则 marker 同步下移 $m_i \\leftarrow (m_i + 1) \\bmod 6$；\n" +
      "- marker 按密文字符 $x$ 的固有偏移移动：$m_i \\leftarrow (m_i + r_{\\text{ix}}(x)) \\bmod 6$、$m_j \\leftarrow (m_j + c_{\\text{ix}}(x)) \\bmod 6$。\n\n" +
      "3. **Nonce 与 AEAD 认证机制**：由于状态随密文与明文共同演化，密文任意一处改动都会触发雪崩效应，导致后续解密全部乱码。发送方在明文前引入一次性 Nonce（独立推进状态或作为加密前缀内联传输），并在明文末尾追加以 `#` 开头的固定签名（如 `#rubberduck`）；接收方解密后严格比对末尾签名，任何不匹配均直接拒绝输出。\n\n" +
      "4. **分类谱系说明（为何归入古典密码分类）**：从算法年代与思想看，LC4、LS47、Solitaire、Mirdek 属于「现代手工/纸笔密码（Modern Hand Cipher）」——把现代密码学的流状态更新、Nonce 与 AEAD 思想手工化，而非古代历史密码。工具箱将其统一收纳在古典密码分类下，便于与同属手工/纸笔谱系的 `ls47`、`solitaire`、`vic`、`chaocipher` 集中检索和对照学习。",
    usage:
      "选择密钥方式：`raw` 需提供 36 字符不重复排列（默认即 Kaminsky 2017/339 附录 A 官方密钥），`passphrase` 可由任意合法口令通过行列旋转确定性派生 6×6 牌面。Nonce 模式支持 `separate`（独立 Nonce 先推进状态，与论文附录 A 一致）与 `inline`（将 Nonce 加密前置在密文开头，留空自动由安全随机源生成 6 字符）。填写 `signature`（如 `#rubberduck`）后，加密自动附签、解密严格校验不匹配即报错。",
    examples: [
      {
        in: "im_about_to_put_the_hammer_down",
        param: "keyMode=raw, key=xv7ydq#opaj_39rzut8b45wcsgehmiknf26l, nonceMode=separate, nonce=solwbf, signature=#rubberduck",
        out: "i2zqpilr2yqgptltrzx2_9fzlmbo3y8_9pyssx8nf2",
        desc: "Kaminsky 2017/339 附录 A 官方标准测试向量（独立 Nonce + #rubberduck 签名）",
      },
      {
        in: "im_about_to_put_the_hammer_down",
        param: "keyMode=raw, key=xv7ydq#opaj_39rzut8b45wcsgehmiknf26l, nonceMode=inline, nonce=solwbf, signature=#rubberduck",
        out: "5e7#jei2zqpilr2yqgptltrzx2_9fzlmbo3y8_9pyssx8nf2",
        desc: "内联加密 Nonce 前缀模式（前 6 字符 5e7#je 为加密后的 solwbf）",
      },
      {
        in: "meet_at_2345",
        param: "keyMode=passphrase, key=secret_passphrase, nonceMode=separate, nonce=abc234, signature=#ok",
        out: "t#zgabxhslz2szi",
        desc: "口令派生 6×6 牌面模式加密与认证标签示例",
      },
    ],
    formulas: [
      {
        tex: "r_c = (r_p + r_m) \\bmod 6,\\quad c_c = (c_p + c_m) \\bmod 6",
        caption: "LC4 密文坐标由明文坐标与 marker 所在牌固有坐标逐维模 6 相加求得",
      },
      {
        tex: "m_i' = (m_i + r_{\\text{ix}}(x)) \\bmod 6,\\quad m_j' = (m_j + c_{\\text{ix}}(x)) \\bmod 6",
        caption: "完成行列循环移位（含 marker 随行/列同步移动）后，marker 按密文字符固有坐标推进",
      },
    ],
    tips: [
      "LC4 字母表不含数字 `0` 和 `1`（由 `#` 与 `_` 占据 0、1 位置），输入明文或口令时注意使用小写字母与 `2–9`，空格会自动映射为 `_`。",
      "实现或手工演算最容易漏掉两个边界条件：一是 marker 恰好落在被右移的行或被下移的列时必须随牌同移；二是密文与明文恰好在同一行（$r_c = r_p$）时，行右移后密文列号 $c_c$ 也要加 1 再下移该列。",
      "相比 7×7 的 LS47（49 字符，覆盖更多标点与 `0–9`），LC4 仅需 6×6 牌面，并原生存有明确 Nonce 与 `#` 签名认证协议；两者属于同一现代手工密码谱系。",
      "安全边界：LC4 面向人工低技术应急通信与教学研究，抗手算与常规频次分析能力强，但不应替代 AES-GCM / ChaCha20-Poly1305 等现代机器标准 AEAD。",
    ],
    aka: [
      "LC4",
      "ElsieFour",
      "LC4 密码",
      "ElsieFour 密码",
      "Kaminsky LC4",
      "IACR 2017/339",
      "6x6 手工认证密码",
      "现代手工密码",
      "纸笔 AEAD",
      "低技术认证加密",
      "ElsieFour cipher",
      "LC4 authenticated cipher",
      "LC4 手工加密",
      "LS47 原型",
    ],
  },

  gromark: {
    what: "Gromark（Gronsfeld with Mixed Alphabet and Running Key）是美国密码协会（ACA）成员 Hall（笔名 DUMBO）于 1969 年发布的经典手工流式替代密码，将滞后斐波那契数字流与 K2M 列换位混合字母表结合。",
    principle:
      "Gromark 在经典 Gronsfeld（用 0–9 数字做位移的维吉尼亚变体）基础上加入了「非周期长运行密钥」与「关键词列换位混合表」两道增强：\n\n" +
      "1. **K2M 混合密文字母表构造**：取关键词去重（保留首次出现字母），以其字母数 $W$ 为列宽，将字母表剩余未使用字母按行依次填入下方矩阵，再按关键词字母的字典升序逐列自上而下读出，得到 26 字母混合密文表 $T[0..25]$。\n\n" +
      "2. **滞后斐波那契（链式相加）运行密钥**：给定 5 位数字引导序列（primer）$k_0, k_1, k_2, k_3, k_4$，后续每位按相邻前两位模 10 无进位相加递推：$k_i = (k_{i-5} + k_{i-4}) \\bmod 10$（一般化支持步长 $L \\ge 2$）。该序列周期极长，避免短周期多表重复。\n\n" +
      "3. **移位查表与 ACA 校验格式**：对第 $i$ 个明文字母 $p_i$（标准序 $0..25$），加密输出混合表中的 $c_i = T[(p_i + k_i) \\bmod 26]$；解密先在混合表中查得 $c_i$ 的下标 $j$，再回退 $p_i = (j - k_i + 26) \\bmod 26$。标准 ACA 密文会在首部附 5 位引导数字、正文每 5 字母分组，并在尾部附运行密钥的最后一位作为校验位（check digit）。",
    usage:
      "填写 K2M 关键词 `keyword`（留空退化为标准 A–Z）、数字引导序列 `primer`（标准 5 位，如 `23452`）以及密文输出格式 `format`（5 字母分组 / ACA 标准含引导位与校验位 / 连续字母）。解码时若输入为 ACA 标准格式，会自动识别首部引导数字并严格验证尾部校验位。",
    examples: [
      {
        in: "thereareuptotensubstitutesperletter",
        param: "keyword=ENIGMA, primer=23452, format=raw",
        out: "NFYCKBTIJCNWZYCACJNAYNLQPWWSTWPJQFL",
        desc: "ACA 官方 Gromark 标准测试向量（K2M 表 AJRXEBKSYGFPVIDOUMHQWNCLTZ）",
      },
      {
        in: "thereareuptotensubstitutesperletter",
        param: "keyword=ENIGMA, primer=23452, format=aca",
        out: "23452 NFYCK BTIJC NWZYC ACJNA YNLQP WWSTW PJQFL 6",
        desc: "ACA 完整封装格式：前置引导位 23452 + 5 字母分组 + 末位校验数字 6",
      },
    ],
    formulas: [
      {
        tex: "k_i = (k_{i-5} + k_{i-4}) \\bmod 10 \\quad (i \\ge 5)",
        caption: "5 位引导数字的模 10 滞后斐波那契（链式相加）运行密钥递推式",
      },
      {
        tex: "c_i = T\\big[(p_i + k_i) \\bmod 26\\big],\\quad p_i = \\big(T^{-1}(c_i) - k_i + 26\\big) \\bmod 26",
        caption: "结合 K2M 混合字母表 T 的加密与解密变换",
      },
    ],
    tips: [
      "识别特征：若密文开头是 5 位数字、中间为 5 字母分组、结尾附单个校验数字，几乎可以立刻锁定为 ACA Gromark 密码。",
      "Gromark 的模 10 链式相加生成器与冷战 VIC 密码中的 chain addition 同源，但每个明文字母最多仅有 10 种可能代换（移位范围 0–9），这也是经典例句 `thereareuptotensubstitutesperletter` 所点明的密码分析切入点。",
      "若 ACA 密文末位校验数字被改动，本工具解密时会直接报错提醒，避免在错误引导位或漏字情况下静默解出乱码。",
    ],
    aka: [
      "Gromark",
      "Gromark 密码",
      "Gromark cipher",
      "ACA Gromark",
      "Gronsfeld Running Key",
      "DUMBO cipher",
      "Hall 1969",
      "链式相加混合表密码",
      "K2M 混合字母表",
      "滞后斐波那契密码",
      "5位引导数字密码",
      "格罗马克密码",
      "Gronsfeld 变体",
    ],
  },

  mirdek: {
    what: "Mirdek 是英国密码学家 Paul Crowley 于 1999 年设计的 52 张扑克牌手工流密码，作为 Bruce Schneier《密码宝典》中 Solitaire（Pontifex）的改进探索，无需大小王并消除了 Solitaire 的输出偏置。",
    principle:
      "Mirdek 将一副去掉大小王的 52 张标准扑克牌按花色等分为两副各 26 张的牌堆（每副均完整映射 A–Z：黑牌 A–K 对应 A–M 即 1–13，红牌 A–K 对应 N–Z 即 14–26），在桌面上维护面朝上的左堆（Left）、面朝下的右堆（Right）与弃牌堆（Discard）：\n\n" +
      "1. **初始布局与 IV**：左堆初始按顺序排为 `A–Z`，右堆由随机洗牌得到的 26 字母排列（25 字母 IV 自动唯一补全第 26 个缺失字母）面朝下置放，弃牌堆为空。\n\n" +
      "2. **两项基本牌操作**：\n" +
      "- **计数切牌（Count Cut）**：从右堆顶翻一张牌面朝上放到弃牌堆顶（若右堆已空则先执行换堆），按该牌数值 $v \\in \\{1..26\\}$ 把左堆顶部的 $v$ 张牌整体移至左堆底部；\n" +
      "- **交替发牌寻字（Letter Search）**：从左堆顶依次向桌面两个交替小堆发牌，直至目标字母被发出；将包含目标牌的小堆压在另一小堆之上，再整体垫到左堆剩余牌之下。\n\n" +
      "3. **密钥注入、换堆混合与加解密**：\n" +
      "- **Keying**：对口令的每个字母执行一次「计数切牌 + 寻字发牌」；\n" +
      "- **Mixing**：把右堆余牌垫到弃牌堆下方作为新左堆，原左堆面朝下作为新右堆，再将新右堆 26 张牌逐张翻入弃牌堆并对每张牌执行寻字发牌；\n" +
      "- **加解密**：加密明文字母 $p$ 时，先计数切牌，再在左堆中寻字发牌寻找 $p$，发出的总牌数 $n \\in \\{1..26\\}$ 对应字母即为密文；解密密文字母 $c$（数值 $n$）时，先计数切牌，再交替发出恰好 $n$ 张牌，最后发出的第 $n$ 张牌即为明文，状态更新与加密端完全一致。",
    usage:
      "输入口令密钥 `key`（仅 A–Z，可空）与明文（自动忽略空格）。`iv` 留空时加密会经安全随机源无偏 Fisher-Yates 洗牌生成 26 字母初始排列，并在勾选 `includeIv` 时自动将前 25 个字母作为 IV 前置在密文开头；也可手动输入 25/26 位互异字母复现官方示例。解密默认自动剥离前置 25 字母 IV。",
    examples: [
      {
        in: "PLAIN TEXTX",
        param: "key=KEYPHRASE, iv=IPDZO WKGST VARME QYBCF JNHUL, includeIv=true, group5=true",
        out: "IPDZO WKGST VARME QYBCF JNHUL OYNYG IMYOE",
        desc: "Paul Crowley 官方 ciphergoth.org/crypto/mirdek/example.html 完整验证向量",
      },
      {
        in: "IPDZO WKGST VARME QYBCF JNHUL OYNYG IMYOE",
        param: "key=KEYPHRASE, includeIv=true（解码方向）",
        out: "PLAINTEXTX",
        desc: "自动解析前置 25 字母 IV（补全缺失字母 X）并逐字还原明文",
      },
    ],
    formulas: [
      {
        tex: "c_i = \\operatorname{chr}\\big(\\operatorname{idx}_{L}(p_i) + 1\\big),\\quad p_i = L\\big[\\operatorname{val}(c_i) - 1\\big]",
        caption: "Mirdek 每步先计数切牌，再以明文字母在左堆中的 1-based 位置作为密文字母，解密取该位置之牌并执行相同交替重排",
      },
    ],
    tips: [
      "Mirdek 使用 52 张牌（去掉大小王），每条密文前附 25 个互异字母的 IV（第 26 个字母由 26 字母集合差唯一确定），因此单条密文天然比明文多 25 个字母。",
      "与 Solitaire 不同，Mirdek 在加密阶段不是「生成独立密钥流模 26 相加」，而是明文直接参与左堆寻字重排（类似自同步/明文反馈流结构）。",
      "安全边界（作者公开说明）：尽管 Mirdek 消除了 Solitaire 的统计偏置，但 Paul Crowley 本人后续指出该算法对选择明文攻击（chosen-plaintext attack）非常脆弱，仅适用于密码史研究、手工密码演示与 CTF 教学。",
    ],
    aka: [
      "Mirdek",
      "Mirdek 密码",
      "Mirdek cipher",
      "Paul Crowley Mirdek",
      "ciphergoth Mirdek",
      "扑克牌流密码",
      "52张牌手工密码",
      "Solitaire 改进版",
      "双堆扑克密码",
      "交替发牌密码",
      "手工扑克加密",
      "card deck cipher",
      "米尔德克密码",
    ],
  },

  diana: {
    what: "DIANA 是越战时期美军特种部队（U.S. Army Special Forces / MACV-SOG）用于高频莫尔斯电报野战通信的经典一次性密码本（OTP）互逆三字母查表系统。",
    principle:
      "在野外高压力环境下，传统 Vigenère 加法表要求操作员区分「加密用加、解密用减」，极易出错。DIANA 引入了一张**完全自互逆的三字母对照表（Reciprocal Trigraph Table）**来配合一次性随机字母密码本：\n\n" +
      "1. **互逆模 26 关系**：将 A–Z 编号为 $0..25$，任意明文字母 $P$、密钥本字母 $K$ 与密文字母 $C$ 满足对称恒等式：\n" +
      "$$P + K + C \\equiv 25 \\pmod{26} \\iff C = (25 - P - K) \\bmod 26$$\n\n" +
      "2. **三重对称性（对合性质）**：由于 $P$、$K$、$C$ 在等式中地位完全等价，加密与解密使用完全相同的查表与计算公式；甚至任意调换三者次序（例如查 $(P, K) \\to C$、$(C, K) \\to P$、$(P, C) \\to K$）都成立。野战报务员常背诵 `AAZ`（$0+0+25=25$）、`BAY`（$1+0+24=25$）、`FGO`（$5+6+14=25$）等三字母口诀加速查表。\n\n" +
      "3. **信息论安全前提**：DIANA 三字母表本身是公开的，安全性 100% 依赖密钥本 $K$ 满足一次性密码本（OTP）三原则——真随机、长度不少于明文、绝不重复使用。一旦重复使用同一段密钥本，即可通过双密文相减（$C_1 - C_2 \\equiv P_2 - P_1 \\pmod{26}$）实施深度（in-depth）破译。",
    usage:
      "在 `key` 中填入一次性密码本字母串（仅允许 A–Z，空格自动忽略），在输入区填写明文或密文。默认 `strict` 模式会严格校验密钥长度不少于消息长度；如需演示或解 CTF 变形题可切换 `repeat` 循环模式（注意这会破坏 OTP 完美保密性）。加密默认按军用电报习惯以 5 字母分组输出，解码直接还原连续明文。",
    examples: [
      {
        in: "MEET AT DAWN",
        param: "key=VAXPM IPIXU, keyMode=strict, grouping=group5",
        out: "SVYRN YHRGS",
        desc: "标准 DIANA 加密：M(12)+V(21)→S(18)，E(4)+A(0)→V(21)，按 5 字母电报分组",
      },
      {
        in: "SVYRN YHRGS",
        param: "key=VAXPM IPIXU, keyMode=strict（解码方向）",
        out: "MEETATDAWN",
        desc: "完全自互逆解密：使用相同密钥与同一公式精确还原明文",
      },
      {
        in: "ABF",
        param: "key=AAG, keyMode=strict, grouping=none",
        out: "ZYO",
        desc: "经典 DIANA 三字母表口诀核验：AAZ、BAY、FGO 均满足 P+K+C ≡ 25 (mod 26)",
      },
    ],
    formulas: [
      {
        tex: "C = (25 - P - K) \\bmod 26,\\quad P = (25 - C - K) \\bmod 26",
        caption: "DIANA 自互逆三字母变换公式（A=0..Z=25，等价于 P + K + C ≡ 25 mod 26）",
      },
    ],
    tips: [
      "对比 Beaufort 密码（$C = (K - P) \\bmod 26$，同样自互逆）：DIANA 使用 $25 - P - K$，对 $P$ 与 $K$ 均对称（交换明文与密钥结果不变），且当 $K = A(0)$ 时退化为 Atbash 镜像替换（$A \\leftrightarrow Z$）。",
      "识别线索：若题面出现「Vietnam Special Forces」「MACV-SOG」「trigraph table」「AAZ / FGO / BAY」「Reciprocal OTP」等关键词，即可锁定 DIANA。",
      "严禁在真实保密中重复使用同一段 OTP 密钥；`repeat` 选项仅供复现历史失误或 CTF 题目使用。",
    ],
    aka: [
      "DIANA",
      "DIANA 密码",
      "DIANA cipher",
      "DIANA cryptosystem",
      "DIANA OTP",
      "DIANA trigraph",
      "三字母一次性密码本",
      "互逆三字母表",
      "越战特种部队密码",
      "MACV-SOG cipher",
      "Special Forces OTP",
      "戴安娜密码",
      "Reciprocal OTP",
    ],
  },

  ciphersaber: {
    what: "CipherSaber-1（1998）与 CipherSaber-2（2000）是 Arnold Reinhold 发起的「可背诵手工实现级」极简 RC4 流密码协议，以十几行代码即可独立重写而闻名，意在展示强密码算法的极简可及性。",
    principle:
      "CipherSaber 在标准 RC4 流密码上只增加了两条极简规则，就形成了完整且自带随机化的密文格式：\n\n" +
      "1. **10 字节前置随机 IV**：每次加密生成一个 10 字节随机初始化向量 $\\text{IV}$，与用户密钥 $K$ 拼接为会话密钥 $K' = K \\Vert \\text{IV}$，并将这 10 字节明文 IV 直接放在密文最前面；解密时自动切取前 10 字节作为 IV、其余字节作为密文体。\n\n" +
      "2. **多轮 KSA 密钥调度（CS1 vs CS2）**：初始化 256 字节置换表 $S[i] = i$ 与索引 $j = 0$，将 RC4 密钥调度循环重复执行 $N$ 轮（各轮之间 $j$ 不清零）：\n" +
      "$$j \\leftarrow (j + S[i] + K'[i \\bmod |K'|]) \\bmod 256,\\quad \\operatorname{swap}(S[i], S[j])$$\n" +
      "CipherSaber-1 取 $N = 1$（要求用户密钥不超过 246 字节，确保 $|K'| \\le 256$）；因单轮 RC4 KSA 存在可观测的初始字节偏置（Fluhrer-Mantin-Shamir 等分析），Arnold Reinhold 在 2000 年推出 CipherSaber-2，推荐重复 $N = 20$ 轮 KSA 以大幅打散初始状态。\n\n" +
      "3. **PRGA 异或流加密**：密钥调度结束后，执行标准 RC4 伪随机生成算法逐字节产出密钥流并与载荷异或（$C_k = P_k \\oplus Z_k$），支持任意文本与二进制文件无损往返。",
    usage:
      "选择规范版本 `version`：`cs2`（默认 $N=20$）、`cs1`（$N=1$）或 `custom`（自定义 $N$，例如官方 `cstest2.cs2` 使用 $N=10$）。输入用户密钥 `key` 与输出编码（`hex` / `base64` / `latin1`）。加密时 `ivHex` 留空将自动从全局安全随机源抽取 10 字节随机 IV；填入 20 位 Hex 则可确定性复现官方测试向量。解码自动从密文前 10 字节读取 IV。",
    examples: [
      {
        in: "This is a test of CipherSaber.",
        param: "version=cs1, key=asdfg, ivHex=6f6d0babf3aa67190315, outFormat=hex",
        out: "6f6d0babf3aa6719031530edb677ca74e0089dd0e7b8854356bb1448e37cdbefe7f3a84f4f5fb3fd",
        desc: "Arnold Reinhold 官方 CipherSaber-1 测试向量（cstest1.cs1，N=1）",
      },
      {
        in: "This is a test of CipherSaber-2.",
        param: "version=custom, rounds=10, key=asdfg, ivHex=ba9ab4cffb7700e618e3, outFormat=hex",
        out: "ba9ab4cffb7700e618e382e8fcc5ab9813b1abc436ba7d5cdea1a31fb72fb5763c44cfc2ac77afee19ad",
        desc: "Arnold Reinhold 官方 CipherSaber-2 测试向量（cstest2.cs2，N=10）",
      },
      {
        in: "Al Dakota guts",
        param: "version=cs2, key=Al, outFormat=latin1（解码方向，N=20）",
        out: "held",
        desc: "Adam Back 著名的可记忆 CipherSaber-2 向量（N=20，前 10 字节 'Al Dakota ' 为 IV）",
      },
    ],
    formulas: [
      {
        tex: "K' = K \\Vert \\text{IV}_{10},\\quad C = \\text{IV}_{10} \\Vert \\big(P \\oplus \\operatorname{PRGA}(\\operatorname{KSA}^{N}(K'))\\big)",
        caption: "CipherSaber-1 (N=1) 与 CipherSaber-2 (推荐 N=20) 密文封装结构",
      },
    ],
    tips: [
      "CipherSaber 的独特之处在于「纯人脑可背诵算法细节」：历史上被用于密码出口管制争议时期的教学与 DIY 实现，与手工纸笔密码共享「极低实现门槛」理念。",
      "CipherSaber 仅提供机密性（无 MAC 认证标签），且底层仍基于 RC4（现代 RFC 7465 已禁止在 TLS 中使用 RC4）；切勿用于当代生产环境通信。",
      "若在 CTF 中遇到 `.cs1` / `.cs2` 文件或比明文恰好长 10 字节的 RC4 密文，优先尝试 CipherSaber-1（$N=1$）与 CipherSaber-2（$N=20$ 或 $N=10$）。",
    ],
    aka: [
      "CipherSaber",
      "CipherSaber-1",
      "CipherSaber-2",
      "CS1",
      "CS2",
      "Arnold Reinhold",
      "RC4 10字节IV",
      "极简RC4流密码",
      "cstest1.cs1",
      "cstest2.cs2",
      "多轮KSA RC4",
      "密码军刀",
      "可背诵流密码",
    ],
  },
};
