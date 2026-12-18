/**
 * utils/track3d.js —— GPX 轨迹「立体幕帘」渲染
 *
 * 画出来的东西：
 *   · 顶边 = 路线本身（按海拔抬升）—— 斜投影下的山脊线
 *   · 幕帘 = 顶边垂直垂落到地面平面，颜色随海拔渐变（高红 → 橙 → 紫 → 蓝 → 低绿）
 *   · 已走 = 实色幕帘，未走 = 灰色幕帘（一眼看出走了多少）
 *   · 地面 = 一条柔和阴影，让幕帘「站得住」
 *   · 标记 = 起点（琥珀）· 终点（红）· 最高点（▲海拔）· 当前位置（绿，带竖线下垂）
 *
 * 设计约束：
 *   1. 纯函数 + Canvas2D，不碰任何小程序 API —— 可以在 node 里用 mock ctx 跑回归；
 *   2. 单条轨迹最多重采样到 96 段，重绘成本可控（填里程时是逐字符触发的）；
 *   3. 没有平面坐标（旧数据只有 {km, ele}）时自动退化成一条直线幕帘，
 *      此时它等价于一张「立体化的海拔剖面」，不会崩也不会空。
 *
 * 「当前位置」的定位口径与 utils/pro.js 完全一致：只认里程，不认时间。
 *   传进来的 km 就是页面算好的 doneKm（手动填的实测值或按计划均速的估算值）。
 */

/* 海拔色带：高 → 低（与常见户外 App 的立体轨迹配色一致） */
var RAMP = [
  { t: 0.00, c: [242, 84, 61] },   // 最高 · 红
  { t: 0.25, c: [245, 158, 11] },  // 橙
  { t: 0.50, c: [139, 92, 246] },  // 紫
  { t: 0.75, c: [59, 130, 246] },  // 蓝
  { t: 1.00, c: [34, 197, 94] },   // 最低 · 绿
];

var MAX_SEG = 96;
var TAU = Math.PI * 2;

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function valid(v) { return (typeof v==="number" || typeof v==="string" && v.trim()!=="") && Number.isFinite(Number(v)); }
function num(v, d) { var n = Number(v); return isFinite(n) ? n : d; }
function mix(a, b, k) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

/** t = 0 最高 → 1 最低，返回 [r,g,b] */
function colorAt(t) {
  t = clamp(num(t, 0), 0, 1);
  for (var i = 1; i < RAMP.length; i++) {
    if (t <= RAMP[i].t) {
      var a = RAMP[i - 1], b = RAMP[i];
      var k = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
      return mix(a.c, b.c, k);
    }
  }
  return RAMP[RAMP.length - 1].c.slice();
}

function colorCss(t, alpha) {
  var c = colorAt(t);
  var a = alpha == null ? 1 : alpha;
  return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
}

function rgbCss(c, alpha) {
  var a = alpha == null ? 1 : alpha;
  return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
}

/* ============================================================
 * 一、归一化：把各种形态的入参收敛成 {km, ele, x, y}
 * ========================================================== */

/**
 * @param {Array} raw  [{km, ele, x?, y?}]（x/y 为相对起点的局部米坐标）
 * @returns {{pts:Array, planar:boolean}|null}  少于 2 个有效点返回 null
 */
function normalize(raw) {
  var arr = [];
  (raw || []).forEach(function (p) {
    if (!p || !valid(p.ele) || !valid(p.km)) return;
    var km = Number(p.km);
    if (!isFinite(km)) return;
    var o = { km: km, ele: num(p.ele, 0) };
    if (valid(p.x) && valid(p.y)) {
      o.x = Number(p.x);
      o.y = Number(p.y);
    }
    arr.push(o);
  });
  arr.sort(function (a, b) { return a.km - b.km; });
  /* 同里程重复点会导致宽度为 0 的幕帘段，去掉 */
  var uniq = [];
  arr.forEach(function (p) {
    if (uniq.length && Math.abs(uniq[uniq.length - 1].km - p.km) < 1e-4) {
      uniq[uniq.length - 1] = p;
      return;
    }
    uniq.push(p);
  });
  if (uniq.length < 2) return null;

  var withXY = 0;
  uniq.forEach(function (p) { if (p.x !== undefined) withXY++; });
  var planar = withXY === uniq.length;
  if (!planar) {
    /* 没有平面坐标：把里程当作「向东」的位移 —— 一条直线，
     * 幕帘仍按海拔起伏，等价于「立体化的剖面」。 */
    uniq.forEach(function (p) { p.x = p.km * 1000; p.y = 0; });
  }
  return { pts: uniq, planar: planar };
}

/** 按里程等距重采样成恰好 maxSeg 段（横轴与里程严格线性；点太少时也会补密，
 *  这样色带能沿整条轨迹铺开，不会因为只有 2 个点而退化成单色） */
function resample(pts, maxSeg) {
  var n = maxSeg + 1;
  if (pts.length === n) return pts.slice();
  if (pts.length < 2) return pts.slice();
  var k0 = pts[0].km, k1 = pts[pts.length - 1].km;
  var out = [], j = 0;
  for (var i = 0; i < n; i++) {
    var km = k0 + (k1 - k0) * i / (n - 1);
    while (j < pts.length - 2 && pts[j + 1].km < km) j++;
    var a = pts[j], b = pts[j + 1] || a;
    var k = b.km > a.km ? clamp((km - a.km) / (b.km - a.km), 0, 1) : 0;
    out.push({
      km: km,
      ele: a.ele + (b.ele - a.ele) * k,
      x: a.x + (b.x - a.x) * k,
      y: a.y + (b.y - a.y) * k,
    });
  }
  return out;
}

/* ============================================================
 * 二、建模型：旋转朝向 → 斜投影 → 海拔抬升
 * ========================================================== */

/**
 * @param {Array}  raw         轨迹点
 * @param {number} W,H         画布逻辑宽高（px，已扣掉 DPR）
 * @param {Object} [opt]
 *        padX/padTop/padBottom  留白
 *        flatten                平面纵深的横向压缩比（越小越「俯视」）
 *        elevFrac               垂直空间里分给海拔的比例（其余给平面纵深）
 *        elevation=false        不抬高海拔（纯俯视平面）
 * @returns {Object|null} model
 */
function build(raw, W, H, opt) {
  opt = opt || {};
  var norm = normalize(raw);
  if (!norm) return null;
  W = Math.max(8, num(W, 0));
  H = Math.max(8, num(H, 0));

  var padX = opt.padX != null ? opt.padX : Math.round(W * 0.055) + 6;
  /* 顶部留白要给「最高点标注」和「当前位置气泡」腾位置，底部只要一点点呼吸感 ——
   * 留太多的话幕帘就被挤在画布中段，立体感全没了。 */
  var padTop = opt.padTop != null ? opt.padTop : Math.round(H * 0.17) + 6;
  var padBottom = opt.padBottom != null ? opt.padBottom : Math.round(H * 0.09) + 4;
  var flatten = clamp(num(opt.flatten, 0.46), 0.1, 1);
  var elevFrac = clamp(num(opt.elevFrac, 0.46), 0, 0.8);
  var useEle = opt.elevation !== false;

  var pts = resample(norm.pts, opt.maxSeg || MAX_SEG);

  /* --- 朝向：起点 → 终点 对齐屏幕 +X，保证「从左走到右」的直觉 --- */
  var f0 = pts[0], f1 = pts[pts.length - 1];
  var dx = f1.x - f0.x, dy = f1.y - f0.y;
  var L = Math.sqrt(dx * dx + dy * dy);
  var cs = 1, sn = 0;
  if (L > 1e-6) { cs = dx / L; sn = dy / L; }

  var node = pts.map(function (p) {
    var ax = p.x - f0.x, ay = p.y - f0.y;
    return {
      km: p.km, ele: p.ele,
      rx: ax * cs + ay * sn,      // 沿主轴（起 → 终）
      ry: -ax * sn + ay * cs,     // 垂直主轴
    };
  });

  var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  var eMin = Infinity, eMax = -Infinity, peakIdx = 0;
  node.forEach(function (p, i) {
    if (p.rx < minX) minX = p.rx;
    if (p.rx > maxX) maxX = p.rx;
    if (p.ry < minY) minY = p.ry;
    if (p.ry > maxY) maxY = p.ry;
    if (p.ele < eMin) eMin = p.ele;
    if (p.ele > eMax) { eMax = p.ele; peakIdx = i; }
  });
  var spanX = Math.max(maxX - minX, 0.001);
  var spanY = Math.max(maxY - minY, 0.001);
  var eSpan = eMax - eMin;

  var plotH = Math.max(4, H - padTop - padBottom);
  var depthBand = plotH * (1 - elevFrac);          // 平面纵深占的垂直像素
  var liftBand = (useEle && eSpan > 0.5) ? plotH * elevFrac : 0;

  var scale = Math.min(
    (W - padX * 2) / spanX,
    depthBand / Math.max(spanY * flatten, 1)
  );
  if (!isFinite(scale) || scale <= 0) scale = 1;

  var drawW = spanX * scale;
  var offX = padX + Math.max(0, (W - padX * 2 - drawW) / 2);
  var floorY = H - padBottom;

  var S = node.map(function (p, i) {
    var x = offX + (p.rx - minX) * scale;
    var baseY = floorY - (p.ry - minY) * scale * flatten;
    var lift = liftBand > 0 ? (p.ele - eMin) / eSpan * liftBand : 0;
    var t = eSpan > 0.5 ? (eMax - p.ele) / eSpan : (node.length > 1 ? i / (node.length - 1) : 0);
    return {
      km: p.km, ele: p.ele, x: x, baseY: baseY, topY: baseY - lift,
      t: clamp(t, 0, 1),
    };
  });

  return {
    W: W, H: H, pts: S,
    axisKm: S[S.length - 1].km - S[0].km,
    minEle: Math.round(eMin), maxEle: Math.round(eMax),
    eSpan: eSpan, planar: norm.planar,
    peakIdx: peakIdx, peakEle: Math.round(eMax),
    floorY: floorY,
  };
}

/* ============================================================
 * 三、里程 → 轨迹上的点（「填入行进路程，自动显示所在位置」的核心）
 * ========================================================== */

/**
 * 线性插值出里程 km 处的位置。km 会被夹到 [起点里程, 终点里程]。
 * 注意：入参 km 是「相对起点已走的公里数」，模型内部按绝对里程查找。
 */
function progressAt(model, km) {
  if (!valid(km) || !model || !model.pts || model.pts.length<2) return null;
  var pts = model.pts;
  var n = pts.length;
  var kAbs = num(km, 0) + pts[0].km;               // 入参是相对里程
  kAbs = clamp(kAbs, pts[0].km, pts[n - 1].km);
  var j = 0;
  while (j < n - 2 && pts[j + 1].km < kAbs) j++;
  var a = pts[j], b = pts[j + 1] || a;
  var f = b.km > a.km ? clamp((kAbs - a.km) / (b.km - a.km), 0, 1) : 0;
  return {
    idx: j, frac: f,
    km: kAbs - pts[0].km,
    x: a.x + (b.x - a.x) * f,
    topY: a.topY + (b.topY - a.topY) * f,
    baseY: a.baseY + (b.baseY - a.baseY) * f,
    ele: a.ele + (b.ele - a.ele) * f,
    t: a.t + (b.t - a.t) * f,
  };
}

/* ============================================================
 * 四、调色板
 * ========================================================== */
function palette(theme) {
  if (theme === 'dark') {
    return {
      aWalk: 0.95, aRest: 0.15,
      restRGB: [152, 164, 180],
      restStroke: 'rgba(152,164,180,0.34)',
      ground: 'rgba(120,140,170,0.34)',
      ring: '#0F1115',
      text: 'rgba(232,236,244,0.94)',
      chip: 'rgba(18,22,30,0.88)',
      chipEdge: 'rgba(255,255,255,0.12)',
      curLine: 'rgba(34,197,94,0.6)',
      curGlow: 'rgba(34,197,94,0.20)',
      peak: 'rgba(232,236,244,0.7)',
    };
  }
  return {
    aWalk: 0.92, aRest: 0.14,
    restRGB: [138, 148, 162],
    restStroke: 'rgba(120,132,148,0.36)',
    ground: 'rgba(150,163,180,0.38)',
    ring: '#FFFFFF',
    text: 'rgba(15,23,42,0.94)',
    chip: 'rgba(255,255,255,0.94)',
    chipEdge: 'rgba(15,23,42,0.10)',
    curLine: 'rgba(34,197,94,0.62)',
    curGlow: 'rgba(34,197,94,0.18)',
    peak: 'rgba(15,23,42,0.62)',
  };
}

/* ============================================================
 * 五、绘制
 * ========================================================== */

function curtain(ctx, x1, t1, b1, x2, t2, b2, rgb, alpha) {
  var top = Math.min(t1, t2), bot = Math.max(b1, b2);
  if (bot - top < 0.6) return;
  var g = ctx.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, rgbCss(rgb, alpha));
  g.addColorStop(0.42, rgbCss(rgb, alpha * 0.6));
  g.addColorStop(1, rgbCss(rgb, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x1, t1);
  ctx.lineTo(x2, t2);
  ctx.lineTo(x2, b2);
  ctx.lineTo(x1, b1);
  ctx.closePath();
  ctx.fill();
}

function dot(ctx, x, y, r, fill, ring, hollow) {
  ctx.beginPath();
  ctx.arc(x, y, r + 1.6, 0, TAU);
  ctx.fillStyle = ring;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  if (hollow) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = fill;
    ctx.stroke();
  } else {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/** 画一个带底色的文字气泡，返回气泡矩形 */
function chipText(ctx, cx, cy, text, th, size, W) {
  var font = '600 ' + size + 'px sans-serif';
  ctx.font = font;
  var tw = (ctx.measureText ? ctx.measureText(text).width : text.length * size * 0.6) || 0;
  var w = tw + 14, h = size + 10;
  var x = clamp(cx - w / 2, 2, Math.max(2, num(W, 320) - w - 2));
  var y = cy;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = th.chip;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = th.chipEdge;
  ctx.stroke();
  ctx.fillStyle = th.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
  return { x: x, y: y, w: w, h: h };
}

/**
 * 绘制整张图。
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} model   build() 的返回值
 * @param {number} km      已行进里程（相对起点，km）。传 null/undefined → 全图着色、不画当前位置
 * @param {Object} opt     { theme:'light'|'dark', showCurrent, showPeak, exact }
 * @returns {boolean}
 */
function draw(ctx, model, km, opt) {
  if (!ctx || !model || !model.pts || model.pts.length < 2) return false;
  opt = opt || {};
  var th = palette(opt.theme);
  var W = model.W, H = model.H;

  ctx.clearRect(0, 0, W, H);

  var pts = model.pts;
  /* 注意：null / undefined / "" 都表示「不显示当前位置」。
   * 不能只写 isFinite(Number(km)) —— Number(null) === 0 会被误判成「0km」。 */
  var hasProg = km !== null && km !== undefined && km !== "" &&
    isFinite(Number(km)) && Number(km) >= 0;
  var cur = hasProg ? progressAt(model, km) : null;

  /* ---- 0) 地面阴影：贴着地面的底线，让幕帘「站得住」 ---- */
  ctx.save();
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = th.ground;
  if (ctx.shadowBlur !== undefined) {
    ctx.shadowColor = th.ground;
    ctx.shadowBlur = 8;
  }
  ctx.beginPath();
  for (var i = 0; i < pts.length; i++) {
    if (i) ctx.lineTo(pts[i].x, pts[i].baseY);
    else ctx.moveTo(pts[i].x, pts[i].baseY);
  }
  ctx.stroke();
  ctx.restore();

  /* ---- 1) 幕帘 ---- */
  for (i = 0; i < pts.length - 1; i++) {
    var a = pts[i], b = pts[i + 1];
    var state = !hasProg ? 'walk' : (i < cur.idx ? 'walk' : (i === cur.idx ? 'part' : 'rest'));
    if (state === 'walk') {
      curtain(ctx, a.x, a.topY, a.baseY, b.x, b.topY, b.baseY, colorAt(a.t), th.aWalk);
    } else if (state === 'rest') {
      curtain(ctx, a.x, a.topY, a.baseY, b.x, b.topY, b.baseY, th.restRGB, th.aRest);
    } else {
      curtain(ctx, a.x, a.topY, a.baseY, b.x, b.topY, b.baseY, th.restRGB, th.aRest);
      if (cur.x > a.x + 0.4) {
        curtain(ctx, a.x, a.topY, a.baseY, cur.x, cur.topY, cur.baseY, colorAt(a.t), th.aWalk);
      }
    }
  }

  /* ---- 2) 山脊线（顶边） ---- */
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.6;
  for (i = 0; i < pts.length - 1; i++) {
    var p = pts[i], q = pts[i + 1];
    var walked = !hasProg || i < cur.idx;
    ctx.strokeStyle = walked ? colorCss(p.t, 0.98) : th.restStroke;
    ctx.beginPath();
    ctx.moveTo(p.x, p.topY);
    if (hasProg && i === cur.idx) ctx.lineTo(cur.x, cur.topY);
    else ctx.lineTo(q.x, q.topY);
    ctx.stroke();
  }

  /* ---- 3) 起点 / 终点 ---- */
  dot(ctx, pts[0].x, pts[0].topY, 4.2, '#F59E0B', th.ring);
  dot(ctx, pts[pts.length - 1].x, pts[pts.length - 1].topY, 4.2, '#EF4444', th.ring);

  /* ---- 4) 最高点 ---- */
  if (opt.showPeak !== false && model.eSpan > 0.5) {
    var pk = pts[model.peakIdx];
    ctx.fillStyle = th.peak;
    ctx.font = '600 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('▲ ' + model.peakEle + 'm', clamp(pk.x, 26, W - 26), Math.max(11, pk.topY - 7));
  }

  /* ---- 5) 当前位置 ---- */
  if (hasProg && cur && opt.showCurrent !== false) {
    /* 从山脊垂落到地面的虚线 */
    ctx.save();
    if (ctx.setLineDash) ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = th.curLine;
    ctx.beginPath();
    ctx.moveTo(cur.x, cur.topY);
    ctx.lineTo(cur.x, cur.baseY);
    ctx.stroke();
    ctx.restore();

    /* 光晕 + 绿点 */
    ctx.beginPath();
    ctx.arc(cur.x, cur.topY, 9.5, 0, TAU);
    ctx.fillStyle = th.curGlow;
    ctx.fill();
    dot(ctx, cur.x, cur.topY, 5, '#22C55E', th.ring, opt.exact === false);

    /* 里程 / 海拔气泡 */
    var label = (opt.exact === false ? '≈' : '') + (Math.round(cur.km * 10) / 10) + ' km';
    if (model.eSpan > 0.5) label += ' · ' + Math.round(cur.ele) + 'm';
    var up = (cur.topY - 34) > 2;
    chipText(ctx, cur.x, up ? cur.topY - 30 : cur.topY + 12, label, th, 10.5, W);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  return true;
}

export { RAMP, MAX_SEG, normalize, resample, build, progressAt, colorAt, colorCss, palette, draw };
