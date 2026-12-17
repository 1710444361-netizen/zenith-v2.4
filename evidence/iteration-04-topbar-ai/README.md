# 迭代 04 — 右上角功能栏改造 + AI 助手

## 需求
- 修改右上角功能栏，加入/保留「AI 机器人助手」入口。
- 需求来源于用户提供的上一版网页包 `ZENITH-山外山-网页版-20261215`。

## 事实前提（审计结论）
- 当前项目里**没有**悬浮的 AI 机器人助手；上一版包里存在的「ZENITH 探险向导」悬浮组件（`app-shell-dock`，连接真实知识库 `/api/knowledge/ask` 并标注来源）位于**左下角**，且仅存在于 24 个应用壳页面。
- 旧版静态页（index / routes / plan / ask / shop 等）**没有**任何 AI 助手入口。
- 生成式 AI 的 API Key 缺失，因此**不得**做假装能聊天的假机器人；只能复用真实知识检索接口，检索失败时如实提示、不编造回答。

## 实现方案（零侵入）
- 新增单文件 `live/public/topbar-plus.js`（defer 注入全部 HTML 页，共 30 个页面，含子目录与商城页）。
- 三类页面分别处理：
  1. **应用壳页**（`header.app-shell-topbar`）：顶栏右侧 cluster 加一枚「AI 助手」胶囊按钮，点击打开已有 React「ZENITH 探险向导」并自动聚焦输入框。
  2. **旧版静态页**（`header` 无 app-shell/zs-top）：头部 `.links` 里、`details`（更多菜单）之前插入「AI 助手」入口；移动端菜单内再补一个入口；同时新建一个同款 vanilla 悬浮「ZENITH 探险向导」。
  3. **商城页**（`header.zs-top`）：导航区追加「AI 助手」入口 + 新建同款向导。
- 顶栏视觉统一：胶囊化右侧 cluster、主色胶囊按钮、圆角/悬浮阴影，符合现有紫黑 + 荧光信号色体系。
- MutationObserver + 定时自愈，兼容 React 水合重建顶栏。

## 关键 Bug 修复
1. 新建向导的折叠按钮 `aria-label="展开 ZENITH 探险向导"` 与 React 向导同名，导致 `openAssistant()` 的 `querySelector` 命中了自身入口而非真实向导 → 修正为 `.app-shell-dock button[...]` 限定作用域。
2. 首页顶栏 AI 助手排序跑到「商城」前面 → 修正排序逻辑，保证始终紧邻 `details` 之前（即商城之后、更多菜单之前）。

## 测试记录（真实执行）
- 应用壳页 `/explore`：`[data-zn-ai]` 注入成功，点击唤起 `.app-shell-dock` 已有向导并聚焦输入框。
- 静态页 `/routes.html`：入口注入成功，点击打开新建向导面板；发送提问时因本地无后端 → 如实显示「知识库服务暂时返回异常」，未编造回答。
- 本地模拟成功响应：验证「真实检索 · 已引用 / 检索 N 条 / 引用 N 处 / 来源」元数据标签渲染正常。
- 首页 `/?v=final`：排序为 探索→实走笔记→行程规划→商城→AI 助手→（更多菜单），AI 助手在商城之后、菜单之前。
- 商城页 `/shop`：`header.zs-top [data-zn-ai]` 注入成功，向导组件就绪。

## 交付物
- `live/public/topbar-plus.js`（新增）
- 30 个 HTML 页面注入 `<script src="/topbar-plus.js" defer></script>`
- 截图：`screenshots/`
