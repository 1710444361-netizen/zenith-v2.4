/* utils/difficulty.js —— 细分难度体系（发布招募的分专业难度划分）
 * 覆盖：攀岩（约塞米蒂 YDS / 法国难度 / 抱石 V 级）、高山攀登（IFAS F→ED +
 * 冰攀 WI / 混合 M）、骑行爬坡（HC~4 级 + 环法公式）、骑行配速、滑雪道、
 * 潜水深度（PADI）、越野跑（ITRA km-effort）、攀登接近性、技术路段难度、摩旅路况。
 * 均为公开权威标准（分级数值见各维度 hint / desc）。纯常量 + 纯函数，不读 DB。 */
"use strict";

var C = require("./constants");

/* ============================================================================
 * 原始分级表
 * ========================================================================== */

/* —— 攀岩：约塞米蒂十进制 YDS（附法国难度对照）—— */
var _YDS = ["5.4", "5.5", "5.6", "5.7", "5.8", "5.9",
  "5.10a", "5.10b", "5.10c", "5.10d", "5.11a", "5.11b", "5.11c", "5.11d",
  "5.12a", "5.12b", "5.12c", "5.12d", "5.13a", "5.13b", "5.13c", "5.13d",
  "5.14a", "5.14b", "5.14c", "5.14d", "5.15a", "5.15b", "5.15c", "5.15d"];
var _FR = {
  "5.4": "4c", "5.5": "5a", "5.6": "5b", "5.7": "5c", "5.8": "5c+", "5.9": "6a",
  "5.10a": "6a+", "5.10b": "6b", "5.10c": "6b+", "5.10d": "6c",
  "5.11a": "6c+", "5.11b": "7a", "5.11c": "7a+", "5.11d": "7b",
  "5.12a": "7b+", "5.12b": "7c", "5.12c": "7c+", "5.12d": "8a",
  "5.13a": "8a+", "5.13b": "8b", "5.13c": "8b+", "5.13d": "8c",
  "5.14a": "8c+", "5.14b": "9a", "5.14c": "9a+", "5.14d": "9b",
  "5.15a": "9b+", "5.15b": "9c", "5.15c": "9c+", "5.15d": "9c+"
};

/* —— 抱石 V 级（附枫丹白露对照）—— */
var _BOULDER = ["VB", "V0", "V1", "V2", "V3", "V4", "V5", "V6", "V7", "V8",
  "V9", "V10", "V11", "V12", "V13", "V14", "V15", "V16", "V17"];
var _FONTAINEBLEAU = ["3", "4", "4+", "5", "5+", "6A", "6A+", "6B", "6C", "6C+",
  "7A", "7A+", "7B", "7B+", "7C", "7C+", "8A", "8A+", "8B+"];

/* —— 冰攀 WI（水冰）+ 混合攀登 M（冰岩混合）—— */
var _WI = ["WI1", "WI2", "WI3", "WI4", "WI5", "WI6", "WI7"];
var _WI_DESC = {
  "WI1": "平缓冰坡，冰镐辅助",
  "WI2": "约 60° 冰坡",
  "WI3": "约 70° 冰壁",
  "WI4": "80° 近垂直冰壁",
  "WI5": "垂直长冰壁，挂镐",
  "WI6": "垂直极端冰壁",
  "WI7": "垂直/悬垂极端冰壁，专业"
};
var _M = ["M1", "M2", "M3", "M4", "M5", "M6", "M7", "M8", "M9", "M10", "M11", "M12", "M13", "M14", "M15"];

/* —— 骑行爬坡分级（环法公式）—— */
var _CYCLING_CLIMB = [
  { key: "hc", name: "超级坡 HC", desc: "评分 ≥200（环法最高等级）" },
  { key: "1",  name: "一级坡",     desc: "评分 120-200" },
  { key: "2",  name: "二级坡",     desc: "评分 50-120" },
  { key: "3",  name: "三级坡",     desc: "评分 20-50" },
  { key: "4",  name: "四级坡",     desc: "评分 <20（缓坡）" },
];

/* —— 骑行配速要求 —— */
var _CYCLING_PACE = [
  { key: "15", name: "休闲 15-18 km/h", desc: "平路巡航，适合新手/观光" },
  { key: "18", name: "中速 18-22 km/h", desc: "有一定骑行经验" },
  { key: "22", name: "较快 22-26 km/h", desc: "经常骑行，体力较好" },
  { key: "26", name: "高速 26-30 km/h", desc: "公路车，训练有素" },
  { key: "30", name: "竞技 30+ km/h",  desc: "专业/比赛强度" },
];

/* —— 滑雪道等级 —— */
var _SKI_GRADE = [
  { key: "green",  name: "初级道 绿道",    desc: "坡度 6-25%" },
  { key: "blue",   name: "中级道 蓝道",    desc: "坡度 25-40%" },
  { key: "red",    name: "高级道 红道",    desc: "欧洲红色，坡度 40-55%" },
  { key: "black",  name: "高级道 黑道",    desc: "坡度 40%+" },
  { key: "double", name: "专家道 双黑钻",  desc: "坡度 45%+/60%+，专业" },
];
var _SKI_TERRAIN = [
  { key: "groomed",  name: "压雪机压雪道",   desc: "平整机压雪道" },
  { key: "offpiste", name: "道外野雪",       desc: "未压雪，需野雪装备与雪崩意识" },
  { key: "park",     name: "地形公园",       desc: "跳台 / 道具" },
  { key: "touring",  name: "登山滑雪（AT）", desc: "攀爬 + 下滑" },
];

/* —— 潜水深度（PADI 体系）—— */
var _DIVE_DEPTH = [
  { key: "12",  name: "体验潜 ≤12m",      desc: "无证体验" },
  { key: "18",  name: "OW ≤18m",          desc: "开放水域初级证" },
  { key: "30",  name: "AOW ≤30m",         desc: "进阶开放水域证" },
  { key: "40",  name: "深潜专项 ≤40m",    desc: "休闲潜水极限深度" },
  { key: "40+", name: "技术潜水 >40m",    desc: "需技术潜水认证" },
];
var _DIVE_CERT = [
  { key: "none",   name: "无证（跟体验）", desc: "仅体验潜" },
  { key: "ow",     name: "OW 开放水域",    desc: "18m 内" },
  { key: "aow",    name: "AOW 进阶",       desc: "30m 内" },
  { key: "rescue", name: "救援/专项",      desc: "Rescue / 深潜 / 沉船等" },
  { key: "tech",   name: "技术潜水",       desc: "Trimix / CCR 等" },
];

/* —— 越野跑 ITRA（km-effort = 距离km + 爬升m/100）—— */
var _ITRA = [
  { key: "1", name: "ITRA 1 分", desc: "km-effort 25-44" },
  { key: "2", name: "ITRA 2 分", desc: "km-effort 45-74" },
  { key: "3", name: "ITRA 3 分", desc: "km-effort 75-114" },
  { key: "4", name: "ITRA 4 分", desc: "km-effort 115-154" },
  { key: "5", name: "ITRA 5 分", desc: "km-effort 155-209" },
  { key: "6", name: "ITRA 6 分", desc: "km-effort ≥210" },
];

/* —— 攀登接近性 —— */
var _APPROACH = [
  { key: "road",  name: "车辆直达",        desc: "技术路线起点可驾车到达" },
  { key: "30",    name: "步行 <30min",     desc: "短接近" },
  { key: "60",    name: "步行 30-60min",   desc: "中等接近" },
  { key: "2h",    name: "步行 1-2h",       desc: "较长接近" },
  { key: "multi", name: "多日接近",        desc: "需营地 / 马帮驮运" },
];

/* —— 技术路段难度 —— */
var _TECH_SECTION = [
  { key: "none", name: "无技术路段",          desc: "全程徒步 / 普通路面" },
  { key: "easy", name: "轻技术（手脚并用）",  desc: "约 YDS 3，需抓握" },
  { key: "mid",  name: "中技术（YDS 4）",     desc: "需保护，暴露感明显" },
  { key: "hard", name: "高难度技术（YDS 5+）", desc: "需绳索保护与攀登技能" },
];

/* —— 摩旅路况 / 海拔 —— */
var _MOTO_ROAD = [
  { key: "paved",   name: "全程铺装公路", desc: "柏油路面" },
  { key: "mixed",   name: "混合路面",     desc: "公路 + 砂石" },
  { key: "offroad", name: "非铺装越野",   desc: "泥路 / 碎石 / 林道，需越野车型" },
];
var _MOTO_ALT = [
  { key: "low",  name: "低海拔 <2500m",     desc: "" },
  { key: "mid",  name: "高原 2500-4000m",   desc: "需适应高原" },
  { key: "high", name: "高海拔 >4000m",     desc: "垭口 / 高反应对" },
];

/* ============================================================================
 * 维度注册表 + 活动类型 → 维度映射
 * ========================================================================== */

var DIMENSIONS = {
  climbGrade: {
    key: "climbGrade", label: "攀岩难度（YDS）", hint: "约塞米蒂十进制，括号内为法国难度对照",
    options: _YDS.map(function (k) { return { key: k, name: k + "（法 " + _FR[k] + "）", desc: "约塞米蒂 " + k }; }),
  },
  boulderGrade: {
    key: "boulderGrade", label: "抱石难度（V 级）", hint: "VB-V17，括号内为枫丹白露对照",
    options: _BOULDER.map(function (k, i) { return { key: k, name: k + "（枫 " + _FONTAINEBLEAU[i] + "）", desc: "抱石 " + k }; }),
  },
  iceGrade: {
    key: "iceGrade", label: "冰攀难度（WI）", hint: "WI1 平缓冰坡 → WI7 极端冰壁",
    options: _WI.map(function (k) { return { key: k, name: k, desc: _WI_DESC[k] || "" }; }),
  },
  mixedGrade: {
    key: "mixedGrade", label: "混合攀登（M）", hint: "冰岩混合地形难度 M1-M15",
    options: _M.map(function (k) { return { key: k, name: k, desc: "混合攀登 " + k }; }),
  },
  cyclingClimb: {
    key: "cyclingClimb", label: "爬坡等级", hint: "环法公式 ((平均坡度%)^1.5 × 总爬升m)/100",
    options: _CYCLING_CLIMB,
  },
  cyclingPace: {
    key: "cyclingPace", label: "骑行配速要求", hint: "平均巡航速度",
    options: _CYCLING_PACE,
  },
  skiGrade: {
    key: "skiGrade", label: "雪道等级", hint: "绿 6-25% · 蓝 25-40% · 黑 40%+ · 双黑 45%+",
    options: _SKI_GRADE,
  },
  skiTerrain: {
    key: "skiTerrain", label: "雪场地形", hint: "压雪道 / 野雪 / 公园 / 登山滑雪",
    options: _SKI_TERRAIN,
  },
  diveDepth: {
    key: "diveDepth", label: "最大下潜深度", hint: "PADI 体系深度限制",
    options: _DIVE_DEPTH,
  },
  diveCert: {
    key: "diveCert", label: "潜水证要求", hint: "队员需具备的认证等级",
    options: _DIVE_CERT,
  },
  itraLevel: {
    key: "itraLevel", label: "越野 ITRA 难度", hint: "km-effort = 距离km + 爬升m/100",
    options: _ITRA,
  },
  approach: {
    key: "approach", label: "攀登接近性", hint: "从下车点到技术路线起点的接近耗时",
    options: _APPROACH,
  },
  techSection: {
    key: "techSection", label: "技术路段难度", hint: "路线中最难的技术路段",
    options: _TECH_SECTION,
  },
  motoRoad: {
    key: "motoRoad", label: "摩旅路况", hint: "路面类型",
    options: _MOTO_ROAD,
  },
  motoAltitude: {
    key: "motoAltitude", label: "摩旅海拔", hint: "最高海拔区间",
    options: _MOTO_ALT,
  },
};

/** 活动类型 → 细分难度维度（徒步家族靠分段量化，不再叠加维度） */
var ACTIVITY_DETAIL = {
  scrambling:    ["climbGrade", "boulderGrade", "approach", "techSection"],
  snow_mountain: ["approach"],
  alpine_climb:  ["iceGrade", "mixedGrade", "approach", "techSection"],
  cycling:       ["cyclingClimb", "cyclingPace"],
  moto:          ["motoRoad", "motoAltitude"],
  trailrun:      ["itraLevel", "techSection"],
  skiing:        ["skiGrade", "skiTerrain"],
  diving:        ["diveDepth", "diveCert"],
};

/* ============================================================================
 * 纯函数
 * ========================================================================== */

/** 某活动类型的细分难度字段（供 picker 渲染），返回 [{key,label,hint,names,keys}] */
function detailFieldsFor(activityType) {
  var keys = ACTIVITY_DETAIL[activityType] || [];
  return keys.map(function (k) {
    var d = DIMENSIONS[k];
    if (!d) return null;
    return {
      key: d.key, label: d.label, hint: d.hint,
      names: d.options.map(function (o) { return o.name; }),
      keys: d.options.map(function (o) { return o.key; }),
    };
  }).filter(Boolean);
}

/** 查某维度下某取值对应的选项 */
function detailOptionOf(fieldKey, valueKey) {
  var d = DIMENSIONS[fieldKey];
  if (!d || !valueKey) return null;
  return d.options.find(function (o) { return o.key === valueKey; }) || null;
}

/** 队伍/草稿的细分难度摘要（供队伍详情 / 确认页展示），返回 [{key,label,value,desc}] */
function detailSummary(team) {
  var out = [];
  if (!team) return out;
  var keys = ACTIVITY_DETAIL[team.activityType] || [];
  var detail = team.detail || {};
  keys.forEach(function (k) {
    var d = DIMENSIONS[k];
    var v = detail[k];
    if (!d || !v) return;
    var opt = detailOptionOf(k, v);
    out.push({ key: k, label: d.label, value: opt ? opt.name : v, desc: opt ? opt.desc : "" });
  });
  // 高山攀登等级为独立顶层字段（量化计分用）
  if (team.alpineGrade) {
    var ag = C.ALPINE_GRADES.find(function (g) { return g.key === team.alpineGrade; });
    out.push({ key: "alpineGrade", label: "高山攀登等级", value: ag ? ag.name : team.alpineGrade, desc: "" });
  }
  return out;
}

/** 细分难度 → 技术分加成（供量化评分合并，仅攀岩/冰攀/混合/技术路段计入） */
function detailTechBonus(detail) {
  if (!detail) return 0;
  var b = 0;
  var bIdx = _BOULDER.indexOf(detail.boulderGrade);
  if (bIdx >= 0) b += Math.min(30, 2 + bIdx * 2);
  var yIdx = _YDS.indexOf(detail.climbGrade);
  if (yIdx >= 0) b += Math.min(28, Math.max(0, yIdx - 3) * 2);
  var wIdx = _WI.indexOf(detail.iceGrade);
  if (wIdx >= 0) b += Math.min(24, wIdx * 3);
  var mIdx = _M.indexOf(detail.mixedGrade);
  if (mIdx >= 0) b += Math.min(24, mIdx * 2);
  b += ({ none: 0, easy: 4, mid: 8, hard: 14 })[detail.techSection] || 0;
  return b;
}

module.exports = {
  ACTIVITY_DETAIL: ACTIVITY_DETAIL,
  DIMENSIONS: DIMENSIONS,
  detailFieldsFor: detailFieldsFor,
  detailOptionOf: detailOptionOf,
  detailSummary: detailSummary,
  detailTechBonus: detailTechBonus,
};
