# 迭代 12 · 商业模块扩容与统一功能栏（AI 协同证据）

## 1. 目标与本轮指令

用户要求：① 所有功能统一收束到左侧，按参考的 Seller Center 图标栏布局设计；② 商品数量太少；③ 价格全部换算为人民币；④ 食宿预订太少且缺图片；⑤ 可外接国内淘宝，佣金跑不通先搁置，重点填充商业模块、真实拥有丰富的购买品类；⑥ 删除冗长的安全声明与技术声明小字；⑦ 先做高技术力任务，完成后提醒切换模型。

硬约束沿用全程纪律：不伪造商品、价格、图片、成交、佣金、合作；不虚构测试通过；分模块 Git 提交。

## 2. 数据来源与核实方式（全部真实）

| 数据 | 来源 | 核实方式 |
|---|---|---|
| 新增 40 件 Black Diamond 商品 | `blackdiamondequipment.com/products.json?limit=13&page=1..4`（官方 Shopify 公开端点） | 逐条取 handle / title / product_type / variants[0].price / available / images[0].src；40/40 图片 URL 实测 200 且 content-type 为图片；抽样用 `/products/mojo-chalk-bag-access-fund.js` 复核 price=2395 分、available=true、图片一致 |
| 16 个淘宝品类入口 | `s.taobao.com/search?q=<品类>` | 16/16 返回 200 且为淘宝 PC 搜索页壳；仅作跳转渠道，不抓取平台商品数据 |
| 12 项新增营地/住宿 | `recreation.gov/camping/campgrounds/<id>`、`travelyosemite.com/stay/<slug>` | 逐页 200 + 官方 `<title>`；19 个官方图片 URL 验证为真实图片（Recreation.gov CDN 返回 WebP，`file` 确认 700×525；TravelYosemite og:image 正常） |
| 汇率 1 USD = 6.711881 CNY | `open.er-api.com/v6/latest/USD`（provider: exchangerate-api.com） | 更新时间 2026-12-17T00:02:32Z，写入 catalog.fx；人民币金额按此确定性折算 |

所有新增条目 `provenance = REAL`，`source` / `source_label` / `updated_at` 可回溯；图片字段附 `image_source` / `image_note` / `image_license`，渠道条目明确「同类装备示意图，非淘宝商品实物图」。

## 3. 改动清单

| 文件 | 改动 |
|---|---|
| `live/public/commerce/catalog.json`、`sync/web/commerce/catalog.json` | 商品 16 → 72（56 官方具体商品 + 16 淘宝品类入口）；服务 14 → 26；20 项服务补官方实景图；新增 `fx`、`display_currency`、`marketplace_status`、`price_cny`、`price_range_cny`、`entry_type`、`image_*` 字段；区域名规范为「中国台湾/中国香港/中国内地」 |
| `live/public/shop.html`、`sync/web/shop.html` | 三标签页（户外装备 56 / 国内购买·淘宝 16 / 住宿与户外服务 26）；¥ 主价 + `≈ $x USD` 副标；渠道卡「平台实时价」、示意图标注、无伪造价格；详情弹窗区分渠道与官方商品；筛选/排序对 null 价安全；删除图例/长声明/口径小字 |
| `gear-commerce.js`、`destination-services.js`（含镜像） | 装备卡改人民币参考价；服务卡新增官方图片、人民币价格口径；路线区域名归一化以匹配新 region |
| `admin/clicks.html`（含镜像） | 目录状态新增「国内购买渠道」「展示币种/汇率」；顶部说明精简 |
| `zenith-rail.js`（新建，含镜像） | 统一左侧功能栏 18 入口 / 5 分组；图标栏 76px、可展开 206px、当前页高亮、移动端底部条；内含声明小字清理器与 React 水合自愈 |
| 全部 19 个 HTML + `sync/web` 镜像 | 注入 `zenith-rail.js` |
| `topbar-plus.js`（含镜像） | AI 向导副标题去掉免责尾注；风格与功能栏共存（浮层左偏移跟随栏宽） |
| `_headers`、`sync/local.mjs`、`sync/web/_headers` | CSP `img-src` 增加 `cdn.recreation.gov`、`www.travelyosemite.com` |

`sync/web` 为构建产物镜像，所有改动同步 cp；点击接口的 `getCatalogKind()` 从 `web/commerce/catalog.json` 构建白名单，重启本地服务后新 ref_id 可写入。

## 4. 测试结果（真实执行）

- `next build`：成功，6 条 API 路由
- 综合验证 `/tmp/zn_verify.mjs`：**66/66 PASS**
  - A 目录数据 15 项（56/16/26 计数、图片、人民币价、渠道无伪造价格、汇率、id 唯一、无联盟参数、区域规范）
  - B 商城页 24 项（三标签、首屏 56 卡、¥ 主价、渠道 16 卡与示意图标注、平台实时价、详情弹窗、服务 26 卡 20 图、无 JS 错误）
  - C 左侧功能栏 10 项（18 入口、5 分组、高亮、展开、body 让位）
  - D 声明清理 6 项（P3 免责块、Open-Meteo 商用条款、GPX 技术声明、footer 尾注已移除；主功能保留）
  - E 运营看板 5 项（商品 72 · 服务 26、淘宝渠道、汇率字段）
  - F 点击接口 6 项（淘宝渠道 / 新增官方商品 / 新增服务可写入，未知 ref_id 400，聚合可用，幂等）
- `test.mjs`：7 PASS；`smoke.mjs`：PASS
- 本地服务 HTTP：3905/3906/3907 页面与 API 200，CSP 新白名单生效

## 5. 本轮新踩的坑

1. **删掉说明区后空节点报错**：商城页原 `zs-notes` 区块里有 `#zs-snap-inline`，整段删除后 `fetch` 成功回调仍给它赋 `textContent`，抛 `Cannot set properties of null`，页面显示「目录加载失败」。→ 改为 `if ($('zs-snap-inline')) ...` 空值守卫。
2. **声明清理器不处理「新增节点自身」**：`scrub(root)` 只查 `root.querySelectorAll(...)`，MutationObserver 传入的节点若本身就是 `role="note"` 声明块，会被漏掉。→ 把 root 自身并入待检查列表。
3. **React 水合会移除注入的功能栏**：Next 静态导出页 hydration（Minified React error #418）重建自身 DOM，连带删掉注入的 `<nav id="zn-rail">`。→ `ensureRail()` + MutationObserver 检测缺失后重建（与 topbar-plus.js 的自愈思路一致）。
4. **jsdom 的 `body.textContent` 包含 `<script>` 里的 RSC payload**：用整段文本断言「声明已移除」会误判（payload 里还有原文）。→ 测试改为剔除 `script/style/noscript/template` 后的可见文本；并给 jsdom 补 `Response/TextEncoder/ReadableStream/matchMedia` polyfill。
5. **本地服务重启方式**：Bash 里 `&` 起的进程在命令结束即被回收；必须用后台任务方式启动（`run_in_background`），否则后续 curl 502。

## 6. BLOCKED / UNVERIFIED / 未完成

- **联盟佣金链路：本轮搁置**（用户明确「佣金无法跑通就暂且先搁置」）。`affiliate_status.connected` 仍为 `false`，`affiliate_conversions` 仍为空表；淘宝链接不含任何联盟参数，不产生佣金。
- **生产部署 / 真实 Supabase 验证**：BLOCKED（无 Supabase URL/keys、域名、服务器）。
- **淘宝搜索结果的商品与价格**：不抓取、不缓存、不展示，以平台实时页面为准；未做站内跳转后的回流统计。
- **UNVERIFIED**：真实浏览器 IntersectionObserver 曝光路径（jsdom 无该 API）、16 个淘宝入口在用户浏览器/登录态下的实际渲染、Recreation.gov CDN 图片在部分网络下的可达性。
- 6 项中国区域信息门户类服务仍无直接可引用的官方实景图，卡片使用品类占位图（已如实标注）。
- 佣金、GMV、结算、退款金额等字段依旧不展示、不伪造。

## 7. Git 提交（分模块）

1. `feat(catalog)`：目录扩充、人民币汇率字段、CSP 图片白名单
2. `feat(shop)`：商城三标签/人民币展示/服务图片/看板新字段
3. `feat(shell)`：统一左侧功能栏、声明小字清理、全站注入
4. `docs(evidence)`：README / 技术文档 / 数据字典 / 后台说明同步 + 本证据
