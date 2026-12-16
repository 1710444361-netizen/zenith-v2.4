# 迭代 A：路线 → Expedition 云端数据流

## 初始开发 Prompt（来自项目负责人）

> 把 ZENITH 完善为参赛级产品。核心业务闭环之一：用户搜索路线 → 查看详情 →
> 创建 Expedition → 设置日期/人数 → 保存计划 → 再次进入恢复数据。必须复用现有
> 路线与 Expedition 模块，不重复开发；数据要能真实保存和读取。

## AI 对现有架构的理解（2026-12-16 实测）

1. **路线主体**：`live/public/atlas-v3.js`（单文件 22KB）已实现路线搜索/筛选/详情/
   天气/地名，以及行程草稿表单（`plan.html?route=<id>` 时渲染 `W(t)`）。
2. **行程草稿现状**：`W(t)` 把 `date/start/people/days/hours/rest/memo/owned` 存到
   localStorage `trip:<routeId>`，只能本机读回，**不能登录、不能跨端、不能云端恢复**。
3. **同步服务**：`sync/app/api/sync/route.js` 提供 `login/signup/logout/pull/push`，
   走 `client.js`（IndexedDB outbox + 乐观并发 + 冲突副本 + 增量拉取），数据落
   Supabase（生产）或 PGlite（本地）。`kind:"行程"` 的字段为
   `route/routeRev/date/start/people/days/hours/rest/gear/memo`。
4. **App 端已接同步**：`app/.../components/Sync.vue`（675 行）+ `SyncPage.vue` 已实现
   登录→选路线→保存→同步→冲突解决。**Web 端没有对应的接入**。

## 关键判断

- `client.js` 是纯浏览器可用的 ESM（无 node API），可直接在 Web 静态页 `import`。
- Web 行程草稿字段与 `kind:"行程"` 字段高度对齐，最小改动即可桥接。
- 缺口 = Web 端缺「登录 + 把草稿 push 到同步账号」这一环。

## 实现方案（最小改动、不引入新 bug）

1. 新增 `live/public/sync-web.js`：封装「登录/注册 + 行程保存 + 同步」，
   复用 `sync/client.js` 的 `request` 与 `createClient`。
2. 在 `atlas-v3.js` 的行程草稿「保存到本机」旁，增加「同步到账号」按钮：
   - 未登录 → 弹登录/注册表单（邮箱 + ≥10 位密码）。
   - 已登录 → 把草稿字段映射为 `kind:"行程"` body，`client.save()` + `client.sync()`。
   - 失败/断网 → 明确报错，草稿仍留在 localStorage（降级不丢数据）。
3. 不改动 `sync/` 后端，不改动 App 端，只增 Web 前端桥接层。

## 验收标准（流程一，对应提示词 9.1）

注册/登录 → 搜索路线 → 查看详情 → 创建 Expedition → 保存计划 → 重新打开恢复。
异常用例：未登录、断网、空数据、保存失败、重复提交。
