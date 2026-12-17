# 迭代 08 — 数据可信度体系 + 目的地服务多区域扩展

## 目标
1. 给商城全部商品/服务加 `provenance` 数据可信度标记，前端展示来源角标与说明（REAL / DEMO / INFERRED / UNKNOWN）。
2. 目的地服务从「仅美国优胜美地 7 项」扩展到多区域，按路线 `region` 精确匹配，未覆盖区域如实标注、不跨区硬塞。

## 改动文件
| 文件 | 改动 |
|---|---|
| `live/public/commerce/catalog.json` | 16 商品 + 14 服务全部 `provenance:"REAL"`；服务加 `region`；新增 7 服务（台湾 2 / 香港 2 / 内地 2 / 美国 1）；顶层加 `provenance_policy`，`snapshot_at`→2026-12-17 |
| `live/public/shop.html` | CSS `.zs-prov/.zs-legend`；JS `PROV` 四态表 + `provBadge()` + `provSection()`；卡片角标、hero 图例、详情弹窗「数据可信度」行与说明、notes |
| `live/public/destination-services.js` | 卡片角标 `provenance · 官方外链`；区域匹配改为 `s.region === route.region`；未命中列出已覆盖区域 |
| `sync/web/*` | 上述文件镜像 cp |

## 新增目的地服务（全部 curl 验证 200）
| ref_id | 区域 | 平台 |
|---|---|---|
| `tw-hike-permit` | 台湾 | 臺灣登山申請一站式服務網 hike.taiwan.gov.tw |
| `tw-paiyun-lodge` | 台湾 | 排雲山莊（hike.taiwan.gov.tw 宿营地查询） |
| `hk-camping-sites` | 香港 | 渔农自然护理署指定露营地点（afcd.gov.hk） |
| `hk-hiking-trails` | 香港 | 郊野乐行 hiking.gov.hk |
| `cn-siguniang` | 内地 | 四姑娘山景区 sgns.cn |
| `cn-national-parks` | 内地 | 国家林业和草原局 forestry.gov.cn |
| `us-recreation-gov` | 美国 | Recreation.gov |

## 验证记录（jsdom 渲染真实 catalog + shop.html）
- 16/16 商品卡含「REAL · 官方外链」角标。
- 14 张服务卡，区域标签覆盖 `美国 · 官方平台` / `台湾 · 官方平台` / `香港 · 官方平台` / `内地 · 官方平台`。
- 服务页签计数 = 14；`catalog.json` services 按 region：美国 8、台湾 2、香港 2、内地 2。
- 新增 7 个 URL 全部 `curl -I` 返回 200。

## 必踩的坑
- `shop.html` 被外部 linter 注入大量 `data-page-node-id` 属性，Edit 工具报 "File has been modified since read" → 先重新 Read，再用 Python `str.replace` 定点替换（替换锚点选不含注入属性的文本），改完 `node --check` 校验内联脚本。
- 区域匹配不能沿用 `isUS ? show : hide` 的硬编码，必须按 `route.region` 全等匹配，否则会把美国服务错配给其他区域。

## 提交
- commit `67444c7`：`feat(commerce): 数据可信度 provenance 标注 + 目的地服务多区域扩展`
