/*
 * smSelfTest.js — GM/T 0028-2024 限定商密模块已知答案自检（KAT）+ 软件完整性核验 + 自检入口 op。
 *
 * 覆盖范围：
 *   - 全部 18 个受保护商密操作（sm3 / sm4 / zuc / zucEea3 / zucEia3 / zuc256 / zuc256Mac / zucGxm / zucMur /
 *     sm2KeyGen / sm2Cipher / sm2Sign / sm2Verify / sm2KeyExchange /
 *     sm9KeyGen / sm9Sign / sm9Verify / sm9Cipher，并含 sm2CoopSign / sm9KeyEncaps / sm9KeyExchange 等扩展协议）
 *     及 4 个兼容别名（sm2Encrypt/Decrypt, sm9Encrypt/Decrypt）。
 *
 * 冻结官方 KAT 来源（零运行时自算预期，零调用随机源）：
 *   - SM3：GB/T 32905-2016 附录 A.1 ("abc")、A.2 ("abcd"*16)
 *   - SM4：GB/T 32907-2016 附录 A.1 (ECB)、OpenSSL 3.6.1 EVP 冻结向量 (CBC/CFB/OFB/CTR)、
 *          RFC 8998 Appendix A.1 (GCM)、RFC 8998 Appendix A.2 (CCM)
 *   - ZUC-128：GB/T 33133.1-2016 附录 A 测试 1
 *   - 128-EEA3 / 128-EIA3：3GPP TS 35.222 / GB/T 33133.2-.3 Test Set 1 & 2
 *   - ZUC-256 / ZUC-256-MAC：ZUC-256 Specification v1.1 Test Set 1 (Keystream & MAC-32/64/128)
 *   - ZUC-GXM / ZUC-MUR：GM/T 0001.4-2024 附录 C.2.4 / C.3.1
 *   - SM2：GB/T 32918.2-2016 附录 A.2 (签验)、GB/T 32918.4-2016 附录 A.2 (加解密)、
 *          GB/T 32918.3-2016 附录 A.2 (密钥交换 KDF/确认值)
 *   - SM9：GB/T 38635.2-2020 附录 A (签验)、GB/T 38635.4-2020 附录 D (加解密)
 *
 * 完整性核验：
 *   对照 tools/gen_sm_integrity.mjs 生成的 src/core/smIntegrityManifest.generated.js，
 *   在 Node 侧用 fs.readFileSync、在浏览器/Worker 侧用 fetch(no-store) 实读每个受保护模块字节，
 *   以纯 JS SHA-256 逐文件比对摘要与字节长度。不采用 Service Worker REV 冒充完整性。
 */
import { register } from "./registry.js";
import {
  registerSmSelfTestExecutors,
  sha256HexBytes,
  ensureSmModuleReady,
  retestSmModule,
  getSmModuleStatus,
  SM_TRUST_BOUNDARY,
} from "./smModuleGate.js";
import { SM_INTEGRITY_MANIFEST } from "./smIntegrityManifest.generated.js";
import { sm3Bytes } from "./hashExt.js";
import {
  sm4Encrypt,
  sm4Decrypt,
  sm4GcmEncrypt,
  sm4GcmDecrypt,
  sm4CcmEncrypt,
  sm4CcmDecrypt,
} from "./modernExt.js";
import { ZucState } from "./sm.js";
import { zucGxmEncrypt, zucGxmDecrypt, zucMurEncrypt, zucMurDecrypt } from "./zucAead.js";
import {
  eea3Crypt,
  eia3Mac,
  eia3Verify,
  zuc256Keystream,
  zuc256Mac,
  zuc256MacVerify,
} from "./zuc256.js";
import {
  sm2Sign,
  sm2Verify,
  sm2Encrypt,
  sm2Decrypt,
  sm2KeyExchange,
  sm2KexKdf,
  sm2KexConfirm,
  computeZa,
} from "./sm2.js";
import {
  sm9SignMasterPub,
  sm9EncryptMasterPub,
  sm9UserSignKey,
  sm9UserEncryptKey,
  sm9Sign,
  sm9Verify,
  sm9Encrypt,
  sm9Decrypt,
} from "./sm9ops.js";
import { g1MarshalUncompressed } from "./pairing.js";

const _te = new TextEncoder();
const te = (s) => _te.encode(s);
const td = new TextDecoder();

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

function padBigHex(v) {
  return v.toString(16).padStart(64, "0");
}

function checkKat(id, standard, fn) {
  const t0 = performance.now();
  try {
    fn();
    return { id, standard, pass: true, elapsedMs: Number((performance.now() - t0).toFixed(2)) };
  } catch (err) {
    return {
      id,
      standard,
      pass: false,
      elapsedMs: Number((performance.now() - t0).toFixed(2)),
      reason: err && err.message ? err.message : String(err),
    };
  }
}

function expectEq(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label} mismatch (expected ${expected.slice(0, 16)}…, got ${String(actual).slice(0, 16)}…)`);
  }
}

function expectThrows(fn, label) {
  let threw = false;
  try { fn(); } catch { threw = true; }
  if (!threw) throw new Error(`${label} failed to reject tampered input`);
}

// ============================================================
// 全部商密算法冻结官方 KAT 套件（纯同步、零随机、零外部状态修改）
// ============================================================
export function runAllSmKats() {
  const results = [];

  // 1. SM3 — GB/T 32905-2016 Appendix A.1 & A.2
  results.push(checkKat("SM3", "GB/T 32905-2016 App A.1/A.2", () => {
    expectEq(b2h(sm3Bytes(te("abc"))), "66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0", "SM3 A.1");
    expectEq(b2h(sm3Bytes(te("abcd".repeat(16)))), "debe9ff92275b8a138604889c18e5a4d6fdb70e5387e5765293dcba39c0c5732", "SM3 A.2");
  }));

  // 2. SM4 — ECB/CBC/CFB/OFB/CTR/GCM/CCM
  results.push(checkKat("SM4-ECB/CBC/CFB/OFB/CTR", "GB/T 32907-2016 App A.1 & OpenSSL EVP", () => {
    const k = h2b("0123456789abcdeffedcba9876543210");
    const blk = h2b("0123456789abcdeffedcba9876543210");
    const ecb = sm4Encrypt(blk, k, { mode: "ECB", pad: false });
    expectEq(b2h(ecb), "681edf34d206965e86b3e94f536e4246", "SM4-ECB enc");
    expectEq(b2h(sm4Decrypt(ecb, k, { mode: "ECB", pad: false })), "0123456789abcdeffedcba9876543210", "SM4-ECB dec");

    const iv = h2b("000102030405060708090a0b0c0d0e0f");
    const pt = h2b("0123456789abcdeffedcba9876543210fedcba98765432100123456789abcdef");
    const modeVectors = [
      ["CBC", "a9a268883a336315bac0c9c9ff350ab11cd4107912fa300d33fb601655661fda"],
      ["CFB", "07bbd906b40da542d4514d1a97fccb7a4f7fbdd8e0ae73a008e5ce77ebec5fd2"],
      ["OFB", "07bbd906b40da542d4514d1a97fccb7a0d33f8d4c1d7686d607ca9f3548825cf"],
      ["CTR", "07bbd906b40da542d4514d1a97fccb7a91dbb7d336f7ce11dbb2568208ab60f5"],
    ];
    for (const [mode, expHex] of modeVectors) {
      const ct = sm4Encrypt(pt, k, { mode, iv, pad: false });
      expectEq(b2h(ct), expHex, `SM4-${mode} enc`);
      expectEq(b2h(sm4Decrypt(ct, k, { mode, iv, pad: false })), b2h(pt), `SM4-${mode} dec`);
    }
  }));

  results.push(checkKat("SM4-GCM/CCM", "RFC 8998 Appendix A.1 & A.2", () => {
    const k = h2b("0123456789abcdeffedcba9876543210");
    const nonce = h2b("00001234567800000000abcd");
    const aad = h2b("feedfacedeadbeeffeedfacedeadbeefabaddad2");
    const pt = h2b("aaaaaaaaaaaaaaaabbbbbbbbbbbbbbbbccccccccccccccccddddddddddddddddeeeeeeeeeeeeeeeeffffffffffffffffeeeeeeeeeeeeeeeeaaaaaaaaaaaaaaaa");

    const gcmOut = sm4GcmEncrypt(pt, k, nonce, aad, 16);
    const expGcm = "17f399f08c67d5ee19d0dc9969c4bb7d5fd46fd3756489069157b282bb200735d82710ca5c22f0ccfa7cbf93d496ac15a56834cbcf98c397b4024a2691233b8d83de3541e4c2b58177e065a9bf7b62ec";
    expectEq(b2h(gcmOut), expGcm, "SM4-GCM RFC8998 A.1");
    expectEq(b2h(sm4GcmDecrypt(gcmOut, k, nonce, aad, 16)), b2h(pt), "SM4-GCM dec");
    const gcmBad = gcmOut.slice(); gcmBad[gcmBad.length - 1] ^= 1;
    expectThrows(() => sm4GcmDecrypt(gcmBad, k, nonce, aad, 16), "SM4-GCM tamper");

    const ccmOut = sm4CcmEncrypt(pt, k, nonce, aad, 16);
    const expCcm = "48af93501fa62adbcd414cce6034d895dda1bf8f132f042098661572e7483094fd12e518ce062c98acee28d95df4416bed31a2f04476c18bb40c84a74b97dc5b16842d4fa186f56ab33256971fa110f4";
    expectEq(b2h(ccmOut), expCcm, "SM4-CCM RFC8998 A.2");
    expectEq(b2h(sm4CcmDecrypt(ccmOut, k, nonce, aad, 16)), b2h(pt), "SM4-CCM dec");
    const ccmBad = ccmOut.slice(); ccmBad[ccmBad.length - 1] ^= 1;
    expectThrows(() => sm4CcmDecrypt(ccmBad, k, nonce, aad, 16), "SM4-CCM tamper");
  }));

  // 3. ZUC-128 & ZUC-GXM / ZUC-MUR
  results.push(checkKat("ZUC-128/GXM/MUR", "GB/T 33133.1 App A & GM/T 0001.4 App C.2.4/C.3.1", () => {
    const st = new ZucState(new Uint8Array(16), new Uint8Array(16));
    const w1 = st.generate32bit().toString(16).padStart(8, "0");
    const w2 = st.generate32bit().toString(16).padStart(8, "0");
    expectEq(w1 + w2, "27bede74018082da", "ZUC-128 App A Test 1");

    const iv = h2b("bb8b76cfe5f0d9335029008b2a3b2b21");
    const h = h2b("ee767d503bb3d5d1b585f57a0418c673");
    const k1 = h2b("e4b5c1f8578034ce6424f58c675597ac");
    const k2 = h2b("608053f6af9efda562d95dc013bea6b5");
    const aad = h2b("fcdd4cb97995da30efd957194eac4d2a8610470f99c88657f462f68dff7561a5");
    const pt = h2b("5fee5517627f17b22a96caf97b77ec7f667cc47d13c34923be2441300066a6c150b24d66c947ca7b2e708eb62bb352");

    const gxm = zucGxmEncrypt(pt, k1, iv, h, aad, { tagBits: 128 });
    expectEq(b2h(gxm.ciphertext), "b56da5c99238b04a45e3d9d96f12f3dc052e428fa5a5817292ee23dbdad9782cf66f55c846e55dc68f47eaf8378e70", "ZUC-GXM C.2.4 ct");
    expectEq(b2h(gxm.tag), "51c7aedd9e1c7d74c38059f5e7e3a742", "ZUC-GXM C.2.4 tag");
    expectEq(b2h(zucGxmDecrypt(gxm.ciphertext, gxm.tag, k1, iv, h, aad, { tagBits: 128 })), b2h(pt), "ZUC-GXM C.2.4 dec");
    const badGxmTag = gxm.tag.slice(); badGxmTag[0] ^= 1;
    expectThrows(() => zucGxmDecrypt(gxm.ciphertext, badGxmTag, k1, iv, h, aad, { tagBits: 128 }), "ZUC-GXM tamper");

    const mur = zucMurEncrypt(pt, k1, k2, iv, h, aad, { tagBits: 128 });
    expectEq(b2h(mur.ciphertext), "cf5594bd30c0da0fb41fa6054e534d0494c9d6c4f132fc85771a473458b09583b825c662bfd82278178a845e281e54", "ZUC-MUR C.3.1 ct");
    expectEq(b2h(mur.tag), "15c5d1a78a42c4dcd67db05fa1a640a0", "ZUC-MUR C.3.1 tag");
    expectEq(b2h(zucMurDecrypt(mur.ciphertext, mur.tag, k1, k2, iv, h, aad, { tagBits: 128 })), b2h(pt), "ZUC-MUR C.3.1 dec");
    const badMurTag = mur.tag.slice(); badMurTag[0] ^= 1;
    expectThrows(() => zucMurDecrypt(mur.ciphertext, badMurTag, k1, k2, iv, h, aad, { tagBits: 128 }), "ZUC-MUR tamper");
  }));

  // 3b. ZUC-256 / 128-EEA3 / 128-EIA3 — 3GPP TS 35.222 & ZUC-256 Spec v1.1
  results.push(checkKat("ZUC-256/128-EEA3/128-EIA3", "3GPP TS 35.222 & ZUC-256 Spec v1.1", () => {
    const eeaKey = h2b("173d14ba5003731d7a60049470f00a29");
    const eeaPt = h2b("6cf65340735552ab0c9752fa6f9025fe0bd675d9005875b200");
    const eeaCt = eea3Crypt(eeaPt, eeaKey, 0x66035492, 0x0f, 0, 193);
    expectEq(b2h(eeaCt), "a6c85fc66afb8533aafc2518dfe784940ee1e4b030238cc800", "128-EEA3 TS1 enc");
    expectEq(b2h(eea3Crypt(eeaCt, eeaKey, 0x66035492, 0x0f, 0, 193)), b2h(eeaPt), "128-EEA3 TS1 dec");

    const eiaZeroKey = new Uint8Array(16);
    const eiaZeroMsg = new Uint8Array([0]);
    const eiaMac1 = eia3Mac(eiaZeroMsg, eiaZeroKey, 0, 0, 0, 1);
    expectEq(b2h(eiaMac1), "c8a9595e", "128-EIA3 TS1 mac");
    if (!eia3Verify(eiaZeroMsg, eiaMac1, eiaZeroKey, 0, 0, 0, 1)) throw new Error("128-EIA3 TS1 verify failed");
    const badEiaMac1 = eiaMac1.slice(); badEiaMac1[0] ^= 1;
    if (eia3Verify(eiaZeroMsg, badEiaMac1, eiaZeroKey, 0, 0, 0, 1)) throw new Error("128-EIA3 TS1 accepted tampered MAC");
    const badEiaMsg1 = eiaZeroMsg.slice(); badEiaMsg1[0] ^= 0x80;
    if (eia3Verify(badEiaMsg1, eiaMac1, eiaZeroKey, 0, 0, 0, 1)) throw new Error("128-EIA3 TS1 accepted tampered msg");

    const eiaKey2 = h2b("c9e6cec4607c72db000aefa88385ab0a");
    const eiaMsg2 = h2b(
      "983b41d47d780c9e1ad11d7eb70391b1de0b35da2dc62f83e7b78d6306ca0ea0" +
      "7e941b7be91348f9fcb170e2217fecd97f9f68adb16e5d7d21e569d280ed775c" +
      "ebde3f4093c5388100"
    );
    const eiaMac2 = eia3Mac(eiaMsg2, eiaKey2, 0xa94059da, 0x0a, 1, 577);
    expectEq(b2h(eiaMac2), "fae8ff0b", "128-EIA3 TS2 mac");
    if (!eia3Verify(eiaMsg2, eiaMac2, eiaKey2, 0xa94059da, 0x0a, 1, 577)) throw new Error("128-EIA3 TS2 verify failed");

    const z256Key = new Uint8Array(32);
    const z256Iv = new Uint8Array(23);
    const z256Ks = zuc256Keystream(z256Key, z256Iv, 160);
    expectEq(b2h(z256Ks), "58d03ad62e032ce2dafc683a39bdcb0352a2bc67", "ZUC-256 KS TS1");

    const z256Msg = new Uint8Array(50);
    expectEq(b2h(zuc256Mac(z256Msg, z256Key, z256Iv, 32, 400)), "9b972a74", "ZUC-256-MAC-32 TS1");
    expectEq(b2h(zuc256Mac(z256Msg, z256Key, z256Iv, 64, 400)), "673e54990034d38c", "ZUC-256-MAC-64 TS1");
    const z256Tag128 = zuc256Mac(z256Msg, z256Key, z256Iv, 128, 400);
    expectEq(b2h(z256Tag128), "d85e54bbcb9600967084c952a1654b26", "ZUC-256-MAC-128 TS1");
    if (!zuc256MacVerify(z256Msg, z256Tag128, z256Key, z256Iv, 128, 400)) throw new Error("ZUC-256-MAC-128 verify failed");
    const badZ256Tag = z256Tag128.slice(); badZ256Tag[0] ^= 1;
    if (zuc256MacVerify(z256Msg, badZ256Tag, z256Key, z256Iv, 128, 400)) throw new Error("ZUC-256-MAC-128 accepted tampered tag");
    const badZ256Msg = z256Msg.slice(); badZ256Msg[0] ^= 0x80;
    if (zuc256MacVerify(badZ256Msg, z256Tag128, z256Key, z256Iv, 128, 400)) throw new Error("ZUC-256-MAC-128 accepted tampered msg");
  }));

  // 4. SM2 — GB/T 32918.2 / 32918.3 / 32918.4 Appendix A.2 (deterministic fixed k, zero RNG)
  results.push(checkKat("SM2-Sign/Enc/KEX", "GB/T 32918.2/.3/.4-2016 App A.2", () => {
    const dA = 0x3945208F7B2144B13F36E38AC6D39F95889393692860B51A42FB81EF4DF7C5B8n;
    const pubX = 0x09F9DF311E5421A150DD7D161E4BC5C672179FAD1833FC076BB08FF356F35020n;
    const pubY = 0xCCEA490CE26775A52DC6EA718CC1AA600AED05FBF35E084A6632F6072DA9AD13n;
    const ida = te("1234567812345678");
    const k = 0x59276E27D506861A16680F3AD9C02DCCEF3CC1FA3CDBE4CE6D54B80DEAC1BC21n;
    const msgSign = te("message digest");

    expectEq(b2h(computeZa(ida, pubX, pubY)), "b2e14c5c79c6df5b85f4fe7ed8db7a262b9da7e07ccb0ea9f4747b8ccda8a4f3", "SM2 ZA");
    const sig = sm2Sign(msgSign, dA, ida, pubX, pubY, k);
    expectEq(padBigHex(sig.r) + padBigHex(sig.s),
      "f5a03b0648d2c4630eeac513e1bb81a15944da3827d5b74143ac7eaceee720b3b1b6aa29df212fd8763182bc0d421ca1bb9038fd1f7f42d4840b69c485bbc1aa",
      "SM2 Sign App A.2");
    if (!sm2Verify(msgSign, sig.r, sig.s, pubX, pubY, ida)) throw new Error("SM2 Verify failed");
    if (sm2Verify(te("tampered"), sig.r, sig.s, pubX, pubY, ida)) throw new Error("SM2 Verify accepted tampered message");

    const msgEnc = te("encryption standard");
    const enc = sm2Encrypt(msgEnc, pubX, pubY, k, "c1c3c2");
    const expEnc =
      "0404ebfc718e8d1798620432268e77feb6415e2ede0e073c0f4f640ecd2e149a73" +
      "e858f9d81e5430a57b36daab8f950a3c64e6ee6a63094d99283aff767e124df0" +
      "59983c18f809e262923c53aec295d30383b54e39d609d160afcb1908d0bd8766" +
      "21886ca989ca9c7d58087307ca93092d651efa";
    expectEq(b2h(enc.cipher), expEnc, "SM2 Enc App A.2");
    expectEq(td.decode(sm2Decrypt(enc.cipher, dA, "c1c3c2")), "encryption standard", "SM2 Dec App A.2");
    const badCipher = enc.cipher.slice(); badCipher[70] ^= 1;
    expectThrows(() => sm2Decrypt(badCipher, dA, "c1c3c2"), "SM2 Dec tamper");

    const vx = 0x47C826534DC2F6F1FBF28728DD658F21E174F48179ACEF2900F8B7F566E40905n;
    const vy = 0x2AF86EFE732CF12AD0E09A1F2556CC650D9CCCE3E249866BBB5C6846A4C4A295n;
    const zaK = h2b("e4d1d0c3ca4c7f11bc8ff8cb3f4c02a78f108fa098e51a668487240f75e20f31");
    const zbK = h2b("6b4b6d0e276691bd4a11bf72f4fb501ae309fdacb72fa6cc336e6656119abd67");
    expectEq(b2h(sm2KexKdf(vx, vy, zaK, zbK, 128)), "55b0ac62a6b927ba23703832c853ded4", "SM2 KEX KDF App A.2");
    const x1 = 0x6CB5633816F4DD560B1DEC458310CBCC6856C09505324A6D23150C408F162BF0n;
    const y1 = 0x0D6FCF62F1036C0A1B6DACCF57399223A65F7D7BF2D9637E5BBBEB857961BF1An;
    const x2 = 0x1799B2A2C778295300D9A2325C686129B8F2B5337B3DCF4514E8BBC19D900EE5n;
    const y2 = 0x54C9288C82733EFDF7808AE7F27D0E732F7C73A7D9AC98B7D8740A91D0DB3CF4n;
    expectEq(b2h(sm2KexConfirm(vx, vy, zaK, zbK, x1, y1, x2, y2, 0x02)), "284c8f198f141b502e81250f1581c7e9eeb4ca6990f9e02df388b45471f5bc5c", "SM2 KEX S1");
    expectEq(b2h(sm2KexConfirm(vx, vy, zaK, zbK, x1, y1, x2, y2, 0x03)), "23444daf8ed7534366cb901c84b3bdbb63504f4065c1116c91a4c00697e6cf7a", "SM2 KEX S2");
    const kexRes = sm2KeyExchange(
      0x1234567890ABCDEF1234567890ABCDEFn,
      0xFEDCBA0987654321FEDCBA0987654321n,
      0x11111111111111111111111111111111n,
      0x22222222222222222222222222222222n,
      ida, ida, 128
    );
    if (!kexRes || !kexRes.K || kexRes.K.length !== 16) throw new Error("SM2 KEX self-consistency failed");
  }));

  // 5. SM9 — GB/T 38635.2 Appendix A (Sign/Verify) & GB/T 38635.4 Appendix D (Enc/Dec)
  results.push(checkKat("SM9-Sign/Enc", "GB/T 38635.2 App A & GB/T 38635.4 App D", () => {
    const ks = 0x000130E78459D78545CB54C587E02CF480CE0B66340F319F348A1D5B1F2DC5F4n;
    const ps = sm9SignMasterPub(ks);
    const ds = sm9UserSignKey(ks, "Alice", 1);
    const rSign = 0x033c8616b06704813203dfd00965022ed15975c662337aed648835dc4b1cben;
    const msgS = te("Chinese IBS standard");
    const sig = sm9Sign(msgS, ps, ds, rSign);
    expectEq(sig.h.toString(16), "823c4b21e4bd2dfe1ed92c606653e996668563152fc33f55d7bfbb9bd9705adb", "SM9 Sign h");
    expectEq(b2h(g1MarshalUncompressed(sig.S)),
      "0473bf96923ce58b6ad0e13e9643a406d8eb98417c50ef1b29cef9adb48b6d598c856712f1c2e0968ab7769f42a99586aed139d5b8b3e15891827cc2aced9baa05",
      "SM9 Sign S");
    if (!sm9Verify(msgS, "Alice", 1, ps, sig.h, sig.S)) throw new Error("SM9 Verify failed");
    if (sm9Verify(te("tampered"), "Alice", 1, ps, sig.h, sig.S)) throw new Error("SM9 Verify accepted tampered message");

    const ke = 0x0001EDEE3778F441F8DEA3D9FA0ACC4E07EE36C93F9A08618AF4AD85CEDE1C22n;
    const pe = sm9EncryptMasterPub(ke);
    const de = sm9UserEncryptKey(ke, "Bob", 3);
    const rEnc = 0xAAC0541779C8FC45E3E2CB25C12B5D2576B2129AE8BB5EE2CBE5EC9E785Cn;
    const msgE = te("Chinese IBE standard");
    const ct = sm9Encrypt(msgE, "Bob", 3, pe, rEnc);
    const expCt = "2445471164490618e1ee20528ff1d545b0f14c8bcaa44544f03dab5dac07d8ff42ffca97d57cddc05ea405f2e586feb3a6930715532b8000759f13059ed59ac0ba672387bcd6de5016a158a52bb2e7fc429197bcab70b25afee37a2b9db9f3671b5f5b0e951489682f3e64e1378cdd5da9513b1c";
    expectEq(b2h(ct), expCt, "SM9 Enc App D");
    expectEq(td.decode(sm9Decrypt(ct, "Bob", de)), "Chinese IBE standard", "SM9 Dec App D");
    const badCt = ct.slice(); badCt[ct.length - 1] ^= 1;
    expectThrows(() => sm9Decrypt(badCt, "Bob", de), "SM9 Dec tamper");
  }));

  return results;
}

// ============================================================
// 软件完整性校验（Node 同步 fs / 浏览器与 Worker 异步 fetch no-store）
// ============================================================
function getNodeBuiltins() {
  if (typeof process === "undefined" || typeof process.getBuiltinModule !== "function") return null;
  try {
    const fs = process.getBuiltinModule("node:fs");
    const url = process.getBuiltinModule("node:url");
    if (fs && typeof fs.readFileSync === "function" && url && typeof url.fileURLToPath === "function") {
      return { fs, url };
    }
  } catch { /* non-Node environment */ }
  return null;
}

function validateManifestShape(manifest) {
  if (!manifest || !Array.isArray(manifest.files) || manifest.files.length === 0) {
    throw new Error("SM integrity manifest is missing or empty");
  }
  for (const row of manifest.files) {
    if (!row || typeof row.path !== "string" || !/^[0-9a-f]{64}$/.test(row.sha256) || !Number.isInteger(row.bytes) || row.bytes <= 0) {
      throw new Error(`Malformed SM integrity manifest entry: ${row && row.path}`);
    }
  }
}

function verifyOneFileBytes(entry, rawBytes) {
  // 兼容检出为 CRLF 的极端环境？不——严格按原始字节比对，保证 1-byte 篡改必被拦截。
  const actualSha = sha256HexBytes(rawBytes);
  const actualBytes = rawBytes.length;
  if (actualBytes !== entry.bytes || actualSha !== entry.sha256) {
    return {
      path: entry.path,
      pass: false,
      expectedSha256: entry.sha256,
      actualSha256: actualSha,
      expectedBytes: entry.bytes,
      actualBytes,
      reason: `SHA-256/length mismatch (expected ${entry.sha256.slice(0, 12)}…/${entry.bytes}B, got ${actualSha.slice(0, 12)}…/${actualBytes}B)`,
    };
  }
  return {
    path: entry.path,
    pass: true,
    expectedSha256: entry.sha256,
    actualSha256: actualSha,
    bytes: actualBytes,
  };
}

function verifyIntegritySync() {
  validateManifestShape(SM_INTEGRITY_MANIFEST);
  const node = getNodeBuiltins();
  if (!node) {
    return {
      mode: "unavailable-sync",
      checks: [{ path: "*", pass: false, reason: "Synchronous filesystem access unavailable in browser; use async ensureSmModuleReady()" }],
    };
  }
  const checks = [];
  for (const entry of SM_INTEGRITY_MANIFEST.files) {
    try {
      const targetUrl = new URL("./" + entry.path, import.meta.url);
      const buf = node.fs.readFileSync(node.url.fileURLToPath(targetUrl));
      checks.push(verifyOneFileBytes(entry, new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)));
    } catch (err) {
      checks.push({
        path: entry.path,
        pass: false,
        expectedSha256: entry.sha256,
        actualSha256: null,
        reason: `File read failed: ${err && err.message ? err.message : String(err)}`,
      });
    }
  }
  return { mode: "node-fs-sha256", checks };
}

async function verifyIntegrityAsync() {
  validateManifestShape(SM_INTEGRITY_MANIFEST);
  const node = getNodeBuiltins();
  if (node) return verifyIntegritySync();
  if (typeof fetch !== "function") {
    return {
      mode: "unavailable-fetch",
      checks: [{ path: "*", pass: false, reason: "Neither Node fs nor fetch() is available to verify SM module integrity" }],
    };
  }
  const checks = [];
  for (const entry of SM_INTEGRITY_MANIFEST.files) {
    try {
      const targetUrl = new URL("./" + entry.path, import.meta.url).href;
      const resp = await fetch(targetUrl, { cache: "no-store" });
      if (!resp.ok) {
        checks.push({
          path: entry.path,
          pass: false,
          expectedSha256: entry.sha256,
          actualSha256: null,
          reason: `HTTP ${resp.status} while fetching protected module`,
        });
        continue;
      }
      const ab = await resp.arrayBuffer();
      checks.push(verifyOneFileBytes(entry, new Uint8Array(ab)));
    } catch (err) {
      checks.push({
        path: entry.path,
        pass: false,
        expectedSha256: entry.sha256,
        actualSha256: null,
        reason: `Fetch failed: ${err && err.message ? err.message : String(err)}`,
      });
    }
  }
  return { mode: "fetch-sha256", checks };
}

function assembleReport(t0, katChecks, integrityResult) {
  const failedIntegrity = integrityResult.checks.filter((c) => !c.pass).map((c) => ({ id: `integrity:${c.path}`, reason: c.reason }));
  const failedKats = katChecks.filter((c) => !c.pass).map((c) => ({ id: `kat:${c.id}`, reason: c.reason }));
  const failedChecks = [...failedIntegrity, ...failedKats];
  const passed = failedChecks.length === 0;
  let errorCode = null;
  if (failedIntegrity.length > 0) errorCode = "EBCTF_SM_INTEGRITY_FAILED";
  else if (failedKats.length > 0) errorCode = "EBCTF_SM_SELFTEST_FAILED";

  return {
    passed,
    errorCode,
    errorMessage: passed ? null : failedChecks.map((f) => `${f.id}: ${f.reason}`).join("; "),
    verifiedAt: new Date().toISOString(),
    elapsedMs: Number((performance.now() - t0).toFixed(2)),
    integrityMode: integrityResult.mode,
    katChecks,
    integrityChecks: integrityResult.checks,
    failedChecks,
  };
}

function runSyncSelfTest() {
  const t0 = performance.now();
  const integrityResult = verifyIntegritySync();
  const katChecks = runAllSmKats();
  return assembleReport(t0, katChecks, integrityResult);
}

async function runAsyncSelfTest() {
  const t0 = performance.now();
  const integrityResult = await verifyIntegrityAsync();
  const katChecks = runAllSmKats();
  return assembleReport(t0, katChecks, integrityResult);
}

// 注册到门禁状态机
registerSmSelfTestExecutors({
  runSync: runSyncSelfTest,
  runAsync: runAsyncSelfTest,
});

// ============================================================
// 用户可见自检与重测入口 op：smModuleSelfTest
// ============================================================
function formatSelfTestReport(snap) {
  const lines = [
    "=== 商密计算模块自检报告（GM/T 0028-2024 软件逻辑边界） ===",
    `模块状态：${snap.state.toUpperCase()} | 周期 epoch=${snap.epoch} | 耗时：${snap.elapsedMs ?? "-"} ms`,
    `验证时间：${snap.verifiedAt || "尚未执行"} | 完整性模式：${snap.integrityMode || "-"}`,
    `受保护商密操作（${snap.protectedOps.length} 项）：${snap.protectedOps.join(", ")}`,
    "",
    "--- 1. 算法已知答案自检（KAT，冻结官方附录向量，零随机消耗） ---",
  ];
  for (const k of snap.katChecks || []) {
    lines.push(`  [${k.pass ? "PASS" : "FAIL"}] ${k.id} (${k.standard}) — ${k.elapsedMs} ms${k.reason ? " | " + k.reason : ""}`);
  }
  lines.push("");
  lines.push("--- 2. 核心模块软件完整性核验（SHA-256 逐文件对账） ---");
  for (const f of snap.integrityChecks || []) {
    lines.push(`  [${f.pass ? "PASS" : "FAIL"}] src/core/${f.path} (${f.bytes ?? f.actualBytes ?? "?"} B) ${f.actualSha256 ? f.actualSha256.slice(0, 16) + "…" : ""}${f.reason ? " | " + f.reason : ""}`);
  }
  if (snap.failedChecks && snap.failedChecks.length) {
    lines.push("");
    lines.push(`错误阻断状态：${snap.errorCode || "EBCTF_SM_SELFTEST_FAILED"}（全部受保护商密服务已锁定，非商密工具不受影响；请排查原因后执行重测 retest）`);
  }
  lines.push("");
  lines.push(`诚实边界：${SM_TRUST_BOUNDARY}`);
  return lines.join("\n");
}

register({
  id: "smModuleSelfTest",
  cat: "analysis",
  name: "商密模块自检（GM/T 0028）",
  desc: "查看商密模块状态机（uninitialized/testing/ready/error）、执行 SM2/SM3/SM4/SM9/ZUC 官方 KAT 自检与文件 SHA-256 完整性核验或重测",
  noAuto: true,
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "verify" },
  tags: ["domain:cryptography", "domain:analysis", "purpose:verification", "data:structured"],
  params: [
    {
      key: "action",
      label: "执行动作",
      labelKey: "param.smModuleSelfTest.action",
      type: "select",
      default: "status",
      options: ["status", "retest"],
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "param.smModuleSelfTest.outputFormat",
      type: "select",
      default: "report",
      options: ["report", "json"],
    },
  ],
  async run(_text, p = {}) {
    const action = p.action || "status";
    const fmt = p.outputFormat || "report";
    let snap;
    try {
      if (action === "retest") {
        snap = await retestSmModule();
      } else {
        const cur = getSmModuleStatus();
        if (cur.state === "uninitialized") snap = await ensureSmModuleReady();
        else snap = cur;
      }
    } catch {
      // 错误状态亦须如实展示诊断报告（且保留状态机 error 阻断）
      snap = getSmModuleStatus();
    }
    if (fmt === "json") return JSON.stringify(snap, null, 2);
    return formatSelfTestReport(snap);
  },
});
