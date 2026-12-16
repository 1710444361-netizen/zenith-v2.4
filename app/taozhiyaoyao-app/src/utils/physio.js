/* utils/physio.js —— 体能登记 + 消耗热量/水分/摄氧量计算（PURE 自用工具版）
 *
 * 数据来源：
 *   - ACSM 运动代谢当量（METs）表
 *   - 出汗率：基础值 × 活动系数 × 高温系数 × 湿度系数（户外经验）
 *   - HR-VO2 经验公式：VO2 ≈ (HR - 60) × 0.6 + 15（ml/kg/min）
 *   - VO2Max：基于年龄性别经验公式
 *
 * 存储：wx storage key "physio_log"，保留最近 200 条
 */
"use strict";

var KEY_PHYSIOLOG = "physio_log";

var METS = {
  hike_day: 4.3, hike_alpine: 6.0, hike_camping: 6.5, scrambling: 7.0,
  snow_mountain: 8.0, alpine_climb: 8.5, cycling: 8.0, trailrun: 10.0,
  skiing: 7.0, diving: 7.0, moto: 3.5
};

var BASE_SWEAT_ML_H = {
  hike_day: 500, hike_alpine: 700, hike_camping: 650, scrambling: 900,
  snow_mountain: 800, alpine_climb: 1000, cycling: 800, trailrun: 1100,
  skiing: 700, diving: 600, moto: 400
};

function newId() { return "ph_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

function loadAll() {
  try {
    var raw = wx.getStorageSync(KEY_PHYSIOLOG);
    if (!raw) return [];
    return typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch (e) { return []; }
}

function saveAll(arr) {
  try { wx.setStorageSync(KEY_PHYSIOLOG, arr); return true; } catch (e) { return false; }
}

/* ============================================================
 * 一、热量消耗（METs 模型）
 * ========================================================== */
function calcCaloriesBurn(opts) {
  opts = opts || {};
  var activityType = opts.activityType || "hike_day";
  var hours = Math.max(0, Number(opts.hours) || 0);
  var weightKg = Math.max(20, Number(opts.weightKg) || 65);
  var packKg = Math.max(0, Number(opts.packKg) || 0);
  var ascentM = Math.max(0, Number(opts.ascentM) || 0);
  var baseMET = METS[activityType] || 5.0;
  // 负重加成：每额外 1kg 体重 +0.5 MET（粗略模型）
  var loadMET = (packKg / weightKg) * 1.5;
  // 爬升加成：每 1000m 上升 +1 MET
  var ascentMET = ascentM / 1000;
  var totalMET = baseMET + loadMET + ascentMET;
  var baseKcal = baseMET * weightKg * hours;
  var loadKcal = loadMET * weightKg * hours;
  var ascentKcal = ascentMET * weightKg * hours;
  var totalKcal = baseKcal + loadKcal + ascentKcal;
  return {
    met: Math.round(totalMET * 100) / 100,
    baseKcal: Math.round(baseKcal),
    loadKcal: Math.round(loadKcal),
    ascentKcal: Math.round(ascentKcal),
    totalKcal: Math.round(totalKcal),
    totalKj: Math.round(totalKcal * 4.184)
  };
}

/* ============================================================
 * 二、水分流失（出汗率模型）
 * ========================================================== */
function calcFluidLoss(opts) {
  opts = opts || {};
  var activityType = opts.activityType || "hike_day";
  var hours = Math.max(0, Number(opts.hours) || 0);
  var hot = !!opts.hot;
  var humidity = Math.max(0, Math.min(1, Number(opts.humidity) || 0.5));
  var base = BASE_SWEAT_ML_H[activityType] || 600;
  var actCoef = hours > 8 ? 1.25 : (hours > 4 ? 1.1 : 1.0);
  var hotCoef = hot ? 1.25 : 1.0;
  var humCoef = 1.0 + (humidity - 0.5) * 0.2;
  var rate = base * actCoef * hotCoef * humCoef;
  var total = rate * hours;
  return {
    baseRateMlH: base,
    sweatRateMlH: Math.round(rate),
    sweatRateLh: Math.round(rate / 100) / 10,
    perHourMl: Math.round(rate),
    totalMl: Math.round(total),
    totalL: Math.round(total / 100) / 10,
    hot: hot,
    humidity: humidity
  };
}

/* ============================================================
 * 三、摄氧量估算（HR-VO2 经验公式）
 * ========================================================== */
function calcVO2(opts) {
  opts = opts || {};
  var heartRate = Math.max(0, Number(opts.heartRate) || 0);
  var age = Math.max(10, Number(opts.age) || 30);
  var gender = opts.gender === "female" ? "female" : "male";
  if (heartRate <= 0) {
    return { vo2: 0, vo2Max: 0, intensity: 0, zone: "无数据" };
  }
  var vo2 = (heartRate - 60) * 0.6 + 15;
  var vo2Max = 60 - 0.4 * age + (gender === "female" ? -5 : 5);
  vo2Max = Math.max(30, vo2Max);
  var intensity = Math.min(100, Math.round(vo2 / vo2Max * 100));
  var zone = "恢复";
  if (intensity >= 95) zone = "无氧";
  else if (intensity >= 85) zone = "阈值";
  else if (intensity >= 70) zone = "有氧";
  else if (intensity >= 50) zone = "燃脂";
  else if (intensity >= 30) zone = "基础";
  return {
    vo2: Math.round(vo2 * 10) / 10,
    vo2Max: Math.round(vo2Max * 10) / 10,
    intensity: intensity,
    zone: zone
  };
}

/* ============================================================
 * 四、体能登记
 * ========================================================== */
function physioRecord(sessionId, entry) {
  if (!sessionId) return { ok: false, msg: "缺少活动 session id" };
  var arr = loadAll();
  var rec = {
    id: newId(),
    sessionId: sessionId,
    time: (entry && entry.time) || new Date().toISOString(),
    heartRate: Math.max(0, Math.min(220, Number(entry && entry.heartRate) || 0)),
    bodyTemp: Math.max(34, Math.min(42, Number(entry && entry.bodyTemp) || 0)),
    fatigueScore: Math.min(10, Math.max(0, Number(entry && entry.fatigueScore) || 0)),
    feeling: String((entry && entry.feeling) || "").slice(0, 40),
    note: String((entry && entry.note) || "").slice(0, 100)
  };
  arr.unshift(rec);
  saveAll(arr.slice(0, 200));
  return { ok: true, record: rec };
}

function physioList(sessionId) {
  var all = loadAll();
  if (sessionId) return all.filter(function (r) { return r.sessionId === sessionId; });
  return all;
}

function physioDelete(id) {
  var arr = loadAll();
  var idx = arr.findIndex(function (x) { return x.id === id; });
  if (idx < 0) return { ok: false, msg: "记录不存在" };
  arr.splice(idx, 1);
  saveAll(arr);
  return { ok: true };
}

function physioClear(sessionId) {
  if (!sessionId) return { ok: false, msg: "缺少 sessionId" };
  var arr = loadAll();
  arr = arr.filter(function (r) { return r.sessionId !== sessionId; });
  saveAll(arr);
  return { ok: true };
}

/* ============================================================
 * 五、综合建议（热量/水分/钠/心率）
 * ========================================================== */
function physioAdvice(opts) {
  opts = opts || {};
  var intake = opts.intake || { kcal: 0, waterMl: 0, sodiumMg: 0 };
  var burn = opts.burn || { totalKcal: 0 };
  var fluid = opts.fluid || { totalMl: 0 };
  var vo2 = opts.vo2 || { intensity: 0 };
  var elapsedHours = Math.max(0, Number(opts.elapsedHours) || 0);
  var kcalGap = burn.totalKcal - intake.kcal;
  var waterGap = fluid.totalMl - intake.waterMl;
  var sodiumTarget = Math.round(fluid.totalMl * 0.4);
  var sodiumGap = sodiumTarget - intake.sodiumMg;
  var advice = [];
  if (kcalGap > 400) advice.push({ level: "warn", text: "热量缺口 " + kcalGap + " kcal，建议补充碳水" });
  else if (kcalGap < -400) advice.push({ level: "warn", text: "热量盈余 " + (-kcalGap) + " kcal，强度可能偏低" });
  if (waterGap > 400) advice.push({ level: "warn", text: "水分缺口 " + Math.round(waterGap) + " ml，建议立即补水" });
  if (sodiumGap > 200) advice.push({ level: "info", text: "钠缺口 " + sodiumGap + " mg，建议盐丸" });
  if (vo2.intensity >= 85) advice.push({ level: "bad", text: "高强度区（" + vo2.intensity + "%），注意心率" });
  if (elapsedHours >= 4 && intake.kcal === 0) advice.push({ level: "bad", text: "已活动 " + elapsedHours.toFixed(1) + " 小时未进食，建议补给" });
  if (advice.length === 0) advice.push({ level: "ok", text: "摄入与消耗均衡" });
  return {
    kcalGap: kcalGap,
    waterGap: Math.round(waterGap),
    sodiumGap: sodiumGap,
    advice: advice
  };
}

module.exports = {
  KEY_PHYSIOLOG: KEY_PHYSIOLOG,
  METS: METS,
  BASE_SWEAT_ML_H: BASE_SWEAT_ML_H,
  calcCaloriesBurn: calcCaloriesBurn,
  calcFluidLoss: calcFluidLoss,
  calcVO2: calcVO2,
  physioRecord: physioRecord,
  physioList: physioList,
  physioDelete: physioDelete,
  physioClear: physioClear,
  physioAdvice: physioAdvice
};
/* ============================================================
 * 六、进阶消耗评估（结合身体档案 + 环境 + 路程难度）
 * 数据来源：
 *   - BMR（Mifflin-St Jeor 公式，1990）
 *   - 体脂率/骨骼肌 调整系数（ACE/CSEP 立场）
 *   - 高海拔/低温/风速 校正（ACSM Position Stand）
 *   - 越野跑/越野徒步 经验公式（训练科学 Vol.48）
 * ========================================================== */

/** BMR（Mifflin-St Jeor） */
function calcBMR(opts) {
  opts = opts || {};
  var weightKg = Math.max(20, Number(opts.weightKg) || 65);
  var heightCm = Math.max(100, Number(opts.heightCm) || 170);
  var age = Math.max(10, Number(opts.age) || 30);
  var gender = opts.gender === "female" ? "female" : "male";
  var base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  var bmr = gender === "female" ? base - 161 : base + 5;
  // 体脂率/骨骼肌 校正（粗略）
  var bodyFat = Number(opts.bodyFatPct) || 0;
  if (bodyFat > 0 && (bodyFat < 8 || bodyFat > 35)) {
    // 异常值轻调
    var adjust = (bodyFat - 18) * 0.3; // 男 18% / 女 25% 基准
    bmr += adjust;
  }
  return Math.round(bmr);
}

/** 环境因素综合校正系数
 * 温度：< 5°C + 15%（寒战产热）; 5~15°C + 8%; 15~25°C 基准 1.0; 25~32°C + 8%; > 32°C + 15%
 * 风速：> 5 m/s + 10%（风寒）
 * 海拔：> 3000m 每 +1000m + 8%（基础代谢提升）
 * 湿度：> 70% 水分流失 + 20%
 */
function envFactor(opts) {
  opts = opts || {};
  var tempC = Number(opts.tempC);
  var windMs = Number(opts.windMs) || 0;
  var altitudeM = Number(opts.altitudeM) || 0;
  var humidity = Math.max(0, Math.min(1, Number(opts.humidity) || 0.5));
  var calFactor = 1.0;
  var waterFactor = 1.0;
  if (isFinite(tempC)) {
    if (tempC < 5) calFactor += 0.15;
    else if (tempC < 15) calFactor += 0.08;
    else if (tempC > 32) { calFactor += 0.15; waterFactor += 0.10; }
    else if (tempC > 25) { calFactor += 0.05; waterFactor += 0.05; }
  }
  if (windMs > 8) calFactor += 0.10;
  else if (windMs > 5) calFactor += 0.05;
  if (altitudeM > 3000) calFactor += (altitudeM - 3000) / 1000 * 0.08;
  if (humidity > 0.7) waterFactor += (humidity - 0.7) * 0.4;
  return { calFactor: Math.round(calFactor * 100) / 100, waterFactor: Math.round(waterFactor * 100) / 100 };
}

/** 路程难度评分 → MET 加成 */
function terrainMET(opts) {
  opts = opts || {};
  var distanceKm = Math.max(0, Number(opts.distanceKm) || 0);
  var ascentM = Math.max(0, Number(opts.ascentM) || 0);
  var descentM = Math.max(0, Number(opts.descentM) || 0);
  var terrain = String(opts.terrain || "");
  // 每 100m 爬升 + 0.3 MET；每 1km 距离 + 0.05 MET
  var metAdd = (ascentM / 100) * 0.3 + (distanceKm * 0.05);
  if (terrain.indexOf("碎石") >= 0 || terrain.indexOf("rock") >= 0 || terrain.indexOf("scramble") >= 0) metAdd += 1.0;
  if (terrain.indexOf("雪") >= 0 || terrain.indexOf("snow") >= 0) metAdd += 1.2;
  if (terrain.indexOf("沙") >= 0 || terrain.indexOf("sand") >= 0) metAdd += 0.6;
  return Math.round(metAdd * 100) / 100;
}

/** 进阶消耗评估（结合身体档案 + 环境 + 路程难度） */
function advancedEval(opts) {
  opts = opts || {};
  var weightKg = Number(opts.weightKg) || 65;
  var heightCm = Number(opts.heightCm) || 170;
  var age = Number(opts.age) || 30;
  var gender = opts.gender === "female" ? "female" : "male";
  var bodyFat = Number(opts.bodyFatPct) || 0;
  var muscleMass = Number(opts.muscleMassKg) || 0;
  var packKg = Number(opts.packKg) || 0;
  var distanceKm = Number(opts.distanceKm) || 0;
  var ascentM = Number(opts.ascentM) || 0;
  var descentM = Number(opts.descentM) || 0;
  var hours = Math.max(0.1, Number(opts.hours) || 4);
  var tempC = Number(opts.tempC);
  var windMs = Number(opts.windMs) || 0;
  var altitudeM = Number(opts.altitudeM) || 0;
  var humidity = Number(opts.humidity) || 0.5;
  var hot = !!opts.hot || (isFinite(tempC) && tempC > 25);
  var activityType = opts.activityType || "hike_alpine";

  var bmr = calcBMR({ weightKg: weightKg, heightCm: heightCm, age: age, gender: gender, bodyFatPct: bodyFat });
  var env = envFactor({ tempC: tempC, windMs: windMs, altitudeM: altitudeM, humidity: humidity });
  var terrainAdd = terrainMET({ distanceKm: distanceKm, ascentM: ascentM, descentM: descentM, terrain: opts.terrain });
  var baseBurn = calcCaloriesBurn({
    activityType: activityType, hours: hours,
    weightKg: weightKg, packKg: packKg, ascentM: ascentM
  });
  var totalKcal = Math.round(baseBurn.totalKcal * env.calFactor + terrainAdd * weightKg * hours);
  var baseFluid = calcFluidLoss({ activityType: activityType, hours: hours, hot: hot, humidity: humidity });
  var totalWaterMl = Math.round(baseFluid.totalMl * env.waterFactor);

  // 自动建议（精细化）
  var carbPerHour = Math.round(totalKcal * 0.65 / hours); // 65% 来自碳水
  var carbG = Math.round(carbPerHour / 4); // 4 kcal/g
  var waterPerHour = Math.round(totalWaterMl / hours);
  var sodiumPerHour = Math.round(waterPerHour * 0.4); // 400mg/L

  // 时间分段（前/中/后段，热量分布略不均）
  var segments = [
    { stage: "前 1/3", carbsG: Math.round(carbG * 0.9), waterMl: Math.round(waterPerHour * 0.9), note: "起步补碳水 + 水" },
    { stage: "中 1/3", carbsG: Math.round(carbG * 1.1), waterMl: Math.round(waterPerHour * 1.1), note: "主段 · 高频少量补给" },
    { stage: "后 1/3", carbsG: Math.round(carbG * 1.0), waterMl: Math.round(waterPerHour * 1.0), note: "收尾 · 维持强度" }
  ];

  var tips = [];
  if (ascentM > 800) tips.push({ level: "warn", text: "总爬升 " + ascentM + " m，建议每 30 分钟补给 25g 碳水" });
  if (altitudeM > 3500) tips.push({ level: "warn", text: "高海拔 " + altitudeM + " m，能量需求 +" + Math.round(env.calFactor * 100 - 100) + "%" });
  if (isFinite(tempC) && tempC > 30) tips.push({ level: "warn", text: "高温环境，水分需求 +" + Math.round(env.waterFactor * 100 - 100) + "%" });
  if (isFinite(tempC) && tempC < 5) tips.push({ level: "info", text: "低温环境，热量消耗 +" + Math.round(env.calFactor * 100 - 100) + "%，注意保暖" });
  if (windMs > 8) tips.push({ level: "info", text: "大风环境，风寒效应 +10% 热量消耗" });
  if (muscleMass > 0 && muscleMass / weightKg > 0.45) tips.push({ level: "ok", text: "骨骼肌占比 " + Math.round(muscleMass / weightKg * 100) + "%，基础代谢良好" });
  if (bodyFat > 0 && bodyFat > 25) tips.push({ level: "info", text: "体脂率 " + bodyFat + "%，长距离建议加强补给" });
  if (packKg > weightKg * 0.25) tips.push({ level: "bad", text: "背包超体重 25%，负重过大，建议分装" });
  if (tips.length === 0) tips.push({ level: "ok", text: "消耗与补给参数合理" });

  return {
    bmr: bmr,
    calFactor: env.calFactor,
    waterFactor: env.waterFactor,
    terrainMET: terrainAdd,
    totalKcal: totalKcal,
    totalKj: Math.round(totalKcal * 4.184),
    totalWaterMl: totalWaterMl,
    totalWaterL: Math.round(totalWaterMl / 100) / 10,
    perHour: { carbsG: carbG, waterMl: waterPerHour, sodiumMg: sodiumPerHour },
    segments: segments,
    tips: tips
  };
}

module.exports.calcBMR = calcBMR;
module.exports.envFactor = envFactor;
module.exports.terrainMET = terrainMET;
module.exports.advancedEval = advancedEval;
