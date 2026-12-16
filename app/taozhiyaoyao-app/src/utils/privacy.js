/* utils/privacy.js —— 用户隐私保护指引合规（`__usePrivacyCheck__` 的配套）
 *
 * 为什么必须有这个模块：
 *   2023-10-17 起，小程序在 app.json 里声明 `"__usePrivacyCheck__": true` 后，
 *   调用**隐私接口**时，基础库会先校验用户有没有同意《用户隐私保护指引》。
 *   本项目共三类：选中的照片或视频（wx.chooseMedia）、选中的文件
 *   （wx.chooseMessageFile）、剪切板（set/getClipboardData）。
 *   开发者不接管的话，真机上接口直接 fail ——
 *   这不是"提审过不过"的问题，是**功能在用户手里根本用不了**。
 *   反过来，不声明 __usePrivacyCheck__ 也一样过不了审（代码里用了隐私接口）。
 *
 * 链路：
 *   1) App.onLaunch 调 install()：注册 wx.onNeedPrivacyAuthorization
 *   2) 用户点「上传头像 / 凭证」→ utils/media.js 先 ensure() 主动问一次
 *   3) 尚未同意 → 基础库回调 onNeedPrivacyAuthorization → resolve 存到
 *      globalData.__privacyResolve，并跳 pages/privacy-auth 授权页
 *   4) 授权页的「同意」按钮 **必须** 是 <button open-type="agreePrivacyAuthorization">，
 *      在 bindagreeprivacyauthorization 事件里调 resolve({ event: "agree" })
 *
 * ⚠️ 那个 open-type 是硬要求：换成普通 bindtap 然后自己调 resolve() **不算**
 *    合法授权（基础库不认），下次调 chooseMedia 还会再问一遍。
 *
 * ⚠️ 本项目涉及的隐私信息只有「用户选择的图片」一项：
 *    不取位置、不取手机号、不取通讯录、不读整张相册，也不做人脸识别。
 *    改这里之前先对齐 pages/about/about.js 的隐私政策文案，两边必须一致。
 */
"use strict";

var AUTH_PATH = "/pages/privacy-auth/privacy-auth";
var _navLock = false;

/** 取 globalData，取不到就退化成一个临时对象（QA 里没有 getApp 也不会炸） */
function appData() {
  try {
    var app = typeof getApp === "function" ? getApp() : null;
    return (app && app.globalData) || {};
  } catch (e) {
    return {};
  }
}

/** 不支持隐私校验的老客户端：直接放行，不打扰用户 */
function supported() {
  return typeof wx.onNeedPrivacyAuthorization === "function";
}

function pageStack() {
  try {
    return (typeof getCurrentPages === "function" && getCurrentPages()) || [];
  } catch (e) {
    return [];
  }
}

/** 跳授权页。同一时刻只跳一次，避免接口被连续调用时叠好几层 */
function openAuthPage() {
  if (_navLock) return;
  var stack = pageStack();
  if (stack.length) {
    var cur = stack[stack.length - 1];
    if (cur && cur.route && String(cur.route).indexOf("privacy-auth") >= 0) return; // 已经在授权页
  }
  _navLock = true;
  try {
    wx.navigateTo({
      url: AUTH_PATH,
      complete: function () {
        // 短锁即可：接口调用通常是单次点击触发，真正要防的是连点
        setTimeout(function () { _navLock = false; }, 600);
      },
    });
  } catch (e) {
    _navLock = false;
  }
}

/**
 * 在 App.onLaunch 里调用。注册后在 App 生命周期内一直有效（不需要重复注册）。
 * @returns {boolean} 是否真的注册上了（老客户端返回 false，属正常降级）
 */
function install() {
  if (!supported()) return false;
  try {
    wx.onNeedPrivacyAuthorization(function (resolve) {
      appData().__privacyResolve = resolve;
      openAuthPage();
    });
  } catch (e) {
    return false;
  }
  return true;
}

/**
 * 主动询问一次是否已授权。已同意 → true；用户拒绝或不支持 → false（不支持时返回 true，放行）。
 * 供 utils/media.js 在调 chooseMedia 之前调用。
 */
function ensure() {
  return new Promise(function (resolve) {
    if (typeof wx.requirePrivacyAuthorize !== "function") return resolve(true);
    try {
      wx.requirePrivacyAuthorize({
        success: function () { resolve(true); },
        fail: function () { resolve(false); },
      });
    } catch (e) {
      resolve(true); // 拿不到能力就按旧行为走，不让展示层跟着崩
    }
  });
}

/**
 * 授权页收尾：把当初那个 resolve 兑现掉。
 * @param {boolean} agreed true=同意
 * @returns {boolean} 有没有真的消费掉一个 pending resolve
 */
function settle(agreed) {
  var gd = appData();
  var fn = gd.__privacyResolve;
  gd.__privacyResolve = null;
  if (typeof fn !== "function") return false;
  try {
    fn({ buttonId: agreed ? "agree" : "disagree", event: agreed ? "agree" : "disagree" });
  } catch (e) {
    return false;
  }
  return true;
}

/** 当前是否有一个还没兑现的授权请求（QA 与授权页自检用） */
function hasPending() {
  return typeof appData().__privacyResolve === "function";
}

module.exports = {
  install: install,
  ensure: ensure,
  settle: settle,
  hasPending: hasPending,
  supported: supported,
  _authPath: AUTH_PATH,
};
