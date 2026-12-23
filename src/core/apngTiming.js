// PNG 3 §11.3.6：只遍历块头，不解压像素。普通 PNG 不提供帧时序。
export function apngTiming(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 8 || view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a) return null;
  const delays = [], fractions = [];
  let count = 0, ended = false;
  for (let pos = 8; pos + 12 <= bytes.length;) {
    const length = view.getUint32(pos);
    const tag = view.getUint32(pos + 4);
    if (pos + length + 12 > bytes.length) throw new Error("PNG 数据块不完整");
    const data = pos + 8;
    if (tag === 0x6163544c) { // acTL
      if (count || length !== 8) throw new Error("APNG acTL 无效");
      count = view.getUint32(data);
      if (!count) throw new Error("APNG 帧数无效");
    } else if (tag === 0x6663544c) { // fcTL
      if (length !== 26 || delays.length >= count) throw new Error("APNG fcTL 无效");
      const num = view.getUint16(data + 20);
      const den = view.getUint16(data + 22);
      fractions.push(`${num}/${den}`);
      delays.push(num * 1000 / (den || 100));
    } else if (tag === 0x49454e44) { // IEND
      ended = true;
      break;
    }
    pos += length + 12;
  }
  if (!count) throw new Error("静态 PNG 没有动画帧间隔，请载入 APNG 或 GIF");
  if (!ended || delays.length !== count) throw new Error("APNG 数据不完整或帧数不符");
  return { delays, fractions };
}
