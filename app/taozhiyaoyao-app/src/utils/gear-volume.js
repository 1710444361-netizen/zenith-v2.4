/* utils/gear-volume.js —— 装备体积知识库 + 自动估算（PURE 自用工具版）
 *
 * 数据维度：折叠收纳后的实际体积（ml）
 * 数据来源：户外装备厂商包装尺寸 + 户外用品评测实测 + 经验值
 *   - 服装类基于 Patagonia / Arc'teryx / MHW / TNF 折叠压缩后尺寸
 *   - 帐篷基于 MSR / Big Agnes / Nemo 收纳袋尺寸
 *   - 睡袋基于 EN/ISO 温度等级 + 填充量
 *   - 鞋类基于实际鞋盒 30×20×15 (9000ml) 等
 *   - 炊具基于 Snow Peak / MSR 钛锅套装
 *
 * 注：纯离线 · 本地知识库 · 无网络依赖
 */
"use strict";

/* ============================================================
 * 体积知识库（key -> { label, lo, hi, note }）
 * lo/hi 单位：ml（折叠收纳后的最小/最大体积）
 * ========================================================== */
var VOLUME_DB = {
  /* ---- 服装 - 外层 ---- */
  jacket_hardshell:  { label: "硬壳冲锋衣",   lo: 2000, hi: 4000, note: "3L 防水，Patagonia/Arc'teryx 折叠" },
  jacket_softshell:  { label: "软壳外套",     lo: 2500, hi: 3500, note: "弹力面料" },
  jacket_down:       { label: "羽绒服",       lo: 5000, hi: 8000, note: "600-800FP 蓬松度" },
  jacket_fleece:     { label: "抓绒衣",       lo: 3000, hi: 5000, note: "Polartec 中厚" },
  jacket_wind:       { label: "防风衣",       lo: 1500, hi: 2500, note: "超轻皮肤衣" },
  jacket_rain:       { label: "雨衣",         lo: 1000, hi: 2000, note: "EVA/PU 雨衣" },
  pants_softshell:   { label: "软壳裤",       lo: 1500, hi: 2500 },
  pants_quickdry:    { label: "速干裤",       lo: 1000, hi: 2000 },
  tshirt_quickdry:   { label: "速干 T 恤",    lo: 500,  hi: 1000, note: "1 件" },
  underwear:         { label: "内衣套装",     lo: 300,  hi: 600  },
  socks:             { label: "袜子 (1 双)",  lo: 200,  hi: 400  },
  /* ---- 鞋类 ---- */
  boots_hiking:      { label: "登山鞋 (1 双)", lo: 8000, hi: 12000, note: "实际鞋盒约 30×20×15" },
  boots_running:     { label: "跑鞋 (1 双)",  lo: 6000, hi: 9000 },
  shoes_camp:        { label: "营地鞋/拖鞋",   lo: 2000, hi: 4000 },
  /* ---- 睡眠系统 ---- */
  sleeping_bag_down_0:    { label: "羽绒睡袋 0℃",   lo: 5000, hi: 8000,  note: "800FP 1.5kg" },
  "sleeping_bag_down_-10":  { label: "羽绒睡袋 -10℃", lo: 6000, hi: 10000, note: "高山款" },
  "sleeping_bag_synth_-5":  { label: "化纤睡袋 -5℃",  lo: 8000, hi: 12000 },
  "sleeping_bag_synth_-15": { label: "化纤睡袋 -15℃", lo: 12000, hi: 18000 },
  sleeping_pad_inflatable: { label: "充气防潮垫",   lo: 3000, hi: 6000 },
  sleeping_pad_foam:      { label: "泡沫防潮垫",   lo: 5000, hi: 10000, note: "不压缩" },
  pillow_inflatable:      { label: "充气枕",       lo: 500,  hi: 1500 },
  tent_1p:    { label: "1 人帐",  lo: 8000,  hi: 15000, note: "3 季帐打包" },
  tent_2p:    { label: "2 人帐",  lo: 12000, hi: 20000 },
  tent_3p:    { label: "3 人帐",  lo: 18000, hi: 30000 },
  /* ---- 头部/手部 ---- */
  cap:        { label: "帽子",       lo: 500,  hi: 1000 },
  beanie:     { label: "保暖帽",     lo: 300,  hi: 600  },
  headlamp:   { label: "头灯",       lo: 200,  hi: 500  },
  buff:       { label: "头巾/Buff",  lo: 100,  hi: 300  },
  sunglasses: { label: "墨镜",       lo: 200,  hi: 500  },
  gloves:     { label: "手套 (1 双)", lo: 300,  hi: 800  },
  /* ---- 攀登/冰雪 ---- */
  helmet:     { label: "头盔",       lo: 3000, hi: 5000 },
  harness:    { label: "安全带",     lo: 1500, hi: 3000 },
  rope_60m:   { label: "绳索 60m",   lo: 8000, hi: 12000 },
  rope_30m:   { label: "绳索 30m",   lo: 4000, hi: 6000 },
  trekking_poles: { label: "登山杖 (1 对)", lo: 3000, hi: 5000, note: "折叠 60cm" },
  crampon:    { label: "冰爪 (1 对)", lo: 2000, hi: 4000 },
  ice_axe:    { label: "冰镐",       lo: 1000, hi: 2000 },
  snow_shoes: { label: "雪鞋 (1 对)", lo: 8000, hi: 15000 },
  /* ---- 厨房 ---- */
  stove:      { label: "炉头",       lo: 300,  hi: 600  },
  pot_1p:     { label: "1-2 人锅",   lo: 1500, hi: 3000 },
  pot_3p:     { label: "3-4 人锅",   lo: 2500, hi: 4000 },
  gas_230g:   { label: "气罐 230g",  lo: 500,  hi: 800  },
  gas_450g:   { label: "气罐 450g",  lo: 900,  hi: 1400 },
  mug:        { label: "杯子",       lo: 400,  hi: 800  },
  spork:      { label: "餐具套装",   lo: 100,  hi: 300  },
  water_bottle_500: { label: "水壶 500ml", lo: 550, hi: 650,  note: "塑料/钛" },
  water_bottle_1l:  { label: "水壶 1L",   lo: 1100, hi: 1200 },
  water_bladder_2l: { label: "水袋 2L",   lo: 2200, hi: 2500 },
  water_bladder_3l: { label: "水袋 3L",   lo: 3200, hi: 3600 },
  filter:     { label: "滤水器",     lo: 400,  hi: 800  },
  /* ---- 电子 ---- */
  phone:      { label: "手机",       lo: 300,  hi: 600  },
  powerbank:  { label: "充电宝 10000mAh", lo: 500, hi: 1500 },
  gps:        { label: "GPS 设备",   lo: 400,  hi: 800  },
  camera:     { label: "相机",       lo: 800,  hi: 2000 },
  /* ---- 卫生/医疗 ---- */
  first_aid:  { label: "急救包",     lo: 800,  hi: 2000 },
  toilet_paper: { label: "卫生纸 (1 卷)", lo: 500, hi: 1000 },
  toothbrush: { label: "洗漱套装",   lo: 300,  hi: 800  },
  sunscreen:  { label: "防晒霜",     lo: 200,  hi: 400  },
  bug_spray:  { label: "驱蚊液",     lo: 200,  hi: 400  },
  /* ---- 工具 ---- */
  knife:      { label: "多功能刀",   lo: 100,  hi: 300  },
  lighter:    { label: "打火机",     lo: 50,   hi: 150  },
  compass:    { label: "指南针",     lo: 100,  hi: 200  },
  /* ---- 补给 ---- */
  food_meal:  { label: "冻干食物 (1 餐)", lo: 500, hi: 1000 },
  food_bar:   { label: "能量棒 (1 条)",   lo: 100, hi: 200  },
  energy_gel: { label: "能量胶 (1 支)",   lo: 40,  hi: 80   },
  /* ---- 备用 ---- */
  trash_bag:  { label: "垃圾袋",     lo: 200,  hi: 400  },
  dry_bag_5l:  { label: "防水袋 5L",  lo: 200, hi: 400 },
  dry_bag_10l: { label: "防水袋 10L", lo: 400, hi: 700 },
  /* ---- 背包本体 ---- */
  pack_65l:   { label: "登山背包", lo: 60000, hi: 75000, note: "55-65L 背包本身体积，约鞋盒 10 倍" },
  pack_45l:   { label: "中型背包", lo: 40000, hi: 55000, note: "40-50L 背包" },
  pack_30l:   { label: "小型日包", lo: 25000, hi: 38000, note: "25-35L 日包" },
};

/* ============================================================
 * 关键词 → DB key 映射（用于自动估算）
 * ========================================================== */
var KEYWORD_MAP = [
  { keys: ["hardshell","硬壳","3l 防水","3l防水","rain jacket"], db: "jacket_hardshell" },
  { keys: ["softshell","软壳"], db: "jacket_softshell" },
  { keys: ["down","羽绒服","羽绒服"], db: "jacket_down" },
  { keys: ["fleece","抓绒","polartec"], db: "jacket_fleece" },
  { keys: ["wind","防风","皮肤衣","skins"], db: "jacket_wind" },
  { keys: ["raincoat","rain coat","雨衣","雨披"], db: "jacket_rain" },
  { keys: ["pants","长裤","裤"], db: "pants_softshell" },
  { keys: ["quick dry","速干"], db: "tshirt_quickdry" },
  { keys: ["tshirt","t恤","t-shirt","短袖"], db: "tshirt_quickdry" },
  { keys: ["underwear","内衣"], db: "underwear" },
  { keys: ["sock","袜子"], db: "socks" },
  { keys: ["hiking boot","登山鞋","hiking shoe"], db: "boots_hiking" },
  { keys: ["running shoe","跑鞋","trail runner"], db: "boots_running" },
  { keys: ["camp shoe","营地鞋","拖鞋","sandal"], db: "shoes_camp" },
  { keys: ["sleeping bag","睡袋"], db: "sleeping_bag_synth_-5" },
  { keys: ["sleeping pad","mat","防潮垫","睡垫"], db: "sleeping_pad_inflatable" },
  { keys: ["foam pad","foam","泡沫垫"], db: "sleeping_pad_foam" },
  { keys: ["pillow","枕头","充气枕"], db: "pillow_inflatable" },
  { keys: ["tent","帐篷"], db: "tent_2p" },
  { keys: ["1p tent","1 人帐","单人帐"], db: "tent_1p" },
  { keys: ["3p tent","3 人帐","三人帐"], db: "tent_3p" },
  { keys: ["cap","hat","帽子","遮阳帽"], db: "cap" },
  { keys: ["beanie","保暖帽","毛线帽"], db: "beanie" },
  { keys: ["headlamp","head lamp","头灯"], db: "headlamp" },
  { keys: ["buff","头巾","围脖"], db: "buff" },
  { keys: ["sunglass","墨镜","太阳镜"], db: "sunglasses" },
  { keys: ["glove","手套"], db: "gloves" },
  { keys: ["helmet","头盔"], db: "helmet" },
  { keys: ["harness","安全带"], db: "harness" },
  { keys: ["rope","绳","cord"], db: "rope_60m" },
  { keys: ["trekking pole","登山杖","登山杖"], db: "trekking_poles" },
  { keys: ["crampon","冰爪"], db: "crampon" },
  { keys: ["ice axe","冰镐"], db: "ice_axe" },
  { keys: ["snowshoe","雪鞋"], db: "snow_shoes" },
  { keys: ["stove","炉头","炉具"], db: "stove" },
  { keys: ["pot","锅"], db: "pot_1p" },
  { keys: ["gas","isobutane","气罐"], db: "gas_230g" },
  { keys: ["mug","杯"], db: "mug" },
  { keys: ["spork","餐具","勺"], db: "spork" },
  { keys: ["water bottle","水壶"], db: "water_bottle_500" },
  { keys: ["water bladder","hydration","水袋"], db: "water_bladder_2l" },
  { keys: ["filter","滤水","水过滤器"], db: "filter" },
  { keys: ["phone","手机"], db: "phone" },
  { keys: ["powerbank","power bank","充电宝"], db: "powerbank" },
  { keys: ["gps","garmin","导航"], db: "gps" },
  { keys: ["camera","相机","gopro"], db: "camera" },
  { keys: ["first aid","急救"], db: "first_aid" },
  { keys: ["toilet paper","卫生纸","卷纸"], db: "toilet_paper" },
  { keys: ["toothbrush","洗漱","牙"], db: "toothbrush" },
  { keys: ["sunscreen","防晒"], db: "sunscreen" },
  { keys: ["bug spray","驱蚊","蚊"], db: "bug_spray" },
  { keys: ["knife","刀","leatherman","工具刀"], db: "knife" },
  { keys: ["lighter","火","zippo"], db: "lighter" },
  { keys: ["compass","指南针"], db: "compass" },
  { keys: ["meal","food","餐","冻干"], db: "food_meal" },
  { keys: ["energy bar","bar","能量棒","snickers","士力架"], db: "food_bar" },
  { keys: ["gel","能量胶","胶"], db: "energy_gel" },
  { keys: ["trash bag","垃圾袋"], db: "trash_bag" },
  { keys: ["dry bag","防水袋"], db: "dry_bag_5l" },
  { keys: ["登山背包","backpack","daypack","背包"], db: "pack_65l" }
];

/* ============================================================
 * 工具函数
 * ========================================================== */

/** 根据装备名称/分类/品牌自动估算体积（ml）
 *  返回 { volumeMl, dbKey, label, confidence }
 *  confidence: 0..1（越高越确定匹配）
 */
function estimateVolumeByName(name, category, brand) {
  if (!name && !category) return { volumeMl: 1000, dbKey: null, label: "未分类", confidence: 0 };
  var blob = ((name || "") + " " + (category || "") + " " + (brand || "")).toLowerCase();
  // 精确匹配优先
  for (var i = 0; i < KEYWORD_MAP.length; i++) {
    var kw = KEYWORD_MAP[i];
    for (var j = 0; j < kw.keys.length; j++) {
      if (blob.indexOf(kw.keys[j].toLowerCase()) >= 0) {
        var entry = VOLUME_DB[kw.db];
        if (entry) {
          var mid = Math.round((entry.lo + entry.hi) / 2);
          return { volumeMl: mid, dbKey: kw.db, label: entry.label, confidence: 0.85 };
        }
      }
    }
  }
  // 分类兜底
  var cat = (category || "").toLowerCase();
  if (cat.indexOf("sleep") >= 0) return { volumeMl: 6000, dbKey: null, label: "睡眠", confidence: 0.3 };
  if (cat.indexOf("shelter") >= 0 || cat.indexOf("tent") >= 0) return { volumeMl: 15000, dbKey: null, label: "帐篷", confidence: 0.3 };
  if (cat.indexOf("clothing") >= 0 || cat.indexOf("apparel") >= 0) return { volumeMl: 2000, dbKey: null, label: "服装", confidence: 0.3 };
  if (cat.indexOf("footwear") >= 0 || cat.indexOf("shoes") >= 0) return { volumeMl: 9000, dbKey: null, label: "鞋类", confidence: 0.3 };
  if (cat.indexOf("cook") >= 0 || cat.indexOf("kitchen") >= 0) return { volumeMl: 1500, dbKey: null, label: "炊具", confidence: 0.3 };
  if (cat.indexOf("elec") >= 0) return { volumeMl: 600, dbKey: null, label: "电子", confidence: 0.3 };
  if (cat.indexOf("medical") >= 0 || cat.indexOf("first") >= 0) return { volumeMl: 1200, dbKey: null, label: "医疗", confidence: 0.3 };
  if (cat.indexOf("navigation") >= 0) return { volumeMl: 400, dbKey: null, label: "导航", confidence: 0.3 };
  return { volumeMl: 1500, dbKey: null, label: "未分类装备", confidence: 0.1 };
}

/** 计算一组装备的总占用体积（ml） */
function calcPackVolume(items, gearItems) {
  if (!Array.isArray(items)) return { totalMl: 0, totalL: 0, breakdown: [], unknownCount: 0 };
  var totalMl = 0;
  var unknownCount = 0;
  var breakdown = [];
  items.forEach(function (it) {
    if (!it || !it.gearId) return;
    var g = gearItems ? gearItems.find(function (x) { return x.id === it.gearId; }) : null;
    if (!g) return;
    var ml = Number(g.volumeMl) || 0;
    if (ml <= 0) {
      var est = estimateVolumeByName(g.name, g.category, g.brand);
      ml = est.volumeMl;
      if (est.confidence < 0.5) unknownCount++;
    }
    var sub = ml * (Number(it.qty) || 1);
    totalMl += sub;
    breakdown.push({
      name: g.name,
      qty: Number(it.qty) || 1,
      unitMl: ml,
      subMl: sub,
      estimated: !(Number(g.volumeMl) > 0)
    });
  });
  return { totalMl: totalMl, totalL: Math.round(totalMl / 100) / 10, breakdown: breakdown, unknownCount: unknownCount };
}

/** 格式化 ml 显示 */
function formatVolumeL(ml) {
  if (!ml || ml <= 0) return "0 L";
  if (ml >= 1000) return (Math.round(ml / 100) / 10) + " L";
  return ml + " ml";
}

/** 容量评估（给定背包容量 L 与已占用 L） */
function evaluateCapacity(totalL, capacityL) {
  if (!capacityL || capacityL <= 0) return { pct: 0, status: "无数据", warn: false };
  var pct = Math.round(totalL / capacityL * 100);
  var status = "理想";
  var warn = false;
  if (pct >= 100) { status = "超载"; warn = true; }
  else if (pct >= 90) { status = "临界"; warn = true; }
  else if (pct >= 75) { status = "饱满"; }
  else if (pct >= 50) { status = "合理"; }
  return { pct: pct, status: status, warn: warn };
}

module.exports = {
  VOLUME_DB: VOLUME_DB,
  KEYWORD_MAP: KEYWORD_MAP,
  estimateVolumeByName: estimateVolumeByName,
  calcPackVolume: calcPackVolume,
  formatVolumeL: formatVolumeL,
  evaluateCapacity: evaluateCapacity
};