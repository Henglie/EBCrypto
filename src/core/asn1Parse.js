/*
 * asn1Parse.js — Standalone ITU-T X.690 (02/2021) / ISO/IEC 8825-1:2021 ASN.1 DER/BER TLV Parser.
 *
 * Standards & References:
 *   - ITU-T X.690 (02/2021) / ISO/IEC 8825-1:2021: BER / CER / DER encoding rules (§8, §10, §11)
 *   - RFC 7468: Textual Encodings of PKIX, PKCS, and CMS Structures (PEM)
 *   - RFC 5280 / RFC 5652 / RFC 6960 / RFC 3161 / RFC 8017 / RFC 5480 / RFC 8410
 *   - GM/T 0006-2012 / GM/T 0009-2023 / GM/T 0010-2023 / GM/T 0015-2021 / GM/T 0031-2014 / GB/T 38540-2020
 *   - NIST FIPS 203 (ML-KEM) / FIPS 204 (ML-DSA) / FIPS 205 (SLH-DSA) OID assignments
 *
 * Architectural boundary:
 *   - 100% pure JavaScript, zero DOM/window/UI/i18n/network/randomness dependencies.
 *   - Exported core functions can be extracted directly for Node.js, Worker, or standalone use.
 */

import { register } from "./registry.js";

const TD_UTF8_STRICT = new TextDecoder("utf-8", { fatal: true });
const TD_UTF8_LOOSE = new TextDecoder("utf-8", { fatal: false });
const TD_LATIN1 = new TextDecoder("latin1");

export const ASN1_LIMITS = Object.freeze({
  maxBytes: 2 * 1024 * 1024, // 2 MiB hard ceiling
  maxDepth: 32,              // recursion depth ceiling
  maxNodes: 10000,           // total TLV node budget
  maxLengthOctets: 6,        // 48-bit length ceiling (well beyond 2 MiB)
  maxTagOctets: 8,           // high-tag base-128 safety ceiling
});

export const ASN1_TAG_CLASSES = Object.freeze([
  "UNIVERSAL",
  "APPLICATION",
  "CONTEXT-SPECIFIC",
  "PRIVATE",
]);

export const ASN1_UNIVERSAL_TAGS = Object.freeze({
  0x00: "EOC",
  0x01: "BOOLEAN",
  0x02: "INTEGER",
  0x03: "BIT STRING",
  0x04: "OCTET STRING",
  0x05: "NULL",
  0x06: "OBJECT IDENTIFIER",
  0x07: "ObjectDescriptor",
  0x08: "EXTERNAL",
  0x09: "REAL",
  0x0a: "ENUMERATED",
  0x0b: "EMBEDDED PDV",
  0x0c: "UTF8String",
  0x0d: "RELATIVE-OID",
  0x0e: "TIME",
  0x10: "SEQUENCE",
  0x11: "SET",
  0x12: "NumericString",
  0x13: "PrintableString",
  0x14: "TeletexString",
  0x15: "VideotexString",
  0x16: "IA5String",
  0x17: "UTCTime",
  0x18: "GeneralizedTime",
  0x19: "GraphicString",
  0x1a: "VisibleString",
  0x1b: "GeneralString",
  0x1c: "UniversalString",
  0x1d: "CHARACTER STRING",
  0x1e: "BMPString",
  0x1f: "DATE",
});

// ============================================================
// Authoritative OID Dictionary (135+ entries)
// Each entry: [shortName, englishName, chineseName, category]
// ============================================================
const RAW_OID_ENTRIES = [
  // ---- Chinese National Cryptography (GM/T 0006, GB/T 32918/32905/32907/38635, GM/T 0010/0015/0031) ----
  ["1.2.156.10197", "sca-gm", "OSCCA / SCA Commercial Cryptography", "国家密码管理局商密算法根弧", "GM"],
  ["1.2.156.10197.1", "gm-algorithms", "GM Cryptographic Algorithms", "商用密码算法标识", "GM"],
  ["1.2.156.10197.1.101", "sm1-root", "SM1 Algorithm", "SM1 分组密码算法", "GM"],
  ["1.2.156.10197.1.102", "sm1", "SM1 Block Cipher", "SM1 分组密码", "GM"],
  ["1.2.156.10197.1.103", "sm7", "SM7 Block Cipher", "SM7 分组密码", "GM"],
  ["1.2.156.10197.1.104", "sm4", "SM4 Block Cipher (GB/T 32907)", "SM4 分组密码算法", "GM"],
  ["1.2.156.10197.1.104.1", "sm4-ecb", "SM4-ECB", "SM4-ECB 模式", "GM"],
  ["1.2.156.10197.1.104.2", "sm4-cbc", "SM4-CBC", "SM4-CBC 模式", "GM"],
  ["1.2.156.10197.1.104.3", "sm4-ofb128", "SM4-OFB", "SM4-OFB 模式", "GM"],
  ["1.2.156.10197.1.104.4", "sm4-cfb128", "SM4-CFB", "SM4-CFB 模式", "GM"],
  ["1.2.156.10197.1.104.5", "sm4-cfb1", "SM4-CFB1", "SM4-CFB1 模式", "GM"],
  ["1.2.156.10197.1.104.6", "sm4-cfb8", "SM4-CFB8", "SM4-CFB8 模式", "GM"],
  ["1.2.156.10197.1.104.7", "sm4-ctr", "SM4-CTR", "SM4-CTR 计数器模式", "GM"],
  ["1.2.156.10197.1.104.8", "sm4-gcm", "SM4-GCM (RFC 8998)", "SM4-GCM 认证加密", "GM"],
  ["1.2.156.10197.1.104.9", "sm4-ccm", "SM4-CCM (RFC 8998)", "SM4-CCM 认证加密", "GM"],
  ["1.2.156.10197.1.104.10", "sm4-xts", "SM4-XTS", "SM4-XTS 磁盘加密", "GM"],
  ["1.2.156.10197.1.105", "zuc", "ZUC Stream Cipher (GB/T 33133)", "ZUC 祖冲之流密码", "GM"],
  ["1.2.156.10197.1.105.1", "zuc-eea3", "128-EEA3 (ZUC Confidentiality)", "ZUC 机密性算法 EEA3", "GM"],
  ["1.2.156.10197.1.105.2", "zuc-eia3", "128-EIA3 (ZUC Integrity)", "ZUC 完整性算法 EIA3", "GM"],
  ["1.2.156.10197.1.301", "sm2p256v1", "SM2 256-bit Elliptic Curve (GB/T 32918)", "SM2 椭圆曲线参数 sm2p256v1", "GM"],
  ["1.2.156.10197.1.301.1", "sm2-sign", "SM2 Digital Signature Algorithm", "SM2 数字签名算法", "GM"],
  ["1.2.156.10197.1.301.2", "sm2-kex", "SM2 Key Exchange Protocol", "SM2 密钥交换协议", "GM"],
  ["1.2.156.10197.1.301.3", "sm2-encrypt", "SM2 Public-Key Encryption", "SM2 公钥加密算法", "GM"],
  ["1.2.156.10197.1.302", "sm9", "SM9 Identity-Based Cryptography (GB/T 38635)", "SM9 标识密码算法", "GM"],
  ["1.2.156.10197.1.302.1", "sm9-sign", "SM9 Digital Signature", "SM9 数字签名算法", "GM"],
  ["1.2.156.10197.1.302.2", "sm9-kex", "SM9 Key Exchange", "SM9 密钥交换协议", "GM"],
  ["1.2.156.10197.1.302.3", "sm9-encrypt", "SM9 Public-Key Encryption", "SM9 公钥加密算法", "GM"],
  ["1.2.156.10197.1.401", "sm3", "SM3 Cryptographic Hash (GB/T 32905)", "SM3 密码杂凑算法", "GM"],
  ["1.2.156.10197.1.401.1", "sm3-no-key", "SM3 Hash without Key", "SM3 无密钥杂凑", "GM"],
  ["1.2.156.10197.1.401.2", "hmac-sm3", "HMAC-SM3", "HMAC-SM3 消息鉴别码", "GM"],
  ["1.2.156.10197.1.501", "sm2-with-SM3", "SM2 Signature with SM3", "基于 SM3 的 SM2 数字签名", "GM"],
  ["1.2.156.10197.1.502", "sm2-with-SHA1", "SM2 Signature with SHA-1 (Deprecated)", "SM2-SHA1 签名（不推荐）", "GM"],
  ["1.2.156.10197.1.503", "sm2-with-SHA256", "SM2 Signature with SHA-256", "SM2-SHA256 签名", "GM"],
  ["1.2.156.10197.1.504", "sm3WithRSAEncryption", "RSA Signature with SM3", "基于 SM3 的 RSA 签名", "GM"],
  ["1.2.156.10197.1.505", "sm9-with-SM3", "SM9 Signature with SM3", "基于 SM3 的 SM9 签名", "GM"],
  ["1.2.156.10197.6.1.4.2.1", "gm-cms-data", "GM/T 0010 Data ContentType", "国密 CMS 数据类型 (GM/T 0010)", "GM-CMS"],
  ["1.2.156.10197.6.1.4.2.2", "gm-cms-signedData", "GM/T 0010 SignedData", "国密 CMS 签名数据 (GM/T 0010)", "GM-CMS"],
  ["1.2.156.10197.6.1.4.2.3", "gm-cms-envelopedData", "GM/T 0010 EnvelopedData", "国密数字信封数据 (GM/T 0010)", "GM-CMS"],
  ["1.2.156.10197.6.1.4.2.4", "gm-cms-signedAndEnvelopedData", "GM/T 0010 SignedAndEnvelopedData", "国密签名并加密数字信封", "GM-CMS"],
  ["1.2.156.10197.6.1.4.2.5", "gm-cms-encryptedData", "GM/T 0010 EncryptedData", "国密 CMS 加密数据类型", "GM-CMS"],
  ["1.2.156.10197.6.1.4.2.6", "gm-cms-keyAgreementInfo", "GM/T 0010 KeyAgreementInfo", "国密 CMS 密钥协商信息", "GM-CMS"],
  ["1.2.156.10197.6.1.4.2.7", "gm-seseal", "GM/T 0031 / GB/T 38540 Electronic Seal Data", "国密电子印章结构标识", "GM-Seal"],

  // ---- X.500 / X.520 Distinguished Name Attributes ----
  ["2.5.4.0", "objectClass", "X.500 objectClass", "对象类", "DN"],
  ["2.5.4.3", "CN", "commonName", "通用名 (CN)", "DN"],
  ["2.5.4.4", "SN", "surname", "姓氏 (SN)", "DN"],
  ["2.5.4.5", "serialNumber", "serialNumber", "序列号属性", "DN"],
  ["2.5.4.6", "C", "countryName", "国家/地区代码 (C)", "DN"],
  ["2.5.4.7", "L", "localityName", "城市/地区 (L)", "DN"],
  ["2.5.4.8", "ST", "stateOrProvinceName", "省/州 (ST)", "DN"],
  ["2.5.4.9", "street", "streetAddress", "街道地址", "DN"],
  ["2.5.4.10", "O", "organizationName", "组织名称 (O)", "DN"],
  ["2.5.4.11", "OU", "organizationalUnitName", "部门名称 (OU)", "DN"],
  ["2.5.4.12", "title", "title", "头衔/职务", "DN"],
  ["2.5.4.13", "description", "description", "描述信息", "DN"],
  ["2.5.4.15", "businessCategory", "businessCategory", "业务类别", "DN"],
  ["2.5.4.17", "postalCode", "postalCode", "邮政编码", "DN"],
  ["2.5.4.20", "telephoneNumber", "telephoneNumber", "电话号码", "DN"],
  ["2.5.4.41", "name", "name", "名称", "DN"],
  ["2.5.4.42", "GN", "givenName", "名 (GN)", "DN"],
  ["2.5.4.45", "uniqueIdentifier", "x500UniqueIdentifier", "唯一标识符", "DN"],
  ["2.5.4.46", "dnQualifier", "dnQualifier", "DN 限定符", "DN"],
  ["2.5.4.65", "pseudonym", "pseudonym", "别名", "DN"],
  ["0.9.2342.19200300.100.1.1", "UID", "userId", "用户标识 (UID)", "DN"],
  ["0.9.2342.19200300.100.1.25", "DC", "domainComponent", "域组件 (DC)", "DN"],
  ["1.2.840.113549.1.9.1", "emailAddress", "PKCS#9 emailAddress", "电子邮箱地址", "PKCS#9"],

  // ---- X.509 v3 Extensions & PKIX (RFC 5280 / RFC 6960) ----
  ["2.5.29.14", "subjectKeyIdentifier", "Subject Key Identifier (SKI)", "主体密钥标识符 (SKI)", "X.509"],
  ["2.5.29.15", "keyUsage", "Key Usage", "密钥用法 (KeyUsage)", "X.509"],
  ["2.5.29.16", "privateKeyUsagePeriod", "Private Key Usage Period", "私钥使用期限", "X.509"],
  ["2.5.29.17", "subjectAltName", "Subject Alternative Name (SAN)", "主体备用名 (SAN)", "X.509"],
  ["2.5.29.18", "issuerAltName", "Issuer Alternative Name", "签发者备用名", "X.509"],
  ["2.5.29.19", "basicConstraints", "Basic Constraints", "基本约束 (CA/pathLen)", "X.509"],
  ["2.5.29.20", "cRLNumber", "CRL Number", "CRL 编号", "X.509"],
  ["2.5.29.21", "cRLReason", "CRL Entry Reason Code", "吊销原因码", "X.509"],
  ["2.5.29.24", "invalidityDate", "Invalidity Date", "失效日期", "X.509"],
  ["2.5.29.27", "deltaCRLIndicator", "Delta CRL Indicator", "增量 CRL 指示符", "X.509"],
  ["2.5.29.28", "issuingDistributionPoint", "Issuing Distribution Point", "签发分发点", "X.509"],
  ["2.5.29.30", "nameConstraints", "Name Constraints", "名称约束", "X.509"],
  ["2.5.29.31", "cRLDistributionPoints", "CRL Distribution Points (CRLDP)", "CRL 分发点", "X.509"],
  ["2.5.29.32", "certificatePolicies", "Certificate Policies", "证书策略", "X.509"],
  ["2.5.29.32.0", "anyPolicy", "Any Certificate Policy", "任意证书策略", "X.509"],
  ["2.5.29.35", "authorityKeyIdentifier", "Authority Key Identifier (AKI)", "颁发机构密钥标识符 (AKI)", "X.509"],
  ["2.5.29.36", "policyConstraints", "Policy Constraints", "策略约束", "X.509"],
  ["2.5.29.37", "extKeyUsage", "Extended Key Usage (EKU)", "增强型密钥用法 (EKU)", "X.509"],
  ["2.5.29.37.0", "anyExtendedKeyUsage", "Any Extended Key Usage", "任意增强密钥用法", "X.509"],
  ["2.5.29.46", "freshestCRL", "Freshest CRL", "最新增量 CRL", "X.509"],
  ["1.3.6.1.5.5.7.1.1", "authorityInfoAccess", "Authority Information Access (AIA)", "颁发机构信息访问 (AIA)", "PKIX"],
  ["1.3.6.1.5.5.7.1.11", "subjectInfoAccess", "Subject Information Access (SIA)", "主体信息访问 (SIA)", "PKIX"],
  ["1.3.6.1.5.5.7.2.1", "id-qt-cps", "Certification Practice Statement URI", "证书策略声明 URI", "PKIX"],
  ["1.3.6.1.5.5.7.3.1", "serverAuth", "TLS WWW Server Authentication", "TLS 服务端认证", "EKU"],
  ["1.3.6.1.5.5.7.3.2", "clientAuth", "TLS WWW Client Authentication", "TLS 客户端认证", "EKU"],
  ["1.3.6.1.5.5.7.3.3", "codeSigning", "Code Signing", "代码签名", "EKU"],
  ["1.3.6.1.5.5.7.3.4", "emailProtection", "E-mail Protection (S/MIME)", "电子邮件保护", "EKU"],
  ["1.3.6.1.5.5.7.3.8", "timeStamping", "Trusted Time Stamping", "可信时间戳", "EKU"],
  ["1.3.6.1.5.5.7.3.9", "OCSPSigning", "OCSP Signing", "OCSP 响应签名", "EKU"],
  ["1.3.6.1.5.5.7.48.1", "id-ad-ocsp", "OCSP Access Method", "OCSP 在线状态查询", "OCSP"],
  ["1.3.6.1.5.5.7.48.1.1", "id-pkix-ocsp-basic", "Basic OCSP Response", "基础 OCSP 响应", "OCSP"],
  ["1.3.6.1.5.5.7.48.1.2", "id-pkix-ocsp-nonce", "OCSP Nonce Extension", "OCSP 随机数扩展", "OCSP"],
  ["1.3.6.1.5.5.7.48.1.5", "id-pkix-ocsp-nocheck", "OCSP No-Check Extension", "OCSP 免撤销检查", "OCSP"],
  ["1.3.6.1.5.5.7.48.2", "id-ad-caIssuers", "CA Issuers Access Method", "CA 签发者证书获取", "PKIX"],
  ["1.3.6.1.4.1.11129.2.4.2", "ctCertSCTs", "Certificate Transparency SCT List", "证书透明度 SCT 列表", "PKIX"],

  // ---- PKCS#1 / PKCS#5 / PKCS#7 / CMS / PKCS#9 / PKCS#12 / TSA ----
  ["1.2.840.113549.1.1.1", "rsaEncryption", "RSA Public/Private Key (PKCS#1)", "RSA 公私钥算法", "PKCS#1"],
  ["1.2.840.113549.1.1.2", "md2WithRSAEncryption", "MD2 with RSA (Broken)", "MD2-RSA 签名（已破损）", "PKCS#1"],
  ["1.2.840.113549.1.1.4", "md5WithRSAEncryption", "MD5 with RSA (Broken)", "MD5-RSA 签名（已破损）", "PKCS#1"],
  ["1.2.840.113549.1.1.5", "sha1WithRSAEncryption", "SHA-1 with RSA (Deprecated)", "SHA1-RSA 签名（已弃用）", "PKCS#1"],
  ["1.2.840.113549.1.1.7", "id-RSAES-OAEP", "RSAES-OAEP Encryption", "RSA-OAEP 加密", "PKCS#1"],
  ["1.2.840.113549.1.1.8", "id-mgf1", "MGF1 Mask Generation Function", "MGF1 掩码生成函数", "PKCS#1"],
  ["1.2.840.113549.1.1.9", "id-pSpecified", "RSAES-OAEP pSpecified Label", "OAEP 标签参数", "PKCS#1"],
  ["1.2.840.113549.1.1.10", "id-RSASSA-PSS", "RSASSA-PSS Signature", "RSA-PSS 概率签名", "PKCS#1"],
  ["1.2.840.113549.1.1.11", "sha256WithRSAEncryption", "SHA-256 with RSA", "SHA256-RSA 签名", "PKCS#1"],
  ["1.2.840.113549.1.1.12", "sha384WithRSAEncryption", "SHA-384 with RSA", "SHA384-RSA 签名", "PKCS#1"],
  ["1.2.840.113549.1.1.13", "sha512WithRSAEncryption", "SHA-512 with RSA", "SHA512-RSA 签名", "PKCS#1"],
  ["1.2.840.113549.1.1.14", "sha224WithRSAEncryption", "SHA-224 with RSA", "SHA224-RSA 签名", "PKCS#1"],
  ["1.2.840.113549.1.3.1", "dhKeyAgreement", "PKCS#3 Diffie-Hellman Key Agreement", "经典 DH 密钥协商", "PKCS#3"],
  ["1.2.840.113549.1.5.12", "id-PBKDF2", "PKCS#5 PBKDF2", "PBKDF2 口令密钥派生", "PKCS#5"],
  ["1.2.840.113549.1.5.13", "id-PBES2", "PKCS#5 PBES2 Password-Based Encryption", "PBES2 口令加密方案", "PKCS#5"],
  ["1.2.840.113549.1.7.1", "id-data", "PKCS#7 / CMS Data", "CMS 数据内容", "CMS"],
  ["1.2.840.113549.1.7.2", "id-signedData", "PKCS#7 / CMS SignedData", "CMS 签名数据", "CMS"],
  ["1.2.840.113549.1.7.3", "id-envelopedData", "PKCS#7 / CMS EnvelopedData", "CMS 数字信封", "CMS"],
  ["1.2.840.113549.1.7.4", "id-signedAndEnvelopedData", "PKCS#7 SignedAndEnvelopedData", "PKCS#7 签名并加密数据", "CMS"],
  ["1.2.840.113549.1.7.5", "id-digestedData", "PKCS#7 / CMS DigestedData", "CMS 摘要数据", "CMS"],
  ["1.2.840.113549.1.7.6", "id-encryptedData", "PKCS#7 / CMS EncryptedData", "CMS 加密数据", "CMS"],
  ["1.2.840.113549.1.9.3", "contentType", "PKCS#9 Content Type", "CMS 内容类型属性", "PKCS#9"],
  ["1.2.840.113549.1.9.4", "messageDigest", "PKCS#9 Message Digest", "CMS 消息摘要属性", "PKCS#9"],
  ["1.2.840.113549.1.9.5", "signingTime", "PKCS#9 Signing Time", "CMS 签名时间属性", "PKCS#9"],
  ["1.2.840.113549.1.9.7", "challengePassword", "PKCS#9 Challenge Password", "CSR 挑战口令", "PKCS#9"],
  ["1.2.840.113549.1.9.14", "extensionRequest", "PKCS#9 Extension Request (CSR)", "CSR 扩展请求属性", "PKCS#9"],
  ["1.2.840.113549.1.9.16.1.4", "id-ct-TSTInfo", "RFC 3161 Time-Stamp Token Info", "RFC 3161 时间戳令牌信息", "TSA"],
  ["1.2.840.113549.1.9.16.2.12", "id-aa-signingCertificate", "ESS Signing Certificate", "ESS 签名证书属性", "TSA"],
  ["1.2.840.113549.1.9.16.2.47", "id-aa-signingCertificateV2", "ESS Signing Certificate v2", "ESS 签名证书属性 v2", "TSA"],
  ["1.2.840.113549.1.9.20", "friendlyName", "PKCS#9 Friendly Name", "PKCS#12 友好名称", "PKCS#12"],
  ["1.2.840.113549.1.9.21", "localKeyId", "PKCS#9 Local Key Identifier", "PKCS#12 本地密钥标识", "PKCS#12"],
  ["1.2.840.113549.1.12.10.1.1", "keyBag", "PKCS#12 Key Bag", "PKCS#12 明文密钥袋", "PKCS#12"],
  ["1.2.840.113549.1.12.10.1.2", "pkcs8ShroudedKeyBag", "PKCS#12 Shrouded PKCS#8 Key Bag", "PKCS#12 加密私钥袋", "PKCS#12"],
  ["1.2.840.113549.1.12.10.1.3", "certBag", "PKCS#12 Cert Bag", "PKCS#12 证书袋", "PKCS#12"],
  ["1.2.840.113549.1.12.10.1.4", "crlBag", "PKCS#12 CRL Bag", "PKCS#12 CRL 袋", "PKCS#12"],
  ["1.2.840.113549.2.5", "md5", "MD5 Digest", "MD5 摘要算法", "Hash"],
  ["1.2.840.113549.2.7", "hmacWithSHA1", "HMAC-SHA1", "HMAC-SHA1", "MAC"],
  ["1.2.840.113549.2.9", "hmacWithSHA256", "HMAC-SHA256", "HMAC-SHA256", "MAC"],
  ["1.2.840.113549.2.10", "hmacWithSHA384", "HMAC-SHA384", "HMAC-SHA384", "MAC"],
  ["1.2.840.113549.2.11", "hmacWithSHA512", "HMAC-SHA512", "HMAC-SHA512", "MAC"],

  // ---- ECC / DSA / EdDSA / XDH ----
  ["1.2.840.10040.4.1", "id-dsa", "DSA Public Key", "DSA 公钥算法", "DSA"],
  ["1.2.840.10040.4.3", "dsa-with-sha1", "DSA with SHA-1", "DSA-SHA1 签名", "DSA"],
  ["1.2.840.10045.2.1", "id-ecPublicKey", "Elliptic Curve Public Key (X9.62)", "椭圆曲线公钥算法", "ECC"],
  ["1.2.840.10045.3.1.7", "prime256v1", "NIST P-256 / secp256r1", "NIST P-256 椭圆曲线", "ECC"],
  ["1.2.840.10045.4.1", "ecdsa-with-SHA1", "ECDSA with SHA-1", "ECDSA-SHA1 签名", "ECC"],
  ["1.2.840.10045.4.3.1", "ecdsa-with-SHA224", "ECDSA with SHA-224", "ECDSA-SHA224 签名", "ECC"],
  ["1.2.840.10045.4.3.2", "ecdsa-with-SHA256", "ECDSA with SHA-256", "ECDSA-SHA256 签名", "ECC"],
  ["1.2.840.10045.4.3.3", "ecdsa-with-SHA384", "ECDSA with SHA-384", "ECDSA-SHA384 签名", "ECC"],
  ["1.2.840.10045.4.3.4", "ecdsa-with-SHA512", "ECDSA with SHA-512", "ECDSA-SHA512 签名", "ECC"],
  ["1.3.132.0.10", "secp256k1", "SECG secp256k1 Curve", "secp256k1 椭圆曲线", "ECC"],
  ["1.3.132.0.33", "secp224r1", "NIST P-224 / secp224r1", "NIST P-224 椭圆曲线", "ECC"],
  ["1.3.132.0.34", "secp384r1", "NIST P-384 / secp384r1", "NIST P-384 椭圆曲线", "ECC"],
  ["1.3.132.0.35", "secp521r1", "NIST P-521 / secp521r1", "NIST P-521 椭圆曲线", "ECC"],
  ["1.3.36.3.3.2.8.1.1.7", "brainpoolP256r1", "Brainpool P-256r1 Curve", "Brainpool P-256r1 曲线", "ECC"],
  ["1.3.36.3.3.2.8.1.1.11", "brainpoolP384r1", "Brainpool P-384r1 Curve", "Brainpool P-384r1 曲线", "ECC"],
  ["1.3.36.3.3.2.8.1.1.13", "brainpoolP512r1", "Brainpool P-512r1 Curve", "Brainpool P-512r1 曲线", "ECC"],
  ["1.3.101.110", "id-X25519", "X25519 Key Agreement (RFC 8410)", "X25519 密钥协商", "EdDSA/XDH"],
  ["1.3.101.111", "id-X448", "X448 Key Agreement (RFC 8410)", "X448 密钥协商", "EdDSA/XDH"],
  ["1.3.101.112", "id-Ed25519", "Ed25519 Signature (RFC 8410)", "Ed25519 数字签名", "EdDSA/XDH"],
  ["1.3.101.113", "id-Ed448", "Ed448 Signature (RFC 8410)", "Ed448 数字签名", "EdDSA/XDH"],

  // ---- NIST Symmetric / Hash / Post-Quantum (FIPS 180/197/202/203/204/205) ----
  ["1.3.14.3.2.26", "id-sha1", "SHA-1 Digest", "SHA-1 摘要算法", "Hash"],
  ["2.16.840.1.101.3.4.1.2", "aes128-CBC", "AES-128-CBC", "AES-128-CBC 分组加密", "Symmetric"],
  ["2.16.840.1.101.3.4.1.6", "aes128-GCM", "AES-128-GCM", "AES-128-GCM 认证加密", "Symmetric"],
  ["2.16.840.1.101.3.4.1.22", "aes192-CBC", "AES-192-CBC", "AES-192-CBC 分组加密", "Symmetric"],
  ["2.16.840.1.101.3.4.1.26", "aes192-GCM", "AES-192-GCM", "AES-192-GCM 认证加密", "Symmetric"],
  ["2.16.840.1.101.3.4.1.42", "aes256-CBC", "AES-256-CBC", "AES-256-CBC 分组加密", "Symmetric"],
  ["2.16.840.1.101.3.4.1.46", "aes256-GCM", "AES-256-GCM", "AES-256-GCM 认证加密", "Symmetric"],
  ["2.16.840.1.101.3.4.2.1", "id-sha256", "SHA-256 Digest", "SHA-256 摘要算法", "Hash"],
  ["2.16.840.1.101.3.4.2.2", "id-sha384", "SHA-384 Digest", "SHA-384 摘要算法", "Hash"],
  ["2.16.840.1.101.3.4.2.3", "id-sha512", "SHA-512 Digest", "SHA-512 摘要算法", "Hash"],
  ["2.16.840.1.101.3.4.2.4", "id-sha224", "SHA-224 Digest", "SHA-224 摘要算法", "Hash"],
  ["2.16.840.1.101.3.4.2.8", "id-sha3-256", "SHA3-256 Digest", "SHA3-256 摘要算法", "Hash"],
  ["2.16.840.1.101.3.4.2.9", "id-sha3-384", "SHA3-384 Digest", "SHA3-384 摘要算法", "Hash"],
  ["2.16.840.1.101.3.4.2.10", "id-sha3-512", "SHA3-512 Digest", "SHA3-512 摘要算法", "Hash"],
  ["2.16.840.1.101.3.4.2.11", "id-shake128", "SHAKE128 XOF", "SHAKE128 可扩展摘要", "Hash"],
  ["2.16.840.1.101.3.4.2.12", "id-shake256", "SHAKE256 XOF", "SHAKE256 可扩展摘要", "Hash"],
  ["2.16.840.1.101.3.4.3.2", "id-dsa-with-sha256", "DSA with SHA-256", "DSA-SHA256 签名", "DSA"],
  ["2.16.840.1.101.3.4.3.17", "id-ml-dsa-44", "ML-DSA-44 (FIPS 204)", "ML-DSA-44 后量子签名", "PQC"],
  ["2.16.840.1.101.3.4.3.18", "id-ml-dsa-65", "ML-DSA-65 (FIPS 204)", "ML-DSA-65 后量子签名", "PQC"],
  ["2.16.840.1.101.3.4.3.19", "id-ml-dsa-87", "ML-DSA-87 (FIPS 204)", "ML-DSA-87 后量子签名", "PQC"],
  ["2.16.840.1.101.3.4.3.20", "id-slh-dsa-sha2-128s", "SLH-DSA-SHA2-128s (FIPS 205)", "SLH-DSA-SHA2-128s 哈希签名", "PQC"],
  ["2.16.840.1.101.3.4.3.21", "id-slh-dsa-sha2-128f", "SLH-DSA-SHA2-128f (FIPS 205)", "SLH-DSA-SHA2-128f 哈希签名", "PQC"],
  ["2.16.840.1.101.3.4.3.22", "id-slh-dsa-sha2-192s", "SLH-DSA-SHA2-192s (FIPS 205)", "SLH-DSA-SHA2-192s 哈希签名", "PQC"],
  ["2.16.840.1.101.3.4.3.23", "id-slh-dsa-sha2-192f", "SLH-DSA-SHA2-192f (FIPS 205)", "SLH-DSA-SHA2-192f 哈希签名", "PQC"],
  ["2.16.840.1.101.3.4.3.24", "id-slh-dsa-sha2-256s", "SLH-DSA-SHA2-256s (FIPS 205)", "SLH-DSA-SHA2-256s 哈希签名", "PQC"],
  ["2.16.840.1.101.3.4.3.25", "id-slh-dsa-sha2-256f", "SLH-DSA-SHA2-256f (FIPS 205)", "SLH-DSA-SHA2-256f 哈希签名", "PQC"],
  ["2.16.840.1.101.3.4.3.26", "id-slh-dsa-shake-128s", "SLH-DSA-SHAKE-128s (FIPS 205)", "SLH-DSA-SHAKE-128s 哈希签名", "PQC"],
  ["2.16.840.1.101.3.4.3.27", "id-slh-dsa-shake-128f", "SLH-DSA-SHAKE-128f (FIPS 205)", "SLH-DSA-SHAKE-128f 哈希签名", "PQC"],
  ["2.16.840.1.101.3.4.3.28", "id-slh-dsa-shake-192s", "SLH-DSA-SHAKE-192s (FIPS 205)", "SLH-DSA-SHAKE-192s 哈希签名", "PQC"],
  ["2.16.840.1.101.3.4.3.29", "id-slh-dsa-shake-192f", "SLH-DSA-SHAKE-192f (FIPS 205)", "SLH-DSA-SHAKE-192f 哈希签名", "PQC"],
  ["2.16.840.1.101.3.4.3.30", "id-slh-dsa-shake-256s", "SLH-DSA-SHAKE-256s (FIPS 205)", "SLH-DSA-SHAKE-256s 哈希签名", "PQC"],
  ["2.16.840.1.101.3.4.3.31", "id-slh-dsa-shake-256f", "SLH-DSA-SHAKE-256f (FIPS 205)", "SLH-DSA-SHAKE-256f 哈希签名", "PQC"],
  ["2.16.840.1.101.3.4.4.1", "id-alg-ml-kem-512", "ML-KEM-512 (FIPS 203)", "ML-KEM-512 后量子密钥封装", "PQC"],
  ["2.16.840.1.101.3.4.4.2", "id-alg-ml-kem-768", "ML-KEM-768 (FIPS 203)", "ML-KEM-768 后量子密钥封装", "PQC"],
  ["2.16.840.1.101.3.4.4.3", "id-alg-ml-kem-1024", "ML-KEM-1024 (FIPS 203)", "ML-KEM-1024 后量子密钥封装", "PQC"],
];

export const ASN1_OID_DICT = Object.freeze(
  Object.fromEntries(
    RAW_OID_ENTRIES.map(([oid, short, nameEn, nameZh, category]) => [
      oid,
      Object.freeze({ oid, short, nameEn, nameZh, category }),
    ])
  )
);

export function lookupOid(oid) {
  return ASN1_OID_DICT[String(oid || "").trim()] || null;
}

// Built-in standard DER samples (public non-secret vectors) for UI & docs
export const ASN1_SAMPLE_DER = Object.freeze({
  sm2SpkiPem:
    "-----BEGIN PUBLIC KEY-----\n" +
    "MFkwEwYHKoZIzj0CAQYIKoEcz1UBgi0DQgAEJ/nfMR5UIaFQ3X0WHkvcxnIXn60Y\n" +
    "M/wHa7CP81bzUCAM7kpM4md1pS3G6nGMwaZgCu0F+/NeCEpmMvYHLamhEw==\n" +
    "-----END PUBLIC KEY-----",
  sm2AlgIdHex: "301306072a8648ce3d020106082a811ccf5501822d",
  sm2SigHex:
    "3045022100f5a03b0648d2c4630eeac513e1bb81a15944da3827d5b74143ac7eaceee720b3" +
    "0220b1b6aa29df212fd8763182bc0d421ca1bb9038fd1f7f42d4840b69c485bbc1aa",
  nestedExtHex:
    "302a300f0603551d130101ff040530030101ff30170603551d0e0410040e0102030405060708090a0b0c0d0e",
});

// ============================================================
// Byte / Encoding Utilities
// ============================================================

function toHex(u8) {
  let out = "";
  for (let i = 0; i < u8.length; i++) out += u8[i].toString(16).padStart(2, "0");
  return out;
}

function toHexUpper(u8) {
  return toHex(u8).toUpperCase();
}

function fromHexStrict(raw) {
  const clean = String(raw ?? "").trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (!clean) throw new Error("Hex 输入为空");
  if (!/^[0-9a-fA-F]+$/.test(clean)) throw new Error("Hex 输入包含非法字符（仅允许 0-9 / a-f / A-F 与空白分隔）");
  if (clean.length % 2 !== 0) throw new Error(`Hex 输入字符数为奇数（${clean.length} 位），无法组成完整字节`);
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function fromBase64Strict(raw) {
  const clean = String(raw ?? "").replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!clean) throw new Error("Base64 输入为空");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean) || clean.length % 4 === 1) {
    throw new Error("Base64 输入格式非法（包含非法字符或无效长度）");
  }
  const padded = clean.length % 4 ? clean + "=".repeat(4 - (clean.length % 4)) : clean;
  let bin;
  try {
    bin = atob(padded);
  } catch {
    throw new Error("Base64 解码失败");
  }
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  if (!out.length) throw new Error("Base64 解码结果为空字节");
  return out;
}

function isMostlyPrintableAscii(u8) {
  if (!u8 || !u8.length) return false;
  for (let i = 0; i < u8.length; i++) {
    const c = u8[i];
    if (c === 0x09 || c === 0x0a || c === 0x0d) continue;
    if (c < 0x20 || c > 0x7e) return false;
  }
  return true;
}

function normalizeBytesArg(val) {
  if (val == null) return null;
  if (val instanceof Uint8Array) return val;
  if (val instanceof ArrayBuffer) return new Uint8Array(val);
  if (ArrayBuffer.isView(val)) return new Uint8Array(val.buffer, val.byteOffset, val.byteLength);
  if (Array.isArray(val)) return Uint8Array.from(val);
  return null;
}

function extractPemBlocks(src) {
  const re = /-----BEGIN ([A-Z0-9 ._-]+)-----([\s\S]*?)-----END \1-----/g;
  const blocks = [];
  let m;
  while ((m = re.exec(src)) !== null) {
    const label = m[1].trim();
    const body = m[2].replace(/\s+/g, "");
    if (!body) throw new Error(`PEM 块 "${label}" 内容为空`);
    const bytes = fromBase64Strict(body);
    blocks.push({
      index: blocks.length,
      sourceKind: "pem",
      pemLabel: label,
      bytes,
      byteLength: bytes.length,
    });
  }
  return blocks;
}

/**
 * Decode ASN.1 binary input from rawBytes / PEM (single or multi-block) / Hex / Base64.
 */
export function decodeAsn1Input(input, options = {}) {
  const format = String(options.inputFormat || "auto").toLowerCase();
  const maxBytes = Math.min(Number(options.maxBytes || ASN1_LIMITS.maxBytes), ASN1_LIMITS.maxBytes);
  const rawBytes = normalizeBytesArg(options.rawBytes) || normalizeBytesArg(input);

  if (format === "raw") {
    if (rawBytes && rawBytes.length) {
      if (rawBytes.length > maxBytes) {
        throw new Error(`输入体积 ${rawBytes.length} 字节超过上限 ${maxBytes} 字节`);
      }
      return {
        inputFormat: "raw",
        blocks: [{ index: 0, sourceKind: "raw", pemLabel: null, bytes: rawBytes, byteLength: rawBytes.length }],
      };
    }
    const text = String(input ?? "");
    if (!text) throw new Error("raw 模式下输入为空（请上传 DER 二进制文件或切换 inputFormat）");
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i) & 0xff;
    if (bytes.length > maxBytes) throw new Error(`输入体积 ${bytes.length} 字节超过上限 ${maxBytes} 字节`);
    return {
      inputFormat: "raw",
      blocks: [{ index: 0, sourceKind: "raw", pemLabel: null, bytes, byteLength: bytes.length }],
    };
  }

  // When rawBytes is provided in auto/pem/hex/base64 mode:
  if (rawBytes && rawBytes.length) {
    if (rawBytes.length > maxBytes) {
      throw new Error(`输入文件体积 ${rawBytes.length} 字节超过上限 ${maxBytes} 字节`);
    }
    // Check if the uploaded file is actually PEM text
    const headLen = Math.min(rawBytes.length, 96);
    const headStr = TD_LATIN1.decode(rawBytes.subarray(0, headLen));
    if (format === "pem" || (format === "auto" && /-----BEGIN\s+[A-Z0-9 ._-]+-----/.test(headStr))) {
      const txt = TD_UTF8_LOOSE.decode(rawBytes);
      const pemBlocks = extractPemBlocks(txt);
      if (pemBlocks.length) return { inputFormat: "pem", blocks: pemBlocks };
    }
    if (format === "auto") {
      return {
        inputFormat: "raw",
        blocks: [{ index: 0, sourceKind: "raw", pemLabel: null, bytes: rawBytes, byteLength: rawBytes.length }],
      };
    }
    input = TD_UTF8_LOOSE.decode(rawBytes);
  }

  const text = String(input ?? "").trim();
  if (!text) {
    throw new Error("ASN.1 输入为空：支持 PEM、Hex、Base64 文本或直接拖入 .der/.cer/.crt/.pem/.p7b/.crl/.csr/.key 文件");
  }

  if (format === "pem") {
    const blocks = extractPemBlocks(text);
    if (!blocks.length) throw new Error("未检测到完整的 PEM 块（需包含配对的 -----BEGIN ...----- 与 -----END ...-----）");
    for (const b of blocks) {
      if (b.byteLength > maxBytes) throw new Error(`PEM 块 #${b.index + 1} 体积超过上限 ${maxBytes} 字节`);
    }
    return { inputFormat: "pem", blocks };
  }

  if (format === "hex") {
    const bytes = fromHexStrict(text);
    if (bytes.length > maxBytes) throw new Error(`Hex 解码体积 ${bytes.length} 字节超过上限 ${maxBytes} 字节`);
    return {
      inputFormat: "hex",
      blocks: [{ index: 0, sourceKind: "hex", pemLabel: null, bytes, byteLength: bytes.length }],
    };
  }

  if (format === "base64") {
    const bytes = fromBase64Strict(text);
    if (bytes.length > maxBytes) throw new Error(`Base64 解码体积 ${bytes.length} 字节超过上限 ${maxBytes} 字节`);
    return {
      inputFormat: "base64",
      blocks: [{ index: 0, sourceKind: "base64", pemLabel: null, bytes, byteLength: bytes.length }],
    };
  }

  // Auto detection: PEM -> Hex -> Base64
  if (text.includes("-----BEGIN ")) {
    const blocks = extractPemBlocks(text);
    if (!blocks.length) {
      throw new Error("检测到 PEM 头部但未找到配对的 -----END ...----- 尾标记");
    }
    for (const b of blocks) {
      if (b.byteLength > maxBytes) throw new Error(`PEM 块 #${b.index + 1} 体积超过上限 ${maxBytes} 字节`);
    }
    return { inputFormat: "pem", blocks };
  }

  const compactHex = text.replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
  if (compactHex.length >= 4 && compactHex.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(compactHex)) {
    const bytes = fromHexStrict(compactHex);
    if (bytes.length > maxBytes) throw new Error(`Hex 解码体积 ${bytes.length} 字节超过上限 ${maxBytes} 字节`);
    return {
      inputFormat: "hex",
      blocks: [{ index: 0, sourceKind: "hex", pemLabel: null, bytes, byteLength: bytes.length }],
    };
  }

  const compactB64 = text.replace(/\s+/g, "");
  if (/^[A-Za-z0-9+/=_-]+$/.test(compactB64) && compactB64.length >= 4) {
    const bytes = fromBase64Strict(compactB64);
    if (bytes.length > maxBytes) throw new Error(`Base64 解码体积 ${bytes.length} 字节超过上限 ${maxBytes} 字节`);
    return {
      inputFormat: "base64",
      blocks: [{ index: 0, sourceKind: "base64", pemLabel: null, bytes, byteLength: bytes.length }],
    };
  }

  throw new Error("无法将输入识别为合法的 PEM、Hex 或 Base64 ASN.1 数据");
}

// ============================================================
// Primitive Value Decoders (ITU-T X.690 §8 & §11)
// ============================================================

/**
 * Decode X.690 §8.19 OBJECT IDENTIFIER (or §8.20 RELATIVE-OID when relative=true).
 * Uses BigInt base-128 VLQ including first subidentifier >= 80 (arc 2.x).
 */
export function decodeOidBytes(bytes, { relative = false, strictDer = false } = {}) {
  const warnings = [];
  if (!bytes || bytes.length === 0) {
    throw new Error(`${relative ? "RELATIVE-OID" : "OBJECT IDENTIFIER"} 内容字节为空`);
  }
  const subIds = [];
  let i = 0;
  while (i < bytes.length) {
    if (bytes[i] === 0x80) {
      const msg = "OID VLQ 子标识符存在前导 0x80（违反 X.690 §8.19.2 最小编码）";
      if (strictDer) throw new Error(msg);
      warnings.push({ code: "DER_NON_MINIMAL_OID", message: msg });
    }
    let val = 0n;
    let count = 0;
    let finished = false;
    while (i < bytes.length) {
      const b = bytes[i++];
      count++;
      if (count > 24) throw new Error("OID 子标识符长度超出安全预算（>168 位）");
      val = (val << 7n) | BigInt(b & 0x7f);
      if ((b & 0x80) === 0) {
        finished = true;
        break;
      }
    }
    if (!finished) {
      throw new Error("OID Base-128 变长编码在末尾被截断（末字节最高位仍为 1）");
    }
    subIds.push(val);
  }

  let arcs;
  if (relative) {
    arcs = subIds.map((v) => v.toString(10));
  } else {
    const first = subIds[0];
    let arc0;
    let arc1;
    if (first < 40n) {
      arc0 = 0n;
      arc1 = first;
    } else if (first < 80n) {
      arc0 = 1n;
      arc1 = first - 40n;
    } else {
      arc0 = 2n;
      arc1 = first - 80n;
    }
    arcs = [arc0.toString(10), arc1.toString(10), ...subIds.slice(1).map((v) => v.toString(10))];
  }
  const oid = arcs.join(".");
  return {
    oid,
    info: relative ? null : lookupOid(oid),
    warnings,
  };
}

/**
 * Decode X.690 §8.3 INTEGER / §8.4 ENUMERATED (two's complement arbitrary-precision BigInt).
 */
export function decodeIntegerBytes(bytes, { strictDer = false } = {}) {
  const warnings = [];
  if (!bytes || bytes.length === 0) {
    throw new Error("INTEGER 内容字节为空（X.690 §8.3.1 要求至少 1 字节）");
  }
  if (bytes.length >= 2) {
    const b0 = bytes[0];
    const b1 = bytes[1];
    if ((b0 === 0x00 && (b1 & 0x80) === 0) || (b0 === 0xff && (b1 & 0x80) !== 0)) {
      const msg = "INTEGER 存在冗余前导符号字节（违反 X.690 §8.3.2 最小补码编码）";
      if (strictDer) throw new Error(msg);
      warnings.push({ code: "DER_NON_MINIMAL_INTEGER", message: msg });
    }
  }
  let v = 0n;
  for (let i = 0; i < bytes.length; i++) v = (v << 8n) | BigInt(bytes[i]);
  const isNegative = (bytes[0] & 0x80) !== 0;
  if (isNegative) v -= 1n << BigInt(bytes.length * 8);

  const absVal = v < 0n ? -v : v;
  const bitLength = absVal === 0n ? 0 : absVal.toString(2).length;
  // Unsigned magnitude hex (strip single leading 0x00 sign pad for positive bigints)
  const magBytes = !isNegative && bytes.length > 1 && bytes[0] === 0x00 ? bytes.subarray(1) : bytes;

  return {
    valueBigInt: v,
    decimal: v.toString(10),
    isNegative,
    byteLength: bytes.length,
    bitLength,
    rawHex: toHex(bytes),
    magnitudeHex: toHex(magBytes),
    warnings,
  };
}

/**
 * Decode X.690 §11.7 UTCTime (0x17) and §11.8 GeneralizedTime (0x18).
 */
export function decodeAsn1Time(tagNumber, bytes, { strictDer = false } = {}) {
  const warnings = [];
  const raw = TD_LATIN1.decode(bytes);
  let year, month, day, hour, minute, second, fracStr = "", tz = "Z";

  if (tagNumber === 0x17) {
    const m = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(Z|[+-]\d{4})$/.exec(raw);
    if (!m) {
      throw new Error(`UTCTime 格式非法：${JSON.stringify(raw)}`);
    }
    const yy = Number(m[1]);
    year = yy >= 50 ? 1900 + yy : 2000 + yy;
    month = Number(m[2]);
    day = Number(m[3]);
    hour = Number(m[4]);
    minute = Number(m[5]);
    second = m[6] != null ? Number(m[6]) : 0;
    tz = m[7];
    if (m[6] == null) {
      const msg = "UTCTime 缺少秒字段（违反 DER X.690 §11.8.2）";
      if (strictDer) throw new Error(msg);
      warnings.push({ code: "DER_TIME_NO_SECONDS", message: msg });
    }
    if (tz !== "Z") {
      const msg = `UTCTime 使用时区偏移 ${tz} 而非 Z（违反 DER X.690 §11.8.1）`;
      if (strictDer) throw new Error(msg);
      warnings.push({ code: "DER_TIME_NON_UTC", message: msg });
    }
  } else {
    const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\.(\d+))?(Z|[+-]\d{4})?$/.exec(raw);
    if (!m) {
      throw new Error(`GeneralizedTime 格式非法：${JSON.stringify(raw)}`);
    }
    year = Number(m[1]);
    month = Number(m[2]);
    day = Number(m[3]);
    hour = Number(m[4]);
    minute = Number(m[5]);
    second = m[6] != null ? Number(m[6]) : 0;
    fracStr = m[7] || "";
    tz = m[8] || "";
    if (m[6] == null) {
      const msg = "GeneralizedTime 缺少秒字段（违反 DER X.690 §11.7.2）";
      if (strictDer) throw new Error(msg);
      warnings.push({ code: "DER_TIME_NO_SECONDS", message: msg });
    }
    if (tz !== "Z") {
      const msg = `GeneralizedTime 未以 Z 结尾（违反 DER X.690 §11.7.1）`;
      if (strictDer) throw new Error(msg);
      warnings.push({ code: "DER_TIME_NON_UTC", message: msg });
    }
    if (fracStr && /0$/.test(fracStr)) {
      const msg = "GeneralizedTime 小数秒含尾随 0（违反 DER X.690 §11.7.3）";
      if (strictDer) throw new Error(msg);
      warnings.push({ code: "DER_TIME_TRAILING_ZERO", message: msg });
    }
  }

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 60) {
    throw new Error(`时间字段数值越界：${JSON.stringify(raw)}`);
  }

  let ms = Date.UTC(year, month - 1, day, hour, minute, Math.min(second, 59));
  if (fracStr) ms += Math.round(parseFloat("0." + fracStr) * 1000);
  if (tz && tz !== "Z") {
    const sign = tz[0] === "+" ? 1 : -1;
    const offMin = Number(tz.slice(1, 3)) * 60 + Number(tz.slice(3, 5));
    ms -= sign * offMin * 60000;
  }
  const iso = new Date(ms).toISOString();
  return { raw, iso, timestampMs: ms, warnings };
}

function decodeStringValue(tagNumber, bytes, { strictDer = false } = {}) {
  const warnings = [];
  if (tagNumber === 0x0c) {
    try {
      return { text: TD_UTF8_STRICT.decode(bytes), warnings };
    } catch {
      const msg = "UTF8String 包含非法 UTF-8 字节序列";
      if (strictDer) throw new Error(msg);
      warnings.push({ code: "INVALID_UTF8", message: msg });
      return { text: TD_UTF8_LOOSE.decode(bytes), warnings };
    }
  }
  if (tagNumber === 0x1e) {
    if (bytes.length % 2 !== 0) {
      throw new Error(`BMPString (UTF-16BE) 长度 ${bytes.length} 非偶数`);
    }
    let s = "";
    for (let i = 0; i < bytes.length; i += 2) {
      s += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return { text: s, warnings };
  }
  if (tagNumber === 0x1c) {
    if (bytes.length % 4 !== 0) {
      throw new Error(`UniversalString (UCS-4BE) 长度 ${bytes.length} 非 4 的倍数`);
    }
    let s = "";
    for (let i = 0; i < bytes.length; i += 4) {
      const cp = ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
      if (cp > 0x10ffff) throw new Error(`UniversalString 包含非法 Unicode 码点 U+${cp.toString(16)}`);
      s += String.fromCodePoint(cp);
    }
    return { text: s, warnings };
  }
  if (tagNumber === 0x14 || tagNumber === 0x15) {
    return { text: TD_LATIN1.decode(bytes), warnings };
  }
  const text = TD_UTF8_LOOSE.decode(bytes);
  if (tagNumber === 0x12 && !/^[0-9 ]*$/.test(text)) {
    warnings.push({ code: "INVALID_NUMERIC_STRING", message: "NumericString 包含非数字/空格字符" });
  }
  if (tagNumber === 0x13 && !/^[A-Za-z0-9 '()+,\-./:=?]*$/.test(text)) {
    warnings.push({ code: "INVALID_PRINTABLE_STRING", message: "PrintableString 包含字符集外字符" });
  }
  if (tagNumber === 0x16 && bytes.some((b) => b > 0x7f)) {
    warnings.push({ code: "INVALID_IA5_STRING", message: "IA5String 包含非 7-bit ASCII 字节" });
  }
  return { text, warnings };
}

function getTagName(tagClass, tagNumber, constructed) {
  if (tagClass === 0) {
    return ASN1_UNIVERSAL_TAGS[tagNumber] || `UNIVERSAL [${tagNumber}]`;
  }
  const prefix = tagClass === 2 ? "" : `${ASN1_TAG_CLASSES[tagClass]} `;
  return `${prefix}[${tagNumber}]${constructed ? "" : " (prim)"}`;
}

// ============================================================
// Core Recursive TLV Parser (ITU-T X.690 §8.1)
// ============================================================

const EXPANDABLE_INNER_TAGS = new Set([
  0x30, 0x31, // SEQUENCE, SET
  0x02, 0x03, 0x04, 0x06, 0x0c, 0x13, 0x16, 0x17, 0x18, // common embedded DER primitives
]);

function looksPlausibleEmbeddedDer(u8) {
  if (!u8 || u8.length < 2) return false;
  const b0 = u8[0];
  const cls = (b0 >> 6) & 0x03;
  const constructed = ((b0 >> 5) & 0x01) === 1;
  if (cls === 0) return EXPANDABLE_INNER_TAGS.has(b0);
  if (cls === 2 && constructed) return true;
  return false;
}

function parseNode(bytes, offset, end, depth, ctx) {
  if (depth > ctx.maxDepth) {
    throw new Error(`ASN.1 嵌套深度超过安全上限（maxDepth=${ctx.maxDepth}）`);
  }
  if (ctx.nodeCount >= ctx.maxNodes) {
    throw new Error(`ASN.1 节点总数超过安全上限（maxNodes=${ctx.maxNodes}）`);
  }
  if (offset >= end) {
    throw new Error(`ASN.1 解析在偏移 ${offset} 处意外到达缓冲区末尾`);
  }

  ctx.nodeCount++;
  if (depth > ctx.maxSeenDepth) ctx.maxSeenDepth = depth;

  const start = offset;
  const nodeWarnings = [];
  const pushWarn = (code, message) => {
    const w = { offset: start, code, message };
    nodeWarnings.push(w);
    ctx.warnings.push(w);
  };

  // ---- 1. Tag Octets (X.690 §8.1.2) ----
  const b0 = bytes[offset++];
  const tagClass = (b0 >> 6) & 0x03;
  const constructed = ((b0 >> 5) & 0x01) === 1;
  let tagNumber = b0 & 0x1f;

  if (tagNumber === 0x1f) {
    // High-tag-number form (§8.1.2.4)
    if (offset >= end) throw new Error(`偏移 ${start} 处高编号 Tag 被截断`);
    if (bytes[offset] === 0x80) {
      const msg = `偏移 ${start} 处高编号 Tag 含前导 0x80（违反 X.690 §8.1.2.4.2c）`;
      if (ctx.strictDer) throw new Error(msg);
      pushWarn("DER_NON_MINIMAL_TAG", msg);
    }
    let acc = 0n;
    let tagBytes = 0;
    let done = false;
    while (offset < end) {
      const tb = bytes[offset++];
      tagBytes++;
      if (tagBytes > ASN1_LIMITS.maxTagOctets) {
        throw new Error(`偏移 ${start} 处高编号 Tag 超出最大字节限制（>${ASN1_LIMITS.maxTagOctets} 字节）`);
      }
      acc = (acc << 7n) | BigInt(tb & 0x7f);
      if ((tb & 0x80) === 0) {
        done = true;
        break;
      }
    }
    if (!done) throw new Error(`偏移 ${start} 处高编号 Tag 编码被截断`);
    if (acc > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error(`偏移 ${start} 处高编号 Tag 数值溢出`);
    }
    tagNumber = Number(acc);
    if (tagNumber < 31) {
      const msg = `偏移 ${start} 处短标签值 ${tagNumber} 错误使用高编号长标签形式`;
      if (ctx.strictDer) throw new Error(msg);
      pushWarn("DER_NON_MINIMAL_TAG", msg);
    }
  }
  const tagEnd = offset;
  const tagHex = toHexUpper(bytes.subarray(start, tagEnd));

  // ---- 2. Length Octets (X.690 §8.1.3) ----
  if (offset >= end) {
    throw new Error(`偏移 ${start} 处缺少长度字节（TLV 被截断）`);
  }
  const lenStart = offset;
  const l0 = bytes[offset++];
  let indefinite = false;
  let contentLength = 0;

  if (l0 < 0x80) {
    contentLength = l0;
  } else if (l0 === 0x80) {
    // Indefinite length (BER only, X.690 §8.1.3.6)
    if (!constructed) {
      throw new Error(`偏移 ${start} 处原始类型 (primitive) 禁止使用不定长 0x80`);
    }
    if (ctx.strictDer) {
      throw new Error(`偏移 ${start} 处出现 BER 不定长编码 0x80（严格 DER 模式按 X.690 §10.1 拒绝）`);
    }
    indefinite = true;
    pushWarn("DER_INDEFINITE_LENGTH", `偏移 ${start} 使用 BER 不定长编码 0x80（非 DER 规范）`);
  } else {
    if (l0 === 0xff) {
      throw new Error(`偏移 ${lenStart} 处长度首字节 0xFF 为 X.690 §8.1.3.5 保留非法值`);
    }
    const numLenBytes = l0 & 0x7f;
    if (numLenBytes > ASN1_LIMITS.maxLengthOctets) {
      throw new Error(`偏移 ${lenStart} 处长度字段声明 ${numLenBytes} 字节，超出安全解析上限`);
    }
    if (offset + numLenBytes > end) {
      throw new Error(`偏移 ${lenStart} 处长长度字段截断（需要 ${numLenBytes} 字节，剩余 ${end - offset} 字节）`);
    }
    if (bytes[offset] === 0x00) {
      const msg = `偏移 ${lenStart} 处长长度字段含冗余前导 0x00（违反 DER X.690 §10.1）`;
      if (ctx.strictDer) throw new Error(msg);
      pushWarn("DER_NON_MINIMAL_LENGTH", msg);
    }
    let acc = 0;
    for (let i = 0; i < numLenBytes; i++) {
      acc = acc * 256 + bytes[offset++];
    }
    if (acc < 128) {
      const msg = `偏移 ${lenStart} 处长度 ${acc} (<128) 使用了长形式（违反 DER X.690 §10.1 最小长度规则）`;
      if (ctx.strictDer) throw new Error(msg);
      pushWarn("DER_NON_MINIMAL_LENGTH", msg);
    }
    contentLength = acc;
  }

  const contentStart = offset;
  const headerLength = contentStart - start;
  let contentEnd;
  let nodeEnd;
  let children = null;

  // ---- 3. Content & Constructed Children ----
  if (indefinite) {
    children = [];
    let pos = contentStart;
    let foundEoc = false;
    while (pos + 1 < end) {
      if (bytes[pos] === 0x00 && bytes[pos + 1] === 0x00) {
        contentEnd = pos;
        nodeEnd = pos + 2;
        foundEoc = true;
        break;
      }
      const child = parseNode(bytes, pos, end, depth + 1, ctx);
      children.push(child);
      pos = child.end;
    }
    if (!foundEoc) {
      throw new Error(`偏移 ${start} 处不定长构造节点缺少结束标记 EOC (0x00 0x00)`);
    }
    contentLength = contentEnd - contentStart;
  } else {
    contentEnd = contentStart + contentLength;
    nodeEnd = contentEnd;
    if (contentEnd > end) {
      throw new Error(
        `偏移 ${start} 处 TLV 声明内容长度 ${contentLength} 字节，但剩余数据仅 ${end - contentStart} 字节（数据截断或长度超界）`
      );
    }
    if (constructed) {
      // BER allows constructed BIT STRING / OCTET STRING; DER forbids (§10.2)
      if (tagClass === 0 && (tagNumber === 0x03 || tagNumber === 0x04 || (tagNumber >= 0x0c && tagNumber <= 0x1e && tagNumber !== 0x10 && tagNumber !== 0x11))) {
        const msg = `偏移 ${start} 处字符串类型 ${ASN1_UNIVERSAL_TAGS[tagNumber] || tagNumber} 使用构造形式（违反 DER X.690 §10.2）`;
        if (ctx.strictDer) throw new Error(msg);
        pushWarn("DER_CONSTRUCTED_STRING", msg);
      }
      children = [];
      let pos = contentStart;
      while (pos < contentEnd) {
        const child = parseNode(bytes, pos, contentEnd, depth + 1, ctx);
        children.push(child);
        pos = child.end;
      }
    }
  }

  const valueBytes = bytes.subarray(contentStart, contentEnd);
  const tagName = getTagName(tagClass, tagNumber, constructed);

  // ---- 4. Value Decoding & DER Rules ----
  let decoded = null;
  let oid = null;
  let oidInfo = null;
  let encapsulated = null;

  if (tagClass === 0 && !constructed) {
    switch (tagNumber) {
      case 0x01: { // BOOLEAN
        if (valueBytes.length !== 1) {
          throw new Error(`偏移 ${start} 处 BOOLEAN 长度必须为 1 字节（实际 ${valueBytes.length} 字节）`);
        }
        const rawByte = valueBytes[0];
        if (rawByte !== 0x00 && rawByte !== 0xff) {
          const msg = `偏移 ${start} 处 BOOLEAN 字节为 0x${rawByte.toString(16).padStart(2, "0")}（DER X.690 §11.1 要求仅 0x00 或 0xFF）`;
          if (ctx.strictDer) throw new Error(msg);
          pushWarn("DER_NON_CANONICAL_BOOLEAN", msg);
        }
        decoded = { type: "boolean", value: rawByte !== 0x00, rawByte };
        break;
      }
      case 0x02: // INTEGER
      case 0x0a: { // ENUMERATED
        const info = decodeIntegerBytes(valueBytes, { strictDer: ctx.strictDer });
        for (const w of info.warnings) pushWarn(w.code, `偏移 ${start}: ${w.message}`);
        decoded = {
          type: tagNumber === 0x02 ? "integer" : "enumerated",
          decimal: info.decimal,
          isNegative: info.isNegative,
          byteLength: info.byteLength,
          bitLength: info.bitLength,
          magnitudeHex: info.magnitudeHex,
        };
        break;
      }
      case 0x03: { // BIT STRING
        if (valueBytes.length < 1) {
          throw new Error(`偏移 ${start} 处 BIT STRING 缺少未使用位数字节`);
        }
        const unusedBits = valueBytes[0];
        if (unusedBits > 7) {
          throw new Error(`偏移 ${start} 处 BIT STRING unusedBits=${unusedBits} 非法（X.690 §8.6.2.2 要求 0..7）`);
        }
        const bitPayload = valueBytes.subarray(1);
        if (bitPayload.length === 0 && unusedBits !== 0) {
          throw new Error(`偏移 ${start} 处空 BIT STRING 的 unusedBits 必须为 0（实际 ${unusedBits}）`);
        }
        if (unusedBits > 0 && bitPayload.length > 0) {
          const mask = (1 << unusedBits) - 1;
          if ((bitPayload[bitPayload.length - 1] & mask) !== 0) {
            const msg = `偏移 ${start} 处 BIT STRING 末字节的 ${unusedBits} 个未用位含非零位（违反 DER X.690 §11.2.1）`;
            if (ctx.strictDer) throw new Error(msg);
            pushWarn("DER_BITSTRING_NONZERO_UNUSED_BITS", msg);
          }
        }
        const totalBits = bitPayload.length * 8 - unusedBits;
        decoded = {
          type: "bitString",
          unusedBits,
          byteLength: bitPayload.length,
          bitLength: totalBits,
          payloadHex: toHex(bitPayload),
        };
        if (ctx.expandNested && unusedBits === 0 && looksPlausibleEmbeddedDer(bitPayload)) {
          encapsulated = tryExpandEmbeddedDer(bitPayload, depth + 1, ctx);
        }
        break;
      }
      case 0x04: { // OCTET STRING
        decoded = {
          type: "octetString",
          byteLength: valueBytes.length,
          asciiPreview: isMostlyPrintableAscii(valueBytes) ? TD_LATIN1.decode(valueBytes) : null,
        };
        if (ctx.expandNested && looksPlausibleEmbeddedDer(valueBytes)) {
          encapsulated = tryExpandEmbeddedDer(valueBytes, depth + 1, ctx);
        }
        break;
      }
      case 0x05: { // NULL
        if (valueBytes.length !== 0) {
          throw new Error(`偏移 ${start} 处 NULL 类型长度必须为 0（实际 ${valueBytes.length} 字节，X.690 §8.8.2）`);
        }
        decoded = { type: "null", value: null };
        break;
      }
      case 0x06: // OBJECT IDENTIFIER
      case 0x0d: { // RELATIVE-OID
        const info = decodeOidBytes(valueBytes, { relative: tagNumber === 0x0d, strictDer: ctx.strictDer });
        for (const w of info.warnings) pushWarn(w.code, `偏移 ${start}: ${w.message}`);
        oid = info.oid;
        oidInfo = info.info;
        ctx.oids.set(oid, oidInfo);
        decoded = {
          type: tagNumber === 0x06 ? "oid" : "relativeOid",
          oid,
          short: oidInfo?.short || null,
          nameEn: oidInfo?.nameEn || null,
          nameZh: oidInfo?.nameZh || null,
          category: oidInfo?.category || null,
        };
        break;
      }
      case 0x0c:
      case 0x12:
      case 0x13:
      case 0x14:
      case 0x15:
      case 0x16:
      case 0x19:
      case 0x1a:
      case 0x1b:
      case 0x1c:
      case 0x1e: {
        const s = decodeStringValue(tagNumber, valueBytes, { strictDer: ctx.strictDer });
        for (const w of s.warnings) pushWarn(w.code, `偏移 ${start}: ${w.message}`);
        decoded = { type: "string", stringType: tagName, value: s.text };
        break;
      }
      case 0x17:
      case 0x18: {
        const t = decodeAsn1Time(tagNumber, valueBytes, { strictDer: ctx.strictDer });
        for (const w of t.warnings) pushWarn(w.code, `偏移 ${start}: ${w.message}`);
        decoded = { type: "time", timeType: tagName, raw: t.raw, iso: t.iso };
        break;
      }
      default: {
        decoded = {
          type: "primitive",
          byteLength: valueBytes.length,
          asciiPreview: isMostlyPrintableAscii(valueBytes) ? TD_LATIN1.decode(valueBytes) : null,
        };
      }
    }
  } else if (!constructed) {
    // Non-universal primitive (Context [n], Application [n], Private [n])
    decoded = {
      type: "taggedPrimitive",
      byteLength: valueBytes.length,
      asciiPreview: isMostlyPrintableAscii(valueBytes) ? TD_LATIN1.decode(valueBytes) : null,
    };
  }

  return {
    offset: start,
    end: nodeEnd,
    headerLength,
    contentLength,
    totalLength: nodeEnd - start,
    depth,
    tagHex,
    tagClass,
    tagClassName: ASN1_TAG_CLASSES[tagClass],
    constructed,
    tagNumber,
    tagName,
    indefinite,
    rawHex: toHex(bytes.subarray(start, nodeEnd)),
    valueHex: toHex(valueBytes),
    decoded,
    oid,
    oidInfo,
    children,
    encapsulated,
    warnings: nodeWarnings,
  };
}

function tryExpandEmbeddedDer(innerBytes, nextDepth, parentCtx) {
  if (nextDepth > parentCtx.maxDepth || parentCtx.nodeCount >= parentCtx.maxNodes) return null;
  const probeCtx = {
    strictDer: true, // encapsulated heuristic requires clean strict DER to avoid false positives
    expandNested: parentCtx.expandNested,
    maxDepth: parentCtx.maxDepth,
    maxNodes: parentCtx.maxNodes,
    nodeCount: parentCtx.nodeCount,
    maxSeenDepth: parentCtx.maxSeenDepth,
    warnings: [],
    oids: new Map(),
  };
  try {
    const roots = [];
    let pos = 0;
    while (pos < innerBytes.length) {
      const n = parseNode(innerBytes, pos, innerBytes.length, nextDepth, probeCtx);
      roots.push(n);
      pos = n.end;
      if (roots.length > 1) return null; // embedded DER objects in X.509/PKCS are single root TLV
    }
    if (pos !== innerBytes.length || roots.length !== 1 || probeCtx.warnings.length > 0) return null;
    // Commit node count, depth, and discovered OIDs into parent context
    parentCtx.nodeCount = probeCtx.nodeCount;
    if (probeCtx.maxSeenDepth > parentCtx.maxSeenDepth) parentCtx.maxSeenDepth = probeCtx.maxSeenDepth;
    for (const [k, v] of probeCtx.oids.entries()) parentCtx.oids.set(k, v);
    return roots;
  } catch {
    return null;
  }
}

/**
 * Parse a single binary Uint8Array DER/BER buffer into a structured AST.
 */
export function parseAsn1Der(bytes, options = {}) {
  const u8 = normalizeBytesArg(bytes);
  if (!u8 || u8.length === 0) {
    throw new Error("DER 字节流为空");
  }
  const maxBytes = Math.min(Number(options.maxBytes || ASN1_LIMITS.maxBytes), ASN1_LIMITS.maxBytes);
  if (u8.length > maxBytes) {
    throw new Error(`输入体积 ${u8.length} 字节超过安全上限 ${maxBytes} 字节`);
  }
  const startIndex = Math.max(0, Math.floor(Number(options.startIndex || 0)));
  if (startIndex >= u8.length) {
    throw new Error(`起始偏移 startIndex=${startIndex} 超出字节长度 ${u8.length}`);
  }
  const slice = startIndex > 0 ? u8.subarray(startIndex) : u8;

  const ctx = {
    strictDer: Boolean(options.strictDer),
    expandNested: options.expandNested !== false,
    maxDepth: Math.min(Math.max(1, Math.floor(Number(options.maxDepth || ASN1_LIMITS.maxDepth))), ASN1_LIMITS.maxDepth),
    maxNodes: Math.min(Math.max(1, Math.floor(Number(options.maxNodes || ASN1_LIMITS.maxNodes))), ASN1_LIMITS.maxNodes),
    nodeCount: 0,
    maxSeenDepth: 0,
    warnings: [],
    oids: new Map(),
  };

  const roots = [];
  let pos = 0;
  let trailingHex = "";
  let trailingByteLength = 0;

  // First root must parse cleanly (throws on invalid/truncated DER)
  const first = parseNode(slice, 0, slice.length, 0, ctx);
  roots.push(first);
  pos = first.end;

  // Handle any trailing bytes after the primary root TLV
  if (pos < slice.length) {
    if (ctx.strictDer) {
      throw new Error(`主 TLV 在偏移 ${pos} 结束后仍有 ${slice.length - pos} 字节尾随数据（严格 DER 模式拒绝尾随字节）`);
    }
    const extraStart = pos;
    let parsedAllTrailing = true;
    const extraRoots = [];
    while (pos < slice.length) {
      try {
        const nextNode = parseNode(slice, pos, slice.length, 0, ctx);
        extraRoots.push(nextNode);
        pos = nextNode.end;
      } catch {
        parsedAllTrailing = false;
        break;
      }
    }
    if (parsedAllTrailing && extraRoots.length) {
      roots.push(...extraRoots);
      ctx.warnings.push({
        offset: extraStart,
        code: "TRAILING_MULTI_ROOT",
        message: `偏移 ${extraStart} 后存在 ${extraRoots.length} 个额外顶层 TLV 节点（共 ${slice.length - extraStart} 字节）`,
      });
    } else {
      trailingByteLength = slice.length - extraStart;
      trailingHex = toHex(slice.subarray(extraStart));
      ctx.warnings.push({
        offset: extraStart,
        code: "TRAILING_BYTES",
        message: `偏移 ${extraStart} 后存在 ${trailingByteLength} 字节未解析的尾随多余字节`,
      });
    }
  }

  return {
    byteLength: slice.length,
    startIndex,
    roots,
    nodeCount: ctx.nodeCount,
    maxDepth: ctx.maxSeenDepth,
    oids: [...ctx.oids.entries()].map(([oid, info]) => ({
      oid,
      short: info?.short || null,
      nameEn: info?.nameEn || null,
      nameZh: info?.nameZh || null,
      category: info?.category || null,
    })),
    warnings: ctx.warnings,
    trailingByteLength,
    trailingHex,
    strictDerCompliant: ctx.warnings.length === 0,
  };
}

/**
 * Full end-to-end parser for string / PEM / Hex / Base64 / Uint8Array inputs.
 */
export function parseAsn1Input(input, options = {}) {
  const decoded = decodeAsn1Input(input, options);
  const blocks = [];
  let totalBytes = 0;
  let totalNodes = 0;
  let maxDepth = 0;
  const allWarnings = [];
  const oidMap = new Map();

  for (const blk of decoded.blocks) {
    const parsed = parseAsn1Der(blk.bytes, options);
    totalBytes += parsed.byteLength;
    totalNodes += parsed.nodeCount;
    if (parsed.maxDepth > maxDepth) maxDepth = parsed.maxDepth;
    for (const w of parsed.warnings) {
      allWarnings.push({ blockIndex: blk.index, pemLabel: blk.pemLabel, ...w });
    }
    for (const o of parsed.oids) {
      if (!oidMap.has(o.oid)) oidMap.set(o.oid, o);
    }
    blocks.push({
      index: blk.index,
      sourceKind: blk.sourceKind,
      pemLabel: blk.pemLabel,
      ...parsed,
    });
  }

  return {
    schemaVersion: 1,
    standard: "ITU-T X.690 (02/2021) / ISO/IEC 8825-1:2021",
    inputFormat: decoded.inputFormat,
    strictDer: Boolean(options.strictDer),
    expandNested: options.expandNested !== false,
    summary: {
      blockCount: blocks.length,
      totalBytes,
      totalNodes,
      maxDepth,
      distinctOidCount: oidMap.size,
      warningCount: allWarnings.length,
      derCompliant: allWarnings.length === 0,
    },
    oids: [...oidMap.values()],
    warnings: allWarnings,
    blocks,
  };
}

// ============================================================
// Output Formatters (tree / json / summary)
// ============================================================

function previewHex(hex, limitChars = 80) {
  if (!hex) return "";
  if (hex.length <= limitChars) return hex;
  return `${hex.slice(0, limitChars)}… (${hex.length / 2} B total)`;
}

function formatDecodedValue(node, { fullHex = false } = {}) {
  const d = node.decoded;
  if (!d) return "";
  switch (d.type) {
    case "boolean":
      return d.value ? "TRUE" : "FALSE";
    case "integer":
    case "enumerated": {
      if (d.byteLength <= 16) {
        return `${d.decimal} (0x${d.magnitudeHex.toUpperCase()}, ${d.bitLength} bit)`;
      }
      const hexDisp = fullHex ? d.magnitudeHex.toUpperCase() : previewHex(d.magnitudeHex.toUpperCase(), 64);
      return `${d.isNegative ? "-" : ""}0x${hexDisp} (${d.byteLength} B / ${d.bitLength} bit)`;
    }
    case "bitString": {
      const hexDisp = fullHex ? d.payloadHex : previewHex(d.payloadHex, 64);
      return `unusedBits=${d.unusedBits}, ${d.bitLength} bit (${d.byteLength} B)${hexDisp ? ` : ${hexDisp}` : ""}`;
    }
    case "octetString": {
      if (d.asciiPreview && d.byteLength <= 80) {
        return `${d.byteLength} B "${d.asciiPreview}" (${previewHex(node.valueHex, 48)})`;
      }
      const hexDisp = fullHex ? node.valueHex : previewHex(node.valueHex, 64);
      return `${d.byteLength} B${hexDisp ? ` : ${hexDisp}` : ""}`;
    }
    case "null":
      return "NULL";
    case "oid":
    case "relativeOid": {
      if (d.short || d.nameZh) {
        const label = [d.short, d.nameZh].filter(Boolean).join(" · ");
        return `${d.oid} (${label})`;
      }
      return d.oid;
    }
    case "string":
      return JSON.stringify(d.value);
    case "time":
      return `${d.iso} (raw: ${d.raw})`;
    case "taggedPrimitive":
    case "primitive": {
      if (d.asciiPreview && d.byteLength <= 96) {
        return `${d.byteLength} B "${d.asciiPreview}"`;
      }
      const hexDisp = fullHex ? node.valueHex : previewHex(node.valueHex, 64);
      return `${d.byteLength} B${hexDisp ? ` : ${hexDisp}` : ""}`;
    }
    default:
      return "";
  }
}

function renderNodeLines(node, lines, prefixIndent = "", opts = {}) {
  const offStr = String(node.offset).padStart(4, " ");
  const lenStr = node.indefinite ? "indef" : String(node.contentLength).padStart(4, " ");
  const form = node.constructed ? "cons" : "prim";
  const indent = "  ".repeat(node.depth);
  const val = formatDecodedValue(node, opts);
  const warnFlag = node.warnings.length ? ` [WARN: ${node.warnings.map((w) => w.code).join(",")}]` : "";
  const head = `${prefixIndent}${offStr}:d=${node.depth}  hl=${node.headerLength} l=${lenStr} ${form}: ${indent}${node.tagName}`;
  lines.push(val ? `${head} : ${val}${warnFlag}` : `${head}${warnFlag}`);

  if (node.children && node.children.length) {
    for (const ch of node.children) renderNodeLines(ch, lines, prefixIndent, opts);
  }
  if (node.encapsulated && node.encapsulated.length) {
    lines.push(`${prefixIndent}    ${" ".repeat(18)}${indent}  └─ [encapsulated DER]`);
    for (const inner of node.encapsulated) renderNodeLines(inner, lines, prefixIndent, opts);
  }
}

export function formatAsn1Tree(result, opts = {}) {
  const lines = [];
  lines.push(`=== ASN.1 / DER TLV Parse (${result.standard}) ===`);
  lines.push(
    `Input: ${result.inputFormat.toUpperCase()} | Blocks: ${result.summary.blockCount} | Bytes: ${result.summary.totalBytes} | ` +
    `Nodes: ${result.summary.totalNodes} | MaxDepth: ${result.summary.maxDepth} | ` +
    `DER: ${result.summary.derCompliant ? "COMPLIANT" : `WARNINGS (${result.summary.warningCount})`}`
  );

  for (const blk of result.blocks) {
    lines.push("");
    const blkTitle = blk.pemLabel
      ? `--- Block #${blk.index + 1} [PEM: ${blk.pemLabel}] (${blk.byteLength} B) ---`
      : `--- Block #${blk.index + 1} [${blk.sourceKind.toUpperCase()}] (${blk.byteLength} B) ---`;
    lines.push(blkTitle);
    for (const root of blk.roots) {
      renderNodeLines(root, lines, "", opts);
    }
    if (blk.trailingByteLength > 0) {
      lines.push(`[TRAILING] ${blk.trailingByteLength} unparsed trailing bytes: ${previewHex(blk.trailingHex, 80)}`);
    }
  }

  if (result.oids.length) {
    lines.push("");
    lines.push(`=== Discovered OIDs (${result.oids.length}) ===`);
    for (const o of result.oids) {
      const desc = o.short ? `${o.short} — ${o.nameZh || o.nameEn}` : "(unknown OID)";
      lines.push(`  ${o.oid.padEnd(28, " ")} ${desc}`);
    }
  }

  if (result.warnings.length) {
    lines.push("");
    lines.push(`=== DER / Structure Warnings (${result.warnings.length}) ===`);
    for (const w of result.warnings) {
      lines.push(`  [${w.code}] Block #${w.blockIndex + 1} @${w.offset}: ${w.message}`);
    }
  }

  return lines.join("\n");
}

export function formatAsn1Summary(result) {
  const lines = [];
  lines.push(`=== ASN.1 / DER Structure Summary (${result.standard}) ===`);
  lines.push(`Input Format    : ${result.inputFormat}`);
  lines.push(`Total Blocks    : ${result.summary.blockCount}`);
  lines.push(`Total Bytes     : ${result.summary.totalBytes}`);
  lines.push(`Total TLV Nodes : ${result.summary.totalNodes}`);
  lines.push(`Max Nesting     : ${result.summary.maxDepth}`);
  lines.push(`DER Compliance  : ${result.summary.derCompliant ? "PASS (no DER violations)" : `WARN (${result.summary.warningCount} warning(s))`}`);

  lines.push("");
  lines.push("--- Blocks ---");
  for (const blk of result.blocks) {
    const topTypes = blk.roots.map((r) => `${r.tagName}(${r.totalLength}B)`).join(", ");
    lines.push(
      `  #${blk.index + 1} ${blk.pemLabel ? `PEM(${blk.pemLabel})` : blk.sourceKind.toUpperCase()} : ` +
      `${blk.byteLength} B, ${blk.nodeCount} nodes, maxDepth=${blk.maxDepth}, root=${topTypes}` +
      (blk.trailingByteLength ? `, trailing=${blk.trailingByteLength}B` : "")
    );
  }

  lines.push("");
  lines.push(`--- OID Inventory (${result.oids.length}) ---`);
  if (!result.oids.length) {
    lines.push("  (none)");
  } else {
    for (const o of result.oids) {
      const tag = o.category ? `[${o.category}] ` : "";
      const label = o.short ? `${o.short} | ${o.nameEn} | ${o.nameZh}` : "Unknown OID";
      lines.push(`  ${o.oid.padEnd(28, " ")} ${tag}${label}`);
    }
  }

  if (result.warnings.length) {
    lines.push("");
    lines.push(`--- Warnings (${result.warnings.length}) ---`);
    for (const w of result.warnings) {
      lines.push(`  [${w.code}] Block #${w.blockIndex + 1} @${w.offset}: ${w.message}`);
    }
  }
  return lines.join("\n");
}

export function formatAsn1Json(result) {
  return JSON.stringify(result, null, 2);
}

// Legacy generic Key-Length-Value mode compatibility (for older recipes using tlvMode="tlv")
function parseGenericTlvLegacy(input, p) {
  const decoded = decodeAsn1Input(input, { inputFormat: p.inputFormat || "auto", rawBytes: p.rawBytes });
  const der = decoded.blocks[0].bytes;
  const keySize = Math.max(0, Number(p.keySize != null ? p.keySize : 1));
  const lengthSize = Math.max(0, Number(p.lengthSize != null ? p.lengthSize : 1));
  const useBER = p.useBER === true;
  if (keySize <= 0 && lengthSize <= 0) throw new Error("Type or Length size must be greater than 0");
  let pos = 0;
  const data = [];
  while (pos < der.length) {
    let key;
    if (keySize > 0) {
      key = [];
      for (let i = 0; i < keySize && pos < der.length; i++) key.push(der[pos++]);
    }
    let length = 0;
    if (useBER) {
      const first = der[pos++];
      if (first === undefined) break;
      if (first & 0x80) {
        const n = first & 0x7f;
        for (let i = 0; i < n && pos < der.length; i++) length = length * 256 + der[pos++];
      } else {
        length = first;
      }
    } else {
      for (let i = 0; i < lengthSize && pos < der.length; i++) length += der[pos++] * Math.pow(256, i);
    }
    const value = [];
    for (let i = 0; i < length && pos < der.length; i++) value.push(der[pos++]);
    data.push({ key, length, value });
  }
  return JSON.stringify(data, null, 2);
}

export function asn1ParseRun(text, p = {}) {
  if (p && p.tlvMode === "tlv") return parseGenericTlvLegacy(text, p);
  const res = parseAsn1Input(text, {
    rawBytes: p?.rawBytes,
    inputFormat: p?.inputFormat || "auto",
    strictDer: Boolean(p?.strictDer),
    expandNested: p?.expandNested !== false,
    startIndex: p?.startIndex || 0,
  });
  const outFmt = String(p?.outputFormat || "tree").toLowerCase();
  if (outFmt === "json") return formatAsn1Json(res);
  if (outFmt === "summary") return formatAsn1Summary(res);
  return formatAsn1Tree(res);
}

// ============================================================
// Operation Registration (cat: "asym", actionKind: "analyze", run: "inspect")
// ============================================================

register({
  id: "asn1Parse",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"inputFormat"}}},
  metadataVersion: 1,
  actionKind: "analyze",
  actionVerbs: { run: "inspect" },
  tags: ["domain:cryptography", "domain:analysis", "scope:format", "data:structured", "data:bytes"],
  cat: "asym",
  acceptsBytes: true,
  name: "ASN.1 / DER 结构解析（X.690）",
  desc: "独立通用 ITU-T X.690 (02/2021) ASN.1 DER/BER TLV 递归解析器：支持自动识别或指定 PEM（含多块）、Hex、Base64 与原始二进制文件；解析四类标签与高编号长标签、定长与 BER 不定长、任意精度 INTEGER、BIT/OCTET STRING、UTCTime/GeneralizedTime、全套字符串类型与 135+ 国密/PKI/PQC 权威 OID 字典；支持内嵌 DER 递归展开与严格 DER 合规校验，输出缩进树、JSON AST 或高层摘要",
  params: [
    {
      key: "inputFormat",
      label: "输入格式",
      labelKey: "op.asn1Parse.param.inputFormat",
      type: "select",
      default: "auto",
      options: [
        { value: "auto", label: "自动识别（PEM / Hex / Base64 / 原始字节）", labelKey: "op.asn1Parse.inputFormat.auto" },
        { value: "pem", label: "PEM 文本块（支持多块）", labelKey: "op.asn1Parse.inputFormat.pem" },
        { value: "hex", label: "Hex 十六进制", labelKey: "op.asn1Parse.inputFormat.hex" },
        { value: "base64", label: "Base64 编码", labelKey: "op.asn1Parse.inputFormat.base64" },
        { value: "raw", label: "原始二进制字节（上传文件）", labelKey: "op.asn1Parse.inputFormat.raw" },
      ],
    },
    {
      key: "outputFormat",
      label: "输出格式",
      labelKey: "op.asn1Parse.param.outputFormat",
      type: "select",
      default: "tree",
      options: [
        { value: "tree", label: "缩进 TLV 树（偏移/头长/体长/OID 语义）", labelKey: "op.asn1Parse.outputFormat.tree" },
        { value: "json", label: "可机读 JSON AST", labelKey: "op.asn1Parse.outputFormat.json" },
        { value: "summary", label: "高层结构与 OID 摘要", labelKey: "op.asn1Parse.outputFormat.summary" },
      ],
    },
    {
      key: "strictDer",
      label: "严格 DER 合规模式（拒绝 BER 不定长、非最小编码与尾随字节）",
      labelKey: "op.asn1Parse.param.strictDer",
      type: "bool",
      default: false,
    },
    {
      key: "expandNested",
      label: "递归展开 OCTET STRING / BIT STRING 内嵌 DER 结构",
      labelKey: "op.asn1Parse.param.expandNested",
      type: "bool",
      default: true,
    },
    {
      key: "startIndex",
      label: "起始字节偏移（可选）",
      labelKey: "op.asn1Parse.param.startIndex",
      type: "number",
      default: 0,
    },
  ],
  run: asn1ParseRun,
});
