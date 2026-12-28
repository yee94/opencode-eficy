# @eficy/opencode2-plugin

## 0.5.11

### Patch Changes

- 支持在新版 Yuri 中直接从当前预览导出 PNG 长图和 PDF，解决跨域图片导致整份报告导出失败的问题。导出后恢复阅读位置，旧版客户端保留原有导出方式。

## 0.5.10

### Patch Changes

- Upgrade pinned `@eficy/shadcn-ui` runtime, skills, report templates, and HTML export bundle from `1.1.3` to `1.2.0` (shadcn/ui v4 `radix-vega` styles and new components).

## 0.5.9

### Patch Changes

- 新增 DeepSeek Harness 插件，共享 Eficy skill、报告模板、校验器和隔离预览运行时，支持 HTML、浏览器 PNG 和栅格 PDF 导出；提取共享工具实现，保持 OpenCode 行为不变。

## 0.5.8

### Patch Changes

- 移除报告模板写死的 600px 限宽，按预览可用空间自适应：宽屏并排展示指标和图表，窄屏堆叠，明细表仅在自身容器内横滚。技能与参考文档的阅读布局仅作引导，具体宽度和列数按任务决定，用户要求优先。

## 0.5.7

### Patch Changes

- 为插件包添加透明底、currentColor 单色 SVG 图标，以顶层 package.json.icon 内嵌 data URI 提供，并随 npm 包分发 SVG 源文件；原有 .eficy 文件类型图标保持不变。

## 0.5.6

### Patch Changes

- 精简 Eficy skill，简单查找和列举直接回复，页面保存即交付；按需校验通过即停，失败仅一次针对性修复。明确模板 JSON 的 source 字段和校验输入输出，避免重复探测与无效重写。

## 0.5.5

### Patch Changes

- 统一文件读取、格式校验与运行时错误的预览兜底页：使用 SVG 插图、本地化原因和重试按钮，与加载态保持相同的插图位置，长错误独立滚动。HTML 文档边界错误给出 TSX 修正说明，连续修改和错误恢复不残留旧提示；交互 HTML 导出复用相同布局。

## 0.5.4

### Patch Changes

- 简化 Eficy 默认交付流程：生成文件后直接返回链接，校验与浏览器检查改为用户要求或排查具体问题时按需使用。

## 0.5.3

### Patch Changes

- Add a self-contained HTML export script and reference to the Eficy skill. Standalone skill users can generate interactive HTML directly using the same document generator and embedded runtime as the preview export action.

## 0.5.2

### Patch Changes

- Make the preview export trigger background transparent by default so it blends into the preview header instead of showing a grey translucent chip.

## 0.5.1

### Patch Changes

- Correct HTML export to embed the current source and Eficy/React runtime, preserving Signals interactivity in a standalone page. Share the preview bootstrap and document generator, start without a host handshake, and support local retry. HTTPS dependencies retain their original URLs; each open starts from source-defined state.

## 0.5.0

### Minor Changes

- Add standalone static HTML export of the current preview, with embedded styles and resources, using the host's standard file save API.

## 0.4.5

### Patch Changes

- 基础插件完整承接原 shadcn 插件：页面、报告和分析默认采用 Eficy + shadcn，使用暗色语义主题与报告阅读布局；技能和工具说明统一中文。内置完整组件交互说明、报告规范、analytics 经营分析和 operations 履约分析示例，并提供统一的 eficy_template 工具。删除旧独立插件包及其构建发布入口。

## 0.4.4

### Patch Changes

- Mount export controls in the host preview actions slot, capture the current preview through its snapshot callback, and cancel exports when the surface is disposed. Preserve the inline toolbar fallback for older hosts.

## 0.4.3

### Patch Changes

- Load chart primitives from the single-file @eficy/charts browser bundle instead of the Recharts CDN dependency graph. Preserve the shared React runtime and matching Tooltip/Legend instances, including existing ui.Recharts reports.

## 0.4.2

### Patch Changes

- Report export failures through the host's official global toast API instead of a local error banner. Older hosts retain an accessible error icon and retry behavior. Deduplicate identical snapshot styles to reduce export payload size while preserving report content and computed styles.

## 0.4.1

### Patch Changes

- Replace the full-width export toolbar with a subtle, translucent icon button floating at the preview's top-right. Open format choices on demand, show circular progress with cancellation, and use a brief success checkmark. Preserve capability detection and accessible error feedback without shifting report content.

## 0.4.0

### Minor Changes

- Add PDF and full-page PNG export through the independent Yuri client GSAPIs, with self-contained live-view HTML snapshots, per-format capability lifetimes, native progress and cancellation. Both packages use window contracts without plugin main/Electron code.

  Keep the centered SVG loading indicator visible through file reads, runtime startup, dependency loading and content commit, with explicit errors and retry. Preserve legacy shadcn Recharts namespaces and interactive report state.

  Export requires a Yuri client providing `yuri.exportPDF` or `yuri.exportLongImage`. Older clients and unsupported containers retain previews and hide unavailable export actions.

## 0.3.0

### Minor Changes

- Support static HTTPS ESM and CSS imports in a single `.eficy` preview. Keep React/Eficy bundled and share their React instance with remote components, icons, and charts; compile user source locally.

  Use the same renderer for both packages and retain legacy `shadcn` imports, skills, tools, and `.shadcn.eficy` files. New installations only need `@eficy/opencode2-plugin`.

  Load external assets on demand with recoverable errors and retry, cancel stale stylesheet loads, and update skills and samples to pinned HTTPS URLs. External components now require network access and CORS support on first load; browser caching does not guarantee offline availability.

## 0.2.1

### Patch Changes

- 3468111: Keep preview link handlers limited to local files, distinguish GUI icon IDs and mobile labels between plugins, and document standalone/coinstalled routing and persisted-tab behavior.

## 0.2.0

- 迁入 pnpm/Turbo/Changesets 多包工作区，独立构建与发布。
- 服务端改为打包入口，保留技能、校验和标准 GUI 预览。
- 图表运行时新增 Recharts namespace，与 shadcn 专用插件兼容共存。
