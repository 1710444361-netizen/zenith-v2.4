# 本机测量

仅比较两轮共有的 28 个地址，在 4 个并行 Chrome 页面中拦截外网，记录 navigation.domContentLoadedEventEnd，单位毫秒。机器负载与缓存随运行变化，不能据此推断线上提速。

| 宽度 | 基线中位数 | 基线最大值 | 复测中位数 | 复测最大值 |
|---|---|---|---|---|
| 1280 | 268 | 1873 | 150 | 373 |
| 390 | 149 | 722 | 143 | 291 |

| 资源 | 字节 |
|---|---|
| zenith-local.js | 1346950 |
| atlas-v3.js | 35366 |
| routes-v3.json | 908602 |
| routes-tracks.json | 466094 |
| commerce/catalog.json | 160290 |
| route-curtain.js | 17043 |

删除全 DOM 文本遍历、改用就绪事件挂载服务和装备，独立问答直接请求 API。数据仍是全量 JSON，部分导出页带较大的本地脚本。App 构建提示主包超过 500 kB 和 Onboarding 同时被动态及静态引用。长时内存、弱网首屏和真实设备帧率 NOT TESTED。
