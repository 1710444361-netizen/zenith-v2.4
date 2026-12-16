<template>
  <div class="page no-tab ins-page">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">户外保险</div>
      <div class="pgb" @click="go('/orders')">我的保单 ›</div>
    </div>

    <!-- 行程上下文 -->
    <div v-if="plan" class="ctx">
      <div class="ctx-1">
        <span class="ctx-n">{{ plan.name }}</span>
        <span
          v-if="plan.rating"
          class="ctx-lv"
          :style="{ background: plan.rating.levelColor }"
        >{{ plan.rating.levelName }} {{ plan.rating.score }}</span>
      </div>
      <div class="tiny">已按这条线的强度预填参数</div>
    </div>

    <!-- 推荐组合 -->
    <div class="sect"><span class="st">推荐组合</span><span class="sa">可单选，也可叠加</span></div>
    <div class="chiprow">
      <span
        v-for="p in suggested"
        :key="p.id"
        class="c"
        :class="{ on: selId === p.id }"
        @click="selId = p.id"
      >{{ p.icon }} {{ p.name }}</span>
    </div>

    <!-- 险种列表 -->
    <div class="sect"><span class="st">全部险种</span><span class="sa">{{ INS_PLANS.length }} 款</span></div>
    <div class="plans">
      <div
        v-for="p in INS_PLANS"
        :key="p.id"
        class="plan"
        :class="{ on: selId === p.id }"
        @click="selId = p.id"
      >
        <div class="pl-head">
          <div class="pl-ic">{{ p.icon }}</div>
          <div class="pl-main">
            <div class="pl-name">
              {{ p.name }}
              <span v-if="p.hot" class="pl-hot">热门</span>
            </div>
            <div class="tiny">{{ p.insurer }}</div>
          </div>
          <div class="pl-price">
            <b>{{ p.tagline }}</b>
          </div>
        </div>

        <div class="pl-cover">
          <div v-for="(c, i) in p.cover" :key="i" class="cv">
            <span class="cv-k">{{ c.k }}</span>
            <span class="cv-v">{{ c.v }}</span>
          </div>
        </div>

        <div class="pl-limit">
          <span class="lmt">承保强度 ≤ {{ p.levelCap }} 分 · {{ p.levelName }}</span>
          <span v-if="p.withRescue" class="lmt link">含救援联动</span>
        </div>

        <div v-if="over(p)" class="pl-warn">
          当前行程强度 {{ score }} 分超出该险种承保范围，不建议投保。
        </div>
        <div v-else-if="selId === p.id" class="pl-ex">
          除外：{{ p.exclude.join(' / ') }}
        </div>
      </div>
    </div>

    <!-- 保费试算 -->
    <div class="sect"><span class="st">保费试算</span><span class="sa">口径透明</span></div>
    <div class="form">
      <div class="frow">
        <label>保障天数</label>
        <div class="stepper">
          <span class="sp" @click="days = Math.max(1, days - 1)">−</span>
          <span class="sp-n">{{ days }}</span>
          <span class="sp" @click="days = Math.min(30, days + 1)">＋</span>
        </div>
      </div>
      <div class="frow">
        <label>被保人数</label>
        <div class="stepper">
          <span class="sp" @click="people = Math.max(1, people - 1)">−</span>
          <span class="sp-n">{{ people }}</span>
          <span class="sp" @click="people = Math.min(20, people + 1)">＋</span>
        </div>
      </div>
      <div v-if="sel && sel.rateOnValue" class="frow">
        <label>申报装备价值（元）</label>
        <input v-model.number="value" inputmode="numeric" placeholder="例如 8000" />
      </div>
      <div class="frow">
        <label>起保日期</label>
        <input v-model="startDate" type="date" />
      </div>
    </div>

    <div class="calc">
      <div v-for="(l, i) in q.lines" :key="i" class="calc-l">
        <span class="cl-k">{{ l.k }}</span>
        <span class="cl-v">{{ l.v }}</span>
      </div>
      <div v-if="q.warn" class="calc-warn">{{ q.warn }}</div>
    </div>

    <!-- 投保流程 -->
    <div class="sect"><span class="st">投保流程</span></div>
    <div class="flow">
      <div v-for="(f, i) in INS_FLOW" :key="i" class="fl">
        <div class="fl-i">{{ i + 1 }}</div>
        <div class="fl-b">
          <div class="lt">{{ f.t }}</div>
          <div class="ls">{{ f.s }}</div>
        </div>
      </div>
    </div>

    <div class="tiny foot">
      本页为竞赛演示，险种与费率结构为示例，承保主体为模拟的合作财险，不构成真实保险要约。
    </div>

    <div class="bar">
      <div class="bar-sum">
        <div class="bs-1">保费 <b>¥{{ q.premium }}</b></div>
        <div class="tiny">{{ sel ? sel.name : '' }}</div>
      </div>
      <div class="btn btn-primary bar-go" @click="submit">确认投保</div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { INS_PLANS, INS_BY_ID, INS_FLOW, quote, suggestPlans } from '../data/insurance.js'
import { store } from '../store.js'
import { buyPolicy } from '../store/commerce.js'
import { toast } from '../wx/toast.js'

const router = useRouter()
const back = () => safeBack('/toolbox')
const go = (p) => router.push(p)

const plan = computed(() => store.plans.find((p) => p.rating) || null)
const score = computed(() => (plan.value && plan.value.rating && plan.value.rating.score) || 20)
const days = ref((plan.value && plan.value.days) || 2)
const people = ref(1)
const value = ref(0)
const startDate = ref('')
const selId = ref('')

const suggested = computed(() => {
  const s = suggestPlans({ score: score.value, days: days.value, hasGear: true })
  return s.length ? s : [INS_PLANS[0]]
})

watch(
  suggested,
  (s) => {
    if (!selId.value && s.length) selId.value = s[0].id
  },
  { immediate: true },
)

const sel = computed(() => INS_BY_ID[selId.value] || null)
const q = computed(() =>
  quote({
    planId: selId.value || INS_PLANS[0].id,
    days: days.value,
    people: people.value,
    score: score.value,
    value: value.value,
  }),
)

const over = (p) => score.value > p.levelCap

function submit() {
  if (!sel.value) return
  if (over(sel.value)) {
    toast({ title: '该险种不承保当前强度，请换险种', icon: 'none' })
    return
  }
  const pol = buyPolicy({
    planId: sel.value.id,
    days: days.value,
    people: people.value,
    premium: q.value.premium,
    startDate: startDate.value,
  })
  if (!pol) return
  toast({ title: '投保成功，已生成电子保单', icon: 'success' })
  router.push('/orders')
}
</script>

<style scoped>
.ins-page {
  padding-bottom: calc(78px + var(--safe-b));
}
.sub {
  margin-top: 0;
  line-height: 1.6;
}

.ctx {
  margin-top: 14px;
  padding: 11px 13px;
  border-radius: var(--r-card);
  background: var(--accent-soft);
  border: 1px solid var(--line-strong);
}
.ctx-1 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 2px;
}
.ctx-n {
  font-size: 15px;
  font-weight: 700;
}
.ctx-lv {
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  border-radius: 999px;
  padding: 2px 8px;
}

.plans {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.plan {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  padding: 13px 14px;
  transition: border-color 0.15s, background-color 0.15s;
}
.plan.on {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.pl-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.pl-ic {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--accent-soft);
  color: var(--accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  font-weight: 700;
  flex: none;
}
.pl-main {
  flex: 1;
  min-width: 0;
}
.pl-name {
  font-size: 15px;
  font-weight: 700;
}
.pl-hot {
  font-size: 10px;
  font-weight: 600;
  background: var(--accent);
  color: var(--accent-ink);
  border-radius: 5px;
  padding: 1px 6px;
  margin-left: 5px;
  vertical-align: 1px;
}
.pl-price b {
  font-size: 13px;
  color: var(--accent);
  white-space: nowrap;
}

.pl-cover {
  margin: 11px 0 9px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cv {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
}
.cv-k {
  color: var(--txt-2);
}
.cv-v {
  font-weight: 600;
}

.pl-limit {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.lmt {
  font-size: 11px;
  color: var(--txt-3);
  background: var(--bg-2);
  border-radius: 5px;
  padding: 2px 7px;
}
.lmt.link {
  color: var(--accent);
}
.pl-warn {
  margin-top: 9px;
  font-size: 12px;
  color: var(--danger);
  line-height: 1.5;
}
.pl-ex {
  margin-top: 9px;
  font-size: 12px;
  color: var(--txt-3);
  line-height: 1.6;
}

.form {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  overflow: hidden;
}
.frow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 14px;
  border-bottom: 1px solid var(--line);
}
.frow:last-child {
  border-bottom: 0;
}
.frow label {
  margin: 0;
  font-size: 14px;
  color: var(--txt-1);
}
.frow input {
  max-width: 62%;
  text-align: right;
}
.stepper {
  display: flex;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow: hidden;
  flex: none;
}
.sp {
  width: 34px;
  text-align: center;
  padding: 4px 0;
  color: var(--txt-2);
}
.sp:active {
  background: var(--accent-soft);
  color: var(--accent);
}
.sp-n {
  min-width: 40px;
  text-align: center;
  font-size: 14px;
  border-left: 1px solid var(--line);
  border-right: 1px solid var(--line);
  padding: 4px 0;
}

.calc {
  margin-top: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  padding: 12px 14px;
}
.calc-l {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
  padding: 3px 0;
}
.cl-k {
  color: var(--txt-2);
}
.cl-v {
  font-weight: 600;
}
.calc-warn {
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--warn);
}

.flow {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.fl {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}
.fl-i {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1px solid var(--line-strong);
  color: var(--accent);
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  margin-top: 1px;
}
.fl-b .lt {
  font-size: 14px;
  font-weight: 600;
}
.fl-b .ls {
  font-size: 12px;
  color: var(--txt-3);
  line-height: 1.55;
}

.foot {
  margin: 16px 2px 0;
  line-height: 1.6;
}

.bar-sum {
  flex: 1;
  min-width: 0;
}
.bs-1 {
  font-size: 13px;
  color: var(--txt-2);
}
.bs-1 b {
  font-size: 20px;
  color: var(--accent);
}
.bar-go {
  flex: none;
  padding: 11px 26px;
}
</style>
