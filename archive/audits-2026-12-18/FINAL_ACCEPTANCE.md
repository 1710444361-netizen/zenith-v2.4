# ZENITH 山外山 · V2 本轮验收

**本地核心流程 PASS，整体有条件通过。生产上线 BLOCKED。** 2026-12-18，原始版本 d6a2eee，本轮功能修复截至 f8e01a0。本地分支保留原有 37 次提交。

- Chrome 实际点击 17 个主入口。六种视口、58 个地址共 348 次页面检查，均返回 200，未记录页面异常、同源失败请求或文档横向溢出。
- 11 组浏览器流程共 105 次断言通过。包括从检索到计划、跨标签页恢复、商品与服务、向导故障恢复、档案导出和清空。另有 12 个演示模块操作观察，未计入断言。
- Next 与 Vue 构建、跨端同步、冒烟、数据库重放及数据核对通过。160 条轨迹模型可构建，目录 98 项。截图与统计仅代表隔离测试。
- 未对每个动态控件和真机做穷尽验收。联盟、生产 Supabase、实时食宿交通、外链登录态、剩余海拔和图片授权等见阻塞表。未提交生产凭证或改造交易。

## 本地启动
使用 Node 22 或 24 和 npm。在 sync 下运行 npm ci、npm run build、node local.mjs，打开 [首页](http://127.0.0.1:3906/)。建议为验收指定新的 ZENITH_LOCAL_DIR。本机 Web 根为 sync/web，源码为 live/public。完整复跑步骤见 TEST_REPORT。

## 专项索引
- [ZENITH 2.0 接手审计](AUDIT_REPORT.md)
- [修复前问题，按影响排序](BUG_LIST.md)
- [能力与验证边界](FEATURE_MATRIX.md)
- [页面与地址审计](ROUTE_AUDIT.md)
- [交互审计](INTERACTION_AUDIT.md)
- [入口和返回路径](NAVIGATION_MAP.md)
- [重复入口排查](DUPLICATE_ENTRY_AUDIT.md)
- [布局与视觉复核](UI_UX_AUDIT.md)
- [本轮设计约定](DESIGN_SYSTEM.md)
- [可访问性检查](ACCESSIBILITY_AUDIT.md)
- [按用户目标回归](USER_FLOW_TEST.md)
- [响应式检查](RESPONSIVE_AUDIT.md)
- [本机测量](PERFORMANCE_AUDIT.md)
- [安全与数据隔离](SECURITY_AUDIT.md)
- [数据与外部服务](DATA_SOURCE_AUDIT.md)
- [验收测试记录](TEST_REPORT.md)
- [修复与回退](REPAIR_REPORT.md)
- [外部依赖与复验条件](BLOCKED_ITEMS.md)

[浏览器证据](evidence/iteration-13/regression.txt) · [截图](evidence/final-handoff/screenshots/) · [历史交接](HANDOFF-转接说明.md)
