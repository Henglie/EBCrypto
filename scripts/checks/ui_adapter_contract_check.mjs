#!/usr/bin/env node
// Executable contract & zero-hidden-global verification for MT874.
// Installs throwing getters on __ebctfT, __ebctfToast, __ebctfLimitParams and confirm
// to guarantee core & engine modules never discover UI services through globals.

import assert from "node:assert/strict";
import {
  CONTRACT_VERSION,
  UI_ERROR_CODES,
  TIER_A_ROLES,
  TIER_B_ROLES,
  TIER_C_ROLES,
  ALL_STANDARD_ROLES,
  CANVAS_TOKEN_NAMES,
  CANVAS_FONT_NAMES,
  CANVAS_MEASURE_NAMES,
  DESIGN_TOKEN_ROLES,
  validateExtensionKey,
  sanitizeExtensions,
  validatePlatformAdapter,
  validateUiRendererAdapter,
  validateBootAppearance,
  renderUnifiedBootSkeleton,
  createBootMetrics,
  createMemoryPlatformAdapter,
} from "../../src/engine/index.js";
import { register, getOp, setParamLabelTranslator, getParamLabelTranslator } from "../../src/core/registry.js";
import {
  LIMIT_CONFIRM_CODE,
  LIMIT_CANCEL_CODE,
  checkLimit,
  withLimitContext,
  getLimitContext,
  setLimitConfirmHandler,
} from "../../src/core/limitGuard.js";

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, verdict: "PASS" });
  } catch (err) {
    results.push({ name, verdict: "FAIL", error: err?.message || String(err) });
  }
}

const POISON_GLOBALS = ["__ebctfT", "__ebctfToast", "__ebctfLimitParams", "confirm"];
const savedDescriptors = POISON_GLOBALS.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
const savedWorker = Object.getOwnPropertyDescriptor(globalThis, "Worker");

try {
  // Poison all legacy hidden globals with throwing getters.
  for (const key of POISON_GLOBALS) {
    Object.defineProperty(globalThis, key, {
      configurable: true,
      get() {
        throw new Error(`Forbidden hidden global access: ${key}`);
      },
    });
  }

  await test("contract roles cover 23 Tier A + 3 Tier B + 4 Tier C and DESIGN.md tokens", () => {
    assert.equal(CONTRACT_VERSION, 1);
    assert.equal(TIER_A_ROLES.length, 23);
    assert.equal(TIER_B_ROLES.length, 3);
    assert.equal(TIER_C_ROLES.length, 4);
    assert.equal(ALL_STANDARD_ROLES.length, 30);
    assert.equal(new Set(ALL_STANDARD_ROLES).size, 30);
    assert.equal(CANVAS_TOKEN_NAMES.length, 12);
    assert.deepEqual([...CANVAS_FONT_NAMES], ["body", "code", "symbol"]);
    assert.deepEqual([...CANVAS_MEASURE_NAMES], ["borderWidth", "focusWidth", "gridGap", "lineHeight"]);
    assert.equal(DESIGN_TOKEN_ROLES.fieldFocusBg.cssVar, "--field-focus-bg");
    assert.equal(DESIGN_TOKEN_ROLES.fieldFocusBg.light, "#f5f1ec");
    assert.equal(DESIGN_TOKEN_ROLES.fieldFocusBg.dark, "#2e2a28");
    assert.equal(DESIGN_TOKEN_ROLES.radii.rLg, "12px");
    assert.equal(DESIGN_TOKEN_ROLES.radii.rXl, "16px");
    assert.equal(DESIGN_TOKEN_ROLES.spacing.padCard, "20px");
  });

  await test("extension key validation and value sanitization block injection and standard override", () => {
    assert.equal(validateExtensionKey("ext.ely-tg.liquidSwitch"), true);
    assert.equal(validateExtensionKey("ext.tg-m3.spring"), true);
    assert.equal(validateExtensionKey("ext.tg-m3.button"), false);
    assert.equal(validateExtensionKey("ext.__proto__.x"), false);
    assert.equal(validateExtensionKey("bad.key"), false);

    const { clean, rejected } = sanitizeExtensions({
      "ext.ely-tg.liquidSwitch": true,
      "ext.ely-tg.density": "compact",
      "ext.bad.fn": () => 1,
      "ext.bad.xss": "<script>alert(1)</script>",
      "ext.bad.css": "body{color:red}",
      "ext.bad.nan": Number.NaN,
      "ext.tg-m3.toggle": true,
      "not-ext": 123,
    });
    assert.deepEqual(clean, {
      "ext.ely-tg.liquidSwitch": true,
      "ext.ely-tg.density": "compact",
    });
    assert.equal(rejected.length, 6);
  });

  await test("validatePlatformAdapter rejects wrong version and missing methods with exact codes", () => {
    assert.throws(
      () => validatePlatformAdapter({ contractVersion: 2 }),
      (e) => e.code === UI_ERROR_CODES.CONTRACT_VERSION,
    );
    assert.throws(
      () => validatePlatformAdapter({ contractVersion: 1, storage: {} }),
      (e) => e.code === UI_ERROR_CODES.CAPABILITY_MISSING && e.missing === "storage.read",
    );
  });

  await test("validateUiRendererAdapter validates L1 and L2 contracts strictly", () => {
    const noop = () => {};
    assert.ok(validateUiRendererAdapter({
      contractVersion: 1, level: "controls", mount: noop, updatePreferences: noop, dispose: noop, createControl: noop,
    }));
    assert.ok(validateUiRendererAdapter({
      contractVersion: 1, level: "shell", mount: noop, updatePreferences: noop, dispose: noop, renderView: noop,
    }));
    assert.throws(
      () => validateUiRendererAdapter({ contractVersion: 9, level: "shell" }),
      (e) => e.code === UI_ERROR_CODES.CONTRACT_VERSION,
    );
    assert.throws(
      () => validateUiRendererAdapter({ contractVersion: 1, level: "controls", mount: noop, updatePreferences: noop, dispose: noop }),
      (e) => e.code === UI_ERROR_CODES.CAPABILITY_MISSING && e.missing === "createControl",
    );
    assert.throws(
      () => validateUiRendererAdapter({ contractVersion: 1, level: "shell", mount: noop, updatePreferences: noop, dispose: noop }),
      (e) => e.code === UI_ERROR_CODES.CAPABILITY_MISSING && e.missing === "renderView",
    );
  });

  await test("boot appearance validator & skeleton stay < 2048 bytes and reject unsafe inputs", () => {
    const light = renderUnifiedBootSkeleton({
      version: 1, pluginId: "official-default", mode: "light",
      surface: "#FAF7F3", foreground: "#181613", accent: "#8F3D33",
      label: "加载中", indicator: "bar", extraIgnored: "should-not-appear",
    });
    assert.equal(light.valid, true);
    assert.ok(light.bytes < 2048, `Expected <2048 bytes, got ${light.bytes}`);
    assert.ok(!/<script|url\s*\(|@font-face|@import|should-not-appear/i.test(light.html));
    assert.ok(light.html.includes("html.reduce-motion"));

    const dark = renderUnifiedBootSkeleton({
      version: 1, pluginId: "official-dark", mode: "dark",
      surface: "#1E1C1B", foreground: "#F3F0ED", accent: "#F0B3A7",
      label: "Loading...", indicator: "dots",
    });
    assert.equal(dark.valid, true);
    assert.ok(dark.bytes < 2048);

    const bad = renderUnifiedBootSkeleton({
      version: 1, pluginId: "BAD ID", mode: "light",
      surface: "url(https://evil.test/x)", foreground: "#181613", accent: "#8F3D33",
      label: "<img src=x onerror=1>", indicator: "bar",
    });
    assert.equal(bad.valid, false);
    assert.ok(bad.reasons.length >= 3);
    assert.equal(bad.appearance.pluginId, "official-default");
    assert.ok(!bad.html.includes("<img"));
    assert.ok(!bad.html.includes("evil.test"));
    assert.ok(bad.bytes < 2048);
  });

  await test("createBootMetrics enforces monotonic 4-mark separation (skeleton !== ready)", () => {
    let now = 10;
    const metrics = createBootMetrics(() => now);
    metrics.mark("boot:skeleton-painted");
    assert.equal(metrics.isReady(), false);
    now = 45;
    metrics.mark("boot:renderer-mounted");
    assert.equal(metrics.isReady(), false);
    now = 120;
    metrics.mark("boot:interactive");
    assert.equal(metrics.isReady(), true);
    now = 180;
    metrics.mark("boot:first-result");
    assert.equal(metrics.elapsed("boot:skeleton-painted", "boot:interactive"), 110);
    assert.equal(metrics.elapsed("boot:interactive", "boot:first-result"), 60);
    // Re-marking does not overwrite original monotonic timestamp.
    now = 999;
    metrics.mark("boot:interactive");
    assert.equal(metrics.getMarks()["boot:interactive"], 120);
  });

  await test("createMemoryPlatformAdapter enforces draft secret policy, fail-closed consent, route & cancel", async () => {
    const platform = createMemoryPlatformAdapter({
      initialRoute: "#/home",
      runTask: (_req, isCancelled) => new Promise((resolve) => {
        setTimeout(() => { if (!isCancelled()) resolve("done"); }, 20);
      }),
    });
    await platform.storage.write("preferences", "theme", "light");
    assert.equal(await platform.storage.read("preferences", "theme"), "light");
    await assert.rejects(
      () => platform.storage.write("drafts", "rsa_private_key", "abc"),
      (e) => e.code === UI_ERROR_CODES.HOST_ERROR,
    );
    await assert.rejects(
      () => platform.storage.write("drafts", "op1", { secret: "xyz" }),
      (e) => e.code === UI_ERROR_CODES.HOST_ERROR,
    );
    assert.equal(await platform.consent.network({ url: "https://example.invalid", outboundSummary: "none", risk: "test" }), false);
    assert.equal(await platform.consent.mainThread("run sync"), false);
    assert.equal(await platform.files.open({}), null);
    assert.equal(await platform.files.save({}), false);

    const seen = [];
    const unsub = platform.route.subscribe((r) => seen.push(r));
    platform.route.navigate("#/op/base64");
    unsub();
    platform.route.navigate("#/recipe");
    assert.deepEqual(seen, ["#/op/base64"]);

    const t1 = platform.tasks.start({});
    t1.cancel();
    await assert.rejects(() => t1.result, (e) => e.code === UI_ERROR_CODES.CANCELLED);
    const t2 = platform.tasks.start({});
    assert.equal(await t2.result, "done");
  });

  await test("registry.setParamLabelTranslator replaces window.__ebctfT cleanly", () => {
    const prev = getParamLabelTranslator();
    try {
      const id = "_mt874LabelFixture";
      if (!getOp(id)) {
        register({
          id, cat: "text", name: "Fixture", desc: "Fixture",
          params: [{ key: "mode", label: "默认中文", labelKey: "fixture.param.mode", type: "text", default: "" }],
          run: (s) => s,
        });
      }
      const op = getOp(id);
      setParamLabelTranslator((k) => (k === "fixture.param.mode" ? "Translated Label" : k));
      assert.equal(op.params[0].label, "Translated Label");
      setParamLabelTranslator(null);
      assert.equal(op.params[0].label, "默认中文");
    } finally {
      setParamLabelTranslator(prev);
    }
  });

  await test("limitGuard isolates nested context, supports explicit confirmLimit, and fails closed", async () => {
    setLimitConfirmHandler(null);
    await assert.rejects(
      () => withLimitContext({}, () => checkLimit({ scope: "t", actual: 20, soft: 10, hard: 100, label: "mem" })),
      (e) => e.code === LIMIT_CONFIRM_CODE,
    );
    assert.equal(getLimitContext(), null);

    let calls = 0;
    await withLimitContext({}, async () => {
      checkLimit({ scope: "t", actual: 20, soft: 10, hard: 100, label: "mem" });
      assert.equal(getLimitContext()?._allowLimitOverride, true);
      // Second nested check inside the same confirmed context does not prompt again.
      checkLimit({ scope: "t", actual: 30, soft: 10, hard: 100, label: "mem" });
    }, { confirmLimit: () => { calls++; return true; } });
    assert.equal(calls, 1);
    assert.equal(getLimitContext(), null);

    await assert.rejects(
      () => withLimitContext({}, () => checkLimit({ scope: "t", actual: 20, soft: 10, hard: 100, label: "mem" }), { confirmLimit: () => false }),
      (e) => e.code === LIMIT_CANCEL_CODE && e.cancelled === true,
    );
    await assert.rejects(
      () => withLimitContext({}, () => checkLimit({ scope: "t", actual: 20, soft: 10, hard: 100, label: "mem" }), { confirmLimit: () => { throw new Error("boom"); } }),
      (e) => e.code === LIMIT_CANCEL_CODE && e.cancelled === true,
    );
    // Explicit null suppresses default handler (prevents double-prompt in Worker fallback).
    setLimitConfirmHandler(() => { throw new Error("default handler must not fire"); });
    try {
      await assert.rejects(
        () => withLimitContext({}, () => checkLimit({ scope: "t", actual: 20, soft: 10, hard: 100, label: "mem" }), { confirmLimit: null }),
        (e) => e.code === LIMIT_CONFIRM_CODE,
      );
    } finally {
      setLimitConfirmHandler(null);
    }
  });

  await test("opRunClient uses invocation-local host callbacks in both Worker and main-thread fallback", async () => {
    const softOpId = "_mt874SoftLimitOp";
    if (!getOp(softOpId)) {
      register({
        id: softOpId, cat: "text", name: "SoftLimitFixture", desc: "Fixture",
        params: [],
        run: (input, params) => {
          checkLimit({ scope: "fixture", actual: 50, soft: 10, hard: 100, params, label: "fixture" });
          return `OK:${input}`;
        },
      });
    }

    // Main-thread fallback (Worker unavailable)
    Object.defineProperty(globalThis, "Worker", { configurable: true, writable: true, value: undefined });
    const opRunFallback = await import("../../src/core/opRunClient.js?mt874=fallback");
    setLimitConfirmHandler(() => { throw new Error("default confirm handler must be suppressed"); });
    try {
      await assert.rejects(
        () => opRunFallback.runOpOffThread(softOpId, "hi", {}),
        (e) => e.code === LIMIT_CONFIRM_CODE,
      );
      let seenMsg = "";
      const accepted = await opRunFallback.runOpOffThread(softOpId, "hi", {}, {}, {
        translate: (k, label, actual) => (k === "ui.limit.softConfirm" ? `CONFIRM:${label}:${actual}` : k),
        confirmLimit: async (msg) => { seenMsg = msg; return true; },
      });
      assert.equal(accepted, "OK:hi");
      assert.equal(seenMsg, "CONFIRM:fixture:50");
      await assert.rejects(
        () => opRunFallback.runOpOffThread(softOpId, "hi", {}, {}, { confirmLimit: async () => false }),
        (e) => e.code === LIMIT_CANCEL_CODE && e.cancelled === true,
      );
      await assert.rejects(
        () => opRunFallback.runOpOffThread(softOpId, "hi", {}, {}, { confirmLimit: async () => { throw new Error("ui err"); } }),
        (e) => e.code === LIMIT_CANCEL_CODE && e.cancelled === true,
      );
    } finally {
      setLimitConfirmHandler(null);
    }

    // FakeWorker path: soft-limit confirm retry + zero callbacks in postMessage + timeout confirm
    class FakeWorker extends EventTarget {
      static instances = [];
      messages = [];
      terminated = false;
      constructor() { super(); FakeWorker.instances.push(this); }
      postMessage(msg) {
        const cloned = structuredClone(msg);
        this.messages.push(cloned);
        if (msg.input === "soft") {
          queueMicrotask(() => {
            if (!msg.params._allowLimitOverride) {
              this.dispatchEvent(new MessageEvent("message", {
                data: { type: "error", runId: msg.runId, code: LIMIT_CONFIRM_CODE, message: "need confirm", meta: { scope: "f", label: "mem", actual: 50, soft: 10, hard: 100, unit: "MB" } },
              }));
            } else {
              this.dispatchEvent(new MessageEvent("message", {
                data: { type: "final", runId: msg.runId, out: "WORKER_OK" },
              }));
            }
          });
        } else if (msg.input === "sibling") {
          setTimeout(() => {
            if (!this.terminated) {
              this.dispatchEvent(new MessageEvent("message", {
                data: { type: "final", runId: msg.runId, out: "SIBLING_OK" },
              }));
            }
          }, 80);
        }
      }
      terminate() { this.terminated = true; }
    }
    Object.defineProperty(globalThis, "Worker", { configurable: true, writable: true, value: FakeWorker });
    const opRunWorker = await import("../../src/core/opRunClient.js?mt874=worker");
    const prompts = [];
    const out = await opRunWorker.runOpOffThread(softOpId, "soft", { a: 1 }, {}, {
      translate: (k, label, actual) => (k === "ui.limit.softConfirm" ? `W_CONFIRM:${label}:${actual}` : k),
      confirmLimit: async (msg) => { prompts.push(msg); return true; },
    });
    assert.equal(out, "WORKER_OK");
    assert.deepEqual(prompts, ["W_CONFIRM:mem:50"]);
    const w0 = FakeWorker.instances[0];
    assert.equal(w0.messages.length, 2);
    assert.deepEqual(Object.keys(w0.messages[0]).sort(), ["dir", "input", "opId", "params", "runId", "type"]);
    assert.equal(w0.messages[1].params._allowLimitOverride, true);

    // Timeout with sibling job: declined confirmTimeout keeps sibling alive
    const pSlow = opRunWorker.runOpOffThread(softOpId, "never", {}, { timeoutMs: 25 }, {
      confirmTimeout: async () => false,
    }).catch((e) => e.code);
    const pSib = opRunWorker.runOpOffThread(softOpId, "sibling", {}, { timeoutMs: 500 });
    assert.equal(await pSlow, "EBCTF_TIMEOUT");
    assert.equal(await pSib, "SIBLING_OK");

    // Timeout with sibling job: accepted confirmTimeout force-cancels sibling
    const pSlow2 = opRunWorker.runOpOffThread(softOpId, "never", {}, { timeoutMs: 25 }, {
      confirmTimeout: async () => true,
    }).catch((e) => e.code);
    const pSib2 = opRunWorker.runOpOffThread(softOpId, "sibling", {}, { timeoutMs: 500 }).catch((e) => e.code);
    assert.equal(await pSlow2, "EBCTF_TIMEOUT");
    assert.equal(await pSib2, "EBCTF_CANCELLED");
  });
} finally {
  if (savedWorker) Object.defineProperty(globalThis, "Worker", savedWorker); else delete globalThis.Worker;
  for (const [key, desc] of savedDescriptors) {
    if (desc) Object.defineProperty(globalThis, key, desc); else delete globalThis[key];
  }
}

const failed = results.filter((r) => r.verdict === "FAIL").length;
console.log(JSON.stringify({
  verdict: failed ? "FAIL" : "PASS",
  passed: results.length - failed,
  failed,
  results,
}, null, 2));
if (failed) process.exitCode = 1;
