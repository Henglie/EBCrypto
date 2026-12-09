# dCode 扩展包 Beta · 2026-12 · 493 op

dCode.fr 的独立插件复刻包：不进入主工具箱 1,106 op 计数，默认不启用，启用后按插件分类注册。

- 插件 id：`dcode-extras-2026-10`
- 版本：`2026.12.0-beta.1`（apiVersion 1，Beta）
- 位置：`addons/dcode-extras-2026-10/`
- 当前 op：**493**（既有批次全量保留向后兼容 + 2026-12 批次 `sym-batch-1..5` 新增 84 项图形/Unicode 字母表）
- dCode 工具入账：**988 / 988**（`coverage-all.json` 逐条可查）
- 988 基线覆盖状态：**570 implemented / 319 mapped / 99 blocked**（另含 4 项 988 基线外新增 dCode 图形/Unicode 字母表）
- 分类（6 个，固定前缀+图标）：dcode·数学、dcode·记数、dcode·文本、dcode·谜题、dcode·符号、dcode·古典

## 覆盖口径

- **implemented**：插件内有真实纯 JS 实现，并通过批内自测；2026-12 批次 `sym-batch-1..5` 将历史 988 表中 80 项位图/符号字形词条转为真实双向实现（配套未重绘原站 PNG 切图或原生 Unicode 键盘），并新增 4 项基线外 dCode 词条。
- **mapped**：主工具箱或既有插件已有精确对应 op，直接建立映射，不重复造轮子。
- **blocked**：剩余 99 项涉及图片/OCR/音频/外部数据库/站点导航/版权字体/未公开规则等，无法在不伪造的前提下离线实现；逐条原因见 `coverage-all.json`。
- **原图缺图待补抓（18 项 `NEEDS_IMAGE_CAPTURE`）**：严守不 AI 自绘替身原则，18 项缺少完整原站图符的词条保持未注册，待原图齐备后再补入。
- 全量台账与阻塞原因见 [COVERAGE.md](./COVERAGE.md)。

## 加载

1. 启动静态服务，打开 `#/plugins`。
2. 在“官方插件（默认不启用）”点“启用”。
3. 启用后显示 493 op；停用/卸载会精确回收本插件注册的 op、分类和词典。

## 自测

```bash
node addons/dcode-extras-2026-10/tests/selftest.mjs
node addons/dcode-extras-2026-10/tests/numerals.selftest.mjs
node addons/dcode-extras-2026-10/tests/auto-d1.selftest.mjs
node addons/dcode-extras-2026-10/tests/auto-d2.selftest.mjs
node addons/dcode-extras-2026-10/tests/auto-d3.selftest.mjs
node addons/dcode-extras-2026-10/tests/auto-d4.selftest.mjs
node addons/dcode-extras-2026-10/tests/auto-e1.selftest.mjs
node addons/dcode-extras-2026-10/tests/auto-e2.selftest.mjs
node addons/dcode-extras-2026-10/tests/auto-e3.selftest.mjs
node addons/dcode-extras-2026-10/tests/auto-e4.selftest.mjs
```

## 边界

- 本扩展包当前严格维持 **Beta** 口径：虽已具备批内自测与新增 84 项全量双向往返验证，但针对外部权威实现的全量四项往返 + 边界往返尚未全部完成。
- 插件是 dCode 的工具层复刻，不是把 dCode 的图片/OCR/外部服务/版权字形打包进来。
- 剩余 99 个 blocked 工具与 18 项原图缺图词条（`NEEDS_IMAGE_CAPTURE`）不生成假 op、不返回猜测结果；后续补齐合规数据/原图后再升级。
- 新增 op 写入 `since`（2026-12 批次 `sym-batch-1..5` 为 `2026.12.0`、`addedIn: v0.2.0-beta`；此前 2026-11 批次为 `2026.11.0`、`addedIn: v0.1.13`）；历史 op 保留原 `since/addedIn`。原 97 op 与主工具箱有少量同算法重叠，为兼容既有插件用户保留。
- 全部 op 声明 `autoRun:false`：参数输入只更新状态，点「转换 / 解码」或 Ctrl+Enter 才运行；数学/数论小上限改为输出/工作量/内存预算，超限显式说明。阶乘采用分块分治 BigInt 乘积，超大 n 返回位数与内存估算并明确拒绝。
