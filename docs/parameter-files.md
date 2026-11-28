# Parameter file input

Text, password and multiline text parameters use the same editor in the workbench and the linear recipe view. File selection and dropping use one parser and one lifetime. Numeric, boolean, choice and image parameters keep their existing input contracts.

Text parameters accept one UTF-8 file, up to 1 MiB by default. Invalid UTF-8 is rejected without replacing the existing value. BOM and spaces remain part of the value. A single-line parameter rejects line breaks. Multiline text editors convert CRLF/CR to LF and explicitly report that conversion. The file name and extension never determine the value's encoding. Algorithm-specific value validation still runs in the operation.

A descriptor can set `fileImport: false`, or declare a versioned policy:

```js
fileImport: {
  version: 1,
  format: 'text', // 'text', 'json', or 'pem'
  maxBytes: 1048576,
  rawEncodingParam: 'keyEnc', // optional; explicit raw-byte mode only
  rawByteLengths: [16, 24, 32] // optional allowed raw lengths
}
```

JSON policies require an object. A leading BOM is ignored only during syntax validation and remains in the imported string. PEM policies can restrict `pemLabels`; the operation retains responsibility for validating the decoded key/certificate. The custom Base64 alphabet has a 4 KiB file budget. The AES key offers an explicit raw-byte mode for 16/24/32 bytes. It represents those bytes using the existing `keyEnc` selection, without changing that selection. Invalid UTF-8 or line breaks that cannot be preserved by the selected input field are rejected; use hex or base64 for such bytes.

Tools stay inside the field: at the bottom right for a textarea, at the right edge for a single-line input. File selection comes first, then the eye immediately to the left of expansion when masking is available. Expansion uses an unboxed arrow icon; keyboard focus remains visible. Text padding reserves the tools' space. Masked values remain masked after import and when opening the expanded editor; revealing them requires a separate action. Save, Cancel, Escape, keyboard focus and reduced motion use the common modal lifecycle.

Long parameter descriptions do not stretch the label row. Hovering the label shows its complete descriptor text; hovering the input shows the complete placeholder and descriptor help even when the field is narrow. The help is also associated with the control through `aria-describedby`. These hints never contain the entered parameter value.

Editing, clearing, changing direction/mode/encoding, leaving the route or removing a recipe node invalidates a pending read. A late result cannot update the new editor. Expanded edits use the same revision check. Loading, success and failure are local feedback, with no file contents in diagnostics. Parsing is a pure core module; the UI component receives parser and editor callbacks.

Automatic drafts pass through the existing sensitive-data policy. AES keys and private JWK parameters/results are excluded, including output byte carriers. Old drafts are filtered under a versioned policy before restoration. Public-only JWK outputs and ordinary drafts remain eligible for restoration. File import does not alter explicit copy/download behavior.
