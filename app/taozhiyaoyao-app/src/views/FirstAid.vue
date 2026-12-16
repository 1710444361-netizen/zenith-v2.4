<template>
  <div class="page no-tab">
    <!-- 页头：详情模式标题换成条目名（同微信版 wx.setNavigationBarTitle） -->
    <div class="pghd">
      <span class="pgb" @click="back">‹ 返回</span>
      <div class="pgt">{{ cur ? cur.name : '急救与安全' }}</div>
      <div class="pgr">
        <span class="pgmute">离线可用</span>
      </div>
    </div>

    <!-- ===== 免责声明：常驻页面最顶部（微信版硬性要求）=====
         本页含 CPR、加压止血、肾上腺素笔肌注、处方药等硬核内容，
         没有这条常驻免责会被直接判定为提供医疗建议。 -->
    <div class="disc">
      本页内容为户外急救科普参考，<b>不能替代专业医疗诊断与治疗</b>。涉及处方药、注射等操作须在医生指导下进行。情况紧急请立即拨打 120 并尽快送医。
    </div>

    <!-- ===== 紧急呼叫（App 卡片，保留；详情态隐藏 —— 微信版详情是独立页面，直接从条目开始）===== -->
    <div v-if="!cur" class="card sos-card">
      <div class="sec-title danger">紧急呼叫</div>
      <div v-for="c in calls" :key="c.name" class="call-row">
        <div class="col flex-1">
          <b>{{ c.name }}</b>
          <span class="tiny">{{ c.note }}</span>
        </div>
        <span class="call-num">{{ c.number }}</span>
      </div>
      <div class="sec-title" style="margin-top: 12px">报备模板</div>
      <div v-for="(r, i) in report" :key="i" class="li">{{ i + 1 }}. {{ r }}</div>
    </div>

    <!-- ===== 急救黄金时间（微信版红卡；详情态隐藏）===== -->
    <div v-if="!cur" class="card golden">
      <div class="sec-title danger"><TIcon :name="ic('alert')" /> 急救黄金时间</div>
      <div v-for="(g, i) in GOLDEN" :key="i" class="li">{{ g }}</div>
    </div>

    <!-- ===== Tab：急救手册 / 高反自检（微信版核心交互；详情态隐藏）===== -->
    <div v-if="!cur" class="ts-tabs">
      <div class="ts-tab" :class="{ on: tab === 'manual' }" @click="switchTab('manual')">
        <TIcon name="firstaid" :size="15" /> 急救手册
      </div>
      <div class="ts-tab" :class="{ on: tab === 'ams' }" @click="switchTab('ams')">
        <TIcon name="mountain" :size="15" /> 高反自检
      </div>
    </div>

    <!-- ========== 急救手册 ========== -->
    <template v-if="tab === 'manual'">
      <!-- 条目详情（页内详情，不再跳知识库） -->
      <template v-if="cur">
        <div class="hero card">
          <div class="hero-ic" :style="{ background: (cur.color || '#FF5A5F') + '22' }">
            <span class="hero-glyph" :style="{ color: cur.color }"><TIcon :name="ic(cur.icon)" /></span>
          </div>
          <div class="hero-brief">{{ cur.brief }}</div>
        </div>

        <template v-for="(sec, si) in SECS" :key="si">
          <div v-if="secItems(sec) && secItems(sec).length" class="card" :class="{ 'warn-card': sec.type === 'warn' }">
            <div class="sec-title" :class="{ warn: sec.type === 'warn' }">
              <span v-if="sec.type !== 'warn'" class="dot" :style="{ background: cur.color }"></span>
              <TIcon v-if="sec.type === 'warn'" name="alert" /> {{ sec.title }}
            </div>
            <template v-if="sec.type === 'steps'">
              <div v-for="(it, ii) in secItems(sec)" :key="ii" class="step">
                <div class="step-badge">{{ ii + 1 }}</div>
                <div class="step-txt" v-html="hl(it)"></div>
              </div>
            </template>
            <template v-else>
              <div v-for="(it, ii) in secItems(sec)" :key="ii" class="li" v-html="hl(it)"></div>
            </template>
          </div>
        </template>

        <div class="fa-back" @click="back">
          {{ isDetailPage ? '‹ 返回' : '‹ 返回急救手册' }}
        </div>
      </template>

      <!-- 手册列表 -->
      <template v-else>
        <div class="sec-h">急救手册 · 全离线</div>
        <div v-for="m in manual" :key="m.key" class="card man-row" @click="openEntry(m.key)">
          <span class="man-ic" :style="{ background: (m.color || '#FF5A5F') + '22' }"><TIcon :name="ic(m.icon)" /></span>
          <div class="col flex-1">
            <b>{{ m.name }}</b>
            <span class="tiny clamp1">{{ m.brief }}</span>
          </div>
          <span class="tiny">›</span>
        </div>

        <!-- 急救包清单（App 卡片，保留） -->
        <div class="card">
          <div class="sec-title"><span class="dot"></span>急救包清单</div>
          <template v-for="(lv, k) in kit" :key="k">
            <b class="kit-name">{{ lv.name }}</b>
            <div v-for="(it, i) in lv.items" :key="i" class="check-row">
              <span class="cb" :class="{ on: checked(k + i) }" @click="check(k + i)">✓</span>
              <span :class="{ done: checked(k + i) }">{{ it }}</span>
            </div>
          </template>
        </div>

        <!-- 求救信号（App 卡片，保留） -->
        <div class="card">
          <div class="sec-title"><span class="dot"></span>求救信号</div>
          <div v-for="(sg, i) in signals" :key="i" class="li">{{ sg }}</div>
        </div>
      </template>
    </template>

    <!-- ========== 高反自检 ========== -->
    <template v-else>
      <div class="card">
        <div class="sec-title"><span class="dot"></span>路易斯湖急性高山病评分（Lake Louise）</div>
        <div class="tiny ams-desc">
          按过去 12 小时的症状打分（0=无，1=轻微，2=中，3=严重）。总分 ≥3 且头痛 ≥1 判为急性高山病（AMS）；≥6 为重度；出现脑水肿/肺水肿征象判为「立即下撤」。
        </div>

        <div v-for="it in llsItems" :key="it.key" class="lls-row">
          <div class="col flex-1">
            <b>{{ it.name }}</b>
            <span class="tiny">{{ it.desc }}</span>
          </div>
          <div class="score">
            <span v-for="n in 4" :key="n" class="sc" :class="{ on: amsForm[it.key] === n - 1 }" @click="amsForm[it.key] = n - 1">{{ n - 1 }}</span>
          </div>
        </div>

        <div class="field">
          <span class="tiny">当前海拔（m，可选）</span>
          <input v-model="amsForm.altitude" type="number" inputmode="numeric" placeholder="如 3500">
        </div>
        <div class="field">
          <span class="tiny">血氧 SpO₂（%，可选）</span>
          <input v-model="amsForm.spo2" type="number" inputmode="numeric" placeholder="如 80">
        </div>

        <div class="sw-row">
          <span>步态不稳 / 意识改变（危险信号）</span>
          <span class="sw" :class="{ on: amsForm.hace }" @click="amsForm.hace = !amsForm.hace"><i></i></span>
        </div>
        <div class="sw-row">
          <span>咳粉红泡沫痰 / 静息呼吸困难（危险信号）</span>
          <span class="sw" :class="{ on: amsForm.hape }" @click="amsForm.hape = !amsForm.hape"><i></i></span>
        </div>

        <button class="btn" style="width: 100%; margin-top: 12px" @click="resetAMS">重置评分</button>
      </div>

      <!-- 结果卡（实时计算，无需点「评估」） -->
      <div v-if="ams" class="ams-result" :class="ams.level">
        <div class="am-h">{{ ams.level === 'red' ? '立即下撤' : ams.level === 'yellow' ? '谨慎停留' : '状态良好' }}</div>
        <div class="am-total">{{ ams.total }}</div>
        <div class="tiny">LLS 总分 · 最近 12h 症状</div>
        <div v-for="(f, i) in ams.redFlags" :key="i" class="am-flag"><TIcon name="alert" /> {{ f }}</div>
        <div class="am-action">{{ ams.action }}</div>
        <!-- 血氧按「同海拔预期区间」评价；绝对值 <75% 才会被算进上面的 redFlags -->
        <div v-if="ams.spo2 && ams.spo2.ok" class="am-note" :class="{ 'am-bad': ams.spo2.danger }">{{ ams.spo2.note }}</div>
      </div>

      <!-- 血氧参考区间（App 卡片，保留） -->
      <div class="card">
        <div class="sec-title"><span class="dot"></span>血氧参考区间（SpO₂ %）</div>
        <div class="spo2-grid">
          <div class="spo2-h">海拔</div><div class="spo2-h">正常低值</div><div class="spo2-h">正常高值</div>
          <template v-for="r in spo2" :key="r.alt">
            <div>{{ r.alt === 0 ? '海平面' : r.alt + ' m' }}</div>
            <div class="num">{{ r.lo }}</div>
            <div class="num">{{ r.hi }}</div>
          </template>
        </div>
        <div class="tiny" style="margin-top: 8px">低于对应区间 → 结合症状判断，看趋势比看单次更重要。</div>
      </div>

      <!-- HAPE / HACE 危险体征（App 卡片，保留） -->
      <div class="card">
        <div class="sec-title danger">肺水肿（HAPE）危险体征</div>
        <div v-for="(s, i) in hape" :key="i" class="li">{{ s }}</div>
      </div>
      <div class="card">
        <div class="sec-title danger">脑水肿（HACE）危险体征</div>
        <div v-for="(s, i) in hace" :key="i" class="li">{{ s }}</div>
      </div>
    </template>

    <div style="height: 30px"></div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { firstaid, call } from '../bridge.js'
import TIcon from '../components/TIcon.vue'
import { ticon } from '../utils/ticon.js'

const router = useRouter()
const route = useRoute()

/** 微信版 <t-icon name> 的自建对应实现（emoji 字形） */
const ic = (name) => ticon(name)

/* ---------- 静态数据（与微信版同源） ---------- */
const EMER = call(() => firstaid.EMERGENCY_BASICS, {}) || {}
const calls = EMER.calls || []
const report = EMER.reportTemplate || []
const signals = EMER.signals || []
const spo2 = call(() => firstaid.SPO2_REFERENCE, []) || []
const hape = call(() => firstaid.HAPE_SIGNS, []) || []
const hace = call(() => firstaid.HACE_SIGNS, []) || []
const kit = call(() => firstaid.FIRST_AID_KIT, {}) || {}
const manual = call(firstaid.manualList, []) || []
const llsItems = call(() => firstaid.LLS_ITEMS, []) || []

/** 微信版硬编码在 wxml 里的「急救黄金时间」五条 */
const GOLDEN = [
  '• 心脏骤停 → 4 分钟内 CPR（每延误 1 分钟，存活率下降 7~10%）',
  '• 严重出血 → 5 分钟内直接加压',
  '• 失温 → 立即脱离湿冷、保暖、含糖热饮',
  '• 高原肺水肿/脑水肿 → 立即下撤 500~1000m + 吸氧',
  '• 雪崩掩埋 → 15 分钟内自救成功率 90%',
]

/** 详情分区：把 FIRST_AID_MANUAL 的原始字段摊成 4 段（等价于知识库桥接的 sections） */
const SECS = [
  { title: '识别症状', type: 'list', field: 'signs' },
  { title: '处置步骤', type: 'steps', field: 'steps' },
  { title: '禁忌', type: 'warn', field: 'donts' },
  { title: '何时必须后送', type: 'warn', field: 'evacuate' },
]
const secItems = (sec) => {
  if (!cur.value) return []
  const v = cur.value[sec.field]
  if (v == null || v === '') return []
  return Array.isArray(v) ? v : [v]
}

/* ---------- Tab / 详情 ---------- */
const tab = ref('manual')
const cur = ref(null)
/** 本实例是否由 ?key= 深链打开（同微信版 isDetailPage）：返回时直接退出页面而非回列表 */
const isDetailPage = ref(false)

function switchTab(t) {
  tab.value = t
  cur.value = null
  window.scrollTo(0, 0)
}
function openEntry(key) {
  const e = call(firstaid.manualGet, null, key)
  if (!e) return
  cur.value = e
  window.scrollTo(0, 0)
}
function back() {
  // 详情 → 回列表（深链实例例外：直接退出页面，逐级回退由路由栈负责）
  if (cur.value) {
    if (isDetailPage.value) {
      router.back()
      return
    }
    cur.value = null
    window.scrollTo(0, 0)
    return
  }
  router.back()
}
/* ---------- 紧急包清单勾选 ---------- */
const checks = ref(JSON.parse(localStorage.getItem('tzyy:fa-kit') || '[]'))
function checked(id) {
  return checks.value.includes(id)
}
function check(id) {
  const i = checks.value.indexOf(id)
  if (i >= 0) checks.value.splice(i, 1)
  else checks.value.push(id)
  localStorage.setItem('tzyy:fa-kit', JSON.stringify(checks.value))
}

/* ---------- 高反自检（实时计算） ----------
 * 字段与 LLS_ITEMS 的 key 严格对齐。注意微信版表单用的是 gastro / sleep，
 * 而 LLS_ITEMS 的 key 是 gi 且无 sleep —— 那两个字段在微信版里**从来不计分**，
 * 此处改按 LLS_ITEMS 渲染，保证每一项都真实参与评分。 */
const amsForm = reactive({
  headache: 0, gi: 0, fatigue: 0, dizziness: 0,
  altitude: '', spo2: '', hace: false, hape: false,
})

const ams = computed(() => {
  if (!llsItems.length) return null
  return call(firstaid.amsSelfCheck, null, {
    scores: {
      headache: amsForm.headache,
      gi: amsForm.gi,
      fatigue: amsForm.fatigue,
      dizziness: amsForm.dizziness,
    },
    altitude: Number(amsForm.altitude) || 0,
    spo2: amsForm.spo2 === '' ? undefined : Number(amsForm.spo2),
    hace: amsForm.hace,
    hape: amsForm.hape,
  }) || null
})

function resetAMS() {
  amsForm.headache = 0
  amsForm.gi = 0
  amsForm.fatigue = 0
  amsForm.dizziness = 0
  amsForm.altitude = ''
  amsForm.spo2 = ''
  amsForm.hace = false
  amsForm.hape = false
}

/** **加粗** 渲染（先转义再注入，防 XSS —— 条目文案里带 ** 标记） */
function hl(text) {
  const t = String(text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
}

/* ---------- 入口 ---------- */
function init() {
  const key = route.query.key
  if (key) {
    const e = call(firstaid.manualGet, null, String(key))
    if (e) {
      tab.value = 'manual'
      isDetailPage.value = true
      cur.value = e
    }
  }
}
onMounted(init)
/* 同一路由只变 query（连着打开两个条目）时组件会被复用，onMounted 不会再跑 */
watch(() => route.query.key, init)
</script>

<style scoped>
/* 免责声明条 */
.disc { background: var(--card-2); border-left: 4px solid var(--txt-3); border-radius: 10px; padding: 9px 11px; margin-bottom: 10px; font-size: 12px; line-height: 1.7; color: var(--txt-2); }
.disc b { color: var(--txt-1); }

/* Tab（同微信版 ts-tabs） */
.ts-tabs { display: flex; background: var(--card); border-radius: 14px; padding: 4px; margin-bottom: 12px; }
.ts-tab { flex: 1; padding: 10px 0; text-align: center; font-size: 14px; color: var(--txt-2); border-radius: 11px; font-weight: 400; display: flex; align-items: center; justify-content: center; gap: 6px; }
.ts-tab.on { background: var(--accent); color: var(--accent-ink); font-weight: 600; }

.sec-h { font-size: 15px; font-weight: 700; color: var(--txt-1); margin: 4px 2px 10px; }

/* 条目列表 */
.man-row { display: flex; align-items: center; gap: 10px; cursor: pointer; }
.man-row:active { opacity: 0.75; }
.man-ic { flex-shrink: 0; width: 40px; height: 40px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 21px; }
.man-row b { font-size: 14.5px; }
.clamp1 { display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }

/* 详情 hero */
.hero { display: flex; align-items: center; gap: 12px; }
.hero-ic { flex-shrink: 0; width: 58px; height: 58px; border-radius: 16px; display: flex; align-items: center; justify-content: center; }
.hero-glyph { font-size: 30px; line-height: 1; }
.hero-brief { font-size: 14px; line-height: 1.7; color: var(--txt-1); }

.step { display: flex; gap: 10px; margin-bottom: 12px; }
.step:last-child { margin-bottom: 2px; }
.step-badge { flex-shrink: 0; width: 22px; height: 22px; border-radius: 50%; background: var(--accent); color: var(--accent-ink); font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; margin-top: 2px; }
.step-txt { flex: 1; min-width: 0; font-size: 14px; line-height: 1.7; }
.fa-back { text-align: center; font-size: 14px; color: var(--accent); padding: 14px 0 6px; }

/* 紧急呼叫 */
.call-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--line); }
.call-row:last-of-type { border-bottom: 0; }
.call-num { color: var(--danger); font-weight: 700; font-size: 19px; font-family: ui-monospace, monospace; font-variant-numeric: tabular-nums; }
.li { font-size: 13.5px; line-height: 1.7; padding: 3px 0; }

/* 高反自检 */
.ams-desc { line-height: 1.65; margin-bottom: 6px; }
.lls-row { display: flex; align-items: center; gap: 10px; padding: 9px 0; border-bottom: 1px solid var(--line); }
.lls-row:last-of-type { border-bottom: 0; }
.score { display: flex; gap: 6px; }
.sc { width: 28px; height: 28px; border-radius: 50%; border: 1px solid var(--line); display: flex; align-items: center; justify-content: center; font-size: 13px; color: var(--txt-2); }
.sc.on { background: var(--accent); color: var(--accent-ink); border-color: var(--accent); }
.field { margin-top: 12px; }
.field span { display: block; margin-bottom: 5px; }
.field input { width: 100%; height: 42px; border-radius: 10px; background: var(--card-2); border: 0; color: var(--txt-1); font-size: 14.5px; padding: 0 12px; }
.sw-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; font-size: 13.5px; color: var(--txt-1); }
.sw { flex-shrink: 0; width: 44px; height: 26px; border-radius: 999px; background: var(--card-2); position: relative; transition: background 0.15s; }
.sw i { position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: transform 0.15s; }
.sw.on { background: var(--danger); }
.sw.on i { transform: translateX(18px); }

.ams-result { border-radius: 14px; padding: 14px; margin-bottom: 12px; background: var(--card); }
.ams-result.green { color: var(--accent); }
.ams-result.yellow { color: var(--warn); }
.ams-result.red { color: var(--danger); }
.am-h { font-size: 17px; font-weight: 700; }
.am-total { font-size: 34px; font-weight: 800; line-height: 1.2; font-variant-numeric: tabular-nums; }
.am-flag { font-size: 13.5px; font-weight: 600; line-height: 1.7; }
.am-action { font-size: 13.5px; line-height: 1.7; color: var(--txt-1); margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--line); }
.am-note { font-size: 12.5px; line-height: 1.6; color: var(--txt-2); margin-top: 6px; }
.am-note.am-bad { color: var(--danger); font-weight: 600; }

.spo2-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px 4px; font-size: 13px; }
.spo2-grid > div:nth-child(3n + 2), .spo2-grid > div:nth-child(3n + 3) { text-align: center; }
.spo2-h { color: var(--txt-3); font-size: 12px; }
.num { font-family: ui-monospace, monospace; }

.kit-name { display: block; margin: 10px 0 4px; color: var(--accent); font-size: 14px; }
.kit-name:first-of-type { margin-top: 0; }
.check-row { display: flex; align-items: flex-start; gap: 8px; padding: 4px 0; font-size: 13.5px; }
.cb { flex-shrink: 0; width: 18px; height: 18px; border: 1px solid var(--line); border-radius: 4px; display: flex; align-items: center; justify-content: center; font-size: 11px; color: transparent; margin-top: 2px; }
.cb.on { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
.done { color: var(--txt-3); text-decoration: line-through; }
strong { color: #f5c542; font-weight: 600; }
</style>
