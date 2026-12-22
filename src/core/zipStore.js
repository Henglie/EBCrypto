/*
 * zipStore.js — 最小 ZIP 打包（STORE 直存，无压缩）。
 *
 * 用途：把多个候选产物打成一个 ZIP 供用户逐个验证（图像宽高候选批量导出）。
 * 图像本身已压缩（PNG/JPEG/GIF），二次 deflate 无收益，故只用 STORE。
 *
 * 为什么独立成文件而不是复用 stegoImage2.js 的 buildZipMulti：
 * stegoImage2.js 顶层有 register() 副作用（pngChunkList / jpegAppList /
 * gifComment / gifFrames / iccStrip 五个 op）。从尺寸修复算子 import 它，
 * 会让「只加载一个算子」变成「连带注册五个 op」，惰载路径的加载边界被放大。
 * 本文件零 register、零 import，可被任意算子安全引用。
 *
 * 结构口径与 zipCreate.js makeZip / stegoImage2.js buildZipMulti 一致：
 * 每条目 LFH + 尾部 CDH×n + EOCD。
 */

/** CRC-32（IEEE 802.3，多项式 0xEDB88320）。 */
function crc32Of(data) {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  let c = 0xffffffff;
  for (const b of data) c = table[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * 打包多个条目为 ZIP（STORE）。
 * @param {Array<{name:string, bytes:Uint8Array}>} entries
 * @returns {Uint8Array} 完整 ZIP 字节
 */
export function buildZipStore(entries) {
  const enc = new TextEncoder();
  const chunks = [];
  let total = 0;
  const putBytes = (b) => { chunks.push(b); total += b.length; };
  const putU8 = (...bs) => {
    const a = new Uint8Array(bs.length);
    for (let i = 0; i < bs.length; i++) a[i] = bs[i] & 0xFF;
    chunks.push(a); total += a.length;
  };
  const putU16 = (v) => putU8(v & 0xFF, (v >>> 8) & 0xFF);
  const putU32 = (v) => putU8(v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF);

  const centrals = [];
  for (const e of entries) {
    const nameB = enc.encode(e.name);
    // 非 ASCII 文件名 → UTF-8 标志位（通用位标志 bit 11）
    const flag = nameB.some((b) => b > 127) ? 0x0800 : 0;
    const crc = crc32Of(e.bytes);
    const lfhOff = total;
    putU8(0x50, 0x4B, 0x03, 0x04);          // LFH 签名
    putU16(0x0014); putU16(flag); putU16(0); // version / flag / method=STORE
    putU16(0x4800); putU16(0x5987);          // 时间/日期（任意合法值）
    putU32(crc); putU32(e.bytes.length); putU32(e.bytes.length);
    putU16(nameB.length); putU16(0);
    putBytes(nameB); putBytes(e.bytes);

    const cd = [];
    const pushC = (...bs) => { for (const b of bs) cd.push(b & 0xFF); };
    pushC(0x50, 0x4B, 0x01, 0x02);          // CDH 签名
    pushC(0x1E, 0x03);                       // versionMadeBy
    pushC(0x1E, 0x03);                       // versionNeeded
    pushC(flag & 0xFF, (flag >>> 8) & 0xFF);
    pushC(0, 0);                             // STORE
    pushC(0x00, 0x48, 0x87, 0x59);           // 时间/日期
    pushC(crc & 0xFF, (crc >>> 8) & 0xFF, (crc >>> 16) & 0xFF, (crc >>> 24) & 0xFF);
    const sz = e.bytes.length;
    pushC(sz & 0xFF, (sz >>> 8) & 0xFF, (sz >>> 16) & 0xFF, (sz >>> 24) & 0xFF);
    pushC(sz & 0xFF, (sz >>> 8) & 0xFF, (sz >>> 16) & 0xFF, (sz >>> 24) & 0xFF);
    pushC(nameB.length & 0xFF, (nameB.length >>> 8) & 0xFF);
    // extraLen(2) + commentLen(2) + diskStart(2) + internalAttr(2) + externalAttr(4) = 12 字节全零
    pushC(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    pushC(lfhOff & 0xFF, (lfhOff >>> 8) & 0xFF, (lfhOff >>> 16) & 0xFF, (lfhOff >>> 24) & 0xFF);
    for (const b of nameB) cd.push(b);
    centrals.push(cd);
  }

  const cdOff = total;
  let cdSize = 0;
  for (const cd of centrals) { cdSize += cd.length; putBytes(Uint8Array.from(cd)); }
  putU8(0x50, 0x4B, 0x05, 0x06);            // EOCD 签名
  putU16(0); putU16(0);
  putU16(entries.length); putU16(entries.length);
  putU32(cdSize); putU32(cdOff);
  putU16(0);

  const out = new Uint8Array(total);
  let w = 0;
  for (const ch of chunks) { out.set(ch, w); w += ch.length; }
  return out;
}
