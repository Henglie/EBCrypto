import { icon as iconSvg } from "./icons.js";
import { enterSurface, setDisclosure, animateFeedback } from "./expressiveMotion.js";
import { attachTextContextMenu } from "./textContextMenu.js";
import { getOp } from "../core/registry.js";
import { mountUnifiedRsaWorkbench } from "./rsaCtfPage.js";

const STYLE_ID = "ebctf-crypto-audit-styles";
const AUDIT_HANDOFF_KEY = "ebctf.auditHandoff.v1";

export const AUDIT_TEXT = Object.freeze({
  title: ["智能密码弱点工作台", "Smart Crypto Weakness Workbench"],
  subtitle: [
    "粘贴任意题面、脚本参数或证书即可自动识别参数、预检攻击可行性并组织多步攻击与模式推演。所有计算均在本地完成。",
    "Paste challenge snippets, scripts, or PEM/certificates to auto-extract parameters, preview attack readiness, and run local diagnostics.",
  ],
  tabRsa: ["RSA 智能诊断与 CTF 攻破", "RSA Smart Audit & CTF"],
  tabEcc: ["ECC / SM2 签名与加密攻击", "ECC / SM2 Attacks"],
  tabBlock: ["分组密文模式反证与弱点", "Block Mode Audit"],
  pasteHeading: ["自由粘贴与自动抽参", "Smart Paste & Variable Extraction"],
  pastePlaceholder: [
    "粘贴 Python 脚本 / key = value / JSON / PEM 公私钥或证书 / 多组 (n, e, c)、(r, s, z) 或分组密文 hex/base64…",
    "Paste challenge snippets, key = value, JSON, PEM/DER keys or certs, multi-group (n, e, c), (r, s, z), or ciphertext samples…",
  ],
  parseBtn: ["解析到表单", "Parse to Form"],
  cleanBtn: ["清理空格和换行", "Clean Spaces & Line Breaks"],
  clearBtn: ["清空全部", "Clear All"],
  uploadBtn: ["导入证书/密钥文件", "Import Cert / File"],
  syncBadge: ["双向同步已开启", "2-Way Sync Active"],
  presetsLabel: ["内置一键示例", "Built-in Examples"],
  readinessLabel: ["实时攻击点预检", "Live Attack Readiness"],
  readinessHigh: ["高命中启发式", "High Confidence"],
  readinessReady: ["可立即执行", "Ready to Run"],
  readinessMissing: ["缺参数提示", "Missing Params"],
  runBtn: ["开始智能诊断", "Run Diagnostics"],
  runAttackBtn: ["直接执行", "Run"],
  runSingleBtn: ["单独复跑", "Run This"],
  cancelBtn: ["取消分析", "Cancel"],
  runningStatus: ["分析进行中… 已耗时 {0} ms", "Analyzing… {0} ms elapsed"],
  cancelledStatus: ["已取消当前分析。", "Analysis cancelled."],
  coreDegradedNotice: [
    "核心诊断模块尚未接入当前预览环境：已启用本地参数解析与实时攻击点预检；完整数学求解将在后端引擎就位后可用，下方可直接跳转现存算子。",
    "Core audit engine modules are not yet wired in this preview: local parameter extraction and live readiness preview are active, and existing operators can be opened directly below.",
  ],
  addGroupRsa: ["+ 添加 RSA 参数组", "+ Add RSA Group"],
  addGroupEcc: ["+ 添加签名样本", "+ Add Signature Pair"],
  addSampleBlock: ["+ 添加密文样本", "+ Add Ciphertext Sample"],
  removeGroup: ["移除", "Remove"],
  groupPrefix: ["组", "Group"],
  samplePrefix: ["样本", "Sample"],
  copyBtn: ["复制", "Copy"],
  copiedBtn: ["已复制", "Copied"],
  sendMagic: ["送入一把梭", "Send to Magic"],
  sendOp: ["送入算子…", "Send to Operator…"],
  colAttack: ["攻击项", "Attack"],
  colGroup: ["组别", "Group"],
  colConclusion: ["结论", "Conclusion"],
  colBasis: ["数学依据", "Mathematical Basis"],
  colAction: ["可触发操作", "Actions"],
  recoveredHeading: ["提取与恢复结果", "Recovered Fields & Conclusions"],
  recommendedOpsHeading: ["推荐关联算子", "Recommended Operators"],
  evidenceEmpty: ["填写或选择示例后点击「开始智能诊断」（或直接点击上方预检芯片）生成可触发结果。", "Enter parameters or pick an example, then run diagnostics (or click any ready chip above) to get actionable results."],
  statusSkipped: ["已恢复跳过", "Skipped"],
  statusCancelled: ["已取消", "Cancelled"],
  statusHit: ["正命中", "Hit"],
  openWorkbench: ["在 RSA CTF 工作台打开", "Open in RSA CTF Workbench"],
  relationLabel: ["样本关系", "Sample Relation"],
  blockSizeLabel: ["分组大小", "Block Size"],
  curveLabel: ["椭圆曲线", "Curve"],
  pubKeyLabel: ["公钥 / PEM (可选)", "Public Key / PEM (optional)"],
  privKeyLabel: ["已知私钥 d (可选)", "Known Private Key d (optional)"],
  linearALabel: ["线性系数 a (k2 = a·k1 + b)", "Linear Factor a (k2 = a·k1 + b)"],
  linearBLabel: ["线性偏移 b", "Linear Offset b"],
  weakKRangeLabel: ["弱随机数 k 范围 [起, 止]", "Weak Nonce k Range [start, end]"],
  sm2CipherLabel: ["SM2 密文 / C1 (Hex)", "SM2 Ciphertext / C1 (Hex)"],
  dropDone: ["已导入文件：{0}", "Imported file: {0}"],
  statusHigh: ["高命中", "High Hit"],
  statusReady: ["可运行", "Ready"],
  statusMissing: ["缺参数", "Missing"],
  statusRecovered: ["已恢复", "Recovered"],
  statusWarn: ["启发命中", "Heuristic"],
  statusEliminated: ["已排除", "Eliminated"],
  statusSurviving: ["待定候选", "Candidate"],
  statusNotFound: ["未命中", "Not Found"],
  statusNa: ["不适用", "N/A"],
  relSingle: ["单组密文", "Single Sample"],
  relMultiIndep: ["多组独立", "Multiple Independent"],
  relMultiSame: ["多组同模式", "Multiple Same Mode"],
  relOneToOne: ["一一配对 (已知明文)", "1-to-1 Plaintext/Ciphertext"],
  relPerturb: ["扰动对照实验", "Perturbation Experiment"],
  openOpDirect: ["带参数打开", "Open Op"],
});

export const AUDIT_PRESETS = Object.freeze({
  rsa: [
    {
      id: "rsa-common-mod",
      labelZh: "RSA 共模攻击",
      labelEn: "RSA Common Modulus",
      hintZh: "同模数 n + 互质指数 e1=17, e2=65537",
      hintEn: "Shared n + coprime exponents e1=17, e2=65537",
      raw: [
        "n = 1000000000000000000000000000000000000112000000000000000000000000000000000002607",
        "e1 = 17",
        "c1 = 251033905062295240452509139456376480136371880295841010870868283198576153215524",
        "e2 = 65537",
        "c2 = 187264593584083515794338723632637525825387527961042014670967708528125454241969",
      ].join("\n"),
      groups: [
        {
          n: "1000000000000000000000000000000000000112000000000000000000000000000000000002607",
          e: "17",
          c: "251033905062295240452509139456376480136371880295841010870868283198576153215524",
        },
        {
          n: "1000000000000000000000000000000000000112000000000000000000000000000000000002607",
          e: "65537",
          c: "187264593584083515794338723632637525825387527961042014670967708528125454241969",
        },
      ],
    },
    {
      id: "rsa-wiener",
      labelZh: "RSA Wiener 小 d",
      labelEn: "RSA Wiener Small d",
      hintZh: "超大 e（接近 n）暗示小私钥 d < n^(1/4)/3，可解出完整明文",
      hintEn: "Huge e near n indicates small private exponent d; recovers plaintext",
      raw: [
        "n = 1500000000000000000000000000000000000524500000000000000000000000000000000013803",
        "e = 327534464887386305093576123838478260694683070048642072606356027607996737590513",
        "c = 1088207399463306069126678031951706541949661816007879701244692566013829658623444",
      ].join("\n"),
      groups: [
        {
          n: "1500000000000000000000000000000000000524500000000000000000000000000000000013803",
          e: "327534464887386305093576123838478260694683070048642072606356027607996737590513",
          c: "1088207399463306069126678031951706541949661816007879701244692566013829658623444",
        },
      ],
    },
    {
      id: "rsa-franklin-reiter",
      labelZh: "Franklin-Reiter 相关消息",
      labelEn: "Franklin-Reiter Related",
      hintZh: "e = 3 同模且 m2 = m1 + delta",
      hintEn: "e = 3, same n, m2 = m1 + delta",
      raw: [
        "n = 1400000000000000000000000000000000000359600000000000000000000000000000000002739",
        "e = 3",
        "c1 = 22817419639855341545122935420970425729690661643204239889039891374548527052101",
        "c2 = 357059389096209621465748078509277185494520263857727847907267339978346166932954",
        "hint = delta:12345",
      ].join("\n"),
      groups: [
        {
          n: "1400000000000000000000000000000000000359600000000000000000000000000000000002739",
          e: "3",
          c: "22817419639855341545122935420970425729690661643204239889039891374548527052101",
          hint: "delta=12345",
        },
        {
          n: "1400000000000000000000000000000000000359600000000000000000000000000000000002739",
          e: "3",
          c: "357059389096209621465748078509277185494520263857727847907267339978346166932954",
        },
      ],
    },
    {
      id: "rsa-dp-leak",
      labelZh: "RSA dp 泄漏分解",
      labelEn: "RSA dp Leakage",
      hintZh: "已知 dp = d mod (p-1) 与 e = 65537 直接分解 n 并解密",
      hintEn: "Known dp = d mod (p-1) with e = 65537 factors n and decrypts",
      raw: [
        "n = 1870000000000000000000000000000000000315000000000000000000000000000000000011223",
        "e = 65537",
        "c = 346744953497946748361113849170620366918247947166606941907028016956608728412744",
        "dp = 1504908677540931077101484657521705296321",
      ].join("\n"),
      groups: [
        {
          n: "1870000000000000000000000000000000000315000000000000000000000000000000000011223",
          e: "65537",
          c: "346744953497946748361113849170620366918247947166606941907028016956608728412744",
          dp: "1504908677540931077101484657521705296321",
        },
      ],
    },
  ],
  ecc: [
    {
      id: "ecc-reuse-k",
      labelZh: "ECDSA 重用随机数 k",
      labelEn: "ECDSA Reused Nonce k",
      hintZh: "r1 == r2 直接消去 k 恢复私钥 d",
      hintEn: "r1 == r2 recovers private scalar d",
      raw: [
        "curve = secp256k1",
        "pubkey = 04e4e1ce6edf7cfac3f6cdc7a87bf6f68c3a3de1e37695d7b348ba119139de53fe88293b978edbdad52834b4a8034877a0a7caac091fc2d8e93acde0671f81ca19",
        "r1 = 200c9e9b2efecdb877fee50884729f6a5bc0edaf7541f14981dbe2515ad54db3",
        "s1 = 308e3562e2d0d98ad6d7efd386628cc3c9c4fc7f3587083c6fd2189682b993b8",
        "z1 = aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1",
        "r2 = 200c9e9b2efecdb877fee50884729f6a5bc0edaf7541f14981dbe2515ad54db3",
        "s2 = 8afd0432084fc5c4fc2553cb3ad0255fb812bc9827abf945eec8053e3423a49b",
        "z2 = bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2",
      ].join("\n"),
      curve: "secp256k1",
      pubkey: "04e4e1ce6edf7cfac3f6cdc7a87bf6f68c3a3de1e37695d7b348ba119139de53fe88293b978edbdad52834b4a8034877a0a7caac091fc2d8e93acde0671f81ca19",
      pairs: [
        {
          r: "200c9e9b2efecdb877fee50884729f6a5bc0edaf7541f14981dbe2515ad54db3",
          s: "308e3562e2d0d98ad6d7efd386628cc3c9c4fc7f3587083c6fd2189682b993b8",
          z: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1",
        },
        {
          r: "200c9e9b2efecdb877fee50884729f6a5bc0edaf7541f14981dbe2515ad54db3",
          s: "8afd0432084fc5c4fc2553cb3ad0255fb812bc9827abf945eec8053e3423a49b",
          z: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2",
        },
      ],
    },
    {
      id: "sm2-linear-k",
      labelZh: "SM2 线性关系 k2 = a·k1 + b",
      labelEn: "SM2 Linear Nonce k2 = a*k1 + b",
      hintZh: "两组签名 + 已知仿射关系 a=3, b=7 求解私钥",
      hintEn: "Two SM2 signatures with affine nonce k2 = 3*k1 + 7",
      raw: [
        "curve = sm2p256v1",
        "pubkey = 0409f9df311e5421a150dd7d161e4bc5c672179fad1833fc076bb08ff356f35020ccea490ce26775a52dc6ea718cc1aa600aed05fbf35e084a6632f6072da9ad13",
        "r1 = 74ca07ecd00cc12f9fe20c7551e5c0dd98dddb289ebf97e17e29efe102a4804a",
        "s1 = 5f9deba6a34678767da67d390622deb9d71007bccb484d7c86d300911f100e3c",
        "z1 = b524f552cd82b8b028476e005c377fb19a87e6fc682d48bb5d42e3d9b9effe76",
        "r2 = 6d7efcf7f668129971c0cda90f70d9312b828ce730ce1d58dfabccc34997c0b3",
        "s2 = d74aa4b0475e30f3134e3c6115ca1973520b26524096b8d0602f778396c14cba",
        "z2 = c6350663de93c9c139587f116d4880c2ab98f70d793e59cc6e53f4eac0f00f87",
        "a = 3",
        "b = 7",
      ].join("\n"),
      curve: "sm2p256v1",
      pubkey: "0409f9df311e5421a150dd7d161e4bc5c672179fad1833fc076bb08ff356f35020ccea490ce26775a52dc6ea718cc1aa600aed05fbf35e084a6632f6072da9ad13",
      a: "3",
      b: "7",
      pairs: [
        {
          r: "74ca07ecd00cc12f9fe20c7551e5c0dd98dddb289ebf97e17e29efe102a4804a",
          s: "5f9deba6a34678767da67d390622deb9d71007bccb484d7c86d300911f100e3c",
          z: "b524f552cd82b8b028476e005c377fb19a87e6fc682d48bb5d42e3d9b9effe76",
        },
        {
          r: "6d7efcf7f668129971c0cda90f70d9312b828ce730ce1d58dfabccc34997c0b3",
          s: "d74aa4b0475e30f3134e3c6115ca1973520b26524096b8d0602f778396c14cba",
          z: "c6350663de93c9c139587f116d4880c2ab98f70d793e59cc6e53f4eac0f00f87",
        },
      ],
    },
    {
      id: "sm2-weak-k-enc",
      labelZh: "SM2 加密弱随机数 k 区间搜索",
      labelEn: "SM2 Weak-k Ciphertext Search",
      hintZh: "给定公钥 + 真实 C1C3C2 密文，区间 [1, 100] 搜索 k=42 并验证 C3 解密",
      hintEn: "Public key + real C1C3C2 ciphertext, brute small k in [1, 100] & verify C3",
      raw: [
        "curve = sm2p256v1",
        "pubkey = 0409f9df311e5421a150dd7d161e4bc5c672179fad1833fc076bb08ff356f35020ccea490ce26775a52dc6ea718cc1aa600aed05fbf35e084a6632f6072da9ad13",
        "ct = 04d0d299040f1250d852cd70822173c59f52ed6a3d227ff763c88b69c57731c07eabfc349e2f1d2118648ab14004516e12f6db21dd26bbf9425769c965f01be7a336a586e7915891408c5a893b0a8a033151c6599e5aa054a34f5e21e82007afcad51040d4f2c3be0c020fbd5b0feb4b56",
        "startK = 1",
        "endK = 100",
      ].join("\n"),
      curve: "sm2p256v1",
      pubkey: "0409f9df311e5421a150dd7d161e4bc5c672179fad1833fc076bb08ff356f35020ccea490ce26775a52dc6ea718cc1aa600aed05fbf35e084a6632f6072da9ad13",
      ct: "04d0d299040f1250d852cd70822173c59f52ed6a3d227ff763c88b69c57731c07eabfc349e2f1d2118648ab14004516e12f6db21dd26bbf9425769c965f01be7a336a586e7915891408c5a893b0a8a033151c6599e5aa054a34f5e21e82007afcad51040d4f2c3be0c020fbd5b0feb4b56",
      startK: "1",
      endK: "100",
      pairs: [{}],
    },
  ],
  block: [
    {
      id: "block-ecb-dup",
      labelZh: "ECB 重复密文块实锤",
      labelEn: "ECB Duplicate Blocks",
      hintZh: "16B 对齐密文中第 0 块与第 2 块完全相同",
      hintEn: "Block 0 == Block 2 inside 16-byte aligned ciphertext",
      relationMode: "single",
      blockSize: 16,
      raw: "ct1 = bf883ad38975eeacfd52b0eacd5e04465301d1251af08a9ea49cf85982d8df6ebf883ad38975eeacfd52b0eacd5e04469112f5ab06393ddadab691d5ac3e6042",
      samples: [
        { ct: "bf883ad38975eeacfd52b0eacd5e04465301d1251af08a9ea49cf85982d8df6ebf883ad38975eeacfd52b0eacd5e04469112f5ab06393ddadab691d5ac3e6042", pt: "" },
      ],
    },
    {
      id: "block-cbc-perturb",
      labelZh: "CBC 单块明文扰动传播",
      labelEn: "CBC Perturbation Propagation",
      hintZh: "第 1 块修改引起第 1 块及后续全块雪崩（排除 ECB/CTR/OFB）",
      hintEn: "Block 1 diff cascades through tail blocks",
      relationMode: "perturbation_experiment",
      blockSize: 16,
      raw: [
        "ct1 = e1bd476b961c386510fc1a78f7e0da794101b3d4095cd6a45512b907b0aac85c0a5486a3cd3a63c6795ea85a47dca5a3",
        "pt1 = BLOCK0_IDENTICALBLOCK1_ORIGINAL!BLOCK2_TAIL_END!",
        "ct2 = e1bd476b961c386510fc1a78f7e0da7983397bfeeae172f24f8cf7a3f57cd6891e8fb8c4a59c7d0b1726572bddef382a",
        "pt2 = BLOCK0_IDENTICALBLOCK1_MODIFIED!BLOCK2_TAIL_END!",
      ].join("\n"),
      samples: [
        { ct: "e1bd476b961c386510fc1a78f7e0da794101b3d4095cd6a45512b907b0aac85c0a5486a3cd3a63c6795ea85a47dca5a3", pt: "BLOCK0_IDENTICALBLOCK1_ORIGINAL!BLOCK2_TAIL_END!" },
        { ct: "e1bd476b961c386510fc1a78f7e0da7983397bfeeae172f24f8cf7a3f57cd6891e8fb8c4a59c7d0b1726572bddef382a", pt: "BLOCK0_IDENTICALBLOCK1_MODIFIED!BLOCK2_TAIL_END!" },
      ],
    },
    {
      id: "block-ctr-reuse",
      labelZh: "CTR / OFB 密钥流复用",
      labelEn: "CTR / OFB Keystream Reuse",
      hintZh: "同Nonce两组密文 + 已知一条明文可直接异或恢另一明文",
      hintEn: "Two ciphertexts with known pt1 recover flag directly",
      relationMode: "one_to_one_pairing",
      blockSize: 16,
      raw: [
        "ct1 = c4475ccd08077191c5d3952db52f13190b06fb359946e0e3fddbfcf20e2b7412",
        "pt1 = {\"user\":\"guest\",\"role\":\"viewer\"}",
        "ct2 = d90948d9161627d9b8da8f26a53e6e474c01e73ca316bfa2e4c4fcf70e3d7712",
      ].join("\n"),
      samples: [
        { ct: "c4475ccd08077191c5d3952db52f13190b06fb359946e0e3fddbfcf20e2b7412", pt: "{\"user\":\"guest\",\"role\":\"viewer\"}" },
        { ct: "d90948d9161627d9b8da8f26a53e6e474c01e73ca316bfa2e4c4fcf70e3d7712", pt: "" },
      ],
    },
  ],
});

function isZhLocale() {
  try {
    if (typeof window !== "undefined" && typeof window.__ebctfIsCnBase === "function") {
      return !!window.__ebctfIsCnBase();
    }
    const lang = typeof document !== "undefined" ? (document.documentElement.getAttribute("lang") || "") : "";
    if (lang) return /^(zh|bo|ug|za|mn)/i.test(lang);
  } catch { /* ignore */ }
  return true;
}

function tr(key, ...args) {
  const fullKey = `ui.audit.${key}`;
  try {
    if (typeof window !== "undefined" && typeof window.__ebctfT === "function") {
      const val = window.__ebctfT(fullKey, ...args);
      if (val && val !== fullKey) return val;
    }
  } catch { /* fallback below */ }
  const pair = AUDIT_TEXT[key];
  const tpl = pair ? (isZhLocale() ? pair[0] : pair[1]) : fullKey;
  return String(tpl).replace(/\{(\d+)\}/g, (m, i) => (args[Number(i)] == null ? m : String(args[Number(i)])));
}

function msym(name, cls = "") {
  const s = document.createElement("span");
  s.className = "msym" + (cls ? " " + cls : "");
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = iconSvg(name);
  return s;
}

/** Clean spaces/line breaks while keeping PEM headers structured if present. */
export function cleanSmartInput(raw) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return "";
  if (/-----BEGIN [A-Z0-9 ]+-----/.test(s)) {
    return s.replace(/\r\n?/g, "\n").split("\n").map((line) => line.trim()).filter(Boolean).join("\n");
  }
  return s.replace(/\r\n?/g, "\n").split("\n").map((line) => line.replace(/[ \t]+/g, " ").trim()).filter(Boolean).join("\n");
}

/** Clean spaces/line breaks inside an individual scalar/hex parameter field. */
export function cleanSingleParamValue(raw) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return "";
  if (/-----BEGIN [A-Z0-9 ]+-----/.test(s)) {
    return s.replace(/\r\n?/g, "\n").split("\n").map((line) => line.trim()).filter(Boolean).join("\n");
  }
  return s.replace(/\s+/g, "");
}

/** Compute compact byte/bit metrics for UI badges without throwing on malformed input. */
export function measureFieldMetrics(raw, kind = "auto") {
  const s = String(raw == null ? "" : raw).trim();
  if (!s) return { bytes: 0, bits: 0, text: "" };
  const compact = s.replace(/[\s_:,]+/g, "");
  let bytes = 0;
  let bits = 0;
  if (/^-?\d+$/.test(compact) && kind !== "hex") {
    try {
      const v = BigInt(compact);
      const abs = v < 0n ? -v : v;
      bits = abs === 0n ? 1 : abs.toString(2).length;
      bytes = Math.ceil(bits / 8);
    } catch {
      bytes = new TextEncoder().encode(s).length;
      bits = bytes * 8;
    }
  } else if (/^(?:0x)?[0-9a-fA-F]+$/.test(compact) && (compact.startsWith("0x") || compact.startsWith("0X") || compact.length >= 8 || kind === "hex")) {
    const cleanHex = compact.replace(/^0x/i, "");
    bits = cleanHex.length * 4;
    bytes = Math.ceil(cleanHex.length / 2);
  } else {
    bytes = new TextEncoder().encode(s).length;
    bits = bytes * 8;
  }
  const unit = isZhLocale() ? "字节" : "B";
  return { bytes, bits, text: `${bytes} ${unit} · ${bits} bit` };
}

function normalizeParsedScalar(raw) {
  let v = String(raw == null ? "" : raw).trim().replace(/^["'`]|["'`,;]+$/g, "");
  if (!v) return "";
  const powM = /^(\d+)\s*\*\*\s*(\d+)$/.exec(v);
  if (powM) {
    const exp = Number(powM[2]);
    if (exp >= 0 && exp <= 4096) {
      try { return (BigInt(powM[1]) ** BigInt(exp)).toString(); } catch { /* keep literal */ }
    }
  }
  return v;
}

/** Lightweight fallback variable extractor used when the core parser module is not loaded. */
export function parseCryptoParamsFallback(text) {
  const src = String(text == null ? "" : text);
  const vars = {};
  const indexed = { rsa: {}, ecc: {}, block: {} };
  const pemBlocks = src.match(/-----BEGIN [A-Z0-9 ]+-----[\s\S]*?-----END [A-Z0-9 ]+-----/g) || [];
  if (pemBlocks.length) {
    vars.pem = pemBlocks[0].trim();
    if (/PRIVATE KEY/i.test(pemBlocks[0])) vars.privkey = pemBlocks[0].trim();
    else vars.pubkey = pemBlocks[0].trim();
  }
  // JSON payload support
  const trimmed = src.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const obj = JSON.parse(trimmed);
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        for (const [k, v] of Object.entries(obj)) {
          if (v != null && (typeof v === "string" || typeof v === "number")) {
            vars[k] = String(v);
          }
        }
      }
    } catch { /* fallback to regex scan */ }
  }
  // Strip markdown code fences and merge multiline wrapped hex/decimal continuations (e.g. "ct =\n04d0...\n56")
  const normLines = [];
  for (const rawLine of src.replace(/^\s*```[^\r\n]*$/gm, "").replace(/\\\r?\n/g, " ").split(/\r?\n/)) {
    const st = rawLine.trim();
    if (!st) continue;
    if (!normLines.length) { normLines.push(st); continue; }
    const prev = normLines[normLines.length - 1];
    const isNewAssign = /^[a-zA-Z_][a-zA-Z0-9_]{0,24}\s*(?:=(?!=)|:)/.test(st);
    if (!isNewAssign && /(?:[=:,+\-*/%]|<<|>>)\s*$/.test(prev)) {
      normLines[normLines.length - 1] = `${prev} ${st}`;
      continue;
    }
    const prevAssign = /^([a-zA-Z_][a-zA-Z0-9_]{0,24})\s*(?:=|:(?!=))\s*([\s\S]*)$/.exec(prev);
    if (prevAssign && !isNewAssign && /^[0-9a-fA-F_]+$/.test(st)) {
      const rhs = prevAssign[2].trim();
      if (/^(?:0[xX])?[0-9a-fA-F_]+$/.test(rhs)) {
        normLines[normLines.length - 1] = `${prev}${st}`;
        continue;
      }
    }
    normLines.push(st);
  }
  const mergedSrc = normLines.join("\n");

  // Assignment / Python / key=value / key: value lines (supports Python b'...' / bytes.fromhex('...') / quotes)
  const assignRe = /(?:^|[\s,;{])([a-zA-Z_][a-zA-Z0-9_]{0,24})\s*[:=]\s*((?:bytes|bytearray)\.fromhex\(\s*['"][^'"]+['"]\s*\)|b"(?:[^"\\]|\\.)*"|b'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\d+\s*\*\*\s*\d+|(?:0x)?[0-9a-fA-F]+|[^\s,;\n}]+)/gm;
  let m;
  while ((m = assignRe.exec(mergedSrc)) !== null) {
    const key = m[1];
    let rawToken = m[2].trim();
    const fh = /^(?:bytes|bytearray)\.fromhex\(\s*['"]([^'"]+)['"]\s*\)$/i.exec(rawToken);
    if (fh) rawToken = fh[1].replace(/\s+/g, "");
    else if (/^[bB](["'])[\s\S]*\1$/.test(rawToken)) rawToken = rawToken.slice(2, -1);
    const val = normalizeParsedScalar(rawToken);
    if (!val) continue;
    vars[key] = val;
    const im = /^(n|e|c|p|q|d|dp|dq|phi|r|s|z|k|ct|pt)(\d+)$/i.exec(key);
    if (im) {
      const base = im[1].toLowerCase();
      const idx = Math.max(0, Number(im[2]) - 1);
      if (["n", "e", "c", "p", "q", "d", "dp", "dq", "phi"].includes(base)) {
        indexed.rsa[idx] = indexed.rsa[idx] || {};
        indexed.rsa[idx][base] = val;
      }
      if (["r", "s", "z", "k", "e"].includes(base)) {
        indexed.ecc[idx] = indexed.ecc[idx] || {};
        indexed.ecc[idx][base === "e" ? "z" : base] = val;
      }
      if (["ct", "pt"].includes(base)) {
        indexed.block[idx] = indexed.block[idx] || {};
        indexed.block[idx][base] = val;
      }
    }
  }
  // Support compact RSA groups / multi-hex lines if explicit assignments absent
  const rsaGroups = [];
  const rsaKeys = Object.keys(indexed.rsa).map(Number).sort((a, b) => a - b);
  if (rsaKeys.length) {
    for (const idx of rsaKeys) {
      rsaGroups.push({
        n: indexed.rsa[idx].n ?? vars.n ?? "",
        e: indexed.rsa[idx].e ?? vars.e ?? "",
        c: indexed.rsa[idx].c ?? vars.c ?? "",
        p: indexed.rsa[idx].p ?? vars.p ?? "",
        q: indexed.rsa[idx].q ?? vars.q ?? "",
        d: indexed.rsa[idx].d ?? vars.d ?? "",
        dp: indexed.rsa[idx].dp ?? vars.dp ?? "",
        dq: indexed.rsa[idx].dq ?? vars.dq ?? "",
        phi: indexed.rsa[idx].phi ?? vars.phi ?? "",
        hint: vars.hint ?? "",
      });
    }
  } else if (vars.n || vars.e || vars.c || vars.p || vars.q || vars.d || vars.dp || vars.dq) {
    rsaGroups.push({
      n: vars.n ?? "",
      e: vars.e ?? "",
      c: vars.c ?? "",
      p: vars.p ?? "",
      q: vars.q ?? "",
      d: vars.d ?? "",
      dp: vars.dp ?? "",
      dq: vars.dq ?? "",
      phi: vars.phi ?? "",
      hint: vars.hint ?? (vars.delta ? `delta=${vars.delta}` : ""),
    });
  }

  const eccPairs = [];
  const eccKeys = Object.keys(indexed.ecc).map(Number).sort((a, b) => a - b);
  if (eccKeys.length) {
    for (const idx of eccKeys) {
      eccPairs.push({
        r: indexed.ecc[idx].r ?? "",
        s: indexed.ecc[idx].s ?? "",
        z: indexed.ecc[idx].z ?? "",
        k: indexed.ecc[idx].k ?? "",
      });
    }
  } else if (vars.r || vars.s || vars.z || vars.k) {
    eccPairs.push({
      r: vars.r ?? "",
      s: vars.s ?? "",
      z: vars.z ?? "",
      k: vars.k ?? "",
    });
  }

  const blockSamples = [];
  const blkKeys = Object.keys(indexed.block).map(Number).sort((a, b) => a - b);
  if (blkKeys.length) {
    for (const idx of blkKeys) {
      blockSamples.push({
        ct: indexed.block[idx].ct ?? "",
        pt: indexed.block[idx].pt ?? "",
      });
    }
  } else if (vars.ct || vars.ciphertext || vars.pt) {
    blockSamples.push({
      ct: vars.ct ?? vars.ciphertext ?? "",
      pt: vars.pt ?? "",
    });
  } else {
    const hexLines = src.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^(?:0x)?[0-9a-fA-F]{16,}$/.test(l));
    for (const line of hexLines) blockSamples.push({ ct: line, pt: "" });
  }

  return { vars, rsaGroups, eccPairs, blockSamples };
}

function tryBigInt(s) {
  const v = cleanSingleParamValue(s);
  if (!v) return null;
  try {
    if (/^(?:-?\d+|0x[0-9a-fA-F]+)$/.test(v)) return BigInt(v);
    if (/^[0-9a-fA-F]+$/.test(v) && /[a-fA-F]/.test(v)) return BigInt("0x" + v);
  } catch { /* ignore */ }
  return null;
}

/** Fallback real-time readiness evaluation for RSA tab. */
export function recommendRsaFallback(groups) {
  const list = Array.isArray(groups) && groups.length ? groups : [{}];
  const validGroups = list.filter((g) => g && (g.n || g.p || g.q || g.e || g.c || g.d || g.dp));
  const out = [];
  const zh = isZhLocale();
  const ns = validGroups.map((g) => tryBigInt(g.n)).filter(Boolean);
  const g0 = validGroups[0] || {};
  const n0 = tryBigInt(g0.n);
  const e0 = tryBigInt(g0.e);
  const c0 = tryBigInt(g0.c);
  const p0 = tryBigInt(g0.p);
  const q0 = tryBigInt(g0.q);
  const d0 = tryBigInt(g0.d);
  const dp0 = tryBigInt(g0.dp);
  const dq0 = tryBigInt(g0.dq);

  if (validGroups.length >= 2 && ns.length >= 2 && new Set(ns.map(String)).size === 1) {
    const es = validGroups.map((g) => tryBigInt(g.e)).filter(Boolean);
    const hasCommonMod = es.length >= 2 && new Set(es.map(String)).size >= 2;
    const sameSmallE = es.length >= 2 && es.every((x) => x > 1n && x <= 17n && x === es[0]);
    if (hasCommonMod) {
      out.push({ id: "commonMod", label: zh ? "共模攻击" : "Common Modulus", state: "high_hit", reason: zh ? "多组共用同模数 n 且指数不同" : "Shared modulus n with distinct exponents", opId: "rsaCommonModulus" });
    }
    if (sameSmallE && g0.hint) {
      out.push({ id: "franklinReiter", label: "Franklin-Reiter", state: "high_hit", reason: zh ? "同模小 e + 相关消息提示 hint" : "Small e with related message hint", opId: "rsaWeaknessAudit" });
    }
  }
  if (validGroups.length >= 2 && new Set(ns.map(String)).size >= 2) {
    const es = validGroups.map((g) => tryBigInt(g.e)).filter(Boolean);
    if (es.length >= 2 && es.every((x) => x === es[0] && x <= BigInt(validGroups.length))) {
      out.push({ id: "hastad", label: zh ? "Håstad 广播攻击" : "Håstad Broadcast", state: "high_hit", reason: zh ? "同小 e 且密文组数 >= e" : "Shared small e with enough moduli", opId: "rsaHastad" });
    }
    out.push({ id: "batchGcd", label: zh ? "Batch GCD 共素因子" : "Batch GCD Shared Prime", state: "ready", reason: zh ? "存在多个模数 n，可检测公因子" : "Multiple moduli n available for GCD check", opId: "rsaBatchGcd" });
  }
  if (n0 && e0 && e0.toString(2).length > Math.floor(n0.toString(2).length * 0.7)) {
    out.push({ id: "wiener", label: zh ? "Wiener 小私钥攻击" : "Wiener Small-d", state: "high_hit", reason: zh ? "公钥指数 e 接近 n 比特长度" : "Public exponent e approaches bit-length of n", opId: "rsaWiener" });
  }
  if (e0 && e0 > 1n && e0 <= 17n && c0) {
    out.push({ id: "smallE", label: zh ? "小指数开方攻击" : "Small-e Root", state: "high_hit", reason: zh ? `e = ${e0} 较小，适合开方/k·n 尝试` : `Small e = ${e0}`, opId: "rsaSmallE" });
  }
  if ((n0 && (dp0 || dq0)) || (p0 && q0 && e0)) {
    out.push({ id: "keyRecover", label: zh ? "私钥/dp/dq 已知还原" : "Known p/q/dp/dq Recovery", state: "high_hit", reason: zh ? "已提供部分私钥参数可直接算 d/解明文" : "Partial/full private parameters present", opId: dp0 || dq0 ? "rsaDpDqLeak" : "rsaParams" });
  } else if (n0 && d0 && c0) {
    out.push({ id: "directDecrypt", label: zh ? "已知 d 直接解密" : "Direct Decryption", state: "ready", reason: zh ? "已具备 (n, d, c)" : "Has (n, d, c)", opId: "rsa" });
  }
  if (n0) {
    out.push({ id: "factorize", label: zh ? "Fermat / p-1 / Rho 分解" : "Fermat / p-1 / Rho", state: "ready", reason: zh ? "已提供模数 n，可跑预算内分解" : "Modulus n provided for bounded factoring", opId: "rsaFermat" });
  }
  if (!out.length) {
    out.push({ id: "rsaMissing", label: zh ? "需填充 n 或多组参数" : "Provide n or groups", state: "missing_param", reason: zh ? "至少填写模数 n（及可选 e, c / p, q / dp）" : "Fill at least modulus n (and optional e, c / p, q / dp)" });
  }
  return out;
}

/** Fallback real-time readiness evaluation for ECC / SM2 tab. */
export function recommendEccFallback(eccState) {
  const pairs = Array.isArray(eccState?.pairs) ? eccState.pairs.filter((x) => x && (x.r || x.s || x.z || x.k)) : [];
  const out = [];
  const zh = isZhLocale();
  const hasCt = !!cleanSingleParamValue(eccState?.ct);
  const hasPub = !!cleanSingleParamValue(eccState?.pubkey);
  const hasPriv = !!cleanSingleParamValue(eccState?.privkey);
  const p0 = pairs[0] || {};
  const p1 = pairs[1] || {};
  const hasLinear = !!(cleanSingleParamValue(eccState?.a) && cleanSingleParamValue(eccState?.b));

  if (pairs.length >= 2 && cleanSingleParamValue(p0.r) && cleanSingleParamValue(p1.r)) {
    const sameR = cleanSingleParamValue(p0.r).toLowerCase() === cleanSingleParamValue(p1.r).toLowerCase();
    if (sameR) {
      out.push({ id: "rrss", label: zh ? "重用随机数 k (rrss)" : "Reused Nonce k (rrss)", state: "high_hit", reason: zh ? "检测到 r1 == r2" : "Detected r1 == r2", opId: eccState?.curve === "sm2p256v1" ? "sm2NonceRecover" : "ecdsaReuseK" });
    }
    if (hasLinear) {
      out.push({ id: "linearK", label: zh ? "线性相关 k 恢复私钥" : "Linear Nonce k2=a·k1+b", state: "high_hit", reason: zh ? "具备双组签名及线性系数 (a, b)" : "Two signatures with linear factors (a, b)", opId: "sm2NonceRecover" });
    } else if (!sameR) {
      out.push({ id: "eess", label: zh ? "同 k 线性/协同签名检测" : "Linear / Cooperative Attack", state: "ready", reason: zh ? "若填系数 a, b 可做线性 k 求解" : "Add (a, b) for affine nonce relation", opId: "sm2NonceRecover" });
    }
  }
  if (p0.r && p0.s && (p0.k || hasPriv)) {
    out.push({ id: p0.k ? "rsk" : "rsd", label: p0.k ? (zh ? "已知 k 恢私钥 d" : "rsk -> Recover d") : (zh ? "已知 d 恢随机数 k" : "rsd -> Recover k"), state: "high_hit", reason: zh ? "单签名 + 已知秘密参数就绪" : "Signature + secret parameter ready", opId: "sm2LeakedK" });
  }
  if (hasCt && eccState?.curve === "sm2p256v1") {
    const sK = tryBigInt(eccState?.startK);
    const eK = tryBigInt(eccState?.endK);
    out.push({
      id: "sm2Struct",
      label: zh ? "SM2 密文结构合法性诊断" : "SM2 Ciphertext Structure Check",
      state: "ready",
      reason: zh ? "检查曲线点、C1C3C2/C1C2C3 顺序与 C3 摘要" : "Verify curve point, component order, and C3 digest",
      opId: "sm2Cipher",
    });
    if (hasPub && sK != null && eK != null && eK >= sK) {
      out.push({ id: "sm2WeakK", label: zh ? "SM2 弱随机数 k 区间搜索" : "SM2 Weak-k Range Search", state: "high_hit", reason: zh ? `区间 [${sK}, ${eK}] 与公钥均就绪` : `Range [${sK}, ${eK}] with public key ready`, opId: "sm2Cipher" });
    } else {
      out.push({ id: "sm2WeakK", label: zh ? "SM2 弱随机数搜索" : "SM2 Weak-k Search", state: "missing_param", reason: zh ? "需填写公钥与 [startK, endK] 范围" : "Requires public key & [startK, endK]" });
    }
  }
  if (!out.length) {
    out.push({ id: "eccMissing", label: zh ? "填写双组 (r,s,z) 或 SM2 密文" : "Provide signatures or SM2 ct", state: "missing_param", reason: zh ? "例如两组 (r, s, z) 用于重用/线性 k，或 pubkey + ct 用于弱 k" : "Provide two (r, s, z) tuples or pubkey + ciphertext" });
  }
  return out;
}

/** Fallback real-time readiness evaluation for Block Mode tab. */
export function recommendBlockFallback(blockState) {
  const samples = Array.isArray(blockState?.samples) ? blockState.samples.filter((s) => cleanSingleParamValue(s?.ct)) : [];
  const blockSize = Number(blockState?.blockSize) === 8 ? 8 : 16;
  const relation = blockState?.relationMode || "single";
  const zh = isZhLocale();
  const out = [];
  if (!samples.length) {
    return [{ id: "blkMissing", label: zh ? "请至少输入一组密文" : "Enter at least 1 ciphertext", state: "missing_param", reason: zh ? "支持 Hex / Base64 密文样本" : "Hex / Base64 ciphertext supported" }];
  }
  const hasPt = samples.some((s) => String(s.pt || "").trim().length > 0);
  const firstBytes = hexOrB64Length(samples[0].ct);
  if (firstBytes > 0 && firstBytes % blockSize !== 0) {
    out.push({ id: "unaligned", label: zh ? "非整块长度 -> 排除纯 ECB/CBC" : "Unaligned -> Eliminates ECB/CBC", state: "high_hit", reason: zh ? `首样本 ${firstBytes} B 不是 ${blockSize} B 倍数` : `${firstBytes}B not aligned to ${blockSize}B` });
  } else if (firstBytes >= blockSize * 2) {
    const clean0 = samples[0].ct.replace(/^0x/i, "").replace(/\s+/g, "").toLowerCase();
    const bHex = blockSize * 2;
    const seen = new Set();
    let dup = false;
    for (let i = 0; i + bHex <= clean0.length; i += bHex) {
      const blk = clean0.slice(i, i + bHex);
      if (seen.has(blk)) { dup = true; break; }
      seen.add(blk);
    }
    if (dup) {
      out.push({ id: "ecbDup", label: zh ? "重复密文块 -> 疑似 ECB" : "Duplicate Block -> Likely ECB", state: "high_hit", reason: zh ? "检测到完全重复的整块密文" : "Identical full blocks observed", opId: "sm4EcbCodebook" });
    }
  }
  if (relation === "perturbation_experiment" && samples.length >= 2) {
    out.push({ id: "perturb", label: zh ? "扰动传播边界判别" : "Perturbation Boundary Check", state: "high_hit", reason: zh ? "已选扰动实验且 >=2 组样本" : "Perturbation mode with >=2 samples", opId: "sm4CbcBitflip" });
  } else if ((relation === "one_to_one_pairing" || hasPt) && samples.length >= 2) {
    out.push({ id: "keystream", label: zh ? "CTR / OFB 密钥流复用核验" : "CTR / OFB Keystream Reuse", state: "high_hit", reason: zh ? "多组密文+已知明文配对" : "Ciphertext + known plaintext pairing", opId: "keystreamReuse" });
  } else if (samples.length < 2 && relation !== "single") {
    out.push({ id: "needMore", label: zh ? "多样本关系需至少 2 组" : "Multi-sample mode needs >=2", state: "missing_param", reason: zh ? "请添加第二组密文或切回单组" : "Add a 2nd sample or switch to Single" });
  }
  out.push({ id: "modeDeduct", label: zh ? "9 种分组模式排除推演" : "9-Mode Elimination", state: "ready", reason: zh ? `当前块长 ${blockSize} B · 样本数 ${samples.length}` : `Block=${blockSize}B, samples=${samples.length}`, opId: "blockModeAudit" });
  return out;
}

function hexOrB64Length(val) {
  const s = String(val || "").trim();
  if (!s) return 0;
  const c = s.replace(/^0x/i, "").replace(/\s+/g, "");
  if (/^[0-9a-fA-F]+$/.test(c) && c.length % 2 === 0) return c.length / 2;
  if (/^[A-Za-z0-9+/=_-]+$/.test(c) && c.length >= 4) {
    try { return Math.floor((c.replace(/=+$/, "").length * 3) / 4); } catch { /* ignore */ }
  }
  return new TextEncoder().encode(s).length;
}

async function tryImportCore(relPath) {
  try {
    return await import(/* @vite-ignore */ relPath);
  } catch {
    return null;
  }
}

async function loadCoreModules() {
  const [parser, rsa, ecc, block, cbcMac] = await Promise.all([
    tryImportCore("../core/cryptoParamParser.js"),
    tryImportCore("../core/rsaSmartAudit.js"),
    tryImportCore("../core/eccWeaknessAudit.js"),
    tryImportCore("../core/blockModeAudit.js"),
    tryImportCore("../core/cbcMacForge.js"),
  ]);
  return { parser, rsa, ecc, block, cbcMac };
}

function localizeStatusText(status) {
  const s = String(status || "").toLowerCase();
  if (s === "verified_recovered" || s === "recovered") return tr("statusRecovered");
  if (s === "hit") return tr("statusHit");
  if (s === "heuristic_warn" || s === "warn") return tr("statusWarn");
  if (s === "surviving") return tr("statusSurviving");
  if (s === "eliminated") return tr("statusEliminated");
  if (s === "not_found_in_budget" || s === "not_found") return tr("statusNotFound");
  if (s === "skipped_recovered") return tr("statusSkipped");
  if (s === "cancelled") return tr("statusCancelled");
  if (s === "ready") return tr("statusReady");
  if (s === "high_hit") return tr("statusHigh");
  if (s === "missing_param") return tr("statusMissing");
  if (s === "not_applicable") return tr("statusNa");
  return String(status || "-");
}

function normalizeReadinessList(res) {
  if (!res) return null;
  const arr = Array.isArray(res) ? res : (res.recommendations || res.items || res.attacks || res.candidates);
  if (!Array.isArray(arr)) return null;
  const zh = isZhLocale();
  return arr.map((it) => ({
    id: it.id || it.attackId || it.attack || it.name || "item",
    label: (zh ? (it.nameZh || it.label || it.title || it.name || it.nameEn) : (it.nameEn || it.label || it.title || it.name || it.nameZh)) || it.attack || it.id || "",
    state: ["high_hit", "ready", "missing_param"].includes(it.state || it.readiness || it.status)
      ? (it.state || it.readiness || it.status)
      : (it.ready ? "ready" : "missing_param"),
    reason: it.reason || it.rationale || it.detail || it.hint || "",
    opId: it.opId || it.recommendedOp || null,
    missingParams: Array.isArray(it.missingParams) ? it.missingParams : [],
  }));
}

const DEFAULT_OP_MAP = {
  param_advisory: "rsaWeaknessAudit",
  known_secret_decrypt: "rsaParams",
  batch_gcd: "rsaBatchGcd",
  dp_dq_leak: "rsaDpDqLeak",
  common_modulus: "rsaCommonModulus",
  hastad_broadcast: "rsaHastad",
  linear_pad_diff: "rsaWeaknessAudit",
  franklin_reiter: "rsaWeaknessAudit",
  small_e: "rsaSmallE",
  prime_power_gcd_phi: "rsaWeaknessAudit",
  wiener: "rsaWiener",
  partial_key_exposure: "rsaPartialKeyExposure",
  boneh_durfee: "rsaBonehDurfeeSolve",
  roca_fingerprint: "rsaRocaAudit",
  coppersmith_partial_p: "rsaCoppersmith",
  coppersmith_short_pad: "rsaCoppersmith",
  coppersmith_stereotyped: "rsaCoppersmith",
  fermat: "rsaFermat",
  pollard_pm1: "rsaPollardPm1",
  pollard_rho: "rsaPollard",
  rrss_d: "sm2NonceRecover",
  eess_d: "sm2NonceRecover",
  linear_k_d: "sm2NonceRecover",
  rsk_d: "sm2LeakedK",
  rsd_k: "sm2LeakedK",
  sm2_coop_attack: "sm2CoopSign",
  sm2_cipher_inspect: "sm2Cipher",
  sm2_weak_k_brute: "sm2Cipher",
  bsgs_weierstrass: "eccWeaknessAudit",
  edwards_elgamal_bsgs: "eccWeaknessAudit",
  ECB: "sm4EcbCodebook",
  CBC: "sm4CbcBitflip",
  CTR: "keystreamReuse",
  OFB: "keystreamReuse",
  CFB: "keystreamReuse",
  GCM: "gcmForbidden",
  CCM: "keystreamReuse",
  keystream_reuse: "keystreamReuse",
};

function normalizeAuditOutcome(raw, tab) {
  if (!raw || typeof raw !== "object") return { findings: [], recovered: [], recommendedOps: [], headline: "", warnings: [] };
  const zh = isZhLocale();
  const findingsSrc = raw.diagnostics || raw.findings || raw.evidence || raw.results || raw.modes || raw.table || (Array.isArray(raw) ? raw : []);
  const findings = (Array.isArray(findingsSrc) ? findingsSrc : []).map((row) => {
    const attackId = row.attackId || row.id || row.mode || "";
    const attackLabel = (zh
      ? (row.nameZh || row.label || row.attackName || row.attack || row.mode || row.name || row.title || attackId)
      : (row.nameEn || row.label || row.attackName || row.attack || row.mode || row.name || row.title || attackId)) || "-";
    const status = row.status || (row.recovered ? "verified_recovered" : "not_applicable");
    const opId = row.opId || DEFAULT_OP_MAP[attackId] || null;
    const rawBasis = row.basis || row.rationale || row.reason || row.mathBasis || row.detail
      || (Array.isArray(row.reasons) ? row.reasons.join("；") : "-");
    return {
      attackId,
      attack: attackLabel,
      group: Array.isArray(row.groupIndices)
        ? (row.groupIndices.length ? row.groupIndices.map((i) => `#${Number(i) + 1}`).join(", ") : "-")
        : (row.group ?? row.groupIndex ?? row.sample ?? (tab === "block" ? tr("samplePrefix") + " *" : "-")),
      status,
      conclusion: row.conclusion || row.summary || row.result || row.statusText || localizeStatusText(status),
      basis: rawBasis || "-",
      opId,
      runnableId: tab !== "block" && attackId && attackId !== "param_advisory" ? attackId : (attackId === "keystream_reuse" ? attackId : null),
    };
  });
  const recList = [];
  const safeStr = (value) => (
    typeof value === "bigint"
      ? value.toString()
      : (typeof value === "object"
          ? JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? v.toString() : v))
          : String(value))
  );
  const pushRec = (label, key, value, preferredOp = null) => {
    if (value == null || value === "") return;
    if (Array.isArray(value) && value.length === 0) return;
    if (recList.some((x) => x.key === key)) return;
    recList.push({ label, key, value: safeStr(value), preferredOp });
  };
  if (raw.recovered && typeof raw.recovered === "object") {
    const recObj = raw.recovered;
    const skipNoise = new Set(["flags", "verified", "dDec", "kDec"]);
    for (const [k, v] of Object.entries(recObj)) {
      if (skipNoise.has(k)) continue;
      if (k === "plaintexts" && Array.isArray(v)) {
        v.forEach((pt, idx) => {
          const pfx = v.length > 1 ? `[#${(pt?.groupIndex ?? idx) + 1}] ` : "";
          if (Array.isArray(pt?.flags) && pt.flags.length) pushRec(`${pfx}Flag`, `pt_flag_${idx}`, pt.flags.join(", "));
          if (pt?.utf8) pushRec(`${pfx}${zh ? "恢复明文 (UTF-8)" : "Plaintext (UTF-8)"}`, `pt_utf8_${idx}`, pt.utf8);
          else if (pt?.ascii) pushRec(`${pfx}${zh ? "恢复明文 (ASCII)" : "Plaintext (ASCII)"}`, `pt_ascii_${idx}`, pt.ascii);
          if (pt?.mHex) pushRec(`${pfx}m (Hex)`, `pt_hex_${idx}`, pt.mHex);
          if (pt?.mBigInt != null) pushRec(`${pfx}m`, `pt_int_${idx}`, pt.mBigInt);
        });
      } else if (k === "plaintextUtf8") {
        pushRec(zh ? "恢复明文 (UTF-8)" : "Plaintext (UTF-8)", "plaintextUtf8", v);
      } else if (k === "plaintextHex") {
        pushRec(zh ? "恢复明文 (Hex)" : "Plaintext (Hex)", "plaintextHex", v);
      } else if (k === "keystreamHex") {
        pushRec(zh ? "恢复密钥流 (Hex)" : "Keystream (Hex)", "keystreamHex", v, "keystreamReuse");
      } else {
        pushRec(k, k, v);
      }
    }
  }
  if (Array.isArray(raw.extraRecovered)) {
    for (const item of raw.extraRecovered) {
      pushRec(item.label, item.key, item.value, item.preferredOp || null);
    }
  }
  for (const fieldKey of ["plaintext", "plaintextUtf8", "m", "d", "p", "q", "k", "keystream", "inferredMode"]) {
    if (raw[fieldKey] != null) pushRec(fieldKey, fieldKey, raw[fieldKey]);
  }
  if (Array.isArray(raw.hitModes) && raw.hitModes.length) {
    pushRec(zh ? "正命中分组模式" : "Matched Block Modes", "hitModes", raw.hitModes.join(" / "), DEFAULT_OP_MAP[raw.hitModes[0]] || "blockModeAudit");
  }
  if (Array.isArray(raw.inferredModes) && raw.inferredModes.length) {
    pushRec(tr("colConclusion"), "inferredModes", raw.inferredModes.join(" / "));
  }
  const riskOpIds = Array.isArray(raw.riskConditions)
    ? raw.riskConditions.flatMap((rc) => Array.isArray(rc?.recommendedOpIds) ? rc.recommendedOpIds : [])
    : [];
  const hitOpIds = findings
    .filter((f) => /recovered|hit|warn/i.test(f.status) && f.opId)
    .map((f) => f.opId);
  const allOpIds = findings.map((f) => f.opId).filter(Boolean);
  const tabDefaultOps = tab === "rsa"
    ? ["rsaCtfWorkbench", "rsaWeaknessAudit"]
    : tab === "ecc"
      ? ["eccWeaknessAudit", "sm2NonceRecover", "sm2Cipher"]
      : ["blockModeAudit", "keystreamReuse"];
  const recommendedOps = [...new Set([
    ...(Array.isArray(raw.recommendedOps) ? raw.recommendedOps : []),
    ...hitOpIds,
    ...riskOpIds,
    ...tabDefaultOps,
    ...allOpIds,
  ])].filter((id) => !!getOp(id));
  return {
    findings,
    recovered: recList,
    recommendedOps,
    headline: raw.headline || raw.summary || (recList[0]?.value ? `${recList[0].label}: ${recList[0].value}` : ""),
    warnings: Array.isArray(raw.warnings) ? raw.warnings : [],
  };
}

function serializeAuditStateToPaste(state) {
  if (state.tab === "rsa") {
    const lines = [];
    const gs = state.rsa.groups;
    gs.forEach((g, idx) => {
      const sfx = gs.length > 1 ? String(idx + 1) : "";
      for (const k of ["n", "e", "c", "p", "q", "d", "dp", "dq", "phi", "hint"]) {
        if (String(g[k] || "").trim()) lines.push(`${k}${k === "hint" ? "" : sfx} = ${String(g[k]).trim()}`);
      }
    });
    return lines.join("\n");
  }
  if (state.tab === "ecc") {
    const lines = [`curve = ${state.ecc.curve || "sm2p256v1"}`];
    if (state.ecc.pubkey.trim()) lines.push(`pubkey = ${state.ecc.pubkey.trim()}`);
    if (state.ecc.privkey.trim()) lines.push(`d = ${state.ecc.privkey.trim()}`);
    if (state.ecc.a.trim()) lines.push(`a = ${state.ecc.a.trim()}`);
    if (state.ecc.b.trim()) lines.push(`b = ${state.ecc.b.trim()}`);
    if (state.ecc.ct.trim()) lines.push(`ct = ${state.ecc.ct.trim()}`);
    if (state.ecc.startK.trim()) lines.push(`startK = ${state.ecc.startK.trim()}`);
    if (state.ecc.endK.trim()) lines.push(`endK = ${state.ecc.endK.trim()}`);
    state.ecc.pairs.forEach((p, idx) => {
      const sfx = state.ecc.pairs.length > 1 ? String(idx + 1) : "";
      for (const k of ["r", "s", "z", "k"]) {
        if (String(p[k] || "").trim()) lines.push(`${k}${sfx} = ${String(p[k]).trim()}`);
      }
    });
    return lines.join("\n");
  }
  const lines = [];
  state.block.samples.forEach((s, idx) => {
    const sfx = state.block.samples.length > 1 ? String(idx + 1) : "";
    if (String(s.ct || "").trim()) lines.push(`ct${sfx} = ${String(s.ct).trim()}`);
    if (String(s.pt || "").trim()) lines.push(`pt${sfx} = ${String(s.pt).trim()}`);
  });
  return lines.join("\n");
}

function ensureStyles() {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
.audit-page {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4, 16px);
  max-width: 1280px;
  margin-inline: auto;
  min-width: 0;
}
.audit-header {
  display: flex;
  flex-direction: column;
  gap: var(--sp-2, 8px);
}
.audit-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2, 8px) var(--sp-3, 12px);
}
.audit-title-ico {
  width: 36px;
  height: 36px;
  border-radius: var(--r-md, 12px);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--primary-container, rgba(168, 68, 56, 0.22));
  color: var(--on-primary-container, #ffd9d2);
  flex: none;
}
.audit-title {
  margin: 0;
  font-size: clamp(22px, 2.2vw, 30px);
  font-weight: 700;
  color: var(--on-surface, inherit);
}
.audit-sync-chip {
  margin-inline-start: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: var(--r-md, 8px);
  background: var(--surface-2, rgba(255, 255, 255, 0.06));
  border: 0;
  color: var(--on-surface-var, inherit);
  font-size: var(--fs-xs, 12px);
}
.audit-sync-chip .ico { width: 14px; height: 14px; }
.audit-sub {
  margin: 0;
  color: var(--on-surface-var, rgba(255, 255, 255, 0.72));
  font-size: var(--fs-sm, 14px);
  line-height: 1.55;
}
.audit-tabs {
  align-self: flex-start;
  max-width: 100%;
}
.audit-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1.25fr);
  gap: var(--sp-4, 16px);
  align-items: start;
}
.audit-card {
  background: var(--surface-1, #1e1818);
  border: 0;
  border-radius: var(--r-lg, 10px);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: var(--sp-3, 12px);
  min-width: 0;
}
.audit-card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2, 8px);
  min-height: 30px;
}
.audit-card-title {
  margin: 0;
  font-size: var(--fs-md, 15px);
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--on-surface, inherit);
}
.audit-card-title .ico { width: 18px; height: 18px; color: var(--primary, #a84438); }
.audit-paste-ta {
  width: 100%;
  min-height: 180px;
  resize: vertical;
  box-sizing: border-box;
  padding: var(--sp-3, 12px);
  border-radius: var(--r-md, 8px);
  border: 1px solid var(--outline-var, rgba(255, 255, 255, 0.22));
  background: var(--field-bg, var(--surface-2, rgba(0, 0, 0, 0.18)));
  color: var(--on-surface, inherit);
  font-family: var(--mono, monospace);
  font-size: var(--fs-sm, 13px);
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  transition: border-color var(--dur-short, 150ms) var(--ease, ease);
}
.audit-paste-ta:hover, .audit-field-input:hover, .audit-field-ta:hover, .audit-select:hover {
  border-color: var(--outline, rgba(255, 255, 255, 0.34));
}
.audit-paste-ta:focus-visible, .audit-field-input:focus-visible, .audit-field-ta:focus-visible, .audit-select:focus-visible {
  outline: 2px solid var(--primary, #a84438);
  outline-offset: -1px;
  border-color: var(--primary, #a84438);
}
.audit-paste-ta.dragover {
  border-color: var(--primary, #a84438);
  background: color-mix(in srgb, var(--primary, #a84438) 8%, var(--surface-2, transparent));
}
.audit-bar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-2, 8px);
}
.audit-chip-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  padding: 0 12px;
  border-radius: var(--r-md, 8px);
  border: 0;
  background: var(--surface-2, rgba(255, 255, 255, 0.06));
  color: var(--on-surface, inherit);
  font: inherit;
  font-size: var(--fs-xs, 12px);
  font-weight: 500;
  cursor: pointer;
  text-decoration: none;
  transition: background-color var(--motion-state, 110ms) var(--tg-ease, cubic-bezier(.22, 1, .36, 1)),
              color var(--motion-state, 110ms) var(--tg-ease, cubic-bezier(.22, 1, .36, 1)),
              filter var(--motion-state, 110ms) var(--tg-ease, cubic-bezier(.22, 1, .36, 1));
}
.audit-chip-btn:hover:not(:disabled) { background: var(--surface-3, rgba(255, 255, 255, 0.1)); }
.audit-chip-btn:active:not(:disabled) { background: var(--surface-4, rgba(255, 255, 255, 0.14)); transform: none; }
.audit-chip-btn:focus-visible { outline: 2px solid var(--primary, #a84438); outline-offset: 2px; }
.audit-chip-btn .ico { width: 16px; height: 16px; }
.audit-group-box .audit-chip-btn,
.audit-recovered-item .audit-chip-btn {
  background: var(--surface-3, rgba(255, 255, 255, 0.08));
}
.audit-group-box .audit-chip-btn:hover:not(:disabled),
.audit-recovered-item .audit-chip-btn:hover:not(:disabled) {
  background: var(--surface-4, rgba(255, 255, 255, 0.12));
}
.audit-group-box .audit-chip-btn:active:not(:disabled),
.audit-recovered-item .audit-chip-btn:active:not(:disabled) {
  background: var(--surface-hi, rgba(255, 255, 255, 0.16));
  transform: none;
}
.audit-presets-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.audit-mini-label {
  font-size: var(--fs-xs, 12px);
  font-weight: 600;
  color: var(--on-surface-var, rgba(255, 255, 255, 0.72));
}
.audit-presets-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.audit-preset-pill {
  border-radius: var(--r-md, 8px);
  border: 0;
  background: var(--surface-2, rgba(255, 255, 255, 0.06));
  color: var(--on-surface, inherit);
  padding: 6px 10px;
  min-height: 34px;
  font: inherit;
  font-size: var(--fs-xs, 12px);
  font-weight: 500;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: background-color var(--motion-state, 110ms) var(--tg-ease, cubic-bezier(.22, 1, .36, 1)),
              color var(--motion-state, 110ms) var(--tg-ease, cubic-bezier(.22, 1, .36, 1)),
              filter var(--motion-state, 110ms) var(--tg-ease, cubic-bezier(.22, 1, .36, 1));
}
.audit-preset-pill:hover {
  background: var(--surface-3, rgba(255, 255, 255, 0.1));
}
.audit-preset-pill:active {
  background: var(--surface-4, rgba(255, 255, 255, 0.14));
  transform: none;
}
.audit-preset-pill.active {
  background: var(--primary-container, rgba(168, 68, 56, 0.22));
  color: var(--on-primary-container, inherit);
  font-weight: 500;
}
.audit-preset-pill.active:hover {
  background: var(--primary-container, rgba(168, 68, 56, 0.22));
  filter: brightness(1.04);
}
.audit-preset-pill.active:active {
  background: var(--primary-container, rgba(168, 68, 56, 0.22));
  filter: brightness(0.94);
  transform: none;
}
.audit-preset-pill:focus-visible { outline: 2px solid var(--primary, #a84438); outline-offset: 2px; }
.audit-groups-list {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3, 12px);
}
.audit-group-box {
  background: var(--surface-2, rgba(255, 255, 255, 0.04));
  border: 0;
  border-radius: var(--r-md, 8px);
  padding: var(--sp-3, 12px);
  display: flex;
  flex-direction: column;
  gap: var(--sp-2, 8px);
}
.audit-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.audit-group-title {
  font-size: var(--fs-sm, 13px);
  font-weight: 600;
  color: var(--on-surface, inherit);
}
.audit-fields-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-2, 8px) var(--sp-3, 12px);
}
.audit-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.audit-field.full { grid-column: 1 / -1; }
.audit-field-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 24px;
  font-size: var(--fs-xs, 12px);
  color: var(--on-surface-var, rgba(255, 255, 255, 0.72));
}
.audit-byte-badge {
  font-family: var(--mono, monospace);
  font-size: var(--fs-xs, 12px);
  padding: 2px 6px;
  border: 0;
  border-radius: var(--r-xs, 4px);
  background: color-mix(in srgb, var(--on-surface) 6%, transparent);
  color: var(--on-surface-var, inherit);
  white-space: nowrap;
}
.audit-field-input, .audit-field-ta, .audit-select {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--outline-var, rgba(255, 255, 255, 0.22));
  border-radius: var(--r-md, 8px);
  background: var(--field-bg, var(--surface, #161111));
  color: var(--on-surface, inherit);
  font-family: var(--mono, monospace);
  font-size: var(--fs-sm, 13px);
  padding: 8px 10px;
  transition: border-color var(--dur-short, 150ms) var(--ease, ease);
}
.audit-field-input { min-height: 38px; }
.audit-field-ta {
  min-height: 60px;
  resize: vertical;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.audit-select {
  font-family: var(--font, sans-serif);
  min-height: 38px;
}
.audit-readiness-box {
  background: var(--surface-1, #1e1818);
  border: 0;
  border-radius: var(--r-lg, 10px);
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.audit-readiness-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.audit-rchip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: var(--r-md, 8px);
  font-size: var(--fs-xs, 12px);
  font-weight: 600;
  border: 0;
  cursor: pointer;
  transition: background-color var(--motion-state, 110ms) var(--tg-ease, cubic-bezier(.22, 1, .36, 1)),
              filter var(--motion-state, 110ms) var(--tg-ease, cubic-bezier(.22, 1, .36, 1));
}
.audit-rchip:hover:not(:disabled) { filter: brightness(1.05); }
.audit-rchip:active:not(:disabled) { filter: brightness(0.94); transform: none; }
.audit-rchip:focus-visible { outline: 2px solid var(--primary, #a84438); outline-offset: 2px; }
.audit-rchip .ico { width: 15px; height: 15px; }
.audit-rchip[data-state="high_hit"] {
  background: var(--primary-container, rgba(168, 68, 56, 0.24));
  color: var(--on-primary-container, #ffd9d2);
}
.audit-rchip[data-state="ready"] {
  background: color-mix(in srgb, var(--success, #4ca76a) 16%, var(--surface-2, transparent));
  color: var(--on-surface, inherit);
}
.audit-rchip[data-state="missing_param"] {
  background: var(--surface-2, rgba(255, 255, 255, 0.04));
  color: var(--on-surface-var, inherit);
}
.audit-rchip-detail {
  font-size: var(--fs-xs, 12px);
  color: var(--on-surface-var, rgba(255, 255, 255, 0.78));
  padding: 6px 10px;
  border-radius: var(--r-sm, 6px);
  background: var(--surface-2, rgba(255, 255, 255, 0.04));
}
.audit-run-bar {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 2px 0;
}
.audit-run-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
}
.audit-run-status {
  text-align: center;
}
.audit-run-status[hidden] {
  display: none !important;
}
.audit-rchip-action {
  margin-inline-start: 5px;
  padding-inline-start: 7px;
  border-inline-start: 1px solid currentColor;
  opacity: .84;
  font-weight: 600;
}
.audit-row-actions {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
}
.audit-row-actions .audit-chip-btn {
  min-height: 26px;
  padding: 0 9px;
}
.audit-run-btn {
  min-height: 40px;
  padding: 0 20px;
  border-radius: var(--r-md, 8px);
  border: 0;
  background: var(--primary, #8f3d33);
  color: var(--on-primary, #ffffff);
  font: inherit;
  font-size: var(--fs-sm, 14px);
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: background-color var(--motion-state, 110ms) var(--tg-ease, cubic-bezier(.22, 1, .36, 1)),
              filter var(--motion-state, 110ms) var(--tg-ease, cubic-bezier(.22, 1, .36, 1));
}
.audit-run-btn:hover:not(:disabled) { filter: brightness(1.06); }
.audit-run-btn:active:not(:disabled) { filter: brightness(0.94); transform: none; }
.audit-run-btn.is-cancel {
  background: var(--error, #b3261e);
  color: var(--on-error, #ffffff);
}
.audit-run-btn:focus-visible { outline: 2px solid var(--primary, #a84438); outline-offset: 2px; }
.audit-banner-warn {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--r-md, 8px);
  background: color-mix(in srgb, var(--warning, #d99b26) 14%, var(--surface-2, transparent));
  border: 0;
  color: var(--on-surface, inherit);
  font-size: var(--fs-xs, 12px);
  line-height: 1.5;
}
.audit-banner-warn .ico { flex: none; width: 18px; height: 18px; color: var(--warning, #d99b26); margin-top: 1px; }
.audit-recovered-list {
  display: grid;
  gap: 8px;
}
.audit-recovered-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--r-md, 8px);
  background: var(--surface-2, rgba(255, 255, 255, 0.04));
  border: 0;
}
.audit-recovered-meta {
  flex: 1 1 220px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.audit-recovered-key {
  font-size: var(--fs-xs, 12px);
  font-weight: 700;
  color: var(--primary, #d87a6e);
}
.audit-recovered-val {
  font-family: var(--mono, monospace);
  font-size: var(--fs-sm, 13px);
  color: var(--on-surface, inherit);
  word-break: break-all;
  white-space: pre-wrap;
}
.audit-recovered-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.audit-table-wrap {
  width: 100%;
  overflow-x: auto;
  border-radius: var(--r-md, 12px);
  border: 1px solid var(--outline-var, rgba(255, 255, 255, 0.12));
}
.audit-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-sm, 13px);
  text-align: start;
}
.audit-table th, .audit-table td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--outline-var, rgba(255, 255, 255, 0.08));
  vertical-align: top;
  overflow-wrap: anywhere;
}
.audit-table tbody tr:last-child td {
  border-bottom: 0;
}
.audit-table th {
  background: var(--surface-2, rgba(255, 255, 255, 0.05));
  font-size: var(--fs-xs, 12px);
  font-weight: 600;
  color: var(--on-surface-var, inherit);
  white-space: nowrap;
}
.audit-status-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border: 0;
  border-radius: var(--r-xs, 4px);
  font-size: var(--fs-xs, 12px);
  font-weight: 600;
  background: var(--surface-3, rgba(255, 255, 255, 0.08));
  color: var(--on-surface, inherit);
}
.audit-status-pill[data-kind="recovered"], .audit-status-pill[data-kind="hit"] {
  background: color-mix(in srgb, var(--success, #4ca76a) 22%, transparent);
}
.audit-status-pill[data-kind="warn"] {
  background: var(--primary-container, rgba(168, 68, 56, 0.25));
  color: var(--on-primary-container, inherit);
}
html.reduce-motion .audit-chip-btn,
html.reduce-motion .audit-preset-pill,
html.reduce-motion .audit-rchip,
html.reduce-motion .audit-run-btn { transition: none !important; }
@media (max-width: 960px) {
  .audit-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 600px) {
  .audit-fields-grid { grid-template-columns: minmax(0, 1fr); }
  .audit-table thead { display: none; }
  .audit-table, .audit-table tbody, .audit-table tr, .audit-table td { display: block; width: 100%; box-sizing: border-box; }
  .audit-table tr { padding: 8px 0; border-bottom: 1px solid var(--outline-var, rgba(255, 255, 255, 0.14)); }
  .audit-table td { border-bottom: 0; padding: 4px 10px; }
  .audit-table td::before {
    content: attr(data-col) " · ";
    font-weight: 600;
    color: var(--on-surface-var, inherit);
    font-size: var(--fs-xs, 12px);
  }
  .audit-run-actions, .audit-run-btn { width: 100%; justify-content: center; }
}
/* ---- Embedded mode inside #/gm (Telegram flat integration) ---- */
.audit-page.is-embedded {
  max-width: none;
  width: 100%;
  margin-inline: 0;
  gap: 12px;
}
.audit-page.is-embedded .audit-tabs,
.audit-page.is-embedded .audit-tabs.m3-segmented {
  --segment-height: 28px;
  border-radius: var(--r-md, 8px);
  padding: 3px;
  gap: 2px;
  background: var(--surface-1);
  border: 0;
}
.audit-page.is-embedded .audit-tabs > button,
.audit-page.is-embedded .audit-tabs.m3-segmented > button {
  border-radius: var(--r-sm, 6px);
  padding: 0 10px;
  gap: 5px;
  font-size: var(--fs-sm, 14px);
}
.audit-page.is-embedded .audit-tabs > .m3-segment-thumb {
  border-radius: var(--r-sm, 6px);
  background: var(--primary-container);
}
.audit-page.is-embedded .audit-tabs.m3-segmented > button.on,
.audit-page.is-embedded .audit-tabs.m3-segmented > button[aria-selected="true"] {
  color: var(--on-primary-container);
}
.audit-page.is-embedded .audit-card,
.audit-page.is-embedded .audit-readiness-box {
  border-radius: var(--r-lg, 10px);
  padding: 14px 16px;
  gap: 10px;
  border: 0;
  box-shadow: none;
}
.audit-page.is-embedded .audit-card-title {
  font-size: var(--fs-md, 15px);
  font-weight: 600;
}
.audit-page.is-embedded .audit-group-box {
  border-radius: var(--r-md, 8px);
  padding: 10px 12px;
  border: 0;
}
.audit-page.is-embedded .audit-paste-ta,
.audit-page.is-embedded .audit-field-input,
.audit-page.is-embedded .audit-field-ta,
.audit-page.is-embedded .audit-select {
  border-radius: var(--r-md, 8px);
}
.audit-page.is-embedded .audit-paste-ta {
  min-height: 148px;
}
.audit-page.is-embedded .audit-chip-btn,
.audit-page.is-embedded .audit-preset-pill {
  min-height: 30px;
  padding: 0 10px;
  border-radius: var(--r-md, 8px);
  font-size: var(--fs-xs, 12px);
}
.audit-page.is-embedded .audit-run-btn {
  min-height: 36px;
  padding: 0 18px;
  border-radius: var(--r-md, 8px);
  font-size: var(--fs-sm, 14px);
}
.audit-page.is-embedded .audit-rchip {
  border-radius: var(--r-sm, 6px);
  padding: 4px 10px;
}
.audit-page.is-embedded .audit-byte-badge[hidden] {
  display: none !important;
}
`;
  document.head.append(style);
}

let activeController = null;
let activeTimer = 0;

export function disposeCryptoAuditView() {
  if (activeController) {
    try { activeController.abort(); } catch { /* ignore */ }
    activeController = null;
  }
  if (activeTimer) {
    clearInterval(activeTimer);
    activeTimer = 0;
  }
}

function readInitialHandoff(options = {}) {
  let tab = options.initialTab || "";
  let input = options.initialInput || "";
  if (typeof window !== "undefined") {
    const hash = window.location?.hash || "";
    const qIndex = hash.indexOf("?");
    if (qIndex >= 0) {
      const sp = new URLSearchParams(hash.slice(qIndex + 1));
      if (!tab && sp.get("tab")) tab = sp.get("tab");
      if (!input && sp.get("input")) input = sp.get("input");
    }
    try {
      const raw = sessionStorage.getItem(AUDIT_HANDOFF_KEY);
      if (raw) {
        sessionStorage.removeItem(AUDIT_HANDOFF_KEY);
        const parsed = JSON.parse(raw);
        if (!tab && parsed?.tab) tab = parsed.tab;
        if (!input && parsed?.input) input = parsed.input;
      }
    } catch { /* ignore */ }
  }
  return {
    tab: ["rsa", "ecc", "block"].includes(tab) ? tab : "rsa",
    input: String(input || ""),
  };
}

export function setPendingAuditHandoff(payload) {
  try {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(AUDIT_HANDOFF_KEY, JSON.stringify(payload || {}));
    }
  } catch { /* ignore */ }
}

/** Render the Smart Crypto Weakness Workbench into `host`. */
export function renderCryptoAuditView(host, options = {}) {
  if (!host) return null;
  disposeCryptoAuditView();
  ensureStyles();

  const init = readInitialHandoff(options);
  const state = {
    tab: init.tab,
    rawText: init.input,
    activePresetId: "",
    activeChipDetail: "",
    running: false,
    coreStatus: null,
    outcome: null,
    degraded: false,
    rsa: { groups: [{ n: "", e: "", c: "", p: "", q: "", d: "", dp: "", dq: "", phi: "", hint: "" }] },
    ecc: { curve: "sm2p256v1", pubkey: "", privkey: "", a: "", b: "", ct: "", startK: "1", endK: "10000", pairs: [{ r: "", s: "", z: "", k: "" }] },
    block: { relationMode: "single", blockSize: 16, samples: [{ ct: "", pt: "" }] },
  };

  let corePromise = loadCoreModules().then((mods) => {
    state.coreStatus = mods;
    refreshReadiness();
    return mods;
  });

  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") node.className = v;
      else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? "" : String(v));
    }
    for (const c of children.flat()) {
      if (c == null) continue;
      node.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return node;
  };

  const embedded = Boolean(options.embedded);
  const root = el("div", { class: embedded ? "audit-page is-embedded" : "audit-page", "data-audit-tab": state.tab });
  const header = embedded ? null : el("div", { class: "audit-header" },
    el("div", { class: "audit-title-row" },
      el("h1", { class: "audit-title" }, tr("title")),
      el("span", { class: "audit-sync-chip" }, msym("sync"), el("span", {}, tr("syncBadge"))),
    ),
    el("p", { class: "audit-sub" }, tr("subtitle")),
  );

  // Segmented tabs (compatible with sharedControls M3 spring pill indicator)
  const tabDefs = [
    ["rsa", "vpn_key", tr("tabRsa")],
    ["ecc", "key", tr("tabEcc")],
    ["block", "grid_view", tr("tabBlock")],
  ];
  const tabsEl = el("div", { class: "dir-seg audit-tabs", role: "tablist", "data-segment-key": "crypto-audit-tabs", "aria-label": tr("title") });
  const tabButtons = {};
  for (const [id, glyph, label] of tabDefs) {
    const btn = el("button", {
      type: "button",
      role: "tab",
      "data-audit-tab-btn": id,
      "aria-selected": String(state.tab === id),
      class: state.tab === id ? "on" : "",
      onclick: () => switchTab(id),
    }, msym(glyph), el("span", {}, label));
    tabButtons[id] = btn;
    tabsEl.append(btn);
  }

  // Left: Smart Paste + Presets
  const pasteArea = el("textarea", {
    class: "audit-paste-ta",
    id: "auditPasteInput",
    spellcheck: "false",
    placeholder: tr("pastePlaceholder"),
    "aria-label": tr("pasteHeading"),
  });
  pasteArea.value = state.rawText;
  const pasteMetricsBadge = el("span", { class: "audit-byte-badge", "aria-live": "polite" });

  const fileInput = el("input", {
    type: "file",
    hidden: true,
    accept: ".pem,.crt,.cer,.key,.pub,.der,.txt,.json",
    onchange: async (e) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (f) await importFileToPaste(f);
    },
  });

  const presetsRow = el("div", { class: "audit-presets-list" });
  const structuredBody = el("div", { class: "audit-groups-list" });
  const addGroupBtn = el("button", {
    type: "button",
    class: "audit-chip-btn",
    onclick: () => addCurrentGroup(),
  });

  const readinessBox = el("div", { class: "audit-readiness-box" });
  const readinessChips = el("div", { class: "audit-readiness-chips", role: "list" });
  const readinessDetail = el("div", { class: "audit-rchip-detail", hidden: true });
  readinessBox.append(
    el("div", { class: "audit-mini-label" }, tr("readinessLabel")),
    readinessChips,
    readinessDetail,
  );

  const runBtn = el("button", { type: "button", class: "audit-run-btn", onclick: () => onRunOrCancel() });
  const runStatus = el("span", { class: "audit-mini-label audit-run-status", role: "status", "aria-live": "polite", hidden: true });
  const setRunStatus = (msg) => {
    const s = String(msg || "").trim();
    runStatus.textContent = s;
    runStatus.hidden = !s;
    if (s) animateFeedback(runStatus);
  };
  const resultHost = el("div", { class: "audit-card", "aria-live": "polite" });

  const updateRunBtn = () => {
    runBtn.classList.toggle("is-cancel", state.running);
    runBtn.replaceChildren(
      msym(state.running ? "stop" : "bolt"),
      el("span", {}, state.running ? tr("cancelBtn") : tr("runBtn")),
    );
  };
  updateRunBtn();

  const updatePasteMetrics = () => {
    const m = measureFieldMetrics(pasteArea.value);
    pasteMetricsBadge.textContent = m.text || "";
    pasteMetricsBadge.hidden = !m.text;
  };
  updatePasteMetrics();

  async function importFileToPaste(file) {
    const buf = new Uint8Array(await file.arrayBuffer());
    const looksText = /\.pem$|\.crt$|\.key$|\.pub$|\.txt$|\.json$/i.test(file.name)
      || !buf.some((b) => b === 0);
    let content = "";
    if (looksText) {
      content = new TextDecoder("utf-8", { fatal: false }).decode(buf);
    } else {
      let b64 = "";
      for (let i = 0; i < buf.length; i++) b64 += String.fromCharCode(buf[i]);
      content = "-----BEGIN CERTIFICATE-----\n" + btoa(b64).replace(/(.{64})/g, "$1\n").trim() + "\n-----END CERTIFICATE-----";
    }
    pasteArea.value = content;
    state.rawText = content;
    updatePasteMetrics();
    await applySmartParse();
    setRunStatus(tr("dropDone", file.name));
  }

  pasteArea.addEventListener("dragover", (e) => { e.preventDefault(); pasteArea.classList.add("dragover"); });
  pasteArea.addEventListener("dragleave", () => pasteArea.classList.remove("dragover"));
  pasteArea.addEventListener("drop", async (e) => {
    e.preventDefault();
    pasteArea.classList.remove("dragover");
    const f = e.dataTransfer?.files?.[0];
    if (f) await importFileToPaste(f);
  });

  let parseTimer = 0;
  let syncingFromForm = false;
  let syncingFromText = false;

  pasteArea.addEventListener("input", () => {
    if (syncingFromForm) return;
    state.rawText = pasteArea.value;
    structuredTitleEl.textContent = tr(state.tab === "rsa" ? "tabRsa" : state.tab === "ecc" ? "tabEcc" : "tabBlock");
    state.activePresetId = "";
    updatePasteMetrics();
    clearTimeout(parseTimer);
    parseTimer = setTimeout(() => { applySmartParse(); }, 220);
  });

  function syncFormToPaste() {
    if (syncingFromText) return;
    if (typeof document !== "undefined" && document.activeElement === pasteArea) {
      refreshReadiness();
      return;
    }
    syncingFromForm = true;
    const text = serializeAuditStateToPaste(state);
    pasteArea.value = text;
    state.rawText = text;
    updatePasteMetrics();
    syncingFromForm = false;
    refreshReadiness();
  }

  async function applySmartParse() {
    if (syncingFromForm) return;
    syncingFromText = true;
    try {
      const mods = state.coreStatus || await corePromise;
      const raw = pasteArea.value;
      const ext = mods?.parser?.parseCryptoParams ? mods.parser.parseCryptoParams(raw) : null;
      const parsed = parseCryptoParamsFallback(raw);
      const vars = { ...(parsed.vars || {}), ...(ext?.vars || ext?.params || {}) };

      if (state.tab === "rsa") {
        const groups = Array.isArray(ext?.rsaGroups) && ext.rsaGroups.length ? ext.rsaGroups : parsed.rsaGroups;
        if (groups.length) state.rsa.groups = groups.map((g) => ({ n: "", e: "", c: "", p: "", q: "", d: "", dp: "", dq: "", phi: "", hint: "", ...g }));
      } else if (state.tab === "ecc") {
        // Prefer exact hex/PEM strings from fallback & rawVars so leading 04/02/03 bytes are never mangled to decimal BigInt
        const eccVars = { ...(ext?.rawVars || {}), ...(parsed.vars || {}) };
        if (eccVars.curve) state.ecc.curve = String(eccVars.curve);
        if (eccVars.pubkey || eccVars.pub || eccVars.pem) state.ecc.pubkey = String(eccVars.pubkey || eccVars.pub || eccVars.pem);
        if (eccVars.d || eccVars.privkey || eccVars.priv) state.ecc.privkey = String(eccVars.d || eccVars.privkey || eccVars.priv);
        if (eccVars.a) state.ecc.a = String(eccVars.a);
        if (eccVars.b) state.ecc.b = String(eccVars.b);
        if (eccVars.ct || eccVars.ciphertext) state.ecc.ct = String(eccVars.ct || eccVars.ciphertext);
        if (eccVars.startK) state.ecc.startK = String(eccVars.startK);
        if (eccVars.endK) state.ecc.endK = String(eccVars.endK);
        const pairs = Array.isArray(ext?.eccPairs) && ext.eccPairs.length ? ext.eccPairs : parsed.eccPairs;
        if (pairs.length) state.ecc.pairs = pairs.map((p) => ({ r: "", s: "", z: "", k: "", ...p }));
      } else {
        const samples = Array.isArray(ext?.blockSamples) && ext.blockSamples.length ? ext.blockSamples : parsed.blockSamples;
        if (samples.length) {
          state.block.samples = samples.map((s) => ({ ct: "", pt: "", ...s }));
          const withCt = state.block.samples.filter((s) => cleanSingleParamValue(s.ct));
          if (withCt.length >= 2 && state.block.relationMode === "single") {
            const ptCount = withCt.filter((s) => String(s.pt || "").trim().length > 0).length;
            state.block.relationMode = ptCount === withCt.length
              ? "perturbation_experiment"
              : ptCount > 0
                ? "one_to_one_pairing"
                : "multi_same_mode";
          } else if (withCt.length <= 1 && state.block.relationMode !== "single") {
            state.block.relationMode = "single";
          }
        }
      }
      renderStructuredFields();
      refreshReadiness();
    } finally {
      syncingFromText = false;
    }
  }

  function loadPreset(preset) {
    state.activePresetId = preset.id;
    syncingFromText = true;
    try {
      if (state.tab === "rsa") {
        state.rsa.groups = preset.groups.map((g) => ({ n: "", e: "", c: "", p: "", q: "", d: "", dp: "", dq: "", phi: "", hint: "", ...g }));
      } else if (state.tab === "ecc") {
        state.ecc.curve = preset.curve || "sm2p256v1";
        state.ecc.pubkey = preset.pubkey || "";
        state.ecc.privkey = preset.privkey || "";
        state.ecc.a = preset.a || "";
        state.ecc.b = preset.b || "";
        state.ecc.ct = preset.ct || "";
        state.ecc.startK = preset.startK || "1";
        state.ecc.endK = preset.endK || "10000";
        state.ecc.pairs = (preset.pairs || [{}]).map((p) => ({ r: "", s: "", z: "", k: "", ...p }));
      } else {
        state.block.relationMode = preset.relationMode || "single";
        state.block.blockSize = preset.blockSize || 16;
        state.block.samples = (preset.samples || [{ ct: "", pt: "" }]).map((s) => ({ ct: "", pt: "", ...s }));
      }
      pasteArea.value = preset.raw || "";
      state.rawText = pasteArea.value;
      updatePasteMetrics();
      renderPresets();
      renderStructuredFields();
      refreshReadiness();
      enterSurface(structuredCard, 5, { duration: 160 });
    } finally {
      syncingFromText = false;
    }
    // Selecting a built-in example runs diagnostics immediately so actionable results appear right away.
    executeAudit();
  }

  function renderPresets() {
    presetsRow.replaceChildren();
    const list = AUDIT_PRESETS[state.tab] || [];
    const zh = isZhLocale();
    for (const p of list) {
      presetsRow.append(el("button", {
        type: "button",
        class: "audit-preset-pill" + (state.activePresetId === p.id ? " active" : ""),
        title: zh ? p.hintZh : p.hintEn,
        onclick: () => loadPreset(p),
      }, msym("bolt"), el("span", {}, zh ? p.labelZh : p.labelEn)));
    }
  }

  function makeField({ label, value, placeholder = "", multiline = false, full = false, kind = "auto", onChange }) {
    const badge = el("span", { class: "audit-byte-badge" });
    const updateBadge = (v) => {
      const m = measureFieldMetrics(v, kind);
      badge.textContent = m.text;
      badge.hidden = !m.text;
    };
    updateBadge(value);
    const ctrl = multiline
      ? el("textarea", { class: "audit-field-ta", placeholder, spellcheck: "false" })
      : el("input", { type: "text", class: "audit-field-input", placeholder, spellcheck: "false" });
    ctrl.value = value ?? "";
    const handleEdit = () => {
      updateBadge(ctrl.value);
      onChange(ctrl.value);
      syncFormToPaste();
    };
    ctrl.addEventListener("input", handleEdit);
    attachTextContextMenu(ctrl, { onChange: handleEdit });
    return el("div", { class: "audit-field" + (full ? " full" : "") },
      el("div", { class: "audit-field-label-row" },
        el("span", {}, label),
        badge,
      ),
      ctrl,
    );
  }

  function addCurrentGroup() {
    if (state.tab === "rsa") {
      state.rsa.groups.push({ n: "", e: "", c: "", p: "", q: "", d: "", dp: "", dq: "", phi: "", hint: "" });
    } else if (state.tab === "ecc") {
      state.ecc.pairs.push({ r: "", s: "", z: "", k: "" });
    } else {
      state.block.samples.push({ ct: "", pt: "" });
    }
    renderStructuredFields();
    if (structuredBody.lastElementChild) enterSurface(structuredBody.lastElementChild, 8, { duration: 175, scale: 0.988 });
    syncFormToPaste();
  }

  function renderStructuredFields() {
    structuredBody.replaceChildren();
    if (state.tab === "rsa") {
      addGroupBtn.textContent = tr("addGroupRsa");
      state.rsa.groups.forEach((g, idx) => {
        const box = el("div", { class: "audit-group-box" });
        const head = el("div", { class: "audit-group-head" },
          el("span", { class: "audit-group-title" }, `${tr("groupPrefix")} #${idx + 1}`),
          state.rsa.groups.length > 1
            ? el("button", {
                type: "button",
                class: "audit-chip-btn",
                onclick: () => { state.rsa.groups.splice(idx, 1); renderStructuredFields(); syncFormToPaste(); },
              }, msym("close"), el("span", {}, tr("removeGroup")))
            : null,
        );
        const grid = el("div", { class: "audit-fields-grid" },
          makeField({ label: "n", value: g.n, multiline: true, full: true, placeholder: "Modulus n (dec / 0x hex)", onChange: (v) => { g.n = v; } }),
          makeField({ label: "e", value: g.e, multiline: true, placeholder: "65537 / 3 / 17", onChange: (v) => { g.e = v; } }),
          makeField({ label: "c", value: g.c, multiline: true, placeholder: "Ciphertext c", onChange: (v) => { g.c = v; } }),
          makeField({ label: "p", value: g.p, multiline: true, placeholder: "Prime p (optional)", onChange: (v) => { g.p = v; } }),
          makeField({ label: "q", value: g.q, multiline: true, placeholder: "Prime q (optional)", onChange: (v) => { g.q = v; } }),
          makeField({ label: "d", value: g.d, multiline: true, placeholder: "Private d (optional)", onChange: (v) => { g.d = v; } }),
          makeField({ label: "dp / dq", value: g.dp || g.dq || "", placeholder: "CRT exponent dp (optional)", onChange: (v) => { g.dp = v; } }),
          makeField({ label: "hint", value: g.hint, full: true, placeholder: "delta=..., prefix=..., known_msb=...", onChange: (v) => { g.hint = v; } }),
        );
        box.append(head, grid);
        structuredBody.append(box);
      });
    } else if (state.tab === "ecc") {
      addGroupBtn.textContent = tr("addGroupEcc");
      const curveSel = el("select", { class: "audit-select", "aria-label": tr("curveLabel") });
      for (const [val, text] of [
        ["sm2p256v1", "SM2 (sm2p256v1)"],
        ["secp256k1", "secp256k1"],
        ["P-256", "NIST P-256 (secp256r1)"],
        ["P-224", "NIST P-224"],
        ["P-384", "NIST P-384"],
        ["P-521", "NIST P-521"],
      ]) {
        curveSel.append(el("option", { value: val }, text));
      }
      curveSel.value = state.ecc.curve;
      curveSel.addEventListener("change", () => { state.ecc.curve = curveSel.value; syncFormToPaste(); });

      const topCard = el("div", { class: "audit-group-box" },
        el("div", { class: "audit-fields-grid" },
          el("div", { class: "audit-field full" }, el("span", { class: "audit-mini-label" }, tr("curveLabel")), curveSel),
          makeField({ label: tr("pubKeyLabel"), value: state.ecc.pubkey, multiline: true, full: true, kind: "hex", onChange: (v) => { state.ecc.pubkey = v; } }),
          makeField({ label: tr("privKeyLabel"), value: state.ecc.privkey, kind: "hex", onChange: (v) => { state.ecc.privkey = v; } }),
          makeField({ label: tr("linearALabel"), value: state.ecc.a, onChange: (v) => { state.ecc.a = v; } }),
          makeField({ label: tr("linearBLabel"), value: state.ecc.b, onChange: (v) => { state.ecc.b = v; } }),
          makeField({ label: tr("weakKRangeLabel"), value: `${state.ecc.startK}..${state.ecc.endK}`, placeholder: "1..10000", onChange: (v) => {
            const m = /^\s*(\d+)\s*(?:\.\.|,|[-–~])\s*(\d+)\s*$/.exec(v);
            if (m) { state.ecc.startK = m[1]; state.ecc.endK = m[2]; }
          } }),
          makeField({ label: tr("sm2CipherLabel"), value: state.ecc.ct, multiline: true, full: true, kind: "hex", onChange: (v) => { state.ecc.ct = v; } }),
        ),
      );
      structuredBody.append(topCard);

      state.ecc.pairs.forEach((p, idx) => {
        const box = el("div", { class: "audit-group-box" });
        box.append(
          el("div", { class: "audit-group-head" },
            el("span", { class: "audit-group-title" }, `${tr("samplePrefix")} #${idx + 1}`),
            state.ecc.pairs.length > 1
              ? el("button", {
                  type: "button",
                  class: "audit-chip-btn",
                  onclick: () => { state.ecc.pairs.splice(idx, 1); renderStructuredFields(); syncFormToPaste(); },
                }, msym("close"), el("span", {}, tr("removeGroup")))
              : null,
          ),
          el("div", { class: "audit-fields-grid" },
            makeField({ label: `r${idx + 1}`, value: p.r, kind: "hex", multiline: true, onChange: (v) => { p.r = v; } }),
            makeField({ label: `s${idx + 1}`, value: p.s, kind: "hex", multiline: true, onChange: (v) => { p.s = v; } }),
            makeField({ label: `z${idx + 1} / e${idx + 1}`, value: p.z, kind: "hex", multiline: true, onChange: (v) => { p.z = v; } }),
            makeField({ label: `k${idx + 1} (${isZhLocale() ? "可选" : "opt"})`, value: p.k, kind: "hex", onChange: (v) => { p.k = v; } }),
          ),
        );
        structuredBody.append(box);
      });
    } else {
      addGroupBtn.textContent = tr("addSampleBlock");
      const relSel = el("select", { class: "audit-select", "aria-label": tr("relationLabel") });
      for (const [val, key] of [
        ["single", "relSingle"],
        ["multi_independent", "relMultiIndep"],
        ["multi_same_mode", "relMultiSame"],
        ["one_to_one_pairing", "relOneToOne"],
        ["perturbation_experiment", "relPerturb"],
      ]) {
        relSel.append(el("option", { value: val }, tr(key)));
      }
      relSel.value = state.block.relationMode;
      relSel.addEventListener("change", () => { state.block.relationMode = relSel.value; refreshReadiness(); });

      const sizeSel = el("select", { class: "audit-select", "aria-label": tr("blockSizeLabel") });
      sizeSel.append(el("option", { value: "16" }, "16 B / 128 bit (AES / SM4)"), el("option", { value: "8" }, "8 B / 64 bit (DES / 3DES)"));
      sizeSel.value = String(state.block.blockSize);
      sizeSel.addEventListener("change", () => { state.block.blockSize = Number(sizeSel.value) || 16; refreshReadiness(); });

      structuredBody.append(el("div", { class: "audit-group-box" },
        el("div", { class: "audit-fields-grid" },
          el("div", { class: "audit-field" }, el("span", { class: "audit-mini-label" }, tr("relationLabel")), relSel),
          el("div", { class: "audit-field" }, el("span", { class: "audit-mini-label" }, tr("blockSizeLabel")), sizeSel),
        ),
      ));

      state.block.samples.forEach((s, idx) => {
        const bytesLen = hexOrB64Length(s.ct);
        const bs = Number(state.block.blockSize) || 16;
        const blocksInfo = bytesLen > 0
          ? `${bytesLen} B · ${Math.floor(bytesLen / bs)}×${bs}B${bytesLen % bs ? ` + ${bytesLen % bs}B` : ""}`
          : "";
        const box = el("div", { class: "audit-group-box" });
        box.append(
          el("div", { class: "audit-group-head" },
            el("span", { class: "audit-group-title" }, `${tr("samplePrefix")} #${idx + 1}${blocksInfo ? ` (${blocksInfo})` : ""}`),
            state.block.samples.length > 1
              ? el("button", {
                  type: "button",
                  class: "audit-chip-btn",
                  onclick: () => { state.block.samples.splice(idx, 1); renderStructuredFields(); syncFormToPaste(); },
                }, msym("close"), el("span", {}, tr("removeGroup")))
              : null,
          ),
          el("div", { class: "audit-fields-grid" },
            makeField({ label: `ct${idx + 1} (Hex / Base64)`, value: s.ct, kind: "hex", multiline: true, full: true, onChange: (v) => { s.ct = v; } }),
            makeField({ label: `pt${idx + 1} (${isZhLocale() ? "可选明文" : "optional plaintext"})`, value: s.pt, multiline: true, full: true, onChange: (v) => { s.pt = v; } }),
          ),
        );
        structuredBody.append(box);
      });
    }
  }

  function refreshReadiness() {
    let items = null;
    const mods = state.coreStatus;
    try {
      if (state.tab === "rsa" && mods?.rsa?.recommendRsaAttacks) {
        const rsaPayload = buildRsaPayload();
        items = normalizeReadinessList(mods.rsa.recommendRsaAttacks(rsaPayload));
      } else if (state.tab === "ecc" && mods?.ecc?.recommendEccAttacks) {
        items = normalizeReadinessList(mods.ecc.recommendEccAttacks(buildEccPayload()));
      }
    } catch { items = null; }

    if (!items) {
      if (state.tab === "rsa") items = recommendRsaFallback(state.rsa.groups);
      else if (state.tab === "ecc") items = recommendEccFallback(state.ecc);
      else items = recommendBlockFallback(state.block);
    }

    readinessChips.replaceChildren();
    readinessDetail.hidden = true;
    for (const item of items) {
      const glyph = item.state === "high_hit" ? "bolt" : item.state === "ready" ? "check_circle" : "info";
      const stateName = item.state === "high_hit" ? tr("readinessHigh") : item.state === "ready" ? tr("readinessReady") : tr("readinessMissing");
      const chip = el("button", {
        type: "button",
        class: "audit-rchip",
        role: "listitem",
        "data-state": item.state,
        "data-attack-id": item.id,
        title: item.reason ? `${stateName} · ${item.reason}` : stateName,
        onclick: () => {
          if (item.state !== "missing_param") {
            executeAudit({ selectedAttack: item });
            return;
          }
          readinessDetail.replaceChildren(
            el("span", {}, `${item.label} (${stateName}): ${item.reason || "-"}`),
            item.opId && getOp(item.opId)
              ? el("button", {
                  type: "button",
                  class: "audit-chip-btn",
                  style: "margin-inline-start:8px;min-height:24px;padding:0 8px;",
                  onclick: (ev) => dispatchSendToOp(state.rawText || serializeAuditStateToPaste(state), item.opId, ev.currentTarget),
                }, msym("chevron_right"), el("span", {}, tr("openOpDirect")))
              : null,
          );
          setDisclosure(readinessDetail, true);
        },
      }, msym(glyph), el("span", {}, `${item.label} · ${stateName}`));
      if (item.state !== "missing_param") {
        chip.append(el("span", { class: "audit-rchip-action" }, tr("runAttackBtn")));
      }
      readinessChips.append(chip);
    }
  }

  function buildRsaPayload() {
    const raw = String(state.rawText || "").trim();
    const hasStructured = state.rsa.groups.some((g) => Object.values(g).some((v) => String(v || "").trim()));
    if (raw && (!hasStructured || /-----BEGIN |[\{\[]/.test(raw))) return raw;
    return { text: raw, groups: state.rsa.groups, ...(state.rsa.groups[0] || {}) };
  }

  function buildEccPayload() {
    const p0 = state.ecc.pairs[0] || {};
    const p1 = state.ecc.pairs[1] || {};
    return {
      text: state.rawText,
      curve: state.ecc.curve,
      pubkey: state.ecc.pubkey,
      privkey: state.ecc.privkey,
      a: state.ecc.a,
      b: state.ecc.b,
      ct: state.ecc.ct,
      ciphertext: state.ecc.ct,
      startK: state.ecc.startK,
      endK: state.ecc.endK,
      pairs: state.ecc.pairs,
      r1: p0.r, s1: p0.s, z1: p0.z, e1: p0.z, k1: p0.k,
      r2: p1.r, s2: p1.s, z2: p1.z, e2: p1.z, k2: p1.k,
    };
  }

  function runBlockKeystreamSupplement(mods) {
    const recoverFn = mods?.cbcMac?.keystreamRecoverDecrypt;
    if (typeof recoverFn !== "function") return null;
    const valid = state.block.samples.filter((s) => cleanSingleParamValue(s?.ct));
    if (valid.length < 2) return null;
    const known = valid.find((s) => String(s.pt || "").trim().length > 0);
    if (!known) return null;
    const targets = valid.filter((s) => s !== known);
    const zh = isZhLocale();
    const extraRecovered = [];
    const recoveredNotes = [];
    for (let i = 0; i < targets.length; i++) {
      try {
        const res = recoverFn({
          ct1: known.ct,
          pt1: known.pt,
          ct2: targets[i].ct,
          ctEnc: "auto",
          ptEnc: "utf8",
        });
        if (!res) continue;
        const idxLabel = targets.length > 1 ? `[#${i + 1}] ` : "";
        if (res.pt2Utf8 != null && res.pt2Utf8.length) {
          extraRecovered.push({ label: `${idxLabel}${zh ? "密钥流复用恢复明文 (UTF-8)" : "Keystream Reuse Plaintext (UTF-8)"}`, key: `ks_pt_utf8_${i}`, value: res.pt2Utf8, preferredOp: "keystreamReuse" });
          recoveredNotes.push(`${idxLabel}${res.pt2Utf8}`);
        }
        if (res.pt2Hex) {
          extraRecovered.push({ label: `${idxLabel}${zh ? "恢复明文 (Hex)" : "Recovered Plaintext (Hex)"}`, key: `ks_pt_hex_${i}`, value: res.pt2Hex, preferredOp: "keystreamReuse" });
        }
        if (res.keystreamHex && i === 0) {
          extraRecovered.push({ label: zh ? "共享密钥流 (Hex)" : "Recovered Keystream (Hex)", key: "ks_stream_hex", value: res.keystreamHex, preferredOp: "keystreamReuse" });
        }
      } catch { /* ignore incompatible encoding pair */ }
    }
    if (!extraRecovered.length) return null;
    return {
      extraRecovered,
      finding: {
        attackId: "keystream_reuse",
        nameZh: "CTR / OFB 密钥流复用直接解密 (ct1 ⊕ pt1 ⊕ ct2)",
        nameEn: "CTR / OFB Keystream Reuse Direct Decrypt (ct1 ⊕ pt1 ⊕ ct2)",
        status: "verified_recovered",
        conclusion: tr("statusRecovered"),
        basis: recoveredNotes.length
          ? `${zh ? "已异或还原目标明文" : "XOR-recovered target plaintext"}: ${recoveredNotes.join(" | ")}`
          : (zh ? "已还原目标明文字节与共享密钥流" : "Recovered target plaintext bytes and shared keystream"),
        opId: "keystreamReuse",
      },
    };
  }

  function renderCopyButton(value, label) {
    const btn = el("button", {
      type: "button",
      class: "audit-chip-btn",
      onclick: async () => {
        try {
          if (navigator?.clipboard?.writeText) await navigator.clipboard.writeText(String(value));
          btn.querySelector("span:last-child").textContent = tr("copiedBtn");
          setTimeout(() => { if (btn.isConnected) btn.querySelector("span:last-child").textContent = label || tr("copyBtn"); }, 1400);
        } catch { /* ignore */ }
      },
    }, msym("content_copy"), el("span", {}, label || tr("copyBtn")));
    return btn;
  }

  function dispatchSendToHome(value) {
    if (typeof options.onSendToHome === "function") {
      options.onSendToHome(String(value));
      return;
    }
    const text = String(value || "");
    if (typeof window !== "undefined") {
      try {
        if (text.length <= 1200) window.location.hash = `#/?input=${encodeURIComponent(text)}`;
        else window.location.hash = "#/home";
      } catch { /* ignore */ }
    }
  }

  function dispatchSendToOp(value, opId = "", triggerEl = null) {
    if (typeof options.onSendToOp === "function") {
      options.onSendToOp(String(value), opId, triggerEl);
      return;
    }
    if (typeof window !== "undefined" && opId) {
      window.location.hash = `#/op/${encodeURIComponent(opId)}`;
    }
  }

  function buildFallbackDiagnostics() {
    const items = state.tab === "rsa"
      ? recommendRsaFallback(state.rsa.groups)
      : state.tab === "ecc"
        ? recommendEccFallback(state.ecc)
        : recommendBlockFallback(state.block);
    const findings = items.map((it) => ({
      attack: it.label,
      group: state.tab === "rsa" ? `${state.rsa.groups.length}` : state.tab === "ecc" ? `${state.ecc.pairs.length}` : `${state.block.samples.length}`,
      status: it.state === "high_hit" ? "heuristic_warn" : it.state === "ready" ? "ready" : "missing_param",
      conclusion: it.state === "high_hit" ? tr("statusHigh") : it.state === "ready" ? tr("statusReady") : tr("statusMissing"),
      basis: it.reason,
      opId: it.opId || null,
    }));
    const recOps = [...new Set([
      ...items.map((x) => x.opId).filter(Boolean),
      ...(state.tab === "rsa"
        ? ["rsaCommonModulus", "rsaWiener", "rsaFermat", "rsaDpDqLeak", "rsaParams"]
        : state.tab === "ecc"
          ? ["sm2NonceRecover", "sm2LeakedK", "sm2Cipher", "ecdsaReuseK"]
          : ["gcmForbidden", "sm4CbcBitflip", "sm4EcbCodebook", "aes", "sm4"]),
    ])].filter((id) => !!getOp(id));
    return {
      degraded: true,
      findings,
      recovered: state.rawText ? [{ label: "raw", key: "raw", value: state.rawText }] : [],
      recommendedOps: recOps,
      headline: "",
      warnings: [],
    };
  }

  function renderResults(outcome) {
    resultHost.replaceChildren();
    if (!outcome) {
      resultHost.append(
        el("div", { class: "audit-card-head" },
          el("h2", { class: "audit-card-title" }, msym("description"), el("span", {}, tr("recoveredHeading"))),
        ),
        el("p", { class: "audit-mini-label" }, tr("evidenceEmpty")),
      );
      return;
    }

    resultHost.append(el("div", { class: "audit-card-head" },
      el("h2", { class: "audit-card-title" }, msym("description"), el("span", {}, tr("recoveredHeading"))),
      outcome.headline
        ? el("div", { class: "audit-bar-row" },
            el("button", { type: "button", class: "audit-chip-btn", onclick: () => dispatchSendToHome(outcome.recovered[0]?.value || outcome.headline) },
              msym("bolt"), el("span", {}, tr("sendMagic"))),
            el("button", { type: "button", class: "audit-chip-btn", onclick: (e) => dispatchSendToOp(outcome.recovered[0]?.value || outcome.headline, outcome.recommendedOps[0] || "", e.currentTarget) },
              msym("swap_horiz"), el("span", {}, tr("sendOp"))),
          )
        : null,
    ));

    if (outcome.degraded) {
      resultHost.append(el("div", { class: "audit-banner-warn" },
        msym("warning"),
        el("span", {}, tr("coreDegradedNotice")),
      ));
    }

    if (outcome.recovered?.length) {
      const recWrap = el("div", { class: "audit-recovered-list" });
      for (const item of outcome.recovered) {
        recWrap.append(el("div", { class: "audit-recovered-item" },
          el("div", { class: "audit-recovered-meta" },
            el("span", { class: "audit-recovered-key" }, item.label),
            el("code", { class: "audit-recovered-val" }, item.value),
          ),
          el("div", { class: "audit-recovered-actions" },
            renderCopyButton(item.value, tr("copyBtn")),
            el("button", { type: "button", class: "audit-chip-btn", onclick: () => dispatchSendToHome(item.value) },
              msym("bolt"), el("span", {}, tr("sendMagic"))),
            el("button", { type: "button", class: "audit-chip-btn", onclick: (e) => dispatchSendToOp(item.value, item.preferredOp || outcome.recommendedOps[0] || "", e.currentTarget) },
              msym("swap_horiz"), el("span", {}, tr("sendOp"))),
          ),
        ));
      }
      resultHost.append(recWrap);
    }

    if (outcome.recommendedOps?.length) {
      const opsBar = el("div", { class: "audit-bar-row" }, el("span", { class: "audit-mini-label" }, tr("recommendedOpsHeading") + ":"));
      for (const id of outcome.recommendedOps.slice(0, 8)) {
        const opObj = getOp(id);
        opsBar.append(el("a", {
          class: "audit-chip-btn",
          href: `#/op/${encodeURIComponent(id)}`,
          onclick: (e) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
            if (typeof options.onSendToOp === "function") {
              e.preventDefault();
              dispatchSendToOp(state.rawText || outcome.recovered[0]?.value || "", id, e.currentTarget);
            }
          },
        }, msym("chevron_right"), el("span", {}, opObj ? opObj.name : id)));
      }
      resultHost.append(opsBar);
    }

    if (outcome.findings?.length) {
      const tbody = el("tbody");
      for (const row of outcome.findings) {
        const kind = /recovered|hit/i.test(row.status) ? "recovered"
          : /warn|heuristic|surviving/i.test(row.status) ? "warn"
            : "neutral";
        const rowActs = el("div", { class: "audit-row-actions" });
        if (row.runnableId) {
          rowActs.append(el("button", {
            type: "button",
            class: "audit-chip-btn",
            onclick: () => executeAudit({ selectedAttack: { id: row.runnableId, label: row.attack, opId: row.opId } }),
          }, msym("bolt"), el("span", {}, tr("runSingleBtn"))));
        }
        if (row.opId && getOp(row.opId)) {
          rowActs.append(el("button", {
            type: "button",
            class: "audit-chip-btn",
            onclick: (e) => dispatchSendToOp(outcome.recovered[0]?.value || state.rawText || serializeAuditStateToPaste(state), row.opId, e.currentTarget),
          }, msym("chevron_right"), el("span", {}, tr("openOpDirect"))));
        }
        tbody.append(el("tr", {},
          el("td", { "data-col": tr("colAttack") }, row.attack),
          el("td", { "data-col": tr("colGroup") }, String(row.group ?? "-")),
          el("td", { "data-col": tr("colConclusion") }, el("span", { class: "audit-status-pill", "data-kind": kind }, row.conclusion)),
          el("td", { "data-col": tr("colBasis") }, row.basis),
          el("td", { "data-col": tr("colAction") }, rowActs.childElementCount ? rowActs : "-"),
        ));
      }
      const table = el("table", { class: "audit-table" },
        el("thead", {},
          el("tr", {},
            el("th", { scope: "col" }, tr("colAttack")),
            el("th", { scope: "col" }, tr("colGroup")),
            el("th", { scope: "col" }, tr("colConclusion")),
            el("th", { scope: "col" }, tr("colBasis")),
            el("th", { scope: "col" }, tr("colAction")),
          ),
        ),
        tbody,
      );
      resultHost.append(el("div", { class: "audit-table-wrap" }, table));
    }
    enterSurface(resultHost, 4);
  }

  async function executeAudit({ selectedAttack = null } = {}) {
    if (state.running) return;
    const rawCheck = String(state.rawText || "").trim() || serializeAuditStateToPaste(state).trim();
    if (!rawCheck) {
      readinessDetail.textContent = tr("evidenceEmpty");
      setDisclosure(readinessDetail, true);
      return;
    }
    const ctrl = new AbortController();
    activeController = ctrl;
    state.running = true;
    updateRunBtn();
    const startMs = Date.now();
    setRunStatus(tr("runningStatus", 0));
    activeTimer = setInterval(() => {
      if (state.running) setRunStatus(tr("runningStatus", Date.now() - startMs));
    }, 80);

    try {
      const mods = state.coreStatus || await corePromise;
      if (ctrl.signal.aborted) return;
      let rawOutcome = null;
      const singleId = selectedAttack?.id && !["param_advisory", "modeDeduct", "unaligned", "ecbDup", "perturb", "rsaMissing", "eccMissing", "blkMissing", "needMore"].includes(selectedAttack.id)
        ? selectedAttack.id
        : null;

      if (state.tab === "rsa" && mods?.rsa?.analyzeRsaWeaknesses) {
        rawOutcome = await mods.rsa.analyzeRsaWeaknesses(buildRsaPayload(), {
          maxMs: 5000,
          signal: ctrl.signal,
          ...(singleId ? { selectedAttacks: [singleId] } : {}),
        });
      } else if (state.tab === "ecc" && mods?.ecc?.analyzeEccWeaknesses) {
        rawOutcome = await mods.ecc.analyzeEccWeaknesses(buildEccPayload(), {
          signal: ctrl.signal,
          ...(singleId ? { selectedAttacks: [singleId] } : {}),
        });
      } else if (state.tab === "block" && mods?.block?.analyzeBlockCiphertext) {
        const ks = runBlockKeystreamSupplement(mods);
        const validBlk = state.block.samples.filter((s) => cleanSingleParamValue(s?.ct));
        const ptCount = validBlk.filter((s) => String(s.pt || "").trim().length > 0).length;
        let effectiveRel = state.block.relationMode;
        if (validBlk.length <= 1) effectiveRel = "single";
        else if (effectiveRel === "single") {
          effectiveRel = ptCount === validBlk.length
            ? "perturbation_experiment"
            : ptCount > 0
              ? "one_to_one_pairing"
              : "multi_same_mode";
        } else if (effectiveRel === "perturbation_experiment" && ptCount < validBlk.length) {
          effectiveRel = ptCount > 0 ? "one_to_one_pairing" : "multi_same_mode";
        }
        const blkSamplesPayload = validBlk.map((s) => ({ ciphertext: s.ct, plaintext: s.pt, ct: s.ct, pt: s.pt }));
        if (selectedAttack?.id === "keystream" || selectedAttack?.id === "keystream_reuse") {
          rawOutcome = ks
            ? {
                diagnostics: [ks.finding],
                extraRecovered: ks.extraRecovered,
                recommendedOps: ["keystreamReuse", "sm4CtrReuse", "zucNonceReuse", "blockModeAudit"],
                summary: ks.finding.basis,
              }
            : await mods.block.analyzeBlockCiphertext({
                text: state.rawText,
                relationMode: effectiveRel,
                relation: effectiveRel,
                blockSize: state.block.blockSize,
                samples: blkSamplesPayload,
              }, { signal: ctrl.signal });
        } else {
          rawOutcome = await mods.block.analyzeBlockCiphertext({
            text: state.rawText,
            relationMode: effectiveRel,
            relation: effectiveRel,
            blockSize: state.block.blockSize,
            samples: blkSamplesPayload,
          }, { signal: ctrl.signal });
          if (ks && rawOutcome && typeof rawOutcome === "object") {
            rawOutcome = {
              ...rawOutcome,
              table: [ks.finding, ...(Array.isArray(rawOutcome.table) ? rawOutcome.table : [])],
              extraRecovered: ks.extraRecovered,
              recommendedOps: ["keystreamReuse", "sm4CtrReuse", "zucNonceReuse"],
            };
          }
        }
      }

      if (ctrl.signal.aborted) return;
      state.outcome = rawOutcome ? normalizeAuditOutcome(rawOutcome, state.tab) : buildFallbackDiagnostics();
      renderResults(state.outcome);
      const tag = selectedAttack?.label ? ` · ${selectedAttack.label}` : "";
      setRunStatus(`${Date.now() - startMs} ms${tag}`);
    } catch (err) {
      if (ctrl.signal.aborted || err?.name === "AbortError") {
        setRunStatus(tr("cancelledStatus"));
      } else {
        setRunStatus(String(err?.message || err));
      }
    } finally {
      if (activeController === ctrl) activeController = null;
      clearInterval(activeTimer);
      activeTimer = 0;
      state.running = false;
      updateRunBtn();
    }
  }

  async function onRunOrCancel() {
    if (state.running) {
      disposeCryptoAuditView();
      state.running = false;
      updateRunBtn();
      setRunStatus(tr("cancelledStatus"));
      return;
    }
    await executeAudit();
  }

  let rsaUnifiedHandle = null;
  const rsaUnifiedHost = el("div", { class: "audit-rsa-unified-host" });
  const eccBlockShell = el("div", { class: "audit-nonrsa-shell", style: "display:flex;flex-direction:column;gap:14px;" });

  function syncTabShell() {
    const isRsa = state.tab === "rsa";
    rsaUnifiedHost.hidden = !isRsa;
    eccBlockShell.hidden = isRsa;
    if (isRsa && !rsaUnifiedHandle) {
      rsaUnifiedHandle = mountUnifiedRsaWorkbench(rsaUnifiedHost, {
        embedded: true,
        initialInput: state.rawText || "",
        onSendToHome: options.onSendToHome,
        onSendToOp: options.onSendToOp,
      });
    }
  }

  function switchTab(nextTab) {
    if (state.tab === nextTab) return;
    if (state.running) onRunOrCancel();
    state.tab = nextTab;
    root.dataset.auditTab = nextTab;
    for (const [id, btn] of Object.entries(tabButtons)) {
      const on = id === nextTab;
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-selected", String(on));
    }
    syncTabShell();
    if (nextTab === "rsa") {
      enterSurface(rsaUnifiedHost, 6, { duration: 165 });
      return;
    }
    structuredTitleEl.textContent = tr(nextTab === "ecc" ? "tabEcc" : "tabBlock");
    state.activePresetId = "";
    state.outcome = null;
    renderPresets();
    renderStructuredFields();
    refreshReadiness();
    renderResults(null);
    enterSurface(structuredCard, 6, { duration: 170 });
    enterSurface(readinessBox, 4, { duration: 155 });
  }

  const pasteCard = el("section", { class: "audit-card" },
    el("div", { class: "audit-card-head" },
      el("h2", { class: "audit-card-title" }, msym("content_paste"), el("span", {}, tr("pasteHeading"))),
      pasteMetricsBadge,
    ),
    pasteArea,
    fileInput,
    el("div", { class: "audit-bar-row" },
      el("button", { type: "button", class: "audit-chip-btn", onclick: () => applySmartParse() }, msym("sync_alt"), el("span", {}, tr("parseBtn"))),
      el("button", {
        type: "button",
        class: "audit-chip-btn",
        onclick: () => { pasteArea.value = cleanSmartInput(pasteArea.value); state.rawText = pasteArea.value; updatePasteMetrics(); applySmartParse(); },
      }, msym("delete_sweep"), el("span", {}, tr("cleanBtn"))),
      el("button", { type: "button", class: "audit-chip-btn", onclick: () => fileInput.click() }, msym("upload"), el("span", {}, tr("uploadBtn"))),
      el("button", {
        type: "button",
        class: "audit-chip-btn",
        onclick: () => {
          pasteArea.value = "";
          state.rawText = "";
          state.activePresetId = "";
          state.outcome = null;
          updatePasteMetrics();
          state.rsa.groups = [{ n: "", e: "", c: "", p: "", q: "", d: "", dp: "", dq: "", phi: "", hint: "" }];
          state.ecc.pairs = [{ r: "", s: "", z: "", k: "" }];
          state.ecc.pubkey = state.ecc.privkey = state.ecc.a = state.ecc.b = state.ecc.ct = "";
          state.block.samples = [{ ct: "", pt: "" }];
          renderPresets();
          renderStructuredFields();
          refreshReadiness();
          renderResults(null);
        },
      }, msym("delete"), el("span", {}, tr("clearBtn"))),
    ),
    el("div", { class: "audit-presets-wrap" },
      el("span", { class: "audit-mini-label" }, tr("presetsLabel")),
      presetsRow,
    ),
  );

  const structuredTitleEl = el("span", {}, tr(state.tab === "rsa" ? "tabRsa" : state.tab === "ecc" ? "tabEcc" : "tabBlock"));
  const structuredCard = el("section", { class: "audit-card" },
    el("div", { class: "audit-card-head" },
      el("h2", { class: "audit-card-title" }, msym("tune"), structuredTitleEl),
      addGroupBtn,
    ),
    structuredBody,
  );

  const runBar = el("div", { class: "audit-run-bar" },
    el("div", { class: "audit-run-actions" }, runBtn),
    runStatus,
  );

  eccBlockShell.append(
    el("div", { class: "audit-grid" }, pasteCard, structuredCard),
    readinessBox,
    runBar,
    resultHost,
  );

  if (header) root.append(header);
  root.append(tabsEl, rsaUnifiedHost, eccBlockShell);

  host.replaceChildren(root);
  syncTabShell();
  if (state.tab !== "rsa") {
    renderPresets();
    renderStructuredFields();
    if (state.rawText) applySmartParse();
    else refreshReadiness();
    renderResults(null);
  }

  return {
    root,
    dispose: () => {
      try { rsaUnifiedHandle?.dispose?.(); } catch { /* ignore */ }
      rsaUnifiedHandle = null;
      disposeCryptoAuditView();
    },
    setTab: switchTab,
    getState: () => state,
  };
}
