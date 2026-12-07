/*
 * edu-classic-machines.js — PURPLE / NEMA / SG-41 / Hebern / CX-52 科普卡
 */
export default {
  purple: {
    what: "PURPLE（日本九七式欧文印字机 / Angōki Taipu B）是二战日本外务省最高级别外交密码机（1939–1945），采用电话步进开关而非转子实现多表置换，补齐二战五大经典密码机版图。",
    principle:
      "与 Enigma 等转轮机不同，PURPLE 用插线板把 26 个字母分成「六路（Sixes，默认元音 `AEIOUY`）」和「二十路（Twenties，其余 20 字母）」两条完全隔离的通道：六路字母永远只能映成六路字母，二十路只能映成二十路。\n\n" +
      "六路通道经 1 级 25 位步进开关，周期 25；二十路通道串联 3 级 25 位步进开关（加密经 1→2→3，解密经 3→2→1），总状态周期为 $25^3 = 15625$。\n\n" +
      "每处理完一个字母，六路开关固定步进 1 格，二十路 3 个开关中仅 1 个按「快/中/慢」规则步进：平时快开关步进；六路到 25 位时改由中开关步进；若六路在 24 位且中开关在 25 位，则改由慢开关步进。因通道方向相反，加密与解密分向且不自反。",
    usage:
      "`switches` 填开关初始位与快慢顺序，支持美军 SIS 记法 `六路-二十1,二十2,二十3-快中`（如 `9-1,24,6-23`）或 `六路-二十1-二十2-二十3-运动号`（`1` 到 `6`，如 `9-1-24-6-4`）；`plugboard` 填 26 字母置换（前 6 位进六路、后 20 位进二十路）。加密点 encode，解密点 decode。",
    examples: [
      {
        in: "ZTXODNWKCCMAVNZXYWEETUQTCIMNVEUVIWBLUAXRRTLVA",
        param: "decode，switches=9-1,24,6-23，plugboard=NOKTYUXEQLHBRMPDICJASVWGZF",
        out: "FOVTATAKIDASINIMUIMINOMOXIWOIRUBESIFYXXFCKZZR",
        desc: "1941 年 12 月 6 日珍珠港十四段外交电文第 1 段真实截获开头",
      },
      {
        in: "HELLO WORLD",
        param: "encode，默认开关 1-1,1,1-12 与标准元音六路 AEIOUY...",
        out: "FOMPO ZIXQS",
        desc: "默认参数加密示例（元音映元音、辅音映辅音）",
      },
      {
        in: "FOMPO ZIXQS",
        param: "decode，默认开关 1-1,1,1-12 与默认插线板",
        out: "HELLO WORLD",
        desc: "同密钥反向解密还原",
      },
    ],
    tips: [
      "PURPLE 本身没有反射器，字母可以加密成自身，但因相邻开关位置无重复接线，连续两个相同明文字母绝不会得到相同密文字母。",
      "6-20 通道隔离是美军 SIS（William Friedman / Frank Rowlett / Genevieve Grotjan）攻破 PURPLE 的核心突破口。",
      "加密与解密必须分别使用 encode 与 decode；若方向点反，即使参数全对也无法还原。",
    ],
    aka: [
      "PURPLE",
      "PURPLE 密码机",
      "紫密",
      "九七式欧文印字机",
      "97式欧文印字机",
      "Type 97",
      "Angooki Taipu B",
      "日本外交密码机",
      "珍珠港密码",
      "PURPLE cipher",
      "PURPLE machine",
      "六路二十路步进开关",
      "九七式暗号机",
    ],
  },

  nema: {
    what: "NEMA（Neue Maschine Model 45 / T-D）是瑞士军方为替代被破译的 Enigma-K 而研制的十轮机电密码机（1945–1992），采用 4 个电接触轮、1 个可动反射器与 5 个独立机械驱动轮。",
    principle:
      "NEMA 把「电信号置换」与「机械步进控制」完全解耦：轴上自左向右共 10 个轮子，依次为可动反射器 `UKW`、4 组「驱动轮+接触轮」（`S1-C1` 到 `S4-C4`）以及最右侧的红色入口驱动轮 `ETW`（战备型 `22/1`，训练型 `23/2`）。\n\n" +
      "按键后先完成机械步进再接通电路：两位编号驱动盘在窗口位偏移 $+16 \\pmod{26}$ 处读取缺口，右侧单数编号 `N0` 在 $+17 \\pmod{26}$ 处控制二级传动 `T2`。`S1/S3/S5` 每次必动，`S2/S4` 仅在 `N0` 缺口有效时动；每个电接触轮与 `UKW` 仅在右侧相邻驱动轮转动且缺口为 `1` 时同步逆向步进（`A → Z → Y`），整机精确周期为 $26^3 = 17576$。\n\n" +
      "电路路径为 `ETW → C4 → C3 → C2 → C1 → UKW → C1⁻¹ → C2⁻¹ → C3⁻¹ → C4⁻¹ → ETW⁻¹`，因含可动反射器，整机完全自反且无不动点。",
    usage:
      "`model` 选战备型 `war`（红轮 `22/1`，可选接触轮 `A-F`、驱动轮 `12-15/17/18`）或训练型 `training`（红轮 `23/2`，驱动轮 `16/19/20/21`）；`rotors` 按左→右填 4 组 `驱动轮-接触轮`；`key` 填 10 位初始轮位字母。加密与解密同操作（自反）。",
    examples: [
      {
        in: "DAYIOQRBLF",
        param: "war，rotors=12-A 13-B 14-C 15-D，key=CRYPTOGRAP",
        out: "AICUGKXOSY",
        desc: "瑞士战备型 NEMA 真机报头消息密钥派生示例",
      },
      {
        in: "BRIDGEYQRZXDESTROYED",
        param: "war，rotors=12-A 13-B 14-C 15-D，key=AICUGKXOSY",
        out: "DNOQOTBKXBCNMKBCMWTX",
        desc: "使用派生消息密钥加密正文（Y=切数字、QRZ=146、X=切字母）",
      },
      {
        in: "HELLOWORLD",
        param: "training，rotors=16-A 19-B 20-C 21-D，key=AAAAAAAAAA",
        out: "WCZJYYKKIR",
        desc: "瑞士训练型 Schulmaschine 示例",
      },
    ],
    tips: [
      "NEMA 与 Enigma 一样因为使用反射器而完全自反，同时也保留了「任意字母绝不会被加密为自身」的特性。",
      "NEMA 轮子是逆字母序步进（A → Z → Y），不是顺字母序，排查轮位差异时切勿混淆方向。",
      "战备型（K-Mob）与训练型（Schulmaschine）的 `A-D` 接触轮与 `UKW/ETW` 接线相同，差异在于机械驱动轮组与红轮 `22/1` vs `23/2`。",
    ],
    aka: [
      "NEMA",
      "NEMA 密码机",
      "Neue Maschine",
      "NEMA Model 45",
      "瑞士十轮密码机",
      "瑞士军用密码机",
      "T-D 密码机",
      "Tastendrücker",
      "Zellweger NEMA",
      "NEMA cipher",
      "NEMA machine",
      "瑞士 NEMA",
      "可动反射器密码机",
    ],
  },

  sg41: {
    what: "SG-41（Schlüsselgerät 41，绰号「希特勒磨坊 / Hitlermühle」）是二战德国 Fritz Menzer 设计的六针轮机械流密码机（1941–1945），原定接替 Enigma，因不规则相互步进与第 6 轮取反机制令盟军战时未能攻破。",
    principle:
      "SG-41 设有 6 个不可互换的固定针轮，齿数依次为 `25, 25, 23, 23, 24, 24`（共 144 根可调引脚）。每次摇动曲柄旋转 $360^\\circ$ 依次完成四个步进阶段：\n\n" +
      "1. 加密前在窗口位 $-5$ 处锁存各轮引脚：若第 6 轮引脚为 `1`，则阶段 I 由各活跃轮 `1-5` 并行推动右侧邻轮步进 1 格，随后阶段 II 全部 6 轮齐步进 1 格；\n" +
      "2. 在窗口位 $+8$ 处读取引脚并按固定权重 `1, 2, 4, 8, 10` 求和得位移 $K \\in [0, 25]$；若第 6 轮 $+8$ 引脚为 `1`，则对前 5 位按位取反（等价于 $25 - K$）；\n" +
      "3. 经 Wanderer 四环对偶印字头（外环 `1/4` 与内环 `2/3` 互逆偏置）完成自反替换；\n" +
      "4. 加密后重新在 $-5$ 处锁存，执行阶段 III（相邻右推）与阶段 IV（全轮步进 1 格）。",
    usage:
      "`pins` 按 6 行填入 0/1 比特串（长度严格为 `25/25/23/23/24/24`，默认已预置实机复原测试引脚表）；`start` 填 6 轮起始刻度（轮 1-2 为 `A-Z` 缺 `J`，轮 3-4 为 `A-X` 缺 `J`，轮 5 为 `01-24`，轮 6 为刻度 `00, 02, 05, ..., 57` 或 `#1`–`#24`）。加密与解密同操作（自反）。",
    examples: [
      {
        in: "SCHLUESSELGERAETVIEREINSWANDERER",
        param: "默认复原实机引脚表，start=A B C D 01 00",
        out: "IHEPLRETQSDSNDCWHPIVVGLYMHOWSJQS",
        desc: "Crypto Museum 实机复原官方 32 字符标准测试向量",
      },
      {
        in: "IHEPLRETQSDSNDCWHPIVVGLYMHOWSJQS",
        param: "decode，相同默认引脚表与 start=A B C D 01 00",
        out: "SCHLUESSELGERAETVIEREINSWANDERER",
        desc: "四环印字头自反解密还原原文",
      },
    ],
    tips: [
      "SG-41 的针轮不会倒转；早期文献传言「轮子会倒转」其实是第 6 轮取反特征造成的错觉。",
      "因步进采样在 $-5$ 位、密钥流采样在 $+8$ 位，且单次循环最多触发 4 相步进，每轮可能前进 1 到 4 格。",
      "实机键盘上红色 `J` 键用于代表空格，但密文输出含完整 26 字母；本工具默认保留 26 字母无损双向加解密。",
    ],
    aka: [
      "SG-41",
      "SG41",
      "Schlüsselgerät 41",
      "Schluesselgeraet 41",
      "希特勒磨坊",
      "Hitlermühle",
      "Hitler Mill",
      "Fritz Menzer",
      "德国六轮密码机",
      "SG-41 密码机",
      "Wanderer SG-41",
      "六针轮流密码机",
      "门策尔密码机",
    ],
  },

  hebern: {
    what: "Hebern 转子密码机是美国发明家 Edward H. Hebern 于 1917/1921 年研制的世界第一台电动转子密码机，奠定了 20 世纪所有机电转轮密码机的基础结构。",
    principle:
      "Hebern 采用无反射器的单向直通电路：每个转子两侧各有 26 个金属触点并以内部交叉导线实现 26 字母置换 $\\pi_i$。设第 $i$ 个转子当前位置为 $p_i \\in [0, 25]$，加密时电流依次穿过第 $1$ 到第 $N$ 个转子，单轮映射为 $y = (\\pi_i((x + p_i) \\bmod 26) - p_i) \\bmod 26$。\n\n" +
      "每加密一个字母后，转子组按 26 进制里程表步进（第 1 轮每字符步进 1 格，满 26 进位推动下一轮），周期为 $26^N$。\n\n" +
      "由于没有反射器，早期单轮机解密需把转子物理拆下反面装回，多轮机则通过加解密拨动开关让电流沿逆置换 $\\pi_N^{-1} \\to \\dots \\to \\pi_1^{-1}$ 反向流回，因此加密与解密分向、不自反。",
    usage:
      "`preset` 可选经典单轮基准 `1-rotor`（接线 `UWYGADFPVZBECKMTHXSLRINQOJ`）、三轮 `3-rotor`、五轮 `5-rotor`（采用公开 ACA 间隔法 5 转子接线）或自定义 `custom`；`key` 填初始轮位字母；`custom` 模式下在 `rotors` 中每行填写一个 26 字母置换。加密点 encode，解密点 decode。",
    examples: [
      {
        in: "AAAA",
        param: "encode，preset=1-rotor，key=A",
        out: "UVWD",
        desc: "单转子逐字符步进演示（位移 0/1/2/3）",
      },
      {
        in: "HELLOWORLD",
        param: "encode，preset=1-rotor，key=A",
        out: "PCIJORLHDT",
        desc: "单转子经典基准接线加密",
      },
      {
        in: "HELLOWORLD",
        param: "encode，preset=5-rotor，key=HEBER",
        out: "TTOWOIUBYK",
        desc: "五转子 Super Code 里程表加密",
      },
    ],
    tips: [
      "Hebern 无反射器，因此明文字母可以映射到自身，且加密和解密必须分别选择 encode / decode。",
      "1920 年代美军密码学家 William F. Friedman 利用单轮与固定里程表步进的可预测性攻破了早期 Hebern 样机，但这一转子概念直接催生了后来的 SIGABA。",
      "商业 Hebern 机器允许用户定制转子接线，并没有唯一出厂固定接线表；需要对齐特定题目时请切换到 `custom` 模式填入题面转子。",
    ],
    aka: [
      "Hebern",
      "Hebern 转子密码机",
      "赫伯恩密码机",
      "赫伯恩转子机",
      "Hebern Rotor Machine",
      "Hebern Electric Code",
      "Edward Hebern",
      "第一台转子密码机",
      "电动转子密码机",
      "单转子密码机",
      "五转子密码机",
      "Hebern Super Code",
      "无反射器转轮密码",
    ],
  },

  cx52: {
    what: "Hagelin C-52 / CX-52 是 Boris Hagelin（Crypto AG）于 1952 年推出的战后旗舰六针轮机械密码机，作为 M-209 的继任者，以 12 选 6 可换针轮与 32 杆不规则步进转鼓风靡冷战时期 60 余国。",
    principle:
      "CX-52 由 6 个可替换针轮（从官方 12 轮集合 `25, 26, 29, 31, 34, 37, 38, 41, 42, 43, 46, 47` 中任选 6 个，经典互素组为 `29, 31, 37, 41, 43, 47`）与 32 根滑动杆组成。\n\n" +
      "每轮循环开始时，6 根导臂锁存当前活跃引脚状态：前 27 根加密杆（Cipher Bars）只要其上任一凸耳（lug）碰到活跃导臂就向左滑动并贡献 $+1$ 位移，累计得密钥位移 $K \\in [0, 27]$，经双环对偶印字轮按自反 Beaufort 公式 $c = (K + \\text{slide} - p) \\bmod 26$ 输出密文字母。\n\n" +
      "后 5 根步进杆（Stepping Bars）在 `cx52` 模式下驱动轮 2–6 不规则步进（轮 1 恒步进 1 格；默认阶梯凸耳 `1 / 1-2 / 1-2-3 / 1-2-3-4 / 1-2-3-4-5` 让任意较左活跃轮带动更右各轮步进），极大拉长并打乱周期；切换为 `c52` 模式则退化为全 6 轮规则同步步进。",
    usage:
      "`mode` 选 `cx52`（不规则步进）或 `c52`（规则步进）；`wheels` 填 6 个官方集合内的轮齿数；`pins` 按 6 行填对应长度的 0/1 引脚；`lugs` 支持 6 轮计数简写（默认 Rijmenants 覆盖全部 26 余数的 `13 7 3 2 1 1`，总和 $\\le 27$）或逐杆 `a-b` 写法；`stepBars` 填 5 根步进杆凸耳；`start` 填 6 个 1-based 初始轮位；`slide` 为印字轮偏移 `0-25`。加密与解密自反同操作。",
    examples: [
      {
        in: "HELLO WORLD",
        param: "cx52 不规则步进，默认 29/31/37/41/43/47 轮与 13 7 3 2 1 1 凸耳",
        out: "KJLEA LKTND",
        desc: "CX-52 不规则步进 Beaufort 加密",
      },
      {
        in: "HELLO WORLD",
        param: "c52 规则步进，其余参数同默认",
        out: "KJELA EDTND",
        desc: "对比 C-52 规则步进（第 3 字符起与 CX-52 分叉）",
      },
      {
        in: "KJLEA LKTND",
        param: "decode，cx52 默认参数",
        out: "HELLO WORLD",
        desc: "Beaufort 自反解密还原原文",
      },
    ],
    tips: [
      "CX-52 与 M-209 同属 Beaufort 自反结构，但把 27 杆扩充到 32 杆并新增 5 根不规则步进杆与印字轮偏移 `slide`。",
      "合法 lug 计数（如 `13 7 3 2 1 1`）应保证 64 种引脚组合模 26 覆盖 `0-25` 全部 26 个余数，避免位移分布出现空洞。",
      "每轮引脚建议约 50% 有效且连续相同位不超过 3 个；不同客户实机的引脚、凸耳与印字轮偏移均为每日密钥材料，无单一固定出厂表。",
    ],
    aka: [
      "CX-52",
      "C-52",
      "CX52",
      "C52",
      "Hagelin CX-52",
      "Hagelin C-52",
      "哈格林 CX-52",
      "哈格林密码机",
      "Crypto AG CX-52",
      "BC-52",
      "BCX-52",
      "CX-52M",
      "六轮可变步进密码机",
    ],
  },
};
