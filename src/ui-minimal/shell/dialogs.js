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
  STORAGE_KEYS,
  readStorage,
  writeStorage,
  formatBytes,
  copyText,
  downloadBytes,
  downloadText,
  getOpLayoutMode,
  setOpLayoutMode,
  clearAllDrafts,
  requestNetworkConsent,
  openModal,
  appState,
  navigate,
} from "../lib/ctx.js";

/* ============ 1. Environment Dialog (mirrors src/ui/envPanel.js) ============ */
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
        ),
      ),
    );

    // 2. Local Runtime & Bridge Detection
    const bridgeStatus = el("p", null, L("正在检测本机桥接服务...", "Checking local bridge..."));
    body.append(
      el("fieldset", null,
        el("legend", null, L("运行环境检测", "Runtime Detection")),
        el("dl", { class: "min-kv-list" },
          el("dt", null, L("版本号", "Version")), el("dd", null, "v" + engine.version),
          el("dt", null, L("算法实载", "Loaded Ops")), el("dd", null, `${engine.OPS.length} (${engine.CATEGORIES.length} ${L("分类", "categories")})`),
          el("dt", null, L("用户代理", "User Agent")), el("dd", null, navigator.userAgent),
          el("dt", null, L("WebCrypto", "WebCrypto")), el("dd", null, globalThis.crypto?.getRandomValues ? "OK" : "Unavailable"),
          el("dt", null, L("Service Worker", "Service Worker")), el("dd", null, "serviceWorker" in navigator ? (navigator.serviceWorker.controller ? L("已激活", "Active") : L("支持（待激活）", "Supported")) : L("不支持", "Unsupported")),
        ),
        bridgeStatus,
      ),
    );
    engine.env.bridgeHealth().then((h) => {
      if (!bridgeStatus.isConnected) return;
      bridgeStatus.textContent = h && h.ok
        ? L(`本机桥接已连接（EXE/Python/分词器可用）`, `Local bridge connected (EXE/Python/Tokenizer ready)`)
        : L("纯前端离线模式（未检测到本机桥接；全部纯前端算子正常运行）", "Pure frontend offline mode (no local bridge detected; all JS/WASM ops available).");
    }).catch(() => {
      if (bridgeStatus.isConnected) bridgeStatus.textContent = L("纯前端离线模式", "Pure frontend offline mode");
    });

    // 3. Op Layout Preference (adaptive split vs traditional stack)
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
    body.append(
      el("fieldset", null,
        el("legend", null, L("工作台排版", "Workbench Layout")),
        el("label", null, L("算法页布局：", "Operation Page Layout: "), layoutSel),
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
            onclick: () => {
              if (!window.confirm(L("确定重置全部本地配置与草稿（不影响算法本体）？", "Reset all local settings and drafts?"))) return;
              try { localStorage.clear(); } catch { /* ignore */ }
              location.reload();
            },
          }, L("重置全部本地配置", "Hard Reset Settings")),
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

/* ============ 4. Multi-File / Folder Batch Dialog (mirrors src/ui/batchPanel.js) ============ */
export function openMultiFileBatchDialog({ opId = null, dir = "decode", params = {} } = {}) {
  const title = opId ? L("多文件批处理 · " + engine.opName(engine.getOp(opId) || { id: opId, name: opId }), "Multi-File Batch · " + opId)
    : L("多文件批处理", "Multi-File Batch");
  openModal(title, (body, close) => {
    let selectedFiles = [], cancelToken = null, lastResults = [], busy = false;
    const runner = engine.batch.createFileBatchRunner({ concurrency: 1, timeoutMs: 60000 });
    const fileInp = el("input", { type: "file", multiple: true });
    const dirInp = el("input", { type: "file", multiple: true, webkitdirectory: true });
    const infoOut = el("p", null, L("选择文件或文件夹；每项保留全部产物与处理状态。", "Select files or a folder; every artifact and execution status is retained."));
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
      progEl.max = plan.stats.accepted;
      lastResults = plan.rejected.map(row => ({ id: row.id, name: row.name, status: 'skipped', ok: false, error: row.reason, errorCode: 'INPUT_PREFLIGHT' }));
      try {
        if (opId) await engine.ensureOp(opId);
        const op = opId ? engine.getOp(opId) : null;
        const direction = op && typeof op[dir] === 'function' ? dir : op && typeof op.run === 'function' ? 'run' : 'encode';
        const run = await engine.batch.runBatch(plan, async item => {
          const file = item.payload.file, bytes = new Uint8Array(await file.arrayBuffer());
          if (cancelToken.cancelled) return { status: 'cancelled', text: '', files: [], error: 'Cancelled' };
          const input = op?.acceptsBytes ? bytes : new TextDecoder('utf-8', { fatal:true,ignoreBOM:true }).decode(bytes);
          const run = await runner.run([{ taskId:item.id,opId:opId||'@file-batch-auto', direction,inputKind:op?.acceptsBytes?'bytes':'text',input,
            fileName:file.name,mime:file.type,params }]);
          return run.results[0];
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
    body.append(el("div",{class:"min-row"},el("label",null,L("选多文件：","Files: "),fileInp),el("label",null,L("选文件夹：","Folder: "),dirInp)),
      infoOut,progEl,el("div",{class:"min-row"},runBtn,cancelBtn,zipBtn,el("button",{type:"button",onclick:()=>{stop();close();}},L("关闭","Close"))),tableWrap);
    return () => { stop();runner.dispose(); };
  });
}


/* ============ 5. Custom Impl Editor Dialog ============ */
export function openCustomImplDialog(opId, onSaved) {
  openModal(L(`自定义实现沙箱 · ${opId}`, `Custom Implementation Sandbox · ${opId}`), async (body, close) => {
    const store = await engine.views.special.loadCustomImplStore();
    const srcMod = await engine.views.special.loadCustomImplSource();
    const existing = store.getCustomImpl(opId) || { enabled: false, code: "" };

    const enabledChk = el("input", { type: "checkbox", checked: Boolean(existing.enabled) });
    const codeTa = el("textarea", {
      rows: "14",
      spellcheck: "false",
      value: existing.code || `// 可用变量：input, rawBytes, params, dir, H（支持顶层 await 与 H.orig 直调原实现）\nconst origOut = await H.orig(input, params, dir);\nreturn origOut;\n`,
    });
    const statusOut = el("output");
    const refHost = el("details", null, el("summary", null, L("查看当前算子参考源码（只读）", "View Reference Implementation Source (Read-Only)")));
    const refPre = el("pre", null, L("点击下方按钮载入参考源码...", "Click button to load reference source..."));
    refHost.append(refPre);

    body.append(
      el("p", null, L("代码运行在隔离沙箱 Worker 中（禁止动态模块外发，可用 await H.orig() 零拷贝调用当前算子原实现）。", "Code runs in an isolated sandbox Worker (dynamic outbound imports blocked; use await H.orig() to call the built-in op).")),
      el("label", null, enabledChk, " ", L("对该算子启用自定义实现覆盖", "Enable custom implementation override for this op")),
      codeTa,
      el("div", { class: "min-row" },
        el("button", {
          type: "button",
          onclick: async () => {
            statusOut.textContent = L("测试运行中...", "Testing...");
            const res = await engine.customImpl.runCustomWithTimeout({
              opId,
              code: codeTa.value,
              dir: "encode",
              input: "Hello",
              params: {},
              rawBytes: null,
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
        el("button", {
          type: "button",
          onclick: async () => {
            try {
              const bundle = await srcMod.buildSourceBundle(opId);
              refPre.textContent = bundle?.code || bundle?.source || JSON.stringify(bundle, null, 2);
              refHost.open = true;
            } catch (e) {
              refPre.textContent = String(e?.message || e);
              refHost.open = true;
            }
          },
        }, L("载入参考源码", "Load Reference Source")),
        el("button", { type: "button", onclick: close }, L("关闭", "Close")),
      ),
      statusOut,
      refHost,
    );
  });
}

/* ============ 6. Cipher Step Trace Dialog (SM4 32-round / AES FIPS-197) ============ */
export function openCipherTraceDialog({ algo = "sm4", inputHex = "0123456789abcdeffedcba9876543210", keyHex = "0123456789abcdeffedcba9876543210", dir = "encrypt" } = {}) {
  openModal(L("分组密码逐轮过程追踪（SM4 / AES）", "Block Cipher Round-by-Round Trace (SM4 / AES)"), async (body) => {
    const traceMod = await engine.gm.loadCipherTrace();
    const algoSel = el("select", null,
      el("option", { value: "sm4", selected: algo === "sm4" }, "SM4 (32 Rounds, GB/T 32907)"),
      el("option", { value: "aes", selected: algo === "aes" }, "AES-128/192/256 (FIPS 197)"),
    );
    const dirSel = el("select", null,
      el("option", { value: "encrypt", selected: dir !== "decrypt" }, L("加密", "Encrypt")),
      el("option", { value: "decrypt", selected: dir === "decrypt" }, L("解密", "Decrypt")),
    );
    const inInp = el("input", { type: "text", value: inputHex, style: { width: "22rem" } });
    const keyInp = el("input", { type: "text", value: keyHex, style: { width: "22rem" } });
    const outHost = el("div");

    const runTrace = () => {
      try {
        const fn = traceMod.traceBlockCipher || traceMod.runCipherTrace || traceMod.default;
        const res = typeof fn === "function"
          ? fn({ algorithm: algoSel.value, algo: algoSel.value, blockHex: inInp.value.trim(), inputHex: inInp.value.trim(), keyHex: keyInp.value.trim(), direction: dirSel.value, dir: dirSel.value })
          : null;
        if (!res) throw new Error("Trace engine unavailable");
        const rounds = res.rounds || res.steps || [];
        const tbl = el("table", null,
          el("thead", null, el("tr", null, el("th", null, "#"), el("th", null, L("阶段 / 轮密钥", "Stage / Round Key")), el("th", null, L("状态（Hex）", "State (Hex)")))),
          el("tbody", null,
            ...rounds.map((r, i) => el("tr", null,
              el("td", null, String(r.round ?? i)),
              el("td", null, el("code", null, r.roundKey || r.rk || r.label || r.stage || "")),
              el("td", null, el("code", null, r.state || r.output || r.after || JSON.stringify(r))),
            )),
          ),
        );
        outHost.replaceChildren(
          el("p", null, el("strong", null, L("最终输出：", "Final Output: ")), el("code", null, res.outputHex || res.output || "")),
          el("div", { class: "min-table-wrap" }, tbl),
        );
      } catch (e) {
        outHost.replaceChildren(el("p", null, L("执行错误：", "Error: ") + (e?.message || e)));
      }
    };

    body.append(
      el("div", { class: "min-row" },
        el("label", null, L("算法：", "Algo: "), algoSel),
        el("label", null, L("方向：", "Dir: "), dirSel),
      ),
      el("div", { class: "min-row" },
        el("label", null, L("16B 分组(Hex)：", "Block (Hex): "), inInp),
        el("label", null, L("密钥(Hex)：", "Key (Hex): "), keyInp),
        el("button", { type: "button", onclick: runTrace }, L("计算逐轮状态", "Compute Rounds")),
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
    const current = readStorage(STORAGE_KEYS.homePins, ["base64", "hex", "url", "rot13", "morse", "caesar", "aes", "sm4"]);
    const set = new Set(Array.isArray(current) ? current : []);
    const qInp = el("input", { type: "search", placeholder: L("搜索要固定的算法...", "Search op to pin...") });
    const listHost = el("div");

    const render = () => {
      const hits = qInp.value.trim() ? engine.searchOps(qInp.value.trim(), { limit: 40 }) : engine.searchOps("", { limit: 40 });
      listHost.replaceChildren(
        ...hits.map((h) => el("label", { style: { display: "inline-flex", margin: "0.2rem 0.5rem 0.2rem 0" } },
          el("input", {
            type: "checkbox",
            checked: set.has(h.id),
            onchange: (e) => { if (e.target.checked) set.add(h.id); else set.delete(h.id); },
          }),
          " ",
          h.displayLabel || h.name,
        )),
      );
    };
    qInp.addEventListener("input", render);
    render();

    body.append(
      qInp,
      listHost,
      el("menu", { class: "min-dialog-actions" },
        el("button", { type: "button", onclick: close }, L("取消", "Cancel")),
        el("button", {
          type: "button",
          onclick: () => {
            const arr = [...set];
            writeStorage(STORAGE_KEYS.homePins, arr);
            if (typeof onChange === "function") onChange(arr);
            close();
          },
        }, L("保存", "Save")),
      ),
    );
  });
}

export function openLangCoverageDialog() {
  openModal(L("20 门语言实时翻译覆盖率", "20-Language Live Translation Coverage"), (body) => {
    const locs = engine.i18n.locales();
    const meta = engine.i18n.LOCALE_META || {};
    const rows = locs.map((code) => {
      const m = meta[code] || {};
      let cov = null;
      try { cov = engine.i18n.localeCoverage(code); } catch { cov = null; }
      const pct = cov && cov.total ? ((cov.translated / cov.total) * 100).toFixed(1) + "%" : L("已内置", "Built-in");
      return el("tr", null,
        el("td", null, el("code", null, code)),
        el("td", null, m.native || m.name || code),
        el("td", null, m.dir === "rtl" ? "RTL" : "LTR"),
        el("td", null, cov ? `${cov.translated}/${cov.total} (${pct})` : pct),
      );
    });
    body.append(
      el("div", { class: "min-table-wrap" },
        el("table", null,
          el("thead", null, el("tr", null, el("th", null, "Code"), el("th", null, L("语言", "Language")), el("th", null, L("书写方向", "Dir")), el("th", null, L("覆盖率", "Coverage")))),
          el("tbody", null, ...rows),
        ),
      ),
    );
  });
}
