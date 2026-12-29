// Bounded, read-only image evidence. Offsets always refer to the original file.
// Format references: ITU-T T.81 Annex B, WebP RIFF container, GIF89a, MS BMP,
// TIFF 6.0, PNG Third Edition. Workflow reference: LovelyPic (MIT, Tokeii0).
export const MAX_EVIDENCE_BYTES = 16 * 1024 * 1024;
export const MAX_EVIDENCE_PIXELS = 4 * 1024 * 1024;
export const LOVELY_PIC_URL = "https://github.com/Tokeii0/LovelyPic";
const MAX_RECORDS = 256;
const tag = (b, p, n = 4) => String.fromCharCode(...b.subarray(p, p + n));

export function imageEvidenceFormat(b) {
  if (b.length >= 8 && b[0] === 137 && tag(b, 1, 7) === "PNG\r\n\x1a\n") return "png";
  if (b[0] === 255 && b[1] === 216) return "jpeg";
  if (tag(b, 0, 6) === "GIF89a" || tag(b, 0, 6) === "GIF87a") return "gif";
  if (tag(b, 0, 2) === "BM") return "bmp";
  if (tag(b, 0) === "RIFF" && tag(b, 8) === "WEBP") return "webp";
  if (tag(b, 0) === "II*\0" || tag(b, 0) === "MM\0*") return "tiff";
  return null;
}

export function inspectImageEvidence(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError("Expected image bytes");
  if (bytes.length > MAX_EVIDENCE_BYTES) throw new RangeError("16 MiB evidence limit");
  const b = bytes, n = b.length, format = imageEvidenceFormat(b);
  if (!format) throw new Error("Unsupported image signature");
  const v = new DataView(b.buffer, b.byteOffset, n);
  const result = { format, byteLength: n, dimensions: null, records: [], warnings: [] };
  const warn = (code) => { if (!result.warnings.includes(code)) result.warnings.push(code); };
  const add = (kind, offset, length) => {
    if (!length) return;
    if (offset < 0 || length < 0 || offset + length > n) { warn("invalid-range"); return; }
    if (result.records.length >= MAX_RECORDS) { warn("record-limit"); return; }
    result.records.push({ kind, offset, length });
  };
  const size = (width, height) => {
    if (width > 0 && height > 0) result.dimensions = { width, height };
  };
  const tail = (p) => add("trailing", p, n - p);
  const u24 = (p) => b[p] | (b[p + 1] << 8) | (b[p + 2] << 16);
  if (format === "jpeg") {
    let p = 2, inScan = false, ended = false;
    while (p < n) {
      if (inScan) {
        p = b.indexOf(255, p);
        if (p < 0) break;
      } else if (b[p] !== 255) { warn("invalid-marker"); break; }
      while (b[p] === 255) p++;
      if (p >= n) break;
      const marker = b[p++];
      if (inScan && (marker === 0 || (marker >= 0xd0 && marker <= 0xd7))) continue;
      inScan = false;
      if (marker === 0xd9) { ended = true; tail(p); break; }
      if (marker === 1) continue;
      if (!marker || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || p + 2 > n) { warn("invalid-marker"); break; }
      const length = v.getUint16(p), data = p + 2;
      if (length < 2 || p + length > n) { warn("invalid-length"); break; }
      if (marker >= 0xe0 && marker <= 0xef) {
        const kind = marker === 0xe1 && tag(b, data, Math.min(length - 2, 6)) === "Exif\0\0" ? "EXIF"
          : marker === 0xeb && length >= 10 && tag(b, data, 2) === "JP" ? "JUMBF-segment"
            : `APP${marker - 0xe0}`;
        add(kind, data, length - 2);
      } else if (marker === 0xfe) add("COM", data, length - 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) && length >= 8) {
        if (!result.dimensions) size(v.getUint16(data + 3), v.getUint16(data + 1));
      }
      p += length;
      inScan = marker === 0xda;
    }
    if (!ended) warn("missing-end");
  } else if (format === "png") {
    let p = 8, ended = false;
    const keys = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "caBX"]);
    while (p + 12 <= n) {
      const length = v.getUint32(p), kind = tag(b, p + 4), data = p + 8;
      if (data + length + 4 > n) { warn("invalid-length"); break; }
      if (p === 8 && kind === "IHDR" && length === 13) size(v.getUint32(data), v.getUint32(data + 4));
      if (keys.has(kind)) add(kind, data, length);
      p = data + length + 4;
      if (kind === "IEND") {
        if (length !== 0) warn("invalid-length");
        else { ended = true; tail(p); }
        break;
      }
    }
    if (!ended) warn("missing-end");
  } else if (format === "webp") {
    const end = v.getUint32(4, true) + 8;
    if (end > n || end < 12) { warn("invalid-length"); return result; }
    let p = 12, valid = true;
    while (p + 8 <= end) {
      const kind = tag(b, p), length = v.getUint32(p + 4, true), data = p + 8;
      const next = data + length + (length & 1);
      if (next > end) { warn("invalid-length"); valid = false; break; }
      if (kind === "VP8X" && p === 12 && length === 10) size(u24(data + 4) + 1, u24(data + 7) + 1);
      if (!result.dimensions && kind === "VP8L" && length >= 5 && b[data] === 0x2f) {
        const packed = v.getUint32(data + 1, true);
        size((packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1);
      } else if (!result.dimensions && kind === "VP8 " && length >= 10 && b[data + 3] === 0x9d && b[data + 4] === 1 && b[data + 5] === 0x2a) {
        size(v.getUint16(data + 6, true) & 0x3fff, v.getUint16(data + 8, true) & 0x3fff);
      }
      if (!["VP8 ", "VP8L", "VP8X", "ALPH", "ANIM", "ANMF"].includes(kind)) add(kind, data, length);
      if ((length & 1) && b[data + length]) add("nonzero-padding", data + length, 1);
      p = next;
    }
    if (!valid || p !== end) warn("invalid-length");
    else tail(end);
  } else if (format === "gif") {
    if (n < 13) { warn("invalid-length"); return result; }
    size(v.getUint16(6, true), v.getUint16(8, true));
    const paletteSize = (value) => (value & 128) ? 3 * (2 << (value & 7)) : 0;
    const skip = (start) => {
      let p = start;
      while (p < n) {
        const count = b[p++];
        if (!count) return p;
        p += count;
      }
      return -1;
    };
    let p = 13 + paletteSize(b[10]), ended = false;
    while (p < n) {
      const kind = b[p++];
      if (kind === 0x3b) { ended = true; tail(p); break; }
      if (kind === 0x21 && p < n) {
        const label = b[p++], start = p;
        p = skip(p);
        if (p < 0) { warn("invalid-length"); break; }
        if (label === 0xfe || label === 0xff || label === 1) {
          add(label === 0xfe ? "comment-subblocks" : label === 0xff ? "application-subblocks" : "text-subblocks", start, p - start);
        }
      } else if (kind === 0x2c && p + 9 < n) {
        const w = v.getUint16(p + 4, true), h = v.getUint16(p + 6, true);
        if (w * h > MAX_EVIDENCE_PIXELS) warn("pixel-limit");
        p = skip(p + 10 + paletteSize(b[p + 8]));
        if (p < 0) { warn("invalid-length"); break; }
      } else { warn("invalid-marker"); break; }
    }
    if (!ended) warn("missing-end");
  } else if (format === "bmp") {
    if (n < 26) { warn("invalid-length"); return result; }
    const pixels = v.getUint32(10, true), header = v.getUint32(14, true);
    const endHeader = 14 + header;
    if ((header !== 12 && header < 40) || endHeader > pixels || pixels > n) { warn("invalid-length"); return result; }
    const width = header === 12 ? v.getUint16(18, true) : v.getInt32(18, true);
    const height = header === 12 ? v.getUint16(20, true) : Math.abs(v.getInt32(22, true));
    const bits = v.getUint16(header === 12 ? 24 : 28, true);
    const compression = header === 12 ? 0 : v.getUint32(30, true);
    size(width, height);
    add("pre-pixel-area", endHeader, pixels - endHeader); // Can contain a legitimate palette/profile.
    if (!compression && [1, 4, 8, 16, 24, 32].includes(bits) && width > 0 && height > 0) {
      const row = Math.ceil(width * bits / 8), stride = Math.ceil(row / 4) * 4;
      if (height > (n - pixels) / stride) warn("invalid-length");
      else {
        if (stride > row) {
          for (let y = 0; y < Math.min(height, MAX_RECORDS); y++) add("row-padding", pixels + y * stride + row, stride - row);
          if (height > MAX_RECORDS) warn("record-limit");
        }
        // V4/V5 color profile data can follow pixels. Do not label it as an appended payload.
        if (header < 108) tail(pixels + height * stride);
        else add("post-pixel-area", pixels + height * stride, n - pixels - height * stride);
      }
    } else warn("unsupported-bmp-layout");
  } else {
    if (n < 8) { warn("invalid-length"); return result; }
    const le = b[0] === 0x49, ifd = v.getUint32(4, le);
    if (ifd < 8 || ifd + 2 > n) { warn("invalid-length"); return result; }
    const count = v.getUint16(ifd, le), end = ifd + 2 + count * 12;
    if (end + 4 > n) { warn("invalid-length"); return result; }
    if (v.getUint32(end, le)) warn("first-directory-only");
    let w = 0, h = 0;
    const sizes = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4];
    for (let i = 0, p = ifd + 2; i < count; i++, p += 12) {
      const id = v.getUint16(p, le), type = v.getUint16(p + 2, le), entries = v.getUint32(p + 4, le);
      if (!sizes[type]) continue;
      const length = sizes[type] * entries, offset = length <= 4 ? p + 8 : v.getUint32(p + 8, le);
      if (offset < 8 || offset + length > n) { warn("invalid-range"); continue; }
      if (entries === 1 && (type === 3 || type === 4)) {
        const value = type === 3 ? v.getUint16(offset, le) : v.getUint32(offset, le);
        if (id === 256) w = value;
        if (id === 257) h = value;
      }
      if (type === 2 || id >= 32768) add(`TIFF-${id}`, offset, length);
    }
    size(w, h);
  }
  return result;
}

export function assertEvidencePixels(width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > MAX_EVIDENCE_PIXELS) {
    throw new RangeError("4 Mi-pixel evidence limit or missing dimensions");
  }
}

// Compare white-composited luma on a common 32×32 sample grid. SSIM here is global,
// not the mean of a sliding SSIM window. No automatic geometric alignment.
export function compareImageEvidence(a, b) {
  const side = 32;
  function sample({ data, width, height }) {
    assertEvidencePixels(width, height);
    if (data.length !== width * height * 4) throw new RangeError("Invalid RGBA length");
    return Float64Array.from({ length: side * side }, (_, i) => {
      const p = 4 * (Math.floor(((i >> 5) + 0.5) * height / side) * width + Math.floor(((i & 31) + 0.5) * width / side));
      const alpha = data[p + 3] / 255;
      return alpha * (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) + 255 * (1 - alpha);
    });
  }
  function hash(sampled) {
    let mask = 0n;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const p = y * 4 * side + x * 4;
      mask = (mask << 1n) | BigInt(sampled[p] > sampled[p + 3]);
    }
    return mask;
  }
  const x = sample(a), y = sample(b), n = x.length;
  const mx = x.reduce((sum, v) => sum + v, 0) / n;
  const my = y.reduce((sum, v) => sum + v, 0) / n;
  let sx = 0, sy = 0, sxy = 0, mse = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - mx, dy = y[i] - my;
    sx += dx * dx; sy += dy * dy; sxy += dx * dy; mse += (x[i] - y[i]) ** 2;
  }
  const c1 = 2.55 ** 2, c2 = 7.65 ** 2, k = n - 1;
  const globalSsim = ((2 * mx * my + c1) * (2 * sxy / k + c2)) / ((mx * mx + my * my + c1) * ((sx + sy) / k + c2));
  const hx = hash(x), hy = hash(y);
  let distance = 0;
  for (let xor = hx ^ hy; xor; xor &= xor - 1n) distance++;
  return { sampleSide: side, identicalSamples: mse === 0, globalSsim, psnrDb: mse === 0 ? null : 10 * Math.log10(255 ** 2 / (mse / n)),
    horizontalHashA: hx.toString(16).padStart(16, "0"), horizontalHashB: hy.toString(16).padStart(16, "0"), horizontalDistance: distance };
}
