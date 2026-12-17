# 迭代 09 — 商业运营看板（点击聚合统计接口 + 只读看板页）

## 目标
基于迭代 06 的服务端点击归因数据，提供只读聚合统计接口与运营看板页，口径诚实：**只统计外链点击事实，不代表成交、订单或收入**。

## 设计
- **接口**：`GET /api/click/stats`，只返回聚合值（无 event_id / UA / 个人字段 / 金额）。
- **鉴权**：`ZENITH_ADMIN_TOKEN` 存在时校验请求头 `X-Admin-Token`；未配置时仅允许本机 `ZENITH_LOCAL_DIR` + localhost 访问；其余 403。
- **双轨统计**：本地 PGlite 直接 SQL 聚合；生产调 Supabase `public.zenith_click_stats()`（`stable security definer`，`revoke all from public`，仅 `service_role` 可执行）。
- **看板页**：`/admin/clicks.html`，`noindex,nofollow`，不进导航；KPI 四卡 + 条目 Top 表 + 按来源/按日条形图；数据源标注（本机 PGlite / Supabase 生产）。

## 改动文件
| 文件 | 说明 |
|---|---|
| `sync/schema.sql` | 新增 `public.zenith_click_stats()` 返回 jsonb：total / by_kind / distinct_refs / first_at / last_at / top(50) / by_source / by_day / generated_at |
| `sync/cloud-click-stats.mjs` | 生产调用 RPC（service_role，`cache:"no-store"`，15s 超时） |
| `sync/app/api/click/stats/route.js` | GET 路由 + 鉴权 + 本地/生产双轨 + CORS 允许 `X-Admin-Token` |
| `live/public/admin/clicks.html` | 看板页（令牌输入存 sessionStorage；403 时展示令牌框） |
| `sync/web/admin/clicks.html`、`sync/.env.example` | 镜像副本 / 新增 `ZENITH_ADMIN_TOKEN` 示例 |

## 验证记录
| 用例 | 结果 |
|---|---|
| 空库 `GET /api/click/stats`（localhost 本地模式） | 200：`total:0, by_kind:{product:0,service:0}, distinct_refs:0` |
| 写入 2 条点击（product/bd-pack/shop、service/tw-hike-permit/destination） | 200 recorded |
| 再查 stats | `total:2, by_kind:{product:1,service:1}, distinct_refs:2`；top 2 条；by_source 2 条；by_day 当日 2 |
| 未授权（配 token 后缺/错头） | 403「需要管理员令牌（X-Admin-Token）」 |
| 看板页 jsdom 渲染（fetch 指向 3905） | KPI 2/1/1/2；数据源「本机 PGlite」；Top 表 2 行；无 console error |
| `next build` | 成功，含 `/api/click`、`/api/click/stats`、`/api/knowledge/*`、`/api/sync` 共 6 条路由 |

## 必踩的坑
- jsdom 不实现 `innerText`，断言文本需用 `textContent`。
- build 仍需 `NODE_OPTIONS=` 清空 + 原生 node（与迭代 07 同）。

## 提交
- commit `fa5088c`：`feat(admin): 外链点击聚合统计接口与运营看板（只读、令牌鉴权）`
- commit `383e6b8`：`docs: 联盟营销研究与部署验收清单 + README/技术文档/作品介绍同步`
- commit `0035d2d`：`docs: 验收清单补充 test/smoke 回归与知识问答实测结果`
