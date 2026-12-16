<template>
  <div class="page no-tab">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 退出</div>
      <div class="pgt">个人行程</div>
      <div class="pgact" @click="goNew">＋ 新建</div>
    </div>
    <div class="sub">专业评级 · 装备整备 · 一键出发</div>

    <button class="btn btn-primary btn-block" @click="router.push('/sync')">同步行程</button>
    <div class="tab-row">
      <div
        v-for="t in tabs"
        :key="t.key"
        class="tab"
        :class="{ on: activeTab === t.key }"
        @click="activeTab = t.key"
      >
        {{ t.name }}
      </div>
    </div>

    <!-- 未登录提示 -->
    <div v-if="!me" class="empty" @click="goLogin">
      <div class="empty-title">登录以创建个人行程</div>
      <div class="empty-sub">本地账号 / 一键登录均可</div>
    </div>

    <template v-else>
      <!-- 新建按钮 -->
      <div class="btn btn-primary btn-block" style="margin-bottom: 12px" @click="goNew">＋ 新建个人行程</div>

      <!-- 行程列表 -->
      <div v-if="!list.length" class="empty">
        <div class="empty-title">暂无{{ tabName }}的行程</div>
        <div class="empty-sub">点击上方按钮新建，向导会自动完成专业评级</div>
      </div>

      <div v-for="p in list" :key="p.id" class="card plan-card">
        <div class="row" style="justify-content: space-between">
          <div class="plan-title">
            <span class="ico"><TIcon :name="ticon(p.icon)" /></span>
            <span class="nm">{{ p.name }}</span>
          </div>
          <div class="diff-badge" :style="{ color: p.rating.color, borderColor: p.rating.color }">
            <span class="diff-en">{{ p.rating.en }}</span>
            <span class="diff-score">{{ p.rating.score }}分</span>
          </div>
        </div>

        <div class="plan-route">{{ p.route }}</div>

        <div class="plan-meta">
          <span v-if="p.plannedDate" class="meta-i"><TIcon name="calendar" /> {{ p.plannedDate }} {{ p.startTime }}</span>
          <span v-if="p.plannedDate" class="dot">·</span>
          <span class="meta-i">{{ p.planHours }}h</span>
          <span class="dot">·</span>
          <span class="meta-i">{{ p.distanceKm }}km</span>
          <span class="dot">·</span>
          <span class="meta-i">{{ p.ascentM }}m↑</span>
          <template v-if="p.packName">
            <span class="dot">·</span>
            <span class="meta-i"><TIcon name="backpack" />{{ p.packName }}</span>
          </template>
        </div>

        <div class="plan-actions">
          <div class="btn" @click="goDetail(p.id)">编辑</div>
          <div v-if="p.status !== 'done'" class="btn" @click="markDone(p.id)">完成</div>
          <div class="btn btn-primary" @click="goStart(p.id)">开始</div>
          <div class="btn btn-danger" @click="deleteOne(p)">删除</div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import TIcon from '../components/TIcon.vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { plan as planMod, dao as daoMod, biz as bizMod, call } from '../bridge.js'
import { ticon } from '../utils/ticon.js'

const router = useRouter()

const tabs = [
  { key: 'ready', name: '已整备' },
  { key: 'inProgress', name: '进行中' },
  { key: 'done', name: '已完成' },
]
const activeTab = ref('ready')
const raw = ref([])
const me = ref(null)

const tabName = computed(() => (tabs.find((t) => t.key === activeTab.value) || {}).name || '')

function packName(id) {
  if (!id) return null
  try {
    const gp = daoMod.daoGearPack
    const p = gp && typeof gp.findById === 'function' ? call(gp.findById.bind(gp), null, id) : null
    return p ? p.name : null
  } catch (e) {
    return null
  }
}

function fmt(p) {
  const r = p.rating || {}
  return {
    id: p.id,
    name: p.name,
    icon: ticon(call(planMod.activityIcon, 'boot', p.activityType)),
    activityType: p.activityType,
    route: p.route || '未指定路线',
    plannedDate: p.plannedDate || '',
    startTime: p.startTime || '',
    planHours: p.planHours,
    distanceKm: p.distanceKm,
    ascentM: p.ascentM,
    status: p.status,
    packName: packName(p.gearPackId),
    rating: {
      score: r.score || 0,
      en: r.levelEn || '—',
      name: r.levelName || '',
      color: r.levelColor || 'var(--accent)',
    },
  }
}

const list = computed(() => raw.value)

function load() {
  const u = call(bizMod.currentUser, null)
  me.value = u || null
  if (!u) {
    raw.value = []
    return
  }
  const arr = call(planMod.planList, [], u.id, { status: activeTab.value }) || []
  raw.value = (Array.isArray(arr) ? arr : []).map(fmt)
}

watch(activeTab, load)
onMounted(load)

const goNew = () => router.push('/plan-edit')
const goDetail = (id) => router.push('/plan-edit?id=' + id)
/* 微信版 plan.js:80 是 /pages/start/start?planId=id —— 带上 id，
   出发页据此把该行程高亮出来，用户不用再在列表里找一遍 */
const goStart = (id) => router.push('/start?planId=' + id)
const goLogin = () => router.push('/login')
const back = () => safeBack('/toolbox')

function markDone(id) {
  wx.showModal({
    title: '标记完成',
    content: '完成后将计入「我的」路程记录与累计里程，确定吗？',
    success(r) {
      if (!r.confirm) return
      call(planMod.planMarkStatus, null, id, 'done')
      load()
      wx.showToast({ title: '已完成' })
    },
  })
}

function deleteOne(p) {
  wx.showModal({
    title: '删除行程？',
    content: '删除后不可恢复：' + p.name,
    success(r) {
      if (!r.confirm) return
      call(planMod.planDelete, null, p.id)
      load()
      wx.showToast({ title: '已删除' })
    },
  })
}
</script>

<style scoped>
.sub {
  font-size: 13px;
  color: var(--txt-3);
  margin: -6px 2px 12px;
}
.tab-row {
  display: flex;
  gap: 8px;
  margin-bottom: 13px;
}
.tab {
  flex: 1;
  text-align: center;
  font-size: 14px;
  padding: 9px 4px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--txt-2);
}
.tab.on {
  border-color: var(--accent);
  color: var(--accent-ink);
  background: var(--accent);
  font-weight: 700;
}
.btn-block {
  width: 100%;
  text-align: center;
}
.empty {
  background: var(--card);
  border: 1px dashed var(--line);
  border-radius: 12px;
  padding: 26px 20px;
  text-align: center;
}
.empty-title {
  font-size: 15px;
  font-weight: 600;
}
.empty-sub {
  font-size: 13px;
  color: var(--txt-3);
  margin-top: 6px;
}
.plan-card {
  border-color: var(--line-strong);
}
.plan-title {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  flex: 1;
}
.plan-title .ico {
  font-size: 19px;
  flex: none;
}
.plan-title .nm {
  font-size: 16px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.diff-badge {
  display: flex;
  align-items: baseline;
  gap: 5px;
  border: 1px solid;
  border-radius: 9px;
  padding: 3px 9px;
  flex: none;
}
.diff-badge .diff-en {
  font-size: 14px;
  font-weight: 800;
}
.diff-badge .diff-score {
  font-size: 12px;
  opacity: 0.9;
}
.plan-route {
  font-size: 13px;
  color: var(--txt-2);
  margin-top: 7px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.plan-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 7px;
  font-size: 12px;
  color: var(--txt-3);
}
.plan-meta .dot {
  opacity: 0.6;
}
.plan-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.plan-actions .btn {
  font-size: 13px;
  padding: 7px 12px;
}
.btn-danger {
  color: var(--danger);
  border-color: rgba(255, 90, 95, 0.4);
}
</style>
