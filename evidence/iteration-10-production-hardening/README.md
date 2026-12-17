# 迭代 10 · 生产部署准备与安全加固（V4.2 Phase 2）

> 日期：2026-12-17 · 分支 main · 基线 f0db2a7
> 性质：只做「生产部署代码准备 + 安全加固」，不实际部署（无 Supabase/域名/服务器凭证）。

## 任务范围

按《ZENITH V4.2 第一阶段审计报告》的 P1/P2 优先级，逐项修复安全问题并补齐部署配置与文档。

## 修改文件与解决的问题

| 文件 | 问题 | 修复 |
|---|---|---|
| `sync/app/api/click/stats/route.js` | 鉴权靠 NODE_ENV + Host 兜底，可被伪造 Host 绕过 | 改以 `ZENITH_LOCAL_DIR` 为判据 fail-closed；timingSafeEqual 比较令牌 |
| `sync/app/api/click/route.js` | 无 ref_id 校验/无限流/无体积限制/存完整 UA | 按商品目录校验 ref_id+kind、2KB 上限、IP 限流、UA 归约为分类 |
| `sync/next.config.mjs` | API 无安全响应头 | `/api/*` 加 HSTS/nosniff/Referrer/XFO/CSP |
| `sync/local.mjs` | 静态站无安全头 | 静态资源层加安全头 |
| `live/public/_headers` | 静态托管平台无安全头 | Cloudflare/Netlify 通用 `_headers` |
| `sync/schema.sql` | RPC 未显式 revoke anon/authenticated | 三 RPC 条件式 revoke（兼容 PGlite） |
| `sync/package.json` | 无 Node 版本约束 | `engines: node >=18.18.0` |
| `sync/.env.example` | 环境变量清单不完整 | 完整清单 + NEXT_PUBLIC_ 规则 |
| `README.md` | ZENITH_LOCAL_DIR 注释写反 | 修正 |

## 关键坑（本次新踩）

1. **`local.mjs` 下 `NODE_ENV` 恒为 `production`**：`local.mjs` 用 `next({dev:false})` 启动，Next 会把 `NODE_ENV` 设为 `production`。因此「生产环境强制 token」不能以 `NODE_ENV` 为判据，否则本地调试路径也会被挡。改用「是否设置 `ZENITH_LOCAL_DIR`」作为「本地 PGlite 模式 vs 生产 Supabase 模式」的可靠信号。
2. **`sync/catalog.json` 是路线库（388 条），不是商品目录**：审计阶段误以为它可用于 ref_id 校验。实际商品/服务目录在 `live/public/commerce/catalog.json`，构建后复制到 `sync/web/commerce/catalog.json`。click 路由需惰性读取后者（缺失回退源码路径，全缺则 fail-closed 拒绝所有 ref_id）。
3. **PGlite 无 `anon`/`authenticated` 角色**：`revoke ... from anon` 在本地执行 schema.sql 会报 `role "anon" does not exist`。需把 revoke 放入 `if exists(pg_roles...)` 条件块，与 `service_role` 处理一致。

## 测试结果（本机实测，VERIFIED）

| 项 | 结果 |
|---|---|
| 构建 `next build` | ✓ 6 条 API 路由产出，编译成功 |
| 统计接口·生产无 token | 403 ✓（fail-closed） |
| 统计接口·伪造 Host localhost | 403 ✓（不凭 Host 放行） |
| 统计接口·错误 token | 403 ✓ |
| 统计接口·正确 token | 通过鉴权（下游 503，因 Supabase 未配置）✓ |
| 统计接口·本地 PGlite 无 token | 200 ✓（本地调试路径保留） |
| 点击接口·合法商品/服务 | recorded:true 200 ✓ |
| 点击接口·不存在 ref_id | 400 未知条目 ✓ |
| 点击接口·kind 不匹配 | 400 条目类型不匹配 ✓ |
| 点击接口·请求体 >2KB | 413 ✓ |
| 点击接口·限流 | 125 次请求 → 117×200 + 8×429 ✓ |
| 点击接口·幂等 | 同 event_id 重复提交，total 不增 ✓ |
| 安全响应头·API | HSTS/nosniff/Referrer/XFO/CSP 全部返回 ✓ |
| 安全响应头·静态站 | 同上 + CSP 白名单 cdn.shopify.com ✓ |
| schema.sql 在 PGlite | 执行成功，三 RPC 存在 ✓ |
| 鉴权逻辑单元测试 | 9/9 通过（含长度不同不抛异常）✓ |
| 端到端同步 test.mjs | 7 项全 PASS ✓ |
| 冒烟 smoke.mjs | PASS ✓ |
| 知识问答 library/ask/search | 200 ✓ |
| 同步 login | 400（密码 <10 位，正确校验）✓ |

## UNVERIFIED / BLOCKED 项

| 项 | 状态 | 原因 |
|---|---|---|
| 真实 Supabase 权限验证（anon 直调 RPC 被拒） | BLOCKED | 无 Supabase 项目 |
| 公网可访问性 / HTTPS / 域名 | BLOCKED | 无域名与服务器 |
| 生产多实例限流（分布式防护） | UNVERIFIED | 当前为单实例进程内计数，需反向代理层 |
| 联盟接入 | BLOCKED | Phase 3，未获批前不改外链身份 |

## 后续命令（获得凭证后执行）

```bash
# 1) 建 Supabase 项目后，SQL Editor 执行 schema.sql
# 2) 配置环境变量（.env，不提交）
# 3) 部署 sync（next start）+ 静态站（live/public 或 sync/web）
# 4) 验证 anon 直调 RPC 被拒 / service_role 可调（见部署手册第 8 节）
```
