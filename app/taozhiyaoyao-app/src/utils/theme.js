/**
 * 主题管理（dark / light）
 * - v7 Headspace-style：light 为主，dark 作辅助（夜用户专用）
 * - 全局单例：app.globalData.themeMode
 * - 持久化：wx.getStorageSync('themeMode')
 * - 默认 light（白主），可手动切到 dark
 */
'use strict';

var KEY = 'themeMode';
var KEY_MANUAL = 'themeModeManual';   // 用户是否手动切过（手动后不再跟随系统）
var DEFAULT = 'light';

/** 取当前主题。
 *  注意：storage 是唯一真相源，必须优先读 storage；
 *  app.globalData.themeMode 只是运行期缓存，作为兜底。
 *  （旧实现优先读 globalData，导致 onLaunch 时 globalData 还是默认 "light"，
 *   永远读不到用户上次存进 storage 的 "dark" —— 日夜切换持久化失效的根因。） */
function getMode() {
  try {
    var v = wx.getStorageSync(KEY);
    if (v === 'dark' || v === 'light') return v;
  } catch (e) {}
  try {
    var app = getApp && getApp();
    if (app && app.globalData && app.globalData.themeMode) {
      return app.globalData.themeMode;
    }
  } catch (e) {}
  return DEFAULT;
}

/** 持久化主题。manual=true 表示用户手动切换（手动后不再跟随系统深浅色） */
function setMode(mode, manual) {
  if (mode !== 'dark' && mode !== 'light') return;
  try {
    var app = getApp && getApp();
    if (app && app.globalData) app.globalData.themeMode = mode;
  } catch (e) {}
  try { wx.setStorageSync(KEY, mode); } catch (e) {}
  if (manual) { try { wx.setStorageSync(KEY_MANUAL, '1'); } catch (e) {} }
}

/** 用户是否手动指定过主题
 *  ⚠️ 兼容老数据：早期版本没有 manual 标记，但用户可能已经在「我的」里切过夜间。
 *  这时 storage 里存在 themeMode —— 一律视为手动，并顺手补上标记，
 *  避免 syncWithSystem() 把老用户的选择覆盖成系统色。 */
function isManual() {
  try {
    if (wx.getStorageSync(KEY_MANUAL) === '1') return true;
    var v = wx.getStorageSync(KEY);
    if (v === 'dark' || v === 'light') {
      try { wx.setStorageSync(KEY_MANUAL, '1'); } catch (e) {}
      return true;
    }
  } catch (e) {}
  return false;
}

/** 系统深浅色（dark / light / null-取不到） */
function systemMode() {
  try {
    if (typeof wx.getSystemInfoSync !== 'function') return null;
    var info = wx.getSystemInfoSync() || {};
    if (info.theme === 'dark' || info.theme === 'light') return info.theme;
  } catch (e) {}
  return null;
}

/** 首启：未手动指定过时跟随系统（让原生导航栏/窗口底色与页面主题一致，消除白边） */
function syncWithSystem() {
  if (isManual()) return getMode();
  var sm = systemMode();
  if (!sm) return getMode();
  var cur = getMode();
  if (sm !== cur) {
    setMode(sm);          // 不置 manual，后续仍跟随系统
    applyWxNavBar();
  }
  return sm;
}

/** 监听系统深浅色变化（用户未手动指定时自动跟随） */
function watchSystem(cb) {
  if (typeof wx.onThemeChange !== 'function') return;
  try {
    wx.onThemeChange(function (res) {
      var t = res && res.theme;
      if (t !== 'dark' && t !== 'light') return;
      if (isManual()) return;
      setMode(t);
      applyWxNavBar();
      if (cb) cb(t);
    });
  } catch (e) {}
}

/** 切换（light → dark → light）；手动切换后置 manual 标记，不再被系统覆盖 */
function toggleMode() {
  var next = getMode() === 'light' ? 'dark' : 'light';
  setMode(next, true);
  return next;
}

/** 当前主题对应的 CSS 类名（用于根 view） */
function themeClass() {
  return 'theme-' + getMode();
}

/** 应用到 wx navigation bar（v7 Headspace-style：light=白底深字，dark=近黑底白字）
 *  注意：setNavigationBarColor 的 frontColor 官方只接受 "#ffffff" 或 "#000000"，
 *  传其它值会被忽略，导致导航栏文字颜色不切换。这里强制映射成这两个合法值。
 *
 *  关于去重：每个 onShow 都会进入这里，原来按 route+mode 去重看似省一次原生调用，
 *  但代价是【切换主题后第一次进入的页面】如果由于任何原因 __appliedKey 已经被
 *  上一次调用占位（route 相同 + mode 相同），就会跳过 → 原生导航栏被 app.json 配置
 *  拉回 @navBgColor（仅跟随系统）→ 顶部白边再次露出。
 *  根治：去掉去重，每次页面 onShow 都下发一次（setNavigationBarColor 内部幂等，
 *  同一帧多次下发不会闪）。 */
function applyWxNavBar(_force) {
  var mode = getMode();

  var navBg, fg, winBg;
  if (mode === 'dark') {
    navBg = '#0F1115';
    winBg = '#0A0D12';   // 与 .theme-dark 的 --bg 一致，避免顶部/下拉透出白边
    fg = '#ffffff';      // 深底 → 白字
  } else {
    navBg = '#FFFFFF';
    winBg = '#FFFFFF';
    fg = '#000000';      // 白底 → 黑字
  }
  try {
    // animation.duration 必须为 0：带动画时切页会先闪一帧旧色（深色模式下就是一条白边）
    wx.setNavigationBarColor({ frontColor: fg, backgroundColor: navBg, animation: { duration: 0, timingFunc: 'easeIn' } });
  } catch (e) {}
  // 同步窗口/页面底色（page 元素 CSS 已不再锁白，由这里跟随主题）
  try {
    wx.setBackgroundColor({ backgroundColor: winBg, backgroundColorTop: winBg, backgroundColorBottom: winBg });
  } catch (e) {}
}

/** 切换 + 重启当前页（让 CSS 类应用） */
function toggleAndRelaunch(currentUrl) {
  var next = toggleMode();   // 已含 setMode(next, true)
  applyWxNavBar();           // ① 当前页面立刻换色，切换瞬间无白闪
  // ② reLaunch 会重建页面实例并把原生栏打回 app.json 配置，
  //    新页面 onShow 里的 applyWxNavBar 调用必定下发（已无去重）
  if (currentUrl) {
    wx.reLaunch({ url: currentUrl });
  } else {
    wx.reLaunch({ url: '/pages/home/home' });
  }
  return next;
}

module.exports = {
  getMode: getMode,
  setMode: setMode,
  isManual: isManual,
  systemMode: systemMode,
  syncWithSystem: syncWithSystem,
  watchSystem: watchSystem,
  toggleMode: toggleMode,
  themeClass: themeClass,
  applyWxNavBar: applyWxNavBar,
  toggleAndRelaunch: toggleAndRelaunch,
};
