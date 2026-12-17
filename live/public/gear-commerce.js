// gear-commerce.js —— 行程草稿页「装备需求 → 真实商品渠道」关联层
//
// 目的：在 atlas-v3.js 算出的装备清单 + 预算三档基础上，为每类装备展示
//       真实商品外链（来自 commerce/catalog.json 官方快照），不虚构价格/库存。
//
// 设计约束（不引入新 bug、不重复开发）：
//  1. 不改 atlas-v3.js 的 O() 规则引擎（装备需求数量与预算金额保持原有可解释规则）。
//  2. 只做「需求 → 渠道」关联：读装备需求类别，映射真实商品，展示官方购买外链。
//  3. 无对应真实商品的品类（如头盔）如实标注，不编造。
//  4. 官方缺货商品如实标注"官方缺货"，仍可跳转查看补货。
//  5. 点击外链记录本机跳转（与 shop.html 同一 localStorage 键），不冒充成交。

(function () {
  "use strict";

  var CLICK_KEY = "zenith_commerce_clicks_v1";

  // 装备需求类别 → 真实商品（catalog id），按预算档位（0经济/1均衡/2专业）
  var GEAR_MAP = {
    "头灯":     { ids: { 0: null, 1: "bd-spot", 2: "bd-spot" } },
    "背包":     { ids: { 0: "dc-pack", 1: "dc-pack", 2: "bd-pack" } },
    "防雨层":   { ids: { 0: "dc-jacket", 1: "dc-jacket", 2: null } },
    "保温层":   { ids: { 0: "dc-jacket", 1: "dc-jacket", 2: null } },
    "睡袋":     { ids: { 0: "dc-bag", 1: "dc-bag", 2: null } },
    "储水容器": { ids: { 0: "dc-flask", 1: "dc-flask", 2: null } },
    "炊具":     { ids: { 0: null, 1: "dc-cook", 2: null } },
    "头盔":     { ids: { 0: null, 1: null, 2: null }, note: "暂无已核实真实商品" },
  };

  var D_TIER = ["经济型", "均衡型", "专业型"];

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n) { return "$" + Number(n).toFixed(2); }
  function cny(n){ return '¥' + Number(n).toFixed(0); }
  function priceCny(p){ return p.price_cny != null ? p.price_cny : Number(p.price) * ((catalogFx && catalogFx.rate) || 6.711881); }
  var catalogFx = null;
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
  function recordClick(p) {
    var list = loadClicks();
    list.push({ id: p.id, name: p.name, kind: "product", from: "gear", at: new Date().toISOString() });
    if (list.length > 200) list = list.slice(-200);
    try { localStorage.setItem(CLICK_KEY, JSON.stringify(list)); } catch {}
    // 服务端归因（可匿名，幂等）：记录商品点击事实，不冒充成交。
    if (window.zenithTrack) {
      window.zenithTrack({ kind: "product", ref_id: p.id, source: "gear", route_id: new URLSearchParams(location.search).get("route") || undefined });
    }
  }

  function renderProductCard(p, gearName, tierLabel, affiliate) {
    var stock = p.in_stock
      ? '<span style="color:#defb81;font-size:11px">官方有货</span>'
      : '<span style="color:#d45b5b;font-size:11px">官方缺货</span>';
    return '<div style="border:1px solid #2a2a2a;border-radius:12px;padding:12px;background:#141517">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">' +
      '<span style="font-size:12px;color:#a0a0a0">装备需求：' + esc(gearName) + ' · ' + esc(tierLabel) + '</span>' + stock + '</div>' +
      '<div style="font-size:14px;margin-top:6px;font-weight:600">' + esc(p.name) + '</div>' +
      '<div style="font-size:12px;color:#a0a0a0;margin-top:2px">' + esc(p.brand) + ' · ' + esc(p.category_label) + '</div>' +
      '<div style="font-size:11.5px;color:#a0a0a0;margin-top:6px;line-height:1.6">推荐说明：' + esc(p.summary_zh || '官方页面摘要缺失') + '</div>' +
      '<div style="font-size:16px;font-weight:700;margin-top:8px">' + cny(priceCny(p)) +
        '<span style="font-size:11px;color:#a0a0a0;margin-left:4px">≈ ' + money(p.price) + ' USD · 折算参考价</span></div>' +
      '<div style="font-size:11px;color:#6f7070;margin-top:6px;line-height:1.7">' +
        '价格来源：' + esc(p.source_label || '品牌官方商城快照') + ' · 核实于 ' + esc(p.updated_at || '—') + '<br>' +
        '联盟关系：' + esc(affiliate) + ' · 跳转 ' + esc(hostOf(p.url)) +
      '</div>' +
      '<a href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer" data-ptrack="' + esc(p.id) +
        '" style="display:inline-block;margin-top:10px;padding:8px 14px;background:#f0ff24;color:#08090a;border-radius:999px;font-size:12px;font-weight:700;text-decoration:none">官方购买 ↗</a>' +
      '</div>';
  }

  function renderEmpty(gearName, note) {
    return '<div style="border:1px dashed #2a2a2a;border-radius:12px;padding:12px;background:transparent">' +
      '<span style="font-size:12px;color:#a0a0a0">' + esc(gearName) + '</span>' +
      '<div style="font-size:12px;color:#6f7070;margin-top:4px">' + esc(note || "暂无已核实真实商品") + '</div></div>';
  }

  function inject(catalog) {
    catalogFx = catalog && catalog.fx;
    var anchor = document.getElementById("prices");
    if (!anchor) return;
    if (document.getElementById("zs-gear-commerce")) return;

    var box = document.createElement("section");
    box.id = "zs-gear-commerce";
    box.innerHTML =
      '<h3 style="margin:22px 0 4px">真实商品渠道</h3>' +
      '<small style="color:#a0a0a0">价格与库存来自品牌官方商城快照（' + esc(catalog.snapshot_at || "") +
      '），下单以官方页面为准。仅跳转导购，ZENITH 不收款。</small>' +
      '<div id="zs-gear-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;margin-top:10px"></div>';

    anchor.parentNode.insertBefore(box, anchor.nextSibling);
    var grid = document.getElementById("zs-gear-grid");
    var products = {};
    (catalog.products || []).forEach(function (p) { products[p.id] = p; });
    var affiliate = affiliateNote(catalog);

    // 曝光事件：卡片链接进入视口时上报（每会话每条目一次，由 track.js 去重）
    var io = null;
    function reportImpression(el) {
      var p = products[el.getAttribute("data-ptrack")];
      if (p && window.zenithTrack) {
        window.zenithTrack({ kind: "product", ref_id: p.id, source: "gear", event_type: "impression",
          route_id: new URLSearchParams(location.search).get("route") || undefined });
      }
    }
    var impAttempts = 0;
    function observeImpressions() {
      // track.js 可能尚未就绪（defer 加载），短暂重试
      if (!window.zenithTrack) { if (impAttempts++ < 10) setTimeout(observeImpressions, 300); return; }
      impAttempts = 0;
      var links = document.querySelectorAll("#zs-gear-grid a[data-ptrack]");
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

    function repaint() {
      var tiers = document.querySelectorAll("#prices details");
      if (!tiers.length) {
        grid.innerHTML = '<div style="grid-column:1/-1;font-size:12px;color:#6f7070">请先填写人数与天数生成装备清单。</div>';
        return;
      }
      // 取当前展开的预算档位索引（无展开则默认经济型 0）
      var tierIdx = 0;
      for (var ti = 0; ti < tiers.length; ti++) {
        if (tiers[ti].open) { tierIdx = ti; break; }
      }
      var html = [];
      Object.keys(GEAR_MAP).forEach(function (gearName) {
        var entry = GEAR_MAP[gearName];
        var pid = entry.ids[tierIdx];
        if (pid && products[pid]) {
          html.push(renderProductCard(products[pid], gearName, D_TIER[tierIdx], affiliate));
        } else {
          html.push(renderEmpty(gearName, entry.note || "该档位暂无对应真实商品"));
        }
      });
      grid.innerHTML = html.join("");
      observeImpressions();
    }

    document.getElementById("prices").addEventListener("toggle", function () { setTimeout(repaint, 0); }, true);
    document.getElementById("prices").addEventListener("click", function () { setTimeout(repaint, 0); });
    document.getElementById("gear").addEventListener("change", repaint);
    box.addEventListener("click", function (e) {
      var a = e.target.closest("[data-ptrack]");
      if (a) { var p = products[a.getAttribute("data-ptrack")]; if (p) recordClick(p); }
    });

    repaint();
  }

  var cachedCatalog = null;
  function load() {
    return fetch("commerce/catalog.json", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw Error("HTTP " + r.status); return r.json(); })
      .then(function (d) { cachedCatalog = d; return d; });
  }

  function start() {
    if (!new URLSearchParams(location.search).get("route")) return;
    load().then(inject).catch(function () {
      var anchor = document.getElementById("prices");
      if (anchor && !document.getElementById("zs-gear-commerce")) {
        var box = document.createElement("section");
        box.id = "zs-gear-commerce";
        box.innerHTML = '<small style="color:#d45b5b">真实商品渠道暂不可用，请稍后重试。</small>';
        anchor.parentNode.insertBefore(box, anchor.nextSibling);
      }
    });
    // 兜底：表单同步渲染，延迟重试
    setTimeout(function () { if (new URLSearchParams(location.search).get("route")) inject(cachedCatalog || { products: [], snapshot_at: "" }); }, 400);
    setTimeout(function () { if (new URLSearchParams(location.search).get("route")) inject(cachedCatalog || { products: [], snapshot_at: "" }); }, 1200);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
