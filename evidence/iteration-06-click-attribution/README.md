# 迭代 06 — 服务端商业点击归因系统（P1）

## 需求来源
ZENITH V4.1 提示词 P1「商业数据追踪」：把外链导购从 localStorage 升级为可分析的服务端事件系统。

## 设计
- **可匿名**：不强制登录；带 token 时解析 owner_id，否则 owner 为 null。
- **幂等去重**：event_id 由客户端 uuid 生成，服务端按主键 `on conflict do nothing` 忽略重复提交。
- **不冒充成交**：仅记录「点击跳转」事实，不标记为购买/订单/收入。
- **离线降级**：服务不可达时写回 localStorage，网络恢复（online 事件）后批量重放（保持幂等）。
- **隐私**：UA 仅传服务端脱敏（截断 200 字符），前端不额外采集个人信息。
- **双轨**：本地 PGlite 直写 clicks 表；生产 Supabase 走 `security definer` RPC `zenith_click`（owner 由后端注入）。

## 改动文件
### 后端
- `sync/schema.sql`：新增 `zenith_sync.clicks` 表（event_id 主键、kind/ref_id/source/route_id/channel/ua/owner_id）+ `zenith_click` RPC。
- `sync/app/api/click/route.js`：新增 POST 路由，zod 校验字段，本地/生产双轨。
- `sync/cloud-click.mjs`：生产 Supabase 点击写入（service_role 调 RPC）。
- `sync/local.mjs`：代理从「仅 /api/sync」改为「所有 /api/*」（关键修复，否则 /api/click 404）。

### 前端
- `live/public/track.js`：统一追踪脚本，暴露 `window.zenithTrack()` / `window.zenithTrackFlush()`。
- `live/public/gear-commerce.js` / `destination-services.js` / `shop.html`：recordClick 同时调 window.zenithTrack 做服务端归因（保留 localStorage 兜底）。
- `plan.html` / `routes.html` / `shop.html`：引入 track.js。

## 测试记录（真实执行）
- 匿名 POST product → `{"recorded":true}` 200
- 幂等重复（同 event_id）→ 200，DB 仅 1 条（主键去重）
- kind 非法（"order"）→ 400 字段校验
- service 类型 → 200
- DB 核对：点击事件总数正确、字段齐全、owner 匿名 null
- 浏览器端到端：`window.zenithTrack` 加载 → 调用 → `recorded:true` → DB 落库

## 关键 bug 修复
- `local.mjs` 代理只转发 `/api/sync`，导致 `/api/click` 404 → 改为 `req.url.startsWith("/api/")` 转发全部 API。
