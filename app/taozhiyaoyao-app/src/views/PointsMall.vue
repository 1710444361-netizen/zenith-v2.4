<template>
  <div class="page no-tab pm">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">绿叶值兑换</div>
      <div class="pgb" @click="go('/carbon')">碳足迹 ›</div>
    </div>

    <!-- 余额 -->
    <div class="pm-hero">
      <div class="ph-t">绿叶值余额</div>
      <div class="ph-v">{{ balance }}<i>分</i></div>
      <div class="ph-eq">
        100 分 = 1 元 · 全部来自真实走过的里程（{{ tripCount }} 次出行，累计减碳 {{ totalCo2 }}kg）
      </div>
      <div class="ph-row">
        <div><b>{{ earnedPoints }}</b><i>累计获得</i></div>
        <div><b>{{ spentPoints }}</b><i>已使用</i></div>
        <div><b>{{ donatedCny }}</b><i>已捐（元）</i></div>
        <div><b>{{ farmerPaid }}</b><i>给农户（元）</i></div>
      </div>
    </div>

    <!-- 规则：一句话说清助农怎么结算 -->
    <div class="card rule-card">
      <div class="rc-t">用积分换助农路餐，农户拿到的是现金结算价</div>
      <div class="rc-s">
        你出的是积分，平台把差额补上，合作社按原价结算 —— 所以你没花钱，农民也没少拿钱。
        每一笔都会记在下面，可对账。
      </div>
    </div>

    <!-- 分类 -->
    <div class="chiprow">
      <span
        v-for="k in POINT_KINDS"
        :key="k.id"
        class="c"
        :class="{ on: kind === k.id }"
        @click="kind = k.id"
      >{{ k.name }}</span>
    </div>

    <!-- 兑换列表 -->
    <div class="grid">
      <div v-for="it in list" :key="it.id" class="pi" :class="{ off: balance < it.cost }">
        <div class="pi-g">{{ it.glyph }}</div>
        <div class="pi-n">{{ it.name }}</div>
        <div class="pi-d">{{ it.desc }}</div>
        <div v-if="it.farmerCut" class="pi-f">农户结算 ¥{{ it.farmerCut }} · {{ it.origin }}</div>
        <div class="pi-c">
          <b>{{ it.cost }}</b> 分
          <s v-if="it.kind !== 'donate'">≈ ¥{{ it.value }}</s>
        </div>
        <div class="pi-b" @click="redeem(it)">
          {{ balance < it.cost ? `还差 ${it.cost - balance} 分` : '立即兑换' }}
        </div>
      </div>
    </div>

    <!-- 兑换记录 -->
    <div class="sect"><span class="st">兑换与捐赠记录</span><span class="sa">{{ green.redeems.length }} 条</span></div>
    <div v-if="green.redeems.length" class="list">
      <div v-for="r in green.redeems" :key="r.id" class="rd">
        <div class="rd-g">{{ r.glyph }}</div>
        <div class="rd-m flex-1">
          <div class="rd-n">{{ r.name }} <span v-if="r.qty > 1">×{{ r.qty }}</span></div>
          <div class="tiny">{{ fmtDate(r.at) }} · {{ KIND_NAME[r.kind] || '兑换' }}</div>
        </div>
        <div class="rd-c">−{{ r.cost }}</div>
      </div>
    </div>
    <div v-else class="card empty-c">
      <div class="ec-i">🎁</div>
      <div class="ec-t">还没有兑换过</div>
      <div class="tiny">走一次 15 公里、爬升 900 米的线，大约能拿 100 分。</div>
    </div>

    <div class="tiny foot">
      绿叶值不可转让、不可提现，只能兑换或捐赠。兑换助农商品时，平台按农户结算价全额支付，不从积分里折算。
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { POINT_ITEMS, POINT_KINDS } from '../data/points.js'
import {
  green,
  balance,
  earnedPoints,
  spentPoints,
  tripCount,
  totalCo2,
  donatedCny,
  farmerPaid,
  redeem as doRedeem,
} from '../store/green.js'
import { addOrder, setMember } from '../store/commerce.js'
import { fmtDate } from '../utils/carbon.js'
import { toast } from '../wx/toast.js'

const router = useRouter()
const go = (p) => router.push(p)
const back = () => safeBack('/carbon')

const kind = ref('all')
const list = computed(() =>
  kind.value === 'all' ? POINT_ITEMS : POINT_ITEMS.filter((x) => x.kind === kind.value),
)

const KIND_NAME = {
  food: '助农路餐兑换',
  gear: '装备周边',
  member: '救援会员',
  course: '培训抵扣券',
  donate: '公益捐赠',
}

function redeem(it) {
  const r = doRedeem(it.id, 1)
  if (!r) {
    toast({ title: `积分不够，还差 ${it.cost - balance.value} 分`, icon: 'none' })
    return
  }
  // 兑换结果落到各自的账上，方便在对应页面查到
  // 会员天数由积分兑换而来：直接开通救援锁定（Pro 档），到期时间写在会员卡里
  if (it.kind === 'member') setMember('rc-pro')
  if (it.kind === 'food' || it.kind === 'gear') {
    addOrder({
      id: r.id,
      kind: 'points',
      createdAt: r.at,
      title: it.name,
      optName: '绿叶值兑换',
      qty: 1,
      pay: 0,
      points: r.cost,
      farmerCut: it.farmerCut || 0,
      status: 'paid',
    })
  }
  toast({
    title: it.kind === 'donate' ? `已捐 ¥${it.value} · 全额拨付` : `兑换成功 · ${it.name}`,
    icon: 'success',
  })
}
</script>

<style scoped>
.pm .pghd .pgt {
  font-size: 16px;
  font-weight: 700;
}
.pm-hero {
  background: linear-gradient(150deg, rgba(31, 138, 77, 0.92) 0%, rgba(10, 74, 46, 0.96) 100%);
  color: #fff;
  border-radius: 16px;
  padding: 16px;
  margin-bottom: 12px;
}
.ph-t {
  font-size: 13px;
  opacity: 0.9;
}
.ph-v {
  font-size: 36px;
  font-weight: 800;
  line-height: 1.2;
}
.ph-v i {
  font-style: normal;
  font-size: 14px;
  margin-left: 4px;
}
.ph-eq {
  font-size: 12px;
  opacity: 0.92;
  line-height: 1.6;
}
.ph-row {
  display: flex;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.25);
}
.ph-row > div {
  flex: 1;
  text-align: center;
}
.ph-row b {
  display: block;
  font-size: 16px;
}
.ph-row i {
  font-style: normal;
  font-size: 11px;
  opacity: 0.75;
}

.rule-card {
  border-left: 3px solid var(--accent);
}
.rc-t {
  font-size: 14px;
  font-weight: 700;
  color: var(--accent);
}
.rc-s {
  font-size: 13px;
  line-height: 1.7;
  color: var(--txt-2);
  margin-top: 4px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin-top: 12px;
}
.pi {
  background: linear-gradient(180deg, var(--card) 0%, var(--card-2) 100%);
  border-radius: 14px;
  padding: 12px;
  box-shadow: var(--shadow, none);
  display: flex;
  flex-direction: column;
}
.pi.off {
  opacity: 0.62;
}
.pi-g {
  font-size: 30px;
}
.pi-n {
  font-size: 14px;
  font-weight: 700;
  margin-top: 4px;
}
.pi-d {
  font-size: 12px;
  color: var(--txt-2);
  line-height: 1.6;
  margin-top: 3px;
  flex: 1;
}
.pi-f {
  font-size: 11px;
  color: var(--accent);
  margin-top: 4px;
}
.pi-c {
  margin-top: 8px;
  font-size: 12px;
  color: var(--txt-3);
}
.pi-c b {
  font-size: 18px;
  color: var(--accent);
}
.pi-c s {
  text-decoration: none;
  margin-left: 6px;
}
.pi-b {
  margin-top: 8px;
  text-align: center;
  padding: 8px 0;
  border-radius: 9px;
  background: var(--accent-grad, var(--accent));
  color: var(--accent-ink, #fff);
  font-size: 14px;
  font-weight: 700;
}
.pi.off .pi-b {
  background: var(--card-2);
  color: var(--txt-3);
}
.pi-b:active {
  transform: scale(0.96);
}

.rd {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.rd:last-child {
  border-bottom: 0;
}
.rd-g {
  font-size: 22px;
}
.rd-n {
  font-size: 14px;
  font-weight: 700;
}
.rd-c {
  font-size: 15px;
  font-weight: 800;
  color: var(--danger);
}
.empty-c {
  text-align: center;
}
.ec-i {
  font-size: 30px;
}
.ec-t {
  font-size: 15px;
  font-weight: 700;
  margin: 4px 0;
}
.foot {
  margin: 14px 2px 0;
  line-height: 1.7;
}
</style>
