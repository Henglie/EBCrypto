export default {
  unicodeCaesar: {
    what: '多语种凯撒：每个字母只在自己所属的字符环里循环移动，汉字不会移进拉丁字母，平假名和片假名也不会串环。这是教学置换，不适合保护秘密。',
    principle: '对长度为 $m$ 的有序字符环，编码为 $c=(x+k)\\bmod m$，解码为 $x=(c-k)\\bmod m$。\n\n`Unicode` 模式固定使用 [Unicode 17.0.0 UCD](https://www.unicode.org/Public/17.0.0/ucd/) 的 `Script` 和 `General_Category`，每种文字的 `Lu/Ll/Lt/Lm/Lo` 分环，环内按码位递增；ASCII、全角拉丁、半角片假名另分环。它不是自然字母顺序，也不判断语言：中文和日文中的汉字共用 `Han` 环，包含扩展区汉字。\n\n语言模式仅使用下拉框明确列出的基础字母表：拉丁26、西语27、土语29、俄语33、乌语33、希腊24、阿语28、希伯来22、波斯32、日文基本假名46+46。预设以外的字符透传，不折叠口音、词尾字形或假名浊音。',
    usage: '在“字母表模式”选择文字分组、语言预设或自定义。`shift` 默认 `3`，接受最多1024字符的正负十进制整数；编码加位移，解码减位移。自定义每行是一个独立环，CRLF可用，空行忽略，非空行至少2个码点；空格算字符，重复或跨环重叠会报错。输入上限1,048,576个UTF-16单元，自定义表上限65,536。',
    scope: 'Unicode模式的“文字系统”下拉可选全部文字或某一文字系统（名称使用Unicode标准标识）；非选中文字透传。语言下拉另设“中文汉字（Han全量）”与“中文常用基本汉字（BMP U+4E00–U+9FFF，20,992字）”：两者均按Unicode码位序，后者仅在基本区循环、不移入生僻扩展平面且透传扩展区汉字。大文本通过Worker运行，不自动逐键计算。',
    examples: [
      { in: 'XYZ xyz', param: 'mode=unicode; shift=3; encode', run: { dir: 'encode', params: { mode: 'unicode', script: 'all', shift: '3' } }, out: 'ABC abc', desc: 'ASCII大小写各自循环' },
      { in: '一鿿𠀀', param: 'mode=language; language=zh_bmp; shift=1; encode', run: { dir: 'encode', params: { mode: 'language', language: 'zh_bmp', shift: '1' } }, out: '丁一𠀀', desc: '基本区20,992汉字闭环，扩展区透传' },
      { in: 'あんアン', param: 'mode=language; language=ja; shift=1; encode', run: { dir: 'encode', params: { mode: 'language', language: 'ja', shift: '1' } }, out: 'いあイア', desc: '两种基本假名分环' },
      { in: 'ЕЁЯ', param: 'mode=language; language=ru; shift=1; encode', run: { dir: 'encode', params: { mode: 'language', language: 'ru', shift: '1' } }, out: 'ЁЖА', desc: '俄语按字母顺序，包含Ё' },
    ],
    formulas: [{ tex: 'E_k(x)=(x+k)\\bmod m,\\quad D_k(c)=(c-k)\\bmod m', caption: '各环使用自己的长度 m；同样的模式、预设、码表和位移才能互逆。' }],
    tips: ['不进行NFC/NFKC规范化：组合标记、标点、数字和emoji在Unicode模式保持原样；预组字与分解字可能得到不同结果。', 'Unicode模式覆盖17.0.0中全部L类码点；不是所有人类语言或任意语言自然排序的完整实现。Common/Inherited字母各自分环。', '日语46表不含小假名、浊音或半角；希腊词末ς、希伯来词尾字形、阿语变体不自动归并。需要时选Unicode模式或明确自定义表。', '字符环不能跨行包含换行符；孤立UTF-16代理项拒绝。编码后的字形组合不保证符合原语言拼写或排版规则。'],
    aka: ['多语种凯撒', '多语言凯撒', 'Unicode Caesar', 'multilingual Caesar cipher', 'per-script shift cipher', '多文字移位密码', '汉字循环移位', '日文假名移位', '阿拉伯字母移位', '自定义字符环', '语言字母表位移', 'Unicode字母循环'],
  },
};
