/*
 * edu-classic-dh.js — classicDh 中文科普卡分片。
 * 契约：纯数据导出对象、无 import、无副作用；aka >= 12；所有示例附可执行 run 规格。
 */
export default {
  classicDh: {
    what: "经典有限域 Diffie-Hellman（DH）密钥协商：通信双方在模大素数 $p$ 的乘法群 $\\mathbb{Z}_p^*$ 中各自选择私钥、交换公钥 $Y = g^x \\bmod p$，独立算出同一份共享密钥 $S = g^{x_A x_B} \\bmod p$。",
    principle: "Diffie-Hellman（RFC 2631 / RFC 3526）是最早的公钥密钥协商协议之一，其安全性建立在有限域离散对数难题（DLP）与计算性 Diffie-Hellman 假设（CDH）之上：已知公开参数 $(p, g)$ 以及 $g^a \\bmod p$、$g^b \\bmod p$，在不泄露私钥 $a, b$ 的前提下难以算出 $g^{ab} \\bmod p$。\n\n实际工程（TLS / IPSec IKE / SSH）普遍选用 RFC 3526 定义的固定 MODP 安全素数群（$p = 2q + 1$，其中 $q$ 同为素数），此时生成元 $g = 2$ 生成阶为 $q$ 的素数阶子群。若接收方不校验证书或对端公钥范围，攻击者可发送 $Y_{\\text{peer}} \\in \\{0, 1, p-1\\}$ 实施小子群攻击，将共享密钥压成可预测的小值，因此必须强制校验 $1 < Y_{\\text{peer}} < p - 1$，并在安全素数子群上额外校验 $Y_{\\text{peer}}^q \\equiv 1 \\pmod p$。",
    formulas: [
      { tex: "Y_A = g^{x_A} \\bmod p, \\qquad Y_B = g^{x_B} \\bmod p", caption: "双方公钥推导（1 < x < p - 1）" },
      { tex: "S = Y_B^{x_A} \\bmod p = (g^{x_B})^{x_A} \\bmod p = Y_A^{x_B} \\bmod p", caption: "协商共享密钥（对称同构验证）" },
      { tex: "1 < Y_{\\text{peer}} < p - 1 \\quad \\land \\quad Y_{\\text{peer}}^{(p-1)/2} \\equiv 1 \\pmod p", caption: "RFC 3526 安全素数子群与边界校验" },
    ],
    usage: "参数 `mode` 支持四档：\n- `keygen`：选定 RFC 3526 参数组（`modp2048`/`modp3072`/`modp4096`/`modp1536`、`small_demo` 或 `custom`）自动用统一随机源生成私钥 $x$ 与公钥 $Y$；\n- `computePub`：确定性由私钥 $x$ 算出公钥 $Y = g^x \\bmod p$；\n- `deriveShared`：填入本方私钥 `privKey` 与对端公钥 `peerPub`（或放在主输入框），校验合法性后派生共享密钥 $S$；\n- `verifyParams`：核查模数 $p$ 素性、安全素数性质 $q=(p-1)/2$、生成元范围与公钥子群成员资格。`inEnc`/`outEnc` 均支持 `hex`、`dec` 与 `base64`。",
    examples: [
      {
        in: "",
        param: "mode=computePub, group=custom, p=23, g=5, privKey=6, inEnc=dec, outEnc=dec",
        out: "=== Classic Diffie-Hellman Public Key Derivation ===\nGroup     : 自定义 FFC (g=5) (5-bit)\nFormat    : dec\nPublic Y  : 8",
        desc: "小素数演示参数 p=23, g=5, x=6 计算得公钥 Y = 5^6 mod 23 = 8",
        run: {
          dir: "run",
          params: {
            mode: "computePub",
            group: "custom",
            p: "23",
            g: "5",
            privKey: "6",
            inEnc: "dec",
            outEnc: "dec",
          },
          match: "exact",
        },
      },
      {
        in: "",
        param: "mode=deriveShared, group=custom, p=23, g=5, privKey=6, peerPub=19, inEnc=dec, outEnc=dec",
        out: "Shared S  : 2",
        desc: "对方 x_B=15 时 Y_peer = 5^15 mod 23 = 19，本方算出共享密钥 S = 19^6 mod 23 = 2",
        run: {
          dir: "run",
          params: {
            mode: "deriveShared",
            group: "custom",
            p: "23",
            g: "5",
            privKey: "6",
            peerPub: "19",
            inEnc: "dec",
            outEnc: "dec",
          },
          match: "contains",
        },
      },
      {
        in: "",
        param: "mode=verifyParams, group=small_demo",
        out: "Verdict      : PASS",
        desc: "校验 128 位教学安全素数演示组 p=2q+1、生成元 g=2 与子群阶",
        run: {
          dir: "run",
          params: {
            mode: "verifyParams",
            group: "small_demo",
          },
          match: "contains",
        },
      },
    ],
    tips: [
      "直接将共享密钥 $S$ 原样用作 AES/SM4 密钥存在高比特分布偏差与多方交互隐患，工程中务必通过 `HKDF` 或 `SM3-KDF` 进行密钥派生后再使用。",
      "1024 位及以下 MODP 组已面临预计算指数演算攻击（Logjam），生产合规至少选用 `modp2048`（RFC 3526 Group 14）或更高等级。",
      "若题目或抓包中对端公钥恰好为 `0`、`1` 或 `p-1`，正常协议实现应直接拒绝；CTF 中常见以小素数参数或弱随机数 $x$ 考察离散对数还原。",
    ],
    aka: [
      "经典 DH", "Diffie-Hellman", "MODP DH", "有限域 DH", "FFC DH",
      "RFC 3526", "Group 14", "modp2048", "modp3072", "modp4096",
      "modp1536", "DH 密钥交换", "迪菲赫尔曼密钥协商", "Classic Diffie-Hellman",
    ],
  },
};
