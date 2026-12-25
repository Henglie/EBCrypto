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
import { renderUnifiedMinimalRsa } from "../components/rsaCtfWorkbench.js";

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
        el("button", {
          type: "button",
          onclick: () => openCipherTraceDialog({
            algo: "SM4",
            mode: "ECB",
            padding: "pkcs7",
            dir: "encrypt",
            inputHex: inTa.value.trim() || "0123456789abcdeffedcba9876543210",
            dataEnc: /^[0-9a-fA-F]{32,}$/.test(inTa.value.trim()) ? "hex" : "utf8",
            keyHex: keyInp.value.trim() || "0123456789abcdeffedcba9876543210",
            keyEnc: "hex",
          }),
        }, L("SM4 32 轮逐轮演示", "SM4 32-Round Trace")),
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

/* ============ 2. Asymmetric & Classic DH (registered opIds + SM3withRSA / ECC-EdDSA / DH) ============ */
async function renderAsymSection(host) {
  const stdMod = await engine.gm.loadStandardsData();
  const certTa = el("textarea", { rows: "5", spellcheck: "false", placeholder: L("粘贴 PEM / Base64 X.509 证书或 SPKI 公钥...", "Paste X.509 PEM certificate or SPKI...") });
  const outPre = el("pre");

  const groups = [
    {
      label: L("RSA 与 SM3withRSA：", "RSA & SM3withRSA: "),
      ids: ["rsa", "rsaGenKeyPair", "rsaSign", "rsaVerify", "rsaOaepEnc", "rsaOaepDec"],
    },
    {
      label: L("ECC / ECDSA / EdDSA / X25519：", "ECC / ECDSA / EdDSA / X25519: "),
      ids: ["ecdsaKeyGen", "ecdsaSign", "ecdsaVerify", "ecdsaSigConvert", "ecdhP", "ed25519KeyGen", "ed25519Sign", "ed25519Verify", "ed448KeyGen", "ed448Sign", "ed448Verify", "x25519KeyGen", "x25519Shared", "x448KeyGen", "x448Shared"],
    },
    {
      label: L("经典 DH / DSA / 密钥与点格式：", "Classic DH / DSA / Keys & Points: "),
      ids: ["classicDh", "dsaParamGen", "keyFormatConvert", "eccPointCompress", "dataPadding", "sm3", "sha256"],
    },
  ];

  const linkRows = groups.map((g) => {
    const valid = g.ids.filter((id) => engine.getOp(id));
    return el("div", { class: "min-row" },
      el("strong", null, g.label),
      ...valid.map((id) => el("a", { class: "min-badge", href: "#/op/" + encodeURIComponent(id) }, engine.opName(engine.getOp(id)))),
    );
  });

  const oidsNote = stdMod.SM3_DIGEST_INFO_OIDS
    ? Object.entries(stdMod.SM3_DIGEST_INFO_OIDS).map(([k, v]) => `${k}: ${v}`).join(" · ")
    : "SM3withRSA OID 1.2.156.10197.1.504";

  host.replaceChildren(
    ...linkRows,
    el("fieldset", null,
      el("legend", null, L("从 X.509 证书提取公钥 & Classic DH / SM3withRSA 快捷演示", "Extract X.509 Public Key, Classic DH & SM3withRSA")),
      el("p", null, el("small", null, L("SM3withRSA 标准 OID 参考：", "SM3withRSA OIDs: ") + oidsNote)),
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
        el("button", {
          type: "button",
          onclick: async () => {
            const r = await engine.executeOp("ecdsaKeyGen", { dir: "run", input: "" });
            outPre.textContent = r.ok ? r.text : r.error;
          },
        }, L("生成 ECDSA P-256 密钥对", "Generate ECDSA KeyPair")),
        el("button", {
          type: "button",
          onclick: async () => {
            const r = await engine.executeOp("ed25519KeyGen", { dir: "run", input: "" });
            outPre.textContent = r.ok ? r.text : r.error;
          },
        }, L("生成 Ed25519 密钥对", "Generate Ed25519 KeyPair")),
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
      // RFC 6960 DER OCSPRequest / CRL verification via ocspTool.js + mandatory consent dialog
      const leafTa = el("textarea", { rows: "4", spellcheck: "false", placeholder: L("待检终端证书 PEM / DER (Base64/Hex)...", "Leaf certificate PEM / DER (Base64/Hex)...") });
      const issuerTa = el("textarea", { rows: "4", spellcheck: "false", placeholder: L("签发者 CA 证书 PEM / DER（必填以构造 CertID 与验签）...", "Issuer CA certificate PEM / DER (required for CertID & verify)...") });
      const crlTa = el("textarea", { rows: "3", spellcheck: "false", placeholder: L("可选：离线 CRL PEM / DER...", "Optional: offline CRL PEM / DER...") });
      const respTa = el("textarea", { rows: "3", spellcheck: "false", placeholder: L("可选：离线 OCSPResponse Base64 / Hex...", "Optional: offline OCSPResponse Base64 / Hex...") });
      const urlInp = el("input", { type: "url", placeholder: L("可选 OCSP URL（留空则自动读取证书 AIA）", "Optional OCSP URL (defaults to cert AIA)"), style: { width: "22rem" } });
      const hashSel = el("select", null,
        el("option", { value: "SHA-256", selected: true }, "SHA-256"),
        el("option", { value: "SHA-1" }, "SHA-1"),
        el("option", { value: "SM3" }, "SM3 (GM/T 0015)"),
      );
      const out = el("pre");

      const runRevocation = async (online) => {
        out.textContent = online ? L("正在请求授权并发起 RFC 6960 DER OCSP 查询...", "Requesting consent & running RFC 6960 DER OCSP query...") : L("正在执行离线 CRL / OCSP 核验...", "Running offline CRL / OCSP verification...");
        try {
          const ocspMod = await engine.gm.loadOcsp();
          const res = await ocspMod.checkCertRevocation({
            leafCert: leafTa.value.trim(),
            issuerCert: issuerTa.value.trim(),
            crl: crlTa.value.trim() || undefined,
            ocspResponse: respTa.value.trim() || undefined,
            ocspUrl: urlInp.value.trim() || undefined,
            hashAlg: hashSel.value,
            sm2Id: "auto",
            online,
            confirmNetwork: online
              ? (reqInfo) => requestNetworkConsent({
                  title: L("联网申请确认：在线 RFC 6960 OCSP 吊销查询", "Network Consent: Online RFC 6960 OCSP Query"),
                  description: L("严格遵守零静默外发红线：确认后将使用 DER 编码的 OCSPRequest 向目标 Responder 发起单次查询并离线验签响应。", "Zero silent outbound requests: sends RFC 6960 DER OCSPRequest ONLY if confirmed."),
                  targetUrl: reqInfo?.url || urlInp.value.trim() || "(Cert AIA OCSP URI)",
                  outboundSummary: L(
                    `application/ocsp-request DER (${reqInfo?.requestBytes?.length || "RFC 6960"} B，含 CertID 哈希与证书序列号，不含私钥)`,
                    `application/ocsp-request DER (CertID hashes & serial only, no private key)`,
                  ),
                })
              : undefined,
          });
          out.textContent = typeof ocspMod.formatRevocationReport === "function"
            ? ocspMod.formatRevocationReport(res)
            : JSON.stringify(res, null, 2);
        } catch (e) {
          out.textContent = (e?.code ? `[${e.code}] ` : "") + (e?.message || e);
        }
      };

      subHost.replaceChildren(
        el("div", { class: "min-io-grid" },
          el("fieldset", null, el("legend", null, L("待检证书 (Leaf Cert)", "Leaf Certificate")), leafTa),
          el("fieldset", null, el("legend", null, L("签发 CA 证书 (Issuer Cert)", "Issuer CA Certificate")), issuerTa),
          el("fieldset", null, el("legend", null, L("离线 CRL（可选）", "Offline CRL (Optional)")), crlTa),
          el("fieldset", null, el("legend", null, L("离线 OCSP 响应（可选）", "Offline OCSP Response (Optional)")), respTa),
        ),
        el("div", { class: "min-row" },
          el("label", null, "OCSP URL: ", urlInp),
          el("label", null, L("CertID 摘要：", "Hash: "), hashSel),
        ),
        el("div", { class: "min-row" },
          el("button", { type: "button", onclick: () => runRevocation(false) }, L("离线 CRL / OCSP 核验", "Verify Offline (CRL/OCSP)")),
          el("button", { type: "button", onclick: () => runRevocation(true) }, L("在线 RFC 6960 OCSP 查询（需确认弹窗）", "Online RFC 6960 OCSP (Consent Required)")),
          el("button", {
            type: "button",
            onclick: async () => {
              const r = await engine.executeOp("ocspParse", { dir: "run", input: respTa.value.trim() || leafTa.value.trim() });
              out.textContent = r.ok ? r.text : r.error;
            },
          }, L("解析原始 OCSP 消息", "Parse Raw OCSP")),
          el("button", {
            type: "button",
            onclick: async () => {
              const r = await engine.executeOp("certComplianceCheck", { dir: "run", input: leafTa.value.trim() });
              out.textContent = r.ok ? r.text : r.error;
            },
          }, L("证书合规检查", "Cert Compliance Check")),
          el("a", { href: "#/op/certRevocationCheck" }, L("完整吊销核验算子 →", "Full Revocation Op →")),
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

/* ============ 5. Smart Crypto Weakness Audit (Full 3-Tab RSA / ECC / Block, 1:1 parity) ============ */
const MIN_AUDIT_PRESETS = Object.freeze({
  rsa: [
    {
      id: "rsa-common-mod",
      zh: "RSA 共模攻击",
      en: "RSA Common Modulus",
      raw: [
        "n = 1000000000000000000000000000000000000112000000000000000000000000000000000002607",
        "e1 = 17",
        "c1 = 251033905062295240452509139456376480136371880295841010870868283198576153215524",
        "e2 = 65537",
        "c2 = 187264593584083515794338723632637525825387527961042014670967708528125454241969",
      ].join("\n"),
    },
    {
      id: "rsa-wiener",
      zh: "RSA Wiener 小 d",
      en: "RSA Wiener Small d",
      raw: [
        "n = 1500000000000000000000000000000000000524500000000000000000000000000000000013803",
        "e = 327534464887386305093576123838478260694683070048642072606356027607996737590513",
        "c = 1088207399463306069126678031951706541949661816007879701244692566013829658623444",
      ].join("\n"),
    },
    {
      id: "rsa-franklin-reiter",
      zh: "Franklin-Reiter 相关消息",
      en: "Franklin-Reiter Related",
      raw: [
        "n = 1400000000000000000000000000000000000359600000000000000000000000000000000002739",
        "e = 3",
        "c1 = 22817419639855341545122935420970425729690661643204239889039891374548527052101",
        "c2 = 357059389096209621465748078509277185494520263857727847907267339978346166932954",
        "hint = delta:12345",
      ].join("\n"),
    },
    {
      id: "rsa-dp-leak",
      zh: "RSA dp 泄漏分解",
      en: "RSA dp Leakage",
      raw: [
        "n = 1870000000000000000000000000000000000315000000000000000000000000000000000011223",
        "e = 65537",
        "c = 346744953497946748361113849170620366918247947166606941907028016956608728412744",
        "dp = 1504908677540931077101484657521705296321",
      ].join("\n"),
    },
  ],
  ecc: [
    {
      id: "ecc-reuse-k",
      zh: "ECDSA 重用随机数 k",
      en: "ECDSA Reused Nonce k",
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
    },
    {
      id: "sm2-linear-k",
      zh: "SM2 线性关系 k2 = a·k1 + b",
      en: "SM2 Linear Nonce",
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
    },
    {
      id: "sm2-weak-k-enc",
      zh: "SM2 加密弱随机数 k 区间搜索",
      en: "SM2 Weak-k Ciphertext",
      raw: [
        "curve = sm2p256v1",
        "pubkey = 0409f9df311e5421a150dd7d161e4bc5c672179fad1833fc076bb08ff356f35020ccea490ce26775a52dc6ea718cc1aa600aed05fbf35e084a6632f6072da9ad13",
        "ct = 04d0d299040f1250d852cd70822173c59f52ed6a3d227ff763c88b69c57731c07eabfc349e2f1d2118648ab14004516e12f6db21dd26bbf9425769c965f01be7a336a586e7915891408c5a893b0a8a033151c6599e5aa054a34f5e21e82007afcad51040d4f2c3be0c020fbd5b0feb4b56",
        "startK = 1",
        "endK = 100",
      ].join("\n"),
    },
  ],
  block: [
    {
      id: "block-ecb-dup",
      zh: "ECB 重复密文块实锤",
      en: "ECB Duplicate Blocks",
      relation: "single",
      raw: "ct1 = bf883ad38975eeacfd52b0eacd5e04465301d1251af08a9ea49cf85982d8df6ebf883ad38975eeacfd52b0eacd5e04469112f5ab06393ddadab691d5ac3e6042",
    },
    {
      id: "block-cbc-perturb",
      zh: "CBC 单块明文扰动传播",
      en: "CBC Perturbation",
      relation: "perturbation_experiment",
      raw: [
        "ct1 = e1bd476b961c386510fc1a78f7e0da794101b3d4095cd6a45512b907b0aac85c0a5486a3cd3a63c6795ea85a47dca5a3",
        "pt1 = BLOCK0_IDENTICALBLOCK1_ORIGINAL!BLOCK2_TAIL_END!",
        "ct2 = e1bd476b961c386510fc1a78f7e0da7983397bfeeae172f24f8cf7a3f57cd6891e8fb8c4a59c7d0b1726572bddef382a",
        "pt2 = BLOCK0_IDENTICALBLOCK1_MODIFIED!BLOCK2_TAIL_END!",
      ].join("\n"),
    },
    {
      id: "block-ctr-reuse",
      zh: "CTR / OFB 密钥流复用直接解密",
      en: "CTR / OFB Keystream Reuse",
      relation: "one_to_one_pairing",
      raw: [
        "ct1 = c4475ccd08077191c5d3952db52f13190b06fb359946e0e3fddbfcf20e2b7412",
        "pt1 = {\"user\":\"guest\",\"role\":\"viewer\"}",
        "ct2 = d90948d9161627d9b8da8f26a53e6e474c01e73ca316bfa2e4c4fcf70e3d7712",
      ].join("\n"),
    },
  ],
});

function parseMinKeyValue(raw) {
  const merged = [];
  for (const rawLine of String(raw || "").replace(/^\s*```[^\r\n]*$/gm, "").replace(/\\\r?\n/g, " ").split(/\r?\n/)) {
    const st = rawLine.trim();
    if (!st) continue;
    if (!merged.length) { merged.push(st); continue; }
    const prev = merged[merged.length - 1];
    const isNew = /^[a-zA-Z_][a-zA-Z0-9_]*\s*(?:=(?!=)|:)/.test(st);
    if (!isNew && /[:=]\s*$/.test(prev)) { merged[merged.length - 1] = `${prev} ${st}`; continue; }
    const pa = /^([a-zA-Z_][a-zA-Z0-9_]*)\s*(?:=|:(?!=))\s*([\s\S]*)$/.exec(prev);
    if (pa && !isNew && /^[0-9a-fA-F_]+$/.test(st) && /^(?:0[xX])?[0-9a-fA-F_]+$/.test(pa[2].trim())) {
      merged[merged.length - 1] = `${prev}${st}`;
      continue;
    }
    merged.push(st);
  }
  const vars = {};
  for (const line of merged) {
    const m = /^\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*[:=]\s*(.+?)\s*$/.exec(line);
    if (!m) continue;
    let val = m[2].trim();
    const fh = /^(?:bytes|bytearray)\.fromhex\(\s*['"]([^'"]+)['"]\s*\)$/i.exec(val);
    if (fh) val = fh[1].replace(/\s+/g, "");
    else if (/^[bB](["'])[\s\S]*\1$/.test(val)) val = val.slice(2, -1);
    else val = val.replace(/^["']|["']$/g, "");
    vars[m[1]] = val;
  }
  return vars;
}

function parseMinBlockSamples(raw) {
  const vars = parseMinKeyValue(raw);
  const byIdx = new Map();
  for (const [k, v] of Object.entries(vars)) {
    const m = /^(ct|pt)(\d*)$/i.exec(k);
    if (!m) continue;
    const idx = m[2] ? Math.max(0, Number(m[2]) - 1) : 0;
    if (!byIdx.has(idx)) byIdx.set(idx, { ct: "", pt: "" });
    byIdx.get(idx)[m[1].toLowerCase()] = v;
  }
  if (byIdx.size) return [...byIdx.entries()].sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  const lines = String(raw || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lines.map((ct) => ({ ct, pt: "" }));
}

async function renderAuditSection(host, query) {
  const [parserMod, rsaMod, eccMod, blkMod, cbcMod] = await Promise.all([
    engine.gm.loadParamParser(),
    engine.gm.loadRsaAudit(),
    engine.gm.loadEccAudit(),
    engine.gm.loadBlockAudit(),
    engine.gm.loadCbcMacForge(),
  ]);

  let tab = query?.get("tab") || "rsa";
  let blockRelation = "single";
  const pasteTa = el("textarea", {
    rows: "6",
    spellcheck: "false",
    placeholder: L("自由粘贴任意 RSA (n/e/c/p/q/dp/PEM...)、ECC/SM2 (r/s/z/d/k/ct...) 或 分组模式密文样本，自动识别预检并直接执行可触发诊断...", "Paste RSA / ECC / SM2 / Block cipher parameters for actionable weakness diagnostics..."),
    value: query?.get("input") || "",
  });
  const presetsRow = el("div", { class: "min-row" });
  const readinessWrap = el("div", { class: "min-row" });
  const statusEl = el("small", { style: { textAlign: "center" } }, "");
  const recoveredHost = el("div");
  const opsRow = el("div", { class: "min-row" });
  const diagTableHost = el("div", { class: "min-table-wrap" });
  const parsedPre = el("pre");
  const tabBar = el("div", { class: "min-tabs" });

  const relSel = el("select", null,
    el("option", { value: "single" }, L("单组密文", "Single Sample")),
    el("option", { value: "multi_independent" }, L("多组独立", "Multiple Independent")),
    el("option", { value: "multi_same_mode" }, L("多组同模式", "Multiple Same Mode")),
    el("option", { value: "one_to_one_pairing" }, L("一一配对 (已知明文)", "1-to-1 Pairing")),
    el("option", { value: "perturbation_experiment" }, L("扰动对照实验", "Perturbation Experiment")),
  );
  relSel.addEventListener("change", () => { blockRelation = relSel.value; refreshReadiness(); });
  const relWrap = el("div", { class: "min-row" }, el("label", null, L("分组样本关系：", "Relation: "), relSel));

  const statusText = (s) => {
    const k = String(s || "").toLowerCase();
    const map = {
      verified_recovered: L("已恢复并验算", "Recovered"),
      hit: L("正命中", "Hit"),
      heuristic_warn: L("启发命中", "Heuristic"),
      surviving: L("存活候选", "Candidate"),
      eliminated: L("已证伪", "Eliminated"),
      not_found_in_budget: L("预算内未命中", "Not Found"),
      not_applicable: L("不适用", "N/A"),
      skipped_recovered: L("已恢复跳过", "Skipped"),
      cancelled: L("已取消", "Cancelled"),
    };
    return map[k] || s || "-";
  };

  const renderRecoveredCards = (items, recOps) => {
    recoveredHost.replaceChildren();
    if (items.length) {
      const fs = el("fieldset", null, el("legend", null, L("已提取与恢复结果", "Recovered Results")));
      for (const it of items) {
        fs.append(el("div", { class: "min-row" },
          el("strong", null, it.label + ": "),
          el("code", null, it.value),
          el("button", { type: "button", onclick: () => copyText(it.value) }, L("复制", "Copy")),
          el("button", { type: "button", onclick: () => navigate("#/home?input=" + encodeURIComponent(it.value.slice(0, 1200))) }, L("送一把梭", "Magic")),
          it.opId && engine.getOp(it.opId)
            ? el("a", { class: "min-badge", href: "#/op/" + encodeURIComponent(it.opId) }, engine.opName(engine.getOp(it.opId)))
            : null,
        ));
      }
      recoveredHost.append(fs);
    }
    opsRow.replaceChildren();
    const validOps = [...new Set(recOps)].filter((id) => engine.getOp(id)).slice(0, 8);
    if (validOps.length) {
      opsRow.append(
        el("strong", null, L("推荐关联算子：", "Recommended Ops: ")),
        ...validOps.map((id) => el("a", { class: "min-badge", href: "#/op/" + encodeURIComponent(id) }, engine.opName(engine.getOp(id)))),
      );
    }
  };

  const runAudit = async (selectedId = null) => {
    const raw = pasteTa.value.trim();
    if (!raw) {
      statusEl.textContent = L("请先输入参数或选择内置示例。", "Enter parameters or choose a preset first.");
      return;
    }
    const t0 = Date.now();
    try {
      const parseFn = parserMod.parseCryptoParams;
      const parsed = typeof parseFn === "function" ? parseFn(raw) : {};
      parsedPre.textContent = JSON.stringify(parsed, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 2);

      const recItems = [];
      const recOps = [];
      let rows = [];

      if (tab === "rsa") {
        const res = rsaMod.analyzeRsaWeaknesses(raw, { maxMs: 5000, ...(selectedId ? { selectedAttacks: [selectedId] } : {}) });
        const rec = res.recovered || {};
        for (const pt of rec.plaintexts || []) {
          if (pt.flags?.length) recItems.push({ label: "Flag", value: pt.flags.join(", "), opId: "rsaCtfWorkbench" });
          if (pt.utf8) recItems.push({ label: L("恢复明文 (UTF-8)", "Plaintext (UTF-8)"), value: pt.utf8, opId: "rsaCtfWorkbench" });
          else if (pt.ascii) recItems.push({ label: L("恢复明文 (ASCII)", "Plaintext (ASCII)"), value: pt.ascii, opId: "rsaCtfWorkbench" });
          if (pt.mBigInt != null) recItems.push({ label: "m", value: String(pt.mBigInt), opId: "rsa" });
        }
        for (const k of ["p", "q", "d"]) if (rec[k] != null) recItems.push({ label: k, value: String(rec[k]), opId: "rsaParams" });
        rows = (res.diagnostics || []).map((d) => ({
          id: d.attackId,
          name: isZh() ? (d.nameZh || d.attackName) : (d.nameEn || d.attackName),
          status: d.status,
          reason: d.reason,
          opId: d.opId,
          runnable: d.attackId && d.attackId !== "param_advisory",
        }));
        recOps.push("rsaCtfWorkbench", "rsaWeaknessAudit", ...rows.filter((r) => /recovered|warn/.test(r.status) && r.opId).map((r) => r.opId));
        statusEl.textContent = `${Date.now() - t0} ms · ${res.summary || ""}`;
      } else if (tab === "ecc") {
        const vars = parseMinKeyValue(raw);
        const res = eccMod.analyzeEccWeaknesses({ ...vars, text: raw, ciphertext: vars.ct || vars.ciphertext }, { ...(selectedId ? { selectedAttacks: [selectedId] } : {}) });
        const rec = res.recovered || {};
        if (rec.plaintextUtf8) recItems.push({ label: L("恢复明文 (UTF-8)", "Plaintext (UTF-8)"), value: rec.plaintextUtf8, opId: "sm2Cipher" });
        if (rec.plaintextHex) recItems.push({ label: L("恢复明文 (Hex)", "Plaintext (Hex)"), value: rec.plaintextHex, opId: "sm2Cipher" });
        for (const k of ["d", "k", "d2"]) if (rec[k]) recItems.push({ label: k, value: String(rec[k]), opId: "sm2NonceRecover" });
        rows = (res.diagnostics || []).map((d) => ({
          id: d.attackId,
          name: isZh() ? (d.nameZh || d.attackName) : (d.nameEn || d.attackName),
          status: d.status,
          reason: d.reason,
          opId: d.opId,
          runnable: Boolean(d.attackId),
        }));
        recOps.push("eccWeaknessAudit", ...rows.filter((r) => /recovered|warn/.test(r.status) && r.opId).map((r) => r.opId));
        statusEl.textContent = `${Date.now() - t0} ms · ${res.summary || ""}`;
      } else {
        const samples = parseMinBlockSamples(raw);
        const known = samples.find((s) => s.pt);
        if (known && samples.length >= 2 && typeof cbcMod.keystreamRecoverDecrypt === "function") {
          for (const target of samples.filter((s) => s !== known && s.ct)) {
            try {
              const ks = cbcMod.keystreamRecoverDecrypt({ ct1: known.ct, pt1: known.pt, ct2: target.ct, ctEnc: "auto", ptEnc: "utf8" });
              if (ks?.pt2Utf8) recItems.push({ label: L("密钥流复用恢复明文", "Keystream Plaintext"), value: ks.pt2Utf8, opId: "keystreamReuse" });
              if (ks?.keystreamHex) recItems.push({ label: L("共享密钥流 (Hex)", "Keystream (Hex)"), value: ks.keystreamHex, opId: "keystreamReuse" });
              rows.push({
                id: "keystream_reuse",
                name: L("CTR / OFB 密钥流复用直接解密", "CTR / OFB Keystream Reuse Decrypt"),
                status: "verified_recovered",
                reason: ks?.pt2Utf8 || ks?.pt2Hex || "-",
                opId: "keystreamReuse",
                runnable: false,
              });
            } catch { /* ignore */ }
          }
        }
        const ptCount = samples.filter((s) => String(s.pt || "").trim().length > 0).length;
        const autoRel = samples.length <= 1
          ? "single"
          : blockRelation === "single"
            ? (ptCount === samples.length ? "perturbation_experiment" : ptCount > 0 ? "one_to_one_pairing" : "multi_same_mode")
            : (blockRelation === "perturbation_experiment" && ptCount < samples.length ? (ptCount > 0 ? "one_to_one_pairing" : "multi_same_mode") : blockRelation);
        const res = blkMod.analyzeBlockCiphertext({
          relation: autoRel,
          blockSize: 16,
          samples: samples.map((s) => ({ ciphertext: s.ct, plaintext: s.pt })),
        });
        if (res.hitModes?.length) recItems.push({ label: L("正命中模式", "Matched Modes"), value: res.hitModes.join(" / "), opId: "blockModeAudit" });
        for (const r of res.table || []) {
          rows.push({
            id: r.mode,
            name: r.mode,
            status: r.status,
            reason: Array.isArray(r.reasons) ? r.reasons.join("；") : (r.reason || "-"),
            opId: r.mode === "ECB" ? "sm4EcbCodebook" : r.mode === "CBC" ? "sm4CbcBitflip" : "keystreamReuse",
            runnable: false,
          });
        }
        for (const rc of res.riskConditions || []) recOps.push(...(rc.recommendedOpIds || []));
        recOps.push("blockModeAudit", "keystreamReuse");
        statusEl.textContent = `${Date.now() - t0} ms · ${res.summary || ""}`;
      }

      renderRecoveredCards(recItems, recOps);
      diagTableHost.replaceChildren(el("table", null,
        el("thead", null, el("tr", null,
          el("th", null, L("攻击项", "Attack")),
          el("th", null, L("结论", "Status")),
          el("th", null, L("数学依据", "Basis")),
          el("th", null, L("操作", "Action")),
        )),
        el("tbody", null, ...rows.map((r) => el("tr", null,
          el("td", null, r.name),
          el("td", null, statusText(r.status)),
          el("td", null, r.reason || "-"),
          el("td", null,
            r.runnable ? el("button", { type: "button", onclick: () => runAudit(r.id) }, L("单独复跑", "Run")) : null,
            r.opId && engine.getOp(r.opId) ? el("a", { class: "min-badge", href: "#/op/" + encodeURIComponent(r.opId) }, L("打开算子", "Open Op")) : null,
          ),
        ))),
      ));
    } catch (e) {
      statusEl.textContent = L("诊断错误：", "Audit error: ") + (e?.message || e);
    }
  };

  const refreshReadiness = () => {
    readinessWrap.replaceChildren(el("strong", null, L("实时攻击点预检（点击直接执行）：", "Live Attack Readiness (click to run): ")));
    const raw = pasteTa.value.trim();
    if (!raw) {
      readinessWrap.append(el("small", null, L("粘贴参数或点上方内置示例即可显示可执行项", "Paste input or pick a preset above")));
      return;
    }
    try {
      let attacks = [];
      if (tab === "rsa") {
        attacks = (rsaMod.recommendRsaAttacks(raw)?.attacks || []).filter((a) => a.readiness !== "missing_param");
      } else if (tab === "ecc") {
        const vars = parseMinKeyValue(raw);
        attacks = (eccMod.recommendEccAttacks({ ...vars, text: raw, ciphertext: vars.ct || vars.ciphertext })?.attacks || []).filter((a) => a.readiness !== "missing_param");
      } else {
        const samples = parseMinBlockSamples(raw);
        if (samples.length >= 2 && samples.some((s) => s.pt)) {
          attacks.push({ id: "keystream_reuse", nameZh: "CTR / OFB 密钥流复用解密", nameEn: "Keystream Reuse Decrypt", readiness: "high_hit" });
        }
        attacks.push({ id: null, nameZh: "9 种分组模式证伪推演", nameEn: "9-Mode Elimination", readiness: "ready" });
      }
      for (const a of attacks.slice(0, 8)) {
        const lbl = isZh() ? (a.nameZh || a.id) : (a.nameEn || a.id);
        readinessWrap.append(el("button", { type: "button", onclick: () => runAudit(a.id) }, `▶ ${lbl}`));
      }
    } catch { /* ignore */ }
  };

  const drawPresets = () => {
    relWrap.hidden = tab !== "block";
    presetsRow.replaceChildren(
      el("strong", null, L("内置一键示例：", "Examples: ")),
      ...(MIN_AUDIT_PRESETS[tab] || []).map((p) => el("button", {
        type: "button",
        onclick: () => {
          pasteTa.value = p.raw;
          if (p.relation) { blockRelation = p.relation; relSel.value = p.relation; }
          refreshReadiness();
          runAudit();
        },
      }, isZh() ? p.zh : p.en)),
    );
  };

  const rsaUnifiedHost = el("div");
  let rsaMounted = false;
  const nonRsaShell = el("div", null,
    presetsRow,
    relWrap,
    pasteTa,
    readinessWrap,
    el("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: "0.35rem", marginBlock: "0.5rem" } },
      el("button", { type: "button", onclick: () => runAudit() }, L("▶ 开始智能诊断", "▶ Run Diagnostics")),
      statusEl,
    ),
    recoveredHost,
    opsRow,
    diagTableHost,
    el("details", null, el("summary", null, L("已提取结构化参数（JSON）", "Extracted Parameters (JSON)")), parsedPre),
  );

  const syncAuditTab = () => {
    const isRsa = tab === "rsa";
    rsaUnifiedHost.hidden = !isRsa;
    nonRsaShell.hidden = isRsa;
    if (isRsa && !rsaMounted) {
      rsaMounted = true;
      renderUnifiedMinimalRsa(rsaUnifiedHost, { embedded: true, initialInput: query?.get("input") || "" });
    } else if (!isRsa) {
      drawPresets();
      refreshReadiness();
    }
  };

  const drawTabs = () => {
    tabBar.replaceChildren(
      ...[["rsa", L("RSA 智能诊断与 CTF 攻破", "RSA Smart Audit & CTF")],
          ["ecc", L("ECC / SM2 智能诊断", "ECC / SM2 Audit")],
          ["block", L("分组模式 / 密钥流复用诊断", "Block Mode Audit")]].map(([id, lbl]) =>
        el("button", {
          type: "button",
          "aria-selected": String(tab === id),
          onclick: () => { tab = id; drawTabs(); syncAuditTab(); },
        }, lbl),
      ),
    );
  };

  pasteTa.addEventListener("input", refreshReadiness);
  drawTabs();
  host.replaceChildren(tabBar, rsaUnifiedHost, nonRsaShell);
  syncAuditTab();
  if (tab !== "rsa" && pasteTa.value) runAudit();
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
      // GB39786_INDICATORS (41 items) + evaluateGmAssessment + D/A/K & management controls + exports
      const indicators = evalMod.GB39786_INDICATORS || [];
      const domains = evalMod.GB39786_DOMAINS || [];
      const domainNameMap = new Map(domains.map((d) => [d.id, isZh() ? d.name : (d.nameEn || d.name)]));
      const saved = readStorage(STORAGE_KEYS.gmEvalDraft, null);
      let evalState;
      try {
        evalState = saved && saved.indicators
          ? evalMod.normalizeGmEvalState(saved)
          : evalMod.getGmEvalTemplate(saved?.level || 3);
      } catch {
        evalState = evalMod.getGmEvalTemplate(3);
      }

      const levelSel = el("select", null, ...[1, 2, 3, 4].map((l) => el("option", { value: String(l), selected: evalState.level === l }, `L${l}`)));
      const sysInp = el("input", { type: "text", value: evalState.systemName || "", placeholder: L("被测信息系统名称...", "System Name..."), oninput: () => { evalState.systemName = sysInp.value; recalc(); } });
      const summaryOut = el("pre");
      const tbody = el("tbody");
      let lastEvalRes = null;

      const recalc = () => {
        writeStorage(STORAGE_KEYS.gmEvalDraft, evalState);
        try {
          const res = evalMod.evaluateGmAssessment(evalState);
          lastEvalRes = res;
          const domainLines = (res.domains || []).map((d) => `  - ${isZh() ? d.name : (d.nameEn || d.name)}: ${d.score != null ? Number(d.score).toFixed(2) : "-"} / ${d.effectiveWeight ?? d.nominalWeight ?? "-"} (${d.applicableCount}/${d.totalIndicatorCount ?? d.indicators?.length ?? "-"})`);
          const hrCount = Number(res.highRiskCount ?? (res.highRiskIndicators || []).length ?? 0);
          summaryOut.textContent = [
            `${L("综合结论", "Verdict")}: ${res.verdict || res.verdictCode || "-"}  |  ${L("总分", "Total Score")}: ${res.totalScore != null ? Number(res.totalScore).toFixed(2) : "-"} / 100  |  L${res.level}`,
            `${L("适用指标", "Applicable")}: ${res.summary?.applicableIndicators ?? "-"} / ${indicators.length}  |  ${L("高风险否决项", "High-Risk Veto")}: ${hrCount}${res.highRiskNotice ? ` (${res.highRiskNotice})` : ""}`,
            ...domainLines,
          ].join("\n");
        } catch (e) {
          summaryOut.textContent = L("计分错误：", "Scoring error: ") + (e?.message || e);
        }
      };

      const renderRows = () => {
        tbody.replaceChildren(
          ...indicators.map((ind) => {
            const st = evalState.indicators[ind.id] || { applicable: true, d: 0, a: 0, k: 0, status: "non_compliant" };
            evalState.indicators[ind.id] = st;
            const appChk = el("input", {
              type: "checkbox",
              checked: st.applicable !== false,
              onchange: () => { st.applicable = appChk.checked; renderRows(); recalc(); },
            });
            let ctrlCell;
            if (ind.kind === "technical") {
              const mkBit = (field, label) => el("label", { style: { marginInlineEnd: "0.4rem" } },
                el("input", {
                  type: "checkbox",
                  checked: Boolean(st[field]),
                  disabled: st.applicable === false,
                  onchange: (e) => { st[field] = e.target.checked ? 1 : 0; recalc(); },
                }),
                " ", label,
              );
              ctrlCell = el("td", null, mkBit("d", "D"), mkBit("a", "A"), mkBit("k", "K"));
            } else {
              const sel = el("select", {
                disabled: st.applicable === false,
                onchange: () => { st.status = sel.value; recalc(); },
              },
                el("option", { value: "compliant", selected: st.status === "compliant" }, L("符合 (1.0)", "Compliant (1.0)")),
                el("option", { value: "partial", selected: st.status === "partial" }, L("部分符合 (0.5)", "Partial (0.5)")),
                el("option", { value: "non_compliant", selected: !st.status || st.status === "non_compliant" }, L("不符合 (0)", "Non-Compliant (0)")),
              );
              ctrlCell = el("td", null, sel);
            }
            return el("tr", null,
              el("td", null, el("code", null, ind.id)),
              el("td", null, domainNameMap.get(ind.domain) || ind.domain || ""),
              el("td", null, isZh() ? (ind.name || ind.title) : (ind.nameEn || ind.name || ind.title)),
              el("td", null, el("label", null, appChk, " ", L("适用", "App."))),
              ctrlCell,
            );
          }),
        );
      };

      levelSel.addEventListener("change", () => {
        evalState = evalMod.getGmEvalTemplate(Number(levelSel.value) || 3);
        evalState.systemName = sysInp.value;
        renderRows();
        recalc();
      });

      renderRows();
      recalc();

      modeHost.replaceChildren(
        el("div", { class: "min-row" },
          el("label", null, L("密评级别：", "Level: "), levelSel),
          el("label", null, L("系统名称：", "System: "), sysInp),
          el("button", { type: "button", onclick: () => { evalState = evalMod.getGmEvalPreset("demo_l3"); levelSel.value = String(evalState.level); sysInp.value = evalState.systemName || ""; renderRows(); recalc(); } }, L("载入三级演示", "Demo L3")),
          el("button", { type: "button", onclick: () => { evalState = evalMod.getGmEvalPreset("high_risk_demo"); levelSel.value = String(evalState.level); sysInp.value = evalState.systemName || ""; renderRows(); recalc(); } }, L("高风险一票否决演示", "High-Risk Veto Demo")),
          el("button", { type: "button", onclick: () => { evalState = evalMod.getGmEvalTemplate(Number(levelSel.value) || 3, { preset: "compliant" }); renderRows(); recalc(); } }, L("全符合基线", "All Compliant")),
          el("button", { type: "button", onclick: () => downloadText(evalMod.exportGmEvalJson ? evalMod.exportGmEvalJson(evalState) : JSON.stringify(evalState, null, 2), "gmeval-score.json", "application/json") }, L("导出 JSON", "Export JSON")),
          el("button", { type: "button", onclick: () => { if (lastEvalRes) downloadText(evalMod.exportGmEvalMarkdown ? evalMod.exportGmEvalMarkdown(lastEvalRes) : summaryOut.textContent, "gmeval-report.md", "text/markdown"); } }, L("导出 Markdown", "Export MD")),
          el("button", { type: "button", onclick: () => { if (lastEvalRes && evalMod.exportGmEvalCsv) downloadText(evalMod.exportGmEvalCsv(lastEvalRes), "gmeval-report.csv", "text/csv;charset=utf-8"); } }, L("导出 CSV", "Export CSV")),
        ),
        summaryOut,
        el("div", { class: "min-table-wrap" },
          el("table", null,
            el("thead", null, el("tr", null, el("th", null, "ID"), el("th", null, L("安全层面", "Domain")), el("th", null, L("测评指标 (41项)", "Indicator (41)")), el("th", null, L("适用性", "Applicable")), el("th", null, L("D/A/K / 管理判定", "D/A/K or Status")))),
            tbody,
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

    const refreshProj = (notice = null) => {
      persistProjects();
      const summary = projMod.summarizeProject(activeProj);
      const integ = projMod.validateProjectIntegrity(activeProj);
      projOut.textContent = JSON.stringify({ ...(notice ? { notice } : {}), project: activeProj.name, level: activeProj.level, summary, integrity: integ }, null, 2);
    };

    const impInp = el("input", { type: "file", accept: ".json,application/json", style: { display: "none" } });
    impInp.addEventListener("change", async () => {
      const f = impInp.files?.[0];
      if (!f) return;
      try {
        // Unwrap .project from importProjectJson() return envelope
        const imported = projMod.importProjectJson(await f.text());
        activeProj = imported?.project || imported;
        refreshProj({
          manifestVerified: imported?.manifestVerified,
          warnings: imported?.warnings || [],
        });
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
