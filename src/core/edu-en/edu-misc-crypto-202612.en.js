// English edu shard: multi-file triage, batch frequency matrix, batch carve & concat,
// ECB block visualizer, codebook substitution, and MP3 frame/structure steganography analysis.
// Pure data, no imports, no side effects.
export default {
  "miscTriage": {
    "what": "Multi-File Misc Triage Workbench: drop one or more files with an optional regex pattern to automatically orchestrate file-signature and entropy sniffing, ZIP pseudo-encryption detection/repair with recursive inner inspection, regex string scanning, metadata extraction, embedded-file trailer carving, image chunk & bit-plane LSB scanning, and animated GIF/APNG detection, pinning high-confidence findings to the top.",
    "principle": "Automated forensic triage follows a **layered peeling → parallel inspection → ranked evidence aggregation** pipeline so analysts do not have to jump manually across a dozen standalone tools:\n\n1. **Magic Sniffing & Entropy Profiling**: Identifies true container signatures (PNG, JPEG, GIF, APNG, ZIP, 7z, RAR, PDF, WAV, MP3, ELF, etc.) independently of file extensions, and computes Shannon byte entropy $H = -\\sum_{i=0}^{255} p_i \\log_2 p_i$ (near-maximal $H \\approx 8\\,\\text{bits/byte}$ signals compressed or encrypted streams, whereas lower entropy points to plaintext or structured data).\n\n2. **Automatic Recursive Unwrapping**: When a ZIP archive sets general-purpose bit flag `bit 0` without actual encryption (pseudo-encryption), the engine clears the flag in memory without mutating the source file and recursively inspects inner entries; when trailing bytes appear past a container terminator (such as PNG `IEND`, JPEG `FF D9`, or post-frame audio trailers), embedded payloads are carved and fed back into inspection.\n\n3. **Multi-Signal Ranking & Safety Bounds**: Runs string/regex search, Exif and PNG `tEXt`/`zTXt`/`iTXt` chunk extraction, pixel LSB scanning, and animated frame checks per layer, elevating matches on user regexes or hidden payloads to top cards. Executes 100% locally with zero network egress under strict recursion-depth, file-size, and memory caps.",
    "usage": "Drop one or more target files into the input area (or supply hex/Base64 bytes), optionally configure a target regex (such as `flag\\{[^}]+\\}`), recursion depth, and size cap, then run. Review the pinned high-confidence evidence cards first and forward carved files or extracted strings into specialized tools for deeper decoding.",
    "examples": [
      {
        "in": "Drop a pseudo-encrypted ZIP containing a PNG with both a tEXt comment and a trailing ZIP payload",
        "param": "flagPattern=flag\\{[^}]+\\}, autoRepairZip=true, maxDepth=3",
        "out": "[HIGH] Repaired ZIP pseudo-encryption and unwrapped 1 inner file -> pinned PNG tEXt metadata and IEND trailer hits",
        "desc": "Single triage pass chains pseudo-encryption repair, inner image metadata inspection, and trailing payload detection"
      }
    ],
    "formulas": [
      {
        "tex": "H(X) = -\\sum_{i=0}^{255} p_i \\log_2 p_i,\\quad 0 \\le H(X) \\le 8\\;\\text{bits/byte}",
        "caption": "Byte-level Shannon entropy for distinguishing plaintext, structured containers, and compressed/encrypted blobs"
      }
    ],
    "tips": [
      "Run multi-file triage first whenever a challenge ships multiple attachments or nested archives so you immediately see which files carry anomalies.",
      "High entropy inside a file claiming to be plain text or uncompressed BMP often indicates a corrupted or stripped header signature.",
      "Genuinely password-encrypted ZIP archives are explicitly reported and skipped during recursive unwrapping rather than causing stalls; pass them to dictionary or mask recovery tools instead."
    ],
    "aka": [
      "Multi-File Triage",
      "Misc Triage Workbench",
      "Automated Forensic Triage",
      "Batch File Triage",
      "Recursive File Inspection",
      "One-Click Misc Analysis",
      "miscTriage",
      "ZIP Pseudo-Encryption Triage",
      "Multi-Signal File Scanner",
      "CTF Triage Pipeline",
      "多文件体检",
      "综合体检"
    ]
  },

  "batchFreqMatrix": {
    "what": "Batch Multi-File Frequency Matrix: computes character or byte counts, relative shares, Shannon entropy, and invisible-character tallies across multiple files in one pass, presenting a sortable comparison matrix with one-click Top-1 character concatenation.",
    "principle": "When secrets are distributed across dozens of sibling documents—for example, each file encoding one key character via its most frequent letter or statistical outlier—analyzing files one by one is slow and error-prone.\n\n1. **Consistent Per-File Statistics**: For each file $F_k$ of length $N_k$ over the selected alphabet $\\Sigma$ (case-sensitive or case-insensitive letters, printable ASCII, or all 256 byte values), tallies exact counts $c_{k,s}$ and relative frequencies $f_{k,s} = c_{k,s} / N_k$, alongside Shannon entropy $H_k$ and zero-width or control-character counts.\n\n2. **Top-K Matrix & Flexible Sorting**: Extracts the Top-$K$ symbols per file into a side-by-side matrix sortable by filename, Top-1 count, Top-1 percentage share, file length, or entropy.\n\n3. **Feature Concatenation**: Joins the Top-1 (or chosen rank) character from each row in the current sorted order into a candidate key string while preserving raw counts so ties remain visible to the analyst.",
    "usage": "Drop multiple files (or paste multi-document blocks), choose the target symbol set (alphabetic, printable ASCII, or raw bytes), case-folding behavior, and sort criterion (e.g., natural filename order or descending Top-1 count), then run to inspect the matrix and copy the concatenated Top-1 string.",
    "examples": [
      {
        "in": "3 documents: doc_1 (top 'K' x18), doc_2 (top 'E' x25), doc_3 (top 'Y' x12)",
        "param": "charset=alpha, ignoreCase=true, sortBy=filename",
        "out": "doc_1: K (18) | doc_2: E (25) | doc_3: Y (12)\nTop-1 concat: KEY",
        "desc": "Sorts documents by filename and concatenates each document's most frequent letter to recover a hidden key"
      }
    ],
    "formulas": [
      {
        "tex": "f_{k,s} = \\frac{c_{k,s}}{N_k},\\quad s_k^{*} = \\arg\\max_{s \\in \\Sigma} c_{k,s}",
        "caption": "Per-file relative symbol frequency and dominant Top-1 character"
      }
    ],
    "tips": [
      "If sorting by filename produces noise, re-sort by Top-1 count or Top-1 share (ascending or descending); many challenges encode the ordering directly in the frequency magnitude.",
      "Watch for near-ties between Top-1 and Top-2 counts caused by punctuation, whitespace, or boilerplate headers—switch to alphabetic filtering when needed.",
      "Check the zero-width character column at the same time in case the batch carries secondary invisible-character payloads."
    ],
    "aka": [
      "Batch Frequency Matrix",
      "Multi-File Frequency Analysis",
      "Top-1 Character Concatenation",
      "Document Frequency Table",
      "Batch Letter Frequency",
      "Cross-File Statistics Matrix",
      "batchFreqMatrix",
      "Multi-File Character Histogram",
      "Frequency Rank Extractor",
      "Bulk Text Frequency Audit",
      "多文件频率矩阵",
      "批量频率分析"
    ]
  },

  "batchCarveConcat": {
    "what": "Batch Multi-File Carve & Concat: extracts trailing payloads or fixed-offset slices across a batch of images or binary carriers (after PNG `IEND`, JPEG `FF D9`, GIF `3B`, or a custom byte offset), sorts the slices by timestamp, filename, size, or header magic, and concatenates them losslessly into a single reconstructed file.",
    "principle": "Split-carrier steganography frequently divides a single target archive (such as a ZIP, 7z, or PNG) into $m$ fragments, appends each fragment after the end-of-file marker of a separate cover image, and hides the reassembly order in timestamps or metadata.\n\n1. **Batch Boundary Extraction**: For every carrier file $i$, locates its canonical end boundary (PNG `IEND` chunk including its 4-byte CRC, final JPEG `FF D9` EOI marker, GIF `0x3B` trailer, or an explicit decimal/`0x` byte offset and optional length) and carves the raw slice $B_i$.\n\n2. **Deterministic Ordering**: Reorders all non-empty slices by permutation $\\pi$ based on `lastModified` timestamp, natural filename order, slice length, or magic-signature priority (placing a chunk starting with `PK\\x03\\x04` first).\n\n3. **Lossless Reassembly & Sniffing**: Concatenates bytes strictly as $B = B_{\\pi(1)} \\Vert B_{\\pi(2)} \\Vert \\cdots \\Vert B_{\\pi(m)}$, sniffs the resulting magic signature and checksum, and offers direct binary download or handoff to archive/forensic tools.",
    "usage": "Drop the full batch of carrier files, select the carving rule (auto container trailer, PNG `IEND`, JPEG `FFD9`, or fixed byte offset), choose the sort key (natural filename, `lastModified` timestamp, slice size, or magic-first) and sort direction, then run to inspect each carved slice and export the merged file.",
    "examples": [
      {
        "in": "10 PNG images each carrying a 256-byte ZIP fragment past IEND ordered by ascending mtime",
        "param": "carveMode=png_iend, sortBy=mtime_asc",
        "out": "Carved 10/10 non-empty trailers, concatenated 2560 bytes, detected magic: ZIP Archive (50 4b 03 04)",
        "desc": "Extracts all PNG IEND trailers, sorts by modification timestamp, and reassembles a valid ZIP archive"
      }
    ],
    "formulas": [
      {
        "tex": "B = B_{\\pi(1)} \\Vert B_{\\pi(2)} \\Vert \\cdots \\Vert B_{\\pi(m)},\\quad |B| = \\sum_{i=1}^{m} |B_i|",
        "caption": "Order-preserving byte concatenation of carved carrier slices under permutation π"
      }
    ],
    "tips": [
      "If filename order yields a corrupt archive, immediately switch to modification-time (`mtime`) ordering or reversed order, and verify that the first fragment starts with a recognizable magic header like `50 4B 03 04` (ZIP) or `89 50 4E 47` (PNG).",
      "PNG trailer carving must advance past both the 4-byte `IEND` type and its 4-byte CRC (`AE 42 60 82`); leaving the CRC attached corrupts the merged header by 4 bytes.",
      "When transport tools strip filesystem timestamps, inspect EXIF capture times or embedded sequence numbers instead."
    ],
    "aka": [
      "Batch Carve and Concat",
      "Multi-File Trailer Merge",
      "Batch Trailer Extractor",
      "PNG IEND Batch Concat",
      "Binary Fragment Reassembly",
      "Sort and Concatenate Slices",
      "batchCarveConcat",
      "Timestamp Ordered Concat",
      "Multi-Carrier Carve Tool",
      "Offset Slice Merger",
      "批量尾部剥离",
      "多文件批量拼接"
    ]
  },

  "ecbVisualize": {
    "what": "ECB Block Frequency Visualizer (ECB Penguin Detector): partitions suspected Electronic Codebook (ECB) ciphertext into 8- or 16-byte blocks, quantifies block repetition, estimates image row stride via block autocorrelation, and renders frequent blocks as pseudo-color or binary pixels to reveal underlying image structure without the key.",
    "principle": "Under NIST SP 800-38A §6.1, ECB encrypts every plaintext block independently with the same key: $C_i = E_K(P_i)$ (block size $b=16$ bytes for AES/FIPS 197 and SM4/GB/T 32907-2016; $b=8$ bytes for DES/3DES). This deterministic mapping leaks structural patterns:\n\n1. **Block Repetition & ECB Detection**: Identical plaintext blocks always map to identical ciphertext blocks ($P_i = P_j \\Rightarrow C_i = C_j$). Given $M$ total blocks and $U$ unique blocks, the repetition ratio $R = 1 - U / M$ is near $0$ for randomized modes (CBC/CTR/GCM), but stays markedly high for images or structured records encrypted under ECB.\n\n2. **Autocorrelation Stride Estimation**: After skipping an optional header offset $O$ (such as a 54-byte BMP header or custom offset `0x109`), the block-equality autocorrelation $A(w) = \\sum_{i=0}^{M-1-w} \\mathbf{1}[C_i = C_{i+w}]$ peaks sharply at the true image width in blocks $w^*$ and its integer multiples because adjacent scanlines correlate vertically.\n\n3. **Visual Reconstruction & Honest Limits**: Maps the Top-$K$ most frequent ciphertext blocks to distinct high-contrast colors (or renders the dominant background block as white and non-background blocks as dark), with live controls for header offset, block size, row width, inversion, and vertical flip (for bottom-up BMP scanlines). This tool never recovers the secret key and cannot reveal structure in properly randomized CBC/CTR/GCM ciphertexts.",
    "usage": "Drop a ciphertext file or paste Hex/Base64, choose block size (`16` for AES/SM4 or `8` for DES/3DES) and header offset (decimal or `0x` hex, e.g. `0x36` or `0x109`), inspect the repetition rate and autocorrelation width candidates, then fine-tune width, flip-Y, and pseudo-color palette until the hidden text or silhouette snaps into focus.",
    "examples": [
      {
        "in": "AES-128-ECB encrypted 24-bit BMP ciphertext (54-byte BMP header or custom 0x109 header)",
        "param": "blockSize=16, headerOffset=0x36, flipY=true, colorMode=topK",
        "out": "Total blocks 4800, unique blocks 312, repetition 93.5% (strong ECB signal); autocorrelation stride w=60 blocks; readable outline rendered",
        "desc": "Exploits deterministic ECB block equality to visually reconstruct an image silhouette without knowing the AES key"
      }
    ],
    "formulas": [
      {
        "tex": "C_i = E_K(P_i),\\quad P_i = P_j \\Rightarrow C_i = C_j,\\quad R = 1 - \\frac{U}{M}",
        "caption": "ECB deterministic block encryption and ciphertext block repetition ratio"
      },
      {
        "tex": "A(w) = \\sum_{i=0}^{M-1-w} \\mathbf{1}[C_i = C_{i+w}]",
        "caption": "Block-index equality autocorrelation used to estimate image row stride"
      }
    ],
    "tips": [
      "Diagonal shearing in the rendered image means the width slider is off by 1–2 blocks from the true row stride; step it incrementally until vertical lines stand straight.",
      "Standard BMP files store rows bottom-to-top; enable vertical flip (`Flip Y`) if letters appear upside down.",
      "If repetition is unexpectedly near 0%, test header offsets modulo the block size (`offset + 0..15`), because a 1-byte misalignment shifts every block boundary and hides repetitions."
    ],
    "aka": [
      "ECB Penguin Detector",
      "ECB Block Visualizer",
      "ECB Mode Visualization",
      "AES-ECB Image Recovery",
      "Block Repetition Visualizer",
      "ECB Ciphertext Imaging",
      "ecbVisualize",
      "NIST SP 800-38A ECB",
      "ECB Autocorrelation Width",
      "Visual ECB Cryptanalysis",
      "ECB 企鹅检测",
      "ECB 块频可视化"
    ]
  },

  "codebookMap": {
    "what": "Known-Plaintext Codebook Substitution: builds a deterministic lookup dictionary from known ciphertext-to-plaintext sample pairs and substitutes every matching block or record in target ciphertexts while explicitly preserving unseen entries as unknown.",
    "principle": "Whenever data is transformed by a deterministic, salt-free mapping $C = f(P)$—such as fixed-key ECB block encryption, unsalted per-record hashing, deterministic field tokenization, or static substitution tables—any previously observed pair directly decrypts future occurrences of the same token:\n\n1. **Codebook Construction & Conflict Check**: Splits known `(cipher, plain)` samples by line, fixed byte width (e.g., 8B/16B hex blocks), or delimiter into a lookup map $M: C \\mapsto P$. If one ciphertext key $C$ maps to conflicting plaintexts $P_1 \\neq P_2$, the tool reports a conflict immediately (indicating non-deterministic encryption or misaligned chunking).\n\n2. **Target Substitution & Coverage Reporting**: Scans the target sequence $(C'_1, C'_2, \\dots, C'_m)$ using the same framing, replacing matched tokens with $M(C'_j)$, marking unseen tokens explicitly (e.g. `[UNKNOWN:<hex>]`), and computing coverage $\\eta = m_{\\text{hit}} / m$.\n\n3. **Honest Boundaries**: Codebook substitution performs exact known-plaintext lookup only; it never guesses secret keys or fabricates unmapped bytes.",
    "usage": "Provide known ciphertext-plaintext pairs (either `cipher:plain`/`cipher=plain` lines or parallel known-ciphertext and known-plaintext blocks), enter the target ciphertext, choose matching granularity (line, token, 8-byte block, or 16-byte block) and unknown-placeholder format, then run to view substituted output and hit ratio.",
    "examples": [
      {
        "in": "Target tokens:\n9f1a0c2b 4e8d7710 9f1a0c2b aabbccdd",
        "param": "pairs: 9f1a0c2b=ALICE, 4e8d7710=NIGHT_SHIFT; mode=token",
        "out": "ALICE NIGHT_SHIFT ALICE [UNKNOWN:aabbccdd] (matched 3/4, 75.0%)",
        "desc": "Builds a deterministic dictionary from known pairs, substitutes matching entries, and preserves unknown tokens explicitly"
      }
    ],
    "formulas": [
      {
        "tex": "M(C_i) = P_i,\\quad \\eta = \\frac{\\big|\\{j : C'_j \\in \\operatorname{dom}(M)\\}\\big|}{m}",
        "caption": "Deterministic codebook lookup map and target hit coverage ratio"
      }
    ],
    "tips": [
      "If identical ciphertexts map to conflicting plaintexts, verify whitespace/newline trimming or check whether a per-record IV or nonce is actually in use.",
      "For hex-encoded AES-ECB or SM4-ECB ciphertexts, choose 16-byte (32-hex-char) block granularity to map repeated 128-bit blocks cleanly.",
      "Pair codebook substitution with frequency ranking when only partial plaintexts are known—fixed boilerplate headers and frequent labels often bootstrap the rest of a record table."
    ],
    "aka": [
      "Codebook Lookup",
      "Codebook Substitution",
      "Known-Plaintext Codebook",
      "ECB Codebook Mapping",
      "Ciphertext Dictionary Replace",
      "Deterministic Token Substitution",
      "codebookMap",
      "Block Codebook Attack",
      "Plaintext Ciphertext Table",
      "Record Codebook Decoder",
      "已知明文码本替换",
      "码本对照替换"
    ]
  },

  "mp3FrameAnalyze": {
    "what": "MP3 Frame-Bit & Structural Steganography Analyzer: pure client-side parser for ID3v2/ID3v1 tags, MPEG-1/2/2.5 Layer III frame headers (`private bit`, `padding bit`, `copyright`, `original`), Layer III side-information `private_bits`, Xing/Info/LAME ancillary bytes, inter-frame gaps, and post-frame trailers, automatically decoding hidden ASCII/UTF-8 text and embedded file magic.",
    "principle": "An MP3 file combines optional metadata containers with a sequence of self-describing MPEG audio frames defined by ISO/IEC 11172-3 (MPEG-1) and ISO/IEC 13818-3 (MPEG-2), exposing several non-acoustic channels commonly abused for steganography:\n\n1. **ID3v2 Header & ID3v1 Trailer Tags**: Parses the 10-byte `ID3` header whose 28-bit synchsafe body size is $S = \\sum_{k=0}^{3} (b_k \\bmod 128)\\cdot 2^{7(3-k)}$, extracts standard frames (`TIT2`, `COMM`, `TXXX`, etc.), and checks the tag's trailing padding region for non-zero hidden bytes. Also parses 128-byte `TAG` (ID3v1/1.1) records at EOF or before an appended payload.\n\n2. **Frame-by-Frame MPEG Header & Length**: Locates every 11-bit `0xFFE` frame sync, decodes MPEG version, layer, bitrate $B$ (bps), sample rate $f_s$ (Hz), `padding bit` $p \\in \\{0,1\\}$, `private bit`, channel mode, `copyright`, and `original`, and computes exact Layer III frame length:\n$$L_{\\text{MPEG-1}} = \\left\\lfloor \\frac{144 \\cdot B}{f_s} \\right\\rfloor + p,\\qquad L_{\\text{MPEG-2/2.5}} = \\left\\lfloor \\frac{72 \\cdot B}{f_s} \\right\\rfloor + p$$\n\n3. **Bitstream Recovery & Ancillary/Trailer Carving**: Aggregates per-frame `private bit`, `padding bit`, `copyright`, `original`, and Layer III side-info `private_bits`, packs bits in `MSB-first` or `LSB-first` 8-bit order, tests UTF-8/ASCII decoding plus `1..7` bit-shift alignment, and inspects Xing/Info/LAME ancillary bytes, inter-frame gaps, and post-frame trailing bytes for flags or file magic signatures (ZIP, PNG, PDF, etc.). This analyzer inspects structural and header channels and is distinct from password-keyed MP3Stego (`part2_3_length` parity) decoding.",
    "usage": "Drop an MP3 file (or paste hex/Base64 bytes), select `bitOrder` (`msb` default, `lsb`, or `both`), adjust `maxFrames` (default `20000`), and choose `outputFormat` (`report` or structured `json`). When post-frame trailing bytes are present, a downloadable binary artifact is attached automatically.",
    "examples": [
      {
        "in": "fff315c00000000000000000000000000000000000000000fff314c00000000000000000000000000000000000000000666c61677b6d70335f7461696c7d",
        "param": "bitOrder=msb, outputFormat=report",
        "out": "flag{mp3_tail}",
        "desc": "Two MPEG-2 Layer III frames (8 kbps / 24 kHz, 24 bytes each, privateBit=1,0) followed by a 14-byte text trailer automatically carved and highlighted",
        "run": {
          "dir": "run",
          "params": {
            "bitOrder": "msb",
            "outputFormat": "report"
          },
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "L_{\\text{MPEG-1,L3}} = \\left\\lfloor \\frac{144 \\cdot B}{f_s} \\right\\rfloor + p,\\quad L_{\\text{MPEG-2/2.5,L3}} = \\left\\lfloor \\frac{72 \\cdot B}{f_s} \\right\\rfloor + p",
        "caption": "MPEG-1 and MPEG-2/2.5 Layer III frame length formulas (B in bps, f_s in Hz, p = padding bit)"
      },
      {
        "tex": "S_{\\text{ID3v2}} = \\sum_{k=0}^{3} (b_k \\bmod 128) \\cdot 2^{7(3-k)}",
        "caption": "ID3v2 4-byte synchsafe 28-bit unsigned size encoding"
      }
    ],
    "tips": [
      "Standard encoders normally leave `private bit` constantly `0` (or rarely `1`); mixed `0` and `1` values across frames are a strong indicator of frame-header bit steganography.",
      "If `msb` unpacking yields garbled bytes, switch `bitOrder` to `both` to check `lsb` bit order and inspect the report's bit-offset alignment hints.",
      "Challenges sometimes append hidden archives directly after a 128-byte ID3v1 `TAG` footer; this tool separates the ID3v1 record from the post-ID3v1 trailer automatically."
    ],
    "aka": [
      "MP3 Frame Stego",
      "MP3 Frame Bit Analyzer",
      "MP3 Header Bit Analysis",
      "MP3 Private Bit Steganography",
      "MPEG Layer III Parser",
      "MP3 Padding Bit Analysis",
      "MP3 Side Info Inspection",
      "ID3v2 Padding Scanner",
      "Xing LAME Ancillary Inspector",
      "MP3 Trailer Carve",
      "mp3FrameAnalyze",
      "MP3 帧位分析",
      "MP3 隐写分析"
    ]
  }
};
