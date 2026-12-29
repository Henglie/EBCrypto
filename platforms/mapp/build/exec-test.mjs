import { autoDecode, runOp, defaultsFor } from "../src/core/exec.js";

await import("../src/generated/registerSelected.js");

const results = [];
const pass = (name, detail = "") => results.push({ name, ok: true, detail });
const fail = (name, detail) => results.push({ name, ok: false, detail });

async function expectDecode(name, input, needle) {
  const list = await autoDecode(input);
  const hit = list.find((r) => r.output.includes(needle));
  if (hit) pass(name, hit.label + " → " + hit.output.slice(0, 40));
  else fail(name, "输入 " + JSON.stringify(input.slice(0, 40)) + "，候选：" + list.map((r) => r.label + "=" + r.output.slice(0, 24)).join(" | "));
}

async function op(id, dir, input, patch = {}) {
  const r = await runOp(id, dir, input, { ...defaultsFor(id), ...patch });
  return r.text;
}

const b64 = (s) => Buffer.from(s, "utf8").toString("base64");

const checks = [];
checks.push(["base64", "aGVsbG8=", "hello"]);
checks.push(["base64 flag", b64("flag{base64}"), "flag{base64}"]);
checks.push(["hex", "666c61677b6865787d", "flag{hex}"]);
checks.push(["url", "%66%6c%61%67%7b%75%72%6c%7d", "flag{url}"]);
checks.push(["html", "&#102;&#108;&#97;&#103;&#123;html&#125;", "flag{html}"]);
checks.push(["unicode", String.raw`\u0066\u006c\u0061\u0067\u007b\u0075\u006e\u0069\u0063\u006f\u0064\u0065\u007d`, "flag{unicode}"]);
checks.push(["binary", "01100110 01101100 01100001 01100111", "flag"]);
checks.push(["decimal", "102 108 97 103", "flag"]);
checks.push(["octal", "146 154 141 147", "flag"]);
checks.push(["rot13", "synt{ebg13}", "flag{rot13}"]);
checks.push(["nested base64", b64(b64("flag{nested}")), "flag{nested}"]);

for (const [name, input, needle] of checks) await expectDecode(name, input, needle);

const morse = await op("morse", "encode", "FLAG");
await expectDecode("morse", morse, "FLAG");
const base32 = await op("base32", "encode", "flag{b32}");
await expectDecode("base32", base32, "flag{b32}");
const atbash = await op("atbash", "encode", "flag{atbash}");
await expectDecode("atbash", atbash, "flag{atbash}");

const md5 = await op("md5", "run", "abc");
if (md5 === "900150983cd24fb0d6963f7d28e17f72") pass("md5 run", md5);
else fail("md5 run", md5);

const sha256 = await op("sha256", "run", "abc");
if (sha256 === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad") pass("sha256 run", sha256);
else fail("sha256 run", sha256);

const ntlm = await op("ntlm", "run", "abc");
if (ntlm === "E0FBA38268D0EC66EF1CB452D5885E53") pass("ntlm run", ntlm);
else fail("ntlm run", ntlm);

const rt = await op("base64", "decode", await op("base64", "encode", "往返测试 UTF-8"));
if (rt === "往返测试 UTF-8") pass("base64 roundtrip");
else fail("base64 roundtrip", rt);

const urlRt = await op("url", "decode", await op("url", "encode", "a b+c/中文"));
if (urlRt === "a b+c/中文") pass("url roundtrip", urlRt);
else fail("url roundtrip", urlRt);

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log((r.ok ? "PASS " : "FAIL ") + r.name + (r.detail ? " :: " + r.detail : ""));
console.log("\n" + (results.length - failed.length) + " PASS / " + failed.length + " FAIL");
if (failed.length) process.exit(1);
