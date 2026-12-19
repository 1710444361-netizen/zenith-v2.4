(function () {
  "use strict";

  var SYNC_ENDPOINT = location.origin + "/api/sync";
  var SESSION_KEY = "zenith.sync.session." + location.origin + "/api/sync";
  // 稳定行程 ID 映射：routeId -> { itemId, rev }，保证同一路线反复同步/编辑更新同一记录，不产生重复。
  var TRIP_KEY = "zenith.sync.tripmap." + location.origin;

  function loadTripMap(user) {
    try { return JSON.parse(localStorage.getItem(TRIP_KEY + "." + user) || "{}"); }
    catch { return {}; }
  }
  function persistTripMap(map, user) {
    try { localStorage.setItem(TRIP_KEY + "." + user, JSON.stringify(map)); }
    catch { throw Error("无法保存同步标识，请检查本机存储。"); }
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
      return "网络不可用，尚未确认同步。请联网后重试。";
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
  function show(box) {
    box.querySelector("h3").id = box.id + "-title";
    box.setAttribute("aria-labelledby", box.id + "-title");
    box.style.cssText="padding:0;border:none;background:transparent";
    document.body.appendChild(box);
    box.addEventListener("close", () => box.remove());
    box.showModal();
  }
  function openAuth(onDone) {
    var box = document.createElement("dialog");
    box.id = "zs-auth";
    box.innerHTML =
      '<div style="position:fixed;inset:0;z-index:99;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px">' +
      '<div style="background:#141517;border:1px solid #2a2a2a;border-radius:18px;padding:22px;width:min(360px,100%);color:#f5f5f0;font-family:system-ui,sans-serif">' +
      '<h3 style="margin:0 0 4px;font-size:16px">同步到账号</h3>' +
      '<p style="margin:0 0 14px;font-size:12px;color:#a0a0a0">行程将保存到云端，可在 App 端恢复。</p>' +
      '<label style="display:block;font-size:12px;color:#a0a0a0">邮箱<input id="zs-auth-email" required type="email" autocomplete="email" style="display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:8px 10px;background:#0d0d0d;border:1px solid #2a2a2a;border-radius:8px;color:#f5f5f0;font-size:13px"></label>' +
      '<label style="display:block;font-size:12px;color:#a0a0a0;margin-top:10px">密码（至少 10 位）<input id="zs-auth-pass" type="password" style="display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:8px 10px;background:#0d0d0d;border:1px solid #2a2a2a;border-radius:8px;color:#f5f5f0;font-size:13px"></label>' +
      '<p role="alert" id="zs-auth-msg" style="margin:10px 0 0;font-size:12px;color:#d45b5b;min-height:16px"></p>' +
      '<div style="display:flex;gap:8px;margin-top:14px">' +
      '<button id="zs-auth-login" style="flex:1;padding:9px;background:#f0ff24;color:#08090a;border:0;border-radius:999px;font-weight:700;cursor:pointer;font-size:13px">登录</button>' +
      '<button id="zs-auth-signup" style="flex:1;padding:9px;background:transparent;color:#f5f5f0;border:1px solid #2a2a2a;border-radius:999px;cursor:pointer;font-size:13px">注册</button>' +
      '<button id="zs-auth-close" style="padding:9px 12px;background:transparent;color:#a0a0a0;border:0;cursor:pointer;font-size:13px">取消</button>' +
      '</div></div></div>';
    show(box);
    var msg = document.getElementById("zs-auth-msg");
    function submit(action) {
      if (!box.querySelector("input").reportValidity() || box.inert) return;
      var email = document.getElementById("zs-auth-email").value.trim();
      var pass = document.getElementById("zs-auth-pass").value;
      if (!email || pass.length < 10) { msg.textContent = "请填写邮箱与至少 10 位密码。"; return; }
      box.inert = true;
      import("./client.js").then(function (mod) {
        return mod.request(SYNC_ENDPOINT, { action: action, email: email, password: pass });
      }).then(function (info) {
        if (!box.open) return;
        if (info && info.confirm) { msg.textContent = "请在邮箱确认注册后再登录。"; return; }
        if (!info || !info.token || !info.id) { msg.textContent = "请检查同步服务地址。"; return; }
        persist(info);
        box.close();
        onDone(info);
      }).catch(function (e) { msg.textContent = friendly(e); }).finally(() => box.inert = false);
    }
    box.onkeydown = e => { if(e.key==="Enter" && e.target.tagName==="INPUT") submit("login"); };
    document.getElementById("zs-auth-login").onclick = function () { submit("login"); };
    document.getElementById("zs-auth-signup").onclick = function () { submit("signup"); };
    document.getElementById("zs-auth-close").onclick = function () { box.close(); };
    box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
  }

  async function withAccount(action) {
    const buttons = document.querySelectorAll("#zs-sync-btn,#zs-history-btn");
    if ([...buttons].some(b => b.disabled)) return;
    const info = loadSession();
    if (!info) return openAuth(() => statusMsg("已登录，请再次选择同步或恢复。"));
    buttons.forEach(b => b.disabled = true);
    statusMsg("正在核对账号行程…");
    let c;
    try {
      const mod = await import("./client.js");
      c = mod.createClient(SYNC_ENDPOINT, info);
      await action(c, info.id, mod);
    } catch (err) {
      if (err.status === 401) clear();
      statusMsg(friendly(err));
    } finally {
      buttons.forEach(b => b.disabled = false);
      if (c) await c.close();
    }
  }

  function pushDraft(route) {
    if (!document.getElementById("form").reportValidity()) return;
    const draft = readDraft();
    withAccount(async (c, user, mod) => {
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
      const rid = routeId();
      const run = async () => {
        const map = loadTripMap(user);
        // Retain the ID even when the first response is lost. Reconcile the outbox first.
        const entry = map[rid] || { itemId: mod.uuid(), rev: 0 };
        const id = entry.itemId;
        await c.sync();
        let row = (await c.read())[id];
        const equal = r => r && r.body && !r.conflict && !r.operation &&
          Object.keys(body).every(k => r.body[k] === body[k]);
        if (!equal(row)) {
          if (row?.conflict || row?.operation || (row?.rev || 0) !== entry.rev)
            throw Error("记录已有变化，请先查看云端行程或在同步中心解决冲突。");
          persistTripMap({...map, [rid]:entry}, user);
          await c.save(body, id, String(entry.rev));
          await c.sync();
          row = (await c.read())[id];
        }
        if (!equal(row) || !row.rev) throw Error("未确认写入，请在同步中心核对版本。");
        persistTripMap({...loadTripMap(user), [rid]:{itemId:id,rev:row.rev}}, user);
        if (JSON.stringify(readDraft()) !== JSON.stringify(draft))
          return statusMsg("已同步先前版本，当前修改尚未保存。");
        try {
          localStorage.setItem("trip:" + rid, JSON.stringify(draft));
          document.getElementById("form").dispatchEvent(new Event("trip-saved"));
        } catch { return statusMsg("已同步，但未能保存本机草稿。"); }
        statusMsg("已同步到账号（v" + row.rev + "）。");
      };
      if (navigator.locks) await navigator.locks.request("trip:"+user+":"+rid,run);
      else await run();
    });
  }

  function openHistory(route) {
    withAccount(async (c,user) => {
      await c.sync();
      const rows = Object.values(await c.read());
      const ctx = {trips:rows.filter(r => !r.conflict && !r.operation &&
        r.body?.kind === "行程" && r.body.route === routeId())};
      if (rows.some(r=>r.conflict && r.body?.route===routeId()))
        return statusMsg("存在版本冲突，请先在同步中心处理。");
      statusMsg("");
      if (!ctx.trips.length) { statusMsg("云端暂无该路线的历史行程。"); return; }
      var box = document.createElement("dialog");
      box.id = "zs-history";
      var items = ctx.trips.map(function (t, i) {
        var b = t.body;
        var label = (b.date || "未定日期") + " · " + (b.days || 1) + " 天 · " + (b.people || 1) + " 人" +
          (b.memo ? " · " + b.memo.slice(0, 12) : "");
        return '<button type="button" data-hi="' + i + '" style="display:block;width:100%;text-align:left;padding:10px 12px;margin-top:8px;background:#0d0d0d;border:1px solid #2a2a2a;border-radius:10px;color:#f5f5f0;font-size:13px;cursor:pointer">' +
          esc(label) + '<div style="font-size:12px;color:#a0a0a0;margin-top:2px">云端 v' + t.rev + '</div></button>';
      }).join("");
      box.innerHTML =
        '<div style="position:fixed;inset:0;z-index:99;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px">' +
        '<div style="background:#141517;border:1px solid #2a2a2a;border-radius:18px;padding:22px;width:min(380px,100%);max-height:80vh;overflow:auto;color:#f5f5f0;font-family:system-ui,sans-serif">' +
        '<h3 style="margin:0 0 4px;font-size:16px">云端历史行程</h3>' +
        '<p style="margin:0 0 6px;font-size:12px;color:#a0a0a0">选择一条恢复到当前表单（共 ' + ctx.trips.length + ' 条）。</p>' + items +
        '<button type="button" id="zs-history-close" style="display:block;width:100%;margin-top:12px;padding:9px;background:transparent;color:#a0a0a0;border:0;cursor:pointer;font-size:13px">取消</button>' +
        '</div></div>';
      show(box);
      box.querySelector("#zs-history-close").onclick = function () { box.close(); };
      box.addEventListener("click", function (e) {
        if (e.target === box) { box.close(); return; }
        var btn = e.target.closest("[data-hi]");
        if (!btn) return;
        var t = ctx.trips[Number(btn.getAttribute("data-hi"))];
        restoreTrip(t, user);
        box.close();
      });
    });
  }

  function restoreTrip(t, user) {
    var b = t.body;
    var set = function (id, v) { var el = document.getElementById(id); if (el && v != null) el.value = v; };
    set("date", b.date); set("start", b.start); set("people", b.people);
    set("days", b.days); set("hours", b.hours); set("rest", b.rest); set("memo", b.memo);
    document.getElementById("form").dispatchEvent(new CustomEvent("trip-restore", {detail:b.gear || ""}));
    try { persistTripMap({...loadTripMap(user), [routeId()]:{itemId:t.id,rev:t.rev}}, user); }
    catch(err) { return statusMsg(err.message); }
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
    btn.style.cssText = "padding:9px 14px;background:transparent;color:#f0ff24;border:1px solid #3a3f2a;border-radius:999px;cursor:pointer;font-size:13px";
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
    const link = document.createElement("a");
    link.href = "/sync.html"; link.textContent = "同步中心";
    bar.append(link);
    let dirty = false;
    form.addEventListener("input", () => dirty = true);
    form.addEventListener("trip-restore", () => dirty = true);
    form.addEventListener("trip-saved", () => dirty = false);
    window.addEventListener("beforeunload", e => {
      if (dirty) { e.preventDefault(); e.returnValue = ""; }
    });
  }

  document.addEventListener("trip-ready", event => inject(event.detail));
  const form = document.getElementById("form");
  if (form?.routeRecord) inject(form.routeRecord);
})();
