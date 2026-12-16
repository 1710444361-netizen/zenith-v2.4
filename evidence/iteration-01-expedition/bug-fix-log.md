# 迭代 A Bug 修复记录

## Bug 1：推送成功但本地草稿丢失

- **现象**：点「同步到账号」推送云端成功后，刷新 Web 页，表单的日期/人数恢复为空/默认值。
- **根因**：首版 `sync-ui.js` 的 `pushDraft()` 只调用 `client.save() + sync()` 推云端，
  没有写回 localStorage `trip:<routeId>`。而 `atlas-v3.js` 的 `W(t)` 在页面加载时
  只从该键读取草稿，云端数据不会自动回填表单。
- **触发条件**：用户跳过「存到本机」按钮，直接点「同步到账号」。
- **修复**：推送成功后，同时 `localStorage.setItem("trip:"+routeId, JSON.stringify(draft))`，
  保证本地与云端一致。
- **验证**：填日期 2026-12-29、人数 3 → 同步 → 刷新 → 表单恢复 `date:2026-12-29, people:3`。
