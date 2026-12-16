<template>
  <div class="page no-tab">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">我的订单</div>
    </div>

    <!-- 概览 -->
    <div class="sum">
      <div class="sum-c">
        <div class="sum-v">{{ orders.length }}</div>
        <div class="sum-k">订单总数</div>
      </div>
      <div class="sum-c">
        <div class="sum-v">¥{{ totalPay.toLocaleString('zh-CN') }}</div>
        <div class="sum-k">累计支出</div>
      </div>
      <div class="sum-c">
        <div class="sum-v">{{ policies.length }}</div>
        <div class="sum-k">在保保单</div>
      </div>
      <div class="sum-c">
        <div class="sum-v">{{ commerce.member ? '已开通' : '未开通' }}</div>
        <div class="sum-k">救援锁定</div>
      </div>
    </div>

    <div class="demo-bar">
      <span class="tiny">演示：</span>
      <span class="c" @click="seed">载入演示订单</span>
      <span v-if="hasDemo" class="c" @click="clearDemo">清除演示数据</span>
      <span class="c" @click="reset">清空全部</span>
    </div>

    <!-- 会员 / 救援状态 -->
    <div v-if="commerce.member" class="hero mem">
      <div class="mem-1">
        <span class="mem-t">{{ curTier.name }}</span>
        <span class="mem-b">生效中</span>
      </div>
      <div class="tiny">
        有效期至 {{ untilText }} · 救援费用额度 ¥{{ (cov.total / 10000).toFixed(0) }} 万
      </div>
    </div>
    <div v-else class="hero mem off" @click="go('/rescue-lock')">
      <div class="mem-t">还没开救援锁定</div>
      <div class="tiny">多日无信号行程建议开启，超时未报平安会自动预警 · 去开通 ›</div>
    </div>

    <!-- 分类 -->
    <div class="chiprow" style="margin-top: 14px">
      <span
        v-for="t in TABS"
        :key="t.id"
        class="c"
        :class="{ on: tab === t.id }"
        @click="tab = t.id"
      >{{ t.name }}</span>
    </div>

    <div class="sect">
      <span class="st">{{ tabName }}</span>
      <span class="sa">{{ list.length }} 条</span>
    </div>

    <div v-if="list.length" class="olist">
      <div v-for="o in list" :key="o.id + o.kind" class="oc">
        <div class="oc-h">
          <span class="oc-kind" :class="o.kind">{{ kindName(o.kind) }}</span>
          <span v-if="o.demo" class="oc-demo">演示</span>
          <span class="tiny oc-id">{{ o.id }}</span>
          <span class="oc-st">{{ statusText(o) }}</span>
        </div>

        <div class="oc-t">{{ o.title }}</div>

        <!-- 装备 / 助农路餐 / 山区农家乐 / 混合助农单（同一本账，助农单多一行农户收益） -->
        <template v-if="AID_OR_SHOP.includes(o.kind)">
          <div class="oc-items">
            <div v-for="(x, i) in o.items || []" :key="i" class="oc-it">
              <span class="oc-in">{{ x.name }}</span>
              <span class="tiny">¥{{ x.price }} × {{ x.qty }}</span>
            </div>
          </div>
          <div v-if="o.kind !== 'shop' && o.farmerCut" class="oc-farm">
            🌾 这笔订单为农户带来 <b>¥{{ o.farmerCut }}</b>
            <span v-if="o.origins && o.origins.length">· {{ o.origins.join('、') }}</span>
            <span class="tiny"> · 平台抽成 ¥{{ o.platformFee || 0 }}</span>
          </div>
          <div class="oc-foot">
            <span class="tiny">{{ o.name }} · {{ o.phone }}</span>
            <span class="oc-pay">¥{{ o.pay }}</span>
          </div>
        </template>

        <!-- 绿叶值兑换 -->
        <template v-else-if="o.kind === 'points'">
          <div class="oc-meta">
            <span>{{ o.optName }}</span>
            <span>{{ o.points }} 分</span>
          </div>
          <div v-if="o.farmerCut" class="oc-farm">
            🌾 平台按结算价向农户支付 <b>¥{{ o.farmerCut }}</b>，不从积分里折算
          </div>
          <div class="oc-foot">
            <span class="tiny">{{ fmt(o.createdAt) }}</span>
            <span class="oc-pay">¥0</span>
          </div>
        </template>

        <!-- 旅行预订 -->
        <template v-else-if="o.kind === 'travel'">
          <div class="oc-meta">
            <span>{{ o.typeName }}</span>
            <span v-if="o.optName">{{ o.optName }}</span>
            <span>× {{ o.qty }}</span>
          </div>
          <div v-if="o.loc" class="tiny oc-loc">📍 {{ o.loc }}</div>
          <div v-if="o.platformFee" class="oc-fee">
            💳 含平台服务费 <b>¥{{ o.platformFee }}</b>
            <span v-if="o.feeRate" class="tiny">（费率 {{ ratePct(o.feeRate) }}%）</span>
            <span v-if="o.settleTo" class="tiny"> · 结算给供应方 ¥{{ o.settleTo }}</span>
          </div>
          <div class="oc-foot">
            <span class="tiny">{{ fmt(o.createdAt) }}</span>
            <span class="oc-pay">¥{{ o.pay }}</span>
          </div>
        </template>

        <!-- 保险 -->
        <template v-else-if="o.kind === 'insurance'">
          <div class="oc-meta">
            <span>{{ o.optName }}</span>
            <span v-if="polOf(o)" class="oc-cov">保额 ¥{{ (polOf(o).coverage / 10000).toFixed(0) }} 万</span>
          </div>
          <div v-if="polOf(o) && polOf(o).rescueLinked" class="oc-link">已联动救援锁定 · 出勤费用可直接报销</div>
          <div class="oc-foot">
            <span class="tiny">{{ fmt(o.createdAt) }}</span>
            <span class="oc-pay">¥{{ o.pay }}</span>
          </div>
        </template>

        <!-- 会员 -->
        <template v-else>
          <div class="oc-meta"><span>{{ o.optName }}</span></div>
          <div class="oc-foot">
            <span class="tiny">{{ fmt(o.createdAt) }}</span>
            <span class="oc-pay">¥{{ o.pay }}</span>
          </div>
        </template>
      </div>
    </div>

    <div v-else class="empty">
      <div class="e-i">🗂</div>
      <!-- 「全部」不是一类订单，直接拼会得到「还没有全部」这种病句 -->
      <div class="e-t">{{ tabName ? `还没有${tabName}订单` : '还没有订单' }}</div>
      <div class="tiny">装备、住宿、交通、门票、保险、会员的订单都会汇总到这里</div>
      <div class="e-chips">
        <span class="c" @click="go('/shop')">逛装备</span>
        <span class="c" @click="go('/travel')">订吃住行</span>
        <span class="c" @click="go('/insurance')">买保险</span>
      </div>
    </div>

    <div class="tiny foot">
      演示订单数据，保存在本机浏览器中；清除数据后即消失。
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { commerce, seedCommerceDemo, clearCommerceDemo, resetCommerce } from '../store/commerce.js'
import { RC_BY_ID, rescueCoverage } from '../data/rescue.js'
import { toast } from '../wx/toast.js'

const router = useRouter()
const back = () => safeBack('/toolbox')
const go = (p) => router.push(p)

const hasDemo = computed(
  () =>
    commerce.orders.some((o) => o.demo) ||
    commerce.policies.some((p) => p.demo) ||
    !!(commerce.member && commerce.member.demo),
)

function seed() {
  seedCommerceDemo()
  toast({ title: '已载入演示订单', icon: 'success' })
}
function clearDemo() {
  clearCommerceDemo()
  toast({ title: '已清除演示数据', icon: 'success' })
}
function reset() {
  resetCommerce()
  toast({ title: '已清空全部订单与保单', icon: 'none' })
}

/* 页签按「业务归属」分组，不是按 kind 精确匹配 ——
   农家乐属于吃住行票、助农路餐属于装备，精确匹配会让它们只在「全部」里出现，
   演示时点进分类页签会以为订单丢了。 */
const TABS = [
  { id: 'all', name: '全部' },
  { id: 'travel', name: '吃住行票', kinds: ['travel', 'farmstay'] },
  { id: 'shop', name: '装备', kinds: ['shop', 'trailfood', 'aid'] },
  { id: 'insurance', name: '保险', kinds: ['insurance'] },
  { id: 'member', name: '会员', kinds: ['member'] },
  { id: 'points', name: '绿叶值', kinds: ['points'] },
]
const tab = ref('all')
// 「全部」不是一类订单，空态里要说「还没有订单」而不是「还没有全部」，所以这里对 all 返回空串
const tabName = computed(() => {
  const t = TABS.find((x) => x.id === tab.value)
  return t && t.id !== 'all' ? t.name : ''
})

const orders = computed(() => commerce.orders)
const list = computed(() => {
  if (tab.value === 'all') return orders.value
  const t = TABS.find((x) => x.id === tab.value)
  const kinds = (t && t.kinds) || [tab.value]
  return orders.value.filter((o) => kinds.includes(o.kind))
})
const policies = computed(() => commerce.policies)
const totalPay = computed(() => orders.value.reduce((m, o) => m + (o.pay || 0), 0))

const curTier = computed(() => RC_BY_ID[(commerce.member && commerce.member.tier) || 'rc-free'])
const cov = computed(() =>
  rescueCoverage({ tier: (commerce.member && commerce.member.tier) || 'rc-free', policies: policies.value }),
)
const untilText = computed(() => {
  if (!commerce.member) return ''
  const d = new Date(commerce.member.until)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})

const KIND = {
  shop: '装备',
  trailfood: '助农路餐',
  farmstay: '山区农家乐',
  aid: '助农订单',
  points: '绿叶值',
  travel: '预订',
  insurance: '保险',
  member: '会员',
}
const kindName = (k) => KIND[k] || '订单'

/** 走「商品明细」渲染方式的订单类型（装备与三种助农单共用一套结构） */
const AID_OR_SHOP = ['shop', 'trailfood', 'farmstay', 'aid']

/** 费率转百分比（模板里不能直接用 Math） */
const ratePct = (r) => Math.round((r || 0) * 100)

const STATUS = { paid: '已支付', active: '生效中' }
const statusText = (o) => STATUS[o.status] || '已完成'

const polOf = (o) => policies.value.find((p) => p.id === o.id) || null

function fmt(ts) {
  const d = new Date(ts)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
</script>

<style scoped>
.demo-bar {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  margin: 0 0 12px;
}
.demo-bar .c {
  font-size: 12px;
  padding: 6px 12px;
  border-radius: var(--r-btn);
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--txt-2);
}
.demo-bar .c:active {
  border-color: var(--accent);
  color: var(--accent);
}
.oc-demo {
  font-size: 10px;
  font-weight: 600;
  color: var(--txt-3);
  border: 1px dashed var(--line-strong);
  border-radius: 5px;
  padding: 1px 6px;
  flex: none;
}

.sum {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 9px;
  margin-bottom: 12px;
}
.sum-c {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  padding: 12px;
}
.sum-v {
  font-size: 18px;
  font-weight: 700;
  color: var(--accent);
}
.sum-k {
  font-size: 11px;
  color: var(--txt-3);
  margin-top: 2px;
}

.mem {
  margin-bottom: 0;
}
.mem.off {
  background: var(--card);
  border-color: var(--line);
}
.mem-1 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 3px;
}
.mem-t {
  font-size: 15px;
  font-weight: 700;
}
.mem-b {
  font-size: 11px;
  font-weight: 700;
  background: var(--accent);
  color: var(--accent-ink);
  border-radius: 5px;
  padding: 2px 7px;
}

.olist {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.oc {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  padding: 12px 14px;
}
.oc-h {
  display: flex;
  align-items: center;
  gap: 8px;
}
.oc-kind {
  font-size: 10px;
  font-weight: 700;
  border-radius: 5px;
  padding: 2px 7px;
  background: var(--accent-soft);
  color: var(--accent);
}
.oc-kind.travel {
  background: var(--bg-2);
  color: var(--txt-2);
}
.oc-kind.trailfood,
.oc-kind.farmstay,
.oc-kind.aid {
  background: linear-gradient(135deg, #1f8a4d, #0e5c3a);
  color: #fff;
}
.oc-kind.points {
  background: #65a30d;
  color: #fff;
}
.oc-farm {
  margin-top: 8px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--accent);
  background: var(--accent-soft);
  border-radius: 8px;
  padding: 7px 9px;
}
.oc-farm b {
  font-size: 14px;
}
/* 携程模式那条账：平台服务费是营收，用中性色和助农的绿色区分开 */
.oc-fee {
  margin-top: 8px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--txt-2);
  background: var(--bg-2);
  border-radius: 8px;
  padding: 7px 9px;
}
.oc-fee b {
  font-size: 14px;
  color: #c8892a;
}
.oc-kind.insurance {
  background: var(--info);
  color: #fff;
}
.oc-kind.member {
  background: var(--warn);
  color: var(--warn-ink, #1a1a1a);
}
.oc-id {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.oc-st {
  font-size: 11px;
  color: var(--accent);
  flex: none;
}
.oc-t {
  font-size: 15px;
  font-weight: 600;
  margin: 8px 0 6px;
  line-height: 1.4;
}
.oc-items {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.oc-it {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
}
.oc-in {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.oc-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  font-size: 12.5px;
  color: var(--txt-2);
}
.oc-cov {
  color: var(--accent);
  font-weight: 600;
}
.oc-link {
  font-size: 12px;
  color: var(--accent);
  background: var(--accent-soft);
  border-radius: 7px;
  padding: 5px 9px;
  margin-top: 7px;
}
.oc-loc {
  margin-top: 4px;
}
.oc-foot {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-top: 9px;
  padding-top: 9px;
  border-top: 1px solid var(--line);
}
.oc-pay {
  font-size: 16px;
  font-weight: 700;
  color: var(--accent);
}

.empty {
  text-align: center;
  padding: 44px 16px 20px;
}
.e-i {
  font-size: 40px;
  opacity: 0.5;
}
.e-t {
  font-size: 15px;
  font-weight: 600;
  margin: 8px 0 4px;
}
.e-chips {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}
.e-chips .c {
  font-size: 12px;
  padding: 7px 14px;
  border-radius: var(--r-btn);
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--txt-2);
}

.foot {
  margin: 18px 2px 0;
}
</style>
