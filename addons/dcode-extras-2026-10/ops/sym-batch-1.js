/*
 * Pictorial Alphabets Batch 1 — 20 pure-JS bidirectional codecs paired with
 * unredrawn original-image symbol keyboards. Zero DOM or network dependencies.
 */

import SYM_BATCH_1_EDU from "../education/sym-batch-1-edu.js";

const CAT = "dcode-extras-2026-10/cat-symbol";
const NS = "dcode-extras-2026-10/";
const A26 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const a26 = "abcdefghijklmnopqrstuvwxyz";
const D10 = "0123456789";
const D9 = "123456789";

const COMMON_META = {
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", decode: "decode" },
  tags: ["domain:encoding", "data:text"],
  inputEditor: { version: 1, kind: "symbol-keyboard" },
};

function normLines(text) {
  return String(text ?? "").replace(/\r\n?/g, "\n");
}

function makeBracketCodec({
  shortId,
  name,
  desc,
  allowedChars,
  caseSensitive = false,
  spaceToken = " ",
  extraDecodeTokens = null,
  params = [],
  outOfRangeHint,
}) {
  const encMap = new Map();
  const decMap = new Map();
  for (const ch of allowedChars) {
    const tok = `[${ch}]`;
    encMap.set(ch, tok);
    decMap.set(tok, ch);
  }
  if (extraDecodeTokens) {
    for (const [tok, val] of Object.entries(extraDecodeTokens)) {
      decMap.set(tok, val);
    }
  }
  const useExplicitSpace = spaceToken !== " ";
  if (useExplicitSpace) {
    decMap.set(spaceToken, " ");
  }

  return {
    id: NS + shortId,
    cat: CAT,
    ...COMMON_META,
    name,
    desc,
    params,
    encode(text) {
      const s = normLines(text);
      if (!s) return "";
      const out = [];
      let i = 0;
      for (const ch of s) {
        if (ch === "\n") { out.push("\n"); i++; continue; }
        if (ch === " ") { out.push(spaceToken); i++; continue; }
        const key = caseSensitive ? ch : ch.toUpperCase();
        const tok = encMap.get(key);
        if (tok === undefined) {
          throw new Error(`位置 ${i} 的字符「${ch}」不在该字母表支持范围内（${outOfRangeHint}）`);
        }
        out.push(tok);
        i += ch.length;
      }
      return out.join("");
    },
    decode(text) {
      const s = normLines(text);
      if (!s) return "";
      const out = [];
      let i = 0;
      while (i < s.length) {
        const ch = s[i];
        if (ch === "\n") { out.push("\n"); i++; continue; }
        if (ch === " ") { out.push(" "); i++; continue; }
        if (ch === "[") {
          const end = s.indexOf("]", i + 1);
          if (end < 0) throw new Error(`位置 ${i} 缺少闭合方括号「]」`);
          const tok = s.slice(i, end + 1);
          const val = decMap.get(tok);
          if (val === undefined) {
            throw new Error(`位置 ${i} 的图符载体记号「${tok}」不在该字母表内（${outOfRangeHint}）`);
          }
          out.push(val);
          i = end + 1;
          continue;
        }
        throw new Error(`位置 ${i} 遇到非法载体字符「${ch}」（请使用方括号图符记号或通过图片键盘点选输入）`);
      }
      return out.join("");
    },
  };
}

// 1. Alternian (Homestuck classic A-Z + Hiveswap new a-z, 52 glyphs)
export const alternianOps = makeBracketCodec({
  shortId: "sym-alternian",
  name: "Alternian 字母表（Homestuck / Hiveswap）",
  desc: "区分大小写 52 字符：大写 A-Z 对应旧版 Homestuck 倒置魔族文字形，小写 a-z 对应新版 Hiveswap 字形；空格与换行保留，不支持数字与标点",
  allowedChars: A26 + a26,
  caseSensitive: true,
  outOfRangeHint: "仅支持大写 A-Z（旧版）与小写 a-z（新版）及空格/换行",
});

// 2. Amphibia (Newtopia frog runes, 26 glyphs)
export const amphibiaOps = makeBracketCodec({
  shortId: "sym-amphibia",
  name: "Amphibia 蛙文字母表（奇幻沼泽）",
  desc: "《奇幻沼泽》新托邦 26 字母表（A-Z，不区分大小写）；空格与换行保留，不含数字与标点",
  allowedChars: A26,
  caseSensitive: false,
  outOfRangeHint: "仅支持英文字母 A-Z 及空格/换行",
});

// 3. Aurebesh (Star Wars Galactic Basic, 35 glyphs: A-Z + 8 digraphs + $)
const AUREBESH_DIGRAPHS = ["CH", "AE", "EO", "KH", "NG", "OO", "SH", "TH"];
const AUREBESH_DEC = new Map([
  ...[...A26].map((c) => [`[${c}]`, c]),
  ...AUREBESH_DIGRAPHS.map((d) => [`[${d}]`, d]),
  ["[$]", "$"],
]);

export const aurebeshOps = {
  id: NS + "sym-aurebesh",
  cat: CAT,
  ...COMMON_META,
  name: "Aurebesh 字母表（星球大战银河标准语）",
  desc: "《星球大战》Aurebesh 35 图符：26 基础字母 A-Z、8 个官方双字母合字（CH/AE/EO/KH/NG/OO/SH/TH，Æ 自动归一为 AE）及银河信用点 $；空格与换行保留，不含数字",
  params: [
    { key: "digraphs", label: "合并官方双字母合字 (CH/AE/EO/KH/NG/OO/SH/TH)", type: "bool", default: true },
  ],
  encode(text, p) {
    const s = normLines(text);
    if (!s) return "";
    const useDigraphs = !p || p.digraphs !== false;
    const out = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      if (ch === "$") { out.push("[$]"); i++; continue; }
      const up = ch.toUpperCase();
      if (up === "Æ") {
        out.push(useDigraphs ? "[AE]" : "[A][E]");
        i++;
        continue;
      }
      if (useDigraphs && i + 1 < s.length) {
        const pair = (s[i] + s[i + 1]).toUpperCase();
        if (AUREBESH_DIGRAPHS.includes(pair)) {
          out.push(`[${pair}]`);
          i += 2;
          continue;
        }
      }
      if (A26.includes(up)) {
        out.push(`[${up}]`);
        i++;
        continue;
      }
      throw new Error(`位置 ${i} 的字符「${ch}」不在 Aurebesh 支持范围内（仅支持 A-Z、Æ、双字母合字与 $ 及空格/换行）`);
    }
    return out.join("");
  },
  decode(text) {
    const s = normLines(text);
    if (!s) return "";
    const out = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      if (ch === "[") {
        const end = s.indexOf("]", i + 1);
        if (end < 0) throw new Error(`位置 ${i} 缺少闭合方括号「]」`);
        const tok = s.slice(i, end + 1);
        const val = AUREBESH_DEC.get(tok);
        if (val === undefined) {
          throw new Error(`位置 ${i} 的 Aurebesh 图符记号「${tok}」非法（应为 [A]..[Z]、[CH]/[AE]/[EO]/[KH]/[NG]/[OO]/[SH]/[TH] 或 [$]）`);
        }
        out.push(val);
        i = end + 1;
        continue;
      }
      throw new Error(`位置 ${i} 遇到非法载体字符「${ch}」（请使用方括号图符记号或图片键盘输入）`);
    }
    return out.join("");
  },
};

// 4. Ballet Alphabet (61 glyphs: A-Z, a-z, 1-9; NO 0!)
export const balletOps = makeBracketCodec({
  shortId: "sym-ballet",
  name: "芭蕾舞姿字母表（Ballet Alphabet）",
  desc: "区分大小写 61 剪影图符：大写 A-Z、左右对称小写 a-z 与数字 1-9（原表不含数字 0）；空格与换行保留",
  allowedChars: A26 + a26 + D9,
  caseSensitive: true,
  outOfRangeHint: "仅支持 A-Z、a-z 与数字 1-9（不含数字 0）及空格/换行",
});

// 5. Outer Rim Basic (Star Wars, 36 glyphs: A-Z + 0-9)
export const outerRimOps = makeBracketCodec({
  shortId: "sym-outer-rim",
  name: "外环星域字母表（Outer Rim Basic）",
  desc: "《星球大战》外环星域 36 图符（A-Z 与 0-9，不区分大小写）；空格与换行保留，不含标点",
  allowedChars: A26 + D10,
  caseSensitive: false,
  outOfRangeHint: "仅支持英文字母 A-Z、数字 0-9 及空格/换行",
});

// 6. Chappe Optical Telegraph Alphabet (36 glyphs: A-I, K-Z (no J) + 0-9 + &)
export const chappeOps = makeBracketCodec({
  shortId: "sym-chappe",
  name: "夏普光学电报字母表（Chappe Alphabet）",
  desc: "1793 年克劳德·夏普光学信号塔拼字表 36 图符：25 字母（A-I、K-Z，原表无 J）、数字 0-9 与符号 &（不区分大小写）；空格与换行保留",
  allowedChars: "ABCDEFGHIKLMNOPQRSTUVWXYZ" + D10 + "&",
  caseSensitive: false,
  outOfRangeHint: "仅支持 25 字母（不含 J）、数字 0-9、& 及空格/换行",
});

// 7. Circular Glyphs (37 glyphs: A-Z + 0-9 + explicit space glyph [SP])
export const circularGlyphsOps = makeBracketCodec({
  shortId: "sym-circular-glyphs",
  name: "圆弧象限字母表（Circular Glyphs）",
  desc: "四象限圆弧几何字母表 37 图符：A-Z、0-9（不区分大小写）及独立空格图符 [SP]；换行保留，不含标点",
  allowedChars: A26 + D10,
  caseSensitive: false,
  spaceToken: "[SP]",
  outOfRangeHint: "仅支持英文字母 A-Z、数字 0-9 及空格（映射为 [SP]）/换行",
});

// 8. Dinotopia Footprint Alphabet (36 glyphs: A-Z + 0-9)
export const dinotopiaOps = makeBracketCodec({
  shortId: "sym-dinotopia",
  name: "恐龙帝国爪印字母表（Dinotopia）",
  desc: "James Gurney《恐龙帝国》三趾爪印 36 图符（A-Z 与 0-9，不区分大小写）；空格与换行保留，不含标点",
  allowedChars: A26 + D10,
  caseSensitive: false,
  outOfRangeHint: "仅支持英文字母 A-Z、数字 0-9 及空格/换行",
});

// 9. Dothraki Fan Script (34 glyphs: 23 letters (no C/U/X) + 9 digraphs + [SP] + [.])
const DOTHRAKI_SINGLE = new Set([..."ABDEFGHIJKLMNOPQRSTVWYZ"]);
const DOTHRAKI_DIGRAPHS = ["AA", "CH", "EE", "II", "KH", "OO", "SH", "TH", "ZH"];
const DOTHRAKI_DEC = new Map([
  ...[...DOTHRAKI_SINGLE].map((c) => [`[${c}]`, c]),
  ...DOTHRAKI_DIGRAPHS.map((d) => [`[${d}]`, d]),
  ["[SP]", " "],
  ["[.]", "."],
]);

export const dothrakiOps = {
  id: NS + "sym-dothraki",
  cat: CAT,
  ...COMMON_META,
  name: "多斯拉克字母表（Dothraki 同人文字）",
  desc: "《权力的游戏》多斯拉克语同人字母表 34 图符：23 基础字母（不含独立 C、U、X）、9 个双字母合字（AA/CH/EE/II/KH/OO/SH/TH/ZH）、独立空格图符 [SP] 及句逗号通用符 [.]",
  params: [],
  encode(text) {
    const s = normLines(text);
    if (!s) return "";
    const out = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "\n") { out.push("\n"); i++; continue; }
      if (ch === " ") { out.push("[SP]"); i++; continue; }
      if (ch === "." || ch === ",") { out.push("[.]"); i++; continue; }
      if (i + 1 < s.length) {
        const pair = (s[i] + s[i + 1]).toUpperCase();
        if (DOTHRAKI_DIGRAPHS.includes(pair)) {
          out.push(`[${pair}]`);
          i += 2;
          continue;
        }
      }
      const up = ch.toUpperCase();
      if (DOTHRAKI_SINGLE.has(up)) {
        out.push(`[${up}]`);
        i++;
        continue;
      }
      throw new Error(`位置 ${i} 的字符「${ch}」不在多斯拉克字母表内（无独立 C、U、X 及数字；C 仅支持合字 CH）`);
    }
    return out.join("");
  },
  decode(text) {
    const s = normLines(text);
    if (!s) return "";
    const out = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      if (ch === "[") {
        const end = s.indexOf("]", i + 1);
        if (end < 0) throw new Error(`位置 ${i} 缺少闭合方括号「]」`);
        const tok = s.slice(i, end + 1);
        const val = DOTHRAKI_DEC.get(tok);
        if (val === undefined) {
          throw new Error(`位置 ${i} 的多斯拉克图符记号「${tok}」非法`);
        }
        out.push(val);
        i = end + 1;
        continue;
      }
      throw new Error(`位置 ${i} 遇到非法载体字符「${ch}」（请使用方括号图符记号或图片键盘输入）`);
    }
    return out.join("");
  },
};

// 10. FEZ Zu Alphabet & Numerals (40 glyphs: 24 letters no Q/V, 0-9, alt 3b-7b, 10)
const FEZ_LETTERS = new Set([..."ABCDEFGHIJKLMNOPRSTUWXYZ"]);
const FEZ_ALT_DIGITS = new Set(["3", "4", "5", "6", "7"]);
const FEZ_DEC = new Map([
  ...[...FEZ_LETTERS].map((c) => [`[${c}]`, c]),
  ...[...D10].map((d) => [`[${d}]`, d]),
  ["[3b]", "3"],
  ["[4b]", "4"],
  ["[5b]", "5"],
  ["[6b]", "6"],
  ["[7b]", "7"],
  ["[10]", "10"],
]);

export const fezOps = {
  id: NS + "sym-fez",
  cat: CAT,
  ...COMMON_META,
  name: "FEZ Zu 方块字母表（FEZ Alphabet）",
  desc: "游戏《FEZ》Zu 文明 40 图符：24 字母（原表 Q 与 K 共形、V 与 U 共形）、主数字 0-9、3-7 异体数字 [3b]..[7b] 及数字 10 [10]；可选按游戏规则合并 Q→K / V→U",
  params: [
    {
      key: "digitVariant",
      label: "数字字形",
      type: "select",
      default: "primary",
      options: [
        { value: "primary", label: "主字形 (0-9)" },
        { value: "alternate", label: "异体字形 (3-7 异体 + 10)" },
      ],
    },
    { key: "mergeQV", label: "按游戏规则合并 Q→K / V→U", type: "bool", default: false },
  ],
  encode(text, p) {
    const s = normLines(text);
    if (!s) return "";
    const alt = (p && p.digitVariant) === "alternate";
    const mergeQV = Boolean(p && p.mergeQV);
    const out = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      if (alt && s.startsWith("10", i)) {
        out.push("[10]");
        i += 2;
        continue;
      }
      if (D10.includes(ch)) {
        out.push(alt && FEZ_ALT_DIGITS.has(ch) ? `[${ch}b]` : `[${ch}]`);
        i++;
        continue;
      }
      let up = ch.toUpperCase();
      if (mergeQV) {
        if (up === "Q") up = "K";
        else if (up === "V") up = "U";
      }
      if (FEZ_LETTERS.has(up)) {
        out.push(`[${up}]`);
        i++;
        continue;
      }
      if (up === "Q" || up === "V") {
        throw new Error(`位置 ${i} 的字母「${ch}」在 FEZ 字母表中无独立字形（游戏中 Q=K、V=U，可开启 mergeQV 参数自动合并）`);
      }
      throw new Error(`位置 ${i} 的字符「${ch}」不在 FEZ 字母表内（仅支持 24 字母、数字 0-9 及空格/换行）`);
    }
    return out.join("");
  },
  decode(text) {
    const s = normLines(text);
    if (!s) return "";
    const out = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      if (ch === "[") {
        const end = s.indexOf("]", i + 1);
        if (end < 0) throw new Error(`位置 ${i} 缺少闭合方括号「]」`);
        const tok = s.slice(i, end + 1);
        const val = FEZ_DEC.get(tok);
        if (val === undefined) {
          throw new Error(`位置 ${i} 的 FEZ 图符记号「${tok}」非法`);
        }
        out.push(val);
        i = end + 1;
        continue;
      }
      throw new Error(`位置 ${i} 遇到非法载体字符「${ch}」（请使用方括号图符记号或图片键盘输入）`);
    }
    return out.join("");
  },
};

// 11. Tolkien's Goblin Alphabet (31 PNGs: A-Z + _ repeat mark + [EE]/[EE2] + 2 disabled errata refs)
export const goblinTolkienOps = makeBracketCodec({
  shortId: "sym-goblin-tolkien",
  name: "托尔金地精字母表（Tolkien Goblin Alphabet）",
  desc: "托尔金《圣诞老爸的来信》（1932/1936）地精人形字母表：26 字母 A-Z 与下划线重复标记 _（不区分大小写），解码亦支持 [EE]/[EE2] 双 E 组合原图",
  allowedChars: A26 + "_",
  caseSensitive: false,
  extraDecodeTokens: { "[EE]": "EE", "[EE2]": "EE" },
  outOfRangeHint: "仅支持英文字母 A-Z、下划线重复符 _（及解码 [EE]/[EE2]）与空格/换行",
});

// 12. Hymnos Alphabet (Ar Tonelico, 52 glyphs: A-Z + a-z)
export const hymnosOps = makeBracketCodec({
  shortId: "sym-hymnos",
  name: "Hymnos 字母表（魔塔大陆 Ar Tonelico）",
  desc: "《魔塔大陆》Hymnos 圆形与圆弧字母表 52 图符（区分大小写 A-Z 与 a-z）；仅做字符转写载体，不翻译 Hymnos 语法",
  allowedChars: A26 + a26,
  caseSensitive: true,
  outOfRangeHint: "仅支持区分大小写英文字母 A-Z、a-z 及空格/换行",
});

// 13. Infernal Alphabet (D&D 5e, 62 glyphs: A-Z + a-z + 0-9)
export const infernalOps = makeBracketCodec({
  shortId: "sym-infernal",
  name: "炼狱语字母表（D&D Infernal）",
  desc: "《龙与地下城》九层地狱炼狱语 62 图符（区分大小写 A-Z、a-z 与数字 0-9）；空格与换行保留，不含标点",
  allowedChars: A26 + a26 + D10,
  caseSensitive: true,
  outOfRangeHint: "仅支持区分大小写 A-Z、a-z、数字 0-9 及空格/换行",
});

// 14. Kirby and the Forgotten Land (38 glyphs: A-Z + 0-9 + ! + ?)
export const kirbyForgottenOps = makeBracketCodec({
  shortId: "sym-kirby-forgotten",
  name: "星之卡比探索发现字母表（Kirby Forgotten Land）",
  desc: "《星之卡比 探索发现》（2022）新世界 38 图符（A-Z、0-9、! 与 ?，不区分大小写）；空格与换行保留",
  allowedChars: A26 + D10 + "!?",
  caseSensitive: false,
  outOfRangeHint: "仅支持 A-Z、0-9、!、? 及空格/换行",
});

// 15. Kromagg Alphabet (Sliders, 20 glyphs: ABDEFHIJLMNOPQRSTUVX; no C/G/K/W/Y/Z)
export const kromaggOps = makeBracketCodec({
  shortId: "sym-kromagg",
  name: "Kromagg 字母表（美剧 Sliders）",
  desc: "美剧《旅行者》（1995-2000）Kromagg 20 个已考证字母图符（不含 C、G、K、W、Y、Z 且无数字，不区分大小写）；空格与换行保留",
  allowedChars: "ABDEFHIJLMNOPQRSTUVX",
  caseSensitive: false,
  outOfRangeHint: "仅支持 20 字母 ABDEFHIJLMNOPQRSTUVX（不含 C/G/K/W/Y/Z 与数字）及空格/换行",
});

// 16. Kryptonian Alphabet (Smallville, 36 glyphs: A-Z + 0-9)
export const kryptonianOps = makeBracketCodec({
  shortId: "sym-kryptonian",
  name: "氪星字母表（Smallville Kryptonian）",
  desc: "《超人前传》氪星几何文字 36 图符（A-Z 与 0-9，不区分大小写）；空格与换行保留，不含标点",
  allowedChars: A26 + D10,
  caseSensitive: false,
  outOfRangeHint: "仅支持英文字母 A-Z、数字 0-9 及空格/换行",
});

// 17. Alphabet of the Magi / Characters of Raphael (20 Hebrew-derived glyphs)
const MAGI_TABLE = [
  ["א", "A", ["A"]],
  ["ב", "B", ["B"]],
  ["ג", "G", ["G"]],
  ["ד", "D", ["D"]],
  ["ה", "E", ["E"]],
  ["ו", "V", ["V", "F", "U", "W", "Y"]],
  ["ח", "H", ["H"]],
  ["י", "I", ["I", "J"]],
  ["כ", "K", ["K"]],
  ["ל", "L", ["L"]],
  ["מ", "M", ["M"]],
  ["נ", "N", ["N"]],
  ["ע", "O", ["O"]],
  ["פ", "P", ["P"]],
  ["ק", "Q", ["Q"]],
  ["ר", "R", ["R"]],
  ["ש", "S", ["S"]],
  ["ת", "T", ["T"]],
  ["ס", "X", ["X"]],
  ["ז", "Z", ["Z"]],
];
const MAGI_HEB_TO_TOK = new Map(MAGI_TABLE.map(([h]) => [h, `[${h}]`]));
const MAGI_TOK_TO_HEB = new Map(MAGI_TABLE.map(([h]) => [`[${h}]`, h]));
const MAGI_TOK_TO_LAT = new Map(MAGI_TABLE.map(([h, lat]) => [`[${h}]`, lat]));
const MAGI_LAT_TO_TOK = new Map();
for (const [h, , lats] of MAGI_TABLE) {
  for (const l of lats) MAGI_LAT_TO_TOK.set(l, `[${h}]`);
}

export const magiRaphaelOps = {
  id: NS + "sym-magi-raphael",
  cat: CAT,
  ...COMMON_META,
  name: "术士字母表 / 拉斐尔字母（Alphabet of the Magi）",
  desc: "文艺复兴神秘学 20 符希伯来衍生字母表：hebrew 档与 20 个希伯来字母精确 1:1 双向转换；latin 档按传统对照转写（V/F/U/W/Y 共用 ו，I/J 共用 י，不含 C）",
  params: [
    {
      key: "script",
      label: "明文字母体系",
      type: "select",
      default: "hebrew",
      options: [
        { value: "hebrew", label: "希伯来字母 1:1 精确映射 (א..ת)" },
        { value: "latin", label: "传统拉丁转写 (无 C；V/F/U/W/Y→ו, I/J→י)" },
      ],
    },
  ],
  encode(text, p) {
    const s = normLines(text);
    if (!s) return "";
    const mode = (p && p.script) === "latin" ? "latin" : "hebrew";
    const out = [];
    let i = 0;
    for (const ch of s) {
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      const tok = mode === "latin"
        ? MAGI_LAT_TO_TOK.get(ch.toUpperCase())
        : MAGI_HEB_TO_TOK.get(ch);
      if (tok === undefined) {
        const hint = mode === "latin"
          ? "latin 档仅支持除 C 外的拉丁字母（V/F/U/W/Y→ו，I/J→י）"
          : "hebrew 档仅支持本表收录的 20 个希伯来字母（不含 ט、צ 与词尾形）";
        throw new Error(`位置 ${i} 的字符「${ch}」不受支持（${hint}）`);
      }
      out.push(tok);
      i += ch.length;
    }
    return out.join("");
  },
  decode(text, p) {
    const s = normLines(text);
    if (!s) return "";
    const mode = (p && p.script) === "latin" ? "latin" : "hebrew";
    const decMap = mode === "latin" ? MAGI_TOK_TO_LAT : MAGI_TOK_TO_HEB;
    const out = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      if (ch === "[") {
        const end = s.indexOf("]", i + 1);
        if (end < 0) throw new Error(`位置 ${i} 缺少闭合方括号「]」`);
        const tok = s.slice(i, end + 1);
        const val = decMap.get(tok);
        if (val === undefined) {
          throw new Error(`位置 ${i} 的术士字母图符记号「${tok}」非法（应为 [א]..[ת] 20 符之一）`);
        }
        out.push(val);
        i = end + 1;
        continue;
      }
      throw new Error(`位置 ${i} 遇到非法载体字符「${ch}」（请使用方括号图符记号或图片键盘输入）`);
    }
    return out.join("");
  },
};

// 18. Monklish Alphabet (Bloons TD, 28 glyphs: A-Z + ! + ?; NO digits!)
export const monklishOps = makeBracketCodec({
  shortId: "sym-monklish",
  name: "Monklish 猴语字母表（Bloons TD）",
  desc: "《气球塔防》Monklish 28 图符（A-Z、! 与 ?，不区分大小写；原表不含数字 0-9）；空格与换行保留",
  allowedChars: A26 + "!?",
  caseSensitive: false,
  outOfRangeHint: "仅支持 A-Z、!、?（不含数字 0-9）及空格/换行",
});

// 19. Moon Tactile Alphabet (William Moon, 1845; 27 glyphs: A-Z + # numeral prefix)
const MOON_DIGIT_TO_LETTER = { "1": "A", "2": "B", "3": "C", "4": "D", "5": "E", "6": "F", "7": "G", "8": "H", "9": "I", "0": "J" };
const MOON_LETTER_TO_DIGIT = { A: "1", B: "2", C: "3", D: "4", E: "5", F: "6", G: "7", H: "8", I: "9", J: "0" };

export const moonOps = {
  id: NS + "sym-moon",
  cat: CAT,
  ...COMMON_META,
  name: "Moon 盲用凸线字母表（Moon Alphabet, 1845）",
  desc: "1845 年 William Moon 发明的 27 符盲用凸线阅读字母表：A-Z 与数字前缀符 #（数字串自动加 [#] 并以 A=1..I=9, J=0 编码，空格或换行结束数字域）",
  params: [],
  encode(text) {
    const s = normLines(text);
    if (!s) return "";
    const out = [];
    let i = 0;
    let numSource = null; // null | "digits" | "hash"
    while (i < s.length) {
      const ch = s[i];
      if (ch === "\n" || ch === " ") {
        out.push(ch);
        numSource = null;
        i++;
        continue;
      }
      if (ch >= "0" && ch <= "9") {
        if (numSource === "hash") {
          throw new Error(`位置 ${i} 在显式「#」数字序列中混入十进制数字「${ch}」，请统一使用 0-9 或 # 加 A-J`);
        }
        if (numSource !== "digits") {
          out.push("[#]");
          numSource = "digits";
        }
        out.push(`[${MOON_DIGIT_TO_LETTER[ch]}]`);
        i++;
        continue;
      }
      if (ch === "#") {
        if (numSource !== null) {
          throw new Error(`位置 ${i} 在数字序列内重复出现前缀「#」`);
        }
        if (i + 1 >= s.length || !MOON_LETTER_TO_DIGIT[s[i + 1].toUpperCase()]) {
          throw new Error(`位置 ${i} 的数字前缀「#」后必须紧跟 A-J（分别代表 1-9 与 0）`);
        }
        out.push("[#]");
        numSource = "hash";
        i++;
        continue;
      }
      const up = ch.toUpperCase();
      if (A26.includes(up)) {
        if (numSource === "hash") {
          if (!MOON_LETTER_TO_DIGIT[up]) {
            throw new Error(`位置 ${i} 的字母「${ch}」不在 Moon 数字编码 A-J（1-9, 0）范围内`);
          }
          out.push(`[${up}]`);
          i++;
          continue;
        }
        if (numSource === "digits") {
          throw new Error(`位置 ${i} 的字母「${ch}」紧接在 Moon 数字后会产生歧义，请在数字与字母间加入空格或换行`);
        }
        out.push(`[${up}]`);
        i++;
        continue;
      }
      throw new Error(`位置 ${i} 的字符「${ch}」不在 Moon 字母表支持范围内（仅支持 A-Z、0-9 及空格/换行）`);
    }
    return out.join("");
  },
  decode(text) {
    const s = normLines(text);
    if (!s) return "";
    const out = [];
    let i = 0;
    let numMode = false;
    let sawDigit = false;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "\n" || ch === " ") {
        if (numMode && !sawDigit) throw new Error(`位置 ${i} 之前的数字前缀「[#]」后缺少 A-J 数字图符`);
        out.push(ch);
        numMode = false;
        sawDigit = false;
        i++;
        continue;
      }
      if (ch === "[") {
        const end = s.indexOf("]", i + 1);
        if (end < 0) throw new Error(`位置 ${i} 缺少闭合方括号「]」`);
        const tok = s.slice(i, end + 1);
        if (tok === "[#]") {
          if (numMode) throw new Error(`位置 ${i} 在数字域内重复出现前缀「[#]」`);
          numMode = true;
          sawDigit = false;
          i = end + 1;
          continue;
        }
        const inner = tok.slice(1, -1);
        if (inner.length === 1 && A26.includes(inner)) {
          if (numMode) {
            const d = MOON_LETTER_TO_DIGIT[inner];
            if (!d) throw new Error(`位置 ${i} 的「${tok}」在 Moon 数字前缀后无效（仅 [A]..[J] 对应 1..9, 0）`);
            out.push(d);
            sawDigit = true;
          } else {
            out.push(inner);
          }
          i = end + 1;
          continue;
        }
        throw new Error(`位置 ${i} 的 Moon 图符记号「${tok}」非法（应为 [A]..[Z] 或 [#]）`);
      }
      throw new Error(`位置 ${i} 遇到非法载体字符「${ch}」（请使用方括号图符记号或图片键盘输入）`);
    }
    if (numMode && !sawDigit) throw new Error("末尾数字前缀「[#]」后缺少 A-J 数字图符");
    return out.join("");
  },
};

// 20. Mourier Geometric Alphabet (Eric Mourier, 1971; 26 glyphs: A-Z)
export const mourierOps = makeBracketCodec({
  shortId: "sym-mourier",
  name: "Mourier 几何方格字母表（Eric Mourier, 1971）",
  desc: "丹麦设计师 Eric Mourier 于 1971 年设计的 7×7 迷宫式无交叉线条几何字母表 26 基础图符（A-Z，不区分大小写）；空格与换行保留",
  allowedChars: A26,
  caseSensitive: false,
  outOfRangeHint: "仅支持 1971 原版 26 字母 A-Z 及空格/换行",
});

export const OPS = [
  alternianOps,
  amphibiaOps,
  aurebeshOps,
  balletOps,
  outerRimOps,
  chappeOps,
  circularGlyphsOps,
  dinotopiaOps,
  dothrakiOps,
  fezOps,
  goblinTolkienOps,
  hymnosOps,
  infernalOps,
  kirbyForgottenOps,
  kromaggOps,
  kryptonianOps,
  magiRaphaelOps,
  monklishOps,
  moonOps,
  mourierOps,
];

for (const op of OPS) {
  const shortId = op.id.startsWith(NS) ? op.id.slice(NS.length) : op.id;
  op.education = SYM_BATCH_1_EDU[shortId];
}
