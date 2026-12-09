/*
 * edu-lovely-png.en.js — LovelyPNG English authoritative education card.
 * Inspired by LovelyPNG (MIT License, Tokeii0).
 */
export default {
  lovelyPng: {
    "what": "LovelyPNG Image Studio: an all-in-one local PNG/APNG workbench combining visual Chunk block manipulation, a 9-engine repair suite, 6-category deep steganography search, APNG frame forensics, a palette/color lab, AI-generation metadata & privacy sanitization, and pure-JS lossless optimization. Opens the full interactive studio by default and exposes 9 headless pure-JS modes.",
    "principle": "**1. PNG Signature, Chunk Byte Layout, and Four-Letter Case Property Bits**\n\nUnder ISO/IEC 15948, every standard PNG starts with the 8-byte magic signature `89 50 4E 47 0D 0A 1A 0A` (engineered to detect 7-bit stripping, DOS/Unix newline corruption, and `0x1A` EOF truncation), followed by sequential chunks. Each chunk consists of `Length` (4-byte big-endian unsigned integer, $L \\in [0, 2^{31}-1]$), `Type` (4 ASCII letters $T_0 T_1 T_2 T_3$), `Data` ($L$ payload bytes), and `CRC-32` (4-byte big-endian checksum over `Type || Data`, spanning $4 + L$ bytes), yielding total chunk size $S_{\\mathrm{chunk}} = 12 + L$.\n\nBit 5 (mask `0x20` = $32$; `0` for uppercase, `1` for lowercase) of each of the four ASCII letters encodes a structural property bit:\n\n$$b_i = \\left\\lfloor \\frac{T_i}{32} \\right\\rfloor \\bmod 2 \\in \\{0, 1\\}, \\qquad i \\in \\{0, 1, 2, 3\\}$$\n\n- **$b_0$ (Ancillary bit, 1st letter)**: $0$ = Critical (`IHDR`, `PLTE`, `IDAT`, `IEND`), mandatory for decoding; $1$ = Ancillary (`tEXt`, `gAMA`, `tRNS`, `acTL`), safely ignorable if unrecognized.\n- **$b_1$ (Private bit, 2nd letter)**: $0$ = Public standard chunk; $1$ = Private application chunk (e.g., Apple iOS `CgBI`, `iDOT`).\n- **$b_2$ (Reserved bit, 3rd letter)**: Must be $0$ (uppercase) in compliant ISO/IEC 15948 files.\n- **$b_3$ (Safe-to-Copy bit, 4th letter)**: $0$ = Unsafe to copy after critical edits; $1$ = Safe to copy across editors.\n\n**2. IEEE CRC-32 Polynomial Arithmetic over $\\mathbb{F}_2[x]$ and $O(1)$ Register Reversal**\n\nPNG chunks use IEEE 802.3 CRC-32 with the degree-32 generator polynomial $G(x)$ over $\\mathbb{F}_2[x]$ (bit-reflected constant `0xEDB88320`), initial register `0xFFFFFFFF`, and final XOR `0xFFFFFFFF` (denoted $\\mathbf{1}_{32}(x) = \\sum_{k=0}^{31} x^k$):\n\n$$\\mathrm{CRC}_{32}(M) = \\Big(\\big(x^{32} M(x) + x^{8N} \\mathbf{1}_{32}(x)\\big) \\bmod G(x)\\Big) \\oplus \\mathbf{1}_{32}(x)$$\n\nIn byte-wise table form, the register evolves as $S_{k+1} = (S_k \\gg 8) \\oplus T[(S_k \\oplus m_k) \\mathbin{\\&} \\mathtt{0xFF}]$. Because the top 8 bits $T[i] \\gg 24$ form a bijection over $\\{0, \\dots, 255\\}$, an inverse lookup table $\\mathrm{InvTop}$ uniquely recovers the table index from $S_{k+1}$, letting any known byte $m_k$ be stepped backward in **$O(1)$ time**:\n\n$$i = \\mathrm{InvTop}\\big[S_{k+1} \\gg 24\\big], \\qquad S_k = \\Big(\\big((S_{k+1} \\oplus T[i]) \\ll 8\\big) \\mathbin{\\&} \\mathtt{0xFFFFFFFF}\\Big) \\;\\Big|\\; (i \\oplus m_k)$$\n\nFor the 17-byte `IHDR` CRC input `\"IHDR\" || W || H || tail5` (4-byte big-endian `W`, 4-byte `H`, and 5 trailing header bytes), advancing forward through the prefix gives $S_0$ while stepping backward from $S_{\\mathrm{end}} = \\mathrm{CRC}_{\\mathrm{IHDR}} \\oplus \\mathtt{0xFFFFFFFF}$ through `tail5` gives $S_4$. Four consecutive top-byte inverse lookups from $S_4$ determine the exact four indices $i_3, i_2, i_1, i_0$, and four forward steps from $S_0$ solve the unique 4-byte dimension via $b_j = (S_j \\mathbin{\\&} \\mathtt{0xFF}) \\oplus i_j$. Solving one missing dimension drops from $O(2^{32})$ to **$O(1)$**, and full 2D search over $W \\in [1, W_{\\max}]$ drops from $O(W_{\\max} H_{\\max})$ ($16384^2 \\approx 2.68 \\times 10^8$) to **$O(W_{\\max})$**.\n\n**3. Five PNG Scanline Filters and Exact IDAT Factorization**\n\nA non-interlaced PNG inflates to $H$ scanlines, each prefixed with 1 filter byte $f \\in \\{0, 1, 2, 3, 4\\}$, giving uncompressed byte length $N_{\\mathrm{raw}} = H \\cdot (1 + \\lceil W \\cdot C \\cdot d / 8 \\rceil)$ for $C$ channels at bit depth $d$. With pixel stride $\\mathrm{bpp} = \\max(1, \\lceil C \\cdot d / 8 \\rceil)$, filtered byte $\\hat{x}$, and already-reconstructed left ($a$), up ($b$), and up-left ($c$) bytes ($0$ outside bounds), unfiltering reconstructs $x$ modulo $256$:\n\n1. **Type 0 (None)**: $x = \\hat{x}$.\n2. **Type 1 (Sub)**: $x = (\\hat{x} + a) \\bmod 256$.\n3. **Type 2 (Up)**: $x = (\\hat{x} + b) \\bmod 256$.\n4. **Type 3 (Average)**: $x = (\\hat{x} + \\lfloor (a + b) / 2 \\rfloor) \\bmod 256$.\n5. **Type 4 (Paeth)**: compute the linear predictor $p = a + b - c$ and neighbor distances $p_a = |p - a|$, $p_b = |p - b|$, $p_c = |p - c|$, choosing the closest neighbor with deterministic tie-breaking:\n\n$$x = \\big(\\hat{x} + \\mathrm{Paeth}(a, b, c)\\big) \\bmod 256, \\qquad \\mathrm{Paeth}(a, b, c) = \\begin{cases} a & \\text{if } p_a \\le p_b \\text{ and } p_a \\le p_c, \\\\ b & \\text{else if } p_b \\le p_c, \\\\ c & \\text{otherwise.} \\end{cases}$$\n\nWhen the `IHDR` CRC is zeroed or recomputed to match forged dimensions, Engine B factors $N_{\\mathrm{raw}}$ across candidate $(W, H)$, color types, and bit depths, validates every scanline filter byte $f_y \\in \\{0..4\\}$, and ranks candidates by spatial pixel coherence.\n\n**4. Nine Repair Engines and the CRC Side-Channel Preservation Guard**\n\n1. **Engine A (IHDR CRC Dimension Recovery)**: $O(1)$ CRC register reversal for fixed width, fixed height, or 2D `1..16384` search (automatically skipping zeroed `0x00000000` CRCs).\n2. **Engine B (IDAT Stream Factorization)**: solves dimensions, color type, and bit depth directly from inflated scanline length, filter validity, and spatial coherence.\n3. **Engine C (60fps Live Edge-Drag Alignment)**: two-row rolling buffer and fast downscaling so dragging the canvas border immediately straightens sheared scanlines.\n4. **Engine D (Truncated IDAT Salvage)**: truncation-tolerant `inflatePartial` recovers all completed rows prior to stream cutoff, with `padTransparent` or `cropToRecoveredRows` output.\n5. **Engine E (Raw Byte-Stream Resync)**: strips leading junk bytes, detects and reverses FTP text-mode `CRLF`/`LF` corruption, and resynchronizes damaged chunk `Length` fields via chunk-type and CRC anchors.\n6. **Engine F (Apple iOS `CgBI` Uncrush)**: converts Xcode-crushed iOS PNGs back into standard PNGs.\n7. **Engine G (Structure / Case / Order / IEND / CRC Batch Repair + Side-Channel Guard)**: fixes corrupt signatures, lowercase critical chunk names (`ihdr`/`idat`/`iend`), invalid chunk order, missing `IEND`, and bad CRCs. **Preservation guard**: before rewriting `IDAT` CRCs, Engine G checks whether invalid `IDAT` CRCs carry printable ASCII bytes or valid/invalid `0`/`1` side-channel bitstreams; if triggered, it warns and preserves those CRCs to avoid destroying hidden flags.\n8. **Engine H (Trailing / Embedded PNG Extractor)**: locates and exports complete hidden PNG streams appended after `IEND` or inside malformed tails.\n9. **Engine I (Shuffled IDAT Reordering)**: searches permutations of 2–8 out-of-order `IDAT` chunks and verifies zlib headers, full Deflate decoding, and Adler-32 checksums.\n\n**5. Six Deep Steganography Search Categories**\n\n1. **`pixelBits` (6-Way Zsteg Bit-Planes & Sparse Masks)**: sweeps all 6 scan orders (`xy`, `yx`, `xY`, `Yx`, `Xy`, `YX`), `LSB`/`MSB` bit order, single/multi-channel combinations, and sparse bitmasks (such as `4:2:1`), with theoretical byte capacity $C_{\\mathrm{bytes}} = \\lfloor W \\cdot H \\cdot k / 8 \\rfloor$ at $k$ bits per pixel; reports real 8-bit binary reconstruction proof steps and spotlight bounding boxes.\n2. **`chunkSideChannel` (Chunk Side-Channels)**: inspects `IDAT` chunk-length ASCII encoding, raw ASCII payloads stored inside bad `IDAT` CRCs, and `0`/`1` bitstreams formed by valid vs. invalid `IDAT` CRCs.\n3. **`unusedIdatStream` (Unused Trailing IDAT Data)**: uses `inflatePartial`'s exact `bytesConsumed` cursor to capture leftover bytes hidden after the valid zlib stream terminates (supporting nested zlib, gzip, bzip2, and LZMA decompression, embedded PNG reconstruction, and stride-2 extraction).\n4. **`iendTrailing` (Post-IEND Trailing Data)**: detects appended archives, embedded files, offset hints, and plaintext payloads beyond `IEND`.\n5. **`pixelBufferFile` (Pixel-Buffer Signature Carving)**: scans decoded pixel buffers directly for `BMP`, `GZIP`, `PNG`, `ZIP`, and `JPEG` magic headers.\n6. **`apngStego` (APNG Forensics)**: flags ultra-short flash frames, extracts steganographic payloads from `fcTL` `delay_num`/`delay_den`, and plots frame `(x_offset, y_offset)` scatter coordinates.\n\n**6. Apple iOS `CgBI` Non-Standard PNG Differences and Premultiplied-Alpha Inversion**\n\nXcode-crushed iOS `CgBI` PNGs diverge from ISO/IEC 15948 in four ways: (1) a private `CgBI` chunk (and optional `iDOT`) precedes `IHDR`; (2) `IDAT` holds a **raw Deflate (RFC 1951)** stream without the 2-byte RFC 1950 zlib header or 4-byte Adler-32 trailer; (3) channel order is swapped from `RGB`/`RGBA` to **`BGR`/`BGRA`** ($R \\leftrightarrow B$); and (4) color channels are **premultiplied by alpha**, $C_{\\mathrm{pre}} = \\mathrm{round}(C \\cdot A / M)$ for bit depth $d \\in \\{8, 16\\}$ and $M = 2^d - 1 \\in \\{255, 65535\\}$. After removing `CgBI`/`iDOT`, inflating raw Deflate, unfiltering, and swapping `B <-> R`, Engine F recovers straight alpha for $0 < A < M$ ($0$ when $A = 0$, unchanged when $A = M$) via integer-rounded inversion:\n\n$$C_{\\mathrm{straight}} = \\min\\!\\left(M,\\; \\left\\lfloor \\frac{C_{\\mathrm{pre}} \\cdot M + \\lfloor A / 2 \\rfloor}{A} \\right\\rfloor\\right)$$\n\nand re-encodes standard zlib `IDAT` chunks with valid CRCs.\n\n**7. Standards and Open-Source Attribution**\n\nAlgorithm design and studio workflow are inspired by **LovelyPNG** (MIT License, Copyright (c) 2026 Tokeii0, [https://github.com/Tokeii0/LovelyPNG](https://github.com/Tokeii0/LovelyPNG)), re-implemented from scratch in pure ES Module JavaScript with zero external binaries and zero network update checks. Format and codec rules conform to ISO/IEC 15948:2004 (PNG), RFC 1950 (ZLIB), RFC 1951 (DEFLATE), and the Mozilla APNG specification.",
    "usage": "**Interactive Studio (`mode=page`, default)**: Open `LovelyPNG` from the Image / QR category or global search, drop a local PNG/APNG file, or load one of the 6 built-in practice samples (`studio_demo`, `ai_artwork`, `pixel_palette`, `bouncing_apng`, `forensics_lab`, `corrupted_demo`). Inspect pixels with zoom, 5 comparison views (curtain wipe, side-by-side, diff heatmap, hold-for-original), bit-plane/filter/stego spotlight overlays, and 60fps canvas-edge drag alignment. Switch across the 7 tool panels: Chunk Block Studio (3 drag safety modes, mute toggles, 7 preset blocks, 16-byte Hex patcher), 9-Engine Repair Room, Deep Stego Search, APNG Frame Studio, Palette & Color Lab, Metadata / AI Prompt / Privacy Cleaner, and Lossless Size Optimizer.\n\n**Headless Pure-JS Modes (CLI / MCP / Worker / Recipes)**: Set `mode` to `inspect` (parse & validate), `repair` (with `repairAction` for diagnostics or specific engines), `forensics` (6-category deep search or custom LSB extraction via channel/bit/scanOrder/bitOrder), `carve` (unused IDAT stream, chunk side-channels, pixel buffer carving), `apng` (frame timing, flash frames, offset scatter), `color` (palette/profile inspection), `metadata` (text/EXIF/AI prompts & privacy audit), `optimize` (size breakdown & lossless recompression with `stripMetadata` and `compressionLevel`), or `sample` (generate a built-in `sampleId`). Everything runs 100% locally with zero outbound traffic.",
    "examples": [
      {
        "in": "Built-in sample corrupted_demo (or a CTF PNG with altered IHDR dimensions / bad CRC)",
        "param": "mode=repair, repairAction=auto",
        "out": "Diagnoses issues, runs Engine A (O(1) IHDR CRC reversal) and structural fixes, restores exact width/height, and outputs a valid PNG",
        "desc": "If the IHDR CRC was zeroed or recomputed, automatically falls back to Engine B (IDAT factorization) or live edge-drag alignment (Engine C)."
      },
      {
        "in": "Built-in sample forensics_lab (multi-vector PNG steganography sample)",
        "param": "mode=forensics",
        "out": "Returns structured findings across all 6 deep-search categories (6-way Zsteg bit-planes, chunk side-channels, unused IDAT stream, IEND trailer, pixel carving, APNG anomalies) with 8-bit binary proof steps",
        "desc": "Clicking any hit in the interactive workbench highlights the exact pixel region with scan-direction arrows and offers one-click extraction."
      },
      {
        "in": "Built-in sample bouncing_apng (APNG animation forensics sample)",
        "param": "mode=apng",
        "out": "Parses acTL/fcTL/fdAT frames, flags ultra-short flash frames and delay steganography, and computes the (x_offset, y_offset) scatter coordinates",
        "desc": "In studio mode, step through frames, edit delays and dispose/blend ops, and inspect the live offset scatter plot."
      },
      {
        "in": "Built-in sample ai_artwork (PNG with Stable Diffusion / workflow JSON prompts and EXIF metadata)",
        "param": "mode=optimize, stripMetadata=true, compressionLevel=6",
        "out": "Breaks down byte ownership, strips sensitive metadata/AI prompt chunks, merges IDATs, and losslessly recompresses with strict non-increasing byte guarantee",
        "desc": "Use mode=metadata to inspect or edit Stable Diffusion, node-workflow JSON, NovelAI, and Midjourney fields without stripping."
      }
    ],
    "formulas": [
      {
        "tex": "S_{\\mathrm{chunk}} = 12 + L, \\qquad b_i = \\left\\lfloor \\frac{T_i}{32} \\right\\rfloor \\bmod 2 \\in \\{0, 1\\} \\quad (i = 0,1,2,3)",
        "caption": "PNG chunk byte length (4B Length + 4B Type + L-byte Data + 4B CRC) and the 4-letter case property bits (Critical / Public / Reserved / Safe-to-Copy)"
      },
      {
        "tex": "G(x) = x^{32} + x^{26} + x^{23} + x^{22} + x^{16} + x^{12} + x^{11} + x^{10} + x^{8} + x^{7} + x^{5} + x^{4} + x^{2} + x + 1",
        "caption": "IEEE 802.3 CRC-32 generator polynomial over GF(2) (bit-reflected hexadecimal constant 0xEDB88320)"
      },
      {
        "tex": "S_{k+1} = (S_k \\gg 8) \\oplus T\\big[(S_k \\oplus m_k) \\mathbin{\\&} \\mathtt{0xFF}\\big], \\qquad i = \\mathrm{InvTop}[S_{k+1} \\gg 24], \\qquad m_k = i \\oplus (S_k \\mathbin{\\&} \\mathtt{0xFF})",
        "caption": "Engine A O(1) CRC-32 register step-back and unique 4-byte dimension solver"
      },
      {
        "tex": "N_{\\mathrm{raw}} = H \\cdot \\left(1 + \\left\\lceil \\frac{W \\cdot C \\cdot d}{8} \\right\\rceil\\right)",
        "caption": "Engine B exact inflated byte length for non-interlaced PNGs (used to factor width/height/color type/bit depth without a valid CRC)"
      },
      {
        "tex": "\\begin{aligned} x_0 &= \\hat{x}, & x_1 &= (\\hat{x} + a) \\bmod 256, & x_2 &= (\\hat{x} + b) \\bmod 256, \\\\ x_3 &= \\left(\\hat{x} + \\left\\lfloor \\frac{a + b}{2} \\right\\rfloor\\right) \\bmod 256, & x_4 &= \\big(\\hat{x} + \\mathrm{Paeth}(a, b, c)\\big) \\bmod 256 \\end{aligned}",
        "caption": "Modulo-256 scanline unfiltering equations for all 5 PNG filter types (None / Sub / Up / Average / Paeth)"
      },
      {
        "tex": "p = a + b - c, \\qquad \\mathrm{Paeth}(a, b, c) = \\begin{cases} a & \\text{if } |p - a| \\le |p - b| \\text{ and } |p - a| \\le |p - c|, \\\\ b & \\text{else if } |p - b| \\le |p - c|, \\\\ c & \\text{otherwise.} \\end{cases}",
        "caption": "ISO/IEC 15948 Paeth predictor (linear estimate p = a + b - c selecting the nearest neighbor with deterministic a, b, c tie-breaking)"
      },
      {
        "tex": "C_{\\mathrm{straight}} = \\min\\!\\left(M,\\; \\left\\lfloor \\frac{C_{\\mathrm{pre}} \\cdot M + \\lfloor A / 2 \\rfloor}{A} \\right\\rfloor\\right), \\qquad 0 < A < M = 2^d - 1",
        "caption": "Engine F integer-rounded un-premultiplication of Apple iOS CgBI alpha back to straight RGBA (paired with raw Deflate to standard zlib and B/R channel swap)"
      },
      {
        "tex": "C_{\\mathrm{bytes}} = \\left\\lfloor \\frac{W \\cdot H \\cdot k}{8} \\right\\rfloor",
        "caption": "Theoretical maximum payload capacity in bytes when embedding k bits per pixel across bit planes"
      }
    ],
    "tips": [
      "When a CTF PNG has a cropped height but an untouched `IHDR` CRC, run Engine A first: $O(1)$ CRC reversal recovers the exact dimensions in milliseconds. If the CRC was zeroed or recomputed, switch to Engine B (IDAT factorization) or drag the canvas edge live with Engine C.",
      "Never blindly recompute failing `IDAT` CRCs before running Deep Search: Engine G includes a CRC side-channel preservation guard that warns and retains suspect CRCs when they encode ASCII text or valid/invalid `0`/`1` bitstreams.",
      "PNG assets extracted from iOS `.ipa` bundles that fail to open or show swapped red/blue colors are typically Apple `CgBI` crushed PNGs (raw Deflate + premultiplied BGRA); run Engine F to convert them into standard RGBA PNGs.",
      "If row-major `xy` LSB extraction finds nothing, check the remaining 5 Zsteg scan orders (`yx`, `xY`, `Yx`, `Xy`, `YX`), sparse bitmasks (e.g., `4:2:1`), trailing bytes past the zlib end (`unusedIdatStream`), and indexed `PLTE`/`tRNS` palette secrets.",
      "For APNG challenges that look visually normal, inspect `fcTL` flash frames, `delay_num`/`delay_den` numeric encoding, and the `(x_offset, y_offset)` scatter plot—hidden flags are often drawn directly in frame offset coordinates.",
      "Before sharing screenshots or AI-generated artwork, run the Privacy Audit to inspect and strip `eXIf`/GPS, `tIME`, and Stable Diffusion / workflow JSON prompt chunks; for cross-image arithmetic or 42 visual transforms, forward the image to `StegSolve` in one click."
    ],
    "aka": [
      "LovelyPNG",
      "PNG chunk editor",
      "PNG block studio",
      "PNG repair",
      "IHDR CRC width height recovery",
      "PNG steganography",
      "Zsteg",
      "APNG forensics",
      "Apple CgBI uncrush",
      "PNG lossless optimizer",
      "PNG metadata cleaner",
      "IDAT repair",
      "IDAT reorder",
      "PNG deep search",
      "PNG trailing data",
      "PNG privacy sanitizer",
      "AI prompt metadata",
      "PNG scanline filter"
    ]
  },
};
