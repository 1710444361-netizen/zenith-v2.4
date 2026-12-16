<template>
  <div class="page">
    <!-- 进行中的活动（微信版 resume-bar） -->
    <div v-if="inProgress" class="resume-bar" @click="resume">
      <span class="dot"></span>
      <div class="col">
        <div class="nm"><TIcon :name="ticon(inProgress.icon)" /> {{ inProgress.name }}</div>
        <div class="sub">点击继续活动</div>
      </div>
      <div class="arrow">›</div>
    </div>

    <!-- 顶部品牌 -->
    <div class="hero">
      <div class="hero-title">出发</div>
      <div class="hero-sub">个人出发 · 小队出发 · 实时物资与身体状态</div>
    </div>

    <!-- ============ 小队出发 ============ -->
    <template v-if="teamDepart">
      <div class="card team-depart" @click="goTeamState(teamDepart.id)">
        <div class="row-between">
          <div class="td-title"><TIcon name="signal" /> 小队出发进行中</div>
          <div class="td-elapsed">{{ teamDepart.elapsedLabel }}</div>
        </div>
        <div class="td-name">{{ teamDepart.name }}</div>
        <div v-if="teamDepart.planName" class="td-plan">共享行程：{{ teamDepart.planName }}</div>
        <div class="td-meta">
          {{ teamDepart.startedAt }} 出发 · {{ teamDepart.memberCount }} 人{{ teamDepart.isLeader ? ' · 你是队长' : '' }}
        </div>

        <div class="td-members">
          <div v-for="m in teamDepart.members" :key="m.id" class="td-m" :class="m.statusKey">
            <span class="td-m-pos">{{ m.positionName }}</span>
            <span class="td-m-nm">{{ m.isMe ? '我' : '队员' }}</span>
            <span class="td-m-st">{{ m.statusName }}</span>
          </div>
        </div>

        <div class="td-my">
          <div class="td-my-pill" @click.stop="reportPosition"><TIcon name="pin" /> {{ myTeamState.positionName }} · 改位置</div>
          <div class="td-btns">
            <div
              v-for="s in STATUSES"
              :key="s.key"
              class="td-b"
              :class="{ on: myTeamState.status === s.key, pause: s.key === 'paused' && myTeamState.status === s.key, done: s.key === 'finished' && myTeamState.status === s.key }"
              @click.stop="setTeamStatus(s.key)"
            >{{ s.name }}</div>
          </div>
        </div>

        <div class="td-go">查看全队状态 ›</div>
      </div>
    </template>
    <template v-else-if="teamEnded">
      <div class="card team-ended" @click="goTeamState(teamEnded.id)">
        <div class="td-title"><TIcon name="flag" /> 上一次小队出发已结束</div>
        <div class="td-name">{{ teamEnded.name }}</div>
        <div class="td-go">查看记录 ›</div>
      </div>
    </template>

    <!-- ============ 个人行程出发 ============ -->
    <div class="sect">
      <span class="st">选择整备好的行程</span>
      <span class="sa" @click="go('/plan-edit')">＋ 新建行程</span>
    </div>
    <div v-if="planList.length" class="start-tip">创建行程不会自动开始，点右侧「开始」才正式开启行程计时</div>
    <div v-if="planList.length" class="plan-mini-list">
      <div v-for="p in planList" :key="p.id" class="plan-mini card" :class="{ pick: String(p.id) === pickId }">
        <div class="pm-left" @click="startPlan(p.id)">
          <span class="pm-icon"><TIcon :name="ticon(p.icon)" /></span>
          <div class="pm-info">
            <div class="pm-name-row">
              <span class="pm-name">{{ p.name }}</span>
              <span v-if="p.hasRating" class="pm-badge" :style="{ background: p.ratingColor }">{{ p.ratingEn }}</span>
            </div>
            <div class="pm-route">{{ p.route }}</div>
            <div class="pm-meta">{{ p.planHours }}h · {{ p.distanceKm }}km · {{ p.ascentM }}m↑</div>
            <div v-if="p.packName" class="pm-pack">行囊: {{ p.packName }}</div>
          </div>
        </div>
        <button class="btn-primary btn-sm" type="button" @click="startPlan(p.id)">开始</button>
      </div>
    </div>
    <div v-else class="empty-card">
      <div class="empty-title">还没有整备的行程</div>
      <div class="empty-sub">先创建行程，系统会自动从行囊或自定义物资导入装备清单</div>
    </div>

    <!-- ============ 快速开始参数 ============ -->
    <div class="card quick-params">
      <b>活动参数</b>
      <label>体重（kg）</label><input v-model.number="bodyWeight" type="number" inputmode="decimal" />
      <label>预计背包重量（kg）</label><input v-model.number="packKg" type="number" inputmode="decimal" />
      <div class="hot-row"><span>高温环境（出汗率 +25%）</span><button type="button" class="switch" :class="{ on: hot }" @click="hot = !hot"></button></div>
      <button class="btn btn-primary" type="button" @click="quickStart">无行程快速开始</button>
    </div>

    <!-- ============ App 增量：出行安排（微信版没有，保留） ============ -->
    <div class="sect"><span class="st">出行安排</span><span class="sa">没订好的先订</span></div>
    <div class="list">
      <div class="lrow" @click="go('/stay')">
        <div class="lic">宿</div>
        <div class="lmain">
          <div class="lt">山区农家乐 · 平台 0 抽成</div>
          <div class="ls">房费不抽一分，全给农户 · 酒店与交通按服务费另计</div>
        </div>
        <div class="lgo">›</div>
      </div>
      <div class="lrow" @click="go('/travel')">
        <div class="lic">行</div>
        <div class="lmain"><div class="lt">吃住行票一站式预订</div><div class="ls">营地 · 山屋 · 登山口接送 · 补给 · 门票许可</div></div>
        <div class="lgo">›</div>
      </div>
      <div class="lrow" @click="go('/insurance')">
        <div class="lic">保</div>
        <div class="lmain">
          <div class="lt">保险与救援锁定</div>
          <div class="ls">{{ policies.length ? '已投保 ' + policies.length + ' 张保单' : '未投保 · 按行程强度配一份' }}</div>
        </div>
        <div class="lgo">›</div>
      </div>
      <div class="lrow" @click="go('/pack')">
        <div class="lic">包</div>
        <div class="lmain"><div class="lt">行囊清单</div><div class="ls">装包分区与总重、重心提醒</div></div>
        <div class="lgo">›</div>
      </div>
    </div>

    <div class="foot-blank"></div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import TIcon from '../components/TIcon.vue'
import { useRouter, useRoute } from 'vue-router'
import { commerce } from '../store/commerce.js'
import { mark } from '../utils/progress.js'
import { safeBack } from '../utils/navigation.js'
import { plan as planMod, dao as daoMod, biz as bizMod, call } from '../bridge.js'
import { ticon } from '../utils/ticon.js'

const router = useRouter()
const route = useRoute()
const go = (p) => router.push(p)
/* 从「个人行程」点开始进来时带的 planId（微信版 URL 同款参数），用来高亮目标行程 */
const pickId = ref(String(route.query.planId || ''))

/* 微信版 setData 状态 */
const inProgress = ref(null)
const planList = ref([])
const bodyWeight = ref(65)
const packKg = ref(0)
const hot = ref(false)
const teamDepart = ref(null)
const myTeamState = ref(null)
const teamEnded = ref(null)

const STATUSES = [
  { key: 'following', name: '跟随中' },
  { key: 'paused', name: '暂停' },
  { key: 'finished', name: '已完成' },
]

const policies = computed(() => commerce.policies)

/* ---------- 数据加载（对应微信版 onShow 的四个 loader） ---------- */
function checkSession() {
  const s = call(() => getSession(), null)
  inProgress.value = s && s.startedAt ? s : null
}

/** 微信版键名 activity_session（旧版 App 用过 tzyy:activity-session，读一次做迁移） */
function getSession() {
  try {
    if (typeof wx !== 'undefined' && wx.getStorageSync) {
      const s = wx.getStorageSync('activity_session')
      if (s && s.startedAt) return s
    }
  } catch (e) {}
  try {
    const legacy = JSON.parse(localStorage.getItem('tzyy:activity-session') || 'null')
    if (legacy && legacy.startedAt) return legacy
  } catch (e) {}
  return null
}

function loadPlans() {
  const me = call(bizMod.currentUser, null)
  if (!me) { planList.value = []; return }
  const all = call(planMod.planList, [], me.id, { status: 'ready' }) || []
  planList.value = all.slice(0, 5).map((p) => {
    const r = p.rating || null
    return {
      id: p.id,
      name: p.name,
      icon: ticon(call(planMod.activityIcon, 'boot', p.activityType)),
      activityType: p.activityType,
      route: p.route || '未指定路线',
      planHours: p.planHours,
      distanceKm: p.distanceKm,
      ascentM: p.ascentM,
      packName: getPackName(p.gearPackId),
      difficulty: p.difficulty,
      hasRating: !!r,
      ratingEn: r ? (r.levelEn || '') : '',
      ratingScore: r ? (r.score || 0) : 0,
      ratingColor: r ? (r.levelColor || '#9AA0AA') : '#9AA0AA',
    }
  })
}

function getPackName(id) {
  if (!id) return null
  const p = call(() => daoMod.daoGearPack.findById(id), null)
  return p ? p.name : null
}

function loadUserDefaults() {
  const me = call(bizMod.currentUser, null)
  let settings = {}
  try { settings = wx.getStorageSync('settings') || {} } catch (e) {}
  bodyWeight.value = settings.bodyWeightKg || (me && me.weightKg) || 65
}

/* ---------- 小队出发 ---------- */
function loadTeamDeparture() {
  const me = call(bizMod.currentUser, null)
  if (!me) { teamDepart.value = null; myTeamState.value = null; return }
  const team = call(bizMod.getActiveDeparture, null, me.id)
  if (!team) {
    teamDepart.value = null
    myTeamState.value = null
    teamEnded.value = lastEndedTeam(me.id)
    return
  }
  const st = (team.memberStates || {})[me.id] || { position: 'middle', status: 'following' }
  const startedMs = new Date(team.depart.startedAt).getTime()
  const mins = Math.max(0, Math.round((Date.now() - startedMs) / 60000))
  const members = (team.members || []).map((uid) => {
    const s = (team.memberStates || {})[uid] || {}
    return {
      id: uid,
      positionName: call(bizMod.positionName, '中段', s.position || 'middle'),
      statusKey: s.status || 'following',
      statusName: call(bizMod.memberStatusName, '跟随中', s.status || 'following'),
      isMe: uid === me.id,
    }
  })
  const sp = call(planMod.planGet, null, team.planId)
  teamEnded.value = null
  teamDepart.value = {
    id: team.id,
    name: team.routeName || '小队行程',
    planName: team.depart.planName || (sp ? sp.name : ''),
    startedAt: String(team.depart.startedAt || '').slice(5, 16).replace('T', ' '),
    elapsedLabel: mins >= 60 ? `${Math.floor(mins / 60)}h${mins % 60}m` : `${mins}m`,
    memberCount: (team.members || []).length,
    members,
    isLeader: team.leaderId === me.id,
  }
  myTeamState.value = {
    position: st.position || 'middle',
    positionName: call(bizMod.positionName, '中段', st.position || 'middle'),
    status: st.status || 'following',
    statusName: call(bizMod.memberStatusName, '跟随中', st.status || 'following'),
  }
}

function lastEndedTeam(uid) {
  const teams = call(bizMod.getMyTeams, [], uid) || []
  let ended = null
  teams.forEach((t) => {
    if (t.depart && t.depart.endedAt && (!ended || t.depart.endedAt > ended.depart.endedAt)) ended = t
  })
  return ended ? { id: ended.id, name: ended.routeName || '小队行程' } : null
}

function goTeamState(id) {
  if (id) router.push('/team-state?id=' + id)
}

function setTeamStatus(key) {
  const d = teamDepart.value
  if (!d) return
  const r = call(bizMod.setMyTeamState, null, d.id, { status: key })
  toast((r && r.msg) || '已更新')
  loadTeamDeparture()
}

function reportPosition() {
  const d = teamDepart.value
  if (!d) return
  const opts = bizMod.POSITIONS || []
  wx.showActionSheet({
    itemList: opts.map((p) => p.name),
    success(res) {
      const pos = opts[res.tapIndex]
      if (!pos) return
      const r = call(bizMod.setMyTeamState, null, d.id, { position: pos.key })
      toast((r && r.msg) || '已上报')
      loadTeamDeparture()
    },
    fail() {},
  })
}

function toast(title) {
  try { wx.showToast({ title, icon: 'none' }) } catch (e) {}
}

/* ---------- 进入正在进行的活动 ---------- */
function resume() {
  router.push('/activity')
}

/* ---------- 选行程 → 一键导入到 activity（微信版 planToActivitySession） ---------- */
function startPlan(id) {
  const r = call(planMod.planToActivitySession, { ok: false, msg: '行程读取失败' }, id, {
    bodyWeightKg: bodyWeight.value,
    packKg: packKg.value,
    hot: hot.value,
  })
  if (!r || !r.ok) { toast((r && r.msg) || '无法开始该行程'); return }
  try { wx.setStorageSync('activity_session', r.session) } catch (e) {}
  call(planMod.planMarkStatus, null, id, 'inProgress')
  router.push('/activity')
}

/* ---------- 无行程快速开始（微信版 quickStart） ---------- */
function quickStart() {
  const bw = Number(bodyWeight.value) || 65
  const pk = Number(packKg.value) || 0
  const session = {
    activityType: 'hike_day',
    name: '自由活动',
    icon: ticon(call(planMod.activityIcon, 'boot', 'hike_day')),
    startedAt: new Date().toISOString(),
    planHours: 4,
    plannedAscentM: 0,
    hot: !!hot.value,
    bodyWeightKg: bw,
    packKg: pk,
    capacityL: 65,
    manualCalib: false,
    segments: [],
    planSpeedKmh: 0,
    movingMs: 0,
    pausedMs: 0,
    paused: false,
    pauseStartedAt: null,
    lastResumeAt: new Date().toISOString(),
    doneKmManual: null,
    rates: null,
    intake: { kcal: 0, carbG: 0, waterMl: 0, sodiumMg: 0 },
    supplies: call(planMod.defaultSupplies, []) || [],
    carries: [],
    planId: null,
    route: '',
    checkpoints: [],
    notes: '',
    difficulty: 3,
  }
  session.packBaseKg = Math.max(0, Math.round((pk - suppliesWeightKg(session)) * 10) / 10)
  try {
    wx.setStorageSync('activity_session', session)
    wx.setStorageSync('settings', Object.assign(wx.getStorageSync('settings') || {}, { bodyWeightKg: bw }))
  } catch (e) {}
  router.push('/activity')
}

/** 补给总重量（kg）—— 从"总负重"里拆出"基础装备重量" */
function suppliesWeightKg(session) {
  try {
    const P = require('../utils/pro.js')
    const mod = P && P.default ? P.default : P
    return mod.packState({
      items: session.supplies || [],
      capacityL: 0,
      bodyWeightKg: session.bodyWeightKg || 0,
    }).totalWeightKg || 0
  } catch (e) { return 0 }
}

onMounted(() => {
  mark('start')
  checkSession()
  loadPlans()
  loadUserDefaults()
  loadTeamDeparture()
  // 首次进入无历史时 safeBack 需要兜底
  void safeBack
})
</script>

<style scoped>
/* ── 进行中活动 ── */
.resume-bar { display: flex; align-items: center; gap: 11px; padding: 13px; margin-bottom: 12px; border-radius: 12px; background: var(--accent-soft); color: var(--accent); }
.resume-bar .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 5px color-mix(in srgb, var(--accent) 16%, transparent); flex: none; }
.resume-bar .col { flex: 1; min-width: 0; }
.resume-bar .nm { font-size: 15px; font-weight: 600; }
.resume-bar .sub { font-size: 12px; color: var(--txt-2); margin-top: 3px; }
.resume-bar .arrow { font-size: 18px; opacity: 0.7; }

/* ── 顶部 ── */
.hero { margin-bottom: 16px; }
.hero-title { font-size: 26px; font-weight: 700; letter-spacing: 0.5px; }
.hero-sub { font-size: 12.5px; color: var(--txt-2); margin-top: 5px; }

/* ── 小队出发 ── */
.team-depart { border-left: 3px solid var(--accent); }
.team-ended { opacity: 0.85; }
.td-title { font-size: 14px; font-weight: 600; }
.td-elapsed { font-size: 13px; color: var(--accent); font-weight: 600; font-variant-numeric: tabular-nums; }
.td-name { font-size: 17px; font-weight: 600; margin-top: 9px; }
.td-plan, .td-meta { font-size: 12px; color: var(--txt-2); margin-top: 4px; }
.td-members { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 11px; }
.td-m { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 999px; background: var(--card-2); border: 1px solid var(--line); font-size: 11.5px; }
.td-m.following { border-color: color-mix(in srgb, var(--accent) 45%, var(--line)); }
.td-m.paused { border-color: color-mix(in srgb, var(--warn) 55%, var(--line)); }
.td-m.finished { opacity: 0.6; }
.td-m-pos { color: var(--txt-2); }
.td-m-nm { font-weight: 600; }
.td-m-st { color: var(--txt-2); }
.td-my { margin-top: 13px; padding-top: 12px; border-top: 1px dashed var(--line); }
.td-my-pill { display: inline-block; padding: 7px 13px; border-radius: 999px; background: var(--accent-soft); color: var(--accent); font-size: 12.5px; font-weight: 600; }
.td-btns { display: flex; gap: 8px; margin-top: 10px; }
.td-b { flex: 1; text-align: center; padding: 9px 0; border-radius: 10px; border: 1px solid var(--line); background: var(--card-2); font-size: 12.5px; }
.td-b.on { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); font-weight: 600; }
.td-b.on.pause { background: var(--warn); border-color: var(--warn); color: #1b1300; }
.td-b.on.done { background: var(--txt-3); border-color: var(--txt-3); color: var(--card); }
.td-go { margin-top: 12px; font-size: 12.5px; color: var(--accent); font-weight: 600; }

/* ── 整备好的行程 ── */
.start-tip { font-size: 11.5px; color: var(--txt-2); margin: -4px 0 10px; }
.plan-mini-list { display: grid; gap: 8px; margin-bottom: 14px; }
.plan-mini { display: flex; align-items: center; gap: 10px; padding: 12px 13px; }
/* 从个人行程点「开始」进来的那一条，边框点亮，省得在列表里再找一遍 */
.plan-mini.pick { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
.pm-left { display: flex; gap: 11px; flex: 1; min-width: 0; }
.pm-icon { font-size: 30px; line-height: 1; flex: none; }
.pm-info { min-width: 0; flex: 1; }
.pm-name-row { display: flex; align-items: center; gap: 8px; }
.pm-name { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pm-badge { flex: none; display: inline-flex; align-items: baseline; gap: 3px; padding: 2px 7px; border-radius: 6px; color: #fff; font-size: 11px; font-weight: 700; }
.pm-route { font-size: 12px; color: var(--txt-2); margin-top: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pm-meta { font-size: 12px; color: var(--txt-1); margin-top: 3px; font-variant-numeric: tabular-nums; }
.pm-pack { font-size: 11.5px; color: var(--accent); margin-top: 3px; }
.empty-card { padding: 26px 16px; text-align: center; border-radius: var(--r-card); border: 1px dashed var(--line); margin-bottom: 14px; }
.empty-title { font-size: 15px; font-weight: 600; }
.empty-sub { font-size: 12px; color: var(--txt-2); margin-top: 7px; line-height: 1.6; }

/* ── 活动参数 ── */
.quick-params { display: grid; gap: 7px; margin-bottom: 14px; }
.quick-params label { font-size: 11.5px; color: var(--txt-2); margin-top: 4px; }
.quick-params input { width: 100%; box-sizing: border-box; border: 1px solid var(--line); background: var(--card-2); border-radius: 8px; padding: 10px; color: var(--txt-1); font-size: 14px; }
.hot-row { display: flex; align-items: center; justify-content: space-between; margin: 6px 0 9px; font-size: 12.5px; }
.switch { width: 40px; height: 23px; padding: 0; border: 0; border-radius: 99px; background: var(--line-strong); position: relative; }
.switch::after { content: ''; position: absolute; top: 3px; left: 3px; width: 17px; height: 17px; border-radius: 50%; background: var(--card); transition: left .18s; }
.switch.on { background: var(--accent); }
.switch.on::after { left: 20px; }
.foot-blank { height: 24px; }
</style>
