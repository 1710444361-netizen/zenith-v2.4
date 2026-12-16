/** 路餐库 —— 助农直供（Trail Food · Farm Direct）
 *
 *  这一块和普通货架的最大区别：每一件都能追到村和合作社，
 *  价格构成写在明面上，平台抽成恒为 0。
 *
 *  字段约定：
 *   · aid      是否助农直供。true = 平台 0 抽成，售价 - 物流包材 = 农户结算价；
 *              false = 常规补给（冲剂/电解质这类必须工业化生产的），按正常毛利，页面上会明确区分，不混进助农口径。
 *   · farmerCut 农户结算价（元/份）。aid 商品恒等于 price - packCost。
 *   · packCost  物流 + 包材 + 品控（元/份）。不是平台收入，是硬成本。
 *   · origin/coop/farmer 产地、合作社、带动农户数 —— 助农叙事的三个锚点，缺一不可。
 *   · kcalPer100 / netG 用于把「带多少份」算成「补多少卡」，而不是拍脑袋推荐。
 *
 *  数据性质：产地与合作社为产品设计样例，正式上线前需替换为真实签约主体与结算凭证。
 */

export const FOOD_CATS = [
  { id: 'all', name: '全部' },
  { id: 'energy', name: '快碳能量' },
  { id: 'protein', name: '蛋白耐力' },
  { id: 'fruit', name: '果干维C' },
  { id: 'drink', name: '冲饮电解质' },
  { id: 'meal', name: '即食正餐' },
]

export const FOOD_ITEMS = [
  {
    id: 'tf-qingke',
    photo: '/food/food-qingke.jpg',
    name: '青稞能量棒',
    cat: 'energy',
    glyph: '🌾',
    aid: true,
    price: 16,
    packCost: 3,
    farmerCut: 13,
    unit: '袋 / 4 支 × 28g',
    netG: 112,
    kcalPer100: 412,
    p: 11, c: 63, f: 12, // 每 100g：蛋白 / 碳水 / 脂肪（g）
    origin: '青海 · 互助土族自治县',
    coop: '班彦村青稞种植合作社',
    farmer: '李卓玛 等 32 户',
    story: '海拔 2900m 的高原青稞，过去只能卖原粮，一斤不到两块。做成能量棒后，同样一斤青稞的收益涨了六倍。',
    why: '低 GI 碳水，行进中每 45 分钟来半支，血糖不坐过山车。',
    shelf: '常温 12 个月',
    stock: 420,
    sold: 2140,
    co2: 0.42, // 本地短链相对同类进口能量棒的减碳（kg CO₂e / 份）
    tags: ['低GI', '耐嚼不粘牙'],
    best: [0, 100],
  },
  {
    id: 'tf-yak',
    photo: '/food/food-yak.jpg',
    name: '风干牦牛肉条',
    cat: 'protein',
    glyph: '🥩',
    aid: true,
    price: 36,
    packCost: 6,
    farmerCut: 30,
    unit: '袋 / 100g',
    netG: 100,
    kcalPer100: 318,
    p: 52, c: 4, f: 11,
    origin: '西藏 · 那曲聂荣县',
    coop: '聂荣牧业合作社',
    farmer: '扎西 等 18 户牧民',
    story: '那曲牦牛出栏周期长，牧民以前只能等收购商压价。现在按订单量屠宰加工，一斤肉多卖 14 块。',
    why: '高蛋白低脂，营地晚餐和第二天早起那段最扛饿。',
    shelf: '常温 9 个月',
    stock: 180,
    sold: 980,
    co2: 0.31,
    tags: ['高蛋白', '耐储存'],
    best: [30, 100],
  },
  {
    id: 'tf-walnut',
    photo: '/food/food-walnut.jpg',
    name: '漾濞薄壳核桃仁',
    cat: 'protein',
    glyph: '🌰',
    aid: true,
    price: 24,
    packCost: 4,
    farmerCut: 20,
    unit: '袋 / 120g',
    netG: 120,
    kcalPer100: 646,
    p: 15, c: 14, f: 65,
    origin: '云南 · 大理漾濞县',
    coop: '光明村核桃合作社',
    farmer: '彝族 41 户',
    story: '漾濞核桃品质好但山路难走，中间商压价到每斤 6 元。直发后农户拿到 11 元，还不用自己背下山。',
    why: '单位重量热量最高的一类，克重敏感的长线首选。',
    shelf: '常温 8 个月（建议冷藏）',
    stock: 260,
    sold: 1260,
    co2: 0.36,
    tags: ['高热量', '好嚼'],
    best: [0, 100],
  },
  {
    id: 'tf-jujube',
    photo: '/food/food-jujube.jpg',
    name: '若羌灰枣（去核）',
    cat: 'fruit',
    glyph: '🫒',
    aid: true,
    price: 19,
    packCost: 4,
    farmerCut: 15,
    unit: '袋 / 150g',
    netG: 150,
    kcalPer100: 287,
    p: 3, c: 67, f: 0.4,
    origin: '新疆 · 巴州若羌县',
    coop: '铁干里克镇红枣合作社',
    farmer: '买买提 等 57 户',
    story: '若羌灰枣含糖量高，往年主要走批发市场。平台直连后，等外枣也能做成路餐装，损耗从 22% 降到 6%。',
    why: '天然果糖 + 钾，抽筋前兆时比糖块管用。',
    shelf: '常温 12 个月',
    stock: 380,
    sold: 3120,
    co2: 0.28,
    tags: ['补钾', '空口就能吃'],
    best: [0, 100],
  },
  {
    id: 'tf-goji',
    photo: '/food/food-goji.jpg',
    name: '中宁枸杞原浆条',
    cat: 'drink',
    glyph: '🫐',
    aid: true,
    price: 52,
    packCost: 10,
    farmerCut: 42,
    unit: '盒 / 10 条 × 20ml',
    netG: 200,
    kcalPer100: 96,
    p: 2, c: 21, f: 0.3,
    origin: '宁夏 · 中卫中宁县',
    coop: '舟塔乡枸杞合作社',
    farmer: '张建国 等 26 户',
    story: '枸杞鲜果不耐储，往年烂在地里的比例不低。做成原浆后，鲜果全部就地消化，采摘季多出 40 天用工。',
    why: '撕开即饮，抗氧化 + 补微量元素，高原干燥时比纯水舒服。',
    shelf: '常温 10 个月',
    stock: 118,
    sold: 760,
    co2: 0.24,
    tags: ['即饮', '不脏手'],
    best: [0, 80],
  },
  {
    id: 'tf-honey',
    photo: '/food/food-honey.jpg',
    name: '岷县高原蜂蜜条',
    cat: 'energy',
    glyph: '🍯',
    aid: true,
    price: 22,
    packCost: 4,
    farmerCut: 18,
    unit: '盒 / 6 条 × 15g',
    netG: 90,
    kcalPer100: 321,
    p: 0.4, c: 79, f: 0,
    origin: '甘肃 · 定西岷县',
    coop: '闾井镇中蜂养殖合作社',
    farmer: '王尕女 等 14 户',
    story: '岷县中蜂蜜一年只取一次，产量低卖不上价。改成定量小条后单价翻了一倍，还带动了 14 户新增蜂群。',
    why: '最快的糖源，低血糖发慌时 30 秒见效，急救包里也该放两条。',
    shelf: '常温 24 个月',
    stock: 300,
    sold: 1840,
    co2: 0.19,
    tags: ['快糖', '救命'],
    best: [0, 100],
  },
  {
    id: 'tf-mushroom',
    photo: '/food/food-mushroom.jpg',
    name: '野生菌菇汤包',
    cat: 'meal',
    glyph: '🍄',
    aid: true,
    price: 26,
    packCost: 5,
    farmerCut: 21,
    unit: '盒 / 3 包',
    netG: 90,
    kcalPer100: 268,
    p: 18, c: 42, f: 3,
    origin: '云南 · 楚雄南华县',
    coop: '五街镇菌农合作社',
    farmer: '罗桂英 等 63 户',
    story: '南华是「中国野生菌之乡」，但菌农只能卖鲜货，雨季一过收入归零。烘干做成汤包后，一季的货能卖一整年。',
    why: '晚上到营地烧一锅，热汤 + 钠，是防止失温和睡不好的第一道保险。',
    shelf: '常温 18 个月',
    stock: 150,
    sold: 640,
    co2: 0.33,
    tags: ['热食', '补钠'],
    best: [25, 100],
  },
  {
    id: 'tf-buckwheat',
    photo: '/food/food-buckwheat.jpg',
    name: '凉山苦荞脆饼',
    cat: 'energy',
    glyph: '🍘',
    aid: true,
    price: 16,
    packCost: 3,
    farmerCut: 13,
    unit: '袋 / 150g',
    netG: 150,
    kcalPer100: 356,
    p: 9, c: 71, f: 2.4,
    origin: '四川 · 凉山昭觉县',
    coop: '三岔河乡苦荞合作社',
    farmer: '吉克 等 48 户',
    story: '苦荞是彝族传统作物，产量稳但销路窄。合作社按平台订单扩种 300 亩，户均年增收 2600 元。',
    why: '咸口脆饼，吃腻甜的时候能救胃口，碎了也不浪费。',
    shelf: '常温 9 个月',
    stock: 320,
    sold: 1520,
    co2: 0.26,
    tags: ['咸口', '耐压'],
    best: [0, 100],
  },
  {
    id: 'tf-soy',
    photo: '/food/food-soy.jpg',
    name: '毕节高蛋白豆干',
    cat: 'protein',
    glyph: '🟫',
    aid: true,
    price: 18,
    packCost: 4,
    farmerCut: 14,
    unit: '袋 / 120g',
    netG: 120,
    kcalPer100: 218,
    p: 24, c: 9, f: 11,
    origin: '贵州 · 毕节大方县',
    coop: '大方豆制品合作社',
    farmer: '周明远 等 22 户',
    story: '大方豆干是地理标志产品，作坊式生产走不出县。标准化后进了户外渠道，22 户作坊合并成一个车间。',
    why: '植物蛋白 + 有嚼劲，比纯坚果便宜，长线预算友好。',
    shelf: '常温 6 个月',
    stock: 240,
    sold: 890,
    co2: 0.29,
    tags: ['植物蛋白', '便宜'],
    best: [0, 100],
  },
  {
    id: 'tf-mango',
    photo: '/food/food-mango.jpg',
    name: '百色芒果干',
    cat: 'fruit',
    glyph: '🥭',
    aid: true,
    price: 20,
    packCost: 4,
    farmerCut: 16,
    unit: '袋 / 110g',
    netG: 110,
    kcalPer100: 322,
    p: 2.4, c: 76, f: 0.8,
    origin: '广西 · 百色田东县',
    coop: '祥周镇芒果合作社',
    farmer: '黄志强 等 35 户',
    story: '田东芒果大量集中上市，果价一天一跌。做成干后错峰销售，果农不用再「一天卖完」。',
    why: '酸甜开胃，高温天食欲差的时候最容易吃下去。',
    shelf: '常温 10 个月',
    stock: 280,
    sold: 1120,
    co2: 0.22,
    tags: ['开胃', '酸甜'],
    best: [0, 85],
  },
  /* 以下为非助农的常规补给：工业化生产，无法追溯农户，页面上单独分区并标注，
     不与助农商品混算收益 —— 助农口径必须干净。 */
  {
    id: 'tf-elec',
    name: '电解质泡腾粉',
    cat: 'drink',
    glyph: '⚡',
    aid: false,
    price: 26,
    packCost: 9,
    farmerCut: 0,
    unit: '盒 / 12 片',
    netG: 96,
    kcalPer100: 180,
    p: 0, c: 44, f: 0,
    origin: '工业化生产',
    coop: '—',
    farmer: '—',
    story: '',
    why: '钠钾镁配比按出汗量设计，30℃ 以上或连续 4 小时以上必带。',
    shelf: '常温 24 个月',
    stock: 300,
    sold: 4200,
    co2: 0,
    tags: ['补钠', '防抽筋'],
    best: [0, 100],
  },
  {
    id: 'tf-freeze',
    name: '冻干杂粮饭',
    cat: 'meal',
    glyph: '🍚',
    aid: false,
    price: 24,
    packCost: 7,
    farmerCut: 0,
    unit: '袋 / 1 份',
    netG: 130,
    kcalPer100: 372,
    p: 12, c: 72, f: 3.6,
    origin: '工业化生产',
    coop: '—',
    farmer: '—',
    story: '',
    why: '热水泡 12 分钟成型，无炊具时的兜底正餐。',
    shelf: '常温 36 个月',
    stock: 220,
    sold: 1680,
    co2: 0,
    tags: ['免炊', '兜底'],
    best: [30, 100],
  },
]

export const FOOD_BY_ID = FOOD_ITEMS.reduce((m, it) => ((m[it.id] = it), m), {})

/** 每份可提供的热量 / 三大营养素 */
export function perPack(it) {
  const k = it.netG / 100
  return {
    kcal: Math.round(it.kcalPer100 * k),
    p: Math.round(it.p * k * 10) / 10,
    c: Math.round(it.c * k * 10) / 10,
    f: Math.round(it.f * k * 10) / 10,
    grams: it.netG,
  }
}

/**
 * 行程 → 路餐需求
 * 不是「推荐几包零食」，而是先算清这条线每天烧多少，行进补给该占多少。
 *
 *  · 平地热量：约 58 kcal / km（65kg 基准，按体重线性缩放）
 *  · 爬升热量：约 0.72 kcal / m 爬升（含负重经验修正）
 *  · 基础代谢：1500 kcal / 天（睡眠 + 静息）
 *  · 行进补给占比：45%（其余落在早餐、营地晚餐与恢复）
 */
export function trailFuelDemand({ days = 1, distanceKm = 0, ascentM = 0, weightKg = 65 } = {}) {
  const d = Math.max(1, days)
  const k = Math.max(0.6, weightKg / 65 || 1)
  const perDayKm = distanceKm / d
  const perDayUp = ascentM / d
  const move = perDayKm * 58 * k + perDayUp * 0.72 * k
  const dailyBurn = Math.round(1500 + move)
  const trailKcal = Math.round((dailyBurn * 0.45) / 10) * 10
  return {
    dailyBurn,
    trailKcal, // 每天需要在路上补的热量
    totalKcal: trailKcal * d,
    carbG: Math.round((trailKcal * 0.55) / 4),
    proteinG: Math.round((trailKcal * 0.2) / 4),
    fatG: Math.round((trailKcal * 0.25) / 9),
    waterL: Math.round(((move / 1000) * 0.55 + perDayUp * 0.0012) * 10) / 10, // 每日饮水（L）
  }
}

/**
 * 按需求配一份路餐清单：优先把碳水缺口补齐，再补蛋白，最后用快糖与热食兜底。
 * 返回每项的份数与汇总（总热量 / 总重 / 总价 / 其中直接进农户口袋多少）。
 */
export function recommendTrailFood(plan = {}) {
  const { days = 1, distanceKm = 0, ascentM = 0, score = 0, weightKg = 65 } = plan
  const need = trailFuelDemand({ days, distanceKm, ascentM, weightKg })
  const d = Math.max(1, days)
  const target = {
    kcal: need.totalKcal,
    carbG: need.carbG * d,
    proteinG: need.proteinG * d,
  }

  const picks = []
  const used = {}
  let kcal = 0
  let carb = 0
  let protein = 0

  const take = (it, qty) => {
    if (qty <= 0) return
    const p = perPack(it)
    used[it.id] = (used[it.id] || 0) + qty
    kcal += p.kcal * qty
    carb += p.c * qty
    protein += p.p * qty
    const hit = picks.find((x) => x.item.id === it.id)
    if (hit) hit.qty += qty
    else picks.push({ item: it, qty, ...p })
  }

  const avail = (cat) =>
    FOOD_ITEMS.filter((it) => {
      const [lo, hi] = it.best || [0, 100]
      return it.cat === cat && score >= lo && score <= hi
    })

  /* 配比原则：商品整袋卖、拆不开，所以按「总热量不超过目标的 115%」做取舍，
     而不是按碳水、蛋白分别凑够数 —— 后者会让清单热量翻倍，背不动。
     顺序：快碳打底 → 蛋白恢复 → 果干/冲饮补微量元素 → 多日线才加热食。 */
  const budget = target.kcal
  const cap = budget * 1.15
  const fits = (it, qty) => kcal + perPack(it).kcal * qty <= cap
  const fitQty = (it, want) => {
    let q = Math.max(1, want)
    while (q > 1 && !fits(it, q)) q -= 1
    return fits(it, q) ? q : 0
  }

  // 1) 快碳打底：约占预算一半
  const energy = avail('energy').sort((a, b) => b.kcalPer100 - a.kcalPer100)
  if (energy.length) {
    const it = energy[0]
    const q = fitQty(it, Math.round((budget * 0.5) / Math.max(1, perPack(it).kcal)) || 1)
    if (q) take(it, Math.min(3, q))
  }
  // 2) 蛋白：够一次恢复的量，最多 2 份
  const proteinPool = avail('protein').sort((a, b) => b.p - a.p)
  for (const it of proteinPool) {
    if (protein >= target.proteinG * 0.5) break
    const p = perPack(it)
    const want = protein + p.p < target.proteinG * 0.5 ? 2 : 1
    const q = fitQty(it, want)
    if (q) take(it, q)
  }
  // 3) 果干与冲饮：有空间就补，优先热量低的，免得挤掉正餐
  ;[
    { cat: 'fruit', n: 1 },
    { cat: 'drink', n: 1 },
  ].forEach((g) => {
    const it = avail(g.cat)
      .sort((a, b) => perPack(a).kcal - perPack(b).kcal)
      .find((x) => fits(x, g.n))
    if (it) take(it, g.n)
  })
  // 4) 多日线才加热食：单日轻装带汤包是负担
  if (d >= 2 && score >= 25) {
    const it = avail('meal')
      .sort((a, b) => perPack(a).kcal - perPack(b).kcal)
      .find((x) => fits(x, 1))
    if (it) take(it, 1)
  }

  let price = 0
  let farmerCut = 0
  let packCost = 0
  let aidPrice = 0 // 只统计助农商品：价格构成的百分比必须以助农部分为分母，
  let aidPack = 0 // 否则常规补给会把「农户占比」算低，等于自己抹黑自己
  let normalPrice = 0
  let weightG = 0
  let co2 = 0
  let aidCount = 0
  picks.forEach((x) => {
    price += x.item.price * x.qty
    farmerCut += x.item.farmerCut * x.qty
    packCost += x.item.packCost * x.qty
    if (x.item.aid) {
      aidPrice += x.item.price * x.qty
      aidPack += x.item.packCost * x.qty
    } else {
      normalPrice += x.item.price * x.qty
    }
    weightG += x.grams * x.qty
    co2 += (x.item.co2 || 0) * x.qty
    if (x.item.aid) aidCount += x.qty
  })

  const totalItems = picks.reduce((m, x) => m + x.qty, 0)
  return {
    need,
    target,
    picks,
    total: {
      kcal,
      price,
      farmerCut,
      packCost,
      aidPrice,
      aidPack,
      normalPrice,
      platform: 0, // 平台抽成恒为 0，写死在这里，页面直接读
      weightG,
      co2: Math.round(co2 * 10) / 10,
      items: totalItems,
      aidRatio: totalItems ? Math.round((aidCount / totalItems) * 100) : 0,
      coverage: target.kcal ? Math.min(999, Math.round((kcal / target.kcal) * 100)) : 0,
    },
  }
}

/** 一件商品的价格构成（元），用于页面上的「钱去哪了」条 */
export function splitPrice(it) {
  const pack = it.packCost || 0
  const farmer = it.aid ? Math.max(0, it.price - pack) : 0
  const platform = it.aid ? 0 : Math.max(0, it.price - pack) // 非助农商品为常规毛利
  return { farmer, pack, platform, price: it.price }
}

/** 农户结算占比（助农商品才有意义） */
export function farmerRatio(it) {
  if (!it.aid) return 0
  return Math.round((it.farmerCut / it.price) * 100)
}
