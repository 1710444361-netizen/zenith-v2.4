// wx 适配层必须最先求值：utils 模块顶层会直接用 wx.*
import wx, { injectRouter } from './wx/index.js'
import { createApp } from 'vue'
import App from './App.vue'
import router from './router/index.js'
import './styles/themes.css'
import './styles/global.css'
import { initTheme } from './theme.js'
import { initSystemBars } from './systemBars.js'
import { dao as daoMod, seed as seedMod, notif as notifMod, call } from './bridge.js'
import { refresh as refreshStore } from './store.js'

injectRouter(router)
wx.cloud.init({})
initTheme()
// 安卓容器里导航栏会浮在页面底部之上，这里把真实高度补进 --safe-b
initSystemBars()

/* ── 物理返回键的网页侧钩子（原生 MainActivity 调用）──
   返回 true = 本次返回已被网页消化，原生不再做事：
   1) DOM 确认弹窗开着 → 替用户点「取消」（否则返回键会直接导航走，弹窗逻辑还挂着）
   2) 动作面板（showActionSheet）开着 → 替用户点「取消」
   3) 深链冷启动（历史只有一条）→ 回工具页而不是让原生直接退出 App
   其余情况返回 false，交给原生：WebView 有历史则回退，没有则退出。 */
window.__tzyyBack = function () {
  const modalCancel = document.querySelector('.wx-modal .wx-modal-btn.cancel')
  if (modalCancel) {
    modalCancel.click()
    return true
  }
  const sheetCancel = document.querySelector('.wx-sheet .wx-sheet-cancel')
  if (sheetCancel) {
    sheetCancel.click()
    return true
  }
  if (window.history.length <= 1) {
    location.hash = '#/toolbox'
    return true
  }
  return false
}

/* ── Capacitor 安卓包：注销存量 Service Worker 并清缓存（一次性迁移）──
   旧版 APK 注册过 SW（vite-plugin-pwa 自动注入），它会把旧 precache 留在
   WebView 的 Cache Storage 里 —— 用户装了新版后首次打开仍会被旧 SW 服务旧
   chunk。新包不再注册 SW（见 index.html），这里把存量清干净：装新包后
   第一次打开就是新版本。代价为零：安卓资产本就随 APK 本地加载。 */
if (window.Capacitor && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(function (rs) {
    rs.forEach(function (r) { r.unregister() })
  }).catch(function () {})
  if (window.caches && caches.keys) {
    caches.keys().then(function (ks) {
      ks.forEach(function (k) { caches.delete(k) })
    }).catch(function () {})
  }
}

/* ── 数据层启动（对应微信版 app.js 的 onLaunch） ──
   这里原先漏了，代价很大：dao.DB 是模块级内存对象，不跑 dbLoad 就永远是空的，
   于是所有走 biz.currentUser() 的页面（出发 / 行程 / 我的 / 组队）都显示「未登录」，
   哪怕账号其实已经注册进 storage 了。
   顺序也必须照抄微信版：dbLoad → ensureSession（保证有会话，不把用户挡在登录页外）
   → seedDemoContent（只补空缺，不覆盖已有数据）。 */
call(daoMod.dbLoad, null)
call(seedMod.ensureSession, null)
call(seedMod.seedDemoContent, null)
/* 一次性迁移：给老装备补齐体积字段（微信版 onLaunch 第 6 步）。
   不跑的话，早期自己添加的装备没有 volumeMl / volumeLabel，
   行囊页「收纳体积」与分区容量占比会把它们算成 0。 */
call(daoMod.daoGearItem.backfillVolumes, { count: 0 })
/* 初始化通知中心（微信版 onLaunch 第 7 步）：先把未读数算出来，
   否则 TabBar 上的小红点要等用户点进「我的」页才出现。
   App 是自绘 TabBar，原生 setTabBarBadge 是空实现，红点由 TabBar.vue 自绘。 */
call(notifMod.refresh, { unread: 0 }, { setBadge: false })
refreshStore()

createApp(App).use(router).mount('#app')

/* 启动动画收尾：Vue 挂载完成后淡出并移除 #splash。
   最短展示 1.6s 保证品牌动画完整（原生启动屏同底色，衔接无缝）；
   performance.now() 是页面加载起的时长，若模块加载本身已耗时较久就不再额外等待。 */
const splash = document.getElementById('splash')
if (splash) {
  const wait = Math.max(0, 1600 - performance.now())
  setTimeout(() => {
    splash.classList.add('hide')
    setTimeout(() => splash.remove(), 400)
  }, wait)
}
