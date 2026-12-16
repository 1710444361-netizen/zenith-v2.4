<template>
  <div class="page no-tab">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">{{ title }}</div>
      <div class="pgb" @click="go('/orders')">订单 ›</div>
    </div>

    <div class="tiny sub">{{ sub }}</div>

    <!-- 类型切换 -->
    <div class="chiprow" style="margin: 14px 0 0">
      <span class="c" :class="{ on: !type }" @click="setType('')">全部</span>
      <span
        v-for="t in TRAVEL_TYPES"
        :key="t.id"
        class="c"
        :class="{ on: type === t.id }"
        @click="setType(t.id)"
      >{{ t.name }}</span>
    </div>

    <!-- 排序 -->
    <div class="chiprow" style="margin-top: 8px">
      <span
        v-for="s in SORTS"
        :key="s.id"
        class="c"
        :class="{ on: sort === s.id }"
        @click="sort = s.id"
      >{{ s.name }}</span>
    </div>

    <div class="sect">
      <span class="st">{{ q ? '搜索结果' : '共 ' + list.length + ' 项' }}</span>
      <span class="sa">{{ list.length }} 项</span>
    </div>

    <div v-if="list.length" class="rows">
      <div v-for="it in list" :key="it.id" class="r" @click="go('/travel-item?id=' + it.id)">
        <div class="r-art"><CoverArt :art="it.art" /></div>
        <div class="r-b">
          <div class="r-top">
            <span class="r-name">{{ it.name }}</span>
            <span class="r-type">{{ typeName(it.type) }}</span>
          </div>
          <div class="tiny">{{ it.loc }} · {{ it.dist }}</div>
          <div class="r-tags">
            <span v-for="(t, i) in it.tags.slice(0, 3)" :key="i" class="r-tag">{{ t }}</span>
          </div>
          <div class="r-bot">
            <div class="r-price">
              <b>¥{{ it.price }}</b>
              <span class="tiny">{{ it.unit }}</span>
            </div>
            <div class="r-meta tiny">{{ it.rating }} 分 · 售 {{ it.sold }}</div>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="card muted" style="margin-top: 14px">
      没有匹配的项。换个关键词，或切换上面的分类。
    </div>
  </div>
</template>

<script setup>
import { safeBack } from '../utils/navigation.js'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CoverArt from '../components/CoverArt.vue'
import { TRAVEL_TYPES, TYPE_BY_ID, TRAVEL_ITEMS } from '../data/travel.js'

const route = useRoute()
const router = useRouter()
const back = () => safeBack('/travel')
const go = (p) => router.push(p)

const SORTS = [
  { id: 'rec', name: '综合' },
  { id: 'price', name: '价格从低到高' },
  { id: 'rate', name: '评分优先' },
]

const type = ref(String(route.query.type || ''))
const q = ref(String(route.query.q || ''))
const sort = ref('rec')

watch(
  () => route.query,
  (n) => {
    type.value = String(n.type || '')
    q.value = String(n.q || '')
  },
)

function setType(t) {
  type.value = t
  q.value = ''
  router.replace('/travel-list' + (t ? '?type=' + t : ''))
}

const title = computed(() => {
  if (q.value) return '搜索结果'
  if (type.value) return (TYPE_BY_ID[type.value] || {}).name || '户外旅行'
  return '户外旅行'
})
const sub = computed(() => {
  if (q.value) return `关键词「${q.value}」`
  if (type.value) return (TYPE_BY_ID[type.value] || {}).sub || ''
  return '吃 · 住 · 行 · 票，一站式'
})
const typeName = (t) => (TYPE_BY_ID[t] || {}).name || ''

const list = computed(() => {
  const k = q.value.trim().toLowerCase()
  let arr = TRAVEL_ITEMS.filter((it) => {
    if (type.value && it.type !== type.value) return false
    if (!k) return true
    return (
      it.name.toLowerCase().includes(k) ||
      it.loc.toLowerCase().includes(k) ||
      (it.tags || []).join(' ').toLowerCase().includes(k)
    )
  })
  if (sort.value === 'price') arr = arr.slice().sort((a, b) => a.price - b.price)
  if (sort.value === 'rate') arr = arr.slice().sort((a, b) => b.rating - a.rating)
  return arr
})
</script>

<style scoped>
.sub {
  margin-top: 0;
}

.rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.r {
  display: flex;
  gap: 11px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  overflow: hidden;
  transition: transform 0.12s, border-color 0.15s;
}
.r:active {
  transform: scale(0.99);
  border-color: var(--line-strong);
}
.r-art {
  width: 108px;
  flex: none;
}
.r-b {
  flex: 1;
  min-width: 0;
  padding: 11px 12px 11px 0;
}
.r-top {
  display: flex;
  align-items: flex-start;
  gap: 7px;
}
.r-name {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  flex: 1;
}
.r-type {
  font-size: 10px;
  color: var(--accent);
  background: var(--accent-soft);
  border-radius: 5px;
  padding: 1px 6px;
  flex: none;
}
.r-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin: 6px 0;
}
.r-tag {
  font-size: 10px;
  color: var(--txt-3);
  background: var(--bg-2);
  border-radius: 5px;
  padding: 1px 6px;
}
.r-bot {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px;
}
.r-price {
  display: flex;
  align-items: baseline;
  gap: 3px;
}
.r-price b {
  font-size: 17px;
  color: var(--accent);
}
</style>
