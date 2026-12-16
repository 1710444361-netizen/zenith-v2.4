/* utils/biz.js —— 业务逻辑（PURE 自用工具版 · 剔除所有陌生人社交/公开招募/互评/私聊）
 * 保留：
 *   - 当前用户 / 本地账号登录 / 退出 / 注册微信本地账号（openid 仅本地标识）
 *   - 个人等级与累计里程（基于本地已完成小队计算）
 *   - 邀请码小队（创建小组获取邀请码 / 通过邀请码加入小组）
 * 剔除：
 *   - 公开招募大厅、申请入队、队长审批、管理员/黑名单、联系方式公开、
 *     私聊、互评、收藏、通知中心陌生人消息、实名认证、轨迹图片/链接外传
 * 统一返回 { ok, msg } 由页面提示 */
"use strict";

var C = require("./constants");
var U = require("./util");
var Q = require("./quant");
var dao = require("./dao");
var security = require("./security");
var DB = dao.DB;
var dbSave = dao.dbSave;

/** 当前登录用户 */
function currentUser() {
  return DB.session.userId ? dao.daoUser.findById(DB.session.userId) : null;
}

/** 登录（本地账号：账号+密码，PURE 版仅本人使用） */
function doLogin(username, password) {
  var u = dao.daoUser.findByUsername(username);
  if (!u) return { ok: false, msg: "账号不存在" };
  if (u.password !== password) return { ok: false, msg: "密码错误" };
  DB.session.userId = u.id;
  dbSave();
  return { ok: true, user: u };
}

/** 注册账号（测试版入口）：本地账号体系，校验后写入；成功自动登录
 *  规则：
 *   - 账号 3-20 位 [A-Za-z0-9_]，需唯一
 *   - 密码 6-32 位
 *   - 昵称可选；留空取 "山友_xxxx"
 */
function doRegister(username, password, nickname) {
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return { ok: false, msg: "账号格式不符（3-20 位字母/数字/下划线）" };
  if (typeof password !== "string" || password.length < 6 || password.length > 32) return { ok: false, msg: "密码长度需 6-32 位" };
  if (dao.daoUser.findByUsername(username)) return { ok: false, msg: "该账号已存在" };
  var nick = (nickname || "").trim() || ("山友_" + Math.random().toString(36).slice(-4).toUpperCase());
  var user = {
    id: U.genId("u"),
    username: username,
    password: password,
    nickname: nick,
    avatar: "🏔️",
    city: "未填写",
    createdAt: new Date().toISOString(),
  };
  var created = dao.daoUser.create(user);
  DB.session.userId = created.id;
  dbSave();
  return { ok: true, user: created };
}

/** 微信一键登录创建本地账号（openid 仅本地标识，不上传） */
function registerByOpenid(openid) {
  // 若已存在则直接登录；否则创建；统一返回 { ok, user }
  var exist = dao.daoUser.findByOpenid(openid);
  if (exist) {
    DB.session.userId = exist.id;
    dbSave();
    return { ok: true, user: exist };
  }
  var user = {
    id: U.genId("u"),
    openid: openid,
    username: "wx_" + String(openid).slice(-6),
    password: "",
    nickname: "山友_" + String(openid).slice(-4).toUpperCase(),
    avatar: "🏔️",
    city: "未填写",
    createdAt: new Date().toISOString(),
  };
  var created = dao.daoUser.create(user);
  DB.session.userId = created.id;
  dbSave();
  return { ok: true, user: created };
}

/** 退出登录 */
function doLogout() {
  DB.session.userId = null;
  dbSave();
  return { ok: true, msg: "已退出登录" };
}

/* ---------- 个人等级（基于本地完成小队计算经验值） ---------- */

function getLevelInfo(userId) {
  var exp = dao.getUserExp(userId);
  var cur = C.LEVELS[0];
  for (var i = 0; i < C.LEVELS.length; i++) {
    if (exp >= C.LEVELS[i].min) cur = C.LEVELS[i];
  }
  var idx = C.LEVELS.indexOf(cur);
  var next = idx < C.LEVELS.length - 1 ? C.LEVELS[idx + 1] : null;
  var progress = next ? Math.min(100, Math.round(((exp - cur.min) / (next.min - cur.min)) * 100)) : 100;
  return { exp: exp, cur: cur, next: next, progress: progress };
}

/** Keep 式运动数据总览：累计里程 / 累计爬升 / 完成数 */
function getUserWorkoutStats(userId) {
  var km = 0, ascent = 0, count = 0;
  DB.teams.forEach(function (t) {
    if (t.status === C.TEAM_STATUS.DONE && t.members.indexOf(userId) >= 0) {
      count++;
      if (t.segments && t.segments.length && !t.legacy) {
        var s = Q.teamRouteStats(t);
        km += s.totalDistance; ascent += s.totalAscent;
      }
    }
  });
  return { km: Math.round(km * 10) / 10, ascent: ascent, count: count };
}

/* ---------- 邀请码小队（PURE 版核心：仅邀请码入队，无公开招募） ---------- */

/** 建队输入的公共解析（内容安全文本拼接与实际建队共用，保证两处取到的文案完全一致） */
function resolveTeamInput(opts, me) {
  opts = opts || {};
  var planData = null;
  if (opts.planId) {
    var p = null;
    try { p = require("./plan").planGet(opts.planId); } catch (e) { /* 兜底 */ }
    if (!p) return { ok: false, msg: "所选行程不存在" };
    if (p.ownerId !== me.id) return { ok: false, msg: "只能选择自己规划的行程" };
    planData = p;
  }
  return {
    ok: true,
    planData: planData,
    name: planData
      ? planData.name
      : ((opts.name || "").trim() || (me.nickname || me.username) + " 的小队"),
    activityType: planData ? planData.activityType : (opts.activityType || "hike_day"),
    meetingPoint: (opts.meetingPoint || "").trim() || "待定",
    meetingTime: (opts.meetingTime || "") || U.nowISO(),
    budget: (opts.budget || 0),
    recruitNum: (opts.recruitNum) || 4,
    description: (opts.description || "") || (planData ? planData.notes || "" : ""),
  };
}

/** 需要过内容安全的文案集合（三处 UGC 全部会被队友看到，且随 teams 上云） */
function teamTextOf(cfg) {
  return [cfg.name, cfg.meetingPoint, cfg.description].join(" ").trim();
}

/** 真正落库：调用前必须已通过 content security 校验 */
function buildTeam(cfg, me) {
  var planData = cfg.planData;
  var team = {
    id: U.genId("t"),
    routeName: cfg.name,
    activityType: cfg.activityType,
    planId: planData ? planData.id : null,
    leaderId: me.id,
    members: [me.id],
    admins: [],
    blacklist: [],
    meetingPoint: cfg.meetingPoint,
    meetingTime: cfg.meetingTime,
    status: C.TEAM_STATUS.RECRUITING,
    recruitNum: cfg.recruitNum,
    budget: cfg.budget,
    description: cfg.description,
    itinerary: "",
    gearList: [],
    roles: {},
    proof: {},
    gearStates: {},
    gearClaims: {},
    detail: {},
    minLevel: 0,
    difficulty: "l1",
    segments: planData && Array.isArray(planData.segments) && planData.segments.length
      ? JSON.parse(JSON.stringify(planData.segments))
      : [{ id: "seg_default", name: "默认行程", start: "", end: "",
          distance: 0, ascent: 0, descent: 0, terrain: "dirt", dayIndex: 1,
          water: false, retreat: false, checkpoints: [] }],
    legacy: !planData,   // 关联了量化行程的小队不算 legacy，可复用量化展示
    inviteToken: "iv_" + Math.random().toString(36).slice(2, 10).toUpperCase(),
    createdAt: new Date().toISOString(),
  };
  // 量化评级带入（行程的专业评定直接成为小队的难度标签）
  if (planData) {
    team.difficulty = planData.difficultyKey || "l3";
    if (planData.rating) team.rating = Object.assign({}, planData.rating);
    if (planData.meta) team.detail = Object.assign({}, planData.meta.detail || {});
    team.maxAltitude = (planData.meta && planData.meta.maxAltitude) || 0;
  }
  team.roles[me.id] = ["leader"];
  return team;
}

/** 创建邀请码小队（异步：本地敏感词 → 云端 msgSecCheck → 通过才落库）
 *
 *  选了 planId 时：行程名/类型/路线/量化评级/分段自动带入，团队信息只作补充。
 *
 * ⚠️ 返回值是 **Promise&lt;{ok,msg,team}&gt;**，不是同步对象。
 *    改成异步是刻意的：这份文案（队伍名/集合点/简介）会随 teams 上云、也会被队友看到，
 *    必须先在服务端拿到通过结果才能写库 —— 否则违规内容已经在云端跑一轮了，事后删除没有意义。
 *    云端不可用/超时一律降级放行（此时仍有本地敏感词表兜底，见 utils/security.js）。
 */
function createInviteTeam(opts) {
  var me = currentUser();
  if (!me) return Promise.resolve({ ok: false, msg: "请先登录", needLogin: true });

  var cfg = resolveTeamInput(opts, me);
  if (!cfg.ok) return Promise.resolve(cfg);

  // ① 本地敏感词：同步、零延迟，明显违规直接打死，不浪费一次网络往返
  var text = teamTextOf(cfg);
  var local = security.localCheck(text);
  if (!local.ok) return Promise.resolve(local);

  // ② 云端正式检测
  return security.checkText(text).then(function (sc) {
    if (!sc.ok) return sc;
    var team = buildTeam(cfg, me);
    dao.daoTeam.create(team);
    return { ok: true, msg: "小队已创建", team: team };
  });
}

/** 通过邀请码加入小组（PURE 版入队唯一入口，无申请、无审批） */
function joinViaInviteCode(inviteCode) {
  var me = currentUser();
  if (!me) return { ok: false, msg: "请先登录", needLogin: true };
  var code = String(inviteCode || "").trim();
  if (!code) return { ok: false, msg: "请输入邀请码" };
  var team = DB.teams.find(function (t) { return t.inviteToken === code; });
  if (!team) return { ok: false, msg: "邀请码无效或已失效" };
  if (team.blacklist.indexOf(me.id) >= 0) return { ok: false, msg: "你已被该小队拒绝，无法加入" };
  var res = dao.daoTeam.join(team.id, me.id);
  if (!res.ok) return res;
  return { ok: true, msg: "已加入「" + team.routeName + "」", team: res.team };
}

/** 退出小队（队长不允许退出） */
function leaveTeam(teamId) {
  var me = currentUser();
  if (!me) return { ok: false, msg: "请先登录", needLogin: true };
  var team = dao.daoTeam.findById(teamId);
  if (team && me.id === team.leaderId) return { ok: false, msg: "队长不能退出，只能取消小队" };
  return dao.daoTeam.leave(teamId, me.id);
}

/** 取消小队（仅队长） */
function cancelTeam(teamId) {
  var me = currentUser();
  if (!me) return { ok: false, msg: "请先登录", needLogin: true };
  var team = dao.daoTeam.findById(teamId);
  if (!team) return { ok: false, msg: "小队不存在" };
  if (me.id !== team.leaderId) return { ok: false, msg: "仅队长可执行此操作" };
  dao.daoTeam.update(teamId, { status: C.TEAM_STATUS.CANCELLED });
  return { ok: true, msg: "小队已取消" };
}

/** 标记出发（仅队长，PURE 版无角色校验与出行证明） */
function markGoing(teamId) {
  var me = currentUser();
  if (!me) return { ok: false, msg: "请先登录", needLogin: true };
  var team = dao.daoTeam.findById(teamId);
  if (!team) return { ok: false, msg: "小队不存在" };
  if (me.id !== team.leaderId) return { ok: false, msg: "仅队长可执行此操作" };
  dao.daoTeam.update(teamId, { status: C.TEAM_STATUS.GOING });
  return { ok: true, msg: "已标记出发" };
}

/** 标记完成（仅队长） */
function markDone(teamId) {
  var me = currentUser();
  if (!me) return { ok: false, msg: "请先登录", needLogin: true };
  var team = dao.daoTeam.findById(teamId);
  if (!team) return { ok: false, msg: "小队不存在" };
  if (me.id !== team.leaderId) return { ok: false, msg: "仅队长可执行此操作" };
  dao.daoTeam.update(teamId, { status: C.TEAM_STATUS.DONE });
  return { ok: true, msg: "已标记完成" };
}

/** 我的所有小队（含作为队长/队员） */
function getMyTeams(userId) {
  return DB.teams.filter(function (t) {
    return t.members.indexOf(userId) >= 0;
  }).sort(function (a, b) {
    return new Date(b.meetingTime) - new Date(a.meetingTime);
  });
}

/** 我的邀请码（队长视角，返回小队列表 + inviteToken） */
function getMyInviteCodes(userId) {
  return DB.teams.filter(function (t) {
    return t.leaderId === userId;
  }).map(function (t) {
    return {
      id: t.id,
      name: t.routeName,
      inviteToken: t.inviteToken,
      memberCount: t.members.length,
      status: t.status,
    };
  });
}

/* ============================================================
 * 小队出发与量化管理（PURE 版：仅邀请码小队 · 数据存本地 DB）
 *   - 队长把个人行程共享给小队（team.planId）
 *   - 队长发起小队出发：全队自动进入「跟随中」，队员可自行暂停/结束/上报位置
 *   - 位置：front 队首 / middle 中段 / rear 队尾；状态：following 跟随 / paused 暂停 / finished 已完成
 * ========================================================== */

var POSITIONS = [
  { key: "front",  name: "队首" },
  { key: "middle", name: "中段" },
  { key: "rear",   name: "队尾" },
];

var MEMBER_STATUSES = [
  { key: "following", name: "跟随中" },
  { key: "paused",    name: "已暂停" },
  { key: "finished",  name: "已完成" },
];

/* 队员身体状况自报（实用信息，非评分）
 * cat: body=身体通用 / vehicle=车辆机械（骑行等带载具的运动才展示） */
var MEMBER_CONDITIONS = [
  { key: "normal",      name: "正常",     color: "#FF6B00", cat: "body" },
  { key: "heatstroke",  name: "中暑",     color: "#FF5A5F", cat: "body" },
  { key: "injured",     name: "受伤",     color: "#FF5A5F", cat: "body" },
  { key: "hypothermia", name: "失温",     color: "#3FC970", cat: "body" },
  { key: "ams",         name: "高反",     color: "#FFB020", cat: "body" },
  { key: "exhausted",   name: "力竭",     color: "#FFB020", cat: "body" },
  /* 车辆 / 机械（骑行、电助力等） */
  { key: "flat_tire",   name: "爆胎",     color: "#FF5A5F", cat: "vehicle" },
  { key: "mechanical",  name: "机械故障", color: "#FF5A5F", cat: "vehicle" },
  { key: "brake_issue", name: "刹车异常", color: "#FFB020", cat: "vehicle" },
  { key: "low_battery", name: "电量不足", color: "#FFB020", cat: "vehicle" },
];

/* 带载具的运动类型：这些活动的队员状况追加车辆/机械选项 */
var VEHICLE_ACTIVITIES = ["cycling", "ebike", "bikepacking", "motorcycle"];

/* 按运动类型返回可选状况列表（骑行 → 身体 + 车辆机械；徒步 → 仅身体） */
function conditionsForActivity(activityType) {
  var isVehicle = VEHICLE_ACTIVITIES.indexOf(activityType) >= 0;
  return MEMBER_CONDITIONS.filter(function (c) {
    if (isVehicle) return true;
    return c.cat !== "vehicle";
  });
}

function conditionName(key) {
  var c = MEMBER_CONDITIONS.find(function (x) { return x.key === key; });
  return c ? c.name : "正常";
}
function conditionColor(key) {
  var c = MEMBER_CONDITIONS.find(function (x) { return x.key === key; });
  return c ? c.color : "#FF6B00";
}

function positionName(key) {
  var p = POSITIONS.find(function (x) { return x.key === key; });
  return p ? p.name : "中段";
}
function memberStatusName(key) {
  var s = MEMBER_STATUSES.find(function (x) { return x.key === key; });
  return s ? s.name : "跟随中";
}

/** 队长共享行程：把个人行程设为小队计划行程 */
function linkTeamPlan(teamId, planId) {
  var me = currentUser();
  if (!me) return { ok: false, msg: "请先登录", needLogin: true };
  var team = dao.daoTeam.findById(teamId);
  if (!team) return { ok: false, msg: "小队不存在" };
  if (team.leaderId !== me.id) return { ok: false, msg: "仅队长可设置共享行程" };
  var p = null;
  try { p = require("./plan").planGet(planId); } catch (e) { /* plan 模块异常兜底 */ }
  if (!p) return { ok: false, msg: "行程不存在" };
  if (p.ownerId !== me.id) return { ok: false, msg: "只能共享自己的行程" };
  dao.daoTeam.update(teamId, { planId: planId });
  return { ok: true, msg: "已共享行程「" + p.name + "」" };
}

/** 队长发起小队出发：全队自动跟随（成员可自行暂停/结束） */
function startTeamDeparture(teamId, planId) {
  var me = currentUser();
  if (!me) return { ok: false, msg: "请先登录", needLogin: true };
  var team = dao.daoTeam.findById(teamId);
  if (!team) return { ok: false, msg: "小队不存在" };
  if (team.leaderId !== me.id) return { ok: false, msg: "仅队长可发起出发" };
  if (team.status === C.TEAM_STATUS.DONE || team.status === C.TEAM_STATUS.CANCELLED) {
    return { ok: false, msg: "小队已结束或已取消" };
  }
  var planName = team.routeName || "小队行程";
  if (planId) {
    var linked = linkTeamPlan(teamId, planId);
    if (linked.ok && planId) {
      var p = require("./plan").planGet(planId);
      if (p) planName = p.name;
    } else if (!linked.ok) {
      return linked;
    }
  }
  var states = {};
  (team.members || []).forEach(function (uid) {
    states[uid] = {
      position: "middle",
      status: "following",
      updatedAt: new Date().toISOString(),
    };
  });
  dao.daoTeam.update(teamId, {
    status: C.TEAM_STATUS.GOING,
    planId: planId || team.planId || null,
    depart: {
      startedAt: new Date().toISOString(),
      planName: planName,
      endedAt: null,
    },
    memberStates: states,
  });
  return { ok: true, msg: "小队已出发，全队默认跟随" };
}

/** 队员上报/修改自己的出发状态（位置 + 跟随/暂停/完成） */
function setMyTeamState(teamId, patch) {
  var me = currentUser();
  if (!me) return { ok: false, msg: "请先登录", needLogin: true };
  var team = dao.daoTeam.findById(teamId);
  if (!team) return { ok: false, msg: "小队不存在" };
  if ((team.members || []).indexOf(me.id) < 0) return { ok: false, msg: "你不是该小队成员" };
  if (!team.depart || team.depart.endedAt) return { ok: false, msg: "小队当前没有进行中的出发" };
  var states = Object.assign({}, team.memberStates || {});
  var cur = states[me.id] || { position: "middle", status: "following" };
  if (patch && patch.position && POSITIONS.some(function (p) { return p.key === patch.position; })) {
    cur.position = patch.position;
  }
  if (patch && patch.status && MEMBER_STATUSES.some(function (s) { return s.key === patch.status; })) {
    cur.status = patch.status;
  }
  cur.updatedAt = new Date().toISOString();
  states[me.id] = cur;
  dao.daoTeam.update(teamId, { memberStates: states });
  return { ok: true, msg: "状态已更新" };
}

/** 队员自报身体状况（中暑/受伤/失温/高反/力竭/正常）——全队可见 */
function setMyCondition(teamId, condition) {
  var me = currentUser();
  if (!me) return { ok: false, msg: "请先登录", needLogin: true };
  var team = dao.daoTeam.findById(teamId);
  if (!team) return { ok: false, msg: "小队不存在" };
  if ((team.members || []).indexOf(me.id) < 0) return { ok: false, msg: "你不是该小队成员" };
  if (!team.depart || team.depart.endedAt) return { ok: false, msg: "小队当前没有进行中的出发" };
  if (!MEMBER_CONDITIONS.some(function (c) { return c.key === condition; })) {
    return { ok: false, msg: "未知的身体状况" };
  }
  var states = Object.assign({}, team.memberStates || {});
  var cur = states[me.id] || { position: "middle", status: "following" };
  cur.condition = condition;
  cur.conditionAt = new Date().toISOString();
  cur.updatedAt = cur.conditionAt;
  states[me.id] = cur;
  dao.daoTeam.update(teamId, { memberStates: states });
  return { ok: true, msg: condition === "normal" ? "已恢复为正常" : "已上报「" + conditionName(condition) + "」，队长与全队可见" };
}

/** 队员上报补给摄入（与 activity 页消耗同步，全队可见）
 *  intake: { kcal, carbG, waterMl, sodiumMg }（累计值，非增量） */
function reportMySupply(teamId, intake) {
  var me = currentUser();
  if (!me) return { ok: false, msg: "请先登录", needLogin: true };
  var team = dao.daoTeam.findById(teamId);
  if (!team) return { ok: false, msg: "小队不存在" };
  if ((team.members || []).indexOf(me.id) < 0) return { ok: false, msg: "你不是该小队成员" };
  if (!team.depart || team.depart.endedAt) return { ok: false, msg: "小队当前没有进行中的出发" };
  intake = intake || {};
  var states = Object.assign({}, team.memberStates || {});
  var cur = states[me.id] || { position: "middle", status: "following" };
  var prev = cur.supply || { kcal: 0, carbG: 0, waterMl: 0, sodiumMg: 0 };
  cur.supply = {
    kcal: Math.max(0, Math.round(Number(intake.kcal) || 0)),
    carbG: Math.max(0, Math.round(Number(intake.carbG) || 0)),
    waterMl: Math.max(0, Math.round(Number(intake.waterMl) || 0)),
    sodiumMg: Math.max(0, Math.round(Number(intake.sodiumMg) || 0)),
    /* 补给补充（ resupply：途中补水点/队友支援）追加备注 */
    resupplyNote: intake.resupplyNote !== undefined ? String(intake.resupplyNote).slice(0, 60) : (prev.resupplyNote || ""),
    updatedAt: new Date().toISOString(),
  };
  cur.updatedAt = cur.supply.updatedAt;
  states[me.id] = cur;
  dao.daoTeam.update(teamId, { memberStates: states });
  return { ok: true, msg: "补给已上报" };
}

/** 把我在 activity 页的累计补给同步到所有进行中所在小队（静默，不打扰） */
function syncMySupplyToTeams(intake) {
  var me = currentUser();
  if (!me) return;
  DB.teams.forEach(function (t) {
    if (t.depart && !t.depart.endedAt && (t.members || []).indexOf(me.id) >= 0) {
      reportMySupply(t.id, intake);
    }
  });
}

/** 队长结束小队出发（全员落账） */
function endTeamDeparture(teamId) {
  var me = currentUser();
  if (!me) return { ok: false, msg: "请先登录", needLogin: true };
  var team = dao.daoTeam.findById(teamId);
  if (!team) return { ok: false, msg: "小队不存在" };
  if (team.leaderId !== me.id) return { ok: false, msg: "仅队长可结束出发" };
  if (!team.depart || team.depart.endedAt) return { ok: false, msg: "没有进行中的出发" };
  var depart = Object.assign({}, team.depart, { endedAt: new Date().toISOString() });
  var states = Object.assign({}, team.memberStates || {});
  Object.keys(states).forEach(function (uid) {
    if (states[uid].status !== "paused") states[uid].status = "finished";
  });
  dao.daoTeam.update(teamId, {
    status: C.TEAM_STATUS.DONE,
    depart: depart,
    memberStates: states,
  });
  return { ok: true, msg: "小队行程已结束" };
}

/** 我参与的进行中小队出发（出发页顶部横幅用） */
function getActiveDeparture(userId) {
  var teams = DB.teams.filter(function (t) {
    return t.depart && !t.depart.endedAt && (t.members || []).indexOf(userId) >= 0;
  });
  return teams.length ? teams[0] : null;
}

/* ============================================================
 * 身体状况记录（队长量化管理小队）
 * 仅本人填写自己的状态；队内可见（本地库内）。
 * entry: { weight, rhr, sleepH, fatigue(1-5), note }
 * ========================================================== */
function recordHealth(teamId, entry) {
  var me = currentUser();
  if (!me) return { ok: false, msg: "请先登录", needLogin: true };
  var team = dao.daoTeam.findById(teamId);
  if (!team) return { ok: false, msg: "小队不存在" };
  if ((team.members || []).indexOf(me.id) < 0) return { ok: false, msg: "你不是该小队成员" };
  entry = entry || {};
  var log = Object.assign({}, team.healthLog || {});
  log[me.id] = {
    weight: clampNum(entry.weight, 25, 200, 0),
    rhr: Math.round(clampNum(entry.rhr, 30, 120, 0)),
    sleepH: Math.round(clampNum(entry.sleepH, 0, 16, 0) * 10) / 10,
    fatigue: Math.round(clampNum(entry.fatigue, 1, 5, 3)),
    note: String(entry.note || "").trim().slice(0, 60),
    updatedAt: new Date().toISOString(),
  };
  dao.daoTeam.update(teamId, { healthLog: log });
  return { ok: true, msg: "身体状况已记录", entry: log[me.id] };
}

function clampNum(v, min, max, dft) {
  var n = Number(v);
  if (!isFinite(n) || n <= 0) return dft;
  return Math.min(max, Math.max(min, n));
}

/** 身体状况评分（0-100，越高越适合出发） */
function healthScore(e) {
  if (!e) return null;
  var score = 100;
  if (e.sleepH > 0) score -= Math.max(0, 7 - e.sleepH) * 8;      // 睡眠不足扣分
  if (e.fatigue) score -= (e.fatigue - 1) * 10;                   // 疲劳扣分
  if (e.rhr > 0) {
    /* 静息心率偏高扣分（以 60 为基准，每高 5 次扣 5 分） */
    score -= Math.max(0, Math.floor((e.rhr - 60) / 5)) * 5;
  }
  score = Math.max(0, Math.min(100, Math.round(score)));
  return {
    score: score,
    level: score >= 80 ? "良好" : (score >= 60 ? "一般" : "欠佳"),
    color: score >= 80 ? "#FF6B00" : (score >= 60 ? "#FFB020" : "#FF5A5F"),
  };
}

/* ============================================================
 * 装备钦点（队长指定公共装备由谁背负）
 * team.gearAssign = { [gearKey]: { ownerId, weightG, qty } }
 * ========================================================== */
function assignTeamGear(teamId, key, ownerId, weightG, qty) {
  var me = currentUser();
  if (!me) return { ok: false, msg: "请先登录", needLogin: true };
  var team = dao.daoTeam.findById(teamId);
  if (!team) return { ok: false, msg: "小队不存在" };
  if (team.leaderId !== me.id) return { ok: false, msg: "仅队长可钦点装备" };
  var map = Object.assign({}, team.gearAssign || {});
  var k = String(key || "").trim();
  if (!k) return { ok: false, msg: "请填装备名" };
  if (ownerId === null || ownerId === "" || ownerId === "__remove") {
    delete map[k];
  } else {
    if ((team.members || []).indexOf(ownerId) < 0) return { ok: false, msg: "该队员不在小队中" };
    map[k] = {
      ownerId: ownerId,
      weightG: Math.round(clampNum(weightG, 0, 30000, 0)),
      qty: Math.max(1, Math.round(clampNum(qty, 1, 99, 1))),
      updatedAt: new Date().toISOString(),
    };
  }
  dao.daoTeam.update(teamId, { gearAssign: map });
  return { ok: true, msg: "已钦点", gearAssign: map };
}

function teamGearList(teamId) {
  var team = dao.daoTeam.findById(teamId);
  if (!team) return [];
  var map = team.gearAssign || {};
  return Object.keys(map).map(function (k) {
    var it = map[k];
    var u = dao.daoUser.findById(it.ownerId) || {};
    return {
      key: k,
      name: k,
      ownerId: it.ownerId,
      ownerName: (u.nickname || u.username) || ("队员" + (it.ownerId || "").slice(-3)),
      weightG: it.weightG || 0,
      qty: it.qty || 1,
      isMe: it.ownerId === (currentUser() || {}).id,
    };
  });
}

module.exports = {
  currentUser: currentUser,
  doLogin: doLogin,
  /* 微信版 pages/login 调的就是 biz.doRegister，但微信版的 module.exports 漏了它 ——
     那边点「注册并登录」会抛 TypeError，被 safe.wrapPage 吞掉，表现为「点了没反应」。
     App 版必须补上，否则注册链路整条走不通。 */
  doRegister: doRegister,
  registerByOpenid: registerByOpenid,
  doLogout: doLogout,
  getLevelInfo: getLevelInfo,
  getUserWorkoutStats: getUserWorkoutStats,
  createInviteTeam: createInviteTeam,
  joinViaInviteCode: joinViaInviteCode,
  leaveTeam: leaveTeam,
  cancelTeam: cancelTeam,
  markGoing: markGoing,
  markDone: markDone,
  getMyTeams: getMyTeams,
  getMyInviteCodes: getMyInviteCodes,
  POSITIONS: POSITIONS,
  MEMBER_STATUSES: MEMBER_STATUSES,
  positionName: positionName,
  memberStatusName: memberStatusName,
  linkTeamPlan: linkTeamPlan,
  startTeamDeparture: startTeamDeparture,
  setMyTeamState: setMyTeamState,
  setMyCondition: setMyCondition,
  reportMySupply: reportMySupply,
  syncMySupplyToTeams: syncMySupplyToTeams,
  MEMBER_CONDITIONS: MEMBER_CONDITIONS,
  conditionName: conditionName,
  conditionColor: conditionColor,
  conditionsForActivity: conditionsForActivity,
  VEHICLE_ACTIVITIES: VEHICLE_ACTIVITIES,
  endTeamDeparture: endTeamDeparture,
  getActiveDeparture: getActiveDeparture,
  recordHealth: recordHealth,
  healthScore: healthScore,
  assignTeamGear: assignTeamGear,
  teamGearList: teamGearList,
};
