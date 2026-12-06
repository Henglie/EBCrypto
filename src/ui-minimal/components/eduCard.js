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

function renderInlineRich(text) {
  const frag = document.createDocumentFragment();
  const s = String(text ?? "");
  // Single-pass tokenizer: inline `code` | **bold** | $$displayMath$$ | $inlineMath$
  const re = /(`[^`]+`|\*\*[^*]+\*\*|\$\$[^$]+\$\$|\$[^$\r\n]+\$)/g;
  let last = 0;
  let m;
  while ((m = re.exec(s)) !== null) {
    if (m.index > last) frag.append(document.createTextNode(s.slice(last, m.index)));
    const tok = m[0];
    if (tok.startsWith("`") && tok.endsWith("`")) {
      frag.append(el("code", null, tok.slice(1, -1)));
    } else if (tok.startsWith("**") && tok.endsWith("**")) {
      const inner = tok.slice(2, -2);
      const strong = el("strong");
      strong.append(renderInlineRich(inner));
      frag.append(strong);
    } else if (tok.startsWith("$$") && tok.endsWith("$$")) {
      frag.append(el("code", { class: "min-math-block" }, tok.slice(2, -2).trim()));
    } else if (tok.startsWith("$") && tok.endsWith("$")) {
      frag.append(el("var", null, tok.slice(1, -1).trim()));
    } else {
      frag.append(document.createTextNode(tok));
    }
    last = re.lastIndex;
  }
  if (last < s.length) frag.append(document.createTextNode(s.slice(last)));
  return frag;
}

export function renderMarkdownBlocks(host, md) {
  const text = String(md ?? "").replace(/\r\n/g, "\n");
  if (!text.trim()) return;
  const lines = text.split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    // Fenced code block
    if (/^```/.test(line.trim())) {
      const codeLines = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      host.append(el("pre", null, el("code", null, codeLines.join("\n"))));
      continue;
    }

    // Standalone $$ block formula
    if (/^\$\$/.test(line.trim())) {
      const mathLines = [];
      const first = line.trim().slice(2);
      if (first.endsWith("$$") && first.length >= 2) {
        mathLines.push(first.slice(0, -2));
        i++;
      } else {
        if (first) mathLines.push(first);
        i++;
        while (i < lines.length && !lines[i].trim().endsWith("$$")) {
          mathLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          mathLines.push(lines[i].trim().slice(0, -2));
          i++;
        }
      }
      host.append(el("pre", null, el("code", null, mathLines.join("\n").trim())));
      continue;
    }

    // Headings
    const hm = line.match(/^(#{1,4})\s+(.+)$/);
    if (hm) {
      const tag = hm[1].length <= 2 ? "h3" : "h4";
      const h = el(tag);
      h.append(renderInlineRich(hm[2]));
      host.append(h);
      i++;
      continue;
    }

    // Markdown table
    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
      const splitRow = (r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
      const headers = splitRow(line);
      i += 2;
      const bodyRows = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        bodyRows.push(splitRow(lines[i]));
        i++;
      }
      const tbl = el("table", null,
        el("thead", null, el("tr", null, ...headers.map((h) => { const th = el("th"); th.append(renderInlineRich(h)); return th; }))),
        el("tbody", null, ...bodyRows.map((r) => el("tr", null, ...r.map((c) => { const td = el("td"); td.append(renderInlineRich(c)); return td; })))),
      );
      host.append(el("div", { class: "min-table-wrap" }, tbl));
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const ol = el("ol");
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        const li = el("li");
        li.append(renderInlineRich(lines[i].replace(/^\s*\d+[.)]\s+/, "")));
        ol.append(li);
        i++;
      }
      host.append(ol);
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const ul = el("ul");
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        const li = el("li");
        li.append(renderInlineRich(lines[i].replace(/^\s*[-*•]\s+/, "")));
        ul.append(li);
        i++;
      }
      host.append(ul);
      continue;
    }

    // Paragraph (join contiguous plain lines)
    const pLines = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(```|\$\$|#{1,4}\s|\s*\d+[.)]\s|\s*[-*•]\s)/.test(lines[i])
    ) {
      pLines.push(lines[i]);
      i++;
    }
    const p = el("p");
    p.append(renderInlineRich(pLines.join(" ")));
    host.append(p);
  }
}

export async function renderEduCard(host, opId, onApplyExample) {
  host.replaceChildren(el("p", null, L("正在载入科普说明...", "Loading documentation...")));
  await engine.edu.ready();
  if (!isZh()) await engine.edu.ensureEn();

  const card = engine.edu.getSync(opId);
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

  const wrap = el("section", { class: "min-edu-card" });
  wrap.append(el("h2", null, L("算法原理、参数与示例", "Algorithm Reference & Examples")));

  if (card?.summary || card?.brief) {
    const p = el("p");
    p.append(renderInlineRich(card.summary || card.brief));
    wrap.append(p);
  }

  // Standard / origin / specs
  const metaFields = [
    [L("标准 / 来源", "Standard / Source"), card?.standard || card?.source || card?.spec],
    [L("适用范围", "Scope"), card?.scope || card?.usage],
    [L("安全与边界", "Security & Limits"), card?.security || card?.limits || card?.notes],
  ].filter(([, v]) => v);
  if (metaFields.length) {
    const dl = el("dl", { class: "min-kv-list" });
    for (const [k, v] of metaFields) {
      const dd = el("dd");
      dd.append(renderInlineRich(Array.isArray(v) ? v.join("；") : v));
      dl.append(el("dt", null, k), dd);
    }
    wrap.append(dl);
  }

  // Principle / body / steps
  if (card?.principle) {
    wrap.append(el("h3", null, L("原理说明", "Principle")));
    renderMarkdownBlocks(wrap, Array.isArray(card.principle) ? card.principle.join("\n\n") : card.principle);
  }
  if (card?.detail || card?.body) {
    renderMarkdownBlocks(wrap, card.detail || card.body);
  }
  if (Array.isArray(card?.formulas) && card.formulas.length) {
    wrap.append(el("h3", null, L("核心公式", "Formulas")));
    for (const f of card.formulas) {
      const label = typeof f === "string" ? f : (f.label ? `${f.label}: ${f.tex || f.expr || ""}` : (f.tex || f.expr || ""));
      wrap.append(el("pre", null, el("code", null, label)));
    }
  }

  // Reference Images (click to zoom)
  if (imgs.length) {
    wrap.append(el("h3", null, L("参考图示", "Reference Diagrams")));
    const row = el("div", { class: "min-row" });
    for (const im of imgs) {
      const src = typeof im === "string" ? im : (im.src || im.url || im.path);
      if (!src) continue;
      const cap = typeof im === "object" ? (im.caption || im.title || im.alt || "") : "";
      const fig = el("figure", { style: { margin: "0.25rem 0" } },
        el("img", {
          src,
          alt: cap || opId,
          class: "min-preview-img",
          style: { maxHeight: "12rem", cursor: "pointer" },
          onclick: () => openModal(cap || opId, (b) => {
            b.append(el("img", { src, alt: cap || opId, style: { maxWidth: "100%" } }));
          }),
        }),
        cap ? el("figcaption", null, el("small", null, cap)) : null,
      );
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
      if (ex.in != null && ex.in !== "") {
        dl.append(el("dt", null, L("输入", "Input")), el("dd", null, el("pre", null, el("code", null, String(ex.in)))));
      }
      if (ex.param != null && ex.param !== "") {
        dl.append(el("dt", null, L("参数", "Params")), el("dd", null, el("code", null, typeof ex.param === "string" ? ex.param : JSON.stringify(ex.param))));
      }
      if (ex.out != null && ex.out !== "") {
        dl.append(el("dt", null, L("预期输出", "Expected")), el("dd", null, el("pre", null, el("code", null, String(ex.out)))));
      }
      box.append(dl);
      if (typeof onApplyExample === "function") {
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

  // Aliases
  if (aliases.length) {
    wrap.append(
      el("p", null,
        el("strong", null, L("检索别名：", "Aliases: ")),
        ...aliases.map((a) => [el("span", { class: "min-badge" }, a), " "]).flat(),
      ),
    );
  }

  host.replaceChildren(wrap);
}
