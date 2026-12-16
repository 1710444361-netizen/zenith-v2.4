/* utils/training.js —— 训练计划数据层（PURE 自用工具版）
 *
 * 数据模型：
 *   training = {
 *     id, ownerId, name, targetPlanId | null, targetDate,
 *     goalType: "endurance|speed|strength|altitude|skill",
 *     goalMetric: "10km时间|5km爬升|半马时间|...",
 *     targetValue, targetUnit: "min|s|h|km|m|w",
 *     baselineValue,        // 起始基线（用于进度计算）
 *     weeks: 12,            // 训练周数
 *     sessions: [
 *       { id, weekIdx, dayIdx, type: "easy|interval|long|tempo|rest",
 *         target: { durationMin, distanceKm, ascentM, rpe, hrZone },
 *         actual: { durationMin, distanceKm, ascentM, rpe, hrAvg, completed, completedAt, note }
 *       }
 *     ],
 *     status: "draft|inProgress|done",
 *     createdAt, updatedAt
 *   }
 *
 * 进度：完成率 = 实际完成 session 数 / 总 session 数（0..1）
 *       目标达成：实际指标 ≥ 目标值 → 进度 100%
 *
 * 存储：wx storage key "trainings"，与 dao.js DB 解耦
 */
"use strict";

var KEY_TRAININGS = "trainings";

var GOAL_TYPES = [
  { key: "endurance", name: "耐力" },
  { key: "speed",     name: "速度" },
  { key: "strength",  name: "力量" },
  { key: "altitude",  name: "高海拔适应" },
  { key: "skill",     name: "技术" }
];

var SESSION_TYPES = [
  { key: "easy",     name: "轻松",     color: "#FF6B00" },
  { key: "tempo",    name: "节奏",     color: "#3FC970" },
  { key: "interval", name: "间歇",     color: "#FFB020" },
  { key: "long",     name: "长距离",   color: "#3FC970" },
  { key: "rest",     name: "休息",     color: "#5C6270" },
  { key: "cross",    name: "交叉训练", color: "#9AA0AA" }
];

function newId() { return "tr_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

function loadAll() {
  try {
    var raw = wx.getStorageSync(KEY_TRAININGS);
    if (!raw) return [];
    return typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch (e) { return []; }
}

function saveAll(arr) {
  try { wx.setStorageSync(KEY_TRAININGS, arr); return true; } catch (e) { return false; }
}

function trainingCreate(input, ownerId) {
  var arr = loadAll();
  var safe = function (s, max) { return String(s || "").trim().slice(0, max); };
  var safeNum = function (n, dflt, lo) {
    var v = Number(n);
    if (!isFinite(v)) return dflt;
    return v < lo ? dflt : v;
  };
  var t = {
    id: newId(),
    ownerId: ownerId || null,
    name: safe(input.name, 30) || "未命名训练",
    targetPlanId: input.targetPlanId || null,
    targetDate: input.targetDate || null,
    goalType: GOAL_TYPES.some(function (g) { return g.key === input.goalType; }) ? input.goalType : "endurance",
    goalMetric: safe(input.goalMetric, 30),
    targetValue: safeNum(input.targetValue, 0, 0),
    targetUnit: safe(input.targetUnit, 4) || "min",
    baselineValue: safeNum(input.baselineValue, 0, 0),
    weeks: Math.max(1, Math.min(52, safeNum(input.weeks, 8, 1))),
    sessions: Array.isArray(input.sessions) ? input.sessions.slice(0, 200) : [],
    status: "draft",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  arr.unshift(t);
  saveAll(arr);
  return { ok: true, training: t };
}

function trainingUpdate(id, patch) {
  var arr = loadAll();
  var t = arr.find(function (x) { return x.id === id; });
  if (!t) return { ok: false, msg: "训练计划不存在" };
  Object.assign(t, patch || {}, { updatedAt: new Date().toISOString() });
  saveAll(arr);
  return { ok: true, training: t };
}

function trainingDelete(id) {
  var arr = loadAll();
  var idx = arr.findIndex(function (x) { return x.id === id; });
  if (idx < 0) return { ok: false, msg: "训练计划不存在" };
  arr.splice(idx, 1);
  saveAll(arr);
  return { ok: true };
}

function trainingGet(id) {
  return loadAll().find(function (x) { return x.id === id; }) || null;
}

function trainingList(ownerId, filter) {
  filter = filter || {};
  var arr = loadAll();
  if (ownerId) arr = arr.filter(function (t) { return t.ownerId === ownerId; });
  if (filter.status) arr = arr.filter(function (t) { return t.status === filter.status; });
  return arr;
}

function trainingMarkStatus(id, status) {
  return trainingUpdate(id, { status: status });
}

/* ============================================================
 * 训练进度计算
 * ========================================================== */
function calcProgress(t) {
  if (!t || !Array.isArray(t.sessions) || t.sessions.length === 0) {
    return { sessionDone: 0, sessionTotal: 0, sessionPct: 0, goalPct: 0, achieved: false };
  }
  var done = t.sessions.filter(function (s) { return s.actual && s.actual.completed; });
  var total = t.sessions.length;
  var sessionPct = Math.round(done.length / total * 100);
  // 目标达成：根据目标类型判定
  var achieved = false;
  var goalPct = sessionPct;
  if (t.targetValue > 0) {
    var ratio = 0;
    if (t.targetUnit === "min" || t.targetUnit === "s" || t.targetUnit === "h") {
      // 时间类：越小越好（baseline > target 表示进步）
      if (t.baselineValue > t.targetValue && t.baselineValue > 0) {
        var currentBest = bestActualValue(t);
        if (currentBest > 0 && currentBest <= t.targetValue) achieved = true;
        ratio = Math.max(0, Math.min(1, (t.baselineValue - currentBest) / (t.baselineValue - t.targetValue)));
      }
    } else {
      // 距离/爬升/次数：越大越好
      var currentBest2 = bestActualValue(t);
      if (currentBest2 >= t.targetValue) achieved = true;
      ratio = t.targetValue > 0 ? Math.min(1, currentBest2 / t.targetValue) : 0;
    }
    goalPct = Math.round(ratio * 100);
  }
  return { sessionDone: done.length, sessionTotal: total, sessionPct: sessionPct, goalPct: goalPct, achieved: achieved };
}

function bestActualValue(t) {
  if (!t || !Array.isArray(t.sessions)) return 0;
  var unit = t.targetUnit;
  var best = 0;
  t.sessions.forEach(function (s) {
    if (!s.actual || !s.actual.completed) return;
    var v = 0;
    if (unit === "min" || unit === "s" || unit === "h") v = Number(s.actual.durationMin) || 0;
    else if (unit === "km") v = Number(s.actual.distanceKm) || 0;
    else if (unit === "m") v = Number(s.actual.ascentM) || 0;
    if (unit === "min" || unit === "s" || unit === "h") {
      // 时间：取最小为最佳
      if (v > 0 && (best === 0 || v < best)) best = v;
    } else {
      // 距离/爬升：取最大为最佳
      if (v > best) best = v;
    }
  });
  return best;
}

/** 距目标还差多少（完成训练记录后逐步逼近；未有过记录时按基线→目标提示）
 *  时间类目标越小越好；距离/爬升类越大越好。 */
function goalRemaining(t) {
  if (!t || !Number(t.targetValue)) return { text: "", ready: false };
  var unit = t.targetUnit || "";
  var target = Number(t.targetValue);
  var best = bestActualValue(t);
  var timeType = unit === "min" || unit === "s" || unit === "h";
  if (best === 0) {
    var base = Number(t.baselineValue) || 0;
    if (timeType && base > target) {
      return { text: "基线 " + base + unit + "，完成训练记录后开始逼近目标", ready: false };
    }
    return { text: "完成一次训练记录后显示差距", ready: false };
  }
  var gap = timeType ? best - target : target - best;
  if (gap <= 0) return { text: "已达成目标！", ready: true, achieved: true, pct: 100 };
  var gapStr = Math.round(gap * 10) / 10;
  var pct = timeType
    ? (Number(t.baselineValue) > target
        ? Math.max(0, Math.min(100, Math.round((Number(t.baselineValue) - best) / (Number(t.baselineValue) - target) * 100)))
        : 100)
    : Math.min(100, Math.round(best / target * 100));
  return {
    text: "距目标还差 " + gapStr + unit,
    ready: true,
    achieved: false,
    pct: pct,
  };
}

function sessionAdd(trainingId, session) {
  var t = trainingGet(trainingId);
  if (!t) return { ok: false, msg: "训练计划不存在" };
  var s = Object.assign({
    id: "ts_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    weekIdx: 0,
    dayIdx: 0,
    type: "easy",
    target: {},
    actual: {}
  }, session || {});
  t.sessions = t.sessions || [];
  t.sessions.push(s);
  return trainingUpdate(trainingId, { sessions: t.sessions });
}

function sessionComplete(trainingId, sessionId, actual) {
  var t = trainingGet(trainingId);
  if (!t) return { ok: false };
  var s = (t.sessions || []).find(function (x) { return x.id === sessionId; });
  if (!s) return { ok: false, msg: "训练 session 不存在" };
  s.actual = Object.assign({}, actual || {}, {
    completed: true,
    completedAt: new Date().toISOString()
  });
  return trainingUpdate(trainingId, { sessions: t.sessions });
}

function sessionRemove(trainingId, sessionId) {
  var t = trainingGet(trainingId);
  if (!t) return { ok: false };
  t.sessions = (t.sessions || []).filter(function (x) { return x.id !== sessionId; });
  return trainingUpdate(trainingId, { sessions: t.sessions });
}

module.exports = {
  KEY_TRAININGS: KEY_TRAININGS,
  GOAL_TYPES: GOAL_TYPES,
  SESSION_TYPES: SESSION_TYPES,
  trainingCreate: trainingCreate,
  trainingUpdate: trainingUpdate,
  trainingDelete: trainingDelete,
  trainingGet: trainingGet,
  trainingList: trainingList,
  trainingMarkStatus: trainingMarkStatus,
  calcProgress: calcProgress,
  sessionAdd: sessionAdd,
  sessionComplete: sessionComplete,
  sessionRemove: sessionRemove,
  bestActualValue: bestActualValue,
  goalRemaining: goalRemaining
};