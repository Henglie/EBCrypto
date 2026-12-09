/*
 * src/ui-minimal/views/codeImageView.js — 1:1 parity Code Image Gallery & Recognizer (#/codeimg).
 *
 * Loads public/codeimages/codeImageManifest.json, filters by category/search/alias,
 * supports click-to-zoom native <dialog>, local glyph recognition (codeImageRecognize),
 * and custom glyph slot mapping persisted to ebctf.codeimage.glyphmaps.
 */
import {
  engine,
  el,
  L,
  STORAGE_KEYS,
  readStorage,
  writeStorage,
  copyText,
  openModal,
  appState,
} from "../lib/ctx.js";

let _manifestCache = null;
let _fpCache = null;

async function loadManifest() {
  if (_manifestCache) return _manifestCache;
  const candidates = ["public/codeimages/codeImageManifest.json", "public/data/codeImageManifest.json"];
  for (const url of candidates) {
    try {
      const r = await fetch(url);
      if (r.ok) {
        _manifestCache = await r.json();
        return _manifestCache;
      }
    } catch { /* next */ }
  }
  return { categories: [], items: [] };
}

async function loadFingerprints() {
  if (_fpCache) return _fpCache;
  const candidates = ["public/codeimages/codeImageFingerprints.json", "public/data/codeImageFingerprints.json"];
  for (const url of candidates) {
    try {
      const r = await fetch(url);
      if (r.ok) {
        _fpCache = await r.json();
        return _fpCache;
      }
    } catch { /* next */ }
  }
  return null;
}

export async function renderCodeImageView(host) {
  appState.recipeQuickAdd = null;
  host.replaceChildren(el("h1", null, L("编码图鉴 · 图形密码对照与本地识别", "Code Image Reference & Local Recognizer")), el("p", null, L("正在载入图鉴清单...", "Loading manifest...")));

  const manifest = await loadManifest();
  const items = Array.isArray(manifest.images)
    ? manifest.images
    : (Array.isArray(manifest.items) ? manifest.items : (Array.isArray(manifest.charts) ? manifest.charts : []));
  const cats = [...new Set(items.map((it) => it.category || it.cat || "other"))];

  let activeCat = "all";
  const searchInp = el("input", { type: "search", placeholder: L("搜索图形密码名 / 别名（如 猪圈 / 旗语 / 跳舞小人 / 盲文）...", "Search visual ciphers (pigpen, semaphore, braille)...") });
  const catSel = el("select", null,
    el("option", { value: "all" }, L(`全部分类 (${items.length})`, `All (${items.length})`)),
    ...cats.map((c) => el("option", { value: c }, `${c} (${items.filter((x) => (x.category || x.cat || "other") === c).length})`)),
  );
  const gridHost = el("div", { class: "min-card-list" });
  const countOut = el("p");

  // Local image recognizer section (passes items Array + codeImageFingerprints.json + glyph mappings)
  const recFile = el("input", { type: "file", accept: "image/*" });
  const recHost = el("div", null, el("small", null, L("上传任意图形密码或二维码图片，纯本地离线比对 312 张图鉴指纹。", "Upload any visual cipher / barcode image for offline recognition across 312 charts.")));
  const glyphMapEditor = el("details", null,
    el("summary", null, L("自定义字形槽位映射表 (ebctf.codeimage.glyphmaps)", "Custom Glyph Slot Mappings")),
  );
  const mapTa = el("textarea", {
    rows: "4",
    spellcheck: "false",
    value: JSON.stringify(readStorage(STORAGE_KEYS.glyphMaps, {}), null, 2),
  });
  const mapMsg = el("small");
  glyphMapEditor.append(
    mapTa,
    el("div", { class: "min-row" },
      el("button", {
        type: "button",
        onclick: () => {
          try {
            const parsed = JSON.parse(mapTa.value || "{}");
            writeStorage(STORAGE_KEYS.glyphMaps, parsed);
            mapMsg.textContent = L("已保存字形映射 ✓", "Saved glyph mappings ✓");
          } catch (e) { mapMsg.textContent = L("JSON 格式错误：", "Invalid JSON: ") + (e?.message || e); }
        },
      }, L("保存映射", "Save Mappings")),
      mapMsg,
    ),
  );

  recFile.addEventListener("change", async () => {
    const f = recFile.files?.[0];
    if (!f) return;
    recHost.replaceChildren(el("p", null, L("正在本地离线识别图像字形、指纹与条码...", "Recognizing glyphs, fingerprints & barcodes locally...")));
    try {
      const [bytes, fp, recMod] = await Promise.all([
        f.arrayBuffer().then((b) => new Uint8Array(b)),
        loadFingerprints(),
        engine.views.codeImg.loadRecognize(),
      ]);
      const mappings = readStorage(STORAGE_KEYS.glyphMaps, {});
      const res = await recMod.recognizeCodeImage(bytes, {
        manifest: items,
        fingerprints: fp?.images || null,
        mappings,
      });
      const blocks = [
        el("p", null, L(
          `图像尺寸：${res?.width || 0}×${res?.height || 0}${res?.glyphCount ? ` · 检出字形 ${res.glyphCount} 个（${res.glyphKinds || 0} 类）` : ""}`,
          `Size: ${res?.width || 0}×${res?.height || 0}${res?.glyphCount ? ` · ${res.glyphCount} glyphs (${res.glyphKinds || 0} kinds)` : ""}`,
        )),
      ];
      if (Array.isArray(res?.barcodes) && res.barcodes.length) {
        blocks.push(
          el("fieldset", null,
            el("legend", null, L(`条码 / 二维码识别命中 (${res.barcodes.length})`, `Barcode Hits (${res.barcodes.length})`)),
            ...res.barcodes.map((b) => el("div", { class: "min-row" },
              el("span", { class: "min-badge" }, b.format || "barcode"),
              el("code", null, b.text || ""),
              el("button", { type: "button", onclick: () => copyText(b.text || "") }, L("复制", "Copy")),
            )),
          ),
        );
      }
      const cands = res?.candidates || res?.matches || [];
      if (Array.isArray(cands) && cands.length) {
        blocks.push(
          el("fieldset", null,
            el("legend", null, L(`候选图鉴匹配 (${cands.length})`, `Matched Charts (${cands.length})`)),
            el("ul", null, ...cands.slice(0, 12).map((c) => {
              const chart = items.find((it) => it.id === (c.id || c.chartId));
              const name = chart?.cn || chart?.en || c.name || c.id || "";
              const opId = chart?.opId || c.opId;
              return el("li", null,
                el("strong", null, name),
                c.score != null ? ` (${Math.round(Number(c.score) * 100) / 100})` : "",
                opId ? [" ", el("a", { href: "#/op/" + encodeURIComponent(opId) }, L("打开算子 →", "Open Op →"))] : null,
              );
            })),
          ),
        );
      }
      blocks.push(
        el("details", null,
          el("summary", null, L("查看完整识别结果 JSON", "Raw Recognition JSON")),
          el("pre", null, JSON.stringify(res, null, 2)),
        ),
      );
      recHost.replaceChildren(...blocks);
    } catch (e) {
      recHost.replaceChildren(el("p", null, L("识别错误：", "Recognition error: ") + (e?.message || e)));
    }
  });

  const renderGrid = () => {
    const q = searchInp.value.trim().toLowerCase();
    const filtered = items.filter((it) => {
      const c = it.category || it.cat || "other";
      if (activeCat !== "all" && c !== activeCat) return false;
      if (!q) return true;
      const hay = [it.id, it.cn, it.en, it.name, it.nameZh, it.nameEn, it.title, ...(it.alias || it.aliases || it.aka || []), c].filter(Boolean).join(" ").toLowerCase();
      return hay.includes(q);
    });
    countOut.textContent = L(`匹配 ${filtered.length} / ${items.length} 张对照图（全量可浏览）`, `Showing all ${filtered.length} / ${items.length} charts`);
    // Render full filtered list with loading="lazy" so all charts remain browsable
    gridHost.replaceChildren(
      ...filtered.map((it) => {
        const title = it.cn || it.nameZh || it.name || it.en || it.title || it.id;
        const rawFile = it.file || it.path || it.src || it.image || "";
        const fullSrc = rawFile ? (/^https?:|^public\//.test(rawFile) ? rawFile : `public/${rawFile}`) : "";
        const rawThumb = it.thumbnail || (it.id ? `codeimages/thumbs/${it.id}.webp` : "");
        const thumbSrc = rawThumb ? (/^https?:|^public\//.test(rawThumb) ? rawThumb : `public/${rawThumb}`) : fullSrc;
        const imgEl = thumbSrc
          ? el("img", {
              src: thumbSrc,
              alt: title,
              loading: "lazy",
              class: "min-preview-img",
              style: { maxHeight: "10rem", cursor: "pointer" },
              onclick: () => openModal(title, (b) => {
                b.append(
                  el("img", { src: fullSrc || thumbSrc, alt: title, style: { maxWidth: "100%" } }),
                  it.opId ? el("p", null, el("a", { href: "#/op/" + encodeURIComponent(it.opId) }, L("打开对应编解码算子 →", "Open Operation →"))) : null,
                );
              }),
            })
          : null;
        if (imgEl && fullSrc && thumbSrc !== fullSrc) {
          imgEl.addEventListener("error", () => { if (imgEl.dataset.fb) return; imgEl.dataset.fb = "1"; imgEl.src = fullSrc; });
        }
        return el("article", { class: "min-card" },
          el("h3", null, title),
          el("small", null, `${it.category || it.cat || ""}${it.opId ? ` · ${it.opId}` : ""}`),
          imgEl,
          it.opId ? el("div", null, el("a", { href: "#/op/" + encodeURIComponent(it.opId) }, L("打开算子", "Open Op"))) : null,
        );
      }),
    );
  };

  catSel.addEventListener("change", () => { activeCat = catSel.value; renderGrid(); });
  searchInp.addEventListener("input", renderGrid);
  renderGrid();

  host.replaceChildren(
    el("h1", null, L("编码图鉴 · 图形密码对照与本地识别", "Code Image Reference & Local Recognizer")),
    el("fieldset", null,
      el("legend", null, L("本地离线图形密码自动识别（零外发）", "Local Offline Visual Glyph Recognizer")),
      el("div", { class: "min-row" }, el("label", null, L("上传图形密码图片：", "Upload image: "), recFile)),
      recHost,
      glyphMapEditor,
    ),
    el("div", { class: "min-row" }, catSel, searchInp),
    countOut,
    gridHost,
  );
}
