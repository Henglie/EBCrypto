import { isResultSecretOp, sanitizeReport, isSensitiveParamKey, SECRET_INPUT_OPS } from "./core/secretPolicy.js";
import { literalMatcher, groupSingleCandidates } from "./core/magic/smartCandidates.js";
import { createTargetEditor, renderCandidateRow, highlightResult } from "./ui/smartResultView.js";
import { classifyResult } from "./core/resultTypes.js";
import { renderResultActions } from "./ui/resultActions.js";
import { localTokenizerPanel } from './ui/localTokenizerPanel.js';
import { attachParameterHints } from './ui/parameterHints.js';
import { operationTagItems, splitTagQuery, matchesTagQuery, renderOperationTags, updateOperationTags } from './ui/operationTags.js';
import { renderSymbolOutputStrip, clearSymbolOutputStrip } from "./ui/symbolOutputStrip.js";
import { mountRelatedOpsSection } from "./ui/relatedOpsSection.js";
import { resultSearchState } from "./ui/resultFilter.js";
import { loadTargetConfig } from "./core/magic/signals.js";
/*
 * main.js — 入口 + UI 驱动（全部由 registry 声明式渲染）。
 *
 * 职责：
 * 1. import 各算法模块（副作用注册进 OPS）。
 * 2. 按 CATEGORIES 渲染左侧导航，按 OPS 渲染分类下的功能。
 * 3. 选中一个 op → 渲染操作面板（参数表单 + 双栏 IO + 中间操作条）。
 * 4. 首页「一把梭」：对输入跑 Magic 智能识别（综合分排序 + crib 过滤 + intensive 暴力）。
 * 5. 顶栏：主题切换、检查更新（占位）、GitHub（占位）。
 *
 * 无框架、无构建，原生 ES module。状态极简：当前视图 view + 当前 op + 方向 dir。
 */
import { CATEGORIES, OPS, opsByCat, getOp, defaultParams, register, familyGroup, FAMILY_NAMES, inferIoMode } from "./core/registry.js";
import { PRESENTATION_CHANGE, categoryVisible, operationVisible, routeVisible } from './engine/presentationPreferences.js';
import { ensureOp, ensureCat, ensureAll, preloadIdle } from "./core/lazyCore.js";
import { isProtectedSmOp, ensureSmModuleReady } from "./core/smModuleGate.js";
import { OP_FILE_MAP } from "./core/lazyTables.generated.js";
import { t, tBilingual, tParam, getLocale, setLocale, locales, onLocaleChange, initLocale, warmEnglish, getDir, LOCALE_META, localeCoverage, mergeDict, isCnBaseLocale, fallbackLocale } from "./i18n/index.js";
import { downloadBytes, cloudWarnGate, fmtByteSize, isCloudDeploy } from "./ui/download.js";
import { productFileEntries, PRODUCT_INLINE_MAX_BYTES, IMAGE_PREVIEW_MAX_BYTES, IMAGE_PREVIEW_MAX_COUNT, base64DecodedSize, dataUrlDecodedSize, planDataUrlMedia, resolveImageMime, imagePreviewPlan } from "./core/productResult.js";
import { magicFilterReset, filterMagicCands, filterBruteCands, magicFilterBar } from "./ui/resultFilter.js";
import { magicDecode } from "./core/magic/magic.js";
import { runMagic, cancelMagic, pauseMagic, resumeMagic } from "./core/magic/magicClient.js"; // 真多线程调度（Worker 优先，降级主线程）+ 中断/暂停接管
import { createResultToc } from "./ui/resultToc.js"; // 一键解码结果右侧浮动缩略目录
import { batchPanel } from "./ui/batchPanel.js"; // 批处理面板（多文件 / 目录 + ZIP）
import { planBatch as batchPlanBatch, runBatch as batchRunBatch, buildZip as batchBuildZip, makeCancelToken as batchMakeCancelToken } from "./core/batchRun.js"; // 批处理内核
import { buildTemplate as csvBuildTemplate, tasksFromCsv as csvTasksFromCsv } from "./core/batchCsv.js"; // CSV 批量任务：模板与逐行解析
import { resultsToCsv as csvResultsToCsv, resultsToJson as csvResultsToJson, collectArtifacts as csvCollectArtifacts, artifactsToZipEntries as csvArtifactsToZipEntries } from "./core/batchTaskExport.js"; // CSV 批量任务：结果导出
import { createBatchTaskRunner } from "./core/batchTaskRunner.js"; // CSV 批量任务：独立 Worker 队列
// fileAnalysis / imageAnalysis / audioAnalysis（智能分析三链，含 QR·pcap·inflate·音频子树）已改懒载，见 ensureAnalysisChains()
import { loadLicense, OPENSOURCE_LICENSE, PUBLIC_KEY_B64, licensePublicKeyFingerprint } from "./core/license.js";
import { prepareLicenseBranding, resolveLicenseBranding } from './core/licenseBranding.js';
import { displayAppName, showLocalQuote, LOCAL_QUOTE } from './core/branding.js';
import { OTHER_CONTRIBUTORS } from './core/contributors.js';
import { refreshManifestBranding } from './ui/appBranding.js';
import { analyze7zFile } from "./core/sevenzip.js"; // 7z 拖入文件真列表/解压（wasm 缺失降级）
import { cryptoTryAll } from "./core/cryptoTryAll.js";
import { bridgeHealth } from "./core/localBridge.js";
import { fetchLocalBridge } from "./core/bridgeTransport.js";
import { icon as iconSvg } from "./ui/icons.js";
import { HLSpring } from "./ui/spring.js"; // 弹簧动效内核（总开关 ebctf.springMotion）
import { initTopbarMenu } from "./ui/topbarMenu.js";
import { initMotionPreferences } from "./ui/motionPreferences.js";
import { initSharedControls } from "./ui/sharedControls.js";
import { createPageTransition, captureListPositions, animateListPositions, initScrollElevation } from "./ui/navigationMotion.js";
import { createSideNav } from "./ui/sideNav.js";
import { createEduCardController, parseInline, invalidateAlgoLinkIndex, warmupAlgoLinkIndex } from "./ui/eduCardView.js";
import { operationActionLabelKey, operationMetadata, operationVerbLabelKey } from "./core/operationMetadata.js";
import { attachOpWorkbench } from "./ui/opWorkbench.js";
import { disposeSpecialWorkbenches } from "./ui/specialWorkbench.js";
import { attachFieldTools } from "./ui/fieldTools.js";
import { activeFieldsForDirection, operationFieldInvocation, fieldFileImport } from "./core/objectInputContract.js";
import { ioParameterViewOwned } from "./core/ioPresentation.js";
import { createOpFeedback } from "./ui/opFeedback.js";
import { showToast, runControlAction } from './ui/controlFeedback.js';
import { writeClipboardText } from './ui/clipboard.js';
import { initExpressiveMotion, finishExpressiveMotion, enterSurface, exitSurface } from "./ui/expressiveMotion.js";
import { initOpLayout } from "./ui/layoutPreferences.js";
import { attachFamilyOverflow } from "./ui/familyOverflow.js";
import { createWorkspaceDrafts, newDraftIdentity } from "./ui/workspaceDrafts.js";
// pinyinSearch（拼音全拼/首字母搜索兼容层，含 58KB 数据表）已改懒载，见 ensurePinyinSearch()，首屏闭包 -29KB gz
import { FONT_PLANES, loadFontPlane, fontStatus, onFontStatusChange, humanSize, preloadAllPlanes, prepareContentFont, waitForContentFont } from "./ui/fontLoader.js";
import { CTF_HOT, CTF_HOT_META } from "./core/ctfPresets.js";
import { eduContentReady, eduAliasesSync } from "./core/eduContent.defer.js"; // 科普数据懒加载门面（zh 分片 1.4MB 退出首屏关键路径）
let eduContentSettled = false; // true = 懒加载已落定（成功或失败），renderEduCard 不再等待补渲
eduContentReady().then(() => {
  eduContentSettled = true;
  invalidateAlgoLinkIndex();
  if (_appBootReady) warmupAlgoLinkIndex({ getLocale, ops: OPS, opName });
});
import { renderMathIn } from "./ui/katexLoader.js";
import { showLoadingScreen, setLoadingProgress, hideLoadingScreen } from "./ui/loadingScreen.js";
import { APP_VERSION } from "./core/version.js";
import { renderEnhancedView, invisibleReport, invisibleToggle } from "./ui/inputEnhance.js";
import { openEnvPanel } from "./ui/envPanel.js";
// 「增强随机安全」每 op 内嵌勾选框 + 档位标识；启动接线（读存储→注入随机源单例）。
import { renderRandSecureToggle, installRandConfig, currentRandMode, serverArmed, loadRandConfig } from "./ui/randSecurePanel.js";
import { opUsesRandom, opExternalRand, externalRandLib } from "./core/randOps.js"; // 随机性 op 白名单 + 「随机来自内置库」清单
import { RAND_MODES, warmupServer } from "./core/randSource.js";
import { resolveDecodeConfig, loadLastConfig, saveLastConfig } from "./core/decodeProfile.js"; // 解码强度档 → op 白名单 + 预算
import { normalizeAudioPreviewMinutes, readFileAudioPreviewMinutes, fmtAudioPreviewMinutes } from "./core/audioPreview.js"; // 音频仅分析前 N 分钟（解码强度·文件页编辑）
import { isExplicitRunOp, explicitRunHint, isLazyRunOp, lazyRunHint, manualRunHint } from "./core/explicitRun.js"; // 重运算 op 显式触发白名单 + 图像惰执行清单
import { productExecutionStatus, productWarnings } from "./core/productStatus.js";
import { runOpOffThread, cancelOpRun, opRunBusy } from "./core/opRunClient.js"; // 重 op 独立线程执行（可取消/超时）
import { setLimitMessageBuilder, withLimitContext } from "./core/limitGuard.js";
import { openDecodeStrength } from "./ui/decodeStrength.js"; // 「解码强度」弹窗（5 档滑块 + 参与算法多选 + 命名方案）
import { applyAccent, enableHctEngine, DEFAULT_ACCENT, resetAccent } from "./ui/dynamicColor.js"; // M3 动态取色（HSL 近似 + HCT 精确引擎）
import { themeVariant, applyThemeVariant } from "./ui/themePicker.js";
import { attachEditorToolbar } from "./ui/editorToolbar.js"; // 通用编辑框工具条（记事本化，全站复用）
import { createIoEditorFrame, syncIoEditorFrame } from './ui/ioEditorFrame.js';
import { attachIoCodingToolbar } from "./ui/ioCodingToolbar.js"; // 全局 I/O 编码 + 文本/字节双模
import { attachTextContextMenu } from "./ui/textContextMenu.js"; // 编辑框右键文本处理菜单
import { attachEditHistory } from "./ui/editHistory.js"; // 通用编辑框撤销/重做（contenteditable/textarea）
import { ioArea } from "./ui/ioArea.js";
import { loadFavorites, isFavorite, toggleFavorite, openFavMenu } from "./ui/favorites.js";
// 自定义算法（魔改）——UI 开关/编辑器 + Worker 沙箱执行（magic/穷举侧排除）
import { renderCustomToggle } from "./ui/customImplEditor.js";
import { getCustomImpl, listEnabledOpIds } from "./core/customImplStore.js";
import { runCustomWithTimeout, cancelCustomImpl } from "./core/customImplClient.js";

// ---------- i18n 包装 ----------
// t 缺 key 时回退到 key 本身；这里再包一层：查不到就回退 registry 里的中文字面量
// 这样未翻译的 op（i18n key 表未补全的）显示原中文而非裸 key。
function catName(cat) {
  const k = "cat." + cat.id;
  const s = t(k);
  return s === k ? cat.name : s;
}
function opName(op) {
  const k = "op." + op.id + ".name";
  const s = t(k);
  return s === k ? op.name : s;
}
// 一键解码/穷举结果卡区显示 op 名用「中文 (English)」双语（便于对照）
// 但左侧菜单/op 面板标题仍走 opName 单语。双语只在结果卡渲染层用 opNameBi。
function opNameBi(op) {
  return tBilingual("op." + op.id + ".name", op.name);
}

function familyName(famId, fallback) {
  if (!famId) return fallback || "";
  const k = "fam.name." + famId;
  const s = t(k);
  if (s !== k) return s;
  return FAMILY_NAMES[famId] || fallback || famId;
}

// 暴露给独立视图模块（recipeView / exhaustiveView）复用，避免它们反向 import main.js
if (typeof window !== "undefined") {
  window.__ebctfOpName = opName;
  window.__ebctfOpNameBi = opNameBi;
  window.__ebctfT = (k, ...a) => t(k, ...a);
  window.__ebctfTParam = (s) => tParam(s);
  window.__ebctfFamilyName = familyName;
  window.__ebctfIsCnBase = (loc) => isCnBaseLocale(loc);
  window.__ebctfFallbackLocale = (loc) => fallbackLocale(loc);
  window.__ebctfCatName = (id) => catNameById(id);
  window.__ebctfToast = (m) => toast(m);
}
// 限额确认文案走 i18n；缺 key 时 limitGuard 回退内置中文。
setLimitMessageBuilder(({ kind, label, actual, soft, hard, unit }) => {
  const key = kind === "hard" ? "ui.limit.hard"
    : kind === "notice" ? "ui.limit.softNotice"
      : "ui.limit.softConfirm";
  const s = t(key, label, actual, unit, soft, hard);
  return s === key ? null : s;
});
function opDesc(op) {
  if (!op.desc) return "";
  const k = "op." + op.id + ".desc";
  const s = t(k);
  return s === k ? op.desc : s;
}
function allOpsLabel() {
  const k = "ui.nav.allOps";
  const s = t(k);
  if (s !== k) return s;
  return isCnBaseLocale() ? "全部算法" : "All Operations";
}
function tl(key, zh, en) {
  const s = t(key);
  if (s !== key) return s;
  return isCnBaseLocale() ? zh : en;
}

// 副作用导入：各算法模块在加载时 register 自己。新增算法模块时在此加一行。
// 古典补全组（古典二：VIC/Phillips/Bellaso/Slidefair/Collon/DancingMen/Zodiac/Three-square/Monome-Binome，classic 双向，多源向量对拍）
// 编码补全组（编码一：Kuznyechik/IBAN/镜像字母/玛雅·巴比伦·埃及数字/圣书体/SGA/神秘学字母/信号旗，radix+fancy+block，多源向量对拍）
// 取证补全组（取证一：SSDEEP 模糊哈希/LZNT1 解压/注释域提取，hash+forensic，多源对拍）
import "./core/opensslDec.js"; // OpenSSL Salted__ 一步式口令加解密
import "./core/sssefs.js"; // sssEFs v1.2 兼容文件加密
import "./core/opStubs.js"; // 惰载 stub 播种（须先于 detect 四件套求值）
import "./core/detectExt.js"; // detect 补全扩展层
import "./core/detectExt2.js"; // detect 大表补强（82 op 补 detect，提升一把梭命中率）

import { renderRecipe, disposeRecipeView, rState as recipeState, clearRecipeIO, addRecipeOpAt, addRecipeFamilyAt, appendRecipeOpToTail, openRecipeFamilyAtTail } from "./ui/recipeView.js"; // 配方链 UI
// —— inspect / quickconv 两视图懒载（两子树 12 文件退出首屏闭包，约 -108KB gz）——
// 首次切入对应视图才动态 import（视图切换=用户手势）；文件仍在 SW 预缓存（不匹配 EXCLUDE_RULES），离线可用。
// dispose 未加载时为 no-op（切走时 _inspectMod 尚未 resolve → 模块无 DOM 实例，无需清理）。
let _inspectMod = null, _quickConvMod = null, _stegSolveMod = null, _stegSolveModLoaded = null, _lovelyPngMod = null, _lovelyPngModLoaded = null, _rsaCtfMod = null, _rsaCtfModLoaded = null, _auditMod = null, _auditLoaded = null, _gmMod = null, _gmLoaded = null, _gmEvalMod = null, _netConsentMod = null, _traceDrawerMod = null;
let _inspectLoaded = null, _quickConvLoaded = null;
function loadAuditView() {
  return _auditMod || (_auditMod = import("./ui/cryptoAuditView.js").then(m => { _auditLoaded = m; return m; }).catch((e) => { _auditMod = null; throw e; }));
}
function loadGmView() {
  return _gmMod || (_gmMod = import("./ui/gmComplianceView.js").then(m => { _gmLoaded = m; return m; }).catch((e) => { _gmMod = null; throw e; }));
}
function disposeGmView() {
  if (_gmLoaded) { try { _gmLoaded.disposeGmComplianceView?.(); } catch { /* ignore */ } }
}
function loadGmEvalView() {
  return _gmEvalMod || (_gmEvalMod = import("./ui/gmEvalView.js").catch((e) => { _gmEvalMod = null; throw e; }));
}
function loadNetworkConsentModal() {
  return _netConsentMod || (_netConsentMod = import("./ui/networkConsentModal.js").catch((e) => { _netConsentMod = null; throw e; }));
}
function loadCipherTraceDrawer() {
  return _traceDrawerMod || (_traceDrawerMod = import("./ui/cipherTraceDrawer.js").catch((e) => { _traceDrawerMod = null; throw e; }));
}
function disposeAuditView() {
  if (_auditLoaded) { try { _auditLoaded.disposeCryptoAuditView(); } catch { /* ignore */ } }
}
function loadInspectView() {
  return _inspectMod || (_inspectMod = import("./ui/universalViewer.js").then(m => { _inspectLoaded = m; return m; }).catch((e) => { _inspectMod = null; throw e; }));
}
function loadQuickConvView() {
  return _quickConvMod || (_quickConvMod = import("./ui/quickConv.js").then(m => { _quickConvLoaded = m; return m; }).catch((e) => { _quickConvMod = null; throw e; }));
}
function loadStegSolvePage() {
  return _stegSolveMod || (_stegSolveMod = import("./ui/stegSolvePage.js")
    .then((m) => { _stegSolveModLoaded = m; return m; })
    .catch((e) => { _stegSolveMod = null; _stegSolveModLoaded = null; throw e; }));
}
function loadLovelyPngPage() {
  return _lovelyPngMod || (_lovelyPngMod = import("./ui/lovelyPngPage.js")
    .then((m) => { _lovelyPngModLoaded = m; return m; })
    .catch((e) => { _lovelyPngMod = null; _lovelyPngModLoaded = null; throw e; }));
}
function loadRsaCtfPage() {
  return _rsaCtfMod || (_rsaCtfMod = import("./ui/rsaCtfPage.js")
    .then((m) => { _rsaCtfModLoaded = m; return m; })
    .catch((e) => { _rsaCtfMod = null; _rsaCtfModLoaded = null; throw e; }));
}
function disposeInspectView() {
  if (_inspectMod) _inspectMod.then((m) => m.disposeUniversalViewer()).catch(() => {});
}
function disposeStegSolveView() {
  const stillOnPage = () => state.view === "op" && state.opId === "stegSolve";
  if (_stegSolveModLoaded) {
    if (!stillOnPage()) {
      try { _stegSolveModLoaded.disposeStegSolvePage(); } catch { /* ignore */ }
    }
    return;
  }
  if (_stegSolveMod) {
    _stegSolveMod.then((m) => { if (!stillOnPage()) m.disposeStegSolvePage(); }).catch(() => {});
  }
}
function disposeLovelyPngView() {
  const stillOnPage = () => state.view === "op" && state.opId === "lovelyPng";
  if (_lovelyPngModLoaded) {
    if (!stillOnPage()) {
      try { _lovelyPngModLoaded.destroyLovelyPngPage?.(); } catch { /* ignore */ }
    }
    return;
  }
  if (_lovelyPngMod) {
    _lovelyPngMod.then((m) => { if (!stillOnPage()) m.destroyLovelyPngPage?.(); }).catch(() => {});
  }
}
function disposeRsaCtfView() {
  const stillOnPage = () => state.view === "op" && state.opId === "rsaCtfWorkbench";
  if (_rsaCtfModLoaded) {
    if (!stillOnPage()) {
      try { _rsaCtfModLoaded.disposeRsaCtfPage?.(); } catch { /* ignore */ }
    }
    return;
  }
  if (_rsaCtfMod) {
    _rsaCtfMod.then((m) => { if (!stillOnPage()) m.disposeRsaCtfPage?.(); }).catch(() => {});
  }
}
import { renderCodeImageViewer, disposeCodeImageViewer, openCodeImagePreview } from "./ui/codeImageViewer.js"; // 编码图鉴查询器（图形编码对照图）
import { renderAllOpsView } from "./ui/allOpsView.js"; // 全部算法平铺矩阵页
import { renderReferenceTable } from './ui/referenceTables.js';
import { refreshMobileDrawerLabels } from "./ui/mobileDrawer.js"; // ≤860px 导航抽屉：自注入汉堡/遮罩；navRail() 窄屏返回 false 配合完整导航
import { synonymsOf, expandAliases, SYNONYM_GROUPS } from "./ui/searchSynonyms.js"; // 图像/视频/编码等同义词检索（只改检索，不改 op 名）
import { exhaustiveDecode } from "./core/exhaustiveDecode.js"; // 穷举全解并入首页智能解码（末尾追加可折叠区）
import { expandableInput, ensureExpStyles, openExpandModal } from "./ui/expandableInput.js";
import { attachParameterField, cleanParamWhitespace } from './ui/parameterField.js';
import { parameterFilePolicy, decodeParameterFile } from './core/parameterFile.js';
import { attachModalLifecycle, releaseAllModals, closeModalSurface } from "./ui/modalLifecycle.js"; // 密钥/IV/crib 可展开输入框 + 弹层样式注入
import { decompileBytes, formatResult as formatDecompileResult } from "./core/exebridge.js"; // 拖入分派用
// 以下模块已注册 op 且有 detect 的须排在下方 detectExt3/detectSupplement 之前，避免 detect 覆盖顺序错乱。
import "./core/detectExt3.js"; // EASY 30 op detect 补齐（须在所有 op 注册后）
import "./core/detectSupplement.js"; // 编码类 detect 覆盖补齐（须在所有 op 注册后）
import { decodeUtf8Lossless } from "./core/bytesIo.js";

// BOM 保真的严格 UTF-8 解码（bytesIo 单一源）：非法序列抛 TypeError（同旧 fatal TextDecoder 语义），
// 唯一行为差异是合法 BOM（U+FEFF 开头）不再被静默吞掉。
function _decodeUtf8Fatal(bytes) {
  const r = decodeUtf8Lossless(bytes);
  if (!r.ok) throw new TypeError(r.reason);
  return r.text;
}

// 静态壳已可见。仅异步初始化确实等得久时盖屏，避免短启动也等一次完整的退场。
const startupLoadingTimer = setTimeout(() => {
  showLoadingScreen();
  setLoadingProgress(60, "ui.loading.ui");
}, 120);

// ---------- DOM 句柄 ----------
const $nav = document.getElementById("sidenav");
const $ws = document.getElementById("workspace");

// ---------- 应用状态 ----------
const state = {
  view: "home",         // "home" | "op"
  opId: null,           // 当前 op id
  dir: "decode",        // "encode" | "decode"
  params: {},           // 当前 op 的参数值
  navCollapsed: false,  // 侧栏 rail 折叠态（仿 Win11 任务管理器：只留图标）
  expandedCats: [],     // 展开二级菜单的分类 id 集合（支持多个同时展开，非手风琴）
 // 首页一把梭输入缓存（切到别的菜单再回首页，输入/工具栏不丢）
  home: { input: "", crib: "", intensive: false },
  _routing: false,      // 路由驱动渲染时置位，避免 selectOp 回写 hash 造成回环
  ioFont: 17,           // IO 框字号（会话态，不持久化），A-/A+ 调节，范围 11-28（默认 17）
  navW: 0,              // 侧栏拖拽宽度（会话态，不持久化，0=用 CSS 默认）
};
// 折叠态从 localStorage 恢复（记住用户偏好）
try { state.navCollapsed = localStorage.getItem("ebctf_nav_collapsed") === "1"; } catch { /* 隐私模式忽略 */ }

// 启动接线「增强随机安全」——读 ebctf_rand_config 注入 randSource 内存单例，
// 并订阅后续变更（含 randomSecure op 内切换档位）持久化。默认缺省 = system（行为不变）。
try { installRandConfig(); } catch { /* 存储异常按默认 system 兜底 */ }

const workspaceDrafts = createWorkspaceDrafts($ws, {
  onStorageError: () => toast(t("ui.workbench.draftStorageError")),
  onRestore: (key, record) => {
    if (!key.startsWith("op:")) return;
    const memo = record?.meta?.lastMemo;
    _lastOpOutput = memo?.opId === state.opId ? memo : null;
    if (_lastOpOutput) applyOpOutput(_lastOpOutput);
    const output = document.getElementById("ioOut");
    output?.__opFeedback?.set(output.classList.contains("error") ? "error" : output.hasAttribute('data-result-stale') ? 'stale' : _lastOpOutput ? "restored" : "idle");
  },
  onClear: () => {
    _convSeq++; clearTimeout(_paramConvertTimer);
    cancelOpRun(); cancelMagic();
    if (_activeFileCtrl) { _activeFileCtrl.cancelled = true; _activeFileCtrl = null; }
    _lastOpOutput = null; state.homeInput = "";
    document.getElementById("ioOut")?.__opFeedback?.set("idle");
    clearRecipeIO();
    revokeTransientPreviewUrls(); revokeFilePreviewUrls();
    _inspectLoaded?.clearUniversalViewerIO(); _quickConvLoaded?.clearQuickConvIO();
    for (const selector of [".onekey-out", ".file-report", "#ioOutMedia"]) $ws.querySelector(selector)?.replaceChildren();
    for (const host of $ws.querySelectorAll(".home-hero, .onekey-out")) if (host.__toc) destroyResultToc(host);
  },
});
window.addEventListener('pagehide', () => {
  const running = opRunBusy() || !!document.querySelector('.op-feedback[data-state="running"]');
  _convSeq++; // Drafts checkpoint first; unloading jobs cannot write back a late result.
  cancelOpRun();
  cancelMagic(); // pagehide 与 op 一并取消 magic，防止后台 Worker 继续跑
  // 切后台（visibilitychange hidden）不取消，仅页面真正卸载时释放自定义实现 Worker。
  try { cancelCustomImpl(); } catch { /* 无在途任务/环境不支持 */ }
  if (running) document.getElementById('ioOut')?.__opFeedback?.set('cancelled');
});

// ============ 工具函数 ============
function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") n.className = v;
    else if (k === "html") n.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children) {
    if (c == null) continue;
    n.append(c.nodeType ? c : document.createTextNode(c));
  }
  return n;
}
function msym(name, cls = "") {
  const span = el("span", { class: "msym " + cls });
  span.innerHTML = iconSvg(name);
  return span;
}

// 给非原生可聚焦元素（div 当按钮用）补键盘可达性：role=button + tabindex + Enter/Space 触发。
// 侧栏一级导航项、折叠开关、置顶项都是 div onclick，键盘用户 Tab 不到——用本 helper 补齐。
// 返回可摊进 el attrs 的对象（含 role/tabindex/onkeydown），fn 是激活回调（与 onclick 同）。
function keyBtn(fn) {
  return {
    role: "button",
    tabindex: "0",
    onkeydown: (e) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        fn(e);
      }
    },
  };
}

// 按 Unicode 码点统计，保留空白和换行。合并同一帧内的编辑与程序回填。
function attachCharCount(label, area, read = () => area.value) {
  const counter = el("span", { class: "io-char-count" });
  label.replaceChildren(el("span", { class: "io-count-label" }, label.textContent), counter);
  const unit = isCnBaseLocale() ? "字符" : "chars";
  let pending = false;
  function update() {
    pending = false;
    if (area._isFilePlaceholder && area._rawBytes) {
      counter.textContent = humanSize(area._rawBytes.length);
      return;
    }
    const text = read();
    let count = text.length;
    // 每个有效代理对只计一次，避免把大文本展开为字符数组。
    const pairs = /[\uD800-\uDBFF][\uDC00-\uDFFF]/g;
    while (pairs.test(text)) count--;
    counter.textContent = count + " " + unit;
  }
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(update);
  }
  if (area.classList.contains("io-readonly")) {
    new MutationObserver(schedule).observe(area, { childList: true, characterData: true, subtree: true });
  } else {
    area.addEventListener("input", schedule);
    area.addEventListener("edit-history-change", schedule);
  }
  update();
}

// 主 IO 编辑区工厂：contenteditable <div> 取代 <textarea>，让天珩全字库的
// OpenType 特性（calt/liga/ccmp 连字·上下文替换·组合）走正常文本渲染管线真正生效
// （textarea 渲染限制会吞掉这些特性）。
// 关键设计：在 div 上把 .value 代理到 textContent（纯文本，杜绝 HTML 注入 + 保留换行语义）
// 这样原有大量 `el.value` 读写代码几乎无需改动即可透明工作。
// - readonly:true → contenteditable="false"（仍可选中复制），加 .io-readonly 类
// - placeholder → data-placeholder + CSS :empty::before 模拟（div 无原生 placeholder）
// - 粘贴强制纯文本（execCommand insertText / clipboardData text/plain）
// - Enter 插入纯 "\n"（避免浏览器塞 <div>/<br> 导致 textContent 丢换行）
// 编辑框记事本化——全选 / 导出 / 快捷键。
// 全选 io-area（textarea 与 contenteditable div 两种形态都要处理）。
function selectAllIO(area) {
  try {
    if (typeof area.select === "function") { area.select(); return; }
 // contenteditable div：用 Range 选中全部子节点
    const sel = window.getSelection();
    if (!sel) return;
    const range = document.createRange();
    range.selectNodeContents(area);
    sel.removeAllRanges();
    sel.addRange(range);
    area.focus();
  } catch { /* 忽略 */ }
}
// 导出文本为 .txt 文件（纯前端 Blob，零外发）。fname 缺省带时间戳。
function exportTextAsFile(text, fname) {
  try {
    const name = fname || ("ebctf-" + new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19) + ".txt");
    const blob = new Blob([text == null ? "" : String(text)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch { /* 忽略 */ }
}

/*
 * 操作报告导出（MD + 内嵌 JSON）。
 * 只记录**本次真实运行**的输入/输出/参数与错误文本，不推断、不补全未验证结论：
 * 输出区以 ✗ 开头即记 status=error 并原样保留错误信息。
 * 报告可能含敏感数据，下载前走 cloudWarnGate 同款提示（云端部署时）。
 */
/**
 * 多输入框 → 一次调用的 (text, params)。
 * 默认按 op.fieldsJoin 拼成单一输入串；op.fieldsMode === "slots" 的算法各输入同等级、不拼串，
 * 原样放进 params.fields，并把声明了 mirrorParam 的字段同步到旧参数通道（批处理 / 配方 / 分享链接仍读它）。
 */
function fieldInvocation(op, values, params, areas = []) {
  if (op.fieldsMode !== "slots") return { text: values.join(op.fieldsJoin ?? "\n"), params };
  const direction = op.run ? "run" : state.dir;
  const next = { ...params, fields: {} };
  op.fields.forEach((f, i) => {
    if (Array.isArray(f.directions) && !f.directions.includes(direction)) {
      if (f.mirrorParam) delete next[f.mirrorParam];
      return;
    }
    if (f.mode && !String(f.mode).split(",").includes(String(params.mode ?? ""))) return;
    // 字段框里是载入的二进制文件时，交真字节（框内 hex 只是显示）。
    const raw = areas[i] && areas[i]._rawBytes;
    next.fields[f.key] = raw != null
      ? fieldFileImport(f, params, op) === "text"
        ? { kind: "text", value: new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw) }
        : { kind: "bytes", value: raw, name: areas[i]._rawFileName || "input.bin", mime: areas[i]._rawFileMime || "application/octet-stream" }
      : { kind: "text", value: values[i] };
    if (f.mirrorParam) { state.params[f.mirrorParam] = values[i]; delete next[f.mirrorParam]; }
  });
  const fields = next.fields; delete next.fields;
  const call = operationFieldInvocation(op, fields, next, direction);
  return { text: call.input, params: call.params };
}

function fillOperationFields(op, values) {
  for (const field of op.fields || []) {
    const area = document.getElementById('fld_' + field.key);
    if (!area || !Object.prototype.hasOwnProperty.call(values, field.key)) continue;
    area._loadSeq = (area._loadSeq || 0) + 1;
    area.value = String(values[field.key]);
    area.dispatchEvent(new Event('input', { bubbles: true }));
    area._rawBytes = null; area._rawFileName = null; area._rawFileMime = null; area._isFilePlaceholder = false;
  }
}

function buildOpReport(op) {
  const inEl = document.getElementById("ioIn");
  const outEl = document.getElementById("ioOut");
  let input = "";
  if (inEl) input = inEl.value;
  else if (Array.isArray(op.fields)) {
    input = op.fields.filter((f) => !f || f.sensitive !== true).map((f) => (document.getElementById("fld_" + f.key)?.value ?? "")).join(op.fieldsJoin ?? "\n");
  }
  const output = outEl ? outAreaFullText(outEl) : "";
  const failed = /^✗/.test(output);
  const sensitiveKeys = (op.params || []).filter((d) => d && d.sensitive === true).map((d) => d.key);
  const rawParamEntries = (op.params || [])
    .map((d) => [d.key, state.params[d.key]])
    .filter(([, v]) => v !== undefined && v !== null && String(v) !== "")
    .map(([k, v]) => [k, String(v)]);
  const catName = (CATEGORIES.find((c) => c.id === op.cat) || {}).name || op.cat;
  const dirLabel = op.run && !(op.encode || op.decode) ? "run" : (state.dir === "encode" ? "encode" : "decode");
  const ts = new Date().toISOString();
  const outputSensitive = Boolean(_lastOpOutput && _lastOpOutput.opId === op.id && _lastOpOutput.value && _lastOpOutput.value.sensitive === true);
  const rawReport = {
    app: "EBCTF CodeBox",
    version: APP_VERSION,
    generatedAt: ts,
    op: { id: op.id, name: op.name, cat: op.cat, catName, direction: dirLabel },
    params: Object.fromEntries(rawParamEntries),
    input: { length: input.length, text: input },
    output: { length: output.length, status: failed ? "error" : "ok", text: output, ...(outputSensitive ? { sensitive: true } : {}) },
  };
  // 报告是显式下载，但仍按冻结策略剔除敏感键与结果段落；Markdown 正文与 JSON 共享同一脱敏副本，杜绝双通道泄漏。
  const json = sanitizeReport(rawReport, {
    opId: op.id,
    op,
    outputSensitive,
    sensitiveKeys,
    secretValues: (op.params || []).filter((d) => d && d.sensitive === true).map((d) => state.params[d.key]).filter(Boolean),
  }).value;
  const safeParamRows = Object.entries(json.params || {});
  const safeInput = typeof json.input?.text === "string" ? json.input.text : "";
  const safeOutput = typeof json.output?.text === "string" ? json.output.text : "";
  const fence = (s) => {
    // 围栏长度按内容里最长的连续反引号 +1，避免内容自带 ``` 破坏 Markdown
    const longest = (s.match(/`+/g) || []).reduce((m, r) => Math.max(m, r.length), 0);
    return "`".repeat(Math.max(3, longest + 1));
  };
  const fIn = fence(safeInput), fOut = fence(safeOutput), fJson = fence(JSON.stringify(json, null, 2));
  const md = [
    "# 操作报告 · " + op.name + "（" + op.id + "）",
    "",
    "- 生成时间：" + ts,
    "- 工具箱版本：v" + APP_VERSION,
    "- 操作：" + op.name + "（`" + op.id + "`）",
    "- 分类：" + catName + "（`" + op.cat + "`）",
    "- 方向：" + dirLabel,
    "- 参数：" + (safeParamRows.length ? safeParamRows.map(([k, v]) => "`" + k + "`=" + v).join("，") : "（无）"),
    "- 结果：" + (failed ? "失败（见输出区错误文本）" : "成功"),
    "",
    "## 输入（" + safeInput.length + " 字符）",
    "",
    fIn + "text",
    safeInput,
    fIn,
    "",
    "## 输出（" + safeOutput.length + " 字符）",
    "",
    fOut + "text",
    safeOutput,
    fOut,
    "",
    "## 机器可读",
    "",
    fJson + "json",
    JSON.stringify(json, null, 2),
    fJson,
    "",
    "> 本报告只记录本次实际运行的输入、输出与参数；未对结果做正确性判定，也不包含任何未验证的推断。",
    "",
  ].join("\n");
  return { md, name: "ebctf-report-" + op.id + "-" + ts.replace(/[:.]/g, "-").slice(0, 19) + ".md" };
}

// 给 io-area 挂记事本快捷键：Ctrl+A 全选（div 形态浏览器默认可能越界选到全页，显式接管）// Ctrl+S 导出为 txt（拦截浏览器保存网页）。Ctrl+Z 撤销走浏览器/contenteditable 原生，不干预。
function attachEditorShortcuts(area, opts = {}) {
  area.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === "a") { e.preventDefault(); selectAllIO(area); }
      else if (k === "s") { e.preventDefault(); exportTextAsFile(area.value, opts.exportName); }
    }
  });
}

function toast(msg) { return showToast(msg); }

// ---- 一键解码结果卡通用件（只读 / 完整复制 / 出处 / 目录着色）----
function copyPlainText(text, okMsg, button) {
  return runControlAction(button, () => writeClipboardText(text), {
    success: okMsg || t('ui.toast.copiedResult'), failure: t('ui.qc.copyFail'),
  });
}

function copyBtn(getText, label) {
  return el("button", {
    type: "button", class: "ok-copy-btn", title: label || t("ui.common.clickCopy"),
    onclick: (e) => { e.stopPropagation(); copyPlainText(getText(), t("ui.toast.copiedResult"), e.currentTarget); },
  }, msym("content_copy"), el("span", {}, label || t("ui.op.copy")));
}

let _resultValueSeq = 0;
// 展示可截断，复制始终取原文；展开重排高亮并作废旧的异步预览任务。
function readonlyResultValue(text, { limit = 500, className = "", signals = [], search = {} } = {}) {
  const full = String(text == null ? "" : text);
  const wrap = el("div", { class: "ok-val-wrap" });
  const val = ioArea({
    id: "result-value-" + (++_resultValueSeq),
    class: "ok-val " + className,
    readonly: true,
    "aria-label": t("ui.op.outTitle"),
  });
  const truncated = full.length > limit;
  let expanded = !truncated;
  const render = () => highlightResult(val, full, signals, search, expanded ? Infinity : limit);
  val.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "a") {
      event.preventDefault();
      selectAllIO(val);
    }
  });
  wrap.append(val);
  render();
  if (truncated) {
    const btn = el("button", {
      type: "button", class: "ok-expand", "aria-expanded": "false", "aria-controls": val.id,
    }, t("ui.common.expand", full.length));
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      expanded = !expanded;
      render();
      btn.setAttribute("aria-expanded", String(expanded));
      btn.textContent = expanded ? t("ui.common.collapse") : t("ui.common.expand", full.length);
    });
    wrap.append(btn);
  }
  return { wrap, val, getText: () => full };
}

let _tocCardSeq = 0;
function markTocCard(node, { title, color, badge, group } = {}) {
  node.id = node.id || "ok-toc-card-" + (++_tocCardSeq);
  node.dataset.tocTitle = title || "结果";
  node.dataset.tocColor = color || "var(--outline-var)";
  node.style.setProperty("--result-color", node.dataset.tocColor);
  if (badge) node.dataset.tocBadge = badge;
  if (group) node.dataset.tocGroup = group;
  return node;
}

function verdictColor(v) {
  if (v === "confirmed") return "var(--success)";
  if (v === "likely") return "var(--primary)";
  if (v === "ambiguous") return "var(--warning)";
  return "var(--outline-var)";
}

// 卡片“出处”行：算法链 + 置信度 + 当前编辑内容可复制。
function resultSourceLine(c, chainLabel) {
  const bits = [];
  if (chainLabel) bits.push(el("span", { class: "ok-source-chain" }, "出处：" + chainLabel));
  if (Number.isFinite(c.confidence)) bits.push(el("span", { class: "ok-source-conf" }, `${t("ui.home.confidence")} ${(c.confidence * 100).toFixed(0)}%`));
  if (c.paramLabel) bits.push(el("span", { class: "ok-source-param" }, c.paramLabel));
  return el("div", { class: "ok-source" }, ...bits);
}

// 结果目录：文本一把梭与文件/图像分析共用同一个浮动目录（挂在 .home-hero 上）。
function resultsTocHost(container) {
  if (!container) return null;
  return container.closest?.(".home-hero") || container;
}

function refreshResultToc(container) {
  if (!container || !container.isConnected) return;
  const host = resultsTocHost(container);
  if (!host) return;
  let toc = host.__toc;
  if (!toc) {
    toc = createResultToc();
    host.__toc = toc;
  }
  const items = [];
  // DOM 顺序 = 文件报告在上、文本解码结果在下；目录顺序与页面一致。
  for (const node of host.querySelectorAll("[data-toc-title]")) {
    if (!node.isConnected || !node.id) continue;
    const badge = node.dataset.tocBadge || "";
    const group = node.dataset.tocGroup || (
      /原文/.test(badge) ? "原文"
        : /爆破/.test(badge) ? "爆破参数"
          : /摘要/.test(badge) ? "最佳结果"
            : "候选结果"
    );
    items.push({
      id: node.id,
      title: node.dataset.tocTitle,
      color: node.dataset.tocColor,
      badge,
      group,
    });
  }
  toc.update(items, { open: host.__tocAutoOpen === true });
  host.__tocAutoOpen = false;
}

function destroyResultToc(container) {
  const host = resultsTocHost(container);
  if (host && host.__toc) {
    try { host.__toc.destroy(); } catch { /* ignore */ }
    host.__toc = null;
  }
}

function clearOneKeyOutput(outWrap) {
  if (!outWrap) return;
  destroyResultToc(outWrap);
  if (outWrap.__runbar) {
    try { outWrap.__runbar.dispose(); } catch { /* ignore */ }
    outWrap.__runbar = null;
  }
  outWrap.innerHTML = "";
  outWrap.__rf_magic = null;
  outWrap.__rf_brute = null;
  outWrap.__rf_rerender = null;
}

// Bounded click arbitration, not the OS double-click setting (unavailable on the Web).
const RECIPE_CLICK_WAIT_MS = 600;
const recipeClickTimers = new WeakMap();
function isRecipeRoute() {
  return state.view === "recipe" || state.view === "nodes"
    || location.hash === "#/recipe" || location.hash.startsWith("#/recipe?")
    || location.hash === "#/nodes" || location.hash.startsWith("#/nodes?");
}
function activeNodePaletteTarget() {
  const wb = document.querySelector(".nv-workbench");
  return wb && wb.isConnected && wb._nvPaletteTarget ? wb._nvPaletteTarget : null;
}
function quickAddOp(opId) {
  if (getOp(opId)?.referenceOnly) return;
  const nodeTarget = activeNodePaletteTarget();
  if (nodeTarget) { nodeTarget.addOp(opId); return; }
  const result = appendRecipeOpToTail(opId);
  if (!result.ok) {
    toast(t(result.reason === "requiresBridge" ? "ui.recipe.cannotAddExternal" : "ui.recipe.cannotAdd"));
  }
}
function quickAddFamily(familyId, clientX, clientY) {
  const nodeTarget = activeNodePaletteTarget();
  if (nodeTarget) { nodeTarget.pickFamily(familyId, clientX, clientY); return; }
  openRecipeFamilyAtTail(familyId, clientX, clientY);
}
function navLinkClick(event, navigate) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
  event.preventDefault();
  event.stopPropagation();
  navigate();
}
function recipeAwareClick(event, navigate) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
  event.preventDefault();
  event.stopPropagation();
  if (!isRecipeRoute()) { navigate(); return; }
  const target = event.currentTarget;
  cancelRecipeSingleClick(event);
  // Keyboard / assistive activation has no pointer double-click to arbitrate.
  if (event.detail === 0) { navigate(); return; }
  const route = location.hash;
  recipeClickTimers.set(target, setTimeout(() => {
    recipeClickTimers.delete(target);
    // A closed search result or a departed recipe must not navigate later.
    if (target.isConnected && location.hash === route && isRecipeRoute()) navigate();
  }, RECIPE_CLICK_WAIT_MS));
}
function cancelRecipeSingleClick(event) {
  const target = event.currentTarget;
  clearTimeout(recipeClickTimers.get(target));
  recipeClickTimers.delete(target);
}
function recipeOpDoubleClick(event, opId) {
  if (getOp(opId)?.referenceOnly) return;
  if (!isRecipeRoute() || event.ctrlKey || event.metaKey || event.button === 1) return;
  event.preventDefault();
  event.stopPropagation();
  cancelRecipeSingleClick(event);
  quickAddOp(opId);
}
function recipeFamilyDoubleClick(event, familyId) {
  if (!isRecipeRoute() || event.ctrlKey || event.metaKey || event.button === 1) return;
  event.preventDefault();
  event.stopPropagation();
  cancelRecipeSingleClick(event);
  const rect = event.currentTarget.getBoundingClientRect();
  quickAddFamily(familyId, rect.right, rect.top);
}

// ============ 左侧导航渲染（增量控制器，见 src/ui/sideNav.js） ============
function isCountedOp(op) {
  return !!op && op.id !== "cryptoTryAll" && !op.__virtual && !op.virtual && !op.referenceOnly;
}
const sideNav = createSideNav({
  navEl: $nav,
  wsEl: $ws,
  state,
  getCats: () => CATEGORIES.filter(categoryVisible),
  opsByCat,
  familyGroup,
  getOp,
  isCountedOp,
  isHotOp: (id) => CTF_HOT.has(id),
  getHotMeta: (id) => CTF_HOT_META[id] || null,
  t,
  tl,
  catName,
  opName,
  familyName,
  getLocale,
  loadFavorites,
  openFavMenu,
  showFavoriteMenu: (...args) => showFavoriteMenu(...args),
  onFavoritesChanged: (...args) => favoritesChanged(...args),
  selectOp,
  goHome,
  goRecipe,
  goGm,
  goInspect,
  goCodeImg,
  goQuickConv,
  goAudit,
  goGmEval,
  navLinkClick,
  recipeAwareClick,
  recipeOpDoubleClick,
  recipeFamilyDoubleClick,
  quickAddOp,
  quickAddFamily,
  attachTouchDragToRecipe,
  toast,
});
function navRail() { return sideNav.navRail(); }
function renderNav(onlyCat = null) { return onlyCat ? sideNav.ensureCategorySub(onlyCat) : sideNav.sync(); }
function syncOpNav(op) { sideNav.syncOp(op); }
window.addEventListener(PRESENTATION_CHANGE, () => {
  if (!_appBootReady) return;
  renderNav();
  sideNav.refreshFavorites();
  document.getElementById('opSearchInput')?.dispatchEvent(new Event('input', { bubbles: true }));
  if (state.view !== 'plugins') renderWorkspace();
});
window.addEventListener('storage', event => {
  if (['ebcrypto-hide-ctf', 'ebcrypto-node-view-enabled', null].includes(event.key)) {
    window.dispatchEvent(new Event(PRESENTATION_CHANGE));
    if (_appBootReady && state.view === 'plugins') renderWorkspace();
  }
});

let warnedFavoriteStorage = false;
function showFavoriteMenu(event, options) {
  event.preventDefault();
  event.stopPropagation();
  const rect = event.currentTarget.getBoundingClientRect();
  openFavMenu(event.clientX || rect.left, event.clientY || rect.bottom, { ...options, onChange: favoritesChanged });
}
function favoritesChanged(result) {
  if (result?.full) toast(t("ui.fav.full"));
  else if (result?.persisted === false && !warnedFavoriteStorage) {
    warnedFavoriteStorage = true;
    toast(t("ui.fav.storageFail"));
  }
  sideNav.refreshFavorites();
  const button = document.querySelector(".fav-btn");
  if (button) {
    const active = isFavorite(state.opId);
    button.classList.toggle("on", active);
    button.setAttribute("aria-pressed", String(active));
    button.title = t(active ? "ui.fav.remove" : "ui.fav.add");
    button.setAttribute("aria-label", button.title);
  }
  document.querySelectorAll(".op-search-item[data-opid]").forEach(item => {
    item.querySelector(".op-search-item-fav")?.remove();
    if (isFavorite(item.dataset.opid)) item.querySelector(".op-search-item-main")?.append(el("span", { class: "op-search-item-fav", "aria-hidden": "true" }, msym("star")));
  });
}

// 回首页（首页输入已存 state.homeInput，renderHome 会自动恢复，进度不丢）
function goHome() {
  state.view = "home";
  state.opId = null;
  state.expandedCats = [];
  writeHash("#/home");
  renderNav();
  renderWorkspace();
}

function goAllOps() {
  state.view = "all";
  state.opId = null;
  state.expandedCats = [];
  writeHash("#/all");
  renderNav();
  renderWorkspace();
}

let _inheritedParamKeys = new Set();
function isCompatibleInheritedParam(prevDef, nextDef, val) {
  if (val == null || val === "") return false;
  const pt = (prevDef?.type || "text") === "textarea" ? "text" : (prevDef?.type || "text");
  const nt = (nextDef?.type || "text") === "textarea" ? "text" : (nextDef?.type || "text");
  if (pt !== nt) return false;
  if (nt === "select") {
    const opts = Array.isArray(nextDef?.options) ? nextDef.options.map((o) => String(o?.value ?? o)) : [];
    return opts.includes(String(val));
  }
  if (nt === "number") return Number.isFinite(Number(val));
  return true;
}
let _pendingStubPrevIo = null;
function prepareLazyOpWorkspace(op) {
  workspaceTransition.finish();
  const prevInEl = document.getElementById("ioIn");
  if (state.view === "op" && prevInEl && !prevInEl._isFilePlaceholder && prevInEl.value) {
    _pendingStubPrevIo = { opId: state.opId, text: prevInEl.value };
  } else {
    _pendingStubPrevIo = null;
  }
  workspaceDrafts.release();
  eduCardController.cancel();
  const oldOut = $ws.querySelector(".onekey-out");
  if (oldOut && oldOut.__toc) destroyResultToc(oldOut);
  for (const host of document.querySelectorAll(".home-hero")) {
    if (host.__toc) destroyResultToc(host);
  }
  disposeOpWorkbench?.();
  disposeOpWorkbench = null;
  for (const area of $ws.querySelectorAll('.io-area, textarea')) area.__ioCoding?.destroy();
  if (mountedFamily) { mountedFamily.dispose?.(); mountedFamily = null; }
  $ws.inert = false;
  $ws.replaceChildren(el('p', { class: 'ws-loading', role: 'status', 'aria-busy': 'true' }, op?.name ? `${op.name}…` : t('ui.loading.ready')));
}
function selectOp(id) {
  const op = getOp(id);
  if (!op) return;
 // 惰载：stub 未落地时先按需加载算法文件，就绪后重入（列表/搜索等元数据面不受影响）。
  // 先卸载旧工作区再写 hash，避免模块加载窗口期内误点旧 op 的控件或丢失文件选择。
  if (op.__stub) {
    prepareLazyOpWorkspace(op);
    writeHash("#/op/" + id);
    ensureOp(id).then(() => { if (location.hash.split("?")[0] === "#/op/" + id) selectOp(id); }).catch((e) => toast(String((e && e.message) || e)));
    return;
  }
  const alias = op.__aliasOf;
  if (alias) { selectOp(alias.id); applyAliasDirection(alias); return; }

  const prevOp = state.view === "op" ? getOp(state.opId) : null;
  const prevParams = state.params ? { ...state.params } : {};
  const prevInEl = document.getElementById("ioIn");
  const prevIoIn = (prevInEl && !prevInEl._isFilePlaceholder)
    ? prevInEl.value
    : ((_pendingStubPrevIo && _pendingStubPrevIo.opId === state.opId) ? _pendingStubPrevIo.text : "");
  _pendingStubPrevIo = null;
  const sameFamily = !!(prevOp && op && prevOp.family && prevOp.family === op.family && prevOp.cat === op.cat && prevOp.id !== op.id);

  const nextParams = defaultParams(op);
  const nextInherited = new Set();
  if (sameFamily) {
    for (const p of op.params || []) {
      const prevDef = (prevOp.params || []).find((q) => q.key === p.key);
      if (!prevDef) continue;
      if (p.sensitive === true || prevDef.sensitive === true
        || isSensitiveParamKey(prevOp.id, p.key) || isSensitiveParamKey(op.id, p.key)) {
        continue;
      }
      const prevVal = prevParams[p.key];
      if (isCompatibleInheritedParam(prevDef, p, prevVal)) {
        nextParams[p.key] = prevVal;
        nextInherited.add(p.key);
      }
    }
    if (prevIoIn && op.io !== "none" && !SECRET_INPUT_OPS.includes(prevOp.id) && !SECRET_INPUT_OPS.includes(op.id)) {
      _pendingInheritedInput = { opId: op.id, text: prevIoIn };
    }
  }
  _inheritedParamKeys = nextInherited;

  state.view = "op";
  state.opId = id;
  state.params = nextParams;
  if (!state.expandedCats.includes(op.cat)) state.expandedCats.push(op.cat); // 保持该 op 所在分类展开，二级菜单高亮当前 op
 // 单向 run 工具无方向；双向的默认 decode（CTF 场景解码为主）
  state.dir = op.decode ? "decode" : (op.encode ? "encode" : "run");
  writeHash("#/op/" + id);   // 地址栏反映当前 op，可中键多开 / 刷新保持
  syncOpNav(op);
  renderWorkspace();
}

// ============ hash 路由（可中键新标签多开、刷新/分享定位到具体 op）============
// 路由形态：#/home（首页一把梭）、#/op/<opId>（某个功能）。
// writeHash 带 _routing 标志，避免自己写 hash 又触发 hashchange 造成二次渲染。
let _nodeRouteHandle = null, _nodeRouteAbort = null;
let _routing = false;
let _appBootReady = false;
let _pendingHomeRun = false;
let _pendingHomeInputOverride = null;
let _pendingOpInput = null;
let _pendingOpRun = false;
let _pendingInheritedInput = null;
// 授权信息（启动异步 loadLicense 填入；未读到前按开源自编译默认显示）。
let _license = OPENSOURCE_LICENSE;
let _licenseBranding = resolveLicenseBranding(OPENSOURCE_LICENSE);
let _localToolsRoot = null;
// 授权自定义软件名（2026-09-13 产品负责人新需求）：license payload.appName（签名保护）优先，
// 未声明回退 i18n 内置名。消费者：顶栏品牌/页面标题/关于页应用名。
function appDisplayName() {
  return displayAppName(getLocale(), _license);
}
function writeHash(h) {
  if (location.hash === h) return;
  _routing = true;
  location.hash = h;
 // hashchange 是异步派发，下一拍复位标志
  setTimeout(() => { _routing = false; }, 0);
}
function applyRoute() {
  const h = location.hash || "";
  const qPos = h.indexOf("?");
  const hashPath = qPos >= 0 ? h.slice(0, qPos) : h;
  const hashParams = qPos >= 0 ? new URLSearchParams(h.slice(qPos + 1)) : null;
  const m = hashPath.match(/^#\/op\/(.+)$/);
  if (hashPath === "#/all") {
    state.view = "all";
    state.opId = null;
    state.expandedCats = [];
    renderNav();
    renderWorkspace();
  } else if (hashPath === "#/recipe" || hashPath === "#/nodes") {
    state.view = hashPath === "#/nodes" ? "nodes" : "recipe";
    state.opId = null;
    state.expandedCats = [];
    renderNav();
    renderWorkspace();
  } else if (hashPath === "#/audit") {
    state.view = "audit";
    state.opId = null;
    state.expandedCats = ["crypto"];
    renderNav();
    renderWorkspace();
  } else if (hashPath === "#/gm" || hashPath === "#/gmhub") {
    state.view = "gm";
    state.opId = null;
    state.expandedCats = [];
    renderNav();
    renderWorkspace();
  } else if (hashPath === "#/gmeval") {
    state.view = "gmeval";
    state.opId = null;
    state.expandedCats = ["analysis"];
    renderNav();
    renderWorkspace();
  } else if (hashPath === "#/exhaust") {
    goHome();
  } else if (hashPath === "#/inspect") {
    state.view = "inspect";
    state.opId = null;
    state.expandedCats = [];
    renderNav();
    renderWorkspace();
  } else if (hashPath === "#/codeimg") {
    state.view = "codeimg";
    state.opId = null;
    state.expandedCats = [];
    renderNav();
    renderWorkspace();
  } else if (hashPath === "#/quickconv") {
    state.view = "quickconv";
    state.opId = null;
    state.expandedCats = [];
    renderNav();
    renderWorkspace();
  } else if (hashPath === '#/references') {
    goAllOps();
  } else if (hashPath === "#/about") {
    state.view = "about";
    state.opId = null;
    state.expandedCats = [];
    renderNav();
    renderWorkspace();
  } else if (hashPath === '#/tools') {
    state.view = 'tools'; state.opId = null; state.expandedCats = [];
    renderNav(); renderWorkspace();
  } else if (hashPath === "#/plugins") {
    state.view = "plugins";
    state.opId = null;
    state.expandedCats = [];
    renderNav();
    renderWorkspace();
  } else if (m && getOp(decodeURIComponent(m[1]))) {
    const targetOpId = decodeURIComponent(m[1]);
    if (hashParams?.get("input")) {
      _pendingOpInput = { opId: targetOpId, text: hashParams.get("input") };
      _pendingOpRun = false;
    }
    selectOpFromRoute(targetOpId);
  } else if (m && decodeURIComponent(m[1]) === "hexView") {
    // ：hexView op 已移除，旧深链迁移到字符显示器（默认 Hex+ASCII 视图，可拖入文件）。
    // 不伪造同 id op 把计数加回来；URL 同步改写为 #/inspect，避免刷新重复走迁移分支。
    state.view = "inspect";
    state.opId = null;
    state.expandedCats = [];
    renderNav();
    renderWorkspace();
    writeHash("#/inspect");
    toast("「十六进制查看器」op 已移除：请改用字符显示器的 Hex+ASCII 视图（支持拖入文件）。");
  } else {
 // 无匹配 / #/home / #/?input=... → 首页
    if (hashParams?.get("input")) {
      state.homeInput = hashParams.get("input");
      _pendingHomeInputOverride = state.homeInput;
      _pendingHomeRun = true;
    }
    state.view = "home";
    state.opId = null;
    state.expandedCats = [];
    renderNav();
    renderWorkspace();
  }
}
// 与 selectOp 相同，但不再回写 hash（本身就是被 hash 驱动进来的），防循环
/** 旧 id 别名带方向：承接算法已选中后，把方向切到别名原本的语义（如 xiangyueEnc → 加密）。 */
function applyAliasDirection(alias) {
  const op = getOp(alias.id);
  if (!op || op.__stub || state.opId !== alias.id) return;
  if (alias.dir && typeof op[alias.dir] === "function" && state.dir !== alias.dir) {
    state.dir = alias.dir;
    if (_wsView === 'op' && _wsOpId === alias.id && !$ws.inert) updateDirSeg();
  }
}
function selectOpFromRoute(id) {
  const op = getOp(id);
  if (!op) return;
  // 惰载：深链直达未加载 op 时先按需加载，就绪后重入；期间 hash 已变则不再抢回
  if (op.__stub) {
    prepareLazyOpWorkspace(op);
    ensureOp(id).then(() => { if (location.hash.split("?")[0] === "#/op/" + id) selectOpFromRoute(id); }).catch((e) => toast(String((e && e.message) || e)));
    return;
  }
  if (op.__aliasOf) { selectOp(op.__aliasOf.id); applyAliasDirection(op.__aliasOf); return; }
  state.view = "op";
  state.opId = id;
  state.params = defaultParams(op);
  if (!state.expandedCats.includes(op.cat)) state.expandedCats.push(op.cat);
  state.dir = op.decode ? "decode" : (op.encode ? "encode" : "run");
  syncOpNav(op);
  renderWorkspace();
}
window.addEventListener("hashchange", () => {
  if (_routing || !_appBootReady) return; // Startup applies the latest route after draft hydration.
  applyRoute();
});

// ============ 工作区渲染 ============
// 上次渲染的 view/opId——用于「真实视图切换才取消」的判定（见 renderWorkspaceInner 内）。
let _wsView = null, _wsOpId = null;
// 上次路由指纹（view/opId/hash）——弹层收尾只跟真实路由变化走，同视图重渲染不关闭。
let _wsRouteKey = null;
let disposeOpWorkbench = null;
let mountedFamily = null;
let _docTitleAll = false;
function syncDocTitle() {
  const base = appDisplayName() || t("ui.brand.title");
  if (state.view === "all") {
    document.title = allOpsLabel() + " · " + base;
    _docTitleAll = true;
  } else if (_docTitleAll) {
    document.title = base;
    _docTitleAll = false;
  }
}
function renderWorkspaceInner() {
  const generation = _wsRenderGeneration;
  // 真实路由变化（hashchange / applyRoute 切换）才收尾 body 级弹层：走各弹层 onClose
  // （动画/objectURL），再兜底清掉未注册进生命周期的 .exp-overlay / .img-lightbox，
  // 避免旧弹窗叠在新页面上。同视图重渲染（语言切换、edu 懒加载等）保留活动弹窗/灯箱。
  const routeKey = `${state.view}|${state.opId || ""}|${location.hash}`;
  if (routeKey !== _wsRouteKey) {
    _wsRouteKey = routeKey;
    try { releaseAllModals(); } catch { /* 单个弹层异常不影响路由 */ }
    for (const node of Array.from(document.body.children)) {
      if (node.classList && (node.classList.contains("exp-overlay") || node.classList.contains("img-lightbox"))) {
        node.remove();
      }
    }
    revokeTransientPreviewUrls();
  }
  revokeFilePreviewUrls();
  finishExpressiveMotion();
  workspaceDrafts.release();
  const draftKey = state.view === "op" ? `op:${state.opId}` : state.view;
  const savedDraft = workspaceDrafts.get(draftKey);
  if (state.view === "op" && savedDraft?.meta?.params) {
    const allowed = new Set((getOp(state.opId)?.params || []).map(param => param.key));
    for (const [key, value] of Object.entries(savedDraft.meta.params)) {
      if (allowed.has(key) && !_inheritedParamKeys.has(key)) state.params[key] = value;
    }
    if (["encode", "decode"].includes(savedDraft.meta.dir)) state.dir = savedDraft.meta.dir;
  }
  _inheritedParamKeys = new Set();
  if (state.view === "home" && savedDraft && !_pendingHomeRun && _pendingHomeInputOverride === null) state.homeInput = savedDraft.areas.find(area => area.key.includes("home-input"))?.text || "";
  if (state.view === "recipe" && savedDraft?.meta?.recipeFile) {
    recipeState.file = savedDraft.meta.recipeFile;
    recipeState.inputKind = "file"; recipeState.fileMissing = false;
  }
  syncDocTitle();
  document.body.classList.toggle("workbench-palette-mode", state.view === "recipe" || state.view === "nodes");
  // 离开字符显示器视图：释放 _rerender 闭包对旧视图 DOM 的引用（性能审计 H3，
  // hex 满载可达 13.9 万节点，不释放则逛其他视图的整段时间不可回收）
  if (state.view !== "inspect") disposeInspectView();
  if (state.view !== "audit") disposeAuditView();
  if (state.view !== "gm") disposeGmView();
  if (!(state.view === "op" && state.opId === "stegSolve")) disposeStegSolveView();
  if (!(state.view === "op" && state.opId === "lovelyPng")) disposeLovelyPngView();
  if (!(state.view === "op" && state.opId === "rsaCtfWorkbench")) disposeRsaCtfView();
  eduCardController.cancel();
  // Job cancellation happens when the navigation intent is accepted, before exit.
  _wsView = state.view;
  _wsOpId = state.opId;
  // 结果目录挂在 body 上，不随 $ws.innerHTML 清空；离开首页/重渲染前必须显式销毁，
  // 否则旧目录会悬浮在别的页面上，且每次回首页都会多叠一个。
  {
    const oldOut = $ws.querySelector(".onekey-out");
    if (oldOut && oldOut.__toc) destroyResultToc(oldOut);
    // 文件报告/文本目录的 host 是 .home-hero；离开首页时旧宿主会被 innerHTML 清掉，
    // 但 body 上的 .rtoc 不会自动消失，必须在这里显式销毁，否则会带到 op/about 页。
    for (const host of document.querySelectorAll(".home-hero")) {
      if (host.__toc) destroyResultToc(host);
    }
  }
  disposeOpWorkbench?.();
  disposeOpWorkbench = null;
  for (const area of $ws.querySelectorAll('.io-area, textarea')) area.__ioCoding?.destroy();
  const nextOp = state.view === 'op' ? getOp(state.opId) : null;
  if (mountedFamily && (mountedFamily.family !== nextOp?.family || mountedFamily.cat !== nextOp?.cat || mountedFamily.locale !== getLocale())) {
    mountedFamily.dispose?.();
    mountedFamily = null;
  }
  if (mountedFamily) mountedFamily.restoreFocus = mountedFamily.root.contains(document.activeElement);
  disposeSpecialWorkbenches();
  disposeCodeImageViewer();
  const stayingOnRecipe = state.view === "recipe" && Boolean($ws.querySelector(".recipe-view"));
  disposeRecipeView({ preserveMode: stayingOnRecipe });
  _nodeRouteAbort?.abort(); _nodeRouteAbort = null;
  _nodeRouteHandle?.destroy(); _nodeRouteHandle = null;
  _localToolsRoot?.dispose?.(); _localToolsRoot = null;
  $ws.innerHTML = "";
  if (!routeVisible(state.view, getOp(state.opId))) {
    $ws.append(el('p', { role: 'status', 'data-feature-hidden': '' }, t('ui.ext.contentHidden'), ' ',
      el('a', { href: '#/plugins' }, t('ui.plugin.btn'))));
    return;
  }
  if (state.view === "home") return renderHome();
  if (state.view === "all") return renderAllOpsView($ws);
  if (state.view === "recipe") return renderRecipe($ws);
  if (state.view === "nodes") {
    const attempt = new AbortController(); _nodeRouteAbort = attempt;
    return import('./ui/nodeViewEntry.js').then(async ({ mountNodeRoute }) => {
      if (attempt.signal.aborted || generation !== _wsRenderGeneration) return;
      const handle = await mountNodeRoute($ws, { signal: attempt.signal });
      if (attempt.signal.aborted || generation !== _wsRenderGeneration) { handle?.destroy(); return; }
      _nodeRouteHandle = handle;
    }).catch(error => {
      if (!attempt.signal.aborted) $ws.append(el('p', { role: 'alert' }, String(error.message || error)));
    });
  }
  if (state.view === "audit") {
    $ws.append(el('p', { role: 'status' }, t('ui.loading.ready')));
    return loadAuditView().then((m) => {
      if (state.view !== "audit" || generation !== _wsRenderGeneration) return;
      $ws.replaceChildren();
      m.renderCryptoAuditView($ws, {
        onSendToHome: (text) => {
          state.homeInput = String(text || "");
          _pendingHomeInputOverride = state.homeInput;
          _pendingHomeRun = true;
          goHome();
        },
        onSendToOp: (text, suggestedOpId, triggerEl) => {
          if (suggestedOpId && getOp(suggestedOpId)) {
            _pendingOpInput = { opId: suggestedOpId, text: String(text || "") };
            _pendingOpRun = false;
            selectOp(suggestedOpId);
          } else {
            openOpChainingModal({ value: String(text || ""), sourceOp: null, triggerEl });
          }
        },
      });
    }).catch((e) => {
      if (state.view === "audit" && generation === _wsRenderGeneration) $ws.replaceChildren(el('p', { role: 'alert' }, String(e && e.message || e)));
    });
  }
  if (state.view === "gm") {
    $ws.append(el("p", { role: "status" }, t("ui.loading.ready")));
    return loadGmView().then((m) => {
      if (state.view !== "gm" || generation !== _wsRenderGeneration) return;
      $ws.replaceChildren();
      const renderFn = m.renderGmComplianceView || m.renderGmCompliance || m.default;
      if (typeof renderFn !== "function") throw new Error("gmComplianceView export missing");
      renderFn($ws, {
        onNavigateOp: (opId, opts = {}) => {
          if (opts.input != null) { _pendingOpInput = { opId, text: String(opts.input) }; _pendingOpRun = !!opts.run; }
          selectOp(opId);
        },
        onSelectOp: (opId, opts = {}) => {
          if (opts.input != null) { _pendingOpInput = { opId, text: String(opts.input) }; _pendingOpRun = !!opts.run; }
          selectOp(opId);
        },
        onSendToHome: (text) => {
          state.homeInput = String(text || "");
          _pendingHomeInputOverride = state.homeInput;
          _pendingHomeRun = true;
          goHome();
        },
        onSendToOp: (text, suggestedOpId, triggerEl) => {
          if (suggestedOpId && getOp(suggestedOpId)) {
            _pendingOpInput = { opId: suggestedOpId, text: String(text || "") };
            _pendingOpRun = false;
            selectOp(suggestedOpId);
          } else {
            openOpChainingModal({ value: String(text || ""), sourceOp: null, triggerEl });
          }
        },
        onOpenRoute: (hash) => { location.hash = hash; },
        onAudit: (opts) => goAudit(opts),
        onGmEval: () => goGmEval(),
      });
    }).catch((e) => {
      if (state.view === "gm" && generation === _wsRenderGeneration) $ws.replaceChildren(el("p", { role: "alert" }, String((e && e.message) || e)));
    });
  }
  if (state.view === "gmeval") {
    $ws.append(el('p', { role: 'status' }, t('ui.loading.ready')));
    return loadGmEvalView().then((m) => {
      if (state.view !== "gmeval" || generation !== _wsRenderGeneration) return;
      $ws.replaceChildren();
      m.renderGmEvalView($ws);
    }).catch((e) => {
      if (state.view === "gmeval" && generation === _wsRenderGeneration) $ws.replaceChildren(el('p', { role: 'alert' }, String(e && e.message || e)));
    });
  }
  if (state.view === "inspect") {
 // 懒载：首次切入才 import；import 完成时已切走则不渲染（竞态保护）
    return loadInspectView()
      .then((m) => { if (state.view === "inspect" && generation === _wsRenderGeneration) { m.restoreUniversalViewerDraft?.(savedDraft?.meta?.inspect); m.renderUniversalViewer($ws); } })
      .catch((e) => { console.error("[inspect] 视图懒载失败：", e); });
  }
  if (state.view === "codeimg") return renderCodeImageViewer($ws);
  if (state.view === "quickconv") {
    return loadQuickConvView()
      .then((m) => { if (state.view === "quickconv" && generation === _wsRenderGeneration) { m.restoreQuickConvDraft?.(savedDraft?.meta?.quickconv); m.renderQuickConv($ws); } })
      .catch((e) => { console.error("[quickconv] 视图懒载失败：", e); });
  }
  if (state.view === "about") return renderAbout($ws);
  if (state.view === "plugins") return renderPluginsView($ws);
  if (state.view === 'tools') {
    const generation = _wsRenderGeneration;
    $ws.append(el('p', { role: 'status' }, t('ui.loading.ready')));
    return import('./ui/localToolsPage.js').then(module => {
      if (state.view !== 'tools' || generation !== _wsRenderGeneration) return;
      mergeDict(Object.fromEntries(['zh', 'en'].map((locale, index) => [locale,
        Object.fromEntries(Object.entries(module.LOCAL_TOOLS_TEXT).map(([key, value]) => ['ui.localTools.' + key, value[index]]))])));
      $ws.replaceChildren();
      _localToolsRoot = module.renderLocalToolsPage($ws);
    }).catch(error => {
      if (state.view === 'tools' && generation === _wsRenderGeneration) $ws.replaceChildren(el('p', { role: 'alert' }, String(error.message || error)));
    });
  }
  return renderOp();
}

// Page presentation is independent from job cancellation and draft ownership.
const workspaceTransition = createPageTransition($ws);
initScrollElevation($ws, document.querySelector('.topbar'));
let _wsMotionSeen = false;
let _wsRenderGeneration = 0;
function renderWorkspace() {
  const first = !_wsMotionSeen;
  const generation = ++_wsRenderGeneration;
  const changed = state.view !== _wsView || state.opId !== _wsOpId;
  const previousOp = _wsView === 'op' ? getOp(_wsOpId) : null;
  const nextOp = state.view === 'op' ? getOp(state.opId) : null;
  const sameFamily = previousOp?.family && previousOp.family === nextOp?.family && previousOp.cat === nextOp.cat;
  const operation = state.view === 'op' && _wsView === 'op' && changed && !sameFamily;
  if (changed) {
    workspaceDrafts.release();
    _convSeq++;
    clearTimeout(_paramConvertTimer);
    if (opRunBusy()) cancelOpRun();
    if (state.view !== 'home' && _activeFileCtrl) { _activeFileCtrl.cancelled = true; _activeFileCtrl = null; }
    releaseAllModals();
  }
  _wsMotionSeen = true;
  workspaceTransition.show(() => {
    if (generation !== _wsRenderGeneration) return;
    return renderWorkspaceContent(generation);
  }, { operation, direction: state.view === 'home' ? -1 : 1, enter: !first && changed && !sameFamily, regions: workspaceMotionRegions });
}
function workspaceMotionRegions() {
  return [...$ws.children].flatMap(node => {
    // Stacked layouts reveal their vertical sections in order. The two desktop
    // columns stay together, and input/output never animate independently.
    if (node.matches('.op-workbench[data-layout="stack"]')) return [...node.children].filter(child => child.matches('.op-config, .op-data'));
    if (node.matches('.plugin-page')) return [...node.children];
    return [node];
  });
}
function renderWorkspaceContent(generation) {
  const draftKey = state.view === 'op' ? `op:${state.opId}` : state.view;
  const draft = workspaceDrafts.get(draftKey);
  const textLength = (draft?.areas || []).reduce((sum, area) => sum + (area.text?.length || 0), 0)
    + Object.values(draft?.meta?.params || {}).reduce((sum, value) => sum + (typeof value === 'string' ? value.length : 0), 0);
  // Small/empty views stay immediate. Only an existing large draft coordinates
  // with the visual resource already loading; its full text is still restored.
  const fontReady = textLength >= 256 * 1024 ? waitForContentFont() : null;
  if (fontReady) return fontReady.then(() => {
    if (generation === _wsRenderGeneration) return mountWorkspaceContent(generation);
  });
  return mountWorkspaceContent(generation);
}
function mountWorkspaceContent(generation) {
  const rendered = renderWorkspaceInner();
  const view = state.view, opId = state.opId, params = state.params;
  const bindDraft = () => {
    if (generation !== _wsRenderGeneration) return;
    let direction = state.dir;
    const fields = view === "op" ? getOp(opId)?.fields : null;
    const previousKeys = Object.fromEntries((fields || []).filter(f => f.legacyArea).map(f => [`fld_${f.key}:0`, f.legacyArea]));
    workspaceDrafts.bind(view === "op" ? `op:${opId}` : view, () => {
      if (state.view === view && state.opId === opId) direction = state.dir;
      return {
        params: view === "op" ? params : undefined, dir: direction,
        sensitiveKeys: view === "op" ? (getOp(opId)?.params || []).filter(d => d && d.sensitive === true).map(d => d.key) : [],
        sensitiveFields: view === "op" ? (getOp(opId)?.fields || []).filter(f => f && f.sensitive === true).map(f => f.key) : [],
        resultSecret: view === "op" && isResultSecretOp(opId, getOp(opId)),
        lastMemo: view === "op" && _lastOpOutput?.opId === opId ? _lastOpOutput : undefined,
        recipeFile: view === "recipe" ? recipeState.file : undefined,
        inspect: view === "inspect" ? _inspectLoaded?.getUniversalViewerDraft() : undefined,
        quickconv: view === "quickconv" ? _quickConvLoaded?.getQuickConvDraft() : undefined,
      };
    }, previousKeys);
    if (view === 'op') {
      const targetOp = getOp(opId), saved = workspaceDrafts.get(`op:${opId}`);
      const legacy = saved?.areas?.find(area => area.key === 'ioIn:0');
      const hasPeerDraft = saved?.areas?.some(area => targetOp?.fields?.some(field => area.key === `fld_${field.key}:0`));
      if (legacy && !hasPeerDraft && typeof targetOp?.inputToFields === 'function') {
        fillOperationFields(targetOp, targetOp.inputToFields(legacy.text, params));
      }
    }
    if (view === "home" && _pendingHomeInputOverride !== null) {
      const pendingHome = _pendingHomeInputOverride;
      _pendingHomeInputOverride = null;
      const homeArea = $ws.querySelector(".home-input");
      if (homeArea) {
        homeArea.value = pendingHome;
        state.homeInput = pendingHome;
      }
    } else if (view === "op" && _pendingOpInput && _pendingOpInput.opId === opId) {
      const pendingOp = _pendingOpInput;
      _pendingOpInput = null;
      const shouldRun = _pendingOpRun;
      _pendingOpRun = false;
      const targetOp = getOp(opId);
      const inEl = document.getElementById("ioIn");
      const firstField = (!inEl && Array.isArray(targetOp?.fields) && targetOp.fields.length)
        ? document.querySelector(".io-field-area")
        : null;
      const targetEl = inEl || firstField;
      const pendingBoard = $ws.querySelector('.io-input-body')?.__gameInputEditor;
      if (pendingBoard && (targetOp?.inputEditor?.kind === 'game-grid' || targetOp?.inputEditor?.kind === 'game-puzzle')) {
        pendingBoard.importText(pendingOp.text);
      } else if (typeof targetOp?.inputToFields === 'function') {
        fillOperationFields(targetOp, targetOp.inputToFields(pendingOp.text, state.params));
      } else if (targetEl) {
        targetEl.value = pendingOp.text;
        targetEl._rawBytes = null;
        targetEl._rawFileName = null;
        targetEl._rawFileMime = null;
        targetEl._isFilePlaceholder = false;
      }
      const outEl = document.getElementById("ioOut");
      if (outEl) {
        outEl.value = "";
        outEl.classList.remove("error");
        outEl.style.color = "";
        renderOutMedia(document.getElementById("ioOutMedia"), "");
        outEl.__opFeedback?.set("idle");
        outEl.__syncFormatRecovery?.("");
      }
      _lastOpOutput = null;
      if (shouldRun && targetOp && !targetOp.requiresBridge && !isLazyRunOp(opId) && !isExplicitRunOp(opId)) {
        setTimeout(() => document.querySelector(".op-workbench .io-actions .primary")?.click(), 0);
      }
    } else if (view === "op" && _pendingInheritedInput && _pendingInheritedInput.opId === opId) {
      const inherited = _pendingInheritedInput;
      _pendingInheritedInput = null;
      const inEl = document.getElementById("ioIn");
      if (inEl && inherited.text) {
        inEl.value = inherited.text;
        inEl._rawBytes = null;
        inEl._rawFileName = null;
        inEl._rawFileMime = null;
        inEl._isFilePlaceholder = false;
        const outEl = document.getElementById("ioOut");
        if (outEl && outEl.value) outEl.__opFeedback?.markStale?.();
      }
    }
  };
  const restoreAndSyncDraft = () => {
    bindDraft();
    if (generation === _wsRenderGeneration && view === "op") document.getElementById("ioIn")?.__symbolInput?.reset();
  };
  if (rendered?.then) return rendered.then(restoreAndSyncDraft);
  restoreAndSyncDraft();
}

// 进入配方链视图
function goRecipe() {
  state.view = "recipe";
  state.opId = null;
  state.expandedCats = [];
  writeHash("#/recipe");
  renderNav();
  renderWorkspace();
}

function goAudit(opts = {}) {
  state.view = "audit";
  state.opId = null;
  state.expandedCats = ["crypto"];
  const params = new URLSearchParams();
  if (opts.tab) params.set("tab", opts.tab);
  if (opts.input && String(opts.input).length <= 1200) params.set("input", String(opts.input));
  const qs = params.toString();
  writeHash(qs ? `#/audit?${qs}` : "#/audit");
  renderNav();
  renderWorkspace();
}

function goGm(opts = {}) {
  state.view = "gm";
  state.opId = null;
  state.expandedCats = [];
  const params = new URLSearchParams();
  if (opts.tab) params.set("tab", opts.tab);
  if (opts.subtab) params.set("subtab", opts.subtab);
  const qs = params.toString();
  writeHash(qs ? `#/gm?${qs}` : "#/gm");
  renderNav();
  renderWorkspace();
}

function goGmEval() {
  state.view = "gmeval";
  state.opId = null;
  state.expandedCats = ["analysis"];
  writeHash("#/gmeval");
  renderNav();
  renderWorkspace();
}

// 进入万能查看器视图
function goInspect() {
  state.view = "inspect";
  state.opId = null;
  state.expandedCats = [];
  writeHash("#/inspect");
  renderNav();
  renderWorkspace();
}

// 进入编码图鉴视图（编码图鉴查询器）
function goCodeImg() {
  state.view = "codeimg";
  state.opId = null;
  state.expandedCats = [];
  writeHash("#/codeimg");
  renderNav();
  renderWorkspace();
}

// 进入快速换算视图（程序员进制联动 + 分类单位换算）
function goQuickConv() {
  state.view = "quickconv";
  state.opId = null;
  state.expandedCats = [];
  writeHash("#/quickconv");
  renderNav();
  renderWorkspace();
}

// 进入关于页（独立路由 #/about，非弹窗，工作区内渲染，与 op 页同形）
function goAbout() {
  state.view = "about";
  state.opId = null;
  state.expandedCats = [];
  writeHash("#/about");
  renderNav();
  renderWorkspace();
}

// 进入插件/MCP 页（独立路由 #/plugins，工作区内渲染，非弹窗）。
function goPlugins() {
  state.view = "plugins";
  state.opId = null;
  state.expandedCats = [];
  writeHash("#/plugins");
  renderNav();
  renderWorkspace();
}

// 插件页渲染：懒加载面板 UI（不拖首屏），渲染进工作区容器。
function renderPluginsView(host) {
  const generation = _wsRenderGeneration;
  return import("./ui/pluginPanel.js")
    .then(({ renderPluginsPage }) => { if (state.view === 'plugins' && generation === _wsRenderGeneration) return renderPluginsPage(host); })
    .catch((e) => {
      if (state.view !== 'plugins' || generation !== _wsRenderGeneration) return;
      host.append(el("p", { class: "plugin-empty" },
        t("ui.plugin.loadErr", e && e.message ? e.message : e)));
    });
}

// ---- 批处理入口 ----
// 多文件 / 目录拖入 → 批处理面板；单文件仍走原有 processFile / loadFileIntoArea，路径不变。
// 面板用独立 modal 承载，不改工作区布局；op 页入口把当前 op + 参数快照传给面板。
let _batchOverlay = null;

// 把当前 op 包装成面板认的执行器：显式定方向（state.dir），并暴露 acceptsBytes。
function currentBatchOp() {
  const op = getOp(state.opId);
  if (!op || op.__stub || op.requiresBridge) return null;
  const dir = state.dir === "encode" ? "encode" : "decode";
  const fn = (dir === "encode" ? op.encode : op.decode) || op.run;
  if (typeof fn !== "function") return null;
  return {
    id: op.id,
    name: opName(op),
    direction: dir,
    acceptsBytes: !!op.acceptsBytes,
    run: async (text, params) => {
      if (isProtectedSmOp(op.id)) await ensureSmModuleReady();
      return fn(text, params);
    },
  };
}

// 单文件保持原路径；只有 2+ 文件或含目录才分流到批处理。
function isBatchDrop(dt) {
  if (!dt) return false;
  if (dt.files && dt.files.length > 1) return true;
  const items = dt.items;
  if (!items || !items.length) return false;
  let fileCount = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it || it.kind !== "file") continue;
    fileCount++;
    if (typeof it.webkitGetAsEntry !== "function") continue;
    try {
      const entry = it.webkitGetAsEntry();
      if (entry && entry.isDirectory) return true;
    } catch { /* 未知条目按普通文件处理 */ }
  }
  return fileCount > 1;
}

function openBatchDialog(dt, opts) {
  if (_batchOverlay) return null;
  ensureExpStyles();
  const o = opts || {};
  const title = (o.op && o.op.name) ? `${t("ui.batch.title")} · ${o.op.name}` : t("ui.batch.title");
  const previousFocus = document.activeElement;
  const overlay = el("div", { class: "exp-overlay batch-overlay" });
  const dialog = el("div", { class: "exp-dialog batch-dialog", role: "dialog", "aria-modal": "true", "aria-label": title });
  const closeBtn = el("button", { type: "button", class: "exp-close", title: t("ui.env.close"), "aria-label": t("ui.env.close") }, msym("close"));
  const host = el("div", { class: "batch-host" });
  dialog.append(el("div", { class: "exp-head" }, el("div", { class: "exp-title" }, title), closeBtn), host);
  overlay.append(dialog);
  document.body.append(overlay);

  let panel;
  // CSV 批量任务的独立 runner：首次真正执行时才建 Worker，关窗时释放（取消在途任务）。
  let csvRunner = null;
  const ensureCsvRunner = () => {
    if (!csvRunner) csvRunner = createBatchTaskRunner({ concurrency: 2, timeoutMs: 60000 });
    return csvRunner;
  };
  try {
    panel = batchPanel({
      planBatch: batchPlanBatch,
      runBatch: batchRunBatch,
      buildZip: batchBuildZip,
      makeCancelToken: batchMakeCancelToken,
      op: o.op || null,
      // CSV 需要完整 op 定义（params/fields/方向能力），currentBatchOp 只是执行包装。
      opSpec: (o.op && o.op.id) ? (getOp(o.op.id) || null) : null,
      params: o.params || {},
      t,
      buildTemplate: csvBuildTemplate,
      tasksFromCsv: csvTasksFromCsv,
      resultsToCsv: csvResultsToCsv,
      resultsToJson: csvResultsToJson,
      collectArtifacts: csvCollectArtifacts,
      artifactsToZipEntries: csvArtifactsToZipEntries,
      runTasks: (tasks, runOpts) => ensureCsvRunner().run(tasks, {
        timeoutMs: runOpts && Number.isSafeInteger(runOpts.timeoutMs) ? runOpts.timeoutMs : 60000,
        onProgress: runOpts && typeof runOpts.onProgress === "function" ? runOpts.onProgress : undefined,
      }),
      cancelRun: () => { try { csvRunner?.cancel(t("ui.batch.cancelReason")); } catch { /* 已释放 */ } },
      download: (bytes, name, mime) => cloudWarnGate(() => downloadBytes(bytes, name, mime)),
    });
  } catch (e) {
    overlay.remove();
    toast(t("ui.batch.initFail", (e && e.message) ? e.message : String(e)));
    return null;
  }
  host.append(panel);
  _batchOverlay = overlay;

  let closed = false;
  let life = null;
  function close() {
    if (closed) return;
    // 运行中关窗会让批处理变成看不见的后台任务，先要求取消或等完成。
    if (panel.isBusy && panel.isBusy()) {
      toast(t("ui.batch.busyClose"));
      return;
    }
    closed = true;
    panel.dispose?.();
    // CSV runner 随窗口释放：dispose 会取消在途批次并终止其 Worker，不残留后台任务。
    try { csvRunner?.dispose(); } catch { /* 已释放 */ }
    csvRunner = null;
    closeModalSurface(overlay, () => {
      overlay.remove();
      if (_batchOverlay === overlay) _batchOverlay = null;
    });
  }
  life = attachModalLifecycle(overlay, { dialog, onClose: close, initialFocus: ".bp-drop", restoreFocusTo: previousFocus });
  closeBtn.addEventListener("click", close);

  if (dt) {
    Promise.resolve(panel.acceptDataTransfer(dt)).catch((e) => {
      toast(t("ui.batch.dropReadFail", (e && e.message) ? e.message : String(e)));
    });
  }
  if (Array.isArray(o.files) && o.files.length) panel.setFiles(o.files);
  return panel;
}

// ---- 一把梭首页（Magic 智能识别）----
function renderHome() {
  const wrap = el("div", { class: "home-hero" });
  wrap.append(
    el("div", { class: "op-head" },
      el("h1", { class: "op-title" }, t("ui.home.title")),
      el("div", { class: "op-desc" }, t("ui.home.desc")),
    ),
  );

 // Magic 工具栏：crib 目标特征 + intensive 深度爆破开关
  const targetEditor = createTargetEditor();
  targetEditor.element.classList.add("home-target-editor");
 // 密钥框（需求3）：填了 key → 一键解码把 AES/DES/RC4/XOR/vigenere 等带密钥加解密 op
 // 也纳入尝试，用 CTF 常考默认参数（IV=0、常见模式/编码组合）一起跑。空则不试 keyed。
  const keyInput = el("input", {
    type: "text", class: "magic-crib magic-key",
    placeholder: t("ui.home.keyPlaceholder"),
    spellcheck: "false",
  });
  keyInput.value = state.homeKey || "";
 // 解码强度（替代原「深度爆破 / 多层链式」两个裸开关）：按钮开弹窗，
 // 内含 5 档预设滑块（快速→最强，按 CTF 考点热→冷逐层放开）+ 参与算法多选 + 命名方案。
 // 文本/文件两套配置各存各的（弹窗内切页签）。配置存 localStorage，回首页沿用上次。
 // 强度档决定：参与哪些 op（allowOps 白名单）+ 层数/暴力/参数网格/时间预算，见 core/decodeProfile.js。
 // 配置形状 = 双作用域 { text:{level,customIds}, file:{level,customIds} }（与弹窗契约一致）。
 // 首页文本解码用 .text；拖入文件走 .file。两套各自持久化（localStorage，见 decodeProfile）。
  if (state.homeStrength === undefined) {
    state.homeStrength = loadLastConfig("text") || { level: "normal", customIds: [] };
  }
  if (state.fileStrength === undefined) {
    state.fileStrength = loadLastConfig("file") || { level: "normal", customIds: [] };
  }
  const strengthBtn = el("button", { class: "act-btn magic-strength-btn", type: "button" },
    msym("tune"), el("span", { class: "magic-strength-text" }, ""));
  const syncStrengthBtn = () => {
    const cfg = state.homeStrength || { level: "normal", customIds: [] };
    const lvName = t("ui.ds.level." + (cfg.level || "normal"));
    const n = (cfg.customIds || []).length;
    strengthBtn.querySelector(".magic-strength-text").textContent =
      t("ui.home.strengthBtn") + "：" + lvName + (cfg.level === "custom" ? `(${n})` : "");
  };
  syncStrengthBtn();
  strengthBtn.addEventListener("click", () => {
    openDecodeStrength({
      cfg: { text: state.homeStrength, file: state.fileStrength },
      onApply: (cfg) => {
        state.homeStrength = (cfg && cfg.text) || cfg;
        state.fileStrength = (cfg && cfg.file) || state.fileStrength;
        saveLastConfig(state.homeStrength, "text");
        saveLastConfig(state.fileStrength, "file");
        syncStrengthBtn();
      },
    });
  });
  const runBtn = el("button", { class: "act-btn primary magic-run" },
    msym("bolt"), el("span", {}, t("ui.home.runBtn")));
  let filePicker = null;
  const uploadBtn = el("button", {
    class: "chip-btn", type: "button", title: t("ui.home.uploadFile"),
    onclick: () => { if (filePicker) filePicker.click(); },
  }, msym("attach_file"), el("span", {}, t("ui.home.uploadFile")));
  // 批量处理入口：不抢占单文件按钮，单独一个 chip；也可直接把多个文件/文件夹拖进输入框。
  const batchBtn = el("button", {
    class: "chip-btn batch-open", type: "button", title: t("ui.batch.title"),
    onclick: () => openBatchDialog(null, {}),
  }, msym("layers"), el("span", {}, t("ui.batch.title")));
  const toolbar = el("div", { class: "magic-toolbar" },
 // 第一行：目标特征
    el("div", { class: "magic-row" },
      targetEditor.element,
    ),
  // 第二行：密钥
    el("div", { class: "magic-row" },
      el("label", { class: "magic-crib-label" }, t("ui.home.keyLabel"), keyInput),
    ),
  );
  const actions = el("div", { class: "magic-row magic-row-actions" },
    strengthBtn, uploadBtn, batchBtn, runBtn);

 // 单一输入框：输入 = 拖放。粘贴文本 → Magic 解码；拖入文件 → 文本读内容解码，二进制跑 analyzeFile。
  const input = ioArea({
    class: "io-area home-input", placeholder: t("ui.home.placeholder"),
  });
  input.setAttribute("aria-labelledby", "homeInputLabel");
  input.value = state.homeInput || "";              // 恢复上次输入，切菜单再回来进度不丢
  const fileReport = el("div", { class: "file-report" });
  const outWrap = el("div", { class: "onekey-out" });
  // 文件报告里的「送入智能解码」按钮走这个回调（QR/字符串/流量明文复用）。
  outWrap.__sendToHome = (text) => {
    if (!text) return;
    input.value = String(text);
    state.homeInput = input.value;
    forceTrigger();
    try { input.focus(); } catch { /* ignore */ }
  };
  fileReport.__sendToHome = outWrap.__sendToHome;
 // 超长横幅放在输入框「上面」（原在 outWrap 里=输入框下方，看不见）。独立容器，插在 input 前。
  const topBanner = el("div", { class: "onekey-topbanner" });

 // 解码只由「点按钮」触发（force=true，绕过长度上限）。
 // 逐字输入不再自动解码——magicDecode + exhaustiveDecode 每次击键同步跑会逐字卡顿（产品裁决）。
 // 打字/改 crib/切开关只存 state，不解码；要出结果点「一键解码」按钮。
 // 文本解码取 .text 档（拖入文件的路径另取 .file 档，见 drop 处理）。
  const forceTrigger = () => runOneKey(input.value, outWrap, "", state.homeStrength, true, topBanner, keyInput.value.trim(), runBtn, targetEditor.getTargets());
  input.addEventListener("input", () => {
    state.homeInput = input.value;
   // 拖入文件的分析报告（fileReport）只属于那次拖入：一旦手写/编辑文本（新意图），
   // 文件结果立即清除——否则后续文本解码时文件卡片仍挂在 outWrap 上方，
   // 且清空工具条只清输入框，文件结果没有任何入口可清（产品负责人 09-25 报告的残留 bug）。
   // 横幅同理（上一轮的超长提示与本次输入无关）。
    clearFileReportView(fileReport);
    if (_activeFileCtrl) { _activeFileCtrl.cancelled = true; _activeFileCtrl = null; }
    refreshResultToc(outWrap);
    if (topBanner) topBanner.innerHTML = "";
  });
  keyInput.addEventListener("input", () => { state.homeKey = keyInput.value; });
 // 一键解码按钮 = 唯一解码入口。有输入才跑，空则聚焦回输入框。
  runBtn.addEventListener("click", () => { if (input.value.trim()) forceTrigger(); else input.focus(); });
 // 回车（非 Shift）也触发解码，键盘流用户方便。
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (input.value.trim()) forceTrigger(); }
  });

 // 回到首页时若有上次解码结果或跨工具接力的输入，恢复渲染并执行一次。
  const runOnMount = _pendingHomeRun || !workspaceDrafts.get("home");
  _pendingHomeRun = false;
  if (runOnMount && (state.homeInput || "").trim()) setTimeout(forceTrigger, 0);

 // 同一入口处理拖入/点选文件：文本文件读进框跑解码，二进制文件跑文件分析；
 // 图片若扫出 LSB 文本载荷，自动填回输入框并继续智能解码（用户 2026-10-26 反馈）。
  const processFile = async (f) => {
 // 读文件前先清空输入框 + 缓存 + 旧文件报告 + 旧解码卡片 + 旧横幅。
 // 否则框里已有文本时再拖文件，会「旧文本 + 新文件内容」各跑一遍 → 解码两次；
 // 且上一轮 outWrap 里的解码卡片不清会残留在本轮文件卡片下方（fileReport 在 outWrap 上方）。
    input.value = "";
    state.homeInput = "";
    clearFileReportView(fileReport);
    clearOneKeyOutput(outWrap);
    if (topBanner) topBanner.innerHTML = "";
 // 令牌 +1：作废上一轮 runOneKey 的过期异步（穷举/magic 回来的迟到结果不再往 outWrap 写）。
    runOneKey._token = (runOneKey._token || 0) + 1;
    // 先认领本轮文件令牌、立刻取消旧分析，再读文件：避免慢读的旧文件反过来覆盖新文件。
    const token = ++_fileRunSeq;
    if (_activeFileCtrl) _activeFileCtrl.cancelled = true;
    const ctrl = { paused: false, cancelled: false };
    _activeFileCtrl = ctrl;
    const buf = await f.arrayBuffer();
    if (ctrl.cancelled || token !== _fileRunSeq) return;
    const bytes = new Uint8Array(buf);
 // 判定文本 vs 二进制：改用「UTF-8 能否无损解码」而非高位字节占比。
 // 旧法 high/n<0.30 会把中文 UTF-8 文本（高位占比远超 30%）误判成二进制转 hex。
    if (isTextFile(bytes, f.name)) {
      if (_activeFileCtrl === ctrl) _activeFileCtrl = null;
      input.value = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
      state.homeInput = input.value;
      forceTrigger();   // 拖入/上传文本文件 = 明确意图，直接解码一次（非逐字，不卡）
      return;
    }
    const info = await handleFile(f, fileReport, state.fileStrength, ctrl, token, {
      bytes,
    });
    if (_activeFileCtrl === ctrl) _activeFileCtrl = null;
    if (info && info.lsbText) {
      input.value = info.lsbText;
      state.homeInput = info.lsbText;
      forceTrigger();
    }
  };
  input.addEventListener("dragover", (e) => { e.preventDefault(); input.classList.add("dragover"); });
  input.addEventListener("dragleave", () => input.classList.remove("dragover"));
  input.addEventListener("drop", async (e) => {
    e.preventDefault();
    input.classList.remove("dragover");
    if (isBatchDrop(e.dataTransfer)) { openBatchDialog(e.dataTransfer, {}); return; }
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) await processFile(f);
  });
  filePicker = el("input", {
    type: "file", style: "display:none",
    onchange: async (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = "";
      if (f) await processFile(f);
    },
  });
  // 首页一把梭输入框接通用编辑框工具条（粘贴/清空/复制/全选/导出/字号 + Ctrl+A/S）。
 // onChange 只存 state 不自动解码——解码统一由「一键解码」按钮触发（与逐字输入一致，不卡）。
  const homeToolbar = attachEditorToolbar(input, {
    onChange: () => {
      state.homeInput = input.value;
     // 工具条「清空」= 完整清场：输入 + 文件分析报告 + 解码卡片 + 横幅全部归零，
     // 不再只清输入框（文件结果/解码卡片残留且无法清理的另一半根因）。
      if (!input.value.trim()) {
        clearFileReportView(fileReport);
        clearOneKeyOutput(outWrap);
        if (topBanner) topBanner.innerHTML = "";
      }
    },
    exportName: "onekey-input.txt",
  });

  const studio = el("section", { class: "home-studio", "aria-labelledby": "homeInputLabel" },
    el("div", { class: "home-editor-head" },
      el("span", { class: "home-input-label", id: "homeInputLabel" }, t("ui.home.inputLabel")),
      homeToolbar,
    ),
    topBanner, input,
    toolbar, actions,
    el("div", { class: "home-keyboard-hint" }, t("ui.home.keyboardHint")),
  );
  attachCharCount(studio.querySelector("#homeInputLabel"), input);
  const HOME_PINS_KEY = "ebctf_home_pins_v1";
  const DEFAULT_HOME_PINS = ["view:recipe", "view:inspect", "view:quickconv", "view:all"];
  const HOME_PIN_VIEWS = {
    recipe: { route: "recipe", glyph: "account_tree", title: () => t("ui.nav.recipe"), hint: () => t("ui.home.recipeHint") },
    all: { route: "all", glyph: "apps", title: () => allOpsLabel(), hint: () => t("ui.home.browseHint") },
    inspect: { route: "inspect", glyph: "visibility", title: () => t("ui.nav.inspect"), hint: () => t("ui.home.inspectHint") },
    quickconv: { route: "quickconv", glyph: "calculate", title: () => t("ui.nav.quickconv"), hint: () => t("ui.home.convertHint") },
    codeimg: { route: "codeimg", glyph: "menu_book", title: () => t("ui.nav.codeimg"), hint: () => t("ui.nav.codeimg") },
  };
  const loadHomePins = () => {
    try {
      const raw = localStorage.getItem(HOME_PINS_KEY);
      if (!raw) return DEFAULT_HOME_PINS.slice();
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) {
        const clean = [...new Set(parsed.filter((x) => typeof x === "string" && ((x.startsWith("view:") && Object.prototype.hasOwnProperty.call(HOME_PIN_VIEWS, x.slice(5))) || x.startsWith("op:"))))].slice(0, 12);
        if (clean.length) return clean;
      }
    } catch { /* ignore */ }
    return DEFAULT_HOME_PINS.slice();
  };
  const saveHomePins = (pins) => {
    try { localStorage.setItem(HOME_PINS_KEY, JSON.stringify(pins)); } catch { /* ignore */ }
  };
  const resolvePinEntry = (token) => {
    if (token.startsWith("view:")) {
      const v = HOME_PIN_VIEWS[token.slice(5)];
      if (!v || !routeVisible(v.route)) return null;
      return { token, href: `#/${v.route}`, glyph: v.glyph, title: v.title(), hint: v.hint() };
    }
    if (token.startsWith("op:")) {
      const op = getOp(token.slice(3));
      if (!operationVisible(op)) return null;
      const catObj = CATEGORIES.find((c) => c.id === op.cat);
      return { token, href: "#/op/" + encodeURIComponent(op.id), glyph: catObj?.icon || "bolt", title: opName(op), hint: opDesc(op) || op.id };
    }
    return null;
  };

  const grid = el("div", { class: "home-tools-grid" });
  const secondaryBar = el("div", { class: "home-secondary-views" });
  const renderHomePins = () => {
    const pins = loadHomePins();
    grid.replaceChildren();
    const pinnedViews = new Set();
    for (const token of pins) {
      if (token.startsWith("view:")) pinnedViews.add(token.slice(5));
      const info = resolvePinEntry(token);
      if (!info) continue;
      grid.append(el("a", { class: "home-tool-card", href: info.href },
        msym(info.glyph, "home-tool-icon"),
        el("div", { class: "home-tool-copy" },
          el("span", { class: "home-tool-title" }, info.title),
          el("span", { class: "home-tool-hint" }, info.hint),
        ),
        msym("chevron_right", "home-tool-arrow"),
      ));
    }
    secondaryBar.replaceChildren();
    const extras = Object.entries(HOME_PIN_VIEWS).filter(([k]) => !pinnedViews.has(k) && routeVisible(k));
    if (extras.length) {
      secondaryBar.append(el("span", { class: "home-tools-label" }, tl("ui.home.pinsMoreViews", "更多工作台", "More Workbenches") + ":"));
      for (const [, v] of extras) {
        secondaryBar.append(el("a", { class: "home-secondary-pill", href: `#/${v.route}` },
          msym(v.glyph), el("span", {}, v.title())));
      }
    }
  };
  const openHomePinsModal = (triggerEl) => {
    ensureExpStyles();
    let pins = loadHomePins();
    const overlay = el("div", { class: "exp-overlay" });
    const dialog = el("div", { class: "exp-dialog", role: "dialog", "aria-modal": "true", "aria-label": tl("ui.home.pinsTitle", "自定义首页常用快捷入口", "Customize Home Quick Shortcuts") });
    let closeModal;
    const closeBtn = el("button", { type: "button", class: "exp-close", title: t("ui.expand.cancel"), onclick: () => closeModal() }, msym("close"));
    const body = el("div", { style: "display:flex;flex-direction:column;gap:12px;" });
    const note = el("p", { style: "margin:0;font-size:13px;color:var(--on-surface-var);" },
      tl("ui.home.pinsHint", "增删或上下调整首页常用卡片顺序（仅保存至本地偏好，不记录使用历史）。", "Add, remove, or reorder Home shortcut cards (saved locally only; no usage history recorded)."));
    const curList = el("div", { class: "op-picker-list" });
    const searchInp = el("input", {
      type: "text", class: "op-picker-search",
      placeholder: tl("ui.home.pinsAddPlaceholder", "搜索并添加算法或页面到首页快捷区…", "Search an operation or tool to pin on Home…"),
      spellcheck: "false",
    });
    const candList = el("div", { class: "op-picker-list", style: "max-height:180px;" });
    const commitPins = (next) => {
      pins = next.length ? next : DEFAULT_HOME_PINS.slice();
      saveHomePins(pins);
      renderHomePins();
      renderModalLists();
    };
    const renderModalLists = () => {
      curList.replaceChildren();
      pins.forEach((tok, idx) => {
        const info = resolvePinEntry(tok);
        if (!info) return;
        const row = el("div", { class: "op-picker-row", style: "cursor:default;" },
          el("span", { style: "font-weight:600;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" }, info.title),
          el("div", { style: "display:flex;gap:4px;flex:none;" },
            el("button", {
              type: "button", class: "chip-btn", disabled: idx === 0, "aria-label": t("ui.recipe.moveUp"),
              onclick: () => { if (idx > 0) { const arr = pins.slice(); [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]]; commitPins(arr); } },
            }, msym("arrow_upward")),
            el("button", {
              type: "button", class: "chip-btn", disabled: idx === pins.length - 1, "aria-label": t("ui.recipe.moveDown"),
              onclick: () => { if (idx < pins.length - 1) { const arr = pins.slice(); [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]]; commitPins(arr); } },
            }, msym("arrow_downward")),
            el("button", {
              type: "button", class: "chip-btn", disabled: pins.length <= 1, "aria-label": t("ui.recipe.remove"),
              onclick: () => { if (pins.length > 1) commitPins(pins.filter((_, j) => j !== idx)); },
            }, msym("close")),
          ),
        );
        curList.append(row);
      });
      candList.replaceChildren();
      const pinSet = new Set(pins);
      const q = searchInp.value.trim();
      const viewCands = Object.keys(HOME_PIN_VIEWS)
        .filter((k) => !pinSet.has(`view:${k}`) && routeVisible(k))
        .map((k) => ({ token: `view:${k}`, title: HOME_PIN_VIEWS[k].title(), sub: `#/${k}` }))
        .filter((v) => !q || v.title.toLowerCase().includes(q.toLowerCase()) || v.sub.toLowerCase().includes(q.toLowerCase()));
      const opCands = (q ? searchOps(q).slice(0, 12).map((s) => s.e) : OPS.filter((o) => CTF_HOT.has(o.id)).slice(0, 8))
        .filter((o) => !pinSet.has(`op:${o.id}`) && operationVisible(o.op || o))
        .map((o) => ({ token: `op:${o.id}`, title: o.name || opName(o), sub: o.id }));
      for (const c of [...viewCands, ...opCands].slice(0, 14)) {
        candList.append(el("button", {
          type: "button", class: "op-picker-row",
          onclick: () => { if (pins.length < 12) commitPins([...pins, c.token]); },
        }, el("span", { style: "font-weight:500;" }, c.title), el("span", { style: "font-size:12px;opacity:.75;" }, "+ " + c.sub)));
      }
    };
    searchInp.addEventListener("input", renderModalLists);
    const resetBtn = el("button", {
      type: "button", class: "chip-btn",
      onclick: () => commitPins(DEFAULT_HOME_PINS.slice()),
    }, msym("restart_alt"), el("span", {}, tl("ui.home.pinsReset", "恢复默认 4 项", "Reset Default 4")));
    body.append(note, curList, searchInp, candList, el("div", { style: "display:flex;justify-content:flex-end;" }, resetBtn));
    dialog.append(
      el("div", { class: "exp-head" }, el("div", { class: "exp-title" }, tl("ui.home.pinsTitle", "自定义首页常用快捷入口", "Customize Home Quick Shortcuts")), closeBtn),
      body,
    );
    overlay.append(dialog);
    document.body.append(overlay);
    renderModalLists();
    closeModal = () => closeModalSurface(overlay, () => overlay.remove());
    attachModalLifecycle(overlay, { dialog, onClose: closeModal, initialFocus: searchInp, restoreFocusTo: triggerEl });
  };

  renderHomePins();
  const tools = el("section", { class: "home-tools", "aria-labelledby": "homeToolsLabel" },
    el("div", { class: "home-tools-head" },
      el("h2", { class: "home-tools-label", id: "homeToolsLabel" }, t("ui.home.toolsLabel")),
      el("button", {
        type: "button", class: "home-pins-customize",
        onclick: (e) => openHomePinsModal(e.currentTarget),
      }, msym("tune"), el("span", {}, tl("ui.home.customizePins", "自定义快捷入口", "Customize Shortcuts"))),
    ),
    grid,
    secondaryBar,
  );
  wrap.append(studio, filePicker, fileReport, outWrap, tools);
  $ws.append(wrap);
  input.focus();
}

// 看门狗软死线（毫秒）：到点先渲染已得结果 + 倒计时读到此值，之后 Worker 后台继续。
const SOFT_DEADLINE_MS = 5000;

// 一键解码运行条：当前算法 + 总进度 + 暂停/继续/终止。
// 放在 outWrap 内但由 renderOneKeySnapshot 每次重建时保留（见 __runbar）。
const PHASE_KEY = {
  detect: "ui.runbar.phase.detect",
  param: "ui.runbar.phase.param",
  plain: "ui.runbar.phase.plain",
  keyed: "ui.runbar.phase.keyed",
  bfs: "ui.runbar.phase.bfs",
  file: "ui.runbar.phase.file",
  done: "ui.runbar.phase.done",
};
function createRunBar(outWrap, opts = {}) {
  const title = el("span", { class: "onekey-runbar-algo" }, t("ui.runbar.preparing"));
  const pct = el("span", { class: "onekey-runbar-pct" }, "0%");
  const pauseText = el("span", {}, t("ui.runbar.pause"));
  const pause = el("button", { type: "button", class: "onekey-runbar-btn" }, msym("pause"), pauseText);
  const stop = el("button", { type: "button", class: "onekey-runbar-btn danger" }, msym("stop"), el("span", {}, t("ui.runbar.stop")));
  const fill = el("div", { class: "onekey-progress-fill" });
  const bar = el("div", { class: "onekey-runbar", role: "status", "aria-live": "polite" },
    el("div", { class: "onekey-runbar-head" },
      msym("bolt", "onekey-runbar-glyph"),
      el("span", { class: "onekey-runbar-title" }, opts.title || t("ui.home.title")),
      title,
      pct,
      pause,
      stop,
    ),
    el("div", { class: "onekey-progress-bar" }, fill),
  );
  let paused = false;
  let stopped = false;
  let lastPercent = 0;
  const api = {
    element: bar,
    isPaused: () => paused,
    isStopped: () => stopped,
    setProgress(p) {
      if (stopped || paused) return;   // 暂停期间冻结进度，别把「已暂停」覆盖成算法名
      const percent = Math.max(lastPercent, Math.min(100, Math.round(Number(p && p.percent) || 0)));
      lastPercent = percent;
      fill.style.width = percent + "%";
      pct.textContent = percent + "%";
      const pk = p && PHASE_KEY[p.phase];
      const phase = pk ? t(pk) : ((p && p.phase) || t("ui.runbar.decoding"));
      const label = (p && (p.opId || p.label)) || "";
      title.textContent = label ? `${phase} · ${label}` : phase;
    },
    setLabel(txt) { if (!stopped) title.textContent = txt; },
    setPaused(on) {
      paused = !!on;
      pauseText.textContent = paused ? t("ui.runbar.resume") : t("ui.runbar.pause");
      const ico = pause.querySelector(".msym");
      if (ico) ico.innerHTML = iconSvg(paused ? "play_arrow" : "pause");
      pause.classList.toggle("active", paused);
      if (!stopped) title.textContent = paused ? t("ui.runbar.paused") : t("ui.runbar.resuming");
      bar.classList.toggle("paused", paused);
    },
    setDone(n) {
      if (stopped) return;
      paused = false;
      pause.disabled = true;
      stop.disabled = true;
      fill.style.width = "100%";
      pct.textContent = "100%";
      title.textContent = opts.doneText ? opts.doneText(n) : t("ui.runbar.doneCount", n);
      bar.classList.add("done");
    },
    setStopped() {
      stopped = true;
      paused = false;
      pause.disabled = true;
      stop.disabled = true;
      title.textContent = opts.stoppedText || t("ui.runbar.stopped");
      bar.classList.add("stopped");
    },
    dispose() { bar.remove(); },
  };
  pause.addEventListener("click", () => {
    if (stopped) return;
    if (paused) {
      if (opts.onResume) opts.onResume(); else resumeMagic();
      api.setPaused(false);
    } else {
      if (opts.onPause) opts.onPause(); else pauseMagic();
      api.setPaused(true);
    }
  });
  stop.addEventListener("click", () => {
    if (stopped) return;
    api.setStopped();
    if (opts.onStop) opts.onStop(); else cancelMagic();
  });
  return api;
}

// 收集「启用了自定义实现」的 opId 集合（magic / 穷举排除用）。
// 直接问 store 要（一次读取），不逐个 op 查 localStorage——608 个 op 那样查会拖慢每次一键解码。
function activeCustomImplIds() {
  return listEnabledOpIds();
}

// strengthCfg = { level, customIds }（来自「解码强度」弹窗）。resolveDecodeConfig 解析成
// allowOps 白名单 + 层数/暴力/参数网格/时间预算，替代原先的 intensive/multiLayer 两个布尔。
async function runOneKey(text, outWrap, crib, strengthCfg, force = false, topBanner = null, key = "", runBtn = null, targets = loadTargetConfig().targets) {
  magicFilterReset(outWrap);
  outWrap.__rf_magic = null;
  outWrap.__rf_brute = null;
  outWrap.__rf_rerender = null;
  outWrap.__rf_meta = null;
  outWrap.__rf_pending = [];
  outWrap.__rf_showAllBtn = null;
  outWrap.__rf_showAll = false;
  destroyResultToc(outWrap);
  if (outWrap.__runbar) { try { outWrap.__runbar.dispose(); } catch { /* ignore */ } outWrap.__runbar = null; }
  outWrap.innerHTML = "";
  if (topBanner) topBanner.innerHTML = "";   // 横幅容器每次运行先清空
  const q = text.trim();          // 注意：不要用 t，会遮蔽 i18n 的 t()
  if (!q) return;
 // 超 200 字符不自动解码（防爆），显示提示 + 手动触发按钮，避免用户以为坏了
  const ONEKEY_MAX_AUTO = 200;
  if (!force && q.length > ONEKEY_MAX_AUTO) {
 // 超长不自动解码，只显示一条横幅提示（一键解码按钮已在工具栏，点它 force=true 手动跑）。
 // 横幅放输入框「上面」——写入 topBanner（在 input 前）而非 outWrap（在 input 下方）。
    (topBanner || outWrap).append(el("div", { class: "onekey-banner" },
      msym("info"),
      el("div", { class: "onekey-banner-text" },
        el("span", {}, t("ui.home.tooLong", q.length, ONEKEY_MAX_AUTO)),
        el("span", { class: "onekey-banner-hint" }, t("ui.home.tooLongHint")),
      ),
    ));
    return;
  }
 // 本次运行令牌：输入变化快时丢弃过期结果，避免异步竞态覆盖
  const token = (runOneKey._token = (runOneKey._token || 0) + 1);

 // 强度档（decodeProfile.resolveDecodeConfig）产出层数/暴力/参数网格/时间预算 + op 白名单。
 // 提前解析：倒计时读秒要用档内软死线（fast 0.8s…max 8s），不能再写死 5s 否则读秒与实际不符。
  const resolved = resolveDecodeConfig(
    strengthCfg && strengthCfg.level ? strengthCfg : { level: "normal", scope: "text", customIds: [] }
  );
  const softMs = resolved.magic.softDeadlineMs || SOFT_DEADLINE_MS;

 // 看门狗倒计时（产品裁决）：一键解码按钮左边显示读秒，软死线到点先渲染已得结果、
 // 后台继续；出最终结果 / 被新输入接管则清除。runBtn 由 renderHome 传入（可空，如拖文件路径）。
  let countdownTimer = null;
  const clearCountdown = () => {
    if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
    if (runBtn && runBtn._cd) { runBtn._cd.remove(); runBtn._cd = null; }
  };
  const startCountdown = () => {
    if (!runBtn) return;
    clearCountdown();
    const secs = Math.max(1, Math.ceil(softMs / 1000));
    let left = secs;
    const cd = el("span", { class: "magic-countdown" }, t("ui.home.countdown", left));
    runBtn._cd = cd;
    runBtn.parentNode && runBtn.parentNode.insertBefore(cd, runBtn);
    countdownTimer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
 // 软死线到 → 文案转「后台继续」，不再读秒（部分结果已由 onPartial 渲染）。
        cd.textContent = t("ui.home.countdownBg");
        clearInterval(countdownTimer); countdownTimer = null;
      } else {
        cd.textContent = t("ui.home.countdown", left);
      }
    }, 1000);
  };

 // Magic 智能识别（真多线程 magicClient）：Worker 跑，主线程零阻塞（倒计时流畅）。
 // 单层默认覆盖全部编解码 op（含花式/古典）+ 综合分排序；multiLayer→maxDepth 3 多层链式（≤3）。
 // key（工具栏密钥框）→ 带密钥加解密 op（AES/DES/RC4/XOR/vigenere… + CTF 默认参数）参与。
 // onPartial：软死线（5s）到点先渲染已得结果，Worker 后台继续，最终结果到再整体重渲染。
 // allowOps=null（最强档）表示不限制，等同旧行为。resolved 已在上方（倒计时要用软死线）解析。
  const opts = { ...resolved.magic, targets };
  if (resolved.allowOps) opts.allowOps = Array.from(resolved.allowOps);  // Worker 需可结构化克隆
  opts.softDeadlineMs = softMs;
  if (crib) opts.crib = crib;
  if (key) opts.key = key;
 // 用户启用了自定义实现的 op 不进一键解码（原版结果误导 + 不跑用户代码）
  const _ciIds = activeCustomImplIds();
  if (_ciIds.length) opts.excludeOps = _ciIds;
 // 流式结果：R3 的 onPartial 每 ~150ms 回传一次快照；先画运行条，候选逐算法出现。
  const runBar = createRunBar(outWrap);
  outWrap.__runbar = runBar;
  opts.onPartial = (parts) => {
    if (token !== runOneKey._token) return;  // 已被新输入接管，弃
    renderMagicCands(outWrap, q, parts, crib);
  };
  opts.onProgress = (p) => {
    if (token !== runOneKey._token) return;
    runBar.setProgress(p);
  };

 // 立即画运行条 + 原始输入卡占位（不等解码）——慢输入下也能看到在跑什么。
  outWrap.append(runBar.element);
  appendRawCard(outWrap, q);

  startCountdown();
  let cands;
  try {
    cands = await runMagic(q, opts);
  } catch (e) {
 // { cancelled:true} = 被新输入 / 用户终止 → 静默退出。
 // 用户点「终止」时 runBar 已标记 stopped，保留已得结果与进度条；新输入接管则清理。
    if (e && e.cancelled) {
      clearCountdown();
      if (!runBar.isStopped()) {
        try { runBar.dispose(); } catch { /* ignore */ }
        if (outWrap.__runbar === runBar) outWrap.__runbar = null;
      }
      return;
    }
    cands = [];  // 真异常降级为空结果，走「无候选」提示
  }
  clearCountdown();
  if (token !== runOneKey._token) return;  // 已有更新的输入，弃

  renderMagicCands(outWrap, q, cands, crib, { final: true });
  runBar.setDone(cands.length);
  // 保留外层「一键解码」运行条直到下一次运行：多段解码（文本→图片→图片分析）
  // 期间嵌套 handleFile 会再生成自己的运行条，两层进度都可见；不再 2.5s 后提前销毁。
  // 条本身 position:static，会随页面滚动离开视口，不再始终悬浮遮挡内容。

 // 暴力爆破独立通道（decodeProfile 独立池勾选的 op）：主排序之外单独归组跑，
 // 结果追加在候选区末尾、不参与 magic 综合分排序。每个 op 30s 兜底超时。
  const bruteOps = (resolved && resolved.bruteOps) || [];
  if (bruteOps.length) {
    const results = [];
    for (const opId of bruteOps) {
      const bop = getOp(opId);
      if (!bop || typeof bop.run !== "function") continue;
      if (token !== runOneKey._token) return;  // 被新输入接管，弃未跑完的爆破
      try {
        // 重爆破走独立线程：主线程零阻塞；超时到点真 terminate，不再「弃结果但跑到底」。
        const r = await runOpOffThread(bop.id, q, {}, { timeoutMs: 30000 });
        results.push({ id: bop.id, name: bop.name || bop.id, output: String(r), timedOut: false });
      } catch (e) {
        results.push({ id: bop.id, name: bop.name || bop.id, output: String((e && e.message) || e), timedOut: String(e) === "Error: timeout" });
      }
    }
    if (token === runOneKey._token && results.length) renderBruteResults(outWrap, q, results);
  }

  // 固定头/固定形态触发器：data:image 内嵌图、RGB 数值文本、带密钥 SNOW。
  // 这些不是普通文本编码，magic 的 decode 候选覆盖不到；单独补一段仍算「一键」。
  try { await appendSpecialTextSections(outWrap, q, token, key, text); } catch { /* 特殊通道失败不影响主结果 */ }
}

// 固定头/固定形态补充卡片（在 magic/爆破结果之后追加；不参与主排序）。
async function appendSpecialTextSections(outWrap, q, token, key, rawText = q) {
  if (token !== runOneKey._token) return;
  const sp = await import("./core/specialInput.js");
  const imgs = sp.findDataUriImages(q);
  for (let i = 0; i < imgs.length; i++) {
    if (token !== runOneKey._token) return;
    const img = imgs[i];
    const host = el("div", { class: "onekey-card onekey-special" },
      el("div", { class: "ok-name" },
        el("span", { class: "ok-verdict" }, "内嵌图"),
        el("span", {}, `检测到 data:image 固定头（声明 ${img.declaredMime || img.mime}，实际 ${img.mime}）`),
      ),
    );
    const body = el("div", { class: "onekey-special-body" });
    host.append(body);
    outWrap.append(markTocCard(host, { title: "内嵌图片分析 " + (i + 1), color: "var(--primary)", badge: "data:image" }));
    const pseudo = {
      name: "embedded_datauri_" + (i + 1) + "." + img.ext,
      size: img.bytes.length,
      arrayBuffer: async () => img.bytes.slice().buffer,
    };
    await handleFile(pseudo, body, null, null, 0, { isolated: true });
    if (token !== runOneKey._token) return;
  }

  if (!imgs.length && sp.looksNumericImage(q)) {
    const op = getOp("dataToImage");
    if (op && typeof op.run === "function") {
      let out;
      try { out = await op.run(q, defaultParams(op)); } catch (e) { out = null; }
      if (out && typeof out === "object" && Array.isArray(out.files) && out.files.length) {
        const card = el("div", { class: "onekey-card onekey-special" },
          el("div", { class: "ok-name" },
            el("span", { class: "ok-verdict" }, "数值成图"),
            el("span", {}, "检测到 RGB(A)/网格数值文本 → 数值数据渲染成图"),
          ),
        );
        const txt = el("div", { class: "file-section-body" }, out.text || "");
        card.append(txt);
        const bar = el("div", { class: "file-section-actions" });
        for (const ent of productFileEntries(out)) {
          const imageMime = resolveImageMime(ent.mime, ent.bytes);
          if (imageMime && ent.bytes.length <= IMAGE_PREVIEW_MAX_BYTES) {
            const url = URL.createObjectURL(new Blob([ent.bytes], { type: imageMime }));
            const im = el("img", {
              class: "io-out-file-preview", src: url, alt: ent.name,
              style: "max-width:min(100%,520px);max-height:420px;border-radius:6px;cursor:zoom-in;background:#fff;border:1px solid var(--outline);margin-top:8px;image-rendering:pixelated",
            });
            trackTransientPreviewUrl(url, im);
            im.addEventListener("click", (e) => { e.stopPropagation(); openImagePreview(url, ent.name, ent.bytes, imageMime); });
            card.append(im);
          }
          bar.append(el("button", {
            class: "file-section-act",
            onclick: (e) => { e.stopPropagation(); downloadBytes(ent.bytes, ent.name, ent.mime); },
          }, msym("download", "file-act-glyph"), el("span", {}, `下载 ${ent.name}`)));
        }
        if (bar.children.length) card.append(bar);
        outWrap.append(markTocCard(card, { title: "数值数据渲染成图", color: "var(--primary)", badge: "成图" }));
      }
    }
  }

  // 行尾空白是SNOW载荷，必须保留入口规范化之前的原始文本。
  if (key && sp.looksSnowText(rawText)) {
    const op = getOp("snow");
    if (op && typeof op.decode === "function") {
      let r = null;
      try { r = await op.decode(rawText, { password: key }); } catch { r = null; }
      if (r && (typeof r === "string" || (r && r.text))) {
        const text = typeof r === "string" ? r : r.text;
        const card = el("div", { class: "onekey-card onekey-special" },
          el("div", { class: "ok-name" },
            el("span", { class: "ok-verdict ok-verdict-confirmed" }, "SNOW"),
            el("span", {}, "行尾空白隐写（使用工具栏密钥）"),
          ),
        );
        const { wrap, getText } = readonlyResultValue(text, { limit: 2000 });
        card.append(wrap);
        if (r && Array.isArray(r.files)) {
          const bar = el("div", { class: "file-section-actions" });
          for (const ent of productFileEntries(r)) {
            bar.append(el("button", {
              class: "file-section-act",
              onclick: (e) => { e.stopPropagation(); downloadBytes(ent.bytes, ent.name, ent.mime); },
            }, msym("download", "file-act-glyph"), el("span", {}, `下载 ${ent.name}`)));
          }
          card.append(bar);
        }
        attachCardTools(card, getText);
        outWrap.append(markTocCard(card, { title: "SNOW 空白隐写", color: "var(--success)", badge: "命中" }));
      }
    }
  }
  refreshResultToc(outWrap);
}

// 渲染暴力爆破结果（独立通道）：追加在魔法候选区末尾，单独一个折叠区。
// run 型 op 输出是报告文本（可能很长），每项截断到 1200 字符，完整内容可点开。
function renderBruteResults(outWrap, q, results) {
  outWrap.__rf_brute = { q, results: Array.isArray(results) ? results : [] };
  renderOneKeySnapshot(outWrap);
}

// 强 flag 结构（与 core/magic/magic.js 的 FLAG_STRONG_RE 同口径）：用于决定默认展开。
const _STRONG_FLAG_UI_RE = /(^|[^a-z])(flag|ctf|key|pass|hgame|moectf)[a-z0-9_]*[\{:=_]/i;
function textHasStrongFlag(s) { return _STRONG_FLAG_UI_RE.test(String(s == null ? "" : s)); }

function buildBruteResultsCard(results) {
  const sec = el("details", { class: "onekey-brute" });
  // 爆破结果一律默认折叠（含凯撒 25 位移）：用户 2026-10-26 明确要求爆破参数不自动展开。
  sec.open = false;
  sec.append(el("summary", { class: "onekey-brute-sum" },
    msym("bolt"),
    el("span", {}, t("ui.home.bruteTitle", results.length)),
  ));
  const list = el("div", { class: "onekey-brute-list" });
  for (const r of results) {
    const body = r.timedOut ? t("ui.home.bruteTimeout") : r.output;
    const item = el("details", { class: "onekey-brute-item" });
    item.append(el("summary", { class: "onekey-brute-item-sum" },
      el("span", { class: "onekey-brute-name" }, r.name),
      el("span", { class: "onekey-brute-id" }, r.id),
    ));
    const { wrap, getText } = readonlyResultValue(body, { limit: 1200 });
    item.append(wrap);
    if (!r.timedOut) attachCardTools(item, getText);
    list.append(item);
  }
  sec.append(list);
  return markTocCard(sec, { title: t("ui.home.bruteTitle", results.length), color: "var(--warning)", badge: String(results.length), group: "爆破参数" });
}

// 结果首屏最多渲染的卡片数；其余按需增量 append，避免上百张卡一次建 DOM。
const RESULT_CARD_LIMIT = 50;

function magicCandKey(c) {
  const chain = Array.isArray(c && c.chain) ? c.chain.join("\u0000") : "";
  return chain + "\u0001" + String(c && c.result != null ? c.result : "");
}

function directCardCount(outWrap) {
  let n = 0;
  for (const child of outWrap.children) {
    if (!child.classList) continue;
    if (child.classList.contains("onekey-card") || child.classList.contains("onekey-brute")) n++;
  }
  return n;
}

function prepareMagicCands(q, list, crib) {
  const cands = list.slice();
  // Leet 假命中标记与原排序规则保持不变；筛选只取保序子集。
  const cribRe = literalMatcher(crib);
  const rawMatchesCrib = cribRe ? cribRe.test(q) : false;
  for (const c of cands) {
    c._leetFalseHit = !!(cribRe && c.matchesCrib && rawMatchesCrib && c.chain.includes("leetSpeak"));
    c._cribHit = c.matchesCrib && !c._leetFalseHit;
  }
  return [...cands.filter((c) => !c._leetFalseHit), ...cands.filter((c) => c._leetFalseHit)];
}

function appendMagicFactories(outWrap, factories) {
  const btn = outWrap.__rf_showAllBtn;
  for (const make of factories) {
    let node = null;
    try { node = make(); } catch { node = null; }
    if (!node) continue;
    if (btn && btn.parentNode === outWrap) outWrap.insertBefore(node, btn);
    else outWrap.append(node);
  }
}

function showAllMagicCards(outWrap) {
  const pending = (outWrap.__rf_pending || []).splice(0);
  outWrap.__rf_showAll = true;
  appendMagicFactories(outWrap, pending);
  if (outWrap.__rf_meta) outWrap.__rf_meta.cardCount += pending.length;
  syncMagicShowAll(outWrap);
  refreshResultToc(outWrap);
}

function syncMagicShowAll(outWrap) {
  let btn = outWrap.__rf_showAllBtn;
  const pending = outWrap.__rf_pending || [];
  if (!pending.length) {
    if (btn) { btn.remove(); outWrap.__rf_showAllBtn = null; }
    return;
  }
  if (!btn) {
    btn = el("button", { type: "button", class: "ok-copy-btn onekey-show-all" });
    btn.addEventListener("click", () => showAllMagicCards(outWrap));
    outWrap.__rf_showAllBtn = btn;
    outWrap.append(btn);
  }
  const key = "ui.result.showAll";
  const label = t(key, pending.length);
  btn.textContent = label === key ? `显示全部（剩余 ${pending.length}）` : label;
}

function appendMagicCards(outWrap, factories) {
  const meta = outWrap.__rf_meta || { cardCount: directCardCount(outWrap) };
  outWrap.__rf_meta = meta;
  const showAll = outWrap.__rf_showAll === true;
  const room = showAll ? factories.length : Math.max(0, RESULT_CARD_LIMIT - meta.cardCount);
  const now = factories.slice(0, room);
  const later = factories.slice(room);
  appendMagicFactories(outWrap, now);
  meta.cardCount += now.length;
  if (later.length) outWrap.__rf_pending.push(...later);
  syncMagicShowAll(outWrap);
}

// 渲染 magic 候选（供 onPartial 部分结果 + 最终结果两处复用）。
// partial 且候选只增不减时只更新统计与新增卡，不整块重建；final 或结构变化才全量重绘。
function renderMagicCands(outWrap, q, cands, crib, opts) {
  const nextCands = Array.isArray(cands) ? cands : [];
  const final = !!(opts && opts.final);
  const prev = outWrap.__rf_magic;
  const search = resultSearchState(outWrap);
  const canAppend = !final && prev && prev.q === q && prev.crib === crib &&
    outWrap.__rf_meta && !search.query && isAppendOnlyCands(prev.cands, nextCands);
  outWrap.__rf_magic = { q, cands: nextCands, crib };
  outWrap.__rf_rerender = () => renderOneKeySnapshot(outWrap);
  if (canAppend) {
    appendMagicPartial(outWrap, q, nextCands, crib);
    return;
  }
  renderOneKeySnapshot(outWrap);
}

function isAppendOnlyCands(prev, next) {
  if (!Array.isArray(prev) || next.length < prev.length) return false;
  const keys = new Set(next.map(magicCandKey));
  for (const c of prev) if (!keys.has(magicCandKey(c))) return false;
  return true;
}

function appendMagicPartial(outWrap, q, cands, crib) {
  const meta = outWrap.__rf_meta;
  const prepared = prepareMagicCands(q, cands, crib);
  const fresh = [];
  for (const c of prepared) {
    const key = magicCandKey(c);
    if (!meta.seenKeys.has(key)) { meta.seenKeys.add(key); fresh.push(c); }
  }
  const brute = outWrap.__rf_brute ? outWrap.__rf_brute.results : [];
  const shown = filterMagicCands(outWrap, prepared);
  const shownBrute = filterBruteCands(outWrap, brute);
  magicFilterBar(outWrap, shown.length + shownBrute.length, prepared.length + brute.length);
  if (fresh.length) {
    const search = resultSearchState(outWrap);
    const factories = groupSweepCands(fresh).map((g) => () =>
      g.items.length >= 2 ? renderBruteGroupCard(g, search) : renderCandCard(g.items[0], search));
    appendMagicCards(outWrap, factories);
  }
  refreshResultToc(outWrap);
}

function renderOneKeySnapshot(outWrap) {
  const snap = outWrap.__rf_magic;
  if (!snap) return;
  const { q, crib } = snap;
  const cands = prepareMagicCands(q, snap.cands, crib);
  const brute = outWrap.__rf_brute ? outWrap.__rf_brute.results : [];
  const showAll = outWrap.__rf_showAll === true;

  outWrap.innerHTML = "";
  if (outWrap.__runbar) outWrap.append(outWrap.__runbar.element);
  appendRawCard(outWrap, q);
  outWrap.__rf_showAllBtn = null;
  outWrap.__rf_pending = [];

  const shown = filterMagicCands(outWrap, cands);
  const shownBrute = filterBruteCands(outWrap, brute);
  const total = cands.length + brute.length;
  const matched = shown.length + shownBrute.length;

  if (total) magicFilterBar(outWrap, matched, total);
  else {
    outWrap.__rf_meta = null;
    outWrap.__rf_pending = [];
    if (outWrap.__rf_showAllBtn) { outWrap.__rf_showAllBtn.remove(); outWrap.__rf_showAllBtn = null; }
    outWrap.append(el("div", { class: "onekey-empty" },
      t("ui.home.empty"),
      el("div", { class: "onekey-hint" }, t("ui.home.emptyHint")),
    ));
    refreshResultToc(outWrap);
    return;
  }

  // 摘要也来自筛选后的保序子集；不匹配时不展示全量候选的摘要。
  // 只有「可信」的最高分候选才做摘要：命中 flag/crib、置信度 ≥15%，否则不吹「最佳」。
  const top = shown[0];
  const topCredible = top && (top._cribHit || top.flagPriority || top.confidence >= 0.15);
  if (topCredible && top.chain.length > 0) {
    outWrap.append(renderSummaryCard(top, resultSearchState(outWrap)));
  }

  const search = resultSearchState(outWrap);
  const factories = groupSweepCands(shown).map((g) => () =>
    g.items.length >= 2 ? renderBruteGroupCard(g, search) : renderCandCard(g.items[0], search));
  if (shownBrute.length) factories.push(() => buildBruteResultsCard(shownBrute));

  const baseCards = directCardCount(outWrap);
  outWrap.__rf_meta = { cardCount: baseCards, seenKeys: new Set(cands.map(magicCandKey)) };
  outWrap.__rf_showAll = showAll;
  const room = showAll ? factories.length : Math.max(0, RESULT_CARD_LIMIT - baseCards);
  appendMagicFactories(outWrap, factories.slice(0, room));
  outWrap.__rf_meta.cardCount += Math.min(room, factories.length);
  if (factories.length > room) outWrap.__rf_pending.push(...factories.slice(room));
  syncMagicShowAll(outWrap);
  refreshResultToc(outWrap);
}

// 把 magic 候选按「爆破基算法」分组。参数扫描候选 chain 是单元素、形如
// `caesar(shift=3)`（见 exhaustiveDecode.formatParamTag）——同一 baseOpId 的多条分支归一组。
// 普通候选（op id 无括号 / 多层链 / 合成 xor:K,rot:R）各自独立成组（items 长度 1），保持原样。
// 分组保序：以每个 base 首次出现位置为组序，组内保 magic 综合分原顺序（最优在前）。
function groupSweepCands(cands) { return groupSingleCandidates(cands); }

// 证据等级 + 信号 chips。四态/信号键在 magic.finalizeResults 里生成，这里只做展示。
function renderEvidenceChips(c) {
  const row = el("div", { class: "ok-evidence" });
  for (const k of c.chips || []) {
    row.append(el("span", { class: "ok-chip ok-chip-" + k }, t("ui.magic.chip." + k)));
  }
  if (c.verdictReason) {
    row.append(el("span", { class: "ok-verdict-reason" }, t("ui.magic.reason." + c.verdictReason)));
  }
  return row;
}

// 结果动作不修改展示节点；高亮/折叠不影响复制到的原始完整结果。
function attachCardTools(card, getText) {
  const tools = el("div", { class: "ok-card-tools" }, copyBtn(getText));
  card.append(tools);
  return tools;
}

// 三元组摘要行——置顶展示 magic 最优候选。
// 格式：[解码N次] 明文（截断） + 混合解码结果: op1 › op2 › op3。
// 复用只读结果组件，复制与折叠/高亮的展示状态无关。
function renderSummaryCard(c, search = {}) {
  const chainLabel = c.chain
    .map((id) => { const o = getOp(id); return o ? opNameBi(o) : id; })
    .join(" › ");
 // 高光只在「真命中 flag/crib」或用户主动搜索时出现：普通 token 里的 key/ctf
 // 子串不再染色（用户 2026-10-26 反馈高光误导）。
  const marks = (c._cribHit || c.flagPriority || (search && search.query)) ? c.signals : [];
  const { wrap, getText } = readonlyResultValue(c.result, { signals: marks, search });
  const card = el("div",
    { class: "onekey-card onekey-summary" + (c._cribHit ? " crib-hit" : "") },
    el("div", { class: "ok-name" },
      el("span", { class: "ok-verdict ok-verdict-" + c.verdict }, t("ui.magic.verdict." + c.verdict)),
      el("span", { class: "onekey-summary-tag" }, t("ui.home.summaryDecoded", c.chain.length)),
      el("span", { class: "onekey-summary-title" }, t("ui.home.summaryTitle"))),
    wrap,
    renderEvidenceChips(c),
    el("div", { class: "onekey-summary-chain" },
      el("span", { class: "onekey-summary-chain-label" }, t("ui.home.summaryChain") + ":"),
      el("span", { class: "onekey-summary-chain-vals" }, chainLabel)),
  );
  attachCardTools(card, getText);
  return markTocCard(card, {
    title: t("ui.home.summaryTitle") + " · " + t("ui.magic.verdict." + c.verdict),
    color: verdictColor(c.verdict),
    badge: "摘要",
  });
}

// 单条候选卡。
function appendResultActions(host, text, opts) {
  if (!host || text == null) return null;
  const s = String(text);
  if (!s.trim() || s.length > 8192) return null;
  try {
    const locale = getLocale();
    const r = classifyResult(s, { locale });
    if (!r || r.kind === "text") return null;
    return renderResultActions(host, r, { locale, ...(opts || {}) });
  } catch {
    return null;
  }
}

function appendQrResultActions(host, text) {
  if (!host || text == null) return null;
  const s = String(text);
  if (!s.trim()) return null;
  const locale = getLocale();
  const lines = s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  let count = 0;
  for (const line of lines) {
    if (count >= 4) break;
    if (line.length > 2048) continue;
    try {
      const r = classifyResult(line, { locale });
      if (!r || r.kind === "text") continue;
      renderResultActions(host, r, { locale });
      count++;
    } catch { /* 单行分类失败不影响其余行 */ }
  }
  if (count) return count;
  try {
    const r = classifyResult(s, { locale });
    if (r) return renderResultActions(host, r, { locale });
  } catch { /* 忽略 */ }
  return null;
}

function renderCandCard(c, search = {}) {
  const chainLabel = c.chain
    .map((id) => { const o = getOp(id); return o ? opNameBi(o) : id; })
    .join(" › ");
  const cribTag = c._cribHit ? " ●" : "";
  const marks = (c._cribHit || c.flagPriority || (search && search.query)) ? c.signals : [];
  const { wrap, getText } = readonlyResultValue(c.result, { signals: marks, search });
  const card = el("div",
    { class: "onekey-card" + (c._cribHit ? " crib-hit" : "") },
    el("div", { class: "ok-name" },
      el("span", { class: "ok-verdict ok-verdict-" + c.verdict }, t("ui.magic.verdict." + c.verdict)),
      el("span", { class: "ok-chain" }, chainLabel),
      el("span", { class: "ok-conf" }, `${t("ui.home.confidence")} ${(c.confidence * 100).toFixed(0)}%${cribTag}`)),
    wrap,
    resultSourceLine(c, chainLabel),
    renderEvidenceChips(c),
  );
  appendResultActions(card, c.result);
  attachCardTools(card, getText);
  return markTocCard(card, {
    title: chainLabel || c.chain[0] || "结果",
    color: verdictColor(c.verdict),
    badge: `${(c.confidence * 100).toFixed(0)}%`,
  });
}

// 爆破分组卡——同算法多参数分支收进一张 <details>。头显示算法名 + 分支数 + 最优分支
// 展开见其余分支。任一分支 crib 命中则整卡高亮。每条分支点击复制自己的结果。
function renderBruteGroupCard(g, search = {}) {
  const op = getOp(g.base);
  // 参数扫描组默认折叠；仅当组内某分支命中 flag/crib 且分支数不大时自动展开。
  // 仿射 311 分支这类大组即使命中也不整组摊开——顶部摘要卡已展示 flag 解，
  // 整组展开只会把其余候选推到屏幕外。小参数组（凯撒 25 等）命中则展开。
  const box = el("details", { class: "onekey-card onekey-brute" });
  const titleText = t("ui.home.bruteGroup", op ? opNameBi(op) : g.base, g.items.length);
  box.append(el("summary", { class: "ok-name" }, titleText));
  for (const c of g.items) box.append(renderCandidateRow(c, { search, copied: () => toast(t("ui.toast.copiedResult")) }));
  return markTocCard(box, {
    title: titleText,
    color: "var(--warning)",
    badge: String(g.items.length),
    group: "爆破参数",
  });
}

// 原始输入卡——置顶展示用户原文，明确标注「原始输入」。不做 crib 绿色高亮
// 即便原文含 flag 字样也不标 crib-hit，避免用户把原文自带的 flag 误当成解码结果。
function appendRawCard(outWrap, raw) {
  const isLong = raw.length > 500;
  const valEl = el("div", { class: "ok-val" }, isLong ? raw.slice(0, 500) + " …" : raw);
  const card = el("div",
    { class: "onekey-card onekey-raw" },
    el("div", { class: "ok-name" },
      el("span", { class: "ok-verdict" }, "原文"),
      el("span", {}, t("ui.home.rawCard"))),
    valEl,
  );
  if (isLong) {
    const expandBtn = el("span", { class: "ok-expand" }, t("ui.common.expand", raw.length));
    let expanded = false;
    expandBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      expanded = !expanded;
      if (expanded) { valEl.textContent = raw; expandBtn.textContent = t("ui.common.collapse"); }
      else { valEl.textContent = raw.slice(0, 500) + " …"; expandBtn.textContent = t("ui.common.expand", raw.length); }
    });
    card.append(expandBtn);
  }
  const tools = el("div", { class: "ok-card-tools" }, copyBtn(() => raw));
  card.append(tools);
 // 编辑框智能——原文卡检测不可见/零宽字符（CTF 零宽隐写常见考点）。
 // 仅在真检测到时才挂显形切换组件，避免干扰正常输入。
  try {
    const rep = invisibleReport(raw);
    if (rep.count > 0) {
      const invHost = el("div", { class: "onekey-raw-inv", onclick: (ev) => ev.stopPropagation() });
      card.append(invHost);
      invisibleToggle(invHost, raw);
    }
  } catch { /* 检测失败不影响原文卡 */ }
  const marked = markTocCard(card, { title: t("ui.home.rawCard"), color: "var(--on-surface-var)", badge: "原文" });
  outWrap.append(marked);
}

// 穷举追加区——首页「一把梭」结果后追加全解（所有解码器全跑全列）。
// 复用 core/exhaustiveDecode.js。默认只列有变化项（onlyChanged），按分类分组、flag 三档高亮。
// 整块折叠进 <details>，默认展开；异步结果回来校验 token（与 runOneKey 同令牌）弃过期。
async function appendExhaustSection(outWrap, q, crib, token) {
 // 穷举全解跑前先挂进度条（分批执行 + onProgress 驱动）。大输入时穷举 op 多
 // 耗时长，进度条给「在跑、跑到哪」的反馈。
 // 进度条不直接 append 到 outWrap 末尾（会被上方原始卡+magic候选卡挤到整个输出流最底）
 // 改为先建穷举区容器 box、把进度条放在区头部（summary 之后），使进度条出现在穷举结果区顶部。
 // 结果落在同一 box 内；异常/过期/空结果则移除 box。
  // 穷举区默认折叠；跑完后仅在有 flag/crib 命中时自动展开。
  const box = el("details", { class: "onekey-exhaust" });
  const summary = el("summary", { class: "onekey-exhaust-head" }, t("ui.home.exhaustTitle"));
  box.append(summary);
  const prog = el("div", { class: "onekey-progress" },
    el("div", { class: "onekey-progress-label" }, msym("bolt"), el("span", { class: "onekey-progress-text" }, t("ui.home.exhaustRunning", 0))),
    el("div", { class: "onekey-progress-bar" }, el("div", { class: "onekey-progress-fill" })),
  );
  const fill = prog.querySelector(".onekey-progress-fill");
  const ptext = prog.querySelector(".onekey-progress-text");
  box.append(prog);                            // 进度条落在穷举区头部（summary 之后）
  outWrap.append(box);                          // 穷举区整体追加到输出流（magic 候选之后）

  const onProgress = (done, total) => {
    if (token !== runOneKey._token) return;    // 过期运行不再更新 UI
    const pct = total ? Math.round((done / total) * 100) : 0;
    if (fill) fill.style.width = pct + "%";
    if (ptext) ptext.textContent = t("ui.home.exhaustRunning", pct);
  };

  await ensureAll(); // 穷举跑全量 op 面（惰载态先补齐，stub 无 encode/decode）
  let r;
  const _exIds = activeCustomImplIds();
  try { r = await exhaustiveDecode(q, { targets: loadTargetConfig().targets, crib: crib || undefined, onlyChanged: true, onProgress, ...(_exIds.length ? { excludeOps: _exIds } : {}) }); }
  catch { box.remove(); return; }
  prog.remove();                               // 跑完移除进度条，让位结果区
  if (token !== runOneKey._token) { box.remove(); return; }  // 输入已变，弃过期穷举区
  if (r.tooLong) {
    box.append(el("div", { class: "onekey-hint" }, t("ui.exhaust.tooLong", r.maxInput)));
    return;
  }
  if (!r.total) { box.remove(); return; }       // 无变化项，撤掉空区
  // 穷举/爆破参数区一律默认折叠（用户 2026-10-26 口径）。
  box.open = false;

  summary.append(el("span", { class: "onekey-exhaust-stat" }, t("ui.exhaust.stat", r.total, r.hits)));
  for (const g of r.groups) {
    const catBox = el("details", { class: "exhaust-cat", open: "" });
    catBox.append(el("summary", { class: "exhaust-cat-head" },
      el("span", { class: "exhaust-cat-name" }, catNameById(g.cat)),
      el("span", { class: "exhaust-cat-count" }, String(g.items.length)),
    ));
    for (const a of g.algos || []) {
      const group = el("details", { class: "exhaust-algo" });
      group.append(el("summary", { class: "exhaust-algo-head" },
        el("span", { class: "exhaust-algo-name" }, opNameBi(getOp(a.baseOpId) || { id:a.baseOpId, name:a.baseOpId })),
        el("span", { class: "exhaust-algo-meta" }, t("ui.exhaust.branchCount", a.items.length)),
      ));
      for (const it of a.items) group.append(renderCandidateRow(it));
      catBox.append(group);
    }
    box.append(catBox);
  }
}

// 判定字节流是文本还是二进制。
// 旧法「高位字节占比 < 30%」会把中文 UTF-8 文本误判成二进制（中文每字 3 字节全高位）。
// 新法：① 已知二进制 magic（图像/压缩/可执行等）直接判二进制；② 含 NUL 判二进制；
// ③ 用 fatal TextDecoder 试解 UTF-8，能无损解码即文本（涵盖全部中文/日文/emoji）。
function isTextFile(bytes, name = "") {
  if (!bytes || bytes.length === 0) return true;
  const n = Math.min(bytes.length, 8192);
 // ① 已知二进制文件头（magic）——图像/音频/压缩/PDF/可执行，拖入应走文件分析而非塞进框。
  const b = bytes;
  const magic4 = (a, c, d, e) => b[0] === a && b[1] === c && b[2] === d && b[3] === e;
  if (
    magic4(0x89, 0x50, 0x4e, 0x47) ||          // PNG
    (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || // JPG
    magic4(0x47, 0x49, 0x46, 0x38) ||          // GIF8
    (b[0] === 0x42 && b[1] === 0x4d) ||        // BMP
    magic4(0x52, 0x49, 0x46, 0x46) ||          // RIFF (wav/webp/avi)
    magic4(0x50, 0x4b, 0x03, 0x04) || magic4(0x50, 0x4b, 0x05, 0x06) || // ZIP/docx/…
    magic4(0x52, 0x61, 0x72, 0x21) ||          // RAR
    magic4(0x7f, 0x45, 0x4c, 0x46) ||          // ELF
    (b[0] === 0x4d && b[1] === 0x5a) ||        // PE (MZ)
    (b[0] === 0x1f && b[1] === 0x8b) ||        // GZIP
    magic4(0x25, 0x50, 0x44, 0x46) ||          // PDF
    magic4(0x37, 0x7a, 0xbc, 0xaf) ||          // 7z
    magic4(0x49, 0x44, 0x33, 0x00) || (b[0] === 0xff && b[1] === 0xfb) // MP3
  ) return false;
 // ② NUL 字节 → 二进制。
  for (let i = 0; i < n; i++) if (bytes[i] === 0) return false;
 // ③ UTF-8 无损解码检验（fatal 模式，非法字节抛错 → 二进制）。
  try {
    // Validate the complete stream: an arbitrary byte prefix can split a UTF-8 character.
    _decodeUtf8Fatal(bytes);
    return true;
  } catch {
 // 非 UTF-8：可能是 latin1/GBK 等单字节文本。回退到「可打印占比」判定。
    let printable = 0;
    for (let i = 0; i < n; i++) {
      const c = bytes[i];
      if (c === 9 || c === 10 || c === 13 || (c >= 32 && c < 127)) printable++;
    }
    return printable / n > 0.85;
  }
}

// ---- 智能分析三链懒载（fileAnalysis/imageAnalysis/audioAnalysis，含 QR·pcap·inflate·音频子树，退出首屏闭包）----
// 触发：首次拖入文件分析时（handleFile 内 await）+ 启动后空闲预热；失败允许下次重试。
let _analysisChains = null;
let _analysisChainsLoading = null;
function ensureAnalysisChains() {
  if (_analysisChains) return Promise.resolve(_analysisChains);
  if (!_analysisChainsLoading) {
    _analysisChainsLoading = Promise.all([
      import("./core/fileAnalysis.js"),
      import("./core/imageAnalysis.js"),
      import("./core/audioAnalysis.js"),
    ]).then(([fa, ia, aa]) => {
      _analysisChains = {
        analyzeFile: fa.analyzeFile,
        analyzeImageAsync: ia.analyzeImageAsync,
        analyzeAudio: aa.analyzeAudio,
        finalizeSections: fa.finalizeSections,
      };
      return _analysisChains;
    }).catch((e) => { _analysisChainsLoading = null; throw e; });
  }
  return _analysisChainsLoading;
}

// ---- 文件分析报告渲染 ----
let _fileRunSeq = 0;
let _activeFileCtrl = null;
async function waitForFileControl(control) {
  if (!control) return true;
  while (control.paused && !control.cancelled) {
    await new Promise((r) => setTimeout(r, 80));
  }
  return !control.cancelled;
}

async function handleFile(file, outWrap, fileStrength, control = null, token = 0, opts = {}) {
  try { await ensureAll(); } catch { /* 加载尽力而为，缺 op 由各分析器自行降级 */ } // 文件分析走全量 op 面（惰载）
  const isolated = !!opts.isolated; // 内嵌 data:image 伪文件：不能抢占/改写主文件分析的全局令牌
  const fileCfg = fileStrength && fileStrength.level
    ? fileStrength
    : (loadLastConfig("file") || { level: "normal", customIds: [] });
  const audioPreviewMinutes = normalizeAudioPreviewMinutes(
    opts.audioPreviewMinutes != null ? opts.audioPreviewMinutes : readFileAudioPreviewMinutes()
  );
  const fileResolved = resolveDecodeConfig({ ...fileCfg, scope: "file" });
  const ctrl = control || { paused: false, cancelled: false };
  const myToken = isolated ? 0 : (token || ++_fileRunSeq);
  const stale = () => !isolated && myToken !== _fileRunSeq;
  const runBar = createRunBar(outWrap, {
    title: "文件 / 图像分析",
    onPause: () => { ctrl.paused = true; },
    onResume: () => { ctrl.paused = false; },
    onStop: () => { ctrl.cancelled = true; },
    doneText: (n) => `完成 · ${n} 段分析`,
    stoppedText: "已终止 · 显示已得结果",
  });
  outWrap.innerHTML = "";
  outWrap.append(runBar.element, el("div", { class: "file-report-loading" }, t("ui.file.loading", file.name)));
  let chains = null, bytes = null, report = null, lsbText = "";
  // 每次只落一张卡并让浏览器画一帧：结构/图像/隐写无论哪条链先出结果，都逐张出现。
  let sectionQueue = Promise.resolve();
  const queueSection = (s, source) => {
    if (!s) return;
    sectionQueue = sectionQueue.then(async () => {
      if (stale() || ctrl.cancelled) return;
      try { chains.finalizeSections([s], { source }); } catch { /* ignore */ }
      appendFileReportSection(outWrap, report, s, runBar);
      await new Promise((r) => setTimeout(r, 16));
    });
  };
  const flushSections = () => sectionQueue;
  const progress = (label, percent) => runBar.setProgress({ phase: "file", label, percent });
  const waitOrThrow = async () => {
    if (!(await waitForFileControl(ctrl))) {
      const err = new Error("cancelled"); err.cancelled = true; throw err;
    }
    if (stale()) {
      const err = new Error("superseded"); err.superseded = true; throw err;
    }
  };
  try {
    progress("读取文件", 4);
    await waitOrThrow();
    chains = await ensureAnalysisChains(); // 三链懒载（首次拖入触发；失败进 catch 显示错误）
    if (opts.bytes) bytes = opts.bytes;
    else {
      const buf = await file.arrayBuffer();
      bytes = new Uint8Array(buf);
    }
    await waitOrThrow();
    progress("结构分析", 12);
    // 结构分析一开始就让出报告头；analyzeFile 每识别一段就回调，立即插一张卡。
    report = { name: file.name, size: bytes.length, sections: [], __bytes: bytes };
    ensureFileReportShell(outWrap, report, runBar);
    const analyzed = await chains.analyzeFile(bytes, file.name, {
      control: ctrl,
      onSection: (s) => {
        if (stale() || ctrl.cancelled) return;
        if (!report.sections.includes(s)) report.sections.push(s);
        try { chains.finalizeSections([s], { source: "fileAnalysis" }); } catch { /* ignore */ }
        appendFileReportSection(outWrap, report, s, runBar);
      },
    });
    if (stale() || ctrl.cancelled) return { lsbText: "" };
    // 复制数组，切断 analyzeFile 的 push 回调；后续图像/隐写/ LSB 不能绕过 sectionQueue。
    Object.assign(report, analyzed, { __bytes: bytes, sections: analyzed.sections.slice() });
    for (const s of report.sections) {
      if (!outWrap.__fileSectionCards || !outWrap.__fileSectionCards.has(s)) {
        try { chains.finalizeSections([s], { source: "fileAnalysis" }); } catch { /* ignore */ }
        appendFileReportSection(outWrap, report, s, runBar);
      }
    }
    updateFileReportHeader(outWrap, report);
    progress("图像 / 音频 / 反编补充", 30);
 // 补充分析器（独立模块，按类型分派）：图片(PNG/BMP)像素级 / 音频(WAV)频谱级。
 // 各返回 { sections }，追加到主报告末尾（补充信息，排主报告 alert>warn>info 之后合理）。
    try {
      const ext = (report.ext || "").toLowerCase();
      const mime = report.detected || "";
      let extra = null;
      const emitImage = (s) => {
        if (stale() || ctrl.cancelled || report.sections.includes(s)) return;
        report.sections.push(s);
        queueSection(s, "imageAnalysis");
      };
      if (ext === "png" || ext === "bmp" || ext === "jpg" || ext === "jpeg" || ext === "gif" || /png|bmp|jpe?g|gif/i.test(mime)) {
        extra = await chains.analyzeImageAsync(bytes, file.name, report.detected, { control: ctrl, onSection: emitImage });
        await flushSections();
      } else if (ext === "wav" || /wav|audio/i.test(mime)) {
        const scopeText = audioPreviewMinutes > 0
          ? "仅分析前 " + fmtAudioPreviewMinutes(audioPreviewMinutes) + " 分钟（WAV PCM 生效；非 WAV 仅格式识别）"
          : "全量分析（0 = 全量；仅 WAV PCM 支持预览截断）";
        progress(scopeText, 30);
        extra = chains.analyzeAudio(bytes, file.name, report.detected, { previewMinutes: audioPreviewMinutes });
        if (extra && Array.isArray(extra.sections)) {
          extra.sections.unshift({
            id: "audio-preview-scope",
            title: "音频分析范围",
            level: "info",
            icon: "graphic_eq",
            badge: "音频",
            priority: 55,
            body: scopeText,
          });
        }
      } else if (ext === "7z" || bytes.length >= 6 && bytes[0] === 0x37 && bytes[1] === 0x7a && bytes[2] === 0xbc && bytes[3] === 0xaf && bytes[4] === 0x27 && bytes[5] === 0x1c) {
        extra = await analyze7zFile(bytes);
      } else if (ext === "pyc" || ext === "exe" || (bytes.length >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a)) {
 // pyc/exe 自动反编（本地桥，仅 Windows + 需起 bridge.py）。
 // 桥不可用 / 非 Windows / 非 PyInstaller exe → 如实展示提示，不阻断主报告。
 // body 放完整反编源码（formatResult 已含多 pyc 汇总 + 元信息头），无需额外 view action。
        const kind = (ext === "pyc") ? "pyc" : (ext === "exe" ? "exe" : "auto");
        const res = await decompileBytes(bytes, file.name, kind);
        const text = formatDecompileResult(res, file.name);
        extra = { sections: [{
          id: "decompile", title: "pyc/exe 反编（本地桥）",
          level: res && res.ok ? "info" : "warn",
          icon: "code",
          body: text,
        }] };
      }
      if (extra && Array.isArray(extra.sections) && extra.sections.length) {
        for (const s of extra.sections) {
          if (!report.sections.includes(s)) {
            report.sections.push(s);
            queueSection(s, s.source || "fileAnalysis");
          }
        }
        await flushSections();
        const merged = mergeImageFixSections(report.sections);
        if (merged !== report.sections) replaceFileReportSections(outWrap, report, merged, runBar);
      }
    } catch (e) {
      if (e && (e.cancelled || e.superseded)) throw e;
      // 补充分析失败不阻断主报告
    }
    await waitOrThrow();
    progress("隐写自动尝试", 55);
    // 算法级隐写自动尝试（OutGuess/steghide/WaterMarkH；F5/jsteg 仅手动）：
    // 与结构取证分开，走独立线程 + 超时；无 Worker 时同步降级。
    // 只对图片/音频跑，纯文本文件走 magic/特殊通道。
    try {
      const ext = (report.ext || file.name.split(".").pop() || "").toLowerCase();
      if (/^(png|bmp|jpe?g|wav|mp3)$/.test(ext) && bytes.length <= 32 * 1024 * 1024) {
        const { scanStegoFile } = await import("./core/stegoFileScan.js");
        const stegoSeen = new Set();
        const emitStego = (s) => {
          if (!s || stegoSeen.has(s) || stale() || ctrl.cancelled) return;
          stegoSeen.add(s);
          report.sections.push(s);
          queueSection(s, "stegoFileScan");
        };
        const stegoSections = await scanStegoFile(bytes, file.name, {
          ext,
          key: state.homeKey || "",
          level: fileResolved.level,
          allowOps: fileResolved.allowOps,
          control: ctrl,
          onSection: emitStego,
        });
        for (const s of stegoSections) emitStego(s);
        await flushSections();
      }
    } catch (e) {
      if (e && (e.cancelled || e.superseded)) throw e;
      // 自动隐写通道失败不阻断主报告
    }
    await waitOrThrow();
    progress("LSB 自动扫描", 80);
 // 图片 LSB 自动扫描：文本载荷（base64/flag/token）回填输入框并继续智能解码。
 // CTF 图片题最常见入口；此前只能在文件报告里手动找，一键解码输入框也点不了上传。
    try {
      const ext = (report.ext || "").toLowerCase();
      const mime = report.detected || "";
      if (ext === "png" || ext === "bmp" || /png|bmp/i.test(mime)) {
        const { zstegScan } = await import("./core/zstegScan.js");
        const z = zstegScan(bytes, { maxBit: 2 });
        const plausible = (t) => t && t.length >= 4 && !t.includes("\uFFFD")
          && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(t);
        const looksPayload = (t) => /^[A-Za-z0-9+/]{8,}={0,2}$/.test(t)
          || /[A-Za-z0-9_]{2,}\{[^{}\n]{1,}\}/.test(t)
          || /^[A-Za-z0-9_]{10,}$/.test(t);
        const best = z.candidates.find((c) => c.score >= 1.2 && plausible(c.text) && looksPayload(c.text));
        if (best) lsbText = best.text;
        const lines = [`LSB 全组合（bit0–2）已试 ${z.tried} 组；${z.width}×${z.height} · ${z.channels} 通道`];
        for (const c of z.candidates.slice(0, 3)) {
          lines.push(`#${c.score.toFixed(2)} [${c.note}] ${c.text.slice(0, 160) || "(空)"}`);
        }
        if (lsbText) lines.push("", `已自动送入智能解码：${lsbText.slice(0, 160)}`);
        const lsbSec = {
          id: "lsb-scan", title: "LSB 低位隐写（自动扫描）",
          level: lsbText ? "warn" : "info", icon: "visibility",
          body: lines.join("\n"),
        };
        report.sections.push(lsbSec);
        queueSection(lsbSec, "fileAnalysis");
        await flushSections();
      }
    } catch (e) {
      if (e && (e.cancelled || e.superseded)) throw e;
      // LSB 失败不阻断主报告
    }
    await waitOrThrow();
    await flushSections();
    progress("整理报告", 94);
    // 图片/音频/反编补充段并入后再统一排序一次（考点置顶、熵/颜色/Binwalk 置底）。
    if (typeof chains.finalizeSections === "function") {
      try { report.sections = chains.finalizeSections(report.sections); } catch { /* 排序失败保留原顺序 */ }
    }
    report.__bytes = bytes;
    if (stale()) return { lsbText: "" };
    finishFileReport(outWrap, report, runBar);
    return { lsbText };
  } catch (e) {
    if (e && e.superseded) return { lsbText: "" };
    if (e && e.cancelled) {
      // 用户在输入框改文本会清空 fileReport；此时不能把已清掉的报告重新插回去。
      const shellAlive = !!(outWrap.__fileSectionsHost && outWrap.__fileSectionsHost.isConnected);
      if (report && !stale() && shellAlive) {
        report.__bytes = bytes;
        try { report.sections.push({ id: "analysis-stopped", title: "分析已终止", level: "info", icon: "stop", body: "用户终止，以下为已得结果。" }); } catch { /* ignore */ }
        if (chains && typeof chains.finalizeSections === "function") {
          try { report.sections = chains.finalizeSections(report.sections); } catch { /* ignore */ }
        }
        finishFileReport(outWrap, report, runBar);
      } else if (!stale() && outWrap.childElementCount > 0) {
        outWrap.innerHTML = "";
        outWrap.append(el("div", { class: "file-report-error" }, "分析已终止，未产出结果。"));
      }
      return { lsbText: "" };
    }
    outWrap.innerHTML = "";
    outWrap.append(el("div", { class: "file-report-error" }, t("ui.file.fail", e && e.message ? e.message : String(e))));
  }
}

function mergeImageFixSections(sections) {
  const pngIdx = sections.findIndex((s) => s.id === "png-ihdr");
  const fixIdx = sections.findIndex((s) => s.id === "img-sizerecover" && /PNG/i.test(s.title || ""));
  if (pngIdx < 0 || fixIdx < 0) return sections;
  const fix = sections[fixIdx];
  const merged = {
    ...fix,
    id: "img-sizerecover",
    title: "PNG 宽高校验与修复",
    level: "alert",
    body: fix.body,
  };
  const out = sections.filter((_, i) => i !== pngIdx && i !== fixIdx);
  out.splice(Math.min(pngIdx, fixIdx), 0, merged);
  return out;
}

function fileReportHeader(r) {
  const sizeStr = r.size > 1024 ? (r.size / 1024).toFixed(1) + " KB" : r.size + " B";
  return el("div", { class: "file-report-header" },
    msym("attach_file", "file-report-glyph"),
    el("div", { class: "file-report-headmain" },
      el("div", { class: "file-name" }, r.name || t("ui.file.unnamed")),
      el("div", { class: "file-report-meta" },
        r.detected ? el("span", { class: "file-type" }, r.detected) : null,
        el("span", { class: "file-size" }, sizeStr),
        r.ext ? el("span", { class: "file-ext" }, "." + r.ext) : null,
      ),
    ),
  );
}

function ensureFileReportShell(outWrap, r, runBar) {
  const old = outWrap.__fileSectionsHost;
  if (old && old.isConnected) return old;
  outWrap.innerHTML = "";
  if (runBar && runBar.element) outWrap.append(runBar.element);
  outWrap.append(fileReportHeader(r));
  const host = el("div", { class: "file-report-sections" });
  outWrap.append(host);
  outWrap.__fileSectionsHost = host;
  outWrap.__fileSectionCards = new Map();
  return host;
}

function updateFileReportHeader(outWrap, r) {
  const old = outWrap.querySelector(".file-report-header");
  if (old) old.replaceWith(fileReportHeader(r));
}

function scheduleFileReportToc(outWrap) {
  if (outWrap.__fileTocTimer) return;
  // 流式插卡会连续触发；120ms 合并一次目录重建，避免每张卡都 O(n) 重建。
  outWrap.__fileTocTimer = setTimeout(() => {
    outWrap.__fileTocTimer = 0;
    if (outWrap.isConnected) refreshResultToc(outWrap);
  }, 120);
}

function clearFileReportView(outWrap) {
  if (!outWrap) return;
  if (outWrap.__fileTocTimer) {
    clearTimeout(outWrap.__fileTocTimer);
    outWrap.__fileTocTimer = 0;
  }
  outWrap.__fileSectionsHost = null;
  outWrap.__fileSectionCards = null;
  outWrap.innerHTML = "";
}

function appendFileReportSection(outWrap, r, s, runBar) {
  if (!s) return;
  ensureFileReportShell(outWrap, r, runBar);
  renderFileReport(outWrap, r, { section: s, runBar });
  scheduleFileReportToc(outWrap);
}

function finishFileReport(outWrap, r, runBar) {
  ensureFileReportShell(outWrap, r, runBar);
  const host = outWrap.__fileSectionsHost;
  const cards = outWrap.__fileSectionCards || (outWrap.__fileSectionCards = new Map());
  for (const s of r.sections) {
    if (!cards.has(s)) renderFileReport(outWrap, r, { section: s, runBar });
  }
  // 按最终 priority 顺序移动已有节点，不重建卡片、不丢滚动位置。
  for (const s of r.sections) {
    const card = cards.get(s);
    if (card) host.append(card);
  }
  if (runBar) runBar.setDone(r.sections.length);
  if (outWrap.__fileTocTimer) {
    clearTimeout(outWrap.__fileTocTimer);
    outWrap.__fileTocTimer = 0;
  }
  refreshResultToc(outWrap);
}

function pruneFileReportSections(outWrap, r) {
  const cards = outWrap.__fileSectionCards;
  if (!cards) return;
  const keep = new Set(r.sections);
  for (const [s, card] of [...cards]) {
    if (!keep.has(s)) {
      try { card.remove(); } catch { /* ignore */ }
      cards.delete(s);
    }
  }
}

function replaceFileReportSections(outWrap, r, next, runBar) {
  r.sections = Array.isArray(next) ? next : [];
  pruneFileReportSections(outWrap, r);
  for (const s of r.sections) {
    if (!outWrap.__fileSectionCards || !outWrap.__fileSectionCards.has(s)) {
      appendFileReportSection(outWrap, r, s, runBar);
    }
  }
  refreshResultToc(outWrap);
}

function renderFileReport(outWrap, r, opts = {}) {
  const host = ensureFileReportShell(outWrap, r, opts.runBar);
  const cards = outWrap.__fileSectionCards || (outWrap.__fileSectionCards = new Map());
  // sections 已由 fileAnalysis.finalizeSections 按考点优先级排好：
  // 二维码/flag/隐藏文件/流量结论在前，熵/颜色/Binwalk/CRC/LSB 在后。
  const list = opts.section ? [opts.section] : r.sections;
  for (const s of list) {
    if (!s || cards.has(s)) continue;
    const acts = Array.isArray(s.actions) ? s.actions : [];
    const viewAct = acts.find((a) => a && a.type === "view");
    const previewActs = acts.filter((a) => a && a.type === "preview" && a.bytes);
    const downloadActs = acts.filter((a) => a && a.type === "download" && a.bytes);
    const copyActs = acts.filter((a) => a && a.type === "copy");
    const lsbAct = acts.find((a) => a && a.type === "open-lsb-deep");
    const collapsible = s.collapsed === true || s.defaultOpen === false;
    const open = s.defaultOpen !== false && s.collapsed !== true;

    const titleRow = el("div", { class: "file-section-title" },
      s.icon ? msym(s.icon, "file-section-glyph") : null,
      el("span", { class: "file-section-name" }, s.title),
      s.badge ? el("span", { class: "file-section-badge" }, s.badge) : null,
      s.source ? el("span", { class: "file-section-source" }, s.source) : null,
    );
    const bodyEl = el("div", { class: "file-section-body" }, s.body || "");
    const children = [];
    if (collapsible) {
      const sum = el("summary", { class: "file-section-summary" }, titleRow);
      children.push(sum, bodyEl);
    } else {
      children.push(titleRow, bodyEl);
    }

    const card = el(collapsible ? "details" : "div", {
      class: "file-section " + s.level + (viewAct ? " file-section-viewable" : "") + (collapsible ? " file-section-collapsible" : ""),
    }, ...children);
    if (collapsible) card.open = open;
    if (viewAct) {
      card.addEventListener("dblclick", () => openSectionView(s.title, viewAct));
    }

  // 二维码/条码结果保持只读；复制和送入智能解码均取原始识别文本。
    const isQr = /^img-qr/.test(String(s.id || "")) && !/flag/.test(String(s.id || ""));
    if (isQr) {
      let text = viewAct && typeof viewAct.text === "string" ? viewAct.text : null;
      if (text == null) {
        const m = /(?:^|\n)内容[:：]\s*([\s\S]*?)(?:\n（双击|\n?$)/.exec(String(s.body || ""));
        if (m) text = m[1].trim();
      }
      if (text) {
        const ta = el("textarea", {
          class: "file-qr-edit", rows: Math.min(10, Math.max(2, text.split("\n").length + 1)),
          readonly: true, "aria-readonly": "true", spellcheck: "false", "aria-label": t("ui.op.outTitle"),
        });
        ta.value = text;
        const bar = el("div", { class: "file-section-actions" });
        bar.append(el("button", {
          class: "file-section-act",
          onclick: (e) => { e.stopPropagation(); copyPlainText(text, t("ui.onekey.qrCopied")); },
        }, msym("content_copy", "file-act-glyph"), el("span", {}, t("ui.onekey.copyContent"))));
        bar.append(el("button", {
          class: "file-section-act",
          onclick: (e) => {
            e.stopPropagation();
            if (outWrap.__sendToHome) outWrap.__sendToHome(text);
            else copyPlainText(text, t("ui.onekey.copiedNoHome"));
          },
        }, msym("bolt", "file-act-glyph"), el("span", {}, t("ui.onekey.sendToMagic"))));
        card.append(ta, bar);
        appendQrResultActions(card, text);
      }
    }

 // 图片产物直接内联预览（≤24MB 走 Blob URL；更大只保留下载按钮）；点击优先走统一图像查看器。
    for (const a of previewActs) {
      const u8a = a.bytes instanceof Uint8Array ? a.bytes : new Uint8Array(a.bytes);
      const previewMime = resolveImageMime(a.mime || "image/png", u8a);
      if (!previewMime || u8a.length > IMAGE_PREVIEW_MAX_BYTES) continue;
      const url = URL.createObjectURL(new Blob([u8a], { type: previewMime }));
      const img = el("img", {
        class: "io-out-file-preview", src: url, alt: a.filename || a.label || "preview",
        style: "max-width:min(100%,420px);max-height:320px;border-radius:6px;cursor:zoom-in;background:#fff;border:1px solid var(--outline);margin-top:8px",
      });
      trackTransientPreviewUrl(url, img);
      img.addEventListener("click", (e) => {
        e.stopPropagation();
        openImagePreview(url, a.filename || a.label || "", u8a, previewMime);
      });
      card.append(img);
    }

    const actionBar = el("div", { class: "file-section-actions" });
    if (viewAct) {
      actionBar.append(el("button", {
        class: "file-section-act",
        onclick: (e) => { e.stopPropagation(); openSectionView(s.title, viewAct); },
      }, msym("open_in_full", "file-act-glyph"), el("span", {}, t("ui.onekey.viewFull"))));
    }
    const qrSection = /^img-qr/.test(String(s.id || ""));
    for (const a of copyActs) {
      // 二维码/条码段只复制解出的内容；失败诊断正文绝不喂给复制按钮。
      const copyTextValue = a.text != null ? a.text : (qrSection ? "" : s.body);
      if (qrSection && !String(copyTextValue).trim()) continue;
      actionBar.append(el("button", {
        class: "file-section-act",
        onclick: (e) => { e.stopPropagation(); copyPlainText(copyTextValue, a.label || t("ui.toast.copied")); },
      }, msym("content_copy", "file-act-glyph"), el("span", {}, a.label || t("ui.op.copy"))));
    }
    for (const a of downloadActs) {
      actionBar.append(el("button", {
        class: "file-section-act",
        onclick: (e) => { e.stopPropagation(); downloadBytes(a.bytes, a.filename, a.mime); },
      }, msym("download", "file-act-glyph"), el("span", {}, a.label || t("ui.batch.download"))));
    }
    if (lsbAct) {
      actionBar.append(el("button", {
        class: "file-section-act",
        onclick: async (e) => {
          e.stopPropagation();
          try {
            const mod = await import("./ui/stegSolvePage.js");
            mod.setPendingStegSolve(r.__bytes, (r.name || "image") + ".png");
            selectOp("stegSolve");
          } catch (err) { toast(t("ui.onekey.stegOpenFail", (err && err.message) || err)); }
        },
      }, msym("grid_view", "file-act-glyph"), el("span", {}, t("ui.onekey.openStegSolve"))));
    }
    if (actionBar.children.length) card.append(actionBar);
    const src = String(s.source || "") + " " + String(s.id || "");
    const tocGroup = s.tocGroup || (
      /image|qr|lsb|pixel|png|gif|jpeg|jpg|bmp|webp/i.test(src) ? "图像分析"
        : /stego/i.test(src) ? "隐写尝试"
          : "结构分析"
    );
    const tocColor = s.level === "alert" ? "var(--error)" : s.level === "warn" ? "var(--warning)" : "var(--primary)";
    const marked = markTocCard(card, {
      title: s.tocTitle || s.title || s.id || "分析",
      color: tocColor,
      badge: s.badge || "",
      group: tocGroup,
    });
    host.append(marked);
    cards.set(s, marked);
  }
  if (!opts.section) refreshResultToc(outWrap);
}

// 预览图点击：优先统一图像查看器（存在时），否则灯箱。
async function openImagePreview(url, alt, bytes, mime) {
  try {
    const mod = await import("./ui/imageOpsViewer.js");
    if (mod && typeof mod.openImageOpsViewer === "function") {
      mod.openImageOpsViewer(bytes || url, { title: alt || "图片查看" });
      return;
    }
  } catch { /* R7 未接线 → 回退灯箱 */ }
  openImageLightbox(url, alt, { bytes, mime });
}

// section view 动作：只读查看窗（文本 pre / 图片 img），复用 expandableInput 注入的 .exp-* modal 样式。
function openSectionView(title, act) {
  ensureExpStyles(); // 文件报告页可能从未实例化过可展开输入框，样式表未注入 → 弹窗裸奔白底。此处兜底注入。
  const previousFocus = document.activeElement;
  const overlay = el("div", { class: "exp-overlay" });
  const dialog = el("div", { class: "exp-dialog", role: "dialog", "aria-modal": "true", "aria-label": title || t("ui.file.viewTitle") });
  const head = el("div", { class: "exp-head" },
    el("div", { class: "exp-title" }, title || t("ui.file.viewTitle")),
    el("button", { type: "button", class: "exp-close", title: t("ui.expand.cancel"), onclick: close }, msym("close")),
  );
  let bodyEl;
  let objectUrl = null;
  if (act.mime && /^image\//.test(act.mime) && act.bytes) {
    const u8a = act.bytes instanceof Uint8Array ? act.bytes : new Uint8Array(act.bytes);
    objectUrl = URL.createObjectURL(new Blob([u8a], { type: act.mime }));
    bodyEl = el("div", { class: "exp-view exp-view-img" }, el("img", { src: objectUrl, alt: title || "" }));
    trackTransientPreviewUrl(objectUrl, bodyEl);
  } else {
    const text = act.text != null ? act.text
      : (act.bytes ? new TextDecoder("utf-8").decode(act.bytes instanceof Uint8Array ? act.bytes : new Uint8Array(act.bytes)) : "");
    bodyEl = el("pre", { class: "exp-view exp-view-text" }, text);
  }
  dialog.append(head, bodyEl);
  overlay.append(dialog);
  document.body.append(overlay);
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    closeModalSurface(overlay, () => {
      overlay.remove();
      if (objectUrl) {
        try { URL.revokeObjectURL(objectUrl); } catch { /* 已释放忽略 */ }
        _transientPreviewUrls.delete(objectUrl);
        objectUrl = null;
      }
    });
  }
  let lifecycle = attachModalLifecycle(overlay, { dialog, onClose: close, restoreFocusTo: previousFocus });
}

// dataURL → 字节 / MIME（出图类 op 下载复用）。容忍 URL-safe 字母表与换行/空白。
function dataUrlToBytes(url) {
  const comma = url.indexOf(",");
  let b64 = comma >= 0 ? url.slice(comma + 1) : url;
  b64 = b64.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  b64 += "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const OUT_MIME_EXT = Object.freeze({
  "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp",
  "image/bmp": "bmp", "image/x-icon": "ico", "image/svg+xml": "svg",
  "application/zip": "zip", "application/pdf": "pdf", "application/gzip": "gz",
  "application/x-7z-compressed": "7z", "application/vnd.rar": "rar",
  "application/octet-stream": "bin",
});
function outMediaExt(mime) {
  return OUT_MIME_EXT[String(mime || "").toLowerCase()] || "bin";
}
function outMediaName(index, mime) {
  return `${state.opId || "output"}_${index}.${outMediaExt(mime)}`;
}
// base64（含 URL-safe / 无 padding）→ 字节；仅供输出渲染层恢复下载内容。
function base64TextToBytes(text) {
  let s = String(text == null ? "" : text).replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (s.length % 4 === 1) throw new Error("bad base64 length");
  s += "=".repeat((4 - (s.length % 4)) % 4);
  return dataUrlToBytes("data:application/octet-stream;base64," + s);
}
function sniffOutputMime(bytes) {
  const b = bytes;
  const has = (...seq) => seq.every((v, i) => b[i] === v);
  if (has(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (has(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (has(0x47, 0x49, 0x46, 0x38)) return "image/gif";
  if (has(0x42, 0x4d)) return "image/bmp";
  if (has(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (has(0x50, 0x4b, 0x03, 0x04) || has(0x50, 0x4b, 0x05, 0x06)) return "application/zip";
  if (has(0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  if (has(0x1f, 0x8b)) return "application/gzip";
  if (has(0x37, 0x7a, 0xbc, 0xaf)) return "application/x-7z-compressed";
  if (has(0x52, 0x61, 0x72, 0x21)) return "application/vnd.rar";
  return "application/octet-stream";
}
function outMaskHint(name, size) {
  const en = /^en/i.test(getLocale());
  const label = name ? ` ${name}` : "";
  return en
    ? `[Generated file${label} (${fmtByteSize(size)}) — download below; images preview inline]`
    : `[已生成文件${label}（${fmtByteSize(size)}），下方可下载；图片会自动预览]`;
}

// 输出文本框中的超大 base64：默认不铺满界面，换成「已生成文件」提示。
// data URL 的下载按钮由 renderOutMedia 提供；裸 base64 在这里解成文件，交给 renderOutFiles。
const DATA_URL_BASE64_RE_GLOBAL = /data:([\w.+-]+\/[\w.+-]+)(?:;[^,\r\n]*)?;base64,[A-Za-z0-9+/_-]+={0,2}/gi;
const OUT_RAW_B64_MIN_CHARS = Math.ceil(PRODUCT_INLINE_MAX_BYTES / 3) * 4;
const OUT_RAW_B64_RE = new RegExp(`[A-Za-z0-9+/_-]{${OUT_RAW_B64_MIN_CHARS},}={0,2}`, "g");
function maskOversizedOutputText(text) {
  const src = String(text == null ? "" : text);
  if (src.length < OUT_RAW_B64_MIN_CHARS) return { text: src, masked: false, files: [] };
  let seq = 0;
  const files = [];
  let out = src.replace(DATA_URL_BASE64_RE_GLOBAL, (url, mime) => {
    const size = dataUrlDecodedSize(url);
    if (size == null || size <= PRODUCT_INLINE_MAX_BYTES) return url;
    let bytes;
    try { bytes = dataUrlToBytes(url); } catch { return url; }
    const name = outMediaName(++seq, mime);
    files.push({ name, mime, bytes });
    return outMaskHint(name, size);
  });
  out = out.replace(OUT_RAW_B64_RE, (run) => {
    // 纯十六进制串（hex 输出）不是 base64，绝不按 base64 解码/掩码。
    if (/^[0-9A-Fa-f]+$/.test(run)) return run;
    const size = base64DecodedSize(run);
    if (size <= PRODUCT_INLINE_MAX_BYTES) return run;
    let bytes;
    try { bytes = base64TextToBytes(run); } catch { return run; }
    const mime = sniffOutputMime(bytes);
    const name = outMediaName(++seq, mime);
    files.push({ name, mime, bytes });
    return outMaskHint(name, size);
  });
  return { text: out, masked: out !== src, files };
}

// ---- op 产物协议（产品负责人 2026-09-02 下单：全能密码学工具箱，该给文件的输出给下载按钮）----
// run/encode/decode 允许返回新形态对象：{ text: string, files: [{ name, mime, bytes|dataUrl }] }。
// 返回字符串的 op 全部走旧路径，647 op 零破坏。⚠ 一键解码（magic Worker）路径不认产物对象，
// 参与 magic 的 op 勿返回对象。bytes 支持 Uint8Array / number[]；dataUrl 自动解字节并推 MIME。
// 产物下载按钮列表：files 非空时追加到输出媒体区（renderOutMedia 清容器后调用，勿颠倒顺序）；
// files 为 null/空时只移除旧列表（早退/清空路径由 renderOutMedia 的 innerHTML 清空兜底）。
// 图片类产物（如流量可读结论的键鼠轨迹/节奏 PNG）同时渲染内联预览图，直接「画出来」而非只给下载。
let _filePreviewUrls = [];
// 非弹窗的内联预览图 objectURL：不再用固定 120s 定时回收（会误杀仍在展示的图），
// 改由工作区路由切换/清理时统一 revoke；弹窗/灯箱自己持有的 URL 在关闭回调里释放。
const _transientPreviewUrls = new Set();
const _previewUrlOwner = new Map(); // DOM 节点 → objectURL，节点被替换时自动释放
let _previewUrlObserver = null;
function ensurePreviewUrlObserver() {
  if (_previewUrlObserver || typeof MutationObserver !== "function" || !document.body) return;
  _previewUrlObserver = new MutationObserver(() => {
    for (const [node, u] of _previewUrlOwner) {
      if (!node.isConnected) {
        _previewUrlOwner.delete(node);
        _transientPreviewUrls.delete(u);
        try { URL.revokeObjectURL(u); } catch { /* 已释放忽略 */ }
      }
    }
    if (!_previewUrlOwner.size) {
      _previewUrlObserver.disconnect();
      _previewUrlObserver = null;
    }
  });
  _previewUrlObserver.observe(document.body, { childList: true, subtree: true });
}
function trackTransientPreviewUrl(url, owner) {
  if (!url) return url;
  _transientPreviewUrls.add(url);
  if (owner && owner.nodeType === 1) {
    _previewUrlOwner.set(owner, url);
    ensurePreviewUrlObserver();
  }
  return url;
}
function revokeTransientPreviewUrls() {
  for (const u of _transientPreviewUrls) { try { URL.revokeObjectURL(u); } catch { /* 已释放忽略 */ } }
  _transientPreviewUrls.clear();
  _previewUrlOwner.clear();
  if (_previewUrlObserver) { _previewUrlObserver.disconnect(); _previewUrlObserver = null; }
}
function revokeFilePreviewUrls() {
  for (const u of _filePreviewUrls) { try { URL.revokeObjectURL(u); } catch { /* 已释放忽略 */ } }
  _filePreviewUrls = [];
}
function renderOutFiles(container, files) {
  if (!container) return;
  const old = container.querySelector(".io-out-files");
  if (old) old.remove();
  revokeFilePreviewUrls();
  if (!Array.isArray(files) || !files.length) return;
  let entries;
  try { entries = productFileEntries({ files }); } catch { entries = []; }
  if (!entries.length) return;

  const box = el("div", { class: "io-out-files" });
  const previewed = new Set();
  const imageEntries = [];
  for (const ent of entries) {
    const mime = resolveImageMime(ent.mime, ent.bytes);
    if (mime) imageEntries.push({ ent, mime });
  }
  const imageTotal = imageEntries.length;
  // 预览位优先给可解码的图片；大图只占剩余空位，避免第一张超限图挤掉后面能预览的图。
  const previewEntries = imageEntries
    .filter(({ ent, mime }) => imagePreviewPlan(mime, ent.bytes.length) === "preview")
    .slice(0, IMAGE_PREVIEW_MAX_COUNT)
    .map(({ ent, mime }) => ({ ent, mime, tooLarge: false }));
  for (const { ent, mime } of imageEntries) {
    if (previewEntries.length >= IMAGE_PREVIEW_MAX_COUNT) break;
    if (imagePreviewPlan(mime, ent.bytes.length) !== "too-large") continue;
    previewEntries.push({ ent, mime, tooLarge: true });
  }

  // 图片产物直接内联预览：不点下载、不展开 details。最多前 8 张；
  // 超过 24MB 的单图只给提示与下载，避免解码把页面拖死。
  if (previewEntries.length) {
    const grid = el("div", { class: "io-out-previews" });
    for (const { ent, mime, tooLarge } of previewEntries) {
      if (tooLarge) {
        grid.append(el("figure", { class: "io-out-preview io-out-preview-blocked" },
          el("figcaption", { class: "io-out-preview-caption" },
            el("span", { class: "io-out-preview-name" }, ent.name),
            el("span", { class: "io-out-preview-sub" }, `${mime} · ${fmtByteSize(ent.bytes.length)} · ${t("ui.outFiles.tooLarge")}`))));
        continue;
      }
      previewed.add(ent);
      const url = URL.createObjectURL(new Blob([ent.bytes], { type: mime }));
      _filePreviewUrls.push(url);
      const sub = el("span", { class: "io-out-preview-sub" }, `${mime} · ${fmtByteSize(ent.bytes.length)}`);
      const img = el("img", {
        class: "io-out-preview-img", src: url, alt: ent.name, loading: "lazy",
      });
      img.addEventListener("load", () => {
        if (img.naturalWidth && img.naturalHeight) {
          sub.textContent = `${img.naturalWidth}×${img.naturalHeight} · ${mime} · ${fmtByteSize(ent.bytes.length)}`;
        }
      });
      const open = () => openImagePreview(url, ent.name, ent.bytes, mime);
      const figure = el("figure", { class: "io-out-preview" },
        el("button", {
          type: "button", class: "io-out-preview-open",
          title: t("ui.file.viewTitle"), "aria-label": `${t("ui.file.viewTitle")} ${ent.name}`,
          onclick: open, ...keyBtn(open),
        }, img),
        el("figcaption", { class: "io-out-preview-caption" },
          el("span", { class: "io-out-preview-name" }, ent.name), sub));
      img.addEventListener("error", () => figure.remove(), { once: true });
      grid.append(figure);
    }
    box.append(grid);
    if (imageTotal > IMAGE_PREVIEW_MAX_COUNT) {
      box.append(el("div", { class: "io-out-preview-more" },
        t("ui.outFiles.previewLimit", IMAGE_PREVIEW_MAX_COUNT, imageTotal)));
    }
  }

  const list = el("div", { class: "io-out-file-list" });
  for (const ent of entries) {
    const { bytes, mime, name } = ent;
    const row = el("div", { class: "io-out-file-row" },
      el("div", { class: "io-out-file-meta" }, name,
        el("span", { class: "io-out-file-type" }, `${mime || "application/octet-stream"} · ${fmtByteSize(bytes.length)}`)));
    const imageMime = resolveImageMime(mime, bytes);
    if (imageMime && !previewed.has(ent)) {
      row.append(el("button", {
        type: "button", class: "file-section-act",
        onclick: () => openImagePreview("", name, bytes, imageMime),
      }, msym("open_in_full", "file-act-glyph"), el("span", {}, t("ui.file.viewTitle"))));
    }
    row.append(el("button", {
      type: "button", class: "file-section-act",
      onclick: () => cloudWarnGate(() => downloadBytes(bytes, name, mime)),
    }, msym("download", "file-act-glyph"),
       el("span", {}, `${t("ui.outFiles.download")} ${name} (${fmtByteSize(bytes.length)})`)));
    list.append(row);
  }
  box.append(list);
  container.append(box);
}

// 输出区图片渲染：扫描 op 输出文本里的 data:*;base64,...（出图类 op 约定：
// qrGen 二维码 / gifFrames 逐帧 / mcMap / bin2img / imgFft / spectrogram 等）。
// 超过 128KB（解码后）一律不创建 `<img>`，只给文件名/大小/下载按钮；≤128KB 仍内联缩略图。
function renderOutMedia(container, text, opts = {}) {
  if (!container) return;
  // 输出区重渲染 = 旧产物关闭：先释放文件预览 URL（图片节点马上会被清空）。
  revokeFilePreviewUrls();
  container.innerHTML = "";
  clearSymbolOutputStrip(container, document.getElementById("ioOut"));
  if (!text) return;
  const plan = planDataUrlMedia(text);
  if (!plan.length) return;
  const grid = el("div", { class: "io-out-media-grid", style: "display:flex;flex-wrap:wrap;gap:12px;margin-top:8px" });
  const fileImageSizes = opts.imageSizes || null;
  let imagePreviews = 0;
  plan.forEach(({ url, mime, size, kind }, i) => {
    // 同一张图既出现在文本 dataURL 又作为文件产物返回时，只保留文件预览，避免双份。
    if (kind === "inline-image" && fileImageSizes && size != null && fileImageSizes.has(size)) return;
    const name = outMediaName(i + 1, mime);
    const sizeLabel = size == null ? "?" : fmtByteSize(size);
    const dl = el("button", {
      type: "button", class: "file-section-act",
      "aria-label": `${t("ui.outFiles.download")} ${name} (${sizeLabel})`,
      onclick: (e) => { e.stopPropagation(); cloudWarnGate(() => downloadBytes(dataUrlToBytes(url), name, mime)); },
    }, msym("download", "file-act-glyph"),
       el("span", {}, kind === "inline-image" ? t("ui.op.export") : t("ui.outFiles.download")));
    if (kind === "inline-image" && imagePreviews < IMAGE_PREVIEW_MAX_COUNT) {
      imagePreviews++;
      const img = el("img", Object.assign({
        class: "io-out-media-img", src: url, alt: name, loading: "lazy",
        "aria-label": t("ui.file.viewTitle"),
        style: "max-width:220px;max-height:220px;cursor:zoom-in;border-radius:6px;image-rendering:pixelated;background:#fff",
      }, keyBtn(() => openImagePreview(url, name, null, mime))));
      img.addEventListener("click", () => openImagePreview(url, name, null, mime));
      grid.append(el("figure", { class: "io-out-media-cell", style: "display:flex;flex-direction:column;gap:4px;align-items:center;margin:0" }, img, dl));
      return;
    }
    const meta = el("div", {
      class: "io-out-media-file",
      style: "max-width:220px;padding:8px 10px;border:1px solid var(--outline);border-radius:6px;background:var(--surface-2)",
    },
      el("div", { style: "font-weight:600;word-break:break-all" }, name),
      el("div", { style: "font-size:.85em;opacity:.8" }, `${mime} · ${sizeLabel}`));
    grid.append(el("figure", { class: "io-out-media-cell", style: "display:flex;flex-direction:column;gap:4px;align-items:center;margin:0" }, meta, dl));
  });
  if (grid.children.length) container.append(grid);
}

// 图片灯箱：全屏遮罩内居中大图，点击遮罩/图片或 Esc 关闭。
// 与 openSectionView 的小编辑弹窗分开——灯箱要尽量大 + 高保真渲染（不套 stego 的 pixelated）。
function openImageLightbox(url, alt, opts = {}) {
  const previousFocus = document.activeElement;
  // 灯箱自己有独立的 objectURL 时才在关闭时 revoke；dataURL / 调用方共享的 URL 不动，
  // 避免关闭灯箱把页面上仍在用的内联预览图打成裂图。
  let ownUrl = null;
  if (opts.bytes) {
    const bytes = opts.bytes instanceof Uint8Array ? opts.bytes : new Uint8Array(opts.bytes);
    ownUrl = URL.createObjectURL(new Blob([bytes], { type: opts.mime || "image/png" }));
  }
  const overlay = el("div", { class: "img-lightbox", role: "dialog", "aria-modal": "true", "aria-label": alt || t("ui.file.viewTitle") });
  const img = el("img", { class: "img-lightbox-img", src: ownUrl || url, alt: alt || "", draggable: "false" });
  const closeBtn = el("button", { type: "button", class: "img-lightbox-close", title: t("ui.expand.cancel"), onclick: close }, msym("close"));
  overlay.append(img, closeBtn);
  document.body.append(overlay);
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    closeModalSurface(overlay, () => {
      overlay.remove();
      if (ownUrl) {
        try { URL.revokeObjectURL(ownUrl); } catch { /* 已释放忽略 */ }
        ownUrl = null;
      }
    });
  }
  attachModalLifecycle(overlay, { dialog: overlay, motionTarget: img, swipeZone: img, onClose: close,
    closeOnBackdrop: "always", initialFocus: closeBtn, restoreFocusTo: previousFocus });
}

// 大文件字节 → hex：LUT + 分块拼接，避免 10MB 逐字节 `s += ...` 的 O(n²) 拷贝。
const HEX_LUT = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
const HEX_CHUNK = 8192;
function bytesToHexFast(bytes) {
  const n = bytes.length;
  if (!n) return "";
  let out = "";
  for (let start = 0; start < n; start += HEX_CHUNK) {
    const end = Math.min(start + HEX_CHUNK, n);
    const parts = new Array(end - start);
    for (let i = start; i < end; i++) parts[i - start] = HEX_LUT[bytes[i]];
    out += parts.join("");
  }
  return out;
}

// 给任意 textarea 挂「拖入文件」能力（op 输入框继承首页智能框）：
// 文本文件 → 读内容进框（TextDecoder，对齐首页 isTextFile 判定，不再无脑转 hex）；
// 二进制文件 → 转 hex 进框作可见回退（op 场景多是对 hex 做转换）。
// 原始字节透传：无论文本/二进制都把真字节缓存到 ta._rawBytes（+ ta._rawFileName）
// 供需要原始字节的 op（如 PNG 解析）读取，避免只能拿到 hex 文本或被 UTF-8 解码破坏的字节。
// 载入后回调 onLoaded(bytes)（通常触发 convert，并把 bytes 一并透传）。
// 目前执行层（convert）尚无 bytes 契约（无 op 声明 acceptsBytes），此通道为预留；
// 用户手动编辑框内容即视为字节失效，清空缓存防止 op 读到过期字节。
// File → 字节进框（拖放 + 「选择文件」按钮共用）。acceptsBytes op 走 rawBytes 占位；
// 文本 TextDecoder 进框；二进制转 hex。载入后 onLoaded(bytes) 触发 convert。
async function loadFileIntoArea(ta, f, onLoaded) {
  if (!f) return;
  const epoch = workspaceDrafts.epoch;
  const sequence = ta._loadSeq = (ta._loadSeq || 0) + 1;
  const curOp = getOp(state.opId);
  const bytes = new Uint8Array(await f.arrayBuffer());
  if (epoch !== workspaceDrafts.epoch || sequence !== ta._loadSeq || !ta.isConnected) return;
 // 原始字节透传通道：文本/二进制都缓存，供吃 bytes 的 op 读取。
  ta._rawBytes = bytes;
  ta._rawFileName = f.name;
 // 分派：当前 op 声明 acceptsBytes（吃原始字节）→ 不转 hex，编辑框只显示占位提示
 // 真字节走 rawBytes 通道（修复「拖图片进框变一坨 hex」的痛点）。
 // 否则沿用文本/二进制判定：文本文件 TextDecoder 进框，二进制转 hex（hex-string op 需要）。
  if (curOp && curOp.acceptsBytes && !(curOp.textTransit && state.dir === "decode")) {
    ta.value = t("ui.op.fileLoaded", f.name, humanSize(bytes.length));
    ta._isFilePlaceholder = true;
    toast(t("ui.op.droppedBytes", f.name));
  } else if (isTextFile(bytes, f.name)) {
 // 用 isTextFile（UTF-8 无损解码判定）替代高位字节占比法，避免中文 UTF-8 文本被误判成二进制转 hex。
    ta.value = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
    ta._isFilePlaceholder = false;
    toast(t("ui.op.droppedText", f.name));
  } else {
    ta.value = bytesToHexFast(bytes);
    ta._isFilePlaceholder = false;
    toast(t("ui.op.droppedHex", f.name));
  }
 // input 监听会在 ta.value 赋值时把缓存清掉（contenteditable 赋值可能触发）
 // 故在回调前重新坐实缓存，确保 onLoaded 与后续 op 能拿到本次载入的真字节。
  ta._rawBytes = bytes;
  ta._rawFileName = f.name;
  ta.__symbolInput?.reset();
  if (onLoaded) onLoaded(bytes);
}

// 弹系统文件选取器，选中后走 loadFileIntoArea（不依赖拖放，覆盖「拖不进/远程桌面」场景）。
function pickFileIntoArea(ta, onLoaded) {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.style.display = "none";
  inp.addEventListener("change", async () => {
    const f = inp.files && inp.files[0];
    if (f) await loadFileIntoArea(ta, f, onLoaded);
    inp.remove();
  });
  document.body.append(inp);
  inp.click();
}

function attachDropDecode(ta, onLoaded, batchCtx) {
  ta.addEventListener("dragover", (e) => { e.preventDefault(); ta.classList.add("dragover"); });
  ta.addEventListener("dragleave", () => ta.classList.remove("dragover"));
 // 手动编辑 → 原始字节缓存失效（拖入的文件字节已与框内文本脱钩），占位态也一并解除
  ta.addEventListener("input", () => { ta._rawBytes = null; ta._rawFileName = null; ta._isFilePlaceholder = false; ta._loadSeq = (ta._loadSeq || 0) + 1; });
  ta.addEventListener("drop", async (e) => {
    e.preventDefault();
    ta.classList.remove("dragover");
    // 多文件 / 目录 → 批处理面板；单文件完全沿用原 loadFileIntoArea 路径。
    if (isBatchDrop(e.dataTransfer)) {
      const b = (typeof batchCtx === "function") ? batchCtx() : {};
      openBatchDialog(e.dataTransfer, b || {});
      return;
    }
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) await loadFileIntoArea(ta, f, onLoaded);
  });
}

// ---- 单 op 操作面板 ----
// Shared by workspace family tabs and the search index.
const FAM_LBL_ZH = { "fam.lbl.attack": "重用 k 攻击", "fam.lbl.sharedPub": "由公钥推导", "fam.lbl.homAdd": "同态加", "fam.lbl.scan": "扫描", "fam.lbl.formatBrute": "爆破", "fam.lbl.smartReport": "智能报告", "fam.lbl.rail": "经典栅栏", "fam.lbl.redefence": "Redefence 重排", "fam.lbl.compress": "压缩", "fam.lbl.decompress": "解压" };
// 弹簧动效总开关：默认开（产品负责人 2026-09-12 真机验演示后批准第一批灰度）；'0'=整体回退 CSS 动画
let _springMotionOn = true;
try { _springMotionOn = localStorage.getItem("ebctf.springMotion") !== "0"; } catch { /* storage 被禁：用默认开 */ }
document.documentElement.classList.toggle("spring-motion", _springMotionOn);
initMotionPreferences();
initOpLayout();
initSharedControls();
initExpressiveMotion();
const _famSegScroll = new Map(); // 族滑块横向滚动位置跨重渲染保持（点档位后滚动条不跟手的反馈）
function famLblText(lk) {
  const v = t(lk);
  return v === lk && FAM_LBL_ZH[lk] ? FAM_LBL_ZH[lk] : v;
}

// op 页简介与科普卡共用的行内富文本渲染（**加粗** / `码段` / $公式$ 占位）。
function opDescEl(op) {
  const txt = opDesc(op);
  if (!txt) return null;
  const div = el("div", { class: "op-desc" }, parseInline(txt, true));
  renderMathIn(div); // 懒加载渲染公式（KaTeX 缺失时降级为原始 TeX，不报错）
  return div;
}

const eduCardController = createEduCardController({
  wsEl: $ws,
  state,
  getOp,
  opName,
  getOps: () => OPS,
  t,
  tl,
  getLocale,
  isCnBaseLocale,
  updateDirSeg,
  fillOperationFields,
  openCodeImagePreview,
  toast,
  getEduContentSettled: () => eduContentSettled,
});
function renderEduCard(opId, opts = {}) {
  // Late English data must not inject a card into LovelyPic's workspace.
  if (opId === "lovelyPng") return;
  const gen = _wsRenderGeneration;
  eduCardController.mountDeferred($ws, opId, {
    immediate: !!opts.immediate,
    isCurrent: () => state.view === "op" && state.opId === opId && _wsRenderGeneration === gen,
  });
}

const AUTO_MULTILINE_KEYS = new Set([
  "n", "e", "d", "p", "q", "c", "dp", "dq", "qinv", "phi", "modulus", "exponent",
  "pubkey", "privkey", "publickey", "privatekey", "pem", "der", "cert", "csr",
  "cipher", "ciphertext", "signature", "sig", "r", "s", "z", "m", "h", "a", "b", "g", "gx", "gy", "px", "py", "qx", "qy",
  "n1", "n2", "n3", "c1", "c2", "c3", "e1", "e2", "leak", "hint", "matrix"
]);

function isAutoMultilineParam(d) {
  if (!d) return false;
  if (d.ui === "bigText" || d.type === "textarea" || d.ui === "expandable") return false;
  if (d.type === "select" || d.type === "checkbox" || d.type === "number" || d.type === "password" || d.type === "image") return false;
  if (d.sensitive || EXPANDABLE_KEYS.has(d.key) || REVEALABLE_KEY_RE.test(String(d.key))) return false;
  if (Array.isArray(d.datalist) && d.datalist.length) return false;
  const k = String(d.key || "").toLowerCase();
  const labelAndPh = `${d.label || ""} ${d.placeholder || ""}`.toLowerCase();
  const curVal = String(state.params?.[d.key] ?? "");
  if (k === "e" && !curVal.includes("\n") && curVal.length < 64) return false;
  return AUTO_MULTILINE_KEYS.has(k)
    || /pem|asn\.1|crt|cert|public\s*key|private\s*key|ciphertext|模数|密文|签名|公钥|私钥|大数|十六进制/.test(labelAndPh)
    || curVal.includes("\n")
    || curVal.length >= 64;
}

function openOpChainingModal({ value, sourceOp = null, triggerEl = null } = {}) {
  const payload = String(value == null ? "" : value);
  ensureExpStyles();
  const overlay = el("div", { class: "exp-overlay" });
  const titleText = tl("ui.op.sendToOpTitle", "选择目标算子并填入输入", "Send Output to Operation");
  const dialog = el("div", { class: "exp-dialog", role: "dialog", "aria-modal": "true", "aria-label": titleText });
  let close;
  const closeBtn = el("button", { type: "button", class: "exp-close", title: t("ui.expand.cancel"), "aria-label": t("ui.expand.cancel"), onclick: () => close() }, msym("close"));
  const searchInp = el("input", {
    type: "text", class: "op-picker-search",
    placeholder: tl("ui.op.sendToOpSearch", "输入算法名称、ID 或分类关键词过滤…", "Search target operation by name, ID, or category…"),
    spellcheck: "false",
  });
  const listEl = el("div", { class: "op-picker-list" });
  const previewText = payload.length > 140 ? payload.slice(0, 140) + "…" : payload;
  const preview = el("div", { style: "font-size:12px;color:var(--on-surface-var);word-break:break-all;background:var(--surface-1);padding:8px 10px;border-radius:var(--r-sm);" },
    `${tl("ui.op.sendToOpPreview", "传递内容", "Payload")} (${payload.length} ${isCnBaseLocale() ? "字符" : "chars"}): ${previewText}`);
  const renderList = () => {
    listEl.replaceChildren();
    const q = searchInp.value.trim();
    const picks = q
      ? searchOps(q).map((s) => getOp(s.e.id)).filter(Boolean)
      : [
          ...loadFavorites().map((id) => getOp(id)).filter(Boolean),
          ...OPS.filter((o) => CTF_HOT.has(o.id)),
        ];
    const seen = new Set();
    const items = [];
    for (const candidate of picks) {
      if (!operationVisible(candidate) || seen.has(candidate.id) || candidate.referenceOnly || candidate.requiresBridge || candidate.io === "none") continue;
      if (sourceOp && candidate.id === sourceOp.id && !q) continue;
      seen.add(candidate.id);
      items.push(candidate);
      if (items.length >= 30) break;
    }
    if (!items.length) {
      listEl.append(el("div", { style: "padding:14px;text-align:center;font-size:13px;color:var(--on-surface-var);" }, t("ui.search.empty")));
      return;
    }
    for (const target of items) {
      const catLabel = catNameById(target.cat);
      listEl.append(el("button", {
        type: "button", class: "op-picker-row",
        onclick: () => {
          close();
          _pendingOpInput = { opId: target.id, text: payload };
          _pendingOpRun = true;
          selectOp(target.id);
        },
      },
        el("span", { style: "font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" }, opName(target)),
        el("span", { style: "font-size:12px;opacity:.75;flex:none;" }, `${catLabel} · ${target.id}`),
      ));
    }
  };
  searchInp.addEventListener("input", renderList);
  dialog.append(
    el("div", { class: "exp-head" }, el("div", { class: "exp-title" }, titleText), closeBtn),
    el("div", { style: "display:flex;flex-direction:column;gap:10px;" }, preview, searchInp, listEl),
  );
  overlay.append(dialog);
  document.body.append(overlay);
  renderList();
  close = () => closeModalSurface(overlay, () => overlay.remove());
  attachModalLifecycle(overlay, { dialog, onClose: close, initialFocus: searchInp, restoreFocusTo: triggerEl || document.activeElement });
}

function analyzeOpFormatRecovery(op, errMsg, { inArea = null, fieldAreas = [], params = {} } = {}) {
  const msg = String(errMsg || "");
  if (!/Cannot convert|Invalid BigInt|BigInt|SyntaxError|十六进制|偶数位|hex|odd length|even length|无效|格式|parse|PEM|base64|non-hex|invalid char/i.test(msg)) {
    return null;
  }
  const collectEditable = () => {
    const targets = [];
    if (inArea && inArea.value && !inArea._isFilePlaceholder) {
      targets.push({ kind: "inArea", el: inArea, get: () => inArea.value, set: (v) => { inArea.value = v; } });
    }
    for (const f of fieldAreas || []) {
      if (f.el && f.el.value && !f.el._isFilePlaceholder) {
        targets.push({ kind: "field", key: f.key, el: f.el, get: () => f.el.value, set: (v) => { f.el.value = v; } });
      }
    }
    for (const d of op?.params || []) {
      if (!d || d.sensitive || d.type === "password" || d.type === "select" || d.type === "checkbox" || REVEALABLE_KEY_RE.test(String(d.key))) continue;
      const cur = params[d.key];
      if (typeof cur === "string" && cur.trim()) {
        targets.push({
          kind: "param",
          key: d.key,
          el: document.getElementById("p_" + d.key),
          get: () => String(params[d.key] ?? ""),
          set: (v) => {
            params[d.key] = v;
            const node = document.getElementById("p_" + d.key);
            if (node) { node.value = v; node.__parameterField?.syncSizeBadge?.(); }
          },
        });
      }
    }
    return targets;
  };
  const editable = collectEditable();
  const assignRe = /^\s*(?:[A-Za-z_][A-Za-z0-9_]*)\s*[:=]\s*["']?([\s\S]+?)["']?\s*;?\s*$/;
  const actions = [];
  if (editable.some((tItem) => assignRe.test(tItem.get()))) {
    actions.push({
      id: "stripAssign",
      glyph: "content_copy",
      label: tl("ui.op.recoverStripAssign", "剥离 key = / 引号前缀并重跑", "Strip key= / quotes & rerun"),
      doneMsg: tl("ui.op.recoverApplied", "已自动修正参数格式", "Input formatting cleaned"),
    });
  }
  if (editable.some((tItem) => {
    const v = tItem.get();
    return !/-----BEGIN /.test(v) && /\s/.test(v.trim());
  })) {
    actions.push({
      id: "cleanSpaces",
      glyph: "delete_sweep",
      label: tl("ui.op.recoverCleanSpace", "清理空格/换行并重跑", "Remove whitespace/newlines & rerun"),
      doneMsg: tl("ui.op.recoverApplied", "已自动修正参数格式", "Input formatting cleaned"),
    });
  }
  if (editable.some((tItem) => /^\s*0[xX][0-9a-fA-F\s]+\s*$/.test(tItem.get()))) {
    actions.push({
      id: "strip0x",
      glyph: "code",
      label: tl("ui.op.recoverStrip0x", "去掉 0x 前缀并重跑", "Strip 0x prefix & rerun"),
      doneMsg: tl("ui.op.recoverApplied", "已去掉 0x 前缀", "Removed 0x prefix"),
    });
  }
  if (/BigInt|decimal|整数|SyntaxError/i.test(msg) && editable.some((tItem) => {
    const s = tItem.get().replace(/\s+/g, "");
    return /^(?:0[xX])?[0-9a-fA-F]+$/.test(s) && (/[a-fA-F]/.test(s.replace(/^0[xX]/, "")) || /^0[xX]/.test(s)) && s.replace(/^0[xX]/, "").length >= 4;
  })) {
    actions.push({
      id: "hexToDec",
      glyph: "swap_horiz",
      label: tl("ui.op.recoverHexToDec", "Hex 转十进制整数并重跑", "Convert Hex to Decimal & rerun"),
      doneMsg: tl("ui.op.recoverHexToDecDone", "已转为十进制整数", "Converted Hex to decimal"),
    });
  }
  if (!actions.length) return null;
  return {
    hint: tl("ui.op.recoverHint", "检测到参数/输入格式包含前缀、空白或进制符号，可一键规范化：", "Detected prefix, whitespace, or radix mismatch in parameters/input:"),
    actions,
  };
}

function applyOpFormatRecovery(op, action, { inArea = null, fieldAreas = [], params = {}, invalidateFileBytes = null } = {}) {
  let changed = false;
  const assignRe = /^\s*(?:[A-Za-z_][A-Za-z0-9_]*)\s*[:=]\s*["']?([\s\S]+?)["']?\s*;?\s*$/;
  const applyVal = (v) => {
    const s = String(v == null ? "" : v);
    if (action.id === "stripAssign") {
      const m = assignRe.exec(s);
      return m ? m[1].trim() : s;
    }
    if (action.id === "cleanSpaces") {
      return cleanParamWhitespace(s);
    }
    if (action.id === "strip0x") {
      return s.trim().replace(/^0[xX]/, "").replace(/\s+/g, "");
    }
    if (action.id === "hexToDec") {
      const c = s.replace(/\s+/g, "");
      if (/^(?:0[xX])?[0-9a-fA-F]+$/.test(c) && (/[a-fA-F]/.test(c.replace(/^0[xX]/, "")) || /^0[xX]/.test(c))) {
        try { return BigInt("0x" + c.replace(/^0[xX]/, "")).toString(10); } catch { return s; }
      }
      return s;
    }
    return s;
  };
  if (inArea && inArea.value && !inArea._isFilePlaceholder) {
    const next = applyVal(inArea.value);
    if (next !== inArea.value) { inArea.value = next; invalidateFileBytes?.(inArea); changed = true; }
  }
  for (const f of fieldAreas || []) {
    if (f.el && f.el.value && !f.el._isFilePlaceholder) {
      const next = applyVal(f.el.value);
      if (next !== f.el.value) { f.el.value = next; invalidateFileBytes?.(f.el); changed = true; }
    }
  }
  for (const d of op?.params || []) {
    if (!d || d.sensitive || d.type === "password" || d.type === "select" || d.type === "checkbox" || REVEALABLE_KEY_RE.test(String(d.key))) continue;
    if (typeof params[d.key] === "string" && params[d.key].trim()) {
      const next = applyVal(params[d.key]);
      if (next !== params[d.key]) {
        params[d.key] = next;
        const node = document.getElementById("p_" + d.key);
        if (node) { node.value = next; node.__parameterField?.syncSizeBadge?.(); }
        changed = true;
      }
    }
  }
  return changed;
}

function renderOp(inputEditorModule = null) {
  const op = getOp(state.opId);
  const editorModulePath = {
    'game-grid': './ui/gameInputEditor.js',
    'feedback-history': './ui/gameInputEditor.js',
    'game-puzzle': './ui/gameInputEditor.js',
    'symbol-keyboard': './ui/operationSymbolInput.js',
  }[op?.inputEditor?.kind];
  if (editorModulePath && !inputEditorModule) {
    const generation = _wsRenderGeneration, opId = op.id;
    return import(editorModulePath).then(module => {
      if (generation === _wsRenderGeneration && state.view === 'op' && state.opId === opId) return renderOp(module);
    }).catch(error => {
      if (generation === _wsRenderGeneration && state.opId === opId) $ws.replaceChildren(el('p', { role: 'alert' }, String(error.message || error)));
    });
  }
  if (!op) return renderHome();
  if (op.referenceOnly) {
    renderReferenceTable($ws, op);
    const referenceEducation = el("div", { class: "reference-education" });
    $ws.append(referenceEducation);
    const generation = _wsRenderGeneration;
    eduCardController.mountDeferred(referenceEducation, op.id, { immediate: true, isCurrent: () => state.view === "op" && state.opId === op.id && _wsRenderGeneration === generation });
    return;
  }
  if (op.id === "cryptoTryAll") return renderCryptoTryAll(op);

  const versionBits = [
    op.isNew ? t("ui.op.verAdded", op.addedIn || op.since || "") : "",
    op.updatedIn ? t("ui.op.verUpdated", op.updatedIn) : "",
    op.since ? t("ui.op.verSince", op.since) : "",
  ].filter(Boolean);
  const versionBadge = (op.isNew || op.updatedIn)
    ? el("span", {
        class: "op-new-badge" + (op.isNew ? "" : " op-updated-badge"),
        title: versionBits.join(" · "),
      }, t(op.isNew ? "ui.op.newBadge" : "ui.op.updatedBadge"))
    : null;
  const head = el("div", { class: "op-head" },
    el("div", { class: "op-title" },
      op.requiresBridge ? el("span", { class: "exe-badge" }, "EXE") : null,
      op.tags?.includes('scope:local-python') ? el('span', { class: 'exe-badge python-badge' }, t('ui.op.localPython')) : null, opName(op), versionBadge),
    ...(op.id === "lovelyPng" ? [] : [opDescEl(op), renderOperationTags(op, state.params)]),
  );
  const opPreNodes = [head];
  let restoreFamScroll = null;

  const favorite = isFavorite(op.id);
  const favoriteTitle = t(favorite ? "ui.fav.remove" : "ui.fav.add");
  const favBtn = el("button", {
    class: "act-btn fav-btn" + (favorite ? " on" : ""), type: "button",
    title: favoriteTitle, "aria-label": favoriteTitle, "aria-pressed": String(favorite),
    onclick: () => favoritesChanged(toggleFavorite(op.id)),
  }, msym("star"));
  head.querySelector(".op-title")?.append(favBtn);
  head.addEventListener("contextmenu", event => {
    if (event.target.closest("input, textarea, [contenteditable], .fav-btn")) return;
    event.preventDefault();
    openFavMenu(event.clientX, event.clientY, { opId: op.id, onChange: favoritesChanged });
  });

 // Family selection keeps its controls and indicator alive while the operation's
 // parameters and draft change. It is an in-page selection, not page navigation.
  if (op.family) {
    const famGrp = familyGroup(op.cat).find((g) => g.family === op.family);
    if (famGrp && famGrp.ops.length > 1) {
      if (mountedFamily) {
        const { root } = mountedFamily;
        for (const button of root.querySelectorAll('[data-family-op]')) {
          const selected = button.dataset.familyOp === op.id;
          button.classList.toggle('on', selected);
          button.setAttribute('aria-pressed', String(selected));
        }
        opPreNodes.push(root);
      } else {
      const famSeg = el("div", { class: "dir-seg fam-seg", role: "group", "aria-label": famGrp.name, "data-segment-key": `family:${op.family}`,
        oncontextmenu: e => showFavoriteMenu(e, { entries: famGrp.ops.map(m => ({ opId: m.id, label: opName(m) })) }) });
      famSeg.addEventListener("scroll", () => _famSegScroll.set(op.family, famSeg.scrollLeft), { passive: true });
      for (const m of famGrp.ops) {
        const lk = "fam.lbl." + (m.familyLabel || m.id);
        const lv = famLblText(lk);
        famSeg.append(el("button",
          { class: m.id === op.id ? "on" : "", type: "button", "aria-pressed": String(m.id === op.id), "data-family-op": m.id,
            onclick: () => { if (m.id !== state.opId) selectOp(m.id); } },
          lv === lk ? (m.familyLabel || m.id) : lv));
      }
      opPreNodes.push(famSeg);
      mountedFamily = { root: famSeg, family: op.family, cat: op.cat, locale: getLocale(), dispose: null };
      const savedScroll = _famSegScroll.get(op.family);
      if (savedScroll != null) {
        restoreFamScroll = () => {
          famSeg.scrollLeft = savedScroll;
          const ob = famSeg.querySelector("button.on");
          if (ob) {
            const x0 = ob.offsetLeft, x1 = x0 + ob.offsetWidth;
            if (x0 < famSeg.scrollLeft + 4) famSeg.scrollLeft = x0 - 4;
            else if (x1 > famSeg.scrollLeft + famSeg.clientWidth - 4) famSeg.scrollLeft = x1 - famSeg.clientWidth + 4;
          }
        };
      }
      }
    }
  }

  // StegSolve 独立 op：不再挂首页一把梭，改为专用交互页面（对齐 jar 菜单/操作）。
  if (op.id === "stegSolve") {
    $ws.append(...opPreNodes);
    const generation = _wsRenderGeneration;
    return loadStegSolvePage()
      .then((m) => {
        if (state.view === "op" && state.opId === "stegSolve" && generation === _wsRenderGeneration) m.renderStegSolvePage($ws, op);
      })
      .catch((e) => toast("StegSolve 页面加载失败：" + ((e && e.message) || e)));
  }

  // LovelyPic keeps its upstream references separate from the toolbox's manual.
  if (op.id === "lovelyPng") {
    const title = head.querySelector(".op-title");
    title.setAttribute("role", "heading");
    title.setAttribute("aria-level", "1");
    $ws.append(...opPreNodes);
    const generation = _wsRenderGeneration;
    return loadLovelyPngPage()
      .then((m) => {
        if (state.view === "op" && state.opId === "lovelyPng" && generation === _wsRenderGeneration) {
          m.renderLovelyPngPage($ws, {
            title,
            onNavigate: (targetId) => { if (targetId) selectOp(targetId); },
          });
        }
      })
      .catch((e) => toast("LovelyPic 页面加载失败：" + ((e && e.message) || e)));
  }

  if (op.id === "rsaCtfWorkbench") {
    $ws.append(...opPreNodes);
    const initialInput = (_pendingOpInput && _pendingOpInput.opId === "rsaCtfWorkbench") ? _pendingOpInput.text : "";
    if (_pendingOpInput && _pendingOpInput.opId === "rsaCtfWorkbench") _pendingOpInput = null;
    const generation = _wsRenderGeneration;
    return loadRsaCtfPage()
      .then((m) => {
        if (state.view === "op" && state.opId === "rsaCtfWorkbench" && generation === _wsRenderGeneration) {
          m.renderRsaCtfPage($ws, {
            initialInput,
            onSendToHome: (text) => {
              state.homeInput = String(text || "");
              _pendingHomeInputOverride = state.homeInput;
              _pendingHomeRun = true;
              goHome();
            },
            onSendToOp: (text, suggestedOpId, triggerEl) => {
              if (suggestedOpId && getOp(suggestedOpId)) {
                _pendingOpInput = { opId: suggestedOpId, text: String(text || "") };
                _pendingOpRun = false;
                selectOp(suggestedOpId);
              } else {
                openOpChainingModal({ value: String(text || ""), sourceOp: op, triggerEl });
              }
            },
          });
          renderEduCard("rsaCtfWorkbench");
        }
      })
      .catch((e) => toast("RSA CTF 工作台加载失败：" + ((e && e.message) || e)));
  }

  // exe 型 op（requiresBridge）：无编解码语义，点即启动本机 exe / 跑 CLI。
  if (op.requiresBridge) {
    $ws.append(...opPreNodes);
    renderExeOp(op);
    return;
  }

  const config = el("section", { class: "op-config", id: "opConfig", "aria-labelledby": "opConfigTitle" });
  const title = head.querySelector(".op-title");
  title.id = "opConfigTitle";
  title.setAttribute("role", "heading");
  title.setAttribute("aria-level", "1");
  config.append(...opPreNodes);
  const splitter = el("div", {
    class: "op-splitter", role: "separator", tabindex: "0", "aria-orientation": "vertical",
    "aria-controls": "opConfig", "aria-label": t("ui.workbench.resize"), title: t("ui.workbench.resizeHint"),
  });
  const data = el("section", { class: "op-data", "aria-label": t("ui.workbench.data") });
  const workbench = el("div", { class: "op-workbench", "data-workbench-key": `op:${op.id}` }, config, splitter, data);

  // 方向切换（仅双向 op 显示）
   const isDual = op.encode && op.decode;
   if (isDual) {
     const seg = el("div", { class: "dir-seg" },
         el("button", { class: state.dir === "encode" ? "on" : "", onclick: () => { state.dir = "encode"; updateDirSeg(); convert(); } }, operationLabel(op, 'encode', state.params)),
         el("button", { class: state.dir === "decode" ? "on" : "", onclick: () => { state.dir = "decode"; updateDirSeg(); convert(); } }, operationLabel(op, 'decode', state.params)),
    );
    seg.id = "dirSeg";
    config.append(seg);
  }

  // 算法参数和输入、输出的格式设置使用同一面板。
  const paramBar = el("div", { class: "op-params" });
  // 统一：acceptsBytes 的 op 其"输入/输出编码"由全局视图接管，不再单独显示重复控件。
  // 分两类：
  //  · 输入侧（inputEnc/inEnc/dataEnc/...）：完全隐藏，由输入视图决定。
  //  · 输出侧（outEnc/outputEnc/cipherEnc/...）：只在「加密」方向显示并改名为"输出编码（密文）"；
  //    解密方向隐藏——因为解密时它是输入编码，由输入视图承担（消除"密文编码"一词两义）。
  // 仅当选项都能被视图表达时才隐藏（含 dec/state/h0 这类进制，保留参数，避免丢功能）。
  const IN_ENC_PARAM_RE = /^(inputEnc|inEnc|inputType|inputMode|msgMode|msgEnc|dataEnc|inputFormat|contentEnc|enc|input|decodeAs|srcEncoding|inputEncoding|inEncoding|plainEnc|cipherFormat)$/i;
  const OUT_ENC_PARAM_RE = /^(outEnc|outputEnc|outFormat|cipherEnc|ctEnc|cipherEncoding|ciphertextEnc)$/i;
  // utf16/utf16le/utf16be 由「字符集」下拉承担，不算"视图表达不了"，故可隐藏参数。
  const VIEW_EXPRESSIBLE = new Set(["hex", "base64", "raw", "Raw", "latin1", "Latin1", "utf8", "text", "auto", "", "utf16", "utf16le", "utf16be"]);
  // 报告型输出（值嵌在正文里）/ cc 模式开关：视图无法替代，保留参数。
  const KEEP_OUTENC_PARAM = new Set(["f5stego", "knapsack", "rabbit"]);
  const isViewExpressible = (d) => {
    const opts = Array.isArray(d && d.options) ? d.options.map((o) => String(o.value)) : [];
    if (!opts.length) return false;
    return opts.every((v) => VIEW_EXPRESSIBLE.has(v));
  };
  const viewOwnsParameter = d => {
    const declared = ioParameterViewOwned(op, d.key);
    if (declared !== null) return declared;
    if (op.acceptsBytes !== true || !isViewExpressible(d)) return false;
    if (IN_ENC_PARAM_RE.test(String(d.key))) return !(op.fieldsMode === 'slots' && op.fields?.length);
    return OUT_ENC_PARAM_RE.test(String(d.key)) && !KEEP_OUTENC_PARAM.has(op.id);
  };
  for (const d of op.params) {
    if (d.uiHidden || op.inputEditor?.sizeParameter === d.key) continue;
    if (viewOwnsParameter(d)) continue;
    const control = renderParam(op, d);
    if (isDual && (d.dir === "encode" || d.dir === "decode")) {
      control.dataset.opDirection = d.dir;
      control.hidden = state.dir !== d.dir;
    }
    paramBar.append(control);
  }
  const inputCodingMount = el("div", { class: "io-coding-mount", "data-scope": "input", hidden: true });
  const outputCodingMount = el("div", { class: "io-coding-mount", "data-scope": "output" });
  const codingSettingsEl = el("div", { class: "io-coding-settings" }, inputCodingMount, outputCodingMount);
  paramBar.append(codingSettingsEl);
  const rebuildParamControls = () => {
    for (const child of Array.from(paramBar.children)) {
      if (child !== codingSettingsEl && !child.classList?.contains("op-param-actions")) child.remove();
    }
    const frag = document.createDocumentFragment();
    for (const d of op.params) {
      if (d.uiHidden || op.inputEditor?.sizeParameter === d.key) continue;
      if (viewOwnsParameter(d)) continue;
      const control = renderParam(op, d);
      if (isDual && (d.dir === "encode" || d.dir === "decode")) {
        control.dataset.opDirection = d.dir;
        control.hidden = state.dir !== d.dir;
      }
      frag.append(control);
    }
    paramBar.insertBefore(frag, codingSettingsEl);
    if (hasFields) {
      for (const field of fieldAreas) {
        const m = field.dataset.fieldMode;
        const dirs = field.dataset.fieldDirections ? field.dataset.fieldDirections.split(",") : null;
        const modeHidden = Boolean(m && !String(m).split(",").includes(String(state.params.mode ?? "")));
        const dirHidden = Boolean(dirs && !dirs.includes(state.dir));
        if (m || dirs) field.hidden = modeHidden || dirHidden;
      }
    }
    inputCodingMount.hidden = !showInput || hasFields;
  };
  config.append(paramBar);
  if (op.tags?.includes('scope:local-python')) config.insertBefore(localTokenizerPanel({
    controls: key => paramBar.querySelector('#p_' + key), read: () => state.params,
  }), paramBar);

 // 增强随机安全（每 op 内嵌勾选框，默认不勾）。
 // 只对「会取随机字节」的 op 显示（白名单见 core/randOps.js）——Base64/摩斯/哈希等
 // 不消耗随机性的 op 挂开关是纯噪音，也破坏「开关=随机源控制」的语义。
 // 不勾 ⇒ 不展开任何额外控件，随机源走 system 档（界面/行为与改动前一致）；
 // 勾上 ⇒ 就地展开档位选择与配置，非 system 档时行内常驻显示当前档位标识。
  if (opUsesRandom(op.id)) {
    const randHost = el("div", { class: "rand-sec-host" });
    renderRandSecureToggle(randHost);
    config.append(randHost);
  } else if (opExternalRand(op.id)) {
    // 随机在**内置第三方库**内部生成（不受本工具控制）→ 不挂开关，只如实说明「为什么没有」。
    const host = el("div", { class: "rand-sec-host" });
    host.append(el("div", { class: "rand-external-note" },
      msym("info"), el("span", {}, t("ui.rand.externalNote", externalRandLib(op.id)))));
    config.append(host);
  }

 // 高级 · 自定义实现（默认关；勾上 = 用用户 JS 替换本 op 的 encode/decode）。
 // 自定义实现不参与 magic / 穷举（见 runOneKey 的 excludeOps），Worker 沙箱 + 超时执行。
 // op / dir 一并传进去：编辑器要拿它抽内置实现源码当编辑起点。
  if (!op.requiresBridge && op.id !== "cryptoTryAll") {
    const ciRow = el("div", { class: "ci-anchor" });
    renderCustomToggle(ciRow, op.id, {
      op,
      dir: state.dir,
      onToggle: () => {
        syncInputVisibility();
        _convSeq++; cancelOpRun(); _lastOpOutput = null;
        outArea.__opFeedback?.set("idle");
        outArea.value = "";
        outArea.classList.remove("error"); outArea.style.color = "";
        renderOutMedia(document.getElementById("ioOutMedia"), "");
      },
      onTest: (code, cb) => {
        const inEl = document.getElementById("ioIn");
        const text = inEl ? inEl.value : "";
        const rb = inEl && inEl._rawBytes ? inEl._rawBytes : null;
        runCustomWithTimeout({ opId: op.id, code, dir: state.dir, input: text, params: state.params, rawBytes: rb }, {
          translate: t, onWarning: toast, confirmMainThread: message => window.confirm(message),
        }).then(cb);
      },
    });
    config.append(ciRow);
  }

 // 纵向 IO：输入/输出上下堆叠，等宽撑满内容区。
 // IO 框可 resize:vertical（CSS）+ A-/A+ 调字号（会话态 state.ioFont）。
 // op 若声明 fields[] → 渲染多个带标签输入框，收集后按约定拼给 run/encode/decode。
  const hasFields = Array.isArray(op.fields) && op.fields.length > 0;
  // 主输入框三态（产品裁决）：无需主输入的 op 不再显示巨型输入框。
  //  推导见 registry.inferIoMode（run-only 且首参未引用 → none）；显式 op.io 可覆盖；
  //  自定义实现启用时强制显示（魔改代码可能要吃 text）。inArea 仍会创建（闭包/复制链
  //  引用它），只是不 append 进 DOM——convert() 对 ioIn 缺失按空输入直跑 run-only。
  const ciSelf = getCustomImpl(op.id);
  const ciSelfOn = !!(ciSelf && ciSelf.enabled && ciSelf.code && ciSelf.code.trim());
  const ioMode = inferIoMode(op);
  let showInput = ioMode !== "none" || ciSelfOn || hasFields || !!op.acceptsBytes;
  const noInputNote = el("div", { class: "io-none-hint op-no-input-note" }, msym("info"), t("ui.workbench.noInput"));
  const resetParamsBtn = op.params && op.params.length ? el("button", {
    class: "chip-btn param-reset-btn", type: "button",
    title: tl("ui.op.resetParams", "重置参数", "Reset Parameters"),
    onclick: () => {
      state.params = defaultParams(op);
      _inheritedParamKeys = new Set();
      rebuildParamControls();
      workspaceDrafts.save();
      outArea.__opFeedback?.markStale?.();
      toast(tl("ui.op.resetParamsDone", "参数已重置为默认值", "Parameters reset to defaults"));
    },
  }, msym("restart_alt"), el("span", {}, tl("ui.op.resetParams", "重置参数", "Reset params"))) : null;
  const paramBatch = el("button", {
    class: "chip-btn batch-open", type: "button", title: t("ui.workbench.batch"),
    onclick: () => openBatchDialog(null, { op: currentBatchOp(), params: { ...state.params } }),
  }, msym("layers"), el("span", {}, t("ui.workbench.batch")));
  paramBar.append(el("div", { class: "op-param-actions" }, resetParamsBtn, paramBatch));
  // Whitespace programs require literal spaces, tabs and line feeds, not rich-text DOM.
  const inArea = op.verbatimInput
    ? el("textarea", { class: "io-area", placeholder: t("ui.op.inPlaceholder"), spellcheck: "false" })
    : ioArea({ class: "io-area", placeholder: t("ui.op.inPlaceholder") });
  const outArea = ioArea({ class: "io-area", placeholder: t("ui.op.outPlaceholder"), readonly: true });
  inArea.id = "ioIn"; outArea.id = "ioOut";
  inArea.setAttribute("aria-label", t("ui.op.inTitle"));
  outArea.setAttribute("aria-label", t("ui.op.outTitle"));
  attachEditHistory(inArea); // verbatimInput 的 textarea 也走统一撤销；ioArea 已挂则幂等
 // 会话态字号（不持久化）
  inArea.style.fontSize = state.ioFont + "px";
  outArea.style.fontSize = state.ioFont + "px";
 // 多输入框容器：每个 field 一个带标签 textarea，id = fld_<key>
  const fieldAreas = [];
  if (hasFields) {
    for (const f of op.fields) {
      const label = f.labelKey ? t(f.labelKey) : tParam(f.label);
      const ta = ioArea({
        class: "io-area io-field-area",
        placeholder: f.placeholderKey ? t(f.placeholderKey) : tParam(f.placeholder || ""),
        "aria-label": label,
      });
      ta.id = "fld_" + f.key;
      // 旧通道里已有的值（草稿 / 分享链接 / 配方带来的参数）回填到对应字段框。
      if (f.mirrorParam && typeof state.params[f.mirrorParam] === "string" && state.params[f.mirrorParam]) ta.value = state.params[f.mirrorParam];
      ta.style.fontSize = state.ioFont + "px";
      ta.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); triggerConvert(); }
      });
      const field = el("div", { class: "io-field" },
        el("div", { class: "io-field-head" },
          el("label", { class: "io-field-label", for: ta.id }, label),
          attachFieldTools(ta, label, { getEpoch: () => JSON.stringify([workspaceDrafts.epoch, state.dir, state.params.mode]), acceptsBytes: Array.isArray(f.accepts) && f.accepts.includes("bytes"), getFileImport: () => fieldFileImport(f, state.params, op) })),
        ta,
      );
      attachCharCount(field.querySelector(".io-field-label"), ta);
      if (f.mode) field.dataset.fieldMode = f.mode;
      if (Array.isArray(f.directions)) field.dataset.fieldDirections = f.directions.join(",");
      if (f.mode || Array.isArray(f.directions)) {
        const modeHidden = Boolean(f.mode && !String(f.mode).split(",").includes(String(state.params.mode ?? "")));
        const dirHidden = Boolean(Array.isArray(f.directions) && !f.directions.includes(state.dir));
        field.hidden = modeHidden || dirHidden;
      }
      fieldAreas.push(field);
    }
  }

 // 字号调节按钮（A- / A+），改所有 IO textarea 内联 font-size。
  const applyFont = () => {
    const px = state.ioFont + "px";
    document.querySelectorAll(".io-area").forEach((n) => { n.style.fontSize = px; });
  };
  const fontDec = toolBtn("text_decrease", t("ui.op.fontDec"), () => {
    state.ioFont = Math.max(11, state.ioFont - 1); applyFont();
  });
  const fontInc = toolBtn("text_increase", t("ui.op.fontInc"), () => {
    state.ioFont = Math.min(28, state.ioFont + 1); applyFont();
  });

 // 转换动作条：显式「转换/一键解码」按钮，不监听 input 实时跑。
  // encode-only 的按钮此前一律写「解码」（qrGen 实际在编码），按真实方向取文案。
   const actionDirection = isDual ? state.dir : op.run ? 'run' : op.decode ? 'decode' : 'encode';
   const actLabel = operationLabel(op, actionDirection, state.params, isDual || op.run ? 'ui.op.convert' : undefined);
   const runAct = el("button", { class: "act-btn primary", type: "button", "aria-keyshortcuts": "Control+Enter Meta+Enter" },
     msym(isDual ? "sync_alt" : "bolt"), el('span', { 'data-operation-action': '' }, actLabel));
  runAct.addEventListener("click", async () => {
    clearTimeout(_paramConvertTimer);
    runAct.classList.remove("pending-run"); // 惰执行 pending 高亮：用户已显式执行，撤掉呼吸提示
   // 重运算 op（explicitRun 白名单）：独立线程跑，主线程零阻塞；运行卡 = 读秒 + 取消。
   // 随机源非 system 档时**强制走主线程**（Worker 拿不到用户熵，否则会静默退回
   // system 档 —— 违反「禁静默降级」）。此处是唯一的 Worker 入口，加档位守卫即可全覆盖。
    const customImpl = getCustomImpl(op.id);
    const useCustomImpl = customImpl && customImpl.enabled && customImpl.code && customImpl.code.trim();
    if (isExplicitRunOp(op.id) && (op.run || op.requiresWorker) && !op.requiresBridge
      && (op.requiresWorker || currentRandMode() === RAND_MODES.SYSTEM) && !useCustomImpl) {
      const outArea = document.getElementById("ioOut");
      const mediaBox = document.getElementById("ioOutMedia");
      if (!outArea) { convert(); return; }
      const seq = ++_convSeq;
      cancelOpRun();
      _lastOpOutput = null;
      syncFormatRecovery("");
      outArea.__opFeedback?.set("running", { cancel: () => cancelOpRun() });
      try {
        // 与 convert() 同口径：acceptsBytes op 的拖入真字节经 params.rawBytes 透传。
        // 否则 Worker 按钮只拿到占位文案 → 空输入（流量轨迹图等产物通道失败）。
        let runParams = (op.acceptsBytes && !hasFields && inArea && inArea._rawBytes)
          ? { ...state.params, rawBytes: inArea._rawBytes, rawFileName: inArea._rawFileName }
          : { ...state.params };
        const ioCtl = inArea && inArea.__ioCoding;
        let runInput = inArea.value;
        const activePuzzle = document.querySelector("#workspace .io-input-body")?.__gameInputEditor;
        if (activePuzzle?.kind === 'game-puzzle') {
          const prepared = activePuzzle.prepare();
          runInput = prepared.text;
          Object.assign(runParams, prepared.params);
        } else if (hasFields) ({ text: runInput, params: runParams } = fieldInvocation(op, fieldAreas.map(w => w.querySelector('.io-field-area').value), runParams, fieldAreas.map(w => w.querySelector('.io-field-area'))));
        if (ioCtl) {
          const prepared = ioCtl.prepareInput(runInput, {
            params: runParams,
            acceptsBytes: !!op.acceptsBytes,
            rawBytes: !hasFields && inArea ? inArea._rawBytes : null,
            dir: state.dir,
          });
          runInput = prepared.text;
          ioCtl.reportWarnings(prepared.warnings);
          // 文本视图里的 rawBytes 只是 UTF-8 回编码，不能覆盖算法自己对 base64/dataURL
          // 文本的解释（否则小番茄等 acceptsBytes op 粘贴图片 base64 会被当成 PNG 字节）。
          // Explicit view ownership also accepts the selected text charset's
          // bytes. Legacy operations keep their own text interpretation.
          if (op.acceptsBytes && prepared.bytes && (prepared.source !== "text" || prepared.options.presentationOwner === 'view')) {
            runParams.rawBytes = prepared.bytes;
            runParams.rawFileName = inArea && inArea._rawFileName;
          }
        }
        const out = await runOpOffThread(op.id, runInput, runParams, { dir: state.dir });
        if (seq !== _convSeq || !outArea.isConnected) return;
       // 对象产物协议与 convert() 同口径：text 进输出框，files 渲染下载按钮。
        let outText = out, outFiles = null;
        if (out && typeof out === "object") { outText = out.text != null ? out.text : ""; outFiles = "files" in out ? productFileEntries(out) : null; }
        rememberOpOutput(op.id, out, outText, outFiles, runParams);
        applyOpOutput(_lastOpOutput);
        outArea.__opFeedback?.set(productExecutionStatus(out).status === "ok" ? "success" : "error");
      } catch (e) {
        if (seq !== _convSeq || !outArea.isConnected) return;
        _lastOpOutput = null;
        const msg = e.message === "timeout" ? t("ui.workbench.timeout") : (e.message === "cancelled" ? t("ui.workbench.cancelled") : "✗ " + e.message);
        outArea.value = msg;
        outArea.classList.toggle("error", e.message !== "cancelled");
        renderOutMedia(mediaBox, "");
        outArea.__opFeedback?.set(e.message === "cancelled" ? "cancelled" : "error");
        if (e.message !== "cancelled" && e.message !== "timeout") syncFormatRecovery(e.message); else syncFormatRecovery("");
      }
      return;
    }
    convert();
  });
 // Ctrl+Enter / 拖入文件 / 选择文件与运行按钮同口径——显式重 op 一律复用
 // runAct 监听器走 Worker 通道（busy 卡/取消/超时文案/对象产物渲染均由其处理），不再经
 // convert() 在主线程同步直跑（旧旁路实测 883ms 级长任务）。轻 op 行为不变（仍 convert()）。
 // 函数声明提升：上方 fieldAreas 的 keydown 闭包可先引用（触发时本函数体早已可用）。
  function triggerConvert() {
   // 图像惰执行 op（canvas 重算系）：拖入/选文件/快捷键等自动路径不跑——填好输入后
   // 输出区放「待执行」提示 + 转换按钮呼吸高亮，点按钮才执行（恒烈 2026-10-12）。
    if (isLazyRunOp(op.id)) { markPendingRun(); return; }
    if (isExplicitRunOp(op.id) && (op.run || op.requiresWorker) && !op.requiresBridge
      && (op.requiresWorker || currentRandMode() === RAND_MODES.SYSTEM)) runAct.click();
    else convert();
  }
 // 惰执行 pending 态：输出区占位 + 转换按钮高亮；点击按钮（runAct click）时清除。
  function markPendingRun() {
    const outArea = document.getElementById("ioOut");
    if (_lastOpOutput?.opId === op.id && outArea?.value) { outArea.__opFeedback?.markStale(); return; }
    if (outArea) {
      outArea.value = lazyRunHint(opName(op));
      outArea.style.color = "";
      outArea.classList.remove("error");
      renderOutMedia(document.getElementById("ioOutMedia"), "");
    }
    runAct.classList.add("pending-run");
    outArea.__opFeedback?.set("pending");
  }
  const chainAct = el("button", { class: "act-btn io-chain", type: "button", title: t("ui.op.chainToInput"), "aria-label": t("ui.op.chainToInput") },
    msym("swap_vert"));
  chainAct.addEventListener("click", () => {
    const output = outAreaFullText(outArea);
    if (!output || _lastOpOutput?.opId !== op.id || outArea.classList.contains("error")) return;
    invalidateFileBytes(inArea);
    if (inArea.__symbolInput && isDual) {
      state.dir = state.dir === "encode" ? "decode" : "encode";
      inArea.__symbolInput.transferOutput(state.dir, output);
      updateDirSeg();
    } else {
      inArea.value = output;
      inArea.__symbolInput?.reset();
    }
    runAct.click();
  });

 // 导出报告：把本次运行的 op/参数/输入/输出/错误原样落成 MD（内嵌 JSON），不推断未验证结论。
  const reportAct = el("button", { class: "act-btn io-report", title: t("ui.op.report") }, msym("description"), " " + t("ui.op.report"));
  reportAct.addEventListener("click", () => {
    const r = buildOpReport(op);
    cloudWarnGate(() => downloadBytes(new TextEncoder().encode(r.md), r.name, "text/markdown;charset=utf-8"));
  });

 // 输入区主体：多字段模式渲染 fieldAreas；io=none 且无自定义实现 → 细提示条替代巨型输入框。
  const inputBody = el("div", { class: "io-input-body" }, hasFields
    ? el("div", { class: "io-fields" }, ...fieldAreas)
    : (showInput ? inArea : null));
  // 统一清空：程序化 .value="" 不触发 input 监听，必须显式撤销文件字节通道与占位标记，
  // 否则清空后再运行会用旧文件字节复活旧结果（结果归属错乱）。
  const invalidateFileBytes = (ta) => {
    if (!ta) return;
    ta._loadSeq = (ta._loadSeq || 0) + 1;
    ta._rawBytes = null;
    ta._rawFileName = null;
    ta._rawFileMime = null;
    ta._isFilePlaceholder = false;
  };
  const clearInputArea = (ta) => { if (!ta) return; ta.value = ""; invalidateFileBytes(ta); ta.__symbolInput?.reset(); };
  const symbolInput = showInput && !hasFields ? inputEditorModule?.attachOperationSymbolInput?.({
    container: inputBody, input: inArea, opId: op.id,
    getParams: () => state.params, getDirection: () => state.dir,
    locale: getLocale(), assetBase: document.baseURI,
    onEdit: () => { invalidateFileBytes(inArea); workspaceDrafts.save(); },
    onAutoConvert: () => triggerConvert(),
  }) : null;
  const clearAll = () => {
    _lastOpOutput = null;
    cancelOpRun();
    syncFormatRecovery("");
    clearInputArea(inArea);
    outArea.value = "";
    outArea.classList.remove("error"); outArea.style.color = "";
    outArea.__ioCoding?.formatOutput("");
    renderOutMedia(document.getElementById("ioOutMedia"), "");
    if (hasFields) fieldAreas.forEach((w) => clearInputArea(w.querySelector(".io-field-area")));
    inputBody.__gameInputEditor?.clear({ silent: true });
    // 在途结果归属：清空即作废未完成的转换，避免其迟到结果落回已清空的框。
    _convSeq++;
    outArea.__opFeedback?.set("idle");
  };

  const extraInputTools = el("div", { class: "io-tools-extra" }, fontDec, fontInc,
    hasFields ? null : toolBtn("select_all", t("ui.op.selectAll"), () => selectAllIO(inArea)),
    hasFields ? null : toolBtn("download", t("ui.op.export"), () => exportTextAsFile(inArea.value)),
    hasFields ? null : toolBtn("open_in_full", t("ui.expand.title"), () => {
      const seq = inArea._loadSeq || 0;
      openExpandModal(inArea.value, (val) => {
        if (!inArea.isConnected || (inArea._loadSeq || 0) !== seq) return;
        if (val === inArea.value) return;
        invalidateFileBytes(inArea);
        inArea.value = val;
        workspaceDrafts.save();
        triggerConvert();
      }, { modalTitle: t("ui.op.inTitle"), cancelLabel: t("ui.expand.cancel"), saveLabel: t("ui.expand.save"), closeOnClear: true });
    }),
  );
  const extraOutputTools = el('div', { class: 'io-tools-extra' },
    toolBtn('select_all', t('ui.op.selectAll'), () => selectAllIO(outArea)),
    toolBtn('open_in_full', t('ui.expand.title'), () => {
      openExpandModal(outAreaFullText(outArea), null, { modalTitle: t('ui.op.outTitle'), cancelLabel: t('ui.ci.close'), readonly: true });
    }));
  const keepToolVisible = event => {
    const tools = event.currentTarget, button = event.target.closest('button');
    if (!button || !tools.contains(button)) return;
    const bounds = tools.getBoundingClientRect(), rect = button.getBoundingClientRect();
    const delta = rect.left < bounds.left ? rect.left - bounds.left : Math.max(0, rect.right - bounds.right);
    if (delta) tools.scrollBy({ left: delta, behavior: 'instant' });
  };
  const feedback = createOpFeedback(outArea, runAct, { getInputIdentity: () => JSON.stringify([
    inArea.value, fieldAreas.map(w => w.querySelector('.io-field-area').value),
    state.params, state.dir, inArea._rawFileName || null, inArea.__ioCoding?.getState(),
  ]) });
  const markEditedResult = event => {
    if (event.target === outArea || event.target.closest('.io-pane-output, .io-coding-mount[data-scope="output"]')) return;
    if (feedback.matchesInput()) return;
    if (feedback.element.dataset.state === 'running') {
      _convSeq++; cancelOpRun(); feedback.set('pending');
      return;
    }
    feedback.markStale();
  };
  workbench.addEventListener('input', markEditedResult);
  workbench.addEventListener('change', event => {
    // Text controls already report input. Their later blur/change must not
    // invalidate a result calculated from that same edit (notably in WebKit).
    if (event.target.matches('select, input[type="checkbox"], input[type="radio"]')) markEditedResult(event);
  });
  outArea.__opFeedback = feedback;
  const formatRecoveryEl = el("div", { class: "op-format-recovery", hidden: true });
  const syncFormatRecovery = (errMsg = "") => {
    if (!errMsg) {
      formatRecoveryEl.replaceChildren();
      formatRecoveryEl.hidden = true;
      return;
    }
    const fieldsList = hasFields
      ? op.fields.map((f) => ({ key: f.key, el: document.getElementById("fld_" + f.key) })).filter((x) => x.el)
      : [];
    const rec = analyzeOpFormatRecovery(op, errMsg, {
      inArea: !hasFields && showInput ? inArea : null,
      fieldAreas: fieldsList,
      params: state.params,
    });
    if (!rec || !rec.actions.length) {
      formatRecoveryEl.replaceChildren();
      formatRecoveryEl.hidden = true;
      return;
    }
    formatRecoveryEl.replaceChildren(
      el("div", { class: "op-format-recovery-title" }, msym("warning"), el("span", {}, rec.hint)),
      el("div", { class: "op-format-recovery-actions" },
        ...rec.actions.map((act) => el("button", {
          type: "button", class: "chip-btn",
          onclick: () => {
            const changed = applyOpFormatRecovery(op, act, {
              inArea: !hasFields && showInput ? inArea : null,
              fieldAreas: fieldsList,
              params: state.params,
              invalidateFileBytes,
            });
            if (changed) {
              syncFormatRecovery("");
              toast(act.doneMsg || act.label);
              runAct.click();
            }
          },
        }, msym(act.glyph || "bolt"), el("span", {}, act.label))),
      ),
    );
    formatRecoveryEl.hidden = false;
  };
  outArea.__syncFormatRecovery = syncFormatRecovery;
  const b64StegHintEl = el("div", { class: "op-format-recovery", hidden: true });
  const syncB64StegHint = (rawInput = "") => {
    b64StegHintEl.replaceChildren();
    b64StegHintEl.hidden = true;
    if (op.id !== "base64" || state.dir !== "decode" || !rawInput || rawInput.length < 4) return;
    import("./core/base.js").then((mod) => {
      if (!b64StegHintEl.isConnected || state.opId !== "base64" || state.dir !== "decode") return;
      if (typeof mod.detectBase64StegoBits !== "function") return;
      const info = mod.detectBase64StegoBits(rawInput);
      if (!info || !info.hasStego) return;
      const preview = info.decodedPreview ? `「${info.decodedPreview.slice(0, 64)}」` : "(binary bits)";
      const hintMsg = t("ui.b64steg.hint", info.linesWithHidden, info.bitCount, preview);
      b64StegHintEl.replaceChildren(
        el("div", { class: "op-format-recovery-title" }, msym("visibility"), el("span", {}, hintMsg)),
        el("div", { class: "op-format-recovery-actions" },
          el("button", {
            type: "button", class: "chip-btn",
            onclick: () => {
              _pendingOpInput = { opId: "base64steg", text: rawInput };
              _pendingOpRun = true;
              selectOp("base64steg");
            },
          }, msym("bolt"), el("span", {}, t("ui.b64steg.open"))),
        ),
      );
      b64StegHintEl.hidden = false;
    }).catch(() => {});
  };
  outArea.__syncB64StegHint = syncB64StegHint;

  const io = el("div", { class: "io io-vert" },
  // 输入
    el("div", { class: "io-pane io-pane-input" },
      createIoEditorFrame(t('ui.op.inTitle'),
        el("div", { class: "io-pane-tools", onfocusin: keepToolVisible },
          hasFields ? null : toolBtn("undo", t("ui.op.undo"), () => inArea.__editHistory?.undo()),
          hasFields ? null : toolBtn("redo", t("ui.op.redo"), () => inArea.__editHistory?.redo()),
          hasFields ? null : toolBtn("content_paste", t("ui.op.paste"), event => {
            const sequence = inArea._loadSeq, epoch = workspaceDrafts.epoch;
            runControlAction(event.currentTarget, async () => {
              const value = await navigator.clipboard.readText();
              if (!inArea.isConnected || sequence !== inArea._loadSeq || epoch !== workspaceDrafts.epoch) return false;
              inArea.value = value; invalidateFileBytes(inArea); inArea.__symbolInput?.reset(); outArea.__opFeedback?.markStale();
            }, { failure: t('ui.toast.clipFail') });
          }),
          hasFields ? null : toolBtn("cloud_upload", t("ui.op.pickFile"), () => pickFileIntoArea(inArea, triggerConvert)),
          toolBtn("delete", t("ui.op.clear"), clearAll),
          extraInputTools,
        ),
      inputBody,
      ),
    ),
  // 动作条（居中）：转换 / 输出接下一轮输入 / 可选逐轮计算过程抽屉（SM4 / AES / cipherStepTrace）
    (() => {
      const traceBtn = (op.id === "sm4" || op.id === "aes" || op.id === "cipherStepTrace")
        ? el("button", {
            type: "button",
            class: "act-btn",
            onclick: async (e) => {
              const trigger = e.currentTarget;
              try {
                const { openCipherTraceDrawer } = await loadCipherTraceDrawer();
                const algGuess = op.id === "sm4" ? "SM4" : (op.id === "aes" ? "AES-128" : (state.params?.alg || "SM4"));
                openCipherTraceDrawer({
                  triggerEl: trigger,
                  alg: algGuess,
                  dir: state.dir === "decode" ? "decrypt" : "encrypt",
                  mode: state.params?.mode || "ECB",
                  padding: state.params?.padding || "none",
                  key: state.params?.key || "",
                  iv: state.params?.iv || "",
                  data: inArea ? inArea.value : "",
                  dataEnc: state.params?.dataEnc || state.params?.inEnc || "hex",
                });
              } catch (err) {
                toast(String(err && err.message || err));
              }
            },
          }, msym("visibility"), el("span", {}, tl("ui.cipherTrace.openBtn", "计算过程", "Step Trace")))
        : null;
      return el("div", { class: "io-actions" }, runAct, chainAct, traceBtn);
    })(),
 // 输出
    el("div", { class: "io-pane io-pane-output" },
      createIoEditorFrame(t('ui.op.outTitle'),
        el("div", { class: "io-pane-tools", onfocusin: keepToolVisible },
          toolBtn("content_copy", t("ui.op.copy"), event => copyPlainText(outAreaFullText(outArea), t('ui.toast.copied'), event.currentTarget)),
          toolBtn("download", t("ui.op.export"), () => exportTextAsFile(outAreaFullText(outArea))),
          extraOutputTools,
        ),
      outArea,
      ),
      el("div", { class: "io-report-footer" }, feedback.element, reportAct),
      formatRecoveryEl,
      b64StegHintEl,
 // 出图类 op 的图片预览区（convert 检测输出中的 data:image URL 后填充，可预览+下载）。
      el("div", { class: "io-out-media", id: "ioOutMedia" }),
    ),
  );
  if (!hasFields) attachCharCount(io.querySelector(".io-pane-input .io-pane-title"), inArea);
  attachCharCount(io.querySelector(".io-pane-output .io-pane-title"), outArea, () => outAreaFullText(outArea));
  data.append(io);
  const historyEditor = inputEditorModule?.attachFeedbackHistoryEditor?.({ container: inputBody, input: inArea, op, onRun: () => runAct.click(), onEdit: () => { invalidateFileBytes(inArea); workspaceDrafts.save(); }, locale: getLocale() });
  const gameEditor = inputEditorModule?.mountGameInputEditor?.({
    container: inputBody, op, fieldAreas, getParams: () => state.params,
    onParamsChange: patch => { Object.assign(state.params, patch); },
    onRun: () => runAct.click(), locale: getLocale(),
  }) || inputEditorModule?.attachGamePuzzleEditor?.({
    container: inputBody, input: inArea, fieldAreas, op, getParams: () => state.params,
    onParamsChange: patch => {
      Object.assign(state.params, patch);
      for (const [k, v] of Object.entries(patch)) {
        const ctrl = paramBar.querySelector('#p_' + k);
        if (ctrl && ctrl.value !== String(v)) ctrl.value = String(v);
      }
    },
    onRun: () => runAct.click(),
    onEdit: () => { invalidateFileBytes(inArea); workspaceDrafts.save(); },
    locale: getLocale(),
  });
  if (gameEditor) {
    runAct.addEventListener("click", event => {
      try { gameEditor.prepare(); }
      catch (error) { event.preventDefault(); event.stopImmediatePropagation(); outArea.value = error.message; outArea.classList.add("error"); feedback.set("error"); }
    }, { capture: true });
    paramBar.addEventListener("input", () => gameEditor.syncParams());
    paramBar.addEventListener("change", () => gameEditor.syncParams());
  } else if (!historyEditor && op.inputEditor?.kind !== "symbol-keyboard") {
    import("./ui/visualContractPanel.js").then(mod => {
      if (!inputBody.isConnected) return;
      const vPanel = mod.mountVisualContractPanel?.({
        container: inputBody,
        op,
        input: inArea,
        getParams: () => state.params,
        onParamsChange: patch => {
          Object.assign(state.params, patch);
          for (const [k, v] of Object.entries(patch)) {
            const ctrl = paramBar.querySelector("#p_" + k);
            if (ctrl && ctrl.value !== String(v)) ctrl.value = String(v);
          }
          workspaceDrafts.save();
        },
        onInputChange: () => { invalidateFileBytes(inArea); workspaceDrafts.save(); },
        locale: getLocale(),
      });
      if (vPanel) {
        syncIoEditorFrame(inputBody);
        paramBar.addEventListener("input", () => vPanel.sync());
        paramBar.addEventListener("change", () => vPanel.sync());
        inArea.addEventListener("input", () => { if (vPanel.family === "square") vPanel.sync(); });
      }
    }).catch(() => {});
  }
  syncIoEditorFrame(inputBody);

  attachIoCodingToolbar(outArea, {
    mount: outputCodingMount,
    scope: "output",
    onChange: () => rerenderOpOutput(),
    getOp: () => op,
    getParams: () => state.params,
    getDir: () => state.dir,
  });
  function syncInputVisibility() {
    if (!hasFields) {
      const current = getCustomImpl(op.id);
      const next = ioMode !== "none" || !!op.acceptsBytes || !!(current?.enabled && current.code?.trim());
      if (next !== showInput) {
        showInput = next;
        if (showInput) inputBody.replaceChildren(inArea);
        else inputBody.replaceChildren();
      }
    }
    workbench.dataset.inputMode = showInput ? (hasFields ? "fields" : "text") : "none";
    io.querySelector('.io-pane-input').hidden = !showInput;
    if (showInput) {
      noInputNote.remove();
      io.querySelector('.io-actions').append(chainAct);
    } else {
      config.append(noInputNote);
      chainAct.remove();
    }
    chainAct.disabled = hasFields;
    for (const button of io.querySelectorAll(".io-pane:first-child .io-pane-tools button")) button.disabled = !showInput;
    inputCodingMount.hidden = !showInput || hasFields;
    if (!inputCodingMount.hidden && !inArea.__ioCoding) attachIoCodingToolbar(inArea, {
      mount: inputCodingMount,
      outArea,
      onChange: () => triggerConvert(),
      getOp: () => op,
      getParams: () => state.params,
      getDir: () => state.dir,
    });
  }
  syncInputVisibility();

 // 不做 input 实时转换（增删过程性能浪费）。Ctrl+Enter 快捷触发。
  inArea.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); triggerConvert(); }
  });
 // 编辑框记事本化——Ctrl+S 导出输入内容为 .txt（Ctrl+Z 撤销走 contenteditable 原生）。
  attachEditorShortcuts(inArea);
  attachEditorShortcuts(outArea);

 // 所有 op 输入框都继承首页智能框——无条件支持拖入文件（isTextFile 判定：文本读进框
 // 二进制才转 hex）。原先只在 !hasFields 时挂，导致带参 op（加密/编码带 key 的）拖文件无智能识别。
  attachDropDecode(inArea, triggerConvert, () => ({ op: currentBatchOp(), params: { ...state.params } }));

 // 编辑框右键文本处理菜单（智能分段/删空格换行/大小写/反转/金额转中文…）。
 // op 框不走 editorToolbar，故在此直接挂 attachTextContextMenu。输入框可写（onChange 触发转换）
  // 输出框只读（菜单自动降级为复制/全选无损项），多字段模式每个 field 也挂。
  // onChange 走 triggerConvert（带 lazyRun 拦截）——右键粘贴 dataURL 对图像惰执行 op 不自动跑。
  attachTextContextMenu(inArea, { onChange: () => triggerConvert() });
  attachTextContextMenu(outArea, { readonly: true });
  if (hasFields) {
    for (const w of fieldAreas) {
      const ta = w.querySelector(".io-field-area");
      if (ta) attachTextContextMenu(ta);
    }
  }

  $ws.append(workbench);
  restoreFamScroll?.();

 // 科普卡（输出框下方）：首帧先占位并在下一帧延后装配，避免阻塞工作台首帧绘制
  renderEduCard(op.id);
  mountRelatedOpsSection($ws, op.id, { getOp, opName, onNavigate: (targetId) => selectOp(targetId) });

  const stopWorkbench = attachOpWorkbench(workbench);
  const family = config.querySelector(".fam-seg");
  if (family && !mountedFamily.dispose) mountedFamily.dispose = attachFamilyOverflow(family, { moreLabel: t("ui.workbench.moreAlgorithms"), ariaLabel: family.getAttribute("aria-label") });
  disposeOpWorkbench = () => { symbolInput?.destroy(); historyEditor?.dispose(); gameEditor?.dispose(); feedback.dispose(); stopWorkbench(); };
  if (family && mountedFamily.restoreFocus) {
    mountedFamily.restoreFocus = false;
    requestAnimationFrame(() => {
      if (family.isConnected) [...family.querySelectorAll('button.on')].find(button => !button.hidden)?.focus({ preventScroll: true });
    });
  } else if (inArea.isConnected && !family?.contains(document.activeElement)) inArea.focus({ preventScroll: true });
}

// ---- exe 型 op 渲染（requiresBridge）----
// GUI 型：无 params，点「启动」调 op.run 拉起本机 exe。
// CLI 型：有 params（含 stdin/文件 base64 等），点「启动」用当前参数跑一次，结果填结果区。
function renderExeOp(op) {
 // 参数栏（CLI 型可能有；GUI 型 params:[] 则不渲染）
  if (op.params && op.params.length) {
    const bar = el("div", { class: "op-params" });
    for (const d of op.params) bar.append(renderParam(op, d));
    $ws.append(bar);
  }

 // 结果显示区（只读，复用 io-area 样式）
  const resultArea = ioArea({ class: "io-area", placeholder: t("ui.op.launchResult"), readonly: true });
  resultArea.id = "ioOut"; // 复用 id，令 renderParam 里 convert() 调用不报错（exe 不实时转换，但参数改动会触发）
  resultArea.style.fontSize = state.ioFont + "px";

 // 启动按钮
  const launchBtn = el("button", { class: "act-btn primary" }, msym("terminal"), " " + t("ui.op.launch"));
  let running = false;
  launchBtn.addEventListener("click", async () => {
    if (running) return;
    running = true;
    launchBtn.disabled = true;
    const oldHtml = launchBtn.innerHTML;
    launchBtn.textContent = t("ui.op.launching");
    resultArea.classList.remove("error");
    resultArea.style.color = "";
    try {
      const out = await op.run("", state.params);
      resultArea.value = out;
    } catch (e) {
      resultArea.value = "✗ " + (e.message || t("ui.toast.convertFail"));
      resultArea.style.color = "var(--error)";
      resultArea.classList.add("error");
    } finally {
      running = false;
      launchBtn.disabled = false;
      launchBtn.innerHTML = oldHtml;
    }
  });

  const io = el("div", { class: "io io-vert" },
    el("div", { class: "io-actions" }, launchBtn),
    el("div", { class: "io-pane" },
      el("div", { class: "io-pane-head" },
        el("span", { class: "io-pane-title" }, t("ui.op.launchResult")),
        el("div", { class: "io-pane-tools" },
          toolBtn("content_copy", t("ui.op.copy"), event => copyPlainText(resultArea.value, t('ui.toast.copied'), event.currentTarget)),
        ),
      ),
      resultArea,
    ),
  );
  $ws.append(io);

 // 科普卡（若有）
  renderEduCard(op.id);
  mountRelatedOpsSection($ws, op.id, { getOp, opName, onNavigate: (targetId) => selectOp(targetId) });
}

// ---- 密码学密钥+密文一键尝试面板 ----
function renderCryptoTryAll(op) {
  const head = el("div", { class: "op-head" },
    el("div", { class: "op-title" }, opName(op)),
    opDescEl(op),
  );
  $ws.append(head);

  const cipherInput = ioArea({
    class: "io-area", placeholder: t("ui.crypto.cipherPlaceholder"),
    style: "min-height:100px",
  });
  const keyInput = el("input", {
    type: "text", class: "crypto-input",
    placeholder: t("ui.crypto.keyPlaceholder"), spellcheck: "false",
  });
  const ivInput = el("input", {
    type: "text", class: "crypto-input",
    placeholder: t("ui.crypto.ivPlaceholder"), spellcheck: "false",
  });
  const cribInput = el("input", {
    type: "text", class: "crypto-input",
    placeholder: t("ui.crypto.cribPlaceholder"), spellcheck: "false",
  });

  const form = el("div", { class: "crypto-form" },
    el("div", { class: "crypto-field" }, el("label", {}, t("ui.crypto.cipher")), cipherInput),
    el("div", { class: "crypto-field" }, el("label", {}, t("ui.crypto.key")), keyInput),
    el("div", { class: "crypto-field" }, el("label", {}, t("ui.crypto.iv")), ivInput),
    el("div", { class: "crypto-field" }, el("label", {}, t("ui.crypto.crib")), cribInput),
  );

  const runBtn = el("button", { class: "mid-btn primary crypto-run" }, msym("bolt"), " " + t("ui.crypto.run"));
  const outWrap = el("div", { class: "crypto-out" });

  runBtn.addEventListener("click", async () => {
    outWrap.innerHTML = "";
    const cipherText = cipherInput.value.trim();
    const keyText = keyInput.value.trim();
    const ivText = ivInput.value.trim();
    const crib = cribInput.value.trim();
    if (!cipherText || !keyText) {
      outWrap.append(el("div", { class: "onekey-empty" }, t("ui.crypto.needInput")));
      return;
    }
    outWrap.append(el("div", { class: "crypto-loading" }, t("ui.crypto.loading")));
    try {
      const cands = await cryptoTryAll({ cipherText, keyText, ivText, crib }, { targets: loadTargetConfig().targets });
      outWrap.innerHTML = "";
      if (!cands.length) {
        outWrap.append(el("div", { class: "onekey-empty" },
          t("ui.crypto.noMatch"),
          el("div", { class: "onekey-hint" }, t("ui.crypto.noMatchHint")),
        ));
        return;
      }
      for (const c of cands) {
        const algoLabel = c.algo + (c.mode ? "-" + c.mode : "") +
          (c.pad === true ? " PKCS7" : (c.pad === false ? " NoPadding" : "")) +
          "  ·  key:" + c.keyEnc + " cipher:" + c.cipherEnc +
          (c.ivEnc ? " iv:" + c.ivEnc : "");
        const cribTag = c.matchesCrib ? " ●" : "";
        const isLong = c.plaintext.length > 500;
        const valEl = el("div", { class: "ok-val" });
        highlightResult(valEl, c.plaintext, c.signals);
        const card = el("div",
          { class: "onekey-card" + (c.matchesCrib ? " crib-hit" : ""),
            title: t("ui.op.copy"),
            onclick: event => copyPlainText(c.plaintext, t('ui.toast.copiedResult'), event.currentTarget) },
          el("div", { class: "ok-name" }, algoLabel + "　·　" + t("ui.home.confidence") + " " + (c.confidence * 100).toFixed(0) + "%" + cribTag),
          valEl,
        );
        if (isLong) {
          const expandBtn = el("span", { class: "ok-expand" }, t("ui.crypto.expand", c.plaintext.length));
          let expanded = false;
          expandBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            expanded = !expanded;
            if (expanded) { valEl.textContent = c.plaintext; expandBtn.textContent = t("ui.crypto.collapse"); }
            else { valEl.textContent = c.plaintext.slice(0, 500) + " …"; expandBtn.textContent = t("ui.crypto.expand", c.plaintext.length); }
          });
          card.append(expandBtn);
        }
        outWrap.append(card);
      }
    } catch (e) {
      outWrap.innerHTML = "";
      outWrap.append(el("div", { class: "file-report-error" }, t("ui.crypto.runFail", (e && e.message ? e.message : String(e)))));
    }
  });

  const toolbar = el("div", { class: "crypto-toolbar" }, runBtn);
  $ws.append(form, toolbar, outWrap);
  renderEduCard(op.id);
  cipherInput.focus();
}

function toolBtn(icon, title, onclick) {
  return el("button", { class: "tool-btn", type: "button", title, "aria-label": title, onclick }, msym(icon));
}
function midBtn(icon, title, onclick, primary) {
  return el("button", { class: "mid-btn" + (primary ? " primary" : ""), title, onclick }, msym(icon));
}

function updateDirSeg() {
  updateOperationLabels();
  const seg = document.getElementById("dirSeg");
  if (!seg) return;
  const [enc, dec] = seg.querySelectorAll("button");
  enc.className = state.dir === "encode" ? "on" : "";
  dec.className = state.dir === "decode" ? "on" : "";
  for (const control of document.querySelectorAll("#opConfig [data-op-direction]")) {
    control.hidden = control.dataset.opDirection !== state.dir;
  }
  for (const field of document.querySelectorAll("#workspace [data-field-directions]")) {
    const dirs = field.dataset.fieldDirections.split(",");
    const modeHidden = Boolean(field.dataset.fieldMode && !String(field.dataset.fieldMode).split(",").includes(String(state.params.mode ?? "")));
    field.hidden = !dirs.includes(state.dir) || modeHidden;
  }
  // The shared segmented controller observes selection and updates its indicator.
}

function operationLabel(op, direction, params, fallback) {
  const key = operationActionLabelKey(op, direction, params);
  return t(key || fallback || (direction === 'run' ? 'ui.op.convert' : `ui.op.${direction}`));
}

function updateOperationLabels() {
  if (state.view !== 'op') return;
  const op = getOp(state.opId); if (!op) return;
  for (const id of ['ioIn', 'ioOut']) document.getElementById(id)?.__ioCoding?.refresh();
  document.getElementById('ioIn')?.__symbolInput?.refresh();
  updateOperationTags(document.querySelector('[data-op-tags]'), op, state.params);
  const buttons = document.querySelectorAll('#dirSeg > button');
  for (const [index, direction] of ['encode', 'decode'].entries()) {
    const label = operationLabel(op, direction, state.params);
    if (buttons[index] && buttons[index].textContent !== label) buttons[index].textContent = label;
  }
  const dual = op.encode && op.decode;
  const direction = dual ? state.dir : op.run ? 'run' : op.decode ? 'decode' : 'encode';
  const node = document.querySelector('[data-operation-action]');
  const label = operationLabel(op, direction, state.params, dual || op.run ? 'ui.op.convert' : undefined);
  if (node && node.textContent !== label) node.textContent = label;
}

const MASK_CSS_SUPPORTED = typeof document !== "undefined" && (() => {
  try { const i = document.createElement("input"); return "webkitTextSecurity" in i.style; } catch { return false; }
})();
// 遮罩态读取：textarea / CSS 遮罩输入框看 .is-masked；不支持的浏览器 input 看原生 type=password。
function isMasked(input) {
  if (!input) return false;
  if (input.tagName === "TEXTAREA") return input.classList.contains("is-masked");
  if (input.dataset && input.dataset.maskCss === "1") return input.classList.contains("is-masked");
  return input.type === "password";
}
// 遮罩切换：支持 -webkit-text-security 时统一加/去 .is-masked（样式层遮蔽，value 仍为明文供运算）；
// 不支持时 input 退回 type=password（原生圆点），textarea 由 app.css 的 @supports 分支做等价遮蔽。
function applyMask(input, masked) {
  if (!input) return;
  if (input.tagName === "TEXTAREA") { input.classList.toggle("is-masked", !!masked); return; }
  if (input.dataset && input.dataset.maskCss === "1") { input.classList.toggle("is-masked", !!masked); return; }
  input.type = masked ? "password" : "text";
}
function makeMaskedInput(attrs) {
  const cssMask = MASK_CSS_SUPPORTED;
  const inp = el("input", { ...attrs, type: cssMask ? "text" : "password" });
  if (cssMask) { inp.dataset.maskCss = "1"; inp.classList.add("is-masked"); }
  return inp;
}
// 眼睛按钮：当前遮罩→显示「眼睛」(点=显示)，当前可见→显示「闭眼」(点=隐藏)。
// aria-pressed=true 表示处于遮罩态；点击时先读当前态取反，再同步图标/title/aria 三处。
function secretEyeButton(getInput, getWrap, opts = {}) {
  const defaultHidden = opts.defaultHidden !== false;
  const sync = (masked) => {
    btn.innerHTML = "";
    btn.append(msym(masked ? "visibility" : "visibility_off"));
    btn.title = t(masked ? "ui.io.showSecret" : "ui.io.hideSecret");
    btn.setAttribute("aria-label", btn.title);
    btn.setAttribute("aria-pressed", String(!masked));
  };
  const btn = el("button", {
    type: "button", class: "exp-btn param-bigta-btn secret-eye-btn",
    title: t(defaultHidden ? "ui.io.showSecret" : "ui.io.hideSecret"),
    "aria-label": t(defaultHidden ? "ui.io.showSecret" : "ui.io.hideSecret"),
    "aria-pressed": String(!defaultHidden),
  }, msym(defaultHidden ? "visibility" : "visibility_off"));
  btn.addEventListener("click", () => {
    const input = getInput();
    if (!input) return;
    const nextMasked = !isMasked(input);
    applyMask(input, nextMasked);
    sync(nextMasked);
  });
  return btn;
}
const REVEALABLE_KEY_RE = /^(key|keys|dict|seed|salt|keyword|alphabet|pass|pwd|password|secret|token|nonce|iv)$/i;

function renderParam(op, d) {
  const wrap = el("div", { class: "param" });
  const id = "p_" + d.key;
  // labelKey 优先，缺失/未翻译时经 tParam 按当前语言本地化（en/国际语言走英文参数词典兜底）；选项与占位符同理。
  const plabel = (x) => {
    if (!x) return "";
    if (x.labelKey) {
      const s = t(x.labelKey);
      if (s && s !== x.labelKey) return s;
    }
    return x.label != null ? tParam(x.label) : "";
  };
  const pplaceholder = (x) => {
    if (!x) return "";
    if (x.placeholderKey) {
      const s = t(x.placeholderKey);
      if (s && s !== x.placeholderKey) return s;
    }
    return x.placeholder ? tParam(x.placeholder) : "";
  };
  const ptext = (x) => (x && typeof x === "object" ? (x.label != null || x.labelKey ? plabel(x) : tParam(String(x.value ?? x))) : tParam(String(x)));
  // 参数框可按 mode 参数显隐（与字段框 data-field-mode 同一语义）：op 在 params 上声明 mode。
  // mode 可为单值或逗号分隔的多值（同一参数框在多个模式显示）。
  if (d.mode) { wrap.dataset.paramMode = d.mode; wrap.hidden = !String(d.mode).split(",").includes(state.params.mode); }
  if (d.visibleWhen) {
    const conditions = Object.entries(d.visibleWhen);
    if (!conditions.every(([key]) => op.params.some(parameter => parameter.key === key && ['select', 'bool'].includes(parameter.type) && parameter.sensitive !== true))) throw new Error('Parameter visibility requires public finite choices');
    wrap.dataset.conditionalParam = '';
    // 值可以是单值（精确匹配）或数组（任一命中即显示）。
    // 数组用于「参数在多个选项下都要显示」的场景，例如 exportScope 选 range 或 both
    // 时范围爆破子参数都要出现——单值匹配表达不了「或」，只能退化成只匹配一个选项。
    const matches = (key, value) => {
      const current = state.params[key];
      return Array.isArray(value) ? value.some(v => current === v) : current === value;
    };
    wrap.__updateVisibility = () => { wrap.hidden = !conditions.every(([key, value]) => matches(key, value)); };
    wrap.__updateVisibility();
  }
  if (d.type === "bool") {
    const cb = el("input", { type: "checkbox", id });
    cb.checked = !!state.params[d.key];
    cb.addEventListener("change", () => { state.params[d.key] = cb.checked; document.querySelectorAll('#workspace [data-conditional-param]').forEach(box => box.__updateVisibility?.()); convert("param"); });
    wrap.append(
      el("label", { class: "switch", for: id }, cb, el("span", { class: "track" }), el("span", { class: "knob" })),
      el("label", { for: id }, plabel(d)),
    );
  } else if (d.type === "select" && d.control === "segmented") {
    wrap.style.gridColumn = "1 / -1";
    const label = el("label", { id: id + "_label" }, plabel(d));
    const segment = el("div", { id, class: "dir-seg param-segmented", role: "group", "aria-labelledby": id + "_label", "data-segment-key": op.id + ":" + d.key });
    let current = String(state.params[d.key] ?? d.default ?? "");
    const sync = () => { for (const button of segment.querySelectorAll("button")) { const selected = button.dataset.value === current; button.classList.toggle("on", selected); button.setAttribute("aria-pressed", String(selected)); button.tabIndex = selected ? 0 : -1; } };
    Object.defineProperty(segment, "value", { get: () => current, set: value => { current = String(value); sync(); } });
    for (const option of d.options || []) {
      const value = String(option.value ?? option);
      segment.append(el("button", { type: "button", "data-value": value, onclick: () => { segment.value = value; segment.dispatchEvent(new Event("change", { bubbles: true })); } }, ptext(option)));
    }
    segment.addEventListener("change", () => {
      state.params[d.key] = current;
      document.querySelectorAll('#workspace [data-conditional-param]').forEach(box => box.__updateVisibility?.());
      if (d.key === "mode") {
        for (const field of document.querySelectorAll("#workspace [data-field-mode]")) {
          const dirs = field.dataset.fieldDirections ? field.dataset.fieldDirections.split(",") : null;
          field.hidden = !String(field.dataset.fieldMode).split(",").includes(String(current)) || Boolean(dirs && !dirs.includes(state.dir));
        }
        for (const box of document.querySelectorAll("#workspace [data-param-mode]")) box.hidden = !String(box.dataset.paramMode).split(",").includes(current);
      }
      convert("param");
    });
    sync(); wrap.append(label, segment);
  } else if (d.type === "select") {
    const sel = el("select", { id });
    for (const o of d.options || []) sel.append(el("option", { value: o.value ?? o }, ptext(o)));
    sel.value = state.params[d.key];
    sel.addEventListener("change", () => {
      state.params[d.key] = sel.value;
      document.querySelectorAll('#workspace [data-conditional-param]').forEach(box => box.__updateVisibility?.());
      if (d.key === "mode") {
        for (const field of document.querySelectorAll("#workspace [data-field-mode]")) {
          const dirs = field.dataset.fieldDirections ? field.dataset.fieldDirections.split(",") : null;
          field.hidden = !String(field.dataset.fieldMode).split(",").includes(String(sel.value)) || Boolean(dirs && !dirs.includes(state.dir));
        }
        for (const box of document.querySelectorAll("#workspace [data-param-mode]")) {
          box.hidden = !String(box.dataset.paramMode).split(",").includes(sel.value);
        }
      }
      convert("param");
    });
    wrap.append(el("label", { for: id }, plabel(d)), sel);
  } else if (d.type === "number") {
 // M3 stepper 自实现，替代浏览器原生 spinner。[−][input][＋] flex 容器。
    const min = d.min ?? null, max = d.max ?? null, step = d.step ?? 1;
    const numericSecret = !!d.sensitive || REVEALABLE_KEY_RE.test(String(d.key));
    const ph = pplaceholder(d);
    const inp = numericSecret
      ? makeMaskedInput({ id, inputmode: "numeric", class: "stepper-inp", placeholder: ph, autocomplete: "off" })
      : el("input", { type: "text", inputmode: "numeric", id, class: "stepper-inp", placeholder: ph, autocomplete: "on" });
    inp.value = state.params[d.key] ?? "";
    const clamp = (n) => {
      if (Number.isNaN(n)) return n;
      if (min !== null && n < min) n = min;
      if (max !== null && n > max) n = max;
      return n;
    };
    const commit = (n) => {
      const v = clamp(n);
      state.params[d.key] = v;
      inp.value = Number.isNaN(v) ? "" : String(v);
      convert("param");
    };
    const bump = (dir) => {
      const cur = Number(inp.value);
      const base = Number.isNaN(cur) ? (min ?? 0) : cur;
      commit(base + dir * step);
    };
    inp.addEventListener("input", () => { state.params[d.key] = Number(inp.value); convert("param"); });
    inp.addEventListener("blur", () => { if (inp.value !== "") commit(Number(inp.value)); });
    const btn = (iconName, dir, label) => {
      const b = el("button", { type: "button", class: "stepper-btn", "aria-label": label, tabindex: "-1" }, msym(iconName));
      b.addEventListener("click", () => bump(dir));
      return b;
    };
    const box = el("div", { class: "stepper" }, btn("remove", -1, t("ui.op.stepDec")), inp, btn("add", 1, t("ui.op.stepInc")));
    if (numericSecret) wrap.append(el("label", { for: id }, plabel(d)), el("div", { class: "param-bigbox secret-field" }, box, secretEyeButton(() => inp, () => wrap, { defaultHidden: true })));
    else wrap.append(el("label", { for: id }, plabel(d)), box);
  } else if (d.ui === "bigText" || d.type === "textarea") {
    wrap.classList.add("param-big");
    if (d.sensitive) wrap.classList.add("param-sensitive");
    const ta = el("textarea", { id, class: "param-bigta", rows: String(Math.min(10, Math.max(3, d.rows ?? 5))),
      placeholder: pplaceholder(d), spellcheck: "false", autocomplete: "off" });
    ta.value = state.params[d.key] ?? "";
    if (d.sensitive) applyMask(ta, true); // 敏感 textarea 初始遮罩（圆点，非模糊）
    attachEditHistory(ta);
    ta.addEventListener("input", () => { state.params[d.key] = ta.value; convert("param"); });
    const box = el("div", { class: "param-bigbox" + (d.sensitive ? " secret-field" : "") }, ta, d.sensitive ? secretEyeButton(() => ta, () => wrap) : null);
    wrap.append(el("label", { for: id }, plabel(d)), box);
  } else if (d.type === "password") {
    const inp = makeMaskedInput({ id, placeholder: pplaceholder(d), autocomplete: "off", spellcheck: "false" });
    inp.value = state.params[d.key] ?? "";
    inp.addEventListener("input", () => { state.params[d.key] = inp.value; convert("param"); });
    wrap.append(el("label", { for: id }, plabel(d)),
      el("div", { class: "param-bigbox secret-field" }, inp, secretEyeButton(() => inp, () => wrap)));
  } else if (d.type === "image") {
 // 图片参数：可点按钮选文件、可直接拖图进框，也可粘贴 base64/dataURL（值仍是字符串）
    const inp = el("input", { type: "text", id, placeholder: pplaceholder(d), spellcheck: "false", autocomplete: "off" });
    inp.value = state.params[d.key] ?? "";
    inp.addEventListener("input", () => { state.params[d.key] = inp.value; convert("param"); });
    const setFrom = (file) => {
      if (!file) return;
      const rd = new FileReader();
      rd.onload = () => { inp.value = String(rd.result || ""); state.params[d.key] = inp.value; convert("param"); };
      rd.readAsDataURL(file);
    };
    const fi = el("input", { type: "file", accept: "image/*" });
    fi.style.display = "none";
    fi.addEventListener("change", () => setFrom(fi.files && fi.files[0]));
    const pick = t("ui.op.pickImage");
    const btn = el("button", { type: "button", class: "exp-btn param-bigta-btn", title: pick, "aria-label": pick }, msym("upload"));
    btn.addEventListener("click", () => fi.click());
    inp.addEventListener("dragover", (e) => { e.preventDefault(); inp.classList.add("dragover"); });
    inp.addEventListener("dragleave", () => inp.classList.remove("dragover"));
    inp.addEventListener("drop", (e) => {
      e.preventDefault(); inp.classList.remove("dragover");
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) setFrom(f);
    });
    wrap.append(el("label", { for: id }, plabel(d)), el("div", { class: "param-bigbox" }, inp, btn), fi);
  } else if (d.ui === 'expandable' || EXPANDABLE_KEYS.has(d.key)) {
 // 密钥/IV/字典/替换表/crib 等长文本，用可展开输入框（加宽 + 展开 modal）
    const box = expandableInput({
      id, type: "text", value: state.params[d.key] ?? "", placeholder: pplaceholder(d),
      title: t("ui.expand.title"), modalTitle: plabel(d),
      cancelLabel: t("ui.expand.cancel"), saveLabel: t("ui.expand.save"),
      showExpandButton: false,
      onInput: (v) => { state.params[d.key] = v; convert("param"); },
    });
    const expInput = box.querySelector(".exp-input");
    const secret = !!d.sensitive || REVEALABLE_KEY_RE.test(String(d.key));
    if (secret) {
      if (MASK_CSS_SUPPORTED && expInput) expInput.dataset.maskCss = "1";
      const defaultHidden = !!d.sensitive;
      if (defaultHidden && expInput) applyMask(expInput, true);
      wrap.append(el("label", { for: id }, plabel(d)), el("div", { class: "param-bigbox secret-field" }, box, secretEyeButton(() => expInput, () => box, { defaultHidden })));
    } else {
      wrap.append(el("label", { for: id }, plabel(d)), box);
    }
  } else if (isAutoMultilineParam(d)) {
    wrap.classList.add("param-big");
    const ta = el("textarea", {
      id, class: "param-bigta param-auto-ta", rows: "3",
      placeholder: pplaceholder(d), spellcheck: "false", autocomplete: "off",
    });
    ta.value = state.params[d.key] ?? "";
    attachEditHistory(ta);
    ta.addEventListener("input", () => { state.params[d.key] = ta.value; convert("param"); });
    wrap.append(el("label", { for: id }, plabel(d)), el("div", { class: "param-bigbox" }, ta));
  } else {
    const numericSecret = d.type === "number" && (!!d.sensitive || REVEALABLE_KEY_RE.test(String(d.key)));
    const maskText = !!d.sensitive && d.type !== "number";
    const revealText = !d.sensitive && (d.type === "text" || d.type == null) && REVEALABLE_KEY_RE.test(String(d.key));
    const maskedField = numericSecret || maskText;
    // 遮罩字段走 makeMaskedInput（统一圆点遮罩；不支持 CSS 时退原生 password）；可显示密钥用普通 text 起（默认可见）。
    const inp = maskedField
      ? makeMaskedInput({ id, inputmode: numericSecret ? "numeric" : "text", placeholder: pplaceholder(d), autocomplete: "off", spellcheck: "false" })
      : el("input", { type: "text", inputmode: numericSecret ? "numeric" : "text", id, placeholder: pplaceholder(d), autocomplete: "on", spellcheck: "false" });
    inp.value = state.params[d.key] ?? "";
    inp.addEventListener("input", () => { state.params[d.key] = d.type === "number" ? Number(inp.value) : inp.value; convert("param"); });
    let dl = null;
    if (Array.isArray(d.datalist) && d.datalist.length) {
 // 候选清单（如常见系统字体）：datalist 供输入时下拉，不强制枚举
      dl = el("datalist", { id: id + "_dl" });
      for (const v of d.datalist) dl.append(el("option", { value: v }));
      inp.setAttribute("list", id + "_dl");
      if (d.localFonts && typeof window.queryLocalFonts === "function") {
 // 本机字体枚举需用户手势授权；不支持该 API 的浏览器不显示按钮
        const lfTitle = t("ui.op.localFonts");
        const fb = el("button", { type: "button", class: "exp-btn", title: lfTitle, "aria-label": lfTitle }, msym("text_fields"));
        fb.addEventListener("click", async () => {
          try {
            const fonts = await window.queryLocalFonts();
            const seen = new Set();
            dl.innerHTML = "";
            for (const f of fonts) if (!seen.has(f.family)) { seen.add(f.family); dl.append(el("option", { value: f.family })); }
            toast(t("ui.op.localFontsDone").replace("{0}", seen.size));
          } catch (e) { toast(t("ui.op.localFontsFail").replace("{0}", String(e && e.message || e))); }
        });
        wrap.append(el("label", { for: id }, plabel(d)), el("div", { class: "param-bigbox" }, inp, fb, dl));
      }
    }
    if (inp.parentElement) {
      // Local-font selection already mounted this field and its accessory.
    } else if (maskText || numericSecret) {
      wrap.append(el("label", { for: id }, plabel(d)), el("div", { class: "param-bigbox secret-field" }, inp, secretEyeButton(() => inp, () => wrap, { defaultHidden: true })));
    } else if (revealText) {
      wrap.append(el("label", { for: id }, plabel(d)), el("div", { class: "param-bigbox secret-field" }, inp, secretEyeButton(() => inp, () => wrap, { defaultHidden: false })));
    } else {
      wrap.append(el("label", { for: id }, plabel(d)), inp);
    }
    if (dl) wrap.append(dl);
  }
  const file = parameterFilePolicy(d);
  const input = wrap.querySelector(`#${CSS.escape(id)}`);
  attachParameterHints(wrap, input, { label: plabel(d), hint: tParam(d.hint || d.description || '') });
  if (input && ['text', 'password', 'textarea'].includes(d.type || 'text')) {
    const expand = true;
    const isSensitiveParam = !!d.sensitive || d.type === 'password';
    const wantsClean = !isSensitiveParam && input.type !== 'password' && !input.classList.contains('is-masked');
    const wantsMetrics = !isSensitiveParam && (
      d.ui === 'bigText' || d.type === 'textarea' || d.ui === 'expandable'
      || isAutoMultilineParam(d) || EXPANDABLE_KEYS.has(d.key)
      || String(state.params?.[d.key] ?? '').length >= 8
    );
    const metricKind = /^(hex|ct|cipher|iv|nonce|salt)/i.test(String(d.key)) ? 'hex' : 'auto';
    if (file || expand) attachParameterField(input, {
      container: input.closest('.param-bigbox') || input.closest('.exp-wrap') || input, expand, file,
      clean: wantsClean, metrics: wantsMetrics, metricKind,
      title: plabel(d),
      text: (key, ...args) => {
        if (key === 'sizeBadge') return isCnBaseLocale() ? `${args[0]} 字节 · ${args[1]} bit` : `${args[0]} B · ${args[1]} bit`;
        if (key === 'cleanWhitespace') return tl('ui.parameterFile.cleanWhitespace', '清理空格/换行', 'Clean whitespace/line breaks');
        if (key === 'cleaned') return tl('ui.parameterFile.cleaned', '已清理空白字符', 'Whitespace cleaned');
        return t(`ui.parameterFile.${key}`, ...args);
      },
      openEditor: openExpandModal,
      getContext: () => `${state.view}/${state.opId}/${state.dir}/${_wsRenderGeneration}/${state.params.mode ?? ''}/${state.params[file?.rawEncodingParam] ?? ''}`,
      parseFile: (bytes, options) => decodeParameterFile(bytes, file, { ...options, encoding: state.params[file?.rawEncodingParam] || 'utf8' }),
    });
  }
  return wrap;
}
// 首页目标特征默认值：常见 CTF flag 格式（正则）。软加权命中置顶高亮，不硬过滤
// 故默认填 flag 也不会误伤纯文本解码（纯文本仍正常出候选，只是不置顶）。
const DEFAULT_CRIB = "flag\\{|ctf\\{|key\\{|flag=|flag:";

// 判定为「密钥类」长文本参数的 key 名（用可展开输入框）
const EXPANDABLE_KEYS = new Set([
  "key", "iv", "dict", "table", "cover", "salt", "crib", "pairs",
  "alphabet", "keyword", "plaintext", "keystream", "password", "map",
]);

// ---- 执行转换 ----
// op 的 encode/decode/run 可返回值或 Promise（WebCrypto 类算法异步）。
// 用 _convSeq 防竞态：慢的异步结果回来时若已不是最新一次调用，丢弃。
let _convSeq = 0;
let _paramConvertTimer = 0;
let _paramFlush = false;

// 参数框输入防抖：不再每敲一个字符就跑一次转换。
function scheduleParamConvert() {
  clearTimeout(_paramConvertTimer);
  _paramConvertTimer = setTimeout(() => {
    _paramConvertTimer = 0;
    _paramFlush = true;
    try { convert("param"); } finally { _paramFlush = false; }
  }, 240);
}

let _lastOpOutput = null;

function rememberOpOutput(opId, value, outText, outFiles, params) {
  const p = { ...(params || {}) };
  delete p.rawBytes;
  delete p.rawFileName;
  _lastOpOutput = { opId, value, outText, outFiles, params: p, runId: newDraftIdentity() };
}

function outAreaFullText(outArea) {
  if (!outArea) return "";
  if (outArea.__fullText != null && outArea.value === outArea.__maskedText) return outArea.__fullText;
  return outArea.value;
}

function applyOpOutput(entry) {
  const outArea = document.getElementById("ioOut");
  if (!outArea || !entry) return;
  const inArea = document.getElementById("ioIn");
  const ctl = outArea.__ioCoding || (inArea && inArea.__ioCoding);
  let displayText;
  if (ctl) {
    const formatted = ctl.formatOutput(entry.value, { params: entry.params, op: getOp(entry.opId) });
    displayText = formatted.text;
    ctl.reportWarnings([...(formatted.warnings || []), ...productWarnings(entry.value)]);
  } else {
    displayText = entry.outText;
  }
  const masked = maskOversizedOutputText(displayText);
  const files = entry.outFiles ? entry.outFiles.slice() : [];
  if (masked.files.length) files.push(...masked.files);
  outArea.__maskedText = masked.masked ? masked.text : null;
  outArea.__fullText = masked.masked ? displayText : null;
  outArea.value = masked.text;
  const productState = productExecutionStatus(entry.value);
  outArea.style.color = productState.status === "ok" ? "" : "var(--error)";
  outArea.classList.toggle("error", productState.status !== "ok");
  outArea.__syncFormatRecovery?.(productState.error?.message || "");
  const mediaBox = document.getElementById("ioOutMedia");
  // 掩码后的文本已把 >128KB 的 data URL 换成提示 + 文件产物，避免媒体区重复下载按钮；
  // 未掩码时保持原行为（优先用 outText，兼容非文本视图）。
  // 文件产物里已有同尺寸图片时，文本 dataURL 不再重复预览（gifshuffle / lsbEmbed 等）。
  const fileImageSizes = new Set();
  for (const ent of files) {
    if (resolveImageMime(ent.mime, ent.bytes)) fileImageSizes.add(ent.bytes.length);
  }
  renderOutMedia(mediaBox, masked.masked ? masked.text : (entry.outText || masked.text), { imageSizes: fileImageSizes });
  renderOutFiles(mediaBox, files);
  if (productState.status === "ok" && getOp(entry.opId)?.inputEditor?.kind === "symbol-keyboard") {
    renderSymbolOutputStrip({
      container: mediaBox,
      opId: entry.opId,
      direction: state.dir,
      outputText: entry.outText || masked.text,
      params: entry.params,
      plaintextInput: document.getElementById("ioIn")?.value || "",
      locale: getLocale(),
      assetBase: document.baseURI,
      outputTextarea: outArea,
    });
  }
}

function rerenderOpOutput() {
  if (!_lastOpOutput) return;
  if (_lastOpOutput.opId !== state.opId) return;
  applyOpOutput(_lastOpOutput);
}

async function convert(src) {
  updateOperationLabels();
  if (src !== "param") clearTimeout(_paramConvertTimer);
  // 所有参数框的自动路径统一防抖；显式按钮/Ctrl+Enter 不走这里。
  if (src === "param" && !_paramFlush) { scheduleParamConvert(); return; }
  const seq = ++_convSeq;
  if (opRunBusy()) cancelOpRun();
  const operationDir = state.dir;
  const op = getOp(state.opId);
  if (!op) return;
  // 插件可声明 autoRun:false：参数改动只更新状态，不自动运算，等显式按钮/Ctrl+Enter。
  // 适用于数学/数论等「边输边算毫无意义且可能极重」的 op。
  if (src === "param" && op.autoRun === false) {
    const outAreaHint = document.getElementById("ioOut");
    if (_lastOpOutput?.opId === op.id && outAreaHint?.value) { outAreaHint.__opFeedback?.markStale(); return; }
    if (outAreaHint) {
      const localized = t("ui.op.manualRunHint", opName(op));
      outAreaHint.value = localized === "ui.op.manualRunHint" ? manualRunHint(opName(op)) : localized;
      outAreaHint.style.color = "";
      outAreaHint.classList.remove("error");
      renderOutMedia(document.getElementById("ioOutMedia"), "");
    }
    document.querySelector(".act-btn.primary")?.classList.add("pending-run");
    outAreaHint?.__opFeedback?.set("pending");
    return;
  }
  // 重运算 op 显式触发：src="param"（参数框逐键等自动路径）命中白名单不跑，
  // 输出区给「点击运行」占位；显式路径（转换按钮 / Ctrl+Enter，src 省略）照旧执行。
  // 仅 system 档走 Worker 通道（非 system 档在 runAct 里已改走主线程 convert）。
  if (src === "param" && isExplicitRunOp(op.id) && currentRandMode() === RAND_MODES.SYSTEM) {
    const outAreaHint = document.getElementById("ioOut");
    if (_lastOpOutput?.opId === op.id && outAreaHint?.value) { outAreaHint.__opFeedback?.markStale(); return; }
    if (outAreaHint) {
      outAreaHint.value = explicitRunHint(opName(op));
      outAreaHint.style.color = "";
      outAreaHint.classList.remove("error");
      renderOutMedia(document.getElementById("ioOutMedia"), "");
    }
    outAreaHint?.__opFeedback?.set("pending");
    return;
  }
 // 图像惰执行 op：参数框逐键改动也不自动跑（输出区放「待执行」占位），点转换才执行。
  if (src === "param" && isLazyRunOp(op.id)) {
    const outAreaHint = document.getElementById("ioOut");
    if (_lastOpOutput?.opId === op.id && outAreaHint?.value) { outAreaHint.__opFeedback?.markStale(); return; }
    if (outAreaHint) {
      outAreaHint.value = lazyRunHint(opName(op));
      outAreaHint.style.color = "";
      outAreaHint.classList.remove("error");
      renderOutMedia(document.getElementById("ioOutMedia"), "");
    }
    outAreaHint?.__opFeedback?.set("pending");
    return;
  }
  const inArea = document.getElementById("ioIn");
  const outArea = document.getElementById("ioOut");
  _lastOpOutput = null;
  if (!outArea) return;
 // 多字段模式下，从各字段框收集值，按 op.fieldsJoin（默认换行）拼成单一输入串。
  const hasFields = Array.isArray(op.fields) && op.fields.length > 0;
  const ioCtl = inArea && inArea.__ioCoding;
  let ioEffectiveView = ioCtl ? ioCtl.state.view : "text";
  if (ioCtl) {
    try { ioEffectiveView = ioCtl.resolveOptions({ params: state.params }).view; }
    catch { ioEffectiveView = ioCtl.state.view; }
  }
  const ioViewIsText = ioEffectiveView === "text";
  let text;
  let fieldValues = null;
  try { inArea?.__feedbackHistory?.prepare(); }
  catch (error) { outArea.value = error.message; outArea.classList.add("error"); outArea.__opFeedback?.set("error"); return; }
  const gameEditor = document.querySelector("#workspace .io-input-body")?.__gameInputEditor;
  let preparedGame = null;
  if (gameEditor) {
    try { preparedGame = gameEditor.prepare(); }
    catch (error) { outArea.value = error.message; outArea.classList.add("error"); outArea.__opFeedback?.set("error"); return; }
  }
  if (gameEditor?.kind === "game-puzzle" && preparedGame) {
    text = preparedGame.text;
    fieldValues = null;
  } else if (hasFields) {
    const vals = op.fields.map((f) => (document.getElementById("fld_" + f.key)?.value ?? ""));
    const activeFields = activeFieldsForDirection(op, operationDir);
    const activeEmpty = activeFields.every((f) => {
      const area = document.getElementById("fld_" + f.key);
      return (!area || !area._rawBytes) && (area?.value ?? "") === "";
    });
 // 全空则清空输出（等价单框空输入）
    if (activeEmpty && (op.encode || op.decode)) { outArea.value = ""; outArea.__opFeedback?.set("idle"); renderOutMedia(document.getElementById("ioOutMedia"), ""); return; }
 // 修复：run 单向 op（keygen 类无输入）空输入是合法调用，不放行会被上面的清空分支吞掉。
    fieldValues = vals;
    text = op.fieldsMode === "slots" ? "" : vals.join(op.fieldsJoin ?? "\n");
  } else if (inArea) {
    text = inArea.value;
    // hex/base64/escaped 视图下空串是合法字节输入，不能按「空输入」早退。
    if (text === "" && ioViewIsText && (op.encode || op.decode)) { outArea.value = ""; outArea.__opFeedback?.set("idle"); renderOutMedia(document.getElementById("ioOutMedia"), ""); return; }
  } else {
 // ：主输入框隐藏（io=none 且未启用自定义实现）→ 空输入直跑 run-only（keygen 类合法调用）。
    text = "";
  }
 // 用户勾选了「高级 · 自定义实现」且有代码 → 用用户代码替换本 op 实现。
 // 执行走 Worker 沙箱 + 超时硬杀；结果形态 {ok,out|error} 在此归一为字符串或抛错。
  const ci = getCustomImpl(state.opId);
  const useCi = ci && ci.enabled && ci.code && ci.code.trim();
  const fn = useCi
    ? (text, p) => runCustomWithTimeout({
        opId: state.opId, code: ci.code, dir: operationDir, input: text, params: p, rawBytes: p.rawBytes || null,
      }, { translate: t, onWarning: toast, confirmMainThread: message => window.confirm(message) }).then((r) => {
        // 主线程降级没有超时硬杀能力：结果里带 warning 时必须让用户看见，不能只写 console。
        if (r.warning) { try { ioCtl?.reportWarnings?.([r.warning]); } catch { /* 无输入工具栏时忽略 */ } }
        if (!r.ok) throw new Error(r.error + (r.line ? `（第 ${r.line} 行）` : ""));
        return r.out;
      })
    // 方向函数优先于 run：此前 op.run 永远压过 encode/decode，mimeMultipart 的 encode 实际不可达。
    : ((operationDir === "encode" ? op.encode : op.decode) || op.run);
 // 原始字节透传：op 声明 acceptsBytes 且输入框有拖入的真字节时
 // 通过 params.rawBytes 传给执行层（如 PNG 等需要真字节而非 hex 文本的 op）。
 // 未声明的 op 完全不受影响，params 里不注入 rawBytes。
  let callParams = { ...state.params };
  if (gameEditor?.kind === "game-puzzle" && preparedGame?.params) {
    callParams = { ...callParams, ...preparedGame.params };
  }
  try {
    if (fieldValues && op.fieldsMode === "slots") callParams = fieldInvocation(op, fieldValues, callParams, op.fields.map((f) => document.getElementById("fld_" + f.key))).params;
  } catch (error) {
    outArea.value = "✗ " + error.message; outArea.classList.add("error");
    outArea.style.color = "var(--error)"; outArea.__opFeedback?.set("error");
    outArea.__syncFormatRecovery?.(error.message);
    renderOutMedia(document.getElementById("ioOutMedia"), ""); return;
  }
  if (op.acceptsBytes && !hasFields && inArea && inArea._rawBytes) {
    callParams = { ...state.params, rawBytes: inArea._rawBytes, rawFileName: inArea._rawFileName };
  }
  if (ioCtl) {
    let prepared;
    try {
      prepared = ioCtl.prepareInput(text, {
        params: callParams,
        acceptsBytes: !!op.acceptsBytes,
        rawBytes: !hasFields && inArea ? inArea._rawBytes : null,
        dir: state.dir,
      });
    } catch (e) {
      outArea.value = "✗ " + (e.message || t("ui.toast.convertFail"));
      outArea.style.color = "var(--error)";
      outArea.classList.add("error");
      ioCtl.showError(e);
      renderOutMedia(document.getElementById("ioOutMedia"), "");
      outArea.__opFeedback?.set("error");
      outArea.__syncFormatRecovery?.(e.message || "");
      return;
    }
    text = prepared.text;
    ioCtl.reportWarnings(prepared.warnings);
    // 同 runAct：文本视图的 UTF-8 回编码不覆盖 op 对 base64/dataURL 文本的自行解释。
    if (op.acceptsBytes && !hasFields && prepared.bytes && (prepared.source !== "text" || prepared.options.presentationOwner === 'view')) {
      callParams = { ...callParams, rawBytes: prepared.bytes, rawFileName: inArea && inArea._rawFileName };
    }
  }
  try {
    _lastOpOutput = null;
    outArea.__syncFormatRecovery?.("");
    outArea.__opFeedback?.set("running");
    // server 档每次运行前异步取一次 → 填预取池 → core 同步消费。
    // 门禁：仅当档位 = server 且用户已在页面内确认条确认启用（serverArmed）才发请求；
    // 默认关闭 ⇒ 零网络请求。失败显式报错并中止本次运行，绝不回落。
    if (currentRandMode() === RAND_MODES.SERVER && serverArmed()) {
      // 取数量（默认 32，上限 1024）与自定义字段名随本地配置一并传入（core 不读存储）。
      const rc = loadRandConfig();
      await warmupServer({ count: rc.count, customField: rc.customField, auth: rc.auth }).catch((e) => {
        throw new Error(t("ui.rand.errFetch") + "：" + ((e && e.message) || String(e)));
      });
    }
    if (seq !== _convSeq || !outArea.isConnected) return;
    // 异步操作前设占位，防用户误判卡死（v0.1.5：压缩/解压可能走 2s 超时 → 纯 JS 兜底）
    outArea.value = t("ui.crypto.loading");
    outArea.style.color = "";
    outArea.classList.remove("error");
    renderOutMedia(document.getElementById("ioOutMedia"), "");
    if (!useCi && isProtectedSmOp(op.id)) {
      await ensureSmModuleReady();
      if (seq !== _convSeq || !outArea.isConnected) return;
    }
    // 联网查询红线（agent.md §3.1）：凡启用联网撤销查询，必须先弹出明确联网申请确认窗
    if (op.id === "certRevocationCheck" && (callParams.online === true || callParams.online === "true")) {
      const { requestNetworkConsent } = await loadNetworkConsentModal();
      callParams = {
        ...callParams,
        confirmNetwork: (req) => requestNetworkConsent({ ...req, triggerEl: document.activeElement instanceof HTMLElement ? document.activeElement : null }),
      };
    }
    const out = await withLimitContext(callParams, () => fn(text, callParams));
    if (seq !== _convSeq || !outArea.isConnected) return; // 有更新的一次转换，丢弃本次
    // 产物协议：返回 {text, files:[...]} 对象 → text 进 outArea，files 渲染下载按钮；
    // 字符串返回走旧路径完全不变。
    let outText = out, outFiles = null;
    if (out && typeof out === "object") {
      outText = out.text != null ? out.text : "";
      outFiles = "files" in out ? productFileEntries(out) : null;
    }
    rememberOpOutput(op.id, out, outText, outFiles, callParams);
    applyOpOutput(_lastOpOutput);
    outArea.__opFeedback?.set(productExecutionStatus(out).status === "ok" ? "success" : "error");
    outArea.__syncB64StegHint?.(op.id === "base64" && state.dir === "decode" ? text : "");
  } catch (e) {
    if (seq !== _convSeq || !outArea.isConnected) return;
    _lastOpOutput = null;
    outArea.value = "✗ " + (e.message || t("ui.toast.convertFail"));
    outArea.style.color = "var(--error)";
    outArea.classList.add("error");
    if (ioCtl) ioCtl.showError(e);
    renderOutMedia(document.getElementById("ioOutMedia"), "");
    outArea.__opFeedback?.set("error");
    outArea.__syncFormatRecovery?.(e.message || "");
    outArea.__syncB64StegHint?.("");
  }
}

// 语言下拉菜单：列全 20 语言（各显自称名），当前语言高亮。选中即 setLocale
// （懒加载语言 await 拉字典 → onLocaleChange 全量重渲染）。点菜单外/再点按钮关闭。
let _langMenu = null;
function closeLangMenu() {
  if (_langMenu) { const closing = _langMenu; _langMenu = null; exitSurface(closing, () => closing.remove()); }
  document.removeEventListener("click", onLangOutside, true);
}
function onLangOutside(e) {
  if (_langMenu && !_langMenu.contains(e.target) && !e.target.closest("#btnLang")) closeLangMenu();
}
function toggleLangMenu(anchor) {
  if (_langMenu) { closeLangMenu(); return; }
  const cur = getLocale();
  const menu = el("div", { class: "lang-menu", role: "menu" });
  for (const code of locales()) {
    const meta = LOCALE_META[code] || { name: code };
    const item = el("div", {
      class: "lang-menu-item" + (code === cur ? " active" : ""),
      role: "menuitem",
      tabindex: "0",
      onclick: () => { closeLangMenu(); setLocale(code); },
      ...keyBtn(() => { closeLangMenu(); setLocale(code); }),
    },
      el("span", { class: "lang-menu-name" }, meta.name),
      meta.dir === "rtl" ? el("span", { class: "lang-menu-tag" }, "RTL") : null,
    );
    menu.appendChild(item);
  }
  const r = anchor.getBoundingClientRect();
  menu.style.position = "fixed";
  menu.style.top = r.bottom + 4 + "px";
  // 纯物理 left 定位 + 溢出保护。不用 insetInlineEnd：菜单 append 到 body，
  // RTL 语言下 body dir=rtl 会把 inline-end 映射成物理 left，值却是「右缘距视口右」
  // 语义 → 菜单飞到对侧 = 偏移 bug。物理坐标不受 dir 影响。
  menu.style.visibility = "hidden";
  document.body.appendChild(menu);
  const mw = menu.offsetWidth;
  // 默认菜单右缘对齐 anchor 右缘（语言按钮在顶栏，右对齐更贴合）
  let left = r.right - mw;
  if (left < 4) left = r.left;                                   // 溢出左边 → 改左缘对齐
  if (left + mw > window.innerWidth - 4) left = window.innerWidth - 4 - mw; // 溢出右边 → 钳制
  menu.style.left = Math.max(4, left) + "px";
  menu.style.visibility = "";
  _langMenu = menu;
  enterSurface(menu, -4);
  setTimeout(() => document.addEventListener("click", onLangOutside, true), 0);
}

// ============ 昼夜切换（三态：system / light / dark，默认 system 跟随系统）============
// THEME_KEY 持久化用户偏好；无存储时默认 "system"（跟随系统明暗，产品裁决4）。
const THEME_KEY = "ebctf-theme";
// 系统明暗判定（prefers-color-scheme）。matchMedia 不可用时兜底 dark。
function systemPrefersDark() {
  try { return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches; }
  catch { return true; }
}
// 偏好 → 实际明暗："system" 查系统；否则用偏好本身。
function resolveTheme(pref) {
  if (pref === "light" || pref === "dark") return pref;
  const variant = themeVariant(pref);
  if (variant) return variant.dark ? "dark" : "light";
  return systemPrefersDark() ? "dark" : "light"; // system
}
// 读当前偏好（system/light/dark），无存储 → "system"。
let activeThemePref = null;
function themePref() {
  if (activeThemePref !== null) return activeThemePref;
  try { const v = localStorage.getItem(THEME_KEY); return (v === "light" || v === "dark" || v === "system" || themeVariant(v)) ? v : "system"; }
  catch { return "system"; }
}
// 应用偏好：算实际明暗写 data-theme + 同步图标 + 重算动态取色。persist=true 时持久化偏好。
function applyThemePref(pref, persist, skipAccent) {
  activeThemePref = pref;
  const actual = resolveTheme(pref);
  document.documentElement.setAttribute("data-theme", actual);
  if (themeVariant(pref)) document.documentElement.setAttribute("data-palette", pref);
  else document.documentElement.removeAttribute("data-palette");
  applyThemeVariant(document.documentElement, themeVariant(pref));
  const iconNode = document.querySelector("#btnTheme .msym");
  if (iconNode) iconNode.innerHTML = iconSvg(actual === "dark" ? "dark_mode" : "light_mode");
  if (persist) { try { localStorage.setItem(THEME_KEY, pref); } catch { /* 忽略 */ } }
  document.querySelectorAll("[data-theme-pref]").forEach(button => {
    const selected = button.dataset.themePref === pref;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  // skipAccent：模块顶层启动调用时跳过——此刻 reapplyAccent 依赖的 _systemAccentSeed(const)
  // 尚在 TDZ（暂时性死区），调它会 ReferenceError 中断整个模块。启动的动态取色由后面
  // restoreAccent/enableHctEngine 链负责，无需在此重算。
  if (!skipAccent) reapplyAccent();
  return actual;
}
// setTheme(next?)：next 传 "system"/"light"/"dark" 直接设该偏好；省略=在 light/dark 间切换
// （顶栏按钮点击用，跳过 system——顶栏是快捷明暗切换，环境面板才有跟随系统三选一）。
function setTheme(next) {
  if (next === "system" || next === "light" || next === "dark") return applyThemePref(next, true);
  const curActual = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  return applyThemePref(curActual === "dark" ? "light" : "dark", true);
}
// 顶栏按钮循环切换：system → light → dark → system（快捷三态轮转）。
function cycleTheme() {
  const order = ["system", "light", "dark"];
  const cur = themePref();
  const next = order[(order.indexOf(cur) + 1) % 3];
  return applyThemePref(next, true);
}
// 供 envPanel 调用：切换偏好（含 system）+ 读当前偏好（高亮对应按钮）。
// ⚠ 钩子名必须与 envPanel.js 一致：envPanel 用 __ebctfSetThemePref / __ebctfGetThemePref。
window.__ebctfSetThemePref = (pref) => applyThemePref(pref, true);
window.__ebctfGetThemePref = () => themePref();   // 返回偏好（system/light/dark），供 envPanel 高亮
// 旧名保留兼容（顶栏等其它调用方）。
window.__ebctfToggleTheme = (next) => setTheme(next);
window.__ebctfGetTheme = () => themePref();
// 启动时按偏好应用（默认 system 跟随系统）。不持久化（未改变用户选择）。
// skipAccent=true：此刻 _systemAccentSeed(const) 尚在 TDZ，reapplyAccent 会崩，跳过。
applyThemePref(themePref(), false, true);
// system 模式下实时跟随系统明暗变化（用户未显式选 light/dark 时）。
try {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const onSysChange = () => { if (themePref() === "system") applyThemePref("system", false); };
  if (mq.addEventListener) mq.addEventListener("change", onSysChange);
  else if (mq.addListener) mq.addListener(onSysChange); // 老内核兜底
} catch { /* matchMedia 不可用忽略 */ }

let _pwaRefreshPending = false;
let _pwaBarNotified = false;
let _pwaDismissedWaiting = null;  // 用户已关闭提示条的 waiting worker

// 温和版更新提示：检测到新版本 SW 已安装待命时，给可点击的更新提示条；
// 用户点「刷新」才走 SKIP_WAITING → controllerchange → reload，绝不自动刷新。
function notifyNewVersion(reg, attempt) {
  if (_pwaBarNotified) return;
  const waiting = reg.waiting;
  if (!waiting) {
    // installed 的 statechange 可能早于 registration.waiting 赋值：短轮询兜底（≤8s），不丢提示
    if ((attempt || 0) < 20) setTimeout(() => notifyNewVersion(reg, (attempt || 0) + 1), 400);
    return;
  }
  // 同一 waiting worker 被用户关闭过就不再骚扰；出现新版本（worker 对象变化）仍会提示。
  if (waiting === _pwaDismissedWaiting) return;
  _pwaBarNotified = true;
  const bar = el("div", { class: "pwa-update-bar" },
    el("span", { class: "pwa-update-text" }, t("ui.pwa.updateBar")),
    el("button", {
      class: "pwa-update-btn", type: "button",
      onclick: () => {
        _pwaRefreshPending = true;
        try { waiting.postMessage("SKIP_WAITING"); } catch { /* waiting 已被替换则忽略 */ }
        bar.remove();
      },
    }, t("ui.pwa.updateRefresh")),
    el("button", {
      class: "pwa-update-close", type: "button", "aria-label": "×",
      onclick: () => {
        // 关闭只重置“已提示”标志；记住这个 waiting 版本，后续新版本仍能弹条。
        _pwaDismissedWaiting = waiting;
        _pwaBarNotified = false;
        bar.remove();
      },
    }, "×"),
  );
  document.body.append(bar);
}

function initPwa() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!_pwaRefreshPending) return;
    _pwaRefreshPending = false;
    location.reload();
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js", { scope: "./", updateViaCache: "none" })
      .then((reg) => {
        // updatefound 可能早于 register 兑现；先挂监听，再补查已在 installing 的 worker。
        const watchInstalling = (worker) => {
          if (!worker) return;
          const onChange = () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) notifyNewVersion(reg);
          };
          if (worker.state === "installed") onChange();
          else worker.addEventListener("statechange", onChange);
        };
        reg.addEventListener("updatefound", () => watchInstalling(reg.installing));
        watchInstalling(reg.installing);
        if (reg.waiting && navigator.serviceWorker.controller) notifyNewVersion(reg);
        // 每次启动显式检查本地资源/SW 新版本；离线失败只记日志，不阻塞 UI。
        reg.update()
          .then(() => {
            if (reg.waiting && navigator.serviceWorker.controller) notifyNewVersion(reg);
            watchInstalling(reg.installing);
          })
          .catch((e) => console.warn("[sw] 启动更新检查失败（离线或服务器不支持）：", e));
      })
      .catch((e) => console.warn("[sw] Service Worker 注册失败（PWA 离线不可用）：", e));
  }, { once: true });
}

function waitForWorkerInstall(worker) {
  if (!worker) return Promise.resolve(null);
  if (worker.state === "installed" || worker.state === "redundant") return Promise.resolve(worker.state);
  return new Promise((resolve) => worker.addEventListener("statechange", () => {
    if (worker.state === "installed" || worker.state === "redundant") resolve(worker.state);
  }));
}

async function checkForUpdate() {
  if (!("serviceWorker" in navigator)) {
    toast(t("ui.topbar.updateUnsupported"));
    return;
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration("./") ||
      await navigator.serviceWorker.register("sw.js", { scope: "./", updateViaCache: "none" });
    await registration.update();
    const installState = await waitForWorkerInstall(registration.installing);
    if (installState === "redundant") throw new Error("Service Worker install failed");
    const waiting = registration.waiting;
    if (waiting && confirm(t("ui.topbar.updateReady"))) {
      _pwaRefreshPending = true;
      waiting.postMessage("SKIP_WAITING");
    } else {
      toast(t("ui.topbar.updateToast"));
    }
  } catch {
    toast(t("ui.topbar.updateFailed"));
  }
}

// ============ 顶栏交互 ============

function initTopbar() {
 // 顶栏版本号由全局 APP_VERSION 注入（index.html 的占位会被覆盖，避免版本号割裂）。
  const appVerEl = document.getElementById("appVer");
  if (appVerEl) appVerEl.textContent = "v" + APP_VERSION;

  document.getElementById("btnTheme").addEventListener("click", () => { cycleTheme(); });
  // 检查更新已是 Quark 外链，不再绑定本地 SW 检查；SW 更新在 initPwa 启动时自动检查。

 // 语言切换：点开下拉菜单选 20 语言（各显自称名）。选中 setLocale 按需加载 + 全量重渲染。
  const btnLang = document.getElementById("btnLang");
  if (btnLang) {
    btnLang.addEventListener("click", (e) => { e.stopPropagation(); toggleLangMenu(btnLang); });
  }

 // 字库：点开面板，列 4 个 Unicode 平面，可主动预载（要求：全 Unicode 显示 + 标题栏可加载项）。
  const btnFont = document.getElementById("btnFont");
  if (btnFont) {
    btnFont.addEventListener("click", (e) => { e.stopPropagation(); openEnvPanel(btnFont); });
  }

  const actions = document.querySelector(".topbar-actions");
  if (actions && !document.getElementById("btnAllOps")) {
    const btnAllOps = el("a",
      { class: "icon-btn", id: "btnAllOps", href: "#/all", title: allOpsLabel(), "aria-label": allOpsLabel() },
      msym("apps"),
      el("span", { class: "icon-btn-label", id: "btnAllOpsLabel" }, allOpsLabel()),
    );
    btnAllOps.addEventListener("click", (e) => navLinkClick(e, goAllOps));
    actions.insertBefore(btnAllOps, document.getElementById("btnAbout"));
  }

  // 插件：跳独立插件/MCP 页（#/plugins，工作区内渲染，非弹窗）。
  const btnPlugins = document.getElementById("btnPlugins");
  if (btnPlugins) {
    btnPlugins.addEventListener("click", (e) => { e.stopPropagation(); goPlugins(); });
  }

 // 关于：跳独立关于页（#/about，工作区内渲染，非弹窗）。
  const btnAbout = document.getElementById("btnAbout");
  if (btnAbout) {
    btnAbout.addEventListener("click", (e) => { e.stopPropagation(); goAbout(); });
  }

 // 顶栏搜索框：输入实时过滤 op（名称/别名/描述/id），面板列结果，点选跳转。
  initOpSearch();
  initTopbarMenu();
}

// ---- 字库面板（顶栏「字库」下拉）----
let _fontPanel = null;
function closeFontPanel() {
  if (!_fontPanel) return;
  const closing = _fontPanel; _fontPanel = null;
  closing._off?.();
  closing._dismiss?.();
  exitSurface(closing, () => closing.remove());
}
function toggleFontPanel(anchor) {
  if (_fontPanel) { closeFontPanel(); return; }
  const panel = el("div", { class: "font-panel" });
  const rerender = () => {
    panel.innerHTML = "";
    panel.append(
      el("div", { class: "font-panel-head" }, t("ui.font.title")),
      el("div", { class: "font-panel-note" }, t("ui.font.note")),
    );
    for (const p of FONT_PLANES) {
      const st = fontStatus(p.id);
      const loc = getLocale();
      const btn = el("button",
        { class: "font-load-btn" + (st === "loaded" ? " loaded" : ""),
          disabled: st === "loaded" || st === "loading" },
        st === "loaded" ? t("ui.font.loaded")
          : st === "loading" ? t("ui.font.loading")
          : st === "error" ? t("ui.font.retry")
          : t("ui.font.load"));
      btn.addEventListener("click", () => { loadFontPlane(p.id); });
      const fLabelKey = `ui.font.plane.${p.id}.label`;
      const fDescKey = `ui.font.plane.${p.id}.desc`;
      const fLabel = t(fLabelKey);
      const fDesc = t(fDescKey);
      panel.append(el("div", { class: "font-plane" },
        el("div", { class: "font-plane-info" },
          el("div", { class: "font-plane-label" }, fLabel !== fLabelKey ? fLabel : (isCnBaseLocale(loc) ? p.label : p.labelEn),
            el("span", { class: "font-plane-size" }, humanSize(p.bytes))),
          el("div", { class: "font-plane-desc" }, fDesc !== fDescKey ? fDesc : (isCnBaseLocale(loc) ? p.desc : p.descEn)),
        ),
        btn,
      ));
    }
  };
  rerender();
  const off = onFontStatusChange(rerender);
  panel._off = off;
  document.body.append(panel);
  _fontPanel = panel;
 // 定位到按钮下方
  const r = anchor.getBoundingClientRect();
  panel.style.top = (r.bottom + 6) + "px";
  panel.style.right = (window.innerWidth - r.right) + "px";
  enterSurface(panel, -4);
  const key = event => { if (event.key === 'Escape') { event.preventDefault(); closeFontPanel(); anchor.focus({ preventScroll: true }); } };
  panel.addEventListener('keydown', key);
 // 点面板外关闭
  setTimeout(() => {
    if (_fontPanel !== panel) return;
    const onDoc = (ev) => {
      if (_fontPanel === panel && !ev.composedPath().includes(panel) && !anchor.contains(ev.target)) closeFontPanel();
    };
    panel._dismiss = () => document.removeEventListener('click', onDoc);
    document.addEventListener("click", onDoc);
  }, 0);
}

// ---- 触摸拖拽 → 配方链（HTML5 DnD 在触摸设备不触发，touch 模拟）----
// 长按 320ms 进入拖拽；长按前移动视为正常滚动，避免左侧抽屉无法上下滑。
function attachTouchDragToRecipe(node, getOpId, getFamilyId) {
  let timer = null, active = false, tracking = false;
  let sx = 0, sy = 0, ghost = null;

  const chainAt = (x, y) => {
    const chain = document.getElementById("recipeChain");
    if (!chain) return null;
    const r = chain.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom ? chain : null;
  };
  const nodeAt = (x, y) => {
    const nt = activeNodePaletteTarget();
    return nt && nt.containsPoint(x, y) ? nt : null;
  };
  const cleanup = () => {
    clearTimeout(timer); timer = null;
    tracking = false; active = false;
    node.classList.remove("touch-dragging");
    document.getElementById("recipeChain")?.classList.remove("recipe-drop-active");
    activeNodePaletteTarget()?.setDropActive(false);
    if (ghost) ghost.remove();
    ghost = null;
  };
  const moveGhost = (t) => {
    if (!ghost) return;
    ghost.style.transform = `translate3d(${t.clientX + 14}px,${t.clientY + 14}px,0)`;
  };

  node.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    sx = t.clientX; sy = t.clientY; tracking = true; active = false;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!tracking) return;
      active = true;
      node.classList.add("touch-dragging");
      ghost = document.createElement("div");
      ghost.className = "recipe-touch-ghost";
      ghost.textContent = node.querySelector(".nav-subitem-label, .op-search-item-name")?.textContent || node.textContent.trim();
      document.body.append(ghost);
      moveGhost(t);
    }, 320);
  }, { passive: true });

  node.addEventListener("touchmove", (e) => {
    if (!tracking) return;
    const t = e.touches[0];
    if (!active) {
      if (Math.hypot(t.clientX - sx, t.clientY - sy) > 10) {
        clearTimeout(timer); timer = null; // 普通滑动：不抢滚动
        tracking = false;
      }
      return;
    }
    e.preventDefault();
    moveGhost(t);
    const chain = chainAt(t.clientX, t.clientY);
    const nt = nodeAt(t.clientX, t.clientY);
    document.getElementById("recipeChain")?.classList.toggle("recipe-drop-active", !!chain);
    activeNodePaletteTarget()?.setDropActive(!!nt);
  }, { passive: false });

  node.addEventListener("touchend", (e) => {
    clearTimeout(timer); timer = null;
    if (!tracking || !active) { cleanup(); return; }
    const t = e.changedTouches[0];
    e.preventDefault();
    const opId = getOpId();
    // ：族条目触摸拖入 → 选档菜单；普通条目 → 直接入链/节点画布
    const famId = typeof getFamilyId === "function" ? (getFamilyId() || "") : "";
    const nt = nodeAt(t.clientX, t.clientY);
    if (nt) {
      if (famId) nt.pickFamily(famId, t.clientX, t.clientY, { clientX: t.clientX, clientY: t.clientY });
      else if (opId) nt.addOp(opId, { clientX: t.clientX, clientY: t.clientY });
    } else if (famId && chainAt(t.clientX, t.clientY)) addRecipeFamilyAt(famId, t.clientX, t.clientY);
    else if (opId && chainAt(t.clientX, t.clientY)) addRecipeOpAt(opId, t.clientX, t.clientY);
    cleanup();
  }, { passive: false });
  node.addEventListener("touchcancel", cleanup, { passive: true });
  node.addEventListener("contextmenu", (e) => { if (active) e.preventDefault(); });
}

// ---- 顶栏搜索：名称/别名/描述/id 实时过滤，下拉候选，点选跳转；候选可拖入配方链 ----
// 索引在首次用时构建；语言切换后清空重建（opName/opDesc 随语言变）。
let _searchIndex = null;
let _searchWarmupGen = 0;
let _searchWarmupRunning = false;
let _searchWarmupDoneIdx = null;
let _searchWarmupDoneAliasesRef = undefined;
// pinyinSearch 懒载（拼音数据表 58KB 退出首屏闭包）：首次搜索键入触发 + 空闲预热；
// 未就绪期间索引退化为纯名称/别名匹配，就绪后清缓存并按需重算当前查询。
let _pinyinKeysFn = null;
let _pinyinTableMod = null;
let _pinyinLoading = null;
let _pinyinRerender = null;
let _mainPyTable = null;
let _mainPyFullMask = null;
let _mainPyInitMask = null;
let _synGroupPyMeta = null;

function _invalidateSearchIndex(scheduleWarm = false) {
  _searchWarmupGen++;
  _searchWarmupRunning = false;
  _searchWarmupDoneIdx = null;
  _searchIndex = null;
  if (scheduleWarm && _appBootReady) _scheduleMainSearchWarmup();
}

function ensurePinyinSearch() {
  if (_pinyinKeysFn || _pinyinLoading) return;
  _pinyinLoading = Promise.all([
    import("./ui/pinyinSearch.js"),
    import("./ui/pinyinTable.js"),
  ]).then(([m, tbl]) => {
    _pinyinKeysFn = m.pinyinKeys;
    _pinyinTableMod = tbl;
    _mainPyTable = null;
    _synGroupPyMeta = null;
    _searchWarmupRunning = false;
    _searchWarmupDoneIdx = null;
    if (_searchIndex) {
      const items = _searchIndex.items;
      for (let i = 0; i < items.length; i++) items[i]._ownPy = null;
    }
    if (_appBootReady) _scheduleMainSearchWarmup();
    if (_pinyinRerender) _pinyinRerender();
  }).catch(() => { _pinyinLoading = null; });
}
eduContentReady().then(() => {
  _searchWarmupRunning = false;
  _searchWarmupDoneIdx = null;
  if (_appBootReady) _scheduleMainSearchWarmup();
}); // 科普别名就绪后按需增量补热含 aka 的索引

const _SEARCH_WS_RE = /\s/;
const _SEARCH_NON_NL_WS_RE = /[^\S\n]/;
const _SEARCH_NON_NL_WS_G_RE = /[^\S\n]+/g;
const _SEARCH_ASCII_WORD_RE = /^[a-z0-9_-]+$/i;
const _SEARCH_ASCII_ALNUM_RE = /^[a-z0-9]+$/;
const _SEARCH_HAS_HAN_RE = /[\u4e00-\u9fa0]/;
const _SEARCH_EMPTY_ARR = Object.freeze([]);
const _SEARCH_ACTION_WORDS = /^(加密|解密|编码|解码|解析|解压|转换|生成|识别|提取|破解|计算|伪造|encrypt|decrypt|encode|decode|parse|convert|generate|identify|extract|crack|calculate|forge|decompress)$/i;
const _SEARCH_ACTION_SUFFIX = /(加密|解密|编码|解码|解析|解压|转换|生成|识别|提取|破解|计算|伪造|encrypt|decrypt|encode|decode|parse|convert|generate|identify|extract|crack|calculate|forge|decompress)$/i;

function _stripSearchWs(s) {
  return _SEARCH_WS_RE.test(s) ? s.replace(/\s+/g, "") : s;
}

function _searchParamText(op) {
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
        } else if (opt != null) out += (out ? " " : "") + String(opt);
      }
    }
  }
  return out.toLowerCase();
}

function _compileSearchWordMatcher(term) {
  if (!term) return () => false;
  if (_SEARCH_ASCII_WORD_RE.test(term)) {
    const lower = term.toLowerCase();
    const esc = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?:^|[^a-z0-9])${esc}(?:$|[^a-z0-9])`, "i");
    return (hay) => (hay && hay.indexOf(lower) !== -1 ? re.test(hay) : false);
  }
  return (hay) => (hay ? hay.indexOf(term) !== -1 : false);
}

// Precomputed 35 synonym groups so expandAliases runs lazily per-group only when a query references that group.
const _MAIN_SYN_META = SYNONYM_GROUPS.map((g) => {
  const wordsSet = new Set();
  const wordsCompactSet = new Set();
  const wordsL = [];
  const wordsCompact = [];
  for (let i = 0; i < g.words.length; i++) {
    const w = String(g.words[i] == null ? "" : g.words[i]).toLowerCase();
    if (!wordsSet.has(w)) { wordsSet.add(w); wordsL.push(w); }
    const wc = _stripSearchWs(w);
    if (!wordsCompactSet.has(wc)) { wordsCompactSet.add(wc); wordsCompact.push(wc); }
  }
  const wordAnchors = [];
  const specialAnchors = [];
  const plainAnchors = [];
  const seen = new Set();
  for (let i = 0; i < g.anchors.length; i++) {
    const a = String(g.anchors[i] == null ? "" : g.anchors[i]).toLowerCase();
    if (!a || seen.has(a)) continue;
    seen.add(a);
    if (/^[a-z0-9]+$/.test(a)) {
      wordAnchors.push({ text: a, re: new RegExp(`(?:^|[^a-z0-9])${a}(?:$|[^a-z0-9])`) });
    } else if (/^[a-z0-9_-]+$/.test(a)) {
      const esc = a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      specialAnchors.push({ text: a, re: new RegExp(`(?:^|[^a-z0-9])${esc}(?:$|[^a-z0-9])`) });
    } else {
      plainAnchors.push(a);
    }
  }
  return {
    rawWords: g.words,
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

function _mainAnchorMatches(hay, meta) {
  const plain = meta.plainAnchors;
  for (let i = 0; i < plain.length; i++) if (hay.indexOf(plain[i]) !== -1) return true;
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

function _ensureSynGroupPyMeta() {
  if (_synGroupPyMeta || !_pinyinKeysFn) return _synGroupPyMeta;
  _synGroupPyMeta = _MAIN_SYN_META.map((m) => {
    const keys = _pinyinKeysFn("", m.rawWords);
    return {
      keys,
      joined: keys.length ? "\n" + keys.join("\n") : "",
      concat: keys.length ? keys.join("") : "",
    };
  });
  return _synGroupPyMeta;
}

const _MAIN_PY_MIN = 0x4e00;
const _MAIN_PY_MAX = 0x9fa0;

function _ensureMainPyTable() {
  if (_mainPyTable || !_pinyinTableMod) return _mainPyTable;
  const { PINYIN_CHARS, PINYIN_READ } = _pinyinTableMod;
  const size = _MAIN_PY_MAX - _MAIN_PY_MIN + 1;
  const tbl = new Array(size);
  const fMask = new Uint32Array(size);
  const iMask = new Uint32Array(size);
  const reads = PINYIN_READ.split(" ");
  for (let i = 0; i < PINYIN_CHARS.length; i++) {
    const r = reads[i];
    if (!r) continue;
    const idx = PINYIN_CHARS.charCodeAt(i) - _MAIN_PY_MIN;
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
  _mainPyTable = tbl;
  _mainPyFullMask = fMask;
  _mainPyInitMask = iMask;
  return tbl;
}

function _hasMainTableHanInSeg(text, start, tbl) {
  for (let k = start; k < text.length; k++) {
    const cc = text.charCodeAt(k);
    if (cc === 10) return false;
    if (cc >= _MAIN_PY_MIN && cc <= _MAIN_PY_MAX && tbl[cc - _MAIN_PY_MIN]) return true;
  }
  return false;
}

function _compileMainPySub(q) {
  if (!_pinyinKeysFn || !q || !_SEARCH_ASCII_ALNUM_RE.test(q)) return null;
  const tbl = _ensureMainPyTable();
  if (!tbl || q.length > 30) return () => true;
  const fMask = _mainPyFullMask;
  const iMask = _mainPyInitMask;
  const cm = new Int32Array(128);
  for (let i = 0; i < q.length; i++) cm[q.charCodeAt(i)] |= (1 << i);
  const done = 1 << (q.length - 1);
  const firstCode = q.charCodeAt(0);
  const firstBit = (firstCode >= 97 && firstCode <= 122) ? (1 << (firstCode - 97)) : 0;

  const runSeg = (blob, start, end, initI, initF) => {
    let hasCJK = false;
    let hasPoly = false;
    let stI = initI;
    let stF = initF;
    for (let i = start; i < end; i++) {
      const code = blob.charCodeAt(i);
      if (code >= _MAIN_PY_MIN && code <= _MAIN_PY_MAX) {
        const idx = code - _MAIN_PY_MIN;
        const hit = tbl[idx];
        if (!hit) continue;
        hasCJK = true;
        const doI = stI !== 0 || (iMask[idx] & firstBit) !== 0;
        const doF = stF !== 0 || (fMask[idx] & firstBit) !== 0;
        if (typeof hit !== "string") hasPoly = true;
        if (!doI && !doF) continue;
        if (typeof hit === "string") {
          if (doI) { stI = ((stI << 1) | 1) & cm[hit.charCodeAt(0)]; if (stI & done) return -1; }
          if (doF) {
            let tf = stF;
            for (let j = 0; j < hit.length; j++) { tf = ((tf << 1) | 1) & cm[hit.charCodeAt(j)]; if (tf & done) return -1; }
            stF = tf;
          }
        } else {
          if (doI) {
            let nI = 0;
            for (let k = 0; k < hit.length; k++) { const ti = ((stI << 1) | 1) & cm[hit[k].charCodeAt(0)]; if (ti & done) return -1; nI |= ti; }
            stI = nI;
          }
          if (doF) {
            let nF = 0;
            for (let k = 0; k < hit.length; k++) {
              const r = hit[k];
              let tf = stF;
              for (let j = 0; j < r.length; j++) { tf = ((tf << 1) | 1) & cm[r.charCodeAt(j)]; if (tf & done) return -1; }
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
          if (hasCJK || _hasMainTableHanInSeg(blob, i + 1, tbl)) return -1;
        }
      }
    }
    const carry = stI | stF;
    if (carry && hasCJK) {
      // A single Chinese string emits [full, init] (and up to 8 polyphonic pairs) consecutively into hay;
      // carry the tail state once across the same segment so full+init / init+full wraps match identically.
      let stI2 = carry;
      let stF2 = carry;
      for (let i = start; i < end && (stI2 || stF2); i++) {
        const code = blob.charCodeAt(i);
        if (code >= _MAIN_PY_MIN && code <= _MAIN_PY_MAX) {
          const hit = tbl[code - _MAIN_PY_MIN];
          if (!hit) continue;
          if (typeof hit === "string") {
            if (stI2) { stI2 = (stI2 << 1) & cm[hit.charCodeAt(0)]; if (stI2 & done) return -1; }
            if (stF2) {
              let tf = stF2;
              for (let j = 0; j < hit.length && tf; j++) { tf = (tf << 1) & cm[hit.charCodeAt(j)]; if (tf & done) return -1; }
              stF2 = tf;
            }
          } else {
            let nI = 0;
            let nF = 0;
            if (stI2) {
              for (let k = 0; k < hit.length; k++) { const ti = (stI2 << 1) & cm[hit[k].charCodeAt(0)]; if (ti & done) return -1; nI |= ti; }
            }
            if (stF2) {
              for (let k = 0; k < hit.length; k++) {
                const r = hit[k];
                let tf = stF2;
                for (let j = 0; j < r.length && tf; j++) { tf = (tf << 1) & cm[r.charCodeAt(j)]; if (tf & done) return -1; }
                nF |= tf;
              }
            }
            stI2 = nI;
            stF2 = nF;
          }
        } else if ((code >= 48 && code <= 57) || (code >= 97 && code <= 122) || (code >= 65 && code <= 90)) {
          const ch = code >= 65 && code <= 90 ? code + 32 : code;
          const m = cm[ch];
          stI2 = (stI2 << 1) & m;
          stF2 = (stF2 << 1) & m;
          if ((stI2 & done) || (stF2 & done)) return -1;
        }
      }
      return carry | stI2 | stF2;
    }
    return hasCJK ? carry : initI;
  };

  return (blob) => {
    const len = blob.length;
    let carry = 0;
    let segStart = 0;
    while (segStart <= len) {
      let nl = blob.indexOf("\n", segStart);
      if (nl === -1) nl = len;
      if (nl > segStart) {
        const res = runSeg(blob, segStart, nl, carry, carry);
        if (res === -1) return true;
        carry = res;
      }
      if (nl === len) break;
      segStart = nl + 1;
    }
    return false;
  };
}

const _MAIN_EMPTY_RAW_ALIAS = Object.freeze({
  joined: "",
  compactJoined: "",
  spaced: "",
  hasNewline: false,
  set: null,
  compactSet: null,
});

function _hasMainExactLine(joined, needle) {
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

function _ensureMainRawAliases(e) {
  let info = e._rawAliasInfo;
  if (info) return info;
  const raw = e._rawAliases;
  if (!raw.length) {
    e._rawAliasInfo = _MAIN_EMPTY_RAW_ALIAS;
    return _MAIN_EMPTY_RAW_ALIAS;
  }
  const joined = raw.join("\n").toLowerCase();
  let nlCount = 0;
  for (let pos = joined.indexOf("\n"); pos !== -1; pos = joined.indexOf("\n", pos + 1)) nlCount++;
  const hasNewline = nlCount !== raw.length - 1;
  if (!hasNewline) {
    const compactJoined = _SEARCH_NON_NL_WS_RE.test(joined) ? joined.replace(_SEARCH_NON_NL_WS_G_RE, "") : joined;
    info = {
      joined,
      compactJoined,
      spaced: null,
      hasNewline: false,
      set: null,
      compactSet: null,
    };
  } else {
    const lower = raw.map((a) => String(a || "").toLowerCase());
    const compact = lower.map(_stripSearchWs);
    const compactJoined = compact.join("\n");
    info = {
      joined,
      compactJoined,
      spaced: null,
      hasNewline: true,
      set: new Set(lower),
      compactSet: new Set(compact),
    };
  }
  e._rawAliasInfo = info;
  return info;
}

function _ensureMainTextData(e) {
  if (e._textReady) return;
  e._textReady = true;
  if (e.desc === null) {
    const op = e.op;
    const ds = opDesc(op);
    e.desc = ds;
    e.dsL = ds.toLowerCase();
    e.paramText = _searchParamText(op);
    let famLbl = "";
    if (op.family && op.familyLabel) {
      const lk = "fam.lbl." + op.familyLabel;
      const lv = famLblText(lk);
      famLbl = lv === lk ? "" : lv;
    }
    e._famLblL = famLbl.toLowerCase();
  }
  const rawInfo = _ensureMainRawAliases(e);
  const spacedRaw = rawInfo.joined ? (rawInfo.spaced !== null ? rawInfo.spaced : (rawInfo.spaced = rawInfo.joined.replace(/\n/g, " "))) : "";
  const baseSpaced = [e.nmL, spacedRaw, e.dsL, e.idL, e.catL, e.catNameL, e.famNameL, e._famLblL || "", e.paramText].join(" ");
  e._baseHaySpaced = baseSpaced;
  e._baseHay = _stripSearchWs(baseSpaced);
}

function _ensureMainHanBlob(e) {
  let blob = e._hanBlob;
  if (blob !== null) return blob;
  const nmHas = _SEARCH_HAS_HAN_RE.test(e.nmL);
  let out = nmHas ? e.nmL : "";
  const raw = e._rawAliases;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    if (a && _SEARCH_HAS_HAN_RE.test(a)) {
      const l = String(a).toLowerCase();
      const seg = l.indexOf("\n") !== -1 ? l.replace(/\n/g, " ") : l;
      out = out ? `${out}\n${seg}` : seg;
    }
  }
  e._hanBlob = out;
  return out;
}

function _scheduleMainSearchWarmup(sliceMs = 4.5) {
  if (
    _searchWarmupRunning
    && _searchIndex
    && _searchIndex.locale === getLocale()
    && _searchIndex.aliasesRef === eduAliasesSync()
    && _searchIndex.opsRefs.length === OPS.length
  ) return;
  if (
    _searchWarmupDoneIdx
    && _searchWarmupDoneIdx === _searchIndex
    && _searchWarmupDoneAliasesRef === eduAliasesSync()
    && _searchIndex.locale === getLocale()
    && _searchIndex.aliasesRef === eduAliasesSync()
    && _searchIndex.opsRefs.length === OPS.length
  ) {
    let allSame = true;
    const refs = _searchIndex.opsRefs;
    for (let i = 0; i < refs.length; i++) {
      if (OPS[i] !== refs[i]) { allSame = false; break; }
    }
    if (allSame) return;
  }
  const budget = Number.isFinite(sliceMs) && sliceMs > 0 ? Math.min(sliceMs, 10) : 4.5;
  const gen = ++_searchWarmupGen;
  _searchWarmupRunning = true;
  let stage = 0;
  let cursor = 0;
  let targetIdx = null;
  let lastAliasesRef = undefined;
  const now = () => (typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now());
  const schedule = (fn) => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(fn, { timeout: 100 });
    else setTimeout(fn, 8);
  };
  const step = (deadline) => {
    if (gen !== _searchWarmupGen) return;
    const t0 = now();
    const maxBudget = deadline && typeof deadline.timeRemaining === "function"
      ? Math.min(budget, Math.max(2, deadline.timeRemaining() - 1))
      : budget;
    if (stage === 0) {
      targetIdx = _getMainSearchIndex();
      lastAliasesRef = targetIdx.aliasesRef;
      stage = (_mainPyTable && _synGroupPyMeta) ? 2 : 1;
      schedule(step);
      return;
    }
    if (stage === 1) {
      _ensureMainPyTable();
      _ensureSynGroupPyMeta();
      stage = 2;
      cursor = 0;
      schedule(step);
      return;
    }
    const curIdx = _getMainSearchIndex();
    if (curIdx !== targetIdx || curIdx.aliasesRef !== lastAliasesRef) {
      targetIdx = curIdx;
      lastAliasesRef = curIdx.aliasesRef;
      cursor = 0;
    }
    const items = targetIdx.items;
    const len = items.length;
    while (cursor < len) {
      const e = items[cursor++];
      if (!e._textReady || e._hanBlob === null || e._anchorHay === null) {
        if (!e._textReady) _ensureMainTextData(e);
        if (e._hanBlob === null) _ensureMainHanBlob(e);
        if (e._anchorHay === null) {
          const sp = e._rawAliasInfo.spaced;
          e._anchorHay = sp
            ? `${e.nmL} ${e.dsL} ${e.catNameL} ${e.idL} ${e.paramText} ${sp}`
            : `${e.nmL} ${e.dsL} ${e.catNameL} ${e.idL} ${e.paramText}`;
        }
        if ((cursor & 15) === 0 && (now() - t0) >= maxBudget) break;
      }
    }
    if (cursor < len) {
      schedule(step);
    } else {
      _searchWarmupRunning = false;
      _searchWarmupDoneIdx = targetIdx;
      _searchWarmupDoneAliasesRef = targetIdx.aliasesRef;
    }
  };
  schedule(step);
}

function _ensureMainOwnPy(e) {
  let py = e._ownPy;
  if (py !== null) return py;
  if (!_pinyinKeysFn) { e._ownPy = null; return null; }
  const keys = _pinyinKeysFn(e.name, e._rawAliases);
  py = keys.length
    ? { keys, joined: "\n" + keys.join("\n"), concat: keys.join("") }
    : { keys: _SEARCH_EMPTY_ARR, joined: "", concat: "" };
  e._ownPy = py;
  return py;
}

function _getMainSynBitmap(idxObj, gi) {
  let bmp = idxObj.groupBitmaps[gi];
  if (bmp) return bmp;
  const items = idxObj.items;
  const meta = _MAIN_SYN_META[gi];
  bmp = new Uint8Array(items.length);
  for (let i = 0; i < items.length; i++) {
    const e = items[i];
    if (e._anchorHay === null) {
      _ensureMainTextData(e);
      const sp = e._rawAliasInfo.spaced;
      e._anchorHay = sp
        ? `${e.nmL} ${e.dsL} ${e.catNameL} ${e.idL} ${e.paramText} ${sp}`
        : `${e.nmL} ${e.dsL} ${e.catNameL} ${e.idL} ${e.paramText}`;
    }
    if (_mainAnchorMatches(e._anchorHay, meta)) bmp[i] = 1;
  }
  idxObj.groupBitmaps[gi] = bmp;
  return bmp;
}

function _resolveMainBmps(idxObj, groups) {
  if (!groups || !groups.length) return _SEARCH_EMPTY_ARR;
  const out = new Array(groups.length);
  for (let i = 0; i < groups.length; i++) out[i] = _getMainSynBitmap(idxObj, groups[i]);
  return out;
}

function _anyMainBmp(bmps, i) {
  for (let k = 0; k < bmps.length; k++) if (bmps[k][i]) return true;
  return false;
}

const _MAIN_NON_ASCII_RE = /[^\x00-\x7f]/;
let _mainTagDefKey = "";
let _mainTagDefMap = null;
let _mainCatRawMap = null;

function _normMainTagTerm(v) {
  const s = String(v || "");
  if (!s) return "";
  return _MAIN_NON_ASCII_RE.test(s) ? s.normalize("NFKC").toLowerCase() : s.toLowerCase();
}

function _getMainTagItems(op) {
  const meta = operationMetadata(op);
  const actionKind = meta.actionKind;
  const cacheKey = getLocale() + "|" + CATEGORIES.length + "|" + OPS.length;
  if (_mainTagDefKey !== cacheKey || !_mainTagDefMap) {
    _mainTagDefKey = cacheKey;
    _mainTagDefMap = new Map();
    _mainCatRawMap = new Map();
    for (let i = 0; i < CATEGORIES.length; i++) _mainCatRawMap.set(CATEGORIES[i].id, CATEGORIES[i].name);
  }
  const cls = meta.classificationTags;
  const out = new Array(cls.length);
  for (let i = 0; i < cls.length; i++) {
    const id = cls[i];
    const split = id.indexOf(":");
    const axis = id.slice(0, split);
    const dk = axis === "verb" ? id + "\0" + (actionKind || "") : id;
    let item = _mainTagDefMap.get(dk);
    if (!item) {
      const value = id.slice(split + 1);
      const key = axis === "category" ? "cat." + value
        : axis === "family" ? "fam.name." + value
        : axis === "verb" ? operationVerbLabelKey(value, actionKind)
        : "tag." + id;
      const translated = t(key);
      const label = translated !== key ? translated
        : axis === "family" ? FAMILY_NAMES[value] || value
        : axis === "category" ? _mainCatRawMap.get(value) || value
        : value;
      item = { id, label, terms: [_normMainTagTerm(id), _normMainTagTerm(value), _normMainTagTerm(label)] };
      _mainTagDefMap.set(dk, item);
    }
    out[i] = item;
  }
  return out;
}

function _buildMainSearchEntry(op, aliases, catMap) {
  const nm = opName(op);
  const nmL = nm.toLowerCase();
  const nmCompact = _stripSearchWs(nmL);
  const catNameText = catMap.get(op.cat) || op.cat;
  const famName = op.family ? familyName(op.family) : "";
  return {
    op,
    id: op.id,
    idL: op.id.toLowerCase(),
    name: nm,
    nmL,
    nmCompact,
    desc: null,
    dsL: "",
    cat: op.cat,
    catL: String(op.cat || "").toLowerCase(),
    catNameL: String(catNameText || "").toLowerCase(),
    famName,
    famNameL: famName.toLowerCase(),
    paramText: "",
    _rawAliases: aliases[op.id] || _SEARCH_EMPTY_ARR,
    _rawAliasInfo: null,
    _textReady: false,
    _baseHay: "",
    _baseHaySpaced: "",
    _anchorHay: null,
    _hanBlob: null,
    _ownPy: null,
    _tags: null,
  };
}

function buildSearchIndex() {
  const locale = getLocale();
  const aliasesRef = eduAliasesSync();
  const aliases = aliasesRef || {}; // 科普懒加载未就绪时无别名，索引照建（就绪后清缓存重建）
  const catMap = new Map();
  for (let i = 0; i < CATEGORIES.length; i++) {
    const c = CATEGORIES[i];
    catMap.set(c.id, catName(c));
  }
  const len = OPS.length;
  const opsRefs = new Array(len);
  const items = new Array(len);
  for (let i = 0; i < len; i++) {
    const op = OPS[i];
    opsRefs[i] = op;
    items[i] = _buildMainSearchEntry(op, aliases, catMap);
  }
  return {
    locale,
    aliasesRef,
    catLen: CATEGORIES.length,
    catMap,
    opsRefs,
    items,
    groupBitmaps: new Array(_MAIN_SYN_META.length).fill(null),
  };
}

function _getMainSearchIndex() {
  const locale = getLocale();
  const aliasesRef = eduAliasesSync();
  const aliases = aliasesRef || {};
  const len = OPS.length;
  const catLen = CATEGORIES.length;
  if (
    _searchIndex
    && _searchIndex.locale === locale
  ) {
    if (_searchIndex.aliasesRef !== aliasesRef) {
      _searchIndex.aliasesRef = aliasesRef;
      const existing = _searchIndex.items;
      let aliasChanged = false;
      for (let i = 0; i < existing.length; i++) {
        const e = existing[i];
        const nextRaw = aliases[e.id] || _SEARCH_EMPTY_ARR;
        if (e._rawAliases !== nextRaw) {
          e._rawAliases = nextRaw;
          e._rawAliasInfo = null;
          e._textReady = false;
          e._anchorHay = null;
          e._hanBlob = null;
          e._ownPy = null;
          aliasChanged = true;
        }
      }
      if (aliasChanged) _searchIndex.groupBitmaps.fill(null);
    }
    if (_searchIndex.catLen !== catLen) {
      const nextCatMap = new Map();
      for (let i = 0; i < CATEGORIES.length; i++) {
        const c = CATEGORIES[i];
        nextCatMap.set(c.id, catName(c));
      }
      _searchIndex.catLen = catLen;
      _searchIndex.catMap = nextCatMap;
      const existing = _searchIndex.items;
      for (let i = 0; i < existing.length; i++) existing[i]._tags = null;
    }
    const prevRefs = _searchIndex.opsRefs;
    const prevLen = prevRefs.length;
    if (prevLen === len) {
      let mutated = false;
      for (let i = 0; i < len; i++) {
        if (OPS[i] !== prevRefs[i]) {
          prevRefs[i] = OPS[i];
          _searchIndex.items[i] = _buildMainSearchEntry(OPS[i], aliases, _searchIndex.catMap);
          mutated = true;
        }
      }
      if (mutated) _searchIndex.groupBitmaps.fill(null);
      return _searchIndex;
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
          _searchIndex.items.push(_buildMainSearchEntry(OPS[i], aliases, _searchIndex.catMap));
        }
        _searchIndex.groupBitmaps.fill(null);
        return _searchIndex;
      }
    }
  }
  _searchIndex = buildSearchIndex();
  return _searchIndex;
}

function searchOps(q) {
  const idxObj = _getMainSearchIndex();
  const items = idxObj.items;
  const tagQuery = splitTagQuery(q);
  const hasTagFilter = tagQuery.tags.length > 0;
  const compactQuery = _stripSearchWs(tagQuery.text.toLowerCase());
  const wholeSyns = compactQuery.length >= 2 ? synonymsOf(compactQuery) : [];
  // 中英/中数混写断开：图片base64 → 图片 base64；base64解码 → base64 解码。
  // 否则整串会被当成一个 term，与「图片转 Base64」里的空格对不上。
  const query = tagQuery.text.toLowerCase()
    .replace(/([一-鿿])([a-z0-9])/g, "$1 $2")
    .replace(/([a-z0-9])([一-鿿])/g, "$1 $2");
  if (!query && !hasTagFilter) return [];
  // 支持空格分词：全部词都命中才算（AND）
  // 剥离查询中的动作词（「3DES 解密」「JWT 伪造」「base58解码」→ 算法本体）。
  let terms = query.split(/\s+/).filter(Boolean);
  const stripped = terms
    .filter((term) => !_SEARCH_ACTION_WORDS.test(term))
    .map((term) => { const core = term.replace(_SEARCH_ACTION_SUFFIX, ""); return core.length >= 2 ? core : term; });
  if (stripped.length) terms = stripped;

  const scored = [];
  if (!terms.length && !compactQuery) {
    for (let i = 0; i < items.length; i++) {
      const e = items[i];
      if (!operationVisible(e.op)) continue;
      const tags = e._tags || (e._tags = _getMainTagItems(e.op));
      if (!matchesTagQuery(tags, tagQuery.tags)) continue;
      if (e.desc === null) e.desc = opDesc(e.op);
      const score = CTF_HOT.has(e.id) ? 25 : 0;
      scored.push({ e, score, nl: e.name.length });
    }
    scored.sort((a, b) => (b.score - a.score) || (a.nl - b.nl));
    return scored;
  }

  const synPyMeta = _ensureSynGroupPyMeta();
  const wholeSynsCompact = [];
  for (let i = 0; i < wholeSyns.length; i++) {
    const wc = _stripSearchWs(wholeSyns[i]);
    if (wc) wholeSynsCompact.push(wc);
  }
  const compactSynGroups = [];
  const wholeSynGroups = [];
  if (compactQuery) {
    for (let gi = 0; gi < _MAIN_SYN_META.length; gi++) {
      const gm = _MAIN_SYN_META[gi];
      if (gm.wordsCompactSet.has(compactQuery)) compactSynGroups.push(gi);
      for (let wi = 0; wi < wholeSynsCompact.length; wi++) {
        if (gm.wordsCompactSet.has(wholeSynsCompact[wi])) { wholeSynGroups.push(gi); break; }
      }
    }
  }
  const compactSynBmps = _resolveMainBmps(idxObj, compactSynGroups);
  const wholeSynBmps = _resolveMainBmps(idxObj, wholeSynGroups);

  const compiledTerms = new Array(terms.length);
  for (let ti = 0; ti < terms.length; ti++) {
    const term = terms[ti];
    const alts = synonymsOf(term);
    const compiledAlts = [];
    for (let ai = 0; ai < alts.length; ai++) {
      const alt = alts[ai];
      if (!alt) continue;
      const altComp = _stripSearchWs(alt);
      const wordMatch = _compileSearchWordMatcher(alt);
      const pySub = _compileMainPySub(altComp);
      const pyPrefixStr = "\n" + alt;
      const synHayGroups = [];
      const synExactGroups = [];
      const synWordGroups = [];
      const synPyPrefixGroups = [];
      for (let gi = 0; gi < _MAIN_SYN_META.length; gi++) {
        const gm = _MAIN_SYN_META[gi];
        const pyM = synPyMeta ? synPyMeta[gi] : null;
        const inWords = gm.wordsCompactJoined.indexOf(altComp) !== -1 || gm.wordsJoined.indexOf(alt) !== -1;
        const inPy = pyM && pyM.concat ? pyM.concat.indexOf(altComp) !== -1 : false;
        if (inWords || inPy) synHayGroups.push(gi);
        if (gm.wordsSet.has(alt) || gm.wordsCompactSet.has(altComp)) synExactGroups.push(gi);
        if (wordMatch(gm.wordsJoined)) synWordGroups.push(gi);
        if (pyM && pyM.joined && pyM.joined.indexOf(pyPrefixStr) !== -1) synPyPrefixGroups.push(gi);
      }
      compiledAlts.push({
        alt,
        altComp,
        altHasNl: alt.indexOf("\n") !== -1,
        altCompHasNl: altComp.indexOf("\n") !== -1,
        pyPrefixStr,
        mult: alt === term ? 1 : 0.72,
        wordMatch,
        pySub,
        synHayBmps: _resolveMainBmps(idxObj, synHayGroups),
        synExactBmps: _resolveMainBmps(idxObj, synExactGroups),
        synWordBmps: _resolveMainBmps(idxObj, synWordGroups),
        synPyPrefixBmps: _resolveMainBmps(idxObj, synPyPrefixGroups),
      });
    }
    compiledTerms[ti] = compiledAlts;
  }

  for (let i = 0; i < items.length; i++) {
    const e = items[i];
    if (!operationVisible(e.op)) continue;
    if (hasTagFilter) {
      const tags = e._tags || (e._tags = _getMainTagItems(e.op));
      if (!matchesTagQuery(tags, tagQuery.tags)) continue;
    }
    if (!e._textReady) _ensureMainTextData(e);
    const rawInfo = e._rawAliasInfo;
    const rawJoined = rawInfo.joined;
    const rawCompJoined = rawInfo.compactJoined;
    const rawHasNl = rawInfo.hasNewline;

    let compactBonus = 0;
    if (compactQuery) {
      if (e.idL === compactQuery || e.nmCompact === compactQuery) compactBonus = 140;
      else if (
        (rawCompJoined && (rawHasNl ? rawInfo.compactSet.has(compactQuery) : _hasMainExactLine(rawCompJoined, compactQuery)))
        || (compactSynBmps.length > 0 && _anyMainBmp(compactSynBmps, i))
      ) compactBonus = 115;
      else if (wholeSynsCompact.length > 0) {
        let wHit = wholeSynBmps.length > 0 && _anyMainBmp(wholeSynBmps, i);
        if (!wHit) {
          for (let wi = 0; wi < wholeSynsCompact.length; wi++) {
            const wc = wholeSynsCompact[wi];
            if (
              e.idL === wc || e.nmCompact === wc
              || (rawCompJoined && (rawHasNl ? rawInfo.compactSet.has(wc) : _hasMainExactLine(rawCompJoined, wc)))
            ) { wHit = true; break; }
          }
        }
        if (wHit) compactBonus = 95;
        else if (e.nmCompact.indexOf(compactQuery) !== -1) compactBonus = 70;
      } else if (e.nmCompact.indexOf(compactQuery) !== -1) compactBonus = 70;
    }

    let ok = true;
    let score = 0;
    for (let ti = 0; ti < compiledTerms.length; ti++) {
      const alts = compiledTerms[ti];
      let best = -1;
      for (let ai = 0; ai < alts.length; ai++) {
        const a = alts[ai];
        const alt = a.alt;
        const altComp = a.altComp;
        const inBase = e._baseHay.indexOf(altComp) !== -1 || e._baseHaySpaced.indexOf(alt) !== -1;
        const inSyn = a.synHayBmps.length > 0 && _anyMainBmp(a.synHayBmps, i);
        let ownPy = e._ownPy;
        let inOwnPy = false;
        if (!inBase && !inSyn) {
          if (a.pySub) {
            if (ownPy === null) {
              const blob = e._hanBlob !== null ? e._hanBlob : _ensureMainHanBlob(e);
              if (blob && a.pySub(blob)) ownPy = _ensureMainOwnPy(e);
            }
            if (ownPy && ownPy.concat && ownPy.concat.indexOf(altComp) !== -1) inOwnPy = true;
          }
          if (!inOwnPy) continue;
        }
        const wm = a.wordMatch;
        let s = 10;
        if (e.idL === alt || e.nmL === alt || e.nmCompact === altComp) s = 110;
        else if (
          (rawJoined && (rawHasNl ? rawInfo.set.has(alt) : (!a.altHasNl && _hasMainExactLine(rawJoined, alt))))
          || (rawCompJoined && (rawHasNl ? rawInfo.compactSet.has(altComp) : (!a.altCompHasNl && _hasMainExactLine(rawCompJoined, altComp))))
          || (a.synExactBmps.length > 0 && _anyMainBmp(a.synExactBmps, i))
        ) s = 92;
        else if (e.nmL.startsWith(alt) || e.idL.startsWith(alt)) s = 80;
        else if (wm(e.nmL) || wm(e.idL)) s = 64;
        else if ((rawJoined && wm(rawJoined)) || (a.synWordBmps.length > 0 && _anyMainBmp(a.synWordBmps, i))) s = 52;
        else if (e.paramText && wm(e.paramText)) s = 44;
        else {
          let pyPrefixHit = a.synPyPrefixBmps.length > 0 && _anyMainBmp(a.synPyPrefixBmps, i);
          if (!pyPrefixHit && a.pySub) {
            if (ownPy === null) {
              const blob = e._hanBlob !== null ? e._hanBlob : _ensureMainHanBlob(e);
              if (blob && a.pySub(blob)) ownPy = _ensureMainOwnPy(e);
            }
            if (ownPy && ownPy.joined && ownPy.joined.indexOf(a.pyPrefixStr) !== -1) pyPrefixHit = true;
          }
          if (pyPrefixHit) s = 32;
          else if (e.dsL && wm(e.dsL)) s = 26;
          else if (e.nmL.indexOf(alt) !== -1 || e.nmCompact.indexOf(altComp) !== -1) s = 20;
          else s = 10;
        }
        s = Math.round(s * a.mult);
        if (s > best) best = s;
      }
      if (best < 0) { ok = false; break; }
      score += best;
    }
    if (ok || compactBonus > 0) {
      score += compactBonus;
      score += CTF_HOT.has(e.id) ? 25 : 0;
      scored.push({ e, score, nl: e.name.length });
    }
  }
  scored.sort((a, b) => (b.score - a.score) || (a.nl - b.nl));
  return scored; // 全量返回，分页由渲染层负责（默认 20 条 + 加载更多）
}

let _searchActiveIdx = -1;
// 搜索面板「代」令牌：closePanel/renderResults 各推进一代；在途关闭的 onRest 只认自己那一代，
let _searchReturnFocus = null;
function initOpSearch() {
  const input = document.getElementById("opSearchInput");
  const panel = document.getElementById("opSearchPanel");
  if (!input || !panel) return;
  input.title = t('ui.tags.searchHelp');
  const clear = el('button', { id: 'opSearchClear', class: 'topbar-search-clear', type: 'button', hidden: true }, msym('close'));
  const search = input.closest('.topbar-search');
  search.insertBefore(clear, panel);
  let closing = false;
  const syncClear = () => {
    const label = t('ui.allops.clear');
    clear.title = label;
    clear.setAttribute('aria-label', label);
    clear.hidden = !input.value;
    search.classList.toggle('has-query', !clear.hidden);
  };
  const showPanel = () => {
    if (!panel.classList.contains('open') || closing) {
      closing = false;
      panel.classList.add('open');
      enterSurface(panel, -4, { flatBase: true, scale: .88, duration: 175 });
    }
  };

  const closePanel = () => {
    if (!panel.classList.contains("open") && !closing) {
      if (input.getAttribute("aria-expanded") !== "false") input.setAttribute("aria-expanded", "false");
      return;
    }
    if (closing) return;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    closing = true;
    exitSurface(panel, () => { closing = false; panel.classList.remove('open'); panel.replaceChildren(); }, -3,
      { flatBase: true, scale: .96, duration: 125 });
    _searchActiveIdx = -1;
  };

  const pick = (id) => {
    _searchReturnFocus = null;
    input.value = "";
    syncClear();
    closePanel();
    input.blur();
    selectOp(id);
  };

  const renderResults = (results, keepShown) => {
    // 产品负责人 2026-09-02：搜索结果不再砍到 12 条——默认 20 条 + 「加载更多」分页，全量可达。
    const PAGE = 20;
    if (!keepShown) _searchShown = PAGE;
    // Let the first cold query render without geometry reads. Subsequent visible
    // results retain their identity even when ranking changes.
    const positions = !closing && panel.classList.contains('open') ? captureListPositions(panel, 'opid') : null;
    panel.innerHTML = "";
    _searchActiveIdx = -1;
    input.removeAttribute("aria-activedescendant");
    input.setAttribute("aria-expanded", "true");
    if (!results.length) {
      panel.append(el("div", { class: "op-search-empty" }, t("ui.search.empty")));
      showPanel();
      return;
    }
    results.slice(0, _searchShown).forEach((s, i) => {
      const r = s.e;
      // ：族内 op 结果显示名 =「族显示名 - op名」（命中项据此标注所属族）；非族 op 原名不变
      const dispName = r.famName ? (r.famName + " - " + r.name) : r.name;
      const item = el("a", { class: "op-search-item", href: "#/op/" + encodeURIComponent(r.id), tabindex: "-1", role: "option", id: `opSearchOption${i}`, "aria-selected": "false", "data-idx": String(i), "data-opid": r.id, draggable: getOp(r.id)?.referenceOnly ? "false" : "true", title: getOp(r.id)?.referenceOnly ? "" : t("ui.recipe.dragSearchHint"),
        oncontextmenu: e => { if (e.altKey) showFavoriteMenu(e, { opId: r.id }); } },
        el("div", { class: "op-search-item-main" },
          el("span", { class: "op-search-item-name" }, dispName),
          getOp(r.id)?.tags?.includes('scope:local-python') ? el('span', { class: 'exe-badge python-badge', title: t('ui.op.localPython') }, 'Python') : null,
          el("span", { class: "op-search-item-cat" }, catNameById(r.cat)),
          isFavorite(r.id) ? el("span", { class: "op-search-item-fav", "aria-hidden": "true" }, msym("star")) : null,
        ),
        r.desc ? el("div", { class: "op-search-item-desc" }, r.desc) : null,
      );
      // 桌面：HTML5 DnD → 配方链；mousedown 仍点选跳转。
      item.addEventListener("dragstart", (e) => {
        if (getOp(r.id)?.referenceOnly) { e.preventDefault(); return; }
        if (!e.dataTransfer) return;
        e.dataTransfer.effectAllowed = "copy";
        try { e.dataTransfer.setData("application/x-ebctf-op", r.id); } catch { /* ignore */ }
        try { e.dataTransfer.setData("text/plain", r.name); } catch { /* ignore */ }
      });
      item.addEventListener("click", (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) {
          closePanel();
          return;
        }
        e.preventDefault();
        recipeAwareClick(e, () => pick(r.id));
      });
      item.addEventListener("dblclick", (e) => recipeOpDoubleClick(e, r.id));
      item.addEventListener("mouseenter", () => { setActive(i); });
      // 触摸：长按 320ms 后拖到配方链；轻触仍选中跳转。
      if (!getOp(r.id)?.referenceOnly) attachTouchDragToRecipe(item, () => r.id);
      panel.append(item);
    });
    if (results.length > _searchShown) {
      panel.append(el("button", {
        type: "button", class: "op-search-more",
        onclick: (e) => { e.stopPropagation(); _searchShown += PAGE; renderResults(results, true); },
      }, `${t("ui.search.more")}（${results.length - _searchShown}）`));
    }
    showPanel();
    animateListPositions(panel, 'opid', positions);
  };
  let _searchShown = 20;

  const items = () => Array.from(panel.querySelectorAll(".op-search-item"));
  const setActive = (i) => {
    const all = items();
    all.forEach((n) => { n.classList.remove("active"); n.setAttribute("aria-selected", "false"); });
    _searchActiveIdx = i;
    if (i >= 0 && all[i]) {
      all[i].classList.add("active");
      all[i].setAttribute("aria-selected", "true");
      input.setAttribute("aria-activedescendant", all[i].id);
      all[i].scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  };

  input.addEventListener("input", () => {
    syncClear();
    ensurePinyinSearch(); // 首次键入触发拼音表懒载（就绪后经 _pinyinRerender 重算当前输入）
    const results = searchOps(input.value);
    if (!input.value.trim()) { closePanel(); return; }
    renderResults(results);
  });
  const warmSearchOnIntent = () => {
    ensurePinyinSearch();
    _scheduleMainSearchWarmup();
  };
  input.addEventListener("pointerenter", warmSearchOnIntent, { passive: true });
  input.addEventListener("focus", () => {
    warmSearchOnIntent();
    if (input.value.trim()) renderResults(searchOps(input.value));
  });
  input.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    const all = items();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (all.length) setActive((_searchActiveIdx + 1) % all.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (all.length) setActive(_searchActiveIdx < 0 ? all.length - 1 : (_searchActiveIdx - 1 + all.length) % all.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const all2 = items();
      if (_searchActiveIdx >= 0 && all2[_searchActiveIdx]) {
        all2[_searchActiveIdx].click();
      } else if (all2.length === 1) {
        all2[0].click();
      }
    } else if (e.key === "Escape") {
      input.value = "";
      syncClear();
      closePanel();
      input.blur();
      if (_searchReturnFocus?.isConnected) _searchReturnFocus.focus({ preventScroll: true });
      _searchReturnFocus = null;
    }
  });
  clear.addEventListener('mousedown', event => event.preventDefault());
  clear.addEventListener('click', () => {
    input.value = '';
    input.focus({ preventScroll: true });
    syncClear();
    closePanel();
  });
 // 点面板外关闭
  document.addEventListener("click", (ev) => {
    if (!document.getElementById("topbarSearch")?.contains(ev.target)) closePanel();
  });
 // 语言切换后索引失效
  onLocaleChange(() => { syncClear(); _invalidateSearchIndex(true); invalidateAlgoLinkIndex(); });
  syncClear();
 // 拼音就绪后重算当前查询（懒载完成回调）；空闲预热让键入前通常已就绪（同 edu defer 门控手法）
  _pinyinRerender = () => { if (input.value.trim()) renderResults(searchOps(input.value)); };
  if (typeof requestIdleCallback === "function") requestIdleCallback(ensurePinyinSearch, { timeout: 3000 });
  else setTimeout(ensurePinyinSearch, 1500);
}
// 按分类 id 取本地化分类名（搜索候选右侧标签用）
function catNameById(catId) {
  const cat = CATEGORIES.find((c) => c.id === catId);
  return cat ? catName(cat) : catId;
}

// ---- 关于页：顶栏「关于」→ 居中 modal ----
// 内容：项目名 / 作者(EternalBlaze) / 版本 / op 统计 / 技术栈 / 零外发声明 /
// GitHub 仓库入口 / 依赖致谢 / 参考项目 / 许可。
const REPO_URL = "https://github.com/Henglie/EBCrypto";
// 参考项目：写明引用/借鉴内容与地址。
const REFERENCE_PROJECTS = [
  {
    nameKey: "ui.about.refCyberchefName",
    name: "CyberChef（赛博厨师）",
    url: "https://github.com/gchq/CyberChef",
    borrowKey: "ui.about.refCyberchefNote",
    borrow: "「配方链」线性管道式操作串联的交互范式借鉴自它。",
  },
  {
    name: "dCode",
    url: "https://www.dcode.fr/",
    borrowKey: "ui.about.refDcodeNote",
    borrow: "1300+ 编码/密码工具清单交叉对照与收录判定源；多算法口径与官方示例对拍基准。",
  },
  {
    nameKey: "ui.about.refToolsfxName",
    name: "ToolsFx（密码学工具箱）",
    url: "https://github.com/Leon406/ToolsFx",
    borrowKey: "ui.about.refToolsfxNote",
    borrow: "部分古典/现代密码与哈希算法的纯 JS 实现思路参考自其公开实现。",
  },
  {
    name: "flowforge-crypto",
    url: "https://github.com/marlkiller/flowforge-crypto",
    borrowKey: "ui.about.refFlowforgeNote",
    borrow: "早期评估过节点式数据流编排，最终选择更轻的线性配方链，此处记录来源。",
  },
  {
    nameKey: "ui.about.refClipboardName",
    name: "剪贴板里有什么？ (WhatsInYourClipboard)",
    url: "https://github.com/Henglie/WhatsInYourClipboard",
    borrowKey: "ui.about.refClipboardNote",
    borrow: "同作者的前置工程：剪贴板内容智能分类识别（格式嗅探 + 隐写透视）的思路与本工具的「一键解码」相承。",
  },
];
// 关于页：独立路由 #/about，像 op 页一样在工作区渲染（非弹窗）。
// 结构：logo 占位 → 标题 → 简介 → GitHub → 引用项目 → 依赖 → 技术栈 →
//      作者 + 鸣谢 → 注册信息（来源/授权两行）→ 版权（2026–今年，自动取）→ 字库声明。
function openAboutLangModal() {
  ensureExpStyles();
  const previousFocus = document.activeElement;
  const overlay = el("div", { class: "exp-overlay" });
  const dialog = el("div", { class: "exp-dialog about-lang-dialog", role: "dialog", "aria-modal": "true", "aria-label": t("ui.about.langModalTitle") });
  const list = el("div", { class: "about-lang-modal-list", dir: getDir() === "rtl" ? "rtl" : "ltr" });
  list.append(el("p", { class: "about-lang-modal-note" }, t("ui.about.langsNote")));
  let close;
  const closeBtn = el("button", { type: "button", class: "exp-close", title: t("ui.expand.cancel"), onclick: () => close() }, msym("close"));
  const head = el("div", { class: "exp-head" },
    el("div", { class: "exp-title" }, t("ui.about.langModalTitle")),
    closeBtn,
  );
  dialog.append(head, list);
  overlay.append(dialog);
  document.body.append(overlay);
  const onHash = () => close();
  close = () => {
    window.removeEventListener("hashchange", onHash);
    closeModalSurface(overlay);
  };
  window.addEventListener("hashchange", onHash);
  attachModalLifecycle(overlay, { dialog, onClose: close, initialFocus: closeBtn, restoreFocusTo: previousFocus });
  localeCoverage().then((rows) => {
    if (!overlay.isConnected) return;
    const sorted = [...rows].sort((a, b) => {
      const ra = a.loc === "zh" ? 0 : a.loc === "en" ? 1 : 2;
      const rb = b.loc === "zh" ? 0 : b.loc === "en" ? 1 : 2;
      return ra - rb || b.pct - a.pct || a.name.localeCompare(b.name);
    });
    for (const r of sorted) {
      list.append(el("div", { class: "about-lang-row" },
        el("span", { class: "about-lang-name" }, r.name),
        el("span", { class: "about-lang-pctx" }, `${r.pct.toFixed(1)}%`),
      ));
    }
  }).catch(() => {});
  try { closeBtn.focus(); } catch { /* ignore */ }
}

function renderAbout(host) {
  const page = el("div", { class: "about-page" });

 // ① 顶部 logo（软件图标）
  const logo = el("div", { class: "about-logo", "aria-hidden": "true" },
    el("img", { class: "about-logo-img", src: _licenseBranding.appIcon?.dataUrl || "public/logo.webp", alt: "", width: "96", height: "96", loading: "lazy",
      onerror: event => { if (event.target.getAttribute('src') !== 'public/logo.webp') event.target.src = 'public/logo.webp'; } }));

 // ② 标题（去掉 badges，只留名 + 版本号小字）
  const title = el("div", { class: "about-title" }, appDisplayName() || t("ui.about.appName"));
  const ver = el("div", { class: "about-ver" }, "v" + APP_VERSION);

 // ③ 简介
  const intro = el("p", { class: "about-intro" }, t("ui.about.intro"));

 // ④ GitHub / 文档入口（零外发：仅外跳链接，不嵌徽章图、不拉 star 数）
  const repoBtn = el("a", {
    class: "about-repo-btn", href: REPO_URL, target: "_blank", rel: "noopener noreferrer",
  }, msym("code"), el("span", null, t("ui.about.repoBtn")));
  const isCnManual = isCnBaseLocale(getLocale());
  const manualHref = isCnManual ? "manual/manual.zh.html" : "manual/manual.en.html";
  const manualLabel = ((v) => v !== "ui.about.manualBtn" ? v : (isCnManual ? "离线使用手册" : "Offline User Manual"))(t("ui.about.manualBtn"));
  const manualTip = ((v) => v !== "ui.about.manualBtnTip" ? v : (isCnManual ? "在新标签页打开随包离线双语 Wiki 使用手册（含全量算子参考，零外发）" : "Open the bundled offline bilingual Wiki manual in a new tab (complete op reference, zero outbound)"))(t("ui.about.manualBtnTip"));
  const docBtns = el("div", { class: "about-doc-btns" },
    el("a", {
      id: "aboutManualLink",
      class: "about-repo-btn",
      "data-role": "offline-manual-link",
      href: manualHref,
      target: "_blank",
      rel: "noopener noreferrer",
      title: manualTip,
    }, msym("menu_book"), el("span", null, manualLabel)),
    el("a", {
      class: "about-repo-btn", href: REPO_URL + "/blob/main/README.md", target: "_blank", rel: "noopener noreferrer",
    }, msym("description"), el("span", null, t("ui.about.readmeBtn"))),
    el("a", {
      class: "about-repo-btn", href: REPO_URL + "/blob/main/CHANGELOG.md", target: "_blank", rel: "noopener noreferrer",
    }, msym("history"), el("span", null, t("ui.about.changelogBtn"))),
  );

  page.append(el("div", { class: "about-hero" }, logo, title, ver, intro, repoBtn, docBtns));
  if (showLocalQuote(getLocale())) page.append(el('blockquote', { class: 'about-local-quote', lang: 'zh-CN', dir: 'ltr' },
    el('p', {}, '“' + LOCAL_QUOTE.text + '”'), el('footer', {}, LOCAL_QUOTE.attribution)));

 // 通用小节工厂
  const section = (labelKey, ...nodes) => {
    const sec = el("div", { class: "about-section" });
    sec.append(el("div", { class: "about-sec-label" }, t(labelKey)));
    for (const n of nodes) if (n) sec.append(n);
    return sec;
  };

  // op 统计（从 registry 动态取，含 10 大类 + 本地桥细分类）；虚拟 cryptoTryAll 不计入。
  const opCount = OPS.filter(isCountedOp).length;
  const catCount = CATEGORIES.filter((c) => c.id !== "home").length;

 // ⑤ 技术栈 + 功能规模 + 隐私（键值行）
  const kv = (label, valNode) => el("div", { class: "about-row" },
    el("div", { class: "about-row-label" }, label),
    el("div", { class: "about-row-val" }, valNode),
  );
  page.append(section("ui.about.stack",
    kv(t("ui.about.opCount"), el("span", null, t("ui.about.opCountVal", opCount, catCount))),
    kv(t("ui.about.stack"), el("span", null, t("ui.about.stackVal"))),
    kv(t("ui.about.privacy"), el("span", { class: "about-privacy" }, t("ui.about.privacyVal"))),
  ));

 // ⑥ 参考项目：写明借鉴内容 + 地址
  const refWrap = el("div", { class: "about-refs" });
  for (const r of REFERENCE_PROJECTS) {
    const rName = r.nameKey ? ((v => v !== r.nameKey ? v : r.name)(t(r.nameKey))) : r.name;
    const rBorrow = r.borrowKey ? ((v => v !== r.borrowKey ? v : r.borrow)(t(r.borrowKey))) : r.borrow;
    const nameNode = r.url && r.url !== "TODO"
      ? el("a", { class: "about-ref-name", href: r.url, target: "_blank", rel: "noopener noreferrer" }, rName)
      : el("span", { class: "about-ref-name" }, rName);
    refWrap.append(el("div", { class: "about-ref" }, nameNode, el("span", { class: "about-ref-note" }, rBorrow)));
  }
  page.append(section("ui.about.refs", refWrap));

 // 依赖与致谢
 // 新增条目的 note 走本地中文兜底（i18n 冻结期不进主表，解冻后回收为正式 key）。
 // ⚠ 许可红线（产品负责人）：只列 MIT/BSD/Apache 等宽松许可；GPL/LGPL 等传染性协议不在此列
 //  （如快速换算的 WASM 汇编引擎 Keystone 为 GPL-2.0，按规不展示，许可信息仅存 PROGRESS.md）。
  const _DEP_ZH = {
    "ui.about.depCm": "自定义实现编辑器内核（行号 / 语法高亮 / 查找 / 撤销 / 括号配对），以 MIT 许可内嵌打包，零运行时外发。",
    "ui.about.depCapstone": "机器码反汇编引擎（WASM 编译版），多架构指令级解析，BSD-3-Clause 许可。",
    "ui.about.depNoble": "椭圆曲线与哈希最小闭包（noble-curves/noble-hashes），MIT 许可内嵌打包（含 LICENSE.txt）。",
    "ui.about.depBwip": "条形码生成引擎 bwip-js + BWIPP，双 MIT 许可，零运行时外发。",
    "ui.about.depMtcolor": "Material Design 3 动态取色算法，Apache-2.0 许可随包（public/vendor/material-color/）。",
    "ui.about.depZxing": "二维码/条码解码内核 zxing-wasm（上游 ZXing-C++），MIT 许可随包（public/wasm/zxing/LICENSE）。",
  };
  const depT = (k) => { const v = t(k); return v === k && _DEP_ZH[k] ? _DEP_ZH[k] : v; };
  const deps = [
    { name: "CodeMirror 6", note: depT("ui.about.depCm"), lic: "MIT" },
    { name: "Capstone", note: depT("ui.about.depCapstone"), lic: "BSD-3-Clause" },
    { name: "KaTeX", note: t("ui.about.depKatex"), lic: "MIT" },
    { name: t("ui.about.depTianheng"), note: t("ui.about.depTianhengNote"), lic: t("ui.about.depTianhengLic") },
    { name: "Material Symbols", note: t("ui.about.depMsym"), lic: "Apache-2.0" },
    { name: "noble curves/hashes", note: depT("ui.about.depNoble"), lic: "MIT" },
    { name: "bwip-js + BWIPP", note: depT("ui.about.depBwip"), lic: "MIT" },
    { name: "material-color-utilities", note: depT("ui.about.depMtcolor"), lic: "Apache-2.0" },
    { name: "zxing-wasm", note: depT("ui.about.depZxing"), lic: "MIT" },
  ];
  const depWrap = el("div", { class: "about-deps" });
  for (const d of deps) {
    depWrap.append(el("div", { class: "about-dep" },
      el("span", { class: "about-dep-name" }, d.name),
      el("span", { class: "about-dep-note" }, d.note),
      el("span", { class: "about-dep-lic" }, d.lic),
    ));
  }
  page.append(section("ui.about.credits", depWrap));

 // ⑥.5 语言支持：各语言界面文案翻译完成度（相对中文权威表，运行时统计）。
 //  恒烈 2026-10-12 要求：关于页备注各语言翻译百分比，每个版本都要做 —— 故改为
 //  打开本页时实时计算，新增文案键后百分比自动跟随，不需要任何手工维护。
 const langBtn = el("button", { type: "button", class: "chip-btn" }, t("ui.about.langButton"));
 langBtn.addEventListener("click", openAboutLangModal);
 page.append(section("ui.about.langs",
   el("p", { class: "about-langs-note" }, t("ui.about.langsNote")),
   langBtn,
 ));

 // ⑦ 作者 + 贡献者（胶囊）+ 鸣谢
 //  创始人：头像 + 加粗名 + 角色徽标；其他开源贡献者：纯胶囊无头像。
  const contribWrap = el("div", { class: "about-contribs" });
  contribWrap.append(
    el("span", { class: "about-capsule about-capsule-founder" },
      el("img", { class: "about-capsule-avatar", src: "public/contributors/fang.jpg", alt: "", loading: "lazy" }),
      el("span", { class: "about-capsule-name" }, "恒烈 · EternalBlaze"),
      el("span", { class: "about-capsule-role" }, t("ui.about.founderBadge")),
    ),
  );
  // 后续贡献者列表集中维护在 src/core/contributors.js（主 UI 与极简 UI 共享单一数据源）。
  for (const c of OTHER_CONTRIBUTORS) {
    const cap = el("span", { class: c.avatar ? "about-capsule about-capsule-founder" : "about-capsule" });
    if (c.avatar) cap.append(el("img", { class: "about-capsule-avatar", src: c.avatar, alt: "", loading: "lazy" }));
    cap.append(el("span", { class: "about-capsule-name" }, c.name));
    cap.append(el("span", { class: "about-capsule-role" }, t(c.tierKey)));
    if (c.noteKey || c.note) cap.append(el("span", { class: "about-capsule-note" }, c.note || t(c.noteKey)));
    contribWrap.append(cap);
  }
  page.append(section("ui.about.contributors",
    contribWrap,
    el("p", { class: "about-thanks" }, t("ui.about.thanksVal")),
  ));

 // ⑦.5 授权附加展示项（_license.ext）：全部文本与数据均来自 license.bin，源码不含任何字面量。
 //  无 bin 时 ext 为 null，整体跳过。结构：{ title, img, imgCap, rows:[{icon,label,value,href}] }。
  const ext = _licenseBranding.ext || null;
  if (ext && typeof ext === "object") {
    const extNodes = [];
    if (ext.img) {
      // 尺寸可选：imgW 数字（px，钳 80~480）→ 覆盖 CSS 默认最大宽；未给则用样式默认值。
      const w = Number(ext.imgW);
      const openImg = () => openImageLightbox(ext.img, ext.imgCap || ext.title || "");
      const imgAttrs = {
        class: "about-ext-media", src: ext.img, alt: ext.imgCap || "", loading: "lazy",
        title: t("ui.ci.zoom"), onclick: openImg, ...keyBtn(openImg),
      };
      // 图 + 图注包进 figure（figure 定宽、图与注都 width:100% 填满）→ 图注收到图片显示宽、居中在图正下方。
      // imgW（bin 可选）覆盖 figure 宽度（非 img max-width）：figure 是定宽基准，图注跟着它收缩。
      const figAttrs = { class: "about-ext-fig" };
      if (Number.isFinite(w) && w > 0) figAttrs.style = `width:${Math.min(Math.max(w, 80), 480)}px`;
      const fig = el("figure", figAttrs, el("img", imgAttrs));
      if (ext.imgCap) fig.append(el("figcaption", { class: "about-ext-cap" }, ext.imgCap));
      extNodes.push(fig);
    }
    if (Array.isArray(ext.rows)) {
      for (const r of ext.rows) {
        if (!r || !r.value) continue;
        const valNode = r.href
          ? el("a", { class: "about-ext-link", href: r.href, target: "_blank", rel: "noopener noreferrer" }, r.value)
          : el("span", { class: "about-ext-val" }, r.value);
        extNodes.push(el("div", { class: "about-ext-row" },
          ...(r.icon ? [msym(r.icon, "about-ext-ico")] : []),
          ...(r.label ? [el("span", { class: "about-ext-label" }, r.label)] : []),
          valNode,
        ));
      }
    }
    if (extNodes.length) {
      const box = el("div", { class: "about-section" });
      if (ext.title) box.append(el("div", { class: "about-sec-label" }, ext.title));
      box.append(...extNodes);
      page.append(box);
    }
  }

 // ⑧ 授权信息（胶囊）：由 license.bin 验签结果驱动。
 //  验签通过 → 绿色「已验证授权」胶囊 + 授权对象 + 签发时间；无 bin / 失败 → 中性「开源自编译」胶囊。
  const licVerified = !!_license.verified;
  // 验签通过 → 三个不同色胶囊各占一行：①授权（绿）②来源（蓝）③签发时间（琥珀）+ 第四行 note 纯文本。
  //  无 bin / 失败 → 单个中性「开源自编译」胶囊。
  const pill = (variant, label, val) =>
    el("div", { class: "about-license-pill about-license-line is-" + variant },
      el("span", { class: "about-license-dot" }),
      el("span", { class: "about-license-status" }, label),
      ...(val ? [
        el("span", { class: "about-license-sep" }, "·"),
        el("span", { class: "about-license-to" }, val),
      ] : []),
    );
  const licNodes = [];
  if (licVerified) {
    licNodes.push(pill("verified", t("ui.about.regToLabel"), _license.licensedTo || null));
    if (_license.source) licNodes.push(pill("source", t("ui.about.regFromLabel"), _license.source));
    if (_license.issuedAt) {
      const d = new Date(_license.issuedAt);
      if (!isNaN(d)) licNodes.push(pill("time", t("ui.about.regIssuedAt"), d.toLocaleString()));
    }
    // 第四行：备注（无胶囊，纯文本小字）。
    if (_license.note) licNodes.push(el("div", { class: "about-license-note" }, _license.note));
  } else {
    licNodes.push(pill("oss", t("ui.about.regSourceGithub"), null));
  }
  const copyLicenseText = async (value) => {
    try { await navigator.clipboard.writeText(value); toast(t("ui.about.keyCopied")); }
    catch { /* The selectable value remains available for manual copying. */ }
  };
  const keyRow = (label, value, button) => el("div", { class: "about-key-item" },
    el("div", { class: "about-public-key-label" }, t(label)),
    el("div", { class: "about-key-line" }, value, button),
  );
  const fpNode = el("code", { class: "about-public-key-value about-public-key-fp", dir: "ltr", "aria-live": "polite" }, t("ui.about.fingerprintPending"));
  const fpButton = el("button", { type: "button", class: "chip-btn about-key-copy",
    onclick: () => copyLicenseText(fpNode.textContent) }, t("ui.about.copyFingerprint"));
  fpButton.disabled = true;
  licensePublicKeyFingerprint().then((fp) => {
    fpNode.textContent = fp;
    fpButton.disabled = false;
  }).catch(() => { fpNode.textContent = t("ui.about.fingerprintUnavailable"); });
  licNodes.push(el("div", { class: "about-public-key" },
    keyRow("ui.about.publicKey", el("code", { class: "about-public-key-value", dir: "ltr" }, PUBLIC_KEY_B64),
      el("button", { type: "button", class: "chip-btn about-key-copy", onclick: () => copyLicenseText(PUBLIC_KEY_B64) }, t("ui.about.copyPublicKey"))),
    keyRow("ui.about.fingerprint", fpNode, fpButton),
  ));
  page.append(section("ui.about.regTitle", ...licNodes));

 // 天珩字库版权与修改声明（作者沈天珩本人要求，法律硬约束）
  page.append(section("ui.about.fontNoticeTitle",
    el("div", { class: "about-font-notice-body" },
      el("p", null, t("ui.about.fontOrigAuthor")),
      el("p", null, t("ui.about.fontModified")),
      el("p", { class: "about-font-warn" }, t("ui.about.fontNonCommercial")),
    ),
  ));

 // ⑨ 版权年份：2026 起，结束年自动取今年（{0} 占位）。
  const thisYear = new Date().getFullYear();
  const yearRange = thisYear > 2026 ? `2026–${thisYear}` : "2026";
  page.append(el("div", { class: "about-copyright" }, t("ui.about.copyright", yearRange)));

  host.append(page);
}

// 应用静态顶栏文案（HTML 里写死的中文 → 按当前语言刷新）。
function applyStaticI18n() {
 // 首屏静态图标：HTML 里写死字面文本（terminal/translate…），启动时注入 SVG，消除闪字。
  const setIcon = (sel, name) => { const n = document.querySelector(sel); if (n) n.innerHTML = iconSvg(name); };
  setIcon("#btnLang .msym", "translate");
  setIcon("#btnFont .msym", "tune");
  setIcon("#btnPlugins .msym", "extension");
  setIcon("#btnAllOps .msym", "apps");
  setIcon("#btnAbout .msym", "info");
  setIcon("#topbarSearch .topbar-search-icon", "search");
  setIcon("#btnUpdate .msym", "update");
  setIcon("#btnMoreActions .msym", "apps");
  setIcon("#btnTheme .msym", document.documentElement.getAttribute("data-theme") === "dark" ? "dark_mode" : "light_mode");

  const set = (sel, txt) => { const n = document.querySelector(sel); if (n) n.textContent = txt; };
  const brandName = appDisplayName() || t("ui.brand.title"); // 授权 appName 覆盖（未声明用内置名）
  set(".brand-title", brandName);
  const brandIcon = document.querySelector('.brand-icon');
  if (brandIcon) {
    const fallback = 'public/icons/app-icon-192.png';
    brandIcon.src = _licenseBranding.appIcon?.dataUrl || fallback;
    brandIcon.onerror = () => { if (brandIcon.getAttribute('src') !== fallback) brandIcon.src = fallback; };
  }
  refreshManifestBranding(getLocale(), _license);
  document.title = brandName;
  set("#btnUpdate .icon-btn-label", t("ui.topbar.update"));
  set("#btnLang .icon-btn-label", t("ui.topbar.lang"));
  set("#btnFont .icon-btn-label", t("ui.env.btn"));
  set("#btnPlugins .icon-btn-label", t("ui.plugin.btn"));
  set("#btnAllOps .icon-btn-label", allOpsLabel());
  set("#btnAbout .icon-btn-label", t("ui.about.btn"));
  set("#btnThemeLabel", t("ui.topbar.theme"));
  const searchInput = document.getElementById("opSearchInput");
  if (searchInput) {
    searchInput.setAttribute("placeholder", t("ui.search.placeholder"));
    searchInput.setAttribute("aria-label", t("ui.search.placeholder"));
    document.getElementById("opSearchPanel")?.setAttribute("aria-label", t("ui.search.placeholder"));
  }
  const setAttr = (sel, attr, v) => { const n = document.querySelector(sel); if (n) n.setAttribute(attr, v); };
  setAttr("#btnUpdate", "title", `${t("ui.topbar.update")} · v${APP_VERSION}`);
  setAttr("#btnUpdate", "aria-label", `${t("ui.topbar.update")} · v${APP_VERSION}`);
  setAttr("#btnRepo", "title", t("ui.topbar.repo"));
  setAttr("#btnRepo", "aria-label", t("ui.topbar.repo"));
  setAttr("#btnTheme", "title", t("ui.topbar.theme"));
  setAttr("#btnLang", "title", t("ui.topbar.lang"));
  setAttr("#btnFont", "title", t("ui.env.btn"));
  setAttr("#btnAbout", "title", t("ui.about.btn"));
  setAttr("#btnAbout", "aria-label", t("ui.about.btn"));
  setAttr("#btnPlugins", "title", t("ui.plugin.title"));
  setAttr("#btnPlugins", "aria-label", t("ui.plugin.title"));
  setAttr("#navResizer", "title", t("ui.topbar.navResizer"));
  setAttr("#btnAllOps", "title", allOpsLabel());
  setAttr("#btnAllOps", "aria-label", allOpsLabel());
  setAttr("#btnMoreActions", "title", t("ui.topbar.more"));
  setAttr("#btnMoreActions", "aria-label", t("ui.topbar.more"));
  const shortcut = document.querySelector(".search-shortcut");
  if (shortcut) shortcut.textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ K" : "Ctrl K";
  // 抽屉汉堡的 title/aria 也需随启动懒加载语言与手动切换同步（模块自初始化时 en 字典可能未就绪）。
  refreshMobileDrawerLabels();
}

// Late education data updates only its own card, preserving editors, current
// control focus and in-flight work after the selected interface is ready.
function loadEnglishEducation() {
  import('./core/eduContent.en.js').then(() => {
    invalidateAlgoLinkIndex();
    if (!isCnBaseLocale(getLocale()) && state.view === 'op' && _wsOpId === state.opId) renderEduCard(state.opId, { immediate: true });
  }).catch(e => console.warn('[edu-en] 英文科普层加载失败，回落中文科普：', e));
}
onLocaleChange((loc) => {
  invalidateAlgoLinkIndex();
  if (!isCnBaseLocale(loc)) loadEnglishEducation();
  applyStaticI18n();
  sideNav.rebuild();
  renderWorkspace();
});

// ============ 注册密钥+密文一键尝试（virtual op，renderOp 特殊渲染）============
register({
  id: "cryptoTryAll",
  cat: "crypto",
  name: "密钥+密文一键尝试",
  desc: "给定密文+密钥(+IV)，自动尝试所有 AES/SM4/DES/3DES/RC4/XOR/Fernet/Rabbit 适用模式与编码组合（尝试所有对称解密），用目标特征或可打印率+熵打分",
  params: [],
  run: async () => "",
});

// ---- 侧栏拖拽调宽：拖 .nav-resizer 改 --nav-w（会话态，不持久化）。
// 折叠态不响应拖拽；展开后恢复上次拖出的宽度。范围 180-480px。
function initNavResizer() {
  const rez = document.getElementById("navResizer");
  const nav = $nav;
  if (!rez || !nav) return;
  let dragging = false;
  const onMove = (e) => {
    if (!dragging) return;
    const x = e.touches ? e.touches[0].clientX : e.clientX;
    const w = Math.max(180, Math.min(480, x - nav.getBoundingClientRect().left));
    state.navW = w;
    document.documentElement.style.setProperty("--nav-w", w + "px");
  };
  const stop = () => {
    if (!dragging) return;
    dragging = false;
    document.body.classList.remove("nav-resizing");
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", stop);
  };
  const start = (e) => {
    if (navRail()) return; // 折叠态 / 窄屏 rail 不拖
    dragging = true;
    document.body.classList.add("nav-resizing");
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", stop);
    e.preventDefault();
  };
  rez.addEventListener("mousedown", start);
 // 双击把手 → 复位默认宽度
  rez.addEventListener("dblclick", () => {
    state.navW = 0;
    document.documentElement.style.removeProperty("--nav-w");
  });
}

// ============ 启动 ============
// 应用内减动效开关（默认关＝动画照常；localStorage 'ebctf.reduceMotion'='1' 开启）。
// 必须在任何渲染前落类，保证首屏动画策略一致。OS 偏好不再自动接管（产品负责人 2026-09-09 指示）。
try {
  if (localStorage.getItem("ebctf.reduceMotion") === "1") {
    document.documentElement.classList.add("reduce-motion");
  }
} catch { /* storage 被禁：默认不开启减动效，不白屏 */ }
initPwa();
prepareContentFont();
// Resolve only the selected interface dictionary alongside draft restoration.
// Optional education data remains outside the interactive startup boundary.
const [, initialLocale] = await Promise.all([workspaceDrafts.ready, initLocale()]);
applyStaticI18n();
initTopbar();
initNavResizer();
// 窄屏边界交叉时重渲导航：桌面 rail 态与窄屏完整抽屉态随视口宽度切换（navRail()），
// 否则已展开的二级菜单会残留旧布局（rail 60px 里横向溢出，或抽屉里缺分类名）。
let _lastNavRail = null;
function trackNavRail() {
  const r = navRail();
  if (_lastNavRail !== null && r !== _lastNavRail) sideNav.syncLayout();
  _lastNavRail = r;
}
window.addEventListener("resize", trackNavRail);
trackNavRail();
// 启动时恢复用户上次选的强调色（localStorage），随当前 data-theme 明暗重算 tonal。
applySavedAccent();
// 后台启用 B 路线 HCT 精确引擎（Google material-color-utilities，本地 vendor 懒加载）。
// 加载完用精确 tonal 重算一次（渐进增强：A 路线已先出色，HCT 到位后无缝替换）。失败静默留 A 路线。
enableHctEngine().then((ok) => { if (ok) reapplyAccent(); }).catch(() => { /* 降级留 A 路线 */ });
// 按当前 hash 定位（#/op/xxx 直达该功能，刷新/中键多开保持）；无 hash → 首页
_appBootReady = true;
applyRoute();
// 授权：异步读 license.bin 验签，写回 _license；若当前在关于页则重渲染以显示授权信息。
// fire-and-forget，不阻塞启动。未读到 / 验签失败时 _license 保持开源自编译默认。
loadLicense().then(async (lic) => {
  if (lic) _license = lic;
  _licenseBranding = await prepareLicenseBranding(_license);
  if (state.view === "about") renderWorkspace();
 // 授权自带自定义软件名时刷新顶栏品牌与页面标题（启动时 license 已按内置名渲染过一遍）
  if (appDisplayName()) applyStaticI18n();
}).catch(() => { /* 读取失败静默留开源默认 */ });
clearTimeout(startupLoadingTimer);
setLoadingProgress(100, "ui.loading.ready");
hideLoadingScreen();
// 首屏就绪后闲时预载热点批（CTF_HOT 命中源文件，不占首屏带宽）
preloadIdle([...CTF_HOT].map(HOT_FILE_OF).filter(Boolean));
// 空闲预热英文表（en 已改按需加载，不进主 bundle）：双语对照注解数秒内就绪。
warmEnglish();
if (!isCnBaseLocale(initialLocale)) loadEnglishEducation();
function HOT_FILE_OF(id) { return OP_FILE_MAP[id]; } // 热点 op → 源文件
// 区分本地版 vs 服务器版。判据 = bridge 是否在线（GenericStart.py 本地部署会同进程自启桥）。
// 本地版：桥在 → 页面加载完后后台渐进拉全量天珩 4 平面（补冷僻字，不阻塞首屏）。
// 服务器版：桥不在 → 只留首屏子集，全量 31MB 不自动拉（省带宽/加速首屏），留环境面板手动加载。
// ---------- M3 动态取色（种子色 → tonal 语义变量，本地纯计算零外发）----------
// 用户在环境面板选强调色 → 存 localStorage("ebctf.accent") → applyAccent 覆盖 primary 族。
// 默认不设（留空）→ 用 theme.css 出厂砖红，不动。设过才生效。
const ACCENT_KEY = "ebctf.accent";
function currentThemeDark() {
  return document.documentElement.getAttribute("data-theme") !== "light";
}
function applySavedAccent() {
  if (document.documentElement.hasAttribute("data-palette")) { resetAccent(); return; }
  let seed = null;
  try { seed = localStorage.getItem(ACCENT_KEY); } catch { /* 隐私模式忽略 */ }
 // 无保存色 → 回落默认砖红种子，走动态取色管线生成整套 M3 主题（含淡暖灰中性 surface）
 // 而非停在 theme.css 静态重酒红中性。这样默认整站是 M3 生成的暖主题，换色时无缝切色系。
  if (!seed) seed = DEFAULT_ACCENT.seed;
  try { applyAccent(seed, { dark: currentThemeDark() }); } catch { /* 非法值忽略 */ }
}
// 主题切换后调：设过自定义色才以新明暗重算，否则不动（出厂色随 theme.css 自动切）。
// 无用户保存色但启动已应用系统强调色时，回退用系统色重算（明暗切换跟随系统色）。
function reapplyAccent() {
  if (document.documentElement.hasAttribute("data-palette")) { resetAccent(); return; }
  let seed = null;
  try { seed = localStorage.getItem(ACCENT_KEY); } catch { /* 忽略 */ }
  if (!seed) seed = _systemAccentSeed;
 // 无用户色/系统色 → 回落默认砖红种子，仍走动态管线（生成 M3 淡暖灰中性，非 theme.css 静态重酒红）
  if (!seed) seed = DEFAULT_ACCENT.seed;
  try { applyAccent(seed, { dark: currentThemeDark() }); } catch { /* 忽略 */ }
}

// ---------- 系统强调色（本地桥读 Windows 注册表 AccentColor，零外发）----------
// 仅 fetch 本机 bridge（127.0.0.1:8181/api/accent）。成功返 {accent:"#RRGGBB",…}；
// 非 Windows / 读失败 → 501；桥不在 → fetch 抛错。任一失败均静默降级 theme.css 砖红。
// 系统色不写 localStorage（属「跟随系统」而非用户显式选色），单记 _systemAccentSeed
// 供主题明暗切换时 reapplyAccent 复算。用户在环境面板手动「同步系统色」才持久化为选择。
let _systemAccentSeed = null;
// 归一化 #RRGGBB（大写转小写 + 合法校验）；非法返 null
function normAccentHex(v) {
  if (!v) return null;
  let h = String(v).trim().toLowerCase().replace(/^#/, "");
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  if (h.length !== 6 || /[^0-9a-f]/.test(h)) return null;
  return "#" + h;
}
// fetch 系统强调色 → 合法 #RRGGBB 或 null（不抛错，供降级）。
async function fetchSystemAccent() {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1500);
    const r = await fetchLocalBridge("http://127.0.0.1:8181/api/accent", { signal: ctrl.signal, cache: "no-store" });
    clearTimeout(timer);
    if (!r.ok) return null;                 // 501（非 Win/读失败）→ 降级
    const j = await r.json();
    return j && j.accent ? normAccentHex(j.accent) : null;
  } catch {
    return null;                            // 桥不在 / 超时 / 解析失败 → 降级
  }
}
// 启动时（仅本地版）：用户未手动选过色 → 用系统色做默认动态取色。尊重已保存的用户选择。
async function initSystemAccent() {
  let saved = null;
  try { saved = localStorage.getItem(ACCENT_KEY); } catch { /* 忽略 */ }
  if (saved) return;                        // 用户已显式选色，不覆盖
  const hex = await fetchSystemAccent();
  if (!hex) return;                         // 降级：静默留 theme.css 砖红
  _systemAccentSeed = hex;
  if (document.documentElement.hasAttribute("data-palette")) return;
  try { applyAccent(hex, { dark: currentThemeDark() }); } catch { return; }
  console.info("[accent] 已应用系统强调色 " + hex);   // 降级链上最多一条 info
}
// 供 envPanel「同步系统色」按钮调用：手动读系统色并应用。用户主动点 → 持久化为选择。
// 返回 { ok, accent } 供 UI toast 反馈。
function exitPaletteKeepLightness() {
  if (document.documentElement.hasAttribute("data-palette")) applyThemePref(currentThemeDark() ? "dark" : "light", true);
}
window.__ebctfSyncAccent = async () => {
  const hex = await fetchSystemAccent();
  if (!hex) return { ok: false };
  exitPaletteKeepLightness();
  try { applyAccent(hex, { dark: currentThemeDark() }); } catch { return { ok: false }; }
  try { localStorage.setItem(ACCENT_KEY, hex); } catch { /* 忽略 */ }
  _systemAccentSeed = null;                 // 已持久化为用户选择，清系统色临时态
  return { ok: true, accent: hex };
};
// 供 envPanel 色板 UI 调用：选色即时应用 + 持久化；resetAccent 由 envPanel 直接 import。
window.__ebctfSetAccent = (seed) => {
  seed = normAccentHex(seed);
  if (!seed) return;
  exitPaletteKeepLightness();
  try { applyAccent(seed, { dark: currentThemeDark() }); } catch { /* 忽略 */ }
  try { localStorage.setItem(ACCENT_KEY, seed); } catch { /* 忽略 */ }
};
window.__ebctfClearAccent = () => {
  try { localStorage.removeItem(ACCENT_KEY); } catch { /* 忽略 */ }
};
window.__ebctfResetAccentToOriginal = () => {
  exitPaletteKeepLightness();
  _systemAccentSeed = null;
  window.__ebctfClearAccent();
  applyAccent(DEFAULT_ACCENT.seed, { dark: currentThemeDark() });
};

// window.__ebctfRuntime 供 envPanel 等读取当前形态（"local" | "server"，探测前 null）。
window.__ebctfRuntime = null;
// 与 envPanel 的 PACK_STATE_KEY 同源；只读判断用户是否真的装过可选的 fonts 包。
function offlinePackInstalled(id) {
  try {
    const raw = localStorage.getItem("ebctf.offlinePacks.v1");
    if (!raw) return false;
    const s = JSON.parse(raw);
    const v = s && s.installed && s.installed[id];
    return !!(v && (v === true || (Array.isArray(v.entries) && v.entries.length > 0)));
  } catch { return false; }
}
async function detectRuntimeAndPreload() {
  let isLocal = false;
  try {
    const h = await bridgeHealth();
    isLocal = !!(h && h.ok);
  } catch { isLocal = false; }
  window.__ebctfRuntime = isLocal ? "local" : "server";
  if (isLocal) {
    // 全量字体是可选离线包，不能因本地桥在线就自动拉 31MB。
    // 用户装过 fonts 包才后台补全量；未装时仍可用首屏子集与手动加载。
    if (offlinePackInstalled("fonts")) preloadAllPlanes();
    initSystemAccent();   // 仅本地版且用户未选色时，用系统强调色做默认动态取色（失败静默降级）
  }
  restorePlugins();       // 后台恢复上次启用的插件（动态 import，不进主 bundle、不拖首屏）
  warmupAlgoLinkIndex({ getLocale, ops: OPS, opName });
  ensurePinyinSearch();
  _scheduleMainSearchWarmup();
 // 智能分析三链空闲预热（同 edu 门控手法：不与首屏抢带宽；失败静默，首次拖入时还会再试）
  const idleChain = typeof requestIdleCallback === "function" ? (cb) => requestIdleCallback(cb, { timeout: 5000 }) : (cb) => setTimeout(cb, 2500);
  idleChain(() => { ensureAnalysisChains().catch(() => {}); });
}

// 插件系统：动态 import 宿主，恢复用户上次启用的插件。宿主/插件全按需加载
// 主项目不静态依赖任何插件，失败静默降级不阻塞启动。内置示例插件随主项目分发免 URL。
async function restorePlugins() {
  try {
    const host = await import("./plugin/pluginHost.js");
    const builtins = {};
 // 内置参考插件（默认不启用，用户在插件面板可一键启用；此处只登记免 URL 供恢复）
    builtins["hello-cipher"] = await import("./plugin/examples/hello-cipher/index.js");
    host.onPluginsChange(() => {
      _searchWarmupDoneIdx = null;
      if (_appBootReady) _scheduleMainSearchWarmup();
      invalidateAlgoLinkIndex();
      warmupAlgoLinkIndex({ getLocale, ops: OPS, opName });
      const match = location.hash.match(/^#\/op\/(.+)$/);
      if (match) {
        const id = decodeURIComponent(match[1]), op = getOp(id);
        if ((op && (state.view !== 'op' || state.opId !== (op.__aliasOf?.id || op.id)))
          || (!op && state.view === 'op')) { applyRoute(); return; }
      }
      try { sideNav.rebuild(); } catch { /* 忽略 */ }
      if (state.view === "all") { try { renderWorkspace(); } catch { /* 忽略 */ } }
    });
    await host.restoreEnabled(builtins);
  } catch (e) {
    console.warn("[plugin] 宿主加载失败，已跳过（不影响主功能）：", e && e.message ? e.message : e);
  }
}
// 配方页 Magic 薄钩子：UI 层只负责「候选 → 节点」，magic 全量候选/强度/预算仍留在主入口。
window.__ebctfRecipeMagic = async function (text, opts = {}) {
  const q = String(text || "");
  if (!q.trim()) return [];
  await ensureAll().catch(() => { /* 缺模块时 magic 自行降级 */ });
  const cands = await magicDecode(q, {
    maxDepth: opts.maxDepth || 2,
    paramScan: opts.paramScan !== false,
    lenient: true,
    timeBudget: opts.timeBudget || 5000,
    maxCandidates: opts.maxCandidates || 20,
  });
  return (cands || []).slice(0, 10).map((c) => ({
    confidence: c.confidence,
    result: c.result,
    steps: (c.steps || []).map((s) => ({
      opId: s.opId,
      params: s.params || {},
      paramLabel: s.paramLabel || "",
    })),
  }));
};

if (document.readyState === "complete") detectRuntimeAndPreload();
else window.addEventListener("load", detectRuntimeAndPreload, { once: true });

// 命令面板入口：Ctrl/Cmd+K 聚焦侧栏搜索（任意页面可用，含 op 页），Esc 退出并交还焦点。
// 不拦截浏览器原生快捷键之外的组合（Shift/Alt 修饰一律放行），避免抢用户输入。
window.addEventListener("keydown", (e) => {
  const box = document.getElementById("opSearchInput");
  if (!box) return;
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === "k" || e.key === "K")) {
    e.preventDefault();
    if (document.activeElement !== box) _searchReturnFocus = document.activeElement;
    box.focus();
    box.select();
    if (typeof box.scrollIntoView === "function") box.scrollIntoView({ block: "nearest" });
    return;
  }
  if (e.key === "Escape" && document.activeElement === box) box.blur();
});
