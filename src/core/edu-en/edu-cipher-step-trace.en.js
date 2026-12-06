/*
 * edu-cipher-step-trace.en.js — Block Cipher Round-by-Round Trace (SM4 / AES) English edu card.
 * Pure data module, no imports, no side effects.
 */
export default {
  cipherStepTrace: {
    what:
      "A **round-by-round execution tracer** for Chinese national standard SM4 (GB/T 32907-2016) and NIST AES-128/192/256 (FIPS 197): " +
      "expands every key-schedule round, per-round nonlinear S-box and linear diffusion / 4×4 state matrix, and ECB/CBC/CTR/OFB/CFB block-mode chaining offline in pure JS.",
    principle:
      "**1. SM4 (GB/T 32907-2016, 128-bit block / 128-bit key / 32 rounds)**\n" +
      "Key expansion XORs the master key with system constants $FK$ to form $K_{\\text{init}} = (MK_0 \\oplus FK_0, \\dots, MK_3 \\oplus FK_3)$, then iterates 32 rounds with $CK_i$: $rk_i = K_{i+4} = K_i \\oplus T'(K_{i+1}\\oplus K_{i+2}\\oplus K_{i+3}\\oplus CK_i)$, where $T' = L' \\circ \\tau$.\n" +
      "The cipher iterates $X_{i+4} = X_i \\oplus T(X_{i+1}\\oplus X_{i+2}\\oplus X_{i+3}\\oplus rk_i)$ ($T = L \\circ \\tau$) for 32 rounds followed by the reverse transform $R(X_{32},X_{33},X_{34},X_{35}) = (X_{35},X_{34},X_{33},X_{32})$.\n" +
      "Here $\\tau(A) = (\\mathrm{Sbox}(a_0), \\mathrm{Sbox}(a_1), \\mathrm{Sbox}(a_2), \\mathrm{Sbox}(a_3))$ applies the 8-bit S-box in parallel, and the linear diffusion functions are:\n" +
      "$L(B) = B \\oplus (B \\lll 2) \\oplus (B \\lll 10) \\oplus (B \\lll 18) \\oplus (B \\lll 24)$ and $L'(B) = B \\oplus (B \\lll 13) \\oplus (B \\lll 23)$.\n\n" +
      "**2. AES-128 / 192 / 256 (FIPS 197, 128-bit block / $N_r \\in \\{10, 12, 14\\}$ rounds)**\n" +
      "Each 16-byte block maps in **column-major order** into a $4\\times 4$ byte state matrix $s_{r,c} = b_{r+4c}$. Key expansion derives $4(N_r+1)$ words from $N_k \\in \\{4, 6, 8\\}$ key words using $\\mathrm{RotWord}$, $\\mathrm{SubWord}$, and $\\mathrm{Rcon}[i/N_k]$.\n" +
      "Encryption runs an initial $\\mathrm{AddRoundKey}$, then $N_r$ rounds of $\\mathrm{SubBytes}$, $\\mathrm{ShiftRows}$, $\\mathrm{MixColumns}$ (omitted in round $N_r$), and $\\mathrm{AddRoundKey}$. ECB/CBC decryption follows FIPS 197 §5.3 standard inverse cipher ($\\mathrm{InvShiftRows}$, $\\mathrm{InvSubBytes}$, $\\mathrm{AddRoundKey}$, $\\mathrm{InvMixColumns}$).\n\n" +
      "**3. Modes & Bounds**: ECB/CBC support `none`, `pkcs7`, and `zero` padding; CFB/OFB/CTR are stream modes that call the forward encryption kernel and ignore padding. Tracing defaults to 4096 input bytes and 10000 events, preserving exact cryptographic output while marking `truncated` when capped.",
    usage:
      "1. Set `preset` to `sm4_gbt32907_a1`, `aes128_fips197_b`, `aes128_fips197_c1`, `aes192_fips197_c2`, or `aes256_fips197_c3` to inspect standard appendix vectors;\n" +
      "2. Or keep `preset = custom`, choose `alg`, `dir`, `mode`, `padding`, and `dataEnc`, then provide your hex key, optional 16-byte IV/nonce, and input data;\n" +
      "3. In the trace drawer UI, expand/collapse stages, filter by round number or hex fragment, inspect 4×4 AES matrices, and copy the full trace text.",
    examples: [
      {
        in: "0123456789abcdeffedcba9876543210",
        param: "preset=sm4_gbt32907_a1, dir=encrypt",
        out: "Output Hex: 681edf34d206965e86b3e94f536e4246",
        desc: "GB/T 32907-2016 Appendix A.1 SM4 vector (32 encryption rounds)",
        run: { dir: "run", params: { preset: "sm4_gbt32907_a1", dir: "encrypt" }, match: "contains" },
      },
      {
        in: "3243f6a8885a308d313198a2e0370734",
        param: "alg=AES-128, mode=ECB, padding=none, key=2b7e151628aed2a6abf7158809cf4f3c",
        out: "Output Hex: 3925841d02dc09fbdc118597196a0b32",
        desc: "FIPS 197 Appendix B AES-128 vector (10 encryption rounds)",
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
        desc: "FIPS 197 Appendix C.3 AES-256 inverse-cipher round-by-round decryption",
        run: { dir: "run", params: { preset: "aes256_fips197_c3", dir: "decrypt" }, match: "contains" },
      },
    ],
    formulas: [
      {
        tex: "\\tau(A) = (\\mathrm{Sbox}(a_0),\\mathrm{Sbox}(a_1),\\mathrm{Sbox}(a_2),\\mathrm{Sbox}(a_3))",
        caption: "SM4 nonlinear layer τ: four parallel 8-bit S-box lookups (GB/T 32907-2016 §5.2)",
      },
      {
        tex: "L(B) = B \\oplus (B\\lll 2) \\oplus (B\\lll 10) \\oplus (B\\lll 18) \\oplus (B\\lll 24),\\quad L'(B) = B \\oplus (B\\lll 13) \\oplus (B\\lll 23)",
        caption: "SM4 round linear diffusion L and key-schedule linear diffusion L' (GB/T 32907-2016 §5.2–5.3)",
      },
      {
        tex: "\\mathrm{SubBytes}(s_{r,c}) = \\mathrm{Sbox}_{\\mathrm{AES}}(s_{r,c}),\\quad s'_{:,c} = \\begin{bmatrix}02&03&01&01\\\\01&02&03&01\\\\01&01&02&03\\\\03&01&01&02\\end{bmatrix} s_{:,c} \\text{ over } \\mathrm{GF}(2^8)",
        caption: "AES SubBytes substitution and MixColumns GF(2^8) matrix multiplication (FIPS 197 §5.1.1, §5.1.3)",
      },
    ],
    tips: [
      "When debugging a custom or CTF reverse-engineered SM4/AES routine, compare round keys and round outputs (`rk`, `X[i+4]`, `s_box`, `m_col`) round by round against GB/T 32907-2016 Appendix A.1 or FIPS 197 Appendix B.",
      "AES maps bytes into the 4×4 state column-by-column; laying them out row-by-row breaks ShiftRows and MixColumns from round 1 onward.",
      "In CFB, OFB, and CTR modes, both encryption and decryption invoke the forward block cipher to generate keystream bytes.",
      "Normative references: GB/T 32907-2016 (SM4 Block Cipher Algorithm) and NIST FIPS 197 (Advanced Encryption Standard).",
    ],
    aka: [
      "SM4 round trace",
      "AES round trace",
      "block cipher trace",
      "cipherStepTrace",
      "SM4 key schedule",
      "AES key schedule",
      "GB/T 32907-2016",
      "FIPS 197",
      "AES state matrix",
      "SubBytes",
      "MixColumns",
      "ShiftRows",
      "SM4 S-box",
      "SM4 轮过程",
      "AES 轮过程",
      "分组密码追踪",
    ],
  },
};
