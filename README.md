<p align="center">
  <b>简体中文</b> · <a href="./README_EN.md">English</a>
</p>

<p align="center">
  <img src="./public/icons/logo.png" width="120" height="120" alt="码小妹 · EBCrypto" />
</p>
<h1 align="center">
  <span>码小妹 · EBCrypto</span>
</h1>
<p align="center">
  <span align="center">本地优先、零外发的编解码 / 加解密 / 隐写分析工具箱：一千多种注册操作覆盖 28 类能力，绝大多数在浏览器本地运行，Windows 另可启用本地桥能力，macOS / Linux 提供双击启动器。</span>
</p>

<p align="center">
  <a href="https://github.com/Henglie/EBCrypto/stargazers"><img src="https://img.shields.io/github/stars/Henglie/EBCrypto?style=flat-square" alt="GitHub Repo stars" /></a>
  <a href="https://github.com/Henglie/EBCrypto/blob/main/LICENSE"><img src="https://img.shields.io/github/license/Henglie/EBCrypto?style=flat-square" alt="GitHub License" /></a>
  <a href="https://github.com/Henglie/EBCrypto/releases"><img src="https://img.shields.io/github/v/release/Henglie/EBCrypto?style=flat-square" alt="GitHub Release" /></a>
</p>
<p align="center">
  <a href="https://github.com/Henglie/EBCrypto/issues"><img src="https://img.shields.io/github/issues/Henglie/EBCrypto?style=flat-square" alt="GitHub Issues" /></a>
  <a href="https://github.com/Henglie/EBCrypto/pulls"><img src="https://img.shields.io/github/issues-pr/Henglie/EBCrypto?style=flat-square" alt="GitHub Pull Requests" /></a>
  <a href="https://github.com/Henglie/EBCrypto/network/members"><img src="https://img.shields.io/github/forks/Henglie/EBCrypto?style=flat-square" alt="GitHub forks" /></a>
</p>

> [!WARNING]
> 本工具仅供 CTF 学习、竞赛与安全研究使用。请勿将其用于任何违法违规、侵犯他人权益或可能给你自己带来麻烦的用途。使用者需自行承担因不当使用产生的一切后果。
> 如果你在使用中发现 Bug、算法结果异常或文档缺失，欢迎提交 Issue，最好附上输入样例、期望输出和复现步骤。

## 快速下载

> 核心处理本地运行、零外发。下载解压后按平台双击 `Start-Windows.exe`、`Start-macOS.command` 或 `Start-Linux.sh`。原生静态服务无需 Python；CLI / MCP 仍需 Node.js，Python 工具功能另需本机 Python。也可使用 `GenericStart.py`（需 Python 3）。

| 网盘 | 链接 | 提取码 |
|---|---|---|
| 百度网盘 | https://pan.baidu.com/s/1Uqq_ONMBG9qA0dJvUG53Og?pwd=0000 | 0000 |
| 夸克网盘 | https://pan.quark.cn/s/3b7e573b19c0 | 无 |

当前版本 **v0.2.0-beta**（最新正式版 **v0.1.16**）。源码始终以 GitHub 仓库为准：[github.com/Henglie/EBCrypto](https://github.com/Henglie/EBCrypto)。

## 更新日志

**v0.2.0-beta（开发中）**

- 新增功能：AEGIS 六组 AEAD / AEGISMAC 与 AEGIS-256-SIV；LovelyPic 增加本地马赛克文字候选比对。
- 新增功能：多语种凯撒，支持 Unicode 文字分环（171 项文字中英文说明与高频置顶）、中文常用基本汉字（BMP 20,992 字）与 11 组语言预设及自定义字符环。
- 新增功能：JPEG 宽度篡改检测与修复、GIF 宽高检测，支持像素/MCU 约束校验、手动修复、候选批量 ZIP 导出与宽高范围爆破；StegSolve 帧浏览新增帧间隔列表与一键复制，帧时序隐写支持 APNG UTF-8 解码。
- 新增功能：统一 RSA CTF 与智能诊断工作台（普通/极简双 UI，融合自由粘贴自动抽参/符号表达式求解、结构化多组格、26 类 RsaCtfTool 离线纯 JS 攻击编排、多公钥/密文导入与 PKCS#1/PKCS#8 私钥 PEM 导出）；重做国密与密码弱点智能诊断（一键示例直出结果、预检芯片单项触发、分组密钥流自动解密、居中操作栏与结果直达算子）。
- 优化：普通工作台与首页输入框实时显示 Unicode 码点字符数；输入/输出编码下拉菜单随页面深浅主题同步配色。
- 修复：按住查看原图释放恢复；修正 LovelyPic DPI 回显、音乐输入器工具栏遮挡及窄屏控件布局。
- 修复：配方顺序卡片窄栏裁切与编辑工具栏遮挡；优化手机视口及软键盘适配。
- 修复：默认离线缓存缺少启动依赖时重载白屏。
- 修复：藏文、维吾尔文、蒙古文与壮文未译条目统一使用中文基底，保留已有译文与技术专名。
- 优化：配方拖入虚线内收；扩展页拨动开关与可恢复的 CTF 内容屏蔽；OLC 与对跖点采用无国界坐标图。
- 优化：重绘 118 元素高清矢量周期表，同步图鉴与中英科普。
- 优化：统一 LovelyPic 标准控件及共享弹簧交互；30 套主题支持四圆预览，点缀色用于导航、次操作与选择状态，文字按背景对比度配对。
- 验证：通过图像工作台双界面、明暗主题交互与离线回归；PNG IDAT 宽高恢复、JPEG 宽度篡改修正与 GIF 宽高检测已合入，并完成离线资源、损坏 LZW 与参数边界回归。

完整历史见 [CHANGELOG.md](./CHANGELOG.md)。

## 项目简介

**码小妹（EBCrypto）的北极星**：从 CTF 编解码转向通用密码学工具箱——既让初学者看懂每个算法，也让专业工作者拿它做日常加解密、编解码与标准合规核对。坚持超级跨平台（Windows / macOS / 主流 Linux / 国产信创 Linux / 鸿蒙与开源鸿蒙），纯前端、零外发、不引入平台绑定依赖。每一份算法实现都要能被人直接摘出来当权威源：零 UI 依赖、纯函数、注释写清标准编号＋版本＋权威实现出处、过官方测试向量、按标准要求补齐功能。

后续开发继续在 `0.2.0-beta` 线推进（独立窗口单文件发行、鸿蒙原生版与双语离线手册按各自里程碑推进）。仓库地址迁移另行进行，当前链接仍使用现有仓库。

`码小妹`（英文名与仓库名 `EBCrypto`，旧名「恒烈 CTF 编码工具箱」/ EBCTFCodeBox）是一个以 CTF 场景为入口、面向通用编解码与密码学需求的本地优先工具箱。

它把编码、古典密码、现代加密、哈希校验、进制转换、密码分析爆破、隐写图像等能力汇聚到一个页面里。核心计算在浏览器本地完成，不上传用户输入；Windows 可选启用本地桥。目标是兼顾赛场解题、密码学学习与日常工具需求。

核心设计：

- 原生 ES module，无框架、无构建步骤
- C / emscripten 编译的 WASM 承担高性能算法
- Material 3 温和红主题，暗 / 亮色切换
- 内置天珩全字库，冷僻字符照样显示
- 20 种语言

---

## 特点

- **本地优先 · 零外发**：原生 ES module，无框架、无构建步骤。核心编解码在浏览器本地执行，不上传用户输入；「外链」只生成 URL。PWA 更新仅下载本站资源，本地桥只访问 `127.0.0.1`，外部 AI 仅在用户主动配置 endpoint 后启用。
- **一把梭智能解码**：粘贴或拖入内容，自动识别可能的编码链并给出候选解码结果，支持 crib 目标特征过滤与深度爆破。
- **一千多种注册操作 · 28 分类**：覆盖 Base、文本传输与处理、花式 CTF、深奥编程语言、中文本土、古典密码、现代密码、格密码、后量子密码、零知识证明、哈希校验、密码分析、文件与多媒体处理、隐写及教学演示。完整清单由 registry 自动生成；另有数百个操作通过官方扩展包按需加载。
- **解码强度四件套**（v0.1.2）：强度档位 + 自定义算法池 + **暴力爆破独立通道**（XOR/凯撒/字典/彩虹表/HMAC/PBE/Playfair/ZIP/CRC32/bkcrack，结果单独归组展示不污染主排序）+ **解析层数 1~3 选择**。
- **宽松判定模式**（v0.1.2）：增强/极强/最强/自定义档只按字符种类数放行算法，变体编码题（「喵呜」表 0/1、emoji 表二进制）也能参与解码；默认/快速档保持严格定义域识别。
- **密钥+密文一键尝试**：给定密文与密钥，自动枚举 AES/DES/3DES/RC4/XOR/Fernet × 多种模式 × 多种编码组合。
- **文件拖入分析**：拖入文件自动检测类型、附加数据、图像宽高异常等；JPEG / GIF 尺寸异常可进入检测、报告与修复流程。
- **全 Unicode 显示**：内置天珩全字库，按 Unicode 平面按需加载，生僻字、古文字、Emoji 均可正常显示。
- **科普卡算法互链**：科普正文提到本工具已有的算法时，自动链到对应 op 页（新标签页打开）；只认高置信名称/别名，跳过书名、代码、公式与泛词。
- **Material 3 温和红主题**，暗/亮色切换，20 种语言。

> 想看完整的功能介绍与场景演示，见 [`docs/introduction.md`](./docs/introduction.md)。

## 界面预览

<p align="center">
  <img src="docs/images/one-click-decode.png" alt="一把梭 · 智能解码" width="80%" />
</p>

<p align="center"><i>一把梭 · 智能解码：粘进去自动识别编码链并给出候选结果</i></p>

<p align="center">
  <img src="docs/images/file-parse-demo.gif" alt="文件解析演示" width="80%" />
</p>

<p align="center"><i>拖入文件自动识别类型 + 剥离附加数据</i></p>

<p align="center">
  <img src="docs/images/recipe-chain-demo.gif" alt="配方链演示" width="80%" />
</p>

<p align="center"><i>配方链：把多个算法串成一条可视化流水线</i></p>

<table>
  <tr>
    <td><img src="docs/images/code-image-gallery.png" alt="图形编码图鉴" /></td>
    <td><img src="docs/images/edu-card-demo.png" alt="密码学教学科普卡" /></td>
  </tr>
  <tr>
    <td align="center"><i>图形编码图鉴 · 258 张对照表</i></td>
    <td align="center"><i>每个算法附带 edu 科普卡</i></td>
  </tr>
  <tr>
    <td><img src="docs/images/about-light.png" alt="亮色主题" /></td>
    <td><img src="docs/images/about-dark.png" alt="暗色主题" /></td>
  </tr>
  <tr>
    <td align="center"><i>亮色主题</i></td>
    <td align="center"><i>暗色主题（Material 3 昼夜切换）</i></td>
  </tr>
</table>

## 运行

纯静态，任意静态服务器即可。推荐用附带脚本（双击或命令行）：

```bash
py GenericStart.py     # Windows（用 py，不用 python3）
python3 GenericStart.py # macOS / Linux
```

脚本会同时起静态服务器 + 本地桥（bridge.py，固定 8181，仅 Windows 有实际能力），并用系统默认浏览器打开。桥在同进程后台线程内运行，不弹第二个窗口。

### Linux / macOS 双击启动

与 Windows 的「双击 exe 启动」对等。根目录只放**双击入口**，二进制内核收在 `bin/` 子目录（避免误点）：

| 文件 | 平台 | 用法 |
|---|---|---|
| `Start-Windows.exe` | Windows | **双击**启动本地服务，在默认浏览器中打开网页版（32 位，兼容 64 位与 ARM64 Windows） |
| `Start-macOS.command` | macOS | Finder 里**双击**它 → 自动打开「终端」并进入控制面板 |
| `Start-Linux.sh` | Linux | KDE（Dolphin）直接**双击**；GNOME（Nautilus）右键 → 运行（或属性里勾选「允许作为程序执行」后双击） |
| `bin/launcher-macos` | macOS | universal2 单文件（Apple Silicon + Intel 双架构），由上面的 .command 调起，无需直接点击 |
| `bin/launcher-linux` | Linux | x86_64 ELF，由上面的 .sh 调起，无需直接点击 |

- macOS 用 `.command` 是因为 Finder 双击裸二进制不会打开终端；Linux 各桌面对裸二进制双击行为不一致，`.sh` + 可执行位是通用做法。
- **首次使用**：解压后双击无反应先赋一次执行权限（`chmod +x Start-macOS.command bin/launcher-macos Start-Linux.sh bin/launcher-linux`）；启动器未签名，macOS 首开被 Gatekeeper 拦时在「系统设置 → 隐私与安全性」点「仍要打开」或右键 → 打开。
- **功能与 Windows 一致**：同一套 C 源码，控制面板同为 1 重启服务 / 2 清除占用端口 / 3 本地桥设置 / 4 打开浏览器 / 5 刷新状态 / 0 退出（Linux/macOS 为键盘行式菜单，无鼠标点击与悬停高亮，属终端能力差异）；本地桥、MCP、pyc 反编、环境探测全可用。Windows 专属的 GUI 工具拉起与系统强调色在这两个平台自动降级提示。两份产物已过静态验收（架构/链接依赖/分支指纹/端点串），真机运行验收持续进行。

Windows 独立桌面版 `EBCrypto.exe` 是另一种产物，内嵌工作台，双击直接打开应用窗口，不启动外部浏览器。它不包含在此处的网页版源码包中。

或直接用任意静态服务器指向项目根目录。首版无需 build，改完刷新即生效。

### 无 Python 部署

本项目是纯静态资源，任意 HTTP 服务器均可托管（ES module 要求 http(s) 环境，不能直接双击 `index.html` 用 file:// 打开）。无 Python 或不想用启动脚本时，任选其一：

```bash
npx serve .                    # Node.js（任选端口）
python3 -m http.server 8180    # 已装 Python 3 但不想用启动脚本
php -S localhost:8180          # PHP 内置服务器
```

nginx / Apache / Caddy 等正式 Web 服务器同样可用，需注意两点：

1. `.wasm` 必须以 `application/wasm` MIME 送出，否则浏览器拒收流式编译。
2. 多线程 WASM（如 bkcrack 的 pthread 产物）依赖 `SharedArrayBuffer`，要求下发跨源隔离头：

   ```
   Cross-Origin-Opener-Policy: same-origin
   Cross-Origin-Embedder-Policy: require-corp
   ```

   附带的 `GenericStart.py` 已默认下发这两个头；自建服务器需自行配置。缺失这两个头时，多线程 WASM op 会优雅降级或提示不可用，纯前端功能不受影响。

PWA 已接线（`manifest.json` + `sw.js`）：当前预缓存清单含 1120 项核心运行资源（随版本变化，更新时按校验和增量下载），完成缓存安装后支持核心功能离线使用；大体积按需资产（天珩字库四平面、WASM、IDS 拼字数据、编码对照图、多语言分片、英文科普与 OCR）需先在线加载或安装对应离线包。顶栏“检查更新”目前打开版本页面；Service Worker 的版本激活与跨浏览器离线升级仍持续验证。

## 平台兼容性

| 平台 | 前端功能 | 本地桥（exe 工具） | 启动方式 |
|---|---|---|---|
| Windows | 全功能（主平台） | JPHS / OpenPuff / OurSecret（GUI 启动）+ pyc/exe 本地反编 + 系统强调色同步 | `py GenericStart.py` |
| macOS | 全功能 | 不可用（无 .exe），桥自动跳过，相关 op 灰置提示 | 双击 `Start-macOS.command`，或 `python3 GenericStart.py` |
| Linux | 全功能 | 同 macOS，桥自动跳过 | 双击 `Start-Linux.sh`，或 `python3 GenericStart.py` |
| ChromeOS | 全功能（经 Crostini Linux 容器） | 同 Linux | `python3 GenericStart.py`（Crostini 内） |
| 鸿蒙 / Android / iOS | 全功能（PWA，触屏响应式） | 不可用（移动端无法运行 exe） | 浏览器打开部署地址，可选「添加到主屏幕」 |

说明：
- 「本地桥」指 `bridge.py`（端口 8181，仅 Windows）提供 GUI 启动、pyc/exe 反编与系统强调色等本机能力。桥不可用时，浏览器本地能力仍正常，依赖桥的入口会降级提示。
- 移动端 / 鸿蒙经 PWA 安装后可离线使用；字库 / WASM / 图鉴等大资产按需缓存，首次使用时在线加载一次。
- 桥只监听 `127.0.0.1`，绝不外发，恪守零外发红线。

### 浏览器要求

需支持 ES module、WebAssembly、Web Workers、Service Worker、Web Crypto API、DecompressionStream 的现代浏览器：

- Chrome / Edge 90+
- Firefox 113+
- Safari 16.4+

## 目录结构

开发、分支协作与 PR 流程见 [CONTRIBUTING.md](./CONTRIBUTING.md)：日常开发集成到 `dev`，稳定发布从 `main` 产生。

```
index.html          入口
src/
  main.js           UI 驱动（注册表声明式渲染）
  core/             算法层（纯函数，每个模块自注册进 registry）
  ui/               样式 + 图标 + 字体加载
  i18n/             20 种语言文案（中英静态主表 + 18 动态分片，含 RTL 与四门民族语言）
public/
  icons/            Material Symbols Rounded 图标（SVG）
  fonts/th/         天珩首屏子集 + 4 平面 WOFF2
资料/              算法码表核对资料 + 研究成果（开发资料，不随发行包分发）
```

## 能力总览

> 下方保留注册表生成的完整操作清单；应用内「全部算法」页提供交互检索。

| 能力组 | 代表能力 |
|---|---|
| Base / 文本 / 进制 / 字符集 | Base 家族、URL/HTML 编码、任意进制、字符集转换 |
| 花式 / CTF / 深奥语言 / 中文本土 | 佛曰、熊曰、社会主义核心价值观、Brainfuck、中文电码 |
| 古典密码 | 维吉尼亚、栅栏、Playfair、Enigma |
| 现代密码、格密码与后量子密码 | AES、SM4、ChaCha20、RSA、SM2、SM9、NTRU、ML-KEM |
| 零知识证明 | Schnorr 与批量 DLEQ 证明生成和验证 |
| 哈希 / 校验 | MD5 / SHA 家族、SM3、CRC、HMAC |
| 分析 / 爆破 / 密码攻击 | 频率分析、RSA 攻击、SM2 / SM9 攻击、字典爆破 |
| 压缩 / 归档 / 口令破解 | ZIP / 7z、office2john、hashcat 联动 |
| 取证 / 文件格式 / 数据结构 | pcap、PE / ELF、Protobuf、NBT |
| 图像 / 二维码 / 音频 | 二维码、盲水印、GIF 时序、频谱图 |
| 隐写（文本 / 文件） | 零宽度、LSB、JSteg、F5、steghide |
| 教学演示 | 算法中间态、玩具参数与量子仿真 |

官方扩展包 `dcode-extras` 另有数百个算法和参考表（数学 / 记数 / 文本 / 谜题 / 符号 / 古典），按需加载；参考表保留在原分类，直接打开查看。

## 编解码全清单

### Base 系列

Base16 / Hex、Base32、Base36、Base45、Base58、Base62、Base64、Base85 / Ascii85、Base91、Base92、Base100、任意进制、自定义字母表 Base、Base58Check、Radix64 (crypt)、Base69、Z85 (ZeroMQ)、Base85 IPv6、Base2048、Base65536、Ecoji、Base64 隐写、Base32 隐写、凯撒自定义字典 Base64、多行 Base64、Base64 + Zlib、Base85(b) RFC 1924、Modhex（YubiKey）、Citrix CTX1、Crockford Base32、DXBase64。

### 文本 / 传输编码

URL 编码、HTML 实体、Unicode 转义、Quoted-Printable、UUencode、XXencode、JSFuck、UTF-7 编码、Punycode (IDN)、JS Hex 转义、Hex 字节内反转、Leet Speak (1337)、NetBIOS 编码、Caret/M 控制字符、NATO 音标字母、GB18030 严格版（含四字节）、GBK / GB2312 / GB18030、GB2312 区位码、Big5 繁体中文、Shift-JIS 日文、EUC-KR 韩文、Latin / ISO-8859 / Windows 单字节、EBCDIC、UTF-16 BE/LE、乱码修复 (Mojibake)、HTTP Basic 认证、Data URI 解析、Hexdump 互转（xxd）、COBS 编码 / 解码、XML 压缩 (XML Minify)、全角密码、BubbleBabble 编码、JS escape 编码、ppencode、MIME multipart 解析、yEnc 编 / 解码、BinHex 4.0 编 / 解码、模型分词器、分组填充与去填充 (Data Padding)。

### 文本处理

混排进制解码、ASCII 控制字符、UTF-32 LE/BE、URL Query 解析、Cookie 解析、Magnet 链接解析、排序 (Sort)、去重 (Unique)、拆分/重组 (Split)、取前 N 项 (Head)、取后 N 项 (Tail)、每隔 N 字节取样 (Take nth bytes)、删除字节 (Drop bytes)、每隔 N 字节删除 (Drop nth bytes)、删除空白 (Remove whitespace)、删除 NUL 字节 (Remove null bytes)、删除 ANSI 转义 (Remove ANSI Escape Codes)、添加行号 (Add line numbers)、删除行号 (Remove line numbers)、行补齐 (Pad lines)、转大写 (To Upper case)、转小写 (To Lower case)、大小写互换 (Swap case)、转驼峰 (To Camel case)、转下划线 (To Snake case)、转短横线 (To Kebab case)、出现次数 (Count occurrences)、展开字母表范围 (Expand alphabet range)、折行 (Wrap)、HTML 转文本 (HTML To Text)、剥离 HTML 标签 (Strip HTML tags)、文件树 (File Tree)、通用正则提取 / 替换、转义智能字符、去除变音符号、还原大小写不敏感正则、CSS 选择器、JavaScript 美化、JavaScript 压缩、JavaScript 解析、
SQL 美化、XPath 表达式。

### 花式 / CTF 编码

童子军木棍密码、摩斯电码、培根密码、云影密码（01248）、ROT13、ROT5、ROT18、ROT47、Atbash、A1Z26、DNA 编码、键盘坐标、Ook!、鲸语 Cetacean、兽音译者、盲文 Braille、六十四卦、颜文字 aaencode、博多码 Baudot、Cisco Type7、Decabit 脉冲码、txtmoji emoji 加密、JS keyCode 表、上档键符号、T9 九宫格、键盘包围键、QWERTY→ABC、镜像字母、圣书体字母 MdC、银河标准字母 SGA、神秘学字母四件、国际信号旗文本码、反斜杠 Backslash 码、斜杠和管道码 Slash and Pipe、深渊天使 Abaddon、五针电报码 Five-Needle Telegraph、阿多语 Hodor Language、数字键盘线 NumberPadLines、Quadoo 密码、八卦符编码、
美式摩斯码、中文电码摩斯、敲击码 Tap Code、旗语 Semaphore、DTMF 双音多频、摩斯节奏规范化、猪圈密码 Pigpen、键盘漂移、键盘布局映射、手机九宫格 T9、Steno 速记字母、方向键编码、曼彻斯特编码、差分曼彻斯特编码、NRZI 编码、密勒码、4B5B 编码、PWM/PPM 脉冲调制、音乐记号互转、音符全息信息、Kenny 语、外星字母、卢恩符文 Futhark、Chuck Norris 一元码、Wingdings 符号字体、分数摩斯 FracMorse、千千秀字·箭头、千千秀字·花、千千秀字·IPA、千千秀字·字母、千千秀字·盲文、千千秀字·汉字、千千秀字·音乐、LOLCODE、表盘码 / 时钟码、ROT8000、JJEncode、Spoon、Carbonaro 码、Albam 码、
Twin-Hex 双字符编码、TrollScript、ASCII 前缀累加和、Wabun 和文摩尔斯、天文 / 黄道符号、emoji-aes 加密、兽音译者（嗷呜啊~）。

### 深奥编程语言

BrainFuck、Whitespace、Malbolge 识别、Deadfish、Befunge-93 执行、Emojicode 识别、Piet 识别、Malbolge 执行、Piet 执行、Blub!、COW / MOO、Brainloller、Braincopter、Jother 编码、rrencode (Ruby 混淆编码)。

### 中文 / 本土编码

当铺密码、天干地支、百家姓、元素周期表、佛曰、五笔字型、中文电码、郑码、四角号码、仓颉码、社会主义核心价值观、玛卡巴卡、汉字笔画码、随曰 cipher、哦齁编码（仙子曰）、哈基米加密（三进制）、杂鱼编码（Base8 开源版）、杂鱼密语（官方版）、算筹数字、随言随语、佛又曰、天书、熊曰、火星文、简繁转换、数字转拼音、汉字转拼音、魔曰、想曰 XiangYue、曰唱、哈基密文（哈基密语加密器）、台湾注音符号 (Bopomofo)。

### 古典密码

栅栏密码、凯撒密码、多语种凯撒、Scytale 密码棒、维吉尼亚、Gronsfeld、Beaufort、AutoKey 自动密钥、Porta、Playfair、Nihilist 虚无党、列移位、Hill 希尔、仿射、Bifid 双分、Trifid 三分、Polybius 方阵、ADFGX、ADFGVX、FourSquare 四方、格雷码 GrayCode、Trithemius 渐进移位、杰斐逊轮盘、AMSCO 密码、Ragbaby 密码、Trilitère 三元密码、Skip 跳读密码、VIC 密码、Phillips 密码、Bellaso 密码、Slidefair 密码、Collon 密码、跳舞小人 Dancing Men、黄道十二宫 Z408、三方密码 Three-square、Monome-Binome 单子双子、元音密码、列置换密码、行置换密码、一次一密 OTP、
关键字密码、简单替换、滚动密钥、同音替换、双重列移位、Pollux 密码、Morbit 密码、书卷密码、转动格栅、卡丹格 Cardan、Bazeries 密码、Fenham 密码、Pizzini 密码、Kamasutra 爱经密码、Enigma 恩尼格玛机、M-209 转轮密码机、Typex 英国转轮密码机、SIGABA / ECM Mark II 密码机、Lorenz SZ40/42 密码附件、Colossus 计数破译机、Rot 任意位移、GoldBug 金甲虫密码、曲路密码、凯撒箱换位 Caesar Box、曲路密码 Curve Cipher、Chaocipher、跨界棋盘、Nihilist 密码、Solitaire 扑克流密码、LS47 字母牌密码、Alberti 圆盘、Gematria 数值、Four-square 四方（keyword）、Two-square 双方、变体 Beaufort、Redefence 栅栏、Enigma（完整转子配置）、LC4 / ElsieFour 手工认证密码、Gromark 链加混合表密码、Mirdek 扑克牌流密码、
DIANA 互逆三字母 OTP 密码、CipherSaber-1 / CipherSaber-2 极简流密码、SECOM 冷战手工密码、RS44 镂空网格密码、M-138-A 美军纸条密码、Kryha 机械步进密码盘、Fialka M-125 紫罗兰密码机、TSEC/KL-7 (ADONIS / POLLUX / K7-L)、PURPLE 九七式欧文印字机、NEMA 瑞士十轮密码机、SG-41 希特勒磨坊密码机、Hebern 赫伯恩转子密码机、Hagelin C-52 / CX-52 密码机、夏多密码 (Shadow Cipher)。

### 现代密码·分组

AES、DES、3DES / TripleDES、Kuznyechik（GOST R 34.12-2015）、TEA、XTEA、XXTEA、SM4、Noekeon、SHACAL-2、CAST-256、RC5、IDEA、Blowfish、RC6、CAST-128、Twofish、OpenSSL 口令加解密、AES-CMAC、SM4-CMAC、Camellia（RFC 3713）、SEED（RFC 4269）、RC2、AES Key Wrap、Simon / Speck 轻量密码、2DES 中间相遇、Magma（GOST R 34.12-2015）、PRESENT 轻量分组密码、Serpent、ARIA（RFC 5794）、Threefish 可调分组密码、Skipjack 分组密码、MARS 分组密码、GOST 28147-89 Key Wrap。

### 现代密码·流

RC4、XOR、Rabbit 流密码、Salsa20、ChaCha20、FlashSwirl 闪旋、ZUC 祖冲之、ZUC-GXM 鉴别式加密、ZUC-MUR 鉴别式加密、128-EEA3 保密算法、128-EIA3 完整性算法、ZUC-256 流密码、ZUC-256-MAC 消息认证码、A5/1 流密码、A5/2 流密码、E0 流密码、HC-128 流密码、HC-256 流密码、Sosemanuk、Spritz 流密码、VMPC 流密码、MICKEY-128 2.0、Trivium 流密码、Grain v1 流密码、Grain-128AEAD 认证加密、RC4-drop / CipherSaber-2、XSalsa20。

### 现代密码·非对称

RSA、RSA 密钥对生成、ECDSA 密钥对生成、ECDSA 签名、ECDSA 验签、ECDSA 签名格式转换、ECC 点运算、ECDH 共享密钥（素数域曲线）、RSA-OAEP 加密、RSA-OAEP 解密、X25519 密钥生成、X25519 共享密钥（私钥+对方公钥）、HPKE 加密（Base）、HPKE 解密（Base）、RSA 参数计算（p,q→n,φ,d）、模逆（a⁻¹ mod m）、扩展欧几里得（Bézout）、中国剩余定理 CRT、大数快速幂（base^exp mod m）、PEM ↔ DER、PEM ↔ JWK、私钥 → 公钥、X.509 证书解析、SSH 公钥解析（authorized_keys/known_hosts）、SM2 密钥对生成、SM2 加解密、SM2 签名、SM2 验签、SM2 密钥交换、SM9 密钥生成、SM9 签名、SM9 验签、SM9 加解密、BLS 密钥生成、BLS 签名、BLS 验签、BLS 聚合验签、Merkle 包含证明、Merkle 证明验证、Pedersen 承诺、
Feldman VSS、LSAG 环签名、LSAG 环签名验证、ElGamal、ElGamal 密钥生成、RSA 签名、RSA 验签、Ed448 签名、Ed448 验签、X448 密钥生成、X448 共享密钥、Ed448 密钥生成、GOST R 34.10-2012 签名、GOST R 34.10-2012 验签、PGP 密钥对生成、PGP 加解密、PGP 签名、PGP 验签、PGP 加密并签名、PGP 解密并验签、PGP 密钥解析、Ed25519 密钥生成、Ed25519 签名、Ed25519 验签、背包加密（Merkle-Hellman）、DSA 密钥对/参数组生成、DSA 签名、DSA 验签、DSA 重用 k 攻击、CSR 证书请求解析（PKCS#10）、X.509 CRL 吊销列表解析、Rabin 密码、Paillier 密钥对生成、Paillier 加解密、Paillier 同态加、Schnorr 密钥对生成、Schnorr 签名、Schnorr 验签、Schnorr nonce 重用攻击、KZG 证明验证、
KZG blob 承诺、OpenSSH 私钥解析、JWK OKP 导入、JWK OKP 导出、CMS / PKCS#7 验签、X.509 证书链验签、OpenSSH SSHSIG 验签、统一验签入口、ASN.1 OID ↔ 十六进制、OFD / PDF 电子印章验签、OCSP 报文与流量解析、证书吊销状态核验（CRL / OCSP）、SM2 Z_A / e 预处理摘要计算、SM2 两方协同签名（含自动验签）、RFC 3161 / GM/T 0033 时间戳解析、X.509 证书合规检查（RFC 5280 / GM/T 0015）、X.509 证书签发与 CSR / PFX 生成、X.509 证书公钥替换与重签、CMS / PKCS#7 签名与信封构建、ECC 公钥点压缩 / 解压缩、非对称密钥格式全能互转、SM9 密钥封装、SM9 密钥交换、经典 DH 密钥协商（RFC 3526）、ASN.1 / DER 结构解析（X.690）。

### 零知识证明

Schnorr 零知识证明生成、Schnorr 零知识证明验证、DLEQ 批量零知识证明生成、DLEQ 批量零知识证明验证、Sigma 组合证明生成（AND / OR）、Sigma 组合证明验证（AND / OR）、Bulletproofs 范围证明生成、Bulletproofs 范围证明验证。

### 现代密码·格密码

ML-KEM 密钥生成、ML-KEM 封装、ML-KEM 解封装、NTRU 系数打包、NTRU 系数解包、NTRU 密钥生成（真参数）、NTRU 加解密（真参数）、ML-DSA 密钥生成、ML-DSA 签名、ML-DSA 验签、Falcon 密钥生成、Falcon 签名、Falcon 公钥解析、Falcon 验签、FrodoKEM 密钥生成、FrodoKEM 封装、FrodoKEM 解封装。

### 现代密码·后量子

PQC blob 解析（ML-KEM/ML-DSA/SLH-DSA）、X-Wing 密钥生成、X-Wing 封装、X-Wing 解封装、XMSS 密钥生成、XMSS 签名、XMSS 验签、LMS 密钥生成、LMS/HSS 签名、LMS/HSS 验签、HQC 密钥生成、HQC 加解密、SLH-DSA 密钥生成、SLH-DSA 签名、SLH-DSA 验签、TLS 1.3 混合 KEM 密钥生成、TLS 1.3 混合 KEM 封装、TLS 1.3 混合 KEM 解封装、ML-KEM / ML-DSA 密钥封装转换 (SPKI / PKCS#8)、Classic McEliece 密钥生成、Classic McEliece 封装、Classic McEliece 解封装、BIKE 密钥生成、BIKE 封装、BIKE 解封装、PQC 迁移就绪度与 CBOM 合规审计、PQC X.509/PKCS#8 密钥编解码 (RFC 9881/9909/9935/10073)、PQC CMS 线格式解析与校验 (RFC 9882/9936/10082)、TLS 1.3 (RFC 10024) 与 OpenSSH (RFC 10042/9941) 混合 KEX 线格式解析、JOSE / COSE ML-DSA 密钥与签名校验转换 (RFC 9964)、量子密码破译资源与 HNDL 风险估算器、MAYO-1 密钥生成（Round 3 候选）、MAYO-1 签名（Round 3 候选）、MAYO-1 验签（Round 3 候选）、FN-DSA 签名（FIPS 206 草案对齐）、FN-DSA 验签（FIPS 206 草案对齐）、FN-DSA / Falcon 头部与草案合规检查。

### 现代密码·其他

Fernet、XOR 循环补齐、ChaCha20-Poly1305 AEAD、AEGIS-128L、AEGISMAC-128L、AEGIS-128X2、AEGISMAC-128X2、AEGIS-128X4、AEGISMAC-128X4、AEGIS-256、AEGISMAC-256、AEGIS-256X2、AEGISMAC-256X2、AEGIS-256X4、AEGISMAC-256X4、AEGIS-256-SIV、JWT、JWT None 攻击、JWE 结构识别、PASETO 识别、JWT 签发、JWT 验签、哥斯拉 PHP_XOR_BASE64、冰蝎 AES-ECB、ROR13 API 哈希、字节算术 (mod 256)、BWT 块排序变换、Flask Session 解码、Flask Session 签发、Flask Session 验签、HOTP、TOTP、离散对数求解（DLP）、Ascon-AEAD128、JWS 签发、JWS 验签、JWE 加解密、PASETO v4 签发（public）、PASETO v4 验签（public）、Shamir 秘密共享、
Xoodyak-AEAD、TLS / TLCP PRF 密钥派生、TLS / TLCP 会话密钥展开。

AEGIS-256-SIV 兼容 [fzxx/AEGIS](https://github.com/fzxx/AEGIS) 的确定性认证加密。

### 哈希 / 校验

MD5、MD4、SHA-1、SHA-256、SHA-384、SHA-512、HMAC、CRC32、CRC16、NTLM、SHA-3、Keccak（多档）、SHAKE128、SHAKE256、SSDEEP 模糊哈希、SM3、RIPEMD（多档）、BLAKE2b、BLAKE2s、Adler-32、CRC-8、CRC-8/MAXIM、CRC-64、CRC-32C、FNV-1a、MurmurHash3-32、MD6、Snefru、SHA-0、HAS-160、GOST R 34.11-94、Poly1305 MAC、GHASH（GCM 认证哈希）、Argon2 KDF（Argon2d/i/id）、Tiger / Tiger2 哈希（192-bit）、Kupyna 哈希（DSTU 7564:2014）、KMAC、CMAC 扩展、SHA-224、cSHAKE、
通用 CRC（参数化）、CRC-16/MODBUS、CRC-16/CCITT-FALSE、CRC-16/ARC、CRC-16/XMODEM、Fletcher、BSD checksum、SysV checksum、Verhoeff 校验、MD2、PBKDF2、HKDF、LM Hash、EVP_BytesToKey、Ascon-Hash256、Streebog（GOST R 34.11-2012）、Bcrypt、SipHash-2-4 / 1-3、scrypt 密钥派生、Balloon 密钥派生、Lyra2 密钥派生、yescrypt 密钥派生、BLAKE3、Pearson 哈希、Whirlpool（CC 变体/轮数）、Whirlpool、Skein、Grøstl、JH、xxHash 极速哈希、CityHash 非加密哈希、Poseidon、Poseidon2、Xoodyak-Hash、TCP/IP 校验和、XOR 分块校验和、奇偶校验位、CRC Checksum（全预设）、Generate all checksums（全量校验）、SHA-2（全六档）、
CTPH（模糊哈希）、生成全部哈希（Generate all hashes）。

### 进制 / 字符集

IBAN 校验位（mod-97）、玛雅数字、巴比伦数字、埃及数字、进制互转、字符↔进制ASCII、IEEE754 浮点、BCD 码、二进制补零对齐、混合进制解码、数字串分割 ASCII、ASCII 偏移、十进制 ↔ 任意进制浮点、原码反码补码、补零对齐、Hex N 位分割、字符集互转、时间戳 ↔ 时间、最大公约数、素数分解、斐波那契解码、负进制、平衡三进制、阶乘进制、Zeckendorf 表示、罗马数字、中文数字、连分数、Stern-Brocot 路径、Collatz 序列、大素数生成、素性检验（Miller-Rabin）、进制数值串异或、IPv4 ↔ 整数、IPv6 压缩/展开、MAC 地址格式互转、CIDR 子网计算、User-Agent 解析、Unix 时间戳 ↔ ISO8601、Windows FILETIME ↔ ISO8601、
Mac HFS+ 时间 ↔ ISO8601、Cocoa 时间 ↔ ISO8601、DOS 日期时间 ↔ ISO8601、汉字日期 ↔ ISO8601、时区转换、Luhn 校验位、ISBN-10/13 校验位、EAN-13 校验位、身份证 18 位校验位、UPC-A 校验位、银行卡 BIN 识别、大数计算器（BigInt）、度分秒 ↔ 十进制、Geohash 编码、Plus Code / OLC、Maidenhead 网格、UTM 坐标、颜色编码互转、颜色全息信息、位反转、位循环移位、字节序反转、位平面提取、整串字节倒序、儒略日 ↔ ISO8601、Excel 序列日期 ↔ ISO8601、Chrome 时间 ↔ ISO8601、雪花 ID 解析、UNIX 文件权限、海明码 Hamming Code、Bech32 编码、UUID 解析、VarInt (LEB128)、生成 UUID (Generate UUID)、点数记数（骰面 / 骨牌）、素数判定与筛选、随机种子生成、增强随机安全、公开随机信标验证、一键多进制转换、
程序员计算器、ObjectID 时间戳解析、矩阵模运算 / 线性代数计算。

### 分析 / 爆破

XOR 单字节爆破、字符频率分布、香农熵、词频统计、汉明距离、编辑距离、等长 ASCII 对比、De Bruijn 序列、文本↔大整数、提取哈希串、大小写全排列、交替大小写、KNN 分类（新能源车 A/B）、字符串异或数字+1 穷举、哈希类型识别、维吉尼亚全自动破解、Hill 已知明文攻击、Playfair 爬山破解、频率分析（n-gram）、重合指数 IC（含分组）、Kasiski 检验、卡方检验（详细）、单表替换自动求解、凯撒/ROT 自动求位移、坐标公式求解（Plausibär）、椭圆曲线参数识别、SSTI 关键字识别、XOR crib-drag 已知明文拖动、SHA 长度扩展、字典生成、格式嗅探、flag 自动提取器、xortool 一体化（重复密钥 XOR 分析）、螺旋矩阵读取、数织 / Nonogram 求解、截断 LCG 种子恢复、Babai 最近平面（CVP）、HNP 隐藏数问题、CRC32 反向碰撞、Geffe 生成器、
Geffe 相关攻击、pcap 文件修复、LFSR 序列恢复、xorshift 状态恢复、专用文本提取器、Haversine 球面距离、GM/T 0005 随机性检测、商密模块自检（GM/T 0028）、哈希算法识别（已知明文比对）、密评量化评估计算（GB/T 39786-2021）、多文件频率矩阵与首字母汇总。

### 密码攻击

AEAD nonce 重用（ChaCha20-Poly1305）、ECDSA nonce 重用攻击、哈希字典爆破（小字典演示）、HMAC 密钥爆破（小字典演示）、RSA 小 e 攻击（整数开根）、RSA 共模攻击、RSA Wiener 攻击（连分数）、费马分解（p,q 相近）、Pollard rho 分解、格基归约 LLL 攻击、RSA dp/dq 泄露求 d、RSA LSB Oracle 攻击、RSA Bleichenbacher 攻击、RSA Coppersmith 小根攻击、RSA Boneh-Durfee 提示、Bombe 图灵炸弹机、Multiple Bombe 批量炸弹机、SM2 已知明文攻击（随机数复用）、SM2 签名随机数攻击（私钥恢复）、SM2 加密随机数泄露解密、SM3 长度扩展攻击、RSA 公共因子分解（批量 GCD）、RSA Hastad 广播攻击、RSA Pollard p-1 分解、PRNG 破解（LCG / MT19937）、哈希长度扩展攻击（MD5/SHA1/SHA256）、SM4-CTR/OFB 密钥流复用攻击、ZUC 密钥流复用攻击、SM4-CBC 位翻转构造、SM4-ECB 已知明文码本攻击、SM4-GCM nonce 重用认证伪造、RSA 弱点智能审计与自动攻破、ECC / SM2 弱点审计与攻击恢复、分组密码模式证伪审计、CBC-MAC 拼接伪造攻击、流密钥复用恢复与篡改 (CTR/OFB/流密码)、ECB 块频可视化分析、已知明文码本映射还原、BKZ-β 精确 BigInt 格基归约、256 位 HNP 偏置 Nonce 格攻击、
相关功耗分析 (CPA)、差分功耗分析 (DPA)、TVLA 泄漏评估 (Welch t-test)、时序侧信道统计分析、ECC Smart 反常曲线攻击、ECC Pohlig-Hellman 光滑阶攻击、ECC MOV 配对归约攻击、Poly1305 Nonce 复用密钥恢复与标签伪造、RSA Boneh-Durfee 真求解（d < N^0.292）、RSA 部分私钥泄露攻击（LSB / MSB）、RSA ROCA 漏洞检测与演示分解（CVE-2017-15361）。

### 压缩 / 归档

Gzip 解压 / 压缩、Zlib 解压 / 压缩、Raw Deflate 解压 / 压缩、Base64 内嵌压缩流探测、LZNT1 解压、RLE 行程编码、标准 LZW（GIF/TIFF）、Elias Gamma/Delta 编码、LZ4 压缩 / 解压、bzip2 压缩 / 解压、LZString 压缩 / 解压、7z 归档解析 / 解压、压缩 / 归档归一分析、LZMA 压缩 / 解压、Tar 创建 / 列表 / 提取、ZIP 伪加密修复、ZIP 伪加密（置位）、ZIP 条目列表、ZIP 条目提取 / 解密导出、ZIP 创建（出题）。

### 口令 / 归档破解

Office 哈希提取（office2john）、CRC32 碰撞爆破、ZIP 弱口令爆破（小字典快验）、ZIP 哈希提取（zip2john）、ZIP CRC32 内容爆破、7z 哈希提取（7z2john）、PDF 哈希提取（pdf2john）、RAR 哈希提取（rar2john）、SSH 私钥哈希提取（sshkey2john）、ZipCrypto 已知明文攻击 (bkcrack)。

### 取证 / 流量

pcap/pcapng 结构解析、TCP 流重组、HTTP 对象提取、DNS 隧道检测、ICMP 载荷提取、pcap 字段提取/过滤、HTTP 分块解码（Dechunk）、OLE/CFB 容器静态提取、Minecraft level.dat 解析、Minecraft 地图渲染、文件雕刻（Foremost JS）、文件附加数据剥离、流量可读结论、USB 键盘流量解析、USB 鼠标流量解析、FTP 对象提取、TLS1.2 已知密钥还原、WPA2 握手校验/CCMP 解密、Minecraft 文本情报提取、Minecraft NBT 树查看器、剥离 HTTP 头、Defang IP 地址、URL Defang / Fang（脱敏与还原）、剥离 IPv4 头、剥离 TCP 头、剥离 UDP 头、YARA 规则扫描、反汇编 ARM、反汇编 x86、TLCP / TLS 流量解析与密钥解密、ISO 7816-4 APDU 解析、USB CCID / UKey 报文解析、IPsec / IKE / GM 0022 报文解析、HAR 1.2 HTTP 归档取证分析、多文件 Misc 综合体检、多文件尾部剥离与排序拼接。

### 文件格式 / 结构

pyc/exe 反编（本地桥）、HTML 注释提取、ZIP 注释提取、sssEFs 文件加密、Mach-O 结构解析、WASM 结构解析、文件头检测与修复、文件↔字节桥接、MS 脚本解码（.vbe/.jse）、NTFS ADS 备用数据流、字符串提取（strings）、PDF 对象解析、OOXML 元数据提取、APK Manifest 解析、ELF 可执行信息、PE 可执行信息、EIP-4844 blob 解析、PKCS#12/PFX 解析。

### 数据结构 / 序列化

隐写检测（文本 / 文件）、Base64url ↔ JSON、PEM/DER 结构解析、SSH 公钥解析、比特币地址识别、以太坊地址识别、Protobuf Wire 解析、MessagePack 解析、CBOR 解析、BSON 文档解析、PHP serialize 解析、Java 序列化识别、Hex 区间提取、字节分布统计、差异对比、Rison、Pickle 反汇编、CBOR 编码、MessagePack 编码、BSON 序列化、PHP serialize 生成、Protobuf 编码、加密货币地址解析、哈夫曼编解码（通用）、单位换算、JSON / CSV / XML / YAML 转换、SNORT Hex Content、笛卡尔积、幂集、Jsonata 查询、jq JSON 查询。

### 图像 / 二维码

PNG 全块解析、JPEG APPn 段列举、GIF 注释扩展、GIF / APNG 动图多帧提取、ICC 剥离、图像基础操作、拆分颜色通道（R/G/B/A）、PNG 文本块读写、PNG 高度修改、EXIF 提取、位平面分解、图像差异对比、PNG 宽高爆破恢复、BMP 宽高修复、QR 码生成、条码类型判定、QR 码解码、QR 格式信息爆破、图片横/纵/方形合并、Novel_In_Image 文字↔图片、近邻法图片隐写提取、二维码 / 条形码扫描解析、条码生成（1D/2D 八符号）、OCR 文字识别（英文 / 简体中文）、图像结构分析（归一）、LovelyPNG、二进制转图片、图片转 Base64/dataURI、Base64/dataURI 转图片、图片转二进制点阵、数值数据 ↔ 图片、BMP 调色板隐写分析、GIF 帧时序隐写、JPEG 宽高修复、图片压缩、图片黑白化、图片像素化、图片毛玻璃、图片转素描、图片文字化（字符画）、
GIF 合成、精灵图互转。

### 音频 / 音视频

WAV 头解析、SSTV 模式识别、PCM 波形变换、SSTV 慢扫描电视 编/解、DTMF 拨号音 WAV、摩斯音频编解码、音频频谱图（STFT）、MP3 帧位与结构隐写分析。

### 文本隐写

零宽字符隐写、零宽摩斯密码、Unicode Tag 走私、变体选择器隐写、emoji 替换隐写、蝌蚪文、文本盲水印、Cloakify 词表隐写提取、TTI 隐写解码、零宽字符 zero-width-lib、SNOW 空白隐写、藏头/藏尾/藏中、等距取字隐写、大小写位隐写、第 N 字隐写、词距位隐写。

### 文件隐写

LSB 像素隐写、PixelJihad、Arnold 猫脸变换、Arnold 猫脸暴破、F5 JPEG 隐写 编/解、音频 LSB 提取、音频 LSB 嵌入（出题）、JPHS · JPEG 隐写、OpenPuff · 多载体、OurSecret · 隐写、jsteg JPEG 隐写 编/解、StegoX 深层隐写、LSB 深度扫描（全通道 · 位平面）、光栅隐写拆图、MP3Stego 解码（-X -P）、EXIF 缩略图提取、StegSolve 图像分析、DCT 盲水印、双图盲水印(F) 频域叠加、OutGuess 隐写（双向）、steghide 隐写（双向）、GifShuffle 调色板隐写、WaterMarkH 频域隐形水印、DWT-DCT-SVD 盲水印、幻影坦克、小番茄图片混淆、图像 2D FFT 幅度谱、TTL 隐写（IP 包 TTL 序列）、Stegosaurus pyc 隐写检测、stegpy 隐写（stegv3）、立体图求解、LSB 嵌入（出题）、DeepSound 提取、JPHS (jphide/jpseek) JPEG 隐写 编/解、OurSecret 容器取证与剥离。

### 教学演示

X25519 共享密钥（双方私钥）、彩虹表查询（本地演示小表）、PBE-AES 口令爆破（小字典演示）、生日碰撞演示、BB84 量子密钥分发仿真、RANDU 弱 LCG、SPN 差分/线性分析、MD5 截断碰撞演示、LWE 玩具加解密、NTRU 玩具加解密、RC4 KSA/PRGA 可视化、JWT 密钥爆破（小字典演示）、GCM nonce 重用攻击、NTRU CCA-2 加解密、ECDH 小子群/无效曲线攻击、BFV 玩具同态加密（教学）、安全多方计算玩具（教学）、量子算法玩具（Grover / Shor）、分组密码轮级过程追踪（SM4 / AES）、E91 纠缠量子密钥分发仿真、B92 两非正交态量子密钥分发仿真。

## 插件与 AI 接入

> 产品内统一称「扩展」，本节标题沿用「插件」以对应代码目录与 SDK 文档。

工具箱是声明式注册表驱动的：每个算法就是一条 `{id, cat, name, params, encode/decode/run, detect}` 记录，UI 全自动渲染。这套契约同样对第三方开放。

### 插件 SDK

第三方可零主项目改动写插件：一个插件 = 一个标准 ESM 模块，只面对宿主注入的受控 `ctx`，不 import 主项目内部模块。插件能注册算法 op（自动进菜单、搜索、一键解码）、新增分类、注入多语言文案、用命名空间隔离的本地存储。所有注册动作在卸载时精确回收。

- 开发指南：[`src/plugin/README.md`](./src/plugin/README.md)
- 参考插件（活样板，照抄改名即起步）：[`src/plugin/examples/hello-cipher/index.js`](./src/plugin/examples/hello-cipher/index.js)
- 官方扩展包（随发行包分发、**默认不启用**）：[`addons/dcode-extras-2026-10/`](./addons/dcode-extras-2026-10/)。在扩展面板「官方扩展」区直接点击启用（自动读取 official.json，同源 addons/ 目录发现兜底）；不进主 op 计数、不进预缓存，首次在线加载后离线可用。当前 Beta 数百 op（2026-12 批次，493 op），988 个 dCode 工具已逐条入账。

### 给外部 AI 用（MCP / Skills）

工具箱的能力面可暴露给支持 MCP 的 AI 客户端或 Agent，全程本地进程、零外发。能力面单一事实源在 `src/plugin/mcpBridge.js`，对外提供 7 个 MCP 工具（列分类、列 op、查 op 参数 schema、智能识别编码、跑指定 op、读本地文件 `ebctf_read_file`、一键智能解码）与 3 个 MCP 资源（`ebctf://ops` 全量 op 清单、`ebctf://categories` 分类概览、`ebctf://guide` 解题引导）。浏览器内 AI 面板、Node stdio server、CLI Skill 三端复用同一份定义。

- MCP server（Claude Desktop 等接入）：[`mcp/README.md`](./mcp/README.md)
- Skill（Claude Code / CLI Agent）：[`skills/ebctf-decode/`](./skills/ebctf-decode/)

AI 的联网出口只有可选的 `aiClient`，且必须用户自备 endpoint + key，直连用户站点，主项目不中转、不记录。默认关闭。

## 贡献者

以下名单按工具箱「关于」页的「作者与贡献者」顺序列出。

**创始人 · 作者**

- 恒烈 · EternalBlaze — 创始人 · 作者。

**作者**

- 小布丁 — 共同作者。

**贡献者**

- Enze：提出配方链交互优化方案。
- yy2m1a0 — 内测员 · 一键多重解码评分算法优化。
- 霍雅 — 内测员 · 昼夜切换优化。
- 0x0off — 内测员 · 真题算法补充建议。
- 懒羊羊大王 — 内测员 · 发现 fancy 系列算法判定过于严谨，促成宽松判定模式。
- 风之暇想 — 内测员 · 新增多种现代加密算法提议。
- jluvb — V0.1.2 部分编码转义错误纠正。
- smile1110 — 提出 ECC 等现代密码算法扩充提议（v0.1.6 密钥生命周期与签名扩充方向即由此推进）。
- 拉面：反馈千千秀字、佛曰、SNOW 的原版兼容性，Unicode 与 Twin-Hex 空白边界，以及 Whitespace 执行、Malbolge 识别问题；提出 Scytale 双密钥形式、零宽隐写字符集与格式扩充、科普和工具分类纠正、Brainfuck 非标准变体功能取舍建议。
- qinling072：提出补充 OutGuess 等图像隐写算法。
- cnui6：提出 Rabbit 兼容性修复，促成 CryptoJS 生态互解与口令支持。
- 二月犬：提出补充哦齁编码（仙子曰）、哈基米加密（三进制）与杂鱼密语（官方版及 Base8 变体）。
- 橙子：提出多个 Misc 逻辑代码修复。
- Tokeii：贡献改版图标，项目下游优化作者。
- Jason：提出增加国密攻击工具。
- [星记 (starnotes-xj)](https://github.com/starnotes-xj)：反馈哈希长度扩展的长度参数问题并提交修正建议（[#9](https://github.com/Henglie/EBCrypto/pull/9)）。
- [kevinfaustino80-oss](https://github.com/kevinfaustino80-oss)：提出增加哈基密文及 LC4、Fialka、KL-7 等手工与机械密码建议（[#10](https://github.com/Henglie/EBCrypto/issues/10)、[#11](https://github.com/Henglie/EBCrypto/issues/11)）。
- [easonn1](https://github.com/easonn1)：反馈 BMP 宽高修复问题（[#13](https://github.com/Henglie/EBCrypto/issues/13)），贡献 PNG CRC 自洽时基于 IDAT 像素流的宽高恢复（[#14](https://github.com/Henglie/EBCrypto/pull/14)），并提交已合入的 JPEG / GIF 宽高检测与恢复改进（[#15](https://github.com/Henglie/EBCrypto/pull/15)）。
- [dhyabi2](https://github.com/dhyabi2)：为「加密货币地址解析」贡献 Nano（XNO，`nano_` / `xrb_`）地址识别与 BLAKE2b-40 校验验证（[#22](https://github.com/Henglie/EBCrypto/pull/22)，已合入）。

## Community

- [Linux.Do](https://linux.do) — 本项目非常认可 LinuxDo 社区！

## 开源协议

本项目自有代码采用 **Apache License 2.0**，可自由使用、修改与再分发，详见根目录 [`LICENSE`](./LICENSE) 全文。第三方资源按各自许可证使用。

第三方组件（如 vendored 的 abracadabra-cn、各 WASM 库等）各自遵循其原始许可证。

随包组件的署名、许可证与对应源码获取说明见 [第三方声明](./public/THIRD-PARTY-NOTICE.md)。三平台原生网页启动器采用 GPL-2.0-only，其对应源码交付情况见声明 A4。

## 第三方资源与许可

本项目自身代码依 Apache License 2.0 授权。使用的第三方资源如下：

### 宽松许可组件

- [noble curves / noble hashes](https://github.com/paulmillr/noble-curves)（MIT © Paul Miller）— 椭圆曲线、素数阶群与哈希，随包 `src/core/lib/noble/` 和 `src/core/lib/nobleGroups/`（含许可证及来源说明）。
- [bwip-js](https://github.com/metafilter/bwip-js) 4.11.4 + [BWIPP](https://github.com/bwipp/postscriptbarcode) 2026-05-28（双 MIT）— 条形码生成。
- [material-color-utilities](https://github.com/material-foundation/material-color-utilities) 0.4.0（Apache-2.0）— 动态取色。
- [zxing-wasm](https://github.com/Sec-ant/zxing-wasm)（MIT © 2023 Ze-Zheng Wu；上游 ZXing-C++ 为 Apache-2.0）— 二维码/条码解码。
- [CodeMirror 6](https://github.com/codemirror/dev)（MIT）— 自定义算法编辑器内核。
- [KaTeX](https://github.com/KaTeX/KaTeX) 0.16.11（MIT，字体 OFL）— 数学公式渲染。
- [wubi-code-data](https://github.com/program-in-chinese/npm-wubi-code-data) 1.0.2（ISC；98 表上游 wubi-lex，MIT）— 五笔 86/98 单字全码。
- [Chinese-characters-code-table](https://github.com/yefeijiang/Chinese-characters-code-table)（BSD-2-Clause）— 20,902 字五笔/郑码字表（本工具只用郑码列）。
- [zhengma_for_rime](https://github.com/chen32768/zhengma_for_rime)（Apache-2.0）— 郑码 Rime 单字表，用于补全多码与生僻字。
- [Unicode Unihan 18.0.0](https://www.unicode.org/Public/18.0.0/ucd/Unihan.zip)（Unicode License v3）— 中文电码、四角号码、仓颉码字段。
- [node-ctc](https://github.com/lisposter/node-ctc)（MIT）— 中文电码补缺与交叉核对。
- [hanziDB.csv](https://github.com/ruddfawcett/hanziDB.csv)（MIT；字频源自 Jun Da 现代汉语字频表）— 同码候选的词频排序。
- [Ely-GPUI-Components](https://github.com/ELY-Open-Source/Ely-GPUI-Components)（MIT © 2026 Ely GPUI Component contributors，参考提交 `0201e1c8`）— 现代化基础 UI 视觉、色彩层级、圆角/密度与动效契约设计参考（Web 端由原生 HTML/CSS/ESM 独立实现，不包含 Rust/GPUI 源码）。

以上汉字码表的完整许可文本见 [`src/core/data/README.md`](./src/core/data/README.md)。

### 图标 · Material Symbols Rounded

- 来源：Google [Material Symbols](https://fonts.google.com/icons)（`@material-symbols/svg-400`）
- 许可：**Apache License 2.0**，可自由商用 / 修改 / 再分发。
- 用法：官方 SVG path 内联进 `src/ui/icons.js`，零请求、零 CDN。

### 字体 · 天珩全字库（全字堂）

- 来源：沈天珩「全字堂」 <http://cheonhyeong.com/index.html>
- 版本：天珩全字库 V5.0.0（编译日期 2025-09-25）
- 覆盖：全 Unicode，支持 15 万余汉字及 Unicode 17.0 所定义的各类符号、小语种等。
- 文件：`public/fonts/th/th-ctf-subset.woff2`（首屏子集）、`th-p0.woff2`（平面 0 BMP）、`th-p1.woff2`（平面 1 SMP）、`th-p2.woff2`（平面 2 SIP）、`th-p16.woff2`（平面 3+）。
- **许可与使用声明**：天珩官方说明第六条载明「为保护字库之版权（包括各大公司的字形版权和本人的整理制作）……**请勿用于商业用途**」。本项目为开源、非商业的 CTF 学习工具，仅在本地引用天珩字库用于显示生僻字符，不对字库本身做任何商业利用，符合上述使用边界。天珩字库的版权归沈天珩及相关字形原始版权方所有；如需商用请联系原作者获取授权，或替换为可商用字体（如思源黑体 / 花园明朝 HanaMin，均为 SIL OFL 许可）。

## 隐私

零外发是本工具的招牌，准确含义是**程序自身不主动外发**：核心算法默认不上传用户输入；PWA 与检查更新只下载本站资源；本地桥只访问 `127.0.0.1`；外部 AI 仅在用户主动配置 endpoint 与密钥后直连该地址，主项目不做中转或记录。

用户显式启用的「随机数服务器」、以及在「自定义实现」里自行编写的 `fetch` / `XMLHttpRequest` / `WebSocket` 等网络调用，属于**用户授权外发**：数据由用户决定，全部在本机浏览器里发出，主项目不代发、不中转。部署到服务器上的后端（MCP / 本地桥）不代用户外发，也不应作为公网多用户服务暴露。

## 安全说明（2026-10）

- **运行时面**：本体是纯前端，不依赖 PHP / Java / Go / Rust；MCP stdio 服务器用 Node。Node 26.4.0 命中 2026-07 安全公告（CVE-2026-58043 / 58044 / 56848：权限模型越权、HTTP/2 UAF 等），MCP 启动时对受影响版本在 stderr 提示；建议 Node ≥ 26.5.1（或 24.18.1 / 22.23.2）。MCP 只走 stdio，不监听 HTTP/2。
- **OpenPGP.js**：已从 5.11.2 升级到 5.11.3，修复 CVE-2025-47934（内联签名/加密签名可伪造，High）。
- **JSFuck / JJEncode**：解码会用 `new Function` 执行输入里的 JS。已从 MCP 工具面隐藏，并从一键解码自动池排除（`noAuto`）；仍可在浏览器 UI 手动运行。
- **RSA 弱参数**：验签/参数计算统一拒绝 e<3 或偶数 e；证书/CSR 解析对 e=3、小模数给出警告。证书解析只做结构展示，不验证签名/信任链。
- **7-Zip WASM**：随包 7zz 24.09 在 CVE-2025-11001 / 11002（目录穿越 RCE，修复 25.00）版本范围内；本工具只在本地 Emscripten MEMFS 解压用户主动选择的 CTF 文件，不暴露网络服务，风险受限；升级到 7-Zip ≥25.00 已列入后续项。
- **eMudhra 事件**：2026-10 印度 CA eMudhra 的中间 CA 使用极小 ECDSA 私钥标量（媒体称“私钥为 4”），Chrome / Firefox / Apple / Microsoft 已阻断。本项目不内置 CA 信任库、不引用 eMudhra，证书验证交给浏览器/系统信任库，不受该事件直接影响。
- **PWA 缓存**：`tools/gen_sw_assets.mjs` 的 revision 现已覆盖按需资产（WASM / KaTeX / 语言包等）内容哈希，旧库不会因缓存名不变而长期滞留。

## 关键词 / Keywords

> 以下为多语言检索关键词，方便不同语言的用户搜到本项目。关键词仅用于检索，不代表界面语言清单（界面语言以应用内「语言」页为准）。

| 语言 | 关键词 |
|---|---|
| 简体中文 | CTF 工具箱、CTF 编码工具箱、在线编解码、加解密工具、密码学工具、古典密码、现代密码、一键解码、隐写分析、二维码识别、哈希校验、进制转换、Base64 解码、离线工具、本地优先、零外发 |
| English | CTF toolbox, encoder decoder, cipher identifier, cryptography toolkit, classical ciphers, modern ciphers, one-click decode, steganography analysis, QR code reader, hash calculator, base64 decode, offline tool, local-first, no upload |
| 日本語 | CTF ツール、エンコード・デコード、暗号化・復号、古典暗号、現代暗号、暗号解析、ステガノグラフィ、QR コード読み取り、ハッシュ計算、基数変換、オフライン |
| 한국어 | CTF 도구, 인코딩 디코딩, 암호화 복호화, 고전 암호, 현대 암호, 암호 분석, 스테가노그래피, QR 코드 인식, 해시 계산, 진법 변환, 오프라인 |
| Русский | CTF инструменты, кодирование и декодирование, шифрование и дешифрование, классические шифры, современные шифры, криптоанализ, стеганография, распознавание QR-кодов, хеширование, системы счисления, офлайн |
| Français | boîte à outils CTF, encodage et décodage, chiffrement et déchiffrement, chiffres classiques, chiffres modernes, cryptanalyse, stéganographie, lecture de QR code, calcul de hachage, conversion de base, hors ligne |
| Deutsch | CTF-Werkzeug, Kodierung und Dekodierung, Ver- und Entschlüsselung, klassische Chiffren, moderne Chiffren, Kryptoanalyse, Steganographie, QR-Code lesen, Hash berechnen, Zahlensysteme, offline |
| Español | herramientas CTF, codificación y decodificación, cifrado y descifrado, cifrados clásicos, cifrados modernos, criptoanálisis, esteganografía, lector de códigos QR, cálculo de hash, conversión de base, sin conexión |
