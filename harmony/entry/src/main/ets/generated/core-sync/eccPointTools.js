/*
 * eccPointTools.js — 椭圆曲线点压缩、解压缩与有效性校验（纯 JS，零 UI/DOM 依赖）。
 *
 * 标准与算法依据：
 *   - SEC 1 v2.0 §§2.3.3–2.3.4：椭圆曲线点压缩（02/03‖x）与非压缩（04‖x‖y）编解码；
 *   - GB/T 32918.5-2017 / RFC 8998：sm2p256v1 参数；
 *   - SEC 2 v2.0 / FIPS 186-4：NIST P-192/P-224/P-256/P-384/P-521 与 secp256k1；
 *   - RFC 5639：Brainpool P256r1 / P384r1 / P512r1；
 *   - Tonelli-Shanks 素域平方根：完整支持 p ≡ 3 (mod 4) 与一般素数 p ≡ 1 (mod 4)（如 P-224）。
 */
import { register } from "./registry.js";
import { POINT_CURVE_CATALOG } from "./curveCatalog.js";
import { NAMED_CURVES } from "./namedCurveData.js";
import { ecMul, ecToAffine, mod } from "./ecdsaReuseK.js";

const SUPPORTED_SPECS = [
  { key: "sm2p256v1", sourceId: "sm2p256v1", label: "SM2 (sm2p256v1)", extraAliases: ["sm2", "curvesm2", "1.2.156.10197.1.301"] },
  { key: "p192", sourceId: "secp192r1", label: "NIST P-192 (secp192r1)", extraAliases: ["p192", "p-192", "prime192v1"] },
  { key: "p224", sourceId: "secp224r1", label: "NIST P-224 (secp224r1)", extraAliases: ["p224", "p-224"] },
  { key: "p256", sourceId: "secp256r1", label: "NIST P-256 (secp256r1)", extraAliases: ["p256", "p-256", "prime256v1"] },
  { key: "p384", sourceId: "secp384r1", label: "NIST P-384 (secp384r1)", extraAliases: ["p384", "p-384"] },
  { key: "p521", sourceId: "secp521r1", label: "NIST P-521 (secp521r1)", extraAliases: ["p521", "p-521"] },
  { key: "secp256k1", sourceId: "secp256k1", label: "secp256k1", extraAliases: [] },
  { key: "brainpoolP256r1", sourceId: "brainpoolP256r1", label: "Brainpool P256r1", extraAliases: [] },
  { key: "brainpoolP384r1", sourceId: "brainpoolP384r1", label: "Brainpool P384r1", extraAliases: [] },
  { key: "brainpoolP512r1", sourceId: "brainpoolP512r1", label: "Brainpool P512r1", extraAliases: [] },
];

const RAW_CURVE_SOURCES = new Map();
for (const c of [...NAMED_CURVES, ...POINT_CURVE_CATALOG]) {
  RAW_CURVE_SOURCES.set(c.id, c);
}

export const ECC_POINT_CURVES = Object.freeze(SUPPORTED_SPECS.map((spec) => {
  const src = RAW_CURVE_SOURCES.get(spec.sourceId);
  if (!src) throw new Error(`内部错误：缺少曲线参数 ${spec.sourceId}`);
  const bits = src.bits || src.p.toString(2).length;
  const byteLen = Math.ceil(bits / 8);
  return Object.freeze({
    key: spec.key,
    id: src.id,
    label: spec.label,
    oid: src.oid,
    bits,
    byteLen,
    p: src.p,
    a: src.a,
    b: src.b,
    n: src.n,
    h: BigInt(src.h || 1),
    Gx: src.Gx,
    Gy: src.Gy,
    aliases: Object.freeze([...new Set([spec.key, src.id, spec.label, src.oid, ...(src.aliases || []), ...spec.extraAliases])]),
  });
}));

const CURVE_BY_LOOKUP = new Map();
for (const c of ECC_POINT_CURVES) {
  for (const alias of c.aliases) {
    CURVE_BY_LOOKUP.set(String(alias).toLowerCase(), c);
  }
}

export function getEccCurve(curveNameOrOid) {
  const k = String(curveNameOrOid ?? "").trim().toLowerCase();
  const c = CURVE_BY_LOOKUP.get(k);
  if (!c) {
    throw new Error(`不支持的椭圆曲线：${curveNameOrOid}（支持：${ECC_POINT_CURVES.map((x) => x.key).join(" / ")}）`);
  }
  return c;
}

function modPow(base, exp, modulus) {
  let res = 1n;
  let b = mod(base, modulus);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) res = (res * b) % modulus;
    b = (b * b) % modulus;
    e >>= 1n;
  }
  return res;
}

/**
 * 素域 F_p 上的 Tonelli-Shanks 平方根（覆盖 p ≡ 3 (mod 4) 与一般奇素数如 P-224）。
 * 无二次剩余返回 null；存在时返回非负根 r 满足 r^2 ≡ a (mod p)。
 */
export function modSqrt(a, p) {
  if (p < 2n) throw new Error("模数 p 必须为素数 >= 2");
  const x0 = mod(a, p);
  if (x0 === 0n) return 0n;
  if (p === 2n) return x0;
  if (modPow(x0, (p - 1n) >> 1n, p) !== 1n) return null;

  if ((p & 3n) === 3n) {
    const r = modPow(x0, (p + 1n) >> 2n, p);
    return (r * r) % p === x0 ? r : null;
  }

  let q = p - 1n;
  let s = 0;
  while ((q & 1n) === 0n) {
    q >>= 1n;
    s++;
  }
  let z = 2n;
  while (modPow(z, (p - 1n) >> 1n, p) !== p - 1n) z++;

  let m = s;
  let c = modPow(z, q, p);
  let t = modPow(x0, q, p);
  let r = modPow(x0, (q + 1n) >> 1n, p);

  while (t !== 1n) {
    let i = 1;
    let tt = (t * t) % p;
    while (tt !== 1n) {
      tt = (tt * tt) % p;
      i++;
      if (i >= m) return null;
    }
    const b = modPow(c, 1n << BigInt(m - i - 1), p);
    m = i;
    c = (b * b) % p;
    t = (t * c) % p;
    r = (r * b) % p;
  }
  return (r * r) % p === x0 ? r : null;
}

function cleanHexBytes(input, label = "椭圆曲线点") {
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  const raw = String(input ?? "").trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (!raw) throw new Error(`${label} 输入为空`);
  if (!/^[0-9a-fA-F]+$/.test(raw)) throw new Error(`${label} 含非十六进制字符`);
  if (raw.length % 2 !== 0) throw new Error(`${label} 十六进制长度 ${raw.length} 为奇数`);
  const out = new Uint8Array(raw.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(raw.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bytesToBig(u8) {
  let x = 0n;
  for (const b of u8) x = (x << 8n) | BigInt(b);
  return x;
}

function bigToFixedBytes(v, len, label = "坐标") {
  if (v < 0n) throw new Error(`${label} 不能为负`);
  const hex = v.toString(16);
  if (hex.length > len * 2) throw new Error(`${label} 超出 ${len} 字节宽度`);
  const padded = hex.padStart(len * 2, "0");
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = parseInt(padded.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bytesToHex(u8) {
  let s = "";
  for (const b of u8) s += b.toString(16).padStart(2, "0");
  return s;
}

function concatBytes(...parts) {
  const len = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function assertPointCoordsOnCurve(curve, x, y) {
  if (typeof x !== "bigint" || typeof y !== "bigint") {
    throw new Error("点坐标必须为 BigInt");
  }
  if (x < 0n || x >= curve.p || y < 0n || y >= curve.p) {
    throw new Error(`${curve.key} 点坐标越界（须满足 0 <= x, y < p）`);
  }
  const lhs = mod(y * y, curve.p);
  const rhs = mod(x * x * x + curve.a * x + curve.b, curve.p);
  if (lhs !== rhs) {
    throw new Error(`${curve.key} 点不在曲线方程 y^2 = x^3 + ax + b (mod p) 上`);
  }
  // 本工具收录 10 条标准曲线余因子均为 h=1；验证 [n]P = O 排除任何异常阶构造
  const inf = ecToAffine(ecMul(curve.n, x, y, curve.a, curve.p), curve.p);
  if (inf !== null) {
    throw new Error(`${curve.key} 点不在阶 n 子群上（[n]P != O）`);
  }
  return [x, y];
}

function parseCoordinatePairInput(input, curve) {
  if (input && typeof input === "object" && !ArrayBuffer.isView(input) && !(input instanceof Uint8Array)) {
    if (input.x == null || input.y == null) throw new Error("坐标对象必须同时包含 x 与 y");
    const toBig = (v) => (typeof v === "bigint" ? v : BigInt(String(v).trim()));
    return { kind: "coords", x: toBig(input.x), y: toBig(input.y) };
  }
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (/[,;]/.test(trimmed)) {
      const parts = trimmed.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
      if (parts.length !== 2) throw new Error("坐标对必须恰好包含 x, y 两项");
      const parseCoord = (s) => {
        if (/^0x[0-9a-fA-F]+$/i.test(s)) return BigInt(s);
        if (/^[0-9]+$/.test(s)) return BigInt(s);
        if (/^[0-9a-fA-F]+$/.test(s) && s.length === curve.byteLen * 2) return BigInt("0x" + s);
        throw new Error(`非法坐标格式：${s.slice(0, 48)}`);
      };
      return { kind: "coords", x: parseCoord(parts[0]), y: parseCoord(parts[1]) };
    }
  }
  return null;
}

function formatPointResult(curve, x, y, sourceKind) {
  const xb = bigToFixedBytes(x, curve.byteLen, "x 坐标");
  const yb = bigToFixedBytes(y, curve.byteLen, "y 坐标");
  const prefixByte = (y & 1n) === 1n ? 0x03 : 0x02;
  const compressedBytes = concatBytes(Uint8Array.of(prefixByte), xb);
  const uncompressedBytes = concatBytes(Uint8Array.of(0x04), xb, yb);
  const rawBytes = concatBytes(xb, yb);
  return {
    curve: curve.key,
    curveId: curve.id,
    oid: curve.oid,
    bits: curve.bits,
    byteLen: curve.byteLen,
    sourceKind,
    onCurve: true,
    inSubgroup: true,
    x,
    y,
    xHex: bytesToHex(xb),
    yHex: bytesToHex(yb),
    prefix: prefixByte === 0x03 ? "03" : "02",
    compressedHex: bytesToHex(compressedBytes),
    uncompressedHex: bytesToHex(uncompressedBytes),
    rawHex: bytesToHex(rawBytes),
    compressedBytes,
    uncompressedBytes,
  };
}

function assertNotInfinityBytes(bytes, curve) {
  if (bytes.length === 1 && bytes[0] === 0x00) {
    throw new Error(`${curve.key} 输入为无穷远点 O (0x00)，不能作为有效仿射公钥点`);
  }
}

/** 校验任意格式点编码（04||x||y、02/03||x、裸 x||y 或 {x,y}）是否在曲线与子群上。 */
export function validateEccPoint(curveName, pointInput) {
  const curve = getEccCurve(curveName);
  const pair = parseCoordinatePairInput(pointInput, curve);
  if (pair) {
    assertPointCoordsOnCurve(curve, pair.x, pair.y);
    return formatPointResult(curve, pair.x, pair.y, "coords");
  }
  const bytes = cleanHexBytes(pointInput, `${curve.key} 点编码`);
  assertNotInfinityBytes(bytes, curve);
  const bl = curve.byteLen;
  if (bytes.length === 1 + bl && (bytes[0] === 0x02 || bytes[0] === 0x03)) {
    return decompressEccPoint(curve.key, bytes);
  }
  if (bytes.length === 1 + 2 * bl && bytes[0] === 0x04) {
    const x = bytesToBig(bytes.subarray(1, 1 + bl));
    const y = bytesToBig(bytes.subarray(1 + bl));
    assertPointCoordsOnCurve(curve, x, y);
    return formatPointResult(curve, x, y, "uncompressed-04");
  }
  if (bytes.length === 2 * bl) {
    const x = bytesToBig(bytes.subarray(0, bl));
    const y = bytesToBig(bytes.subarray(bl));
    assertPointCoordsOnCurve(curve, x, y);
    return formatPointResult(curve, x, y, "raw-xy");
  }
  throw new Error(
    `${curve.key} 点字节长度非法（收到 ${bytes.length} B；期望压缩 ${1 + bl} B、非压缩 ${1 + 2 * bl} B 或裸坐标 ${2 * bl} B）`
  );
}

/** 点压缩：接受非压缩 04||x||y（或裸 x||y、{x,y}），校验曲线方程与子群后输出 02/03||x。 */
export function compressEccPoint(curveName, pointInput) {
  const curve = getEccCurve(curveName);
  const pair = parseCoordinatePairInput(pointInput, curve);
  let x, y, sourceKind;
  if (pair) {
    ({ x, y } = pair);
    sourceKind = "coords";
  } else {
    const bytes = cleanHexBytes(pointInput, `${curve.key} 非压缩点`);
    assertNotInfinityBytes(bytes, curve);
    const bl = curve.byteLen;
    if (bytes.length === 1 + 2 * bl) {
      if (bytes[0] !== 0x04) {
        throw new Error(`非压缩点首字节必须为 0x04（收到 0x${bytes[0].toString(16).padStart(2, "0")}）`);
      }
      x = bytesToBig(bytes.subarray(1, 1 + bl));
      y = bytesToBig(bytes.subarray(1 + bl));
      sourceKind = "uncompressed-04";
    } else if (bytes.length === 2 * bl) {
      x = bytesToBig(bytes.subarray(0, bl));
      y = bytesToBig(bytes.subarray(bl));
      sourceKind = "raw-xy";
    } else {
      throw new Error(
        `${curve.key} 压缩输入长度不符（收到 ${bytes.length} B；期望 ${1 + 2 * bl} B 非压缩 04||x||y 或 ${2 * bl} B 裸 x||y）`
      );
    }
  }
  assertPointCoordsOnCurve(curve, x, y);
  return formatPointResult(curve, x, y, sourceKind);
}

/** 点解压缩：接受 SEC1 压缩点 02||x 或 03||x，通过 Tonelli-Shanks 解出 y 并校验奇偶与曲线。 */
export function decompressEccPoint(curveName, compressedInput) {
  const curve = getEccCurve(curveName);
  const bytes = cleanHexBytes(compressedInput, `${curve.key} 压缩点`);
  assertNotInfinityBytes(bytes, curve);
  const bl = curve.byteLen;
  if (bytes.length !== 1 + bl) {
    throw new Error(`${curve.key} 压缩点长度须为 ${1 + bl} 字节（02/03||x，实际 ${bytes.length} B）`);
  }
  if (bytes[0] !== 0x02 && bytes[0] !== 0x03) {
    throw new Error(`SEC1 压缩点首字节必须为 0x02 或 0x03（收到 0x${bytes[0].toString(16).padStart(2, "0")}）`);
  }
  const wantOdd = bytes[0] & 1;
  const x = bytesToBig(bytes.subarray(1));
  if (x < 0n || x >= curve.p) {
    throw new Error(`${curve.key} 压缩点 x 坐标越界（>= p）`);
  }
  const rhs = mod(x * x * x + curve.a * x + curve.b, curve.p);
  let y = modSqrt(rhs, curve.p);
  if (y === null) {
    throw new Error(`${curve.key} 压缩点无效：x^3 + ax + b 在 F_p 中无二次剩余平方根`);
  }
  if (y === 0n && wantOdd === 1) {
    throw new Error(`${curve.key} 压缩点无效：y = 0 为偶数，与前缀 03（奇数）矛盾`);
  }
  if (Number(y & 1n) !== wantOdd) y = curve.p - y;
  assertPointCoordsOnCurve(curve, x, y);
  return formatPointResult(curve, x, y, "compressed");
}

register({
  id: "eccPointCompress",
  metadataVersion: 1,
  actionKind: "codec",
  actionVerbs: { encode: "encode", decode: "decode" },
  tags: ["domain:cryptography", "domain:encoding", "math:elliptic-curves", "data:bytes"],
  cat: "asym",
  name: "ECC 公钥点压缩 / 解压缩",
  desc: "双向椭圆曲线公钥点压缩与解压缩（SEC 1 v2.0 / Tonelli-Shanks）：支持 SM2 (sm2p256v1)、NIST P-192/224/256/384/521、secp256k1 与 Brainpool P256r1/P384r1/P512r1；强制曲线与子群校验并拒绝越界及非二次剩余点。",
  params: [
    {
      key: "curve",
      label: "椭圆曲线",
      labelKey: "op.eccPointCompress.param.curve",
      type: "select",
      default: "sm2p256v1",
      options: ECC_POINT_CURVES.map((c) => ({
        value: c.key,
        label: c.label,
        labelKey: `op.eccPointCompress.curve.${c.key}`,
      })),
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.eccPointCompress.param.outputFormat",
      type: "select",
      default: "hex",
      options: [
        { value: "hex", label: "规范点编码 (Hex)", labelKey: "op.eccPointCompress.outputFormat.hex" },
        { value: "report", label: "详细坐标报告", labelKey: "op.eccPointCompress.outputFormat.report" },
        { value: "json", label: "结构化 JSON", labelKey: "op.eccPointCompress.outputFormat.json" },
      ],
    },
  ],
  encode: (text, p = {}) => {
    const res = compressEccPoint(p.curve || "sm2p256v1", text);
    const fmt = String(p.outputFormat || "hex").toLowerCase();
    if (fmt === "hex") return res.compressedHex;
    const payload = {
      direction: "compress",
      curve: res.curve,
      oid: res.oid,
      byteLen: res.byteLen,
      xHex: res.xHex,
      yHex: res.yHex,
      compressedHex: res.compressedHex,
      uncompressedHex: res.uncompressedHex,
    };
    if (fmt === "json") return JSON.stringify(payload, null, 2);
    return [
      `=== ECC 点压缩 (${res.curve} · OID ${res.oid}) ===`,
      `x (${res.byteLen}B) = ${res.xHex}`,
      `y (${res.byteLen}B) = ${res.yHex}`,
      `压缩公钥 (${1 + res.byteLen}B, 前缀 ${res.prefix}) = ${res.compressedHex}`,
      `曲线与阶校验 = 通过 ✓`,
    ].join("\n");
  },
  decode: (text, p = {}) => {
    const res = decompressEccPoint(p.curve || "sm2p256v1", text);
    const fmt = String(p.outputFormat || "hex").toLowerCase();
    if (fmt === "hex") return res.uncompressedHex;
    const payload = {
      direction: "decompress",
      curve: res.curve,
      oid: res.oid,
      byteLen: res.byteLen,
      xHex: res.xHex,
      yHex: res.yHex,
      compressedHex: res.compressedHex,
      uncompressedHex: res.uncompressedHex,
      rawHex: res.rawHex,
    };
    if (fmt === "json") return JSON.stringify(payload, null, 2);
    return [
      `=== ECC 点解压缩 (${res.curve} · OID ${res.oid}) ===`,
      `x (${res.byteLen}B) = ${res.xHex}`,
      `y (${res.byteLen}B) = ${res.yHex}`,
      `非压缩公钥 (${1 + 2 * res.byteLen}B, 04||x||y) = ${res.uncompressedHex}`,
      `裸坐标 (${2 * res.byteLen}B, x||y) = ${res.rawHex}`,
      `曲线与阶校验 = 通过 ✓`,
    ].join("\n");
  },
});
