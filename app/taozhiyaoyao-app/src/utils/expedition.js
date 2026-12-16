/* utils/expedition.js —— 远征计算引擎（纯函数层，不依赖 wx，可离线 QA）
 *
 * 定位：行程准备 + 出发实时 的统一计算内核。
 * 不改动 utils/pro.js 的既有模型，本模块为「更严格的专业模型」补充层。
 *
 * ── 公式来源 ──────────────────────────────────────────────
 * 1. 能耗：Pandolf 负重行军方程（Pandolf et al. 1977, USARIEM）
 *    M = 1.5W + 2.0(W+L)(L/W)² + η(W+L)(1.5V² + 0.35VG)
 *    kcal = M × 0.01433 × 时长(min)
 *    野外实测修正 ×1.15（4.5~5.5km/h）/ ×1.25（其他速度）
 * 2. 出汗率：ACSM 立场声明 + WMS 高海拔补液共识
 *    K_temp: <10℃ 0.8 / 10-20 1.0 / 20-25 1.1 / 25-30 1.25 / 30-35 1.45 / >35 1.6
 *    K_alt:  >2500m 每日 +1.0~1.5L（呼吸失水为海平面 2 倍）
 *    K_load: 负重 >20% 体重 ×1.1~1.2
 *    胃肠吸收硬上限 800~1000 mL/h；体重丢失控制在 <2%
 * 3. 碳水：Jeukendrup 阶梯模型 + ISSN 2019 超马立场
 *    <1.25h 30 / <2.5h 45 / <3h 75 / ≥3h 90 g/h（≥60 需葡萄糖:果糖 2:1）
 *    长程下调：2.5-6h 60-75 / 6-12h 40-60 / 12-24h 30-50
 *    超马 >6h 追加蛋白 5-10 g/h，总热量 150-400 kcal/h
 * 4. 钠：ACSM/AND/DC 300-600 mg/h（高温 500-1000）；
 *    汗钠均值 ~900 mg/L（个体 175-1512）
 * 5. 配速：Naismith 1892（5km/h + 1h/600m 爬升）→ Scarf 等效距离 8:1
 *    Langmuir 1984 下坡修正：5°-12° 每 300m 下降 -10min；>12° +10min
 *    团队基准 4km/h + 1h/450m
 * 6. 海拔：Buskirk —— >1500m 起每 1000m VO₂max -10%；习服后部分恢复
 *    3000m: 未习服 -18% / 习服 -11%；4000m: -26% / -17%；5000m: -34% / -25%
 * 7. 心率：Tanaka HRmax = 208 - 0.7×年龄；Karvonen 靶心率；
 *    五区 50-60/60-70/70-80/80-90/90-100 %HRmax；LT1≈75%、LT2≈85%
 *    超长距离建议维持 Z1-Z2（60-75% HRmax）
 * 8. 负重：单日 ≤10% 体重、多日 ≤20%（25% 警戒）；
 *    下坡髌股关节压力 3-4 倍体重（陡降 7-8 倍）；负重 >20% 再 +20-35%；
 *    登山杖可减 12-25%
 * 9. 训练负荷：Banister TRIMP；ACWR 甜区 0.8-1.3，>1.5 危险
 */
"use strict";

/* ============================================================
 * 零、基础常量与工具
 * ========================================================== */

function round(v, n) {
  var p = Math.pow(10, n || 0);
  return Math.round(Number(v) * p) / p;
}
function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
function num(v, dft) { var n = Number(v); return isFinite(n) ? n : (dft || 0); }

/** 运动类型基线：
 *  met = MET 值 · pace = 平路基准速度 km/h（Naismith 5km/h 为参照，专项下调）
 *  load = 是否适用 Pandolf 负重行军模型 · heavyLoad = 该类活动单日也允许 20% 负重 */
var ACTIVITY_BASE = {
  hike_day:     { name: "单日徒步",     met: 4.3,  pace: 4.8,  load: true,  heavyLoad: false, icon: "boot" },
  hike_alpine:  { name: "高海拔徒步",   met: 6.0,  pace: 4.5,  load: true,  heavyLoad: true,  icon: "mountain" },
  hike_camping: { name: "重装露营",     met: 6.5,  pace: 4.3,  load: true,  heavyLoad: true,  icon: "tent" },
  scrambling:   { name: "技术地形/攀爬", met: 7.0,  pace: 3.2,  load: true,  heavyLoad: true,  icon: "climb" },
  snow_mountain:{ name: "雪山攀登",     met: 8.0,  pace: 2.8,  load: true,  heavyLoad: true,  icon: "mountain" },
  alpine_climb: { name: "高山攀登",     met: 8.5,  pace: 2.2,  load: true,  heavyLoad: true,  icon: "rock" },
  cycling:      { name: "骑行",         met: 8.0,  pace: 20.0, load: false, heavyLoad: false, icon: "bike" },
  trailrun:     { name: "越野跑",       met: 10.0, pace: 9.0,  load: true,  run: true, heavyLoad: false, icon: "run" },
  skiing:       { name: "滑雪",         met: 7.0,  pace: 25.0, load: false, heavyLoad: false, icon: "ski" },
  diving:       { name: "潜水",         met: 7.0,  pace: 0,    load: false, heavyLoad: false, icon: "dive" },
  moto:         { name: "摩旅",         met: 3.5,  pace: 45.0, load: false, heavyLoad: false, icon: "moto" },
};

/** 海拔对「次最大强度配速」的传导阻尼。
 *  VO₂max 的衰减不会 1:1 变成配速损失——徒步属于次最大有氧强度，
 *  实测配速下降约为 VO₂max 衰减的 35%~45%，此处取 0.4。 */
var ALT_PACE_DAMPING = 0.4;

/** Pandolf 地形系数 η（USARIEM） */
var TERRAIN_ETA = {
  paved:     1.0,   // 沥青/石板
  dirt:      1.1,   // 土路
  gravel:    1.2,   // 碎石/轻灌木
  bushwhack: 1.5,   // 重灌木
  technical: 1.5,   // 技术地形
  soft:      2.1,   // 松沙
  snow:      1.3,   // 雪地（+ 0.082×下陷深度 cm）
  swamp:     1.8,
};
var TERRAIN_NAMES = {
  paved: "铺装石阶", dirt: "土路", gravel: "碎石", bushwhack: "横切密灌",
  technical: "技术地形", soft: "松软沙雪", snow: "雪地", swamp: "沼泽",
};

/** 气温修正（行业通用，非权威统一发布值，已做成可调参数） */
var TEMP_BANDS = [
  { max: 0,   k: 0.75, name: "严寒" },
  { max: 10,  k: 0.80, name: "寒冷" },
  { max: 20,  k: 1.00, name: "凉爽" },
  { max: 25,  k: 1.10, name: "温和" },
  { max: 30,  k: 1.25, name: "偏热" },
  { max: 35,  k: 1.45, name: "炎热" },
  { max: 999, k: 1.60, name: "酷热" },
];

/** 海拔 VO₂max 衰减表（Buskirk；acclim = 习服 14 天以上） */
var ALT_BANDS = [
  { alt: 0,    raw: 0,  acclim: 0 },
  { alt: 1500, raw: 8,  acclim: 5 },
  { alt: 2000, raw: 10, acclim: 5 },
  { alt: 3000, raw: 18, acclim: 11 },
  { alt: 4000, raw: 26, acclim: 17 },
  { alt: 5000, raw: 34, acclim: 25 },
  { alt: 6000, raw: 42, acclim: 32 },
  { alt: 7000, raw: 50, acclim: 40 },
  { alt: 8000, raw: 58, acclim: 48 },
];

/* ============================================================
 * 一、能耗：Pandolf 负重行军方程
 * ========================================================== */

/**
 * Pandolf 代谢率（瓦）。
 * @param {{weightKg,loadKg,speedKmh,gradePct,terrainKey,snowDepthCm}} inp
 * @returns {{watts, kcalPerHour, kcalTotal, level, note}} 需配合 minutes
 */
function pandolfMetabolic(inp) {
  var W = Math.max(20, num(inp.weightKg, 65));
  var L = clamp(num(inp.loadKg, 0), 0, 50);
  var V = clamp(num(inp.speedKmh, 4.5), 0.5, 7.9) / 3.6; // m/s
  var G = clamp(num(inp.gradePct, 0), -25, 25);          // %
  var eta = TERRAIN_ETA[inp.terrainKey] != null ? TERRAIN_ETA[inp.terrainKey] : 1.1;
  if (inp.terrainKey === "snow") eta = 1.30 + 0.082 * clamp(num(inp.snowDepthCm, 5), 0, 40);

  var M = 1.5 * W
        + 2.0 * (W + L) * Math.pow(L / W, 2)
        + eta * (W + L) * (1.5 * V * V + 0.35 * V * G);

  // 野外实测修正：Pandolf 原方程低估 12~33%
  var kmh = V * 3.6;
  var field = (kmh >= 4.5 && kmh <= 5.5) ? 1.15 : 1.25;
  M *= field;

  var kcalPerMin = M * 0.01433;
  return {
    watts: Math.round(M),
    kcalPerHour: Math.round(kcalPerMin * 60),
    eta: round(eta, 2),
    fieldCorrection: field,
    _kcalPerMin: kcalPerMin,
    _valid: L <= 50 && V * 3.6 <= 7.9 && G >= -25 && G <= 25,
  };
}

/**
 * 分段能耗总账（含爬升、地形、坡度、负重）。
 * @param {{activityType,weightKg,loadKg,hours,ascentM,descentM,distanceKm,terrainKey,altitudeM,acclimatized}} inp
 */
function energyDemand(inp) {
  var base = ACTIVITY_BASE[inp.activityType] || ACTIVITY_BASE.hike_day;
  var W = Math.max(20, num(inp.weightKg, 65));
  var L = num(inp.loadKg, 0);
  var dist = num(inp.distanceKm, 0);
  var asc = num(inp.ascentM, 0);
  var hours = Math.max(0.05, num(inp.hours, 0));

  // 平地速度：优先用输入，否则由距离/时长推，再兜底到运动基线
  var speedKmh = num(inp.speedKmh, 0);
  if (!speedKmh) speedKmh = dist > 0 ? dist / hours : base.pace;
  speedKmh = clamp(speedKmh, 0.5, 45);

  // 平均坡度：爬升段按爬升距离估，整体按里程估
  var avgGradePct = dist > 0 ? (asc / (dist * 1000)) * 100 : 0;

  var terrainKey = inp.terrainKey || "dirt";
  var pm = pandolfMetabolic({
    weightKg: W, loadKg: L, speedKmh: speedKmh,
    gradePct: avgGradePct, terrainKey: terrainKey, snowDepthCm: inp.snowDepthCm,
  });

  // 高海拔代谢轻度上升（呼吸/心率代价），按 VO2 衰减反推的附加成本
  var alt = num(inp.altitudeM, 0);
  var altFactor = 1 + (alt > 1500 ? Math.min(0.15, (alt - 1500) / 1000 * 0.03) : 0);

  /* 平地能耗：Pandolf 只在「负重行进 + 速度 ≤7.9km/h」的有效域内使用，
   * 超速（越野跑/骑行/滑雪）或非负重类活动改用 MET 法，避免方程外推失真。 */
  var met = base.met * (1 + (W > 0 ? L / W : 0) * 0.8);
  var metFlatKcal = met * W * hours;
  /* Pandolf 是「负重行军/步行」方程，仅适用于步行类（不含跑动）且速度 ≤7.9km/h。
   * 跑动（trailrun）跑步经济性不同，套用会系统性高估，改走 MET 法。 */
  var pandolfValid = base.load && !base.run && speedKmh <= 7.9;
  var flatKcal;
  if (pandolfValid) {
    // 有效域内两者加权：Pandolf 更贴合负重行进，MET 提供交叉校验
    flatKcal = pm._kcalPerMin * hours * 60 * 0.6 + metFlatKcal * 0.4;
  } else {
    // MET 按实际速度相对该项运动基准速度缩放（跑得慢则单位时间强度低）
    var speedRatio = base.pace > 0 ? clamp(speedKmh / base.pace, 0.7, 1.3) : 1;
    flatKcal = metFlatKcal * speedRatio;
  }

  // 爬升额外做功：抬升 (W+L) kg 每米 0.00235 kcal（1 kg·m = 0.00235 kcal），
  // 肌肉效率按 25% 折算（÷0.25）
  var climbKcal = ((W + L) * asc * 0.00235) / 0.25;

  var total = (flatKcal + climbKcal) * altFactor;

  return {
    pandolfKcal: Math.round((pm._kcalPerMin * hours * 60 + climbKcal) * altFactor),
    metKcal: Math.round((metFlatKcal + climbKcal) * altFactor),
    model: pandolfValid ? "pandolf+met" : "met",
    pandolfValid: pandolfValid,
    totalKcal: Math.round(total),
    flatKcal: Math.round(flatKcal),
    climbKcal: Math.round(climbKcal),
    altitudeFactor: round(altFactor, 3),
    avgGradePct: round(avgGradePct, 1),
    speedKmh: round(speedKmh, 1),
    metabolic: {
      watts: pm.watts,
      kcalPerHour: pm.kcalPerHour,
      eta: pm.eta,
    },
    perHourKcal: Math.round(total / hours),
    note: pandolfValid
      ? "Pandolf 负重行军方程（0.6）+ MET 交叉校验（0.4）+ 爬升机械功 + 海拔附加"
      : "MET 法（速度超出 Pandolf 有效域 " + round(speedKmh, 1) + "km/h > 7.9，或非负重类活动）+ 爬升机械功 + 海拔附加",
  };
}

/* ============================================================
 * 二、水分：出汗率与补液需求
 * ========================================================== */

/**
 * 出汗率与需水量。
 * @param {{activityType,hours,weightKg,loadKg,tempC,humidity,altitudeM,hot,measuredSweatRateLh}} inp
 */
function fluidRequirement(inp) {
  var base = ACTIVITY_BASE[inp.activityType] || ACTIVITY_BASE.hike_day;
  var W = Math.max(20, num(inp.weightKg, 65));
  var hours = Math.max(0.05, num(inp.hours, 1));
  var temp = num(inp.tempC, 20);
  var alt = num(inp.altitudeM, 0);
  var hot = inp.hot != null ? !!inp.hot : temp >= 28;

  // 基础出汗率：mL/kg/h 随温度分段（ACSM 出汗率区间 + 美国徒步协会基线推导）
  // 取值取各档中位偏保守：常温 6 / 温和 7 / 偏热 8 / 炎热 11 / 酷热 13
  var perKgH = temp < 10 ? 5 : (temp < 20 ? 6 : (temp < 25 ? 7 : (temp < 30 ? 8 : (temp < 35 ? 11 : 13))));
  var rateLh = (perKgH * W) / 1000;

  // 温度修正
  var band = TEMP_BANDS[0];
  for (var i = 0; i < TEMP_BANDS.length; i++) { if (temp <= TEMP_BANDS[i].max) { band = TEMP_BANDS[i]; break; } }
  var kTemp = band.k;

  // 负重修正
  var loadPct = W > 0 ? (num(inp.loadKg, 0) / W) * 100 : 0;
  var kLoad = loadPct > 20 ? 1.15 : (loadPct > 10 ? 1.05 : 1.0);

  // 湿度修正（高湿抑制蒸发 → 出汗增多）
  var hum = clamp(num(inp.humidity, 50), 0, 100);
  var kHum = hum > 80 ? 1.10 : (hum > 60 ? 1.05 : 1.0);

  var effRate = rateLh * kTemp * kLoad * kHum;

  // 实测校准优先
  var measured = num(inp.measuredSweatRateLh, 0);
  var useMeasured = measured > 0.2;
  if (useMeasured) effRate = measured;

  // 高海拔呼吸失水：>2500m 每日额外 1.0~1.5L
  var altExtraPerDay = alt > 2500 ? (alt > 4000 ? 1.5 : 1.0) : 0;
  var altExtraL = altExtraPerDay * (hours / 24);

  var totalL = effRate * hours + altExtraL;

  // 胃肠吸收上限：800~1000 mL/h
  var absorbCapLh = hot ? 1.0 : 0.85;
  var cappedLh = Math.min(effRate + (hours > 0 ? altExtraL / hours : 0), absorbCapLh);
  var feasible = effRate <= absorbCapLh;

  /* 脱水预估：假设只补回 60% 出汗量，按「单个活动日」计算（不是全程累加——
   * 多日行程每天都会补水，全程累加会得出荒谬的体重丢失百分比）。 */
  var dayHours = clamp(num(inp.dayHours, 0) || hours, 1, 12);
  var deficitPct = W > 0 ? ((effRate * dayHours * 0.4) / W) * 100 : 0;

  return {
    sweatRateLh: round(effRate, 2),
    sweatRateMlh: Math.round(effRate * 1000),
    totalMl: Math.round(totalL * 1000),
    totalL: round(totalL, 2),
    perHourMl: Math.round(effRate * 1000),
    altitudeExtraMl: Math.round(altExtraL * 1000),
    tempBandName: band.name,
    factors: { kTemp: kTemp, kLoad: round(kLoad, 2), kHum: round(kHum, 2) },
    absorbCapMlh: Math.round(absorbCapLh * 1000),
    feasible: feasible,
    estBodyDropPct: round(deficitPct, 1),
    calibrated: useMeasured,
    warnings: [].concat(
      feasible ? [] : ["出汗率超胃肠吸收上限（" + Math.round(absorbCapLh * 1000) + " mL/h），无法完全补足，须以降速/遮阳/缩短暴露为主"],
      deficitPct > 2 ? ["若仅补回 60% 出汗量，单日体重丢失约 " + round(deficitPct, 1) + "%，超过 2% 安全线"] : [],
      alt > 2500 ? ["高海拔呼吸失水增加，目标总量 3~4 L/日"] : []
    ),
    note: "基础 " + perKgH + " mL/kg/h × 温度 ×" + kTemp + " × 负重 ×" + kLoad + " × 湿度 ×" + kHum
        + (useMeasured ? "（已用实测出汗率校准）" : "（未实测，个体差异 0.5~4.0 L/h）"),
  };
}

/* ============================================================
 * 三、能量补给：碳水 / 钠 / 蛋白
 * ========================================================== */

/**
 * 补给需求（Jeukendrup 阶梯 + ISSN 超马立场）。
 * @param {{hours,weightKg,hot,sweatRateLh,intensityKcalPerH}} inp
 */
function fuelRequirement(inp) {
  var h = Math.max(0.05, num(inp.hours, 1));
  var W = Math.max(20, num(inp.weightKg, 65));
  var hot = !!inp.hot;

  // 单小时碳水目标（随总时长调整，长程下调）
  var carbPerHour, carbNote;
  if (h < 0.75)      { carbPerHour = 20; carbNote = "45min 内无需补给，口渴即饮即可"; }
  else if (h < 1.25) { carbPerHour = 30; carbNote = "短程可少量补充或仅漱口"; }
  else if (h < 2.5)  { carbPerHour = 45; carbNote = "单一糖源即可（30~60 g/h）"; }
  else if (h < 3)    { carbPerHour = 60; carbNote = "≥60 g/h 建议葡萄糖:果糖 = 2:1 双转运"; }
  else if (h < 6)    { carbPerHour = 75; carbNote = "双转运碳水上限区间，须经肠道训练"; }
  else if (h < 12)   { carbPerHour = 50; carbNote = "超长程肠道耐受下降，主动下调至 40~60 g/h"; }
  else               { carbPerHour = 35; carbNote = "12h 以上以胃部耐受为准，30~50 g/h"; }

  var carbTotal = Math.round(carbPerHour * h);

  // 钠：ACSM/AND/DC 300-600 mg/h，高温高汗 500-1000
  var sweat = num(inp.sweatRateLh, 0);
  var sodiumPerHour = hot ? 700 : 450;
  if (sweat > 1.2) sodiumPerHour = hot ? 900 : 650;
  sodiumPerHour = Math.min(1000, sodiumPerHour);
  var sodiumTotal = Math.round(sodiumPerHour * h);

  // 汗钠浓度均值 900 mg/L（个体 175-1512）
  var sweatNaLoss = Math.round(sweat * 900 * h);
  var sodiumCoverPct = sweatNaLoss > 0 ? Math.round((sodiumTotal / sweatNaLoss) * 100) : 100;

  // 蛋白：>6h 追加 5-10 g/h；日常总量 1.2-2.0 g/kg/d
  var proteinPerHour = h >= 6 ? Math.min(10, Math.max(5, Math.round(carbPerHour / 8))) : 0;
  var proteinTotal = Math.round(proteinPerHour * h);

  // 热量
  var kcalPerHour = num(inp.intensityKcalPerH, 0) || Math.round(6 * W);
  var carbKcal = carbTotal * 4;
  var proteinKcal = proteinTotal * 4;
  var coverPct = kcalPerHour > 0 ? Math.round(((carbKcal + proteinKcal) / (kcalPerHour * h)) * 100) : 0;

  return {
    hours: round(h, 1),
    carbPerHour: carbPerHour,
    carbTotal: carbTotal,
    carbNote: carbNote,
    sodiumPerHour: sodiumPerHour,
    sodiumTotal: sodiumTotal,
    sweatNaLossMg: sweatNaLoss,
    sodiumCoverPct: clamp(sodiumCoverPct, 0, 999),
    sodiumNote: hot ? "高温高汗取 600~1000 mg/h，盐丸需配水服用" : "常规 300~600 mg/h，可随电解质饮料补充",
    proteinPerHour: proteinPerHour,
    proteinTotal: proteinTotal,
    kcalPerHour: kcalPerHour,
    carbCoverPct: clamp(coverPct, 0, 100),
    // 饮品配比：钠 230~690 mg/L、碳水 4~8%
    drinkSpec: {
      sodiumMgPerL: sweat > 1.5 ? 690 : (sweat > 1.0 ? 460 : 300),
      carbPct: carbPerHour >= 60 ? 8 : (carbPerHour >= 40 ? 6 : 4),
      note: "钠 230~690 mg/L（10~30 mmol/L）吸收最佳；碳水 4%~8% 等渗",
    },
    warnings: [].concat(
      carbPerHour >= 60 ? [">60 g/h 必须使用葡萄糖+果糖双转运配方，单一糖源会限制吸收"] : [],
      coverPct < 50 && h >= 3 ? ["碳水仅覆盖估算消耗的 " + coverPct + "%，长程须增加摄入或降低强度"] : [],
      sodiumCoverPct < 30 && sweat > 1.0 ? ["钠补充仅覆盖汗液流失的 " + sodiumCoverPct + "%，注意低钠血症风险"] : []
    ),
  };
}

/** 分阶段补给时间表 */
function fuelSchedule(hours) {
  var h = Math.max(0.05, num(hours, 1));
  var phases = [
    { from: 0,  to: 2.5, carb: 45, form: "运动饮料 / 能量胶", note: "液体为主，建立补给节奏" },
    { from: 2.5,to: 6,   carb: 70, form: "能量胶 + 固体",     note: "饭团、香蕉、能量棒交替" },
    { from: 6,  to: 12,  carb: 50, form: "咸食 + 热食",       note: "泡面、味噌汤、土豆，补钠" },
    { from: 12, to: 999, carb: 35, form: "任何能吃下的",      note: "以胃部耐受为准，勿强求" },
  ];
  var out = [];
  phases.forEach(function (p) {
    if (h <= p.from) return;
    var end = Math.min(p.to, h);
    out.push({
      from: p.from, to: end, carb: p.carb,
      form: p.form, note: p.note,
      subTotal: Math.round(p.carb * (end - p.from)),
      label: p.from + "~" + (p.to >= 999 ? end + "+" : end) + "h",
    });
  });
  return out;
}

/* ============================================================
 * 四、配速：Naismith / Scarf / Langmuir
 * ========================================================== */

/** 爬升等效水平距离系数：100m 爬升 ≈ 800m 水平（Scarf 7.92） */
var ASCENT_EQUIV = 8.0;

/**
 * 配速与耗时估算。
 * @param {{distanceKm,ascentM,descentM,activityType,loadKg,weightKg,altitudeM,fitness,teamMode,terrainKey}} inp
 *   fitness: "fast" | "normal" | "slow"（Tranter 简化三档）
 */
function paceEstimate(inp) {
  var dist = num(inp.distanceKm, 0);
  var asc = num(inp.ascentM, 0);
  var desc = num(inp.descentM, 0);
  var base = ACTIVITY_BASE[inp.activityType] || ACTIVITY_BASE.hike_day;
  var alt = num(inp.altitudeM, 0);
  var teamMode = !!inp.teamMode;

  // 基准平路速度：团队模式用保守值
  var flatKmh = teamMode ? 4.0 : base.pace;
  if (inp.activityType === "trailrun" && teamMode) flatKmh = 7.0;
  if (flatKmh <= 0) flatKmh = 4.0;

  // 负重拖慢：>10% 体重后每 5% 减 4%
  var W = Math.max(20, num(inp.weightKg, 65));
  var loadPct = (num(inp.loadKg, 0) / W) * 100;
  var loadPenalty = loadPct > 10 ? 1 - Math.min(0.35, ((loadPct - 10) / 5) * 0.04) : 1;

  // 海拔拖慢：VO₂max 衰减按 ALT_PACE_DAMPING 阻尼传导到次最大强度配速
  var altEffect = altitudeEffect({ altitudeM: alt, acclimatized: false });
  var altPenalty = 1 - (altEffect.vo2LossPct / 100) * ALT_PACE_DAMPING;

  // 地形拖慢：η 以 0.35 次幂衰减（直接 1/η 会过度惩罚，实测地形影响小于线性）
  var terrainKey = inp.terrainKey || "dirt";
  var eta = TERRAIN_ETA[terrainKey] != null ? TERRAIN_ETA[terrainKey] : 1.1;
  var terrainPenalty = clamp(1 / Math.pow(eta, 0.35), 0.55, 1.0);

  var effKmh = flatKmh * loadPenalty * altPenalty * terrainPenalty;

  // Scarf 等效距离
  var equivKm = dist + (asc / 100) * (ASCENT_EQUIV / 10);
  var moveHours = equivKm / Math.max(0.5, effKmh);

  // Langmuir 下坡修正（按平均下降坡度判定）
  var descMinAdj = 0;
  if (desc > 0 && dist > 0) {
    var avgSlopeDeg = Math.atan(desc / (dist * 1000)) * 180 / Math.PI;
    if (avgSlopeDeg >= 5 && avgSlopeDeg <= 12) {
      descMinAdj = -(desc / 300) * 10;      // 缓下坡加速
    } else if (avgSlopeDeg > 12) {
      descMinAdj = (desc / 300) * 10;       // 陡下坡反而变慢
    }
  }

  // 休息：每 1 小时行进 +10min；重装/高海拔再 +5min
  var restMin = moveHours * 60 * 0.10 + (loadPct > 15 ? moveHours * 60 * 0.05 : 0);

  var totalMin = moveHours * 60 + descMinAdj + restMin;

  // Tranter 体能档
  var fit = inp.fitness || "normal";
  var tranterK = fit === "fast" ? 0.85 : (fit === "slow" ? 1.30 : 1.0);
  totalMin *= tranterK;

  totalMin = Math.max(5, totalMin);

  var hh = Math.floor(totalMin / 60);
  var mm = Math.round(totalMin % 60);

  return {
    flatKmh: round(flatKmh, 1),
    effectiveKmh: round(effKmh, 2),
    equivalentKm: round(equivKm, 2),
    moveHours: round(moveHours, 2),
    restMin: Math.round(restMin),
    descentAdjustMin: Math.round(descMinAdj),
    totalHours: round(totalMin / 60, 2),
    totalLabel: hh + "h" + (mm < 10 ? "0" : "") + mm + "m",
    penalties: {
      load: round(loadPenalty, 3),
      altitude: round(altPenalty, 3),
      terrain: round(terrainPenalty, 3),
      fitness: tranterK,
    },
    altitudeLossPct: altEffect.vo2LossPct,
    note: "Naismith/Scarf 等效距离（100m 爬升≈800m 平路）+ Langmuir 下坡修正 + 负重/海拔/地形惩罚 + Tranter 体能档",
  };
}

/* ============================================================
 * 五、海拔影响
 * ========================================================== */

function altitudeEffect(inp) {
  var alt = num(inp.altitudeM, 0);
  var acclim = !!inp.acclimatized;
  if (alt < 1500) {
    return { altitudeM: alt, vo2LossPct: 0, level: "无影响", acclimatized: acclim,
             note: "1500m 以下最大摄氧量无明显衰减" };
  }
  var lo = ALT_BANDS[0], hi = ALT_BANDS[ALT_BANDS.length - 1];
  for (var i = 0; i < ALT_BANDS.length - 1; i++) {
    if (alt >= ALT_BANDS[i].alt && alt <= ALT_BANDS[i + 1].alt) { lo = ALT_BANDS[i]; hi = ALT_BANDS[i + 1]; break; }
  }
  var span = hi.alt - lo.alt;
  var t = span > 0 ? (alt - lo.alt) / span : 0;
  var raw = lo.raw + (hi.raw - lo.raw) * t;
  var acc = lo.acclim + (hi.acclim - lo.acclim) * t;
  var loss = acclim ? acc : raw;

  var level = loss < 12 ? "轻度" : (loss < 25 ? "中度" : (loss < 40 ? "显著" : "严重"));
  return {
    altitudeM: alt,
    vo2LossPct: Math.round(loss),
    rawLossPct: Math.round(raw),
    acclimLossPct: Math.round(acc),
    level: level,
    acclimatized: acclim,
    note: "Buskirk：>1500m 起每 1000m VO₂max 约 -10%；习服 14 天以上可部分恢复（不完全）",
    advice: loss >= 25
      ? "强烈建议阶梯上升 + 安排适应日，配速须按实际心率而非平时节奏"
      : (loss >= 12 ? "上升节奏放缓，抵达后 24~48h 避免高强度" : "保持正常节奏与充足饮水即可"),
  };
}

/* ============================================================
 * 六、心率区间与配速控制
 * ========================================================== */

var HR_ZONES = [
  { key: "z1", name: "Z1 恢复",   lo: 50, hi: 60, weight: 1 },
  { key: "z2", name: "Z2 有氧基础", lo: 60, hi: 70, weight: 2 },
  { key: "z3", name: "Z3 节奏",   lo: 70, hi: 80, weight: 3 },
  { key: "z4", name: "Z4 乳酸阈", lo: 80, hi: 90, weight: 4 },
  { key: "z5", name: "Z5 最大摄氧", lo: 90, hi: 100, weight: 5 },
];

/**
 * 心率区间（Tanaka HRmax + Karvonen 靶心率）。
 * @param {{age,restingHR,altitudeM,longDistance}} inp
 */
function hrZoneGuidance(inp) {
  var age = clamp(num(inp.age, 30), 10, 90);
  var rhr = clamp(num(inp.restingHR, 60), 30, 100);
  var hrmax = Math.round(208 - 0.7 * age);          // Tanaka
  var reserve = hrmax - rhr;
  var longDistance = inp.longDistance !== false;

  var zones = HR_ZONES.map(function (z) {
    return {
      key: z.key, name: z.name, weight: z.weight,
      pctMin: z.lo, pctMax: z.hi,
      hrMin: Math.round(rhr + reserve * (z.lo / 100)),
      hrMax: Math.round(rhr + reserve * (z.hi / 100)),
    };
  });

  // 海拔下移：VO2 衰减后同等心率对应更高主观强度，靶心率整体下调
  var alt = num(inp.altitudeM, 0);
  var ae = altitudeEffect({ altitudeM: alt, acclimatized: true });
  var altShift = ae.vo2LossPct > 0 ? Math.round(reserve * (ae.vo2LossPct / 100) * 0.35) : 0;

  var targetLo = zones[1].hrMin - altShift;  // Z2 下限
  var targetHi = zones[2].hrMax - altShift;  // Z3 上限

  return {
    hrMax: hrmax,
    restingHR: rhr,
    reserve: reserve,
    zones: zones,
    altitudeShiftBpm: altShift,
    lt1: Math.round(rhr + reserve * 0.75) - altShift,
    lt2: Math.round(rhr + reserve * 0.85) - altShift,
    target: { hrMin: targetLo, hrMax: targetHi, zone: longDistance ? "Z1-Z2" : "Z2-Z3" },
    paceRule: longDistance
      ? "超长距离维持 Z1-Z2（" + targetLo + "~" + Math.round(zones[1].hrMax - altShift) + " bpm），爬升短段不超 Z3"
      : "中短程可维持 Z2-Z3（" + targetLo + "~" + targetHi + " bpm）",
    note: "Tanaka: HRmax = 208 - 0.7×年龄（优于 220-年龄）；Karvonen: 靶心率 = 静息 + 储备×%",
    caution: "高温/脱水/疲劳会产生心率漂移（同配速心率 +10~15 bpm），须按主观 RPE 校正",
  };
}

/* ============================================================
 * 七、负重评估
 * ========================================================== */

/**
 * 背包负重评估 + Pandolf 能耗惩罚。
 * @param {{bodyWeightKg,packKg,multiDay,terrainKey,hasPoles}} inp
 */
function loadAssessment(inp) {
  var bw = Math.max(20, num(inp.bodyWeightKg, 65));
  var pk = Math.max(0, num(inp.packKg, 0));
  var multiDay = !!inp.multiDay;
  // 高海拔/技术/重装类活动即使单日也按 20% 计（单日 alpine 背包 12kg 属正常）
  var ab = ACTIVITY_BASE[inp.activityType] || null;
  var heavy = ab ? !!ab.heavyLoad : false;
  var pct = (pk / bw) * 100;
  var limitPct = (multiDay || heavy) ? 20 : 10;
  var limitKg = bw * (limitPct / 100);

  var verdict = pct <= limitPct ? "达标" : (pct <= limitPct * 1.25 ? "偏重" : "超重");
  var color = verdict === "达标" ? "#FF6B00" : (verdict === "偏重" ? "#FFB020" : "#FF5A5F");

  // 下坡关节负荷：平走 3-4 倍体重，负重 >20% 再 +20-35%，登山杖 -12-25%
  var kneeLoad = bw * 3.5 * (pct > 20 ? 1.27 : (pct > 10 ? 1.1 : 1.0));
  if (inp.hasPoles) kneeLoad *= 0.82;

  return {
    packKg: round(pk, 2),
    bodyWeightKg: round(bw, 1),
    pctOfBody: round(pct, 1),
    limitPct: limitPct,
    limitKg: round(limitKg, 2),
    overKg: round(Math.max(0, pk - limitKg), 2),
    verdict: verdict,
    color: color,
    kneeLoadKg: Math.round(kneeLoad),
    kneeNote: "下坡髌股关节压力约为体重的 3~4 倍（陡降可达 7~8 倍）；负重 >20% 体重再增 20~35%，登山杖可减 12~25%",
    class: pk === 0 ? "无负重"
      : (pct < 10 ? "轻装" : (pct < 20 ? "常规" : (pct < 25 ? "重装" : "超重负重"))),
    warnings: [].concat(
      pct > 25 ? ["负重超体重 25%，表现显著下降且膝踝损伤风险陡增"] : [],
      pct > limitPct && pct <= 25 ? ["超出" + (multiDay ? "多日" : "单日") + "建议上限 " + limitPct + "%，建议精简 " + round(pk - limitKg, 1) + "kg"] : []
    ),
  };
}

/* ============================================================
 * 八、天气与环境风险
 * ========================================================== */

/**
 * 天气风险评分（0-100，越高越危险）。
 * @param {{tempC,humidity,windKph,precipMm,visibilityKm,thunderstorm,altitudeM}} inp
 */
function weatherRisk(inp) {
  var t = num(inp.tempC, 20);
  var hum = clamp(num(inp.humidity, 50), 0, 100);
  var wind = Math.max(0, num(inp.windKph, 0));
  var precip = Math.max(0, num(inp.precipMm, 0));
  var score = 0;
  var factors = [];
  var severeCount = 0;   // 单项即属严重的因子数（≥15 分）
  function add(n, text) {
    if (!n) return;
    score += n;
    factors.push(text);
    if (n >= 15) severeCount++;
  }

  // 温度：过热与过冷双向
  if (t >= 35)      { add(25, "酷热 ≥35℃，中暑风险高"); }
  else if (t >= 30) { add(15, "炎热 ≥30℃，注意热射病前兆"); }
  else if (t <= -10){ add(22, "严寒 ≤-10℃，冻伤与失温风险"); }
  else if (t <= 0)  { add(12, "冰点以下，注意结冰与失温"); }
  else if (t <= 5)  { add(5,  "低温，注意保暖层"); }

  // 风寒（体感温度）
  var windChill = t - (wind / 10) * 0.7;
  if (wind >= 40)      { add(20, "大风 ≥40km/h，行走困难且体感骤降"); }
  else if (wind >= 25) { add(10, "较大风 ≥25km/h，注意保暖与平衡"); }

  // 降水
  if (precip >= 20)      { add(18, "暴雨 ≥20mm，山洪与失温风险"); }
  else if (precip >= 8)  { add(10, "中雨 ≥8mm，路面湿滑"); }
  else if (precip >= 2)  { add(4,  "小雨，注意防滑"); }

  // 湿度影响散热
  if (hum >= 90 && t >= 28) { add(8, "高湿高温，散热严重受阻"); }

  // 雷暴（一票否决级）
  if (inp.thunderstorm) { add(30, "雷暴预警：避免暴露地形与山脊，尽快下撤"); }

  // 高海拔叠加
  var alt = num(inp.altitudeM, 0);
  if (alt >= 4000 && (t <= 0 || wind >= 25)) { add(8, "高海拔叠加低温/大风，失温风险倍增"); }

  /* ── 复合效应：多因子同时出现时危险性非线性上升 ── */
  // 失温三要素：湿 + 冷 + 风（户外医学共识，三者齐备失温风险呈数量级上升）
  var wet = precip >= 8, cold = t <= 10, windy = wind >= 25;
  if (wet && cold && windy) { add(12, "湿·冷·风三要素齐备，失温风险极高（即使气温不算低）"); }
  // 雷暴叠加恶劣条件
  if (inp.thunderstorm && (wind >= 25 || precip >= 8 || alt >= 3000)) {
    add(12, "雷暴叠加恶劣条件，暴露地形务必下撤");
  }
  // 两项以上严重因子同时存在
  if (severeCount >= 2) { add(10, "多项严重气象因子叠加，风险非线性上升"); }

  score = Math.min(100, score);
  var level = score >= 55 ? "危险" : (score >= 30 ? "警戒" : (score >= 15 ? "注意" : "良好"));
  var color = score >= 55 ? "#FF5A5F" : (score >= 30 ? "#FFB020" : (score >= 15 ? "#FFC860" : "#FF6B00"));

  return {
    score: score,
    level: level,
    color: color,
    factors: factors,
    windChillC: Math.round(windChill),
    goNoGo: score >= 55 ? "no-go" : (score >= 30 ? "caution" : "go"),
    advice: score >= 55
      ? "建议推迟或取消；如必须出行，缩短行程、降低难度、备好下撤方案"
      : (score >= 30 ? "可以出行但需针对性准备，全程保留下撤窗口" : "气象条件良好，按常规准备即可"),
  };
}

/* ============================================================
 * 九、训练负荷：TRIMP / ACWR
 * ========================================================== */

/** Banister TRIMP（男 0.64·e^1.92x；女 0.86·e^1.67x） */
function trimp(inp) {
  var mins = Math.max(1, num(inp.minutes, 0));
  var hrmax = num(inp.hrMax, 190);
  var rhr = num(inp.restingHR, 60);
  var hrAvg = num(inp.hrAvg, rhr);
  var dHR = clamp((hrAvg - rhr) / Math.max(1, hrmax - rhr), 0, 1);
  var female = !!inp.female;
  var v = female ? 0.86 * Math.exp(1.67 * dHR) : 0.64 * Math.exp(1.92 * dHR);
  var score = Math.round(mins * dHR * v);
  var level = score < 80 ? "轻" : (score < 160 ? "中" : (score < 250 ? "重" : "极重"));
  return { trimp: score, level: level, dHR: round(dHR, 3), note: "Banister TRIMP；<80 轻 / 80-160 中 / 160-250 重 />250 极重" };
}

/** 急性慢性负荷比（ACWR） */
function acwr(inp) {
  var acute = Math.max(0, num(inp.acuteLoad, 0));   // 7 天
  var chronic = Math.max(0.1, num(inp.chronicLoad, 0.1)); // 28 天均值
  var ratio = round(acute / chronic, 2);
  var zone = ratio > 1.5 ? "危险区" : (ratio > 1.3 ? "偏高" : (ratio >= 0.8 ? "甜区" : "偏低"));
  var color = ratio > 1.5 ? "#FF5A5F" : (ratio > 1.3 ? "#FFB020" : (ratio >= 0.8 ? "#FF6B00" : "#FFC860"));
  return {
    ratio: ratio,
    zone: zone,
    color: color,
    advice: ratio > 1.5 ? "近期负荷激增，伤病风险 2~4 倍，建议减量或安排恢复周"
      : (ratio > 1.3 ? "负荷上升偏快，注意恢复" : (ratio >= 0.8 ? "负荷区间理想" : "慢性体能储备不足，易在长距离后程崩盘")),
    note: "ACWR = 7天急性负荷 / 28天慢性负荷均值；甜区 0.8~1.3，>1.5 危险",
  };
}

/* ============================================================
 * 十、综合：出发简报（行程准备与出发共同使用）
 * ========================================================== */

/**
 * 生成完整出发简报。这是「行程准备」与「出发」共用的主入口。
 * @param {{
 *   activityType, distanceKm, ascentM, descentM, days,
 *   weightKg, loadKg, age, restingHR, gender,
 *   tempC, humidity, windKph, precipMm, thunderstorm,
 *   altitudeM, acclimatized, terrainKey, fitness, teamMode,
 *   measuredSweatRateLh
 * }} inp
 */
function tripBriefing(inp) {
  var W = Math.max(20, num(inp.weightKg, 65));
  var L = num(inp.loadKg, 0);
  var alt = num(inp.altitudeM, 0);
  var temp = num(inp.tempC, 20);
  var hot = temp >= 28;
  var days = Math.max(1, num(inp.days, 1));

  // 1. 配速 → 得到总时长
  var pace = paceEstimate({
    distanceKm: inp.distanceKm, ascentM: inp.ascentM, descentM: inp.descentM,
    activityType: inp.activityType, loadKg: L, weightKg: W,
    altitudeM: alt, fitness: inp.fitness, teamMode: inp.teamMode, terrainKey: inp.terrainKey,
  });
  var hours = pace.totalHours * (inp.activityType === "diving" ? 1 : 1);

  // 2. 海拔
  var altEff = altitudeEffect({ altitudeM: alt, acclimatized: inp.acclimatized });

  // 3. 能耗
  var energy = energyDemand({
    activityType: inp.activityType, weightKg: W, loadKg: L,
    hours: hours, ascentM: inp.ascentM, distanceKm: inp.distanceKm,
    terrainKey: inp.terrainKey, altitudeM: alt, acclimatized: inp.acclimatized,
  });

  // 4. 水分
  var fluid = fluidRequirement({
    activityType: inp.activityType, hours: hours, weightKg: W, loadKg: L,
    tempC: temp, humidity: inp.humidity, altitudeM: alt, hot: hot,
    measuredSweatRateLh: inp.measuredSweatRateLh,
    dayHours: clamp(hours / days, 1, 12),
  });

  // 5. 补给
  var fuel = fuelRequirement({
    hours: hours, weightKg: W, hot: hot,
    sweatRateLh: fluid.sweatRateLh, intensityKcalPerH: energy.perHourKcal,
  });

  // 6. 负重
  var load = loadAssessment({
    activityType: inp.activityType,
    bodyWeightKg: W, packKg: L, multiDay: days > 1,
    terrainKey: inp.terrainKey, hasPoles: inp.hasPoles,
  });

  // 7. 天气
  var weather = weatherRisk({
    tempC: temp, humidity: inp.humidity, windKph: inp.windKph,
    precipMm: inp.precipMm, thunderstorm: inp.thunderstorm, altitudeM: alt,
  });

  // 8. 心率
  var hr = hrZoneGuidance({
    age: num(inp.age, 30), restingHR: num(inp.restingHR, 60),
    altitudeM: alt, longDistance: hours >= 4,
  });

  // 9. 物资清单（把需求折算成携带量）
  var supplies = supplyPlan({ fluid: fluid, fuel: fuel, days: days, hours: hours, weightKg: W });

  // 10. 风险汇总
  var risks = [].concat(
    weather.factors.map(function (f) { return { level: weather.score >= 55 ? "danger" : "warn", text: f }; }),
    fluid.warnings.map(function (f) { return { level: "warn", text: f }; }),
    fuel.warnings.map(function (f) { return { level: "warn", text: f }; }),
    load.warnings.map(function (f) { return { level: "warn", text: f }; }),
    altEff.vo2LossPct >= 25 ? [{ level: "danger", text: "海拔 " + alt + "m 预计 VO₂max 下降 " + altEff.vo2LossPct + "%，须阶梯上升" }] : [],
    energy.perHourKcal > 700 ? [{ level: "warn", text: "每小时消耗 " + energy.perHourKcal + " kcal，属高强度，补给节奏不可中断" }] : []
  );

  var overall = weather.score >= 55 || altEff.vo2LossPct >= 40 ? "高风险"
    : (weather.score >= 30 || risks.length >= 4 ? "中风险" : "低风险");

  return {
    meta: {
      activityType: inp.activityType,
      activityName: (ACTIVITY_BASE[inp.activityType] || ACTIVITY_BASE.hike_day).name,
      days: days,
      hours: round(hours, 2),
    },
    pace: pace,
    altitude: altEff,
    energy: energy,
    fluid: fluid,
    fuel: fuel,
    load: load,
    weather: weather,
    hr: hr,
    supplies: supplies,
    schedule: fuelSchedule(hours),
    risks: risks,
    overallRisk: overall,
    overallColor: overall === "高风险" ? "#FF5A5F" : (overall === "中风险" ? "#FFB020" : "#FF6B00"),
  };
}

/**
 * 把水/电解质/能量需求折算成可执行的携带清单。
 */
function supplyPlan(inp) {
  var fluid = inp.fluid || {};
  var fuel = inp.fuel || {};
  var days = Math.max(1, num(inp.days, 1));
  var hours = Math.max(0.5, num(inp.hours, 1));

  var waterL = fluid.totalL || 0;
  // 携带量 = 需求 × 1.2 安全余量；不可补水路段建议按 1.5 倍
  var carryWaterL = round(waterL * 1.2, 1);
  var waterWeightKg = round(carryWaterL, 1); // 1L ≈ 1kg

  var carbG = fuel.carbTotal || 0;
  var sodiumMg = fuel.sodiumTotal || 0;

  // 折算常见补给品份数
  var gels = Math.round(carbG / 27);            // 能量胶 27g 碳水/支
  var bars = Math.round(carbG / 30);            // 能量棒 30g 碳水/条
  var saltCaps = Math.round(sodiumMg / 500);    // 盐丸 500mg/粒
  var electrolyteSachets = Math.round((fluid.totalMl || 0) / 500); // 电解质粉 500ml/袋

  return {
    water: {
      needL: round(waterL, 1),
      carryL: carryWaterL,
      weightKg: waterWeightKg,
      note: "按需求 ×1.2 安全余量；若无补水点建议 ×1.5",
    },
    carb: {
      totalG: carbG,
      gels: gels,
      bars: bars,
      note: "能量胶 27g/支、能量棒 30g/条，两者可互替",
    },
    sodium: {
      totalMg: sodiumMg,
      saltCaps: saltCaps,
      sachets: electrolyteSachets,
      note: "盐丸 500mg/粒（须配水）；电解质粉按 500ml/袋",
    },
    perDay: days > 1 ? {
      waterL: round(carryWaterL / days, 1),
      carbG: Math.round(carbG / days),
      sodiumMg: Math.round(sodiumMg / days),
    } : null,
    checklist: [
      { cat: "水", item: "饮用水 " + carryWaterL + "L（" + waterWeightKg + "kg）", level: "required" },
      { cat: "电解质", item: "电解质粉 " + electrolyteSachets + " 袋 或 盐丸 " + saltCaps + " 粒", level: fluid.sweatRateLh > 1 ? "required" : "recommended" },
      { cat: "能量", item: "能量胶/能量棒 合计 " + carbG + "g 碳水（约 " + gels + " 支胶）", level: "required" },
      { cat: "正餐", item: days > 1 ? (days + " 天份主食（冻干/速食）") : "路餐 1 份", level: hours > 5 ? "required" : "recommended" },
      { cat: "应急", item: "备用高热量食品（巧克力/坚果）200g", level: "required" },
      { cat: "应急", item: "净水药片或滤水器（有补水点时）", level: "recommended" },
    ],
  };
}

/* ============================================================
 * 十一、实时：活动进行中状态（出发板块每秒/每分调用）
 * ========================================================== */

/**
 * 活动实时状态。相比 bodyStatus 增加了：爬升修正、地形、坡度、温湿度、海拔、心率区间。
 * @param {{session:{activityType,startedAt,planHours,bodyWeightKg,packKg,ascentDoneM,distanceDoneKm,intake,terrainKey},
 *          weather:{tempC,humidity,altitudeM}, profile:{age,restingHR}}} inp
 */
function liveStatus(inp) {
  var s = inp.session || {};
  var w = inp.weather || {};
  var prof = inp.profile || {};

  var startedMs = new Date(s.startedAt || Date.now()).getTime();
  var elapsedMs = Math.max(0, Date.now() - startedMs);
  var hours = Math.max(0.02, elapsedMs / 3600000);
  var planHours = Math.max(hours, num(s.planHours, 4));

  var W = Math.max(20, num(s.bodyWeightKg, 65));
  var L = Math.max(0, num(s.packKg, 0));
  var asc = Math.max(0, num(s.ascentDoneM, 0));
  var dist = Math.max(0, num(s.distanceDoneKm, 0));
  var temp = num(w.tempC, 20);
  var alt = num(w.altitudeM, 0);

  var energy = energyDemand({
    activityType: s.activityType, weightKg: W, loadKg: L, hours: hours,
    ascentM: asc, distanceKm: dist, terrainKey: s.terrainKey || "dirt", altitudeM: alt,
  });

  var fluid = fluidRequirement({
    activityType: s.activityType, hours: hours, weightKg: W, loadKg: L,
    tempC: temp, humidity: w.humidity, altitudeM: alt, hot: temp >= 28,
    measuredSweatRateLh: s.measuredSweatRateLh,
  });

  var fuel = fuelRequirement({
    hours: planHours, weightKg: W, hot: temp >= 28,
    sweatRateLh: fluid.sweatRateLh, intensityKcalPerH: energy.perHourKcal,
  });

  var it = s.intake || {};
  var kcalBal = num(it.kcal, 0) - energy.totalKcal;
  var waterBal = num(it.waterMl, 0) - fluid.totalMl;
  var carbBal = num(it.carbG, 0) - Math.round(fuel.carbPerHour * hours);
  var sodiumBal = num(it.sodiumMg, 0) - Math.round(fuel.sodiumPerHour * hours);
  var dropPct = waterBal < 0 ? ((-waterBal / 1000) / W) * 100 : 0;

  var load = loadAssessment({
    activityType: s.activityType, bodyWeightKg: W, packKg: L,
    multiDay: planHours > 10, hasPoles: s.hasPoles,
  });

  var hr = hrZoneGuidance({
    age: num(prof.age, 30), restingHR: num(prof.restingHR, 60),
    altitudeM: alt, longDistance: planHours >= 4,
  });

  // 心率所处区间（若已记录）
  var hrNow = num(s.lastHeartRate, 0);
  var curZone = null;
  if (hrNow > 0 && hrNow <= hr.hrMax + 10) {
    for (var i = 0; i < hr.zones.length; i++) {
      if (hrNow >= hr.zones[i].hrMin && hrNow <= hr.zones[i].hrMax) { curZone = hr.zones[i]; break; }
    }
    if (!curZone && hrNow > hr.zones[4].hrMax) curZone = hr.zones[4];
    if (!curZone && hrNow < hr.zones[0].hrMin) curZone = hr.zones[0];
  }

  var progressPct = Math.min(100, Math.round((hours / planHours) * 100));

  // 下一小时该补什么
  var nextCarb = Math.max(0, Math.round(fuel.carbPerHour - (num(it.carbG, 0) - Math.round(fuel.carbPerHour * (hours - 1)))));
  var advice = buildLiveAdvice({
    hours: hours, fuel: fuel, fluid: fluid, energy: energy,
    kcalBal: kcalBal, waterBal: waterBal, dropPct: dropPct,
    carbBal: carbBal, sodiumBal: sodiumBal, load: load, curZone: curZone, hr: hr,
    progressPct: progressPct,
  });

  // 天气风险评估（行进中也实时感知）
  var wxRisk = weatherRisk({
    tempC: temp, humidity: w.humidity, windKph: w.windKph, precipMm: w.precipMm,
    altitudeM: alt, thunderstorm: w.thunderstorm,
  });

  return {
    hours: round(hours, 2),
    planHours: planHours,
    progressPct: progressPct,
    energy: energy,
    fluid: fluid,
    fuel: fuel,
    load: load,
    hr: hr,
    curZone: curZone,
    weather: wxRisk,
    overallRisk: wxRisk.level,
    overallColor: wxRisk.color,
    altitudeLossPct: alt > 1500 ? round(Math.min(15, (alt - 1500) / 1000 * 3), 1) : 0,
    balance: {
      kcal: Math.round(kcalBal),
      waterMl: Math.round(waterBal),
      carbG: Math.round(carbBal),
      sodiumMg: Math.round(sodiumBal),
      bodyDropPct: round(dropPct, 2),
    },
    status: {
      kcal: kcalBal > 0 ? "盈余" : (kcalBal > -800 ? "轻度亏空" : "严重亏空"),
      water: dropPct > 4 ? "脱水风险" : (dropPct > 2 ? "轻度脱水" : "平衡"),
      waterLevel: dropPct > 4 ? "danger" : (dropPct > 2 ? "warn" : "ok"),
      kcalLevel: kcalBal < -800 ? "danger" : (kcalBal < 0 ? "warn" : "ok"),
    },
    nextHour: {
      carbG: clamp(nextCarb, 0, 120),
      waterMl: fluid.perHourMl,
      sodiumMg: fuel.sodiumPerHour,
    },
    advice: advice,
  };
}

function buildLiveAdvice(o) {
  var out = [];
  if (o.waterBal < -300) {
    out.push({ level: "danger", icon: "droplet", text: "水分缺口 " + Math.abs(Math.round(o.waterBal)) + " ml，即刻补水 " + Math.min(500, Math.abs(Math.round(o.waterBal))) + " ml" });
  }
  if (o.dropPct > 2) {
    out.push({ level: o.dropPct > 4 ? "danger" : "warn", icon: "scale", text: "体重丢失约 " + o.dropPct.toFixed(1) + "%，安全线为 2%" });
  }
  if (o.carbBal < -20) {
    out.push({ level: "warn", icon: "food", text: "碳水落后 " + Math.abs(o.carbBal) + " g，本小时需补 " + o.fuel.carbPerHour + " g" });
  }
  if (o.kcalBal < -800) {
    out.push({ level: "danger", icon: "flame", text: "热量亏空 " + Math.abs(Math.round(o.kcalBal)) + " kcal，每小时不宜超 400 kcal" });
  }
  if (o.sodiumBal < -300 && o.fluid.sweatRateLh > 1.0) {
    out.push({ level: "warn", icon: "salt", text: "钠落后 " + Math.abs(o.sodiumBal) + " mg，注意头痛/恶心等低钠前兆" });
  }
  if (o.load.pctOfBody > 20) {
    out.push({ level: "warn", icon: "backpack", text: "负重 " + o.load.pctOfBody + "% 体重，下坡注意膝踝，建议使用登山杖" });
  }
  if (o.curZone && o.curZone.key === "z4" && o.progressPct < 70) {
    out.push({ level: "warn", icon: "heart", text: "心率已进入 Z4（" + o.curZone.hrMin + "~" + o.curZone.hrMax + "），后程易崩，建议降速回 Z2" });
  }
  if (o.curZone && o.curZone.key === "z5") {
    out.push({ level: "danger", icon: "heart", text: "心率已达 Z5，立即减速休息" });
  }
  if (out.length === 0) {
    out.push({ level: "ok", icon: "check", text: "各项指标平衡，保持当前节奏与补给频率" });
  }
  return out;
}

/* ============================================================
 * 导出
 * ========================================================== */
module.exports = {
  ACTIVITY_BASE: ACTIVITY_BASE,
  TERRAIN_ETA: TERRAIN_ETA,
  TERRAIN_NAMES: TERRAIN_NAMES,
  TEMP_BANDS: TEMP_BANDS,
  HR_ZONES: HR_ZONES,
  ASCENT_EQUIV: ASCENT_EQUIV,

  pandolfMetabolic: pandolfMetabolic,
  energyDemand: energyDemand,
  fluidRequirement: fluidRequirement,
  fuelRequirement: fuelRequirement,
  fuelSchedule: fuelSchedule,
  paceEstimate: paceEstimate,
  altitudeEffect: altitudeEffect,
  hrZoneGuidance: hrZoneGuidance,
  loadAssessment: loadAssessment,
  weatherRisk: weatherRisk,
  trimp: trimp,
  acwr: acwr,
  tripBriefing: tripBriefing,
  supplyPlan: supplyPlan,
  liveStatus: liveStatus,
};
