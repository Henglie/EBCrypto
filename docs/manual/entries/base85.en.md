# Base85 / Ascii85

> UI path: **Base Family** → `Base85 / Ascii85`. Family: Base encoding.

## L1 Quick reference

**What it is**: A denser-than-Base64 encoding that represents 4 bytes with 5 characters. Adobe Ascii85 (usually wrapped in `<~ ~>`) and ZeroMQ's Z85 are both variants of it.

**Parameters**:

| Parameter | Type | Default | Notes |
|---|---|---|---|
| Alphabet | select | `Standard` | `Standard` (Adobe Ascii85) / `Z85` (ZeroMQ) / `IPv6` (RFC 1924) |
| Custom Alphabet (85 chars, empty = preset above) | text | empty | 85 distinct characters |
| Compat mode (output without `<~ ~>` wrapper) | toggle | off | Disables the wrapper |
| Output `<~ ~>` wrapper (Standard only) | toggle | on | Adds the boundary markers |
| All-zero group char (Standard) | text | `z` | A 4-byte zero group collapses to this character |
| Strip non-alphabet chars when decoding | toggle | off | Removes whitespace etc. |

**Minimal example**:

```
Input:  Hello
Params: Standard (default, with <~ ~>)
Click Encode → Output: <~87cURDZ~>
```

## L2 Details

**Walkthrough**:
1. Pick **Base Family** → `Base85 / Ascii85`.
2. If the string starts with `<~` and ends with `~>`, it is Adobe Ascii85 — decode it directly.
3. If there is no wrapper, try *Compat mode* first; if it is still garbled, switch to `Z85` or `IPv6`. These three alphabets are not interchangeable.

**How it works**: Each 4-byte group is read as an unsigned 32-bit integer and written in base 85 as exactly 5 digits (85⁵ > 2³²). Adobe's version collapses an all-zero 4-byte group into a single `z` and marks the block boundaries with `<~ ~>`; Z85 neither compresses nor wraps — it only changes the alphabet.

**Common pitfalls**:
1. **`<~ ~>` is a marker, not data.** If the decoder does not strip or recognize the wrapper, `<~` participates in the arithmetic and every subsequent character is shifted.
2. **The `z` zero-group rule is Adobe-only.** Z85 has no such rule, so the same zero bytes produce a different length in the two variants; you cannot swap them.
3. **The 4-byte multiple restriction applies only to `Z85`, `IPv6`, and custom alphabets — `Standard` handles arbitrary lengths.** Standard Adobe Ascii85 pads a short final group with zero bytes and emits `size + 1` characters per specification (e.g., 3-byte `abc` / `61 62 63` encodes to `<~@:E^~>`, matching reference Adobe Ascii85). By contrast, `Z85` and `IPv6` (RFC 1924) strictly require input byte lengths to be multiples of 4 on encode (and multiples of 5 characters on decode), raising an explicit error otherwise.
4. **Z85 puts `#`, `@`, `%`, `$` at the end of its table.** Ascii85 uses a contiguous `!`–`u` range. Visual similarity tells you nothing here — you have to try the variant.

**Real-world cases**: No verified case available yet.

## More examples

| Direction | Input | Params | Output |
|---|---|---|---|
| Encode (text) | `Hello` | defaults | `<~87cURDZ~>` |
| Decode (text) | `<~87cURDZ~>` | defaults | `Hello` |
| Encode (bytes) | `61 62 63` | defaults | `<~@:E^~>` |
