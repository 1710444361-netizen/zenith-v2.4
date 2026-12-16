# 迭代 A 测试结果

测试时间：2026-12-16
环境：本地同步服务（Next.js 15.5，PGlite 本地库，端口 3905 API / 3906 Web / 3907 App）

## 流程一：注册/登录 → 搜路线 → 建计划 → 保存 → 重新打开恢复

| 步骤 | 结果 | 证据 |
|---|---|---|
| 打开 `plan.html?route=hk617` | 表单渲染，字段自动带路线（时长 3.25h、交通点备注） | `form:true, hours:3.25` |
| 「同步到账号」按钮注入 | 出现，未登录态 | `syncBtn:true` |
| 注册新账号（邮箱+≥10位密码） | 成功，登录态建立 | 按钮变「同步到账号 ✓」 |
| 再次点击推送 | 成功 | `已同步到账号` |
| App 端（3907）同账号登录 | **看到 Web 推送的行程** | 列表：`麦理浩径(第一段)北潭涌至浪茄 2026-12-28 08:00 · 2 人` |
| 刷新 Web 页恢复本地草稿 | 日期/人数恢复 | `date:2026-12-29, people:3` |

## 异常用例

| 用例 | 结果 |
|---|---|
| 断网同步（fetch 拦截 /api/sync） | 提示「网络不可用，本次仅保存到本机」，本地数据不丢 |
| 未登录点同步 | 弹登录框，注册后可继续 |

## 现有测试（未改动，仍通过）

`sync/test.mjs` 7 项全 PASS（web→app、离线重开、并发冲突、重放、越权隔离、删除冲突、全类型登出）。

## 修复的 Bug

1. **推送成功但本地草稿丢失**：首次实现只 push 云端，未写回 localStorage `trip:<routeId>`，
   刷新后表单为空。修复：推送成功后同时写回本机草稿（与 atlas-v3 存储键一致）。

## 新增文件

- `live/public/client.js`（复制自 `sync/client.js`，纯浏览器 ESM，零依赖）
- `live/public/sync-ui.js`（登录/推送桥接，独立于 atlas-v3，零侵入）
- `live/public/sync-web.js`（可复用的同步封装，供后续迭代使用）
- 修改 `live/public/plan.html`、`routes.html`：注入 `<script src="sync-ui.js" type="module" defer>`
