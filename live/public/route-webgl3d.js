/*! ZENITH 真 3D 轨迹查看器（原生 WebGL 1.0，零依赖）
 * - 真实三维空间：轨迹按经纬度投影到局部米坐标，海拔作 Z 轴，可自由旋转/缩放。
 * - 交互：鼠标拖动旋转、滚轮缩放、触屏单指旋转、双指缩放、视角重置、里程进度联动、起终点节点。
 * - 数据：routes-tracks.json 的真实 GPX / 官方经纬度+真实海拔，无海拔的坐标明确标注缺失，绝不编造。
 * - 主题：强调色随 html[data-theme]（light 金 #A98242 / dark 荧光柠檬黄 #F0FF24）。
 * - 降级：WebGL 不可用或数据无效时静默隐藏，由 route-track3d.js 的 2D 幕帘继续工作。
 */
(function () {
  'use strict';
  if (window.__zsWebGL3DLoaded) return;
  window.__zsWebGL3DLoaded = true;

  var rid = new URLSearchParams(location.search).get('route');
  var standalone = !rid && new URLSearchParams(location.search).get('track');
  if (standalone && ['app-wutaishan', 'app-jiyuan'].indexOf(standalone) >= 0) rid = standalone;
  if (!rid) return;

  // ---------- 极简矩阵工具（列主序） ----------
  function mIdentity() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  function mMultiply(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  function mPerspective(fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  }
  function mLookAt(eye, center, up) {
    var zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
    var zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
    var xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    var xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
    var yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1,
    ]);
  }

  // ---------- 着色器 ----------
  var VS = 'attribute vec3 aPos;attribute vec3 aColor;uniform mat4 uMVP;varying vec3 vColor;' +
    'void main(){gl_Position=uMVP*vec4(aPos,1.0);vColor=aColor;}';
  var FS = 'precision mediump float;varying vec3 vColor;uniform float uAlpha;' +
    'void main(){gl_FragColor=vec4(vColor,uAlpha);}';

  function compile(gl, type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { gl.deleteShader(s); return null; }
    return s;
  }

  var CSS =
    '#zs-w3d{margin:14px 0 4px;border:1px solid var(--zn-line,#303030);border-radius:14px;overflow:hidden;background:var(--zn-card,#151515)}' +
    '#zs-w3d .zs-w3d-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--zn-line,#303030);flex-wrap:wrap}' +
    '#zs-w3d .zs-w3d-head h2{margin:0;font-size:17px;color:var(--zn-fg,#F5F5F5)}' +
    '#zs-w3d .zs-w3d-badge{font-size:12px;padding:3px 8px;border-radius:6px;background:var(--zn-brand,#F0FF24);color:var(--zn-on-brand,#0A0A0A);font-weight:700}' +
    '#zs-w3d .zs-w3d-reset{margin-left:auto;font-size:13px;padding:6px 12px;border:1px solid var(--zn-line,#303030);border-radius:8px;background:var(--zn-soft,#1D1D1D);color:var(--zn-fg,#F5F5F5);cursor:pointer}' +
    '#zs-w3d .zs-w3d-stage{position:relative;width:100%;height:340px;background:var(--zn-card,#151515);touch-action:none}' +
    '#zs-w3d canvas{display:block;width:100%;height:100%}' +
    '#zs-w3d .zs-w3d-hint{position:absolute;left:12px;bottom:10px;font-size:12px;color:var(--zn-muted,#8A8A8A);pointer-events:none}' +
    '#zs-w3d .zs-w3d-legend{position:absolute;right:12px;top:10px;font-size:12px;color:var(--zn-muted,#8A8A8A);text-align:right;pointer-events:none;line-height:1.7}' +
    '#zs-w3d .zs-w3d-row{display:flex;align-items:center;gap:10px;padding:10px 14px;border-top:1px solid var(--zn-line,#303030);flex-wrap:wrap}' +
    '#zs-w3d .zs-w3d-row input[type=range]{flex:1;min-width:140px;accent-color:var(--zn-brand,#F0FF24)}' +
    '#zs-w3d .zs-w3d-num{font-size:13px;min-width:120px;text-align:right;font-variant-numeric:tabular-nums;color:var(--zn-fg,#F5F5F5)}' +
    '#zs-w3d .zs-w3d-nodata{font-size:12.5px;color:var(--zn-muted,#8A8A8A);padding:12px 14px;line-height:1.7}' +
    '@media(max-width:820px){#zs-w3d .zs-w3d-stage{height:260px}}';
  var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  var host = document.createElement('section');
  host.id = 'zs-w3d';
  host.hidden = true; // 默认隐藏，确认 WebGL+数据可用后再显示

  function mount() {
    var app = document.getElementById('app');
    if (!app || document.getElementById('zs-w3d')) return false;
    // 插到 2D 幕帘卡片之后，二者并存
    var curtain = document.getElementById('zs-track3d');
    if (curtain && curtain.nextSibling) app.insertBefore(host, curtain.nextSibling);
    else app.appendChild(host);
    return true;
  }
  // Atlas 异步渲染会重写 #app.innerHTML 冲掉卡片；持续重挂直到成功。
  var mountTimer = setInterval(function () { mount(); }, 200);
  setTimeout(function () { clearInterval(mountTimer); }, 10000);

  Promise.all([
    fetch('routes-tracks.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }),
  ]).then(function (res) {
    var data = res[0];
    if (!data) return;
    var track = data.tracks.find(function (x) { return x.id === rid; });
    if (!track || !track.points || track.points.length < 2) return;

    // 检测 WebGL 支持
    var probe = document.createElement('canvas');
    var gl = probe.getContext('webgl') || probe.getContext('experimental-webgl');
    if (!gl) return; // 降级：保持隐藏，2D 幕帘继续工作

    var hasEle = track.points.some(function (p) { return typeof p[2] === 'number' && isFinite(p[2]); });
    var pts = track.points;
    var lat0 = pts[0][0], lon0 = pts[0][1];
    var mPerLat = 110574, mPerLon = 111320 * Math.cos(lat0 * Math.PI / 180);
    // 局部米坐标，X=东西，Y=海拔(米)，Z=南北
    var raw = pts.map(function (p) {
      var x = (p[1] - lon0) * mPerLon;
      var z = (p[0] - lat0) * mPerLat;
      var ele = (typeof p[2] === 'number' && isFinite(p[2])) ? p[2] : 0;
      return { x: x, y: ele, z: z, hasEle: (typeof p[2] === 'number' && isFinite(p[2])) };
    });
    var xs = raw.map(function (p) { return p.x; }), zs = raw.map(function (p) { return p.z; });
    var ys = raw.filter(function (p) { return p.hasEle; }).map(function (p) { return p.y; });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
    var minZ = Math.min.apply(null, zs), maxZ = Math.max.apply(null, zs);
    var minY = ys.length ? Math.min.apply(null, ys) : 0, maxY = ys.length ? Math.max.apply(null, ys) : 0;
    var spanX = (maxX - minX) || 1, spanZ = (maxZ - minZ) || 1, spanY = (maxY - minY) || 1;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var scale = 2 / Math.max(spanX, spanZ);
    // 归一化到 [-1,1]，Y 轴按水平跨度同比例缩放（真实高宽比），避免夸张拉伸
    var norm = raw.map(function (p) {
      return {
        x: (p.x - cx) * scale,
        y: hasEle ? (p.y - minY) * scale : 0,
        z: (p.z - cz) * scale,
        hasEle: p.hasEle,
      };
    });
    var baseY = 0;

    host.innerHTML =
      '<div class="zs-w3d-head"><h2>三维轨迹 · 实景地形</h2>' +
      '<span class="zs-w3d-badge">' + (track.source_label || '真实轨迹') + '</span>' +
      (hasEle ? '' : '<span class="zs-w3d-nodata" style="padding:0">该轨迹缺少真实海拔数据，仅显示水平轨迹。</span>') +
      '<button class="zs-w3d-reset" type="button" aria-label="重置三维视角">重置视角</button></div>' +
      '<div class="zs-w3d-stage"><canvas id="zs-w3d-cv" aria-label="可旋转缩放的三维路线轨迹"></canvas>' +
      '<div class="zs-w3d-legend">海拔色带<br>▲ ' + (hasEle ? Math.round(maxY) + ' m' : '缺失') + '<br>▼ ' + (hasEle ? Math.round(minY) + ' m' : '缺失') + '</div>' +
      '<div class="zs-w3d-hint">拖动旋转 · 滚轮缩放 · 双指缩放</div></div>' +
      '<div class="zs-w3d-row"><input type="range" id="zs-w3d-range" min="0" max="1000" value="0" step="1" aria-label="沿三维轨迹里程">' +
      '<span class="zs-w3d-num" id="zs-w3d-num">0.0 / ' + track.km.toFixed(1) + ' km</span></div>';
    host.hidden = false;

    var cv = host.querySelector('#zs-w3d-cv');
    var range = host.querySelector('#zs-w3d-range');
    var num = host.querySelector('#zs-w3d-num');
    var resetBtn = host.querySelector('.zs-w3d-reset');
    var stage = host.querySelector('.zs-w3d-stage');

    var glc = cv.getContext('webgl', { antialias: true, alpha: true }) || cv.getContext('experimental-webgl', { antialias: true, alpha: true });
    if (!glc) { host.hidden = true; return; }

    var vs = compile(glc, glc.VERTEX_SHADER, VS), fs = compile(glc, glc.FRAGMENT_SHADER, FS);
    if (!vs || !fs) { host.hidden = true; return; }
    var prog = glc.createProgram();
    glc.attachShader(prog, vs); glc.attachShader(prog, fs); glc.linkProgram(prog);
    if (!glc.getProgramParameter(prog, glc.LINK_STATUS)) { host.hidden = true; return; }
    glc.useProgram(prog);
    var aPos = glc.getAttribLocation(prog, 'aPos');
    var aColor = glc.getAttribLocation(prog, 'aColor');
    var uMVP = glc.getUniformLocation(prog, 'uMVP');
    var uAlpha = glc.getUniformLocation(prog, 'uAlpha');

    // 颜色：主题强调 + 海拔色带（高=暖金/红 → 低=品牌色），避免绿色系
    function themeColors() {
      var dark = document.documentElement.dataset.theme !== 'light';
      return dark
        ? { hi: [1.0, 0.45, 0.28], mid: [0.94, 1.0, 0.14], lo: [0.94, 1.0, 0.14], grid: [0.18, 0.18, 0.18], done: [0.94, 1.0, 0.14], todo: [0.42, 0.42, 0.42], bg: [0.04, 0.04, 0.04] }
        : { hi: [0.75, 0.35, 0.18], mid: [0.66, 0.51, 0.26], lo: [0.66, 0.51, 0.26], grid: [0.84, 0.84, 0.82], done: [0.66, 0.51, 0.26], todo: [0.72, 0.72, 0.70], bg: [0.95, 0.96, 0.94] };
    }
    function eleColor(t, C) {
      // t: 0(低) → 1(高)
      var a = t < 0.5 ? C.lo : C.mid, b = t < 0.5 ? C.mid : C.hi;
      var k = t < 0.5 ? (t / 0.5) : ((t - 0.5) / 0.5);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    }

    function buildBuffers() {
      var C = themeColors();
      var linePos = [], lineCol = [], curPos = [], curCol = [], gridPos = [], gridCol = [], nodePos = [], nodeCol = [];
      // 地面网格（真实 XZ 平面，Y=baseY）
      var gN = 8, gStep = 2 / gN;
      for (var i = 0; i <= gN; i++) {
        var g = -1 + i * gStep;
        gridPos.push(-1, baseY, g, 1, baseY, g, g, baseY, -1, g, baseY, 1);
        for (var k = 0; k < 4; k++) gridCol.push(C.grid[0], C.grid[1], C.grid[2]);
      }
      // 轨迹线（相邻点连线段）+ 垂帘（轨迹点垂直落到地面）
      var progress = Number(range.value) / 1000;
      var doneCount = Math.floor(progress * (norm.length - 1));
      for (var j = 0; j < norm.length - 1; j++) {
        var p0 = norm[j], p1 = norm[j + 1];
        var t0 = hasEle && spanY ? (p0.y / (spanY * scale)) : 0.5;
        var t1 = hasEle && spanY ? (p1.y / (spanY * scale)) : 0.5;
        var c0 = eleColor(Math.max(0, Math.min(1, t0)), C), c1 = eleColor(Math.max(0, Math.min(1, t1)), C);
        var isDone = j < doneCount;
        var col0 = isDone ? C.done : c0, col1 = isDone ? C.done : c1;
        // 已完成线段用强调色，其余用海拔色带
        linePos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
        lineCol.push(col0[0], col0[1], col0[2], col1[0], col1[1], col1[2]);
        // 垂帘：轨迹点到地面，半透明由 alpha 统一控制
        if (hasEle) {
          curPos.push(p0.x, p0.y, p0.z, p0.x, baseY, p0.z);
          curCol.push(c0[0], c0[1], c0[2], c0[0] * 0.5, c0[1] * 0.5, c0[2] * 0.5);
        }
      }
      // 起点/终点节点（用小四面体近似）
      function marker(idx, color) {
        var p = norm[idx], r = 0.045;
        var v = [[p.x, p.y + r, p.z], [p.x - r, p.y - r, p.z - r], [p.x + r, p.y - r, p.z - r], [p.x, p.y - r, p.z + r]];
        var faces = [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]];
        faces.forEach(function (f) { f.forEach(function (vi) { nodePos.push(v[vi][0], v[vi][1], v[vi][2]); nodeCol.push(color[0], color[1], color[2]); }); });
      }
      marker(0, C.mid); marker(norm.length - 1, C.hi);
      // 当前进度点
      if (norm.length > 1 && doneCount < norm.length) {
        var cp = norm[doneCount];
        marker(doneCount, C.done);
      }

      function buf(arr) { var b = glc.createBuffer(); glc.bindBuffer(glc.ARRAY_BUFFER, b); glc.bufferData(glc.ARRAY_BUFFER, new Float32Array(arr), glc.STATIC_DRAW); return b; }
      return {
        grid: { pos: buf(gridPos), col: buf(gridCol), n: gridPos.length / 3 },
        curtain: { pos: buf(curPos), col: buf(curCol), n: curPos.length / 3 },
        line: { pos: buf(linePos), col: buf(lineCol), n: linePos.length / 3 },
        nodes: { pos: buf(nodePos), col: buf(nodeCol), n: nodePos.length / 3 },
      };
    }

    var buffers = buildBuffers();
    var yaw = -0.6, pitch = 0.42, dist = 3.6;
    var dragging = false, lastX = 0, lastY = 0, pinchDist = 0;
    // 首次布局可能尚未完成，用 rAF + ResizeObserver 确保画布尺寸正确
    requestAnimationFrame(function () { render(); requestAnimationFrame(render); });
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(function () { render(); }).observe(stage);
    }

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.max(1, Math.floor(stage.clientWidth * dpr)), h = Math.max(1, Math.floor(stage.clientHeight * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      glc.viewport(0, 0, w, h);
    }
    function drawObj(obj, mode, alpha) {
      if (!obj.n) return;
      glc.bindBuffer(glc.ARRAY_BUFFER, obj.pos); glc.vertexAttribPointer(aPos, 3, glc.FLOAT, false, 0, 0);
      glc.bindBuffer(glc.ARRAY_BUFFER, obj.col); glc.vertexAttribPointer(aColor, 3, glc.FLOAT, false, 0, 0);
      glc.uniform1f(uAlpha, alpha);
      glc.drawArrays(mode, 0, obj.n);
    }
    function render() {
      resize();
      var C = themeColors();
      glc.clearColor(C.bg[0], C.bg[1], C.bg[2], 1);
      glc.clear(glc.COLOR_BUFFER_BIT | glc.DEPTH_BUFFER_BIT);
      glc.enable(glc.DEPTH_TEST);
      glc.enable(glc.BLEND);
      glc.blendFunc(glc.SRC_ALPHA, glc.ONE_MINUS_SRC_ALPHA);
      glc.enableVertexAttribArray(aPos); glc.enableVertexAttribArray(aColor);
      var aspect = cv.width / cv.height;
      var proj = mPerspective(Math.PI / 4, aspect, 0.1, 100);
      var cy = Math.cos(pitch), sy = Math.sin(pitch);
      var eye = [dist * cy * Math.sin(yaw), dist * sy, dist * cy * Math.cos(yaw)];
      var view = mLookAt(eye, [0, 0, 0], [0, 1, 0]);
      var mvp = mMultiply(proj, view);
      glc.uniformMatrix4fv(uMVP, false, mvp);
      // 半透明先画（地面网格 + 垂帘），再画不透明轨迹线和节点
      drawObj(buffers.grid, glc.LINES, 0.55);
      drawObj(buffers.curtain, glc.TRIANGLES, 0.28);
      drawObj(buffers.line, glc.LINES, 1.0);
      drawObj(buffers.nodes, glc.TRIANGLES, 1.0);
    }

    function rebuild() { buffers = buildBuffers(); render(); }
    render();

    // 交互：拖动旋转
    stage.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') return;
      dragging = true; lastX = e.clientX; lastY = e.clientY; stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', function (e) {
      if (!dragging || e.pointerType === 'touch') return;
      yaw += (e.clientX - lastX) * 0.008;
      pitch = Math.max(-1.3, Math.min(1.3, pitch + (e.clientY - lastY) * 0.008));
      lastX = e.clientX; lastY = e.clientY; render();
    });
    stage.addEventListener('pointerup', function () { dragging = false; });
    stage.addEventListener('pointercancel', function () { dragging = false; });
    // 滚轮缩放
    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      dist = Math.max(1.3, Math.min(9, dist * (1 + Math.sign(e.deltaY) * 0.08)));
      render();
    }, { passive: false });
    // 触屏：单指旋转 + 双指缩放
    var touch = {};
    stage.addEventListener('touchstart', function (e) {
      var ts = e.touches;
      if (ts.length === 1) { touch.x = ts[0].clientX; touch.y = ts[0].clientY; }
      else if (ts.length === 2) {
        pinchDist = Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);
      }
    }, { passive: true });
    stage.addEventListener('touchmove', function (e) {
      var ts = e.touches;
      if (ts.length === 1 && touch.x != null) {
        yaw += (ts[0].clientX - touch.x) * 0.008;
        pitch = Math.max(-1.3, Math.min(1.3, pitch + (ts[0].clientY - touch.y) * 0.008));
        touch.x = ts[0].clientX; touch.y = ts[0].clientY; render();
      } else if (ts.length === 2 && pinchDist) {
        var d = Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);
        dist = Math.max(1.3, Math.min(9, dist * (pinchDist / d)));
        pinchDist = d; render();
      }
    }, { passive: true });
    stage.addEventListener('touchend', function () { touch = {}; pinchDist = 0; }, { passive: true });
    // 重置视角
    resetBtn.addEventListener('click', function () { yaw = -0.6; pitch = 0.42; dist = 3.6; render(); });
    // 里程进度联动
    range.addEventListener('input', function () {
      var u = Number(range.value) / 1000;
      num.textContent = (u * track.km).toFixed(1) + ' / ' + track.km.toFixed(1) + ' km';
      rebuild();
    });
    // 主题切换重绘
    if (typeof MutationObserver === 'function') {
      new MutationObserver(function () { rebuild(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    window.addEventListener('resize', render);

    // 暴露给 Atlas 异步重写 #app 时重新挂载
    window.__zsWebGL3DRemount = function () {
      if (!document.getElementById('zs-w3d')) { mount(); }
    };
  }).catch(function () { /* 静默降级到 2D 幕帘 */ });
})();
