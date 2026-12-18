# 验收测试记录

2026-12-18 · macOS arm64 · Node 24.22.3 · Next 15.5.29 · 本机 PGlite · Chrome 159.0.8154.59。测试使用临时账号和专用数据库。收集到的点击、曝光和资料均为测试行为。

|检查|结论|证据|
|---|---|---|
|Next 构建与 6 个接口|PASS|[next-build.txt](evidence/iteration-13/next-build.txt)|
|Vue/Vite 构建|PASS，有包体告警|[app-build.txt](evidence/iteration-13/app-build.txt)|
|跨端、离线、冲突、越权与删除|7 组 PASS|[test.result](evidence/iteration-13/test.result)|
|编译后同步冒烟|PASS|[smoke.result](evidence/iteration-13/smoke.result)|
|权限、幂等与本地数据库|4 组 PASS|[api.result](evidence/iteration-13/api.result)|
|数据模型和镜像|3 组 PASS|[data.result](evidence/iteration-13/data.result)|
|浏览器回归|105 次断言 PASS，含重复检查|[regression.txt](evidence/iteration-13/regression.txt)|
|页面巡检|58 地址 × 6 视口，348 次 PASS|[release.json](evidence/iteration-13/release.json)|
|Firefox|仅路线首屏截图可读|[Firefox](evidence/final-handoff/screenshots/firefox-routes.png)|
|独立 ESLint 与 TypeScript|NOT TESTED|sync 没有独立 lint 或 typecheck 脚本，构建内置步骤见日志|

初次构建用系统应用附带的 Node 无法加载 SWC；改用独立 Node 24.22.3 后通过。早期发现主题切换断言过早、参考坐标类型不一致、档案导出被拦截，修正后重跑。页面巡检阻止外部请求，检查 HTTP、页面异常、文档宽度和导航。可见控件清单不能替代逐个操作。独立交互测试允许商品外链，401、403、503 和天气中断包含故障注入，生产接口未访问。未实测所有超时、读屏器、长时资源和原生设备。

## 复跑方式
从项目根进入 sync，安装锁定依赖，执行 node build-clients.mjs --web-only 和 npm run build。在隔离环境启动 ZENITH_LOCAL_DIR 指向新的绝对目录，运行 node local.mjs。另一个终端在 sync 中按顺序执行 node test.mjs、node smoke.mjs、node acceptance.mjs、node data-check.mjs。测试会写临时账号和事件，勿指向生产。

浏览器脚本需要本机 Chrome 和可由 Node 解析的 playwright。回到项目根运行

```sh
node evidence/iteration-13/browser/check.cjs nav routes sync guide shop admin journey navigation tracks mobile profile
node evidence/iteration-13/browser/check.cjs extended
ALL=1 node evidence/iteration-13/browser/scan.cjs rerun.json
```

脚本使用临时浏览器配置；shop 会打开普通商品外链，不下单。截图复跑会更新同名文件，请在副本内执行。
