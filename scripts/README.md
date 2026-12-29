# scripts/ — 构建、发行与回归校验脚本

本目录由原 `tools/` 拆分整备而来，按职责分为两层，**不随发行包分发**（运行时所需的外部工具二进制已独立归位至 `runtime/exe/`）：

- **`scripts/build/`**：离线缓存生成、双语手册构建、发行包 `stage/verify`、GPL 对应源码打包、字体切片、CLI 打包与桌面编译脚本。
- **`scripts/checks/`**：架构解耦、UI 样式与动效契约、无头路由、本地桥/MCP、商密边界、浏览器多场景回归与桌面 UIA 验收脚本。

## 常用脚本一览

| 路径 | 干什么 | 什么时候跑 |
|---|---|---|
| `scripts/build/gen_sw_assets.mjs` | 扫描 `src/` + `public/`，生成 `src/generated/sw-assets.js` 与 `src/generated/sw-packs.js`（PWA 预缓存清单 + ASSET_REV） | **改了 `src/` 或 `public/` 里的任何文件后**，并核二次幂等 |
| `scripts/build/pack_release.mjs` | 发行包白名单 `stage` / `verify` / `version` / `list`（唯一清单源对齐 `agent.md §6.2`） | 发版与打包前 |
| `scripts/build/pack_gpl_source.mjs` | 提取 `platforms/launcher-native/` GPL-2.0 对应源码闭环包并校验 | 原生启动器变更或发版前 |
| `scripts/build/build_manual.mjs` | 生成 `manual/manual.zh.html` 与 `manual/manual.en.html` 双语离线 Wiki 手册 | 算子或部署说明更新后 |
| `scripts/build/build_cli_packages.mjs` | 构建离线 CLI 分发包 | CLI 发布前 |
| `scripts/build/desktop_build.py` | 加载 MSVC 环境离线运行 `platforms/desktop-win/` Tauri 2 `cargo test` / `build --release` | Windows 独立版构建与单测 |
| `scripts/build/sync_cn_locale_base.mjs` | 四门中文基底语言的英文占位检查与同步，保留已有译文及技术专名 | `node scripts/build/sync_cn_locale_base.mjs` |
| `scripts/build/gen_readme_ops.mjs` | 从 `src/main.js` 静态 import 闭包 + registry 重新生成 README 编解码清单 | 增删 op 或改分类后 |
| `scripts/build/gen_unicode_caesar.mjs` | 从固定 Unicode 17.0 UCD 生成字母/文字分环表并记录源 SHA | `--check` 核再生字节 |
| `scripts/build/gen_sm_integrity.mjs` | 生成国密模块完整性清单 `smIntegrityManifest.generated.js` | 商密模块变更后 |
| `scripts/build/subset_fonts.py` | 切分天珩全字库 TTF 为按区块 woff2 分片 | 更换字库时 |
| `scripts/build/build_bkcrack.md` / `.sh` | bkcrack WASM 版构建记录与脚本 | 升级 bkcrack 时 |
| `scripts/checks/architecture_check.mjs` | 实载计算核并检查零 UI 依赖与四层导入边界 | 架构/核心/UI 变更后 |
| `scripts/checks/ui_styles_contract_check.mjs` | 校验 `src/ui/` 三层样式契约（`tokens/primitives/shell`）与专页适配器白名单 | 样式层变更后 |
| `scripts/checks/ui_styles_check.mjs` | Edge/Chrome 52 场景三层样式与 `--offline` 离线重载回归 | 样式层与 SW 变更后 |
| `scripts/checks/component_motion_check.mjs` | 核对 `scripts/checks/ui_motion_contract.json` 动效归属 | 动效或 UI 模块变更后 |
| `scripts/checks/ui_adapter_contract_check.mjs` / `ui_plugin_host_check.mjs` / `ui_conformance_check.mjs` | 校验三层标准控件契约、UI 插件宿主与四壳切换/坏包回退 | UI 壳层与插件变更后 |
| `scripts/checks/headless_routes_check.mjs` / `harmony_headless_check.mjs` | 零 DOM 验证全站 14 路由无头控制器与鸿蒙宿主同源 | 路由与引擎变更后 |
| `scripts/checks/workbench_controller_check.mjs` / `workbench_presentation_check.mjs` / `workbench_assets_check.mjs` | 工作台无头状态机、渐进披露与全套资产门禁聚合 | 工作台变更后 |
| `scripts/checks/runtime_services_check.py` / `mcp_http_check.mjs` / `launcher_startup_check.mjs` | 验证 `runtime/GenericStart.py`、本地 MCP HTTP/stdio 与原生启动器生命周期 | 启动器/桥/MCP 变更后 |
| `scripts/checks/desktop_ui_plugin_uia_check.py` | Windows 独立版 `EBCrypto.exe` 实窗 UIA 6 步外置 UI 插件与标题栏融合验收 | 独立版实包验收 |
| `scripts/checks/sm2_boundary_check.mjs` / `sm2_attack_check.mjs` / `sm_attack_check.mjs` | 国密 SM2/SM3/SM4 边界往返与攻击回归 | 商密模块变更后 |
| `scripts/checks/operation_metadata_check.mjs` / `operation_audit_check.mjs` / `io_mode_check.mjs` | 操作元数据、审查账本与输入模式契约门禁 | 算子元数据变更后 |

## gen_sw_assets 的双处同步（坑）

懒加载资产（字体平面 / WASM / 语言包 / 对照图……）**不进预缓存**，靠 Service Worker 运行时回填。规则写在两处，**必须同步改**：

1. `scripts/build/gen_sw_assets.mjs` 的 `EXCLUDE_RULES`（决定不进预缓存清单）
2. `sw.js` 的 `RUNTIME_CACHE_FIRST`（决定运行时网络→回填缓存→cache-first）

## pack_release 用法

```bash
node scripts/build/pack_release.mjs stage   [--channel <渠道名>]
node scripts/build/pack_release.mjs verify  <已解包目录> [--channel <渠道名>]
node scripts/build/pack_release.mjs version
node scripts/build/pack_release.mjs list
```

- 发行白名单唯一事实源为 `agent.md §6.2`，与 `scripts/build/pack_release.mjs` 必须双边同步。
- 品牌图源位于 `public/icons/HenglieICO.png`（已从预缓存剔除，随包分发）；运行时外部工具位于 `runtime/exe/`。
- `授权/成品授权/` 仅本地持有，绝不入 Git / 入包（仅 `--channel` 时按需取用单份 `license.bin`）。
