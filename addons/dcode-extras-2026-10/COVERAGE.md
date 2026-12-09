# dCode 扩展包 Beta · 全量覆盖台账（2026-12-09）

- 插件实际 op：**493**（既有批次全量向后兼容 + 2026-12 `sym-batch-1..5` 新增 84 项图形/Unicode 字母表）
- dCode tools-list 去重工具：**988**
- 已入账：**988/988**（未入账 0）
- 988 基线状态：implemented：**570**；mapped：**319**；blocked：**99**
- 988 基线外新增（4 项已实现 dCode 词条）：`alphabet-noita` → `dcode-extras-2026-10/sym-noita`、`code-eternite-artemis-fowl` → `dcode-extras-2026-10/sym-eternean`、`code-pictured-as-perfect` → `dcode-extras-2026-10/sym-pictured-perfect`、`alphabet-copte` → `dcode-extras-2026-10/sym-coptic`
- 原图缺图待补抓：**18 项 `NEEDS_IMAGE_CAPTURE`**（其中 16 项在 988 基线 `blocked` 内、2 项在 988 基线外；严守禁止 AI 自绘替身红线，当前注册表 0 伪造注册）
- 机器可读全表：[`coverage-all.json`](./coverage-all.json)

## 说明

- **implemented** = 插件内有真实纯 JS 实现并通过自测（2026-12 批次将历史 988 表中 80 项原位图/符号字形词条转为真实双向实现，配套未重绘原站 PNG 切图或原生 Unicode 键盘）；**mapped** = 主工具箱/既有插件已有精确对应 op；**blocked** = 剩余 99 项涉及图片/OCR/音频/外部数据库/站点导航/版权字体/未公开规则，无法在不伪造的前提下离线实现。
- 每个条目的判定原因见 `coverage-all.json`。
- 早期旧版覆盖说明仅作历史，不再作为当前口径；本扩展包针对外部权威实现的全量四项往返 + 边界往返尚未全部完成，当前严格维持 **Beta**（`2026.12.0-beta.1`）口径。

## blocked 原因分布（剩余 99 项）

| 数量 | 原因 |
|---:|---|
| 15 | dCode 页面仅提供位图/字体字形，缺少可核验的权威文本或 Unicode 映射 |
| 9 | 自然语言翻译/音译，非确定性密码，需词典或联网 |
| 8 | dCode 专有谐音改写规则未公开，规则近似会伪造结果 |
| 6 | dCode 站点 FAQ 锚点，非算法工具 |
| 5 | 存在多个互不兼容的变体，dCode 未给出唯一文本表 |
| 4 | 依赖 dCode 未公开或需同版本外部码本（词表、页码、共版书籍），无法离线确定性复现 |
| 2 | 参考/索引/文档类工具，不是可逆编码算法 |
| 2 | 视力表图像/字体，非算法 |
| 2 | dCode 专题介绍页，非单一算法 |
| 1 | 地址↔坐标需要外部地理编码数据库或联网服务，仓库未捆绑地址库 |
| 1 | 三维魔方状态旋转，输入格式/规则未文档化 |
| 1 | 输入为图像/手势/乐谱/字体渲染，需图像识别或字体 cmap，纯文本 op 无法忠实处理 |
| 1 | 图片线索语义库缺失 |
| 1 | 外部 Discord 邀请链接，非工具 |
| 1 | 外部站点/页面级条目，不是可离线复刻算法 |
| 1 | 外部支付链接，非工具 |
| 1 | 外语字母参考/输入表，非确定性算法 |
| 1 | 需 DNS 网络查询，违反纯前端零外发 |
| 1 | 需要 JS 解析/执行环境，安全边界外 |
| 1 | 需要 OCR 模型 |
| 1 | 需要 SRTM/IGN 等数字高程模型栅格数据，纯文本算法无法离线给出海拔 |
| 1 | 需要读取栅格图像像素 |
| 1 | 需要读取栅格像素并统计直方图 |
| 1 | 需要国旗图像数据集与识别 |
| 1 | 需要生成并下载二进制文件，文本 op 无法承载 |
| 1 | 需要生成随机像素栅格图像 |
| 1 | 需要圣经全文数据库或联网检索 |
| 1 | 需要手写笔画分割/图像 |
| 1 | 需要特定书籍同一版式（页码/行号），无法通用离线复现 |
| 1 | 需要栅格图像 TSL/HSL 通道分离，主程序未提供 |
| 1 | 需要栅格图像通道分离；主程序 imageBasic 仅支持 RGB 通道 |
| 1 | 需运营商/号码段数据库或外部 API |
| 1 | 隐写技术综述，非单一算法 |
| 1 | 站点占位链接，非工具 |
| 1 | 专有弹球谜题，规则/盘面格式未公开，未实现 |
| 1 | 专有配对词游戏规则未公开 |
| 1 | 专有游戏规则/棋盘未公开 |
| 1 | 自描述句需受约束自然语言搜索，无公开确定性算法 |
| 1 | 坐标反查地点需要地图瓦片/反向地理编码服务，属于联网功能 |
| 1 | Apple CPBitmap 为二进制图像格式，未实现 |
| 1 | dCode 是通用可配置网格读取器，不是固定密码，没有唯一映射可复现 |
| 1 | dCode 页面是地址间驾车/步行/航线路径距离，需要地理编码与道路网络服务，非球面距离公式 |
| 1 | dCode 站点工具索引页，非算法工具 |
| 1 | dCode 站点首页，非算法工具 |
| 1 | dCode 站点说明页，非算法工具 |
| 1 | dCode 站点应用页，非算法工具 |
| 1 | HTML 编辑器 UI，非算法 |
| 1 | Ithkuil 为构造语言词典，非确定性编码 |
| 1 | JavaScript 编辑器 UI，非算法 |
| 1 | Kryptos 为特定雕塑，密钥/分段未完整公开 |
| 1 | Laban 舞谱为图形记谱，非文本算法 |
| 1 | McCormick 历史密码缺少可核实表 |
| 1 | PGP 词表是参考数据而非编码算法，词表未随项目分发 |
| 1 | Shakespeare 完整解释器未实现 |
| 1 | What3Words 使用专有 3 词词表与在线解析服务，词表未公开且不可离线复现 |

## 原图缺图待补抓清单（18 项 `NEEDS_IMAGE_CAPTURE`）

以下 18 项图形字母表本地尚未集齐完整原站图符，严格按不伪造、不 AI 自绘原则保持未注册（`opId = null`）：

| dCode Slug | 应有槽位 | 本地已抓 | 缺图数 | 988 基线状态 |
|---|---:|---:|---:|---|
| `chiffre-acere` | 59 | 10 | 49 | blocked |
| `alphabet-gnomique` | 28 | 19 | 9 | blocked |
| `alphabet-nazcaa` | 36 | 16 | 20 | blocked |
| `code-dada-ourka` | 26 | 16 | 10 | blocked |
| `code-mary-stuart` | 63 | 16 | 47 | blocked |
| `police-bookshelf-symbol-7` | 113 | 20 | 93 | N/A（988 表外） |
| `alphabet-anciens-stargate` | 36 | 15 | 21 | blocked |
| `alphabet-dagues` | 26 | 15 | 11 | blocked |
| `alphabet-passage-fleuve` | 22 | 12 | 10 | blocked |
| `chiffre-arthur-minimoys` | 26 | 15 | 11 | blocked |
| `chiffre-betamaze` | 37 | 16 | 21 | blocked |
| `chiffre-partition-musicale` | 72 | 14 | 58 | blocked |
| `chiffre-semaphore-trousers` | 28 | 12 | 16 | blocked |
| `code-chappe` | 92 | 13 | 79 | blocked |
| `dovahzul-langage-dragons` | 36 | 22 | 14 | blocked |
| `ecriture-nocturne-barbier` | 36 | 13 | 23 | N/A（988 表外） |
| `langue-des-signes-francaise` | 26 | 13 | 13 | blocked |
| `notation-noeuds` | 72 | 11 | 61 | blocked |

> 全量工具逐条状态以 `coverage-all.json` 为准；blocked 与 `NEEDS_IMAGE_CAPTURE` 不是“漏做”，而是当前无法诚实离线实现或原图尚未齐备的明确边界。
