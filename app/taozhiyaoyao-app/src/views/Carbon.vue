<template>
  <div class="page no-tab cb">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">碳足迹</div>
      <div class="pgb" @click="showRule = !showRule">口径</div>
    </div>

    <!-- 累计减碳 -->
    <div class="cb-hero">
      <div class="ch-t">累计减碳</div>
      <div class="ch-v">{{ totalCo2 }}<i>kg CO₂e</i></div>
      <div class="ch-eq">
        相当于种下 <b>{{ trees }}</b> 棵树一年的固碳量 ·
        相当于少开燃油车 <b>{{ totalKm }}</b> 公里
      </div>
      <div class="ch-tier" v-if="currentTier">
        <span class="ct-badge" :style="{ background: currentTier.color }">{{ currentTier.name }}</span>
        <span class="ct-desc">{{ currentTier.desc }}</span>
      </div>
      <div class="ch-bar" v-if="upcomingTier">
        <div class="cb-fill" :style="{ width: tierPct + '%', background: upcomingTier.color }"></div>
      </div>
      <div class="ch-next" v-if="upcomingTier">
        再减 {{ (upcomingTier.min - totalCo2).toFixed(1) }}kg 解锁「{{ upcomingTier.name }}」
      </div>
      <div class="ch-next" v-else>已到最高等级「守山人」，剩下的都是纯粹的喜欢。</div>
    </div>

    <!-- 绿叶值 -->
    <div class="card pt-card" @click="go('/points')">
      <div class="row">
        <div class="flex-1">
          <div class="pc-t">绿叶值余额</div>
          <div class="pc-v">{{ balance }}<i>分</i><s>≈ ¥{{ (balance / 100).toFixed(2) }}</s></div>
          <div class="tiny">
            累计获得 {{ earnedPoints }} · 已用 {{ spentPoints }} · 出行 {{ tripCount }} 次
          </div>
        </div>
        <span class="pc-go">去兑换 ›</span>
      </div>
      <div class="pt-sub" v-if="donatedCny || farmerPaid">
        <span v-if="donatedCny">已捐公益金 ¥{{ donatedCny }}</span>
        <span v-if="farmerPaid">积分兑换为农户带来 ¥{{ farmerPaid }}</span>
      </div>
    </div>

    <!-- 证书墙 -->
    <div class="sect">
      <span class="st">我的减碳证书</span>
      <span class="sa">{{ green.certs.length }} 张</span>
    </div>
    <div v-if="green.certs.length" class="certs">
      <div
        v-for="c in green.certs"
        :key="c.id"
        class="cert"
        :style="{ '--cc': c.color }"
        @click="go('/certificate?id=' + c.id)"
      >
        <div class="ct-ic">🏅</div>
        <div class="ct-n">{{ c.name }}</div>
        <div class="ct-e">{{ c.en }}</div>
        <div class="ct-d">{{ fmtDate(c.at) }}</div>
      </div>
    </div>
    <div v-else class="card empty-c">
      <div class="ec-i">🏅</div>
      <div class="ec-t">还没有证书</div>
      <div class="tiny">走完一条线并结束出行，减碳量入账，跨过门槛就发证。</div>
    </div>

    <!-- 记录 -->
    <div class="sect">
      <span class="st">减碳记录</span>
      <span class="sa" @click="showAdd = !showAdd">{{ showAdd ? '收起' : '＋ 补录一次' }}</span>
    </div>

    <div v-if="showAdd" class="card add">
      <div class="form-label">出行名称</div>
      <input v-model="form.name" placeholder="如：西湖群山环线" />
      <div class="row two">
        <div class="flex-1">
          <div class="form-label">里程（km）</div>
          <input v-model="form.km" inputmode="decimal" placeholder="15.8" />
        </div>
        <div class="flex-1">
          <div class="form-label">爬升（m）</div>
          <input v-model="form.ascent" inputmode="numeric" placeholder="900" />
        </div>
      </div>
      <div class="btn btn-primary btn-block" style="margin-top: 12px" @click="submit">记一笔</div>
      <div class="tiny" style="margin-top: 8px">
        补录只认真实走过的里程。系统会按同一套系数折算，不做人工加成。
      </div>
    </div>

    <div v-if="green.records.length" class="list rec-list">
      <div v-for="r in green.records" :key="r.id" class="rr">
        <div class="rr-ic">🥾</div>
        <div class="rr-m flex-1">
          <div class="rr-n">{{ r.planName }}</div>
          <div class="tiny">{{ fmtDate(r.at) }} · {{ r.km }}km · 爬升 {{ r.ascentM }}m</div>
        </div>
        <div class="rr-r">
          <div class="rr-c">−{{ r.co2 }}kg</div>
          <div class="tiny">+{{ r.points }} 分</div>
        </div>
      </div>
    </div>
    <div v-else class="card empty-c">
      <div class="ec-i">🌱</div>
      <div class="ec-t">还没有减碳记录</div>
      <div class="tiny">结束一次出行会自动入账；没打卡也能在这里补录。</div>
      <div class="btn" style="margin-top: 10px" @click="seed">载入演示碳账</div>
    </div>

    <!-- 口径 -->
    <div v-if="showRule" class="card rule">
      <div class="rl-t">口径与系数</div>
      <div class="rl">
        <b>替代自驾</b>：燃油乘用车 0.171 kg CO₂e / 公里·人。徒步、骑行、露营出行的里程本可不产生这部分排放，
        因此按「相对自驾少排了多少」入账。
      </div>
      <div class="rl">
        <b>爬升加成</b>：1 米爬升 = 0.0002 kg。陡坡路段基本不可能开车进入，代表更高的非机动化程度。
      </div>
      <div class="rl">
        <b>树</b>：一棵成年乔木年固碳约 18.3 kg CO₂e，仅作直观换算，不作为核证减排量（不会拿去卖碳汇）。
      </div>
      <div class="rl">
        <b>绿叶值</b>：里程 2 分/km · 爬升 0.05 分/m · 减碳 10 分/kg。100 分 = 1 元，只用于兑换与捐赠。
      </div>
      <div class="tiny" style="margin-top: 8px">
        演示数据为本地记录，不构成任何碳资产或核证声明。
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { fmtDate, TREE_YEAR } from '../utils/carbon.js'
import {
  green,
  totalKm,
  totalCo2,
  balance,
  earnedPoints,
  spentPoints,
  tripCount,
  currentTier,
  upcomingTier,
  donatedCny,
  farmerPaid,
  addRecord,
  seedGreenDemo,
} from '../store/green.js'
import { toast } from '../wx/toast.js'

const router = useRouter()
const go = (p) => router.push(p)
const back = () => safeBack('/me')

const showRule = ref(false)
const showAdd = ref(false)
const form = ref({ name: '', km: '', ascent: '' })

const trees = computed(() => Math.round((totalCo2.value / TREE_YEAR) * 100) / 100)
const tierPct = computed(() => {
  const cur = currentTier.value
  const next = upcomingTier.value
  if (!next) return 100
  const lo = cur ? cur.min : 0
  return Math.max(2, Math.min(100, Math.round(((totalCo2.value - lo) / (next.min - lo)) * 100)))
})

function submit() {
  const km = Number(form.value.km)
  const up = Number(form.value.ascent) || 0
  if (!form.value.name.trim() || !km || km <= 0) {
    toast({ title: '请填写名称与里程', icon: 'none' })
    return
  }
  const r = addRecord({
    planName: form.value.name.trim(),
    km,
    ascentM: up,
    days: 1,
  })
  showAdd.value = false
  form.value = { name: '', km: '', ascent: '' }
  toast({
    title: r.newCerts.length
      ? `入账 −${r.record.co2}kg · 解锁「${r.newCerts[0].name}」`
      : `入账 −${r.record.co2}kg · +${r.record.points} 分`,
    icon: 'success',
  })
}

function seed() {
  seedGreenDemo()
  toast({ title: '已载入演示碳账', icon: 'success' })
}
</script>

<style scoped>
.cb .pghd .pgt {
  font-size: 16px;
  font-weight: 700;
}
.cb-hero {
  background: linear-gradient(150deg, rgba(31, 138, 77, 0.92) 0%, rgba(10, 74, 46, 0.96) 100%);
  color: #fff;
  border-radius: 16px;
  padding: 18px 16px;
  margin-bottom: 14px;
  box-shadow: 0 8px 24px rgba(10, 74, 46, 0.3);
}
.ch-t {
  font-size: 13px;
  opacity: 0.9;
}
.ch-v {
  font-size: 40px;
  font-weight: 800;
  line-height: 1.1;
  margin: 2px 0 6px;
}
.ch-v i {
  font-style: normal;
  font-size: 14px;
  font-weight: 600;
  margin-left: 6px;
  opacity: 0.9;
}
.ch-eq {
  font-size: 13px;
  line-height: 1.7;
  opacity: 0.95;
}
.ch-eq b {
  font-size: 15px;
}
.ch-tier {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}
.ct-badge {
  padding: 3px 10px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 800;
  color: #fff;
}
.ct-desc {
  font-size: 12px;
  opacity: 0.9;
}
.ch-bar {
  height: 8px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.22);
  margin-top: 10px;
  overflow: hidden;
}
.cb-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.4s ease;
}
.ch-next {
  font-size: 12px;
  margin-top: 6px;
  opacity: 0.92;
}

.pt-card .pc-t {
  font-size: 13px;
  color: var(--txt-2);
}
.pc-v {
  font-size: 28px;
  font-weight: 800;
  color: var(--accent);
  line-height: 1.2;
}
.pc-v i {
  font-style: normal;
  font-size: 13px;
  margin-left: 3px;
}
.pc-v s {
  font-size: 12px;
  color: var(--txt-3);
  margin-left: 8px;
  text-decoration: none;
}
.pc-go {
  color: var(--accent);
  font-size: 14px;
  font-weight: 700;
}
.pt-sub {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
  font-size: 12px;
  color: var(--accent);
}

.certs {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.cert {
  background: linear-gradient(160deg, var(--cc) 0%, rgba(0, 0, 0, 0.35) 160%);
  border-radius: 14px;
  padding: 12px;
  color: #fff;
  text-align: center;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
}
.ct-ic {
  font-size: 26px;
}
.ct-n {
  font-size: 15px;
  font-weight: 800;
  margin-top: 2px;
}
.ct-e {
  font-size: 10px;
  opacity: 0.85;
  letter-spacing: 0.4px;
}
.ct-d {
  font-size: 11px;
  opacity: 0.8;
  margin-top: 4px;
}

.rec-list .rr {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.rec-list .rr:last-child {
  border-bottom: 0;
}
.rr-ic {
  font-size: 22px;
}
.rr-n {
  font-size: 14px;
  font-weight: 700;
}
.rr-r {
  text-align: right;
}
.rr-c {
  font-size: 15px;
  font-weight: 800;
  color: var(--accent);
}

.add .form-label {
  font-size: 12px;
  color: var(--txt-3);
  margin: 8px 0 4px;
}
.add input {
  width: 100%;
  background: var(--bg-2);
  border: 1px solid var(--line);
  border-radius: 9px;
  padding: 9px 10px;
  color: var(--txt-1);
  font-size: 14px;
}
.two {
  gap: 10px;
}
.btn-block {
  display: block;
  width: 100%;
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

.rule .rl-t {
  font-size: 14px;
  font-weight: 700;
  margin-bottom: 6px;
}
.rule .rl {
  font-size: 13px;
  line-height: 1.75;
  color: var(--txt-2);
  padding: 6px 0;
  border-top: 1px solid var(--line);
}
.rule .rl b {
  color: var(--txt-1);
}
</style>
