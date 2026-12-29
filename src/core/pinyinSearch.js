/*
 * pinyinSearch.js — 拼音全拼/首字母搜索兼容层（产品负责人示例「ksmm=凯撒密码」）。
 *
 * 通用机制（非逐 op 硬编码）：对 op 中文名与含中文的别名逐字查 pinyinTable.js
 * （GB2312 全量 + 项目文本增补字；每字至多 2 个常见读音，ü 归一为 v），
 * 生成「全拼连串 + 首字母连串」的常见组合（多音字组合展开、封顶防爆炸），
 * 返回给 main.js buildSearchIndex 并入 hay —— ksmm / ksm m / kaisaimima 均可命中凯撒密码。
 *
 * 双轨约束：aka 数组只存真实别名；本层派生的拼音序列不入 aka，不污染别名数据。
 * 零外发零依赖；非中文输入串返回 null（英文界面/英文别名零开销）。
 * 数据表惰性解析一次（Map 缓存）；索引重建（切语言）只重算变体，表不重读。
 */
import { PINYIN_CHARS, PINYIN_READ } from "./pinyinTable.js";

const HAN_MIN = 0x4e00;
const HAN_MAX = 0x9fa0;
let _table = null;
function lookupTable() {
  if (_table) return _table;
  const arr = new Array(HAN_MAX - HAN_MIN + 1);
  const reads = PINYIN_READ.split(" ");
  for (let i = 0; i < PINYIN_CHARS.length; i++) {
    const r = reads[i];
    if (!r) continue;
    const idx = PINYIN_CHARS.charCodeAt(i) - HAN_MIN;
    arr[idx] = r.indexOf(",") === -1 ? r : r.split(",");
  }
  _table = arr;
  return arr;
}

const MAX_COMBOS = 8; // 多音字组合封顶：超出后其余字只取首选音，防长串组合爆炸
const HAS_HAN_RE = /[\u4e00-\u9fa0]/;
const _keysCache = new Map();
const MAX_KEYS_CACHE = 24000;

// 单串 → 拼音键数组（全拼 + 首字母，去重）；无汉字返回 null
function keysOf(text) {
  if (!text || !HAS_HAN_RE.test(text)) return null;
  const cached = _keysCache.get(text);
  if (cached !== undefined) return cached;
  const table = lookupTable();
  let hasCJK = false;
  let hasPoly = false;
  let full = "";
  let init = "";
  let seq = null;
  const len = text.length;
  for (let i = 0; i < len; i++) {
    const code = text.charCodeAt(i);
    if (code >= HAN_MIN && code <= HAN_MAX) {
      const hit = table[code - HAN_MIN];
      if (hit) {
        hasCJK = true;
        if (typeof hit === "string") {
          if (hasPoly) seq.push(hit);
          else { full += hit; init += hit[0]; }
        } else {
          if (!hasPoly) {
            hasPoly = true;
            seq = full ? [full, init, hit] : [hit];
          } else {
            seq.push(hit);
          }
        }
      }
    } else if ((code >= 48 && code <= 57) || (code >= 97 && code <= 122)) {
      const ch = text[i];
      if (hasPoly) seq.push(ch);
      else { full += ch; init += ch; }
    } else if (code >= 65 && code <= 90) {
      const ch = String.fromCharCode(code + 32);
      if (hasPoly) seq.push(ch);
      else { full += ch; init += ch; }
    }
    // 空格/标点/符号跳过：避免把「·」「（」等拼进键里，中英段自然连拼
  }
  if (!hasCJK) {
    if (_keysCache.size >= MAX_KEYS_CACHE) _keysCache.clear();
    _keysCache.set(text, null);
    return null;
  }
  let arr;
  if (!hasPoly) {
    arr = full === init ? [full] : [full, init];
  } else {
    let fulls = [full ? seq[0] : ""];
    let inits = [full ? seq[1] : ""];
    const start = full ? 2 : 0;
    for (let i = start; i < seq.length; i++) {
      const readings = seq[i];
      if (typeof readings === "string") {
        const r0 = readings[0];
        for (let j = 0; j < fulls.length; j++) {
          fulls[j] += readings;
          inits[j] += r0;
        }
        continue;
      }
      if (fulls.length * readings.length > MAX_COMBOS) {
        const r = readings[0];
        const r0 = r[0];
        for (let j = 0; j < fulls.length; j++) {
          fulls[j] += r;
          inits[j] += r0;
        }
        continue;
      }
      const nextFulls = [];
      const nextInits = [];
      for (let j = 0; j < fulls.length; j++) {
        const pf = fulls[j];
        const pi = inits[j];
        for (let k = 0; k < readings.length; k++) {
          const r = readings[k];
          nextFulls.push(pf + r);
          nextInits.push(pi + r[0]);
        }
      }
      fulls = nextFulls;
      inits = nextInits;
    }
    const out = new Set();
    for (let i = 0; i < fulls.length; i++) {
      out.add(fulls[i]);                       // 全拼连串
      out.add(inits[i]);                       // 首字母连串
    }
    arr = [...out];
  }
  if (_keysCache.size >= MAX_KEYS_CACHE) _keysCache.clear();
  _keysCache.set(text, arr);
  return arr;
}

/** op 中文名 + 别名数组 → 并入搜索 hay 的拼音键全集（无中文则为 []）。 */
export function pinyinKeys(name, akas) {
  const seen = new Set();
  const push = (keys) => {
    if (!keys) return;
    for (let i = 0; i < keys.length; i++) seen.add(keys[i]);
  };
  push(keysOf(String(name)));
  if (Array.isArray(akas)) {
    for (let i = 0; i < akas.length; i++) push(keysOf(String(akas[i])));
  }
  return [...seen];
}
