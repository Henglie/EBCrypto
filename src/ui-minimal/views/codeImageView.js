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
  openModal,
  appState,
} from "../lib/ctx.js";

let _manifestCache = null;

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

  // Local image recognizer section
  const recFile = el("input", { type: "file", accept: "image/*" });
  const recOut = el("pre");
  recFile.addEventListener("change", async () => {
    const f = recFile.files?.[0];
    if (!f) return;
    recOut.textContent = L("正在本地离线识别图像字形与条码...", "Recognizing glyphs locally...");
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const recMod = await engine.views.codeImg.loadRecognize();
      const res = await recMod.recognizeCodeImage(bytes, { manifest, fileName: f.name });
      recOut.textContent = typeof res === "string" ? res : JSON.stringify(res, null, 2);
    } catch (e) {
      recOut.textContent = L("识别错误：", "Recognition error: ") + (e?.message || e);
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
    countOut.textContent = L(`匹配 ${filtered.length} / ${items.length} 张对照图`, `Showing ${filtered.length} / ${items.length} charts`);
    gridHost.replaceChildren(
      ...filtered.slice(0, 120).map((it) => {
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
      recOut,
    ),
    el("div", { class: "min-row" }, catSel, searchInp),
    countOut,
    gridHost,
  );
}
