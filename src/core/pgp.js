/*
 * pgp.js — PGP/GPG 全家（openpgp.js v5.11.3 封装，cat:'crypto'）。
 *
 * vendor：src/vendor/openpgp.min.js（OpenPGP.js v5.11.3，LGPL，UMD 尾部经 export default ESM 化；
 * 来源 https://cdn.jsdelivr.net/npm/openpgp@5.11.3/dist/openpgp.min.js）。动态 import() 懒加载，
 * 首次使用 PGP 功能才载入 ~550KB，不拖慢首屏。
 *
 * 8 op 对标 CyberChef PGP 分类（RFC 4880/6637/4880bis ECC）：
 *   pgpGenKeyPair / pgpEncrypt / pgpDecrypt / pgpSign / pgpVerify /
 *   pgpEncryptAndSign / pgpDecryptAndVerify / pgpParseKey
 *
 * 产物协议：{ text, files:[{name,mime,bytes}] }（协议）；私钥产物标 ⚠ 敏感。
 * 北极星：算法实现交给经广泛使用的 openpgp.js（权威源），本文件只做参数封装与产物化。
 */
import { register, registerAlias } from "./registry.js";
import { inputBytes, inputError } from "./inputContract.js";
import { decodeUtf8Lossless } from "./bytesIo.js";
import { namedOperand } from "./namedTextFields.js";

let _lib = null;
async function lib() {
  if (!_lib) _lib = (await import("../vendor/openpgp.min.js")).default;
  return _lib;
}

const ENC_FILE = { name: "message.asc", mime: "application/pgp-encrypted" };
const SIG_FILE = { name: "signature.sig", mime: "application/pgp-signature" };
const enc = new TextEncoder();
const dec = new TextDecoder();

/** files 通道辅助：文本 → bytes 产物。 */
function fileOf(name, mime, text) {
  return { name, mime, bytes: enc.encode(text) };
}

/** 统一返回：text 报告（尾注产物行）+ files。 */
function emit(text, files, sensitive = false) {
  const tail = sensitive
    ? `\n\n产物：${files.length} 个文件可下载（含私钥 ⚠ 敏感请妥善保管，勿上传/外传）`
    : `\n\n产物：${files.length} 个文件可下载`;
  return { text: text + tail, files };
}

const PGP_ALG_SPEC = {
  ecc: { type: "ecc", curve: "curve25519", label: "Curve25519（ECDH+EdDSA）" },
  rsa3072: { type: "rsa", rsaBits: 3072, label: "RSA-3072" },
  rsa1024: { type: "rsa", rsaBits: 1024, label: "RSA-1024" },
  rsa2048: { type: "rsa", rsaBits: 2048, label: "RSA-2048" },
  rsa4096: { type: "rsa", rsaBits: 4096, label: "RSA-4096" },
  ecc256: { type: "ecc", curve: "p256", label: "ECC P-256" },
  ecc384: { type: "ecc", curve: "p384", label: "ECC P-384" },
  ecc521: { type: "ecc", curve: "p521", label: "ECC P-521" },
};
function resolvePgpAlg(alg) {
  const key = (alg === undefined || alg === null || alg === "") ? "ecc" : String(alg);
  if (!Object.prototype.hasOwnProperty.call(PGP_ALG_SPEC, key)) {
    throw new Error(`不支持的 PGP 密钥算法：${alg}（仅支持 ${Object.keys(PGP_ALG_SPEC).join(" / ")}）`);
  }
  return PGP_ALG_SPEC[key];
}

async function genKeys({ name, email, passphrase, alg }) {
  const o = await lib();
  const spec = resolvePgpAlg(alg);
  const r = await o.generateKey({
    type: spec.type,
    curve: spec.curve,
    rsaBits: spec.rsaBits,
    // 实测：v5.11 只认对象形式且 email 需带 TLD（纯字符串形式报 Invalid user ID format）
    userIDs: [{ name: name || "EBCTFCodeBox", email: email || "user@local.dev" }],
    passphrase: passphrase || undefined,
    format: "armored",
  });
  return r;
}

async function readPriv(armored, passphrase) {
  const o = await lib();
  const k = await o.readKey({ armoredKey: armored });
  // 实测：无口令私钥调 decryptKey 抛 "Key packet is already decrypted"，跳过
  if (passphrase) return await o.decryptKey({ privateKey: k, passphrase });
  return k;
}

register({
  id: "pgpGenKeyPair",
  metadataVersion: 1,
  actionKind: "generate",
  actionVerbs: {"run":"generateKeyPair"},
  tags: ["domain:cryptography","purpose:key-generation"], cat: "asym",
  family: "pgp", familyLabel: "keygen", name: "PGP 密钥对生成",
  desc: "PGP 密钥对生成（RFC 4880，openpgp.js v5.11.3）：Curve25519（默认）/ RSA-1024/2048/3072/4096 / ECC P-256/P-384/P-521，可选口令保护私钥。输出 ASCII Armor 公/私钥块，公/私钥分开下载（私钥 ⚠ 敏感）",
  params: [
    { key: "name", label: "用户名", type: "text", default: "EBCTFCodeBox" },
    { key: "email", label: "邮箱", type: "text", default: "user@local.dev" },
    { key: "passphrase", label: "私钥口令（可空）", type: "password", default: "", sensitive: true },
    { key: "alg", label: "算法", type: "select", default: "ecc", options: [
      { value: "ecc", label: "Curve25519（ECDH/EdDSA，推荐）" },
      { value: "rsa1024", label: "RSA-1024" },
      { value: "rsa2048", label: "RSA-2048" },
      { value: "rsa3072", label: "RSA-3072（兼容老客户端）" },
      { value: "rsa4096", label: "RSA-4096" },
      { value: "ecc256", label: "ECC P-256" },
      { value: "ecc384", label: "ECC P-384" },
      { value: "ecc521", label: "ECC P-521" },
    ] },
  ],
  outputPorts: {
    version: 1,
    ports: [
      { key: "summary", source: "json", format: "json", label: "密钥摘要 JSON" },
      { key: "publicKey", source: "json", path: ["publicKey"], format: "text", label: "公钥 (ASCII Armor)" },
      { key: "privateKey", source: "json", path: ["privateKey"], format: "text", label: "私钥 (ASCII Armor)" },
      { key: "fingerprint", source: "json", path: ["fingerprint"], format: "text", label: "指纹" },
      { key: "status", source: "status", format: "text", label: "执行状态" },
    ],
  },
  run: async (_t, p) => {
    const spec = resolvePgpAlg(p?.alg);
    const { publicKey, privateKey } = await genKeys(p || {});
    const key = await (await lib()).readKey({ armoredKey: publicKey });
    const keyId = key.getKeyID().toHex();
    const fingerprint = key.getFingerprint().toUpperCase().replace(/(.{4})/g, "$1 ").trim();
    const text = [
      "=== PGP 密钥对生成（RFC 4880）===",
      `算法: ${spec.label}`,
      `KeyID: ${keyId}`,
      `创建: ${key.getCreationTime().toISOString()}`,
      `用户: ${(key.getUserIDs()[0] || "")}`,
      `指纹: ${fingerprint}`,
      "",
      "— 公钥（可分发）—",
      publicKey,
      "",
      "— 私钥（⚠ 敏感" + (p?.passphrase ? "，口令保护" : "，无口令保护") + "）—",
      privateKey,
    ].join("\n");
    const res = emit(text, [fileOf("pgp_public.asc", "application/pgp-keys", publicKey), fileOf("pgp_private.asc", "application/pgp-keys", privateKey)], true);
    return {
      status: "ok",
      ...res,
      json: { algorithm: spec.label, keyId, fingerprint, publicKey, privateKey },
    };
  },
});

const pgpEncRun = async (text, p = {}) => {
  const o = await lib();
  const opts = {
    message: await o.createMessage({ text: String(text ?? "") }),
    encryptionKeys: await o.readKey({ armoredKey: p.pubKey }),
    format: "armored",
  };
  if (p.signPriv && p.signPriv.trim()) {
    opts.signingKeys = await readPriv(p.signPriv, p.signPass || undefined);
  }
  const armored = await o.encrypt(opts);
  const text2 = [
    "=== PGP 加密" + (p.signPriv && p.signPriv.trim() ? "（附带签名）" : "") + " ===",
    `明文 ${enc.encode(String(text ?? "")).length} 字节 → 密文 ${armored.length} 字符`,
    "",
    armored,
  ].join("\n");
  return emit(text2, [fileOf(ENC_FILE.name, ENC_FILE.mime, armored)]);
};

const pgpDecRun = async (text, p = {}) => {
  const o = await lib();
  const msg = await o.readMessage({ armoredMessage: String(text ?? "") });
  const { data, signatures } = await o.decrypt({
    message: msg,
    decryptionKeys: await readPriv(p.privKey, p.passphrase || undefined),
    format: "utf8",
  });
  const lines = [
    "=== PGP 解密成功 ===",
    `明文 ${enc.encode(data).length} 字节：`,
    "",
    data,
  ];
  if (signatures && signatures.length) {
    for (const sig of signatures) {
      let s = "签名：未验证（无签名者公钥）";
      try { s = (await sig.verified) ? "签名：已验证 ✓（附带的签名有效）" : "签名：无效 ✗"; } catch { /* 保持未验证 */ }
      lines.push(s);
    }
  }
  return emit(lines.join("\n"), []);
};

register({
  id: "pgp",
  metadataVersion: 1,
  actionKind: "cipher",
  actionVerbs: {"encode":"encrypt","decode":"decrypt"},
  tags: ["domain:cryptography","purpose:confidentiality"], cat: "asym",
  family: "pgp", familyLabel: "cipher", name: "PGP 加解密",
  desc: "PGP 双向（openpgp.js v5.11.3，RFC 4880）：encode 明文 + 对方公钥块 → ASCII Armor 密文（可选附带签名）；decode 密文 + 本方私钥块（+口令）→ 明文（带签名则给出验签结论）。密钥生成/签名/验签/解析仍用各自独立 op",
  params: [
    { key: "pubKey", dir: "encode", label: "对方公钥块（ASCII Armor，仅加密）", type: "textarea", default: "", acceptFile: "text", placeholder: "-----BEGIN PGP PUBLIC KEY BLOCK-----" },
    { key: "signPriv", dir: "encode", label: "附带签名的私钥块（可选，仅加密）", type: "textarea", default: "", sensitive: true, acceptFile: "text" },
    { key: "signPass", dir: "encode", label: "签名私钥口令（可选，仅加密）", type: "password", default: "", sensitive: true },
    { key: "privKey", dir: "decode", label: "私钥块（ASCII Armor，仅解密）", type: "textarea", default: "", sensitive: true, acceptFile: "text" },
    { key: "passphrase", dir: "decode", label: "私钥口令（可空，仅解密）", type: "password", default: "", sensitive: true },
  ],
  encode: pgpEncRun,
  decode: pgpDecRun,
});

registerAlias({
  id: "pgpEncrypt", aliasOf: "pgp", dir: "encode",
  name: "PGP 加密",
  desc: "PGP 加密（RFC 4880 CFB/EAX，openpgp.js）：明文 + 公钥块 → ASCII Armor 密文；可选附带私钥签名（先签后加）",
  params: [
    { key: "pubKey", label: "对方公钥块（ASCII Armor）", type: "textarea", default: "", acceptFile: "text", placeholder: "-----BEGIN PGP PUBLIC KEY BLOCK-----" },
    { key: "signPriv", label: "附带签名的私钥块（可选）", type: "textarea", default: "", sensitive: true, acceptFile: "text" },
    { key: "signPass", label: "签名私钥口令（可选）", type: "password", default: "", sensitive: true },
  ],
  encode: pgpEncRun, run: pgpEncRun,
});

registerAlias({
  id: "pgpDecrypt", aliasOf: "pgp", dir: "decode",
  name: "PGP 解密",
  desc: "PGP 解密（openpgp.js）：ASCII Armor 密文 + 私钥块（+口令）→ 明文；密文若带签名顺带给出验签结果",
  params: [
    { key: "privKey", label: "私钥块（ASCII Armor）", type: "textarea", default: "", sensitive: true, acceptFile: "text" },
    { key: "passphrase", label: "私钥口令（可空）", type: "password", default: "", sensitive: true },
  ],
  decode: pgpDecRun, run: pgpDecRun,
});

register({
  id: "pgpSign", metadataVersion: 1, actionKind: "signature", actionVerbs: {"run":"sign"}, tags: ["domain:cryptography","purpose:authenticity","data:text"], cat: "asym",
  family: "pgp", familyLabel: "sign", name: "PGP 签名",
  desc: "PGP 签名（RFC 4880，openpgp.js）：明文 + 私钥块 → cleartext signed（可读签名文本）；产物 .sig",
  params: [
    { key: "privKey", label: "私钥块（ASCII Armor）", type: "textarea", default: "", sensitive: true, acceptFile: "text" },
    { key: "passphrase", label: "私钥口令（可空）", type: "password", default: "", sensitive: true },
    { key: "mode", label: "签名形态", type: "select", default: "clear", options: [
      { value: "clear", label: "Cleartext（原文可读）" },
      { value: "detached", label: "Detached（分离签名）" },
    ] },
  ],
  run: async (text, p) => {
    const o = await lib();
    const key = await readPriv(p.privKey, p.passphrase || undefined);
    const msg = await o.createMessage({ text: String(text ?? "") });
    if (p.mode === "detached") {
      const sig = await o.sign({ message: msg, signingKeys: key, format: "armored", detached: true });
      const text2 = ["=== PGP 分离签名 ===", "", sig].join("\n");
      return emit(text2, [fileOf(SIG_FILE.name, SIG_FILE.mime, sig)]);
    }
    // v5 实测：cleartext 块必须用 createCleartextMessage（普通 message 出的是 PGP MESSAGE 包）
    const clearMsg = await o.createCleartextMessage({ text: String(text ?? "") });
    const clearSigned = await o.sign({ message: clearMsg, signingKeys: key, format: "armored" });
    const text2 = ["=== PGP Cleartext 签名（原文可读）===", "", clearSigned].join("\n");
    return emit(text2, [fileOf("message_clearsigned.asc", "application/pgp-signature", clearSigned)]);
  },
});

function pgpSlotText(slot, key) {
  if (slot == null) return "";
  if (typeof slot === "string") return slot;
  if (slot.kind === "text") return String(slot.value ?? "");
  if (slot.kind === "bytes") {
    const decoded = decodeUtf8Lossless(inputBytes(slot.value));
    if (!decoded.ok) throw inputError("INPUT_FIELD_ENCODING", `Field ${key} is not valid UTF-8`);
    return decoded.text;
  }
  throw inputError("INPUT_FIELD_ADAPTER", `Field ${key} must contain text or UTF-8 bytes`);
}

register({
  id: "pgpVerify",
  metadataVersion: 1,
  actionKind: "signature",
  actionVerbs: {"run":"verify"},
  tags: ["domain:cryptography","purpose:authenticity","data:text"], cat: "asym",
  family: "pgp", familyLabel: "verify", name: "PGP 验签",
  desc: "PGP 验签（openpgp.js）：签名文本/分离签名 + 被签名原文（分离签名时填）+ 公钥块 → 合法/不合法 + 签名人",
  fieldsMode: "slots",
  fields: [
    namedOperand("signature", "签名文本 / 分离签名块（Clearsigned / Detached Sig）", {
      mirrorParam: "signedOrSig", required: true, allowEmpty: false, rows: 6,
      placeholder: "-----BEGIN PGP SIGNED MESSAGE----- 或 -----BEGIN PGP SIGNATURE-----",
    }),
    namedOperand("message", "被签名原文（分离签名时必填；Clearsigned 可留空）", {
      required: false, allowEmpty: true, rows: 4,
      placeholder: "分离签名（PGP SIGNATURE）时填原文；Clearsigned 签名块可留空",
    }),
  ],
  inputToFields: (text, params = {}) => {
    const hasSig = params && params.signedOrSig != null && String(params.signedOrSig) !== "";
    return {
      signature: hasSig ? String(params.signedOrSig) : String(text ?? ""),
      message: hasSig ? String(text ?? "") : "",
    };
  },
  params: [
    { key: "signedOrSig", uiHidden: true, label: "签名文本 / 分离签名块", type: "textarea", default: "", acceptFile: "text", placeholder: "-----BEGIN PGP SIGNED MESSAGE----- 或 -----BEGIN PGP SIGNATURE-----" },
    { key: "pubKey", label: "签名者公钥块", type: "textarea", default: "", acceptFile: "text" },
  ],
  run: async (text, p = {}) => {
    const o = await lib();
    let signedInput;
    let messageText;
    if (p && Object.prototype.hasOwnProperty.call(p, "fields") && p.fields != null) {
      const f = p.fields;
      if (typeof f !== "object" || Array.isArray(f)) throw inputError("INPUT_FIELD_ADAPTER", "Named fields must be a plain object");
      for (const k of Object.keys(f)) {
        if (k !== "signature" && k !== "message") throw inputError("INPUT_FIELD_UNKNOWN", `Unknown structured field: ${k}`);
      }
      if (text != null && String(text) !== "") {
        throw inputError("INPUT_CONFLICT", "Named fields cannot be combined with a primary input");
      }
      if (!Object.prototype.hasOwnProperty.call(f, "signature")) {
        throw inputError("INPUT_FIELD_MISSING", "Missing own field signature");
      }
      signedInput = pgpSlotText(f.signature, "signature");
      if (p.signedOrSig != null && String(p.signedOrSig) !== "" && String(p.signedOrSig) !== signedInput) {
        throw inputError("INPUT_CONFLICT", "Field signature conflicts with parameter signedOrSig");
      }
      messageText = Object.prototype.hasOwnProperty.call(f, "message") ? pgpSlotText(f.message, "message") : "";
    } else {
      signedInput = String(p.signedOrSig || text || "");
      messageText = String(text ?? "");
    }
    const pub = await o.readKey({ armoredKey: p.pubKey });
    const isClear = signedInput.includes("BEGIN PGP SIGNED MESSAGE");
    let data, sigs;
    if (signedInput.includes("BEGIN PGP SIGNATURE") && !isClear) {
      const msg = await o.createMessage({ text: messageText });
      const signature = await o.readSignature({ armoredSignature: signedInput });
      const r = await o.verify({ message: msg, signature, verificationKeys: pub, format: "utf8" });
      data = r.data; sigs = r.signatures;
    } else if (isClear) {
      const msg = await o.readCleartextMessage({ cleartextMessage: signedInput });
      const r = await o.verify({ message: msg, verificationKeys: pub, format: "utf8" });
      data = r.data; sigs = r.signatures;
    } else {
      const msg = await o.readMessage({ armoredMessage: signedInput });
      const r = await o.verify({ message: msg, verificationKeys: pub, format: "utf8" });
      data = r.data; sigs = r.signatures;
    }
    const lines = [];
    let allValid = Array.isArray(sigs) && sigs.length > 0;
    for (const sig of sigs || []) {
      const kid = sig && sig.keyID ? sig.keyID.toHex() : "unknown";
      try {
        const valid = (await sig.verified) === true;
        if (valid) {
          lines.push(`✓ 签名有效（KeyID ${kid}）`);
        } else {
          allValid = false;
          lines.push(`✗ 签名无效（KeyID ${kid}）`);
        }
      } catch (err) {
        allValid = false;
        const reason = err && err.message ? err.message : "签名校验失败";
        lines.push(`✗ 签名无效（KeyID ${kid}，原因：${reason}）`);
      }
    }
    if (!sigs || !sigs.length) {
      allValid = false;
      lines.push("✗ 未发现签名包");
    }
    if (allValid) {
      lines.push("", "原文：", data);
    }
    return emit(lines.join("\n"), []);
  },
});

register({
  id: "pgpEncryptAndSign", metadataVersion: 1, actionKind: "cipher", actionVerbs: {"run":"encrypt"}, tags: ["domain:cryptography","purpose:confidentiality","purpose:authenticity","data:text"], cat: "asym",
  family: "pgp", familyLabel: "encSign", name: "PGP 加密并签名",
  desc: "PGP 加密并签名（先签后加密，openpgp.js）：明文 + 对方公钥 + 本方私钥 → 密文（内嵌签名）",
  params: [
    { key: "pubKey", label: "对方公钥块", type: "textarea", default: "", acceptFile: "text" },
    { key: "signPriv", label: "本方私钥块（签名用）", type: "textarea", default: "", sensitive: true, acceptFile: "text" },
    { key: "signPass", label: "本方私钥口令（可空）", type: "password", default: "", sensitive: true },
  ],
  run: async (text, p) => {
    const o = await lib();
    const armored = await o.encrypt({
      message: await o.createMessage({ text: String(text ?? "") }),
      encryptionKeys: await o.readKey({ armoredKey: p.pubKey }),
      signingKeys: await readPriv(p.signPriv, p.signPass || undefined),
      format: "armored",
    });
    const text2 = ["=== PGP 加密并签名 ===", `密文 ${armored.length} 字符`, "", armored].join("\n");
    return emit(text2, [fileOf(ENC_FILE.name, ENC_FILE.mime, armored)]);
  },
});

register({
  id: "pgpDecryptAndVerify", metadataVersion: 1, actionKind: "cipher", actionVerbs: {"run":"decrypt"}, tags: ["domain:cryptography","purpose:confidentiality","purpose:verification","data:text"], cat: "asym",
  family: "pgp", familyLabel: "decVerify", name: "PGP 解密并验签",
  desc: "PGP 解密并验签（openpgp.js）：密文 + 本方私钥 + 签名者公钥 → 明文 + 验签结论",
  params: [
    { key: "privKey", label: "本方私钥块", type: "textarea", default: "", sensitive: true, acceptFile: "text" },
    { key: "passphrase", label: "私钥口令（可空）", type: "password", default: "", sensitive: true },
    { key: "pubKey", label: "签名者公钥块", type: "textarea", default: "", acceptFile: "text" },
  ],
  run: async (text, p = {}) => {
    const o = await lib();
    const pubText = String(p?.pubKey ?? "").trim();
    if (!pubText) {
      throw new Error("PGP 解密并验签必须提供签名者公钥（pubKey）；若仅需无验签解密请使用「PGP 解密」");
    }
    const verificationKey = await o.readKey({ armoredKey: pubText });
    const decryptionKey = await readPriv(p?.privKey, p?.passphrase || undefined);
    const r = await o.decrypt({
      message: await o.readMessage({ armoredMessage: String(text ?? "") }),
      decryptionKeys: decryptionKey,
      verificationKeys: verificationKey,
      format: "utf8",
    });
    const sigs = r.signatures || [];
    if (sigs.length === 0) {
      throw new Error("PGP 认证失败：密文不含有效签名（可能未签名或签名被剥离），拒绝释放未认证明文");
    }
    const verifiedLines = [];
    for (const sig of sigs) {
      const kid = sig && sig.keyID ? sig.keyID.toHex() : "unknown";
      let ok = false;
      let errMsg = "";
      try {
        ok = (await sig.verified) === true;
      } catch (err) {
        errMsg = err && err.message ? err.message : "签名校验失败";
      }
      if (!ok) {
        throw new Error(`PGP 认证失败：签名验证未通过（KeyID ${kid}${errMsg ? "，" + errMsg : ""}），拒绝释放未认证明文`);
      }
      verifiedLines.push(`✓ 签名有效（KeyID ${kid}）`);
    }
    const lines = ["=== PGP 解密并验签 ===", "", r.data, "", ...verifiedLines];
    return emit(lines.join("\n"), []);
  },
});

register({
  id: "pgpParseKey",
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: {"run":"inspect"},
  tags: ["domain:analysis","data:structured"], cat: "asym",
  family: "pgp", familyLabel: "parse", name: "PGP 密钥解析",
  desc: "PGP 密钥解析（RFC 4880 包结构，openpgp.js）：公/私钥块 → KeyID/算法/创建时间/指纹/用户ID/子钥表/能力标志",
  params: [
    { key: "armored", label: "公钥或私钥块（ASCII Armor）", type: "textarea", default: "", acceptFile: "text", placeholder: "-----BEGIN PGP PUBLIC KEY BLOCK-----" },
  ],
  run: async (_t, p) => {
    const o = await lib();
    const key = await o.readKey({ armoredKey: p.armored });
    const isPriv = key.isPrivate();
    const fmtKey = (k, indent) => {
      const algInfo = (() => { try { return k.getAlgorithmInfo().algorithm + " (" + k.getAlgorithmInfo().bits + " bit)"; } catch { return k.getAlgorithmInfo().algorithm; } })();
      // v5 实测无 canEncrypt/canSign 方法，按算法名推能力（RFC 4880 §5.5.2）
      const algo = (() => { try { return k.getAlgorithmInfo().algorithm; } catch { return ""; } })();
      const canE = /ecdh|rsaEncryptSign|^rsa$|elgamal|eax|ocb/i.test(algo);
      const canS = /eddsa|ed25519|rsaEncryptSign|rsaSign|^rsa$|dsa|ecdsa/i.test(algo);
      const cap = [canE ? "加密" : null, canS ? "签名" : null].filter(Boolean).join("/") || "—";
      return [
        `${indent}KeyID: ${k.getKeyID().toHex()}`,
        `${indent}算法: ${algInfo}`,
        `${indent}创建: ${k.getCreationTime().toISOString()}`,
        `${indent}能力: ${cap}`,
        `${indent}指纹: ${k.getFingerprint().toUpperCase()}`,
      ];
    };
    const lines = [
      `=== PGP ${isPriv ? "私钥" : "公钥"}解析（RFC 4880）===`,
      `用户ID: ${key.getUserIDs().join(" ; ")}`,
      ...fmtKey(key, "主钥: "),
      "",
      `子钥 ${key.subkeys.length} 个:`,
    ];
    key.subkeys.forEach((sk, i) => lines.push(...fmtKey(sk, `  [${i + 1}] `)));
    return emit(lines.join("\n"), []);
  },
});
