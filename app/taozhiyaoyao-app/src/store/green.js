/** 碳账户与绿叶值：走完一条线 → 算减碳 → 发积分 → 到门槛发证书
 *
 *  一笔账只有一条入口（addRecord），出口有三条：积分兑换、公益捐赠、证书公示。
 *  余额 = 累计获得 − 累计消耗，不做任何「赠送积分」，避免刷分与做假。
 */
import { reactive, computed } from 'vue'
import { carbonOf, tierOf, nextTier, certNo, CERT_TIERS } from '../utils/carbon.js'
import { POINT_BY_ID } from '../data/points.js'

const KEY = 'tzyy:green'

export const green = reactive({
  records: [], // 每次完成的出行
  certs: [], // 已解锁的减碳证书
  redeems: [], // 兑换与捐赠记录
})

function save() {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ records: green.records, certs: green.certs, redeems: green.redeems }),
    )
  } catch (e) {
    /* 隐私模式下退化为内存态 */
  }
}

export function loadGreen() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}')
    green.records = d.records || []
    green.certs = d.certs || []
    green.redeems = d.redeems || []
  } catch (e) {
    green.records = []
    green.certs = []
    green.redeems = []
  }
}

export function resetGreen() {
  green.records = []
  green.certs = []
  green.redeems = []
  save()
}

/* ---------- 汇总 ---------- */

export const totalKm = computed(() =>
  Math.round(green.records.reduce((m, r) => m + (r.km || 0), 0) * 10) / 10,
)
export const totalAscent = computed(() => green.records.reduce((m, r) => m + (r.ascentM || 0), 0))
export const totalCo2 = computed(() =>
  Math.round(green.records.reduce((m, r) => m + (r.co2 || 0), 0) * 100) / 100,
)
export const earnedPoints = computed(() =>
  green.records.reduce((m, r) => m + (r.points || 0), 0),
)
export const spentPoints = computed(() => green.redeems.reduce((m, r) => m + (r.cost || 0), 0))
export const balance = computed(() => earnedPoints.value - spentPoints.value)
export const tripCount = computed(() => green.records.length)
export const currentTier = computed(() => tierOf(totalCo2.value))
export const upcomingTier = computed(() => nextTier(totalCo2.value))
/** 捐赠累计（元） */
export const donatedCny = computed(() =>
  Math.round(
    green.redeems
      .filter((r) => r.kind === 'donate')
      .reduce((m, r) => m + (r.value || 0), 0) * 100,
  ) / 100,
)
/** 兑换助农路餐时平台付给农户的累计金额 */
export const farmerPaid = computed(() =>
  green.redeems.reduce((m, r) => m + (r.farmerCut || 0) * (r.qty || 1), 0),
)

/* ---------- 入账 ---------- */

/**
 * 记一次完成的出行。返回 { record, newCerts }
 * 门槛跨过去就发证，同一等级不重复发。
 */
export function addRecord({ planId = '', planName = '户外出行', km = 0, ascentM = 0, days = 1, activityType = 'hike', key = '' } = {}) {
  if (key && green.records.some((r) => r.key === key)) return null
  const c = carbonOf({ km, ascentM, days })
  const before = tierOf(totalCo2.value)
  const record = {
    id: 'gr' + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10),
    planId,
    planName,
    activityType,
    km: c.km,
    ascentM: c.ascentM,
    days: c.days,
    co2: c.co2,
    points: c.points,
    at: Date.now(),
    key,
  }
  green.records.unshift(record)

  // 发证：可能一次跨多级（比如第一次就走了条大线）
  const after = totalCo2.value
  const newCerts = []
  CERT_TIERS.forEach((t) => {
    if (after >= t.min && (!before || before.min < t.min) && !green.certs.some((x) => x.tierId === t.id)) {
      const cert = {
        id: 'ct' + Date.now().toString(36) + t.id,
        tierId: t.id,
        name: t.name,
        en: t.en,
        color: t.color,
        desc: t.desc,
        no: certNo(planName + t.id),
        at: Date.now(),
        co2: after,
        km: totalKm.value,
        // 此时记录已 unshift 进去，tripCount 就是最新值；再 +1 会多算一次
        trips: tripCount.value,
      }
      green.certs.unshift(cert)
      newCerts.push(cert)
    }
  })
  save()
  return { record, newCerts }
}

/* ---------- 出账 ---------- */

export function canRedeem(itemId) {
  const it = POINT_BY_ID[itemId]
  if (!it) return false
  return balance.value >= it.cost
}

/** 兑换 / 捐赠。返回记录或 null（积分不够 / 商品不存在） */
export function redeem(itemId, qty = 1) {
  const it = POINT_BY_ID[itemId]
  if (!it) return null
  const cost = it.cost * qty
  if (balance.value < cost) return null
  const r = {
    id: 'rd' + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10),
    itemId,
    name: it.name,
    kind: it.kind,
    glyph: it.glyph,
    cost,
    qty,
    value: (it.value || 0) * qty,
    farmerCut: it.farmerCut || 0,
    origin: it.origin || '',
    at: Date.now(),
    status: 'done',
  }
  green.redeems.unshift(r)
  save()
  return r
}

/* ---------- 演示数据 ---------- */

/** 铺一份有来路的碳账：三条线 55km，累计约 10kg 减碳，解锁第一张证书。
 *  剩下的等级留给用户自己走出来 —— 证书是自己走出来的，不是送的。 */
export function seedGreenDemo() {
  if (!green.records.length) {
    const demo = [
      { planName: '西湖群山环线', km: 12.4, ascentM: 620, days: 1, activityType: 'hike', at: 22 },
      { planName: '武功山穿越', km: 26.8, ascentM: 1850, days: 2, activityType: 'hike', at: 12 },
      { planName: '莫干山竹海线', km: 15.8, ascentM: 900, days: 1, activityType: 'hike', at: 5 },
    ]
    demo.forEach((d) => {
      addRecord(d)
      // 把演示记录的时间往前推，别全堆在今天
      green.records[0].at = Date.now() - d.at * 24 * 3600 * 1000
    })
  }

  /* 一笔兑换记录：让「绿叶值兑换」页和订单里的「绿叶值」页签都有东西可看，
     否则页面全是空态、页签是 0 条，演示时像功能没做完。
     cost 必须与 points.js 里 pt-qingke 的 320 分一致 —— 两处对不上，
     余额和「已花积分」就会互相打脸。 */
  if (!green.redeems.length) {
    green.redeems.unshift({
      id: 'rd2609A031',
      itemId: 'pt-qingke',
      name: '青稞能量棒 ×1 袋（4 支）',
      kind: 'food',
      glyph: '🌾',
      cost: 320,
      qty: 1,
      value: 16,
      farmerCut: 13,
      origin: '青海 · 互助土族自治县',
      at: Date.now() - 3.5 * 24 * 3600 * 1000,
      status: 'done',
      demo: true,
    })
  }
  save()
}
