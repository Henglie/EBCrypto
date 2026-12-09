/*
 * Pictorial symbol alphabet codecs (Batch 2: 20 offline unredrawn alphabets).
 * Pure JS, zero DOM or UI dependencies. Text tokens are explicit machine-readable
 * carriers paired with unaltered original PNG glyph palettes in symbolCatalogBatch2.js.
 */

import SYM_BATCH_2_EDU from "../education/sym-batch-2-edu.js";

const CAT = "dcode-extras-2026-10/cat-symbol";
const INPUT_EDITOR = { version: 1, kind: "symbol-keyboard" };
const BASE_META = {
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", decode: "decode" },
  tags: ["domain:encoding", "data:text"],
};

function makeSimpleAlphabetOp({
  shortId,
  name,
  desc,
  label,
  pairs,
  caseSensitive = false,
  charsetHint,
}) {
  const fwd = new Map();
  const revExact = new Map();
  const revUpper = new Map();
  for (const [ch, tok] of pairs) {
    fwd.set(ch, tok);
    revExact.set(tok, ch);
    revUpper.set(tok.toUpperCase(), ch);
  }

  return {
    id: `dcode-extras-2026-10/${shortId}`,
    cat: CAT,
    inputEditor: { ...INPUT_EDITOR },
    ...BASE_META,
    actionVerbs: { ...BASE_META.actionVerbs },
    tags: [...BASE_META.tags],
    name,
    desc,
    params: [],
    encode(text) {
      const raw = String(text ?? "");
      if (!raw.trim()) throw new Error(`${label}：输入不能为空`);
      const out = [];
      let i = 0;
      for (const ch of raw) {
        if (ch === " ") {
          out.push("|");
          i++;
          continue;
        }
        const key = caseSensitive ? ch : ch.toUpperCase();
        const tok = fwd.get(key);
        if (tok === undefined) {
          throw new Error(`${label}：位置 ${i} 的字符「${ch}」不在支持字符集（${charsetHint}）内`);
        }
        out.push(tok);
        i++;
      }
      return out.join(" ");
    },
    decode(text) {
      const raw = String(text ?? "").trim();
      if (!raw) throw new Error(`${label}：输入不能为空`);
      const toks = raw.split(/[\s,;]+/).filter(Boolean);
      const out = [];
      for (const tok of toks) {
        if (tok === "|") {
          out.push(" ");
          continue;
        }
        const ch = revExact.get(tok) ?? revUpper.get(tok.toUpperCase());
        if (ch === undefined) {
          throw new Error(`${label}：无法识别的符号记号「${tok}」`);
        }
        out.push(ch);
      }
      return out.join("");
    },
  };
}

const AZ = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";

// 1. Ninjargon (LEGO Ninjago) — 36 glyphs: A-Z, 0-9
export const ninjargonOps = makeSimpleAlphabetOp({
  shortId: "sym-ninjargon",
  name: "Ninjargon 字母表（LEGO Ninjago）",
  desc: "LEGO Ninjago 幻影忍者 36 字形单表替换（A–Z、0–9 ↔ NJ:* 槽位载体，配合 36 枚原图符号键盘）",
  label: "Ninjargon",
  charsetHint: "A–Z、0–9 及空格",
  pairs: [...AZ, ...DIGITS].map((c) => [c, `NJ:${c}`]),
});

// 2. Noita Common Runes — 59 glyphs: A-Z, 0-9, and 23 punctuation marks
const NOITA_PUNCT_PAIRS = [
  [",", "NT:COMMA"], [".", "NT:DOT"], ["?", "NT:QMARK"], ["'", "NT:APOS"],
  ["!", "NT:BANG"], ["@", "NT:AT"], ["#", "NT:HASH"], ["&", "NT:AMP"],
  ["*", "NT:STAR"], ["(", "NT:LPAREN"], [")", "NT:RPAREN"], ["_", "NT:UNDER"],
  ["\\", "NT:BSLASH"], ["+", "NT:PLUS"], ["-", "NT:MINUS"], ["=", "NT:EQ"],
  ["[", "NT:LBRACK"], ["]", "NT:RBRACK"], [":", "NT:COLON"], [";", "NT:SEMI"],
  ["<", "NT:LT"], [">", "NT:GT"], ["/", "NT:SLASH"],
];
export const noitaOps = makeSimpleAlphabetOp({
  shortId: "sym-noita",
  name: "Noita 通用符文字母表",
  desc: "游戏《Noita》翡翠石板与圣山通用像素符文 59 字形替换（A–Z、0–9 及 23 枚标点 ↔ NT:* 槽位载体，不含球室芬兰语符文）",
  label: "Noita",
  charsetHint: "A–Z、0–9、,.?'!@#&*()_\\+-=[]:;<>/ 及空格",
  pairs: [
    ...[...AZ, ...DIGITS].map((c) => [c, `NT:${c}`]),
    ...NOITA_PUNCT_PAIRS,
  ],
});

// 3. Ophidian (Ultima VII: Serpent Isle) — 36 glyphs: A-Z, 0-9
export const ophidianOps = makeSimpleAlphabetOp({
  shortId: "sym-ophidian",
  name: "Ophidian 蛇形字母表（Ultima VII）",
  desc: "《Ultima VII Part Two: Serpent Isle》蛇形文明 36 字形替换（A–Z、0–9 ↔ OPH:* 槽位载体）",
  label: "Ophidian",
  charsetHint: "A–Z、0–9 及空格",
  pairs: [...AZ, ...DIGITS].map((c) => [c, `OPH:${c}`]),
});

// 4. Stray — 57 glyphs: Primary A-Z (26), Secondary a-p/r-w (22, no q/x/y/z), Digits 1-9 (9, no 0)
const STRAY_SEC = "abcdefghijklmnoprstuvw";
export const strayOps = makeSimpleAlphabetOp({
  shortId: "sym-stray",
  name: "Stray 字母表（主/次双表与数字）",
  desc: "游戏《Stray》57 枚原始字形双向转换：大写 A–Z 映射主字母表（ST:P_*），小写 a–p/r–w 映射次字母表（不含 q/x/y/z，ST:S_*），数字 1–9（不含 0，ST:1..9）",
  label: "Stray",
  caseSensitive: true,
  charsetHint: "主表 A–Z、次表 a–p/r–w（无 q/x/y/z）、数字 1–9（无 0）及空格",
  pairs: [
    ...[...AZ].map((c) => [c, `ST:P_${c}`]),
    ...[...STRAY_SEC].map((c) => [c, `ST:S_${c.toUpperCase()}`]),
    ...[..."123456789"].map((c) => [c, `ST:${c}`]),
  ],
});

// 5. Tenctonese (Alien Nation) — 63 glyphs: Printed A-Z, Cursive a-z, 0-9, &
export const tenctoneseOps = makeSimpleAlphabetOp({
  shortId: "sym-tenctonese",
  name: "Tenctonese 外星字母表（Alien Nation）",
  desc: "《Alien Nation》63 枚原始字形双向转换：大写 A–Z 为印刷体（TC:P_*），小写 a–z 为草书体（TC:C_*），数字 0–9 与 &（TC:AMP）",
  label: "Tenctonese",
  caseSensitive: true,
  charsetHint: "印刷体 A–Z、草体 a–z、0–9、& 及空格",
  pairs: [
    ...[...AZ].map((c) => [c, `TC:P_${c}`]),
    ...[...AZ.toLowerCase()].map((c) => [c, `TC:C_${c.toUpperCase()}`]),
    ...[...DIGITS].map((c) => [c, `TC:${c}`]),
    ["&", "TC:AMP"],
  ],
});

// 6. Wakanda (Black Panther) — 62 glyphs: A-Z, a-z, 0-9
export const wakandaOps = makeSimpleAlphabetOp({
  shortId: "sym-wakanda",
  name: "Wakanda 瓦坎达字母表（Black Panther）",
  desc: "瓦坎达 62 枚原始字形双向转换（区分大小写 A–Z / a–z 与数字 0–9 ↔ WK:U_* / WK:L_* / WK:0..9 载体）",
  label: "Wakanda",
  caseSensitive: true,
  charsetHint: "大写 A–Z、小写 a–z、0–9 及空格",
  pairs: [
    ...[...AZ].map((c) => [c, `WK:U_${c}`]),
    ...[...AZ.toLowerCase()].map((c) => [c, `WK:L_${c.toUpperCase()}`]),
    ...[...DIGITS].map((c) => [c, `WK:${c}`]),
  ],
});

// 7. Alphabetum Kaldeorum (Rudolf IV) — 44 glyphs: ~1365 cenotaph (21 upper) + 1428 Munich ms. (23 lower)
const KALD_1365 = "ABCDEFGHIKLMNOPRSTUWZ";
const KALD_1428 = "abcdefghiklmnopqrstuxyz";
export const kaldeorumOps = makeSimpleAlphabetOp({
  shortId: "sym-kaldeorum",
  name: "Alphabetum Kaldeorum 迦勒底字母表（鲁道夫四世）",
  desc: "中世纪奥地利大公鲁道夫四世 44 枚原始字形双向转换：大写为约 1365 年衣冠冢 21 字母（无 J/Q/V/X/Y，AK:R_*），小写为 1428 年慕尼黑抄本 23 字母（无 j/v/w，AK:M_*）",
  label: "Alphabetum Kaldeorum",
  caseSensitive: true,
  charsetHint: "1365 大写 ABCDEFGHIKLMNOPRSTUWZ、1428 小写 abcdefghiklmnopqrstuxyz 及空格",
  pairs: [
    ...[...KALD_1365].map((c) => [c, `AK:R_${c}`]),
    ...[...KALD_1428].map((c) => [c, `AK:M_${c.toUpperCase()}`]),
  ],
});

// 8. Dorabella Cipher (Edward Elgar, 1897) — 24 glyphs: A-H, I(/J), K-T, U(/V), W-Z
const DORABELLA_CHARS = "ABCDEFGHIKLMNOPQRSTUWXYZ";
export const dorabellaOps = makeSimpleAlphabetOp({
  shortId: "sym-dorabella",
  name: "Dorabella 密码（埃尔加 1897）",
  desc: "作曲家 Edward Elgar 1897 年 Dorabella 24 枚半圆弧方向符号双向转换（A–I/K–U/W–Z，不含单独 J、V；DB:* 槽位载体）",
  label: "Dorabella",
  charsetHint: "A–I、K–U、W–Z 及空格（传统 I/J、U/V 合用，请以 I、U 输入）",
  pairs: [...DORABELLA_CHARS].map((c) => [c, `DB:${c}`]),
});

// 9. Friderici Windows Cipher (1685) — 24 glyphs: A-I, K-U, W-Z (no J, V)
const FRIDERICI_CHARS = "ABCDEFGHIKLMNOPQRSTUWXYZ";
export const fridericiOps = makeSimpleAlphabetOp({
  shortId: "sym-friderici",
  name: "Friderici 窗格密码（Fensterchiffre，1685）",
  desc: "Johann B. Friderici 1685 年《Cryptographia》2×2 窗格 24 枚原始字形双向转换（A–I、K–U、W–Z，不含 J、V；FR:* 槽位载体）",
  label: "Friderici",
  charsetHint: "A–I、K–U、W–Z 及空格（不含 J、V）",
  pairs: [...FRIDERICI_CHARS].map((c) => [c, `FR:${c}`]),
});

// 10. Hexahue — 38 glyphs: A-Z, 0-9, ., , (pixel-verified 6-cell row-major color codes)
const HEXAHUE_PAIRS = [
  ["A", "MRGYBC"], ["B", "RMGYBC"], ["C", "RGMYBC"], ["D", "RGYMBC"], ["E", "RGYBMC"], ["F", "RGYBCM"],
  ["G", "GRYBCM"], ["H", "GYRBCM"], ["I", "GYBRCM"], ["J", "GYBCRM"], ["K", "GYBCMR"], ["L", "YGBCMR"],
  ["M", "YBGCMR"], ["N", "YBCGMR"], ["O", "YBCMGR"], ["P", "YBCMRG"], ["Q", "BYCMRG"], ["R", "BCYMRG"],
  ["S", "BCMYRG"], ["T", "BCMRYG"], ["U", "BCMRGY"], ["V", "CBMRGY"], ["W", "CMBRGY"], ["X", "CMRBGY"],
  ["Y", "CMRGBY"], ["Z", "CMRGYB"],
  ["0", "KEWKEW"], ["1", "EKWKEW"], ["2", "EWKKEW"], ["3", "EWKEKW"], ["4", "EWKEWK"],
  ["5", "WEKEWK"], ["6", "WKEEWK"], ["7", "WKEWEK"], ["8", "WKEWKE"], ["9", "KWEWKE"],
  [".", "KWWKKW"], [",", "WKKWWK"],
];
export const hexahueOps = makeSimpleAlphabetOp({
  shortId: "sym-hexahue",
  name: "Hexahue 六色块字母表",
  desc: "Josh Cramer 设计的 38 枚 3×2 色块字母表（A–Z、0–9、.、, ↔ 6 位行主序色码 R/G/B/Y/C/M/K/E/W，逐像素核对）",
  label: "Hexahue",
  charsetHint: "A–Z、0–9、.、, 及空格",
  pairs: HEXAHUE_PAIRS,
});

// 11. Birds on a Wire — 26 glyphs: A-Z
export const birdsWireOps = makeSimpleAlphabetOp({
  shortId: "sym-birds-wire",
  name: "电线飞鸟密码（Birds on a Wire）",
  desc: "26 枚停驻电线飞鸟姿态图符单表替换（A–Z ↔ BW:A..BW:Z 槽位载体）",
  label: "Birds on a Wire",
  charsetHint: "A–Z 及空格",
  pairs: [...AZ].map((c) => [c, `BW:${c}`]),
});

// 12. RataAlada (The Batman, 2022) — 26 glyphs: A-Z
export const rataAladaOps = makeSimpleAlphabetOp({
  shortId: "sym-rata-alada",
  name: "RataAlada 谜语人密码（The Batman）",
  desc: "《The Batman》（2022）rataalada.com ARG 26 枚红黑涂鸦字形替换（A–Z ↔ RA:A..RA:Z 槽位载体）",
  label: "RataAlada",
  charsetHint: "A–Z 及空格",
  pairs: [...AZ].map((c) => [c, `RA:${c}`]),
});

// 13. Rosicrucian Cipher — 26 glyphs: A-Z
export const rosicrucianOps = makeSimpleAlphabetOp({
  shortId: "sym-rosicrucian",
  name: "玫瑰十字会密码（Rosicrucian）",
  desc: "玫瑰十字会 3×3 九宫格单点左/中/右三向 26 枚原始字形替换（A–Z ↔ RC:A..RC:Z 槽位载体）",
  label: "Rosicrucian",
  charsetHint: "A–Z 及空格",
  pairs: [...AZ].map((c) => [c, `RC:${c}`]),
});

// 14. Templars Cipher — 25 glyphs: A-I, K-Z (no J)
const TEMPLARS_CHARS = "ABCDEFGHIKLMNOPQRSTUVWXYZ";
export const templarsOps = makeSimpleAlphabetOp({
  shortId: "sym-templars",
  name: "圣殿骑士密码（Templars）",
  desc: "18 世纪共济会流传的 25 枚十字切分几何字形替换（A–I、K–Z，省略 J ↔ TM:* 槽位载体）",
  label: "Templars",
  charsetHint: "A–I、K–Z 及空格（不含 J，传统以 I 代替）",
  pairs: [...TEMPLARS_CHARS].map((c) => [c, `TM:${c}`]),
});

// 15. Copiale Cipher — 90 glyphs (homophonic, multigraphs, 25 spaces, 1 repeat, 12 nulls)
const COPIALE_ENCODE_UNITS = [
  ["SCH", "CP:SCH"],
  ["ST", "CP:ST"],
  ["CH", "CP:CH"],
  ["EN", "CP:EN"],
  ["A", "CP:A1"], ["Ä", "CP:AE"], ["B", "CP:B"], ["C", "CP:C"], ["D", "CP:D1"],
  ["E", "CP:E1"], ["F", "CP:F"], ["G", "CP:G1"], ["H", "CP:H"], ["I", "CP:I1"],
  ["J", "CP:J"], ["K", "CP:K"], ["L", "CP:L"], ["M", "CP:M"], ["N", "CP:N1"],
  ["O", "CP:O1"], ["Ö", "CP:OE"], ["P", "CP:P"], ["R", "CP:R1"], ["S", "CP:S1"],
  ["T", "CP:T"], ["U", "CP:U1"], ["Ü", "CP:UE"], ["V", "CP:V"], ["W", "CP:W"],
  ["X", "CP:X"], ["Y", "CP:Y"], ["Z", "CP:Z"], [" ", "CP:SP01"],
];

const COPIALE_DECODE_MAP = new Map([
  ["CP:A1", "A"], ["CP:A2", "A"], ["CP:A3", "A"],
  ["CP:AE", "Ä"], ["CP:B", "B"], ["CP:C", "C"],
  ["CP:D1", "D"], ["CP:D2", "D"],
  ["CP:E1", "E"], ["CP:E2", "E"], ["CP:E3", "E"], ["CP:E4", "E"], ["CP:E5", "E"], ["CP:E6", "E"], ["CP:E7", "E"],
  ["CP:F", "F"],
  ["CP:G1", "G"], ["CP:G2", "G"],
  ["CP:H", "H"],
  ["CP:I1", "I"], ["CP:I2", "I"], ["CP:I3", "I"],
  ["CP:J", "J"], ["CP:K", "K"], ["CP:L", "L"], ["CP:M", "M"],
  ["CP:N1", "N"], ["CP:N2", "N"], ["CP:N3", "N"], ["CP:N4", "N"],
  ["CP:O1", "O"], ["CP:O2", "O"],
  ["CP:OE", "Ö"], ["CP:P", "P"],
  ["CP:R1", "R"], ["CP:R2", "R"], ["CP:R3", "R"],
  ["CP:S1", "S"], ["CP:S2", "S"],
  ["CP:T", "T"],
  ["CP:U1", "U"], ["CP:U2", "U"],
  ["CP:UE", "Ü"], ["CP:V", "V"], ["CP:W", "W"], ["CP:X", "X"], ["CP:Y", "Y"], ["CP:Z", "Z"],
  ["CP:SCH", "SCH"], ["CP:ST", "ST"], ["CP:CH", "CH"], ["CP:EN", "EN"],
  ...Array.from({ length: 25 }, (_, idx) => [`CP:SP${String(idx + 1).padStart(2, "0")}`, " "]),
]);
const COPIALE_NULLS = new Set(
  Array.from({ length: 12 }, (_, idx) => `CP:NULL${String(idx + 1).padStart(2, "0")}`)
);

export const copialeOps = {
  id: "dcode-extras-2026-10/sym-copiale",
  cat: CAT,
  inputEditor: { ...INPUT_EDITOR },
  ...BASE_META,
  actionVerbs: { ...BASE_META.actionVerbs },
  tags: [...BASE_META.tags],
  name: "Copiale 手稿密码（18 世纪德语同音替换）",
  desc: "2011 年破译的 18 世纪《Copiale 手稿》90 枚原始同音字形双向转换：含 48 字母同音符（无 Q，含 Ä/Ö/Ü）、4 多字母符（SCH/ST/CH/EN）、25 空格符、1 叠字符（CP:DUP）与 12 空符（CP:NULL01..12）",
  params: [],
  encode(text) {
    const raw = String(text ?? "");
    if (!raw.length) throw new Error("Copiale：输入不能为空");
    const up = raw.toUpperCase();
    const out = [];
    let i = 0;
    while (i < up.length) {
      let matched = false;
      for (const [unit, tok] of COPIALE_ENCODE_UNITS) {
        if (up.startsWith(unit, i)) {
          out.push(tok);
          i += unit.length;
          matched = true;
          break;
        }
      }
      if (!matched) {
        throw new Error(`Copiale：位置 ${i} 的字符「${raw[i]}」不在 Copiale 字符集（A–P、R–Z、Ä/Ö/Ü、空格；不含 Q）内`);
      }
    }
    return out.join(" ");
  },
  decode(text) {
    const raw = String(text ?? "").trim();
    if (!raw) throw new Error("Copiale：输入不能为空");
    const toks = raw.split(/[\s,;]+/).filter(Boolean);
    let out = "";
    for (const tok of toks) {
      const key = tok.toUpperCase();
      if (COPIALE_NULLS.has(key)) continue;
      if (key === "CP:DUP") {
        if (!out.length || out[out.length - 1] === " ") {
          throw new Error("Copiale：叠字重复符 CP:DUP 前缺少可重复的字母");
        }
        out += out[out.length - 1];
        continue;
      }
      const val = COPIALE_DECODE_MAP.get(key);
      if (val === undefined) {
        throw new Error(`Copiale：无法识别的符号记号「${tok}」`);
      }
      out += val;
    }
    return out;
  },
};

// 16. Eternity Code / Eternean (Artemis Fowl) — 23 glyphs: A-I, K-P, R-Y (no J, Q, Z)
const ETERNEAN_CHARS = "ABCDEFGHIKLMNOPRSTUVWXY";
export const eterneanOps = makeSimpleAlphabetOp({
  shortId: "sym-eternean",
  name: "永恒密码 Eternean（Artemis Fowl）",
  desc: "《Artemis Fowl and the Eternity Code》原书页脚横向叠杠 23 枚原始字形替换（A–I、K–P、R–Y，不含 J、Q、Z ↔ ET:* 槽位载体）",
  label: "Eternean",
  charsetHint: "A–I、K–P、R–Y 及空格（英文原书不含 J、Q、Z）",
  pairs: [...ETERNEAN_CHARS].map((c) => [c, `ET:${c}`]),
});

// 17. Lingua Ignota / Litterae Ignotae (Hildegard of Bingen) — 23 glyphs: A-I, K-U, X, Y, Z (no J, V, W)
const LINGUA_CHARS = "ABCDEFGHIKLMNOPQRSTUXYZ";
export const linguaIgnotaOps = makeSimpleAlphabetOp({
  shortId: "sym-lingua-ignota",
  name: "Lingua Ignota 未知字母（希尔德加德）",
  desc: "12 世纪宾根的希尔德加德 23 枚 Litterae Ignotae 原始字形替换（A–I、K–U、X、Y、Z，不含 J、V、W ↔ LI:* 槽位载体；仅字形替换，非词汇翻译）",
  label: "Lingua Ignota",
  charsetHint: "A–I、K–U、X、Y、Z 及空格（不含 J、V、W）",
  pairs: [...LINGUA_CHARS].map((c) => [c, `LI:${c}`]),
});

// 18. Pictured as Perfect (Frums BGA) — 27 glyphs: A-Z + Space (pixel-verified 3-trit base-3 color codes)
const PAP_FWD = new Map([
  [" ", "KKK"],
  ["A", "WKK"], ["B", "MKK"], ["C", "KWK"], ["D", "WWK"], ["E", "MWK"], ["F", "KMK"],
  ["G", "WMK"], ["H", "MMK"], ["I", "KKW"], ["J", "WKW"], ["K", "MKW"], ["L", "KWW"],
  ["M", "WWW"], ["N", "MWW"], ["O", "KMW"], ["P", "WMW"], ["Q", "MMW"], ["R", "KKM"],
  ["S", "WKM"], ["T", "MKM"], ["U", "KWM"], ["V", "WWM"], ["W", "MWM"], ["X", "KMM"],
  ["Y", "WMM"], ["Z", "MMM"],
]);
const PAP_REV = new Map([...PAP_FWD.entries()].map(([k, v]) => [v, k]));

export const picturedPerfectOps = {
  id: "dcode-extras-2026-10/sym-pictured-perfect",
  cat: CAT,
  inputEditor: { ...INPUT_EDITOR },
  ...BASE_META,
  actionVerbs: { ...BASE_META.actionVerbs },
  tags: [...BASE_META.tags],
  name: "Pictured as Perfect 三色列码（Frums）",
  desc: "Frums《Pictured as Perfect》BGA 27 枚纵向三色块编码（A–Z 与空格 ↔ 3 位三进制色码 K黑=0/W白=1/M品红=2，小端序；可选从右向左反转）",
  params: [
    { key: "reverse", label: "从右向左反转顺序", type: "bool", default: false },
  ],
  encode(text, params = {}) {
    const raw = String(text ?? "");
    if (!raw.length) throw new Error("Pictured as Perfect：输入不能为空");
    const chars = [...raw.toUpperCase()];
    const toks = [];
    for (let i = 0; i < chars.length; i++) {
      const tok = PAP_FWD.get(chars[i]);
      if (tok === undefined) {
        throw new Error(`Pictured as Perfect：位置 ${i} 的字符「${raw[i]}」不在 27 符号字符集（A–Z 与空格）内`);
      }
      toks.push(tok);
    }
    if (params && params.reverse === true) toks.reverse();
    return toks.join(" ");
  },
  decode(text, params = {}) {
    const raw = String(text ?? "").trim();
    if (!raw) throw new Error("Pictured as Perfect：输入不能为空");
    const toks = raw.split(/[\s,;]+/).filter(Boolean);
    const chars = [];
    for (const tok of toks) {
      const ch = PAP_REV.get(tok.toUpperCase());
      if (ch === undefined) {
        throw new Error(`Pictured as Perfect：无法识别的三色列记号「${tok}」（应为 3 位 K/W/M 组合）`);
      }
      chars.push(ch);
    }
    if (params && params.reverse === true) chars.reverse();
    return chars.join("");
  },
};

// 19. Dotsies — 26 glyphs: A-Z (pixel-verified 5-bit vertical dot patterns)
const DOTSIES_PAIRS = [
  ["A", "10000"], ["B", "01000"], ["C", "00100"], ["D", "00010"], ["E", "00001"],
  ["F", "11000"], ["G", "01100"], ["H", "00110"], ["I", "00011"], ["J", "10100"],
  ["K", "01010"], ["L", "00101"], ["M", "10010"], ["N", "01001"], ["O", "10001"],
  ["P", "11100"], ["Q", "11010"], ["R", "10110"], ["S", "01110"], ["T", "01101"],
  ["U", "01011"], ["V", "00111"], ["W", "11001"], ["X", "10101"], ["Y", "10011"],
  ["Z", "11011"],
];
export const dotsiesOps = makeSimpleAlphabetOp({
  shortId: "sym-dotsies",
  name: "Dotsies 五点竖列速读字母表",
  desc: "Craig Muth（2012）26 枚纵向 5 点像素速读字形双向转换（A–Z ↔ 自上而下 5 位二进制点阵掩码，逐像素核对）",
  label: "Dotsies",
  charsetHint: "A–Z 及空格",
  pairs: DOTSIES_PAIRS,
});

// 20. Elian Script — 69 glyphs across 3 grid cycles (A-I x1, J-M/O-R x2, N x8, S-V/X-Z x4, W x8)
const ELIAN_COUNTS = {
  A: 1, B: 1, C: 1, D: 1, E: 1, F: 1, G: 1, H: 1, I: 1,
  J: 2, K: 2, L: 2, M: 2, N: 8, O: 2, P: 2, Q: 2, R: 2,
  S: 4, T: 4, U: 4, V: 4, W: 8, X: 4, Y: 4, Z: 4,
};
const ELIAN_REV = new Map();
for (const [ch, count] of Object.entries(ELIAN_COUNTS)) {
  for (let k = 1; k <= count; k++) ELIAN_REV.set(`EL:${ch}${k}`, ch);
}

export const elianOps = {
  id: "dcode-extras-2026-10/sym-elian",
  cat: CAT,
  inputEditor: { ...INPUT_EDITOR },
  ...BASE_META,
  actionVerbs: { ...BASE_META.actionVerbs },
  tags: [...BASE_META.tags],
  name: "Elian Script 九宫格三周期书写",
  desc: "C. C. Elian 九宫格三周期字母表 69 枚原始字形变体双向转换（编码输出标准首形 EL:A1..Z1，解码完整识别全部 69 枚变体）",
  params: [],
  encode(text) {
    const raw = String(text ?? "");
    if (!raw.trim()) throw new Error("Elian Script：输入不能为空");
    const out = [];
    let i = 0;
    for (const ch of raw) {
      if (ch === " ") {
        out.push("|");
        i++;
        continue;
      }
      const up = ch.toUpperCase();
      if (!Object.prototype.hasOwnProperty.call(ELIAN_COUNTS, up)) {
        throw new Error(`Elian Script：位置 ${i} 的字符「${ch}」不在支持字符集（A–Z 及空格）内`);
      }
      out.push(`EL:${up}1`);
      i++;
    }
    return out.join(" ");
  },
  decode(text) {
    const raw = String(text ?? "").trim();
    if (!raw) throw new Error("Elian Script：输入不能为空");
    const toks = raw.split(/[\s,;]+/).filter(Boolean);
    const out = [];
    for (const tok of toks) {
      if (tok === "|") {
        out.push(" ");
        continue;
      }
      const ch = ELIAN_REV.get(tok.toUpperCase());
      if (ch === undefined) {
        throw new Error(`Elian Script：无法识别的变体记号「${tok}」`);
      }
      out.push(ch);
    }
    return out.join("");
  },
};

export const OPS = [
  ninjargonOps,
  noitaOps,
  ophidianOps,
  strayOps,
  tenctoneseOps,
  wakandaOps,
  kaldeorumOps,
  dorabellaOps,
  fridericiOps,
  hexahueOps,
  birdsWireOps,
  rataAladaOps,
  rosicrucianOps,
  templarsOps,
  copialeOps,
  eterneanOps,
  linguaIgnotaOps,
  picturedPerfectOps,
  dotsiesOps,
  elianOps,
];

for (const op of OPS) {
  op.education = SYM_BATCH_2_EDU[op.id.split("/").pop()];
}
