/*
 * src/ui-minimal/shell/dialogs.js — Native <dialog> modals mirroring Normal Edition:
 *   1. Env Dialog (bridge/OS/browser, #/tools & #/plugins links, Global Enhanced Randomness,
 *      Op Layout adaptive/traditional, Clear Drafts, Hard Reset, Switch to Full UI)
 *   2. Decode Strength Dialog (Text & File scopes, level 1–5, custom ops, brute, profiles)
 *   3. Target Regex Editor Dialog (preset flag chips + custom regex patterns)
 *   4. Multi-File / Folder Batch Dialog (up to 500 files, cancel, ZIP export)
 *   5. Custom Impl Editor Dialog (per-op sandbox editor, reference source, enable/save/reset)
 *   6. Cipher Step Trace Dialog (SM4 32-round & AES-128/192/256 FIPS-197 round states)
 *   7. Expand Editor Dialog (large native textarea editor for any IO / param)
 *   8. Home Pins Dialog & 20-Language Coverage Dialog
 */
import {
  engine,
  el,
  L,
  tKey,
  isZh,
  DEFAULT_HOME_PINS,
  HOME_PIN_VIEWS,
  loadHomePins,
  saveHomePins,
  copyText,
  downloadBytes,
  downloadText,
  getOpLayoutMode,
  setOpLayoutMode,
  getReduceMotion,
  setReduceMotion,
  clearAllDrafts,
  requestNetworkConsent,
  openModal,
  appState,
  operationVisible, routeVisible,
} from "../lib/ctx.js";
import { renderCsvBatchSection } from "../components/specialEditors.js";

/* ============ 1. Environment Dialog (mirrors src/ui/envPanel.js) ============ */
function mountDesktopRuntime(runtime, bridge, mcp, diagnostics, close) {
  const labels = runtime.desktopRuntimeText(isZh());
  const path = el("p", null);
  const version = el("p", null);
  const port = el("input", { type: "number", min: 1, max: 65535, value: "8181", "aria-label": labels.port });
  const controls = [];
  let bridgeRunning = false;
  let pending = false;
  bridge.textContent = labels.mode;
  bridge.dataset.role = "desktop-mode";
  mcp.setAttribute("role", "status");
  const toggleBridge = button("bridge_start");
  async function run(action) {
    if (pending) return;
    const n = action.endsWith("_port") ? Number(port.value) : null;
    if (n !== null && (!Number.isInteger(n) || n < 1 || n > 65535)) {
      mcp.textContent = labels.invalid;
      return;
    }
    pending = true;
    controls.forEach(b => { b.disabled = true; });
    mcp.textContent = labels.checking;
    try {
      if (action === "workspace") { close(); return; }
      const snapshot = await runtime.desktopRuntimeAction(action, n);
      if (!snapshot?.mode || !mcp.isConnected) return;
      const info = runtime.describeDesktopRuntime(snapshot, labels);
      path.textContent = `${labels.data}: ${info.dataRoot}`;
      version.textContent = info.hostVersion;
      mcp.replaceChildren(...info.lines.map(line => el("span", { class: "min-row" }, line)));
      if (info.bridgePort && (action === "bridge_start" || action === "restart" || action === "status" && !bridgeRunning && port.value === "8181")) port.value = info.bridgePort;
      bridgeRunning = info.bridgeRunning;
      toggleBridge.textContent = bridgeRunning ? labels.bridge_stop : labels.bridge_start;
    } catch (error) {
      if (mcp.isConnected) mcp.textContent = `${labels.error}: ${error?.message || error}`;
    } finally {
      pending = false;
      controls.forEach(b => { b.disabled = false; });
    }
  }
  function button(action) {
    const b = el("button", { type: "button", "data-runtime-action": action,
      onclick: () => run(action === "bridge_start" && bridgeRunning ? "bridge_stop" : action) }, labels[action]);
    controls.push(b);
    return b;
  }
  const controlsBlock = el("div", { "data-role": "desktop-runtime" },
    el("div", { class: "min-row" }, button("status"), button("restart"), button("stop"), toggleBridge),
    el("details", null, el("summary", null, labels.details), version, path, diagnostics,
      el("div", { class: "min-row" }, port, button("inspect_port"), button("release_port")),
      el("div", { class: "min-row" }, button("workspace"), button("cleanup"), button("exit"))));
  mcp.classList.add("min-desktop-status");
  mcp.after(controlsBlock);
  void run("status");
}

export function openEnvDialog() {
  openModal(L("环境与系统设置", "Environment & Settings"), (body, close) => {
    // 1. UI Switch
    const hash = location.hash && location.hash.startsWith("#/") ? location.hash : "#/home";
    body.append(
      el("fieldset", null,
        el("legend", null, L("界面模式", "UI Mode")),
        el("p", null, L(
          "当前运行在极简原生模式（100% 浏览器原生控件、零主题、零字体依赖，排版、操作逻辑与全部功能与完整版一致）。",
          "Currently running in Ultra-Minimal Native Mode (100% native controls, zero theme/fonts, full feature parity).",
        )),
        el("div", { class: "min-row" },
          el("a", { href: "index.html" + hash }, L("切换到完整界面（Telegram 风格动效 + 主题）", "Switch to Full UI (Themes & Motion)")),
          el("a", { href: "#/tools", onclick: () => close() }, L("本机工具管理 (#/tools)", "Local Tools (#/tools)")),
          el("a", { href: "#/plugins", onclick: () => close() }, L("扩展与离线包 (#/plugins)", "Extensions & Offline Packs")),
          el("a", {
            id: "minEnvManualLink",
            "data-role": "offline-manual-link",
            href: isZh() ? "manual/manual.zh.html" : "manual/manual.en.html",
            target: "_blank",
            rel: "noopener noreferrer",
            title: tKey(
              "ui.env.manualHint",
              "按当前界面语言打开随包离线双语 Wiki 手册（支持中/英互切、全文检索与无网直开）",
              "Open the bundled offline bilingual Wiki manual for the active language (zh/en switch, full search, works offline)",
            ),
            onclick: () => close(),
          }, tKey("ui.env.manualTitle", "打开离线使用手册", "Open Offline User Manual")),
        ),
      ),
    );

    // 2. Local Runtime, Bridge & HTTP MCP Detection
    const bridgeStatus = el("p", null, L("正在检测本机桥接服务...", "Checking local bridge..."));
    const mcpStatus = el("p", null, L("正在检测本机 HTTP MCP 运行态...", "Checking local HTTP MCP runtime..."));
    const diagnostics = el("dl", { class: "min-kv-list" },
          el("dt", null, L("版本号", "Version")), el("dd", null, "v" + engine.version),
          el("dt", null, L("算法实载", "Loaded Ops")), el("dd", null, `${engine.OPS.length} (${engine.CATEGORIES.length} ${L("分类", "categories")})`),
          el("dt", null, L("用户代理", "User Agent")), el("dd", null, navigator.userAgent),
          el("dt", null, L("WebCrypto", "WebCrypto")), el("dd", null, globalThis.crypto?.getRandomValues ? "OK" : "Unavailable"),
          el("dt", null, L("Service Worker", "Service Worker")), el("dd", null, "serviceWorker" in navigator ? (navigator.serviceWorker.controller ? L("已激活", "Active") : L("支持（待激活）", "Supported")) : L("不支持", "Unsupported")),
    );
    body.append(
      el("fieldset", null, el("legend", null, L("运行环境检测", "Runtime Detection")), diagnostics, bridgeStatus, mcpStatus),
    );
    engine.plugins.loadMcpRuntime().then(async (runtime) => {
      if (!mcpStatus.isConnected) return;
      if (runtime.isDesktopRuntime()) {
        mountDesktopRuntime(runtime, bridgeStatus, mcpStatus, diagnostics, close);
        return;
      }
      engine.env.bridgeHealth().then((h) => {
        if (!bridgeStatus.isConnected) return;
        bridgeStatus.textContent = h && h.ok
          ? L("本机桥接已连接（EXE/Python/分词器可用）", "Local bridge connected (EXE/Python/Tokenizer ready)")
          : L("纯前端离线模式（未检测到本机桥接；全部纯前端算子正常运行）", "Pure frontend offline mode (no local bridge detected; all JS/WASM ops available).");
      }).catch(() => {
        if (bridgeStatus.isConnected) bridgeStatus.textContent = L("纯前端离线模式", "Pure frontend offline mode");
      });
      const snap = await runtime.fetchMcpRuntimeStatus();
      if (!mcpStatus.isConnected) return;
      if (snap && snap.writable) {
        mcpStatus.textContent = L(
          `HTTP MCP 运行态：${snap.state}${snap.url ? ` (${snap.url})` : ""}`,
          `HTTP MCP Runtime: ${snap.state}${snap.url ? ` (${snap.url})` : ""}`,
        );
      } else {
        mcpStatus.textContent = L(
          "HTTP MCP：静态部署模式（使用本机启动器或 node mcp/http-server.mjs 可启用热管态）",
          "HTTP MCP: static mode (launch via local launcher or node mcp/http-server.mjs for live control)",
        );
      }
    }).catch(() => {
      if (mcpStatus.isConnected) mcpStatus.textContent = L("HTTP MCP：静态模式", "HTTP MCP: static mode");
    });

    // 3. Op Layout Preference & Reduced Motion
    const curLayout = getOpLayoutMode();
    const layoutSel = el("select", {
      onchange: () => {
        setOpLayoutMode(layoutSel.value);
        appState.routeRefresh();
      },
    },
      el("option", { value: "adaptive", selected: curLayout === "adaptive" }, L("自适配分栏（左参数 / 右输入输出，默认）", "Adaptive Split (Left Config / Right IO, default)")),
      el("option", { value: "traditional", selected: curLayout === "traditional" }, L("传统单栏（上参数 / 下输入输出）", "Traditional Stack (Config Above IO)")),
    );
    const motionChk = el("input", {
      type: "checkbox",
      checked: getReduceMotion(),
      onchange: () => setReduceMotion(motionChk.checked),
    });
    body.append(
      el("fieldset", null,
        el("legend", null, L("工作台排版与无障碍", "Workbench Layout & Accessibility")),
        el("div", { class: "min-row" }, el("label", null, L("算法页布局：", "Operation Page Layout: "), layoutSel)),
        el("div", { class: "min-row" }, el("label", null, motionChk, " ", L("减弱动效 / 减少滚动动画 (html.reduce-motion)", "Reduce motion (html.reduce-motion)"))),
      ),
    );

    // 4. Global Enhanced Randomness (randSource)
    const randCfg = engine.rand.getRandConfig();
    const randSel = el("select", { id: "minRandModeSel" });
    const randModes = [
      { id: "system", label: L("系统随机 CSPRNG（默认，纯离线）", "System CSPRNG (default, offline)") },
      { id: "mixed", label: L("混合增强：系统随机 + 自定义种子（纯离线）", "Mixed: System + Custom Seed (offline)") },
      { id: "custom", label: L("确定性种子：仅自定义种子（教学/复现）", "Custom Deterministic Seed (reproducible)") },
      { id: "server", label: L("服务器熵源混合（需确认）", "Server Entropy Mixing (requires consent)") },
    ];
    for (const m of randModes) {
      randSel.append(el("option", { value: m.id, selected: randCfg.mode === m.id }, m.label));
    }
    const seedInp = el("input", {
      type: "text",
      id: "minRandSeedInp",
      value: randCfg.seed || "",
      placeholder: L("自定义种子（mixed/custom 档生效）", "Custom seed (for mixed/custom modes)"),
    });
    const mouseAuxChk = el("input", { type: "checkbox", id: "minRandMouseAux", checked: Boolean(randCfg.mouseOn) });
    const randNote = el("small", null, L("全部随机算子统一经由 randSource.randomBytes 取熵。", "All random ops route through randSource.randomBytes."));
    const applyRandCfg = async () => {
      const nextMode = randSel.value;
      if (nextMode === "server") {
        const ok = await requestNetworkConsent({
          title: L("确认启用外部熵源混合", "Confirm External Entropy Source"),
          description: L("启用外部熵源将向本机桥接或远端熵信标请求随机字节以与本地 CSPRNG 异或混合。", "Enabling server entropy requests random bytes from the local bridge or beacon to XOR with local CSPRNG."),
          targetUrl: "Local Bridge / Beacon Endpoint",
          outboundSummary: L("随机字节请求（不含任何用户输入/密钥）", "Random byte request (no user input or keys)"),
        });
        if (!ok) {
          randSel.value = engine.rand.getRandConfig().mode;
          return;
        }
        try { await engine.rand.warmupServer(); } catch { /* ignore */ }
      }
      engine.rand.setRandConfig({ mode: nextMode, seed: seedInp.value, mouseOn: mouseAuxChk.checked });
      randNote.textContent = L(`已切换为：${nextMode}`, `Switched to: ${nextMode}`);
    };
    randSel.addEventListener("change", applyRandCfg);
    seedInp.addEventListener("change", applyRandCfg);
    mouseAuxChk.addEventListener("change", applyRandCfg);
    body.append(
      el("fieldset", null,
        el("legend", null, L("全局增强随机性（RAND_OPS）", "Global Enhanced Randomness")),
        el("label", null, L("随机源模式：", "Entropy Mode: "), randSel),
        el("div", { class: "min-row" }, el("label", null, L("自定义种子：", "Custom Seed: "), seedInp)),
        el("label", null, mouseAuxChk, " ", L("启用鼠标熵辅助混入", "Mix mouse movement entropy")),
        el("div", null, randNote),
      ),
    );

    // 5. Maintenance: Clear Drafts & Hard Reset
    const maintMsg = el("output");
    body.append(
      el("fieldset", null,
        el("legend", null, L("草稿与缓存维护", "Drafts & Maintenance")),
        el("div", { class: "min-row" },
          el("button", {
            type: "button",
            onclick: () => {
              const n = clearAllDrafts();
              maintMsg.textContent = L(`已清空 ${n} 条本地输入输出草稿。`, `Cleared ${n} local workspace drafts.`);
            },
          }, L("清空全部输入输出草稿", "Clear All Workspace Drafts")),
          el("button", {
            type: "button",
            onclick: async () => {
              if (!window.confirm(L(
                "确定彻底重置全部本地数据（localStorage / sessionStorage / IndexedDB / CacheStorage / Service Worker）？不影响算法本体。",
                "Hard reset all local data (localStorage, sessionStorage, IndexedDB, CacheStorage, Service Workers)?",
              ))) return;
              maintMsg.textContent = L("正在清理本地存储与离线缓存...", "Clearing local storage and offline caches...");
              try { localStorage.clear(); } catch { /* ignore */ }
              try { sessionStorage.clear(); } catch { /* ignore */ }
              try {
                if (typeof indexedDB !== "undefined" && typeof indexedDB.databases === "function") {
                  const dbs = await indexedDB.databases();
                  await Promise.allSettled((dbs || []).filter((d) => d?.name).map((d) => new Promise((res) => {
                    const req = indexedDB.deleteDatabase(d.name);
                    req.onsuccess = req.onerror = req.onblocked = () => res();
                  })));
                }
              } catch { /* ignore */ }
              try {
                if (typeof caches !== "undefined" && typeof caches.keys === "function") {
                  const keys = await caches.keys();
                  await Promise.allSettled(keys.map((k) => caches.delete(k)));
                }
              } catch { /* ignore */ }
              try {
                if ("serviceWorker" in navigator) {
                  const regs = await navigator.serviceWorker.getRegistrations();
                  await Promise.allSettled(regs.map((r) => r.unregister()));
                }
              } catch { /* ignore */ }
              location.reload();
            },
          }, L("彻底重置全部本地数据与缓存", "Hard Reset All Data & Caches")),
        ),
        maintMsg,
      ),
    );
  });
}

/* ============ 2. Decode Strength Modal (mirrors src/ui/decodeStrength.js) ============ */
export function openDecodeStrengthDialog(onApply) {
  openModal(L("解码强度与范围配置", "Decode Strength & Scope Configuration"), (body, close) => {
    const bundle = engine.smart.normalizeScopeBundle({
      text: engine.smart.loadLastConfig("text"),
      file: engine.smart.loadLastConfig("file"),
    });
    let activeScope = "text";

    const tabBar = el("div", { class: "min-tabs" });
    const panelHost = el("div");
    const statusOut = el("output");

    const renderScope = () => {
      tabBar.replaceChildren(
        el("button", {
          type: "button",
          "aria-selected": String(activeScope === "text"),
          onclick: () => { activeScope = "text"; renderScope(); },
        }, L("文本模式配置", "Text Scope")),
        el("button", {
          type: "button",
          "aria-selected": String(activeScope === "file"),
          onclick: () => { activeScope = "file"; renderScope(); },
        }, L("文件模式配置", "File Scope")),
      );

      const cfg = bundle[activeScope] || engine.smart.defaultScopeConfig(activeScope);
      bundle[activeScope] = cfg;

      const levels = Array.isArray(engine.smart.STRENGTH_LEVELS) && engine.smart.STRENGTH_LEVELS.length
        ? [...engine.smart.STRENGTH_LEVELS, "custom"]
        : ["fast", "normal", "enhanced", "extreme", "max", "custom"];
      const levelSel = el("select", {
        onchange: () => {
          cfg.level = levelSel.value;
          if (cfg.level !== "custom") {
            const preset = engine.smart.STRENGTH_PRESETS?.[cfg.level];
            if (preset?.magic?.maxDepth) cfg.depth = preset.magic.maxDepth;
            cfg.customIds = [];
          }
          renderScope();
        },
      }, ...levels.map((lv) => {
        const val = typeof lv === "object" ? lv.id : lv;
        const lbl = typeof lv === "object" ? (lv.label || lv.name || lv.id) : String(lv);
        return el("option", { value: String(val), selected: String(cfg.level) === String(val) }, lbl);
      }));

      const depthInp = el("input", {
        type: "number",
        min: "1",
        max: "3",
        value: String(cfg.depth || 1),
        onchange: () => { cfg.depth = Math.max(1, Math.min(3, Number(depthInp.value) || 1)); },
      });

      const bruteChk = el("input", {
        type: "checkbox",
        checked: Array.isArray(cfg.bruteIds) && cfg.bruteIds.length > 0,
        onchange: () => {
          cfg.bruteIds = bruteChk.checked
            ? (engine.smart.BRUTE_OPS || []).slice()
            : [];
        },
      });

      const baseOps = cfg.level === "custom"
        ? new Set(Array.isArray(cfg.customIds) ? cfg.customIds : [])
        : engine.smart.opsForLevel(cfg.level, activeScope);
      const effectiveOps = new Set(baseOps || []);
      const poolByCat = engine.smart.opPoolByCat(activeScope);

      const opsBox = el("div");
      const groups = Array.isArray(poolByCat)
        ? poolByCat
        : Object.entries(poolByCat || {}).map(([cat, ops]) => ({ cat, catName: cat, ops }));
      for (const grp of groups) {
        const opEntries = Array.isArray(grp.ops) ? grp.ops : [];
        if (!opEntries.length) continue;
        const cat = engine.CATEGORIES.find((c) => c.id === grp.cat);
        const opIds = opEntries.map((x) => (typeof x === "string" ? x : x.id));
        const det = el("details", null,
          el("summary", null, `${cat ? engine.catName(cat) : (grp.catName || grp.cat)} (${opIds.filter((id) => effectiveOps.has(id)).length}/${opIds.length})`),
        );
        const grid = el("div", { class: "min-row" });
        for (const id of opIds) {
          const op = engine.getOp(id);
          const cb = el("input", {
            type: "checkbox",
            checked: effectiveOps.has(id),
            onchange: () => {
              if (cb.checked) effectiveOps.add(id);
              else effectiveOps.delete(id);
              cfg.level = "custom";
              cfg.customIds = [...effectiveOps];
            },
          });
          grid.append(el("label", null, cb, " ", op ? engine.opName(op) : id));
        }
        det.append(grid);
        opsBox.append(det);
      }

      // Named profiles
      const profiles = engine.smart.listProfiles ? engine.smart.listProfiles() : [];
      const profNameInp = el("input", { type: "text", placeholder: L("方案名称...", "Profile name...") });
      const profList = el("div", { class: "min-row" },
        ...profiles.map((p) => el("span", { class: "min-row" },
          el("button", {
            type: "button",
            onclick: () => {
              const loaded = engine.smart.loadProfile(p.name || p);
              if (loaded) {
                Object.assign(bundle, engine.smart.normalizeScopeBundle(loaded));
                statusOut.textContent = L(`已载入方案：${p.name || p}`, `Loaded profile: ${p.name || p}`);
                renderScope();
              }
            },
          }, p.name || p),
          el("button", {
            type: "button",
            onclick: () => {
              engine.smart.deleteProfile(p.name || p);
              renderScope();
            },
          }, "×"),
        )),
      );

      panelHost.replaceChildren(
        el("fieldset", null,
          el("legend", null, activeScope === "text" ? L("文本解码参数", "Text Decode Settings") : L("文件分析参数", "File Analysis Settings")),
          el("div", { class: "min-row" },
            el("label", null, L("档位：", "Level: "), levelSel),
            el("label", null, L("最大深度：", "Max Depth: "), depthInp),
            el("label", null, bruteChk, " ", L("启用爆破通道（凯撒/XOR/栅栏等）", "Enable brute-force channel")),
          ),
          el("div", { class: "min-row" },
            el("button", {
              type: "button",
              onclick: () => {
                if (cfg.level === "custom") cfg.level = "normal";
                cfg.customIds = [];
                renderScope();
              },
            }, L("恢复当前档位默认算子", "Reset Level Defaults")),
          ),
        ),
        el("fieldset", null,
          el("legend", null, L(`参与算法池（已选 ${effectiveOps.size} 项）`, `Algorithm Pool (${effectiveOps.size} selected)`)),
          opsBox,
        ),
        el("fieldset", null,
          el("legend", null, L("命名配置方案", "Saved Profiles")),
          el("div", { class: "min-row" },
            profNameInp,
            el("button", {
              type: "button",
              onclick: () => {
                const n = profNameInp.value.trim();
                if (!n) return;
                engine.smart.saveProfile(n, bundle);
                profNameInp.value = "";
                statusOut.textContent = L(`已保存方案：${n}`, `Saved profile: ${n}`);
                renderScope();
              },
            }, L("保存当前配置为方案", "Save Profile")),
          ),
          profList,
        ),
      );
    };

    renderScope();

    body.append(
      tabBar,
      panelHost,
      statusOut,
      el("menu", { class: "min-dialog-actions" },
        el("button", { type: "button", onclick: close }, L("取消", "Cancel")),
        el("button", {
          type: "button",
          onclick: () => {
            engine.smart.saveLastConfig(bundle);
            if (typeof onApply === "function") onApply(bundle);
            close();
          },
        }, L("保存并应用", "Save & Apply")),
      ),
    );
  });
}

/* ============ 3. Target Regex Editor Dialog ============ */
const PRESET_TARGETS = [
  { label: "flag{...}", pattern: "flag\\{[^}\\r\\n]{1,200}\\}" },
  { label: "CTF{...}", pattern: "[A-Za-z0-9_]{2,16}\\{[^}\\r\\n]{1,200}\\}" },
  { label: "KEY{...}", pattern: "(?:KEY|SECRET)\\{[^}\\r\\n]{1,200}\\}" },
  { label: "UUID", pattern: "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}" },
  { label: "URL", pattern: "https?://[^\\s\"'<>]{4,200}" },
];

export function openTargetRegexDialog(onChange) {
  openModal(L("目标标签 / 正则匹配配置", "Target Tag & Regex Configuration"), (body, close) => {
    const cfg = engine.smart.loadTargetConfig() || engine.smart.defaultTargetConfig();
    if (!Array.isArray(cfg.targets)) cfg.targets = [];

    const listHost = el("div");
    const patInp = el("input", { type: "text", placeholder: L("输入目标字面关键词，例如 flag{ 或 SECRET_TOKEN", "Literal target substring, e.g. flag{ or SECRET_TOKEN") });
    const modeSel = el("select", null,
      el("option", { value: "literal", selected: true }, L("字面子串（推荐，直接参与排序置顶）", "Literal Substring (ranked & highlighted)")),
      el("option", { value: "regex" }, L("正则表达式（仅按字面保存，不执行未授信正则）", "Regex (stored safely as disabled/literal)")),
    );
    const errOut = el("output");

    const renderList = () => {
      listHost.replaceChildren();
      if (!cfg.targets.length) {
        listHost.append(el("p", null, L("暂无自定义目标（默认识别常见 flag 格式）。", "No custom targets configured.")));
        return;
      }
      const ul = el("ul");
      cfg.targets.forEach((tg, idx) => {
        const displayText = tg.literal || tg.label || tg.pattern || tg.value || "";
        const displayMode = tg.literal ? "literal" : (tg.mode || "regex");
        ul.append(
          el("li", null,
            el("label", null,
              el("input", {
                type: "checkbox",
                checked: tg.enabled !== false,
                onchange: (e) => { tg.enabled = e.target.checked; },
              }),
              " ",
              el("code", null, displayText),
              " ",
              el("small", null, `[${displayMode}]`),
            ),
            " ",
            el("button", {
              type: "button",
              onclick: () => { cfg.targets.splice(idx, 1); renderList(); },
            }, L("删除", "Delete")),
          ),
        );
      });
      listHost.append(ul);
    };

    const addPattern = (rawText, mode = "literal") => {
      const p = String(rawText || "").trim();
      if (!p) return;
      if (mode === "regex") {
        try { new RegExp(p); } catch (e) { errOut.textContent = L("正则语法错误：", "Invalid regex: ") + e.message; return; }
      }
      errOut.textContent = "";
      if (mode === "literal") {
        if (!cfg.targets.some((x) => x.literal === p)) {
          cfg.targets.push({ id: "t_" + Date.now() + "_" + cfg.targets.length, label: p, literal: p, enabled: true });
        }
      } else {
        if (!cfg.targets.some((x) => (x.pattern || x.literal) === p)) {
          cfg.targets.push({ id: "t_" + Date.now() + "_" + cfg.targets.length, label: p, pattern: p, mode: "regex", enabled: true });
        }
      }
      renderList();
    };

    renderList();

    body.append(
      el("div", { class: "min-row" },
        el("strong", null, L("快捷预设：", "Presets: ")),
        ...PRESET_TARGETS.map((p) => el("button", { type: "button", onclick: () => addPattern(p.pattern, "regex") }, "+ " + p.label)),
      ),
      el("div", { class: "min-row" },
        patInp,
        modeSel,
        el("button", { type: "button", onclick: () => { addPattern(patInp.value, modeSel.value); patInp.value = ""; } }, L("添加目标", "Add Target")),
      ),
      errOut,
      listHost,
      el("menu", { class: "min-dialog-actions" },
        el("button", { type: "button", onclick: () => { cfg.targets = []; renderList(); } }, L("清空全部", "Clear All")),
        el("button", { type: "button", onclick: close }, L("取消", "Cancel")),
        el("button", {
          type: "button",
          onclick: () => {
            engine.smart.saveTargetConfig(cfg);
            if (typeof onChange === "function") onChange(cfg);
            close();
          },
        }, L("保存", "Save")),
      ),
    );
  });
}

/* ============ 4. Multi-File / Folder + CSV Table Batch Dialog (1:1 parity with batchPanel.js) ============ */
export function openMultiFileBatchDialog({ opId = null, dir = "decode", params = {}, initialFiles = null, initialTab = "files" } = {}) {
  const op = opId ? engine.getOp(opId) : null;
  const title = opId
    ? L("批量处理 · " + engine.opName(op || { id: opId, name: opId }), "Batch Processing · " + opId)
    : L("多文件批处理", "Multi-File Batch");
  openModal(title, (body, close) => {
    let activeTab = op && initialTab === "csv" ? "csv" : "files";
    let selectedFiles = Array.isArray(initialFiles) ? [...initialFiles] : [], cancelToken = null, lastResults = [], busy = false;
    const runner = engine.batch.createFileBatchRunner({ concurrency: 1, timeoutMs: 60000 });
    let disposeCsv = null;

    const filesSection = el("section");
    const csvSection = el("section");
    const tabBar = op ? el("div", { class: "min-tabs", role: "tablist" }) : null;

    const fileInp = el("input", { type: "file", multiple: true });
    const dirInp = el("input", { type: "file", multiple: true, webkitdirectory: true });
    const infoOut = el("p", null, selectedFiles.length
      ? L(`已预载 ${selectedFiles.length} 个文件，点击「开始批量处理」。`, `${selectedFiles.length} file(s) queued. Click Run Batch.`)
      : L("选择文件或文件夹；每项保留全部产物与处理状态。", "Select files or a folder; every artifact and execution status is retained."));
    const progEl = el("progress", { value: "0", max: "100", style: { width: "100%" } });
    const tableWrap = el("div", { class: "min-table-wrap" });
    const setFiles = list => {
      if (busy) return;
      selectedFiles = Array.from(list || []);
      infoOut.textContent = L("已选 " + selectedFiles.length + " 个文件", selectedFiles.length + " files selected");
    };
    fileInp.addEventListener("change", () => setFiles(fileInp.files));
    dirInp.addEventListener("change", () => setFiles(dirInp.files));
    const runBtn = el("button", { type: "button" }, L("开始批量处理", "Run Batch"));
    const cancelBtn = el("button", { type: "button", disabled: true }, L("停止", "Cancel"));
    const zipBtn = el("button", { type: "button", disabled: true }, L("打包下载 ZIP", "Download ZIP"));
    function stop() { cancelToken?.cancel(L("用户取消", "Cancelled")); runner.cancel(); }
    function renderRows() {
      const tbody = el("tbody");
      tableWrap.replaceChildren(el("table", null,
        el("thead", null, el("tr", null, ...[L("文件", "File"), L("状态", "Status"), L("结果预览", "Preview"), L("下载", "Download")].map(label => el("th", null, label)))), tbody));
      for (const row of lastResults) {
        const product = row.out || { status: row.status || 'error', text: '', files: [], error: { code: row.errorCode || 'BATCH_ERROR', message: row.error || '' } };
        const downloads = el("div", { class: "min-row" });
        for (const artifact of engine.batch.fileBatchArtifacts([{ ...row, out: product }])) {
          const name = artifact.name.split("/").pop();
          downloads.append(el("button", { type: "button", "data-batch-artifact": artifact.kind,
            onclick: () => downloadBytes(artifact.bytes, name, artifact.mime) }, name));
        }
        tbody.append(el("tr", null, el("td", null, row.name), el("td", null, row.status || (row.ok ? 'ok' : 'error')),
          el("td", null, el("pre", null, (product.text || row.error || '').slice(0,300))), el("td", null, downloads)));
      }
    }
    runBtn.addEventListener("click", async () => {
      if (!selectedFiles.length || busy) return;
      busy = true; runBtn.disabled = fileInp.disabled = dirInp.disabled = true;
      cancelBtn.disabled = false; zipBtn.disabled = true;
      cancelToken = engine.batch.makeCancelToken(); lastResults = []; progEl.value = 0;
      const plan = engine.batch.planBatch(selectedFiles.map((file,i) => ({ id: 'file-'+i, name: file.webkitRelativePath || file.name,
        size: file.size, type: file.type, file, ...(file.size === 0 ? { bytes: new Uint8Array() } : {}) })));
      progEl.max = Math.max(1, plan.stats.accepted);
      lastResults = plan.rejected.map(row => ({ id: row.id, name: row.name, status: 'skipped', ok: false, error: row.reason, errorCode: 'INPUT_PREFLIGHT' }));
      try {
        if (opId) await engine.ensureOp(opId);
        const targetOp = opId ? engine.getOp(opId) : null;
        const direction = targetOp && typeof targetOp[dir] === 'function' ? dir : targetOp && typeof targetOp.run === 'function' ? 'run' : 'encode';
        const run = await engine.batch.runBatch(plan, async item => {
          const file = item.payload.file, bytes = new Uint8Array(await file.arrayBuffer());
          if (cancelToken.cancelled) return { status: 'cancelled', text: '', files: [], error: 'Cancelled' };
          const input = targetOp?.acceptsBytes ? bytes : new TextDecoder('utf-8', { fatal:true,ignoreBOM:true }).decode(bytes);
          const r = await runner.run([{ taskId:item.id,opId:opId||'@file-batch-auto', direction,inputKind:targetOp?.acceptsBytes?'bytes':'text',input,
            fileName:file.name,mime:file.type,params }]);
          return r.results[0];
        }, { cancelToken, concurrency:1, onProgress:(_item,row) => { lastResults.push(row); progEl.value++; renderRows(); } });
        lastResults = [...plan.rejected.map(row=>({id:row.id,name:row.name,status:'skipped',ok:false,error:row.reason,errorCode:'INPUT_PREFLIGHT'})), ...run.results]
          .sort((a,b)=>Number(a.id.slice(5))-Number(b.id.slice(5)));
        infoOut.textContent = L("完成：成功 " + run.stats.ok + "，失败 " + run.stats.failed + "，取消未执行 " + run.stats.skipped + "，预检拒绝 " + plan.rejected.length,
          "Complete: " + run.stats.ok + " ok, " + run.stats.failed + " failed, " + run.stats.skipped + " not dispatched, " + plan.rejected.length + " rejected");
      } catch(error) { infoOut.textContent = String(error?.message || error); }
      finally { busy=false;runBtn.disabled=fileInp.disabled=dirInp.disabled=false;cancelBtn.disabled=true;zipBtn.disabled=!lastResults.length;renderRows(); }
    });
    cancelBtn.addEventListener("click", stop);
    zipBtn.addEventListener("click", () => {
      try {
        const rows=lastResults.map(row=>({...row,out:row.out||{status:row.status||'error',text:'',files:[],error:{code:row.errorCode||'BATCH_ERROR',message:row.error||''}}}));
        downloadBytes(engine.batch.buildZip(engine.batch.fileBatchArtifacts(rows)), 'batch-results.zip', 'application/zip');
      } catch(error) { infoOut.textContent=String(error?.message||error); }
    });
    filesSection.append(
      el("div",{class:"min-row"},el("label",null,L("选多文件：","Files: "),fileInp),el("label",null,L("选文件夹：","Folder: "),dirInp)),
      infoOut, progEl,
      el("div",{class:"min-row"},runBtn,cancelBtn,zipBtn,el("button",{type:"button",onclick:()=>{stop();close();}},L("关闭","Close"))),
      tableWrap,
    );

    if (op) {
      disposeCsv = renderCsvBatchSection(csvSection, op, dir, params, { asPanel: true });
      const syncTabs = () => {
        tabBar.replaceChildren(
          el("button", { type: "button", role: "tab", "aria-selected": String(activeTab === "files"), onclick: () => { activeTab = "files"; syncTabs(); } }, L("多文件 / 文件夹批处理", "Multi-File / Folder")),
          el("button", { type: "button", role: "tab", "aria-selected": String(activeTab === "csv"), onclick: () => { activeTab = "csv"; syncTabs(); } }, L("CSV 表格批处理（逐行参数）", "CSV Table Batch")),
        );
        filesSection.hidden = activeTab !== "files";
        csvSection.hidden = activeTab !== "csv";
      };
      syncTabs();
      body.append(tabBar, filesSection, csvSection);
    } else {
      body.append(filesSection);
    }
    return () => { stop(); runner.dispose(); try { disposeCsv?.(); } catch { /* ignore */ } };
  });
}

/* ============ 5. Custom Impl Editor Dialog (Native <textarea> editor) ============ */
export function openCustomImplDialog(opId, onSaved, opts = {}) {
  openModal(L(`自定义实现沙箱 · ${opId}`, `Custom Implementation Sandbox · ${opId}`), async (body, close) => {
    await engine.ensureOp(opId).catch(() => {});
    const op = engine.getOp(opId);
    const [store, srcMod, ciMod, clientMod] = await Promise.all([
      engine.views.special.loadCustomImplStore(),
      engine.views.special.loadCustomImplSource(),
      engine.views.special.loadCustomImpl(),
      engine.views.special.loadCustomImplClient(),
    ]);
    const existing = store.getCustomImpl(opId) || { enabled: false, code: "" };
    const defaultDir = opts.dir || (op?.encode ? "encode" : op?.run ? "run" : "decode");

    const enabledChk = el("input", { type: "checkbox", checked: Boolean(existing.enabled) });
    const codeTa = el("textarea", {
      rows: "16",
      spellcheck: "false",
      value: existing.code || `// 可用变量：input, rawBytes, params, dir, H（支持顶层 await 与 H.orig 直调原实现）\nconst origOut = await H.orig(input, params, dir);\nreturn origOut;\n`,
    });
    const statusOut = el("output");
    const sandboxOut = el("small", null, L("正在探测沙箱模式...", "Probing sandbox..."));
    if (typeof clientMod.probeSandbox === "function") {
      clientMod.probeSandbox().then((info) => {
        if (!sandboxOut.isConnected) return;
        sandboxOut.textContent = info?.mode === "worker"
          ? L("沙箱状态：Worker 隔离线程 + 超时硬杀就绪", "Sandbox: Isolated Worker + hard timeout ready")
          : L("沙箱状态：主线程降级执行（请仅运行可信代码）", "Sandbox: Main-thread fallback (trusted code only)");
      }).catch(() => {});
    }

    const insertAtCursor = (snippet) => {
      const start = codeTa.selectionStart ?? codeTa.value.length;
      const end = codeTa.selectionEnd ?? codeTa.value.length;
      codeTa.value = codeTa.value.slice(0, start) + snippet + codeTa.value.slice(end);
      const pos = start + snippet.length;
      codeTa.focus();
      codeTa.setSelectionRange(pos, pos);
    };

    // Presets dropdown
    const presets = typeof ciMod.presetsFor === "function" ? ciMod.presetsFor(opId) : [];
    const presetSel = el("select", {
      onchange: () => {
        const hit = presets.find((p) => p.id === presetSel.value);
        if (!hit) return;
        codeTa.value = hit.code;
        statusOut.textContent = L(`已套用预设：${hit.name}`, `Applied preset: ${hit.name}`);
      },
    },
      el("option", { value: "" }, L("— 选择 CTF 常用魔改预设 —", "— Apply CTF Preset —")),
      ...presets.map((p) => el("option", { value: p.id }, p.name)),
    );

    // Saved schemes manager
    const schemeHost = el("div", { class: "min-row" });
    const schemeNameInp = el("input", { type: "text", placeholder: L("方案名...", "Scheme name...") });
    const renderSchemes = () => {
      const names = store.listSchemes ? store.listSchemes() : [];
      const sel = el("select", null,
        el("option", { value: "" }, L(`— 已保存方案 (${names.length}) —`, `— Saved Schemes (${names.length}) —`)),
        ...names.map((n) => el("option", { value: n }, n)),
      );
      schemeHost.replaceChildren(
        sel,
        el("button", {
          type: "button",
          onclick: () => {
            if (!sel.value) return;
            const sc = store.loadScheme(sel.value);
            if (sc) {
              codeTa.value = sc.code;
              statusOut.textContent = L(`已载入方案：${sel.value}`, `Loaded scheme: ${sel.value}`);
            }
          },
        }, L("载入方案", "Load")),
        el("button", {
          type: "button",
          onclick: () => {
            if (!sel.value) return;
            store.deleteScheme(sel.value);
            renderSchemes();
            statusOut.textContent = L(`已删除方案：${sel.value}`, `Deleted scheme: ${sel.value}`);
          },
        }, L("删除", "Delete")),
        schemeNameInp,
        el("button", {
          type: "button",
          onclick: () => {
            const n = schemeNameInp.value.trim();
            if (!n) return;
            store.saveScheme(n, { opId, code: codeTa.value });
            schemeNameInp.value = "";
            renderSchemes();
            statusOut.textContent = L(`已保存方案：${n}`, `Saved scheme: ${n}`);
          },
        }, L("存为方案", "Save Scheme")),
      );
    };
    renderSchemes();

    // Variable & Helper quick-insert buttons
    const varsList = Array.isArray(ciMod.CUSTOM_VAR_SIGNATURES) ? ciMod.CUSTOM_VAR_SIGNATURES : [];
    const helpersList = Array.isArray(ciMod.CUSTOM_HELPER_SIGNATURES) ? ciMod.CUSTOM_HELPER_SIGNATURES : [];
    const assistDet = el("details", null,
      el("summary", null, L(`可用变量 (${varsList.length}) 与工具函数 (${helpersList.length}) — 点击插入光标处`, `Variables (${varsList.length}) & Helpers (${helpersList.length}) — Click to insert`)),
      el("div", { class: "min-row" },
        el("strong", null, L("变量：", "Vars: ")),
        ...varsList.map((v) => el("button", {
          type: "button",
          title: `${v.sig || ""}\n${v.note || ""}`,
          onclick: () => insertAtCursor(v.name),
        }, v.name)),
      ),
      el("div", { class: "min-row" },
        el("strong", null, L("工具 H.*：", "Helpers H.*: ")),
        ...helpersList.map((h) => el("button", {
          type: "button",
          title: h.sig || h.name,
          onclick: () => insertAtCursor(`H.${h.name}(`),
        }, h.name)),
      ),
    );

    // Authoritative Read-Only Source Viewer + Full Dependency Closure Builder
    const refPre = el("pre", null, L("点击「查看权威源文件」或「抽取完整可运行闭包」载入...", "Click to load authoritative source file or full runnable bundle..."));
    const refHost = el("details", null,
      el("summary", null, L(`权威实现源码（只读${op?.sourceFile ? ` · ${op.sourceFile}` : ""}）`, `Authoritative Source (Read-Only${op?.sourceFile ? ` · ${op.sourceFile}` : ""})`)),
      refPre,
    );

    const modCache = new Map();
    const fetchModuleText = async (url) => {
      if (modCache.has(url)) return modCache.get(url);
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status} (${url})`);
      const text = await r.text();
      const rec = { url, text };
      modCache.set(url, rec);
      return rec;
    };

    const loadAuthoritativeSource = async () => {
      if (!op?.sourceFile) {
        refPre.textContent = L("当前算子未声明 sourceFile（可能为虚拟或插件算子）。", "Current op does not declare sourceFile.");
        refHost.open = true;
        return;
      }
      try {
        const rec = await fetchModuleText(op.sourceFile);
        refPre.textContent = rec.text;
        refHost.open = true;
        statusOut.textContent = L(`已加载源文件：${op.sourceFile}`, `Loaded source: ${op.sourceFile}`);
      } catch (e) {
        refPre.textContent = String(e?.message || e);
        refHost.open = true;
      }
    };

    const loadFullClosure = async () => {
      if (!op?.sourceFile) {
        statusOut.textContent = L("当前算子无 sourceFile，无法自动打包闭包。", "No sourceFile on op.");
        return;
      }
      statusOut.textContent = L("正在抽取完整依赖闭包...", "Building dependency closure...");
      try {
        const root = await fetchModuleText(op.sourceFile);
        const bundle = await srcMod.buildSourceBundle({
          fileText: root.text,
          fileUrl: root.url,
          opId,
          dir: defaultDir,
          op,
          loadModule: async (relOrUrl) => {
            const resolved = new URL(relOrUrl, new URL(root.url, location.href)).href;
            return fetchModuleText(resolved);
          },
        });
        if (bundle && bundle.ok && bundle.code) {
          codeTa.value = bundle.code;
          statusOut.textContent = L(
            `已内联完整实现（${bundle.modules} 个模块，${bundle.decls} 个声明）`,
            `Inlined full implementation (${bundle.modules} modules, ${bundle.decls} declarations)`,
          );
        } else {
          statusOut.textContent = (bundle?.errors || [L("闭包抽取失败", "Bundle failed")]).join("；");
        }
      } catch (e) {
        statusOut.textContent = String(e?.message || e);
      }
    };

    // Import / Export .js
    const importJsInp = el("input", { type: "file", accept: ".js,.mjs,.txt", style: { display: "none" } });
    importJsInp.addEventListener("change", async () => {
      const f = importJsInp.files?.[0];
      if (!f) return;
      codeTa.value = await f.text();
      statusOut.textContent = L(`已导入 ${f.name}`, `Imported ${f.name}`);
      importJsInp.value = "";
    });

    body.append(
      el("div", { class: "min-row" },
        el("label", null, enabledChk, " ", L("对该算子启用自定义实现覆盖", "Enable custom implementation override")),
        sandboxOut,
      ),
      el("div", { class: "min-row" },
        presetSel,
        el("button", { type: "button", onclick: loadAuthoritativeSource }, L("查看权威源码", "View Source")),
        el("button", { type: "button", onclick: loadFullClosure }, L("抽取完整算法进编辑区", "Inline Full Algorithm")),
        el("button", { type: "button", onclick: () => importJsInp.click() }, L("导入 .js", "Import .js")),
        el("button", { type: "button", onclick: () => downloadText(codeTa.value, `custom-${opId}.js`, "text/javascript;charset=utf-8") }, L("导出 .js", "Export .js")),
        importJsInp,
      ),
      schemeHost,
      assistDet,
      codeTa,
      el("div", { class: "min-row" },
        el("button", {
          type: "button",
          onclick: async () => {
            statusOut.textContent = L("测试运行中...", "Testing...");
            const res = await engine.customImpl.runCustomWithTimeout({
              opId,
              code: codeTa.value,
              dir: defaultDir,
              input: opts.input ?? "Hello",
              params: opts.params || {},
              rawBytes: null,
            }, {
              translate: engine.i18n.t,
              onWarning: message => { statusOut.textContent = message; },
              confirmMainThread: message => window.confirm(message),
            });
            statusOut.textContent = res.ok
              ? L(`测试通过 (${res.sandbox})：${typeof res.out === "string" ? res.out.slice(0, 160) : JSON.stringify(res.out).slice(0, 160)}`, `Test PASS (${res.sandbox}): ${typeof res.out === "string" ? res.out.slice(0, 160) : JSON.stringify(res.out).slice(0, 160)}`)
              : L(`测试失败${res.line ? ` (第 ${res.line} 行)` : ""}：${res.error}`, `Test FAIL${res.line ? ` (line ${res.line})` : ""}: ${res.error}`);
          },
        }, L("测试运行", "Test Run")),
        el("button", {
          type: "button",
          onclick: () => {
            store.saveCustomImpl(opId, { enabled: enabledChk.checked, code: codeTa.value });
            statusOut.textContent = L("已保存自定义实现 ✓", "Saved custom implementation ✓");
            if (typeof onSaved === "function") onSaved();
          },
        }, L("保存", "Save")),
        el("button", {
          type: "button",
          onclick: () => {
            store.clearCustomImpl(opId);
            enabledChk.checked = false;
            statusOut.textContent = L("已重置为官方内置实现", "Reset to built-in implementation");
            if (typeof onSaved === "function") onSaved();
          },
        }, L("重置为默认", "Reset")),
        el("button", { type: "button", onclick: close }, L("关闭", "Close")),
      ),
      statusOut,
      refHost,
    );
  });
}

/* ============ 6. Cipher Step Trace Dialog (blockCipherTrace.js API) ============ */
export function openCipherTraceDialog({
  algo = "SM4",
  mode = "ECB",
  padding = "none",
  dir = "encrypt",
  inputHex = "0123456789abcdeffedcba9876543210",
  keyHex = "0123456789abcdeffedcba9876543210",
  ivHex = "",
  dataEnc = "hex",
  keyEnc = "hex",
  ivEnc = "hex",
} = {}) {
  openModal(L("分组密码逐轮过程追踪（SM4 / AES-128/192/256）", "Block Cipher Step Trace (SM4 / AES)"), async (body) => {
    const traceMod = await engine.gm.loadCipherTrace();
    const normAlg = String(algo || "SM4").toUpperCase();
    const initialAlg = normAlg.startsWith("AES")
      ? (["AES-128", "AES-192", "AES-256"].includes(normAlg) ? normAlg : "AES-128")
      : "SM4";
    const vectors = traceMod.STANDARD_BLOCK_VECTORS || {};

    const presetSel = el("select", null,
      el("option", { value: "custom" }, L("自定义输入 / 当前算法参数", "Custom / Current Op Params")),
      ...Object.entries(vectors).map(([k, v]) => el("option", { value: k }, `${v.label || k} (${v.standard || v.alg})`)),
    );
    const algoSel = el("select", null,
      ...["SM4", "AES-128", "AES-192", "AES-256"].map((a) => el("option", { value: a, selected: initialAlg === a }, a)),
    );
    const modeSel = el("select", null,
      ...["ECB", "CBC", "CTR", "OFB", "CFB"].map((m) => el("option", { value: m, selected: String(mode || "ECB").toUpperCase() === m }, m)),
    );
    const padSel = el("select", null,
      ...["none", "pkcs7", "zero"].map((p) => el("option", { value: p, selected: String(padding || "none").toLowerCase() === p }, p)),
    );
    const dirSel = el("select", null,
      el("option", { value: "encrypt", selected: dir !== "decrypt" && dir !== "decode" }, L("加密", "Encrypt")),
      el("option", { value: "decrypt", selected: dir === "decrypt" || dir === "decode" }, L("解密", "Decrypt")),
    );
    const encOpts = (selVal) => [
      el("option", { value: "hex", selected: selVal === "hex" }, "Hex"),
      el("option", { value: "utf8", selected: selVal === "utf8" }, "UTF-8"),
      el("option", { value: "base64", selected: selVal === "base64" }, "Base64"),
    ];
    const dataEncSel = el("select", null, ...encOpts(dataEnc));
    const keyEncSel = el("select", null, ...encOpts(keyEnc));
    const ivEncSel = el("select", null, ...encOpts(ivEnc));
    const inInp = el("input", { type: "text", value: inputHex, style: { width: "22rem" } });
    const keyInp = el("input", { type: "text", value: keyHex, style: { width: "22rem" } });
    const ivInp = el("input", { type: "text", value: ivHex || "", placeholder: L("CBC/CTR/OFB/CFB 需要 16B IV", "16B IV for CBC/CTR/OFB/CFB"), style: { width: "22rem" } });
    const outHost = el("div");
    let lastTrace = null;
    let lastText = "";

    presetSel.addEventListener("change", () => {
      const v = vectors[presetSel.value];
      if (!v) return;
      if (v.alg) algoSel.value = v.alg;
      modeSel.value = v.mode || "ECB";
      padSel.value = v.padding || "none";
      dirSel.value = v.dir || "encrypt";
      dataEncSel.value = "hex";
      keyEncSel.value = "hex";
      ivEncSel.value = "hex";
      inInp.value = v.plaintextHex || v.inputHex || "";
      keyInp.value = v.keyHex || "";
      ivInp.value = v.ivHex || "";
      runTrace();
    });

    const runTrace = () => {
      try {
        const trace = traceMod.runCipherStepTraceObject(inInp.value.trim(), {
          preset: "custom",
          alg: algoSel.value,
          dir: dirSel.value,
          mode: modeSel.value,
          padding: padSel.value,
          key: keyInp.value.trim(),
          keyEnc: keyEncSel.value,
          iv: ivInp.value.trim(),
          ivEnc: ivEncSel.value,
          dataEnc: dataEncSel.value,
        });
        lastTrace = trace;
        lastText = traceMod.formatTraceText(trace);
        const firstBlock = trace.blocks?.[0];
        const rounds = firstBlock?.rounds || [];
        const tbl = el("table", null,
          el("thead", null, el("tr", null, el("th", null, "#"), el("th", null, L("轮密钥 / 阶段", "Round Key / Stage")), el("th", null, L("轮输出状态（Hex）", "State (Hex)")))),
          el("tbody", null,
            ...rounds.map((r, i) => {
              const rk = r.rk || r.roundKeyHex || r.roundKey || "";
              const state = r.stateHex || r.afterAddRoundKeyHex || r.xNext || (Array.isArray(r.stateWords) ? r.stateWords.join(" ") : "") || r.outHex || JSON.stringify(r).slice(0, 140);
              return el("tr", null,
                el("td", null, String(r.round ?? i)),
                el("td", null, el("code", null, String(rk))),
                el("td", null, el("code", null, String(state))),
              );
            }),
          ),
        );
        outHost.replaceChildren(
          el("p", null,
            el("strong", null, L("最终输出 (Hex)：", "Final Output (Hex): ")),
            el("code", null, trace.outputHex || trace.meta?.outputHex || ""),
          ),
          el("p", null, el("small", null, `${trace.meta?.algorithm || algoSel.value} · ${trace.meta?.standard || ""} · ${trace.meta?.mode || modeSel.value} · ${trace.blocks?.length || 0} ${L("个分组", "block(s)")}`)),
          el("div", { class: "min-table-wrap" }, tbl),
          el("details", null,
            el("summary", null, L("查看完整文本追踪报告", "Full Formatted Trace Report")),
            el("pre", null, lastText),
          ),
        );
      } catch (e) {
        outHost.replaceChildren(el("p", null, L("执行错误：", "Error: ") + (e?.message || e)));
      }
    };

    body.append(
      el("div", { class: "min-row" },
        el("label", null, L("标准测试向量：", "Standard Vector: "), presetSel),
      ),
      el("div", { class: "min-row" },
        el("label", null, L("算法：", "Algo: "), algoSel),
        el("label", null, L("模式：", "Mode: "), modeSel),
        el("label", null, L("填充：", "Padding: "), padSel),
        el("label", null, L("方向：", "Dir: "), dirSel),
      ),
      el("div", { class: "min-row" },
        el("label", null, L("输入：", "Data: "), inInp),
        dataEncSel,
      ),
      el("div", { class: "min-row" },
        el("label", null, L("密钥：", "Key: "), keyInp),
        keyEncSel,
      ),
      el("div", { class: "min-row" },
        el("label", null, "IV：", ivInp),
        ivEncSel,
      ),
      el("div", { class: "min-row" },
        el("button", { type: "button", onclick: runTrace }, L("计算逐轮状态", "Compute Rounds")),
        el("button", { type: "button", onclick: () => { if (lastText) downloadText(lastText, `trace-${algoSel.value.toLowerCase()}.txt`); } }, L("导出追踪文本", "Export TXT")),
        el("button", { type: "button", onclick: () => { if (lastTrace) downloadText(JSON.stringify(lastTrace, null, 2), `trace-${algoSel.value.toLowerCase()}.json`, "application/json"); } }, L("导出 JSON", "Export JSON")),
      ),
      outHost,
    );
    runTrace();
  });
}

/* ============ 7. Expand Editor Dialog (mirrors expandableInput.js) ============ */
export function openExpandEditorDialog({ title, value, readOnly = false, onSave = null }) {
  openModal(title || L("展开编辑器", "Expanded Editor"), (body, close) => {
    const ta = el("textarea", {
      rows: "20",
      readOnly,
      spellcheck: "false",
      value: String(value ?? ""),
    });
    const info = el("small", null, `${[...ta.value].length} ${L("字符", "chars")} · ${new TextEncoder().encode(ta.value).length} B`);
    ta.addEventListener("input", () => {
      info.textContent = `${[...ta.value].length} ${L("字符", "chars")} · ${new TextEncoder().encode(ta.value).length} B`;
    });
    const copyBtn = el("button", { type: "button", onclick: () => copyText(ta.value, copyBtn) }, L("复制", "Copy"));
    body.append(
      ta,
      el("div", { class: "min-row" }, info),
      el("menu", { class: "min-dialog-actions" },
        copyBtn,
        el("button", { type: "button", onclick: () => downloadText(ta.value, "content.txt") }, L("导出文本", "Export")),
        !readOnly && typeof onSave === "function"
          ? el("button", { type: "button", onclick: () => { onSave(ta.value); close(); } }, L("应用修改", "Apply"))
          : null,
        el("button", { type: "button", onclick: close }, L("关闭", "Close")),
      ),
    );
  });
}

/* ============ 8. Home Pins Dialog & 20-Language Coverage Dialog ============ */
export function openHomePinsDialog(onChange) {
  openModal(L("自定义首页快捷固定项", "Customize Home Pinned Shortcuts"), (body, close) => {
    const set = new Set(loadHomePins());
    const viewHost = el("div", { class: "min-row" });
    const qInp = el("input", { type: "search", placeholder: L("搜索要固定的算法...", "Search op to pin...") });
    const listHost = el("div");

    const renderViews = () => {
      viewHost.replaceChildren(
        ...Object.entries(HOME_PIN_VIEWS).filter(([key]) => routeVisible(key)).map(([key, meta]) => {
          const token = `view:${key}`;
          return el("label", { style: { display: "inline-flex", margin: "0.15rem 0.5rem 0.15rem 0" } },
            el("input", {
              type: "checkbox",
              checked: set.has(token),
              onchange: (e) => { if (e.target.checked) set.add(token); else set.delete(token); },
            }),
            " ",
            L(meta.zh, meta.en),
          );
        }),
      );
    };

    const renderOps = () => {
      const hits = engine.searchOps(qInp.value.trim(), { limit: 0 }).filter(h => operationVisible(h.op)).slice(0, 40);
      listHost.replaceChildren(
        ...hits.map((h) => {
          const token = `op:${h.id}`;
          return el("label", { style: { display: "inline-flex", margin: "0.2rem 0.5rem 0.2rem 0" } },
            el("input", {
              type: "checkbox",
              checked: set.has(token),
              onchange: (e) => { if (e.target.checked) set.add(token); else set.delete(token); },
            }),
            " ",
            h.displayLabel || h.name,
          );
        }),
      );
    };
    qInp.addEventListener("input", renderOps);
    renderViews();
    renderOps();

    body.append(
      el("fieldset", null, el("legend", null, L("内置功能视图", "Built-in Views")), viewHost),
      el("fieldset", null, el("legend", null, L("常用算法（支持搜索）", "Operations")), qInp, listHost),
      el("menu", { class: "min-dialog-actions" },
        el("button", {
          type: "button",
          onclick: () => {
            set.clear();
            for (const t of DEFAULT_HOME_PINS) set.add(t);
            renderViews();
            renderOps();
          },
        }, L("恢复默认", "Reset Defaults")),
        el("button", { type: "button", onclick: close }, L("取消", "Cancel")),
        el("button", {
          type: "button",
          onclick: () => {
            const arr = saveHomePins([...set]);
            if (typeof onChange === "function") onChange(arr);
            close();
          },
        }, L("保存", "Save")),
      ),
    );
  });
}

export function openLangCoverageDialog() {
  openModal(L("20 门语言实时翻译覆盖率", "20-Language Live Translation Coverage"), async (body) => {
    body.replaceChildren(el("p", null, L("正在统计 20 门语言词条覆盖率...", "Computing translation coverage for 20 locales...")));
    try {
      const covList = await engine.i18n.localeCoverage();
      const rows = (Array.isArray(covList) ? covList : []).map((c) => {
        const pct = typeof c.pct === "number" ? `${c.pct.toFixed(1)}%` : `${c.pct ?? ""}`;
        return el("tr", null,
          el("td", null, el("code", null, c.loc)),
          el("td", null, c.name || c.loc),
          el("td", null, String(c.dir || "ltr").toUpperCase()),
          el("td", null, `${c.count}/${c.total} (${pct})`),
        );
      });
      body.replaceChildren(
        el("div", { class: "min-table-wrap" },
          el("table", null,
            el("thead", null, el("tr", null, el("th", null, "Code"), el("th", null, L("语言", "Language")), el("th", null, L("书写方向", "Dir")), el("th", null, L("覆盖率", "Coverage")))),
            el("tbody", null, ...rows),
          ),
        ),
      );
    } catch (e) {
      body.replaceChildren(el("p", null, L("覆盖率统计失败：", "Coverage check failed: ") + (e?.message || e)));
    }
  });
}
