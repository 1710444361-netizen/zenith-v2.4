// sync-ui.js —— 在 Web 行程草稿页注入「同步到账号」按钮与登录/推送逻辑
//
// 设计：完全不改 atlas-v3.js（避免破坏其压缩/转义代码）。
//       页面加载后轮询 #form，出现后向按钮区插入「同步到账号」按钮。
//       点击后：未登录 → 弹登录/注册框；已登录 → 读表单字段 → push 到同步账号。
//       草稿始终先由 atlas-v3 存本机（原有逻辑不变），同步失败不丢本地数据。

(function () {
  "use strict";

  var SYNC_ENDPOINT = "/api/sync";
  var SESSION_KEY = "zenith.sync.session." + location.origin + "/api/sync";
  // 稳定行程 ID 映射：routeId -> { itemId, rev }，保证同一路线反复同步/编辑更新同一记录，不产生重复。
  var TRIP_KEY = "zenith.sync.tripmap." + location.origin;

  function loadTripMap() {
    try { return JSON.parse(localStorage.getItem(TRIP_KEY) || "{}"); }
    catch { return {}; }
  }
  function persistTripMap(map) {
    try { localStorage.setItem(TRIP_KEY, JSON.stringify(map)); }
    catch { /* 隐私模式忽略 */ }
  }

  // —— 登录态管理（复用 sync-web.js 的会话键约定） ——
  function loadSession() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); }
    catch { return null; }
  }
  function persist(info) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(info));
  }
  function clear() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  function friendly(e) {
    var c = e && e.status;
    if (c === 400) return "信息有误，请核对日期、时长与字段长度。";
    if (c === 401) return "登录失效或账号不可用，请重新登录。";
    if (c === 422) return "路线受限或版本已变化，请复核后编辑。";
    if (c === 503) return "同步服务暂不可用，请稍后重试。";
    if (e && e.name === "AbortError") return "请求超时，请检查网络。";
    if (/failed to fetch|NetworkError|offline/i.test(String((e && e.message) || e)))
      return "网络不可用，本次仅保存到本机。";
    return (e && e.message) || "同步失败，请稍后重试。";
  }

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function routeId() {
    return new URLSearchParams(location.search).get("route") || "";
  }

  // 读取表单当前草稿字段
  function readDraft() {
    var val = function (id) { var el = document.getElementById(id); return el ? el.value : ""; };
    var owned = [];
    document.querySelectorAll('#gear input[type="checkbox"]:checked').forEach(function (c) {
      owned.push(c.value);
    });
    return {
      date: val("date"), start: val("start"), people: val("people"),
      days: val("days"), hours: val("hours"), rest: val("rest"),
      memo: val("memo"), owned: owned,
    };
  }

  // 登录/注册弹窗（轻量，无框架）
  function openAuth(onDone) {
    var box = document.createElement("div");
    box.id = "zs-auth";
    box.innerHTML =
      '<div style="position:fixed;inset:0;z-index:99;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px">' +
      '<div style="background:#141517;border:1px solid #2a2a2a;border-radius:18px;padding:22px;width:min(360px,100%);color:#f5f5f0;font-family:system-ui,sans-serif">' +
      '<h3 style="margin:0 0 4px;font-size:16px">同步到账号</h3>' +
      '<p style="margin:0 0 14px;font-size:12px;color:#a0a0a0">行程将保存到云端，可在 App 端恢复。</p>' +
      '<label style="display:block;font-size:12px;color:#a0a0a0">邮箱<input id="zs-auth-email" type="email" style="display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:8px 10px;background:#0d0d0d;border:1px solid #2a2a2a;border-radius:8px;color:#f5f5f0;font-size:13px"></label>' +
      '<label style="display:block;font-size:12px;color:#a0a0a0;margin-top:10px">密码（至少 10 位）<input id="zs-auth-pass" type="password" style="display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:8px 10px;background:#0d0d0d;border:1px solid #2a2a2a;border-radius:8px;color:#f5f5f0;font-size:13px"></label>' +
      '<p id="zs-auth-msg" style="margin:10px 0 0;font-size:12px;color:#d45b5b;min-height:16px"></p>' +
      '<div style="display:flex;gap:8px;margin-top:14px">' +
      '<button id="zs-auth-login" style="flex:1;padding:9px;background:#f0ff24;color:#08090a;border:0;border-radius:999px;font-weight:700;cursor:pointer;font-size:13px">登录</button>' +
      '<button id="zs-auth-signup" style="flex:1;padding:9px;background:transparent;color:#f5f5f0;border:1px solid #2a2a2a;border-radius:999px;cursor:pointer;font-size:13px">注册</button>' +
      '<button id="zs-auth-close" style="padding:9px 12px;background:transparent;color:#a0a0a0;border:0;cursor:pointer;font-size:13px">取消</button>' +
      '</div></div></div>';
    document.body.appendChild(box);
    var msg = document.getElementById("zs-auth-msg");
    function submit(action) {
      var email = document.getElementById("zs-auth-email").value.trim();
      var pass = document.getElementById("zs-auth-pass").value;
      if (!email || pass.length < 10) { msg.textContent = "请填写邮箱与至少 10 位密码。"; return; }
      import("./client.js").then(function (mod) {
        return mod.request(SYNC_ENDPOINT, { action: action, email: email, password: pass });
      }).then(function (info) {
        if (info && info.confirm) { msg.textContent = "请在邮箱确认注册后再登录。"; return; }
        if (!info || !info.token || !info.id) { msg.textContent = "请检查同步服务地址。"; return; }
        persist(info);
        box.remove();
        onDone(info);
      }).catch(function (e) { msg.textContent = friendly(e); });
    }
    document.getElementById("zs-auth-login").onclick = function () { submit("login"); };
    document.getElementById("zs-auth-signup").onclick = function () { submit("signup"); };
    document.getElementById("zs-auth-close").onclick = function () { box.remove(); };
    box.addEventListener("click", function (e) { if (e.target === box) box.remove(); });
  }

  function pushDraft(route) {
    var draft = readDraft();
    import("./client.js").then(function (mod) {
      var info = loadSession();
      if (!info) throw { needLogin: true };
      var c = mod.createClient(SYNC_ENDPOINT, info);
      var body = {
        kind: "行程",
        title: (route && route.title) || "",
        route: routeId(),
        routeRev: (route && route.rev) || 0,
        date: draft.date, start: draft.start || "08:00",
        days: Number(draft.days) || 1, people: Number(draft.people) || 1,
        hours: Number(draft.hours) || 0, rest: Number(draft.rest) || 0,
        memo: draft.memo, gear: draft.owned.join("、"), gpx: "",
      };
      var rid = routeId();
      var map = loadTripMap();
      var entry = map[rid];
      // 稳定 ID：同一路线复用同一 itemId；编辑走 expected=rev 更新，而非新建。
      var id = entry && entry.itemId ? entry.itemId : mod.uuid();
      var expected = entry && entry.rev != null ? String(entry.rev) : "0";
      // 内容未变时跳过推送，避免无意义版本递增（重复点击同步不应产生重复或空更新）。
      var bodyKey = JSON.stringify(body);
      if (entry && entry.bodyKey === bodyKey && entry.itemId) {
        return { skip: true, rev: entry.rev };
      }
      return c.save(body, id, expected).then(function () { return c.sync(); }).then(function () {
        // 同步成功后回读 rev，更新映射（下次编辑按此版本更新）。
        return c.read().then(function (rows) {
          var row = rows[id];
          var rev = (row && row.rev) || 0;
          map[rid] = { itemId: id, rev: rev, bodyKey: bodyKey };
          persistTripMap(map);
          return { rev: rev };
        });
      });
    }).then(function (res) {
      if (res && res.skip) {
        statusMsg("内容未变化，已是云端最新版本（v" + res.rev + "）。");
        return;
      }
      // 同步成功：同时写回本机草稿，保证刷新后表单不丢（与 atlas-v3 存储键一致）
      try {
        localStorage.setItem("trip:" + routeId(), JSON.stringify(draft));
      } catch (e) { /* 隐私模式忽略 */ }
      statusMsg("已同步到账号（云端 v" + res.rev + "），可在 App 端登录同账号查看。");
    }).catch(function (e) {
      if (e && e.needLogin) { openAuth(function () { statusMsg("已登录，再次点击「同步到账号」即可推送。"); }); }
      else statusMsg(friendly(e));
    });
  }

  // 云端历史恢复：拉取当前账号的全部行程，弹窗选择后回填表单。
  function openHistory(route) {
    import("./client.js").then(function (mod) {
      var info = loadSession();
      if (!info) throw { needLogin: true };
      var c = mod.createClient(SYNC_ENDPOINT, info);
      return c.sync().then(function () { return c.read(); }).then(function (rows) {
        var trips = Object.keys(rows).map(function (k) { return rows[k]; })
          .filter(function (r) { return r.body && r.body.kind === "行程" && r.body.route === routeId(); });
        return { mod: mod, trips: trips };
      });
    }).then(function (ctx) {
      if (!ctx.trips.length) { statusMsg("云端暂无该路线的历史行程。"); return; }
      var box = document.createElement("div");
      box.id = "zs-history";
      var items = ctx.trips.map(function (t, i) {
        var b = t.body;
        var label = (b.date || "未定日期") + " · " + (b.days || 1) + " 天 · " + (b.people || 1) + " 人" +
          (b.memo ? " · " + b.memo.slice(0, 12) : "");
        return '<button type="button" data-hi="' + i + '" style="display:block;width:100%;text-align:left;padding:10px 12px;margin-top:8px;background:#0d0d0d;border:1px solid #2a2a2a;border-radius:10px;color:#f5f5f0;font-size:13px;cursor:pointer">' +
          esc(label) + '<div style="font-size:11px;color:#a0a0a0;margin-top:2px">云端 v' + t.rev + '</div></button>';
      }).join("");
      box.innerHTML =
        '<div style="position:fixed;inset:0;z-index:99;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px">' +
        '<div style="background:#141517;border:1px solid #2a2a2a;border-radius:18px;padding:22px;width:min(380px,100%);max-height:80vh;overflow:auto;color:#f5f5f0;font-family:system-ui,sans-serif">' +
        '<h3 style="margin:0 0 4px;font-size:16px">云端历史行程</h3>' +
        '<p style="margin:0 0 6px;font-size:12px;color:#a0a0a0">选择一条恢复到当前表单（共 ' + ctx.trips.length + ' 条）。</p>' + items +
        '<button type="button" id="zs-history-close" style="display:block;width:100%;margin-top:12px;padding:9px;background:transparent;color:#a0a0a0;border:0;cursor:pointer;font-size:13px">取消</button>' +
        '</div></div>';
      document.body.appendChild(box);
      box.querySelector("#zs-history-close").onclick = function () { box.remove(); };
      box.addEventListener("click", function (e) {
        if (e.target === box) { box.remove(); return; }
        var btn = e.target.closest("[data-hi]");
        if (!btn) return;
        var t = ctx.trips[Number(btn.getAttribute("data-hi"))];
        restoreTrip(t, route);
        box.remove();
      });
    }).catch(function (e) {
      if (e && e.needLogin) { openAuth(function () { statusMsg("已登录，再次点击「云端行程」即可拉取。"); }); }
      else statusMsg(friendly(e));
    });
  }

  // 回填表单并记录稳定 ID 映射（后续编辑更新该记录）。
  function restoreTrip(t, route) {
    var b = t.body;
    var set = function (id, v) { var el = document.getElementById(id); if (el && v != null && v !== "") el.value = v; };
    set("date", b.date); set("start", b.start); set("people", b.people);
    set("days", b.days); set("hours", b.hours); set("rest", b.rest); set("memo", b.memo);
    if (b.gear) {
      var wanted = b.gear.split("、");
      document.querySelectorAll('#gear input[type="checkbox"]').forEach(function (c) {
        c.checked = wanted.indexOf(c.value) >= 0;
      });
    }
    var map = loadTripMap();
    map[routeId()] = { itemId: t.id, rev: t.rev };
    persistTripMap(map);
    statusMsg("已恢复云端行程（v" + t.rev + "），再次同步将更新原记录。");
  }

  function statusMsg(text) {
    var m = document.getElementById("msg");
    if (m) m.textContent = text;
  }

  // 注入按钮
  function inject(route) {
    var form = document.getElementById("form");
    if (!form) return;
    if (document.getElementById("zs-sync-btn")) return;
    var bar = form.querySelector("p.flex");
    if (!bar) return;
    var btn = document.createElement("button");
    btn.id = "zs-sync-btn";
    btn.type = "button";
    btn.textContent = loadSession() ? "同步到账号 ✓" : "同步到账号";
    btn.style.cssText = "padding:9px 14px;background:transparent;color:#defb81;border:1px solid #3a3f2a;border-radius:999px;cursor:pointer;font-size:13px";
    btn.onclick = function () { pushDraft(route); };
    bar.insertBefore(btn, bar.querySelector("#download"));
    // 云端历史恢复入口
    var hist = document.createElement("button");
    hist.id = "zs-history-btn";
    hist.type = "button";
    hist.textContent = "云端行程";
    hist.style.cssText = "padding:9px 14px;background:transparent;color:#a0a0a0;border:1px solid #2a2a2a;border-radius:999px;cursor:pointer;font-size:13px";
    hist.onclick = function () { openHistory(route); };
    bar.insertBefore(hist, bar.querySelector("#download"));
  }

  // 需要路线对象（rev 用于 routeRev 校验）；从 routes-v3.json 拉一次
  function start() {
    var rid = routeId();
    if (!rid) return; // 非行程草稿页
    fetch("routes-v3.json").then(function (r) { return r.json(); }).then(function (d) {
      var route = d.rows.find(function (x) { return x.id === rid; });
      inject(route);
    }).catch(function () { inject(null); });
    // atlas-v3 是同步脚本，表单应已就绪；仍做一次延迟兜底
    setTimeout(function () { var rid2 = routeId(); if (rid2) inject(null); }, 300);
    setTimeout(function () { var rid3 = routeId(); if (rid3) inject(null); }, 1200);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
