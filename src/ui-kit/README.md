# 独立 UI 组件与动效套件（`src/ui-kit/`）

`src/ui-kit/` 将本项目中与业务完全无关的交互原语、物理弹簧与非线性动效体系抽离为可独立维护、可跨项目复用的标准 ESM 套件与令牌样式表。

- **零业务耦合**：绝不依赖 `src/core/`、`src/engine/`、`src/i18n/`、`src/nodeview/` 或 `public/`。
- **零框架 / 零构建**：纯浏览器标准 ESM + CSS Custom Properties，任意静态站点或桌面 WebView 均可直接引入。
- **零字体依赖**：配套 `tokens.css` 仅声明紧凑几何与非线性动效令牌以及系统回退字体栈，不加载任何外部或本地字库文件。

---

## 一、四层严格解耦架构

整个工程按单向依赖严格划分为 4 个层次，并由 `node tools/architecture_check.mjs` 在每次变更后自动做运行时与静态双边界校验：

| 层级 | 目录 / 入口 | 职责 | 禁止依赖 |
| --- | --- | --- | --- |
| **1. 纯计算内核层** | `src/core/` | 编解码、密码学、取证与智能分析纯函数，无 DOM / 无视觉状态 | `src/ui/`、`src/ui-kit/`、`src/ui-minimal/`、`src/nodeview/`、`src/i18n/`、`public/fonts/` |
| **2. 无头引擎门面层** | `src/engine/index.js` | 统一暴露 `createToolboxEngine()`，封装算法注册表、检索、执行、配方链、智能解码与多语种服务 | `src/ui/`、`src/ui-kit/`、`src/ui-minimal/`、`src/nodeview/`、`public/fonts/` |
| **3. 独立 UI 与动效套件层** | `src/ui-kit/index.js` + `src/ui-kit/tokens.css` | 弹簧物理、浮层/弹层生命周期、分段控件、锚定菜单、溢出折叠、参数增强与剪贴板等通用交互原语 | `src/core/`、`src/engine/`、`src/i18n/`、`src/nodeview/`、`src/ui-minimal/`、`public/` |
| **4. 界面外壳层（双壳并存）** | `index.html`（完整界面）<br>`minimal.html`（极简原生界面） | `index.html` 组合引擎、UI 套件、主题与可选字库；<br>`minimal.html`（`src/ui-minimal/app.js`）仅导入 `../engine/`，100% 浏览器原生控件，零主题、零动效、零自定义字体 | `minimal.html` 严禁依赖 `src/ui/`、`src/ui-kit/`、`public/fonts/` |

---

## 二、字库资源完全可剔除（Font-Zero 设计）

`public/fonts/`（包含天珩 Unicode 首屏子集 `th-ctf-subset.woff2` 与 4 个扩展平面 `th-p0..p16.woff2`）仅为**可选视觉增强包**，与计算逻辑完全隔离：

1. **后端 / 无头引擎 / CLI / `minimal.html`**：从不引用任何字体文件，删除整个 `public/fonts/` 后全部算法与交互 100% 正常运行。
2. **主界面图标系统**：`.msym` 图标全部采用内联 SVG（`src/ui/icons.js`），零图标字体依赖。
3. **主界面字体优雅回退**：
   - `src/ui/fonts.css` 使用 `font-display: swap` 与完整系统回退链：`"Cheonhyeong", "Microsoft YaHei UI", "PingFang SC", "Noto Sans CJK SC", system-ui, sans-serif`。
   - `src/ui/fontLoader.js` 在缺失 `public/fonts/` 或返回 404 时：
     - `prepareContentFont()` / `waitForContentFont()` 在 120ms 上限内或加载失败瞬间平稳收敛，绝不抛错或阻塞编辑器；
     - `loadFontPlane(id)` 与 `preloadAllPlanes()` 绝不产生未捕获 Promise 拒绝或控制台报错刷屏，首次探测缺失后将平面统一标记为 `"unavailable"` 并立即中止后续无意义的后台预载；
     - 若后续恢复了字库文件，用户仍可在环境面板或扩展面板点击重试即时加载。

---

## 三、外部项目独立接入方式

### 1. 引入独立令牌样式表

```html
<link rel="stylesheet" href="src/ui-kit/tokens.css" />
```

`tokens.css` 与根目录已冻结的 `DESIGN.md`（`2026-12-25`）严格对齐，提供同心圆角（`--r-sm: 6px`、`--r-md: 8px`、`--r-lg: 12px`、`--r-xl: 16px`、`--r-full: 9999px`）、`4px` 疏密节奏（`--gap-micro: 4px` / `--gap-control: 8px` / `--gap-group: 16px` / `--gap-section: 24px` / `--pad-card: 20px`）、三档控件密度、整块编辑域聚焦底色（`--field-focus-bg`：浅 `#f5f1ec` / 深 `#2e2a28`，无顶部强调线）、Telegram 液态开关弹簧 `--tg-spring-switch` 与非线性减速曲线（`cubic-bezier(.22, 1, .36, 1)`），并自动响应 `html.reduce-motion`。

### 2. 按需导入交互与动效原语

```js
import {
  HLSpring,
  initMotionPreferences,
  initExpressiveMotion,
  initSharedControls,
  enterSurface,
  exitSurface,
  attachModalLifecycle,
  closeModalSurface,
  attachAnchoredMenu,
  showToast,
  runControlAction,
  attachFamilyOverflow,
  writeClipboardText,
  attachParameterField,
} from "./src/ui-kit/index.js";

// 启用动效（遵循 html.spring-motion / html.reduce-motion 显式开关）
document.documentElement.classList.add("spring-motion");
initMotionPreferences();
initExpressiveMotion();
initSharedControls();
```

---

## 四、导出 API 清单（共 31 项）

| 分类 | 源文件 | 导出标识符 |
| --- | --- | --- |
| 弹簧物理核 | `src/ui/spring.js` | `HLSpring` |
| 动效节奏偏好 | `src/ui/motionPreferences.js` | `getMotionSpeed`, `setMotionSpeed`, `initMotionPreferences` |
| 浮层与披露动效 | `src/ui/expressiveMotion.js` | `MOTION`, `motionAllowed`, `initExpressiveMotion`, `finishExpressiveMotion`, `enterSurface`, `exitSurface`, `animateFeedback`, `disclosureTravel`, `setDisclosure`, `setDetailsExpanded` |
| 导航与页面转场 | `src/ui/navigationMotion.js` | `resizeNavigation`, `setNavigationExpanded`, `createPageTransition` |
| 共享语义控件 | `src/ui/sharedControls.js` | `initSharedControls`, `syncRange`, `syncSegmentedControl` |
| 模态弹层生命周期 | `src/ui/modalLifecycle.js` | `attachModalLifecycle`, `closeModalSurface`, `releaseAllModals` |
| 锚定弹出菜单 | `src/ui/anchoredMenu.js` | `attachAnchoredMenu` |
| 控件异步反馈与轻提示 | `src/ui/controlFeedback.js` | `showToast`, `runControlAction` |
| 分段条响应式溢出菜单 | `src/ui/familyOverflow.js` | `attachFamilyOverflow` |
| 剪贴板写入 | `src/ui/clipboard.js` | `writeClipboardText` |
| 参数输入增强工具 | `src/ui/parameterField.js` | `attachParameterField`, `cleanParamWhitespace`, `measureParamValueSize` |

---

## 五、边界校验命令

```bash
node tools/architecture_check.mjs
node tools/component_motion_check.mjs
```

两条门禁均退出码为 `0` 且输出 `verdict: "PASS"` 即表示四层边界与组件动效所有权完整合规。
