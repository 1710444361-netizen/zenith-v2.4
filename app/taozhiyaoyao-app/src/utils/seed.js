/* utils/seed.js —— PURE 自用工具版演示种子数据
 * 仅 1 个本地账号 + 1 个邀请码小队（带 inviteToken）+ 9 件基础装备 + 1 个示例行囊
 * 严格无社交：不含互评/通知/申请/私聊/收藏/出行证明/联系方式公开等 */
"use strict";

var C = require("./constants");
var U = require("./util");
var dao = require("./dao");
var DB = dao.DB;

/* ------------------------------------------------------------------
 * 示例装备模板（9 件，覆盖 8 大类）
 * 抽成模板的原因：装备是按 ownerId 归属的（daoGearItem.listByOwner），
 * 如果 id 和 ownerId 都写死成 u1，那么**任何非 u1 的账号打开装备页都是空的**
 * —— 首启动种子只在「用户列表为空」时才跑，老用户/自己注册过的账号永远吃不到。
 * 现在 seedDemoData 仍用固定 id（多个 QA 拿它当固定夹具，不能动），
 * 按需装载则走 daoGearItem.add 让 dao 生成 id，避免多账号 id 撞车。
 * ---------------------------------------------------------------- */
var GEAR_BLUEPRINTS = [
  /* ---- 背包 / 睡眠系统 ---- */
  { id: "g_pack",     name: "65L 登山背包",        brand: "Osprey",        category: "sleep",       packGroup: "pack",        weightG: 1650, qty: 1, type: "pro",      iconName: "backpack",      note: "重装首选",        volumeMl: 65000 },
  { id: "g_tent",     name: "双人三季帐",          brand: "MSR",           category: "sleep",       packGroup: "pack",        weightG: 2100, qty: 1, type: "pro",      iconName: "tent",          note: "含地钉风绳",      volumeMl: 9000 },
  { id: "g_sleepbag", name: "羽绒睡袋 0℃",        brand: "BlackIce",      category: "sleep",       packGroup: "pack",        weightG: 800,  qty: 1, type: "basic",    iconName: "sleep",         note: "",                volumeMl: 6500 },
  { id: "g_pad",      name: "充气防潮垫 R 值 3.2", brand: "Therm-a-Rest",  category: "sleep",       packGroup: "pack",        weightG: 430,  qty: 1, type: "basic",    iconName: "roll",          note: "",                volumeMl: 3500 },
  /* ---- 衣物（三层穿衣法） ---- */
  { id: "g_shell",    name: "冲锋衣裤（硬壳）",   brand: "Kailas",        category: "clothing",    packGroup: "clothing",    weightG: 480,  qty: 1, type: "pro",      iconName: "jacket",        note: "Gore-Tex 三层",   volumeMl: 3000 },
  { id: "g_fleece",   name: "抓绒中层衣",         brand: "Patagonia",     category: "clothing",    packGroup: "clothing",    weightG: 320,  qty: 1, type: "basic",    iconName: "jacket",        note: "",                volumeMl: 2200 },
  { id: "g_down",     name: "轻量羽绒服 800 蓬",  brand: "Arc'teryx",     category: "clothing",    packGroup: "clothing",    weightG: 310,  qty: 1, type: "advanced",  iconName: "jacket",        note: "静止保暖层",      volumeMl: 1800 },
  { id: "g_socks",    name: "美利奴羊毛袜 ×2",    brand: "Smartwool",     category: "clothing",    packGroup: "clothing",    weightG: 120,  qty: 2, type: "basic",    iconName: "sock",          note: "备用一双",        volumeMl: 600 },
  /* ---- 鞋靴 ---- */
  { id: "g_shoe",     name: "中帮防水登山鞋",     brand: "Scarpa",        category: "footwear",    packGroup: "clothing",    weightG: 850,  qty: 1, type: "pro",      iconName: "boot",          note: "Gore-Tex",        volumeMl: 10000 },
  /* ---- 电子 ---- */
  { id: "g_phone",    name: "手机",                brand: "iPhone",        category: "electronics", packGroup: "electronics", weightG: 200,  qty: 1, type: "basic",    iconName: "phone",         note: "离线地图已下载",  volumeMl: 450 },
  { id: "g_headlamp", name: "头灯 + 备用电池",    brand: "BlackDiamond",  category: "electronics", packGroup: "electronics", weightG: 90,   qty: 1, type: "basic",    iconName: "flashlight",    note: "350 流明",        volumeMl: 350 },
  { id: "g_battery",  name: "10000mAh 充电宝",    brand: "Anker",         category: "electronics", packGroup: "electronics", weightG: 215,  qty: 1, type: "basic",    iconName: "battery",       note: "低温放内袋",      volumeMl: 480 },
  { id: "g_watch",    name: "GPS 户外手表",       brand: "Garmin",        category: "electronics", packGroup: "electronics", weightG: 65,   qty: 1, type: "advanced",  iconName: "compass",       note: "轨迹记录",        volumeMl: 300 },
  /* ---- 配件 / 工具 ---- */
  { id: "g_pole",     name: "铝合金登山杖",       brand: "BlackDiamond",  category: "accessory",   packGroup: "tools",       weightG: 540,  qty: 2, type: "pro",      iconName: "trekking-pole", note: "一对",            volumeMl: 4000 },
  { id: "g_glove",    name: "防风抓绒手套",       brand: "BlackDiamond",  category: "accessory",   packGroup: "tools",       weightG: 95,   qty: 1, type: "basic",    iconName: "glove",         note: "",                volumeMl: 500 },
  { id: "g_knife",    name: "多功能军刀",         brand: "Victorinox",    category: "accessory",   packGroup: "tools",       weightG: 85,   qty: 1, type: "basic",    iconName: "knife",         note: "",                volumeMl: 200 },
  /* ---- 水具 / 补给 ---- */
  { id: "g_water",    name: "水袋 2L",             brand: "Source",        category: "hydration",   packGroup: "supplies",    weightG: 150,  qty: 1, type: "basic",    iconName: "droplet",       note: "",                volumeMl: 2400 },
  { id: "g_bottle",   name: "保温水壶 750ml",     brand: "膳魔师",        category: "hydration",   packGroup: "supplies",    weightG: 380,  qty: 1, type: "basic",    iconName: "bottle",        note: "冬季防冻",        volumeMl: 900 },
  { id: "g_food",     name: "路餐能量补给 ×6",    brand: "康比特",        category: "food",        packGroup: "supplies",    weightG: 480,  qty: 6, type: "basic",    iconName: "food",          note: "能量胶 + 坚果",   volumeMl: 1200 },
  /* ---- 急救 / 卫生 ---- */
  { id: "g_firstaid", name: "个人急救包",          brand: "MUJI",          category: "firstaid",    packGroup: "health",      weightG: 150,  qty: 1, type: "basic",    iconName: "firstaid",      note: "含止血与包扎",    volumeMl: 1200 },
  { id: "g_sunscreen", name: "防晒霜 SPF50+",     brand: "Anessa",        category: "health",      packGroup: "health",      weightG: 60,   qty: 1, type: "basic",    iconName: "bottle",        note: "高原紫外线强",    volumeMl: 150 },
];

/* 示例行囊：两个，体现「一日轻装 vs 两日重装」的打包差异（演示打包策略用） */
var DEMO_PACKS = [
  {
    id: "pk_demo",
    name: "示例行囊 · 一日轻装",
    tripType: "hike_day",
    daysToGo: 1,
    keys: ["g_phone", "g_headlamp", "g_shell", "g_fleece", "g_shoe",
           "g_water", "g_food", "g_pole", "g_glove", "g_firstaid", "g_sunscreen"],
  },
  {
    id: "pk_camp",
    name: "示例行囊 · 两日重装",
    tripType: "hike_camping",
    daysToGo: 2,
    keys: ["g_pack", "g_tent", "g_sleepbag", "g_pad", "g_shell", "g_fleece", "g_down",
           "g_socks", "g_shoe", "g_phone", "g_headlamp", "g_battery", "g_watch",
           "g_pole", "g_glove", "g_knife", "g_water", "g_bottle", "g_food",
           "g_firstaid", "g_sunscreen"],
  },
];

/** 按模板造出属于 ownerId 的装备数组（固定 id，仅供 seedDemoData 用） */
function buildDemoGearItems(ownerId) {
  return GEAR_BLUEPRINTS.map(function (b) {
    var g = Object.assign({}, b);
    g.ownerId = ownerId;
    g.isPublic = false;
    g.volumeAuto = false;      // 标记非自动估算
    g.volumeLabel = "种子预设";
    return g;
  });
}

/** 示例行囊（两个：一日轻装 / 两日重装）。
 *  @param {Object} idMap  blueprint 的 id → 实际装备 id（seedDemoGear 里由 dao 生成，
 *                         不能写死，否则多账号补出来的行囊会引用到别人的装备）
 *  @param {boolean} keepIds 是否保留 pk_demo 这类固定 id（仅 seedDemoData 用；
 *                         按需装载必须留空，交给 dao 生成，避免两个账号撞 id） */
function buildDemoPacks(ownerId, idMap, keepIds) {
  return DEMO_PACKS.map(function (def) {
    var p = {
      name: def.name,
      ownerId: ownerId,
      tripType: def.tripType,
      daysToGo: def.daysToGo,
      items: def.keys.map(function (k) {
        return { gearId: idMap[k], status: "pending", qty: 1 };
      }).filter(function (it) { return !!it.gearId; }),
    };
    if (keepIds) p.id = def.id;
    return p;
  });
}

/** 演示账号（固定 id = u1）。竞赛演示与提审都用这一个账号，
 *  保证「打开就是有内容的那个号」，不会登到空壳账号上去。 */
function buildDemoUser() {
  return {
    id: "u1",
    username: "local",
    password: "123456",
    nickname: "装备手册用户",
    avatar: "🏔️",
    city: "未填写",
    createdAt: U.daysFromNow(-30, 9),
  };
}

/** 邀请码小队（含 inviteToken）：可分享给队友加入 */
function buildDemoTeams(ownerId) {
  return [
    {
      id: "t_local",
      routeName: "我的本地小队",
      activityType: "hike_day",
      leaderId: ownerId,
      members: [ownerId],
      admins: [],
      blacklist: [],
      meetingPoint: "杭州 · 黄龙体育中心东门",
      meetingTime: U.daysFromNow(3, 7, 30),
      status: C.TEAM_STATUS.RECRUITING,
      recruitNum: 4,
      budget: 0,
      description: "邀请码小队示例 · 分享邀请码给熟人即可加入",
      itinerary: "D1 07:30 集合出发\nD1 10:00 抵达开始\nD1 16:00 返回",
      gearList: [],
      roles: (function () { var r = {}; r[ownerId] = ["leader"]; return r; })(),
      proof: {},
      gearStates: {},
      gearClaims: {},
      detail: {},
      minLevel: 0,
      difficulty: "l1",
      segments: [{
        id: "seg_default", name: "默认行程", start: "", end: "",
        distance: 10, ascent: 600, descent: 600, terrain: "dirt", dayIndex: 1,
        water: true, retreat: true, checkpoints: [],
      }],
      legacy: false,
      inviteToken: "iv_LOCAL01",
      createdAt: U.daysFromNow(-2, 20),
    },
  ];
}

function seedDemoData() {
  if (DB.users.length > 0) return; // 已有数据则不重复种入

  var users = [
    buildDemoUser(),
  ];

  /* ---- 邀请码小队（含 inviteToken）：可分享给队友加入 ---- */
  var teams = buildDemoTeams("u1");

  var gearItems = buildDemoGearItems("u1");
  var fixedIds = {};
  gearItems.forEach(function (g) { fixedIds[g.id] = g.id; });
  var gearPacks = buildDemoPacks("u1", fixedIds, true);

  DB.users = users;
  DB.teams = teams.map(function (t) { return dao.ensureTeamShape(t); });
  DB.gearItems = gearItems;
  DB.gearPacks = gearPacks;
  // 只改 userId，不整个替换 session —— session 里还挂着活动态
  // （activityType / supplies / planId 等，见 qa/verify-pure-v2），整体覆盖会丢。
  DB.session = DB.session || {};
  DB.session.userId = "u1"; // 默认登录体验
  dao.dbSave();
  /* ⚠️ 示例行程 / 训练**不在这里种**。
   * 它们存在独立 storage key（personal_plans / trainings），不在 DB 里。
   * 曾经把 seedDemoPlans/seedDemoTrainings 挂在函数末尾，结果 qa/verify-me-notif
   * （断言「5 个行程已种入」）和 qa/verify-supply-edibility（取 planOptions[0] 发布）
   * 的基准被改坏 —— 这两个 QA 都是拿 seedDemoData 当固定夹具用的。
   * 示例内容改由 app.js 首启动单独调 seedDemoContent() 装载。 */
}

/** 示例行程。已经有过行程就不覆盖（用户自己建过就不打扰）。
 *  @returns {number} 新增条数 */
function seedDemoPlans(ownerId) {
  try {
    var plan = require("./plan");
    var list = plan.planList(ownerId);
    if (Array.isArray(list) && list.length) return 0;
    // daysFromNow 的第二个参数 hour 必须传：不传会走 setHours(undefined) → 整个日期变 NaN
    var d = function (n) { return U.daysFromNow(n, 7).slice(0, 10); }; // YYYY-MM-DD
    plan.planCreate({
      name: "示例 · 近郊一日徒步",
      route: "城郊环线（演示数据）",
      activityType: "hike_day",
      difficulty: 3,
      plannedDate: d(3),
      startTime: "07:30",
      notes: "演示行程，可随时删除",
      segments: [
        { name: "上山段", start: "停车场", end: "山脊平台", distance: 6.2, ascent: 520, descent: 40, terrain: "dirt", dayIndex: 1, water: true, retreat: true, checkpoints: [] },
        { name: "下撤段", start: "山脊平台", end: "停车场", distance: 5.8, ascent: 60, descent: 560, terrain: "dirt", dayIndex: 1, water: false, retreat: true, checkpoints: [] },
      ],
    }, ownerId);
    plan.planCreate({
      name: "示例 · 高山两日露营",
      route: "高山营地环线（演示数据）",
      activityType: "hike_camping",
      difficulty: 5,
      plannedDate: d(21),
      startTime: "06:00",
      notes: "演示行程，含露营装备清单",
      segments: [
        { name: "D1 进山", start: "游客中心", end: "营地", distance: 9.4, ascent: 980, descent: 120, terrain: "rock", dayIndex: 1, water: true, retreat: true, checkpoints: [] },
        { name: "D2 冲顶下撤", start: "营地", end: "游客中心", distance: 12.1, ascent: 640, descent: 1500, terrain: "rock", dayIndex: 2, water: true, retreat: true, checkpoints: [] },
      ],
    }, ownerId);
    // 一条「已完成」的行程：让「我的 → 路程记录 → 已完成」栏和累计里程有数据，
    // 否则导师/审核员点进去是空的，看着像功能没做完。
    var done = plan.planCreate({
      name: "示例 · 已完成 · 徽杭古道一日",
      route: "徽杭古道（演示数据 · 已走完）",
      activityType: "hike_day",
      difficulty: 3,
      plannedDate: d(-30),
      startTime: "06:40",
      notes: "演示用已完成行程，撑起「已完成」列表与累计里程",
      segments: [
        { name: "江南第一关", start: "绩溪入口", end: "蓝天凹", distance: 8.6, ascent: 720, descent: 200, terrain: "stone", dayIndex: 1, water: true, retreat: true, checkpoints: [] },
        { name: "蓝天凹-浙基田", start: "蓝天凹", end: "浙基田出口", distance: 7.2, ascent: 180, descent: 640, terrain: "dirt", dayIndex: 1, water: false, retreat: true, checkpoints: [] },
      ],
    }, ownerId);
    if (done && done.ok) {
      try { plan.planMarkStatus(done.plan.id, "done"); } catch (e) {}
    }
    return 3;
  } catch (e) {
    console.warn("[seed] 示例行程创建失败（不影响主流程）", e && e.message);
    return 0;
  }
}

/** 示例装备 + 行囊。只在「该账号一件装备都没有」时补 —— 已有装备绝不覆盖、绝不删除。
 *
 *  为什么要单独有这一块：装备和行囊是按 ownerId 归属的（daoGearItem.listByOwner），
 *  而首启动种子 seedDemoData 只在「用户列表为空」时才跑。真实场景里用户往往
 *  已经注册过/从备份恢复过本地账号，那时 users 非空 → 种子不跑 → **装备页永远空白**，
 *  而行程、训练又因为挂在 seedDemoContent 上能补上，于是看起来像「只有装备没做」。
 *
 *  id 不写死：交给 daoGearItem.add 生成，避免多个账号补出来的装备 id 撞车
 *  （写死成 g_pack 的话，第二个账号补完会和第一个账号的同 id 装备冲突）。
 *
 *  @returns {number} 新增条数 */
function seedDemoGear(ownerId) {
  try {
    if (dao.daoGearItem.listByOwner(ownerId).length) return 0;
    var idMap = {};
    var created = GEAR_BLUEPRINTS.map(function (b) {
      var item = Object.assign({}, b);
      delete item.id;                 // 让 dao 生成，避免多账号撞 id
      item.ownerId = ownerId;
      item.isPublic = false;
      item.volumeAuto = false;
      item.volumeLabel = "种子预设";
      var saved = dao.daoGearItem.add(item);
      idMap[b.id] = saved.id;
      return saved;
    });
    if (dao.daoGearPack.listByOwner(ownerId).length === 0) {
      buildDemoPacks(ownerId, idMap, false).forEach(function (p) {
        dao.daoGearPack.add(p);
      });
    }
    return created.length;
  } catch (e) {
    console.warn("[seed] 示例装备创建失败（不影响主流程）", e && e.message);
    return 0;
  }
}

/** 示例训练计划。同样只在没有任何训练计划时种入。
 *  创建后把前几个 session 标成已完成（带实际完成值），
 *  否则「训练记录」页全是空目标值，看着像没做完。
 *  @returns {number} 新增条数 */
function seedDemoTrainings(ownerId) {
  try {
    var T = require("./training");
    var arr = T.trainingList(ownerId);
    if (Array.isArray(arr) && arr.length) return 0;
    var created = T.trainingCreate({
      name: "示例 · 徒步耐力 8 周",
      goalType: "endurance",
      goalMetric: "连续徒步距离",
      targetValue: 20,
      targetUnit: "km",
      baselineValue: 8,
      weeks: 8,
      targetDate: U.daysFromNow(56, 7).slice(0, 10),
      sessions: [
        { name: "节奏徒步 8km", type: "endurance", week: 1, targetValue: 8, unit: "km" },
        { name: "台阶爬升训练", type: "strength", week: 2, targetValue: 30, unit: "min" },
      ],
    }, ownerId);
    /* 补一组已完成的训练 session：让「已练 x/y」与目标进度有真实数字 */
    try {
      if (created && created.ok !== false && created.training) {
        var tid = created.training.id;
        var done = [
          { name: "周末拉练 · 滨江绿道", type: "endurance", weekIdx: 0, target: { distanceKm: 8 }, actual: { distanceKm: 8.6, durationMin: 96, ascentM: 120, rpe: 6 } },
          { name: "台阶爬升 · 楼梯机", type: "strength", weekIdx: 0, target: { durationMin: 30 }, actual: { durationMin: 34, ascentM: 320, rpe: 7 } },
          { name: "轻负重快走", type: "endurance", weekIdx: 1, target: { distanceKm: 10 }, actual: { distanceKm: 10.4, durationMin: 118, ascentM: 210, rpe: 6 } },
          { name: "核心稳定训练", type: "flexibility", weekIdx: 1, target: { durationMin: 25 }, actual: { durationMin: 25, rpe: 4 } },
        ];
        done.forEach(function (s) {
          var added = T.sessionAdd(tid, s);
          if (added && added.ok !== false && added.training) {
            var last = added.training.sessions[added.training.sessions.length - 1];
            T.sessionComplete(tid, last.id, s.actual);
          }
        });
      }
    } catch (e) { /* 进度补种失败不影响计划本身 */ }
    return 1;
  } catch (e) {
    console.warn("[seed] 示例训练创建失败（不影响主流程）", e && e.message);
    return 0;
  }
}

/* ------------------------------------------------------------------
 * 演示 GPX 轨迹 + 进行中活动（3D/2D 轨迹切换、当前位置、海拔剖面的演示数据）
 * 点集直接按 {km, ele, x, y} 生成（x/y 为相对起点的局部米坐标），
 * 与 GPX 导入（GPX.analyze → sampledPoints）产出的结构完全一致。
 * ---------------------------------------------------------------- */
var DEMO_TRACK_NAME = "青云山环线 · 演示 GPX";

function buildDemoGpxPoints() {
  var N = 320;
  var totalKm = 12.4;
  var pts = [];
  for (var i = 0; i <= N; i++) {
    var f = i / N;
    var km = f * totalKm;
    // 海拔：850m 起伏到约 1830m 的钟形爬升，叠小波动
    var ele = 850 + 980 * Math.pow(Math.sin(Math.PI * f), 1.15) + 25 * Math.sin(f * 40);
    // 平面：近闭环 + 两个半径起伏，看起来像真实山径而不是圆
    var th = f * Math.PI * 2 * 0.92;
    var r = 2100 + 520 * Math.sin(f * Math.PI * 2 * 1.35);
    var x = r * Math.cos(th) + 140 * Math.sin(f * 55);
    var y = r * Math.sin(th) + 140 * Math.cos(f * 47);
    pts.push({ km: Math.round(km * 1000) / 1000, ele: Math.round(ele), x: Math.round(x), y: Math.round(y) });
  }
  return pts;
}

/** 演示用「进行中活动」：只在当前没有任何活动会话时种入 ——
 *  用户真的在走的活动绝不被覆盖。
 *  @returns {number} 新增条数 */
function seedDemoActivitySession() {
  try {
    var existed = null;
    try { existed = wx.getStorageSync("activity_session"); } catch (e) {}
    if (existed && existed.startedAt) return 0; // 有进行中的活动（含用户真实的），不动

    var now = Date.now();
    var pts = buildDemoGpxPoints();
    var totalKm = pts[pts.length - 1].km;
    var doneKm = 5.8; // 走到约一半：3D/2D 的当前位置光标落在半山腰最有演示效果
    var session = {
      activityType: "hike_day",
      name: "青云山环线徒步",
      icon: "boot",
      startedAt: new Date(now - 3 * 3600 * 1000).toISOString(),
      planHours: 6,
      plannedAscentM: 980,
      hot: false,
      bodyWeightKg: 68,
      packKg: 9.8,
      capacityL: 65,
      manualCalib: false,
      segments: [
        { name: "上山段", start: "山门", end: "青云顶", distance: 6.4, ascent: 900, descent: 120, terrain: "dirt", dayIndex: 1, water: true, retreat: true, checkpoints: [] },
        { name: "下撤段", start: "青云顶", end: "山门", distance: 6.0, ascent: 80, descent: 860, terrain: "dirt", dayIndex: 1, water: false, retreat: true, checkpoints: [] },
      ],
      planSpeedKmh: 4.2,
      movingMs: 2 * 3600 * 1000,
      pausedMs: 0,
      paused: false,
      pauseStartedAt: null,
      lastResumeAt: new Date(now - 25 * 60 * 1000).toISOString(),
      doneKmManual: doneKm,
      rates: null,
      intake: { kcal: 420, carbG: 105, waterMl: 600, sodiumMg: 460 },
      supplies: [],
      carries: [],
      planId: null,
      route: DEMO_TRACK_NAME,
      checkpoints: [],
      notes: "演示中的活动：含 GPX 轨迹，用于 3D/2D 切换与当前位置演示",
      difficulty: 3,
      env: { tempC: 22, humidity: 58, altitudeM: 850, terrainKey: "dirt" },
      gpxPoints: pts,
      gpxPointsPlan: pts.slice(),
      trackName: DEMO_TRACK_NAME,
      trackImport: {
        name: DEMO_TRACK_NAME,
        pointCount: pts.length,
        totalKm: totalKm,
        ascentM: 1020,
        descentM: 1040,
        updatedAt: new Date(now - 3 * 3600 * 1000).toISOString(),
      },
    };
    try { wx.setStorageSync("activity_session", session); return 1; } catch (e) { return 0; }
  } catch (e) {
    console.warn("[seed] 演示活动种入失败（不影响主流程）", e && e.message);
    return 0;
  }
}

/** 按需装载示例内容（给已有数据的老用户、以及竞赛/审核演示用）。
 *  补「装备 + 行囊 + 行程 + 训练 + 演示活动(GPX 轨迹)」五块，且**各自为空才补** —— 绝不覆盖或删除现有数据。
 *  @returns {number} 新增条数（0 = 已存在，无需装载） */
function seedDemoContent(ownerId) {
  var uid = ownerId || (DB.session && DB.session.userId) || null;
  if (!uid) return 0;
  return seedDemoGear(uid) + seedDemoPlans(uid) + seedDemoTrainings(uid) + seedDemoActivitySession();
}

/** 这个账号名下有没有任何实质内容？用于判断「是不是一个空壳账号」。
 *  空壳账号（注册了但什么都没建）可以安全地并到演示账号上去。 */
function hasAnyContent(userId) {
  if (!userId) return false;
  if (dao.daoGearItem.listByOwner(userId).length) return true;
  if (dao.daoGearPack.listByOwner(userId).length) return true;
  try { if ((require("./plan").planList(userId) || []).length) return true; } catch (e) {}
  try { if ((require("./training").trainingList(userId) || []).length) return true; } catch (e) {}
  return false;
}

/** 保证「打开即用」：启动后一定有一个当前用户，绝不要求登录/注册。
 *
 *  为什么必须有这一层兜底：6 个页面（toolbox / home / gear / me / team-v3 / plan）
 *  在未登录时会显示「登录 / 注册」「去登录」按钮。而 seedDemoData 只在
 *  **用户列表为空**时才跑，覆盖不到下面两种真实场景：
 *    1. 本地有用户、但 session.userId 为空（清过缓存 / 老版本数据 / 手动退出登录）
 *    2. session.userId 指向一个已不存在的用户（恢复备份、云端合并后 id 变化）
 *  这两种都会让审核员/新用户一打开就满屏登录引导，被判定为「需要登录才能用」。
 *
 *  ⚠️ 默认账号固定优先 u1：云端同步会把别的 openid 的档案合并进 users，
 *  若沿用「取 users[0]」，很容易登到一个空壳账号上（装备页全空）。
 *  当前账号**没有任何内容**时，一律并回演示账号 u1。
 *
 *  @returns {boolean} 是否补救过（true = 做过兜底，调用方可按需提示） */
function ensureSession() {
  var cur = DB.session && DB.session.userId
    ? dao.daoUser.findById(DB.session.userId)
    : null;
  var demo = dao.daoUser.findById("u1");

  // 演示账号存在 → 优先用它（当前账号是空壳时才切换，有内容的账号不夺走）
  if (demo) {
    if (!cur || (cur.id !== "u1" && !hasAnyContent(cur.id))) {
      DB.session = DB.session || {};
      DB.session.userId = "u1";
      dao.dbSave();
      return true;
    }
    return false; // 已登录且名下有自己的内容，不动
  }

  // ⚠️ 这一句不能省：没有演示账号、但当前已正常登录时，必须原样不动。
  // 少了它，会把「已登录」也当成需要补救，返回值与实际行为对不上。
  if (cur) return false;

  if (DB.users.length) {
    // 有本地账号但没有 u1 → 采用第一个，不要求输入密码
    DB.session = DB.session || {};
    DB.session.userId = DB.users[0].id;
    dao.dbSave();
    return true;
  }
  seedDemoData(); // 连账号都没有 → 种入演示数据（内部会设置登录态）
  return true;
}

/** 强制切到演示账号 u1（并补齐示例内容）。给「我的 → 装载示例数据」用：
 *  竞赛演示、给导师看、提审前，都要保证当前就是那个有内容的号。
 *  账号本身不删除，只是把登录态指过去。
 *  @returns {{switched:boolean, added:number}} */
function useDemoAccount() {
  var demo = dao.daoUser.findById("u1");
  var created = false;
  if (!demo) {
    if (DB.users.length === 0) {
      seedDemoData(); // 连账号都没有 → 整套种入（内部已设登录态）
    } else {
      // 已有别的账号：只补建 u1，不动用户原有账号
      DB.users.push(buildDemoUser());
      buildDemoTeams("u1").forEach(function (t) {
        DB.teams.push(dao.ensureTeamShape(t));
      });
    }
    demo = dao.daoUser.findById("u1");
    created = true;
  }
  if (!demo) return { switched: false, added: 0 };

  DB.session = DB.session || {};
  var switched = DB.session.userId !== demo.id;
  DB.session.userId = demo.id;
  var added = seedDemoContent(demo.id);
  dao.dbSave();
  return { switched: switched || created, added: added };
}

module.exports = {
  seedDemoData: seedDemoData,
  ensureSession: ensureSession,
  seedDemoContent: seedDemoContent,
  seedDemoGear: seedDemoGear,
  seedDemoActivitySession: seedDemoActivitySession,
  useDemoAccount: useDemoAccount,
};
