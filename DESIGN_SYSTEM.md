# 本轮设计约定

共享样式在 live/public/zenith-rail.js。功能栏桌面展开 214px，收起 64px，820px 及以下改 58px 横向底栏并留安全区域。浅色文字 #2f3437，深色文字 #e6e9e8，激活色 #0f8f8a / #4fd1c5。焦点轮廓 3px。路线及商城继续沿用各自局部颜色变量。

主题偏好 zenith-theme 支持 light、dark、system，生效色写到 html[data-theme]。React 原生主题控件保留，独立页面复用主题选择器。用户未设置时跟随系统。商城和同步对话框使用原生 dialog，向导为非模态面板。品牌山景、轨迹色带、风险提示和资料来源独立保留。
