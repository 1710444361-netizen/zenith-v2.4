/* utils/util.js —— 工具函数（源自 H5 第 2 节；userLevelIndex 移至 dao，starsShow 换 starStr） */
"use strict";

var C = require("./constants");

/** 生成短 ID */
function genId(prefix) {
  return prefix + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** 当前时间 ISO 字符串（默认 0 偏移；用本地日历当作集合时间） */
function nowISO(offsetDays) {
  var d = new Date();
  if (offsetDays) d.setDate(d.getDate() + offsetDays);
  d.setHours(d.getHours() + 8); // 友好默认：本地时区 +8
  return d.toISOString();
}

/** n 天后（或 n 为负表示前）指定小时的本地时间，格式 YYYY-MM-DDTHH:mm */
function daysFromNow(n, hour, minute) {
  var d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(hour, minute || 0, 0, 0);
  return fmtDate(d) + "T" + fmtHM(d);
}

/** YYYY-MM-DD */
function fmtDate(d) {
  var p = function (x) { return String(x).padStart(2, "0"); };
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}
/** HH:mm */
function fmtHM(d) {
  var p = function (x) { return String(x).padStart(2, "0"); };
  return p(d.getHours()) + ":" + p(d.getMinutes());
}

/** 友好时间显示：M月D日 HH:mm */
function fmtTime(iso) {
  if (!iso) return "";
  var d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  var p = function (x) { return String(x).padStart(2, "0"); };
  return (d.getMonth() + 1) + "月" + d.getDate() + "日 " + p(d.getHours()) + ":" + p(d.getMinutes());
}

/** HH:mm 显示（分钟数 → 时钟） */
function fmtClock(mins) {
  var m = Math.round(mins);
  var h = Math.floor(m / 60), mm = m % 60;
  var p = function (x) { return String(x).padStart(2, "0"); };
  return p(h) + ":" + p(mm);
}

/** 相对时间（消息列表用） */
function fmtRelative(iso) {
  var diff = Date.now() - new Date(iso).getTime();
  var m = Math.floor(diff / 60000);
  if (m < 1) return "刚刚";
  if (m < 60) return m + " 分钟前";
  var h = Math.floor(m / 60);
  if (h < 24) return h + " 小时前";
  var day = Math.floor(h / 24);
  if (day < 30) return day + " 天前";
  return fmtTime(iso);
}

/** 18 位身份证校验（含 GB11643 校验码算法） */
function validateIdCard(code) {
  if (!/^\d{17}[\dXx]$/.test(code)) return false;
  var weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  var checkChars = "10X98765432";
  var sum = 0;
  for (var i = 0; i < 17; i++) sum += Number(code.charAt(i)) * weights[i];
  return checkChars.charAt(sum % 11) === code.charAt(17).toUpperCase();
}

/** 为 17 位数字补全校验码（种子数据用） */
function withCheckDigit(id17) {
  var weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  var checkChars = "10X98765432";
  var sum = 0;
  for (var i = 0; i < 17; i++) sum += Number(id17.charAt(i)) * weights[i];
  return id17 + checkChars.charAt(sum % 11);
}

/** 身份证脱敏显示 */
function maskIdCard(code) {
  if (!code || code.length < 10) return "****";
  return code.slice(0, 4) + "**********" + code.slice(-4);
}

/** 昵称转头像底色（v2 暗色系调色板） */
function avatarColor(seed) {
  var palette = ["#3FC970", "#FF6B00", "#3FC970", "#FFB020", "#FFC958", "#FF6B00", "#FF5A5F", "#3FC970"];
  var h = 0;
  for (var i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 9973;
  return palette[h % palette.length];
}

/** 五星显示（纯文本，WXML 直接渲染；分数 1-5） */
function starStr(score) {
  var v = Math.round(score);
  var s = "";
  for (var i = 1; i <= 5; i++) s += i <= v ? "★" : "☆";
  return s;
}

/** 配置查找辅助 */
function activityOf(key) {
  return C.ACTIVITY_TYPES.find(function (a) { return a.key === key; }) || { key: key, name: key, icon: "target", color: "#5C6270", quant: false, minLevel: 0 };
}
function difficultyOf(key) {
  return C.DIFFICULTIES.find(function (d) { return d.key === key; }) || C.DIFFICULTIES[0];
}
/** 难度 key → 级别序号 1-6 */
function levelIndex(key) {
  var idx = C.DIFFICULTIES.findIndex(function (d) { return d.key === key; });
  return idx < 0 ? 1 : idx + 1;
}
function terrainOf(key) {
  return C.TERRAIN_TYPES.find(function (t) { return t.key === key; }) || C.TERRAIN_TYPES[1];
}
function roleOf(key) {
  return C.TEAM_ROLES.find(function (r) { return r.key === key; }) || null;
}
function gearById(id) {
  return C.GEAR_LIBRARY.find(function (g) { return g.id === id; }) || null;
}

module.exports = {
  genId: genId,
  nowISO: nowISO,
  daysFromNow: daysFromNow,
  fmtDate: fmtDate,
  fmtHM: fmtHM,
  fmtTime: fmtTime,
  fmtClock: fmtClock,
  fmtRelative: fmtRelative,
  validateIdCard: validateIdCard,
  withCheckDigit: withCheckDigit,
  maskIdCard: maskIdCard,
  avatarColor: avatarColor,
  starStr: starStr,
  activityOf: activityOf,
  difficultyOf: difficultyOf,
  levelIndex: levelIndex,
  terrainOf: terrainOf,
  roleOf: roleOf,
  gearById: gearById,
};
