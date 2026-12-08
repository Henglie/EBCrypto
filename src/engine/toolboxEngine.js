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
  defaultParams,
  familyGroup,
  FAMILY_NAMES,
  inferIoMode,
  canonicalOpId,
} from "../core/registry.js";
import { ensureOp, ensureCat, ensureAll, preloadIdle, lazyStats } from "../core/lazyCore.js";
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
  SECRET_INPUT_OPS,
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
import { withLimitContext } from "../core/limitGuard.js";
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
import { displayAppName } from "../core/branding.js";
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

/** Initialize engine: i18n, global label hook for registry params, license metadata. */
export async function initEngine() {
  if (typeof globalThis !== "undefined") {
    globalThis.__ebctfT = t;
  }
  if (!_initialized) {
    _initialized = true;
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
      filePolicy = parameterFilePolicy(op, p);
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

function hasWordMatch(hay, term) {
  if (!hay || !term) return false;
  if (/^[a-z0-9_-]+$/i.test(term)) {
    return new RegExp(`(?:^|[^a-z0-9])${escapeRx(term)}(?:$|[^a-z0-9])`, "i").test(hay);
  }
  return hay.includes(term);
}

function normTagTerm(value) {
  const s = safeStr(value);
  try { return s.normalize("NFKC").toLowerCase(); } catch { return s.toLowerCase(); }
}

/** Localized tag items (id, label, search terms) matching Normal UI operationTags.js, zero DOM. */
export function operationTagItems(op, params = {}) {
  const actionKind = operationMetadata(op, params).actionKind;
  return operationTags(op, params).map((id) => {
    const split = id.indexOf(":");
    const axis = id.slice(0, split);
    const value = id.slice(split + 1);
    const key = axis === "category" ? "cat." + value
      : axis === "family" ? "fam.name." + value
      : axis === "verb" ? operationVerbLabelKey(value, actionKind)
      : "tag." + id;
    const translated = t(key);
    const label = translated !== key ? translated
      : axis === "family" ? FAMILY_NAMES[value] || value
      : axis === "category" ? CATEGORIES.find((cat) => cat.id === value)?.name || value
      : value;
    return { id, label, terms: [id, value, label].map(normTagTerm) };
  });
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

/** Expand search tokens with CJK/ASCII splitting, action-word stripping & shared synonym groups. */
function expandQueryTokens(rawQuery) {
  const split = splitTagQueryTokens(rawQuery);
  const tagTerms = split.tags;
  const joinedText = split.text.toLowerCase();
  if (!joinedText && !tagTerms.length) return { textTerms: [], tagTerms: [], compactQuery: "" };
  const compactQuery = joinedText.replace(/\s+/g, "");
  const splitParts = splitCjkAscii(joinedText).split(/\s+/).filter(Boolean);
  const stripped = splitParts
    .filter((term) => !ACTION_WORD_STRIP_RE.test(term))
    .map((term) => {
      const core = term.replace(ACTION_SUFFIX_RE, "");
      return core.length >= 2 ? core : term;
    });
  const finalParts = stripped.length ? stripped : splitParts;
  const textTerms = [];
  for (const part of finalParts) {
    const variants = new Set([part, ...synonymsOf(part)]);
    for (const grp of SYNONYM_GROUPS) {
      if (grp.some((w) => w.toLowerCase() === part)) {
        for (const w of grp) variants.add(w.toLowerCase());
      }
    }
    textTerms.push({ raw: part, variants: [...variants] });
  }
  const wholeSyns = compactQuery.length >= 2 ? synonymsOf(compactQuery) : [];
  return { textTerms, tagTerms, compactQuery, wholeSyns };
}

let _pinyinCache = null;
function getOpPinyinKeys(op, opAliases) {
  if (!_pinyinCache) _pinyinCache = new Map();
  const k = op.id + "|" + getLocale();
  if (_pinyinCache.has(k)) return _pinyinCache.get(k);
  const keys = pinyinKeys(opName(op) + " " + safeStr(op.name), opAliases);
  _pinyinCache.set(k, keys);
  return keys;
}

function collectOpParamTokens(op) {
  const list = op.params || op.actionParams || [];
  if (!Array.isArray(list) || !list.length) return "";
  const out = [];
  for (const p of list) {
    if (!p) continue;
    if (p.key) out.push(p.key);
    if (p.label) out.push(p.label);
    if (Array.isArray(p.options)) {
      for (const opt of p.options) {
        if (opt && typeof opt === "object") {
          if (opt.value != null) out.push(String(opt.value));
          if (opt.label != null) out.push(String(opt.label));
        } else if (opt != null) {
          out.push(String(opt));
        }
      }
    }
  }
  return out.join(" ").toLowerCase();
}

/** Fast unified search across all 1,030+ ops (name, zh/en, id, family, aliases, params, pinyin, tags, synonyms, CTF_HOT boost). */
export function searchOps(query, { limit = 60, catId = null } = {}) {
  const { textTerms, tagTerms, compactQuery, wholeSyns } = expandQueryTokens(query);
  const aliases = eduAliasesSync() || {};
  const catMap = new Map(CATEGORIES.map((c) => [c.id, catName(c)]));
  const hotSet = new Set(CTF_HOT || []);
  const scored = [];

  for (const op of OPS) {
    if (catId && op.cat !== catId) continue;
    const idL = op.id.toLowerCase();
    const nameL = opName(op).toLowerCase();
    const nameCompact = nameL.replace(/\s+/g, "");
    const origL = safeStr(op.name).toLowerCase();
    const origCompact = origL.replace(/\s+/g, "");
    const descL = opDesc(op).toLowerCase();
    const famName = op.family ? (FAMILY_NAMES[op.family] || op.family) : "";
    const famL = (safeStr(op.family) + " " + famName).toLowerCase();
    const paramL = collectOpParamTokens(op);
    const rawAliases = aliases[op.id] || [];
    const expandedAliases = expandAliases(`${nameL} ${origL} ${descL} ${idL} ${paramL}`, rawAliases);
    const opAliases = expandedAliases.map((a) => safeStr(a).toLowerCase());
    const opAliasesCompact = opAliases.map((a) => a.replace(/\s+/g, ""));
    const pyKeys = getOpPinyinKeys(op, rawAliases);
    const tagItems = operationTagItems(op);
    const tags = tagItems.map((x) => x.id.toLowerCase());
    const displayLabel = famName && !nameL.includes(famName.toLowerCase()) ? `${famName} - ${opName(op)}` : opName(op);

    if (tagTerms.length > 0 && !matchesTagItems(tagItems, tagTerms)) continue;

    if (textTerms.length === 0) {
      scored.push({
        op,
        id: op.id,
        name: opName(op),
        displayLabel,
        bilingualName: opNameBi(op),
        desc: opDesc(op),
        cat: op.cat,
        catName: catMap.get(op.cat) || op.cat,
        family: op.family || null,
        familyName: famName || null,
        referenceOnly: Boolean(op.referenceOnly),
        tags,
        hot: hotSet.has(op.id),
        score: hotSet.has(op.id) ? 20 : 10,
      });
      continue;
    }

    // Whole compact phrase match (e.g. "base64隐写" === "base64隐写" or exact alias)
    let compactBonus = 0;
    if (compactQuery) {
      if (idL === compactQuery || nameCompact === compactQuery || origCompact === compactQuery) {
        compactBonus = 140;
      } else if (opAliasesCompact.some((a) => a === compactQuery)) {
        compactBonus = 115;
      } else if (wholeSyns.some((w) => {
        const wc = w.replace(/\s+/g, "");
        return wc && (nameCompact === wc || origCompact === wc || idL === wc || opAliasesCompact.includes(wc));
      })) {
        compactBonus = 95;
      } else if (nameCompact.includes(compactQuery) || origCompact.includes(compactQuery)) {
        compactBonus = 70;
      }
    }

    let totalScore = 0;
    let matchedAll = true;
    for (const term of textTerms) {
      let best = 0;
      const r = term.raw;
      const rComp = r.replace(/\s+/g, "");
      if (idL === r || nameL === r || origL === r || nameCompact === rComp) best = Math.max(best, 110);
      else if (opAliases.some((a) => a === r) || opAliasesCompact.some((a) => a === rComp)) best = Math.max(best, 92);
      else if (idL.startsWith(r) || nameL.startsWith(r) || origL.startsWith(r)) best = Math.max(best, 80);
      else if (hasWordMatch(nameL, r) || hasWordMatch(origL, r) || hasWordMatch(idL, r)) best = Math.max(best, 64);
      else if (opAliases.some((a) => hasWordMatch(a, r))) best = Math.max(best, 52);
      else if (hasWordMatch(paramL, r)) best = Math.max(best, 44);
      else if (pyKeys.some((pk) => pk === r)) best = Math.max(best, 72);
      else if (pyKeys.some((pk) => pk.startsWith(r))) best = Math.max(best, 50);
      else if (famL.trim() && hasWordMatch(famL, r)) best = Math.max(best, 38);
      else if (hasWordMatch(descL, r)) best = Math.max(best, 30);
      else if (tags.some((tg) => tg.includes(r))) best = Math.max(best, 28);
      else if (idL.includes(r) || nameL.includes(r) || origL.includes(r) || nameCompact.includes(rComp)) best = Math.max(best, 20);
      else if (opAliases.some((a) => a.includes(r)) || opAliasesCompact.some((a) => a.includes(rComp))) best = Math.max(best, 18);
      else if (pyKeys.some((pk) => pk.includes(r))) best = Math.max(best, 16);
      else if (descL.includes(r) || paramL.includes(r)) best = Math.max(best, 10);
      else {
        for (const v of term.variants) {
          if (v === r) continue;
          const vc = v.replace(/\s+/g, "");
          if (idL === v || nameL === v || origL === v || nameCompact === vc || opAliases.includes(v) || opAliasesCompact.includes(vc)) {
            best = Math.max(best, 42);
            break;
          }
          if (hasWordMatch(nameL, v) || hasWordMatch(origL, v) || hasWordMatch(idL, v) || opAliases.some((a) => hasWordMatch(a, v))) {
            best = Math.max(best, 26);
          } else if (hasWordMatch(descL, v) || hasWordMatch(paramL, v)) {
            best = Math.max(best, 14);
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
    if (hotSet.has(op.id)) totalScore += 18;
    scored.push({
      op,
      id: op.id,
      name: opName(op),
      displayLabel,
      bilingualName: opNameBi(op),
      desc: opDesc(op),
      cat: op.cat,
      catName: catMap.get(op.cat) || op.cat,
      family: op.family || null,
      familyName: famName || null,
      referenceOnly: Boolean(op.referenceOnly),
      tags,
      hot: hotSet.has(op.id),
      score: totalScore,
    });
  }

  scored.sort((a, b) => b.score - a.score || a.name.length - b.name.length || a.name.localeCompare(b.name));
  return limit > 0 ? scored.slice(0, limit) : scored;
}

/** Build category tree for navigation with exact Normal Edition family grouping & badges (no DOM). */
export function getCatalogTree() {
  return CATEGORIES.filter((c) => c.id !== "home").map((c) => {
    const rawItems = opsByCat(c.id, { includeReferences: true });
    // Mirror Normal Edition: pin stegSolve first in stegoFile
    const items = c.id === "stegoFile"
      ? [...rawItems].sort((a, b) => (a.id === "stegSolve" ? -1 : b.id === "stegSolve" ? 1 : 0))
      : rawItems;
    // Build family-grouped display entries (identical to src/ui/sideNav.js)
    const entries = [];
    const seenFam = new Set();
    for (const op of items) {
      if (op.family) {
        if (seenFam.has(op.family)) continue;
        seenFam.add(op.family);
        const members = items.filter((m) => m.family === op.family);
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
          name: opName(op),
          requiresBridge: Boolean(op.requiresBridge),
          scope: op.scope || null,
          referenceOnly: Boolean(op.referenceOnly),
          hot: Boolean(CTF_HOT && (typeof CTF_HOT.has === "function" ? CTF_HOT.has(op.id) : Array.isArray(CTF_HOT) && CTF_HOT.includes(op.id))),
        });
      }
    }
    return {
      id: c.id,
      name: catName(c),
      icon: c.icon,
      plugin: Boolean(c.plugin),
      count: items.length,
      entries,
      ops: items.map((op) => ({
        id: op.id,
        name: opName(op),
        family: op.family || null,
        familyLabel: op.familyLabel || null,
        requiresBridge: Boolean(op.requiresBridge),
        scope: op.scope || null,
        referenceOnly: Boolean(op.referenceOnly),
      })),
    };
  });
}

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
    const dir = opts.dir && dirs.includes(opts.dir)
      ? opts.dir
      : (dirs.includes("run") ? "run" : dirs.includes("encode") ? "encode" : dirs[0]);

    const fn = op[dir];
    if (typeof fn !== "function") {
      throw new Error(`Operation ${op.id} does not support direction "${dir}"`);
    }

    const baseParams = { ...defaultParams(op), ...(opts.params || {}) };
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
    } else if (!rawBytes && op.acceptsBytes && textInput.length > 0 && inputRule?.owner !== "operation") {
      const cs = inputCharset === "auto" ? "utf-8" : normalizeCharset(inputCharset);
      const enc = encodeText(textInput, { charset: cs, keepBom });
      rawBytes = enc instanceof Uint8Array ? enc : enc?.bytes;
    }

    const runParams = {
      ...baseParams,
      ...(rawBytes ? { rawBytes } : {}),
      ...(opts.fileName ? { fileName: opts.fileName, _fileName: opts.fileName } : {}),
      ...(opts.fileMime ? { fileMime: opts.fileMime, _fileMime: opts.fileMime } : {}),
    };

    let invocationInput = textInput;
    let invocationParams = runParams;
    if (opts.fields && typeof opts.fields === "object" && Object.keys(opts.fields).length > 0) {
      const normalized = normalizeInput(op, { schemaVersion: 1, opId: op.id, direction: dir, inputKind: rawBytes ? "bytes" : "text", input: rawBytes || textInput, fileName: opts.fileName, mime: opts.fileMime, fields: opts.fields, params: runParams, ...(opts.files ? { files: opts.files } : {}) });
      const adapted = legacyInvocation(op, normalized);
      invocationInput = adapted.input;
      invocationParams = adapted.params;
    }

    const ci = opts.bypassCustom ? null : getCustomImpl(op.id);
    const useCustom = Boolean(ci && ci.enabled && ci.code && ci.code.trim());
    const rawResult = useCustom
      ? await runCustomWithTimeout({
          opId: op.id,
          code: ci.code,
          dir,
          input: invocationInput,
          params: invocationParams,
          rawBytes: invocationParams.rawBytes || null,
        }).then((r) => {
          if (r.warning) warnings.push(r.warning);
          if (!r.ok) throw new Error(r.error + (r.line ? `（第 ${r.line} 行）` : ""));
          return r.out;
        })
      : await withLimitContext(
          { opId: op.id, direction: dir },
          () => Promise.resolve(fn(invocationInput, invocationParams))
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
      const bytesForView = outputBytes || (files.length === 1 && !outputText ? files[0].bytes : null);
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
    return {
      ok: false,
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
      url: "./addons/hello-cipher/index.js",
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
    executeOp,
    runOpOffThread,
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
      special: viewsSpecial,
      recipe: viewsRecipe,
    },
    secret: {
      isResultSecretOp,
      sanitizeReport,
      sanitizeDraftRecord,
      migrateDraftRecord,
      filterParams,
      isSensitiveParamKey,
      SECRET_INPUT_OPS,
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
      loadLicense,
      OPENSOURCE_LICENSE,
      licensePublicKeyFingerprint,
      resolveLicenseBranding,
      displayAppName,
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
    nodeview: headlessNodeview,
  };
}

export default createToolboxEngine;
