// 科普内容分片：批新增 15 op（gifTiming/jpgSizeRecover/zipRepair/zipPseudoEncrypt/stringsExtract/jwtCrack/
// zstegScan/pdfObjects/ooxmlMeta/apkManifest/elfInfo/peInfo/lsbEmbed/zipCreate/deepsoundExtract）。纯数据，无 import 无副作用。
export default {
  gifTiming: {
    what: "GIF 每一帧显示多长时间，藏在图形控制扩展的 Delay Time（厘秒）里——flag 能编进这串数字。",
    principle:
      "GCE 块 = `21 F9 04` + packed(1) + delay(2 LE) + 透明索引(1) + `00`，delay 单位 1/100 秒。逐帧读出 delay 即得数字序列，可当 ASCII 码，也可按阈值二值化取 bit。\n\n" +
      "无 GCE 的帧按 0 计，纯文本扩展（如注释）消费 pending delay 但不计帧——与主流解码器的帧序列一致。",
    usage: "上传 GIF 或 APNG，选映射模式（字节/ASCII · 原始数字 · 二进制阈值），运行输出每帧时长与映射结果。阈值参数仅在 binary 模式生效。GIF 使用厘秒。APNG 按 fcTL 分数换算为毫秒，分母为 0 时按 100 处理。整数毫秒值在 0～255 内时可直接按 UTF-8 解读。",
    examples: [
      { in: "构造 delay=[72,105] 的 GIF", param: "mode=ascii", out: "帧时长(厘秒): 72 105 → 映射文本: Hi", desc: "72=H 105=i，标准 ASCII 映射" },
      { in: "构造 delay=[3,9,9,9,9] 的 GIF", param: "mode=binary, threshold=5", out: "01010101 → 'U'", desc: "阈值二值化取 bit" },
    ],
    tips: [
      "delay 值异常整齐（如全 72/105）或忽大忽小成两组即有料，先看原始数字模式找规律再选映射。",
      "与 gifFrames（拆帧）/ gifComment（注释）配合看——三种 GIF 隐写思路互相补位。",
      "binary 模式位串超长时报告截断展示，字节转换仍用全量位串。",
    ],
    aka: ["APNG 帧时序", "APNG 帧间隔", "gif 帧时序", "gif 帧延时", "gif 延迟隐写", "帧时序隐写", "gif timing", "gif delay stego", "帧延迟解码", "gif 帧时长", "gif 动画隐写", "帧间延时", "graphic control extension delay", "gif 帧间隔", "delay time 隐写", "gif 帧率隐写", "时间轴隐写"],
  },

  jpgSizeRecover: {
    what: "JPEG SOF 段声明的宽高被改小后查看器会裁掉下方藏的内容；基线图没 CRC 但 MCU 个数数得出来，能反推真实高度。",
    principle:
      "SOF0 段记录宽高与分量采样，熵编码扫描按 MCU 组织（8×hmax × 8×vmax 像素一块）。按 ITU-T T.81 Annex C 构建霍夫曼表（mincode/maxcode/valptr），对扫描数据做基线熵解码**只数 MCU 不重建像素**，真实高度 = ceil(MCU 总数 / 每行 MCU 数) × 8 × vmax。\n\n" +
      "熵段里 `FF00` 是去填充字节、`FFD0-FFD7` 是重启标记，解码时都要正确处理。",
    usage: "上传 JPEG，自动模式直接恢复高度；渐进式（SOF2）或多扫描图自动模式会提示转手动模式，手动可强制指定宽高（0=不改）。",
    examples: [
      { in: "8×32 图篡改高 32→8", out: "按扫描数据恢复：真实高度 32", desc: "篡改高度后文件体量不变，MCU 数反推原高" },
      { in: "手写宽 64 的 8×64 图", param: "mode=manual, width=64", out: "重解析得到 8×64", desc: "手动强制宽高路径" },
    ],
    tips: [
      "题目图「下半截消失 / 看着被压扁」先怀疑改高，丢这里自动恢复。",
      "修复后高度按 MCU 对齐向上取整，末尾几行纯色是正常现象。",
      "PNG 版看 pngSizeRecover（CRC 爆破），BMP 版看 bmpSizeRecover（数据量整除反推）。",
    ],
    aka: ["jpeg 宽高修复", "jpg 宽高修复", "jpeg 高度修复", "jpg 高度恢复", "sofhack", "jpeg sofc", "SOF 宽高爆破", "jpeg 改高", "jpg 隐藏高度", "jpeg mcu", "mcu 计数", "jpeg 熵解码", "baseline jpeg 修复", "jpg size recover", "jpeg height recover"],
  },

  zipRepair: {
    what: "ZIP 伪加密是把通用位标志 bit0 置 1 但数据其实没加密，解压器误报要密码——本工具把这些位清掉。",
    principle:
      "加密标志位存在两处：LFH+6 与 CDH+8。走 EOCD→中央目录→本地头的**精确路径**逐条清位，不扫描字节流（避免误伤压缩数据里碰巧出现的伪 PK 序列）。\n\n" +
      "拼接文件（图片+ZIP）场景下 EOCD 声明偏移是 ZIP 相对值，按「CD 紧贴 EOCD 前」的常见布局反推前缀修正后再定位。",
    usage: "上传 ZIP 点运行，报告列出每个条目的前后 flag 值，输出修复后 ZIP 的 base64 直接下载。勾选 clearStrong 可连带清除加密强度位 bit6。",
    examples: [
      { in: "flag.txt 伪加密 ZIP", out: "flag.txt CDH 0x0001→0x0000，LFH 0x0001→0x0000", desc: "通用位标志 bit0 被清除" },
      { in: "干净 ZIP", out: "未发现伪加密位，文件未改动", desc: "无伪加密时不输出产物" },
    ],
    tips: [
      "拼接文件自动做前缀修正，图片+ZIP 的题目直接丢进来。",
      "清位后仍要密码说明是真加密，转 ZIP 弱口令爆破（zipCrc32Brute / zipCrack）。",
      "与 zipPseudoEncrypt（置位）互为逆操作，闭环验证可逐字节还原。",
    ],
    aka: ["zip 伪加密", "zip 伪加密修复", "zip 加密位修复", "zip 伪加密解除", "伪加密", "假加密修复", "zip 密码去除", "zip flag bit", "general purpose bit", "加密标志位修复", "zip 解锁", "zip repair", "fake encryption", "zip bit0", "中央目录加密位"],
  },

  zipPseudoEncrypt: {
    what: "把 ZIP 的加密位 bit0 置 1 而不动数据，制造「有密码」假象——出伪加密题的收口手法。",
    principle:
      "LFH+6 与 CDH+8 同步置位通用位标志 bit0，解压器见到标志位即报加密。数据本身完全未加密，只是标志位被改写。",
    usage: "上传 ZIP 运行，得到置位后的 ZIP base64，可直接发给解题者。无参数。",
    examples: [
      { in: "flag.txt 普通 ZIP", out: "置位完成：1 个条目中置位 1（LFH 同步置 1 处）", desc: "置位后解压器报要密码" },
    ],
    tips: [
      "与「ZIP 伪加密修复」（zipRepair）互为逆操作，闭环验证可逐字节还原。",
      "出题用途：配合 zipCreate 打包数据 → 置位 → 发题。",
      "重复置位会报告未改动（已置位的条目不动）。",
    ],
    aka: ["zip 伪加密", "zip 加密位置位", "伪加密制造", "zip 出题", "加密位伪造", "zip fake encrypt", "伪加密置位", "zip 假加密", "zip 密码伪装", "general purpose flag set", "zip bit0 set", "出题工具", "zip 加密伪装", "伪加密生成", "zip pseudo encrypt"],
  },

  stringsExtract: {
    what: "从任意字节流里扫出连续可打印片段，逆向取证第一步。",
    principle:
      "ASCII 模式取 `0x20..0x7E` 的连续段，长度不足阈值丢弃；UTF-16LE 模式取「可打印字节 + 0x00」交替对（Windows 程序常见），命中步进 2、未命中步进 1，任意对齐可扫。both 模式双扫描合并后按偏移升序。",
    usage: "拖入文件（或粘 hex/base64），设最小长度（默认 4），Windows 来源优先试 UTF-16LE，勾「显示偏移」方便回文件定位。",
    examples: [
      { in: "AB\\0hello\\0\\1world!", param: "minLen=4", out: "0x00000005 hello / 0x0000000d world!", desc: "短片段 AB 被过滤" },
      { in: "f\\0l\\0a\\0g\\0\\xff\\xff", param: "encoding=utf16le", out: "flag", desc: "UTF-16LE 模式命中" },
    ],
    tips: [
      "命中 0 条先降最小长度。",
      "与 extractHashes（专扫哈希串）/ flagExtract（专扫 flag 格式）互补，本 op 是通用版。",
      "报告列出全部匹配的字符串。",
    ],
    aka: ["strings", "strings 提取", "字符串提取", "可打印字符串", "printable strings", "strings 命令", "提取字符串", "strings 工具", "二进制字符串提取", "字符串搜索", "binwalk strings", "逆向 strings", "utf16 strings", "字符串分析", "strings extract"],
  },

  jwtCrack: {
    what: "JWT 用 HS256/384/512 对称签名且密钥是弱口令时，可离线爆破出密钥。",
    principle:
      "签名 = `HMAC(alg, key, \"header.payload\")`，无盐无迭代。拆三段 → 算法识别（auto 读 header 的 alg，解析失败默认 HS256）→ 逐候选重算签名与签名段比对，用常量时间比较避免时序侧信道。\n\n" +
      "HMAC 走 WebCrypto 原语，非 HMAC（RS/ES/none）算法明确拒绝。",
    usage: "粘贴完整 JWT，算法默认自动读 header，选字典（内置弱密钥 / 自定义逐行 / 纯数字）运行。字典模式与尝试上限对齐本库其它爆破工具。",
    examples: [
      { in: "eyJhbGciOiJIUzI1NiJ9...（secret 在 4 词字典第 3 个）", out: "命中 ✓ 密钥 = \"secret\"（第 3 个候选）", desc: "字典命中并给出尝试次数" },
      { in: "correct-horse-battery-staple 签的 JWT", out: "未命中（尝试 4 个候选）", desc: "强密钥字典爆不了" },
    ],
    tips: [
      "RS/ES 是非对称签名爆不了；header 里 alg=none 的 JWT 直接拒绝。",
      "命中后可配合 JWT 工具（token.js 的 jwt）改 payload 重签。",
      "本工具只做弱密钥小字典演示，不做大规模爆破——高熵密钥请用 hashcat -m 16500（https://hashcat.net）或 John the Ripper 的 JWT 格式离线跑。",
    ],
    aka: ["jwt 爆破", "jwt 密钥爆破", "jwt 破解", "jwt secret 爆破", "jwt 弱密钥", "jwt crack", "jwt dictionary attack", "hs256 爆破", "hs256 crack", "hs384", "hs512", "hmac jwt 爆破", "jwt 字典攻击", "jwt 弱口令", "json web token 爆破"],
  },

  pdfObjects: {
    what: "PDF 是对象容器（Catalog/Pages/Page/流），flag 常藏在被 FlateDecode 压缩的内容流里——本工具把对象表和流内容直接挖出来。",
    principle:
      "`%PDF-` 头前 1024 字节扫描（容忍前置垃圾/拼接件）→ 对象头「数字 空白 数字 空白 obj」词法匹配 → 对象体到最近 endobj → 提取 /Type /Subtype /Filter → 定位 stream…endstream 段。\n\n" +
      "FlateDecode 流用内联 zlib 解压即见原文；xref 损坏也能解（不依赖交叉引用表）。",
    usage: "拖入 PDF 运行，对象行看结构（编号/偏移/Type/Filter/流长），流内容段直接读解压预览。decodeFlate 可关掉只看原始流。",
    examples: [
      { in: "最小 PDF（Catalog + FlateDecode 流）", out: "obj 2 0 @ 0x0000002d len 80 filter=FlateDecode stream=23 → 解压 12 字节 hello stream", desc: "对象表 + 解压预览" },
    ],
    tips: [
      "找 flag 先看解压后的流预览；对象数 0 且有 ObjStm 提示说明对象在压缩对象流里。",
      "图片拼接件（%PDF 不在开头）照样解。",
      "与 fileAnalysis（magic 识别）/ stringsExtract（字符串）配合。",
    ],
    aka: ["pdf 对象解析", "pdf 对象提取", "pdf objects", "pdf 流提取", "pdf stream", "pdf 结构分析", "pdf 对象表", "flatedecode 解压", "pdf 解压", "pdf 取证", "pdf 隐藏内容", "pdf 内容流", "pdftk qpdf", "pdf 对象偏移", "pdf 挖掘"],
  },

  ooxmlMeta: {
    what: "Word/Excel/PPT（.docx/.xlsx/.pptx）是 ZIP 容器，作者/公司/编辑时间藏在 docProps 的三个 XML 里。",
    principle:
      "ZIP 中央目录每条含文件名/方法/CRC/偏移，按 EOCD→CD→LFH 精确切压缩数据，deflate 流解压后读 XML，把 `docProps/{core,app,custom}.xml` 的键值对全挖出。\n\n" +
      "custom 走 `<property name>` 特殊结构 + 通用标签对双段提取，命名空间剥前缀，五实体反转义。",
    usage: "拖入文档运行，`core:title:`、`app:Company:`、`custom:xx:` 直接读，作者名/公司名常是取证线索。",
    examples: [
      { in: "docx（含 core/app 元数据）", out: "命中 2/3 个部件 · 3 条属性 / core:creator: Alice / app:Company: CTF Corp", desc: "三部件命中情况 + 逐条键值" },
      { in: "自定义属性文档", out: "custom:分类: 机密", desc: "custom.xml 特殊结构" },
    ],
    tips: [
      "旧版 .doc/.xls 是 OLE 复合文档不支持，仅提示。",
      "属性带命名空间自动剥前缀；自定义属性在 custom.xml 里特殊结构（name= 属性）。",
      "其余格式后缀（.docm/.xlsm/.pptm 等）都解。",
    ],
    aka: ["docx 元数据提取", "xlsx 元数据", "pptx 元数据", "ooxml 元数据", "office 文档元数据", "doc props", "ooxml 属性", "文档作者提取", "文档创建时间", "office 隐藏信息", "docx 隐写", "ooxml 结构分析", "mc 文档取证", "office 移除元数据", "zip 目录解析"],
  },

  apkManifest: {
    what: "APK 是 ZIP，AndroidManifest.xml 常是二进制 AXML；工具把包名/权限/四大组件全解出。",
    principle:
      "ZIP 找 AndroidManifest.xml → 前 16 字节含 '<' 走明文正则，否则 AXML 解析：字符串池（UTF-8/UTF-16 双格式）→ START_ELEMENT 解元素名+属性，typed 值按类型还原为字符串/整数/布尔/资源引用。",
    usage: "拖入 APK 运行，看 package/permissions/components。支持拼接件前缀修正与 deflate 条目。",
    examples: [
      { in: "APK", out: "package: com.example.app / permissions: android.permission.INTERNET / components: activity:com.ctf.demo.MainActivity", desc: "头部统计 + 包名 + 权限 + 组件" },
    ],
    tips: [
      "明文 manifest 的 xmlns 会被当属性名剥前缀（别名 android），是参考实现同款行为。",
      "只读类，不改包。",
      "与 apk 解包 / 逆向流程配合，先看权限猜功能。",
    ],
    aka: ["AndroidManifest.xml 解析", "apk 清单解析", "axml 解析", "android 二进制 xml", "apk 包名", "apk 权限提取", "apk 组件提取", "android manifest", "apk 元数据", "apk 入口 activity", "manifest 解析", "apk 逆向", "android 清单", "apk 权限列表", "二进制 XML 反序列化"],
  },

  elfInfo: {
    what: "ELF 是 Linux 可执行/共享库格式，先看架构/位数/入口判断用哪个引擎、是否 PIE。",
    principle:
      "魔数 `\\x7fELF` 判格式，EI_CLASS/EI_DATA 定位 32/64 位与端序，读 e_type/e_machine/e_entry/e_phoff。程序头表 PT_INTERP 给解释器、PT_DYNAMIC 的 DT_NEEDED 给依赖库。\n\n" +
      "入口按 vaddr→file 映射解析（32/64 位头偏移不同，按类分派）。",
    usage: "拖入 ELF 运行，一行看格式/架构/位数/端序/类型/入口 + 解释器/依赖库。",
    examples: [
      { in: "minimal_elf64", out: "格式：ELF / 架构：x86-64 / 位数：64 / 类型：可执行 / 入口：0x401000 / 依赖库：libc.so.6", desc: "头信息 + 动态链接" },
    ],
    tips: [
      "ET_DYN 既有 PIE 可执行也有 .so，看有无解释器区分。",
      "32 位 ELF 的头偏移与 64 位不同（本工具按类分派）。",
      "只读类，不改文件。",
    ],
    aka: ["elf", "elf 信息", "elf 头解析", "elf 可执行文件", "可执行文件信息", "elf 架构", "elf 位数", "elf 字节序", "elf 入口点", "动态链接信息", "dt_needed", "elf 依赖库", "pie 检测", "elf 类型", "readelf 平替"],
  },

  peInfo: {
    what: "PE 是 Windows 可执行/动态库格式；拖入 PE 一眼即知架构/位数、EXE 还是 DLL、GUI 还是控制台。",
    principle:
      "MZ 魔数 + e_lfanew(0x3c) 定位 `PE\\0\\0` 签名，COFF 头判架构与 DLL 位（IMAGE_FILE_DLL=0x2000），可选头 magic 判 PE32(0x10b)/PE32+(0x20b) 与镜像基址宽窄，AddressOfEntryPoint 给入口 RVA。\n\n" +
      "PE32+ 镜像基址按 u64 读、PE32 按 u32 读，按 magic 分派。",
    usage: "拖入 .exe/.dll 运行，一行看格式/架构/位数/类型 + 入口 RVA + 镜像基址。",
    examples: [
      { in: "make_minimal_pe", out: "格式：PE / 架构：x86 / 位数：32 / 类型：EXE / 子系统：Windows 控制台 / 入口(RVA)：0x2000", desc: "头信息概览" },
    ],
    tips: [
      "PE32+(0x20b) 与 PE32(0x10b) 镜像基址宽窄不同（本工具按 magic 分派）。",
      "IMAGE_FILE_DLL(0x2000) 位判 DLL。",
      "只读类，不改文件。",
    ],
    aka: ["pe", "pe 文件信息", "pe 头解析", "exe 信息", "dll 信息", "pe 架构", "pe 位数", "pe 入口点", "pe32 解析", "pe32+ 解析", "pe 子系统", "windows 可执行文件", "image base", "pe 镜像基址", "可执行文件头"],
  },

  lsbEmbed: {
    "what": "把 UTF-8 载荷文本逐位写入 PNG/BMP 解码像素，生成完整无损 PNG 文件。当前界面用主输入接封面，`payload` 参数接待隐藏文本；两份数据仍是不同对象，尚未改为两个同级数据框。",
    "principle": "按行主序遍历像素，再按 `channels` 指定次序访问 R/G/B/A。每个所选通道只改一个位平面，默认 `bit=0` 为最低位；`msbFirst=true` 表示每个载荷字节先写高位。嵌入规则为 $v^{\\prime}=(v\\mathbin{\\&}\\neg(1\\ll b))\\mathbin{|}(m\\ll b)$，其中 $m\\in\\{0,1\\}$。容量为 $B=WH|C|$ 位，允许的文本字节数至多 $\\lfloor B/8\\rfloor$。它不额外写入长度或终止符，也不加密。\n\n采用 PNG 的无损像素存储；[PNG 规范](https://www.w3.org/TR/png-3/)描述载体格式，[zsteg 原作者项目](https://github.com/zed-0xff/zsteg)说明对应位平面、通道顺序与位序的提取方法。",
    "usage": "主输入载入 PNG/BMP 文件，或按 `inputEnc=auto|hex|base64|utf8` 输入其字节表示（默认 `auto`）；文件导入直接保留字节，`inputEnc` 不作用于载荷。`payload` 默认空，按 UTF-8 编码；`channels=RGB`、`bit=0`、`msbFirst=true` 为默认。\n\n```text\npayload=hi\nchannels=RGB\nbit=0\nmsbFirst=true\n```\n\n4×4 RGB 封面可容纳 48 位；`hi` 占 16 位。运行后下载完整 `stego_lsb_4x4.png`；输出区 data URL 是最长边 256 像素的缩略预览，不能代替完整文件用于提取。",
    "examples": [
      {
        "in": "89504e470d0a1a0a0000000d4948445200000004000000040802000000269309290000001349444154789c634c494961800126380b2f07003b9c0134aa2c04820000000049454e44ae426082",
        "param": "inputEnc=hex, payload=hi, channels=RGB, bit=0, msbFirst=true",
        "out": "完整 4×4 PNG；按 bit0/RGB/MSB 读取，前 16 位为 6869（hi）。",
        "desc": "封面由独立 Pillow 生成；载荷与文件内容按实际像素提取验证。",
        "run": {
          "dir": "run",
          "inputHex": "89504e470d0a1a0a0000000d4948445200000004000000040802000000269309290000001349444154789c634c494961800126380b2f07003b9c0134aa2c04820000000049454e44ae426082",
          "params": {
            "inputEnc": "hex",
            "payload": "hi",
            "channels": "RGB",
            "bit": 0,
            "msbFirst": true
          }
        }
      }
    ],
    "tips": [
      "只支持当前解析器可处理的 PNG/BMP 子集；JPEG、缩放、调色或有损重编码会破坏载荷。",
      "高位平面和 Alpha 通道可能明显改变外观或透明度，不能笼统保证肉眼不可见。",
      "提取侧必须匹配通道顺序、位平面和位序，并知道载荷长度；剩余像素不是自动终止标记。",
      "输出是新文件，输入封面不会被写回。"
    ],
    "aka": [
      "LSB 嵌入",
      "LSB steganography",
      "least significant bit embedding",
      "最低有效位写入",
      "位平面嵌入",
      "PNG payload embedding",
      "像素隐写",
      "RGB bit-plane writer",
      "LSB stego image",
      "载荷文本嵌入",
      "无损图像隐写",
      "image steganography"
    ]
  },
  zipCreate: {
    what: "把一段数据打包成单文件 ZIP，指定内部文件名与压缩方式（Deflated/Stored）——出 misc 题的收口手法。",
    principle:
      "数据即 ZIP 的单个文件条目：写 LFH（本地面）+ CDH（中央目录）+ EOCD（尾目录），CRC32 按数据实算。Stored 直存，Deflated 用固定哈夫曼 raw deflate 压缩，任何解压器都能展回。\n\n" +
      "文件名缺省/空回退 `flag.txt`，非 ASCII 文件名自动置 UTF-8 标志位（0x0800）。",
    usage: "输入区贴要打包的内容（或拖文件），填内部文件名、选压缩方式，输出 ZIP base64 直接存 *.zip，或用 zipPseudoEncrypt 置伪加密。",
    examples: [
      { in: "flag{zip_it} + filename=secret.txt + Stored", out: "可解出原文的合法 ZIP", desc: "Stored 打包" },
      { in: "flag{deflate_zip} + Deflated", out: "method8 ZIP，独立 inflate 可解回", desc: "Deflated 打包" },
    ],
    tips: [
      "文件名非 ASCII 自动置 UTF-8 标志。",
      "Deflated 用固定哈夫曼字面量块（结构合法但几乎不压缩）。",
      "与 zipPseudoEncrypt（置位）/ zipRepair（修复）闭环。",
    ],
    aka: ["zip 创建", "zip 打包", "zip 压缩包生成", "出题打包", "打包成 zip", "zip 出题", "zip 文件生成", "制作 zip", "zip 压缩", "deflate 打包", "stored 打包", "压缩包创建", "zip 出题器", "flag 打包", "zip 生成器"],
  },

  deepsoundExtract: {
    "what": "从 WAV 载体提取 DeepSound 隐藏文件，识别 `DSCF` 与 `DSC2` 记录及可选 AES-256 加密。本入口只提取，不提供原工具的音频转换或完整嵌入界面。",
    "principle": "在 WAV `data` 区前 352800 个载体字节逐偏移找头；头总是按 mode 4 解码。明文头 6 个秘密字节占 24 个载体字节，加密头 26 个秘密字节占 104 个载体字节。质量模式 **2/4/8 是每个秘密字节占用的载体字节数**：mode 2 取每个 16 位样本的整个低字节，mode 4 拼两个样本各低 4 位，mode 8 拼四个样本各低 2 位；不是“1/2/4 位”。\n\n记录区包含 32 字节 `DSSF` 头、内容和填充/结束标记，声明文件长度为大端。加密记录使用 AES-256-ECB。`DSC2` 的密钥为 $K=\\operatorname{SHA256}(\\operatorname{UTF16LE}(password))$；旧 `DSCF` 用 ASCII 密码右补零至 32 字节。两个版本的口令派生不能混用。\n\n[原作者官方仓库](https://github.com/Jpinsoft/DeepSound/tree/4537e0c7d604da327d7a2f56063a615e28199991)说明版本与 Unicode 密码升级，其公开 Steganography 组件与 [Openwall 的提取脚本](https://github.com/openwall/john/blob/bleeding-jumbo/run/deepsound2john.py)分别核对头布局/密钥分支和质量模式；Openwall 脚本只提取口令校验值，不是完整文件解密器。",
    "usage": "主输入导入 WAV 原文件，或选择 `inputEnc=auto|hex|base64|utf8` 输入字节表示，默认 `auto`。`password` 默认空，加密记录需填写。文件名、完整字节与 MIME 作为各自下载产物保留；正文只提供有界文本预览，二进制不强行当文本。\n\n```text\nDSC2/DSCF header -> DSSF record header -> file bytes -> next record\nmode 2: 8 low bits per 16-bit sample\nmode 4: 4 low bits per 16-bit sample\nmode 8: 2 low bits per 16-bit sample\n```",
    "examples": [
      {
        "in": "UklGRgwBAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YegAAACEgISAhYCDgISAg4CDgIKAgICEgICAgICEgISAhYCDgIWAg4CEgIaAhoCBgIKAjoCHgISAh4CIgIeAhICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIKAgICAgICAgICAgICAgICAgIaAiICGgImAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgISAhICFgIOAhYCDgISAhoAAAAAAAAAAAAAAAAAAAAAA",
        "param": "inputEnc=base64, password=(empty)",
        "out": "DeepSound DSC2，mode 4，未加密；下载 a.txt，2 字节 6869（hi）。",
        "desc": "独立 Python 按公开布局构造的小型格式夹具，不冒称原版程序生成文件。",
        "run": {
          "dir": "run",
          "params": {
            "inputEnc": "base64",
            "password": ""
          }
        }
      }
    ],
    "tips": [
      "旧 DSCF 应使用不超过 32 字节的 ASCII 口令；本实现对超长截断、非 ASCII 替换，不等于 Unicode 密码支持。",
      "当前解析器不验证头内 20 字节口令校验区，也不提供认证标签；DSSF 命中不是完整性认证。",
      "未找到头、缺密码、解密后缺 DSSF 是不同失败。头有效但无完整记录可能只是截断；完整性不能仅凭输出文件数判断。",
      "当前直接输入为 WAV，不能把 MP3/FLAC/WMA 原文件当作已支持载体。样例只验证明确的格式路径，不代表所有原工具版本四路互通。"
    ],
    "aka": [
      "DeepSound",
      "DeepSound extract",
      "DeepSound 提取",
      "DeepSound 解密",
      "DSC2",
      "DSCF",
      "DSSF records",
      "WAV steganography",
      "PCM audio steganography",
      "音频隐写提取",
      "DeepSound AES-256",
      "DeepSound hidden files"
    ]
  },

  gifSizeRecover: {
    what: "GIF 的头字段没有校验和，改了宽高也看不出来——但 LZW 解出的像素总数骗不了人，它必须等于帧宽×帧高。",
    principle:
      "逻辑屏幕描述符与图像描述符都只有宽高字段，没有 CRC（不像 PNG 的 IHDR）。\n\n" +
      "判据来自像素流本身：LZW 解码出的像素总数 n 是物理约束，必须等于 `帧宽 × 帧高`。两者不等即声明尺寸不可信（出题人改了头字段，或往流里塞了额外像素）。\n\n" +
      "**为什么只检测不自动定解**：真实宽高不一定满足 `n % 宽 === 0`。实测 misc36，LZW 实解 243000 像素而真解是 940×250（235000），多出的是尾部填充；243000 的约数里 972×250 恰好整除，但渲染出来是扭曲的。所以自动模式只列候选并明确标注「不保证含真解」。\n\n" +
      "帧状态分五类统计：跳过（声明超上限）/ 解码失败 / 截断缺 EOD / 已验证一致 / 已验证不一致。解码失败不是「一致」——所有帧都未验证时输出「未验证」而非「通过」。",
    usage: "上传 GIF，自动模式校验像素数并列出整除候选；需要确定尺寸时切手动模式填宽高（0=不改），会同时写回逻辑屏幕描述符与首帧图像描述符。整除候选覆盖不到真解时，勾「批量导出」并填「范围爆破」区间直接穷举。",
    examples: [
      { in: "misc36.gif（声明 900×150）", out: "LZW 实解 243000 像素 ≠ 135000 → 报宽高已篡改，列出 77 个整除候选", desc: "真解 940×250 不在候选中，需用范围爆破或手动模式" },
      { in: "填 width=940, height=250", param: "mode=manual", out: "写出 940×250 的修复文件，flag 清晰可读", desc: "手动强制宽高路径，逻辑屏幕与帧描述符都要改" },
      { in: "LZW 用非法码的损坏 GIF", out: "报「LZW 像素数未知（未验证）」而非「未发现篡改」", desc: "解码失败不等于一致，未验证的帧不纳入结论" },
    ],
    tips: [
      "真解常不在整除候选里（尾部填充），此时填「范围爆破」的宽起/宽止/高起/高止直接穷举，区间留空则沿用声明值。",
      "只看字段无法判断 GIF 宽高是否被改（无校验和），必须解 LZW 数像素——这是本算子与 gifFrames/gifComment/gifTiming 的区别。",
      "修复时逻辑屏幕描述符和首帧图像描述符都要改，只改逻辑屏幕的话多数解码器仍按帧描述符裁剪。",
      "多帧 GIF 只校验各帧像素数，未处理帧间 disposal/transparent 合成语义。",
    ],
    aka: [
      "gif 宽高修复", "gif 宽高检测", "gif 尺寸恢复", "gif 改宽高", "gif 高度恢复", "gif 宽度恢复",
      "gif lzw 像素数", "lzw 像素数校验", "gif 尺寸篡改", "gif 头无校验和", "gif 隐藏内容",
      "gif size recover", "gif dimension check", "gif lzw pixel count", "gif height recover",
      "gif width recover", "gif stego size", "gif 宽高爆破", "gif 范围爆破",
    ],
  },
};
