/*
 * edu-openpuff.en.js — English educational card shard for OpenPuff Multi-Carrier Forensics & Workbench (pure data, no side effects).
 */
export default {
  openPuffTool: {
    what: "Multi-carrier steganography forensic inspector and 3-password scattered-LSB workbench: audits BMP, PNG, JPEG, WAV, MP3, PDF, and MP4 carriers for capacity and structural anomalies, and provides lossless 3-password whitened scattered-LSB hide/unhide on 24/32-bit BMP and 16-bit PCM WAV.",
    principle:
      "OpenPuff-style steganography separates payload protection into **multi-password key derivation, stream encryption, whitening, and keyed pseudorandom bit scattering** before touching carrier LSBs, avoiding sequential LSB artifacts.\n\n" +
      "This workbench provides two capabilities:\n" +
      "1. **Carrier Forensics & Capacity Audit (`inspect`)**: parses BMP, PNG, JPEG, WAV, MP3, PDF, and MP4/3GP containers, estimates payload capacity across bit-selection levels (`Level 1 / 2 / 4`), computes LSB balance and Pairs-of-Values $\\chi^2$ statistics on uncompressed carriers, and flags trailing bytes, non-standard PNG chunks, MP3 `private` bits, incremental PDF `%%EOF` markers, and MP4 `free/skip` boxes.\n" +
      "2. **3-Password Scattered-LSB Workbench (`hide` / `unhide`)**: on lossless `24/32-bit` BMP and `16-bit` PCM WAV carriers, derives independent encryption ($K_{\\mathrm{enc}}$), permutation ($K_{\\mathrm{perm}}$), whitening ($K_{\\mathrm{white}}$), and authentication ($K_{\\mathrm{mac}}$) keys from passwords $(A, B, C)$ via 2048 rounds of HMAC-SHA256, wraps the payload in an authenticated `OPWB` frame with a 16-byte HMAC-SHA256 tag, encrypts/whitens it with SHA-256 CTR, and scatters bits via deterministic Fisher-Yates permutation.\n\n" +
      "```text\n" +
      "OPWB Frame (26 + N bytes):\n" +
      "[0..3]   Magic = \"OPWB\" (4F 50 57 42)\n" +
      "[4]      Version = 1\n" +
      "[5]      Bit-selection level (1 | 2 | 4)\n" +
      "[6..9]   Payload length N (uint32 BE)\n" +
      "[10..25] HMAC-SHA256(K_mac, header[0..9] || payload)[0..15]\n" +
      "[26..]   Payload bytes (N bytes)\n" +
      "```\n\n" +
      "**Format Boundary**: `hide` / `unhide` uses a self-contained Apache-2.0 `OPWB` frame format rather than OpenPuff v4.01's LGPL `libObfuscate` 16-cipher cascade; use `inspect` to triage external OpenPuff samples.",
    formulas: [
      {
        tex: "C_{\\mathrm{payload}} = \\left\\lfloor \\frac{S \\cdot L}{8} \\right\\rfloor - 26 \\quad (L \\in \\{1, 2, 4\\})",
        caption: "Payload capacity in bytes from usable carrier slots S, bit-selection level L, and the 26-byte OPWB header",
      },
      {
        tex: "\\chi^2 = \\sum_{k=0}^{127} \\frac{(n_{2k} - \\bar{n}_k)^2 + (n_{2k+1} - \\bar{n}_k)^2}{\\bar{n}_k}, \\qquad \\bar{n}_k = \\frac{n_{2k} + n_{2k+1}}{2}",
        caption: "Pairs-of-Values (PoV) chi-square statistic for uncompressed LSB triage",
      },
    ],
    usage:
      "Drop a carrier file or paste Hex / Base64:\n" +
      "1. `mode = inspect`: inspect carrier structure, capacity per bit-selection level, LSB chi-square stats, and forensic anomalies.\n" +
      "2. `mode = hide`: embed `payload` into a 24/32-bit BMP or 16-bit PCM WAV using `passwordA` (plus optional `passwordB`/`passwordC`) and `level` (`1`/`2`/`4`).\n" +
      "3. `mode = unhide`: recover and HMAC-verify the hidden payload using the matching passwords and `level`.",
    examples: [
      {
        in: "424d460000000000000036000000280000000200000002000000010018000000000010000000130b0000130b000000000000000000001020304050600000708090a0b0c00000",
        param: "mode=inspect, inputEnc=hex",
        out: "BMP (70 B)",
        desc: "Parses a minimal 2x2 24-bit BMP header, dimensions, capacity, and LSB statistics.",
        run: {
          dir: "run",
          params: { mode: "inspect", inputEnc: "hex" },
          match: "contains",
        },
      },
      {
        in: "255044462d312e370a25e2e3cfd30a312030206f626a0a3c3c2f46696c7465722f466c6174654465636f64653e3e0a656e646f626a0a2525454f460a2525454f46",
        param: "mode=inspect, inputEnc=hex",
        out: "%%EOF",
        desc: "Inspects PDF version, FlateDecode stream count, and multiple incremental %%EOF markers.",
        run: {
          dir: "run",
          params: { mode: "inspect", inputEnc: "hex" },
          match: "contains",
        },
      },
    ],
    tips: [
      "When triaging multi-carrier stego challenges, run `inspect` first to check trailing bytes, MP3 `private` bits, non-standard PNG chunks, and multiple PDF `%%EOF` trailers.",
      "`unhide` fails closed if any of `passwordA`, `passwordB`, `passwordC`, or `level` is wrong or if carrier bytes were tampered with.",
      "Use Level 1 for minimal distortion; raise to Level 2 or Level 4 only when higher payload capacity is required.",
    ],
    aka: [
      "OpenPuff",
      "openpuff",
      "OpenPuff forensics",
      "OpenPuff inspector",
      "OpenPuff workbench",
      "multi-carrier stego",
      "3-password stego",
      "scattered LSB",
      "whitened LSB",
      "carrier chain",
      "Cosimo Oliboni",
      "BMP steganography",
      "WAV steganography",
      "MP3 stego inspect",
      "PDF stego inspect",
      "OPWB",
    ],
  },
};
