/*
 * i18n/index.js — 国际化核心（20 语言，自动识别 + 手动切换）。
 *
 * 职责：
 * 1. 启动读 navigator.language 匹配支持的语言前缀，命中则用，否则英文。
 * 2. localStorage['ebctf_locale'] 优先于自动判断（用户手动切过就记住）。
 * 3. t(key, ...args) 取文案，缺 key 回退 zh 再回退 key 本身（不白屏）；{0}{1} 占位符替换。
 * 4. setLocale/getLocale/onLocaleChange 供 UI 切换 + 订阅重渲染。
 * 5. <html lang> 与 <html dir> 随语言同步；RTL 语言（ar/he/fa/ur/ug）自动切右到左布局。
 * 6. 中国境内四门民族语言（bo/ug/za-Latn/mn-Mong）以中文为基底：英文占位自动换成中文，
 *    见 CN_BASE_LOCALES / applyCnBase。
 *
 * 加载策略：zh 静态打进主 bundle（默认语言零延迟）；en 与其余 18 语言按需 dynamic import
 * （不进主 bundle，切到才拉 en.js / locales/<code>.js，减小首屏体积）。en 在启动后空闲
 * 预热（warmEnglish）：双语对照注解（tBilingual）与英文界面几秒内就绪，不占首屏关键路径。
 *
 * 红线：core 算法层绝不 import 本模块（纯函数）。i18n 只在 ui / main 层用。
 * op 名/描述缺 key 时 main 层 fallback 到 registry 中文字面量，未翻译不白屏。
 */
import zh from "./zh.js";
import supZh from "./desc_supplement_zh.js";

// 语言元数据：name = 该语言自称（切换菜单直接显示）；dir = 文字方向。
export const LOCALE_META = {
  zh: { name: "中文", dir: "ltr" },
  en: { name: "English", dir: "ltr" },
  es: { name: "Español", dir: "ltr" },
  fr: { name: "Français", dir: "ltr" },
  de: { name: "Deutsch", dir: "ltr" },
  ja: { name: "日本語", dir: "ltr" },
  ko: { name: "한국어", dir: "ltr" },
  ru: { name: "Русский", dir: "ltr" },
  pt: { name: "Português", dir: "ltr" },
  hi: { name: "हिन्दी", dir: "ltr" },
  id: { name: "Bahasa Indonesia", dir: "ltr" },
  tr: { name: "Türkçe", dir: "ltr" },
  ar: { name: "العربية", dir: "rtl" },
  he: { name: "עברית", dir: "rtl" },
  fa: { name: "فارسی", dir: "rtl" },
  ur: { name: "اردو", dir: "rtl" },
  // ---- 新增民族语言 ----
  bo: { name: "藏语 བོད་ཡིག", dir: "ltr" },              // 藏文
  ug: { name: "维吾尔语 ئۇيغۇرچە", dir: "rtl" },           // 维吾尔文（阿拉伯字母，右到左）
  "za-Latn": { name: "壮语 Vahcuengh", dir: "ltr" },      // 壮文·拉丁版
  "mn-Mong": { name: "蒙古语 ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ", dir: "ltr" },  // 传统蒙文（人民币式横排）
};

// 已加载字典：zh 静态在册（合并 desc_supplement 高频 op 描述补充表——
// 修复：此前 supplement 文件无任何消费方，整批 op.*.desc 键是死键）。
// en 改为按需加载（_loadEn）：主 bundle 不再内联 240KB 英文表，saved-locale=en
// 的用户由 initLocale 首渲染前 await；zh 用户体验不受影响（tBilingual 在 en
// 就绪前退化为单语中文，warmEnglish 空闲预热后自动恢复双语注解）。
const DICTS = { zh: { ...zh, ...supZh } };
let _enMain = null; // 历史占位可能仍沿用被补充描述覆盖的主表值。
let _paramEn = null; // 英文参数词典（懒加载，覆盖全部核心 op 参数/选项/占位符）
async function _loadEn() {
  const [main, sup, pDict] = await Promise.all([
    import("./en.js"),
    import("./desc_supplement_en.js"),
    import("./paramDict.en.js").catch(() => null),
  ]);
  const enMain = main.default || {};
  _enMain = enMain;
  _paramEn = (pDict && pDict.default) || null;
  DICTS.en = { ...enMain, ...(sup.default || {}) };
  return DICTS.en;
}
// 语言文件在途 import 承诺缓存（防同一语言并发重复拉取）。
const _loading = {};
const STORE_KEY = "ebctf_locale";
const _listeners = new Set();

function detectLocale() {
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved && LOCALE_META[saved]) return saved;
  } catch { /* localStorage 不可用（隐私模式等）→ 走自动判断 */ }
  const nav = (navigator.language || navigator.userLanguage || "en").toLowerCase();
  // 按语言主标签（zh-CN → zh）匹配支持列表。
  const primary = nav.split("-")[0];
  return LOCALE_META[primary] ? primary : "en";
}

let _locale = detectLocale();

/** 当前语言的文字方向（'ltr' | 'rtl'）。 */
export function getDir() {
  return (LOCALE_META[_locale] && LOCALE_META[_locale].dir) || "ltr";
}

function syncHtmlLangDir() {
  try {
    document.documentElement.setAttribute("lang", _locale === "zh" ? "zh-CN" : _locale);
    document.documentElement.setAttribute("dir", getDir());
  } catch { /* 非浏览器环境（node 单测）忽略 */ }
}
syncHtmlLangDir();

/*
 * ---- 中国境内民族语言：以中文为基底 ----
 *
 * 这四门语言的现代科技术语，借词来源是**汉语**而不是英语。未翻译的条目回退英文会造成
 * 「藏文界面里冒出一串英文」的割裂感；回退中文则符合这些语言的实际使用习惯（本族语法框架 +
 * 汉语术语），也是这些地区用户真实的阅读预期。
 *
 * 触发条件：该语言的值与 en 表逐字相同 = 补翻时留的英文占位（不是真译文）→ 换成 zh 表的值。
 * 名称和描述均使用合并补充表后的最终值比较；中文须含汉字。
 * zh 与 en 本就相同的技术专名（Base64 / SHA-256 / AES）保持原样。
 *
 * 静态表同步中文基底；运行时同时保护以后新增的英文占位。
 * 补翻真译文后本逻辑自动让路（值 ≠ en 即跳过，不按字符集猜测壮文）。
 */
export const CN_BASE_LOCALES = new Set(["bo", "ug", "za-Latn", "mn-Mong"]);

/** 当前/指定语言是否以中文为回退基底（中文 + 四门中国民族语言）。 */
export function isCnBaseLocale(loc = _locale) {
  return loc === "zh" || CN_BASE_LOCALES.has(loc);
}

/** 缺键/仅双语数据源的权威回退语言码：中文与民族语言回退 zh，其余 15 门国际语言回退 en。 */
export function fallbackLocale(loc = _locale) {
  return isCnBaseLocale(loc) ? "zh" : "en";
}

async function applyCnBase(dict) {
  if (!dict) return 0;
  // 使用实际生效的英文/中文合并表，避免漏掉补充描述或回填过时主表。
  const en = DICTS.en || (await ensureLoaded("en")) || null;
  if (!en) return 0;
  let n = 0;
  for (const k of Object.keys(dict)) {
    if (dict[k] !== en[k] && dict[k] !== _enMain?.[k]) continue; // 已有真译文
    const z = DICTS.zh[k];
    if (typeof z !== "string" || z === en[k] || !/[\u4e00-\u9fff]/.test(z)) continue;
    dict[k] = z;
    n++;
  }
  return n;
}

/**
 * 确保某语言字典已加载。zh 立即返回；en 按需拉 en.js（含 supplement）；
 * 其余 dynamic import locales/<code>.js。拉取失败（文件缺失/网络错）返回 null，
 * 调用方回退英文，绝不白屏。
 * @returns {Promise<object|null>}
 */
export async function ensureLoaded(loc) {
  if (DICTS[loc]) return DICTS[loc];
  if (!LOCALE_META[loc]) return null;
  if (_loading[loc]) return _loading[loc];
  const load = loc === "en"
    ? _loadEn()
    : (CN_BASE_LOCALES.has(loc)
      ? import(`./locales/${loc}.js`).then(async (m) => {
          const dict = m.default || {};
          await applyCnBase(dict);
          return dict;
        })
      : Promise.all([
          import(`./locales/${loc}.js`),
          ensureLoaded("en").catch(() => null),
        ]).then(([m]) => m.default || {}));
  _loading[loc] = load
    .then((dict) => { DICTS[loc] = dict; return dict; })
    .catch((err) => { console.warn(`语言包 ${loc} 加载失败，回退 en`, err); return null; });
  return _loading[loc];
}

/**
 * 空闲预热英文表：启动关键路径走完后调用（main.js boot 尾）。en 不在主 bundle 里，
 * 双语对照注解（一键解码结果卡）与潜在英文界面靠这次预热在数秒内就绪；离线场景
 * 由 SW 资产缓存兜底。重复调用幂等（ensureLoaded 内有承诺缓存）。
 */
export function warmEnglish() {
  const idle = typeof requestIdleCallback === "function"
    ? requestIdleCallback
    : (cb) => setTimeout(cb, 1200);
  idle(() => { ensureLoaded("en"); });
}

/**
 * 启动引导：若持久化/自动判定的语言是懒加载语言（非 zh/en），先把它的字典拉进来
 * 再让 UI 首次渲染，避免首屏全回退 zh。main.js 启动早期 await 本函数。
 * 加载失败静默降级 en（_locale 回退），绝不阻塞启动。
 */
export async function initLocale() {
  if (DICTS[_locale]) return _locale;
  const dict = await ensureLoaded(_locale);
  if (!dict) {
    _locale = isCnBaseLocale(_locale) ? "zh" : "en";
    if (!DICTS[_locale]) await ensureLoaded(_locale);
    syncHtmlLangDir();
  }
  return _locale;
}

/** 当前语言码。 */
export function getLocale() {
  return _locale;
}

/** 支持的语言码列表（全部 20 个，含未加载的懒加载语言）。 */
export function locales() {
  return Object.keys(LOCALE_META);
}

/**
 * 切换语言：按需加载语言包 → 写 localStorage → 同步 <html lang/dir> → 触发订阅重渲染。
 * async：懒加载语言需 await；UI 切换处 await 后界面才带新文案重绘。
 * 竞态：每次合法选择递增意图序号；await 后仅最新意图可提交，旧的慢加载结果被丢弃。
 * 「重新选择当前语言」也递增序号以取消在途旧意图，但自身不改状态、不等待。
 */
let _localeIntent = 0;
export async function setLocale(loc) {
  if (!LOCALE_META[loc]) return;
  const intent = ++_localeIntent;
  if (loc === _locale) return; // 重新选择当前语言：取消待生效旧意图，保持现状
  const dict = await ensureLoaded(loc);
  if (!dict) return; // 加载失败保持原语言，不切到空表
  if (intent !== _localeIntent) return; // await 后仅最新选择可提交
  _locale = loc;
  try { localStorage.setItem(STORE_KEY, loc); } catch { /* 忽略 */ }
  syncHtmlLangDir();
  for (const cb of _listeners) {
    try { cb(loc); } catch { /* 单个订阅出错不影响其余 */ }
  }
}

/** 订阅语言变化，返回取消订阅函数。 */
export function onLocaleChange(cb) {
  _listeners.add(cb);
  return () => _listeners.delete(cb);
}

/**
 * 双语取值「中文 (English)」——仅供一键解码/穷举结果卡区用（对照原文与各解码器名
 * 中英并列一眼识别）。菜单/参数表等其余 UI 仍走 t 单语，不受影响。
 * - zh/en 两表都有该 key：返回 `中zh (英en)`；两值相同（纯专有名如 Base64）不重复括号。
 * - 只有一个表有：返回那个值。
 * - 都缺：回退 fallback（调用方传 registry name）或 key 本身。
 */
export function tBilingual(key, fallback) {
  const z = DICTS.zh && DICTS.zh[key];
  const e = DICTS.en && DICTS.en[key];
  if (z == null && e == null) return fallback != null ? fallback : key;
  if (z == null) return e;
  if (e == null) return z;
 // 归一化比较：去空白后相同 → 纯专有名词，不重复
  if (String(z).replace(/\s+/g, "") === String(e).replace(/\s+/g, "")) return z;
 // en 自带括号（如 "Chinese Remainder Theorem (CRT)"、"Tianshu (Heavenly Scripture)"）→
 // 拍平成破折号，避免嵌套括号 "((...))"。外层统一用一对括号包裹英文。
  const eFlat = String(e).includes("(")
    ? String(e).replace(/\s*\(\s*/g, " – ").replace(/\s*\)\s*/g, "").trim()
    : String(e);
  return `${z} (${eFlat})`;
}

/**
 * 运行时并入多语言文案（插件用）。dicts 形如 { zh:{key:val}, en:{...}, ja:{...} }
 * 逐语言合并进对应表；已有 key 默认不覆盖（overwrite=true 才覆盖），避免插件误改内置文案。
 * 新语言码（如插件带来的 ja/fr）自动登记到 locales，语言切换菜单随之出现。
 * @param {Record<string, Record<string,string>>} dicts 多语言字典
 * @param {boolean} [overwrite=false] 是否覆盖已有 key
 * @returns {number} 实际写入的 key 总数
 */
const _mergedOwnKeys = new WeakMap();

export function mergeDict(dicts, overwrite = false) {
  if (!dicts || typeof dicts !== "object") return 0;
  let n = 0;
  const ownByLoc = {};
  for (const [loc, dict] of Object.entries(dicts)) {
    if (!dict || typeof dict !== "object") continue;
    const target = DICTS[loc] || (DICTS[loc] = {});
    const added = new Set();
    for (const [k, v] of Object.entries(dict)) {
      if (!overwrite && target[k] != null) continue;
      target[k] = v;
      added.add(k);
      n++;
    }
    if (added.size) ownByLoc[loc] = added;
  }
  _mergedOwnKeys.set(dicts, ownByLoc);
  return n;
}

/**
 * 撤销 mergeDict（插件卸载用）。仅删除当初由该 dicts 实际新写入的 key，
 * 绝不误删主项目内置文案（如插件字典中含已有 `op.base64.name`）。
 * @param {Record<string, Record<string,string>>} dicts 当初 mergeDict 传入的字典
 */
export function unmergeDict(dicts) {
  if (!dicts || typeof dicts !== "object") return;
  const tracked = _mergedOwnKeys.get(dicts);
  if (tracked) {
    for (const [loc, keys] of Object.entries(tracked)) {
      const target = DICTS[loc];
      if (!target) continue;
      for (const k of keys) delete target[k];
    }
    _mergedOwnKeys.delete(dicts);
    return;
  }
  for (const [loc, dict] of Object.entries(dicts)) {
    const target = DICTS[loc];
    if (!target || !dict) continue;
    for (const [k, v] of Object.entries(dict)) {
      if (target[k] === v) delete target[k];
    }
  }
}

/**
 * 取文案。缺 key 时按基底规则兜底：
 * - 中文与四门中国民族语言：当前字典 → zh → en → key；
 * - 其余 15 门国际语言：当前字典 → en → zh → key（避免国际界面泄漏中文）。
 * {0}{1}… 占位符按 args 顺序替换。
 */
export function t(key, ...args) {
  const dict = DICTS[_locale] || {};
  let s = dict[key];
  if (s == null) {
    if (isCnBaseLocale(_locale)) {
      s = (DICTS.zh && DICTS.zh[key]) != null ? DICTS.zh[key]
        : (DICTS.en && DICTS.en[key]) != null ? DICTS.en[key] : key;
    } else {
      s = (DICTS.en && DICTS.en[key]) != null ? DICTS.en[key]
        : (DICTS.zh && DICTS.zh[key]) != null ? DICTS.zh[key] : key;
    }
  }
  if (args.length) {
    s = String(s).replace(/\{(\d+)\}/g, (m, i) => (args[i] != null ? args[i] : m));
  }
  return s;
}

// 高频共用参数/选项中文原串 → 20 语言正式键（各语言原生译文优先，未命中再回退 paramDict.en.js）
const COMMON_PARAM_KEYS = {
  "模式": "param.common.mode",
  "密钥": "param.common.key",
  "密钥编码": "param.common.keyEnc",
  "IV 编码": "param.common.ivEnc",
  "输入编码": "param.common.inputEnc",
  "输出编码": "param.common.outputEnc",
  "密文编码": "param.common.cipherEnc",
  "明文编码": "param.common.plainEnc",
  "输入格式": "param.common.inputFmt",
  "输出格式": "param.common.outputFmt",
  "格式": "param.common.format",
  "参数集": "param.common.paramSet",
  "算法": "param.common.algorithm",
  "方向": "param.common.direction",
  "变体": "param.common.variant",
  "分隔符": "param.common.delimiter",
  "自定义码表": "param.common.customAlphabet",
  "字母表": "param.common.alphabet",
  "字符集": "param.common.charset",
  "载体文本": "param.common.carrierText",
  "输出位数": "param.common.outputBits",
  "输出字节数": "param.common.outputBytes",
  "字节表示": "param.common.byteRepr",
  "公钥指数 e": "param.common.pubExpE",
  "模数 n": "param.common.modulusN",
  "密钥 (hex)": "param.common.keyHex",
  "填充（ECB/CBC 用；流模式忽略）": "param.common.paddingBlock",
  "输入编码（文本输入时）": "param.common.inputEncText",
  "解码时移除非字母表字符": "param.common.stripNonAlpha",
  "补齐 =（关闭即无 padding，如 JWT）": "param.common.padEquals",
  "严格模式（解码遇非字母表字符即报错）": "param.common.strictMode",
  "显示所有 Base64 偏移": "param.common.showB64Offsets",
  "偏移展示：字母表": "param.common.offsetAlpha",
  "偏移展示：标注可变/填充字符": "param.common.offsetMarkPad",
  "UTF-8 文本": "param.common.optUtf8",
  "自动（hex/base64/UTF-8）": "param.common.optAutoHexB64Utf8",
  "自动（hex/base64）": "param.common.optAutoHexB64",
  "自动识别": "param.common.optAutoDetect",
  "自动": "param.common.optAuto",
  "PKCS#7（末字节=填充长度）": "param.common.optPkcs7",
  "NoPadding（要求块对齐）": "param.common.optNoPad",
  "Zero（0x00 补齐，不可逆）": "param.common.optZeroPad",
  "ISO 10126（随机字节 + 末字节长度）": "param.common.optIso10126",
  "ANSI X9.23（0x00… + 末字节长度）": "param.common.optAnsiX923",
  "Hex 十六进制": "param.common.optHexLabel",
  "十六进制": "param.common.optHex",
  "十进制": "param.common.optDec",
  "二进制": "param.common.optBin",
  "八进制": "param.common.optOct",
  "空格": "param.common.optSpace",
  "逗号": "param.common.optComma",
  "分号": "param.common.optSemicolon",
  "冒号": "param.common.optColon",
  "换行": "param.common.optNewline",
  "无": "param.common.optNone",
  "Hex（默认，安全可往返）": "param.common.optHexSafe",
  "Latin-1 二进制串（每字节一字符）": "param.common.optLatin1",
  "自动（仅 decode：偶数 hex 否则 latin1）": "param.common.optAutoDecodeHexLatin1",
  "编码": "param.common.optEncode",
  "解码": "param.common.optDecode",
  "加密": "param.common.optEncrypt",
  "解密": "param.common.optDecrypt",
};

const _CJK_RE = /[\u4e00-\u9fff]/;

function _resolveParamExact(trimmed) {
  const ck = COMMON_PARAM_KEYS[trimmed];
  if (ck) {
    const dict = DICTS[_locale];
    if (dict && dict[ck] != null) return dict[ck];
    if (!isCnBaseLocale(_locale) && DICTS.en && DICTS.en[ck] != null) return DICTS.en[ck];
  }
  if (!isCnBaseLocale(_locale) && _paramEn && _paramEn[trimmed] != null) {
    return _paramEn[trimmed];
  }
  return null;
}

/**
 * 本地化 core 层声明的算法参数标签 / 选项 / 占位符 / 提示文本：
 * - zh：原样返回（零开销）；
 * - 4 门民族语言：命中高频共用参数键时返回本族译文，其余保持中文基底；
 * - en 与其余 14 门国际语言：优先当前语言高频共用键 → 完整英文参数词典 paramDict.en.js →
 *   括号/分隔符组合式兜底（支持未登记的新增或插件参数）。
 */
export function tParam(raw) {
  if (raw == null || typeof raw !== "string") return raw == null ? "" : String(raw);
  if (_locale === "zh" || !raw || !_CJK_RE.test(raw)) return raw;
  const trimmed = raw.trim();
  const exact = _resolveParamExact(trimmed);
  if (exact != null) return exact;
  if (isCnBaseLocale(_locale)) return raw;
  // 组合式兜底：拆分外层括号 "主体（说明）" 或 "主体 (说明)"
  const paren = /^([^（(]+?)\s*[（(]([^）)]+)[）)]$/.exec(trimmed);
  if (paren) {
    const head = _resolveParamExact(paren[1].trim());
    const tail = _resolveParamExact(paren[2].trim());
    if (head && tail) return `${head} (${tail})`;
    if (head) return `${head} (${paren[2].trim()})`;
    if (tail) return `${paren[1].trim()} (${tail})`;
  }
  // 组合式兜底：拆分 "A / B" 或 "A：B"
  if (trimmed.includes(" / ")) {
    const parts = trimmed.split(" / ");
    const mapped = parts.map((p) => _resolveParamExact(p.trim()) || p.trim());
    if (mapped.some((m, i) => m !== parts[i].trim())) return mapped.join(" / ");
  }
  if (trimmed.includes("：")) {
    const idx = trimmed.indexOf("：");
    const left = trimmed.slice(0, idx).trim();
    const right = trimmed.slice(idx + 1).trim();
    const ml = _resolveParamExact(left);
    const mr = _resolveParamExact(right);
    if (ml || mr) return `${ml || left}: ${mr || right}`;
  }
  return raw;
}

/**
 * 各语言界面文案覆盖率（相对 zh 权威表的键集合），供关于页「语言支持」区块展示。
 * 每次打开关于页实时计算：新增文案键后百分比自动跟随，无需手工维护
 * （恒烈 2026-10-12 要求：关于页备注各语言翻译百分比，每个版本都要做）。
 * 返回按 LOCALE_META 声明顺序的 [{ loc, name, dir, pct }]；某语言加载失败按 0% 计。
 */
export async function localeCoverage() {
  const base = new Set(Object.keys(DICTS.zh || {}));
  const out = [];
  for (const loc of Object.keys(LOCALE_META)) {
    let dict = DICTS[loc];
    if (!dict) {
      try { dict = await ensureLoaded(loc); } catch { dict = null; }
    }
    let hit = 0;
    if (dict && base.size) {
      for (const k of base) if (k in dict) hit++;
    }
    out.push({
      loc,
      name: LOCALE_META[loc].name,
      dir: LOCALE_META[loc].dir,
      pct: base.size ? Math.round((hit / base.size) * 1000) / 10 : 0,
      count: hit,
      total: base.size,
    });
  }
  return out;
}
