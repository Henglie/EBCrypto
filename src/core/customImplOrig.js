/*
 * customImplOrig.js — 自定义实现沙箱的 H.orig 原算子直调桥（零拷贝、跟随上游、零 UI 依赖）。
 *
 * 恒烈裁决（agent.md §7.3）：
 *  自定义代码经 H.orig 直接调用工具箱内置原实现（走 ensureOp 惰载路径，不复制源码、跟随上游更新），
 *  并始终绕过 customImplStore（杜绝自递归死循环）且维持调用深度上限与国密自检闸门。
 */
import { ensureOp } from "./lazyCore.js";
import { getOp, canonicalOpId, defaultParams } from "./registry.js";
import { ensureFileBatchOfficial } from "./fileBatchOfficial.js";
import { bytesToHex } from "./bytesIo.js";

const MAX_ORIG_DEPTH = 16;
const _depthBox = { current: 0 };

function toUint8(value) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  return null;
}

async function resolveOriginalOp(rawId) {
  const id = String(rawId || "").trim();
  if (!id) throw new Error("H.orig: 缺少算子 ID（opId）");
  const canonical = canonicalOpId(id);
  if (canonical.startsWith("dcode-extras-2026-10/")) {
    await ensureFileBatchOfficial(canonical);
  } else {
    await ensureOp(canonical);
  }
  const op = getOp(canonical);
  if (!op || op.__stub) {
    throw new Error(`H.orig: 未找到内置算子 "${id}"`);
  }
  return op;
}

/**
 * 构建绑定到本次执行的 H.orig 助手函数。
 * - await H.orig(input?, params?, dir?)：调用当前算子的原实现（缺省参数继承本次调用）
 * - await H.orig.encode(input?, params?) / .decode(...) / .run(...)：按指定方向调用当前算子
 * - await H.orig.call(otherOpId, input?, params?, dir?)：调用工具箱任意内置/官扩算子原实现
 * - H.orig.opId：当前绑定的规范 opId
 */
export function createOrigHelper(ctx = {}) {
  const boundOpId = ctx && ctx.opId ? canonicalOpId(String(ctx.opId)) : "";
  const baseDir = ctx && ctx.dir === "encode" ? "encode" : (ctx && ctx.dir === "run" ? "run" : "decode");
  const baseInput = ctx && ctx.input != null ? String(ctx.input) : "";
  const baseParams = ctx && ctx.params && typeof ctx.params === "object" ? ctx.params : {};
  const baseRawBytes = toUint8(ctx && ctx.rawBytes);

  async function invokeOriginal(targetId, inputArg, paramsArg, dirArg, inheritCurrent) {
    if (_depthBox.current >= MAX_ORIG_DEPTH) {
      throw new Error(`H.orig: 嵌套调用深度超限（>${MAX_ORIG_DEPTH}）`);
    }
    _depthBox.current++;
    try {
      const op = await resolveOriginalOp(targetId);
      const wantDir = dirArg != null && dirArg !== ""
        ? String(dirArg)
        : (inheritCurrent ? baseDir : (typeof op.run === "function" ? "run" : (typeof op.encode === "function" ? "encode" : "decode")));

      let fn = null;
      if (dirArg != null && dirArg !== "") {
        fn = typeof op[wantDir] === "function" ? op[wantDir] : null;
        if (!fn) throw new Error(`H.orig: 算子 "${op.id}" 不支持方向 "${wantDir}"`);
      } else {
        fn = (wantDir === "encode" ? op.encode : (wantDir === "decode" ? op.decode : op.run))
          || op.run || op.encode || op.decode;
        if (typeof fn !== "function") throw new Error(`H.orig: 算子 "${op.id}" 无可执行入口`);
      }

      const mergedParams = {
        ...defaultParams(op),
        ...(inheritCurrent ? baseParams : {}),
        ...(paramsArg && typeof paramsArg === "object" ? paramsArg : {}),
      };

      let textIn;
      const argBytes = toUint8(inputArg);
      if (inputArg === undefined && inheritCurrent) {
        textIn = baseInput;
        if (baseRawBytes && !mergedParams.rawBytes) mergedParams.rawBytes = baseRawBytes;
      } else if (argBytes) {
        mergedParams.rawBytes = argBytes;
        textIn = bytesToHex(argBytes);
      } else {
        textIn = inputArg == null ? "" : String(inputArg);
        if (paramsArg && toUint8(paramsArg.rawBytes)) {
          mergedParams.rawBytes = toUint8(paramsArg.rawBytes);
        } else if (!inheritCurrent || inputArg !== undefined) {
          if (!(paramsArg && Object.prototype.hasOwnProperty.call(paramsArg, "rawBytes"))) {
            delete mergedParams.rawBytes;
          }
        }
      }

      return await Promise.resolve(fn(textIn, mergedParams));
    } finally {
      _depthBox.current--;
    }
  }

  function orig(inputArg, paramsArg, dirArg) {
    return invokeOriginal(boundOpId, inputArg, paramsArg, dirArg, true);
  }
  orig.encode = (inputArg, paramsArg) => invokeOriginal(boundOpId, inputArg, paramsArg, "encode", true);
  orig.decode = (inputArg, paramsArg) => invokeOriginal(boundOpId, inputArg, paramsArg, "decode", true);
  orig.run = (inputArg, paramsArg) => invokeOriginal(boundOpId, inputArg, paramsArg, "run", true);
  orig.call = (otherOpId, inputArg, paramsArg, dirArg) => invokeOriginal(otherOpId, inputArg, paramsArg, dirArg, false);
  Object.defineProperty(orig, "opId", { value: boundOpId, enumerable: true });
  return Object.freeze(orig);
}

export default { createOrigHelper };
