# 修复与回退

在本地 bundle 克隆上按模块提交。原 ZIP 和原 bundle 未修改。没有远程推送、付费调用、破坏性数据库迁移或生产发布。

| 提交 | 范围 | 验证 |
|---|---|---|
| 8e9cec4 | 改前审计、交互矩阵与基准 | baseline.json |
| 647c25a | 停止全局文本清理，恢复正文与警示 | shell.txt |
| 2d2a711 | 账号分区、重入锁、服务器版本核对、历史装备重算 | sync.txt |
| 254532f | 修复短路径、主题、向导与导航重复 | nav.result |
| 2937cdd | 筛选和回程、收藏、缺失海拔、异步挂载 | routes.result |
| a42ba9a | 真实商品跳转、原生对话框、周边服务与距离 | shop.result |
| f10b03e | 问答共享检索服务、历史、重试 | guide.result |
| 8fe68d7 | 离线队列分离，错误时隐藏过期统计 | admin.result |
| ba3905b | 导出适配、工作台单挂载、设置和独立 GPX | track.result |
| f8e01a0 | 清除旧点击拦截，保留下载，修复首屏侧栏过渡 | extended3.result、Firefox 截图 |

## 回退
在另一个空目录克隆交付 bundle，用 git switch --detach d6a2eee 取得原始基线；使用新的 ZENITH_LOCAL_DIR 验证。回退代码不删除用户存储。不要用旧版覆盖已有本地数据库或手工清除未同步事件。原始 React 工程不在本包内，重导出时复核 adapt-export.mjs 与脚本资源名。
