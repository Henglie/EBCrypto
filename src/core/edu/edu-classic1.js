// 科普内容分片：classic 前 8（gronsfeld/beaufort/autokey/porta/playfair/nihilist/columnar/trifid）。纯数据，无 import 无副作用。
export default {
  gronsfeld: {
    what: "**Gronsfeld 密码**：17 世纪荷兰/德国伯爵 **Johannes Franz von Gronsfeld** 提出的多表移位密码，是维吉尼亚密码的「十进制数字密钥版」。",
    principle:
      "密钥为十进制数字串（如 `31415`），循环对齐明文字母。第 $i$ 个字母按 $c_i = (x_i + k_{i \\bmod L}) \\bmod 26$ 移位，其中 $k_j \\in \\{0,\\dots,9\\}$、$L$ 为密钥长度。\n\n" +
      "历史上因为纯数字更便于军官记忆且可用 10 行简化移位表操作而流行，但每位移位量被限制在 `0`–`9` 之间，密钥熵低于完整 26 字母的维吉尼亚密码。",
    usage: "填数字密钥（如 `31415`），支持双向 `encode`/`decode`；仅处理字母，非字母原样透传。",
    examples: [
      { in: "HELLO", param: "密钥=31415", out: "KFPMT", desc: "H+3=K, E+1=F, L+4=P, L+1=M, O+5=T" },
    ],
    formulas: [
      { tex: "c_i = (x_i + k_{i \\bmod L}) \\bmod 26", caption: "k 取密钥的数字，L 为密钥长度" },
    ],
    tips: ["密钥是数字（不是单词）的多表移位密码，就是 Gronsfeld。", "每位移位只能 0-9，比维吉尼亚弱一点，密钥短时更容易爆破。"],
    aka: ["gronsfeld", "格朗斯菲尔德", "数字密钥维吉尼亚", "Gronsfeld", "格龙斯菲尔德", "gronsfeld cipher",
      "数字维吉尼亚", "数字密钥密码", "Gronsfeld cipher", "格朗斯菲尔德密码", "数字键维吉尼亚", "10进制维吉尼亚"],
  },

  beaufort: {
    what: "**Beaufort 密码**（博福特密码）：以英国海军上将兼水文测量师 **Sir Francis Beaufort**（1857 年出版，亦是蒲福风级制定者）命名的自反多表替换密码。",
    principle:
      "对每个字母计算「密钥减明文」：$c_i = (k_{i \\bmod L} - x_i) \\bmod 26$。\n\n" +
      "由于减法满足对合恒等式 $(k - c) \\equiv k - (k - x) \\equiv x \\pmod{26}$，加密与解密为同一运算（严格自反）。注意区分 `Vigenère` 解密（密文减密钥）与 `Variant Beaufort`（明文减密钥）。",
    usage: "填字母密钥（如 `KEY`），自反转换（`encode` 与 `decode` 同一操作）；仅处理字母。",
    examples: [
      { in: "HELLO", param: "密钥=KEY", out: "DANZQ", desc: "K-H, E-E, Y-L… 逐位密钥减明文" },
    ],
    formulas: [
      { tex: "c_i = (k_{i \\bmod L} - x_i) \\bmod 26", caption: "自反：对密文再做一次得回明文" },
    ],
    tips: ["自反：不知道方向直接跑一遍，通了就对。", "别和 Vigenère 混：Vigenère 是加/减，Beaufort 恒为「密钥减字母」。"],
    aka: ["beaufort", "博福特", "自反维吉尼亚", "Beaufort", "波弗特", "beaufort cipher",
      "Beaufort cipher", "博福特密码", "波弗特密码", "对合密码", "密钥减明文", "reciprocal cipher"],
  },

  autokey: {
    what: "**Autokey 自动密钥密码**：由 **Girolamo Cardano**（1550）提出雏形、**Blaise de Vigenère**（1586 年《*Traicté des chiffres*》）完善为可逆明文自密钥的多表密码，用初始关键词后接明文本身消除密钥周期。",
    principle:
      "密钥流构成为 `keyword || plaintext`（例如关键词 `KEY` 与明文 `HELLO` 拼出密钥流 `KEYHE`）。加密按 $c_i = (x_i + \\text{stream}_i) \\bmod 26$ 计算。\n\n" +
      "因为密钥流不再短周期重复，传统依赖周期的 Kasiski 与重合指数法失效；解密必须顺序推进，将每解出的明文字母追加回密钥流，单个密文位出错会向后级联传播。",
    usage: "填初始关键词（如 `KEY`），双向 `encode`/`decode`；仅处理字母。",
    examples: [
      { in: "HELLO", param: "keyword=KEY", out: "RIJSS", desc: "密钥流 KEYHE，H+K, E+E, L+Y, L+H, O+E" },
    ],
    tips: ["它没有固定密钥周期，Kasiski/IC 对它基本无效，破解思路不同于普通维吉尼亚。", "解密必须顺序进行：每还原一个明文字符，就把它加进密钥流供后面用。"],
    aka: ["autokey", "自动密钥", "自密钥", "auto-key", "Autokey", "autokey cipher",
      "自动密钥密码", "自密钥密码", "Autokey cipher", "auto key", "维吉尼亚自动密钥", "明文自密钥"],
  },

  porta: {
    what: "**Porta 密码**：意大利博学者 **Giambattista della Porta** 于 1563 年在其密码学名著《*De Furtivis Literarum Notis*》中创立的 13 表自反多表替换密码。",
    principle:
      "26 个密钥字母两两共享一张替换表（`A/B` 同表、`C/D` 同表、…、`Y/Z` 同表，共 `13` 张表），表号 $t = \\lfloor k_i / 2 \\rfloor$。\n\n" +
      "每张表将前半字母 `A`–`M` 与循环移位 $t$ 后的后半字母 `N`–`Z` 互相配对对调，因此天然满足对合性质（`encode = decode`），且密文字母绝不会等于明文字母自身。",
    usage: "填字母密钥（如 `KEY`），自反转换；仅处理字母。",
    examples: [
      { in: "HELLO", param: "密钥=KEY", out: "ZTXQM", desc: "按 K/E/Y 选表逐字符替换" },
    ],
    tips: ["自反：同一密钥跑两次回原文，不确定方向就再跑一遍。", "密钥字母成对共表（A=B、C=D…），所以密钥里 A 和 B 效果相同。"],
    aka: ["porta", "波尔塔", "自反多表", "Porta", "波塔", "porta cipher",
      "Porta cipher", "波尔塔密码", "波塔密码", "della Porta", "自反多表替换", "对合多表密码"],
  },

  playfair: {
    what: "**Playfair 密码**：1854 年由英国物理学家 **Charles Wheatstone** 发明、经其好友 **Lord Lyon Playfair** 极力推广并在布尔战争与两次世界大战中作为野战密码使用的经典双字母（digraph）替换密码。",
    principle:
      "将关键词去重后顺序填入 `5×5` 方阵（`I`/`J` 合并占一格），再补齐剩余字母。明文两两成对，若同对出现相同字母则在中间插入填充符 `X`，末尾落单亦补 `X`。\n\n" +
      "对每对字母 $(r_1, c_1)$、$(r_2, c_2)$ 按三规则替换：同行右移一格（模 $5$）、同列下移一格（模 $5$）、异行异列取矩形对角 $(r_1, c_2)$ 与 $(r_2, c_1)$。解密反向左/上移。",
    usage: "填关键词 `keyword`（如 `MONARCHY`），双向 `encode`/`decode`；输入中 `J` 自动归入 `I`。",
    examples: [
      { in: "HELLO", param: "keyword=MONARCHY", out: "CFSUPM", desc: "LL 被拆成 LX/LO，配成偶数对" },
    ],
    tips: ["密文长度必为偶数、且没有落单字母时不出现连续相同字母，是 Playfair 的特征。", "J 通常并入 I；解出来常见多余的 X，是分隔/补齐留下的。"],
    aka: ["playfair", "普莱费尔", "双字母密码", "5x5方阵", "Playfair", "playfair cipher",
      "普莱费尔密码", "Playfair cipher", "双字母替换", "bigram cipher", "Wheatstone", "5x5棋盘密码"],
  },

  nihilist: {
    what: "**Nihilist 虚无党密码**：1880 年代俄国虚无主义者在沙皇统治下的地下通信中使用的键控波利比奥斯坐标密码。",
    principle:
      "先用关键词去重打头并顺补剩余字母生成 `5×5` 键控方阵（`I`/`J` 合并），每个字母映射为 `1`–`5` 的两位行列坐标 $10r + c$。\n\n" +
      "本工具实现的是基础键控 `Polybius` 坐标层（字母 ↔ 两位数字坐标）；历史上完整的虚无党密码还会把明文坐标序列与第二密钥的坐标序列逐项相加。",
    usage: "填关键词 `keyword`（如 `KEY`），双向 `encode`/`decode`（在字母与两位 `1`–`5` 坐标串之间互转）。",
    examples: [
      { in: "HELLO", param: "keyword=KEY", out: "2512323235", desc: "每字母 2 位坐标，按键控方阵" },
    ],
    tips: ["一串两两成对、每位都在 1-5 的数字，且方阵疑似被关键词打乱，考虑 Nihilist/键控 Polybius。", "方阵是关键词打乱的，不知道关键词坐标就对不上。"],
    aka: ["nihilist", "虚无党", "虚无主义者密码", "键控polybius", "Nihilist", "nihilist cipher",
      "虚无党密码", "Nihilist cipher", "虚无主义密码", "俄国虚无党密码", "键控波利比奥斯", "数字叠加密码"],
  },

  columnar: {
    what: "**列移位密码（Columnar Transposition）**：自 19 世纪末至两次世界大战期间广泛用于军政通信（亦是 `ADFGVX` 与双换位密码的核心组件）的经典密钥换位密码。",
    principle:
      "将关键词的 $m$ 个字母按字母表顺序编号确定读列次序 $\\pi$（相同字母按从左到右先后编号），把明文按行写入 $m$ 列网格后，按 $\\pi$ 的顺序逐列拼出密文。\n\n" +
      "纯换位不改变任何字母本身的频率，因此单字母频率分布与原始语言一致，须借助双字母图（bigram）与列宽试探破译。",
    usage: "填关键词（如 `ZEBRA`），双向 `encode`/`decode`；仅处理字母。",
    examples: [
      { in: "HELLOWORLD", param: "密钥=ZEBRA", out: "ODLREOLLHW", desc: "按 ZEBRA 排序后的列序 A→B→E→R→Z 读列" },
    ],
    tips: ["字母组成没变、只是顺序乱了，先怀疑换位类（列移位/栅栏）。", "密钥决定读列顺序；密钥长度 = 列数，密文长度是列数的整数倍时最规整。"],
    aka: ["列移位", "columnar transposition", "列换位", "列置换", "列移位密码", "columnar cipher",
      "列换位密码", "列置换密码", "换位密码", "transposition cipher", "密钥列换位", "栅栏类换位"],
  },

  trifid: {
    what: "**Trifid 三分密码**：法国业余密码学家 **Félix-Marie Delastelle** 于 1901 年发明并发表于《*Traité Élémentaire de Cryptographie*》（1902）的三维分数化密码，将每个字母拆为 `3×3×3` 立方体坐标重组。",
    principle:
      "用 `27` 字符密钥表（26 个字母加一个补位符，如 `.`）填入三个 `3×3` 方阵，每个字母对应三维坐标 $(l, r, c) \\in \\{1,2,3\\}^3$。\n\n" +
      "按周期 `period` 分组，组内将所有层号、行号、列号分三行横向写出后按每 `3` 位重新分组查回字母，使每个密文字母同时依赖至多三个明文字母，显著增强扩散效果。",
    usage: "填 `27` 字符密钥表（如 `ABCDEFGHIJKLMNOPQRSTUVWXYZ.`）与分组周期 `period`（默认 `5`），双向 `encode`/`decode`。",
    examples: [
      { in: "HELLO", param: "key=ABCDEFGHIJKLMNOPQRSTUVWXYZ. period=5", out: "BOJN.", desc: "标准 A-Z+句点 27 字符表" },
    ],
    tips: ["密钥必须正好 27 个字符（26 字母 + 1 个补位符，常用句点）。", "是 Bifid 的三维推广：Bifid 用 5×5 二维坐标，Trifid 用 3×3×3 三维坐标。"],
    aka: ["trifid", "三分密码", "三维分置", "德拉斯泰尔三分", "Trifid", "trifid cipher",
      "Trifid cipher", "德拉斯泰尔", "Delastelle", "三维坐标密码", "3x3x3密码", "Bifid三维版"],
  },
};
