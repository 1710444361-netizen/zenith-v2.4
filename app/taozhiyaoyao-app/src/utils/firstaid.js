/* utils/firstaid.js —— 高反自检与离线急救手册
 *
 * 口径来源：
 * - 路易斯湖急性高山病评分（Lake Louise AMS Score，2018 共识）
 * - 高原肺水肿 / 高原脑水肿识别要点与急救原则
 * - 野外急救通用处置流程（止血、固定、复温、降温、CPR）
 *
 * 说明：本手册为离线应急参考，不能替代专业医疗判断与培训。
 */
"use strict";

/* ============================================================
 * 一、高反自检（路易斯湖评分）
 * ========================================================== */

/** 评分项（每项 0 = 无症状，1 = 轻度，2 = 中度，3 = 重度/影响行动） */
var LLS_ITEMS = [
  { key: "headache", name: "头痛", desc: "最典型症状，几乎是所有 AMS 判定的必要条件" },
  { key: "gi", name: "胃肠道症状", desc: "食欲不振、恶心或呕吐" },
  { key: "fatigue", name: "疲乏 / 虚弱", desc: "全身乏力、轻微活动即疲惫" },
  { key: "dizziness", name: "头晕 / 头昏", desc: "头重脚轻、站立不稳" },
];

/** 各海拔血氧饱和度（SpO₂）参考下限 */
var SPO2_REFERENCE = [
  { alt: 0, lo: 96, hi: 99 },
  { alt: 1500, lo: 94, hi: 97 },
  { alt: 2500, lo: 91, hi: 95 },
  { alt: 3500, lo: 86, hi: 91 },
  { alt: 4500, lo: 80, hi: 87 },
  { alt: 5500, lo: 72, hi: 82 },
  { alt: 6500, lo: 62, hi: 75 },
];

/** 高原肺水肿（HAPE）危险信号 */
var HAPE_SIGNS = [
  "静息状态下仍呼吸困难（轻微活动即喘）",
  "咳嗽，可咳出白色或粉红色泡沫痰",
  "胸闷、胸口有压迫感",
  "口唇或指甲发紫（发绀）",
  "肺部可闻及啰音",
];

/** 高原脑水肿（HACE）危险信号 */
var HACE_SIGNS = [
  "剧烈头痛且止痛药无法缓解",
  "步态不稳、无法走直线（共济失调，最敏感指标）",
  "反复呕吐",
  "意识模糊、行为异常、幻觉",
  "嗜睡甚至昏迷",
];

/** 血氧评估：与同海拔预期区间对比 */
function spo2Check(altitude, spo2) {
  var alt = Number(altitude) || 0;
  var v = Number(spo2) || 0;
  var ref = SPO2_REFERENCE[0];
  for (var i = 0; i < SPO2_REFERENCE.length; i++) {
    if (alt >= SPO2_REFERENCE[i].alt) ref = SPO2_REFERENCE[i];
  }
  if (v <= 0) return { ok: false, note: "未录入血氧值" };
  var gap = v - ref.lo;
  var level = gap >= 0 ? "正常" : (gap >= -5 ? "偏低" : "显著偏低");
  return {
    ok: true,
    value: v,
    expectLo: ref.lo,
    expectHi: ref.hi,
    level: level,
    note: gap >= 0
      ? "血氧在 " + alt + "m 的预期区间（" + ref.lo + "~" + ref.hi + "%）内"
      : "低于 " + alt + "m 预期下限约 " + Math.abs(gap) + " 个百分点，需警惕",
    danger: v < 75,
  };
}

/**
 * 高反自检：路易斯湖评分 + 危险信号筛查。
 * @param {{altitude:number, ascentToday:number, scores:object, spo2:number, hape:boolean, hace:boolean}} inp
 * scores: { headache, gi, fatigue, dizziness } 各 0~3
 */
function amsSelfCheck(inp) {
  var s = inp.scores || {};
  var items = LLS_ITEMS.map(function (it) {
    var v = Math.max(0, Math.min(3, Number(s[it.key]) || 0));
    return { key: it.key, name: it.name, score: v, desc: it.desc };
  });
  var total = items.reduce(function (a, b) { return a + b.score; }, 0);
  var headache = Number(s.headache) || 0;

  // 路易斯湖标准：近期上升 + 头痛 + 总分 ≥3
  var hasAMS = headache >= 1 && total >= 3;
  var severe = total >= 6;

  var alt = Number(inp.altitude) || 0;
  var spo2 = spo2Check(alt, inp.spo2);

  // 危险信号优先级最高
  var redFlags = [];
  if (inp.hace) redFlags.push("疑似高原脑水肿（HACE）");
  if (inp.hape) redFlags.push("疑似高原肺水肿（HAPE）");
  if (spo2.danger) redFlags.push("血氧显著过低");

  var level, action, urgent;
  if (redFlags.length > 0) {
    level = "red"; urgent = true;
    action = "立即下撤（至少下降 500~1000m），有条件立即吸氧并紧急后送；" +
      "不要让患者独处、不要等待观察。地塞米松/硝苯地平等药物需遵医嘱使用。";
  } else if (severe) {
    level = "red"; urgent = true;
    action = "重度高山病表现：立即停止上升并下撤，吸氧、保暖，尽快后送就医。";
  } else if (hasAMS) {
    level = "yellow"; urgent = false;
    action = "轻度急性高山病：停止继续上升，原地休息适应；" +
      "可对症处理头痛。若 24 小时内无缓解或任何加重，立即下撤。";
  } else if (total > 0) {
    level = "green"; urgent = false;
    action = "有轻微不适但未达高山病标准：保持充足饮水、避免剧烈活动，继续观察。";
  } else {
    level = "green"; urgent = false;
    action = "无明显高反症状：按计划进行，遵循「爬高睡低」与阶梯上升。";
  }

  return {
    total: total,
    items: items,
    hasAMS: hasAMS,
    severe: severe,
    redFlags: redFlags,
    level: level,
    urgent: urgent,
    action: action,
    spo2: spo2,
    hapeSigns: HAPE_SIGNS,
    haceSigns: HACE_SIGNS,
    goldenRules: [
      "任何情况下，出现症状就不要继续上升",
      "症状加重或无缓解 → 下撤，这是唯一确切有效的治疗",
      "绝对不要让有症状的人独处或独自下撤",
      "下撤 500~1000m 往往比任何药物更快见效",
    ],
    disclaimer: "本自检依据路易斯湖标准，仅供参考，不能替代医疗诊断",
  };
}

/* ============================================================
 * 二、离线急救手册
 * ========================================================== */

var FIRST_AID_MANUAL = [
  {
    key: "bleeding",
    name: "出血与外伤",
    icon: "blood",
    color: "#E24B4A",
    brief: "止血是第一优先级，直接压迫是最有效手段",
    signs: [
      "可见伤口出血，或衣物被血浸透",
      "喷射状出血提示动脉损伤（最危急）",
      "面色苍白、心跳加快、出冷汗提示失血性休克",
    ],
    steps: [
      "做好自身防护（手套/塑料袋），避免直接接触血液",
      "直接压迫：用干净纱布或布料紧压伤口 10~15 分钟，中途不要反复掀开查看",
      "加压包扎：血止住后用绷带包扎，力度以能止血又不阻断远端循环为准",
      "四肢大出血压迫无效时使用止血带，记录上带时间（每小时放松 1~2 分钟）",
      "止血后抬高患肢、保暖，尽快后送",
    ],
    donts: [
      "不要用手指探查伤口或掏取异物",
      "不要反复揭开敷料查看，会破坏凝血",
      "不要用止血带处理一般出血（仅在致命性大出血时用）",
    ],
    evacuate: "喷射状出血、压迫 15 分钟不止、出现休克表现 → 立即后送",
  },
  {
    key: "fracture",
    name: "骨折与扭伤",
    icon: "bone",
    color: "#BA7517",
    brief: "怀疑即按骨折处理，固定后再移动",
    signs: [
      "畸形、异常活动或骨擦感",
      "局部剧烈压痛、肿胀、无法负重",
      "扭伤：疼痛肿胀但尚能活动，需与骨折鉴别",
    ],
    steps: [
      "停止活动，暴露伤处检查（注意保暖）",
      "就地固定：用夹板、树枝、登山杖等固定上下两个关节",
      "开放骨折先止血覆盖，不要试图复位骨骼",
      "冷敷减轻肿胀，抬高患肢",
      "扭伤按 RICE：休息 Rest、冰敷 Ice、加压 Compression、抬高 Elevation",
    ],
    donts: [
      "不要尝试把突出的骨头推回去或强行复位",
      "不要在未固定前搬动伤者",
      "不要热敷或揉搓急性扭伤部位（会加重肿胀）",
    ],
    evacuate: "疑似脊柱/颈椎损伤、开放骨折、肢体远端无脉搏或麻木 → 固定后专业后送，切勿自行搬动",
  },
  {
    key: "burn",
    name: "烧烫伤",
    icon: "flame",
    color: "#D85A30",
    brief: "立即降温，保护创面，防止感染",
    signs: [
      "一度：皮肤发红、疼痛，无水泡",
      "二度：出现水泡、渗液、剧痛",
      "三度：皮肤苍白/焦黑、反而痛觉迟钝",
    ],
    steps: [
      "脱离热源，移除未粘连的衣物",
      "流动冷水（不是冰水）冲淋 15~20 分钟降温",
      "用干净敷料或保鲜膜松散覆盖，保护创面",
      "补充水分，止痛后尽快就医",
    ],
    donts: [
      "不要用冰块直接敷（会加深损伤）",
      "不要挑破水泡",
      "不要涂抹牙膏、酱油、香灰等任何偏方物质",
    ],
    evacuate: "面积大于手掌、面部/关节/生殖器烫伤、三度烧伤 → 降温覆盖后立即送医",
  },
  {
    key: "cold",
    name: "失温与冻伤",
    icon: "snow",
    color: "#378ADD",
    brief: "核心是阻断热量流失，缓慢复温",
    signs: [
      "轻度失温（32~35℃）：剧烈寒战、言语含糊、手指不灵活",
      "中度（28~32℃）：寒战停止、意识模糊、动作迟钝",
      "重度（<28℃）：意识丧失、脉搏微弱",
      "冻伤：皮肤苍白蜡样、麻木，复温后剧痛",
    ],
    steps: [
      "转移到避风处，脱去湿衣物，换上干燥衣物",
      "隔热：用睡袋、防潮垫、毯子包裹，重点保护头颈与躯干核心",
      "补充温热含糖饮料（意识清醒者）",
      "轻中度可用热水袋敷腋下、腹股沟、颈部（避免直接烫皮肤）",
      "重度失温：动作轻柔，避免搬动诱发心律失常，尽快后送",
    ],
    donts: [
      "不要揉搓冻伤肢体或直接用火烤",
      "不要让失温者饮酒（加速散热）",
      "不要剧烈搬动重度失温者（可能诱发室颤）",
      "不要在野外强行快速复温中度以上失温者",
    ],
    evacuate: "中度以上失温、任何冻伤 → 保温后尽快后送",
  },
  {
    key: "heat",
    name: "中暑与热射病",
    icon: "thermometer",
    color: "#EF9F27",
    brief: "热射病是致命急症，降温速度决定生死",
    signs: [
      "热痉挛：大量出汗后肌肉抽搐",
      "热衰竭：头晕恶心、皮肤湿冷、脉搏快而弱",
      "热射病：核心体温 >40℃、皮肤灼热干燥、意识障碍——最危急",
    ],
    steps: [
      "转移到阴凉通风处，解开衣物",
      "快速降温：冷水擦拭全身、冰袋敷颈部/腋下/腹股沟、扇风",
      "意识清醒者补充含电解质的清凉饮料",
      "热射病：持续物理降温并立即后送，目标 30 分钟内把核心体温降到 39℃ 以下",
    ],
    donts: [
      "不要给意识不清者强行喂水（有误吸风险）",
      "不要用退烧药（对中暑无效）",
      "不要因为「送医路上再降」而延误现场降温",
    ],
    evacuate: "疑似热射病（高热 + 意识改变）→ 降温同时立即呼叫后送",
  },
  {
    key: "altitude",
    name: "高原病",
    icon: "mountain",
    color: "#7F77DD",
    brief: "唯一确切有效的治疗是下撤",
    signs: [
      "急性高山病：头痛 + 恶心/疲乏/头晕",
      "高原肺水肿：静息呼吸困难、咳粉红色泡沫痰、发绀",
      "高原脑水肿：步态不稳、剧烈头痛呕吐、意识改变",
    ],
    steps: [
      "立即停止上升，原地休息并保暖",
      "轻度：停留适应、对症止痛、充分饮水，观察 24 小时",
      "无缓解或加重 → 立即下撤至少 500~1000m",
      "有条件时吸氧（流量 2~4 L/min）",
      "乙酰唑胺、地塞米松等药物须提前咨询医生，不可临时乱用",
    ],
    donts: [
      "出现症状后绝不要继续上升（「再坚持一下」最危险）",
      "不要让患者单独留下或独自下撤",
      "不要服用安眠药（抑制呼吸加重缺氧）",
      "不要饮酒、不要洗过热的热水澡",
    ],
    evacuate: "任何疑似肺水肿/脑水肿表现 → 立即下撤 + 紧急后送，刻不容缓",
  },
  {
    key: "bite",
    name: "蛇虫咬伤",
    icon: "snake",
    color: "#639922",
    brief: "制动、减压、尽快送医，不要切开吸毒",
    signs: [
      "蛇咬：两个明显牙印，迅速肿胀、剧痛、麻木",
      "可能出现恶心、视物模糊、眼睑下垂（神经毒）",
      "蜂蜇：局部红肿刺痛，多发蜇刺或过敏需警惕",
      "蜱虫：叮咬后不可硬拔，口器残留会致感染",
    ],
    steps: [
      "远离毒源，让伤者保持安静、减少活动（减缓毒素扩散）",
      "去除戒指手表等束缚物，肿胀前尽早摘除",
      "制动并用夹板固定伤肢，保持伤处低于心脏水平",
      "记录咬伤时间与牙印形态（拍照优于记忆），尽快送医",
      "蜂蜇：刮出毒刺（不要挤压毒囊），冷敷观察过敏反应",
    ],
    donts: [
      "不要用嘴吸吮伤口",
      "不要切开伤口、不要冰敷、不要使用止血带",
      "不要饮酒或剧烈活动（加速毒素吸收）",
      "蜱虫不要硬拔或用火烧（应用镊子贴近皮肤夹住头部垂直拔出）",
    ],
    evacuate: "所有毒蛇咬伤、多发蜂蜇、任何过敏迹象 → 制动后立即送医",
  },
  {
    key: "cpr",
    name: "心肺复苏与窒息",
    icon: "heart",
    color: "#E24B4A",
    brief: "无反应无呼吸即刻按压，早按压早除颤",
    signs: [
      "拍打呼叫无反应",
      "胸廓无起伏、无呼吸或仅有濒死叹息样呼吸",
      "大动脉搏动消失",
    ],
    steps: [
      "确认环境安全，拍肩呼叫判断意识",
      "呼叫求助并指定人拨打 120、取 AED",
      "仰卧于硬质平面，掌根置于两乳头连线中点",
      "以 100~120 次/分频率按压，深度 5~6cm，保证胸廓充分回弹",
      "每 30 次按压给予 2 次人工呼吸（不熟练者可做单纯胸外按压）",
      "AED 到位后立即按语音提示使用",
    ],
    donts: [
      "不要为了「摸脉搏」长时间中断按压",
      "不要按压过浅或过慢",
      "不要因担心肋骨骨折而不敢用力（不按压必死）",
    ],
    evacuate: "启动 CPR 的同时必须呼叫后送；野外环境下持续抢救直至专业人员接手",
  },
  {
    key: "allergy",
    name: "过敏与休克",
    icon: "alert",
    color: "#D4537E",
    brief: "过敏性休克进展极快，肾上腺素是第一救命药",
    signs: [
      "全身皮疹、瘙痒、口唇或眼睑肿胀",
      "声音嘶哑、喘息、呼吸困难",
      "头晕、脉搏细速、血压下降、意识模糊",
    ],
    steps: [
      "立即脱离过敏原（停止进食/移除蜂刺）",
      "有肾上腺素自动注射笔时立即大腿外侧肌注（可每 5~15 分钟重复）",
      "平卧抬高下肢（呼吸困难者可半坐位）",
      "保暖、保持气道通畅，尽快后送",
    ],
    donts: [
      "不要让患者站立或走动（会致血压骤降）",
      "不要先给抗组胺药而延误肾上腺素",
      "不要以为症状缓解就没事（可能双相反应复发）",
    ],
    evacuate: "使用肾上腺素后仍需立即送医观察，症状可能二次发作",
  },
  {
    key: "drown",
    name: "溺水",
    icon: "wave",
    color: "#185FA5",
    brief: "救上岸后先开放气道，控水是错误做法",
    signs: [
      "呼吸困难、咳嗽、口鼻有泡沫",
      "意识模糊或清醒但烦躁、发绀",
      "无反应无呼吸提示心跳骤停",
    ],
    steps: [
      "确保施救者安全，优先抛投漂浮物而非贸然下水",
      "救上岸后检查意识与呼吸",
      "无呼吸者先做 5 次人工呼吸再开始胸外按压（溺水属缺氧性骤停）",
      "有呼吸者侧卧（复苏体位）防止误吸，保暖并尽快后送",
    ],
    donts: [
      "不要做「控水」（倒水、俯卧压背）——会延误 CPR 并导致呕吐误吸",
      "不要因患者「看起来还行」而忽视迟发性肺水肿（可数小时后发作）",
    ],
    evacuate: "所有溺水者均需就医观察，尤其意识丧失或咳嗽持续者",
  },
];

/** 急救包配置建议（按场景分层） */
var FIRST_AID_KIT = {
  basic: {
    name: "基础层（单日 / 轻装）",
    items: [
      "创可贴（多种尺寸）5~10 片",
      "无菌纱布 2~3 包 + 弹性绷带 1 卷",
      "三角巾 1 条（可作固定与悬臂）",
      "医用胶带、碘伏棉签",
      "止痛药（布洛芬/对乙酰氨基酚）",
      "个人常用药与抗过敏药",
      "一次性手套 2 副",
    ],
  },
  extended: {
    name: "扩展层（多日 / 重装）",
    items: [
      "止血带 1 条（CAT 或同类）",
      "止血敷料 / 凝血纱布",
      "弹力绷带 2 卷 + 自粘绷带",
      "夹板（可折叠铝制或 SAM 夹板）",
      "水泡处理：水胶体敷料、无菌针头",
      "抗生素软膏、眼药水",
      "急救毯（保温毯）1~2 张",
      "体温计、镊子、安全别针",
    ],
  },
  alpine: {
    name: "高海拔专项",
    items: [
      "便携血氧仪（自检用）",
      "乙酰唑胺（须医生处方与指导）",
      "地塞米松（须医生处方，用于脑水肿应急）",
      "便携氧气瓶或氧气袋",
      "便携加压舱（远征级活动）",
      "高倍防晒霜与润唇膏（紫外线强）",
    ],
  },
  water: {
    name: "水上 / 潜水专项",
    items: [
      "防水创可贴与防水敷料",
      "醋酸（用于处理水母蜇伤）",
      "晕船/晕浪药",
      "耳部滴液（游泳耳预防）",
      "救生哨与反光镜",
    ],
  },
};

/** 通用求救与应急要点 */
var EMERGENCY_BASICS = {
  calls: [
    { name: "报警 / 急救", number: "110 / 120", note: "国内通用，说明地点、伤情、人数" },
    { name: "山地救援", number: "110 转救援", note: "说明 GPS 坐标、地形、天气与人员状态" },
  ],
  signals: [
    "三短三长三短（SOS）哨音或灯光",
    "三堆三角形火堆或反光信号",
    "颜色鲜艳衣物在开阔地摆放",
  ],
  reportTemplate: [
    "我在哪里（坐标 / 明显地标 / 路线里程桩）",
    "发生了什么（伤情、人数、意识状态）",
    "现场条件（天气、地形、天黑时间）",
    "现有资源（人数、装备、剩余水与食物）",
    "我需要什么（后送方式、药品、向导）",
  ],
};

/* ============================================================
 * 查询接口
 * ========================================================== */

function manualList() {
  return FIRST_AID_MANUAL.map(function (m) {
    return { key: m.key, name: m.name, icon: m.icon, color: m.color, brief: m.brief };
  });
}

function manualGet(key) {
  for (var i = 0; i < FIRST_AID_MANUAL.length; i++) {
    if (FIRST_AID_MANUAL[i].key === key) return FIRST_AID_MANUAL[i];
  }
  return null;
}

function manualSearch(keyword) {
  var kw = String(keyword || "").trim();
  if (!kw) return manualList();
  var out = [];
  FIRST_AID_MANUAL.forEach(function (m) {
    var hit = m.name.indexOf(kw) >= 0 || m.brief.indexOf(kw) >= 0;
    if (!hit) {
      m.signs.concat(m.steps).forEach(function (t) { if (String(t).indexOf(kw) >= 0) hit = true; });
    }
    if (hit) out.push({ key: m.key, name: m.name, icon: m.icon, color: m.color, brief: m.brief });
  });
  return out;
}

module.exports = {
  LLS_ITEMS: LLS_ITEMS,
  SPO2_REFERENCE: SPO2_REFERENCE,
  HAPE_SIGNS: HAPE_SIGNS,
  HACE_SIGNS: HACE_SIGNS,
  amsSelfCheck: amsSelfCheck,
  spo2Check: spo2Check,
  FIRST_AID_MANUAL: FIRST_AID_MANUAL,
  FIRST_AID_KIT: FIRST_AID_KIT,
  EMERGENCY_BASICS: EMERGENCY_BASICS,
  manualList: manualList,
  manualGet: manualGet,
  manualSearch: manualSearch,
};
