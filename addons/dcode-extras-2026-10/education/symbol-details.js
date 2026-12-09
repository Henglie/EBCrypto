// Alphabet definitions, original-source distinctions and literal examples.
const ex=(input,output,params={},dir='encode')=>({in:input,out:output,run:{dir,params,match:'exact'}});
const source=(slug)=>`https://www.dcode.fr/${slug}`;
const card=(zh,en,examples,aka,url,formulas=[])=>({
  zh:{what:zh[0],principle:zh[1],usage:zh[2],tips:[zh[3],`来源：[原始说明与对照表](${url})。`],examples,aka,formulas:formulas.map(tex=>({tex,caption:'转换关系'}))},
  en:{what:en[0],principle:en[1],usage:en[2],tips:[en[3],`Source: [original explanation and reference table](${url}).`],examples,aka,formulas:formulas.map(tex=>({tex,caption:'Conversion relation'}))},
});
export default {
 'sym-klingon':card([
  'pIqaD 是《星际迷航》中克林贡语的书写系统。克林贡语由 Marc Okrand 设计；字形转写与把自然语言翻译成克林贡语是两件事，本工具只做字母与码位转换。',
  '本地采用 ConScript Unicode Registry 的私用区 `U+F8D0..U+F8FF`。这是民间私用区约定，不是 Unicode 正式编码。`ch/gh/ng/tlh` 各代表一个字母，按最长片段匹配；`q` 与 `Q` 不同。原站原图和 CSUR 表均把相应元音写作大写 `I`，本地旧版只接受小写 `i`，这是兼容实现的差异。',
  '无参数。输入必须全部由支持的转写字母、撇号或十进制数字组成；当前空格和标点会报错，不能直接输入整句 `tlhIngan maH`。解码粘贴私用区字符；没有相应字体时可能显示方框，仍可复制码位。\n\n```text\na → U+F8D0\ntlh → U+F8E4\n```',
  '原站可点击原图输入；这里的文字输出是私用区字符，并非原图。CSUR 原表：https://www.evertype.com/standards/csur/klingon.html 。不把转写称为翻译或保密加密。',
 ],[
  'pIqaD is a writing system for the Klingon language in Star Trek. Marc Okrand developed the language; transliterating letters is separate from translating natural-language meaning. This entry only converts letters and code points.',
  'The implementation uses the ConScript Unicode Registry private-use allocation U+F8D0..U+F8FF, not an official Unicode script encoding. `ch/gh/ng/tlh` are individual letters and use longest matching. Lowercase `q` and uppercase `Q` differ. Both the original image chart and CSUR use uppercase `I`; this legacy implementation accepts lowercase `i` instead.',
  'There are no parameters. Only supported transcription tokens, apostrophe and decimal digits are accepted. Spaces and punctuation currently fail, so a sentence such as `tlhIngan maH` is not directly supported. Decode private-use characters; a missing font may display boxes without changing their code points.\n\n```text\na → U+F8D0\ntlh → U+F8E4\n```',
  'The source has an image keyboard. Local output consists of private-use characters, not those source images. CSUR reference: https://www.evertype.com/standards/csur/klingon.html . This is neither semantic translation nor confidentiality protection.',
 ],[ex('atlhi','\uf8d0\uf8e4\uf8d7'),ex('\uf8d0\uf8e4\uf8d7','atlhi',{},'decode')],['pIqaD','Klingon alphabet','Klingon transliteration','tlhIngan Hol writing','ConScript Unicode Registry','CSUR Klingon','克林贡字母','克林贡转写','克林贡私用区','星际迷航文字','KLI script','pIqaD code points'],source('klingon-language')),
 'sym-hexagram':card([
  '这是文王卦序与 Unicode 六十四卦符号之间的查询转换。易经卦象由六条阴爻或阳爻组成；本入口不占卜，也不是原站 Hexagram Code 的 Base64 消息编解码器。',
  'Unicode `U+4DC0..U+4DFF` 按文王卦序排列64个符号；编号从1开始。本地编码输出卦符、中文卦名与码位说明，解码只取文本中遇到的第一个卦符。原站另一用法把64种卦符映射到 Base64 字母表，能编码整条消息；不能把这两种操作混为一谈。',
  '无参数。编码输入一个整数1..64；解码输入一个卦符或带该卦符的说明。纯数字1..64会原样返回。\n\n```text\n1 → ䷀ 第1卦 乾（Unicode HEXAGRAM U+4DC0）\n䷿ → 64\n```',
  '多卦输入不会逐个转换，不能拿第一卦的结果当完整消息。伏羲二进制排列与文王卦序不同。Unicode 字符表：https://www.unicode.org/charts/PDF/U4DC0.pdf 。',
 ],[
  'This entry looks up King Wen sequence numbers and Unicode Yijing hexagrams. A hexagram contains six broken or unbroken lines. It is not a divination engine or the source-site Hexagram Code Base64 message converter.',
  'Unicode U+4DC0..U+4DFF contains 64 hexagrams in King Wen order. Local numbering starts at 1. Encoding returns a glyph, Chinese name and code-point explanation; decoding returns only the first hexagram found. The source page also describes replacing a Base64 alphabet with hexagrams, which is a different operation.',
  'No parameters. Encode one integer from 1 through 64; decode one glyph or its explanatory string. A decimal number in that range is returned unchanged.\n\n```text\n1 → ䷀ 第1卦 乾（Unicode HEXAGRAM U+4DC0）\n䷿ → 64\n```',
  'A sequence of glyphs is not decoded as a whole message. King Wen and binary Fuxi ordering are distinct. Unicode chart: https://www.unicode.org/charts/PDF/U4DC0.pdf .',
 ],[ex('1','䷀ 第1卦 乾（Unicode HEXAGRAM U+4DC0）'),ex('䷿','64',{},'decode')],['六十四卦','文王卦序','易经卦符','卦序查询','卦名查询','Yijing hexagrams','I Ching hexagrams','King Wen sequence','Unicode hexagram lookup','U+4DC0','U+4DFF','hexagram number conversion'],source('hexagram'),[String.raw`c=\mathrm{U+4DC0}+n-1,\qquad 1\le n\le64`]),
 'sym-kaktovik-uni':card([
  'Kaktovik 数字是1994年阿拉斯加 Kaktovik 学生为 Iñupiaq 二十进制计数设计的数字系统；它不是古代遗留的字形。本入口将非负整数转换为正式 Unicode 数字。',
  '先把整数展开为二十进制，再将每位0..19映射到 `U+1D2C0..U+1D2D3`。字形内部以五为组，整体仍按20的位权。Unicode 15.0 收录该区块。原站还解释小数位置，本地只支持整数，不能把小数说明当作已实现功能。',
  '无参数。编码输入 $0..10^{15}$ 的整数。解码输入 Kaktovik 字形，空白会被忽略；纯十进制文本兼容原样返回。\n\n```text\n123 = 6×20+3\n123 → 𝋆𝋃\n𝋃𝋁𝋎 → 1234\n```',
  '显示需要支持该 Unicode 区块的字体；原站数字图可用于人工辨形。解码没有同样的 $10^{15}$ 上限，不代表编码也能接受该范围外的值。官方字符表：https://www.unicode.org/charts/PDF/U1D2C0.pdf 。',
 ],[
  'Kaktovik numerals were devised by students in Kaktovik, Alaska, in 1994 for Iñupiaq base-20 counting. The shapes are modern inventions. This entry converts nonnegative integers to the official Unicode digits.',
  'Expand the value in base 20 and map digits 0..19 to U+1D2C0..U+1D2D3. Groups of five structure each glyph, while positional place values are powers of 20. Unicode 15.0 added the block. The source explains fractional positions too; this implementation handles integers only.',
  'No parameters. Encode integers from $0$ to $10^{15}$. Decode Kaktovik glyphs with whitespace ignored; a decimal-only string is returned unchanged for compatibility.\n\n```text\n123 = 6×20+3\n123 → 𝋆𝋃\n𝋃𝋁𝋎 → 1234\n```',
  'Rendering requires a font for the Unicode block; source images provide a visual reference. Decoding does not impose the same $10^{15}$ bound, so its accepted range must not be inferred for encoding. Official chart: https://www.unicode.org/charts/PDF/U1D2C0.pdf .',
 ],[ex('123','𝋆𝋃'),ex('𝋃𝋁𝋎','1234',{},'decode')],['Kaktovik numerals','Iñupiaq numerals','Inupiaq numbers','Kaktovik Unicode','base-20 numerals','vigesimal digits','卡克托维克数字','因纽皮雅特数字','二十进制数字','Kaktovik字形','U+1D2C0','Unicode 15 numeral block'],source('kaktovik-numerals'),[String.raw`N=\sum_{i=0}^{k-1}d_i20^i,\qquad 0\le d_i<20`]),
 'sym-braille-gs8':card([
  'GS8（Gardner–Salinas 8-dot）为科学和计算机文本扩展了八点盲文。当前旧版入口只是带数字前缀的兼容编码，不能称为完整、正确的GS8标准实现；请结合原站标准字母图识别差异。',
  '八点点号依次为左列1、2、3、7和右列4、5、6、8。旧实现用点7标大写、`⠼` 开数字域，却把 `e/f/o/p/w/z` 的若干点位写错；数字后紧接a..j还可能被解码成更多数字。原站GS8字母表的 `e=⠑、f=⠋、w=⠺、z=⠵` 才是这里应参考的字母对应，原站无前缀科学字符能力也未完整收录。',
  '无参数的旧调用保留旧映射。安全示例使用不涉及错误点位和数字切换的 `Ab`。数字串应独立输入，并以空格结束；不要把“可执行”当“标准正确”。\n\n```text\nAb → ⡁⠃\n123 → ⠼⠁⠃⠉\n```',
  '旧版 `e` 输出 `⠋`、`1a` 无法可靠往返，均为已确认边界。此处不提供无障碍出版或科学公式的合规保证。Unicode盲文区块仅定义点阵码位，不规定语言映射：https://www.unicode.org/charts/PDF/U2800.pdf 。',
 ],[
  'Gardner–Salinas 8-dot braille expands braille for scientific and computing notation. This legacy entry is a prefixed compatibility codec, not a complete or correct GS8 implementation. The source alphabet image makes the difference visible.',
  'Dot positions are 1,2,3,7 down the left and 4,5,6,8 down the right. The legacy codec adds dot 7 for uppercase and uses `⠼` for numbers, but has incorrect patterns among `e/f/o/p/w/z`. A letter a..j after digits can decode as another digit. The reference letters include `e=⠑, f=⠋, w=⠺, z=⠵`; full scientific GS8 characters are not implemented.',
  'Existing parameterless calls retain the legacy mapping. `Ab` avoids the known wrong patterns and number-mode ambiguity. Keep number strings separate and terminate them with a space. Executability is not standards conformance.\n\n```text\nAb → ⡁⠃\n123 → ⠼⠁⠃⠉\n```',
  'Legacy `e` produces ⠋ and `1a` cannot round-trip reliably. This entry is not certified for accessible publishing or scientific transcription. The Unicode block defines dot patterns rather than a language mapping: https://www.unicode.org/charts/PDF/U2800.pdf .',
 ],[ex('Ab','⡁⠃'),ex('⡁⠃','Ab',{},'decode')],['GS8','Gardner Salinas braille','Gardner–Salinas 8-dot','eight-dot braille','computer braille','Braille Patterns','八点盲文','计算机盲文','盲文点阵','点7大写','盲文兼容编码','U+2800'],source('gs8-braille-code')),
 'sym-altcodes':card([
  'Alt 数字键输入依赖操作系统、代码页及前导零约定。本入口固定为IBM PC CP437字形表，提供1..255整数与字形转换，不模拟本机键盘，也不自动选择Windows ANSI或Unicode。',
  '1..31及127按DOS显示字形解释，其余使用CP437表。控制字节在文件里仍是控制码，显示字形不是把控制字符变成同一Unicode码位。原站当前演示CP850的图形控制字符与A1Z26组合；本地CP437高位128..255并不等同CP850。',
  '无参数。编码输入以空白分隔的十进制整数；输出连续字形。解码输入字形，输出空格分隔码号。\n\n```text\n4 3 15 4 5 → ♦♥☼♦♣\n♦♥☼♦♣ → 4 3 15 4 5\n```',
  '本地不会继续把数字转成字母。旧解析器接受带前导零的十进制串，例如 `065` 仍按65解释，并未实现“前导零选择ANSI”；不要把名称或旧描述误当作拒绝保证。',
 ],[
  'ALT numeric entry depends on operating system, code page and leading-zero conventions. This entry fixes the IBM PC CP437 display table for values 1..255; it does not emulate the keyboard or select ANSI/Unicode automatically.',
  'Values 1..31 and 127 use DOS display glyphs; the remaining values use CP437. A control byte in a file remains a control byte, distinct from its displayed Unicode glyph. The source page currently demonstrates CP850 graphic controls and A1Z26. CP437 high bytes 128..255 are not CP850.',
  'No parameters. Encode whitespace-separated decimal integers to adjacent glyphs. Decode glyphs to space-separated decimal values.\n\n```text\n4 3 15 4 5 → ♦♥☼♦♣\n♦♥☼♦♣ → 4 3 15 4 5\n```',
  'There is no automatic number-to-letter step. The legacy parser accepts decimal leading zeros: `065` still means 65. It does not implement a leading-zero ANSI switch, despite older wording implying rejection.',
 ],[ex('4 3 15 4 5','♦♥☼♦♣'),ex('♦♥☼♦♣','4 3 15 4 5',{},'decode')],['Alt codes','CP437','IBM PC code page 437','DOS graphic characters','OEM character codes','numeric keypad codes','Alt数字键码','CP437字形','DOS图形控制字符','小键盘字符码','IBM PC字符表','Alt码转换'],source('alt-codes-converter')),
 'sym-pigpen':card([
  '猪圈密码以井字格和X形格边界替代字母，点标记区分字母组，常与共济会相关。起源日期并无可靠的唯一结论。此扩展入口保留的是旧文本结构码，不等同标准原图布局。',
  '旧表A..I为 `#1..#9`，J..R为 `#·1..#·9`，S..V为 `X1..X4`；W..Z使用 `V1 V2 V3 V·2`。最后这组V袋不是原站经典版的带点X形，旧描述“维基主图标准”不成立。原站原图仅用于解释真实密码；需要九种已核原图布局时请选择主库“猪圈密码”入口。',
  '无参数。编码A..Z，解码空白分隔的旧token；字母统一大写，词间空格不保留。\n\n```text\nAZ → #1 V·2\n#1 V·2 → AZ\n```',
  '不要把旧token贴到标准原图上并声称同一图形。单表替换会保留字母频率，不具备现代密码的保密性；与井字格、圣殿骑士等相近图符要按具体表区分。',
 ],[
  'Pigpen substitutes geometric grid and X-shaped boundaries for letters, using dots to distinguish groups. It is associated with Freemasonry, but a unique invention date is not established. This extension retains legacy structural text tokens rather than the standard image layout.',
  'The old table uses #1..#9 for A..I, #·1..#·9 for J..R and X1..X4 for S..V. W..Z become V1,V2,V3,V·2; these V-shaped bags do not match the classic dotted X group. The previous claim of a standard Wikipedia layout was incorrect. Use the main Pigpen entry for the nine verified original-image layouts.',
  'No parameters. Encode A..Z or decode whitespace-delimited legacy tokens. Letters become uppercase and word spaces are not recoverable.\n\n```text\nAZ → #1 V·2\n#1 V·2 → AZ\n```',
  'The original chart explains the historical cipher; it is not a glyph rendering of the incompatible legacy tail. Monoalphabetic substitution preserves frequency patterns and does not provide modern confidentiality.',
 ],[ex('AZ','#1 V·2'),ex('#1 V·2','AZ',{},'decode')],['Pigpen cipher','Freemason cipher','Masonic alphabet','geometric substitution','pigpen structural tokens','猪圈密码','共济会密码','共济会字母表','猪圈结构码','井字格替换','点标记字形','猪圈旧版兼容'],source('pigpen-cipher')),
 'd1-albhed':card([
  'Al Bhed 是《最终幻想X》世界观中的虚构语言与文字。本入口实现英文版26字母固定替换；它不处理自然语言语法，也不是任意游戏本地化版本的翻译器。',
  '字母表 `ABCDEFGHIJKLMNOPQRSTUVWXYZ` 替换为 `YPLTAVKREZGMSHUBXNCDIJFQOW`。原站同时展示Al Bhed大/小写原始字形，这与字母替换是两层：先替换字母，再按字体表示。本地只输出拉丁字母，原图对照不能被解释为本地已输出图形。',
  '无参数。输入拉丁字母，输出替换后的大写字母，非字母按现有映射器透传；解码使用反表。\n\n```text\nHELLO → RAMMU\nRAMMU → HELLO\n```',
  '原站包含点击图符的输入方式。大小写形状是书写形式，未提供语言翻译功能；固定替换表也不等于有安全密钥的现代加密。',
 ],[
  'Al Bhed is a fictional language and writing system from Final Fantasy X. This entry implements the fixed 26-letter substitution used for English text, not grammar translation or every localized game alphabet.',
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ maps to YPLTAVKREZGMSHUBXNCDIJFQOW. The source separately shows the original upper- and lowercase glyphs. Letter substitution and writing the substituted letters in the glyph alphabet are different layers. Local output is Latin letters, not the source images.',
  'No parameters. Enter Latin letters for uppercase substitution; the existing mapper passes nonletters through. Decoding uses the inverse table.\n\n```text\nHELLO → RAMMU\nRAMMU → HELLO\n```',
  'The source also provides clickable glyph input. Glyph case is a writing form, not natural-language translation. The fixed substitution provides no modern keyed security.',
 ],[ex('HELLO','RAMMU'),ex('RAMMU','HELLO',{},'decode')],['Al Bhed','Al Bhed alphabet','Final Fantasy X alphabet','FFX substitution','Al Bhed primers','Spira writing','阿尔贝德语','Al Bhed字母','最终幻想X文字','FF10替换表','Al Bhed拉丁转写','虚构字母替换'],source('langage-al-bhed-final-fantasy')),
 'd1-code-claw':card([
  'Code of Claw 来自 Suzanne Collins 的 Gregor 小说。真正的“爪之密码”是字母替换，传输树则把字母表示成点击、刮擦或敲击信号，两者作用不同。',
  '`G/O/R/E` 固定不动，其余字母在剩下的循环字母表中前移一位，故D跳过E到F。`mode=claw` 再把替换结果写成传输树的 `| / \\` 文本。原站给出的斜线表是信号转写，不应被杜撰为小说中另一个独立爪形字体。',
  '`mode` 默认 `letters`，只做替换；`claw` 做替换后传输树编码。反向顺序相反。爪痕token必须用空格分隔；词间空格会丢失。\n\n```text\nRAT → RBU\nRBU → \\/ |\\ //\n```',
  '传输树单独表示明文的模式尚未提供。密钥不是输入参数，固定替换易被分析；数学公式不适用于这张固定字符表。',
 ],[
  'Code of Claw comes from Suzanne Collins’s Gregor novels. The cipher is a letter substitution; the Transmission Tree is a separate system for representing letters as clicks, scratches or taps.',
  'G/O/R/E stay fixed. The remaining letters advance around the remaining cyclic alphabet, so D skips E and becomes F. `mode=claw` then writes the substituted letters as |, / and backslash patterns. These are Transmission Tree transcriptions, not a newly invented claw font.',
  '`mode=letters` is the default substitution-only route. `claw` adds Transmission Tree encoding. Decoding reverses these steps. Separate mark tokens with spaces; original word boundaries are lost.\n\n```text\nRAT → RBU\nRBU → \\/ |\\ //\n```',
  'Standalone Transmission Tree encoding of plaintext is not implemented. There is no secret-key parameter; the fixed substitution is easily analyzed. This character table needs no artificial mathematical formula.',
 ],[ex('RAT','RBU',{mode:'letters'}),ex('\\/ |\\ //','RAT',{mode:'claw'},'decode')],['Code of Claw','Gregor cipher','Transmission Tree','Suzanne Collins cipher','Underland alphabet','爪之密码','Gregor爪痕密码','传输树编码','GORE固定字母','爪痕信号转写','Code de la Griffe','Arbre de Transmission'],source('code-griffe-gregor')),
 'd1-rank-anchor':card([
  '这是将某个字母固定到某个数字的A1Z26变体族。D3、K7、K6和Indienne分别固定D=3、K=7、K=6与N=1；名称多来自法语读音双关，不能当作一种民族的历史密码。',
  '`anchor/value` 决定锚点，`scheme` 决定正向或反向、循环1..26或非循环有符号编号。四个已知名称共享这套映射机制，适合用预设切换；锚点、编号方式和分隔符都是配置，不是另一份同等级消息。',
  '默认 `anchor=D,value=3,scheme=cyclic,sep=/`。value为1..26整数；`zero` 只是“不做循环”的旧名称，不保证A=0。解码必须使用相同配置。\n\n```text\nDCODE → 3/2/14/3/4\nK=7：DCODE → 26/25/11/26/1\n```',
  '输入统一大写；空白被归并，解码不恢复原词间空格。带数值的原文本可能与编码数字混淆。其他来源：[K7](https://www.dcode.fr/code-k7-cassette)、[K6](https://www.dcode.fr/code-k6-cassis)、[Indienne](https://www.dcode.fr/code-indienne)。',
 ],[
  'This A1Z26 family anchors a chosen letter to a chosen number. D3, K7, K6 and Indienne use D=3, K=7, K=6 and N=1. Several names are French sound puns, not evidence of an ethnic or ancient cipher origin.',
  'anchor/value define the anchor; scheme chooses forward/reverse and cyclic 1..26 or unwrapped signed numbering. The named presets share one mapping mechanism. The anchor, numbering rule and separator are configuration, not another peer message input.',
  'Defaults are anchor=D, value=3, scheme=cyclic, sep=/. value must be an integer 1..26. The legacy name zero means unwrapped numbering; it does not guarantee A=0. Decode with the same settings.\n\n```text\nDCODE → 3/2/14/3/4\nK=7: DCODE → 26/25/11/26/1\n```',
  'Text becomes uppercase, whitespace is normalized and decoding does not recover word spaces. Original digits may be confused with encoded numbers. Additional references: [K7](https://www.dcode.fr/code-k7-cassette), [K6](https://www.dcode.fr/code-k6-cassis), [Indienne](https://www.dcode.fr/code-indienne).',
 ],[ex('DCODE','3/2/14/3/4'),ex('26/25/11/26/1','DCODE',{anchor:'K',value:'7',scheme:'cyclic',sep:'/'},'decode')],['D3 code','Détroit code','K7 code','Cassette cipher','K6 code','Cassis cipher','Indienne code','1ditN','锚定字母秩','字母编号偏移','A1Z26 anchor','D3 K7 K6变体'],source('code-d3-detroit'),[String.raw`c=1+((i-a+v-1)\bmod26)`]),
 'd1-greek-rank':card([
  '按现代希腊字母表的24个位置编号：α=1到ω=24。这是字母序号编码，不是古希腊爱奥尼亚数字记数，也不是等值字母求和的isopsephy。',
  '大小写映射到同一位置，词尾sigma `ς` 与 `σ/Σ` 同为18；反向固定输出小写σ。原站提出α=0或乱序字母表作为可能变体，本地没有这些参数。',
  '无参数。编码输入希腊字母；解码输入1..24，用空白、逗号或分号分隔。\n\n```text\nαβγ → 1 2 3\n24 → ω\n```',
  '大小写、词尾sigma与空格信息无法往返恢复。不要把视觉相似的拉丁A或数学变体ϕ当作本地已支持的同一字符。',
 ],[
  'This code numbers the 24 letters of the modern Greek alphabet, from alpha=1 to omega=24. It is not ancient Ionic numeral notation or the letter-value sum called isopsephy.',
  'Uppercase and lowercase share positions. Final sigma ς and σ/Σ all map to 18; decoding returns lowercase σ. The source mentions alpha=0 and shuffled alphabets as possible variants, but this entry has no such settings.',
  'No parameters. Encode Greek letters; decode numbers 1..24 separated by whitespace, commas or semicolons.\n\n```text\nαβγ → 1 2 3\n24 → ω\n```',
  'Case, final-sigma form and word spaces are not recovered. Visually similar Latin letters or mathematical variants such as ϕ are not automatically supported equivalents.',
 ],[ex('αβγ','1 2 3'),ex('24','ω',{},'decode')],['Greek alphabet rank','Greek letter position','alpha omega numbering','24-letter Greek alphabet','rang alphabet grec','希腊字母秩','希腊字母序号','α=1','ω=24','希腊字母位置','sigma序号','Greek rank decoder'],source('rang-alphabet-grec')),
 'd1-alpha-sum':card([
  '秩累加编码把每个字母的序号加到此前总和，得到逐步增长的数列。解码用相邻差分恢复字母，不能与“整个单词只输出一个总和”混淆。',
  '`first=1` 使用A=1..Z=26，`first=0`使用A=0..Z=25。第i个输出是前i个字母序号之和；反向以0作为第一项的前值。原站提到越界差分可尝试模运算，本地严格拒绝越界，不自动修复。',
  '`first`默认字符串 `1`。编码字母统一大写；解码数列用空格、逗号或分号分隔。\n\n```text\nABC → 1 3 6\n4 7 22 26 31 → DCODE\n```',
  'A=0时可能相邻值相同。空白与大小写不可恢复；原文数字会与编码值混淆。实现使用Number，对超长累计量不作任意精度保证。',
 ],[
  'Cumulative alphabet rank emits each running total of letter positions. Adjacent differences recover the letters; this differs from a word-value calculator that returns only one total.',
  'first=1 uses A=1..Z=26 and first=0 uses A=0..Z=25. Output i sums the first i ranks. Decoding subtracts the previous total, starting from zero. The source suggests modular interpretation for some variants; this implementation rejects out-of-range differences.',
  'first defaults to the string 1. Letters become uppercase. Decode values separated by spaces, commas or semicolons.\n\n```text\nABC → 1 3 6\n4 7 22 26 31 → DCODE\n```',
  'A=0 can produce equal adjacent totals. Whitespace and case are not recoverable, and original digits are ambiguous. Number arithmetic does not promise arbitrary-precision totals for unbounded inputs.',
 ],[ex('ABC','1 3 6',{first:'1'}),ex('4 7 22 26 31','DCODE',{first:'1'},'decode')],['A1Z26 Additionné','cumulative alphabet rank','running alphabet sum','alphabet rank differences','prefix sum cipher','秩累加密码','字母序号累加','A1Z26累加','字母前缀和','字母差分解码','A0Z25累计','rang alphabétique additionné'],source('rang-alphabetique-additionne'),[String.raw`s_i=\sum_{j=1}^{i}r_j,\qquad r_i=s_i-s_{i-1},\quad s_0=0`]),
 'd1-cv-rank':card([
  '元音与辅音分别按各自字母表编号。本表把Y列入元音：`AEIOUY`为1..6，`BCDFGHJKLMNPQRSTVWXZ`为1..20，这是明确的表约定，不是所有语言的语音学分类。',
  '`both`用C/V前缀区分两套序号，`consonants`只把辅音换成数字，`vowels`只换元音。模式必须保留，否则1可能是A也可能是B。它们是同一消息的三种表示，适合一个模式控件。',
  '`mode`默认 `both`。单类模式的本地解码需要空格分隔，不接受原站示例那种任意粘连格式。\n\n```text\nDCODE → C3C2V4C3V2\nconsonants: 3 2 O 3 E\nvowels: D C 4 D 2\n```',
  '解码both保留未识别字符，不代表所有含C/V的文本都有效。字符会转大写；数字和词间空格不保证无损往返。没有独立密钥。',
 ],[
  'Vowels and consonants receive positions in separate alphabets. This table treats Y as a vowel: AEIOUY has positions 1..6 and BCDFGHJKLMNPQRSTVWXZ has 1..20. That is a table convention, not a universal phonetic rule.',
  'both prefixes ranks with C/V; consonants replaces consonants only; vowels replaces vowels only. Mode must be retained because 1 may mean A or B. These are representations of one message and belong in one mode control.',
  'mode defaults to both. Local single-class decoding requires space-delimited tokens; it does not accept every unseparated source-site example.\n\n```text\nDCODE → C3C2V4C3V2\nconsonants: 3 2 O 3 E\nvowels: D C 4 D 2\n```',
  'Unrecognized characters pass through both decoding; this is not full validation of arbitrary C/V text. Letters become uppercase. Digits and word spaces are not reliably reversible; there is no secret key.',
 ],[ex('DCODE','C3C2V4C3V2',{mode:'both'}),ex('C3C2V4C3V2','DCODE',{mode:'both'},'decode')],['consonant vowel rank','vowel consonant cipher','C/V alphabet positions','AEIOUY ranks','辅音元音秩','辅音序号编码','元音序号编码','C3C2V4C3V2','Y作元音','rang consonnes voyelles','dual alphabet numbering','C V prefixes'],source('chiffre-rang-consonnes-voyelles')),
 'd1-prime-subst':card([
  '素数替换把A..Z依次换成前26个素数，A=2、B=3、C=5，直到Z=101。这是固定字母替换，不是RSA，也不是把素数相乘的另一种编码。',
  '编码查第n个素数，解码查反表。原站另提随机对应表及素数乘积变体，本地没有自定义表或分解乘积功能；乘积因交换律丢失顺序，不能直接当本入口输入。',
  '无参数。编码输入字母；解码输入前26个素数，以空格、逗号或分号分隔。\n\n```text\nABC → 2 3 5\n53 61 23 41 11 → PRIME\n```',
  '107虽为素数也不属于本表；解码会拒绝。字母统一大写，空格不保证恢复；以素数表示不会增加现代密码安全性。',
 ],[
  'Prime substitution replaces A..Z with the first 26 primes, from A=2 to Z=101. It is a fixed alphabet substitution, not RSA or a prime-product cipher.',
  'Encoding looks up the nth prime and decoding uses the inverse table. The source discusses shuffled mappings and products separately. This entry does not customize the table or factor products; multiplication loses order through commutativity.',
  'No parameters. Encode letters; decode the first 26 primes separated by spaces, commas or semicolons.\n\n```text\nABC → 2 3 5\n53 61 23 41 11 → PRIME\n```',
  '107 is prime but outside this alphabet and is rejected. Letter case and word spaces are not fully recoverable. Using prime symbols does not confer modern cryptographic security.',
 ],[ex('ABC','2 3 5'),ex('53 61 23 41 11','PRIME',{},'decode')],['prime substitution','prime number cipher','first 26 primes','A=2 B=3','Z=101','素数替换','质数替换','字母素数表','前26个素数','素数序号编码','prime alphabet mapping','substitution nombres premiers'],source('substitution-nombres-premiers'),[String.raw`E(L_i)=p_i,\qquad 1\le i\le26`]),
 'd1-mirror-digits':card([
  '这个旧入口把数字按固定表互换，名称“镜像数字”容易误导。原站真正的 Chiffres Miroir 是把每个数字与其左右镜像拼合成图符，含左右两种形状；本地互换算法与该图形编码不同。',
  '旧表固定 `0↔0、1↔1、2↔5、6↔9、8↔8`，只逐字符替换，不倒转字符顺序，也不生成对称图形。它甚至不等同标准180度旋转记数的完整规则，因此不能借原图为旧映射背书。',
  '无参数。编码与解码使用同一互换表，仅接受0、1、2、5、6、8、9。\n\n```text\n2026 → 5059\n5059 → 2026\n```',
  '原站图表作为“原算法是什么”的对照，不能据图把原始镜像符号塞给这个旧数字入口。3、4、7会报错；要使用原站两种对称字形须另建明确图符适配。',
 ],[
  'This legacy entry swaps digits using a fixed table. Its mirror-digits name is misleading: the source Chiffres Miroir joins each digit to its vertical reflection, with left/right glyph variants. The local digit swap is a different algorithm.',
  'The old table is 0↔0, 1↔1, 2↔5, 6↔9 and 8↔8. It replaces characters without reversing their order or producing mirrored images. It is not a complete conventional 180-degree rotational notation either, so the original images do not validate the legacy table.',
  'No parameters. Encode and decode use the same table and accept only 0,1,2,5,6,8,9.\n\n```text\n2026 → 5059\n5059 → 2026\n```',
  'The original chart explains the actual image cipher; it is not the input format for this legacy route. Digits 3,4,7 fail. Original left/right reflection glyphs require a separate explicit adapter.',
 ],[ex('2026','5059'),ex('5059','2026',{},'decode')],['mirror digits','chiffres miroir','legacy digit swap','symmetric digit pictures','vertical reflection digits','镜像数字','数字互换兼容','数字对称图符','左右镜像数字','数字镜像对照','0 1 2 5 6 8 9替换','镜像原图区别'],source('chiffres-miroir')),
 'd1-four-elements':card([
  '土、水、气、火是古代哲学与炼金术的四元素观念，不是现代化学元素。本地提供四个英文/法文名称与Unicode炼金符号的互换；原站相应页面主要是静态历史与观念问答。',
  '`air=🜁、fire=🜂、earth=🜃、water=🜄`，码位 `U+1F701..U+1F704`。三角形方向与横线区分四者。古希腊四根学说通常联系恩培多克勒，柏拉图又讨论几何体对应；这些历史观念不能变成现代物理事实。',
  '无参数。编码接受英文air/fire/earth/water与法文air/vent/feu/terre/eau，空白、逗号或分号分隔；解码符号用普通空格隔开。\n\n```text\nearth fire → 🜃 🜂\n🜃 🜂 → earth fire\n```',
  '未分隔的两个符号会得到连在一起的英文词，不应当作词边界恢复。此页无权威“密码算法”或密钥。Unicode表：https://www.unicode.org/charts/PDF/U1F700.pdf 。',
 ],[
  'Earth, water, air and fire belong to ancient philosophical and alchemical systems, not modern chemical-element theory. This local entry converts four English/French names and Unicode alchemical signs; the source page mainly provides historical and conceptual reference.',
  'air=🜁, fire=🜂, earth=🜃 and water=🜄 occupy U+1F701..U+1F704. Triangle orientation and a crossbar distinguish them. The Greek four-roots account is associated with Empedocles; Plato discussed geometric correspondences. These are historical ideas, not modern physical laws.',
  'No parameters. Encode air/fire/earth/water or French air/vent/feu/terre/eau, separated by whitespace, commas or semicolons. Separate glyphs with ordinary spaces when decoding.\n\n```text\nearth fire → 🜃 🜂\n🜃 🜂 → earth fire\n```',
  'Adjacent glyphs produce joined English words without reconstructed boundaries. This is a symbol lookup, without a cryptographic key. Unicode chart: https://www.unicode.org/charts/PDF/U1F700.pdf .',
 ],[ex('earth fire','🜃 🜂'),ex('🜃 🜂','earth fire',{},'decode')],['four elements','alchemical elements','earth water air fire','alchemical symbols','classical elements','四元素','炼金术符号','土水气火','古典元素观念','四元素符号转换','U+1F701','Empedocles roots'],source('4-quatre-elements')),
 'd1-tomtom':card([
  'A-Tom-Tom 是以正反斜线替换A..Z的人工字母表。原站把它归于Hayden并指向Omniglot；没有可靠证据把它称作历史部族鼓语或公认通信标准，名称也与导航公司无关。',
  '每个字母有长度不等的 `/` 与 `\\` 串。表不具备前缀唯一可解码性，例如 `//` 可以是一枚B，也可以是两枚A。编码必须保存字母间分隔；本地无分隔时只按最长串贪心取一个结果，而原站会尝试多个候选，均不能保证唯一。',
  '无参数。编码输入A..Z，解码使用空格分隔的token；词间空白被合并。\n\n```text\nAB → / //\n/ // → AB\n// → B（也可能是未分隔的 AA）\n```',
  '原站提及交换正反斜线的变体，本地没有该开关。不要把贪心输出当原文已被唯一证明。固定替换没有秘密密钥。',
 ],[
  'A-Tom-Tom is a constructed A..Z alphabet made from slash and backslash. The source attributes it to Hayden via Omniglot; evidence does not establish an ancient tribal drum language or formal communications standard. It is unrelated to the navigation company.',
  'Variable-length tokens are not prefix-free: // may be one B or two unseparated As. Preserve letter separators. Without spaces, the local decoder greedily picks the longest token, whereas the source tries multiple candidates. Neither establishes a unique original message.',
  'No parameters. Encode A..Z and decode space-delimited tokens. Word whitespace is collapsed.\n\n```text\nAB → / //\n/ // → AB\n// → B (or unseparated AA)\n```',
  'The source mentions swapping slash and backslash as a variant; no local switch implements it. A greedy output is not proof of unique decoding. The fixed alphabet has no secret key.',
 ],[ex('AB','/ //'),ex('/ //','AB',{},'decode')],['A-Tom-Tom','Tom-Tom code','Hayden alphabet','slash backslash alphabet','斜杠码','TomTom编码','正反斜线字母表','可变长符号编码','Tom-Tom token boundaries','Omniglot Tom Tom','斜杠分隔解码','Tom-Tom greedy ambiguity'],source('code-tom-tom')),
 'd1-naknak':card([
  'Nak-Nak 用不同大小写和标点的鸭叫词表示十六进制半字节。原站基于ASCII解释，本地先用UTF-8编码，因此也能处理中文；这不是加密或自然语言翻译。',
  '每个字节分成两个十六进制数字，再按16项固定词表替换。反向必须取得偶数个token并组成合法UTF-8。原站把例子写成大写DUCK，但其字节 `44 75 63 6B` 实际是 `Duck`；这里保留正确字节含义。',
  '无参数。token必须用空白分隔，大小写和 `? . !` 有意义。\n\n```text\nD → Nak? Nak?\nNak? Nak? → D\n```',
  '原站还介绍Coin/Couin替换音节的变体，本地未实现。不能先把所有文字转小写或去掉标点；这会破坏固定表。非法UTF-8会报错。',
 ],[
  'Nak-Nak represents hexadecimal nibbles with duck-call words distinguished by case and punctuation. The source explains ASCII; the local entry uses UTF-8 first and therefore supports Chinese too. It is neither encryption nor language translation.',
  'Each byte becomes two hexadecimal digits, then two tokens from a fixed 16-item table. Decoding requires an even token count and valid UTF-8 bytes. The source labels an example DUCK, but its bytes 44 75 63 6B actually spell Duck; the byte interpretation is preserved here.',
  'No parameters. Separate tokens with whitespace and retain case and question marks, periods and exclamation marks.\n\n```text\nD → Nak? Nak?\nNak? Nak? → D\n```',
  'The source discusses Coin/Couin syllable variants; the local codec does not implement them. Lowercasing or removing punctuation corrupts the table. Invalid UTF-8 is rejected.',
 ],[ex('D','Nak? Nak?'),ex('Nak? Nak?','D',{},'decode')],['Nak-Nak','Nak Nak code','DuckSpeak encoding','hexadecimal duck code','UTF-8 Nak-Nak','鸭子码','鸭叫编码','十六进制鸭叫','Nak大小写','Nak半字节','duck-call tokens','Nak-Nak decoder'],source('code-nak-nak'),[String.raw`b=16h+\ell,\qquad h,\ell\in\{0,\ldots,15\}`]),
 'd1-tictactoe':card([
  '井字格密码（Tic-Tac-Toe Cipher，Pigpen 密码的 3×3 井字格变体）借用三组九宫格形状进行固定几何字母替换，不是井字棋求解器。`A..I`、`J..R`、`S..Z` 分别落在空白、叉形（`X`）和圆形（`O`）三组九格中；第三组第 9 格（第 27 格）外部偶作空格，本工具未分配字母。',
  '原站使用格子边框原图，本地旧文本载体以 `#1..#9、X1..X9、O1..O8` 标识组别与按行优先的格位。图像身份与token分开：点击原图应写入对应token，不能把简写宣称为原始密码图形。',
  '无参数。编码A..Z；解码输入以空白分隔的token。字母统一大写，原词间空白丢失。\n\n```text\nAJZ → #1 X1 O8\n#1 X1 O8 → AJZ\n```',
  '与Pigpen相似但布局不同，不能共用未经核对的图符映射。每幅图是一个符号；该图形中出现的多个格子并非多个同级输入。',
 ],[
  'The Tic-Tac-Toe cipher (a 3×3 grid variant of Pigpen, not a game solver) maps `A..I`, `J..R`, and `S..Z` onto blank, cross, and circle 3×3 grids; the 27th cell is sometimes used for space externally, though unassigned here.',
  'The source uses cell-boundary glyphs. The legacy text carrier identifies group and row-major position using #1..#9, X1..X9 and O1..O8. Image identity and serialized token are separate: selecting an original image writes its token without claiming that the abbreviation is the original glyph.',
  'No parameters. Encode A..Z or decode whitespace-delimited tokens. Letter case and original word spaces are lost.\n\n```text\nAJZ → #1 X1 O8\n#1 X1 O8 → AJZ\n```',
  'Pigpen resembles this code but has a different alphabet; mappings must be checked individually. One board picture is one symbol, not a set of peer data inputs.',
 ],[ex('AJZ','#1 X1 O8'),ex('#1 X1 O8','AJZ',{},'decode')],['Tic-Tac-Toe cipher','tic tac toe alphabet','noughts and crosses cipher','three-grid alphabet','row-major symbol tokens','井字格密码','井字棋图形码','叉圈字母表','九格字母替换','井字格结构码','chiffre tic tac toe','blank cross circle groups'],source('chiffre-tic-tac-toe')),
 'd1-scream':card([
  'Scream Cipher 是xkcd提出的趣味字母替换：所有A..Z都写成带不同附加符号的A。它模拟文字尖叫，不是语音、音频或有密钥的密码。',
  '部分字符有单一码位，另一些由A和组合附加符组成。解码先做NFD规范化，再按完整表匹配，不能按一个UTF-16码元等于一个字母来切分。A本身仍映射A，附加符的种类与位置决定其他字母。',
  '无参数。编码会转大写并透传非字母；当前解码只接受表内A组合，空格与标点会报错，所以只对纯字母串承诺该示例往返。\n\n```text\nSCREAM → ÃA̧ȂÁAǍ\nA̱A̧ÅA̱Á → DCODE\n```',
  '去掉变音符会丢失内容；字体显示相似不代表码位相同。原作：[xkcd 3054](https://xkcd.com/3054/)。原图作为作者字母设计的参考，不重绘为近似符号。',
 ],[
  'Scream Cipher is an xkcd novelty alphabet replacing A..Z with differently marked forms of A. It mimics a written scream; it is not an audio codec or a keyed cipher.',
  'Some symbols are precomposed characters and others combine A with diacritics. Decoding first applies NFD normalization and then matches complete entries. One UTF-16 code unit is not one encoded letter. Unmarked A stays A; diacritic identity and position distinguish the rest.',
  'No parameters. Encoding uppercases letters and passes other characters through, but current decoding accepts only alphabet entries and rejects spaces or punctuation. The example round-trip therefore covers letter-only strings.\n\n```text\nSCREAM → ÃA̧ȂÁAǍ\nA̱A̧ÅA̱Á → DCODE\n```',
  'Removing diacritics destroys information, and similar rendering does not imply identical code points. Original work: [xkcd 3054](https://xkcd.com/3054/). Source imagery is retained rather than redrawn approximately.',
 ],[ex('SCREAM','ÃA̧ȂÁAǍ'),ex('A̱A̧ÅA̱Á','DCODE',{},'decode')],['Scream Cipher','xkcd 3054','diacritic A alphabet','combining-mark cipher','NFD scream decoding','尖叫码','尖叫字母表','变音符A编码','组合附加符编码','xkcd尖叫密码','A variants substitution','code à cris'],source('code-cris-xkcd')),
 'd1-mac-option':card([
  'Option 是Mac键盘的修饰键，配合其他键可输入符号。把这些键符对应当作固定替换表是一种趣味编码；具体真实键盘行为还取决于布局及死键组合，不能由这张表代表所有macOS输入方式。',
  '本地使用原站93对表，大小写区分，但 `e/E、i/I、n/N、u/U` 各有同一个结果，逆向固定取小写，因此表不是一一映射。原站符号图/表只提供该约定，不是本机系统键盘探测。',
  '无参数。输入普通字符编码，反向输入Option符号；未知字符原样透传。\n\n```text\nOption → Øπ†ˆø˜\nÂåç → Mac\n```',
  '不能恢复上述四组的原始大小写。`´` 等可能是实际键盘的死键，本工具只处理字面字符，不触发组合。没有密钥或保密保证。',
 ],[
  'Option is a Mac keyboard modifier for entering symbols. Treating key/symbol pairs as a fixed substitution is a novelty encoding. Actual behavior depends on keyboard layout and dead-key composition; this table does not represent every macOS input source.',
  'The local entry uses the source’s 93 pairs. Case matters, but e/E, i/I, n/N and u/U share outputs. Decoding chooses lowercase, making the mapping noninjective. The source table is a convention, not detection of the current system keyboard.',
  'No parameters. Encode ordinary characters or decode Option symbols. Unknown characters pass through unchanged.\n\n```text\nOption → Øπ†ˆø˜\nÂåç → Mac\n```',
  'Original case cannot be recovered for those four pairs. Symbols such as ´ may be dead keys on a real keyboard, while this tool treats them as literal characters. There is no cryptographic key or confidentiality guarantee.',
 ],[ex('Option','Øπ†ˆø˜'),ex('Âåç','Mac',{},'decode')],['Mac Option code','Option-key substitution','Apple Option symbols','Macintosh symbol table','⌥ key','Option dead-key symbols','Mac Option符号码','苹果Option键','Mac键盘符号','Option字符替换','code touche Option','Option case ambiguity'],source('code-touche-option-mac')),
};
