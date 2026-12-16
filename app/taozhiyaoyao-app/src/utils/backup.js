/* utils/backup.js —— 数据备份 / 恢复（纯本地版的救命绳）
 *
 * 背景：PURE 版所有数据都在本机 storage。换手机、卸载小程序、用户清缓存
 *      都会一次性归零，且不可恢复。这里提供最小可用的导出 / 恢复能力。
 *
 * 设计取舍：
 *   - 不硬编码 key 列表，用 getStorageInfoSync 枚举 —— 以后新增字段自动覆盖，
 *     不会因为漏加一处就静默丢数据。
 *   - 剪贴板作为传输通道：小程序沙箱里没有「用户可访问的文件」，
 *     剪贴板是唯一能让用户把数据拿出去的手段。
 *   - 运行态 activity_session 不入备份：它是「正在走」的临时状态，
 *     恢复它只会制造怪异的中间态。
 */
"use strict";

var FORMAT = "taozhiyaoyao-backup";
var VERSION = 1;
/* 运行态数据：体积大且无长期价值，不进备份也不参与恢复 */
var SKIP = { activity_session: true };

function _keys() {
  var info = {};
  try { info = wx.getStorageInfoSync() || {}; } catch (e) { info = {}; }
  return (info.keys || []).filter(function (k) { return !SKIP[k]; });
}

/** 导出：返回可直接 JSON.stringify 的对象 */
function exportAll() {
  var data = {};
  _keys().forEach(function (k) {
    try {
      var v = wx.getStorageSync(k);
      if (v === undefined || v === null) return;
      JSON.stringify(v);            // 先试序列化：坏数据（循环引用）直接跳过，不让整份备份失败
      data[k] = v;
    } catch (e) { /* 跳过个别坏 key */ }
  });
  return {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    app: "逃之幺幺 · 户外装备手册",
    note: "纯本地版数据备份。恢复时在小程序「我的 - 数据管理」粘贴此内容。",
    keyCount: Object.keys(data).length,
    data: data,
  };
}

/** 导出为字符串（写剪贴板用） */
function exportText() { return JSON.stringify(exportAll()); }

/** 解析并校验备份文本 */
function parse(text) {
  var obj = null;
  try { obj = JSON.parse(String(text || "").trim()); }
  catch (e) { return { ok: false, msg: "内容不是合法 JSON" }; }
  if (!obj || obj.format !== FORMAT) return { ok: false, msg: "不是本小程序的备份内容" };
  if (!obj.data || typeof obj.data !== "object") return { ok: false, msg: "备份内容为空" };
  var n = Object.keys(obj.data).length;
  if (!n) return { ok: false, msg: "备份里没有任何数据" };
  return { ok: true, bundle: obj, keyCount: n, exportedAt: obj.exportedAt || "" };
}

/**
 * 恢复备份。
 *   opts.replace —— 先清掉现有数据（运行态除外）再写入，默认 false（逐 key 覆盖）
 *   opts.reload  —— 写完后的回调，通常传 dao.dbLoad 让内存库同步
 */
function restore(text, opts) {
  opts = opts || {};
  var p = parse(text);
  if (!p.ok) return p;
  var bundle = p.bundle;
  var written = 0, failed = [];

  if (opts.replace) {
    _keys().forEach(function (k) {
      try { wx.removeStorageSync(k); } catch (e) {}
    });
  }
  Object.keys(bundle.data).forEach(function (k) {
    if (SKIP[k]) return;
    try { wx.setStorageSync(k, bundle.data[k]); written++; }
    catch (e) { failed.push(k); }
  });
  if (!written) return { ok: false, msg: "恢复失败：写入被拒绝（可能超出存储配额）" };

  if (typeof opts.reload === "function") { try { opts.reload(); } catch (e) {} }
  _syncModules();

  return {
    ok: true, written: written, failed: failed,
    exportedAt: bundle.exportedAt || "",
    partial: failed.length > 0,
  };
}

/** 恢复后同步各模块的内存态 —— 不做这一步，「恢复成功」但界面还是空的。
 *  两个必须处理的缓存：
 *    - dao.DB 是模块级对象，不重读 storage 就还是旧数据；
 *    - plan.js 有 300ms 进程内缓存，不显式失效则短时间内仍读到旧行程。 */
function _syncModules() {
  try { require("./dao.js").dbLoad(); } catch (e) {}
  try {
    var p = require("./plan.js");
    if (typeof p.planInvalidate === "function") p.planInvalidate();
  } catch (e) {}
}

/** 存储占用概览（微信 currentSize / limitSize 单位为 KB） */
function summary() {
  var info = {};
  try { info = wx.getStorageInfoSync() || {}; } catch (e) { info = {}; }
  var used = Number(info.currentSize) || 0;
  var limit = Number(info.limitSize) || 10240;
  return {
    keyCount: (info.keys || []).length,
    usedKb: Math.round(used * 10) / 10,
    limitKb: limit,
    pct: limit > 0 ? Math.min(100, Math.round(used / limit * 100)) : 0,
    warn: limit > 0 && used / limit > 0.8,
  };
}

module.exports = {
  FORMAT: FORMAT, VERSION: VERSION, SKIP: SKIP,
  exportAll: exportAll, exportText: exportText,
  parse: parse, restore: restore, summary: summary,
};
