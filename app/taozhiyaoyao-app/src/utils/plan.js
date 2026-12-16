/* utils/plan.js —— 个人行程计划数据层（PURE 自用工具版 · 本地存储）
 *
 * 数据模型：
 *   plan = {
 *     id, ownerId, name, activityType, route, plannedDate, startTime, planHours,
 *     distanceKm, ascentM, descentM, difficulty,
 *     segments: [...],            // 分段量化（徒步家族）
 *     meta: { maxAltitude, exposure, retreat, winter, aboveSnowline, alpineGrade, detail },
 *     rating: { score, I, T, R, levelKey, levelName, levelEn, levelColor },  // 自动专业评级
 *     gearPackId | null, customGear: [{ key, name?, cat?, unit?, qty, weightG?, volumeL?, kcal? }],
 *     food: { kcal, waterMl, sodiumMg },
 *     checkpoints: [{ name, km, eta, note }],
 *     notes, status: "ready|inProgress|done",
 *     createdAt, updatedAt
 *   }
 *
 * 评级：量化类型（quant: true 的活动）走 computeDifficultyScore 自动评级；
 *       非量化类型按所选难度等级（difficultyKey）呈现。
 * 存储：wx storage key "personal_plans"，与 dao.js DB 解耦（独立 wx 键）。
 * 不依赖云开发；纯离线。
 */
"use strict";

var U = require("./util");
var Q = require("./quant");

var KEY_PLANS = "personal_plans";

var ACTIVITY_KEYS = [
  "hike_day", "hike_alpine", "hike_camping", "scrambling",
  "snow_mountain", "alpine_climb", "cycling", "trailrun",
  "skiing", "diving", "moto"
];

var DIFFICULTIES = [1, 2, 3, 4, 5, 6, 7, 8, 9];

var ACTIVITY_ICONS = {
  hike_day: "boot", hike_alpine: "mountain", hike_camping: "tent", scrambling: "climb",
  snow_mountain: "mountain", alpine_climb: "rock", cycling: "bike", trailrun: "run",
  skiing: "ski", diving: "dive", moto: "moto"
};

function activityIcon(key) { return ACTIVITY_ICONS[key] || "boot"; }

function newId() {
  return "pl_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/** 读全量行程。
 *  ⚠️ 性能：一次「我的」页 onShow 里，planList 会被页面统计、通知聚合、
 *  出发页各调一次，每次都要 getStorageSync + JSON.parse（同步 IO）。
 *  这里加 300ms 进程内缓存：同一轮 UI 刷新里只读一次磁盘；
 *  任何写操作（saveAll）都会立刻失效缓存，不会出现读到旧数据。 */
var _cache = null;
var _cacheAt = 0;
var CACHE_TTL = 300;

function loadAll() {
  var now = Date.now();
  if (_cache && now - _cacheAt < CACHE_TTL) return _cache;
  try {
    var raw = wx.getStorageSync(KEY_PLANS);
    var arr = !raw ? [] : (typeof raw === "string" ? JSON.parse(raw) : raw);
    _cache = arr;
    _cacheAt = now;
    return arr;
  } catch (e) { return []; }
}

function saveAll(arr) {
  _cache = null;          // 写入即失效，避免后续读到旧数据
  try { wx.setStorageSync(KEY_PLANS, arr); return true; } catch (e) { return false; }
}

/** 显式失效进程内缓存。
 *  凡是绕过 saveAll 直接写 storage 的场景（典型：数据恢复）都必须调它，
 *  否则 CACHE_TTL 内仍会读到旧数据 —— 用户会以为「恢复了但没生效」。 */
function planInvalidate() { _cache = null; _cacheAt = 0; }

/* ============================================================
 * 量化评级（自动专业评级）
 * ========================================================== */

/** 判断活动类型是否量化（徒步家族） */
function isQuantType(activityType) {
  var C = require("./constants");
  var a = C.ACTIVITY_TYPES.find(function (x) { return x.key === activityType; });
  return !!(a && a.quant);
}

/** 规整分段（发布向导的分段量化数据） */
function sanitizeSegments(segments) {
  if (!Array.isArray(segments)) return [];
  return segments.slice(0, 20).map(function (s, i) {
    var safeStr = function (v, max) { return String(v || "").trim().slice(0, max); };
    return {
      id: s.id || "seg_" + i + "_" + Date.now().toString(36),
      name: safeStr(s.name, 30) || "第 " + (i + 1) + " 段",
      start: safeStr(s.start, 20),
      end: safeStr(s.end, 20),
      distance: Math.max(0, Number(s.distance) || 0),
      ascent: Math.max(0, Number(s.ascent) || 0),
      descent: Math.max(0, Number(s.descent) || 0),
      terrain: s.terrain || "dirt",
      dayIndex: Math.max(1, Number(s.dayIndex) || 1),
      water: !!s.water,
      retreat: !!s.retreat,
      checkpoints: Array.isArray(s.checkpoints) ? s.checkpoints.slice(0, 10) : [],
    };
  });
}

/** 规整路线元数据（影响技术分与风险分） */
function sanitizeMeta(meta) {
  meta = meta || {};
  return {
    maxAltitude: Math.max(0, Number(meta.maxAltitude) || 0),
    exposure: Math.max(0, Math.min(2, Number(meta.exposure) || 0)),
    retreat: Math.max(0, Math.min(2, Number(meta.retreat) || 0)),
    winter: !!meta.winter,
    aboveSnowline: !!meta.aboveSnowline,
    alpineGrade: String(meta.alpineGrade || ""),
    detail: meta.detail && typeof meta.detail === "object" ? meta.detail : {},
  };
}

/** 依据行程数据计算自动专业评级 + 量化统计（distanceKm/planHours 等） */
function computeRating(activityType, segments, meta, difficultyKey) {
  var C = require("./constants");
  if (isQuantType(activityType) && segments && segments.length) {
    var m = sanitizeMeta(meta);
    var stats = Q.computeRouteStats(segments, {
      heavyCamping: activityType === "hike_camping",
      maxAltitude: m.maxAltitude,
      winter: m.winter,
      startTime: "07:00",
    });
    var maxGrade = 1;
    segments.forEach(function (s) {
      var C2 = require("./constants");
      var t = C2.TERRAIN_TYPES.find(function (x) { return x.key === s.terrain; });
      var g = t ? t.grade : 1;
      if (g > maxGrade) maxGrade = g;
    });
    var diff = Q.computeDifficultyScore({
      distance: stats.totalDistance, ascent: stats.totalAscent, days: stats.days,
      maxGrade: maxGrade, maxAltitude: m.maxAltitude,
      aboveSnowline: m.aboveSnowline, alpineGrade: m.alpineGrade,
      detail: m.detail, exposure: m.exposure, retreat: m.retreat, winter: m.winter,
    });
    return {
      rating: {
        score: diff.score, I: diff.I, T: diff.T, R: diff.R,
        levelKey: diff.levelKey, levelName: diff.levelName,
        levelEn: diff.levelEn, levelColor: diff.levelColor,
      },
      stats: {
        distanceKm: stats.totalDistance,
        ascentM: stats.totalAscent,
        descentM: stats.totalDescent,
        planHours: stats.totalPlanH,
        walkHours: stats.totalDurationH,
        days: stats.days,
      },
    };
  }
  // 非量化：按所选等级呈现区间中值
  var key = C.DIFFICULTIES.some(function (d) { return d.key === difficultyKey; }) ? difficultyKey : "l3";
  var d = U.difficultyOf(key);
  var idx = C.DIFFICULTIES.findIndex(function (x) { return x.key === key; });
  var mid = Math.min(100, d.min + (idx < C.DIFFICULTIES.length - 1 ? (C.DIFFICULTIES[idx + 1].min - d.min - 1) / 2 : 12));
  return {
    rating: {
      score: Math.round(mid), I: 0, T: 0, R: 0,
      levelKey: d.key, levelName: d.name, levelEn: d.en, levelColor: d.color,
    },
    stats: null,
  };
}

/** 按行程参数生成建议装备清单（复用完整版 quant.generateGearList 矩阵） */
function suggestGear(activityType, rating, month, opts) {
  var o = opts || {};
  return Q.generateGearList(activityType, rating.levelKey, month || new Date().getMonth() + 1, {
    distance: o.distance || 0,
    days: o.days || 1,
    maxAltitude: o.maxAltitude || 0,
    hasSnow: !!o.hasSnow,
  });
}

/** 环境字段脱敏：温度、湿度、风力、降水、海拔、天气、雷暴 */
function sanitizeEnv(e) {
  e = e || {};
  return {
    tempC: isFinite(Number(e.tempC)) ? Math.max(-50, Math.min(55, Number(e.tempC))) : 20,
    humidity: isFinite(Number(e.humidity)) ? Math.max(0, Math.min(100, Number(e.humidity))) : 55,
    windKph: isFinite(Number(e.windKph)) ? Math.max(0, Math.min(200, Number(e.windKph))) : 10,
    precipMm: isFinite(Number(e.precipMm)) ? Math.max(0, Math.min(500, Number(e.precipMm))) : 0,
    altitudeM: isFinite(Number(e.altitudeM)) ? Math.max(0, Math.min(9000, Number(e.altitudeM))) : 0,
    forecast: ["sunny","cloudy","rain","snow","storm"].indexOf(e.forecast) >= 0 ? e.forecast : "sunny",
    thunderstorm: !!e.thunderstorm,
    source: ["manual","gpx","weather_api"].indexOf(e.source) >= 0 ? e.source : "manual",
    capturedAt: e.capturedAt || null,
  };
}

/** 实际完成数据脱敏（行程结束时由 activity 回写）
 *  白名单数值 + 短字符串，避免把整条 session（含 400 点 GPX）塞进行程库 */
function sanitizeActual(a) {
  a = a || {};
  var out = {};
  ["km", "ascentM", "descentM", "movingMs", "pausedMs", "kcal", "waterMl", "sodiumMg", "suppliesEaten"].forEach(function (k) {
    var v = Number(a[k]);
    if (isFinite(v) && v >= 0) out[k] = Math.round(v * 100) / 100;
  });
  if (a.doneKmSource) out.doneKmSource = String(a.doneKmSource).slice(0, 12);
  out.endedAt = a.endedAt ? String(a.endedAt).slice(0, 40) : new Date().toISOString();
  return out;
}

/** GPX 轨迹脱敏：解析后仅保留摘要 + 点列表前 200 个 */
function sanitizeGpx(g) {
  g = g || {};
  return {
    fileName: String(g.fileName || "").slice(0, 80),
    source: ["upload","link","manual"].indexOf(g.source) >= 0 ? g.source : "manual",
    pointCount: isFinite(Number(g.pointCount)) ? Math.max(0, Math.min(9999, Number(g.pointCount))) : 0,
    totalKm: isFinite(Number(g.totalKm)) ? Math.max(0, Math.min(9999, Number(g.totalKm))) : 0,
    ascentM: isFinite(Number(g.ascentM)) ? Math.max(0, Math.min(99999, Number(g.ascentM))) : 0,
    descentM: isFinite(Number(g.descentM)) ? Math.max(0, Math.min(99999, Number(g.descentM))) : 0,
    /* 海拔范围与"是否由轨迹自动计算"标记（决定分段里程/爬升是否只读） */
    maxEleM: isFinite(Number(g.maxEleM)) ? Math.round(Number(g.maxEleM)) : 0,
    minEleM: isFinite(Number(g.minEleM)) ? Math.round(Number(g.minEleM)) : 0,
    hasEle: !!g.hasEle,
    locked: !!g.locked,
    sampledPoints: Array.isArray(g.sampledPoints)
      ? g.sampledPoints.slice(0, 200).map(function (p) {
          return {
            km: isFinite(Number(p.km)) ? Number(p.km) : 0,
            ele: isFinite(Number(p.ele)) ? Number(p.ele) : 0,
          };
        })
      : [],
  };
}

/** 创建个人行程（支持 4 步向导的完整字段：分段量化 / 元数据 / 自动评级） */
function planCreate(input, ownerId) {
  var plans = loadAll();
  var safeStr = function (s, max) { return String(s || "").trim().slice(0, max); };
  var safeNum = function (n, dflt, min) {
    var v = Number(n);
    if (!isFinite(v)) return dflt;
    return v < min ? dflt : v;
  };
  var act = ACTIVITY_KEYS.indexOf(input && input.activityType) >= 0 ? input.activityType : "hike_day";
  var diff = DIFFICULTIES.indexOf(Number(input && input.difficulty)) >= 0 ? Number(input.difficulty) : 3;
  var checkpoints = Array.isArray(input && input.checkpoints)
    ? input.checkpoints.slice(0, 30).map(function (cp) {
        return {
          name: safeStr(cp.name, 20) || "检查点",
          km: safeNum(cp.km, 0, 0),
          eta: cp.eta || null,
          note: safeStr(cp.note, 40)
        };
      })
    : [];
  var customGear = Array.isArray(input && input.customGear)
    ? input.customGear.filter(function (g) { return g && g.key; }).slice(0, 50).map(function (g) {
        var out = {
          key: safeStr(g.key, 20),
          name: safeStr(g.name || g.key, 24),
          qty: Math.max(1, Math.round(safeNum(g.qty, 1, 1))),
        };
        if (g.cat) out.cat = safeStr(g.cat, 8);
        if (g.unit) out.unit = safeStr(g.unit, 6);
        /* 补给单口径（可选填）：单份重量 / 单份体积 / 单份热量与营养 —— 全部 ≥0 */
        ["weightG", "volumeL", "kcal", "carbG", "sodiumMg", "waterMl"].forEach(function (k) {
          var v = Number(g[k]);
          if (isFinite(v) && v > 0) out[k] = Math.round(v * 100) / 100;
        });
        return out;
      })
    : [];
  var foodInput = (input && input.food) || {};

  // 分段量化 + 自动专业评级
  var segments = sanitizeSegments(input && input.segments);
  var meta = sanitizeMeta(input && input.meta);
  var difficultyKey = safeStr(input && input.difficultyKey, 4) || "l3";
  var rated = computeRating(act, segments, meta, difficultyKey);

  var plan = {
    id: newId(),
    ownerId: ownerId || null,
    name: safeStr(input && input.name, 30) || "未命名行程",
    activityType: act,
    route: safeStr(input && input.route, 60),
    plannedDate: (input && input.plannedDate) || null,
    startTime: safeStr(input && input.startTime, 5) || "07:00",
    planHours: rated.stats ? rated.stats.planHours : safeNum(input && input.planHours, 8, 0.1),
    distanceKm: rated.stats ? rated.stats.distanceKm : safeNum(input && input.distanceKm, 0, 0),
    ascentM: rated.stats ? rated.stats.ascentM : safeNum(input && input.ascentM, 0, 0),
    descentM: rated.stats ? rated.stats.descentM : safeNum(input && input.descentM, 0, 0),
    difficulty: diff,
    difficultyKey: difficultyKey,
    segments: segments,
    meta: meta,
    rating: rated.rating,
    gearPackId: (input && input.gearPackId) || null,
    customGear: customGear,
    food: {
      kcal: safeNum(foodInput.kcal, 0, 0),
      waterMl: safeNum(foodInput.waterMl, 0, 0),
      sodiumMg: safeNum(foodInput.sodiumMg, 0, 0)
    },
    checkpoints: checkpoints,
    env: sanitizeEnv(input && input.env),
    gpx: sanitizeGpx(input && input.gpx),
    notes: safeStr(input && input.notes, 200),
    /* 小队标记：用于「个人行程转小队行程」 */
    teamId: (input && input.teamId) ? String(input.teamId).slice(0, 40) : null,
    teamOnly: !!(input && input.teamOnly),
    sharedFromPlanId: (input && input.sharedFromPlanId) ? String(input.sharedFromPlanId).slice(0, 40) : null,
    status: "ready",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  plans.unshift(plan);
  saveAll(plans);
  return { ok: true, plan: plan };
}

/** 更新行程：涉及量化字段时自动重算评级 */
function planUpdate(id, patch) {
  var plans = loadAll();
  var p = plans.find(function (x) { return x.id === id; });
  if (!p) return { ok: false, msg: "行程不存在" };
  var safeStr = function (s, max) { return String(s || "").trim().slice(0, max); };
  var data = patch || {};
  var recompute = false;

  if (data.segments !== undefined) { p.segments = sanitizeSegments(data.segments); recompute = true; }
  if (data.meta !== undefined) { p.meta = sanitizeMeta(data.meta); recompute = true; }
  if (data.difficultyKey !== undefined) { p.difficultyKey = safeStr(data.difficultyKey, 4) || "l3"; recompute = true; }
  if (data.activityType !== undefined && ACTIVITY_KEYS.indexOf(data.activityType) >= 0) {
    p.activityType = data.activityType; recompute = true;
  }
  ["name", "route", "plannedDate", "startTime", "notes", "gearPackId"].forEach(function (k) {
    if (data[k] !== undefined) p[k] = k === "name" || k === "route" || k === "notes" ? safeStr(data[k], k === "name" ? 30 : k === "notes" ? 200 : 60) : data[k];
  });
  if (data.customGear !== undefined && Array.isArray(data.customGear)) p.customGear = data.customGear;
  if (data.status !== undefined) p.status = data.status;
  /* 实际完成数据（结束行程时由 activity 回写）：只收数值与短字符串，防止巨型对象落库 */
  if (data.actual !== undefined && data.actual && typeof data.actual === "object") p.actual = sanitizeActual(data.actual);
  if (data.food !== undefined && data.food && typeof data.food === "object") p.food = data.food;
  if (data.checkpoints !== undefined && Array.isArray(data.checkpoints)) p.checkpoints = data.checkpoints;
  if (data.env !== undefined) p.env = sanitizeEnv(data.env);
  if (data.gpx !== undefined) p.gpx = sanitizeGpx(data.gpx);
  if (data.teamId !== undefined) p.teamId = data.teamId ? String(data.teamId).slice(0, 40) : null;
  if (data.teamOnly !== undefined) p.teamOnly = !!data.teamOnly;
  if (data.sharedFromPlanId !== undefined) p.sharedFromPlanId = data.sharedFromPlanId ? String(data.sharedFromPlanId).slice(0, 40) : null;

  if (recompute) {
    var rated = computeRating(p.activityType, p.segments, p.meta, p.difficultyKey);
    p.rating = rated.rating;
    if (rated.stats) {
      p.planHours = rated.stats.planHours;
      p.distanceKm = rated.stats.distanceKm;
      p.ascentM = rated.stats.ascentM;
      p.descentM = rated.stats.descentM;
    }
  }
  p.updatedAt = new Date().toISOString();
  saveAll(plans);
  return { ok: true, plan: p };
}

function planDelete(id) {
  var plans = loadAll();
  var idx = plans.findIndex(function (x) { return x.id === id; });
  if (idx < 0) return { ok: false, msg: "行程不存在" };
  plans.splice(idx, 1);
  saveAll(plans);
  return { ok: true };
}

function planGet(id) {
  return loadAll().find(function (x) { return x.id === id; }) || null;
}

function planList(ownerId, filter) {
  filter = filter || {};
  var all = loadAll();
  if (ownerId) all = all.filter(function (p) { return p.ownerId === ownerId; });
  if (filter.status) all = all.filter(function (p) { return p.status === filter.status; });
  return all;
}

function planMarkStatus(id, status) {
  return planUpdate(id, { status: status });
}

/** 默认携带补给（行囊为空时兜底） */
function defaultSupplies() {
  return [
    { key: "snickers", qty: 6, used: 0 },
    { key: "gel", qty: 6, used: 0 },
    { key: "water500", qty: 2, used: 0 },
    { key: "water1000", qty: 1, used: 0 },
    { key: "electrolyte", qty: 1, used: 0 },
    { key: "saltcap", qty: 12, used: 0 }
  ];
}

/**
 * 行囊装备 → 活动 session 的装备清单。
 *
 * 这里曾经只把名字里含 snickers / gel / water500 等 6 个关键词的装备
 * 当成补给挑出来，其余装备（帐篷、睡袋、炉具…）被整批丢弃 ——
 * 结果出发时负重恒为 0，消耗与失水全部偏低，背包占用永远是空的
 * （而出发页文案明确承诺「自动从行囊导入装备清单」）。
 *
 * 现在的口径：
 *   - 补给类（食物 / 饮品）→ supplies：可食用、可记账热量与水
 *   - 其余装备         → carries：只计重量与体积，不可消耗
 *   - pack.wornItems（穿在身上的鞋服）不计入背负，与行囊页口径一致
 *   - 体积优先取装备自身的 volumeMl，缺失时用 gear-volume 按名称估算
 *
 * @param pack      行囊对象（dao.daoGearPack.findById）
 * @param supplies  出参：补给数组，会被就地追加
 * @param carries   出参：随身物资数组，会被就地追加
 * @returns {{gearKg:number, gearL:number, eaten:number, carried:number}}
 */
function packToSession(pack, supplies, carries) {
  var none = { gearKg: 0, gearL: 0, eaten: 0, carried: 0 };
  if (!pack || !Array.isArray(pack.items)) return none;

  var P = null, VOL = null, dao = null;
  try { P = require("./pro"); } catch (e) { P = null; }
  try { VOL = require("./gear-volume"); } catch (e) { VOL = null; }
  try { dao = require("./dao"); } catch (e) { dao = null; }
  if (!dao) return none;

  var worn = Array.isArray(pack.wornItems) ? pack.wornItems : [];
  var gearKg = 0, gearL = 0, eaten = 0, carried = 0;

  pack.items.forEach(function (it) {
    if (!it || !it.gearId) return;
    if (worn.indexOf(it.gearId) >= 0) return;          // 穿戴在身上的不计背负
    var g = dao.daoGearItem.findById(it.gearId);
    if (!g) return;

    var qty = Math.max(1, Number(it.qty) || 1);
    var wG = Number(g.weightG) || 0;
    var vMl = Number(g.volumeMl) || 0;
    if (vMl <= 0 && VOL) {
      try { vMl = (VOL.estimateVolumeByName(g.name, g.category, g.brand) || {}).volumeMl || 0; } catch (e) {}
    }
    var vL = Math.round(vMl / 10) / 100;               // ml → L（保留两位）

    gearKg += wG * qty / 1000;
    gearL += vL * qty;

    var item = P ? P.makeSupplyItem({
      key: g.key, name: g.name, cat: g.cat || g.category,
      unit: g.unit, qty: qty, used: 0,
      weightG: wG, volumeL: vL,
      kcal: g.kcal, carbG: g.carbG, sodiumMg: g.sodiumMg, waterMl: g.waterMl,
    }) : null;

    if (item && P.itemEdible(item)) {
      var exist = supplies.find(function (x) { return x.key === item.key; });
      if (exist) {
        exist.qty += qty;
      } else {
        supplies.push({
          key: item.key, name: item.name, cat: item.cat, unit: item.unit,
          qty: qty, used: 0,
          weightG: item.weightG, volumeL: item.volumeL, kcal: item.kcal,
          carbG: item.carbG, sodiumMg: item.sodiumMg, waterMl: item.waterMl,
        });
      }
      eaten++;
    } else {
      carries.push({
        key: g.key || g.id, name: g.name || "装备", qty: qty, used: 0,
        weightG: wG, volumeL: vL, cat: "gear",
      });
      carried++;
    }
  });

  return {
    gearKg: Math.round(gearKg * 100) / 100,
    gearL: Math.round(gearL * 100) / 100,
    eaten: eaten, carried: carried,
  };
}

/** 把个人行程 → 活动 session 数据（导入到 activity 页） */
function planToActivitySession(planId, overrides) {
  overrides = overrides || {};
  var p = planGet(planId);
  if (!p) return { ok: false, msg: "行程不存在" };
  var gearPack = null;
  if (p.gearPackId) {
    try { gearPack = require("./dao").daoGearPack.findById(p.gearPackId); } catch (e) { /* 兜底 */ }
  }
  var supplies = [];
  var carries = [];
  /* 行囊装备：补给进 supplies，其余进 carries 并计入基础负重（wornItems 不计背负） */
  var fromPack = packToSession(gearPack, supplies, carries);
  /* 自定义物资按"可食用性"分流：食品/饮品进食物补给单（可记账消耗），
   * 其余（手机、身份证、装备…）只计入随身负重。补给单条目自带
   * 单份重量 / 体积 / 热量，出发后就地核算、就地食用。 */
  if (Array.isArray(p.customGear)) {
    var P = null;
    try { P = require("./pro"); } catch (e) { P = null; }
    p.customGear.forEach(function (g) {
      if (!g || !g.key) return;
      var qty = Number(g.qty) || 1;
      var item = P ? P.makeSupplyItem({
        key: g.key, name: g.name || g.key, cat: g.cat, unit: g.unit,
        qty: qty, used: 0,
        weightG: g.weightG, volumeL: g.volumeL, kcal: g.kcal,
        carbG: g.carbG, sodiumMg: g.sodiumMg, waterMl: g.waterMl,
      }) : null;
      if (item && P.itemEdible(item)) {
        var exist = supplies.find(function (x) { return x.key === item.key; });
        if (exist) {
          exist.qty += qty;
          if (item.custom) {
            exist.weightG = item.weightG; exist.volumeL = item.volumeL;
            exist.kcal = item.kcal; exist.cat = item.cat;
          }
        } else {
          supplies.push({
            key: item.key, name: item.name, cat: item.cat, unit: item.unit,
            qty: qty, used: 0,
            weightG: item.weightG, volumeL: item.volumeL, kcal: item.kcal,
            carbG: item.carbG, sodiumMg: item.sodiumMg, waterMl: item.waterMl,
            custom: item.custom,
          });
        }
      } else {
        carries.push({
          key: g.key, name: g.name || g.key, qty: qty, used: 0,
          weightG: Number(g.weightG) || 0,
          volumeL: Number(g.volumeL) || 0,
          cat: item ? item.cat : "gear",
        });
      }
    });
  }
  /* 兜底默认补给：只在「既没配行囊、也没有自定义物资」时给，
   * 否则用户自己配好的行囊会被静默塞进一堆没带的补给。 */
  if (supplies.length === 0 && !gearPack && carries.length === 0) supplies = defaultSupplies();

  /* 负重口径：
   *   overrides.packKg 是用户在出发页填的「预计背包重量」= 总负重；
   *   没填（0 / 空）时用行囊装备的实际重量兜底 ——
   *   否则用户在行囊里配的装备等于白配，负重恒为 0，消耗全线偏低。 */
  var packKg = Number(overrides.packKg);
  if (!(packKg > 0)) packKg = fromPack.gearKg;
  packKg = Math.round((Number(packKg) || 0) * 10) / 10;

  var session = {
    activityType: p.activityType,
    name: p.name,
    icon: activityIcon(p.activityType),
    startedAt: new Date().toISOString(),
    planHours: p.planHours,
    plannedAscentM: p.ascentM,
    plannedDistanceKm: p.distanceKm,
    plannedDescentM: p.descentM,
    hot: !!overrides.hot,
    bodyWeightKg: Number(overrides.bodyWeightKg) || 65,
    packKg: packKg,
    capacityL: Number(overrides.capacityL) || 65,   // 背包容量（L），补给体积占用与剩余空间的口径
    manualCalib: false,        // 已爬升/已行进默认按计划进度自动推算
    intake: { kcal: 0, carbG: 0, waterMl: 0, sodiumMg: 0 },
    supplies: supplies,
    carries: carries,          // 随身物品（非食用）：只计入负重，不可消耗
    planId: p.id,
    route: p.route,
    checkpoints: p.checkpoints || [],
    notes: p.notes,
    difficulty: p.difficulty,
    /* 路线快照：用于「已行进里程 → 判定分段 → 逐段重算累计消耗」 */
    segments: JSON.parse(JSON.stringify(p.segments || [])),
    /* GPX 采样点（{km, ele, x, y}）：
     *   km/ele → 填里程后精确算累计爬升 / 下降与当前海拔
     *   x/y    → 立体轨迹图的平面走向（局部米坐标，旧数据没有则不参与，退化成直线幕帘） */
    gpxPoints: (p.gpx && Array.isArray(p.gpx.sampledPoints))
      ? p.gpx.sampledPoints.slice(0, 400).map(function (q) {
          var o = { km: Number(q.km) || 0, ele: Number(q.ele) || 0 };
          if (isFinite(Number(q.x)) && isFinite(Number(q.y))) {
            o.x = Number(q.x); o.y = Number(q.y);
          }
          return o;
        })
      : [],
    routeAscentM: Number(p.ascentM) || 0,
    routeDescentM: Number(p.descentM) || 0,
    maxAltitudeM: (p.meta && Number(p.meta.maxAltitude)) || 0,
    planSpeedKmh: (Number(p.planHours) > 0 && Number(p.distanceKm) > 0)
      ? Math.round(Number(p.distanceKm) / Number(p.planHours) * 10) / 10 : 0,
    /* 行进状态机：有效行进时长只在"行进中"累加，暂停则冻结 */
    movingMs: 0,
    pausedMs: 0,
    paused: false,
    pauseStartedAt: null,
    lastResumeAt: new Date().toISOString(),
    doneKmManual: null,       // 用户实填的已行进里程（null = 按计划均速估算）
  };
  /* 负重拆分（与 analyzeSupplyList 的 load 公式对齐）：
   *   packKg      = 总负重（出发页用户填的，或行囊实际重量兜底）
   *   packBaseKg  = 纯基础装备 = 总负重 − 随身装备重量 − 补给重量
   *   carryKg     = 随身装备（carries）重量
   *   supplyKg    = 补给（supplies）重量
   * 实时总背负 = packBaseKg + carryKg + 剩余补给，三者不重叠、不重复计。 */
  try {
    var P2 = require("./pro");
    var supW = P2.packState({
      items: supplies, capacityL: 0, bodyWeightKg: session.bodyWeightKg,
    }).totalWeightKg || 0;
    var carW = P2.packState({
      items: carries, capacityL: 0, bodyWeightKg: session.bodyWeightKg,
    }).totalWeightKg || 0;
    session.packBaseKg = Math.max(0, Math.round((session.packKg - supW - carW) * 10) / 10);
  } catch (e) {
    session.packBaseKg = Number(session.packKg) || 0;
  }
  return { ok: true, session: session, plan: p };
}

/** 个人行程转小队专属行程（小队行程 = 队长的个人行程副本，附加 teamId/teamOnly 标记） */
function planToTeamPlan(planId, teamId) {
  var src = planGet(planId);
  if (!src) return { ok: false, msg: "行程不存在" };
  if (!teamId) return { ok: false, msg: "缺少小队 ID" };
  var team = null;
  try { team = require("./dao").daoTeam.findById(teamId); } catch (e) { team = null; }
  if (!team) return { ok: false, msg: "小队不存在" };
  /* 复制行程：保留 segments/meta/rating/env/gpx/customGear 等所有量化字段，附加 teamOnly 标记 */
  var cloned = JSON.parse(JSON.stringify(src));
  delete cloned.id;        // 新生成
  cloned.teamId = teamId;
  cloned.teamOnly = true;
  cloned.sharedFromPlanId = src.id;
  cloned.name = (src.name || "行程") + " · 小队版";
  cloned.createdAt = new Date().toISOString();
  cloned.updatedAt = new Date().toISOString();
  /* 直接走 planCreate 走完整字段白名单 */
  var r = planCreate({
    name: cloned.name,
    activityType: cloned.activityType,
    route: cloned.route,
    plannedDate: cloned.plannedDate,
    startTime: cloned.startTime,
    notes: cloned.notes,
    difficultyKey: cloned.difficultyKey,
    segments: cloned.segments,
    meta: cloned.meta,
    gearPackId: cloned.gearPackId,
    customGear: cloned.customGear,
    env: cloned.env,
    gpx: cloned.gpx,
    teamId: teamId,
    teamOnly: true,
    sharedFromPlanId: src.id,
  }, team.leaderId);
  if (!r.ok) return { ok: false, msg: r.msg || "转小队失败" };
  /* 同步把 planId 关联到小队 */
  try { require("./dao").daoTeam.update(teamId, { planId: r.plan.id }); } catch (e) {}
  return { ok: true, plan: r.plan, msg: "已转为小队行程「" + r.plan.name + "」" };
}

module.exports = {
  KEY_PLANS: KEY_PLANS,
  ACTIVITY_KEYS: ACTIVITY_KEYS,
  DIFFICULTIES: DIFFICULTIES,
  ACTIVITY_ICONS: ACTIVITY_ICONS,
  activityIcon: activityIcon,
  defaultSupplies: defaultSupplies,
  isQuantType: isQuantType,
  sanitizeSegments: sanitizeSegments,
  sanitizeMeta: sanitizeMeta,
  computeRating: computeRating,
  suggestGear: suggestGear,
  planCreate: planCreate,
  planUpdate: planUpdate,
  planDelete: planDelete,
  planGet: planGet,
  planList: planList, planInvalidate: planInvalidate,
  sanitizeEnv: sanitizeEnv,
  sanitizeGpx: sanitizeGpx,
  planMarkStatus: planMarkStatus,
  planToActivitySession: planToActivitySession, packToSession: packToSession,
  planToTeamPlan: planToTeamPlan,
};