import router from '../router/index.js'

// 页面内返回统一兜底：深链或冷启动时不把用户带出 App。
export function safeBack(fallback = '/toolbox') {
  if (window.history.length > 1) router.back()
  else router.replace(fallback)
}
