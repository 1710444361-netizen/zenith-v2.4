/* utils/body.js —— 身体指标档案（PURE 自用工具版 · 仅本地存储，不上云）
 *
 * 数据模型 body_profile：
 *   { gender: "male|female", age, heightCm, weightKg,
 *     restingHR, bodyFatPct, muscleMassKg, updatedAt }
 *
 * 派生指标（纯计算，不改存储）：
 *   BMI        = kg / m^2（WHO + 中国标准分级）
 *   BMR        = Mifflin-St Jeor（physio.calcBMR）
 *   HRmax      = 208 - 0.7 × age（Tanaka 公式）
 *   VO2max     = 15.3 × HRmax / HRrest（Uth-Søvold 公式）
 *   TDEE       = BMR × 活动系数
 *
 * 存储：wx storage key "body_profile"（与 dao.js DB 解耦，纯离线）。
 */
"use strict";

var KEY_PROFILE = "body_profile";

var ACTIVITY_FACTORS = [
  { key: "sedentary",  name: "久坐",       factor: 1.2 },
  { key: "light",      name: "轻度活动",   factor: 1.375 },
  { key: "moderate",   name: "中度活动",   factor: 1.55 },
  { key: "active",     name: "高强度活动", factor: 1.725 },
];

var DEFAULT_PROFILE = {
  gender: "male",
  age: 30,
  heightCm: 170,
  weightKg: 65,
  restingHR: 60,
  bodyFatPct: 0,
  muscleMassKg: 0,
  activityKey: "moderate",
};

function newId() { return "bp_" + Date.now().toString(36); }

function loadProfile() {
  try {
    var raw = wx.getStorageSync(KEY_PROFILE);
    if (!raw) return Object.assign({}, DEFAULT_PROFILE);
    var p = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Object.assign({}, DEFAULT_PROFILE, p);
  } catch (e) { return Object.assign({}, DEFAULT_PROFILE); }
}

function saveProfile(patch) {
  var p = Object.assign(loadProfile(), patch || {}, { updatedAt: new Date().toISOString() });
  // 校验与收敛
  p.age = Math.max(10, Math.min(100, Number(p.age) || 30));
  p.heightCm = Math.max(100, Math.min(230, Number(p.heightCm) || 170));
  p.weightKg = Math.max(25, Math.min(200, Number(p.weightKg) || 65));
  p.restingHR = Math.max(35, Math.min(110, Number(p.restingHR) || 60));
  p.bodyFatPct = Math.max(0, Math.min(60, Number(p.bodyFatPct) || 0));
  p.muscleMassKg = Math.max(0, Math.min(120, Number(p.muscleMassKg) || 0));
  p.gender = p.gender === "female" ? "female" : "male";
  if (ACTIVITY_FACTORS.indexOf(p.activityKey) < 0 &&
      !ACTIVITY_FACTORS.some(function (a) { return a.key === p.activityKey; })) {
    p.activityKey = "moderate";
  }
  try { wx.setStorageSync(KEY_PROFILE, p); } catch (e) { /* 存储失败静默 */ }
  return p;
}

/* ============================================================
 * 派生指标（纯函数）
 * ========================================================== */

var physio = null;
function lazyPhysio() {
  if (!physio) physio = require("./physio");
  return physio;
}

/** BMI 与分级（中国标准：<18.5 偏瘦 / 18.5-24 正常 / 24-28 超重 / ≥28 肥胖） */
function calcBMI(weightKg, heightCm) {
  var h = (Number(heightCm) || 170) / 100;
  var w = Number(weightKg) || 65;
  var bmi = w / (h * h);
  var level, color;
  if (bmi < 18.5) { level = "偏瘦"; color = "#3FC970"; }
  else if (bmi < 24) { level = "正常"; color = "#FF6B00"; }
  else if (bmi < 28) { level = "超重"; color = "#FFB020"; }
  else { level = "肥胖"; color = "#FF5A5F"; }
  return { bmi: Math.round(bmi * 10) / 10, level: level, color: color };
}

/** 最大心率（Tanaka）：HRmax = 208 - 0.7 × age */
function calcHRmax(age) {
  return Math.round(208 - 0.7 * (Number(age) || 30));
}

/** VO2max 估算（Uth-Søvold）：15.3 × HRmax / HRrest */
function calcVO2max(age, restingHR) {
  var hrmax = calcHRmax(age);
  var rhr = Math.max(35, Number(restingHR) || 60);
  var vo2max = 15.3 * hrmax / rhr;
  var level;
  if (vo2max >= 55) level = "优秀";
  else if (vo2max >= 45) level = "良好";
  else if (vo2max >= 38) level = "中等";
  else if (vo2max >= 32) level = "及格";
  else level = "待提升";
  return { vo2max: Math.round(vo2max * 10) / 10, level: level, hrmax: hrmax };
}

/** 心率区间（按 HRmax 与静息心率储备 Karvonen） */
function hrZones(age, restingHR) {
  var hrmax = calcHRmax(age);
  var rhr = Math.max(35, Number(restingHR) || 60);
  var reserve = hrmax - rhr;
  var mk = function (lo, hi, name, key) {
    return {
      key: key, name: name,
      lo: Math.round(rhr + reserve * lo),
      hi: Math.round(rhr + reserve * hi),
    };
  };
  return [
    mk(0.50, 0.60, "热身恢复 Z1", "z1"),
    mk(0.60, 0.70, "燃脂耐力 Z2", "z2"),
    mk(0.70, 0.80, "有氧 Z3", "z3"),
    mk(0.80, 0.90, "阈值 Z4", "z4"),
    mk(0.90, 1.00, "无氧 Z5", "z5"),
  ];
}

/** 汇总：档案 + 全部派生指标 */
function computeMetrics(profile) {
  var p = profile || loadProfile();
  var bmiR = calcBMI(p.weightKg, p.heightCm);
  var bmr = lazyPhysio().calcBMR({
    weightKg: p.weightKg, heightCm: p.heightCm, age: p.age,
    gender: p.gender, bodyFatPct: p.bodyFatPct,
  });
  var vo2 = calcVO2max(p.age, p.restingHR);
  var af = ACTIVITY_FACTORS.find(function (a) { return a.key === p.activityKey; }) || ACTIVITY_FACTORS[2];
  var tdee = Math.round(bmr * af.factor);
  // 体脂可算瘦体重
  var leanKg = p.bodyFatPct > 0 ? Math.round((p.weightKg * (1 - p.bodyFatPct / 100)) * 10) / 10 : 0;
  return {
    bmi: bmiR,
    bmr: bmr,
    tdee: tdee,
    activityName: af.name,
    vo2max: vo2.vo2max,
    vo2Level: vo2.level,
    hrmax: vo2.hrmax,
    restingHR: p.restingHR,
    leanKg: leanKg,
    zones: hrZones(p.age, p.restingHR),
  };
}

module.exports = {
  KEY_PROFILE: KEY_PROFILE,
  ACTIVITY_FACTORS: ACTIVITY_FACTORS,
  DEFAULT_PROFILE: DEFAULT_PROFILE,
  loadProfile: loadProfile,
  saveProfile: saveProfile,
  calcBMI: calcBMI,
  calcHRmax: calcHRmax,
  calcVO2max: calcVO2max,
  hrZones: hrZones,
  computeMetrics: computeMetrics,
};
