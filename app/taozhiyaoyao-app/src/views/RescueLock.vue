<template>
  <div class="page no-tab rc-page">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">救援锁定</div>
      <div class="pgb" @click="go('/sos')">去 SOS ›</div>
    </div>

    <!-- 当前状态 -->
    <div class="hero status" :class="{ on: isMember }">
      <div class="st-row">
        <div class="st-l">
          <div class="st-t">{{ isMember ? curTier.name : '未开启救援锁定' }}</div>
          <div class="tiny">
            {{ isMember ? curTier.tagline : '标准会员 ¥19 / 月起 · 含 10 万救援费用额度' }}
          </div>
        </div>
        <div v-if="isMember" class="st-badge">生效中</div>
      </div>
      <div v-if="isMember" class="st-meta">
        <span>有效期至 {{ untilText }}</span>
        <span>救援费用额度 ¥{{ (cov.total / 10000).toFixed(0) }} 万</span>
      </div>
    </div>

    <!-- 演示一次锁定 -->
    <div class="sect"><span class="st">看一遍锁定流程</span><span class="sa">演示</span></div>
    <div class="list">
      <div class="lrow" @click="playDemo">
        <div class="lic">▶</div>
        <div class="lmain">
          <div class="lt">{{ demoRunning ? '演示进行中…' : '模拟触发一次锁定' }}</div>
          <div class="ls">按真实时间线走一遍，加深理解</div>
        </div>
        <div class="lgo">›</div>
      </div>
    </div>

    <div class="flow">
      <div
        v-for="(f, i) in RESCUE_FLOW"
        :key="i"
        class="fl"
        :class="{ lit: demoStep >= i }"
      >
        <div class="fl-i">{{ i + 1 }}</div>
        <div class="fl-b">
          <div class="fl-t">
            {{ f.t }}
            <span v-if="f.ms" class="fl-ms">T+{{ f.ms }} 分钟</span>
          </div>
          <div class="fl-s">{{ f.s }}</div>
        </div>
      </div>
    </div>

    <!-- 锁定档案 -->
    <div class="sect">
      <span class="st">锁定档案包含什么</span>
    </div>
    <div class="list">
      <div v-for="(a, i) in RESCUE_ARCHIVE" :key="i" class="lrow">
        <div class="lic">·</div>
        <div class="lmain">
          <div class="lt">{{ a.k }}</div>
          <div class="ls">{{ a.v }}</div>
        </div>
      </div>
    </div>

    <!-- 资源覆盖 -->
    <div class="sect"><span class="st">救援资源覆盖</span></div>
    <div class="stats">
      <div v-for="(s, i) in RESCUE_STATS" :key="i" class="stat">
        <div class="stat-v">{{ s.v }}<span class="stat-u">{{ s.u }}</span></div>
        <div class="stat-k">{{ s.k }}</div>
      </div>
    </div>

    <!-- 档位 -->
    <div class="sect"><span class="st">选择服务档位</span></div>
    <div class="tiers">
      <div
        v-for="t in RESCUE_TIERS"
        :key="t.id"
        class="tier"
        :class="{ on: selId === t.id }"
        @click="selId = t.id"
      >
        <div class="tr-head">
          <div class="tr-ic">{{ t.icon }}</div>
          <div class="tr-m">
            <div class="tr-n">
              {{ t.name }}
              <span v-if="t.hot" class="tr-hot">最多人选</span>
            </div>
            <div class="tiny">{{ t.tagline }}</div>
          </div>
          <div class="tr-p">{{ t.unit }}</div>
        </div>
        <div class="tr-feats">
          <div v-for="(f, i) in t.feats" :key="i" class="feat">
            <span class="feat-d">✓</span>{{ f }}
          </div>
        </div>
        <div class="tr-note">{{ t.note }}</div>
      </div>
    </div>

    <!-- 商业说明：为什么这项能收钱 -->
    <div class="sect"><span class="st">为什么这项服务能被付费</span></div>
    <div class="card why">
      <div class="why-l">
        <b>它是唯一一项用户愿意为「不会发生的事」付费的服务。</b>
        装备是买东西，保险是转移风险，而救援锁定买的是「万一发生时，不用自己说清位置」。
        这项服务的边际成本随网络效应下降，而价格由「响应时效」决定，不靠补贴。
      </div>
    </div>

    <div class="tiny foot">演示数据，用于展示服务结构与商业逻辑。</div>

    <div class="bar">
      <div class="bar-sum">
        <div class="bs-1">
          <template v-if="sel && sel.price">{{ sel.unit }}</template>
          <template v-else>公益联动 · 免费</template>
        </div>
        <div class="tiny">{{ sel ? sel.name : '' }}</div>
      </div>
      <div class="btn btn-primary bar-go" @click="submit">
        {{ sel && sel.price ? '确认开通' : '使用公益联动' }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import {
  RESCUE_TIERS,
  RC_BY_ID,
  RESCUE_STATS,
  RESCUE_FLOW,
  RESCUE_ARCHIVE,
  rescueCoverage,
} from '../data/rescue.js'
import { commerce, setMember, isMember as memberFlag } from '../store/commerce.js'
import { toast } from '../wx/toast.js'

const router = useRouter()
const back = () => safeBack('/toolbox')
const go = (p) => router.push(p)

const isMember = memberFlag
const selId = ref(isMember.value ? commerce.member.tier : 'rc-std')
const sel = computed(() => RC_BY_ID[selId.value] || null)
const curTier = computed(() => RC_BY_ID[(commerce.member && commerce.member.tier) || 'rc-free'])

const cov = computed(() =>
  rescueCoverage({ tier: (commerce.member && commerce.member.tier) || 'rc-free', policies: commerce.policies }),
)

const untilText = computed(() => {
  if (!commerce.member) return ''
  const d = new Date(commerce.member.until)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})

/* 演示：按时间线逐条点亮 */
const demoStep = ref(-1)
const demoRunning = ref(false)
const timers = []
function playDemo() {
  if (demoRunning.value) return
  timers.forEach(clearTimeout)
  timers.length = 0
  demoStep.value = -1
  demoRunning.value = true
  RESCUE_FLOW.forEach((_, i) => {
    timers.push(
      setTimeout(() => {
        demoStep.value = i
        if (i === RESCUE_FLOW.length - 1) {
          timers.push(
            setTimeout(() => {
              demoRunning.value = false
            }, 1400),
          )
        }
      }, i * 900),
    )
  })
}
onUnmounted(() => timers.forEach(clearTimeout))

function submit() {
  if (!sel.value) return
  if (!sel.value.price) {
    setMember('rc-free')
    toast({ title: '已使用公益联动通道', icon: 'success' })
    return
  }
  setMember(sel.value.id)
  toast({ title: `已开通${sel.value.name}`, icon: 'success' })
  router.push('/orders')
}
</script>

<style scoped>
.rc-page {
  padding-bottom: calc(78px + var(--safe-b));
}
.sub {
  margin-top: 0;
  line-height: 1.6;
}

.status {
  margin-top: 14px;
}
.st-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.st-l {
  flex: 1;
  min-width: 0;
}
.st-t {
  font-size: 16px;
  font-weight: 700;
}
.st-badge {
  font-size: 11px;
  font-weight: 700;
  background: var(--accent);
  color: var(--accent-ink);
  border-radius: 6px;
  padding: 3px 8px;
  flex: none;
}
.st-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--txt-2);
}

/* 流程 */
.flow {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 4px;
}
.fl {
  display: flex;
  gap: 10px;
  opacity: 0.42;
  transition: opacity 0.35s;
}
.fl.lit {
  opacity: 1;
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
.fl.lit .fl-i {
  background: var(--accent);
  color: var(--accent-ink);
  border-color: var(--accent);
}
.fl-t {
  font-size: 14px;
  font-weight: 600;
}
.fl-ms {
  font-size: 11px;
  font-weight: 400;
  color: var(--txt-3);
  margin-left: 6px;
}
.fl-s {
  font-size: 12px;
  color: var(--txt-3);
  line-height: 1.55;
}

/* 资源 */
.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 9px;
}
.stat {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  padding: 12px 8px;
  text-align: center;
}
.stat-v {
  font-size: 20px;
  font-weight: 700;
  color: var(--accent);
}
.stat-u {
  font-size: 11px;
  margin-left: 2px;
}
.stat-k {
  font-size: 11px;
  color: var(--txt-3);
  margin-top: 2px;
}

/* 档位 */
.tiers {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tier {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  padding: 13px 14px;
  transition: border-color 0.15s, background-color 0.15s;
}
.tier.on {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.tr-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.tr-ic {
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
.tr-m {
  flex: 1;
  min-width: 0;
}
.tr-n {
  font-size: 15px;
  font-weight: 700;
}
.tr-hot {
  font-size: 10px;
  font-weight: 600;
  background: var(--accent);
  color: var(--accent-ink);
  border-radius: 5px;
  padding: 1px 6px;
  margin-left: 5px;
  vertical-align: 1px;
}
.tr-p {
  font-size: 14px;
  font-weight: 700;
  color: var(--accent);
  white-space: nowrap;
  flex: none;
}
.tr-feats {
  margin: 11px 0 8px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.feat {
  font-size: 13px;
  line-height: 1.55;
  display: flex;
  gap: 7px;
}
.feat-d {
  color: var(--accent);
  font-weight: 700;
  flex: none;
}
.tr-note {
  font-size: 11px;
  color: var(--txt-3);
  line-height: 1.55;
}

.why {
  margin-bottom: 0;
}
.why-l {
  font-size: 13px;
  line-height: 1.75;
  color: var(--txt-2);
}
.why-l b {
  color: var(--txt-1);
  display: block;
  margin-bottom: 5px;
}

.foot {
  margin: 16px 2px 0;
}

.bar-sum {
  flex: 1;
  min-width: 0;
}
.bs-1 {
  font-size: 16px;
  font-weight: 700;
  color: var(--accent);
}
.bar-go {
  flex: none;
  padding: 11px 26px;
}
</style>
