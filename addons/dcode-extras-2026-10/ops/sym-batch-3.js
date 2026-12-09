/*
 * Pictorial alphabet codecs (batch 3, 20 offline original-image symbol alphabets).
 *
 * Pure JS, zero DOM dependencies. Each alphabet enforces its exact verified character set
 * and exposes an explicit, lossless, prefix-free text carrier synchronized with the
 * original-image symbol keyboard and pictorial output strip.
 */

import SYM_BATCH_3_EDU from "../education/sym-batch-3-edu.js";

const CAT = "dcode-extras-2026-10/cat-symbol";
const AZ = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const DIGITS = "0123456789".split("");

const CLOCK_ORDER = ["12:00", "1:30", "3:00", "4:30", "6:00", "7:30", "9:00", "10:30"];
const CLOCK_INDEX = new Map(CLOCK_ORDER.map((t, i) => [t, i]));

function normalizeClockPair(rawPair) {
  const parts = String(rawPair).trim().split("+");
  if (parts.length !== 2) return null;
  const a = CLOCK_INDEX.get(parts[0].trim());
  const b = CLOCK_INDEX.get(parts[1].trim());
  if (a === undefined || b === undefined || a === b) return null;
  return a < b ? `${CLOCK_ORDER[a]}+${CLOCK_ORDER[b]}` : `${CLOCK_ORDER[b]}+${CLOCK_ORDER[a]}`;
}

function makePrefixTable(prefix, chars) {
  return Object.fromEntries(chars.map((ch) => [ch, `[${prefix}:${ch}]`]));
}

function makeBracketCodec({
  id,
  name,
  desc,
  table,
  charsetLabel,
  missingHint = "",
  caseInsensitiveToken = false,
  allowBareWhitespace = false,
  normalizeInner = null,
}) {
  const encMap = new Map(Object.entries(table));
  const decMap = new Map();
  const bareMap = new Map();
  for (const [ch, tok] of encMap) {
    const inner = tok.slice(1, -1);
    const key = caseInsensitiveToken ? tok.toUpperCase() : tok;
    decMap.set(key, ch);
    const bareKey = caseInsensitiveToken ? inner.toUpperCase() : inner;
    bareMap.set(bareKey, ch);
  }

  function resolveInner(rawInner) {
    const trimmed = String(rawInner).trim();
    if (!trimmed) return undefined;
    if (normalizeInner) {
      const norm = normalizeInner(trimmed);
      if (!norm) return undefined;
      return bareMap.get(caseInsensitiveToken ? norm.toUpperCase() : norm);
    }
    return bareMap.get(caseInsensitiveToken ? trimmed.toUpperCase() : trimmed);
  }

  return {
    id: `dcode-extras-2026-10/${id}`,
    cat: CAT,
    metadataVersion: 1,
    actionKind: "codec",
    actionVerbs: { encode: "encode", decode: "decode" },
    tags: ["domain:encoding", "data:text"],
    inputEditor: { version: 1, kind: "symbol-keyboard" },
    name,
    desc,
    params: [],
    encode(text) {
      const src = String(text ?? "").replace(/\r\n?/g, "\n");
      if (!src.trim()) {
        throw new Error(`${name}：输入不能为空（支持字符集：${charsetLabel}）。`);
      }
      const out = [];
      let count = 0;
      for (const ch of src) {
        if (ch === "\n") {
          out.push("\n");
          continue;
        }
        if (ch === " " || ch === "\t") {
          out.push(" ");
          continue;
        }
        const up = ch.toUpperCase();
        const tok = encMap.get(up);
        if (tok === undefined) {
          const hint = missingHint ? `（${missingHint}）` : "";
          throw new Error(`${name}：不支持字符「${ch}」，仅支持 ${charsetLabel}${hint}。`);
        }
        out.push(tok);
        count++;
      }
      if (count === 0) {
        throw new Error(`${name}：输入未包含有效字符（支持字符集：${charsetLabel}）。`);
      }
      return out.join("");
    },
    decode(text) {
      const src = String(text ?? "").replace(/\r\n?/g, "\n");
      if (!src.trim()) {
        throw new Error(`${name}：密文不能为空。`);
      }
      if (allowBareWhitespace && !src.includes("[") && !src.includes("]")) {
        const lines = src.split("\n");
        const decodedLines = [];
        let count = 0;
        for (const line of lines) {
          const parts = line.trim().split(/\s+/).filter(Boolean);
          const chars = [];
          for (const part of parts) {
            const ch = resolveInner(part);
            if (ch === undefined) {
              throw new Error(`${name}：无法识别的记号「${part}」。`);
            }
            chars.push(ch);
            count++;
          }
          decodedLines.push(chars.join(""));
        }
        if (count === 0) {
          throw new Error(`${name}：密文未包含有效符号记号。`);
        }
        return decodedLines.join("\n");
      }
      const out = [];
      let i = 0;
      let count = 0;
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
        if (ch !== "[") {
          throw new Error(`${name}：位置 ${i} 出现非法字符「${ch}」，请使用方括号载体记号或原图符号键盘输入。`);
        }
        const close = src.indexOf("]", i + 1);
        if (close === -1) {
          throw new Error(`${name}：位置 ${i} 的记号缺少右括号 ]。`);
        }
        const rawTok = src.slice(i, close + 1);
        const inner = src.slice(i + 1, close);
        const hit = normalizeInner
          ? resolveInner(inner)
          : decMap.get(caseInsensitiveToken ? rawTok.toUpperCase() : rawTok);
        if (hit === undefined) {
          throw new Error(`${name}：无法识别的记号「${rawTok}」。`);
        }
        out.push(hit);
        count++;
        i = close + 1;
      }
      if (count === 0) {
        throw new Error(`${name}：密文未包含有效符号记号。`);
      }
      return out.join("");
    },
  };
}

// 1. ecriture-illageralt (40: A-Z, 0-9, ., ,, !, ?)
const ILLAGERALT_CHARS = [...AZ, ...DIGITS, ".", ",", "!", "?"];
export const illageraltOps = makeBracketCodec({
  id: "sym-illageralt",
  name: "Illageralt 灾厄村民字母（Minecraft）",
  desc: "Minecraft / Minecraft Dungeons 灾厄村民像素符文字母表（40 符：A–Z、0–9 及 . , ! ?）双向文本载体与原图符号键盘",
  table: makePrefixTable("ILL", ILLAGERALT_CHARS),
  charsetLabel: "A–Z、0–9、. , ! ?",
});

// 2. gravity-falls-alchimie (26: A-Z)
export const gfAlchimieOps = makeBracketCodec({
  id: "sym-gf-alchimie",
  name: "怪诞小镇炼金密码（Alchemic / Cipheric）",
  desc: "《怪诞小镇：比尔之书》炼金符号字母表（1651 Alchemy 字体，26 字母 A–Z）双向文本载体与原图符号键盘",
  table: makePrefixTable("GFA", AZ),
  charsetLabel: "A–Z",
});

// 3. gravity-falls-auteur (26: A-Z)
export const gfAuteurOps = makeBracketCodec({
  id: "sym-gf-auteur",
  name: "怪诞小镇作者密码（Author's Cipher）",
  desc: "《怪诞小镇》福特·派恩斯（作者）26 字母符号密码（A–Z）双向文本载体与原图符号键盘",
  table: makePrefixTable("GFAU", AZ),
  charsetLabel: "A–Z",
});

// 4. gravity-falls-bill-crypto (26: A-Z)
export const gfBillCryptoOps = makeBracketCodec({
  id: "sym-gf-bill-crypto",
  name: "怪诞小镇比尔密码（Bill Cipher / Fordese）",
  desc: "《怪诞小镇》比尔·赛弗（Bill Cipher / Fordese）26 字母符号密码（A–Z）双向文本载体与原图符号键盘",
  table: makePrefixTable("GFB", AZ),
  charsetLabel: "A–Z",
});

// 5. gravity-falls-code-freres (23: A-V, Y — W, X, Z absent in source)
const GF_BROS_CHARS = [..."ABCDEFGHIJKLMNOPQRSTUVY"];
export const gfCodeFreresOps = makeBracketCodec({
  id: "sym-gf-code-freres",
  name: "怪诞小镇兄弟密码（Bros' Secret Code）",
  desc: "《怪诞小镇：比尔之书》第 161 页斯坦利与福特兄弟秘密代码（仅覆盖已公布 23 字母 A–V 与 Y，不含 W/X/Z）",
  table: makePrefixTable("GFBR", GF_BROS_CHARS),
  charsetLabel: "A–V 与 Y（23 字母）",
  missingHint: "原表不含 W、X、Z",
});

// 6. gravity-falls-couleurs (26: A-Z, exact original PNG center-pixel RGB hex)
export const GF_COLOR_TABLE = {
  A: "[#00C2E2]", B: "[#01B400]", C: "[#9F3982]", D: "[#C2D2EB]", E: "[#FE2A17]",
  F: "[#B223F8]", G: "[#EAD0D6]", H: "[#7C7E7E]", I: "[#FFE745]", J: "[#CCC1BE]",
  K: "[#140603]", L: "[#0713D3]", M: "[#B7642C]", N: "[#8BC50F]", O: "[#B7EFFB]",
  P: "[#F6C1D5]", Q: "[#FEE8AC]", R: "[#E39BE4]", S: "[#FFFCF3]", T: "[#FF2686]",
  U: "[#004912]", V: "[#863807]", W: "[#FFC699]", X: "[#0198BF]", Y: "[#FE6C0F]",
  Z: "[#FF9C2A]",
};
export const gfCouleursOps = makeBracketCodec({
  id: "sym-gf-couleurs",
  name: "怪诞小镇色块密码（Color Code）",
  desc: "《怪诞小镇：比尔之书》26 色块替代字母表（A–Z ↔ 对应原始色块 RGB 十六进制载体，解码支持无括号空格分隔）",
  table: GF_COLOR_TABLE,
  charsetLabel: "A–Z",
  caseInsensitiveToken: true,
  allowBareWhitespace: true,
});

// 7. gravity-falls-journal-3 (26: A-Z)
export const gfJournal3Ops = makeBracketCodec({
  id: "sym-gf-journal-3",
  name: "怪诞小镇三号日志复合密码（Journal 3）",
  desc: "《怪诞小镇》三号日志同心圆盘复合符号密码（融合比尔与作者字形，26 字母 A–Z）双向文本载体与原图符号键盘",
  table: makePrefixTable("GFJ3", AZ),
  charsetLabel: "A–Z",
});

// 8. gravity-falls-rune (26: A-Z)
export const gfRuneOps = makeBracketCodec({
  id: "sym-gf-rune",
  name: "怪诞小镇卢恩符文密码（Runic / Cipherstition）",
  desc: "《怪诞小镇：比尔之书》第 111 页墓碑卢恩符文字母表（26 字母 A–Z）双向文本载体与原图符号键盘",
  table: makePrefixTable("GFR", AZ),
  charsetLabel: "A–Z",
});

// 9. gravity-falls-theraprisme (25: A-Y — Z absent in source)
const GF_THERAPRISM_CHARS = [..."ABCDEFGHIJKLMNOPQRSTUVWXY"];
export const gfTheraprismeOps = makeBracketCodec({
  id: "sym-gf-theraprisme",
  name: "怪诞小镇疗愈棱镜密码（Theraprism）",
  desc: "《怪诞小镇：比尔之书》与第二季第 15 集疗愈棱镜符号字母表（25 字母 A–Y，原著未出现 Z）",
  table: makePrefixTable("GFT", GF_THERAPRISM_CHARS),
  charsetLabel: "A–Y（25 字母）",
  missingHint: "原表不含 Z",
});

// 10. horloge-semaphore (26: A-Z, exact 8-direction 45-degree clock hand pairs)
export const SEMAPHORE_CLOCK_TABLE = {
  A: "[6:00+7:30]",  B: "[6:00+9:00]",  C: "[6:00+10:30]", D: "[12:00+6:00]", E: "[1:30+6:00]",
  F: "[3:00+6:00]",  G: "[4:30+6:00]",  H: "[7:30+9:00]",  I: "[7:30+10:30]", J: "[12:00+3:00]",
  K: "[12:00+7:30]", L: "[1:30+7:30]",  M: "[3:00+7:30]",  N: "[4:30+7:30]",  O: "[9:00+10:30]",
  P: "[12:00+9:00]", Q: "[1:30+9:00]",  R: "[3:00+9:00]",  S: "[4:30+9:00]",  T: "[12:00+10:30]",
  U: "[1:30+10:30]", V: "[12:00+4:30]", W: "[1:30+3:00]",  X: "[1:30+4:30]",  Y: "[3:00+10:30]",
  Z: "[3:00+4:30]",
};
export const horlogeSemaphoreOps = makeBracketCodec({
  id: "sym-horloge-semaphore",
  name: "时钟旗语字母（Semaphore Clock）",
  desc: "将国际海事旗语 8 方位（45° 倍数）映射到模拟表盘双针夹角（26 字母 A–Z；解码自动忽略时针/分针先后顺序）",
  table: SEMAPHORE_CLOCK_TABLE,
  charsetLabel: "A–Z",
  allowBareWhitespace: true,
  normalizeInner: normalizeClockPair,
});

// 11. langage-abyss-genshin-impact (28: A-Z, ., ,)
const ABYSS_CHARS = [...AZ, ".", ","];
export const abyssGenshinOps = makeBracketCodec({
  id: "sym-abyss-genshin",
  name: "原神深渊文字（Abyss / Khaenri'ah）",
  desc: "《原神》深渊教团 / 坎瑞亚铭文字母表（28 符：A–Z 及句号 . 逗号 ,）双向文本载体与原图符号键盘",
  table: makePrefixTable("ABY", ABYSS_CHARS),
  charsetLabel: "A–Z、. ,",
});

// 12. langage-covenant-halo (26: A-Z)
export const covenantHaloOps = makeBracketCodec({
  id: "sym-covenant-halo",
  name: "光环星盟文字（Halo Covenant）",
  desc: "《光环（Halo）》星盟（Covenant / Sangheili）三角拼接字母表（26 字母 A–Z）双向文本载体与原图符号键盘",
  table: makePrefixTable("COV", AZ),
  charsetLabel: "A–Z",
});

// 13. langage-daedrique (26: A-Z, official TES letter names)
export const DAEDRIC_TABLE = {
  A: "[Ayem]",  B: "[Bedt]",  C: "[Cess]",  D: "[Doht]",  E: "[Ekem]",  F: "[Hefhed]",
  G: "[Geth]",  H: "[Hekem]", I: "[Iya]",   J: "[Jeb]",   K: "[Koht]",  L: "[Lyr]",
  M: "[Meht]",  N: "[Neht]",  O: "[Oht]",   P: "[Payem]", Q: "[Quam]",  R: "[Roht]",
  S: "[Seht]",  T: "[Tayem]", U: "[Yoodt]", V: "[Vehk]",  W: "[Web]",   X: "[Xayah]",
  Y: "[Yahkem]", Z: "[Zyr]",
};
export const daedricOps = makeBracketCodec({
  id: "sym-daedric",
  name: "上古卷轴魔族字母（Daedric）",
  desc: "《上古卷轴（The Elder Scrolls）》魔族 26 字母表（A–Z ↔ 官方字母名 Ayem..Zyr 载体，解码支持空格分隔无括号字母名）",
  table: DAEDRIC_TABLE,
  charsetLabel: "A–Z",
  caseInsensitiveToken: true,
  allowBareWhitespace: true,
});

// 14. langage-deshret-genshin-impact (26: A-Z)
export const deshretGenshinOps = makeBracketCodec({
  id: "sym-deshret-genshin",
  name: "原神赤王文字（King Deshret）",
  desc: "《原神》须弥赤王遗迹象形风字母表（26 字母 A–Z）双向文本载体与原图符号键盘",
  table: makePrefixTable("DSH", AZ),
  charsetLabel: "A–Z",
});

// 15. langage-enochien (22: A-I, L-U, X-Z — J, K, V, W absent in 22-glyph set)
export const ENOCHIAN_TABLE = {
  A: "[Un]",    B: "[Pa]",    C: "[Veh]",   D: "[Gal]",   E: "[Graph]", F: "[Or]",
  G: "[Ged]",   H: "[Na]",    I: "[Gon]",   L: "[Ur]",    M: "[Tal]",   N: "[Drux]",
  O: "[Med]",   P: "[Mals]",  Q: "[Ger]",   R: "[Don]",   S: "[Fam]",   T: "[Gisg]",
  U: "[Van]",   X: "[Pal]",   Y: "[GonY]",  Z: "[Ceph]",
};
export const enochianOps = makeBracketCodec({
  id: "sym-enochian",
  name: "以诺字母（Enochian）",
  desc: "16 世纪末 John Dee 与 Edward Kelley 记载的 22 符以诺字母表（A–I、L–U、X–Z ↔ Un..Ceph 载体；不含 J/K/V/W）",
  table: ENOCHIAN_TABLE,
  charsetLabel: "A–I、L–U、X–Z（22 字母）",
  missingHint: "传统 22 符集不含 J/K/V/W，历史文本常以 G/C/U 分别代写",
  caseInsensitiveToken: true,
  allowBareWhitespace: true,
});

// 16. langage-gerudo (30: A-Z, 1, 5, ?, !)
const GERUDO_CHARS = [...AZ, "1", "5", "?", "!"];
export const gerudoOps = makeBracketCodec({
  id: "sym-gerudo",
  name: "塞尔达格鲁德文字（Gerudo / Geldo）",
  desc: "《塞尔达传说》格鲁德族笔刷曲线字母表（30 符：A–Z 及数字 1、5 与标点 ? !）双向文本载体与原图符号键盘",
  table: makePrefixTable("GER", GERUDO_CHARS),
  charsetLabel: "A–Z、1、5、? !（30 符）",
  missingHint: "仅收录游戏中出现的数字 1 与 5 及 ? !，不含其余数字",
});

// 17. langage-goron (36: A-Z, 0-9)
const GORON_CHARS = [...AZ, ...DIGITS];
export const goronOps = makeBracketCodec({
  id: "sym-goron",
  name: "塞尔达鼓隆文字（Goron）",
  desc: "《塞尔达传说：时之笛 / 姆吉拉的假面》鼓隆族字母与数字表（36 符：A–Z、0–9）双向文本载体与原图符号键盘",
  table: makePrefixTable("GOR", GORON_CHARS),
  charsetLabel: "A–Z、0–9（36 符）",
});

// 18. langage-hylian-a-link-between-worlds (26: A-Z, visual homoglyphs D=G, E=W, F=R, J=T, O=Z)
export const hylianAlbwOps = makeBracketCodec({
  id: "sym-hylian-albw",
  name: "海拉鲁文字·众神的三角力量 2（Hylian ALBW）",
  desc: "《塞尔达传说：众神的三角力量 2》海拉鲁字母表（26 字母 A–Z；游戏内存在 D=G、E=W、F=R、J=T、O=Z 五组同形字）",
  table: makePrefixTable("HALB", AZ),
  charsetLabel: "A–Z",
});

// 19. langage-hylian-breath-of-the-wild (26: A-Z, visual homoglyphs D=G, E=W, F=R, J=T, O=Z)
export const hylianBotwOps = makeBracketCodec({
  id: "sym-hylian-botw",
  name: "海拉鲁文字·旷野之息（Hylian BotW）",
  desc: "《塞尔达传说：旷野之息》海拉鲁字母表（26 字母 A–Z；沿用 ALBW 字形并含 D=G、E=W、F=R、J=T、O=Z 五组同形字）",
  table: makePrefixTable("HBOTW", AZ),
  charsetLabel: "A–Z",
});

// 20. langage-hylian-skyward-sword (26: A-Z, visual homoglyphs D=W, E=K, G=Q, I=X, O=Z, P=T)
export const hylianSsOps = makeBracketCodec({
  id: "sym-hylian-ss",
  name: "海拉鲁文字·御天之剑（Hylian Skyward Sword）",
  desc: "《塞尔达传说：御天之剑》海拉鲁字母表（26 字母 A–Z；游戏内存在 D=W、E=K、G=Q、I=X、O=Z、P=T 六组同形字）",
  table: makePrefixTable("HSS", AZ),
  charsetLabel: "A–Z",
});

export const OPS = [
  illageraltOps,
  gfAlchimieOps,
  gfAuteurOps,
  gfBillCryptoOps,
  gfCodeFreresOps,
  gfCouleursOps,
  gfJournal3Ops,
  gfRuneOps,
  gfTheraprismeOps,
  horlogeSemaphoreOps,
  abyssGenshinOps,
  covenantHaloOps,
  daedricOps,
  deshretGenshinOps,
  enochianOps,
  gerudoOps,
  goronOps,
  hylianAlbwOps,
  hylianBotwOps,
  hylianSsOps,
];

for (const op of OPS) {
  op.education = SYM_BATCH_3_EDU[op.id.split("/").pop()];
}

export default OPS;
