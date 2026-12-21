# ZENITH · 山外山 — AI 协同开发证据链

> 对应传智杯踩分清单「一、AI 协同开发证据链（最高优先级）」
> 版本：V2.4　|　日期：2026 年 12 月　|　仓库：https://github.com/1710444361-netizen/zenith-v2.4

## 0. 先给结论：证据在哪、怎么看

| 证据类型 | 位置 | 说明 |
|---|---|---|
| 迭代证据目录 | `evidence/iteration-01` – `iteration-13`（13 组） | 每组包含原始 Prompt、AI 架构分析、方案、Bug 修复记录、测试结果、截图 |
| **原始会话逐轮记录**（2026-12-21 新增） | `evidence/raw-conversation/`（5 个 md + 说明） | 从本地会话日志逐条提取、脱敏；41 + 46 条用户输入、1016 条 AI 回复、2467 次工具调用摘要，覆盖迭代 01–12 与 V2.4 收尾 |
| 交付前审计证据 | `evidence/final-handoff/`、`evidence/iteration-13/` | 真实浏览器审计、构建输出、结构与回归结果 |
| Git 细粒度提交 | `git log`（50+ 次提交） | 每次提交对应一个功能或一次修复，可按主题与迭代对照 |
| 运行截图 | `evidence/v24-screenshots/`（36 张：V2.4 功能 27 + 公网实测 6 + 对比度修正 3）、各 `iteration-*/screenshots/` | 功能运行验证的前后对比与最终形态 |
| 演示视频 | **待录制**（脚本见 `docs/演示视频脚本.md`） | 预留 ≥2 分钟展示 AI 协同开发过程 |

**关于「完整 AI 对话历史」的如实说明（2026-12-21 更新）**：本项目的 AI 协同开发通过对话式编码工具完成。此前因原始会话（`~/.workbuddy/projects/…jsonl`）体积大且含用户曾粘贴的临时凭证，仅保留了整理稿；**本次已恢复 2 个真实开发会话，按「预留正文、省略框架消息与工具原始输出、敏感信息占位」的规则提取并脱敏，存于 `evidence/raw-conversation/`**。原始 `*.jsonl` 仍不打包（含凭证原文与 40 MB 体积）；脱敏副本保留全部用户指令（逐字）、AI 回复正文与工具调用摘要，可与 Git 提交逐轮对照。提取脚本 `docs/tools/extract_conversation.py`，规则见 `evidence/raw-conversation/README.md`。

---

## 1. 证据链总览（13 组迭代）

| 编号 | 迭代主题 | 原始需求文件 | 关键提交 | 核心产出 / 验证 |
|---|---|---|---|---|
| 01 | 路线 → Expedition 云端数据流 | `iteration-01-expedition/prompt.md` | `20de5ba` | Web 行程草稿接入同步账号；同步后刷新恢复日期 / 人数；截图 `web-plan-with-sync.png`、`app-sync-received.png` |
| 02 | 装备需求 → 真实商品 | `iteration-02-gear-commerce/prompt.md` | `4383c1b` | `gear-commerce.js` 7 类装备 × 三档映射真实目录；缺货如实标注；截图 `gear-real-products.png` |
| 03 | 目的地服务多区域 | `iteration-03-destination-services/prompt.md` | `8182a8c`、`67444c7` | 按 `region` 精确匹配；未覆盖区域明确提示；截图 `yosemite-services.png` |
| 04 | 右上角功能栏 + AI 助手入口 | `iteration-04-topbar-ai/README.md` | `d21524e` | 无 Key 不造假机器人，复用真实知识检索接口 |
| 05 | 修复行程重复推送 | `iteration-05-sync-fix/README.md` | `b7e5111` | 稳定 itemId + 编辑走更新 + 云端历史恢复 |
| 06 | 服务端商业点击归因 | `iteration-06-click-attribution/README.md` | `34cb69a` | `clicks` 表、`event_id` 幂等、离线重放、双轨 |
| 07 | 知识问答后端恢复（BM25） | `iteration-07-knowledge-rag/README.md` | `988b705` | 48 切片语料 + BM25 + 抽取式降级回答 |
| 08 | 数据可信度 + 区域扩展 | `iteration-08-provenance-regions/README.md` | `67444c7` | `provenance` 四态角标；服务扩展到 4 区域 |
| 09 | 商业运营看板 | `iteration-09-ops-dashboard/README.md` | `fa5088c` | `GET /api/click/stats` 只读聚合 + `/admin/clicks.html` |
| 10 | 生产部署准备与安全加固 | `iteration-10-production-hardening/README.md` | `08578c1`–`7a18fb4`、`eadf23b`、`ecce083` | fail-closed 鉴权、`timingSafeEqual`、Zod / 2KB / 限流 / UA 归约、安全响应头、RPC revoke |
| 11 | 商业转化系统升级 | `iteration-11-commerce-conversion/README.md` | `1ac6a30`、`53fcfa0`、`fd19fbd` | 曝光 / 详情 / 点击三类事件；联盟成交回传预留（空表）；看板升级；31 + 12 + 30 项断言 |
| 12 | 商业目录扩充与统一功能栏 | `iteration-12-commerce-expansion/README.md` | `8742fdf`–`c72a4eb` | 56 官方商品 + 16 渠道 + 26 服务；人民币口径；左侧统一功能栏 |
| 13 | V2.4 交付审计与静态托管修复 | `iteration-13/` | `64e8b95` 等 | 24 页运行时审计、HTML 结构扫描、构建与回归结果 |

---

## 2. 核心迭代完整链条（逐条可对照仓库文件）

### 链 A：路线 → Expedition 云端数据流（迭代 01）

| 环节 | 内容 | 证据 |
|---|---|---|
| **1. 原始需求（用户 Prompt 原文）** | 「把 ZENITH 完善为参赛级产品。核心业务闭环之一：用户搜索路线 → 查看详情 → 创建 Expedition → 设置日期/人数 → 保存计划 → 再次进入恢复数据。必须复用现有路线与 Expedition 模块，不重复开发；数据要能真实保存和读取。」 | `evidence/iteration-01-expedition/prompt.md` |
| **2. AI 对现有架构的分析** | 实测发现：`atlas-v3.js` 的行程草稿 `W(t)` 只把 `date/start/people/days/...` 存 `localStorage trip:<routeId>`，不能跨端；`sync/app/api/sync` 已提供 `login/signup/logout/pull/push`；`client.js` 是纯浏览器可用 ESM；App 端已接同步，**Web 端缺对应接入**。 | 同上「AI 对现有架构的理解」「关键判断」 |
| **3. AI 方案** | 新增 `sync-ui.js` 桥接层，复用 `client.js` 的 `request` / `createClient`；在草稿表单旁注入「同步到账号」按钮；未登录弹登录 / 注册表单；不改后端、不改 App。 | 同上「实现方案」 |
| **4. 用户（负责人）的约束与调整** | 零侵入、不改 `atlas-v3.js` 主流程；失败 / 断网时本地草稿必须保留；注册密码 ≥10 位；不改动 `sync/` 后端。 | 同上「验收标准」与异常用例要求 |
| **5. 代码变更** | 新增 `live/public/sync-ui.js`；`atlas-v3.js` 入口处按需加载；提交 `20de5ba feat: improve route and expedition integration (Web 端行程草稿接入同步账号)`；镜像同步到 `sync/web/`。 | `git show --stat 20de5ba` |
| **6. 遇到的真实 Bug** | **Bug 1：推送成功但本地草稿丢失**——点「同步到账号」推送成功后刷新页面，表单日期 / 人数恢复默认。 | `iteration-01-expedition/bug-fix-log.md` |
| **7. 根因与修复** | 根因：首版 `pushDraft()` 只调用 `client.save() + sync()` 推云端，未写回 `localStorage trip:<routeId>`，而 `W(t)` 加载时只从该键读草稿。修复：推送成功后同时 `localStorage.setItem("trip:"+routeId, JSON.stringify(draft))`。 | 同上 |
| **8. 修复后验证** | 填日期 `2026-12-29`、人数 `3` → 同步 → 刷新 → 表单恢复 `date:2026-12-29, people:3`；App 端同账号登录看到 Web 推送的行程。 | `iteration-01-expedition/test-results.md`、截图 `web-plan-with-sync.png`、`app-sync-received.png` |

### 链 B：装备需求 → 真实商品（迭代 02，含迭代 12 目录扩充）

| 环节 | 内容 | 证据 |
|---|---|---|
| **1. 原始需求（Prompt 原文）** | 「将 Gear 中的装备需求连接真实商品。按预算展示经济型/均衡型/专业型方案。商品推荐必须考虑实际用途、适用条件、规格和预算。不能按佣金排序。不得虚构价格、库存、订单或购买成功状态。优先官方 API/授权数据/合法外链。」 | `evidence/iteration-02-gear-commerce/prompt.md` |
| **2. AI 对现状的分析** | `O()` 规则引擎已算出 7 类装备与三档预算，但只有内置人民币估价、无真实商品链接；`commerce/catalog.json` 已有 16 件官方商品快照；App 端 `shop.js` 为虚构演示数据（本轮不动）。 | 同上「现状」 |
| **3. AI 方案** | 新增独立模块 `gear-commerce.js`，按装备类别 × 预算档位映射官方商品，在 `#prices` 下方注入「真实商品渠道」区块；缺货与无对应品类如实标注；不改规则引擎。 | 同上「实现方案」 |
| **4. 用户约束与调整** | 头盔暂无真实商品时不得编造，须明确标注；外链点击只记录本机跳转，不冒充成交；商品卡需带来源与核实日期。 | 同上「商品→装备映射」与验收要求 |
| **5. 真实 Bug 与修复** | **Bug：商品数据在构建产物镜像中缺失**，行程页商品区块为空。AI 定位为静态资源未随 `sync/web` 构建镜像同步；补齐镜像后外链实测 HTTP 200。 | `iteration-02-gear-commerce/test-results.md` |
| **6. 验证结果** | 商品卡展示来源 / 核实日期 / 外链；缺货提示与「暂无真实商品」提示正常；截图 `gear-real-products.png`；提交 `4383c1b`。 | 同上、`git show 4383c1b` |
| **7. 后续扩展（迭代 12）** | 用户要求「商品数量太少、价格全部换算为人民币」。AI 从 Black Diamond 官方 Shopify `products.json` 逐条核实新增 40 件商品（handle / 价格 / 库存 / 图片 URL 实测 200）；全目录人民币折算 `1 USD = 6.711881 CNY`；提交 `8742fdf`、`7795b37`。 | `evidence/iteration-12-commerce-expansion/README.md` |

### 链 C：目的地服务多区域精确匹配（迭代 03 + 迭代 08）

| 环节 | 内容 | 证据 |
|---|---|---|
| **1. 原始需求（Prompt 原文）** | 「在路线详情和 Expedition 提供目的地服务入口（酒店/民宿/营地/交通/接驳/向导/装备租赁）。服务信息必须真实来源；只有外部预订链接则明确标记外部预订；不得伪造内部预订成功。」 | `evidence/iteration-03-destination-services/prompt.md` |
| **2. AI 发现的关键边界** | 现有 7 个服务全部位于美国优胜美地，而路线库 388 条中仅 1 条美国路线（香港 135 / 台湾 229 / 内地 23）——**不能把优胜美地服务硬塞给香港 / 台湾路线**，否则构成虚假关联。 | 同上「关键边界」 |
| **3. AI 方案** | 新增 `destination-services.js`：按 `route.region === "美国"` 展示 7 个优胜美地服务；其它区域明确显示「该区域暂未接入目的地服务」；全部外部官方预订跳转。 | 同上「实现方案」 |
| **4. 用户约束** | 未覆盖区域绝不跨区硬塞；外链必须标明来源；不得伪造「内部预订成功」。 | 同上「验收标准」 |
| **5. 修复与扩展** | 迭代 03 后修正匹配逻辑与区域归一化；迭代 08 补齐 26 项服务（美国 20 / 中国台湾 2 / 中国香港 2 / 中国内地 2），改为全等匹配并增加 `provenance` 角标；提交 `8182a8c`、`67444c7`。 | `iteration-03-destination-services/test-results.md`、`iteration-08-provenance-regions/README.md` |
| **6. 验证结果** | 优胜美地路线展示官方营地 / 住宿 / 向导服务（截图 `yosemite-services.png`）；香港 / 台湾路线显示已覆盖区域说明；外链为官方平台。 | 同上 |

### 链 D：同步重复推送修复（迭代 05）

| 环节 | 内容 |
|---|---|
| **需求（V4.1 P0）** | 同一行程重复同步不产生重复记录；新设备登录可恢复云端历史；Web 修改同步到 App、App 修改 Web 可获取；冲突有反馈不静默覆盖。 |
| **AI 定位根因** | `sync-ui.js` 每次点击都调用 `mod.uuid()` 生成新 `itemId`；底层 `client.js` 的 operation 幂等只防「同一 operation 重放」，防不了「新 uuid + 新 operation」造成的重复记录。 |
| **修复** | 新增 `localStorage` 映射 `zenith.sync.tripmap.<origin>` 持久化 `routeId → { itemId, rev, bodyKey }`，同一路线复用 `itemId`；编辑走 `save(body, id, expected=String(rev))` 乐观并发更新。提交 `b7e5111`。 |
| **验证** | 同一路线多次同步只保留一条；App / Web 双向修改可拉取；冲突返回明确提示（见 `sync/test.mjs` 7 项 PASS）。 |

### 链 E：商业事件归因 → 运营看板（迭代 06 / 09 / 11）

| 环节 | 内容 |
|---|---|
| **需求** | 把外链导购从 `localStorage` 升级为可分析的服务端事件系统；只记录事实、不冒充成交；看板只读聚合、令牌保护。 |
| **迭代 06（提交 `34cb69a`）** | 新增 `clicks` 表与 `zenith_click` RPC；`/api/click` 记录 `event_id`、`kind`、`ref_id`、`source`、`route_id`、`channel`、粗粒度 `ua`；`event_id` 主键去重；离线队列回放。 |
| **迭代 09（提交 `fa5088c`）** | `GET /api/click/stats` 只读聚合；`ZENITH_ADMIN_TOKEN` + `timingSafeEqual`；未配置时仅本机 localhost；`/admin/clicks.html` 看板。 |
| **迭代 11（提交 `1ac6a30`、`53fcfa0`、`fd19fbd`）** | 事件扩展为 `impression` / `detail_view` / `click` 三类；新增 `affiliate_conversions` 表结构预留（0 写入）；看板增加排行、路线归因、来源、日 / 周趋势、联盟成交空态。 |
| **验证** | 31 项接口断言、12 项 RPC 断言、30 项 jsdom 断言全 PASS（`evidence/iteration-11-commerce-conversion/README.md`）；看板稳定显示「尚未接入真实联盟成交数据」。 |

### 链 F：知识问答后端恢复（迭代 07）

| 环节 | 内容 |
|---|---|
| **事实核查** | 上一版构建产物中 `/api/knowledge/*` 只有空占位 chunk，源码缺失；原始语料位于旧工作区 `mountain-atlas/lib/knowledge/`（48 切片、BM25、抽取式降级）。 |
| **方案** | 移植为纯 JS 模块：`sync/lib/knowledge/{corpus,retrieval,answer,data-source,types}.mjs`；去掉 embedding / vector / LLM 生成依赖；`llm_configured=false` 恒走抽取式，逐句 `citations` + `grounded`。提交 `988b705`。 |
| **验证** | 有答案 → `grounded=true` 且带引用；无答案 → 明确告知无依据；3 个接口构建产出并实测（`evidence/iteration-07-knowledge-rag/README.md`）。 |

### 链 G：V2.4 工程增强与上线前审计（2026-12-18 至 12-19）

| 事件 | AI 协同过程 | 提交 |
|---|---|---|
| 双主题视觉重构 + WebGL 3D + 字号规范 | 用户指出「右上角主题切换方式不统一」；AI 统一三态按钮组并修复无 `<header>` 页面兜底；新增原生 WebGL 1.0 轨迹查看器，`requestAnimationFrame + ResizeObserver` 修复画布 1×1 时序 Bug | `26a67a8`、`64f931f`、`13bcf07` |
| 首页 3D 入口 | hero 新增「真 3D 轨迹 WebGL」直链真实路线详情 | `7ea2446` |
| 业务拆分 + 移动端 | 拆出住宿餐饮 / 交通独立页；390×844 全站验证 | `e0532f7` |
| 元数据补齐 | 全站 favicon / description / viewport | `cefcf64` |
| 上线前审计 | 用户要求「再审计一遍 bug 和上线版本」；AI 用真实静态托管逐页审计，发现并修复 3 个仅上线才暴露的 Bug：`sync.html` 缺源、`.html` clean URL 404、`explore` 重复 SVG 渐变 id；37 个 HTML 结构 0 问题、24 页 0 错误 | `64e8b95` |
| 文档与 PDF | 按踩分清单重写《项目书》《商业落地说明》《技术文档》，生成配图与 PDF | 本次提交 |

---

## 3. 真实 Bug 修复清单（可逐条复核）

| # | Bug 现象 | 根因 | 修复 | 对应迭代 / 提交 |
|---|---|---|---|---|
| 1 | 同步成功后刷新，日程表单日期 / 人数丢失 | `pushDraft()` 未把草稿写回 `localStorage` | 推送成功后同步写回 `trip:<routeId>` | 01 / `20de5ba` |
| 2 | 行程页「真实商品」区块为空 | 商品目录未随构建镜像同步 | 补齐镜像并复核外链 200 | 02 / `4383c1b` |
| 3 | 优胜美地服务被错配到其它区域路线 | 服务匹配未按 `region` 全等 | 改为 `route.region === s.region`，未覆盖显式提示 | 03 / `8182a8c` |
| 4 | 同一行程多次同步产生多条云端记录 | 每次点击生成新 `itemId`，operation 幂等拦不住 | 持久化 `routeId → itemId/rev` 映射，编辑走更新 | 05 / `b7e5111` |
| 5 | 看板鉴权可被伪造 `Host` 绕过 | 依赖 `NODE_ENV` + Host 兜底 | 改以 `ZENITH_LOCAL_DIR` 为判据 fail-closed + `timingSafeEqual` | 10 / `08578c1` |
| 6 | 点击接口可能被脏数据污染 / 滥用 | 无 `ref_id` 校验、无限流、无体积上限、存完整 UA | 目录白名单、Zod、2KB、120 次/分、UA 粗分类 | 10 / `8548562` |
| 7 | 3D 画布显示为 1×1、轨迹不可见 | 初始化早于容器布局完成 | `requestAnimationFrame + ResizeObserver` 延迟挂载与尺寸监听 | V2.4 / `26a67a8` |
| 8 | 静态托管下 `/sync.html`、`/workbench` 404 | 托管无 `.html` 回退 + 缺源文件 | 补 `sync.html/css/js`、统一 `.html` 链接、导航别名拦截 | V2.4 / `64e8b95` |
| 9 | `explore.html` 与 `explore/index.html` SVG 渐变 id 冲突 | 两页共用同一 `id` | 第二个重命名为 `mg-gongga-traverse-2` | V2.4 / `64e8b95` |

---

## 4. 演示视频中「AI 协同开发 ≥2 分钟」复现脚本

配合 `docs/演示视频脚本.md` 第 4 段使用，任选一条链即可完整展示：

1. **展示原始 Prompt**（约 20 秒）：打开 `evidence/iteration-01-expedition/prompt.md` 或演示视频中的对话界面，念出原始需求；
2. **展示 AI 分析**（约 25 秒）：展示 prompt.md 中「AI 对现有架构的理解 / 关键判断」——指出 Web 草稿只存 `localStorage`、缺少同步桥接；
3. **展示人工约束**（约 15 秒）：展示「零侵入 / 不改后端 / 失败保留本地草稿」的约束记录；
4. **展示代码变化**（约 30 秒）：`git show --stat 20de5ba`、查看 `live/public/sync-ui.js` 的 `pushDraft()` 实现；
5. **展示 Bug 与修复**（约 35 秒）：打开 `evidence/iteration-01-expedition/bug-fix-log.md`，讲述「同步成功但刷新丢失」的根因与修复，`git log -p` 对照修复前后；
6. **运行验证**（约 25 秒）：在浏览器演示 `plan.html?route=hk617` 填日期 / 人数 → 同步 → 刷新恢复，或展示 `test-results.md` 与 App 端收到行程的截图。

> 全程应使用真实对话界面 / 仓库文件，不使用静态假画面；如使用临时环境，先 `node local.mjs` 启动三端并确认 3906 可访问。

---

## 5. 诚实标注：证据链的不足与补强计划

1. ~~**原始对话未逐字全量导出**~~ → **2026-12-21 已补强**：`evidence/raw-conversation/` 提供 2 个真实会话的逐轮脱敏记录（用户输入逐字、AI 回复正文、工具调用摘要）；原始 jsonl 仍不打包（凭证与体积），演示视频可继续用真实对话界面录屏。
2. **部分迭代证据为 README 摘要**：迭代 04–12 的结论文档仍在，但现已可从 `raw-conversation/` 回溯当时的真实用户指令与 AI 回复；01–03 保留最完整的 prompt / bug / test / 截图链路，且已按清单要求把 3 条以上核心链展开在本文第 2 节。
3. **演示视频尚未录制**：当前为脚本与证据文件，视频待录制并完整播放测试。
4. **AI 协同主要体现为开发过程**：产品内仅采用规则引擎与 BM25 抽取式（有意不接生成式 LLM），清单中「AI 模型选型 / 集成 / 优化」按真实实现表述，未虚构模型调用。

---

## 6. 逐迭代快速索引

| 目录 | 文件 |
|---|---|
| `evidence/iteration-01-expedition/` | `prompt.md`、`bug-fix-log.md`、`test-results.md`、`screenshots/` |
| `evidence/iteration-02-gear-commerce/` | `prompt.md`、`test-results.md`、`screenshots/` |
| `evidence/iteration-03-destination-services/` | `prompt.md`、`test-results.md`、`screenshots/` |
| `evidence/iteration-04-topbar-ai/` | `README.md`、`screenshots/` |
| `evidence/iteration-05-sync-fix/` | `README.md`、`screenshots/` |
| `evidence/iteration-06-click-attribution/` | `README.md` |
| `evidence/iteration-07-knowledge-rag/` | `README.md` |
| `evidence/iteration-08-provenance-regions/` | `README.md` |
| `evidence/iteration-09-ops-dashboard/` | `README.md` |
| `evidence/iteration-10-production-hardening/` | `README.md` |
| `evidence/iteration-11-commerce-conversion/` | `README.md` |
| `evidence/iteration-12-commerce-expansion/` | `README.md` |
| `evidence/iteration-13/` | 浏览器审计、构建输出、回归结果、`issues-found.txt` |
| `evidence/final-handoff/` | `UI交互审计与开发欠缺简报.md`、`screenshots/` |
| `evidence/raw-conversation/` | 原始开发会话脱敏逐轮记录（5 个 md）、`README.md`（来源 / 规则 / 轮次对照表） |
| `evidence/v24-screenshots/` | 36 张运行截图（V2.4 功能 01–27、公网实测 live-01–06、对比度修正 34–36） |

---

## 7. 原始会话逐轮记录（2026-12-21 新增，`evidence/raw-conversation/`）

| 会话 | 时间范围（GMT+8） | 用户轮次 | AI 回复 | 工具调用 | 文件 |
|---|---|---|---|---|---|
| A · V4.0–V4.2 开发（`89010ee7…`） | 12-16 19:40 → 12-17 18:19 | 41 | 637 | 1439 | `V4.0-V4.2开发会话-20261216-2026-12-16.md`、`…-2026-12-17.md` |
| B · V2.4 完善与参赛收尾（`f6b989c9…`） | 12-18 11:27 → 12-21 10:51 | 46 | 379 | 1028 | `V2.4完善与参赛收尾会话-20261218-2026-12-18.md`、`…-2026-12-19.md`、`…-2026-12-21.md` |

- **包含**：用户 `<user_query>` 内文（逐字，含 V4.0 / V4.1 / V4.2 / 2.0 总提示词与截图纠偏原话）、AI `output_text` 正文、工具调用「名称 + 关键参数」摘要。
- **省略**：系统提醒、任务完成通知、上下文压缩摘要、自动续写提示、工具原始输出。
- **脱敏**：`sk-…` → `[API_KEY已省略]`；`ghp_…`/`github_pat_…` → `[GITHUB_PAT已省略]`；姓名 → `[负责人]`；居住地 → `[居住地已省略]`；`wxid_…` → `wxid_***`；个人邮箱 → `[邮箱已省略]`；`/Users/mac/…` → `~/…`。
- **典型实证**：12-17 16:26「所有功能统一收束到左侧…商品数量太少，且价格全部换算为人民币，食宿预定也太少并且缺少图片」→ 迭代 12 `8742fdf`；12-17 17:22「主题有三种选项却只有两种效果」→ `2b77e91`；12-19 14:04「右上角的主题切换方式不统一，统一一下」→ 三态主题统一 `13bcf07`。完整对照见 `evidence/raw-conversation/README.md` 第 4 节。
