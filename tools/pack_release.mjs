#!/usr/bin/env node
/*
 * pack_release.mjs — 发行包打包 stage / 清单校验 verify / 版本交叉校验 version。
 *
 * v0.1.4 事故背景：RAR 打包件漏了 tools/ 目录（bridge.py 的 EXE_BASE）已流出。
 * 从 v0.1.5 起打包清单定死，本脚本就是那道闸门。
 *
 * ⚠ 清单唯一事实源：agent.md §6.2「发行包白名单」表。
 *   改本文件的 INCLUDE_FILES / INCLUDE_DIRS / DIR_EXCLUDE / CHANNELS
 *   必须同步改 agent.md §6.2 那张表（反向亦然）——两边任何一边单改都是事故隐患。
 *
 * 用法：
 *   node tools/pack_release.mjs stage [--channel <渠道名>] [--out-dir <目录>] [--root <项目根>]
 *       按白名单复制到 <项目外>/_release_stage_<版本>/（或 --out-dir 指定目录），产 _manifest.txt。
 *       不做 RAR 压缩（不依赖 WinRAR/三方库）：stage 只出待打包目录，
 *       由恒烈右键打包。--channel X 时从 授权/成品授权/license.bin X 取
 *       已签产物重命名为 license.bin 放包根；不传则不带 license.bin 并提示。
 *   node tools/pack_release.mjs verify <目录> [--channel <渠道名>] [--root <项目根>]
 *       拿已解包的发行包目录逐条比对白名单（缺失/多余均 fail，exit 非 0），
 *       顺带跑包内版本号七处交叉校验 + 渠道校验（解 license.bin payload 的
 *       source 字段与 --channel 比对，防打错渠道；Web Crypto 验签）。
 *   node tools/pack_release.mjs version [--root <项目根>]
 *       对项目根跑七处版本号交叉校验。
 *   node tools/pack_release.mjs list [--channel <渠道名>] [--root <项目根>]
 *       输出展开后的白名单 JSON 数组。
 *
 * 渠道表（授权/成品授权/ 文件名 → payload.source 应含的关键字）：
 *   source 实测值见 LEGACY_SOURCE_HINTS 注释。L站版 的 source 是「LinuxDO社区（linux.do）」，
 *   含「L站」两字比对不上，必须走关键字映射，不能拿渠道名硬 contains。
 *
 * 退出码：0 = 通过；1 = 校验失败（缺失/多余/版本不一致/渠道不符）；
 *         2 = 用法/环境错误（参数错、白名单目录缺失、渠道文件缺失）。
 */
import { fileURLToPath } from "node:url";
import {
  readdirSync,
  statSync,
  existsSync,
  readFileSync,
  copyFileSync,
  mkdirSync,
  writeFileSync,
  cpSync,
} from "node:fs";
import { join, dirname, relative, resolve, sep } from "node:path";

// ---- 定位项目根。本文件路径含中文，必须 fileURLToPath 解码
// （直接取 import.meta.url 的 pathname 会留 percent-encode + 前导 /）----
const HERE = dirname(fileURLToPath(import.meta.url)); // <root>/tools
let ROOT = dirname(HERE);
const getLicenseDir = () => join(ROOT, "授权", "成品授权");

// ==================== 白名单（对齐 agent.md §6.2「发行包白名单」） ====================

// 根级单文件（✅ 必带，license.bin 除外——它按渠道动态加，见渠道扫描）
const INCLUDE_FILES = [
  "index.html",
  "minimal.html",
  "manifest.json",
  "sw.js",
  "sw-assets.js",
  "sw-packs.js",
  "README.md",
  "README_EN.md",
  "CHANGELOG.md",
  "LICENSE",
  "GenericStart.py",
  "bridge.py",
  "local_tools.py",
  "tokenizer_service.py",
  "tokenizer_runtime.py",
  "runtime_services.py",
  "bridge_cli.py",
  "HenglieICO.png",
  // 2026-09-27 恒烈指缺补录：各平台双击启动器（v0.1.8-beta 首包漏收）
  // 2026-10-11 恒烈裁定：Windows 只发 32 位一个（x86 兼容 x64/ARM64），三合一改名
  "Start-Windows.exe",
  "Start-Linux.sh",
  "Start-macOS.command",
];

// 随包离线双语使用手册白名单（仅发布构建成品，排除草稿/预览）
const REQUIRED_MANUAL_FILES = Object.freeze([
  "manual/manual.zh.html",
  "manual/manual.en.html",
]);

// 整目录递归（src 含 core/ui/i18n/plugin/main.js；public 含 fonts/th 五个 woff2
// 约 33 MB 首屏子集 + 四平面，缺一个就有豆腐块，必须全量带；tools 打包时只带
// exe/ —— bridge.py 的 EXE_BASE，v0.1.4 漏的就是它，构建脚本由 DIR_EXCLUDE 剔除；
// manual 仅随包分发 manual.zh.html / manual.en.html，由 DIR_EXCLUDE 严格收口）
const INCLUDE_DIRS = ["src", "public", "tools", "mcp", "skills", "bin", "addons", "manual"];

// 白名单目录内部的清扫（agent.md §6.2 明确排除项）。
// rel 为相对项目根的 posix 路径（目录本身也会被问询，rel 形如 "src" / ""）。
const DIR_EXCLUDE = (rel) =>
  rel === "public/license-verifier" || rel.startsWith("public/license-verifier/") ||
  rel.split("/").includes("__pycache__") || rel.endsWith(".pyc") ||
  // 工程残留防复发：.d.ts 类型标注 / .js.map sourcemap / .orig 补丁冲突
  // 残留 / .bak* 备份——运行时零引用。
  rel.endsWith(".d.ts") || rel.endsWith(".js.map") ||
  rel.endsWith(".orig") || /\.bak(-\d{8,12})?$/.test(rel) ||
  // addons 内的内部交付报告（含本机路径/代理代号/任务号）不进发行包
  (rel.startsWith("addons/") && (/\/AGENT_[^/]+\.md$/.test(rel) || /\/report-[^/]+\.md$/.test(rel))) ||
  // manual/ 仅允许随包分发双语离线手册成品，禁止草稿/预览/临时文件混入
  (rel.startsWith("manual/") && rel !== "manual" && !REQUIRED_MANUAL_FILES.includes(rel)) ||
  // tools/ 在发行包里只带 exe/（bridge.py 的 EXE_BASE，运行时必需）。
  // 构建期脚本（subset_fonts.py 字体切分 / build_bkcrack.* / gen_*.mjs /
  // pack_release.mjs 本体）只留 git 仓库供复现构建，
  // 不进成品包（2026-08-26 恒烈指出：字体切分等构建脚本不该混进发行包）。
  // 注意 rel !== "tools" —— 目录本身必须放行，否则 exe/ 整个被丢掉。
  (rel.startsWith("tools/") && rel !== "tools" && !rel.startsWith("tools/exe"));

// ==================== 渠道表（对齐 agent.md §6.1 发行口径） ====================
// 渠道泛化（2026-09-13 恒烈「我要制作更多授权文件了，可能后续不是5个了」）：
// 渠道 = 授权/成品授权/ 下「license.bin <渠道名>」文件动态扫描，不再写死渠道数——
// 新增授权文件放进去即可 --channel 打包，无需改本脚本。
// 现行 7 渠道保留 payload.source 关键字 hints（防打错渠道强校验）；未来新增渠道无 hint，
// verify 时展示 payload 来源/被授权方/自定义软件名供恒烈人工核对。
const LEGACY_SOURCE_HINTS = {
  "吾爱版": "吾爱破解",
  "看雪版": "看雪",
  "L站版": "LinuxDO",
  "CSDN版": "CSDN",
  "甘政法版": "甘政法",
  "Lovely版": "LovelyTools",
  "官方版": "恒烈的小窝",
};
function listChannels() {
  try {
    return readdirSync(getLicenseDir())
      .filter((f) => f.startsWith("license.bin ") && f.length > "license.bin ".length)
      .map((f) => f.slice("license.bin ".length))
      .sort();
  } catch { return []; }
}

// ==================== 硬编码禁止项（误配置也不能漏出去） ====================
// 白名单本身不含这些，但复制前做二次断言：展开后的清单里
// 若出现下列任何前缀或文件，说明白名单被人改坏，立即中止。
const FORBIDDEN_PREFIXES = [
  "授权/",
  "工具/",
  "资料/",
  "harmony/",
  "原生启动器/",
  "mapp/",
  "docs/images/",
  "docs/manual/",
  "progress.md",
  "agent.md",
  ".zcodeignore",
  ".zodeignore",
  "多Agent协作.md",
  "docs/introduction.md",
];
// 授权工程文件名（出现在白名单里任何位置都不行，双保险）
const FORBIDDEN_NAMES = ["private_key.enc", "keygen.mjs", "sign.mjs", "encrypt_key.mjs"];

// bridge.py 运行必需的扩展桥/CLI 文件。缺任何一个，发行包里的桥要么起不来要么降级，
// stage/verify 都必须直接报错（2026-11 修复：旧清单把 mcp/extension_* 排除了）。
const REQUIRED_RUNTIME_FILES = [
  "local_tools.py",
  "tokenizer_service.py",
  "tokenizer_runtime.py",
  "src/core/licenseVerifier.js",
  "bridge.py",
  "bridge_cli.py",
  "mcp/extension_bridge.py",
  "mcp/extension_worker.mjs",
  "mcp/worker/csp_safe_ops.json",
  "mcp/worker/cspClosure.mjs",
  "mcp/worker/extensionSafeCatalog.mjs",
  "mcp/worker/magicProfile.mjs",
];

// 打包器自身产物，verify 比对时豁免（stage 目录/发行包里合法存在，不算多余）
const SELF_ARTIFACT = "_manifest.txt";

// license.bin 内嵌公钥（与 src/core/license.js 同一把，SPKI DER base64，ECDSA P-256）
const PUBLIC_KEY_B64 =
  "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEkOkYdb4i7EAZ1KukarDW12eqfLQf1S18MlgIqVp7H7jqOJdZotjIigSMYPDtvSJdYdydRwfpFXXJ273987Ke3w==";

// ==================== 版本号七处（version / verify 共用） ====================
// [文件, 提取正则]；正则第一捕获组 = 版本号。
// 原生启动器目录不进发行包，其版本由 CMake 构建期从 src/core/version.js 动态注入，
// 同步性由构建后 ebctf-launcher --version 实测兜底；发行包内产品版本号严格校验以下七处。
const VERSION_SOURCES = [
  ["src/core/version.js", /APP_VERSION\s*=\s*"([^"]+)"/],
  ["sw.js", /APP_VERSION\s*=\s*"([^"]+)"/],
  ["index.html", /id="appVer">v([\d.]+(?:-beta\d*)?)</],
  ["minimal.html", /id="minAppVer">v([\d.]+(?:-beta\d*)?)</],
  ["README.md", /当前版本\s*\*\*v([\d.]+(?:-beta\d*)?)\*\*/],
  ["CHANGELOG.md", /^## v([\d.]+(?:-beta\d*)?)/m],
  ["mcp/README.md", /server 版本 `([\d.]+(?:-beta\d*)?)`/],
];

// ==================== 基础工具 ====================
const toPosix = (p) => p.split(sep).join("/");

function walkFiles(dir, base = dir, out = new Set()) {
  // 递归列出 dir 下全部文件的 posix 相对路径（不含目录本身）
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, base, out);
    else out.add(toPosix(relative(base, p)));
  }
  return out;
}

function readVersion(root) {
  // 七处版本号实测 → [{ file, ver } | { file, err }]；另有 allSame / value
  const rows = VERSION_SOURCES.map(([file, re]) => {
    const full = join(root, file);
    if (!existsSync(full)) return { file, err: "文件不存在" };
    const m = readFileSync(full, "utf8").match(re);
    if (!m) return { file, err: "未匹配到版本号" };
    return { file, ver: m[1] };
  });
  const vers = rows.filter((r) => r.ver).map((r) => r.ver);
  const allSame = vers.length === VERSION_SOURCES.length && new Set(vers).size === 1;
  return { rows, allSame, value: allSame ? vers[0] : null };
}

function assertRuntimeFiles(files, label) {
  const set = new Set(files);
  const missing = REQUIRED_RUNTIME_FILES.filter((f) => !set.has(f));
  if (missing.length) {
    throw new Error(`${label}缺少运行必需文件：${missing.join(", ")}`);
  }
}

function assertIncludeClean(files) {
  // 复制前二次断言：白名单展开结果里不得出现任何禁止项（忽略大小写）
  for (const f of files) {
    const fl = f.toLowerCase();
    if (FORBIDDEN_PREFIXES.some((p) => {
      const pl = p.toLowerCase();
      return pl.endsWith("/") ? fl === pl.slice(0, -1) || fl.startsWith(pl) : fl === pl;
    })) {
      throw new Error(`白名单被改坏：出现禁止项 ${f}（授权工程/内部文档永不打包）`);
    }
    if (FORBIDDEN_NAMES.some((n) => {
      const nl = n.toLowerCase();
      return fl === nl || fl.endsWith("/" + nl);
    })) {
      throw new Error(`白名单被改坏：出现授权工程文件 ${f}`);
    }
  }
}

function listIncludeFiles(channel) {
  // 展开白名单 → 排序后的 posix 相对路径数组（channel 非空时含 license.bin）
  const files = [...INCLUDE_FILES];
  for (const d of INCLUDE_DIRS) {
    const dp = join(ROOT, d);
    if (!existsSync(dp)) throw new Error(`白名单目录不存在：${d}/（清单表与实际项目不符）`);
    for (const f of walkFiles(dp)) {
      const rel = `${d}/${f}`;
      if (!DIR_EXCLUDE(rel)) files.push(rel);
    }
  }
  if (channel) files.push("license.bin");
  assertIncludeClean(files);
  assertRuntimeFiles(files, "白名单");
  return files.sort();
}

function fmtMB(bytes) {
  return (bytes / 1024 / 1024).toFixed(2) + " MB";
}

// ==================== license.bin 读取 + Web Crypto 验签 ====================
function b64urlToBuf(s) {
  let b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  return Buffer.from(b64, "base64");
}

async function readLicense(dir) {
  // 读 dir/license.bin → { missing } | { corrupt, why } | { verified, source, licensedTo }
  // 验签逻辑与 src/core/license.js 一致（ECDSA P-256 / SHA-256，对 payload 原文字节验）。
  const file = join(dir, "license.bin");
  if (!existsSync(file)) return { missing: true };
  let text;
  try {
    text = readFileSync(file, "utf8").trim();
  } catch (e) {
    return { corrupt: true, why: `读取失败：${e.message}` };
  }
  const dot = text.indexOf(".");
  if (dot < 0) return { corrupt: true, why: "非 bin 格式（无 '.' 分隔）" };
  const payloadBytes = b64urlToBuf(text.slice(0, dot));
  const sigBytes = b64urlToBuf(text.slice(dot + 1));
  try {
    const key = await crypto.subtle.importKey(
      "spki",
      Buffer.from(PUBLIC_KEY_B64, "base64"),
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    const ok = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      sigBytes,
      payloadBytes,
    );
    if (!ok) return { corrupt: true, why: "验签失败（被篡改或损坏）" };
  } catch (e) {
    return { corrupt: true, why: `验签异常：${e.message}` };
  }
  try {
    const payload = JSON.parse(payloadBytes.toString("utf8"));
    return { verified: true, source: payload.source || "", licensedTo: payload.licensedTo || null, appName: typeof payload.appName === "string" ? payload.appName : null };
  } catch (e) {
    return { corrupt: true, why: "payload JSON 解析失败" };
  }
}

// ==================== 子命令：version ====================
function cmdVersion() {
  const { rows, allSame, value } = readVersion(ROOT);
  console.log("版本号七处交叉校验（项目根）");
  for (const r of rows) {
    console.log(`  ${r.file.padEnd(22)} ${r.err ? "!! " + r.err : r.ver}`);
  }
  if (allSame) {
    console.log(`\n✓ 七处一致：${value}`);
    return 0;
  }
  console.log("\n× 七处不一致，禁止发布（改版本只动 src/core/version.js —— 同步 minimal.html/index.html/sw.js/README/CHANGELOG/mcp）");
  return 1;
}

// ==================== 子命令：stage ====================
function cmdStage(channel, outDir) {
  const ver = readVersion(ROOT);
  if (!ver.allSame) {
    console.error("× 项目根版本号七处不一致，先跑 version 子命令处理，拒绝打包：");
    for (const r of ver.rows) console.error(`    ${r.file} ${r.err ?? r.ver}`);
    return 2;
  }
  const version = ver.value;
  const outRoot = dirname(ROOT);
  const stageDir = outDir ? resolve(outDir) : join(outRoot, `_release_stage_${version}`);
  const rootNorm = resolve(ROOT);
  if (
    stageDir === rootNorm ||
    INCLUDE_DIRS.some((d) => {
      const incPath = resolve(rootNorm, d);
      return stageDir === incPath || stageDir.startsWith(incPath + sep);
    })
  ) {
    console.error(`× 非法 --out-dir（不得为项目根或白名单目录内部，防自递归复制）：${stageDir}`);
    return 2;
  }
  if (existsSync(stageDir)) {
    console.error(`× stage 目录已存在：${stageDir}`);
    console.error("  为防旧产物混入造成假「多余」，不自动覆盖。请确认后手动删除再跑。");
    return 2;
  }

  const include = listIncludeFiles(channel);
  console.log(`stage → ${stageDir}`);
  console.log(`版本 ${version}${channel ? ` / 渠道 ${channel}` : " / 无渠道（不带 license.bin）"}`);

  mkdirSync(stageDir, { recursive: true });

  // 根级单文件
  for (const f of INCLUDE_FILES) copyFileSync(join(ROOT, f), join(stageDir, f));

  // 整目录（filter 同步排除 __pycache__ / *.pyc，与 listIncludeFiles 一套规则）
  for (const d of INCLUDE_DIRS) {
    cpSync(join(ROOT, d), join(stageDir, d), {
      recursive: true,
      filter: (src) => !DIR_EXCLUDE(toPosix(relative(ROOT, src))),
    });
  }

  // 打包后复核：bridge.py 运行必需的扩展桥/CLI 文件与离线双语手册必须真实落盘，缺则直接失败。
  const missingRuntime = REQUIRED_RUNTIME_FILES.filter((f) => !existsSync(join(stageDir, f)));
  if (missingRuntime.length) {
    console.error(`× stage 缺少 bridge.py 运行必需文件：${missingRuntime.join(", ")}`);
    return 2;
  }
  const missingManual = REQUIRED_MANUAL_FILES.filter((f) => !existsSync(join(stageDir, f)) || statSync(join(stageDir, f)).size <= 0);
  if (missingManual.length) {
    console.error(`× stage 缺少离线双语使用手册：${missingManual.join(", ")}`);
    return 2;
  }

  // license.bin：按渠道取已签产物（唯一允许从 授权/ 出来的路径）
  if (channel) {
    const licenseDir = getLicenseDir();
    const src = join(licenseDir, `license.bin ${channel}`);
    if (!existsSync(src)) {
      console.error(`× 渠道授权产物缺失：${toPosix(relative(ROOT, src))}`);
      console.error(`  可用：${readdirSync(licenseDir).join(" / ")}`);
      return 2;
    }
    // 二次断言：license 来源必须在 授权/成品授权/ 之内
    const rel = toPosix(relative(ROOT, src));
    if (!rel.startsWith("授权/成品授权/")) {
      console.error(`× license 来源路径断言失败：${rel}`);
      return 2;
    }
    copyFileSync(src, join(stageDir, "license.bin"));
    console.log(`license.bin ← ${rel}（已重命名放包根）`);
  } else {
    console.log("提示：未包含 license.bin，打渠道包请加 --channel <渠道名>");
  }

  // _manifest.txt：逐文件 posix 路径 + 字节数
  const staged = [...walkFiles(stageDir)].filter((f) => f !== SELF_ARTIFACT).sort();
  const sizes = new Map();
  let total = 0;
  for (const f of staged) {
    const sz = statSync(join(stageDir, f)).size;
    sizes.set(f, sz);
    total += sz;
  }
  const lines = [
    `EBCTFCodeBox v${version} 发行包清单（stage 生成）`,
    `渠道：${channel ?? "（无，不带 license.bin）"}`,
    `生成：${new Date().toISOString()}`,
    "".padEnd(64, "-"),
    ...staged.map((f) => `${f}  ${sizes.get(f)}`),
    "".padEnd(64, "-"),
    `清单 ${staged.length} 项 / 总大小 ${total} B（${fmtMB(total)}）`,
  ];
  writeFileSync(join(stageDir, SELF_ARTIFACT), lines.join("\n") + "\n", "utf8");

  console.log(`清单 ${staged.length} 项 / 总大小 ${fmtMB(total)}`);
  console.log(`_manifest.txt 已写入（${SELF_ARTIFACT} 不计入清单项）`);
  console.log("\n下一步：右键压缩 stage 目录为 EBCTFCodeBox-v" + version +
    (channel ? `-${channel}` : "") + ".rar（本脚本不做 RAR，避免依赖 WinRAR/三方库）");
  return 0;
}

// ==================== 子命令：verify ====================
async function cmdVerify(target, channel) {
  const dir = resolve(target);
  if (!existsSync(dir)) {
    console.error(`× 目录不存在：${dir}`);
    return 2;
  }

  let failed = false;

  // ---- 1. 清单比对（白名单展开时 channel 决定 license.bin 在不在清单里；严格拦截多余 .gz）----
  const include = new Set(listIncludeFiles(channel));
  const actual = walkFiles(dir);
  const missing = [...include].filter((f) => !actual.has(f));
  const missingRuntime = REQUIRED_RUNTIME_FILES.filter((f) => !actual.has(f));
  if (missingRuntime.length) {
    failed = true;
    console.log(`× 发行包缺少 bridge.py 运行必需文件：${missingRuntime.join(", ")}`);
  }
  const missingManual = REQUIRED_MANUAL_FILES.filter((f) => !actual.has(f) || statSync(join(dir, f)).size <= 0);
  if (missingManual.length) {
    failed = true;
    console.log(`× 发行包缺少离线双语使用手册：${missingManual.join(", ")}`);
  }
  const extra = [...actual].filter((f) => !include.has(f) && f !== SELF_ARTIFACT);

  console.log(`verify ${dir}`);
  console.log(`白名单 ${include.size} 项（${channel ? "含 license.bin（渠道 " + channel + "）" : "不含 license.bin"}）`);
  if (missing.length) {
    failed = true;
    console.log(`缺失 ${missing.length} 项：`);
    for (const f of missing.slice(0, 30)) console.log(`  - ${f}`);
    if (missing.length > 30) console.log(`  … 共 ${missing.length} 项`);
  }
  if (extra.length) {
    failed = true;
    console.log(`多余 ${extra.length} 项：`);
    for (const f of extra.slice(0, 30)) console.log(`  + ${f}`);
    if (extra.length > 30) console.log(`  … 共 ${extra.length} 项`);
  }
  if (!missing.length && !extra.length) console.log("缺失 0 / 多余 0");

  // ---- 2. 包内版本号七处交叉校验（验的是流出的包，不是工作区）----
  const ver = readVersion(dir);
  if (!ver.allSame) failed = true;
  console.log(`版本号 ${VERSION_SOURCES.length} 处：${ver.rows.map((r) => r.ver ?? "?").join(" / ")} → ${ver.allSame ? "一致" : "不一致"}`);

  // ---- 3. 渠道校验（防打错渠道：payload.source 与 --channel 比对）----
  let channelStr = "未校验（未传 --channel）";
  if (channel) {
    const lic = await readLicense(dir);
    if (lic.missing) {
      failed = true;
      channelStr = `不符（包内无 license.bin，却传了 --channel ${channel}）`;
    } else if (lic.corrupt) {
      failed = true;
      channelStr = `不符（license.bin ${lic.why}）`;
    } else if (LEGACY_SOURCE_HINTS[channel] && lic.source.includes(LEGACY_SOURCE_HINTS[channel])) {
      channelStr = `${channel}（source="${lic.source}" ✓）`;
    } else if (LEGACY_SOURCE_HINTS[channel]) {
      failed = true;
      channelStr = `不符（source="${lic.source}" 不含 "${LEGACY_SOURCE_HINTS[channel]}"）`;
    } else {
      // 新渠道无 source 关键字 hint：展示 payload 供人工核对（ECDSA 签名本身防伪）
      channelStr = `${channel}（新渠道，source="${lic.source}" 授权给="${lic.licensedTo ?? "-"}"${lic.appName ? " 软件名=" + lic.appName : ""}——请人工核对）`;
    }
  } else if (actual.has("license.bin")) {
    // 无渠道模式包里却有 license.bin —— 已在上面按「多余」报过，这里补一句人话
    console.log("注意：未传 --channel 但包内有 license.bin（开发版误入？已在「多余」列出）");
  }
  console.log(`渠道 = ${channelStr}`);

  // ---- 汇总（agent.md §6.2 判据口径）----
  console.log(
    `\n清单 ${include.size} 项，缺失 ${missing.length}，多余 ${extra.length}，` +
      `版本号 ${VERSION_SOURCES.length} 处${ver.allSame ? "一致" : "不一致"}，渠道 = ${channel ? channelStr.split("（")[0] : "未校验"}`
  );
  return failed ? 1 : 0;
}

// ==================== 入口 ====================
function usage() {
  console.log(`用法：
  node tools/pack_release.mjs stage [--channel <渠道名>] [--out-dir <目录>] [--root <项目根>]
  node tools/pack_release.mjs verify <目录> [--channel <渠道名>] [--root <项目根>]
  node tools/pack_release.mjs version [--root <项目根>]
  node tools/pack_release.mjs list [--channel <渠道名>] [--root <项目根>]

渠道名（授权/成品授权/ 动态扫描）：${listChannels().join(" / ") || "（目录空）"}`);
}

const argv = process.argv.slice(2);
const cmd = argv[0];
let channel = null;
let outDir = null;
let rootOverride = null;
const rest = [];
for (let i = 1; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--channel" || a.startsWith("--channel=")) {
    channel = a.includes("=") ? a.slice("--channel=".length) : argv[++i];
    if (!channel || channel.startsWith("--")) {
      usage();
      process.exit(2);
    }
  } else if (a === "--out-dir" || a.startsWith("--out-dir=")) {
    outDir = a.includes("=") ? a.slice("--out-dir=".length) : argv[++i];
    if (!outDir || outDir.startsWith("--")) {
      usage();
      process.exit(2);
    }
  } else if (a === "--root" || a.startsWith("--root=")) {
    rootOverride = a.includes("=") ? a.slice("--root=".length) : argv[++i];
    if (!rootOverride || rootOverride.startsWith("--")) {
      usage();
      process.exit(2);
    }
  } else if (a.startsWith("--")) {
    console.error(`× 未知选项：${a}`);
    usage();
    process.exit(2);
  } else {
    rest.push(a);
  }
}
if (rootOverride) {
  ROOT = resolve(rootOverride);
}
if (outDir && cmd !== "stage") {
  console.error("× --out-dir 仅支持 stage 子命令");
  usage();
  process.exit(2);
}
if (channel && !listChannels().includes(channel)) {
  console.error(`× 未知渠道：${channel}`);
  usage();
  process.exit(2);
}

let code;
if (cmd === "stage" && rest.length === 0) code = cmdStage(channel, outDir);
else if (cmd === "verify" && rest.length === 1) code = await cmdVerify(rest[0], channel);
else if (cmd === "version" && rest.length === 0) code = cmdVersion();
else if (cmd === "list" && rest.length === 0) { console.log(JSON.stringify(listIncludeFiles(channel))); code = 0; }
else {
  usage();
  code = 2;
}
process.exit(code);
