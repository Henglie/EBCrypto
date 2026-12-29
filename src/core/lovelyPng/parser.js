/**
 * Fault-tolerant PNG parser and byte-exact round-trip document editor.
 * Preserves invalid signatures, bad CRCs, truncated trailing chunks, and post-IEND data.
 *
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 * Zero DOM / zero Node built-in / zero external dependencies.
 */

import { computeChunkCrc } from "./zlibCodec.js";
import {
  PNG_SIGNATURE,
  isValidPngSignature,
  LovelyPngError,
  chunkTypeToBytes,
  bytesToChunkType,
  parseIhdrBytes,
} from "./types.js";

function toUint8Copy(input) {
  if (input instanceof Uint8Array) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength));
  }
  if (input instanceof ArrayBuffer) return new Uint8Array(input.slice(0));
  if (Array.isArray(input)) return Uint8Array.from(input);
  throw new LovelyPngError("INVALID_CHUNK_DATA", "Expected Uint8Array, ArrayBuffer, or byte array");
}

function toUint8View(input) {
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (Array.isArray(input)) return Uint8Array.from(input);
  throw new LovelyPngError("INVALID_CHUNK_DATA", "Expected Uint8Array, ArrayBuffer, or byte array");
}

function isIendIgnoreCase(b) {
  return (
    (b[0] === 0x49 || b[0] === 0x69) &&
    (b[1] === 0x45 || b[1] === 0x65) &&
    (b[2] === 0x4e || b[2] === 0x6e) &&
    (b[3] === 0x44 || b[3] === 0x64)
  );
}

function bytesEqual4(a, b) {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

function writeU32Be(buf, offset, val) {
  const v = val >>> 0;
  buf[offset] = (v >>> 24) & 0xff;
  buf[offset + 1] = (v >>> 16) & 0xff;
  buf[offset + 2] = (v >>> 8) & 0xff;
  buf[offset + 3] = v & 0xff;
}

function readU32Be(buf, offset) {
  return (
    ((buf[offset] << 24) |
      (buf[offset + 1] << 16) |
      (buf[offset + 2] << 8) |
      buf[offset + 3]) >>>
    0
  );
}

/**
 * Byte-exact in-memory representation of a PNG file.
 */
export class PngDocument {
  constructor({
    signature = new Uint8Array(PNG_SIGNATURE),
    signatureValid = true,
    chunks = [],
    trailingData = new Uint8Array(0),
    nextChunkId = 1,
  } = {}) {
    this.signature = new Uint8Array(signature);
    this.signatureValid = Boolean(signatureValid);
    this.chunks = chunks;
    this.trailingData = toUint8Copy(trailingData);
    this.nextChunkId = nextChunkId;
  }

  static newEmpty() {
    return new PngDocument();
  }

  /**
   * Parses raw PNG bytes into a byte-exact `PngDocument`.
   */
  static fromBytes(bytes) {
    const buf = toUint8View(bytes);
    if (buf.length === 0) {
      throw new LovelyPngError("EMPTY_INPUT", "Input PNG byte buffer is empty");
    }
    if (buf.length < 8) {
      throw new LovelyPngError(
        "TOO_SHORT",
        `Input PNG is too short: expected at least 8 bytes, got ${buf.length}`,
        { expected: 8, actual: buf.length }
      );
    }

    const signature = new Uint8Array(buf.subarray(0, 8));
    const signatureValid = isValidPngSignature(signature);
    const doc = new PngDocument({ signature, signatureValid });

    let offset = 8;
    const totalLen = buf.length;
    while (offset < totalLen) {
      if (totalLen - offset < 12) {
        doc.trailingData = new Uint8Array(buf.subarray(offset));
        break;
      }

      const dataLen = readU32Be(buf, offset);
      const totalChunkLen = dataLen + 12;
      const chunkEnd = offset + totalChunkLen;
      if (chunkEnd > totalLen) {
        // Truncated chunk payload or CRC; preserve verbatim so round-trip is byte-exact
        doc.trailingData = new Uint8Array(buf.subarray(offset));
        break;
      }

      const typeBytes = new Uint8Array(buf.subarray(offset + 4, offset + 8));
      const type = bytesToChunkType(typeBytes);
      const dataStart = offset + 8;
      const dataEnd = dataStart + dataLen;
      const data = new Uint8Array(buf.subarray(dataStart, dataEnd));
      const crc = readU32Be(buf, dataEnd);
      const expectedCrc = computeChunkCrc(typeBytes, data);
      const crcValid = crc === expectedCrc;

      const id = doc.allocChunkId();
      doc.chunks.push({
        id,
        type,
        typeBytes,
        data,
        crc,
        crcValid,
        originalOffset: offset,
        muted: false,
      });

      offset = chunkEnd;

      if (isIendIgnoreCase(typeBytes)) {
        if (offset < totalLen) {
          doc.trailingData = new Uint8Array(buf.subarray(offset));
        }
        break;
      }
    }

    return doc;
  }

  allocChunkId() {
    const id = this.nextChunkId;
    this.nextChunkId += 1;
    return id;
  }

  clone() {
    const clonedChunks = this.chunks.map((c) => ({
      id: c.id,
      type: c.type,
      typeBytes: new Uint8Array(c.typeBytes),
      data: new Uint8Array(c.data),
      crc: c.crc,
      crcValid: c.crcValid,
      originalOffset: c.originalOffset,
      muted: Boolean(c.muted),
    }));
    return new PngDocument({
      signature: new Uint8Array(this.signature),
      signatureValid: this.signatureValid,
      chunks: clonedChunks,
      trailingData: new Uint8Array(this.trailingData),
      nextChunkId: this.nextChunkId,
    });
  }

  chunkById(id) {
    return this.chunks.find((c) => c.id === id) || null;
  }

  chunkIndexById(id) {
    return this.chunks.findIndex((c) => c.id === id);
  }

  firstChunk(typeOrBytes) {
    const tb = chunkTypeToBytes(typeOrBytes);
    return this.chunks.find((c) => bytesEqual4(c.typeBytes, tb)) || null;
  }

  chunksOfType(typeOrBytes) {
    const tb = chunkTypeToBytes(typeOrBytes);
    return this.chunks.filter((c) => bytesEqual4(c.typeBytes, tb));
  }

  makeChunk(typeOrBytes, data = new Uint8Array(0)) {
    const typeBytes = chunkTypeToBytes(typeOrBytes);
    const type = bytesToChunkType(typeBytes);
    const payload = toUint8Copy(data);
    const id = this.allocChunkId();
    const crc = computeChunkCrc(typeBytes, payload);
    return {
      id,
      type,
      typeBytes,
      data: payload,
      crc,
      crcValid: true,
      originalOffset: 0,
      muted: false,
    };
  }

  /**
   * Serializes the document back into PNG bytes, preserving exact stored signature,
   * chunk order, payloads, stored CRCs (including invalid ones), and trailing bytes.
   */
  toBytes() {
    const out = new Uint8Array(this.totalByteSize());
    out.set(this.signature, 0);
    let offset = 8;
    for (const chunk of this.chunks) {
      writeU32Be(out, offset, chunk.data.length);
      out.set(chunk.typeBytes, offset + 4);
      out.set(chunk.data, offset + 8);
      writeU32Be(out, offset + 8 + chunk.data.length, chunk.crc);
      offset += 12 + chunk.data.length;
    }
    if (this.trailingData.length > 0) {
      out.set(this.trailingData, offset);
    }
    return out;
  }

  fixSignature() {
    this.signature = new Uint8Array(PNG_SIGNATURE);
    this.signatureValid = true;
    return this;
  }

  recalcChunkCrc(id) {
    const chunk = this.chunkById(id);
    if (!chunk) throw new LovelyPngError("CHUNK_NOT_FOUND", `Chunk with ID #${id} not found`);
    const crc = computeChunkCrc(chunk.typeBytes, chunk.data);
    chunk.crc = crc;
    chunk.crcValid = true;
    return crc;
  }

  recalcAllCrcs() {
    let fixed = 0;
    for (const chunk of this.chunks) {
      const expected = computeChunkCrc(chunk.typeBytes, chunk.data);
      if (chunk.crc !== expected || !chunk.crcValid) {
        chunk.crc = expected;
        chunk.crcValid = true;
        fixed++;
      }
    }
    return fixed;
  }

  setChunkCrc(id, u32) {
    const chunk = this.chunkById(id);
    if (!chunk) throw new LovelyPngError("CHUNK_NOT_FOUND", `Chunk with ID #${id} not found`);
    const newCrc = u32 >>> 0;
    chunk.crc = newCrc;
    const expected = computeChunkCrc(chunk.typeBytes, chunk.data);
    chunk.crcValid = newCrc === expected;
    return chunk.crcValid;
  }

  insertChunk(idx, typeOrBytes, data = new Uint8Array(0)) {
    if (idx < 0 || idx > this.chunks.length) {
      throw new LovelyPngError(
        "INDEX_OUT_OF_BOUNDS",
        `Chunk index ${idx} out of bounds for length ${this.chunks.length}`
      );
    }
    const chunk = this.makeChunk(typeOrBytes, data);
    this.chunks.splice(idx, 0, chunk);
    return chunk.id;
  }

  removeChunk(id) {
    const idx = this.chunkIndexById(id);
    if (idx < 0) throw new LovelyPngError("CHUNK_NOT_FOUND", `Chunk with ID #${id} not found`);
    const [removed] = this.chunks.splice(idx, 1);
    return removed;
  }

  duplicateChunk(id) {
    const idx = this.chunkIndexById(id);
    if (idx < 0) throw new LovelyPngError("CHUNK_NOT_FOUND", `Chunk with ID #${id} not found`);
    const src = this.chunks[idx];
    const newId = this.allocChunkId();
    const copy = {
      id: newId,
      type: src.type,
      typeBytes: new Uint8Array(src.typeBytes),
      data: new Uint8Array(src.data),
      crc: src.crc,
      crcValid: src.crcValid,
      originalOffset: src.originalOffset,
      muted: Boolean(src.muted),
    };
    this.chunks.splice(idx + 1, 0, copy);
    return newId;
  }

  moveChunk(from, to) {
    const len = this.chunks.length;
    if (from < 0 || from >= len) {
      throw new LovelyPngError("INDEX_OUT_OF_BOUNDS", `Chunk index ${from} out of bounds for length ${len}`);
    }
    if (to < 0 || to >= len) {
      throw new LovelyPngError("INDEX_OUT_OF_BOUNDS", `Chunk index ${to} out of bounds for length ${len}`);
    }
    if (from === to) return this;
    const [chunk] = this.chunks.splice(from, 1);
    this.chunks.splice(to, 0, chunk);
    return this;
  }

  toggleChunkMuted(id, forceMuted = undefined) {
    const chunk = this.chunkById(id);
    if (!chunk) throw new LovelyPngError("CHUNK_NOT_FOUND", `Chunk with ID #${id} not found`);
    chunk.muted = forceMuted === undefined ? !chunk.muted : Boolean(forceMuted);
    return chunk.muted;
  }

  replaceChunkData(id, data, recalcCrc = true) {
    const chunk = this.chunkById(id);
    if (!chunk) throw new LovelyPngError("CHUNK_NOT_FOUND", `Chunk with ID #${id} not found`);
    chunk.data = toUint8Copy(data);
    const expected = computeChunkCrc(chunk.typeBytes, chunk.data);
    if (recalcCrc) {
      chunk.crc = expected;
      chunk.crcValid = true;
    } else {
      chunk.crcValid = chunk.crc === expected;
    }
    return chunk;
  }

  patchChunkByte(id, offset, val, recalcCrc = false) {
    const chunk = this.chunkById(id);
    if (!chunk) throw new LovelyPngError("CHUNK_NOT_FOUND", `Chunk with ID #${id} not found`);
    if (offset < 0 || offset >= chunk.data.length) {
      throw new LovelyPngError(
        "INDEX_OUT_OF_BOUNDS",
        `Byte offset ${offset} out of bounds for chunk data length ${chunk.data.length}`
      );
    }
    chunk.data[offset] = val & 0xff;
    const expected = computeChunkCrc(chunk.typeBytes, chunk.data);
    if (recalcCrc) {
      chunk.crc = expected;
      chunk.crcValid = true;
    } else {
      chunk.crcValid = chunk.crc === expected;
    }
    return chunk;
  }

  mergeIdatChunks() {
    const idatBytes = chunkTypeToBytes("IDAT");
    const firstIdx = this.chunks.findIndex((c) => bytesEqual4(c.typeBytes, idatBytes));
    if (firstIdx < 0) return null;

    let totalLen = 0;
    for (const c of this.chunks) {
      if (bytesEqual4(c.typeBytes, idatBytes)) totalLen += c.data.length;
    }
    const combined = new Uint8Array(totalLen);
    let pos = 0;
    for (const c of this.chunks) {
      if (bytesEqual4(c.typeBytes, idatBytes)) {
        combined.set(c.data, pos);
        pos += c.data.length;
      }
    }

    this.chunks = this.chunks.filter((c) => !bytesEqual4(c.typeBytes, idatBytes));
    const merged = this.makeChunk(idatBytes, combined);
    const insertAt = Math.min(firstIdx, this.chunks.length);
    this.chunks.splice(insertAt, 0, merged);
    return merged.id;
  }

  splitIdatChunks(maxSize) {
    if (!Number.isInteger(maxSize) || maxSize <= 0) {
      throw new LovelyPngError("INVALID_CHUNK_DATA", "maxSize for splitIdatChunks must be > 0");
    }
    const idatBytes = chunkTypeToBytes("IDAT");
    const firstIdx = this.chunks.findIndex((c) => bytesEqual4(c.typeBytes, idatBytes));
    if (firstIdx < 0) {
      throw new LovelyPngError("MISSING_IDAT", "PNG document does not contain any IDAT pixel data");
    }

    let totalLen = 0;
    for (const c of this.chunks) {
      if (bytesEqual4(c.typeBytes, idatBytes)) totalLen += c.data.length;
    }
    const combined = new Uint8Array(totalLen);
    let pos = 0;
    for (const c of this.chunks) {
      if (bytesEqual4(c.typeBytes, idatBytes)) {
        combined.set(c.data, pos);
        pos += c.data.length;
      }
    }

    this.chunks = this.chunks.filter((c) => !bytesEqual4(c.typeBytes, idatBytes));
    const insertAt = Math.min(firstIdx, this.chunks.length);
    const newChunks = [];
    const newIds = [];

    if (combined.length === 0) {
      const c = this.makeChunk(idatBytes, new Uint8Array(0));
      newChunks.push(c);
      newIds.push(c.id);
    } else {
      for (let off = 0; off < combined.length; off += maxSize) {
        const slice = combined.subarray(off, Math.min(off + maxSize, combined.length));
        const c = this.makeChunk(idatBytes, slice);
        newChunks.push(c);
        newIds.push(c.id);
      }
    }

    this.chunks.splice(insertAt, 0, ...newChunks);
    return newIds;
  }

  stripTrailingData() {
    const prev = this.trailingData;
    this.trailingData = new Uint8Array(0);
    return prev;
  }

  exportChunkBytes(id) {
    const chunk = this.chunkById(id);
    if (!chunk) throw new LovelyPngError("CHUNK_NOT_FOUND", `Chunk with ID #${id} not found`);
    const out = new Uint8Array(12 + chunk.data.length);
    writeU32Be(out, 0, chunk.data.length);
    out.set(chunk.typeBytes, 4);
    out.set(chunk.data, 8);
    writeU32Be(out, 8 + chunk.data.length, chunk.crc);
    return out;
  }

  importChunkBytes(bytes, idx) {
    if (idx < 0 || idx > this.chunks.length) {
      throw new LovelyPngError(
        "INDEX_OUT_OF_BOUNDS",
        `Chunk index ${idx} out of bounds for length ${this.chunks.length}`
      );
    }
    const raw = toUint8View(bytes);
    if (raw.length < 12) {
      throw new LovelyPngError(
        "TOO_SHORT",
        `Chunk buffer too short: expected at least 12 bytes, got ${raw.length}`
      );
    }
    const dataLen = readU32Be(raw, 0);
    const expectedLen = dataLen + 12;
    if (raw.length !== expectedLen) {
      throw new LovelyPngError(
        "INVALID_CHUNK_DATA",
        `Chunk byte buffer length ${raw.length} does not match header length ${dataLen} (+12)`
      );
    }
    const typeBytes = new Uint8Array(raw.subarray(4, 8));
    const type = bytesToChunkType(typeBytes);
    const data = new Uint8Array(raw.subarray(8, 8 + dataLen));
    const crc = readU32Be(raw, 8 + dataLen);
    const crcValid = crc === computeChunkCrc(typeBytes, data);

    const id = this.allocChunkId();
    this.chunks.splice(idx, 0, {
      id,
      type,
      typeBytes,
      data,
      crc,
      crcValid,
      originalOffset: 0,
      muted: false,
    });
    return id;
  }

  parseIhdr() {
    const ihdr = this.firstChunk("IHDR");
    if (!ihdr) return null;
    try {
      return parseIhdrBytes(ihdr.data);
    } catch {
      return null;
    }
  }

  totalByteSize() {
    let size = 8 + this.trailingData.length;
    for (const chunk of this.chunks) {
      size += 12 + chunk.data.length;
    }
    return size;
  }

  currentChunkOffsets() {
    const offsets = [];
    let offset = 8;
    for (const chunk of this.chunks) {
      offsets.push(offset);
      offset += 12 + chunk.data.length;
    }
    return offsets;
  }
}

/**
 * Factory helper to parse raw PNG bytes into a `PngDocument`.
 */
export function parsePngDocument(bytes) {
  return PngDocument.fromBytes(bytes);
}
