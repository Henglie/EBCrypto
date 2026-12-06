/*
 * edu-protocol-eval-suite.en.js — Protocol parser edu cards (APDU / USB CCID UKey / IPsec / HAR 1.2).
 * Pure data module, no imports, no side effects.
 */
export default {
  apduParse: {
    what: "ISO/IEC 7816-4 smartcard APDU and BER-TLV parser: dissects Command APDUs across all 7 cases (Case 1, 2S, 2E, 3S, 3E, 4S, 4E), Response APDUs (Data + SW1-SW2), and nested FCI/FCP/EMV/PBOC BER-TLV templates.",
    principle:
      "**1. Command APDU Structure & Seven Cases (ISO/IEC 7816-4 §5.1)**\n" +
      "Every Command APDU begins with a 4-byte header `CLA | INS | P1 | P2`. `CLA` encodes class scope, logical channel (`0..19`), command chaining, and Secure Messaging (SM) flags. The optional body falls strictly into 7 cases:\n" +
      "- **Case 1**: 4 bytes (no $L_c$, no $L_e$);\n" +
      "- **Case 2S / 2E**: $L_e$ only — 5 bytes short (`0x00` means $N_e=256$) or 7 bytes extended (`00 B1 B2`, `0000` means $N_e=65536$);\n" +
      "- **Case 3S / 3E**: $L_c \\parallel Data$ only — $5+L_c$ short bytes or $7+L_c$ extended bytes (`00 Lc1 Lc2`);\n" +
      "- **Case 4S / 4E**: both $L_c \\parallel Data$ and $L_e$ — $6+L_c$ short bytes or $9+L_c$ extended bytes.\n\n" +
      "**2. Response APDU & Status Words (ISO/IEC 7816-4 §5.1.3)**\n" +
      "Response APDUs carry optional `Data` plus trailing `SW1 SW2`: `9000` indicates success; `61XX` signals `XX` remaining bytes fetchable via `GET RESPONSE`; `63CX` reports verification retries remaining (`X`); `6CXX` indicates the exact `Le=XX` expected; `6982`/`6A82`/`6D00`/`6E00` report security, reference, INS, or CLA errors.\n\n" +
      "**3. BER-TLV Dissection**: Supports single-byte and multi-byte tags (`5F20`, `9F26`, `BF0C`), short/long definite lengths, indefinite lengths, and recursive constructed decoding.",
    usage:
      "Provide a single Hex/Base64 frame or a multi-line transcript prefixed with `>>`/`<<` (or `C-APDU:`/`R-APDU:`). Configure direction (`auto`/`command`/`response`), BER-TLV decoding, and text/JSON output.",
    examples: [
      {
        in: "00 A4 04 00 08 A0 00 00 03 33 01 01 01 00",
        param: "direction=auto, decodeTlv=true",
        out: "[Command APDU] Case 4S (Short) | len=14 B",
        desc: "PBOC SELECT AID Command APDU (Case 4S: Lc=8, Le=256)",
        run: { dir: "run", params: { direction: "auto", decodeTlv: true }, match: "contains" },
      },
      {
        in: "6F 0E 84 07 A0 00 00 03 33 01 01 A5 03 50 01 41 90 00",
        param: "direction=response, decodeTlv=true",
        out: "Tag 6F (File Control Information (FCI) Template)",
        desc: "SELECT Response APDU with nested FCI BER-TLV and SW=9000",
        run: { dir: "run", params: { direction: "response", decodeTlv: true }, match: "contains" },
      },
    ],
    tips: [
      "Short `Le=0x00` means 256 bytes, whereas extended `Le=00 00` means 65,536 bytes.",
      "Prefix transcript lines with `>>` and `<<` to analyze an entire smartcard command/response session at once.",
      "Truncated headers or `Lc`/total-length mismatches fail explicitly instead of guessing.",
    ],
    aka: [
      "APDU parser", "ISO 7816-4", "ISO/IEC 7816-4", "smartcard APDU", "C-APDU",
      "R-APDU", "BER-TLV", "SW1 SW2", "Case 4E", "SELECT AID",
      "APDU 解析", "智能卡 APDU", "PBOC APDU", "GlobalPlatform APDU",
    ],
  },

  ukeyPacketParse: {
    what: "USB CCID 1.1 and Smart-Key (UKey) packet parser: decodes 10-byte CCID Bulk-OUT/Bulk-IN headers and USBPCAP/PCAPNG captures, pairs frames by `bSeq`, and dissects embedded ATR, ISO/IEC 7816-4 APDUs, and GM/T 0016/0017 SKF operations.",
    principle:
      "**1. USB CCID Rev 1.1 10-Byte Header**\n" +
      "Every CCID frame uses little-endian framing: `bMessageType (1B) | dwLength (4B LE) | bSlot (1B) | bSeq (1B) | message-specific (3B)` followed by `dwLength` payload bytes:\n" +
      "- **Bulk-OUT (PC to Reader)**: `0x62 PC_to_RDR_IccPowerOn`, `0x63 PowerOff`, `0x65 GetSlotStatus`, `0x6F XfrBlock`, `0x61 SetParameters`, `0x6C GetParameters`, `0x6A Escape`;\n" +
      "- **Bulk-IN (Reader to PC)**: `0x80 RDR_to_PC_DataBlock`, `0x81 SlotStatus`, `0x82 Parameters`, `0x83 Escape`, exposing `bStatus` (ICC/command status) and `bError`.\n\n" +
      "**2. Inner Payload & Capture Pairing**\n" +
      "Power-on responses (`0x62 <-> 0x80`) decode ISO/IEC 7816-3 ATR (`TS`, `T0`, `TAi..TDi`, historical bytes, `TCK`). `0x6F <-> 0x80` exchanges delegate to the ISO/IEC 7816-4 APDU parser and annotate GM/T 0016 / GM/T 0017 SKF smart-key commands (`SKF_VerifyPIN`, `SKF_GenRandom`, `SKF_GenECCKeyPair`, `MSE`, `PSO`). Supports `LINKTYPE 249` (USBPCAP) and `189/220` USB captures.",
    usage:
      "Paste raw CCID hex/Base64 (single or concatenated frames) or load a USBPCAP/PCAPNG capture. Outputs paired slot/sequence summaries or structured JSON.",
    examples: [
      {
        in: "62000000000001010000800800000000010000003b640000534b4631",
        param: "inputEnc=hex",
        out: "[ATR] Direct (0x3B) | Protocols: T=0 | Historical (4 B): 53 4B 46 31",
        desc: "PC_to_RDR_IccPowerOn (bSeq=1) paired with RDR_to_PC_DataBlock ATR",
        run: { dir: "run", params: { inputEnc: "hex" }, match: "contains" },
      },
      {
        in: "6f0800000000020000008020000003313233800200000000020000009000",
        param: "inputEnc=hex",
        out: "SKF_VerifyPIN",
        desc: "XfrBlock wrapping GM/T 0016 VERIFY PIN paired with 9000 response",
        run: { dir: "run", params: { inputEnc: "hex" }, match: "contains" },
      },
    ],
    tips: [
      "`dwLength` in USB CCID headers is little-endian, while the inner ISO/IEC 7816-4 APDU and BER-TLV remain big-endian.",
      "Zero-length URB handshake packets in USBPCAP captures are skipped automatically; Bulk transfers are paired by `(bus, device, bSlot, bSeq)`.",
      "`0x6A / 0x83 Escape` frames frequently carry vendor-specific GM/T 0017 SKF extensions.",
    ],
    aka: [
      "USB CCID", "CCID 1.1", "USB CCID 1.1", "UKey packet parser", "smart key CCID",
      "GM/T 0016", "GM/T 0017", "SKF", "USBPCAP", "XfrBlock",
      "IccPowerOn", "ATR decoder", "RDR_to_PC_DataBlock", "USB CCID 解析",
    ],
  },

  ipsecParse: {
    what: "IPsec / IKE / GM/T 0022-2014 packet parser: dissects IKEv1 (RFC 2409), IKEv2 (RFC 7296), GM/T 0022-2014 IPSec VPN, NAT-T (UDP 4500), ESP (IP proto 50), and AH (IP proto 51) from raw hex or PCAP/PCAPNG captures.",
    principle:
      "**1. 28-Byte ISAKMP / IKE Header (RFC 2409 / RFC 7296)**\n" +
      "Fixed layout: `Initiator SPI (8B) | Responder SPI (8B) | Next Payload (1B) | Version (1B) | Exchange Type (1B) | Flags (1B) | Message ID (4B) | Length (4B BE)`. Payloads are walked sequentially (`SA`, `Proposal`, `Transform`, `KE`, `IDi`/`IDr`, `CERT`, `CERTREQ`, `AUTH`, `Nonce`, `Notify`, `Delete`, `Vendor ID`, `TSi`/`TSr`, `SK`).\n\n" +
      "**2. Standard & GM/T 0022-2014 Transforms**\n" +
      "Recognizes both standard RFC 7296/2409 transform IDs (AES-CBC/GCM, ChaCha20-Poly1305, HMAC-SHA2, MODP/ECP/Curve25519) and **GM/T 0022-2014** transforms (`SM1-CBC`, `SM4-CBC`, `SM4-GCM`, `SM3`/`HMAC-SM3`, `SM2` authentication, `SM2-256` group).\n\n" +
      "**3. NAT-T, ESP & AH**\n" +
      "Handles RFC 3948 UDP 4500 Non-ESP Marker (`00000000` + IKE) and UDP-encapsulated ESP, plus raw/IP-layer ESP (`SPI`, `Sequence Number`, encrypted length) and AH (`Next Header`, `Payload Len`, `SPI`, `Seq`, `ICV`).",
    usage:
      "Load a PCAP/PCAPNG capture or paste raw hex/Base64. Leave `proto=auto` to auto-detect PCAP, NAT-T, IPv4/IPv6, or raw IKE; select `esp` or `ah` for bare ESP/AH headers.",
    examples: [
      {
        in: "112233445566778800000000000000002120220800000000000000440000002800000024010100030300000c01000014800e008003000008020000050000000804000013",
        param: "proto=ike, inputEnc=hex",
        out: "ENCR: ENCR_AES_GCM_16 [Key Length=128 bits]",
        desc: "IKEv2 IKE_SA_INIT SA proposal (AES-GCM-16 + PRF-SHA2-256 + ECP-256)",
        run: { dir: "run", params: { proto: "ike", inputEnc: "hex" }, match: "contains" },
      },
      {
        in: "112233445566778800000000000000000110020000000000000000540000003800000001000000010000002c01010001000000240101000080010081800200808003008080040080800b0001000c000400007080",
        param: "proto=ike, inputEnc=hex",
        out: "SM4-CBC (GM/T 0022-2014)",
        desc: "IKEv1 / GM/T 0022-2014 SA proposal (SM4-CBC + SM3 + SM2)",
        run: { dir: "run", params: { proto: "ike", inputEnc: "hex" }, match: "contains" },
      },
    ],
    tips: [
      "When the IKEv1 Encryption flag (`0x01`) is set, everything after the 28-byte header is ciphertext and payload walking stops explicitly.",
      "On UDP port 4500 (RFC 3948), a leading `00000000` marker denotes IKE signaling; any non-zero 4-byte prefix denotes UDP-encapsulated ESP.",
      "AH header length in bytes equals `(PayloadLen + 2) * 4` per RFC 4302 §2.2.",
    ],
    aka: [
      "IPsec parser", "IKEv1", "IKEv2", "RFC 2409", "RFC 7296",
      "GM/T 0022-2014", "ISAKMP", "ESP header", "AH header", "NAT-T 4500",
      "SM4 IPsec", "IKE SA Proposal", "IPsec 解析", "国密 IPSec",
    ],
  },

  harParse: {
    what: "Offline W3C HAR 1.2 HTTP Archive parser and security analyzer: summarizes creator, pages, status/MIME/TLS/timing distributions, filters entries by URL/method/status, and audits auth headers, cookies, JWTs, cleartext HTTP leaks, and Base64/JSON bodies.",
    principle:
      "**1. W3C HAR 1.2 Schema & Telemetry Summary**\n" +
      "Validates the root `log` object and `log.entries` array, aggregates `creator`/`browser`/`pages`, HTTP status classes, method/MIME breakdowns, HTTPS vs cleartext `http://` counts, and per-stage timings (`blocked`, `dns`, `connect`, `ssl`, `send`, `wait`, `receive`).\n\n" +
      "**2. Security & Forensics Views**\n" +
      "- **Tokens (`tokens`)**: detects and locally decodes JWTs across headers, cookies, URLs, and bodies, flagging `alg=none` or missing signatures;\n" +
      "- **Cleartext Credentials**: flags `Authorization`, `Cookie`, `X-API-Key`, or password/token payloads sent over unencrypted `http://`;\n" +
      "- **Headers & Cookies**: checks `Set-Cookie` for missing `HttpOnly`/`Secure` on session cookies, missing HSTS/CSP/`X-Content-Type-Options`, and wildcard CORS with credentials;\n" +
      "- **Bodies (`bodies`)**: decodes `encoding: \"base64\"` response payloads, identifies binary magic, and parses JSON bodies.",
    usage:
      "Paste W3C HAR 1.2 JSON text or drop a `.har` file. Switch `extractMode` between `summary`, `entries`, `headers`, `cookies`, `tokens`, and `bodies`, and optionally filter with `urlFilter`, `methodFilter`, and `statusFilter`.",
    examples: [
      {
        in: '{"log":{"version":"1.2","creator":{"name":"TestAgent","version":"1.0"},"entries":[{"startedDateTime":"2026-12-05T00:00:00Z","time":42,"request":{"method":"GET","url":"https://api.example.test/v1/me","headers":[{"name":"Authorization","value":"Bearer eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJhZG1pbiJ9."}]},"response":{"status":200,"statusText":"OK","headers":[],"content":{"size":11,"mimeType":"application/json","text":"eyJvayI6dHJ1ZX0=","encoding":"base64"}}}]}}',
        param: "extractMode=tokens",
        out: "CRITICAL: alg=none (unsigned JWT)",
        desc: "Extract and locally decode Bearer JWT token",
        run: { dir: "run", params: { extractMode: "tokens" }, match: "contains" },
      },
      {
        in: '{"log":{"version":"1.2","creator":{"name":"TestAgent","version":"1.0"},"entries":[{"startedDateTime":"2026-12-05T00:00:00Z","time":12,"request":{"method":"GET","url":"https://api.example.test/v1/me","headers":[]},"response":{"status":200,"statusText":"OK","headers":[],"content":{"size":11,"mimeType":"application/json","text":"eyJvayI6dHJ1ZX0=","encoding":"base64"}}}]}}',
        param: "extractMode=bodies",
        out: 'JSON: {"ok":true}',
        desc: "Decode Base64-encoded JSON response body",
        run: { dir: "run", params: { extractMode: "bodies" }, match: "contains" },
      },
    ],
    tips: [
      "All JWT decoding, Base64 body decoding, and header auditing runs 100% locally offline with zero external requests.",
      "`statusFilter` accepts exact codes (`200`), class patterns (`4xx`), or ranges (`400..499`).",
      "`urlFilter` supports case-insensitive substrings or `/regex/flags` expressions.",
    ],
    aka: [
      "HAR parser", "HAR 1.2", "W3C HAR 1.2", "HTTP Archive", "har forensics",
      "HAR token extractor", "HAR JWT decode", "HAR cookie audit", "HAR base64 body", "HAR security audit",
      "HTTP archive analyzer", "HAR 解析", "HAR 取证", "HTTP session forensics",
    ],
  },
};
