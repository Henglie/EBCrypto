/*
 * gmStandardsData.js — National cryptography standard test vectors, X.509/SPKI public-key extractor,
 * RSASSA-PKCS1-v1_5 with SM3 DigestInfo helper, and offline GM topic index.
 *
 * Pure core module: ZERO DOM / window / UI / i18n imports.
 */

import { convertKeyFormat, parseAnyKey } from "./keyFormatConvert.js";
import { loadCertificates } from "./x509Verify.js";
import { modPow, modPowCrt } from "./primeGen.js";
import { sm3Bytes } from "./hashExt.js";
import { assertSmModuleReadySync } from "./smModuleGate.js";
import {
  GM_CHAPTER_GROUPS,
  GM_STANDARD_CHAPTERS,
  getChaptersForTopic,
  getChaptersByGroup,
} from "./gmStandardChapters.js";

export {
  GM_CHAPTER_GROUPS,
  GM_STANDARD_CHAPTERS,
  getChaptersForTopic,
  getChaptersByGroup,
};

const TE = new TextEncoder();
const TD_UTF8 = new TextDecoder("utf-8", { fatal: false });

function bytesToHex(u8) {
  let s = "";
  for (let i = 0; i < u8.length; i++) s += u8[i].toString(16).padStart(2, "0");
  return s;
}

function hexToBytes(hex, label = "Hex") {
  const clean = String(hex ?? "").trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (!/^[0-9a-fA-F]*$/.test(clean) || clean.length % 2 !== 0) {
    throw new Error(`${label} 格式非法（须为偶数位十六进制串）`);
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bigintToPadHex(v, byteLen) {
  let h = v.toString(16);
  if (h.length % 2) h = "0" + h;
  return h.padStart(byteLen * 2, "0");
}

function bytesToBigint(u8) {
  let v = 0n;
  for (const b of u8) v = (v << 8n) | BigInt(b);
  return v;
}

function bigintToFixedBytes(v, len, label = "integer") {
  if (v < 0n) throw new Error(`${label} 不能为负`);
  let hex = v.toString(16);
  if (hex.length % 2) hex = "0" + hex;
  if (hex.length > len * 2) throw new Error(`${label} 超出 ${len} 字节模宽`);
  const padded = hex.padStart(len * 2, "0");
  return hexToBytes(padded, label);
}

// ============================================================
// 1. Verified Standard Test Vectors (GB/T / GM/T / RFC)
// ============================================================

export const GM_STANDARD_VECTORS = Object.freeze({
  sm2: Object.freeze({
    sign: Object.freeze({
      labelZh: "SM2 签名标准向量 (GB/T 32918.2 App A.2)",
      labelEn: "SM2 Sign Standard Vector (GB/T 32918.2 App A.2)",
      standard: "GB/T 32918.2-2016 Appendix A.2 / GM/T 0003.2",
      privKey: "3945208f7b2144b13f36e38ac6d39f95889393692860b51a42fb81ef4df7c5b8",
      pubX: "09f9df311e5421a150dd7d161e4bc5c672179fad1833fc076bb08ff356f35020",
      pubY: "ccea490ce26775a52dc6ea718cc1aa600aed05fbf35e084a6632f6072da9ad13",
      ida: "1234567812345678",
      fixedK: "59276e27d506861a16680f3ad9c02dccef3cc1fa3cdbe4ce6d54b80deac1bc21",
      message: "message digest",
      dataEnc: "utf8",
      expectedZa: "b2e14c5c79c6df5b85f4fe7ed8db7a262b9da7e07ccb0ea9f4747b8ccda8a4f3",
      expectedR: "f5a03b0648d2c4630eeac513e1bb81a15944da3827d5b74143ac7eaceee720b3",
      expectedS: "b1b6aa29df212fd8763182bc0d421ca1bb9038fd1f7f42d4840b69c485bbc1aa",
      expectedSigHex:
        "f5a03b0648d2c4630eeac513e1bb81a15944da3827d5b74143ac7eaceee720b3" +
        "b1b6aa29df212fd8763182bc0d421ca1bb9038fd1f7f42d4840b69c485bbc1aa",
    }),
    encrypt: Object.freeze({
      labelZh: "SM2 公钥加密标准向量 (GB/T 32918.4 App A.2)",
      labelEn: "SM2 Encrypt Standard Vector (GB/T 32918.4 App A.2)",
      standard: "GB/T 32918.4-2016 Appendix A.2 / GM/T 0003.4",
      privKey: "3945208f7b2144b13f36e38ac6d39f95889393692860b51a42fb81ef4df7c5b8",
      pubX: "09f9df311e5421a150dd7d161e4bc5c672179fad1833fc076bb08ff356f35020",
      pubY: "ccea490ce26775a52dc6ea718cc1aa600aed05fbf35e084a6632f6072da9ad13",
      fixedK: "59276e27d506861a16680f3ad9c02dccef3cc1fa3cdbe4ce6d54b80deac1bc21",
      format: "c1c3c2",
      message: "encryption standard",
      dataEnc: "utf8",
      expectedCipherHex:
        "0404ebfc718e8d1798620432268e77feb6415e2ede0e073c0f4f640ecd2e149a73" +
        "e858f9d81e5430a57b36daab8f950a3c64e6ee6a63094d99283aff767e124df0" +
        "59983c18f809e262923c53aec295d30383b54e39d609d160afcb1908d0bd8766" +
        "21886ca989ca9c7d58087307ca93092d651efa",
    }),
    kex: Object.freeze({
      labelZh: "SM2 密钥交换测试向量 (sm2p256v1 / GB/T 32918.3)",
      labelEn: "SM2 Key Exchange Vector (sm2p256v1 / GB/T 32918.3)",
      standard: "GB/T 32918.3-2016",
      privA: "3945208f7b2144b13f36e38ac6d39f95889393692860b51a42fb81ef4df7c5b8",
      privB: "6b4b6d0e276691bd4a11bf72f4fb501ae309fdacb72fa6cc336e6656119abd67",
      ida: "1234567812345678",
      idaB: "ALICE123@YAHOO.COM",
      klen: 128,
      appA2Ref: Object.freeze({
        vx: "47c826534dc2f6f1fbf28728dd658f21e174f48179acef2900f8b7f566e40905",
        vy: "2af86efe732cf12ad0e09a1f2556cc650d9ccce3e249866bbb5c6846a4c4a295",
        zaHex: "e4d1d0c3ca4c7f11bc8ff8cb3f4c02a78f108fa098e51a668487240f75e20f31",
        zbHex: "6b4b6d0e276691bd4a11bf72f4fb501ae309fdacb72fa6cc336e6656119abd67",
        expectedKdfHex: "55b0ac62a6b927ba23703832c853ded4",
        expectedS1Hex: "284c8f198f141b502e81250f1581c7e9eeb4ca6990f9e02df388b45471f5bc5c",
        expectedS2Hex: "23444daf8ed7534366cb901c84b3bdbb63504f4065c1116c91a4c00697e6cf7a",
      }),
    }),
    coop: Object.freeze({
      labelZh: "SM2 两方协同签名标准预设 (inv_sign)",
      labelEn: "SM2 2-Party Collaborative Sign Preset (inv_sign)",
      standard: "GM/T 2-Party SM2 Co-Signing Protocol",
      protocolMode: "inv_sign",
      userId: "1234567812345678",
      d1: "3945208f7b2144b13f36e38ac6d39f95889393692860b51a42fb81ef4df7c5b8",
      d2: "128b2fa8bd433c6c068c8d803dff79792a519a55171b1b650c23661d15897263",
      message: "SM2 collaborative co-signing test",
    }),
  }),

  sm3: Object.freeze({
    abc: Object.freeze({
      labelZh: "SM3 向量 #1: \"abc\" (GB/T 32905 附录 A.1)",
      labelEn: "SM3 Vector #1: \"abc\" (GB/T 32905 App A.1)",
      standard: "GB/T 32905-2016 Appendix A.1",
      message: "abc",
      msgEnc: "utf8",
      expectedHex: "66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0",
    }),
    abcd64: Object.freeze({
      labelZh: "SM3 向量 #2: 64B \"abcd\"*16 (GB/T 32905 附录 A.2)",
      labelEn: "SM3 Vector #2: 64B \"abcd\"*16 (GB/T 32905 App A.2)",
      standard: "GB/T 32905-2016 Appendix A.2",
      message: "abcd".repeat(16),
      msgEnc: "utf8",
      expectedHex: "debe9ff92275b8a138604889c18e5a4d6fdb70e5387e5765293dcba39c0c5732",
    }),
  }),

  sm4: Object.freeze({
    ecb: Object.freeze({
      labelZh: "SM4-ECB 标准向量 (GB/T 32907 附录 A.1)",
      labelEn: "SM4-ECB Standard Vector (GB/T 32907 App A.1)",
      standard: "GB/T 32907-2016 Appendix A.1",
      mode: "ECB",
      padding: "none",
      key: "0123456789abcdeffedcba9876543210",
      keyEnc: "hex",
      iv: "",
      ivEnc: "hex",
      plaintextHex: "0123456789abcdeffedcba9876543210",
      expectedCipherHex: "681edf34d206965e86b3e94f536e4246",
    }),
    cbc: Object.freeze({
      labelZh: "SM4-CBC 2块向量 (GB/T 17964 / OpenSSL EVP)",
      labelEn: "SM4-CBC 2-Block Vector (GB/T 17964 / OpenSSL EVP)",
      standard: "GB/T 17964-2021",
      mode: "CBC",
      padding: "none",
      key: "0123456789abcdeffedcba9876543210",
      keyEnc: "hex",
      iv: "000102030405060708090a0b0c0d0e0f",
      ivEnc: "hex",
      plaintextHex: "0123456789abcdeffedcba9876543210fedcba98765432100123456789abcdef",
      expectedCipherHex: "a9a268883a336315bac0c9c9ff350ab11cd4107912fa300d33fb601655661fda",
    }),
    gcm: Object.freeze({
      labelZh: "SM4-GCM 认证加密向量 (RFC 8998 附录 A.1)",
      labelEn: "SM4-GCM AEAD Vector (RFC 8998 App A.1)",
      standard: "RFC 8998 Appendix A.1",
      mode: "GCM",
      padding: "none",
      key: "0123456789abcdeffedcba9876543210",
      keyEnc: "hex",
      iv: "00001234567800000000abcd",
      ivEnc: "hex",
      aad: "feedfacedeadbeeffeedfacedeadbeefabaddad2",
      aadEnc: "hex",
      tagLen: "128",
      includeIv: "off",
      plaintextHex:
        "aaaaaaaaaaaaaaaabbbbbbbbbbbbbbbbccccccccccccccccdddddddddddddddd" +
        "eeeeeeeeeeeeeeeeffffffffffffffffeeeeeeeeeeeeeeeeaaaaaaaaaaaaaaaa",
      expectedCipherHex:
        "17f399f08c67d5ee19d0dc9969c4bb7d5fd46fd3756489069157b282bb200735" +
        "d82710ca5c22f0ccfa7cbf93d496ac15a56834cbcf98c397b4024a2691233b8d" +
        "83de3541e4c2b58177e065a9bf7b62ec",
    }),
    ccm: Object.freeze({
      labelZh: "SM4-CCM 认证加密向量 (RFC 8998 附录 A.2)",
      labelEn: "SM4-CCM AEAD Vector (RFC 8998 App A.2)",
      standard: "RFC 8998 Appendix A.2",
      mode: "CCM",
      padding: "none",
      key: "0123456789abcdeffedcba9876543210",
      keyEnc: "hex",
      iv: "00001234567800000000abcd",
      ivEnc: "hex",
      aad: "feedfacedeadbeeffeedfacedeadbeefabaddad2",
      aadEnc: "hex",
      tagLen: "128",
      includeIv: "off",
      plaintextHex:
        "aaaaaaaaaaaaaaaabbbbbbbbbbbbbbbbccccccccccccccccdddddddddddddddd" +
        "eeeeeeeeeeeeeeeeffffffffffffffffeeeeeeeeeeeeeeeeaaaaaaaaaaaaaaaa",
      expectedCipherHex:
        "48af93501fa62adbcd414cce6034d895dda1bf8f132f042098661572e7483094" +
        "fd12e518ce062c98acee28d95df4416bed31a2f04476c18bb40c84a74b97dc5b" +
        "16842d4fa186f56ab33256971fa110f4",
    }),
  }),

  zuc: Object.freeze({
    zuc128: Object.freeze({
      labelZh: "ZUC-128 全零向量 (GB/T 33133.1 附录 A.1)",
      labelEn: "ZUC-128 All-Zero Vector (GB/T 33133.1 App A.1)",
      standard: "GB/T 33133.1-2016 / GM/T 0001.1 Appendix A Test 1",
      key: "00000000000000000000000000000000",
      iv: "00000000000000000000000000000000",
      plaintextHex: "0000000000000000",
      expectedKeystreamHex: "27bede74018082da",
    }),
    eea3: Object.freeze({
      labelZh: "128-EEA3 机密性标准向量 (3GPP TS 35.222 Test Set 1)",
      labelEn: "128-EEA3 Confidentiality Vector (3GPP TS 35.222 Test Set 1)",
      standard: "3GPP TS 35.222 / GB/T 33133.2 Test Set 1",
      key: "173d14ba5003731d7a60049470f00a29",
      count: "66035492",
      bearer: 15,
      direction: 0,
      bitLength: 193,
      plaintextHex: "6cf65340735552ab0c9752fa6f9025fe0bd675d9005875b200",
      expectedCipherHex: "a6c85fc66afb8533aafc2518dfe784940ee1e4b030238cc800",
    }),
    eia3: Object.freeze({
      labelZh: "128-EIA3 完整性标准向量 (3GPP TS 35.222 Test Set 1)",
      labelEn: "128-EIA3 Integrity Vector (3GPP TS 35.222 Test Set 1)",
      standard: "3GPP TS 35.222 / GB/T 33133.3 Test Set 1",
      key: "00000000000000000000000000000000",
      count: "00000000",
      bearer: 0,
      direction: 0,
      bitLength: 1,
      messageHex: "00",
      expectedMacHex: "c8a9595e",
    }),
    zuc256: Object.freeze({
      labelZh: "ZUC-256 密钥流标准向量 (ZUC-256 Spec v1.1 Test Set 1)",
      labelEn: "ZUC-256 Keystream Vector (ZUC-256 Spec v1.1 Test Set 1)",
      standard: "ZUC-256 Specification v1.1 Test Set 1",
      key: "0000000000000000000000000000000000000000000000000000000000000000",
      iv: "0000000000000000000000000000000000000000000000",
      bitLength: 160,
      plaintextHex: "0000000000000000000000000000000000000000",
      expectedKeystreamHex: "58d03ad62e032ce2dafc683a39bdcb0352a2bc67",
    }),
    zuc256Mac: Object.freeze({
      labelZh: "ZUC-256-MAC-128 标准向量 (ZUC-256 Spec v1.1 Test Set 1)",
      labelEn: "ZUC-256-MAC-128 Vector (ZUC-256 Spec v1.1 Test Set 1)",
      standard: "ZUC-256 Specification v1.1 Test Set 1 (MAC-128)",
      key: "0000000000000000000000000000000000000000000000000000000000000000",
      iv: "0000000000000000000000000000000000000000000000",
      tagBits: "128",
      bitLength: 400,
      messageHex: "00".repeat(50),
      expectedTagHex: "d85e54bbcb9600967084c952a1654b26",
      expectedTag64Hex: "673e54990034d38c",
      expectedTag32Hex: "9b972a74",
    }),
    zucGxm: Object.freeze({
      labelZh: "ZUC-GXM 认证加密向量 (GM/T 0001.4 附录 C.2.4)",
      labelEn: "ZUC-GXM AEAD Vector (GM/T 0001.4 App C.2.4)",
      standard: "GM/T 0001.4-2024 Appendix C.2.4",
      key: "e4b5c1f8578034ce6424f58c675597ac",
      iv: "bb8b76cfe5f0d9335029008b2a3b2b21",
      h: "ee767d503bb3d5d1b585f57a0418c673",
      aad: "fcdd4cb97995da30efd957194eac4d2a8610470f99c88657f462f68dff7561a5",
      tagBits: 128,
      plaintextHex: "5fee5517627f17b22a96caf97b77ec7f667cc47d13c34923be2441300066a6c150b24d66c947ca7b2e708eb62bb352",
      expectedCipherHex: "b56da5c99238b04a45e3d9d96f12f3dc052e428fa5a5817292ee23dbdad9782cf66f55c846e55dc68f47eaf8378e70",
      expectedTagHex: "51c7aedd9e1c7d74c38059f5e7e3a742",
    }),
    zucMur: Object.freeze({
      labelZh: "ZUC-MUR 认证加密向量 (GM/T 0001.4 附录 C.3.1)",
      labelEn: "ZUC-MUR AEAD Vector (GM/T 0001.4 App C.3.1)",
      standard: "GM/T 0001.4-2024 Appendix C.3.1",
      key: "e4b5c1f8578034ce6424f58c675597ac",
      key2: "608053f6af9efda562d95dc013bea6b5",
      iv: "bb8b76cfe5f0d9335029008b2a3b2b21",
      h: "ee767d503bb3d5d1b585f57a0418c673",
      aad: "fcdd4cb97995da30efd957194eac4d2a8610470f99c88657f462f68dff7561a5",
      tagBits: 128,
      plaintextHex: "5fee5517627f17b22a96caf97b77ec7f667cc47d13c34923be2441300066a6c150b24d66c947ca7b2e708eb62bb352",
      expectedCipherHex: "cf5594bd30c0da0fb41fa6054e534d0494c9d6c4f132fc85771a473458b09583b825c662bfd82278178a845e281e54",
      expectedTagHex: "15c5d1a78a42c4dcd67db05fa1a640a0",
    }),
  }),

  sm9: Object.freeze({
    sign: Object.freeze({
      labelZh: "SM9 签名标准向量 (GB/T 38635.2 附录 A)",
      labelEn: "SM9 Sign Standard Vector (GB/T 38635.2 App A)",
      standard: "GB/T 38635.2-2020 Appendix A / GM/T 0044.5",
      ks: "000130e78459d78545cb54c587e02cf480ce0b66340f319f348a1d5b1f2dc5f4",
      masterPub:
        "049f64080b3084f733e48aff4b41b565011ce0711c5e392cfb0ab1b6791b94c4" +
        "0829dba116152d1f786ce843ed24a3b573414d2177386a92dd8f14d65696ea5e" +
        "3269850938abea0112b57329f447e3a0cbad3e2fdb1a77f335e89e1408d0ef1c" +
        "2541e00a53dda532da1a7ce027b7a46f741006e85f5cdff0730e75c05fb4e3216d",
      userPriv:
        "04a5702f05cf1315305e2d6eb64b0deb923db1a0bcf0caff90523ac8754aa698" +
        "2078559a844411f9825c109f5ee3f52d720dd01785392a727bb1556952b2b013d3",
      uid: "Alice",
      hid: "01",
      fixedR: "00033c8616b06704813203dfd00965022ed15975c662337aed648835dc4b1cbe",
      message: "Chinese IBS standard",
      expectedH: "823c4b21e4bd2dfe1ed92c606653e996668563152fc33f55d7bfbb9bd9705adb",
      expectedS:
        "0473bf96923ce58b6ad0e13e9643a406d8eb98417c50ef1b29cef9adb48b6d59" +
        "8c856712f1c2e0968ab7769f42a99586aed139d5b8b3e15891827cc2aced9baa05",
    }),
    encrypt: Object.freeze({
      labelZh: "SM9 加密标准向量 (GB/T 38635.4 附录 D)",
      labelEn: "SM9 Encrypt Standard Vector (GB/T 38635.4 App D)",
      standard: "GB/T 38635.4-2020 Appendix D / GM/T 0044.5",
      ke: "0001edee3778f441f8dea3d9fa0acc4e07ee36c93f9a08618af4ad85cede1c22",
      masterPub:
        "04787ed7b8a51f3ab84e0a66003f32da5c720b17eca7137d39abc66e3c80a892" +
        "ff769de61791e5adc4b9ff85a31354900b202871279a8c49dc3f220f644c57a7b1",
      userPriv:
        "0494736acd2c8c8796cc4785e938301a139a059d3537b6414140b2d31eecf416" +
        "83115bae85f5d8bc6c3dbd9e5342979acccf3c2f4f28420b1cb4f8c0b59a19b1" +
        "587aa5e47570da7600cd760a0cf7beaf71c447f3844753fe74fa7ba92ca7d3b5" +
        "5f27538a62e7f7bfb51dce08704796d94c9d56734f119ea44732b50e31cdeb75c1",
      uid: "Bob",
      hid: "03",
      fixedR: "0000aac0541779c8fc45e3e2cb25c12b5d2576b2129ae8bb5ee2cbe5ec9e785c",
      message: "Chinese IBE standard",
      expectedCipherHex:
        "2445471164490618e1ee20528ff1d545b0f14c8bcaa44544f03dab5dac07d8ff" +
        "42ffca97d57cddc05ea405f2e586feb3a6930715532b8000759f13059ed59ac0" +
        "ba672387bcd6de5016a158a52bb2e7fc429197bcab70b25afee37a2b9db9f367" +
        "1b5f5b0e951489682f3e64e1378cdd5da9513b1c",
    }),
    kem: Object.freeze({
      labelZh: "SM9 密钥封装标准向量 (GM/T 0044.4 附录 D)",
      labelEn: "SM9 KEM Vector (GM/T 0044.4 App D)",
      standard: "GM/T 0044.4-2016 Appendix D",
      masterPub:
        "04787ed7b8a51f3ab84e0a66003f32da5c720b17eca7137d39abc66e3c80a892" +
        "ff769de61791e5adc4b9ff85a31354900b202871279a8c49dc3f220f644c57a7b1",
      userPriv:
        "0494736acd2c8c8796cc4785e938301a139a059d3537b6414140b2d31eecf416" +
        "83115bae85f5d8bc6c3dbd9e5342979acccf3c2f4f28420b1cb4f8c0b59a19b1" +
        "587aa5e47570da7600cd760a0cf7beaf71c447f3844753fe74fa7ba92ca7d3b5" +
        "5f27538a62e7f7bfb51dce08704796d94c9d56734f119ea44732b50e31cdeb75c1",
      uid: "Bob",
      hid: "03",
      klen: 32,
      fixedR: "0000aac0541779c8fc45e3e2cb25c12b5d2576b2129ae8bb5ee2cbe5ec9e785c",
      expectedCipherHex:
        "042445471164490618e1ee20528ff1d545b0f14c8bcaa44544f03dab5dac07d8ff" +
        "42ffca97d57cddc05ea405f2e586feb3a6930715532b8000759f13059ed59ac0",
      expectedKeyHex: "58373260f067ec48667c21c144f8bc33cd3049788651ffd5f738003e51df3117",
    }),
    kex: Object.freeze({
      labelZh: "SM9 密钥交换标准向量 (GM/T 0044.3)",
      labelEn: "SM9 Key Exchange Vector (GM/T 0044.3)",
      standard: "GM/T 0044.3-2016",
      masterPub:
        "04787ed7b8a51f3ab84e0a66003f32da5c720b17eca7137d39abc66e3c80a892" +
        "ff769de61791e5adc4b9ff85a31354900b202871279a8c49dc3f220f644c57a7b1",
      privA:
        "0447f10341ea4c54ff88041773f674bdc3940fed0763ba8fc5d5db9b538b1155" +
        "779a1b6272992a84fedd728c065e0664f2daa411045c4f146309e25ea5eeed2c" +
        "83af7fa6ef628f813e16c182d729abef52988185d8e65f9509511e0b8a457707" +
        "6733fb69bee13f5c53ae98111d80d17e7d8697872f1266d5b3e116437830d18691",
      privB:
        "0494736acd2c8c8796cc4785e938301a139a059d3537b6414140b2d31eecf416" +
        "83115bae85f5d8bc6c3dbd9e5342979acccf3c2f4f28420b1cb4f8c0b59a19b1" +
        "587aa5e47570da7600cd760a0cf7beaf71c447f3844753fe74fa7ba92ca7d3b5" +
        "5f27538a62e7f7bfb51dce08704796d94c9d56734f119ea44732b50e31cdeb75c1",
      idA: "Alice",
      idB: "Bob",
      hid: "03",
      klen: 16,
      fixedRA: "00005879dd1d51e175946f23b1b41e93ba31c584ae59a426ec1046a4d03b06c8",
      fixedRB: "00018b98c44bef9f8537fb7d071b2c928b3bc65bd3d69e1eee213564905634fe",
      expectedSkHex: "767d842c5a1a6ee0de604abfa7b0a72a",
      expectedSBHex: "a71a9a6e70611074253d1b87588aa3b76f542fb7ee737daa306f859e1f8c57c5",
      expectedSAHex: "4ec9e8ccd25835abad890484eb9382b8579682e2d1bccfe48ba6b3e62397271c",
    }),
  }),

  rsa: Object.freeze({
    signEnc2048: Object.freeze({
      labelZh: "RSA-2048 验签与 OAEP 示例向量 (RFC 8017)",
      labelEn: "RSA-2048 Sign & OAEP Vector (RFC 8017)",
      standard: "RFC 8017 PKCS#1 v2.2",
      bits: 2048,
      message: "abc",
      eDec: "65537",
      pubPem:
        "-----BEGIN PUBLIC KEY-----\n" +
        "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA1ewp0Eey1NY3FEdfuJ2W\n" +
        "miwfigVHVTjefs3TR3u0rTbA/NDSCJcIO79k6ox0odN8e2+ywlhqIyhpXI3vS5yF\n" +
        "MGk0/dmHFetEDaoLtEDyOO29XJESOu54qF9UuQ2xKYACkH/4SlEjyZvhNwPNCOFa\n" +
        "Pqdkxi3JOzOiD5nDytn/JE67r2+GrDv56T3LpnxAI16PljXh+avFY7JsdEA9k9Th\n" +
        "YKaisi2cYwcdw3IO9nQWcgROZJKAMy4CI/uediWAV7fO/jZBlUO0KnSUfrMXvnCo\n" +
        "wKoM4ZBrkrRMPoKDYW7BwCn9Tz8XGgO/X1z9j1Eva6IrilBR6dIAUCYp0AtTeb92\n" +
        "dwIDAQAB\n" +
        "-----END PUBLIC KEY-----",
      privPem:
        "-----BEGIN PRIVATE KEY-----\n" +
        "MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQDV7CnQR7LU1jcU\n" +
        "R1+4nZaaLB+KBUdVON5+zdNHe7StNsD80NIIlwg7v2TqjHSh03x7b7LCWGojKGlc\n" +
        "je9LnIUwaTT92YcV60QNqgu0QPI47b1ckRI67nioX1S5DbEpgAKQf/hKUSPJm+E3\n" +
        "A80I4Vo+p2TGLck7M6IPmcPK2f8kTruvb4asO/npPcumfEAjXo+WNeH5q8Vjsmx0\n" +
        "QD2T1OFgpqKyLZxjBx3Dcg72dBZyBE5kkoAzLgIj+552JYBXt87+NkGVQ7QqdJR+\n" +
        "sxe+cKjAqgzhkGuStEw+goNhbsHAKf1PPxcaA79fXP2PUS9roiuKUFHp0gBQJinQ\n" +
        "C1N5v3Z3AgMBAAECggEAVMbGu1fusxJBubOfZ5ZsPKUHyrbU0h07b506AbYwoAR2\n" +
        "7roCwoy4IpVy9NC81/Tr/C8D9Kj9RvmY56kIEDrzPYA0E/XE5xbZXWDqSoECfTUa\n" +
        "OjjztI8VGgTNmpimgP/OBF3yk+EcAaXY1uiWtNI55WKJOVCj0uZfbzdMtHM3/bbM\n" +
        "d8p2RXroz8/EEGLptvwZbncmO5FgdMaCauAR2b6Zyz85TwiRSIkk1/YA0NoHq/RX\n" +
        "3c+PTOtD+uMzNXwNaablp0mt8ZfMR4x08qPUGNixnOUVgF7CL0xWw4PDLIb46W17\n" +
        "ZhlWKK2vGoglflc5lSUYARqicl+6DeNFpE3a5Qw5oQKBgQDv/N1qUIKZ9nnfoiWi\n" +
        "Vqojfk1Ia2+8K/T9OGlMO6nJEX+jzIIyIf10mU7AzqxwbNQsFvejbonAZf3/9Gcc\n" +
        "91LJrUpRSI6Fko45oC+O65Uk7msXgtplcSQgE9LBY586re5EoJaA3y6VSxHY62uY\n" +
        "be8iUOc/GEwzLUaVFfP/u0/uGwKBgQDkMhak7yt0RA7p2NIo/3gOJx8o9urQ5Qg8\n" +
        "UdrWwK9gmajS1bj5j4NbzDvmbx1lsfUS8d0g2p3cWppmZTSuJyS42HBmyQEPiADi\n" +
        "bap2IOpQtUel8xKS03kCLah6CMAO2qgtWeIRp/fm2p594OxA9R4HoCGi1erFE8J9\n" +
        "CRGKC7iu1QKBgQDD8zy6nOg2XDjgr5148rhS6MKjeg2uoFmWFGRtuV2FbkNA9C/u\n" +
        "TTCM7syNw3KrDUEkitBCYnQZY23EesNitFKll1fSDKNKTwLP7IpIcPTDReStOsul\n" +
        "/n6XrnfsLbKKkA+3e0PID/MSNUxqSLb+q+yQoWxfaTB2rOYvvtAOo9u8twKBgBsu\n" +
        "FCBlFGnuyU/1MWMMusIEyuNYNbPX89krbsNxg/Ifm0oxhqzC+URv2RqjVX8NaUFu\n" +
        "aYZGQ9NBP26+0z2DEA6sSQcVHfk5m9FcepdDaGVgkj4j66xtX9ZwlcajUCz0wl9U\n" +
        "e2ba+N4YYBRiPAGosID8A8WfcS00I1A9SkeFCeRZAoGBAMVg+ZoKNF3990FLQQOy\n" +
        "aTGpkg69TWPqr1NaAGWhW8lA9Z45H0m5CjzMuAA3m5/NNVwFOVMJTXCKjHtekxIj\n" +
        "Fmsy9iBnd2FX7ok2ihFSduxJBIuxl06WRbAfMV5jHfodenaThhhj5q+gf9rvLaZv\n" +
        "+Mbx3t6uz7dmJkbr6yK9odvm\n" +
        "-----END PRIVATE KEY-----",
      nDec:
        "2700521543833177634483155250667366135062895621160943136120525533" +
        "9865367663685069920145094954759494285537642541708805283756692534" +
        "5082075621246882642429256017262953014575871701563356456321421666" +
        "3926160301837926976642910012654209496168096676206834043831905588" +
        "1269448155308612353995813653545221384886571738609249310993241520" +
        "4220798182374146986475672286057971204143669669595081193961577442" +
        "9156935254581430261119578127653880353705842817851575256554045083" +
        "7029592633592222491740645338154931268538735306993947086197825599" +
        "0855605433163628158418076210462356195902234930130655727195362881" +
        "22193563648962513398908792417403967338103",
      dDec:
        "1070203786203751919111288404570438580646863986340418620494106980" +
        "3118594518535005202649013628408587295481692053241086574449987312" +
        "6058130033950654378277501827675258490540679918717724245595312014" +
        "8854696360213843163974085766035295009452336952781541629711495062" +
        "8627036750075152662739815252603513889989991015688228246125290139" +
        "2133950856000600238776762074833667554262610216066344657838976070" +
        "1012197973160605962276453537419781523567425042400819153452317104" +
        "7473819049588550857085887042547260923574323030302225086119177625" +
        "2051018833282884794205500565853824221863552200408721325489253913" +
        "35518359590836148970068821820451490380193",
      expectedSigSha256Hex:
        "2d70043045ff35ea2dee527c3c60cf6d8dda88641b0317e94f03b6e405f21a17" +
        "49adc09835a2130596f0bb48fc8ce5ae4c43cc0abde631ab4198f97c5611365f" +
        "4ccc9d08b1a8e87109cb302c1c8f1752684a76fc5ed949d01e94c056c75ad240" +
        "eeec1f94bd9f46c910a2852ccff58f4dde04123c51b93701a2dd90bdc3c8cfb5" +
        "8d671fa71ff97914c24cd95213d3c9dbfc1123260b43234eaa37c597e6e5f2eb" +
        "e752a32670457a369368a9ecd7d1806473ce0fdd70688086163bb0d0e8d4c988" +
        "3f5c0f42f7d07cbda4df73b86060a68bdf01843ee79e2117d17eb0a2f44f9a05" +
        "63cce42bba7636750b551867eb5ac82cbd8ff8463bbd6fd669c4c52018377bf0",
    }),
    textbookDemo: Object.freeze({
      labelZh: "RSA 教学素数示例 (p=61, q=53, e=17)",
      labelEn: "RSA Compact Demo (p=61, q=53, e=17)",
      standard: "Textbook RSA",
      p: "61",
      q: "53",
      e: "17",
      n: "3233",
      d: "2753",
      messageDec: "65",
      expectedCipherDec: "2790",
    }),
  }),

  ecdsa: Object.freeze({
    p256: Object.freeze({
      labelZh: "ECDSA P-256 RFC 6979 标准向量 (\"sample\")",
      labelEn: "ECDSA P-256 RFC 6979 Vector (\"sample\")",
      standard: "RFC 6979 Appendix A.2.5",
      curve: "p256",
      hash: "sha256",
      kMode: "rfc6979",
      privHex: "c9afa9d845ba75166b5c215767b1d6934e50c3db36e89b127b8a622b120f6721",
      pubUncompressedHex:
        "0460fed4ba255a9d31c961eb74c6356d68c049b8923b61fa6ce669622e60f29f" +
        "b67903fe1008b8bc99a41ae9e95628bc64f2f1b20c2d7e9f5177a3c294d4462299",
      message: "sample",
      expectedDerHex:
        "3046022100efd48b2aacb6a8fd1140dd9cd45e81d69d2c877b56aaf991c34d0ea84eaf3716" +
        "022100f7cb1c942d657c41d436c7a1b6e29f65f3e900dbb9aff4064dc4ab2f843acda8",
    }),
    ed25519: Object.freeze({
      labelZh: "Ed25519 空消息向量 (RFC 8032 §7.1 TV1)",
      labelEn: "Ed25519 Empty-Message Vector (RFC 8032 §7.1 TV1)",
      standard: "RFC 8032 Section 7.1 Test Vector 1",
      privHex: "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60",
      pubHex: "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a",
      message: "",
      expectedSigHex:
        "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e06522490155" +
        "5fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b",
    }),
  }),

  classicDh: Object.freeze({
    modp2048: Object.freeze({
      labelZh: "RFC 3526 Group 14 (2048-bit MODP) 协商向量",
      labelEn: "RFC 3526 Group 14 (2048-bit MODP) Vector",
      standard: "RFC 3526 Section 3 (2048-bit MODP)",
      group: "modp2048",
      privA: "0x123456789abcdef1",
      privB: "0xfedcba9876543210",
      pubA:
        "2f27c79d6a2928a1c5d789f429881b045f340dd2db36c9ad40677295918b7a36" +
        "815b0073a8de49f039d493817a3f9ae671293e3f87d162914bb85465d5fff0e4" +
        "c7ad9b4a4edde3249a9b3637a52eec1f7accf299f7b47bb1013848992ea23551" +
        "6285b801e1c0c228c0e6b719ea60a02e2a8642b329102c525c0a8c0d4324b020" +
        "01bb7e89da8faf9c0ee7c24210785bb04e9d96da9cb4d2f90e47e8bd0bb81569" +
        "21edd6e0e04a86c7b166f748d3c66d7a2ecc50318c7774c915e3fed1dfe6f436" +
        "77f365a2087d4a7538dbb7c8380eb74c8b814e0f0976ec60abfa447f8980c5a5" +
        "5999370dd38672729f3d538d1e8da6f283d72a4a69aa59b36ce7a37e2cc3a95c",
      pubB:
        "6ae52f88a1d841c7033f736932d4ed1a26b48d324e4ef4d2ee4502c6fe80822e" +
        "58a9474122f8b80474ab71269a27d26ccbba3c0e496ef2ca6ba4e28af12e947e" +
        "5d445f5ca9bce01a7b705bdb22871e195abd77754e8857045cc37eed8ab2ef71" +
        "421724ba799b8cd9226ea9bd6440b10798cb9244d351f00a32f8f709ab91a9e9" +
        "5cefffa4f81cfc2551c724b2b29763601ad78c30d6c52d5c66dec1c238cfd59f" +
        "6999a96c04e4756b64830d00fa51dd89ff441fdd15460a8ea237ac80d14f17d3" +
        "ff6892a0e91588457ebfccbbd3ec17153b2ad5139d40d14eab4f2bb34795ac0a" +
        "f38370f667536059eb782c0c51730e4e383dd9ce0393c0c4e8fa62064acc6b03",
      expectedSharedHex:
        "f9352f1ee3baaf7f0d0e7aaf1de5d383fdbdfe459fc520f6bf43039b820d1fe4" +
        "ba38aabd5fbec7edfbe8c4fc50f6a80eda5a94f3465b5a7be42d0968cc0ef0b5" +
        "854ca1b1e4b89c4350ff2187cd781a0aef911091113904eaecc6c6f77657c612" +
        "50b8fcfbd15d8ea46440822a68240f142b801e4dbb6cabc038c615bb85ea789f" +
        "1e4f0be39397ae3b9042889b97a4e467b49df5d689ec8264dd6da752f20f8924" +
        "cef5836501d1cf6ac7352034a7a186e7b1cbd608e32a986c16dbbe3c8fad9764" +
        "c28a1c66df19106aac96837bfe4e430531a093c4a868c076bc649ff2115302f0" +
        "7397b3b385d465acaf2d374d0d614831af849dfa8225e6c6b30244f802eca7bf",
    }),
    customDemo: Object.freeze({
      labelZh: "DH 自定义小素数教学向量 (p=23, g=5)",
      labelEn: "DH Small Demo Vector (p=23, g=5)",
      standard: "Textbook Finite-Field DH",
      group: "custom",
      p: "23",
      g: "5",
      privA: "6",
      privB: "15",
      pubA: "8",
      pubB: "19",
      expectedShared: "2",
    }),
  }),
});

/**
 * Flat verifiable list of official GM standard test vectors for direct op verification.
 * Every entry matches the live registered op parameter contract (`op.encode` / `op.decode` / `op.run`).
 */
export const GM_STANDARD_VECTOR_LIST = Object.freeze([
  Object.freeze({
    id: "sm3_a1",
    name: "SM3 杂凑 \"abc\"",
    nameEn: "SM3 Hash \"abc\"",
    standard: GM_STANDARD_VECTORS.sm3.abc.standard,
    opId: "sm3",
    dir: "run",
    input: GM_STANDARD_VECTORS.sm3.abc.message,
    params: Object.freeze({ length: 256, rounds: 64 }),
    expected: GM_STANDARD_VECTORS.sm3.abc.expectedHex,
  }),
  Object.freeze({
    id: "sm3_a2",
    name: "SM3 杂凑 64B \"abcd\"*16",
    nameEn: "SM3 Hash 64B \"abcd\"*16",
    standard: GM_STANDARD_VECTORS.sm3.abcd64.standard,
    opId: "sm3",
    dir: "run",
    input: GM_STANDARD_VECTORS.sm3.abcd64.message,
    params: Object.freeze({ length: 256, rounds: 64 }),
    expected: GM_STANDARD_VECTORS.sm3.abcd64.expectedHex,
  }),
  Object.freeze({
    id: "sm4_ecb",
    name: "SM4-ECB 单块加密",
    nameEn: "SM4-ECB Single Block",
    standard: GM_STANDARD_VECTORS.sm4.ecb.standard,
    opId: "sm4",
    dir: "encode",
    input: GM_STANDARD_VECTORS.sm4.ecb.plaintextHex,
    inputEnc: "hex",
    params: Object.freeze({
      mode: "ECB",
      padding: "none",
      key: GM_STANDARD_VECTORS.sm4.ecb.key,
      keyEnc: "hex",
      outEnc: "hex",
    }),
    expected: GM_STANDARD_VECTORS.sm4.ecb.expectedCipherHex,
  }),
  Object.freeze({
    id: "sm4_cbc",
    name: "SM4-CBC 双块加密",
    nameEn: "SM4-CBC 2-Block",
    standard: GM_STANDARD_VECTORS.sm4.cbc.standard,
    opId: "sm4",
    dir: "encode",
    input: GM_STANDARD_VECTORS.sm4.cbc.plaintextHex,
    inputEnc: "hex",
    params: Object.freeze({
      mode: "CBC",
      padding: "none",
      key: GM_STANDARD_VECTORS.sm4.cbc.key,
      keyEnc: "hex",
      iv: GM_STANDARD_VECTORS.sm4.cbc.iv,
      ivEnc: "hex",
      outEnc: "hex",
    }),
    expected: GM_STANDARD_VECTORS.sm4.cbc.expectedCipherHex,
  }),
  Object.freeze({
    id: "sm4_gcm",
    name: "SM4-GCM 认证加密",
    nameEn: "SM4-GCM AEAD",
    standard: GM_STANDARD_VECTORS.sm4.gcm.standard,
    opId: "sm4",
    dir: "encode",
    input: GM_STANDARD_VECTORS.sm4.gcm.plaintextHex,
    inputEnc: "hex",
    params: Object.freeze({
      mode: "GCM",
      padding: "none",
      key: GM_STANDARD_VECTORS.sm4.gcm.key,
      keyEnc: "hex",
      iv: GM_STANDARD_VECTORS.sm4.gcm.iv,
      ivEnc: "hex",
      aad: GM_STANDARD_VECTORS.sm4.gcm.aad,
      aadEnc: "hex",
      tagLen: "128",
      includeIv: "off",
      outEnc: "hex",
    }),
    expected: GM_STANDARD_VECTORS.sm4.gcm.expectedCipherHex,
  }),
  Object.freeze({
    id: "sm4_ccm",
    name: "SM4-CCM 认证加密",
    nameEn: "SM4-CCM AEAD",
    standard: GM_STANDARD_VECTORS.sm4.ccm.standard,
    opId: "sm4",
    dir: "encode",
    input: GM_STANDARD_VECTORS.sm4.ccm.plaintextHex,
    inputEnc: "hex",
    params: Object.freeze({
      mode: "CCM",
      padding: "none",
      key: GM_STANDARD_VECTORS.sm4.ccm.key,
      keyEnc: "hex",
      iv: GM_STANDARD_VECTORS.sm4.ccm.iv,
      ivEnc: "hex",
      aad: GM_STANDARD_VECTORS.sm4.ccm.aad,
      aadEnc: "hex",
      tagLen: "128",
      includeIv: "off",
      outEnc: "hex",
    }),
    expected: GM_STANDARD_VECTORS.sm4.ccm.expectedCipherHex,
  }),
  Object.freeze({
    id: "zuc_128",
    name: "ZUC-128 密钥流",
    nameEn: "ZUC-128 Keystream",
    standard: GM_STANDARD_VECTORS.zuc.zuc128.standard,
    opId: "zuc",
    dir: "encode",
    input: GM_STANDARD_VECTORS.zuc.zuc128.plaintextHex,
    inputEnc: "hex",
    params: Object.freeze({
      key: GM_STANDARD_VECTORS.zuc.zuc128.key,
      iv: GM_STANDARD_VECTORS.zuc.zuc128.iv,
      outEnc: "hex",
    }),
    expected: GM_STANDARD_VECTORS.zuc.zuc128.expectedKeystreamHex,
  }),
  Object.freeze({
    id: "zuc_eea3",
    name: "128-EEA3 机密性加密",
    nameEn: "128-EEA3 Confidentiality",
    standard: GM_STANDARD_VECTORS.zuc.eea3.standard,
    opId: "zucEea3",
    dir: "encode",
    input: GM_STANDARD_VECTORS.zuc.eea3.plaintextHex,
    inputEnc: "hex",
    params: Object.freeze({
      key: GM_STANDARD_VECTORS.zuc.eea3.key,
      count: GM_STANDARD_VECTORS.zuc.eea3.count,
      bearer: GM_STANDARD_VECTORS.zuc.eea3.bearer,
      direction: GM_STANDARD_VECTORS.zuc.eea3.direction,
      bitLength: GM_STANDARD_VECTORS.zuc.eea3.bitLength,
      inEnc: "hex",
      outEnc: "hex",
    }),
    expected: GM_STANDARD_VECTORS.zuc.eea3.expectedCipherHex,
  }),
  Object.freeze({
    id: "zuc_eia3",
    name: "128-EIA3 完整性认证码",
    nameEn: "128-EIA3 Integrity MAC",
    standard: GM_STANDARD_VECTORS.zuc.eia3.standard,
    opId: "zucEia3",
    dir: "run",
    input: GM_STANDARD_VECTORS.zuc.eia3.messageHex,
    inputEnc: "hex",
    params: Object.freeze({
      mode: "mac",
      key: GM_STANDARD_VECTORS.zuc.eia3.key,
      count: GM_STANDARD_VECTORS.zuc.eia3.count,
      bearer: GM_STANDARD_VECTORS.zuc.eia3.bearer,
      direction: GM_STANDARD_VECTORS.zuc.eia3.direction,
      bitLength: GM_STANDARD_VECTORS.zuc.eia3.bitLength,
      expectedMac: "",
      inEnc: "hex",
    }),
    expected: GM_STANDARD_VECTORS.zuc.eia3.expectedMacHex,
  }),
  Object.freeze({
    id: "zuc_256",
    name: "ZUC-256 密钥流",
    nameEn: "ZUC-256 Keystream",
    standard: GM_STANDARD_VECTORS.zuc.zuc256.standard,
    opId: "zuc256",
    dir: "encode",
    input: GM_STANDARD_VECTORS.zuc.zuc256.plaintextHex,
    inputEnc: "hex",
    params: Object.freeze({
      key: GM_STANDARD_VECTORS.zuc.zuc256.key,
      iv: GM_STANDARD_VECTORS.zuc.zuc256.iv,
      bitLength: GM_STANDARD_VECTORS.zuc.zuc256.bitLength,
      inEnc: "hex",
      outEnc: "hex",
    }),
    expected: GM_STANDARD_VECTORS.zuc.zuc256.expectedKeystreamHex,
  }),
  Object.freeze({
    id: "zuc_256_mac",
    name: "ZUC-256-MAC-128 认证标签",
    nameEn: "ZUC-256-MAC-128 Tag",
    standard: GM_STANDARD_VECTORS.zuc.zuc256Mac.standard,
    opId: "zuc256Mac",
    dir: "run",
    input: GM_STANDARD_VECTORS.zuc.zuc256Mac.messageHex,
    inputEnc: "hex",
    params: Object.freeze({
      mode: "mac",
      key: GM_STANDARD_VECTORS.zuc.zuc256Mac.key,
      iv: GM_STANDARD_VECTORS.zuc.zuc256Mac.iv,
      tagBits: "128",
      bitLength: GM_STANDARD_VECTORS.zuc.zuc256Mac.bitLength,
      expectedTag: "",
      inEnc: "hex",
    }),
    expected: GM_STANDARD_VECTORS.zuc.zuc256Mac.expectedTagHex,
  }),
  Object.freeze({
    id: "zuc_gxm",
    name: "ZUC-GXM 认证加密",
    nameEn: "ZUC-GXM AEAD",
    standard: GM_STANDARD_VECTORS.zuc.zucGxm.standard,
    opId: "zucGxm",
    dir: "encode",
    input: GM_STANDARD_VECTORS.zuc.zucGxm.plaintextHex,
    inputEnc: "hex",
    params: Object.freeze({
      key: GM_STANDARD_VECTORS.zuc.zucGxm.key,
      iv: GM_STANDARD_VECTORS.zuc.zucGxm.iv,
      h: GM_STANDARD_VECTORS.zuc.zucGxm.h,
      aad: GM_STANDARD_VECTORS.zuc.zucGxm.aad,
      tagBits: GM_STANDARD_VECTORS.zuc.zucGxm.tagBits,
    }),
    expected: GM_STANDARD_VECTORS.zuc.zucGxm.expectedCipherHex + GM_STANDARD_VECTORS.zuc.zucGxm.expectedTagHex,
  }),
  Object.freeze({
    id: "zuc_mur",
    name: "ZUC-MUR 认证加密",
    nameEn: "ZUC-MUR AEAD",
    standard: GM_STANDARD_VECTORS.zuc.zucMur.standard,
    opId: "zucMur",
    dir: "encode",
    input: GM_STANDARD_VECTORS.zuc.zucMur.plaintextHex,
    inputEnc: "hex",
    params: Object.freeze({
      key: GM_STANDARD_VECTORS.zuc.zucMur.key,
      key2: GM_STANDARD_VECTORS.zuc.zucMur.key2,
      iv: GM_STANDARD_VECTORS.zuc.zucMur.iv,
      h: GM_STANDARD_VECTORS.zuc.zucMur.h,
      aad: GM_STANDARD_VECTORS.zuc.zucMur.aad,
      tagBits: GM_STANDARD_VECTORS.zuc.zucMur.tagBits,
    }),
    expected: GM_STANDARD_VECTORS.zuc.zucMur.expectedCipherHex + GM_STANDARD_VECTORS.zuc.zucMur.expectedTagHex,
  }),
  Object.freeze({
    id: "sm2_sign",
    name: "SM2 数字签名验签",
    nameEn: "SM2 Signature Verify",
    standard: GM_STANDARD_VECTORS.sm2.sign.standard,
    opId: "sm2Verify",
    dir: "run",
    input: GM_STANDARD_VECTORS.sm2.sign.message,
    params: Object.freeze({
      pubX: GM_STANDARD_VECTORS.sm2.sign.pubX,
      pubY: GM_STANDARD_VECTORS.sm2.sign.pubY,
      ida: GM_STANDARD_VECTORS.sm2.sign.ida,
      r: GM_STANDARD_VECTORS.sm2.sign.expectedR,
      s: GM_STANDARD_VECTORS.sm2.sign.expectedS,
      dataEnc: "utf8",
    }),
    expected: "✓ 签名有效",
  }),
  Object.freeze({
    id: "sm2_enc",
    name: "SM2 公钥加密解密核验",
    nameEn: "SM2 Cipher Decrypt Verify",
    standard: GM_STANDARD_VECTORS.sm2.encrypt.standard,
    opId: "sm2Cipher",
    dir: "decode",
    input: GM_STANDARD_VECTORS.sm2.encrypt.expectedCipherHex,
    inputEnc: "hex",
    params: Object.freeze({
      privKey: GM_STANDARD_VECTORS.sm2.encrypt.privKey,
      format: GM_STANDARD_VECTORS.sm2.encrypt.format,
      c1Encoding: "04",
    }),
    expected: GM_STANDARD_VECTORS.sm2.encrypt.message,
  }),
  Object.freeze({
    id: "sm9_sign",
    name: "SM9 标识签名",
    nameEn: "SM9 IBS Signature",
    standard: GM_STANDARD_VECTORS.sm9.sign.standard,
    opId: "sm9Sign",
    dir: "run",
    input: GM_STANDARD_VECTORS.sm9.sign.message,
    params: Object.freeze({
      masterPub: GM_STANDARD_VECTORS.sm9.sign.masterPub,
      userPriv: GM_STANDARD_VECTORS.sm9.sign.userPriv,
      fixedR: GM_STANDARD_VECTORS.sm9.sign.fixedR,
      dataEnc: "utf8",
    }),
    expected: GM_STANDARD_VECTORS.sm9.sign.expectedH + GM_STANDARD_VECTORS.sm9.sign.expectedS,
  }),
  Object.freeze({
    id: "sm9_enc",
    name: "SM9 标识加密",
    nameEn: "SM9 IBE Encryption",
    standard: GM_STANDARD_VECTORS.sm9.encrypt.standard,
    opId: "sm9Cipher",
    dir: "encode",
    input: GM_STANDARD_VECTORS.sm9.encrypt.message,
    params: Object.freeze({
      masterPub: GM_STANDARD_VECTORS.sm9.encrypt.masterPub,
      uid: GM_STANDARD_VECTORS.sm9.encrypt.uid,
      hid: GM_STANDARD_VECTORS.sm9.encrypt.hid,
      fixedR: GM_STANDARD_VECTORS.sm9.encrypt.fixedR,
      dataEnc: "utf8",
      outEnc: "hex",
    }),
    expected: GM_STANDARD_VECTORS.sm9.encrypt.expectedCipherHex,
  }),
]);

// ============================================================
// 2. X.509 Certificate & SPKI Public-Key Extractor
// ============================================================

function coerceKeyOrCertInput(raw) {
  if (raw == null) return "";
  if (raw instanceof ArrayBuffer) {
    return coerceKeyOrCertInput(new Uint8Array(raw));
  }
  if (ArrayBuffer.isView(raw)) {
    const u8 = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
    // Decode UTF-8 when binary buffer actually carries PEM/JWK text.
    const headLen = Math.min(u8.length, 64);
    let head = "";
    for (let i = 0; i < headLen; i++) head += String.fromCharCode(u8[i]);
    if (/-----BEGIN\s+/i.test(head) || /^\s*\{/.test(head)) {
      return TD_UTF8.decode(u8);
    }
    return u8;
  }
  return String(raw);
}

/**
 * Extract normalized public key parameters from PEM/DER X.509 certificate,
 * SPKI/PKCS#1 public key PEM/DER, or JWK.
 * Pure JS, zero DOM imports.
 */
export function extractPublicKeyFromCert(inputBytesOrPem) {
  try {
    const norm = coerceKeyOrCertInput(inputBytesOrPem);
    const isEmpty = norm instanceof Uint8Array ? norm.length === 0 : !String(norm).trim();
    if (isEmpty) {
      return { ok: false, error: "输入为空：请上传 .cer/.crt/.pem/.der 证书或粘贴 PEM/DER 公钥" };
    }

    const parsed = parseAnyKey(norm);
    const spki = convertKeyFormat(norm, "pem", { keyStructure: "spki" });

    let isCertificate = Boolean(parsed.srcFormat && parsed.srcFormat.includes("cert"));
    let subject = "";
    let issuer = "";
    let serialHex = "";
    try {
      const certs = loadCertificates(norm, "certificate");
      if (certs && certs.length) {
        isCertificate = true;
        subject = certs[0].subject?.text || "";
        issuer = certs[0].issuer?.text || "";
        serialHex = certs[0].serialHex || "";
      }
    } catch {
      // Bare SPKI/PKCS#1 keys do not carry certificate metadata; keep subject/issuer empty.
    }

    if (parsed.kty === "RSA") {
      const bitLength = parsed.n.toString(2).length;
      const modBytes = Math.ceil(bitLength / 8);
      const derInfo = convertKeyFormat(norm, "der_hex", { keyStructure: "spki" });
      return {
        ok: true,
        isCertificate,
        alg: "rsa",
        curve: "",
        subject,
        issuer,
        serialHex,
        publicKeyPem: spki.output,
        publicKeyHex: derInfo.output,
        compressedHex: "",
        xHex: "",
        yHex: "",
        modulusHex: bigintToPadHex(parsed.n, modBytes),
        modulusDec: parsed.n.toString(10),
        exponentHex: bigintToPadHex(parsed.e, Math.max(1, Math.ceil(parsed.e.toString(16).length / 2))),
        exponentDec: parsed.e.toString(10),
        bitLength,
      };
    }

    if (parsed.kty === "EC") {
      const rawInfo = convertKeyFormat(norm, "raw_hex", { keyStructure: "spki" });
      const curveKey = parsed.curve.key;
      const bitLength = curveKey === "p521" ? 521 : curveKey === "p384" ? 384 : 256;
      const coordBytes = Math.ceil(bitLength / 8);
      const xHex = bigintToPadHex(parsed.x, coordBytes);
      const yHex = bigintToPadHex(parsed.y, coordBytes);
      const compressedHex = ((parsed.y & 1n) === 0n ? "02" : "03") + xHex;
      const alg = curveKey === "sm2p256v1" ? "sm2" : "ecdsa";
      return {
        ok: true,
        isCertificate,
        alg,
        curve: curveKey,
        subject,
        issuer,
        serialHex,
        publicKeyPem: spki.output,
        publicKeyHex: rawInfo.output,
        compressedHex,
        xHex,
        yHex,
        modulusHex: "",
        modulusDec: "",
        exponentHex: "",
        exponentDec: "",
        bitLength,
      };
    }

    if (parsed.kty === "OKP") {
      const pubHex = bytesToHex(parsed.xBytes);
      return {
        ok: true,
        isCertificate,
        alg: parsed.crv.toLowerCase(),
        curve: parsed.crv,
        subject,
        issuer,
        serialHex,
        publicKeyPem: spki.output,
        publicKeyHex: pubHex,
        compressedHex: pubHex,
        xHex: "",
        yHex: "",
        modulusHex: "",
        modulusDec: "",
        exponentHex: "",
        exponentDec: "",
        bitLength: 256,
      };
    }

    return { ok: false, error: `不支持的公钥类型：${parsed.kty}` };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

// ============================================================
// 3. SM3withRSA EMSA-PKCS1-v1_5 Helper (GB/T / OpenSSL Interop)
// ============================================================

export const SM3_DIGEST_INFO_OIDS = Object.freeze({
  gmt_sm3: Object.freeze({
    id: "gmt_sm3",
    oid: "1.2.156.10197.1.401",
    label: "1.2.156.10197.1.401 (GM/T SM3 DigestInfo)",
    prefixHex: "3030300c06082a811ccf5501831105000420",
  }),
  openssl_sm3rsa: Object.freeze({
    id: "openssl_sm3rsa",
    oid: "1.2.156.10197.1.504",
    label: "1.2.156.10197.1.504 (OpenSSL dgst -sm3 DigestInfo)",
    prefixHex: "3030300c06082a811ccf5501837805000420",
  }),
});

function resolveRsaPrivateKey(privPem, n, d) {
  if (privPem) {
    const parsed = parseAnyKey(privPem);
    if (!parsed || parsed.kty !== "RSA" || !parsed.isPrivate || !parsed.d) {
      throw new Error("SM3withRSA: 提供的 PEM/DER 不是有效的 RSA 私钥");
    }
    return parsed;
  }
  return { n: BigInt(n), d: BigInt(d) };
}

function resolveRsaPublicKey(pubPem, n, e) {
  if (pubPem) {
    const parsed = parseAnyKey(pubPem);
    if (!parsed || parsed.kty !== "RSA" || !parsed.n || !parsed.e) {
      throw new Error("SM3withRSA: 提供的证书或公钥不是有效的 RSA 公钥");
    }
    return parsed;
  }
  return { n: BigInt(n), e: BigInt(e) };
}

export function rsaSm3Sign({ msgBytes, privPem, n, d, oidVariant = "gmt_sm3" }) {
  assertSmModuleReadySync("sm3");
  const key = resolveRsaPrivateKey(privPem, n, d);
  if (key.n < 3n || key.d <= 0n || key.d >= key.n) {
    throw new Error("SM3withRSA: RSA 私钥参数 n/d 非法");
  }
  const spec = SM3_DIGEST_INFO_OIDS[oidVariant] || SM3_DIGEST_INFO_OIDS.gmt_sm3;
  const modBits = key.n.toString(2).length;
  const k = Math.ceil(modBits / 8);
  const mHash = sm3Bytes(msgBytes instanceof Uint8Array ? msgBytes : TE.encode(String(msgBytes ?? "")));
  const prefix = hexToBytes(spec.prefixHex, "DigestInfo");
  const tLen = prefix.length + mHash.length;
  if (k < tLen + 11) {
    throw new Error(`RSA 模数过短：${modBits} 位无法容纳 SM3 DigestInfo (需要至少 ${(tLen + 11) * 8} 位)`);
  }
  const em = new Uint8Array(k);
  const psLen = k - tLen - 3;
  em[0] = 0x00;
  em[1] = 0x01;
  em.fill(0xff, 2, 2 + psLen);
  em[2 + psLen] = 0x00;
  em.set(prefix, 3 + psLen);
  em.set(mHash, 3 + psLen + prefix.length);

  const m = bytesToBigint(em);
  const sigInt = key.p && key.q && key.dp && key.dq && key.qinv
    ? modPowCrt(m, key.d, key.n, key.p, key.q, key.dp, key.dq, key.qinv)
    : modPow(m, key.d, key.n);
  const sig = bigintToFixedBytes(sigInt, k, "SM3withRSA signature");
  return {
    oid: spec.oid,
    mHashHex: bytesToHex(mHash),
    sigHex: bytesToHex(sig),
    sigBytes: sig,
    emLen: k,
    modBits,
  };
}

export function rsaSm3Verify({ msgBytes, sigHex, pubPem, n, e = 65537n }) {
  assertSmModuleReadySync("sm3");
  const key = resolveRsaPublicKey(pubPem, n, e);
  if (key.n < 3n || key.e <= 1n || key.e >= key.n) {
    throw new Error("SM3withRSA: RSA 公钥参数 n/e 非法");
  }
  const modBits = key.n.toString(2).length;
  const k = Math.ceil(modBits / 8);
  const sigBytes = hexToBytes(sigHex, "签名");
  if (sigBytes.length !== k) {
    return { ok: false, reason: `签名字节数 ${sigBytes.length} 与模数字节数 ${k} 不符`, mHashHex: "" };
  }
  const s = bytesToBigint(sigBytes);
  if (s <= 0n || s >= key.n) {
    return { ok: false, reason: "签名整数不在 [1, n-1] 内", mHashHex: "" };
  }
  const em = bigintToFixedBytes(modPow(s, key.e, key.n), k, "EM");
  const mHash = sm3Bytes(msgBytes instanceof Uint8Array ? msgBytes : TE.encode(String(msgBytes ?? "")));
  const mHashHex = bytesToHex(mHash);

  for (const variant of Object.values(SM3_DIGEST_INFO_OIDS)) {
    const prefix = hexToBytes(variant.prefixHex, "DigestInfo");
    const tLen = prefix.length + mHash.length;
    if (k < tLen + 11) continue;
    const expected = new Uint8Array(k);
    const psLen = k - tLen - 3;
    expected[0] = 0x00;
    expected[1] = 0x01;
    expected.fill(0xff, 2, 2 + psLen);
    expected[2 + psLen] = 0x00;
    expected.set(prefix, 3 + psLen);
    expected.set(mHash, 3 + psLen + prefix.length);
    let diff = 0;
    for (let i = 0; i < k; i++) diff |= em[i] ^ expected[i];
    if (diff === 0) {
      return {
        ok: true,
        matchedOid: variant.oid,
        matchedLabel: variant.label,
        mHashHex,
        emHex: bytesToHex(em),
        reason: `EMSA-PKCS1-v1_5 SM3 校验通过 (DigestInfo OID ${variant.oid})`,
      };
    }
  }
  return {
    ok: false,
    matchedOid: null,
    mHashHex,
    emHex: bytesToHex(em),
    reason: "恢复的 EM 与 SM3 (1.2.156.10197.1.401 / .504) DigestInfo 期望序列不匹配",
  };
}

// ============================================================
// 4. Structured Offline GM Topic Guides (Maps directly to getEdu)
// ============================================================

export const GM_TOPIC_GUIDES = Object.freeze([
  Object.freeze({
    id: "sm2",
    titleZh: "SM2 椭圆曲线体系",
    titleEn: "SM2 Elliptic Curve Suite",
    standards: Object.freeze(["GB/T 32918-2016", "GM/T 0003-2012", "GM/T 0009-2023"]),
    summaryZh: "覆盖 sm2p256v1 曲线参数、私钥域 [1, n-2]、ZA/e 预处理、数字签名、两方协同签名、C1C3C2/C1C2C3 加解密、密钥交换及常见弱点。",
    summaryEn: "Covers sm2p256v1 curve constants, [1, n-2] key range, ZA/e pre-hashing, ECDSA-like signatures, 2-party co-signing, C1C3C2/C1C2C3 encryption, KEX, and nonce pitfalls.",
    chapterIds: Object.freeze(getChaptersForTopic("sm2").map((c) => c.id)),
    opIds: Object.freeze([
      "sm2KeyGen", "sm2ZeCalc", "sm2Sign", "sm2Verify", "sm2CoopSign",
      "sm2Cipher", "sm2KeyExchange", "sm2KnownPlaintext", "sm2NonceRecover", "sm2LeakedK",
    ]),
  }),
  Object.freeze({
    id: "sm3",
    titleZh: "SM3 密码杂凑算法",
    titleEn: "SM3 Cryptographic Hash",
    standards: Object.freeze(["GB/T 32905-2016", "GM/T 0004-2012"]),
    summaryZh: "256 位 Merkle-Damgard 压缩函数（64 轮迭代、布尔函数与消息扩展）、长度扩展攻击及已知明文哈希比对。",
    summaryEn: "256-bit Merkle-Damgard compression function with 64 rounds, length-extension analysis, and known-plaintext hash matching.",
    chapterIds: Object.freeze(getChaptersForTopic("sm3").map((c) => c.id)),
    opIds: Object.freeze(["sm3", "sm3LengthExtension", "hashGuess"]),
  }),
  Object.freeze({
    id: "sm4",
    titleZh: "SM4 分组密码与工作模式",
    titleEn: "SM4 Block Cipher & Modes",
    standards: Object.freeze(["GB/T 32907-2016", "GB/T 17964-2021", "RFC 8998"]),
    summaryZh: "128 位分组与 32 轮非线性迭代结构、逐轮过程追踪、ECB/CBC/CFB/OFB/CTR/GCM/CCM 工作模式、标准填充与模式攻击面。",
    summaryEn: "128-bit block cipher with 32-round S-box Feistel structure, step trace inspection, ECB/CBC/CFB/OFB/CTR/GCM/CCM modes, padding schemes, and oracle/IV flaws.",
    chapterIds: Object.freeze(getChaptersForTopic("sm4").map((c) => c.id)),
    opIds: Object.freeze([
      "sm4", "cipherStepTrace", "sm4EcbCodebook", "sm4CbcBitflip",
      "sm4CtrReuse", "sm4GcmForgery", "dataPadding",
    ]),
  }),
  Object.freeze({
    id: "zuc",
    titleZh: "ZUC 祖冲之流密码家族",
    titleEn: "ZUC Stream, Integrity & AEAD Suite",
    standards: Object.freeze(["GB/T 33133.1-2016", "3GPP TS 35.221/35.222", "ZUC-256 v1.1", "GM/T 0001.4-2024"]),
    summaryZh: "16 级 LFSR、比特重组与非线性函数 F，覆盖 ZUC-128、128-EEA3/128-EIA3、ZUC-256/ZUC-256-MAC（32/64/128 位认证标签）及 GM/T 0001.4 ZUC-GXM / ZUC-MUR 鉴别式加密。",
    summaryEn: "16-stage prime-field LFSR, bit reconstruction, and nonlinear F-box spanning ZUC-128, 128-EEA3/128-EIA3, ZUC-256/ZUC-256-MAC (32/64/128-bit), and GM/T 0001.4 ZUC-GXM/ZUC-MUR AEAD.",
    chapterIds: Object.freeze(getChaptersForTopic("zuc").map((c) => c.id)),
    opIds: Object.freeze(["zuc", "zucEea3", "zucEia3", "zuc256", "zuc256Mac", "zucGxm", "zucMur", "zucNonceReuse"]),
  }),
  Object.freeze({
    id: "sm9",
    titleZh: "SM9 标识密码算法",
    titleEn: "SM9 Identity-Based Cryptography",
    standards: Object.freeze(["GB/T 38635-2020", "GM/T 0044-2016"]),
    summaryZh: "256 位 BN 曲线与双线性对内核：无证书 KGC 主私钥/用户私钥派生、标识签名、标识加密、KEM 封装与两方密钥交换。",
    summaryEn: "256-bit BN curve R-ate pairing identity-based cryptosystem: KGC key derivation, IBS signatures, IBE encryption, KEM, and key agreement.",
    chapterIds: Object.freeze(getChaptersForTopic("sm9").map((c) => c.id)),
    opIds: Object.freeze(["sm9KeyGen", "sm9Sign", "sm9Verify", "sm9Cipher", "sm9KeyEncaps", "sm9KeyExchange"]),
  }),
  Object.freeze({
    id: "seal",
    titleZh: "OFD / PDF 电子签章规范",
    titleEn: "OFD / PDF Electronic Seals",
    standards: Object.freeze(["GM/T 0031-2025", "GB/T 38540-2020", "ISO 32000"]),
    summaryZh: "OFD 电子印章（SESeal / SES_Signature v1 & v4）与 PDF ByteRange CMS 验签、摘要校对及印章图像提取。",
    summaryEn: "Verification of GM/T 0031 v1 & GB/T 38540 v4 OFD seals and PDF ByteRange CMS signatures with seal image extraction.",
    chapterIds: Object.freeze(getChaptersForTopic("seal").map((c) => c.id)),
    opIds: Object.freeze(["ofdSealVerify"]),
  }),
  Object.freeze({
    id: "pki",
    titleZh: "X.509 证书、ASN.1、OCSP、CMS 与时间戳",
    titleEn: "PKI Certificates, ASN.1, OCSP, CMS & TSA",
    standards: Object.freeze(["GM/T 0015-2023", "GM/T 0010-2023", "GM/T 0033-2023", "ITU-T X.690", "RFC 5280", "RFC 6960"]),
    summaryZh: "ASN.1/DER TLV 结构解析、国密双证/X.509 合规检查、证书链验签、CRL/OCSP 撤销核验、PKCS#7 数字信封、发证换钥与 RFC 3161 时间戳。",
    summaryEn: "ASN.1/DER TLV decoding, RFC 5280 / GM/T 0015 compliance checks, chain verification, CRL/OCSP revocation, CMS containers, cert issuance, and TSA tokens.",
    chapterIds: Object.freeze(getChaptersForTopic("pki").map((c) => c.id)),
    opIds: Object.freeze([
      "asn1Parse", "x509Parse", "x509Verify", "certComplianceCheck", "ocspParse",
      "certRevocationCheck", "certIssue", "certReplace", "cmsSignEnvelope",
      "cmsVerify", "timestampTokenParse",
    ]),
  }),
  Object.freeze({
    id: "random",
    titleZh: "GM/T 0005 随机性统计检测",
    titleEn: "GM/T 0005 Randomness Testing",
    standards: Object.freeze(["GM/T 0005-2021"]),
    summaryZh: "15 项二元序列检测方法、附录 A 样本档位（20,000 / 1,000,000 / 100,000,000 bit）及 §6 样本集通过率与均匀性双判据。",
    summaryEn: "All 15 binary randomness statistical tests, Appendix A profiles, and sample-set pass-rate + Q-value uniformity evaluation.",
    chapterIds: Object.freeze(getChaptersForTopic("random").map((c) => c.id)),
    opIds: Object.freeze(["gmt0005"]),
  }),
  Object.freeze({
    id: "selftest",
    titleZh: "GM/T 0028 软件模块自检",
    titleEn: "GM/T 0028 Module Self-Test",
    standards: Object.freeze(["GM/T 0028-2024 §§7.2.3/7.5/7.10"]),
    summaryZh: "上电/按需已知答案测试（KAT）与受保护商密源码逐字节 SHA-256 完整性校验状态机与错误闭锁边界。",
    summaryEn: "Software cryptographic boundary self-tests: published appendix KAT vectors, SHA-256 integrity verification, and fail-closed error state.",
    chapterIds: Object.freeze(getChaptersForTopic("selftest").map((c) => c.id)),
    opIds: Object.freeze(["smModuleSelfTest"]),
  }),
  Object.freeze({
    id: "gmeval",
    titleZh: "密评量化评估规范",
    titleEn: "GB/T 43206 Quantitative Assessment",
    standards: Object.freeze(["GB/T 39786-2021", "GB/T 43206-2023", "GM/T 0115-2021"]),
    summaryZh: "8 大安全层面 41 项测评指标的 D/A/K 量化打分规则、N/A 权重归一化、高风险否决项与风险弥补修正原则。",
    summaryEn: "D/A/K quantitative scoring across 8 domains and 41 indicators, N/A weight redistribution, high-risk veto rules, and risk mitigation caps.",
    chapterIds: Object.freeze(getChaptersForTopic("gmeval").map((c) => c.id)),
    opIds: Object.freeze(["gmEvalScore"]),
  }),
  Object.freeze({
    id: "asym",
    titleZh: "DH / RSA / ECC 通用非对称合规",
    titleEn: "DH / RSA / ECC General Asymmetric Suite",
    standards: Object.freeze(["RFC 3526", "RFC 8017", "FIPS 186-4", "RFC 8032", "RFC 7468"]),
    summaryZh: "有限域 DH（MODP 1536–4096）协商与小子群检验、RSA PKCS#1/PSS/OAEP/SM3withRSA、ECDSA/Ed25519/Ed448/DSA、密钥互转及点运算。",
    summaryEn: "Finite-field DH (RFC 3526 MODP), RSA PKCS#1/PSS/OAEP/SM3withRSA, ECDSA/EdDSA/DSA, PEM/DER/JWK/Raw conversion, and ECC point math.",
    chapterIds: Object.freeze(getChaptersForTopic("asym").map((c) => c.id)),
    opIds: Object.freeze([
      "classicDh", "rsaGenKeyPair", "rsaSign", "rsaVerify", "rsaOaepEnc", "rsaOaepDec",
      "rsa", "ecdsaKeyGen", "ecdsaSign", "ecdsaVerify", "ecdsaSigConvert", "ecdhP",
      "ed25519KeyGen", "ed25519Sign", "ed25519Verify", "ed448Sign", "ed448Verify",
      "dsaParamGen", "dsaSign", "dsaVerify", "keyFormatConvert", "eccPointCompress", "eccCalc",
    ]),
  }),
]);
