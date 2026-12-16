/* utils/gpx.js —— GPX 解析与统计（纯函数 · 零依赖 · 可在 Node 下回归）
 *
 * 把「解析 → 里程/爬升 → 平面投影 → 等距采样」这条链路从页面里抽出来，
 * 供两处共用：
 *   1) pages/plan-edit   建计划时导入路线 GPX
 *   2) pages/activity    走完之后导入实际轨迹，回填实测里程
 *
 * 输出结构与 track3d 渲染器对齐：采样点 { km, ele, x, y }。
 *   x/y = 相对起点的局部米坐标 —— 立体轨迹图靠它画出真实走向
 *   （只有 {km,ele} 时只会退化成一条横着的剖面幕帘）。
 */
"use strict";

/** 采样点上限：控制 storage 体积（大轨迹 900 点 → 120 点） */
var MAX_SAMPLES = 120;
/** 子午线 1° ≈ 110.574 km */
var M_PER_LAT = 110574;
/** 赤道 1° 经度 ≈ 111.320 km，随纬度按 cos 收缩 */
var M_PER_LON = 111320;

function round2(v) { return Math.round((Number(v) || 0) * 100) / 100; }

/* ============================================================
 * 一、解析
 * ========================================================== */

/**
 * 从 GPX 文本提取轨迹点。
 * 兼容 trkpt（轨迹点）/ rtept（路线点）；lat/lon 不约定先后顺序，分别提取。
 * @param {string} content GPX 文本
 * @returns {Array<{lat:number, lon:number, ele:number}>} ele 缺失时为 NaN
 */
function parsePoints(content) {
  var out = [];
  var text = String(content == null ? "" : content);
  var re = /<(trkpt|rtept)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g;
  var m;
  while ((m = re.exec(text)) !== null) {
    var attrs = m[2] || "";
    var body = m[3] || "";
    var la = /lat\s*=\s*"([^"]+)"/.exec(attrs);
    var lo = /lon\s*=\s*"([^"]+)"/.exec(attrs);
    if (!la || !lo) continue;
    var lat = Number(la[1]);
    var lon = Number(lo[1]);
    if (!isFinite(lat) || !isFinite(lon)) continue;
    var em = /<ele>\s*([-+0-9.eE]+)\s*<\/ele>/.exec(body);
    var ele = em ? Number(em[1]) : NaN;
    out.push({ lat: lat, lon: lon, ele: isFinite(ele) ? ele : NaN });
  }
  return out;
}

/** 两点球面距离（km） */
function haversine(lat1, lon1, lat2, lon2) {
  var R = 6371;
  var toRad = function (x) { return x * Math.PI / 180; };
  var dLat = toRad(lat2 - lat1);
  var dLon = toRad(lon2 - lon1);
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/* ============================================================
 * 二、统计
 * ========================================================== */

/**
 * 里程与累计爬升/下降。
 * 原始 GPS 高程抖动极大（静止时也会 ±5m），直接逐点累加会把爬升放大 2~3 倍，
 * 因此先做 3 点滑动平均去噪，再用 3m 变化阈值累计（小于阈值的起伏视为噪声）。
 * @param {Array} pts parsePoints 的结果
 * @returns {{totalKm:number, ascent:number, descent:number, cumKm:number[],
 *            ele:number[], hasEle:boolean, maxEle:number, minEle:number}}
 */
function computeStats(pts) {
  pts = pts || [];
  var cumKm = [0];
  var totalKm = 0;
  var i;

  for (i = 1; i < pts.length; i++) {
    totalKm += haversine(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon);
    cumKm.push(totalKm);
  }

  /* 无海拔数据的点用上一个有效值填充；全都无则为 NaN */
  var raw = pts.map(function (p) { return p.ele; });
  var last = NaN;
  for (i = 0; i < raw.length; i++) {
    if (isFinite(raw[i])) last = raw[i];
    else raw[i] = last;
  }
  var hasEle = raw.some(function (v) { return isFinite(v); });

  var eleRaw = raw.slice();
  if (hasEle) {
    var first = null;
    for (i = 0; i < eleRaw.length; i++) { if (isFinite(eleRaw[i])) { first = eleRaw[i]; break; } }
    for (i = 0; i < eleRaw.length; i++) { if (!isFinite(eleRaw[i])) eleRaw[i] = first == null ? 0 : first; }
  } else {
    eleRaw = eleRaw.map(function () { return 0; });
  }

  /* 最高/最低海拔取原值（去噪会把峰顶抹平，不适合做极值） */
  var maxEle = -Infinity, minEle = Infinity;
  if (hasEle) {
    for (i = 0; i < eleRaw.length; i++) {
      if (eleRaw[i] > maxEle) maxEle = eleRaw[i];
      if (eleRaw[i] < minEle) minEle = eleRaw[i];
    }
  } else {
    maxEle = 0; minEle = 0;
  }

  /* 累计爬升/下降用去噪后的序列 */
  var ele = eleRaw.slice();
  if (hasEle && pts.length >= 20) {
    var sm = [];
    for (i = 0; i < ele.length; i++) {
      var a = i > 0 ? ele[i - 1] : ele[i];
      var b = i < ele.length - 1 ? ele[i + 1] : ele[i];
      sm.push((a + ele[i] + b) / 3);
    }
    ele = sm;
  }

  var ascent = 0, descent = 0;
  if (hasEle) {
    var TH = pts.length >= 20 ? 3 : 1;   // 噪声阈值（密集轨迹 3m，稀疏点 1m）
    var ref = ele[0];
    for (i = 1; i < ele.length; i++) {
      var d = ele[i] - ref;
      if (d >= TH) { ascent += d; ref = ele[i]; }
      else if (d <= -TH) { descent += -d; ref = ele[i]; }
    }
  }

  return {
    totalKm: totalKm, ascent: ascent, descent: descent,
    cumKm: cumKm, ele: ele, hasEle: hasEle,
    maxEle: hasEle ? maxEle : 0, minEle: hasEle ? minEle : 0,
  };
}

/* ============================================================
 * 三、平面投影 & 采样
 * ========================================================== */

/**
 * 经纬度 → 局部平面米坐标（等距投影，以第一点为原点）。
 * 单条轨迹跨度只有几公里，等距投影的形变远小于一个像素，足够画立体图用。
 */
function toPlane(pts) {
  pts = pts || [];
  if (!pts.length) return [];
  var lat0 = pts[0].lat, lon0 = pts[0].lon;
  var mPerLon = M_PER_LON * Math.cos(lat0 * Math.PI / 180);  // 纬圈 1° 随纬度收缩
  return pts.map(function (p) {
    return { x: (p.lon - lon0) * mPerLon, y: (p.lat - lat0) * M_PER_LAT };
  });
}

/** 单个采样点：km 保留 2 位、海拔取整、x/y 保留 1 位（0.1m 精度远超屏幕像素） */
function samplePoint(pl, km, ele) {
  return {
    km: round2(km),
    ele: Math.round(Number(ele) || 0),
    x: Math.round((pl && pl.x || 0) * 10) / 10,
    y: Math.round((pl && pl.y || 0) * 10) / 10,
  };
}

/**
 * 采样索引：按「索引等分」精确封顶。
 *
 * 旧写法 `step = floor(n / 上限)` 在 n 落在 (上限, 2×上限) 区间时 step 会退化成 1，
 * 实际点数直接翻倍（901 点的 GPX 曾吐出 130 个采样点，storage 凭空多一半）。
 * 首点必取、末点必取（末点决定总里程与横轴刻度）。
 *
 * @returns {number[]} 长度 = min(n, max)
 */
function sampleIndices(n, max) {
  var cap = Number(max) > 0 ? Math.floor(Number(max)) : MAX_SAMPLES;
  var idxs = [];
  var i;
  if (!(n > 0)) return idxs;
  if (n <= cap) {
    for (i = 0; i < n; i++) idxs.push(i);
    return idxs;
  }
  for (i = 0; i < cap; i++) idxs.push(Math.round(i * (n - 1) / (cap - 1)));
  idxs[cap - 1] = n - 1;
  return idxs;
}

/* ============================================================
 * 四、一步到位
 * ========================================================== */

/**
 * 解析 + 统计 + 投影 + 采样，一次拿到可直接落库的轨迹对象。
 *
 * @param {string} content GPX 文本
 * @param {{maxSamples?:number}} [opt]
 * @returns {{ok:boolean, error:string, pointCount:number, totalKm:number,
 *            ascentM:number, descentM:number, maxEleM:number, minEleM:number,
 *            hasEle:boolean, sampledPoints:Array}}
 *          error 取值：""（成功）/ "NO_POINTS"（有效点不足 2 个）
 */
function analyze(content, opt) {
  opt = opt || {};
  var maxSp = Number(opt.maxSamples) > 0 ? Math.floor(Number(opt.maxSamples)) : MAX_SAMPLES;

  var pts = parsePoints(content);
  if (pts.length < 2) {
    return {
      ok: false, error: "NO_POINTS", pointCount: pts.length,
      totalKm: 0, ascentM: 0, descentM: 0, maxEleM: 0, minEleM: 0,
      hasEle: false, sampledPoints: [],
    };
  }

  var stats = computeStats(pts);
  var plane = toPlane(pts);
  var idxs = sampleIndices(pts.length, maxSp);
  var sampled = idxs.map(function (k) {
    return samplePoint(plane[k], stats.cumKm[k], stats.ele[k]);
  });

  return {
    ok: true, error: "",
    pointCount: pts.length,
    totalKm: round2(stats.totalKm),
    ascentM: Math.round(stats.ascent),
    descentM: Math.round(stats.descent),
    maxEleM: stats.hasEle ? Math.round(stats.maxEle) : 0,
    minEleM: stats.hasEle ? Math.round(stats.minEle) : 0,
    hasEle: stats.hasEle,
    sampledPoints: sampled,
  };
}

/** 给界面用的人话错误提示 */
function errorText(error) {
  if (error === "NO_POINTS") return "未发现有效轨迹点（至少需要 2 个）";
  return "轨迹解析失败";
}

module.exports = {
  MAX_SAMPLES: MAX_SAMPLES,
  parsePoints: parsePoints,
  haversine: haversine,
  computeStats: computeStats,
  toPlane: toPlane,
  samplePoint: samplePoint,
  sampleIndices: sampleIndices,
  analyze: analyze,
  errorText: errorText,
};
