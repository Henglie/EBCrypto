// Educational content for SHA-3, SHAKE, cSHAKE and legacy Keccak.
export default {
  "cshake": {
    "what": "cSHAKE128/256 是 NIST SP 800-185（2016）定义的可定制可扩展输出函数，用函数名 N 与定制串 S 分隔不同用途；它是哈希，不是加密。",
    "principle": "N、S 同时为空时直接返回同强度的 SHAKE。否则，`encode_string` 为各字符串加上比特长度编码，`bytepad` 把二者的组合补到速率分组的整数倍，先吸收这个前缀再吸收消息。cSHAKE128 的速率为 168 字节、容量为 256 位；cSHAKE256 的速率为 136 字节、容量为 512 位。标准记号 $\\operatorname{KECCAK}[c]$ 的参数是容量位数，不能把字节速率填进去；定义末尾的 `00` 指两个零比特。对字节对齐输入，它对应带定界符后缀字节 `0x04`；SHAKE 则是 `0x1f`。\n\nKMAC 虽设置 N 为 `KMAC`，但还会编码并填充密钥，并追加编码后的输出长度；只改函数名并不等于计算了 KMAC。",
    "usage": "1. 主输入填写文本，或通过主输入字节视图/文件通道提供原始字节。`bits` 选 `128` 或 `256`，默认 `128`；`outLen` 是输出字节数，默认 `32`。请填非负整数，`0` 返回空结果。\n2. `funcName` 对应 N，通常留空；`customization` 对应 S，用于应用定制。`inputEnc` 只选择 N/S 的 UTF-8 文本或 hex 表示，不改变主输入的含义。\n3. 下面的两个字节示例来自 NIST cSHAKE Samples #1、#3。消息是 `00 01 02 03` 四个字节，不是这些十六进制字符组成的文本。",
    "examples": [
      {
        "in": "00010203",
        "param": "bits=128; outLen=32; funcName=; customization=Email Signature; inputEnc=text",
        "out": "c1c36925b6409a04f1b504fcbca9d82b4017277cb5ed2b2065fc1d3814d5aaf5",
        "desc": "NIST cSHAKE Sample #1：四字节消息、256 位输出。",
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
        "desc": "NIST cSHAKE Sample #3：四字节消息、512 位输出。",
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
        "desc": "N、S 均空：等于 SHAKE128 的空消息输出。",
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
        "caption": "速率 r 与容量 c 均以位计，对应字节速率 168、136。"
      },
      {
        "tex": "B=\\operatorname{bytepad}(\\operatorname{encode\\_string}(N)\\parallel\\operatorname{encode\\_string}(S),168)",
        "caption": "cSHAKE128 的非空定制分支先构造分组对齐前缀。"
      },
      {
        "tex": "\\operatorname{cSHAKE128}(X,L,N,S)=\\operatorname{KECCAK}[256](B\\parallel X\\parallel 00,L)",
        "caption": "SP 800-185 §3.3，仅用于 N 或 S 非空时。L 以位计，00 为两个比特；256 档改用容量 512 和 bytepad 宽度 136。"
      },
      {
        "tex": "\\operatorname{cSHAKE}_{s}(X,L,\\epsilon,\\epsilon)=\\operatorname{SHAKE}_{s}(X,L)",
        "caption": "N、S 同时为空时走独立 SHAKE 分支，不加定制前缀。"
      }
    ],
    "tips": [
      "NIST 提供 cSHAKE_samples.pdf，包含完整输出与中间状态。SP 800-185 §3.2 注4明确允许零长度输出，不存在原文所称的通用正数下限。",
      "除非实现 NIST 定义的上层函数，N 应留空（§3.4）；自行定义的应用标识放入 S。N/S 都不等于秘密密钥。",
      "同一消息和定制信息的短输出是长输出的前缀。短输出会限制安全强度，不能只看128/256档名判断碰撞强度。",
      "依据：NIST SP 800-185（2016）§2.3.1–§2.3.3、§3.2–§3.5；KMAC 见 §4.3。"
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
    "what": "SHAKE128 是 FIPS 202 的可扩展输出函数，容量 256 位、速率 168 字节；输出长度另行选择。",
    "principle": "海绵使用24轮 Keccak-f[1600]，吸收消息后挤出指定长度。域分离后缀为四个比特 `1111`，对字节对齐输入对应带定界符字节 `0x1f`。输出 $n$ 位时，通用碰撞强度至多为 $\\min(128,n/2)$ 位，原像强度至多为 $\\min(128,n)$ 位。同一消息的短输出是长输出的前缀。",
    "usage": "输入 UTF-8 文本，或使用输入字节视图/文件通道。`outLen` 是输出字节数，默认 `32`；请填非负整数，`0` 返回空输出。结果是十六进制，每字节对应两个字符。",
    "examples": [
      {
        "in": "abc",
        "param": "outLen=32",
        "out": "5881092dd818bf5cf8a3ddb793fbcba74097d5c526a6d35f97b83351940f2cc8",
        "desc": "32 字节输出；以 OpenSSL SHAKE 独立核对。",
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
      "改变输出长度不会切换安全强度档；SHAKE128 与 SHAKE256 是不同函数。",
      "SHAKE 不是带密钥加密、口令存储KDF或数字签名；用于具体协议时遵循该协议定义的构造。",
      "依据：FIPS 202（2015）§6.2 与表4。"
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
        "caption": "FIPS 202 §6.2，公式中 n 是位数，界面 outLen 则是字节数。"
      }
    ]
  },
  "shake256": {
    "what": "SHAKE256 是 FIPS 202 的可扩展输出函数，容量 512 位、速率 136 字节；输出长度另行选择。",
    "principle": "海绵使用24轮 Keccak-f[1600]，吸收消息后挤出指定长度。域分离后缀为四个比特 `1111`，对字节对齐输入对应带定界符字节 `0x1f`。输出 $n$ 位时，通用碰撞强度至多为 $\\min(256,n/2)$ 位，原像强度至多为 $\\min(256,n)$ 位。同一消息的短输出是长输出的前缀。",
    "usage": "输入 UTF-8 文本，或使用输入字节视图/文件通道。`outLen` 是输出字节数，默认 `32`；请填非负整数，`0` 返回空输出。结果是十六进制，每字节对应两个字符。",
    "examples": [
      {
        "in": "abc",
        "param": "outLen=32",
        "out": "483366601360a8771c6863080cc4114d8db44530f8f1e1ee4f94ea37e78b5739",
        "desc": "32 字节输出；以 OpenSSL SHAKE 独立核对。",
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
      "改变输出长度不会切换安全强度档；SHAKE128 与 SHAKE256 是不同函数。",
      "SHAKE 不是带密钥加密、口令存储KDF或数字签名；用于具体协议时遵循该协议定义的构造。",
      "依据：FIPS 202（2015）§6.2 与表4。"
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
        "caption": "FIPS 202 §6.2，公式中 n 是位数，界面 outLen 则是字节数。"
      }
    ]
  },
  "sha3": {
    "what": "SHA-3 是 FIPS 202 定义的四个定长哈希：SHA3-224/256/384/512；默认使用 SHA3-256。",
    "principle": "四个函数均使用24轮 Keccak-f[1600]。摘要长度为 $d$ 时，容量 $c=2d$ 位，速率 $r=1600-c$ 位。消息在海绵填充前追加两个比特的域分离后缀 `01`；对字节对齐消息，带定界符的后缀字节为 `0x06`。原始 Keccak 使用不同后缀，摘要不同；切换位宽是选择另一哈希函数，不是截取 SHA3-512。",
    "usage": "输入文本或经字节视图/文件通道提供原始数据。`bits` 可选 `224`、`256`、`384`、`512`，默认 `256`。输出十六进制，默认档为64个字符。",
    "examples": [
      {
        "in": "abc",
        "param": "bits=256",
        "out": "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532",
        "desc": "SHA3-256，与 OpenSSL 独立实现核对。",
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
      "SHA-3 与 SHA-2 设计不同；SHA3-256 也不等于以太坊使用的 Keccak-256。",
      "哈希是单向运算；单独一个摘要不提供身份认证。依据：FIPS 202（2015）§5–§6。"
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
        "caption": "FIPS 202 §6.1；d 为224、256、384或512，01为两个比特。"
      }
    ]
  },
  "keccak256": {
    "what": "原始 Keccak 哈希，支持224、256、384、512位输出；默认256位即 Keccak-256，操作ID沿用 keccak256。",
    "principle": "海绵使用24轮 Keccak-f[1600]。输出位宽 $d$ 对应 $r+c=1600$、$c=2d$。原始 Keccak 不追加 SHA-3 的域分离后缀，对字节对齐输入的带定界符后缀为 `0x01`，而 SHA-3 为 `0x06`。这是填充起始处的后缀字节，不是整段填充的最后一个字节；多速率填充还有结尾比特。",
    "usage": "输入文本或通过字节视图/文件通道输入字节；`bits` 可选 `224`、`256`、`384`、`512`，默认 `256`。输出为十六进制；下面空消息示例需要真正留空，不要输入“空字符串”这几个字。",
    "examples": [
      {
        "in": "",
        "param": "bits=256",
        "out": "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470",
        "desc": "空消息的 Keccak-256，用 PyCryptodome 独立核对。",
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
      "按协议选择准确的哈希函数；输出长度相同不代表 SHA3-256 与 Keccak-256 可互换。",
      "依据：Keccak 原作者参考规范与海绵说明；FIPS 202 另定义 SHA-3 的域分离后缀。"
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
        "caption": "输出位宽、容量、速率均以位计。"
      }
    ]
  }
};
