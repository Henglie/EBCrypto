/*
 * Pictorial & Unicode Scripts Batch 5 — 5 pure-JS bidirectional codecs:
 * 4 standard native Unicode scripts (Coptic, Amharic/Ethiopic, Inuktitut, Enderwalk)
 * + 1 complete unredrawn original-image system (International Alpha Angle 0-9).
 * Zero DOM or network dependencies.
 */

import SYM_BATCH_5_EDU from "../education/sym-batch-5-edu.js";

const CAT = "dcode-extras-2026-10/cat-symbol";
const NS = "dcode-extras-2026-10/";
const D10 = "0123456789";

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

function isUpperToken(str) {
  const first = [...str][0] || "";
  return first !== first.toLowerCase() && first === first.toUpperCase();
}

// ===== 1. Coptic Alphabet (U+2C80-U+2CFF & Demotic U+03E2-U+03EF) =====
const COPTIC_TABLE = [
  ["Ⲁ", "ⲁ", "A"], ["Ⲃ", "ⲃ", "B"], ["Ⲅ", "ⲅ", "G"], ["Ⲇ", "ⲇ", "D"],
  ["Ⲉ", "ⲉ", "E"], ["Ⲍ", "ⲍ", "Z"], ["Ⲏ", "ⲏ", "Ē"], ["Ⲑ", "ⲑ", "TH"],
  ["Ⲓ", "ⲓ", "I"], ["Ⲕ", "ⲕ", "K"], ["Ⲗ", "ⲗ", "L"], ["Ⲙ", "ⲙ", "M"],
  ["Ⲛ", "ⲛ", "N"], ["Ⲝ", "ⲝ", "KS"], ["Ⲟ", "ⲟ", "O"], ["Ⲡ", "ⲡ", "P"],
  ["Ⲣ", "ⲣ", "R"], ["Ⲥ", "ⲥ", "S"], ["Ⲧ", "ⲧ", "T"], ["Ⲩ", "ⲩ", "U"],
  ["Ⲫ", "ⲫ", "PH"], ["Ⲭ", "ⲭ", "KH"], ["Ⲯ", "ⲯ", "PS"], ["Ⲱ", "ⲱ", "Ō"],
  ["Ϣ", "ϣ", "Š"], ["Ϥ", "ϥ", "F"], ["Ϧ", "ϧ", "X"], ["Ϩ", "ϩ", "H"],
  ["Ϫ", "ϫ", "J"], ["Ϭ", "ϭ", "C"], ["Ϯ", "ϯ", "TI"], ["Ⳉ", "ⳉ", "Ḫ"],
];

const COPTIC_SINGLE_ENC = new Map();
const COPTIC_DIGRAPH_ENC = new Map();
const COPTIC_DEC = new Map();
for (const [up, lo, lat] of COPTIC_TABLE) {
  if (lat.length === 2) COPTIC_DIGRAPH_ENC.set(lat, { up, lo });
  else COPTIC_SINGLE_ENC.set(lat, { up, lo });
  COPTIC_DEC.set(up, { upper: lat, lower: lat.toLowerCase(), isUpper: true });
  COPTIC_DEC.set(lo, { upper: lat, lower: lat.toLowerCase(), isUpper: false });
}
// SH is a standard ASCII digraph alias for Š (Shei Ϣ/ϣ)
COPTIC_DIGRAPH_ENC.set("SH", { up: "Ϣ", lo: "ϣ" });

// Classical Coptic Milesian alphabetic numerals (1..999)
const COPTIC_NUM_HUNDREDS = [
  [900, "Ⳁ", "ⳁ"], [800, "Ⲱ", "ⲱ"], [700, "Ⲯ", "ⲯ"], [600, "Ⲭ", "ⲭ"],
  [500, "Ⲫ", "ⲫ"], [400, "Ⲩ", "ⲩ"], [300, "Ⲧ", "ⲧ"], [200, "Ⲥ", "ⲥ"], [100, "Ⲣ", "ⲣ"],
];
const COPTIC_NUM_TENS = [
  [90, "Ϥ", "ϥ"], [80, "Ⲡ", "ⲡ"], [70, "Ⲟ", "ⲟ"], [60, "Ⲝ", "ⲝ"],
  [50, "Ⲛ", "ⲛ"], [40, "Ⲙ", "ⲙ"], [30, "Ⲗ", "ⲗ"], [20, "Ⲕ", "ⲕ"], [10, "Ⲓ", "ⲓ"],
];
const COPTIC_NUM_UNITS = [
  [9, "Ⲑ", "ⲑ"], [8, "Ⲏ", "ⲏ"], [7, "Ⲍ", "ⲍ"], [6, "Ⲋ", "ⲋ"],
  [5, "Ⲉ", "ⲉ"], [4, "Ⲇ", "ⲇ"], [3, "Ⲅ", "ⲅ"], [2, "Ⲃ", "ⲃ"], [1, "Ⲁ", "ⲁ"],
];

const COPTIC_NUM_DEC = new Map();
for (const [val, up, lo] of COPTIC_NUM_HUNDREDS) {
  COPTIC_NUM_DEC.set(up, { place: 2, val });
  COPTIC_NUM_DEC.set(lo, { place: 2, val });
}
for (const [val, up, lo] of COPTIC_NUM_TENS) {
  COPTIC_NUM_DEC.set(up, { place: 1, val });
  COPTIC_NUM_DEC.set(lo, { place: 1, val });
}
for (const [val, up, lo] of COPTIC_NUM_UNITS) {
  COPTIC_NUM_DEC.set(up, { place: 0, val });
  COPTIC_NUM_DEC.set(lo, { place: 0, val });
}

function encodeCopticInt(n, lower) {
  let rem = n;
  let out = "";
  for (const [v, up, lo] of COPTIC_NUM_HUNDREDS) {
    if (rem >= v) { out += lower ? lo : up; rem -= v; break; }
  }
  for (const [v, up, lo] of COPTIC_NUM_TENS) {
    if (rem >= v) { out += lower ? lo : up; rem -= v; break; }
  }
  for (const [v, up, lo] of COPTIC_NUM_UNITS) {
    if (rem >= v) { out += lower ? lo : up; rem -= v; break; }
  }
  return out;
}

function decodeCopticInt(tok) {
  const cleaned = tok.replace(/\u0305/g, "");
  if (!cleaned) throw new Error("科普特数字记号为空");
  let lastPlace = 3;
  let total = 0;
  for (const ch of cleaned) {
    const entry = COPTIC_NUM_DEC.get(ch);
    if (!entry) throw new Error(`非法科普特数字字符「${ch}」（仅支持 1–999 对应科普特字母数值符）`);
    if (entry.place >= lastPlace) {
      throw new Error(`科普特数字「${tok}」位序非法或同位重复（须按百位→十位→个位严格递减排列）`);
    }
    lastPlace = entry.place;
    total += entry.val;
  }
  return String(total);
}

export const copticOps = {
  id: NS + "sym-coptic",
  cat: CAT,
  ...COMMON_META,
  name: "科普特字母表（Coptic Unicode）",
  desc: "标准 Unicode 科普特区块（U+2C80–U+2CFF 与世俗体扩展 U+03E2–U+03EF）：32 字母双向拉丁转写（支持大写/小写/保留大小写及 TH/KH/PH/KS/PS/TI/SH 合字）与 1–999 传统字母记数模式",
  params: [
    {
      key: "mode",
      label: "工作模式",
      type: "select",
      control: "segmented",
      default: "translit",
      options: [
        { value: "translit", label: "拉丁转写 (32 字母)" },
        { value: "numeral", label: "科普特字母记数 (1–999)" },
      ],
    },
    {
      key: "letterCase",
      label: "科普特字形大小写",
      type: "select",
      control: "segmented",
      default: "upper",
      options: [
        { value: "upper", label: "大写 (ⲀⲂⲄ)" },
        { value: "lower", label: "小写 (ⲁⲃⲅ)" },
        { value: "preserve", label: "按输入大小写" },
      ],
    },
    { key: "digraphs", label: "合并双字母 (TH/KH/PH/KS/PS/TI/SH)", type: "bool", default: true },
  ],
  encode(text, p) {
    const s = normLines(text).normalize("NFC");
    if (!s) return "";
    const mode = p?.mode || "translit";
    const letterCase = p?.letterCase || "upper";
    if (mode !== "translit" && mode !== "numeral") {
      throw new Error(`不支持的科普特工作模式「${mode}」（应为 translit 或 numeral）`);
    }
    if (!["upper", "lower", "preserve"].includes(letterCase)) {
      throw new Error(`不支持的大小写模式「${letterCase}」（应为 upper、lower 或 preserve）`);
    }
    if (mode === "numeral") {
      const lower = letterCase === "lower";
      return s.replace(/[^\s]+/g, (tok) => {
        if (!/^[1-9]\d{0,2}$/.test(tok)) {
          throw new Error(`科普特记数模式仅支持 1–999 的正整数，收到「${tok}」`);
        }
        return encodeCopticInt(Number(tok), lower);
      });
    }
    const useDigraphs = !p || p.digraphs !== false;
    const chars = [...s];
    const out = [];
    let i = 0;
    while (i < chars.length) {
      const ch = chars[i];
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      if (useDigraphs && i + 1 < chars.length) {
        const pairRaw = chars[i] + chars[i + 1];
        const pairUp = pairRaw.toUpperCase();
        const hit = COPTIC_DIGRAPH_ENC.get(pairUp);
        if (hit) {
          const wantLower = letterCase === "lower" || (letterCase === "preserve" && !isUpperToken(pairRaw));
          out.push(wantLower ? hit.lo : hit.up);
          i += 2;
          continue;
        }
      }
      const up = ch.toUpperCase();
      const single = COPTIC_SINGLE_ENC.get(up);
      if (single) {
        const wantLower = letterCase === "lower" || (letterCase === "preserve" && !isUpperToken(ch));
        out.push(wantLower ? single.lo : single.up);
        i++;
        continue;
      }
      throw new Error(`位置 ${i} 的字符「${ch}」不在科普特转写范围内（仅支持 32 字母对应拉丁字符，不含 Q/V/W/Y、数字与标点）`);
    }
    return out.join("");
  },
  decode(text, p) {
    const s = normLines(text).normalize("NFC");
    if (!s) return "";
    const mode = p?.mode || "translit";
    const letterCase = p?.letterCase || "upper";
    if (mode !== "translit" && mode !== "numeral") {
      throw new Error(`不支持的科普特工作模式「${mode}」（应为 translit 或 numeral）`);
    }
    if (mode === "numeral") {
      return s.replace(/[^\s]+/g, (tok) => decodeCopticInt(tok));
    }
    const out = [];
    let i = 0;
    for (const ch of s) {
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      const entry = COPTIC_DEC.get(ch);
      if (!entry) {
        throw new Error(`位置 ${i} 的字符「${ch}」不是受支持的科普特字母（仅支持 U+2C80–U+2CB1、U+03E2–U+03EF 与 Ⳉ/ⳉ；数值符 Ⲋ/Ⳁ 请使用记数模式）`);
      }
      if (letterCase === "lower") out.push(entry.lower);
      else if (letterCase === "preserve") out.push(entry.isUpper ? entry.upper : entry.lower);
      else out.push(entry.upper);
      i++;
    }
    return out.join("");
  },
};

// ===== 2. Amharic / Ethiopic Ge'ez Syllabary (U+1200-U+137F, 278 syllables) =====
const AMHARIC_TABLE = [
  ["ሀ", "hā"], ["ሁ", "hu"], ["ሂ", "hī"], ["ሃ", "ha"], ["ሄ", "hē"], ["ህ", "hi"], ["ሆ", "ho"], ["ለ", "le"],
  ["ሉ", "lu"], ["ሊ", "lī"], ["ላ", "la"], ["ሌ", "lē"], ["ል", "li"], ["ሎ", "lo"], ["ሏ", "lwa"], ["ሐ", "ḥā"],
  ["ሑ", "ḥu"], ["ሒ", "ḥī"], ["ሓ", "ḥa"], ["ሔ", "ḥē"], ["ሕ", "ḥi"], ["ሖ", "ḥo"], ["ሗ", "ḥwa"], ["መ", "me"],
  ["ሙ", "mu"], ["ሚ", "mī"], ["ማ", "ma"], ["ሜ", "mē"], ["ም", "mi"], ["ሞ", "mo"], ["ሟ", "mwa"], ["ሠ", "še"],
  ["ሡ", "šu"], ["ሢ", "šī"], ["ሣ", "ša"], ["ሤ", "šē"], ["ሥ", "ši"], ["ሦ", "šo"], ["ሧ", "šwa"], ["ረ", "re"],
  ["ሩ", "ru"], ["ሪ", "rī"], ["ራ", "ra"], ["ሬ", "rē"], ["ር", "ri"], ["ሮ", "ro"], ["ሯ", "rwa"], ["ሰ", "se"],
  ["ሱ", "su"], ["ሲ", "sī"], ["ሳ", "sa"], ["ሴ", "sē"], ["ስ", "si"], ["ሶ", "so"], ["ሷ", "swa"], ["ሸ", "she"],
  ["ሹ", "shu"], ["ሺ", "shī"], ["ሻ", "sha"], ["ሼ", "shē"], ["ሽ", "shi"], ["ሾ", "sho"], ["ሿ", "shwa"], ["ቀ", "k’e"],
  ["ቁ", "k’u"], ["ቂ", "k’ī"], ["ቃ", "k’a"], ["ቄ", "k’ē"], ["ቅ", "k’i"], ["ቆ", "k’o"], ["ቈ", "k’we"], ["ቊ", "k’wī"],
  ["ቋ", "k’wa"], ["ቌ", "k’wē"], ["በ", "be"], ["ቡ", "bu"], ["ቢ", "bī"], ["ባ", "ba"], ["ቤ", "bē"], ["ብ", "bi"],
  ["ቦ", "bo"], ["ቧ", "bwa"], ["ቨ", "ve"], ["ቩ", "vu"], ["ቪ", "vī"], ["ቫ", "va"], ["ቬ", "vē"], ["ቭ", "vi"],
  ["ቮ", "vo"], ["ቯ", "vwa"], ["ተ", "te"], ["ቱ", "tu"], ["ቲ", "tī"], ["ታ", "ta"], ["ቴ", "tē"], ["ት", "ti"],
  ["ቶ", "to"], ["ቷ", "twa"], ["ቸ", "che"], ["ቹ", "chu"], ["ቺ", "chī"], ["ቻ", "cha"], ["ቼ", "chē"], ["ች", "chi"],
  ["ቾ", "cho"], ["ቿ", "chwa"], ["ኀ", "ḫā"], ["ኁ", "ḫu"], ["ኂ", "ḫī"], ["ኃ", "ḫa"], ["ኄ", "ḫē"], ["ኅ", "ḫi"],
  ["ኆ", "ḫo"], ["ኈ", "ḫwe"], ["ኊ", "ḫwī"], ["ኋ", "ḫwa"], ["ኌ", "ḫwē"], ["ነ", "ne"], ["ኑ", "nu"], ["ኒ", "nī"],
  ["ና", "na"], ["ኔ", "nē"], ["ን", "ni"], ["ኖ", "no"], ["ኗ", "nwa"], ["ኘ", "nye"], ["ኙ", "nyu"], ["ኚ", "nyī"],
  ["ኛ", "nya"], ["ኜ", "nyē"], ["ኝ", "nyi"], ["ኞ", "nyo"], ["ኟ", "nywa"], ["አ", "’ā"], ["ኡ", "’u"], ["ኢ", "’ī"],
  ["ኣ", "’a"], ["ኤ", "’ē"], ["እ", "’i"], ["ኦ", "’o"], ["ኧ", "’e"], ["ከ", "ke"], ["ኩ", "ku"], ["ኪ", "kī"],
  ["ካ", "ka"], ["ኬ", "kē"], ["ክ", "ki"], ["ኮ", "ko"], ["ኰ", "kwe"], ["ኲ", "kwī"], ["ኳ", "kwa"], ["ኴ", "kwē"],
  ["ኸ", "ẖe"], ["ኹ", "ẖu"], ["ኺ", "ẖī"], ["ኻ", "ẖa"], ["ኼ", "ẖē"], ["ኽ", "ẖi"], ["ኾ", "ẖo"], ["ወ", "we"],
  ["ዉ", "wu"], ["ዊ", "wī"], ["ዋ", "wa"], ["ዌ", "wē"], ["ው", "wi"], ["ዎ", "wo"], ["ዐ", "‘ā"], ["ዑ", "‘u"],
  ["ዒ", "‘ī"], ["ዓ", "‘a"], ["ዔ", "‘ē"], ["ዕ", "‘i"], ["ዖ", "‘o"], ["ዘ", "ze"], ["ዙ", "zu"], ["ዚ", "zī"],
  ["ዛ", "za"], ["ዜ", "zē"], ["ዝ", "zi"], ["ዞ", "zo"], ["ዟ", "zwa"], ["ዠ", "zhe"], ["ዡ", "zhu"], ["ዢ", "zhī"],
  ["ዣ", "zha"], ["ዤ", "zhē"], ["ዥ", "zhi"], ["ዦ", "zho"], ["ዧ", "zhwa"], ["የ", "ye"], ["ዩ", "yu"], ["ዪ", "yī"],
  ["ያ", "ya"], ["ዬ", "yē"], ["ይ", "yi"], ["ዮ", "yo"], ["ደ", "de"], ["ዱ", "du"], ["ዲ", "dī"], ["ዳ", "da"],
  ["ዴ", "dē"], ["ድ", "di"], ["ዶ", "do"], ["ዷ", "dwa"], ["ጀ", "je"], ["ጁ", "ju"], ["ጂ", "jī"], ["ጃ", "ja"],
  ["ጄ", "jē"], ["ጅ", "ji"], ["ጆ", "jo"], ["ጇ", "jwa"], ["ገ", "ge"], ["ጉ", "gu"], ["ጊ", "gī"], ["ጋ", "ga"],
  ["ጌ", "gē"], ["ግ", "gi"], ["ጎ", "go"], ["ጐ", "gwe"], ["ጒ", "gwī"], ["ጓ", "gwa"], ["ጔ", "gwē"], ["ጠ", "t’e"],
  ["ጡ", "t’u"], ["ጢ", "t’ī"], ["ጣ", "t’a"], ["ጤ", "t’ē"], ["ጥ", "t’i"], ["ጦ", "t’o"], ["ጧ", "t’wa"], ["ጨ", "ch’e"],
  ["ጩ", "ch’u"], ["ጪ", "ch’ī"], ["ጫ", "ch’a"], ["ጬ", "ch’ē"], ["ጭ", "ch’i"], ["ጮ", "ch’o"], ["ጯ", "ch’wa"], ["ጰ", "p’e"],
  ["ጱ", "p’u"], ["ጲ", "p’ī"], ["ጳ", "p’a"], ["ጴ", "p’ē"], ["ጵ", "p’i"], ["ጶ", "p’o"], ["ጷ", "p’wa"], ["ጸ", "ts’e"],
  ["ጹ", "ts’u"], ["ጺ", "ts’ī"], ["ጻ", "ts’a"], ["ጼ", "ts’ē"], ["ጽ", "ts’i"], ["ጾ", "ts’o"], ["ጿ", "ts’wa"], ["ፀ", "s’e"],
  ["ፁ", "s’u"], ["ፂ", "s’ī"], ["ፃ", "s’a"], ["ፄ", "s’ē"], ["ፅ", "s’i"], ["ፆ", "s’o"], ["ፈ", "fe"], ["ፉ", "fu"],
  ["ፊ", "fī"], ["ፋ", "fa"], ["ፌ", "fē"], ["ፍ", "fi"], ["ፎ", "fo"], ["ፏ", "fwa"], ["ፐ", "pe"], ["ፑ", "pu"],
  ["ፒ", "pī"], ["ፓ", "pa"], ["ፔ", "pē"], ["ፕ", "pi"], ["ፖ", "po"], ["ፗ", "pwa"],
];

const AMH_DEC = new Map(AMHARIC_TABLE);
const AMH_CANON_ENC = [...AMHARIC_TABLE]
  .map(([glyph, rom]) => [rom, glyph])
  .sort((a, b) => b[0].length - a[0].length);

// Build optional ASCII-friendly alias table without altering any canonical bijection
const AMH_ALIAS_MAP = new Map(AMH_CANON_ENC);
for (const [glyph, rom] of AMHARIC_TABLE) {
  if (/[āēī]/.test(rom)) {
    const doubled = rom.replace(/ā/g, "aa").replace(/ē/g, "ee").replace(/ī/g, "ii");
    if (!AMH_ALIAS_MAP.has(doubled)) AMH_ALIAS_MAP.set(doubled, glyph);
  }
}
const AMH_BARE_EXTRAS = [
  ["aa", "አ"], ["ee", "ኤ"], ["ii", "ኢ"], ["ā", "አ"], ["ē", "ኤ"], ["ī", "ኢ"],
  ["a", "ኣ"], ["e", "ኧ"], ["i", "እ"], ["o", "ኦ"], ["u", "ኡ"],
  ["ts’", "ጽ"], ["ch’", "ጭ"], ["k’", "ቅ"], ["t’", "ጥ"], ["p’", "ጵ"], ["s’", "ፅ"],
  ["sh", "ሽ"], ["ch", "ች"], ["zh", "ዥ"], ["ny", "ኝ"],
  ["ḥ", "ሕ"], ["ḫ", "ኅ"], ["ẖ", "ኽ"], ["š", "ሥ"],
  ["h", "ህ"], ["l", "ል"], ["m", "ም"], ["r", "ር"], ["s", "ስ"], ["b", "ብ"], ["v", "ቭ"],
  ["t", "ት"], ["n", "ን"], ["k", "ክ"], ["w", "ው"], ["z", "ዝ"], ["y", "ይ"], ["d", "ድ"],
  ["j", "ጅ"], ["g", "ግ"], ["f", "ፍ"], ["p", "ፕ"],
];
for (const [k, g] of AMH_BARE_EXTRAS) {
  if (!AMH_ALIAS_MAP.has(k)) AMH_ALIAS_MAP.set(k, g);
}
const AMH_ALIAS_ENC = [...AMH_ALIAS_MAP.entries()].sort((a, b) => b[0].length - a[0].length);

export const amharicOps = {
  id: NS + "sym-amharic",
  cat: CAT,
  ...COMMON_META,
  name: "阿姆哈拉语吉兹音节（Amharic / Ethiopic Unicode）",
  desc: "标准 Unicode 埃塞俄比亚/吉兹区块（U+1200–U+137F）完整 278 音节双向拉丁音译编解码（含 4 组唇化软腭音 ቈ/ኈ/ኰ/ጐ 无歧义映射与可选 ASCII 快捷输入）",
  params: [
    { key: "asciiAlias", label: "兼容简化 ASCII 输入（' 归一为 ’，支持 aa/ee/ii、尾辅音与裸元音）", type: "bool", default: true },
  ],
  encode(text, p) {
    let s = normLines(text).normalize("NFC").toLowerCase();
    if (!s) return "";
    const useAlias = !p || p.asciiAlias !== false;
    if (useAlias) {
      s = s.replace(/'/g, "’").replace(/`/g, "‘");
    }
    const table = useAlias ? AMH_ALIAS_ENC : AMH_CANON_ENC;
    const out = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      let hit = null;
      for (const [rom, glyph] of table) {
        if (s.startsWith(rom, i)) { hit = [rom, glyph]; break; }
      }
      if (!hit) {
        const snippet = s.slice(i, i + 4);
        throw new Error(`位置 ${i} 的音节片段「${snippet}」不在阿姆哈拉语 278 音节转写范围内（仅支持有效音节与空格/换行，不支持数字、标点或非拉丁字符）`);
      }
      out.push(hit[1]);
      i += hit[0].length;
    }
    return out.join("");
  },
  decode(text) {
    const s = normLines(text);
    if (!s) return "";
    const out = [];
    let i = 0;
    for (const ch of s) {
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      const rom = AMH_DEC.get(ch);
      if (rom === undefined) {
        throw new Error(`位置 ${i} 的字符「${ch}」不在阿姆哈拉语 278 个标准吉兹音节（U+1200–U+1357）范围内`);
      }
      out.push(rom);
      i++;
    }
    return out.join("");
  },
};

// ===== 3. Inuktitut Syllabics (U+1400-U+167F, 127 syllabics) =====
const INUKTITUT_TABLE = [
  ["ᐁ", "ai"], ["ᐃ", "i"], ["ᐄ", "ii"], ["ᐅ", "u"], ["ᐆ", "uu"], ["ᐊ", "a"], ["ᐋ", "aa"], ["ᕼ", "h"],
  ["ᐦ", "h"], ["ᐯ", "pai"], ["ᐱ", "pi"], ["ᐲ", "pii"], ["ᐳ", "pu"], ["ᐴ", "puu"], ["ᐸ", "pa"], ["ᐹ", "paa"],
  ["ᑉ", "p"], ["ᑌ", "tai"], ["ᑎ", "ti"], ["ᑏ", "tii"], ["ᑐ", "tu"], ["ᑑ", "tuu"], ["ᑕ", "ta"], ["ᑖ", "taa"],
  ["ᑦ", "t"], ["ᑫ", "kai"], ["ᑭ", "ki"], ["ᑮ", "kii"], ["ᑯ", "ku"], ["ᑰ", "kuu"], ["ᑲ", "ka"], ["ᑳ", "kaa"],
  ["ᒃ", "k"], ["ᒉ", "gai"], ["ᒋ", "gi"], ["ᒌ", "gii"], ["ᒍ", "gu"], ["ᒎ", "guu"], ["ᒐ", "ga"], ["ᒑ", "gaa"],
  ["ᒡ", "g"], ["ᒣ", "mai"], ["ᒥ", "mi"], ["ᒦ", "mii"], ["ᒧ", "mu"], ["ᒨ", "muu"], ["ᒪ", "ma"], ["ᒫ", "maa"],
  ["ᒻ", "m"], ["ᓀ", "nai"], ["ᓂ", "ni"], ["ᓃ", "nii"], ["ᓄ", "nu"], ["ᓅ", "nuu"], ["ᓇ", "na"], ["ᓈ", "naa"],
  ["ᓐ", "n"], ["ᓭ", "sai"], ["ᓯ", "si"], ["ᓰ", "sii"], ["ᓱ", "su"], ["ᓲ", "suu"], ["ᓴ", "sa"], ["ᓵ", "saa"],
  ["ᔅ", "s"], ["ᓓ", "lai"], ["ᓕ", "li"], ["ᓖ", "lii"], ["ᓗ", "lu"], ["ᓘ", "luu"], ["ᓚ", "la"], ["ᓛ", "laa"],
  ["ᓪ", "l"], ["ᔦ", "jai"], ["ᔨ", "ji"], ["ᔩ", "jii"], ["ᔪ", "ju"], ["ᔫ", "juu"], ["ᔭ", "ja"], ["ᔮ", "jaa"],
  ["ᔾ", "j"], ["ᕓ", "vai"], ["ᕕ", "vi"], ["ᕖ", "vii"], ["ᕗ", "vu"], ["ᕘ", "vuu"], ["ᕙ", "va"], ["ᕚ", "vaa"],
  ["ᕝ", "v"], ["ᕃ", "rai"], ["ᕆ", "ri"], ["ᕇ", "rii"], ["ᕈ", "ru"], ["ᕉ", "ruu"], ["ᕋ", "ra"], ["ᕌ", "raa"],
  ["ᕐ", "r"], ["ᙯ", "qai"], ["ᕿ", "qi"], ["ᖀ", "qii"], ["ᖁ", "qu"], ["ᖂ", "quu"], ["ᖃ", "qa"], ["ᖄ", "qaa"],
  ["ᖅ", "q"], ["ᙰ", "ngai"], ["ᖏ", "ngi"], ["ᖐ", "ngii"], ["ᖑ", "ngu"], ["ᖒ", "nguu"], ["ᖓ", "nga"], ["ᖔ", "ngaa"],
  ["ᖕ", "ng"], ["ᙱ", "nngi"], ["ᙲ", "nngii"], ["ᙳ", "nngu"], ["ᙴ", "nnguu"], ["ᙵ", "nnga"], ["ᙶ", "nngaa"], ["ᖖ", "nng"],
  ["ᖠ", "łi"], ["ᖡ", "łii"], ["ᖢ", "łu"], ["ᖣ", "łuu"], ["ᖤ", "ła"], ["ᖥ", "łaa"], ["ᖦ", "ł"],
];

const INUK_DEC = new Map(INUKTITUT_TABLE);
const INUK_ENC_BASE = [];
const inukSeen = new Set();
for (const [glyph, rom] of INUKTITUT_TABLE) {
  if (rom === "h") continue;
  if (!inukSeen.has(rom)) {
    inukSeen.add(rom);
    INUK_ENC_BASE.push([rom, glyph]);
  }
}
INUK_ENC_BASE.push(["h", "ᕼ"]);
INUK_ENC_BASE.sort((a, b) => b[0].length - a[0].length);

export const inuktitutOps = {
  id: NS + "sym-inuktitut",
  cat: CAT,
  ...COMMON_META,
  name: "因纽特音节文字（Inuktitut Unicode）",
  desc: "标准 Unicode 加拿大原住民音节区块（U+1400–U+167F）完整 127 音节双向编解码（Qaliujaaqpait 拉丁正字法 ↔ 因纽特音节文字，支持努纳武特 ᕼ / 努纳维克 ᐦ 变体）",
  params: [
    {
      key: "hVariant",
      label: "h 音节字形变体",
      type: "select",
      control: "segmented",
      default: "nunavut",
      options: [
        { value: "nunavut", label: "努纳武特 ᕼ (U+157C)" },
        { value: "nunavik", label: "努纳维克 ᐦ (U+1426)" },
      ],
    },
  ],
  encode(text, p) {
    const s = normLines(text).normalize("NFC").toLowerCase();
    if (!s) return "";
    const hVar = p?.hVariant || "nunavut";
    if (hVar !== "nunavut" && hVar !== "nunavik") {
      throw new Error(`不支持的因纽特 h 变体「${hVar}」（应为 nunavut 或 nunavik）`);
    }
    const hGlyph = hVar === "nunavik" ? "ᐦ" : "ᕼ";
    const out = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      let hit = null;
      for (const [rom, glyph] of INUK_ENC_BASE) {
        if (s.startsWith(rom, i)) {
          hit = [rom, rom === "h" ? hGlyph : glyph];
          break;
        }
      }
      if (!hit) {
        throw new Error(`位置 ${i} 的字符「${ch}」不在因纽特音节正字法范围内（仅支持元音 a/i/u/ai/aa/ii/uu、辅音 p/t/k/g/m/n/s/l/j/v/r/q/ng/nng/ł/h 及空格/换行）`);
      }
      out.push(hit[1]);
      i += hit[0].length;
    }
    return out.join("");
  },
  decode(text) {
    const s = normLines(text);
    if (!s) return "";
    const out = [];
    let i = 0;
    for (const ch of s) {
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      const rom = INUK_DEC.get(ch);
      if (rom === undefined) {
        throw new Error(`位置 ${i} 的字符「${ch}」不是受支持的因纽特音节符（U+1401–U+1676，127 符）`);
      }
      out.push(rom);
      i++;
    }
    return out.join("");
  },
};

// ===== 4. Enderwalk Alphabet (26 standard Unicode APL / Technical / Math symbols) =====
const ENDERWALK_GLYPHS = [..."⏃⏚☊⎅⟒⎎☌⊑⟟⟊☍⌰⋔⋏⍜⌿⍾⍀⌇⏁⎍⎐⍙⌖⊬⋉"];
const ENDERWALK_ENC = new Map();
const ENDERWALK_DEC = new Map();
for (let i = 0; i < 26; i++) {
  const ch = String.fromCharCode(65 + i);
  const gl = ENDERWALK_GLYPHS[i];
  ENDERWALK_ENC.set(ch, gl);
  ENDERWALK_DEC.set(gl, ch);
}

export const enderwalkOps = {
  id: NS + "sym-enderwalk",
  cat: CAT,
  ...COMMON_META,
  name: "Enderwalk 末影行者字母表（Unicode）",
  desc: "Minecraft 社区 Enderwalk（Ranboo 末影语）26 字母标准 Unicode 双向替换（A=⏃..Z=⋉，与外星符号 Unicode 映射同构，不区分大小写；空格与换行保留，不含数字与标点）",
  params: [],
  encode(text) {
    const s = normLines(text);
    if (!s) return "";
    const out = [];
    let i = 0;
    for (const ch of s) {
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      const gl = ENDERWALK_ENC.get(ch.toUpperCase());
      if (gl === undefined) {
        throw new Error(`位置 ${i} 的字符「${ch}」不在 Enderwalk 字母表范围内（仅支持英文字母 A–Z 及空格/换行）`);
      }
      out.push(gl);
      i++;
    }
    return out.join("");
  },
  decode(text) {
    const s = normLines(text);
    if (!s) return "";
    const out = [];
    let i = 0;
    for (const ch of s) {
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      const lat = ENDERWALK_DEC.get(ch);
      if (lat === undefined) {
        throw new Error(`位置 ${i} 的字符「${ch}」不是有效的 Enderwalk Unicode 符号（应为 ⏃..⋉ 之一）`);
      }
      out.push(lat);
      i++;
    }
    return out.join("");
  },
};

// ===== 5. International Alpha Angle Marking System (10/10 unredrawn original PNGs: 0-9) =====
const ALPHA_ENC = new Map([...D10].map((d) => [d, `[${d}]`]));
const ALPHA_DEC = new Map([...D10].map((d) => [`[${d}]`, d]));

export const alphaAngleOps = {
  id: NS + "sym-alpha-angle",
  cat: CAT,
  ...COMMON_META,
  name: "Alpha Angle 牲畜直角数字烙印（Alpha Angle Marking）",
  desc: "国际 Alpha Angle 野马/牲畜冷烙印 10 位数字（0–9）完整原始位图双向编码：直角八方位与平行双杠分别表示 0–9；空格与换行保留，不支持字母与标点",
  params: [],
  encode(text) {
    const s = normLines(text);
    if (!s) return "";
    const out = [];
    let i = 0;
    for (const ch of s) {
      if (ch === "\n" || ch === " ") { out.push(ch); i++; continue; }
      const tok = ALPHA_ENC.get(ch);
      if (tok === undefined) {
        throw new Error(`位置 ${i} 的字符「${ch}」不在 Alpha Angle 烙印范围内（仅支持数字 0–9 及空格/换行）`);
      }
      out.push(tok);
      i++;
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
        const digit = ALPHA_DEC.get(tok);
        if (digit === undefined) {
          throw new Error(`位置 ${i} 的图符载体记号「${tok}」不在 Alpha Angle 范围内（仅支持 [0]..[9]）`);
        }
        out.push(digit);
        i = end + 1;
        continue;
      }
      throw new Error(`位置 ${i} 遇到非法载体字符「${ch}」（请使用方括号数字记号 [0]..[9] 或通过图片键盘点选输入）`);
    }
    return out.join("");
  },
};

export const OPS = [
  copticOps,
  amharicOps,
  inuktitutOps,
  enderwalkOps,
  alphaAngleOps,
];

for (const op of OPS) {
  const shortId = op.id.slice(NS.length);
  if (SYM_BATCH_5_EDU[shortId]) {
    op.education = SYM_BATCH_5_EDU[shortId];
  }
}

export default OPS;
