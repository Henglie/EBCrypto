/*
 * edu-coldwar-hand.js — 冷战与二战手工 / 纸条 / 镂空网格 / 机械步进盘密码科普卡（中文）。
 * 纯数据，无 import 无副作用。所有 examples 输出均经本模块实跑核验。
 */
export default {
  secom: {
    what: "SECOM 密码——与 VIC 同源的冷战手工野战密码，可同时加密字母、数字与空格。由 20 字母口令经模 10 链式相加派生密钥流，再叠加三空位跨行棋盘（ESTONIA）与标准+三角扰乱双列换位。",
    principle:
      "密钥派生（Dirk Rijmenants 规范）：\n" +
      "1. 取口令短语前 20 个英文字母平分为两段各 10 字母，分别按字母序排序编号（1..9、第 10 位记 0，同字母先出现者排前）得 $E_1, E_2$；\n" +
      "2. $E_1$ 与 $E_2$ 逐位模 10 不进位相加得 10 位初始种子，再用模 10 链式相加（lagged Fibonacci）向后扩展 50 位（5 行×10 列）；\n" +
      "3. 末行 10 位按 $1 < 2 < \\dots < 9 < 0$ 排序编号得棋盘表头 $S$；将 $E_2$ 与 $S$ 逐位模 10 相加得列读键，按该列序纵读 50 位块得 50 位换位密钥流；\n" +
      "4. 从 50 位块末行右端向左依次取不重复数字累加至大于 9，得第一换位宽度 $w_1$（如 $7+2+3=12$），继续向左累加至大于 9 得第二换位宽度 $w_2$（如 $5+6=11$），按序截取前 $w_1$ 位与随后 $w_2$ 位作两重换位密钥 $K_1, K_2$。\n\n" +
      "加密与换位：棋盘顶行放 7 个高频字母（默认 ESTONIA），第 3、6、9 格留空，其上方三个表头数字作下三行行标；剩余 19 字母、空格符（*）与数字 1..0 分三行填入，每行从行标数字指向的列起向右循环排布。明文经棋盘分拆成 1 位或 2 位数字串后，先作 $K_1$ 标准列换位，再作 $K_2$ 三角扰乱列换位（常规区先填、阶梯三角区后填，读出按密钥列序）。",
    usage:
      "两个参数：phrase 口令短语（至少 20 个英文字母，默认即公开算例口令 MAKE NEW FRIENDS BUT KEEP THE OLD）；" +
      "mnemonic 高频字母（7 个互不相同的英文字母，默认 ESTONIA）。\n\n" +
      "加密支持 A-Z、0-9 与空格，输出 5 位一组的数字密文；解密输入数字密文（可带空格）与相同参数即可无损复原（含单词间空格与数字）。",
    examples: [
      {
        in: "ATTACK AT 0500",
        param: "默认口令 + mnemonic=ESTONIA",
        out: "78972 79220 62386 86397 90",
        desc: "字母、空格与数字直接入棋盘并经双换位加密",
      },
      {
        in: "78972 79220 62386 86397 90",
        param: "默认参数，方向=解密",
        out: "ATTACK AT 0500",
        desc: "逆向还原三角扰乱、标准列换位与跨行棋盘（空格与数字完整保留）",
      },
      {
        in: "RV TOMORROW AT 1400PM TO COMPLETE TRANSACTION USE DEADDROP AS USUAL",
        param: "默认参数（Dirk Rijmenants 算例明文）",
        out: "37719 38622 60032 04230 60038 29683 14608 06051 78016 73776 06064 69360 69686 74036 96818 90014 02190 66626 06660 86316 0549",
        desc: "公开算例端到端输出（104 位纯密文；手工发报时传统上末尾补 1 位空码凑满 5 位组，本工具省略补位以保证严格可逆）",
      },
    ],
    formulas: [
      { tex: "d_{n} = (d_{n-10} + d_{n-9}) \\bmod 10", caption: "模 10 链式相加（lagged Fibonacci 扩展 50 位伪随机块）" },
      { tex: "B_i = (E_{2,i} + S_i) \\bmod 10", caption: "纵读 50 位密钥块的 10 位列序键（后半口令编号与棋盘表头逐位模 10 相加）" },
    ],
    tips: [
      "与 VIC 的主要区别：SECOM 只需一条 20+ 字母口令（无需日期/个人号/5 位报文指示组），且跨行棋盘留 3 个空位直接容纳 0..9 与空格，数字无需像 VIC 那样连发三遍。",
      "校验核对点：默认口令 MAKE NEW FRIENDS BUT KEEP THE OLD 派生出 E1=7162830495、E2=3728109645、种子 0880939030、表头 8139065427、列键 1857164062、两换位密钥 K1=848982458982（12 列）与 K2=09792855878（11 列）。",
      "识别特征：密文为纯十进制数字并按 5 位分组，若题干提到 ESTONIA 棋盘、双换位或无日期 VIC 变体，往往就是 SECOM。",
      "安全边界：与 VIC 同属冷战铅笔密码，密钥空间仅受口令熵限制，现代算力可做字典/启发式攻击，仅用于历史研究与 CTF 教学。",
      "参考来源：Dirk Rijmenants《Cipher Machines and Cryptology — SECOM Cipher》(https://www.ciphermachinesandcryptology.com/en/secom.htm)。",
    ],
    aka: [
      "SECOM",
      "SECOM 密码",
      "SECOM cipher",
      "冷战手工密码",
      "ESTONIA 棋盘",
      "跨行棋盘双换位",
      "三角扰乱换位",
      "VIC 姊妹密码",
      "SECOM 加密",
      "SECOM 解密",
      "secom decode",
      "链式相加手工密码",
      "straddling checkerboard disrupted transposition",
      "Rijmenants SECOM",
    ],
  },

  rs44: {
    what: "Rasterschlüssel 44（RS44）——二战德军 1944 年起列装的镂空网格手工换位密码（Walter Fricke 设计），在 24×25（600 格）模板中每行挖空 10 格，以可变起始坐标与可变首读列号抵抗字谜重排攻击。",
    principle:
      "模板结构（OKW 1944 年 3 月《Schlüsselanleitung zum Rasterschlüssel 44》）：\n" +
      "1. 纸质镂空模板（Rasterschablone）为 24 行×25 列共 600 格，每行恰有 10 个随机分布的开放白格与 15 个遮蔽黑格，单张容量 240 字母；\n" +
      "2. 行与列除编号外还以 a..e 组成的双字母坐标（aa..ee）标识，且 25 列附带每日随机排列的列序 1..25；\n" +
      "3. 加密填表：发送方任选起始坐标（行、列），若落点为黑格则向右滑至首个白格，随后自左向右逐行循环将明文字母填入白格（触底回绕至首行）；\n" +
      "4. 纵列读出：按列序 $1..25$ 从首读列号 $N$ 起循环（$N, N+1, \\dots, 25, 1, \\dots, N-1$）自上而下提取已填白格字母，按 5 字母分组发报。历史规程中，首读列由发报时间分钟的各位和加上报文总字数的各位和，自起始列向右循环数出对应物理列所标列号确定。",
    usage:
      "六个参数：stencil 镂空网格（'.' 为开放白格、'#' 为遮蔽黑格，默认提供平衡 24×25 演示日钥表，可完全自定义任意尺寸网格）；" +
      "colOrder 列读出序（1..列数的排列）；startRow / startCol 起始行列（支持数字 1..24 / 1..25 或历史双字母坐标 aa..ee）；" +
      "readStart 首读列号（1..25）；minutes 可选发报分钟（0..59，填写后按历史分钟+字数各位和规程自动推导首读列）。\n\n" +
      "明文自动提取 A-Z 并大写，超过单张网格开放格容量（默认 240）时自动按完整网格分块处理；解密与加密使用相同参数即可严格互逆。",
    examples: [
      {
        in: "ANGRIFF MORGEN UM FUENF UHR BEI SONNENAUFGANG",
        param: "默认 24×25 演示网格、startRow=1、startCol=1、readStart=1",
        out: "EIGUG USMNA FARNM FNNRF GROUO UNNIF ABEGH EFNE",
        desc: "默认演示日钥下的 RS44 加密（39 字母，5 字母分组）",
      },
      {
        in: "EIGUG USMNA FARNM FNNRF GROUO UNNIF ABEGH EFNE",
        param: "默认参数，方向=解密",
        out: "ANGRIFFMORGENUMFUENFUHRBEISONNENAUFGANG",
        desc: "严格复原标准化明文字母流",
      },
      {
        in: "ANGRIFF MORGEN UM FUENF UHR BEI SONNENAUFGANG",
        param: "startRow=ba, startCol=cd, minutes=25（历史双字母坐标 + 分钟推导首读列）",
        out: "NNRUA GFUSH NUNEF NEROA INGGB MOGIM FEEUR NAFF",
        desc: "启用双字母坐标与分钟偏置（2+5+3+9=19 列偏置）后的输出",
      },
    ],
    formulas: [
      { tex: "\\Delta = S_{10}(m) + S_{10}(L), \\quad c_{\\text{first}} = (c_0 + \\Delta) \\bmod C", caption: "历史发报分钟 m 与报文长度 L 的各位数字和推导首读物理列（C=25）" },
      { tex: "N_k = ((N_0 - 1 + k) \\bmod C) + 1, \\quad k = 0, 1, \\dots, C - 1", caption: "从首读列号 N_0 起循环遍历全部 C 列读出密文" },
    ],
    tips: [
      "历史背景：RS44 源自德军在北非缴获的英军 Brigadier J. H. Tiltman 设计的 Cysquare 镂空表，1944 年 3 月取代双普莱费尔（Doppelkastenschlüssel）成为德军野战主力手工密码。",
      "破解难度：由于每条报文的起始格与首读列都动态变化，布莱切利园通常需要约 40 字母已知明文（crib）并耗时约两周才能破译，使其在战术层面几乎无法被实时利用。",
      "模板说明：真实德军 RS44 网格为每日一换的秘密日钥，无唯一固定标准表；本工具内置的 24×25 网格为严格满足每行 10 白格、每列 9–10 白格的平衡演示表，解 CTF 题时请填入题面给出的具体模板。",
      "参考来源：OKW《Schlüsselanleitung zum Rasterschlüssel 44》(1944)、Dirk Rijmenants《Rasterschlüssel 44》(https://www.ciphermachinesandcryptology.com/en/rs44.htm)、Wikipedia《Rasterschlüssel 44》。",
    ],
    aka: [
      "RS44",
      "RS 44",
      "Rasterschlüssel 44",
      "Rasterschlussel 44",
      "二战德军网格密码",
      "德军镂空模板密码",
      "24x25 镂空密码",
      "格栅换位密码",
      "Walter Fricke 密码",
      "Cysquare 密码",
      "RS44 加密",
      "RS44 解密",
      "rs44 cipher",
      "German stencil cipher",
    ],
  },

  m138a: {
    what: "M-138-A（美军信号兵团 / 美国海军代号 CSP-845，配 488 号字母集称 CSP-1088）——1935 至 1960 年代美国陆军、海军与国务院广泛使用的金属槽滑动纸条多表代换密码装置。",
    principle:
      "装置与加密机理：\n" +
      "1. M-138 是 M-94（海军 CSP-488）圆柱转轮密码的平铺纸条演进版：早期 M-138 铝框带 25 条滑槽，1938 年改进型 M-138-A / CSP-845 扩展至 30 条滑槽，每次按日钥从纸条全集中选取若干互异纸条按序插入槽位；\n" +
      "2. 每条纸条上连续两遍印有同一套 26 字母乱序排列（共 52 字母），使任意字母对齐基准列后，其右侧 1..25 列始终有完整字母可读；\n" +
      "3. 加密第 $i$ 个明文字母时，取第 $i \\bmod m$ 条装入纸条（$m$ 为选条数），找到明文字母位置 $x$，沿该纸条向右滑移固定列偏移 $d \\in [1, 25]$ 读出密文字母；解密时反向左移 $d$ 格还原。\n\n" +
      "官方纸条集说明：二战 100 条机密纸条全表未在公开资料完整释放，但美军官方档案明确记载 CSP-1088 即装配 488 号字母表集（B1..Z25 共 25 条，其中第 17 条 R17 以 ARMYOFTHEUS 开头）的 M-138-A 纸条板。本工具内置经 Crypto Museum 与 USS Pampanito 档案核验的全部 25 条官方 488 号纸条，同时支持粘贴任意自定义 26 字母或 52 字母双印纸条集（可超过 30 条）。",
    usage:
      "四个参数：order 纸条顺序（逗号分隔 1..N 编号或 B1..Z25 标签，不可重复）；offset 滑动列偏移（1..25 整数，默认 5）；" +
      "strips 纸条字母表（每行一条 26 字母排列，亦兼容前导编号如 '01:' 或 52 字母双印格式，默认即美军官方 488 号 25 条）；" +
      "group5 控制加密输出是否按 5 字母分组。\n\n" +
      "输入明文提取 A-Z 并大写，密文解码自动忽略空白，与相同纸条集、顺序和偏移严格互逆。",
    examples: [
      {
        in: "ATTACK AT DAWN SEND REINFORCEMENTS",
        param: "默认 488 号 25 条正序 1..25、offset=5",
        out: "GVDIEAZHIDCGOSWPTPKDDVURAZKRZZ",
        desc: "30 字母明文（超出 25 条后按循环块复用槽位）",
      },
      {
        in: "GVDIEAZHIDCGOSWPTPKDDVURAZKRZZ",
        param: "默认参数，方向=解密",
        out: "ATTACKATDAWNSENDREINFORCEMENTS",
        desc: "按同偏移反向还原全部 30 个字母",
      },
      {
        in: "MEET AT HARBOR PIER SEVEN",
        param: "order=17,4,12,1,25,8,19,3,14,22、offset=11、group5=true",
        out: "XMCNL KPHVP PZOQH IJQEX U",
        desc: "自选 10 条子集重排 + 列偏移 11 + 5 字母电报分组",
      },
    ],
    formulas: [
      { tex: "C_i = S_{k(i)}\\bigl((\\operatorname{idx}_{S_{k(i)}}(P_i) + d) \\bmod 26\\bigr), \\quad k(i) = \\text{order}[i \\bmod m]", caption: "M-138-A 滑条代换加密（偏移 d ∈ [1, 25]）" },
      { tex: "P_i = S_{k(i)}\\bigl((\\operatorname{idx}_{S_{k(i)}}(C_i) - d + 26) \\bmod 26\\bigr)", caption: "M-138-A 逆向解密" },
    ],
    tips: [
      "与杰斐逊轮盘（Jefferson / M-94）的关系：M-138-A 在数学上同属多轮/多条滑动列代换，但物理上以可自由抽换的平面纸条取代固定轴圆盘，密钥空间更大且更便携。",
      "第 17 条官方纸条（R17）是密码史彩蛋：其前 11 个字母直接拼出 ARMY OF THE US（ARMYOFTHEUSZJXDPCWGQIBKLNV）。",
      "历史弱点：若通信方长期复用同一纸条序且选用固定偏移，攻击者可对同位置密文做多表重合与爬山法恢复；因此实战规程要求每 25/30 字母块随机更换列偏移并在同深度报文中避免重用纸条序。",
      "参考来源：Crypto Museum (https://www.cryptomuseum.com/crypto/usa/m94/ 与 .../m138/)、USS Pampanito Archives (https://maritime.org/tech/csp845.htm 与 csp488.htm)、Wikipedia (M-138-A / M-94)。",
    ],
    aka: [
      "M-138-A",
      "M-138",
      "M138A",
      "M138",
      "CSP-845",
      "CSP-1088",
      "CSP-488",
      "M-94",
      "美军纸条密码",
      "纸条密码装置",
      "strip cipher",
      "US Army strip cipher",
      "滑条密码",
      "488 号字母集",
    ],
  },

  kryha: {
    what: "Kryha 机械步进密码盘（Standard / Liliput）——乌克兰裔发明家 Alexander von Kryha 于 1924 年推出的发条驱动同心双环密码机，通过不规则多扇区控制轮驱动内环周期性变步长旋转。",
    principle:
      "机械与数学机理：\n" +
      "1. 机身核心为内外两圈各含 26 枚可插拔字母片（支持任意 26 字母乱序）的同心环：外环读明文、内环读密文；\n" +
      "2. 每加密一个字母后按下前部杠杆（Liliput 怀表版为顶部按钮），发条经内部控制轮驱动内环逆时针步进一段可变位移；\n" +
      "3. 早期 Kryha Standard 采用固定 17 扇区齿轮（各扇区实齿数为 3,2,3,1,2,3,2,4,2,6,1,2,1,3,2,1,5，外加机械间隙固定偏置 +4），公开文献记录的实效 17 步进序列为 [7,6,7,5,6,7,6,8,6,10,5,6,5,7,6,5,9]；\n" +
      "4. 控制轮每转完一圈（17 步）累计位移 $\\sum s_j = 111 \\equiv 7 \\pmod{26}$，因 $\\gcd(111, 26) = 1$，需旋转满 26 圈才回到初始相对位置，故完整多表周期为 $17 \\times 26 = 442$。后期改良版（Standard 后期与 Liliput 通用轮）改用 52 孔可调螺钉盘，用户可通过拧入/旋出螺钉自定义扇区步进序列，周期最高可达 $52 \\times 26 = 1352$。",
    usage:
      "六个参数：outer 外环 26 字母排列（明文环）；inner 内环 26 字母排列（密文环）；" +
      "sectors 控制轮扇区步进表（逗号分隔 1..25 整数，默认即经典 17 扇区序列，修改可模拟 52 孔可调螺钉盘或自定义控制轮）；" +
      "startShift 初始环位偏移（0..25）；startSector 起始扇区（1 起）；stepBefore 勾选则改为先步进再代换（默认为标准代换后步进）。\n\n" +
      "A-Z 字母按当前环位代换并推进步进轮，空格与标点原样透传且不触发步进；相同参数下加密与解密严格互逆。",
    examples: [
      {
        in: "ATTACK AT DAWN",
        param: "默认标准 A-Z 双环 + 经典 17 扇区控制轮、startShift=0",
        out: "AAGUBP ML DGMI",
        desc: "标准 Kryha 17 扇区步进加密（空格透传不步进）",
      },
      {
        in: "AAAAAAAAAAAAAAAAAA",
        param: "默认参数（18 个 A，验证 17 扇区一圈总位移 111 ≡ 7 mod 26）",
        out: "AHNUZFMSAGQVBGNTYH",
        desc: "第 1 位 A(偏移 0) 与第 18 位 H(偏移 7) 验证 17 步后净步进 +7",
      },
      {
        in: "SECRET DISPATCH",
        param: "outer=BISMARCKDEFGHJLNOPQTUVWXYZ, inner=FALSCHIRMBDEGJKNOPQTUVWXYZ",
        out: "LOTZMY UTLXUKRQ",
        desc: "使用历史德方关键词环（BISMARCK / FALLSCHIRM）的密文输出",
      },
    ],
    formulas: [
      { tex: "C_i = \\text{inner}\\bigl((\\operatorname{idx}_{\\text{outer}}(P_i) + \\sigma_i) \\bmod 26\\bigr), \\quad \\sigma_{i+1} = (\\sigma_i + s_{(i + r_0) \\bmod K}) \\bmod 26", caption: "Kryha 同心双环代换与扇区累计步进" },
      { tex: "T = K \\cdot \\frac{26}{\\gcd\\bigl(\\sum_{j=0}^{K-1} s_j,\\, 26\\bigr)} = 17 \\times 26 = 442", caption: "完整多表周期（标准 17 扇区总和 111 与 26 互素）" },
    ],
    tips: [
      "密码史名场面：尽管 Kryha 曾被大量宣传为「不可破译」，1933 年美国陆军密码大师 William F. Friedman 率团队仅用 2 小时 41 分钟即手工破译了一条 1135 字母测试密文（Lambros Callimahos 专文《Q.E.D. — 2 Hours, 41 Minutes》详述）。",
      "结构弱点：步进序列虽然不规则，但仍具严格周期 $K$ 与固定的每圈净位移（渐进移位密码结构），将密文按周期 $K$ 分列后每列呈现固定步长的渐进单表关系，极易被统计重合分析击破。",
      "Standard 与 Liliput 互通：怀表大小的 Kryha Liliput 与桌面版 Kryha Standard 在相同环字母与扇区配置下算法完全一致，双方密文可直接互通加解密。",
      "参考来源：NSA / Friedman & Callimahos《Military Cryptanalytics Part III》、John Savard《The Kryha Cryptograph》(http://www.quadibloc.com/crypto/ro0205.htm)、Crypto Museum (https://www.cryptomuseum.com/crypto/kryha/) 与 Cryptologia。",
    ],
    aka: [
      "Kryha",
      "Kryha 密码机",
      "Kryha Standard",
      "Kryha Liliput",
      "克里哈密码",
      "克里哈密码盘",
      "机械步进密码盘",
      "17 扇区密码轮",
      "52 孔步进轮",
      "Alexander von Kryha",
      "Kryha cipher",
      "Kryha cryptograph",
      "Friedman 2 hours 41 minutes",
      "stepping disk cipher",
    ],
  },
};
