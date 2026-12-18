# ZENITH 2.0 接手审计
基线 main d6a2eee，37 次提交，ZIP SHA256 与清单相符，合并解包后 git status 干净。V2 优先，已对照 HANDOFF、接手卡、完整叙述、README、UI 简报、生产部署、技术与运营资料和代码。旧 66 项结论不继承。原包与 bundle 为回退点。
## 修复前实测
Chrome 临时上下文，1280 / 390 各 28 个地址，详细页面、控件、目标、标题、错误、横向溢出和时序见 evidence/iteration-13/baseline.json。扫描阻断外部请求以隔离网络。首页可见文本只剩向导与侧栏。路线页单个侧栏与顶部导航并存。/ask 误入列表。多处 React 418 与 flight 预取失败。仅 HTTP 200 无法证明可用。
## 边界
live/public 为静态源，sync/web 另有同步产物及图片，按文件同步。Next 6 个接口，本地独立 PGlite，schema.sql 只读审阅。Vue/Capacitor 次要，保留原生工程。未触及生产或交易。详见 BUG_LIST 与其余专项。
