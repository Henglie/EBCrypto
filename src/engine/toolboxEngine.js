/*
 * toolboxEngine.js — Zero-framework, zero-DOM, zero-UI, zero-font headless engine.
 *
 * Strictly separates computation, registry, search, execution, smart-decode,
 * GM compliance, recipe pipelines, batch CSV, and i18n from every visual layer.
 * Any frontend (Official Telegram UI, Ultra-Minimal Native UI, HarmonyOS, CLI)
 * binds exclusively to this contract without coupling to src/core internals.
 */

import "../core/opStubs.js";
import {
  CATEGORIES,
  OPS,
  opsByCat,
  getOp,
  register,
  defaultParams,
  familyGroup,
  FAMILY_NAMES,
  inferIoMode,
  canonicalOpId,
  setParamLabelTranslator,
} from "../core/registry.js";
import { ensureOp, ensureCat, ensureAll, preloadIdle, lazyStats } from "../core/lazyCore.js";
import { getRelatedOps } from "../core/relatedOps.js";
import {
  operationMetadata,
  operationTags,
  operationActionLabelKey,
  operationVerbLabelKey,
  operationDirections,
} from "../core/operationMetadata.js";
import {
  COMMON_IO_VIEWS,
  ioPresentationDeclaration,
  ioPresentationRule,
  ioPresentationExtraViews,
  ioParameterViewOwned,
} from "../core/ioPresentation.js";
import {
  CHARSETS,
  VIEWS,
  detectBom,
  decodeText,
  encodeText,
  bytesToView,
  viewToBytes,
  normalizeCharset,
  normalizeBitOrder,
} from "../core/ioCoding.js";
import {
  bytesToHex,
  hexToBytes,
  bytesToB64,
  b64ToBytes,
  decodeUtf8Lossless,
} from "../core/bytesIo.js";
import {
  isResultSecretOp,
  sanitizeReport,
  sanitizeDraftRecord,
  migrateDraftRecord,
  filterParams,
  isSensitiveParamKey,
  isSensitiveFieldArea,
  opIdFromDraftId,
  policyVersion,
  SECRET_INPUT_OPS,
  SENSITIVE_PARAM_LIST,
  SENSITIVE_FIELD_LIST,
} from "../core/secretPolicy.js";
import {
  productFileEntries,
  PRODUCT_INLINE_MAX_BYTES,
  IMAGE_PREVIEW_MAX_BYTES,
  IMAGE_PREVIEW_MAX_COUNT,
  planDataUrlMedia,
  resolveImageMime,
  imagePreviewPlan,
} from "../core/productResult.js";
import { classifyResult } from "../core/resultTypes.js";
import { productExecutionStatus, productWarnings } from "../core/productStatus.js";
import { BATCH_TASK_OPS, BATCH_TASK_LIMITS } from "../core/batchTaskContract.js";
import { schemaForOp as csvSchemaForOp } from "../core/batchCsvSchema.js";
import { fieldFileImport } from "../core/objectInputContract.js";
import { activeFieldsForDirection, normalizeInput, legacyInvocation, inputBytes } from "../core/inputContract.js";
import { withLimitContext, setLimitMessageBuilder } from "../core/limitGuard.js";
import { isProtectedSmOp, ensureSmModuleReady, getSmModuleStatus } from "../core/smModuleGate.js";
import { isExplicitRunOp, explicitRunHint, isLazyRunOp, lazyRunHint } from "../core/explicitRun.js";
import { opUsesRandom, opExternalRand, externalRandLib } from "../core/randOps.js";
import {
  RAND_MODES,
  warmupServer,
  randomBytes,
  systemBytes,
  getRandConfig,
  setRandConfig,
  onRandConfigChange,
  isServerReady,
} from "../core/randSource.js";
import { pinyinKeys } from "../core/pinyinSearch.js";
import { PINYIN_CHARS, PINYIN_READ } from "../core/pinyinTable.js";
import { synonymsOf, expandAliases, SYNONYM_GROUPS as CORE_SYNONYM_GROUPS } from "../core/searchSynonyms.js";
import {
  PARAMETER_FILE_LIMIT,
  decodeParameterFile,
  parameterFilePolicy,
} from "../core/parameterFile.js";
import {
  STRENGTH_LEVELS,
  STRENGTH_PRESETS,
  SCOPES,
  BRUTE_OPS,
  resolveDecodeConfig,
  loadLastConfig,
  saveLastConfig,
  listProfiles,
  loadProfile,
  saveProfile,
  deleteProfile,
  defaultScopeConfig,
  opPoolByCat,
  opsForLevel,
  normalizeScopeBundle,
} from "../core/decodeProfile.js";
import {
  loadTargetConfig,
  saveTargetConfig,
  defaultTargetConfig,
  compileTarget,
} from "../core/magic/signals.js";
import { runOpOffThread, cancelOpRun, forceCancelOpRun, opRunBusy } from "../core/opRunClient.js";
import {
  quickConv as viewsQuickConv,
  inspect as viewsInspect,
  codeImg as viewsCodeImg,
  special as viewsSpecial,
  recipe as viewsRecipe,
  extraPlugins as viewsPlugins,
  eduAssets as viewsEduAssets,
  headlessNodeview,
  CROSS_LISTED_BY_CAT,
} from "./views.js";
import { eduContentReady, getEduSync, eduAliasesSync } from "../core/eduContent.defer.js";
import { CTF_HOT, CTF_HOT_META } from "../core/ctfPresets.js";
import { runMagic, cancelMagic, pauseMagic, resumeMagic } from "../core/magic/magicClient.js";
import { magicDecode } from "../core/magic/magic.js";
import { literalMatcher, groupSingleCandidates } from "../core/magic/smartCandidates.js";
import {
  buildTemplate as csvBuildTemplate,
  tasksFromCsv as csvTasksFromCsv,
} from "../core/batchCsv.js";
import {
  resultsToCsv as csvResultsToCsv,
  resultsToJson as csvResultsToJson,
  collectArtifacts as csvCollectArtifacts,
  artifactsToZipEntries as csvArtifactsToZipEntries,
} from "../core/batchTaskExport.js";
import { createBatchTaskRunner } from "../core/batchTaskRunner.js";
import {
  planBatch,
  runBatch,
  buildZip,
  makeCancelToken,
} from "../core/batchRun.js";
import { createFileBatchRunner } from "../core/fileBatchRunner.js";
import { fileBatchArtifacts, normalizeFileBatchProduct } from "../core/fileBatchProducts.js";
import { APP_VERSION } from "../core/version.js";
import {
  loadLicense,
  OPENSOURCE_LICENSE,
  licensePublicKeyFingerprint,
} from "../core/license.js";
import { resolveLicenseBranding } from "../core/licenseBranding.js";
import { displayAppName, LOCAL_QUOTE, showLocalQuote } from "../core/branding.js";
import { FOUNDER_CONTRIBUTOR, OTHER_CONTRIBUTORS } from "../core/contributors.js";
import { bridgeHealth } from "../core/localBridge.js";
import { getCustomImpl, listEnabledOpIds } from "../core/customImplStore.js";
import { runCustomWithTimeout } from "../core/customImplClient.js";
import {
  t,
  tBilingual,
  tParam,
  getLocale,
  setLocale,
  locales,
  localeCoverage,
  onLocaleChange,
  initLocale,
  warmEnglish,
  getDir,
  LOCALE_META,
  CN_BASE_LOCALES,
  isCnBaseLocale,
  fallbackLocale,
} from "../i18n/index.js";

const TE = new TextEncoder();
const TD_LOSSY = new TextDecoder("utf-8", { fatal: false });

// Pure search synonym groups (zero DOM/UI imports)
const SYNONYM_GROUPS = [
  ["图像", "图片", "照片", "截图", "image", "photo", "picture", "img", "png", "jpg"],
  ["音频", "声音", "音乐", "录音", "audio", "sound", "wav", "mp3"],
  ["编码", "转码", "encode", "encoding", "transcode"],
  ["解码", "译码", "还原", "decode"],
  ["加密", "密文", "密码", "cipher", "encrypt", "crypto"],
  ["解密", "破译", "decrypt", "decipher"],
  ["哈希", "摘要", "散列", "杂凑", "hash", "digest"],
  ["签名", "验签", "sign", "verify", "signature"],
  ["压缩", "解压", "归档", "compress", "zip", "gzip", "archive"],
  ["隐写", "藏密", "水印", "stego", "steganography", "watermark"],
  ["二维码", "条码", "qr", "barcode"],
  ["进制", "基数", "数制", "radix", "hex", "binary", "octal"],
  ["国密", "商密", "sm2", "sm3", "sm4", "sm9", "zuc", "gm"],
  ["证书", "签章", "ofd", "x509", "pem", "der", "asn1", "ocsp", "crl", "cms", "pkcs"],
  ["后量子", "格密码", "pqc", "lattice", "ml-kem", "ml-dsa", "kyber", "dilithium", "falcon", "ntru"],
  ["古典", "凯撒", "维吉尼亚", "摩斯", "栅栏", "classic", "caesar", "vigenere", "morse"],
];

let _initialized = false;
let _eduEnPromise = null;
let _licenseCache = null;

function safeStr(v) {
  return v == null ? "" : String(v);
}

/** Category display name in current locale. */
export function catName(cat) {
  if (!cat) return "";
  const id = typeof cat === "string" ? cat : cat.id;
  const fallback = typeof cat === "string" ? cat : cat.name;
  const k = "cat." + id;
  const s = t(k);
  return s === k ? fallback : s;
}

/** Operation display name in current locale. */
export function opName(op) {
  if (!op) return "";
  const k = "op." + op.id + ".name";
  const s = t(k);
  return s === k ? op.name : s;
}

/** Operation bilingual display name (Chinese + English). */
export function opNameBi(op) {
  if (!op) return "";
  return tBilingual("op." + op.id + ".name", op.name);
}

/** Operation description in current locale. */
export function opDesc(op) {
  if (!op) return "";
  const k = "op." + op.id + ".desc";
  const s = t(k);
  return s === k ? safeStr(op.desc) : s;
}

/** Action label text for a direction using operationMetadata v1. */
export function actionLabel(op, direction, params = {}) {
  const key = operationActionLabelKey(op, direction, params);
  if (key) {
    const tr = t(key);
    if (tr !== key) return tr;
  }
  const zh = isCnBaseLocale(getLocale());
  if (direction === "encode") return zh ? "编码" : "Encode";
  if (direction === "decode") return zh ? "解码" : "Decode";
  return zh ? "执行" : "Run";
}

/** Ensure English EDU fragments are loaded when non-zh locale is active. */
export async function ensureEduEn() {
  if (!_eduEnPromise) {
    _eduEnPromise = import("../core/eduContent.en.js").catch(() => null);
  }
  return _eduEnPromise;
}

/** Initialize engine: i18n, explicit param label translator, limit message builder, license metadata. */
export async function initEngine() {
  setParamLabelTranslator(t);
  setLimitMessageBuilder(({ kind, label, actual, soft, hard, unit }) => {
    const key = kind === "hard" ? "ui.limit.hard"
      : kind === "notice" ? "ui.limit.softNotice"
        : "ui.limit.softConfirm";
    const s = t(key, label, actual, unit, soft, hard);
    return s === key ? null : s;
  });
  if (!_initialized) {
    _initialized = true;
    // Register virtual symmetric brute-force op (matches src/main.js)
    if (!getOp("cryptoTryAll")) {
      register({
        id: "cryptoTryAll",
        cat: "crypto",
        name: "密钥+密文一键尝试",
        desc: "给定密文+密钥(+IV)，自动尝试所有 AES/SM4/DES/3DES/RC4/XOR/Fernet/Rabbit 适用模式与编码组合（尝试所有对称解密），用目标特征或可打印率+熵打分",
        params: [],
        run: async () => "",
      });
    }
    try {
      await initLocale();
    } catch { /* Node or restricted storage */ }
    try {
      warmEnglish();
    } catch { /* ignore */ }
    if (!isCnBaseLocale(getLocale())) {
      ensureEduEn();
    }
  }
  if (!_licenseCache) {
    try {
      _licenseCache = await loadLicense();
    } catch {
      _licenseCache = OPENSOURCE_LICENSE;
    }
  }
  const branding = resolveLicenseBranding(_licenseCache || OPENSOURCE_LICENSE);
  return {
    version: APP_VERSION,
    locale: getLocale(),
    dir: getDir(),
    license: _licenseCache,
    branding,
    appName: displayAppName(getLocale(), _licenseCache),
    opCount: OPS.length,
    categoryCount: CATEGORIES.length,
  };
}

/** Return full declarative specification for rendering any operation workbench. */
export function getOpViewSpec(opOrId, params = {}) {
  const op = typeof opOrId === "string" ? getOp(opOrId) : opOrId;
  if (!op) return null;
  const mergedParams = { ...defaultParams(op), ...(params || {}) };
  const meta = operationMetadata(op, mergedParams);
  const dirs = operationDirections(op);
  const directions = dirs.map((direction) => {
    const entry = meta.actions.find((a) => a.direction === direction);
    return {
      direction,
      verb: entry?.verb || direction,
      labelKey: operationActionLabelKey(op, direction, mergedParams),
      label: actionLabel(op, direction, mergedParams),
    };
  });
  const defaultDir = dirs.includes("run")
    ? "run"
    : dirs.includes("encode")
      ? "encode"
      : dirs[0] || "run";

  const ioDecl = ioPresentationDeclaration(op);
  const IN_ENC_PARAM_RE = /^(inputEnc|inputType|inputMode|msgMode|msgEnc|inputFormat|contentEnc|inEnc|inFormat|encodingIn|srcEnc)$/i;
  const OUT_ENC_PARAM_RE = /^(outEnc|outputEnc|outputFormat|outFormat|encodingOut|dstEnc)$/i;
  const paramSpecs = (op.params || []).map((p) => {
    const hiddenByIoView = ioParameterViewOwned(op, p.key) === true;
    const sensitive = Boolean(p.sensitive || p.type === "password" || isSensitiveParamKey(op.id, p.key));
    const options = Array.isArray(p.options)
      ? p.options.map((opt) =>
          typeof opt === "object" && opt !== null
            ? { value: opt.value, label: opt.labelKey && t(opt.labelKey) !== opt.labelKey ? t(opt.labelKey) : tParam(opt.label ?? opt.value) }
            : { value: opt, label: tParam(String(opt)) }
        )
      : null;
    const resolvedLabel = p.labelKey ? (t(p.labelKey) !== p.labelKey ? t(p.labelKey) : tParam(p.label || p.key)) : tParam(p.label || p.key);
    const resolvedPlaceholder = p.placeholderKey
      ? (t(p.placeholderKey) !== p.placeholderKey ? t(p.placeholderKey) : tParam(p.placeholder || ""))
      : (p.placeholder ? tParam(p.placeholder) : "");
    let filePolicy = null;
    try {
      filePolicy = parameterFilePolicy(p);
    } catch { filePolicy = null; }
    return {
      ...p,
      resolvedLabel,
      resolvedPlaceholder,
      options,
      sensitive,
      hiddenByIoView,
      uiHidden: Boolean(p.uiHidden),
      filePolicy,
      ownsInputEnc: IN_ENC_PARAM_RE.test(p.key),
      ownsOutputEnc: OUT_ENC_PARAM_RE.test(p.key),
    };
  });

  const famMembers = op.family ? OPS.filter((m) => m.family === op.family) : [];
  const ioMode = inferIoMode(op);
  const hasFileInput = Boolean(
    op.acceptsBytes ||
    op.acceptsFile ||
    op.fileInput ||
    ioMode === "file" ||
    ioMode === "mixed" ||
    ["image", "audio", "archive", "stegoFile", "forensic", "filefmt"].includes(op.cat)
  );

  return {
    id: op.id,
    stub: Boolean(op.__stub),
    cat: op.cat,
    catName: catName(CATEGORIES.find((c) => c.id === op.cat) || { id: op.cat, name: op.cat }),
    name: opName(op),
    bilingualName: opNameBi(op),
    desc: opDesc(op),
    family: op.family || null,
    familyLabel: op.familyLabel || null,
    familyName: op.family ? (FAMILY_NAMES[op.family] || op.family) : null,
    familyMembers: famMembers.map((m) => ({
      id: m.id,
      name: opName(m),
      familyLabel: m.familyLabel || opName(m),
    })),
    requiresBridge: Boolean(op.requiresBridge),
    scope: op.scope || null,
    referenceOnly: Boolean(op.referenceOnly),
    autoRun: op.autoRun !== false,
    metadata: meta,
    tags: meta.classificationTags || [],
    directions,
    defaultDir,
    params: paramSpecs,
    defaultParams: defaultParams(op),
    ioMode,
    ioPresentation: ioDecl,
    extraInputViews: ioPresentationExtraViews(op, "input"),
    extraOutputViews: ioPresentationExtraViews(op, "output"),
    acceptsBytes: Boolean(op.acceptsBytes),
    hasFileInput,
    isExplicitRun: isExplicitRunOp(op.id),
    explicitRunHint: explicitRunHint(op.id),
    isLazyRun: isLazyRunOp(op.id),
    lazyRunHint: lazyRunHint(op.id),
    usesRandom: opUsesRandom(op.id),
    externalRand: opExternalRand(op.id),
    externalRandLib: externalRandLib(op.id),
    isSecretOutput: isResultSecretOp(op.id, op),
    isSecretInput: SECRET_INPUT_OPS.includes(op.id),
    fields: op.fields || null,
    fieldsMode: op.fieldsMode || null,
    fieldsJoin: op.fieldsJoin || null,
    inputEditor: op.inputEditor || null,
    sourceFile: op.sourceFile || null,
    aliasOf: op.__aliasOf || null,
  };
}

const ACTION_WORD_STRIP_RE = /^(加密|解密|编码|解码|解析|解压|转换|生成|识别|提取|破解|计算|伪造|encrypt|decrypt|encode|decode|parse|convert|generate|identify|extract|crack|calculate|forge|decompress)$/i;
const ACTION_SUFFIX_RE = /(加密|解密|编码|解码|解析|解压|转换|生成|识别|提取|破解|计算|伪造|encrypt|decrypt|encode|decode|parse|convert|generate|identify|extract|crack|calculate|forge|decompress)$/i;

function splitCjkAscii(s) {
  return String(s || "")
    .replace(/([\u4e00-\u9fff])([a-z0-9])/gi, "$1 $2")
    .replace(/([a-z0-9])([\u4e00-\u9fff])/gi, "$1 $2");
}

function escapeRx(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const ASCII_WORD_RE = /^[a-z0-9_-]+$/i;
const ASCII_ALNUM_RE = /^[a-z0-9]+$/;
const NON_ASCII_RE = /[^\x00-\x7f]/;
const WS_RE = /\s/;
const NON_NL_WS_RE = /[^\S\n]/;
const NON_NL_WS_G_RE = /[^\S\n]+/g;
const HAS_HAN_RE = /[\u4e00-\u9fa0]/;
const EMPTY_ARR = Object.freeze([]);

function stripWs(s) {
  return WS_RE.test(s) ? s.replace(/\s+/g, "") : s;
}

function compileWordMatcher(term) {
  if (!term) return null;
  if (ASCII_WORD_RE.test(term)) {
    const lower = term.toLowerCase();
    const re = new RegExp(`(?:^|[^a-z0-9])${escapeRx(term)}(?:$|[^a-z0-9])`, "i");
    return (hay) => (hay && hay.indexOf(lower) !== -1 ? re.test(hay) : false);
  }
  return (hay) => (hay ? hay.indexOf(term) !== -1 : false);
}

function normTagTerm(value) {
  const s = safeStr(value);
  if (!s) return "";
  if (!NON_ASCII_RE.test(s)) return s.toLowerCase();
  try { return s.normalize("NFKC").toLowerCase(); } catch { return s.toLowerCase(); }
}

// Per-locale/catalog cache of localized tag item definitions (~120 distinct tags across 1,600 ops).
let _tagDefLocale = null;
let _tagDefCatSig = null;
let _tagDefOpsLen = -1;
let _tagDefMap = null;
let _catRawNameMap = null;

function resolveTagDef(id, actionKind, locale, catSig, opsLen) {
  if (_tagDefLocale !== locale || _tagDefCatSig !== catSig || _tagDefOpsLen !== opsLen || !_tagDefMap) {
    _tagDefLocale = locale;
    _tagDefCatSig = catSig;
    _tagDefOpsLen = opsLen;
    _tagDefMap = new Map();
    _catRawNameMap = new Map();
    for (let i = 0; i < CATEGORIES.length; i++) {
      _catRawNameMap.set(CATEGORIES[i].id, CATEGORIES[i].name);
    }
  }
  const split = id.indexOf(":");
  const axis = id.slice(0, split);
  const cacheKey = axis === "verb" ? id + "\0" + (actionKind || "") : id;
  let item = _tagDefMap.get(cacheKey);
  if (!item) {
    const value = id.slice(split + 1);
    const key = axis === "category" ? "cat." + value
      : axis === "family" ? "fam.name." + value
      : axis === "verb" ? operationVerbLabelKey(value, actionKind)
      : "tag." + id;
    const translated = t(key);
    const label = translated !== key ? translated
      : axis === "family" ? FAMILY_NAMES[value] || value
      : axis === "category" ? _catRawNameMap.get(value) || value
      : value;
    item = { id, label, terms: [normTagTerm(id), normTagTerm(value), normTagTerm(label)] };
    _tagDefMap.set(cacheKey, item);
  }
  return item;
}

function getTagItemsShared(op, locale, catSig, opsLen) {
  const meta = operationMetadata(op);
  const actionKind = meta.actionKind;
  const cls = meta.classificationTags;
  const items = new Array(cls.length);
  for (let i = 0; i < cls.length; i++) {
    items[i] = resolveTagDef(cls[i], actionKind, locale, catSig, opsLen);
  }
  return items;
}

/** Localized tag items (id, label, search terms) matching Normal UI operationTags.js, zero DOM. */
export function operationTagItems(op, params = {}) {
  const meta = operationMetadata(op, params);
  const actionKind = meta.actionKind;
  const locale = getLocale();
  const catSig = categorySignature();
  const opsLen = OPS.length;
  const cls = meta.classificationTags;
  const out = new Array(cls.length);
  for (let i = 0; i < cls.length; i++) {
    const item = resolveTagDef(cls[i], actionKind, locale, catSig, opsLen);
    out[i] = { id: item.id, label: item.label, terms: item.terms.slice() };
  }
  return out;
}

function splitTagQueryTokens(query) {
  const tags = [];
  const text = safeStr(query).replace(/(^|\s)#([^\s#]+)/g, (_match, space, term) => {
    tags.push(normTagTerm(term));
    return space;
  }).trim();
  return { tags, text };
}

function matchesTagItems(items, tags) {
  return tags.every((term) => items.some((item) =>
    term.includes(":") ? item.terms[0] === term : item.terms.some((value) => value.includes(term))
  ));
}

// Precomputed metadata for the 35 core synonym groups so alias expansion runs lazily per-group
// only when a query references words in that group (zero per-op array/Set copying).
const SYN_GROUPS_META = CORE_SYNONYM_GROUPS.map((g) => {
  const wordsSet = new Set();
  const wordsCompactSet = new Set();
  const wordsL = [];
  const wordsCompact = [];
  for (let i = 0; i < g.words.length; i++) {
    const w = safeStr(g.words[i]).toLowerCase();
    if (!wordsSet.has(w)) {
      wordsSet.add(w);
      wordsL.push(w);
    }
    const wc = stripWs(w);
    if (!wordsCompactSet.has(wc)) {
      wordsCompactSet.add(wc);
      wordsCompact.push(wc);
    }
  }
  const wordAnchors = [];
  const specialAnchors = [];
  const plainAnchors = [];
  const seenAnchors = new Set();
  for (let i = 0; i < g.anchors.length; i++) {
    const a = safeStr(g.anchors[i]).toLowerCase();
    if (!a || seenAnchors.has(a)) continue;
    seenAnchors.add(a);
    if (/^[a-z0-9]+$/.test(a)) {
      wordAnchors.push({ text: a, re: new RegExp(`(?:^|[^a-z0-9])${a}(?:$|[^a-z0-9])`) });
    } else if (/^[a-z0-9_-]+$/.test(a)) {
      specialAnchors.push({ text: a, re: new RegExp(`(?:^|[^a-z0-9])${escapeRx(a)}(?:$|[^a-z0-9])`) });
    } else {
      plainAnchors.push(a);
    }
  }
  return {
    wordsL,
    wordsCompact,
    wordsSet,
    wordsCompactSet,
    wordsJoined: wordsL.join("\n"),
    wordsCompactJoined: wordsCompact.join("\n"),
    wordAnchors,
    specialAnchors,
    plainAnchors,
  };
});

function anchorMatchesGroup(hay, meta) {
  const plain = meta.plainAnchors;
  for (let i = 0; i < plain.length; i++) {
    if (hay.indexOf(plain[i]) !== -1) return true;
  }
  const word = meta.wordAnchors;
  for (let i = 0; i < word.length; i++) {
    const w = word[i];
    if (hay.indexOf(w.text) !== -1 && w.re.test(hay)) return true;
  }
  const spec = meta.specialAnchors;
  for (let i = 0; i < spec.length; i++) {
    const s = spec[i];
    if (hay.indexOf(s.text) !== -1 && s.re.test(hay)) return true;
  }
  return false;
}

// Sound over-approximation of an op's tagsJoined using descriptor checks only (zero getters).
// Returns null if any non-plain descriptor or accessor is present, falling back to ensureTagInfo().
function buildFastTagHay(op) {
  if (!op || typeof op !== "object") return null;
  const proto = Object.getPrototypeOf(op);
  if (proto !== Object.prototype && proto !== null) return null;
  let s = "";
  const dCat = Object.getOwnPropertyDescriptor(op, "cat");
  if (dCat) {
    if (!("value" in dCat) || !dCat.enumerable) return null;
    if (dCat.value) s = "category:" + String(dCat.value).toLowerCase();
  } else if ("cat" in op) return null;
  const dFam = Object.getOwnPropertyDescriptor(op, "family");
  if (dFam) {
    if (!("value" in dFam) || !dFam.enumerable) return null;
    if (dFam.value) s += (s ? "\nfamily:" : "family:") + String(dFam.value).toLowerCase();
  } else if ("family" in op) return null;
  const dKind = Object.getOwnPropertyDescriptor(op, "actionKind");
  if (dKind) {
    if (!("value" in dKind) || !dKind.enumerable || typeof dKind.value !== "string") return null;
    s += (s ? "\naction:" : "action:") + dKind.value.toLowerCase();
  } else if ("actionKind" in op) return null;
  const dVerbs = Object.getOwnPropertyDescriptor(op, "actionVerbs");
  if (dVerbs) {
    if (!("value" in dVerbs) || !dVerbs.enumerable || !dVerbs.value || typeof dVerbs.value !== "object") return null;
    const vo = dVerbs.value;
    const vProto = Object.getPrototypeOf(vo);
    if (vProto !== Object.prototype && vProto !== null) return null;
    for (const vk in vo) {
      if (!Object.prototype.hasOwnProperty.call(vo, vk)) continue;
      const vd = Object.getOwnPropertyDescriptor(vo, vk);
      if (!vd || !("value" in vd) || !vd.enumerable || typeof vd.value !== "string") return null;
      s += (s ? "\nverb:" : "verb:") + vd.value.toLowerCase();
    }
  } else if ("actionVerbs" in op) return null;
  const dModes = Object.getOwnPropertyDescriptor(op, "actionModes");
  if (dModes) {
    if (!("value" in dModes) || !dModes.enumerable || !Array.isArray(dModes.value) || Object.getPrototypeOf(dModes.value) !== Array.prototype) return null;
    const modes = dModes.value;
    if (!Object.isFrozen(modes) && Reflect.ownKeys(modes).length !== modes.length + 1) return null;
    for (let i = 0; i < modes.length; i++) {
      const md = Object.getOwnPropertyDescriptor(modes, i);
      if (!md || !("value" in md) || !md.enumerable || !md.value || typeof md.value !== "object" || Array.isArray(md.value)) return null;
      const m = md.value;
      const mProto = Object.getPrototypeOf(m);
      if (mProto !== Object.prototype && mProto !== null) return null;
      const mKind = Object.getOwnPropertyDescriptor(m, "actionKind");
      if (mKind) {
        if (!("value" in mKind) || !mKind.enumerable || typeof mKind.value !== "string") return null;
        s += (s ? "\naction:" : "action:") + mKind.value.toLowerCase();
      } else if ("actionKind" in m) return null;
      const mVerbs = Object.getOwnPropertyDescriptor(m, "verbs");
      if (mVerbs) {
        if (!("value" in mVerbs) || !mVerbs.enumerable || !mVerbs.value || typeof mVerbs.value !== "object") return null;
        const vo = mVerbs.value;
        const vProto = Object.getPrototypeOf(vo);
        if (vProto !== Object.prototype && vProto !== null) return null;
        for (const vk in vo) {
          if (!Object.prototype.hasOwnProperty.call(vo, vk)) continue;
          const vd = Object.getOwnPropertyDescriptor(vo, vk);
          if (!vd || !("value" in vd) || !vd.enumerable || typeof vd.value !== "string") return null;
          s += (s ? "\nverb:" : "verb:") + vd.value.toLowerCase();
        }
      } else if ("verbs" in m) return null;
    }
  } else if ("actionModes" in op) return null;
  const dTags = Object.getOwnPropertyDescriptor(op, "tags");
  if (dTags) {
    if (!("value" in dTags) || !dTags.enumerable || !Array.isArray(dTags.value) || Object.getPrototypeOf(dTags.value) !== Array.prototype) return null;
    const arr = dTags.value;
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      if (typeof v !== "string") return null;
      s += (s ? "\n" : "") + v.toLowerCase();
    }
  } else if ("tags" in op) return null;
  const dCrypto = Object.getOwnPropertyDescriptor(op, "cryptoTags");
  if (dCrypto) {
    if (!("value" in dCrypto) || !dCrypto.enumerable || !Array.isArray(dCrypto.value) || Object.getPrototypeOf(dCrypto.value) !== Array.prototype) return null;
    const arr = dCrypto.value;
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      if (typeof v !== "string") return null;
      s += (s ? "\n" : "") + v.toLowerCase();
    }
  } else if ("cryptoTags" in op) return null;
  return s;
}

// Zero-allocation Shift-And bit-parallel NFA over PINYIN_READ for sound pre-filtering of pure [a-z0-9] terms.
// Exact pinyinKeys() is invoked lazily only on the tiny subset of ops that pass the NFA.
const PY_HAN_MIN = 0x4e00;
const PY_HAN_MAX = 0x9fa0;
let _pyTable = null;
let _pyFullMask = null;
let _pyInitMask = null;

function ensurePyTable() {
  if (_pyTable) return;
  const size = PY_HAN_MAX - PY_HAN_MIN + 1;
  const tbl = new Array(size);
  const fMask = new Uint32Array(size);
  const iMask = new Uint32Array(size);
  const reads = PINYIN_READ.split(" ");
  for (let i = 0; i < PINYIN_CHARS.length; i++) {
    const r = reads[i];
    if (!r) continue;
    const idx = PINYIN_CHARS.charCodeAt(i) - PY_HAN_MIN;
    if (r.indexOf(",") === -1) {
      tbl[idx] = r;
      let fm = 0;
      for (let j = 0; j < r.length; j++) {
        const b = r.charCodeAt(j) - 97;
        if (b >= 0 && b < 26) fm |= (1 << b);
      }
      fMask[idx] = fm;
      const ib = r.charCodeAt(0) - 97;
      if (ib >= 0 && ib < 26) iMask[idx] = 1 << ib;
    } else {
      const parts = r.split(",");
      tbl[idx] = parts;
      let fm = 0;
      let im = 0;
      for (let p = 0; p < parts.length; p++) {
        const s = parts[p];
        const ib = s.charCodeAt(0) - 97;
        if (ib >= 0 && ib < 26) im |= (1 << ib);
        for (let j = 0; j < s.length; j++) {
          const b = s.charCodeAt(j) - 97;
          if (b >= 0 && b < 26) fm |= (1 << b);
        }
      }
      fMask[idx] = fm;
      iMask[idx] = im;
    }
  }
  _pyTable = tbl;
  _pyFullMask = fMask;
  _pyInitMask = iMask;
}

function hasTableHanInSeg(text, start, tbl) {
  for (let k = start; k < text.length; k++) {
    const cc = text.charCodeAt(k);
    if (cc === 10) return false;
    if (cc >= PY_HAN_MIN && cc <= PY_HAN_MAX && tbl[cc - PY_HAN_MIN]) return true;
  }
  return false;
}

function compilePySubFilter(q) {
  const L = q.length;
  if (!L || !ASCII_ALNUM_RE.test(q)) return null;
  if (L > 30) return () => true;
  ensurePyTable();
  const tbl = _pyTable;
  const fMask = _pyFullMask;
  const iMask = _pyInitMask;
  const cm = new Int32Array(128);
  for (let i = 0; i < L; i++) {
    cm[q.charCodeAt(i)] |= (1 << i);
  }
  const done = 1 << (L - 1);
  const firstCode = q.charCodeAt(0);
  const firstBit = (firstCode >= 97 && firstCode <= 122) ? (1 << (firstCode - 97)) : 0;

  return (blob) => {
    let hasCJK = false;
    let stI = 0;
    let stF = 0;
    const len = blob.length;
    for (let i = 0; i < len; i++) {
      const code = blob.charCodeAt(i);
      if (code === 10) {
        hasCJK = false;
        stI = 0;
        stF = 0;
        continue;
      }
      if (code >= PY_HAN_MIN && code <= PY_HAN_MAX) {
        const idx = code - PY_HAN_MIN;
        const hit = tbl[idx];
        if (!hit) continue;
        hasCJK = true;
        const doI = stI !== 0 || (iMask[idx] & firstBit) !== 0;
        const doF = stF !== 0 || (fMask[idx] & firstBit) !== 0;
        if (!doI && !doF) continue;
        if (typeof hit === "string") {
          if (doI) {
            stI = ((stI << 1) | 1) & cm[hit.charCodeAt(0)];
            if (stI & done) return true;
          }
          if (doF) {
            let tf = stF;
            for (let j = 0; j < hit.length; j++) {
              tf = ((tf << 1) | 1) & cm[hit.charCodeAt(j)];
              if (tf & done) return true;
            }
            stF = tf;
          }
        } else {
          if (doI) {
            let nI = 0;
            for (let k = 0; k < hit.length; k++) {
              const ti = ((stI << 1) | 1) & cm[hit[k].charCodeAt(0)];
              if (ti & done) return true;
              nI |= ti;
            }
            stI = nI;
          }
          if (doF) {
            let nF = 0;
            for (let k = 0; k < hit.length; k++) {
              const r = hit[k];
              let tf = stF;
              for (let j = 0; j < r.length; j++) {
                tf = ((tf << 1) | 1) & cm[r.charCodeAt(j)];
                if (tf & done) return true;
              }
              nF |= tf;
            }
            stF = nF;
          }
        }
      } else if ((code >= 48 && code <= 57) || (code >= 97 && code <= 122) || (code >= 65 && code <= 90)) {
        const ch = code >= 65 && code <= 90 ? code + 32 : code;
        const m = cm[ch];
        stI = ((stI << 1) | 1) & m;
        stF = ((stF << 1) | 1) & m;
        if ((stI & done) || (stF & done)) {
          if (hasCJK || hasTableHanInSeg(blob, i + 1, tbl)) return true;
        }
      }
    }
    return false;
  };
}

/** Expand search tokens with CJK/ASCII splitting, action-word stripping & shared synonym groups. */
function expandQueryTokens(rawQuery) {
  const split = splitTagQueryTokens(rawQuery);
  const tagTerms = split.tags;
  const joinedText = split.text.toLowerCase();
  if (!joinedText && !tagTerms.length) {
    return {
      textTerms: [],
      tagTerms: [],
      compactQuery: "",
      wholeSynsCompact: [],
      compactAliasGroups: EMPTY_ARR,
      wholeSynAliasGroups: EMPTY_ARR,
    };
  }
  const compactQuery = stripWs(joinedText);
  const splitParts = splitCjkAscii(joinedText).split(/\s+/).filter(Boolean);
  const stripped = splitParts
    .filter((term) => !ACTION_WORD_STRIP_RE.test(term))
    .map((term) => {
      const core = term.replace(ACTION_SUFFIX_RE, "");
      return core.length >= 2 ? core : term;
    });
  const finalParts = stripped.length ? stripped : splitParts;
  const textTerms = [];
  for (let pi = 0; pi < finalParts.length; pi++) {
    const part = finalParts[pi];
    const variants = new Set([part, ...synonymsOf(part)]);
    for (let gi = 0; gi < SYNONYM_GROUPS.length; gi++) {
      const grp = SYNONYM_GROUPS[gi];
      if (grp.some((w) => w.toLowerCase() === part)) {
        for (let wi = 0; wi < grp.length; wi++) variants.add(grp[wi].toLowerCase());
      }
    }
    const rComp = stripWs(part);
    const rawWordMatch = compileWordMatcher(part);
    const exactAliasGroups = [];
    const wordAliasGroups = [];
    const subAliasGroups = [];
    for (let gi = 0; gi < SYN_GROUPS_META.length; gi++) {
      const gm = SYN_GROUPS_META[gi];
      if (gm.wordsSet.has(part) || gm.wordsCompactSet.has(rComp)) exactAliasGroups.push(gi);
      if (rawWordMatch(gm.wordsJoined)) wordAliasGroups.push(gi);
      if (gm.wordsJoined.indexOf(part) !== -1 || gm.wordsCompactJoined.indexOf(rComp) !== -1) subAliasGroups.push(gi);
    }

    const compiledVariants = [];
    for (const v of variants) {
      if (v === part) continue;
      const vc = stripWs(v);
      const hasNewline = v.indexOf("\n") !== -1;
      const wordMatch = compileWordMatcher(v);
      const vExactGroups = [];
      const vWordGroups = [];
      for (let gi = 0; gi < SYN_GROUPS_META.length; gi++) {
        const gm = SYN_GROUPS_META[gi];
        if (gm.wordsSet.has(v) || gm.wordsCompactSet.has(vc)) vExactGroups.push(gi);
        const wmHit = hasNewline ? gm.wordsL.some(wordMatch) : wordMatch(gm.wordsJoined);
        if (wmHit) vWordGroups.push(gi);
      }
      compiledVariants.push({
        v,
        vc,
        vWrapped: "\n" + v + "\n",
        vcWrapped: "\n" + vc + "\n",
        hasNewline,
        wordMatch,
        exactGroups: vExactGroups,
        wordGroups: vWordGroups,
        exactBmps: null,
        wordBmps: null,
      });
    }
    textTerms.push({
      raw: part,
      rawCompact: rComp,
      rawWrapped: "\n" + part + "\n",
      rawCompWrapped: "\n" + rComp + "\n",
      rawPrefix: "\n" + part,
      rawHasNl: part.indexOf("\n") !== -1,
      rawCompHasNl: rComp.indexOf("\n") !== -1,
      rawNonAscii: NON_ASCII_RE.test(part),
      rawWordMatch,
      pySubFilter: compilePySubFilter(part),
      exactAliasGroups,
      wordAliasGroups,
      subAliasGroups,
      exactAliasBmps: null,
      wordAliasBmps: null,
      subAliasBmps: null,
      variants: [...variants],
      compiledVariants,
    });
  }
  const wholeSyns = compactQuery.length >= 2 ? synonymsOf(compactQuery) : [];
  const wholeSynsCompact = [];
  const wholeSynsCompactWrapped = [];
  for (let i = 0; i < wholeSyns.length; i++) {
    const wc = stripWs(wholeSyns[i]);
    if (wc) {
      wholeSynsCompact.push(wc);
      wholeSynsCompactWrapped.push("\n" + wc + "\n");
    }
  }
  const compactAliasGroups = [];
  const wholeSynAliasGroups = [];
  if (compactQuery) {
    for (let gi = 0; gi < SYN_GROUPS_META.length; gi++) {
      const gm = SYN_GROUPS_META[gi];
      if (gm.wordsCompactSet.has(compactQuery)) compactAliasGroups.push(gi);
      if (wholeSynsCompact.length > 0) {
        for (let wi = 0; wi < wholeSynsCompact.length; wi++) {
          if (gm.wordsCompactSet.has(wholeSynsCompact[wi])) {
            wholeSynAliasGroups.push(gi);
            break;
          }
        }
      }
    }
  }
  return {
    textTerms,
    tagTerms,
    compactQuery,
    compactQueryWrapped: compactQuery ? "\n" + compactQuery + "\n" : "",
    wholeSyns,
    wholeSynsCompact,
    wholeSynsCompactWrapped,
    compactAliasGroups,
    wholeSynAliasGroups,
  };
}

let _pinyinCache = null;
function getOpPinyinKeys(op, opAliases, locale) {
  if (!_pinyinCache) _pinyinCache = new Map();
  const aliasLen = Array.isArray(opAliases) ? opAliases.length : 0;
  const k = op.id + "|" + locale + "|" + aliasLen;
  const hit = _pinyinCache.get(k);
  if (hit !== undefined) return hit;
  const keys = pinyinKeys(opName(op) + " " + safeStr(op.name), opAliases);
  _pinyinCache.set(k, keys);
  return keys;
}

function collectOpParamTokens(op) {
  const list = op.params || op.actionParams;
  if (!Array.isArray(list) || !list.length) return "";
  let out = "";
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (!p) continue;
    if (p.key) out += (out ? " " : "") + p.key;
    if (p.label) out += (out ? " " : "") + p.label;
    const opts = p.options;
    if (Array.isArray(opts)) {
      for (let j = 0; j < opts.length; j++) {
        const opt = opts[j];
        if (opt && typeof opt === "object") {
          if (opt.value != null) out += (out ? " " : "") + String(opt.value);
          if (opt.label != null) out += (out ? " " : "") + String(opt.label);
        } else if (opt != null) {
          out += (out ? " " : "") + String(opt);
        }
      }
    }
  }
  return out.toLowerCase();
}

const _hotSet = new Set(CTF_HOT || []);
let _searchIndexCache = null;

function categorySignature() {
  let sig = "";
  for (let i = 0; i < CATEGORIES.length; i++) {
    const c = CATEGORIES[i];
    sig += (i ? "|" : "") + c.id + ":" + c.name + ":" + (c.plugin ? "1" : "0");
  }
  return sig;
}

const EMPTY_RAW_ALIAS_INFO = Object.freeze({
  lower: EMPTY_ARR,
  joined: "",
  compactJoined: "",
  hasNewline: false,
  set: null,
  compactSet: null,
});

function hasExactLine(joined, needle) {
  if (!joined) return false;
  const nlen = needle.length;
  if (!nlen) {
    return joined.charCodeAt(0) === 10
      || joined.charCodeAt(joined.length - 1) === 10
      || joined.indexOf("\n\n") !== -1;
  }
  const jlen = joined.length;
  let pos = joined.indexOf(needle);
  while (pos !== -1) {
    if ((pos === 0 || joined.charCodeAt(pos - 1) === 10)
      && (pos + nlen === jlen || joined.charCodeAt(pos + nlen) === 10)) {
      return true;
    }
    pos = joined.indexOf(needle, pos + 1);
  }
  return false;
}

function ensureRawAliasInfo(entry) {
  let info = entry._rawAliasInfo;
  if (info) return info;
  const raw = entry.rawAliases;
  if (!raw.length) {
    entry._rawAliasInfo = EMPTY_RAW_ALIAS_INFO;
    return EMPTY_RAW_ALIAS_INFO;
  }
  const joined = raw.join("\n").toLowerCase();
  // Verify no raw alias itself contained an embedded newline.
  let nlCount = 0;
  for (let pos = joined.indexOf("\n"); pos !== -1; pos = joined.indexOf("\n", pos + 1)) nlCount++;
  const hasNewline = nlCount !== raw.length - 1;
  if (!hasNewline) {
    const compactJoined = NON_NL_WS_RE.test(joined) ? joined.replace(NON_NL_WS_G_RE, "") : joined;
    info = {
      lower: null,
      joined,
      compactJoined,
      hasNewline: false,
      set: null,
      compactSet: null,
    };
  } else {
    const len = raw.length;
    const lower = new Array(len);
    const compact = new Array(len);
    for (let i = 0; i < len; i++) {
      const l = safeStr(raw[i]).toLowerCase();
      lower[i] = l;
      compact[i] = stripWs(l);
    }
    const compactJoined = compact.join("\n");
    info = {
      lower,
      joined,
      compactJoined,
      hasNewline: true,
      set: new Set(lower),
      compactSet: new Set(compact),
    };
  }
  entry._rawAliasInfo = info;
  entry._rawPrimaryHay = null;
  return info;
}

function getRawPrimaryHay(entry, rawJoined) {
  if (entry._rawPrimaryHay !== null) return entry._rawPrimaryHay;
  const h = rawJoined ? `${entry.nameOrigIdJoined}\n${rawJoined}` : entry.nameOrigIdJoined;
  entry._rawPrimaryHay = h;
  return h;
}

function ensureHanBlob(entry) {
  let blob = entry._hanBlob;
  if (blob !== null) return blob;
  const nameHas = HAS_HAN_RE.test(entry.nameL) || (entry.origL !== entry.nameL && HAS_HAN_RE.test(entry.origL));
  let out = nameHas ? `${entry.nameL} ${entry.origL}` : "";
  const raw = entry.rawAliases;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    if (a && HAS_HAN_RE.test(a)) {
      const l = safeStr(a).toLowerCase();
      const seg = l.indexOf("\n") !== -1 ? l.replace(/\n/g, " ") : l;
      out = out ? `${out}\n${seg}` : seg;
    }
  }
  entry._hanBlob = out;
  return out;
}

function ensureFastTagHay(entry) {
  let hay = entry._fastTagHay;
  if (hay !== undefined) return hay;
  hay = buildFastTagHay(entry.op);
  entry._fastTagHay = hay;
  return hay;
}

function ensurePyInfo(entry, locale) {
  let info = entry._pyInfo;
  if (info) return info;
  const keys = getOpPinyinKeys(entry.op, entry.rawAliases, locale);
  if (!keys.length) {
    info = { keys: EMPTY_ARR, set: null, joined: "" };
  } else {
    info = { keys, set: new Set(keys), joined: "\n" + keys.join("\n") };
  }
  entry._pyInfo = info;
  return info;
}

function ensureTagInfo(entry, locale, catSig, opsLen) {
  let info = entry._tagInfo;
  if (info) return info;
  const tagItems = getTagItemsShared(entry.op, locale, catSig, opsLen);
  const tags = new Array(tagItems.length);
  for (let i = 0; i < tagItems.length; i++) tags[i] = tagItems[i].id.toLowerCase();
  info = { tagItems, tags, tagsJoined: tags.join("\n") };
  entry._tagInfo = info;
  return info;
}

function ensureTextMeta(entry) {
  if (entry._textMetaReady) return;
  entry._textMetaReady = true;
  const op = entry.op;
  const desc = opDesc(op);
  const descL = desc.toLowerCase();
  const famName = entry.famName;
  const famL = famName || op.family ? (safeStr(op.family) + " " + famName).toLowerCase() : "";
  const paramL = collectOpParamTokens(op);
  entry.desc = desc;
  entry.descL = descL;
  entry.famL = famL;
  entry.famLNonEmpty = Boolean(famL.trim());
  entry.paramL = paramL;
  entry.secondaryHay = paramL ? `${descL}\n${paramL}` : descL;
}

function getGroupBitmap(index, gi) {
  let bmp = index.groupBitmaps[gi];
  if (bmp) return bmp;
  const entries = index.entries;
  const meta = SYN_GROUPS_META[gi];
  bmp = new Uint8Array(entries.length);
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e._anchorHay === null) {
      ensureTextMeta(e);
      e._anchorHay = `${e.nameL} ${e.origL} ${e.descL} ${e.idL} ${e.paramL}`;
    }
    if (anchorMatchesGroup(e._anchorHay, meta)) bmp[i] = 1;
  }
  index.groupBitmaps[gi] = bmp;
  return bmp;
}

function resolveGroupBmps(index, groups) {
  if (!groups || !groups.length) return EMPTY_ARR;
  const out = new Array(groups.length);
  for (let i = 0; i < groups.length; i++) out[i] = getGroupBitmap(index, groups[i]);
  return out;
}

function anyBmpHit(bmps, idx) {
  for (let i = 0; i < bmps.length; i++) {
    if (bmps[i][idx]) return true;
  }
  return false;
}

function buildSearchEntry(op, aliases, catMap) {
  const idL = safeStr(op.id).toLowerCase();
  const name = safeStr(opName(op));
  const nameL = name.toLowerCase();
  const nameCompact = stripWs(nameL);
  const origRaw = safeStr(op.name);
  const sameOrig = origRaw === name;
  const origL = sameOrig ? nameL : origRaw.toLowerCase();
  const origCompact = sameOrig ? nameCompact : stripWs(origL);
  const famName = op.family ? (FAMILY_NAMES[op.family] || op.family) : "";
  const rawAliases = aliases[op.id] || EMPTY_ARR;
  const displayLabel = famName && !nameL.includes(famName.toLowerCase()) ? `${famName} - ${name}` : name;
  const nameOrigIdJoined = `${nameL}\n${origL}\n${idL}`;
  return {
    op,
    id: op.id,
    idL,
    name,
    nameL,
    nameCompact,
    origL,
    origCompact,
    desc: null,
    descL: "",
    cat: op.cat,
    catName: catMap.get(op.cat) || op.cat,
    family: op.family || null,
    famName,
    famL: "",
    famLNonEmpty: false,
    paramL: "",
    rawAliases,
    nameOrigIdJoined,
    secondaryHay: "",
    displayLabel,
    referenceOnly: Boolean(op.referenceOnly),
    hot: _hotSet.has(op.id),
    _textMetaReady: false,
    _fastTagHay: undefined,
    _anchorHay: null,
    _rawAliasInfo: null,
    _rawPrimaryHay: nameOrigIdJoined,
    _hanBlob: null,
    _pyInfo: null,
    _tagInfo: null,
  };
}

function getSearchIndex() {
  const locale = getLocale();
  const aliasesRef = eduAliasesSync();
  const aliases = aliasesRef || {};
  const catSig = categorySignature();
  const len = OPS.length;

  if (
    _searchIndexCache
    && _searchIndexCache.locale === locale
  ) {
    if (_searchIndexCache.eduAliasesRef !== aliasesRef) {
      _searchIndexCache.eduAliasesRef = aliasesRef;
      const existing = _searchIndexCache.entries;
      for (let i = 0; i < existing.length; i++) {
        const e = existing[i];
        const nextRaw = aliases[e.id] || EMPTY_ARR;
        if (e.rawAliases !== nextRaw) {
          e.rawAliases = nextRaw;
          e._rawAliasInfo = null;
          e._rawPrimaryHay = e.nameOrigIdJoined;
          e._hanBlob = null;
          e._pyInfo = null;
        }
      }
    }
    if (_searchIndexCache.catSig !== catSig) {
      const nextCatMap = new Map();
      for (let i = 0; i < CATEGORIES.length; i++) {
        const c = CATEGORIES[i];
        nextCatMap.set(c.id, catName(c));
      }
      _searchIndexCache.catSig = catSig;
      _searchIndexCache.catMap = nextCatMap;
      const existing = _searchIndexCache.entries;
      for (let i = 0; i < existing.length; i++) {
        const e = existing[i];
        e.catName = nextCatMap.get(e.cat) || e.cat;
        e._tagInfo = null;
      }
    }
    const prevRefs = _searchIndexCache.opsRefs;
    const prevLen = prevRefs.length;
    if (prevLen === len) {
      let mutated = false;
      for (let i = 0; i < len; i++) {
        if (OPS[i] !== prevRefs[i]) {
          prevRefs[i] = OPS[i];
          _searchIndexCache.entries[i] = buildSearchEntry(OPS[i], aliases, _searchIndexCache.catMap);
          mutated = true;
        }
      }
      if (mutated) _searchIndexCache.groupBitmaps.fill(null);
      return _searchIndexCache;
    }
    if (len > prevLen) {
      let prefixSame = true;
      for (let i = 0; i < prevLen; i++) {
        if (OPS[i] !== prevRefs[i]) {
          prefixSame = false;
          break;
        }
      }
      if (prefixSame) {
        for (let i = prevLen; i < len; i++) {
          prevRefs.push(OPS[i]);
          _searchIndexCache.entries.push(buildSearchEntry(OPS[i], aliases, _searchIndexCache.catMap));
        }
        _searchIndexCache.groupBitmaps.fill(null);
        return _searchIndexCache;
      }
    }
  }

  const catMap = new Map();
  for (let i = 0; i < CATEGORIES.length; i++) {
    const c = CATEGORIES[i];
    catMap.set(c.id, catName(c));
  }
  const opsRefs = new Array(len);
  const entries = new Array(len);
  for (let i = 0; i < len; i++) {
    const op = OPS[i];
    opsRefs[i] = op;
    entries[i] = buildSearchEntry(op, aliases, catMap);
  }
  const groupBitmaps = new Array(SYN_GROUPS_META.length).fill(null);
  _searchIndexCache = { locale, eduAliasesRef: aliasesRef, catSig, catMap, opsRefs, entries, groupBitmaps };
  return _searchIndexCache;
}

let _nameCollator = null;
function compareOpNames(a, b) {
  if (!_nameCollator) {
    _nameCollator = typeof Intl !== "undefined" && typeof Intl.Collator === "function"
      ? new Intl.Collator()
      : { compare: (x, y) => x.localeCompare(y) };
  }
  return _nameCollator.compare(a, b);
}

let _searchWarmupGen = 0;
let _searchWarmupRunning = false;
let _searchWarmupDoneIndex = null;
let _searchWarmupDoneLen = -1;
let _searchWarmupDoneAliasesRef = undefined;

/** Non-blocking chunked idle warmup of lazy search index fields (strict <=5ms slices, zero impact on sync searchOps). */
export function warmupSearchIndex({ sliceMs = 4.5 } = {}) {
  const locale = getLocale();
  const aliasesRef = eduAliasesSync();
  const lenNow = OPS.length;
  if (
    _searchWarmupRunning
    && _searchIndexCache
    && _searchIndexCache.locale === locale
    && _searchIndexCache.eduAliasesRef === aliasesRef
    && _searchIndexCache.opsRefs.length === lenNow
  ) {
    return () => {};
  }
  if (
    _searchWarmupDoneIndex
    && _searchWarmupDoneIndex === _searchIndexCache
    && _searchWarmupDoneLen === lenNow
    && _searchWarmupDoneAliasesRef === aliasesRef
    && _searchIndexCache.locale === locale
    && _searchIndexCache.eduAliasesRef === aliasesRef
  ) {
    let allSame = true;
    const refs = _searchIndexCache.opsRefs;
    for (let i = 0; i < lenNow; i++) {
      if (OPS[i] !== refs[i]) { allSame = false; break; }
    }
    if (allSame) return () => {};
  }

  const budget = Number.isFinite(sliceMs) && sliceMs > 0 ? Math.min(sliceMs, 10) : 4.5;
  const gen = ++_searchWarmupGen;
  _searchWarmupRunning = true;
  let stage = 0;
  let cursor = 0;
  let targetIndex = null;
  let lastAliasesRef = undefined;

  const now = () => (typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now());
  const schedule = (fn) => {
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(fn, { timeout: 100 });
    } else {
      setTimeout(fn, 8);
    }
  };

  const step = (deadline) => {
    if (gen !== _searchWarmupGen) return;
    const t0 = now();
    const maxBudget = deadline && typeof deadline.timeRemaining === "function"
      ? Math.min(budget, Math.max(2, deadline.timeRemaining() - 1))
      : budget;

    if (stage === 0) {
      targetIndex = getSearchIndex();
      lastAliasesRef = targetIndex.eduAliasesRef;
      stage = (_pyTable && _nameCollator) ? 2 : 1;
      schedule(step);
      return;
    }
    if (stage === 1) {
      ensurePyTable();
      compareOpNames("a", "b");
      stage = 2;
      cursor = 0;
      schedule(step);
      return;
    }

    const curIndex = getSearchIndex();
    if (curIndex !== targetIndex || curIndex.eduAliasesRef !== lastAliasesRef) {
      targetIndex = curIndex;
      lastAliasesRef = curIndex.eduAliasesRef;
      cursor = 0;
    }
    const entries = targetIndex.entries;
    const len = entries.length;
    while (cursor < len) {
      const e = entries[cursor++];
      const needsWork = !e._textMetaReady || !e._rawAliasInfo || e._hanBlob === null || e._fastTagHay === undefined || e._anchorHay === null;
      if (needsWork) {
        if (!e._textMetaReady) ensureTextMeta(e);
        if (!e._rawAliasInfo) ensureRawAliasInfo(e);
        if (e._hanBlob === null) ensureHanBlob(e);
        if (e._fastTagHay === undefined) ensureFastTagHay(e);
        if (e._anchorHay === null) {
          e._anchorHay = `${e.nameL} ${e.origL} ${e.descL} ${e.idL} ${e.paramL}`;
        }
        if ((cursor & 15) === 0 && (now() - t0) >= maxBudget) break;
      }
    }
    if (cursor < len) {
      schedule(step);
    } else {
      _searchWarmupRunning = false;
      _searchWarmupDoneIndex = targetIndex;
      _searchWarmupDoneLen = len;
      _searchWarmupDoneAliasesRef = targetIndex.eduAliasesRef;
    }
  };

  schedule(step);
  return () => {
    if (gen === _searchWarmupGen) {
      _searchWarmupGen++;
      _searchWarmupRunning = false;
    }
  };
}

/** Fast unified search across all 1,030+ ops (name, zh/en, id, family, aliases, params, pinyin, tags, synonyms, CTF_HOT boost). */
export function searchOps(query, { limit = 60, catId = null } = {}) {
  const {
    textTerms,
    tagTerms,
    compactQuery,
    wholeSynsCompact,
    compactAliasGroups,
    wholeSynAliasGroups,
  } = expandQueryTokens(query);
  const index = getSearchIndex();
  const entries = index.entries;
  const locale = index.locale;
  const catSig = index.catSig;
  const opsLen = entries.length;
  const scored = [];

  if (textTerms.length === 0) {
    for (let i = 0; i < opsLen; i++) {
      const entry = entries[i];
      if (catId && entry.cat !== catId) continue;
      if (tagTerms.length > 0 && !matchesTagItems(ensureTagInfo(entry, locale, catSig, opsLen).tagItems, tagTerms)) continue;
      scored.push({ entry, name: entry.name, score: entry.hot ? 20 : 10 });
    }
  } else {
    const compactAliasBmps = resolveGroupBmps(index, compactAliasGroups);
    const wholeSynAliasBmps = resolveGroupBmps(index, wholeSynAliasGroups);
    const hasCompactAliasBmps = compactAliasBmps.length > 0;
    const hasWholeSynAliasBmps = wholeSynAliasBmps.length > 0;
    const wholeSynCount = wholeSynsCompact.length;
    for (let ti = 0; ti < textTerms.length; ti++) {
      const term = textTerms[ti];
      term.exactAliasBmps = resolveGroupBmps(index, term.exactAliasGroups);
      term.wordAliasBmps = resolveGroupBmps(index, term.wordAliasGroups);
      term.subAliasBmps = resolveGroupBmps(index, term.subAliasGroups);
      const cvs = term.compiledVariants;
      for (let vi = 0; vi < cvs.length; vi++) {
        cvs[vi].exactBmps = resolveGroupBmps(index, cvs[vi].exactGroups);
        cvs[vi].wordBmps = resolveGroupBmps(index, cvs[vi].wordGroups);
      }
    }

    for (let i = 0; i < opsLen; i++) {
      const entry = entries[i];
      if (catId && entry.cat !== catId) continue;
      if (tagTerms.length > 0 && !matchesTagItems(ensureTagInfo(entry, locale, catSig, opsLen).tagItems, tagTerms)) continue;

      if (!entry._textMetaReady) ensureTextMeta(entry);
      const rawInfo = entry._rawAliasInfo || ensureRawAliasInfo(entry);
      const {
        idL,
        nameL,
        nameCompact,
        origL,
        origCompact,
        descL,
        famL,
        famLNonEmpty,
        paramL,
        nameOrigIdJoined,
        secondaryHay,
      } = entry;
      const rawJoined = rawInfo.joined;
      const rawCompJoined = rawInfo.compactJoined;
      const rawHasNl = rawInfo.hasNewline;

      // Whole compact phrase match (e.g. "base64隐写" === "base64隐写" or exact alias)
      let compactBonus = 0;
      if (compactQuery) {
        if (idL === compactQuery || nameCompact === compactQuery || origCompact === compactQuery) {
          compactBonus = 140;
        } else if (
          (rawCompJoined && (rawHasNl ? rawInfo.compactSet.has(compactQuery) : hasExactLine(rawCompJoined, compactQuery)))
          || (hasCompactAliasBmps && anyBmpHit(compactAliasBmps, i))
        ) {
          compactBonus = 115;
        } else if (wholeSynCount > 0) {
          let wholeHit = hasWholeSynAliasBmps && anyBmpHit(wholeSynAliasBmps, i);
          if (!wholeHit) {
            for (let wi = 0; wi < wholeSynCount; wi++) {
              const wc = wholeSynsCompact[wi];
              if (
                nameCompact === wc || origCompact === wc || idL === wc
                || (rawCompJoined && (rawHasNl ? rawInfo.compactSet.has(wc) : hasExactLine(rawCompJoined, wc)))
              ) {
                wholeHit = true;
                break;
              }
            }
          }
          if (wholeHit) compactBonus = 95;
          else if (nameCompact.indexOf(compactQuery) !== -1 || origCompact.indexOf(compactQuery) !== -1) compactBonus = 70;
        } else if (nameCompact.indexOf(compactQuery) !== -1 || origCompact.indexOf(compactQuery) !== -1) {
          compactBonus = 70;
        }
      }

      let totalScore = 0;
      let matchedAll = true;
      for (let ti = 0; ti < textTerms.length; ti++) {
        const term = textTerms[ti];
        let best = 0;
        const r = term.raw;
        const rComp = term.rawCompact;
        const rawWord = term.rawWordMatch;
        const hasRawInJoined = rawJoined ? rawJoined.indexOf(r) !== -1 : false;
        const hasRawInComp = rawCompJoined === rawJoined && rComp === r
          ? hasRawInJoined
          : (rawCompJoined ? rawCompJoined.indexOf(rComp) !== -1 : false);
        if (idL === r || nameL === r || origL === r || nameCompact === rComp) best = 110;
        else if (
          (hasRawInJoined && (rawHasNl ? rawInfo.set.has(r) : (!term.rawHasNl && hasExactLine(rawJoined, r))))
          || (hasRawInComp && (rawHasNl ? rawInfo.compactSet.has(rComp) : (!term.rawCompHasNl && hasExactLine(rawCompJoined, rComp))))
          || (term.exactAliasBmps.length > 0 && anyBmpHit(term.exactAliasBmps, i))
        ) best = 92;
        else if (idL.startsWith(r) || nameL.startsWith(r) || origL.startsWith(r)) best = 80;
        else if (rawWord(nameOrigIdJoined)) best = 64;
        else if ((hasRawInJoined && rawWord(rawJoined)) || (term.wordAliasBmps.length > 0 && anyBmpHit(term.wordAliasBmps, i))) best = 52;
        else {
          const hasInSecondary = secondaryHay ? secondaryHay.indexOf(r) !== -1 : false;
          if (hasInSecondary && paramL && rawWord(paramL)) best = 44;
          else {
            const pySub = term.pySubFilter;
            let pyInfo = entry._pyInfo;
            let pyChecked = false;
            if (pySub) {
              if (!pyInfo) {
                pyChecked = true;
                const blob = entry._hanBlob !== null ? entry._hanBlob : ensureHanBlob(entry);
                if (blob && pySub(blob)) pyInfo = ensurePyInfo(entry, locale);
              }
              if (pyInfo && pyInfo.joined) {
                if (pyInfo.set.has(r)) best = 72;
                else if (pyInfo.joined.indexOf(term.rawPrefix) !== -1) best = 50;
              }
            }
            if (best === 0) {
              if (famLNonEmpty && rawWord(famL)) best = 38;
              else if (hasInSecondary && descL && rawWord(descL)) best = 30;
              else {
                let tagHit = false;
                if (entry._tagInfo) {
                  tagHit = entry._tagInfo.tagsJoined.indexOf(r) !== -1;
                } else if (!term.rawNonAscii || NON_ASCII_RE.test(entry.cat) || (entry.family && NON_ASCII_RE.test(entry.family))) {
                  const fth = ensureFastTagHay(entry);
                  if (fth === null || fth.indexOf(r) !== -1) {
                    tagHit = ensureTagInfo(entry, locale, catSig, opsLen).tagsJoined.indexOf(r) !== -1;
                  }
                }
                if (tagHit) best = 28;
                else if (nameOrigIdJoined.indexOf(r) !== -1 || nameCompact.indexOf(rComp) !== -1) best = 20;
                else if (hasRawInJoined || hasRawInComp || (term.subAliasBmps.length > 0 && anyBmpHit(term.subAliasBmps, i))) best = 18;
                else if (pySub && (pyInfo || !pyChecked) && pyInfo && pyInfo.joined && pyInfo.joined.indexOf(r) !== -1) best = 16;
                else if (hasInSecondary) best = 10;
                else {
                  const cvs = term.compiledVariants;
                  for (let vi = 0; vi < cvs.length; vi++) {
                    const cv = cvs[vi];
                    const { v, vc, hasNewline, wordMatch } = cv;
                    if (
                      idL === v || nameL === v || origL === v || nameCompact === vc
                      || (rawJoined && (rawHasNl ? rawInfo.set.has(v) : (!hasNewline && hasExactLine(rawJoined, v))))
                      || (rawCompJoined && (rawHasNl ? rawInfo.compactSet.has(vc) : (!hasNewline && hasExactLine(rawCompJoined, vc))))
                      || (cv.exactBmps.length > 0 && anyBmpHit(cv.exactBmps, i))
                    ) {
                      if (42 > best) best = 42;
                      break;
                    }
                    const primaryHit = (hasNewline
                      ? (wordMatch(nameL) || wordMatch(origL) || wordMatch(idL) || (rawInfo.lower ? rawInfo.lower.some(wordMatch) : rawJoined.split("\n").some(wordMatch)))
                      : wordMatch(getRawPrimaryHay(entry, rawJoined)))
                      || (cv.wordBmps.length > 0 && anyBmpHit(cv.wordBmps, i));
                    if (primaryHit) {
                      if (26 > best) best = 26;
                    } else {
                      const secondaryHit = hasNewline
                        ? (wordMatch(descL) || wordMatch(paramL))
                        : (secondaryHay && wordMatch(secondaryHay));
                      if (secondaryHit && 14 > best) best = 14;
                    }
                  }
                }
              }
            }
          }
        }
        if (best === 0) {
          matchedAll = false;
          break;
        }
        totalScore += best;
      }
      if (!matchedAll && compactBonus === 0) continue;
      totalScore += compactBonus;
      if (entry.hot) totalScore += 18;
      scored.push({ entry, name: entry.name, score: totalScore });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.name.length - b.name.length || compareOpNames(a.name, b.name));
  const picked = limit > 0 ? scored.slice(0, limit) : scored;
  return picked.map(({ entry, score }) => ({
    op: entry.op,
    id: entry.id,
    name: entry.name,
    displayLabel: entry.displayLabel,
    bilingualName: opNameBi(entry.op),
    desc: entry.desc !== null ? entry.desc : opDesc(entry.op),
    cat: entry.cat,
    catName: entry.catName,
    family: entry.family,
    familyName: entry.famName || null,
    referenceOnly: entry.referenceOnly,
    tags: ensureTagInfo(entry, locale, catSig, opsLen).tags.slice(),
    hot: entry.hot,
    score,
  }));
}

function isCountedCatalogOp(op) {
  return !!op && op.id !== "cryptoTryAll" && !op.__virtual && !op.virtual;
}

let _catalogTreeCache = null;

/** Build category tree for navigation with exact Normal Edition family grouping & badges (no DOM). */
export function getCatalogTree() {
  const locale = getLocale();
  const catSig = categorySignature();
  const len = OPS.length;
  if (
    _catalogTreeCache
    && _catalogTreeCache.locale === locale
    && _catalogTreeCache.catSig === catSig
    && _catalogTreeCache.opsRefs.length === len
  ) {
    let same = true;
    const refs = _catalogTreeCache.opsRefs;
    const cats = _catalogTreeCache.opsCats;
    for (let i = 0; i < len; i++) {
      if (OPS[i] !== refs[i] || OPS[i].cat !== cats[i]) {
        same = false;
        break;
      }
    }
    if (same) return _catalogTreeCache.tree;
  }

  const byCat = new Map();
  const opsRefs = new Array(len);
  const opsCats = new Array(len);
  for (let i = 0; i < len; i++) {
    const op = OPS[i];
    opsRefs[i] = op;
    opsCats[i] = op.cat;
    let bucket = byCat.get(op.cat);
    if (!bucket) {
      bucket = [];
      byCat.set(op.cat, bucket);
    }
    bucket.push(op);
  }

  const tree = [];
  for (let ci = 0; ci < CATEGORIES.length; ci++) {
    const c = CATEGORIES[ci];
    if (c.id === "home") continue;
    const rawItems = byCat.get(c.id) || [];
    // Mirror Normal Edition: pin stegSolve first in stegoFile
    const items = c.id === "stegoFile"
      ? [...rawItems].sort((a, b) => (a.id === "stegSolve" ? -1 : b.id === "stegSolve" ? 1 : 0))
      : rawItems;

    // Single-pass O(n) family grouping (identical order and shape to src/ui/sideNav.js)
    const famMembersMap = new Map();
    for (let i = 0; i < items.length; i++) {
      const op = items[i];
      if (op.family) {
        let members = famMembersMap.get(op.family);
        if (!members) {
          members = [];
          famMembersMap.set(op.family, members);
        }
        members.push(op);
      }
    }

    const entries = [];
    const seenFam = new Set();
    let counted = 0;
    const opsOut = new Array(items.length);
    for (let i = 0; i < items.length; i++) {
      const op = items[i];
      if (isCountedCatalogOp(op)) counted++;
      const localizedName = opName(op);
      opsOut[i] = {
        id: op.id,
        name: localizedName,
        family: op.family || null,
        familyLabel: op.familyLabel || null,
        requiresBridge: Boolean(op.requiresBridge),
        scope: op.scope || null,
        referenceOnly: Boolean(op.referenceOnly),
      };
      if (op.family) {
        if (seenFam.has(op.family)) continue;
        seenFam.add(op.family);
        const members = famMembersMap.get(op.family) || [];
        const famTitle = FAMILY_NAMES[op.family] || op.family;
        entries.push({
          kind: "family",
          family: op.family,
          name: famTitle,
          defaultOpId: members[0]?.id || op.id,
          count: members.length,
          members: members.map((m) => ({
            id: m.id,
            name: opName(m),
            familyLabel: m.familyLabel || opName(m),
            requiresBridge: Boolean(m.requiresBridge),
            scope: m.scope || null,
            referenceOnly: Boolean(m.referenceOnly),
          })),
        });
      } else {
        entries.push({
          kind: "op",
          id: op.id,
          name: localizedName,
          requiresBridge: Boolean(op.requiresBridge),
          scope: op.scope || null,
          referenceOnly: Boolean(op.referenceOnly),
          hot: _hotSet.has(op.id),
        });
      }
    }
    tree.push({
      id: c.id,
      name: catName(c),
      icon: c.icon,
      plugin: Boolean(c.plugin),
      count: counted,
      entries,
      ops: opsOut,
    });
  }

  _catalogTreeCache = { locale, catSig, opsRefs, opsCats, tree };
  return tree;
}

const BOM_CHARSETS = new Set(CHARSETS.filter((c) => c.bom).map((c) => c.label));
const VALID_DIRECTIONS = ["encode", "decode", "run"];

/**
 * Pure operation execution pipeline.
 * Handles lazy loading, SM module self-test gate, IO view decoding/encoding,
 * binary file inputs, object-input fields, limit guards, and artifact extraction.
 */
export async function executeOp(opId, opts = {}) {
  const start = typeof performance !== "undefined" ? performance.now() : Date.now();
  const warnings = [];
  const canonical = canonicalOpId(opId);

  try {
    await ensureOp(canonical);
    if (isProtectedSmOp(canonical)) {
      await ensureSmModuleReady();
    }
    const op = getOp(canonical);
    if (!op) throw new Error(`Unknown operation: ${opId}`);

    const dirs = operationDirections(op);
    const hasExplicitDir = opts.dir != null && opts.dir !== "";
    let dir;
    if (hasExplicitDir) {
      const requestedDir = String(opts.dir);
      if (!VALID_DIRECTIONS.includes(requestedDir) || !dirs.includes(requestedDir)) {
        const err = new Error(`Operation ${op.id} does not support direction "${requestedDir}"`);
        err.code = "INVALID_DIRECTION";
        err.meta = { opId: op.id, requestedDirection: requestedDir, supportedDirections: dirs };
        throw err;
      }
      dir = requestedDir;
    } else {
      dir = dirs.includes("run") ? "run" : dirs.includes("encode") ? "encode" : dirs[0];
    }

    const fn = op[dir];
    if (typeof fn !== "function") {
      const err = new Error(`Operation ${op.id} does not support direction "${dir}"`);
      err.code = "INVALID_DIRECTION";
      err.meta = { opId: op.id, requestedDirection: dir, supportedDirections: dirs };
      throw err;
    }

    const runtimeCallbacks = {};
    const confirmNetwork = typeof opts.confirmNetwork === "function"
      ? opts.confirmNetwork
      : (typeof opts.params?.confirmNetwork === "function" ? opts.params.confirmNetwork : null);
    if (confirmNetwork) runtimeCallbacks.confirmNetwork = confirmNetwork;
    const signal = opts.signal ?? opts.params?.signal ?? null;
    if (signal && typeof signal === "object" && "aborted" in signal) runtimeCallbacks.signal = signal;

    const baseParams = { ...defaultParams(op), ...(opts.params || {}) };
    delete baseParams.confirmNetwork;
    delete baseParams.signal;

    const inputRule = ioPresentationRule(op, 'input', dir, baseParams);
    const outputRule = ioPresentationRule(op, 'output', dir, baseParams);
    const inputView = inputRule?.owner === 'operation' ? 'text' : opts.inputView || inputRule?.defaultView || 'text';
    const inputCharset = opts.inputCharset || "auto";
    const outputView = outputRule?.owner === 'operation' ? 'text' : opts.outputView || outputRule?.defaultView || 'text';
    const outputCharset = opts.outputCharset || "auto";
    const keepBom = Boolean(opts.keepBom);
    const bitOrder = normalizeBitOrder(opts.bitOrder || "msb");
    for (const [scope, rule, view] of [['input', inputRule, inputView], ['output', outputRule, outputView]]) {
      if (rule && ![...COMMON_IO_VIEWS, ...(rule.extraViews || [])].includes(view)) throw new Error(`Unsupported ${scope} representation: ${view}`);
    }

    let textInput = safeStr(opts.input);
    let rawBytes = opts.rawBytes == null ? null : inputBytes(opts.rawBytes);

    if (!rawBytes && inputView !== "text") {
      const parsedBytes = viewToBytes(textInput, inputView, { bitOrder });
      rawBytes = parsedBytes;
      if (!op.acceptsBytes) {
        const cs = inputCharset === "auto" ? "utf-8" : normalizeCharset(inputCharset);
        const dec = decodeText(parsedBytes, { charset: cs, keepBom, strict: true });
        textInput = dec.text;
        if (dec.warnings?.length) warnings.push(...dec.warnings);
      }
    } else if (!rawBytes && op.acceptsBytes && textInput.length > 0 && inputRule?.owner === "view") {
      const cs = inputCharset === "auto" ? "utf-8" : normalizeCharset(inputCharset);
      const useBom = keepBom && BOM_CHARSETS.has(cs);
      const enc = encodeText(textInput, { charset: cs, bom: useBom });
      rawBytes = enc instanceof Uint8Array ? enc : enc?.bytes;
    }

    const runParams = {
      ...baseParams,
      ...(rawBytes ? { rawBytes } : {}),
      ...(opts.fileName ? { fileName: opts.fileName, _fileName: opts.fileName } : {}),
      ...(opts.fileMime ? { fileMime: opts.fileMime, _fileMime: opts.fileMime } : {}),
    };

    let invocationInput = textInput;
    let cloneableParams = runParams;
    if (opts.fields && typeof opts.fields === "object" && Object.keys(opts.fields).length > 0) {
      const normalized = normalizeInput(op, { schemaVersion: 1, opId: op.id, direction: dir, inputKind: rawBytes ? "bytes" : "text", input: rawBytes || textInput, fileName: opts.fileName, mime: opts.fileMime, fields: opts.fields, params: runParams, ...(opts.files ? { files: opts.files } : {}) });
      const adapted = legacyInvocation(op, normalized);
      invocationInput = adapted.input;
      cloneableParams = adapted.params;
    }
    const invocationParams = (runtimeCallbacks.confirmNetwork || runtimeCallbacks.signal)
      ? { ...cloneableParams, ...runtimeCallbacks }
      : cloneableParams;

    if (runtimeCallbacks.signal?.aborted) {
      const abortErr = new Error("Operation cancelled");
      abortErr.code = "EBCTF_CANCELLED";
      abortErr.cancelled = true;
      throw abortErr;
    }

    const ci = opts.bypassCustom ? null : getCustomImpl(op.id);
    const useCustom = Boolean(ci && ci.enabled && ci.code && ci.code.trim());
    const rawResult = useCustom
      ? await runCustomWithTimeout({
          opId: op.id,
          code: ci.code,
          dir,
          input: invocationInput,
          params: cloneableParams,
          rawBytes: cloneableParams.rawBytes || null,
        }, {
          translate: t,
          onWarning: opts.onCustomWarning,
          confirmMainThread: opts.confirmCustomMainThread,
        }).then((r) => {
          if (r.warning) warnings.push(r.warning);
          if (!r.ok) throw new Error(r.error + (r.line ? `（第 ${r.line} 行）` : ""));
          return r.out;
        })
      : await withLimitContext(
          { opId: op.id, direction: dir },
          () => Promise.resolve(fn(invocationInput, invocationParams)),
          opts.confirmLimit ? { confirmLimit: opts.confirmLimit } : undefined
        );

    const files = productFileEntries(rawResult);
    warnings.push(...productWarnings(rawResult));
    let outputText = "";
    let outputBytes = null;

    if (typeof rawResult === "string") {
      outputText = rawResult;
    } else if (rawResult instanceof Uint8Array) {
      outputBytes = rawResult;
      const loss = decodeUtf8Lossless(rawResult);
      outputText = loss.ok ? loss.text : bytesToHex(rawResult);
    } else if (rawResult && typeof rawResult === "object") {
      if (rawResult.bytes instanceof Uint8Array) outputBytes = rawResult.bytes;
      if (typeof rawResult.text === "string") outputText = rawResult.text;
      else if (rawResult.bytes instanceof Uint8Array) {
        outputBytes = rawResult.bytes;
        outputText = bytesToHex(rawResult.bytes);
      } else {
        outputText = JSON.stringify(rawResult, null, 2);
      }
    } else if (rawResult != null) {
      outputText = String(rawResult);
    }

    let displayOutput = outputText;
    if (outputView !== "text") {
      const bytesForView = outputBytes || (files.length === 1 && files[0]?.bytes instanceof Uint8Array ? files[0].bytes : null);
      if (bytesForView) displayOutput = bytesToView(bytesForView, outputView, { bitOrder });
      else warnings.push(t('ui.io.textOutputNoop', outputView));
    }

    const mediaPlan = planDataUrlMedia(outputText);
    const enrichedFiles = files.map((f) => {
      const mime = resolveImageMime(f.mime, f.bytes) || f.mime || "application/octet-stream";
      const preview = imagePreviewPlan(mime, f.bytes.length);
      return {
        ...f,
        mime,
        size: f.bytes.length,
        previewPlan: preview,
      };
    });

    const elapsedMs = Math.round(((typeof performance !== "undefined" ? performance.now() : Date.now()) - start) * 100) / 100;

    const productState = productExecutionStatus(rawResult);
    return {
      ok: productState.status === "ok",
      status: productState.status,
      code: productState.error?.code || null,
      meta: rawResult?.error?.meta ?? rawResult?.meta ?? null,
      cancelled: productState.status === "cancelled",
      opId: op.id,
      dir,
      text: displayOutput,
      rawText: outputText,
      rawResult,
      files: enrichedFiles,
      mediaPlan,
      classification: classifyResult(rawResult),
      elapsedMs,
      warnings,
      isSecretOutput: rawResult?.sensitive === true || isResultSecretOp(op.id, op),
      error: productState.error?.message || null,
    };
  } catch (err) {
    const elapsedMs = Math.round(((typeof performance !== "undefined" ? performance.now() : Date.now()) - start) * 100) / 100;
    const isCancelled = Boolean(
      err?.cancelled === true
      || err?.code === "EBCTF_CANCELLED"
      || err?.code === "TASK_CANCELLED"
      || err?.name === "AbortError"
    );
    const isTimeout = Boolean(
      !isCancelled && (err?.code === "EBCTF_TIMEOUT" || err?.code === "TASK_TIMEOUT")
    );
    const status = isCancelled ? "cancelled" : isTimeout ? "timeout" : "error";
    const code = typeof err?.code === "string" && err.code
      ? err.code
      : (isCancelled ? "EBCTF_CANCELLED" : isTimeout ? "EBCTF_TIMEOUT" : "EXECUTION_ERROR");
    const meta = err && typeof err.meta === "object" && err.meta !== null ? err.meta : null;
    return {
      ok: false,
      status,
      code,
      meta,
      cancelled: isCancelled,
      opId: canonical,
      dir: opts.dir || "run",
      text: "",
      rawText: "",
      rawResult: null,
      files: [],
      mediaPlan: [],
      classification: null,
      elapsedMs,
      warnings,
      isSecretOutput: false,
      error: err?.message ? String(err.message) : String(err),
    };
  }
}

/**
 * Generate sanitized Markdown + JSON operation report (byte-exact output for non-secret ops).
 * Matches contract verified by tools/key_report_check.mjs.
 */
export function buildOpReport({ opId, dir, input = "", fileName = "", params = {}, result }) {
  const op = getOp(opId);
  const secretOut = Boolean(result?.isSecretOutput || (op && isResultSecretOp(op.id, op)));
  const { value: payload, stripped } = sanitizeReport({
    tool: "EBCrypto",
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
    operation: {
      id: opId,
      name: op ? opName(op) : opId,
      direction: dir,
    },
    input: {
      text: SECRET_INPUT_OPS.includes(opId) ? "[REDACTED]" : safeStr(input),
      ...(fileName ? { fileName } : {}),
    },
    params: params || {},
    output: {
      ok: Boolean(result?.ok),
      text: safeStr(result?.text ?? ""),
      elapsedMs: result?.elapsedMs ?? 0,
      files: (result?.files || []).map((f) => ({ name: f.name, mime: f.mime, size: f.size ?? f.bytes?.length ?? 0 })),
      ...(result?.error ? { error: result.error } : {}),
    },
  }, {
    opId,
    op,
    sensitiveKeys: (op?.params || []).filter((p) => p.sensitive).map((p) => p.key),
    outputSensitive: secretOut,
  });

  const outText = safeStr(payload?.output?.text ?? "");
  const jsonStr = JSON.stringify(payload, null, 2);
  const md = [
    `# EBCrypto Report · ${payload?.operation?.name || opId} (${opId})`,
    "",
    `- Version: \`v${APP_VERSION}\``,
    `- Direction: \`${dir}\``,
    `- Status: ${result?.ok ? "OK" : "ERROR"} (${result?.elapsedMs ?? 0} ms)`,
    ...(stripped?.length ? [`- Redacted: ${stripped.length} field(s)`] : []),
    "",
    "## Output",
    "",
    "```text",
    outText,
    "```",
    "",
    "## Structured JSON",
    "",
    "```json",
    jsonStr,
    "```",
    "",
  ].join("\n");

  return {
    fileName: `ebcrypto-report-${opId}.md`,
    markdown: md,
    report: payload,
  };
}

/** Run an ordered multi-step recipe chain purely in-memory. */
export async function runRecipeSteps(steps, input, { rawBytes = null, fileName = "" } = {}) {
  let currentText = safeStr(input);
  let currentBytes = rawBytes || null;
  let currentFileName = fileName;
  let lastFiles = [];
  const trace = [];

  for (let i = 0; i < (steps || []).length; i++) {
    const step = steps[i];
    if (!step || step.enabled === false) {
      trace.push({ index: i, opId: step?.opId || "", skipped: true, ok: true, output: currentText });
      continue;
    }
    const res = await executeOp(step.opId, {
      dir: step.dir,
      input: currentText,
      rawBytes: currentBytes,
      fileName: currentFileName,
      params: step.params || {},
    });
    const op = getOp(step.opId);
    trace.push({
      index: i,
      opId: step.opId,
      name: op ? opName(op) : step.opId,
      dir: res.dir,
      ok: res.ok,
      output: res.text,
      files: res.files,
      elapsedMs: res.elapsedMs,
      error: res.error,
    });
    if (!res.ok) {
      return { ok: false, failedAt: i, error: res.error, finalOutput: currentText, finalFiles: lastFiles, steps: trace };
    }
    currentText = res.text;
    lastFiles = res.files || [];
    if (lastFiles.length === 1 && !currentText) {
      currentBytes = lastFiles[0].bytes;
      currentFileName = lastFiles[0].name;
    } else {
      currentBytes = null;
      currentFileName = "";
    }
  }

  return { ok: true, failedAt: -1, error: null, finalOutput: currentText, finalFiles: lastFiles, steps: trace };
}

/** Pure multi-format instant converter (QuickConv). */
export function quickConvert(rawInput) {
  const s = safeStr(rawInput);
  const bytes = TE.encode(s);
  const hexSpaced = bytesToHex(bytes, { space: true });
  const hexPlain = bytesToHex(bytes);
  const b64 = bytesToB64(bytes);
  const b64url = b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const binary = Array.from(bytes, (b) => b.toString(2).padStart(8, "0")).join(" ");
  const decimalBytes = Array.from(bytes, (b) => String(b)).join(" ");
  const octalBytes = Array.from(bytes, (b) => b.toString(8).padStart(3, "0")).join(" ");
  const unicodeEsc = Array.from(s, (ch) => {
    const cp = ch.codePointAt(0);
    return cp <= 0xffff ? "\\u" + cp.toString(16).padStart(4, "0") : "\\u{" + cp.toString(16) + "}";
  }).join("");
  let urlEnc = "";
  try { urlEnc = encodeURIComponent(s); } catch { urlEnc = s; }
  const htmlEsc = s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  // Integer radix conversions if input looks like an integer
  let intConversions = null;
  const trimmed = s.trim();
  if (/^(?:0x[0-9a-fA-F]+|0b[01]+|0o[0-7]+|-?\d+)$/.test(trimmed)) {
    try {
      const n = BigInt(trimmed);
      intConversions = {
        dec: n.toString(10),
        hex: (n < 0n ? "-0x" + (-n).toString(16) : "0x" + n.toString(16)),
        bin: (n < 0n ? "-0b" + (-n).toString(2) : "0b" + n.toString(2)),
        oct: (n < 0n ? "-0o" + (-n).toString(8) : "0o" + n.toString(8)),
      };
    } catch { /* ignore */ }
  }

  return {
    chars: [...s].length,
    utf16Units: s.length,
    utf8Bytes: bytes.length,
    hex: hexPlain,
    hexSpaced,
    base64: b64,
    base64url: b64url,
    binary,
    decimalBytes,
    octalBytes,
    urlEncoded: urlEnc,
    unicodeEscape: unicodeEsc,
    htmlEntities: htmlEsc,
    reversed: [...s].reverse().join(""),
    intConversions,
  };
}

/** Pure character / codepoint / invisible character inspector. */
export function inspectCharacters(text) {
  const s = safeStr(text);
  const chars = [...s];
  let invisibleCount = 0;
  let nonAsciiCount = 0;
  const items = chars.slice(0, 4096).map((ch, idx) => {
    const cp = ch.codePointAt(0);
    const bytes = TE.encode(ch);
    const utf8 = bytesToHex(bytes, { space: true, upper: true });
    const utf16 = Array.from({ length: ch.length }, (_, k) =>
      "0x" + ch.charCodeAt(k).toString(16).toUpperCase().padStart(4, "0")
    ).join(" ");
    const isInvisible =
      cp < 0x20 ||
      cp === 0x7f ||
      (cp >= 0x80 && cp <= 0x9f) ||
      [0x00a0, 0x00ad, 0x034f, 0x180e, 0x200b, 0x200c, 0x200d, 0x200e, 0x200f,
       0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2060, 0x2061, 0x2062, 0x2063,
       0x2064, 0xfeff, 0xfffc].includes(cp);
    if (isInvisible) invisibleCount++;
    if (cp > 0x7f) nonAsciiCount++;
    return {
      index: idx,
      char: ch,
      display: isInvisible ? `·U+${cp.toString(16).toUpperCase().padStart(4, "0")}·` : ch,
      codePoint: `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`,
      decimal: cp,
      utf8,
      utf16,
      isInvisible,
    };
  });

  return {
    totalChars: chars.length,
    truncated: chars.length > 4096,
    utf8Bytes: TE.encode(s).length,
    invisibleCount,
    nonAsciiCount,
    items,
  };
}

/** Lazy loaders for GM compliance, smart audit, OFD, OCSP, cipher trace, and plugins. */
export const gm = {
  getSmModuleStatus,
  ensureSmModuleReady,
  loadStandardsData: () => import("../core/gmStandardsData.js"),
  loadStandardChapters: () => import("../core/gmStandardChapters.js"),
  loadEvalProject: () => import("../core/gmEvalProject.js"),
  loadAsn1Parse: () => import("../core/asn1Parse.js"),
  loadGmt0005: () => import("../core/gmt0005.js"),
  loadSmSelfTest: () => import("../core/smSelfTest.js"),
  loadCryptoTryAll: () => import("../core/cryptoTryAll.js"),
  loadSm2: () => import("../core/sm2.js"),
  loadHashExt: () => import("../core/hashExt.js"),
  loadClassicDh: () => import("../core/classicDh.js"),
  loadOcsp: () => import("../core/ocspTool.js"),
  loadGmEval: () => import("../core/gmEvalScoring.js"),
  loadRsaAudit: () => import("../core/rsaSmartAudit.js"),
  loadEccAudit: () => import("../core/eccWeaknessAudit.js"),
  loadBlockAudit: () => import("../core/blockModeAudit.js"),
  loadCbcMacForge: () => import("../core/cbcMacForge.js"),
  loadParamParser: () => import("../core/cryptoParamParser.js"),
  loadCipherTrace: () => import("../core/blockCipherTrace.js"),
  loadOfdSeal: () => import("../core/ofdSealVerify.js"),
  loadKeyConv: () => import("../core/keyFormatConvert.js"),
  loadCertTools: () => import("../core/certTools.js"),
  loadCertIssue: () => import("../core/certIssue.js"),
  loadCmsBuild: () => import("../core/cmsBuild.js"),
  loadCmsVerify: () => import("../core/cmsVerify.js"),
  loadRfc3161: () => import("../core/rfc3161.js"),
  loadSm2Coop: () => import("../core/sm2CoopAndZe.js"),
  loadSm9Ext: () => import("../core/sm9Ext.js"),
};

/** Lazy plugin host, MCP bridge & offline pack access (zero UI dependency). */
export const plugins = {
  loadHost: viewsPlugins.loadHost,
  loadMcpBridge: viewsPlugins.loadMcpBridge,
  loadMcpRuntime: viewsPlugins.loadMcpRuntime,
  loadOfflinePacks: viewsPlugins.loadOfflinePacks,
  loadHelloCipher: () => import("../plugin/examples/hello-cipher/index.js"),
  builtinAddons: [
    {
      id: "dcode-extras-2026-10",
      name: "dCode 经典密码与符号扩展包 (Beta)",
      nameEn: "dCode Classic Ciphers & Symbols Addon (Beta)",
      url: "./addons/dcode-extras-2026-10/index.js",
    },
    {
      id: "hello-cipher",
      name: "Hello Cipher 示例插件",
      nameEn: "Hello Cipher Sample Plugin",
      url: "./src/plugin/examples/hello-cipher/index.js",
      builtin: true,
    },
  ],
};

/** Smart decode (Home 一把梭) APIs. */
export const smart = {
  runMagic,
  cancelMagic,
  pauseMagic,
  resumeMagic,
  magicDecode,
  STRENGTH_LEVELS,
  STRENGTH_PRESETS,
  SCOPES,
  BRUTE_OPS,
  resolveDecodeConfig,
  loadLastConfig,
  saveLastConfig,
  listProfiles,
  loadProfile,
  saveProfile,
  deleteProfile,
  defaultScopeConfig,
  opPoolByCat,
  opsForLevel,
  normalizeScopeBundle,
  loadTargetConfig,
  saveTargetConfig,
  defaultTargetConfig,
  compileTarget,
  literalMatcher,
  groupSingleCandidates,
  CTF_HOT,
  CTF_HOT_META,
  loadFileAnalysis: () => import("../core/fileAnalysis.js"),
  loadImageAnalysis: () => import("../core/imageAnalysis.js"),
  loadAudioAnalysis: () => import("../core/audioAnalysis.js"),
  loadSevenZip: () => import("../core/sevenzip.js"),
  loadExhaustiveDecode: viewsSpecial.loadExhaustiveDecode,
};

/** Batch CSV & multi-file batch APIs. */
export const batch = {
  verifiedOps: BATCH_TASK_OPS,
  limits: BATCH_TASK_LIMITS,
  schemaForOp: csvSchemaForOp,
  buildTemplate: csvBuildTemplate,
  tasksFromCsv: csvTasksFromCsv,
  resultsToCsv: csvResultsToCsv,
  resultsToJson: csvResultsToJson,
  collectArtifacts: csvCollectArtifacts,
  artifactsToZipEntries: csvArtifactsToZipEntries,
  createBatchTaskRunner,
  createFileBatchRunner,
  fileBatchArtifacts,
  normalizeFileBatchProduct,
  planBatch,
  runBatch,
  buildZip,
  makeCancelToken,
};

/** EDU knowledge APIs. */
export const edu = {
  ready: eduContentReady,
  getSync: getEduSync,
  aliasesSync: eduAliasesSync,
  ensureEn: ensureEduEn,
  loadEduImages: viewsEduAssets.loadEduImages,
  loadEduImagesEn: viewsEduAssets.loadEduImagesEn,
};

/** Internationalization APIs. */
export const i18n = {
  t,
  tBilingual,
  tParam,
  getLocale,
  setLocale,
  locales,
  localeCoverage,
  onLocaleChange,
  initLocale,
  warmEnglish,
  getDir,
  LOCALE_META,
  CN_BASE_LOCALES,
  isCnBaseLocale,
  fallbackLocale,
};

/** Complete ToolboxEngine namespace object passed into any decoupled UI shell. */
export function createToolboxEngine() {
  return {
    version: APP_VERSION,
    init: initEngine,
    CATEGORIES,
    OPS,
    FAMILY_NAMES,
    CROSS_LISTED_BY_CAT,
    getCategories: () => CATEGORIES,
    getOps: () => OPS,
    getOpsByCat: opsByCat,
    getOp,
    canonicalOpId,
    getFamilyGroup: familyGroup,
    getCatalogTree,
    getOpViewSpec,
    ensureOp,
    ensureCat,
    ensureAll,
    preloadIdle,
    lazyStats,
    catName,
    opName,
    opNameBi,
    opDesc,
    actionLabel,
    operationTagItems,
    activeFieldsForDirection,
    searchOps,
    warmupSearchIndex,
    executeOp,
    runOpOffThread: (opId, input, params, opts, host) => runOpOffThread(
      opId,
      input,
      params,
      opts,
      { translate: t, ...(host && typeof host === "object" ? host : {}) },
    ),
    cancelOpRun,
    forceCancelOpRun,
    opRunBusy,
    buildOpReport,
    runRecipeSteps,
    quickConvert,
    inspectCharacters,
    gm,
    plugins,
    smart,
    batch,
    edu,
    i18n,
    views: {
      quickConv: viewsQuickConv,
      inspect: viewsInspect,
      codeImg: viewsCodeImg,
      special: {
        ...viewsSpecial,
        loadTokenizerPresets: () => import("../core/tokenizerPresets.js"),
      },
      recipe: viewsRecipe,
    },
    secret: {
      isResultSecretOp,
      sanitizeReport,
      sanitizeDraftRecord,
      migrateDraftRecord,
      filterParams,
      isSensitiveParamKey,
      isSensitiveFieldArea,
      opIdFromDraftId,
      policyVersion,
      SECRET_INPUT_OPS,
      SENSITIVE_PARAM_LIST,
      SENSITIVE_FIELD_LIST,
    },
    paramFile: {
      PARAMETER_FILE_LIMIT,
      decodeParameterFile,
      parameterFilePolicy,
      fieldFileImport,
    },
    io: {
      CHARSETS,
      VIEWS,
      COMMON_IO_VIEWS,
      detectBom,
      decodeText,
      encodeText,
      bytesToView,
      viewToBytes,
      normalizeCharset,
      normalizeBitOrder,
      ioPresentationRule,
      ioPresentationExtraViews,
      bytesToHex,
      hexToBytes,
      bytesToB64,
      b64ToBytes,
      PRODUCT_INLINE_MAX_BYTES,
      IMAGE_PREVIEW_MAX_BYTES,
      IMAGE_PREVIEW_MAX_COUNT,
    },
    rand: {
      RAND_MODES,
      opUsesRandom,
      opExternalRand,
      externalRandLib,
      warmupServer,
      randomBytes,
      systemBytes,
      getRandConfig,
      setRandConfig,
      onRandConfigChange,
      isServerReady,
    },
    env: {
      bridgeHealth,
      loadBridgeTransport: viewsPlugins.loadBridgeTransport,
      loadLicense,
      OPENSOURCE_LICENSE,
      licensePublicKeyFingerprint,
      resolveLicenseBranding,
      displayAppName,
      LOCAL_QUOTE,
      showLocalQuote,
      FOUNDER_CONTRIBUTOR,
      OTHER_CONTRIBUTORS,
      getCustomImpl,
      listEnabledOpIds,
    },
    customImpl: {
      getCustomImpl,
      listEnabledOpIds,
      runCustomWithTimeout,
    },
    getRelatedOps: (opId, opts = {}) =>
      getRelatedOps(opId, { limit: 8, isLoaded: (id) => Boolean(getOp(id)), ...opts }),
    nodeview: headlessNodeview,
  };
}

export default createToolboxEngine;
