/*
 * edu-oursecret.en.js — English educational card shard for OurSecret Forensic Inspector & Trailer Carver (pure data, no side effects).
 */
export default {
  ourSecretTool: {
    what: "Scans and inspects **OurSecret** EOF-appended steganography containers (magic signature `9E 97 BA 2A` and `40`-byte header), measures encrypted payload Shannon entropy, and losslessly extracts the raw trailer or strips it to restore the clean original carrier; password decryption of the proprietary payload requires the original Windows binary (`oursecretLaunch`).",
    principle:
      "Unlike pixel-domain LSB or JPEG DCT steganography, the closed-source Windows freeware **OurSecret** embeds data through **EOF container appending**: the original carrier file $C$ remains completely untouched from byte $0$ to $L_{\\mathrm{carrier}} - 1$, and a proprietary container $T$ is concatenated right after the carrier's end-of-file ($\\mathrm{EOF}$), forming $F = C \\parallel T$.\n\n" +
      "Public digital forensics literature documents that an OurSecret container begins with the fixed `4`-byte magic signature `9E 97 BA 2A`, followed by `36` bytes of proprietary header metadata, making a `40`-byte header block ($H = 40$). Bytes from offset $+40$ to EOF store the encrypted payload stream of length $L_{\\mathrm{payload}} = L_{\\mathrm{trailer}} - 40$:\n\n" +
      "```text\n" +
      "[0 .. off-1]        : Original Carrier Bytes C (JPEG / PNG / WAV / ...)\n" +
      "[off .. off+3]      : Magic Signature = 9E 97 BA 2A (4 B)\n" +
      "[off+4 .. off+39]   : Proprietary Header Metadata (36 B, total header = 40 B)\n" +
      "[off+40 .. EOF-1]   : Encrypted Payload Stream P_enc (high Shannon entropy)\n" +
      "```\n\n" +
      "Forensic triage relies on three verifiable checks:\n" +
      "1. Full-buffer scanning locates every occurrence of `9E 97 BA 2A` and measures $L_{\\mathrm{trailer}} = L_{\\mathrm{total}} - \\mathrm{off}$; any hit with $L_{\\mathrm{trailer}} < 40$ bytes is flagged as a **truncated container or accidental 4-byte false positive**.\n" +
      "2. Shannon entropy $H(P_{\\mathrm{enc}})$ is computed on bytes after the `40`-byte header; authentic encrypted payloads typically sit near $7.5\\text{--}8.0\\ \\mathrm{bits/byte}$.\n" +
      "3. Because compressed media streams can occasionally contain `9E 97 BA 2A` by coincidence, targeting the **EOF-nearest (last) occurrence** (`occurrence = 0`) protects extraction and carrier stripping while `inspect` enumerates all hits for review.\n\n" +
      "**Honest Closed-Source Boundary**: OurSecret is closed-source Delphi Windows freeware with no publicly documented cipher, padding, or password KDF specification. This pure-JS module never fabricates a guessed decryption routine; it delivers lossless detection, header inspection, raw trailer extraction, and clean carrier recovery, while password decryption requires the native Windows binary via `oursecretLaunch`.",
    formulas: [
      {
        tex: "L_{\\mathrm{total}} = L_{\\mathrm{carrier}} + L_{\\mathrm{trailer}}, \\qquad L_{\\mathrm{trailer}} = 40 + L_{\\mathrm{payload}} \\quad (L_{\\mathrm{trailer}} \\ge 40)",
        caption: "Total file length, carrier size, 40-byte container header, and payload partition",
      },
      {
        tex: "C = F[0 : \\mathrm{off}), \\qquad T = F[\\mathrm{off} : L_{\\mathrm{total}}), \\qquad T[0 : 4) = \\texttt{9E 97 BA 2A}",
        caption: "Lossless carrier stripping and raw OurSecret trailer slice boundaries",
      },
      {
        tex: "H_{\\mathrm{hdr}} = T[0 : 40), \\qquad P_{\\mathrm{enc}} = T[40 : L_{\\mathrm{trailer}})",
        caption: "40-byte container header block versus remaining encrypted payload stream",
      },
      {
        tex: "H(P_{\\mathrm{enc}}) = -\\sum_{b=0}^{255} p(b)\\log_{2} p(b) \\in [0, 8]\\ \\mathrm{bits/byte}",
        caption: "Payload Shannon entropy (encrypted payloads typically cluster near 7.5 to 8.0 bits/byte)",
      },
    ],
    usage:
      "Drop a suspect carrier file (JPEG, PNG, WAV, PDF, etc.) directly or paste Hex, Base64, or a DataURL with `inputEnc` (default `auto`):\n" +
      "1. `mode = inspect` (default): scans the full buffer for `9E 97 BA 2A`, reports carrier magic, hex and decimal offset(s), carrier versus trailer byte counts, `40`-byte header breakdown, payload entropy, and truncated `< 40 B` warnings.\n" +
      "2. `mode = extractTrailer`: carves the raw bytes from the selected signature offset through EOF into a downloadable `.ourse` artifact without altering a single byte.\n" +
      "3. `mode = stripCarrier`: removes the appended OurSecret trailer and returns the byte-exact original carrier file (auto-sniffing `.jpg`, `.png`, `.wav`, etc.) for hash verification or clean downstream inspection.\n" +
      "4. `occurrence`: `0` (default) selects the last (EOF-nearest) match; enter `1..N` to target a specific occurrence when multiple matches exist.",
    examples: [
      {
        in: "ffd8ffe000104a46494600010100000100010000ffd99e97ba2a0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f2021222324a3f15c89e4207b6d12c8903f56a7d4eb",
        param: "mode=inspect, inputEnc=hex",
        out: "0x00000016 (22)",
        desc: "Detects a 56-byte OurSecret container (40B header + 16B payload) appended right after a 22-byte minimal JPEG at offset 0x00000016 (22).",
        run: {
          dir: "run",
          params: { mode: "inspect", inputEnc: "hex", occurrence: 0 },
          match: "contains",
        },
      },
      {
        in: "ffd8ffe000104a46494600010100000100010000ffd99e97ba2a0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f2021222324a3f15c89e4207b6d12c8903f56a7d4eb",
        param: "mode=stripCarrier, inputEnc=hex",
        out: "oursecret_carrier_clean.jpg",
        desc: "Strips the 56-byte appended container and recovers the exact 22-byte original JPEG carrier bit-for-bit.",
        run: {
          dir: "run",
          params: { mode: "stripCarrier", inputEnc: "hex", occurrence: 0 },
          match: "contains",
        },
      },
      {
        in: "89504e470d0a1a0a9e97ba2a0011223344556677",
        param: "mode=inspect, inputEnc=hex",
        out: "40B",
        desc: "Flags a 12-byte trailing match after PNG magic as truncated / possible false positive because fewer than 40 header bytes remain.",
        run: {
          dir: "run",
          params: { mode: "inspect", inputEnc: "hex", occurrence: 0 },
          match: "contains",
        },
      },
    ],
    tips: [
      "When drag-and-drop file forensics or `trailerCarve` reports `OurSecret` (`9E 97 BA 2A`) at the carrier's end-of-body offset, switch to this tool to verify the `40`-byte header and payload entropy.",
      "Because OurSecret appends strictly after EOF, `stripCarrier` restores a clean carrier whose SHA-256 matches the original untouched file, making it easy to rule out secondary LSB or metadata tampering.",
      "Compressed streams inside large carriers can accidentally contain `9E 97 BA 2A`; always check whether the hit sits at the carrier's true EOF and use `occurrence = 0` to default to the EOF-nearest match.",
      "Any match with fewer than `40` trailing bytes is either truncated during transfer or a coincidental 4-byte collision rather than a complete OurSecret container.",
      "Once confirmed as an OurSecret container, gather candidate passphrases from challenge text, EXIF metadata, or earlier stages, and decrypt using the native Windows binary via `oursecretLaunch`.",
    ],
    aka: [
      "OurSecret",
      "Our Secret",
      "oursecret",
      "OurSecret forensics",
      "OurSecret inspector",
      "OurSecret trailer",
      "OurSecret carver",
      "OurSecret carrier strip",
      "OurSecret signature",
      "9E 97 BA 2A",
      "9e97ba2a",
      "OurSecret EOF",
      "40-byte header stego",
      "EOF appended container",
      "trailing steganography",
      "proprietary stego container",
      "OurSecret container scan",
      "OurSecret header breakdown",
    ],
  },
};
