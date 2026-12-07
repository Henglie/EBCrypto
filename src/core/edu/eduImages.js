/*
 * eduImages.js — op 科普卡对照图映射（opId → 图鉴对照图）。
 *
 * 定位：图鉴（public/codeimages/）里有一批「能被本箱某个 op 自动解析」的编码对照图
 * （猪圈/培根/盲文/波利比奥斯/敲击码/ADFGX/摩斯变体…）。把这些图挂到对应 op 的
 * 科普卡，用户在解码页就能直接看到字形/坐标对照表，不必翻图鉴。
 *
 * 为什么独立成表（不塞进 eduContent 分片）：
 * eduContent 的 Object.assign 是**浅合并**，同 opId 后一个分片对象会**整个覆盖**前者。
 * 若把 image 塞进新分片，会连带覆盖掉该 op 已有的 {what/principle/examples...}。
 * 故图片映射独立维护，renderEduCard 单独查本表叠加渲染，零覆盖风险、零耦合。
 *
 * 契约：export default { [opId]: { src, cap } | Array<{src,cap}> }。
 * src 相对 index.html 的图片路径（public/codeimages/xxx）
 * cap 图注（中文，说明这张图是什么）
 * 一个 op 可挂多张图（如 morse 有圆形/山形两种变体图）→ 用数组。
 *
 * 红线：纯数据，无 import、无副作用。只填 registry 真实存在的 opId + 图鉴真实存在的文件。
 * polybius/tapcode/adfgx/adfgvx 四张 svg 为本箱自制（公共领域古典密码规则表）。
 * american-morse/morse-rhythm/wabun/futhark/counting-rods/alien-alphabet/chuck-unary/
 * cardan-grille/tadpole/wingdings-zapf 十张 svg 亦为本箱自制（公共领域码表/规则图，
 * 算筹棍形纯几何绘制不依赖字体；来源与许可逐图见 sources 台账）。
 * baudot/decabit/pollux/morbit/straddle-checkerboard 五张 svg 同为自制（表值取自本工具
 * op 实跑，逐槽核对 363/0；来源与许可随图登记于 sources.md）。
 */
export default {
"dcode-extras-2026-10/sym-klingon": [{"src":"public/codeimages/source-symbols/extended/klingon-language-complete-table-0.png","cap":"pIqaD 原始字母图（标准转写 I；本地旧接口为 i）。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/sym-kaktovik-uni": [{"src":"public/codeimages/source-symbols/extended/kaktovik-numerals-complete-table-0.png","cap":"Kaktovik 0..19 原始图形对照；字形列可读，Unicode列依源站字体。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/sym-braille-gs8": [{"src":"public/codeimages/source-symbols/extended/gs8-braille-code-complete-table-0.png","cap":"GS8 标准字母原表；与旧版兼容映射不同，详见正文。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/sym-altcodes": [{"src":"public/codeimages/source-symbols/extended/alt-codes-converter-table-0.png","cap":"原站图形控制字符表（CP850低位）；本地CP437高位不由此表覆盖。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/d1-albhed": [{"src":"public/codeimages/source-symbols/extended/langage-al-bhed-final-fantasy-complete-table-0.png","cap":"Al Bhed 原始大/小写字形；本地输出拉丁替换文字。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"},{"src":"public/codeimages/source-symbols/extended/langage-al-bhed-final-fantasy-complete-table-1.png","cap":"Al Bhed 原始大/小写字形；本地输出拉丁替换文字。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/d1-code-claw": [{"src":"public/codeimages/source-symbols/extended/code-griffe-gregor-complete-table-0.png","cap":"Gregor 传输树原表；爪之密码字母替换在此表示之前执行。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/d1-rank-anchor": [{"src":"public/codeimages/source-symbols/extended/code-k7-cassette-complete-table-0.png","cap":"K7 原站字母秩表；适用于 anchor=K,value=7,scheme=cyclic。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/d1-greek-rank": [{"src":"public/codeimages/source-symbols/extended/rang-alphabet-grec-complete-table-0.png","cap":"希腊字母1..24原站序号表。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/d1-cv-rank": [{"src":"public/codeimages/source-symbols/extended/chiffre-rang-consonnes-voyelles-complete-table-0.png","cap":"辅音/元音原站序号表；Y归入元音是此表约定。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"},{"src":"public/codeimages/source-symbols/extended/chiffre-rang-consonnes-voyelles-complete-table-1.png","cap":"辅音/元音原站序号表；Y归入元音是此表约定。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/d1-prime-subst": [{"src":"public/codeimages/source-symbols/extended/substitution-nombres-premiers-complete-table-0.png","cap":"前26个素数与A..Z原站对照。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/d1-mirror-digits": [{"src":"public/codeimages/source-symbols/extended/chiffres-miroir-complete-table-0.png","cap":"真正镜像数字的左右拼合原图；不等同本地旧数字互换。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/d1-tomtom": [{"src":"public/codeimages/source-symbols/extended/code-tom-tom-complete-table-0.png","cap":"Hayden Tom-Tom 原站斜杠字母表；应保留分隔。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/d1-naknak": [{"src":"public/codeimages/source-symbols/extended/code-nak-nak-complete-table-0.png","cap":"Nak-Nak 原站16项半字节表；大小写与标点有意义。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/d1-scream": [{"src":"public/codeimages/source-symbols/extended/code-cris-xkcd-complete-table-0.png","cap":"Scream 原站变音符A字母表；多码位构成一个符号。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/d1-mac-option": [{"src":"public/codeimages/source-symbols/extended/code-touche-option-mac-complete-table-0.png","cap":"Option 原站93对字符表；四组大小写共享结果。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/d1-tictactoe": [{"src":"public/codeimages/source-symbols/extended/tic-tac-toe-source-table-0.png","cap":"Tic-Tac-Toe 原站26格位图符；第27空格未设字母。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
"dcode-extras-2026-10/sym-pigpen": [{"src":"public/codeimages/source-symbols/pigpen/source-alphabet.png","cap":"Pigpen 经典原表；旧扩展W..Z的V袋并非本图。dCode.fr · CC-BY（未注明版本），原网页表格截图，未重绘。"}],
  "dcode-extras-2026-10/d3-letterboxed": {"src":"public/codeimages/source-games/letterboxed-source-layout.png","cap":"dCode.fr 原站Letter Boxed四边字母示例，原网页表格截图；只解释边归属，不是本地可点击棋盘。CC-BY（未注明版本）。"},
  "dcode-extras-2026-10/d3-card": {"src":"public/codeimages/source-games/cards-source-figures.png","cap":"dCode.fr 原站十二张法式人物牌与人物名表截图，保留法文与真实牌图，未重绘。人物身份是传统约定，不适用于所有牌式；CC-BY（未注明版本）。"},
  "dcode-extras-2026-10/e3-fillapix": {"src":"public/codeimages/source-games/fillapix-source-example.png","cap":"dCode.fr 原站截图：Fill-A-Pix 3×3线索及解，计数包含中心。原图未重绘；CC-BY（原页未注明版本）。"},
  "dcode-extras-2026-10/e3-tectonic": {"src":"public/codeimages/source-games/tectonic-source-example.png","cap":"dCode.fr 原站Tectonic示意图截图，展示数字与区域边界。标准不含正交非连续附加约束；CC-BY（原页未注明版本）。"},
  "dcode-extras-2026-10/game-set": {"src":"public/codeimages/source-games/set-rule-examples.png","cap":"dCode.fr 原站截图：上组三牌构成 SET，下组不构成；每个属性须全同或全异。原图未重绘，法文保留；CC-BY（原页未注明版本）。"},
  "dcode-extras-2026-10/game-kakuro": {"src":"public/codeimages/source-games/kakuro-two-digit-sums.png","cap":"dCode.fr 原站两数字组合表；这是局部数字段参考，不是完整 Kakuro 棋盘。原表未重绘；CC-BY（原页未注明版本）。"},
  dancingMen: {"src":"public/codeimages/source-symbols/dancing-men/source-alphabet.png","cap":"跳舞小人补全字母表（原站截图）；dCode.fr · CC-BY，原网页表格截图，未重绘。"},
  bacon: { src: "public/codeimages/bacon.png", cap: "培根密码 A/B 五位字母对照表" },
  braille: { src: "public/codeimages/braille.png", cap: "盲文 6 点位 ↔ 字母对照表" },
  color: { src: "public/codeimages/color.webp", cap: "颜色编码对照" },
  dna: { src: "public/codeimages/dna.webp", cap: "DNA 碱基密码子 ↔ 字母对照表" },
  foursquare: { src: "public/codeimages/foursquare.webp", cap: "四方密码 4 格方阵示意" },
  pigpen: {"src":"public/codeimages/source-symbols/pigpen/source-alphabet.png","cap":"猪圈经典字母表（原站截图）；dCode.fr · CC-BY，原网页表格截图，未重绘。"},
  semaphore: {"src":"public/codeimages/source-symbols/semaphore/source-alphabet.png","cap":"旗语正面字母表（原站截图）；dCode.fr · CC-BY，原网页表格截图，未重绘。"},
  polybius: { src: "public/codeimages/polybius.svg", cap: "波利比奥斯 5×5 方阵（字母→行列坐标）" },
  adfgx: { src: "public/codeimages/adfgx.svg", cap: "ADFGX 5×5 密码表（字母→双码 A/D/F/G/X）" },
  adfgvx: { src: "public/codeimages/adfgvx.svg", cap: "ADFGVX 6×6 密码表（26 字母+10 数字→双码 A/D/F/G/V/X）" },
  tapCode: { src: "public/codeimages/tapcode.svg", cap: "敲击码 5×5 表（行敲击·停顿·列敲击）" },
  morse: [
    { src: "public/codeimages/morseircle.webp", cap: "圆形摩尔斯对照盘" },
    { src: "public/codeimages/morsemountain.webp", cap: "山形摩尔斯对照图" },
  ],
  americanMorse: { src: "public/codeimages/american-morse.svg", cap: "美式摩斯码对照表（.点 -划 _长划，码内空格=内部间隔）" },
  morseRhythm: { src: "public/codeimages/morse-rhythm.svg", cap: "摩斯点划符号变体规范化对照（·−↔.-）" },
  wabun: { src: "public/codeimages/wabun.svg", cap: "和文摩尔斯标准表（片假名/记号 ↔ 点划）" },
  futhark: { src: "public/codeimages/futhark.svg", cap: "卢恩符文对照表（elder 24 符 + younger 16 符 + 解码变体）" },
  countingRods: { src: "public/codeimages/counting-rods.svg", cap: "算筹纵横两式对照（一纵十横：个位纵式、十位横式）" },
  alienAlphabet: { src: "public/codeimages/alien-alphabet.svg", cap: "外星字母 26 符对照表（Unicode 档，dCode 表）" },
  chuckUnary: { src: "public/codeimages/chuck-unary.svg", cap: "Chuck Norris 一元码规则图（位流→游程→0/00 组）" },
  cardanGrille: { src: "public/codeimages/cardan-grille.svg", cap: "卡丹格掩模原理（X 实格 _ 孔，孔位取字）" },
  tadpole: { src: "public/codeimages/tadpole.svg", cap: "蝌蚪文 16 符 ↔ 十六进制 nibble 对照表" },
  wingdings: { src: "public/codeimages/wingdings-zapf.svg", cap: "Zapf Dingbats 编码表（wingdings op zapf 档 0x21-0x7E）" },
  baudot: { src: "public/codeimages/baudot.svg", cap: "博多码对照表（ITA2/ITA1 字母+数字，5 位码）" },
  decabit: { src: "public/codeimages/decabit.svg", cap: "Decabit 脉冲码表（值 0-126 ↔ 10 位 +/− 串）" },
  pollux: { src: "public/codeimages/pollux.svg", cap: "Pollux 密码符号映射（点/划/分隔 三组符号集）" },
  morbit: { src: "public/codeimages/morbit.svg", cap: "Morbit 密码符号对 ↔ 数字对照（9 字符密钥定秩）" },
  straddleCheckerboard: { src: "public/codeimages/straddle-checkerboard.svg", cap: "跨棋盘密码 3×10 棋盘（首行 8 高频字母 + 两空列前缀）" },
  scoutStick: [{"src":"public/codeimages/source-symbols/scout-stick/classic-chart.png","cap":"原图：dCode.fr · CC-BY · Code Chinois 经典图"},{"src":"public/codeimages/source-symbols/scout-stick/samurai-chart.png","cap":"原图：dCode.fr · CC-BY · Samurai 变体原图（含大小写书写形）"}],
};
