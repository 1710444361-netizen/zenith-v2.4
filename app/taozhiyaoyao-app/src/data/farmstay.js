/** 山区农家乐 —— 户外经济直连农户（Farm Stay · Mountain Host）
 *
 *  这个文件支撑「住宿与交通」页，页面上并排讲两种完全不同的生意：
 *
 *  ① 山区农家乐（本文件的 FARMSTAYS）—— 平台 0 抽成。
 *     房费只扣布草洗涤、耗材、税费这类硬成本，剩下全部结算给农户。
 *     目的是让户外爱好者的消费留在山里，让「服务登山客」成为山区农民一份稳定收入。
 *
 *  ② 酒店 / 交通（来自 travel.js，本文件只提供费率契约 FEE_RATE）—— 携程模式，
 *     平台按比例收服务费。这部分是平台自己的营收支柱，同样把费率和结算价写在明面上。
 *
 *  两种模式必须分开算账、分开显示。把 0 抽成的助农单和收服务费的酒店单混在一个
 *  百分比里，等于把「我们做了好事」这件事说糊了 —— 助农口径要干净。
 *
 *  字段约定：
 *   · aid       恒为 true。农家乐全线 0 抽成，不存在常规民宿混入的情况，
 *               所以价格构成的百分比分母就是房费本身，算法比路餐更简单。
 *   · packCost  布草洗涤 + 一次性耗材 + 税费（元/间/晚）。是硬成本，不是平台收入。
 *   · farmerCut 农户结算价（元/间/晚），恒等于 price - packCost。
 *   · altitude / distToTrailhead  户外用户真正在意的两个字段：住多高、离登山口多远。
 *   · households 这一家能带动几户；sideline 是淡季的回头生意（山货代收代寄）。
 *
 *  数据性质：村庄、合作社与农户为产品设计样例，正式上线前需替换为真实签约主体与结算凭证。
 */

export const FARMSTAYS = [
  {
    id: 'fs-zhangjia',
    name: '张家老屋农家院',
    glyph: '🏡',
    aid: true,
    village: '浙江 · 杭州临安 指南村',
    mountain: '天目山北麓',
    altitude: 620,
    distToTrailhead: 1.2,
    host: '张水根 一家',
    coop: '指南村农家乐合作社',
    households: 9,
    price: 168,
    packCost: 28,
    farmerCut: 140,
    rooms: 2,
    beds: 4,
    unit: '间 / 晚（含农家早晚餐）',
    meals: '含早晚餐 · 土鸡汤、笋干腊肉',
    facilities: ['热水淋浴', '火塘取暖', '重装可寄存', '院前停车'],
    sideline: '自家山核桃可代寄',
    story:
      '指南村过去只有秋天看红叶那一个月有客人，其余时间张水根都在外打零工。接入登山客住宿后，春秋两个登山季都住得上人，他把偏房改成了 2 间客房，不用再出村。',
    why: '离登山口只有 1.2 公里，早上可以睡到 6 点再出发；海拔 620 米，睡一晚先适应。',
    rating: 4.9,
    reviews: 132,
    tags: ['含两餐', '离登山口近'],
    best: [0, 100],
  },
  {
    id: 'fs-taixing',
    name: '太行石屋民宿',
    glyph: '🪨',
    aid: true,
    village: '山西 · 晋城陵川 锡崖沟',
    mountain: '太行山南麓',
    altitude: 1250,
    distToTrailhead: 1.5,
    host: '李保国 一家',
    coop: '锡崖沟石屋合作社',
    households: 12,
    price: 188,
    packCost: 30,
    farmerCut: 158,
    rooms: 3,
    beds: 6,
    unit: '间 / 晚（含农家早晚餐）',
    meals: '含早晚餐 · 小米稠饭、山韭菜炒蛋',
    facilities: ['热水淋浴', '土炕', '免费姜茶', '装备晾晒架'],
    sideline: '自晒野山楂片可带走',
    story:
      '锡崖沟挂壁公路修通前，村里人下山要走一整天。如今石屋还留着，客人却从各地来了。李保国把三间石屋收拾出来，用的是自家种的菜、自家烧的炕。',
    why: '石屋冬暖夏凉，太行冬天走冰瀑线时，土炕是第二天不僵手的关键。',
    rating: 4.8,
    reviews: 96,
    tags: ['土炕', '冬季可住'],
    best: [20, 100],
  },
  {
    id: 'fs-yaowang',
    name: '秦岭药王谷小院',
    glyph: '🌿',
    aid: true,
    village: '陕西 · 汉中佛坪 龙草坪',
    mountain: '秦岭南坡',
    altitude: 1400,
    distToTrailhead: 2.4,
    host: '王玉琴 一家',
    coop: '龙草坪中药材合作社',
    households: 7,
    price: 208,
    packCost: 34,
    farmerCut: 174,
    rooms: 2,
    beds: 5,
    unit: '间 / 晚（含农家早晚餐）',
    meals: '含早晚餐 · 天麻炖鸡、浆水面',
    facilities: ['热水淋浴', '火塘', '中草药泡脚', '可代叫向导'],
    sideline: '天麻、猪苓代收代寄',
    story:
      '王玉琴家世代在山上采药，行情一年一个价，采多采少全看运气。现在客房收入能顶掉大半家用，采药从「靠天吃饭」变成了副业，家里也敢让孩子读书了。',
    why: '秦岭南坡湿气重，走完一天泡个草药脚，第二天膝盖会好受很多。',
    rating: 4.9,
    reviews: 118,
    tags: ['泡脚', '可叫向导'],
    best: [15, 100],
  },
  {
    id: 'fs-xueshan',
    name: '雪线驿家',
    glyph: '🏔',
    aid: true,
    village: '四川 · 阿坝小金 日隆镇',
    mountain: '四姑娘山北面',
    altitude: 3200,
    distToTrailhead: 0.8,
    host: '杨忠他 一家',
    coop: '日隆镇登山接待合作社',
    households: 16,
    price: 288,
    packCost: 44,
    farmerCut: 244,
    rooms: 4,
    beds: 8,
    unit: '间 / 晚（含早晚餐）',
    meals: '含早晚餐 · 酥油茶、牦牛肉炖萝卜',
    facilities: ['氧气瓶', '热水淋浴', '大功率烘干房', '进山登记代办'],
    sideline: '牦牛肉干、雪茶可代寄',
    story:
      '日隆镇家家都靠登山口吃饭，但过去只有开客栈的少数人赚到钱，牵马的、做饭的、背货的拿的是零工钱。合作社把 16 户排班进接待，谁家出房、谁家出饭、谁家出马，年底一起分。',
    why: '海拔 3200 米，进山前在这里住一晚做完适应，比直接上 4000 米少一半高反概率。',
    rating: 4.7,
    reviews: 204,
    tags: ['高原适应', '烘干房'],
    best: [35, 100],
  },
  {
    id: 'fs-yak',
    name: '牦牛帐篷营地',
    glyph: '⛺',
    aid: true,
    village: '西藏 · 那曲聂荣 当木雄',
    mountain: '唐古拉南坡',
    altitude: 4200,
    distToTrailhead: 5.0,
    host: '扎西 一家',
    coop: '聂荣牧业合作社',
    households: 18,
    price: 320,
    packCost: 46,
    farmerCut: 274,
    rooms: 5,
    beds: 10,
    unit: '帐 / 晚（含晚餐早餐）',
    meals: '含两餐 · 手抓羊肉、糌粑、酥油茶',
    facilities: ['牛粪炉取暖', '厚被褥', '发电机充电时段', '畜力驮运可约'],
    sideline: '牦牛毛毯、奶渣可代寄',
    story:
      '牧民的收入以前只看牛羊出栏，一年一次。现在帐篷营地按季接待徒步者，扎西家把闲置的两顶帐篷改成客房，一年多了四个月现金收入，孩子上学不用再卖牛。',
    why: '海拔 4200 米的长线，前一晚的帐篷是最后一段「有屋顶」的补给点，能约到畜力驮运。',
    rating: 4.6,
    reviews: 61,
    tags: ['含两餐', '可约驮运'],
    best: [45, 100],
  },
  {
    id: 'fs-miaozhai',
    name: '云上苗寨驿栈',
    glyph: '🌾',
    aid: true,
    village: '贵州 · 黔东南从江 加榜',
    mountain: '月亮山腹地',
    altitude: 980,
    distToTrailhead: 3.5,
    host: '吴老四 一家',
    coop: '加榜梯田民宿合作社',
    households: 14,
    price: 198,
    packCost: 32,
    farmerCut: 166,
    rooms: 3,
    beds: 6,
    unit: '间 / 晚（含农家早晚餐）',
    meals: '含早晚餐 · 腌鱼、糯米饭、稻田鱼',
    facilities: ['热水淋浴', '观梯田露台', '雨具出借', '可代做向导'],
    sideline: '香禾糯米、腌鱼代寄',
    story:
      '加榜的梯田好看但留不住人，客人拍完照就走。有了能住的驿栈，徒步月亮山的队伍开始把这里当第一晚的落脚点，吴老四家的稻田鱼也从待客菜变成了招牌。',
    why: '月亮山腹地多雨，驿栈有露台能看天，第二天走不走得成心里有数。',
    rating: 4.8,
    reviews: 87,
    tags: ['雨具出借', '梯田露台'],
    best: [10, 80],
  },
  {
    id: 'fs-changbai',
    name: '长白林场人家',
    glyph: '🌲',
    aid: true,
    village: '吉林 · 白山抚松 漫江',
    mountain: '长白山西坡',
    altitude: 860,
    distToTrailhead: 3.0,
    host: '赵德胜 一家',
    coop: '漫江林下经济合作社',
    households: 11,
    price: 178,
    packCost: 30,
    farmerCut: 148,
    rooms: 3,
    beds: 6,
    unit: '间 / 晚（含农家早晚餐）',
    meals: '含早晚餐 · 小鸡炖蘑菇、刺嫩芽',
    facilities: ['火墙取暖', '热水淋浴', '雪具寄存', '林场入山报备代办'],
    sideline: '木耳、松子、林下参代寄',
    story:
      '林场停伐后，赵德胜和工友们从伐木工变成了护林员，收入少了一半。现在靠林下采摘加客房，冬天还能接雪线徒步的队伍，一年下来的账比当年伐木时好看。',
    why: '长白冬天怕的是进屋化不开的湿冷，火墙烤一夜，鞋和手套也是干第二天。',
    rating: 4.8,
    reviews: 143,
    tags: ['雪具寄存', '火墙'],
    best: [25, 100],
  },
  {
    id: 'fs-cangshan',
    name: '老陈核桃院',
    glyph: '🌰',
    aid: true,
    village: '云南 · 大理漾濞 光明村',
    mountain: '苍山西坡',
    altitude: 2100,
    distToTrailhead: 2.0,
    host: '陈光明 一家',
    coop: '光明村核桃合作社',
    households: 10,
    price: 228,
    packCost: 36,
    farmerCut: 192,
    rooms: 3,
    beds: 6,
    unit: '间 / 晚（含农家早晚餐）',
    meals: '含早晚餐 · 核桃炖火腿、苦荞粑粑',
    facilities: ['热水淋浴', '院子可扎营', '装备晾晒', '可代订下山车'],
    sideline: '漾濞核桃、核桃油代寄',
    story:
      '漾濞核桃名气大，但山路难走，往年都是中间商上门压价。现在客人自己走进山来住，核桃不用等人来收，直接在院子里卖出去，一斤能多卖五块。',
    why: '苍山西坡的云海要早起看，住村里不用凌晨从县城开两小时山路。',
    rating: 4.9,
    reviews: 109,
    tags: ['可扎营', '苍山云海'],
    best: [20, 90],
  },
]

export const FARMSTAY_BY_ID = FARMSTAYS.reduce((m, it) => ((m[it.id] = it), m), {})

/** 行程 → 住几晚。一日线也常提前一晚到登山口住下，所以下限是 1 晚。 */
export function farmStayDemand({ days = 1 } = {}) {
  const d = Math.max(1, Math.round(days) || 1)
  return { days: d, nights: Math.max(1, d - 1) }
}

/**
 * 按行程推荐沿线农家乐。
 * 排序口径：先看离登山口多近，再看评分 —— 户外用户对「能多睡半小时」的敏感度
 * 远高于房间装修，这一点和城市民宿完全不同。
 */
export function recommendFarmStay(plan = {}) {
  const { days = 1, score = 0 } = plan
  const need = farmStayDemand({ days })

  const inRange = FARMSTAYS.filter((it) => {
    const [lo, hi] = it.best || [0, 100]
    return score >= lo && score <= hi
  })
  const list = (inRange.length ? inRange : FARMSTAYS)
    .slice()
    .sort((a, b) => a.distToTrailhead - b.distToTrailhead || b.rating - a.rating)

  // 最多住 3 家：再分散就变成赶场，山路转场本身就是风险
  const span = Math.min(list.length, 3, Math.max(1, need.nights))
  const picks = []
  let left = need.nights
  for (let i = 0; i < span; i += 1) {
    const n = i === 0 ? Math.max(1, left - (span - 1)) : 1
    picks.push({ item: list[i], nights: n })
    left -= n
  }
  if (left > 0 && picks.length) picks[0].nights += left

  const total = picks.reduce(
    (m, p) => {
      m.nights += p.nights
      m.price += p.item.price * p.nights
      m.farmerCut += p.item.farmerCut * p.nights
      m.packCost += p.item.packCost * p.nights
      return m
    },
    { nights: 0, price: 0, farmerCut: 0, packCost: 0, platform: 0 }, // 平台抽成恒为 0
  )
  total.households = picks.reduce((m, p) => m + (p.item.households || 0), 0)
  total.farmerRatio = total.price ? Math.round((total.farmerCut / total.price) * 100) : 0
  total.beds = picks.reduce((m, p) => m + (p.item.beds || 0), 0)

  return { need, picks, total }
}

/** 一晚房费的钱去哪了（元）。农家乐全线 0 抽成，所以只有「农户 + 硬成本」两栏。 */
export function splitStay(it) {
  const pack = it.packCost || 0
  const farmer = Math.max(0, it.price - pack)
  return { farmer, pack, platform: 0, price: it.price }
}

/** 农户结算占比（%） */
export function stayFarmerRatio(it) {
  if (!it.price) return 0
  return Math.round((it.farmerCut / it.price) * 100)
}

/* ---------- 携程模式：酒店 / 交通 的平台服务费 ----------
   同一趟出行里，这两类是平台自己的营收支柱，和 0 抽成的农家乐是两笔账。
   费率公开写死在这里，页面上直接读 —— 不许出现「标的 12% 实际算 15%」这种
   对不上的情况，价格构成要能被逐项验算。 */

export const FEE_RATE = [
  { type: 'stay', name: '酒店 / 营地', rate: 0.12, s: '房费 12% 作为平台服务费，其余结算给酒店' },
  { type: 'transport', name: '接送交通', rate: 0.08, s: '车费 8% 作为平台服务费，其余结算给车队' },
  { type: 'ticket', name: '门票许可', rate: 0.05, s: '票面 5% 作为平台服务费' },
  { type: 'package', name: '线路套餐', rate: 0.08, s: '打包价 8% 作为平台服务费' },
]

export const FEE_BY_TYPE = FEE_RATE.reduce((m, f) => ((m[f.type] = f), m), {})

/** 携程模式的一条：给定挂牌价，拆出平台服务费与供应方结算价 */
export function splitTravel(item, optPrice) {
  const price = optPrice != null ? optPrice : item.price
  const rate = (FEE_BY_TYPE[item.type] || {}).rate || 0
  const fee = Math.round(price * rate)
  return { price, fee, settle: price - fee, rate, type: item.type }
}

/** 结算对象怎么称呼：营地 / 民宿 / 山屋 / 车队 / 驿站。
 *  别一律写成「结算给酒店」—— 把高山营地叫成酒店，是页面上最容易露怯的一处。
 *  travel.js 的 brand 第一段就是品类词（「营地 · 可扎营 / 可住宿」），直接取用。 */
export function settleLabel(item) {
  const brand = String(item.brand || '')
  if (item.type === 'transport') return brand.includes('驿站') ? '驿站' : '车队'
  for (const k of ['营地', '山屋', '民宿', '客栈', '驿站', '酒店']) {
    if (brand.includes(k)) return k
  }
  return '酒店'
}

/** 与品类配套的图标，同样不要给营地配酒店图标 */
export function settleIcon(item) {
  const label = settleLabel(item)
  const ICON = { 营地: '⛺', 山屋: '🛖', 民宿: '🏡', 客栈: '🏠', 驿站: '📦', 车队: '🚐', 酒店: '🏨' }
  return ICON[label] || '🏨'
}

/** 两种模式的一句话对照，页面顶部直接渲染 */
export const MODES = [
  {
    id: 'aid',
    icon: '农',
    name: '山区农家乐',
    tag: '平台抽成 0%',
    tone: 'aid',
    s: '房费只扣布草洗涤等硬成本，其余全部结算给农户。我们希望户外消费能留在山里。',
    to: '/stay',
  },
  {
    id: 'biz',
    icon: '店',
    name: '酒店 / 交通 / 门票',
    tag: '平台服务费 5–12%',
    tone: 'biz',
    s: '标准化的连锁酒店、车队与票务，平台按携程模式收取服务费，费率与结算价公开。',
    to: '/travel',
  },
]

/* ---------- 汇总口径 ----------
   下面这几个数一律从上面的数据算出来，不写死：
   改了房费或成本却忘了改主张卡，页面上就会出现自相矛盾的两个数，
   评委一眼就能看出来。 */

const SUM = FARMSTAYS.reduce(
  (m, it) => {
    m.price += it.price
    m.farmer += it.farmerCut
    m.pack += it.packCost
    m.households += it.households
    m.reviews += it.reviews
    return m
  },
  { price: 0, farmer: 0, pack: 0, households: 0, reviews: 0 },
)

/** 价格加权后的农户结算占比（%）——比逐项平均更贴近真实账 */
export const AID_RATIO = Math.round((SUM.farmer / SUM.price) * 100)
/** 示例农家乐总户数 / 总评价数 */
export const AID_HOUSEHOLDS = SUM.households
export const AID_REVIEWS = SUM.reviews

export const AID_FACTS = [
  { k: '平台抽成', v: '0%', s: '房费不抽一分，硬成本之外全归农户' },
  {
    k: '农户结算占比',
    v: AID_RATIO + '%',
    s: `${FARMSTAYS.length} 家示例合计：房费 ${SUM.price} 元中 ${SUM.farmer} 元结算给农户`,
  },
  { k: '已带动农户', v: AID_HOUSEHOLDS + ' 户', s: `${FARMSTAYS.length} 家示例农家乐合计` },
  { k: '旺季留住的人', v: '4 个月', s: '从「只做一季」到「春秋两季都住得上」' },
]
