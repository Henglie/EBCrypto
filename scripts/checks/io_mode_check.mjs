import assert from "node:assert/strict";
import { OPS, inferIoMode, getOp } from "../../src/core/registry.js";
import { activeFieldsForDirection } from "../../src/core/inputContract.js";
import { operationFieldInvocation } from "../../src/core/objectInputContract.js";
import "../../src/core/registerAll.js";
import loadOfficialAddon from "../../addons/dcode-extras-2026-10/index.js";

let checks = 0;
const check = (op, expected, label) => { assert.equal(inferIoMode(op), expected, label); checks++; };
check({ run: function (input) { const n = input.length; return [n].map(x => x); } }, "text", "A nested arrow cannot hide an earlier input reference");
check({ run: p => p.length }, "text", "Single arrow and p-named input");
check({ run: async input => input }, "text", "Async single arrow");
check({ run(input) { return input; } }, "text", "Method shorthand");
check({ run: function* (input) { yield input; } }, "text", "Generator");
check({ run: ({ text }) => text }, "text", "Destructuring is conservatively visible");
check({ run: (_input, params) => params.n }, "none", "Unused first argument");
check({ run: () => 42 }, "none", "No-argument generator");
check({ acceptsBytes: true, run: (_input, params) => params.rawBytes }, "text", "Byte consumers retain the file drop area");
check({ io: "none", acceptsBytes: true, run: () => 1 }, "none", "Explicit metadata takes precedence");
check({ run: Math.abs.bind(null) }, "text", "Opaque bound functions stay visible");
const replaced = { run: () => 1 };
check(replaced, "none", "Initial cached generator");
replaced.run = input => input;
check(replaced, "text", "Replacing an implementation invalidates inference cache");
for (const id of ["freqDist", "trafficReadable", "entropy"]) {
  assert(getOp(id), `${id} registered`);
  check(getOp(id), "text", `${id} keeps its actual input`);
}
const missing = OPS.filter(op => op.acceptsBytes && op.io !== "none" && inferIoMode(op) !== "text");
check(getOp("rsaModinv"), "none", "Parameter-only operation does not require dummy input");
assert.equal(getOp("rsaModinv").run("", { a: "3", m: "11" }), "4"); checks++;
assert.equal(getOp("rsaModinv").run("", { a: "4", m: "11" }), "3"); checks++;
assert.deepEqual(missing.map(op => op.id), [], "Every byte consumer has an input target"); checks++;

// Load official extension operations so slot limits and invocation contracts cover both main and official ops.
const official = [];
const addonErrors = [];
await loadOfficialAddon({
  registerOp: op => official.push(op),
  addCategory() {},
  addMessages() {},
  log: message => { if (/failed:/i.test(message)) addonErrors.push(message); },
});
assert.deepEqual(addonErrors, [], `Official extension failed to load: ${addonErrors.join("; ")}`); checks++;
const allOps = [
  ...OPS.map(op => ({ origin: "main", op })),
  ...official.map(op => ({ origin: "official", op })),
];

// Henglie ruling (2026-12-08): <=3 active peer slots per direction; >3 peer operands use io:"none" params bar.
const overThree = [];
const dupMirror = [];
const slotInvocationFailures = [];
let slotOpsChecked = 0;
let slotInvocationsChecked = 0;

for (const { origin, op } of allOps) {
  if (op.fieldsMode !== "slots") continue;
  slotOpsChecked++;
  const dirs = [op.encode && "encode", op.decode && "decode", op.run && "run"].filter(Boolean);
  const modeParam = (op.params || []).find(p => p.key === "mode");
  for (const d of dirs) {
    const dirFields = activeFieldsForDirection(op, d);
    const hasModeGating = dirFields.some(f => f.mode);
    const modesToTest = [];
    if (hasModeGating) {
      const modeSet = new Set();
      if (modeParam?.default !== undefined) modeSet.add(modeParam.default);
      for (const f of dirFields) {
        if (!f.mode) continue;
        for (const m of String(f.mode).split(",").map(s => s.trim()).filter(Boolean)) modeSet.add(m);
      }
      if (!modeSet.size) modeSet.add(undefined);
      modesToTest.push(...modeSet);
    } else {
      modesToTest.push(modeParam?.default);
    }

    for (const modeVal of modesToTest) {
      const active = dirFields.filter(f => !f.mode || String(f.mode).split(",").includes(modeVal));
      if (active.length > 3) {
        overThree.push(`${origin}:${op.id}:${d}${modeVal !== undefined ? `(${modeVal})` : ""}[${active.length}]`);
      }
      const mirrorSeen = new Map();
      for (const f of active) {
        if (!f.mirrorParam) continue;
        if (mirrorSeen.has(f.mirrorParam)) {
          dupMirror.push(`${origin}:${op.id}:${d}:${f.mirrorParam}(${mirrorSeen.get(f.mirrorParam)},${f.key})`);
        } else {
          mirrorSeen.set(f.mirrorParam, f.key);
        }
      }
      const sampleFields = {};
      for (const f of active) {
        const accepts = Array.isArray(f.accepts) ? f.accepts : ["text"];
        if (accepts.includes("text")) sampleFields[f.key] = `sample_${f.key}`;
        else if (accepts.includes("bytes")) sampleFields[f.key] = new Uint8Array([1, 2, 3, 4]);
      }
      const testParams = modeVal !== undefined ? { mode: modeVal } : {};
      try {
        const inv = operationFieldInvocation(op, sampleFields, testParams, d);
        assert.equal(inv.opId, op.id);
        assert.equal(inv.direction, d);
        if (active.length) {
          assert(inv.params && inv.params.fields && Object.keys(inv.params.fields).length === active.length,
            `Expected ${active.length} bridged slot(s)`);
        }
        slotInvocationsChecked++;
      } catch (err) {
        slotInvocationFailures.push(`${origin}:${op.id}:${d}${modeVal !== undefined ? `(${modeVal})` : ""}: ${err.code || err.name}: ${err.message}`);
      }
    }
  }
}

assert.deepEqual(overThree, [], "No slots operation may expose >3 peer slots in a single direction/mode"); checks++;
assert.deepEqual(dupMirror, [], "No two active slots may share the same mirrorParam"); checks++;
assert.deepEqual(slotInvocationFailures, [], `Every slots operation must pass operationFieldInvocation:\n${slotInvocationFailures.join("\n")}`); checks++;

for (const id of ["ecdsaReuseK", "dsaReuseK", "schnorrReuseK", "sm2NonceRecover", "eccWeaknessAudit"]) {
  const op = getOp(id);
  assert(op && op.fieldsMode !== "slots" && inferIoMode(op) === "none", `${id} uses io:none params-only layout`); checks++;
}

// Explicit regression check for lex-ladder (dual slots must not conflict with legacy pair param).
const lexLadder = official.find(o => o.id === "dcode-extras-2026-10/lex-ladder");
assert(lexLadder && lexLadder.fieldsMode === "slots", "lex-ladder registered with slots mode"); checks++;
const lexInv = operationFieldInvocation(lexLadder, { start: "cat", target: "dog" }, { lang: "en" }, "run");
const lexOut = lexLadder.run(lexInv.input, lexInv.params);
assert(typeof lexOut === "string" && lexOut.includes("cat") && lexOut.includes("dog"), "lex-ladder slots invocation runs cleanly"); checks++;

console.log(JSON.stringify({
  verdict: "PASS",
  checks,
  operations: OPS.length,
  officialOperations: official.length,
  slotOpsChecked,
  slotInvocationsChecked,
  byteConsumers: OPS.filter(op => op.acceptsBytes).length,
}));
