// destination-services.js —— 路线详情页「目的地服务」区块（按区域真实匹配）
//
// 目的：在路线详情页展示目的地服务（营地/住宿/向导/租赁）入口，全部外部官方预订跳转。
//
// 设计约束（不引入新 bug、不虚假关联）：
//  1. 不改 atlas-v3.js 的 J(t) 渲染（零侵入，页面加载后向 #weather 后注入）。
//  2. 服务严格按路线区域匹配（台湾/香港/内地/美国）；未覆盖区域如实标注"暂未接入"，
//     绝不把不匹配的服务硬塞给其它区域路线。
//  3. 全部为外部官方预订跳转，标注来源；不伪造内部预订成功。
//  4. 点击外链记录本机跳转，不冒充成交。

(function () {
  "use strict";

  var CLICK_KEY = "zenith_commerce_clicks_v1";

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function hostOf(u) {
    try { return new URL(u, location.origin).host; } catch (e) { return "官方页面"; }
  }
  // 联盟关系披露：数据来自 catalog.affiliate_status（当前 0 接入，不虚构佣金）
  function affiliateNote(catalog) {
    var a = catalog && catalog.affiliate_status;
    return a && a.connected ? "已接入联盟计划（以联盟披露为准）" : "未接入联盟（官方普通外链，无佣金）";
  }

  function loadClicks() {
    try { return JSON.parse(localStorage.getItem(CLICK_KEY) || "[]"); }
    catch { return []; }
  }
  function recordClick(s) {
    var list = loadClicks();
    list.push({ id: s.id, name: s.name, kind: "service", from: "destination", at: new Date().toISOString() });
    if (list.length > 200) list = list.slice(-200);
    try { localStorage.setItem(CLICK_KEY, JSON.stringify(list)); } catch {}
    // 服务端归因（可匿名，幂等）：记录服务点击事实，不冒充预订/成交。
    if (window.zenithTrack) {
      window.zenithTrack({ kind: "service", ref_id: s.id, source: "destination", route_id: new URLSearchParams(location.search).get("route") || undefined });
    }
  }

  function serviceCard(s, affiliate) {
    var photo = s.image
      ? '<img src="' + esc(s.image) + '" alt="' + esc(s.name) + '" loading="lazy" style="width:100%;height:120px;object-fit:cover;border-radius:8px;margin-bottom:10px;display:block;background:#0f1011">'
      : '';
    return '<div style="border:1px solid #2a2a2a;border-radius:12px;padding:12px;background:#141517">' + photo +
      '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">' +
      '<span style="font-size:11px;letter-spacing:.08em;color:#a0a0a0;text-transform:uppercase">' + esc(s.service_type) + '</span>' +
      '<span style="font-size:11px;color:#defb81">' + esc((s.provenance || 'UNKNOWN') + ' · 官方外链') + '</span></div>' +
      '<div style="font-size:14px;margin-top:6px;font-weight:600">' + esc(s.name) + '</div>' +
      (s.name_zh ? '<div style="font-size:12px;color:#a0a0a0;margin-top:2px">' + esc(s.name_zh) + '</div>' : '') +
      '<div style="font-size:12px;color:#a0a0a0;margin-top:4px;line-height:1.6">' + esc(s.summary_zh) + '</div>' +
      '<div style="font-size:12px;color:#d8d8d0;margin-top:8px">' + esc(s.price_range_cny || s.price_range) + '</div>' +
      '<div style="font-size:11px;color:#6f7070;margin-top:6px;line-height:1.6">跳转 ' + esc(hostOf(s.url)) + ' · ' + esc(affiliate) + '</div>' +
      '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer" data-strack="' + esc(s.id) +
        '" style="display:inline-block;margin-top:10px;padding:8px 14px;background:#f0ff24;color:#08090a;border-radius:999px;font-size:12px;font-weight:700;text-decoration:none">官方预订 / 查询 ↗</a>' +
      '</div>';
  }

  function inject(catalog, route) {
    var anchor = document.getElementById("weather");
    if (!anchor) return;
    if (document.getElementById("zs-dest-services")) return;

    var box = document.createElement("section");
    box.id = "zs-dest-services";
    var services = catalog.services || [];

    // 区域匹配：按路线 region 精确匹配 catalog 中 service.region，绝不跨区硬塞。
    var rawRegion = route && route.region ? route.region : "";
    var REGION_FIX = { "台湾": "中国台湾", "香港": "中国香港", "内地": "中国内地" };
    var region = REGION_FIX[rawRegion] || rawRegion;
    var matched = services.filter(function (s) { return s.region === region; });

    if (!matched.length) {
      var regions = [];
      services.forEach(function (s) { if (s.region && regions.indexOf(s.region) < 0) regions.push(s.region); });
      box.innerHTML =
        '<h2>目的地服务</h2>' +
        '<p style="color:#a0a0a0;font-size:12.5px;line-height:1.8">该区域暂未接入已核实的官方目的地服务。' +
        '当前服务目录覆盖：' + esc(regions.join("、")) + '，均为官方平台外部预订。</p>';
      anchor.parentNode.insertBefore(box, anchor.nextSibling);
      return;
    }

    box.innerHTML =
      '<h2>目的地服务</h2>' +
      '<p style="color:#a0a0a0;font-size:12.5px;line-height:1.8">以下为「' + esc(region) + '」区域官方平台服务（' +
      esc(catalog.snapshot_at) + ' 快照），预订与实时状态以官方页面为准；卡片标注 <strong style="color:#defb81">REAL · 官方外链</strong> 表示来源为官方页面。</p>' +
      '<div id="zs-dest-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin-top:12px">' +
      matched.map(function (s) { return serviceCard(s, affiliateNote(catalog)); }).join('') + '</div>';

    const browse=document.createElement("a");
    browse.textContent="筛选服务与查看位置 →";
    browse.href="/shop.html?"+new URLSearchParams({tab:"services",region,route:route.id,
      origin:document.getElementById("trip")?"plan":"routes",list:new URLSearchParams(location.search).get("list")||""});
    box.querySelector("h2").after(browse);
    if(route.point){
      const [lat,lon]=route.point;
      const links=document.createElement("p");
      links.textContent="参考点周边地图（外部查询） ";
      for(const [label,query] of [["住宿","hotel"],["餐饮","restaurant"],["交通","bus station"]]){
        const a=document.createElement("a");
        a.href="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(query+" near "+lat+","+lon);
        a.textContent=label+" ↗　"; a.target="_blank"; a.rel="noopener noreferrer";
        links.append(a);
      }
      browse.after(links);
    }
    anchor.parentNode.insertBefore(box, anchor.nextSibling);

    // 曝光事件：服务链接进入视口时上报（每会话每条目一次，由 track.js 去重）
    var io = null;
    function reportImpression(el) {
      var sid = el.getAttribute("data-strack");
      var s = matched.filter(function (x) { return x.id === sid; })[0];
      if (s && window.zenithTrack) {
        window.zenithTrack({ kind: "service", ref_id: s.id, source: "destination", event_type: "impression",
          route_id: new URLSearchParams(location.search).get("route") || undefined });
      }
    }
    var impAttempts = 0;
    function observeImpressions() {
      // track.js 可能尚未就绪（defer 加载），短暂重试
      if (!window.zenithTrack) { if (impAttempts++ < 10) setTimeout(observeImpressions, 300); return; }
      impAttempts = 0;
      var links = document.querySelectorAll("#zs-dest-grid a[data-strack]");
      if (!links.length) return;
      if (typeof IntersectionObserver !== "function") { Array.prototype.forEach.call(links, reportImpression); return; }
      if (!io) {
        io = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (en.isIntersecting) { io.unobserve(en.target); reportImpression(en.target); }
          });
        }, { rootMargin: "0px 0px -10% 0px" });
      }
      Array.prototype.forEach.call(links, function (l) { io.observe(l); });
    }
    observeImpressions();

    box.addEventListener("click", function (e) {
      var a = e.target.closest("[data-strack]");
      if (a) {
        var s = matched.filter(function (x) { return x.id === a.getAttribute("data-strack"); })[0];
        if (s) recordClick(s);
      }
    });
  }

  function start(route) {
      fetch("commerce/catalog.json", { cache: "no-store" })
        .then(function (r) { if (!r.ok) throw Error("HTTP " + r.status); return r.json(); })
        .then(function (c) { inject(c, route); })
        .catch(function () {
          var anchor = document.getElementById("weather");
          if (anchor && !document.getElementById("zs-dest-services")) {
            var box = document.createElement("section");
            box.id = "zs-dest-services";
            box.innerHTML = '<h2>目的地服务</h2><p style="color:#d45b5b;font-size:12.5px">服务目录暂不可用，请稍后重试。</p>';
            anchor.parentNode.insertBefore(box, anchor.nextSibling);
          }
        });
  }
  const app=document.getElementById("app");
  if(app?.routeRecord) start(app.routeRecord);
  else document.addEventListener("route-ready",e=>start(e.detail),{once:true});
})();
