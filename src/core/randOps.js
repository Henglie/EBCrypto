/*
 * randOps.js — 「消耗随机性」的 op 白名单（零 DOM / 零副作用 / 可 Node 直测）。
 *
 * 用途：UI 只对这些 op 显示【增强随机性】开关。其余 op（Base64 / 摩斯 / 哈希 / 纯
 * 编码等）根本不取随机字节，开关挂上去是纯噪音，也会破坏「开关=随机源控制」的语义。
 *
 * 判据（本清单的唯一依据 = 实测，不靠命名/直觉）：
 *   ① 该 op 的算法路径（含传递依赖如 primeGen / pairing）最终调用 randSource.randomBytes，且
 *   ② 调用发生在「生成随机值」的语义下（密钥 / nonce / IV / salt / 随机填充等）。
 *   验证方法（可复跑）：给 crypto.getRandomValues 打桩或切至无缓冲 SERVER 模式，
 *   真跑每个 op 看是否命中；对「需密钥而早退」的 sign/encrypt 类，用静态调用点补判。
 *
 * ⚠ 维护：新增任何「会取随机数」的 op（密钥生成 / 签名 / 加密 / 加盐 / 随机数），
 *   必须把它的 id 加进来，否则用户拿不到增强随机性开关。改动后跑
 *   审计脚本确保白名单与实际调用点一致。
 *
 * ⚠ 已知未纳入：外部库或 WebCrypto 内部随机（openpgp.js / sjcl.js / abracadabra-cn / WebCrypto）——
 *   见文末 `RAND_OPS_EXTERNAL`：不显示开关，改为在参数区告知用户原因。
 */

/** 消耗随机性的 op id 集合（冻结，防运行期误改）。 */
export const RAND_OPS = Object.freeze(new Set([
  'schnorrProof', 'dleqProof', 'sigmaComposeProof', 'bulletproofRangeProve',
  // —— 现代密码·非对称：密钥生成 / 参数生成 ——
  "blsKeyGen", "dsaParamGen", "ecdsaKeyGen", "ed25519KeyGen", "ed448KeyGen", "x448KeyGen",
  "elgamalKeyGen", "falconKeyGen", "hqcKeyGen", "mldsaKeyGen", "mlkemKeyGen", "ntruKeyGen", "paillierKeyGen",
  "primeGen", "rsaGenKeyPair", "schnorrKeyGen", "slhdsaKeyGen", "sm2KeyGen", "sm9KeyGen", "x25519KeyGen",
  "xmssKeyGen", "lmsKeyGen", "frodoKemKeyGen", "mcelieceKeyGen", "bikeKemKeyGen", "xwingKeyGen", "tlsHybridKemKeyGen", "mayoKeyGen",
  // —— 现代密码·非对称：签名 / 加密 / 封装 / 交换（含随机 nonce、salt、IV）——
  "dsaSign", "ecdsaSign", "ed448Sign", "falconSign", "fndsaDraftSign", "gostSign", "lmsSign", "mayoSign", "mldsaSign", "rsaSign",
  "schnorrSign", "slhdsaSign", "sm2Sign", "sm2CoopSign", "sm2Cipher", "sm2KeyExchange",
  "sm9Sign", "sm9Cipher", "sm9KeyEncaps", "sm9KeyExchange", "classicDh", "certIssue", "certReplace", "cmsSignEnvelope",
  "hqc", "mlkemEncaps", "frodoKemEncaps", "mcelieceEncaps", "bikeKemEncaps", "ntru", "paillierCipher", "xwingEncaps", "tlsHybridKemEncaps",
  "lsagSign", "pedersenCommit", "feldmanVss", "jweEncrypt", "jweCipher",
  "rsaOaepEnc", "hpkeSeal",
  // —— 分组 / 流密码与对称封装（随机 IV / salt）——
  "ascon", "fernet", "emojiAes", "yueChang", "dxBase64", "rabbit", "opensslDec", "sssEFs",
  // —— 口令 / 派生 / 隐写 / 共享（随机 salt / 系数）——
  "bcrypt", "shamir", "stegpy", "txtmoji", "fuyouyue", "tianshu",
  // 随曰 salt/nonce 与 StegoX PBKDF2 salt/AES-GCM IV 均经统一随机源取数：
  // 随曰运行时已命中审计；StegoX 需密钥早退，按静态调用点补判。二者都应让用户拿到增强随机性开关。
  "suiyue", "stegox", "zakoMystery",
  // —— 随机数工具本体 ——
  "randomSeed", "generateUuid",
  // —— 自研 / 教学仿真 / 复古编码 / 分析工具中带随机成分（统一接入 randSource）——
  "elgamal", "knapsack", "xiangyue", "xiangyueEnc", "foyu", "bigCalc", "bb84Qkd", "bfvToy", "mpcToy", "primeInspector", "hajimiCode", "hajimiCipher", "dataPadding", "lc4", "mirdek", "ciphersaber",
]));

/**
 * 该 op 是否消耗随机性（据此决定是否显示增强随机性开关）。
 * @param {string} opId
 * @returns {boolean}
 */
export function opUsesRandom(opId) {
  return RAND_OPS.has(String(opId));
}

/**
 * 豁免集：确实消耗随机性、但有意不显示增强随机性开关的 op。
 *   - randomSecure：它就是「增强随机安全」本体，自带档位选择参数；再挂开关会重复且互相打架。
 */
export const RAND_OPS_EXEMPT = Object.freeze(new Set(["randomSecure"]));

/**
 * 「随机在外部内置库或 WebCrypto 内部生成、不受统一随机源控制」的 op → 来源名。
 * 这些 op 不经过 randSource，开关挂上去也管不了，故不显示开关；改为在参数区显示说明，
 * 明确告诉用户为何没有该开关：
 *   - pgpGenKeyPair / pgp / pgpEncrypt / pgpEncryptAndSign：OpenPGP.js 内部取原生随机；
 *   - pixelJihad：SJCL 内置 PRNG；
 *   - moyue：Abracadabra 库内自有随机；
 *   - jwsSign：ES256 路径由 WebCrypto SubtleCrypto 内部生成随机 ECDSA nonce。
 */
export const RAND_OPS_EXTERNAL = Object.freeze(new Map([
  ["pgpGenKeyPair", "OpenPGP.js"],
  ["pgp", "OpenPGP.js"],
  ["pgpEncrypt", "OpenPGP.js"],
  ["pgpEncryptAndSign", "OpenPGP.js"],
  ["pixelJihad", "SJCL"],
  ["moyue", "Abracadabra"],
  ["jwsSign", "WebCrypto"],
]));

/** 该 op 的随机是否来自内置第三方库或 WebCrypto（据此显示「为何没有开关」的说明）。 */
export function opExternalRand(opId) {
  return RAND_OPS_EXTERNAL.has(String(opId));
}

/** 取该 op 随机来源的库名（无则空串）。 */
export function externalRandLib(opId) {
  return RAND_OPS_EXTERNAL.get(String(opId)) || "";
}
