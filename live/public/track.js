// track.js —— ZENITH 商业事件统一追踪（服务端归因 + 本机离线降级）
//
// 目标：把外链点击从「仅存 localStorage」升级为「服务端事件记录」，
//       用于后续商业归因分析（商品/服务访问、渠道、来源、关联路线）。
// 事件类型（event_type）：
//   click        外链点击（默认，兼容旧调用）—— 代表「跳转官方页面」这一动作；
//   detail_view  详情查看 —— 打开商品/服务详情弹窗；
//   impression   曝光 —— 卡片进入视口（每会话每条目仅上报一次）。
// 三者均为站内行为事实，都不等于成交/订单/收入。
// 约束：
//  1. 可匿名：不强制登录；带登录 token 时附加 owner_id。
//  2. 幂等去重：event_id 由客户端 uuid 生成，服务端按主键忽略重复。
//  3. 不冒充成交：仅记录行为事实，不标记为购买/订单/收入。
//  4. 离线降级：服务不可达时写回 localStorage，不丢事件、不报错。
//  5. 隐私：UA 仅传服务端脱敏，前端不额外采集个人信息。

(function () {
  "use strict";
  var ENDPOINT = "/api/click";
  var FALLBACK_KEY = "zenith_event_outbox_v2";
  const historyKey = "zenith_commerce_clicks_v1";
  // Preserve genuine events from the old mixed queue. Never replay display rows.
  try {
    const list=JSON.parse(localStorage.getItem(historyKey)||"[]");
    const events=list.filter(v=>v.event_id && v.ref_id);
    if(events.length){
      const existing=JSON.parse(localStorage.getItem(FALLBACK_KEY)||"[]");
      const merged=new Map([...existing,...events].map(v=>[v.event_id,v]));
      localStorage.setItem(FALLBACK_KEY,JSON.stringify([...merged.values()]));
      localStorage.setItem(historyKey,JSON.stringify(list.filter(v=>!v.event_id)));
    }
  } catch {}
  var SEEN_KEY = "zenith_ev_seen_v1";

  function uuid() {
    if (crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      var v = c === "x" ? r : (r & 3) | 8;
      return v.toString(16);
    });
  }

  function loadSession() {
    try {
      return JSON.parse(
        sessionStorage.getItem("zenith.sync.session." + location.origin + "/api/sync") ||
        localStorage.getItem("zenith.sync.session." + location.origin + "/api/sync") || "null"
      );
    } catch { return null; }
  }

  function fallback(payload) {
    try {
      var list = JSON.parse(localStorage.getItem(FALLBACK_KEY) || "[]");
      list.push(payload);
      if (list.length > 200) list = list.slice(-200);
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(list));
    } catch {}
  }

  function flushFallback() {
    try {
      var list = JSON.parse(localStorage.getItem(FALLBACK_KEY) || "[]");
      if (!list.length) return;
      // 网络恢复后批量重放离线事件（保持幂等，event_id 已生成）。
      return Promise.all(list.map(function (p) { return send(p, true); }));
    } catch {}
  }

  function send(payload, fromFallback) {
    var info = fromFallback ? null : loadSession(); // Replays stay anonymous after account changes.
    var headers = { "Content-Type": "application/json" };
    if (info && info.token) headers.Authorization = "Bearer " + info.token;
    return fetch(ENDPOINT, {
      method: "POST",
      headers: headers,
      body: JSON.stringify(payload),
      cache: "no-store",
      credentials: "omit",
      keepalive:true,
      signal:AbortSignal.timeout(12000),
    }).then(function (res) {
      if (!res.ok) throw Error("HTTP " + res.status);
      if (fromFallback) {
        // 重放成功后从离线队列移除
        try {
          var list = JSON.parse(localStorage.getItem(FALLBACK_KEY) || "[]");
          list = list.filter(function (x) { return x.event_id !== payload.event_id; });
          localStorage.setItem(FALLBACK_KEY, JSON.stringify(list));
        } catch {}
      }
      return true;
    }).catch(function () {
      if (!fromFallback) fallback(payload);
      return false;
    });
  }

  // 曝光去重：同一会话内同一条目只上报一次曝光，避免筛选/重绘造成重复计数。
  function seenOnce(key) {
    try {
      var map = JSON.parse(sessionStorage.getItem(SEEN_KEY) || "{}");
      if (map[key]) return true;
      map[key] = 1;
      sessionStorage.setItem(SEEN_KEY, JSON.stringify(map));
      return false;
    } catch (e) { return false; }
  }

  // 对外主入口：zenithTrack({ kind, ref_id, event_type, source, route_id, channel })
  // kind: 'product' | 'service'
  // event_type: 'click'（缺省）| 'detail_view' | 'impression'
  function zenithTrack(opts) {
    if (!opts || !opts.kind || !opts.ref_id) return Promise.resolve(false);
    var eventType = opts.event_type || "click";
    if (["click", "detail_view", "impression"].indexOf(eventType) < 0) return Promise.resolve(false);
    if (eventType === "impression" && seenOnce(opts.kind + ":" + opts.ref_id)) {
      return Promise.resolve(false);
    }
    var payload = {
      event_id: uuid(),
      kind: opts.kind,
      ref_id: String(opts.ref_id).slice(0, 120),
      event_type: eventType,
    };
    if (opts.source) payload.source = opts.source;
    if (opts.route_id) payload.route_id = String(opts.route_id).slice(0, 90);
    if (opts.channel) payload.channel = String(opts.channel).slice(0, 60);
    return send(payload, false);
  }

  // 暴露到全局（供 shop.html / gear-commerce / destination-services 内联脚本调用）
  window.zenithTrack = zenithTrack;
  window.zenithTrackFlush = flushFallback;

  // 网络恢复时重放离线事件
  if(navigator.onLine) flushFallback();
  window.addEventListener("online", function () { setTimeout(flushFallback, 500); });
})();
