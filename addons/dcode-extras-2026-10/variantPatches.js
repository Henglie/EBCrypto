/*
 * variantPatches.js — Segmented variant parameter patches for 12 addon operations.
 *
 * Wraps encode / decode / run cleanly at registration time:
 * - Default parameter values delegate directly to the original live implementation (100% parity).
 * - Non-default segmented variant values execute pure-JS deterministic variant logic.
 */

import { A26, randInt, shuffled } from "./lib/util.js";

const VOWELS_WITH_Y = new Set(["A", "E", "I", "O", "U", "Y"]);

// Sattolo's algorithm produces a uniform cyclic permutation (guaranteed no fixed point).
function derangement(arr) {
  const a = arr.slice();
  if (a.length < 2) return a;
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function paramVal(p, key, def) {
  const raw = p && p[key];
  return raw === undefined || raw === null || raw === "" ? def : String(raw);
}

// ---------- 1. game-lightsout ----------
function runLightsOutVariant(t, target, pattern) {
  const s = String(t || "").trim();
  const rows = s ? s.split(/\r?\n/).map((r) => r.trim().replace(/[^01]/g, "")).filter(Boolean) : [];
  const n = rows.length;
  if (n < 2 || n > 10 || !rows.every((r) => r.length === n)) {
    throw new Error("需要 n 行 × n 列 0/1（n=2..10），每行一项");
  }
  const N = n * n;
  const want = target === "on" ? 1 : 0;
  const A = [];
  for (let i = 0; i < N; i++) {
    const row = new Uint8Array(N + 1);
    const r = Math.floor(i / n);
    const c = i % n;
    if (pattern === "square") {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
            row[nr * n + nc] ^= 1;
          }
        }
      }
    } else {
      row[i] ^= 1;
      if (r > 0) row[i - n] ^= 1;
      if (r < n - 1) row[i + n] ^= 1;
      if (c > 0) row[i - 1] ^= 1;
      if (c < n - 1) row[i + 1] ^= 1;
    }
    const cur = rows[r][c] === "1" ? 1 : 0;
    row[N] = cur ^ want;
    A.push(row);
  }
  const pivots = [];
  let rowIdx = 0;
  for (let col = 0; col < N && rowIdx < N; col++) {
    let sel = -1;
    for (let r = rowIdx; r < N; r++) {
      if (A[r][col]) {
        sel = r;
        break;
      }
    }
    if (sel < 0) continue;
    [A[rowIdx], A[sel]] = [A[sel], A[rowIdx]];
    for (let r = 0; r < N; r++) {
      if (r !== rowIdx && A[r][col]) {
        for (let c2 = col; c2 <= N; c2++) A[r][c2] ^= A[rowIdx][c2];
      }
    }
    pivots.push(col);
    rowIdx++;
  }
  for (let r = rowIdx; r < N; r++) {
    if (A[r][N]) return "该盘面在当前 Lights Out 规则下无解（奇偶性不符）";
  }
  const clicks = new Array(N).fill(0);
  pivots.forEach((col, k) => {
    clicks[col] = A[k][N];
  });
  const free = [];
  for (let i = 0; i < N; i++) {
    if (!pivots.includes(i)) free.push(i);
  }
  const grid = [];
  for (let r = 0; r < n; r++) grid.push(clicks.slice(r * n, r * n + n).join(""));
  return (free.length ? `解不唯一（自由变量 ${free.length} 个），以下是一个可行解（不保证最少点击）：\n` : "") + grid.join("\n") + `\n共点击 ${clicks.filter(Boolean).length} 次`;
}

// ---------- 2. d4-spiral ----------
function spiralOrderVariant(size, direction, flow) {
  const out = [];
  let top = 0;
  let bottom = size - 1;
  let left = 0;
  let right = size - 1;
  if (direction === "ccw") {
    while (top <= bottom && left <= right) {
      for (let r = top; r <= bottom; r++) out.push([r, left]);
      left++;
      for (let c = left; c <= right; c++) out.push([bottom, c]);
      bottom--;
      if (left <= right) {
        for (let r = bottom; r >= top; r--) out.push([r, right]);
        right--;
      }
      if (top <= bottom) {
        for (let c = right; c >= left; c--) out.push([top, c]);
        top++;
      }
    }
  } else {
    while (top <= bottom && left <= right) {
      for (let c = left; c <= right; c++) out.push([top, c]);
      top++;
      for (let r = top; r <= bottom; r++) out.push([r, right]);
      right--;
      if (top <= bottom) {
        for (let c = right; c >= left; c--) out.push([bottom, c]);
        bottom--;
      }
      if (left <= right) {
        for (let r = bottom; r >= top; r--) out.push([r, left]);
        left++;
      }
    }
  }
  return flow === "outward" ? out.reverse() : out;
}

function spiralEncodeVariant(text, direction, flow) {
  const s = String(text);
  const size = Math.ceil(Math.sqrt(s.length));
  const g = Array.from({ length: size }, () => new Array(size).fill(null));
  const order = spiralOrderVariant(size, direction, flow);
  for (let i = 0; i < s.length; i++) {
    const [r, c] = order[i];
    g[r][c] = s[i];
  }
  return g.map((r) => r.filter((x) => x !== null).join("")).join("");
}

function spiralDecodeVariant(text, direction, flow) {
  const s = String(text);
  const size = Math.ceil(Math.sqrt(s.length));
  const order = spiralOrderVariant(size, direction, flow);
  const mask = Array.from({ length: size }, () => new Array(size).fill(false));
  for (let i = 0; i < s.length; i++) {
    const [r, c] = order[i];
    mask[r][c] = true;
  }
  const g = Array.from({ length: size }, () => new Array(size).fill(null));
  let idx = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (mask[r][c]) g[r][c] = s[idx++];
    }
  }
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const [r, c] = order[i];
    if (g[r][c] !== null) out += g[r][c];
  }
  return out;
}

// ---------- 3. num-domino ----------
const DOMINO_H_OF = new Map();
const DOMINO_H_KEY = new Map();
const DOMINO_V_OF = new Map();
const DOMINO_V_KEY = new Map();
for (let a = 0; a <= 6; a++) {
  for (let b = 0; b <= 6; b++) {
    const key = `${a}${b}`;
    const h = String.fromCodePoint(0x1f031 + a * 7 + b);
    const v = String.fromCodePoint(0x1f063 + a * 7 + b);
    DOMINO_H_OF.set(key, h);
    DOMINO_H_KEY.set(h, key);
    DOMINO_V_OF.set(key, v);
    DOMINO_V_KEY.set(v, key);
  }
}

function parseDominoPairs(text) {
  const raw = String(text).trim();
  if (!raw) throw new Error("需要数字串");
  if (/[-,/;]/.test(raw)) {
    const tokens = raw.split(/[\s;]+/).filter(Boolean);
    const pairs = [];
    for (const tok of tokens) {
      const m = tok.match(/^([0-6])[-,/]?([0-6])$/);
      if (!m) throw new Error(`数字组「${tok}」非法：多米诺每半边点数只能 0-6`);
      pairs.push(`${m[1]}${m[2]}`);
    }
    if (!pairs.length) throw new Error("需要数字串");
    return pairs;
  }
  const s = raw.replace(/\s+/g, "");
  if (!s) throw new Error("需要数字串");
  if (s.length % 2 !== 0) throw new Error("多米诺按两位一组，输入长度需为偶数");
  const pairs = [];
  for (let i = 0; i < s.length; i += 2) {
    const g = s.slice(i, i + 2);
    if (!DOMINO_H_OF.has(g)) throw new Error(`数字组「${g}」非法：多米诺每半边点数只能 0-6`);
    pairs.push(g);
  }
  return pairs;
}

function dominoEncodeVariant(text, orientation) {
  const pairs = parseDominoPairs(text);
  const map = orientation === "vertical" ? DOMINO_V_OF : DOMINO_H_OF;
  return pairs.map((g) => map.get(g)).join("");
}

function dominoDecodeVariant(text, orientation, pairFormat) {
  const s = String(text);
  const keyMap = orientation === "vertical" ? DOMINO_V_KEY : DOMINO_H_KEY;
  const rangeLabel = orientation === "vertical" ? "U+1F063..1F093" : "U+1F031..1F061";
  const pairs = [];
  let i = 0;
  while (i < s.length) {
    const cp = s.codePointAt(i);
    const ch = cp >= 0x10000 ? String.fromCodePoint(cp) : s[i];
    if (/\s/.test(ch)) {
      i += ch.length;
      continue;
    }
    const k = keyMap.get(ch);
    if (!k) throw new Error(`位置 ${i} 的符号「${ch}」不是目标朝向的多米诺牌面（${rangeLabel}）`);
    pairs.push(k);
    i += ch.length;
  }
  if (!pairs.length) throw new Error("没有可解码的多米诺牌面");
  if (pairFormat === "dash") return pairs.map((g) => `${g[0]}-${g[1]}`).join(" ");
  if (pairFormat === "comma") return pairs.map((g) => `${g[0]},${g[1]}`).join(" ");
  if (pairFormat === "slash") return pairs.map((g) => `${g[0]}/${g[1]}`).join(" ");
  return pairs.join("");
}

// ---------- 4. d4-scramble-alphabet ----------
function scrambleAlphabetVariant(specialMode) {
  let a = [...A26];
  if (specialMode === "no_fixed_point") {
    a = derangement(a);
  } else if (specialMode === "shuffle_vowels") {
    const idx = [];
    const chars = [];
    for (let i = 0; i < a.length; i++) {
      if (VOWELS_WITH_Y.has(a[i])) {
        idx.push(i);
        chars.push(a[i]);
      }
    }
    const perm = shuffled(chars);
    idx.forEach((pos, k) => {
      a[pos] = perm[k];
    });
  } else if (specialMode === "shuffle_consonants") {
    const idx = [];
    const chars = [];
    for (let i = 0; i < a.length; i++) {
      if (!VOWELS_WITH_Y.has(a[i])) {
        idx.push(i);
        chars.push(a[i]);
      }
    }
    const perm = shuffled(chars);
    idx.forEach((pos, k) => {
      a[pos] = perm[k];
    });
  } else {
    a = shuffled(a);
  }
  return `${a.join("")}\n小写: ${a.join("").toLowerCase()}`;
}

// ---------- 5. d4-typo-gen ----------
const KEY_NEI_QWERTY = {
  q: "wa", w: "qes", e: "wrd", r: "etf", t: "ryg", y: "tuh", u: "yij", i: "uok", o: "ipl", p: "ol",
  a: "qsz", s: "awdx", d: "sefc", f: "drgv", g: "fthb", h: "gyjn", j: "hukm", k: "jil,", l: "kop",
  z: "asx", x: "zsdc", c: "xdfv", v: "cfgb", b: "vghn", n: "bhjm", m: "njk",
};

const KEY_NEI_AZERTY = {
  a: "zq", z: "aes", e: "zrd", r: "etf", t: "ryg", y: "tuh", u: "yij", i: "uok", o: "ipl", p: "om",
  q: "asw", s: "qzdx", d: "esfc", f: "rdgv", g: "tfhb", h: "ygjn", j: "uhk", k: "ijl", l: "okm", m: "pl",
  w: "qsx", x: "wsdc", c: "xdfv", v: "cfgb", b: "vghn", n: "bhj",
};

function typoGenVariant(t, keyboard, mode) {
  const ws = String(t).match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || [];
  if (!ws.length) throw new Error("需要单词");
  const neiMap = keyboard === "azerty" ? KEY_NEI_AZERTY : KEY_NEI_QWERTY;
  const out = new Set();
  const push = (v) => {
    if (out.size >= 500) return false;
    if (v) out.add(v);
    return out.size < 500;
  };
  const doReplaced = mode === "replaced" || mode === "all";
  const doMissing = mode === "missing" || mode === "all";
  const doSwapped = mode === "swapped" || mode === "all";
  const doRepeated = mode === "repeated" || mode === "all";

  for (const w of ws) {
    if (doReplaced) {
      for (let i = 0; i < w.length; i++) {
        const nei = neiMap[w[i].toLowerCase()] || "";
        for (const c of nei) {
          if (!push(w.slice(0, i) + c + w.slice(i + 1))) return [...out].join("\n");
        }
      }
    }
    if (doMissing && w.length > 1) {
      for (let i = 0; i < w.length; i++) {
        if (!push(w.slice(0, i) + w.slice(i + 1))) return [...out].join("\n");
      }
    }
    if (doSwapped && w.length > 1) {
      for (let i = 0; i < w.length - 1; i++) {
        if (w[i] !== w[i + 1]) {
          if (!push(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2))) return [...out].join("\n");
        }
      }
    }
    if (doRepeated) {
      for (let i = 0; i < w.length; i++) {
        if (!push(w.slice(0, i + 1) + w[i] + w.slice(i + 1))) return [...out].join("\n");
      }
    }
  }
  return [...out].join("\n");
}

// ---------- 6. d4-bit-positions ----------
function bitPositionsVariant(t, numbering) {
  let n;
  try {
    const s = String(t).trim();
    if (!s) throw new Error("empty");
    n = BigInt(s);
  } catch {
    throw new Error("需要整数");
  }
  if (n < 0n) throw new Error("需要非负整数");
  const bin = n.toString(2);
  const lsb0 = [];
  const lsb1 = [];
  const msb0 = [];
  const msb1 = [];
  for (let i = 0; i < bin.length; i++) {
    if (bin[i] === "1") {
      const p = bin.length - 1 - i;
      lsb0.push(p);
      lsb1.push(p + 1);
      msb0.push(i);
      msb1.push(i + 1);
    }
  }
  const weights = lsb0.map((p) => 2n ** BigInt(p));
  if (numbering === "msb") {
    return [
      `二进制: ${bin}`,
      `1 位位置（MSB 从 0）: ${msb0.join(", ") || "无"}`,
      `1 位位置（MSB 从 1）: ${msb1.join(", ") || "无"}`,
      `位权: ${weights.join(", ") || "无"}`,
    ].join("\n");
  }
  return [
    `二进制: ${bin}`,
    `1 位位置（LSB 从 0）: ${lsb0.join(", ") || "无"}`,
    `1 位位置（LSB 从 1）: ${lsb1.join(", ") || "无"}`,
    `1 位位置（MSB 从 0）: ${msb0.join(", ") || "无"}`,
    `1 位位置（MSB 从 1）: ${msb1.join(", ") || "无"}`,
    `位权: ${weights.join(", ") || "无"}`,
  ].join("\n");
}

// ---------- 7. d4-android-pattern ----------
function sha1Hex(bytes) {
  const len = bytes.length;
  const bitLen = len * 8;
  const totalLen = Math.ceil((len + 9) / 64) * 64;
  const msg = new Uint8Array(totalLen);
  msg.set(bytes);
  msg[len] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(totalLen - 4, bitLen >>> 0, false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);
  const rotl = (x, n) => ((x << n) | (x >>> (32 - n))) >>> 0;

  for (let off = 0; off < totalLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 80; i++) w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    for (let i = 0; i < 80; i++) {
      let f;
      let k;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const temp = (rotl(a, 5) + f + e + k + w[i]) >>> 0;
      e = d;
      d = c;
      c = rotl(b, 30);
      b = a;
      a = temp;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }
  return [h0, h1, h2, h3, h4].map((x) => x.toString(16).padStart(8, "0")).join("");
}

function androidPatternVariant(t, output) {
  const path = String(t).replace(/[^1-9]/g, "").split("").map(Number);
  if (!path.length) throw new Error("需要 1-9 组成的路径");
  const mid = { "1-3": 2, "3-1": 2, "1-7": 4, "7-1": 4, "3-9": 6, "9-3": 6, "7-9": 8, "9-7": 8, "1-9": 5, "9-1": 5, "3-7": 5, "7-3": 5, "2-8": 5, "8-2": 5, "4-6": 5, "6-4": 5 };
  const seen = new Set();
  const reasons = [];
  for (let i = 0; i < path.length; i++) {
    const d = path[i];
    if (seen.has(d)) reasons.push(`数字 ${d} 重复`);
    if (i > 0) {
      const need = mid[path[i - 1] + "-" + d];
      if (need && !seen.has(need)) reasons.push(`${path[i - 1]}→${d} 跳过未访问的 ${need}`);
    }
    seen.add(d);
  }
  const bytes = new Uint8Array(path.map((d) => d - 1));
  const arrStr = `[${[...bytes].join(", ")}]`;
  const hexStr = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  const validStr = reasons.length ? `非法（${reasons.join("；")}）` : "合法";
  if (output === "byte_array") {
    return [
      `字节数组 (0-基): ${arrStr}`,
      `Hex: ${hexStr}`,
      `合法性: ${validStr}`,
    ].join("\n");
  }
  return [
    `gesture.key SHA-1: ${sha1Hex(bytes)}`,
    `字节数组 (0-基): ${arrStr}`,
    `合法性: ${validStr}`,
  ].join("\n");
}

// ---------- 8. num-frenchwords ----------
const FR_SMALL = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
const FR_TENS = { 2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante" };

function frUnder100Dialect(n, dialect) {
  if (n < 20) return FR_SMALL[n];
  if (n < 70) {
    const t = Math.floor(n / 10);
    const u = n % 10;
    if (u === 0) return FR_TENS[t];
    if (u === 1) return `${FR_TENS[t]}-et-un`;
    return `${FR_TENS[t]}-${FR_SMALL[u]}`;
  }
  if (n < 80) {
    if (dialect === "fr_be" || dialect === "fr_ch") {
      const u = n - 70;
      if (u === 0) return "septante";
      if (u === 1) return "septante-et-un";
      return `septante-${FR_SMALL[u]}`;
    }
    if (n === 70) return "soixante-dix";
    if (n === 71) return "soixante-et-onze";
    return `soixante-${FR_SMALL[n - 60]}`;
  }
  if (n < 90) {
    if (dialect === "fr_ch") {
      const u = n - 80;
      if (u === 0) return "huitante";
      if (u === 1) return "huitante-et-un";
      return `huitante-${FR_SMALL[u]}`;
    }
    if (n === 80) return "quatre-vingts";
    return `quatre-vingt-${FR_SMALL[n - 80]}`;
  }
  if (dialect === "fr_be" || dialect === "fr_ch") {
    const u = n - 90;
    if (u === 0) return "nonante";
    if (u === 1) return "nonante-et-un";
    return `nonante-${FR_SMALL[u]}`;
  }
  return `quatre-vingt-${FR_SMALL[n - 80]}`;
}

function frWordsDialect(n, dialect) {
  if (n === null || n < 0n) throw new Error("需要非负整数");
  if (n === 0n) return "zéro";
  if (n >= 10n ** 15n) throw new Error("n ≤ 10^15-1");
  const parts = [];
  const scales = [
    [10n ** 12n, "billion", "billions"],
    [10n ** 9n, "milliard", "milliards"],
    [10n ** 6n, "million", "millions"],
    [10n ** 3n, "mille", "mille"],
  ];
  let rest = n;
  for (const [unit, sg, pl] of scales) {
    const q = rest / unit;
    rest %= unit;
    if (q === 0n) continue;
    if (unit === 1000n) {
      const qs = q === 1n
        ? "mille"
        : `${frWordsDialect(q, dialect).replace(/cents$/, "cent").replace(/quatre-vingts$/, "quatre-vingt")} mille`;
      parts.push(qs);
    } else {
      parts.push(q === 1n ? sg : `${frWordsDialect(q, dialect)} ${pl}`);
    }
  }
  if (rest > 0n) {
    const r = Number(rest);
    if (r < 100) {
      parts.push(frUnder100Dialect(r, dialect));
    } else {
      const h = Math.floor(r / 100);
      const u = r % 100;
      const hStr = h === 1 ? "cent" : FR_SMALL[h] + (u === 0 ? " cents" : "-cent");
      parts.push(u === 0 ? hStr : `${hStr}-${frUnder100Dialect(u, dialect)}`);
    }
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function frParseDialect(s) {
  const norm = String(s).toLowerCase().replace(/[’']/g, "-").replace(/\s+/g, " ").trim();
  if (!norm) throw new Error("需要法语数字读法");
  const SMALLV = {};
  FR_SMALL.forEach((w, i) => { SMALLV[w] = i; });
  const TENSV = {
    vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60,
    septante: 70, huitante: 80, octante: 80, nonante: 90,
  };
  let total = 0n;
  let cur = 0n;
  let tens = 0;
  let prevQuatre = false;
  let saw = false;
  const flushTens = () => {
    cur += BigInt(tens);
    tens = 0;
  };
  const finishPart = () => {
    flushTens();
    saw = true;
  };
  for (const raw of norm.split(/[\s-]+/).filter(Boolean)) {
    const t = raw === "cents" ? "cent" : raw === "vingts" ? "vingt" : raw;
    if (t in SMALLV && SMALLV[t] < 20) {
      const v = SMALLV[t];
      if (tens >= 60 && v >= 10) {
        tens += v;
        continue;
      }
      finishPart();
      cur += BigInt(v);
      prevQuatre = t === "quatre";
      continue;
    }
    if (t === "vingt") {
      if (prevQuatre) {
        cur -= 4n;
        tens = 80;
        prevQuatre = false;
        continue;
      }
      tens = 20;
      prevQuatre = false;
      continue;
    }
    if (t in TENSV) {
      tens = TENSV[t];
      prevQuatre = false;
      continue;
    }
    if (t === "et") {
      prevQuatre = false;
      continue;
    }
    if (t === "cent") {
      if (cur > 0n && cur < 10n) {
        cur *= 100n;
        prevQuatre = false;
        continue;
      }
      finishPart();
      cur += 100n;
      prevQuatre = false;
      continue;
    }
    if (t === "mille") {
      finishPart();
      total += (cur === 0n ? 1n : cur) * 1000n;
      cur = 0n;
      prevQuatre = false;
      continue;
    }
    if (/^millions?$/.test(t)) {
      finishPart();
      total += (cur === 0n ? 1n : cur) * 10n ** 6n;
      cur = 0n;
      prevQuatre = false;
      continue;
    }
    if (/^milliards?$/.test(t)) {
      finishPart();
      total += (cur === 0n ? 1n : cur) * 10n ** 9n;
      cur = 0n;
      prevQuatre = false;
      continue;
    }
    if (/^billions?$/.test(t)) {
      finishPart();
      total += (cur === 0n ? 1n : cur) * 10n ** 12n;
      cur = 0n;
      prevQuatre = false;
      continue;
    }
    throw new Error(`无法识别的法语数字词「${raw}」`);
  }
  finishPart();
  if (!saw && total === 0n && cur === 0n) throw new Error("没有解析到任何数字词");
  return (total + cur).toString();
}

// ---------- 9. d4-list-dupes ----------
function listDupesVariant(t, mode) {
  const items = String(t).replace(/[\r\n]+/g, ",").split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
  if (!items.length) throw new Error("需要列表");
  const cnt = new Map();
  for (const x of items) cnt.set(x, (cnt.get(x) || 0) + 1);
  if (mode === "remove") {
    return [...cnt.keys()].join("\n");
  }
  const uniq = [...cnt.entries()].filter(([, n]) => n === 1).map(([x]) => x);
  return uniq.length ? uniq.join("\n") : "无唯一项";
}

// ---------- 10. d4-vowel-consonant ----------
function vowelConsonantVariant(t, yRole, action) {
  const letters = [...String(t)].filter((c) => /\p{L}/u.test(c));
  const isV = yRole === "consonant"
    ? (c) => /[aeiouàâäéèêëîïôöùûüœæ]/i.test(c)
    : (c) => /[aeiouyàâäéèêëîïôöùûüœæ]/i.test(c);
  if (action === "bin01") return letters.map((c) => (isV(c) ? "0" : "1")).join("");
  if (action === "bin10") return letters.map((c) => (isV(c) ? "1" : "0")).join("");
  const v = letters.filter(isV);
  const c = letters.filter((x) => !isV(x));
  return [
    `元音 (${v.length}): ${v.join("")}`,
    `辅音 (${c.length}): ${c.join("")}`,
    `元音占比: ${letters.length ? (v.length / letters.length * 100).toFixed(1) : 0}%`,
  ].join("\n");
}

// ---------- 11. d3-latin-date ----------
const LATIN_MONTHS = [
  { nom: "Ianuarius", acc: "Ianuarias", abl: "Ianuariis", nones: 5, ides: 13 },
  { nom: "Februarius", acc: "Februarias", abl: "Februariis", nones: 5, ides: 13 },
  { nom: "Martius", acc: "Martias", abl: "Martiis", nones: 7, ides: 15 },
  { nom: "Aprilis", acc: "Apriles", abl: "Aprilibus", nones: 5, ides: 13 },
  { nom: "Maius", acc: "Maias", abl: "Maiis", nones: 7, ides: 15 },
  { nom: "Iunius", acc: "Iunias", abl: "Iuniis", nones: 5, ides: 13 },
  { nom: "Iulius", acc: "Iulias", abl: "Iuliis", nones: 7, ides: 15 },
  { nom: "Augustus", acc: "Augustas", abl: "Augustis", nones: 5, ides: 13 },
  { nom: "September", acc: "Septembres", abl: "Septembribus", nones: 5, ides: 13 },
  { nom: "October", acc: "Octobres", abl: "Octobribus", nones: 5, ides: 13 },
  { nom: "November", acc: "Novembres", abl: "Novembribus", nones: 5, ides: 13 },
  { nom: "December", acc: "Decembres", abl: "Decembribus", nones: 5, ides: 13 },
];
const LATIN_ORD = {
  2: "Pridie", 3: "tertium", 4: "quartum", 5: "quintum", 6: "sextum", 7: "septimum",
  8: "octavum", 9: "nonum", 10: "decimum", 11: "undecimum", 12: "duodecimum",
  13: "tertium decimum", 14: "quartum decimum", 15: "quintum decimum",
  16: "sextum decimum", 17: "septimum decimum", 18: "duodevicesimum", 19: "undevicesimum",
};

function latinDateAuc(t) {
  const firstLine = String(t).trim().split(/\r?\n/)[0];
  const m = firstLine.trim().match(/^(\d{1,6})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!m) throw new Error(`日期「${firstLine}」格式应为 YYYY-MM-DD`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const h = Number(m[4] || 0);
  const mi = Number(m[5] || 0);
  const sec = Number(m[6] || 0);
  const dt = new Date(Date.UTC(y, mo - 1, d, h, mi, sec));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d || h > 23 || mi > 59 || sec > 59) {
    throw new Error(`非法日期 ${firstLine}`);
  }
  const monthIdx = dt.getUTCMonth();
  const day = dt.getUTCDate();
  const year = dt.getUTCFullYear();
  const lm = LATIN_MONTHS[monthIdx];
  const last = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  let phrase;
  if (day === 1) phrase = `Kalendis ${lm.abl}`;
  else if (day === lm.nones) phrase = `Nonis ${lm.abl}`;
  else if (day === lm.ides) phrase = `Idibus ${lm.abl}`;
  else {
    let refName;
    let refAcc;
    let refDay;
    if (day < lm.nones) {
      refName = "Nonas";
      refAcc = lm.acc;
      refDay = lm.nones;
    } else if (day < lm.ides) {
      refName = "Idus";
      refAcc = lm.acc;
      refDay = lm.ides;
    } else {
      const nextMonth = monthIdx === 11 ? 0 : monthIdx + 1;
      refName = "Kalendas";
      refAcc = LATIN_MONTHS[nextMonth].acc;
      refDay = last + 1;
    }
    const count = refDay - day + 1;
    phrase = count === 2 ? `Pridie ${refName} ${refAcc}` : `Ante diem ${LATIN_ORD[count] || `${count}um`} ${refName} ${refAcc}`;
  }
  const aucYear = year + 753;
  return `${dt.toISOString().slice(0, 10)} = ${phrase} ${aucYear} AUC\n（${lm.nom}，Ab Urbe Condita 建城纪年）`;
}

// ---------- 12. d4-boustrophedon ----------
function boustrophedonVariant(t, split, startDir) {
  const s = String(t);
  const parity = startDir === "rtl" ? 0 : 1;
  if (split === "words") {
    const parts = s.split(/(\s+)/);
    let wordIdx = 0;
    return parts.map((tok) => {
      if (!tok || /^\s+$/.test(tok)) return tok;
      const rev = wordIdx % 2 === parity;
      wordIdx++;
      return rev ? [...tok].reverse().join("") : tok;
    }).join("");
  }
  return s.replace(/\r\n?/g, "\n").split("\n").map((l, i) => (i % 2 === parity ? [...l].reverse().join("") : l)).join("\n");
}

// ---------- Patch Definitions ----------
export const VARIANT_PATCHES = {
  "dcode-extras-2026-10/game-lightsout": {
    params: [
      {
        key: "target",
        label: "目标状态",
        type: "select",
        control: "segmented",
        default: "off",
        options: [
          { value: "off", label: "全灭 (0)" },
          { value: "on", label: "全亮 (1)" },
        ],
      },
      {
        key: "pattern",
        label: "点击邻域",
        type: "select",
        control: "segmented",
        default: "plus",
        options: [
          { value: "plus", label: "十字 (+)" },
          { value: "square", label: "九宫 (3×3)" },
        ],
      },
    ],
    wrapRun: (origRun) => (t, p = {}) => {
      const target = paramVal(p, "target", "off");
      const pattern = paramVal(p, "pattern", "plus");
      if (target === "off" && pattern === "plus") return origRun(t, p);
      return runLightsOutVariant(t, target, pattern);
    },
  },
  "dcode-extras-2026-10/d4-spiral": {
    params: [
      {
        key: "direction",
        label: "旋向",
        type: "select",
        control: "segmented",
        default: "cw",
        options: [
          { value: "cw", label: "顺时针" },
          { value: "ccw", label: "逆时针" },
        ],
      },
      {
        key: "flow",
        label: "读写走向",
        type: "select",
        control: "segmented",
        default: "inward",
        options: [
          { value: "inward", label: "由外向内" },
          { value: "outward", label: "由内向外" },
        ],
      },
    ],
    wrapEncode: (origEncode) => (t, p = {}) => {
      const direction = paramVal(p, "direction", "cw");
      const flow = paramVal(p, "flow", "inward");
      if (direction === "cw" && flow === "inward") return origEncode(t, p);
      return spiralEncodeVariant(t, direction, flow);
    },
    wrapDecode: (origDecode) => (t, p = {}) => {
      const direction = paramVal(p, "direction", "cw");
      const flow = paramVal(p, "flow", "inward");
      if (direction === "cw" && flow === "inward") return origDecode(t, p);
      return spiralDecodeVariant(t, direction, flow);
    },
  },
  "dcode-extras-2026-10/num-domino": {
    params: [
      {
        key: "orientation",
        label: "牌面朝向",
        type: "select",
        control: "segmented",
        default: "horizontal",
        options: [
          { value: "horizontal", label: "横置 (🁡)" },
          { value: "vertical", label: "竖置 (🁣)" },
        ],
      },
      {
        key: "pairFormat",
        label: "解码输出格式",
        type: "select",
        control: "segmented",
        default: "short",
        options: [
          { value: "short", label: "紧凑 (00)" },
          { value: "dash", label: "连字符 (0-0)" },
          { value: "comma", label: "逗号 (0,0)" },
          { value: "slash", label: "斜杠 (0/0)" },
        ],
      },
    ],
    wrapEncode: (origEncode) => (t, p = {}) => {
      const orientation = paramVal(p, "orientation", "horizontal");
      const pairFormat = paramVal(p, "pairFormat", "short");
      if (orientation === "horizontal" && pairFormat === "short") return origEncode(t, p);
      return dominoEncodeVariant(t, orientation);
    },
    wrapDecode: (origDecode) => (t, p = {}) => {
      const orientation = paramVal(p, "orientation", "horizontal");
      const pairFormat = paramVal(p, "pairFormat", "short");
      if (orientation === "horizontal" && pairFormat === "short") return origDecode(t, p);
      return dominoDecodeVariant(t, orientation, pairFormat);
    },
  },
  "dcode-extras-2026-10/d4-scramble-alphabet": {
    params: [
      {
        key: "specialMode",
        label: "排列约束",
        type: "select",
        control: "segmented",
        default: "all",
        options: [
          { value: "all", label: "全字母洗牌" },
          { value: "no_fixed_point", label: "无不动点 (错排)" },
          { value: "shuffle_vowels", label: "仅洗元音" },
          { value: "shuffle_consonants", label: "仅洗辅音" },
        ],
      },
    ],
    wrapRun: (origRun) => (t, p = {}) => {
      const specialMode = paramVal(p, "specialMode", "all");
      if (specialMode === "all") return origRun(t, p);
      return scrambleAlphabetVariant(specialMode);
    },
  },
  "dcode-extras-2026-10/d4-typo-gen": {
    params: [
      {
        key: "keyboard",
        label: "键盘布局",
        type: "select",
        control: "segmented",
        default: "qwerty",
        options: [
          { value: "qwerty", label: "QWERTY" },
          { value: "azerty", label: "AZERTY" },
        ],
      },
      {
        key: "mode",
        label: "错字类型",
        type: "select",
        control: "segmented",
        default: "replaced",
        options: [
          { value: "replaced", label: "邻键替换" },
          { value: "missing", label: "漏字" },
          { value: "swapped", label: "邻位交换" },
          { value: "repeated", label: "重复按键" },
          { value: "all", label: "全部" },
        ],
      },
    ],
    wrapRun: (origRun) => (t, p = {}) => {
      const keyboard = paramVal(p, "keyboard", "qwerty");
      const mode = paramVal(p, "mode", "replaced");
      if (keyboard === "qwerty" && mode === "replaced") return origRun(t, p);
      return typoGenVariant(t, keyboard, mode);
    },
  },
  "dcode-extras-2026-10/d4-bit-positions": {
    params: [
      {
        key: "numbering",
        label: "位序编号",
        type: "select",
        control: "segmented",
        default: "lsb",
        options: [
          { value: "lsb", label: "LSB 起 (0/1)" },
          { value: "msb", label: "MSB 起 (0/1)" },
          { value: "all", label: "全部展示" },
        ],
      },
    ],
    wrapRun: (origRun) => (t, p = {}) => {
      const numbering = paramVal(p, "numbering", "lsb");
      if (numbering === "lsb") return origRun(t, p);
      return bitPositionsVariant(t, numbering);
    },
  },
  "dcode-extras-2026-10/d4-android-pattern": {
    params: [
      {
        key: "output",
        label: "输出模式",
        type: "select",
        control: "segmented",
        default: "validate",
        options: [
          { value: "validate", label: "路径校验" },
          { value: "byte_array", label: "0-基字节数组" },
          { value: "sha1_hash", label: "gesture.key SHA-1" },
        ],
      },
    ],
    wrapRun: (origRun) => (t, p = {}) => {
      const output = paramVal(p, "output", "validate");
      if (output === "validate") return origRun(t, p);
      return androidPatternVariant(t, output);
    },
  },
  "dcode-extras-2026-10/num-frenchwords": {
    params: [
      {
        key: "dialect",
        label: "法语地区变体",
        type: "select",
        control: "segmented",
        default: "fr_90",
        options: [
          { value: "fr_90", label: "标准 (1990)" },
          { value: "fr_be", label: "比利时 (septante)" },
          { value: "fr_ch", label: "瑞士 (huitante)" },
        ],
      },
    ],
    wrapEncode: (origEncode) => (t, p = {}) => {
      const dialect = paramVal(p, "dialect", "fr_90");
      if (dialect === "fr_90") return origEncode(t, p);
      let n = null;
      try {
        n = BigInt(String(t).trim());
      } catch {
        n = null;
      }
      return frWordsDialect(n, dialect);
    },
    wrapDecode: (origDecode) => (t, p = {}) => {
      const dialect = paramVal(p, "dialect", "fr_90");
      if (dialect === "fr_90") return origDecode(t, p);
      return frParseDialect(t);
    },
  },
  "dcode-extras-2026-10/d4-list-dupes": {
    params: [
      {
        key: "mode",
        label: "处理模式",
        type: "select",
        control: "segmented",
        default: "find_count",
        options: [
          { value: "find_count", label: "统计重复" },
          { value: "remove", label: "去重保留" },
          { value: "exclude", label: "仅保留唯一项" },
        ],
      },
    ],
    wrapRun: (origRun) => (t, p = {}) => {
      const mode = paramVal(p, "mode", "find_count");
      if (mode === "find_count") return origRun(t, p);
      return listDupesVariant(t, mode);
    },
  },
  "dcode-extras-2026-10/d4-vowel-consonant": {
    params: [
      {
        key: "yRole",
        label: "字母 Y 归类",
        type: "select",
        control: "segmented",
        default: "vowel",
        options: [
          { value: "vowel", label: "元音 (V)" },
          { value: "consonant", label: "辅音 (C)" },
        ],
      },
      {
        key: "action",
        label: "输出模式",
        type: "select",
        control: "segmented",
        default: "summary",
        options: [
          { value: "summary", label: "统计与拆分" },
          { value: "bin01", label: "二进制 (元=0/辅=1)" },
          { value: "bin10", label: "二进制 (元=1/辅=0)" },
        ],
      },
    ],
    wrapRun: (origRun) => (t, p = {}) => {
      const yRole = paramVal(p, "yRole", "vowel");
      const action = paramVal(p, "action", "summary");
      if (yRole === "vowel" && action === "summary") return origRun(t, p);
      return vowelConsonantVariant(t, yRole, action);
    },
  },
  "dcode-extras-2026-10/d3-latin-date": {
    params: [
      {
        key: "epoch",
        label: "纪年方式",
        type: "select",
        control: "segmented",
        default: "ad",
        options: [
          { value: "ad", label: "公元 (AD)" },
          { value: "auc", label: "罗马建城 (AUC)" },
        ],
      },
    ],
    wrapRun: (origRun) => (t, p = {}) => {
      const epoch = paramVal(p, "epoch", "ad");
      if (epoch === "ad") return origRun(t, p);
      return latinDateAuc(t);
    },
  },
  "dcode-extras-2026-10/d4-boustrophedon": {
    params: [
      {
        key: "split",
        label: "交替粒度",
        type: "select",
        control: "segmented",
        default: "lines",
        options: [
          { value: "lines", label: "逐行交替" },
          { value: "words", label: "逐词交替" },
        ],
      },
      {
        key: "startDir",
        label: "首段方向",
        type: "select",
        control: "segmented",
        default: "ltr",
        options: [
          { value: "ltr", label: "首段正写 (LTR)" },
          { value: "rtl", label: "首段反写 (RTL)" },
        ],
      },
    ],
    wrapEncode: (origEncode) => (t, p = {}) => {
      const split = paramVal(p, "split", "lines");
      const startDir = paramVal(p, "startDir", "ltr");
      if (split === "lines" && startDir === "ltr") return origEncode(t, p);
      return boustrophedonVariant(t, split, startDir);
    },
    wrapDecode: (origDecode) => (t, p = {}) => {
      const split = paramVal(p, "split", "lines");
      const startDir = paramVal(p, "startDir", "ltr");
      if (split === "lines" && startDir === "ltr") return origDecode(t, p);
      return boustrophedonVariant(t, split, startDir);
    },
  },
};

// Declarative segmented-control upgrades for existing verified 2..6 option
// variant/mode/direction/language/scheme/order select parameters across addon ops.
// Preserves original option values, defaults, labels, and execution handlers 100%.
export const ADDON_SEGMENTED_UPGRADES = Object.freeze({
  "dcode-extras-2026-10/cipher-quagmire": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d1-alpha-sum": Object.freeze(["first"]),
  "dcode-extras-2026-10/d1-ascii-controls": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d1-cadran": Object.freeze(["disk"]),
  "dcode-extras-2026-10/d1-code-claw": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d1-cv-rank": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d1-prime-mult": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d1-rank-anchor": Object.freeze(["scheme"]),
  "dcode-extras-2026-10/d1-wolseley": Object.freeze(["remove"]),
  "dcode-extras-2026-10/d2-angle": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-atomic": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-baseconv": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-biology": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-constants": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-coords": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-dft": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-eigen": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-equation": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-fraction-periodic": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-graph": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-holecalc": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-integral": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-interpolation": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-listcalc": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-modular": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-plot": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-probability": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-radioactivity": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-random": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-root": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-schedule": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-series": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-special": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-triangle": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d2-zeckendorf": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d3-ami": Object.freeze(["dir"]),
  "dcode-extras-2026-10/d3-calcspell": Object.freeze(["table", "dir"]),
  "dcode-extras-2026-10/d3-chartype": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d3-chess": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d3-constants": Object.freeze(["constant"]),
  "dcode-extras-2026-10/d3-countdown": Object.freeze(["frac"]),
  "dcode-extras-2026-10/d3-date": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d3-fakeid": Object.freeze(["mode", "lang"]),
  "dcode-extras-2026-10/d3-holecalc": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d3-homoglyph": Object.freeze(["dir"]),
  "dcode-extras-2026-10/d3-missingletters": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d3-palindrome-gen": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d3-readability": Object.freeze(["lang"]),
  "dcode-extras-2026-10/d3-strings": Object.freeze(["enc"]),
  "dcode-extras-2026-10/d3-timedilation": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d3-wordextend": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d3-wordregex": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-acronym": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-barcode1d": Object.freeze(["sym"]),
  "dcode-extras-2026-10/d4-bitcalc": Object.freeze(["op"]),
  "dcode-extras-2026-10/d4-boolean": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-combo-filter": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-comma-sep": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-count-substr": Object.freeze(["overlap"]),
  "dcode-extras-2026-10/d4-letter-extract": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-mirror-text": Object.freeze(["glyphs"]),
  "dcode-extras-2026-10/d4-palindrome-gen": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-reverse-text": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-round": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-route-path": Object.freeze(["path"]),
  "dcode-extras-2026-10/d4-sort-letters": Object.freeze(["order", "uniq", "case"]),
  "dcode-extras-2026-10/d4-sort-list": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-strip-spaces": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-text-split": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-uci": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-uuid": Object.freeze(["mode"]),
  "dcode-extras-2026-10/d4-zalgo": Object.freeze(["level"]),
  "dcode-extras-2026-10/e1-cesar-progressif": Object.freeze(["mode"]),
  "dcode-extras-2026-10/e1-geo-calc": Object.freeze(["mode"]),
  "dcode-extras-2026-10/e2-cmatconj": Object.freeze(["mode"]),
  "dcode-extras-2026-10/e2-graphalgo": Object.freeze(["mode"]),
  "dcode-extras-2026-10/e2-negafib": Object.freeze(["mode"]),
  "dcode-extras-2026-10/e2-quaternion": Object.freeze(["mode"]),
  "dcode-extras-2026-10/e2-shapes": Object.freeze(["dim"]),
  "dcode-extras-2026-10/e3-crossword": Object.freeze(["reuse"]),
  "dcode-extras-2026-10/e3-fillapix": Object.freeze(["center"]),
  "dcode-extras-2026-10/e3-minesweeper": Object.freeze(["mode"]),
  "dcode-extras-2026-10/e4-crypt": Object.freeze(["algo"]),
  "dcode-extras-2026-10/game-bullscows": Object.freeze(["uniq"]),
  "dcode-extras-2026-10/game-latin": Object.freeze(["mode"]),
  "dcode-extras-2026-10/game-lexicon": Object.freeze(["mode"]),
  "dcode-extras-2026-10/lex-anagram": Object.freeze(["lang"]),
  "dcode-extras-2026-10/lex-isogram": Object.freeze(["lang"]),
  "dcode-extras-2026-10/lex-ladder": Object.freeze(["lang"]),
  "dcode-extras-2026-10/lex-longest": Object.freeze(["lang"]),
  "dcode-extras-2026-10/lex-pendu": Object.freeze(["lang"]),
  "dcode-extras-2026-10/lex-scrabble": Object.freeze(["lang"]),
  "dcode-extras-2026-10/lex-search": Object.freeze(["mode", "lang"]),
  "dcode-extras-2026-10/lex-wordle": Object.freeze(["lang"]),
  "dcode-extras-2026-10/math-matrix": Object.freeze(["mode"]),
  "dcode-extras-2026-10/math-negabase": Object.freeze(["dir"]),
  "dcode-extras-2026-10/math-wordvalue": Object.freeze(["mode"]),
  "dcode-extras-2026-10/txt-acrostic": Object.freeze(["mode"]),
  "dcode-extras-2026-10/txt-blocks": Object.freeze(["dir"]),
  "dcode-extras-2026-10/txt-case": Object.freeze(["mode"]),
  "dcode-extras-2026-10/txt-despace": Object.freeze(["mode"]),
  "dcode-extras-2026-10/txt-duplicates": Object.freeze(["uniq"]),
  "dcode-extras-2026-10/txt-extract": Object.freeze(["mode"]),
  "dcode-extras-2026-10/txt-javanais": Object.freeze(["dir"]),
  "dcode-extras-2026-10/txt-joindelim": Object.freeze(["dir"]),
  "dcode-extras-2026-10/txt-mixletters": Object.freeze(["mode"]),
  "dcode-extras-2026-10/txt-piglatin": Object.freeze(["dir"]),
  "dcode-extras-2026-10/txt-setops": Object.freeze(["mode"]),
  "dcode-extras-2026-10/txt-sortchars": Object.freeze(["ci"]),
  "dcode-extras-2026-10/txt-sortlist": Object.freeze(["mode", "desc", "dedup"]),
  "dcode-extras-2026-10/txt-typoglycemia": Object.freeze(["mode"]),
  "dcode-extras-2026-10/txt-typos": Object.freeze(["layout"]),
  "dcode-extras-2026-10/txt-vowelcons": Object.freeze(["mode"]),
  "dcode-extras-2026-10/txt-wordpyramid": Object.freeze(["mode"]),
  "dcode-extras-2026-10/txt-wordwrap": Object.freeze(["hard"]),
  "dcode-extras-2026-10/txt-zeropad": Object.freeze(["dir"]),
});

function applySegmentedUpgrades(op) {
  if (!op || !op.id || !Array.isArray(op.params) || !op.params.length) return op;
  const keys = Object.prototype.hasOwnProperty.call(ADDON_SEGMENTED_UPGRADES, op.id)
    ? ADDON_SEGMENTED_UPGRADES[op.id]
    : null;
  if (!keys || !keys.length) return op;
  const keySet = new Set(keys);
  let changed = false;
  const nextParams = op.params.map((d) => {
    if (!d || !keySet.has(d.key)) return d;
    if (d.type !== "select" || !Array.isArray(d.options)) return d;
    if (d.options.length < 2 || d.options.length > 6 || d.control === "segmented") return d;
    changed = true;
    const desc = Object.getOwnPropertyDescriptors(d);
    desc.control = { value: "segmented", writable: true, enumerable: true, configurable: true };
    return Object.defineProperties({}, desc);
  });
  return changed ? { ...op, params: nextParams } : op;
}

export function applyVariantPatch(op) {
  if (!op || !op.id) return op;
  let current = op;
  const patch = VARIANT_PATCHES[op.id];
  if (patch) {
    const patchKeys = new Set(patch.params.map((d) => d.key));
    const mergedParams = [
      ...(Array.isArray(current.params) ? current.params.filter((d) => !patchKeys.has(d.key)) : []),
      ...patch.params.map((d) => ({ ...d, options: d.options ? d.options.map((o) => ({ ...o })) : undefined })),
    ];
    const next = { ...current, params: mergedParams };
    if (patch.wrapRun && typeof current.run === "function") {
      next.run = patch.wrapRun(current.run);
    }
    if (patch.wrapEncode && typeof current.encode === "function") {
      next.encode = patch.wrapEncode(current.encode);
    }
    if (patch.wrapDecode && typeof current.decode === "function") {
      next.decode = patch.wrapDecode(current.decode);
    }
    current = next;
  }
  return applySegmentedUpgrades(current);
}

export const VARIANT_PATCHED_IDS = Object.keys(VARIANT_PATCHES);
export const ADDON_SEGMENTED_UPGRADE_IDS = Object.keys(ADDON_SEGMENTED_UPGRADES);
