# 迭代 05 — Web 行程同步闭环修复（重复推送 + 云端历史恢复 + 编辑更新）

## 需求来源
ZENITH V4.1 提示词 P0「Web Expedition 云端同步」：
- 同一行程重复同步不产生重复记录
- 新设备登录后可恢复云端历史行程
- Web 修改后同步到 App、App 修改后 Web 可获取
- 冲突有明确反馈、不静默覆盖

## 发现的根因（真实 bug）
`sync-ui.js` / `sync-web.js` 的推送逻辑每次点击「同步到账号」都调用 `mod.uuid()` 生成**全新 itemId**，
导致同一行程反复同步会在云端产生多条重复记录。
底层 `client.js` 的幂等机制（`operation` 去重）只防「同一 operation 重放」，
防不了「新 uuid + 新 operation」的重复行程。

## 修复方案
1. **稳定行程 ID 映射**：`localStorage` 新增 `zenith.sync.tripmap.<origin>`，
   持久化 `routeId -> { itemId, rev, bodyKey }`。同一路线复用同一 itemId。
2. **编辑走更新而非新建**：`save(body, id, expected)` 传 `expected = String(rev)`，
   复用 client.js 的乐观并发，服务端 `zenith_exchange` 校验 `base == current_rev` 后 `revision+1` 更新原记录。
3. **内容比对去空更新**：序列化 body 与上次 `bodyKey` 一致时跳过推送，
   避免重复点击产生无意义的版本递增。
4. **云端历史恢复**：新增「云端行程」按钮，登录后 `sync()+read()` 拉取当前路线全部行程，
   弹窗选择回填表单并更新稳定 ID 映射（后续编辑更新该记录）。
5. **冲突/错误反馈**：复用 friendly() 映射，409 冲突、401 失效、422 路线版本变化均明确提示。

## 测试记录（真实执行，node + 浏览器双层）
### node 直连后端（验证协议层）
- 注册 → 首次推送 → 云端 rev=1
- 重复用 expected=0 再次 save → 正确拒绝「记录已有更新」
- 编辑用 expected=1 → 更新原记录 rev=2，云端行程总数 1（无重复）

### 浏览器端到端（3906 本地服务）
- 注入「同步到账号」+「云端行程」两个按钮
- 注册 → 同步 → 「云端 v1」，稳定 ID 落 localStorage
- 重复同步（内容未变）→「内容未变化，已是云端最新版本（v4）」，rev 不再递增
- 编辑（people 4→6、memo 改）→ 云端 v3→v4 更新原记录
- 点「云端行程」→ 弹窗列出「2026-12-28 · 2 天 · 6 人 · 编辑后内容V2 · 云端 v4」
- 模拟新设备（清空本地）→ 未登录点「云端行程」正确弹登录框

## 涉及文件
- `live/public/sync-ui.js`（重写 pushDraft + 新增 openHistory/restoreTrip + 内容比对）
- `live/public/sync-web.js`（push 稳定 ID + 内容比对，返回 { id, rev, skipped }）
- `sync/web/sync-ui.js`、`sync/web/sync-web.js`（同步到服务目录）
