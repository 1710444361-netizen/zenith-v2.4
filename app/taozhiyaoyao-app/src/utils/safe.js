/**
 * utils/safe.js —— 全局稳定性兜底工具
 *
 * 解决的问题：
 *   - 页面 onShow 同步重活（refresh/load/buildAll）抛异常 → 后续 setData 全挂、tabBar 不响应
 *   - 重复点击 / 快速滚动 → 多次触发同一重活 → 主线程阻塞、列表渲染抖动
 *   - tap handler 里 wx.storage / wx.showModal / wx.vibrateShort 抛异常 → 事件链路断裂
 *   - 数据未就绪就调用 → null undefined deref
 *
 * 设计原则：
 *   - safeCall / safeAsync 都是【保底】，原函数内部 try/catch 仍是首选
 *   - 用 _busy / _lock 防重入（基于 fnKey，不阻塞其他函数）
 *   - 不抛异常、不打断用户体验，只记 console.warn
 */
'use strict';

/** 通用 try/catch 包裹（同步函数）。返回 fallback（默认 undefined） */
function safeCall(fn, fallback) {
  try { return fn(); }
  catch (e) { console.warn('[safeCall]', (e && e.message) || e); return fallback; }
}

/** 异步 try/catch（Promise 函数）。失败返回 fallback */
function safeAsync(fn, fallback) {
  return Promise.resolve()
    .then(fn)
    .catch(function (e) { console.warn('[safeAsync]', (e && e.message) || e); return fallback; });
}

/** 给页面的 onShow / refresh 等重活加「去抖 + 防重入 + 异步拆分」。
 *  - 去抖：500ms 内的连续触发只跑一次（节流）
 *  - 防重入：上一次还没跑完就跳过
 *  - 异步拆分：放进 setTimeout(fn, 0)，不阻塞当前调用栈
 *  - 异常保底：即使 fn 抛错也只记 warn，不污染外层
 *
 *  用法：
 *    Page({
 *      refresh: safeHeavy('refresh', function () { ... }),
 *      onShow: function () { this.__runHeavy(this.refresh); }
 *    })
 */
function safeHeavy(fnKey, fn, opts) {
  opts = opts || {};
  var debounceMs = opts.debounceMs || 500;
  var page;     // 绑定的 page（用 _bind 注册）
  var wrapped = function () {
    var self = page || this;
    if (!self) return;
    var now = Date.now();
    var lastKey = '__last_' + fnKey;
    var busyKey = '__busy_' + fnKey;
    var now2 = Date.now();
    if (self[busyKey]) return;          // 上一次还没跑完，跳过
    if (self[lastKey] && now2 - self[lastKey] < debounceMs) return;
    self[lastKey] = now2;
    self[busyKey] = true;
    setTimeout(function () {
      try { fn.call(self); }
      catch (e) { console.warn('[safeHeavy:' + fnKey + ']', (e && e.message) || e); }
      finally { self[busyKey] = false; }
    }, 0);
  };
  wrapped._bindPage = function (p) { page = p; };
  return wrapped;
}

var SHARE_DEFAULT_TITLE = '逃之幺幺 · 户外装备手册';
var SHARE_FALLBACK_PATH = '/pages/toolbox/toolbox';

/** 取页面自定义分享文案：支持 string 或 function，取值失败一律退回默认 */
function resolveShare(v, ctx, fallback) {
  if (typeof v === 'function') {
    try { return v.call(ctx) || fallback; }
    catch (e) { console.warn('[wrapPage:share]', (e && e.message) || e); return fallback; }
  }
  return v || fallback;
}

/** 把页面当前路由 + 已有 query 原样拼成分享路径，别人点开能落到同一条内容 */
function buildSharePath(ctx) {
  var route = '';
  try { route = ctx.route || ''; } catch (e) { route = ''; }
  if (!route) return SHARE_FALLBACK_PATH;
  var path = route.charAt(0) === '/' ? route : '/' + route;
  var q = [];
  try {
    var opts = ctx.options || {};
    Object.keys(opts).forEach(function (k) {
      var v = opts[k];
      if (v === undefined || v === null || v === '') return;
      q.push(k + '=' + encodeURIComponent(v));
    });
  } catch (e) { /* options 取不到就分享裸页面 */ }
  return q.length ? path + '?' + q.join('&') : path;
}

/** 全项目分享兜底。
 *  背景：小程序默认「不可转发」，右上角菜单里根本没有转发项，
 *        邀请码只能复制粘贴。这里给所有页面一个默认卡片，
 *        页面要定制就自己写 onShareAppMessage，或给 shareTitle / sharePath
 *        （string 或 function 均可）——已有的实现优先，绝不覆盖。 */
function applyShare(config) {
  if (typeof config.onShareAppMessage !== 'function') {
    config.onShareAppMessage = function () {
      return {
        title: resolveShare(config.shareTitle, this, SHARE_DEFAULT_TITLE),
        path: resolveShare(config.sharePath, this, '') || buildSharePath(this),
      };
    };
  }
  /* 刻意【不】注入朋友圈分享：小程序默认不带，而本项目走「易过审」路线 ——
   * 朋友圈是公开传播，等于变相公开招募，与「仅邀请码入队、不做公开面向报名」
   * 的原则冲突（qa/verify-tabbar-structure 6.1 有锁）。转发给好友是点对点，不越线。 */
  return config;
}

/** 包装 Page 的 onShow：自动调用注册的 safeHeavy 任务 + 正常 onShow */
function wrapPage(config) {
  if (!config || typeof config !== 'object') return config;
  var origOnShow = config.onShow;
  applyShare(config);
  config.onShow = function () {
    // ① 主题初始化（最关键，先做）
    try {
      if (typeof this.__initTheme === 'function') this.__initTheme();
    } catch (e) { console.warn('[wrapPage:onShow/initTheme]', (e && e.message) || e); }
    // ② tabBar 高亮校正
    try {
      var tb = (typeof this.getTabBar === 'function') && this.getTabBar();
      if (tb && typeof tb._syncSelected === 'function') tb._syncSelected();
    } catch (e) { console.warn('[wrapPage:onShow/tabBar]', (e && e.message) || e); }
    // ③ 用户原始 onShow（包在 try 里，失败不卡死页面）
    if (typeof origOnShow === 'function') {
      try { origOnShow.call(this); }
      catch (e) { console.warn('[wrapPage:onShow/user]', (e && e.message) || e); }
    }
    return undefined;
  };
  return config;
}

/** 给一组 method 加「同 key 重复点击防抖」
 *  用法：
 *    Page(safe.tapDebounce({
 *      onItemTap: function () { ... },
 *      onAddTap: function () { ... },
 *    }))
 */
function tapDebounce(methods, ms) {
  ms = ms || 600;
  var out = {};
  Object.keys(methods).forEach(function (k) {
    var fn = methods[k];
    out[k] = function () {
      var now = Date.now();
      var last = this['__t_' + k] || 0;
      if (now - last < ms) return;
      this['__t_' + k] = now;
      try { return fn.apply(this, arguments); }
      catch (e) { console.warn('[tapDebounce:' + k + ']', (e && e.message) || e); }
    };
  });
  return out;
}

module.exports = {
  safeCall: safeCall,
  safeAsync: safeAsync,
  safeHeavy: safeHeavy,
  wrapPage: wrapPage,
  tapDebounce: tapDebounce,
};