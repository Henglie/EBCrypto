/*
 * brutePoolWorker.js — CSP-safe static ES module Worker for workerPool.js.
 *
 * Replaces dynamic Blob URL + `new Function()` deserialization so parallel brute-force
 * works cleanly under strict Content-Security-Policy (`script-src 'self'`, no `'unsafe-eval'`,
 * no `blob:` worker sources). Pure built-in handlers only, zero eval, zero network.
 */

function runXorRange(bytes, range) {
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const start = Math.max(0, Math.min(256, Number(range?.start) || 0));
  const end = Math.max(start, Math.min(256, Number(range?.end) || 0));
  const printableOnly = Boolean(range?.printableOnly);
  const td = new TextDecoder("utf-8", { fatal: false });
  const lines = [];
  for (let k = start; k < end; k++) {
    const out = new Uint8Array(buf.length);
    for (let i = 0; i < buf.length; i++) out[i] = buf[i] ^ k;
    const s = td.decode(out);
    if (printableOnly) {
      let printable = 0;
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        if (c >= 0x20 && c <= 0x7e) printable++;
      }
      if (printable < s.length * 0.8) continue;
    }
    lines.push(`0x${k.toString(16).padStart(2, "0")} (${k}): ${s}`);
  }
  return lines.join("\n");
}

function runCaesarRange(text, range) {
  const s = String(text ?? "");
  const start = Math.max(1, Math.min(26, Number(range?.start) || 1));
  const end = Math.max(start, Math.min(26, Number(range?.end) || 1));
  const lines = [];
  for (let shift = start; shift < end; shift++) {
    const out = s.replace(/[a-z]/gi, (c) => {
      const base = c <= "Z" ? 65 : 97;
      return String.fromCharCode(((c.charCodeAt(0) - base + shift) % 26) + base);
    });
    lines.push(`shift ${shift}: ${out}`);
  }
  return lines.join("\n");
}

const HANDLERS = {
  xorRange: runXorRange,
  caesarRange: runCaesarRange,
};

self.onmessage = function (e) {
  const { taskId, handler, input, key } = e.data || {};
  try {
    const fn = HANDLERS[handler];
    if (typeof fn !== "function") {
      throw new Error(`Unknown workerPool handler: ${String(handler)}`);
    }
    const result = fn(input, key);
    self.postMessage({ taskId, ok: true, result });
  } catch (err) {
    self.postMessage({ taskId, ok: false, error: err && err.message ? err.message : String(err) });
  }
};
