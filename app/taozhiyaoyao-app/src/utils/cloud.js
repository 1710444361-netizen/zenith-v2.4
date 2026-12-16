/* utils/cloud.js —— 微信云开发封装层（全量上云）
 *
 * 架构：云数据库以「单文档」存储共享数据（collection=app_state，doc=main），
 * 解决多设备数据互通与好友跨设备体验；私有数据（会话/通知/收藏/个人装备/行囊/
 * 联系方式开关）仍存本地。云函数仅承担两类云端能力：
 *   1) login           —— wx.login 换 openid（真实身份）
 *   2) securityCheck   —— 内容安全（msgSecCheck 文本 / mediaCheckAsync 图片）
 *
 * 未开通云开发（CLOUD_ENV 为空）或 wx.cloud 不可用时，所有方法自动降级：
 *   - pullShared / pushShared → 不生效（纯本地运行）
 *   - getOpenid → null
 *   - secCheckText/Image → { ok:true, skipped:true }（交由本地敏感词兜底）
 *   - healthCheck → 返回一份「缺哪一步」的清单，供 console 与「我的 → 云同步」使用
 *
 * 数据一致性：采用「内存 DB 为真相源 + 云端全量快照 + 页面 onShow 下拉刷新」，
 * 简单、稳健，满足演示与竞赛规模。生产高并发可平滑升级为分表 + 实时 watch。
 * 删除传播靠 _syncedTeamIds 基线，见 mergeTeams 上方注释。
 */
"use strict";

var C = require("./constants");

var _db = null;
var _openid = null;

/**
 * 「上一次确认存在于云端」的小队 id 集合 —— 删除传播的基线。
 *
 * 为什么需要它：mergeTeams 只做「补齐 + 覆盖」，从不删除。于是
 *   A 设备退出小队 t1（本地删掉）→ 上推（云端无 t1）
 *   B 设备拉取 → 云端没有 t1，但合并不会删 → B 仍显示 t1
 *   B 任何一次上推都会把 t1 推回云端 → t1 复活
 *
 * 有了基线就能区分两种「本地有、云端没有」：
 *   id ∈ 基线  → 云端曾有过，现在没了 = 别人删的 → 本地也要删
 *   id ∉ 基线  → 本地新建还没上推的 → 必须留住
 *
 * 基线只在「成功拉取」或「成功上推」时刷新：
 *   拉取成功 → 基线 = 云端此刻的 id 集合
 *   上推成功 → 基线 = 本地此刻的 id 集合
 * 进程内有效（不落 storage）—— 重启后的第一次拉取不删任何东西，宁可不动手。
 */
var _syncedTeamIds = [];

function teamIds(list) {
  var out = [];
  (list || []).forEach(function (t) { if (t && t.id) out.push(t.id); });
  return out;
}

/* ---------- 先拉后推闸门 ----------
 * 不变量：**本会话第一次上推之前，必须先完成一次拉取。**
 *
 * 为什么必须有这道闸（真实事故路径，不是理论推演）：
 *   设备 A 建了 3 支队伍 → 已上推到云端 app_state/main。
 *   设备 B（新微信号）第一次打开小程序：
 *     app.js → dao.dbLoad()（内含**异步** pullShared，请求还在路上）
 *            → DB.users 为空 → seed.seedDemoData() → 末尾 dao.dbSave()
 *            → pushShared(DB) 立刻执行，此时本地 teams 只有演示数据
 *            → col.doc("main").set() **整份覆盖**，A 的三支队伍当场消失，
 *              而 A 下一次拉取还会看到云端被换成了 B 的数据 —— 双向污染。
 *   pull vs push 是一场纯粹的速度竞赛，而外面这张网慢起来是几百毫秒级的。
 *
 * 加了闸门后：B 的上推排在这次拉取之后执行，DB.teams 已是「云端 + 本地」的并集
 * （mergeTeams 只做合并，本地独有的保留），再写回云端就是安全的增量，不是覆盖。
 *
 * 闸门只挡「本会话第一次」，且无论拉取成功与否都会放行：
 *   - 云端压根没有文档（第一台设备）→ 拉取返回 false → 照旧由 push 创建；
 *   - 人在山里没信号 → 拉取失败，但紧接着的上推也会失败，写不脏云端。
 */
var _pulledOnce = false;
var _firstPullPromise = null;

function afterFirstPull(db) {
  if (!_firstPullPromise) {
    _firstPullPromise = pullShared(db).then(
      function () { _pulledOnce = true; },
      function () { _pulledOnce = true; }   // 拉失败也要放行，否则在点不了自检修不了的地方就永久推不上去
    );
  }
  return _firstPullPromise;
}

/** 仅供 QA 复位这道闸（生产不用） */
function resetFirstPullGate() { _pulledOnce = false; _firstPullPromise = null; }

/* ---------- 上推失败退避 ----------
 * 两种真实场景会让上推连续失败：
 *   ① 环境 ID 填了但集合 app_state 还没建 → 每次 dbSave 打 get 失败 + set 失败两次请求
 *   ② 人在山里没信号（本小程序的核心使用场景）
 * 不管哪种，dbSave 每次都被调用，无退避就是「每存一次刷一屏红字 + 白耗电」。
 * 策略：失败后静音 30s，连续失败翻倍，上限 5 分钟；任何一次成功立刻复位。
 * 解除方式有三条：退避窗口过期、下一次成功、用户点「我的 → 云同步 → 自检」（显式探活）。
 */
var PUSH_MUTE_MIN = 30 * 1000;
var PUSH_MUTE_MAX = 5 * 60 * 1000;
var _pushFailStreak = 0;
var _pushMuteUntil = 0;

/** 是否处于上推静默期（静默期内不发任何请求） */
function pushMuted() { return Date.now() < _pushMuteUntil; }

/** 复位退避（成功或用户显式探活后调用） */
function resetBackoff() { _pushFailStreak = 0; _pushMuteUntil = 0; }

/** 记一次失败并进入下一档静默期 */
function notePushFail(e) {
  _pushFailStreak++;
  var wait = Math.min(PUSH_MUTE_MIN * Math.pow(2, _pushFailStreak - 1), PUSH_MUTE_MAX);
  _pushMuteUntil = Date.now() + wait;
  console.warn("[cloud] 上推失败，" + Math.round(wait / 1000) + "s 内不再重试", (e && e.message) || "");
}

/** 是否已开通云开发 */
function isCloudEnabled() {
  if (typeof wx === "undefined" || !wx.cloud) return false;
  /* App / H5 端：wx.cloud 只是本地适配层（src/wx/cloud.js），未必配了远端端点。
   * 只判 C.CLOUD_ENV —— 那是**小程序**的环境 id，在 App 里同样非空 —— 会把
   * 「纯本地」误判成「已开通」。后果不是报错，而是更糟的那种：
   * pull/pushShared 对着一份 localStorage 快照来回搬，数据永远不出设备，
   * 而 healthCheck 还会报「已填环境但未跑通」，让人去查云函数部署。
   * 所以适配层存在时，以它自己的 endpoint 判据为准。 */
  if (typeof wx.cloud.isRemoteConfigured === "function" && !wx.cloud.isRemoteConfigured()) return false;
  return !!C.CLOUD_ENV;
}

/** 初始化云开发（幂等）。返回是否可用。 */
function init() {
  if (typeof wx === "undefined" || !wx.cloud) return false;
  try {
    if (C.CLOUD_ENV) wx.cloud.init({ env: C.CLOUD_ENV, traceUser: true });
    else wx.cloud.init({ traceUser: true });
    return true;
  } catch (e) {
    console.warn("[cloud] init 失败", e);
    return false;
  }
}

/** 云数据库实例（懒初始化） */
function database() {
  if (!_db && isCloudEnabled()) _db = wx.cloud.database();
  return _db;
}

/** 调云函数；返回 Promise<result|null>。云函数异常时返回 { __err } 便于降级。 */
function callFunction(name, data) {
  return new Promise(function (resolve) {
    if (!isCloudEnabled()) return resolve(null);
    wx.cloud.callFunction({
      name: name,
      data: data || {},
      success: function (res) { resolve(res && res.result); },
      fail: function (err) { resolve({ __err: (err && err.errMsg) || "call failed" }); },
    });
  });
}

/** 获取 openid（走 login 云函数；失败返回 null） */
function getOpenid() {
  if (_openid) return Promise.resolve(_openid);
  return callFunction("login", {}).then(function (r) {
    if (r && r.openid) { _openid = r.openid; return r.openid; }
    return null;
  });
}

/* ---------- 共享数据：公开档案（脱敏） ---------- */

/**
 * 公开档案允许上云的字段白名单。
 *
 * ⚠️ 这是**唯一**定义处：buildProfiles 按下云字段生成，mergeProfiles 按同一份列表回填。
 * 两边各写一遍数组迟早会漂移（少一个字段 = 同步静默丢数据）。
 *
 * 剔除原则：只要云端库的「数据权限」是全体可读（本项目为 {"read":true,"write":true}），
 * 这里放进去的字段就等于**对任何打开小程序的用户公开**，所以要按「愿意印在名片上」来筛：
 *  - ❌ password / 身份证 / 手机号 / 微信 openid —— 从未放进过
 *  - ❌ certNo（急救证书编号）—— 2026-09-11 移出。它既不算匿名也不是沙漠里的"公开资料"，
 *    而且全项目除本文件外无人消费：带上来纯属把证件编号挂在一个 read:true 的库里。
 *    需要展示「是否有证」用 hasFirstAidCert 布尔即可，不需要搬运编号。
 */
var PROFILE_FIELDS = [
  "id", "nickname", "avatar", "avatarImage", "city",
  "verified", "hasFirstAidCert", "climbStylesDone",
];

/** 由用户列表生成公开档案（按 PROFILE_FIELDS 白名单，其余一律不带） */
function buildProfiles(users) {
  var out = {};
  (users || []).forEach(function (u) {
    var rec = {};
    PROFILE_FIELDS.forEach(function (k) {
      var v = u[k];
      rec[k] = (typeof v === "boolean") ? v : (v === undefined ? null : v);
      if (k === "avatar") rec[k] = v || null;
      if (k === "avatarImage" || k === "city") rec[k] = v || "";
      if (k === "climbStylesDone") rec[k] = v || {};
    });
    rec.hasFirstAidCert = !!u.hasFirstAidCert;
    rec.verified = !!u.verified;
    out[u.id] = rec;
  });
  return out;
}

/** 把云端公开档案合并回本地 users（仅补充，不覆盖本地已有敏感字段） */
function mergeProfiles(users, profiles) {
  if (!profiles) return;
  Object.keys(profiles).forEach(function (id) {
    var u = users.find(function (x) { return x.id === id; });
    if (!u) { u = { id: id }; users.push(u); }
    var p = profiles[id] || {};
    PROFILE_FIELDS.forEach(function (k) {
      if (p[k] !== undefined) u[k] = p[k];
    });
  });
}

/* ---------- 共享数据：上推 / 下拉 ---------- */

/** 构建云端文档快照（适配 PURE 版 DB 结构：只有 users/teams） */
function buildDoc(db) {
  return {
    rev: 0,
    updatedAt: new Date().toISOString(),
    teams: (db.teams || []).slice(),
    profiles: buildProfiles(db.users || []),
  };
}

/** 把内存 DB 中的共享部分推到云端（全量覆盖 + rev 自增）。返回 Promise<boolean>。
 *  入口统一走这里 —— 首次调用会被「先拉后推」闸门拦一下，避免新设备覆盖云端，见 afterFirstPull 注释。 */
function pushShared(db) {
  var d = database();
  if (!d) return Promise.resolve(false);
  if (pushMuted()) return Promise.resolve(false);   // 退避中：直接放弃，不发请求
  if (!_pulledOnce) {
    return afterFirstPull(db).then(function () { return doPushShared(db); });
  }
  return doPushShared(db);
}

/** 真正的上推实现（调用前必须已过闸门） */
function doPushShared(db) {
  var d = database();
  if (!d) return Promise.resolve(false);
  var col = d.collection(C.CLOUD_COLLECTION);
  return col.doc(C.CLOUD_DOC_ID).get().then(function (res) {
    var old = (res && res.data) || {};
    var doc = buildDoc(db);
    doc.rev = (old.rev || 0) + 1;
    return col.doc(C.CLOUD_DOC_ID).set({ data: doc });
  }).catch(function () {
    // 文档不存在 → 首次创建
    return col.doc(C.CLOUD_DOC_ID).set({ data: buildDoc(db) });
  }).then(function () {
    /* 上推成功 → 本地此刻的 id 已在云端，刷新删除传播的基线 */
    _syncedTeamIds = teamIds(db && db.teams);
    resetBackoff();
    return true;
  })
  .catch(function (e) { notePushFail(e); return false; });
}

/**
 * 把云端 teams 合并进本地（按 id）。
 * 为什么不整表覆盖：本地可能刚离线建了小队，还没来得及上推；
 * 一覆盖就永久丢失（随后 dbSave 还会把「少一条」的版本推回云端，连云端也没有了）。
 * 规则：id 冲突以云端为准（云端是跨设备真相源，另一台设备的退出/改名要能生效）；
 *       本地独有的小队原样保留，等待下一次 pushShared 上推。
 *
 * @param {Array} localTeams 本地队伍（会被就地修改）
 * @param {Array} remoteTeams 云端队伍
 * @param {string[]} [syncedIds] 上一次同步确认存在于云端的 id；给了才做删除传播
 *                              （不传 = 老行为：只增不删，向后兼容）
 * @returns {boolean} 是否有变化
 */
function mergeTeams(localTeams, remoteTeams, syncedIds) {
  if (!Array.isArray(remoteTeams)) return false;
  if (!Array.isArray(localTeams)) return false;
  var changed = false;

  var remoteById = {};
  remoteTeams.forEach(function (rt) {
    if (rt && rt.id) remoteById[rt.id] = rt;
  });

  /* 删除传播：只对基线内的 id 生效，绝不误删本地新建但还没上推的小队 */
  if (Array.isArray(syncedIds) && syncedIds.length) {
    for (var i = localTeams.length - 1; i >= 0; i--) {
      var lt = localTeams[i];
      if (!lt || !lt.id) continue;
      if (syncedIds.indexOf(lt.id) >= 0 && !remoteById[lt.id]) {
        localTeams.splice(i, 1);
        changed = true;
      }
    }
  }

  Object.keys(remoteById).forEach(function (id) {
    var rt = remoteById[id];
    var j = localTeams.findIndex(function (t) { return t && t.id === id; });
    if (j >= 0) {
      if (JSON.stringify(localTeams[j]) !== JSON.stringify(rt)) changed = true;
      localTeams[j] = rt;
    } else {
      localTeams.push(rt);
      changed = true;
    }
  });
  return changed;
}

/** 从云端拉取共享数据合并进内存 DB。返回 Promise<boolean>（是否拉到数据）。 */
function pullShared(db) {
  var d = database();
  if (!d) return Promise.resolve(false);
  if (!Array.isArray(db.users)) db.users = [];
  if (!Array.isArray(db.teams)) db.teams = [];
  var col = d.collection(C.CLOUD_COLLECTION);
  return col.doc(C.CLOUD_DOC_ID).get().then(function (res) {
    var data = res && res.data;
    if (!data) return false;
    var changed = false;
    if (mergeTeams(db.teams, data.teams, _syncedTeamIds)) changed = true;
    if (data.profiles) { mergeProfiles(db.users, data.profiles); changed = true; }
    /* 拉取成功 → 基线重置为「云端此刻确实有的 id」
     * （本地独有、还没上推的不进基线，免得下次拉取把它们当"被删的"清掉） */
    _syncedTeamIds = teamIds(data.teams);
    /* 读通了说明云端可达，上推没理由还被静默 → 顺手解除退避 */
    resetBackoff();
    return changed;
  }).catch(function (e) {
    console.warn("[cloud] pullShared 失败（云端可能无数据）", e && e.message);
    return false;
  });
}

/* ---------- 内容安全 ---------- */

/** 文本安全检测；返回 Promise<{ok, msg, skipped}> */
function secCheckText(text) {
  return callFunction("securityCheck", { type: "text", content: text }).then(function (r) {
    if (!r) return { ok: true, skipped: true };
    if (r.__err) return { ok: true, skipped: true }; // 云函数异常降级放行
    return { ok: !r.risk, msg: r.risk ? "内容包含违规信息，请修改后重试" : "", skipped: false };
  });
}

/** 图片安全检测（提交媒体异步审核，结果轮询留待生产）；返回 Promise<{ok, msg, skipped}> */
function secCheckImage(filePath) {
  /* 云函数要的是 base64，不是路径 —— 传路径过去它只会返回 skipped，图片检测等于没做 */
  var base64 = "";
  try {
    if (typeof wx !== "undefined" && wx.getFileSystemManager) {
      base64 = wx.getFileSystemManager().readFileSync(filePath, "base64");
    }
  } catch (e) { base64 = ""; }
  if (!base64) return Promise.resolve({ ok: true, skipped: true });
  return callFunction("securityCheck", { type: "image", base64: base64 }).then(function (r) {
    if (!r) return { ok: true, skipped: true };
    if (r.__err) return { ok: true, skipped: true };
    return { ok: !r.risk, msg: r.risk ? "图片包含违规内容，请更换" : "", skipped: false };
  });
}

/* ---------- 云环境自检 ---------- */

/**
 * 把「填了环境 ID 但同步没生效」变成一份可读清单。
 *
 * 上云只有三个外部前置：① 环境 ID 填进 CLOUD_ENV ② 建集合 ③ 部署两个云函数。
 * 任何一项没做，旧实现都只是静默降级成纯本地 —— 看起来像"功能坏了"。
 * 这里逐项探活，把缺哪一步直接说出来。
 *
 * @returns {Promise<{ok:boolean, envConfigured:boolean, env:string, docReadable:boolean,
 *                    docExists:boolean, remoteTeamCount:number, loginOk:boolean, openid:string,
 *                    secCheckOk:boolean, notes:string[]}>}
 */
function healthCheck() {
  /* App / H5 端用的是 src/wx/cloud.js 那个本地适配层（它自己带 isRemoteConfigured 探针）；
   * 小程序端的真 wx.cloud 没有这个探针，所以 remoteConfigured 恒为 true。 */
  var appAdapter = typeof wx !== "undefined" && !!wx.cloud &&
    typeof wx.cloud.isRemoteConfigured === "function";
  var remoteConfigured = appAdapter ? !!wx.cloud.isRemoteConfigured() : true;

  var report = {
    sdk: typeof wx !== "undefined" && !!wx.cloud,
    appAdapter: appAdapter,
    remoteConfigured: remoteConfigured,
    envConfigured: !!C.CLOUD_ENV,
    env: C.CLOUD_ENV || "",
    collection: C.CLOUD_COLLECTION,
    docId: C.CLOUD_DOC_ID,
    docReadable: false,
    docExists: false,
    remoteTeamCount: 0,
    loginOk: false,
    openid: "",
    secCheckOk: false,
    ok: false,
    notes: [],
  };

  if (!report.sdk) {
    report.notes.push("当前环境没有 wx.cloud（基础库过低或不在小程序里跑）");
    return Promise.resolve(report);
  }
  /* 必须在 envConfigured 之前判：App 端的 CLOUD_ENV 是照搬小程序那份、非空，
   * 真正决定能不能连上的是 endpoint。顺序反了就会报「已填环境但未跑通」，
   * 然后引导用户去云开发控制台建集合、部署云函数 —— 在 App 里全是无效动作。 */
  if (appAdapter && !remoteConfigured) {
    report.notes.push("App 版未配置云端端点（src/config.js 的 CFG.cloud.endpoint 为空）→ 数据只存在本机");
    return Promise.resolve(report);
  }
  if (!report.envConfigured) {
    report.notes.push("utils/constants.js 的 CLOUD_ENV 还是空的 → 应用按纯本地运行");
    return Promise.resolve(report);
  }
  var d = database();
  if (!d) {
    report.notes.push("云数据库实例创建失败（cloud.init 可能没执行）");
    return Promise.resolve(report);
  }

  var col = d.collection(C.CLOUD_COLLECTION);
  return col.doc(C.CLOUD_DOC_ID).get().then(function (res) {
    var data = res && res.data;
    report.docReadable = true;
    report.docExists = !!data;
    report.remoteTeamCount = (data && Array.isArray(data.teams)) ? data.teams.length : 0;
    if (!data) report.notes.push("集合里还没有文档：第一次上推会自动创建，正常");
    /* 自检是「显式探活」，读通了就等于用户手动要了一次重试 → 解除上推退避 */
    resetBackoff();
  }).catch(function (e) {
    var code = (e && (e.errCode || e.errcode)) || 0;
    var why = (e && e.errMsg) || (e && e.message) || "未知原因";
    report.notes.push("读文档失败：" + why +
      " —— 检查集合 " + C.CLOUD_COLLECTION + " 是否已建、数据权限是否选「自定义安全规则」→ {\"read\":true,\"write\":true}" +
      (code === -502005
        ? "；-502005 = 集合不存在，去云开发控制台「数据库 → 新建集合」建一个 " + C.CLOUD_COLLECTION + " 即可"
        : ""));
  }).then(function () {
    /* 故意不走 getOpenid()（有缓存）：自检要证明"现在这一刻"云函数是通的 */
    return callFunction("login", {}).then(function (r) {
      report.loginOk = !!(r && r.openid);
      report.openid = (r && r.openid) || "";
      if (!report.loginOk) report.notes.push("login 云函数没通：确认 cloudfunctions/login 已「上传并部署：云端安装依赖」");
    });
  }).then(function () {
    return secCheckText("云同步自检").then(function (r) {
      report.secCheckOk = !!r && r.skipped === false;
      if (!report.secCheckOk) report.notes.push("securityCheck 云函数没通：内容安全会退化为本地敏感词兜底");
    });
  }).then(function () {
    report.ok = report.docReadable && report.loginOk && report.secCheckOk;
    if (report.ok && !report.docExists) report.notes.push("环境已就绪，首次写入即可跑通跨设备同步");
    return report;
  });
}

/** 自检报告 → 给界面用的人话（一行摘要 + 多行明细） */
function healthSummary(report) {
  if (!report) return { label: "检测失败", detail: "" };
  /* App 端的「未开通」和「填了但没跑通」是两回事，要分开说：
   * 前者是离线优先的正常形态，只需要一句实话；后者才是配置出了问题。 */
  if (report.appAdapter && !report.remoteConfigured) {
    return {
      label: "本机存储（未接云端）",
      detail: "App 版按离线优先设计：行程、训练、装备与队伍都存在本机，无网络也能用。\n" +
        "要启用跨设备同步，需在 src/config.js 填入 CFG.cloud.endpoint" +
        "（CloudBase HTTP API 或自建网关），接口形状与小程序端一致。",
    };
  }
  if (!report.envConfigured) {
    return { label: "未开通（纯本地）", detail: "数据只存在本机。填 utils/constants.js 的 CLOUD_ENV 即可启用跨设备同步。" };
  }
  if (report.ok) {
    return {
      label: "已开通 · 同步正常",
      detail: "环境 " + report.env + "\n云函数 login / securityCheck 均可用\n" +
        "云端队伍 " + report.remoteTeamCount + " 个" + (report.docExists ? "" : "（文档尚未创建）"),
    };
  }
  return {
    label: "已填环境但未跑通",
    detail: "环境 " + report.env + "\n\n还缺：\n· " + (report.notes.join("\n· ") || "未知"),
  };
}

module.exports = {
  init: init,
  isCloudEnabled: isCloudEnabled,
  getOpenid: getOpenid,
  callFunction: callFunction,
  pushShared: pushShared,
  pullShared: pullShared,
  healthCheck: healthCheck,
  healthSummary: healthSummary,
  secCheckText: secCheckText,
  secCheckImage: secCheckImage,
  buildProfiles: buildProfiles,
  mergeProfiles: mergeProfiles,
  /* buildDoc / mergeTeams 是纯函数，导出以便 QA 直接锁死合并与脱敏口径 */
  buildDoc: buildDoc,
  mergeTeams: mergeTeams,
  /* 删除传播基线：仅供 QA 断言与排查使用 */
  _teamIds: teamIds,
  _getSyncedIds: function () { return _syncedTeamIds.slice(); },
  _setSyncedIds: function (ids) { _syncedTeamIds = Array.isArray(ids) ? ids.slice() : []; },
  _resetFirstPullGate: resetFirstPullGate,
  /* 上推退避：仅供 QA 断言与排查使用 */
  _pushMuted: pushMuted,
  _resetBackoff: resetBackoff,
};
