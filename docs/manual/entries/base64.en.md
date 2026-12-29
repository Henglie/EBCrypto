# Base64

> UI path: **Base Family** → `Base64`. Family: Base encoding.

## L1 Quick reference

**What it is**: A general-purpose encoding (RFC 4648 §4 / §5) that turns arbitrary bytes into plain ASCII ("3 bytes → 4 characters"). It is the standard way to carry binary data through email, JSON, URL parameters and JWTs (RFC 7515 §2). It is **not** encryption — anyone can decode it. Text inputs are encoded as UTF-8 bytes; decoding returns plain text only when the output bytes are valid UTF-8, and otherwise returns escaped preview text together with a raw binary download (`base64.bin`).

**Parameters**:

| Parameter | Type | Default | Notes |
|---|---|---|---|
| URL-safe (+/ → -_) | toggle | off | Encode-only output mapping (`+`→`-`, `/`→`_` for URLs and JWTs); decoding always accepts `-` and `_` automatically |
| Pad with = (off = no padding, e.g. JWT) | toggle | on | Encode-only: when off, omits trailing `=` so length may not be a multiple of 4 |
| Strip non-alphabet chars when decoding | toggle | off | In non-strict mode, removes remaining non-alphabet chars (after whitespace removal and default-alphabet `-`/`_` normalization); when `strictMode` is also on, strict checking takes precedence |
| Strict mode (error on non-alphabet chars) | toggle | off | Runs **before** stripping: rejects any non-alphabet character with an explicit error even if *strip non-alphabet* is also toggled on |
| Custom alphabet | text | `ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/` | Replaces the 64-character table (variant challenges) |
| Show all Base64 offsets | toggle | off | Encode-only: displays static invariant segments across all 3 byte-alignment offsets |
| Offset alphabet | text | `A-Za-z0-9+/=` | Encode-only offset view: alphabet used for offset analysis |
| Offset: mark variable/padding chars | toggle | off | Encode-only offset view: highlights variable and padding positions |
| Offset: input format | select | Raw | Encode-only offset view: `Raw` / `Base64` |

**Minimal example**:

```
Input:  foobar
Params: defaults
Click Encode → Output: Zm9vYmFy
```

## L2 Details

**Walkthrough**:
1. Pick **Base Family** → `Base64`.
2. Paste plaintext and click Encode; paste a Base64 string and click Decode for the reverse direction.
3. When troubleshooting unexpected output: (a) for non-whitespace stray symbols such as `$`, enable *strict mode* alone to locate them or *strip non-alphabet* to drop them; (b) when encoding for URLs/JWTs, explicitly enable *URL-safe* and turn *padding* off as needed; (c) when decoding binary payloads, download `base64.bin` rather than copying the escaped text preview.

**How it works**: The input is split into 3-byte groups. Each 24-bit group is re-divided into four 6-bit values (0–63), and each value indexes the 64-character alphabet. A short final group is zero-padded and marked with `=`, which is why padded Base64 length is always a multiple of four and the number of trailing `=` tells you how many bytes were missing.

This tool's decode pipeline executes in a fixed order: (1) all whitespace (spaces, newlines, tabs) is unconditionally removed; (2) when using the default alphabet, `-` and `_` are automatically converted to `+` and `/` (explicit custom alphabets preserve their own characters); (3) if *strict mode* is enabled, any non-alphabet character raises an error before stripping; (4) in non-strict mode, if *strip non-alphabet* is enabled, remaining non-alphabet characters are deleted.

**Common pitfalls**:
1. **URL-safe vs. standard tables differ externally, but this tool's decoder auto-normalizes `-` and `_`.** Standard Base64 (RFC 4648 §4) uses `+` and `/`, which require percent-escaping in URLs, so JWTs (RFC 7515 §2) use RFC 4648 §5 (`-` and `_`). Even with `urlsafe` off, this decoder automatically converts `-`/`_` before decoding (e.g., `decode("-_-_", { urlsafe: false })` succeeds silently, producing bytes `fb ff bf` and `base64.bin`). Always set `urlsafe` explicitly when encoding for external strict decoders.
2. **Disabling padding breaks the "multiple of 4" check.** JWT segments omit `=`; strict external parsers may reject unpadded input, though this tool accepts unpadded input on decode. Turn *padding* off when encoding JWT segments.
3. **Whitespace (including 76-column email line breaks) is stripped automatically on decode.** Wrapped MIME Base64 (`Zm9v\nYmFy`) and space-separated text (`Zm9v YmFy`) decode directly to `foobar` in this tool under both default and strict modes. External strict decoders may reject newlines, so strip whitespace before passing data to other tools.
4. **`strictMode` takes precedence over `removeNonAlphabet`.** Decoding `Zm$hZ3toZWxsb30=` with both enabled now throws immediately in strict mode rather than silently stripping `$` into corrupted bytes. Disable *strict mode* when you intentionally want to strip stray non-alphabet characters.
5. **`=` is a placeholder, not data.** The number of `=` must match the unused bits in the final character. One too many or too few can silently produce wrong bytes or trigger a format error.

**Real-world cases**: No verified case available yet.

## More examples

| Direction | Input | Params | Output |
|---|---|---|---|
| Decode (text) | `Zm9vYmFy` | defaults | `foobar` |
| Encode (text) | `(empty)` | defaults | `(empty)` |
| Encode (bytes) | `66 6f 6f 62 61 72` | defaults | `Zm9vYmFy` |
| Encode (text, standard vs URL-safe) | `~~~` | defaults / `urlsafe=on` | `fn5+` / `fn5-` |
| Encode (bytes, URL-safe) | `fb ff bf` | `urlsafe=on` | `-_-_` (standard: `+/+/`) |
| Encode (text, unpadded) | `fo` | `padding=off` | `Zm8` |
