/* utils/notif.js —— 通知中心（右上角铃铛 + tabBar 小红点）
 *
 * 单一数据源：所有行程/身体/训练/装备/小队状态的告警都汇总到这里，
 * 既驱动 tabBar 角标（app.js 调 refresh），又驱动「我的」页通知卡片。
 *
 * 每条 notif:
 *   id           去重 key
 *   level        danger / warn / info / tip
 *   icon         emoji
 *   title / body 文案
 *   link         跳转目标 page key（plan-edit / gear / training / handbook ...）
 *   linkId       跳转目标 id（行程 id / 装备 id 等）
 *   payload      附加结构化数据（planId / teamId / key 等）
 *   createdAt    ISO 时间
 *   dismissible  是否支持一键忽略
 *
 * 存储：
 *   notifications_v1          全部当前通知（按 buildAll() 重算）
 *   notifications_read_v1     id -> 已读时间
 *   notifications_dismiss_v1  已忽略 id 列表
 */
"use strict";

var STORAGE = {
  NOTIF:    "notifications_v1",
  READ_MAP: "notifications_read_v1",
  DISMISS:  "notifications_dismiss_v1",
};

var ICONS = {
  danger: "alert",
  warn:   "alert",
  info:   "info",
  tip:    "sparkle",
};

function readMap() {
  try { return wx.getStorageSync(STORAGE.READ_MAP) || {}; } catch (e) { return {}; }
}
function writeMap(m) { try { wx.setStorageSync(STORAGE.READ_MAP, m || {}); } catch (e) {} }
function readDismiss() {
  try { return wx.getStorageSync(STORAGE.DISMISS) || []; } catch (e) { return []; }
}
function writeDismiss(arr) { try { wx.setStorageSync(STORAGE.DISMISS, arr || []); } catch (e) {} }

/** 构造一条通知 */
function notif(level, icon, title, body, payload, dismissible, link, linkId) {
  return {
    id: (level + ":" + (payload && payload.key || title)).slice(0, 80),
    level: level || "info",
    icon: icon || ICONS[level] || "info",
    title: title || "",
    body: body || "",
    payload: payload || null,
    link: link || (payload && payload.link) || "",
    linkId: linkId || (payload && payload.linkId) || "",
    createdAt: new Date().toISOString(),
    dismissible: dismissible !== false,
  };
}

function todayStr() {
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

/** 按计划行程 + 训练 + 装备 + 身体 + 队员上报聚合出通知 */
function buildAll() {
  var dao = require("./dao");
  var biz = require("./biz");
  var planUtil = require("./plan");
  var training = require("./training");
  var BODY = require("./body");
  var me = biz.currentUser();
  if (!me) return [];
  var out = [];
  var now = Date.now();
  var tomorrow = now + 24 * 3600 * 1000;

  /* === 一、行程：即将出发 / 已过期 === */
  var plans = planUtil.planList(me.id) || [];
  plans.forEach(function (p) {
    if (!p.plannedDate) return;
    var ts = new Date(p.plannedDate + "T" + (p.startTime || "07:00") + ":00").getTime();
    if (!isFinite(ts)) return;
    var diffH = (ts - now) / 3600000;
    if (p.status === "ready" && ts < now) {
      out.push(notif("warn", "calendar", "行程「" + p.name + "」已过期", "建议改为已完成，或重新设置日期", { key: "plan_overdue:" + p.id, planId: p.id }, true, "plan-edit", p.id));
    } else if (p.status === "ready" && diffH > 0 && diffH <= 24) {
      out.push(notif("info", "calendar", "行程「" + p.name + "」即将出发", "距出发还有 " + Math.round(diffH) + " 小时，准备装备与物资", { key: "plan_soon:" + p.id, planId: p.id }, true, "plan-edit", p.id));
    } else if (p.status === "ready" && diffH > 24 && diffH <= 24 * 7) {
      var days = Math.ceil(diffH / 24);
      out.push(notif("info", "calendar", days + " 天后：「" + p.name + "」", "提前整备装备 + 检查环境/天气数据", { key: "plan_week:" + p.id, planId: p.id }, true, "plan-edit", p.id));
    }
  });

  /* === 二、训练：进度偏慢 === */
  try {
    var trainList = training.trainingList(me.id, {}) || [];
    trainList.forEach(function (t) {
      if (!training.calcProgress) return;
      var prog = training.calcProgress(t);
      if (prog.pct >= 100) return;
      if (prog.pct < 30 && t.sessions && t.sessions.length > 0) {
        out.push(notif("info", "dumbbell", "训练进度偏慢：「" + t.name + "」", "完成 " + prog.done + "/" + prog.total + " 次（" + prog.pct + "%），别忘了按计划练", { key: "train_slow:" + t.id, trainingId: t.id }, true, "training", ""));
      }
    });
  } catch (e) {}

  /* === 三、训练：近 7 次平均偏低 === */
  try {
    var train = wx.getStorageSync("training_log_v1") || [];
    if (Array.isArray(train) && train.length >= 3) {
      var last7 = train.slice(0, 7);
      var avgKm = last7.reduce(function (s, t) { return s + (Number(t.distanceKm) || 0); }, 0) / last7.length;
      if (avgKm < 1) {
        out.push(notif("tip", "run", "训练连续低于目标", "近 7 次平均里程 " + avgKm.toFixed(1) + " km，建议安排 1 次节奏跑或徒步", { key: "train_slow7" }));
      }
    }
  } catch (e) {}

  /* === 四、身体指标：BMI / 静息心率 === */
  try {
    var bodyP = BODY.loadProfile();
    var mm = BODY.computeMetrics(bodyP);
    if (mm.bmi && isFinite(mm.bmi.bmi)) {
      if (mm.bmi.bmi >= 28) {
        out.push(notif("warn", "scale", "BMI 偏高（" + mm.bmi.bmi + " · " + mm.bmi.level + "）", "高负重行程需注意膝关节与心肺，长距离建议减重 + 强化训练", { key: "bmi_high" }));
      } else if (mm.bmi.bmi < 18.5) {
        out.push(notif("info", "scale", "BMI 偏低（" + mm.bmi.bmi + " · " + mm.bmi.level + "）", "长行程注意防失温、低血糖，备好高热量补给", { key: "bmi_low" }));
      }
    }
    if (Number(bodyP.restingHR) >= 90) {
      out.push(notif("info", "heart", "静息心率偏高（" + bodyP.restingHR + " bpm）", "可结合训练记录判断是否过度训练，建议做一次恢复周", { key: "rhr_high" }));
    }
  } catch (e) {}

  /* === 五、装备/行囊：空 / 多 === */
  try {
    var myGear = dao.daoGearItem.listByOwner(me.id) || [];
    if (myGear.length === 0) {
      out.push(notif("info", "backpack", "装备库为空", "先在「装备」添加基础项（背包/睡袋/头灯/急救包）", { key: "gear_empty" }, true, "gear", ""));
    } else if (myGear.length >= 30) {
      out.push(notif("info", "backpack", "装备库存已达 " + myGear.length + " 件", "可整理长期不用的装备 / 为下次行程新建专门行囊", { key: "gear_many" }, true, "gear", ""));
    }
    var myPacks = dao.daoGearPack.listByOwner(me.id) || [];
    if (myPacks.length === 0) {
      out.push(notif("info", "package", "行囊为空", "在「装备」创建你的第一个行囊，便于行程整备一键带入", { key: "pack_empty" }, true, "gear", ""));
    } else if (myPacks.length >= 7) {
      out.push(notif("info", "folder", "已建 " + myPacks.length + " 个行囊", "考虑为重复路线合并行囊模板，提升复用率", { key: "pack_many" }, true, "gear", ""));
    }
  } catch (e) {}

  /* === 六、小队：队员手动上报（队长视角） === */
  try {
    var teams = biz.getMyTeams ? biz.getMyTeams(me.id) : [];
    teams.forEach(function (t) {
      if (!t.memberStates) return;
      Object.keys(t.memberStates).forEach(function (uid) {
        if (uid === me.id) return;
        var st = t.memberStates[uid];
        if (st && st.status === "paused") {
          out.push(notif("warn", "pause", "队员暂停中", "小队「" + (t.name || t.routeName || "") + "」中有队员标记为暂停，建议关注位置与状态", { key: "team_paused:" + t.id + ":" + uid, teamId: t.id }, true, "team-state", t.id));
        }
      });
    });
  } catch (e) {}

  /* === 七、版本/新功能（首次启动提示一次，可手动 dismiss） === */
  out.push(notif("tip", "sparkle", "远征引擎已上线", "行程创建支持 GPX 导入 + 环境天气；出发页实时按 Pandolf + ACSM + ISSN 计算能耗/出汗/碳水", { key: "tip_v1" }));

  return out;
}

/** 全量重建通知 + 写 storage + 返回未读数
 *  ⚠️ 性能：buildAll() 要遍历行程 / 训练 / 装备 / 行囊 / 小队全量数据，
 *  app.onShow 每次切前台都跑一遍会很卡。这里加进程内节流：
 *    - 默认（opts.force 未置真）3 秒内复用上次结果，只刷新角标；
 *    - 数据刚变更（标记已读 /  dismiss / 新增行程）时必须 force: true。
 */
var _lastRefreshAt = 0;
var _lastResult = null;
var REFRESH_MIN_INTERVAL = 3000;

function countUnread(list) {
  var map = readMap();
  var unread = 0;
  list.forEach(function (n) { if (!map[n.id]) unread++; });
  return unread;
}

function refresh(opts) {
  var o = opts || {};
  var now = Date.now();
  if (!o.force && _lastResult && now - _lastRefreshAt < REFRESH_MIN_INTERVAL) {
    var unread0 = countUnread(_lastResult.list);
    if (o.setBadge !== false) setTabBarBadge(unread0);
    return { list: _lastResult.list, unread: unread0, cached: true };
  }
  var list = buildAll();
  var dismissed = readDismiss();
  list = list.filter(function (n) { return dismissed.indexOf(n.id) < 0; });
  var unread = countUnread(list);
  try { wx.setStorageSync(STORAGE.NOTIF, list); } catch (e) {}
  _lastResult = { list: list, unread: unread };
  _lastRefreshAt = now;
  if (o.setBadge !== false) setTabBarBadge(unread);
  return { list: list, unread: unread, cached: false };
}

/** 在「我的」tab 上显示小红点（铃铛位置） */
function setTabBarBadge(unread) {
  if (typeof wx.setTabBarBadge !== "function") return;
  try {
    if (unread > 0) {
      wx.setTabBarBadge({ index: 4, text: unread > 99 ? "99+" : String(unread) });
    } else {
      wx.removeTabBarBadge({ index: 4 });
    }
  } catch (e) { /* tabBar 不一定在所有页都可用，兜底 */ }
}

/** 标记已读 + 路由跳转 */
function markReadAndGo(id, link, linkId) {
  var map = readMap();
  map[id] = new Date().toISOString();
  writeMap(map);
  refresh({ setBadge: true, force: true });
  // 路由跳转
  if (link === "plan-edit" && linkId) {
    wx.navigateTo({ url: "/pages/plan-edit/plan-edit?id=" + linkId });
  } else if (link === "gear") {
    wx.switchTab({ url: "/pages/gear/gear" });
  } else if (link === "training") {
    wx.navigateTo({ url: "/pages/training/training" });   // 非 tabBar 页，switchTab 会失败
  } else if (link === "handbook") {
    wx.navigateTo({ url: "/pkg-handbook/pages/handbook/handbook" });
  } else if (link === "team-state" && linkId) {
    wx.navigateTo({ url: "/pages/team-state/team-state?id=" + linkId });
  }
}

function markRead(id) {
  var map = readMap();
  map[id] = new Date().toISOString();
  writeMap(map);
  refresh({ setBadge: true, force: true });
}

function markAllRead() {
  var list = wx.getStorageSync(STORAGE.NOTIF) || [];
  var map = readMap();
  list.forEach(function (n) { if (!map[n.id]) map[n.id] = new Date().toISOString(); });
  writeMap(map);
  refresh({ setBadge: true, force: true });
}

function dismiss(id) {
  var d = readDismiss();
  if (d.indexOf(id) < 0) d.push(id);
  writeDismiss(d);
  /* 同步移除已读映射 */
  var map = readMap();
  delete map[id];
  writeMap(map);
  refresh({ setBadge: true, force: true });
}

/** 取 Top N 通知（已按 未读 → level severity 排序） */
function top(n) {
  n = n || 5;
  var list = wx.getStorageSync(STORAGE.NOTIF) || [];
  var map = readMap();
  var sevRank = { danger: 4, warn: 3, info: 2, tip: 1 };
  list.sort(function (a, b) {
    var ar = map[a.id] ? 0 : 1;
    var br = map[b.id] ? 0 : 1;
    if (ar !== br) return br - ar;
    return (sevRank[b.level] || 0) - (sevRank[a.level] || 0);
  });
  return list.slice(0, n).map(function (x) {
    return Object.assign({}, x, { read: !!map[x.id] });
  });
}

function unreadCount() {
  var list = wx.getStorageSync(STORAGE.NOTIF) || [];
  var map = readMap();
  var c = 0;
  list.forEach(function (n) { if (!map[n.id]) c++; });
  return c;
}

function all() {
  return wx.getStorageSync(STORAGE.NOTIF) || [];
}

module.exports = {
  STORAGE: STORAGE,
  notif: notif,
  refresh: refresh,
  markRead: markRead,
  markReadAndGo: markReadAndGo,
  markAllRead: markAllRead,
  dismiss: dismiss,
  top: top,
  all: all,
  unreadCount: unreadCount,
  setTabBarBadge: setTabBarBadge,
};
