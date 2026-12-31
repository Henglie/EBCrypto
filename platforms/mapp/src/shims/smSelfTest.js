/*
 * platforms/mapp/src/shims/smSelfTest.js — Zero-Node/zero-fetch GM/T 0028 KAT executor for micro-app bundle.
 */
import { registerSmSelfTestExecutors } from "../../../../src/core/smModuleGate.js";
import { sm3Bytes } from "../../../../src/core/hashExt.js";
import { sm4Encrypt, sm4Decrypt } from "../../../../src/core/modernExt.js";
import { ZucState } from "../../../../src/core/sm.js";

function h2b(hex) {
  const s = hex.replace(/\s+/g, "");
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function b2h(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, "0");
  return s;
}

function runCheck(id, standard, fn) {
  try {
    fn();
    return { id, standard, pass: true };
  } catch (err) {
    return { id, standard, pass: false, reason: err && err.message ? err.message : String(err) };
  }
}

function executeMappSmKats() {
  const t0 = Date.now();
  const katChecks = [
    runCheck("SM3", "GB/T 32905-2016 App A.1", () => {
      const got = b2h(sm3Bytes(new TextEncoder().encode("abc")));
      if (got !== "66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0") {
        throw new Error("SM3 KAT mismatch");
      }
    }),
    runCheck("SM4-ECB", "GB/T 32907-2016 App A.1", () => {
      const k = h2b("0123456789abcdeffedcba9876543210");
      const ct = sm4Encrypt(k, k, { mode: "ECB", pad: false });
      if (b2h(ct) !== "681edf34d206965e86b3e94f536e4246") throw new Error("SM4 enc mismatch");
      if (b2h(sm4Decrypt(ct, k, { mode: "ECB", pad: false })) !== "0123456789abcdeffedcba9876543210") {
        throw new Error("SM4 dec mismatch");
      }
    }),
    runCheck("ZUC-128", "GB/T 33133.1-2016 App A", () => {
      const st = new ZucState(new Uint8Array(16), new Uint8Array(16));
      const w1 = st.generate32bit().toString(16).padStart(8, "0");
      const w2 = st.generate32bit().toString(16).padStart(8, "0");
      if (w1 + w2 !== "27bede74018082da") throw new Error("ZUC-128 mismatch");
    }),
  ];
  const failedChecks = katChecks.filter((c) => !c.pass).map((c) => ({ id: c.id, reason: c.reason || "failed" }));
  const passed = failedChecks.length === 0;
  return {
    verifiedAt: new Date().toISOString(),
    elapsedMs: Date.now() - t0,
    integrityMode: "kat-bundled",
    katChecks,
    integrityChecks: [],
    failedChecks,
    passed,
    errorCode: passed ? null : "EBCTF_SM_KAT_FAILED",
    errorMessage: passed ? null : failedChecks.map((f) => `${f.id}: ${f.reason}`).join("; "),
  };
}

registerSmSelfTestExecutors({
  runSync: () => executeMappSmKats(),
  runAsync: async () => executeMappSmKats(),
});
