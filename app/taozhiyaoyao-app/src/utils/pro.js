/* utils/pro.js —— 专业户外计算引擎（纯函数层，不依赖 wx，可离线 QA）
 *
 * 数据来源：
 * - 破风/领骑：风洞实验与团队计时赛功率阶梯模型
 * - 功率/训练负荷：Coggan 功率训练体系（FTP / 7 区 / TSS / CTL / ATL / TSB）
 * - 自驾：保守续航与加油间隔经验（理论续航 ×0.8，间隔取 60%~70%）
 * - 高海拔：国际高山医学与国内指南（每日睡眠海拔升幅、适应休息日）
 * - 越野补给：ACSM / ISSN 立场声明（碳水 60~90g/h、钠 300~600mg/h）
 * - 背包重量：负重研究（单日 ≤10% 体重、多日 ≤20% 体重）
 */
"use strict";

/* ============================================================
 * 一、骑行：破风 / 领骑轮换 / 功率 / 训练负荷
 * ========================================================== */

/** 跟车距离 → 空气阻力节省率（%，风洞实测区间） */
var DRAFT_GAP_TABLE = [
  { gap: 0.1, lo: 48, hi: 52 },
  { gap: 0.2, lo: 40, hi: 45 },
  { gap: 0.5, lo: 32, hi: 38 },
  { gap: 1.0, lo: 22, hi: 28 },
  { gap: 2.0, lo: 12, hi: 18 },
];

/** 队列中位置修正系数（正后方最优，侧后方次之） */
var DRAFT_POSITIONS = [
  { key: "behind", name: "正后方", factor: 1.0 },
  { key: "side", name: "侧后方", factor: 0.7 },
  { key: "third", name: "第三位以后", factor: 0.95 },
];

/** 领骑场景：时长区间与强度（%FTP） */
var ROTATION_SCENARIOS = [
  { key: "pace", name: "集团控速", loSec: 120, hiSec: 300, loPct: 75, hiPct: 85 },
  { key: "chase", name: "高强度追击", loSec: 30, hiSec: 90, loPct: 90, hiPct: 100 },
  { key: "breakaway", name: "突围轮换", loSec: 15, hiSec: 30, loPct: 85, hiPct: 95 },
  { key: "leadout", name: "冲刺带出", loSec: 20, hiSec: 40, loPct: 110, hiPct: 130 },
  { key: "climb", name: "爬坡领骑", loSec: 10, hiSec: 20, loPct: 95, hiPct: 105 },
  { key: "ttt", name: "团队计时赛", loSec: 15, hiSec: 25, loPct: 95, hiPct: 105 },
];

/** 车型 → 领骑时长（秒）与特征 */
var RIDER_TYPES = [
  { key: "tt", name: "计时赛专家", loSec: 60, hiSec: 90 },
  { key: "allround", name: "全能型", loSec: 45, hiSec: 60 },
  { key: "climber", name: "爬坡手", loSec: 30, hiSec: 45 },
  { key: "sprinter", name: "冲刺手", loSec: 20, hiSec: 30 },
];

/** Coggan 七区功率区间（%FTP） */
var POWER_ZONES = [
  { key: "z1", name: "主动恢复", lo: 0, hi: 55, ifMid: 0.45 },
  { key: "z2", name: "耐力", lo: 56, hi: 75, ifMid: 0.65 },
  { key: "z3", name: "节奏", lo: 76, hi: 90, ifMid: 0.83 },
  { key: "z4", name: "乳酸阈值", lo: 91, hi: 105, ifMid: 0.98 },
  { key: "z5", name: "最大摄氧量", lo: 106, hi: 120, ifMid: 1.13 },
  { key: "z6", name: "无氧能力", lo: 121, hi: 150, ifMid: 1.35 },
  { key: "z7", name: "神经肌肉", lo: 150, hi: 999, ifMid: 1.6 },
];

/**
 * 破风收益：给定跟车距离与位置，算阻力节省率、跟随功率与节省瓦数。
 * @param {{soloPower:number, gap:number, position:string, hours:number}} inp
 */
function draftBenefit(inp) {
  var solo = Number(inp.soloPower) || 200;
  var gap = Number(inp.gap);
  if (!gap || gap <= 0) gap = 0.5;
  var pos = findBy(DRAFT_POSITIONS, inp.position) || DRAFT_POSITIONS[0];

  // 距离落在表内取最近档；超出按端点
  var rate = 0;
  if (gap <= DRAFT_GAP_TABLE[0].gap) {
    rate = mid(DRAFT_GAP_TABLE[0]);
  } else if (gap >= DRAFT_GAP_TABLE[DRAFT_GAP_TABLE.length - 1].gap) {
    rate = mid(DRAFT_GAP_TABLE[DRAFT_GAP_TABLE.length - 1]);
  } else {
    for (var i = 0; i < DRAFT_GAP_TABLE.length - 1; i++) {
      var a = DRAFT_GAP_TABLE[i], b = DRAFT_GAP_TABLE[i + 1];
      if (gap >= a.gap && gap <= b.gap) {
        // 线性插值
        var t = (gap - a.gap) / (b.gap - a.gap);
        rate = mid(a) + (mid(b) - mid(a)) * t;
        break;
      }
    }
  }
  rate = rate * pos.factor;
  var saved = solo * rate / 100;
  var hours = Number(inp.hours) || 0;
  // 机械功 → 代谢热量（人体效率约 23%）：kcal ≈ W × h × 3.74
  var kcal = hours > 0 ? saved * hours * 3.74 : 0;
  return {
    gap: gap,
    positionName: pos.name,
    savePercent: round1(rate),
    soloPower: round0(solo),
    draftPower: round0(solo - saved),
    savedWatts: round0(saved),
    savedKcal: Math.round(kcal),
  };
}

/**
 * 领骑轮换建议：场景 × 车型 → 每次领骑时长与强度。
 * @param {{scenario:string, riderType:string, ftp:number}} inp
 */
function rotationPlan(inp) {
  var sc = findBy(ROTATION_SCENARIOS, inp.scenario) || ROTATION_SCENARIOS[0];
  var rt = findBy(RIDER_TYPES, inp.riderType) || RIDER_TYPES[1];
  // 时长取「场景区间」与「车型区间」的重叠部分，无重叠则以场景为准
  var lo = Math.max(sc.loSec, rt.loSec);
  var hi = Math.min(sc.hiSec, rt.hiSec);
  if (lo > hi) { lo = sc.loSec; hi = sc.hiSec; }
  var ftp = Number(inp.ftp) || 0;
  var loPct = sc.loPct, hiPct = sc.hiPct;
  return {
    scenarioName: sc.name,
    riderName: rt.name,
    durationSec: [Math.round(lo), Math.round(hi)],
    intensityPct: [loPct, hiPct],
    watts: ftp > 0 ? [Math.round(ftp * loPct / 100), Math.round(ftp * hiPct / 100)] : null,
    tip: sc.key === "leadout"
      ? "带出后即让位，避免提前耗尽"
      : (sc.key === "climb" ? "爬坡领骑偏重节奏稳定，避免功率尖峰" : "轮换后向逆风侧让出，保持队形平顺"),
  };
}

/** FTP 反推：20 分钟 ×0.95、8 分钟 ×0.90、ramp(1 分钟峰值) ×0.75 */
function ftpFromTest(protocol, power) {
  var p = Number(power) || 0;
  var f = protocol === "8min" ? 0.9 : (protocol === "ramp" ? 0.75 : 0.95);
  return { protocol: protocol || "20min", factor: f, testPower: round0(p), ftp: round0(p * f) };
}

/** 由 FTP 生成 Coggan 七区（含瓦数区间与中值 IF） */
function powerZones(ftp) {
  var f = Number(ftp) || 0;
  return POWER_ZONES.map(function (z) {
    return {
      key: z.key, name: z.name,
      pct: z.hi >= 999 ? ">" + z.lo + "%" : z.lo + "~" + z.hi + "%",
      watts: f > 0 ? [Math.round(f * z.lo / 100), z.hi >= 999 ? null : Math.round(f * z.hi / 100)] : null,
      ifMid: z.ifMid,
    };
  });
}

/** W/kg 能力评级（参考 Coggan 对照表，女性整体下移约 0.7） */
function wkgLevel(wkg, gender) {
  var v = Number(wkg) || 0;
  var isF = gender === "female";
  var bands = isF
    ? [[1.8, "未训练"], [2.3, "休闲"], [3.0, "业余良好"], [3.5, "业余精英"], [4.1, "竞技级"], [99, "精英"]]
    : [[2.5, "未训练"], [3.0, "休闲"], [3.7, "业余良好"], [4.2, "业余精英 (Cat 3)"], [4.8, "竞技级 (Cat 2)"], [99, "精英"]];
  for (var i = 0; i < bands.length; i++) {
    if (v < bands[i][0]) return { wkg: round1(v), level: bands[i][1], index: i };
  }
  return { wkg: round1(v), level: bands[bands.length - 1][1], index: bands.length - 1 };
}

/** 单次训练负荷：IF 与 TSS（TSS = 小时 × IF² × 100） */
function rideTSS(inp) {
  var ftp = Number(inp.ftp) || 0;
  var np = Number(inp.np) || 0;
  var hours = Number(inp.hours) || 0;
  if (ftp <= 0 || hours <= 0) return { IF: 0, TSS: 0 };
  var iF = np / ftp;
  return { IF: round2(iF), TSS: Math.round(hours * iF * iF * 100) };
}

/** 状态判读：TSB = CTL − ATL（赛前理想 +15~+25） */
function formCheck(inp) {
  var ctl = Number(inp.ctl) || 0;
  var atl = Number(inp.atl) || 0;
  var tsb = ctl - atl;
  var state, advice;
  if (tsb < -30) { state = "过度疲劳"; advice = "立即减量，避免连续高强度"; }
  else if (tsb < -10) { state = "高效训练期"; advice = "负荷合理，注意睡眠与补给"; }
  else if (tsb <= 10) { state = "中性"; advice = "可维持当前节奏"; }
  else if (tsb <= 25) { state = "状态回升（赛前理想）"; advice = "适合安排目标活动或测试"; }
  else { state = "过度休息"; advice = "TSB 过高可能失去适应，安排一次强度刺激"; }
  return { ctl: round1(ctl), atl: round1(atl), tsb: round1(tsb), state: state, advice: advice };
}

/* ============================================================
 * 二、自驾：油耗 / 续航 / 加油点与休息分段
 * ========================================================== */

/** 续航：理论 = 油箱 ÷ 百公里油耗 ×100；保守 = 理论 ×0.8 */
function driveRange(inp) {
  var tank = Number(inp.tankL) || 0;
  var cons = Number(inp.l100km) || 0;
  if (tank <= 0 || cons <= 0) return { theoreticalKm: 0, conservativeKm: 0 };
  var theo = tank / cons * 100;
  return { theoreticalKm: Math.round(theo), conservativeKm: Math.round(theo * 0.8) };
}

/** 加油点规划：按保守续航的 65% 布点（经验区间 60%~70%） */
function fuelPlan(inp) {
  var total = Number(inp.totalKm) || 0;
  var cons = Number(inp.conservativeKm) || 0;
  if (total <= 0 || cons <= 0) return { count: 0, stops: [], needRefuel: false, note: "请先填写里程与续航" };
  var need = total > cons * 0.8;
  var step = cons * 0.65;
  var stops = [];
  var at = step;
  while (at < total * 0.92) {
    stops.push(Math.round(at));
    at += step;
  }
  return {
    needRefuel: need,
    count: stops.length,
    stops: stops,
    note: need
      ? "全程需途中加油 " + stops.length + " 次，油量剩 1/4~1/3 时即进站，勿等亮灯"
      : "单程在保守续航内，出发前加满即可",
  };
}

/** 行程分段：每 2~3 小时休息，夜间缩短至 1.5~2 小时；超 500km 建议分两天 */
function driveSegments(inp) {
  var total = Number(inp.totalKm) || 0;
  var speed = Number(inp.avgSpeed) || 80;
  var night = !!inp.night;
  if (total <= 0 || speed <= 0) return { segments: [], days: 0, note: "请先填写里程与均速" };
  var hoursTotal = total / speed;
  var interval = night ? 1.75 : 2.5;
  var segments = [];
  var done = 0, idx = 1;
  while (done < hoursTotal - 0.1) {
    var h = Math.min(interval, hoursTotal - done);
    segments.push({ index: idx, hours: round1(h), km: Math.round(h * speed), rest: true });
    done += h;
    idx++;
  }
  var days = total > 500 ? Math.ceil(total / 500) : 1;
  return {
    totalHours: round1(hoursTotal),
    segments: segments,
    restCount: Math.max(0, segments.length - 1),
    days: days,
    note: days > 1
      ? "全程 " + Math.round(total) + "km 建议分 " + days + " 天，避免疲劳驾驶"
      : "每 " + interval + " 小时进服务区活动 10~15 分钟",
  };
}

/* ============================================================
 * 三、高海拔：适应计划与风险分层
 * ========================================================== */

/**
 * 海拔适应计划：2500m 以上每日睡眠海拔升幅受限，每上升 1000m 安排适应日。
 * @param {{startAlt:number, targetAlt:number, days:number}} inp
 */
function altitudePlan(inp) {
  var start = Number(inp.startAlt) || 0;
  var target = Number(inp.targetAlt) || 0;
  var days = Number(inp.days) || 0;
  if (target <= start) return { feasible: true, itinerary: [], note: "目标海拔不高于起点，无需适应安排" };

  var gain = target - start;
  // 每日允许睡眠海拔升幅：>4200m 更保守（300m/日），3000m 以上 400m，其余 500m
  var dailyGain = target > 4200 ? 300 : (target > 3000 ? 400 : 500);
  var ascentDays = Math.ceil(gain / dailyGain);
  var restDays = Math.floor(gain / 1000); // 每上升约 1000m 安排 1 个适应日
  var minDays = ascentDays + restDays;

  var itinerary = [];
  var cur = start, day = 1, sinceRest = 0;
  while (cur < target && day <= Math.max(days, minDays) + 2) {
    // 累积上升接近 1000m 且尚未到顶 → 安排适应日
    if (sinceRest >= 1000 && target - cur > dailyGain) {
      itinerary.push({ day: day, sleepAlt: Math.round(cur), gain: 0, rest: true, note: "适应日：原地休息，可白天轻活动" });
      sinceRest = 0; day++; continue;
    }
    var step = Math.min(dailyGain, target - cur);
    cur += step; sinceRest += step;
    itinerary.push({
      day: day,
      sleepAlt: Math.round(cur),
      gain: Math.round(step),
      rest: false,
      note: cur >= target ? "抵达目标海拔" : "睡眠海拔 +" + Math.round(step) + "m",
    });
    day++;
  }
  return {
    feasible: days <= 0 ? true : days >= minDays,
    dailyGain: dailyGain,
    ascentDays: ascentDays,
    restDays: restDays,
    minDays: minDays,
    itinerary: itinerary,
    note: days > 0 && days < minDays
      ? "按安全升幅至少需要 " + minDays + " 天，当前 " + days + " 天偏紧，高反风险上升"
      : "遵循「爬高睡低」，每日睡眠海拔升幅不超过 " + dailyGain + "m",
  };
}

/** 高反风险分层（不替代医嘱） */
function altitudeRisk(inp) {
  var factors = [];
  var score = 0;
  var bmi = Number(inp.bmi) || 0;
  if (bmi >= 28) { factors.push("BMI ≥28（肥胖为高危因素）"); score += 2; }
  if (inp.rapidAscent) { factors.push("上升过快，缺乏阶梯适应"); score += 3; }
  if (inp.hasCardio) { factors.push("心脑血管或呼吸系统疾病史"); score += 3; }
  if (inp.hasHistory) { factors.push("既往高原肺水肿/脑水肿病史"); score += 3; }
  if (inp.smoke) { factors.push("吸烟"); score += 1; }
  if (inp.noAcclimatization) { factors.push("未安排适应日"); score += 2; }

  var level = score >= 6 ? "高危" : (score >= 3 ? "中危" : "低危");
  return {
    score: score,
    level: level,
    factors: factors,
    advice: score >= 6
      ? "建议出发前完成专科评估；全程严格阶梯上升，备好下撤方案"
      : (score >= 3 ? "建议放缓上升节奏并安排适应日，抵达后 24~48 小时静养" : "保持阶梯上升与充足饮水即可"),
    drugNote: "乙酰唑胺等预防用药需在医生指导下使用，本工具不构成用药建议",
  };
}

/** 高反识别与应急要点 */
var AMS_GUIDE = {
  mild: ["头痛（最常见）", "失眠", "恶心食欲差", "乏力头晕"],
  severe: ["静息时呼吸困难", "咳白色或粉红色泡沫痰", "步态不稳、共济失调", "意识模糊或嗜睡"],
  action: ["立即停止上升", "症状 24 小时无缓解或加重 → 立刻下撤", "不要留患者独处", "有条件时吸氧或使用便携加压舱"],
};

/* ============================================================
 * 四、越野跑 / 长距离耐力：补给策略（ACSM / ISSN）
 * ========================================================== */

/**
 * 补给策略：碳水按运动时长分档，钠按是否高温高汗，液体按出汗率。
 * @param {{hours:number, weightKg:number, hot:boolean, sweatRate:number}} inp
 */
function trailFuel(inp) {
  var h = Number(inp.hours) || 0;
  var w = Number(inp.weightKg) || 65;
  var hot = !!inp.hot;
  var sweat = Number(inp.sweatRate) || 0; // L/h，0 表示未实测

  // 碳水：Jeukendrup 阶梯模型
  var carb, carbNote;
  if (h < 1.25) { carb = 30; carbNote = "短程可少量补充或仅漱口"; }
  else if (h < 2.5) { carb = 45; carbNote = "单一糖源即可（30~60g/h）"; }
  else if (h < 3) { carb = 75; carbNote = "建议葡萄糖+果糖双糖组合（约 1:0.8）"; }
  else { carb = 90; carbNote = "90g/h 为默认上限，需经肠道训练验证"; }

  // 钠：常规 300~600 mg/h，高温高汗 600~1000
  var sodium = hot ? 800 : 450;
  // 液体：未实测出汗率时给保守区间
  var fluid = sweat > 0 ? [round1(sweat * 0.7), round1(sweat)] : [0.4, 0.8];
  // 咖啡因：3~6 mg/kg，建议 4 小时后使用
  var caffeine = h >= 4 ? [Math.round(w * 3), Math.round(w * 6)] : null;

  return {
    hours: round1(h),
    carbPerHour: carb,
    carbTotal: Math.round(carb * h),
    carbNote: carbNote,
    sodiumPerHour: sodium,
    sodiumNote: hot ? "高温高汗取 600~1000 mg/h，盐丸需配水服用" : "常规 300~600 mg/h，可随电解质饮料补充",
    fluidPerHour: fluid,
    fluidNote: sweat > 0 ? "按实测出汗率的 70%~100% 补充" : "出汗率个体差异大（0.5~4.0 L/h），建议实测校准",
    caffeine: caffeine,
    caffeineNote: caffeine ? "后段分次使用，避免夜间赛段影响睡眠" : "短程收益有限，可不安排",
    proteinNote: h >= 6 ? "超长距离每小时补 5~10g 蛋白质，减缓肌肉分解" : "短程无需赛中补蛋白",
  };
}

/** 分时段补给形态（100km 级别补给金字塔） */
function fuelSchedule(hours) {
  var h = Number(hours) || 0;
  var phases = [
    { from: 0, to: 3, carb: 70, form: "能量胶 / 运动饮料", note: "液体为主" },
    { from: 3, to: 8, carb: 60, form: "固体 + 能量胶", note: "饭团、香蕉、能量棒" },
    { from: 8, to: 12, carb: 50, form: "咸食 + 热食", note: "泡面、味噌汤、土豆" },
    { from: 12, to: 999, carb: 40, form: "任何能吃下的", note: "以胃部耐受为准" },
  ];
  return phases.filter(function (p) { return h > p.from; }).map(function (p) {
    var end = Math.min(p.to, h);
    return { from: p.from, to: end, carb: p.carb, form: p.form, note: p.note, subTotal: Math.round(p.carb * (end - p.from)) };
  });
}

/* ============================================================
 * 五、装备：背包重量与轻量化
 * ========================================================== */

/**
 * 背包负重评估：单日 ≤10% 体重，多日 ≤20% 体重。
 * @param {{bodyWeightKg:number, baseWeightKg:number, consumablesKg:number, tripType:string}} inp
 */
function packWeight(inp) {
  var bw = Number(inp.bodyWeightKg) || 0;
  var base = Number(inp.baseWeightKg) || 0;
  var cons = Number(inp.consumablesKg) || 0;
  var isDay = inp.tripType === "day";
  if (bw <= 0) return { ok: false, note: "请先填写体重" };
  var total = base + cons;
  var limitPct = isDay ? 10 : 20;
  var limit = bw * (isDay ? 0.1 : 0.2);
  var pct = total / bw * 100;
  var verdict = pct <= limitPct ? "达标" : (pct <= limitPct * 1.25 ? "偏重" : "超重");
  var cls = base < 4.5 ? "超轻 (UL)" : (base < 9 ? "轻量" : (base < 13 ? "常规" : "传统重装"));
  return {
    ok: true,
    totalKg: round1(total),
    baseKg: round1(base),
    limitKg: round1(limit),
    pctOfBody: round1(pct),
    limitPct: isDay ? 10 : 20,
    verdict: verdict,
    baseClass: cls,
    overKg: round1(Math.max(0, total - limit)),
    note: verdict === "达标"
      ? "负重控制在体重的 " + round1(pct) + "%，对膝踝友好"
      : "超出安全负重约 " + round1(Math.max(0, total - limit)) + "kg，建议优先精简「三大件」",
  };
}

/** 三大件占比：背包 / 庇护 / 睡眠系统通常接近基础重量一半 */
function bigThreeShare(inp) {
  var pack = Number(inp.pack) || 0;
  var shelter = Number(inp.shelter) || 0;
  var sleep = Number(inp.sleep) || 0;
  var total = Number(inp.baseWeightKg) || 0;
  var sum = pack + shelter + sleep;
  return {
    sumKg: round1(sum),
    sharePct: total > 0 ? round1(sum / total * 100) : 0,
    note: total > 0 && sum / total > 0.55
      ? "三大件占比偏高，从这里减重收益最大"
      : "三大件占比合理，可继续优化小件",
  };
}

/* ============================================================
 * 六、力量与专项体能标准
 * ========================================================== */

/** 力量等级分档 */
var STRENGTH_BANDS = ["未训练", "初学者", "中级", "高级", "精英"];

/**
 * 力量标准：以「相对体重倍数 ×BW」衡量（引体为次数、负重引体为 +BW%）。
 * 参考常见力量训练分级标准，女性基线整体下移。
 */
var STRENGTH_STANDARDS = {
  squat: { name: "后蹲", unit: "×BW", male: [0.35, 0.75, 1.25, 1.75, 2.25], female: [0.25, 0.5, 0.9, 1.25, 1.6] },
  deadlift: { name: "硬拉", unit: "×BW", male: [0.5, 1.0, 1.5, 2.0, 2.5], female: [0.35, 0.75, 1.1, 1.5, 2.0] },
  bench: { name: "卧推", unit: "×BW", male: [0.3, 0.6, 0.9, 1.25, 1.6], female: [0.2, 0.35, 0.55, 0.75, 1.0] },
  ohp: { name: "站姿推举", unit: "×BW", male: [0.2, 0.4, 0.6, 0.8, 1.05], female: [0.12, 0.25, 0.4, 0.55, 0.7] },
  row: { name: "划船", unit: "×BW", male: [0.25, 0.45, 0.7, 0.95, 1.2], female: [0.15, 0.3, 0.45, 0.65, 0.85] },
  pullup: { name: "引体向上", unit: "次", male: [1, 3, 8, 15, 25], female: [0, 1, 5, 10, 18], byReps: true },
  weightedPullup: { name: "负重引体", unit: "+BW%", male: [0, 5, 20, 35, 50], female: [0, 0, 10, 20, 30], byPercent: true },
};

/**
 * 各项目专项训练模板：关键指标 + 分阶段课表。
 * 每个项目的训练重点完全不同（攀岩=指力/抓握耐力，潜水=闭气/耳压，骑行=阈值/功率）。
 * load = 强度系数（用于估算训练负荷，与 TSS 同构：负荷 = 时长 × load² × 100）
 */
var SPORT_TEMPLATES = {
  climbing: {
    name: "攀岩 / 技术地形",
    focus: "指力与抓握耐力、核心张力、下肢驱动、柔韧",
    lifts: ["pullup", "weightedPullup", "deadlift", "ohp"],
    metrics: [
      { key: "pullup", name: "引体向上", unit: "次", type: "reps", target: { 初学者: 5, 中级: 10, 高级: 15, 精英: 20 }, desc: "基础拉力的核心指标" },
      { key: "hang20", name: "20mm 指力板悬挂", unit: "秒", type: "time", target: { 初学者: 8, 中级: 15, 高级: 30, 精英: 45 }, desc: "攀岩专项指力，力竭即停避免过度" },
      { key: "coreL", name: "L-sit 悬垂举腿", unit: "秒", type: "time", target: { 初学者: 10, 中级: 30, 高级: 60, 精英: 90 }, desc: "核心张力，决定悬垂时的身体控制" },
      { key: "squat", name: "后蹲", unit: "×BW", type: "ratio", target: { 初学者: 0.75, 中级: 1.25, 高级: 1.6, 精英: 2.0 }, desc: "下肢驱动与落地缓冲" },
    ],
    phases: {
      base: [
        { name: "ARC 耐力攀爬", share: 0.35, load: 0.5, desc: "连续攀爬 20~40 分钟不脱落，强度保持在可对话水平" },
        { name: "拮抗肌与肩部稳定", share: 0.2, load: 0.45, desc: "俯卧撑、肩外旋、面拉，预防攀岩肩" },
        { name: "核心与髋部柔韧", share: 0.2, load: 0.4, desc: "L-sit 进阶、髋屈肌与腘绳肌拉伸" },
        { name: "有氧基础", share: 0.25, load: 0.45, desc: "低强度有氧 30~45 分钟" },
      ],
      build: [
        { name: "力量耐力循环", share: 0.35, load: 0.75, desc: "4×4 抱石循环：4 条线路各 4 轮，组间充分休息" },
        { name: "指力板最大悬挂", share: 0.2, load: 0.8, desc: "20mm 边 7 秒悬 3 秒休 ×6，力竭即停，每周不超过 2 次" },
        { name: "引体 / 负重引体", share: 0.2, load: 0.75, desc: "负重约体重 20%~35%，4~6 组" },
        { name: "核心张力", share: 0.15, load: 0.6, desc: "前水平进阶、悬垂举腿" },
        { name: "恢复与柔韧", share: 0.1, load: 0.3, desc: "拉伸、筋膜放松" },
      ],
      peak: [
        { name: "极限抱石", share: 0.35, load: 0.9, desc: "接近极限难度尝试，组间充分休息保证动作质量" },
        { name: "目标线路模拟", share: 0.3, load: 0.85, desc: "模拟目标线路的难点序列与长度" },
        { name: "指力峰值", share: 0.15, load: 0.9, desc: "短时大强度悬挂，低组数保持神经募集" },
        { name: "恢复", share: 0.2, load: 0.3, desc: "轻爬 + 拉伸" },
      ],
      taper: [
        { name: "轻量攀爬", share: 0.5, load: 0.4, desc: "低难度保持手感，不尝试新强度" },
        { name: "短促激活", share: 0.2, load: 0.6, desc: "少量指力与引体激活神经" },
        { name: "皮肤与恢复", share: 0.3, load: 0.25, desc: "护理手部皮肤，保证睡眠" },
      ],
    },
  },

  diving: {
    name: "潜水",
    focus: "闭气与 CO₂ 耐受、耳压平衡、水中推进与中性浮力",
    lifts: ["row", "ohp"],
    metrics: [
      { key: "sta", name: "静态闭气 STA", unit: "秒", type: "time", target: { 初学者: 60, 中级: 120, 高级: 210, 精英: 300 }, desc: "CO₂ 耐受与放松能力" },
      { key: "dyn", name: "动态闭气 DYN", unit: "米", type: "dist", target: { 初学者: 25, 中级: 50, 高级: 75, 精英: 100 }, desc: "水下推进效率与耗氧" },
      { key: "swim200", name: "200m 游泳", unit: "秒", type: "time", target: { 初学者: 300, 中级: 240, 高级: 180, 精英: 150 }, desc: "水面游泳能力（考证基础项）" },
      { key: "tread", name: "踩水漂浮", unit: "分钟", type: "time", target: { 初学者: 5, 中级: 10, 高级: 15, 精英: 20 }, desc: "无辅助漂浮，水面自救基础" },
    ],
    phases: {
      base: [
        { name: "游泳与水中适应", share: 0.4, load: 0.5, desc: "200~400m 连续游，逐步延长距离" },
        { name: "呼吸肌与放松训练", share: 0.2, load: 0.4, desc: "腹式呼吸、横膈膜拉伸" },
        { name: "核心与肩背力量", share: 0.25, load: 0.55, desc: "划船、推举、平板支撑" },
        { name: "有氧基础", share: 0.15, load: 0.45, desc: "低强度有氧" },
      ],
      build: [
        { name: "CO₂ / O₂ 闭气表", share: 0.3, load: 0.65, desc: "静态闭气表训练，循序渐进，必须有人陪同" },
        { name: "动态闭气", share: 0.25, load: 0.7, desc: "泳池平潜距离递进，同样需同伴监护" },
        { name: "耳压平衡练习", share: 0.15, load: 0.4, desc: "法兰佐（Frenzel）技法，每日短时多次" },
        { name: "中性浮力与踢蹼", share: 0.2, load: 0.6, desc: "配重调整、trim 姿态、蛙踢效率" },
        { name: "恢复", share: 0.1, load: 0.3, desc: "放松与柔韧" },
      ],
      peak: [
        { name: "模拟下潜", share: 0.35, load: 0.8, desc: "按目标深度做完整流程演练（必须有潜伴/教练）" },
        { name: "救援演练", share: 0.25, load: 0.7, desc: "遇险处置、上升流程、装备检查" },
        { name: "闭气维持", share: 0.2, load: 0.7, desc: "保持闭气能力，不追求突破" },
        { name: "恢复", share: 0.2, load: 0.3, desc: "轻度水中活动" },
      ],
      taper: [
        { name: "轻度泳池", share: 0.5, load: 0.35, desc: "放松游，保持水感" },
        { name: "耳压与呼吸检查", share: 0.2, load: 0.3, desc: "确认耳压通畅、无感冒鼻塞" },
        { name: "装备检查", share: 0.3, load: 0.25, desc: "面镜、调节器、BCD 逐项确认" },
      ],
    },
  },

  cycling: {
    name: "骑行",
    focus: "有氧基础、乳酸阈值、爬坡力量耐力、集团轮换技术",
    lifts: ["squat", "deadlift", "row"],
    metrics: [
      { key: "ftpWkg", name: "FTP 功体比", unit: "W/kg", type: "ratio", target: { 初学者: 2.0, 中级: 3.0, 高级: 3.9, 精英: 4.6 }, desc: "骑行核心能力指标" },
      { key: "ftp20", name: "20 分钟最大功率", unit: "W", type: "absolute", target: null, desc: "由体重与功体比推算，用于设定训练区间" },
      { key: "squat", name: "后蹲", unit: "×BW", type: "ratio", target: { 初学者: 0.75, 中级: 1.25, 高级: 1.6, 精英: 2.0 }, desc: "爬坡与冲刺的力量基础" },
      { key: "longRide", name: "最长单次骑行", unit: "小时", type: "time", target: { 初学者: 2, 中级: 3.5, 高级: 5, 精英: 7 }, desc: "耐力续航" },
    ],
    phases: {
      base: [
        { name: "长距离有氧", share: 0.5, load: 0.65, desc: "稳定节奏（Z2），能正常对话的强度" },
        { name: "节奏课", share: 0.2, load: 0.83, desc: "中等强度连续输出，提升乳酸清除" },
        { name: "力量耐力", share: 0.2, load: 0.7, desc: "大齿比低踏频（50~60 rpm），强化肌腱" },
        { name: "恢复", share: 0.1, load: 0.45, desc: "轻松骑或拉伸" },
      ],
      build: [
        { name: "阈值间歇", share: 0.3, load: 0.98, desc: "8~12 分钟 × 4~6 组 @91~105% FTP，组间半程恢复" },
        { name: "长阈值", share: 0.2, load: 0.95, desc: "2×20 分钟 @91~105%，专为长距离拉练" },
        { name: "有氧长课", share: 0.3, load: 0.65, desc: "按目标活动配速执行，演练补给策略" },
        { name: "力量耐力", share: 0.1, load: 0.75, desc: "爬坡重复 / 低踏频" },
        { name: "恢复", share: 0.1, load: 0.45, desc: "轻松骑" },
      ],
      peak: [
        { name: "VO₂max 间歇", share: 0.25, load: 1.13, desc: "3~5 分钟 × 5~8 组，贴近爬坡强度" },
        { name: "阈值维持", share: 0.25, load: 0.98, desc: "2×15 分钟，保持阈值不掉" },
        { name: "模拟拉练", share: 0.35, load: 0.7, desc: "按目标行程的时长与爬升完整模拟" },
        { name: "恢复", share: 0.15, load: 0.45, desc: "轻松骑" },
      ],
      taper: [
        { name: "短促激活", share: 0.3, load: 0.85, desc: "3×3 分钟阈值，保持神经肌肉激活" },
        { name: "轻松有氧", share: 0.5, load: 0.6, desc: "时间短、强度低" },
        { name: "休息", share: 0.2, load: 0.3, desc: "拉伸与睡眠储备" },
      ],
    },
  },

  trailrun: {
    name: "越野跑",
    focus: "有氧跑量、垂直爬升能力、下坡离心控制、足踝稳定",
    lifts: ["squat", "deadlift", "row"],
    metrics: [
      { key: "weeklyKm", name: "周跑量", unit: "km", type: "dist", target: { 初学者: 20, 中级: 40, 高级: 65, 精英: 90 }, desc: "耐力跑的基础盘" },
      { key: "vam", name: "垂直爬升速度 VAM", unit: "m/h", type: "rate", target: { 初学者: 400, 中级: 600, 高级: 850, 精英: 1100 }, desc: "爬升效率，越野跑关键指标" },
      { key: "longRun", name: "最长单次", unit: "km", type: "dist", target: { 初学者: 12, 中级: 25, 高级: 40, 精英: 60 }, desc: "长距离续航" },
      { key: "squat", name: "后蹲", unit: "×BW", type: "ratio", target: { 初学者: 0.75, 中级: 1.25, 高级: 1.6, 精英: 2.0 }, desc: "下坡缓冲与抗疲劳" },
    ],
    phases: {
      base: [
        { name: "有氧跑量", share: 0.5, load: 0.6, desc: "低强度积累跑量，可对话配速" },
        { name: "爬升训练", share: 0.2, load: 0.75, desc: "持续上坡，提升 VAM" },
        { name: "力量与足踝", share: 0.2, load: 0.6, desc: "深蹲、弓步、单腿稳定、提踵" },
        { name: "恢复", share: 0.1, load: 0.4, desc: "轻松活动" },
      ],
      build: [
        { name: "爬坡重复", share: 0.3, load: 0.9, desc: "8~12 分钟上坡 ×4~6，慢跑下坡恢复" },
        { name: "节奏跑", share: 0.2, load: 0.85, desc: "连续 20~40 分钟阈值配速" },
        { name: "背靠背长距离", share: 0.3, load: 0.65, desc: "连续两天长课，模拟多日赛疲劳" },
        { name: "下坡技术", share: 0.1, load: 0.7, desc: "技术下坡的落地与步频控制" },
        { name: "恢复", share: 0.1, load: 0.4, desc: "轻松跑" },
      ],
      peak: [
        { name: "比赛配速", share: 0.3, load: 0.95, desc: "按目标配速与爬升做专项段" },
        { name: "VO₂ 爬坡间歇", share: 0.2, load: 1.1, desc: "3~5 分钟爬坡 ×5~8" },
        { name: "模拟赛段", share: 0.35, load: 0.75, desc: "完整模拟目标赛段距离与爬升" },
        { name: "恢复", share: 0.15, load: 0.4, desc: "轻松跑" },
      ],
      taper: [
        { name: "短促激活", share: 0.3, load: 0.8, desc: "短距离阈值跑" },
        { name: "轻松跑", share: 0.5, load: 0.55, desc: "低量保持" },
        { name: "休息", share: 0.2, load: 0.3, desc: "睡眠与碳水储备" },
      ],
    },
  },

  alpine: {
    name: "徒步 / 高海拔登山",
    focus: "负重行军、长时间有氧、爬升腿力、海拔适应",
    lifts: ["squat", "deadlift", "row", "pullup"],
    metrics: [
      { key: "packMarch", name: "负重行军", unit: "小时", type: "time", target: { 初学者: 2, 中级: 4, 高级: 6, 精英: 8 }, desc: "背负 15% 体重连续行走" },
      { key: "stepUp", name: "连续爬楼/台阶", unit: "分钟", type: "time", target: { 初学者: 10, 中级: 20, 高级: 35, 精英: 50 }, desc: "爬升专项腿力" },
      { key: "longDay", name: "最长单日", unit: "小时", type: "time", target: { 初学者: 4, 中级: 6, 高级: 9, 精英: 12 }, desc: "单日持续行进能力" },
      { key: "squat", name: "后蹲", unit: "×BW", type: "ratio", target: { 初学者: 0.75, 中级: 1.25, 高级: 1.6, 精英: 2.0 }, desc: "下撤时膝踝缓冲" },
    ],
    phases: {
      base: [
        { name: "有氧基础", share: 0.4, load: 0.6, desc: "快走 / 慢跑 / 骑行，积累有氧" },
        { name: "轻负重行军", share: 0.25, load: 0.65, desc: "背包 8%~12% 体重的连续行走" },
        { name: "腿力与核心", share: 0.25, load: 0.7, desc: "深蹲、弓步、台阶、平板支撑" },
        { name: "柔韧与恢复", share: 0.1, load: 0.35, desc: "拉伸" },
      ],
      build: [
        { name: "负重爬升", share: 0.35, load: 0.8, desc: "背包 15%~20% 体重，爬升 600~1000m" },
        { name: "背靠背长日", share: 0.25, load: 0.75, desc: "连续两天长距离，模拟多日行程" },
        { name: "台阶/爬楼", share: 0.2, load: 0.85, desc: "连续爬升 20~40 分钟" },
        { name: "核心与平衡", share: 0.1, load: 0.55, desc: "负重下的躯干稳定" },
        { name: "恢复", share: 0.1, load: 0.35, desc: "轻松活动" },
      ],
      peak: [
        { name: "模拟行程", share: 0.4, load: 0.85, desc: "按目标行程的时长、爬升、负重完整模拟" },
        { name: "连续日训练", share: 0.25, load: 0.8, desc: "连续 3 天递进负荷，检验恢复" },
        { name: "海拔适应", share: 0.2, load: 0.6, desc: "高住低练 / 低氧间歇（有条件时）" },
        { name: "恢复", share: 0.15, load: 0.35, desc: "轻松活动" },
      ],
      taper: [
        { name: "轻量负重行军", share: 0.45, load: 0.5, desc: "短时低负重保持" },
        { name: "激活", share: 0.2, load: 0.6, desc: "短时爬升激活" },
        { name: "装备与休息", share: 0.35, load: 0.25, desc: "整理装备、保证睡眠" },
      ],
    },
  },

  hiking: {
    name: "徒步 / 露营",
    focus: "有氧耐力、负重行军、基础力量",
    lifts: ["squat", "row", "pullup"],
    metrics: [
      { key: "longDay", name: "最长单日", unit: "小时", type: "time", target: { 初学者: 3, 中级: 5, 高级: 7, 精英: 10 }, desc: "单日持续行进" },
      { key: "packMarch", name: "负重行军", unit: "小时", type: "time", target: { 初学者: 1.5, 中级: 3, 高级: 5, 精英: 7 }, desc: "背负 12%~18% 体重" },
      { key: "squat", name: "后蹲", unit: "×BW", type: "ratio", target: { 初学者: 0.6, 中级: 1.0, 高级: 1.4, 精英: 1.8 }, desc: "基础腿力" },
    ],
    phases: {
      base: [
        { name: "有氧基础", share: 0.5, load: 0.6, desc: "快走 / 慢跑，建立有氧底子" },
        { name: "基础力量", share: 0.3, load: 0.65, desc: "深蹲、划船、核心" },
        { name: "柔韧恢复", share: 0.2, load: 0.35, desc: "拉伸与放松" },
      ],
      build: [
        { name: "负重行军", share: 0.4, load: 0.75, desc: "背包 12%~18% 体重的连续行走" },
        { name: "爬升训练", share: 0.25, load: 0.8, desc: "台阶或山道爬升" },
        { name: "有氧长课", share: 0.25, load: 0.65, desc: "长距离有氧" },
        { name: "恢复", share: 0.1, load: 0.35, desc: "轻松活动" },
      ],
      peak: [
        { name: "模拟行程", share: 0.45, load: 0.8, desc: "按目标行程负重与距离演练" },
        { name: "连续日", share: 0.25, load: 0.75, desc: "连续两天出行" },
        { name: "装备磨合", share: 0.15, load: 0.4, desc: "新鞋新包提前磨合" },
        { name: "恢复", share: 0.15, load: 0.35, desc: "轻松活动" },
      ],
      taper: [
        { name: "轻量徒步", share: 0.4, load: 0.5, desc: "短距离放松走，保持腿感" },
        { name: "短促激活", share: 0.2, load: 0.6, desc: "低组数深蹲与核心激活" },
        { name: "装备整理", share: 0.4, load: 0.25, desc: "清点装备与补给，提前磨合鞋袜" },
      ],
    },
  },

  skiing: {
    name: "滑雪",
    focus: "股四头肌与臀腿力量、离心制动、平衡与核心、有氧",
    lifts: ["squat", "deadlift", "row"],
    metrics: [
      { key: "squat", name: "后蹲", unit: "×BW", type: "ratio", target: { 初学者: 0.9, 中级: 1.4, 高级: 1.8, 精英: 2.2 }, desc: "滑雪腿力要求高于一般项目" },
      { key: "wallSit", name: "静蹲", unit: "秒", type: "time", target: { 初学者: 45, 中级: 90, 高级: 150, 精英: 240 }, desc: "等长收缩耐力，直接对应滑降姿势" },
      { key: "singleLegHop", name: "单腿跳稳定", unit: "次", type: "reps", target: { 初学者: 5, 中级: 10, 高级: 20, 精英: 30 }, desc: "落地稳定的专项指标" },
      { key: "corePlank", name: "平板支撑", unit: "秒", type: "time", target: { 初学者: 60, 中级: 120, 高级: 180, 精英: 300 }, desc: "躯干稳定" },
    ],
    phases: {
      base: [
        { name: "腿力基础", share: 0.4, load: 0.7, desc: "深蹲、腿举、罗马尼亚硬拉" },
        { name: "有氧基础", share: 0.3, load: 0.6, desc: "低强度有氧" },
        { name: "核心与平衡", share: 0.2, load: 0.5, desc: "平板支撑、平衡板" },
        { name: "柔韧", share: 0.1, load: 0.35, desc: "髋踝活动度" },
      ],
      build: [
        { name: "力量与离心控制", share: 0.35, load: 0.85, desc: "深蹲加重、慢速下放（3~5 秒离心）" },
        { name: "增强式训练", share: 0.2, load: 0.9, desc: "跳箱、侧向跳，落地务必缓冲" },
        { name: "静蹲与等长", share: 0.15, load: 0.75, desc: "静蹲 60~120 秒 ×3~4" },
        { name: "有氧", share: 0.2, load: 0.6, desc: "维持心肺" },
        { name: "恢复", share: 0.1, load: 0.35, desc: "拉伸放松" },
      ],
      peak: [
        { name: "雪上专项", share: 0.4, load: 0.85, desc: "连续滑降，控制节奏" },
        { name: "力量维持", share: 0.25, load: 0.8, desc: "低组数保持力量" },
        { name: "反应与平衡", share: 0.2, load: 0.7, desc: "不稳定面训练" },
        { name: "恢复", share: 0.15, load: 0.35, desc: "放松" },
      ],
      taper: [
        { name: "激活", share: 0.3, load: 0.6, desc: "短时腿力激活" },
        { name: "轻量有氧", share: 0.4, load: 0.5, desc: "保持循环" },
        { name: "装备检查", share: 0.3, load: 0.25, desc: "雪板固定器、刃口、护具" },
      ],
    },
  },

  moto: {
    name: "摩旅 / 长途骑行",
    focus: "核心与颈背耐力、注意力维持、长途适应",
    lifts: ["row", "deadlift", "ohp"],
    metrics: [
      { key: "longRide", name: "连续骑行", unit: "小时", type: "time", target: { 初学者: 2, 中级: 4, 高级: 7, 精英: 10 }, desc: "长途续航" },
      { key: "corePlank", name: "平板支撑", unit: "秒", type: "time", target: { 初学者: 60, 中级: 120, 高级: 180, 精英: 300 }, desc: "躯干稳定，直接影响长途疲劳" },
      { key: "deadlift", name: "硬拉", unit: "×BW", type: "ratio", target: { 初学者: 0.75, 中级: 1.25, 高级: 1.7, 精英: 2.1 }, desc: "后链力量，支撑骑行姿态" },
    ],
    phases: {
      base: [
        { name: "核心与后链", share: 0.45, load: 0.65, desc: "划船、硬拉、平板支撑" },
        { name: "有氧基础", share: 0.35, load: 0.55, desc: "低强度有氧" },
        { name: "柔韧", share: 0.2, load: 0.35, desc: "颈肩与髋部活动度" },
      ],
      build: [
        { name: "长途适应", share: 0.4, load: 0.7, desc: "逐步延长连续骑行时间" },
        { name: "力量维持", share: 0.3, load: 0.7, desc: "核心、后链、肩背" },
        { name: "间歇有氧", share: 0.2, load: 0.65, desc: "提升心肺储备" },
        { name: "恢复", share: 0.1, load: 0.35, desc: "拉伸" },
      ],
      peak: [
        { name: "满载模拟", share: 0.45, load: 0.75, desc: "按目标行程载重与时长演练" },
        { name: "力量维持", share: 0.25, load: 0.7, desc: "核心与后链" },
        { name: "车况与路线", share: 0.15, load: 0.3, desc: "车辆检查与路线规划" },
        { name: "恢复", share: 0.15, load: 0.35, desc: "放松" },
      ],
      taper: [
        { name: "放松骑行", share: 0.35, load: 0.45, desc: "短途放松，不做新刺激" },
        { name: "核心激活", share: 0.25, load: 0.5, desc: "平板支撑与颈背放松，预防长途劳损" },
        { name: "车辆与装备", share: 0.4, load: 0.25, desc: "保养、胎压、证件与路线复核" },
      ],
    },
  },
};

/* ============================================================
 * 七、出行前体能需求评估
 * ========================================================== */

/** 活动类型 → 体能需求画像权重（tpl 指向 SPORT_TEMPLATES 的训练模板） */
var DEMAND_PROFILES = {
  hike_day: { label: "单日徒步", tpl: "hiking", ctl: 35, wkg: 0, longH: 0.55, caps: ["aerobic", "strength"], altscale: false },
  hike_alpine: { label: "高海拔徒步", tpl: "alpine", ctl: 50, wkg: 0, longH: 0.75, caps: ["aerobic", "strength", "altitude"], altscale: true },
  hike_camping: { label: "重装露营", tpl: "hiking", ctl: 50, wkg: 0, longH: 0.8, caps: ["aerobic", "strength", "load"], altscale: false },
  scrambling: { label: "技术地形 / 攀爬", tpl: "climbing", ctl: 55, wkg: 0, longH: 0.8, caps: ["aerobic", "strength", "tech"], altscale: false },
  snow_mountain: { label: "雪山攀登", tpl: "alpine", ctl: 65, wkg: 0, longH: 0.9, caps: ["aerobic", "strength", "altitude", "tech"], altscale: true },
  alpine_climb: { label: "高山攀登", tpl: "alpine", ctl: 70, wkg: 0, longH: 0.95, caps: ["aerobic", "strength", "altitude", "tech"], altscale: true },
  cycling: { label: "骑行", tpl: "cycling", ctl: 55, wkg: 3.2, longH: 0.85, caps: ["aerobic", "threshold"], altscale: false },
  trailrun: { label: "越野跑", tpl: "trailrun", ctl: 60, wkg: 0, longH: 0.85, caps: ["aerobic", "threshold", "tech"], altscale: false },
  skiing: { label: "滑雪", tpl: "skiing", ctl: 45, wkg: 0, longH: 0.6, caps: ["strength", "tech"], altscale: false },
  diving: { label: "潜水", tpl: "diving", ctl: 35, wkg: 0, longH: 0.5, caps: ["aerobic"], altscale: false },
  moto: { label: "摩旅", tpl: "moto", ctl: 40, wkg: 0, longH: 0.7, caps: ["aerobic"], altscale: false },
};

/** 能力项说明 */
var CAPABILITIES = {
  aerobic: { name: "有氧基础", desc: "长时间低强度持续输出的能力，是一切耐力的地基" },
  threshold: { name: "乳酸阈值", desc: "在较高强度下维持而不快速积累乳酸的能力" },
  strength: { name: "力量耐力", desc: "负重爬升与长时间肌肉工作的抗疲劳能力" },
  tech: { name: "技术动作", desc: "地形判断、攀爬/下降/过河等专项技术" },
  altitude: { name: "海拔适应", desc: "低氧环境下的工作能力，需阶梯上升获得" },
  load: { name: "负重行军", desc: "背负 10~20% 体重长时间行走的专项适应" },
};

/**
 * 体能需求评估：由行程数据推算所需体能画像。
 * @param {{activityType:string, distanceKm:number, ascentM:number, days:number, maxAltitude:number}} inp
 */
function assessDemand(inp) {
  var type = inp.activityType || "hike_day";
  var prof = DEMAND_PROFILES[type] || DEMAND_PROFILES.hike_day;
  var dist = Number(inp.distanceKm) || 0;
  var asc = Number(inp.ascentM) || 0;
  var days = Math.max(1, Number(inp.days) || 1);
  var alt = Number(inp.maxAltitude) || 0;

  // 运动量：ITRA km-effort = 距离 + 爬升/100
  var effort = round1(dist + asc / 100);
  // 奈史密斯：4km/h + 每 600m 爬升 1 小时
  var rawHours = dist / 4 + asc / 600;
  var moveHours = round1(rawHours);
  var longestDay = round1(rawHours / days);

  // 所需 CTL：以类型基线为底，按运动量与海拔上调
  var ctl = prof.ctl;
  if (effort > 60) ctl += 10;
  else if (effort > 30) ctl += 5;
  if (alt >= 5000) ctl += 15;
  else if (alt >= 4000) ctl += 10;
  else if (alt >= 3000) ctl += 5;
  if (longestDay > 8) ctl += 5;
  ctl = Math.min(95, Math.round(ctl));

  // 所需最长单日时长：类型基线与实际推算取大
  var needLong = round1(Math.max(prof.longH * 8, longestDay));
  // 所需周训练时长：约为所需 CTL 的 8%（经验）
  var weeklyHours = round1(ctl * 0.08);
  // 骑行：所需 W/kg（按爬升与距离上调）
  var needWkg = prof.wkg > 0 ? round1(prof.wkg + Math.min(1.0, asc / 3000)) : 0;

  var caps = prof.caps.map(function (k) {
    return { key: k, name: CAPABILITIES[k].name, desc: CAPABILITIES[k].desc };
  });

  return {
    typeLabel: prof.label,
    effort: effort,
    moveHours: moveHours,
    longestDayHours: longestDay,
    requiredCtl: ctl,
    requiredWeeklyHours: weeklyHours,
    requiredLongestSession: needLong,
    requiredWkg: needWkg,
    capabilities: caps,
    altitudeFactor: alt >= 2500 ? { apply: true, minAcclimatizeDays: alt > 4200 ? 5 : 3, note: "海拔 " + alt + "m 需安排阶梯适应" } : { apply: false },
    note: "评估基于运动量（km-effort " + effort + "）与最高海拔推算，实际还受天气、负重、睡眠影响",
  };
}

/**
 * 当前体能与需求对比：找出短板。
 * @param {{ctl:number, weeklyHours:number, longestHours:number, wkg:number}} current
 * @param {object} demand assessDemand 的返回
 */
function compareFitness(current, demand) {
  var cur = current || {};
  var items = [];
  function push(key, name, curV, needV, unit, higherBetter) {
    var ok = higherBetter ? (Number(curV) || 0) >= needV : (Number(curV) || 0) <= needV;
    items.push({
      key: key, name: name,
      current: Number(curV) || 0, required: needV, unit: unit,
      ok: ok,
      gap: round1(Math.abs((Number(curV) || 0) - needV)),
    });
  }
  push("ctl", "训练负荷 CTL", cur.ctl, demand.requiredCtl, "", true);
  push("weekly", "周训练时长", cur.weeklyHours, demand.requiredWeeklyHours, "h", true);
  push("long", "最长单次训练", cur.longestHours, demand.requiredLongestSession, "h", true);
  if (demand.requiredWkg > 0) push("wkg", "功体比 W/kg", cur.wkg, demand.requiredWkg, "", true);

  var ready = items.filter(function (i) { return i.ok; }).length;
  var weakest = items.slice().sort(function (a, b) {
    return (b.required - b.current) / (b.required || 1) - (a.required - a.current) / (a.required || 1);
  })[0];

  // 从当前 CTL 到所需 CTL 需要几周（每周安全 +6）
  var gapCtl = Math.max(0, demand.requiredCtl - (Number(cur.ctl) || 0));
  var weeksNeeded = gapCtl > 0 ? Math.ceil(gapCtl / 6) : 0;

  return {
    items: items,
    readyCount: ready,
    total: items.length,
    verdict: ready === items.length ? "体能达标" : (ready >= items.length - 1 ? "基本达标，有短板" : "尚未达标，需系统备赛"),
    weakest: weakest,
    weeksNeeded: weeksNeeded,
    note: weeksNeeded > 0
      ? "按每周 +6 CTL 的安全增速，约需 " + weeksNeeded + " 周系统训练"
      : "当前体能可支撑该行程，保持规律训练即可",
  };
}

/* ============================================================
 * 七、自动生成训练计划（周期化）
 * ========================================================== */

/** 训练阶段模板 */
var TRAINING_PHASES = {
  base: { key: "base", name: "基础期", focus: "建立有氧基础，提升长时间低强度输出", zones: ["z2", "z3"] },
  build: { key: "build", name: "强化期", focus: "提高乳酸阈值与爬坡力量耐力", zones: ["z4", "z2"] },
  peak: { key: "peak", name: "巅峰期", focus: "专项强度刺激，贴近目标活动特征", zones: ["z5", "z4"] },
  taper: { key: "taper", name: "减量期", focus: "降低疲劳、保持强度，赛前状态回升", zones: ["z2", "z4"] },
};

/**
 * 周期化训练计划生成。
 * 核心规则：CTL 每周安全增速 5~8（默认 6），周 TSS ≈ 目标 CTL × 7；
 * 减量期最后 1~2 周总量降至 60% / 40%，使 TSB 回升至 +15~+25。
 * @param {{currentCtl:number, targetCtl:number, weeks:number, weeklyHours:number, activityType:string}} inp
 */
function generateTrainingPlan(inp) {
  var cur = Number(inp.currentCtl) || 0;
  var target = Number(inp.targetCtl) || 0;
  var weeks = Math.max(1, Math.min(52, Number(inp.weeks) || 8));
  var hours = Number(inp.weeklyHours) || 6;
  var type = inp.activityType || "hike_day";
  var prof = DEMAND_PROFILES[type] || DEMAND_PROFILES.hike_day;

  // 每周期望增速：先看需要多少，再套安全上限
  var needed = (target - cur) / weeks;
  var ramp = Math.max(0, Math.min(8, needed > 8 ? 8 : needed)); // 安全上限 +8
  var achievable = cur + ramp * weeks;

  // 阶段划分
  var taperWeeks = weeks >= 8 ? 2 : 1;
  var peakWeeks = weeks >= 12 ? 2 : (weeks >= 8 ? 1 : 0);
  var buildWeeks = Math.max(1, Math.round((weeks - taperWeeks - peakWeeks) * 0.55));
  var baseWeeks = Math.max(0, weeks - taperWeeks - peakWeeks - buildWeeks);

  var plan = [];
  var w = 1;
  function addWeeks(count, phaseKey) {
    for (var i = 0; i < count; i++) {
      var pr = TRAINING_PHASES[phaseKey];
      var isTaper = phaseKey === "taper";
      var taperIdx = isTaper ? (taperWeeks - i) : 0; // 2=减量第一周, 1=赛前周
      var targetCtl = cur + ramp * w;
      var weeklyTss = targetCtl * 7;
      var factor = 1;
      if (isTaper) factor = taperIdx >= 2 ? 0.6 : 0.4;
      plan.push(buildWeek({
        week: w, phase: pr, targetCtl: targetCtl,
        weeklyTss: weeklyTss * factor, hours: hours * factor,
        isTaper: isTaper, prof: prof,
      }));
      w++;
    }
  }
  addWeeks(baseWeeks, "base");
  addWeeks(buildWeeks, "build");
  addWeeks(peakWeeks, "peak");
  addWeeks(taperWeeks, "taper");

  return {
    weeks: weeks,
    startCtl: round1(cur),
    endCtl: round1(cur + ramp * weeks),
    targetCtl: round1(target),
    weeklyRamp: round1(ramp),
    achievable: achievable >= target - 2,
    phases: [
      { key: "base", name: TRAINING_PHASES.base.name, weeks: baseWeeks, focus: TRAINING_PHASES.base.focus },
      { key: "build", name: TRAINING_PHASES.build.name, weeks: buildWeeks, focus: TRAINING_PHASES.build.focus },
      { key: "peak", name: TRAINING_PHASES.peak.name, weeks: peakWeeks, focus: TRAINING_PHASES.peak.focus },
      { key: "taper", name: TRAINING_PHASES.taper.name, weeks: taperWeeks, focus: TRAINING_PHASES.taper.focus },
    ].filter(function (p) { return p.weeks > 0; }),
    plan: plan,
    verdict: achievable >= target - 2
      ? "目标可达：按每周 +" + round1(ramp) + " CTL 推进，末段减量后 TSB 可回升至 +15~+25"
      : "目标偏高：" + weeks + " 周最多约达 CTL " + round1(achievable) + "（安全增速上限 +8/周），建议延长周期或下调预期",
    note: "计划基于 CTL/TSS 模型生成；每 4~6 周复测一次阈值，据实调整",
  };
}

/** 生成单周课表 */
function buildWeek(cfg) {
  var ph = cfg.phase;
  var h = cfg.hours;
  var isTaper = cfg.isTaper;
  var sessions = [];
  function add(name, zoneKey, hours, desc) {
    var z = findBy(POWER_ZONES, zoneKey) || POWER_ZONES[1];
    sessions.push({
      name: name, zone: z.key, zoneName: z.name,
      hours: round1(hours),
      tss: Math.round(hours * z.ifMid * z.ifMid * 100),
      desc: desc,
    });
  }

  if (ph.key === "base") {
    add("长距离有氧", "z2", h * 0.5, "稳定节奏，能正常对话的强度");
    add("节奏课", "z3", h * 0.2, "中等强度连续输出，提升乳酸清除");
    add("力量耐力", "z2", h * 0.2, "大齿比低踏频 / 负重爬坡，强化肌腱与关节");
    add("轻松恢复", "z1", h * 0.1, "促进恢复，可替换为拉伸与放松");
  } else if (ph.key === "build") {
    add("阈值间歇 A", "z4", h * 0.3, "8~12 分钟 × 4~6 组 @90~95% 阈值，组间半程恢复");
    add("阈值间歇 B", "z4", h * 0.2, "2×20 分钟 @91~105%，专为长距离拉练设计");
    add("有氧长课", "z2", h * 0.35, "补给策略演练，按目标活动配速执行");
    add("力量耐力", "z3", h * 0.15, "爬坡重复 / 负重台阶，模拟行程爬升");
  } else if (ph.key === "peak") {
    add("专项强度", "z5", h * 0.25, "3~5 分钟 × 5~8 组，贴近目标活动爬升强度");
    add("阈值维持", "z4", h * 0.25, "2×15 分钟，保持阈值不掉");
    add("模拟拉练", "z2", h * 0.4, "按目标行程的时长与爬升做一次完整模拟");
    add("恢复", "z1", h * 0.1, "低强度放松");
  } else {
    if (isTaper) {
      add("短促激活", "z4", h * 0.3, "3×3 分钟阈值，保持神经肌肉激活");
      add("轻松有氧", "z2", h * 0.6, "时间短、强度低，重在保持 Circulation");
      add("完全休息", "z1", h * 0.1, "拉伸 / 散步，保证睡眠");
    } else {
      add("有氧保持", "z2", h * 0.7, "维持有氧，不做新刺激");
      add("激活", "z4", h * 0.3, "短促阈值，避免状态流失");
    }
  }

  // 海拔相关活动补充适应建议
  var extra = null;
  if (cfg.prof && cfg.prof.altscale && !isTaper) {
    extra = "本周含海拔适应目标：有条件时安排一次高住低练或低氧间歇";
  }

  return {
    week: cfg.week,
    phase: ph.key,
    phaseName: ph.name,
    targetCtl: round1(cfg.targetCtl),
    weeklyTss: Math.round(cfg.weeklyTss),
    hours: round1(h),
    sessions: sessions,
    extra: extra,
  };
}

/* ============================================================
 * 八、活动进行中：补给品数据库 / 能量与水分 / 背包实时状态
 * ========================================================== */

/** 常见补给品：重量、体积、热量与电解质（用于活动中的实时消耗记账） */
var SUPPLY_DB = [
  { key: "snickers", name: "士力架", spec: "51g", cat: "food", unit: "条", weightG: 51, volumeL: 0.08, kcal: 250, carbG: 30, sodiumMg: 120, waterMl: 0 },
  { key: "gel", name: "能量胶", spec: "40g", cat: "food", unit: "支", weightG: 40, volumeL: 0.05, kcal: 110, carbG: 27, sodiumMg: 50, waterMl: 0 },
  { key: "banana", name: "香蕉", spec: "约120g", cat: "food", unit: "根", weightG: 120, volumeL: 0.15, kcal: 105, carbG: 27, sodiumMg: 1, waterMl: 89 },
  { key: "bar", name: "能量棒", spec: "50g", cat: "food", unit: "根", weightG: 50, volumeL: 0.08, kcal: 210, carbG: 25, sodiumMg: 100, waterMl: 0 },
  { key: "nuts", name: "混合坚果", spec: "30g", cat: "food", unit: "份", weightG: 30, volumeL: 0.06, kcal: 180, carbG: 6, sodiumMg: 80, waterMl: 0 },
  { key: "biscuit", name: "压缩饼干", spec: "100g", cat: "food", unit: "块", weightG: 100, volumeL: 0.15, kcal: 450, carbG: 65, sodiumMg: 300, waterMl: 0 },
  { key: "jerky", name: "牛肉干", spec: "30g", cat: "food", unit: "份", weightG: 30, volumeL: 0.05, kcal: 100, carbG: 3, sodiumMg: 400, waterMl: 0 },
  { key: "choco", name: "巧克力", spec: "50g", cat: "food", unit: "块", weightG: 50, volumeL: 0.07, kcal: 270, carbG: 28, sodiumMg: 30, waterMl: 0 },
  { key: "potato", name: "咸煮土豆", spec: "100g", cat: "food", unit: "份", weightG: 100, volumeL: 0.12, kcal: 90, carbG: 20, sodiumMg: 250, waterMl: 60 },
  { key: "noodle", name: "速食面", spec: "100g", cat: "food", unit: "份", weightG: 100, volumeL: 0.2, kcal: 450, carbG: 55, sodiumMg: 1200, waterMl: 0 },
  { key: "raisin", name: "葡萄干", spec: "40g", cat: "food", unit: "份", weightG: 40, volumeL: 0.05, kcal: 120, carbG: 32, sodiumMg: 5, waterMl: 0 },
  { key: "water500", name: "饮用水", spec: "500ml", cat: "drink", unit: "瓶", weightG: 520, volumeL: 0.5, kcal: 0, carbG: 0, sodiumMg: 0, waterMl: 500 },
  { key: "water1000", name: "饮用水", spec: "1L", cat: "drink", unit: "瓶", weightG: 1030, volumeL: 1.0, kcal: 0, carbG: 0, sodiumMg: 0, waterMl: 1000 },
  { key: "sportsdrink", name: "运动饮料", spec: "500ml", cat: "drink", unit: "瓶", weightG: 530, volumeL: 0.5, kcal: 120, carbG: 30, sodiumMg: 300, waterMl: 500 },
  { key: "electrolyte", name: "电解质冲剂", spec: "1包", cat: "drink", unit: "包", weightG: 8, volumeL: 0.02, kcal: 10, carbG: 2, sodiumMg: 500, waterMl: 0 },
  { key: "saltcap", name: "盐丸", spec: "1粒", cat: "drink", unit: "粒", weightG: 1, volumeL: 0, kcal: 0, carbG: 0, sodiumMg: 300, waterMl: 0 },
  { key: "caffeine", name: "咖啡因片", spec: "200mg", cat: "drink", unit: "片", weightG: 1, volumeL: 0, kcal: 0, carbG: 0, sodiumMg: 0, waterMl: 0 },
  { key: "fuel", name: "炉头燃料", spec: "100ml", cat: "fuel", unit: "份", weightG: 100, volumeL: 0.12, kcal: 0, carbG: 0, sodiumMg: 0, waterMl: 0 },
];

/** 各活动 MET（代谢当量）基线，用于估算热量消耗 */
var MET_TABLE = {
  hike_day: 4.3, hike_alpine: 6.0, hike_camping: 6.5, scrambling: 7.0,
  snow_mountain: 8.0, alpine_climb: 8.5, cycling: 8.0, trailrun: 10.0,
  skiing: 7.0, diving: 7.0, moto: 3.5, rest: 1.0,
};

function findSupply(key) {
  for (var i = 0; i < SUPPLY_DB.length; i++) if (SUPPLY_DB[i].key === key) return SUPPLY_DB[i];
  return null;
}

/* ============================================================
 * 可食用性判定
 *   只有「食品 / 饮品」才是可以消耗记账的补给；手机、身份证、头灯、
 *   充电宝等随身物品只能计入背负重量，不允许"吃掉"。
 * ========================================================== */
var EDIBLE_CATS = { food: 1, drink: 1 };

/* 中文 / 英文类别词 → 规范枚举。装备库用中文类别（食品/饮品/装备…），
 * 补给库用英文枚举（food/drink/gear/fuel）。不归一化会导致
 * category="食品" 传进来时 itemEdible 判 false，食品被误当装备。 */
var CAT_ALIAS = {
  food: "food", drink: "drink", fuel: "fuel", gear: "gear",
  "食品": "food", "食物": "food", "补给": "food", "零食": "food",
  "饮品": "drink", "饮料": "drink", "水": "drink",
  "装备": "gear", "衣物": "gear", "服装三层": "gear", "鞋服": "gear",
  "footwear": "gear", "clothing": "gear",
  "药品": "gear", "firstaid": "gear",
  "电子": "gear", "electronics": "gear",
  "炊具": "gear", "照明": "gear", "工具": "gear",
  "庇护露营": "gear", "sleep": "gear", "急救": "gear",
  "导航通讯": "gear", "技术装备": "gear", "hydration": "gear",
  "accessory": "gear", "其他": "gear", "unknown": "gear",
};

/** 把任意类别词（中英文）归一化到 food/drink/fuel/gear 枚举 */
function normalizeCat(cat) {
  if (!cat) return "";
  var c = String(cat).trim();
  return CAT_ALIAS[c] || "";
}

/** 是否可食用（可消耗记账） */
function isEdibleSupply(s) {
  if (!s) return false;
  return !!EDIBLE_CATS[s.cat];
}

/* 含"水/胶"等字但是装备，需先排除，避免把水壶当饮料、胶带当能量胶 */
var GEAR_HINTS = ["水壶", "水袋", "水杯", "水具", "净水", "滤水", "保温杯", "水桶",
  "胶带", "胶布", "面粉袋", "面包袋", "干衣", "干鞋", "干燥剂"];
var DRINK_WORDS = ["水", "饮", "茶", "咖", "汁", "汤", "冲剂", "电解质", "可乐", "啤酒", "奶昔",
  "water", "drink", "juice", "coffee", "tea", "cola", "electrolyte", "sport drink"];
var FOOD_WORDS = ["食", "饭", "面", "面包", "包子", "饼", "干", "果", "仁", "肉", "肠", "蛋",
  "奶", "糖", "巧", "豆", "薯", "粉", "糊", "粥", "粮", "冻", "酱", "盐", "蕉", "棒", "胶",
  "energy gel", "gel", "energy bar", "bar", "snack", "nut", "cheese", "bread", "jerky", "candy", "biscuit"];
var GEAR_WORDS = ["手机", "电话", "身份证", "证件", "钱包", "钥匙", "充电", "电源", "电池",
  "头灯", "手电", "打火", "刀", "绳", "登山杖", "杖", "帐", "睡袋", "衣物", "裤", "鞋", "袜",
  "帽", "手套", "墨镜", "眼镜", "背包", "腰包", "收纳", "地图", "指北", "哨", "纸巾", "湿巾",
  "药品", "绷带", "创可贴", "相机", "对讲", "定位", "轨迹", "gps", "phone", "card", "id",
  "power", "torch", "lamp", "rope", "tent", "sleeping"];
var FUEL_WORDS = ["燃料", "气罐", "酒精", "汽油", "fuel", "gas"];

/**
 * 按名称推断物资类别：food / drink / fuel / gear / unknown
 * 未命中任何关键词时返回 "unknown" —— 一律按不可食用处理，
 * 宁可让用户手动确认，也不要误把装备当成补给吃掉。
 */
function inferSupplyCat(name) {
  var s = String(name || "").toLowerCase();
  if (!s) return "unknown";
  var i;
  for (i = 0; i < GEAR_HINTS.length; i++) if (s.indexOf(GEAR_HINTS[i].toLowerCase()) >= 0) return "gear";
  for (i = 0; i < FUEL_WORDS.length; i++) if (s.indexOf(FUEL_WORDS[i].toLowerCase()) >= 0) return "fuel";
  for (i = 0; i < DRINK_WORDS.length; i++) if (s.indexOf(DRINK_WORDS[i].toLowerCase()) >= 0) return "drink";
  for (i = 0; i < FOOD_WORDS.length; i++) if (s.indexOf(FOOD_WORDS[i].toLowerCase()) >= 0) return "food";
  for (i = 0; i < GEAR_WORDS.length; i++) if (s.indexOf(GEAR_WORDS[i].toLowerCase()) >= 0) return "gear";
  return "unknown";
}

/**
 * 把任意 key / 名称解析成规范补给条目。
 *   1) 先按 key 精确命中 SUPPLY_DB
 *   2) 再按名称模糊命中（如 "士力架" → snickers）
 *   3) 都没有则按名称推断类别，生成一条"自定义"兜底条目
 * 返回对象一定非空，便于 UI 直接消费。
 */
function resolveSupply(keyOrName) {
  var raw = String(keyOrName == null ? "" : keyOrName).trim();
  if (!raw) return null;
  var hit = findSupply(raw);
  if (hit) return Object.assign({ synthetic: false }, hit);

  var low = raw.toLowerCase();
  for (var i = 0; i < SUPPLY_DB.length; i++) {
    var s = SUPPLY_DB[i];
    var n = String(s.name || "").toLowerCase();
    if (!n) continue;
    if (n === low || low.indexOf(n) >= 0 || n.indexOf(low) >= 0) {
      return Object.assign({ synthetic: false, alias: raw }, s);
    }
  }

  var cat = inferSupplyCat(raw);
  var edible = !!EDIBLE_CATS[cat];
  return {
    key: raw, name: raw, spec: "自定义", cat: cat, unit: "份",
    weightG: 0, volumeL: 0,
    kcal: 0, carbG: 0, sodiumMg: 0, waterMl: 0,
    synthetic: true, edible: edible,
  };
}

/** 统一取"是否可食用"（兼容 DB 条目、自定义条目与补给单条目） */
function supplyEdible(s) {
  if (!s) return false;
  return !!EDIBLE_CATS[s.cat];
}

/** 千卡 → 千焦 */
function kcalToKj(kcal) { return Math.round(kcal * 4.184); }

/**
 * 热量消耗：水平代谢（MET）× 负重修正 + 爬升机械功。
 * 爬升：kcal = 总重(kg) × 爬升(m) × 0.0094（含 25% 人体效率）
 */
function energyBurn(inp) {
  var type = inp.activityType || "hike_day";
  var met = MET_TABLE[type] || MET_TABLE.hike_day;
  var bw = Number(inp.weightKg) || 65;
  var pk = Number(inp.packKg) || 0;
  var hours = Number(inp.hours) || 0;
  var asc = Number(inp.ascentM) || 0;

  var packRatio = bw > 0 ? pk / bw : 0;
  var metEff = met * (1 + packRatio * 0.8);      // 负重每占体重 10%，代谢约 +8%
  var flatKcal = metEff * bw * hours;
  var climbKcal = asc > 0 ? (bw + pk) * asc * 0.0094 : 0;
  var total = flatKcal + climbKcal;
  return {
    metBase: round1(met),
    metEff: round2(metEff),
    flatKcal: Math.round(flatKcal),
    climbKcal: Math.round(climbKcal),
    totalKcal: Math.round(total),
    totalKj: kcalToKj(total),
    perHourKcal: hours > 0 ? Math.round(total / hours) : 0,
  };
}

/** 出汗率与失水量：sweatRate ≈ 0.35 + MET×0.055 (L/h)，高温 ×1.25 */
function fluidLoss(inp) {
  var type = inp.activityType || "hike_day";
  var met = MET_TABLE[type] || MET_TABLE.hike_day;
  var hot = !!inp.hot;
  var hours = Number(inp.hours) || 0;
  var rate = (0.35 + met * 0.055) * (hot ? 1.25 : 1);
  return {
    sweatRateLh: round2(rate),
    totalMl: Math.round(rate * hours * 1000),
    perHourMl: Math.round(rate * 1000),
    note: hot ? "高温环境下出汗率上调 25%" : "常温估算，个体差异大（0.5~4.0 L/h）",
  };
}

/**
 * 背包实时状态：负重与容量随消耗自动更新。
 * @param {{items:[{key,qty,used}], capacityL:number, bodyWeightKg:number}} inp
 */
function packState(inp) {
  var items = inp.items || [];
  var cap = Number(inp.capacityL) || 0;
  var bw = Number(inp.bodyWeightKg) || 0;
  var totalG = 0, usedG = 0, volL = 0, usedVolL = 0;
  var detail = [];

  items.forEach(function (it) {
    /* 兼容只有 name 没有 key 的自定义行 */
    var s = resolveSupply(it.key || it.name);
    if (!s) return;
    var qty = Number(it.qty) || 0;
    var used = Number(it.used) || 0;
    var remain = Math.max(0, qty - used);
    /* 自定义物品允许在行内自带 weightG / volumeL（例如"士力架 51g / 0.08L"）。
     * 行内为 0 视为用户明确填 0（如盐丸体积），未填才回落到标准库。 */
    var wG = Number(it.weightG);
    if (!(wG > 0)) wG = s.weightG;
    var vL = Number(it.volumeL);
    if (!(vL >= 0)) vL = Number(s.volumeL) || 0;
    totalG += wG * qty;
    usedG += wG * used;
    volL += vL * qty;
    usedVolL += vL * used;
    detail.push({
      key: s.key, name: s.name, spec: s.spec, cat: s.cat, unit: s.unit,
      qty: qty, used: used, remain: remain,
      weightG: wG, volumeL: vL,
      remainWeightG: wG * remain,
      remainVolumeL: round2(vL * remain),
      edible: supplyEdible(s),
    });
  });

  var remainG = totalG - usedG;
  var remainVolL = volL - usedVolL;
  var pctOfBody = bw > 0 ? (remainG / 1000) / bw * 100 : 0;
  /* 背包剩余空间 = 容量 − 当前物资占用体积（吃掉一份即释放一份空间） */
  var freeVolL = cap > 0 ? Math.max(0, cap - remainVolL) : 0;
  var overflowVolL = cap > 0 ? Math.max(0, remainVolL - cap) : 0;
  return {
    detail: detail,
    totalWeightKg: round2(totalG / 1000),
    consumedWeightKg: round2(usedG / 1000),
    remainWeightKg: round2(remainG / 1000),
    volumeUsedL: round2(remainVolL),        // 兼容旧字段名：实为"当前占用体积"
    volumeTotalL: round2(volL),
    volumeConsumedL: round2(usedVolL),      // 已被吃掉而释放的体积
    remainVolumeL: round2(remainVolL),      // 当前物资占用体积
    capacityL: round2(cap),
    freeVolumeL: round2(freeVolL),          // 背包剩余空间
    overflowVolumeL: round2(overflowVolL),  // 超出容量的体积
    volumePct: cap > 0 ? round1(remainVolL / cap * 100) : 0,
    pctOfBody: round1(pctOfBody),
    warnings: [
      bw > 0 && pctOfBody > 20 ? "负重已超体重 20%，注意膝踝负荷" : null,
      cap > 0 && remainVolL > cap ? "物资体积超出背包容量" : null,
    ].filter(Boolean),
  };
}

/**
 * 记录一次消耗：更新摄入与背包状态。
 * @param {{supplyKey:string, qty:number, pack:object, intake:object}} inp
 */
function consumeSupply(inp) {
  var s = resolveSupply(inp.supplyKey);
  if (!s) return { ok: false, msg: "未找到该物资" };
  /* 只有食品 / 饮品可以消耗记账；手机、身份证等随身物品只能计入负重 */
  if (!supplyEdible(s)) {
    return { ok: false, msg: "「" + (s.name || inp.supplyKey) + "」不是可食用物资，不能记账消耗" };
  }
  var n = Number(inp.qty) || 1;
  return {
    ok: true,
    supply: s,
    qty: n,
    gain: {
      kcal: s.kcal * n,
      kj: kcalToKj(s.kcal * n),
      carbG: s.carbG * n,
      sodiumMg: s.sodiumMg * n,
      waterMl: s.waterMl * n,
    },
    packDelta: {
      weightG: s.weightG * n,
      volumeL: round2(s.volumeL * n),
    },
    desc: "消耗 " + s.name + " ×" + n + "：热量 +" + (s.kcal * n) + " kcal（" + kcalToKj(s.kcal * n) + " kJ）"
      + (s.waterMl ? "，水分 +" + (s.waterMl * n) + "ml" : "")
      + (s.sodiumMg ? "，钠 +" + (s.sodiumMg * n) + "mg" : "")
      + "；背包 -" + (s.weightG * n) + "g",
  };
}

/**
 * 身体状态总账：消耗 vs 摄入。
 * @param {{activityType, hours, weightKg, packKg, ascentM, hot, intake}} inp
 */
function bodyStatus(inp) {
  var hours = Number(inp.hours) || 0;
  var bw = Number(inp.weightKg) || 65;
  var burn = energyBurn(inp);
  var fluid = fluidLoss(inp);
  var it = inp.intake || {};

  var intakeKcal = Number(it.kcal) || 0;
  var intakeWater = Number(it.waterMl) || 0;
  var intakeSodium = Number(it.sodiumMg) || 0;
  var intakeCarb = Number(it.carbG) || 0;

  var balance = intakeKcal - burn.totalKcal;
  var fluidBalance = intakeWater - fluid.totalMl;
  var bodyDropPct = fluidBalance < 0 ? (-fluidBalance / 1000) / bw * 100 : 0;

  return {
    hours: round1(hours),
    burn: burn,
    fluid: fluid,
    intake: { kcal: intakeKcal, carbG: intakeCarb, waterMl: intakeWater, sodiumMg: intakeSodium },
    balanceKcal: Math.round(balance),
    balanceKj: kcalToKj(balance),
    fluidBalanceMl: Math.round(fluidBalance),
    bodyDropPct: round1(bodyDropPct),
    sodiumTargetMg: Math.round((inp.hot ? 800 : 450) * hours),
    sodiumGapMg: Math.round((inp.hot ? 800 : 450) * hours - intakeSodium),
    kcalStatus: balance >= 0 ? "热量盈余" : (balance > -800 ? "轻度亏空" : "严重亏空，需立即补给"),
    fluidStatus: bodyDropPct > 4 ? "脱水风险高" : (bodyDropPct > 2 ? "轻度脱水" : "水分平衡良好"),
    note: "水分以「体重下降不超过 2%」为安全线；热量亏空每小时建议不超过 400 kcal",
  };
}

/** 活动中的补给建议（下一小时该补什么、补多少） */
function supplyAdvice(inp) {
  var elapsed = Number(inp.elapsedHours) || 0;
  var planHours = Number(inp.planHours) || Math.max(2, elapsed + 1);
  var f = trailFuel({ hours: planHours, weightKg: inp.weightKg, hot: inp.hot, sweatRate: inp.sweatRate });
  var phases = fuelSchedule(planHours);
  var cur = null;
  phases.forEach(function (p) { if (elapsed >= p.from && elapsed < p.to) cur = p; });
  if (!cur) cur = phases[phases.length - 1] || { form: "能量胶 / 运动饮料", carb: f.carbPerHour, note: "" };

  var carbNeed = cur ? cur.carb : f.carbPerHour;
  // 换算成常见补给品份数
  var snickers = Math.max(1, Math.round(carbNeed / 30 * 10) / 10);
  var gels = Math.max(1, Math.round(carbNeed / 27 * 10) / 10);
  return {
    nextHour: {
      carbG: carbNeed,
      waterMl: Math.round(f.fluidPerHour[1] * 1000),
      sodiumMg: f.sodiumPerHour,
      form: cur.form,
      note: cur.note,
    },
    equivalents: [
      { supply: "士力架", qty: snickers, unit: "条", kcal: Math.round(snickers * 250) },
      { supply: "能量胶", qty: gels, unit: "支", kcal: Math.round(gels * 110) },
    ],
    phases: phases,
    base: f,
  };
}

/* ============================================================
 * 八·补 食物补给单（独立录入 / 独立计算 / 独立食用）
 *   —— 补给单自成一套账，与随身物资分开：
 *      · 单独录入：任意食品 / 饮品可自带 单份重量、单份体积、热量
 *      · 单独计算：总份数、总热量、总重量、总体积、对需求的覆盖率
 *      · 单独食用：吃一份 → 摄入热量，同时重量下降、背包空间回升
 *      重量与体积都计入总背负；食用后两者同步扣减。
 * ========================================================== */

/** 补给单类别选项（UI picker 用） */
var SUPPLY_KINDS = [
  { key: "food", name: "食品" },
  { key: "drink", name: "饮品" },
  { key: "gear", name: "装备/随身" },
];

/** 宽松取数：空串 / null / undefined 视为未填，回落到默认值；只接受 ≥0 的数 */
function _num(v, dflt) {
  if (v === "" || v === null || v === undefined) return dflt;
  var x = Number(v);
  return isFinite(x) && x >= 0 ? x : dflt;
}

/**
 * 规范化一条补给单录入（统一按"单份"口径存）。
 * 输入可为字符串（仅名称）或对象：
 *   { key, name, cat, unit, qty, used, weightG, volumeL, kcal, carbG, sodiumMg, waterMl }
 * 未填字段优先从标准补给库按名称带出，其次按 0 计。
 */
function makeSupplyItem(input) {
  if (input == null) return null;
  var raw = typeof input === "string" ? { name: input } : input;
  if (!raw || typeof raw !== "object") return null;
  var label = String(raw.name || raw.key || "").trim();
  if (!label) return null;
  var base = resolveSupply(raw.key || label) || {};
  /* 归一化类别：装备库传的中文类别（食品/饮品/装备…）要先映射成
   * food/drink/gear 枚举，否则 itemEdible 判 false，食品被误当装备。
   * 优先级：显式 cat（归一化后）→ 标准库 cat → 按名称推断。 */
  var cat = normalizeCat(raw.cat) || base.cat || inferSupplyCat(label);
  /* 名称认不出来时归入"装备/随身"，避免被误当成补给吃掉 */
  if (cat === "unknown" || !cat) cat = "gear";
  /* key 归一化：命中标准补给库就用标准 key（"士力架" → snickers），否则用原名 */
  var normKey = (base && !base.synthetic && base.key) ? base.key : String(raw.key || label);
  var explicit = raw.weightG !== undefined || raw.volumeL !== undefined || raw.kcal !== undefined;
  var item = {
    key: String(normKey).slice(0, 32),
    name: String(raw.name || base.name || label).trim().slice(0, 24),
    spec: String(raw.spec || base.spec || "").slice(0, 16),
    cat: cat,
    unit: String(raw.unit || base.unit || (cat === "drink" ? "瓶" : "份")).slice(0, 6),
    qty: Math.max(0, Math.round(_num(raw.qty, 1))),
    used: Math.max(0, Math.round(_num(raw.used, 0))),
    weightG: Math.round(_num(raw.weightG, _num(base.weightG, 0))),
    volumeL: round2(_num(raw.volumeL, _num(base.volumeL, 0))),
    kcal: Math.round(_num(raw.kcal, _num(base.kcal, 0))),
    carbG: round1(_num(raw.carbG, _num(base.carbG, 0))),
    sodiumMg: Math.round(_num(raw.sodiumMg, _num(base.sodiumMg, 0))),
    waterMl: Math.round(_num(raw.waterMl, _num(base.waterMl, 0))),
    custom: !!raw.custom || !!base.synthetic || explicit,
  };
  if (item.used > item.qty) item.used = item.qty;
  return item;
}

/** 补给单中某一条是否可食用（可记"吃"） */
function itemEdible(it) {
  return !!it && !!EDIBLE_CATS[it.cat];
}

/**
 * 食物补给单独立核算（与随身物资分开记账，但重量/体积都并入总背负）。
 * @param {{items, extraItems, capacityL, basePackKg, carryKg, bodyWeightKg,
 *          planHours, activityType, ascentM, hot}} inp
 *   items      —— 补给单条目（食品 / 饮品）
 *   extraItems —— 随身物资条目（非食用，只并入负重与体积，不参与份数/热量核算）
 */
function analyzeSupplyList(inp) {
  inp = inp || {};
  var rawItems = (inp.items || []).map(makeSupplyItem).filter(Boolean);
  var extraItems = (inp.extraItems || []).map(makeSupplyItem).filter(Boolean);
  var cap = _num(inp.capacityL, 0);
  var baseKg = _num(inp.basePackKg, 0);
  var bw = _num(inp.bodyWeightKg, 0);
  var hours = _num(inp.planHours, 0);

  /* 随身物资：只统计重量与体积（并入总背负），不进补给单的份数 / 热量账 */
  var carryG = 0, carryL = 0;
  extraItems.forEach(function (it) {
    carryG += it.weightG * it.qty;
    carryL += it.volumeL * it.qty;
  });
  var carryKg = inp.carryKg === undefined ? carryG / 1000 : _num(inp.carryKg, 0);

  var qty = 0, used = 0, totalKcal = 0, eatenKcal = 0;
  var carbG = 0, carbEaten = 0, sodiumMg = 0, sodiumEaten = 0, waterMl = 0, waterEaten = 0;
  var wTotalG = 0, wEatenG = 0, vTotalL = 0, vEatenL = 0;
  var detail = [];

  rawItems.forEach(function (it) {
    var u = Math.min(it.used, it.qty);
    var remain = Math.max(0, it.qty - u);
    qty += it.qty; used += u;
    totalKcal += it.kcal * it.qty; eatenKcal += it.kcal * u;
    carbG += it.carbG * it.qty; carbEaten += it.carbG * u;
    sodiumMg += it.sodiumMg * it.qty; sodiumEaten += it.sodiumMg * u;
    waterMl += it.waterMl * it.qty; waterEaten += it.waterMl * u;
    wTotalG += it.weightG * it.qty; wEatenG += it.weightG * u;
    vTotalL += it.volumeL * it.qty; vEatenL += it.volumeL * u;
    detail.push({
      key: it.key, name: it.name, unit: it.unit, cat: it.cat, custom: it.custom,
      qty: it.qty, used: u, remain: remain,
      weightG: it.weightG, volumeL: it.volumeL, kcal: it.kcal,
      remainWeightG: Math.round(it.weightG * remain),
      remainVolumeL: round2(it.volumeL * remain),
      eatenKcal: Math.round(it.kcal * u),
      kcalPer100g: it.weightG > 0 ? Math.round(it.kcal / it.weightG * 100) : 0,
      edible: itemEdible(it),
    });
  });

  var remainG = Math.max(0, wTotalG - wEatenG);
  var remainL = Math.max(0, vTotalL - vEatenL);
  var supplyKg = remainG / 1000;
  var totalPackKg = baseKg + carryKg + supplyKg;
  var pctOfBody = bw > 0 ? totalPackKg / bw * 100 : 0;
  var remainKcal = Math.max(0, totalKcal - eatenKcal);
  var remainCarb = Math.max(0, carbG - carbEaten);
  var remainWater = Math.max(0, waterMl - waterEaten);
  var remainSodium = Math.max(0, sodiumMg - sodiumEaten);

  /* 需求侧：碳水走 Jeukendrup 阶梯；热量按"能耗的 50% 由补给覆盖"的通用口径 */
  var fuel = trailFuel({ hours: hours, weightKg: bw, hot: !!inp.hot });
  var burn = energyBurn({
    activityType: inp.activityType, hours: hours, weightKg: bw,
    packKg: totalPackKg, ascentM: _num(inp.ascentM, 0),
  });
  var needKcal = Math.round(burn.totalKcal * 0.5);
  var needCarb = fuel.carbTotal;
  var needWater = Math.round(fuel.fluidPerHour[1] * hours * 1000);
  var needSodium = Math.round(fuel.sodiumPerHour * hours);
  var pctOf = function (a, b) { return b > 0 ? round1(Math.min(999, a / b * 100)) : 0; };
  /* 背包占用 = 补给单体积 + 随身物资体积；吃掉补给即释放对应空间 */
  var allL = remainL + carryL;
  var freeL = cap > 0 ? Math.max(0, cap - allL) : 0;
  var overflowL = cap > 0 ? Math.max(0, allL - cap) : 0;

  var warnings = [];
  if (needKcal > 0 && remainKcal < needKcal) {
    warnings.push("剩余补给热量仅够需求的 " + pctOf(remainKcal, needKcal) + "%，建议补足");
  }
  if (needWater > 0 && remainWater < needWater) {
    warnings.push("剩余饮水量不足（" + remainWater + " / " + needWater + " ml）");
  }
  if (overflowL > 0) warnings.push("物资体积超出背包容量 " + round1(overflowL) + " L");
  if (bw > 0 && pctOfBody > 20) warnings.push("总背负已超体重 20%，注意膝踝负荷");

  return {
    items: rawItems,
    detail: detail,
    count: rawItems.length,
    totalQty: qty,
    usedQty: used,
    remainQty: Math.max(0, qty - used),
    weight: {
      totalKg: round2(wTotalG / 1000),
      eatenKg: round2(wEatenG / 1000),
      remainKg: round2(remainG / 1000),
      /* 剩余补给的能量密度（kcal/g），轻量化选品核心指标 */
      kcalPerG: remainG > 0 ? round1(remainKcal / remainG) : 0,
    },
    volume: {
      totalL: round2(vTotalL),          // 补给单总体积（含已吃掉的）
      releasedL: round2(vEatenL),       // 已吃掉而释放的体积
      remainL: round2(remainL),         // 补给单当前占用
      carryL: round2(carryL),           // 随身物资占用
      allL: round2(allL),               // 背包总占用 = 补给 + 随身
      capacityL: round2(cap),
      freeL: round2(freeL),             // 剩余空间
      usedPct: cap > 0 ? round1(allL / cap * 100) : 0,
      overflowL: round2(overflowL),
    },
    load: {
      baseKg: round2(baseKg), carryKg: round2(carryKg), supplyKg: round2(supplyKg),
      totalKg: round2(totalPackKg), pctOfBody: round1(pctOfBody),
    },
    energy: {
      totalKcal: Math.round(totalKcal), totalKj: kcalToKj(totalKcal),
      eatenKcal: Math.round(eatenKcal), remainKcal: Math.round(remainKcal),
      carbG: round1(carbG), carbRemainG: round1(remainCarb),
      waterMl: Math.round(waterMl), sodiumMg: Math.round(sodiumMg),
    },
    need: {
      kcal: needKcal, carbG: needCarb, waterMl: needWater, sodiumMg: needSodium,
      burnKcal: burn.totalKcal,
    },
    cover: {
      kcalPct: pctOf(remainKcal, needKcal),
      carbPct: pctOf(remainCarb, needCarb),
      waterPct: pctOf(remainWater, needWater),
      sodiumPct: pctOf(remainSodium, needSodium),
    },
    warnings: warnings,
  };
}

/**
 * 食用补给单中的一份：返回营养增益 + 重量/体积释放量。
 * 食用后背包总负重下降、已占体积下降（即剩余空间回升）。
 */
function eatFromSupply(item, n) {
  var it = makeSupplyItem(item);
  if (!it) return { ok: false, msg: "补给条目无效" };
  if (!itemEdible(it)) {
    return { ok: false, msg: "「" + it.name + "」不是可食用物资，不能记账消耗" };
  }
  var q = Math.max(1, Math.round(_num(n, 1)));
  var gainKcal = Math.round(it.kcal * q);
  return {
    ok: true, item: it, qty: q,
    gain: {
      kcal: gainKcal, kj: kcalToKj(gainKcal),
      carbG: round1(it.carbG * q), sodiumMg: Math.round(it.sodiumMg * q),
      waterMl: Math.round(it.waterMl * q),
    },
    release: { weightG: Math.round(it.weightG * q), volumeL: round2(it.volumeL * q) },
    desc: "吃掉 " + it.name + " ×" + q + "：热量 +" + gainKcal + " kcal；负重 −"
      + Math.round(it.weightG * q) + " g，背包释放 " + round2(it.volumeL * q) + " L",
  };
}

/* ============================================================
 * 八·补二 行进状态与累计消耗（速率锁定 / 分段重算 / 暂停扣除）
 *   —— 温度、体重、负重、GPX 爬升率一次算定，之后不随时钟漂移：
 *      · 行进中按锁定速率累加消耗；暂停则停止累加
 *      · 填入已行进里程后，自动判定所处分段，
 *        并逐段用真实爬升 / 下降重算累计消耗与失水
 *      · 补给账目独立，不参与重算
 * ========================================================== */

/**
 * 出发即锁定的"每小时消耗速率"（kcal/h、ml/h、mg/h）。
 * 依据身体指标（体重）+ 负重 + 路线爬升率一次算定，途中不随时间漂移。
 * @param {{bodyWeightKg, packKg, activityType, speedKmh, ascentPerKm, hot, tempC}} inp
 */
function lockRates(inp) {
  inp = inp || {};
  var bw = _num(inp.bodyWeightKg, 65);
  var pk = _num(inp.packKg, 0);
  var type = inp.activityType || "hike_day";
  var met = MET_TABLE[type] || MET_TABLE.hike_day;
  var hot = !!inp.hot || _num(inp.tempC, 20) >= 28;
  var metEff = met * (1 + (bw > 0 ? pk / bw : 0) * 0.8);
  var speed = _num(inp.speedKmh, 0);
  var ascPerKm = _num(inp.ascentPerKm, 0);

  var flatKcalPerH = metEff * bw;                              // 水平位移
  var climbKcalPerH = (bw + pk) * (ascPerKm * speed) * 0.0094; // 爬升机械功
  var sweatRate = (0.35 + met * 0.055) * (hot ? 1.25 : 1);
  return {
    activityType: type,
    met: round1(met), metEff: round2(metEff),
    bodyWeightKg: bw, packKg: round2(pk),
    speedKmh: round2(speed), ascentPerKm: Math.round(ascPerKm),
    flatKcalPerHour: Math.round(flatKcalPerH),
    climbKcalPerHour: Math.round(climbKcalPerH),
    kcalPerHour: Math.round(flatKcalPerH + climbKcalPerH),
    waterMlPerHour: Math.round(sweatRate * 1000),
    sodiumMgPerHour: hot ? 800 : 450,
    sweatRateLh: round2(sweatRate),
    hot: hot,
  };
}

/**
 * 按"已行进里程"定位当前分段，并算出累计爬升 / 下降。
 * 段内按里程比例线性分摊该段的爬升与下降。
 * @param {{segments, doneKm}} inp
 */
function segmentProgress(inp) {
  inp = inp || {};
  var segs = (inp.segments || []).filter(function (s) {
    return s && Number(s.distance) > 0;
  });
  var doneKm = _num(inp.doneKm, 0);
  var totalKm = 0;
  segs.forEach(function (s) { totalKm += Number(s.distance) || 0; });
  if (totalKm > 0 && doneKm > totalKm) doneKm = totalKm;

  var leftKm = doneKm;
  var curIndex = 0, inSegKm = 0, segRemainKm = 0;
  var doneAscent = 0, doneDescent = 0, totalAscent = 0, totalDescent = 0;
  var rows = [];

  segs.forEach(function (s, i) {
    var d = Number(s.distance) || 0;
    var asc = Number(s.ascent) || 0;
    var desc = Number(s.descent) || 0;
    totalAscent += asc; totalDescent += desc;
    var walked = Math.max(0, Math.min(d, leftKm));
    leftKm -= walked;
    var frac = d > 0 ? walked / d : 0;
    doneAscent += asc * frac;
    doneDescent += desc * frac;
    rows.push({
      index: i,
      name: s.name || ("第 " + (i + 1) + " 段"),
      distance: round2(d), ascent: Math.round(asc), descent: Math.round(desc),
      walkedKm: round2(walked),
      ascentDoneM: Math.round(asc * frac),
      descentDoneM: Math.round(desc * frac),
      progressPct: Math.round(frac * 100),
      done: walked >= d - 0.0001 && d > 0,
      current: false,
    });
  });

  /* 当前所处分段：第一个"没走完"的段；全走完则停在最后一段 */
  curIndex = 0;
  for (var i = 0; i < rows.length; i++) {
    if (!rows[i].done) { curIndex = i; break; }
    curIndex = i;
  }
  if (rows.length) {
    rows[curIndex].current = true;
    inSegKm = rows[curIndex].walkedKm;
    segRemainKm = Math.max(0, rows[curIndex].distance - inSegKm);
  }

  return {
    segments: rows,
    curIndex: curIndex,
    cur: rows[curIndex] || null,
    next: rows[curIndex + 1] || null,
    totalKm: round2(totalKm),
    doneKm: round2(doneKm),
    remainKm: round2(Math.max(0, totalKm - doneKm)),
    inSegKm: round2(inSegKm),
    segRemainKm: round2(segRemainKm),
    progressPct: totalKm > 0 ? round1(doneKm / totalKm * 100) : 0,
    totalAscentM: Math.round(totalAscent),
    totalDescentM: Math.round(totalDescent),
    doneAscentM: Math.round(doneAscent),
    doneDescentM: Math.round(doneDescent),
    remainAscentM: Math.max(0, Math.round(totalAscent - doneAscent)),
    atEnd: totalKm > 0 && doneKm >= totalKm - 0.0001,
  };
}

/**
 * 累计消耗重算：把"有效行进时长"按已走里程分摊到各段，
 * 逐段用该段真实爬升 / 下降算热量与失水后求和。
 * 结果天然是"累计口径"（包含此前已消耗的部分），补给账目不受影响。
 *
 * @param {{segments, doneKm, movingHours, planHours, bodyWeightKg, packKg,
 *          activityType, speedKmh, hot, tempC}} inp
 */
/**
 * 依据 GPX 采样点（{km, ele}）算"走到 doneKm 时"的累计爬升 / 下降与当前海拔。
 * 采样点按里程升序；3 点滑动平均 + 3m 变化阈值去噪（与 GPX 导入口径一致），
 * 最高 / 最低海拔取原始值，避免平滑削峰。
 */
function gpxProgressAt(points, doneKm) {
  var pts = (points || []).filter(function (p) {
    return p && isFinite(Number(p.km)) && isFinite(Number(p.ele));
  });
  if (pts.length < 2) return null;
  var target = _num(doneKm, 0);

  /* 截取到目标里程：不足则取插值点 */
  var slice = [];
  for (var i = 0; i < pts.length; i++) {
    var km = Number(pts[i].km);
    var ele = Number(pts[i].ele);
    if (km <= target + 1e-9) { slice.push({ km: km, ele: ele }); continue; }
    var prev = pts[i - 1];
    if (prev) {
      var k0 = Number(prev.km), e0 = Number(prev.ele);
      var t = km > k0 ? (target - k0) / (km - k0) : 0;
      t = Math.max(0, Math.min(1, t));
      slice.push({ km: target, ele: e0 + (ele - e0) * t });
    }
    break;
  }
  if (slice.length === 0) return null;

  var walkEle = slice.map(function (p) { return p.ele; });
  var fullMax = -Infinity, fullMin = Infinity;
  pts.forEach(function (p) {
    var v = Number(p.ele);
    if (v > fullMax) fullMax = v;
    if (v < fullMin) fullMin = v;
  });
  if (slice.length === 1) {
    var only = Math.round(walkEle[0]);
    return {
      usedGpx: true, km: round2(target), pointCount: 1,
      ascentM: 0, descentM: 0, ele: only,
      maxEleM: Math.round(fullMax), minEleM: Math.round(fullMin),
      fullAscentM: 0, fullDescentM: 0,
    };
  }

  var sum = function (arr) {
    var sm = arr;
    if (arr.length >= 20) {
      sm = arr.map(function (v, idx) {
        var a = arr[idx - 1] == null ? v : arr[idx - 1];
        var b = arr[idx + 1] == null ? v : arr[idx + 1];
        return (a + v + b) / 3;
      });
    }
    var TH = arr.length >= 20 ? 3 : 1;
    var ascent = 0, descent = 0;
    var ref = sm[0];
    for (var j = 1; j < sm.length; j++) {
      var d = sm[j] - ref;
      if (d >= TH) { ascent += d; ref = sm[j]; }
      else if (d <= -TH) { descent += -d; ref = sm[j]; }
    }
    return { ascent: ascent, descent: descent };
  };

  var acc = sum(walkEle);
  /* 最高 / 最低海拔取「全程原始值」——路线固有属性，不随已走里程变化 */
  var maxE = -Infinity, minE = Infinity;
  pts.forEach(function (p) {
    var v = Number(p.ele);
    if (v > maxE) maxE = v;
    if (v < minE) minE = v;
  });
  var full = sum(pts.map(function (p) { return Number(p.ele); }));

  return {
    usedGpx: true,
    km: round2(target),
    pointCount: slice.length,
    ele: Math.round(walkEle[walkEle.length - 1]),
    ascentM: Math.round(acc.ascent),
    descentM: Math.round(acc.descent),
    maxEleM: Math.round(maxE),
    minEleM: Math.round(minE),
    fullAscentM: Math.round(full.ascent),
    fullDescentM: Math.round(full.descent),
  };
}

/**
 * 累计消耗重算：填了「已行进里程」之后，
 *   1) 用分段数据判定"大概走到哪一段"（位置）
 *   2) 用 GPX 采样点算出该里程处的累计爬升 / 下降（精确），无 GPX 时退回按分段比例分摊
 *   3) 热量 = 水平位移（按有效行进时长）× 负重修正 + 爬升机械功（按真实累计爬升）
 * 结果天然是累计口径（含此前已消耗部分），补给账目不受影响。
 *
 * @param {{segments, gpxPoints, doneKm, movingHours, planHours, bodyWeightKg, packKg,
 *          activityType, speedKmh, hot, tempC}} inp
 */
function routeConsumption(inp) {
  inp = inp || {};
  var rawSegs = (inp.segments || []).filter(function (s) { return s && Number(s.distance) > 0; });
  var bw = _num(inp.bodyWeightKg, 65);
  var pk = _num(inp.packKg, 0);
  var type = inp.activityType || "hike_day";
  var met = MET_TABLE[type] || MET_TABLE.hike_day;
  var metEff = met * (1 + (bw > 0 ? pk / bw : 0) * 0.8);
  var hours = _num(inp.movingHours, 0);
  var hot = !!inp.hot || _num(inp.tempC, 20) >= 28;
  var sweatRate = (0.35 + met * 0.055) * (hot ? 1.25 : 1);

  var totalKm = 0;
  rawSegs.forEach(function (s) { totalKm += Number(s.distance) || 0; });

  /* 里程优先取用户实填；未填时按计划均速线性估算（口径可预期，不随时钟乱跳） */
  var doneKm = _num(inp.doneKm, 0);
  var source = "manual";
  if (doneKm <= 0 && hours > 0) {
    var speed = _num(inp.speedKmh, 0);
    if (!(speed > 0) && totalKm > 0) {
      var ph = _num(inp.planHours, 0);
      if (ph > 0) speed = totalKm / ph;
    }
    if (speed > 0) { doneKm = speed * hours; source = "estimated"; }
  }
  if (totalKm > 0 && doneKm > totalKm) doneKm = totalKm;

  /* 1) 位置：里程 → 所处分段 */
  var segProg = segmentProgress({ segments: rawSegs, doneKm: doneKm });

  /* 2) 爬升 / 下降：GPX 精确口径优先，无 GPX 退化到分段比例分摊 */
  var gpx = null;
  if (doneKm > 0 && Array.isArray(inp.gpxPoints) && inp.gpxPoints.length >= 2) {
    try { gpx = gpxProgressAt(inp.gpxPoints, doneKm); } catch (e) { gpx = null; }
  }
  var doneAsc = gpx ? gpx.ascentM : segProg.doneAscentM;
  var doneDesc = gpx ? gpx.descentM : segProg.doneDescentM;

  /* 3) 热量：水平位移（有效行进时长）+ 爬升机械功（真实累计爬升）
     口径铁律：消耗只与「有效行进时长」有关 —— 全程暂停（movingHours = 0）
     时既不耗热也不失水，保证「暂停即冻结」在重算口径下同样成立。 */
  var active = hours > 0;
  var flatKcal = active ? metEff * bw * hours : 0;
  var climbKcal = active ? (bw + pk) * doneAsc * 0.0094 : 0;
  var totalKcal = flatKcal + climbKcal;

  /* 逐段明细（展示用；爬升热量按各段已走爬升占比分摊，保证与总量自洽） */
  var detail = [];
  var leftKm = doneKm;
  rawSegs.forEach(function (s, i) {
    var d = Number(s.distance) || 0;
    var asc = Number(s.ascent) || 0;
    var desc = Number(s.descent) || 0;
    var walked = Math.max(0, Math.min(d, leftKm));
    leftKm -= walked;
    var frac = d > 0 ? walked / d : 0;
    var segHours = doneKm > 0 ? hours * (walked / doneKm) : 0;
    detail.push({
      index: i,
      name: s.name || ("第 " + (i + 1) + " 段"),
      distanceKm: round2(d),
      walkedKm: round2(walked),
      hours: round2(segHours),
      ascentDoneM: Math.round(asc * frac),
      descentDoneM: Math.round(desc * frac),
      flatKcal: Math.round(metEff * bw * segHours),
      climbShareKcal: 0,
      kcal: Math.round(metEff * bw * segHours),
    });
  });
  var segAscSum = 0;
  detail.forEach(function (d) { segAscSum += d.ascentDoneM; });
  if (climbKcal > 0 && detail.length) {
    detail.forEach(function (d, i) {
      var share = segAscSum > 0 ? d.ascentDoneM / segAscSum : (i === 0 ? 1 : 0);
      d.climbShareKcal = Math.round(climbKcal * share);
      d.kcal = Math.round(d.flatKcal + climbKcal * share);
    });
  }

  return {
    doneKm: round2(doneKm),
    doneKmSource: source,
    totalKm: round2(totalKm),
    progressPct: totalKm > 0 ? round1(doneKm / totalKm * 100) : 0,
    curIndex: segProg.curIndex,
    cur: segProg.cur,
    next: segProg.next,
    segments: segProg.segments,
    inSegKm: segProg.inSegKm,
    segRemainKm: segProg.segRemainKm,
    remainKm: segProg.remainKm,
    totalAscentM: gpx && gpx.fullAscentM ? gpx.fullAscentM : segProg.totalAscentM,
    totalDescentM: gpx && gpx.fullDescentM ? gpx.fullDescentM : segProg.totalDescentM,
    doneAscentM: Math.round(doneAsc),
    doneDescentM: Math.round(doneDesc),
    remainAscentM: Math.max(0, Math.round(
      (gpx && gpx.fullAscentM ? gpx.fullAscentM : segProg.totalAscentM) - doneAsc
    )),
    /* GPX 校准信息（用于展示"按轨迹算出的位置与海拔"） */
    gpxUsed: !!gpx,
    gpxEle: gpx ? gpx.ele : null,
    gpxMaxEleM: gpx ? gpx.maxEleM : null,
    gpxMinEleM: gpx ? gpx.minEleM : null,
    gpxPointCount: gpx ? gpx.pointCount : 0,
    movingHours: round2(hours),
    flatKcal: Math.round(flatKcal),
    climbKcal: Math.round(climbKcal),
    kcal: Math.round(totalKcal),
    kcalPerHour: hours > 0 ? Math.round(totalKcal / hours) : 0,
    waterMl: Math.round(sweatRate * hours * 1000),
    sodiumMg: Math.round((hot ? 800 : 450) * hours),
    carbNeedG: Math.round((hours >= 3 ? 90 : hours >= 2.5 ? 75 : hours >= 1.25 ? 45 : 30) * hours),
    sweatRateLh: round2(sweatRate),
    detail: detail,
  };
}

/* ============================================================
 * 九、装包缩略图：分区布局 / 体积估算 / 能否装下评估
 * 纯本地计算，无任何网络依赖（离线可用）
 * ========================================================== */

/**
 * 背包分区（侧剖面图）。
 * rect 为百分比坐标（x/y/w/h，左上原点），供前端绝对定位渲染缩略图；
 * share 为该分区建议占用的背包容量比例；order 为装包先后顺序。
 */
var PACK_ZONES = [
  {
    key: "bottom", name: "底部睡袋仓", share: 0.22, order: 1, color: "#FF6B00",
    rect: { x: 15, y: 81, w: 70, h: 17 },
    use: "轻而蓬松的睡袋、羽绒服，先塞底并压实",
  },
  {
    key: "core", name: "核心贴背区", share: 0.26, order: 2, color: "#FF5A5F",
    rect: { x: 15, y: 35, w: 70, h: 23 },
    use: "重物贴背偏上（水、食物、炉具、技术装备），让重心贴近背部",
  },
  {
    key: "mid", name: "主仓中部", share: 0.20, order: 3, color: "#FFB020",
    rect: { x: 15, y: 60, w: 70, h: 19 },
    use: "中等重量的备用衣物、炊具，用来填满重物的空隙",
  },
  {
    key: "top", name: "主仓上部", share: 0.15, order: 4, color: "#3FC970",
    rect: { x: 15, y: 15, w: 70, h: 18 },
    use: "途中常用：雨衣、保暖层、零食；怕压的电子设备也放这里",
  },
  {
    key: "lid", name: "顶包", share: 0.08, order: 5, color: "#3FC970",
    rect: { x: 18, y: 2, w: 64, h: 11 },
    use: "随手取用：证件、手机、钥匙、能量胶、头灯、急救小包",
  },
  {
    key: "outside", name: "外挂", share: 0.06, order: 6, color: "#FF6B00",
    rect: { x: 88, y: 42, w: 11, h: 32 },
    use: "硬物、尖锐、潮湿件：防潮垫、冰爪、登山杖、绳索、湿帐篷",
  },
  {
    key: "hipbelt", name: "腰包 / 肩带", share: 0.03, order: 7, color: "#0E5C3A",
    rect: { x: 2, y: 64, w: 11, h: 13 },
    use: "行进中取用：手机、能量胶、相机、纸巾",
  },
];

/** 分类 → 目标分区（装备大类优先） */
var CATEGORY_ZONE = {
  sleep: "bottom",
  clothing: "mid",
  footwear: "outside",
  accessory: "lid",
  hydration: "core",
  health: "lid",
  firstaid: "top",
  food: "core",
  electronics: "top",
};

/** 包内系统 → 目标分区（大类缺失时兜底） */
var GROUP_ZONE = {
  pack: "outside",
  clothing: "mid",
  electronics: "top",
  tools: "core",
  health: "lid",
  supplies: "core",
};

/** 分区溢出时的转移顺序 */
var ZONE_FALLBACK = {
  bottom: ["mid", "core", "top"],
  core: ["mid", "top", "bottom"],
  mid: ["bottom", "top", "core"],
  top: ["mid", "core", "lid"],
  lid: ["top", "hipbelt", "mid"],
  outside: ["lid", "top", "mid"],
  hipbelt: ["lid", "top"],
};

/** 各类物资的典型堆积密度（g/L），用于无体积数据时估算体积 */
var VOLUME_DENSITY = {
  // 按装备大类
  sleep: 130, clothing: 250, footwear: 350, accessory: 300,
  hydration: 1000, health: 450, firstaid: 400, food: 750, electronics: 700,
  // 按包内系统（兜底）
  pack: 200, tools: 600, supplies: 750,
};

/** 尖锐 / 硬物关键词：这类物品避免贴背，优先外挂 */
var SHARP_KEYWORDS = ["冰爪", "冰镐", "岩钉", "岩锥", "快挂", "锁扣", "主锁", "刀", "斧", "锯", "锥", "钉", "杖", "三脚架", "炉头", "气罐"];

/** 大件 / 潮湿件：通常外挂，不占主仓 */
var OUTSIDE_KEYWORDS = ["帐篷", "天幕", "防潮垫", "睡垫", "蛋巢", "地垫", "地布", "防潮", "登山杖", "雪杖", "绳索", "主绳", "扁带"];

/** 途中常用：放主仓上部或顶包，避免翻包 */
var FREQUENT_KEYWORDS = ["雨衣", "雨裤", "冲锋衣", "抓绒", "羽绒服", "手套", "帽子", "头灯", "太阳镜", "雪镜", "纸巾", "防晒", "唇膏", "充电宝", "急救", "药品"];

/** 收纳工具（压缩袋 / 收纳袋）：本身用于压缩其他物资，体积按很小计 */
var SACK_KEYWORDS = ["压缩袋", "收纳袋", "打包袋", "防水袋", "干袋", "驮袋"];

function matchKeyword(name, list) {
  var s = String(name || "");
  for (var i = 0; i < list.length; i++) {
    if (s.indexOf(list[i]) >= 0) return true;
  }
  return false;
}

function isSharpItem(name) { return matchKeyword(name, SHARP_KEYWORDS); }
function isOutsideItem(name) { return matchKeyword(name, OUTSIDE_KEYWORDS); }
function isFrequentItem(name) { return matchKeyword(name, FREQUENT_KEYWORDS); }
function isSackItem(name) { return matchKeyword(name, SACK_KEYWORDS); }

/**
 * 估算体积：优先使用录入的体积，否则按堆积密度由重量折算。
 * @param {{volumeL:number, weightG:number, category:string, packGroup:string}} item
 */
function estimateVolumeL(item) {
  var it = item || {};
  var v = Number(it.volumeL);
  if (v > 0) return round2(v);
  var w = Number(it.weightG) || 0;
  if (w <= 0) return 0;
  var density = VOLUME_DENSITY[it.category] || VOLUME_DENSITY[it.packGroup] || 400;
  return round2(w / density);
}

/** 判断物资应放入的分区
 * 优先级：锋利 > 外挂(硬体) > 已分配品类 > 常用物兜底
 */
function zoneOfItem(item) {
  var it = item || {};
  var name = it.name || "";
  var cat = it.category || "";
  var grp = it.packGroup || "";
  // 1) 锋利/尖锐永远是外挂
  if (isSharpItem(name)) return "outside";
  // 2) 帐篷/防潮垫/绳索等大硬件走外挂（无视品类）
  if (isOutsideItem(name)) return "outside";
  // 3) 收纳袋默认进主仓中
  if (isSackItem(name)) return "mid";
  // 4) 若品类明确，以品类为主（冲锋衣虽常用，仍按 clothing 进 mid）
  var byCat = CATEGORY_ZONE[cat];
  if (byCat) return byCat;
  var byGrp = GROUP_ZONE[grp];
  if (byGrp) return byGrp;
  // 5) 兜底：常用物优先主仓上部 / 顶包
  if (isFrequentItem(name)) return "top";
  return "mid";
}

/**
 * 生成装包布局（缩略图 + 位置指引 + 能否装下评估）。
 * @param {{capacityL:number, items:Array, bodyWeightKg:number}} inp
 * items: [{ id, name, weightG, volumeL?, category?, packGroup?, qty? }]
 */
function packingLayout(inp) {
  var cap = Number(inp.capacityL) || 0;
  var items = inp.items || [];
  var bw = Number(inp.bodyWeightKg) || 0;

  // 1) 展开数量并估算体积
  var list = [];
  items.forEach(function (raw) {
    var qty = Math.max(1, Number(raw.qty) || 1);
    var one = estimateVolumeL(raw);
    list.push({
      id: raw.id,
      name: raw.name || "未命名",
      category: raw.category || "",
      packGroup: raw.packGroup || "",
      qty: qty,
      weightG: (Number(raw.weightG) || 0) * qty,
      volumeL: round2(one * qty),
      sharp: isSharpItem(raw.name),
    });
  });

  var totalVolumeL = round2(list.reduce(function (s, it) { return s + it.volumeL; }, 0));
  var totalWeightG = list.reduce(function (s, it) { return s + it.weightG; }, 0);

  // 2) 分区容量
  var zoneMap = {};
  PACK_ZONES.forEach(function (z) {
    zoneMap[z.key] = {
      key: z.key, name: z.name, order: z.order, color: z.color,
      rect: z.rect, use: z.use,
      share: z.share,
      capL: round2(cap * z.share),
      usedL: 0, weightG: 0, items: [],
    };
  });

  // 3) 大件先放（减少碎片），依次落入目标分区 → 溢出走 fallback
  var sorted = list.slice().sort(function (a, b) { return b.volumeL - a.volumeL; });
  var unplaced = [];
  sorted.forEach(function (it) {
    var target = zoneOfItem(it);
    var chain = [target].concat(ZONE_FALLBACK[target] || []);
    var placed = false;
    for (var i = 0; i < chain.length; i++) {
      var z = zoneMap[chain[i]];
      if (!z) continue;
      if (cap <= 0 || z.usedL + it.volumeL <= z.capL + 0.001) {
        z.usedL = round2(z.usedL + it.volumeL);
        z.weightG += it.weightG;
        z.items.push(it);
        placed = true;
        break;
      }
    }
    if (!placed) unplaced.push(it);
  });

  // 4) 分区视图（含填充率与小方块面积占比）
  var zones = PACK_ZONES.map(function (z) {
    var zz = zoneMap[z.key];
    var maxVol = 0;
    zz.items.forEach(function (it) { if (it.volumeL > maxVol) maxVol = it.volumeL; });
    return {
      key: zz.key, name: zz.name, order: zz.order, color: zz.color,
      rect: zz.rect, use: zz.use,
      capL: zz.capL, usedL: zz.usedL,
      fillPct: zz.capL > 0 ? Math.round(zz.usedL / zz.capL * 100) : (zz.usedL > 0 ? 999 : 0),
      weightG: zz.weightG,
      weightKg: round1(zz.weightG / 1000),
      itemCount: zz.items.length,
      items: zz.items.map(function (it) {
        return {
          id: it.id, name: it.name, qty: it.qty,
          volumeL: it.volumeL, weightG: it.weightG,
          sharp: it.sharp,
          // 方块面积占该分区的比例，供缩略图渲染大小
          cellPct: maxVol > 0 ? Math.max(12, Math.round(it.volumeL / maxVol * 100)) : 20,
        };
      }),
    };
  });

  // 5) 能否装下评估
  // 背包是软体，单件大件在窄分区被挤到 fallback 是正常的「建议重排」，不应直接判「装不下」。
  // 只有总体积 > 总容量，才是真装不下。
  var fillPct = cap > 0 ? Math.round(totalVolumeL / cap * 100) : (totalVolumeL > 0 ? 999 : 0);
  var overL = round2(Math.max(0, totalVolumeL - cap));
  var verdict, verdictColor, suggestion;
  if (cap <= 0) {
    verdict = "未设置容量"; verdictColor = "#9AA0AA";
    suggestion = "先选择背包容量，才能评估是否装得下";
  } else if (overL > 0) {
    // 总体积超过背包
    verdict = "装不下"; verdictColor = "#FF5A5F";
    suggestion = "超出约 " + overL + "L，建议精简或换更大容量（至少 " + (Math.ceil(totalVolumeL / 5) * 5) + "L）";
  } else if (fillPct >= 95) {
    verdict = "偏满"; verdictColor = "#FFB020";
    suggestion = "已接近极限，装包需压实；超轻羽绒与睡袋建议用压缩袋";
  } else if (fillPct >= 80) {
    verdict = "合适"; verdictColor = "#3FC970";
    suggestion = "填充率理想，装包顺畅且不易鼓包";
  } else if (fillPct > 0) {
    verdict = "宽松"; verdictColor = "#3FC970";
    suggestion = "空间充裕，可考虑换小一号背包减轻自重，或增加保暖冗余";
  } else {
    verdict = "空包"; verdictColor = "#9AA0AA";
    suggestion = "还没有物资，先添加装备再查看装包图";
  }
  // 总容量内、但单件大件落到 0 容量分区的提示
  var softOverflow = (cap > 0) && (overL <= 0) && (unplaced.length > 0);

  // 6) 重心评估：重物贴背比例 + 上下分布
  var coreW = zoneMap.core.weightG;
  var topW = zoneMap.top.weightG + zoneMap.lid.weightG + zoneMap.hipbelt.weightG;
  var bottomW = zoneMap.bottom.weightG;
  var corePct = totalWeightG > 0 ? Math.round(coreW / totalWeightG * 100) : 0;
  var topPct = totalWeightG > 0 ? Math.round(topW / totalWeightG * 100) : 0;
  var bottomPct = totalWeightG > 0 ? Math.round(bottomW / totalWeightG * 100) : 0;

  var balance, balanceNote;
  if (totalWeightG <= 0) {
    balance = "无数据"; balanceNote = "添加物资后自动评估重心";
  } else if (topPct > 40) {
    balance = "重心偏高";
    balanceNote = "上部占比 " + topPct + "%，技术地形易后仰，把重物下移到贴背区";
  } else if (bottomPct > 45) {
    balance = "重心偏低";
    balanceNote = "底部占比 " + bottomPct + "%，走平路稳但爬坡费劲，重物上移贴近背部";
  } else if (corePct < 40) {
    balance = "重物偏散";
    balanceNote = "贴背区仅占 " + corePct + "%，背包会晃动，建议把水与食物集中贴背放";
  } else if (corePct > 75) {
    balance = "贴背过满";
    balanceNote = "贴背区占 " + corePct + "%，可能有硬物顶背，尖锐件改外挂";
  } else {
    balance = "重心良好";
    balanceNote = "贴背区占 " + corePct + "%，上 " + topPct + "% / 下 " + bottomPct + "%，分布合理";
  }

  // 7) 装包步骤（按 order）
  var steps = zones.filter(function (z) { return z.itemCount > 0; })
    .sort(function (a, b) { return a.order - b.order; })
    .map(function (z, i) {
      return {
        order: i + 1,
        zoneKey: z.key,
        zoneName: z.name,
        color: z.color,
        title: "第 " + (i + 1) + " 步 · 装" + z.name,
        detail: z.use,
        items: z.items.map(function (it) { return it.name + (it.qty > 1 ? " ×" + it.qty : ""); }),
        volumeL: z.usedL,
      };
    });

  // 8) 警告
  var warnings = [];
  if (overL > 0) {
    warnings.push("有 " + unplaced.length + " 件超出背包：" + unplaced.map(function (u) { return u.name; }).slice(0, 5).join("、") + "（共 " + overL + "L）");
  } else if (softOverflow) {
    warnings.push("有 " + unplaced.length + " 件未在推荐分区塞下（如帐篷/防潮垫等大件），建议把大件集中到核心贴背区或外挂");
  }
  zones.forEach(function (z) {
    if (z.fillPct >= 100 && z.itemCount > 0) warnings.push(z.name + " 已装满（" + z.usedL + "/" + z.capL + "L）");
  });
  if (bw > 0 && totalWeightG / 1000 > bw * 0.2) {
    warnings.push("总负重 " + round1(totalWeightG / 1000) + "kg 已超体重 20%，注意膝踝负荷");
  }

  return {
    capacityL: round1(cap),
    totalVolumeL: totalVolumeL,
    totalWeightG: totalWeightG,
    totalWeightKg: round2(totalWeightG / 1000),
    fillPct: fillPct,
    overL: overL,
    fit: {
      fits: cap > 0 && unplaced.length === 0 && overL <= 0,
      verdict: verdict,
      verdictColor: verdictColor,
      suggestion: suggestion,
    },
    balance: {
      verdict: balance,
      note: balanceNote,
      corePct: corePct,
      topPct: topPct,
      bottomPct: bottomPct,
    },
    zones: zones,
    steps: steps,
    unplaced: unplaced,
    warnings: warnings,
    offline: true,
    note: "体积未录入时按品类堆积密度估算（如羽绒 130g/L、水 1000g/L），实测体积更准确",
  };
}

/* ============================================================
 * 工具函数（模块内私有）
 * ========================================================== */
function findBy(arr, key) {
  if (!key) return null;
  for (var i = 0; i < arr.length; i++) if (arr[i].key === key) return arr[i];
  return null;
}
function mid(o) { return (o.lo + o.hi) / 2; }
function round0(v) { return Math.round(v); }
function round1(v) { return Math.round(v * 10) / 10; }
function round2(v) { return Math.round(v * 100) / 100; }

module.exports = {
  // 骑行
  draftBenefit: draftBenefit,
  rotationPlan: rotationPlan,
  ftpFromTest: ftpFromTest,
  powerZones: powerZones,
  wkgLevel: wkgLevel,
  rideTSS: rideTSS,
  formCheck: formCheck,
  // 自驾
  driveRange: driveRange,
  fuelPlan: fuelPlan,
  driveSegments: driveSegments,
  // 高海拔
  altitudePlan: altitudePlan,
  altitudeRisk: altitudeRisk,
  AMS_GUIDE: AMS_GUIDE,
  // 越野补给
  trailFuel: trailFuel,
  fuelSchedule: fuelSchedule,
  // 装备
  packWeight: packWeight,
  bigThreeShare: bigThreeShare,
  // 体能与训练
  assessDemand: assessDemand,
  compareFitness: compareFitness,
  generateTrainingPlan: generateTrainingPlan,
  // 活动进行中（实时物资 / 身体状态）
  findSupply: findSupply,
  resolveSupply: resolveSupply,
  isEdibleSupply: isEdibleSupply,
  supplyEdible: supplyEdible,
  inferSupplyCat: inferSupplyCat,
  normalizeCat: normalizeCat,
  EDIBLE_CATS: EDIBLE_CATS,
  kcalToKj: kcalToKj,
  energyBurn: energyBurn,
  fluidLoss: fluidLoss,
  packState: packState,
  consumeSupply: consumeSupply,
  bodyStatus: bodyStatus,
  supplyAdvice: supplyAdvice,
  // 食物补给单（独立录入 / 独立计算 / 独立食用）
  SUPPLY_KINDS: SUPPLY_KINDS,
  makeSupplyItem: makeSupplyItem,
  itemEdible: itemEdible,
  analyzeSupplyList: analyzeSupplyList,
  eatFromSupply: eatFromSupply,
  // 行进状态与累计消耗（速率锁定 / 分段重算 / 暂停扣除）
  lockRates: lockRates,
  segmentProgress: segmentProgress,
  routeConsumption: routeConsumption,
  gpxProgressAt: gpxProgressAt,
  // 常量
  DRAFT_GAP_TABLE: DRAFT_GAP_TABLE,
  DRAFT_POSITIONS: DRAFT_POSITIONS,
  ROTATION_SCENARIOS: ROTATION_SCENARIOS,
  RIDER_TYPES: RIDER_TYPES,
  POWER_ZONES: POWER_ZONES,
  DEMAND_PROFILES: DEMAND_PROFILES,
  CAPABILITIES: CAPABILITIES,
  TRAINING_PHASES: TRAINING_PHASES,
  STRENGTH_BANDS: STRENGTH_BANDS,
  STRENGTH_STANDARDS: STRENGTH_STANDARDS,
  SPORT_TEMPLATES: SPORT_TEMPLATES,
  SUPPLY_DB: SUPPLY_DB,
  MET_TABLE: MET_TABLE,
  // 装包缩略图
  packingLayout: packingLayout,
  estimateVolumeL: estimateVolumeL,
  zoneOfItem: zoneOfItem,
  isSharpItem: isSharpItem,
  PACK_ZONES: PACK_ZONES,
  VOLUME_DENSITY: VOLUME_DENSITY,
};
