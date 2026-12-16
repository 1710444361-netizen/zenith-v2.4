/** 商业态：购物车 / 统一订单 / 保单 / 救援会员
 *  订单不分来源，统一进 commerce.orders，用 kind 区分：
 *  shop 装备 · travel 吃住行票 · insurance 投保 · member 救援会员
 *  这样「我的订单」是一本账，符合一体化预订的产品方向。 */
import { reactive, computed } from 'vue'
import { SHOP_BY_ID } from '../data/shop.js'
import { FOOD_BY_ID } from '../data/trailfood.js'
import { FARMSTAY_BY_ID, splitTravel } from '../data/farmstay.js'

/** 购物车是统一的：装备、助农路餐、山区农家乐走同一本账，
 *  这样每加一个新板块都不用重造一套下单流程，订单里再用 kind 区分来源。 */
export const ALL_BY_ID = { ...SHOP_BY_ID, ...FOOD_BY_ID, ...FARMSTAY_BY_ID }

/** 助农住宿：用来把农家乐和路餐分开归类（两者都是 aid，但订单话术不同） */
const isStay = (it) => !!FARMSTAY_BY_ID[it.id]
import { INS_BY_ID } from '../data/insurance.js'
import { ITEM_BY_ID as TRAVEL_BY_ID, TYPE_BY_ID } from '../data/travel.js'
import { RC_BY_ID } from '../data/rescue.js'

const KEY = 'tzyy:commerce'

export const commerce = reactive({
  cart: {}, // { 商品 id: 数量 }
  orders: [],
  policies: [],
  member: null, // { tier, since, until }
})

function save() {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        cart: commerce.cart,
        orders: commerce.orders,
        policies: commerce.policies,
        member: commerce.member,
      }),
    )
  } catch (e) {
    /* 隐私模式或超配额，静默降级为内存态 */
  }
}

export function loadCommerce() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}')
    commerce.cart = d.cart || {}
    commerce.orders = d.orders || []
    commerce.policies = d.policies || []
    commerce.member = d.member || null
  } catch (e) {
    /* 数据损坏就当空车 */
  }
}

export function resetCommerce() {
  commerce.cart = {}
  commerce.orders = []
  commerce.policies = []
  commerce.member = null
  save()
}

const seq = (p) => p + String(Date.now()).slice(-8) + Math.floor(Math.random() * 90 + 10)

/* ---------- 购物车 ---------- */

export const cartItems = computed(() =>
  Object.entries(commerce.cart)
    .map(([id, qty]) => ({ item: ALL_BY_ID[id], qty }))
    .filter((x) => x.item && x.qty > 0)
    .map((x) => ({ ...x, sum: x.item.price * x.qty })),
)

/** 车里的助农商品（路餐 + 农家乐）。aid 字段就是助农标记：
 *  装备没有这个字段，所以不会被误算进助农口径。 */
export const cartAidItems = computed(() =>
  cartItems.value.filter((x) => x.item.aid !== undefined),
)

/** 这一单是什么性质 —— 决定订单号前缀、标题与结算话术。
 *  混合单（路餐 + 农家乐）单独归成 aid，避免把两种收益说成一种。 */
export const cartKind = computed(() => {
  const aids = cartAidItems.value
  if (!aids.length) return 'shop'
  const hasFood = aids.some((x) => !isStay(x.item))
  const hasStay = aids.some((x) => isStay(x.item))
  if (hasFood && hasStay) return 'aid'
  return hasStay ? 'farmstay' : 'trailfood'
})

/** 是否含助农商品 */
export const cartHasAid = computed(() => cartAidItems.value.length > 0)

const ORDER_META = {
  shop: { prefix: 'TZ', title: '装备严选' },
  trailfood: { prefix: 'TF', title: '助农路餐' },
  farmstay: { prefix: 'FS', title: '山区农家乐' },
  aid: { prefix: 'ZA', title: '助农订单' },
}

/** 这一单直接进农户口袋的金额（助农商品才有 farmerCut） */
export const cartFarmerCut = computed(() =>
  cartItems.value.reduce((m, x) => m + (x.item.farmerCut || 0) * x.qty, 0),
)
/** 这一单帮助到的产地数量。路餐用 origin、农家乐用 village，两者都要收进来，
 *  否则农家乐订单的产地会是空的。 */
export const cartOrigins = computed(() => {
  const s = new Set()
  cartItems.value.forEach((x) => {
    if (!x.item.aid) return
    const place = x.item.origin || x.item.village
    if (place) s.add(place)
  })
  return [...s]
})

export const cartCount = computed(() => cartItems.value.reduce((m, x) => m + x.qty, 0))
export const cartTotal = computed(() => cartItems.value.reduce((m, x) => m + x.sum, 0))

/** 车里有没有需要寄送的东西。农家乐是预订，不寄快递：
 *  只有农家乐的订单不该收运费，否则会出现「住一晚还要付 ¥18 邮费」。 */
export const cartShippable = computed(() => cartItems.value.some((x) => !x.item.village))
/** 会员 95 折；满 999 免运费。纯住宿单不收运费。 */
export const cartShip = computed(() => {
  if (!cartShippable.value) return 0
  return cartTotal.value >= 999 || cartTotal.value === 0 ? 0 : 18
})
export const cartDiscount = computed(() =>
  commerce.member ? Math.round(cartTotal.value * 0.05) : 0,
)
export const cartPay = computed(
  () => cartTotal.value - cartDiscount.value + cartShip.value,
)

export function addToCart(id, qty = 1) {
  if (!ALL_BY_ID[id]) return
  commerce.cart[id] = (commerce.cart[id] || 0) + qty
  save()
}

export function setQty(id, qty) {
  const q = Math.max(0, Math.round(qty))
  if (q <= 0) delete commerce.cart[id]
  else commerce.cart[id] = q
  save()
}

export function removeFromCart(id) {
  delete commerce.cart[id]
  save()
}

export function clearCart() {
  commerce.cart = {}
  save()
}

/** 结算：生成订单（演示流程，不接真实支付） */
export function checkout({ name = '', phone = '', addr = '' } = {}) {
  if (!cartItems.value.length) return null
  const kind = cartKind.value
  const aid = kind !== 'shop'
  const meta = ORDER_META[kind] || ORDER_META.shop
  const order = {
    id: seq(meta.prefix),
    kind,
    createdAt: Date.now(),
    title: meta.title,
    // 助农订单把「这笔钱有多少直接到农户手里」写进订单本身，可追溯、可对账
    farmerCut: aid ? cartFarmerCut.value : 0,
    origins: aid ? cartOrigins.value : [],
    platformFee: aid ? 0 : undefined, // 助农恒为 0；装备单不建模毛利，留空不显示
    items: cartItems.value.map((x) => ({
      id: x.item.id,
      name: x.item.name,
      price: x.item.price,
      qty: x.qty,
    })),
    qty: cartItems.value.reduce((m, x) => m + x.qty, 0),
    total: cartTotal.value,
    discount: cartDiscount.value,
    ship: cartShip.value,
    pay: cartPay.value,
    name,
    phone,
    addr,
    status: 'paid',
  }
  commerce.orders.unshift(order)
  // 下单即入行囊：把商品关联的装备项一并计入（打通商城与装包）
  try {
    const place = JSON.parse(localStorage.getItem('tzyy:pack') || '{}')
    order.items.forEach((it) => {
      const g = ALL_BY_ID[it.id] && ALL_BY_ID[it.id].gearId
      if (g) place[g] = place[g] || 'lower'
    })
    localStorage.setItem('tzyy:pack', JSON.stringify(place))
  } catch (e) {
    /* 装包数据异常不影响下单 */
  }
  clearCart()
  return order
}

/** 预订吃住行票：生成旅行订单 */
export function bookTravel({ itemId, optIndex = 0, qty = 1, date = '', contact = '' } = {}) {
  const it = TRAVEL_BY_ID[itemId]
  if (!it) return null
  const opt = (it.opts || [])[optIndex] || { name: '', price: it.price }
  const unit = opt.price || it.price
  const split = splitTravel(it, unit) // 携程模式：挂牌价拆成平台服务费 + 供应方结算价
  const order = {
    id: seq('TR'),
    kind: 'travel',
    type: it.type,
    typeName: (TYPE_BY_ID[it.type] || {}).name || '户外旅行',
    createdAt: Date.now(),
    title: it.name,
    optName: opt.name,
    qty,
    unit,
    pay: unit * qty,
    // 这一栏是平台自己的营收，和 0 抽成的农家乐分开记账、分开显示
    platformFee: split.fee * qty,
    feeRate: split.rate,
    settleTo: split.settle * qty,
    date,
    contact,
    loc: it.loc,
    status: 'paid',
  }
  commerce.orders.unshift(order)
  save()
  return order
}

/** 通用入账：积分兑换等外部来源的成交也写进同一本订单账，可在「我的订单」查到 */
export function addOrder(o) {
  if (!o || !o.id) return null
  commerce.orders.unshift(o)
  save()
  return o
}

/* ---------- 保险 ---------- */

export function buyPolicy({ planId, days = 1, people = 1, premium = 0, coverage = 0, holder = '', startDate = '' } = {}) {
  const plan = INS_BY_ID[planId]
  if (!plan) return null
  const pol = {
    id: seq('PL'),
    planId,
    name: plan.name,
    insurer: plan.insurer,
    premium,
    // 救援费用险才计入救援报销额度，其余险种不叠加
    coverage: coverage || plan.coverAmount || 0,
    days,
    people,
    holder: holder || '本人',
    startDate,
    createdAt: Date.now(),
    status: 'active',
    rescueLinked: !!plan.withRescue,
  }
  commerce.policies.unshift(pol)
  commerce.orders.unshift({
    id: pol.id,
    kind: 'insurance',
    createdAt: pol.createdAt,
    title: plan.name,
    optName: `${people} 人 · ${days} 天`,
    qty: people,
    pay: premium,
    date: startDate,
    status: 'active',
  })
  save()
  return pol
}

/* ---------- 救援会员 ---------- */

export function setMember(tier) {
  if (!tier || tier === 'rc-free') {
    commerce.member = null
  } else if (tier === 'rc-pro') {
    // 按次购买，保期 15 天
    commerce.member = { tier, since: Date.now(), until: Date.now() + 15 * 24 * 3600 * 1000 }
  } else {
    commerce.member = { tier, since: Date.now(), until: Date.now() + 30 * 24 * 3600 * 1000 }
  }
  const t = RC_BY_ID[tier]
  if (commerce.member) {
    commerce.orders.unshift({
      id: seq('MB'),
      kind: 'member',
      createdAt: Date.now(),
      title: (t && t.name) || '救援锁定会员',
      optName: (t && t.unit) || '',
      qty: 1,
      pay: (t && t.price) || 0,
      status: 'active',
    })
  }
  save()
  return commerce.member
}

export const memberTier = computed(() => (commerce.member && commerce.member.tier) || 'rc-free')
export const isMember = computed(() => !!commerce.member)

/* ---------- 演示数据 ----------
   评委打开 App 时不该看到一排空列表。这里一键铺设一份有来路的账：
   装备订单、住宿、交通、保单、会员都在，且都带 demo 标记，可一键清掉。 */

export function seedCommerceDemo() {
  const now = Date.now()
  const D = 86400000
  const demo = [
    {
      // 助农住宿单：金额与 farmstay.js 的张家老屋一致（168/晚 × 2 晚，农户 140/晚）
      id: 'FS2609A011',
      kind: 'farmstay',
      createdAt: now - 0.5 * D,
      title: '山区农家乐',
      items: [{ id: 'fs-zhangjia', name: '张家老屋农家院', price: 168, qty: 2 }],
      qty: 2,
      total: 336,
      discount: 0,
      ship: 0,
      pay: 336,
      farmerCut: 280,
      origins: ['浙江 · 杭州临安 指南村'],
      platformFee: 0,
      status: 'paid',
      demo: true,
    },
    {
      id: 'TR2609A017',
      kind: 'travel',
      type: 'stay',
      typeName: '住宿营地',
      createdAt: now - 1 * D,
      title: '四姑娘山登山口营地',
      optName: '营地标准双人帐（含被褥）',
      qty: 1,
      unit: 380,
      pay: 380,
      // 携程模式那条账：房费里有一部分是平台服务费（12%）
      platformFee: 46,
      feeRate: 0.12,
      settleTo: 334,
      loc: '四川 · 日隆镇',
      status: 'paid',
      demo: true,
    },
    {
      id: 'PL2609A008',
      kind: 'insurance',
      createdAt: now - 2 * D,
      title: '山地救援费用险',
      optName: '2 人 · 3 天',
      qty: 2,
      pay: 72,
      status: 'active',
      demo: true,
    },
    {
      id: 'TR2609A003',
      kind: 'travel',
      type: 'transport',
      typeName: '接送交通',
      createdAt: now - 3 * D,
      title: '成都 → 四姑娘山镇 拼车',
      optName: '07:00 出发',
      qty: 2,
      unit: 180,
      pay: 360,
      loc: '四川 · 成都东站 / 茶店子',
      status: 'paid',
      demo: true,
    },
    {
      // 绿叶值兑换单：id 与金额对齐 green.js seedGreenDemo 里那条 rd 记录
      id: 'rd2609A031',
      kind: 'points',
      createdAt: now - 3.5 * D,
      title: '青稞能量棒 ×1 袋（4 支）',
      optName: '绿叶值兑换',
      qty: 1,
      pay: 0,
      points: 320,
      farmerCut: 13,
      status: 'paid',
      demo: true,
    },
    {
      id: 'MB2609A002',
      kind: 'member',
      createdAt: now - 4 * D,
      title: '标准会员',
      optName: '¥19 / 月',
      qty: 1,
      pay: 19,
      status: 'active',
      demo: true,
    },
    {
      id: 'TZ2609A021',
      kind: 'shop',
      createdAt: now - 5 * D,
      title: '装备严选',
      items: [
        { id: 'sh-helmet', name: '轻量攀岩头盔', price: 469, qty: 1 },
        { id: 'sh-sling', name: '扁带主锁套装', price: 268, qty: 2 },
      ],
      qty: 3,
      total: 1005,
      discount: 0,
      ship: 0,
      pay: 1005,
      name: '演示收货人',
      phone: '138****0000',
      addr: '四川省 成都市 武侯区',
      status: 'paid',
      demo: true,
    },
  ]
  commerce.orders = [...demo, ...commerce.orders.filter((o) => !o.demo)]

  if (!commerce.policies.some((p) => p.id === 'PL2609A008')) {
    commerce.policies.unshift({
      id: 'PL2609A008',
      planId: 'ins-rescue',
      name: '山地救援费用险',
      insurer: '合作财险 × 救援联盟',
      premium: 72,
      coverage: 300000,
      days: 3,
      people: 2,
      holder: '本人',
      startDate: '',
      createdAt: now - 2 * D,
      status: 'active',
      rescueLinked: true,
      demo: true,
    })
  }
  if (!commerce.member) {
    commerce.member = { tier: 'rc-std', since: now - 4 * D, until: now + 26 * D, demo: true }
  }
  save()
}

export function clearCommerceDemo() {
  commerce.orders = commerce.orders.filter((o) => !o.demo)
  commerce.policies = commerce.policies.filter((p) => !p.demo)
  if (commerce.member && commerce.member.demo) commerce.member = null
  save()
}

loadCommerce()
