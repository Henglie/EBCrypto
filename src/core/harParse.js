/*
 * harParse.js — W3C HTTP Archive (HAR 1.2) 离线解析与流量取证分析器（cat:'forensic'，单向 run）。
 *
 * 规范依据：
 *   - W3C HTTP Archive (HAR 1.2) Specification：log / creator / browser / pages / entries / request / response / timings / content
 *   - RFC 7519 (JWT) / RFC 6265 (HTTP Cookies: HttpOnly / Secure / SameSite)
 *   - RFC 6797 (HSTS) / CSP / CORS 安全头取证基线
 *
 * 纯前端零 UI/DOM/网络依赖，100% 离线解析，可 Node / Worker 直跑。
 */
import { register } from "./registry.js";
import { b64ToBytes, bytesToHex, decodeUtf8Lossless, sniffMagic } from "./bytesIo.js";

// ============================================================
// 错误类型
// ============================================================
export class HarParseError extends Error {
  constructor(code, message, detail = {}) {
    super(message);
    this.name = "HarParseError";
    this.code = code;
    this.detail = detail;
  }
}

function fail(code, message, detail) {
  throw new HarParseError(code, message, detail);
}

const VALID_MODES = new Set(["summary", "entries", "headers", "cookies", "tokens", "bodies"]);

const AUTH_HEADER_NAMES = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "api-key",
  "x-auth-token",
  "x-access-token",
  "x-csrf-token",
  "x-xsrf-token",
  "csrf-token",
  "x-amz-security-token",
]);

const JWT_RE = /\beyJ[A-Za-z0-9_-]{3,}\.eyJ[A-Za-z0-9_-]{3,}\.[A-Za-z0-9_-]*/g;
const CRED_FIELD_RE = /(?:^|[&?\s"'])(password|passwd|pwd|pass|secret|client_secret|api_key|apikey|access_token|refresh_token)(?:["'\s]*[:=])/i;
const SENSITIVE_COOKIE_RE = /(session|sess|sid|token|auth|jwt|jsessionid|phpsessid|csrf|xsrf)/i;

// ============================================================
// 输入归一化与基础工具
// ============================================================
function normalizeBytesArg(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (Array.isArray(input)) {
    const out = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) out[i] = input[i] & 0xFF;
    return out;
  }
  return null;
}

function decodeInputToText(input) {
  const rb = normalizeBytesArg(input);
  if (rb) {
    const dec = decodeUtf8Lossless(rb);
    if (!dec.ok) fail("HAR_INVALID_UTF8", `HAR 字节流不是合法 UTF-8: ${dec.reason}`);
    return dec.text.replace(/^\uFEFF/, "");
  }
  const s = String(input == null ? "" : input).replace(/^\uFEFF/, "");
  if (!s.trim()) fail("HAR_EMPTY_INPUT", "空输入：请粘贴 HAR 1.2 JSON 文本或拖入 .har 文件");
  return s;
}

function tryDecodeJwt(token) {
  const parts = String(token).split(".");
  if (parts.length !== 3) return null;
  try {
    const hdrBytes = b64ToBytes(parts[0]);
    const payBytes = b64ToBytes(parts[1]);
    const hdrText = decodeUtf8Lossless(hdrBytes);
    const payText = decodeUtf8Lossless(payBytes);
    if (!hdrText.ok || !payText.ok) return null;
    const header = JSON.parse(hdrText.text);
    const payload = JSON.parse(payText.text);
    if (!header || typeof header !== "object" || Array.isArray(header)) return null;
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
    const alg = String(header.alg || "");
    const findings = [];
    if (!alg || alg.toLowerCase() === "none") findings.push("CRITICAL: alg=none (unsigned JWT)");
    if (parts[2].length === 0) findings.push("Empty signature segment");
    return {
      token,
      alg: alg || "(missing)",
      typ: header.typ || null,
      kid: header.kid || null,
      header,
      payload,
      signaturePresent: parts[2].length > 0,
      findings,
    };
  } catch {
    return null;
  }
}

function buildUrlMatcher(filterStr) {
  const f = String(filterStr || "").trim();
  if (!f) return () => true;
  if (f.startsWith("/") && f.lastIndexOf("/") > 0) {
    const lastSlash = f.lastIndexOf("/");
    const pattern = f.slice(1, lastSlash);
    const flags = f.slice(lastSlash + 1) || "i";
    try {
      const re = new RegExp(pattern, flags);
      return (u) => re.test(u);
    } catch (e) {
      fail("HAR_INVALID_FILTER", `urlFilter 正则非法: ${e.message}`);
    }
  }
  const lower = f.toLowerCase();
  return (u) => String(u || "").toLowerCase().includes(lower);
}

function buildMethodMatcher(methodStr) {
  const f = String(methodStr || "").trim().toUpperCase();
  if (!f || f === "ALL" || f === "*") return () => true;
  const set = new Set(f.split(/[\s,;]+/).filter(Boolean));
  return (m) => set.has(String(m || "").toUpperCase());
}

function buildStatusMatcher(statusStr) {
  const f = String(statusStr || "").trim().toLowerCase();
  if (!f || f === "all" || f === "*") return () => true;
  const rangeMatch = /^(\d{3})\s*(?:\.\.|-)\s*(\d{3})$/.exec(f);
  if (rangeMatch) {
    const lo = Number(rangeMatch[1]);
    const hi = Number(rangeMatch[2]);
    return (st) => st >= lo && st <= hi;
  }
  const classMatch = /^([1-5])xx$/.exec(f);
  if (classMatch) {
    const cls = Number(classMatch[1]);
    return (st) => Math.floor(st / 100) === cls;
  }
  const parts = f.split(/[\s,;]+/).filter(Boolean).map((x) => Number(x));
  if (parts.some((n) => !Number.isInteger(n))) {
    fail("HAR_INVALID_FILTER", `statusFilter 非法: ${statusStr}`);
  }
  const set = new Set(parts);
  return (st) => set.has(st);
}

function headerListToMap(headers) {
  const list = Array.isArray(headers) ? headers : [];
  const map = new Map();
  for (const h of list) {
    if (!h || typeof h.name !== "string") continue;
    const k = h.name.toLowerCase();
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(String(h.value ?? ""));
  }
  return map;
}

function parseSetCookieLine(raw) {
  const parts = String(raw || "").split(";").map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return null;
  const eq = parts[0].indexOf("=");
  const name = eq >= 0 ? parts[0].slice(0, eq).trim() : parts[0];
  const value = eq >= 0 ? parts[0].slice(eq + 1).trim() : "";
  let httpOnly = false;
  let secure = false;
  let sameSite = null;
  let path = null;
  let domain = null;
  for (let i = 1; i < parts.length; i++) {
    const seg = parts[i];
    const low = seg.toLowerCase();
    if (low === "httponly") httpOnly = true;
    else if (low === "secure") secure = true;
    else if (low.startsWith("samesite=")) sameSite = seg.slice(9).trim();
    else if (low.startsWith("path=")) path = seg.slice(5).trim();
    else if (low.startsWith("domain=")) domain = seg.slice(7).trim();
  }
  return { name, value, httpOnly, secure, sameSite, path, domain };
}

function parseRequestCookieHeader(raw) {
  const out = [];
  for (const seg of String(raw || "").split(";")) {
    const t = seg.trim();
    if (!t) continue;
    const eq = t.indexOf("=");
    if (eq >= 0) out.push({ name: t.slice(0, eq).trim(), value: t.slice(eq + 1).trim() });
  }
  return out;
}

function decodeEntryBody(content) {
  if (!content || typeof content !== "object") return null;
  const mimeType = String(content.mimeType || "");
  const encoding = String(content.encoding || "").toLowerCase();
  const rawText = content.text;
  if (rawText === undefined || rawText === null) {
    return {
      mimeType,
      size: typeof content.size === "number" ? content.size : 0,
      encoding: encoding || "none",
      present: false,
      text: "",
      json: null,
      binaryMagic: null,
    };
  }
  if (encoding === "base64") {
    let rawBytes;
    try {
      rawBytes = b64ToBytes(rawText);
    } catch (e) {
      return {
        mimeType,
        size: rawText.length,
        encoding: "base64",
        present: true,
        decodeError: e.message,
        text: "",
        json: null,
        binaryMagic: null,
      };
    }
    const magic = sniffMagic(rawBytes);
    const utf8 = decodeUtf8Lossless(rawBytes);
    let json = null;
    if (utf8.ok && (mimeType.toLowerCase().includes("json") || /^[\s]*[\[{]/.test(utf8.text))) {
      try { json = JSON.parse(utf8.text); } catch { /* not json */ }
    }
    return {
      mimeType,
      size: rawBytes.length,
      encoding: "base64",
      present: true,
      isUtf8: utf8.ok,
      text: utf8.ok ? utf8.text : "",
      hexPreview: utf8.ok ? null : bytesToHex(rawBytes.subarray(0, 64), { upper: true, space: true }),
      binaryMagic: magic,
      json,
    };
  }
  const textStr = String(rawText);
  let json = null;
  if (mimeType.toLowerCase().includes("json") || /^[\s]*[\[{]/.test(textStr)) {
    try { json = JSON.parse(textStr); } catch { /* not json */ }
  }
  return {
    mimeType,
    size: typeof content.size === "number" ? content.size : textStr.length,
    encoding: encoding || "utf-8",
    present: true,
    isUtf8: true,
    text: textStr,
    binaryMagic: null,
    json,
  };
}

// ============================================================
// 主入口：parseHarArchive(textOrBytes, opts?)
// ============================================================
export function parseHarArchive(textOrBytes, opts = {}) {
  const o = opts || {};
  const extractMode = String(o.extractMode || "summary").toLowerCase();
  if (!VALID_MODES.has(extractMode)) {
    fail("HAR_INVALID_MODE", `不支持的 extractMode: ${o.extractMode}（可选 summary/entries/headers/cookies/tokens/bodies）`);
  }
  const maxEntries = Number.isFinite(Number(o.maxEntries)) && Number(o.maxEntries) > 0 ? Math.floor(Number(o.maxEntries)) : 200;

  const jsonText = decodeInputToText(textOrBytes);
  let doc;
  try {
    doc = JSON.parse(jsonText);
  } catch (e) {
    fail("HAR_INVALID_JSON", `HAR JSON 解析失败: ${e.message}`);
  }
  if (!doc || typeof doc !== "object" || Array.isArray(doc) || !doc.log || typeof doc.log !== "object" || Array.isArray(doc.log)) {
    fail("HAR_INVALID_SCHEMA", "非 W3C HAR 1.2 结构：缺少顶层 log 对象");
  }
  const log = doc.log;
  if (!Array.isArray(log.entries)) {
    fail("HAR_INVALID_SCHEMA", "非 W3C HAR 1.2 结构：log.entries 必须为数组");
  }
  if (log.version !== undefined && typeof log.version !== "string") {
    fail("HAR_INVALID_SCHEMA", "非 W3C HAR 1.2 结构：log.version 必须为字符串");
  }
  if (log.pages !== undefined && !Array.isArray(log.pages)) {
    fail("HAR_INVALID_SCHEMA", "非 W3C HAR 1.2 结构：log.pages 必须为数组");
  }

  const matchUrl = buildUrlMatcher(o.urlFilter);
  const matchMethod = buildMethodMatcher(o.methodFilter);
  const matchStatus = buildStatusMatcher(o.statusFilter);

  const creator = log.creator && typeof log.creator === "object"
    ? `${log.creator.name || "Unknown"} ${log.creator.version || ""}`.trim()
    : "(unknown)";
  const browser = log.browser && typeof log.browser === "object"
    ? `${log.browser.name || "Unknown"} ${log.browser.version || ""}`.trim()
    : null;
  const pages = (log.pages || []).map((pg) => ({
    id: pg?.id || "",
    title: pg?.title || "",
    startedDateTime: pg?.startedDateTime || "",
    onContentLoad: pg?.pageTimings?.onContentLoad ?? null,
    onLoad: pg?.pageTimings?.onLoad ?? null,
  }));

  const statusDist = {};
  const statusClasses = { "1xx": 0, "2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0, other: 0 };
  const methodDist = {};
  const mimeDist = {};
  const schemeDist = { https: 0, http: 0, other: 0 };
  const tlsVersions = new Set();

  const times = [];
  const timingSums = { blocked: 0, dns: 0, connect: 0, ssl: 0, send: 0, wait: 0, receive: 0 };
  const timingCounts = { blocked: 0, dns: 0, connect: 0, ssl: 0, send: 0, wait: 0, receive: 0 };

  const matchedEntries = [];
  const authHeaders = [];
  const cookiesList = [];
  const jwtMap = new Map();
  const cleartextLeaks = [];
  const securityHeaderIssues = [];
  const bodiesList = [];

  for (let idx = 0; idx < log.entries.length; idx++) {
    const e = log.entries[idx];
    if (!e || typeof e !== "object") continue;
    const req = e.request && typeof e.request === "object" ? e.request : {};
    const rsp = e.response && typeof e.response === "object" ? e.response : {};
    const url = String(req.url || "");
    const method = String(req.method || "GET").toUpperCase();
    const status = typeof rsp.status === "number" ? rsp.status : 0;

    if (!matchUrl(url) || !matchMethod(method) || !matchStatus(status)) {
      continue;
    }

    const reqHdrs = headerListToMap(req.headers);
    const rspHdrs = headerListToMap(rsp.headers);
    const mimeRaw = String(rsp.content?.mimeType || rspHdrs.get("content-type")?.[0] || "(none)");
    const mime = mimeRaw.split(";")[0].trim().toLowerCase() || "(none)";

    statusDist[status] = (statusDist[status] || 0) + 1;
    const cls = Math.floor(status / 100);
    if (cls >= 1 && cls <= 5) statusClasses[`${cls}xx`]++;
    else statusClasses.other++;

    methodDist[method] = (methodDist[method] || 0) + 1;
    mimeDist[mime] = (mimeDist[mime] || 0) + 1;

    const isHttpCleartext = url.toLowerCase().startsWith("http://");
    const isHttps = url.toLowerCase().startsWith("https://");
    if (isHttps) schemeDist.https++;
    else if (isHttpCleartext) schemeDist.http++;
    else schemeDist.other++;

    if (e._tlsVersion) tlsVersions.add(String(e._tlsVersion));
    if (e._securityDetails?.protocol) tlsVersions.add(String(e._securityDetails.protocol));

    const entryTime = typeof e.time === "number" && Number.isFinite(e.time) && e.time >= 0 ? e.time : null;
    if (entryTime !== null) times.push(entryTime);
    if (e.timings && typeof e.timings === "object") {
      for (const k of Object.keys(timingSums)) {
        const v = e.timings[k];
        if (typeof v === "number" && Number.isFinite(v) && v >= 0) {
          timingSums[k] += v;
          timingCounts[k]++;
        }
      }
    }

    const safeReqHdrs = Array.isArray(req.headers) ? req.headers : [];
    const safeRspHdrs = Array.isArray(rsp.headers) ? rsp.headers : [];
    const safeReqCookies = Array.isArray(req.cookies) ? req.cookies : [];
    const safeRspCookies = Array.isArray(rsp.cookies) ? rsp.cookies : [];

    // 1) Auth & sensitive headers
    for (const [side, hList] of [["request", safeReqHdrs], ["response", safeRspHdrs]]) {
      for (const h of hList) {
        if (!h || typeof h.name !== "string") continue;
        const low = h.name.toLowerCase();
        const val = String(h.value ?? "");
        if (AUTH_HEADER_NAMES.has(low) || /token|secret|api[-_]?key|auth/i.test(low)) {
          authHeaders.push({ entryIndex: idx, side, url, name: h.name, value: val });
        }
        const jwts = val.match(JWT_RE);
        if (jwts) {
          for (const tok of jwts) {
            const dec = tryDecodeJwt(tok);
            if (dec && !jwtMap.has(tok)) jwtMap.set(tok, { ...dec, entryIndex: idx, location: `${side} header ${h.name}`, url });
          }
        }
      }
    }

    // 2) Cookies (request & response)
    const seenReqCookies = new Set();
    for (const c of safeReqCookies) {
      if (!c || !c.name) continue;
      seenReqCookies.add(c.name);
      cookiesList.push({ entryIndex: idx, side: "request", url, name: c.name, value: String(c.value ?? "") });
    }
    for (const rawCookie of (reqHdrs.get("cookie") || [])) {
      for (const c of parseRequestCookieHeader(rawCookie)) {
        if (!seenReqCookies.has(c.name)) {
          cookiesList.push({ entryIndex: idx, side: "request", url, name: c.name, value: c.value });
        }
      }
    }
    const seenRspCookies = new Set();
    for (const c of safeRspCookies) {
      if (!c || !c.name) continue;
      seenRspCookies.add(c.name);
      const item = {
        entryIndex: idx,
        side: "response",
        url,
        name: c.name,
        value: String(c.value ?? ""),
        httpOnly: Boolean(c.httpOnly),
        secure: Boolean(c.secure),
        sameSite: c.sameSite || null,
        path: c.path || null,
        domain: c.domain || null,
      };
      cookiesList.push(item);
      if (SENSITIVE_COOKIE_RE.test(c.name) && (!item.httpOnly || !item.secure)) {
        securityHeaderIssues.push({
          entryIndex: idx,
          url,
          kind: "cookie-flags",
          detail: `Sensitive cookie "${c.name}" missing ${[!item.httpOnly && "HttpOnly", !item.secure && "Secure"].filter(Boolean).join(" & ")}`,
        });
      }
    }
    for (const scRaw of (rspHdrs.get("set-cookie") || [])) {
      const sc = parseSetCookieLine(scRaw);
      if (!sc) continue;
      if (!seenRspCookies.has(sc.name)) {
        cookiesList.push({ entryIndex: idx, side: "response", url, ...sc });
        if (SENSITIVE_COOKIE_RE.test(sc.name) && (!sc.httpOnly || !sc.secure)) {
          securityHeaderIssues.push({
            entryIndex: idx,
            url,
            kind: "cookie-flags",
            detail: `Sensitive cookie "${sc.name}" missing ${[!sc.httpOnly && "HttpOnly", !sc.secure && "Secure"].filter(Boolean).join(" & ")}`,
          });
        }
      }
    }

    // 3) Cleartext HTTP credential / token leak checks
    const postText = String(req.postData?.text || "");
    const postParamsStr = Array.isArray(req.postData?.params)
      ? req.postData.params.map((p) => `${p.name}=${p.value}`).join("&")
      : "";
    const combinedReqPayload = `${url}\n${postText}\n${postParamsStr}`;
    const bodyJwts = combinedReqPayload.match(JWT_RE);
    if (bodyJwts) {
      for (const tok of bodyJwts) {
        const dec = tryDecodeJwt(tok);
        if (dec && !jwtMap.has(tok)) jwtMap.set(tok, { ...dec, entryIndex: idx, location: "request body/url", url });
      }
    }

    if (isHttpCleartext) {
      const reasons = [];
      if (reqHdrs.has("authorization")) reasons.push("Authorization header over cleartext HTTP");
      if (reqHdrs.has("cookie") || (req.cookies && req.cookies.length > 0)) reasons.push("Cookie transmitted over cleartext HTTP");
      if (reqHdrs.has("x-api-key") || reqHdrs.has("x-auth-token")) reasons.push("API Key/Token header over cleartext HTTP");
      if (CRED_FIELD_RE.test(combinedReqPayload)) reasons.push("Credential field (password/secret/token) in cleartext HTTP URL/body");
      if (reasons.length > 0) {
        cleartextLeaks.push({ entryIndex: idx, method, url, reasons });
      }
    }

    // 4) Missing security headers on HTML / JSON responses
    if (status >= 200 && status < 400 && (mime.includes("html") || mime.includes("json"))) {
      const missing = [];
      if (isHttps && !rspHdrs.has("strict-transport-security")) missing.push("Strict-Transport-Security");
      if (mime.includes("html") && !rspHdrs.has("content-security-policy")) missing.push("Content-Security-Policy");
      if (!rspHdrs.has("x-content-type-options")) missing.push("X-Content-Type-Options");
      if (mime.includes("html") && !rspHdrs.has("x-frame-options")) missing.push("X-Frame-Options");
      if (missing.length > 0) {
        securityHeaderIssues.push({
          entryIndex: idx,
          url,
          kind: "missing-headers",
          missing,
        });
      }
      const acao = rspHdrs.get("access-control-allow-origin")?.[0];
      const acac = rspHdrs.get("access-control-allow-credentials")?.[0];
      if (acao === "*" && String(acac || "").toLowerCase() === "true") {
        securityHeaderIssues.push({
          entryIndex: idx,
          url,
          kind: "cors-wildcard-credentials",
          detail: "Access-Control-Allow-Origin: * with Access-Control-Allow-Credentials: true",
        });
      }
    }

    // 5) Decode response & request bodies + JWT scan in response body
    const decodedRspBody = decodeEntryBody(rsp.content);
    if (decodedRspBody && decodedRspBody.text) {
      const rspJwts = decodedRspBody.text.match(JWT_RE);
      if (rspJwts) {
        for (const tok of rspJwts) {
          const dec = tryDecodeJwt(tok);
          if (dec && !jwtMap.has(tok)) jwtMap.set(tok, { ...dec, entryIndex: idx, location: "response body", url });
        }
      }
    }
    if (decodedRspBody && (decodedRspBody.present || postText || postParamsStr)) {
      bodiesList.push({
        entryIndex: idx,
        method,
        url,
        status,
        requestBody: req.postData ? { mimeType: req.postData.mimeType || "", text: postText, params: req.postData.params || null } : null,
        responseBody: decodedRspBody,
      });
    }

    matchedEntries.push({
      index: idx,
      startedDateTime: e.startedDateTime || "",
      method,
      url,
      httpVersion: req.httpVersion || "",
      status,
      statusText: rsp.statusText || "",
      mimeType: mime,
      timeMs: entryTime,
      bodySize: decodedRspBody?.size ?? (rsp.bodySize ?? 0),
      requestHeaders: req.headers || [],
      responseHeaders: rsp.headers || [],
    });
  }

  const timingAvg = {};
  for (const k of Object.keys(timingSums)) {
    timingAvg[k] = timingCounts[k] ? Number((timingSums[k] / timingCounts[k]).toFixed(2)) : null;
  }
  const totalTimeMs = times.reduce((a, b) => a + b, 0);
  const timingSummary = {
    entriesWithTiming: times.length,
    totalMs: Number(totalTimeMs.toFixed(2)),
    avgMs: times.length ? Number((totalTimeMs / times.length).toFixed(2)) : 0,
    minMs: times.length ? Math.min(...times) : 0,
    maxMs: times.length ? Math.max(...times) : 0,
    avgStagesMs: timingAvg,
  };

  const tokens = [...jwtMap.values()];

  return {
    version: log.version || "1.2",
    extractMode,
    creator,
    browser,
    pages,
    totalEntries: log.entries.length,
    matchedEntriesCount: matchedEntries.length,
    statusDistribution: statusDist,
    statusClasses,
    methodDistribution: methodDist,
    mimeDistribution: mimeDist,
    transportBreakdown: { ...schemeDist, tlsVersions: [...tlsVersions] },
    timingSummary,
    securityFindings: {
      authHeaderCount: authHeaders.length,
      cookieCount: cookiesList.length,
      jwtCount: tokens.length,
      cleartextLeakCount: cleartextLeaks.length,
      securityHeaderIssueCount: securityHeaderIssues.length,
      authHeaders,
      cookies: cookiesList,
      tokens,
      cleartextLeaks,
      securityHeaderIssues,
    },
    entries: matchedEntries.slice(0, maxEntries),
    bodies: bodiesList.slice(0, maxEntries),
  };
}

// ============================================================
// 文本报告格式化
// ============================================================
export function formatHarReport(parsed) {
  const lines = [];
  const mode = parsed.extractMode;
  lines.push(`=== HAR ${parsed.version} 离线分析与安全取证报告 [mode=${mode}] ===`);
  lines.push(`Creator: ${parsed.creator}${parsed.browser ? ` | Browser: ${parsed.browser}` : ""}`);
  lines.push(`Pages: ${parsed.pages.length} | Entries: ${parsed.matchedEntriesCount}/${parsed.totalEntries} matched`);
  lines.push(`Transport: HTTPS=${parsed.transportBreakdown.https}, HTTP(cleartext)=${parsed.transportBreakdown.http}, Other=${parsed.transportBreakdown.other}`);
  lines.push(`Status Classes: 2xx=${parsed.statusClasses["2xx"]}  3xx=${parsed.statusClasses["3xx"]}  4xx=${parsed.statusClasses["4xx"]}  5xx=${parsed.statusClasses["5xx"]}`);
  lines.push(`Timing: total=${parsed.timingSummary.totalMs}ms  avg=${parsed.timingSummary.avgMs}ms  min=${parsed.timingSummary.minMs}ms  max=${parsed.timingSummary.maxMs}ms`);
  lines.push(`Security Summary: AuthHeaders=${parsed.securityFindings.authHeaderCount}, Cookies=${parsed.securityFindings.cookieCount}, JWTs=${parsed.securityFindings.jwtCount}, CleartextLeaks=${parsed.securityFindings.cleartextLeakCount}, HeaderIssues=${parsed.securityFindings.securityHeaderIssueCount}`);
  lines.push("");

  if (mode === "summary") {
    lines.push("--- Methods ---");
    lines.push(Object.entries(parsed.methodDistribution).map(([k, v]) => `${k}: ${v}`).join(" | ") || "(none)");
    lines.push("--- Status Codes ---");
    lines.push(Object.entries(parsed.statusDistribution).map(([k, v]) => `${k}: ${v}`).join(" | ") || "(none)");
    lines.push("--- MIME Types ---");
    lines.push(Object.entries(parsed.mimeDistribution).map(([k, v]) => `${k}: ${v}`).join(" | ") || "(none)");
    if (parsed.pages.length > 0) {
      lines.push("--- Pages ---");
      for (const pg of parsed.pages) {
        lines.push(`  [${pg.id}] ${pg.title} (${pg.startedDateTime}) onLoad=${pg.onLoad ?? "-"}ms`);
      }
    }
    if (parsed.securityFindings.cleartextLeakCount > 0 || parsed.securityFindings.jwtCount > 0 || parsed.securityFindings.securityHeaderIssueCount > 0) {
      lines.push("");
      lines.push("--- 安全取证告警摘要 ---");
      for (const lk of parsed.securityFindings.cleartextLeaks) {
        lines.push(`  [CLEARTEXT #${lk.entryIndex}] ${lk.method} ${lk.url} -> ${lk.reasons.join("; ")}`);
      }
      for (const tk of parsed.securityFindings.tokens) {
        lines.push(`  [JWT #${tk.entryIndex}] alg=${tk.alg} @ ${tk.location}${tk.findings.length ? ` ⚠ ${tk.findings.join(", ")}` : ""}`);
      }
      for (const iss of parsed.securityFindings.securityHeaderIssues) {
        lines.push(`  [HEADER #${iss.entryIndex}] ${iss.url} -> ${iss.detail || `Missing: ${iss.missing.join(", ")}`}`);
      }
    }
    return lines.join("\n").trimEnd();
  }

  if (mode === "entries") {
    lines.push(`--- 请求条目列表 (${parsed.entries.length}) ---`);
    for (const e of parsed.entries) {
      lines.push(`#${e.index} ${e.method} ${e.url} -> ${e.status} ${e.statusText} [${e.mimeType}] ${e.bodySize}B ${e.timeMs ?? "-"}ms`);
    }
    return lines.join("\n").trimEnd();
  }

  if (mode === "headers") {
    lines.push(`--- 认证与敏感请求/响应头 (${parsed.securityFindings.authHeaderCount}) ---`);
    for (const h of parsed.securityFindings.authHeaders) {
      lines.push(`#${h.entryIndex} [${h.side}] ${h.name}: ${h.value}  (${h.url})`);
    }
    if (parsed.securityFindings.securityHeaderIssues.length > 0) {
      lines.push("");
      lines.push(`--- 缺失安全响应头 / CORS 风险 (${parsed.securityFindings.securityHeaderIssueCount}) ---`);
      for (const iss of parsed.securityFindings.securityHeaderIssues) {
        lines.push(`#${iss.entryIndex} ${iss.url} -> ${iss.detail || `Missing: ${iss.missing.join(", ")}`}`);
      }
    }
    return lines.join("\n").trimEnd();
  }

  if (mode === "cookies") {
    lines.push(`--- Cookies 清单 (${parsed.securityFindings.cookieCount}) ---`);
    for (const c of parsed.securityFindings.cookies) {
      const flags = c.side === "response"
        ? ` [HttpOnly=${!!c.httpOnly}, Secure=${!!c.secure}, SameSite=${c.sameSite || "unset"}]`
        : "";
      lines.push(`#${c.entryIndex} [${c.side}] ${c.name}=${c.value}${flags}  (${c.url})`);
    }
    return lines.join("\n").trimEnd();
  }

  if (mode === "tokens") {
    lines.push(`--- JWT 令牌解码 (${parsed.securityFindings.jwtCount}) ---`);
    for (const tk of parsed.securityFindings.tokens) {
      lines.push(`#${tk.entryIndex} [${tk.location}] ${tk.url}`);
      lines.push(`  alg=${tk.alg}  Header=${JSON.stringify(tk.header)}`);
      lines.push(`  Payload=${JSON.stringify(tk.payload)}`);
      if (tk.findings.length) lines.push(`  Warnings: ${tk.findings.join("; ")}`);
    }
    if (parsed.securityFindings.cleartextLeaks.length > 0) {
      lines.push("");
      lines.push(`--- 明文 HTTP 凭据/令牌外泄 (${parsed.securityFindings.cleartextLeakCount}) ---`);
      for (const lk of parsed.securityFindings.cleartextLeaks) {
        lines.push(`#${lk.entryIndex} ${lk.method} ${lk.url} -> ${lk.reasons.join("; ")}`);
      }
    }
    return lines.join("\n").trimEnd();
  }

  // bodies
  lines.push(`--- 请求/响应 Body 解码 (${parsed.bodies.length}) ---`);
  for (const b of parsed.bodies) {
    lines.push(`#${b.entryIndex} ${b.method} ${b.url} (${b.status})`);
    if (b.requestBody) {
      lines.push(`  [Request Body ${b.requestBody.mimeType}] ${b.requestBody.text || JSON.stringify(b.requestBody.params)}`);
    }
    if (b.responseBody && b.responseBody.present) {
      const rb = b.responseBody;
      lines.push(`  [Response Body ${rb.mimeType} enc=${rb.encoding} ${rb.size}B]`);
      if (rb.json !== null) lines.push(`    JSON: ${JSON.stringify(rb.json)}`);
      else if (rb.text) lines.push(`    Text: ${rb.text.slice(0, 512)}${rb.text.length > 512 ? " …" : ""}`);
      else if (rb.hexPreview) lines.push(`    Binary Hex: ${rb.hexPreview}${rb.binaryMagic ? ` (${rb.binaryMagic.name})` : ""}`);
    }
  }
  return lines.join("\n").trimEnd();
}

function harParseRun(text, p = {}) {
  const rb = normalizeBytesArg(p.rawBytes);
  const input = (rb && rb.length) ? rb : text;
  const parsed = parseHarArchive(input, {
    extractMode: p.extractMode || "summary",
    urlFilter: p.urlFilter || "",
    methodFilter: p.methodFilter || "",
    statusFilter: p.statusFilter || "",
    maxEntries: p.maxEntries ?? 200,
  });
  if (p.outputFormat === "json") {
    return JSON.stringify(parsed, null, 2);
  }
  return formatHarReport(parsed);
}

register({
  id: "harParse",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "parse" },
  tags: ["domain:analysis", "purpose:inspection", "data:structured"],
  cat: "forensic",
  acceptsBytes: true,
  name: "HAR 1.2 HTTP 归档取证分析",
  desc: "离线解析 W3C HAR 1.2 HTTP 归档：统计状态码/MIME/TLS/耗时摘要，按 URL/方法/状态过滤，提取敏感认证头、Cookie 安全属性、JWT 令牌解码、明文 HTTP 凭据告警与 Base64/JSON 响应体",
  params: [
    {
      key: "extractMode",
      label: "提取视图",
      labelKey: "op.harParse.param.extractMode",
      type: "select",
      default: "summary",
      options: [
        { value: "summary", label: "总览与安全告警摘要", labelKey: "op.harParse.param.extractMode.summary" },
        { value: "entries", label: "请求条目清单", labelKey: "op.harParse.param.extractMode.entries" },
        { value: "headers", label: "认证与安全响应头", labelKey: "op.harParse.param.extractMode.headers" },
        { value: "cookies", label: "Cookie 属性审计", labelKey: "op.harParse.param.extractMode.cookies" },
        { value: "tokens", label: "JWT 令牌与明文凭据", labelKey: "op.harParse.param.extractMode.tokens" },
        { value: "bodies", label: "Base64 / JSON Body 解码", labelKey: "op.harParse.param.extractMode.bodies" },
      ],
    },
    {
      key: "urlFilter",
      label: "URL 过滤 (子串或 /正则/)",
      labelKey: "op.harParse.param.urlFilter",
      type: "text",
      default: "",
      placeholder: "例如 /api/ 或 /^https:\\/\\/example/",
    },
    {
      key: "methodFilter",
      label: "HTTP 方法过滤",
      labelKey: "op.harParse.param.methodFilter",
      type: "text",
      default: "",
      placeholder: "留空=全部；例如 GET,POST",
    },
    {
      key: "statusFilter",
      label: "状态码过滤",
      labelKey: "op.harParse.param.statusFilter",
      type: "text",
      default: "",
      placeholder: "留空=全部；例如 200 或 4xx 或 400..499",
    },
    {
      key: "maxEntries",
      label: "最大列出条目数",
      labelKey: "op.harParse.param.maxEntries",
      type: "number",
      default: 200,
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.harParse.param.outputFormat",
      type: "select",
      default: "text",
      options: [
        { value: "text", label: "可读取证报告", labelKey: "op.harParse.param.outputFormat.text" },
        { value: "json", label: "结构化 JSON", labelKey: "op.harParse.param.outputFormat.json" },
      ],
    },
  ],
  run: harParseRun,
});
