# ZENITH · 山外山 — 证据链统一索引（evidence/INDEX.md）

> 版本：V2.4　|　日期：2026-12-19　|　对应仓库：https://github.com/1710444361-netizen/zenith-v2.4
>
> 本文件把 `evidence/iteration-01` – `iteration-13` 及 V2.4 专项证据按统一字段重新索引，
> 如实标注每组证据的**可取回范围**，不补写、不虚构任何不存在的对话、Prompt、Bug 或测试结果。

## 0. 证据等级与口径

| 等级 | 含义 |
|---|---|
| A · 完整链 | 同时具备：原始 Prompt 原文、AI 分析/方案要点、代码改动（Git 提交）、Bug 与修复记录、验证结果与截图 |
| B · 较完整 | 具备原始 Prompt 原文、测试结果与截图，但缺少单独成文的 Bug 修复日志 |
| C · 摘要级 | 具备开发目标、问题根因、方案、改动文件、验证方式与 Git 提交的整理稿（README.md），原始逐轮对话未单独留存 |
| D · 原始运行日志 | 真实自动化脚本输出 / 浏览器审计产物（非人工编写的结论） |

**关于完整 AI 对话历史（2026-12-21 更新：已恢复原始会话）**

- 已从本机 WorkBuddy 会话日志（`*.jsonl`）恢复 2 个真实开发会话，**逐条提取、脱敏后**存于 `evidence/raw-conversation/`：41 + 46 条用户输入、1016 条 AI 回复、2467 次工具调用摘要，覆盖 V4.0–V4.2（迭代 01–12）与 V2.4 收尾全过程。
- 处理规则：逐字保留用户输入与 AI 回复正文；工具调用仅保留「名称 + 关键参数」摘要；省略系统提醒 / 任务通知 / 上下文压缩摘要 / 工具原始输出；密钥、姓名、居住地、微信 ID、个人邮箱统一替换为占位符（如 `[API_KEY已省略]`）。
- 原始 `*.jsonl` 仍**不随仓库与材料包分发**（体积大且含用户曾粘贴的临时凭证原文，已提示作废）；仓库内为脱敏副本，详见 `evidence/raw-conversation/README.md`。
- 本仓库任何证据文件均**不含**任何密钥、令牌、邮箱账号口令或明文个人信息。
- 演示视频中「AI 协同开发 ≥2 分钟」环节以真实对话界面 / 仓库文件实时录屏呈现（步骤见 `docs/AI协同开发证据链.md` 第 4 节与 `docs/演示视频脚本.md`）。

---

## 1. 迭代 01–13 统一索引

| 编号 | 开发目标 | 原始问题 | 原始 Prompt / 需求来源 | AI 分析与方案要点 | 实际代码修改 | 用户约束 / 纠偏 | Bug 与修复 | 验证方式 | 对应 Git 提交 | 证据等级 / 文件 |
|---|---|---|---|---|---|---|---|---|---|---|
| 01 | 路线 → Expedition 云端数据流 | Web 端行程草稿只存 `localStorage`，无法跨端；刷新后草稿丢失 | `iteration-01-expedition/prompt.md` | 读代码后定位缺口：草稿仅本地；提出零侵入桥接层复用同步客户端 | 新增/调整 `live/public/sync-ui.js` 等（不改压缩后端） | 约束：不改现有压缩代码；同步失败保留本地草稿 | 同步成功但刷新后本地草稿丢失 → 根因：只推云端未回写本地；修复后刷新可恢复 | `test-results.md` + 截图 `web-plan-with-sync.png`、`app-sync-received.png` | `20de5ba` | **A**：`prompt.md` / `bug-fix-log.md` / `test-results.md` / `screenshots/` |
| 02 | 装备需求 → 真实商品 | 装备清单与真实可购商品脱节 | `iteration-02-gear-commerce/prompt.md` | 先核对现有商品目录真实字段（品牌/价格/库存/链接），再按装备类别与预算档位映射 | 新增 `live/public/gear-commerce.js`；商品目录接入页面 | 不虚构价格与库存；缺货如实标注 | 构建产物缺商品数据文件 → 补齐输出目录后回归 | `test-results.md` + 截图 `gear-real-products.png` | `4383c1b` | **B**：`prompt.md` / `test-results.md` / `screenshots/`（无独立 bug 日志） |
| 03 | 目的地服务多区域精确匹配 | 服务仅覆盖美国优胜美地，而路线库多为香港/台湾，存在错配风险 | `iteration-03-destination-services/prompt.md` | 按路线 `region` 精确匹配；未覆盖区域如实标注「暂未接入」，不跨区硬塞 | 新增 `live/public/destination-services.js`；路线详情接入；目录补 region 字段 | 不虚假关联服务与路线 | 服务扩展后的区域回填与匹配边界修正 | `test-results.md` + 截图 `yosemite-services.png` | `8182a8c`、`67444c7` | **B**：`prompt.md` / `test-results.md` / `screenshots/` |
| 04 | 右上角功能栏改造 + AI 助手入口 | 旧静态页无助手入口；上一版悬浮组件在左下角且仅在应用壳页 | `iteration-04-topbar-ai/README.md`（用户提供上一版网页包截图/压缩包） | 审计结论：无 Key 不做假聊天机器人；复用真实 `/api/knowledge/ask`，失败如实提示 | 新增 `live/public/topbar-plus.js`（30 页注入，按页面类型挂载） | 不伪造 AI 对话；保留原有壳页向导 | 胶囊按钮打开向导并聚焦输入框；水合后自愈重挂 | `README.md` 记录 + `screenshots/` | `d21524e` | **C**：`README.md` + 截图 |
| 05 | Web 行程同步重复推送修复 | 每次「同步到账号」生成新 `itemId`，云端出现重复行程；编辑不会更新原记录 | `iteration-05-sync-fix/README.md` | 根因：幂等只防同一 operation 重放，防不了新 uuid 重复；方案：稳定 `itemId` 映射 + `rev` 乐观并发更新 | `sync-ui.js` / `sync-web.js`：`tripmap` 持久化、更新走 `base rev`、内容比对 | 冲突明确反馈，不静默覆盖 | 重复推送 Bug 修复；云历史恢复验证 | `README.md` + `screenshots/` + `test.mjs` 回归 | `b7e5111` | **C**：`README.md` + 截图 |
| 06 | 服务端商业点击归因 | 外链点击仅在 `localStorage`，不可分析、不可跨端 | `iteration-06-click-attribution/README.md` | 匿名可记录、`event_id` 幂等、离线降级重放、只记点击不冒充成交、UA 脱敏 | `sync/schema.sql`、`sync/app/api/click/route.js`、`sync/cloud-click.mjs`、`live/public/track.js` | 不采集个人信息；点击 ≠ 订单 | 本地 PGlite / 生产 RPC 双轨校验 | `README.md` 验收记录 | `34cb69a` | **C**：`README.md` |
| 07 | 知识问答后端恢复 | 上一版构建产物中 `/api/knowledge/*` 只有 252 字节空占位 chunk，源码缺失 | `iteration-07-knowledge-rag/README.md` | 找回原仓库语料与检索实现；纯 JS 移植 BM25 + 抽取式降级，不接外部 LLM | `sync/lib/knowledge/*.mjs`、`sync/app/api/knowledge/*` | 不伪造生成式回答；无依据如实说明 | 无 Key 时走抽取式回答；命中阈值与引用校验回归 | `README.md` + 检索断言 | `988b705`、`613505c` | **C**：`README.md` |
| 08 | 数据可信度体系 + 服务多区域扩展 | 商品/服务来源不透明；服务仅 1 个区域 | `iteration-08-provenance-regions/README.md` | 全目录加 `provenance` 四态（REAL/DEMO/INFERRED/UNKNOWN）；服务按 `region` 精确匹配 | `commerce/catalog.json`、`shop.html`、`destination-services.js` | 不跨区硬塞；缺图/未知如实标注 | 新增服务外链逐条 `curl` 校验 200 | `README.md` 校验记录 | `67444c7` | **C**：`README.md` |
| 09 | 商业运营看板 | 仅有原始事件，没有聚合视图与鉴权 | `iteration-09-ops-dashboard/README.md` | 只读聚合接口 + 令牌鉴权 + 看板页；口径明示「仅点击事实」 | `schema.sql`、`app/api/click/stats/route.js`、`cloud-click-stats.mjs`、`admin/clicks.html` | 无令牌 fail-closed；不返回个人字段/金额 | 未配置令牌时 403；看板空态与数据源标注 | `README.md` + 接口请求验证 | `fa5088c` | **C**：`README.md` |
| 10 | 生产部署准备与安全加固 | 鉴权可被伪造 Host 绕过；接口无限流/体积上限；缺安全头与 RPC 权限收敛 | `iteration-10-production-hardening/README.md` | fail-closed 判据、`timingSafeEqual`、Zod + 2KB + 限流 + UA 归约、CSP/HSTS/nosniff、RPC revoke | `app/api/click/*`、`next.config.mjs`、`schema.sql`、`live/public/_headers`、`.env.example` | 不实际部署（无凭证）；生产凭据走环境变量 | 逐项修复并按清单回归 | `README.md` + 测试断言 | `08578c1`–`7a18fb4`、`16a939a`、`eadf23b`、`ecce083` | **C**：`README.md` |
| 11 | 商业转化系统升级 | 事件类型不全、缺转化路径披露、联盟成交无预留结构 | `iteration-11-commerce-conversion/README.md` | 三类事件（曝光/详情/点击）统一幂等；看板升级；`affiliate_conversions` 空表预留 | `track.js`、看板与接口、`schema.sql`、数据字典与运营说明 | 不接真实联盟、不伪造成交/佣金 | 断言回归；空表状态显式展示「尚未接入」 | `README.md` + 31/12/30 项断言 | `1ac6a30`、`53fcfa0`、`fd19fbd`、`865f8e1` | **C**：`README.md` |
| 12 | 商业目录扩容与统一功能栏 | 商品少、缺人民币价、食宿缺图；导航分散 | `iteration-12-commerce-expansion/README.md` | 官方 Shopify 公开端点抓取 40 件 Black Diamond；16 淘宝品类入口；26 服务；统一左侧功能栏 | `commerce/catalog.json`、`shop.html`、`zenith-rail.js`、(mobile) 移动端 | 不伪造商品/价格/图片/合作；删除冗长声明小字 | 图片 URL 200 校验；4 页功能栏缺失与 HTML 结构损坏修复 | `8742fdf`、`7795b37`、`b90f40f`、`c72a4eb`、`32ab085` | **C**：`README.md` |
| 13 | 真实浏览器审计与上线修复 | 页面重复导航、水合覆盖、主题不统一、静态托管死链、重复 SVG id 等 | `iteration-13/`（自动化审计原始输出） | 逐页 DOM/交互/网络审计；定位真实 bug 后小范围修复 | 壳层/同步/主题/元数据/静态托管路由修复（见 `docs/AI协同开发证据链.md` §3） | 不破坏既有页面；每次修改后回归 | 24 页运行时 0 错误；390×844 无横向溢出；`/sync.html` 与 `/workbench` 等死链修复 | `iteration-13/*.result`、`final-handoff/`、`v24-screenshots/` | `8e9cec4`–`b0e6797`（多项） | **D**：原始结果文件 + 截图（部分为自动化输出，非对话原文） |

### 1.1 原始会话导出（2026-12-21 补强，`evidence/raw-conversation/`）

| 文件 | 会话 | 时间范围（GMT+8） | 用户轮次 | 对应阶段 |
|---|---|---|---|---|
| `V4.0-V4.2开发会话-20261216-2026-12-16.md` | A · `89010ee7…` | 12-16 19:40 → 23:xx | 9 | V4.0 总提示词 → 迭代 01–04 |
| `V4.0-V4.2开发会话-20261216-2026-12-17.md` | A · `89010ee7…` | 12-17 09:20 → 18:19 | 32 | V4.1 / V4.2 → 迭代 05–12、真实纠错、V2.0 指令 |
| `V2.4完善与参赛收尾会话-20261218-2026-12-18.md` | B · `f6b989c9…` | 12-18 11:27 → 11:58 | 13 | 本地推理排障（非开发主线；API Key 已脱敏） |
| `V2.4完善与参赛收尾会话-20261218-2026-12-19.md` | B · `f6b989c9…` | 12-19 11:31 → 17:31 | 32 | P0–P4 改造、主题统一、上线审计、项目书与踩分点 |
| `V2.4完善与参赛收尾会话-20261218-2026-12-21.md` | B · `f6b989c9…` | 12-21 10:51 | 1 | 交付前自查与补强 |

- 关键轮次 → 迭代 → 提交的对照表见 `evidence/raw-conversation/README.md` 第 4 节。
- 提取脚本：`docs/tools/extract_conversation.py`（只读本地会话文件，可重跑复现）。

---

## 2. V2.4 专项证据（2026-12-18 至 12-19，附加于 13 组迭代之后）

| 事项 | 内容 | 提交 | 证据 |
|---|---|---|---|
| 双主题 Token 与字号规范 | 浅色 `#F3F4EF/#FFFFFF/#111111/#777777/#A98242/#D6D7D2`；深色 `#0A0A0A/#151515/#1D1D1D/#F5F5F5/#8A8A8A/#F0FF24/#303030` | `26a67a8` | `evidence/v24-screenshots/` 01–26 |
| 三态主题切换统一 | 全站右上角统一为「暗色 / 跟随系统 / 浅色」按钮组（`role=group`、`aria-pressed`、`zenith-theme`） | `13bcf07` | 21 页一致验收；截图 11–25 |
| 原生 WebGL 3D 轨迹 | `route-webgl3d.js`（手写矩阵与透视、rAF + ResizeObserver、失败降级 2D 幕帘） | `26a67a8`、`7ea2446` | 截图 17–19；线上 `routes.html?route=hk617` 实测 WebGL 上下文可用 |
| 静态托管死链修复 | `/sync.html` 资源缺失、`/workbench` 与 `/settings` 扩展名回退、重复 SVG 渐变 id | `64e8b95` | 线上 17 个页面巡检 0 报错 |
| 公网发布与实测 | 内置发布 `live/public`，得到完整分享链接（`?sharecode=`），浏览器实测 | 本次（文档提交见 `git log`） | `evidence/v24-screenshots/live-01`–`live-06` |
| 文档与交付包 | 项目书 / 商业落地说明 / 技术文档 / 作品介绍 PDF、配图、打包、验收报告 | `20b10fe`、`b0e6797`、本次提交 | `docs/*.pdf`、`docs/figures/`、`docs/tools/` |

---

## 3. 明确标注：无法恢复 / 未留存的部分

| 项目 | 现状 | 处理方式 |
|---|---|---|
| 迭代 04–12 的逐轮原始对话 | ✅ **已恢复**（2026-12-21）：会话 A 脱敏逐轮记录见 `raw-conversation/`，含全部用户指令与 AI 回复、工具调用摘要 | 逐字保留（脱敏后） |
| 迭代 01–03 的完整会话导出 | ✅ **已恢复**：同上，Prompt 原文、AI 分析、工具调用、Bug 修复均可按时间轴对照 | 逐字保留（脱敏后） |
| 迭代 13 的 Prompt 原文 | ✅ 自动化审计脚本输出在 `iteration-13/`；对应会话 B 的「再给我审计一遍bug和上线版本」轮次见 `raw-conversation/` | D 级原始运行日志 + 会话记录 |
| 原始 `*.jsonl` 全量文件 | 体积大（约 40 MB）且含用户曾粘贴的临时凭证原文 | 不打包；以脱敏提取记录替代 |
| 原始 API Key / PAT | 用户曾在会话中粘贴；已建议**立即作废** | 不进入仓库、材料包或任何证据文件 |
| 演示视频 | **未录制**（脚本已完备，见 `docs/演示视频脚本.md`） | 人工按脚本录制 5–8 分钟 1080P 普通话 MP4 |

---

## 4. 快速核对命令

```bash
cd zenith-v2.4
git log --oneline | head -60                  # 查看细粒度提交历史
ls evidence/iteration-01-expedition/          # 查完整链（Prompt / Bug / 测试 / 截图）
cat evidence/iteration-05-sync-fix/README.md  # 查摘要级迭代（根因 / 方案 / 改动 / 验证）
cat evidence/iteration-13/issues-found.txt    # 查审计发现的真实问题清单
ls evidence/v24-screenshots/ | tail -20       # 查 V2.4 与线上实测截图
```
