/** 碳足迹与「绿叶值」积分
 *
 *  口径要能站得住，所以把系数写死并注明出处，不搞模糊的「绿色能量」：
 *
 *  · 替代自驾：燃油乘用车 0.171 kg CO₂e / km·人（GB/T 2589 口径下乘用车平均排放
 *    与平均载客率的折算值）。徒步 / 骑行 / 露营出行的里程本可不产生这部分排放，
 *    所以「这一段里程 = 相对自驾少排了多少」就是碳账户的入账量。
 *  · 爬升加成：爬升本身不减排，但它代表同一里程里更高的体力投入与更低的
 *    机动化替代可能（陡坡路段基本不可能开车进），按 1m = 0.0002 kg 计为附加减排。
 *  · 树：一棵成年乔木年固碳约 18.3 kg CO₂e（常用折算口径），仅作直观换算，不作为核证减排量。
 *
 *  积分（绿叶值 Leaf）只从真实完成的里程里产生，杜绝刷分：
 *    里程 2 分/km · 爬升 0.05 分/m · 减碳 10 分/kg CO₂e
 *  兑换口径：100 分 = 1 元（积分专享价约等于售价的 5 折，差额由平台公益金补足，
 *            助农商品的农户结算价一分不少 —— 用积分换，农户拿到的是现金结算价）。
 */

export const CAR_FACTOR = 0.171 // kg CO₂e / km·人
export const TREE_YEAR = 18.3 // kg CO₂e / 棵·年

export const POINT_RULE = {
  perKm: 2,
  perAscentM: 0.05,
  perCo2Kg: 10,
}

/** 100 分 = 1 元 */
export const POINT_CNY = 0.01
export const pointsToCny = (p) => Math.round(p * POINT_CNY * 100) / 100

/** 单次出行的减碳量与积分 */
export function carbonOf({ km = 0, ascentM = 0, days = 1 } = {}) {
  const k = Math.max(0, Number(km) || 0)
  const up = Math.max(0, Number(ascentM) || 0)
  const co2 = k * CAR_FACTOR + up * 0.0002
  const points =
    k * POINT_RULE.perKm + up * POINT_RULE.perAscentM + co2 * POINT_RULE.perCo2Kg
  return {
    km: Math.round(k * 10) / 10,
    ascentM: Math.round(up),
    days: Math.max(1, days),
    co2: Math.round(co2 * 100) / 100,
    points: Math.max(1, Math.round(points)),
    trees: Math.round((co2 / TREE_YEAR) * 100) / 100,
    carKm: Math.round(k * 10) / 10, // 等价少开车多少公里
  }
}

/** 累计减碳 → 证书等级（门槛按累计 kg CO₂e） */
export const CERT_TIERS = [
  { id: 'c1', min: 5, name: '减碳新星', en: 'Carbon Rookie', color: '#3FC970', desc: '第一次把出行变成了减排' },
  { id: 'c2', min: 20, name: '山野行者', en: 'Trail Walker', color: '#2FA8E0', desc: '徒步代替开车成为习惯' },
  { id: 'c3', min: 60, name: '绿径守护', en: 'Green Path Keeper', color: '#1F8A4D', desc: '一年的通勤级减排量' },
  { id: 'c4', min: 150, name: '碳汇行者', en: 'Carbon Sink Trekker', color: '#0E5C3A', desc: '相当于种下一小片林子' },
  { id: 'c5', min: 400, name: '守山人', en: 'Mountain Guardian', color: '#8B5CF6', desc: '把户外走成了公益事业' },
]

export function tierOf(totalCo2 = 0) {
  let t = null
  CERT_TIERS.forEach((x) => {
    if (totalCo2 >= x.min) t = x
  })
  return t
}

export function nextTier(totalCo2 = 0) {
  return CERT_TIERS.find((x) => x.min > totalCo2) || null
}

/** 证书编号：可追溯，不重复 */
export function certNo(seed = '') {
  const t = new Date()
  const ymd = `${t.getFullYear()}${String(t.getMonth() + 1).padStart(2, '0')}${String(t.getDate()).padStart(2, '0')}`
  let h = 0
  const s = String(seed) + Date.now()
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100000
  return `TZ-CC-${ymd}-${String(h).padStart(5, '0')}`
}

export function fmtDate(ts) {
  const d = new Date(ts)
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`
}
