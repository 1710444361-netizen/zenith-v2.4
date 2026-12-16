/* utils/dao.js —— DAO 数据层（PURE 自用工具版 · 严格本地存储）
 * 所有持久化操作统一封装于此，H5 版的 localStorage 已替换为
 * wx.getStorageSync / wx.setStorageSync / wx.removeStorageSync。
 * 切换真实后端时仅需替换本文件内部实现，上层零改动。
 * 上层业务禁止直调 wx storage。
 *
 * PURE 版相对完整版精简：
 *   - 删除：rating 互评 / notifications 站内消息 / contactPrefs 联系方式公开 /
 *           favorites 收藏 / applications 入队申请 / dmMessages 私聊 /
 *           proof 出行证明 / roles 角色分工（保留数据结构但不允许公开指派）
 *   - 保留：users / teams（含 inviteToken 邀请码小队）/ gearItems / gearPacks
 *   - 云开发：dbSave 后异步 pushShared、dbLoad 后异步 pullShared（teams/profiles 跨设备同步）。
 *     CLOUD_ENV 为空时自动降级为纯本地，不影响自用。
 */
"use strict";

var C = require("./constants");
var U = require("./util");

const DB = {
  users: [],         // 用户
  teams: [],         // 邀请码小队
  gearItems: [],     // 个人装备库 { id, name, brand, category, packGroup, weightG, qty, type, ownerId, isPublic, emoji, note, createdAt }
  gearPacks: [],     // 行囊 { id, name, ownerId, tripType, daysToGo, items:[{gearId,status,qty}], createdAt }
  session: { userId: null }, // 当前登录会话
};

function dbLoad() {
  try {
    var raw = wx.getStorageSync(C.DB_KEY);
    if (raw) {
      var data = typeof raw === "string" ? JSON.parse(raw) : raw;
      DB.users = data.users || [];
      DB.teams = data.teams || [];
      DB.gearItems = data.gearItems || [];
      DB.gearPacks = data.gearPacks || [];
      DB.session = data.session || { userId: null };
      DB.users.forEach(function (u) { ensureUserShape(u); });
      DB.teams.forEach(function (t) { ensureTeamShape(t); });
      DB.gearItems.forEach(function (g) { ensureGearShape(g); });
    }
  } catch (e) {
    console.warn("数据库读取失败，将重建演示数据", e);
  }
  /* 异步从云端拉取共享数据（teams/profiles）合并进内存 —— 真多人组队的地基。
   *  未开通云开发时 pullShared 自动降级为 no-op。拉取成功后回写本地缓存。 */
  try {
    require("./cloud").pullShared(DB).then(function (changed) {
      if (!changed) return;
      // 云端下发的是裸 JSON：members/blacklist/roles 可能缺失，
      // 不补齐的话 team.blacklist.indexOf(...) 会直接抛错，整页白屏。
      DB.teams.forEach(function (t) { ensureTeamShape(t); });
      DB.users.forEach(function (u) { ensureUserShape(u); });
      try { wx.setStorageSync(C.DB_KEY, DB); } catch (e) {}
    });
  } catch (e) { /* 云端不可用则忽略 */ }
}

/** 写本地 storage + 异步上推共享数据（teams/profiles）到云端。
 *  未开通云开发（CLOUD_ENV 为空）时 pushShared 内部自动降级为 no-op，纯本地运行。 */
function dbSave() {
  try {
    wx.setStorageSync(C.DB_KEY, DB);
  } catch (e) {
    console.warn("存储写入失败", e);
  }
  try { require("./cloud").pushShared(DB); } catch (e) { /* 云端不可用则忽略 */ }
}

/**
 * 手动上推一次共享数据（不写本地 storage，纯粹走云），返回 Promise<boolean>。
 * 为什么单独设这么一个入口：dbSave 只在「数据真的变了」时才被调用，
 * 用户若想在不改任何数据的情况下验证云链路，只能手动触发一次。
 * 再者，页面层禁止直连 cloud.*（qa/verify-pure-smoke.js 的红线，scope: pages），
 * 云相关调用统一在 utils/ 里收口，这里就是那个收口点。
 * 显式手动同步 = 显式意图，先复位失败退避，否则还处在静音期会直接跳过请求。
 */
function dbPushNow() {
  var cloud = require("./cloud");
  try { cloud._resetBackoff(); } catch (e) {}
  return cloud.pushShared(DB);
}

/** 清空本地库（重置演示数据用） */
function dbReset() {
  try { wx.removeStorageSync(C.DB_KEY); } catch (e) { /* 忽略 */ }
  DB.users = []; DB.teams = []; DB.gearItems = []; DB.gearPacks = [];
  DB.session = { userId: null };
  try { require("./quant").clearStatsCache(); } catch (e) { /* 兜底 */ }
}

/** 补齐用户结构 */
function ensureUserShape(u) {
  if (typeof u.openid !== "string") u.openid = "";
  if (typeof u.password !== "string") u.password = "";
  if (typeof u.avatar !== "string") u.avatar = "🏔️";
  if (typeof u.avatarImage !== "string") u.avatarImage = "";
  if (typeof u.city !== "string") u.city = "未填写";
  // 迁移：旧版把头像存成了图标名（"mountain" 等），统一转成 emoji，
  // 否则 <text> 渲染会把 "mountain" 当文字显示成字母。
  var AVATAR_MIGRATE = {
    "mountain": "🏔️", "cat": "🐈", "deer": "🦌", "moto": "🛵", "wave": "🌊",
    "tree": "🌲", "climb": "🧗", "boot": "🥾", "backpack": "🎒", "bike": "🚵",
    "tent": "🏕️", "dog": "🐕", "fox": "🦊", "bear": "🐻", "owl": "🦉",
  };
  if (AVATAR_MIGRATE[u.avatar]) u.avatar = AVATAR_MIGRATE[u.avatar];
  // 身体档案（用于精确消耗评估 + 训练负荷）
  if (typeof u.heightCm !== "number") u.heightCm = 0;
  if (typeof u.age !== "number") u.age = 0;
  if (typeof u.gender !== "string") u.gender = ""; // "male"/"female"
  if (typeof u.bodyFatPct !== "number") u.bodyFatPct = 0;
  if (typeof u.muscleMassKg !== "number") u.muscleMassKg = 0;
  if (typeof u.weightKg !== "number") u.weightKg = 0;
  return u;
}

/** 补齐小队结构（PURE 版极简：保留 inviteToken + leader + members） */
function ensureTeamShape(t) {
  if (!Array.isArray(t.members)) t.members = [];
  if (!Array.isArray(t.admins)) t.admins = [];
  if (!Array.isArray(t.blacklist)) t.blacklist = [];
  if (!t.roles || typeof t.roles !== "object") t.roles = {};
  if (!t.gearStates || typeof t.gearStates !== "object") t.gearStates = {};
  if (!t.gearClaims || typeof t.gearClaims !== "object") t.gearClaims = {};
  if (typeof t.minLevel !== "number") t.minLevel = 0;
  if (typeof t.budget !== "number") t.budget = 0;
  if (!Array.isArray(t.segments)) t.segments = [];
  if (typeof t.inviteToken !== "string" || !t.inviteToken) {
    t.inviteToken = "iv_" + Math.random().toString(36).slice(2, 10).toUpperCase();
  }
  return t;
}

/** 补齐装备结构：新增 volumeMl（折叠收纳后的体积，ml）+ volumeLabel + volumeAuto */
function ensureGearShape(g) {
  if (typeof g.volumeMl !== "number" || g.volumeMl < 0) g.volumeMl = 0;
  if (typeof g.volumeLabel !== "string") g.volumeLabel = "";
  if (typeof g.volumeAuto !== "boolean") g.volumeAuto = true;
  return g;
}

/* ---------- 用户 ---------- */
const daoUser = {
  findById: function (id) { return DB.users.find(function (u) { return u.id === id; }) || null; },
  findByUsername: function (name) { return DB.users.find(function (u) { return u.username === name; }) || null; },
  findByOpenid: function (openid) {
    return openid ? DB.users.find(function (u) { return u.openid === openid; }) || null : null;
  },
  create: function (user) { DB.users.push(ensureUserShape(user)); dbSave(); return user; },
  update: function (id, patch) {
    var u = daoUser.findById(id);
    if (u) Object.assign(u, patch);
    dbSave();
    return u;
  },
  /** 编辑个人资料：昵称/城市/头像（仅本人物理属性，PURE 版无手机/微信号等联系方式） */
  updateProfile: function (id, patch) {
    var clean = {};
    ["nickname", "city", "avatar", "avatarImage"].forEach(function (k) {
      if (patch && patch[k] !== undefined) clean[k] = patch[k];
    });
    return daoUser.update(id, clean);
  },
};

/* ---------- 邀请码小队 ---------- */
const daoTeam = {
  findById: function (id) { return DB.teams.find(function (t) { return t.id === id; }) || null; },
  findByInviteToken: function (token) {
    return DB.teams.find(function (t) { return t.inviteToken === token; }) || null;
  },
  list: function () { return DB.teams.slice(); },
  create: function (team) { DB.teams.push(ensureTeamShape(team)); dbSave(); return team; },
  update: function (id, patch) {
    var t = daoTeam.findById(id);
    if (t) { Object.assign(t, patch); t._statsRev = (t._statsRev || 0) + 1; }
    dbSave();
    return t;
  },
  /** 加入小队（PURE 版：无报名门槛校验，黑名单拦截，满员拦截） */
  join: function (teamId, userId) {
    var team = daoTeam.findById(teamId);
    if (!team) return { ok: false, msg: "小队不存在" };
    if (team.blacklist.indexOf(userId) >= 0) return { ok: false, msg: "你已被该小队拒绝，无法加入" };
    if (team.status !== C.TEAM_STATUS.RECRUITING) return { ok: false, msg: "该小队当前不可加入（" + team.status + "）" };
    if (team.members.indexOf(userId) >= 0) return { ok: false, msg: "你已在小队中" };
    if (team.members.length >= team.recruitNum) return { ok: false, msg: "小队已满员" };
    team.members.push(userId);
    if (team.members.length >= team.recruitNum) team.status = C.TEAM_STATUS.FULL;
    team._statsRev = (team._statsRev || 0) + 1;
    if (!team.roles[userId]) team.roles[userId] = [];
    dbSave();
    return { ok: true, team: team };
  },
  /** 退出小队 */
  leave: function (teamId, userId) {
    var team = daoTeam.findById(teamId);
    if (!team) return { ok: false, msg: "小队不存在" };
    if (team.status === C.TEAM_STATUS.GOING || team.status === C.TEAM_STATUS.DONE) return { ok: false, msg: "小队已出发，无法退出" };
    var idx = team.members.indexOf(userId);
    if (idx < 0) return { ok: false, msg: "你不在该小队中" };
    team.members.splice(idx, 1);
    if (team.status === C.TEAM_STATUS.FULL) team.status = C.TEAM_STATUS.RECRUITING;
    delete team.roles[userId];
    team._statsRev = (team._statsRev || 0) + 1;
    dbSave();
    return { ok: true, team: team };
  },
};

/* ---------- 装备管理系统：个人装备库 ---------- */
const daoGearItem = {
  list: function () { return DB.gearItems.slice(); },
  listByOwner: function (ownerId) {
    return DB.gearItems.filter(function (g) { return g.ownerId === ownerId; });
  },
  /** 给一组已有装备统一补齐体积字段（一次性脚本/迁移用） */
  backfillVolumes: function (items) {
    var vol;
    try { vol = require("./gear-volume"); } catch (e) { return { count: 0 }; }
    var n = 0;
    (items || DB.gearItems).forEach(function (g) {
      if (Number(g.volumeMl) > 0) return;
      var est = vol.estimateVolumeByName(g.name, g.category, g.brand);
      g.volumeMl = est.volumeMl;
      g.volumeLabel = est.label;
      g.volumeAuto = true;
      n++;
    });
    if (n > 0) dbSave();
    return { count: n };
  },
  /** 本小队其他成员公开的装备（PURE 版：仅同小队可见，不上广场） */
  listPublicInTeam: function (ownerIds) {
    if (!ownerIds || !ownerIds.length) return [];
    return DB.gearItems.filter(function (g) {
      return g.isPublic && ownerIds.indexOf(g.ownerId) >= 0;
    });
  },
  /**
   * 公开的装备（不限归属）—— 装备页「公共装备库」与 gear.importFromPublic 都读它。
   *
   * 这个方法在微信版里是**缺失**的：pages/gear/gear.js:61 与 utils/gear.js:286 都在调
   * `dao.daoGearItem.listPublic()`，而 dao 里只有 listPublicInTeam，于是那两处必然抛
   * `TypeError: dao.daoGearItem.listPublic is not a function` —— 表现为「公共装备库」
   * 一进去就白屏、行囊页「一键导入」点了没反应。App 版把方法补齐，语义按 PURE 版定：
   * 只认 isPublic 标记，没有广场概念（所以 seed 里全为 false 时这里就是空数组，
   * 对应 WXML 里本来就写好的「公共装备库暂无装备」空态）。
   */
  listPublic: function () {
    return DB.gearItems.filter(function (g) { return !!g.isPublic; });
  },
  findById: function (id) { return DB.gearItems.find(function (g) { return g.id === id; }) || null; },
  add: function (item) {
    item.id = item.id || U.genId("g");
    item.createdAt = item.createdAt || new Date().toISOString();
    ensureGearShape(item);
    DB.gearItems.push(item);
    dbSave();
    return item;
  },
  update: function (id, patch) {
    var g = daoGearItem.findById(id);
    if (!g) return { ok: false, msg: "装备不存在" };
    Object.assign(g, patch);
    ensureGearShape(g);
    dbSave();
    return { ok: true, item: g };
  },
  remove: function (id) {
    var idx = DB.gearItems.findIndex(function (g) { return g.id === id; });
    if (idx < 0) return { ok: false, msg: "装备不存在" };
    DB.gearItems.splice(idx, 1);
    DB.gearPacks.forEach(function (p) {
      p.items = p.items.filter(function (it) { return it.gearId !== id; });
    });
    dbSave();
    return { ok: true };
  },
  togglePublic: function (id) {
    var g = daoGearItem.findById(id);
    if (!g) return { ok: false, msg: "装备不存在" };
    g.isPublic = !g.isPublic;
    dbSave();
    return { ok: true, isPublic: g.isPublic };
  },
  /** 仅刷新体积估算（不修改其他字段） */
  refreshVolume: function (id) {
    var g = daoGearItem.findById(id);
    if (!g) return { ok: false };
    try {
      var vol = require("./gear-volume");
      var est = vol.estimateVolumeByName(g.name, g.category, g.brand);
      g.volumeMl = est.volumeMl;
      g.volumeLabel = est.label;
      g.volumeAuto = true;
      dbSave();
      return { ok: true, volumeMl: g.volumeMl, volumeLabel: g.volumeLabel, confidence: est.confidence };
    } catch (e) { return { ok: false, msg: e.message }; }
  },
};

/* ---------- 装备管理系统：行囊 ---------- */
const daoGearPack = {
  list: function () { return DB.gearPacks.slice(); },
  listByOwner: function (ownerId) {
    return DB.gearPacks.filter(function (p) { return p.ownerId === ownerId; });
  },
  findById: function (id) { return DB.gearPacks.find(function (p) { return p.id === id; }) || null; },
  /** 取行囊中某装备条目（gearId → item），不存在返回 null */
  itemOf: function (packId, gearId) {
    var p = daoGearPack.findById(packId);
    if (!p) return null;
    return (p.items || []).find(function (x) { return x.gearId === gearId; }) || null;
  },
  add: function (pack) {
    pack.id = pack.id || U.genId("pk");
    pack.createdAt = pack.createdAt || new Date().toISOString();
    DB.gearPacks.push(pack);
    dbSave();
    return pack;
  },
  update: function (id, patch) {
    var p = daoGearPack.findById(id);
    if (!p) return { ok: false, msg: "行囊不存在" };
    Object.assign(p, patch);
    dbSave();
    return { ok: true, pack: p };
  },
  remove: function (id) {
    var idx = DB.gearPacks.findIndex(function (p) { return p.id === id; });
    if (idx < 0) return { ok: false, msg: "行囊不存在" };
    DB.gearPacks.splice(idx, 1);
    dbSave();
    return { ok: true };
  },
  setItemStatus: function (packId, gearId, status) {
    var p = daoGearPack.findById(packId);
    if (!p) return { ok: false, msg: "行囊不存在" };
    var it = p.items.find(function (x) { return x.gearId === gearId; });
    if (!it) return { ok: false, msg: "该装备不在行囊中" };
    it.status = status;
    dbSave();
    return { ok: true };
  },
};

/* ---------- 个人等级（PURE 版仅本地已完成小队累积经验） ---------- */
function getUserExp(userId) {
  var teamDifficulty = require("./quant").teamDifficulty; // 懒加载：规避循环依赖
  var exp = 0;
  DB.teams.forEach(function (t) {
    if (t.status === C.TEAM_STATUS.DONE && t.members.indexOf(userId) >= 0) {
      exp += teamDifficulty(t).weight;
    }
  });
  return exp;
}

function userLevelIndex(userId) {
  var exp = getUserExp(userId);
  var idx = 0;
  for (var i = 0; i < C.LEVELS.length; i++) if (exp >= C.LEVELS[i].min) idx = i;
  return idx;
}

module.exports = {
  DB: DB,
  dbLoad: dbLoad,
  dbSave: dbSave,
  dbPushNow: dbPushNow,
  dbReset: dbReset,
  ensureUserShape: ensureUserShape,
  ensureTeamShape: ensureTeamShape,
  ensureGearShape: ensureGearShape,
  daoUser: daoUser,
  daoTeam: daoTeam,
  daoGearItem: daoGearItem,
  daoGearPack: daoGearPack,
  getUserExp: getUserExp,
  userLevelIndex: userLevelIndex,
};
