// Authored bilingual chapters and evidence-labelled notes for the offline manual.
// Build-time {{PLACEHOLDER}} tokens are resolved against live workspace modules by tools/build_manual.mjs.
export const revision = "2026-12-09";

export const chapters = {
  zh: [
    {
      id: "install",
      title: "1　全部系统快速安装与启动",
      body: `
## 1.1 先分清手册入口、应用入口与启动入口
本离线手册 HTML 可直接双击以 \`file://\` 打开，且在禁用 JavaScript 时仍完整可读；但工具箱应用本身（\`index.html\` 与 \`minimal.html\`）基于原生 ES module、WebAssembly 与 Web Worker，**不能**把应用的 \`index.html\` 或 \`minimal.html\` 当普通本地网页双击打开——模块脚本会被同源策略拦截，\`.wasm\` 也无法按 \`application/wasm\` 流式编译。正确做法是解压完整发行包，保持 \`index.html\`、\`minimal.html\`、\`src/\`、\`public/\`、\`addons/\`、\`bin/\`、\`manifest.json\`、\`sw.js\`、\`sw-assets.js\` 的相对位置，再通过包内启动入口起一个仅监听本机回环地址的 HTTP 服务。

除默认完整界面 \`index.html\` 外，发行包还提供 **极简原生界面（\`minimal.html\`）**：与 \`index.html\` 保持 1:1 功能与全部路由一致，零前端框架、零自定义字体、零主题色依赖，使用浏览器原生控件（\`<dialog>\`、\`<select>\`、\`<details>\`）与原生 MathML 公式渲染（按需增强），适合低开销、纯原生表单或无障碍场景。两者共用同一套核心算法与本地安全策略。

| 平台 | 双击入口 | 启动器内核 | 需要 Python |
|---|---|---|---|
| Windows | \`Start-Windows.exe\` | 单文件（PE32+ AMD64，64 位） | 否 |
| macOS | \`Start-macOS.command\` | \`bin/launcher-macos\`（universal2） | 否 |
| Linux | \`Start-Linux.sh\` | \`bin/launcher-linux\`（ELF64 x86-64） | 否 |

三个入口共用同一套启动逻辑与控制面板指令。没有对应启动器或需显式指定端口时，可使用 \`runtime/GenericStart.py\`（需本机 Python 3）。本书对应运行版本 \`{{APP_VERSION}}\`（唯一来源 \`src/core/version.js\`）；总计加载 \`{{TOTAL_OPS}}\` 项算子（主库 \`{{MAIN_OPS}}\` + 官方扩展 \`{{ADDON_OPS}}\`）。

## 1.2 Windows
把完整发行包解压到当前用户可写目录，双击 \`Start-Windows.exe\`。启动器本体不含网页资源，会在自身所在目录或上级目录寻找同时包含 \`index.html\` 与 \`src/main.js\` 的项目根，不要把 exe 单独拖出解压目录。

首次运行会看到两件事：
1. 控制台进入控制面板，显示静态服务地址（默认 \`127.0.0.1:8180\`）、本地桥（\`127.0.0.1:8181\`）与编号菜单：\`1\` 重启服务、\`2\` 清除占用端口、\`3\` 本地桥设置、\`4\` 在浏览器中打开、\`5\` 刷新状态、\`0\` 退出。
2. 系统默认浏览器打开首页。静态端口被占用时自动顺延，桥端口固定 \`8181\` 不参与顺延；桥无法启动时静态服务仍可正常使用，面板会写明原因。

本地桥的外部工具调用仅在 Windows 下配有对应可执行文件。没有可用启动器时，可在完整目录运行本机 Python：

\`\`\`text
py runtime/GenericStart.py
python runtime/GenericStart.py
\`\`\`

## 1.3 macOS
保留 \`Start-macOS.command\` 与 \`bin/launcher-macos\` 的相对位置。若首次执行提示缺少权限，在解压目录执行一次：

\`\`\`sh
chmod +x Start-macOS.command bin/launcher-macos
./Start-macOS.command
\`\`\`

\`bin/launcher-macos\` 为 universal2 双架构文件；文件头包含两种架构切片不代表已在 Apple Silicon 与 Intel 真机各跑过一遍。若 Finder 首开被 Gatekeeper 拦截，在「系统设置 → 隐私与安全性」点击「仍要打开」或右键打开。是否签名、公证以实际发行包与系统提示为准。替代入口为 \`python3 GenericStart.py\`。

## 1.4 Linux
保留 \`Start-Linux.sh\` 与 \`bin/launcher-linux\`。按需赋予执行权限后运行：

\`\`\`sh
chmod +x Start-Linux.sh bin/launcher-linux
./Start-Linux.sh
\`\`\`

\`bin/launcher-linux\` 为 ELF64 x86-64 单架构产物，不保证覆盖所有发行版与 CPU 架构（如 ARM64 或缺少匹配动态加载器的系统）。部分桌面文件管理器需允许「作为程序执行」才能双击运行；终端执行不受该选项限制。替代入口为 \`python3 GenericStart.py\`。

## 1.5 所有平台共用的首启事实
- 静态服务默认只监听回环地址 \`127.0.0.1:8180\`（冲突时顺延）；\`8181\` 保留给本地桥。
- \`runtime/GenericStart.py\` 下发 \`Cross-Origin-Opener-Policy: same-origin\` 与 \`Cross-Origin-Embedder-Policy: require-corp\`，多线程 WASM 依赖这两个响应头；若多线程不可用，按 1.7 排查响应头，不要把单线程降级当算法错误。
- 浏览器需支持 ES module、WebAssembly、Web Worker 与 Service Worker。
- 关闭顺序：先在控制面板按 \`0\`（或结束服务进程），再关闭浏览器标签，以免下次启动误判端口占用。

## 1.6 手机、平板、PWA 与鸿蒙
Android、iOS/iPadOS 与 ChromeOS 没有本地启动器，入口是用现代浏览器访问已部署的 HTTP(S) 站点。\`manifest.json\` 声明了 \`standalone\` 显示模式；Safari 可通过分享菜单「添加到主屏幕」安装为 PWA。HarmonyOS 需严格区分浏览器访问与原生应用包：仅凭源码目录或构建环境存在，不宣称原生安装包已签名或已通过赛事规则验收。

PWA 离线能力取决于实际已缓存资源。\`src/generated/sw-assets.js\` 当前预缓存清单包含 \`{{SW_ASSETS_COUNT}}\` 项资源（清单 REV \`{{SW_REV}}\`），大体积字库、按需 WASM 与图鉴/科普扩展包按需加载。验证离线前，请先联网打开目标页面与资源，再断网重载核验。移动端没有 Windows 外部可执行桥。

## 1.7 第一次成功与排错
首次成功只做一个可核对动作：在 \`#/home\` 粘贴 \`Zm9v\` 点「一键解码」，或在 \`#/op/base64\` 选「解码」，核对 \`base64.decode("Zm9v") = "foo"\`。随后拖入一份自建小文件确认报告、下载与取消，再清空输入确认旧输出不会残留。

| 现象 | 先检查 | 不要做 |
|---|---|---|
| 页面空白或模块加载失败 | 是否通过 HTTP 服务打开；开发者工具网络请求状态 | 修改密文凑答案 |
| 多线程 WASM 不可用 | 服务是否下发 COOP / COEP 响应头 | 把单线程降级当算法错误 |
| 图片、音频、压缩包无结果 | 是否走文件拖入/选择通道，而非把 hex 文本粘进文本框 | 先怀疑算法实现 |
| 端口被占用 | 控制面板清端口，或为 \`runtime/GenericStart.py\` 换端口 | 盲目结束未知系统进程 |

## 1.8 安全与联网边界
本地计算不代表所有操作永不联网：手动外链、版本检查链接、按需资源拉取、用户自备 AI endpoint 以及在线 OCSP/CRL 证书撤销核验属于独立边界。应用内所有网络外发路径受 Fail-Closed 联网确认门禁保护——未显式确认时零外发。截屏或录屏切勿包含真实密码、私钥、个人目录或授权文件；回环启动说明不可直接套用于局域网或公网暴露。
`
    },
    {
      id: "workflow",
      title: "2　一把梭、配方与节点工作区：先得到线索，再验证",
      body: `
## 2.1 首页一把梭：先出假设
默认入口为 \`#/home\`，输入区支持文本粘贴与文件拖入（\`Enter\` 解码，\`Shift+Enter\` 换行，\`Ctrl / ⌘ + K\` 全局搜索算子）。粘贴 \`Zm9v\` 触发一键解码，应看到 \`Base64 → foo\` 候选。候选旁的排序分是启发式指标，不是统计意义上的正确概率；可读字符串也不是密码学认证。

三个辅助控制按需调整：
- **目标特征**：正则表达式命中后高亮置顶，不过滤其他候选。
- **密钥**：填写后才尝试 AES / DES / RC4 / XOR / 维吉尼亚等带密钥算法。
- **音频仅分析前 N 分钟**：\`0\` 表示全量，仅在拖入音频文件时生效。

若无结果，先核对输入形态是原始文件字节、十六进制展示文本、Base64 还是转义字符，再逐项放宽强度。

## 2.2 配方链：线性多步串联
入口为 \`#/recipe\`（支持流式视图与预设配方）。一个可复跑的两步教学例：
1. 在搜索框添加 \`url\`（URL 编码），方向选「解码」，输入 \`%5A%6D%39%76\`，中间输出应为 \`Zm9v\`。
2. 追加 \`base64\`，方向选「解码」，整链输出应为 \`foo\`。
3. 开启「显示每步结果」核对每一步中间值。

导出与分享默认只保存配方步骤与参数，不含输入内容；文件链的原始字节不写入 JSON，接收方需重新载入文件。导入只恢复配置，不执行外来脚本。

## 2.3 节点工作区（\`#/nodes\`）：DAG 编排与具名输出端口
\`{{APP_VERSION}}\` 提供完整的节点工作区（独立路由 \`#/nodes\`，亦可在 \`#/recipe\` 页内切换），采用类似 ComfyUI 的有向无环图（DAG）节点连线画布：
- **特殊节点与参数提升**：内置 \`@input\`、\`@output\`、\`@const\`、\`@note\` 及辅助适配节点；可将算子参数提升为端口，由上游输出或常量动态驱动，并支持按端口数据类型过滤节点库。
- **具名输出端口（\`outputPorts\`）**：算子通过 \`outputPorts\` 声明显式区分不同性质的输出——文件/二进制产物（\`bytes\`）、可读分析报告（\`text\`）、结构化 \`json\` 数据与执行状态（\`status\`）。下游连线只消费所连接的端口，避免把文字报告误当原始字节流送入下一步解码。
- **流式/节点桥接（\`flowBridge\`）**：线性单链配方可在流式视图与节点画布之间双向转换；当图中包含条件分支、汇聚、分组、断点、结构化多字段或专用文件/参数端口时，桥接器会显式提示保留在节点视图中执行，不做静默丢弃。

## 2.4 批处理与 CSV 任务
除单次输入外，工具箱提供多文件/目录批处理面板与独立 Worker 队列驱动的 **CSV 批量任务引擎**（当前覆盖 \`{{BATCH_OPS}}\` 项已验证算子，含文本、扩展及文件/二进制算子）。使用流程为：下载 CSV 模板 → 填入多组输入与参数（或绑定本地文件）→ 运行队列并核对逐行状态 → 导出结果 CSV、JSON 或汇总产物 ZIP。任何单行失败或取消均独立记账，不能把空 ZIP 当成批处理成功。

## 2.5 扩展页与双计数口径
顶栏「扩展」进入 \`#/plugins\`。官方 dCode 扩展包（\`addons/dcode-extras-2026-10\`）默认未启用；仅在用户显式启用后加载，左侧导航随后出现扩展分类分组。主库与扩展必须分开记账：主库 \`{{MAIN_OPS}}\` 项 + 官方扩展 \`{{ADDON_OPS}}\` 项 = 全库 \`{{TOTAL_OPS}}\` 项（超过一千种内置与扩展算子）。覆盖率对照表中的历史站点条目数不可直接与已注册算子数相加。

## 2.6 工作流边界与取消
- 自动执行在遇到大输入、重运算节点或涉及网络/持久化随机配置的算子时会暂停，等待手动点击执行。
- 取消操作停止后续步骤并保留已完成步结果；修改参数后，旧输出仅供对照。
- 哈希、摘要、筛选与报告生成不可逆，切换方向按钮不能逆转整条链。
`
    },
    {
      id: "tour",
      title: "3　按真实路由导览：常用到不常用",
      body: `
## 3.1 完整路由总表
\`index.html\`（\`src/main.js\`）与 \`minimal.html\`（\`src/ui-minimal/app.js\`）保持 1:1 路由同构：

| 路由 | 页面 | 主要入口 | 典型首动作 |
|---|---|---|---|
| \`#/home\` | 首页 · 一把梭 | 默认页；左侧置顶项 | 粘贴 \`Zm9v\` 点「一键解码」 |
| \`#/all\` | 全部算法 | 顶栏按钮；首页卡片 | 按分类或关键词浏览 |
| \`#/op/<opId>\` | 单个算子工作台 | 搜索框、左侧分类、直链 | 先定方向与参数，再输入 |
| \`#/recipe\` | 配方链 | 左侧「配方链」；首页卡片 | 串联多个步骤并核中间值 |
| \`#/nodes\` | 节点工作区 | 路由直链；配方页切换 | 拖拽节点并连接具名输出端口 |
| \`#/gm\` | 国密与合规工作台 | 左侧/快捷入口（别名 \`#/gmhub\`） | 核对商密自检状态与算法分区 |
| \`#/audit\` | 智能密码弱点工作台 | 快捷入口 / 国密工作台内嵌 | 粘贴脚本/PEM 自动抽参诊断 |
| \`#/gmeval\` | 密评量化评估 | 国密工作台评估分区 / 直链 | 按 GB/T 39786 / GM/T 0115 评估 |
| \`#/inspect\` | 字符显示器与综合体检 | 左侧置顶项 | Hex/Unicode/不可见/Tab 6 分诊 |
| \`#/codeimg\` | 图形编码查询 | 左侧置顶项 | 在 \`{{CODEIMAGE_COUNT}}\` 张图鉴中按形筛选 |
| \`#/quickconv\` | 快速换算 | 左侧置顶项 | 核对有符号/无符号与位宽 |
| \`#/tools\` | 本机工具 | 环境面板入口 | 探测本机运行时与桥状态 |
| \`#/plugins\` | 扩展 · MCP | 顶栏「扩展」 | 启用官方扩展或配置 MCP |
| \`#/about\` | 关于 | 顶栏「关于」 | 核对版本 \`{{APP_VERSION}}\` 与许可 |

## 3.2 上方：顶栏与环境面板
顶栏包含品牌与版本号（\`{{APP_VERSION}}\`）、全局搜索（\`Ctrl / ⌘ + K\`）、全部算法、关于、环境、扩展、语言、检查更新（外链发行页，非应用内自动升级）、GitHub、主题切换以及完整/极简界面切换入口。品牌名与图标可由授权文件覆盖，但不改变任何密码学实现。

记录复现至少写清五项：版本、\`opId\`、方向、参数取值、输入表示形式。

## 3.3 左方：置顶入口与分类树
左侧导航顶部放置高频工作台置顶入口，下方按注册表 \`CATEGORIES\` 声明顺序列出分类（启用官方扩展后追加扩展分类）。带有 \`family\` 属性的同族算子在菜单中聚合成 \`×N\` 条目，进入后可通过分段滑块切换同一家族中的不同独立算子（每档对应各自独立 \`opId\`）。收藏与折叠仅用于导航便利，不代表覆盖计数。

## 3.4 中间：单算子工作台与自适应输入
桌面宽屏下参数区与输入/输出区并排呈现，窄屏（\`< 860px\`）自动切换为抽屉与纵向堆叠。常规练习：在 \`#/op/base64\` 将 \`Zm9v\` 解码为 \`foo\`；在 \`#/op/sha256\` 对 \`abc\` 计算标准摘要 \`ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad\`，切勿把可读摘要误当可逆编码。

针对特殊输入形态，\`{{APP_VERSION}}\` 为算子配备了四类自适应输入能力：
- **原图与 Unicode 可点符号键盘**：覆盖 \`{{SYMBOL_KEYBOARDS}}\` 项符号/古典算子，使用未重绘 CC-BY 原站 PNG 切图与原生 Unicode 字形，并联动分段变体滑块（\`control: "segmented"\`）——当前变体不支持的字母或控制信号自动置灰禁用。
- **交互式视觉谜题编辑器**：提供 \`{{GAME_EDITORS}}\` 项可视化棋盘/谜题编辑器（网格棋盘、字母/数独/逻辑区域谜题、猜数字反馈历史），配合结构化多字段，完整覆盖官扩 \`cat-game\` 全部 44/44 个谜题算子。
- **方向感知对端多输入槽位**：基于 \`objectInputContract\` 的 \`slots\` 与 \`activeFieldsForDirection\`，按编码/解码/运行方向动态切换所需操作数与字段，互不串扰。
- **全库双语 MD + LaTeX 科普卡**：全部 \`{{TOTAL_OPS}}\` 项算子均配齐中英双语 Markdown + LaTeX 公式科普卡片（\`index.html\` 用 KaTeX 渲染，\`minimal.html\` 支持原生 MathML 与按需增强）。

## 3.5 专项工作台：国密合规、弱点诊断与字符体检
- **国密与合规工作台（\`#/gm\`）**：整合「商密算法 / 非对称工具 / 证书签章 / 随机自检 / 弱点诊断 / 密评评估 / 国密科普」7 个分区，覆盖 SM2（含 Z/e 计算与两方协同签名）、SM3、SM4（含逐轮追踪）、SM9（标识密钥/签验/加解密/封装/协商）、ZUC / ZUC-256 / 128-EEA3 / 128-EIA3，以及 GM/T 0005 15 项二元随机检测与 GM/T 0028-2024 软件层自检状态机（\`uninitialized → testing → ready / error\`，含已知答案 KAT 与模块 SHA-256 完整性核验）。**诚实边界**：因脚本与清单同处本地可修改目录，该门禁仅提供软件逻辑层自检与完整性核对，不构成硬件信任根，也不宣称已通过 GM/T 0028 安全级别认证或 GM/T 0039 机构检测。在线 OCSP/CRL 检查受 Fail-Closed 弹窗门禁保护。
- **弱点诊断工作台（\`#/audit\`）**：支持自由粘贴 Python 题面脚本、\`key = value\`、JSON 或 PEM/DER 证书，自动抽参并预检 RSA 攻击点、ECC/SM2 随机数重用/线性相关/弱 \`k\` 区间以及分组密码模式弱点。
- **字符显示器与综合体检（\`#/inspect\`）**：除 Hex+ASCII、Unicode 逐字符、不可见字符、渲染全部与拼字 IDS 五个视角外，**第 6 标签页「综合体检 / Misc」**支持多文件队列体检、递归 ZIP 解包检查、Flag 正则扫描、字节频率统计与拼接探测。

## 3.6 其余辅助页与推荐顺序
- **图形编码查询（\`#/codeimg\`）**：收录 \`{{CODEIMAGE_COUNT}}\` 张图形编码对照表（含 \`{{SVG_IMAGE_COUNT}}\` 张自制矢量图，如 Polybius / Tap Code / ADFGX / ADFGVX / Baudot / 算筹等），用于按字形缩小候选范围，最终仍需回到具体算子核对变体。
- **快速换算（\`#/quickconv\`）**：显式区分有符号/无符号、位宽与字节序。
- **本机工具（\`#/tools\`）**：版本探测、命令复制与桥执行分离。

推荐初次使用顺序：顶栏识别版本与搜索 → 高频 Base/文本/哈希 → 单算子参数与自适应输入 → 配方/节点与批处理 → 专项工作台（\`#/gm\` / \`#/audit\` / \`#/inspect\`）。
`
    },
    {
      id: "reference",
      title: "4　逐 op 参考与密码族谱：输入、输出、参数与证据",
      body: `
## 4.1 契约来源、缺口记录与双向边界
本章后附经过人工整理的中英双语条目详解；全库完整注册条目共计 \`{{TOTAL_OPS}}\` 项（主库 \`{{MAIN_OPS}}\` 项 + 官方扩展 \`{{ADDON_OPS}}\` 项，合计超过一千种算子）。名称、方向、\`params\`、\`fields\`、\`outputPorts\`、默认值与选项均直接来自构建时实时加载的注册表与扩展包。schema 未声明单位、上下界或行为细节的，明确记为缺口，不从变量名臆测。

单向算子只有 \`run\` 时，不制造「解码」；双向算子也不保证对所有输入一一可逆（大小写归一化、容错剔除、字符集与随机盐/封装均会影响互通）。文件类算子必须严格区分文本报告与二进制产物。

## 4.2 后量子密码（PQC）家族
工具箱内置完整的后量子标准化与研究算子簇（\`postQuantum\` / \`lattice\` / \`asym\` 分类）：
- **标准 KEM 与签名**：ML-KEM（FIPS 203）、ML-DSA 与 HashML-DSA 预哈希模式（FIPS 204，支持 \`none\` / \`SHA-256\` / \`SHA-512\` / \`SHAKE128\` / \`SHAKE256\`）、SLH-DSA 与 HashSLH-DSA（FIPS 205）、Falcon-512 / 1024 公钥解析与签名验签。
- **混合、格与哈希签名**：TLS 1.3 后量子混合 KEM（RFC 10024）、X-Wing 混合 KEM、FrodoKEM-640/976/1344-SHAKE（ISO/IEC 18033-2 保守 LWE KEM）、XMSS / LMS 有状态哈希签名（RFC 8554 / SP 800-208）、NTRU 与 HQC。
- **标准密钥封装格式**：支持 RFC 9935 / RFC 9881 规范的 ML-KEM 与 ML-DSA SPKI / PKCS#8 PEM/DER 密钥互转及 PQC blob 解析。

## 4.3 零知识证明（ZK）与椭圆曲线（ECC）家族
- **零知识证明（\`zeroKnowledge\`）**：覆盖 Schnorr 知识证明与验证（\`schnorrProof\` / \`schnorrProofVerify\`）、RFC 9497 批处理 DLEQ 等离散对数证明（\`dleqProof\` / \`dleqProofVerify\`）、CDS94 Sigma AND/OR 组合证明（\`sigmaComposeProof\` / \`sigmaComposeVerify\`）以及 Bulletproofs 内积范围证明（\`bulletproofRangeProve\` / \`bulletproofRangeVerify\`）。
- **椭圆曲线（ECC）**：全库完成 **150/150 权威椭圆曲线**参数覆盖（涵盖命名曲线、扩展模型、历史标准曲线与研究曲线，含 MIRACL Core 参数表），支持 OID 与曲线名双向反查、SEC 1 点压缩/解压（\`eccPointCompress\`）、小子群/无效曲线攻击（\`eccSubgroupAttack\`）及 ECDSA/SM2 弱点诊断（\`eccWeaknessAudit\`）。

## 4.4 古典密码与冷战机械密码机
古典与机械密码覆盖从手工纸笔到冷战多转子设备：
- **二战与冷战机械机**：Enigma（含 3/4 转子全预设）、Purple、Fialka（Фиалка М-125）、KL-7（TSEC/KL-7）、NEMA、SG-41、Hebern、CX-52、M-209、M-138-A、Lorenz、Typex 与 SIGABA。
- **现代手工/纸笔密码**：LC4、Gromark、Mirdek、Diana、CipherSaber、VIC 等。
- **图符键盘支持**：\`{{SYMBOL_KEYBOARDS}}\` 项符号与古典算子配备点击式原图/Unicode 键盘与变体滑块，降低手工抄录转译错误。

## 4.5 条目详解阅读说明
书末附录按 \`opId\` 字母序收录了精选核心与 StegSolve 专项中英配对条目。每条区分「实现来源」「标准文档」「参数口径」与「实例状态」：标注「未实跑」或占位示例者不作为当前版本实跑通过证明；已实跑示例标明输入字节、方向与覆盖参数。
`
    },
    {
      id: "collections",
      title: "5　集合工具逐子功能操作",
      body: `
## 5.1 StegSolve：先看图，再提取
进入 StegSolve 后先载入真实图像文件（PNG / APNG / GIF / JPEG / BMP / WebP 等）。核心能力按四条轴线组织：
1. **42 通道与位平面变换（\`STEGSOLVE_TRANSFORMS\`）**：包含原图、反色、A/R/G/B 各 8 个位平面、完整通道、随机色图映射与灰度位视图。这些变换用于暴露低位或同值结构，不是解密算法；随机着色不提升随机性，也不证明存在隐藏载荷。
2. **APNG 与 GIF 动画帧浏览**：支持解析动画 GIF 与 APNG 的逐帧合成画面，可上一帧/下一帧步进浏览、查看帧总览缩略图并导出当前帧 PNG；首帧的 42 通道总览结论不能直接外推至后续帧。
3. **Data Extract（数据提取）与魔数雕刻**：支持按 R/G/B/A 勾选 bit0–bit7，指定行/列扫描、通道顺序与 MSB-first/LSB-first 组装；预览限于前 64 KiB，完整字节请用「保存 Bin」。提取结果内置 **常见文件魔数雕刻（Magic Carving）**，可自动定位内嵌的 ZIP、PNG、JPEG、GIF、7Z、GZIP、RAR、PDF、ELF、WAV、SQLite 等偏移并支持预览与提取。
4. **图像合并、立体图、格式报告与批量导出**：合并支持两图 XOR/OR/AND、算术加减乘、逐通道明暗与水平/垂直交织（像素运算不同于文件字节异或）；立体图按 \`0\` 到 \`width - 1\` 像素偏移异或；格式报告解析 PNG/GIF/JPEG/BMP 结构与尾部附加数据；批量导出受 256 MiB 预算限制打包 ZIP。

## 5.2 一把梭、穷举与弱点诊断
识别指纹只负责缩小候选范围，不等价于数学唯一性证明。密码弱点诊断（\`#/audit\`）对多组 RSA 模数/指数、ECC/SM2 签名 \`(r, s, z)\` 与分组密文执行结构化关联分析，并给出明确的数学依据与关联算子跳转；无明确参数关系时保持「未命中/待定」而非强行凑数。

## 5.3 配方、节点图与 CSV 批处理
- **配方与节点图（\`#/recipe\` / \`#/nodes\`）**：在流式链或节点画布中核对中间输出；使用带 \`outputPorts\` 的算子时，分别从 \`bytes\`、\`text\`、\`json\` 或 \`status\` 端口连线，确保二进制流不被文本报告污染。
- **CSV 批处理（\`{{BATCH_OPS}}\` 项算子）**：批量执行前先用 1 条小样本在单算子工作台核通参数与方向，再导入 CSV 队列；对每项输出分别核对成功/失败/取消状态及产物文件归属。

## 5.4 编码图鉴、字符体检、快速换算与本机工具
- **编码图鉴（\`#/codeimg\`）**：共 \`{{CODEIMAGE_COUNT}}\` 张参照图，支持按类别筛选与缩放浏览，用于人工缩小符号候选后回到对应算子核对。
- **字符体检与综合分诊（\`#/inspect\`）**：前 5 个标签页覆盖 Hex+ASCII、Unicode 逐字符、不可见字符、渲染全部与拼字 IDS；第 6 标签页 **综合体检 / Misc** 用于多文件快速分诊（含递归 ZIP 展开、Flag 正则匹配、频率与拼接扫描）。
- **快速换算（\`#/quickconv\`）与本机工具（\`#/tools\`）**：数值换算需显式确认位宽与有符号性；本机工具页区分「环境探测」「复制安装命令」与「实际触发安装」，网页未连本地桥时仅展示命令不代表已安装。
`
    },
    {
      id: "afterword",
      title: "6　后记：版本、来源、许可与未完成项",
      body: `
## 6.1 这一版是什么
本手册对应运行时版本 \`{{APP_VERSION}}\`（取自 \`src/core/version.js\`）。构建时实时统计基线如下：
- 全库算子总数：\`{{TOTAL_OPS}}\` 项（主库 \`{{MAIN_OPS}}\` 项 + 官方扩展 \`{{ADDON_OPS}}\` 项）。
- 图鉴与交互输入：\`{{CODEIMAGE_COUNT}}\` 张编码图鉴、\`{{SYMBOL_KEYBOARDS}}\` 项符号键盘算子、\`{{GAME_EDITORS}}\` 项交互式棋盘/谜题视觉编辑器（协同命名字段覆盖 44/44 游戏类算子）。
- 批处理与离线缓存：\`{{BATCH_OPS}}\` 项 CSV 批处理算子；\`src/generated/sw-assets.js\` 预缓存 \`{{SW_ASSETS_COUNT}}\` 项静态资源（REV \`{{SW_REV}}\`）。

本书是一份带证据状态的技术参考，**不是**对全部条目已完成独立第三方密码学审计的认证书，亦**不**构成商用密码产品认证或 GM/T 0028 / GM/T 0039 机构检测声明。

## 6.2 事实从哪来
- 算子名称、方向、参数与输出端口定义来自注册表实际加载结果（\`src/core/registry.js\`、\`src/core/registerAll.js\`）及官方扩展入口（\`addons/dcode-extras-2026-10/index.js\`）。
- 启动器、路由与双端界面行为来自包根启动脚本、\`runtime/GenericStart.py\`、\`src/main.js\` 与 \`src/ui-minimal/app.js\`。
- 图鉴、符号键盘、游戏编辑器、批处理与离线清单计数由构建脚本 \`tools/build_manual.mjs\` 在生成时从对应模块实时采集，拒绝使用过期硬编码数字。

## 6.3 许可与参考致谢
- 仓库根 \`LICENSE\` 为 Apache License 2.0。
- 原生启动器子项目单独按 GPL-2.0-only 分发，内含 Mongoose 7.23 采用其 GPLv2 选项（见 \`platforms/launcher-native/COPYING\`、\`platforms/launcher-native/LICENSE.mongoose\` 与 \`platforms/launcher-native/THIRD_PARTY_NOTICES.md\`）。
- MIRACL Core 曲线参数表按 Apache-2.0 使用，来源说明见 \`public/licenses/miracl-curve-parameters.txt\`。
- 符号键盘所引用的原站图符保留 CC-BY 署名与未重绘原文件；天珩全字库按原作者非商用声明引用（见 \`src/ui/fonts.css\`）。
- 完整开源依赖、参考项目与作者信息（EternalBlaze）详见应用内 \`#/about\` 页面。

## 6.4 尚未完成与诚实边界
- **真机演示媒资**：Windows、macOS（Apple Silicon / Intel）、Linux 桌面首启录屏、移动端 PWA 断网实测及 HarmonyOS 真机包验收仍以实际发行件实测记录为准，不以源码存在代替真机验收。
- **扩展与更新边界**：官方扩展包（\`{{ADDON_OPS}}\` 项）维持 Beta 定位；顶栏「检查更新」指向外链发行页，不包含应用内自动更新器。
- **签名与安全认证边界**：原生启动器是否签名/公证取决于实际分发包与操作系统提示；\`#/gm\` 的 GM/T 0028 门禁仅为前端软件逻辑自检与文件 SHA-256 完整性校验。

## 6.5 修订纪律与离线阅读保障
每次源码变更后重新生成本手册时，必须重新校验实时占位统计与配对条目，不把旧版本的通过记录沿用到新版本。本手册 HTML 内嵌中英双语全文、目录与本地样式，不依赖任何外部 CDN、远程字体或运行时网络请求；在禁用 JavaScript 的 \`file://\` 环境下，全部正文、表格与公式文本依然完整可读，可使用浏览器自带查找功能定位。
`
    }
  ],
  en: [
    {
      id: "install",
      title: "1　Quick start on every supported system",
      body: `
## 1.1 Manual entry, app entries and launcher entries
This offline manual HTML opens directly via \`file://\` double-click and stays fully readable even with JavaScript disabled. By contrast, the toolbox applications themselves (\`index.html\` and \`minimal.html\`) use native ES modules, WebAssembly and Web Workers, so opening them over \`file://\` is **not** supported: module scripts are blocked by the same-origin policy and \`.wasm\` cannot stream-compile as \`application/wasm\`. Extract the complete package, keep \`index.html\`, \`minimal.html\`, \`src/\`, \`public/\`, \`addons/\`, \`bin/\`, \`manifest.json\`, \`sw.js\` and \`sw-assets.js\` in place, and use a bundled launcher to serve a loopback-only HTTP page.

Alongside the default full UI (\`index.html\`), the distribution ships a **Minimal Native UI (\`minimal.html\`)**: it preserves 1:1 feature and route parity with \`index.html\` with zero frameworks, zero custom fonts and zero theme dependencies, using native browser controls (\`<dialog>\`, \`<select>\`, \`<details>\`) and native MathML math rendering (with progressive enhancement). Both UIs share the exact same algorithm core and security gates.

| Platform | Double-click entry | Launcher kernel | Needs Python |
|---|---|---|---|
| Windows | \`Start-Windows.exe\` | single file (PE32+ AMD64, 64-bit) | no |
| macOS | \`Start-macOS.command\` | \`bin/launcher-macos\` (universal2) | no |
| Linux | \`Start-Linux.sh\` | \`bin/launcher-linux\` (ELF64 x86-64) | no |

All three share one startup model and console panel. When no native launcher fits or when specifying a custom port, use \`runtime/GenericStart.py\` (requires Python 3). This manual documents runtime version \`{{APP_VERSION}}\` (single source in \`src/core/version.js\`), covering \`{{TOTAL_OPS}}\` loaded operations (\`{{MAIN_OPS}}\` built-in + \`{{ADDON_OPS}}\` official extension).

## 1.2 Windows
Extract the full package into a writable folder and double-click \`Start-Windows.exe\`. The launcher does not embed web assets; it locates a project root containing both \`index.html\` and \`src/main.js\`, so never drag the executable out of the extracted directory.

On first launch:
1. A console control panel opens showing the static server address (default \`127.0.0.1:8180\`), the local bridge (\`127.0.0.1:8181\`) and numbered actions: \`1\` Restart service, \`2\` Free occupied port, \`3\` Local bridge settings, \`4\` Open in browser, \`5\` Refresh status, \`0\` Exit.
2. Your default browser opens the home page. If the static port is busy it scans upward; the bridge port stays fixed at \`8181\`. If the bridge fails to start, the static web app still runs normally.

External tool invocation via the bridge is available only on Windows where helper executables ship. Without a native launcher, run Python from the package root:

\`\`\`text
py runtime/GenericStart.py
python runtime/GenericStart.py
\`\`\`

## 1.3 macOS
Keep \`Start-macOS.command\` beside \`bin/launcher-macos\`. If execute permission is missing on first use, run once in the extracted directory:

\`\`\`sh
chmod +x Start-macOS.command bin/launcher-macos
./Start-macOS.command
\`\`\`

\`bin/launcher-macos\` is a \`universal2\` binary; having both architecture slices packaged does not substitute for real-machine verification on both Apple Silicon and Intel. If Gatekeeper blocks first open, use System Settings → Privacy & Security → Open Anyway or right-click → Open. Signing and notarization status depend on the actual release package. Alternative entry: \`python3 GenericStart.py\`.

## 1.4 Linux
Keep \`Start-Linux.sh\` and \`bin/launcher-linux\` together, grant execute permission if needed, and run:

\`\`\`sh
chmod +x Start-Linux.sh bin/launcher-linux
./Start-Linux.sh
\`\`\`

\`bin/launcher-linux\` is an ELF64 x86-64 binary and does not cover ARM devices or distributions lacking a matching dynamic loader. Some desktop file managers require enabling "Run as a Program" before double-clicking; terminal execution does not depend on it. Alternative entry: \`python3 GenericStart.py\`.

## 1.5 Facts shared across all platforms
- Static serving binds to loopback \`127.0.0.1:8180\` by default (scanning upward if busy); \`8181\` is reserved for the local bridge.
- \`runtime/GenericStart.py\` emits \`Cross-Origin-Opener-Policy: same-origin\` and \`Cross-Origin-Embedder-Policy: require-corp\`, which threaded WASM requires. If threaded execution falls back to single-thread mode, inspect response headers rather than suspecting the algorithm.
- Browsers must support ES modules, WebAssembly, Web Workers and Service Workers.
- Shutdown order: press \`0\` in the console panel (or stop the server) before closing browser tabs so the next start does not see a lingering socket.

## 1.6 Phones, tablets, PWA and HarmonyOS
Android, iOS/iPadOS and ChromeOS have no local launcher; open a deployed HTTP(S) URL in a modern browser. \`manifest.json\` declares \`standalone\` display mode, and iOS/iPadOS users can use Safari's Share → Add to Home Screen. For HarmonyOS, keep browser access distinct from native packages: the presence of engineering folders does not imply a signed native installer or competition compliance.

Offline PWA availability depends strictly on cached assets. \`src/generated/sw-assets.js\` currently lists \`{{SW_ASSETS_COUNT}}\` precached resources (manifest REV \`{{SW_REV}}\`), while large CJK font planes, WASM packs and code-image/edu packs load on demand. Always open needed views while online, then test reloading offline. Mobile platforms have no Windows executable bridge.

## 1.7 First success and troubleshooting
Make one checkable test your first success: decode \`Zm9v\` with Base64 on \`#/home\` or \`#/op/base64\` and verify \`base64.decode("Zm9v") = "foo"\`. Next, drop a small synthetic file to test reporting, download and cancellation, then clear the input to confirm stale outputs do not persist.

| Symptom | Check first | Do not |
|---|---|---|
| Blank page or module load error | HTTP serving and browser network request status | Mutate ciphertext to force an answer |
| Threaded WASM unavailable | Whether COOP / COEP headers are present | Treat single-thread fallback as an algorithm bug |
| No output on image, audio or archive | Use the file drop/picker channel rather than pasting hex text | Blame the cipher first |
| Port already in use | Free the port in the panel or pass another port to \`runtime/GenericStart.py\` | Kill unfamiliar system processes |

## 1.8 Security and network boundaries
Local execution does not mean nothing can ever touch the network: manual external links, update-check links, on-demand asset packs, user-configured AI endpoints and online OCSP/CRL checks are separate boundaries. Every outbound network path is guarded by a Fail-Closed consent dialog—declining guarantees zero outbound traffic. Keep real passwords, private keys, personal paths and license files out of screenshots, and do not apply loopback instructions to LAN or public deployments without separate access controls.
`
    },
    {
      id: "workflow",
      title: "2　Auto-decode, recipes and node workspace: hypotheses before conclusions",
      body: `
## 2.1 Home auto-decode: propose hypotheses
The default route is \`#/home\`, accepting pasted text or dropped files (\`Enter\` to decode, \`Shift+Enter\` for newline, \`Ctrl / ⌘ + K\` to search operations). Pasting \`Zm9v\` produces the \`Base64 → foo\` candidate. Ranking scores are heuristic sorting signals, not calibrated probabilities, and readable text is not cryptographic verification.

Adjust the three controls deliberately:
- **Target pattern**: regex matches highlight and pin candidates without discarding other results.
- **Key**: supplying a key enables keyed candidates such as AES / DES / RC4 / XOR / Vigenère.
- **Audio first N minutes**: \`0\` analyzes the full file; applies only when an audio file is dropped.

If nothing useful appears, check whether the input represents raw file bytes, hex display text, Base64 or escaped characters before raising search strength.

## 2.2 Recipe chain: linear multi-step pipeline
Open \`#/recipe\` to build linear chains or load presets. A reproducible two-step teaching chain:
1. Add \`url\` (URL encoding), set direction to Decode, and input \`%5A%6D%39%76\`; intermediate output is \`Zm9v\`.
2. Append \`base64\`, set direction to Decode; final output is \`foo\`.
3. Enable "Show each step" to verify every intermediate value.

Exporting and sharing omit input data by default; file bytes are never serialized into recipe JSON and must be re-selected by the recipient. Importing restores configuration only and never executes foreign scripts.

## 2.3 Node workspace (\`#/nodes\`): DAG orchestration and named output ports
Version \`{{APP_VERSION}}\` provides a dedicated node workspace (\`#/nodes\`, also switchable inside \`#/recipe\`) with a ComfyUI-style directed acyclic graph (DAG) canvas:
- **Special nodes and parameter promotion**: includes \`@input\`, \`@output\`, \`@const\`, \`@note\` and helper nodes; parameters can be promoted to ports driven by upstream outputs or constants, and the node library filters by port data type.
- **Named \`outputPorts\`**: operations declare explicit named output ports separating binary products (\`bytes\`), human-readable reports (\`text\`), structured \`json\` objects and execution \`status\` (\`status\`). Downstream edges receive only the wired port, preventing report prose from corrupting binary pipelines.
- **Flow/node bridge (\`flowBridge\`)**: converts compatible linear chains between flow view and node canvas, and explicitly refuses silent conversion when branches, merges, groups, breakpoints, structured fields or custom parameter/file ports require the full node graph.

## 2.4 Batch processing and CSV tasks
Alongside multi-file/directory batching, a Worker-backed **CSV batch task runner** covers \`{{BATCH_OPS}}\` validated operations (\`BATCH_TASK_OPS\`, including file/binary and extension ops) with explicit size limits, CSV template download, per-row status tracking and CSV/JSON/ZIP artifact export. Every failure or cancellation is tracked individually; an empty ZIP never counts as batch completion.

## 2.5 Extensions page and separate counting
The top-bar Extensions button opens \`#/plugins\`. The official dCode extension (\`addons/dcode-extras-2026-10\`) is opt-in and disabled by default; enabling it adds extension categories to the sidebar. Always keep counts separate: \`{{MAIN_OPS}}\` built-in operations + \`{{ADDON_OPS}}\` official extension operations = \`{{TOTAL_OPS}}\` total operations (1,000+ built-in and extension operations). Historical reconciliation counts in \`COVERAGE.md\` are not directly summable as registered operations.

## 2.6 Workflow boundaries and cancellation
- Auto-run pauses and waits for manual execution on large inputs, heavy operations or operations touching network/persisted randomness settings.
- Cancelling stops downstream steps while preserving completed results; after changing parameters, prior outputs are stale history only.
- Hashes, digests, filters and reports are irreversible; flipping direction buttons cannot invert a whole chain.
`
    },
    {
      id: "tour",
      title: "3　A tour by real routes: from frequent to occasional",
      body: `
## 3.1 Complete route table
\`index.html\` (\`src/main.js\`) and \`minimal.html\` (\`src/ui-minimal/app.js\`) maintain 1:1 route parity:

| Route | Page | Primary entry | Typical first action |
|---|---|---|---|
| \`#/home\` | Home · Auto-Decode | Default route; left pinned item | Paste \`Zm9v\` and click Decode |
| \`#/all\` | All Operations | Top bar; home card | Browse by category or search |
| \`#/op/<opId>\` | Single Operation | Search, sidebar, deep link | Pick direction and parameters first |
| \`#/recipe\` | Recipe Chain | Left "Recipe" pin; home card | Chain two steps and inspect |
| \`#/nodes\` | Node Workspace | Direct route; recipe view switch | Wire nodes via named \`outputPorts\` |
| \`#/gm\` | GM Compliance Workbench | Sidebar / shortcut (alias \`#/gmhub\`) | Check SM self-test and algorithm tabs |
| \`#/audit\` | Crypto Weakness Audit | Shortcut / GM workbench tab | Paste script/PEM to auto-extract |
| \`#/gmeval\` | GM Quantitative Eval | GM workbench eval tab / route | Score per GB/T 39786 / GM/T 0115 |
| \`#/inspect\` | Character Viewer & Triage | Left pinned item | Hex/Unicode/Invisibles/Tab 6 Triage |
| \`#/codeimg\` | Code Image Gallery | Left pinned item | Filter \`{{CODEIMAGE_COUNT}}\` charts by shape |
| \`#/quickconv\` | Quick Convert | Left pinned item | Confirm signedness and bit width |
| \`#/tools\` | Local Tools | Environment panel link | Probe local runtimes and bridge |
| \`#/plugins\` | Extensions · MCP | Top-bar "Extensions" | Enable official extension or MCP |
| \`#/about\` | About | Top-bar "About" | Verify version \`{{APP_VERSION}}\` and licences |

## 3.2 Top: top bar and environment panel
The top bar holds brand/version (\`{{APP_VERSION}}\`), global search (\`Ctrl / ⌘ + K\`), All Operations, About, Environment (fonts, theme, motion, MCP token), Extensions, Language, Check Update (external release link, not an auto-updater), GitHub, Theme, and the full/minimal UI switch. Licensed branding may override the title/icon without changing algorithms.

Every reproduction note should record at least five fields: version, \`opId\`, direction, parameters and input representation.

## 3.3 Left: pinned items and category tree
Pinned workbench shortcuts sit above \`CATEGORIES\` in registry order (extension categories appear once enabled). Operations sharing a \`family\` collapse into \`×N\` rows with a segmented family slider inside the workbench—each stop selects a distinct \`opId\`. StegSolve is pinned in file steganography; favourites and collapsed folders aid navigation only.

## 3.4 Center: operation workbench and per-algorithm adaptive inputs
Desktop viewports place parameters beside I/O; viewports narrower than \`860px\` collapse the sidebar into a drawer and stack panels vertically. Practice decoding \`Zm9v\` → \`foo\` in \`#/op/base64\`, and verify one-way SHA-256 of \`abc\` (` + "`ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`" + `) without mistaking printable digests for reversible encodings.

For specialized ciphers and puzzles, \`{{APP_VERSION}}\` provides four adaptive input mechanisms:
- **Clickable symbol keyboards**: \`{{SYMBOL_KEYBOARDS}}\` operations feature unredrawn CC-BY source PNG slices and native Unicode \`glyphText\` palettes paired with segmented variant sliders (\`control: "segmented"\`) that automatically disable unsupported symbols per variant.
- **Interactive visual puzzle editors**: \`{{GAME_EDITORS}}\` visual board/puzzle editors (grid boards, word/region/logic puzzles and feedback history), which together with typed multi-field inputs cover all 44/44 \`cat-game\` operations.
- **Directional peer multi-input slots**: \`slots\` and \`activeFieldsForDirection\` in \`objectInputContract\` separate encode, decode and run operands cleanly per direction.
- **Full bilingual MD + LaTeX EDU**: All \`{{TOTAL_OPS}}\` operations include paired Chinese/English Markdown + LaTeX educational cards (KaTeX in \`index.html\`, native MathML with progressive enhancement in \`minimal.html\`).

## 3.5 Dedicated workbenches: GM compliance, weakness audit and inspection
- **GM Compliance Workbench (\`#/gm\`)**: 7 integrated sections (\`sm\`, \`asym\`, \`cert\`, \`random\`, \`audit\`, \`eval\`, \`docs\`) covering SM2 (including Z/e and 2-party cooperative signing), SM3, SM4 (with round-by-round trace), SM9 (IBE keygen/sign/verify/encrypt/decrypt/KEM/key-exchange), ZUC / ZUC-256 / 128-EEA3 / 128-EIA3, GM/T 0005 15-test RNG sampling, GM/T 0028-2024 software self-test state machine (\`uninitialized → testing → ready / error\` with KAT and SHA-256 module integrity checks), and \`#/gmeval\` (GB/T 39786 / GM/T 0115 scoring). **Honesty boundary**: because scripts and manifest live in the same modifiable directory, this provides software logical self-testing only and makes no claim of commercial/external certification (GM/T 0028 level or GM/T 0039 testing). Online OCSP/CRL checks require explicit Fail-Closed consent.
- **Weakness Audit (\`#/audit\`)**: parses challenge scripts, \`key = value\`, JSON or PEM/DER certificates to test RSA attacks, ECC/SM2 nonce reuse / linear nonce / weak \`k\` ranges, and block-cipher mode weaknesses.
- **Character & Misc Inspector (\`#/inspect\`)**: alongside Hex+ASCII, Unicode per-character, Invisibles, Render All and IDS/Radical views, **Tab 6 (Misc Multi-File Triage)** handles multi-file queues, recursive ZIP triage, flag regex scanning, byte frequency and concatenation checks.

## 3.6 Other utility pages and recommended tour order
- **Code Image Gallery (\`#/codeimg\`)**: \`{{CODEIMAGE_COUNT}}\` visual cipher charts (including \`{{SVG_IMAGE_COUNT}}\` self-made SVGs such as Polybius, Tap Code, ADFGX, ADFGVX, Baudot and Counting Rods) to narrow symbol candidates before verifying parameters in an operation.
- **Quick Convert (\`#/quickconv\`)**: confirm signedness, width and endianness explicitly.
- **Local Tools (\`#/tools\`)**: runtime probing, command copying and bridge execution remain separate actions.

Recommended tour order: Top bar & search → high-frequency Base/Text/Hash → workbench parameters & adaptive inputs → recipes/nodes & CSV batch → dedicated workbenches (\`#/gm\`, \`#/audit\`, \`#/inspect\`).
`
    },
    {
      id: "reference",
      title: "4　Per-operation reference: I/O, parameters, families and evidence",
      body: `
## 4.1 Contract sources, explicit gaps and directionality
Paired bilingual entries follow at the end of the book; the full live registry holds \`{{TOTAL_OPS}}\` operations (\`{{MAIN_OPS}}\` built-in + \`{{ADDON_OPS}}\` official extension, 1,000+ operations total). Names, directions, \`params\`, \`fields\`, \`outputPorts\`, defaults and options reflect live module loading. Missing units, bounds or edge behaviors are recorded as explicit gaps rather than guessed from identifier names.

Never invent a decode direction for a \`run\`-only operation, and note that two-way operations can normalize case, drop invalid characters, or apply randomized envelopes. File operations distinguish human-readable text reports from binary products.

## 4.2 Post-Quantum Cryptography (PQC)
The \`postQuantum\`, \`lattice\` and \`asym\` categories provide modern standardized and research PQC primitives:
- **Standard KEMs and signatures**: ML-KEM (FIPS 203), ML-DSA and HashML-DSA pre-hash mode (FIPS 204: \`none\`, \`SHA-256\`, \`SHA-512\`, \`SHAKE128\`, \`SHAKE256\`), SLH-DSA and HashSLH-DSA (FIPS 205), and Falcon-512/1024 public-key parsing and verification.
- **Hybrid, lattice and hash-based schemes**: TLS 1.3 Hybrid KEM (RFC 10024), X-Wing hybrid KEM, FrodoKEM-640/976/1344-SHAKE (ISO/IEC 18033-2), stateful XMSS/LMS signatures (RFC 8554 / SP 800-208), NTRU and HQC.
- **Key formats**: RFC 9935 / RFC 9881 SPKI and PKCS#8 PEM/DER conversion for ML-KEM and ML-DSA plus PQC blob parsing.

## 4.3 Zero-Knowledge Proofs (ZK) and Elliptic Curves (ECC)
- **Zero-Knowledge Proofs (\`zeroKnowledge\`)**: Schnorr knowledge proofs (\`schnorrProof\` / \`schnorrProofVerify\`), RFC 9497 batched DLEQ proofs (\`dleqProof\` / \`dleqProofVerify\`), CDS94 Sigma AND/OR composition (\`sigmaComposeProof\` / \`sigmaComposeVerify\`) and Bulletproofs inner-product range proofs (\`bulletproofRangeProve\` / \`bulletproofRangeVerify\`).
- **Elliptic Curves (ECC)**: **150/150 authoritative ECC curves** across named, extended, historical and research catalogs (including MIRACL Core parameter tables), with OID/name reverse lookup, SEC 1 point compression (\`eccPointCompress\`), small-subgroup/invalid-curve attacks (\`eccSubgroupAttack\`) and ECDSA/SM2 weakness diagnostics (\`eccWeaknessAudit\`).

## 4.4 Classical ciphers and Cold-War mechanical machines
Classical support spans paper ciphers through Cold-War rotor and pin-wheel machines:
- **Mechanical & rotor ciphers**: Enigma (3/4-rotor presets), Purple, Fialka (Фиалка М-125), KL-7 (TSEC/KL-7), NEMA, SG-41, Hebern, CX-52, M-209, M-138-A, Lorenz, Typex and SIGABA.
- **Modern hand ciphers**: LC4, Gromark, Mirdek, Diana, CipherSaber and VIC.
- **Clickable symbol inputs**: \`{{SYMBOL_KEYBOARDS}}\` symbol and classical operations provide clickable original-image / Unicode keyboards with variant sliders to avoid manual transcription errors.

## 4.5 Guide to paired entry sheets
The appendix lists paired \`zh\`/\`en\` reference entries sorted by \`opId\`. Each entry separates implementation source, standards references, parameter conventions and verification status: unexecuted placeholders are explicitly marked, while executed examples document exact input bytes, direction and parameters.
`
    },
    {
      id: "collections",
      title: "5　Collection tools, subfunction by subfunction",
      body: `
## 5.1 StegSolve: inspect first, extract second
Load an actual image file (PNG, APNG, GIF, JPEG, BMP, WebP, etc.). StegSolve organizes analysis along four axes:
1. **42 channel and bit-plane transforms (\`STEGSOLVE_TRANSFORMS\`)**: Original, Inversion, eight A/R/G/B planes each, full channels, random color maps and gray-bit views. These are visual inspection transforms, not decryption algorithms; random color palettes highlight equal values rather than proving hidden payloads.
2. **APNG & GIF frame browser**: decodes composited animation frames for both GIF and APNG, supports stepping prev/next, frame gallery overview and exporting the current frame as PNG. First-frame 42-channel results do not automatically apply to later frames.
3. **Data Extract & magic carving**: selects R/G/B/A bits, row/column scan order, channel permutation and MSB-first/LSB-first assembly. Preview is capped at 64 KiB; use Save Bin for complete extracted bytes. Built-in **magic-byte carving** scans extracted streams for embedded \`ZIP\`, \`PNG\`, \`JPEG\`, \`GIF\`, \`7Z\`, \`GZIP\`, \`RAR\`, \`PDF\`, \`ELF\`, \`WAV\` and \`SQLite\` signatures.
4. **Image Combiner, Stereogram, File Format & Batch Export**: combines two images via XOR/OR/AND, arithmetic, light/dark or horizontal/vertical interlace (pixel math differs from file-byte XOR); Stereogram shifts \`0\` to \`width - 1\` pixels; File Format inspects PNG/GIF/JPEG/BMP structure and trailing bytes; Batch Export packages ZIPs under a 256 MiB budget.

## 5.2 Auto-decode, exhaustive search and weakness audit
Heuristic fingerprints narrow candidates without proving uniqueness. Weakness Audit (\`#/audit\`) inspects multi-group RSA parameters, ECC/SM2 \`(r, s, z)\` signature pairs and block-mode samples, reporting explicit mathematical grounds and linking directly to relevant operations.

## 5.3 Recipes, node graphs and CSV batches
- **Recipes & node graphs (\`#/recipe\` / \`#/nodes\`)**: inspect intermediates step by step, and wire \`bytes\`, \`text\`, \`json\` or \`status\` \`outputPorts\` explicitly in node graphs so report text never corrupts binary streams.
- **CSV batches (\`{{BATCH_OPS}}\` operations)**: validate parameters on a single sample before importing a CSV queue; reconcile per-row failures/cancellations and artifact ownership before declaring completion.

## 5.4 Gallery, inspector triage, quick convert and local tools
- **Code Image Gallery (\`#/codeimg\`)**: \`{{CODEIMAGE_COUNT}}\` reference charts with category filtering and zoom to narrow candidates before verifying in an operation.
- **Inspector & Misc Triage (\`#/inspect\`)**: five single-input inspection tabs plus **Tab 6 (Misc Multi-File Triage)** for batch file queues, recursive ZIP unpacking, flag regex scanning, frequency and concatenation checks.
- **Quick Convert (\`#/quickconv\`) & Local Tools (\`#/tools\`)**: specify signedness and bit width explicitly; treat probing, command copying and bridge execution as separate actions.
`
    },
    {
      id: "afterword",
      title: "6　Afterword: versions, sources, licences and open work",
      body: `
## 6.1 What this version is
This manual documents runtime version \`{{APP_VERSION}}\` (from \`src/core/version.js\`). Build-time verified live metrics:
- Loaded operations: \`{{TOTAL_OPS}}\` total (\`{{MAIN_OPS}}\` built-in + \`{{ADDON_OPS}}\` official extension).
- Visual references & adaptive inputs: \`{{CODEIMAGE_COUNT}}\` code-image charts, \`{{SYMBOL_KEYBOARDS}}\` symbol keyboard ops and \`{{GAME_EDITORS}}\` visual board/puzzle editors (covering 44/44 \`cat-game\` operations alongside typed fields).
- Batch & offline assets: \`{{BATCH_OPS}}\` CSV batch operations; \`src/generated/sw-assets.js\` precaches \`{{SW_ASSETS_COUNT}}\` entries (REV \`{{SW_REV}}\`).

This is an evidence-labelled reference edition, **not** an independent cryptographic audit certificate and **not** a claim of commercial certification or GM/T 0028 / GM/T 0039 institutional testing.

## 6.2 Where the facts come from
- Operation names, directions, parameters and output ports come from live registry loading (\`src/core/registry.js\`, \`src/core/registerAll.js\`) and the official extension (\`addons/dcode-extras-2026-10/index.js\`).
- Launcher, routing and dual-UI behaviour come from the package launchers, \`runtime/GenericStart.py\`, \`src/main.js\` and \`src/ui-minimal/app.js\`.
- Gallery, keyboard, puzzle, batch and Service Worker counts are collected dynamically at build time by \`tools/build_manual.mjs\` instead of hardcoding stale figures.

## 6.3 Licences and acknowledgements
- The repository root \`LICENSE\` is Apache License 2.0.
- The native launcher subproject is distributed separately under GPL-2.0-only, with Mongoose 7.23 under its GPLv2 option (see \`platforms/launcher-native/COPYING\`, \`platforms/launcher-native/LICENSE.mongoose\` and \`platforms/launcher-native/THIRD_PARTY_NOTICES.md\`).
- MIRACL Core curve parameters are used under Apache-2.0 (see \`public/licenses/miracl-curve-parameters.txt\`).
- Original symbol-keyboard source images retain CC-BY attribution unchanged; the Tianheng full Unicode font is referenced under its non-commercial notice (\`src/ui/fonts.css\`).
- Full permissive dependency notices, reference projects and author credit (EternalBlaze) are displayed on \`#/about\`.

## 6.4 Open items and honesty boundaries
- **Real-device media**: live desktop recordings (Windows, macOS Apple Silicon/Intel, Linux), mobile PWA offline-reload captures and HarmonyOS device verification depend on physical release acceptance rather than repository presence alone.
- **Extensions and updates**: the official extension (\`{{ADDON_OPS}}\` ops) remains Beta; top-bar "Check Update" opens an external release link rather than an in-app updater.
- **Signing and compliance**: launcher code signing/notarization depends on the actual distribution package; GM/T 0028 checks in \`#/gm\` are software-level self-tests and SHA-256 integrity checks only.

## 6.5 Revision discipline and offline guarantees
Whenever source modules change, regenerate this manual to refresh live counts and verify paired entries rather than carrying stale pass counts forward. The generated HTML embeds full \`zh\` and \`en\` text, tables of contents and local CSS with zero external CDNs, zero remote fonts and zero runtime fetches; even with JavaScript disabled over \`file://\`, all prose, tables and formula text remain readable and searchable via browser Find.
`
    }
  ]
};

export const opNotes = {
  base64: {
    zh: "Base64 把每 3 字节分成 4 个 6-bit 索引；尾部 padding 不是加密。对任意文件应走字节输入，不能先用 UTF-8 解码再假定可无损编码。默认字母表由表中 dict 给出；编码端 URL-safe 与自定义字母表要与接收端一致。解码前会先删除空白并自动把 - 和 _ 归一为 + 和 /，若同时开启 removeNonAlphabet 与 strictMode，前者先剥离剩余非法字符，strictMode 仅检查清理后的结果；解码非合法 UTF-8 字节时返回转义文本并附 base64.bin 下载。偏移展示是分析报告，不能当作原始 Base64 密文继续串联。",
    en: "Base64 groups three bytes into four six-bit indices; padding is not encryption. Use byte input for arbitrary files rather than a potentially lossy UTF-8 conversion. The table gives the actual 64-character default alphabet. Match URL-safe/custom alphabets with the receiver. Decoding always strips whitespace and normalizes - and _ to + and / first; when both removeNonAlphabet and strictMode are enabled, non-alphabet characters are stripped before strictMode runs. Non-UTF-8 decoded bytes return escaped preview text plus a base64.bin download. Offset display is an analysis report, not interchangeable ciphertext.",
    source: "src/core/base.js", standards: ["https://www.rfc-editor.org/rfc/rfc4648#section-4", "https://www.rfc-editor.org/rfc/rfc4648#section-5", "https://www.rfc-editor.org/rfc/rfc7515#section-2"]
  },
  base16: {
    zh: "每字节两位 hex；大小写影响展示，不改变数值。decode 分隔符决定如何清理文本，Auto 不是严格的取证保真策略。bytesPerLine 单位为字节/行，0 不换行；文本显示的空格和 0x 前缀不属于解码后的文件。",
    en: "Two hex digits represent one byte. Case affects display, not value. Decode delimiters control cleanup; Auto is not strict forensic preservation. bytesPerLine counts bytes per line and zero disables wrapping. Spaces and 0x prefixes in the display are not output file bytes.",
    source: "src/core/base.js", standards: ["https://www.rfc-editor.org/rfc/rfc4648#section-8"]
  },
  url: {
    zh: "百分号编码作用于字节；standard 采用 encodeURIComponent 的保留字符行为，不能笼统称所有字符都严格按 RFC3986 编码。full 额外编码 !*'()；plus 编码时把空格表示为 +。注意：本工具解码端在全部模式下均无条件把 + 还原为空格，若原串含字面加号需先写为 %2B。",
    en: "Percent encoding operates on bytes. standard follows encodeURIComponent, not a claim that every character is encoded identically to a strict RFC3986 component. full also encodes !*'(); plus represents spaces with + during encoding. Note: this tool's decoder unconditionally turns + into a space in every mode; replace literal plus signs with %2B before decoding if they must be preserved.",
    source: "src/core/text.js", standards: ["https://www.rfc-editor.org/rfc/rfc3986#section-2.1"]
  },
  md5: {
    zh: "输出 128-bit 摘要，32 个 hex 字符，不是可解密的密文。查表只对已知候选集合有效，找回一个相同摘要的输入也不证明唯一原文。MD5 已不适合抗碰撞用途；本工具保留用于兼容与教学。",
    en: "The result is a 128-bit digest, represented by 32 hex characters, not decryptable ciphertext. Dictionary recovery tests candidates rather than proving a unique original. MD5 is unsuitable for collision-resistant security and is retained for compatibility/education.",
    source: "src/core/hash.js", standards: ["https://www.rfc-editor.org/rfc/rfc1321", "https://www.rfc-editor.org/rfc/rfc6151"]
  },
  sha1: {
    zh: "默认 80 轮对应常规 SHA-1；减少轮数是分析实验，不再是标准 SHA-1。摘要 160 bit；与文本换行、编码和文件字节有关。SHA-1 碰撞安全性已失效，不能用于新签名安全设计。",
    en: "The default 80 rounds implement conventional SHA-1; reduced rounds are an experiment, not standard SHA-1. Its digest is 160 bits. Encoding, newlines and file bytes matter. SHA-1 no longer provides collision resistance suitable for new signature designs.",
    source: "src/core/hash.js", standards: ["https://csrc.nist.gov/pubs/fips/180-4/upd1/final"]
  },
  sha256: {
    zh: "single 是 SHA-256；all 切换为多摘要报告，不是 256-bit 原始 digest。includeNames 控制报告名称。核验时输入必须是同一字节串，UTF-8 的 abc 与 hex 文本 616263 不是同一个输入。",
    en: "single computes SHA-256; all produces a multi-hash report rather than one 256-bit digest. includeNames controls report labels. UTF-8 abc and the literal hex text 616263 are different messages unless the latter is explicitly decoded first.",
    source: "src/core/hash.js", standards: ["https://csrc.nist.gov/pubs/fips/180-4/upd1/final"]
  },
  hmac: {
    zh: "HMAC 需要同一密钥、摘要算法和消息字节。它提供共享密钥的消息认证，不是公开签名，持有同一密钥者都能生成。key 字段是本实现接受的文本口径，不能只凭看起来像 hex 就当二进制 key；详情核 hash.js。",
    en: "HMAC verification requires the same key, hash and message bytes. It is shared-key message authentication, not a public signature: every holder of the key can produce tags. Follow this implementation's text-key convention rather than treating a hex-looking string as raw key bytes automatically.",
    source: "src/core/hash.js", standards: ["https://www.rfc-editor.org/rfc/rfc2104"]
  },
  caesar: {
    zh: "standard 固定位移，progInc/progDec 按位置改变位移；alpha 与 33–126 可打印 ASCII 环不是同一字母表。shift 是环上的位置数，没有字节长度单位。不要把可读输出当唯一密钥证据。",
    en: "standard uses a fixed shift; progInc/progDec change it by position. The alphabetic ring differs from the printable ASCII 33–126 ring. shift counts positions, not bytes. Readable output alone does not establish a unique key.",
    source: "src/core/fancy.js", standards: []
  },
  rot13: {
    zh: "仅拉丁字母做 13 位轮转，应用两次还原；它不是保密加密。大小写和非字母透传按实现处理，不能把 Unicode 每个字形都当 26 字母环。",
    en: "Latin letters rotate by 13 positions; applying the transform twice reverses it. This is not confidentiality protection and does not place every Unicode glyph on a 26-letter ring.",
    source: "src/core/fancy.js", standards: []
  },
  rabbit: {
    zh: "先选 rabbitMode，再选该模式有效参数。classic 的 32 位 hex 是 16 字节原始 key，其他字符串走口令封装；空 IV 与 8 字节全零 IV 不是同一条件。cc 模式由 keyEnc/ivEnc 解释字节，endianness 与变体必须匹配对端。随机盐封装的正确性要核互通，不能要求每次密文相同。",
    en: "Select rabbitMode before interpreting mode-specific parameters. classic treats 32 hex digits as a 16-byte raw key and other strings as passphrases. An absent IV differs from an all-zero 8-byte IV. cc decodes key/IV using their explicit encodings and requires matching byte order. Randomly salted envelopes need interoperability checks rather than identical ciphertext on every run.",
    source: "src/core/streamcipher.js", standards: ["https://www.rfc-editor.org/rfc/rfc4503"]
  },
  pngChunkList: {
    zh: "先列块后导出。exportRaw 默认 false，selectedChunks 空串表示不选块；0,3,IDAT 混合索引与类型要按报告核对。产物中的原块包括长度/类型/CRC，不是单纯把 IDAT 拼起来就叫 PNG。无 PLTE 时不应声称有调色板索引。",
    en: "List chunks before exporting. exportRaw defaults false; an empty selectedChunks selects nothing. Check mixed index/type selections such as 0,3,IDAT against the report. A raw chunk includes length/type/CRC and is not a standalone PNG. An absent PLTE does not imply palette indices exist.",
    source: "src/core/stegoImage2.js", standards: ["https://www.w3.org/TR/png-3/"]
  },
  gifFrames: {
    zh: "maxFrames 单位为帧，0 要求全部，最大 4096 仍受像素/ZIP 预算约束。首个文件是 ZIP，随后可带前 8 帧 PNG 用于内联预览；未预览的帧仍应在成功导出的 ZIP 中核查。图像合成考虑帧处置，不能只把局部矩形当完整帧。",
    en: "maxFrames counts frames: zero requests all, with a 4096-frame ceiling and separate pixel/ZIP budgets. The first product is the ZIP; up to eight PNG previews may follow. Validate additional frames inside the completed ZIP. Disposal/compositing matters; a local update rectangle is not necessarily a complete animation frame.",
    source: "src/core/stegoImage2.js", standards: ["https://www.w3.org/Graphics/GIF/spec-gif89a.txt"]
  },
  rsaSmallE: {
    zh: "输入 c 是整数。小 e 本身不是漏洞：精确整根需要 m^e 未跨模数，或实现允许的有限 k*n+c 搜索命中整幂。n 留空仅适用于精确 c=m^e 情形。此处是无填充数学攻击前提，不据此宣称可破坏正确使用 OAEP 的 RSA。",
    en: "The input c is an integer. A small public exponent alone is not a vulnerability: exact-root recovery needs an unreduced m^e, or a supported bounded search over k*n+c that finds an exact power. Omitting n only covers c=m^e. These are unpadded mathematical preconditions, not a break of correctly used RSA-OAEP.",
    source: "src/core/rsatool.js", standards: ["https://www.rfc-editor.org/rfc/rfc8017"]
  },
  stegSolve: {
    zh: "这是专页入口；注册表 run 只承接界面行为，不是把图像文件放进一个无参 run 就等于全套分析。各子功能的扫描/bit 顺序、图像合并、帧与产物见第 5 章。",
    en: "This is a dedicated-page entry point. A run-only registry wrapper is not the complete image workflow; chapter 5 documents scan/bit ordering, combination, frames and products.",
    source: "src/core/stegoOpWrappers.js", standards: []
  },
  "dcode-extras-2026-10/math-factorial": {
    zh: "n 字段为空时取主输入；接受非负整数，0!=1。输出位数与内存预算相关，超限要明确拒绝，不能把前若干位冒充完整阶乘。小数或负数不在该运算定义域；大结果可能通过文本文件交付。",
    en: "An empty n field falls back to the main input. The domain is nonnegative integers and 0!=1. Large outputs are governed by digit/memory budgets and may be delivered as a text file. Rejection must not be replaced by a silently truncated factorial; fractional and negative arguments are outside this operation's domain.",
    source: "addons/dcode-extras-2026-10/ops/mathfun.js", standards: []
  }
};

// Explicit units/semantics are based on the cited implementation; absent items remain individually tracked gaps.
export const parameterNotes = {
  "base16.bytesPerLine": ["字节/行；0 不换行", "bytes/line; 0 disables wrapping"],
  "sha1.rounds": ["轮；标准 80，缩减轮为实验", "rounds; 80 is standard, reduced rounds are experimental"],
  "url.mode": ["枚举；standard/full/plus 语义见正文", "enum; standard/full/plus semantics are explained above"],
  "caesar.shift": ["字母表位置数；实现按环处理", "alphabet positions; handled modulo the selected ring"],
  "gifFrames.maxFrames": ["帧；0=全部，最大 4096，另受产物预算", "frames; 0=all, up to 4096, also product-budget limited"],
  "pngChunkList.selectedChunks": ["块索引/类型的逗号列表；空=不导出", "comma-separated chunk indices/types; empty=no export"],
  "pngChunkList.exportRaw": ["布尔开关；开启后仍按 selectedChunks 选择", "boolean; selection still follows selectedChunks"],
  "rsaSmallE.e": ["整数指数，无量纲；默认 3", "dimensionless integer exponent; default 3"],
  "rsaSmallE.n": ["整数模数；空仅适用于精确整根条件", "integer modulus; empty only for the exact-root condition"],
  "dcode-extras-2026-10/math-factorial.n": ["非负整数，无量纲；空取主输入", "dimensionless nonnegative integer; empty uses main input"]
};

export const verifiedSources = [
  { title: "CryptoHack — Hex", url: "https://cryptohack.org/challenges/general/", challenge: "Hex", op: "base16", status: "official-page-read", shot: "真题输入 hex→字节/文本；保留题名与来源，标明非普通 hex 文本哈希" },
  { title: "CryptoHack — Base64", url: "https://cryptohack.org/challenges/general/", challenge: "Base64", op: "base16 / base64", status: "official-page-read", shot: "原题 hex 先解释为字节→Base64 编码，两步与中间字节圈注" },
  { title: "CryptoHack — XOR Starter", url: "https://cryptohack.org/challenges/general/", challenge: "XOR Starter", op: "xor", status: "official-page-read", shot: "label 逐字节异或 13；确认字段接受的 key 编码，拍参数与输出" },
  { title: "CryptoHack — Lemur XOR", url: "https://cryptohack.org/challenges/general/", challenge: "Lemur XOR", op: "stegSolve", status: "official-page-read-attachments-not-downloaded", shot: "下载两张原 PNG，StegSolve 图像合并 XOR，圈注 RGB 像素运算与输出；人工补解析" },
  { title: "CryptoHack — Modular Exponentiation", url: "https://cryptohack.org/challenges/rsa/", challenge: "Modular Exponentiation", op: "rsaModpow", status: "official-page-read", shot: "101^17 mod 22663；核工具真实参数再录入，不用裸 RSA 签名类代替模幂" }
];
