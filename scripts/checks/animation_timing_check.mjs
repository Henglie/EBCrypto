import assert from "node:assert/strict";
import { crc32, deflateSync } from "node:zlib";
import { gifTimingRun, makeGif } from "../../src/core/gifTiming.js";

function chunk(tag, data) {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length);
  out.write(tag, 4);
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4);
  return out;
}

// 1×1 RGBA，首帧使用 IDAT，其余帧使用 fdAT。
function animation(delays) {
  const parts = [Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", Buffer.from("00000001000000010806000000", "hex"))];
  const actl = Buffer.alloc(8);
  actl.writeUInt32BE(delays.length);
  parts.push(chunk("acTL", actl));
  let seq = 0;
  delays.forEach(([num, den = 1000], i) => {
    const ctrl = Buffer.alloc(26);
    ctrl.writeUInt32BE(seq++);
    ctrl.writeUInt32BE(1, 4);
    ctrl.writeUInt32BE(1, 8);
    ctrl.writeUInt16BE(num, 20);
    ctrl.writeUInt16BE(den, 22);
    parts.push(chunk("fcTL", ctrl));
    const pixel = deflateSync(Buffer.from([0, i, 0, 0, 255]));
    if (!i) parts.push(chunk("IDAT", pixel));
    else {
      const id = Buffer.alloc(4);
      id.writeUInt32BE(seq++);
      parts.push(chunk("fdAT", Buffer.concat([id, pixel])));
    }
  });
  return Buffer.concat([...parts, chunk("IEND", Buffer.alloc(0))]);
}

const run = (rawBytes, mode = "ascii") => gifTimingRun("", { rawBytes, mode });
const sample = animation([[229], [165], [151]]);
assert.match(run(sample), /UTF-8.*\n套/);
assert.match(run(sample, "num"), /帧时长\(毫秒\): 229 165 151/);
assert.match(gifTimingRun(sample.toString("base64"), {}), /套/);
assert.match(run(animation([[3, 0], [1, 16], [300]])), /30 62\.5 300[\s\S]*无法无损/);
assert.match(run(animation([[4], [5], [7]]), "binary"), /位序列: 011/);
assert.throws(() => run(sample.subarray(0, -12)), /不完整/);
assert.throws(() => run(Buffer.concat([sample.subarray(0, 33), sample.subarray(-12)])), /静态 PNG/);
assert.match(run(makeGif([72, 105])), /帧时长\(厘秒\): 72 105[\s\S]*Hi/);
console.log("PASS: GIF / APNG frame timing");
