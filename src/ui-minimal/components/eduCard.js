/*
 * src/ui-minimal/components/eduCard.js — Always-expanded EDU card below op workbench.
 *
 * Mirrors src/ui/eduCardView.js:
 * - Real safe Markdown rendering (fenced code blocks, ordered/unordered lists, tables,
 *   headings, **bold**, inline `code`, and readable math delimiters without raw leakage)
 * - eduImages reference diagrams (click to zoom in native <dialog>)
 * - Real aka alias chips
 * - Complete applyEduExample (sets dir, fills params/fields/inputHex/game-grid, runs op!)
 */
import {
  engine,
  el,
  L,
  isZh,
  openModal,
} from "../lib/ctx.js";

import { renderInlineRich, renderMarkdownBlocks, renderNativeMath, safeReferenceUrl } from "./eduMarkup.js";
export { renderMarkdownBlocks } from "./eduMarkup.js";
const pendingCards = new WeakMap();
const contentOf = value => Array.isArray(value) ? value.join("\n\n") : String(value ?? "");

export async function renderEduCard(host, opId, onApplyExample) {
  const generation = {}; pendingCards.set(host, generation);
  const locale = engine.i18n.getLocale();
  host.replaceChildren(el("p", null, L("正在载入科普说明...", "Loading documentation...")));
  await engine.edu.ready();
  if (!isZh()) await engine.edu.ensureEn();

  const card = engine.edu.getSync(opId, locale);
  const aliases = (engine.edu.aliasesSync() || {})[opId] || [];

  let imgs = [];
  try {
    const imgMod = isZh() ? await engine.edu.loadEduImages() : await engine.edu.loadEduImagesEn();
    const map = imgMod?.default || imgMod || {};
    const entry = map[opId];
    if (Array.isArray(entry)) imgs = entry;
    else if (entry && typeof entry === "object") imgs = [entry];
  } catch { /* optional */ }

  if (!card && !aliases.length && !imgs.length) {
    host.replaceChildren(
      el("h2", null, L("算法原理与科普", "Algorithm Documentation")),
      el("p", null, L("该算子暂未录入扩展科普卡。", "No extended documentation card available for this operation yet.")),
    );
    return;
  }

  if (pendingCards.get(host) !== generation || locale !== engine.i18n.getLocale()) return;
  const wrap = el("section", { class: "min-edu-card", "data-edu-op": opId, lang: locale });
  wrap.append(el("h2", null, L("算法原理、参数与示例", "Algorithm Reference & Examples")));

  const section = (key, zh, en, value) => {
    if (value == null || value === '' || (Array.isArray(value) && !value.length)) return;
    const block = el('section', { 'data-edu-section': key });
    block.append(el('h3', null, L(zh, en)));
    renderMarkdownBlocks(block, contentOf(value)); wrap.append(block);
  };
  section('what', '是什么', 'What Is It', card?.what);
  section('summary', '概要', 'Summary', card?.summary || card?.brief);
  section('source', '标准 / 来源', 'Standard / Source', card?.standard || card?.source || card?.spec);
  section('scope', '适用范围', 'Scope', card?.scope);
  section('principle', '原理说明', 'Principle', card?.principle);
  section('detail', '详细说明', 'Details', card?.detail || card?.body);
  section('steps', '步骤', 'Steps', card?.steps);
  if (Array.isArray(card?.formulas) && card.formulas.length) {
    const block = el('section', { 'data-edu-section': 'formulas' }, el('h3', null, L('核心公式', 'Formulas')));
    for (const value of card.formulas) {
      const formula = typeof value === 'string' ? { tex: value } : value;
      const tex = formula?.tex || formula?.expr;
      if (!tex) continue;
      const row = el('div');
      if (formula.label) { const label = el('p'); label.append(renderInlineRich(formula.label)); row.append(label); }
      const math = el('div', { class: 'min-math min-math-display', 'data-tex': tex, 'data-display': '1', 'aria-label': tex });
      row.append(math);
      if (formula.caption) renderMarkdownBlocks(row, formula.caption);
      block.append(row);
    }
    wrap.append(block);
  }
  section('usage', '使用方法', 'How To Use', card?.usage);
  section('security', '安全与边界', 'Security & Limits', card?.security || card?.limits || card?.notes);

  // Reference Images (click to zoom)
  if (imgs.length) {
    wrap.append(el("h3", null, L("参考图示", "Reference Diagrams")));
    const row = el("div", { class: "min-row" });
    for (const im of imgs) {
      const src = safeReferenceUrl(typeof im === "string" ? im : (im.src || im.url || im.path), { image: true });
      if (!src) continue;
      const cap = typeof im === "object" ? (im.cap || im.caption || im.title || im.alt || "") : "";
      const fig = el("figure", { style: { margin: "0.25rem 0" } },
        el("button", {
          type: "button", "aria-label": cap || opId, "aria-haspopup": "dialog",
          onclick: () => openModal(cap || opId, (b) => {
            b.append(el("img", { src, alt: cap || opId, style: { maxWidth: "100%" } }));
          }),
        }, el("img", {
          src,
          alt: cap || opId,
          class: "min-preview-img",
          style: { maxHeight: "12rem", cursor: "pointer" },
        })),
        cap ? el("figcaption", null, renderInlineRich(cap)) : null,
      );
      for (const key of ["source", "sourceUrl", "credit", "attribution", "license", "licenseUrl"]) {
        if (typeof im === "object" && im[key]) { const credit = el("p", { class: "min-image-credit" }); credit.append(renderInlineRich(String(im[key]))); fig.append(credit); }
      }
      row.append(fig);
    }
    wrap.append(row);
  }

  // Interactive Examples with FULL applyEduExample (dir + params + fields + inputHex + auto-run!)
  const examples = Array.isArray(card?.examples) ? card.examples : [];
  if (examples.length) {
    wrap.append(el("h3", null, L("可运行示例（一键填入并试跑）", "Runnable Examples (One-Click Try)")));
    examples.forEach((ex, idx) => {
      const box = el("fieldset");
      box.append(el("legend", null, ex.title || ex.label || L(`示例 ${idx + 1}`, `Example ${idx + 1}`)));
      const dl = el("dl", { class: "min-kv-list" });
      const preview = (val) => {
        const raw = String(val ?? "");
        return raw.length > 600
          ? `${raw.slice(0, 160)} … (${raw.length} chars) … ${raw.slice(-64)}`
          : raw;
      };
      if (ex.in != null) {
        dl.append(el("dt", null, L("输入", "Input")), el("dd", null, el("pre", null, el("code", null, preview(ex.in)))));
      }
      if (ex.param != null) {
        const pStr = typeof ex.param === "string" ? ex.param : JSON.stringify(ex.param);
        dl.append(el("dt", null, L("参数", "Params")), el("dd", null, el("pre", null, el("code", null, preview(pStr)))));
      }
      if (ex.out != null) {
        dl.append(el("dt", null, L("预期输出", "Expected")), el("dd", null, el("pre", null, el("code", null, preview(ex.out)))));
      }
      box.append(dl);
      if (ex.desc) { const description = el("div", { class: "min-example-description" }); renderMarkdownBlocks(description, ex.desc); box.append(description); }
      if (typeof onApplyExample === "function" && (ex.in != null || ex.run)) {
        box.append(
          el("button", {
            type: "button",
            onclick: () => onApplyExample(ex),
          }, L("▶ 填入并试跑", "▶ Fill & Run")),
        );
      }
      wrap.append(box);
    });
  }

  if (Array.isArray(card?.tips) && card.tips.length) {
    const tips = el("section", { "data-edu-section": "tips" }, el("h3", null, L("提示与限制", "Tips & Limits")));
    const list = el("ul");
    for (const tip of card.tips) { const item = el("li"); renderMarkdownBlocks(item, tip); list.append(item); }
    tips.append(list); wrap.append(tips);
  }

  // Aliases
  if (aliases.length) {
    wrap.append(
      el("p", null,
        el("strong", null, L("检索别名：", "Aliases: ")),
        ...aliases.map((a) => [el("span", { class: "min-badge" }, a), " "]).flat(),
      ),
    );
  }

  await renderNativeMath(wrap);
  if (pendingCards.get(host) === generation && locale === engine.i18n.getLocale()) host.replaceChildren(wrap);
}
