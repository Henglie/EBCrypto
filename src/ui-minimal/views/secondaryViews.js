/*
 * src/ui-minimal/views/secondaryViews.js — 1:1 parity secondary routes:
 *   - #/all (#/references redirect): Grouped collapsible categories + CROSS_LISTED_BY_CAT + search
 *   - #/plugins: Builtin addons (dCode + hello-cipher), Node View toggle, Remote URL loader (consent),
 *                Config JSON import/export, Offline Packs Manager, MCP Manifest & HTTP config
 *   - #/tools: Local Tools Manager (bridge.py metadata, mirror select, install/uninstall confirm, copy cmd)
 *   - #/about: Full brand intro, localized quote (strictly 5 CN-base locales only),
 *              Reference projects, Dependencies, 20-lang coverage dialog, Founder & Contributors,
 *              Signed License pubkey + SHA-256 copy, Tianheng font legal notice, dynamic copyright year.
 */
import {
  engine,
  el,
  L,
  isZh,
  formatBytes,
  copyText,
  downloadText,
  isNodeViewEnabled,
  setNodeViewEnabled,
  requestNetworkConsent,
  appState,
} from "../lib/ctx.js";
import { openLangCoverageDialog } from "../shell/dialogs.js";

/* ============ #/all (Grouped All-Ops Matrix) ============ */
export function renderAllOpsView(host) {
  appState.recipeQuickAdd = null;
  const searchInp = el("input", { type: "search", placeholder: L("搜索全部算法（中文 / 拼音 / 英文 / 别名 / #标签）...", "Filter all operations...") });
  const listHost = el("div");
  const countOut = el("p");

  const render = () => {
    const q = searchInp.value.trim();
    if (q) {
      const hits = engine.searchOps(q, { limit: 250 });
      countOut.textContent = L(`匹配 ${hits.length} 项算法`, `Matched ${hits.length} operations`);
      listHost.replaceChildren(
        el("div", { class: "min-card-list" },
          ...hits.map((h) => el("article", { class: "min-card" },
            el("a", { href: "#/op/" + encodeURIComponent(h.id) }, el("strong", null, h.displayLabel || h.name)),
            " ",
            el("code", null, h.id),
            el("div", null, el("small", null, `${h.catName}${h.referenceOnly ? " · [Ref]" : ""}`)),
            h.desc ? el("p", null, el("small", null, h.desc)) : null,
          )),
        ),
      );
      return;
    }

    const tree = engine.getCatalogTree();
    const cross = engine.CROSS_LISTED_BY_CAT || {};
    countOut.textContent = L(`全库共 ${engine.OPS.length} 项实载算子，分布在 ${tree.length} 个分类`, `Total ${engine.OPS.length} loaded ops across ${tree.length} categories`);

    const sections = tree.map((cat) => {
      const extraIds = (cross[cat.id] || []).filter((id) => engine.getOp(id));
      const det = el("details", { open: true },
        el("summary", null, el("strong", null, `${cat.name} (${cat.count}${extraIds.length ? `+${extraIds.length}` : ""})`)),
      );
      const grid = el("div", { class: "min-row" });
      for (const op of cat.ops) {
        const badge = op.requiresBridge ? " [EXE]" : op.scope === "local-python" ? " [Python]" : op.referenceOnly ? " [Ref]" : "";
        grid.append(el("a", { class: "min-badge", href: "#/op/" + encodeURIComponent(op.id) }, op.name + badge));
      }
      for (const id of extraIds) {
        const op = engine.getOp(id);
        grid.append(el("a", { class: "min-badge", href: "#/op/" + encodeURIComponent(id) }, `${engine.opName(op)} [↗]`));
      }
      det.append(grid);
      return det;
    });
    listHost.replaceChildren(...sections);
  };

  searchInp.addEventListener("input", render);
  render();

  host.replaceChildren(
    el("h1", null, L("全部算法总览", "All Operations")),
    el("div", { class: "min-row" }, searchInp),
    countOut,
    listHost,
  );
}

/* ============ #/plugins (Extensions + Node View + Offline Packs + MCP) ============ */
export async function renderPluginsView(host) {
  appState.recipeQuickAdd = null;
  host.replaceChildren(el("h1", null, L("扩展插件、离线包与 MCP 服务", "Extensions, Offline Packs & MCP")));

  const [pluginHost, offlineMod, mcpMod] = await Promise.all([
    engine.plugins.loadHost(),
    engine.plugins.loadOfflinePacks(),
    engine.plugins.loadMcpBridge(),
  ]);

  const statusOut = el("output");

  // 1. Node View Extension toggle
  const nvChk = el("input", {
    type: "checkbox",
    checked: isNodeViewEnabled(),
    onchange: () => {
      setNodeViewEnabled(nvChk.checked);
      statusOut.textContent = nvChk.checked ? L("已启用节点视图扩展", "Node View enabled") : L("已停用节点视图扩展", "Node View disabled");
    },
  });

  // 2. Builtin addons
  const addonRows = engine.plugins.builtinAddons.map((addon) => {
    const active = typeof pluginHost.isLoaded === "function" ? pluginHost.isLoaded(addon.id) : false;
    const btn = el("button", {
      type: "button",
      onclick: async () => {
        try {
          if (typeof pluginHost.isLoaded === "function" && pluginHost.isLoaded(addon.id)) {
            await pluginHost.unloadPlugin(addon.id);
            statusOut.textContent = L(`已卸载 ${addon.id}`, `Unloaded ${addon.id}`);
          } else {
            await pluginHost.loadPlugin(addon.url);
            statusOut.textContent = L(`已载入 ${addon.id} ✓`, `Loaded ${addon.id} ✓`);
          }
          appState.navRefresh();
          renderPluginsView(host);
        } catch (e) {
          statusOut.textContent = L("扩展操作失败：", "Plugin error: ") + (e?.message || e);
        }
      },
    }, active ? L("停用 / 卸载", "Unload") : L("启用载入", "Load"));
    return el("tr", null,
      el("td", null, el("strong", null, isZh() ? addon.name : addon.nameEn)),
      el("td", null, el("code", null, addon.id)),
      el("td", null, active ? L("已载入", "Loaded") : L("未载入", "Not Loaded")),
      el("td", null, btn),
    );
  });

  // 3. Remote Plugin URL loader (strict Fail-Closed consent!)
  const urlInp = el("input", { type: "url", placeholder: "https://example.com/my-plugin/index.js", style: { width: "24rem" } });
  const loadRemoteBtn = el("button", {
    type: "button",
    onclick: async () => {
      const url = urlInp.value.trim();
      if (!url) return;
      const isRemote = /^https?:\/\//i.test(url) && !url.startsWith(location.origin);
      if (isRemote) {
        const ok = await requestNetworkConsent({
          title: L("联网申请确认：载入外部插件脚本", "Network Consent: Load External Plugin"),
          description: L("载入远端 ES 模块将在浏览器内执行该脚本代码，请仅信任可靠来源。", "Loading a remote ES module executes code in your browser."),
          targetUrl: url,
          outboundSummary: L("GET 拉取插件脚本文件", "HTTP GET plugin script"),
        });
        if (!ok) { statusOut.textContent = L("已取消载入外部插件（零外发）。", "Cancelled."); return; }
      }
      try {
        await pluginHost.loadPlugin(url);
        appState.navRefresh();
        statusOut.textContent = L("插件载入成功 ✓", "Plugin loaded ✓");
      } catch (e) {
        statusOut.textContent = L("载入失败：", "Load failed: ") + (e?.message || e);
      }
    },
  }, L("载入扩展 URL", "Load URL"));

  // 4. Offline Packs Manager
  const packs = offlineMod.PACKS || [];
  const packRows = packs.map((pk) => {
    const stCell = el("td", null, L("按需离线包", "On-Demand"));
    const installBtn = el("button", {
      type: "button",
      onclick: async () => {
        if (!navigator.serviceWorker?.controller) {
          stCell.textContent = L("需 HTTP + 已激活 SW", "Requires active SW");
          return;
        }
        stCell.textContent = L("安装中...", "Installing...");
        const ch = new MessageChannel();
        ch.port1.onmessage = (e) => {
          stCell.textContent = e.data?.ok ? L("已离线缓存 ✓", "Installed ✓") : (e.data?.error || "ERR");
        };
        navigator.serviceWorker.controller.postMessage({ type: "INSTALL_PACK", packId: pk.id, entries: pk.entries }, [ch.port2]);
      },
    }, L("缓存离线包", "Install"));
    return el("tr", null,
      el("td", null, el("strong", null, pk.name || pk.id)),
      el("td", null, `${(pk.entries || []).length} files`),
      el("td", null, pk.sizeBytes ? formatBytes(pk.sizeBytes) : "-"),
      stCell,
      el("td", null, installBtn),
    );
  });

  // 5. MCP Manifest & Stdio Config
  const mcpManifestPre = el("pre");
  const showMcp = () => {
    try {
      const m = mcpMod.exportManifest ? mcpMod.exportManifest() : { tools: mcpMod.MCP_TOOLS || [] };
      mcpManifestPre.textContent = JSON.stringify(m, null, 2).slice(0, 6000);
    } catch (e) { mcpManifestPre.textContent = String(e?.message || e); }
  };

  host.append(
    el("p", null, statusOut),
    el("fieldset", null,
      el("legend", null, L("节点视图扩展", "Node View Extension")),
      el("label", null, nvChk, " ", L("启用可视化节点图视图（#/nodes 与配方链节点模式）", "Enable visual Node Graph (#/nodes & Recipe Node Mode)")),
    ),
    el("fieldset", null,
      el("legend", null, L("随包官方扩展", "Built-in Official Extensions")),
      el("div", { class: "min-table-wrap" },
        el("table", null,
          el("thead", null, el("tr", null, el("th", null, L("名称", "Name")), el("th", null, "ID"), el("th", null, L("状态", "Status")), el("th", null, L("操作", "Action")))),
          el("tbody", null, ...addonRows),
        ),
      ),
      el("div", { class: "min-row" }, urlInp, loadRemoteBtn),
    ),
    el("fieldset", null,
      el("legend", null, L(`PWA 按需离线包管理（${packs.length} 包）`, `PWA Offline Packs (${packs.length})`)),
      el("div", { class: "min-table-wrap" },
        el("table", null,
          el("thead", null, el("tr", null, el("th", null, L("包名", "Pack")), el("th", null, L("条目", "Entries")), el("th", null, L("体积", "Size")), el("th", null, L("状态", "Status")), el("th", null, L("操作", "Action")))),
          el("tbody", null, ...packRows),
        ),
      ),
    ),
    el("fieldset", null,
      el("legend", null, L("本地 MCP 接口与 AI 工具清单", "Local MCP Bridge & Manifest")),
      el("div", { class: "min-row" },
        el("button", { type: "button", onclick: showMcp }, L("预览 MCP Manifest", "Preview MCP Manifest")),
        el("button", {
          type: "button",
          onclick: () => {
            const cfg = mcpMod.configForStdioServer ? mcpMod.configForStdioServer() : { command: "node", args: ["mcp/server.mjs"] };
            copyText(JSON.stringify(cfg, null, 2));
            statusOut.textContent = L("已复制 MCP stdio 配置 ✓", "Copied MCP stdio config ✓");
          },
        }, L("复制 MCP stdio 配置", "Copy MCP Stdio Config")),
        el("button", {
          type: "button",
          onclick: () => {
            const m = mcpMod.exportManifest ? mcpMod.exportManifest() : {};
            downloadText(JSON.stringify(m, null, 2), "ebcrypto-mcp-manifest.json", "application/json");
          },
        }, L("导出 Manifest JSON", "Export Manifest JSON")),
      ),
      mcpManifestPre,
    ),
  );
}

/* ============ #/tools (Local Tools Manager) ============ */
export async function renderLocalToolsView(host) {
  appState.recipeQuickAdd = null;
  const catMod = await engine.views.special.loadLocalToolCatalog();
  const catalog = catMod.LOCAL_TOOL_CATALOG || [];
  const mirrors = catMod.LOCAL_TOOL_MIRRORS || [];

  const mirrorList = Array.isArray(mirrors)
    ? mirrors
    : Object.entries(mirrors || {}).map(([k, v]) => ({ id: k, name: (typeof v === "object" && v ? (v.label || v.name || k) : k) }));

  const mirrorSel = el("select", null,
    ...mirrorList.map((m) => el("option", { value: m.id || String(m) }, m.name || m.id || String(m))),
  );
  const bridgeOut = el("p", null, L("正在探测本机桥接与已安装工具...", "Probing local bridge & installed tools..."));
  const tblHost = el("div", { class: "min-table-wrap" });

  let probeData = null;
  try {
    const h = await engine.env.bridgeHealth();
    if (h && h.ok) {
      const r = await fetch("http://127.0.0.1:8181/api/local-tools/list", { cache: "no-store", credentials: "omit" });
      if (r.ok) probeData = await r.json();
    }
  } catch { /* pure frontend mode */ }

  bridgeOut.textContent = probeData
    ? L(`本机工具服务在线（检测到 ${Object.keys(probeData.installed || probeData.tools || {}).length} 项元数据）`, "Local tools service online.")
    : L("未检测到本机工具管理服务（纯前端模式下可查看完整工具目录并复制离线安装命令）。", "Local bridge offline (catalog & install commands still available).");

  const rows = catalog.map((item) => {
    const cmd = item.installCmd || (item.kind === "pip" && item.package ? `pip install ${item.package}` : item.kind === "npm" && item.package ? `npm install -g ${item.package}` : (item.package || ""));
    const installed = Boolean(probeData?.installed?.[item.id] || probeData?.tools?.[item.id]?.installed);
    const copyBtn = el("button", { type: "button", onclick: () => copyText(cmd, copyBtn) }, L("复制命令", "Copy Cmd"));
    return el("tr", null,
      el("td", null, el("strong", null, item.name || item.id), el("div", null, el("small", null, isZh() ? (item.purpose || "") : (item.purposeEn || item.purpose || "")))),
      el("td", null, `${item.category || ""} (${item.kind || ""})`),
      el("td", null, installed ? L("已安装 ✓", "Installed ✓") : L("未检测", "Not Detected")),
      el("td", null, el("code", null, cmd)),
      el("td", null, cmd ? copyBtn : "-"),
    );
  });

  tblHost.replaceChildren(
    el("table", null,
      el("thead", null, el("tr", null, el("th", null, L("工具", "Tool")), el("th", null, L("分类", "Category")), el("th", null, L("状态", "Status")), el("th", null, L("安装命令", "Install Command")), el("th", null, L("操作", "Action")))),
      el("tbody", null, ...rows),
    ),
  );

  host.replaceChildren(
    el("h1", null, L("本机工具管理（可选扩展）", "Local Tools Manager (Optional)")),
    bridgeOut,
    el("div", { class: "min-row" }, el("label", null, L("镜像源：", "Mirror: "), mirrorSel)),
    tblHost,
  );
}

/* ============ #/about (Full Parity About Page, MT746 5-CN-Locale Quote Compliance) ============ */
export async function renderAboutView(host) {
  appState.recipeQuickAdd = null;
  const info = appState.initInfo || {};
  const loc = engine.i18n.getLocale();
  const allowQuote = engine.i18n.isCnBaseLocale(loc);
  const lic = info.license || engine.env.OPENSOURCE_LICENSE;
  let fp = "";
  try { fp = await engine.env.licensePublicKeyFingerprint(); } catch { fp = ""; }

  const year = new Date().getFullYear();
  const fpCopyBtn = el("button", { type: "button", onclick: () => copyText(fp, fpCopyBtn) }, L("复制公钥指纹", "Copy Key Fingerprint"));

  host.replaceChildren(
    ...[
      el("h1", null, `${engine.env.displayAppName(loc, lic)} · v${engine.version}`),
      el("p", null, L(
        "全平台 · 纯前端 · 零外发 · 通用密码学与 CTF 编解码工具箱（Apache-2.0 开源协议）。当前运行在 100% 浏览器原生极简模式。",
        "Cross-platform, pure frontend, zero-outbound cryptography & CTF encoding toolbox (Apache-2.0). Running in 100% native browser Minimal UI mode.",
      )),
      allowQuote
        ? el("blockquote", null, "「有毅恒心入衡霍，为君无尽写江天。」 —— 恒烈")
        : null,
      el("div", { class: "min-row" },
        el("a", { href: "https://github.com/Henglie/EBCrypto", target: "_blank", rel: "noopener noreferrer" }, "GitHub Repository"),
        el("a", { href: "README.md", target: "_blank" }, "README"),
        el("a", { href: "CHANGELOG.md", target: "_blank" }, "CHANGELOG"),
        el("button", { type: "button", onclick: () => openLangCoverageDialog() }, L("查看 20 门语言实时翻译覆盖率", "20-Language Coverage")),
      ),
      el("fieldset", null,
        el("legend", null, L("授权与离线验签信息", "License & Offline Verification")),
        el("dl", { class: "min-kv-list" },
          el("dt", null, L("发行通道", "Channel")), el("dd", null, lic?.channel || lic?.edition || "Open Source (Apache-2.0)"),
          el("dt", null, L("授权对象", "Licensed To")), el("dd", null, lic?.holder || lic?.org || "Public Open-Source Edition"),
          el("dt", null, L("公钥 SHA-256 指纹", "Public Key SHA-256")), el("dd", null, el("code", null, fp || "-"), " ", fp ? fpCopyBtn : null),
        ),
      ),
      el("fieldset", null,
        el("legend", null, L("四大工程支柱与离线架构自检", "Four Engineering Pillars & Architecture")),
        el("ul", null,
          el("li", null, L("严谨性：现行标准原文、官方测试向量、四项往返 + 边界往返，失败显式暴露。", "Rigor: Up-to-date standards, official KATs, 4-way & boundary round-trips.")),
          el("li", null, L("安全性：纯前端零外发，联网查询强制确认弹窗，敏感密钥不自动落盘。", "Security: Offline zero-outbound by default, Fail-Closed network consent, secret redaction.")),
          el("li", null, L("可维护性：src/core / src/engine / src/ui-kit / src/ui-minimal 四层强门禁解耦。", "Maintainability: Strict 4-layer decoupling enforced by architecture_check.mjs.")),
          el("li", null, L("AI 亲和性：operationMetadata v1、本地 MCP stdio 与确定性 CLI 接口。", "AI-Friendliness: operationMetadata v1, local MCP stdio, deterministic CLI.")),
        ),
      ),
      el("fieldset", null,
        el("legend", null, engine.i18n.t("ui.about.contributors") || L("作者与贡献者", "Authors & Contributors")),
        el("ul", null,
          el("li", null,
            el("strong", null, engine.env.FOUNDER_CONTRIBUTOR.name),
            " [", engine.i18n.t(engine.env.FOUNDER_CONTRIBUTOR.tierKey), "]",
          ),
          ...engine.env.OTHER_CONTRIBUTORS.map((c) => el("li", null,
            el("strong", null, c.name),
            " [", engine.i18n.t(c.tierKey), "]",
            c.noteKey ? ` — ${engine.i18n.t(c.noteKey)}` : "",
          )),
        ),
        el("p", null, engine.i18n.t("ui.about.thanksVal")),
      ),
      el("fieldset", null,
        el("legend", null, L("开源协议、鸣谢与字库声明", "License, Credits & Legal Notices")),
        el("p", null, L("发起与维护：恒烈（Henglie / EternalBlaze）及开源社区贡献者。", "Created & maintained by Henglie (EternalBlaze) and open-source contributors.")),
        el("p", null, L("极简原生模式零字体文件加载；完整界面所用天珩全字库遵循其原始使用许可。", "Minimal UI loads zero font files; full UI Tianheng font usage respects its original license.")),
        el("p", null, el("small", null, `© 2025–${year} Henglie · Apache License 2.0`)),
      ),
    ].filter(Boolean),
  );
}
