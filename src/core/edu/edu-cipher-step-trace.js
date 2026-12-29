/*
 * edu-cipher-step-trace.js — 分组密码轮级过程追踪（SM4 / AES）科普卡（中文）。
 * 纯数据模块，无副作用、无 import。
 */
export default {
  cipherStepTrace: {
    what:
      "国密 SM4（GB/T 32907-2016）与国际标准 AES-128/192/256（FIPS 197）的**轮级计算过程追踪工具**：" +
      "把密钥扩展的每一轮轮密钥以及分组加解密每一轮的 S 盒非线性替换、线性扩散 / 4×4 状态矩阵和 ECB/CBC/CTR/OFB/CFB 模式衔接过程完整展开，纯本地离线计算。",
    principle:
      "**1. SM4（GB/T 32907-2016，128 位分组 / 128 位密钥 / 32 轮）**\n" +
      "密钥扩展先用系统参数 $FK$ 与主密钥异或得 $K_{\\text{init}} = (MK_0 \\oplus FK_0, \\dots, MK_3 \\oplus FK_3)$，随后 32 轮以固定参数 $CK_i$ 迭代 $rk_i = K_{i+4} = K_i \\oplus T'(K_{i+1}\\oplus K_{i+2}\\oplus K_{i+3}\\oplus CK_i)$，其中合成置换 $T' = L' \\circ \\tau$。\n" +
      "加密主循环每轮计算 $X_{i+4} = X_i \\oplus T(X_{i+1}\\oplus X_{i+2}\\oplus X_{i+3}\\oplus rk_i)$（$T = L \\circ \\tau$），最后做一次反序变换 $R(X_{32},X_{33},X_{34},X_{35}) = (X_{35},X_{34},X_{33},X_{32})$。\n" +
      "其中非线性变换 $\\tau(A) = (\\mathrm{Sbox}(a_0), \\mathrm{Sbox}(a_1), \\mathrm{Sbox}(a_2), \\mathrm{Sbox}(a_3))$，线性变换分别为：\n" +
      "$L(B) = B \\oplus (B \\lll 2) \\oplus (B \\lll 10) \\oplus (B \\lll 18) \\oplus (B \\lll 24)$、$L'(B) = B \\oplus (B \\lll 13) \\oplus (B \\lll 23)$。\n\n" +
      "**2. AES-128 / 192 / 256（FIPS 197，128 位分组 / $N_r \\in \\{10, 12, 14\\}$ 轮）**\n" +
      "明文分组按**列主序**排成 $4\\times 4$ 字节矩阵 $s_{r,c} = b_{r+4c}$。密钥扩展由初始 $N_k \\in \\{4, 6, 8\\}$ 个 32 位字通过 $\\mathrm{RotWord}$、$\\mathrm{SubWord}$ 与轮常量 $\\mathrm{Rcon}[i/N_k]$ 派生 $4(N_r+1)$ 个字并组装为 $N_r+1$ 个轮密钥。\n" +
      "加密先执行初始 $\\mathrm{AddRoundKey}$，随后每轮依次执行 $\\mathrm{SubBytes}$（$\\mathrm{GF}(2^8)$ 乘法逆元+仿射变换）、$\\mathrm{ShiftRows}$（按行循环左移）、$\\mathrm{MixColumns}$（第 $N_r$ 轮省略）和 $\\mathrm{AddRoundKey}$；ECB/CBC 解密按 FIPS 197 §5.3 标准逆密码依次执行 $\\mathrm{InvShiftRows}$、$\\mathrm{InvSubBytes}$、$\\mathrm{AddRoundKey}$、$\\mathrm{InvMixColumns}$。\n\n" +
      "**3. 工作模式与安全边界**：ECB/CBC 对分组按 `none` / `pkcs7` / `zero` 填充或去填充；CFB/OFB/CTR 属于流模式，加解密均调用前向分组核生成密钥流并忽略填充。为保护内存，单次追踪默认以 4096 字节输入与 10000 条轮事件为上限，超限会保留完整算术输出并显式标记 `truncated`。",
    usage:
      "1. 可直接将 `preset` 选为 `sm4_gbt32907_a1`、`aes128_fips197_b`、`aes128_fips197_c1`、`aes192_fips197_c2` 或 `aes256_fips197_c3` 观察标准附录全轮数据；\n" +
      "2. 或保持 `preset = custom`，选定算法（`SM4`/`AES-128`/`AES-192`/`AES-256`）、方向、工作模式（`ECB`/`CBC`/`CTR`/`OFB`/`CFB`）、填充与编码后填写密钥/IV 与输入数据；\n" +
      "3. 在图形界面抽屉中可展开/折叠各阶段、按轮次或 Hex 片段过滤、查看 AES 4×4 列主序矩阵并一键复制完整过程文本。",
    examples: [
      {
        in: "0123456789abcdeffedcba9876543210",
        param: "preset=sm4_gbt32907_a1, dir=encrypt",
        out: "Output Hex: 681edf34d206965e86b3e94f536e4246",
        desc: "GB/T 32907-2016 附录 A.1 SM4 标准向量（32 轮加密）",
        run: { dir: "run", params: { preset: "sm4_gbt32907_a1", dir: "encrypt" }, match: "contains" },
      },
      {
        in: "3243f6a8885a308d313198a2e0370734",
        param: "alg=AES-128, mode=ECB, padding=none, key=2b7e151628aed2a6abf7158809cf4f3c",
        out: "Output Hex: 3925841d02dc09fbdc118597196a0b32",
        desc: "FIPS 197 Appendix B AES-128 标准向量（10 轮加密）",
        run: {
          dir: "run",
          params: {
            preset: "custom",
            alg: "AES-128",
            dir: "encrypt",
            mode: "ECB",
            padding: "none",
            dataEnc: "hex",
            key: "2b7e151628aed2a6abf7158809cf4f3c",
          },
          match: "contains",
        },
      },
      {
        in: "8ea2b7ca516745bfeafc49904b496089",
        param: "preset=aes256_fips197_c3, dir=decrypt",
        out: "Output Hex: 00112233445566778899aabbccddeeff",
        desc: "FIPS 197 Appendix C.3 AES-256 逆向逐轮解密还原明文",
        run: { dir: "run", params: { preset: "aes256_fips197_c3", dir: "decrypt" }, match: "contains" },
      },
    ],
    formulas: [
      {
        tex: "\\tau(A) = (\\mathrm{Sbox}(a_0),\\mathrm{Sbox}(a_1),\\mathrm{Sbox}(a_2),\\mathrm{Sbox}(a_3))",
        caption: "SM4 非线性替换 τ：32 位字按字节并行查 S 盒（GB/T 32907-2016 §5.2）",
      },
      {
        tex: "L(B) = B \\oplus (B\\lll 2) \\oplus (B\\lll 10) \\oplus (B\\lll 18) \\oplus (B\\lll 24),\\quad L'(B) = B \\oplus (B\\lll 13) \\oplus (B\\lll 23)",
        caption: "SM4 轮函数线性扩散 L 与密钥扩展线性扩散 L'（GB/T 32907-2016 §5.2–5.3）",
      },
      {
        tex: "\\mathrm{SubBytes}(s_{r,c}) = \\mathrm{Sbox}_{\\mathrm{AES}}(s_{r,c}),\\quad s'_{:,c} = \\begin{bmatrix}02&03&01&01\\\\01&02&03&01\\\\01&01&02&03\\\\03&01&01&02\\end{bmatrix} s_{:,c} \\text{ over } \\mathrm{GF}(2^8)",
        caption: "AES SubBytes 字节代换与 MixColumns 有限域列混合矩阵乘法（FIPS 197 §5.1.1, §5.1.3）",
      },
    ],
    tips: [
      "教学与逆向对照：在写逆向脚本核对自实现的 SM4/AES 魔改或标准流程时，先用 GB/T 32907-2016 附录 A.1 或 FIPS 197 Appendix B 逐轮比对 `rk` 与 `X[i+4]` / `m_col`。",
      "AES 状态矩阵是列主序（前 4 字节填第 0 列），若误按行主序排布，ShiftRows 与 MixColumns 从第 1 轮起就会全部错位。",
      "CFB/OFB/CTR 解密同样调用前向分组加密器生成密钥流，因此不会出现 SM4 逆序轮密钥或 AES InvSubBytes/InvMixColumns。",
      "标准来源：GB/T 32907-2016《信息安全技术 SM4分组密码算法》及 NIST FIPS 197《Advanced Encryption Standard (AES)》。",
    ],
    aka: [
      "SM4 轮过程",
      "AES 轮过程",
      "分组密码追踪",
      "cipherStepTrace",
      "SM4 密钥扩展",
      "AES 密钥扩展",
      "GB/T 32907-2016",
      "FIPS 197",
      "AES 状态矩阵",
      "SubBytes",
      "MixColumns",
      "ShiftRows",
      "SM4 S盒",
      "block cipher trace",
      "round key visualizer",
      "AES step by step",
    ],
  },
};
