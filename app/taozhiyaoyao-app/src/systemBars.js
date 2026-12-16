/**
 * systemBars.js —— 安卓容器里的系统栏高度补偿
 *
 * 背景：targetSdk 35 起 Android 强制 edge-to-edge，WebView 铺满整屏，系统导航栏
 * 作为独立窗口浮在页面底部之上。而 Android WebView 只上报 safe-area-inset-top，
 * safe-area-inset-bottom 恒为 0（screen.availHeight / visualViewport 也都不扣减），
 * 于是全站用 var(--safe-b) 预留的底部空间全部成了 0 —— TabBar 和底部操作条被导航栏
 * 压住，在模拟器上「装备 / 出发 / 组队」三个 tab 正好被返回 / 主页 / 最近任务三个
 * 系统按钮盖住。
 *
 * 原生侧（MainActivity.java）把 WindowInsets 的真实高度通过 TzyyInsets 暴露出来，
 * 这里读到后写回 CSS 变量。WebView 尺寸不变，页面布局零改动。
 *
 * 数据走两条路，缺一不可：
 *   ① 本模块 mount 时主动读一次 —— 负责首次启动（那时原生回调往往早于页面加载）
 *   ② 原生在 insets 变化时调 window.__tzyyApplyInsets() —— 负责运行中变化
 *      （切三键/手势导航、旋转时 innerHeight 不变，网页侧收不到 resize，只能由原生推）
 *
 * 浏览器 / iOS 上 window.TzyyInsets 不存在，本模块直接不动作 —— iOS 的 env() 本来
 * 就是正确的，不需要补偿。
 */

const RETRY_MS = 250
const MAX_TRIES = 8
/** 和原生侧的 MAX_BOTTOM_CSS_PX 对齐，异常值不采纳 */
const MAX_CSS_PX = 120

function readInt(fn) {
  try {
    const v = Number(fn())
    return Number.isFinite(v) && v >= 0 ? v : 0
  } catch (e) {
    return 0
  }
}

/** 写一次。返回 true 表示已经拿到有效数据（或本来就不需要补偿）。 */
function apply() {
  const bridge = window.TzyyInsets
  if (!bridge) return true

  // ready 之前读到的 0 是「原生还没算出来」，和「导航栏真的不存在」不是一回事，
  // 混在一起会把底部留白清成 0。所以先问 ready，再采信数值。
  let ready = false
  try {
    ready = !!bridge.ready()
  } catch (e) {
    ready = false
  }
  if (!ready) return false

  const bottom = Math.min(MAX_CSS_PX, readInt(() => bridge.bottom()))

  // 只补 bottom，刻意不碰 --safe-t。
  //
  // 安卓 WebView 对 safe-area-inset-top 是正常上报的（实测 49px），而且它算的是
  // 「挖孔 + 状态栏」的合计高度；原生 systemBars().top 只是状态栏本身（实测 24dp）。
  // 拿 24 去覆盖 49 会把内容整体上移 25px —— 左对齐的标题看不出来，但水平居中的
  // 内容正好会落进顶部挖孔里。所以左上角沿用 env()，只补 WebView 明确不给的底部。
  document.documentElement.style.setProperty('--safe-b', bottom + 'px')

  return true
}

export function initSystemBars() {
  // 原生在 insets 变化时会调这个钩子（切三键/手势导航、旋转、进多窗口）。
  // 必须无条件挂上 —— 只在「首次读失败」的分支里挂，读成功后就没人接手了。
  window.__tzyyApplyInsets = apply

  if (apply()) return

  let tries = 0
  const timer = setInterval(() => {
    tries += 1
    if (apply() || tries >= MAX_TRIES) clearInterval(timer)
  }, RETRY_MS)

  // 纯 Web 环境（浏览器缩放、iOS 旋转）的兜底；安卓容器里靠原生推送
  window.addEventListener('resize', apply)
}
