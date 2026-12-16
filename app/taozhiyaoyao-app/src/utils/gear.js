/* ============================================================================
 * utils/gear.js —— 装备管理系统业务层（装备大类）
 * 个人装备库 + 行囊（行程装备清单）。所有持久化经 dao.daoGearItem / dao.daoGearPack。
 * 页面层只消费本模块；本模块只依赖 constants / util / dao。
 * ========================================================================== */
"use strict";

var C = require("./constants");
var U = require("./util");
var dao = require("./dao");
var EM = require("./emoji-map");

/**
 * 兼容旧数据：装备的图标字段历史上存过 emoji，现在统一存 iconName。
 * 读到旧值时经映射表转换，转换失败则用分类图标兜底。
 */
function iconOf(v, fallback) {
  return EM.toIcon(v) || fallback || "backpack";
}

/** 渲染用的 emoji：界面上显示 emoji，库里仍然存 iconName。
 *  曾改成线性图标，结果小尺寸下帐篷/睡袋/急救包几乎分辨不出来 —— 按用户反馈改回 emoji。 */
function emojiOf(iconName) {
  return EM.toEmoji(iconName);
}

/* ---------- 配置查找 ---------- */
function categoryOf(key) {
  return C.GEAR_CATEGORIES.find(function (c) { return c.key === key; }) || { key: key, name: key, icon: "backpack" };
}
function packGroupOf(key) {
  return C.PACK_GROUPS.find(function (p) { return p.key === key; }) || { key: key, name: key, color: "#5C6270" };
}
function typeOf(key) {
  return C.GEAR_TYPES.find(function (t) { return t.key === key; }) || { key: key, name: key };
}
function statusOf(key) {
  return C.PACK_ITEM_STATUS.find(function (s) { return s.key === key; }) || { key: key, name: key, color: "#9AA0AA" };
}

/* ---------- 装备库：分类计数（图1 分类 tab 徽标） ---------- */
function categoriesCount(list) {
  return C.GEAR_CATEGORIES.map(function (cat) {
    return {
      key: cat.key,
      name: cat.name,
      icon: cat.icon,
      count: list.filter(function (g) { return g.category === cat.key; }).length,
    };
  });
}

/** 装备卡片视图（缩略图图标 + 品牌 + 名称 + 克重 + 数量徽标） */
function gearCard(g) {
  var cat = categoryOf(g.category);
  return {
    id: g.id,
    name: g.name,
    brand: g.brand || "",
    iconName: iconOf(g.iconName || g.emoji, cat.icon),
    iconEmoji: emojiOf(iconOf(g.iconName || g.emoji, cat.icon)),
    weightG: g.weightG || 0,
    qty: g.qty || 1,
    categoryKey: g.category,
    categoryName: cat.name,
    categoryIcon: cat.icon,
    typeName: typeOf(g.type).name,
    isPublic: !!g.isPublic,
  };
}

/** 装备详情视图 */
function gearDetail(g) {
  return Object.assign(gearCard(g), {
    packGroupKey: g.packGroup || "tools",
    packGroupName: packGroupOf(g.packGroup).name,
    note: g.note || "",
    createdAt: g.createdAt || "",
  });
}

/* ---------- 行囊：进度 / 统计 / 重量 / 环形图 ---------- */

/** 清点进度（0-100，图2「清单进度 5%」、图3「清点 0%」） */
function packProgress(pack) {
  if (!pack || !pack.items.length) return 0;
  var done = pack.items.filter(function (it) { return it.status === "packed"; }).length;
  return Math.round(done / pack.items.length * 100);
}

/** 行囊状态统计（图2「已打包 1 / 待处理 19」） */
function packStats(pack) {
  var s = { packed: 0, pending: 0, buy_local: 0, arranged: 0, missing: 0, total: 0 };
  if (!pack) return s;
  pack.items.forEach(function (it) {
    s.total++;
    if (it.status === "packed") s.packed++;
    else if (it.status === "buy_local") s.buy_local++;
    else if (it.status === "arranged") s.arranged++;
    else if (it.status === "missing") s.missing++;
    else s.pending++;
  });
  return s;
}

/** 行囊总背负重量（克） */
function packTotalWeightG(pack) {
  if (!pack) return 0;
  return pack.items.reduce(function (sum, it) {
    var g = dao.daoGearItem.findById(it.gearId);
    return sum + (g ? g.weightG * (it.qty || 1) : 0);
  }, 0);
}

/** 行囊环形图分类占比（图5：背包系统/电子设备/工具与配件/服装系统/卫生与急救…） */
function packGroupWeight(pack) {
  var groups = {};
  pack.items.forEach(function (it) {
    var g = dao.daoGearItem.findById(it.gearId);
    if (!g) return;
    var key = g.packGroup || "tools";
    groups[key] = (groups[key] || 0) + g.weightG * (it.qty || 1);
  });
  var total = Object.keys(groups).reduce(function (s, k) { return s + groups[k]; }, 0);
  return C.PACK_GROUPS
    .filter(function (pg) { return groups[pg.key]; })
    .map(function (pg) {
      var w = groups[pg.key];
      return {
        key: pg.key,
        name: pg.name,
        color: pg.color,
        weightG: w,
        weightKg: (w / 1000).toFixed(2),
        percent: total ? Math.round(w / total * 100) : 0,
      };
    })
    .sort(function (a, b) { return b.weightG - a.weightG; });
}

/** 行囊清单视图：按包内分组聚合成组（图2/图5 分组清单） */
function packGroupedItems(pack) {
  var order = C.PACK_GROUPS.map(function (p) { return p.key; });
  var groups = [];
  var byKey = {};
  pack.items.forEach(function (it) {
    var g = dao.daoGearItem.findById(it.gearId);
    if (!g) return;
    var key = g.packGroup || "tools";
    if (!byKey[key]) {
      byKey[key] = {
        key: key,
        name: packGroupOf(key).name,
        color: packGroupOf(key).color,
        items: [],
        weightG: 0,
      };
      groups.push(byKey[key]);
    }
    var st = statusOf(it.status);
    byKey[key].items.push({
      gearId: it.gearId,
      name: g.name,
      brand: g.brand || "",
      iconName: iconOf(g.iconName || g.emoji, categoryOf(g.category).icon),
      iconEmoji: emojiOf(iconOf(g.iconName || g.emoji, categoryOf(g.category).icon)),
      weightG: g.weightG,
      qty: it.qty || 1,
      status: it.status,
      statusName: st.name,
      statusColor: st.color,
      checked: it.status === "packed",
    });
    byKey[key].weightG += g.weightG * (it.qty || 1);
  });
  // 按 PACK_GROUPS 顺序排序，其余排在后面
  groups.sort(function (a, b) {
    var ia = order.indexOf(a.key); var ib = order.indexOf(b.key);
    if (ia < 0) ia = 999; if (ib < 0) ib = 999;
    return ia - ib;
  });
  groups.forEach(function (gr) {
    gr.weightKg = (gr.weightG / 1000).toFixed(2);
    gr.items.sort(function (a, b) { return b.weightG - a.weightG; });
  });
  return groups;
}

/** 行囊卡片视图（图3：行程名 + 背负重量 + 总项数 + 清点进度 + 清点按钮 + 时间戳） */
function packCard(p) {
  return {
    id: p.id,
    name: p.name,
    tripTypeName: U.activityOf(p.tripType).name,
    totalWeightKg: (packTotalWeightG(p) / 1000).toFixed(2),
    itemCount: p.items.length,
    progress: packProgress(p),
    daysToGo: p.daysToGo != null ? p.daysToGo : null,
    relativeTime: U.fmtRelative(p.createdAt),
  };
}

/* ---------- 行囊操作 ---------- */

/** 勾选切换：已打包 ↔ 待处理 */
function toggleCheck(packId, gearId) {
  var it = dao.daoGearPack.itemOf(packId, gearId);
  if (!it) return { ok: false, msg: "该装备不在行囊中" };
  var next = it.status === "packed" ? "pending" : "packed";
  return dao.daoGearPack.setItemStatus(packId, gearId, next);
}

/** 设置行囊条目状态（5 态） */
function setItemStatus(packId, gearId, status) {
  return dao.daoGearPack.setItemStatus(packId, gearId, status);
}

/** 重置行囊：全部条目回到待处理 */
function resetPack(packId) {
  var p = dao.daoGearPack.findById(packId);
  if (!p) return { ok: false, msg: "行囊不存在" };
  p.items.forEach(function (it) { it.status = "pending"; });
  dao.dbSave();
  return { ok: true };
}

/** 新建行囊（空） */
function createPack(ownerId, name, tripType) {
  return dao.daoGearPack.add({
    name: (name || "新行囊").trim(),
    ownerId: ownerId,
    tripType: tripType || "hike_day",
    items: [],
  });
}

/** 往行囊添加装备（重复则数量 +1） */
function addItemToPack(packId, gearId) {
  var p = dao.daoGearPack.findById(packId);
  if (!p) return { ok: false, msg: "行囊不存在" };
  var it = p.items.find(function (x) { return x.gearId === gearId; });
  if (it) it.qty = (it.qty || 1) + 1;
  else p.items.push({ gearId: gearId, status: "pending", qty: 1 });
  dao.dbSave();
  return { ok: true };
}

/** 从行囊移除装备 */
function removeItemFromPack(packId, gearId) {
  var p = dao.daoGearPack.findById(packId);
  if (!p) return { ok: false, msg: "行囊不存在" };
  p.items = p.items.filter(function (x) { return x.gearId !== gearId; });
  dao.dbSave();
  return { ok: true };
}

/** 一键打包：按行程类型从「我的装备库」自动挑选各分组装备，生成行囊 */
var AUTO_PACK_NEEDS = [
  { group: "pack", count: 1 },
  { group: "clothing", count: 2 },
  { group: "tools", count: 3 },
  { group: "electronics", count: 1 },
  { group: "health", count: 2 },
  { group: "supplies", count: 2 },
];

function autoPack(ownerId, tripType, name) {
  var mine = dao.daoGearItem.listByOwner(ownerId);
  var picked = [];
  AUTO_PACK_NEEDS.forEach(function (need) {
    var candidates = mine.filter(function (g) {
      return g.packGroup === need.group && picked.indexOf(g.id) < 0;
    });
    candidates.slice(0, need.count).forEach(function (g) { picked.push(g.id); });
  });
  return dao.daoGearPack.add({
    name: (name || "一键打包行囊").trim(),
    ownerId: ownerId,
    tripType: tripType || "hike_day",
    items: picked.map(function (gid) { return { gearId: gid, status: "pending", qty: 1 }; }),
  });
}

/** 一键导入：从公共装备库导入全部装备，生成新行囊 */
function importFromPublic(ownerId, name) {
  var pub = dao.daoGearItem.listPublic();
  return dao.daoGearPack.add({
    name: (name || "导入行囊").trim(),
    ownerId: ownerId,
    tripType: "hike_day",
    items: pub.map(function (g) { return { gearId: g.id, status: "pending", qty: 1 }; }),
  });
}

module.exports = {
  categoryOf: categoryOf,
  packGroupOf: packGroupOf,
  typeOf: typeOf,
  statusOf: statusOf,
  categoriesCount: categoriesCount,
  gearCard: gearCard,
  gearDetail: gearDetail,
  packProgress: packProgress,
  packStats: packStats,
  packTotalWeightG: packTotalWeightG,
  packGroupWeight: packGroupWeight,
  packGroupedItems: packGroupedItems,
  packCard: packCard,
  toggleCheck: toggleCheck,
  setItemStatus: setItemStatus,
  resetPack: resetPack,
  createPack: createPack,
  addItemToPack: addItemToPack,
  removeItemFromPack: removeItemFromPack,
  autoPack: autoPack,
  importFromPublic: importFromPublic,
  AUTO_PACK_NEEDS: AUTO_PACK_NEEDS,
};
