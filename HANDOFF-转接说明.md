# ZENITH（山外山）项目转接说明 · 给接手的 Codex

> 生成时间：2026-12-17 · 基线 Git HEAD：见下方「当前状态」· 交接人：张耀宇（个人开发者，山西阳泉）
> **接手第一步：读本文件 → 读 `README.md` → 读 `evidence/final-handoff/UI交互审计与开发欠缺简报.md` → 检查 `git log --oneline -8` 与 `git status`。以实际源码为准，不要只信文档结论。**

---

## 0. 一句话现状

ZENITH 是一个「户外路线 + 行程规划 + 装备推荐 + 商业化导购」的 Web 静态站（主）+ Next.js API 服务 + Vue3/Capacitor App（次）。Web 已完成商业转化闭环与 160 条真实轨迹的 3D 幕帘展示；**联盟变现、生产部署因缺负责人凭证处于 BLOCKED，不得伪造**。

---

## 1. 铁律（违反会毁掉整个项目）

1. **真实、不伪造**：不得伪造商品/价格/图片/成交/订单/佣金/收入/AI 输出/联盟合作/测试通过/生产部署成功。用户是个人主体、要参赛，造假会被抓。
2. **三层数据口径互不混算**：① 站内行为（`zenith_sync.clicks`：曝光/详情/点击）② 联盟平台数据（未接入）③ 实际结算数据（未接入）。**点击 ≠ 成交，曝光 ≠ 点击**。看板不得显示预测收入为实际收入。
3. **Web 优先、低算力低成本**：不引入 Redis/MQ/K8s/重型 3D 引擎；3D 用 Canvas2D 纯函数幕帘（已实现）。
4. **Git 纪律**：每模块独立提交、附真实 AI 协同证据（`evidence/iteration-XX/`），不一次性提交全部，不推送远程（未经确认）。
5. **遇需负责人凭证/授权的事立即停止并标 BLOCKED**：Supabase keys、域名、服务器、联盟账号与跟踪链接、税表/收款信息。
6. **不要绕过反爬**（六只脚 468、部分站点 429 就停，改走官方开放数据或如实标注）。

---

## 2. 目录结构与职责

```
work 2/
├── live/public/          # Web 静态站【源码真相】——所有页面/JS/数据在这里
│   ├── index.html + 各 *.html   # 页面（部分是 Next 静态导出，body 会被 React 水合重建）
│   ├── zenith-rail.js           # 左侧统一功能栏（17 入口/白底跟随主题/自愈/声明清理）
│   ├── topbar-plus.js           # 右上功能栏 + 右下角「ZENITH 探险向导」浮动按钮
│   ├── shop.html                # 商城（三标签：56官方/16淘宝/26服务）
│   ├── routes.html              # 路线库+详情（3D 轨迹在此）
│   ├── route-track3d.js         # 【新】3D 轨迹挂载器（fetch 轨迹库+渲染+里程滑块+自愈）
│   ├── route-curtain.js         # 【新】Canvas2D 幕帘渲染器（从 App 版移植的纯函数 ES module）
│   ├── routes-tracks.json       # 【新】160 条真实轨迹（香港135/台湾23/内地2）
│   ├── routes-v3.json           # 388 条路线档案（台湾229/香港135/内地23/美国1）
│   ├── commerce/catalog.json    # 商品服务目录（56官方商品+16淘宝入口+26服务，汇率 fx）
│   ├── track.js / gear-commerce.js / destination-services.js  # 商业埋点/装备卡/服务卡
│   ├── admin/clicks.html        # 商业转化看板
│   └── _next/                   # Next 静态导出产物（含主题 CSS）
├── sync/                 # Next.js API + PGlite 同步服务
│   ├── local.mjs                # 本地启动（3905 API / 3906 web / 3907 mobile）
│   ├── schema.sql               # 表/RLS/RPC 唯一真相（clicks.event_type / affiliate_conversions / zenith_click_stats）
│   ├── app/api/click/route.js   # 商业事件写入（ref_id 白名单/2KB/限流/幂等）
│   ├── app/api/click/stats/route.js  # 聚合（鉴权 fail-closed）
│   ├── web/                     # 【重要】静态站镜像：3906 服务的是这里，不是 live/public！
│   └── test.mjs / smoke.mjs     # 回归测试
├── app/taozhiyaoyao-app/ # Vue3/Capacitor App（3D 原型来源）
│   ├── src/three/track3d.js     # Three.js 立体幕帘（Web 未用，需要时可移植）
│   ├── src/utils/track3d.js     # Canvas2D 幕帘【Web 版 route-curtain.js 的来源】
│   ├── src/data/tracks.js       # 真实 GPX 库：五台山400点/济源260点
│   └── src/components/ElevationProfile.vue  # 2D 海拔剖面
├── docs/                 # 部署手册/回滚手册/数据字典/技术文档/联盟研究等
├── evidence/             # 12 组迭代证据 + final-handoff/UI审计简报
└── HANDOFF-转接说明.md   # 本文件
```

**关键陷阱**：`sync/web/` 是 `live/public/` 的构建镜像。**3906 服务的是 `sync/web/`**。改了 `live/public/` 必须 `cp` 到 `sync/web/`，否则浏览器看不到。

---

## 3. 本轮刚完成（2026-12-17 最后一轮，尚未提交时需先提交）

1. **左侧栏照抄 Seller Center 设计**：`zenith-rail.js` 重写 CSS —— 白底（深色主题变深）、214px 图标+文字、当前项浅灰底青字、分组分隔线、可折叠、跟随 `html[data-theme]`；AI 助手项已移除（保留右下浮动按钮）。
2. **悬浮按钮移到右下角**：`topbar-plus.js` + `zenith-rail.js` 的 `.zn-guide` 定位改为 `right:24px;bottom:24px`。
3. **主题三态修正**：补 `matchMedia('(prefers-color-scheme: dark)')` 监听，system 模式实时跟随系统（原来只在加载时判定一次，用户感觉"三选项只有两效果"）。
4. **3D 轨迹落地 Web**：新增 `route-curtain.js`（App 版纯函数移植为 ES module）+ `route-track3d.js`（挂载/渲染/里程滑块/自愈）；路线详情页 `?route=<id>` 插入 3D 幕帘卡片。真实浏览器验证：hk617 canvas 755px、0.0/9.8km、滑块 4.9/9.8km 正常。
5. **160 条真实轨迹库** `routes-tracks.json`：香港 135 条官方 GPX（渔护署）+ 台湾 23 条（官方经纬度 + Open-Meteo 真实海拔）+ 内地 2 条（用户真实 GPX：五台山 400 点/济源 260 点）。每条降采样 ≤120 点，466KB。
6. 冗余小字清理器在 `zenith-rail.js`（DISCLAIMER 正则 + MutationObserver 自愈）持续生效。

---

## 4. BLOCKED / UNVERIFIED（接手后不要误标为完成）

- **联盟真实接入**：BLOCKED。`affiliate_status.connected=false`，`affiliate_conversions` 空表无写入。需负责人本人注册（AvantLink→Black Diamond / Decathlon US）、提交身份/税表/收款、获批后拿跟踪链接才能改外链。**现在所有外链无联盟参数、不产生佣金。**
- **生产部署 / Phase 5 验收**：BLOCKED。需 Supabase URL+anon/service_role key、域名、服务器/托管账号、`ZENITH_ADMIN_TOKEN`。手册在 `docs/生产环境部署手册.md`。
- **真实 Supabase 上 RPC/RLS 验证**：BLOCKED（只做过 PGlite 本地验证）。
- **台湾 229 条轨迹只补齐了 23 条**：Open-Meteo 批量海拔 API 并发限流严重（206 条补跑成功率极低已停）。如需补齐，降并发+长延迟分批跑 `routes-v3.json` 台湾条目的 `lines` 经纬度。
- **南太行等国内经典路线无 GPX**：六只脚有真实轨迹页但 468 反爬拦截，未绕过；需用户提供导出的 GPX 文件才能接入。
- **UNVERIFIED**：真机 App 3D 效果、部分网络下 CDN 图片可达性。
- **「路线页重复出现」排查线索（2026-12-17 真浏览器复核）**：`routes.html` 的 DOM 中侧栏仅 1 个根节点（`nav#zn-rail`，17 个入口，class 计数正常），**没有 DOM 结构级重复**，路线列表也只有 12 条且无重复卡片。但页面同时存在两套导航：顶部一排 `ZENITH / 找路线 / 做计划 / 查知识 / 商城 / AI 助手`（由 `topbar-plus.js` 注入静态页头部）+ 底部完整侧栏（`zenith-rail.js`）。用户截图所称「重复」很可能是这两套导航在视觉上并存，而非同一元素渲染两次。接手后先向用户确认指的是哪一种；若确认是导航并存，可在已注入侧栏的页面隐藏顶部导航条（`topbar-plus.js` 的 `makeAiButton`/头部注入逻辑需加「存在 #zn-rail 时跳过」守卫）。**本次仅记录线索，未改动任何代码/未修 bug。**

---

## 5. 环境与命令（本机实测）

```bash
# 项目根
cd "/Users/mac/WorkBuddy/2026-12-16-19-40-27/source/work 2"

# 本地启动（后台任务方式，勿用 & —— 命令结束会被回收）
cd sync && NODE_ENV=production /Users/mac/.workbuddy/binaries/node/versions/24.14.0/bin/node local.mjs
# → 3905 API / 3906 Web(服务 sync/web/) / 3907 Mobile

# 构建（必须 NODE_OPTIONS= 清空 + 原生 node）
cd sync && NODE_OPTIONS= /Users/mac/.workbuddy/binaries/node/versions/24.14.0/bin/node node_modules/next/dist/bin/next build

# 回归
cd sync && NODE_OPTIONS= /Users/mac/.workbuddy/binaries/node/versions/24.14.0/bin/node test.mjs
cd sync && NODE_OPTIONS= /Users/mac/.workbuddy/binaries/node/versions/24.14.0/bin/node smoke.mjs

# 停服务
pkill -f local.mjs
```

**Python**：`/Users/mac/.workbuddy/binaries/python/versions/3.13.12/bin/python3`（中文路径打包/数据处理用）
**Node**：`/Users/mac/.workbuddy/binaries/node/versions/24.14.0/bin/node`
**浏览器验证**：`agent-browser` CLI（真实 Chromium；`open`/`eval`/`snapshot -i`/`click`/`close`）。jsdom 测试无法替代真浏览器——React 水合、动画、动态 import 都只有真实浏览器能验证。

---

## 6. 必踩的坑（血泪总结，别重犯）

1. **`sync/web` 是镜像**：改 `live/public` 不 cp 到 `sync/web` → 浏览器看不到更新。
2. **React 水合清空 `document.body`**：Next 静态导出页（首页/routes/plan/ask）的注入脚本必须放 `<head>` 或带 MutationObserver 自愈，否则脚本标签被冲掉。
3. **动态 import 在普通 script 里用相对路径会失败**：必须 `import('/route-curtain.js')` 绝对路径。
4. **Atlas 异步渲染会重写 `#app.innerHTML`**：注入的 3D 卡片会被冲掉，需 MutationObserver 检测缺失后重建。
5. ** 打包中文路径**：用 Python `zipfile`（UTF-8 flag），别用 macOS 自带 zip（中文目录名 CP437 乱码）。
6. **`NODE_ENV` 在 local.mjs 恒为 production**：鉴权判据用 `ZENITH_LOCAL_DIR` 而非 NODE_ENV。
7. **PGlite 无 anon/authenticated 角色**：RLS 的 revoke/grant 必须包在 `if exists(pg_roles)` 条件里，schema.sql 每次启动重跑，必须幂等。
8. **`NO` / `Number(null)===0` 类坑**：高程判据用 `hasNum(v)` 显式判 null；`progressAt` 挡 null 否则凭空画绿点（详见 `gpx-3d-track-curtain` skill §8）。
9. **zsh 未加引号的 `--flag=*` 会当 glob 展开**导致整条命令中止；带 `*` 参数一律加引号。`sed -i ''` 在带空格路径下会失败，用 Python 替换。
10. **后台任务**：Bash `&` 起的进程命令结束即被回收，用 `run_in_background: true`；`pkill -f local.mjs` 后 task-notification 报 failed 是预期。

---

## 7. 接手建议的下一步优先级

1. **先确认基线**：`git log --oneline -8`、`git status`、本地起服务打开 `http://127.0.0.1:3906/shop.html` 与 `routes.html?route=hk617` 亲眼看。
2. **等负责人凭证**：Supabase/域名/服务器 → 部署；联盟账号 → 变现。这两件是产生真实收入的唯一路径，其他都是准备。
3. **可自主推进**：台湾剩余 206 条轨迹补齐（低并发分批）；6 项中国区服务补官方合规图；可访问性（弹窗焦点陷阱）；用户反馈的"路线页重复"复现与修复。
4. **不要碰**：联盟参数拼接、假订单、假佣金、生产密钥入源码、推送远程。

---

## 8. 当前 Git 状态与证据链

- 提交历史：`git log --oneline -12` 可见迭代 08→12、UI 审计修复（4 页功能栏缺失/HTML 结构/标题/角标）、本轮侧栏+主题+3D（提交时以实际 HEAD 为准）。
- 证据：`evidence/iteration-01..12/` + `evidence/final-handoff/UI交互审计与开发欠缺简报.md`。
- 用户偏好（重要）：**要结果不要流程框架**；中文回答；诚实标边界，拿不到的先跨历史工作区检索再下结论（历史工作区在 `/Users/mac/WorkBuddy/*/`）；不装第三方软件优先零安装方案。
