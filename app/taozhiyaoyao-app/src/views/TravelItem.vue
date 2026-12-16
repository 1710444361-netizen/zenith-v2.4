<template>
  <div class="page no-tab item-page">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgb" @click="go('/orders')">订单 ›</div>
    </div>

    <template v-if="it">
      <div class="shot">
        <CoverArt :art="it.art" />
        <span class="badge">{{ typeName }}</span>
      </div>

      <div class="name">{{ it.name }}</div>
      <div class="brand">{{ it.brand }}</div>
      <div class="row" style="gap: 14px; margin: 8px 0 0">
        <span class="tiny">📍 {{ it.loc }}</span>
        <span class="tiny">🚩 {{ it.dist }}</span>
      </div>
      <div class="tiny" style="margin-top: 4px">
        评分 {{ it.rating }} · 已售 {{ it.sold }} · 可订 {{ it.stock }}
      </div>

      <div class="price-row">
        <span class="price">¥{{ curPrice }}</span>
        <span class="tiny">{{ it.unit }}</span>
        <s v-if="it.orig" class="orig">¥{{ it.orig }}</s>
      </div>

      <div class="tags">
        <span v-for="(t, i) in it.tags" :key="i" class="tag">{{ t }}</span>
      </div>

      <!-- 选项 -->
      <div class="sect">
        <span class="st">{{ it.optLabel }}</span>
        <span v-if="chosen && chosen.note" class="sa">{{ chosen.note }}</span>
      </div>
      <div class="opts">
        <div
          v-for="(o, i) in it.opts"
          :key="i"
          class="opt"
          :class="{ on: optIndex === i, off: o.off }"
          @click="pick(i)"
        >
          <div class="opt-n">{{ o.name }}</div>
          <div class="opt-p">
            <span v-if="o.off" class="tiny">已满</span>
            <template v-else>
              <b>¥{{ o.price || it.price }}</b>
              <span v-if="o.price && o.price !== it.price" class="tiny">
                {{ o.price > it.price ? '旺季' : '优惠' }}
              </span>
            </template>
          </div>
        </div>
      </div>

      <!-- 出行日期（套餐的日期已含在档期里）+ 数量 -->
      <div class="form">
        <div v-if="it.type !== 'package'" class="frow">
          <label>入住 / 使用日期</label>
          <input v-model="date" type="date" />
        </div>
        <div class="frow qty-row">
          <label>{{ qtyLabel }}</label>
          <div class="stepper">
            <span class="sp" @click="qty = Math.max(1, qty - 1)">−</span>
            <span class="sp-n">{{ qty }}</span>
            <span class="sp" @click="qty = Math.min(20, qty + 1)">＋</span>
          </div>
        </div>
      </div>

      <!-- 包含 -->
      <div class="sect"><span class="st">费用包含</span></div>
      <div class="list">
        <div v-for="(x, i) in it.includes" :key="i" class="lrow">
          <div class="lic">✓</div>
          <div class="lmain"><div class="lt">{{ x }}</div></div>
        </div>
      </div>

      <!-- 须知 -->
      <div class="sect"><span class="st">预订须知</span></div>
      <div class="card note">{{ it.notes }}</div>

      <!-- 与该行程的配合度（仅套餐） -->
      <template v-if="it.type === 'package' && plan">
        <div class="sect"><span class="st">和你当前行程的关系</span></div>
        <div class="card fit" :class="fitCls">
          <div class="fit-t">{{ fitText }}</div>
          <div class="tiny">
            当前行程「{{ plan.name }}」强度
            {{ (plan.rating && plan.rating.score) || '—' }} 分，本线路建议强度
            {{ it.needScore }} 分以上。
          </div>
        </div>
      </template>

      <div class="cross">
        <span class="c" @click="go('/insurance')">加一份保险</span>
        <span class="c" @click="go('/rescue-lock')">开救援锁定</span>
        <span class="c" @click="go('/shop')">补装备</span>
      </div>

      <div class="tiny foot">演示预订流程，不接真实支付通道。</div>
    </template>

    <div v-else class="card muted">项目不存在或已下架。</div>

    <div v-if="it" class="bar">
      <div class="bar-sum">
        <div class="bs-1">合计 <b>¥{{ pay }}</b></div>
        <div class="tiny">{{ chosen ? chosen.name : '' }} × {{ qty }}</div>
      </div>
      <div class="btn btn-primary bar-go" @click="submit">立即预订</div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import CoverArt from '../components/CoverArt.vue'
import { ITEM_BY_ID, TYPE_BY_ID } from '../data/travel.js'
import { bookTravel } from '../store/commerce.js'
import { store } from '../store.js'
import { toast } from '../wx/toast.js'

const router = useRouter()
const back = () => safeBack('/travel-list')
const go = (p) => router.push(p)

const it = computed(() => ITEM_BY_ID[String(router.currentRoute.value.query.id || '')] || null)
const typeName = computed(() => (it.value && (TYPE_BY_ID[it.value.type] || {}).name) || '')

const optIndex = ref(0)
const qty = ref(1)
const date = ref('')

const chosen = computed(() => (it.value && it.value.opts[optIndex.value]) || null)
const curPrice = computed(() =>
  chosen.value && chosen.value.price ? chosen.value.price : (it.value && it.value.price) || 0,
)
const pay = computed(() => curPrice.value * qty.value)

const qtyLabel = computed(() => {
  const t = it.value && it.value.type
  if (t === 'stay') return '间数 / 帐篷数'
  if (t === 'transport') return '人数 / 车数'
  if (t === 'food') return '份数'
  if (t === 'ticket') return '人数'
  return '人数'
})

function pick(i) {
  const o = it.value.opts[i]
  if (o.off) {
    toast({ title: '该档期已满，换一个', icon: 'none' })
    return
  }
  optIndex.value = i
}

const plan = computed(() => store.plans.find((p) => p.rating) || null)
const score = computed(() => (plan.value && plan.value.rating && plan.value.rating.score) || 0)
const fitCls = computed(() => {
  const need = it.value.needScore || 0
  if (score.value + 12 < need) return 'hard'
  if (score.value - 25 > need) return 'easy'
  return 'ok'
})
const fitText = computed(() => {
  if (fitCls.value === 'hard') return '这条线路超出你当前行程的强度，建议先积累经验'
  if (fitCls.value === 'easy') return '这条线路比你当前行程轻松，适合作为放松或带新人'
  return '强度匹配，适合作为你这条线的执行方案'
})

function submit() {
  if (!chosen.value || chosen.value.off) {
    toast({ title: '请选择可预订的档期', icon: 'none' })
    return
  }
  const order = bookTravel({
    itemId: it.value.id,
    optIndex: optIndex.value,
    qty: qty.value,
    date: date.value || (it.value.type === 'package' ? chosen.value.name : ''),
  })
  if (!order) return
  toast({ title: '预订成功', icon: 'success' })
  router.replace('/orders')
}
</script>

<style scoped>
.item-page {
  padding-bottom: calc(78px + var(--safe-b));
}
.shot {
  position: relative;
  height: 168px;
  border-radius: var(--r-card);
  overflow: hidden;
  border: 1px solid var(--line);
  margin-bottom: 14px;
}
.badge {
  position: absolute;
  left: 10px;
  bottom: 10px;
  font-size: 11px;
  font-weight: 600;
  background: var(--accent);
  color: var(--accent-ink);
  border-radius: 6px;
  padding: 3px 9px;
}
.name {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
}
.brand {
  font-size: 12px;
  color: var(--txt-3);
  margin-top: 3px;
}
.price-row {
  display: flex;
  align-items: baseline;
  gap: 7px;
  margin: 12px 0 8px;
}
.price {
  font-size: 26px;
  font-weight: 700;
  color: var(--accent);
}
.orig {
  font-size: 13px;
  color: var(--txt-3);
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.tag {
  font-size: 11px;
  color: var(--txt-2);
  background: var(--bg-2);
  border-radius: 999px;
  padding: 3px 9px;
}

.opts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.opt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: var(--r-btn);
  background: var(--card);
  transition: border-color 0.14s, background-color 0.14s;
}
.opt.on {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.opt.off {
  opacity: 0.45;
}
.opt-n {
  font-size: 14px;
  font-weight: 600;
}
.opt-p {
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex: none;
}
.opt-p b {
  color: var(--accent);
  font-size: 15px;
}

.form {
  margin-top: 14px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  overflow: hidden;
}
.frow {
  padding: 11px 14px;
  border-bottom: 1px solid var(--line);
}
.frow:last-child {
  border-bottom: 0;
}
.frow label {
  margin: 0 0 6px;
}
.qty-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.qty-row label {
  margin: 0;
  font-size: 14px;
  color: var(--txt-1);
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
  min-width: 34px;
  text-align: center;
  font-size: 14px;
  border-left: 1px solid var(--line);
  border-right: 1px solid var(--line);
  padding: 4px 0;
}

.note {
  font-size: 13px;
  line-height: 1.7;
  color: var(--txt-2);
}
.fit.ok {
  border-color: var(--line-strong);
}
.fit.hard {
  border-color: var(--danger);
}
.fit.easy {
  border-color: var(--line-strong);
}
.fit-t {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 5px;
  color: var(--accent);
}
.fit.hard .fit-t {
  color: var(--danger);
}

.cross {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 18px 0 0;
}
.cross .c {
  font-size: 12px;
  padding: 7px 13px;
  border-radius: var(--r-btn);
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--txt-2);
}
.cross .c:active {
  border-color: var(--accent);
  color: var(--accent);
}

.foot {
  margin: 14px 2px 0;
}

.bar-sum {
  flex: 1;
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
