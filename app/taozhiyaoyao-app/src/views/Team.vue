<template>
  <div class="page">
    <!-- ============ 未登录 ============ -->
    <template v-if="!me">
      <div class="empty">
        <div class="empty-ico"><TIcon :name="ticon('people')" /></div>
        <div class="empty-t">登录后开启组队</div>
        <div class="empty-s">仅邀请码加入，平台克制社交属性</div>
        <div class="btn-row">
          <div class="btn-primary" @click="go('/login')">登录 / 注册</div>
        </div>
      </div>
    </template>

    <template v-else>
      <!-- ============ 品牌 Hero ============ -->
      <div class="hero">
        <div class="hero-name">逃之幺幺</div>
        <div class="hero-sub">组队出发 · 邀请码制</div>
      </div>

      <!-- ============ 发起组队：大块 CTA ============ -->
      <div class="cta" @click="openCreate">
        <div class="cta-icon"><TIcon name="plus" :size="24" /></div>
        <div class="cta-col">
          <div class="cta-t">发起组队</div>
          <div class="cta-s">选一条已规划的行程，生成邀请码</div>
        </div>
      </div>

      <!-- ============ 邀请码加入 ============ -->
      <div class="join-block">
        <input class="join-input" v-model="joinInput" placeholder="输入邀请码加入" maxlength="20" />
        <div class="join-btn" :class="{ busy: joinBusy }" @click="submitJoin">{{ joinBusy ? '加入中…' : '加入' }}</div>
      </div>

      <!-- ============ 我的队伍 ============ -->
      <div v-if="ownedList.length + joinedList.length > 0" class="sec-head">
        <span class="sec-t">我的队伍</span>
        <span class="sec-n">{{ ownedList.length + joinedList.length }}</span>
      </div>

      <!-- 我发布的 -->
      <div v-for="t in ownedList" :key="t.id" class="team-card" @click="goTeamDetail(t)">
        <div class="tc-top">
          <div class="tc-name-wrap">
            <div class="tc-name ellipsis">{{ t.name }}</div>
            <div v-if="t.hasRating" class="tc-badge" :style="{ background: t.ratingColor }">
              <span class="tc-badge-en">{{ t.ratingEn }}</span>
            </div>
          </div>
          <div class="tc-status" :style="{ background: t.statusColor }">{{ t.statusLabel }}</div>
        </div>
        <div class="tc-meta"><TIcon :name="ticon('pin')" /> {{ t.meetingPoint }} · {{ t.meetingTime }}</div>
        <div class="tc-foot">
          <div class="tc-chip"><TIcon :name="ticon('people')" /> {{ t.members }}/{{ t.recruit }} 人</div>
          <div class="tc-chip code"><TIcon :name="ticon('ticket')" /> {{ t.inviteToken }}</div>
          <div class="tc-copy" @click.stop="copyInvite(t.inviteToken)">复制</div>
          <button class="tc-share" type="button" @click.stop="shareTeam(t)">转发</button>
        </div>
        <div class="tc-actions">
          <div v-if="t.status === CS.RECRUITING" class="tc-act go" @click.stop="markGoing(t.id)">出发</div>
          <div v-if="t.status === CS.GOING" class="tc-act go" @click.stop="markDone(t.id)">完成</div>
          <div v-if="t.status !== CS.DONE && t.status !== CS.CANCELLED" class="tc-act danger" @click.stop="cancel(t)">取消</div>
        </div>
      </div>

      <!-- 我加入的 -->
      <div v-for="t in joinedList" :key="t.id" class="team-card" @click="goTeamDetail(t)">
        <div class="tc-top">
          <div class="tc-name-wrap">
            <div class="tc-name ellipsis">{{ t.name }}</div>
            <div v-if="t.hasRating" class="tc-badge" :style="{ background: t.ratingColor }">
              <span class="tc-badge-en">{{ t.ratingEn }}</span>
            </div>
          </div>
          <div class="tc-status" :style="{ background: t.statusColor }">{{ t.statusLabel }}</div>
        </div>
        <div class="tc-meta"><TIcon :name="ticon('pin')" /> {{ t.meetingPoint }} · {{ t.meetingTime }}</div>
        <div class="tc-foot">
          <div class="tc-chip"><TIcon :name="ticon('people')" /> {{ t.members }}/{{ t.recruit }} 人</div>
          <div v-if="t.hasRating" class="tc-chip">评级 {{ t.ratingName }}</div>
        </div>
        <div class="tc-actions">
          <div v-if="t.status !== CS.CANCELLED && t.status !== CS.DONE" class="tc-act danger" @click.stop="leave(t)">退出</div>
        </div>
      </div>

      <!-- 空状态 -->
      <div v-if="ownedList.length + joinedList.length === 0" class="empty-mini">
        还没有队伍，发起组队或用邀请码加入
      </div>

      <div class="foot-blank"></div>
    </template>

    <!-- ============ 发布组队弹层：选行程 → 补团队信息 ============ -->
    <Teleport to="body">
      <div v-if="createShow" class="mask" @click="closeCreate">
        <div class="sheet-wrap" @click.stop>
          <div class="sheet">
            <div class="sheet-head">
              <span class="sh-t">发布组队</span>
              <div class="sh-x" @click="closeCreate">×</div>
            </div>

            <div class="steps">
              <template v-for="(s, i) in createSteps" :key="s">
                <div class="step-dot" :class="{ on: createStep > i, cur: createStep === i + 1 }">{{ i + 1 }}</div>
                <span class="step-name" :class="{ cur: createStep === i + 1 }">{{ s }}</span>
                <div v-if="i < createSteps.length - 1" class="step-line"></div>
              </template>
            </div>

            <div v-if="createErr" class="create-err"><TIcon name="alert" /> {{ createErr }}</div>

            <!-- Step 1：选择已规划的行程 -->
            <template v-if="createStep === 1">
              <div class="pick-tip">选择一条你已经规划好的个人行程，小队将直接继承它的分段、量化数据与专业评级</div>

              <div v-if="planOptions.length === 0" class="pick-empty">
                <div class="pe-ico"><TIcon :name="ticon('location')" /></div>
                <div class="pe-t">还没有可发起的行程</div>
                <div class="pe-s">先去「工具」页创建并量化一条个人行程，再回来发布组队</div>
                <div class="pe-btn" @click="goPlanNew">＋ 去规划行程</div>
              </div>

              <div
                v-for="p in planOptions"
                :key="p.id"
                class="plan-pick"
                :class="{ on: selPlanId === p.id }"
                @click="pickPlan(p)"
              >
                <span class="pp-ico"><TIcon :name="ticon(p.icon)" /></span>
                <div class="pp-main">
                  <div class="pp-line1">
                    <span class="pp-name">{{ p.name }}</span>
                    <div v-if="p.hasRating" class="diff-badge" :style="{ background: p.ratingColor }">
                      <span class="diff-en">{{ p.ratingEn }}</span>
                    </div>
                  </div>
                  <span class="pp-sub">{{ p.distanceKm }}km · 爬升 {{ p.ascentM }}m · {{ planDays(p) }}天 · {{ p.segCount }}段</span>
                </div>
                <div class="pp-radio">{{ selPlanId === p.id ? '●' : '○' }}</div>
              </div>
            </template>

            <!-- Step 2：补充团队信息 -->
            <template v-if="createStep === 2">
              <div v-if="selPlan" class="sel-card">
                <div class="sc-head">
                  <span class="sc-ico"><TIcon :name="ticon(selPlan.icon)" /></span>
                  <span class="sc-name">{{ selPlan.name }}</span>
                  <div v-if="selPlan.hasRating" class="diff-badge" :style="{ background: selPlan.ratingColor }">
                    <span class="diff-en">{{ selPlan.ratingEn }}</span>
                  </div>
                </div>
                <div class="sc-line">
                  <span class="sc-kv">{{ selPlan.distanceKm }}km</span>
                  <span class="sc-kv">↑{{ selPlan.ascentM }}m</span>
                  <span class="sc-kv">{{ planDays(selPlan) }}天</span>
                  <span class="sc-kv">{{ selPlan.segCount }}段</span>
                </div>
                <div class="sc-change" @click="backToPick">重新选择行程</div>
              </div>

              <div class="form-row">
                <span class="form-label">集合地点</span>
                <input class="form-input" v-model="createForm.meetingPoint" placeholder="如：汤峪口游客中心" />
              </div>
              <div class="form-row">
                <span class="form-label">集合时间</span>
                <input class="form-input" v-model="createForm.meetingTime" placeholder="如：2026-09-15 06:30" />
              </div>
              <div class="form-row row-flex">
                <div class="form-half">
                  <span class="form-label">招募人数</span>
                  <input class="form-input" type="number" v-model="createForm.recruitNum" />
                </div>
                <div class="form-half">
                  <span class="form-label">人均预算（元）</span>
                  <input class="form-input" type="number" v-model="createForm.budget" />
                </div>
              </div>
              <div class="form-row">
                <span class="form-label">团队需求与分工说明</span>
                <textarea class="form-area" v-model="createForm.description" maxlength="300"
                  placeholder="如：需 1 名领队、1 名收队"></textarea>
                <span class="form-count">{{ (createForm.description || '').length }}/300</span>
              </div>

              <div class="btn-primary-sm foot-in-form" :class="{ off: createBusy }" @click="submitCreate">
                {{ createBusy ? '发布中…' : '发布并生成邀请码' }}
              </div>
            </template>

            <div class="foot-blank-sm"></div>
          </div>

          <!-- 发布栏：固定在弹层底部 -->
          <div class="sheet-foot">
            <template v-if="createStep === 1">
              <div class="btn-ghost" @click="closeCreate">取消</div>
              <div class="btn-primary-sm" :class="{ off: !selPlanId }" @click="nextStep">下一步 ›</div>
            </template>
            <template v-else>
              <div class="btn-ghost" @click="backToPick">‹ 上一步</div>
              <div class="btn-primary-sm" :class="{ off: createBusy }" @click="submitCreate">
                {{ createBusy ? '发布中…' : '发布并生成邀请码' }}
              </div>
            </template>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
/**
 * pages/team-v3 —— 微信版「组队」页 1:1 迁移
 * ------------------------------------------------------------------
 * 发布 + 加入合并一页；易过审原则：仅邀请码入队，不做陌生人搜索、不做公开面向报名。
 * 只展示「我发布的小队」与「我加入的小队」，不展示队员详细个人资料。
 * 发布流程与微信版一致：选一条已规划行程（继承分段/量化/评级）→ 补团队信息 → 生成邀请码。
 *
 * 与微信版的唯一实质差异（修的是上游缺陷）：微信版 team-v3 的 STATUS_LABEL /
 * STATUS_COLOR 用英文 key（recruiting/going/...）做查表，而库里 team.status 实际存的是
 * constants.TEAM_STATUS 的中文标签（"招募中"/"已出发"/...），两边对不上 → 状态徽章渲染为空、
 * 且「出发 / 完成 / 取消」按钮的 status === 'recruiting' 判断永远为假，按钮根本不出现。
 * App 版统一按「实际存储的中文标签」比较与上色，行为才与设计意图一致。
 *
 * 另：微信版的 utils/cloud.pullShared（跨设备拉取队伍）在安卓端没有对应后端，
 * 调用会立即降级为 false，因此这里直接本地读取，功能等价、路径更短。
 */
import { reactive, ref, onMounted } from 'vue'
import TIcon from '../components/TIcon.vue'
import { useRoute, useRouter } from 'vue-router'
import { ticon } from '../utils/ticon.js'
import { biz as bizMod, plan as planMod, constants as constMod, call } from '../bridge.js'
import { planDays } from '../utils/trip.js'
import { refresh as refreshStore } from '../store.js'
import { addRecord } from '../store/green.js'

const route = useRoute()
const router = useRouter()
const go = (p) => router.push(p)

const wxToast = (title) => { try { window.wx.showToast({ title: title, icon: 'none' }) } catch (e) {} }
const wxOk = (title) => { try { window.wx.showToast({ title: title, icon: 'success' }) } catch (e) {} }
const wxModal = (opts) => { try { return window.wx.showModal(opts) } catch (e) { return null } }
const vib = () => { try { window.wx.vibrateShort({ type: 'light' }) } catch (e) {} }

/* 状态常量：优先取 utils/constants.js 真身，取不到用同值兜底 */
const CS = call(() => constMod.TEAM_STATUS, null) || {
  RECRUITING: '招募中', FULL: '已满员', GOING: '已出发', DONE: '已完成', CANCELLED: '已取消',
}
const STATUS_COLOR = {
  [CS.RECRUITING]: '#3FC970',
  [CS.FULL]: '#FFB020',
  [CS.GOING]: '#3FC970',
  [CS.DONE]: '#FF6B00',
  [CS.CANCELLED]: '#5C6270',
}

const createSteps = ['选择行程', '团队信息']

/* ---------- 状态 ---------- */
const me = ref(null)
const ownedList = ref([])
const joinedList = ref([])

/* 发布 */
const createShow = ref(false)
const createStep = ref(1)
const createBusy = ref(false)
const createErr = ref('')
const planOptions = ref([])
const selPlanId = ref('')
const selPlan = ref(null)
const createForm = reactive({ meetingPoint: '', meetingTime: '', recruitNum: 4, budget: 0, description: '' })

/* 加入 */
const joinInput = ref('')
const joinBusy = ref(false)

const currentUser = () => call(() => bizMod.currentUser(), null)

/* ---------- 视图映射（与微信版 teamView / planOptionView 一致） ---------- */
function teamView(t) {
  const rating = t.rating || null
  return {
    id: t.id,
    name: t.routeName || '(未命名)',
    activity: t.activityType,
    meetingPoint: t.meetingPoint || '待定',
    meetingTime: t.meetingTime || '',
    members: t.members ? t.members.length : 1,
    recruit: t.recruitNum || 4,
    status: t.status,
    /* 库里存的是中文标签，直接展示；取不到时兜底成一枚灰标 */
    statusLabel: t.status || '—',
    statusColor: STATUS_COLOR[t.status] || '#5C6270',
    inviteToken: t.inviteToken || '',
    isLeader: !!t.leaderId && (t.members ? t.members.length > 0 : true),
    /* 关联行程的专业评级（有则展示） */
    ratingEn: rating ? (rating.levelEn || '') : '',
    ratingName: rating ? (rating.levelName || '') : '',
    ratingScore: rating ? (rating.score || 0) : 0,
    ratingColor: rating ? (rating.levelColor || '#9097A6') : '#9097A6',
    hasRating: !!rating,
  }
}

/** 可选行程 → 列表视图（带专业评级） */
function planOptionView(p) {
  const rating = p.rating || null
  const segs = Array.isArray(p.segments) ? p.segments : []
  let days = 1
  segs.forEach(function (s) {
    const d = Number(s.dayIndex) || 1
    if (d > days) days = d
  })
  return {
    id: p.id,
    name: p.name || '未命名行程',
    icon: call(() => planMod.activityIcon(p.activityType), 'boot'),
    activityType: p.activityType,
    plannedDate: p.plannedDate || '',
    startTime: p.startTime || '',
    distanceKm: Math.round((Number(p.distanceKm) || 0) * 10) / 10,
    ascentM: Math.round(Number(p.ascentM) || 0),
    planHours: Math.round((Number(p.planHours) || 0) * 10) / 10,
    days: days,
    segCount: segs.length,
    maxAltitude: (p.meta && Number(p.meta.maxAltitude)) || 0,
    hasRating: !!rating,
    ratingEn: rating ? (rating.levelEn || '') : '',
    ratingName: rating ? (rating.levelName || '') : '',
    ratingScore: rating ? (rating.score || 0) : 0,
    ratingColor: rating ? (rating.levelColor || '#9097A6') : '#9097A6',
    status: p.status,
    statusLabel: p.status === 'inProgress' ? '进行中' : '已整备',
  }
}

/* ---------- 刷新 ---------- */
function refresh() {
  const u = currentUser()
  if (!u) {
    me.value = null
    ownedList.value = []
    joinedList.value = []
    return
  }
  me.value = { id: u.id }
  const teams = call(() => bizMod.getMyTeams(u.id), [])
  const list = Array.isArray(teams) ? teams : []
  ownedList.value = list.filter(function (t) { return t.leaderId === u.id }).map(teamView)
  joinedList.value = list.filter(function (t) { return t.leaderId !== u.id }).map(teamView)
}

/* ---------- 发布：选已规划行程 → 补团队信息 ---------- */
function buildPlanOptions(uid) {
  const all = call(() => planMod.planList(uid, {}), [])
  return (Array.isArray(all) ? all : [])
    .filter(function (p) { return p.status !== 'done' })
    .sort(function (a, b) {
      return (b.updatedAt || b.createdAt || 0) > (a.updatedAt || a.createdAt || 0) ? 1 : -1
    })
    .map(planOptionView)
}

function openCreate() {
  const u = currentUser()
  if (!u) { wxToast('请先登录'); return }
  let options = []
  try { options = buildPlanOptions(u.id) } catch (e) { options = [] }
  createShow.value = true
  createStep.value = 1
  createBusy.value = false
  createErr.value = ''
  selPlanId.value = ''
  selPlan.value = null
  planOptions.value = options
  createForm.meetingPoint = ''
  createForm.meetingTime = ''
  createForm.recruitNum = 4
  createForm.budget = 0
  createForm.description = ''
}
function closeCreate() {
  createShow.value = false
  createErr.value = ''
  createBusy.value = false
}
function backToPick() { createStep.value = 1; createErr.value = '' }

function pickPlan(p) {
  if (!p) return
  vib()
  let mt = createForm.meetingTime
  if (!mt && p.plannedDate) {
    /* 默认带出「日期 + 行程开始时间」，避免发布时因缺集合时间被拦 */
    mt = p.plannedDate + (p.startTime ? ' ' + p.startTime : '')
  }
  selPlanId.value = p.id
  selPlan.value = p
  createStep.value = 2
  createErr.value = ''
  createForm.meetingTime = mt || ''
}

function nextStep() {
  if (!selPlanId.value) {
    const msg = planOptions.value.length
      ? '请先选择一条已规划的行程'
      : '还没有可发起的行程，请先去「工具」页规划一条'
    createErr.value = msg
    wxToast(msg)
    return
  }
  createStep.value = 2
  createErr.value = ''
}

function goPlanNew() {
  createShow.value = false
  go('/plan-edit')
}

function submitCreate() {
  if (createBusy.value) return
  const fail = (msg) => { createBusy.value = false; createErr.value = msg; wxToast(msg) }
  const u = currentUser()
  if (!u) { fail('请先登录'); return }
  if (!selPlanId.value) { createStep.value = 1; fail('请先选择一条已规划的行程'); return }
  const f = createForm
  if (!f.meetingTime || !String(f.meetingTime).trim()) { fail('请填写集合时间'); return }

  createBusy.value = true
  createErr.value = ''
  try { window.wx.showLoading({ title: '内容安全检测中', mask: true }) } catch (e) {}

  /* createInviteTeam 是 Promise：先把文案送安全检测，通过才落库 */
  let p
  try {
    p = bizMod.createInviteTeam({
      planId: selPlanId.value,
      meetingPoint: (f.meetingPoint || '').trim() || '待定',
      meetingTime: String(f.meetingTime).trim(),
      budget: Number(f.budget) || 0,
      recruitNum: Number(f.recruitNum) || 4,
      description: (f.description || '').trim(),
    })
  } catch (e) {
    p = Promise.reject(e)
  }
  Promise.resolve(p).then(function (r) {
    hideLoading()
    createBusy.value = false
    if (!r || !r.ok) { fail((r && r.msg) || '发布失败，请重试'); return }
    onCreated(r.team)
  }).catch(function (err) {
    hideLoading()
    console.warn('[team-v3:submitCreate]', err)
    fail('发布失败：' + ((err && err.message) || '未知错误'))
  })
}
function hideLoading() { try { window.wx.hideLoading() } catch (e) {} }

/** 建队成功后的收尾：展示邀请码 + 复位表单 */
function onCreated(team) {
  const ratingTxt = (team.rating && team.rating.levelName)
    ? '\n专业评级：' + team.rating.levelName + '（' + team.rating.score + '分）'
    : ''
  wxModal({
    title: '已发布并生成邀请码',
    content: '小队：' + team.routeName + ratingTxt +
             '\n邀请码：' + team.inviteToken +
             '\n把邀请码发给同伴，他们到「组队 → 输入邀请码加入」即可入队',
    confirmColor: '#3FC970',
    showCancel: false,
    success: function () {
      createShow.value = false
      createStep.value = 1
      selPlanId.value = ''
      selPlan.value = null
      createErr.value = ''
      refresh()
    },
  })
}

/* ---------- 加入 ---------- */
function submitJoin() {
  const u = currentUser()
  if (!u) { wxToast('请先登录'); return }
  const code = String(joinInput.value || '').trim()
  if (!code) { wxToast('请输入邀请码'); return }
  joinBusy.value = true
  const r = call(() => bizMod.joinViaInviteCode(code), null)
  joinBusy.value = false
  if (!r || !r.ok) { wxToast((r && r.msg) || '加入失败'); return }
  wxOk(r.msg || '已加入')
  joinInput.value = ''
  refresh()
  refreshStore()
}

/* ---------- 状态切换 ---------- */
function markGoing(id) {
  const r = call(() => bizMod.markGoing(id), null)
  wxOk((r && r.msg) || '已出发')
  refresh()
}
function markDone(id) {
  const r = call(() => bizMod.markDone(id), null)
  wxOk((r && r.msg) || '已标记完成')
  /* 小队完成也算走完一条线：入碳账。key 去重，与「结束出发」不会重复计分 */
  const t = (teams.value || []).find(function (x) { return x.id === id })
  if (t && t.planId) {
    const p = call(() => planMod.planGet(t.planId), null)
    if (p && p.distanceKm) {
      const gr = addRecord({
        key: 'team:' + id,
        planName: p.name || '户外出行',
        km: p.distanceKm,
        ascentM: p.ascentM || 0,
        days: planDays(p),
      })
      if (gr) {
        wxOk(`减碳 −${gr.record.co2}kg · 绿叶值 +${gr.record.points}`)
        if (gr.newCerts && gr.newCerts.length) {
          setTimeout(function () { wxOk('解锁证书「' + gr.newCerts[0].name + '」') }, 1800)
        }
      }
    }
  }
  refresh()
}
function cancel(t) {
  wxModal({
    title: '取消小队',
    content: '取消后队员将无法继续跟踪',
    confirmColor: '#FF5A5F',
    success: function (res) {
      if (!res || !res.confirm) return
      const r = call(() => bizMod.cancelTeam(t.id), null)
      wxToast((r && r.msg) || '已取消')
      refresh()
    },
  })
}
function leave(t) {
  wxModal({
    title: '退出小队',
    content: '退出后将失去这个活动',
    confirmColor: '#FF5A5F',
    success: function (res) {
      if (!res || !res.confirm) return
      const r = call(() => bizMod.leaveTeam(t.id), null)
      wxToast((r && r.msg) || '已退出')
      refresh()
    },
  })
}

/* ---------- 跳转 / 分享 ---------- */
function goTeamDetail(t) {
  router.push({ path: '/team-state', query: { teamId: t.id, name: t.name } })
}

function copyInvite(code) {
  if (!code) return
  const ok = () => wxOk('已复制邀请码')
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(ok).catch(() => fallbackCopy(code, ok))
      return
    }
  } catch (e) { /* 落到兜底 */ }
  fallbackCopy(code, ok)
}
function fallbackCopy(code, done) {
  try {
    const ta = document.createElement('textarea')
    ta.value = code
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
    done()
  } catch (e) {
    wxToast('复制失败，请长按选择邀请码')
  }
}

/** 微信版是 open-type="share" 转发卡片；App 端优先走系统分享，不支持则复制邀请文案 */
function shareTeam(t) {
  const text = '邀请你加入「' + (t.name || '我的队伍') + '」· 邀请码 ' + (t.inviteToken || '')
  try {
    if (navigator.share) {
      navigator.share({ title: '逃之幺幺 · 一起出发', text: text }).catch(() => {})
      return
    }
  } catch (e) { /* 落到兜底 */ }
  copyInvite(t.inviteToken)
}

/* ---------- 生命周期 ---------- */
onMounted(() => {
  /* 从分享链接进来：?invite=CODE → 直接预填邀请码 */
  const code = String(route.query.invite || '').trim()
  if (code) {
    joinInput.value = code
    wxToast('邀请码已填入，点「加入」')
  }
  refresh()
})
</script>

<style scoped>
/* 底部留白交给全局 .page（tab-h + safe-b + 20px）——
   这里若覆盖成小值，最后一张卡片会被固定 tabbar 盖住。 */

/* ---------- 未登录 ---------- */
.empty {
  padding: 64px 24px; text-align: center;
  display: flex; flex-direction: column; align-items: center; gap: 8px;
}
.empty-ico { font-size: 62px; line-height: 1; }
.empty-t { font-size: 17px; font-weight: 700; color: var(--txt-1); }
.empty-s { font-size: 12.5px; color: var(--txt-3); }
.btn-row { margin-top: 14px; width: 100%; }
.btn-row .btn-primary { width: 100%; text-align: center; }

/* ---------- Hero ---------- */
.hero {
  padding: 20px 18px; margin-bottom: 12px;
  background: var(--card); border-radius: 16px; box-shadow: var(--card-shadow);
}
.hero-name { font-size: 24px; font-weight: 800; color: var(--txt-1); letter-spacing: .5px; }
.hero-sub { font-size: 12.5px; color: var(--txt-3); margin-top: 5px; }

/* ---------- 发起组队 CTA ---------- */
.cta {
  display: flex; align-items: center; gap: 14px;
  padding: 18px 16px; margin-bottom: 12px;
  background: var(--accent); color: var(--accent-ink);
  border-radius: 16px; box-shadow: var(--accent-shadow, var(--card-shadow));
}
.cta-icon {
  width: 42px; height: 42px; border-radius: 12px; flex: 0 0 auto;
  display: flex; align-items: center; justify-content: center;
  font-size: 24px; line-height: 1; background: rgba(255, 255, 255, .18);
}
.cta-col { display: flex; flex-direction: column; gap: 3px; }
.cta-t { font-size: 17px; font-weight: 700; }
.cta-s { font-size: 12px; opacity: .85; }

/* ---------- 加入 ---------- */
.join-block {
  display: flex; flex-direction: column; gap: 10px;
  padding: 14px; margin-bottom: 14px;
  background: var(--card); border-radius: 16px; box-shadow: var(--card-shadow);
}
.join-input {
  width: 100%; box-sizing: border-box;
  padding: 12px 13px; border-radius: 11px; font-size: 14px;
  background: var(--card-2); border: 1px solid var(--line); color: var(--txt-1);
  outline: none;
}
.join-input::placeholder { color: var(--txt-3); }
.join-btn {
  text-align: center; padding: 12px 0; border-radius: 11px;
  background: var(--accent); color: var(--accent-ink);
  font-size: 14.5px; font-weight: 600;
}
.join-btn.busy { opacity: .6; }

/* ---------- 段头 ---------- */
.sec-head {
  display: flex; align-items: baseline; gap: 8px;
  padding: 0 2px; margin: 4px 0 10px;
}
.sec-t { font-size: 15px; font-weight: 700; color: var(--txt-1); }
.sec-n { font-size: 12.5px; color: var(--txt-3); }

/* ---------- 队伍卡 ---------- */
.team-card {
  padding: 14px 15px; margin-bottom: 12px;
  background: var(--card); border-radius: 16px; box-shadow: var(--card-shadow);
}
.tc-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.tc-name-wrap { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }
.tc-name { font-size: 16px; font-weight: 700; color: var(--txt-1); min-width: 0; }
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tc-badge {
  display: flex; align-items: center; justify-content: center;
  padding: 2px 8px; border-radius: 8px; flex: 0 0 auto;
}
.tc-badge-en { font-size: 11px; font-weight: 700; color: #fff; line-height: 1.2; }
.tc-status {
  padding: 4px 10px; border-radius: 999px; flex: 0 0 auto;
  font-size: 11.5px; font-weight: 600; color: #fff;
}
.tc-meta {
  margin-top: 9px; font-size: 12.5px; color: var(--txt-2);
  display: flex; align-items: center; gap: 4px;
}
.tc-foot { display: flex; align-items: center; gap: 8px; margin-top: 11px; flex-wrap: wrap; }
.tc-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 5px 10px; border-radius: 999px; font-size: 12px;
  background: var(--card-2); color: var(--txt-1);
}
.tc-chip.code { font-variant-numeric: tabular-nums; letter-spacing: .6px; }
.tc-copy {
  padding: 5px 11px; border-radius: 999px; font-size: 12px;
  background: var(--accent-soft); color: var(--accent); font-weight: 600;
}
.tc-share {
  padding: 5px 11px; border-radius: 999px; font-size: 12px;
  background: var(--card-2); color: var(--accent);
  border: 1px solid var(--line); font-family: inherit; cursor: pointer;
}
.tc-actions { display: flex; gap: 8px; margin-top: 12px; }
.tc-act {
  flex: 1; text-align: center; padding: 9px 0; border-radius: 10px;
  font-size: 13px; font-weight: 600;
}
.tc-act.go { background: var(--accent); color: var(--accent-ink); }
.tc-act.danger { background: rgba(255, 90, 95, .12); color: var(--danger); }

.empty-mini {
  padding: 26px 16px; text-align: center; font-size: 12.5px; color: var(--txt-3);
  background: var(--card); border-radius: 16px; box-shadow: var(--card-shadow);
}
.foot-blank { height: 12px; }

/* ---------- 弹层 ---------- */
.mask {
  position: fixed; inset: 0; z-index: 900;
  background: rgba(0, 0, 0, .55);
  display: flex; align-items: flex-end; justify-content: center;
}
.sheet-wrap {
  width: 100%; max-width: 560px; max-height: 92vh;
  display: flex; flex-direction: column;
  background: var(--card); border-radius: 18px 18px 0 0;
  overflow: hidden;
}
.sheet { flex: 1; overflow-y: auto; padding: 18px 16px 0; }
.sheet-head { display: flex; align-items: center; justify-content: space-between; }
.sh-t { font-size: 17px; font-weight: 700; color: var(--txt-1); }
.sh-x {
  width: 30px; height: 30px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 20px; color: var(--txt-3); background: var(--card-2);
}

/* 步骤条 */
.steps { display: flex; align-items: center; margin: 16px 0 14px; }
.step-dot {
  width: 22px; height: 22px; border-radius: 50%; flex: 0 0 auto;
  display: flex; align-items: center; justify-content: center;
  font-size: 11.5px; font-weight: 700;
  background: var(--card-2); color: var(--txt-3);
}
.step-dot.on { background: var(--accent-soft); color: var(--accent); }
.step-dot.cur { background: var(--accent); color: var(--accent-ink); }
.step-name { font-size: 12px; color: var(--txt-3); margin-left: 6px; flex: 0 0 auto; }
.step-name.cur { color: var(--txt-1); font-weight: 600; }
.step-line { flex: 1; height: 1px; background: var(--line); margin: 0 8px; min-width: 12px; }

.create-err {
  padding: 9px 12px; margin-bottom: 12px; border-radius: 10px; font-size: 12.5px;
  background: rgba(255, 90, 95, .12); color: var(--danger);
}

/* Step1 */
.pick-tip { font-size: 12.5px; line-height: 1.65; color: var(--txt-3); margin-bottom: 12px; }
.pick-empty {
  padding: 26px 18px; text-align: center; border-radius: 14px; background: var(--card-2);
  display: flex; flex-direction: column; align-items: center; gap: 6px;
}
.pe-ico { font-size: 42px; line-height: 1; }
.pe-t { font-size: 14.5px; font-weight: 700; color: var(--txt-1); }
.pe-s { font-size: 12px; color: var(--txt-3); line-height: 1.6; }
.pe-btn {
  margin-top: 10px; padding: 10px 20px; border-radius: 10px;
  background: var(--accent); color: var(--accent-ink); font-size: 13.5px; font-weight: 600;
}
.plan-pick {
  display: flex; align-items: center; gap: 12px;
  padding: 13px 14px; margin-bottom: 10px; border-radius: 14px;
  background: var(--card-2); border: 1.5px solid transparent;
}
.plan-pick.on { border-color: var(--accent); background: var(--accent-soft); }
.pp-ico { font-size: 22px; flex: 0 0 auto; }
.pp-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.pp-line1 { display: flex; align-items: center; gap: 8px; }
.pp-name { font-size: 14.5px; font-weight: 700; color: var(--txt-1); }
.pp-sub { font-size: 12px; color: var(--txt-3); }
.pp-radio { font-size: 15px; color: var(--accent); flex: 0 0 auto; }
.diff-badge {
  display: flex; align-items: center; justify-content: center;
  padding: 2px 7px; border-radius: 7px; flex: 0 0 auto;
}
.diff-en { font-size: 10.5px; font-weight: 700; color: #fff; line-height: 1.2; }

/* Step2 */
.sel-card {
  padding: 13px 14px; margin-bottom: 14px; border-radius: 14px;
  background: var(--card-2); border-left: 3px solid var(--accent);
}
.sc-head { display: flex; align-items: center; gap: 8px; }
.sc-ico { font-size: 19px; }
.sc-name { font-size: 14.5px; font-weight: 700; color: var(--txt-1); flex: 1; min-width: 0; }
.sc-line { display: flex; gap: 12px; margin-top: 8px; flex-wrap: wrap; }
.sc-kv { font-size: 12.5px; color: var(--txt-2); font-variant-numeric: tabular-nums; }
.sc-change { margin-top: 10px; font-size: 12.5px; color: var(--accent); font-weight: 600; }

.form-row { margin-bottom: 14px; display: flex; flex-direction: column; }
.form-row.row-flex { flex-direction: row; gap: 10px; }
.form-half { flex: 1; display: flex; flex-direction: column; }
.form-label { font-size: 12.5px; font-weight: 600; color: var(--txt-2); margin-bottom: 6px; }
.form-input, .form-area {
  width: 100%; box-sizing: border-box;
  padding: 11px 12px; border-radius: 11px; font-size: 14px; font-family: inherit;
  background: var(--card-2); border: 1px solid var(--line); color: var(--txt-1);
  outline: none;
}
.form-area { min-height: 88px; resize: vertical; line-height: 1.6; }
.form-input::placeholder, .form-area::placeholder { color: var(--txt-3); }
.form-count { align-self: flex-end; font-size: 11px; color: var(--txt-3); margin-top: 4px; }

.btn-primary-sm {
  text-align: center; padding: 12px 0; border-radius: 11px;
  background: var(--accent); color: var(--accent-ink);
  font-size: 14.5px; font-weight: 600; flex: 1;
}
.btn-primary-sm.off { opacity: .45; }
.btn-ghost {
  text-align: center; padding: 12px 0; border-radius: 11px;
  background: var(--card-2); color: var(--txt-1);
  border: 1px solid var(--line); font-size: 14.5px; flex: 1;
}
.foot-in-form { margin-top: 4px; margin-bottom: 4px; }
.foot-blank-sm { height: 14px; }
.sheet-foot {
  display: flex; gap: 10px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--line); background: var(--card);
}
</style>
