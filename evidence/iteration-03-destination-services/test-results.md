# 迭代 C 测试结果

测试时间：2026-12-16
环境：本地同步服务 3906 端口

## 流程三：查看路线 → 查看附近服务 → 打开住宿/营地信息 → 跳转第三方预订平台

| 步骤 | 结果 | 证据 |
|---|---|---|
| 美国路线 `yose-valley-loop` 详情页 | 展示「目的地服务」区块，7 个服务卡片 | `zs-dest-services` + 7 卡 |
| 服务类型 | 营地×2、住宿×1、向导×4（含装备租赁） | Recreation.gov / TravelYosemite.com |
| 外链指向 | 全部指向官方页面，`target=_blank rel=noopener noreferrer` | 7 href 核验 |
| 来源标记 | 「官方平台 · 外部预订」，标注 2026-12-16 快照 | 内文核验 |
| 香港路线 `hk617` 详情页 | 显示「该区域暂未接入已核实的官方目的地服务」 | 不硬塞不匹配服务 |
| 点击记录 | localStorage 记录 `{id,from:"destination",at}`，不冒充成交 | clicks 数组核验 |

## 异常用例

| 用例 | 结果 |
|---|---|
| 非美国区域路线 | 显示"暂未接入"提示，不虚假关联 |
| 服务目录缺失 | 显示"服务目录暂不可用"，降级不报错 |

## 关键边界（如实标注）

当前服务目录 7 个服务全部来自美国优胜美地官方平台（Recreation.gov / TravelYosemite.com），
路线库 388 条中仅 1 条美国路线（`yose-valley-loop`）。因此目的地服务入口仅对该路线展示真实服务，
其余区域路线如实标注"暂未接入"，不硬塞不匹配服务（避免虚假关联，符合纪律第 12 条精神）。

## 新增文件

- `live/public/destination-services.js`（按区域匹配的真实目的地服务，零侵入 atlas-v3）
- 修改 `plan.html`、`routes.html` 注入 `destination-services.js`
