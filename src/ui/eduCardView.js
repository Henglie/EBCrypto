import { eduContentReady, getEduSync, eduAliasesSync } from "../engine/domains/edu.js";
import { EDU_IMAGES, EDU_IMAGES_EN } from "../engine/domains/eduImages.js";
import { renderMathIn, loadKatex } from "./katexLoader.js";
import { icon as iconSvg } from "./icons.js";

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined && v !== false) node.setAttribute(k, v === true ? "" : v);
  }
  for (const child of children) {
    if (child == null) continue;
    node.append(child.nodeType ? child : document.createTextNode(child));
  }
  return node;
}

function msym(name, cls = "") {
  const span = el("span", { class: cls ? "msym " + cls : "msym" });
  span.innerHTML = iconSvg(name);
  return span;
}

// High-confidence algorithm auto-link blacklist (generic terms / classic book titles / everyday words).
const ALGO_LINK_DENY = new Set([
  "编码", "解码", "加密", "解密", "密码", "哈希", "散列", "校验", "压缩", "解压", "隐写",
  "图片", "图像", "文本", "文件", "数据", "分析", "工具", "算法", "进制", "字符", "字符串",
  "密钥", "公钥", "私钥", "二维码", "条码", "音频", "视频", "编码器", "解码器", "转换",
  "替换", "移位", "爆破", "破解", "攻击", "检测", "提取", "解析", "生成", "计算",
  "base", "code", "cipher", "encode", "decode", "encrypt", "decrypt", "hash", "checksum",
  "compress", "image", "text", "file", "data", "tool", "algorithm", "key", "secret",
  "public key", "private key", "url", "hex", "unicode", "ascii", "utf-8", "utf8", "flag", "ctf",
  "孙子算经", "九章算术", "永乐大典", "说文解字", "几何原本",
  "bacon", "hill", "route", "skip", "every", "case", "word", "clock", "time", "date", "color", "colour",
]);

const ALGO_LINK_ACRONYMS = new Set(["aes", "des", "rsa", "rc4", "md5", "jwt", "xor", "sm2", "sm4", "ecc", "pem", "crc"]);
const HAN_RE = /\p{Script=Han}/u;
const ASCII_LETTER_RE = /[a-z]/;
const ASCII_ALNUM_RE = /[a-z0-9]/i;

let _algoLinkIndex = null;
let _algoLinkIndexKey = "";
let _algoLinkAliasesRef = undefined;
let _algoWarmupGen = 0;

export function invalidateAlgoLinkIndex() {
  _algoLinkIndex = null;
  _algoLinkIndexKey = "";
  _algoLinkAliasesRef = undefined;
  _algoWarmupGen++;
}

function normAlgoTrigger(s) {
  return String(s == null ? "" : s).trim().replace(/\s+/g, " ").toLowerCase();
}

function algoTriggerOk(raw) {
  if (typeof raw !== "string") {
    if (raw == null) return "";
    raw = String(raw);
  }
  const len = raw.length;
  if (len < 2) return "";
  let needsNorm = false;
  let hasUpper = false;
  let hasHan = false;
  let hasAsciiLetter = false;
  let prevSpace = false;
  for (let i = 0; i < len; i++) {
    const c = raw.charCodeAt(i);
    if (c >= 0x4e00 && c <= 0x9fff) {
      hasHan = true;
      prevSpace = false;
    } else if (c >= 97 && c <= 122) {
      hasAsciiLetter = true;
      prevSpace = false;
    } else if (c >= 65 && c <= 90) {
      hasAsciiLetter = true;
      hasUpper = true;
      prevSpace = false;
    } else if (c === 32) {
      if (i === 0 || i === len - 1 || prevSpace) {
        needsNorm = true;
        break;
      }
      prevSpace = true;
    } else if (c > 32 && c < 127) {
      prevSpace = false;
    } else if (
      c === 0x00b7 || c === 0x2013 || c === 0x2014 || c === 0x2194
      || c === 0x3001 || c === 0xff08 || c === 0xff09 || c === 0xff0c || c === 0xff1a
    ) {
      prevSpace = false;
    } else {
      needsNorm = true;
      break;
    }
  }
  if (!needsNorm) {
    const t = hasUpper ? raw.toLowerCase() : raw;
    if (ALGO_LINK_DENY.has(t)) return "";
    if (!hasHan) {
      if (t.length < 4 && !ALGO_LINK_ACRONYMS.has(t)) return "";
      if (!hasAsciiLetter) return "";
    }
    return t;
  }
  const t = normAlgoTrigger(raw);
  if (t.length < 2 || ALGO_LINK_DENY.has(t)) return "";
  if (!HAN_RE.test(t)) {
    if (t.length < 4 && !ALGO_LINK_ACRONYMS.has(t)) return "";
    if (!ASCII_LETTER_RE.test(t)) return "";
  }
  return t;
}

function rawAlgoKey2(raw) {
  if (typeof raw !== "string") {
    if (raw == null) return -1;
    raw = String(raw);
  }
  if (raw.length < 2) return -1;
  let c0 = raw.charCodeAt(0);
  let c1 = raw.charCodeAt(1);
  const ok0 = (c0 >= 33 && c0 <= 126) || (c0 >= 0x4e00 && c0 <= 0x9fff);
  const ok1 = (c1 >= 32 && c1 <= 126) || (c1 >= 0x4e00 && c1 <= 0x9fff);
  if (ok0 && ok1) {
    if (c0 >= 65 && c0 <= 90) c0 += 32;
    if (c1 >= 65 && c1 <= 90) c1 += 32;
    return c0 * 65536 + c1;
  }
  const t = normAlgoTrigger(raw);
  if (t.length < 2) return -1;
  return t.charCodeAt(0) * 65536 + t.charCodeAt(1);
}

function buildAlgoLinkIndex(locale, { ops, opName }, aliasesRef) {
  const allAliases = aliasesRef || {};
  // Partition triggers by their 2-char prefix in O(1) per string; collision resolution and
  // length-descending sorting are strictly independent per prefix and run lazily on first hit.
  const rawBuckets = new Map();
  const push = (raw, opId, isName) => {
    const k = rawAlgoKey2(raw);
    if (k < 0) return;
    let arr = rawBuckets.get(k);
    if (!arr) {
      arr = [raw, opId, isName ? 1 : 0];
      rawBuckets.set(k, arr);
    } else {
      arr.push(raw, opId, isName ? 1 : 0);
    }
  };

  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const opId = op.id;
    const rawName = op.name;
    push(rawName, opId, true);
    const localized = opName(op);
    if (localized && localized !== rawName && !localized.startsWith("op.")) push(localized, opId, true);
    const aliases = allAliases[opId];
    if (aliases) {
      for (let j = 0; j < aliases.length; j++) push(aliases[j], opId, false);
    }
  }

  const resolved = new Map();
  const getBucket = (k) => {
    const cached = resolved.get(k);
    if (cached !== undefined) return cached;
    const rawArr = rawBuckets.get(k);
    if (!rawArr) return null;
    const owners = new Map();
    const exactNames = new Map();
    for (let i = 0; i < rawArr.length; i += 3) {
      const t = algoTriggerOk(rawArr[i]);
      if (!t) continue;
      const opId = rawArr[i + 1];
      const prev = owners.get(t);
      if (prev === undefined) owners.set(t, opId);
      else if (prev !== opId) owners.set(t, null);
      if (rawArr[i + 2]) {
        const prevExact = exactNames.get(t);
        if (prevExact === undefined) exactNames.set(t, opId);
        else if (prevExact !== opId) exactNames.set(t, null);
      }
    }
    const out = [];
    for (const [trigger, owner] of owners) {
      const opId = owner !== null ? owner : exactNames.get(trigger);
      if (opId) out.push({ trigger, opId });
    }
    if (out.length > 1) out.sort((a, b) => b.trigger.length - a.trigger.length);
    const bucket = out.length ? out : null;
    resolved.set(k, bucket);
    rawBuckets.delete(k);
    return bucket;
  };

  let materializedBuckets = null;
  return {
    locale,
    _getBucket: getBucket,
    get buckets() {
      if (materializedBuckets) return materializedBuckets;
      const map = new Map();
      const keys = [...rawBuckets.keys()];
      for (let i = 0; i < keys.length; i++) getBucket(keys[i]);
      for (const [k, arr] of resolved) {
        if (arr) map.set(String.fromCharCode((k / 65536) | 0, k & 0xffff), arr);
      }
      materializedBuckets = map;
      return map;
    },
  };
}

export function getAlgoLinkIndex({ getLocale, ops, opName }) {
  const locale = getLocale();
  const aliasesRef = eduAliasesSync();
  const opsLen = ops ? ops.length : 0;
  const key = locale + "|" + (aliasesRef ? "1" : "0") + "|" + opsLen;
  if (!_algoLinkIndex || _algoLinkIndexKey !== key || _algoLinkAliasesRef !== aliasesRef) {
    _algoLinkIndex = buildAlgoLinkIndex(locale, { ops, opName }, aliasesRef);
    _algoLinkIndexKey = key;
    _algoLinkAliasesRef = aliasesRef;
  }
  return _algoLinkIndex;
}

export function warmupAlgoLinkIndex(deps) {
  if (!deps) return;
  const locale = deps.getLocale();
  const aliasesRef = eduAliasesSync();
  const opsLen = deps.ops ? deps.ops.length : 0;
  const key = locale + "|" + (aliasesRef ? "1" : "0") + "|" + opsLen;
  if (_algoLinkIndex && _algoLinkIndexKey === key && _algoLinkAliasesRef === aliasesRef) return;
  const gen = ++_algoWarmupGen;
  const run = () => {
    if (gen !== _algoWarmupGen) return;
    try { getAlgoLinkIndex(deps); } catch { /* non-fatal */ }
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 150 });
  else setTimeout(run, 30);
}

function algoLinkBoundaryOk(trigger, text, start, end) {
  const before = start > 0 ? text[start - 1] : "";
  const after = end < text.length ? text[end] : "";
  if (ASCII_ALNUM_RE.test(trigger[0]) && ASCII_ALNUM_RE.test(before)) return false;
  if (ASCII_ALNUM_RE.test(trigger[trigger.length - 1]) && ASCII_ALNUM_RE.test(after)) return false;
  return true;
}

function insideUrlToken(text, start) {
  let ws = start - 1;
  while (ws >= 0 && !/\s/.test(text[ws])) ws--;
  const token = text.slice(ws + 1, start + 1);
  return /^(?:https?|ftp):\/\//i.test(token);
}

function insideBookTitle(text, start) {
  const open = text.lastIndexOf("《", start);
  if (open < 0) return false;
  const close = text.lastIndexOf("》", start);
  return open > close && text.indexOf("》", start) !== -1;
}

export function linkifyAlgoText(text, opts = {}) {
  const frag = document.createDocumentFragment();
  const idx = opts.index || (opts.indexDeps ? getAlgoLinkIndex(opts.indexDeps) : null);
  if (!idx || !text || text.length < 2) {
    frag.append(document.createTextNode(text || ""));
    return { frag, links: 0 };
  }
  const lower = text.toLowerCase();
  const seen = new Set();
  const maxLinks = opts.maxLinks || 8;
  const getOpFn = opts.getOp;
  const opNameFn = opts.opName;
  const baseHref = typeof location !== "undefined" ? location.href.split("#")[0] : "";
  let last = 0;
  let links = 0;
  let i = 0;
  const limit = text.length - 1;

  const getBucket = idx._getBucket;

  while (i < limit && links < maxLinks) {
    const bucket = getBucket
      ? getBucket(lower.charCodeAt(i) * 65536 + lower.charCodeAt(i + 1))
      : idx.buckets.get(lower.slice(i, i + 2));
    let hit = null;
    if (bucket) {
      for (const cand of bucket) {
        const t = cand.trigger;
        if (cand.opId === opts.selfId || seen.has(cand.opId)) continue;
        if (!lower.startsWith(t, i)) continue;
        if (ALGO_LINK_ACRONYMS.has(t) && text.slice(i, i + t.length) !== t.toUpperCase()) continue;
        if (!algoLinkBoundaryOk(t, text, i, i + t.length)) continue;
        if (insideUrlToken(text, i)) continue;
        if (insideBookTitle(text, i)) continue;
        hit = cand;
        break;
      }
    }
    if (!hit) {
      i++;
      continue;
    }
    const end = i + hit.trigger.length;
    if (i > last) frag.append(document.createTextNode(text.slice(last, i)));
    const op = getOpFn ? getOpFn(hit.opId) : null;
    const a = el("a", {
      class: "edu-op-link",
      href: baseHref + "#/op/" + encodeURIComponent(hit.opId),
      target: "_blank",
      rel: "noopener noreferrer",
      title: op && opNameFn ? opNameFn(op) : hit.opId,
    }, text.slice(i, end));
    frag.append(a);
    seen.add(hit.opId);
    links++;
    last = end;
    i = end;
  }
  if (last < text.length) frag.append(document.createTextNode(text.slice(last)));
  return { frag, links };
}

export function linkifyDomTextNodes(root, opts) {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    if (node.parentElement && node.parentElement.closest("a, code, pre, script, style")) continue;
    const { frag, links } = linkifyAlgoText(node.nodeValue || "", opts);
    if (links) node.replaceWith(frag);
  }
}

const EDU_ALLOWED_INLINE_TAG_RE = /<\/?(?:b|i|em|strong|sub|sup|code|kbd|mark|small|span|br)(?:\s+class="[\w\s-]+")?\s*\/?>/i;
const EDU_SAFE_TAGS = new Set([
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption",
  "ul", "ol", "li", "pre", "code", "div", "span", "p", "br", "hr",
  "figure", "figcaption", "blockquote", "strong", "em", "b", "i",
  "sub", "sup", "kbd", "mark", "small", "a",
]);
const EDU_SAFE_ATTRS = new Set(["class", "colspan", "rowspan", "scope", "dir", "lang", "title"]);
const EDU_TAG_TOKEN_RE = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/g;

// 仅保留合法 HTML 边界的白名单标签与已知危险标签（交由 DOMParser 剥除），
// 其余非 HTML 尖括号（如数学内积 `<r,b_i*>`、`<b,c>`）先转义为字面 `&lt;...&gt;`，
// 避免混排在含 `<b>` 等标签的段落中被 DOMParser 吞掉。
function preserveNonHtmlAngleBrackets(rawHtml) {
  const s = String(rawHtml ?? "");
  return s.replace(EDU_TAG_TOKEN_RE, (m, slash, name, rest) => {
    const tag = name.toLowerCase();
    const isHtmlBoundary = rest === "" || /^[\s/]/.test(rest);
    if (isHtmlBoundary && (EDU_SAFE_TAGS.has(tag) || /^(?:script|style|iframe|object|embed|svg|math|img|video|audio|link|meta|base|form|input|button|textarea|select|details|summary)$/.test(tag))) {
      return m;
    }
    return `&lt;${slash}${name}${rest}&gt;`;
  });
}

function sanitizeEduHtmlToFragment(rawHtml) {
  const frag = document.createDocumentFragment();
  if (!rawHtml) return frag;
  let doc = null;
  if (typeof DOMParser === "function") {
    try { doc = new DOMParser().parseFromString(preserveNonHtmlAngleBrackets(rawHtml), "text/html"); } catch { doc = null; }
  }
  if (!doc || !doc.body) {
    frag.append(document.createTextNode(String(rawHtml)));
    return frag;
  }
  const cloneSafe = (node) => {
    if (node.nodeType === 3) return document.createTextNode(node.nodeValue || "");
    if (node.nodeType !== 1) return null;
    const tag = node.tagName.toLowerCase();
    if (tag === "script" || tag === "style" || tag === "iframe" || tag === "object" || tag === "embed" || tag === "svg" || tag === "math") {
      return null;
    }
    if (!EDU_SAFE_TAGS.has(tag)) {
      const sub = document.createDocumentFragment();
      for (const ch of node.childNodes) {
        const c = cloneSafe(ch);
        if (c) sub.append(c);
      }
      return sub;
    }
    const clean = document.createElement(tag);
    for (const attr of node.attributes) {
      const name = attr.name.toLowerCase();
      if (EDU_SAFE_ATTRS.has(name)) {
        clean.setAttribute(name, attr.value);
      } else if (tag === "a" && name === "href") {
        const trimmedHref = String(attr.value || "").trim();
        if (!trimmedHref || trimmedHref.startsWith("//") || /^\/\\/.test(trimmedHref)) continue;
        try {
          const u = new URL(trimmedHref, "https://invalid.local/");
          const isRel = trimmedHref.startsWith("#") || (trimmedHref.startsWith("/") && !trimmedHref.startsWith("//")) || trimmedHref.startsWith("./");
          if (isRel || u.protocol === "http:" || u.protocol === "https:") {
            clean.setAttribute("href", trimmedHref);
            clean.setAttribute("target", "_blank");
            clean.setAttribute("rel", "noopener noreferrer");
          }
        } catch { /* 拒绝非法 href */ }
      }
    }
    for (const ch of node.childNodes) {
      const c = cloneSafe(ch);
      if (c) clean.append(c);
    }
    return clean;
  };
  for (const ch of doc.body.childNodes) {
    const c = cloneSafe(ch);
    if (c) frag.append(c);
  }
  return frag;
}

export function parseInline(text, plainMath, opts) {
  const frag = document.createDocumentFragment();
  const pushPlain = (target, s) => {
    if (!s) return;
    if (EDU_ALLOWED_INLINE_TAG_RE.test(s)) {
      const span = el("span", { class: "edu-rich" });
      span.append(sanitizeEduHtmlToFragment(s));
      if (opts && opts.linkAlgos) linkifyDomTextNodes(span, opts);
      target.append(span);
    } else if (opts && opts.linkAlgos) {
      target.append(linkifyAlgoText(s, opts).frag);
    } else {
      target.append(document.createTextNode(s));
    }
  };

  const appendTokens = (target, source, allowBold) => {
    const re = allowBold
      ? /(`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|\$\$[^$\n]+\$\$|\$[^$\n]+\$|\*\*(?:(?!\*\*)[^\n])+\*\*)/g
      : /(`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|\$\$[^$\n]+\$\$|\$[^$\n]+\$)/g;
    const tokens = String(source ?? "").split(re);
    for (const tok of tokens) {
      if (!tok) continue;
      if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
        target.append(el("code", { class: "edu-code" }, tok.slice(1, -1)));
      } else if (/^\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)$/.test(tok)) {
        const split = tok.indexOf(']('), label = tok.slice(1, split), href = tok.slice(split + 2, -1);
        try {
          const url = new URL(href);
          if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Unsupported reference URL');
          target.append(el('a', { href: url.href, target: '_blank', rel: 'noopener noreferrer' }, label));
        } catch { target.append(document.createTextNode(tok)); }
      } else if (tok.startsWith("$$") && tok.endsWith("$$") && tok.length > 4) {
        if (plainMath) {
          pushPlain(target, tok);
          continue;
        }
        const span = el("span", { class: "edu-math" });
        span.setAttribute("data-tex", tok.slice(2, -2).trim());
        target.append(span);
      } else if (tok.startsWith("$") && tok.endsWith("$") && tok.length > 2) {
        if (plainMath) {
          pushPlain(target, tok);
          continue;
        }
        const span = el("span", { class: "edu-math" });
        span.setAttribute("data-tex", tok.slice(1, -1));
        target.append(span);
      } else if (allowBold && tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
        const strong = el("strong");
        appendTokens(strong, tok.slice(2, -2), false);
        target.append(strong);
      } else {
        pushPlain(target, tok);
      }
    }
  };

  appendTokens(frag, text, true);
  return frag;
}

export function renderMarkdownBlocks(text, parse, linkOpts) {
  const wrap = el("div", { class: "edu-paras" });
  const lines = String(text).replace(/\r\n?/g, "\n").split("\n");

  const appendParagraphs = (source) => {
    for (const seg of source.split(/\n\n+/).filter(Boolean)) {
      if (/^\s*<(table|ul|ol|pre|div|figure|blockquote)\b/i.test(seg)) {
        const block = el("div", { class: "edu-rich-block" });
        block.append(sanitizeEduHtmlToFragment(seg));
        if (linkOpts && linkOpts.linkAlgos) linkifyDomTextNodes(block, linkOpts);
        wrap.append(block);
        continue;
      }
      const paragraph = seg.split("\n");
      let p = null;
      for (let i = 0; i < paragraph.length; i++) {
        const line = paragraph[i];
        const item = /^(\d{1,9})\.\s+(.+)$/.exec(line);
        const next = /^(\d{1,9})\.\s+(.+)$/.exec(paragraph[i + 1] || "");
        if (item && next && Number(next[1]) === Number(item[1]) + 1) {
          const list = el("ol", { class: "edu-md-list", start: item[1] });
          let cursor = i;
          let expected = Number(item[1]);
          for (; cursor < paragraph.length; cursor++, expected++) {
            const entry = /^(\d{1,9})\.\s+(.+)$/.exec(paragraph[cursor]);
            if (!entry || Number(entry[1]) !== expected) break;
            list.append(el("li", {}, parse(entry[2])));
          }
          wrap.append(list);
          p = null;
          i = cursor - 1;
        } else {
          if (!p) {
            p = el("p", { class: "edu-para" });
            wrap.append(p);
          } else {
            p.append(el("br"));
          }
          p.append(parse(line));
        }
      }
    }
  };

  let start = 0;
  for (let i = 0; i < lines.length; i++) {
    const fence = /^ {0,3}(`{3,}|~{3,})(?:[\w+-]+)?\s*$/.exec(lines[i]);
    if (fence) {
      const closeFence = new RegExp(`^ {0,3}${fence[1][0]}{${fence[1].length},}\\s*$`);
      const end = lines.findIndex((line, j) => j > i && closeFence.test(line));
      if (end < 0) break;
      appendParagraphs(lines.slice(start, i).join("\n"));
      wrap.append(el("pre", { class: "edu-code-block", tabindex: "0" }, el("code", {}, lines.slice(i + 1, end).join("\n"))));
      i = end;
      start = end + 1;
      continue;
    }
    const blockMath = /^\s*\$\$([^$]+)\$\$\s*$/.exec(lines[i]);
    if (blockMath || /^\s*\$\$\s*$/.test(lines[i])) {
      const end = blockMath ? i : lines.findIndex((line, j) => j > i && /^\s*\$\$\s*$/.test(line));
      if (end < 0) continue;
      const tex = (blockMath ? blockMath[1] : lines.slice(i + 1, end).join("\n")).trim();
      if (!tex) continue;
      appendParagraphs(lines.slice(start, i).join("\n"));
      wrap.append(el("div", { class: "edu-math edu-math-block", "data-tex": tex, "data-display": "1" }));
      i = end;
      start = end + 1;
    }
  }
  appendParagraphs(lines.slice(start).join("\n"));
  return wrap;
}

export function applyEduExample(ex, opId, deps) {
  const {
    wsEl,
    state,
    getOp,
    t,
    toast,
    updateDirSeg,
    fillOperationFields,
  } = deps;
  const targetOp = getOp(opId);
  if (!targetOp || targetOp.referenceOnly || targetOp.requiresBridge) return;

  const exampleHex = ex.run?.inputHex;
  let exampleBytes = null;
  if (exampleHex !== undefined) {
    if (typeof exampleHex !== "string" || !/^(?:[0-9a-fA-F]{2})*$/.test(exampleHex)
      || targetOp.acceptsBytes !== true || targetOp.fields?.length) {
      toast(t("ui.edu.invalidByteExample"));
      return;
    }
    exampleBytes = Uint8Array.from(exampleHex.match(/../g) || [], (byte) => parseInt(byte, 16));
  }

  let explicitDir = ex.run?.dir || ex.dir;
  if (!explicitDir && typeof ex.param === "string" && ex.param.trim()) {
    const pNorm = ex.param.trim().toLowerCase();
    if (/^(encode|编码|加密)\b/.test(pNorm) || /^[\u4e00-\u9fff]*(编码|加密)(\s*[,，;；]|$)/.test(pNorm)) explicitDir = "encode";
    else if (/^(decode|解码|解密)\b/.test(pNorm) || /^[\u4e00-\u9fff]*(解码|解密)(\s*[,，;；]|$)/.test(pNorm)) explicitDir = "decode";
  }
  if (explicitDir && targetOp.encode && targetOp.decode && (explicitDir === "encode" || explicitDir === "decode") && state.dir !== explicitDir) {
    state.dir = explicitDir;
    updateDirSeg();
  }

  const patchParams = {};
  if (ex.run?.params && typeof ex.run.params === "object") {
    Object.assign(patchParams, ex.run.params);
  } else if (typeof ex.param === "string" && ex.param.trim()) {
    const paramMap = new Map((targetOp.params || []).map((d) => [String(d.key), d]));
    for (const match of ex.param.matchAll(/\b([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([^,，;；\n]+)/g)) {
      const def = paramMap.get(match[1]);
      if (!def || def.sensitive) continue;
      const rawVal = match[2].trim().replace(/^["']|["']$/g, "").replace(/[）)]$/, "");
      if (def.type === "number") {
        const num = Number(rawVal);
        if (Number.isFinite(num)) patchParams[def.key] = num;
      } else if (def.type === "checkbox") {
        patchParams[def.key] = rawVal === "true" || rawVal === "1";
      } else if (def.type === "select" && Array.isArray(def.options)) {
        const optHit = def.options.find((o) => String(o?.value ?? o) === rawVal || String(o?.label ?? "") === rawVal);
        if (optHit) patchParams[def.key] = optHit.value ?? optHit;
      } else {
        patchParams[def.key] = rawVal;
      }
    }
  }

  for (const [k, v] of Object.entries(patchParams)) {
    state.params[k] = v;
    const ctrl = document.getElementById("p_" + k);
    if (!ctrl) continue;
    if (ctrl.type === "checkbox") ctrl.checked = !!v;
    else {
      ctrl.value = v ?? "";
      ctrl.__parameterField?.syncSizeBadge?.();
    }
  }

  const boardEditor = wsEl.querySelector('.io-input-body')?.__gameInputEditor;
  if (boardEditor && targetOp.inputEditor?.kind === 'game-grid' && !ex.run?.fields) {
    if (!boardEditor.importText(String(ex.run?.in ?? ex.in ?? ''))) return;
  } else if (Array.isArray(targetOp.fields) && targetOp.fields.length) {
    if (ex.run?.fields && typeof ex.run.fields === "object") {
      fillOperationFields(targetOp, ex.run.fields);
    } else if (typeof targetOp.inputToFields === "function") {
      fillOperationFields(targetOp, targetOp.inputToFields(String(ex.run?.in ?? ex.in ?? ""), state.params));
    } else {
      const firstField = document.querySelector(".io-field-area");
      if (firstField) {
        firstField.value = String(ex.run?.in ?? ex.in ?? "");
        firstField._rawBytes = null;
        firstField._rawFileName = null;
        firstField._isFilePlaceholder = false;
      }
    }
  } else {
    const inEl = document.getElementById("ioIn");
    if (inEl) {
      inEl._loadSeq = (inEl._loadSeq || 0) + 1;
      inEl.value = exampleBytes !== null ? exampleHex : String(ex.run?.in ?? ex.in ?? "");
      inEl.__ioCoding?.setView(exampleBytes !== null ? "hex" : "text", { emit: false });
      inEl.dispatchEvent(new Event("input", { bubbles: true }));
      inEl._rawBytes = exampleBytes;
      inEl._rawFileName = exampleBytes !== null ? "example.bin" : null;
      inEl._rawFileMime = exampleBytes !== null ? "application/octet-stream" : null;
      inEl._isFilePlaceholder = false;
      inEl.__ioCoding?.refresh();
    }
  }

  const reduced = typeof document !== "undefined" && document.documentElement.classList.contains("reduce-motion");
  wsEl.querySelector(".op-workbench")?.scrollIntoView?.({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  const runBtn = wsEl.querySelector(".op-workbench .io-actions .primary");
  if (runBtn) runBtn.click();
}

export function createEduCardController(deps) {
  const {
    wsEl,
    state,
    getOp,
    opName,
    getOps,
    t,
    tl,
    getLocale,
    isCnBaseLocale,
    updateDirSeg,
    fillOperationFields,
    openCodeImagePreview,
    toast,
    getEduContentSettled,
  } = deps;

  let renderToken = 0;
  let pendingRaf = 0;
  let pendingTimer = 0;

  function cancel() {
    renderToken++;
    if (pendingRaf) {
      cancelAnimationFrame(pendingRaf);
      pendingRaf = 0;
    }
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      pendingTimer = 0;
    }
  }

  function createSlotElement(opId) {
    return el("div", {
      class: "edu-slot",
      "data-edu-slot": opId,
      "data-continuous-corners": "off",
      "aria-busy": "true",
      "aria-hidden": "true",
    },
      el("div", { class: "edu-slot-bar short" }),
      el("div", { class: "edu-slot-bar wide" }),
      el("div", { class: "edu-slot-bar mid" }),
    );
  }

  function buildEduCardElement(opId, edu, { hideHead = false } = {}) {
    const ops = getOps();
    const index = getAlgoLinkIndex({ getLocale, ops, opName });
    const linkOpts = { linkAlgos: true, selfId: opId, index, getOp, opName };
    const parse = (s) => parseInline(s, false, linkOpts);
    const paras = (text) => renderMarkdownBlocks(text, parse, linkOpts);

    const card = el("div", { class: "edu-card", "data-edu-op": opId });
    if (!hideHead) {
      card.append(el("div", { class: "edu-card-head" },
        msym("menu_book", "edu-glyph"),
        el("span", { class: "edu-card-title" }, t("ui.edu.title")),
      ));
    }

    const section = (labelKey, node) => {
      card.append(el("div", { class: "edu-sec" },
        el("div", { class: "edu-sec-label" }, t(labelKey)),
        node,
      ));
    };

    if (edu.what) section("ui.edu.what", paras(edu.what));
    if (edu.principle) section("ui.edu.principle", paras(edu.principle));

    const imageMap = isCnBaseLocale(getLocale()) ? EDU_IMAGES : EDU_IMAGES_EN;
    const eduImg = imageMap[opId] || EDU_IMAGES[opId];
    if (eduImg) {
      const imgs = Array.isArray(eduImg) ? eduImg : [eduImg];
      const gal = el("div", { class: "edu-imgs" });
      for (const im of imgs) {
        const fig = el("figure", { class: "edu-img-fig" });
        const img = el("img", {
          class: "edu-img", src: im.src, alt: im.cap || "", loading: "lazy",
        });
        img.addEventListener("error", () => fig.remove());
        fig.append(el("button", {
          class: "edu-img-open",
          type: "button",
          title: t("ui.file.viewTitle"),
          "aria-label": im.cap || t("ui.file.viewTitle"),
          "aria-haspopup": "dialog",
          onclick: () => openCodeImagePreview({ src: im.src, title: im.cap || t("ui.edu.chart") }),
        }, img));
        if (im.cap) fig.append(el("figcaption", { class: "edu-img-cap" }, im.cap));
        gal.append(fig);
      }
      section("ui.edu.chart", gal);
    }

    if (Array.isArray(edu.formulas) && edu.formulas.length) {
      const fwrap = el("div", { class: "edu-formulas" });
      for (const f of edu.formulas) {
        const row = el("div", { class: "edu-formula-row" });
        const m = el("div", { class: "edu-math edu-math-block" });
        m.setAttribute("data-tex", f.tex);
        m.setAttribute("data-display", "1");
        row.append(m);
        if (f.caption) {
          const cap = el("div", { class: "edu-formula-cap" });
          cap.append(parse(f.caption));
          row.append(cap);
        }
        fwrap.append(row);
      }
      section("ui.edu.formula", fwrap);
    }

    if (edu.usage) section("ui.edu.usage", paras(edu.usage));

    if (Array.isArray(edu.examples) && edu.examples.length) {
      const eduOp = getOp(opId);
      const exWrap = el("div", { class: "edu-examples" });
      const exampleValue = (value, output = false) => {
        const raw = String(value ?? "");
        const display = raw.length > 600
          ? `${raw.slice(0, 160)} … (${raw.length} chars) … ${raw.slice(-64)}`
          : raw;
        const code = el("code", { class: "edu-ex-val" + (output ? " edu-ex-val-out" : "") }, display);
        return /[\r\n]/.test(display) ? el("pre", { class: "edu-code-block edu-ex-block", tabindex: "0" }, code) : code;
      };
      for (const ex of edu.examples) {
        const row = el("div", { class: "edu-example" });
        row.append(el("div", { class: "edu-ex-io" },
          el("span", { class: "edu-ex-tag" }, t("ui.edu.exIn")),
          exampleValue(ex.in),
        ));
        if (ex.param) {
          row.append(el("div", { class: "edu-ex-io" },
            el("span", { class: "edu-ex-tag" }, t("ui.edu.exParam")),
            exampleValue(ex.param),
          ));
        }
        row.append(el("div", { class: "edu-ex-io" },
          el("span", { class: "edu-ex-tag edu-ex-tag-out" }, t("ui.edu.exOut")),
          exampleValue(ex.out, true),
        ));
        if (ex.desc) {
          const exd = el("div", { class: "edu-ex-desc" });
          exd.append(parse(ex.desc));
          row.append(exd);
        }
        if (eduOp && !eduOp.referenceOnly && !eduOp.requiresBridge && eduOp.id !== "cryptoTryAll" && (ex.in != null || ex.run)) {
          row.append(el("div", { class: "edu-ex-foot" },
            el("button", {
              type: "button",
              class: "edu-ex-try",
              onclick: () => applyEduExample(ex, opId, { wsEl, state, getOp, t, toast, updateDirSeg, fillOperationFields }),
            }, msym("play_arrow"), el("span", {}, tl("ui.edu.tryExample", "填入并试跑", "Fill & Run"))),
          ));
        }
        exWrap.append(row);
      }
      section("ui.edu.example", exWrap);
    }

    if (Array.isArray(edu.tips) && edu.tips.length) {
      const ul = el("ul", { class: "edu-tips" });
      for (const tip of edu.tips) {
        const li = el("li", { class: "edu-tip" });
        li.append(parse(tip));
        ul.append(li);
      }
      section("ui.edu.tips", ul);
    }

    if (Array.isArray(edu.aka) && edu.aka.length) {
      const akaList = isCnBaseLocale() ? edu.aka : edu.aka.filter((a) => !/[\u4e00-\u9fff]/.test(a));
      if (akaList.length) {
        const chips = el("div", { class: "edu-aka-chips" });
        for (const a of akaList) chips.append(el("span", { class: "edu-aka-chip" }, a));
        section("ui.edu.aka", chips);
      }
    }

    return card;
  }

  function mountBuiltCard(host, opId, edu, guard, deferMath = false, { hideHead = false } = {}) {
    if (!guard()) return;
    const card = buildEduCardElement(opId, edu, { hideHead });
    if (!guard()) return;
    const slot = host.querySelector(":scope > .edu-slot");
    const previous = host.querySelector(":scope > .edu-card");
    if (slot) slot.replaceWith(card);
    else if (previous) previous.replaceWith(card);
    else host.append(card);

    if (card.querySelector("[data-tex]:not([data-tex-done])")) {
      loadKatex().then(() => {
        if (!guard() || !card.isConnected) return;
        const paintMath = () => {
          if (!guard() || !card.isConnected) return;
          renderMathIn(card);
        };
        const queuePaint = () => {
          if (deferMath && typeof requestAnimationFrame === "function") {
            pendingRaf = requestAnimationFrame(() => {
              pendingRaf = 0;
              paintMath();
            });
          } else {
            paintMath();
          }
        };
        if (typeof window !== "undefined" && window.HLSpring?.isRunning?.() && typeof window.HLSpring.onIdle === "function") {
          window.HLSpring.onIdle(queuePaint);
        } else {
          queuePaint();
        }
      });
    }
  }

  function scheduleAfterSpring(fn, guard) {
    const run = () => {
      if (!guard()) return;
      fn();
    };
    if (typeof window !== "undefined" && window.HLSpring?.isRunning?.() && typeof window.HLSpring.onIdle === "function") {
      window.HLSpring.onIdle(() => {
        if (!guard()) return;
        if (typeof requestAnimationFrame === "function") {
          pendingRaf = requestAnimationFrame(() => {
            pendingRaf = 0;
            run();
          });
        } else {
          run();
        }
      });
    } else {
      run();
    }
  }

  function mountEduCardDeferred(host, opId, { isCurrent, immediate = false, hideHead = false } = {}) {
    cancel();
    const myToken = renderToken;
    const guard = () => myToken === renderToken && host.isConnected && (!isCurrent || isCurrent());

    const clearSlot = () => {
      host.querySelector(":scope > .edu-slot")?.remove();
    };

    const edu = getEduSync(opId, getLocale());
    if (!edu) {
      if (getEduContentSettled()) {
        clearSlot();
        return;
      }
      if (!host.querySelector(":scope > .edu-slot") && !host.querySelector(":scope > .edu-card")) {
        host.append(createSlotElement(opId));
      }
      eduContentReady().then((m) => {
        if (!guard()) return;
        const resolved = m ? getEduSync(opId, getLocale()) : null;
        if (!resolved) {
          clearSlot();
          return;
        }
        pendingRaf = requestAnimationFrame(() => {
          pendingRaf = 0;
          scheduleAfterSpring(() => mountBuiltCard(host, opId, resolved, guard, true, { hideHead }), guard);
        });
      });
      return;
    }

    if (immediate) {
      mountBuiltCard(host, opId, edu, guard, false, { hideHead });
      return;
    }

    if (!host.querySelector(":scope > .edu-slot") && !host.querySelector(":scope > .edu-card")) {
      host.append(createSlotElement(opId));
    }

    // Wait one rAF so the workbench shell and IO editors commit their first frame
    // immediately, then wait for any active spring slider glide to rest so heavy
    // EDU indexing/KaTeX never stalls mid-flight animation frames.
    pendingRaf = requestAnimationFrame(() => {
      pendingRaf = 0;
      if (!guard()) return;
      pendingTimer = setTimeout(() => {
        pendingTimer = 0;
        scheduleAfterSpring(() => mountBuiltCard(host, opId, edu, guard, true, { hideHead }), guard);
      }, 0);
    });
  }

  return {
    mountDeferred: mountEduCardDeferred,
    cancel,
  };
}
