# 迭代 11 · 商业转化系统升级（V4.2 Phase 4）

> 日期：2026-12-17 · 分支 main · 基线 ecce083（Phase 2 完结）
> 性质：只做站内商业事件体系、转化路径披露、运营看板升级、联盟成交回传预留结构与文档；**不接入真实联盟、不伪造成交/佣金/收入**。
> 上游阻塞：Phase 3（联盟渠道真实接入）需负责人提供联盟账号并获批准 → **BLOCKED**；本迭代所有数据仍为站内行为事实。

## 目标（对应 V4.2 提示词 §5–§7）

1. **§5.1 商品转化路径**：路线详情 → 装备需求 → Gear 推荐 → 商品详情 → 官方商城，每步说明推荐理由、场景、对应需求、价格来源、核实日期、联盟关系、跳转目标。
2. **§5.2 商业事件体系**：三类事件 `impression` / `detail_view` / `click`，统一 `event_id` 幂等去重；曝光每会话每条目一次。
3. **§5.3 联盟成交回传预留**：`zenith_sync.affiliate_conversions` 结构先行；当前无写入、看板明确显示「尚未接入真实联盟成交数据」。
4. **§6 运营看板升级**：商品/服务点击排行、路线归因、分类表现、来源渠道、日/周趋势、数据更新时间与来源状态、联盟接入状态、成交空态区。
5. **§7 商品与服务商业覆盖**：本轮不盲目扩品（审计已记录商品外链受 429 反爬未能复核在售），新增 `affiliate_status` 明确 0 接入。

## 改动文件

| 文件 | 说明 |
|---|---|
| `sync/schema.sql` | `clicks` 加 `event_type`（幂等迁移 + 命名约束）；`zenith_click` 写入 event_type；新增 `zenith_sync.affiliate_conversions`（预留，RLS+条件式 revoke/grant）；`zenith_click_stats()` 重写为 `total_events/by_event/clicks/top_products/top_services/by_route_product/by_route_service/by_source/by_day/by_week/affiliate` |
| `sync/app/api/click/route.js` | zod 加 `event_type` 枚举（缺省 click）；本地 insert 与 cloudClick 透传 |
| `sync/app/api/click/stats/route.js` | 本地 PGlite 分支输出与 RPC 一致的新结构 |
| `live/public/track.js` | `zenithTrack` 支持 `event_type`；`impression` 用 `sessionStorage['zenith_ev_seen_v1']` 每会话每条目仅上报一次 |
| `live/public/shop.html` | 卡片曝光（IntersectionObserver，jsdom/旧浏览器回退直接上报）；`openDetail` 上报 `detail_view`；详情弹窗加 价格来源 / 价格核实日期 / 联盟关系 / 跳转目标；`track.js` 未就绪时曝光重试（≤10 次 ×300ms） |
| `live/public/gear-commerce.js` | 卡片加「装备需求 / 推荐说明(summary_zh) / 价格来源 / 核实于 updated_at / 联盟关系 / 跳转域名」；卡片链接曝光上报（source=gear + route_id） |
| `live/public/destination-services.js` | 服务卡加「跳转域名 · 联盟关系」；服务卡链接曝光上报（source=destination + route_id） |
| `live/public/commerce/catalog.json` | 顶层新增 `affiliate_status`（`connected:false`、`networks:[]`、说明、`updated_at`） |
| `live/public/admin/clicks.html` | 看板重写：KPI 四卡、事件构成、商品/服务点击排行、路线归因（merge 商品+服务，路线标题查 routes-v3.json）、商品分类表现、来源渠道、每日/每周趋势、数据更新时间与来源状态、联盟渠道接入状态、联盟成交预留区（空态） |
| `sync/web/*` | 同步上述静态文件副本；并补齐缺失的 `sync/web/topbar-plus.js`（原 404） |
| `docs/商业转化数据字典.md` | 新增：三层数据口径、事件体系、校验规则、聚合字段、成交预留字段、provenance |
| `docs/运营后台使用说明.md` | 新增：打开/鉴权、区块读法、排障、使用边界、未来扩展 |
| `README.md` / `docs/技术文档.md` | 同步功能表、目录注释、证据链计数（11 组）、5.5–5.9、测试与创新点 |

## 测试与验证结果（本机实测，VERIFIED）

### 1) 构建

- `NODE_OPTIONS= <原生codex node> node_modules/next/dist/bin/next build` 成功，6 条 API 路由产出（`/api/click`、`/api/click/stats`、`/api/knowledge/{ask,library,search}`、`/api/sync`）；`.next` 先 `/usr/bin/trash` 清理。

### 2) 接口测试（本地 PGlite，`ZENITH_LOCAL_DIR=/tmp/zn-phase4`，31/31 PASS）

| 用例 | 结果 |
|---|---|
| 空库 stats | `total_events=0`、`clicks={0,0,0,0}`、`affiliate={conversions:0,status:"not_connected",note:"尚未接入真实联盟成交数据"}` |
| 合法事件 5 条：商品 click(shop)、商品 click(gear+route tw001)、服务 click(destination+route tw001)、detail_view、impression | 全部 200 `recorded:true` |
| 非法：不存在 ref_id / kind 不匹配 / 非法 event_type(`purchase`) / 非法 source(`affiliate`) / 多余字段 | 全部 400 `事件字段无效` 或对应文案 |
| >2KB 请求体（channel 3000 字符） | 413 `请求体过大` |
| 重复相同 `event_id` | 200 `recorded:true`，总数不变（幂等） |
| 聚合 | `by_event={click:3, detail_view:1, impression:1}`、`clicks={total:3,product:2,service:1,distinct_refs:2}`、`top_products=[bd-pack×2]`、`top_services=[tw-hike-permit×1]`、`by_route_product=[tw001×1]`、`by_route_service=[tw001×1]`、`by_source={shop:1,gear:1,destination:1}`、`by_day`/`by_week` 各 1 条=3、`affiliate` 仍为 0/尚未接入 |
| TZ | `by_day` = `2026-12-17`，`by_week` = `2026-12-14`（周一） |

### 3) 新 RPC 独立验证（PGlite 内存库，12/12 PASS）

- `schema.sql` 连续执行两次无错（幂等）；`clicks` 列含 `event_type`；`affiliate_conversions` 主键 `(network, order_ref)` 建立。
- `zenith_click`：缺省 `event_type` 写入 `click`；重复 `event_id` 不新增行。
- `zenith_click_stats()` 返回结构与本地 JS 分支完全一致（`by_event`/`clicks`/`top_products`/`top_services`/`by_route_product`/`by_route_service`/`by_source`/`by_day`/`by_week`/`affiliate`）。
- `affiliate_conversions` 结构验证（独立临时库写入 1 条 `source=manual_test_seed_not_real` 的样本行）→ stats `conversions=1, status="has_conversions"`；**该测试行只在内存库，未写入任何真实库/仓库**。
- RLS：`clicks` 与 `affiliate_conversions` 的 `relrowsecurity = true`。

### 4) jsdom 页面测试（30/30 PASS）

| 页面 | 断言要点 |
|---|---|
| `admin/clicks.html`（fetch 打到 3905/3906 真实本地服务） | KPI 3/2/1/2；事件构成含曝光/详情/点击；事件总数 5；商品排行 bd-pack=2（分类「背包」）；服务排行 tw-hike-permit；路线归因 tw001（商品 1 + 服务 1 + 合计 2）；分类表现「背包 2」；来源 shop/gear/destination 各 1；日/周趋势 `2026-12-17`/`2026-12-14`；来源状态 `REAL 30` + 快照 2026-12-17 + 商品最近更新 2026-12-16；联盟状态「未接入（0 接入）」；成交区「尚未接入真实联盟成交数据」+ 7 个预留字段；页脚声明；无 JS 错误 |
| `shop.html` | 16 卡片渲染；16 条 `impression`（每卡一次、source=shop）；点击首卡打开详情 → 1 条 `detail_view`（bd-pack）；弹窗含「联盟关系：未接入（官方普通外链，无佣金）」「价格来源」「价格核实日期」「跳转目标 blackdiamondequipment.com」；无真实 JS 错误（仅 jsdom 的 CSS 解析器告警被过滤） |
| `gear-commerce.js`（最小 DOM 注入） | 5 张装备商品卡；含「装备需求：/推荐说明：/价格来源：/核实于 2026-12-16/联盟关系：未接入联盟（官方普通外链，无佣金）/跳转 <域名>」；5 条 `impression`（source=gear、route_id=tw001） |
| `destination-services.js`（最小 DOM 注入） | 台湾区域 2 个服务卡；含「跳转 <域名>」与未接入联盟披露；2 条 `impression`（source=destination、route_id=r-test） |

### 5) 原有功能回归（VERIFIED）

- `node test.mjs`：7 项全 PASS（web↔app 跨端、离线重开、并发冲突、中断重放、鉴权重试与限制、删除 vs 离线编辑、全类型登出）。
- `node smoke.mjs`：PASS（编译态 web 离线保存/重开 + 增量同步）。
- `GET /api/knowledge/library` 200；`POST /api/knowledge/ask`（`query` 参数）200。
- `3906/shop.html`、`3906/admin/clicks.html`、`3906/commerce/catalog.json`、`3906/topbar-plus.js` 均 200（修复后）。

## 本次新踩的坑

1. **看板 `renderRoutes()` 返回 HTML 字符串却忘了赋给 `#by-route.innerHTML`** → 路线归因区渲染为空（KPI 等其它区块正常，不易从表面发现）。jsdom 对区块文本的显式断言直接暴露了它。教训：任何「返回字符串型 render 函数」都要有 DOM 断言覆盖。
2. **`track.js`（defer）与首屏渲染的竞态**：`shop.html` 在 fetch 目录返回后立刻 `observeImpressions()`，此时 `window.zenithTrack` 尚未定义 → 曝光全部被静默丢弃（`detail_view` 因用户点击晚于 defer 所以正常）。修复：`observeImpressions` 在 `!window.zenithTrack` 时按 300ms 重试（≤10 次）。同一修复也加到 `gear-commerce.js`、`destination-services.js`。
3. **jsdom 不实现 `IntersectionObserver`**：页面走了 fallback 分支（直接上报全部卡片）；真实浏览器才走 IO。两分支都靠 jsdom fallback 路径验证到（真实 IO 路径逻辑简单，未单独测，属 UNVERIFIED）。
4. **`sync/web` 缺 `topbar-plus.js`**：`live/public` 有但构建产物副本没有，本地 3906 曾 404（`shop.html` 引用了 `/topbar-plus.js`）。已 `cp` 补齐。根因是手动 `cp` 维护 `sync/web` 的同步流程易漏文件——后续改 `live/public` 后应整体同步或重跑 `build-clients.mjs`。
5. **`sync/catalog.json`（路线库数组）与 `web/commerce/catalog.json`（商品服务目录）是两回事**（迭代 10 的坑延续）：本轮 `catalog.json` 是加顶层 `affiliate_status`，用 Python `json.dumps` 重写时仅追加 7 行（diff 确认无其它改动）。

## 未完成 / 阻塞（如实标注）

| 项 | 状态 | 说明 |
|---|---|---|
| 真实 Supabase 上 `zenith_click_stats()` / `affiliate_conversions` 权限与 RLS | **BLOCKED** | 无 Supabase 项目凭证；仅完成 PGlite 独立验证与 SQL 静态检查 |
| 生产环境 HTTPS/域名/反向代理/真实部署 | **BLOCKED** | 无服务器/域名凭证（承 Phase 2） |
| 联盟渠道真实接入（批准链接/跟踪参数/佣金） | **BLOCKED** | 需负责人本人注册并获批；当前 0 接入，外链保持官方普通链接 |
| 联盟成交导入（CSV/API）与对账视图 | 未实现（预留） | 仅在拿到真实联盟报表后才实现，避免伪造数据 |
| 真实浏览器 IntersectionObserver 曝光路径 | UNVERIFIED | 逻辑简单；jsdom 无 IO，仅验证了 fallback 分支 |
| 商品外链在售复核 | UNVERIFIED | 16/16 品牌站返回 429，未能复核（审计遗留）；本轮不扩品 |
| 真实用户行为数据（曝光/点击/周趋势） | 0（无生产流量） | 当前所有数值来自本地测试样本，不得当作真实运营结果 |

## 结论

迭代 11 完成后，ZENITH 从「有服务端点击记录」升级为**有事件分层、有转化路径披露、有可读运营看板、有联盟成交预留结构**的商业转化系统；所有对外口径保持诚实：点击不等于成交、联盟 0 接入、成交区显示「尚未接入真实联盟成交数据」。下一步真正产生收入仍取决于 Phase 3（联盟申请获批）与生产部署凭证，二者均 **BLOCKED**。
