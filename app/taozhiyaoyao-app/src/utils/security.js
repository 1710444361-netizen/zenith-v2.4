/* utils/security.js —— 内容安全（UGC 合规）
 * 目标：满足微信小程序审核对用户生成内容（招募描述/申请留言/私聊/互评/昵称等）的
 *       内容安全要求（审核规范 3.2.11：必须提供过滤不当内容的措施）。
 *
 * 两层策略：
 *   1) 本地敏感词兜底（localCheck，同步）—— 先于云端拦截明显违规内容，作为最低保障。
 *   2) 云端检测（checkText / checkImage，异步）—— 真实接入微信内容安全，已部署的
 *      cloudfunctions/securityCheck 云函数——见其头部注释里的部署方式（index.js 与
 *      config.json 必须一起上传，否则 openapi 未授权会报 -604101）。
 *      - 推荐走「云开发 openapi」：在小程序后台开通云开发，部署名为 securityCheck 的云函数：
 *          云函数 securityCheck 示例：
 *            const cloud = require('wx-server-sdk'); cloud.init();
 *            exports.main = async (event) => {
 *              try {
 *                const res = await cloud.openapi.security.msgSecCheck({
 *                  content: event.content, version: 2, scene: 2,
 *                  openid: cloud.getWXContext().OPENID,
 *                });
 *                return { risk: res.result.suggest !== 'pass' };
 *              } catch (e) { return { risk: false, err: e.message }; }
 *            };
 *         （图片安全用 cloud.openapi.security.mediaCheckAsync 上传媒体后异步回调，需轮询结果）
 *      云函数未部署 / 无云环境 / 超时（默认 5s）时自动降级放行，由本地 localCheck 兜底。
 *
 * 已接入的业务入口（别让它退化：这几处 UGC 会经 teams/profiles 上云，也会被队友看到）：
 *   - utils/biz.js createInviteTeam()：队伍名 + 集合点 + 简介
 *   - pages/me saveProfile()：昵称 + 城市（进 profiles 上云）
 *   - utils/media.js pick*()：头像 / 凭证 / 证书 / 轨迹图（选完先送审，命中即丢弃）
 */
"use strict";

/** 本地敏感词兜底表（保守精准，避免误伤正常户外交流） */
var BLOCKED_WORDS = [
  // 色情低俗
  "色情", "裸聊", "约炮", "一夜情", "卖淫", "嫖娼", "成人视频", "黄色网站",
  // 赌博
  "赌博", "博彩", "六合彩", "时时彩", "网上赌场",
  // 毒品
  "毒品", "冰毒", "海洛因", "大麻", "摇头丸", "吸毒",
  // 枪支暴恐
  "买枪", "枪支弹药", "炸药", "制造炸弹", "恐怖袭击",
  // 邪教 / 政治敏感
  "法轮功", "邪教", "全能神", "颠覆国家政权",
  // 诈骗 / 站外导流（审核明确禁止导流到站外）
  "代开发票", "办假证", "刷单", "兼职刷单", "信用卡套现", "高利贷",
  "加微信", "加我微信", "加V信", "QQ群", "加QQ", "扫码进群", "站外交易", "线下转账",
];

/** 本地同步检测：返回 { ok, msg, word } */
function localCheck(text) {
  if (text === undefined || text === null) return { ok: true };
  var s = String(text);
  for (var i = 0; i < BLOCKED_WORDS.length; i++) {
    if (s.indexOf(BLOCKED_WORDS[i]) >= 0) {
      return { ok: false, msg: "内容包含违规信息，请修改后重试", word: BLOCKED_WORDS[i] };
    }
  }
  return { ok: true };
}

/* 云端调用熔断：wx.cloud.callFunction **没有 timeout 参数**，云函数不返回时前端会一直等。
 * 户外场景常见弱网/无信号，不能让「发布」按钮永久转圈，这里统一套一层超时，超时按放行处理
 * （此时本地敏感词已经拦过一轮，不是裸奔）。 */
var CLOUD_TIMEOUT_MS = 5000;

/* 图片转 base64 后的长度上限（字符数）。
 * 各家文档口径不一致（CloudBase 文档写 data 限 5MB、SCF 同步事件写 6MB、另有旧文档写 100KB），
 * 这里取保守值：base64 超过 100 万字符（约 750KB 原图）就不送检（跳过而非判违规）。
 * chooseMedia 已走 compressed，正常头像/凭证远低于此。 */
var IMAGE_MAX_B64 = 1000000;

function withTimeout(promise, ms) {
  return new Promise(function (resolve) {
    var settled = false;
    var timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      resolve({ ok: true, skipped: true, reason: "timeout" });
    }, ms || CLOUD_TIMEOUT_MS);
    promise.then(function (r) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(r);
    });
  });
}

function hasWx() { return typeof wx !== "undefined"; }

/** 云端文本检测（云开发 openapi）；未开通/未部署时降级放行 */
function cloudCheckText(text) {
  return withTimeout(new Promise(function (resolve) {
    if (!hasWx() || !wx.cloud || typeof wx.cloud.callFunction !== "function") {
      return resolve({ ok: true, skipped: true, reason: "no-cloud" });
    }
    wx.cloud.callFunction({
      name: "securityCheck",
      data: { type: "text", content: text },
      success: function (res) {
        var r = res && res.result;
        /* 云函数内部出错会带 err（如 -604101 未声明 openapi 权限）。
         * 这种属于「检测没跑起来」而非「内容没问题」，放行但必须留下痕迹，否则线上排查不到。 */
        if (r && r.err) console.warn("[security] 云端检测不可用，降级放行：", r.err);
        if (r && r.risk === true) resolve({ ok: false, msg: "内容包含违规信息，请修改后重试" });
        else resolve({ ok: true });
      },
      fail: function (e) {
        console.warn("[security] 云端检测调用失败，降级放行：", (e && e.errMsg) || e);
        resolve({ ok: true, skipped: true, reason: "call-fail" });
      }, // 云函数未部署时降级放行（本地已兜底）
    });
  }));
}

/** 异步文本检测：本地先拦，再走云端 */
function checkText(text) {
  var local = localCheck(text);
  if (!local.ok) return Promise.resolve(local);
  return cloudCheckText(text);
}

/**
 * 异步图片检测（读文件转 base64 → 云函数 mediaCheckAsync）
 *
 * ⚠️ 能力边界（别把它当成「一定能拦住」）：
 *   mediaCheckAsync 是**异步**审核——提交成功只代表微信**已受理**，
 *   真正的判定结果要靠 traceId 轮询或回调才能拿到，本项目当前没接轮询。
 *   所以这一步的实际作用是「把 UGC 图片提交给官方审核」+「在本地做到明显违规即可丢弃」，
 *   若要做到"违规图片必被拦"，下一步要把云函数改成「同步 imgSecCheck」或接入轮询。
 *
 * @returns Promise<{ok, skipped?, reason?, msg?}>  未开通/读取失败/超限时放行（skipped）
 */
function checkImage(filePath) {
  return withTimeout(new Promise(function (resolve) {
    if (!hasWx() || !wx.cloud || typeof wx.cloud.callFunction !== "function") {
      return resolve({ ok: true, skipped: true, reason: "no-cloud" });
    }
    var base64 = "";
    try {
      // 必须传 base64：云函数在服务端拿不到客户端的临时路径，早前直接传 filePath 导致永远 skipped
      base64 = wx.getFileSystemManager().readFileSync(filePath, "base64");
    } catch (e) {
      base64 = "";
    }
    if (!base64) return resolve({ ok: true, skipped: true, reason: "read-fail" });
    if (base64.length > IMAGE_MAX_B64) {
      return resolve({ ok: true, skipped: true, reason: "too-large" });
    }
    wx.cloud.callFunction({
      name: "securityCheck",
      data: { type: "image", base64: base64 },
      success: function (res) {
        var r = res && res.result;
        if (r && r.err) console.warn("[security] 图片云端检测不可用，降级放行：", r.err);
        if (r && r.risk === true) resolve({ ok: false, msg: "图片包含违规内容，请更换" });
        else resolve({ ok: true });
      },
      fail: function (e) {
        console.warn("[security] 图片检测调用失败，降级放行：", (e && e.errMsg) || e);
        resolve({ ok: true, skipped: true, reason: "call-fail" });
      },
    });
  }));
}

/** 批量过滤：返回通过检测的图片路径（未通过的丢弃，不进本地库） */
function filterImages(paths) {
  var list = paths || [];
  if (!list.length) return Promise.resolve([]);
  return Promise.all(list.map(function (p) {
    return checkImage(p).then(function (r) { return r && r.ok ? p : null; });
  })).then(function (arr) {
    return arr.filter(function (p) { return !!p; });
  });
}

module.exports = {
  localCheck: localCheck,
  checkText: checkText,
  checkImage: checkImage,
  filterImages: filterImages,
  BLOCKED_WORDS: BLOCKED_WORDS,
  /* 便于 QA 缩短等待、也便于排查时按需调整 */
  setCloudTimeout: function (ms) {
    if (typeof ms === "number" && ms > 0) CLOUD_TIMEOUT_MS = ms;
    return CLOUD_TIMEOUT_MS;
  },
  CLOUD_TIMEOUT_MS: CLOUD_TIMEOUT_MS,
  IMAGE_MAX_B64: IMAGE_MAX_B64,
};
