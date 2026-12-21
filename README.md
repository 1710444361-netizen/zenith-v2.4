# ZENITH · 山外山

> **V2.4（当前交付版本）**：三端一体的户外出行为决策闭环，含双主题 Token、原生 WebGL 真 3D 轨迹、住宿 / 交通业务拆分、无障碍与上线前审计修复。首次阅读建议顺序：本 README「10 分钟极速复现」→ `docs/项目书.pdf` → `docs/技术文档.pdf` → `docs/商业落地说明.pdf` → `docs/作品介绍.pdf` → `docs/参赛提交核对清单.md` → `docs/ZENITH竞赛最终提交验收报告.pdf`。早期审计与交接材料已归档到 `archive/`（保留原始记录，口径以正式材料为准）。

全球户外知识、探险规划与商业服务平台。把「真实路线 → 探险计划 → 装备清单 → 真实商品 → 目的地服务」串成一条可运行、可验证的完整闭环。

> 项目口号：先有行程，再有装备，最后才到消费。每一步都有真实来源，不虚构数据。

## 产品定位

面向户外徒步、登山、骑行爱好者的**一体化决策工具**：

- **查**：388 条来自香港渔农自然护理署、台湾观光署等官方源的路线（另有 160 条真实轨迹，香港 135 条官方 GPX），含里数、海拔剖面、GPX、实走笔记、通行状态。
- **看**：原生 WebGL 1.0 真 3D 轨迹查看器（旋转 / 缩放 / 里程联动，不可用时自动降级 2D 幕帘）。
- **规划**：把路线变成可执行的 Expedition（日期/人数/天数/时长/装备），多端同步，断网不丢、冲突保留副本。
- **装备**：基于透明规则引擎生成装备清单与预算三档（经济/均衡/专业），明示「内置估算，非商家报价」。
- **购买**：装备需求关联真实官方商品（56 件，带 provenance / 核实日期 / 人民币参考价），跳转品牌官方商城，不虚构价格库存；另有 16 个国内平台品类搜索入口。
- **服务**：路线目的地关联官方营地/住宿/向导/租赁（26 项，按区域精确匹配），外部真实预订；住宿餐饮、交通出行已拆为独立业务页（交通如实标注 BLOCKED）。
- **主题**：全站统一浅色 / 深色双主题 Token 与右上角「暗色 / 跟随系统 / 浅色」三态切换。

## 核心功能

| 模块 | 说明 | 状态 |
|---|---|---|
| 路线库 | 388 条真实路线，来源/GPX/海拔/交通点可查 | REAL |
| 路线→Expedition | 搜索→详情→建计划→保存→跨端恢复 | REAL |
| 装备清单+预算 | 规则引擎生成，经济/均衡/专业三档 | REAL |
| 真实商品渠道 | 56 个官方商品，部分按预算档位关联外链 | REAL |
| 目的地服务 | 26 项官方服务（美国 20 / 中国台湾 2 / 中国香港 2 / 中国内地 2，其中 20 项带官方实景图），按区域匹配外部预订 | REAL |
| 统一功能栏 | `zenith-rail.js` 左侧图标栏收束 19 个功能入口（5 分组、可展开、移动端底部条、React 水合自愈） | REAL |
| 双主题与三态切换 | 浅色 / 深色 Token 统一注入，右上角「暗色 / 跟随系统 / 浅色」按钮组（`aria-pressed`，`localStorage` 持久化） | REAL |
| 原生 WebGL 3D | `route-webgl3d.js` 零依赖 WebGL 1.0 真 3D 轨迹，支持旋转 / 缩放 / 里程联动，失败降级 2D | REAL |
| 住宿餐饮 / 交通出行 | `lodging.html`（26 项服务，5 区域 × 12 类型筛选）；`transport.html` 如实标注未接入 | REAL / BLOCKED |
| 知识问答 | BM25 确定性检索（48 切片 / 16 篇文档）+ 抽取式回答（逐句引用、`grounded` 标记，不接生成式 LLM） | REAL |
| 商业事件体系 | 服务端 `/api/click` 记录 外链点击 / 详情查看 / 曝光 三类事件（匿名、event_id 幂等去重、离线重放，三类不混淆） | REAL |
| 商业目录 | 56 件品牌官方商城真实商品（含价格/库存/官方图）+ 16 个淘宝品类搜索入口 + 26 项官方预订服务（20 项带官方实景图） | REAL |
| 人民币参考价 | 目录公布汇率 1 USD = 6.711881 CNY（exchangerate-api.com，2026-12-17），全站 ¥ 主价 + 原币 USD 副标 | REAL |
| 统一功能栏 | `zenith-rail.js` 左侧图标栏收束 17 个功能入口（5 分组、可展开、移动端底部条、React 水合自愈） | REAL |
| 运营看板 | `/admin/clicks.html` 读 `/api/click/stats`：商品/服务点击排行、路线归因、分类表现、来源/日/周趋势、数据来源状态、联盟接入状态（只读、无金额/无成交） | REAL |
| 数据可信度 | 商品/服务带 provenance 标记（REAL / DEMO / INFERRED / UNKNOWN） | REAL |
| 联盟成交回传 | 预留 `zenith_sync.affiliate_conversions` 结构；当前 0 接入、无写入，看板如实显示「尚未接入真实联盟成交数据」 | 待接入 |
| 账号同步 | 邮箱注册，RLS 数据隔离，乐观并发+冲突解决 | REAL |
| 站内支付/订单 | 未实现（无商户主体与支付通道，不伪造） | NOT IMPLEMENTED |

## 技术架构

三端一体的架构：

```
┌─────────────┐   ┌─────────────┐   ┌─────────────┐
│   Web 端     │   │   同步服务    │   │   App 端     │
│ Next.js 静态  │──▶│ Next.js API  │◀──│ Vue3+Capacitor│
│ 导出产物      │   │  /api/sync   │   │   (Android)  │
│ live/public  │   │              │   │             │
└─────────────┘   └──────┬───────┘   └─────────────┘
                         │
              ┌──────────▼──────────┐
              │  Supabase (生产)     │
              │  PGlite (本地开发)   │
              │  RLS + RPC 数据隔离  │
              └─────────────────────┘
```

**同步机制**（`sync/client.js`）：IndexedDB 持久化 outbox + 乐观并发 + 冲突副本 + 增量拉取。浏览器与 App 共用同一套 wire format，实现「离线编辑、联网同步、冲突不丢数据」。

## 技术栈

- **Web**：Next.js 15.5.29（静态导出）、React 19.1.10
- **同步服务**：Next.js API Routes、Zod 4.6.7 输入校验、@electric-sql/pglite 0.6.3
- **App**：Vue 3.5、Vite 6、Capacitor 7.6、three.js 0.160（3D 轨迹）
- **认证**：Supabase Auth（邮箱密码，RLS 行级隔离，scrypt 加盐）

## 项目目录

```
zenith-repo/
├── live/public/          # Web 静态站（Next 导出产物 + 增量功能）
│   ├── atlas-v3.js        # 路线库/详情/行程草稿/预算三档（核心脚本）
│   ├── routes-v3.json     # 388 条真实路线数据
│   ├── commerce/          # 真实商品/服务目录（catalog.json）
│   ├── shop.html          # 商城页
│   ├── sync-ui.js         # 行程草稿→同步账号桥接（迭代A）
│   ├── gear-commerce.js   # 装备→真实商品（迭代B）
│   ├── destination-services.js  # 目的地服务（迭代C，按区域匹配）
│   ├── topbar-plus.js     # 右上角功能栏 + AI 助手入口（迭代04）
│   ├── track.js           # 商业事件追踪：点击/详情/曝光（→ /api/click，离线降级）
│   ├── admin/clicks.html  # 商业运营后台 · 商业转化看板（迭代09/11）
│   └── commerce/catalog.json    # 56 官方商品 + 16 淘宝品类入口 + 26 服务（含汇率/图片/provenance）
├── sync/                  # 独立 Next.js 同步服务
│   ├── app/api/sync/route.js       # 同步 API（login/signup/pull/push）
│   ├── app/api/click/route.js      # 商业事件归因：点击/详情/曝光（匿名/幂等）
│   ├── app/api/click/stats/route.js # 点击聚合（只读）
│   ├── app/api/knowledge/{ask,search,library}/route.js  # 知识问答后端
│   ├── lib/knowledge/      # BM25 检索 + 抽取式回答（纯 JS）
│   ├── client.js           # 浏览器/App 共用同步客户端
│   ├── local-db.mjs        # 本地 PGlite 后端
│   ├── cloud.mjs           # 生产 Supabase 后端
│   └── schema.sql          # 数据表 + RLS + RPC（zenith_exchange/click/click_stats；含 affiliate_conversions 预留）
├── app/taozhiyaoyao-app/  # Vue3 + Capacitor App 工程
│   └── src/
│       ├── views/         # 43 个页面
│       ├── components/Sync.vue  # App 端同步 UI
│       ├── store/         # 状态（commerce/creds/green）
│       └── utils/pro.js   # 户外计算纯函数引擎
└── evidence/              # AI 协同证据链（13 组）
    ├── iteration-01-expedition/
    ├── iteration-02-gear-commerce/
    ├── iteration-03-destination-services/
    ├── iteration-04-topbar-ai/
    ├── iteration-05-sync-fix/
    ├── iteration-06-click-attribution/
    ├── iteration-07-knowledge-rag/
    ├── iteration-08-provenance-regions/
    ├── iteration-09-ops-dashboard/
    ├── iteration-10-production-hardening/
    ├── iteration-11-commerce-conversion/
    ├── iteration-12-commerce-expansion/
    ├── iteration-13/              # V2.4 上线前审计与回归结果
    └── raw-conversation/          # 原始开发会话脱敏逐轮记录（2 个会话 / 5 个 md）
```

## 本地运行（10 分钟极速复现）

**前提**：Node.js 22 或 24、npm、网络。

```bash
# 1. 进入同步服务目录，安装依赖并构建
cd sync
npm ci
NEXT_TELEMETRY_DISABLED=1 npx next build

# 2. 启动本地三端服务（3905 API / 3906 Web / 3907 App）
node local.mjs

# 3. 浏览器打开
open http://127.0.0.1:3906/            # Web 首页
open http://127.0.0.1:3906/plan.html?route=yose-valley-loop  # 行程草稿（含规划/装备/服务效果）
open http://127.0.0.1:3907/#/sync      # App 端同步页
open http://127.0.0.1:3906/admin/clicks.html  # 商业运营后台（点击归因看板）
```

> ⚠️ 在 WorkBuddy 沙箱内构建需加 `env -u NODE_OPTIONS` 去掉文件系统 shim。

## 环境配置

生产环境需要 Supabase 项目，在 `sync/` 下执行 `schema.sql` 建表，并设置：

```bash
NEXT_PUBLIC_SUPABASE_URL=...        # Supabase 项目 URL（公开地址，非敏感）
NEXT_PUBLIC_SUPABASE_ANON_KEY=...   # 匿名 key（可公开，仅限 RLS 内操作）
SUPABASE_SERVICE_ROLE_KEY=...       # 仅后端使用，绝不进前端（敏感）
SYNC_ORIGINS=...                    # 允许的客户端来源，逗号分隔
ZENITH_LOCAL_DIR=                   # 填路径→走 PGlite 本地库（开发）；生产必须留空→走 Supabase
ZENITH_ADMIN_TOKEN=...              # 运营看板令牌（/api/click/stats 的 X-Admin-Token；生产必填）
```

> 说明：`NEXT_PUBLIC_*` 前缀的变量会被打包进前端，仅用于**非敏感**的公开地址（Supabase URL / anon key）。
> `SUPABASE_SERVICE_ROLE_KEY` 与 `ZENITH_ADMIN_TOKEN` 属于敏感值，**绝不能**加 `NEXT_PUBLIC_` 前缀。

**敏感信息绝不提交到公开仓库**。参见 `.gitignore`（已排除 `.env`、`node_modules`、本地库）。

## 部署方式

1. 生产接入需在 Supabase 审阅并执行 `schema.sql`，启用邮箱认证。
2. 部署 `sync/`（Next.js 服务），将 `/api/sync` 转发给它，静态网页以 `live/public`（或构建产物 `sync/web`）为根目录。
3. 独立域名或原生 App 构建前，设置 `VITE_ZENITH_API` 为完整 HTTPS 同步接口地址。

## 团队信息

| 项 | 内容 |
|---|---|
| 团队构成 | 个人开发者（独立开发）：产品与需求定义、AI 协同开发、测试验收、数据核实与文档 |
| 协作方式 | 开发者负责意图约束与验收，对话式编码 AI 负责代码生成 / 修改 / Bug 定位（过程证据见 `docs/AI协同开发证据链.md`） |
| 联系方式 | 参赛报名信息为准 |

## 测试账号说明

本项目**不预置任何测试账号**（避免公开仓库泄露凭据），评审可按以下方式自行创建：

1. 本地启动 `node local.mjs` 后打开 `http://127.0.0.1:3906/register.html`（或 `login.html`），使用任意邮箱 + ≥10 位密码注册；
2. 登录后进入 `plan.html?route=hk617` 保存行程草稿并点「同步到账号」，在 `http://127.0.0.1:3907/#/sync` 用同一账号登录即可看到行程；
3. 商业看板 `http://127.0.0.1:3906/admin/clicks.html`：本地开发未配置 `ZENITH_ADMIN_TOKEN` 时仅允许 localhost 访问；若已配置令牌，在页面输入框中填写该令牌即可（存 `sessionStorage`，不落盘）。

## 测试

```bash
cd sync
node data-check.mjs   # 数据与镜像一致性核对（无需启动服务）
node test.mjs         # 端到端同步测试（需先启动 local.mjs）
node smoke.mjs        # 冒烟测试
```

覆盖：数据核对（388 路线 / 160 轨迹 / 56 商品 + 16 渠道 + 26 服务 / 镜像字节一致）；端到端同步（Web↔App 跨端、断网重开、并发冲突、中断重放、越权隔离、删除冲突、全类型登出 7 项）；冒烟（离线保存 / 重开 / 增量同步）。

## 常见问题（FAQ）

| 问题 | 原因与解决方法 |
|---|---|
| `npx next build` 报 `EEXIST …/.next/server/pages` | 仅出现在 WorkBuddy 等注入 fs shim 的沙箱环境；执行 `env -u NODE_OPTIONS npx next build` 即可 |
| 打开页面 404 / 样式缺失 | 确认从 `node local.mjs` 输出的 `http://127.0.0.1:3906/` 访问（不要直接双击本地 HTML）；若修改了 `live/public`，在 `sync/` 下运行 `env -u NODE_OPTIONS node build-clients.mjs --web-only` 同步镜像 |
| 3D 轨迹不可见 | 检查浏览器是否支持 WebGL；不支持时页面会自动降级为 2D 幕帘。若开发机为软件渲染，确认画布尺寸非 0（已用 rAF + ResizeObserver 处理布局时序） |
| 问答接口返回无依据 / 报错 | 问答由同源 `/api/knowledge/*` 提供；请确保通过 `local.mjs`（3906）访问而非纯静态文件服务器 |
| 看板 403 | 未携带或令牌错误；本地未配置 `ZENITH_ADMIN_TOKEN` 时需从 `127.0.0.1/localhost` 访问，生产环境必须配置令牌并输入正确令牌 |
| 外链打不开 | 官方页面可能改版或受网络影响；目录内标注了核实日期，失效链接可按 `data-check.mjs` 与人工复核流程更新 |
| 手机 / 移动端显示异常 | 已按 390×844 视口验证 24 页无横向溢出；如遇旧缓存请强制刷新（Shift + Reload），或清除 `localStorage('zenith-theme')` 后重试 |
| 生产环境一直走本地 PGlite | 生产必须将 `ZENITH_LOCAL_DIR` 留空，并正确配置 `NEXT_PUBLIC_SUPABASE_URL` 等变量 |
| `test.mjs` 全部失败 | 需先启动 `node local.mjs`（3905 / 3906 / 3907 三端），再在另一终端执行 |

## 技术文档与演示

- 项目书：`docs/项目书.md` / `docs/项目书.pdf`
- 商业落地说明：`docs/商业落地说明.md` / `docs/商业落地说明.pdf`
- 技术文档：`docs/技术文档.md` / `docs/技术文档.pdf`
- 作品介绍：`docs/作品介绍.md` / `docs/作品介绍.pdf`
- AI 协同开发证据链：`docs/AI协同开发证据链.md`、`evidence/`（13 组迭代：prompt / 方案 / bug 修复 / 测试 / 截图；`evidence/raw-conversation/` 为原始会话脱敏逐轮记录）
- 参赛提交核对清单：`docs/参赛提交核对清单.md`
- 演示视频脚本：`docs/演示视频脚本.md`
- 部署与验收清单：`docs/部署与验收清单.md`
- 联盟营销渠道研究：`docs/联盟营销渠道研究.md`
- 商业转化数据字典：`docs/商业转化数据字典.md`
- 运营后台使用说明：`docs/运营后台使用说明.md`
- 文档配图与 PDF 生成脚本：`docs/tools/build_diagrams.py`、`docs/tools/md2pdf.py`
