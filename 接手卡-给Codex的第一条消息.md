# ZENITH 接手卡 · 发给另一台电脑 Codex 的第一条消息

> 把下面这份内容直接作为给 Codex 的第一条消息。完整版见包内 `HANDOFF-转接说明.md`。以源码为准，不要只信文档。

---

## 一句话
ZENITH（山外山）= 户外路线 + 行程规划 + 装备导购的 Web 站（主）+ Next API + Vue/Capacitor App（次）。已完成商业转化闭环与 160 条真实 3D 轨迹。联盟变现、生产部署因缺负责人凭证处于 **BLOCKED，不得伪造**。

## 四条铁律（违反会毁项目）
1. **真实不伪造**：不做假商品/价格/成交/订单/佣金/联盟/测试通过/部署成功。个人主体要参赛，造假会被抓。
2. **三层数据互不混算**：① 站内行为 `clicks`（曝光/详情/点击）② 联盟平台数据（未接入）③ 实际结算数据（未接入）。点击 ≠ 成交，曝光 ≠ 点击。
3. **Web 优先、低算力低成本**：不引入 Redis/MQ/K8s/重型 3D；3D 用 Canvas2D 纯函数幕帘（已实现）。
4. **遇需凭证/授权立即停并标 BLOCKED**：Supabase keys、域名、服务器、联盟账号与跟踪链接、税表/收款信息。

## 当前基线
- Git HEAD `0858c69`（34 提交），工作区干净，分支 `main`。
- 交付包在 `outputs/`：完整项目 ZIP（1110 文件）+ Git bundle + 清单（含 sha256）。
- 已完成迭代 08→12 + UI 审计修复 + 侧栏/主题/3D，12 组证据链在 `evidence/`。

## 目录真相（最重要）
- `live/public/` = Web 静态站**源码真相**（所有页面/JS/数据）。
- `sync/web/` = 它的构建镜像，**本地 3906 服务的是 `sync/web/`，不是 `live/public/`**。改 `live/public/` 必须 `cp` 到 `sync/web/`。
- `sync/` = Next.js API + PGlite；`sync/schema.sql` = 表/RLS/RPC 唯一真相。
- `app/taozhiyaoyao-app/` = Vue3/Capacitor App（Web 版 3D 幕帘的来源）。

## 接手第一步
1. 读 `HANDOFF-转接说明.md` → `README.md` → `evidence/final-handoff/UI交互审计与开发欠缺简报.md`。
2. `git log --oneline -10` + `git status` 确认基线。
3. 起本地服务，真浏览器看 `http://127.0.0.1:3906/shop.html` 与 `routes.html?route=hk617`。

## 命令（本机实测）
```bash
cd "source/work 2/sync"
NODE_ENV=production <node24> local.mjs              # 3905 API / 3906 Web / 3907 Mobile
NODE_OPTIONS= <node24> node_modules/next/dist/bin/next build
NODE_OPTIONS= <node24> test.mjs && NODE_OPTIONS= <node24> smoke.mjs
```
`<node24>` = `/Users/mac/.workbuddy/binaries/node/versions/24.14.0/bin/node`（换机器后改为本机 node）。本地服务用后台任务方式启动，别用 `&`（命令结束即被回收）。

## 已完成
商业目录（56 官方商品 / 16 淘宝入口 / 26 服务）+ 人民币口径与汇率披露；曝光/详情/点击埋点与转化看板；统一左侧栏（17 入口 / 白底跟随主题 / 三态实时跟随）+ 右下悬浮 AI 按钮；160 条真实轨迹 3D 幕帘（香港 135 官方 GPX / 台湾 23 / 内地 2）；声明小字清理器。

## BLOCKED（别误标完成）
- **联盟真实接入**：需负责人本人注册 AvantLink→Black Diamond / Decathlon US，提交身份/税表/收款，获批后拿跟踪链接。现外链无联盟参数、不产生佣金。
- **生产部署 / Supabase**：需 URL + anon/service_role key + 域名 + 服务器 + `ZENITH_ADMIN_TOKEN`；目前只做过 PGlite 本地验证，未做真实 Supabase RPC/RLS 验证。
- **轨迹不全**：台湾 229 条仅补 23 条海拔（Open-Meteo 限流已停）；南太行等国内路线无 GPX（六只脚 468 反爬，未绕过，需用户提供导出文件）。
- **UNVERIFIED**：真机 App 3D 效果、部分网络 CDN 图片可达性、"路线页重复"（真浏览器确认侧栏无 DOM 结构级重复，疑为顶部导航 + 底部侧栏两套并存，见 HANDOFF 第 4 节）。

## 可自主推进（按序）
1. 确认"路线页重复"具体所指；若是两套导航并存，在 `topbar-plus.js` 加"存在 `#zn-rail` 时跳过顶部导航"守卫。
2. 台湾剩余 206 条轨迹：低并发 + 长延迟分批补海拔。
3. 6 项中国区服务补官方合规图；弹窗焦点陷阱（可访问性）。

## 别碰
联盟参数拼接、假订单/假佣金、生产密钥入源码、未经确认推送远程。

## 必踩坑（精简）
- `sync/web` 是镜像：改 `live/public` 不同步 → 浏览器看不到。
- React 水合清空 `document.body`：注入脚本放 `<head>` 或带 MutationObserver 自愈。
- 3D 动态 import 用绝对路径 `import('/route-curtain.js')`。
- 打包中文路径用 Python `zipfile`（UTF-8 flag），别用 macOS 自带 zip（CP437 乱码）。
- zsh 未加引号的 `--flag=*` 会当 glob 展开导致整条命令中止；带 `*` 参数一律加引号。
- 构建必须 `NODE_OPTIONS=` 清空 shim，用原生 node；PGlite schema.sql 每次启动重跑，必须幂等。
