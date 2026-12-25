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
  tKey,
  isZh,
  STORAGE_KEYS,
  readStorage,
  writeStorage,
  formatBytes,
  copyText,
  downloadText,
  isNodeViewEnabled,
  setNodeViewEnabled,
  requestNetworkConsent,
  appState,
  visibleCatalog, operationVisible, ctfFeaturesHidden, setCtfFeaturesHidden,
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
      const hits = engine.searchOps(q, { limit: 0 }).filter(h => operationVisible(h.op));
      countOut.textContent = L(`匹配 ${hits.length} 项算法`, `Matched ${hits.length} operations`);
      listHost.replaceChildren(
        el("div", { class: "min-card-list" },
          ...hits.map((h) => el("article", { class: "min-card" },
            el("a", { href: "#/op/" + encodeURIComponent(h.id) }, el("strong", null, h.displayLabel || h.name)),
            " ",
            el("code", null, h.id),
            el("div", null, el("small", null, `${h.catName}${h.referenceOnly ? " · [Ref]" : ""}`)),
            h.desc ? el("p", null, el("small", null, h.desc)) : null,
            el("div", { class: "min-row operation-tags", "data-op-tags": h.id },
              ...engine.operationTagItems(h.op).map((item) =>
                el("span", { class: "min-badge operation-tag", "data-tag": item.id, title: item.id }, "#" + item.label),
              ),
            ),
          )),
        ),
      );
      return;
    }

    const tree = visibleCatalog();
    const cross = engine.CROSS_LISTED_BY_CAT || {};
    let crossTotal = 0;
    for (const cat of tree) {
      crossTotal += (cross[cat.id] || []).filter((id) => operationVisible(engine.getOp(id))).length;
    }
    const visibleTotal = engine.OPS.filter(operationVisible).length;
    const displayTotal = visibleTotal + crossTotal;
    countOut.textContent = L(
      `当前显示 ${displayTotal} 条索引项（${visibleTotal} 项独立算子 + ${crossTotal} 项跨类快捷入口），分布在 ${tree.length} 个分类`,
      `Showing ${displayTotal} entries (${visibleTotal} unique ops + ${crossTotal} cross-listed) across ${tree.length} categories`,
    );

    const sections = tree.map((cat) => {
      const extraIds = (cross[cat.id] || []).filter((id) => operationVisible(engine.getOp(id)));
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

  const [pluginHost, offlineMod, mcpMod, mcpRuntime] = await Promise.all([
    engine.plugins.loadHost(),
    engine.plugins.loadOfflinePacks(),
    engine.plugins.loadMcpBridge(),
    engine.plugins.loadMcpRuntime(),
  ]);

  const statusOut = el("output");

  // 1. Node View Extension toggle
  const nvInput = el('input', { type: 'checkbox', role: 'switch', switch: true, 'data-role': 'node-view-enabled', checked: isNodeViewEnabled(),
    onchange: () => setNodeViewEnabled(nvInput.checked),
  });
  const nvControl = el('label', { class: 'min-row' }, nvInput, L('启用节点视图', 'Enable node view'));
  const hideCtfInput = el('input', { type: 'checkbox', role: 'switch', switch: true, 'data-role': 'hide-ctf', checked: ctfFeaturesHidden(),
    title: tKey('ui.ext.hideCtfHint', '屏蔽密码学的无关内容（如 文件算法、图片算法、音频算法、取证算法等等分类、图形编码查询），提供更纯粹的密码学研究面板', 'Hide unrelated file, image, audio, forensics and graphic-code features.'),
    onchange: () => setCtfFeaturesHidden(hideCtfInput.checked),
  });
  const hideCtfControl = el('label', { class: 'min-row', title: hideCtfInput.title }, hideCtfInput, L('屏蔽CTF相关功能', 'Hide CTF-related features'));

  // 2. Discover official & bundled addons (addons/official.json + directory scan + builtinAddons)
  async function discoverAddonManifests() {
    const discovered = [];
    const seen = new Set();
    const pushAddon = (item) => {
      if (!item || !item.id || seen.has(item.id)) return;
      seen.add(item.id);
      discovered.push(item);
    };
    try {
      const r = await fetch("./addons/official.json", { cache: "no-store" });
      if (r.ok) {
        const j = await r.json();
        for (const p of (j?.plugins || [])) {
          pushAddon({
            id: p.id,
            name: p.name || p.id,
            nameEn: p.nameEn || p.name || p.id,
            url: p.entry || p.url || `./addons/${p.id}/index.js`,
            desc: p.desc || "",
          });
        }
      }
    } catch { /* optional */ }
    // Scan ./addons/ index if directory listing is served locally
    try {
      const r = await fetch("./addons/", { cache: "no-store" });
      if (r.ok && /text\/html/i.test(r.headers.get("content-type") || "")) {
        const html = await r.text();
        for (const m of html.matchAll(/href=["']([A-Za-z0-9._-]+)\/["']/g)) {
          const dir = m[1];
          if (dir.startsWith(".") || seen.has(dir)) continue;
          pushAddon({ id: dir, name: dir, nameEn: dir, url: `./addons/${dir}/index.js` });
        }
      }
    } catch { /* static host without listing */ }
    for (const b of engine.plugins.builtinAddons) pushAddon(b);
    return discovered;
  }

  const officialAddons = await discoverAddonManifests();
  const addonRows = officialAddons.map((addon) => {
    const active = typeof pluginHost.isEnabled === "function" ? pluginHost.isEnabled(addon.id) : false;
    const btn = el("button", {
      type: "button",
      onclick: async () => {
        try {
          if (typeof pluginHost.isEnabled === "function" && pluginHost.isEnabled(addon.id)) {
            pluginHost.deactivate(addon.id);
            statusOut.textContent = L(`已停用 ${addon.id}`, `Deactivated ${addon.id}`);
          } else if (addon.id === "hello-cipher" || addon.builtin) {
            // Builtin example plugin path via enableBuiltin (pass full module namespace with manifest)
            const mod = await engine.plugins.loadHelloCipher();
            await pluginHost.enableBuiltin(mod);
            statusOut.textContent = L(`已载入内置示例插件 ${addon.id} ✓`, `Loaded builtin ${addon.id} ✓`);
          } else {
            await pluginHost.loadFromUrl(new URL(addon.url, document.baseURI).href);
            statusOut.textContent = L(`已载入 ${addon.id} ✓`, `Loaded ${addon.id} ✓`);
          }
          appState.navRefresh();
          renderPluginsView(host);
        } catch (e) {
          statusOut.textContent = L("扩展操作失败：", "Plugin error: ") + (e?.message || e);
        }
      },
    }, active ? L("停用", "Disable") : L("启用载入", "Enable"));
    return el("tr", null,
      el("td", null, el("strong", null, isZh() ? addon.name : (addon.nameEn || addon.name))),
      el("td", null, el("code", null, addon.id)),
      el("td", null, active ? L("已启用 ✓", "Enabled ✓") : L("未启用", "Disabled")),
      el("td", null, btn),
    );
  });

  // 2B. Installed & URL-loaded plugins (listPlugins + listPendingRemote + toggle/uninstall + export/import)
  const installedPlugins = typeof pluginHost.listPlugins === "function" ? pluginHost.listPlugins() : [];
  const pendingRemotes = typeof pluginHost.listPendingRemote === "function" ? pluginHost.listPendingRemote() : [];
  const installedRows = installedPlugins.map((pl) => el("tr", null,
    el("td", null, el("strong", null, pl.name || pl.id), pl.version ? ` v${pl.version}` : ""),
    el("td", null, el("code", null, pl.id)),
    el("td", null, el("small", null, pl.source || (pl.builtin ? "builtin" : "local"))),
    el("td", null, pl.active ? L("已激活 ✓", "Active ✓") : L("已停用", "Inactive")),
    el("td", null,
      el("div", { class: "min-row" },
        pl.active
          ? el("button", { type: "button", onclick: () => { pluginHost.deactivate(pl.id); appState.navRefresh(); renderPluginsView(host); } }, L("停用", "Deactivate"))
          : (pl.source && typeof pluginHost.loadFromUrl === "function"
              ? el("button", { type: "button", onclick: async () => { await pluginHost.loadFromUrl(pl.source, { confirmed: true }); appState.navRefresh(); renderPluginsView(host); } }, L("重新启用", "Re-enable"))
              : null),
        el("button", { type: "button", onclick: () => { pluginHost.uninstall(pl.id); appState.navRefresh(); renderPluginsView(host); } }, L("彻底卸载", "Uninstall")),
      ),
    ),
  ));

  const pendingRows = pendingRemotes.map((rem) => el("tr", null,
    el("td", null, el("strong", null, rem.name || rem.id || rem.url)),
    el("td", null, el("code", null, rem.id || "-")),
    el("td", null, el("small", null, rem.url || "")),
    el("td", null, L("待授权远端插件", "Pending Remote")),
    el("td", null,
      el("button", {
        type: "button",
        onclick: async () => {
          const ok = await requestNetworkConsent({
            title: L("联网申请确认：激活远端插件", "Network Consent: Activate Remote Plugin"),
            description: L("远端插件需经每次会话显式确认后方可拉取执行。", "Remote plugins require explicit consent per session."),
            targetUrl: rem.url,
            outboundSummary: L("GET 拉取插件脚本文件", "HTTP GET plugin script"),
          });
          if (!ok) return;
          await pluginHost.loadFromUrl(rem.url, { confirmed: true });
          appState.navRefresh();
          renderPluginsView(host);
        },
      }, L("授权并载入", "Authorize & Load")),
    ),
  ));

  // Config Export / Import
  const importCfgInp = el("input", { type: "file", accept: ".json,application/json", style: { display: "none" } });
  importCfgInp.addEventListener("change", async () => {
    const f = importCfgInp.files?.[0];
    if (!f) return;
    try {
      const cfg = JSON.parse(await f.text());
      if (typeof pluginHost.importConfig === "function") {
        await pluginHost.importConfig(cfg, {
          confirm: (url) => requestNetworkConsent({
            title: L("导入配置含远端插件", "Imported Config Contains Remote Plugin"),
            description: L("请确认是否放行从下列地址载入插件脚本。", "Confirm loading plugin script from URL below."),
            targetUrl: String(url || ""),
            outboundSummary: L("GET 拉取插件脚本", "HTTP GET plugin script"),
          }),
        });
        appState.navRefresh();
        renderPluginsView(host);
      }
    } catch (e) {
      statusOut.textContent = L("导入插件配置失败：", "Import failed: ") + (e?.message || e);
    }
    importCfgInp.value = "";
  });

  // 3. Remote Plugin URL loader (strict Fail-Closed consent!)
  const urlInp = el("input", { type: "url", placeholder: "https://example.com/my-plugin/index.js", style: { width: "24rem" } });
  const loadRemoteBtn = el("button", {
    type: "button",
    onclick: async () => {
      const url = urlInp.value.trim();
      if (!url) return;
      const isRemote = typeof pluginHost.isRemoteSource === "function"
        ? pluginHost.isRemoteSource(url)
        : (/^https?:\/\//i.test(url) && !url.startsWith(location.origin));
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
        await pluginHost.loadFromUrl(url, { confirmed: isRemote });
        appState.navRefresh();
        statusOut.textContent = L("插件载入成功 ✓", "Plugin loaded ✓");
        renderPluginsView(host);
      } catch (e) {
        statusOut.textContent = L("载入失败：", "Load failed: ") + (e?.message || e);
      }
    },
  }, L("载入扩展 URL", "Load URL"));

  // 4. Offline Packs Manager (sw.js cache-pack/uncache-pack/pack-status + pk.bytes + ebctf.offlinePacks.v1)
  const sendPackCmd = (payload, onMsg = null) => new Promise((resolve, reject) => {
    if (!navigator.serviceWorker?.controller) {
      reject(new Error(L("需 HTTP(S) + 已激活 Service Worker", "Requires active Service Worker")));
      return;
    }
    const ch = new MessageChannel();
    let settled = false;
    const finish = (fn, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ch.port1.close(); } catch { /* ignore */ }
      fn(val);
    };
    const timer = setTimeout(() => finish(reject, new Error(L("离线包操作超时", "Offline pack timeout"))), 60000);
    ch.port1.onmessage = (ev) => {
      const d = ev.data || {};
      if (typeof onMsg === "function") onMsg(d);
      if (["cache-pack-done", "cache-pack-error", "uncache-pack-done", "pack-status"].includes(d.type)) {
        finish(resolve, d);
      }
    };
    try { navigator.serviceWorker.controller.postMessage(payload, [ch.port2]); }
    catch (e) { finish(reject, e); }
  });

  const readPackState = () => {
    const raw = readStorage(STORAGE_KEYS.offlinePacks, null);
    return raw && typeof raw === "object"
      ? { installed: raw.installed || {}, errors: raw.errors || {} }
      : { installed: {}, errors: {} };
  };
  const writePackState = (st) => writeStorage(STORAGE_KEYS.offlinePacks, st);

  const packs = offlineMod.PACKS || [];
  const packState = readPackState();
  const packRows = packs.map((pk) => {
    const isInstalled = Boolean(packState.installed?.[pk.id]);
    const lastErr = packState.errors?.[pk.id]?.reason || "";
    const stCell = el("td", null, isInstalled ? L("已离线缓存 ✓", "Installed ✓") : (lastErr ? L(`失败：${lastErr}`, `Error: ${lastErr}`) : L("按需离线包", "On-Demand")));
    const installBtn = el("button", {
      type: "button",
      onclick: async () => {
        stCell.textContent = L("缓存中...", "Caching...");
        try {
          const res = await sendPackCmd(
            { type: "cache-pack", id: pk.id, entries: (pk.entries || []).map((e) => e.name) },
            (d) => {
              if (d.type === "cache-pack-progress") {
                stCell.textContent = `${d.done}/${d.total} (${formatBytes(d.bytesDone || 0)})`;
              }
            },
          );
          if (res.type === "cache-pack-done" && res.ok === true) {
            const next = offlineMod.markInstalled(readPackState(), pk.id);
            writePackState(next);
            stCell.textContent = L("已离线缓存 ✓", "Installed ✓");
          } else {
            const reason = res.reason || L("缓存未完成", "Cache incomplete");
            const next = offlineMod.markFailed(readPackState(), pk.id, reason).state;
            writePackState(next);
            stCell.textContent = L("失败：", "Failed: ") + reason;
          }
        } catch (e) {
          const reason = e?.message || String(e);
          const next = offlineMod.markFailed(readPackState(), pk.id, reason).state;
          writePackState(next);
          stCell.textContent = reason;
        }
      },
    }, L("缓存离线包", "Install"));

    const uninstallBtn = el("button", {
      type: "button",
      onclick: async () => {
        stCell.textContent = L("清理中...", "Removing...");
        try {
          const res = await sendPackCmd({ type: "uncache-pack", id: pk.id });
          if (res.type === "uncache-pack-done" && res.ok === true) {
            const st = readPackState();
            delete st.installed[pk.id];
            delete st.errors[pk.id];
            writePackState(st);
            stCell.textContent = L("已移除缓存", "Removed");
          } else {
            stCell.textContent = res.reason || "ERR";
          }
        } catch (e) { stCell.textContent = e?.message || String(e); }
      },
    }, L("移除缓存", "Uninstall"));

    const checkBtn = el("button", {
      type: "button",
      onclick: async () => {
        try {
          const res = await sendPackCmd({ type: "pack-status", id: pk.id });
          stCell.textContent = res.ok
            ? L(`已缓存 ${res.cached}/${res.total} 项`, `Cached ${res.cached}/${res.total}`)
            : (res.reason || "ERR");
        } catch (e) { stCell.textContent = e?.message || String(e); }
      },
    }, L("核验状态", "Status"));

    return el("tr", null,
      el("td", null, el("strong", null, pk.name || pk.id)),
      el("td", null, `${(pk.entries || []).length} files`),
      el("td", null, pk.bytes ? formatBytes(pk.bytes) : "-"),
      stCell,
      el("td", null, el("div", { class: "min-row" }, installBtn, uninstallBtn, checkBtn)),
    );
  });

  // 5. MCP Connected HTTP (Method 1) & Local Stdio / Manifest (Method 2) — 1:1 parity with normal UI
  let mcpSnap = null;
  let mcpTokenClear = false;
  let mcpFormHydrated = false;
  let mcpBusy = false;

  const mcpBadge = el("span", { class: "min-badge", "data-role": "mcp-runtime-badge" }, L("正在检测本地启动器状态…", "Checking local launcher status…"));
  const mcpDetail = el("div");
  const mcpMeta = el("div", { hidden: true });
  const mcpStatusBox = el("div", {
    "data-role": "mcp-runtime-status",
    "data-mcp-mode": "checking",
    "data-mcp-state": "checking",
    role: "status",
    "aria-live": "polite",
  }, el("div", { class: "min-row" }, el("strong", null, L("运行状态：", "Runtime status: ")), mcpBadge), mcpDetail, mcpMeta);

  const mcpEnabledChk = el("input", { type: "checkbox", checked: true, "data-mcp-field": "enabled" });
  const mcpHostSel = el("select", { "data-mcp-field": "host", "aria-label": "host" },
    el("option", { value: "127.0.0.1" }, L("仅本机（回环 127.0.0.1）", "Localhost only (127.0.0.1)")),
    el("option", { value: "lan" }, L("局域网 + 回环（强制 token）", "LAN + loopback (token required)")),
  );
  const mcpPortInp = el("input", {
    type: "number",
    min: "0",
    max: "65535",
    step: "1",
    value: String(mcpRuntime.MCP_HTTP_DEFAULTS.port),
    "data-mcp-field": "port",
    "aria-label": L("端口", "Port"),
    style: { width: "7rem" },
  });
  const mcpTokenInp = el("input", {
    type: "password",
    autocomplete: "off",
    placeholder: L("留空=不要求 token", "Leave blank for no token"),
    "data-mcp-field": "token",
    style: { width: "16rem" },
  });
  const mcpTokenHint = el("p", { hidden: true });
  const mcpClearTokBtn = el("button", { type: "button", hidden: true, "data-action": "clear-mcp-token" }, L("清除令牌", "Clear token"));
  const mcpGenTokBtn = el("button", { type: "button", "data-action": "gen-mcp-token" }, L("随机生成", "Generate"));
  const mcpActionOut = el("p", { role: "status", "aria-live": "polite", "data-role": "mcp-action-status" });
  const mcpEndpointInp = el("input", {
    type: "text",
    readonly: true,
    spellcheck: "false",
    dir: "ltr",
    "data-role": "mcp-endpoint-url",
    "aria-label": L("当前监听地址", "Endpoint URL"),
    style: { width: "22rem" },
  });
  const mcpCopyUrlBtn = el("button", { type: "button", "data-action": "copy-mcp-url" }, L("复制地址", "Copy URL"));
  const mcpClientPre = el("textarea", { rows: "8", readonly: true, spellcheck: "false", dir: "ltr", "data-role": "mcp-client-snippet", style: { width: "100%" } });
  const mcpCopyClientBtn = el("button", { type: "button", "data-action": "copy-mcp-client" }, L("复制客户端连接配置（mcpServers）", "Copy client config (mcpServers)"));
  const mcpCopyCcCmdBtn = el("button", { type: "button", "data-action": "copy-mcp-cc-cmd" }, L("复制 Claude Code 命令", "Copy Claude Code CLI command"));
  const mcpDraftPre = el("textarea", { rows: "9", readonly: true, spellcheck: "false", dir: "ltr", "data-role": "mcp-config-draft", style: { width: "100%" } });

  const mcpApplyBtn = el("button", { type: "button", hidden: true, "data-action": "apply-mcp-http" }, L("保存并应用", "Save & Apply"));
  const mcpRestartBtn = el("button", { type: "button", hidden: true, "data-action": "restart-mcp-http" }, L("重启服务", "Restart service"));
  const mcpRefreshBtn = el("button", { type: "button", hidden: true, "data-action": "refresh-mcp-http" }, L("刷新状态", "Refresh status"));
  const mcpCopyHttpBtn = el("button", { type: "button", "data-action": "copy-mcp-http" }, L("复制服务端配置（ebcrypto.config.json）", "Copy server config (ebcrypto.config.json)"));

  const DIR_KEY = "ebctf:mcpInstallDir";
  const mcpDirInp = el("input", {
    type: "text",
    spellcheck: "false",
    "data-role": "mcp-install-dir",
    placeholder: L("安装目录（填入即可生成可直接使用的绝对路径）", "Install directory (fills absolute path for stdio JSON)"),
    style: { width: "26rem" },
  });
  try { mcpDirInp.value = localStorage.getItem(DIR_KEY) || ""; } catch { /* ignore */ }
  const mcpStdioPre = el("textarea", { rows: "8", readonly: true, spellcheck: "false", dir: "ltr", "data-role": "mcp-stdio-preview", style: { width: "100%" } });

  const mcpTokenAction = () => {
    if (mcpTokenInp.value.length > 0) return "set";
    if (mcpSnap?.writable && mcpSnap.config?.tokenConfigured) return mcpTokenClear ? "clear" : "keep";
    return "set";
  };

  const currentMinClientParams = () => {
    const parsedPort = /^\d+$/.test(String(mcpPortInp.value).trim()) ? Number(mcpPortInp.value) : mcpRuntime.MCP_HTTP_DEFAULTS.port;
    const matchesRuntime = Boolean(
      mcpSnap?.state === "ready"
      && mcpSnap.url
      && (!mcpSnap.config || (mcpSnap.config.host === mcpHostSel.value && Number(mcpSnap.config.port) === parsedPort)),
    );
    const tokenRequired = Boolean(
      (mcpSnap?.tokenRequired && !mcpTokenClear)
      || (mcpSnap?.writable && mcpSnap.config?.tokenConfigured && !mcpTokenClear),
    );
    return {
      url: matchesRuntime ? mcpSnap.url : "",
      host: mcpHostSel.value,
      port: parsedPort,
      token: mcpTokenInp.value,
      tokenRequired,
    };
  };

  const currentMinStdioOpts = () => {
    const manualDir = mcpDirInp.value.trim();
    return {
      installDir: manualDir,
      serverPath: manualDir ? "" : (mcpSnap?.mcpServerPath || ""),
      nodeCommand: mcpSnap?.nodePath || "node",
    };
  };

  const updateMcpDraft = () => {
    const saved = Boolean(mcpSnap?.writable && mcpSnap.config?.tokenConfigured);
    mcpClearTokBtn.hidden = !saved;
    if (saved) {
      mcpClearTokBtn.textContent = mcpTokenClear ? L("保留原令牌", "Keep saved") : L("清除令牌", "Clear token");
      mcpTokenHint.hidden = false;
      mcpTokenHint.textContent = mcpTokenClear
        ? L("将在保存并应用时清除已保存令牌。", "Saved token will be cleared when you save & apply.")
        : L(`当前已配置令牌（${mcpSnap.config.tokenLength || 0} 字符）；留空保留原令牌，输入新值可替换。`, `A token is configured (${mcpSnap.config.tokenLength || 0} chars); leave blank to keep or enter a new value.`);
    } else {
      mcpTokenHint.hidden = true;
      mcpTokenHint.textContent = "";
    }
    const parsedPort = /^\d+$/.test(String(mcpPortInp.value).trim()) ? Number(mcpPortInp.value) : mcpRuntime.MCP_HTTP_DEFAULTS.port;
    const clientParams = currentMinClientParams();
    const resolvedHost = clientParams.host === "lan" ? "<LAN_IP>" : (clientParams.host === "::1" ? "[::1]" : (clientParams.host || "127.0.0.1"));
    mcpEndpointInp.value = clientParams.url || `http://${resolvedHost}:${clientParams.port}/mcp`;
    mcpClientPre.value = mcpRuntime.buildMcpClientSnippet(clientParams);
    mcpDraftPre.value = mcpRuntime.buildMcpConfigJson({
      enabled: mcpEnabledChk.checked,
      host: mcpHostSel.value,
      port: parsedPort,
      token: mcpTokenInp.value,
      workspace: mcpSnap?.config?.workspace || mcpRuntime.MCP_HTTP_DEFAULTS.workspace,
      timeoutMs: mcpSnap?.config?.timeoutMs || mcpRuntime.MCP_HTTP_DEFAULTS.timeoutMs,
      tokenKeptPlaceholder: mcpTokenAction() === "keep",
    });
    mcpStdioPre.value = JSON.stringify(mcpRuntime.buildMcpStdioConfig(currentMinStdioOpts()), null, 2);
  };

  const ensureMinLanToken = () => {
    const hasExisting = Boolean(mcpSnap?.writable && mcpSnap.config?.tokenConfigured && !mcpTokenClear);
    if (mcpHostSel.value === "lan" && !mcpTokenInp.value.trim() && !hasExisting) {
      mcpTokenClear = false;
      mcpTokenInp.value = mcpRuntime.generateMcpToken();
      updateMcpDraft();
    }
  };

  const setMcpBusy = (flag) => {
    mcpBusy = flag;
    mcpApplyBtn.disabled = flag;
    mcpRestartBtn.disabled = flag;
    mcpRefreshBtn.disabled = flag;
  };

  const renderMcpSnap = (snap, hydrate = false) => {
    mcpSnap = snap;
    const mode = snap.mode === "desktop" ? "desktop" : snap.writable ? "launcher" : "static";
    mcpStatusBox.dataset.mcpMode = mode;
    mcpStatusBox.dataset.mcpState = snap.state || mode;
    const labels = {
      ready: L("运行中", "Running"),
      starting: L("启动中…", "Starting…"),
      disabled: L("已禁用", "Disabled"),
      unavailable: L("不可用", "Unavailable"),
      stopped: L("已停止", "Stopped"),
      static: L("静态部署（只读配置）", "Static deployment (read-only config)"),
    };
    mcpBadge.textContent = labels[snap.state] || snap.state || labels.static;
    mcpApplyBtn.hidden = !snap.writable;
    mcpRestartBtn.hidden = !snap.writable;
    mcpRefreshBtn.hidden = !snap.writable;

    const parts = [];
    if (mode === "desktop") {
      parts.push(L("桌面端模式 · 服务管理见「环境」。", "Desktop mode · Manage services in Environment."));
      if (snap.url) parts.push(snap.url);
    } else if (!snap.writable) {
      parts.push(L("当前页面未连接本地启动器管理接口（若使用 Start-Windows.exe，HTTP MCP 默认已在 http://127.0.0.1:8182/mcp 启动，仅管理写接口只读）；直接复制下方「AI 客户端连接配置」即可接入。", "Not connected to local launcher API (with Start-Windows.exe, HTTP MCP still runs by default at http://127.0.0.1:8182/mcp; only the config-write API is read-only). Copy the AI client config below to connect."));
    } else {
      parts.push(L(`已连接本地启动器受控接口（${snap.launcher || "launcher"}）→ ${snap.configFile || "ebcrypto.config.json"}`, `Connected to launcher API (${snap.launcher || "launcher"}) → ${snap.configFile || "ebcrypto.config.json"}`));
      if (snap.url) parts.push(L(`当前监听地址：${snap.url}`, `Active endpoint: ${snap.url}`));
      if (snap.state === "ready") {
        parts.push(snap.tokenAuto
          ? L("认证：进程临时随机 Token", "Auth: Ephemeral auto token")
          : (snap.tokenRequired ? L("认证：Bearer Token 保护", "Auth: Bearer token required") : L("认证：无令牌（仅回环访问）", "Auth: No token (loopback only)")));
      }
      if (snap.error) parts.push(snap.error);
    }
    mcpDetail.textContent = parts.join(" · ");

    const notes = [];
    if (snap.cliNoMcp) notes.push(L("当前启动器带 --no-mcp 参数，HTTP MCP 已被启动参数禁用。", "Launcher started with --no-mcp."));
    if (snap.configError) notes.push(L(`配置文件读取错误：${snap.configError}`, `Config error: ${snap.configError}`));
    if (Array.isArray(snap.envOverrides) && snap.envOverrides.length) {
      notes.push(L(`环境变量覆盖生效（${snap.envOverrides.join(", ")}）`, `Env overrides active (${snap.envOverrides.join(", ")})`));
    }
    mcpMeta.hidden = !notes.length;
    mcpMeta.textContent = notes.join(" ");

    if (hydrate && snap.writable && snap.config) {
      mcpFormHydrated = true;
      mcpEnabledChk.checked = snap.config.enabled !== false;
      const cfgHost = snap.config.host || "127.0.0.1";
      if (![...mcpHostSel.options].some((o) => o.value === cfgHost)) {
        mcpHostSel.append(el("option", { value: cfgHost }, cfgHost));
      }
      mcpHostSel.value = cfgHost;
      mcpPortInp.value = String(snap.config.port ?? 8182);
      mcpTokenClear = false;
    }
    updateMcpDraft();
  };

  const loadMcpRuntime = async (hydrate = false) => {
    const snap = await mcpRuntime.fetchMcpRuntimeStatus();
    if (!host.isConnected) return snap;
    renderMcpSnap(snap, hydrate || !mcpFormHydrated);
    return snap;
  };

  mcpEnabledChk.addEventListener("change", updateMcpDraft);
  mcpPortInp.addEventListener("input", updateMcpDraft);
  mcpHostSel.addEventListener("change", () => { ensureMinLanToken(); updateMcpDraft(); });
  mcpTokenInp.addEventListener("input", () => { if (mcpTokenInp.value.length > 0) mcpTokenClear = false; updateMcpDraft(); });
  mcpGenTokBtn.addEventListener("click", () => { mcpTokenClear = false; mcpTokenInp.value = mcpRuntime.generateMcpToken(); updateMcpDraft(); mcpActionOut.textContent = L("已生成随机 token（尚未写入）", "Random token generated (not saved yet)"); });
  mcpClearTokBtn.addEventListener("click", () => { mcpTokenClear = !mcpTokenClear; if (mcpTokenClear) mcpTokenInp.value = ""; updateMcpDraft(); });
  mcpDirInp.addEventListener("input", () => {
    const v = mcpDirInp.value.trim();
    try {
      if (v) localStorage.setItem(DIR_KEY, v);
      else localStorage.removeItem(DIR_KEY);
    } catch { /* ignore */ }
    updateMcpDraft();
  });
  mcpCopyUrlBtn.addEventListener("click", () => {
    updateMcpDraft();
    copyText(mcpEndpointInp.value, mcpCopyUrlBtn);
    mcpActionOut.textContent = L("接入地址已复制（也支持省略 /mcp 直接填端口根路径）", "Endpoint URL copied (root URL without /mcp also works)");
  });
  mcpCopyClientBtn.addEventListener("click", () => {
    ensureMinLanToken();
    updateMcpDraft();
    copyText(mcpClientPre.value, mcpCopyClientBtn);
    mcpActionOut.textContent = L("客户端 mcpServers JSON 已复制，可直接粘贴到 Claude Code 等客户端", "Client mcpServers JSON copied — ready to paste into Claude Code or other MCP clients");
  });
  mcpCopyCcCmdBtn.addEventListener("click", () => {
    ensureMinLanToken();
    updateMcpDraft();
    copyText(mcpRuntime.buildClaudeCodeHttpCommand(currentMinClientParams()), mcpCopyCcCmdBtn);
    mcpActionOut.textContent = L("Claude Code 添加命令已复制（在终端执行即可接入）", "Claude Code add command copied (run it in your terminal)");
  });
  mcpCopyHttpBtn.addEventListener("click", () => {
    ensureMinLanToken();
    updateMcpDraft();
    copyText(mcpDraftPre.value, mcpCopyHttpBtn);
    mcpActionOut.textContent = L("服务端配置草稿已复制（请写入 ebcrypto.config.json，勿粘贴到 AI 客户端）", "Server config draft copied (save to ebcrypto.config.json; do not paste into AI clients)");
  });
  mcpApplyBtn.addEventListener("click", async () => {
    if (mcpBusy || !mcpSnap?.writable) return;
    ensureMinLanToken();
    const tokenAction = mcpTokenAction();
    const checked = mcpRuntime.validateMcpHttpForm({
      enabled: mcpEnabledChk.checked,
      host: mcpHostSel.value,
      port: Number(mcpPortInp.value),
      timeoutMs: mcpSnap?.config?.timeoutMs || 30000,
      workspace: mcpSnap?.config?.workspace || ".",
      tokenAction,
      ...(tokenAction === "set" ? { token: mcpTokenInp.value } : {}),
    });
    if (!checked.ok) {
      mcpActionOut.textContent = L(`应用配置失败：${checked.error}`, `Failed to apply: ${checked.error}`);
      return;
    }
    setMcpBusy(true);
    mcpActionOut.textContent = L("正在写入配置并重启服务…", "Saving config and restarting service…");
    try {
      const next = await mcpRuntime.saveMcpRuntimeConfig(checked.value);
      if (!host.isConnected) return;
      mcpTokenInp.value = "";
      mcpTokenClear = false;
      renderMcpSnap(next, true);
      if (next.cliNoMcp) {
        mcpActionOut.textContent = L(`配置已写入 ${next.configFile}，但启动器带 --no-mcp 参数。`, `Saved to ${next.configFile}, but --no-mcp is active.`);
      } else if (next.state === "ready") {
        mcpActionOut.textContent = L(`配置已写入并重启生效：${next.url}`, `Saved & restarted: ${next.url}`);
      } else if (next.state === "disabled") {
        mcpActionOut.textContent = L("配置已写入：HTTP MCP 服务已禁用并停止。", "Saved: HTTP MCP disabled and stopped.");
      } else {
        mcpActionOut.textContent = L(`配置已写入，但服务未能启动：${next.error || next.state}`, `Saved, but service failed to start: ${next.error || next.state}`);
      }
    } catch (e) {
      if (!host.isConnected) return;
      mcpActionOut.textContent = L(`应用配置失败：${e?.message || e}`, `Failed to apply: ${e?.message || e}`);
    } finally {
      setMcpBusy(false);
    }
  });
  mcpRestartBtn.addEventListener("click", async () => {
    if (mcpBusy || !mcpSnap?.writable) return;
    setMcpBusy(true);
    mcpActionOut.textContent = L("正在重启 HTTP MCP 服务…", "Restarting HTTP MCP service…");
    try {
      const next = await mcpRuntime.restartMcpRuntime();
      if (!host.isConnected) return;
      renderMcpSnap(next, true);
      mcpActionOut.textContent = next.state === "ready"
        ? L(`服务状态已更新：${next.url}`, `Service updated: ${next.url}`)
        : (next.state === "disabled"
          ? L("HTTP MCP 服务当前已禁用。", "HTTP MCP is disabled.")
          : L(`服务未能启动：${next.error || next.state}`, `Failed to start: ${next.error || next.state}`));
    } catch (e) {
      if (!host.isConnected) return;
      mcpActionOut.textContent = L(`重启失败：${e?.message || e}`, `Restart failed: ${e?.message || e}`);
    } finally {
      setMcpBusy(false);
    }
  });
  mcpRefreshBtn.addEventListener("click", async () => {
    if (mcpBusy) return;
    setMcpBusy(true);
    try { await loadMcpRuntime(true); } finally { setMcpBusy(false); }
  });
  updateMcpDraft();

  const manifestSnap = mcpMod.exportManifest ? mcpMod.exportManifest() : { tools: mcpMod.MCP_TOOLS || [], resources: [], stats: { ops: 0 } };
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
      nvControl,
    ),
    el('fieldset', null,
      el('legend', null, L('面板内容', 'Workspace content')), hideCtfControl,
    ),
    el("fieldset", null,
      el("legend", null, L("随包官方扩展与插件配置", "Official Addons & Plugin Config")),
      el("div", { class: "min-table-wrap" },
        el("table", null,
          el("thead", null, el("tr", null, el("th", null, L("名称", "Name")), el("th", null, "ID"), el("th", null, L("状态", "Status")), el("th", null, L("操作", "Action")))),
          el("tbody", null, ...addonRows),
        ),
      ),
      el("div", { class: "min-row" },
        urlInp,
        loadRemoteBtn,
        el("button", {
          type: "button",
          onclick: () => {
            if (typeof pluginHost.exportConfig === "function") {
              downloadText(JSON.stringify(pluginHost.exportConfig(), null, 2), "ebcrypto-plugins.json", "application/json");
            }
          },
        }, L("导出扩展配置 JSON", "Export Config")),
        el("button", { type: "button", onclick: () => importCfgInp.click() }, L("导入扩展配置", "Import Config")),
        importCfgInp,
      ),
    ),
    (installedRows.length || pendingRows.length)
      ? el("fieldset", null,
          el("legend", null, L(`已安装 / URL 载入扩展 (${installedRows.length + pendingRows.length})`, `Installed & URL Plugins (${installedRows.length + pendingRows.length})`)),
          el("div", { class: "min-table-wrap" },
            el("table", null,
              el("thead", null, el("tr", null, el("th", null, L("名称", "Name")), el("th", null, "ID"), el("th", null, L("来源", "Source")), el("th", null, L("状态", "Status")), el("th", null, L("操作", "Action")))),
              el("tbody", null, ...installedRows, ...pendingRows),
            ),
          ),
        )
      : null,
    el("fieldset", null,
      el("legend", null, L(`PWA 按需离线包管理（${packs.length} 包）`, `PWA Offline Packs (${packs.length})`)),
      el("div", { class: "min-table-wrap" },
        el("table", null,
          el("thead", null, el("tr", null, el("th", null, L("包名", "Pack")), el("th", null, L("条目", "Entries")), el("th", null, L("体积", "Size")), el("th", null, L("状态", "Status")), el("th", null, L("操作", "Action")))),
          el("tbody", null, ...packRows),
        ),
      ),
    ),
    el("fieldset", { "data-role": "mcp-method-http" },
      el("legend", null, L("方式一：连接版 MCP（HTTP 状态与配置）", "Method 1: Connected HTTP MCP")),
      mcpStatusBox,
      el("div", { class: "min-row" }, el("label", null, L("接入地址（URL） ", "Endpoint URL "), mcpEndpointInp), mcpCopyUrlBtn),
      el("p", null, el("small", null, L("推荐填完整路径 http://127.0.0.1:8182/mcp；直接填 http://127.0.0.1:8182 现已兼容（注意均为本机明文 http://，不要写成 https://）。", "Recommended: http://127.0.0.1:8182/mcp; root URL http://127.0.0.1:8182 is also accepted (plain http://, not https://)."))),
      el("p", null, el("small", null, L("AI 客户端连接配置（直接粘贴进 Claude Code .mcp.json / Cursor / Cline / Trae，注意是 http:// 不是 https://）", "AI client connection config (paste into Claude Code .mcp.json / Cursor / Cline / Trae; plain http://, not https://)"))),
      mcpClientPre,
      el("div", { class: "min-row" }, mcpCopyClientBtn, mcpCopyCcCmdBtn),
      el("div", { class: "min-row" },
        el("label", null, mcpEnabledChk, " ", L("启动 HTTP MCP", "Enable HTTP MCP")),
        el("label", null, "host ", mcpHostSel),
        el("label", null, L("端口 ", "Port "), mcpPortInp),
      ),
      el("div", { class: "min-row" },
        el("label", null, "token ", mcpTokenInp),
        mcpGenTokBtn,
        mcpClearTokBtn,
      ),
      mcpTokenHint,
      el("div", { class: "min-row" }, mcpApplyBtn, mcpRestartBtn, mcpRefreshBtn, mcpCopyHttpBtn),
      mcpActionOut,
      el("p", null, el("small", null, L("服务端配置草稿（写入工具箱根目录 ebcrypto.config.json · 请勿粘贴到 AI 客户端）", "Server config draft (save to ebcrypto.config.json in app root · do NOT paste into AI clients)"))),
      mcpDraftPre,
    ),
    el("fieldset", { "data-role": "mcp-method-stdio" },
      el("legend", null, L("方式二：描述版 MCP（本地 stdio 与工具清单）", "Method 2: Local Stdio & Manifest MCP")),
      el("p", { "data-role": "mcp-manifest-counts" },
        L(`当前共暴露 ${manifestSnap.tools?.length || 0} 个工具、${manifestSnap.resources?.length || 0} 个资源，覆盖 ${manifestSnap.stats?.ops || 0} 项可见算子。本地 stdio 无网址、离线可用、零外发。`,
          `Exposes ${manifestSnap.tools?.length || 0} tools and ${manifestSnap.resources?.length || 0} resources across ${manifestSnap.stats?.ops || 0} visible ops. Local stdio requires no URL and is zero-outbound.`)),
      el("div", { class: "min-row" }, el("label", null, L("安装目录 ", "Install dir "), mcpDirInp)),
      el("p", null, el("small", null, L("stdio 客户端配置预览（mcpServers · 需填绝对路径）", "Stdio client config preview (mcpServers · absolute path required)"))),
      mcpStdioPre,
      el("div", { class: "min-row" },
        el("button", { type: "button", onclick: showMcp }, L("预览 MCP Manifest", "Preview MCP Manifest")),
        el("button", {
          type: "button",
          "data-action": "copy-mcp-stdio",
          onclick: () => {
            updateMcpDraft();
            copyText(mcpStdioPre.value);
            statusOut.textContent = mcpRuntime.hasResolvedStdioPath(currentMinStdioOpts())
              ? L("已复制 MCP stdio 配置 ✓", "Copied MCP stdio config ✓")
              : L("stdio 配置已复制，但仍含 <PROJECT_DIR> 占位符；请填入安装目录或运行 py GenericStart.py --mcp-config", "Copied stdio config, but <PROJECT_DIR> is still a placeholder; fill in install dir or run py GenericStart.py --mcp-config");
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
  queueMicrotask(() => { loadMcpRuntime(true).catch(() => {}); });
}

/* ============ #/tools (Local Tools Manager — 1:1 parity with normal UI & local_tools.py) ============ */
export async function renderLocalToolsView(host) {
  appState.recipeQuickAdd = null;
  const catMod = await engine.views.special.loadLocalToolCatalog();
  const catalog = catMod.LOCAL_TOOL_CATALOG || [];
  const schema = catMod.LOCAL_TOOLS_SCHEMA || 1;
  const formatCmd = catMod.formatLocalToolCommand;
  const formatArgv = catMod.formatLocalToolArgv;

  const mirrorOpts = [
    ["default", L("官方源", "Official")],
    ["tuna", L("清华镜像", "TUNA mirror")],
    ["aliyun", L("阿里云镜像", "Aliyun mirror")],
    ["ustc", L("中科大镜像", "USTC mirror")],
    ["tencent", L("腾讯云镜像", "Tencent Cloud mirror")],
  ];

  let data = null;
  let dead = false;
  let seq = 0;
  let mirror = "default";
  let busy = "";
  let activeJobId = null;

  const statusOut = el("p", { role: "status", "aria-live": "polite" }, L("正在读取本机元数据…", "Reading local metadata…"));
  const countOut = el("small");
  const pySel = el("select", { "aria-label": L("Python 解释器", "Python interpreter") }, el("option", { value: "" }, L("未发现", "Not found")));
  const nodeSel = el("select", { "aria-label": L("Node 运行时", "Node runtime") }, el("option", { value: "" }, L("未发现", "Not found")));
  const scopeSel = el("select", { "aria-label": L("npm 检测范围", "npm detection scope") }, el("option", { value: "managed" }, L("应用专用目录", "App-managed directory")));
  const mirrorSel = el("select", { id: "lt-mirror", "aria-label": L("镜像源", "Mirror") }, ...mirrorOpts.map(([v, lbl]) => el("option", { value: v }, lbl)));
  const searchInp = el("input", { type: "search", placeholder: L("搜索名称、分发包、模块或用途", "Search names, distributions, modules or purpose") });
  const catSel = el("select", { "aria-label": L("分类", "Category") },
    el("option", { value: "all" }, L("全部分类", "All categories")),
    el("option", { value: "runtime" }, L("运行环境", "Runtimes")),
    el("option", { value: "crypto" }, L("密码学", "Cryptography")),
    el("option", { value: "math" }, L("数学", "Mathematics")),
    el("option", { value: "general" }, L("泛密码学 / 二进制", "General / binary")),
  );
  const levelSel = el("select", { "aria-label": L("频度", "Level") },
    el("option", { value: "any" }, L("全部频度", "All levels")),
    el("option", { value: "common" }, L("常用", "Common")),
    el("option", { value: "intermediate" }, L("中度常用", "Intermediate")),
  );
  const refreshBtn = el("button", { type: "button", onclick: () => detect(true) }, L("重新检测", "Detect again"));

  const jobTitle = el("strong");
  const jobBadge = el("span", { class: "min-badge" });
  const jobCmdCode = el("code");
  const jobLogPre = el("pre");
  const jobCancelBtn = el("button", { type: "button", hidden: true, onclick: () => cancelJob() }, L("取消任务", "Cancel job"));
  const jobCopyLogBtn = el("button", { type: "button", onclick: () => copyText(jobLogPre.textContent || "", jobCopyLogBtn) }, L("复制日志", "Copy log"));
  const jobDismissBtn = el("button", { type: "button", onclick: () => { jobBox.hidden = true; } }, L("关闭日志", "Dismiss log"));
  const jobBox = el("fieldset", { hidden: true, "data-lt-job-panel": "1" },
    el("legend", null, L("任务日志", "Job log")),
    el("div", { class: "min-row" }, jobTitle, jobBadge, jobCancelBtn, jobCopyLogBtn, jobDismissBtn),
    el("div", null, el("small", null, L("执行参数：", "Command argv: ")), jobCmdCode),
    jobLogPre,
  );
  const tblHost = el("div", { class: "min-table-wrap" });

  async function api(action, payload) {
    const { fetchLocalBridge } = await engine.env.loadBridgeTransport();
    const res = await fetchLocalBridge(`http://127.0.0.1:8181/api/local-tools/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      credentials: "omit",
    });
    const val = await res.json().catch(() => null);
    if (!res.ok || !val?.ok || val.schema !== schema) throw new Error(val?.error || `HTTP ${res.status}`);
    return val;
  }

  function setOpts(sel, pairs, selected) {
    sel.replaceChildren(...pairs.map(([v, lbl]) => el("option", { value: v }, lbl)));
    if (!pairs.length) sel.append(el("option", { value: "" }, L("未发现", "Not found")));
    sel.value = selected || "";
    sel.disabled = !pairs.length;
  }

  function isReadonlyScope() {
    const s = data?.selected?.npmScope;
    return !!data && ((s && s !== "managed") || data.install?.npm === false);
  }

  function disabledReason(item, action) {
    if (!data) return L("本地工具 API 不可用（纯静态目录模式）。", "Local tools API unavailable (static catalog mode).");
    if (item.kind === "npm") {
      if (isReadonlyScope()) return L("当前 npm 范围为只读检测，切回「应用专用目录」后可安装或卸载。", "Selected npm scope is read-only; switch to App-managed directory to install or uninstall.");
      if (!data.selected?.nodeId) return L("未检测到可用 Node / npm 运行时。", "No usable Node / npm runtime detected.");
    }
    if (item.kind === "pip") {
      if (!data.selected?.pythonId || data.pipAvailable === false || data.install?.pip === false) return L("未检测到可用 Python / pip 解释器。", "No usable Python / pip interpreter detected.");
    }
    if (action === "uninstall") return L("当前环境不支持卸载。", "Uninstall unavailable in current environment.");
    return L("本地工具 API 不可用。", "Local tools API unavailable.");
  }

  function installReady(item) {
    if (!data) return false;
    return item.kind === "pip"
      ? !!data.selected?.pythonId && data.pipAvailable !== false && data.install?.pip !== false
      : !!data.selected?.nodeId && !isReadonlyScope();
  }

  function uninstallReady(item) {
    if (!data || data.tools?.[item.id]?.status !== "installed") return false;
    return item.kind === "pip"
      ? data.install?.uninstallPip !== false && !!data.selected?.pythonId
      : data.install?.uninstallNpm !== false && !!data.selected?.nodeId && !isReadonlyScope();
  }

  function confirmNativeDialog(titleText, bodyText) {
    return new Promise((resolve) => {
      const dlg = el("dialog", null,
        el("h3", null, titleText),
        el("p", null, bodyText),
        el("div", { class: "min-row" },
          el("button", { type: "button", onclick: () => { dlg.close("cancel"); } }, L("取消", "Cancel")),
          el("button", { type: "button", onclick: () => { dlg.close("confirm"); } }, L("确认卸载", "Uninstall")),
        ),
      );
      dlg.addEventListener("close", () => {
        const ok = dlg.returnValue === "confirm";
        dlg.remove();
        resolve(ok);
      }, { once: true });
      document.body.append(dlg);
      dlg.showModal();
    });
  }

  function renderJob(item, action, st, fallbackCmd) {
    const stateName = st?.state || "running";
    jobBox.hidden = false;
    jobBox.dataset.state = stateName;
    jobTitle.textContent = `${action === "uninstall" ? L("卸载", "Uninstall") : L("安装", "Install")} · ${item.name} (${item.package})`;
    const labels = {
      running: L("运行中", "Running"),
      cancelling: L("正在取消…", "Cancelling…"),
      succeeded: L("已完成", "Succeeded"),
      cancelled: L("已取消", "Cancelled"),
      failed: L("失败", "Failed"),
    };
    jobBadge.textContent = labels[stateName] || stateName;
    jobCmdCode.textContent = st?.plan?.argv?.length ? formatArgv(st.plan.argv) : fallbackCmd;
    jobLogPre.textContent = (typeof st?.log === "string" && st.log.length)
      ? st.log
      : (stateName === "running" || stateName === "cancelling" ? L("等待命令输出…", "Waiting for command output…") : (st?.reason || ""));
    const active = stateName === "running" || stateName === "cancelling";
    jobCancelBtn.hidden = !active;
    jobCancelBtn.disabled = stateName !== "running" || !activeJobId;
    jobCancelBtn.textContent = stateName === "cancelling" ? L("正在取消…", "Cancelling…") : L("取消任务", "Cancel job");
    jobDismissBtn.hidden = active;
  }

  async function cancelJob() {
    if (!activeJobId) return;
    jobCancelBtn.disabled = true;
    jobCancelBtn.textContent = L("正在取消…", "Cancelling…");
    statusOut.textContent = L("正在取消…", "Cancelling…");
    try {
      const res = await api("cancel", { jobId: activeJobId });
      if (res?.job) {
        jobBox.dataset.state = res.job.state || "cancelling";
        jobBadge.textContent = L("正在取消…", "Cancelling…");
        if (typeof res.job.log === "string" && res.job.log.length) jobLogPre.textContent = res.job.log;
      }
    } catch (e) {
      statusOut.textContent = L("操作失败：", "Operation failed: ") + (e?.message || e);
    }
  }

  async function runJob(item, action, trigger) {
    if (busy) return;
    busy = item.id;
    trigger.disabled = true;
    const orig = trigger.textContent;
    trigger.textContent = action === "uninstall" ? L("正在卸载…", "Uninstalling…") : L("正在安装…", "Installing…");
    const targetArgs = item.kind === "pip"
      ? { pythonId: data?.selected?.pythonId }
      : { nodeId: data?.selected?.nodeId, npmScope: data?.selected?.npmScope || "managed" };
    const fallbackCmd = formatCmd(item, { action, mirror, data });
    try {
      const started = await api(action, { id: item.id, mirror, ...targetArgs });
      let st = started.job;
      activeJobId = st?.jobId || null;
      statusOut.textContent = `${action === "uninstall" ? L("正在卸载…", "Uninstalling…") : L("正在安装…", "Installing…")} ${item.package}`;
      renderJob(item, action, st, fallbackCmd);
      while (st && ["running", "cancelling"].includes(st.state)) {
        await new Promise((r) => setTimeout(r, 350));
        st = (await api("job", { jobId: st.jobId })).job;
        if (dead) return;
        renderJob(item, action, st, fallbackCmd);
      }
      activeJobId = null;
      renderJob(item, action, st, fallbackCmd);
      if (st?.state === "succeeded") {
        statusOut.textContent = action === "uninstall" ? L("卸载完成，正在刷新检测", "Uninstalled; refreshing detection") : L("安装完成，正在刷新检测", "Installed; refreshing detection");
        await detect(true, { keepStatus: true });
      } else if (st?.state === "cancelled") {
        statusOut.textContent = L("操作已取消", "Operation cancelled");
        await detect(true, { keepStatus: true });
      } else {
        throw new Error(st?.reason || L("操作失败", "Operation failed"));
      }
    } catch (e) {
      activeJobId = null;
      statusOut.textContent = `${L("操作失败", "Operation failed")}: ${e?.message || e}`;
    } finally {
      activeJobId = null;
      busy = "";
      trigger.disabled = false;
      trigger.textContent = orig;
    }
  }

  function renderTable() {
    const q = searchInp.value.trim().toLowerCase();
    const order = ["runtime", "crypto", "math", "general"];
    const levels = { common: 0, intermediate: 1 };
    const list = catalog.filter((item) =>
      (catSel.value === "all" || catSel.value === item.category)
      && (levelSel.value === "any" || levelSel.value === item.level)
      && [item.name, item.package, ...(item.modules || []), item.purpose, item.purposeEn].join(" ").toLowerCase().includes(q)
    ).sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category) || (levels[a.level] ?? 9) - (levels[b.level] ?? 9) || a.name.localeCompare(b.name));

    countOut.textContent = `${list.length} / ${catalog.length} ${L("项目", "items")}`;
    if (!list.length) {
      tblHost.replaceChildren(el("p", null, L("没有匹配项目", "No matching items")));
      return;
    }

    const rows = list.map((item) => {
      const info = data?.tools?.[item.id];
      const st = info?.status || "unknown";
      const installable = item.kind === "pip" || item.kind === "npm";
      const cmdAction = st === "installed" ? "uninstall" : "install";
      const cmd = installable ? formatCmd(item, { action: cmdAction, mirror, data }) : "";
      const stText = {
        installed: L("已安装 ✓", "Installed ✓"),
        missing: L("未发现", "Not found"),
        unavailable: L("环境不可用", "Environment unavailable"),
        error: L("检测失败", "Detection failed"),
        unknown: L("未检测", "Not detected"),
      }[st] || st;
      const copyBtn = cmd ? el("button", { type: "button", onclick: () => copyText(cmd, copyBtn) }, L("复制指令", "Copy Cmd")) : null;
      const installBtn = installable && st !== "installed"
        ? el("button", {
          type: "button",
          disabled: !installReady(item),
          title: installReady(item) ? "" : disabledReason(item, "install"),
          onclick: () => runJob(item, "install", installBtn),
        }, L("一键安装", "Install"))
        : null;
      const uninstallBtn = installable && st === "installed"
        ? el("button", {
          type: "button",
          disabled: !uninstallReady(item),
          title: uninstallReady(item) ? "" : disabledReason(item, "uninstall"),
          onclick: async () => {
            const ok = await confirmNativeDialog(
              L("确认卸载", "Confirm uninstall"),
              L(`将从本机环境移除 ${item.name}（${item.package}）。此操作会修改系统已安装的包，确定继续？`, `Remove ${item.name} (${item.package}) from the local environment?`),
            );
            if (ok && !dead) await runJob(item, "uninstall", uninstallBtn);
          },
        }, L("卸载", "Uninstall"))
        : null;
      return el("tr", { "data-tool-id": item.id, "data-state": st },
        el("td", null,
          el("strong", null, item.name || item.id),
          el("div", null, el("small", null, isZh() ? (item.purpose || "") : (item.purposeEn || item.purpose || ""))),
          info?.version ? el("div", null, el("small", null, `${L("版本", "Version")}: ${info.version}`)) : null,
        ),
        el("td", null, `${item.category || ""} (${item.kind || ""})`),
        el("td", null, stText),
        el("td", null, cmd ? el("code", null, cmd) : el("small", null, L("由系统或官网安装", "Install via OS / official site"))),
        el("td", null, el("div", { class: "min-row" },
          el("a", { href: item.url, target: "_blank", rel: "noopener noreferrer", referrerpolicy: "no-referrer" }, L("官网", "Site")),
          installBtn,
          uninstallBtn,
          copyBtn,
        )),
      );
    });

    tblHost.replaceChildren(
      el("table", null,
        el("thead", null, el("tr", null,
          el("th", null, L("工具", "Tool")),
          el("th", null, L("分类", "Category")),
          el("th", null, L("状态", "Status")),
          el("th", null, L("安装 / 卸载指令", "Install / Uninstall Command")),
          el("th", null, L("操作", "Action")),
        )),
        el("tbody", null, ...rows),
      ),
    );
  }

  async function detect(force = false, { keepStatus = false } = {}) {
    const token = ++seq;
    refreshBtn.disabled = true;
    if (!keepStatus) statusOut.textContent = L("正在读取本机元数据…", "Reading local metadata…");
    try {
      if (!data) {
        const h = await engine.env.bridgeHealth();
        if (!h?.ok) throw new Error(L("本地工具 API 不可用（纯前端静态模式）。", "Local tools API unavailable (static catalog mode)."));
      }
      const res = await api("detect", {
        refresh: force,
        ...(pySel.value ? { pythonId: pySel.value } : {}),
        ...(nodeSel.value ? { nodeId: nodeSel.value } : {}),
        ...(scopeSel.value ? { npmScope: scopeSel.value } : {}),
      });
      if (dead || token !== seq) return;
      data = res;
      if (!keepStatus) statusOut.textContent = L("本地元数据检测已完成", "Local metadata detection completed");
    } catch (e) {
      if (!dead && token === seq) {
        data = null;
        statusOut.textContent = e?.message || L("本地工具 API 不可用（纯前端静态模式）。", "Local tools API unavailable.");
      }
    } finally {
      if (!dead && token === seq) {
        refreshBtn.disabled = false;
        setOpts(pySel, data?.interpreters?.map((v) => [v.id, `${v.default ? L("默认 · ", "Default · ") : ""}${v.version} · ${v.path}`]) || [], data?.selected?.pythonId);
        setOpts(nodeSel, data?.nodes?.map((v) => [v.id, v.path]) || [], data?.selected?.nodeId);
        setOpts(scopeSel, data?.npmScopes?.map((v) => [v.id, `${v.id === "managed" ? L("应用专用目录", "App-managed directory") : L("只读检测", "Read-only inspection")} · ${v.path}`]) || [["managed", L("应用专用目录", "App-managed directory")]], data?.selected?.npmScope || "managed");
        renderTable();
      }
    }
  }

  mirrorSel.addEventListener("change", () => { mirror = mirrorSel.value || "default"; renderTable(); });
  searchInp.addEventListener("input", renderTable);
  catSel.addEventListener("change", renderTable);
  levelSel.addEventListener("change", renderTable);
  pySel.addEventListener("change", () => detect(true));
  nodeSel.addEventListener("change", () => detect(true));
  scopeSel.addEventListener("change", () => detect(true));

  const obs = new MutationObserver(() => { if (!tblHost.isConnected) { dead = true; obs.disconnect(); } });
  obs.observe(host, { childList: true });

  host.replaceChildren(
    el("h1", null, L("本机环境工具管理", "Local Environment Tools")),
    el("p", null, el("small", null, L("检测只读取本机元数据，不导入第三方模块、不联网；安装与卸载使用固定分发包目录。", "Detection reads local metadata only without importing third-party modules or using the network."))),
    el("div", { class: "min-row" }, statusOut, countOut, refreshBtn),
    jobBox,
    el("div", { class: "min-row" },
      el("label", null, L("Python：", "Python: "), pySel),
      el("label", null, L("Node：", "Node: "), nodeSel),
      el("label", null, L("npm 范围：", "npm scope: "), scopeSel),
      el("label", null, L("镜像源：", "Mirror: "), mirrorSel),
    ),
    el("div", { class: "min-row" }, searchInp, catSel, levelSel),
    tblHost,
  );
  renderTable();
  await detect(false);
}

/* ============ #/about (Full Parity About Page, 5-CN-Locale Quote Compliance) ============ */
export async function renderAboutView(host) {
  appState.recipeQuickAdd = null;
  const info = appState.initInfo || {};
  const loc = engine.i18n.getLocale();
  const allowQuote = typeof engine.env.showLocalQuote === "function"
    ? engine.env.showLocalQuote(loc)
    : engine.i18n.isCnBaseLocale(loc);
  const lic = info.license || engine.env.OPENSOURCE_LICENSE;
  let fp = "";
  try { fp = await engine.env.licensePublicKeyFingerprint(); } catch { fp = ""; }

  const year = new Date().getFullYear();
  const fpCopyBtn = el("button", { type: "button", onclick: () => copyText(fp, fpCopyBtn) }, L("复制公钥指纹", "Copy Key Fingerprint"));
  const quoteObj = engine.env.LOCAL_QUOTE || null;

  host.replaceChildren(
    ...[
      el("h1", null, `${engine.env.displayAppName(loc, lic)} · v${engine.version}`),
      el("p", null, L(
        "全平台 · 纯前端 · 零外发 · 通用密码学与 CTF 编解码工具箱（Apache-2.0 开源协议）。当前运行在 100% 浏览器原生极简模式。",
        "Cross-platform, pure frontend, zero-outbound cryptography & CTF encoding toolbox (Apache-2.0). Running in 100% native browser Minimal UI mode.",
      )),
      allowQuote && quoteObj
        ? el("blockquote", null,
            el("p", null, quoteObj.text),
            el("footer", null, el("small", null, quoteObj.attribution)),
          )
        : null,
      el("div", { class: "min-row" },
        el("a", {
          id: "minAboutManualLink",
          "data-role": "offline-manual-link",
          href: isZh() ? "manual/manual.zh.html" : "manual/manual.en.html",
          target: "_blank",
          rel: "noopener noreferrer",
          title: tKey(
            "ui.about.manualBtnTip",
            "在新标签页打开随包离线双语 Wiki 使用手册（含全量算子参考，零外发）",
            "Open the bundled offline bilingual Wiki manual in a new tab (complete op reference, zero outbound)",
          ),
        }, tKey("ui.about.manualBtn", "离线使用手册", "Offline User Manual")),
        el("a", { href: "https://github.com/Henglie/EBCrypto", target: "_blank", rel: "noopener noreferrer" }, "GitHub Repository"),
        el("a", { href: "README.md", target: "_blank" }, "README"),
        el("a", { href: "CHANGELOG.md", target: "_blank" }, "CHANGELOG"),
        el("button", { type: "button", onclick: () => openLangCoverageDialog() }, L("查看 20 门语言实时翻译覆盖率", "20-Language Coverage")),
      ),
      el("fieldset", null,
        el("legend", null, L("授权与离线验签信息", "License & Offline Verification")),
        el("dl", { class: "min-kv-list" },
          el("dt", null, L("授权来源", "Source")), el("dd", null, lic?.source === "opensource" ? L("开源社区版 (Apache-2.0)", "Open Source (Apache-2.0)") : (lic?.source || "opensource")),
          el("dt", null, L("验签状态", "Verified")), el("dd", null, lic?.verified ? L("已通过离线 ECDSA P-256 验签 ✓", "Verified (Offline ECDSA P-256) ✓") : L("公开开源版本（无私有授权文件）", "Public Open-Source Build")),
          el("dt", null, L("授权对象", "Licensed To")), el("dd", null, lic?.licensedTo || L("公共开源社区", "Public Open-Source Community")),
          lic?.issuedAt ? el("dt", null, L("签发时间", "Issued At")) : null,
          lic?.issuedAt ? el("dd", null, String(lic.issuedAt)) : null,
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
