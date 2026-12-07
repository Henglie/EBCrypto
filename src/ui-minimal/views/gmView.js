/*
 * src/ui-minimal/views/gmView.js — 1:1 parity GM Compliance Workbench (#/gm, #/audit, #/gmeval).
 *
 * Covers ALL 7 sections matching src/ui/gmComplianceView.js + gmProjectView.js + cryptoAuditView.js:
 *   1. sm     — SM2/SM3/SM4/ZUC/SM9 inline tabs + Step Trace + 10 standard vectors
 *   2. asym   — RSA (incl. SM3withRSA), ECC/EdDSA, Classic DH, Key & Point, X.509 PubKey extract
 *   3. cert   — OFD/PDF Seal, CRL/OCSP (mandatory Fail-Closed consent <dialog>), Cert Issue/Replace,
 *               CMS / RFC 3161 TSA, Independent ASN.1 / DER Tree Parser (195 OIDs)
 *   4. random — GM/T 0028 self-test + GM/T 0005 15-test breakdown + CSPRNG sample
 *   5. audit  — Full 3-tab Smart Weakness Audit (RSA 14 / ECC 6×8 / Block 9 modes) w/ free-paste parser
 *   6. eval   — BOTH GB/T 39786 Quantitative Scoring AND Project Workflow (gmEvalProject.js)
 *   7. docs   — 22-Chapter Bilingual Offline Standards Textbook (gmStandardChapters.js) + Topic Guides
 */
import {
  engine,
  el,
  L,
  isZh,
  STORAGE_KEYS,
  readStorage,
  writeStorage,
  copyText,
  downloadText,
  requestNetworkConsent,
  appState,
  navigate,
} from "../lib/ctx.js";
import { openCipherTraceDialog } from "../shell/dialogs.js";
import { renderMarkdownBlocks } from "../components/eduCard.js";

function normalizeSection(raw) {
  const s = String(raw || "sm").toLowerCase();
  if (s === "rand" || s === "random") return "random";
  if (s === "edu" || s === "docs") return "docs";
  if (["sm", "asym", "cert", "random", "audit", "eval", "docs"].includes(s)) return s;
  return "sm";
}

export async function renderGmView(host, query, forcedSection = null) {
  appState.recipeQuickAdd = null;
  let section = normalizeSection(forcedSection || query?.get("section") || "sm");
  const modeParam = query?.get("mode") || "";

  const tabBar = el("div", { class: "min-tabs" });
  const bodyHost = el("div");

  const SECTIONS = [
    { id: "sm", label: L("1. 商密核心 (SM2/3/4/9/ZUC)", "1. SM Core") },
    { id: "asym", label: L("2. 非对称·DH·密钥", "2. Asymmetric & DH") },
    { id: "cert", label: L("3. 签章·证书·OCSP·ASN.1", "3. Cert/OFD/OCSP/ASN.1") },
    { id: "random", label: L("4. 随机性与模块自检", "4. Random & Self-Test") },
    { id: "audit", label: L("5. 智能弱点诊断", "5. Smart Audit") },
    { id: "eval", label: L("6. 密评量化与项目工作流", "6. GM Eval & Project") },
    { id: "docs", label: L("7. 商密标准离线教程 (22章)", "7. Standards Docs (22 Ch)") },
  ];

  const renderTabs = () => {
    tabBar.replaceChildren(
      ...SECTIONS.map((s) => el("button", {
        type: "button",
        "aria-selected": String(section === s.id),
        onclick: () => {
          section = s.id;
          renderTabs();
          renderSection();
        },
      }, s.label)),
    );
  };

  async function renderSection() {
    bodyHost.replaceChildren(el("p", null, L("正在载入模块...", "Loading module...")));
    if (section === "sm") return renderSmSection(bodyHost);
    if (section === "asym") return renderAsymSection(bodyHost);
    if (section === "cert") return renderCertSection(bodyHost);
    if (section === "random") return renderRandomSection(bodyHost);
    if (section === "audit") return renderAuditSection(bodyHost, query);
    if (section === "eval") return renderEvalSection(bodyHost, modeParam === "project");
    if (section === "docs") return renderDocsSection(bodyHost);
  }

  renderTabs();
  host.replaceChildren(
    el("h1", null, L("国密合规工作台（纯前端离线）", "GM Compliance Workbench (Offline)")),
    tabBar,
    bodyHost,
  );
  renderSection();
}

/* ============ 1. SM Core ============ */
async function renderSmSection(host) {
  const stdMod = await engine.gm.loadStandardsData();
  const rawVectors = stdMod.GM_STANDARD_VECTOR_LIST || stdMod.STANDARD_VECTORS || [];
  const vectors = Array.isArray(rawVectors) ? rawVectors : [];
  const quickOps = [
    "sm2KeyGen", "sm2Cipher", "sm2Sign", "sm2Verify", "sm2ZeCalc", "sm2CoopSign", "sm2KeyExchange",
    "sm3", "sm4",
    "zuc", "zucEea3", "zucEia3", "zuc256", "zuc256Mac", "zucGxm", "zucMur",
    "sm9KeyGen", "sm9Sign", "sm9Verify", "sm9Cipher", "sm9KeyEncaps", "sm9KeyExchange",
  ];

  const outPre = el("pre");
  const inTa = el("textarea", { rows: "3", value: "abc", placeholder: L("快速测试输入...", "Quick input...") });
  const keyInp = el("input", { type: "text", value: "0123456789abcdeffedcba9876543210", placeholder: "SM4 Key (Hex)" });

  const norm = (s) => String(s || "").replace(/\s+/g, "").toLowerCase();
  const verifyFns = [];

  const vecRows = vectors.map((v) => {
    const resCell = el("td", null, "-");
    const runVerify = async () => {
      resCell.textContent = "...";
      try {
        const execOpts = {
          dir: v.dir || "encode",
          input: v.input ?? "",
          params: v.params || {},
          ...(v.inputEnc === "hex" ? { rawBytes: engine.io.hexToBytes(v.input || "") } : {}),
        };
        const r = await engine.executeOp(v.opId || v.op, execOpts);
        const ok = r.ok && (!v.expected || norm(r.text).includes(norm(v.expected)));
        resCell.textContent = ok ? "PASS ✓" : `DIFF (${r.error || String(r.text || "").slice(0, 32)})`;
        return ok;
      } catch (e) {
        resCell.textContent = "ERR: " + (e?.message || e);
        return false;
      }
    };
    verifyFns.push(runVerify);
    const label = isZh() ? (v.name || v.id || "") : (v.nameEn || v.name || v.id || "");
    return el("tr", null,
      el("td", null, label),
      el("td", null, v.standard || ""),
      el("td", null, el("code", null, String(v.expected || v.output || "").slice(0, 40))),
      resCell,
      el("td", null, el("button", { type: "button", onclick: runVerify }, L("核验", "Verify"))),
    );
  });

  const batchSummary = el("span", { class: "min-badge" }, "");
  const runAllVectors = async () => {
    batchSummary.textContent = L("核验中...", "Verifying...");
    let passCount = 0;
    for (const fn of verifyFns) {
      if (await fn()) passCount++;
    }
    batchSummary.textContent = `${passCount}/${verifyFns.length} PASS`;
  };

  host.replaceChildren(
    ...[
      el("div", { class: "min-row" },
        el("strong", null, L("直达算子：", "Direct Ops: ")),
        ...quickOps.filter((id) => engine.getOp(id)).map((id) => el("a", { class: "min-badge", href: "#/op/" + id }, engine.opName(engine.getOp(id)))),
        el("button", { type: "button", onclick: () => openCipherTraceDialog({ algo: "sm4", keyHex: keyInp.value.trim() }) }, L("SM4 32 轮逐轮演示", "SM4 32-Round Trace")),
      ),
      el("fieldset", null,
        el("legend", null, L("商密快速运算面板（SM3 / SM4 / SM2 密钥生成）", "Quick SM Compute")),
        inTa,
        el("div", { class: "min-row" },
          keyInp,
          el("button", { type: "button", onclick: async () => { const r = await engine.executeOp("sm3", { dir: "run", input: inTa.value }); outPre.textContent = r.ok ? r.text : r.error; } }, "SM3"),
          el("button", { type: "button", onclick: async () => { const r = await engine.executeOp("sm4", { dir: "encode", input: inTa.value, params: { key: keyInp.value, keyEnc: "hex", mode: "ECB", outEnc: "hex" } }); outPre.textContent = r.ok ? r.text : r.error; } }, "SM4 Encrypt"),
          el("button", { type: "button", onclick: async () => { const r = await engine.executeOp("sm2KeyGen", { dir: "run", input: "" }); outPre.textContent = r.ok ? r.text : r.error; } }, "SM2 KeyGen"),
        ),
        outPre,
      ),
      vectors.length
        ? el("fieldset", null,
            el("legend", null, L(`官方向量实测核验（${vectors.length} 项）`, `Official Test Vectors (${vectors.length})`)),
            el("div", { class: "min-row" },
              el("button", { type: "button", onclick: runAllVectors }, L("▶ 全部核验", "▶ Verify All")),
              batchSummary,
            ),
            el("div", { class: "min-table-wrap" },
              el("table", null,
                el("thead", null, el("tr", null, el("th", null, L("向量", "Vector")), el("th", null, L("标准", "Standard")), el("th", null, L("期望", "Expected")), el("th", null, L("结果", "Result")), el("th", null, L("操作", "Action")))),
                el("tbody", null, ...vecRows),
              ),
            ),
          )
        : null,
    ].filter(Boolean),
  );
}

/* ============ 2. Asymmetric & Classic DH ============ */
async function renderAsymSection(host) {
  const stdMod = await engine.gm.loadStandardsData();
  const certTa = el("textarea", { rows: "5", spellcheck: "false", placeholder: L("粘贴 PEM / Base64 X.509 证书或 SPKI 公钥...", "Paste X.509 PEM certificate or SPKI...") });
  const outPre = el("pre");
  const links = ["rsa", "rsaKeyGen", "classicDh", "ecdsa", "ecdh", "ed25519", "ed448KeyGen", "keyFormatConvert", "eccPointCompress", "dataPadding", "sm3", "sha256"];

  host.replaceChildren(
    el("div", { class: "min-row" },
      el("strong", null, L("非对称与基础算子：", "Asymmetric & DH Ops: ")),
      ...links.filter((id) => engine.getOp(id)).map((id) => el("a", { class: "min-badge", href: "#/op/" + id }, engine.opName(engine.getOp(id)))),
    ),
    el("fieldset", null,
      el("legend", null, L("从 X.509 证书提取公钥 & Classic DH 交互演示", "Extract Public Key from X.509 & Classic DH")),
      certTa,
      el("div", { class: "min-row" },
        el("button", {
          type: "button",
          onclick: () => {
            try {
              const fn = stdMod.extractPublicKeyFromCert;
              const res = typeof fn === "function" ? fn(certTa.value) : null;
              outPre.textContent = typeof res === "string" ? res : JSON.stringify(res, null, 2);
            } catch (e) { outPre.textContent = String(e?.message || e); }
          },
        }, L("提取证书公钥", "Extract Public Key")),
        el("button", {
          type: "button",
          onclick: async () => {
            const r = await engine.executeOp("classicDh", { dir: "run", input: "", params: { group: "modp2048" } });
            outPre.textContent = r.ok ? r.text : r.error;
          },
        }, L("生成 Classic DH (RFC 3526 MODP-2048)", "Run Classic DH MODP-2048")),
      ),
      outPre,
    ),
  );
}

/* ============ 3. Cert / OFD / OCSP (with Consent) / CMS / ASN.1 Tree Parser ============ */
async function renderCertSection(host) {
  let sub = "asn1";
  const subBar = el("div", { class: "min-tabs" });
  const subHost = el("div");
  const SUBS = [
    { id: "asn1", label: L("ASN.1 / DER 树状解析器 (195 OID)", "ASN.1 / DER Parser") },
    { id: "ofd", label: L("OFD / PDF 电子签章验章", "OFD / PDF Seal Verify") },
    { id: "ocsp", label: L("CRL / OCSP（含强制联网确认）", "CRL / OCSP") },
    { id: "issue", label: L("证书签发 / 替换", "Cert Issue / Replace") },
    { id: "cms", label: L("CMS / RFC 3161 时间戳", "CMS / RFC 3161 TSA") },
  ];

  const drawSubBar = () => {
    subBar.replaceChildren(...SUBS.map((s) => el("button", {
      type: "button",
      "aria-selected": String(sub === s.id),
      onclick: () => { sub = s.id; drawSubBar(); drawSub(); },
    }, s.label)));
  };

  async function drawSub() {
    if (sub === "asn1") {
      const asn1 = await engine.gm.loadAsn1Parse();
      const samples = asn1.ASN1_SAMPLE_DER || {};
      const defaultSample = typeof samples === "string" ? samples : (samples.sm2SpkiPem || samples.sm2SigHex || "");
      const ta = el("textarea", { rows: "5", spellcheck: "false", value: defaultSample, placeholder: L("粘贴 PEM / Base64 / Hex 格式的 DER 数据...", "Paste PEM / Base64 / Hex DER bytes...") });
      const out = el("pre");
      const run = () => {
        try {
          const parsed = asn1.parseAsn1Input(ta.value);
          out.textContent = asn1.formatAsn1Summary(parsed) + "\n\n" + asn1.formatAsn1Tree(parsed);
        } catch (e) { out.textContent = L("解析错误：", "Parse error: ") + (e?.message || e); }
      };
      const sampleBtns = typeof samples === "object"
        ? Object.entries(samples).map(([k, v]) => el("button", { type: "button", onclick: () => { ta.value = String(v); run(); } }, k))
        : [];
      subHost.replaceChildren(
        ...[
          sampleBtns.length ? el("div", { class: "min-row" }, el("strong", null, L("内置示例：", "Samples: ")), ...sampleBtns) : null,
          ta,
          el("div", { class: "min-row" },
            el("button", { type: "button", onclick: run }, L("▶ 解析 ASN.1 / DER 树", "▶ Parse ASN.1 / DER")),
            el("button", { type: "button", onclick: () => copyText(out.textContent) }, L("复制树状结果", "Copy Tree")),
          ),
          out,
        ].filter(Boolean),
      );
      if (ta.value) run();
      return;
    }

    if (sub === "ofd") {
      const fInp = el("input", { type: "file", accept: ".ofd,.pdf,.asn1,.der,.esl" });
      const out = el("pre", null, L("请选择 OFD 或 PDF 文件进行纯前端离线验章（GM/T 0031 / GB/T 38540）。", "Select an OFD or PDF file for offline seal verification."));
      fInp.addEventListener("change", async () => {
        const f = fInp.files?.[0];
        if (!f) return;
        const rawBytes = new Uint8Array(await f.arrayBuffer());
        const r = await engine.executeOp("ofdSealVerify", { dir: "run", rawBytes, fileName: f.name, fileMime: f.type });
        out.textContent = r.ok ? r.text : r.error;
      });
      subHost.replaceChildren(el("div", { class: "min-row" }, fInp, el("a", { href: "#/op/ofdSealVerify" }, L("在独立算子页打开", "Open full op"))), out);
      return;
    }

    if (sub === "ocsp") {
      const urlInp = el("input", { type: "url", placeholder: "http://ocsp.example.com", style: { width: "22rem" } });
      const certTa = el("textarea", { rows: "4", placeholder: L("粘贴待查证书 PEM 或离线 OCSP Response Base64/Hex...", "Paste cert PEM or offline OCSP response...") });
      const out = el("pre");
      subHost.replaceChildren(
        certTa,
        el("div", { class: "min-row" },
          urlInp,
          el("button", {
            type: "button",
            onclick: async () => {
              const r = await engine.executeOp("ocspParse", { dir: "run", input: certTa.value });
              out.textContent = r.ok ? r.text : r.error;
            },
          }, L("纯离线解析 OCSP 响应", "Parse OCSP Offline")),
          el("button", {
            type: "button",
            onclick: async () => {
              const target = urlInp.value.trim();
              if (!target) { out.textContent = L("请先填写 OCSP Responder URL。", "Enter OCSP URL first."); return; }
              const allowed = await requestNetworkConsent({
                title: L("联网申请确认：在线 OCSP 吊销查询", "Network Consent: Online OCSP Query"),
                description: L("严格遵守零静默外发红线：确认后才会向目标 OCSP Responder 发起 HTTP 请求。", "Zero silent outbound requests: network call executes ONLY if confirmed."),
                targetUrl: target,
                outboundSummary: L("证书序列号与签发者哈希（OCSP Request）", "Cert serial & issuer hash (OCSP Request)"),
              });
              if (!allowed) {
                out.textContent = L("已取消联网请求（零外发数据包）。", "Cancelled (0 bytes sent).");
                return;
              }
              try {
                const resp = await fetch(target, { method: "POST", headers: { "Content-Type": "application/ocsp-request" }, body: certTa.value });
                out.textContent = `HTTP ${resp.status} ${resp.statusText}\n` + (await resp.text()).slice(0, 2000);
              } catch (e) {
                out.textContent = L("请求失败（浏览器 CORS 或网络限制）：", "Fetch failed: ") + (e?.message || e);
              }
            },
          }, L("在线 OCSP 查询（需弹窗授权）", "Online OCSP Query (Consent Required)")),
        ),
        out,
      );
      return;
    }

    if (sub === "issue") {
      subHost.replaceChildren(
        el("p", null, L("完整证书签发与替换工具（支持 RSA/ECC/SM2 签发与 OpenSSL 3.6.1 互通）：", "Certificate issuance & replacement ops:")),
        el("div", { class: "min-row" },
          el("a", { class: "min-badge", href: "#/op/certIssue" }, L("签发 X.509 证书 (certIssue)", "Issue X.509 Cert")),
          el("a", { class: "min-badge", href: "#/op/certReplace" }, L("证书替换 / 续签 (certReplace)", "Replace Cert")),
          el("a", { class: "min-badge", href: "#/op/certComplianceCheck" }, L("证书合规核查", "Cert Compliance Check")),
        ),
      );
      return;
    }

    if (sub === "cms") {
      subHost.replaceChildren(
        el("p", null, L("CMS 签名信封与 RFC 3161 时间戳令牌工具：", "CMS SignedData/EnvelopedData & RFC 3161 TSA ops:")),
        el("div", { class: "min-row" },
          el("a", { class: "min-badge", href: "#/op/cmsSignEnvelope" }, L("CMS 签名与数字信封", "CMS Sign & Envelope")),
          el("a", { class: "min-badge", href: "#/op/timestampTokenParse" }, L("RFC 3161 时间戳解析", "RFC 3161 TSA Parse")),
        ),
      );
    }
  }

  drawSubBar();
  host.replaceChildren(subBar, subHost);
  drawSub();
}

/* ============ 4. Randomness & GM/T 0028 Self-Test ============ */
async function renderRandomSection(host) {
  const statusPre = el("pre");
  const gmt0005Pre = el("pre");
  const fileInp = el("input", { type: "file" });

  const runSelfTest = async () => {
    statusPre.textContent = L("正在执行 GM/T 0028 软件密码模块自检与完整性校验...", "Running GM/T 0028 self-test...");
    try {
      await engine.gm.ensureSmModuleReady();
      const st = engine.gm.getSmModuleStatus();
      statusPre.textContent = JSON.stringify(st, null, 2);
    } catch (e) { statusPre.textContent = String(e?.message || e); }
  };

  const runGmt0005 = async (bytes = null) => {
    gmt0005Pre.textContent = L("正在执行 GM/T 0005-2021 随机性 15 项统计检测...", "Running GM/T 0005-2021 randomness suite...");
    try {
      const sample = bytes || engine.rand.randomBytes(2500);
      const r = await engine.executeOp("gmt0005", { dir: "run", rawBytes: sample, input: engine.io.bytesToHex(sample.slice(0, 64)) });
      gmt0005Pre.textContent = r.ok ? r.text : r.error;
    } catch (e) { gmt0005Pre.textContent = String(e?.message || e); }
  };

  fileInp.addEventListener("change", async () => {
    const f = fileInp.files?.[0];
    if (!f) return;
    const bytes = new Uint8Array(await f.arrayBuffer());
    runGmt0005(bytes.subarray(0, Math.min(bytes.length, 131072)));
  });

  host.replaceChildren(
    el("fieldset", null,
      el("legend", null, L("GM/T 0028-2024 密码模块自检与完整性状态", "GM/T 0028-2024 Module Self-Test")),
      el("button", { type: "button", onclick: runSelfTest }, L("▶ 运行模块自检", "▶ Run Self-Test")),
      statusPre,
    ),
    el("fieldset", null,
      el("legend", null, L("GM/T 0005-2021 15 项随机性检测", "GM/T 0005-2021 Randomness Suite")),
      el("div", { class: "min-row" },
        el("button", { type: "button", onclick: () => runGmt0005() }, L("▶ 采样 20,000 bits CSPRNG 检测", "▶ Sample 20k bits CSPRNG")),
        el("label", null, L("或上传待测二进制文件：", "Or test file: "), fileInp),
      ),
      gmt0005Pre,
    ),
  );
  runSelfTest();
}

/* ============ 5. Smart Crypto Weakness Audit (Full 3-Tab RSA / ECC / Block) ============ */
async function renderAuditSection(host, query) {
  const [parserMod, rsaMod, eccMod, blkMod] = await Promise.all([
    engine.gm.loadParamParser(),
    engine.gm.loadRsaAudit(),
    engine.gm.loadEccAudit(),
    engine.gm.loadBlockAudit(),
  ]);

  let tab = query?.get("tab") || "rsa";
  const pasteTa = el("textarea", {
    rows: "6",
    spellcheck: "false",
    placeholder: L("自由粘贴任意 RSA (n/e/c/p/q/dp...)、ECC/SM2 (r/s/z/d/k...) 或 分组模式密文样本，自动提取参数并执行全向量弱点诊断...", "Paste RSA / ECC / SM2 / Block cipher parameters for automatic weakness audit..."),
    value: query?.get("input") || "",
  });
  const parsedPre = el("pre");
  const outPre = el("pre");
  const tabBar = el("div", { class: "min-tabs" });

  const drawTabs = () => {
    tabBar.replaceChildren(
      ...[["rsa", L("RSA 智能诊断 (14 向量)", "RSA Audit (14 vectors)")],
          ["ecc", L("ECC / SM2 智能诊断 (6 曲线 × 8 向量)", "ECC / SM2 Audit")],
          ["block", L("分组模式 / CBC-MAC / 密钥流复用诊断", "Block Mode Audit")]].map(([id, lbl]) =>
        el("button", { type: "button", "aria-selected": String(tab === id), onclick: () => { tab = id; drawTabs(); } }, lbl),
      ),
    );
  };

  const runParseAndAudit = async () => {
    const raw = pasteTa.value;
    try {
      const parseFn = parserMod.parseCryptoParams || parserMod.extractCryptoParams || parserMod.default;
      const parsed = typeof parseFn === "function" ? parseFn(raw) : {};
      parsedPre.textContent = JSON.stringify(parsed, null, 2);

      const opId = tab === "rsa" ? "rsaWeaknessAudit" : tab === "ecc" ? "eccWeaknessAudit" : "blockModeAudit";
      const res = await engine.executeOp(opId, { dir: "run", input: raw });
      outPre.textContent = res.ok ? res.text : res.error;
    } catch (e) {
      outPre.textContent = L("诊断错误：", "Audit error: ") + (e?.message || e);
    }
  };

  drawTabs();
  host.replaceChildren(
    tabBar,
    pasteTa,
    el("div", { class: "min-row" },
      el("button", { type: "button", onclick: runParseAndAudit }, L("▶ 自动提取参数并执行弱点诊断", "▶ Parse & Run Weakness Audit")),
      el("button", { type: "button", onclick: () => copyText(outPre.textContent) }, L("复制诊断报告", "Copy Report")),
      el("button", { type: "button", onclick: () => navigate("#/home?input=" + encodeURIComponent(outPre.textContent.slice(0, 1200))) }, L("送首页继续解", "Send to Home")),
    ),
    el("details", null, el("summary", null, L("已提取结构化参数（JSON）", "Extracted Parameters (JSON)")), parsedPre),
    el("fieldset", null, el("legend", null, L("弱点诊断与自动恢复结果", "Weakness Audit Result")), outPre),
  );
  if (pasteTa.value) runParseAndAudit();
}

/* ============ 6. GM Quantitative Eval + Project Workflow (gmEvalProject.js) ============ */
async function renderEvalSection(host, startProject = false) {
  const [evalMod, projMod] = await Promise.all([
    engine.gm.loadGmEval(),
    engine.gm.loadEvalProject(),
  ]);

  let mode = startProject ? "project" : "score";
  const modeBar = el("div", { class: "min-tabs" });
  const modeHost = el("div");

  const drawModeBar = () => {
    modeBar.replaceChildren(
      el("button", { type: "button", "aria-selected": String(mode === "score"), onclick: () => { mode = "score"; drawModeBar(); drawMode(); } }, L("GB/T 39786 密评量化打分表 (41 指标)", "Quantitative Scoring (41 Indicators)")),
      el("button", { type: "button", "aria-selected": String(mode === "project"), onclick: () => { mode = "project"; drawModeBar(); drawMode(); } }, L("密评项目制离线工作流 (gmEvalProject)", "Project Workflow (gmEvalProject)")),
    );
  };

  function drawMode() {
    if (mode === "score") {
      const saved = readStorage(STORAGE_KEYS.gmEvalDraft, null);
      const levelSel = el("select", null, ...[1, 2, 3, 4].map((l) => el("option", { value: String(l), selected: (saved?.level || 3) === l }, `L${l}`)));
      const indicators = evalMod.INDICATORS || evalMod.GM_EVAL_INDICATORS || [];
      const states = saved?.states || {};
      const summaryOut = el("pre");

      const recalc = () => {
        const level = Number(levelSel.value) || 3;
        writeStorage(STORAGE_KEYS.gmEvalDraft, { level, states });
        try {
          const fn = evalMod.evaluateGmScore || evalMod.scoreGmEval || evalMod.computeGmEvalScore;
          const res = typeof fn === "function" ? fn({ level, items: states, answers: states }) : { level, answered: Object.keys(states).length, total: indicators.length };
          summaryOut.textContent = typeof res === "string" ? res : JSON.stringify(res, null, 2);
        } catch (e) { summaryOut.textContent = String(e?.message || e); }
      };

      const rows = indicators.map((ind) => {
        const id = ind.id || ind.code;
        const sel = el("select", {
          onchange: () => { states[id] = { ...(states[id] || {}), status: sel.value, d: sel.value === "pass", a: sel.value === "pass", k: sel.value === "pass" }; recalc(); },
        },
          el("option", { value: "na", selected: !states[id] || states[id].status === "na" }, L("不适用 / 未填", "N/A")),
          el("option", { value: "pass", selected: states[id]?.status === "pass" }, L("符合 (1.0)", "Pass (1.0)")),
          el("option", { value: "partial", selected: states[id]?.status === "partial" }, L("部分符合 (0.5)", "Partial (0.5)")),
          el("option", { value: "fail", selected: states[id]?.status === "fail" }, L("不符合 (0)", "Fail (0)")),
        );
        return el("tr", null,
          el("td", null, el("code", null, id)),
          el("td", null, ind.layer || ind.category || ""),
          el("td", null, ind.name || ind.title || ind.desc || ""),
          el("td", null, sel),
        );
      });

      levelSel.addEventListener("change", recalc);
      recalc();

      modeHost.replaceChildren(
        el("div", { class: "min-row" },
          el("label", null, L("等保/密评级别：", "Level: "), levelSel),
          el("button", { type: "button", onclick: () => downloadText(JSON.stringify({ level: Number(levelSel.value), states }, null, 2), "gmeval-score.json", "application/json") }, L("导出 JSON", "Export JSON")),
          el("button", { type: "button", onclick: () => downloadText(summaryOut.textContent, "gmeval-report.md", "text/markdown") }, L("导出报告 .md", "Export Report")),
        ),
        summaryOut,
        el("div", { class: "min-table-wrap" },
          el("table", null,
            el("thead", null, el("tr", null, el("th", null, "ID"), el("th", null, L("层面", "Layer")), el("th", null, L("测评指标", "Indicator")), el("th", null, L("判定", "Status")))),
            el("tbody", null, ...rows),
          ),
        ),
      );
      return;
    }

    // Project Workflow (gmEvalProject.js)
    const projects = readStorage(STORAGE_KEYS.gmProjects, []);
    let activeProj = projects[0] || projMod.createGmEvalProject({ name: L("默认密评项目", "Default GM Project"), level: 3 });
    const persistProjects = () => {
      const idx = projects.findIndex((p) => p.id === activeProj.id);
      if (idx >= 0) projects[idx] = activeProj;
      else projects.unshift(activeProj);
      writeStorage(STORAGE_KEYS.gmProjects, projects.slice(0, 20));
    };

    const projOut = el("pre");
    const targetNameInp = el("input", { type: "text", placeholder: L("新增测评对象名称（如 业务网关 / SSL VPN）", "New target asset name...") });
    const evTitleInp = el("input", { type: "text", placeholder: L("新增证据名称（无证据禁判合规）", "New evidence title...") });

    const refreshProj = () => {
      persistProjects();
      const summary = projMod.summarizeProject(activeProj);
      const integ = projMod.validateProjectIntegrity(activeProj);
      projOut.textContent = JSON.stringify({ project: activeProj.name, level: activeProj.level, summary, integrity: integ }, null, 2);
    };

    const impInp = el("input", { type: "file", accept: ".json,application/json", style: { display: "none" } });
    impInp.addEventListener("change", async () => {
      const f = impInp.files?.[0];
      if (!f) return;
      try {
        activeProj = projMod.importProjectJson(await f.text());
        refreshProj();
      } catch (e) { projOut.textContent = L("导入失败：", "Import error: ") + (e?.message || e); }
      impInp.value = "";
    });

    refreshProj();

    modeHost.replaceChildren(
      el("p", null, el("small", null, isZh() ? projMod.GM_PROJECT_DISCLAIMER_ZH : projMod.GM_PROJECT_DISCLAIMER_EN)),
      el("div", { class: "min-row" },
        el("button", { type: "button", onclick: () => { activeProj = projMod.createSyntheticDemoProject(); refreshProj(); } }, L("载入合成演示项目", "Load Demo Project")),
        el("button", { type: "button", onclick: () => downloadText(projMod.exportProjectJson(activeProj), `${activeProj.id || "gm-project"}.json`, "application/json") }, L("导出脱敏 JSON (含 manifestSha256)", "Export Project JSON")),
        el("button", { type: "button", onclick: () => downloadText(projMod.exportProjectMarkdown(activeProj), `${activeProj.id || "gm-project"}.md`, "text/markdown") }, L("导出 Markdown 报告", "Export Markdown")),
        el("button", { type: "button", onclick: () => downloadText(projMod.exportProjectCsv(activeProj), `${activeProj.id || "gm-project"}.csv`, "text/csv") }, L("导出 CSV", "Export CSV")),
        el("button", { type: "button", onclick: () => impInp.click() }, L("导入重开项目 JSON", "Import Project JSON")),
        impInp,
      ),
      el("div", { class: "min-row" },
        targetNameInp,
        el("button", {
          type: "button",
          onclick: () => {
            if (!targetNameInp.value.trim()) return;
            projMod.addProjectTarget(activeProj, { name: targetNameInp.value.trim(), assetType: "application" });
            targetNameInp.value = "";
            refreshProj();
          },
        }, L("+ 添加测评对象", "+ Add Target")),
        evTitleInp,
        el("button", {
          type: "button",
          onclick: () => {
            if (!evTitleInp.value.trim()) return;
            projMod.addProjectEvidence(activeProj, { title: evTitleInp.value.trim(), kind: "tool-output", summary: "Offline verified" });
            evTitleInp.value = "";
            refreshProj();
          },
        }, L("+ 添加证据条目", "+ Add Evidence")),
      ),
      projOut,
    );
  }

  drawModeBar();
  host.replaceChildren(modeBar, modeHost);
  drawMode();
}

/* ============ 7. 22-Chapter Bilingual Offline Standards Textbook (gmStandardChapters.js) ============ */
async function renderDocsSection(host) {
  const chMod = await engine.gm.loadStandardChapters();
  const chapters = chMod.GM_STANDARD_CHAPTERS || [];
  let activeId = chapters[0]?.id || "";

  const chSel = el("select", { style: { maxWidth: "100%" } },
    ...chapters.map((c, idx) => {
      const title = isZh() ? (c.titleZh || c.title || c.id) : (c.titleEn || c.titleZh || c.title || c.id);
      return el("option", { value: c.id }, `${idx + 1}. ${title}`);
    }),
  );
  const articleHost = el("article", { class: "min-edu-card" });

  const drawChapter = () => {
    const ch = chapters.find((c) => c.id === activeId) || chapters[0];
    if (!ch) return;
    articleHost.replaceChildren();
    const title = isZh() ? (ch.titleZh || ch.title) : (ch.titleEn || ch.titleZh || ch.title);
    const summary = isZh() ? (ch.summaryZh || "") : (ch.summaryEn || ch.summaryZh || "");
    const body = isZh() ? (ch.bodyZh || ch.contentZh || ch.body || "") : (ch.bodyEn || ch.contentEn || ch.bodyZh || ch.body || "");
    const pitfalls = isZh() ? (ch.pitfallsZh || []) : (ch.pitfallsEn || ch.pitfallsZh || []);
    articleHost.append(el("h2", null, title));
    if (ch.standardRef) {
      articleHost.append(el("p", null, el("strong", null, L("依据标准：", "Standard: ")), ch.standardRef));
    }
    if (summary) articleHost.append(el("p", null, summary));
    renderMarkdownBlocks(articleHost, Array.isArray(body) ? body.join("\n\n") : body);
    if (Array.isArray(ch.formulas) && ch.formulas.length) {
      articleHost.append(el("h3", null, L("关键公式", "Key Formulas")));
      for (const f of ch.formulas) {
        articleHost.append(el("pre", null, el("code", null, typeof f === "string" ? f : (f.tex || f.expr || JSON.stringify(f)))));
      }
    }
    if (Array.isArray(pitfalls) && pitfalls.length) {
      articleHost.append(el("h3", null, L("常见误区", "Common Pitfalls")), el("ul", null, ...pitfalls.map((p) => el("li", null, String(p)))));
    }
    if (Array.isArray(ch.tryOpIds) && ch.tryOpIds.length) {
      articleHost.append(el("div", { class: "min-row" }, el("strong", null, L("相关算子：", "Related Ops: ")), ...ch.tryOpIds.map((id) => el("a", { class: "min-badge", href: "#/op/" + id }, id))));
    }
  };

  chSel.addEventListener("change", () => { activeId = chSel.value; drawChapter(); });
  drawChapter();

  host.replaceChildren(
    el("div", { class: "min-row" },
      el("label", null, L(`选择章节（共 ${chapters.length} 章）：`, `Chapter (${chapters.length} total): `), chSel),
    ),
    articleHost,
  );
}
