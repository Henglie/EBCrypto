/*
 * edu-jphs.en.js — JPHS v0.3 (jphide / jpseek) JPEG DCT Steganography education card (English).
 * Pure data shard, no imports, no side effects.
 */
export default {
  jphsStego: {
    what: "Bidirectional JPHS (JP Hide & Seek) v0.3 JPEG DCT-domain steganography: uses a passphrase-keyed 4-stream `Blowfish-OFB` PRNG and a 256-entry adaptive frequency table to embed and extract arbitrary payload bytes in the LSB / 2nd-LSB of quantized DCT coefficients of 3-component Baseline/Extended JPEGs, byte-for-byte interoperable with reference `jphide` / `jpseek` v0.3.",
    principle:
      "Unlike sequential LSB replacement (`jsteg`), Allan Latham's `JPHS` (`jphide` / `jpseek` v0.3, 1998) distributes payload bits across quantized 8×8 DCT blocks using low-frequency-first ordering, small-magnitude attenuation, and adaptive tail thinning (referencing ITU-T Rec. T.81 / ISO/IEC 10918-1 JPEG DCT blocks, Bruce Schneier's FSE 1993 Blowfish cipher, and Provos & Honeyman's 2001/2002 steganalysis specification):\n\n" +
      "1. **Carrier IV extraction**: Reads the low 8 bits of the first 8 natural-order (row-major) quantized DCT coefficients in block `(0, 0)` of the luminance (`Y`) component: $\\mathrm{IV}_i = c_{0,0,0,i} \\bmod 256$ for $0 \\le i \\le 7$. These 8 positions are never modified during embedding so the decoder always recovers the identical IV.\n" +
      "2. **4-stream Blowfish-OFB PRNG**: Expands the UTF-8 passphrase with standard big-endian `Blowfish` (18-word P-array cyclic XOR, absorbing up to `72` effective key bytes). Four independent OFB bitstreams $S_0, S_1, S_2, S_3$ are seeded by encrypting consecutive 1-byte cyclic left rotations of $\\mathrm{IV}$ (re-encrypting every `64` bits); encrypting the 4-byte rotated $\\mathrm{IV}$ yields the header verification block $V$.\n" +
      "3. **256-entry frequency table and mode gating**: Traverses `(component, naturalPos, mode)` triples across `Y`, `Cb`, and `Cr` DC/AC positions (`mode` in `{0, 1, 2, 3, -15, -7, -3}`):\n" +
      "   - For $\\mathrm{mode} \\ge 0$, targets the magnitude LSB $|y| \\bmod 2$: coefficients with $|y| \\le 1$ are thinned via stream $S_0$ (kept with probability $1/2$ when $\\mathrm{mode} = 0$, or $1/4$ via two non-short-circuit bits when $\\mathrm{mode} \\ge 1$); $\\mathrm{mode} = 2$ and $\\mathrm{mode} = 3$ apply additional $1/2$ and $1/4$ gates. When `y = 0` must flip to magnitude `1`, stream $S_3$ deterministically selects `+1` or `-1`.\n" +
      "   - For $\\mathrm{mode} < 0$, skips $|y| \\le |\\mathrm{mode}|$, keeps candidates with probability $3/4$ via a non-short-circuit OR of two $S_0$ bits, and embeds into the 2nd LSB $\\lfloor |y| / 2 \\rfloor \\bmod 2$. Because $|\\mathrm{mode}| \\in \\{3, 7, 15\\} = 2^k - 1$, toggling bit 1 never crosses back into the skipped threshold.\n" +
      "4. **Adaptive tail thinning**: At table-entry boundaries, transitions `tail` from `0` to `1` once remaining bits drop below `12000`; from `1` to `2` after at least `1200` bits are written in `tail = 1`; and from `2` to `3` after at least `120` bits are written in `tail = 2`. At level `t`, each candidate must pass `t` consecutive stream $S_2$ bits (acceptance probability $2^{-t}$).\n" +
      "5. **Header verification and payload masking**: Packs an 8-byte header (24-bit big-endian length $L$ concatenated with the 40-bit verifier $V[3..7]$), encrypts it with `Blowfish-ECB`, and stores it LSB-first per byte in the first `64` selected carrier bits. The `L` payload bytes follow MSB-first per byte, XORed bit-for-bit with stream $S_1$, and the modified coefficients are losslessly Huffman re-encoded.",
    usage:
      "- **Embed (`encode` / `jphide`)**: Supply a 3-component Baseline/Extended single-scan JPEG (`SOF0`/`SOF1`) in the carrier slot, enter a non-empty `passphrase` and a message (UTF-8 / hex / base64 text or dropped binary file), and download `jphs_stego.jpg`. Enable `allowEmpty` explicitly to embed a 0-byte payload.\n" +
      "- **Extract (`decode` / `jpseek`)**: Supply a JPHS v0.3 stego JPEG and the matching `passphrase`. After verifying the 40-bit Blowfish IV header tag, the exact payload bytes are returned as a downloadable binary artifact alongside Hex/ASCII/UTF-8 previews and flag pattern hints.\n" +
      "- **Fail-closed validation**: Explicitly rejects non-JPEG inputs, Progressive `SOF2` JPEGs, multi-scan JPEGs, non-3-component images (grayscale/CMYK), empty passphrases, wrong passphrases, truncated streams, over-capacity payloads, and tiny images with fewer than `64` usable luminance DC bits.",
    formulas: [
      {
        tex: "\\mathrm{IV}_i = c_{0,0,0,i} \\bmod 256 \\quad (0 \\le i \\le 7), \\qquad H_{\\mathrm{ct}} = E_K^{\\mathrm{BF}}\\big(L_{23..16} \\parallel L_{15..8} \\parallel L_{7..0} \\parallel V_{3..7}\\big)",
        caption: "Carrier IV extraction and 8-byte Blowfish-ECB header (24-bit length + 40-bit IV verifier)",
      },
      {
        tex: "b_{\\mathrm{out}}(y, m) = \\begin{cases} |y| \\bmod 2, & m \\ge 0 \\\\ \\lfloor |y|/2 \\rfloor \\bmod 2, & m < 0 \\text{ and } |y| > |m| \\end{cases}, \\qquad p_{\\mathrm{tail}}(t) = 2^{-t} \\; (t \\in \\{0,1,2,3\\})",
        caption: "Magnitude bit-plane mapping by mode and adaptive tail-thinning acceptance probability",
      },
    ],
    examples: [
      {
        in: "flag{jphs_v03_dct_stego}",
        param: "carrier: Baseline 3-component JPEG (e.g. 256x256) | passphrase: secret123 | payloadEnc: utf8",
        out: "jphs_stego.jpg (byte-exact interoperable with reference jpseek v0.3)",
        desc: "Encode direction: embeds 24 payload bytes plus the 8-byte Blowfish header",
      },
      {
        in: "(drop jphs_stego.jpg or a JPEG produced by jphide v0.3)",
        param: "passphrase: secret123",
        out: "40-bit Blowfish IV header check: PASS\nUTF-8 preview: flag{jphs_v03_dct_stego}",
        desc: "Decode direction: verifies header tag and recovers exact hidden bytes",
      },
    ],
    tips: [
      "**Version scope**: This operation implements and 4-way verifies **JPHS v0.3** (`jphide`/`jpseek` 0.3 CLI wire format). The Windows GUI **JPHS v0.5 (`Jphswin.exe`)** uses a mutually incompatible format (`IV[0..5] || passphrase` key, 16-byte dual-length header, and `miniLZO v1.01` compression); decode detects v0.5 headers and reports the version mismatch explicitly.",
      "**Passphrase length boundary**: Blowfish's 18-word P-array absorbs up to `72` UTF-8 bytes cyclically; bytes beyond `72` have no additional effect on the key schedule (matching `jphide`/`jpseek` v0.3). Empty passphrases are rejected.",
      "**Security caveats**: Blowfish is a legacy 64-bit block cipher and JPHS v0.3 applies no KDF/salt stretching, making weak passphrases vulnerable to offline dictionary attacks (`stegbreak`). Beyond the 40-bit header verifier there is no payload MAC, and embedding above roughly `10%` of carrier size becomes increasingly detectable via statistical steganalysis (Provos & Honeyman). Pre-encrypt sensitive data with modern AEAD before hiding.",
      "**No lossy re-saving**: Re-compressing, resizing, cropping, or converting the stego JPEG to PNG alters quantized DCT coefficients and destroys the hidden stream. Always transmit the exact JPEG file bytes.",
      "**Carrier constraints**: Only 3-component YCbCr single-scan Baseline/Extended JPEGs (`SOF0`/`SOF1`) are supported. If an input JPEG carries a minimal optimized DHT missing a mutated coefficient code, the encoder automatically rebuilds standard ITU-T T.81 Annex K Huffman tables for lossless coefficient writeback.",
    ],
    aka: [
      "JPHS",
      "jphide",
      "jpseek",
      "JP Hide and Seek",
      "JPHS v0.3",
      "JPHS steganography",
      "jphide steganography",
      "jpseek extract",
      "Allan Latham steganography",
      "Blowfish JPEG steganography",
      "JPEG DCT coefficient steganography",
      "JPHS embed",
      "JPHS decode",
      "JPHS extract",
      "adaptive tail-thinning DCT stego",
      "JPEG frequency domain Blowfish stego",
    ],
  },
};
