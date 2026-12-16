# 迭代 B 测试结果

测试时间：2026-12-16
环境：本地同步服务 3906 端口，`plan.html?route=hk617`

## 流程二：创建 Expedition → 生成 Gear 清单 → 查看商品 → 跳转真实购买渠道

| 步骤 | 结果 | 证据 |
|---|---|---|
| 填写人数 2、天数 1 | 预算三档渲染（经济 ¥999 / 均衡 ¥2266 / 专业 ¥4455） | `#prices details` 3 项 |
| 真实商品渠道区块 | 8 类装备卡片渲染 | `zs-gear-commerce` 8 卡 |
| 经济型档商品 | 背包→NH500 Escape 32L $63、防雨/保温→Travel500 $135、睡袋→MT500 $80（官方缺货，如实标注）、储水→MH900 1L $29.99 | 内文核验 |
| 专业型档商品 | 头灯→Spot 400 $59.95、背包→Mission 55 $329.95 | 档位切换正确 |
| 无对应品类 | 头灯(经济)、炊具(经济)、头盔 如实标注"暂无真实商品" | 不编造 |
| 外链跳转 | 点击跳转到迪卡侬官方商品页（真实 `decathlon.com` 页面） | location 变为官方 URL |
| 点击记录 | localStorage 记录 `{id,from:"gear",at}`，不冒充成交 | clicks 数组核验 |

## 异常用例

| 用例 | 结果 |
|---|---|
| catalog.json 缺失（sync/web 未同步） | 已修复：复制 commerce 目录到 sync/web；显示"暂不可用"降级提示 |
| 无对应真实商品 | 显示"暂无已核实真实商品"，不编造 |

## 修复的 Bug

1. **sync/web 缺 commerce 目录**：`live/public/commerce/` 上轮新建后未同步到 `sync/web`
   （3906 服务的目录），导致 catalog.json 404、商品区块全空。修复：复制目录 + 补齐 shop.html。

## 新增文件

- `live/public/gear-commerce.js`（装备需求→真实商品映射，零侵入 atlas-v3）
- 修改 `plan.html`、`routes.html` 注入 `gear-commerce.js`
