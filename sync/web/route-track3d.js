/*! ZENITH 路线 3D 立体幕帘轨迹（Web 版）
 * 复用 App 版 src/utils/track3d.js 的零依赖纯函数渲染器（route-curtain.js）。
 * 数据来自 routes-tracks.json：香港官方 GPX / 台湾官方经纬度+真实海拔 / 用户真实 GPX。
 * 只渲染真实存在的轨迹；没有轨迹的路线如实显示「暂无可核实的 GPX 轨迹」。
 * 里程滑块为「沿轨迹定位」，不是 GPS 实时位置。
 */
(function () {
  'use strict';
  if (document.getElementById('zs-track3d')) return;
  var rid = new URLSearchParams(location.search).get('route');
  const standalone = !rid && new URLSearchParams(location.search).get("track");
  if(standalone && ["app-wutaishan","app-jiyuan"].includes(standalone)) rid=standalone;
  if (!rid) return; // 仅路线详情页

  var CSS =
    '#zs-track3d{margin:16px 0;padding:14px;border:1px solid var(--zen-line,#2a2a2a);border-radius:14px;background:var(--zen-ink-raised,#1d1d1d)}' +
    '#zs-track3d h2{margin:0 0 4px;font-size:16px}' +
    '#zs-track3d .zs-t3-sub{font-size:11.5px;color:var(--zen-stone,#a0a0a0);margin:0 0 10px;line-height:1.6}' +
    '#zs-track3d canvas{display:block;width:100%;height:210px;border-radius:8px;background:transparent}' +
    '#zs-track3d .zs-t3-row{display:flex;align-items:center;gap:10px;margin-top:8px;flex-wrap:wrap}' +
    '#zs-track3d .zs-t3-row input[type=range]{flex:1;min-width:140px;accent-color:var(--zen-signal,#f0ff24)}' +
    '#zs-track3d .zs-t3-num{font-size:12px;min-width:116px;text-align:right;font-variant-numeric:tabular-nums}' +
    '#zs-track3d .zs-t3-badge{display:inline-block;font-size:10px;padding:2px 7px;border-radius:6px;background:var(--zen-signal,#f0ff24);color:#08090a;font-weight:700;margin-left:6px}' +
    '#zs-track3d .zs-t3-empty{font-size:12.5px;color:var(--zen-stone,#a0a0a0);padding:14px 0}';
  var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  var host = document.createElement('section');
  host.id = 'zs-track3d';
  host.innerHTML = '<h2>立体轨迹 · 3D 幕帘<span class="zs-t3-badge">核对数据中</span></h2>' +
    '<p class="zs-t3-sub">顶边是路线山脊，垂帘颜色随海拔变化（红高→绿低）。拖动滑块沿真实轨迹定位；这是里程推算，不是 GPS 实时位置。</p>' +
    '<div id="zs-t3-canvas-wrap"></div><div id="zs-t3-empty" class="zs-t3-empty" style="display:none">暂无该路线可核实的 GPX 轨迹数据。香港路线来自渔护署官方 GPX；台湾路线为官方步道经纬度 + Open-Meteo 真实海拔；五台山/济源为用户提供的真实 GPX。</div>';

  function mount() {
    var app = document.getElementById('app');
    if (!app || document.getElementById('zs-track3d')) return false;
    if(standalone && host.dataset.trackName && app.querySelector("h1")) app.querySelector("h1").textContent=host.dataset.trackName;
    // 插在「路线依据」section 之后
    var secs = app.querySelectorAll('section');
    var anchor = null;
    for (var i = 0; i < secs.length; i++) {
      if (secs[i].querySelector('h2') && /路线依据/.test(secs[i].querySelector('h2').textContent)) { anchor = secs[i]; break; }
    }
    if (anchor && anchor.nextSibling) app.insertBefore(host, anchor.nextSibling);
    else app.appendChild(host);
    return true;
  }
  if (!mount()) {
    var t = setInterval(function () { if (mount()) clearInterval(t); }, 200);
    setTimeout(function () { clearInterval(t); }, 4000);
  }
  // Atlas 异步渲染会重写 #app.innerHTML，把已插入的卡片冲掉；检测到缺失就重建并重新渲染。
  if (typeof MutationObserver === 'function') {
    new MutationObserver(function () {
      if (!document.getElementById('zs-track3d')) { mount(); if (window.__zs3dRepaint) window.__zs3dRepaint(); }
    }).observe(document.getElementById('app') || document.body, { childList: true, subtree: false });
  }

  Promise.all([
    fetch('routes-tracks.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }),
    import('/route-curtain.js'),
  ]).then(function (res) {
    var data = res[0], R = res[1];
    if (!data) throw new Error('tracks load failed');
    var track = data.tracks.find(t=>t.id===rid);
    host.querySelector(".zs-t3-badge").textContent=track ? track.source_label : "暂无轨迹";
    if (!track || !track.points || track.points.length < 2) {
      host.querySelector('#zs-t3-canvas-wrap').style.display = 'none';
      host.querySelector('#zs-t3-empty').style.display = 'block';
      return;
    }
    if(standalone){
      host.dataset.trackName=track.name;
      const title=document.querySelector('#app h1');
      if(title) title.textContent=track.name;
      document.title=track.name+" · 用户轨迹";
    }
    var wrap = host.querySelector('#zs-t3-canvas-wrap');
    wrap.innerHTML = '<canvas aria-label="采样轨迹海拔变化" id="zs-t3-cv"></canvas>' +
      '<div class="zs-t3-row"><input type="range" id="zs-t3-range" min="0" max="1000" value="0" step="1" aria-label="沿轨迹里程">' +
      '<span class="zs-t3-num" id="zs-t3-num">0.0 / ' + track.km.toFixed(1) + ' km</span></div>';
    var cv = wrap.querySelector('#zs-t3-cv');
    var range = wrap.querySelector('#zs-t3-range');
    var num = wrap.querySelector('#zs-t3-num');
    var model = null;

    // 轨迹原始点 [lat,lon,ele] → 渲染器 {km,ele,x,y}（等距局部米坐标）
    function toRaw() {
      var pts = track.points;
      var lat0 = pts[0][0], lon0 = pts[0][1];
      var mPerLat = 110574, mPerLon = 111320 * Math.cos(lat0 * Math.PI / 180);
      var raw = [], km = 0;
      pts.forEach(function (p, i) {
        if (i > 0) {
          var dLat = (p[0] - pts[i-1][0]) * mPerLat;
          var dLon = (p[1] - pts[i-1][1]) * mPerLon;
          km += Math.sqrt(dLat*dLat + dLon*dLon) / 1000;
        }
        raw.push({ km: km, ele: p[2], x: (p[1]-lon0)*mPerLon, y: (p[0]-lat0)*mPerLat });
      });
      return raw;
    }
    function buildModel() {
      var w = Math.max(280, cv.clientWidth || 600), h = 210;
      var dpr = window.devicePixelRatio || 1;
      cv.width = w * dpr; cv.height = h * dpr;
      var ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
      model = R.build(toRaw(), w, h, {});
      if (!model) throw Error("缺少有效海拔数据");
      return ctx;
    }
    function paint() {
      var ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, cv.width, cv.height);
      var u = Number(range.value) / 1000;
      var kmDone = u * model.axisKm;
      var theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
      R.draw(ctx, model, kmDone, { theme: theme, exact: true, axisKm: model.axisKm });
      num.textContent = (u * track.km).toFixed(1) + ' / ' + track.km.toFixed(1) + ' km';
    }
    function rebuild() { buildModel(); paint(); window.__zs3dRepaint = rebuild; }
    rebuild();
    range.addEventListener('input', paint);
    window.addEventListener('resize', rebuild);
    // 主题切换重绘（system 模式由 zenith-rail.js 的 matchMedia 监听写回 data-theme）
    if (typeof MutationObserver === 'function') {
      new MutationObserver(function () { paint(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
  }).catch(function (e) {
    host.querySelector('#zs-t3-canvas-wrap').style.display = 'none';
    host.querySelector('#zs-t3-empty').style.display = 'block';
    host.querySelector('.zs-t3-badge').textContent='暂不可用';
    host.querySelector('#zs-t3-empty').textContent = '3D 轨迹渲染暂不可用：' + (e && e.message ? e.message : '未知错误');
  });
})();
