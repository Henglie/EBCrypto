/*
 * edu-zh-md-latex-upgrade.js — 中文科普卡 Markdown 与 KaTeX 格式化升级补丁分片。
 *
 * 纯数据，无 import、无副作用。仅覆盖指定 opId 的 prose 字段（what/principle/usage/tips/formulas），
 * 与原分片的 examples 和 aka 合并保留，遵循 eduContent.js 契约。
 */

export default {
  oleExtract: {
    what: "OLE/CFB 容器静态提取：解析 OLE2（Compound File Binary）复合文档的目录树，列出全部 `storage`/`stream` 并把流内容提取为文件，给出大小与 `SHA-256`。适用 `.doc`/`.xls`/`.ppt`（Office 97-2003）、`.msi`、`vbaProject.bin` 等。",
    principle: "CFB 把文件切分为固定扇区（v3 为 `512 B`，v4 为 `4096 B`）：\n\n1. 头部 `512` 字节给出 `FAT`/`DIFAT` 位置、目录起始扇区与 `mini` 流阈值 `cutoff`（默认 `4096 B`）。\n2. `FAT` 是扇区链表，将各流的内容串联起来；小于 `cutoff` 的小流打包进 `Root Entry` 的连续空间（`mini` 流），按 `64` 字节小扇区切分并由 `MiniFAT` 链接。\n3. 目录由 `128` 字节定长项组成，含 `UTF-16LE` 名称、类型（`storage`/`stream`/`root`）、红黑树 `sibling`/`child` 指针、起始扇区与长度，遍历整棵目录树即可提取全部字节。",
    usage: "将 OLE 文件拖入输入框即可静态输出容器版本、`Root CLSID`、完整目录树与各流的字节大小及 `SHA-256`；受 `maxMB`（默认 `32`）上限保护。\n\n```text\n[512B Header] -> DIFAT/FAT -> Directory (128B entries)\n                 └─ size < 4096B -> MiniFAT (64B sectors)\n```\n\n若容器内含 VBA 宏工程（`VBA/dir`），会自动按工程代码页与 MS-OVBA 压缩规则导出宏源码文本，全程只读不执行。",
    tips: [
      "Office 2007+ 的 `.docx`/`.xlsx`/`.pptx` 本质是 ZIP 而不是 OLE，需用归档提取工具处理。",
      "`vbaProject.bin` 本身是 OLE 容器，本工具可直接识别其中的 VBA 宏工程并导出源码文本。",
      "安全边界：只做静态只读解析，绝不执行宏或文档内任何代码。",
      "流总大小超过 `maxMB` 产物上限时仅列出清单并标注，不附下载。",
    ],
  },

  pcapParse: {
    what: "`pcap`/`pcapng` 结构解析：逐层拆解抓包容器头与 Ethernet/IPv4/IPv6/TCP/UDP/ICMP/HTTP/DNS 协议帧，输出包摘要表、协议详情与载荷预览。",
    principle: "容器按魔数识别：`libpcap`（如 `0xa1b2c3d4`，决定头端序）或 `pcapng`（`SHB`/`IDB`/`EPB` 块结构）。网络协议头始终采用大端序，按标准分层剥离：\n\n```text\nContainer (pcap/pcapng) -> Link (Ethernet/SLL/Loopback)\n  -> IPv4 (RFC 791) / IPv6 (RFC 8200)\n  -> TCP (RFC 793) / UDP (RFC 768) / ICMP (RFC 792)\n  -> App (DNS port 53 / HTTP)\n```",
    usage: "传入抓包数据（`inputEnc` 可选 `hex`/`base64`/`auto` 或直接拖入文件），设置 `mode`（默认 `auto`）、`maxPackets`（默认 `50`）与 `detail`（`summary`/`full`），输出分层报告与 HTTP/DNS 汇总。",
    tips: [
      "流量题第一步可先用本工具查看全局协议分布与 HTTP/DNS 汇总。",
      "需要 TCP 流重组或文件导出请使用 `pcapTcpReassemble`、`pcapHttpExtract`；DNS 隧道分析使用 `pcapDnsTunnel`。",
    ],
  },

  pcapTcpReassemble: {
    what: "TCP 流重组：将 `pcap` 中分散的 TCP 分段按五元组聚合，依据序列号 `seq` 排序去重并还原各方向的完整字节流，是 HTTP 对象提取和拆包取证的基础。",
    principle: "按无向五元组标识会话并区分 `a->b` 与 `b->a` 两个方向，以 `SYN` 的 `seq + 1` 或首个到达分段为基准初始序列号 $\\mathrm{ISN}$，按 32 位模数回绕计算相对偏移 $\\Delta = (s - \\mathrm{ISN}) \\bmod 2^{32}$ 落位写入；重传分段采用首次写入优先策略去重（RFC 793）。",
    usage: "输入 `pcap`/`pcapng`（`inputEnc` 可选 `hex`/`base64`/`auto` 或拖文件），留空 `flowIndex` 查看全部流列表，填写流序号导出该流的完整双向重组字节流；`previewBytes`（默认 `512`）与 `maxFlows`（默认 `30`）控制输出预览上限。",
    tips: [
      "当 payload 被拆分到多个 TCP 段中时，重组可按 $\\mathrm{seq}$ 顺序完整拼回原字节流。",
      "重组后若发现为 HTTP 会话，可进一步使用 `pcapHttpExtract` 导出传输文件；乱序与重传均由序列号排序自动处理。",
    ],
  },

  pcapIcmpPayload: {
    what: "ICMP 载荷提取：抓取 ICMP Echo 报文的数据载荷并按 `(id, seq)` 排序拼接，用于还原 ping 隧道或 ICMP 隐写外泄的数据。",
    principle: "工具解析 ICMP 8 字节头部中的 `type`/`code`/`id`/`seq`（RFC 792），支持按 `type=8`（Echo Request）或 `type=0`（Echo Reply）过滤后提取后续载荷字节：\n\n```text\n[type(1B) | code(1B) | checksum(2B) | id(2B) | seq(2B)] + payload...\n```\n\n按 `(id, seq)` 升序拼接为连续字节流，输出文本与 `hex+ASCII` 视图。",
    usage: "输入 `pcap`/`pcapng`（`inputEnc` 支持 `hex`/`base64`/`auto`），设置 `filter`（`all`/`request`/`reply`）与 `previewBytes`（默认 `400`），查看逐包清单及拼接结果。",
    tips: [
      "ping 隧道常在 Echo Request 中逐字节或逐段携带载荷，同时包含 Request 与 Reply 时容易造成内容重复，建议切换 `filter` 只看单向。",
      "拼接出的载荷若呈 `hex` 或 `Base64` 形态，可继续接对应解码算子。",
    ],
  },

  pcapFieldExtract: {
    what: "`pcap` 字段提取/过滤：逐包抽取 `ip.id`、`ip.ttl`、`tcp.urgptr`、`dns.id`、`dns.qry.name` 等头部字段，支持协议与方向过滤，输出表格、`TSV` 或纯值列表。",
    principle: "逐包剥离 Ethernet/IP/TCP/UDP/ICMP/DNS 头部并提取指定隐蔽信道常见字段：\n\n```text\nip.id        : IPv4 第 5-6 字节 16 位标识符\nip.ttl       : IPv4 第 9 字节跳数限制（常见基准 64/128/255）\ntcp.urgptr   : TCP 第 19-20 字节紧急指针（RFC 9293 §3.1）\ndns.qry.name : DNS 查询子域名；dns.txt 按 RFC 1035 §3.3.14 拼接\n```\n\n`dirFilter` 支持 `src:`/`dst:`/`port=` 与裸 IP 的 `AND` 组合；`out=values` 逐行输出纯字段值，便于直接衔接下游位流解码。",
    usage: "拖入 `pcap`（或设置 `inputEnc` 为 `hex`/`base64`/`auto`），在 `fields` 中以逗号分隔填写字段名，选定 `proto`（`all`/`tcp`/`udp`/`icmp`/`dns`）、`dirFilter` 与 `out`（`table`/`tsv`/`values`）。",
    tips: [
      "`fields` 使用**逗号分隔**，常见可用字段包括 `ip.id`、`ip.ttl`、`tcp.urgptr`、`tcp.seq`、`dns.id`、`dns.qry.name`、`dns.txt`、`icmp.seq`、`icmp.id`，拼写错误会输出空列。",
      "`dirFilter` 多个条件之间为 `AND` 关系，例如同时给定 `src:10.0.0.1` 与 `dst:53` 表示仅匹配该方向流量。",
      "`out=values` 不含表头，每行一个值，可直接贴入 `ttlStego` 等隐写解码工具。",
      "字段表按逐包顺序提取，不受 TCP 乱序/重传影响；重组缺失字节以 `0x00` 占位并显式报告，不静默填充。",
    ],
  },

  ftpExtract: {
    what: "FTP 对象提取：从 `pcap` 识别 FTP 控制连接（默认端口 `21`）上的明文命令与应答，将 `PORT`/`PASV`/`EPSV` 配对出的数据连接文件原字节完整导出。",
    principle: "FTP 采用控制通道与数据通道分离架构：\n\n1. 控制连接传输 `USER`/`PASS`/`TYPE`/`RETR`/`STOR` 等明文命令。\n2. 数据连接通过主动模式 `PORT`（客户端告知端口，服务端由端口 `20` 回连）、被动模式 `227 PASV` 或扩展被动 `229 EPSV` 建立。\n3. 工具分别重组控制连接双向流，按出现顺序配对传输公告与命令并定位对应五元组数据流，导出载荷原字节与 `SHA-256`。",
    usage: "拖入 `pcap`（或设置 `inputEnc` 为 `hex`/`base64`/`auto`），设置 `ftpPort`（默认 `21`）；留空 `dumpIndex` 先预览所有传输列表，填写序号即可导出对应文件产物。",
    tips: [
      "FTP 为明文协议，抓包中会直接暴露 `USER`/`PASS` 凭据并列于报告中。",
      "FTPS（FTP over TLS）的控制流已加密，本工具会显式提示不支持。",
      "`TYPE A`（ASCII 模式）按抓包原始捕获字节输出并标注，不额外做换行改写。",
      "数据流若因丢包/截断存在缺段，缺失区间以 `0x00` 占位并在报告中标明，其 `SHA-256` 将与原始文件不同；端口复用的多会话各自独立配对。",
    ],
  },

  tlsDecrypt: {
    what: "TLS 1.2 已知密钥还原：配合 NSS keylog（`SSLKEYLOGFILE` 中的 `CLIENT_RANDOM` 记录），离线认证解密抓包中的 TLS 1.2 `AES-128-GCM` 流量并导出双向明文。",
    principle: "按已知密钥离线解密流程逐步推进：\n\n1. 从握手中提取 `Client Random` 并在 `keylog` 内匹配对应的 `CLIENT_RANDOM` 行获取 `master_secret`。\n2. 使用 `PRF-SHA256` 执行 `key expansion` 展开 `key_block`，切分客户端与服务端双向写密钥与固定 `salt`。\n3. 逐条记录执行 `AES-128-GCM` 认证解密（支持密码套件 `0xc02b`/`0xc02f`/`0x009c`），其中 `nonce = salt || explicit_nonce`，`AAD = seq || type || version || length`；注意 `ChangeCipherSpec` 后的加密 `Finished`（`type=22`）同样消耗记录序号。",
    usage: "拖入 `pcap`（`inputEnc` 支持 `hex`/`base64`/`auto`），在 `keylog` 粘贴 `CLIENT_RANDOM <64hex> <64hex>` 记录并设置 `previewBytes`（默认 `400`），即可查看双向明文及 `SHA-256`。",
    tips: [
      "浏览器本地抓包可通过设置环境变量 `SSLKEYLOGFILE` 获取 `keylog` 后直接贴入。",
      "缺少 `keylog` 时无法解密属于密码学边界，工具会显式报错；错误会话的 `CLIENT_RANDOM` 在握手匹配阶段即被拒绝。",
      "本档仅支持 TLS 1.2 与 `AES-128-GCM`，`CBC` 套件、`SHA-384 PRF` 与 `ChaCha20-Poly1305` 会被明确拒绝。",
    ],
  },

  wpaDecrypt: {
    what: "WPA2 握手校验/CCMP 解密：从 `radiotap`/802.11 抓包识别 EAPOL 四步握手，用 `ssid` 与 `passphrase` 派生 PTK 校验 MIC，口令正确后将 CCMP 数据帧认证解密并重建以太网 `pcap`。",
    principle: "遵循 IEEE 802.11i 密钥层次与 CCMP 认证解密流程：\n\n1. 主密钥派生：$\\mathrm{PMK} = \\operatorname{PBKDF2-HMAC-SHA1}(\\text{passphrase}, \\text{SSID}, 4096, 256)$。\n2. 临时密钥派生：$\\mathrm{PTK} = \\operatorname{PRF-SHA1}(\\mathrm{PMK}, \\min/\\max(\\mathrm{ANonce}, \\mathrm{SNonce}) \\parallel \\min/\\max(\\mathrm{MAC}_{\\mathrm{AP}}, \\mathrm{MAC}_{\\mathrm{STA}}))$（76 字节直连）。\n3. 握手 `M2`/`M4`（或 `M2`/`M3`）使用 `KCK` 计算 `HMAC-SHA1` 截断 16 字节校验 `MIC` 验证口令。\n4. 数据帧通过 `AES-CCM`（`M=8`/`L=2`）利用 `PN` 构造 `nonce`、`AAD` 覆盖帧头完成解密，并转换为 `linktype=1` 以太网帧重建 `pcap`。",
    usage: "拖入无线 `pcap`（或设置 `inputEnc` 为 `hex`/`base64`/`auto`），填写 `ssid` 与已知 `passphrase`，选择 `decrypt` 模式（`auto`/`on`/`off`）。口令不匹配时仅输出握手分析，不强行解密。",
    tips: [
      "抓包中若缺失完整的四步握手（无 `ANonce`/`SNonce`），仅能进行握手分析而无法校验 `PTK`。",
      "拒绝 WPA3/SAE 与 TKIP；其中 `MIC` 仅在明文清零位置计算，802.11 头部 `Key Information` 字段采用小端序，`LLC/SNAP` 头长 `9` 字节。",
      "工具仅对单一口令逐个验证，不做无界离线字典爆破；大字典请使用 `aircrack-ng`/`hashcat`。",
      "重建后的以太网 `pcap` 为标准 `linktype=1`，可直接交由 `pcapParse`、`pcapTcpReassemble` 等继续分析。",
    ],
    formulas: [
      { tex: "\\mathrm{PMK} = \\operatorname{PBKDF2\\text{-}HMAC\\text{-}SHA1}(\\mathrm{passphrase},\\, \\mathrm{SSID},\\, 4096,\\, 256)", caption: "WPA2-PSK 256 位主密钥派生" },
    ],
  },

  deflateRawCodec: {
    what: "Raw DEFLATE 解压/压缩：处理不含 `zlib` 或 `gzip` 封装头尾的裸 DEFLATE 压缩流，常用于 ZIP 条目内部数据或自定义二进制封装。",
    principle: "DEFLATE 算法由 LZ77 滑动窗口匹配与 Huffman 编码两级组成。与常见封装格式的区别在于封装头尾：\n\n```text\ngzip (RFC 1952) : [10B Header 1F 8B ...] + [Raw DEFLATE] + [8B CRC32+ISIZE]\nzlib (RFC 1950) : [2B Header 78 xx]      + [Raw DEFLATE] + [4B Adler32]\nraw deflate     :                          [Raw DEFLATE]\n```",
    usage: "选择输入编码 `inputEnc`（`auto`/`hex`/`base64`/`utf8`），decode 方向解压裸 DEFLATE 流，encode 方向按 `compressionType`（`Dynamic`/`Fixed`/`None`）压缩，勾选 `toFile` 可导出二进制文件。",
    tips: [
      "若字节流既没有 `1F 8B`（gzip）也没有 `78`（zlib）头却呈现高熵压缩特征，可优先尝试 Raw DEFLATE。",
      "ZIP 归档中压缩方法为 `8`（Deflated）的条目主体正是裸 DEFLATE 流。",
    ],
  },

  mcLevelDat: {
    what: "Minecraft `level.dat` 解析：解压 Minecraft Java 版存档的 `level.dat`（`gzip` 压缩的 NBT 树），输出世界名称、版本、种子、出生点与 `GameRules` 摘要并高亮异常字段。",
    principle: "`level.dat` 外层采用 `gzip`（魔数 `1F 8B`）封装大端序 NBT（Named Binary Tag）树结构：\n\n1. 先通过原生 `DecompressionStream` 解压，再用大端 NBT 解析器读取标签 `0`–`12`（`Long`/`LongArray` 使用 `BigInt`，字符串为 `UTF-8`）。\n2. 从根 `Compound` 的 `Data` 子树提取 `LevelName`、`Version`、`DataVersion`、`WorldGenSettings.seed` / `RandomSeed`、`SpawnX`/`SpawnY`/`SpawnZ` 及 `GameRules`。\n3. 自动标出落入可打印 ASCII 区间的异常坐标、非常规 `GameRule` 及非标准自定义字段。",
    usage: "输入 `level.dat`（`inputEnc` 可选 `auto`/`hex`/`base64` 或拖入文件），需要查看全部 NBT 节点时勾选 `dumpTree`（转储完整 NBT 树）。",
    tips: [
      "世界种子、出生点坐标及自定义 `GameRule` 是常见隐藏文本或 flag 的位置。",
      "若需查看任意通用 NBT 文件树可使用 `mcNbtView`，批量抽取存档内文本线索可使用 `mcTextExtract`。",
    ],
  },

  mcMapRender: {
    what: "Minecraft 地图渲染：将 Java 版地图物品 `map_#.dat`（`gzip` 压缩的 NBT，含 `data.colors`）按 128×128 调色板像素渲染为无损 PNG。",
    principle: "`map_#.dat` 解压后包含 `16384` 字节（$128 \\times 128$）的 `data.colors` 索引数组，每字节 `b` 同时编码基础色号与明暗档位：\n\n$$\\mathrm{baseColorId} = b \\gg 2 \\in [0, 61], \\qquad \\mathrm{shade} = b \\mathbin{\\&} 3 \\in \\{0,1,2,3\\}$$\n\n其中 `baseColorId = 0` 为透明，4 档明暗乘数依次为 `180/255`、`220/255`、`255/255`、`135/255`；越界索引渲染为洋红色以标识异常，最终由内置最小 PNG 编码器生成无损图像。",
    usage: "拖入 `map_#.dat`（`inputEnc` 可选 `auto`/`hex`/`base64`），选择放大倍数 `scale`（`1`/`2`/`4`，默认 `2`）。完整分辨率 PNG 需点击下载按钮保存，文本区内长边 $\\le 256\\text{ px}$ 的图像仅为缩略预览。",
    tips: [
      "提取二维码或精细像素数据时务必下载完整分辨率 PNG，切勿直接使用缩略预览图。",
      "若图中出现洋红像素块，说明 `data.colors` 存在越界色号索引，可能是人工篡改隐藏信息的痕迹。",
    ],
  },

  mcTextExtract: {
    what: "Minecraft 文本情报提取：遍历 Java 版存档 `region/*.mca`（Anvil）或单个 `.dat`/`.nbt` 文件，汇总告示牌、成书、命令方块、自定义命名与物品 Lore，并高亮匹配 `flag{...}` 模式。",
    principle: "支持两种容器入口：\n\n1. Anvil `.mca` 区域文件：前 `4 KiB` 为 `location` 表、后 `4 KiB` 为 `timestamp` 表，逐 chunk 解析长度头、压缩类型及 `zlib` 封装的 NBT。\n2. 单个 `gzip`/`zlib`/裸 NBT 文件：遍历 NBT 树抽取 `Text1`–`Text4`、`front_text`/`back_text.messages`、成书 `pages`/`title`/`author`、命令方块 `Command`、`CustomName` 与 `display.Name`/`Lore`（含 1.20.5+ `components`）。\n3. 对命中文本运行 `flagPattern` 正则与 `Base64` 尝试解码二次扫描。",
    usage: "拖入 `.mca` 或 `.dat`/`.nbt` 文件（`inputEnc` 支持 `auto`/`hex`/`base64`），设置 `fmt`（`auto`/`zip`/`mca`/`nbt`），必要时勾选 `scanAll` 扫描全部 `TAG_String` 或自定义 `flagPattern`。",
    tips: [
      "存档类取证中，告示牌、成书与命令方块是最常藏入线索的区域。",
      "若默认正则未命中，可勾选 `scanAll` 全量导出 `TAG_String` 并结合自定义 `flagPattern` 检索。",
    ],
  },

  sevenZipExtract: {
    what: "7z 归档解析/解压：纯前端使用 WebAssembly（`7z-wasm`）列出或解压 `.7z` 压缩包内容，支持 AES-256 加密归档。",
    principle: "`.7z` 默认采用 LZMA/LZMA2 压缩算法与可选 AES-256 头部/数据加密。本工具在本地沙箱中加载 `7zz.js` + `7zz.wasm` 执行原生 7-Zip 解包逻辑，支持列目录（`mode=list`）与提取文件（`mode=extract`），全程纯前端零外发。",
    usage: "拖入或粘贴 `.7z` 文件（`inputEnc` 支持 `auto`/`hex`/`base64`/`utf8`），`mode` 选 `list` 查看条目或 `extract` 解压下载；加密归档在 `password` 中填写口令。",
    tips: [
      "伪装后缀或文件拼接提取出的 `.7z` 载荷可直接拖入本工具检验与解包。",
      "若已知明确使用空口令或特定密码加密，请在 `password` 中正确填写。",
    ],
  },

  zipCrc32Brute: {
    what: "ZIP CRC32 内容爆破：当 ZIP 中以 `Stored`（method `0`）未压缩存储的极小文件（长度 $\\le 6$ 字节）已知其 32 位 CRC32 时，在给定字符集内穷举并反查原始内容。",
    principle: "ZIP 条目头固定记录原始未压缩数据的 CRC-32/ISO-HDLC（反射多项式 `0xEDB88320`）。当明文长度为 $L \\le 6$ 且字符集为 $\\Sigma$ 时，搜索空间为\n\n$$S = \\sum_{L=L_{\\min}}^{L_{\\max}} |\\Sigma|^L$$\n\n实现采用查表驱动 + DFS 路径前缀状态复用避免重复计算，硬限制 $L_{\\max} \\le 6$ 且 $S \\le 10^9$（防主线程阻塞）。",
    usage: "在 `targetCrc` 填入目标 32 位校验值（如 `0x3610a686` 或 `3610a686`），选择 `charset`（`lower`/`upper`/`digit`/`alnum`/`printable`/`custom`）与 `minLen`/`maxLen`（`1`–`6`），输出所有命中的候选文本与 `hex`。",
    tips: [
      "ZIP 中文件大小仅几字节的加密条目无需爆破口令，直接提取条目头内的 `CRC32` 即可反查明文内容。",
      "CRC32 为 32 位空间，长度 $\\le 4$ 时通常碰撞极少；出现多个候选时结合原始文件字节大小筛选。",
      "超过 `6` 字节或大字符集需使用离线高速工具爆破。",
    ],
  },

  zipRepair: {
    what: "ZIP 伪加密修复：清除 ZIP 条目通用位标志（General Purpose Bit Flag）的加密位 `bit 0`，修复「实际未加密但被解压器误判要求密码」的伪加密压缩包。",
    principle: "ZIP 规范在两个位置存放通用位标志：`LFH+6`（本地文件头偏移 6 字节）与 `CDH+8`（中央目录头偏移 8 字节）。本工具沿 `EOCD -> CDH -> LFH` 的结构路径精确定位并清零 `bit 0`（可选 `clearStrong` 同步清零强加密位 `bit 6`），不盲扫正文避免误改压缩流内偶发 `PK` 字节。\n\n对于图片末尾拼接 ZIP 的复合文件，自动按 `CD` 紧邻 `EOCD` 前的布局修正前缀偏移。",
    usage: "上传或传入 ZIP 字节流直接运行，报告列出每个条目的修复前后 `flag` 值并提供修复后 ZIP 的下载；若需同时清除 `bit 6` 可勾选 `clearStrong`。",
    tips: [
      "图片与 ZIP 拼接的复合文件可直接传入，工具会自动修正相对偏移。",
      "清除加密位后解压若仍提示密码错误或数据损坏，说明属于真加密，需改用 `zipCrc32Brute` 或口令爆破。",
      "与 `zipPseudoEncrypt` 互为严格逆操作，可闭环验证字节逐位复原。",
    ],
  },

  zipPseudoEncrypt: {
    what: "ZIP 伪加密（置位）：将 ZIP 中 `LFH+6` 与 `CDH+8` 通用位标志的 `bit 0` 同步置 `1`，在不加密实际数据的前提下制造需要密码的假象。",
    principle: "解压软件解析 ZIP 时优先检查通用位标志 `bit 0`（`0x0001`）。同步修改本地文件头（`LFH+6`）和中央目录头（`CDH+8`）的标志位即可触发密码提示，而载荷压缩流与 CRC32 保持完全不变。",
    usage: "上传或传入未加密的 ZIP 压缩包（无额外参数），直接生成并下载伪加密后的 ZIP 文件。",
    tips: [
      "与 `zipRepair` 互为逆操作，两者配合可验证无损往返。",
      "常与 `zipCreate` 配合用于生成伪加密样本。",
      "若条目本身已置位 `bit 0`，重复运行会保留原状并提示未改动。",
    ],
  },

  adsTool: {
    what: "NTFS 备用数据流（ADS）工具：扫描、提取、删除或添加 ZIP 归档中内嵌的 NTFS ADS 扩展流（如 `file.txt:secret`）。",
    principle: "Windows 下打包带 ADS 的文件时，ZIP 扩展字段 `0x000A`（NTFS）内 `Tag 0x0001` 记录三个 `FILETIME` 时间戳，并按 Info-ZIP 约定在中央目录中将流数据以 `宿主:流名` 独立条目存放（支持 `Stored` 与 `Deflate`）。本工具纯 JS 解析中央目录与扩展字段，实现纯前端 `scan`/`extract`/`delete`/`add`。",
    usage: "拖入或粘贴 ZIP（`base64`），选择 `mode`：`scan` 列出全部备用数据流；`extract`/`delete` 在 `streamName` 填 `宿主:流名`（删除支持 `*` 全清）；`add` 填流名并在 `payload` 填写入数据。",
    tips: [
      "浏览器安全沙箱无法直接读取本地 NTFS 文件的宿主 ADS，必须通过随包封装的 ZIP 载体操作。",
      "扫描结果中若出现带冒号 `:` 的条目名（如 `note.txt:flag`），即为隐藏的 ADS 流。",
      "执行 `delete` 或 `add` 后会产出新的 ZIP 下载文件，可再用 `scan` 模式回读确认。",
    ],
  },

  apkManifest: {
    what: "APK Manifest 解析：从 APK（ZIP 容器）提取并解析 `AndroidManifest.xml`，支持明文 XML 与 Android 二进制 AXML 格式，列出包名、权限及四大组件。",
    principle: "APK 本质为 ZIP 归档。定位到 `AndroidManifest.xml` 后，若前 16 字节含 `<` 则按明文 XML 解析；否则进入二进制 AXML 解析器：\n\n1. 读取字符串池（兼容 `UTF-8` 与 `UTF-16` 双编码标志）。\n2. 遍历 `START_ELEMENT` 块提取元素名与属性集合。\n3. 按属性类型字还原字符串、整数、布尔值及 `@0x...` 资源引用。",
    usage: "拖入 APK 文件或传入其字节表示（`inputEnc` 可选 `auto`/`hex`/`base64`/`utf8`），直接输出 `package`、声明权限与 `Activity`/`Service`/`Receiver`/`Provider` 清单（自动兼容前置拼接文件偏移修正）。",
    tips: [
      "明文 manifest 的 `xmlns` 前缀会按常规规则剥离保留属性名（如 `android`）。",
      "工具为只读静态解析，不修改原 APK 包。",
      "逆向分析 APK 时可先检查声明权限与导出组件，快速定位入口类。",
    ],
  },

  usbKeyboard: {
    what: "USB 键盘流量解析：将抓包捕获的 USB 键盘 HID `leftover capture data` 报文翻译为实际按键字符序列。",
    principle: "标准 USB Boot 键盘每次按键发送 8 字节 HID 报告：\n\n```text\n[byte0: Modifier位掩码 | byte1: 保留 | byte2..7: 最多6个同时按下的键码]\n```\n\n`byte0` 位掩码包含 `bit 0 = LeftCtrl`、`bit 1 = LeftShift`、`bit 2 = LeftAlt`、`bit 3 = LeftGUI`；键码 `0x04`–`0x1D` 对应 `a`–`z`，`0x1E`–`0x27` 对应 `1`–`0`，依据 USB HID 1.21 Keyboard Usage Page 查表并结合 `Shift` 状态与退格键还原输入文本。",
    usage: "粘贴按行排列的 8 字节 `hex` 报文（可由 `tshark` 或抓包工具导出 `usb.capdata`/`usbhid.data`），开启 `backspace`（默认 `true`）模拟退格删除。",
    tips: [
      "若抓包中存在 64 字节或非 8 字节报文，需先过滤出键盘中断端点的 8 字节载荷。",
      "`byte0` 的 `bit 1` 或 `bit 5`（Left/Right Shift）置位时会自动输出大写字母与上档符号。",
      "同一帧出现多个非零键码代表组合键同时按下。",
    ],
  },

  usbMouse: {
    what: "USB 鼠标流量解析：将抓包捕获的 USB 鼠标 HID 报文翻译为按键状态与累积移动轨迹坐标。",
    principle: "标准 USB 鼠标 Boot 协议报文通常为 4 字节（部分游戏鼠标为 6–8 字节，可用 `recordLen` 指定）：\n\n```text\n[byte0: 按键(bit0=左, bit1=右, bit2=中) | byte1: dx(int8) | byte2: dy(int8) | byte3: 滚轮]\n```\n\n由于 `dx`、`dy` 为有符号 8 位相对位移 $\\Delta x_i, \\Delta y_i \\in [-128, 127]$，绝对轨迹位置需对历史帧累加：\n\n$$X_k = \\sum_{i=1}^{k} \\Delta x_i, \\qquad Y_k = \\sum_{i=1}^{k} \\Delta y_i$$",
    usage: "粘贴按行排列的鼠标 `hex` 数据，设置每帧字节长度 `recordLen`（默认 `4`），输出逐帧按键状态、相对位移及累积坐标序列。",
    tips: [
      "鼠标绘制图形类题目通常只取左键按下（`byte0 & 1`）期间的 `(X_k, Y_k)` 坐标点绘制图像。",
      "若轨迹图像上下颠倒，注意屏幕坐标系与数学笛卡尔坐标系的 $Y$ 轴方向差异（尝试对 $Y_k$ 取反）。",
      "部分高回报率或扩展鼠标报长为 6 或 8 字节，此时需调整 `recordLen` 对齐帧边界。",
    ],
  },

  jphswinLaunch: {
    what: "JPHS 本地启动器：通过本地桥接服务拉起 Windows 桌面工具 `JPHSwin.exe`（`jphide`/`jpseek`），用于 JPEG DCT 隐写的交互式嵌入与提取。",
    principle: "JPHS（JP Hide and Seek）由 Allan Latham 开发，通过修改 JPEG 量化后的 DCT 系数最低位实现带口令保护的隐写。本算子仅调用本地桥接口 `/api/launch` 启动图形界面，不接管窗口内输入或输出。",
    usage: "仅限 Windows 环境且需预先运行 `python bridge.py` 启动本地桥；点击运行拉起 `JPHSwin` 窗口后，在软件界面手动选择 `Open jpeg` 与 `Hide`/`Seek` 并输入口令完成操作。",
    tips: [
      "当 `stegdetect` 检测提示 `jphide(*)` 时，应使用 JPHS 的 `Seek` 功能配合猜测口令尝试提取。",
      "JPHS 仅支持 JPEG 格式载体，PNG/BMP 等格式无效。",
    ],
  },

  openpuffLaunch: {
    what: "OpenPuff 本地启动器：通过本地桥接服务启动 Windows 多载体隐写工具 `OpenPuff.exe`，支持图/音/视/文档及三层口令。",
    principle: "OpenPuff（Cosimo Oliboni）支持将载荷分散隐藏在 BMP/JPG/PNG/MP3/WAV/MP4/PDF/SWF 等多种载体中，支持三层口令校验、比特选择与诱饵（decoy）机制。本算子仅通过本地桥拉起原生 GUI 进程，具体操作在独立窗口完成。",
    usage: "仅限 Windows 环境且需启动本地桥 `python bridge.py`；运行后在弹出的 `OpenPuff` 窗口手动点击 `Hide`/`Unhide`、加载载体并填写三层口令。",
    tips: [
      "遇到多个同类载体文件且题面提示多层口令时，优先排查 OpenPuff。",
      "三层口令（A/B/C）及多载体排列顺序必须全部正确才能成功解出。",
    ],
  },

  oursecretLaunch: {
    what: "OurSecret 本地启动器：通过本地桥接服务启动 Windows 私有格式隐写工具 `OurSecret.exe`。",
    principle: "OurSecret 采用私有加密与载体嵌入格式，可将文件或文本加密后隐藏于图像或音频文件内。由于其内部封装格式专有，浏览器端未做纯 JS 复刻，通过 `/api/launch` 拉起原生程序处理。",
    usage: "仅限 Windows 环境且需先启动 `python bridge.py`；点击运行拉起 `OurSecret` 窗口后手动导入载体与密码执行 `Hide`/`Unhide`。",
    tips: [
      "当题面提及 `.ourse` 或常规隐写工具均无法提取时，可排查是否为 OurSecret 封装。",
      "口令常隐藏于题目文本、图片 EXIF 注释或伴随附件中。",
    ],
  },

  stegosaurus: {
    what: "Stegosaurus `.pyc` 隐写检测：静态解析 `.pyc` 文件头与 `marshal` `code object`，扫描常量池字符串、检测 `co_lnotab` 行号增量表异常并提取 LSB 比特流（全程只读不执行字节码）。",
    principle: "Stegosaurus 利用 Python `< 3.10` 编译字节码中的 `co_lnotab`（字节码偏移增量、行号增量配对表）低位嵌入载荷而不改变程序执行行为：\n\n1. 按魔数识别 Python `2.0`–`3.13` 头部布局并递归解析 `marshal` 对象树。\n2. 扫描字符串常量池及全文件可打印字符串匹配 flag 模式。\n3. 检查 `co_lnotab` 异常增量并按 `bitOrder`（`lsb`/`msb`）抽取比特流转为文本。Python `3.10+` 改用 `co_linetable`（PEP 626），经典 `co_lnotab` 隐写不再适用。",
    usage: "拖入 `.pyc` 文件或通过 `inputEnc`（`auto`/`hex`/`base64`）粘贴字节，设置 `bitOrder`（`lsb`/`msb`）与 `minStrLen`（默认 `4`）输出静态检测报告。",
    tips: [
      "分析 `.pyc` 隐写时应先检查常量池字符串，再结合 `co_lnotab` 异常增量与 LSB 比特提取。",
      "Python `3.10+` 改用压缩 `co_linetable`，传统 Stegosaurus 隐写工具仅针对 `< 3.10` 的 `co_lnotab`。",
      "未提取出可读文本时，可尝试调小 `minStrLen` 或切换 `bitOrder` 字节序。",
    ],
  },

  md4: {
    what: "MD4 消息摘要算法（RFC 1320）：输出 `128` 位（`32` 个十六进制字符）单向哈希，现代安全领域已淘汰，但仍是 Windows `NTLM` 口令哈希的底层算法。",
    principle: "MD4 采用 Merkle–Damgård 迭代结构，将消息填充（`0x80` + 零填充 + 64 位小端长度）后划分为 `512` 位（16 个 32 位小端字）分组，经 3 轮共 48 步非线性运算更新 4 个 32 位寄存器 $(A, B, C, D)$，每步均在模 $2^{32}$ 下运算：\n\n$$a \\leftarrow (a + f(b, c, d) + X[k] + K_r) \\bmod 2^{32} \\lll s$$\n\n三轮分别使用 $F(x,y,z)=(x\\land y)\\lor(\\neg x\\land z)$、$G(x,y,z)=(x\\land y)\\lor(x\\land z)\\lor(y\\land z)$ 与 $H(x,y,z)=x\\oplus y\\oplus z$；NTLM 哈希定义为 $\\mathrm{NTLM}(p) = \\operatorname{MD4}(\\operatorname{UTF16LE}(p))$。",
    usage: "输入任意文本计算其 128 位 `MD4` 摘要（单向 `run`）；界面中的 MD 滑块仅用于组织算法视图，算法与参数独立生效。",
    tips: [
      "`32` 位十六进制摘要可能是 MD5、MD4 或 NTLM，仅看长度无法区分，需结合题面背景（如 Windows `SAM`/域控转储优先排查 `NTLM`）。",
      "MD4 抗碰撞性已被完全攻破，绝不能用于新系统的安全校验。",
      "MD2/MD4/MD5 不用于抗碰撞用途；MD6 是 SHA-3 候选提案，并非 MD5 的兼容升级。",
    ],
    formulas: [
      { tex: "\\mathrm{NTLM}(p) = \\operatorname{MD4}(\\operatorname{UTF16LE}(p))", caption: "Windows NTLM 口令哈希与 MD4 的关系" },
    ],
  },

  sha1: {
    what: "SHA-1 消息摘要（FIPS 180-4）：输出 `160` 位（`40` 个十六进制字符）单向摘要；滑块仅组织显示，各算子独立且不包含 HMAC/KDF。",
    principle: "基于 Merkle–Damgård 结构对 `512` 位消息分组进行 `80` 轮（`rounds=80`）压缩迭代：消息扩展将 16 个 32 位大端字扩展为 80 个字（包含 1 位循环左移，区别于 SHA-0）：\n\n$$W_t = (W_{t-3} \\oplus W_{t-8} \\oplus W_{t-14} \\oplus W_{t-16}) \\lll 1 \\quad (16 \\le t \\le 79)$$\n\n压缩轮函数在模 $2^{32}$ 下更新 $(a, b, c, d, e)$，其中 $T = (a \\lll 5) + f_t(b, c, d) + e + K_t + W_t \\pmod{2^{32}}$。",
    usage: "输入文本直接运行得到 `160` 位十六进制摘要；`rounds` 默认 `80` 为标准 FIPS 180-4 参数，修改轮数仅用于教学研究对比。",
    tips: [
      "SHA-1 抗碰撞性已被实际攻破（SHAttered），不得用于新系统的数字签名或完整性防篡改。",
      "普通快速哈希不能直接替代口令存储 KDF（需使用 `Argon2`/`scrypt`/`PBKDF2`）。",
      "不要仅凭摘要长度（40 hex）判定为 SHA-1，`RIPEMD-160`/`HAS-160`/`SHA-0` 同为 160 位。",
    ],
    formulas: [
      { tex: "W_t = (W_{t-3} \\oplus W_{t-8} \\oplus W_{t-14} \\oplus W_{t-16}) \\lll 1", caption: "SHA-1 消息扩展公式（16 <= t <= 79）" },
    ],
  },

  sha256: {
    what: "SHA-256 消息摘要（FIPS 180-4）：输出 `256` 位（`64` 个十六进制字符）单向密码学哈希；滑块仅组织显示，各算子独立。",
    principle: "采用 Merkle–Damgård 迭代压缩结构，将填充后的消息按 `512` 位分块，经 `64` 轮压缩更新 8 个 32 位状态字（全部加法均在 $\\bmod 2^{32}$ 下执行）：\n\n$$T_1 = h + \\Sigma_1(e) + \\operatorname{Ch}(e,f,g) + K_t + W_t \\pmod{2^{32}}, \\qquad T_2 = \\Sigma_0(a) + \\operatorname{Maj}(a,b,c) \\pmod{2^{32}}$$\n\n消息调度使用 $\\sigma_0, \\sigma_1$ 循环右移与逻辑右移组合，保证高雪崩扩散性。",
    usage: "输入文本直接运行，`mode` 可选 `single`（仅输出 SHA-256）或 `all`（按需汇总输出）与 `includeNames`（是否附带算法名）。",
    tips: [
      "64 位十六进制摘要除了 SHA-256，也可能是 `SM3`、`SHA3-256`、`Keccak-256` 或 `BLAKE2s-256`，需结合标准或特征常量分辨。",
      "快速哈希不适合直接用于口令存储，且裸 `H(k || m)` 构造存在长度扩展攻击风险（`shaLengthExtend`）。",
    ],
    formulas: [
      { tex: "\\operatorname{Ch}(e,f,g) = (e \\land f) \\oplus (\\neg e \\land g), \\quad \\operatorname{Maj}(a,b,c) = (a \\land b) \\oplus (a \\land c) \\oplus (b \\land c)", caption: "SHA-256 压缩核心布尔函数" },
    ],
  },

  sha384: {
    what: "SHA-384 消息摘要（FIPS 180-4）：输出 `384` 位（`96` 个十六进制字符）单向摘要，与 SHA-512 共用 64 位字压缩内核但使用独立初始向量。",
    principle: "与 SHA-512 一样按 `1024` 位分组进行 `80` 轮 64 位字（$\\bmod 2^{64}$）压缩迭代，但采用与 SHA-512 完全不同的 8 个 64 位初始常量 `IV`（取自第 9 到第 16 个素数的平方根小数部分），最终仅输出前 6 个状态字构成 $6 \\times 64 = 384$ 位摘要，而不是直接截断 SHA-512 输出。",
    usage: "输入任意文本直接运行（无额外参数），输出 `96` 个十六进制字符的 384 位摘要。",
    tips: [
      "SHA-384 使用独立 `IV` 后再截断输出，因此对长度为 $384$ 位的输出也可天然抵抗针对完整 512 位状态的直接长度扩展。",
      "96 个 hex 字符在常见摘要中较为典型，但仍需留意 `SHA3-384` 等同长算法。",
    ],
  },

  sha512: {
    what: "SHA-512 消息摘要（FIPS 180-4）：输出 `512` 位（`128` 个十六进制字符）单向摘要，在 64 位平台上吞吐率高于 SHA-256。",
    principle: "将消息填充（128 位大端长度域）并按 `1024` 位（16 个 64 位大端字）分块，经过 `80` 轮 64 位字压缩运算（加法在 $\\bmod 2^{64}$ 下进行），更新 8 个 64 位寄存器 $(a,b,c,d,e,f,g,h)$ 后与初始链接变量模加输出 512 位摘要：\n\n$$H^{(i)}_j = (H^{(i-1)}_j + \\mathrm{state}_j) \\bmod 2^{64} \\quad (j=0,\\dots,7)$$",
    usage: "输入文本直接运行（无额外参数），输出 `128` 个十六进制字符的 512 位摘要。",
    tips: [
      "`128` 位十六进制摘要还可能是 `Whirlpool`、`BLAKE2b-512` 或 `SHA3-512`，核对题面背景或以标准向量 `abc` 交叉确认。",
      "口令存储应使用专用慢哈希/内存硬 KDF，不可直接用裸 `SHA-512`。",
    ],
  },

  sha0: {
    what: "SHA-0 消息摘要（1993 年 FIPS 180）：最早发布的 160 位安全哈希标准，因消息调度缺少 1 位循环左移而在 1995 年被 SHA-1 替代。",
    principle: "与 SHA-1 结构几乎完全一致（`512` 位分组、`80` 轮压缩、`160` 位输出、加法 $\\bmod 2^{32}$），唯一差异在于消息扩展公式没有 `<<< 1` 旋转：\n\n$$W_t = W_{t-3} \\oplus W_{t-8} \\oplus W_{t-14} \\oplus W_{t-16} \\quad (16 \\le t \\le 79)$$\n\n缺少这一旋转导致差分特征更容易传播，随后被 FIPS 180-1（SHA-1）撤回取代。",
    usage: "输入文本或选择 `inputType=hex`，`rounds` 默认 `80`，运行输出 `40` 个十六进制字符的 160 位摘要。",
    tips: [
      "SHA-0 与 SHA-1 仅差消息调度中的 1 位循环左移，但二者对同一输入的摘要完全不同。",
      "已废止算法，仅用于密码史对比、遗留向量核验与教学研究。",
    ],
  },

  sm3: {
    what: "国密 SM3 密码杂凑算法（GB/T 32905-2016，前身 GM/T 0004-2012）：中国商用密码体系核心摘要算法，输出 `256` 位（`64` 个十六进制字符）。",
    principle: "结构对标 SHA-256：消息填充后按 `512` 位分组经 `64` 轮压缩更新 8 个 32 位寄存器 $(A,\\dots,H)$，全部模加在 $\\bmod 2^{32}$ 下完成。其非线性置换函数 $P_0, P_1$ 定义为：\n\n$$P_0(X) = X \\oplus (X \\lll 9) \\oplus (X \\lll 17), \\qquad P_1(X) = X \\oplus (X \\lll 15) \\oplus (X \\lll 23)$$\n\n前 `16` 轮与后 `48` 轮使用不同的布尔函数 $FF_j, GG_j$ 与常数 $T_j$。",
    usage: "输入文本直接运行，`length` 默认 `256`、`rounds` 默认 `64`，输出 `64` 位十六进制摘要。",
    tips: [
      "输出同样为 `64` 个 hex 字符，肉眼无法与 `SHA-256` 或 `SHA3-256` 区分，需依「国密/商密/GM」上下文确认。",
      "国密体系中签名与公钥加密通常由 `SM2` 配合 `SM3` 完成，对称分组多用 `SM4`。",
    ],
    formulas: [
      { tex: "P_0(X) = X \\oplus (X \\lll 9) \\oplus (X \\lll 17), \\quad P_1(X) = X \\oplus (X \\lll 15) \\oplus (X \\lll 23)", caption: "SM3 压缩函数与消息扩展中的线性置换" },
    ],
  },

  blake2b: {
    what: "BLAKE2b 高速密码哈希（RFC 7693）：面向 64 位平台优化的现代哈希，默认输出 `512` 位，支持 `1`–`64` 字节可变摘要长度与内置密钥 MAC 模式。",
    principle: "源自 SHA-3 决赛算法 BLAKE，压缩函数对 16 个 64 位状态字执行 `12` 轮类 ChaCha 结构的四分轮（quarter-round）混合函数 $G$（全部加法在 $\\bmod 2^{64}$ 下进行）：\n\n1. 每轮依次对列与对角线共调用 8 次 $G$ 混合，包含加法、异或与 `32`/`24`/`16`/`63` 位循环右移。\n2. 参数块内直接编码输出字节长 $1 \\le \\text{hashLen} \\le 64$ 与密钥长度，原生支持带密钥哈希（无需外包 HMAC）。",
    usage: "输入文本，设置 `hashLen`（`1`–`64` 字节，默认 `64`）、输出格式 `outFormat`（`Hex`/`Base64`/`Raw`），可选填 `keyText` 与 `keyEnc` 开启密钥 MAC 模式。",
    tips: [
      "在 64 位架构上 BLAKE2b 吞吐通常显著高于 SHA-256/SHA-512，且无 Merkle–Damgård 长度扩展弱点。",
      "32 位嵌入式平台对应 32 位字版本 `BLAKE2s`（最大输出 32 字节），二者不能混用。",
    ],
  },

  murmur3_32: {
    what: "MurmurHash3-32（x86 32 位版）：高性能非密码学哈希，广泛用于哈希表、布隆过滤器与分布式一致性哈希，默认 `seed=0`。",
    principle: "将输入按 `4` 字节小端字分块处理，每块 $k$ 经过乘常数（$c_1 = \\text{0xcc9e2d51}, c_2 = \\text{0x1b873593}$）与循环左移混入 32 位状态 $h$（模 $2^{32}$）；尾部不足 4 字节单独处理并混入总长度，最后执行最终雪崩混合 `fmix32`：\n\n$$h \\leftarrow h \\oplus (h \\gg 16), \\quad h \\leftarrow (h \\cdot \\text{0x85ebca6b}) \\bmod 2^{32}, \\quad h \\leftarrow h \\oplus (h \\gg 13), \\quad h \\leftarrow (h \\cdot \\text{0xc2b2ae35}) \\bmod 2^{32}, \\quad h \\leftarrow h \\oplus (h \\gg 16)$$",
    usage: "输入数据，设置整数 `seed`（默认 `0`）与 `signed`（是否按有符号十进制视角处理），输出 32 位哈希结果。",
    tips: [
      "逆向与算法题中常见内部散列常量 `0xcc9e2d51`、`0x1b873593`、`0x85ebca6b`、`0xc2b2ae35`，可用于快速认出 MurmurHash3-32。",
      "非密码学哈希不具备抗碰撞能力，不能用于安全校验或签名。",
    ],
  },

  snefru: {
    what: "Snefru 哈希（Ralph Merkle, 1990）：早期基于可逆分组置换构造的密码哈希（支持 `256` 位/`128` 位输出），因差分碰撞攻击早已被淘汰。",
    principle: "内部状态宽 `512` 位（$16 \\times 32$ 位字）。在 2.5a 版本中，256 位输出档每步吸收 `32` 字节消息块（128 位档吸收 `48` 字节）拼满 512 位输入，经过 `rounds` 轮（通常 8 轮或 4 轮）基于 S 盒的可逆置换网络 $E$，再与前链接值异或截断更新状态：\n\n$$H_{i+1} = \\operatorname{trunc}\\bigl(E_r(H_i \\parallel M_i) \\oplus (H_i \\parallel M_i)\\bigr)$$",
    usage: "输入消息（`inputType` 可选 `text`/`hex`），选择摘要位数 `size`（`256` 或 `128`）及轮数 `rounds`（`8`/`4`/`2`）。",
    tips: [
      "1992 年 Biham 与 Shamir 利用差分分析攻破了 2 轮及高轮数 Snefru，是密码学史上的经典攻击案例。",
      "`256` 位输出同为 `64` 个 hex 字符，但与 `SHA-256` 完全不同，可用标准向量区分。",
    ],
  },

  has160: {
    what: "HAS-160（TTAS.KO-12.0011/R2）：韩国 KISA 制定的 `160` 位密码学摘要算法，与韩国数字签名标准 KCDSA 配套使用。",
    principle: "整体骨架与 SHA-1 相似（`512` 位分组、`80` 轮、模 $2^{32}$ 加法、输出 `160` 位），但每 20 轮的消息扩展改用固定索引置换表从 16 个输入字中选取并异或组合出扩展字，各轮循环左移量 $s_t$ 与步常量 $K_t$ 亦重新设定。",
    usage: "输入文本或选择 `inputType=hex`，运行输出 `40` 个十六进制字符的 160 位摘要。",
    tips: [
      "韩国体系常见配套组合为 `SEED`/`ARIA`（分组密码）+ `HAS-160`（摘要）+ `KCDSA`/`EC-KCDSA`（签名）。",
      "与 `SHA-1`、`SHA-0`、`RIPEMD-160` 同长但互不兼容，需以标准测试向量区分。",
    ],
  },

  gostHash: {
    what: "GOST R 34.11-94（RFC 5831）：俄罗斯 1994 年国家标准 `256` 位哈希，基于 GOST 28147-89 分组密码构造，与 2012 年的 Streebog 完全不同。",
    principle: "不同于专用压缩函数，GOST R 34.11-94 将 `256` 位消息块与 `256` 位链接状态送入 4 次并行 GOST 28147-89 加密，再经线性反馈移位变换 $\\psi^{61}$ 与前状态及消息模 $2^{256}$ 累加混合：\n\n$$H_{i+1} = \\psi^{61}\\bigl(H_i \\oplus \\psi(M_i \\oplus \\psi^{12}(S_i))\\bigr)$$\n\n其中 `sbox` 参数（如 `D-TEST`、`CryptoPro` 等）直接决定 28147-89 S 盒查找表。",
    usage: "选择 `inputType`（`text`/`hex`）与 `sbox` 参数集（默认 `D-TEST`，实战常见 `cryptopro`），输出 `64` 个十六进制字符的 256 位摘要。",
    tips: [
      "俄系遗留固件或协议常见 `GOST 28147-89` + `GOST R 34.11-94` 组合。",
      "若摘要对不上标准向量，优先排查 `sbox` 是否应切换为 `cryptopro` 或其他 `E-A`/`D-A` 参数集。",
      "与 `GOST R 34.11-2012`（Streebog）没有任何算法兼容性。",
    ],
  },

  tiger: {
    what: "Tiger / Tiger2 哈希（1996）：Ross Anderson 与 Eli Biham 设计的 `192` 位（`48` 个 hex 字符）64 位优化哈希，常见于 eMule/ED2K 文件校验（TTH 树）。",
    principle: "按 `512` 位分块，维护 3 个 64 位寄存器 $(a, b, c)$。每块执行 3 大轮（乘数常量 $5, 7, 9$），每大轮包含 8 小轮，利用 4 张 256 项 64 位 S 盒进行异或与模 $2^{64}$ 加减混合：\n\n```text\nc ^= x\na -= t1[c_0] ^ t2[c_2] ^ t3[c_4] ^ t4[c_6]   (mod 2^64)\nb += t4[c_1] ^ t3[c_3] ^ t2[c_5] ^ t1[c_7]   (mod 2^64)\nb *= mul\n```\n\n消息按小端装载进 64 位字；原版 Tiger 使用 `0x01` 填充字节，Tiger2 则改用 `0x80`（与 MD5/SHA 对齐），这是两者的唯一差异。",
    usage: "选择 `variant`（`tiger` 或 `tiger2`）与 `inputType`（`text`/`hex`），输出 `48` 个十六进制字符的 192 位摘要。",
    tips: [
      "48 个 hex 字符也可能是 `SHA-384` 截断，出现 `P2P`/`ED2K`/`TTH`/`Magnet` 等线索时优先排查 Tiger。",
      "`55`–`64` 字节边界处的 `0x01` vs `0x80` 填充差异是 Tiger 与 Tiger2 的核心区分点。",
      "部分老旧工具按每 8 字节反序输出 Tiger 摘要，遇到对不上的向量可尝试按 64 位字端序反转核对。",
    ],
  },

  kmac: {
    what: "KMAC（Keccak MAC，NIST SP 800-185）：基于 `cSHAKE` 海绵结构的原生带密钥消息认证码与伪随机函数，支持 `128`/`256` 位安全强度与任意输出字节长。",
    principle: "利用 Keccak 海绵天然抵抗长度扩展攻击的特性，直接将密钥与域分离定制串编码吸收：\n\n$$\\operatorname{KMAC}_k(K, X, L, S) = \\operatorname{cSHAKE}_{k}\\bigl(\\operatorname{bytepad}(\\operatorname{encode\\_string}(K),\\, r) \\parallel X \\parallel \\operatorname{right\\_encode}(L),\\, L,\\, \\text{\"KMAC\"},\\, S\\bigr)$$\n\n其中 KMAC128 对应速率 $r = 168\\text{ B}$、KMAC256 对应 $r = 136\\text{ B}$；`right_encode(L)` 使得不同输出长度互相域分离（需可变长流请用 KMACXOF）。",
    usage: "选择安全档位 `bits`（`128`/`256`）、`hex` 密钥 `key`、可选域分离定制串 `customization`（文本）及输出字节数 `outLen`（默认 `32`）。",
    tips: [
      "定制串 `customization` 参与域分离，哪怕差一个字符也会产生完全不同的 MAC。",
      "`128`/`256` 指安全强度档位而非输出长度，输出长度由 `outLen` 独立控制。",
    ],
    formulas: [
      { tex: "\\mathrm{newX} = \\operatorname{bytepad}(\\operatorname{encode\\_string}(K),\\, r) \\parallel X \\parallel \\operatorname{right\\_encode}(8L)", caption: "KMAC 输入编码与速率对齐结构" },
    ],
  },

  asconHash: {
    what: "Ascon-Hash256（NIST SP 800-232）：2025 年 NIST 轻量级密码标准配套的 `256` 位海绵哈希，输出 `32` 字节摘要。",
    principle: "采用 320 位海绵状态 $S = S_r \\parallel S_c$，速率 $r = 64\\text{ bit}$、容量 $c = 256\\text{ bit}$，初始化向量为 `0x0000080100cc0002`（小端序），全程使用 12 轮 Ascon 置换 $p^{12}$：\n\n1. 吸收阶段：按 64 位分组与 $S_r$ 异或后执行 $p^{12}$。\n2. 挤出阶段：每次提取 64 位 $S_r$ 并执行 $p^{12}$，共挤出 $4 \\times 64 = 256$ 位摘要。",
    usage: "输入文本或十六进制数据（无额外参数），直接输出 32 字节（64 位 `hex` 与 `Base64`）摘要。",
    tips: [
      "SP 800-232 标准版（2025）与早期草案 Ascon-Hash v1.2 的 `IV`、字节序及填充规则均不兼容，对拍前需确认版本。",
      "纯哈希不含密钥；需要带密钥认证请使用 `Ascon-AEAD128`（`ascon`）或 `KMAC`。",
    ],
  },

  whirlpoolHash: {
    what: "Whirlpool 哈希（ISO/IEC 10118-3）：`512` 位（`128` 个 hex 字符）摘要算法，支持标准 `Whirlpool` 及历史变体 `Whirlpool-T`、`Whirlpool-0` 与可调轮数。",
    principle: "Whirlpool 将类 AES 分组密码 $W$（$8 \\times 8$ 字节状态、$\\mathrm{GF}(2^8)$ MDS 扩散与专用 8 位 S 盒）嵌入 Miyaguchi–Preneel 压缩结构：\n\n$$H_i = W_{H_{i-1}}(m_i) \\oplus H_{i-1} \\oplus m_i$$\n\n标准版固定为 `10` 轮；`Whirlpool-0`（2000）与 `Whirlpool-T`（2001）因 S 盒与轮常数不同而输出完全不同的摘要。",
    usage: "选择 `variant`（`Whirlpool`/`Whirlpool-T`/`Whirlpool-0`）与 `rounds`（默认 `10`），运行输出 `128` 个小写十六进制字符。",
    tips: [
      "日常标准对拍必须选用默认 `Whirlpool` 与 `rounds=10`；`Whirlpool-0`/`Whirlpool-T` 仅用于历史兼容验证。",
      "输出与 `SHA-512` 同为 `128` 个 hex 字符，切勿仅靠长度混为一谈。",
    ],
  },

  balloon: {
    what: "Balloon 内存硬口令密钥派生（Boneh et al., 2016）：通过大规模内存缓冲区的盐依赖伪随机访问显著抬高 GPU/ASIC 暴力破解硬件成本。",
    principle: "算法在包含 $s_{\\text{cost}}$ 个 32 字节块（默认 `1024` 块 = `32 KiB`）的缓冲区 `buf` 上执行 $t_{\\text{cost}}$ 轮迭代：\n\n1. 初始化：$\\mathrm{buf}[0] = H(\\text{cnt} \\parallel \\text{pass} \\parallel \\text{salt})$，随后顺序链式填充 $\\mathrm{buf}[i] = H(\\text{cnt} \\parallel \\mathrm{buf}[i-1])$。\n2. 混合阶段：共 $t_{\\text{cost}}$ 轮，每块先链式哈希前一块，再读取 $\\delta$ 个由盐决定的伪随机位置索引 $\\mathrm{idx} = \\mathrm{int}(H(\\text{cnt} \\parallel \\text{salt} \\parallel \\dots)) \\bmod s_{\\text{cost}}$ 混入哈希。\n3. 输出末尾块 $\\mathrm{buf}[s_{\\text{cost}}-1]$ 作为 32 字节派生密钥。",
    usage: "输入口令（`passEnc` 可选 `utf8`/`hex`/`base64`），设置 `salt` 与 `saltEnc`，以及成本参数 `sCost`（默认 `1024`）、`tCost`（默认 `3`）、`delta`（默认 `3`），输出 32 字节 `hex` 密钥。",
    tips: [
      "与 `Argon2` 的显著差异在于 Balloon 将 `salt` 直接用于伪随机内存索引计算（缓存访问模式依赖于盐）。",
      "验证流程时可先将 `sCost` 调小（如 `32`）加速测试，实际对拍需严格对齐 `sCost`/`tCost`/`delta`。",
    ],
  },

  lyra2: {
    what: "Lyra2 内存硬口令 KDF（PHC 密码哈希竞赛决赛算法）：基于 `Blake2b` 海绵结构填充内存矩阵并执行状态依赖随机游走。",
    principle: "Lyra2 先将口令、盐及参数编码块 `basil`（含 `kLen`、口令长、盐长、`tCost`、`mCost`、`nCols`）用 `pad10*1` 吸收进 `768` 位（12 个 64 位字）`Blake2b` 海绵状态：\n\n1. **Setup**：逐行生成内存矩阵 $M$（大小 $m_{\\text{cost}} \\times n_{\\text{cols}}$，本默认参数每行占用 $64 \\times 96$ 字节级或依列数展开）。\n2. **Wandering**：共执行 $t_{\\text{cost}}$ 轮，奇偶轮采用不同的状态依赖读写访问模式混合矩阵行与海绵状态，抵抗 cache-timing 与并行 ASIC。\n3. **Wrap-up**：再次吸收盐与状态，按小端挤出 `kLen` 字节密钥。",
    usage: "输入口令（`passEnc`）与 `salt`（`saltEnc`），设置时间轮数 `tCost`（默认 `2`）、矩阵行数 `mCost`（默认 `4`，$\\ge 2$）、列数 `nCols`（默认 `256`）与输出字节数 `kLen`（默认 `32`）。",
    tips: [
      "`basil` 元参数（含 `kLen`、`mCost`、`nCols`、`tCost`）全部参与吸收，任意参数变化都会使整个输出雪崩改变。",
      "Wandering 阶段奇偶轮访问模式不同，跨实现对照时需确保轮次规则完全一致。",
    ],
  },

  sha2: {
    what: "SHA-2 家族统一入口：集成 `SHA-512`、`SHA-384`、`SHA-256`、`SHA-224`、`SHA-512/256` 与 `SHA-512/224` 六个 FIPS 180-4 标准档位及可调轮数。",
    principle: "SHA-256 与 SHA-224 共享 `32` 位字 64 轮压缩核（$\\bmod 2^{32}$）；SHA-512、SHA-384、SHA-512/256 与 SHA-512/224 共享 `64` 位字 80 轮压缩核（$\\bmod 2^{64}$）。所有截断变体均配备各自独立的初始向量 `IV`：\n\n```text\n32-bit 核 (64轮): SHA-256, SHA-224\n64-bit 核 (80轮): SHA-512, SHA-384, SHA-512/256, SHA-512/224\n```",
    usage: "在 `size` 下拉框选择所需输出位宽变体；256 核可调 `rounds256`（默认 `64`），512 核可调 `rounds512`（注意默认兼容性配置），输出小写十六进制摘要。",
    tips: [
      "`SHA-224` 与 `SHA-512/256` 均有专属 `IV`，不能通过直接截断 `SHA-256` 或 `SHA-512` 得到。",
      "浏览器 WebCrypto 原生不支持 `SHA-224` 及 `SHA-512/224`、`SHA-512/256`，本算子纯 JS 实现与 FIPS 向量逐字节一致。",
    ],
  },

  crcChecksum: {
    what: "CRC Checksum（全预设）：支持 `171` 个标准 CRC 模型及自定义参数，覆盖 `3`–`82` 位宽度并内置单/双字节 CRC 碰撞修复模式。",
    principle: "CRC 将输入位串视为二元域 $\\mathrm{GF}(2)$ 上的多项式 $M(x)$，乘以 $x^w$ 后除以 $w$ 阶生成多项式 $G(x)$ 取余数，并结合初值 `init`、输入/输出比特反射 `refIn`/`refOut` 及输出异或 `xorOut`：\n\n$$\\mathrm{CRC}(M) = \\bigl((M(x) \\cdot x^w \\oplus \\mathrm{init}(x)) \\bmod G(x)\\bigr) \\oplus \\mathrm{xorOut}$$\n\n仅凭多项式无法唯一确定结果，必须同时对齐 `width`/`poly`/`init`/`refIn`/`refOut`/`xorOut` 六个参数。",
    usage: "在 `algorithm` 选择标准预设（默认 `CRC-32/ISO-HDLC`）或选 `Custom` 手动填写六参数；`inputMode` 支持 `auto`/`text`/`hex`，`mode` 可切换常规计算 `calc` 或按 `targetCrc` 修补 `1`/`2` 字节。",
    tips: [
      "CRC 是线性检错码，不具备密码学抗篡改安全性，攻击者可自由伪造。",
      "非 8 的倍数位宽（如 `CRC-16` 以外的 `CRC-5`/`CRC-12`/`CRC-17`）会按声明位宽左侧补零输出。",
    ],
    formulas: [
      { tex: "R(x) = \\bigl(M(x) \\cdot x^w\\bigr) \\bmod G(x) \\quad \\text{over } \\mathrm{GF}(2)", caption: "CRC 的二元域多项式模 2 除法定义" },
    ],
  },

  generateAllChecksums: {
    what: "全量校验和对照（Generate all checksums）：一次性输出 `171` 个命名 CRC 模型及 `Fletcher-8/16/32/64`、`Adler-32` 的校验结果，用于快速匹配未知校验算法。",
    principle: "对同一输入依次执行所有预设 $\\mathrm{GF}(2)$ 多项式 CRC 模型以及模加型校验和（如 Adler-32 使用模 $65521$ 两级累加，Fletcher 使用模 $2^k - 1$ 求和），并按固定命名顺序排列报告。",
    usage: "选择输出位宽过滤 `length`（`All` 或具体位数如 `16`/`32`/`64`）、是否显示名称 `includeNames` 及输入编码 `inputMode`，先全局筛查再用 `crcChecksum` 精算单个模型。",
    tips: [
      "开启 `length` 按目标位宽（如 `32`）过滤可大幅缩减报告长度。",
      "`Adler-32` 与 `Fletcher` 属于整数累加校验和，并非基于 $\\mathrm{GF}(2)$ 多项式除法的 CRC。",
    ],
  },
  generateAllHashes: {
    what: "生成全部哈希（Generate all hashes）：一次性输出 `44` 种主流与历史摘要算法（含 `MD2`/`MD4`/`MD5`/`MD6`、`SHA` 家族、`Whirlpool`、`GOST`、`SSDEEP`/`CTPH` 等）的对照清单。",
    principle: "对输入数据按固定算法顺序逐一计算摘要并整理为多行报告（`算法名: 摘要`），便于从未知密文长度快速锁定匹配算法，再交由单算法算子做精确验证与向量对拍。",
    usage: "选择 `length`（`All` 或指定比特位数 `128`/`160`/`224`/`256`/`320`/`384`/`512`）与 `includeNames`（是否包含算法标签），粘贴明文或特征串运行。",
    tips: [
      "输出条目较多时，优先利用 `length` 按目标十六进制位数（如 `256` 位即 64 hex）过滤。",
      "`SSDEEP`/`CTPH` 为上下文触发分段模糊哈希，不可与加密哈希做等值比对。",
    ],
  },

  parityBit: {
    what: "奇偶校验位（Parity Bit）：统计二进制串中 `1` 的个数，在块首或块尾附加 `0` 或 `1`，使总 `1` 的个数保持为偶数（偶校验）或奇数（奇校验）。",
    principle: "设数据块有 $k$ 个比特 $b_0, \\dots, b_{k-1} \\in \\{0, 1\\}$，则偶校验位与奇校验位分别为：\n\n$$p_{\\text{even}} = \\bigoplus_{i=0}^{k-1} b_i, \\qquad p_{\\text{odd}} = 1 \\oplus \\bigoplus_{i=0}^{k-1} b_i$$\n\n接收端重新统计奇偶性即可检测出**奇数个**比特翻转，但无法检测偶数个同时翻转，也不具备纠错能力。本算子 `decode` 模式按设定 `position` 直接剥离校验位恢复原始比特串。",
    usage: "设置 `mode`（`even`/`odd`）、`position`（`start`/`end`）、`action`（`encode`/`decode`）及可选分块分隔符 `delimiter`，输入仅允许 `0`、`1`、空白与分隔符。",
    tips: [
      "串口通信中的 `8N1` 表示 8 数据位 + 无校验 + 1 停止位，带校验位常见 `8E1`（偶）与 `8O1`（奇）。",
      "多块分离输入时，分隔符本身不计入 `1` 的数量统计；非法字符（如 `2`）会直接报错。",
    ],
  },

  ssdeep: {
    what: "SSDEEP / CTPH（上下文触发分段哈希）：Jesse Kornblum 于 2006 年提出的模糊哈希算法，输出 `blocksize:hash1:hash2` 三段式签名，用于度量文件局部改写后的字节相似度（`0`–`100` 分）。",
    principle: "1. 7 字节窗口滚动哈希流过输入；当 $(\\mathrm{roll\\_sum} + 1) \\equiv 0 \\pmod{3 \\cdot 2^i}$ 时触发分段点。\n2. 每段累计 FNV-1 块哈希低 6 位 $\\bigl((h \\cdot 19) \\mathbin{\\&} 63\\bigr) \\oplus c$，触发时输出 1 个 Base64 字符并复位。\n3. 块尺寸 `blocksize` 从 `3` 起按 $3 \\cdot 2^k$ 自适应增长，同时维护 $b$ 与 $2b$ 两档以控制签名长度约 `64` 字符（后段截断 `31` 字符）。\n4. 比对时消除 4 个以上连续重复字符，要求存在长度 `7` 的公共子串并用编辑距离换算 `0`–`100` 相似度分数。",
    usage: "生成签名时选择 `mode=hash` 输入数据（空输入按官方语义输出 `3::`）；比对模式 `mode=compare` 分别输入两段签名（或留空 `textB` 按两行粘贴），`inputEnc` 可选 `auto`/`hex`/`base64`/`utf8`。",
    tips: [
      "签名正则格式固定为 `^\\d+:[A-Za-z0-9+/]{0,64}:[A-Za-z0-9+/]{0,64}$`，且 `blocksize` 恒为 $3 \\cdot 2^k$。",
      "块尺寸相等或相差 `2` 倍（$b$ 档对 $2b$ 档）才可比对；其余组合直接返回 `0` 分（属于官方语义而非报错）。",
      "短输入（分段字符数 $< 7$）恒得 `0` 分，且对抗样本可故意破坏触发点，仅作为取证聚类线索而非抗篡改证明。",
      "参考实现与文献：[ssdeep](https://github.com/ssdeep-project/ssdeep) 与 Jesse Kornblum, CACM 49(3), 2006。",
    ],
    formulas: [
      { tex: "\\mathrm{trigger}_i \\iff (\\mathrm{roll\\_sum}+1) \\bmod (3\\cdot 2^i) = 0", caption: "第 i 档（blocksize = 3 * 2^i）分段触发条件" },
      { tex: "\\mathrm{score} = 100 - \\left\\lfloor \\frac{100\\,\\lfloor 64\\,D/(L_1+L_2)\\rfloor}{64} \\right\\rfloor", caption: "D 为编辑距离（插 1/删 1/换 2），L_1, L_2 为两签名段长" },
    ],
  },

  aesCmac: {
    what: "AES-CMAC 消息认证码（RFC 4493 / NIST SP 800-38B）：基于 128 位 `AES-128` 密钥生成 `16` 字节消息认证码，用于验证数据完整性和发送方共享密钥真实性。",
    principle: "CMAC（即 OMAC1）先对全零块加密得 $L = E_K(0^{128})$，再在 $\\mathrm{GF}(2^{128})$ 上以常数 $R_b = \\text{0x87}$ 乘 $x$ 派生两个子密钥 $K_1, K_2$：\n\n$$K_1 = (L \\ll 1) \\oplus (\\mathrm{msb}(L) \\cdot \\text{0x87}), \\qquad K_2 = (K_1 \\ll 1) \\oplus (\\mathrm{msb}(K_1) \\cdot \\text{0x87})$$\n\n随后将消息按 16 字节分组执行 CBC-MAC 式链接；若末块完整则异或 $K_1$，若不足 16 字节则先 `10*` 填充再异或 $K_2$ 后加密输出 128 位标签。",
    usage: "设置 `keyEnc`（默认 `hex`）与 16 字节 `key`（默认 RFC 4493 测试向量密钥 `2b7e151628aed2a6abf7158809cf4f3c`），输入消息运行即可生成 16 字节 MAC。",
    tips: [
      "CMAC 是对称 MAC 而非数字签名：持有同一密钥的通信双方均可生成与验证，不提供不可否认性。",
      "128 位分组密码的有限域倍乘常数固定为 $R_b = \\text{0x87}$；AES-CMAC 输出固定为 `16` 字节。",
    ],
    formulas: [
      { tex: "K_1 = \\begin{cases} L \\ll 1, & \\mathrm{msb}(L)=0 \\\\ (L \\ll 1) \\oplus \\text{0x87}, & \\mathrm{msb}(L)=1 \\end{cases}", caption: "128 位分组 CMAC 子密钥倍乘派生" },
    ],
  },

  sm4Cmac: {
    what: "SM4-CMAC 消息认证码：将国密 `SM4`（GB/T 32907-2016，128 位分组）代入 ISO/IEC 9797-1 Method 2 / NIST SP 800-38B CMAC 结构计算 `16` 字节 MAC。",
    principle: "与 AES-CMAC 算法结构完全同构：底层替换为 128 位分组加密 $E_K = \\mathrm{SM4}_K$，对全零块加密得 $L = \\mathrm{SM4}_K(0^{128})$ 并用 $R_b = \\text{0x87}$ 派生 $K_1, K_2$，通过 CBC 链接及末块补位异或输出 128 位标签。",
    usage: "填入 `16` 字节 `hex` 密钥 `key`（默认国密标准附录测试密钥 `0123456789abcdeffedcba9876543210`）与待认证消息，输出 16 字节 MAC。",
    tips: [
      "国密系统更常用 `HMAC-SM3` 做认证；`SM4-CMAC` 常见于将国际 CMAC 模版套用至 SM4 的嵌入式或互操作场景。",
      "与 `AES-CMAC` 仅差内核分组密码，相同密钥与消息下输出结果完全不同。",
    ],
  },

  cmacExt: {
    what: "CMAC 扩展（通用分组密码 CMAC）：支持 `Camellia`/`SEED`/`Twofish`/`RC6`（128 位块）及 `IDEA`/`Blowfish`/`CAST-128`（64 位块）的通用 CMAC 消息认证码。",
    principle: "依据 NIST SP 800-38B 与 ISO/IEC 9797-1 Method 2 构造子密钥派生与末块填充：根据底层分组密码的分组位宽 $b \\in \\{64, 128\\}$ 选择对应的不可约多项式低位常数 $R_b$：\n\n$$R_b = \\begin{cases} \\text{0x87}, & b = 128 \\text{ bit (Camellia/SEED/Twofish/RC6)} \\\\ \\text{0x1B}, & b = 64 \\text{ bit (IDEA/Blowfish/CAST-128)} \\end{cases}$$\n\n各底层分组密码与 CMAC 组合结构均经官方单块测试向量与 RFC 4493 交叉验证。",
    usage: "在 `alg` 选择底层分组密码，按 `keyEnc`（`hex`/`UTF8`/`Latin1`/`Base64`）输入合法长度密钥 `key`，粘贴消息即可计算 MAC。",
    tips: [
      "64 位块与 128 位块的子密钥常数不同（`0x1B` vs `0x87`），核对向量前务必确认块尺寸。",
      "与 `AES-CMAC` 同理，CMAC 仅验证持有同一共享密钥方的完整性，不提供非对称签名性。",
    ],
  },

  shacal2: {
    what: "SHACAL-2 分组密码（NESSIE 入选算法）：基于 SHA-256 压缩函数构造的 `256` 位大分组对称密码，支持 `128`–`512` 位可变密钥。",
    principle: "由 Handschuh 与 Naccache 提出，将 SHA-256 压缩函数的 `256` 位链接变量视作明文分组（8 个 32 位字 $A,\\dots,H$），将 `512` 位消息扩展数组 $W_0,\\dots,W_{63}$ 用作轮密钥，执行 64 轮模 $2^{32}$ 可逆步进；解密则是轮函数的精确逆序与模减操作。支持 `ECB` 与 `CBC` 模式，符合 Botan 测试向量集。",
    usage: "选择 `mode`（`ECB`/`CBC`），填入 `16`–`64` 字节 `hex` 密钥 `key`（不足 64 字节右侧补零至 512 位），`CBC` 模式填 `32` 字节 `iv`；明文/密文为 `32` 字节（256 位）整数倍的 `hex`。",
    tips: [
      "SHACAL-2 分组宽度为 **`256` 位（`32` 字节）**而非常见 `16` 字节，长度非 32 的倍数会直接拒绝。",
      "与哈希 `SHA-256` 共享轮运算结构但方向与角色完全互换，切勿混用。",
    ],
  },

  cast6: {
    what: "CAST-256（又名 CAST6，RFC 2612）：AES 候选分组密码，固定 `128` 位（`16` 字节）分组，支持 `128`/`192`/`256` 位密钥。",
    principle: "由 Carlisle Adams 与 Stafford Tavares 设计，采用 `12` 轮广义 Feistel `quad-round`（前 6 轮正向 $Q$ 变换、后 6 轮逆向 $\\bar{Q}$ 变换，等价 48 轮）：每轮以掩码密钥 $K_m$ 与 5 位旋转密钥 $K_r$ 对 32 位字执行模 $2^{32}$ 加/减/异或及基于 bent 函数的 4 个 S 盒查找混合。",
    usage: "选择 `mode`（`ECB`/`CBC`），填入精确 `16`/`24`/`32` 字节密钥 `key`，`CBC` 填 `16` 字节 `iv`，输入 `16` 字节整数倍的明文或密文。",
    tips: [
      "CAST-256 是 64 位分组 `CAST-128`（`CAST5`）的 128 位分组后继算法，二者不可混用。",
      "密钥长度必须严格为 `16`、`24` 或 `32` 字节（不支持自动填充）。",
    ],
  },

  cast5: {
    what: "CAST-128 / CAST5（RFC 2144）：经典 `64` 位（`8` 字节）分组 Feistel 密码，支持 `5`–`16` 字节可变密钥，曾长期作为早期 PGP 默认对称加密算法。",
    principle: "将 `64` 位明文分为左右两半 $(L_0, R_0)$，依据密钥位数决定轮数：\n\n$$\\text{rounds} = \\begin{cases} 12, & |K| \\le 80\\text{ bit} \\\\ 16, & |K| > 80\\text{ bit} \\end{cases}$$\n\n每轮循环选用 Type 1/2/3 三种轮函数之一，结合 8 个 `256 x 32` 位 S 盒及模 $2^{32}$ 加/减/异或与循环左移混合。",
    usage: "设置 `key` 与 `keyEnc`（`5`–`16` 字节）、工作模式 `mode`（`ECB`/`CBC`/`CFB`/`OFB`/`CTR`）、`iv`/`ivEnc`、`padding` 与 `outEnc`（`base64`/`hex`）即可双向加解密。",
    tips: [
      "`CAST-128` 分组仅 `8` 字节（与 DES 相同），密钥 $\\le 10$ 字节走 12 轮，$> 10$ 字节走 16 轮。",
      "老式 PGP 对称密文或 RFC 2144 测试向量常出现该算法。",
    ],
  },

  twofish: {
    what: "Twofish（AES 五强决赛候选）：Bruce Schneier 等设计的 `128` 位（`16` 字节）分组 16 轮 Feistel 密码，支持 `128`/`192`/`256` 位密钥与密钥相关 S 盒。",
    principle: "每轮对左右 64 位半块调用由密钥经 `RS` 矩阵生成的密钥相关 S 盒与 $\\mathrm{GF}(2^8)$ `MDS` 矩阵，随后通过伪阿达玛变换（PHT）在 $\\bmod 2^{32}$ 下快速混合：\n\n$$a' = (a + b) \\bmod 2^{32}, \\qquad b' = (a + 2b) \\bmod 2^{32}$$",
    usage: "输入明文或密文，配置 `key`（`16`/`24`/`32` 字节）、`keyEnc`、`mode`（`ECB`/`CBC`/`CFB`/`OFB`/`CTR`）、`iv`、`padding` 与 `outEnc`（`base64`/`hex`）。",
    tips: [
      "Twofish 的标志性设计是依赖密钥动态生成 S 盒，密钥初始化开销较大但抗静态 S 盒分析能力强。",
      "分组长度为 `16` 字节（与 AES 一致），不可与 64 位分组 `Blowfish` 混淆。",
    ],
  },

  ascon: {
    what: "Ascon-AEAD128（NIST SP 800-232）：2025 年发布的 NIST 轻量级认证加密标准，单条海绵流水线同时提供机密性与防篡改认证标签。",
    principle: "基于 320 位海绵状态 $S = S_r \\parallel S_c$（速率 $r = 128\\text{ bit}$，容量 $c = 192\\text{ bit}$），使用 128 位 `key`、`nonce` 及标准版 `IV = 0x00001000808c0001`：\n\n1. **初始化**：吸收 `key || nonce` 并执行 12 轮置换 $p^{12}$。\n2. **关联数据（AAD）与明文处理**：每 128 位分块执行 8 轮置换 $p^8$，密文分块为 $C_i = S_r \\oplus P_i$。\n3. **终结**：再混入密钥并执行 $p^{12}$，输出 `tagLen`（默认 16 字节）认证标签。",
    usage: "选择 `mode`（`encrypt`/`decrypt`），填入 16 字节 `key` 与 `nonce`（加密留空随机生成）、可选关联数据 `aad`（`text`/`hex`）及 `tagLen`；加密产出完整「密文+tag」下载字节流与无损 `hex`。",
    tips: [
      "NIST SP 800-232 标准版（2025）与早期竞赛草案 v1.2（`IV = 0x000008080c000001`）及字节序不兼容。",
      "同一 `key` 下绝对禁止复用 `nonce`，否则两条密文异或直接消除密钥流导致明文泄露。",
      "解密验证 `key`/`nonce`/`aad`/`tag` 四要素，任意一处篡改均直接报错拒绝输出。",
    ],
  },

  a52: {
    what: "A5/2 流密码：GSM 语音通信历史上的出口弱化版流密码，由 4 个非线性钟控 LFSR 组成，现已被完全攻破。",
    principle: "包含 4 个二进制线性反馈移位寄存器 $R_1(19), R_2(22), R_3(23), R_4(17)$。装载 64 位会话密钥 $K_c$ 与 22 位帧号 `frame` 后，由 $R_4$ 的三个抽头位通过布尔择多函数决定哪些寄存器移位：\n\n$$\\operatorname{maj}(x, y, z) = (x \\land y) \\oplus (x \\land z) \\oplus (y \\land z)$$\n\n每拍输出位由 $R_1, R_2, R_3$ 最高位及各寄存器内部双位与门掩码项异或生成（输出比步进延迟一拍）。",
    usage: "填入 64 位会话密钥 `key`（`16` 个 hex 字符，默认官方向量测试密钥 `00FCFFFFFFFFFFFF`）与 22 位帧号 `frame`（十进制或 `0x` 前缀，默认 `0x21`），`encode` 输出密文 `hex`，`decode` 还原明文。",
    tips: [
      "GSM 常见 128 位密钥语境下，A5/2 仅使用前 64 位（16 个 hex 字符）。",
      "A5/2 可在毫秒级被已知密文攻击实时恢复密钥，仅作流密码教学与历史对拍使用。",
    ],
  },

  trivium: {
    what: "Trivium 流密码（eSTREAM 硬件组入选）：使用 `80` 位密钥与 `80` 位 IV 初始化 `288` 位非线性反馈移位寄存器状态。",
    principle: "状态由三个总长 288 位的环状移位寄存器构成，内部通过二次项（两比特相与）在 $\\mathbb{F}_2$ 上实现非线性反馈。装载 80 位 `key` 与 80 位 `iv`（末尾三位置 `1`）后空跑 $4 \\times 288 = 1152$ 步预热，此后每拍生成 1 比特密钥流与明文异或（加解密完全对称）。\n\n本实现严格对齐特定在线工具的比特序约定（`key`/`iv` 不倒序、密钥流按 `MSB-first` 组字节）。",
    usage: "填入 `20` 个 hex 字符的 `key`（80 位）与 `20` 个 hex 字符的 `iv`（80 位），选择 `inputEnc`（`utf8`/`hex`/`base64`），`encode` 与 `decode` 对称互逆。",
    tips: [
      "由于比特装填序与 eSTREAM 官方 C 测试向量不同，若与官方 KAT 对不上属于位序口径差异，而非功能损坏。",
      "与 `Grain v1` 同为 80 位密钥流密码，但 Trivium 拥有 80 位 IV，Grain v1 为 64 位 IV。",
    ],
  },

  grainV1: {
    what: "Grain v1 流密码（eSTREAM 硬件组入选）：基于 `80` 位 LFSR、`80` 位 NFSR 与非线性滤波函数 $h$ 构造的极小硬件面积流密码。",
    principle: "结合线性反馈移位寄存器（保证周期下界）与非线性反馈移位寄存器及布尔滤波函数 $h(x)$（提供代数复杂性）。装载 80 位 `key` 与 64 位 `iv` 后先执行 `160` 拍反馈预热，随后每拍输出 1 比特密钥流在 $\\mathbb{F}_2$ 上与明文异或。\n\n本实现比特打包采用 `LSB-first` 约定以兼容对应在线工具字节流。",
    usage: "填入 `20` 个 hex 字符的 `key`（80 位）与 `16` 个 hex 字符的 `iv`（64 位），选择 `inputEnc`（`utf8`/`hex`/`base64`），执行双向加解密。",
    tips: [
      "与 `Trivium` 相比，Grain v1 使用 `64` 位（16 hex）IV 而非 80 位。",
      "因位序约定对齐特定 JS 在线站，输出字节与 eSTREAM 官方 KAT 存在位序差异。",
    ],
  },

  x25519SharedFromPub: {
    what: "X25519 共享密钥（己方私钥 + 对方公钥，RFC 7748）：基于 Curve25519 蒙哥马利梯计算 `32` 字节椭圆曲线 Diffie-Hellman 共享密钥。",
    principle: "X25519 运算于蒙哥马利曲线 $E(\\mathbb{F}_p): v^2 = u^3 + 486662 u^2 + u \\pmod{p}$（素数 $p = 2^{255} - 19$），仅使用 $u$ 坐标执行常数时间蒙哥马利梯标量乘：\n\n$$K = \\operatorname{X25519}(a, u_B) = \\operatorname{X25519}(b, u_A)$$\n\n其中标量 $a$ 按 RFC 7748 固定规则对低 3 位清零、最高有效位清零并将第 254 位置 `1`（clamping）。",
    usage: "填入己方 32 字节 `hex` 私钥 `priv` 与对方 32 字节 `hex` 公钥 `pub`，直接计算 32 字节共享密钥 $K$。",
    tips: [
      "若对方注入小阶点（如全零点）导致 $K$ 全零输出，RFC 7748 要求上层协议检查并拒绝。",
      "双方交换 `(privA, pubB)` 与 `(privB, pubA)` 计算结果应逐字节相同。",
    ],
    formulas: [
      { tex: "v^2 = u^3 + 486662 u^2 + u \\pmod{2^{255}-19}", caption: "Curve25519 蒙哥马利曲线方程" },
    ],
  },

  sm2KeyExchange: {
    what: "SM2 密钥交换（GB/T 32918.3-2016）：国密双边身份绑定椭圆曲线密钥协商协议，输出临时公钥点 $R_A, R_B$、共享会话密钥 $K$ 与密钥确认值 $S_1, S_2$。",
    principle: "协议将双方长期私钥 $d_A, d_B$、身份哈希摘要 $Z_A, Z_B$ 与各自临时密钥对 $(r_A, R_A), (r_B, R_B)$ 结合：\n\n$$t_A = (d_A + \\bar{x}_1 r_A) \\bmod n, \\qquad U = [h \\cdot t_A]\\bigl(P_B + [\\bar{x}_2] R_B\\bigr)$$\n\n其中 $\\bar{x} = 2^w + (x \\mathbin{\\&} (2^w - 1))$（$w = \\lceil (\\lceil \\log_2 n \\rceil)/2 \\rceil - 1 = 127$）。经由基于 SM3 的 `KDF` 从 $(x_U, y_U, Z_A, Z_B)$ 派生指定比特长 `klen` 的密钥 $K$，再算双向确认摘要 $S_1, S_2$。",
    usage: "填入双方私钥 `privKey`/`privKeyB`、身份标识 `ida`/`idaB`（默认国密官方样例标识）及所需密钥比特数 `klen`（默认 `128`），输出 $R_A, R_B, K, S_1, S_2$（演示模式自动生成临时随机数）。",
    tips: [
      "`ida`/`idaB` 及其字节长度 `ENTL` 共同参与计算 $Z_A, Z_B$，任意一字节偏差都会导致派生密钥 $K$ 完全不匹配。",
      "确认值 $S_1/S_2$ 用于验证对方确实持有对应长期私钥，防御中间人攻击。",
    ],
  },

  xwingEncaps: {
    what: "X-Wing 混合后量子封装（`ML-KEM-768` + `X25519`）：使用 `1216` 字节公钥封装出 `1120` 字节密文 `ct` 与 `32` 字节会话共享密钥 `ss`。",
    principle: "封装分三步执行：\n\n1. X25519 侧生成临时密钥 $ek_X$，计算临时公钥 $ct_X = \\operatorname{X25519}(ek_X, 9)$ 与共享值 $ss_X = \\operatorname{X25519}(ek_X, pk_X)$。\n2. 后量子侧执行 $\\mathrm{ML\\text{-}KEM\\text{-}768.Encaps}(pk_M) \\to (ss_M, ct_M)$。\n3. 通过带标签的 `SHA3-256` 组合器绑定输出共享密钥：\n\n$$ss = \\operatorname{SHA3\\text{-}256}(ss_M \\parallel ss_X \\parallel ct_X \\parallel pk_X \\parallel \\text{XWingLabel})$$\n\n其中 `XWingLabel` 为 6 字节 `5c2e2f2f5e5c`（ASCII `\\./` + `/^\\`），密文拼接为 $ct = ct_M \\parallel ct_X$（$1088 + 32 = 1120\\text{ B}$）。",
    usage: "输入框填入 `1216` 字节 `hex` 公钥 `pk`；`eseed` 留空时随机生成封装，或填入 `64` 字节 `hex` 种子（前 32B 给 ML-KEM、后 32B 给 X25519）精确复现标准向量。",
    tips: [
      "组合器故意省略 $ct_M$ 而显式纳入 $ct_X, pk_X$，依赖 ML-KEM-768 自身的 Fujisaki-Okamoto 绑定特性。",
      "只要 `SHA3-256` 安全且 `X25519` 与 `ML-KEM-768` 中至少一者未被攻破，会话密钥 $ss$ 即保持安全。",
      "生产环境须确保临时标量生成与封装过程严格常时间实现。",
    ],
  },

  xwingDecaps: {
    what: "X-Wing 混合后量子解封装：从 `32` 字节私钥种子 `sk` 与 `1120` 字节密文 `ct` 恢复 `32` 字节共享密钥 `ss`。",
    principle: "解封装首先调用 `expandDecapsulationKey(sk)`（经 `SHAKE256` 重扩展出 ML-KEM 私钥与 X25519 私钥，保证紧凑存储），随后切分 $ct = ct_M(1088\\text{ B}) \\parallel ct_X(32\\text{ B})$，分别解封装得 $ss_M$ 与 $ss_X = \\operatorname{X25519}(sk_X, ct_X)$，最终重算组合器：\n\n$$ss = \\operatorname{SHA3\\text{-}256}(ss_M \\parallel ss_X \\parallel ct_X \\parallel pk_X \\parallel \\text{XWingLabel})$$\n\n隐式拒绝保证密文被篡改时输出确定性伪随机错误密钥，两侧对比 $ss$ 不等即发现异常。",
    usage: "输入 `1120` 字节 `hex` 密文 `ct`，参数 `sk` 填入密钥生成档产出的 `32` 字节 `hex` 种子，输出 `32` 字节 `ss`。",
    tips: [
      "X-Wing 私钥标准表示即为 `32` 字节种子，而非 2400B/2544B 展开密钥。",
      "解封装密文被篡改时不会抛出异常（防止密文 Oracle），而是隐式返回一个错误但确定的 32 字节输出。",
    ],
  },

  xmssSign: {
    what: "XMSS 签名（RFC 8391 有状态基于哈希的后量子签名）：为 `XMSS-SHA2_10_256` 生成 `2500` 字节签名（4B `idx` + 32B `r` + 2144B `WOTS+` + 320B 认证路径）。",
    principle: "在高度 $h = 10$（最多 $2^{10} = 1024$ 次签名，Winternitz 参数 $w = 16$，链数 $\\ell = 67$）的 Merkle 树上使用索引 `idx` 签名：\n\n1. 确定性生成随机化盐 $r = \\operatorname{PRF}(\\mathrm{SK\\_PRF}, \\operatorname{toByte}(\\mathrm{idx}, 32))$。\n2. 计算随机化消息摘要 $M' = H_{\\text{msg}}(r \\parallel \\mathrm{root} \\parallel \\operatorname{toByte}(\\mathrm{idx}, 32) \\parallel M)$。\n3. 用第 `idx` 个一次性 `WOTS+` 私钥对 $M'$（含 checksum）沿 67 条哈希链推进签名，并附上从叶节点到树根的 `10` 个 32 字节兄弟认证节点。",
    usage: "输入待签消息（`text`/`hex`），填入密钥生成产出的 4 个 32B 参数（`skSeed`、`skPrf`、`pubSeed`、`root`）与当前可用索引 `idx`（`0`–`1023`）。",
    tips: [
      "**严禁重复使用同一 `idx`**：`WOTS+` 为一次性签名，同一索引签署两条不同消息将直接泄露对应私钥链。",
      "生产环境必须在输出签名之前持久化递增 `idx` 状态（RFC 8391 强制规范）。",
      "签名头 4 字节大端整数即为索引 `idx`，`2500` 字节是 `XMSS-SHA2_10_256` 的固定尺寸。",
    ],
  },

  xmssVerify: {
    what: "XMSS 验签（RFC 8391）：仅凭 `64` 字节公钥（或 `68` 字节带 OID）、消息与 `2500` 字节签名验证真伪。",
    principle: "验签无需私钥：\n\n1. 从签名读取索引 `idx` 与随机盐 $r$，重算随机化消息摘要 $M' = H_{\\text{msg}}(r \\parallel \\mathrm{root} \\parallel \\mathrm{idx} \\parallel M)$。\n2. 调用 `WOTS_pkFromSig` 将 67 个签名链元素继续哈希补完剩余步数，得到候选 `WOTS+` 公钥并经 `L-tree` 压缩为叶节点。\n3. 沿 10 层 `auth` 兄弟节点执行带索引位掩码的 `RAND_HASH` 爬升至根节点，与公钥 `root` 逐字节比对。",
    usage: "输入原始消息，在参数中填写公钥 `pk`（`64B` 或 `68B` hex）与签名 `sig`（`2500B` hex）；若长度非法或 `idx >= 1024` 直接判无效。",
    tips: [
      "XMSS 验签仅验证单条签名的数学有效性，无法检测签名方是否违规重用过同一个 `idx`。",
      "排查验签失败时重点核对消息编码（`text` vs `hex`）及公钥是否包含 4 字节 OID 前缀。",
    ],
  },

  merkleVerify: {
    what: "Merkle 包含证明验证：依据目标叶子原文与兄弟审计路径在 $O(\\log n)$ 步内重算 Merkle 树根，与声明根比对确认归属。",
    principle: "首先计算叶子哈希 $h_0 = \\operatorname{SHA256}(\\text{leaf})$（或按约定域分离前缀），随后沿证明路径数组逐层按左右方位 `side` 拼接哈希：\n\n$$h_{i+1} = \\begin{cases} \\operatorname{SHA256}(h_i \\parallel s_i), & \\text{sibling on right} \\\\ \\operatorname{SHA256}(s_i \\parallel h_i), & \\text{sibling on left} \\end{cases}$$\n\n最终根 $h_d$ 与声明根严格一致方判有效。",
    usage: "主输入框填写目标叶子原文，在 `proofJson` 粘贴由 `merkleProve` 导出的 JSON 证明对象即可验证。",
    tips: [
      "验证仅确认「叶子属于该根」，使用前必须先确保该根来自可信来源（如区块头或已签名的根承诺）。",
      "不同叶子的索引与路径必须严格匹配，错用路径必然验算失败。",
    ],
  },

  geffeGenerate: {
    what: "Geffe 组合流生成器：将三条 LFSR（$L_1, L_2, L_3$）通过多路选择布尔函数合成为一条非线性密钥流，是教学相关攻击的经典模型。",
    principle: "以 $L_2$ 的输出位作为选择器，在 $L_1$ 与 $L_3$ 之间切换输出：\n\n$$z_t = (x_{1,t} \\land x_{2,t}) \\oplus (x_{3,t} \\land \\neg x_{2,t})$$\n\n尽管输出周期可达三者周期之积，但真值表显示输出与 $L_1$（及 $L_3$）存在显著统计相关度：\n\n$$\\Pr(z_t = x_{1,t}) = \\Pr(x_{2,t}=1) + \\Pr(x_{2,t}=0)\\Pr(x_{1,t}=x_{3,t}) = \\frac{1}{2} + \\frac{1}{2}\\cdot\\frac{1}{2} = \\frac{3}{4}$$\n\n这使攻击者可在未知其余两条 LFSR 时单独相关攻破 $L_1$ 与 $L_3$。",
    usage: "填入三条 LFSR 的反馈抽头列表（1 起算，如 `1,4`）及二进制初始状态 `lfsr1Init`/`lfsr2Init`/`lfsr3Init` 与输出长度 `length`（默认 `200`）。",
    tips: [
      "$\\Pr(z = x_1) = \\Pr(z = x_3) = 3/4$（而非理想随机 $1/2$）是 Geffe 生成器遭相关攻击的致命弱点。",
      "生成的比特流可直接送入 `Geffe 攻击` 工具验证相关攻击恢复初始状态。",
    ],
    formulas: [
      { tex: "z = (x_1 \\land x_2) \\oplus (x_3 \\land \\neg x_2), \\qquad \\Pr(z = x_1) = \\Pr(z = x_3) = \\frac{3}{4}", caption: "Geffe 组合布尔函数及其 75% 相关偏差" },
    ],
  },

  hmacKeyBrute: {
    what: "HMAC 密钥爆破（小字典演示）：已知明文消息与目标 `HMAC` 值，使用内置常见弱口令/纯数字字典穷举匹配密钥。",
    principle: "依据 RFC 2104，HMAC 使用内/外填充常量 `ipad = 0x36` 与 `opad = 0x5c` 嵌套计算两次哈希：\n\n$$\\operatorname{HMAC}(K, m) = H\\bigl((K' \\oplus \\mathrm{opad}) \\parallel H((K' \\oplus \\mathrm{ipad}) \\parallel m)\\bigr)$$\n\n当密钥 $K$ 熵值过低时，已知 $(m, \\operatorname{HMAC}(K, m))$ 即可离线高速穷举候选密钥并比对结果；支持 `SM3`、`SHA-1`、`SHA-256`、`SHA-384`、`SHA-512`。",
    usage: "主输入框填入目标 `HMAC`（`hex`），参数 `message` 填被认证的消息，选择 `algo` 与 `dict`（`top1000` 或指定 `maxDigits` 的纯数字 `numeric`）。",
    tips: [
      "校验 `JWT`（`HS256`/`HS384`/`HS512`）弱密钥时，将 `header.payload` 作为 `message`、将 Base64url 签名段转为 `hex` 即可验证。",
      "本工具仅作轻量弱口令演示，高强度大字典爆破请使用专用离线 GPU 工具。",
    ],
  },

  shaLengthExtend: {
    what: "SHA 长度扩展攻击：针对 Merkle–Damgård 结构 `SHA-256`/`SHA-1` 的前缀认证构造 $H(\\mathrm{secret} \\parallel m)$，仅知摘要与原消息字节长即可伪造 $H(\\mathrm{secret} \\parallel m \\parallel \\mathrm{pad} \\parallel \\mathrm{append})$。",
    principle: "Merkle–Damgård 哈希依次压缩 512 位块更新内部链接状态。当认证方式误用前缀拼接 $T = H(\\mathrm{secret} \\parallel m)$ 时：\n\n1. 将已知摘要 $T$ 直接还原为压缩函数的初始链接状态（大端 32 位字）。\n2. 从该状态继续吸收填充后的新数据 $\\mathrm{append}$（末尾长度域设为 $|\\mathrm{secret} \\parallel m \\parallel \\mathrm{pad} \\parallel \\mathrm{append}|$ 的总比特数）。\n3. 输出的扩展消息为 $m \\parallel \\mathrm{pad}(|\\mathrm{secret}| + |m|) \\parallel \\mathrm{append}$，其摘要与服务端重算结果完全一致。",
    usage: "选择 `algo`（`sha256` 或 `sha1`），按空格分隔输入 `原始哈希 原消息总字节数 追加内容`，输出伪造后的扩展哈希及对应补位负载。",
    tips: [
      "必须知道或枚举出 `secret + m` 的准确字节长度以构造正确的 `pad` 填充块。",
      "防御方案：使用 `HMAC`（双层嵌套）、带域分离的原生海绵哈希（如 `SHA-3`/`KMAC`）或截断输出。",
    ],
  },

  flaskSessionSign: {
    what: "Flask Session 签发：给定 `payload` JSON 与密钥 `secret`，按照 `itsdangerous` 格式生成可通过服务端验签的完整 Flask Session Cookie。",
    principle: "按 Flask / `itsdangerous` 签名流程组装三段点分结构：\n\n1. JSON 序列化（`v2` 保持键顺序类似 `_CompactJSON`，`v1` 使用 Flask `TaggedJSON` 并按键排序）后转 `Base64url`（可选 `auto`/`never`/`always` zlib 压缩，压缩后前加 `.`）。\n2. 拼接大端编码的 `epoch` 时间戳段 `ts`。\n3. 依据 `derivation`（`hmac`/`django-concat`/`concat`/`none`）与 `salt`（默认 `cookie-session`）派生密钥，再算签名：\n\n```text\ncookie = [.压缩前缀]payload_b64u + \".\" + ts_b64u + \".\" + sign(derived_key, data, digest)\n```",
    usage: "主输入框填合法 `payload` JSON，必填 `secret`；按目标 Flask 版本选择 `fmt`（`v2`/`v1`）、`salt`、`derivation`、`digest`（`SHA1`/`SHA256`/`none`）与可选固定时间戳 `ts`。",
    tips: [
      "当通过源码泄露或弱口令爆破获得 `SECRET_KEY` 时，可用本工具直接改写 `admin`/`role` 字段重签会话。",
      "旧版 Flask（`< 2.3`）默认采用 `v1` 键排序及 `TaggedJSON` 特殊类型标记，格式选错会导致服务端校验失败。",
    ],
  },

  flaskSessionVerify: {
    what: "Flask Session 验签：使用给定 `secret` 重算 HMAC 并常数时间比对，同步校验签名真伪、签发时间戳与 `maxAge` 过期状态。",
    principle: "遵循与服务端一致的校验逻辑：拆解 Cookie 的载荷、时间戳与签名三段，按配置的 `salt`/`derivation`/`digest` 派生密钥并重算 HMAC，采用常数时间比较防止时序侧信道；若指定 `maxAge`（秒），进一步核对当前时间与签发时间戳之差是否越界。",
    usage: "主输入粘贴完整 Flask Session Cookie，填写 `secret`（必填）与可选 `maxAge`，按目标服务端配置调整 `salt`、`derivation` 与 `digest`。",
    tips: [
      "若提示签名不合法，九成原因在于 `salt`、`derivation` 或 `digest` 参数与服务端配置不匹配（报告会并排输出期望值与实际值方便排查）。",
      "若服务端校验 `maxAge` 过期，已知密钥时可使用 `flaskSessionSign` 指定更新的时间戳重签。",
    ],
  },

  x509Parse: {
    what: "X.509 证书解析（ITU-T X.509 / RFC 5280）：将 PEM 或 DER hex 证书完整拆解为版本号、序列号、签发者、主体、有效期、公钥参数、扩展项与签名值。",
    principle: "X.509 证书由三段 ASN.1 DER 结构组成：\n\n```text\nCertificate ::= SEQUENCE {\n  tbsCertificate     TBSCertificate,      -- 版本[0]、序列号、签名算法、Issuer/Validity/Subject/SPKI、扩展\n  signatureAlgorithm AlgorithmIdentifier, -- 必须与 tbsCertificate.signature 一致\n  signatureValue     BIT STRING\n}\n```\n\n解析器按编码顺序（对齐 `openssl x509 -text`）展示 DN 与 RFC 4514 串、还原 RSA 模数指数或 EC 曲线公钥，并校验外层与内层 `AlgorithmIdentifier` 一致性（RFC 5280 §4.1.2.3）。",
    usage: "粘贴 PEM 或 DER `hex` 证书，可选 `output`（`report`/`publicKeyPem`/`publicKeyDerHex`）、多证书链 `bundleMode` 及过期判断基准时间 `at`。",
    tips: [
      "常见取证隐藏位置包括 `Subject` 扩展字段、`SAN`（Subject Alternative Name）、自定义 OID 扩展以及十六进制序列号。",
      "`Issuer == Subject` 通常代表自签名根证书或伪造自签证书。",
      "若外层 `signatureAlgorithm` 与内层声明不一致，属于典型的「双算法证书」结构异常信号。",
    ],
  },

  crlParse: {
    what: "X.509 CRL 吊销列表解析（RFC 5280 §5.1）：解析 CA 发布的证书吊销列表，列出签发者、更新窗口、`cRLNumber` 及每条被吊销证书序列号与吊销时间。",
    principle: "CRL 采用与 X.509 证书镜像的 ASN.1 DER 封装：\n\n```text\nCertificateList ::= SEQUENCE {\n  tbsCertList        TBSCertList,         -- 版本 v2、签发者、thisUpdate/nextUpdate、revokedCertificates、扩展\n  signatureAlgorithm AlgorithmIdentifier,\n  signatureValue     BIT STRING\n}\n```\n\n工具完整提取每条吊销记录的原始十六进制及十进制序列号、吊销原因与日期，并依据 `thisUpdate`/`nextUpdate` 判定当前列表是否过期。",
    usage: "粘贴 `BEGIN X509 CRL` 格式的 PEM 内容直接运行（无额外参数），输出结构化解析报告以对拍 `openssl crl -text`。",
    tips: [
      "校验证书状态需联合检查：签名链有效性（`x509Parse`）-> 证书有效期 -> 是否出现在最新未过期的 CRL 中。",
      "注意检查 `cRLNumber` 单调序号与 `nextUpdate` 更新窗口，避免拿过期的历史 CRL 误判证书未吊销。",
    ],
  },

  pgpEncryptAndSign: {
    what: "PGP 加密并签名（OpenPGP RFC 4880）：使用接收方公钥 `pubKey` 加密消息，同时用发送方私钥 `signPriv` 内嵌数字签名，生成 `PGP MESSAGE`。",
    principle: "遵循 OpenPGP 先签名后压缩加密协议：首先用己方私钥对明文生成签名包，随后使用随机生成的对称会话密钥一同加密封装，再以接收方公钥加密会话密钥，输出标准 ASCII Armor 块，确保只有对应私钥持有者可解密并同时验证发送者身份。",
    usage: "主输入框填待发送明文，参数填入接收方公钥块 `pubKey`、己方私钥块 `signPriv` 与私钥口令 `signPass`（若无口令可留空）。",
    tips: [
      "签名被包裹在加密负载内部，无解密私钥的第三方无法窥探签名者信息。",
      "密钥角色切勿填反：加密必须填**对方公钥**，签名必须填**己方私钥**；接收端配套使用 `pgpDecryptAndVerify`。",
    ],
  },

  pgpDecryptAndVerify: {
    what: "PGP 解密并验签：使用己方私钥 `privKey` 解密 `PGP MESSAGE`，并可选用发送方公钥 `pubKey` 对内嵌签名进行真实性核验。",
    principle: "调用 OpenPGP 解密引擎解开对称会话包还原明文，同时检索内嵌签名子包；若提供了签名方公钥 `pubKey` 则输出明确的 `verified` 验签结论，未提供公钥时严格标注「未验证」，绝不将仅解密成功伪报为签名可信。",
    usage: "主输入框粘贴 ASCII Armor `PGP MESSAGE`，参数填入己方私钥 `privKey`、口令 `passphrase`（可空）及签名者公钥 `pubKey`（可空）。",
    tips: [
      "解密成功但签名校验失败表明密文或签名可能遭到篡改或使用了错误的公钥。",
      "若仅需解密不含签名或无需验签的密文，可使用通用 `pgpDecrypt`。",
    ],
  },

  pgpParseKey: {
    what: "PGP 密钥解析（RFC 4880）：解析 OpenPGP 公钥或私钥 ASCII Armor 块，列出 User ID、主钥与所有子钥的 KeyID、算法、创建时间、能力标志及完整指纹。",
    principle: "OpenPGP 密钥块由主钥包（Primary Key，通常负责认证与签名）、User ID 包、自签名包及若干子钥包（Subkey，通常负责加密）顺序拼装而成。工具解析全部包头字段并依据算法族推断公钥能力（如 `EdDSA` -> 签名、`ECDH` -> 加密、`RSA` -> 签名/加密），区分公钥与含秘密材料的私钥块。",
    usage: "在主输入框或参数 `armored` 粘贴 `BEGIN PGP PUBLIC/PRIVATE KEY BLOCK` 内容，输出完整密钥结构摘要。",
    tips: [
      "40 位十六进制完整指纹（Fingerprint）才是防碰撞的身份唯一凭据，短 8 位 `KeyID` 存在碰撞风险不可单独信任。",
      "私钥块内天然包含完整公钥参数，可直接解析用于核对通信方指纹。",
    ],
  },

  sigVerify: {
    what: "统一验签入口：自动分诊 `JWT`/`JWS`、`OpenPGP`、`OpenSSH SSHSIG`、`X.509` 证书链与 `CMS`/`PKCS#7` 格式并路由至对应底层验签实现，输出标准化状态结论。",
    principle: "按确定性格式嗅探顺序执行分诊与路由（未知格式显式报错，绝不盲猜）：\n\n1. `JWT/JWS`（三段 Base64url 点分；五段 `JWE` 显式拒绝）-> `jwtVerify`。\n2. `PGP` Armor（`SIGNED MESSAGE` / `SIGNATURE`）-> `pgpVerify`。\n3. `SSHSIG` Armor/二进制 -> `sshsigVerify`。\n4. `X.509` PEM/DER 证书链 -> `x509Verify`。\n5. `CMS/PKCS#7` DER -> `cmsVerify`。\n\n输出严格分层为 `PASS`（验证通过且满足信任条件）、`FAIL`（验签失败）、`UNVERIFIED`（缺少密钥/原文/信任锚）与 `BLOCKED`。",
    usage: "主输入框贴入待验证令牌、签名或证书，按目标协议选填 `key`/`secret`/`content`/`certs`/`anchor`/`at`/`leaf`/`requireSignedAttrs`/`namespace` 参数。",
    tips: [
      "`JWT` 当前仅路由已支持的 `HS256`/`HS384`/`HS512`/`RS256`/`ES256`，其他 `alg` 会显式拒绝。",
      "`X.509` 未提供信任锚 `anchor` 时仅检查链结构，结论为 `UNVERIFIED`/`UNTRUSTED`。",
      "`PGP`/`CMS`/`SSHSIG` 分离签名必须在 `content` 参数提供原始被签消息；`SSHSIG` 的 `namespace`（默认 `file`）须与签发时严格一致。",
    ],
  },

  base58: {
    what: "Base58 编码/解码：去掉易混淆字符 `0`/`O`/`I`/`l` 的 `58` 进制大整数编码（默认 Bitcoin 字符表，无校验和）。",
    principle: "将完整输入字节序列 $B = (b_0, b_1, \\dots, b_{n-1})$ 视为大端无符号整数：\n\n$$N = \\sum_{i=0}^{n-1} b_i \\cdot 256^{n-1-i}$$\n\n反复计算 $N \\bmod 58$ 与 $\\lfloor N / 58 \\rfloor$ 映射至 58 字符表，最后将输入前导的每一个 `0x00` 字节逐一对应为字表第 0 号字符（Bitcoin 表为 `1`）。纯 Base58 不包含校验字节，切勿与 `Base58Check` 混淆。",
    usage: "选择字表 `alphabet`（`bitcoin`/`flickr`/`ripple`/`custom`），自定义字表在 `dict` 填写 58 个不重复字符；勾选 `removeNonAlphabet` 可在解码时忽略表外分隔符。",
    tips: [
      "编码不是加密；Bitcoin、Flickr 与 Ripple 的 58 字符表排列顺序不同，解码时必须一致。",
      "纯 Base58 末尾不带双 SHA-256 校验码；比特币地址与 WIF 私钥需使用 `base58check`。",
    ],
  },

  base62: {
    what: "Base62 编码/解码：仅使用 `0-9A-Za-z` 62 个安全字母数字字符的大整数进制编码，不含任何符号与补位符 `=`。",
    principle: "把输入字节串视作大端无符号整数 $N$，反复对 $62$ 取余查表并逆序输出。其理论空间膨胀率约为\n\n$$\\frac{\\log 256}{\\log 62} = \\frac{8}{\\log_2 62} \\approx 1.343$$\n\n前导 `0x00` 字节按码表第 0 号字符（`0`）保留以保证无损往返。",
    usage: "粘贴文本执行 `encode` 或粘贴纯字母数字串执行 `decode`；如需修改映射顺序可在 `dict` 传入自定义 62 字符字表。",
    tips: [
      "若密文全由 `0-9A-Za-z` 组成、不含 `+/=` 且长度无固定 4 字节对齐约束，可优先排查 Base62。",
      "因无补位符且采用全串大整数转换，单个字符改动会影响整段解码结果。",
    ],
  },

  base91: {
    what: "BasE91 编码/解码：使用 `91` 个可打印 ASCII 字符的高密度二进制-文本编码，平均膨胀率仅约 `23%`（优于 Base64 的 `33%` 和 Base85 的 `25%`）。",
    principle: "利用 $91^2 = 8281 > 2^{13} = 8192$ 的数学性质，采用 `13`/`14` 位动态比特缓冲器编码：\n\n1. 当蓄积比特的低 13 位数值 $v > 88$ 时，仅消耗 13 位（因 $88 + 8192 = 8280 < 91^2$ 仍可由两位 91 进制表示）；否则消耗 14 位读取更多数据。\n2. 每次输出两位 91 进制字符：低位索引 $v \\bmod 91$、高位索引 $\\lfloor v / 91 \\rfloor$。\n3. 理论最优膨胀率可达 $\\frac{14}{\\log_2 91^2} \\dots$ 约 $16/13 \\approx 1.23$。",
    usage: "粘贴文本执行 `encode` 或粘贴含大量标点的密文执行 `decode`；支持在 `dict` 参数替换自定义 91 字符码表。",
    tips: [
      "默认码表包含 `!#$%&()*+,./:;<=>?@[]^_`{|}~\"` 等大量标点但刻意剔除了 `-`、'\\' 与单引号。",
      "由于编码使用变长 13/14 位窗，部分工具若误按固定 13 位实现会导致尾部解码错位。",
    ],
  },

  radix64: {
    what: "Radix64 (crypt)：使用 `./0-9A-Za-z`（或 `./A-Za-z0-9`）字表的无 `=` 补位 6-bit 位打包编码，常见于 Unix `crypt` 口令片段。",
    principle: "每 3 字节（$24$ 位）拆分为 $4$ 组 6-bit 整数（范围 $0$–$63$），每组查表输出 1 个字符；末尾不足 6 位时补零直接输出字符，不附加 `=` 填充符号。",
    usage: "输入文本选择 `encode` 编码或 `decode` 解码（无额外参数）。",
    tips: [
      "该算子仅完成纯粹的 6-bit 字表打包，不等同于完整的 Unix `$1$`/`$6$` `crypt` 哈希格式，也不是带头尾与 CRC24 的 OpenPGP ASCII Armor。",
      "字符集包含 `.` 与 `/` 而不含 `+`，是快速区分于标准 Base64 的特征。",
    ],
  },

  base2048: {
    what: "Base2048（qntm 规范）：每 `11` 比特映射为一个安全的 Unicode 码点，面向按字符数计费的短文本传输通道。",
    principle: "因 $2^{11} = 2048$，编码器从输入字节流每次读取 `11` 比特整数（$0 \\le v < 2048$）映射到 2048 个预选无歧义 Unicode 字符之一；当末尾剩余 $1\\text{--}10$ 比特不足 11 位时，切入独立的尾组码点表（如针对 1–3 bit 的补位专用块）以无歧义还原原始字节边界。",
    usage: "直接输入原始文本进行 `encode`，或粘贴 Base2048 字符进行 `decode`（无额外参数）。",
    tips: [
      "11 比特对齐使每字符携带 $1.375$ 字节数据，在推文或短信等限制字符数的通道比 Base64 更省字符。",
      "与 `Base65536` 的字表及 16-bit 分组规则完全不同，切勿混用。",
    ],
  },

  base65536: {
    what: "Base65536（qntm v2 规范）：每 `2` 字节映射为 `1` 个安全 Unicode 码点（$2^{16} = 65536$），奇数尾字节使用专用尾组区块。",
    principle: "每次消费输入流的 16 比特（2 字节无符号整数 $v \\in [0, 65535]$）映射至精心筛选的跨平面安全 Unicode 码点；若总字节数为奇数，最后一个字节 $b \\in [0, 255]$ 单独映射到专用的 256 码点单字节尾区。本工具使用 `v2` 标准字表。",
    usage: "直接粘贴数据执行 `encode` 或粘贴 Unicode 密文执行 `decode`。",
    tips: [
      "密文包含辅助平面（SMP/SIP 等 `> U+FFFF`）字符，按 JavaScript UTF-16 `code unit` 手工切片会拆坏代理对。",
      "`Base65536` 每字符承载 `2` 字节，远高于 `Base2048` 的 `11` 比特。",
    ],
  },

  ecoji: {
    what: "Ecoji v1（Keith Turner）：将每 `5` 字节数据映射为 `4` 个 Emoji 表情字符（每表情承载 `10` 比特，$2^{10} = 1024$），尾组采用咖啡等专用填充 Emoji。",
    principle: "基于等式 $5 \\times 8\\text{ bit} = 40\\text{ bit} = 4 \\times 10\\text{ bit}$，Ecoji v1 按每 5 字节一组切分为 4 个 10-bit 索引（$0$–$1023$）查 Emoji 表；当末组不足 5 字节（1–4 字节）时，依据字节余数填入特定尾填充表情字符以无损还原字节长度。",
    usage: "输入明文或表情串进行双向编解码；本实现遵循 `Ecoji v1` 规范。",
    tips: [
      "Ecoji 并非「1 字节对应 1 个表情」（那是 `Base100`），而是 **5 字节对应 4 个表情**。",
      "Ecoji v2 调整了字表与尾组规则，与 v1 互不兼容。",
    ],
  },

  base64steg: {
    what: "Base64 隐写（Padding Bits Steganography）：利用多行标准 Base64 编码末尾 `=` 或 `==` 补位前废弃的冗余比特位隐藏秘密消息。",
    principle: "Base64 将每 3 字节编码为 4 个 6-bit 字符。当原始行字节数非 3 的倍数时末尾产生未使用比特：\n\n1. 余 1 字节（8 bit）占 2 个 Base64 字符（12 bit）加 `==`，留下 $12 - 8 = 4$ 个空闲比特。\n2. 余 2 字节（16 bit）占 3 个 Base64 字符（18 bit）加 `=`，留下 $18 - 16 = 2$ 个空闲比特。\n\n本工具 `encode` 自动生成确定性多行载体承载比特流；`decode` 提取每行冗余比特拼回秘密字节（而非解码普通 Base64 明文）。",
    usage: "输入秘密文本点击 `encode` 生成隐写多行 Base64；粘贴多行 Base64 文本点击 `decode` 提取隐藏比特流。",
    tips: [
      "对隐写 Base64 文本直接跑普通 Base64 解码只能看到表面的无害载体行，隐藏信息全在冗余位中。",
      "若遇到每行末尾都不带 `=` 的密文，则该行无法携带 Base64 padding 隐写比特。",
    ],
  },

  base32steg: {
    what: "Base32 隐写：利用多行 Base32 字符串末尾 `=` 补位前的未使用低比特位隐藏秘密数据。",
    principle: "Base32 将每 5 字节（40 bit）映射为 8 个 5-bit 字符。当每行编码 2 字节（16 bit）时，输出 4 个 Base32 字符（20 bit）加 `====`，由此留下 $20 - 16 = 4$ 个冗余比特可供隐写；同理其他非 5 倍数尾行按 $(5k - 8m)$ 产生 1–4 比特冗余空间。编码器自动生成 2 字节载体行，解码器逐行抽取冗余比特还原秘密消息。",
    usage: "直接输入秘密信息执行 `encode` 或粘贴多行 Base32 文本执行 `decode`。",
    tips: [
      "属 Base 隐写独立算法，切勿与普通 Base32 或 `base64steg` 混用。",
      "普通 Base32 解码器会自动忽略这些冗余低位，必须用专用提取工具读取。",
    ],
  },

  base64dict: {
    what: "自定义字典 Base64：将标准 Base64 编码输出的 64 个字母表字符按自定义 64 字符替换表 `key` 一一置换，常用于逆向与自定义通信协议。",
    principle: "本质是两步串联：**标准 Base64 编码 + 单表字符替换**。即先将数据按 RFC 4648 编码为含 `A-Za-z0-9+/` 与 `=` 的串，再将前 64 个字符逐一替换为 `key` 中对应下标的字符（`=` 保持不变）。",
    usage: "在参数 `key` 中填入 64 个不重复字符（默认标准 Base64 顺序 `ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/`），执行双向编解码。",
    tips: [
      "尽管名称含自定义字典，但底层并非凯撒位移，必须保持字符顺序与原程序完全一致。",
      "逆向二进制程序时，通常可在 `.rodata`/常量区找到打乱后的 64 字节码表字符串。",
    ],
  },

  multilineBase64: {
    what: "多行 Base64（MIME 折行格式）：按指定行宽 `lineLen`（默认 RFC 2045 的 `76` 字符）将 Base64 编码结果自动折行，解码时自动合并多行空白。",
    principle: "在标准 Base64 编码输出的基础上，每经过 `lineLen` 个输出字符插入一次换行符（便于邮件 MIME 传输与 PEM 块展示）；解码前先剔除换行与空白字符再执行标准 Base64 还原。",
    usage: "输入文本选择 `encode` 并设置折行宽度 `lineLen`（默认 `76`），或直接粘贴多行 Base64 文本点击 `decode`。",
    tips: [
      "本工具只做纯折行与合行格式化，**不读取**每行末尾的隐写冗余位（隐写请用 `base64steg`），也不含压缩层。",
    ],
  },

  base64decompress: {
    what: "Base64 + Zlib（编码并压缩 / 解压并解码）：实现 `UTF-8 -> zlib deflate -> Base64` 编码及严格逆序解码，常用于紧凑文本传输或配置文件载荷。",
    principle: "数据流按如下三段串联与逆序还原：\n\n```text\nencode: 明文 (UTF-8) -> zlib 压缩 (RFC 1950) -> 标准 Base64\ndecode: Base64 解码 -> zlib 解压 (inflate)  -> UTF-8 文本\n```",
    usage: "默认示例方向为 `decode`（直接粘贴 `eJz...` 开头的 Base64 字符串还原明文）；`encode` 方向可将长文本先压缩再转 Base64。",
    tips: [
      "不同 zlib 压缩库/压缩级别生成的合法压缩流字节可能略有差异，但解压还原后的明文必须逐字节一致。",
      "特征识别：`zlib` 默认头字节 `0x78 0x9C`（或 `0x78 0x01`/`0x78 0xDA`）经 Base64 编码后常以 `eJz`、`eJw` 或 `eNo` 开头。",
      "不适用于裸 `raw deflate` 或带 `1F 8B` 头的 `gzip` 封装。",
    ],
  },

  dxBase64: {
    what: "DXBase64：将数据进行 `raw deflate` 压缩后与随机 `salt` 循环异或，并附加 `CRC16` 校验与特征封装的高混淆自定义编码。",
    principle: "封装层包含随机生成的混淆 `salt`、原始数据经 `raw deflate` 压缩后的载荷、循环 XOR 掩码以及用于结构完整性检验的 `CRC16` 字段。无用户密码参数，每次编码因随机 `salt` 不同而产生不同字面串，但解码结果确定一致。",
    usage: "直接传入数据选择 `encode` 编码或 `decode` 解码（无额外参数）。",
    tips: [
      "DXBase64 是固定构造的混淆编码，无用户密钥且 `CRC16` 仅作校验和，绝不提供抗攻击保密性或防篡改认证。",
      "由于引入随机 `salt`，同一明文多次编码字面输出不同属于正常预期。",
    ],
  },
  base85b: {
    what: "Base85(b)（RFC 1924 字典 / Python `b85encode` 口径）：任意字节长度均可编解码的 85 进制文本编码（区别于仅限 16 字节或 4 倍数长度的 IPv6 档）。",
    principle: "因 $85^5 = 4{,}437{,}053{,}125 > 2^{32} = 4{,}294{,}967{,}296$，每 `4` 字节可被视作大端 32 位无符号整数 $N$，拆分为 `5` 个 85 进制数字并按 RFC 1924 85 字符表输出；末尾不足 4 字节时补零编码后截去尾部对应数量字符（1 字节 -> 2 字符，2 -> 3，3 -> 4）。解码时对不足 5 字符的尾组补 `~` 凑齐 5 位再按原补齐量截断字节。支持 `dict` 传入 $\\ge 85$ 字符的自定义码表。",
    usage: "编码可输入任意长度文本或字节；解码贴入 Base85(b) 字符串；需定制字表时在 `dict` 参数填写至少 `85` 个字符。",
    tips: [
      "与 Ascii85（使用 `<~ ... ~>` 包裹及 `z` 压缩全零组）不同，Base85(b) 既无包裹符也不做全零压缩。",
      "与 Python 标准库 `base64.b85encode` / `base64.b85decode` 结果完全一致。",
      "末尾残组长度为 `2`、`3`、`4` 个字符属于正常尾编码规则，并非截断损坏。",
      "码表包含 `!#$%&()*+-;<=>?@^_`{|}~` 等特殊符号，在 shell 中传递时注意引号转义。",
    ],
  },

  base85ipv6: {
    what: "Base85 (RFC 1924 IPv6)：RFC 1924 定义的 `85` 进制紧凑编码，最初用于将 `128` 位 IPv6 地址表示为 `20` 个可打印 ASCII 字符。",
    principle: "RFC 1924 §5 将 `16` 字节（128 位）IPv6 地址整段视作单个 128 位大端大整数 $N$，反复对 $85$ 取余并逆序输出。由于\n\n$$85^5 \\ne 2^{32}, \\qquad 85^{20} > 2^{128}$$\n\n全串 128 位大整数除法与 4 字节分组 Base85 并不等价，两者不可混用；官方示例 16 字节恰好产生 `20` 字符输出。解码端对 5 的倍数长度同时兼容历史分块形态。",
    usage: "解码直接粘贴 Base85 文本；编码输入需为 `16` 字节（如 16 字符或 32 位 `hex` 的字节形式），支持自定义 85 字符码表。",
    tips: [
      "RFC 1924 本身为 1996 年 4 月 1 日的愚人节 RFC 提案，密码题中常作为冷门 Base85 变体出现。",
      "其字符集顺序为 `0-9A-Za-z!#$%&()*+-;<=>?@^_`{|}~`，与 `Z85` 及 `Ascii85` 均不同。",
    ],
  },

  porta: {
    what: "Porta 密码：一种具有严格自反性的多表替换古典密码，使用同一密钥对密文再运行一次即可还原明文。",
    principle: "将 `26` 个英文字母划分为前后两半（$A\\text{--}M$ 与 $N\\text{--}Z$），密钥字母两两共享一张表（`A`/`B` 同表、`C`/`D` 同表……共 13 张表，表号 $k = \\lfloor (\\mathrm{ord}(\\text{key}_i) - 65) / 2 \\rfloor \\in \\{0,\\dots,12\\}$）。第 $k$ 张表将前半部分字母 $x \\in [0, 12]$ 与后半部分字母相互对换：\n\n$$E_k(x) = \\begin{cases} 13 + (x + k) \\bmod 13, & 0 \\le x < 13 \\\\ (x - 13 - k) \\bmod 13, & 13 \\le x < 26 \\end{cases}$$\n\n因 $E_k(E_k(x)) = x$，加密与解密完全等价。",
    usage: "在 `key` 填入字母密钥（默认 `FORTIFICATION`），非字母字符原样保留；由于自反性，`encode` 与 `decode` 使用完全相同的操作。",
    tips: [
      "密钥字母成对等价（如密钥 `A` 与 `B`、`C` 与 `D` 产生完全相同的密文），密钥表总计 13 档。",
      "若不确定加解密方向，用相同 `key` 再执行一次即可验证。",
    ],
  },

  nihilist: {
    what: "Nihilist 虚无党密码（键控 Polybius 方阵层）：使用关键词打乱 `5 x 5` Polybius 方阵（`I`/`J` 合并），将字母映射为两位坐标数字。",
    principle: "先用去重关键词 `key` 填充 $5 \\times 5$ 字母方阵（$I/J$ 合并共 25 格），每个字母由其所在行列下标 $(r, c) \\in \\{1,\\dots,5\\}^2$ 唯一编码为两位数 $10r + c$（范围 `11`–`55`）。本算子实现方阵坐标映射层，标准完整虚无党密码还会再对坐标流逐位叠加关键词坐标。",
    usage: "填写关键词 `key`（默认 `KEY`），`encode` 将字母转为两位坐标数字串，`decode` 将两位坐标数字还原为字母。",
    tips: [
      "密文由成对出现、每位均在 `1`–`5` 的数字组成（如 `31 15 54`）时，优先排查 `Polybius` 或 `Nihilist`。",
      "若数字中出现 `6`–`9` 或 `0`，则极可能叠加了第二重数字密钥相加（完整虚无党体制），需先减去数字密钥再还原方阵。",
    ],
  },

  trifid: {
    what: "Trifid 三分密码：Bifid 密码的三维推广，利用 `3 x 3 x 3` 立方体将每个字符映射为三维坐标并按周期打乱重组。",
    principle: "由 `27` 字符密钥表构建 $3 \\times 3 \\times 3$ 立方体，每个字符对应坐标 $(z, r, c) \\in \\{1, 2, 3\\}^3$。按 `period`（默认 `5`）将明文分块，块内先横向写下所有层坐标 $z$、行坐标 $r$、列坐标 $c$，再按行顺序每 3 个数字重新拼回三维坐标查表输出密文：\n\n```text\n明文块 (len=p):  z1 z2 ... zp\n                 r1 r2 ... rp  -> 横向读每3位 (z1,z2,z3)... -> 密文块\n                 c1 c2 ... cp\n```",
    usage: "填写恰好 `27` 个不重复字符的密钥 `key`（通常为 26 字母 + `.` 或 `+`）与分组周期 `period`（默认 `5`），执行双向加解密。",
    tips: [
      "密钥必须恰好为 **`27` 个字符**（26 个字母外加 1 个补位符号），长度不符会导致坐标表缺失。",
      "当 `period` 设为明文全长时扩散最强；`Bifid` 对应 $5 \\times 5$ 二维方阵，而 `Trifid` 对应 $3 \\times 3 \\times 3$ 三维立方体。",
    ],
  },

  adfgx: {
    what: "ADFGX 密码（一战德军野战密码）：结合 `5 x 5` Polybius 分数化方阵与关键词列换位，密文仅包含 `A`/`D`/`F`/`G`/`X` 五个字母。",
    principle: "加密分两阶段执行：\n\n1. **分数化**：使用 `25` 字母方阵 `table`（`J` 并入 `I`），行列各以 `A D F G X` 标号，每个明文字母转换为 `2` 个标记字母，密文长度翻倍。\n2. **列换位**：将上述双字母序列按行填入宽度为 `|key|` 的矩阵，再依 `key` 字母表升序逐列读出（选取 `ADFGX` 是因其在摩斯电码中听辨差异大）。",
    usage: "填入 25 字母方阵 `table`（默认标准顺序 `ABCDEFGHIKLMNOPQRSTUVWXYZ`）与列换位密钥 `key`（默认 `BATTLE`），执行双向编解码。",
    tips: [
      "密文只由 `A`、`D`、`F`、`G`、`X` 五种字母组成且长度为偶数时，高度指向 ADFGX；若含 `V`（`6 x 6` 含数字），则为 `ADFGVX`。",
      "破译需同时还原列换位顺序与 25 格方阵替换表，通常依赖已知明文或重放同密钥多条密文统计。",
    ],
  },

  foursquare: {
    what: "FourSquare 四方密码：由两张标准明文方阵与两张 `25` 字母密钥方阵排成 2×2 田字阵，对明文按双字母对进行非自反替换。",
    principle: "田字左上与右下为标准 `5 x 5` 字母表（不含 `J`），右上为 `key1`、左下为 `key2`。加密双字母 `(p1, p2)` 时，在左上角定位 `p1 = (r1, c1)`、右下角定位 `p2 = (r2, c2)`，取交叉角密文方阵字母 `key1[r1][c2]` 与 `key2[r2][c1]` 输出。",
    usage: "填入两个 25 字母密钥表 `key1`、`key2`（不含 `J`），输入文本进行双向编解码；明文若为奇数长度自动末尾补 `X`。",
    tips: [
      "因使用两张独立密钥方阵且明密文方阵分离，Four-square 对双字母频率分析的抗性明显强于 Playfair。",
      "密文长度恒为偶数，且字母全为大写。",
    ],
  },

  foursquarekw: {
    what: "Four-square 四方（Keyword 版）：直接传入两个英文关键词 `key1`/`key2` 自动构造密文方阵，支持 `I/J` 合并与省略 `Q` 两种 25 字母表约定。",
    principle: "对 `key1` 与 `key2` 去重后按标准剩余字母表填满右上与左下 `5 x 5` 密文方阵，左上与右下采用对应规范的标准明文方阵，按田字矩形对角交叉规则实现双字母替换（同 `foursquare`）。",
    usage: "填写关键词 `key1`、`key2`，并在 `alphabet` 选择 `ij`（I/J 合并去 J）或 `noq`（省略 Q），执行双向编解码。",
    tips: [
      "复现部分百科或标准示例（如使用字母 `J` 的明文例）时，需将 `alphabet` 切换为 `noq`（省略 `Q`）。",
      "明文长度为奇数时自动在末尾补充填充字母 `X`。",
    ],
  },

  twosquare: {
    what: "Two-square 双方密码（Double Playfair）：使用两张由关键词生成的 `5 x 5` 方阵横排或纵排摆放，执行严格自反的双字母替换。",
    principle: "两张关键词方阵支持 `vertical`（上下纵排）与 `horizontal`（左右横排）两种布局：\n\n1. **纵排**：明文 `(a, b)` 分别定位上方阵 `(r1, c1)` 与下方阵 `(r2, c2)`；若同列（`c1 == c2`）则原样保留，否则取交叉格 `top[r1][c2]` 与 `bottom[r2][c1]`。\n2. **横排**：分别在左/右方阵定位；若同行（`r1 == r2`）则原样保留，否则取交叉格。\n\n因为交叉矩形对称，加密与解密为同一个自反函数。",
    usage: "填入关键词 `key1`、`key2`，选择排列方向 `orientation`（`vertical`/`horizontal`）与 `alphabet`（`ij`/`noq`），双向使用同一变换。",
    tips: [
      "自反性质：同一组参数对密文再加密一次即还原原文。",
      "纵排同列或横排同行的双字母对会原样透传输出，是 Two-square 的固有特征。",
    ],
  },

  yuanYin: {
    what: "元音密码：将 5 个元音字母 `a/e/i/o/u` 编码为单数字 `1`–`5`，辅音字母按所在元音组与位序编码为两位数字。",
    principle: "建立如下固定数字映射表（元音单数字，辅音两位数字 `组号+顺位`）：\n\n```text\na=1 (b=11, c=12, d=13)   e=2 (f=21, g=22, h=23)\ni=3 (j=31..n=35)         o=4 (p=41..t=45)\nu=5 (v=51..z=55)\n```",
    usage: "编码方向将字母转为由 `sep`（默认空格）分隔的数字序列；解码方向自动识别空格、逗号或点分隔的数字串还原字母。",
    tips: [
      "若密文由 `1`–`5` 开头的一位或两位数整齐排列组成，可优先排查元音密码。",
      "解码时单数字 `1`–`5` 直接对应元音 `a/e/i/o/u`，两位数首位 `1`–`5` 指示其所属元音区间。",
    ],
  },

  pizzini: {
    what: "Pizzini 密码：一种固定的字母到数字单表替换花式变体，将 `A`–`Z` 依次映射为 `4`–`29`。",
    principle: "对于大写英文字母 $c \\in [\\text{'A'}, \\text{'Z'}]$，计算从 `4` 起的线性偏移：\n\n$$f(c) = \\mathrm{ord}(c) - \\mathrm{ord}(\\text{'A'}) + 4 \\in \\{4, 5, \\dots, 29\\}$$\n\n解码时依据值域 $[4, 29]$ 对数字流切分并逆向查表还原字母（$c = \\mathrm{chr}(v - 4 + 65)$）。",
    usage: "无需额外参数，`encode` 将 `A`–`Z` 转为数字串，`decode` 将数字串还原回大写字母。",
    tips: [
      "发现纯数字密文且子块值域集中落在 `4`–`29` 之间（含大量十几、二十几的两位数）时，可排查 Pizzini 密码。",
    ],
  },

  gematria: {
    what: "Gematria 数值密码：将字母映射为古典数字序列并可选输出词总和 $\\Sigma$，内置 English Ordinal、Pythagorean 数字根、Reverse、希伯来与希腊等 6 套体系。",
    principle: "依据所选 `mode` 执行逐字母映射并可选累计词和 $\\Sigma = \\sum v_i$：\n\n1. `ordinal`：$A=1, \\dots, Z=26$；`reverse`：$A=26, \\dots, Z=1$；`simple6`：$\\mathrm{Ordinal} \\times 6$（$A=6, \\dots, Z=156$）。\n2. `reduction`（Pythagorean 数字根）：$v(k) = 1 + ((k - 1) \\bmod 9) \\in [1, 9]$。\n3. `hebrew`（Mispar Hechrachi $\\aleph=1\\dots\\Omega=400$）与 `greek`（Isopsephy $\\alpha=1\\dots\\omega=800$）。\n\n一一映射体系严格可逆；数字根为多对一映射，解码时给出 `(a|j|s)` 形式的多候选集。",
    usage: "选择体系 `mode` 与是否附加整词总和 `showTotal`（默认 `true`）；编码输出空格分隔单字值、`/` 分隔单词及行尾 `Σ=`；解码还原字母或候选集。",
    tips: [
      "宗教文本、数字谜题或字母求和线索常涉及 Gematria。",
      "`reduction` 模式信息有损，解码无法确定唯一字母，会输出全部同根候选字母组。",
    ],
  },

  routeCipher: {
    what: "曲路密码（Route Cipher）：将明文按行填入 `cols` 列矩阵后按蛇形（`snake`）或垂直（`vertical`）路径逐列读出的换位密码。",
    principle: "将长度为 `L` 的文本按行写入 `R x C` 网格（`C = cols`，网格索引 `grid[r][c] = text[r * cols + c]`），随后按列读取：\n\n1. `snake`（垂直蛇形/耕牛转行法）：偶数列（`0, 2, 4...`）自上而下读，奇数列自下而上折返读。\n2. `vertical`（垂直）：所有列统一自上而下读。\n\n保留全部字符（包括空格、标点与汉字），`encode` 与 `decode` 严格 100% 可逆。",
    usage: "设置矩阵列数 `cols`（默认 `5`）与路由方向 `route`（`snake` 或 `vertical`），执行双向换位编解码。",
    tips: [
      "若密文字符频次与明文完全一致且题面暗示「矩阵」「蛇形」「路由」，可枚举 `cols` 尝试曲路密码。",
      "当 `cols = 1` 时读出顺序与原文完全相同，无任何置乱效果。",
    ],
  },

  asciiRadix: {
    what: "字符 <-> 进制 ASCII：按字节值将文本在二进制（8 位）、八进制（3 位）、十进制（3 位）或十六进制（2 位）之间定宽双向转换。",
    principle: "将输入转为 UTF-8 字节后逐字节 $b \\in [0, 255]$ 格式化为基数 $r \\in \\{2, 8, 10, 16\\}$ 的定宽串（最小定宽为 $\\lceil \\log_r 256 \\rceil$ 位，如二进制 `8` 位、八/十进制 `3` 位、十六进制 `2` 位，7-bit ASCII 可选 `bits=7`），支持按位反序 `bitReverse`、按位取反 `invert` 及有符号解释 `signed`。",
    usage: "选择 `base`（`2`/`8`/`10`/`16`）、`bits`（`8`/`7`）、分隔符 `delimiter`（默认 `Auto`）与字符码模式 `charcodeMode`，执行双向转换。",
    tips: [
      "等宽定长且空格分隔的 `0`/`1`（8 位一组）或 `0`–`7`（3 位一组）数字串是经典进制 ASCII 特征。",
      "包含中文或 Emoji 时按 UTF-8 多字节逐字节编码，解码可完整恢复。",
    ],
  },

  separationAscii: {
    what: "数字串分割 ASCII：对不含任何分隔符的长连续数字串，分别在十/十六/八/二进制下按可打印 ASCII 区间贪婪切分并还原文本。",
    principle: "从左至右扫描无分隔数字串，累计数字直到落入可打印 ASCII 范围（`32`–`126`）即切分输出对应字符；同时在 `10`、`16`、`8`、`2` 四种基数下尝试，仅输出能够完整消费全部字符而不留残余的方案。",
    usage: "直接粘贴无空格分隔的连续数字串运行（无参数），查看各可行基数下的切分解码结果。",
    tips: [
      "由于贪婪切分在两位数（如 `65`–`99`）与三位数（`100`–`126`）之间可能产生局部歧义，建议同时检查输出列出的多种基数结果。",
    ],
  },

  splitHex: {
    what: "Hex N 位分割：去除空白后将长串十六进制按 `2`（字节）、`4`（半字/16-bit）或 `8`（字/32-bit）个字符步长切片，方便观察结构边界。",
    principle: "每 `2` 个 hex 字符对应 `1` 字节（8 bit），`4` 个字符对应 `2` 字节（16 bit），`8` 个字符对应 `4` 字节（32 bit）。自动剥离原串空白后按选定宽度或同时列出多种常见分组。",
    usage: "粘贴长串十六进制字符串，参数 `size` 可选 `default`（同时输出 2/4/8 分组）或指定 `2`/`3`/`4`/`8`。",
    tips: [
      "查看二进制指令流、IP/端口或 32 位魔数结构时，4/8 位分组能快速对齐字边界。",
    ],
  },

  standardCode: {
    what: "字符集互转：将同一段文本编码为多种字符集（`UTF-8`、`UTF-16`、`GBK`、`Big5` 等）十六进制，或用多种字符集批量试解同一段十六进制。",
    principle: "输入为文本时输出各支持字符集的 `hex` 编码（受浏览器 `TextEncoder` 约束，非 UTF-8 编码标注说明）；输入为 `hex` 时并行调用 `TextDecoder` 对多种字符集解码，并标记是否包含替代符 `U+FFFD` 以快速识别正确编码。",
    usage: "直接传入文本或 `hex` 串运行（无额外参数），对比多字符集输出。",
    tips: [
      "遇到中文或日韩文乱码且保留了原始字节 `hex` 时，直接运行本工具挑选不含 `U+FFFD` 且语义通顺的一行即可。",
    ],
  },

  upc: {
    what: "UPC-A 校验位（北美 12 位商品条码）：计算 11 位主体数字的第 12 位校验位，或检验完整 12 位 UPC-A 条码是否合法。",
    principle: "设前 11 位数字为 $d_1, d_2, \\dots, d_{11}$（从左起 1 索引），奇数位权重 `3`、偶数位权重 `1`，第 12 位校验位 $d_{12}$ 满足模 10 同余：\n\n$$d_{12} = \\left(10 - \\left(3\\sum_{i \\in \\{1,3,\\dots,11\\}} d_i + \\sum_{i \\in \\{2,4,\\dots,10\\}} d_i\\right) \\bmod 10\\right) \\bmod 10$$",
    usage: "`encode` 输入 `11` 位数字主体生成完整 `12` 位 UPC-A 条码；`decode` 输入 `12` 位条码校验其有效性。",
    tips: [
      "UPC-A 在左侧补 `1` 个前导 `0` 即可视为 `13` 位 `EAN-13` 条码，两者奇偶位权重正好相反（UPC 奇位×3，EAN 偶位×3）。",
    ],
  },

  bitPlaneExtract: {
    what: "位平面提取：从输入数据每个字节抽取指定的第 $k$ 个比特位（`k = 0` 为最低位 LSB，`k = 7` 为最高位 MSB）并拼接为比特流。",
    principle: "对字节流中每个字节 $b_i \\in [0, 255]$ 提取单比特：\n\n$$\\mathrm{bit}_k(b_i) = (b_i \\gg k) \\mathbin{\\&} 1 \\quad (k \\in \\{0, 1, \\dots, 7\\})$$\n\n默认 `plane=all` 一次性输出全部 8 个位平面的比特串；因为仅抽取 1 个比特丢弃其余 7 位，属于有损单向提取。",
    usage: "选择位平面 `plane`（`all` 或 `0`–`7`），输入数据运行得到对应比特串。",
    tips: [
      "纯 ASCII 文本的最高位 `bit 7`（MSB）恒为 `0`；若第 7 位平面出现非零比特，可能嵌入了隐藏标志位或非 ASCII 数据。",
      "图像像素数据的最低位平面 `bit 0`（LSB）常用于排查隐写载荷。",
    ],
  },

  byteReverse: {
    what: "整串字节倒序（File Reverse）：将整个字节流、字符流或行序列首尾完全翻转，常用于还原整体倒序存储的文件。",
    principle: "区别于按 2/4/8 字节分组调换端序的 `byteSwap`，本算子对长度为 `n` 的序列执行全局镜像翻转 `B'[i] = B[n - 1 - i]`，属于严格自反操作（再执行一次还原）。",
    usage: "选择输入模式 `mode`（`text` 或 `hex`）与翻转粒度 `by`（`byte`/`character`/`line`），在 `text`/`hex` 之间或自反 `hex` 间双向翻转。",
    tips: [
      "当十六进制文件末尾出现倒置的文件头魔数（如末尾为 `474E5089`，恰好是 PNG 魔数 `89504E47` 的倒序）时，直接用 `mode=hex` 整串倒序即可还原完整文件。",
    ],
  },

  randomSeed: {
    what: "随机种子生成：调用密码学安全伪随机数生成器（CSPRNG `crypto.getRandomValues`）生成高熵随机字节序列，用于密钥、IV、Salt 或 Nonce。",
    principle: "底层直接向操作系统/浏览器密码学安全熵源请求指定长度的均匀随机字节，绝不使用可被状态恢复攻击预测的 `Math.random()`，随后按选定编码格式格式化输出。",
    usage: "设置字节长度 `length`（`1`–`4096`，默认 `16`）、编码 `format`（`hex`/`base64`）与输出形式 `outputAs`（`default`/`Hex`/`Integer`/`Byte array`/`Raw`），忽略主输入框内容。",
    tips: [
      "生成对称密钥、IV 或防重放 Nonce 时优先选用 `16` 字节（128 位）或 `32` 字节（256 位）。",
    ],
  },

  uuidParse: {
    what: "UUID 解析（RFC 4122 / RFC 9562）：拆解 `128` 位 UUID 的版本号与变体标志，并提取 `v1`/`v6` 的高精度时间戳和 MAC 地址以及 `v7` 的 Unix 毫秒时间。",
    principle: "UUID 为 `128` 位（32 个十六进制字符，标准 `8-4-4-4-12` 格式），第 13 个 hex 字符高 4 位指示版本，第 17 个 hex 字符高位指示变体：\n\n```text\ntime_low(32) - time_mid(16) - time_hi_and_version(16) - clock_seq(16) - node(48)\n```\n\n1. `v1`：含自 `1582-10-15` 起的 60 位 `100 ns` 时间戳与 48 位网卡 MAC 地址。\n2. `v3`/`v5`：基于命名空间 + 名称的 MD5/SHA-1 摘要（单向不可逆）。\n3. `v4`：密码学随机生成。\n4. `v7`：前 48 位直接编码 Unix 毫秒级时间戳。",
    usage: "输入带或不带连字符 `-` 的 32 位十六进制 UUID 字符串直接运行（无额外参数）。",
    tips: [
      "`UUID v1` 会明文泄露生成精确时间与设备 MAC 地址，取证中常用于溯源或预测同批次生成的相邻 UUID。",
      "直接观察第三段首字符即可一眼识别版本号（如 `xxxxxxxx-xxxx-4xxx-...` 为 `v4`）。",
    ],
  },

  generateUuid: {
    what: "生成 UUID（RFC 9562）：按标准生成 `v1`、`v3`、`v4`、`v5`、`v6` 或 `v7` 版本的通用唯一标识符。",
    principle: "依据选定版本构造 128 位字段并强制写入对应版本位（`0100` 等）与 RFC 变体位（`10xx`）：`v1`/`v6` 基于当前 100ns 时间戳与时钟序列，`v4` 基于 CSPRNG，`v7` 基于 Unix 毫秒时间，`v3`/`v5` 对 `namespace || name` 分别计算 MD5 或 SHA-1 确定性摘要。",
    usage: "在 `version` 选择目标版本（默认 `v4`）；当选择 `v3` 或 `v5` 时必须在 `namespace` 填入合法的 UUID 命名空间并在主输入框填写名称，其余版本忽略输入。",
    tips: [
      "`v3`/`v5` 具有确定性：相同 `namespace` 与名称永远产生完全相同的 UUID。",
      "普通随机 ID 推荐 `v4`，按时间顺序可索引场景推荐 `v7`。",
    ],
  },

  pipNumerals: {
    what: "点数记数（骰面 / 骨牌）：将数字在传统数字串与 Unicode 骰面符号（`⚀`–`⚅`）或多米诺骨牌符号（`🀱`–`🁫` 等）之间双向转换。",
    principle: "基于 Unicode 标准官方字符名称映射：\n\n1. `dice`（骰面）：`U+2680`–`U+2685`（`DIE FACE-1` 到 `DIE FACE-6`）逐位对应数字 `1`–`6`；不含 `0` 及 `7`–`9`。\n2. `domino`（多米诺骨牌）：每块表示有序或无序两半点数 $(a, b) \\in \\{0,\\dots,6\\}^2$（注意 Unicode 含横向 `U+1F031` 起与竖向 `U+1F063` 起，区分带方向的牌面并排除背面 `U+1F030`/`U+1F062`，每组 `28` 个不重复无序对组合 $\\binom{7+1}{2}=28$ 或定向全排列），每位取 `0`–`6`。",
    usage: "在 `system` 选择 `dice` 或 `domino`，骨牌模式再选朝向 `orientation`（`horizontal`/`vertical`），输入数字串编码或粘贴符号串解码；空白、逗号、斜杠与竖线等分隔符透传。",
    tips: [
      "骰面档遇到 `0` 或 `7`–`9` 会显式报错；骨牌档输入奇数位数字或包含 `7`–`9` 同样报错。",
      "解码骨牌时需注意朝向 `horizontal` 与 `vertical` 不可选反。",
    ],
  },

  countingRods: {
    what: "算筹数字（《孙子算经》）：使用 Unicode 算筹区块（`U+1D360`–`U+1D371`）与汉字零 `〇`（`U+3007`），遵循「一纵十横，百立千僵」按位交替表示十进制非负整数。",
    principle: "对于十进制整数 $\\sum_{k=0}^{m} d_k 10^k$（从右往左个位为 $k=0$），为防止相邻算筹混淆，相邻数位交替使用纵式（`𝍠`–`𝍨`）与横式（`𝍩`–`𝍱`）：\n\n$$\\text{第 } k \\text{ 位} \\implies \\begin{cases} \\text{纵式 (U+1D360..1D368)}, & k \\text{ 为偶数 (个/百/万...)} \\\\ \\text{横式 (U+1D369..1D371)}, & k \\text{ 为奇数 (十/千/十万...)} \\end{cases}$$\n\n数字 `0` 记作 `〇`（`U+3007`）；例如 `231` 编码为纵2-横3-纵1（`𝍡𝍫𝍠`）。",
    usage: "输入十进制非负整数（空格分隔可同时编码多个）或粘贴算筹符号串解码（解码兼容横纵混排与 `〇`）；不支持负数与小数。",
    tips: [
      "识别特征：字符串仅由 `𝍠`–`𝍱` 与 `〇` 构成，最高位的纵/横形态可直接反推位数奇偶。",
      "算筹数字与西方童子军木棍暗号无关，切勿混淆。",
    ],
  },

  freqDist: {
    what: "字符频率分布：统计文本中各字符出现的绝对次数与相对占比，并按频次降序排列，是破解古典单表替换密码的第一步。",
    principle: "设文本总长为 $N$，字符 $c$ 出现次数为 $n_c$，则其相对频率为 $p_c = n_c / N$。单表替换密码不改变字母频率分布，因此密文中最高频字母往往对应目标语言的高频字母（英文明文中 `E`、`T`、`A`、`O` 占比最高）。",
    usage: "粘贴待分析密文，设置显示前 `top` 项（默认 `20`）、大小写处理 `caseMode`（`keep`/`upper`/`lower`/`toUpper`/`toLower`）与升序开关 `asc`。",
    tips: [
      "短于 `50`–`100` 字符的密文样本统计波动极大，频率排序仅作参考，不可盲从。",
    ],
  },

  wordFreq: {
    what: "词频统计：按空白与标点边界切分单词并计数，按出现频次降序输出高频词汇。",
    principle: "先按词边界正则表达式切分独立单词，再累加哈希表计数并降序排序。高频功能词（如英文 `the`/`and`/`of`）可验证明文语言猜测，而异常高频的专有词汇或标签常提示密钥或分隔标记。",
    usage: "输入文本并设置显示上限 `top`（默认 `20`），输出词频统计表。",
    tips: [
      "对比字符频次 `freqDist` 与词频 `wordFreq` 有助于判断密文是否保留了原始空格与分词结构。",
    ],
  },

  debruijn: {
    what: "De Bruijn 序列：构造「任意长度 $n$ 的连续子串均互不相同」的循环序列，广泛用于二进制漏洞利用中精确定位缓冲区溢出覆盖返回地址的字节偏移。",
    principle: "对于大小为 $k$ 的字母表与阶数 $n$，De Bruijn 序列 $B(k, n)$ 的总长度为 $k^n$（本工具常取 4 字节子串匹配 `EIP`/`RIP` 宽度）。由于序列中每个长度为 $n$ 的子串仅出现恰好一次，拿到程序崩溃时寄存器中的 4/8 字节即可在 $O(1)$ 或线性时间内反查出精确偏移字节数。",
    usage: "设置需生成的序列长度 `len`（默认 `200`）生成循环序列作为溢出测试载荷；亦可在工具内或配合偏移查询定位覆盖位置。",
    tips: [
      "功能等价于 `pwntools` 中的 `cyclic` 模式串生成。",
      "若在崩溃报告中读出的是小端序十六进制寄存器值（如 `0x61616164`），记得先按小端转为对应 ASCII 字节后再反查偏移。",
    ],
  },

  extractHashes: {
    what: "提取哈希串：使用正则表达式从日志、源码、配置文件或内存转储文本中批量抽取疑似十六进制哈希串（`32`–`128` 个 hex 字符）。",
    principle: "常见标准摘要以固定长度十六进制表示（MD5 `32`、SHA-1 `40`、SHA-224 `56`、SHA-256 `64`、SHA-384 `96`、SHA-512 `128` 字符）。工具按词边界匹配上述长度段的纯十六进制串并去重归类。",
    usage: "直接粘贴大段混合文本或转储日志（无额外参数），输出提取出的所有候选哈希串列表。",
    tips: [
      "提取出候选列表后，可继续送入 `hashTypeIdentify` 判别类型或结合字典爆破恢复原口令。",
    ],
  },

  alternatingCaps: {
    what: "交替大小写（SpongeBob / Mocking Case）：按字符索引奇偶性将字母交替转换为大写与小写。",
    principle: "遍历文本中每个英文字母，按指定起始状态 `startUpper`（默认 `false` 即小写起头）逐位翻转大小写，非字母字符保持不变或按约定索引步进；仅改变显示形态，统一转回全小写/大写即可消除混淆。",
    usage: "输入文本，勾选 `startUpper` 控制首字母是否大写，输出交替大小写文本。",
    tips: [
      "如在题面中看到无意义的大小写交替文本，先统一 `toLowerCase` 或检查大小写序列是否隐藏了二进制隐写（`caseBitStego`）。",
    ],
  },

  vigenereAuto: {
    what: "维吉尼亚全自动破解：无需密钥和密钥长度，自动完成密钥长度估计、分列频率拟合与明文恢复（支持多语言及 Beaufort/Variant/Autokey 变体）。",
    principle: "破解流水线分三步执行：\n\n1. 依据重合指数（Index of Coincidence）评估最可能的密钥长度 $L$：\n\n$$\\mathrm{IC} = \\frac{\\sum_{i=0}^{25} f_i (f_i - 1)}{N(N - 1)}$$\n\n2. 将密文按模 $L$ 划分为 $L$ 个子序列，对每一列穷举 26 个凯撒移位，用卡方统计量最小化匹配目标语言标准字母频率：\n\n$$\\chi^2 = \\sum_{i=0}^{25} \\frac{(O_i - E_i)^2}{E_i}$$\n\n3. 拼合各列最优位移得候选密钥并解密输出。",
    usage: "输入足够长的多表密文，可选设定 `minKeyLen`/`maxKeyLen`、`keyLen`（`0` 为自动）、语言 `lang`、变体 `variant`（`classic`/`beaufort`/`variant`/`autokey`）、已知明文片段 `crib` 与输出候选数 `top`。",
    tips: [
      "若结果接近可读但每隔几个字符出现乱码，通常是因为估计出的 `L` 是真实密钥长的倍数或约数，可手动指定 `keyLen` 微调。",
      "知道部分明文前缀（如 `flag`）时填入 `crib` 可大幅提高短密文命中率。",
    ],
    formulas: [
      { tex: "\\mathrm{IC} = \\frac{\\sum_{i=0}^{25} f_i(f_i-1)}{N(N-1)}, \\qquad \\chi^2 = \\sum_{i=0}^{25} \\frac{(O_i - E_i)^2}{E_i}", caption: "重合指数（定密钥长）与卡方统计（定单列偏移）" },
    ],
  },

  playfairCrack: {
    what: "Playfair 爬山破解：使用模拟退火与英语四元组（4-gram）语言模型自动搜索 `5 x 5` Playfair 密钥方阵并还原明文。",
    principle: "将 `25` 字母方阵（`I`/`J` 合并）作为状态空间，随机施加两字母交换、整行/整列交换、方阵翻转或转置等邻域扰动，以明文四元组对数似然得分 $S = \\sum \\log P(g_4)$ 为目标函数执行模拟退火，逐步逃离局部极值逼近真实密钥方阵。",
    usage: "粘贴 Playfair 密文（建议长度 $\\ge 100$ 字母），调整搜索迭代次数 `iterations`（默认 `9000`），输出恢复的方阵与对应明文。",
    tips: [
      "Playfair 解密结果中的 `J` 会显示为 `I`，且原明文叠字间插入的填充字符 `X` 会保留在明文中。",
      "由于退火具有随机性，短密文一次未出可读结果时可调高 `iterations` 或重新运行。",
    ],
  },

  freqAnalysis: {
    what: "频率分析（n-gram）：统计单字母（1-gram）、双字母（2-gram）与三字母（3-gram）的频次分布并绘制 ASCII 条形图。",
    principle: "自然语言具有高度稳定的统计冗余：标准英文中单字母 `E` 占约 `12.7%`（其次 `T`/`A`/`O`/`I`/`N`），双字母 `TH`/`HE`/`IN` 与三字母 `THE`/`AND`/`ING` 居首。相比之下，理想均匀随机分布或充分混洗的多表替换密文中每个字母频率接近 $1/26 \\approx 3.85\\%$。",
    usage: "粘贴密文文本，选择统计粒度 `mode`（`all`/`mono`/`di`/`tri`）与每类展示上限 `top`（默认 `20`），输出频次表与 ASCII 条形图。",
    tips: [
      "密文少于 100 字母时单字母排行常有波动，应结合双字母（如最高频大概率对应 `TH`）与三字母交叉判断。",
      "若频率分布趋于平坦（接近 $1/26$），说明密文很可能采用了维吉尼亚等多表密码或现代分组加密。",
    ],
  },

  kasiskiTest: {
    what: "Kasiski 检验：扫描密文中重复出现的子串并计算其位置间距，通过公因子分析推断多表替换密码（如维吉尼亚）的密钥长度。",
    principle: "在周期为 $L$ 的多表密码中，若相同的明文片段恰好落入相同的密钥相位周期，则必然产生相同的密文片段。设重复出现位置之差分别为 $\\Delta_1, \\Delta_2, \\dots$，则真实密钥长度 $L$ 极大概率满足\n\n$$L \\mid \\gcd(\\Delta_1, \\Delta_2, \\dots)$$\n\n统计各间距的因数频次排序即可锁定候选密钥长。",
    usage: "输入密文文本，设置最小匹配串长 `minLen`（默认 `3`）与最大候选密钥长 `maxKeyLen`（默认 `20`），输出重复片段间距及公因子得分排行。",
    tips: [
      "偶发巧合重复会引入小因子噪声，建议与 `icAnalysis`（重合指数分析）结果交叉验证。",
    ],
  },

  subCipherSolver: {
    what: "单表替换自动求解：无需密钥，利用迭代局部搜索（爬山算法）与多语言四元组对数概率自动破译 26 字母单表替换密文。",
    principle: "在 `26!` 置换空间内以英语/多语种 4-gram 对数概率和 $\\sum \\log P(g_4)$ 作为适应度函数，通过多次随机重启（`restarts`）与双字母对换爬山搜索（收敛后施加随机扰动跳出局部最优），自动恢复明密文映射表。",
    usage: "粘贴单表替换密文，按需调整 `iterations`（默认 `10000`）、`restarts`（默认 `5`）、`seed` 与语言 `lang`；若已知部分对应关系（如 `XH=TH`），填入 `known` 锁定映射可大幅提高准确率。",
    tips: [
      "输入中的数字、空格与标点会自动保留，仅对字母求解映射。",
      "密文较短时若卡在局部最优，优先利用 `known` 锚定已知单词（如 `the` 或 `flag` 前缀）或增加 `restarts`。",
    ],
  },

  plausibaer: {
    what: "坐标公式求解（Plausibär）：针对含未知数字字母变量的地理坐标模板，在变量候选域内结合约束公式枚举所有组合，过滤非法经纬度并导出合法十进制坐标。",
    principle: "解析模板中除方向字母 `N`/`S`/`E`/`W` 外的单字母变量，通过无 `eval` 安全表达式引擎按算术公式（支持 `+ - * / %` 与括号）求值并代回模板，筛选满足地理定义域约束的结果：\n\n$$0^\\circ \\le \\text{lat} \\le 90^\\circ, \\qquad 0^\\circ \\le \\text{lon} \\le 180^\\circ, \\qquad 0 \\le \\text{minutes} < 60$$",
    usage: "主输入框填坐标模板（如 `N 48 1x.234 E 008 3y.567`），在 `candidates` 填变量候选值（如 `x=2,3;y=1,2`，留空默认每变量枚举 `0`–`9`），`formulas` 填中间算式（如 `z=x+3`），`limit` 限制最大组合数（默认 `20000`）。",
    tips: [
      "坐标模板须严格遵循 `N/S 度 分` 与 `E/W 度 分` 格式，度与分之间以空格分隔。",
      "工具仅按经纬度合法域过滤并去重，不会替你判定地理点位是否在陆地或目标区域，需结合地图链接人工核验。",
    ],
  },

  xorNumberAdd: {
    what: "字符串异或数字+1 穷举：按字符位置递增密钥对文本执行 $\\text{out}[k] = \\mathrm{chr}(\\mathrm{ord}(\\text{txt}[k]) \\oplus (k + i))$，穷举起始偏移 $i \\in [0, N]$。",
    principle: "不同于固定单字节密钥的统一 XOR，本算子对应密钥随字符下标 $k$ 线性递增的逐字符变换：\n\n$$\\text{out}[k] = \\mathrm{chr}\\bigl(\\mathrm{ord}(\\text{txt}[k]) \\oplus (k + i)\\bigr)$$\n\n穷举每个起始偏移 $i$ 并逐行输出结果，便于人工直接扫出明文。",
    usage: "输入待解密字符串，在 `number` 设置起始偏移 $i$ 的穷举上限（默认 `256`），输出 `0`..`number` 共 $N+1$ 行候选结果。",
    tips: [
      "当密文呈现「越往后越偏移/常规单字节 XOR 爆破失败」特征时，优先排查位置递增异或。",
      "`number` 设得过大容易刷屏，建议先保持默认 `256`。",
    ],
  },

  spiralMatrix: {
    what: "螺旋矩阵读取：将打散写入 `N x M` 矩形网格的字符串按顺时针或逆时针螺旋轨迹读取还原，并支持反向将明文按螺旋序填入网格。",
    principle: "给定 `R x C` 二维字符网格，从左上角 `(0, 0)` 出发按边界收缩螺旋遍历：\n\n1. `cw`（顺时针）：依次按 `右 -> 下 -> 左 -> 上` 沿四条收缩边界采集字符。\n2. `ccw`（逆时针）：依次按 `下 -> 右 -> 上 -> 左` 采集字符。\n\n`decode` 从矩阵读出文本，`encode` 将文本按螺旋序写入矩阵。",
    usage: "`decode` 时粘贴多行矩阵文本（或单行文本配 `cols` 列数），选择旋转方向 `dir`（`cw`/`ccw`）；`encode` 时填入明文，`cols=0` 自动选取近似方阵宽度。",
    tips: [
      "单行输入进行解码时，必须明确指定 `cols` 才能还原网格宽高。",
      "若读出结果首尾混乱，尝试切换 `cw` 与 `ccw` 方向或调整列数 `cols`。",
    ],
  },

  hexRange: {
    what: "Hex 区间提取：从输入字节流中截取 `[start, end)`（或从 `start` 起 `length` 字节）子区间，并同步以十六进制、十进制、八进制、二进制、ASCII 与 UTF-8 多格式对照展示。",
    principle: "对输入数据解码为原始字节数组后执行区间切片，将同一段字节以多种整数端序/基数和字符集并排呈现，辅助快速判别协议头字段或嵌套载荷的真实含义。",
    usage: "选择输入编码 `inputEnc` 与截取模式 `mode`（`range` 指定起止偏移 `start`/`end`，`take` 指定 `start` 与 `length`），可选 `applyToEachLine` 与输出格式 `takeFormat`。",
    tips: [
      "先通过字节视图或十六进制转储锁定可疑字段偏移，再用本工具精确截取比对。",
    ],
  },

  hexStats: {
    what: "字节分布统计：统计输入中 `0`–`255` 全部 256 种字节值的频次分布、可打印字节占比及香农熵（Shannon Entropy），快速分辨明文、编码与加密/压缩数据。",
    principle: "统计每种字节 $i \\in [0, 255]$ 的出现概率 $p_i = n_i / N$，计算以比特/字节为单位的香农熵：\n\n$$H = -\\sum_{i=0}^{255} p_i \\log_2 p_i \\in [0, 8]\\text{ bits/byte}$$\n\n同时按可打印/控制/高位三桶统计占比，并给出频率 Top-N 字节柱状图与滑动窗口局部熵曲线。",
    usage: "输入文本或二进制数据（`inputEnc` 可选 `auto`/`hex`/`base64`/`utf8`），设置滑动窗口大小 `window`（默认 `256`）及直方图/曲线开关 `showCurve`/`showHist`。",
    tips: [
      "熵值 $H \\approx 7.9\\text{--}8.0$ 且分布均匀通常表示数据经过强加密或高压缩（如 `AES`、`zlib`、`7z`）。",
      "若某一固定字节（如 `0x20` 或某 XOR 单字节密钥）异常突起，常提示未加密填充或单字节 XOR 掩码痕迹。",
    ],
    formulas: [
      { tex: "H = -\\sum_{i=0}^{255} p_i \\log_2 p_i \\quad (0 \\le H \\le 8\\text{ bits/byte})", caption: "字节级香农信息熵" },
    ],
  },

  diffTool: {
    what: "差异对比（Diff）：对两段文本或二进制文件执行逐字节（`byte`）或逐行（`line`）比对，精确高亮插入、删除与替换差异区间。",
    principle: "当两段输入长度一致且选择字节模式时走线性逐字节快速比对；长度不等或按行比对时，采用最长公共子序列（LCS）动态规划对齐两段序列并输出带上下文窗口的差异区块。",
    usage: "主输入填数据 A，参数 `textB` 填数据 B，选择比较模式 `mode`（`byte`/`line`）、`inputEnc` 与上下文行数 `context`（默认 `0`）。",
    tips: [
      "遇到「两张看似相同的图片」或「两个几乎相同的固件/文本」时，逐字节 diff 往往能直接定位隐藏修改点。",
    ],
  },

  btcAddressIdent: {
    what: "比特币地址识别：识别比特币地址所属格式（`P2PKH`、`P2SH`、`SegWit`、`Taproot`）、主网/测试网归属，并验证其内置校验和是否有效。",
    principle: "依据地址前缀、版本字节与校验算法分别判定与校验：\n\n```text\n1...   -> P2PKH   (Base58Check: 版本字节 + 20B Hash160 + 双 SHA-256 前4B校验)\n3...   -> P2SH    (Base58Check: 同上)\nbc1q.. -> SegWit  (Bech32 v0, BCH 校验和)\nbc1p.. -> Taproot (Bech32m v1, 修正常数 BCH 校验和)\n```",
    usage: "直接粘贴待识别比特币地址运行（无参数），输出地址类型、网络标识与校验结论。",
    tips: [
      "若地址校验失败，常见原因是抄录错漏单个字符，或题目故意隐藏修改了末位校验码。",
    ],
  },

  ethAddressIdent: {
    what: "以太坊地址识别：识别 `0x` 开头的 `40` 位十六进制（`20` 字节）以太坊地址，并依据 `EIP-55` 混合大小写校验规则验证真伪或输出标准校验格式。",
    principle: "EIP-55 通过对全小写 `40` 位 hex 地址（不含 `0x`）计算 `Keccak-256` 哈希（注意并非 NIST `SHA3-256`）来编码校验位：若哈希对应第 `i` 个半字节值 `>= 8`，则原地址第 `i` 个字母必须大写，否则小写。",
    usage: "粘贴 `0x` 开头的以太坊地址运行（无参数），验证现有大小写并输出规范的 EIP-55 校验地址。",
    tips: [
      "全小写或全大写地址虽然格式合法但缺乏 `EIP-55` 防抄错保护；只有混合大小写地址才能通过哈希位验证完整性。",
      "注意 EIP-55 使用原始 `Keccak-256`（`0x01` 填充）而非 FIPS 202 `SHA3-256`（`0x06` 填充）。",
    ],
  },

  protobufParse: {
    what: "Protobuf Wire 解析：在没有 `.proto` schema 定义的情况下盲解 Google Protocol Buffers 二进制流，提取字段号、`wireType` 及值并递归探测嵌套消息。",
    principle: "Protobuf 线格式中每个字段由 Varint 标签头 `(fieldNumber << 3) | wireType` 引导，支持四种核心线型：\n\n```text\nwireType 0 : Varint           (变长整数: int32/int64/bool/enum)\nwireType 1 : 64-bit           (fixed64/sfixed64/double)\nwireType 2 : Length-delimited (字符串/bytes/嵌套 message/packed repeated)\nwireType 5 : 32-bit           (fixed32/sfixed32/float)\n```\n\n对 `wireType=2` 负载会自动尝试作为嵌套 Protobuf 消息与 UTF-8 字符串递归解析。",
    usage: "传入 Protobuf 二进制的 `hex` 或 `base64`（`inputEnc` 默认 `auto`），直接输出字段树。",
    tips: [
      "`gRPC` 抓包或移动端配置持久化常见 Protobuf；若某 `wireType=2` 字段能被完整无错地二次拆出合法标签序列，多半为嵌套子消息。",
    ],
  },

  msgpackParse: {
    what: "MessagePack 解析：将紧凑的二进制 MessagePack 载荷反序列化为可读 JSON 结构树。",
    principle: "MessagePack 利用单字节格式前缀（format byte）同时标识数据类型与紧凑长度：\n\n```text\n0x00..0x7f : 正定点数 0..127        | 0xe0..0xff : 负定点数 -32..-1\n0xa0..0xbf : 短字符串 fixstr        | 0xc4..0xc6 : 二进制 bin\n0x90..0x9f : 短数组 fixarray        | 0x80..0x8f : 短映射 fixmap\n```",
    usage: "粘贴 MessagePack 字节的 `hex` 或 `base64`（`inputEnc` 默认 `auto`），输出反序列化后的可读结构。",
    tips: [
      "遇到包含大量 `0xa?`、`0x8?`、`0x9?` 前缀字节的紧凑二进制数据时，优先考虑 MessagePack。",
    ],
  },
  cborParse: {
    what: "CBOR 解析（RFC 8949）：解析物联网、COSE 与 WebAuthn 协议广泛使用的简洁二进制对象表示（Concise Binary Object Representation）。",
    principle: "CBOR 数据项以单字节头部起头：高 3 位为 `major type`，低 5 位为附加信息（`0`–`23` 直接内联、`24`–`27` 后续 `1/2/4/8` 字节、`31` 为不定长标志，需配合 `0xff` break 码结束）：\n\n```text\nmajor 0: 无符号整数 | major 1: 负整数 | major 2: 字节串 | major 3: UTF-8 串\nmajor 4: 数组       | major 5: 映射表 | major 6: 语义标签 | major 7: 简单值/浮点\n```\n\n本解析器完整支持不定长容器与半精度（IEEE 754 binary16）浮点数解码。",
    usage: "粘贴 CBOR 载荷的 `hex` 或 `base64`（`inputEnc` 默认 `auto`），输出递归还原的数据树结构。",
    tips: [
      "`WebAuthn`/`FIDO2` 凭证与 `COSE` 签名对象均使用 CBOR 封装（常见 `major type 5` 映射表开头如 `0xa?`/`0xbf`）。",
    ],
  },

  bsonParse: {
    what: "BSON 文档解析：将 MongoDB 使用的二进制 JSON（Binary JSON）载荷还原为带类型注释的结构化文档。",
    principle: "BSON 文档以 `4` 字节小端 `int32` 总长度起头、以 `0x00` 结束，内部由若干 `type_byte + cstring_key + value` 元素序列构成：\n\n```text\n[int32 total_len] + (type_1B | key_UTF8 + 0x00 | payload) ... + [0x00]\n常见类型码: 0x02 string | 0x07 ObjectId(12B) | 0x09 UTC datetime | 0x10 int32 | 0x12 int64\n```",
    usage: "传入 BSON 二进制的 `hex` 或 `base64`（`inputEnc` 默认 `auto`），输出完整文档结构与字段类型。",
    tips: [
      "识别特征：前 `4` 字节小端整数恰好等于整段数据字节总数，且最后一个字节为 `0x00`。",
    ],
  },

  cborEncode: {
    what: "CBOR 编码（RFC 8949）：将合法 JSON 文本序列化为紧凑二进制 CBOR 载荷并输出为 `hex` 或 `Base64`。",
    principle: "依据 JSON 值的类型编码为对应 CBOR `major type` 与最小宽度头部：\n\n```text\nnull -> 0xf6 | true -> 0xf5 | false -> 0xf4\n非负整数 -> major 0 | 负整数 (-1-n) -> major 1 | 浮点 -> float64 (0xfb)\n字符串 -> major 3 (UTF-8) | 数组 -> major 4 | 对象 -> major 5\n```\n\n不包含 indefinite 不定长流、语义 `tag` 与半精度/单精度浮点编码。",
    usage: "输入合法 JSON（对象、数组或标量），通过 `outEnc` 选择输出 `hex` 或 `base64`；安全整数走最小宽度整数编码，其余数值走 `float64`。",
    tips: [
      "与 `MessagePack` 相比，CBOR 是 IETF 正式标准（RFC 8949），首字节高 3 位即可快速判别容器主类型。",
      "不支持编码 `0x9f`/`0xbf`/`0xff` 不定长流与自定义语义标签。",
    ],
  },

  msgpackEncode: {
    what: "MessagePack 编码：将 JSON 文本序列化为紧凑的 MessagePack 二进制字节流，输出为 `hex` 或 `Base64`。",
    principle: "依据类型与数值范围选用最紧凑的格式字节编码：\n\n```text\nnil -> 0xc0 | false -> 0xc2 | true -> 0xc3 | float64 -> 0xcb\n整数 -> 正定点数 0x00..0x7f / 负定点数 0xe0..0xff / 0xcc..0xcf / 0xd0..0xd3\n字符串 -> fixstr(0xa0|n) 或 0xd9..0xdb | 数组 -> 0x90|n / 0xdc..0xdd | 映射 -> 0x80|n / 0xde..0xdf\n```",
    usage: "输入合法 JSON 文本，在 `outEnc` 选择 `hex` 或 `base64` 输出。",
    tips: [
      "MessagePack 中整数按数值范围自动采用最小字节宽度编码，并非定长；`str`（`0xa0` 区）与 `bin`（`0xc4` 区）属于不同类型。",
      "`Redis` 脚本缓存与大量轻量级 RPC 框架默认采用 MessagePack 序列。",
    ],
  },

  bsonSerialize: {
    what: "BSON 序列化：将顶层为对象或数组的合法 JSON 序列化为 MongoDB BSON 二进制文档，输出 `hex` 或 `Base64`。",
    principle: "生成符合 BSON 规范的小端二进制流：`int32` 总长度 + 逐个元素（`1` 字节类型码 + `NUL` 结尾 UTF-8 键名 + 值载荷） + 结尾 `0x00`；涵盖 `double`(`0x01`)、`string`(`0x02`)、嵌套文档(`0x03`)、数组(`0x04`)、`bool`(`0x08`)、`null`(`0x0a`)、`int32`(`0x10`) 与 `int64`(`0x12`)，暂不生成 `ObjectId`、正则或日期扩展类型。",
    usage: "主输入填写顶层为 `{...}` 或 `[...]` 的合法 JSON，选择 `outEnc`（`hex` 或 `base64`）；整数优先按 `int32` 编码，溢出时升为 `int64`。",
    tips: [
      "键名必须合法且内部不能包含 `0x00`（`NUL`）字节；结果前 `4` 字节即小端总字节数，末字节必为 `0x00`。",
    ],
  },

  phpSerializeGenerate: {
    what: "PHP `serialize` 生成：将 JSON 文本转换为 PHP `serialize()` 格式字符串，常用于构造序列化与反序列化测试载荷。",
    principle: "按 PHP 序列化文本协议输出各类型标记：\n\n```text\nnull    -> N;\nboolean -> b:1; / b:0;\ninteger -> i:<val>;\ndouble  -> d:<val>;\nstring  -> s:<UTF-8字节数>:\"<内容>\";\narray   -> a:<项数>:{<键><值>...}\n```\n\nJSON 数组映射为 `0` 起始整数键的 PHP `list`；JSON 对象映射为字符串键 `map`；不生成自定义类对象 `O:`/`C:` 或引用 `R:`/`r:`。",
    usage: "输入合法 JSON 文本直接生成 PHP `serialize()` 字符串（无额外参数）。",
    tips: [
      "`s:<len>:\"...\"` 中的长度严格按 **UTF-8 字节数**而非 Unicode 字符数计算（中文通常每字占 `3` 字节），长度不匹配会导致 PHP 反序列化截断或报错。",
      "纯数字字符串（如 `\"123\"`）在 JSON 中为字符串类型，会生成 `s:3:\"123\";` 而非 `i:123;`。",
    ],
  },

  huffmanCodec: {
    what: "哈夫曼编解码（Canonical Huffman，由 David A. Huffman 于 1952 年提出）：基于符号频率构建前缀无关的最优变长编码，支持频率统计/权重表（`freq`）与显式码表（`table`）双模式双向编解码。",
    principle: "编码分为两步：\n\n1. **建树与规范码分配**：利用小顶堆（按频率与最小字节值固定决胜规则保证两端确定性一致）构造哈夫曼树，确定各符号码长 $l_i$，满足 Kraft 不等式 $\\sum_i 2^{-l_i} \\le 1$，平均码长逼近信源熵 $H(X)$。\n2. **打包**：将变长前缀码按 `MSB-first` 拼入字节流并记录精确总比特数 `bitLen`；任何码字均非其他码字前缀保证解码唯一。",
    usage: "选择 `mode`（`freq` 或 `table`）。`encode` 时 `freq` 模式可留空 `weights` 自动统计输入或手动给权重表；`decode` 时粘贴 `hex`、填写精确 `bitLen` 并提供编码同款权重表 `weights` 或码表 `table`。",
    tips: ["`freq` 模式解码必须提供与编码时完全一致的 `weights`（或权重来源），否则重算码表不一致会导致解码乱码。","权重表与码表中 `#` 开头行为注释行，符号 `#` 本身需写成 `\"#\"` 或 `\\x23`；支持 `\\xNN`/`0xNN` 写任意字节。","输出位流由 `hex` 与 `bitLen` 两个独立数值构成，工具不额外包装私有容器头。","由于同频节点合并与左右子树 `0/1` 分配不唯一，规范哈夫曼码表仅固定每符号**码长**再按字典序重赋码字，因此具体比特串可能与附图常规建树示例（如 `DCODEMOI`）不同但总长度同样最优。"],
  },

  natoAlphabet: {
    what: "NATO 北约音标字母：使用 `Alpha`/`Bravo`/`Charlie` 等无线电通话标准单词替换英文字母 `A`–`Z`。",
    principle: "将 26 个英文字母与国际民航/北约语音拼写表（`A -> Alpha`, `B -> Bravo`, ..., `Z -> Zulu`）一一查表互转；解码时提取每个标准单词的首字母还原文本。",
    usage: "`encode` 将文本转换为音标单词序列，`decode` 将音标单词串还原为字母（无额外参数）。",
    tips: [
      "若在文本中见到一串 `Alpha`/`Bravo`/`Charlie`/`Delta` 等固定单词，提取首字母拼接即为原文；数字也有标准读法（如 `Niner` 代表 `9`）。",
    ],
  },

  latinCharset: {
    what: "Latin / ISO-8859 / Windows 单字节字符集：支持 `ISO-8859-1`–`15` 与 `Windows-1250`–`1257` 等单字节代码页与字节流之间的双向编解码。",
    principle: "单字节编码中 `0x00`–`0x7F` 与 ASCII 完全重合，`0x80`–`0xFF` 的 128 个码位由所选代码页分别定义为西欧重音字母、西里尔/希腊/阿拉伯字母或货币符号。由于 `256` 个字节值均有对应定义（或控制符），`ISO-8859-1`（Latin-1）解码永远不会抛出非法字节错误。",
    usage: "在 `charset` 选择具体代码页（默认 `iso-8859-1`），设置输入/输出格式 `format`（`hex`/`latin1`/`auto`），执行双向字节与文本转换。",
    tips: [
      "由于 `Latin-1` 对任意 `0x00`–`0xFF` 字节一一无损映射，常作为抢救多字节编码错误（如 UTF-8 被误当 Latin-1 解读）的无损中转层。",
    ],
  },

  mojibakeFix: {
    what: "乱码修复（Mojibake）：当 UTF-8、GBK、Big5、Shift-JIS、EUC-KR 等文本被错误字符集解码产生乱码时，逆向重编码字节并用正确字符集还原。",
    principle: "乱码的本质是「原始字节在解码时选错了字符集」。修复执行严格逆路径：`乱码文本 -> 按错误字符集 wrong 重新编码回字节 -> 按正确字符集 right 重新解码`。支持 `utf8_as_cp1252`、`utf8_as_latin1`、`utf8_as_gbk`、`gbk_as_utf8` 等常见预设与自定义字符集对。",
    usage: "粘贴乱码文本，选择对应错配预设 `preset`（或选 `custom` 填写 `wrong` 与 `right` 字符集），`decode` 尝试修复，`encode` 可复现制造乱码。",
    tips: [
      "满屏出现 `Ã©â€` 类西欧重音字符，多半是 UTF-8 被当作 `Latin-1`/`Windows-1252` 解码。",
      "出现连续 `锟斤拷` 通常是 UTF-8 替换符 `U+FFFD`（`EF BF BD`）被当作 GBK 解码所致；`烫烫烫`/`屯屯屯` 属未初始化内存特征，并非编码错配，无法通过换编码恢复。",
    ],
  },

  fullwidth: {
    what: "全角密码（半角/全角互转）：将半角可打印 ASCII 字符（`0x21`–`0x7E`）与 Unicode 全角对应字符（`U+FF01`–`U+FF5E`）双向互转。",
    principle: "半角可打印 ASCII 码点 $c \\in [\\text{0x21}, \\text{0x7E}]$ 与全角字符码点 $c'$ 满足固定常量偏移映射：\n\n$$c' = \\begin{cases} c + \\text{0xFEE0}, & \\text{0x21} \\le c \\le \\text{0x7E} \\\\ \\text{0x3000}, & c = \\text{0x20 (空格)} \\end{cases}$$\n\n其余字符（汉字、已为全角字符等）原样透传，严格一一可逆。",
    usage: "直接粘贴半角文本执行 `encode` 转全角，或粘贴全角串执行 `decode` 还原半角（无额外参数）。",
    tips: [
      "视觉识别特征：字符间距明显变宽且包含全角空格 `U+3000`；常见于网页排版处理或轻量级文字混淆。",
    ],
  },

  jsEscape: {
    what: "JS `escape` 编码：实现旧版 JavaScript 全局函数 `escape()`/`unescape()`（基于 UTF-16 码元 `%XX` 与 `%uXXXX`）及字符串字面量转义。",
    principle: "旧版 `legacy` 模式编码规则与现代 `encodeURIComponent`（基于 UTF-8）截然不同：\n\n1. 安全字符 `A-Za-z0-9@*_+-./` 原样保留。\n2. 其余 ASCII 字节（`<= 0xFF`）编码为 `%XX`（两位大写 hex）。\n3. 非 ASCII 字符（`>= 0x100`）编码为 `%uXXXX`（四位大写 hex，按 UTF-16 码元拆分；Emoji 等增补平面字符会拆成两个 `%u` 代理对）。",
    usage: "选择 `mode`（`legacy` 或 `string` 字符串转义）、`level`、`quote` 及兼容性开关，执行双向编解码。",
    tips: [
      "密文中看到 `%uXXXX`（如中文「中」编为 `%u4E2D` 而非 UTF-8 的 `%E4%B8%AD`）即可确认是 `escape()` 编码。",
      "辅助平面 Emoji 会被拆为高/低代理对两个 `%u` 序列，`decode` 时自动拼回完整字符。",
    ],
  },

  textSort: {
    what: "文本排序（Sort）：按指定分隔符切分文本，支持字典序（区分/忽略大小写）、IPv4 地址、自然数值、十六进制数值与长度等 6 种比较规则及倒序排列。",
    principle: "先按 `delim` 将输入切分为字符串数组，再依据 `order` 选用对应比较器：IPv4 模式下解析点分四段转为 32 位无符号整数排序；数值模式下拆分数字段与非数字段做自然顺序比较（`a2` 排在 `a10` 之前）；勾选 `reverse` 后反转结果。",
    usage: "选择分隔符 `delim`（默认换行 `Line feed`）、排序规则 `order` 与倒序开关 `reverse`。",
    tips: [
      "区分大小写字母序按码点比较，所有 ASCII 大写字母（`A`–`Z`）会排在小写字母（`a`–`z`）之前。",
      "IP 排序仅适用于纯 `a.b.c.d` 格式，带端口号的字符串会被视作非 IP 排到末尾。",
    ],
  },

  textUnique: {
    what: "文本去重（Unique）：按分隔符切分并去除重复项，严格保留首次出现顺序，可选开启重复次数统计。",
    principle: "顺序扫描切分后的条目并借助哈希集合判重；开启 `count` 时统计每个独立条目出现的总频次，按 `次数 值` 格式输出统计列表。",
    usage: "选择分隔符 `delim`（默认换行 `Line feed`），勾选 `count` 切换为频次统计输出模式。",
    tips: [
      "本工具执行的是**保序去重**而非排序去重；如需先去重后排序请串联 `textSort`。",
      "开启 `count` 后若存在纯数字条目，键遍历顺序可能受 JS 对象整数键优先规则影响。",
    ],
  },

  textHead: {
    what: "取前 N 项（Head）：按分隔符保留文本前 `N` 项（类似 Unix `head`）；当 `N` 为负数时表示去掉末尾 `|N|` 项。",
    principle: "将文本按 `delim` 切分为有序项 `1, 2, ..., M`。若 `N >= 0` 则保留下标 `<= N` 的前段；若 `N < 0` 则保留下标 `<= M + N` 的项（即剔除末尾 `|N|` 项），最后用原分隔符重新拼接。",
    usage: "设置分隔符 `delim`（默认 `Line feed`）与数量 `number`（默认 `10`）。",
    tips: [
      "与 `textTail` 串联使用可精确截取任意中间行号区间；`number = -0` 等边界值按 `0` 处理。",
    ],
  },

  textTail: {
    what: "取后 N 项（Tail）：按分隔符保留文本后 `N` 项（类似 Unix `tail`）；当 `N` 为负数时表示跳过开头 `|N|` 项。",
    principle: "切分文本为总计 `M` 项。若 `N >= 0` 则保留后段（下标 `> M - N`）；若 `N < 0` 则跳过前 `|N|` 项（保留下标 `> |N|`），再用原分隔符拼接返回。",
    usage: "设置分隔符 `delim`（默认 `Line feed`）与数量 `number`（默认 `10`）。",
    tips: [
      "当 `number` 大于等于总项数时返回全部内容；适合配合日志排查末尾异常记录。",
    ],
  },

  takeNthBytes: {
    what: "每隔 N 字节取样（Take nth bytes）：从起始偏移 `start` 开始，每隔 `every` 个字节抽取 1 个字节（支持逐行独立计数）。",
    principle: "遍历字节流并维护段起始偏移 `offset`（开启 `eachLine` 时在换行符重置），收集满足以下索引条件的字节：\n\n$$i - \\mathrm{offset} \\ge \\mathrm{start} \\quad \\land \\quad (i - \\mathrm{start} - \\mathrm{offset}) \\bmod N = 0$$\n\n参数非法（$N \\le 0$ 或 $\\mathrm{start} < 0$）时显式报错。",
    usage: "设置采样步长 `every`（默认 `4`）、起始偏移 `start`（默认 `0`）与逐行模式 `eachLine`。",
    tips: [
      "操作对象为**原始字节**而非 Unicode 字符，输入若为真字节流将优先按原生字节采样；解码失败的二进制字节会以转义形式展示。",
      "与 `dropNthBytes` 互为提取/剔除互补工具。",
    ],
  },

  dropBytes: {
    what: "删除字节（Drop bytes）：从 `start` 位置起删除 `length` 个字节并拼接前后剩余片段，支持负数起止偏移（从末尾反算）。",
    principle: "非逐行模式下对总长 `M` 计算实际起止区间：若 `start < 0` 则映射为 `M + start`，若 `length < 0` 则相应左移起点，最终拼接 `[0, start)` 与 `[start + length, M)` 两段字节；开启 `eachLine` 时对每行独立执行后再恢复换行。",
    usage: "填写起始偏移 `start`（默认 `0`）、删除字节数 `length`（默认 `5`）及逐行模式 `eachLine`。",
    tips: [
      "常用于剥离文件头固定字节魔数或末尾签名块；注意计费单位是 UTF-8 字节而非字符。",
    ],
  },

  dropNthBytes: {
    what: "每隔 N 字节删除（Drop nth bytes）：从起始偏移 `start` 起每隔 `every` 个字节丢弃 1 个字节，是 `takeNthBytes` 的互补操作。",
    principle: "遍历输入字节并维护段偏移 `offset`（`eachLine` 时遇换行重置），仅保留不满足取样条件的字节：\n\n$$(i - \\mathrm{offset} < \\mathrm{start}) \\quad \\lor \\quad (i - \\mathrm{start} - \\mathrm{offset}) \\bmod N \\ne 0$$\n\n参数 $N \\le 0$ 或 $\\mathrm{start} < 0$ 会明确报错。",
    usage: "填写步长 `every`（默认 `4`）、起始位置 `start`（默认 `0`）与逐行开关 `eachLine`。",
    tips: [
      "适合剔除在流中按固定步长周期插入的干扰填充字节。",
    ],
  },

  removeWhitespace: {
    what: "删除空白（Remove whitespace）：按复选框细粒度移除空格、`\\r`、`\\n`、`\\t`、`\\f` 以及可选的英文句点 `.`。",
    principle: "依次对勾选的字符集执行全局正则替换：空格 `/\\x20/`、回车 `/\\r/`、换行 `/\\n/`、制表符 `/\\t/`、换页符 `/\\f/` 与句点 `/\\./`（仅删除全文中的所有匹配 ASCII 空白，不自动移除全角空格 `U+3000` 等 Unicode 空白）。",
    usage: "勾选或取消勾选 `spaces`、`cr`、`lf`、`tabs`、`ff` 与 `fullStops`（默认除句点外全选）。",
    tips: [
      "在做 Base64、Hex 或 XOR 解析前，常先用本工具清理意外混入的换行或缩进空白。",
    ],
  },

  removeNullBytes: {
    what: "删除 NUL 字节（Remove null bytes）：过滤输入字节流中所有的 `0x00` 字节，常用于清理 UTF-16 宽字符中的零字节或结构体填充。",
    principle: "逐字节遍历原始输入序列，丢弃所有值为 `0x00` 的字节并保留其余字节重新拼接输出。",
    usage: "无额外参数，直接输入文本或二进制数据运行；输出会尝试 UTF-8 解码，不可打印字节以转义形态呈现。",
    tips: [
      "若遇到 `41 00 42 00 43 00` 形式的 ASCII 宽字节（UTF-16LE 无 BOM），清除 `0x00` 可快速预览文本内容，但正式还原仍推荐选正确的 UTF-16 字符集解码。",
      "删除 `0x00` 会破坏定长二进制偏移结构，操作前请保留原始样本。",
    ],
  },

  removeAnsiEscapeCodes: {
    what: "删除 ANSI 转义（Remove ANSI Escape Codes）：剥离终端日志中的 `CSI` 颜色与光标控制序列，还原纯净可读文本。",
    principle: "使用正则表达式匹配 ANSI CSI（Control Sequence Introducer）控制序列 `ESC (0x1B) + '[' + 参数字节 + 中间字节 + 终止字节` 并替换为空字符串。",
    usage: "无额外参数，直接粘贴包含终端控制码的日志文本即可。",
    tips: [
      "`0x1B`（`ESC`）控制字符在部分文本编辑器中不可见，但复制到输入框后可被正则准确剥离；本实现聚焦最常见的 `CSI` 序列（不含 `OSC` 序列）。",
    ],
  },

  padLines: {
    what: "行补齐（Pad lines）：在每行的开头（`Start`）或结尾（`End`）额外补充指定数量 `length` 的填充字符 `char`。",
    principle: "按 `\\n` 切分各行后，调用等效 `padStart` / `padEnd` 将每行扩展到 `原行长 + length`（注意 `length` 为**额外补充的字符数**而非对齐后的总宽度）；`char` 支持标准转义字符（如 `\\t`）。",
    usage: "设置填充位置 `position`（`Start`/`End`）、额外补充长度 `length`（默认 `5`）与填充字符 `char`（默认空格）。",
    tips: [
      "若原行长本身已不同，额外补充固定个数后各行仍保留长度差；`char` 参数支持 `\\t`、`\\x20` 等转义序列。",
    ],
  },

  toUpperCase: {
    what: "转大写（To Upper case）：将文本全部字母转为大写，或仅将每个单词、句子或段落的首字母转为大写。",
    principle: "`All` 模式直接调用 `toUpperCase()` 转换全部字符；`Word`/`Sentence`/`Paragraph` 模式通过正则定位对应作用域的首个词字符并执行局部大写转换。",
    usage: "在 `scope` 选择转换作用域：`All`（全文）、`Word`（逐词首字母）、`Sentence`（逐句首字母）或 `Paragraph`（逐段首字母）。",
    tips: [
      "`Word` 模式会将所有单词首字母都大写，不区分英语标题格式中的介词/冠词（如 `the`/`of`）。",
    ],
  },

  toLowerCase: {
    what: "转小写（To Lower case）：按照 Unicode 大小写映射规则将整段文本统一转换为小写。",
    principle: "调用标准 `String.prototype.toLowerCase()` 执行全串小写映射，非字母字符（数字、标点、汉字）原样保留。",
    usage: "无额外参数，输入文本即可执行转换。",
    tips: [
      "用于大小写不敏感字符串比对或规范化十六进制（如把 `A-F` 统一转为 `a-f`）前的预处理。",
    ],
  },

  swapCase: {
    what: "大小写互换（Swap case）：逐字符反转所有英文字母的大小写状态（大写变小写、小写变大写）。",
    principle: "对每个字符判断其大写形态是否等于自身（且不同于小写形态），据此将大写转为小写、小写转为大写，非字母字符保持不变。",
    usage: "无额外参数，直接输入文本执行互换。",
    tips: [
      "连续执行两次 `swapCase` 还原原串（严格自反）。",
    ],
  },

  toCamelCase: {
    what: "转驼峰（To Camel case）：按 `lodash.camelCase` 规范将文本转换为小驼峰命名（首词小写、后续词首字母大写且无分隔符）。",
    principle: "先以 `words()` 按下划线、短横线、空白与大小写边界（如 `HTTPServer -> httpServer`）分词并对重音字符去音标（`deburr`，如 `é -> e`），移除撇号后按首词全小写、后续词首字母大写规则拼接；开启 `smart` 时跳过字符串字面量仅转换代码标识符。",
    usage: "粘贴文本或源码，如需保护字符串字面量不被修改可勾选 `smart`（默认 `false`）。",
    tips: [
      "行为严格对齐 `lodash.camelCase`，适合快速规范化变量与接口字段命名。",
    ],
  },

  countOccurrences: {
    what: "出现次数（Count occurrences）：统计指定子串或正则表达式在输入文本中匹配的次数。",
    principle: "提供三种匹配引擎：`Simple string` 使用精确字面切分 `split(search).length - 1`；`Extended` 先解析 `\\n`/`\\t`/`\\xHH` 转义再字面匹配；`Regex` 编译全局忽略大小写正则（`gi`）并统计命中总数（非法正则安全返回 `0`）。",
    usage: "选择匹配模式 `mode`（`Regex`/`Extended`/`Simple string`）并在 `search` 输入待查模式。",
    tips: [
      "`Regex` 模式默认启用 `i`（忽略大小写）标志；`Simple string` 完全按字面匹配，`*`/`?`/`.` 等正则元字符不会被特殊解释。",
    ],
  },

  htmlToText: {
    what: "HTML 转文本（HTML To Text）：对齐 CyberChef 配方类型链中的类型标记转换占位算子，在本工具箱中等价于恒等透传。",
    principle: "由于上游配方中存在显式的类型系统（区分 HTML 对象与纯文本字符串），而本工具箱工作区直接以纯文本/字节流作为统一通道，因此该算子为恒等函数 `f(x) = x`，原样保留输入内容。",
    usage: "无参数，直接透传输入数据。",
    tips: [
      "本算子**不会删除** HTML 标签；如需剥离 `<tag>` 标签请使用 `Strip HTML tags`。",
    ],
  },

  pawnshop: {
    what: "当铺密码：中文趣味替换密码，依据特定汉字笔画「出头」的次数对应 `0`–`9` 数字。",
    principle: "使用内置当铺字表将每位阿拉伯数字与特定结构汉字（如「口」「羊」「夫」「井」「王」「田」等按上下左右出头竖撇数定值）建立固定映射，拼合成看似汉字串的数字编码。",
    usage: "无额外参数，`encode` 将数字串转为当铺汉字，`decode` 将当铺汉字串还原为数字。",
    tips: [
      "若文本由「田」「由」「甲」「申」「王」「夫」等结构工整且语义不通的汉字组成，极可能为当铺密码，还原出数字后常需再转 ASCII/进制。",
    ],
  },

  shzyhxjzg: {
    what: "社会主义核心价值观编码：中文特色文本编码，将明文 `UTF-8` 字节转为十六进制后再按前缀规则映射为 `12` 个核心价值观词语。",
    principle: "将输入转为 UTF-8 十六进制串，遇到 `0`–`9` 半字节直接一对一映射前 10 个词，遇到 `a`–`f` 半字节则附加 `10` 或 `11` 前缀词后取余映射，从而将任意二进制编码为 `12` 个双字中文词语组合。",
    usage: "无额外参数，`encode` 将文本编码为价值观词语串，`decode` 将词语串还原为原文。",
    tips: [
      "高频出现在国内中文竞赛题，看到「富强民主文明和谐…」连续词语即可直接使用本算子解码。",
    ],
  },

  stemBranch: {
    what: "天干地支编码：借用十天干与十二地支循环组合的 `60` 个甲子符号作为 60 进制字符表，实现字节与干支汉字之间的转换。",
    principle: "十天干与十二地支的最小公倍数为 $\\mathrm{lcm}(10, 12) = 60$，构成 60 个两字干支符号（`甲子`, `乙丑`, …, `癸亥`）。`base60` 模式将输入 UTF-8 字节视作大端大整数，反复除以 $60$ 取余查干支表（因此密文汉字总数必为偶数）；亦支持 `era`（纪年）与 `auto` 模式。",
    usage: "选择 `mode`（`auto`/`base60`/`era`），`encode` 将文本编码为干支汉字，`decode` 将偶数长度的干支串解码回原文。",
    tips: [
      "`base60` 模式下每个干支占 `2` 个汉字，本质与 `Base58`/`Base62` 同样属于大整数进制编码。",
    ],
  },

  baiJiaXing: {
    what: "百家姓编码：将标准 `Base64` 的 `64` 个字符逐一替换为《百家姓》中的中文姓氏（如 `赵=0`、`钱=1`）。",
    principle: "两层组合映射：`明文 -> 标准 Base64 -> 按 64 项姓氏对照表替换每个 Base64 字符`；解码时先逆向查姓氏表还原为标准 Base64 字符串再解码。",
    usage: "无额外参数，`encode` 将文本转为百家姓氏串，`decode` 还原原文。",
    tips: [
      "若文本全是「赵钱孙李周吴郑王…」等常见姓氏堆砌且不成语句，即为百家姓编码。",
    ],
  },

  foyu: {
    what: "佛曰（与佛论禅 V1 / TudouCode）：以「佛曰：」为前缀的文本混淆编码，底层固定使用 UTF-16LE、PKCS7 与公开密钥 `AES-256-CBC`。",
    principle: "明文先转为 `UTF-16LE` 并做 `PKCS7` 填充，使用固定公开密钥执行 `AES-256-CBC` 加密后，每字节映射到 `128` 字符佛经词表，其中高位比特由 `12` 种等价前缀标记之一随机表示（因此同一明文每次编码字面串可能不同）。",
    usage: "无额外参数；`encode` 输出以「佛曰：」开头的密文，`decode` 粘贴完整含前缀的佛曰密文还原原文（不支持 V2「如是我闻」格式）。",
    tips: [
      "使用全网公开的固定密钥，不具备任何密码学保密性，切勿用于敏感信息加密。",
      "空消息编码仅输出「佛曰：」前缀，解码纯前缀会明确报错。",
      "参考实现：[TudouCode](https://github.com/lersh/TudouCode)。",
    ],
  },

  makkaPakka: {
    what: "玛卡巴卡编码：以《花园宝宝》角色拟声词（如「玛卡巴卡」「阿巴雅卡」「咿呀呦」）编码字符，并以「轰」字作为每个字符编码段的结尾分隔符。",
    principle: "内置固定拟声词码表将每个支持字符映射为以「轰」结尾的中文片段；解码时按「轰」切分段落并执行贪心最长匹配还原（编码时表外字符会被直接忽略）。",
    usage: "无额外参数，`encode` 将文本转成玛卡巴卡语串，`decode` 还原文本。",
    tips: [
      "特征极其鲜明：密文中反复穿插「玛卡巴卡」「咿呀呦」且每隔数个字必出现分隔字「轰」。",
    ],
  },

  chinaStroke: {
    what: "汉字笔画码：将每个字符的 Unicode 码点转为十进制字符串（字符间留空格），再用「笔画数为 $d + 1$」的汉字随机表示每位数字 $d \\in [0, 9]$。",
    principle: "编码过程将字符 $c$ 的十进制码点 $\\mathrm{ord}(c)$ 拆为单个数字 $d \\in \\{0,\\dots,9\\}$，再从内置 `3471` 字笔画池中随机挑选笔画数等于 $b = d + 1 \\in [1, 10]$ 的汉字（故同明文每次编码结果不同）；解码时反查每个汉字笔画数得数字 $d = b - 1$，按空格切分十进制码点并调用 `chr()` 还原。",
    usage: "无额外参数，`encode` 输出含空格分隔的汉字串，`decode` 粘贴汉字串（务必保留空格）还原文本。",
    tips: [
      "由于编码会从同笔画字池随机抽样，同一明文两次编码输出不同属于正常预期，只要能正确往返解码即可。",
      "与五笔、郑码或四角号码无关，仅依据总笔画数映射；解码时切勿删除汉字序列之间的空格分隔符。",
    ],
  },

  suiyue: {
    what: "随曰（SuiYue）：将明文经 `zlib` 压缩与 `AES-CTR` + `ChaCha20-Poly1305` 双层 AEAD 加密后，再把 Base64 字符映射为「氵」部首汉字的现代带口令密文。",
    principle: "完整加密流水线：`16B 随机 salt -> PBKDF2-HMAC-SHA256 (50 万次) 派生 64B -> HKDF 派生 AES-CTR 与 ChaCha20 密钥；明文经 zlib 压缩 -> AES-CTR -> ChaCha20-Poly1305 -> salt || nonce || ct || tag -> Base64 -> 水字旁汉字表替换`。解密时先查水字旁反表得 Base64 再逐层验证并解密。",
    usage: "填写可选口令 `password`（留空使用内置默认口令，加解密须一致），勾选 `rawBase64` 可直接输出或接收标准 Base64 形态以便跨工具互通。",
    tips: [
      "带 `Poly1305` 认证标签：口令错误或密文被篡改 1 字节都会明确报认证失败，绝不输出乱码。",
      "密文通篇由三点水（`氵`）偏旁汉字组成，因随机 `salt`/`nonce` 每次加密结果均不相同，且 50 万次 PBKDF2 运算会有轻微耗时。",
      "与另一玩法「随言随语」名字相近但内核完全不同，不可混用。",
    ],
  },

  xiongyue: {
    what: "熊曰：以「熊曰：呋」为前缀、将文本压缩编码后映射为 `91` 个「熊语」汉字（如「食」「性」「很」「雜」）的中文编码。",
    principle: "处理链路为：`UTF-8 明文 -> raw deflate 压缩 -> BasE91 (0..90 数值) -> 91 字熊语表映射 -> 整体字符串反转 -> 添加前缀「熊曰：呋」`。解码严格按反序去前缀、反转、查表回 BasE91 并执行 `raw inflate`。",
    usage: "无额外参数，`encode` 生成「熊曰：呋…」密文，`decode` 粘贴完整密文还原。",
    tips: [
      "「呋」是必须紧随「熊曰：」后的标头字符，缺失时会报缺失标头错误。",
      "由于浏览器内置压缩流无法显式指定 zlib 压缩级别，输出字面串与部分 Python 实现可能不同，但解压完全互通。",
    ],
  },

  huoxingwen: {
    what: "火星文：利用内置简/繁/火星文字库将常见简体汉字替换为形近的生僻字、繁体字或注音符号。",
    principle: "内置三张数千字级的字符对照表执行逐字查表替换，表外字符（英文字母、数字、标点）原样保留。",
    usage: "无额外参数，`encode` 转为火星文，`decode` 尝试转回简体中文。",
    tips: [
      "由于多个不同简体字在火星文表中可能映射到同一形近异体字（多对一冲突），`decode` 不保证 100% 完美无损还原原文。",
    ],
  },

  jianfan: {
    what: "简繁转换：基于内置约 `2800` 常用汉字一对一对照表的简体中文与繁体中文互转工具。",
    principle: "逐字查找内置简繁一一对应表替换常用汉字，英文、数字、标点与表外生僻字原样透传。",
    usage: "无额外参数，`encode` 执行简转繁，`decode` 执行繁转简。",
    tips: [
      "属于静态单字一一映射，不结合上下文语境消歧（如「后/後」「里/裡」「发/發/髮」仅按字表固定映射）。",
    ],
  },

  mirrorLetters: {
    what: "镜像字母：将拉丁字母与对称标点替换为视觉上水平左右翻转的 Unicode 镜像字形（如 `a->ɒ`、`E->Ǝ`、`R->Я`、`b<->d`、`p<->q`）。",
    principle: "依据 Unicode 字符数据库官方名称（如 `U+0252 TURNED ALPHA`、`U+0258 REVERSED E`、`U+0186 OPEN O`、`U+A7FB EPIGRAPHIC REVERSED F`）及官方 `Bidi_Mirrored` 标点对（`()`、`[]`、`{}`、`<>`、`/\`）构建严格可逆的字符映射表，左右本就对称的字母（如 `A`/`H`/`O`/`X`）与数字及表外字符保持不变。",
    usage: "无额外参数，`encode` 将拉丁字母映射为镜像字形，`decode` 还原；因 `b<->d`、`p<->q` 几何互为镜像，解码后还原符合双射规则。",
    tips: [
      "注意区分水平镜像（`a -> ɒ U+0252`）与 180° 上下倒转（`a -> ɐ U+0250`），两者码点不同不可混用。",
      "若需要完整达芬奇手稿式「从右往左」镜像排版，可将编码输出再整串字符倒序。",
      "参考标准：[Unicode Charts](https://www.unicode.org/charts/)。",
    ],
  },

  futhark: {
    what: "卢恩符文（Futhark）：古日耳曼民族字母（Unicode `U+16A0`–`U+16FF`），得名于前六个符文音值 `f-u-th-a-r-k`。公元 2 世纪起使用的老弗萨克（`elder`）含 `24` 符，维京时代压缩为 `16` 符新弗萨克（`younger`）；支持 `TH`/`NG` 双字母连写。",
    principle: "`elder` 档使用 24 符标准序列（`ᚠᚢᚦ...ᛟ`），英语按历史音位合流映射（`C/K/Q -> ᚲ`、`V/W -> ᚹ`、`J/Y -> ᛃ`、`X -> ᚲᛊ`）；`younger` 档精简为 16 符（`ᚠᚢᚦ...ᛦ`），音位合并更广泛；解码端同时兼容短枝形变体与 `ᛇ`/`ᛦ` 特有字符。",
    usage: "选择 `variant`（`elder` 或 `younger`）与双字母组开关 `digraph`（默认 `true`，将 `TH`/`NG` 编为 `ᚦ`/`ᛜ`），执行双向转换。",
    tips: ["由于历史音位合流（例如 `C/K/Q` 均编成 `ᚲ` 后解码统一还原为 `K`），编码属于**有损音译映射**，并非无损二进制编码。","`ᛦ`（ýr/ʀ）为新弗萨克特有尾符，解码为 `R`；老弗萨克 `ᛇ` 解码为 `Ï`；`younger` 档按 16 符音位大量归并，信息损失更明显。","参考资料：[dCode Elder Futhark](https://www.dcode.fr/vieux-futhark) 与 [Younger Futhark](https://www.dcode.fr/futhark-recent)。"],
  },

  baguaCodec: {
    what: "八卦符编码：将文本或字节映射到八卦的三套字符表示——八卦符号（`☰`–`☷`）、八卦汉字名（乾坤震巽坎离艮兑）与 `3`-bit 卦象名。",
    principle: "内置三种比特与八卦符号映射模式：\n\n1. **八卦1/2（每字节 3 位八进制）**：将每个 `UTF-8` 字节拆为 3 个八进制数字（`0`–`7`），分别映射卦符 `☰☱☲☳☴☵☶☷` 或卦名汉字。\n2. **八卦3（`3`-bit 卦象码点）**：将每个字符 Unicode 码点补齐 `9` 位二进制（支持汉字编码）后每 `3` 比特（$2^3 = 8$）映射为一个卦象汉字。",
    usage: "`encode` 一次输出三种八卦表示（八卦1/2/3）；`decode` 默认 `variant=auto` 自动识别卦符或八卦2卦名，若待解输入为第三套 `3`-bit 卦象汉字，请将 `variant` 手动切换为 `3`。",
    tips: [
      "编码输出的三行只是同一原文的三种等价表示形式，并非三层嵌套加密。",
      "与「六十四卦」编码（6 bit 对应 64 卦）不同，本工具每 3 bit 映射 8 卦。",
    ],
  },

  rot8000: {
    what: "ROT8000：覆盖整个可见 Unicode 字符集（含 CJK 汉字）的对称旋转移位密码，编码与解码为同一个自反操作。",
    principle: "将 `63404` 个连续可见有效 Unicode 字符按索引表编号，并执行半周期移位 $31702 = 63404 / 2$：\n\n$$f(i) = (i + 31702) \\bmod 63404$$\n\n空格与表外字符原样保留；由于 $f(f(i)) = (i + 63404) \\bmod 63404 = i$，加解密完全相同。",
    usage: "可选偏移模式 `offset`（默认 `auto`），`encode` 与 `decode` 均可直接将英文旋转为汉字或将旋转后的汉字还原。",
    tips: [
      "ASCII 明文经 ROT8000 处理后会变为一串看似毫无规律的偏僻汉字或日韩假名；反之见到杂乱 CJK 字符串时可试跑一次还原。",
    ],
  },

  roar: {
    what: "兽音译者（嗷呜啊~）：采用 `4` 字符词表 `codec` 对文本 Unicode 码点 4 位十六进制执行位置偏移与 4 进制双字符映射，并包裹特定前后缀。",
    principle: "设 `codec` 为 4 个不重复字符（默认 `嗷呜啊~`）：\n\n1. 将每个字符的 Unicode 码点格式化为 4 位十六进制拼成串。\n2. 对 hex 串第 $s$ 位字符（值 $n_0 \\in [0, 15]$）施加位置循环偏移 $n = (n_0 + s \\bmod 16) \\bmod 16$。\n3. 拆分为商 $q = \\lfloor n / 4 \\rfloor$ 与余数 $r = n \\bmod 4$，输出一对字符 `codec[q] + codec[r]`。\n4. 外层包裹前缀 `codec[3] + codec[1] + codec[0]` 与后缀 `codec[2]`。解码时剥离前后缀，按 $n = 4 q + r$ 与减去 $s \\bmod 16$ 逆还原。",
    usage: "在 `codec` 填入 4 个互不重复的字符（默认 `嗷呜啊~`），支持中文与全 Unicode 双向编解码。",
    tips: [
      "由于引入了位置偏移 $s \\bmod 16$，同一字符在不同位置会编码成不同的 4 字符组合。",
      "同样名为兽音/阴阳怪气编码，若密文只有两种词组交替则应改用比特流版的 `yygq` 算子。",
    ],
  },
  astroSymbols: {
    what: "天文 / 黄道符号：源自古典时期并在文艺复兴天文学、占星学与炼金术中定型的传统天体图形记号（现代天文学已改用 IAU 名称与编号）。本工具在天体/星座英文名与 Unicode 标准符号（如 `SUN -> ☉`、`MARS -> ♂`、`ARIES -> ♈`）间双向映射。",
    principle: "依据 Unicode 字符数据库官方字符名称建立严格映射（经实测校核）：行星系包含 `☉`/`☽`/`☿`/`♀`/`♁`/`♂`/`♃`/`♄`/`♅`/`♆`/`♇` 与谷神/智神/婚神/灶神四颗小行星；黄道十二宫覆盖连续码位 `U+2648`–`U+2653`（`♈`–`♓`）。`U+2640`（`FEMALE SIGN`）与 `U+2642`（`MALE SIGN`）依 Unicode 官方名称与天文含义双义共用，解码端同时支持 `☀`/`☼`、`☽`/`☾`、`⛢`/`♅` 历史别名互认。",
    usage: "选择符号集 `set`（`planets` 行星系 或 `zodiac` 黄道十二宫），`encode` 将英文名转为符号串，`decode` 将符号串还原为规范大写英文名。",
    tips: [
      "`encode` 仅接受当前档位完整英文名称（大小写不敏感），缩写（如 `MER`）或未知词会显式报错。",
      "若在黄道十二宫档输入行星符号（或反之），解码器会明确提示切换 `set` 档位。",
      "纯符号映射工具，不提供生辰推算星座功能。",
    ],
  },

  pietIdent: {
    what: "Piet 识别：Piet 是将源码绘制为抽象彩色色块图（类似蒙德里安画作）的深奥编程语言，本工具对文本线索或特征进行识别说明（真正执行请使用 `pietExec`）。",
    principle: "Piet 程序由 `18` 种标准色（`6` 种色相 × `3` 种明度）加黑色和白色共 `20` 种色彩构成。执行指令并不编码在颜色本身，而是由程序指针从当前色块跨越到相邻色块时的「色相差步数 × 明度差步数」唯一决定。",
    usage: "输入可能与 Piet 相关的文件名、十六进制色值列表或提示关键词（无额外参数），输出识别说明与下一步指引。",
    tips: [
      "见到类似马赛克抽象几何色块的小尺寸无损 PNG 图片时，优先考虑使用 `pietExec` 直接运行图像。",
    ],
  },

  pietExec: {
    what: "Piet 图形语言解释器（对标 `npiet`）：直接读取 PNG 位图或色块网格文本执行 Piet 程序并输出标准输出与执行摘要。",
    principle: "Piet 使用 `6` 个色相（Red/Yellow/Green/Cyan/Blue/Magenta）与 `3` 个明度（Light/Normal/Dark）组成 `18` 种指令色外加黑（阻挡）/白（滑行）。从左上角按方向指针 `DP` 与选择器 `CC` 移动，跨色块时依据周期模运算差值查表译码指令：\n\n$$\\Delta H = (H_{\\text{next}} - H_{\\text{cur}}) \\bmod 6, \\qquad \\Delta L = (L_{\\text{next}} - L_{\\text{cur}}) \\bmod 3$$\n\n其中 `push` 压入刚离开同色块的像素块（codel）面积；支持非隔行 PNG（8/16 位灰度、RGB/RGBA 及 1/2/4/8 位调色板 + `tRNS`，不支持 Adam7 隔行）及 `R`/`Y`/`G`/`C`/`B`/`M` 网格简写。",
    usage: "传入 PNG 图像或色块网格文本，按需调整 `codelSize`（`0` 为自动探测）、最大步数 `maxSteps`（默认 `2000000`）、超时 `timeLimitMs`（默认 `3000`）与停滞步数 `stallSteps`。",
    tips: [
      "程序无标准输入 `stdin`，`innum`/`inchar` 读空；靠 `(cx, cy, DP, CC)` 四元组状态重复检测死循环并停机。",
      "若图片经过放大（如每个逻辑像素放大为 `10 x 10` 像素），留空 `codelSize=0` 自动识别或手动填入准确边长。",
    ],
  },

  brainloller: {
    what: "Brainloller：将 Brainfuck 源码每个字符编码为一个彩色像素，沿着蛇形折返路径绘制为可执行 PNG 图片（并支持反向解码与可选执行）。",
    principle: "使用 `10` 种约定像素颜色（8 种 Brainfuck 指令色 `><+-[].,` + 黑色起点 `(0,0)` + `firebrick` 终止色），并在图像左右边缘保留青色/深青「转向标记」：\n\n1. **编码**：按偶数行自左向右、奇数行自右向左的蛇形路径排布指令像素，每行可用指令像素数为 `width - 2`（左右两列留给转向标记），末尾余格填 `firebrick` 终止色。\n2. **解码**：沿同一蛇形轨迹逐像素匹配 `bftools` 标准色表还原 Brainfuck 指令，遇终止色停止。",
    usage: "`encode` 输入 Brainfuck 代码与图像宽度 `width`（默认 `16`，最小夹到 `4`）生成 `brainloller.png`；`decode` 拖入 PNG（或 `data:image/png;base64,...`）还原 BF 代码，默认不执行代码，需查看运行结果时勾选 `exec`。",
    tips: [
      "左右两列边缘的青色转向像素不是 BF 指令，解码器会自动跳过。",
      "默认关闭 `exec` 属于安全边界；若社区旧版图片使用非 `bftools` 色表造成乱码，需对照指令色序核对。",
    ],
  },

  whitespace: {
    what: "Whitespace 栈机编程语言：仅由空格 `Space`（`S`）、制表符 `Tab`（`T`）与换行符 `LF`（`N`）作为语法记号的完整栈机解释器（并非文本隐写 SNOW）。",
    principle: "每条指令由 IMP（Instruction Modification Parameter）类别前缀、操作码及二进制参数（`S=0`、`T=1`、`N` 终止）或标签组成，支持完整栈操作（含 `copy`/`slide`）、整数算术（除法向负无穷取整）、堆读写（`TTT`）、条件跳转、子程序调用及 I/O，程序末尾以 `NNN` 结束。",
    usage: "`encode` 生成输出给定文本的 Whitespace 程序；`decode` 执行 Whitespace 程序并读取 `stdin`（EOF 返回 `-1`，单次执行上限 `100` 万步，整数绝对值上限 `9007199254740991`）。",
    tips: [
      "绝大多数编辑器或在线粘贴框会自动将 `Tab` 转为空格或裁剪行尾空白，直接导致 Whitespace 程序报语法错误或空栈异常。",
      "注意区分 `Whitespace`（栈机语言，含 `S`/`T`/`N`）与 `SNOW`（行尾空白隐写）。",
    ],
  },

  jjencode: {
    what: "JJEncode：由 Yosuke Hasegawa 设计的 JavaScript 符号混淆编码，将任意 JS 代码转为仅含 `[ ] ( ) ! + $ _ \" . = , ;` 等标点符号的等价可执行脚本。",
    principle: "构造过程分为四步：\n\n1. 利用 `~[]` 求得 `-1`，再借助 `++` 递增生成数字 `0`–`9`。\n2. 从内置类型转换恒等式抽取字母，例如 `(![]+\"\")` 取 `\"false\"`、`(!\"\"+\"\")` 取 `\"true\"`、`({}+\"\")` 取 `\"[object Object]\"`，拼出 `constructor`、`return` 等关键字。\n3. 将全局变量 `gv`（默认 `$`）的属性 `gv.$` 赋值为 `Function` 构造器。\n4. 末尾拼装 `gv.$(gv.$(\"return \\\"源码\\\"\")())()` 执行。\n\n本工具 `decode` **只求值内层拼装源码字符串的部分**而不触发最外层调用，因此对任意输入（包括非 JS 明文）均安全无害且不会执行恶意载荷。",
    usage: "输入框粘贴 JS 源码执行 `encode`（参数 `gv` 默认 `$`，须为合法 JS 标识符），或粘贴符号混淆代码执行 `decode` 静态还原源码。",
    tips: [
      "典型识别特征：密文以 `gv=~[];gv={___:++gv` 开头（当 `gv` 为默认 `$` 时即 `$=~[];$={___:++$`），通篇几乎没有字母。",
      "与颜文字版 `AAEncode` 出自同一作者，安全解码过程不执行载荷可放心运行。",
    ],
  },

  pngChunkList: {
    what: "PNG 全块解析：枚举 PNG 图片中所有数据块（`IHDR`、`PLTE`、`tEXt`、`zTXt`、`iTXt`、`IDAT`、`IEND` 及私有块），输出每块偏移、长度、类型、CRC 校验与文本内容。",
    principle: "标准 PNG 由 `8` 字节固定签名（`89 50 4E 47 0D 0A 1A 0A`）与顺序排列的 `chunk` 组成：\n\n```text\n[4B Length (大端)] + [4B Type ASCII] + [Length B Data] + [4B CRC32(Type + Data)]\n```\n\n遍历全块可发现隐藏的文本块、自定义未知块及 `IEND` 之后的文件尾附加数据。",
    usage: "上传 PNG 文件直接运行；如需导出特定原始块载荷，可勾选 `exportRaw` 并在 `selectedChunks` 指定块索引或类型。",
    tips: [
      "排查 PNG 结构异常必看：`IEND` 之后是否仍有追加字节、是否存在非标准自定义块或异常重复块。",
      "若图像显示高度异常裁剪，结合 `IHDR` 解析出的真实宽高与 `pngHeight` 进行修复。",
    ],
  },

  jpegAppList: {
    what: "JPEG `APPn` 段列举：扫描 JPEG 文件中所有以 `0xFF` 开头的标记段（`SOI`、`APP0`–`APP15`、`DQT`、`DHT`、`SOF`、`COM`、`SOS`、`EOI`），输出段布局清单。",
    principle: "JPEG 比特流由一系列 `0xFF <marker>` 段串联而成：`APP0`（JFIF）、`APP1`（EXIF/XMP）、`APP2`（ICC_PROFILE）、`COM`（注释段 `0xFF 0xFE`）及扫描结束符 `EOI`（`0xFF 0xD9`）之后均为常见隐写与元数据藏匿区。",
    usage: "上传 JPEG 图片直接运行（无参数），查看所有标记段偏移、长度与摘要。",
    tips: [
      "重点关注 `COM` 注释段、`APP1` EXIF 元数据以及 `EOI`（`FF D9`）之后的尾随附加数据。",
    ],
  },

  gifComment: {
    what: "GIF 注释扩展提取：解析 GIF89a 图像中的注释扩展块（`0x21 0xFE`），拼接全部子块（sub-block）还原完整注释文本。",
    principle: "GIF89a 规范以 `0x21` 引导扩展块，注释扩展块头为 `0x21 0xFE`，随后跟随若干由 1 字节长度引导的数据子块，直至遇到长度字节 `0x00` 终止：\n\n```text\n[0x21 0xFE] -> [len1 | data1...] -> [len2 | data2...] -> [0x00]\n```",
    usage: "上传 GIF 图片直接运行（无额外参数），提取所有注释扩展文本。",
    tips: [
      "动画帧内或调色板隐藏的信息需进一步结合 `gifFrames` 与 `gifTiming` 分析。",
    ],
  },

  gifFrames: {
    what: "GIF / APNG 动图多帧提取：逐帧按调色板、偏移、透明色与处置方式合成图像，编码为压缩 PNG 并打包为单个 `ZIP` 下载。",
    principle: "完整实现 GIF LZW 解码、局部/全局调色板、透明索引与 `disposal method` 帧合成，每帧合成后立即压缩为 PNG（`IDAT` 采用 zlib）而不长期缓存全帧 RGBA 快照，最终输出包含 `frame_*.png` 与 `frames.txt` 的 `ZIP` 归档。",
    usage: "拖入 GIF 文件，设置 `maxFrames`（`0` 表示提取全部，正整数 `N` 仅导出前 `N` 帧并标注部分导出）、镜像 `mirror`（`none`/`horizontal`/`vertical`/`both`）与相邻帧差分 `diffPrev`；硬上限 `4096` 帧、输入 `32 MiB`、单画布 `4194304` 像素、累计 `536870912` 像素与 `ZIP 128 MiB`。",
    tips: [
      "指定 `maxFrames > 0` 属于部分导出，工具不会猜测未扫描后续帧的总帧数。",
      "同一 JS 运行实例同时只执行一个 GIF 提取任务，发起新请求会取消旧任务且不交付不完整压缩包。",
    ],
  },

  iccStrip: {
    what: "ICC 剥离：定位并移除图像中嵌入的 ICC 色彩配置文件（PNG 的 `iCCP` 块或 JPEG 的 `APP2` `ICC_PROFILE` 段），输出洁净图像 `Base64`。",
    principle: "ICC 配置文件用于描述设备色彩空间，体积往往从数 KB 到数 MB 不等，常被用于藏匿恶意载荷或修正导致色偏的畸形配置。工具直接操作文件字节移除相应块/段（对 PNG 无需重新压缩像素）。",
    usage: "上传 PNG 或 JPEG 图像（无额外参数），输出剥离 ICC 后的完整图像 `Base64`。",
    tips: [
      "若 `pngChunkList` 或 `jpegAppList` 发现 `iCCP` / `APP2` 体积异常庞大，务必在剥离前先提取其原始内容排查隐藏数据。",
    ],
  },

  splitChannels: {
    what: "拆分颜色通道（R/G/B/A）：将 RGBA 图像拆分为红、绿、蓝与 Alpha 四张独立灰度 PNG 下载文件，便于逐通道排查隐写与弱水印。",
    principle: "对每个像素 `(r, g, b, a)` 分别映射构造四张不透明灰度图：R 通道输出 `(r, r, r, 255)`，G、B、A 通道同理，将不可见的 Alpha 通道差异或单通道微弱 LSB 噪声直观呈现。",
    usage: "拖入 PNG/BMP 等可解码图片（无额外参数），下载生成的 `channel_R.png`、`channel_G.png`、`channel_B.png` 与 `channel_A.png`。",
    tips: [
      "带透明度的 PNG 常将隐藏图案直接写入 `Alpha` 通道（正常查看几乎全透明或无异样），拆分后可清晰显影。",
    ],
  },

  pngText: {
    what: "PNG 文本块读写：直接解析或向 PNG 字节流写入 `tEXt`（未压缩）、`zTXt`（zlib 压缩）与 `iTXt`（UTF-8 多语言）元数据文本块。",
    principle: "直接按 PNG 块结构解析文本块关键字与载荷（对 `zTXt` 与压缩 `iTXt` 执行 `zlib` 解压），写入时构建标准块并自动重算块尾 `CRC32` 插入 `IHDR` 之后，全程不经过浏览器 Canvas 重编码，完美保留原始像素与隐写位平面。",
    usage: "`decode` 上传 PNG 读取全部文本元数据；`encode` 填入关键字 `keyword`（默认 `Comment`）与文本值 `value` 写入新 `tEXt` 块并输出新 PNG。",
    tips: [
      "与 Canvas 导出不同，本算子字节级操作不会破坏原图像素 LSB 隐写信息。",
    ],
  },

  pngHeight: {
    what: "PNG 高度修改：直接修改 PNG `IHDR` 块中的图像高度字段（并自动修正 `IHDR` 的 `CRC32`），用于恢复被刻意截矮隐藏下半部分画面的 PNG 图片。",
    principle: "PNG `IHDR` 数据块前 8 字节为大端 32 位宽度与高度（偏移 `16..19` 为宽，`20..23` 为高）。当高度被人为改小时，图像解码器仍保留完整 `IDAT` 压缩像素数据但只显示上半截；调大高度并修正 `IHDR` `CRC32` 即可完整显影。",
    usage: "上传 PNG，在 `height` 参数填入目标高度（像素，留空或 `0` 时查看当前尺寸及按 `IDAT` 估算），输出修正后的 PNG。",
    tips: [
      "若打开 PNG 时提示「IHDR CRC error」或画面明显被从下方腰斩，高度（或宽度）大概率被篡改。",
    ],
  },

  exifExtract: {
    what: "EXIF 提取：解析 JPEG `APP1` 段中的 TIFF/EXIF 元数据标签，列出相机型号、拍摄时间、软件信息、备注与 GPS 经纬度坐标。",
    principle: "JPEG 在 `APP1` 标记段（`0xFF 0xE1` + `Exif\\0\\0`）内嵌完整 TIFF IFD（Image File Directory）标签树，支持大端（`MM`）与小端（`II`）两种字节序。",
    usage: "上传 JPEG 图像直接运行（无额外参数），输出全部解析出的 EXIF 标签键值。",
    tips: [
      "重点检查 `UserComment`、`ImageDescription`、`Artist`、`Copyright` 与 `GPSInfo`（有时直接以经纬度或缩略图形式藏匿线索）。",
    ],
  },

  bitplaneSlicing: {
    what: "位平面分解：抽取图像像素第 `bit` 个比特平面（`0` 为最低位 LSB，`7` 为最高位 MSB）并渲染为黑白二值图像。",
    principle: "对于 8 位通道值 $v \\in [0, 255]$，提取第 $b \\in \\{0, \\dots, 7\\}$ 位：\n\n$$p_b(v) = (v \\gg b) \\mathbin{\\&} 1 \\in \\{0, 1\\}$$\n\n高位平面（`bit 7`/`6`）包含图像主要视觉轮廓，最低位平面（`bit 0`/`1`）正常近似随机白噪声；若出现规则文字、边界或二维码图案，即说明存在 LSB 位平面隐写。",
    usage: "上传图像，选择抽取比特位 `bit`（`0`–`7`，默认 `0`）与模式 `mode`（`color` 分 RGB 通道或 `gray` 灰度），输出对应位平面图。",
    tips: [
      "隐写排查通常优先检查各通道的 `bit 0` 与 `bit 1`；若需逐通道联合扫描可用 `zstegScan`。",
    ],
  },

  imageDiff: {
    what: "图像差异对比：对两张图像执行逐像素通道逻辑或算术运算（`XOR`/`sub`/`add`/`and`/`or`），高亮两图之间的隐藏差异图层。",
    principle: "设两张图像在对齐像素 $(x, y)$ 的通道值为 $A, B \\in [0, 255]$，分别按选定模式计算：\n\n$$\\text{xor}: A \\oplus B, \\qquad \\text{sub}: \\max(0, A - B), \\qquad \\text{add}: \\min(255, A + B)$$\n\n以及按位与 `and`、按位或 `or`；完全相同的背景像素在 `xor` 与 `sub` 下归零变黑，隐藏差异立即凸显。",
    usage: "分别在图像 A 与图像 B 放入文件（或通过旧参数 `image2` 传图 B），选择运算 `mode`（默认 `xor`）输出对比结果图。",
    tips: [
      "两图尺寸不一致时，默认以左上角 `(0, 0)` 对齐并仅计算公共重叠矩形区域。",
    ],
  },

  imageMerge: {
    what: "图片横/纵/方形合并：将多张尺寸可不等的 PNG 图片按横向条带、纵向长图或因数分解矩形网格拼接为完整 PNG 下载文件。",
    principle: "支持三种布局策略：\n\n1. `x`（横向）：总宽为各图宽度之和，总高取最大高度。\n2. `y`（纵向）：总宽取最大宽度，总高为各图高度之和。\n3. `xy`（方形网格）：将图片总数 `n` 分解为最接近正方形的因子对 `(cols, rows)`（`cols >= rows`，素数数量退化为 `n x 1`），按最大单图宽高步进排列并同时输出转置版本。",
    usage: "按行粘贴多张 PNG 的 `data URL` 或 `Base64`，选择排列方式 `mode`（`x`/`y`/`xy`）导出合并图。",
    tips: [
      "与等分网格的精灵图拼图不同，本工具允许各输入图像尺寸互不相等，按最大外接框步进拷贝 RGBA 像素且不做重采样。",
    ],
  },

  novelInImage: {
    what: "Novel_In_Image 文字 <-> 图片：将字符串按 Unicode 码点直接编码进 PNG 像素通道（一像素存一字符），或从该类 PNG 像素逆向还原文本。",
    principle: "像素与字符码点 `cp` 遵循一一像素编码约定：\n\n$$R = 0, \\qquad G = \\lfloor \\mathrm{cp} / 256 \\rfloor, \\qquad B = \\mathrm{cp} \\bmod 256$$\n\n解码时逐像素计算 $\\mathrm{cp} = (G \\ll 8) + B$ 还原字符，遇到全黑终止像素 `(0, 0, 0)` 立即停止（仅支持 `BMP` 基本多文种平面内 `<= U+FFFF` 字符）。",
    usage: "选择方向 `dir`（`enc` 或 `dec`）：`enc` 输入文本与可选画布宽度 `width`（`0` 自动取近似平方根）输出无损 PNG；`dec` 粘贴 PNG 的 `data URL` 或 `Base64` 还原文本。",
    tips: [
      "像素必须通过无损 PNG 保存，任何 JPEG 有损压缩都会破坏 `G`/`B` 通道精确码点值。",
      "因全黑像素 `(0, 0, 0)` 用作终止符，原文中不可包含 `NUL`（`U+0000`）字符，超出 `U+FFFF` 的 Emoji 会被替换为 `U+FFFD`。",
    ],
  },

  nearestExtract: {
    what: "近邻法图片隐写提取：按最近邻插值算法将大图按比例降采样（`10%`–`50%`），还原隐藏在等距采样像素格子中的小图。",
    principle: "与 Python PIL `resize(..., NEAREST)` 采样索引公式一致：设缩放步长 $s = W_{\\text{src}} / W_{\\text{dst}}$，输出第 $i$ 个像素直接取原图索引\n\n$$\\mathrm{idx}(i) = \\lfloor i \\cdot s + s / 2 \\rfloor$$\n\n最近邻不做双线性插值混合，完美保留硬边缘，恰好把隔 $k$ 像素嵌一次的隐藏图案无损抽取出。",
    usage: "粘贴 PNG 的 `data URL` 或 `Base64`；`scale` 留空一次性输出 `10%`、`20%`、`30%`、`40%`、`50%` 五档降采样 PNG，亦可手动填入 `10` 或 `0.1` 等比例。",
    tips: [
      "遇到高分辨率噪点图或细密网格图时，缩小查看往往比放大更有效，建议先留空 `scale` 一次性扫完五档结果。",
    ],
  },

  bin2img: {
    what: "二进制转图片：将 `0`/`1` 比特流按指定行宽排布渲染为黑白像素点阵 PNG，常用于识别隐藏文字、条码或二维码位流。",
    principle: "去除非 `0`/`1` 字符后按行宽 `width` 换行排布二维点阵（默认 `1` 对应黑像素、`0` 对应白像素，勾选 `invert` 互换），每个比特放大为 `scale x scale` 像素块编码为无损 PNG。",
    usage: "粘贴 `0`/`1` 二进制串，设置图像列宽 `width`（`0` 自动取总位数平方根近值）、缩放倍数 `scale`（默认 `4`）与反色开关 `invert`。",
    tips: [
      "若比特总长恰好为 `W x H` 的合成数，建议枚举总长度的因数（尤其是 `21`/`25`/`29`/`33` 等常见二维码版本边长）尝试对齐 `width`。",
    ],
  },

  bmpPalette: {
    what: "BMP 调色板隐写分析：静态解析 1/4/8-bit 索引色彩 BMP 文件头与调色板（`BGRA` 四字节表项），多角度自动扫描藏匿在调色板中的隐写载荷。",
    principle: "索引 BMP 的像素仅存调色板下标，而每个调色板表项固定占 4 字节 `(B, G, R, A)`。本分析器依次运行四项检测：\n\n1. **调色板 LSB**：按 `lsbChannels`（默认 `bgr`）抽取表项最低位拼接为字节流（同步测试 `MSB`/`LSB` 位序）。\n2. **索引单调性**：检查调色板是否被刻意打乱顺序编码信息。\n3. **相邻项差值 LSB**：计算相邻调色板颜色分量的差值最低位。\n4. **未引用索引**：找出像素阵列从未使用的僵尸调色板表项数据。",
    usage: "拖入 BMP 文件或粘贴 `hex`/`base64`，可调整 `lsbChannels`、`maxDump`（默认 `64`）与 `showAscii` 输出报告。",
    tips: [
      "当一张索引 BMP 视觉上纯色（所有像素指向同一索引）却有庞大或异常的调色板时，秘密信息几乎必然隐藏在调色板本身。",
    ],
  },

  imageFrosted: {
    what: "图片毛玻璃（Box / Gaussian Blur）：对图像施加半径为 `radius` 的滑动窗口平滑模糊滤波，压制高频细节仅保留低频轮廓。",
    principle: "对于半径 $r$，每个像素取以它为中心的 $(2r + 1) \\times (2r + 1)$ 方形邻域像素通道平均值：\n\n$$\\bar{p}(x,y) = \\frac{1}{|W|}\\sum_{(u,v)\\in W} p(u,v)$$\n\n采用可分离卷积拆分为横向滑窗平均与纵向滑窗平均两步执行（时间复杂度 $O(W \\cdot H)$ 与半径无关）；多遍盒模糊叠加逼近高斯模糊。",
    usage: "拖入图片，选择滤波类型 `type`（`Fast`/`Gaussian`）与半径 `radius`（`1`–`20`，默认 `4`），输出预览与可下载 PNG。",
    tips: [
      "从信号处理角度看，盒模糊属于低通滤波器；若原图经处理后与毛玻璃模糊结果做 `imageDiff` 差值，可反向突出高频边缘与隐写噪点。",
    ],
  },

  gifCompose: {
    what: "GIF 合成：使用内置纯 JS GIF89a 编码器，将多张图片按指定帧延时与循环次数合成为动态 GIF 文件。",
    principle: "编码流水线包括四步：\n\n1. **全局调色板**：若全帧唯一颜色数 `<= 256` 则直接无损建表，否则采用中位切分（Median Cut）量化至 256 色并按 RGB555 网格最近色映射。\n2. **帧延时控制**：每帧写入 Graphic Control Extension 块，延时单位为厘秒（`1 cs = 10 ms`）。\n3. **LZW 压缩**：按 GIF 变长码 `LSB-first` 装包（满 `4096` 码发 `CLEAR` 重置）。\n4. **循环控制**：写入 `NETSCAPE2.0` 应用扩展块（`loop=0` 为无限循环）。",
    usage: "拖入首张图片并在 `extraImages` 按行填入其余图片 `Base64`/`data URL`（至少 `2` 张），设置每帧延时 `delay`（毫秒，默认 `100`）、循环次数 `loop` 与异尺寸适配方式 `fitMode`（`scale`/`pad`）。",
    tips: [
      "GIF 帧延时最小粒度为 `10 ms`（1 厘秒），如 `100 ms` 与 `109 ms` 均编码为 `10` 厘秒；多数浏览器对 `< 20 ms` 延时会自动回退为 `100 ms`。",
      "与 `gifFrames` 构成双向编解码闭环；黑白二维码或线条图（颜色 `<= 256`）可实现无量化失真合成。",
    ],
  },

  qrGen: {
    what: "QR 码生成：纯 JS 实现 QR 二维码编码，生成标准 `0`/`1` 矩阵 JSON（`1` 代表黑模块、`0` 代表白模块），便于结构分析与喂给 `qrDecode` 验证。",
    principle: "依据 ISO/IEC 18004 标准编码流程：\n\n1. 按数据内容选择编码模式（数字/字母数字/字节）生成比特流。\n2. 按所选纠错等级 `ecl`（`L` 7% / `M` 15% / `Q` 25% / `H` 30%）生成 Reed-Solomon 纠错码字。\n3. 填充寻像图案（三个角大回字标）、定位图形与之字形数据位，并应用最佳数据掩码保证黑白均衡。",
    usage: "输入待编码文本，设置纠错等级 `ecl`（默认 `M`）、版本号 `version`（`0` 自动）、掩码编号 `mask`（`-1` 自动）与渲染比例 `scale`，执行 `encode`。",
    tips: [
      "高纠错等级 `H` 可容忍高达约 `30%` 码字区域损毁，修复残缺二维码时常配合掩码与 RS 纠错恢复数据。",
    ],
  },

  barcodeIdentify: {
    what: "条码类型判定：根据矩阵结构或数字串长度、字符集与校验和规则识别一维商品条码（`EAN`/`UPC`/`ISBN`/`Code39` 等）或二维矩阵码（`QR`/`Aztec`/`DataMatrix`）。",
    principle: "2D 码依据寻像特征与矩阵宽高判别；1D 码依据长度与模数校验方程验证（例如 `EAN-13`/`UPC-A` 采用模 `10` 加权和校验，`ISBN-10` 采用模 `11` 加权校验 $\\sum_{i=1}^{10} (11-i)d_i \\equiv 0 \\pmod{11}$，`Code39` 检查 `*` 起止标记）。",
    usage: "粘贴条码矩阵文本或一维条码数字/字符串直接运行（无额外参数），输出候选类型及校验结果。",
    tips: [
      "不确定未知矩阵或数字串属于哪种条码标准时，先用本工具快速分诊再做针对性解码。",
    ],
  },

  qrDecode: {
    what: "QR 码解码：从 `0`/`1` 矩阵反解 QR 二维码原始文本，完整执行寻像定位、格式信息读取、去掩码、Reed-Solomon 纠错与模式还原。",
    principle: "严格执行 ISO/IEC 18004 逆向流程：定位三个角寻像图案确定旋转方向与网格尺寸 -> 读取格式信息解析掩码号与纠错级 -> 按之字形从右下角读取比特并异或消除掩码 -> 使用 `GF(2^8)` Reed-Solomon 解码器纠正传输/污损错误码字 -> 按模式指示符恢复原文。",
    usage: "粘贴 QR `0`/`1` 矩阵文本，可选开启 `verbose` 查看详细纠错与格式诊断报告，执行 `decode`。",
    tips: [
      "矩阵黑白反转（`0`/`1` 互换）或镜像翻转会导致寻像失败，需先用 `qrParse` 检查矩阵结构。",
    ],
  },

  audioLsb: {
    what: "音频 LSB 提取：从 WAV（PCM）音频每个采样的最低有效位抽取隐藏比特流并尝试还原文本或十六进制。",
    principle: "对于位深 $D \\in \\{8, 16, 24, 32\\}$ 的线性 PCM 采样，修改每个样本最低 $k$ 比特仅产生极小量化底噪（人耳难以察觉）。设采样帧数为 $F$、所选声道数为 $N_{\\text{ch}}$，提取端按 `帧 -> 选中声道 -> 低 k 位 (MSB-first)` 抽取总计 $C = F \\cdot N_{\\text{ch}} \\cdot k$ 比特并按 8 位组字节。",
    usage: "拖入 WAV 文件（或通过 `inputEnc` 粘贴字节），设置每样本抽取位数 `lsbBits`（默认 `1`）、声道 `channel`（`all`/`0`/`1`）与最大读取字节数 `maxBytes`（默认 `4096`）。",
    tips: [
      "提取前建议先用 `wavHeader` 确认音频真实位深、声道数与 `data` 块偏移；`lsbBits` 或 `channel` 参数错配会解出乱码。",
    ],
  },

  audioLsbEmbed: {
    what: "音频 LSB 嵌入（出题）：将秘密载荷按位写入 WAV 封面（或原始 PCM）采样最低有效位，生成可下载的隐写 WAV（与 `audioLsb` 严格双向配套）。",
    principle: "按帧遍历选中声道样本，将载荷比特流写入每个样本的低 $k$ 位（`lsbBits`），总可容纳载荷容量为：\n\n$$C_{\\text{bits}} = F \\cdot |C_{\\text{ch}}| \\cdot k, \\qquad C_{\\text{bytes}} = \\left\\lfloor \\frac{C_{\\text{bits}}}{8} \\right\\rfloor$$\n\n容量不足时显式报错并报告所需位数与可用容量；本格式为线性 PCM LSB 位流，不兼容 `steghide` 或 `SilentEye`。",
    usage: "拖入封面 WAV（或原始 PCM 配 `rawChannels`/`rawRate`/`rawBits`），填入 `payload`（可选 `payloadEnc`），设置 `lsbBits` 与 `channel` 后运行下载隐写 WAV。",
    tips: [
      "提取侧使用 `audioLsb` 时，必须传入完全一致的 `lsbBits` 与 `channel` 参数。",
    ],
  },

  sstvIdent: {
    what: "SSTV 模式识别：分析业余无线电慢扫描电视（Slow-Scan Television）音频中的 `1200 Hz` 同步脉冲与 `VIS`（Vertical Interval Signaling）模式标识音调，判定具体 SSTV 制式。",
    principle: "SSTV 图像音频在图像扫描行之前先发送一段 `1200 Hz` 同步引导脉冲与编码模式编号的 `VIS` 比特音调序列（`1100 Hz` / `1300 Hz`）。检测这段前导信令即可区分 `Robot`、`Scottie`、`Martin`、`PD` 等常见制式（本工具仅作模式识别提示，不执行图像像素解调）。",
    usage: "输入 SSTV 音频数据（`inputEnc` 支持 `auto`/`hex`/`base64`/`utf8`），输出检测到的同步头与候选 SSTV 模式。",
    tips: [
      "音频频谱图呈规则横条纹扫描结构且开头带有特征尖锐脉冲音时，多为 SSTV 信号；出图可使用 `RX-SSTV` 或 `QSSTV` 解调。",
    ],
  },

  zeroWidth: {
    what: "零宽字符隐写（Kei Misawa `radix-N`）：将秘密信息编码为不可见 Unicode 零宽字符序列并嵌入可见载体文本，支持自定义字符集与二进制模式。",
    principle: "将秘密文本每个 `UTF-16` 码元（16 位）转换为基数 $N = |\\Sigma|$ 的定长 $d = \\lceil 16 / \\log_2 N \\rceil$ 位数字并映射至字表 $\\Sigma$（默认 `default` 四字符字表 `U+200C`/`U+200D`/`U+202C`/`U+FEFF`，对应 $N=4$，每个码元固定占 $16 / 2 = 8$ 个不可见字符）；若使用 `customChars`（支持 `2`–`36` 个不重复 BMP 字符）则按对应定长进制映射，确定性插在载体之后（预设 `zwsp3`/`zwspFull5` 与 `zwsp-steg-js` 双向互通）。",
    usage: "主输入框填写秘密消息，`cover` 填可见载体，`charset` 选预设或用 `customChars` 自定义字符表（非空优先）；默认仅允许不可见字符，如需测试可见字符表可勾选 `allowNonInvisible`。",
    tips: [
      "自定义字表解码时的字符顺序必须与编码时完全一致，且可见载体本身不得包含字表中的任何字符。",
      "富文本编辑器或社交平台转发可能过滤零宽字符导致载荷残缺报错；参考实现：[Unicode Steganography](https://330k.github.io/misc_tools/unicode_steganography.html)。",
    ],
  },

  zwTags: {
    what: "Unicode Tag 走私：利用已废弃且不可见的 Unicode Tags 区块（`U+E0000`–`U+E007F`）隐藏 ASCII/UTF-8 文本，常用于隐藏水印或 LLM 提示词注入测试。",
    principle: "每个字节/ASCII 字符 $b \\in [\\text{0x00}, \\text{0x7F}]$ 加上区块基址偏移映射为不可渲染的 Tag 码点：\n\n$$\\mathrm{cp} = \\text{0xE0000} + b$$\n\n这组字符在绝大部分终端与网页字体中不占宽且不显示，但随纯文本复制粘贴完整保留。",
    usage: "`encode` 将输入文本编码为 Tag 隐藏流并可附在 `cover` 载体之后；`decode` 提取并还原隐含字节。",
    tips: [
      "检测不可信来源粘贴的短文本是否夹带 Tag 走私指令时，可先用 `charInspect` 查看是否存在 `U+E00xx` 码位。",
    ],
  },

  zwVarSel: {
    what: "变体选择器隐写（Variation Selectors）：利用 Unicode 变体选择器在单个可见字符（如 Emoji）后面挂载任意长度的完整隐藏字节流。",
    principle: "Unicode 定义了两组共 $16 + 240 = 256$ 个变体选择器，恰好与单字节 `0x00`–`0xFF` 的 `256` 种取值形成一一双射：\n\n$$b \\in [0, 15] \\mapsto \\text{U+FE00} + b, \\qquad b \\in [16, 255] \\mapsto \\text{U+E0100} + (b - 16)$$\n\n渲染引擎通常仅绘制前导基字符并忽略后续无效变体选择器序列，但底层 UTF 字符串会完整保存全部隐藏字节。",
    usage: "`encode` 将明文编码为变体选择器序列附加到 `cover`（默认为单个字符）之后；`decode` 从文本抽出所有变体选择器还原字节。",
    tips: [
      "若发现单独一个 Emoji 或字母复制出来却占用了成百上千字节长度，极可能挂载了变体选择器隐写序列。",
    ],
  },

  emojiSubst: {
    what: "Emoji 替换隐写（`emoji-aes` 替换层）：将 `Base64` 字符表经循环旋转偏移 `rotation` 后映射为 `65` 个 Emoji 表情字符（不含 AES 加密层）。",
    principle: "首先将输入按 `Base64` 字符表（64 字符 + `=` 共 `65` 项）切分，按索引 $i' = (i + \\text{rotation}) \\bmod 65$ 循环偏移后替换为对应 Emoji 表情；解码时逆向旋转并查表回 Base64 还原。",
    usage: "设置循环旋转偏移 `rotation`（默认 `0`），执行双向转换。",
    tips: [
      "若密文由 `Base64` 长度分布规律的 Emoji 组成但没有密钥可填，先试用本算子及枚举 `rotation`；若题目完整使用过 `emoji-aes` 加密还需先解密 AES 层。",
    ],
  },

  tadpole: {
    what: "蝌蚪文：将明文编码并附加校验和后包裹进一串形似小蝌蚪的阿拉伯文古兰经注释装饰符号（`U+06D6`–`U+06EC`），支持 `tadpole` 与 `b64` 两种格式。",
    principle: "编码将有效载荷拆解映射至 `U+06D6`–`U+06EC` 组合记号区间并写入校验和防止传输截断；解码先剥离装饰字符并验证校验和一致后再还原明文。",
    usage: "选择格式 `format`（`tadpole` 或 `b64`），执行双向编解码。",
    tips: [
      "视觉上呈一团密集浮动的阿拉伯文顶标小符号时即为蝌蚪文；若校验和不通过说明密文遭到了裁剪或损坏。",
    ],
  },

  cloakify: {
    what: "Cloakify 词表隐写提取：将每行一个单词的文本伪装隐写串按 `65` 词密码表还原为标准 `Base64` 字符串并自动解码文本或二进制文件。",
    principle: "Cloakify 隐写将标准 `Base64` 的 `65` 个符号（`A-Z`, `a-z`, `0-9`, `+`, `/`, `=`）逐一替换为词表对应行号的英文单词或日常短语。本提取器读取输入每行单词反查词表序号，容错补全尾部 `=` 后执行 Base64 解码；若结果非可打印文本则按文件头魔数推断扩展名生成下载产物。",
    usage: "主输入框粘贴按行排列的隐写单词列表，在 `wordlist` 参数粘贴对应的 `65` 行词表（默认按 `a-z A-Z 0-9 + / =` 或标准 Base64 映射顺序对齐）。",
    tips: [
      "隐写文本与词表必须保持「每行一项」，且词表须完整包含第 65 个补位符 `=` 对应的词。",
      "若词表中存在未匹配的词，报错信息会直接列出未命中词行便于排查词表错位。",
    ],
  },

  ttiDecode: {
    what: "TTI 隐写解码：从 4 电平像素数值流（标准四值 `63`/`127`/`191`/`255`）提取每像素 `2` 比特数据，每 `4` 个样本拼回 `1` 字节。",
    principle: "每个采样值编码 `2` 比特数据：标准规范将像素灰阶四档映射如下（即仅保留每字节高 2 位）：\n\n```text\n63 -> 00  |  127 -> 01  |  191 -> 10  |  255 -> 11\n```\n\n当输入序列恰由其他 4 个独立数值构成（不含任何标准四值）时，解码器自动按数值升序映射为 `00`/`01`/`10`/`11`；每 `4` 个数值（$4 \\times 2 = 8$ 比特）拼为一个字节，尾部不足 8 比特丢弃并报告。",
    usage: "输入以空格或换行分隔的整数像素序列（无额外参数），解码还原文本或按魔数推断生成二进制下载文件。",
    tips: [
      "只有序列中完全不出现 `63`/`127`/`191`/`255` 且恰好只有 4 种不同整数时，才会触发自适应升序映射兜底。",
    ],
  },

  zeroWidthLib: {
    what: "零宽字符 `zero-width-lib`：使用 `6` 个不可见 Unicode 字符构建五进制编码（5 个数字字符 + 1 个分隔符），将秘密文本插入可见载体首字符之后。",
    principle: "将隐藏文本每个字符的 Unicode 码点转换为 `5` 进制数字序列，每位数字 $d \\in \\{0, 1, 2, 3, 4\\}$ 依次映射为 `U+200E`、`U+200F`、`U+200C`、`U+200D`、`U+FEFF`，字符之间使用 `U+200B` 分隔，整段不可见序列固定插在载体首字符之后。",
    usage: "`encode` 时主输入填可见载体、参数 `hidden` 填秘密文本；`decode` 直接粘贴含零宽序列的文本即可提取。",
    tips: [
      "不同于 4 字符 `radix-4` 的 `zeroWidth`，本算法采用 `5` 进制 + `U+200B` 分隔符且包含方向标记 `U+200F` 与 `U+FEFF`。",
      "复制文本时尽量使用纯文本环境，避免双向控制字符 `U+200F` 被富文本编辑器重排或过滤。",
    ],
  },

  acrostic: {
    what: "藏头/藏尾/藏中隐写：将秘密消息字符分别隐藏或提取于载体每一行、每一句或每个单词的首位（`head`）、末位（`tail`）或中间位（`mid`）。",
    principle: "按 `mode`（`line`/`sentence`/`word`）将载体切分为独立文本单元，依据 `pos`（`head`/`tail`/`mid`）将消息第 `i` 个字符写入或读出第 `i` 个单元的对应位置；当载体单元数量不足时编码自动补占位行以保障严格可逆。",
    usage: "填好可见掩护文本 `cover`，选定切分单元 `mode` 与位置 `pos` 执行双向加解密。",
    tips: [
      "`word` 模式特别适合英文藏头句（每个单词首字母拼成秘密单词）；中文诗词藏头/藏尾/藏中常用 `line` 或 `sentence` 模式。",
      "因属于语义级字符位置置换，无法靠统计熵值自动检测，需人工观察句首或词首规律。",
    ],
  },

  everyN: {
    what: "等距取字隐写：每隔 `n` 个字符埋入一个秘密字符（第 $n, 2n, \\dots$ 个位置即秘密字符），通过固定步长采样提取。",
    principle: "编码时在每 `n - 1` 个载体字符后插入 `1` 个秘密字符（要求载体长度 $\\ge (n - 1) \\cdot |M|$，且限制 $n \\ge 2$，`n=1` 自动调整为 `2`）；解码时按 $0$-起始下标 $n - 1, 2n - 1, \\dots$ 抽取拼接即可还原消息。",
    usage: "填写掩护载体 `cover` 与间距参数 `n`（默认 `3`），执行双向编码与提取。",
    tips: [
      "`n` 越大隐藏越分散，但所需的载体文本最小长度 $(n - 1) \\cdot |M|$ 也随之线性增长。",
    ],
  },

  caseBitStego: {
    what: "大小写位隐写：利用英文载体字母的大小写承载二进制比特（大写 `= 1`，小写 `= 0`），自带 `32` 位长度头实现无参数自洽解码。",
    principle: "编码将秘密消息 UTF-8 字节前置 `32` 位大端长度头构成 $32 + 8|M|$ 比特流，遍历载体中所有英文字母按比特流设置大小写（非字母字符如数字、标点与空格原样跳过）；解码时无需额外参数，先从前 `32` 个字母读出字节长 $|M|$，再向后读取 $8|M|$ 个字母比特还原原文。",
    usage: "编码时在 `cover` 提供含至少 `32 + 8 * 字节数` 个英文字母的文本；解码时直接粘贴含大小写变化的文本即可（无需额外参数）。",
    tips: [
      "由于编码携带 `32` 位自描述长度头，载体最少需要超过 `32` 个英文字母才能藏入哪怕 `1` 个字节的秘密。",
    ],
  },

  nthChar: {
    what: "第 N 字隐写：藏头隐写的通用化版本，将秘密字符隐藏或提取于每行、每句或每个词的第 `n` 个字符位置（`n=1` 即标准藏头）。",
    principle: "按分隔方式 `sep`（`line`/`sentence`/`word`）将载体拆分为单元列表，将第 `i` 个秘密字符替换或提取自第 `i` 个单元的第 `n` 个位置（不足时编码自动补位保证可逆）。",
    usage: "填写掩护载体 `cover`、字符位置序号 `n`（`1` 起算，默认 `1`）与切分粒度 `sep`，执行双向转换。",
    tips: [
      "当 `n = 1` 且 `sep = line` 时，等价于经典逐行藏头诗。",
    ],
  },

  wordSpacingBits: {
    what: "词距位隐写：利用英文单词之间的空格个数编码二进制比特（单空格 `= 0`、双空格 `= 1`），内置 `32` 位长度前缀实现自洽解码。",
    principle: "将秘密文本转 UTF-8 字节并在前端拼接 `32` 位大端字节长度头，形成总长 $32 + 8|M|$ 比特的数据流；逐一修改载体文本中单词间隙的空格数目（`1` 个空格表 `0`，`2` 个空格表 `1`），解码时无需密钥或长度参数直接读取长度头还原。",
    usage: "编码在 `cover` 填入至少包含 `32 + 8 * 字节数` 个单词间隙的英文文本；解码直接粘贴携带词距变化的文本运行。",
    tips: [
      "在比例字体（网页常见排版）中单双空格肉眼差异极小，但在等宽字体下较易被察觉。",
      "若文本中连续出现双空格，自动化检测会标记轻度可疑。",
    ],
  },

  outguess: {
    what: "OutGuess 0.4 隐写（双向）：严格兼容原版 CLI `-d`/`-k`/`-r` 语义的经典隐写工具，支持 JPEG 量化 DCT 系数 LSB 与 PNM（`P2`/`P3`/`P5`/`P6`）像素位双向嵌入提取。",
    principle: "由 Niels Provos 设计，结合密码学伪随机选位、统计保真与纠错编码：\n\n1. **选位 PRNG**：口令 `key` 经 `MD5` 派生 `ARC4` 流，伪随机挑选非零量化 DCT 系数（JPEG）或像素位（PNM）的最低位嵌入，避免产生新的零系数。\n2. **统计保真（`foil` / `-F+`）**：默认开启，在嵌入后微调未修改系数补偿一阶直方图统计特征以对抗卡方检测。\n3. **Golay 纠错**：可选 `(23, 12, 7)` 二进制 Golay 码（可纠正每码字至多 $t = 3$ 比特错误），容量减半且编解码两侧必须一致。\n\n重要限制：载荷**无独立 MAC 认证标签**，仅靠长度头合理性判定，因此错误口令仍有概率吐出随机乱码字节。",
    usage: "`encode` 拖入 JPEG/PNM 载体、填入消息 `message` 与口令 `key`，可选 JPEG 质量 `quality`（`75`–`100`，默认 `75`）与 `foil`；`decode` 拖入隐写产物并填入相同口令。",
    tips: [
      "JPEG 嵌入后会按设定 `quality`（默认 `75`）重新 Huffman 编码，产物字节与原图不同属于正常现象。",
      "原版对 `.jpeg`/`.pgm` 扩展名敏感且 PNM 头要求单 `LF` 换行（不能带 `CRLF`）；本工具前端已按文件魔数自动分派并拦截 `0` 字节空载荷缺陷。",
      "不要把「解码输出了非空字节」等同于「口令一定正确」（实测错口令有约 10% 概率撞中合理长度头）；OutGuess 0.2/0.13 与第二载荷（`-K`/`-D`/`-E`）不在支持范围。",
    ],
  },

  steghide: {
    what: "steghide 0.5.1 隐写（双向）：基于本地 WASM 引擎实现与经典 steghide 工具互通的 JPEG（DCT 系数）与 WAV（PCM 样本位）口令加密隐写。",
    principle: "载荷经过可选压缩与口令派生对称加密后，采用图灵囚禁式图论配对交换算法分散改写载体最低位（保留一阶直方图分布不变），口令同时决定伪随机选位与加密密钥。注意：载荷同样**不带独立认证 MAC**，提取出字节不代表数学上绝对验证了口令真伪。",
    usage: "`encode` 选 JPEG 或 WAV 载体、填写 `message` 与口令 `key` 生成隐写文件；`decode` 上传隐写载体并用相同口令提取。",
    tips: [
      "`steghide` 仅支持 `JPEG`、`BMP`（原版）/ `WAV` 等有限载体——本工具核心支持 **JPEG 与 WAV**，不支持 `PNG`。",
      "完全离线本地 WASM 执行，不会上传任何载体或口令；steghide 上游项目采用 GPL 协议。",
    ],
  },
};
