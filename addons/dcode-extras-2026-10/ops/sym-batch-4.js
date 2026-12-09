/*
 * Pictorial alphabet codecs (batch 4): 19 offline unredrawn glyph alphabets.
 * Pure JS, zero DOM or network dependencies. Every codec strictly honors its
 * exact captured character set and pairs with the symbol-keyboard catalog.
 */

import SYM_BATCH_4_EDU from "../education/sym-batch-4-edu.js";

const NS = "dcode-extras-2026-10/";
const CAT = NS + "cat-symbol";

const UPPER_AZ = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const LOWER_AZ = [..."abcdefghijklmnopqrstuvwxyz"];
const DIGITS = [..."0123456789"];

const KATAKANA_46 = [
  "ア", "イ", "ウ", "エ", "オ",
  "カ", "キ", "ク", "ケ", "コ",
  "サ", "シ", "ス", "セ", "ソ",
  "タ", "チ", "ツ", "テ", "ト",
  "ナ", "ニ", "ヌ", "ネ", "ノ",
  "ハ", "ヒ", "フ", "ヘ", "ホ",
  "マ", "ミ", "ム", "メ", "モ",
  "ヤ", "ユ", "ヨ",
  "ラ", "リ", "ル", "レ", "ロ",
  "ワ", "ヲ", "ン",
];

const KATAKANA_DAKUTEN_20 = [
  "ガ", "ギ", "グ", "ゲ", "ゴ",
  "ザ", "ジ", "ズ", "ゼ", "ゾ",
  "ダ", "ヂ", "ヅ", "デ", "ド",
  "バ", "ビ", "ブ", "ベ", "ボ",
];

const KATAKANA_HANDAKUTEN_5 = ["パ", "ピ", "プ", "ペ", "ポ"];
const KATAKANA_71 = [...KATAKANA_46, ...KATAKANA_DAKUTEN_20, ...KATAKANA_HANDAKUTEN_5];

const VOYNICH_26 = [
  "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m",
  "n", "o", "p", "q", "r", "s", "t", "u", "v", "x", "y", "z", "K",
];

const ATLANTEAN_20 = [
  "CH", "A", "D", "E", "I", "L", "N", "S", "T", "Y", ...DIGITS,
];

const SHEIKAH_40 = [...UPPER_AZ, ...DIGITS, "!", "-", ".", "?"];
const UNOWN_28 = [...UPPER_AZ, "?", "!"];
const ALNUM_36 = [...UPPER_AZ, ...DIGITS];
const CASE_52 = [...UPPER_AZ, ...LOWER_AZ];
const INAZUMAN_27 = [...UPPER_AZ, "s"];
const MATORAN_27 = [...UPPER_AZ, "k"];

const SYMBOL_FONT_MAP = {
  A: "Α", B: "Β", C: "Χ", D: "Δ", E: "Ε", F: "Φ", G: "Γ", H: "Η", I: "Ι",
  J: "ϑ", K: "Κ", L: "Λ", M: "Μ", N: "Ν", O: "Ο", P: "Π", Q: "Θ", R: "Ρ",
  S: "Σ", T: "Τ", U: "Υ", V: "ς", W: "Ω", X: "Ξ", Y: "Ψ", Z: "Ζ",
  a: "α", b: "β", c: "χ", d: "δ", e: "ε", f: "ϕ", g: "γ", h: "η", i: "ι",
  j: "φ", k: "κ", l: "λ", m: "μ", n: "ν", o: "ο", p: "π", q: "θ", r: "ρ",
  s: "σ", t: "τ", u: "υ", v: "ϖ", w: "ω", x: "ξ", y: "ψ", z: "ζ",
};
const SYMBOL_FONT_REV = new Map(Object.entries(SYMBOL_FONT_MAP).map(([k, v]) => [v, k]));

const MAX_DNI_VALUE = 10n ** 30n;
const MAX_DNI_DIGITS = 30;

function normalizeHiragana(str) {
  let out = "";
  for (const ch of str) {
    const cp = ch.codePointAt(0);
    if (cp >= 0x3041 && cp <= 0x3096) out += String.fromCodePoint(cp + 0x60);
    else out += ch;
  }
  return out;
}

function makeBracketAlphabetOp({
  shortId,
  name,
  desc,
  units,
  caseSensitive = false,
  hiraganaToKatakana = false,
  allowedDesc,
  sampleToken,
}) {
  const unitSet = new Set(units);
  const unitsDesc = [...units].sort((a, b) => b.length - a.length);
  const sample = sampleToken || `[${units[0]}]`;

  return {
    id: NS + shortId,
    cat: CAT,
    name,
    desc,
    metadataVersion: 1,
    actionKind: "codec",
    actionVerbs: { encode: "encode", decode: "decode" },
    tags: ["domain:encoding", "data:text"],
    inputEditor: { version: 1, kind: "symbol-keyboard" },
    params: [],
    encode(text) {
      let src = String(text ?? "").replace(/\r\n?/g, "\n");
      if (!src.trim()) throw new Error(`${name}：输入不能为空`);
      if (hiraganaToKatakana) src = normalizeHiragana(src);
      const out = [];
      let i = 0;
      while (i < src.length) {
        const ch = src[i];
        if (ch === "\n") {
          out.push("\n");
          i++;
          continue;
        }
        if (ch === " " || ch === "\t") {
          out.push(" ");
          i++;
          continue;
        }
        let hit = null;
        for (const u of unitsDesc) {
          const slice = src.slice(i, i + u.length);
          if (caseSensitive ? slice === u : slice.toUpperCase() === u) {
            hit = u;
            break;
          }
        }
        if (hit === null) {
          const cp = src.codePointAt(i);
          const bad = String.fromCodePoint(cp);
          throw new Error(`${name}：位置 ${i} 的字符「${bad}」不在支持字符集（${allowedDesc}）内`);
        }
        out.push(`[${hit}]`);
        i += hit.length;
      }
      return out.join("");
    },
    decode(text) {
      const src = String(text ?? "").replace(/\r\n?/g, "\n");
      if (!src.trim()) throw new Error(`${name}：密文不能为空`);
      const out = [];
      let i = 0;
      while (i < src.length) {
        const ch = src[i];
        if (ch === "\n") {
          out.push("\n");
          i++;
          continue;
        }
        if (ch === " " || ch === "\t") {
          out.push(" ");
          i++;
          continue;
        }
        if (ch === "[") {
          const close = src.indexOf("]", i + 1);
          if (close < 0) throw new Error(`${name}：位置 ${i} 缺少闭合括号 ]`);
          const tok = src.slice(i + 1, close);
          if (!unitSet.has(tok)) {
            throw new Error(`${name}：记号「[${tok}]」不在支持符号集（${allowedDesc}）内`);
          }
          out.push(tok);
          i = close + 1;
          continue;
        }
        const cp = src.codePointAt(i);
        const bad = String.fromCodePoint(cp);
        throw new Error(`${name}：位置 ${i} 遇到非法字符「${bad}」（需输入如 ${sample} 的方括号符号记号）`);
      }
      return out.join("");
    },
  };
}

export const hylianWindWakerOp = makeBracketAlphabetOp({
  shortId: "sym-hylian-wind-waker",
  name: "海拉鲁文（风之杖 71 假名）",
  desc: "片假名/平假名 71 音节 ↔ 风之杖海拉鲁图符载体（46 清音 + 20 浊音 + 5 半浊音，不含数字与拉丁字母）；可视化键盘与输出绑定原始未重绘字形",
  units: KATAKANA_71,
  caseSensitive: true,
  hiraganaToKatakana: true,
  allowedDesc: "71 个清音/浊音/半浊音片假名（兼容对应平假名）",
  sampleToken: "[ゼ]",
});

export const hylianTwilightPrincessOp = makeBracketAlphabetOp({
  shortId: "sym-hylian-twilight-princess",
  name: "海拉鲁文（黄昏公主 GC/Wii）",
  desc: "拉丁字母 52 位 ↔ 黄昏公主海拉鲁图符载体（大写 A–Z 对应 GameCube 正向字形，小写 a–z 对应 Wii 水平镜像字形，不含数字）；严格区分大小写",
  units: CASE_52,
  caseSensitive: true,
  allowedDesc: "大写 A–Z（GameCube 正向）与小写 a–z（Wii 镜像）",
  sampleToken: "[Z]",
});

export const hylianOcarinaOfTimeOp = makeBracketAlphabetOp({
  shortId: "sym-hylian-ocarina-of-time",
  name: "海拉鲁文（时之笛 46 清音）",
  desc: "片假名/平假名 46 基础五十音 ↔ 时之笛海拉鲁图符载体（不含浊音/半浊音、数字与拉丁字母）；可视化键盘与输出绑定原始未重绘字形",
  units: KATAKANA_46,
  caseSensitive: true,
  hiraganaToKatakana: true,
  allowedDesc: "46 个基础五十音片假名（兼容对应平假名，不含浊音/半浊音）",
  sampleToken: "[オ]",
});

export const genshinInazumanOp = makeBracketAlphabetOp({
  shortId: "sym-genshin-inazuman",
  name: "稻妻文字（原神）",
  desc: "A–Z 与异体 s（27 符）↔ 原神稻妻文字图符载体（大写 A–Z 为标准 26 字母，小写 s 为稻妻 S/Z 异体字形）；严格按 27 符精确对应",
  units: INAZUMAN_27,
  caseSensitive: true,
  allowedDesc: "大写 A–Z 与小写异体 s（共 27 符）",
  sampleToken: "[I]",
});

export const iokharicOp = makeBracketAlphabetOp({
  shortId: "sym-iokharic",
  name: "约卡里克龙语文字（D&D）",
  desc: "A–Z 与 0–9（36 符）↔ 龙与地下城龙语约卡里克（Iokharic）图符载体；编码自动转大写，解码输出大写字母与数字",
  units: ALNUM_36,
  caseSensitive: false,
  allowedDesc: "拉丁字母 A–Z 与数字 0–9（共 36 符）",
  sampleToken: "[D]",
});

export const matoranOp = makeBracketAlphabetOp({
  shortId: "sym-matoran",
  name: "马托兰文字（生化战士）",
  desc: "A–Z 与六边形 K 变体 k（27 符）↔ 生化战士马托兰圆形图符载体（大写 A–Z 为标准圆形字母，小写 k 为六边形变体 K）",
  units: MATORAN_27,
  caseSensitive: true,
  allowedDesc: "大写 A–Z（标准圆形）与小写 k（六边形 K 变体，共 27 符）",
  sampleToken: "[M]",
});

export const sheikahOp = makeBracketAlphabetOp({
  shortId: "sym-sheikah",
  name: "希卡文字（旷野之息）",
  desc: "A–Z、0–9 与 ! - . ?（40 符）↔ 塞尔达传说旷野之息希卡几何方阵图符载体；编码自动转大写",
  units: SHEIKAH_40,
  caseSensitive: false,
  allowedDesc: "拉丁字母 A–Z、数字 0–9 与标点 ! - . ?（共 40 符）",
  sampleToken: "[S]",
});

export const simlishOp = makeBracketAlphabetOp({
  shortId: "sym-simlish",
  name: "模拟市民文字（Simlish）",
  desc: "A–Z 与 a–z（52 符）↔ 模拟市民 Simlish 大小写独立图符载体（严格区分大小写，不含数字与标点）",
  units: CASE_52,
  caseSensitive: true,
  allowedDesc: "大写 A–Z 与小写 a–z（共 52 符）",
  sampleToken: "[S]",
});

export const genshinSumeruOp = makeBracketAlphabetOp({
  shortId: "sym-genshin-sumeru",
  name: "须弥文字（原神）",
  desc: "A–Z（26 符）↔ 原神须弥地区类天城体书法图符载体；编码自动转大写，不含数字与标点",
  units: UPPER_AZ,
  caseSensitive: false,
  allowedDesc: "拉丁字母 A–Z（共 26 符）",
  sampleToken: "[S]",
});

export const genshinTeyvatOp = makeBracketAlphabetOp({
  shortId: "sym-genshin-teyvat",
  name: "提瓦特通用文字（原神）",
  desc: "A–Z（26 符）↔ 原神提瓦特类哥特体通用文字图符载体；编码自动转大写，不含数字与标点",
  units: UPPER_AZ,
  caseSensitive: false,
  allowedDesc: "拉丁字母 A–Z（共 26 符）",
  sampleToken: "[T]",
});

export const vulcanOp = makeBracketAlphabetOp({
  shortId: "sym-vulcan",
  name: "瓦肯文字（星际迷航）",
  desc: "A–Z（26 符）↔ 星际迷航瓦肯简化 26 字母图符载体；编码自动转大写，不含数字与标点",
  units: UPPER_AZ,
  caseSensitive: false,
  allowedDesc: "拉丁字母 A–Z（共 26 符）",
  sampleToken: "[S]",
});

export const atlanteanOp = makeBracketAlphabetOp({
  shortId: "sym-atlantean",
  name: "亚特兰蒂斯文字（20 原图子集）",
  desc: "离线已采集的 20 个未重绘亚特兰蒂斯原图（A、D、E、I、L、N、S、T、Y、二合字母 CH 与数字 0–9）双向编解码；未采集字母显式报错不臆造",
  units: ATLANTEAN_20,
  caseSensitive: false,
  allowedDesc: "已采集 20 符：A D E I L N S T Y、CH 与 0–9",
  sampleToken: "[A]",
});

export const aslOp = makeBracketAlphabetOp({
  shortId: "sym-asl",
  name: "美国手语指拼字母（ASL）",
  desc: "A–Z（26 符）↔ 美国手语单手拼读（AMA）26 字母图符载体；编码自动转大写，不含数字与整词手势",
  units: UPPER_AZ,
  caseSensitive: false,
  allowedDesc: "拉丁字母 A–Z（共 26 符）",
  sampleToken: "[A]",
});

export const voynichEvaOp = makeBracketAlphabetOp({
  shortId: "sym-voynich-eva",
  name: "伏尼契手稿 EVA 字母表",
  desc: "EVA 25 小写字母（a–v, x–z，不含 w）与横杠变体 K（共 26 符）↔ 伏尼契手稿图符载体；严格区分小写与大写 K",
  units: VOYNICH_26,
  caseSensitive: true,
  allowedDesc: "小写 a–v、x–z（不含 w）与大写变体 K（共 26 符）",
  sampleToken: "[v]",
});

export const newAlphabetCrouwelOp = makeBracketAlphabetOp({
  shortId: "sym-new-alphabet-crouwel",
  name: "克劳威尔新字母表（1967）",
  desc: "A–Z 与 0–9（36 符）↔ Wim Crouwel 1967 年直交栅格 New Alphabet 图符载体（原字体中 0 与 O 图形相同，记号保持区分）",
  units: ALNUM_36,
  caseSensitive: false,
  allowedDesc: "拉丁字母 A–Z 与数字 0–9（共 36 符）",
  sampleToken: "[A]",
});

export const dniNumeralsOp = {
  id: NS + "sym-dni-numerals",
  cat: CAT,
  name: "德尼二十五进制数字（D'ni）",
  desc: "非负十进制整数 ↔ Myst / Riven 德尼二十五进制位值记号（[0]–[24] 与独立单符 [25]）；支持多整数空格分隔与大整数转换",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", decode: "decode" },
  tags: ["domain:encoding", "data:text"],
  inputEditor: { version: 1, kind: "symbol-keyboard" },
  params: [
    {
      key: "form25",
      label: "整数 25 表示",
      type: "select",
      default: "positional",
      options: [
        { value: "positional", label: "标准二十五进制 [1][0]" },
        { value: "single25", label: "独立第 26 符 [25]" },
      ],
    },
  ],
  encode(text, params = {}) {
    const raw = String(text ?? "").replace(/\r\n?/g, "\n");
    if (!raw.trim()) throw new Error("德尼数字：输入不能为空（需为非负十进制整数）");
    const useSingle25 = params?.form25 === "single25";
    const lines = raw.split("\n");
    const outLines = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        outLines.push("");
        continue;
      }
      const nums = trimmed.split(/\s+/);
      const encodedLine = [];
      for (const tok of nums) {
        if (!/^\d+$/.test(tok)) {
          throw new Error(`德尼数字：「${tok}」不是合法非负十进制整数`);
        }
        const n = BigInt(tok);
        if (n > MAX_DNI_VALUE) {
          throw new Error(`德尼数字：整数「${tok}」超过上限 10^30`);
        }
        if (useSingle25 && n === 25n) {
          encodedLine.push("[25]");
          continue;
        }
        if (n === 0n) {
          encodedLine.push("[0]");
          continue;
        }
        const digits = [];
        let x = n;
        while (x > 0n) {
          digits.unshift(Number(x % 25n));
          x /= 25n;
        }
        encodedLine.push(digits.map((d) => `[${d}]`).join(""));
      }
      outLines.push(encodedLine.join(" "));
    }
    return outLines.join("\n");
  },
  decode(text) {
    const raw = String(text ?? "").replace(/\r\n?/g, "\n");
    if (!raw.trim()) throw new Error("德尼数字：密文不能为空（需输入 [0]–[24] 或独立 [25] 记号）");
    const lines = raw.split("\n");
    const outLines = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        outLines.push("");
        continue;
      }
      const groups = trimmed.split(/\s+/);
      const decodedLine = [];
      for (const group of groups) {
        const digits = [];
        let i = 0;
        while (i < group.length) {
          if (group[i] !== "[") {
            throw new Error(`德尼数字：「${group}」含非法字符（每位数需写作 [0]–[24] 或独立 [25]）`);
          }
          const close = group.indexOf("]", i + 1);
          if (close < 0) throw new Error(`德尼数字：「${group}」缺少闭合括号 ]`);
          const inner = group.slice(i + 1, close);
          if (!/^(?:0|[1-9]\d*)$/.test(inner)) {
            throw new Error(`德尼数字：记号「[${inner}]」不是合法数字`);
          }
          const val = Number(inner);
          if (!Number.isInteger(val) || val < 0 || val > 25) {
            throw new Error(`德尼数字：位值 ${val} 超界（仅支持 0–24 与独立单符 25）`);
          }
          digits.push(val);
          i = close + 1;
        }
        if (digits.length === 0) throw new Error("德尼数字：空数位组");
        if (digits.length > MAX_DNI_DIGITS) {
          throw new Error(`德尼数字：单个数位串长度超过上限 ${MAX_DNI_DIGITS}`);
        }
        if (digits.length === 1 && digits[0] === 25) {
          decodedLine.push("25");
          continue;
        }
        if (digits.includes(25)) {
          throw new Error("德尼数字：独立单符 [25] 只能单独表示 25，不能与其他二十五进制数位拼接");
        }
        let acc = 0n;
        for (const d of digits) acc = acc * 25n + BigInt(d);
        decodedLine.push(acc.toString());
      }
      outLines.push(decodedLine.join(" "));
    }
    return outLines.join("\n");
  },
};

export const nyctographyOp = makeBracketAlphabetOp({
  shortId: "sym-nyctography",
  name: "刘易斯·卡罗尔夜写字母（Nyctography）",
  desc: "A–Z 与 0–9（36 符）↔ 刘易斯·卡罗尔 1891 年方形盲写夜写字母图符载体；编码自动转大写",
  units: ALNUM_36,
  caseSensitive: false,
  allowedDesc: "拉丁字母 A–Z 与数字 0–9（共 36 符）",
  sampleToken: "[A]",
});

export const unownOp = makeBracketAlphabetOp({
  shortId: "sym-unown",
  name: "未知图腾字母（Pokémon Unown / Zarbi）",
  desc: "A–Z 与 ? !（28 符）↔ 宝可梦 #201 未知图腾（Unown / Zarbi）28 形态图符载体；不含数字 0–9",
  units: UNOWN_28,
  caseSensitive: false,
  allowedDesc: "拉丁字母 A–Z 与标点 ? !（共 28 符，不含数字）",
  sampleToken: "[U]",
});

export const symbolFontOp = {
  id: NS + "sym-symbol-font",
  cat: CAT,
  name: "Symbol 字体希腊字母映射",
  desc: "拉丁字母 A–Z / a–z（52 符）↔ Adobe / Windows Symbol 字体对应 Unicode 希腊与变体符号（Α–Ζ、α–ζ、ϑ、ς、ϕ、ϖ）；严格双向可逆",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", decode: "decode" },
  tags: ["domain:encoding", "data:text"],
  inputEditor: { version: 1, kind: "symbol-keyboard" },
  params: [],
  encode(text) {
    const src = String(text ?? "").replace(/\r\n?/g, "\n");
    if (!src.trim()) throw new Error("Symbol 字体映射：输入不能为空");
    const out = [];
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (ch === "\n") { out.push("\n"); continue; }
      if (ch === " " || ch === "\t") { out.push(" "); continue; }
      const mapped = SYMBOL_FONT_MAP[ch];
      if (!mapped) {
        throw new Error(`Symbol 字体映射：位置 ${i} 的字符「${ch}」不在 52 个拉丁字母（A–Z / a–z）范围内`);
      }
      out.push(mapped);
    }
    return out.join("");
  },
  decode(text) {
    const src = String(text ?? "").replace(/\r\n?/g, "\n");
    if (!src.trim()) throw new Error("Symbol 字体映射：密文不能为空");
    const out = [];
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (ch === "\n") { out.push("\n"); continue; }
      if (ch === " " || ch === "\t") { out.push(" "); continue; }
      const mapped = SYMBOL_FONT_REV.get(ch);
      if (!mapped) {
        throw new Error(`Symbol 字体映射：位置 ${i} 的符号「${ch}」不在 52 个 Symbol 字体希腊字符集内`);
      }
      out.push(mapped);
    }
    return out.join("");
  },
};

export const OPS = [
  hylianWindWakerOp,
  hylianTwilightPrincessOp,
  hylianOcarinaOfTimeOp,
  genshinInazumanOp,
  iokharicOp,
  matoranOp,
  sheikahOp,
  simlishOp,
  genshinSumeruOp,
  genshinTeyvatOp,
  vulcanOp,
  atlanteanOp,
  aslOp,
  voynichEvaOp,
  newAlphabetCrouwelOp,
  dniNumeralsOp,
  nyctographyOp,
  unownOp,
  symbolFontOp,
];

for (const op of OPS) {
  const shortId = op.id.slice(NS.length);
  if (SYM_BATCH_4_EDU[shortId]) op.education = SYM_BATCH_4_EDU[shortId];
}
