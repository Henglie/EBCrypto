// Educational content for SHA-3, SHAKE, cSHAKE and legacy Keccak.
export default {
  "cshake": {
    "what": "cSHAKE128 and cSHAKE256 are the customizable extendable-output functions defined by NIST SP 800-185 (2016). A function-name string N and customization string S separate uses of the same message. This is hashing, not encryption.",
    "principle": "When N and S are both empty, cSHAKE returns SHAKE of the same strength. Otherwise `encode_string` prefixes each string with its bit length; `bytepad` pads their combined encoding to an integral number of rate blocks before the message is absorbed. cSHAKE128 has rate 168 bytes and capacity 256 bits; cSHAKE256 has rate 136 bytes and capacity 512 bits. In the standard, the argument of $\\operatorname{KECCAK}[c]$ is capacity in bits, not rate in bytes. The suffix `00` in its cSHAKE definition means two zero bits. For byte-aligned input this corresponds to the delimited suffix byte `0x04`; SHAKE uses `0x1f`.\n\nKMAC uses cSHAKE with N set to `KMAC`, but also encodes and pads the key and appends an encoded output length. Merely setting N does not turn a cSHAKE message into KMAC.",
    "usage": "1. Supply text in the main input or use its byte view/file channel. `bits` selects 128 or 256 (default `128`); `outLen` is output bytes (default `32`). Use a nonnegative integer; `0` returns an empty result.\n2. `funcName` is N and normally stays empty. `customization` is S, intended for an application label. `inputEnc` selects UTF-8 text or hex for N and S only; it does not reinterpret the main input.\n3. The two byte-input examples reproduce NIST cSHAKE Samples #1 and #3. Their message is four bytes `00 01 02 03`, not the textual hex digits.",
    "examples": [
      {
        "in": "00010203",
        "param": "bits=128; outLen=32; funcName=; customization=Email Signature; inputEnc=text",
        "out": "c1c36925b6409a04f1b504fcbca9d82b4017277cb5ed2b2065fc1d3814d5aaf5",
        "desc": "NIST cSHAKE Sample #1: four message bytes, 256 output bits.",
        "run": {
          "dir": "run",
          "params": {
            "bits": 128,
            "outLen": 32,
            "funcName": "",
            "customization": "Email Signature",
            "inputEnc": "text"
          },
          "inputHex": "00010203",
          "match": "exact"
        }
      },
      {
        "in": "00010203",
        "param": "bits=256; outLen=64; funcName=; customization=Email Signature; inputEnc=text",
        "out": "d008828e2b80ac9d2218ffee1d070c48b8e4c87bff32c9699d5b6896eee0edd164020e2be0560858d9c00c037e34a96937c561a74c412bb4c746469527281c8c",
        "desc": "NIST cSHAKE Sample #3: four message bytes, 512 output bits.",
        "run": {
          "dir": "run",
          "params": {
            "bits": 256,
            "outLen": 64,
            "funcName": "",
            "customization": "Email Signature",
            "inputEnc": "text"
          },
          "inputHex": "00010203",
          "match": "exact"
        }
      },
      {
        "in": "",
        "param": "bits=128; outLen=32; funcName=; customization=; inputEnc=text",
        "out": "7f9c2ba4e88f827d616045507605853ed73b8093f6efbc88eb1a6eacfa66ef26",
        "desc": "Empty N and S: exactly SHAKE128 of the empty message.",
        "run": {
          "dir": "run",
          "params": {
            "bits": 128,
            "outLen": 32,
            "funcName": "",
            "customization": "",
            "inputEnc": "text"
          },
          "match": "exact"
        }
      }
    ],
    "formulas": [
      {
        "tex": "r+c=1600,\\quad (r,c)\\in\\{(1344,256),(1088,512)\\}",
        "caption": "Rate r and capacity c are bits; byte rates are 168 and 136."
      },
      {
        "tex": "B=\\operatorname{bytepad}(\\operatorname{encode\\_string}(N)\\parallel\\operatorname{encode\\_string}(S),168)",
        "caption": "For cSHAKE128 with nonempty customization, form the block-aligned prefix."
      },
      {
        "tex": "\\operatorname{cSHAKE128}(X,L,N,S)=\\operatorname{KECCAK}[256](B\\parallel X\\parallel 00,L)",
        "caption": "SP 800-185 §3.3, only when N or S is nonempty. L is bits; 00 is two bits. cSHAKE256 uses capacity 512 and bytepad width 136."
      },
      {
        "tex": "\\operatorname{cSHAKE}_{s}(X,L,\\epsilon,\\epsilon)=\\operatorname{SHAKE}_{s}(X,L)",
        "caption": "Empty N and S use the separate SHAKE branch without the customization prefix."
      }
    ],
    "tips": [
      "NIST publishes cSHAKE_samples.pdf with complete expected outputs and intermediate states; SP 800-185 §3.2 footnote 4 explicitly permits zero output length.",
      "Keep N empty unless a NIST-defined function specifies it (§3.4); custom application labels belong in S. Neither N nor S is a secret key.",
      "The same message and customization yield prefix-consistent XOF outputs. Short output limits security: the strength label alone does not guarantee a desired collision strength.",
      "Source: NIST SP 800-185 (2016), §§2.3.1–2.3.3 and 3.2–3.5; KMAC construction in §4.3."
    ],
    "aka": [
      "cSHAKE",
      "cSHAKE128",
      "cSHAKE256",
      "cSHAKE 可定制",
      "customizable SHAKE",
      "cshake hash",
      "cSHAKE 摘要",
      "SP 800-185",
      "SP800-185",
      "KMAC 底座",
      "cSHAKE XOF",
      "域分隔 SHAKE",
      "cSHAKE128 hash",
      "TupleHash 底层"
    ]
  },
  "shake128": {
    "what": "SHAKE128 is the FIPS 202 extendable-output function with capacity 256 bits and rate 168 bytes. Output length is selected independently.",
    "principle": "The sponge uses Keccak-f[1600] with 24 rounds, absorbs the message, and squeezes the requested number of output bits. Its domain suffix is the four bits `1111` (delimited byte `0x1f` for byte-aligned input). For $n$ output bits, generic collision strength is at most $\\min(128,n/2)$ bits and preimage strength at most $\\min(128,n)$ bits. Short outputs are prefixes of longer outputs of the same message.",
    "usage": "Enter UTF-8 text or provide bytes through the input view/file channel. `outLen` is the output length in bytes, default `32`; use a nonnegative integer. `0` produces an empty output. The result is hexadecimal, with two characters per output byte.",
    "examples": [
      {
        "in": "abc",
        "param": "outLen=32",
        "out": "5881092dd818bf5cf8a3ddb793fbcba74097d5c526a6d35f97b83351940f2cc8",
        "desc": "32 output bytes; independently checked with OpenSSL SHAKE.",
        "run": {
          "dir": "run",
          "params": {
            "outLen": 32
          },
          "match": "exact"
        }
      }
    ],
    "tips": [
      "Changing output length does not select a different security-strength variant; SHAKE128 and SHAKE256 are distinct functions.",
      "SHAKE is not keyed encryption, a password-storage KDF, or a digital signature. Use a construction defined for the intended application.",
      "Source: FIPS 202 (2015), §6.2 and Table 4."
    ],
    "aka": [
      "shake-128",
      "xof",
      "可扩展输出函数",
      "SHAKE128",
      "SHAKE-128",
      "extendable output function",
      "可变长哈希",
      "shake128摘要",
      "变长输出哈希",
      "FIPS 202 XOF",
      "sha3 xof"
    ],
    "formulas": [
      {
        "tex": "\\operatorname{SHAKE128}(M,n)=\\operatorname{KECCAK}[256](M\\parallel 1111,n)",
        "caption": "FIPS 202 §6.2. In this formula n is bits; the control outLen is bytes."
      }
    ]
  },
  "shake256": {
    "what": "SHAKE256 is the FIPS 202 extendable-output function with capacity 512 bits and rate 136 bytes. Output length is selected independently.",
    "principle": "The sponge uses Keccak-f[1600] with 24 rounds, absorbs the message, and squeezes the requested number of output bits. Its domain suffix is the four bits `1111` (delimited byte `0x1f` for byte-aligned input). For $n$ output bits, generic collision strength is at most $\\min(256,n/2)$ bits and preimage strength at most $\\min(256,n)$ bits. Short outputs are prefixes of longer outputs of the same message.",
    "usage": "Enter UTF-8 text or provide bytes through the input view/file channel. `outLen` is the output length in bytes, default `32`; use a nonnegative integer. `0` produces an empty output. The result is hexadecimal, with two characters per output byte.",
    "examples": [
      {
        "in": "abc",
        "param": "outLen=32",
        "out": "483366601360a8771c6863080cc4114d8db44530f8f1e1ee4f94ea37e78b5739",
        "desc": "32 output bytes; independently checked with OpenSSL SHAKE.",
        "run": {
          "dir": "run",
          "params": {
            "outLen": 32
          },
          "match": "exact"
        }
      }
    ],
    "tips": [
      "Changing output length does not select a different security-strength variant; SHAKE128 and SHAKE256 are distinct functions.",
      "SHAKE is not keyed encryption, a password-storage KDF, or a digital signature. Use a construction defined for the intended application.",
      "Source: FIPS 202 (2015), §6.2 and Table 4."
    ],
    "aka": [
      "shake-256",
      "xof256",
      "可扩展输出函数256",
      "SHAKE256",
      "SHAKE-256",
      "extendable output function 256",
      "可变长哈希256",
      "shake256摘要",
      "变长输出哈希256",
      "FIPS 202 XOF256",
      "高强度XOF"
    ],
    "formulas": [
      {
        "tex": "\\operatorname{SHAKE256}(M,n)=\\operatorname{KECCAK}[512](M\\parallel 1111,n)",
        "caption": "FIPS 202 §6.2. In this formula n is bits; the control outLen is bytes."
      }
    ]
  },
  "sha3": {
    "what": "SHA-3 is the FIPS 202 family of fixed-length hashes: SHA3-224, SHA3-256, SHA3-384 and SHA3-512. The default is SHA3-256.",
    "principle": "All four functions use the 24-round Keccak-f[1600] permutation. For digest length $d$, capacity is $c=2d$ bits and rate is $r=1600-c$ bits. Append the two-bit domain suffix `01` before sponge padding; for byte-aligned messages the delimited suffix byte is `0x06`. Legacy Keccak uses a different suffix and yields different digests; changing the width selects a distinct function, not truncation of SHA3-512.",
    "usage": "Enter text or raw bytes via the input view/file channel. Select `bits` as `224`, `256`, `384` or `512` (default `256`). Output is hexadecimal; the default has 64 hex characters.",
    "examples": [
      {
        "in": "abc",
        "param": "bits=256",
        "out": "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532",
        "desc": "SHA3-256, independently checked with OpenSSL.",
        "run": {
          "dir": "run",
          "params": {
            "bits": 256
          },
          "match": "exact"
        }
      }
    ],
    "tips": [
      "SHA-3 and SHA-2 are different designs. SHA3-256 is also different from Keccak-256 used by Ethereum.",
      "Hashing is one-way; a digest alone is not authentication. Source: FIPS 202 (2015), §§5–6."
    ],
    "aka": [
      "sha3",
      "sha3-224",
      "sha3-256",
      "sha3-384",
      "sha3-512",
      "SHA-3",
      "FIPS 202",
      "海绵结构哈希",
      "sponge hash",
      "安全散列算法3",
      "secure hash algorithm 3"
    ],
    "formulas": [
      {
        "tex": "\\operatorname{SHA3-}d(M)=\\operatorname{KECCAK}[2d](M\\parallel 01,d)",
        "caption": "FIPS 202 §6.1; d is 224, 256, 384 or 512. The suffix 01 is two bits."
      }
    ]
  },
  "keccak256": {
    "what": "Legacy Keccak hashing with 224, 256, 384 or 512 output bits. The default 256-bit variant is Keccak-256; this operation retains the historical ID keccak256.",
    "principle": "The sponge uses 24-round Keccak-f[1600]. For output width $d$, rate and capacity satisfy $r+c=1600$ and $c=2d$. Legacy Keccak adds no SHA-3 domain suffix; for byte-aligned input its delimited suffix is `0x01`, compared with SHA-3’s `0x06`. This is the suffix at the start of padding, not the final padding byte, which also includes the terminating bit.",
    "usage": "Input text or bytes through the input view/file channel, then choose `bits` (`224`, `256`, `384` or `512`; default `256`). Output is hexadecimal. Leave the input truly empty for the empty-message example below.",
    "examples": [
      {
        "in": "",
        "param": "bits=256",
        "out": "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470",
        "desc": "Keccak-256 of the empty message, independently checked with PyCryptodome.",
        "run": {
          "dir": "run",
          "params": {
            "bits": 256
          },
          "match": "exact"
        }
      }
    ],
    "tips": [
      "Choose the exact hash required by the protocol; equal output lengths do not make SHA3-256 and Keccak-256 interchangeable.",
      "Reference: the Keccak designers’ reference specifications and sponge description; FIPS 202 specifies the separate SHA-3 suffix."
    ],
    "aka": [
      "keccak-256",
      "keccak256",
      "以太坊哈希",
      "ethereum keccak",
      "Keccak-256",
      "Keccak",
      "以太坊keccak",
      "keccak原始版",
      "ethereum hash",
      "EVM哈希",
      "solidity keccak",
      "keccak256哈希"
    ],
    "formulas": [
      {
        "tex": "c=2d,\\quad r=1600-c,\\quad d\\in\\{224,256,384,512\\}",
        "caption": "Output width, capacity and rate are expressed in bits."
      }
    ]
  }
};
