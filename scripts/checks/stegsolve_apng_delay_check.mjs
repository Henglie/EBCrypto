import assert from "node:assert/strict";
import { decodeAPNGFrames } from "../../src/core/stegSolve.js";

// 1×1 APNG，三帧的 fcTL 延时依次为 229/1000、3/0（分母按 100）、300/1000 秒。
// 同时覆盖非零高字节、默认分母，以及分子超过 255 的情况。
const apng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACGFjVEwAAAADAAAAAM7tusAAAAAa" +
  "ZmNUTAAAAAAAAAABAAAAAQAAAAAAAAAAAOUD6AAAP/j67wAAAA1JREFUeJxjYGBg+A8AAQQBAF/l" +
  "w0sAAAAaZmNUTAAAAAEAAAABAAAAAQAAAAAAAAAAAAMAAAAAtlsMsgAAABFmZEFUAAAAAnicY2Bk" +
  "YPgPAAEIAQFvGPXMAAAAGmZjVEwAAAADAAAAAQAAAAEAAAAAAAAAAAEsA+gAAGZEmt0AAAARZmRB" +
  "VAAAAAR4nGNgYmD4DwABDAECesA+lgAAAABJRU5ErkJggg==",
  "base64",
);
const { frames } = decodeAPNGFrames(new Uint8Array(apng));
assert.deepEqual(frames.map(frame => frame.delay), [229, 30, 300]);
console.log("PASS: APNG fcTL frame delays");
