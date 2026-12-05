/* sssEFs v1.2 English edu card (pure data). */
export default {
  sssEFs: {
    what:
      "`sssEFs` is a Windows file-encryption tool published on 52pojie. This operation implements its **v1.2 file format**: most file bytes remain unchanged, selected header and spaced body bytes are XORed, and encrypted metadata is appended to the tail. Files are interoperable with the original Windows tool.",
    principle:
      "Let `size` be the original length, `rounds` the number of encrypted positions, `headRounds` the header positions, and `randoms` the random-byte list. When `rounds < size`, the first `headRounds` bytes are processed, then the remaining positions use `offset = int((size - headRounds) / (rounds - headRounds))`. Each selected byte becomes `byte XOR randoms[index mod rounds]`. When `rounds >= size`, the first `size` bytes are all XORed.\n\n" +
      "The tail stores `AES-256-ECB(PKCS#7, JSON)`. Its key is the 32-character ASCII hex string of `MD5(UTF-8(password))`. JSON records the original file name, size, random list, encrypted-byte count and header-byte count. A 16-byte AES-encrypted length field and the masked signature `@sssEFs@` follow.\n\n" +
      "**Security boundary:** this is a lightweight anti-cloud-scanning format, not modern authenticated encryption. Most body bytes stay visible and AES-ECB metadata has no MAC; do not treat it as strong confidentiality or integrity protection.",
    usage:
      "Encrypt: choose Encrypt, drop any file, and enter a password. Keep the default signature `sssEFs` and `rounds=4096` for original-tool interoperability. The result is `<original-name>.sssEFs`; the source file is not modified.\n" +
      "Decrypt: choose Decrypt, drop a `.sssEFs` file, and provide the same password and signature. The tool validates the tail signature, decrypts metadata, and restores the original bytes. Wrong passwords, signature mismatches, truncation, or damaged metadata fail explicitly.",
    examples: [
      {
        in: "Any binary file, including NUL and non-UTF-8 bytes",
        param: "mode=encrypt, pwd=test-password, signature=sssEFs, rounds=4096",
        out: "Creates <original-name>.sssEFs, decryptable by this tool or original sssEFs",
      },
      {
        in: "sample.bin.sssEFs",
        param: "mode=decrypt, pwd=test-password, signature=sssEFs",
        out: "Restores sample.bin byte-for-byte",
      },
    ],
    tips: [
      "The default `rounds=4096` matches the original tool; larger values modify more bytes and enlarge the random list.",
      "A custom `signature` changes the tail marker; decryption requires the same value.",
      "When left empty, the header count is chosen from the original `rounds/32` to `rounds/8` range.",
      "Unselected body bytes remain visible; do not use this format where tamper evidence is required.",
      "Passwords are used only for the current operation; never put real passwords in public fixtures or shared recipes.",
    ],
    aka: [
      "sssEFs encrypt", "sssEFs decrypt", "sssEFs file encryption", "sssEFs file decryption", "cloud scan obfuscation",
      "sssEFs compatible", "sssEFs v1.2", "sssEFs container", "sssEFs password", "sssEFs format",
      "header XOR file", "spaced byte XOR", "sssEFs Windows", "sssEFs interop", "sssEFs legacy encryption",
    ],
  },
};
