/** 装包数据：背包分区 + 装备库
 *  分区按真实登山包结构划分，cg 是该分区在包内的相对高度（0=最上，1=最下），
 *  用来算整包重心，进而给出「上坡费力 / 下坡前冲」这类提示。 */

export const PACK_ZONES = [
  {
    id: 'lid',
    name: '顶包',
    sub: '随手可取',
    hint: '地图、手套、防晒、路餐 —— 不卸包就能拿到的东西',
    capL: 4,
    cg: 0.06,
  },
  {
    id: 'upper',
    name: '主仓上层',
    sub: '白天要用',
    hint: '备用衣、雨具、当天补给 —— 轻的放上面',
    capL: 11,
    cg: 0.3,
  },
  {
    id: 'lower',
    name: '主仓下层',
    sub: '重物贴背',
    hint: '水、食物、炊具、工具 —— 重的、沉的压在这里，重心才稳',
    capL: 14,
    cg: 0.62,
  },
  {
    id: 'sleep',
    name: '睡袋仓',
    sub: '包底专用',
    hint: '睡袋、睡垫 —— 只用一次、不常翻的东西',
    capL: 8,
    cg: 0.9,
  },
  {
    id: 'side',
    name: '侧袋',
    sub: '行进中取用',
    hint: '水壶、登山杖 —— 走着就能拿',
    capL: 3,
    cg: 0.55,
  },
  {
    id: 'ext',
    name: '外挂',
    sub: '不贴身',
    hint: '帐篷、冰爪、头盔、绳 —— 越少越好，外挂多了重心外飘',
    capL: 7,
    cg: 0.55,
    far: true,
  },
]

export const PACK_GEAR = [
  // 穿着（不占包内容积，但计入负重）
  { id: 'g-shoes', name: '登山鞋', g: '鞋', weightG: 1100, volumeL: 0, cat: 'wear', best: 'ext', photo: 'gear-boots', emoji: '🥾' },
  { id: 'g-shell', name: '冲锋衣', g: '衣', weightG: 480, volumeL: 2, cat: 'wear', best: 'upper', photo: 'gear-layering', emoji: '🧥' },
  { id: 'g-down', name: '羽绒服', g: '绒', weightG: 350, volumeL: 3, cat: 'wear', best: 'upper', emoji: '🧥' },
  { id: 'g-sock', name: '备用袜 ×2', g: '袜', weightG: 120, volumeL: 0.3, cat: 'wear', best: 'lid', emoji: '🧦' },

  // 睡眠
  { id: 'g-bag', name: '睡袋 -5℃', g: '袋', weightG: 1200, volumeL: 8, cat: 'sleep', best: 'sleep', photo: 'gear-sleepbag', emoji: '🛌' },
  { id: 'g-mat', name: '充气睡垫', g: '垫', weightG: 450, volumeL: 4, cat: 'sleep', best: 'sleep', emoji: '🛏️' },
  { id: 'g-tent', name: '双人帐篷', g: '帐', weightG: 1800, volumeL: 6, cat: 'sleep', best: 'ext', photo: 'gear-tent', emoji: '⛺' },
  { id: 'g-lamp', name: '营地灯', g: '灯', weightG: 120, volumeL: 0.3, cat: 'sleep', best: 'lid', emoji: '💡' },

  // 炊事
  { id: 'g-stove', name: '分体炉头', g: '炉', weightG: 90, volumeL: 0.5, cat: 'cook', best: 'lower', photo: 'gear-stove', emoji: '🔥' },
  { id: 'g-gas', name: '气罐 230g', g: '气', weightG: 370, volumeL: 0.7, cat: 'cook', best: 'lower', emoji: '⛽' },
  { id: 'g-pot', name: '套锅 + 餐具', g: '锅', weightG: 280, volumeL: 1.2, cat: 'cook', best: 'lower', emoji: '🍳' },
  { id: 'g-food', name: '路餐 3 日', g: '餐', weightG: 1500, volumeL: 4, cat: 'cook', best: 'lower', emoji: '🍫' },

  // 饮水
  { id: 'g-bladder', name: '水袋 2L', g: '水', weightG: 2000, volumeL: 2, cat: 'water', best: 'lower', photo: 'gear-water', emoji: '💧' },
  { id: 'g-thermos', name: '保温壶 1L', g: '壶', weightG: 600, volumeL: 1, cat: 'water', best: 'side', emoji: '🍶' },
  { id: 'g-purify', name: '净水片 / 滤芯', g: '净', weightG: 40, volumeL: 0.1, cat: 'water', best: 'lid', emoji: '💊' },

  // 安全
  { id: 'g-firstaid', name: '急救包', g: '救', weightG: 320, volumeL: 1, cat: 'safety', best: 'lid', emoji: '⛑️' },
  { id: 'g-blanket', name: '应急毯', g: '毯', weightG: 60, volumeL: 0.3, cat: 'safety', best: 'lid', emoji: '🧣' },
  { id: 'g-whistle', name: '哨子', g: '哨', weightG: 20, volumeL: 0.05, cat: 'safety', best: 'lid', emoji: '📣' },
  { id: 'g-helmet', name: '头盔', g: '盔', weightG: 380, volumeL: 0, cat: 'safety', best: 'ext', photo: 'gear-helmet', emoji: '🪖' },

  // 导航通讯
  { id: 'g-head', name: '头灯 + 电池', g: '灯', weightG: 180, volumeL: 0.3, cat: 'navi', best: 'lid', photo: 'gear-headlamp', emoji: '🔦' },
  { id: 'g-power', name: '充电宝 1 万', g: '电', weightG: 220, volumeL: 0.4, cat: 'navi', best: 'upper', emoji: '🔋' },
  { id: 'g-map', name: '地图 + 指北针', g: '图', weightG: 120, volumeL: 0.2, cat: 'navi', best: 'lid', emoji: '🧭' },
  { id: 'g-radio', name: '对讲机', g: '话', weightG: 280, volumeL: 0.4, cat: 'navi', best: 'lid', emoji: '📻' },

  // 绳索技术
  { id: 'g-rope', name: '主绳 50m', g: '绳', weightG: 3200, volumeL: 9, cat: 'rope', best: 'upper', photo: 'gear-rope', emoji: '🪢' },
  { id: 'g-sling', name: '扁带 + 主锁', g: '带', weightG: 600, volumeL: 1, cat: 'rope', best: 'upper', photo: 'gear-trad-sling', emoji: '🔗' },
  { id: 'g-crampon', name: '冰爪', g: '爪', weightG: 900, volumeL: 2, cat: 'rope', best: 'lower', photo: 'gear-crampon', emoji: '❄️' },
  { id: 'g-axe', name: '冰镐', g: '镐', weightG: 450, volumeL: 0, cat: 'rope', best: 'ext', photo: 'gear-axe', emoji: '⛏️' },

  // 杂物
  { id: 'g-towel', name: '洗漱包', g: '洗', weightG: 200, volumeL: 0.5, cat: 'misc', best: 'lower', emoji: '🧴' },
  { id: 'g-glove', name: '手套', g: '手', weightG: 120, volumeL: 0.3, cat: 'misc', best: 'lid', emoji: '🧤' },
  { id: 'g-trash', name: '垃圾袋', g: '袋', weightG: 30, volumeL: 0.1, cat: 'misc', best: 'lid', emoji: '🗑️' },
  { id: 'g-trek', name: '登山杖', g: '杖', weightG: 480, volumeL: 0, cat: 'misc', best: 'side', photo: 'gear-pole', emoji: '🥢' },
]

export const GEAR_CATS = [
  { key: 'wear', name: '穿着' },
  { key: 'sleep', name: '睡眠' },
  { key: 'cook', name: '炊事' },
  { key: 'water', name: '饮水' },
  { key: 'safety', name: '安全' },
  { key: 'navi', name: '导航' },
  { key: 'rope', name: '绳索' },
  { key: 'misc', name: '杂物' },
]

export const GEAR_BY_ID = PACK_GEAR.reduce((m, x) => ((m[x.id] = x), m), {})

/** 分区容量上限（L），整包按这个尺度算 */
export const PACK_CAP_L = PACK_ZONES.reduce((s, z) => s + z.capL, 0)

/** 装不进首选仓时的溢出顺序 */
const SPILL = {
  lid: ['lid', 'upper'],
  upper: ['upper', 'lid', 'lower'],
  lower: ['lower', 'upper', 'sleep'],
  sleep: ['sleep', 'lower'],
  side: ['side', 'lid'],
  ext: ['ext', 'upper'],
}

/**
 * 智能装包：按每件装备的理想仓位落位，装不下就顺着 SPILL 往后找，
 * 保证不出现「把分区撑爆」的推荐结果。
 * @returns {Record<string,string>} { gearId: zoneId }
 */
export function suggestPack() {
  const cap = PACK_ZONES.reduce((m, z) => ((m[z.id] = z.capL), m), {})
  const used = {}
  const out = {}
  const leftOut = []
  // 先放大的、重的：小件灵活，留到最后反而更好塞
  const list = PACK_GEAR.slice().sort((a, b) => b.volumeL - a.volumeL || b.weightG - a.weightG)
  for (const it of list) {
    const chain = SPILL[it.best] || [it.best]
    const fits = (z) => (used[z] || 0) + it.volumeL <= cap[z] + 0.001
    const target = chain.find(fits)
    // 首选和备选都放不下就不装 —— 硬塞会把分区撑爆，也失掉「减重」的提示价值
    if (!target) {
      leftOut.push(it.id)
      continue
    }
    out[it.id] = target
    used[target] = (used[target] || 0) + it.volumeL
  }
  return { place: out, leftOut }
}

/**
 * 算整包状态。
 * @param {Record<string, string>} place  { gearId: zoneId }
 */
export function analyzePack(place) {
  const zones = {}
  PACK_ZONES.forEach((z) => (zones[z.id] = { weightG: 0, volumeL: 0, count: 0, far: !!z.far }))
  let totalW = 0
  let totalV = 0
  let moment = 0
  let wornW = 0
  const dangling = []

  for (const [gid, zid] of Object.entries(place || {})) {
    const it = GEAR_BY_ID[gid]
    if (!it) continue
    const z = zones[zid]
    if (!z) continue
    // 穿着类不计入包内容积，但算负重
    if (it.cat === 'wear' && it.volumeL === 0) wornW += it.weightG
    totalW += it.weightG
    totalV += it.volumeL
    z.weightG += it.weightG
    z.volumeL += it.volumeL
    z.count += 1
    moment += it.weightG * PACK_ZONES.find((p) => p.id === zid).cg
    if (z.far) dangling.push(it.name)
  }

  const cg = totalW ? moment / totalW : 0
  const overload = PACK_ZONES.filter((z) => zones[z.id].volumeL > z.capL + 0.01).map((z) => z.name)
  const extV = zones.ext.volumeL
  const extRatio = totalV ? extV / totalV : 0

  const tips = []
  if (totalW === 0) tips.push({ lv: 'info', t: '把上面的装备拖进包里试试，或者点一下装备、再点分区。' })

  // 重心判断：理想区间 0.35~0.60
  if (totalW > 0) {
    if (cg < 0.35)
      tips.push({
        lv: 'warn',
        t: `重心偏高（${Math.round(cg * 100)}%）：上坡费力、背包会后仰拽肩。把水、食物、炊具挪到「主仓下层」。`,
      })
    else if (cg > 0.60)
      tips.push({
        lv: 'warn',
        t: `重心偏低（${Math.round(cg * 100)}%）：下坡容易前冲、腰胯吃力。把重物往上挪到「主仓上层」。`,
      })
    else tips.push({ lv: 'ok', t: `重心居中（${Math.round(cg * 100)}%）：贴合背部，上下坡都稳。` })
  }

  if (overload.length)
    tips.push({ lv: 'warn', t: `${overload.join('、')}：超容积，拉链会吃力，分一点到别的仓。` })
  if (extRatio > 0.3)
    tips.push({
      lv: 'warn',
      t: `外挂占比 ${Math.round(extRatio * 100)}%：外挂越多重心越外飘，行进中会左右晃。`,
    })
  if (totalW > 15000)
    tips.push({ lv: 'warn', t: `总负重 ${(totalW / 1000).toFixed(1)}kg，已超过一般单日徒步的舒适上限（12kg）。` })

  const leftN = PACK_GEAR.length - Object.keys(place || {}).length
  if (totalW > 0 && leftN > 0)
    tips.push({
      lv: 'info',
      t: `包里 ${Object.keys(place || {}).length} 件，装备库还剩 ${leftN} 件。${PACK_CAP_L}L 的包本来就塞不下全部 —— 按这次行程取舍，别硬塞。`,
    })

  return {
    zones,
    totalW,
    totalV,
    wornW,
    cg,
    tips,
    count: Object.keys(place || {}).length,
    cap: PACK_CAP_L,
    overload,
  }
}
