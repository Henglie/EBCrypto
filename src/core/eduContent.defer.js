/*
 * eduContent.defer.js — 科普数据懒加载门面。
 *
 * 为什么存在：eduContent.js 静态聚合 zh 科普分片，被主入口静态 import 后会进入
 * 首屏关键路径。本门面把聚合模块改为浏览器首屏完成（window.load）后的闲时动态
 * import（非浏览器 / 测试直调环境仍走立即闲时加载），模块就绪前 getEduSync()
 * 返回 undefined（科普卡不渲染）、eduAliasesSync() 返回 null 或已注册扩展别名，
 * 就绪后由消费方补渲/清缓存重建。
 *
 * 契约：
 * - eduContentReady(): Promise<module> —— 聚合模块就绪（含失败回落：import
 *   失败时保持 _mod=null，消费方退化到无科普/无别名行为，不崩）。
 * - getEduSync(opId, locale) / eduAliasesSync(): 同步直取，未就绪返回
 *   undefined / null；行为与 eduContent.js 的 getEdu/eduAliases 就绪后一致。
 * - registerEduEn(d): 转发英文科普层注册（保持 en 侧既有接入方式可用）。
 *
 * 红线：纯前端零外发；不改变 eduContent.js 数据与 API 本体。
 */
import { OPS, getOp } from './registry.js';
import { operationEducation, operationEducationAliases } from './operationEducation.js';

let _mod = null;
let _aliases = null;
let _resolveReady = null;
let _loadStarted = false;
let _cachedResult = undefined;
let _cachedMod = null;
let _cachedOpsLen = -1;
let _cachedEduOps = null;
const _ready = new Promise((res) => { _resolveReady = res; });

function loadEduModule() {
  if (_loadStarted) return;
  _loadStarted = true;
  import("./eduContent.js")
    .then((m) => {
      _mod = m;
      _cachedResult = undefined;
      _resolveReady(m);
    })
    .catch((e) => {
      console.warn("[edu] 科普数据懒加载失败（本次会话无科普卡/搜索别名）：", e);
      _resolveReady(null);
    });
}

// 浏览器环境下将闲时预取延后至首屏 load 完成后，避免 200+ 科普分片与首屏关键资源抢连接；
// Node / Worker / 已完成 load 的会话保留即时闲时加载契约。
{
  const scheduleIdle = () => {
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(loadEduModule, { timeout: 2000 });
    } else {
      setTimeout(loadEduModule, 200);
    }
  };
  const deferToWindowLoad = typeof globalThis !== "undefined"
    && typeof globalThis.addEventListener === "function"
    && typeof globalThis.document === "object"
    && globalThis.document !== null
    && typeof globalThis.document.readyState === "string"
    && globalThis.document.readyState !== "complete";
  if (deferToWindowLoad) {
    globalThis.addEventListener("load", scheduleIdle, { once: true });
  } else {
    scheduleIdle();
  }
}

export function eduContentReady() {
  return _ready;
}

export function getEduSync(opId, locale) {
  return operationEducation(getOp(opId), locale) || (_mod ? _mod.getEdu(opId, locale) : undefined);
}

export function eduAliasesSync() {
  const len = OPS.length;
  if (_cachedResult !== undefined && _cachedMod === _mod && _cachedOpsLen === len && _cachedEduOps) {
    let same = true;
    let idx = 0;
    for (let i = 0; i < len; i++) {
      const op = OPS[i];
      const edu = op && op.education;
      if (edu) {
        if (idx >= _cachedEduOps.length || _cachedEduOps[idx].op !== op || _cachedEduOps[idx].edu !== edu) {
          same = false;
          break;
        }
        idx++;
      }
    }
    if (same && idx === _cachedEduOps.length) return _cachedResult;
  }

  const eduOps = [];
  for (let i = 0; i < len; i++) {
    const op = OPS[i];
    if (op && op.education) eduOps.push({ op, edu: op.education });
  }
  const registered = eduOps.length ? operationEducationAliases(OPS) : {};
  let result;
  if (!_mod) {
    result = Object.keys(registered).length ? registered : null;
  } else {
    const base = _aliases || (_aliases = _mod.eduAliases());
    result = Object.keys(registered).length ? { ...base, ...registered } : base;
  }
  _cachedMod = _mod;
  _cachedOpsLen = len;
  _cachedEduOps = eduOps;
  _cachedResult = result;
  return result;
}

export function registerEduEn(enData) {
  return _ready.then((m) => (m ? m.registerEduEn(enData) : undefined));
}
