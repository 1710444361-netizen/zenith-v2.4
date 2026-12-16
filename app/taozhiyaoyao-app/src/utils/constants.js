/* ============================================================================
 * 户外装备手册（自用工具版 · 邀请码小组）
 * utils/constants.js —— 常量配置（纯工具向，无社交相关常量）
 * ========================================================================== */
"use strict";

/** 活动类型 v2：主类型=徒步家族（接入全套量化），次要扩展不接量化；自驾已下线 */
const ACTIVITY_TYPES = [
  { key: "hike_day",     name: "郊野徒步", icon: "boot", color: "#FF6B00", quant: true,  minLevel: 0 },
  { key: "hike_alpine",  name: "高山穿越", icon: "mountain", color: "#3FC970", quant: true,  minLevel: 1 },
  { key: "hike_camping", name: "重装露营", icon: "backpack", color: "#FFC958", quant: true,  minLevel: 1 },
  { key: "scrambling",   name: "岩混",     icon: "climb", color: "#FFB020", quant: true,  minLevel: 2 },
  { key: "snow_mountain",name: "初级雪山", icon: "mountain", color: "#3FC970", quant: true,  minLevel: 2 },
  { key: "alpine_climb", name: "高海拔攀登", icon: "lightning", color: "#FF6B00", quant: true, minLevel: 3 },
  { key: "cycling",      name: "骑行",     icon: "bike", color: "#3FC970", quant: false, minLevel: 0 },
  { key: "moto",         name: "摩旅",     icon: "moto", color: "#FFB020", quant: false, minLevel: 0 },
  { key: "trailrun",     name: "越野跑",   icon: "run", color: "#FF5A5F", quant: false, minLevel: 0 },
  { key: "skiing",       name: "滑雪",     icon: "ski", color: "#3FC970", quant: false, minLevel: 0 },
  { key: "diving",       name: "潜水",     icon: "dive", color: "#3FC970", quant: false, minLevel: 0 },
];

/** 难度六级（weight = 完成该难度路线获得的经验值）0-14 休闲 / 15-29 入门 / 30-44 进阶 / 45-59 挑战 / 60-74 硬核 / 75-100 极限 */
const DIFFICULTIES = [
  { key: "l1", name: "休闲", en: "L1", min: 0,  weight: 10,  color: "#FF6B00" },
  { key: "l2", name: "入门", en: "L2", min: 15, weight: 20,  color: "#3FC970" },
  { key: "l3", name: "进阶", en: "L3", min: 30, weight: 35,  color: "#FFC958" },
  { key: "l4", name: "挑战", en: "L4", min: 45, weight: 55,  color: "#FFB020" },
  { key: "l5", name: "硬核", en: "L5", min: 60, weight: 80,  color: "#FF5A5F" },
  { key: "l6", name: "极限", en: "L6", min: 75, weight: 120, color: "#FF6B00" },
];

/** 旧 v1 四级 → v2 六级迁移映射 */
const DIFF_MIGRATE = { casual: "l1", inter: "l3", challenge: "l4", hardcore: "l5" };

/** 个人等级阶梯（经验值门槛） */
const LEVELS = [
  { name: "新手驴友", min: 0 },
  { name: "进阶驴友", min: 80 },
  { name: "资深驴友", min: 200 },
  { name: "硬核驴友", min: 400 },
  { name: "传说领队", min: 700 },
];

/** 队伍状态 */
const TEAM_STATUS = {
  RECRUITING: "招募中",
  FULL: "已满员",
  GOING: "已出发",
  DONE: "已完成",
  CANCELLED: "已取消",
};

/** 互评可选标签 */
const RATE_TAGS = ["靠谱领队", "节奏稳", "装备专业", "体力怪", "幽默有趣", "细心周到", "环保达人", "摄影担当"];

/** 互评维度 */
const RATE_DIMS = [
  { key: "stamina",  name: "体力" },
  { key: "punctual", name: "守时" },
  { key: "teamwork", name: "协作" },
  { key: "eco",      name: "环保意识" },
];

/** 路况类型：k = 奈史密斯修正系数，grade = 默认地形等级（G1-G6） */
const TERRAIN_TYPES = [
  { key: "paved",      name: "铺装石阶", k: 1.1,  grade: 1 },
  { key: "dirt",       name: "土路",     k: 1.0,  grade: 2 },
  { key: "gravel",     name: "碎石",     k: 0.75, grade: 3 },
  { key: "bushwhack",  name: "横切密灌", k: 0.6,  grade: 4 },
  { key: "technical",  name: "技术地形", k: 0.4,  grade: 5 },
  { key: "soft",       name: "松软沙雪", k: 0.65, grade: 3 },
];

/** 高山攀登等级 IFAS（进 T 分加成）
 * F 容易 / PD 略难 / AD 难 / D 很难 / TD 极难 / ED 非常难（ED1-ED4 递增）
 * 附坡度参照：PD≤45° · AD 45-65° · D 50-70° · TD 65-80° · ED 垂直冰壁/岩壁 */
const ALPINE_GRADES = [
  { key: "",    name: "无（非雪山）", bonus: 0 },
  { key: "F",   name: "F（容易）",    bonus: 0 },
  { key: "PD",  name: "PD（略难）",   bonus: 8 },
  { key: "PD+", name: "PD+（较难）",  bonus: 14 },
  { key: "AD",  name: "AD（难）",     bonus: 20 },
  { key: "AD+", name: "AD+（难+）",   bonus: 24 },
  { key: "D",   name: "D（很难）",    bonus: 28 },
  { key: "TD",  name: "TD（极难）",   bonus: 31 },
  { key: "ED1", name: "ED1（非常难）",bonus: 33 },
  { key: "ED2", name: "ED2（非常难）",bonus: 34 },
  { key: "ED3", name: "ED3（极其难）",bonus: 35 },
  { key: "ED4", name: "ED4（极其难）",bonus: 35 },
];

/** 地形等级参照系（路线详情展示）G3≈YDS2 / G4≈YDS3 / G5≈YDS4 / G6≈YDS4+/5 */
const GRADE_REF = { 1: "", 2: "", 3: "≈YDS2", 4: "≈YDS3", 5: "≈YDS4", 6: "≈YDS4+/5" };

/** 暴露风险 0=无 1=局部 2=长段 */
const EXPOSURE_OPTS = [
  { v: 0, name: "无暴露", score: 0 },
  { v: 1, name: "局部暴露", score: 3 },
  { v: 2, name: "长段暴露", score: 6 },
];

/** 下撤条件：0=每10km一处 1=10-20km一处 2=>20km或无 */
const RETREAT_OPTS = [
  { v: 0, name: "每10km有下撤点", score: 0 },
  { v: 1, name: "10-20km一处下撤", score: 2 },
  { v: 2, name: ">20km或无下撤", score: 5 },
];

/** 季节风险 0=常规 1=冬雨季 */
const SEASON_OPTS = [
  { v: 0, name: "常规季节", score: 0 },
  { v: 1, name: "冬季/雨季", score: 3 },
];

/** 队伍角色（登山分工）。levelReq：担任者用户等级下限（LEVELS 下标，-1=无要求） */
const TEAM_ROLES = [
  { key: "leader",   name: "领队",     icon: "crown", levelReq: 0, desc: "统筹全程（≥L4 队伍须资深驴友，≥L6 须硬核驴友）" },
  { key: "vice",     name: "副领队",   icon: "compass", levelReq: 1, desc: "协助领队决策（须进阶驴友以上）" },
  { key: "sweeper",  name: "收尾",     icon: "flag", levelReq: 1, desc: "压队保证无人掉队（宽松队伍可任意实名队员）" },
  { key: "navigator",name: "导航",     icon: "map", levelReq: -1, desc: "轨迹与寻路（无硬性要求）" },
  { key: "medic",    name: "医疗",     icon: "firstaid", levelReq: -1, desc: "须持有急救证书（hasFirstAidCert）" },
  { key: "camera",   name: "摄影",     icon: "camera", levelReq: -1, desc: "记录行程（无硬性要求）" },
  { key: "finance",  name: "财务",     icon: "wallet", levelReq: -1, desc: "AA 记账与结算（无硬性要求）" },
  { key: "gearman",  name: "公共装备管理员", icon: "backpack", levelReq: -1, desc: "公共装备分发与回收（无硬性要求）" },
];

/** 装备等级/范围枚举（装备编辑用） */
const GEAR_LEVELS = [
  { key: "required",    name: "必备" },
  { key: "recommended", name: "建议" },
  { key: "optional",    name: "可选" },
];
const GEAR_SCOPES = [
  { key: "personal", name: "个人" },
  { key: "group",    name: "公共" },
];

/** 装备库 8 大类（level: required 必备 / recommended 建议 / optional 可选；scope: personal 个人 / group 公共） */
const GEAR_LIBRARY = [
  // 服装三层
  { id: "pack",        name: "双肩包",             category: "服装三层", level: "required",   scope: "personal" },
  { id: "water1l",     name: "饮用水≥1L",          category: "服装三层", level: "required",   scope: "personal" },
  { id: "phone",       name: "手机",               category: "导航通讯", level: "required",   scope: "personal" },
  { id: "idcard",      name: "身份证",             category: "其他",     level: "required",   scope: "personal" },
  { id: "raincoat",    name: "雨衣",               category: "服装三层", level: "required",   scope: "personal" },
  { id: "baseLayer",   name: "速干底层",           category: "服装三层", level: "required",   scope: "personal" },
  { id: "midLayer",    name: "保暖中间层",         category: "服装三层", level: "recommended",scope: "personal" },
  { id: "hardshell",   name: "冲锋衣裤（硬壳）",   category: "服装三层", level: "recommended",scope: "personal" },
  { id: "downMid",     name: "羽绒中间层",         category: "服装三层", level: "recommended",scope: "personal" },
  // 导航通讯
  { id: "offlineMap",  name: "离线轨迹地图/路书",  category: "导航通讯", level: "recommended",scope: "personal" },
  { id: "radio",       name: "对讲机",             category: "导航通讯", level: "recommended",scope: "group"   },
  { id: "satComm",     name: "卫星通讯设备",       category: "导航通讯", level: "recommended",scope: "group"   },
  // 照明
  { id: "headlamp",    name: "头灯+备用电池",      category: "照明",     level: "recommended",scope: "personal" },
  // 急救
  { id: "firstAidKit", name: "个人急救包",         category: "急救",     level: "recommended",scope: "personal" },
  { id: "firstAidBig", name: "急救大包（公共）",   category: "急救",     level: "required",   scope: "group"   },
  // 补给
  { id: "food",        name: "路餐/补给",          category: "补给",     level: "required",   scope: "personal" },
  { id: "electrolyte", name: "电解质",             category: "补给",     level: "required",   scope: "personal" },
  { id: "stove",       name: "炉头+气罐",          category: "补给",     level: "required",   scope: "group"   },
  { id: "thermos",     name: "保温壶",             category: "补给",     level: "required",   scope: "personal" },
  // 庇护露营
  { id: "tent",        name: "帐篷（2人帐）",      category: "庇护露营", level: "required",   scope: "group"   },
  { id: "sleepBag",    name: "睡袋（温标按季节）", category: "庇护露营", level: "required",   scope: "personal" },
  { id: "sleepPad",    name: "防潮垫",             category: "庇护露营", level: "required",   scope: "personal" },
  // 技术装备
  { id: "trekPoles",   name: "登山杖",             category: "技术装备", level: "recommended",scope: "personal" },
  { id: "hikingShoes", name: "登山鞋",             category: "技术装备", level: "recommended",scope: "personal" },
  { id: "helmet",      name: "头盔",               category: "技术装备", level: "recommended",scope: "personal" },
  { id: "crampon",     name: "冰爪",               category: "技术装备", level: "recommended",scope: "personal" },
  { id: "iceAxe",      name: "冰镐",               category: "技术装备", level: "recommended",scope: "personal" },
  { id: "snowGoggle",  name: "雪镜",               category: "技术装备", level: "recommended",scope: "personal" },
  { id: "rope30",      name: "技术绳索 30m",       category: "技术装备", level: "optional",   scope: "group"   },
  { id: "dryBag",      name: "防水袋",             category: "技术装备", level: "recommended",scope: "personal" },
  { id: "emergencyBlk",name: "保温毯（救生毯）",   category: "急救",     level: "recommended",scope: "personal" },
  { id: "powerBank",   name: "备用电源≥10000mAh",  category: "导航通讯", level: "recommended",scope: "personal" },
  // 高海拔/健康
  { id: "downBag15",   name: "-15℃羽绒睡袋",      category: "庇护露营", level: "required",   scope: "personal" },
  { id: "hongjingtian",name: "红景天",             category: "其他",     level: "recommended",scope: "personal" },
  { id: "acetazolamide",name: "乙酰唑胺（遵医嘱）",category: "其他",     level: "recommended",scope: "personal" },
  { id: "oximeter",    name: "血氧仪",             category: "其他",     level: "recommended",scope: "group"   },
  // 夏季
  { id: "sunscreen",   name: "防晒 SPF50",         category: "其他",     level: "required",   scope: "personal" },
  { id: "sunHat",      name: "遮阳帽",             category: "服装三层", level: "required",   scope: "personal" },
  { id: "mosquitoRepel",name: "驱蚊/蛇药",         category: "其他",     level: "required",   scope: "personal" },
  // 冬季
  { id: "winterGlove", name: "保暖手套/帽子",      category: "服装三层", level: "required",   scope: "personal" },
];

/* ============================================================================
 * 装备管理系统（独立大类）：个人装备库 + 行囊（行程装备清单）
 * ========================================================================== */

/** 装备库分类（装备 tab 一级分类 + 详情「装备分类」字段） */
const GEAR_CATEGORIES = [
  { key: "clothing",    name: "衣物",     icon: "jacket" },
  { key: "electronics", name: "电子",     icon: "phone" },
  { key: "footwear",    name: "鞋靴",     icon: "boot" },
  { key: "accessory",   name: "配件",     icon: "glove" },
  { key: "hydration",   name: "水具",     icon: "droplet" },
  { key: "sleep",       name: "睡眠系统", icon: "sleep" },
  { key: "health",      name: "卫生保健", icon: "bottle" },
  { key: "firstaid",    name: "急救",     icon: "firstaid" },
  { key: "food",        name: "食品",     icon: "food" },
];

/** 包内分组/系统（行囊清单分组 + 背负占比条）—— v8 深绿 + 克莱因蓝 克制色板 */
const PACK_GROUPS = [
  { key: "pack",        name: "背包系统",   color: "#3FC970" },
  { key: "clothing",    name: "服装系统",   color: "#1F8A4D" },
  { key: "electronics", name: "电子设备",   color: "#1F8A4D" },
  { key: "tools",       name: "工具与配件", color: "#0E5C3A" },
  { key: "health",      name: "卫生与急救", color: "#D9A441" },
  { key: "supplies",    name: "补给",       color: "#5DD16E" },
];

/** 装备类型 */
const GEAR_TYPES = [
  { key: "basic",    name: "基础" },
  { key: "pro",      name: "进阶" },
  { key: "advanced", name: "专业" },
];

/** 行囊装备状态（5 态） */
const PACK_ITEM_STATUS = [
  { key: "pending",   name: "待处理", color: "#9AA0AA" },
  { key: "packed",    name: "已打包", color: "#3FC970" },
  { key: "buy_local", name: "当地买", color: "#3FC970" },
  { key: "arranged",  name: "已安排", color: "#FFB020" },
  { key: "missing",   name: "缺失",   color: "#FF5A5F" },
];

/** 本地存储键名（v2；v1 数据自动迁移） */
const DB_KEY = "yexing_db_v2";
const DB_KEY_V1 = "yexing_db_v1";

/**
 * 提审开关：正式提审前把 RELEASE 置为 true。
 * true 时将隐藏「演示账号一键登录」与「重置演示数据」等演示入口，避免被审核判为功能不完整。
 */
const RELEASE = true;

/**
 * 云开发环境 ID。
 * 留空 "" 时 cloud.isCloudEnabled() 返回 false，自动跳过所有云端读写（纯本地运行）。
 *
 * 当前已开通并填入真实环境 ID → teams / profiles 跨设备同步已启用。
 * CLOUD_COLLECTION / CLOUD_DOC_ID 用约定值（app_state / main），不用改。
 *
 * 环境 ID 本身不是密钥（随小程序包一起下发，抓包能看到），放代码里是安全的；
 * 真正要保密的是云开发控制台里的 API 密钥，那个绝不能进仓库。
 */
const CLOUD_ENV = "cloud1-d8g82w2z209d8b5ed";
const CLOUD_COLLECTION = "app_state";
const CLOUD_DOC_ID = "main";

module.exports = {
  ACTIVITY_TYPES: ACTIVITY_TYPES,
  DIFFICULTIES: DIFFICULTIES,
  DIFF_MIGRATE: DIFF_MIGRATE,
  LEVELS: LEVELS,
  TEAM_STATUS: TEAM_STATUS,
  RATE_TAGS: RATE_TAGS,
  RATE_DIMS: RATE_DIMS,
  TERRAIN_TYPES: TERRAIN_TYPES,
  ALPINE_GRADES: ALPINE_GRADES,
  GRADE_REF: GRADE_REF,
  EXPOSURE_OPTS: EXPOSURE_OPTS,
  RETREAT_OPTS: RETREAT_OPTS,
  SEASON_OPTS: SEASON_OPTS,
  TEAM_ROLES: TEAM_ROLES,
  GEAR_LEVELS: GEAR_LEVELS,
  GEAR_SCOPES: GEAR_SCOPES,
  GEAR_LIBRARY: GEAR_LIBRARY,
  GEAR_CATEGORIES: GEAR_CATEGORIES,
  PACK_GROUPS: PACK_GROUPS,
  GEAR_TYPES: GEAR_TYPES,
  PACK_ITEM_STATUS: PACK_ITEM_STATUS,
  DB_KEY: DB_KEY,
  DB_KEY_V1: DB_KEY_V1,
  RELEASE: RELEASE,
  CLOUD_ENV: CLOUD_ENV,
  CLOUD_COLLECTION: CLOUD_COLLECTION,
  CLOUD_DOC_ID: CLOUD_DOC_ID,
};
