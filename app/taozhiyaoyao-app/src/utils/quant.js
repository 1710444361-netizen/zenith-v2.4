/* utils/quant.js —— 量化纯函数（源自 H5 第 3 节，与 H5 数值口径完全一致）
 * computeRouteStats / computeDifficultyScore / generateGearList /
 * groupGearQuota / validateTeamConfig 均不读 DB，便于测试。
 * 注意：validateTeamConfig 内部对 dao 的引用为函数体内懒加载 require，
 * 以规避 quant ⇄ dao 的循环依赖（调用时两者均已加载完毕）。 */
"use strict";

var C = require("./constants");
var U = require("./util");
var D = require("./difficulty");

/**
 * 行程量化：奈史密斯分段模型。
 * 单段耗时 T(h) = distance/(4×k) + ascent/600 + descent/1200
 * 队伍修正（叠乘，封顶 ×1.8）：重装露营×1.2；最高海拔>3500m×1.3；冬季(12-2月)×1.15
 * 休息（计入 totalPlanH / 时间轴）：每累计徒步 4h +30min；含正餐 CP 每个 +40min
 */
function computeRouteStats(segments, opts) {
  var o = opts || {};
  var segs = (segments || []).map(function (s) { return Object.assign({}, s); });
  var totalDistance = 0, totalAscent = 0, totalDescent = 0;

  // 队伍修正系数（叠乘封顶 ×1.8）
  var mod = 1;
  if (o.heavyCamping) mod *= 1.2;
  if (o.maxAltitude > 3500) mod *= 1.3;
  if (o.winter) mod *= 1.15;
  if (mod > 1.8) mod = 1.8;

  // 出发时间（分钟计，默认 07:00）
  var startMin = 7 * 60;
  if (o.startTime && /^\d{1,2}:\d{2}$/.test(o.startTime)) {
    var p = o.startTime.split(":");
    startMin = Number(p[0]) * 60 + Number(p[1]);
  }

  var perSegment = [];
  var cumulativeMin = 0;      // 计划时钟累计（含休息）
  var walkMin = 0;            // 纯徒步累计
  var restMin = 0;            // 休息累计

  segs.forEach(function (s) {
    var terrain = U.terrainOf(s.terrain);
    var dist = Number(s.distance) || 0;
    var asc = Number(s.ascent) || 0;
    var desc = Number(s.descent) || 0;
    totalDistance += dist; totalAscent += asc; totalDescent += desc;
    // 奈史密斯分段公式
    var tH = dist / (4 * terrain.k) + asc / 600 + desc / 1200;
    var segWalkMin = tH * 60 * mod;
    // 徒步满 4h 休息 30min（跨越 4h 门槛即插一次休息）
    var segRestMin = 0;
    var before = walkMin;
    var after = walkMin + segWalkMin;
    var thresholds = [];
    for (var th = 4 * 60; th <= after; th += 4 * 60) thresholds.push(th);
    thresholds.forEach(function (t) {
      if (before < t) segRestMin += 30;
    });
    // 含正餐 CP：每个 +40min
    (s.checkpoints || []).forEach(function (cp) { if (cp.meal) segRestMin += 40; });

    var segStartClock = (startMin + cumulativeMin) % (24 * 60);
    cumulativeMin += segWalkMin + segRestMin;
    var segEndClock = (startMin + cumulativeMin) % (24 * 60);
    walkMin += segWalkMin;
    restMin += segRestMin;

    perSegment.push({
      id: s.id, name: s.name, start: s.start, end: s.end,
      distance: Math.round(dist * 10) / 10, ascent: asc, descent: desc,
      terrain: s.terrain, grade: s.grade || terrain.grade,
      dayIndex: s.dayIndex || 1, water: !!s.water, retreat: !!s.retreat,
      walkH: Math.round((segWalkMin / 60) * 10) / 10,
      restH: Math.round((segRestMin / 60) * 10) / 10,
      startClock: U.fmtClock(segStartClock), endClock: U.fmtClock(segEndClock),
      checkpoints: (s.checkpoints || []).map(function (cp) {
        return { name: cp.name, note: cp.note, meal: !!cp.meal, plannedClock: U.fmtClock(segEndClock) };
      }),
    });
  });

  var totalWalkH = walkMin / 60;
  return {
    totalDistance: Math.round(totalDistance * 10) / 10,
    totalAscent: Math.round(totalAscent),
    totalDescent: Math.round(totalDescent),
    totalDurationH: Math.round(totalWalkH * 10) / 10,   // 纯徒步时长（验收口径）
    totalRestH: Math.round((restMin / 60) * 10) / 10,
    totalPlanH: Math.round(((walkMin + restMin) / 60) * 10) / 10,
    modifier: Math.round(mod * 100) / 100,
    days: Math.max(1, segs.length ? segs[segs.length - 1].dayIndex || 1 : 1),
    perSegment: perSegment,
  };
}

/**
 * 难度评分 0-100 → 六级。
 * D = I(0-40) + T(0-35) + R(0-25)
 */
function computeDifficultyScore(inp) {
  var i = inp || {};
  var distance = Number(i.distance) || 0;
  var ascent = Number(i.ascent) || 0;
  var days = Number(i.days) || 1;
  var maxGrade = Math.min(6, Math.max(1, Number(i.maxGrade) || 1));
  var maxAltitude = Number(i.maxAltitude) || 0;
  var exposure = Number(i.exposure) || 0;    // 0/1/2
  var retreat = Number(i.retreat) || 0;      // 0/1/2
  var winter = !!i.winter;

  // I 强度
  var I = Math.min(40, distance * 0.4 + ascent * 0.004 + days * 1.5);
  // T 技术
  var gradeScore = [0, 0, 5, 10, 16, 24, 32][maxGrade] || 0; // 下标=等级
  var snow = i.aboveSnowline ? 3 : 0;
  var ag = C.ALPINE_GRADES.find(function (g) { return g.key === (i.alpineGrade || ""); }) || C.ALPINE_GRADES[0];
  var detailBonus = D.detailTechBonus(i.detail);
  var T = gradeScore + snow + ag.bonus + detailBonus;
  // R 风险
  var altScore = maxAltitude > 5500 ? 14 : maxAltitude > 4500 ? 10 : maxAltitude >= 3000 ? 6 : maxAltitude >= 1500 ? 2 : 0;
  var expScore = exposure === 2 ? 6 : exposure === 1 ? 3 : 0;
  var retScore = retreat === 2 ? 5 : retreat === 1 ? 2 : 0;
  var seaScore = winter ? 3 : 0;
  var R = altScore + expScore + retScore + seaScore;

  var score = Math.max(0, Math.min(100, Math.round(I + T + R)));
  var level = C.DIFFICULTIES[0];
  for (var x = 0; x < C.DIFFICULTIES.length; x++) if (score >= C.DIFFICULTIES[x].min) level = C.DIFFICULTIES[x];
  return { score: score, I: Math.round(I * 10) / 10, T: T, R: R, levelKey: level.key, levelName: level.name, levelColor: level.color, levelEn: level.en, weight: level.weight };
}

/** 从队伍对象（含 segments 与量化元数据）组装难度输入 */
function teamDifficultyInput(team) {
  var stats = teamRouteStats(team);
  var maxGrade = 1;
  (team.segments || []).forEach(function (s) {
    var g = s.grade || U.terrainOf(s.terrain).grade;
    if (g > maxGrade) maxGrade = g;
  });
  return {
    distance: stats.totalDistance, ascent: stats.totalAscent, days: stats.days,
    maxGrade: maxGrade, maxAltitude: team.maxAltitude || 0,
    aboveSnowline: !!team.aboveSnowline, alpineGrade: team.alpineGrade || "",
    detail: team.detail || {},
    exposure: team.exposure || 0, retreat: team.retreat || 0, winter: !!team.winter,
  };
}

/** 队伍行程汇总（缓存于内存，写操作后经 _statsRev 失效） */
var _statsCache = {};
function teamRouteStats(team) {
  if (!team) return computeRouteStats([]);
  if (team.legacy || !(team.segments && team.segments.length)) return computeRouteStats([]);
  var ck = team.id + ":" + (team._statsRev || 0) + ":" + JSON.stringify(team.segments).length;
  if (_statsCache[ck]) return _statsCache[ck];
  var stats = computeRouteStats(team.segments, {
    heavyCamping: team.activityType === "hike_camping",
    maxAltitude: team.maxAltitude || 0,
    winter: !!team.winter,
    startTime: (team.meetingTime || "").split("T")[1] || "07:00",
  });
  _statsCache[ck] = stats;
  return stats;
}
/** 清空行程缓存（dbReset 时调用） */
function clearStatsCache() {
  Object.keys(_statsCache).forEach(function (k) { delete _statsCache[k]; });
}

/** 队伍难度（含迁移兜底：无量化数据时按 difficulty key 反查近似分值） */
function teamDifficulty(team) {
  if (!team) return computeDifficultyScore({});
  // 量化口径：存在 segments 即按分段量化（次要类型也能承载量化路线）
  if (team.segments && team.segments.length && !team.legacy) {
    return computeDifficultyScore(teamDifficultyInput(team));
  }
  // 无量化（次要活动类型 / legacy 队伍）：以所选等级区间中值呈现
  var idx = U.levelIndex(team.difficulty);
  var d = U.difficultyOf(team.difficulty);
  var mid = Math.min(100, d.min + (idx < C.DIFFICULTIES.length ? (C.DIFFICULTIES[idx].min - d.min - 1) / 2 : 12));
  return { score: Math.round(mid), I: 0, T: 0, R: 0, levelKey: d.key, levelName: d.name, levelColor: d.color, levelEn: d.en, weight: d.weight };
}

/**
 * 生成装备清单（规则矩阵）。
 * @param {string} climbStyle 活动类型 key
 * @param {string} difficultyLevel 难度 key（l1-l6）
 * @param {number} season 月份 1-12
 * @param {Object} opts {distance:km, days:天, maxAltitude:m, hasSnow:含雪线地形}
 * @returns [{id,name,category,level,scope}]
 */
function generateGearList(climbStyle, difficultyLevel, season, opts) {
  var o = opts || {};
  var lv = U.levelIndex(difficultyLevel);
  var mon = Number(season) || 1;
  var dist = Number(o.distance) || 0;
  var days = Number(o.days) || 1;
  var maxAlt = Number(o.maxAltitude) || 0;
  var picked = {};
  var add = function (id, levelOverride) {
    var g = U.gearById(id);
    if (!g || picked[id]) return;
    picked[id] = Object.assign({}, g);
    if (levelOverride) picked[id].level = levelOverride;
  };

  // 基础包：所有徒步
  ["pack", "water1l", "phone", "idcard", "raincoat", "baseLayer", "food"].forEach(function (id) { add(id, "required"); });

  // 进阶包：难度≥L3 或里程≥15km
  if (lv >= 3 || dist >= 15) {
    add("hikingShoes", "required");
    add("headlamp", "required");
    add("midLayer", "required");
    add("trekPoles", "recommended");
  }
  // 挑战包：≥L4
  if (lv >= 4) {
    add("firstAidKit", "required");
    add("dryBag", "required");
    add("emergencyBlk", "required");
    add("powerBank", "required");
    add("offlineMap", "recommended");
  }
  // 硬核包：≥L5
  if (lv >= 5) { add("radio", "recommended"); add("satComm", "recommended"); }
  // 露营包：重装露营或天数≥2
  if (climbStyle === "hike_camping" || days >= 2) {
    ["tent", "sleepBag", "sleepPad", "stove"].forEach(function (id) { add(id, "required"); });
    if (climbStyle === "hike_camping") add("hardshell", "required");
  }
  // 雪线包：初级雪山/高海拔攀登或含雪线路况
  if (climbStyle === "snow_mountain" || climbStyle === "alpine_climb" || o.hasSnow) {
    ["crampon", "iceAxe", "helmet", "snowGoggle", "downBag15"].forEach(function (id) { add(id, "required"); });
  }
  // 高海拔包：最高海拔>4500m
  if (maxAlt > 4500) {
    add("hongjingtian", "recommended"); add("acetazolamide", "recommended");
    add("oximeter", "recommended"); add("thermos", "required");
  }
  // 岩混强制头盔
  if (climbStyle === "scrambling") add("helmet", "required");
  // 夏季包 6-9 月
  if (mon >= 6 && mon <= 9) {
    ["sunscreen", "sunHat", "electrolyte", "mosquitoRepel"].forEach(function (id) { add(id, "required"); });
  }
  // 冬季包 12-2 月
  if (mon === 12 || mon === 1 || mon === 2) {
    ["downMid", "thermos", "crampon"].forEach(function (id) { add(id, "required"); });
    add("winterGlove", "required");
  }
  // 通用兜底建议
  add("offlineMap", "recommended");
  add("firstAidBig", "required");

  // 汇总并保持库内顺序稳定
  return C.GEAR_LIBRARY.filter(function (g) { return picked[g.id]; }).map(function (g) { return picked[g.id]; });
}

/**
 * 公共装备自动配额（按成员数 n）。
 */
function groupGearQuota(n, maxGrade, radioPer3) {
  var m = Math.max(1, Number(n) || 1);
  var radioDiv = radioPer3 ? 3 : 4;
  var quota = [
    { id: "radio", qty: Math.ceil(m / radioDiv) },
    { id: "stove", qty: Math.ceil(m / 4) },
    { id: "tent", qty: Math.ceil(m / 2) },
    { id: "firstAidBig", qty: 1 },
  ];
  if (maxGrade >= 4) quota.push({ id: "rope30", qty: 1 });
  return quota;
}

/**
 * 人员配置硬性规则校验（发布时按 recruitNum / 满员与出发时按成员数）。
 * n≥6 须收尾；n≥8 须副领队+收尾；n≥12 医疗须持证且对讲机配额升 ⌈n/3⌉；
 * 难度≥L5 无论人数须副领队+收尾；snow_mountain 须副领队+持证医疗；n≤5 仅强制领队。
 * @param {Object} cfg {n, difficulty(团队难度对象或key), activityType, members:[uid], roles:{uid:[roleKey]}, usersById?}
 * @returns {ok:boolean, errors:[string]}
 */
function validateTeamConfig(cfg) {
  var dao = require("./dao"); // 懒加载：规避 quant ⇄ dao 循环依赖
  var n = Math.max(1, Number(cfg.n) || 1);
  var levelKey = typeof cfg.difficulty === "object" ? cfg.difficulty.levelKey : (cfg.difficulty || "l1");
  var lv = U.levelIndex(levelKey);
  var roles = cfg.roles || {};
  var members = cfg.members || [];
  var hasRole = function (key) {
    return Object.keys(roles).some(function (uid) { return roles[uid].indexOf(key) >= 0 && members.indexOf(uid) >= 0; });
  };
  var errors = [];
  // 领队必须存在
  if (!hasRole("leader")) errors.push("必须指定领队");
  if (n >= 6 && !hasRole("sweeper")) errors.push("人数≥6 必须有收尾");
  if (n >= 8 && !hasRole("vice")) errors.push("人数≥8 必须有副领队");
  if (n >= 8 && !hasRole("sweeper")) errors.push("人数≥8 必须有收尾");
  if (lv >= 5) {
    if (!hasRole("vice")) errors.push("难度≥硬核（L5）无论人数必须有副领队");
    if (!hasRole("sweeper")) errors.push("难度≥硬核（L5）无论人数必须有收尾");
  }
  // 医疗持证校验
  if (n >= 12 || cfg.activityType === "snow_mountain" || cfg.activityType === "alpine_climb") {
    var medicOk = Object.keys(roles).some(function (uid) {
      if (roles[uid].indexOf("medic") < 0 || members.indexOf(uid) < 0) return false;
      var u = cfg.usersById ? cfg.usersById(uid) : dao.daoUser.findById(uid);
      return !!(u && u.hasFirstAidCert);
    });
    if (!medicOk) {
      errors.push(n >= 12 ? "人数≥12 医疗必须由持急救证书的队员担任" : "雪山/高海拔攀登必须由持证队员担任医疗");
    }
  }
  // 角色担任者等级要求
  Object.keys(roles).forEach(function (uid) {
    if (members.indexOf(uid) < 0) return;
    var u = cfg.usersById ? cfg.usersById(uid) : dao.daoUser.findById(uid);
    if (!u) return;
    roles[uid].forEach(function (rk) {
      var role = U.roleOf(rk);
      if (!role || role.levelReq < 0) return;
      var userLv = dao.userLevelIndex(uid);
      var req = role.levelReq;
      if (rk === "leader") {
        if (lv >= 6) req = 3;       // L6 队伍领队须硬核驴友
        else if (lv >= 4) req = 2;  // ≥L4 队伍领队须资深驴友
      }
      if (rk === "sweeper" && lv < 3) req = -1; // 宽松队伍收尾可任意实名队员
      if (req >= 0 && userLv < req) {
        errors.push(role.name + " 须由「" + C.LEVELS[req].name + "」及以上担任（" + (u.nickname || uid) + " 当前 " + C.LEVELS[userLv].name + "）");
      }
    });
  });
  return { ok: errors.length === 0, errors: errors };
}

module.exports = {
  computeRouteStats: computeRouteStats,
  computeDifficultyScore: computeDifficultyScore,
  teamDifficultyInput: teamDifficultyInput,
  teamRouteStats: teamRouteStats,
  clearStatsCache: clearStatsCache,
  teamDifficulty: teamDifficulty,
  generateGearList: generateGearList,
  groupGearQuota: groupGearQuota,
  validateTeamConfig: validateTeamConfig,
};
