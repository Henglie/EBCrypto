# Quoted-Printable

> UI path: **Text / Transport** → `Quoted-Printable`. Family: Text transfer encodings.

## L1 Quick reference

**What it is**: The MIME encoding used by email (RFC 2045): non-ASCII bytes become `=XX`, and standard email lines use a trailing `=` as a soft line break. A wall of `=XX` means this encoding.

**Parameters**: none — encoding and decoding are fully automatic.

**Minimal example**:

```
Input:  two CJK characters, U+4F60 U+597D (UTF-8: E4 BD A0 E5 A5 BD)
Click Encode → Output: =E4=BD=A0=E5=A5=BD
```

## L2 Details

**Walkthrough**:
1. Pick **Text / Transport** → `Quoted-Printable`.
2. Paste QP text and click Decode; the encode direction converts plaintext to QP.
3. If you see repeated three-byte groups such as `=E4=BD=A0`, the original text is UTF-8 Chinese.

**How it works**: Printable ASCII (33–126 except `=`), space (`0x20`), and tab (`0x09`) are kept as-is. Every other byte is written as `=` plus two uppercase hex digits; `=` itself becomes `=3D`. Strict RFC 2045 email formatting also limits lines to 76 characters (using trailing `=` soft line breaks) and escapes trailing whitespace; **to keep round-tripping simple, this tool's encoder does not enforce 76-character line wrapping and does not escape trailing spaces or tabs** (e.g., `"a "` encodes as `"a "` and 100 `"A"`s emit no `=\n`), while the decoder fully unfolds `=\r?\n` soft line breaks.

**Common pitfalls**:
1. **A trailing `=` is not data.** In standard RFC 2045 mail payloads it is a soft line break and the next line must be joined to it (this tool's decoder automatically unfolds `=\r?\n`). Treating it as `=3D` inserts extra bytes.
2. **A literal `=` must be written `=3D`.** If an unescaped `=` appears in the payload, the decoder consumes the following characters as an escape.
3. **This tool does not escape trailing spaces or wrap at 76 characters.** RFC 2045 requires `=20` for trailing spaces and 76-character line limits so SMTP gateways do not strip whitespace; **this tool leaves trailing spaces unescaped and outputs a single unwrapped line**, so apply wrapping and trailing-space escaping separately if feeding a strict SMTP pipeline.
4. **Similar to URL encoding but with a different prefix.** QP uses `=`, URL encoding uses `%`. `=E4=BD=A0` is QP; `%E4%BD%A0` is URL encoding — do not nest them by mistake.

**Real-world cases**: No verified case available yet.

## More examples

| Direction | Input | Params | Output |
|---|---|---|---|
| Decode (text) | `=E4=BD=A0=E5=A5=BD` | defaults | `\u4F60\u597D` |
| Encode (text) | `hello world` | defaults | `hello world` |
| Encode (bytes) | `e4 bd a0 e5 a5 bd` | defaults | `=E4=BD=A0=E5=A5=BD` |

> Note: non-ASCII input and output in the table are shown in `\uXXXX` form; the actual characters are the corresponding Unicode code points.
