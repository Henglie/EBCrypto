/* Local pixelated-text candidate matching, following LovelyPic v0.0.9
 * solver.rs / glyph.rs (MIT, Tokeii0). Rasterization is supplied by the caller;
 * this kernel has no DOM, font, network or storage dependencies.
 * Scores rank supplied glyphs; they are not proof of the original text.
 */
const lum = (r, g, b) => .299 * r + .587 * g + .114 * b;
function integer(n, lo, hi, name) {
  if (!Number.isInteger(n) || n < lo || n > hi) throw new RangeError(name);
  return n;
}
export function mosaicAlphabet(mode, custom = '') {
  const digits = '0123456789', abc = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let cn = '';
  if (['zh', 'zh_en', 'mixed', 'all', 'filename'].includes(mode)) {
    const decoder = new TextDecoder('gb18030', { fatal: true });
    for (let a = 0xb0; a <= 0xf7; a++) for (let b = 0xa1; b <= (a === 0xd7 ? 0xf9 : 0xfe); b++) {
      const ch = decoder.decode(Uint8Array.of(a, b));
      if (/^[\u4e00-\u9fff]$/.test(ch)) cn += ch;
    }
  }
  const sets = { num: digits, english: abc, latin: digits + abc, id: digits + abc + '._-@+/',
    zh: cn, zh_en: cn + abc, mixed: cn + digits, all: cn + digits + abc + '，。！？、：；（）【】《》._-@+/',
    filename: cn + digits + abc + ' ._-()[]{}+@#&~%!,;=', custom };
  if (!(mode in sets)) throw new RangeError('Unknown character set');
  const chars = [...new Set([...sets[mode]].filter(ch => !/[\p{Cc}\p{Cf}]/u.test(ch)))];
  if (!chars.length || chars.length > 8192) throw new RangeError('1–8192 candidate characters required');
  return chars;
}

export function prepareMosaicMatch(image, options) {
  const { width, height, data } = image;
  integer(width, 4, 10000, 'Image width'); integer(height, 4, 10000, 'Image height');
  if (width * height > 18000000 || data.length !== width * height * 4) throw new RangeError('Image budget');
  const { rows, block = 4, ox = 0, oy = 0, mode = 'average', foreground = '#000000', background = '#ffffff' } = options;
  integer(block, 1, 64, 'Block size'); integer(ox, 0, block - 1, 'Grid X'); integer(oy, 0, block - 1, 'Grid Y');
  if (!['average', 'center', 'corner'].includes(mode)) throw new RangeError('Sampling mode');
  const tone = hex => {
    if (!/^#[\da-f]{6}$/i.test(hex)) throw new TypeError('RGB colour');
    return lum(...hex.slice(1).match(/../g).map(v => parseInt(v, 16)));
  };
  const fg = tone(foreground), bg = tone(background), contrast = fg - bg;
  if (Math.abs(contrast) < 18) throw new RangeError('Foreground and background are too similar');
  if (!Array.isArray(rows) || !rows.length || rows.length > 16) throw new RangeError('1–16 rows required');
  const slots = []; let count = 0, samples = 0;
  for (const [line, row] of rows.entries()) {
    integer(row.count, 1, 64, 'Characters per row'); count += row.count;
    if (count > 512 || ![row.x, row.y, row.width, row.height, row.size].every(Number.isFinite) ||
      row.x < 0 || row.y < 0 || row.width < 1 || row.height < 1 || row.x + row.width > width + .01 || row.y + row.height > height + .01 || row.size < 5 || row.size > 220) throw new RangeError('Row bounds / font size');
    const pitch = row.width / row.count;
    for (let k = 0; k < row.count; k++) {
      const cx = row.x + pitch * (k + .5), cy = row.y + row.height * .5;
      const ex = Math.min(row.size * .52, pitch * .4999), ey = Math.min(row.size * .54, row.height * .5);
      const points = [];
      const start = (n, offset) => { const v = Math.ceil(n); return v + ((offset + Math.floor(block / 2) - v) % block + block) % block; };
      for (let y = start(cy - ey, oy); y <= cy + ey; y += block) for (let x = start(cx - ex, ox); x <= cx + ex; x += block) {
        if (x < 0 || x >= width || y < 0 || y >= height) continue;
        const i = (y * width + x) * 4, alpha = data[i + 3] / 255;
        const value = (lum(data[i], data[i + 1], data[i + 2]) * alpha + 255 * (1 - alpha) - bg) / contrast;
        const shift = mode === 'corner' ? -Math.floor(block / 2) : mode === 'average' ? -Math.floor(block / 2) + (block - 1) / 2 : 0;
        points.push({ x: x + shift - cx, y: y + shift - cy, value: Math.max(-.05, Math.min(1.05, value)) });
      }
      samples += points.length;
      if (samples > 131072) throw new RangeError('Sampling budget exceeded; increase block size or reduce rows');
      slots.push({ line, index: k, size: row.size, points, top: [], blank: !points.some(p => Math.abs(p.value) >= .06) });
    }
  }
  return { slots, block, mode, tested: 0, allowSpace: options.allowSpace === true };
}

/** Infer the repeated flat-block grid from differences across pixel boundaries.
 * Only a bounded sample is read; return a suggestion, not a certainty. */
export function suggestMosaicGrid(image, row) {
  const { width, height, data } = image;
  const left = Math.max(0, Math.floor(row.x)), top = Math.max(0, Math.floor(row.y));
  const right = Math.min(width, Math.ceil(row.x + row.width)), bottom = Math.min(height, Math.ceil(row.y + row.height));
  const dx = new Float64Array(width), dy = new Float64Array(height);
  const strideX = Math.max(1, Math.ceil((right - left) / 500)), strideY = Math.max(1, Math.ceil((bottom - top) / 250));
  const diff = (a, b) => Math.abs(data[a] - data[b]) + Math.abs(data[a + 1] - data[b + 1]) + Math.abs(data[a + 2] - data[b + 2]);
  for (let y = top + 1; y < bottom; y += strideY) for (let x = left + 1; x < right; x += strideX) {
    const p = (y * width + x) * 4;
    dx[x] += diff(p, p - 4); dy[y] += diff(p, p - width * 4);
  }
  let best = { block: 1, ox: 0, oy: 0, confidence: 0 };
  for (let block = 2; block <= Math.min(32, (right - left) / 3, (bottom - top) / 2); block++) {
    const phase = (values, lo, hi) => {
      const sums = new Float64Array(block); let total = 0;
      for (let i = lo + 1; i < hi; i++) { sums[i % block] += values[i]; total += values[i]; }
      let offset = 0; for (let i = 1; i < block; i++) if (sums[i] > sums[offset]) offset = i;
      return { offset, ratio: total ? sums[offset] / total : 0 };
    };
    const x = phase(dx, left, right), y = phase(dy, top, bottom);
    const confidence = Math.min(x.ratio, y.ratio) - 1 / block;
    if (confidence > best.confidence) best = { block, ox: x.offset, oy: y.offset, confidence };
  }
  return best;
}

// 132×132 alpha glyph at 96px em, centered at x=66, baseline y=100.56.
export function mosaicRaster(alpha) {
  if (alpha.length !== 132 * 132) throw new RangeError('Glyph raster size');
  const sat = new Float64Array(133 * 133);
  for (let y = 0; y < 132; y++) {
    let sum = 0;
    for (let x = 0; x < 132; x++) { sum += alpha[y * 132 + x]; sat[(y + 1) * 133 + x + 1] = sat[y * 133 + x + 1] + sum; }
  }
  return sat;
}
function at(sat, x, y) {
  x = Math.max(0, Math.min(131.9999, x)); y = Math.max(0, Math.min(131.9999, y));
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, p = j * 133 + i;
  return (sat[p] + a * (sat[p + 1] - sat[p])) * (1 - b) + (sat[p + 133] + a * (sat[p + 134] - sat[p + 133])) * b;
}
function coverage(sat, x, y, size, width) {
  const scale = 96 / size, w = width * scale;
  const l = 66 + x * scale - w / 2, t = 66 + y * scale - w / 2;
  return Math.max(0, Math.min(1, (at(sat, l, t) - at(sat, l, t + w) + at(sat, l + w, t + w) - at(sat, l + w, t)) / (255 * w * w)));
}
export function scoreMosaicGlyph(match, sat, ch, font) {
  match.tested++;
  for (const slot of match.slots) {
    if (slot.blank || !slot.points.length) continue;
    let best = Infinity;
    let size = slot.size;
    for (const factor of match.sizeSearch ? [.9, .95, 1, 1.05, 1.1] : [1]) for (const [dx, dy] of [[0, 0], [-.35, 0], [.35, 0], [0, -.35], [0, .35]]) {
      let sum = 0;
      for (const p of slot.points) {
        const d = coverage(sat, p.x - dx, p.y - dy, slot.size * factor, match.mode === 'average' ? match.block : 1) - p.value;
        sum += d * d;
      }
      const error = Math.sqrt(sum / slot.points.length);
      if (error < best) { best = error; size = slot.size * factor; }
    }
    const old = slot.top.find(v => v.ch === ch);
    if (old && old.error <= best) continue;
    if (old) slot.top.splice(slot.top.indexOf(old), 1);
    slot.top.push({ ch, font, size, error: best }); slot.top.sort((a, b) => a.error - b.error); slot.top.length = Math.min(5, slot.top.length);
  }
}
export function mosaicMatchReport(match) {
  const lines = [];
  for (const slot of match.slots) {
    if (!lines[slot.line]) lines[slot.line] = { text: '', cells: [] };
    const best = slot.top[0], next = slot.top[1];
    const weak = Boolean(slot.blank || !best || best.error > .18 || (next && next.error - best.error < .015));
    lines[slot.line].text += slot.blank ? (match.allowSpace ? ' ' : '?') : !best ? '?' : best.ch;
    lines[slot.line].cells.push({ index: slot.index, blank: slot.blank, weak, samples: slot.points.length, candidates: slot.top.map(v => ({ ...v })) });
  }
  return { version: 1, method: 'local-glyph-matching', tested: match.tested, block: match.block, sampling: match.mode, lines };
}
