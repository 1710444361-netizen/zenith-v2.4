<template>
  <div class="page no-tab">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">户外旅行</div>
      <div class="pgb" @click="go('/orders')">我的订单 ›</div>
    </div>

    <!-- 搜索：携程式入口，但搜的是户外目的地 -->
    <div class="search">
      <span class="s-ic">🔍</span>
      <input
        v-model="q"
        placeholder="搜目的地 / 营地 / 线路，如「四姑娘山」"
        @keyup.enter="doSearch"
      />
      <span class="s-go" @click="doSearch">搜索</span>
    </div>

    <!-- 行程上下文 -->
    <div v-if="plan" class="ctx">
      <span class="ctx-t">正在为</span>
      <span class="ctx-n">{{ plan.name }}</span>
      <span class="ctx-s">安排吃住行</span>
    </div>
    <div v-else class="ctx empty">
      <span class="ctx-t">还没有行程</span>
      <span class="btn" style="margin-left: auto" @click="go('/plan-edit')">去创建</span>
    </div>

    <!-- 出发前要办的事：把吃住行票保险串成一条待办 -->
    <div class="sect">
      <span class="st">出发前要办的事</span>
      <span class="sa">{{ checklist.length }} 项</span>
    </div>
    <div class="list">
      <div v-for="(c, i) in checklist" :key="i" class="lrow" @click="go(c.to)">
        <div class="lic">{{ c.k }}</div>
        <div class="lmain">
          <div class="lt">{{ c.t }}</div>
        </div>
        <div class="lgo">›</div>
      </div>
    </div>

    <!-- 五类预订入口 -->
    <div class="sect"><span class="st">一站式预订</span><span class="sa">吃 · 住 · 行 · 票</span></div>
    <div class="tgrid">
      <div
        v-for="t in TRAVEL_TYPES"
        :key="t.id"
        class="tcard"
        @click="go('/travel-list?type=' + t.id)"
      >
        <div class="tc-art"><CoverArt :art="t.art" /></div>
        <div class="tc-b">
          <div class="tc-n">{{ t.name }}</div>
          <div class="tc-s">{{ t.sub }}</div>
        </div>
      </div>
    </div>

    <!-- 按行程匹配的线路套餐 -->
    <div class="sect">
      <span class="st">按你的行程匹配</span>
      <span class="sa" @click="go('/travel-list?type=package')">全部 ›</span>
    </div>
    <div class="rail">
      <div
        v-for="p in packages"
        :key="p.id"
        class="pcard"
        :class="{ dim: p.fit !== 'ok' }"
        @click="go('/travel-item?id=' + p.id)"
      >
        <div class="pc-art">
          <CoverArt :art="p.art" />
          <span v-if="p.fit === 'too-hard'" class="pc-flag hard">强度偏高</span>
          <span v-else-if="p.fit === 'too-easy'" class="pc-flag easy">强度偏低</span>
          <span v-else class="pc-flag ok">匹配</span>
        </div>
        <div class="pc-b">
          <div class="pc-n">{{ p.name }}</div>
          <div class="tc-s">{{ p.loc }} · {{ p.tags[0] }}</div>
          <div class="pc-p">
            <b>¥{{ p.price }}</b><span class="tc-s">{{ p.unit }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 出行保障 -->
    <div class="sect"><span class="st">出行保障</span></div>
    <div class="list">
      <div class="lrow" @click="go('/insurance')">
        <div class="lic">保</div>
        <div class="lmain">
          <div class="lt">按强度配一份保险</div>
          <div class="ls">意外 / 高原 / 救援费用 / 装备财产</div>
        </div>
        <div class="lgo">›</div>
      </div>
      <div class="lrow" @click="go('/rescue-lock')">
        <div class="lic">锁</div>
        <div class="lmain">
          <div class="lt">开启救援锁定</div>
          <div class="ls">超时未报平安自动预警 · 就近派单</div>
        </div>
        <div class="lgo">›</div>
      </div>
    </div>

    <div class="tiny foot">演示数据 · 非真实交易</div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import CoverArt from '../components/CoverArt.vue'
import { TRAVEL_TYPES, fitPackages, tripChecklist } from '../data/travel.js'
import { store } from '../store.js'

const router = useRouter()
const go = (p) => router.push(p)
const back = () => safeBack('/toolbox')

const q = ref('')
function doSearch() {
  const k = q.value.trim()
  router.push('/travel-list' + (k ? '?q=' + encodeURIComponent(k) : ''))
}

const plan = computed(() => store.plans.find((p) => p.rating) || store.plans[0] || null)
const score = computed(() => (plan.value && plan.value.rating && plan.value.rating.score) || 20)
const days = computed(() => (plan.value && plan.value.days) || 1)

const packages = computed(() => fitPackages(score.value).slice(0, 5))

const ROUTE = {
  住宿: 'stay',
  交通: 'transport',
  餐饮: 'food',
  门票: 'ticket',
  许可: 'ticket',
}
const checklist = computed(() =>
  tripChecklist({ score: score.value, days: days.value }).map((c) => ({
    ...c,
    to: ROUTE[c.k] ? '/travel-list?type=' + ROUTE[c.k] : c.k === '保险' ? '/insurance' : '/rescue-lock',
  })),
)
</script>

<style scoped>
.search {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 4px 6px 4px 14px;
}
.search input {
  border: 0;
  background: none;
  padding: 8px 0;
  flex: 1;
}
.search input:focus {
  border: 0;
}
.s-ic {
  font-size: 14px;
  opacity: 0.6;
}
.s-go {
  font-size: 13px;
  font-weight: 600;
  background: var(--accent);
  color: var(--accent-ink);
  border-radius: 999px;
  padding: 7px 16px;
  flex: none;
}

.ctx {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 12px;
  padding: 10px 13px;
  border-radius: var(--r-card);
  background: var(--accent-soft);
  border: 1px solid var(--line-strong);
  font-size: 13px;
}
.ctx-t {
  color: var(--txt-2);
}
.ctx-n {
  font-weight: 700;
}
.ctx-s {
  color: var(--txt-2);
}
.ctx.empty {
  background: var(--card);
  border-color: var(--line);
}

/* 类型入口 */
.tgrid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.tcard {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  overflow: hidden;
  transition: transform 0.12s, border-color 0.15s;
}
.tcard:active {
  transform: scale(0.985);
  border-color: var(--line-strong);
}
.tcard:first-child {
  grid-column: span 2;
}
.tc-art {
  height: 84px;
}
.tcard:first-child .tc-art {
  height: 104px;
}
.tc-b {
  padding: 10px 12px 12px;
}
.tc-n {
  font-size: 15px;
  font-weight: 700;
}
.tc-s {
  font-size: 12px;
  color: var(--txt-3);
  margin-top: 2px;
}
.tc-e {
  font-size: 11px;
  color: var(--accent);
  margin-top: 5px;
}

/* 套餐横向列表 */
.rail {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: none;
}
.rail::-webkit-scrollbar {
  display: none;
}
.pcard {
  width: 208px;
  flex: none;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  overflow: hidden;
}
.pcard.dim {
  opacity: 0.62;
}
.pc-art {
  position: relative;
  height: 92px;
}
.pc-flag {
  position: absolute;
  top: 7px;
  left: 7px;
  font-size: 10px;
  font-weight: 700;
  border-radius: 6px;
  padding: 2px 7px;
}
.pc-flag.ok {
  background: var(--accent);
  color: var(--accent-ink);
}
.pc-flag.hard,
.pc-flag.easy {
  background: var(--card);
  color: var(--txt-2);
  border: 1px solid var(--line-strong);
}
.pc-b {
  padding: 9px 11px 11px;
}
.pc-n {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 36px;
}
.pc-p {
  margin-top: 6px;
  display: flex;
  align-items: baseline;
  gap: 4px;
}
.pc-p b {
  font-size: 16px;
  color: var(--accent);
}

.foot {
  margin: 14px 2px 0;
  line-height: 1.6;
}
</style>
