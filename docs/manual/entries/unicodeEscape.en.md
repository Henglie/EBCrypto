# Unicode escape

> UI path: **Text / Transport** → `Unicode escape`. Family: Text transfer encodings.

## L1 Quick reference

**What it is**: The family of escapes that writes characters as `\uXXXX`, `%uXXXX`, `U+XXXX`, or `&#xHH;`. It appears in JavaScript/JSON source, legacy `%u` escapes, and obfuscated strings.

**Parameters**:

| Parameter | Type | Default | Notes |
|---|---|---|---|
| Format (`fmt`) | select | `uXXXX` | `uXXXX` (`\uXXXX`, with surrogate pairs) / `%u` (`%uXXXX`, with surrogate pairs) / `U+` (`U+XXXX`) / `hex` (`&#xHH;` HTML numeric) |
| Escape all (`encodeAll`) | toggle | on | On = every character; off = skips only printable ASCII (`0x20`–`0x7E`), so ASCII control characters (e.g., `\t` → `\u0009`) and non-ASCII characters are still escaped |
| Padding width (`padding`) | number | 4 | Minimum hex digits (`4`–`8`; 4 inside the BMP) |
| Uppercase hex (`upperHex`) | toggle | on | Controls `A–F` hex digit casing, e.g. `\u006A` vs `\u006a` |

**Minimal example**:

```
Input:  AB
Params: defaults (uXXXX, escape all, 4 digits, uppercase)
Click Encode → Output: \u0041\u0042
```

## L2 Details

**Walkthrough**:
1. Pick **Text / Transport** → `Unicode escape`.
2. Paste `\uXXXX`, `%uXXXX`, `U+XXXX`, or `&#xHH;` text and click Decode.
3. When encoding, pick `fmt` for the target context: `uXXXX` for JS/JSON, `%u` for legacy `%uXXXX` escapes, `U+` for code-point notation, or `hex` for HTML numeric entities.

**How it works**: Each character's Unicode code point is written as a fixed-width hexadecimal number. Code points inside the BMP (U+0000–U+FFFF) fit in four digits; characters outside it (emoji, for example) are written as a UTF-16 surrogate pair in `uXXXX` and `%u` formats, or as a single full code point in `U+` and `hex` formats.

**Common pitfalls**:
1. **Characters outside the BMP are surrogate pairs in `uXXXX`/`%u`, not one unit.** `😀` (U+1F600) is written `\uD83D\uDE00`. Decoding each `\u` independently and concatenating the results produces mojibake; you must recombine the pair.
2. **`\u` is four hex digits, `\x` is two.** `\x41` is a byte escape (0–255 only) while `\u0041` is a character escape. Mixing them yields different results.
3. **Width and case affect string comparison.** `\u006A`, `\u006a`, and `\u6a` are equivalent in some parsers and not in others. Normalize to four uppercase digits before exact matching.
4. **Turning *Escape all* off still escapes ASCII control characters.** Only printable ASCII (`0x20`–`0x7E`) passes through untouched, so tabs and newlines are still escaped (e.g., `\tA` → `\u0009A`).

**Real-world cases**: No verified case available yet.

## More examples

| Direction | Input | Params | Output |
|---|---|---|---|
| Decode (text) | `\u0066\u006c\u0061\u0067` | defaults | `flag` |
| Encode (text) | `Hi` | defaults | `\u0048\u0069` |
| Encode (text, `%u`) | `AB` | `fmt=%u` | `%u0041%u0042` |
