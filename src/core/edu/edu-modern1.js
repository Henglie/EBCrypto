// 科普内容分片：modern 段前 8（fernet/tea/xtea/xxtea/sm4/salsa20/chacha20/rc5）。纯数据，无 import 无副作用。
export default {
  fernet: {
    what: "一种「开箱即用」的对称加密令牌格式，Python cryptography 库带的那套。它把加密和防篡改打包好，你只管给 key 和数据。",
    principle:
      "内部是 AES-128-CBC 负责加密 + HMAC-SHA256 负责防篡改。令牌结构固定：\n\n" +
      "`版本(0x80) ‖ 时间戳(8字节) ‖ IV(16字节) ‖ 密文 ‖ HMAC(32字节)`，整体做一次 base64url。\n\n" +
      "key 是 32 字节的 base64url 串：前 16 字节当签名密钥（HMAC 用），后 16 字节当加密密钥（AES 用）。解密时先验 HMAC，过了才解 AES。",
    usage: "填 base64url 的 32 字节 key，输入令牌解密得明文；编码方向把明文封成令牌。",
    examples: [
      { in: "gAAAAABh…（base64url 令牌）", param: "key = base64url 32 字节", out: "明文", desc: "验签通过才解密" },
    ],
    tips: [
      "令牌几乎总以 `gAAAAA` 开头 —— 那是版本字节 0x80 经 base64url 的长相，一眼认出 Fernet。",
      "key 不对或数据被改，HMAC 校验先失败，根本走不到解密。",
    ],
    aka: ["fernet token", "对称令牌", "python fernet", "fernet", "fernet加密", "对称加密令牌", "cryptography fernet", "aes-cbc hmac令牌", "gaaaaa令牌", "fernet token格式", "认证加密令牌"],
  },

  tea: {
    what: "Tiny Encryption Algorithm —— 出了名的「代码短到能背下来」的分组密码，逆向题里露脸率极高。",
    principle:
      "块长 64 位（两个 32 位字），密钥 128 位（四个 32 位字），32 轮 Feistel。每轮把两个半块互相搅拌，累加一个魔数常量 delta = `0x9E3779B9`（黄金比例 $2^{32}/\\phi$）。\n\n" +
      "结构简单也带来弱点：存在等价密钥、相关密钥问题，别用在真实安全场景。",
    usage: "填 128 位密钥（16 字节），输入密文解密；编码方向加密。\n\n加密输入可用文本或显式字节视图；`outEnc` 统一控制加密输出及解密密文输入，完整保留 UTF-8、Hex、Base64、Latin1，由算法解释一次。密钥与 IV 的编码各自保留。解密返回无损文本及完整字节，文件输入不因长得像 Hex 字符串而被再次解码。Latin1 首尾空白保留；任意二进制密文应使用 Hex/Base64 或原文件，UTF-8 文字显示不能保证表示所有字节。",
    formulas: [
      { tex: "\\text{sum} \\mathrel{+}= \\delta,\\quad \\delta = \\mathtt{0x9E3779B9}", caption: "每轮累加的黄金比例常数" },
    ],
    tips: [
      "看到源码里出现 `0x9E3779B9` 这个魔数，八成就是 TEA / XTEA / XXTEA 家族。",
      "块 64 位 → 密文长度是 8 字节的倍数。",
    ],
    aka: ["tiny encryption algorithm", "tea密码", "wheeler needham", "tea", "微型加密算法", "tea算法", "tea cipher", "feistel分组密码", "0x9e3779b9", "tea block cipher", "小型加密算法"],
  },

  xtea: {
    what: "TEA 的补丁版（eXtended TEA），修掉了 TEA 的相关密钥缺陷，密钥调度更讲究。逆向题常和 TEA 一起考。",
    principle:
      "同样 64 位块、128 位密钥、32 轮，仍用 delta = `0x9E3779B9`。区别在每轮用 sum 的不同位去挑密钥字（`key[(sum>>11)&3]` 这类），而不是像 TEA 那样固定顺序，密钥混得更均匀。",
    usage: "填 16 字节密钥，输入密文解密；编码方向加密。\n\n加密输入可用文本或显式字节视图；`outEnc` 统一控制加密输出及解密密文输入，完整保留 UTF-8、Hex、Base64、Latin1，由算法解释一次。密钥与 IV 的编码各自保留。解密返回无损文本及完整字节，文件输入不因长得像 Hex 字符串而被再次解码。Latin1 首尾空白保留；任意二进制密文应使用 Hex/Base64 或原文件，UTF-8 文字显示不能保证表示所有字节。",
    tips: [
      "和 TEA 长得几乎一样，区分点在密钥索引：XTEA 用 `sum` 移位算下标，TEA 直接按 0/1 取。",
      "同样认 `0x9E3779B9`。",
    ],
    aka: ["extended tea", "xtea密码", "tean", "xtea", "扩展tea", "xtea算法", "xtea cipher", "extended tiny encryption algorithm", "tea补丁版", "0x9e3779b9", "xtea分组密码"],
  },

  xxtea: {
    what: "TEA 家族的「整块一起加密」版（Corrected Block TEA）。不是一块块处理，而是把整段数据当成一个大数组统一搅拌。",
    principle:
      "数据按 32 位字排成数组（至少 2 个字，即 ≥8 字节），128 位密钥。轮数随长度变：$6 + \\lfloor 52/n \\rfloor$ 轮（n 为字数）。核心是那个 MX 混合函数，同样带 delta = `0x9E3779B9`。因为全数组耦合，改一个字会扩散影响所有字。",
    usage: "填 16 字节密钥，输入密文（≥8 字节）解密；编码方向加密。\n\n加密输入可用文本或显式字节视图；`outEnc` 统一控制加密输出及解密密文输入，完整保留 UTF-8、Hex、Base64、Latin1，由算法解释一次。密钥与 IV 的编码各自保留。解密返回无损文本及完整字节，文件输入不因长得像 Hex 字符串而被再次解码。Latin1 首尾空白保留；任意二进制密文应使用 Hex/Base64 或原文件，UTF-8 文字显示不能保证表示所有字节。 公开入口为短数据和空输入自动作 PKCS#7 填充到8字节边界；底层无填充函数才要求至少8字节且4字节对齐。",
    formulas: [
      { tex: "\\text{rounds} = 6 + \\lfloor 52/n \\rfloor", caption: "轮数随数据字数 n 变化" },
    ],
    tips: [
      "公开加密入口先作 PKCS#7 填充，短文本和空输入都生成合法密文；无填充底层函数才拒绝不足8字节或未按4字节对齐的数据。",
      "同一密钥，整段密文一处出错会导致大面积解不出 —— 因为全数组耦合。",
    ],
    aka: ["corrected block tea", "xxtea密码", "block tea", "xxtea", "修正块tea", "xxtea算法", "xxtea cipher", "整块tea", "0x9e3779b9", "corrected block tiny encryption algorithm", "块tea加密"],
  },

  sm4: {
    what: "国密分组密码（GB/T 32907-2016，前身 GM/T 0002-2012），中国自研的对称加密标准。国内 CTF 和合规系统里常出现，是 AES 的国产对位物。",
    principle:
      "块长 128 位、密钥 128 位、32 轮非线性迭代。每轮做一次「S 盒非线性替换 + 线性扩散」的合成变换 T，密钥扩展也用类似结构生成 32 个轮密钥。解密复用加密流程，只是轮密钥逆序。\n\n" +
      "GCM 与 CCM 都是认证加密：除密文外还输出 `tag`，解密时认证不通过就拒绝，不返回明文。CCM 用 CBC-MAC 认证明文与 AAD，再用 CTR 加密；nonce 长度 7..13 字节，tag 可选 32/48/64/80/96/112/128 位。依据 GB/T 36624-2018、NIST SP 800-38C（2004，含 2007 勘误），互通示例见 RFC 8998 附录 A.2。\n\n" +
      "令 nonce 长度为 $n$ 字节、$q=15-n$，则明文长度须满足 $0\\leq |M|<2^{8q}$ 字节。AAD 长度须小于 $2^{64}$ 字节；长度与 tag 都参与认证。",
    usage: "填 16 字节密钥，选择模式；默认 `ECB`、`pkcs7` 填充和 `base64` 密文。编码加密，解码解密。CBC/CFB/OFB/CTR 需 16 字节 IV；GCM/CCM 需显式 nonce，AAD 可空且由 `aadEnc` 决定编码。界面 `tagLen` 单位为位，默认 `128`；纯核 API 单位为字节。CCM 默认输出 `ct‖tag`；`includeIv=prepend` 为 `iv‖ct‖tag`，`append` 为 `ct‖tag‖iv`。解密省略显式 nonce 时，`ivLen` 默认 `12` 字节，必须与容器一致且为 7..13 的整数；不猜长度。独立 `tag` 由 `tagEnc` 解码，默认 hex，输入只放密文及可选携带 nonce。",
    tips: [
      "SM4 块长为 16 字节；只有 ECB/CBC 的块密文要求对齐。CFB/OFB/CTR 密文与明文等长；GCM/CCM 还附加 tag 与可选 nonce，不能按块对齐要求处理。",
      "题面出现「国密 / 商密 / GM/T」多半就是 SM4（加密）或 SM3（哈希）。",
      "CCM 的 nonce 在同一 key 下不能重复；tag 校验失败时不会输出明文。",
    ],
    aka: ["sm4", "国密sm4", "商用密码", "gm/t 0002", "sm4分组密码", "sm4算法", "sm4 cipher", "国密算法", "商密sm4", "国产分组密码", "sms4", "gb/t 32907", "sm4 ccm", "sm4-ccm", "rfc8998", "sm4 认证加密", "sm4 gcm", "sm4 tag"],
  },

  salsa20: {
    "what": "Daniel J. Bernstein 设计的 Salsa20 流密码。本入口支持 16/32 字节密钥、8 字节 nonce，以及 20/12/8 轮；默认完整 Salsa20/20。它生成密钥流，不提供认证标签。",
    "principle": "状态由 16 个 32 位字组成：常量、密钥、nonce 和块计数器按小端装入。加法、异或与循环左移组成 quarter-round，列轮与行轮交替；20 轮相当于 10 个 double-round，并与初始状态逐字相加，产生 64 字节密钥流。加法取模 $2^{32}$。\n\n加解密都计算 $C_i=P_i\\oplus S_i$，故 $P_i=C_i\\oplus S_i$；这是密钥流异或自反，不是“无密钥编码”。来源：[作者规范](https://cr.yp.to/snuffle/spec.pdf)，§§3–10。",
    "usage": "`keyEnc=hex`、`nonceEnc=hex` 为默认；`nonceType=encoded` 按编码解析 nonce，`integer` 把整数转成 8 字节小端。密钥与 nonce 默认空，必须填有效长度。`counter=0` 是起始的 **64 字节块号**，不是字节偏移；JavaScript 数字不能精确表示全部 64 位整数，完整 nonce 值优先用 hex。\n\n加密入口 `encode`：`inEnc` 留空时输入 UTF-8；解密入口 `decode`：`inEnc` 留空时按 `outEnc` 读取密文。`outEnc` 默认 `base64`。这些文本表示参数与 `keyEnc`/`nonceEnc` 独立；导入文件走原字节通道。\n\n```text\nrounds=20\ncounter=0\ninEnc=utf8\noutEnc=hex\n```",
    "examples": [
      {
        "in": "hello",
        "param": "32-byte zero key; 8-byte zero nonce; rounds=20; counter=0; outEnc=hex",
        "out": "f2f29a37f4",
        "desc": "固定零密钥例仅用于复现；Python PyCryptodome Salsa20 独立计算。",
        "run": {
          "dir": "encode",
          "params": {
            "key": "0000000000000000000000000000000000000000000000000000000000000000",
            "keyEnc": "hex",
            "nonce": "0000000000000000",
            "nonceType": "encoded",
            "nonceEnc": "hex",
            "counter": 0,
            "rounds": "20",
            "inEnc": "utf8",
            "outEnc": "hex"
          }
        }
      }
    ],
    "tips": [
      "同一密钥下不得复用相同 nonce 与重叠计数器范围；两段密文异或会消去同一密钥流。",
      "明密文按字节等长且无填充；该性质不代表防篡改。需要认证时应使用完整协议。",
      "8/12 轮是明确的减轮变体，不能把它们声称为默认 20 轮。",
      "Salsa20 的 nonce 长度本身不足以唯一识别算法；ChaCha 也存在使用 8 字节 nonce 的历史变体。"
    ],
    "aka": [
      "salsa20",
      "salsa",
      "bernstein流密码",
      "salsa20流密码",
      "salsa cipher",
      "djb salsa",
      "salsa20算法",
      "daniel bernstein",
      "quarter round流密码",
      "salsa流密码",
      "estream salsa"
    ]
  },
  chacha20: {
    what: "Salsa20 的升级版流密码，扩散更好、软件实现更快，TLS、WireGuard、现代协议的常客（RFC 8439）。",
    principle:
      "state 是 4×4 的 32 位字矩阵：常量 `expand 32-byte k` + key(32 字节) + 计数器 + nonce(12 字节)。跑 20 轮 quarter-round 打乱后与初始态相加，输出 64 字节密钥流块，和明文异或。同样自反。",
    usage: "填 32 字节 key 与 12 字节 nonce，输入密文异或还原明文。\n\n`inEnc` 留空时，加密输入为 UTF-8，解密输入跟随 `outEnc`；显式选择 UTF-8、Hex、Base64 或 Latin1 时，由算法直接解释一次。`outEnc` 控制加密文本表示，解密输出保留完整字节并默认显示无损文本。密钥、nonce、计数器和轮数均独立，不能随消息编码隐式更改。文件绕过文本解析，Latin1 的首尾空白不裁剪。\n\n`inEnc` 留空时，加密输入为 UTF-8，解密输入跟随 `outEnc`；显式选择 UTF-8、Hex、Base64 或 Latin1 时，由算法直接解释一次。`outEnc` 控制加密文本表示，解密输出保留完整字节并默认显示无损文本。密钥、nonce、计数器和轮数均独立，不能随消息编码隐式更改。文件绕过文本解析，Latin1 的首尾空白不裁剪。",
    tips: [
      "认特征：32 字节 key + 12 字节 nonce + 常量串 `expand 32-byte k`。",
      "常和 Poly1305 组成 AEAD（ChaCha20-Poly1305），那种带 16 字节认证标签。",
    ],
    aka: ["chacha20", "chacha", "rfc8439", "chacha20-poly1305", "查查20", "chacha流密码", "chacha cipher", "rfc 8439", "chacha20 poly1305", "aead流密码", "expand 32-byte k", "chacha20算法"],
  },

  rc5: {
    what: "Rivest 设计的参数化分组密码，最大看点是「数据依赖的循环移位」—— 移多少位取决于数据本身。",
    principle:
      "记法 RC5-w/r/b：字长 w、轮数 r、密钥字节 b。本工具用常见的 RC5-32/12/16（32 位字、12 轮、16 字节密钥、块 64 位）。每轮混合加法、异或和「转多少由另一半决定」的循环移位，密钥扩展同样用了黄金比例与 e 相关的两个魔数常量。",
    usage: "填密钥、选模式（CBC 要 IV），输入密文解密；编码方向加密。",
    tips: [
      "数据依赖旋转是 RC5/RC6 的招牌，逆向里看到 `ROL(a, b & 31)` 这种可疑。",
      "块 64 位 → 密文 8 字节倍数；它的继任者 RC6 块是 128 位。",
    ],
    aka: ["rc5", "rivest cipher 5", "rc5-32/12/16", "ron rivest rc5", "rc5算法", "rc5 cipher", "数据依赖旋转密码", "rc5分组密码", "rc5-w/r/b", "rivest密码5", "参数化分组密码"],
  },
};
