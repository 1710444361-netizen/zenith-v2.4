<template>
  <div class="page">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">训练计划</div>
      <div class="pgact" @click="openCreate">＋ 新建</div>
    </div>

    <div class="tr-sub-lead">为某个行程 / 路线设计训练 · 完成度自动计算</div>

    <!-- Tabs -->
    <div class="tr-tabs">
      <div
        v-for="t in tabs"
        :key="t.key"
        class="tr-tab"
        :class="{ on: tab === t.key }"
        @click="switchTab(t.key)"
      >{{ t.name }}</div>
    </div>

    <!-- 列表 -->
    <div v-if="items.length > 0" class="tr-list">
      <div v-for="item in items" :key="item.id" class="tr-card card">
        <div class="tr-card-head" @click="openEdit(item.id)">
          <div class="tr-name">{{ item.name }}</div>
          <div v-if="item.achieved" class="tr-badge">已达成</div>
        </div>

        <div v-if="item.planName" class="tr-plan">关联行程：{{ item.planName }}</div>

        <div class="tr-goal">
          <div class="tr-goal-label">{{ item.goalLabel }} · {{ item.goalMetric }}</div>
          <div class="tr-goal-val">
            基线 {{ item.baselineValue }}{{ item.targetUnit }} → 目标 {{ item.targetValue }}{{ item.targetUnit }}
          </div>
        </div>

        <div class="tr-progress">
          <div class="tr-bar">
            <div class="tr-bar-fill" :class="{ full: item.achieved }" :style="{ width: (item.achieved ? 100 : item.goalPct) + '%' }"></div>
          </div>
          <div class="tr-pct" :class="{ full: item.achieved }">{{ item.achieved ? '100%' : item.goalPct + '%' }}</div>
        </div>

        <div class="tr-meta">
          <div>共 {{ item.weeks }} 周</div>
          <div>已练 {{ item.sessionPct }}%</div>
        </div>

        <!-- 距目标还差多少 -->
        <div v-if="item.remainText" class="tr-remain" :class="{ ok: item.achieved }">
          <div class="tr-remain-txt">{{ item.remainText }}</div>
          <div v-if="!item.achieved && item.remainPct > 0" class="tr-remain-bar">
            <div class="tr-remain-fill" :style="{ width: item.remainPct + '%' }"></div>
          </div>
        </div>

        <div class="tr-actions">
          <div class="tr-btn" @click="openEdit(item.id)">编辑</div>
          <div class="tr-btn" @click="openSessions(item.id)">训练记录</div>
          <div v-if="item.status !== 'done'" class="tr-btn" @click="markDone(item.id)">标记完成</div>
          <div class="tr-btn danger" @click="deleteOne(item)">删除</div>
        </div>
      </div>
    </div>

    <div v-else class="tr-empty card">
      <div class="tr-empty-t">暂无{{ emptyLabel }}训练</div>
      <div class="tr-empty-s">点击右上「＋ 新建」开始规划</div>
    </div>

    <div class="foot-blank"></div>

    <!-- 表单弹层 -->
    <Teleport to="body">
      <div v-if="formShow" class="tr-form-mask" @click="closeForm">
        <div class="tr-form card" @click.stop>
          <div class="tr-form-title">{{ editing && editing.id ? '编辑训练' : '新建训练' }}</div>

          <div class="tr-field">
            <span class="tr-lbl">训练名称</span>
            <input class="tr-in" placeholder="如：玉珠峰 5km 冲顶" maxlength="30" v-model="form.name" />
          </div>

          <div class="tr-field">
            <span class="tr-lbl">目标类型</span>
            <div class="tr-pick-row">
              <div
                v-for="g in goalTypes"
                :key="g.key"
                class="tr-pick"
                :class="{ on: form.goalType === g.key }"
                @click="pickGoalType(g)"
              >{{ g.name }}</div>
            </div>
          </div>

          <div class="tr-field">
            <span class="tr-lbl">目标指标名</span>
            <input class="tr-in" placeholder="如：10km 时间" maxlength="30" v-model="form.goalMetric" />
          </div>

          <div class="tr-row">
            <div class="tr-field half">
              <span class="tr-lbl">基线值</span>
              <input class="tr-in" type="text" inputmode="decimal" v-model="form.baselineValue" />
            </div>
            <div class="tr-field half">
              <span class="tr-lbl">目标值</span>
              <input class="tr-in" type="text" inputmode="decimal" v-model="form.targetValue" />
            </div>
          </div>

          <div class="tr-row">
            <div class="tr-field half">
              <span class="tr-lbl">单位</span>
              <input class="tr-in" maxlength="4" v-model="form.targetUnit" />
            </div>
            <div class="tr-field half">
              <span class="tr-lbl">训练周数</span>
              <input class="tr-in" type="number" v-model="form.weeks" />
            </div>
          </div>

          <div v-if="planOptions.length > 0" class="tr-field">
            <span class="tr-lbl">关联行程（可选）</span>
            <div class="tr-pick-row scroll">
              <div class="tr-pick" :class="{ on: form.targetPlanId === '' }" @click="pickPlan('')">无</div>
              <div
                v-for="p in planOptions"
                :key="p.id"
                class="tr-pick"
                :class="{ on: form.targetPlanId === p.id }"
                @click="pickPlan(p.id)"
              >{{ p.name }}</div>
            </div>
          </div>

          <div class="tr-form-actions">
            <div class="tr-btn ghost" @click="closeForm">取消</div>
            <div class="tr-btn primary" @click="save">保存</div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
/**
 * pages/training —— 微信版「训练计划」页 1:1 迁移
 * ------------------------------------------------------------------
 * 三状态分组（进行中 / 草稿 / 已完成）+ 进度条 + 距目标差值 + 编辑/删除/训练记录。
 * 计算全部交给 utils/training.js：calcProgress（训练完成度 + 目标达成度）、
 * goalRemaining（距目标还差多少）。本页只做渲染与事件转发。
 */
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { training as T, plan as P, call } from '../bridge.js'

const router = useRouter()
const back = () => safeBack('/start')

const wxToast = (title) => { try { window.wx.showToast({ title: title, icon: 'none' }) } catch (e) {} }
const wxOk = (title) => { try { window.wx.showToast({ title: title, icon: 'success' }) } catch (e) {} }
const wxModal = (opts) => { try { return window.wx.showModal(opts) } catch (e) { return null } }

const tabs = [
  { key: 'inProgress', name: '进行中' },
  { key: 'draft', name: '草稿' },
  { key: 'done', name: '已完成' },
]

const goalTypes = (function () {
  const g = call(() => T.GOAL_TYPES, null)
  return Array.isArray(g) ? g : []
})()

const tab = ref('inProgress')
const items = ref([])
const planOptions = ref([])
const editing = ref(null)
const formShow = ref(false)
const form = ref({})

const emptyLabel = computed(() =>
  tab.value === 'inProgress' ? '进行中' : (tab.value === 'draft' ? '草稿' : '已完成')
)

function refresh() {
  const curTab = tab.value
  const list = call(() => T.trainingList(null), [])
  const all = (Array.isArray(list) ? list : []).map(function (t) {
    const prog = call(() => T.calcProgress(t), { sessionPct: 0, goalPct: 0, achieved: false }) || { sessionPct: 0, goalPct: 0, achieved: false }
    const rem = call(() => T.goalRemaining(t), null)
    let planName = ''
    if (t.targetPlanId) {
      const p = call(() => P.planGet(t.targetPlanId), null)
      if (p) planName = p.name
    }
    const gt = (Array.isArray(goalTypes) ? goalTypes : []).find(function (g) { return g.key === t.goalType })
    return {
      id: t.id,
      name: t.name,
      goalType: t.goalType,
      goalLabel: (gt && gt.name) || '耐力',
      goalMetric: t.goalMetric,
      targetValue: t.targetValue,
      targetUnit: t.targetUnit,
      baselineValue: t.baselineValue,
      weeks: t.weeks,
      status: t.status,
      sessionPct: prog.sessionPct,
      goalPct: prog.goalPct,
      achieved: prog.achieved,
      remainText: rem ? rem.text : '',
      remainPct: rem ? Math.min(100, Math.round(rem.pct || 0)) : 0,
      planName: planName,
      updatedAt: String(t.updatedAt || '').slice(0, 10),
    }
  })
  const po = call(() => P.planList(null), [])
  planOptions.value = (Array.isArray(po) ? po : []).map(function (p) {
    return { id: p.id, name: p.name, route: p.route || '' }
  })
  items.value = all.filter(function (x) { return x.status === curTab })
}

function switchTab(k) {
  if (k === tab.value) return
  tab.value = k
  refresh()
}

/* ---------- 表单 ---------- */
function openCreate() {
  editing.value = { name: '', goalType: 'endurance', goalMetric: '10km 时间', targetValue: 60, targetUnit: 'min', baselineValue: 80, weeks: 8, targetPlanId: '' }
  form.value = Object.assign({}, editing.value)
  formShow.value = true
}
function openEdit(id) {
  const t = call(() => T.trainingGet(id), null)
  if (!t) return
  editing.value = Object.assign({}, t)
  form.value = Object.assign({}, t)
  formShow.value = true
}
function closeForm() {
  formShow.value = false
  editing.value = null
}
function pickGoalType(g) { form.value.goalType = g.key }
function pickPlan(id) { form.value.targetPlanId = id || '' }

function save() {
  const ed = form.value
  if (!ed.name || !String(ed.name).trim()) { wxToast('请输入训练名称'); return }
  const payload = {
    name: String(ed.name).trim(),
    goalType: ed.goalType,
    goalMetric: ed.goalMetric,
    targetValue: Number(ed.targetValue) || 0,
    targetUnit: ed.targetUnit,
    baselineValue: Number(ed.baselineValue) || 0,
    weeks: Math.max(1, Math.min(52, Number(ed.weeks) || 8)),
    targetPlanId: ed.targetPlanId || null,
  }
  const isEdit = !!ed.id
  if (isEdit) call(() => T.trainingUpdate(ed.id, payload), null)
  else {
    call(() => T.trainingCreate(payload, null), null)
    /* 新建默认进「草稿」页签，避免用户创建后在「进行中」页签找不到 */
    tab.value = 'draft'
  }
  closeForm()
  refresh()
  wxToast(isEdit ? '已保存' : '已创建，可在草稿中继续编辑')
}

/* ---------- 删除 ---------- */
function deleteOne(item) {
  wxModal({
    title: '删除训练',
    content: '确定删除此训练计划？sessions 数据也会清除。',
    confirmColor: '#FF5A5F',
    success: function (r) {
      if (!r || !r.confirm) return
      call(() => T.trainingDelete(item.id), null)
      refresh()
    },
  })
}

/* ---------- Sessions ---------- */
function openSessions(id) {
  router.push({ path: '/training-sessions', query: { id: id } })
}

/* ---------- 标记状态 ---------- */
function markDone(id) {
  call(() => T.trainingMarkStatus(id, 'done'), null)
  refresh()
  wxOk('已完成')
}

onMounted(refresh)
</script>

<style scoped>
.tr-sub-lead { font-size: 12.5px; color: var(--txt-3); margin: 0 0 12px; line-height: 1.6; }

/* Tabs */
.tr-tabs { display: flex; gap: 8px; margin-bottom: 12px; }
.tr-tab {
  flex: 1; text-align: center; padding: 9px 0; border-radius: 10px;
  font-size: 13.5px; background: var(--card-2); color: var(--txt-2);
  border: 1px solid var(--line);
}
.tr-tab.on { background: var(--accent); color: var(--accent-ink); border-color: transparent; font-weight: 600; }

/* 卡片 */
.tr-card { margin-bottom: 12px; }
.tr-card-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.tr-name { font-size: 15.5px; font-weight: 700; color: var(--txt-1); }
.tr-badge {
  padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 600;
  background: var(--accent-soft); color: var(--accent);
}
.tr-plan { margin-top: 7px; font-size: 12px; color: var(--txt-3); }
.tr-goal { margin-top: 10px; }
.tr-goal-label { font-size: 13px; font-weight: 600; color: var(--txt-1); }
.tr-goal-val { font-size: 12px; color: var(--txt-2); margin-top: 3px; font-variant-numeric: tabular-nums; }

.tr-progress { display: flex; align-items: center; gap: 10px; margin-top: 10px; }
.tr-bar { flex: 1; height: 8px; border-radius: 4px; background: rgba(127, 127, 127, .20); overflow: hidden; }
.tr-bar-fill { height: 100%; border-radius: 4px; background: var(--accent); transition: width .3s; }
.tr-bar-fill.full { background: var(--accent); }
.tr-pct { font-size: 13px; font-weight: 700; color: var(--txt-2); font-variant-numeric: tabular-nums; min-width: 42px; text-align: right; }
.tr-pct.full { color: var(--accent); }

.tr-meta {
  display: flex; gap: 16px; margin-top: 8px;
  font-size: 12px; color: var(--txt-3);
}

.tr-remain {
  margin-top: 10px; padding: 9px 11px; border-radius: 10px;
  background: rgba(240, 160, 32, .12);
}
.tr-remain.ok { background: var(--accent-soft); }
.tr-remain-txt { font-size: 12.5px; color: var(--warn); font-weight: 600; }
.tr-remain.ok .tr-remain-txt { color: var(--accent); }
.tr-remain-bar { height: 5px; border-radius: 3px; background: rgba(240, 160, 32, .26); overflow: hidden; margin-top: 7px; }
.tr-remain-fill { height: 100%; background: var(--warn); border-radius: 3px; }

.tr-actions { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
.tr-btn {
  flex: 1; min-width: 68px; text-align: center;
  padding: 9px 6px; border-radius: 10px; font-size: 12.5px;
  background: var(--card-2); color: var(--txt-1); border: 1px solid var(--line);
}
.tr-btn.danger { background: rgba(255, 90, 95, .12); color: var(--danger); border-color: transparent; }
.tr-btn.primary { background: var(--accent); color: var(--accent-ink); border-color: transparent; font-weight: 600; }
.tr-btn.ghost { background: var(--card-2); color: var(--txt-1); }

/* 空态 */
.tr-empty { text-align: center; padding: 40px 18px; }
.tr-empty-t { font-size: 14.5px; font-weight: 700; color: var(--txt-1); }
.tr-empty-s { font-size: 12.5px; color: var(--txt-3); margin-top: 6px; }

/* 表单弹层 */
.tr-form-mask {
  position: fixed; inset: 0; z-index: 900;
  background: rgba(0, 0, 0, .55);
  display: flex; align-items: flex-end; justify-content: center;
}
.tr-form {
  width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto;
  box-sizing: border-box;
  padding: 18px 16px calc(18px + env(safe-area-inset-bottom, 0px));
  border-radius: 18px 18px 0 0; margin: 0;
  box-shadow: none;
}
.tr-form-title { font-size: 17px; font-weight: 700; color: var(--txt-1); margin-bottom: 16px; }
.tr-field { display: flex; flex-direction: column; margin-bottom: 14px; }
.tr-field.half { flex: 1; }
.tr-row { display: flex; gap: 10px; }
.tr-lbl { font-size: 12.5px; font-weight: 600; color: var(--txt-2); margin-bottom: 6px; }
.tr-in {
  width: 100%; box-sizing: border-box;
  padding: 11px 12px; border-radius: 11px; font-size: 14px; font-family: inherit;
  background: var(--card-2); border: 1px solid var(--line); color: var(--txt-1); outline: none;
}
.tr-in::placeholder { color: var(--txt-3); }
.tr-pick-row { display: flex; flex-wrap: wrap; gap: 8px; }
.tr-pick-row.scroll { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 2px; }
.tr-pick {
  padding: 8px 13px; border-radius: 999px; font-size: 12.5px; white-space: nowrap;
  background: var(--card-2); color: var(--txt-2); border: 1px solid var(--line);
}
.tr-pick.on { background: var(--accent); color: var(--accent-ink); border-color: transparent; font-weight: 600; }
.tr-form-actions { display: flex; gap: 10px; margin-top: 6px; }
.foot-blank { height: 14px; }
</style>
