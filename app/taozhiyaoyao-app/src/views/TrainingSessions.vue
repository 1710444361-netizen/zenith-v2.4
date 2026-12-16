<template>
  <div class="page">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">训练记录</div>
    </div>

    <!-- 训练概览 -->
    <div v-if="training" class="ts-head card">
      <div class="ts-name">{{ training.name }}</div>
      <div class="ts-goal">
        {{ training.goalMetric }} · 目标 {{ training.targetValue }}{{ training.targetUnit }}（基线 {{ training.baselineValue }}{{ training.targetUnit }}）
      </div>
      <div v-if="progress" class="ts-bar">
        <div class="ts-bar-fill" :class="{ full: progress.achieved }" :style="{ width: (progress.achieved ? 100 : progress.goalPct) + '%' }"></div>
      </div>
      <div v-if="progress" class="ts-pct">
        已练 {{ progress.sessionDone }}/{{ progress.sessionTotal }} ({{ progress.sessionPct }}%) · 目标进度 {{ progress.achieved ? '100%' : progress.goalPct + '%' }}
        <span v-if="progress.achieved" class="ts-done">已达成</span>
      </div>

      <!-- 距目标还差多少 -->
      <div v-if="remaining && remaining.text" class="ts-remain" :class="{ ok: remaining.achieved }">
        <div class="ts-remain-txt">{{ remaining.text }}</div>
        <div v-if="!remaining.achieved && remaining.pct > 0" class="ts-remain-bar">
          <div class="ts-remain-fill" :style="{ width: remaining.pct + '%' }"></div>
        </div>
      </div>

      <div class="ts-btn primary full" @click="openAdd">＋ 添加 session</div>
    </div>

    <!-- session 列表 -->
    <div v-if="sessions.length > 0" class="ts-list">
      <div v-for="item in sessions" :key="item.id" class="ts-card card" :class="{ done: item.completed }">
        <div class="ts-row1">
          <div class="ts-week">第{{ item.weekIdx }}周 · 第{{ item.dayIdx }}天</div>
          <div class="ts-type" :style="{ background: item.color }">{{ item.typeName }}</div>
        </div>
        <div class="ts-row2">
          <div class="ts-target">
            <span class="lbl">计划</span>
            <span v-if="item.targetDur">{{ item.targetDur }}min</span>
            <span v-if="item.targetDist"> · {{ item.targetDist }}km</span>
            <span v-if="item.targetAscent"> · ↑{{ item.targetAscent }}m</span>
          </div>
          <div v-if="item.completed" class="ts-actual">
            <span class="lbl">实际</span>
            <span v-if="item.actualDur">{{ item.actualDur }}min</span>
            <span v-if="item.actualDist"> · {{ item.actualDist }}km</span>
            <span v-if="item.actualAscent"> · ↑{{ item.actualAscent }}m</span>
          </div>
        </div>
        <div v-if="item.completedAt" class="ts-time">完成于 {{ item.completedAt }}</div>
        <div v-if="item.rpe" class="ts-time">RPE {{ item.rpe }} / 10<span v-if="item.note"> · {{ item.note }}</span></div>
        <div class="ts-row3">
          <div v-if="!item.completed" class="ts-btn small primary" @click="openComplete(item.id, item.idx)">填写记录</div>
          <div v-else class="ts-btn small ghost" @click="openComplete(item.id, item.idx)">修改记录</div>
          <div class="ts-btn small danger" @click="removeSession(item.id)">删除</div>
        </div>
      </div>
    </div>

    <div v-else class="ts-empty card">
      <div class="ts-empty-t">还没有训练 session</div>
      <div class="ts-empty-s">点击「＋ 添加 session」开始记录</div>
    </div>

    <div class="foot-blank"></div>

    <!-- 完成记录弹层 -->
    <Teleport to="body">
      <div v-if="completeShow" class="ts-mask" @click="closeComplete">
        <div class="ts-form card" @click.stop>
          <div class="ts-form-t">填写本次训练记录</div>
          <div class="ts-field">
            <span class="lbl">本次目标：{{ training ? training.goalMetric : '' }} {{ training ? training.targetValue : '' }}{{ training ? training.targetUnit : '' }}</span>
          </div>
          <div class="ts-row-input">
            <div class="ts-field half">
              <span class="lbl">用时(min)</span>
              <input type="text" inputmode="decimal" placeholder="如 35" v-model="completeForm.durationMin" />
            </div>
            <div class="ts-field half">
              <span class="lbl">距离(km)</span>
              <input type="text" inputmode="decimal" placeholder="如 8.5" v-model="completeForm.distanceKm" />
            </div>
          </div>
          <div class="ts-row-input">
            <div class="ts-field half">
              <span class="lbl">爬升(m)</span>
              <input type="number" placeholder="如 600" v-model="completeForm.ascentM" />
            </div>
            <div class="ts-field half">
              <span class="lbl">RPE(1-10)</span>
              <input type="number" v-model="completeForm.rpe" />
            </div>
          </div>
          <div class="ts-field">
            <span class="lbl">备注</span>
            <input placeholder="如：状态不错 / 膝盖不适" maxlength="60" v-model="completeForm.note" />
          </div>
          <div class="ts-actions">
            <div class="ts-btn ghost" @click="closeComplete">取消</div>
            <div class="ts-btn primary" @click="submitComplete">保存并查看差距</div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- 添加 session 弹层 -->
    <Teleport to="body">
      <div v-if="adding" class="ts-mask" @click="closeAdd">
        <div class="ts-form card" @click.stop>
          <div class="ts-form-t">添加 session</div>
          <div class="ts-row-input">
            <div class="ts-field half">
              <span class="lbl">周</span>
              <input type="number" v-model="newSession.weekIdx" />
            </div>
            <div class="ts-field half">
              <span class="lbl">天</span>
              <input type="number" v-model="newSession.dayIdx" />
            </div>
          </div>
          <div class="ts-field">
            <span class="lbl">类型</span>
            <div class="ts-pick-row">
              <div
                v-for="st in sessionTypes"
                :key="st.key"
                class="ts-pick"
                :class="{ on: newSession.type === st.key }"
                :style="newSession.type === st.key ? { background: st.color, color: '#000' } : {}"
                @click="pickType(st.key)"
              >{{ st.name }}</div>
            </div>
          </div>
          <div class="ts-row-input">
            <div class="ts-field half">
              <span class="lbl">时长(分钟)</span>
              <input type="number" v-model="newSession.durationMin" />
            </div>
            <div class="ts-field half">
              <span class="lbl">距离(km)</span>
              <input type="number" v-model="newSession.distanceKm" />
            </div>
          </div>
          <div class="ts-row-input">
            <div class="ts-field half">
              <span class="lbl">爬升(m)</span>
              <input type="number" v-model="newSession.ascentM" />
            </div>
            <div class="ts-field half">
              <span class="lbl">RPE(1-10)</span>
              <input type="number" v-model="newSession.rpe" />
            </div>
          </div>
          <div class="ts-actions">
            <div class="ts-btn ghost" @click="closeAdd">取消</div>
            <div class="ts-btn primary" @click="addSession">保存</div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
/**
 * pages/training-sessions —— 微信版「训练 session 跟踪」页 1:1 迁移
 * ------------------------------------------------------------------
 * 一个训练计划下的所有 session：计划值 / 实际值对照、完成打标、删除；
 * 添加 session（周/天/类型/时长/距离/爬升/RPE）与「填写记录」——
 * 保存后立刻回显「距目标还差多少」（goalRemaining 实时算），这是本页的核心价值。
 */
import { ref, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { training as T, call } from '../bridge.js'

const route = useRoute()
const back = () => safeBack('/training')

const wxToast = (title) => { try { window.wx.showToast({ title: title, icon: 'none' }) } catch (e) {} }
const wxOk = (title) => { try { window.wx.showToast({ title: title, icon: 'success' }) } catch (e) {} }
const wxModal = (opts) => { try { return window.wx.showModal(opts) } catch (e) { return null } }

const sessionTypes = (function () {
  const s = call(() => T.SESSION_TYPES, null)
  return Array.isArray(s) ? s : []
})()

const trainingId = ref(null)
const training = ref(null)
const sessions = ref([])
const progress = ref(null)
const remaining = ref(null)

/* 完成记录 */
const completeShow = ref(false)
const completeId = ref('')
const completeForm = ref({ durationMin: '', distanceKm: '', ascentM: '', rpe: 5, note: '' })

/* 添加 session */
const adding = ref(false)
const newSession = ref({ weekIdx: 1, dayIdx: 1, type: 'easy', durationMin: 30, distanceKm: 0, ascentM: 0, rpe: 5 })

function typeOf(key) {
  const found = sessionTypes.find(function (x) { return x.key === key })
  return found || sessionTypes[0] || { name: '—', color: '#9097A6' }
}

function refresh() {
  if (!trainingId.value) return
  const t = call(() => T.trainingGet(trainingId.value), null)
  if (!t) { wxToast('训练不存在'); return }
  sessions.value = (t.sessions || []).map(function (s, idx) {
    const st = typeOf(s.type)
    const a = s.actual || {}
    const tg = s.target || {}
    return {
      idx: idx,
      id: s.id,
      weekIdx: s.weekIdx || 0,
      dayIdx: s.dayIdx || 0,
      type: s.type,
      typeName: st.name,
      color: st.color,
      targetDur: tg.durationMin,
      targetDist: tg.distanceKm,
      targetAscent: tg.ascentM,
      actualDur: a.durationMin,
      actualDist: a.distanceKm,
      actualAscent: a.ascentM,
      rpe: a.rpe,
      completed: !!a.completed,
      completedAt: a.completedAt ? String(a.completedAt).slice(0, 10) : '',
      note: a.note || '',
    }
  })
  progress.value = call(() => T.calcProgress(t), null)
  remaining.value = call(() => T.goalRemaining(t), null)
  training.value = {
    id: t.id, name: t.name, goalType: t.goalType, goalMetric: t.goalMetric,
    targetUnit: t.targetUnit, targetValue: t.targetValue,
    baselineValue: t.baselineValue, weeks: t.weeks,
  }
}

/* ---------- 添加 ---------- */
function openAdd() { adding.value = true }
function closeAdd() { adding.value = false }
function pickType(key) { newSession.value.type = key }

function addSession() {
  const ns = newSession.value
  call(() => T.sessionAdd(trainingId.value, {
    weekIdx: Number(ns.weekIdx) || 1,
    dayIdx: Number(ns.dayIdx) || 1,
    type: ns.type,
    target: {
      durationMin: Number(ns.durationMin) || 30,
      distanceKm: Number(ns.distanceKm) || 0,
      ascentM: Number(ns.ascentM) || 0,
      rpe: Number(ns.rpe) || 5,
    },
    actual: {},
  }), null)
  adding.value = false
  refresh()
}

/* ---------- 填写本次记录 ---------- */
function openComplete(sid, idx) {
  const s = sessions.value[idx]
  completeId.value = sid
  completeForm.value = {
    durationMin: s && s.actualDur ? s.actualDur : '',
    distanceKm: s && s.actualDist ? s.actualDist : '',
    ascentM: s && s.actualAscent ? s.actualAscent : '',
    rpe: (s && s.rpe) || 5,
    note: (s && s.note) || '',
  }
  completeShow.value = true
}
function closeComplete() { completeShow.value = false }

function submitComplete() {
  const f = completeForm.value
  const dur = Number(f.durationMin) || 0
  const dist = Number(f.distanceKm) || 0
  const asc = Number(f.ascentM) || 0
  /* 至少填一项本次实际数据 */
  if (!dur && !dist && !asc) { wxToast('至少填一项实际数据'); return }
  call(() => T.sessionComplete(trainingId.value, completeId.value, {
    durationMin: dur,
    distanceKm: dist,
    ascentM: asc,
    rpe: Number(f.rpe) || 5,
    note: String(f.note || '').trim().slice(0, 60),
  }), null)
  completeShow.value = false
  refresh()

  /* 本次记录后距目标还差多少 */
  const t = call(() => T.trainingGet(trainingId.value), null)
  const rem = t ? call(() => T.goalRemaining(t), null) : null
  if (rem && rem.text) {
    wxModal({
      title: rem.achieved ? '目标达成' : '本次已记录',
      content: rem.text,
      confirmText: '好的',
      confirmColor: '#3FC970',
      showCancel: false,
    })
  } else {
    wxOk('已记录')
  }
}

/* ---------- 删除 ---------- */
function removeSession(sid) {
  wxModal({
    title: '删除 session',
    content: '确定删除？',
    confirmColor: '#FF5A5F',
    success: function (r) {
      if (!r || !r.confirm) return
      call(() => T.sessionRemove(trainingId.value, sid), null)
      refresh()
    },
  })
}

function init() {
  trainingId.value = route.query.id || null
  refresh()
}

onMounted(init)
/* 同一路由只变 query 时组件会被复用，onMounted 不会再跑 —— 必须自己监听。 */
watch(() => route.query.id, init)
</script>

<style scoped>
/* 概览卡 */
.ts-head { margin-bottom: 12px; }
.ts-name { font-size: 17px; font-weight: 700; color: var(--txt-1); }
.ts-goal { font-size: 12.5px; color: var(--txt-2); margin-top: 6px; line-height: 1.6; }
.ts-bar { height: 8px; border-radius: 4px; background: rgba(127, 127, 127, .20); overflow: hidden; margin-top: 12px; }
.ts-bar-fill { height: 100%; background: var(--accent); border-radius: 4px; transition: width .3s; }
.ts-bar-fill.full { background: var(--accent); }
.ts-pct { font-size: 12px; color: var(--txt-2); margin-top: 7px; }
.ts-done {
  margin-left: 6px; padding: 2px 8px; border-radius: 999px;
  font-size: 11px; font-weight: 600; background: var(--accent-soft); color: var(--accent);
}
.ts-remain { margin-top: 11px; padding: 9px 11px; border-radius: 10px; background: rgba(240, 160, 32, .12); }
.ts-remain.ok { background: var(--accent-soft); }
.ts-remain-txt { font-size: 12.5px; font-weight: 600; color: var(--warn); }
.ts-remain.ok .ts-remain-txt { color: var(--accent); }
.ts-remain-bar { height: 5px; border-radius: 3px; background: rgba(240, 160, 32, .26); overflow: hidden; margin-top: 7px; }
.ts-remain-fill { height: 100%; background: var(--warn); border-radius: 3px; }

/* session 卡 */
.ts-list { display: flex; flex-direction: column; gap: 12px; }
.ts-card { margin: 0; }
.ts-card.done { border-left: 3px solid var(--accent); }
.ts-row1 { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ts-week { font-size: 13.5px; font-weight: 700; color: var(--txt-1); }
.ts-type { padding: 3px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 600; color: #101010; }
.ts-row2 { margin-top: 10px; display: flex; flex-direction: column; gap: 5px; }
.ts-target, .ts-actual { font-size: 12.5px; color: var(--txt-2); font-variant-numeric: tabular-nums; }
.ts-actual { color: var(--accent); font-weight: 600; }
.lbl {
  display: inline-block; min-width: 30px; margin-right: 6px;
  font-size: 11px; color: var(--txt-3); font-weight: 400;
}
.ts-time { margin-top: 6px; font-size: 11.5px; color: var(--txt-3); }
.ts-row3 { display: flex; gap: 8px; margin-top: 12px; }

/* 按钮 */
.ts-btn {
  text-align: center; padding: 11px 0; border-radius: 11px;
  font-size: 13.5px; background: var(--card-2); color: var(--txt-1);
  border: 1px solid var(--line); flex: 1;
}
.ts-btn.full { margin-top: 14px; }
.ts-btn.small { flex: 1; padding: 9px 0; font-size: 12.5px; }
.ts-btn.primary { background: var(--accent); color: var(--accent-ink); border-color: transparent; font-weight: 600; }
.ts-btn.ghost { background: var(--card-2); color: var(--txt-1); }
.ts-btn.danger { background: rgba(255, 90, 95, .12); color: var(--danger); border-color: transparent; }

/* 空态 */
.ts-empty { text-align: center; padding: 40px 18px; }
.ts-empty-t { font-size: 14.5px; font-weight: 700; color: var(--txt-1); }
.ts-empty-s { font-size: 12.5px; color: var(--txt-3); margin-top: 6px; }

/* 弹层 */
.ts-mask {
  position: fixed; inset: 0; z-index: 900;
  background: rgba(0, 0, 0, .55);
  display: flex; align-items: flex-end; justify-content: center;
}
.ts-form {
  width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto;
  box-sizing: border-box;
  padding: 18px 16px calc(18px + env(safe-area-inset-bottom, 0px));
  border-radius: 18px 18px 0 0; margin: 0; box-shadow: none;
}
.ts-form-t { font-size: 17px; font-weight: 700; color: var(--txt-1); margin-bottom: 16px; }
.ts-field { display: flex; flex-direction: column; margin-bottom: 14px; }
.ts-field.half { flex: 1; }
.ts-row-input { display: flex; gap: 10px; }
.ts-field input {
  width: 100%; box-sizing: border-box;
  padding: 11px 12px; border-radius: 11px; font-size: 14px; font-family: inherit;
  background: var(--card-2); border: 1px solid var(--line); color: var(--txt-1); outline: none;
}
.ts-field input::placeholder { color: var(--txt-3); }
.ts-pick-row { display: flex; flex-wrap: wrap; gap: 8px; }
.ts-pick {
  padding: 8px 13px; border-radius: 999px; font-size: 12.5px;
  background: var(--card-2); color: var(--txt-2); border: 1px solid var(--line);
}
.ts-pick.on { border-color: transparent; font-weight: 600; }
.ts-actions { display: flex; gap: 10px; margin-top: 6px; }
.foot-blank { height: 14px; }
</style>
