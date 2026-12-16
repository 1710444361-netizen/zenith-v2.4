<template>
  <div class="page no-tab tf">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">助农路餐</div>
      <div class="pgb" @click="go('/cart')">
        购物车<span v-if="cartCount" class="cart-dot">{{ cartCount }}</span>
      </div>
    </div>

    <!-- 行程：先有行程，才有路餐清单 -->
    <div v-if="plan" class="card plan-card">
      <div class="rec-h">
        <span class="rec-t">按行程配路餐</span>
        <span class="rec-s" @click="go('/plan')">换一条 ›</span>
      </div>
      <div class="rp-name">
        {{ plan.name }}
        <span
          v-if="plan.rating"
          class="rp-lv"
          :style="{ background: plan.rating.levelColor }"
        >{{ plan.rating.levelName }} {{ plan.rating.score }}</span>
      </div>
      <div class="tiny">{{ plan.distanceKm }}km · 爬升 {{ plan.ascentM }}m · {{ days }} 天</div>
      <div class="need">
        <div class="nd"><b>{{ need.trailKcal }}</b><i>kcal/天</i><span>路上要补</span></div>
        <div class="nd"><b>{{ need.carbG }}</b><i>g</i><span>碳水</span></div>
        <div class="nd"><b>{{ need.proteinG }}</b><i>g</i><span>蛋白</span></div>
        <div class="nd"><b>{{ need.waterL }}</b><i>L</i><span>饮水</span></div>
      </div>
      <div class="tiny nd-note">
        按体重 {{ weightKg }}kg 估算：每日消耗 {{ need.dailyBurn }} kcal，其中行进补给按 45% 计。
        体重可在「我的 · 身体档案」里改。
      </div>
    </div>

    <div v-else class="card empty-plan">
      <div class="rec-t">先有一条行程，路餐才配得准</div>
      <div class="tiny" style="margin: 6px 0 10px">
        系统会按距离、爬升和天数算出你每天在路上要补多少热量，再折算成具体几袋、几支。
      </div>
      <div class="row">
        <div class="btn" @click="go('/plan-edit')">创建行程</div>
        <div class="btn btn-primary" @click="seed">载入演示行程</div>
      </div>
    </div>

    <!-- 助农声明：这是本栏目最重要的一块，不能只放一句口号 -->
    <div class="aid-hero">
      <div class="ah-ic">🌾</div>
      <div class="ah-t">平台 0 利润 · 赚的都给农民</div>
      <div class="ah-s">
        助农路餐的每一笔订单，售价扣掉物流与包材之后，剩下的全部按结算价打给合作社，
        平台不抽一分钱、也不拿返点。价格构成写在下面，欢迎对账。
      </div>
      <div class="split" v-if="rec.total.price">
        <div class="sp-bar">
          <i class="sp-farmer" :style="{ width: farmerPct + '%' }"></i>
          <i class="sp-pack" :style="{ width: packPct + '%' }"></i>
        </div>
        <div class="sp-lg">
          <span><i class="dot farmer"></i>农户结算 ¥{{ rec.total.farmerCut }}（{{ farmerPct }}%）</span>
          <span><i class="dot pack"></i>物流包材 ¥{{ rec.total.aidPack }}（{{ packPct }}%）</span>
          <span><i class="dot zero"></i>平台 {{ rec.total.platform }} 元</span>
        </div>
        <div v-if="rec.total.normalPrice" class="sp-na">
          另有常规补给 ¥{{ rec.total.normalPrice }}（非助农，正常定价，不计入上面的比例）
        </div>
      </div>
      <div class="ah-foot">
        本次清单涉及 <b>{{ originCount }}</b> 个产地 · 带动 <b>{{ farmerCount }}</b> 户农户
      </div>
    </div>

    <!-- 推荐清单 -->
    <div class="sect">
      <span class="st">这条线该带什么</span>
      <span class="sa">覆盖 {{ rec.total.coverage }}% 热量缺口</span>
    </div>
    <div class="card pick" v-for="p in rec.picks" :key="p.item.id">
      <div class="pk-l">
        <span class="pk-g">{{ p.item.glyph }}</span>
        <span v-if="!p.item.aid" class="pk-naid">常规补给</span>
      </div>
      <div class="pk-m flex-1">
        <div class="pk-n">
          {{ p.item.name }}
          <span class="pk-q">×{{ p.qty }}</span>
        </div>
        <div class="pk-o">📍{{ p.item.origin }} · {{ p.item.coop }}</div>
        <div class="pk-k">
          {{ p.item.kcalPer100 }}kcal/100g · {{ p.item.netG }}g/份 · 共 {{ p.kcal * p.qty }} kcal
        </div>
        <div class="pk-w">{{ p.item.why }}</div>
        <div class="pk-money" v-if="p.item.aid">
          农户结算 <b>¥{{ p.item.farmerCut * p.qty }}</b>
          <span class="pk-split">（售价 ¥{{ p.item.price * p.qty }} − 物流包材 ¥{{ p.item.packCost * p.qty }}）</span>
        </div>
      </div>
      <div class="pk-r">
        <div class="pk-add" @click="add(p.item)">＋</div>
      </div>
    </div>

    <div class="sum card" v-if="rec.picks.length">
      <div class="lrow">
        <div class="lt">合计 {{ rec.total.items }} 件 · {{ (rec.total.weightG / 1000).toFixed(1) }}kg</div>
        <div class="ls">¥{{ rec.total.price }}</div>
      </div>
      <div class="lrow">
        <div class="lt">其中直接给农户</div>
        <div class="ls hl">¥{{ rec.total.farmerCut }}</div>
      </div>
      <div class="lrow">
        <div class="lt">平台抽成</div>
        <div class="ls">¥{{ rec.total.platform }}</div>
      </div>
      <div class="btn btn-primary btn-block" style="margin-top: 12px" @click="addAll">
        一键加入购物车 · 为农户带去 ¥{{ rec.total.farmerCut }}
      </div>
    </div>

    <!-- 产地故事 -->
    <div class="sect"><span class="st">这些货从哪来</span><span class="sa">点开看农户的故事</span></div>
    <div
      v-for="it in aidItems"
      :key="it.id"
      class="card story"
      :class="{ open: openStory === it.id }"
      @click="openStory = openStory === it.id ? '' : it.id"
    >
      <div class="sr-h">
        <img v-if="it.photo" class="sr-img" :src="it.photo" :alt="it.name" loading="lazy" />
        <span v-else class="sr-g">{{ it.glyph }}</span>
        <div class="flex-1">
          <div class="sr-n">{{ it.name }}</div>
          <div class="tiny">{{ it.origin }} · {{ it.farmer }}</div>
        </div>
        <span class="sr-c">{{ openStory === it.id ? '收起 ▴' : '展开 ▾' }}</span>
      </div>
      <div v-if="openStory === it.id" class="sr-b">
        <div class="sr-t">{{ it.story }}</div>
        <div class="sr-cut">
          <div><b>{{ farmerRatio(it) }}%</b><i>售价归农户</i></div>
          <div><b>¥{{ it.farmerCut }}</b><i>每份结算价</i></div>
          <div><b>{{ it.sold }}</b><i>已售份数</i></div>
          <div><b>{{ (it.co2 || 0).toFixed(2) }}kg</b><i>本地短链减碳</i></div>
        </div>
        <div class="btn btn-sm" @click.stop="add(it)">加入购物车</div>
      </div>
    </div>

    <!-- 全部路餐 -->
    <div class="sect"><span class="st">全部路餐</span><span class="sa">{{ aidItems.length }} 件助农 · {{ normalItems.length }} 件常规</span></div>
    <div class="chiprow">
      <span
        v-for="c in FOOD_CATS"
        :key="c.id"
        class="c"
        :class="{ on: cat === c.id }"
        @click="cat = c.id"
      >{{ c.name }}</span>
    </div>
    <div class="grid">
      <div v-for="it in list" :key="it.id" class="gi">
        <div class="gi-img" @click="open(it)">
          <img v-if="it.photo" class="gi-photo" :src="it.photo" :alt="it.name" loading="lazy" />
          <span v-else class="gi-glyph">{{ it.glyph }}</span>
          <span v-if="it.aid" class="gi-aid">助农</span>
        </div>
        <div class="gi-name">{{ it.name }}</div>
        <div class="gi-origin">{{ it.origin }}</div>
        <div class="gi-price">¥{{ it.price }}</div>
        <div class="gi-add" @click="add(it)">加入购物车</div>
      </div>
    </div>

    <!-- 说清楚，别让用户猜 -->
    <div class="sect"><span class="st">关于助农，我们把话说在明面上</span></div>
    <div class="card faq">
      <div v-for="f in FAQ" :key="f.q" class="fq">
        <div class="fq-q">{{ f.q }}</div>
        <div class="fq-a">{{ f.a }}</div>
      </div>
      <div class="tiny" style="margin-top: 8px">
        产地与合作社为产品设计样例，正式上线前替换为签约主体并公示结算凭证。
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { FOOD_CATS, FOOD_ITEMS, recommendTrailFood, farmerRatio } from '../data/trailfood.js'
import { planDays } from '../utils/trip.js'
import { store, seedDemo, refresh as refreshStore } from '../store.js'
import { addToCart, cartCount } from '../store/commerce.js'
import { toast } from '../wx/toast.js'

const router = useRouter()
const go = (p) => router.push(p)
const back = () => safeBack('/shop')

const cat = ref('all')
const openStory = ref('')

const plan = computed(() => store.plans.find((p) => p.rating) || store.plans[0] || null)
const weightKg = computed(() => (store.me && store.me.weightKg) || 65)

const days = computed(() => planDays(plan.value))

const rec = computed(() =>
  recommendTrailFood({
    days: days.value,
    distanceKm: (plan.value && plan.value.distanceKm) || 0,
    ascentM: (plan.value && plan.value.ascentM) || 0,
    score: (plan.value && plan.value.rating && plan.value.rating.score) || 20,
    weightKg: weightKg.value,
  }),
)
const need = computed(() => rec.value.need)

const aidItems = computed(() => FOOD_ITEMS.filter((x) => x.aid))
const normalItems = computed(() => FOOD_ITEMS.filter((x) => !x.aid))
const list = computed(() =>
  cat.value === 'all' ? FOOD_ITEMS : FOOD_ITEMS.filter((x) => x.cat === cat.value),
)

const farmerPct = computed(() => {
  const t = rec.value.total.aidPrice
  return t ? Math.round((rec.value.total.farmerCut / t) * 100) : 0
})
const packPct = computed(() => {
  const t = rec.value.total.aidPrice
  return t ? Math.max(0, 100 - farmerPct.value) : 0
})
const originCount = computed(() => {
  const s = new Set()
  rec.value.picks.forEach((p) => p.item.aid && s.add(p.item.origin))
  return s.size
})
const farmerCount = computed(() => {
  let n = 0
  rec.value.picks.forEach((p) => {
    const m = /(\d+)\s*户/.exec(p.item.farmer || '')
    if (m) n += Number(m[1])
  })
  return n
})

const FAQ = [
  {
    q: '为什么敢说 0 利润？',
    a: '助农商品的价格只有两项：农户结算价 + 物流包材与品控成本。平台不抽成、不收推广费、不拿返点，App 的运营成本由装备与保险板块承担。',
  },
  {
    q: '钱怎么到农户手里？',
    a: '按合作社为单位月结，订单完成且无售后后 15 天内打款到合作社对公账户，由合作社按交售量二次分配到户。每笔订单都可在「我的订单」里看到这笔带来了多少农户收益。',
  },
  {
    q: '怎么保证不是贴牌挂名？',
    a: '每件商品公示产地、合作社与带动户数，附当季收购凭证；平台每季抽查一次产地与结算流水，抽查报告公开，查不到的商品直接下架。',
  },
  {
    q: '为什么有些东西不标助农？',
    a: '电解质粉、冻干饭这类必须工业化生产，追溯不到农户，就不冒充助农。它们单独分区、正常定价，不混进助农口径里充数。',
  },
]

function add(it) {
  addToCart(it.id, 1)
  toast({ title: it.aid ? `已加入 · 农户得 ¥${it.farmerCut}` : '已加入购物车', icon: 'success' })
}

function addAll() {
  rec.value.picks.forEach((p) => addToCart(p.item.id, p.qty))
  toast({ title: `已加入 ${rec.value.total.items} 件 · 农户得 ¥${rec.value.total.farmerCut}`, icon: 'success' })
}

function open(it) {
  router.push('/shop-item?id=' + it.id)
}

onMounted(refreshStore)

function seed() {
  seedDemo()
  toast({ title: '已载入演示行程', icon: 'success' })
}
</script>

<style scoped>
.tf .pghd .pgt {
  font-size: 16px;
  font-weight: 700;
}
.plan-card .rec-h {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.rec-t {
  font-size: 14px;
  font-weight: 700;
}
.rec-s {
  font-size: 13px;
  color: var(--accent);
}
.rp-name {
  margin-top: 6px;
  font-size: 15px;
  font-weight: 700;
}
.rp-lv {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: 8px;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}
.need {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}
.nd {
  flex: 1;
  background: var(--card-2);
  border-radius: 10px;
  padding: 8px 4px;
  text-align: center;
}
.nd b {
  display: block;
  font-size: 17px;
  color: var(--accent);
}
.nd i {
  font-style: normal;
  font-size: 11px;
  color: var(--txt-3);
}
.nd span {
  display: block;
  font-size: 12px;
  color: var(--txt-2);
  margin-top: 2px;
}
.nd-note {
  margin-top: 8px;
  line-height: 1.6;
}

/* 助农声明 */
.aid-hero {
  background: linear-gradient(150deg, rgba(31, 138, 77, 0.9) 0%, rgba(14, 92, 58, 0.95) 100%);
  color: #fff;
  border-radius: 16px;
  padding: 16px;
  margin-bottom: 14px;
  box-shadow: 0 8px 24px rgba(14, 92, 58, 0.28);
}
.ah-ic {
  font-size: 26px;
}
.ah-t {
  font-size: 19px;
  font-weight: 800;
  margin: 4px 0 6px;
  letter-spacing: 0.5px;
}
.ah-s {
  font-size: 13px;
  line-height: 1.7;
  opacity: 0.94;
}
.split {
  margin-top: 12px;
}
.sp-bar {
  display: flex;
  height: 12px;
  border-radius: 6px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.22);
}
.sp-farmer {
  background: #7ef0a8;
}
.sp-pack {
  background: rgba(255, 255, 255, 0.45);
}
.sp-lg {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 8px;
  font-size: 12px;
}
.sp-lg .dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 4px;
  margin-right: 4px;
}
.dot.farmer {
  background: #7ef0a8;
}
.dot.pack {
  background: rgba(255, 255, 255, 0.6);
}
.dot.zero {
  background: #ffd166;
}
.sp-na {
  margin-top: 6px;
  font-size: 11px;
  opacity: 0.75;
}
.ah-foot {
  margin-top: 10px;
  font-size: 13px;
}
.ah-foot b {
  font-size: 15px;
}

/* 推荐清单 */
.pick {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}
.pk-l {
  width: 46px;
  text-align: center;
}
.pk-g {
  font-size: 30px;
}
.pk-naid {
  display: inline-block;
  margin-top: 2px;
  font-size: 10px;
  color: var(--txt-3);
  border: 1px solid var(--line-strong);
  border-radius: 6px;
  padding: 0 3px;
}
.pk-n {
  font-size: 15px;
  font-weight: 700;
}
.pk-q {
  color: var(--accent);
  font-weight: 800;
}
.pk-o {
  font-size: 12px;
  color: var(--txt-2);
  margin-top: 2px;
}
.pk-k {
  font-size: 12px;
  color: var(--txt-3);
  margin-top: 2px;
}
.pk-w {
  font-size: 13px;
  margin-top: 4px;
  line-height: 1.6;
}
.pk-money {
  margin-top: 6px;
  font-size: 13px;
  color: var(--accent);
}
.pk-split {
  color: var(--txt-3);
  font-size: 12px;
}
.pk-add {
  width: 34px;
  height: 34px;
  line-height: 34px;
  text-align: center;
  border-radius: 10px;
  background: var(--accent-grad, var(--accent));
  color: var(--accent-ink, #fff);
  font-size: 20px;
  font-weight: 700;
}
.pk-add:active {
  transform: scale(0.92);
}

.sum .lrow {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
}
.sum .lt {
  font-size: 14px;
}
.sum .ls {
  font-size: 15px;
  font-weight: 700;
}
.sum .ls.hl {
  color: var(--accent);
}
.btn-block {
  display: block;
  width: 100%;
}

/* 故事 */
.story .sr-h {
  display: flex;
  align-items: center;
  gap: 10px;
}
.sr-g {
  font-size: 26px;
}
.sr-n {
  font-size: 15px;
  font-weight: 700;
}
.sr-c {
  font-size: 12px;
  color: var(--txt-3);
}
.sr-b {
  margin-top: 10px;
  border-top: 1px solid var(--line);
  padding-top: 10px;
}
.sr-t {
  font-size: 13px;
  line-height: 1.75;
  color: var(--txt-2);
}
.sr-cut {
  display: flex;
  gap: 8px;
  margin: 10px 0;
}
.sr-cut > div {
  flex: 1;
  background: var(--card-2);
  border-radius: 10px;
  padding: 8px 4px;
  text-align: center;
}
.sr-cut b {
  display: block;
  font-size: 15px;
  color: var(--accent);
}
.sr-cut i {
  font-style: normal;
  font-size: 11px;
  color: var(--txt-3);
}

/* 网格 */
.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.gi {
  background: linear-gradient(180deg, var(--card) 0%, var(--card-2) 100%);
  border-radius: 14px;
  padding: 10px;
  box-shadow: var(--shadow, none);
}
.gi-img {
  position: relative;
  height: 84px;
  border-radius: 10px;
  background: var(--bg-2);
  display: flex;
  align-items: center;
  justify-content: center;
}
.gi-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 10px;
}
.sr-img {
  width: 40px;
  height: 40px;
  border-radius: 9px;
  object-fit: cover;
  flex: none;
}
.gi-glyph {
  font-size: 36px;
}
.gi-aid {
  position: absolute;
  left: 6px;
  top: 6px;
  background: var(--accent);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 6px;
}
.gi-name {
  font-size: 14px;
  font-weight: 700;
  margin-top: 6px;
}
.gi-origin {
  font-size: 11px;
  color: var(--txt-3);
  margin-top: 2px;
}
.gi-price {
  font-size: 15px;
  font-weight: 800;
  color: var(--accent);
  margin-top: 4px;
}
.gi-add {
  margin-top: 6px;
  text-align: center;
  font-size: 12px;
  padding: 6px 0;
  border-radius: 8px;
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 700;
}
.gi-add:active {
  transform: scale(0.96);
}

.faq .fq {
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}
.faq .fq:last-child {
  border-bottom: 0;
}
.fq-q {
  font-size: 14px;
  font-weight: 700;
}
.fq-a {
  font-size: 13px;
  line-height: 1.7;
  color: var(--txt-2);
  margin-top: 4px;
}
.empty-plan .rec-t {
  font-size: 15px;
}
</style>
