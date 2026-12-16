<template>
  <div class="page me">
    <!-- ============ 未登录 ============ -->
    <div v-if="!me" class="empty">
      <div class="empty-emoji"><TIcon name="hike" /></div>
      <div class="empty-t">请先登录</div>
      <div class="btn-primary login-btn" @click="go('/login')">去登录</div>
    </div>

    <template v-else>
      <!-- ============ 头像与等级 ============ -->
      <div class="card head">
        <div class="row">
          <div class="avatar avatar-lg" :style="{ background: meView.avatarColor }">
            <img v-if="meView.avatarImage" class="avatar-img" :src="meView.avatarImage" alt="" />
            <span v-else>{{ meView.avatar || meView.avatarLetter }}</span>
          </div>
          <div class="col flex-1 head-info">
            <div class="nickname">
              {{ meView.nickname }}
              <!-- 资质公示：头衔亮在名字旁边，这是别人组队时最先看到的东西 -->
              <span v-if="topTitle" class="cert-chip" :style="{ background: topTitle.color }">
                {{ topTitle.short }}
              </span>
            </div>
            <div class="muted">{{ meView.city }}</div>
            <div class="level-line">
              <span class="level-name">{{ levelView.name }}</span>
              <div class="level-bar"><div class="level-fill" :style="{ width: levelView.progress + '%' }"></div></div>
              <span class="tiny">{{ levelView.exp }}/{{ levelView.nextMin }} EXP</span>
            </div>
          </div>
        </div>
        <div class="tiny next-level">下一级：{{ levelView.nextName }}</div>
        <div class="row head-actions">
          <div class="btn btn-sm" @click="startEdit">{{ editing ? '收起编辑' : '编辑资料' }}</div>
        </div>
      </div>

      <!-- ============ 编辑资料 ============ -->
      <template v-if="editing">
        <div class="sec-title">编辑资料</div>
        <div class="card">
          <div class="form-label">头像</div>
          <div class="avatar-row">
            <div class="avatar avatar-lg" style="background: var(--card-2)">
              <img v-if="editForm.avatarImage" class="avatar-img" :src="editForm.avatarImage" alt="" />
              <span v-else>{{ avatarOptions[avatarIndex] }}</span>
            </div>
            <div class="btn btn-sm" @click="onAvatarUpload">上传图片</div>
          </div>
          <div class="form-label">表情头像</div>
          <div class="emoji-grid">
            <span
              v-for="(a, i) in avatarOptions"
              :key="a"
              class="emoji-cell"
              :class="{ on: avatarIndex === i }"
              @click="pickAvatar(i)"
            >{{ a }}</span>
          </div>
          <div class="form-label">昵称</div>
          <input v-model="editForm.nickname" placeholder="你的昵称" />
          <div class="form-label">所在城市</div>
          <input v-model="editForm.city" placeholder="如：杭州" />
          <div class="row" style="margin-top: 14px; gap: 8px">
            <div class="btn-primary flex-1" @click="saveProfile">保存</div>
            <div class="btn" @click="cancelEdit">取消</div>
          </div>
        </div>
      </template>

      <!-- ============ 通知中心 ============ -->
      <template v-if="notifTop3.length">
        <div class="sec-title notif-head">
          <span><TIcon name="bell" /> 通知中心</span>
          <span class="notif-tools">
            <span v-if="notifUnread > 0" class="notif-unread">{{ notifUnread }} 条未读</span>
            <span v-if="notifUnread > 0" class="notif-all-read" @click="markAllNotifRead">全部已读</span>
          </span>
        </div>
        <div class="card notif-card">
          <div
            v-for="n in notifTop3"
            :key="n.id"
            class="notif-row"
            :class="[{ read: n.read }, 'lvl-' + n.level]"
            @click="markNotifRead(n)"
          >
            <span class="notif-icon"><TIcon :name="ticon(n.icon)" /></span>
            <div class="col flex-1 notif-body">
              <div class="notif-title">{{ n.title }}</div>
              <div class="notif-text tiny">{{ n.body }}</div>
            </div>
            <span v-if="!n.read" class="notif-dot"></span>
            <span v-if="n.dismissible" class="notif-x" @click.stop="dismissNotif(n.id)">×</span>
          </div>
        </div>
      </template>

      <!-- ============ 路程记录 ============ -->
      <div class="sec-title">
        路程记录
        <span class="st-sub">已完成 {{ routeTotals.km }}km · ↑{{ routeTotals.ascent }}m</span>
      </div>
      <div class="card stats">
        <div class="stat-cell"><span class="stat-num">{{ routeTotals.km }}</span><span class="stat-unit">km</span><span class="tiny">累计里程</span></div>
        <div class="stat-divider"></div>
        <div class="stat-cell"><span class="stat-num">{{ routeTotals.ascent }}</span><span class="stat-unit">m</span><span class="tiny">累计爬升</span></div>
        <div class="stat-divider"></div>
        <div class="stat-cell"><span class="stat-num">{{ routeTotals.count }}</span><span class="stat-unit">次</span><span class="tiny">完成路线</span></div>
      </div>

      <div class="tab-bar rtab">
        <div v-for="t in routeTabNames" :key="t.key" class="tab-cell" :class="{ on: routeTab === t.key }" @click="routeTab = t.key">
          <span class="tab-icon"><TIcon :name="t.icon" /></span>
          <span class="tab-name">{{ t.name }}</span>
          <span v-if="routeCounts[t.key] > 0" class="tab-badge">{{ routeCounts[t.key] }}</span>
        </div>
      </div>

      <div class="card">
        <template v-if="routeBuckets[routeTab].length">
          <div v-for="it in routeBuckets[routeTab]" :key="it.id" class="rec-row" @click="goRoute(it.id)">
            <span class="rec-icon"><TIcon :name="ticon(it.icon)" /></span>
            <div class="col flex-1">
              <div class="rec-name ellipsis">
                <span v-if="it.teamOnly" class="team-mark">小队</span>
                <span v-if="it.overdue" class="overdue-mark">已过期</span>
                {{ it.name }}
              </div>
              <div class="tiny">
                <span v-if="it.active" class="active-pulse">● 实时</span>
                {{ it.date }} · {{ it.km }}km · ↑{{ it.ascent }}m<template v-if="routeTab !== 'going'"> · {{ it.hours }}h</template>
              </div>
            </div>
            <span class="rec-badge" :style="{ color: it.ratingColor }">{{ it.ratingEn || (routeTab === 'going' ? 'GO' : '—') }}</span>
          </div>
        </template>
        <div v-else class="rec-empty tiny">{{ routeEmptyText }}</div>
      </div>

      <!-- ============ 训练记录 ============ -->
      <div class="sec-title">
        训练记录
        <span class="st-sub">已完成 {{ trainingStats.distanceKm }}km · {{ trainingStats.durationH }}h</span>
      </div>
      <div class="card">
        <div class="tsum">
          <div class="tsum-cell"><span class="tsum-v">{{ trainingStats.plans }}</span><span class="tsum-l">训练计划</span></div>
          <div class="tsum-cell"><span class="tsum-v">{{ trainingStats.doneSessions }}</span><span class="tsum-l">已完成 session</span></div>
          <div class="tsum-cell"><span class="tsum-v">{{ trainingStats.achieved }}</span><span class="tsum-l">目标达成</span></div>
        </div>
        <div class="kv-row">
          <span class="kv"><TIcon name="run" /> {{ trainingStats.distanceKm }}km</span>
          <span class="kv"><TIcon name="mountain" /> {{ trainingStats.ascentM }}m</span>
          <span class="kv"><TIcon name="timer" /> {{ trainingStats.durationH }}h</span>
        </div>

        <div class="tab-bar ttab">
          <div v-for="t in trainTabNames" :key="t.key" class="tab-cell" :class="{ on: trainTab === t.key }" @click="trainTab = t.key">
            <span class="tab-icon"><TIcon :name="t.icon" /></span>
            <span class="tab-name">{{ t.name }}</span>
            <span v-if="trainCounts[t.key] > 0" class="tab-badge">{{ trainCounts[t.key] }}</span>
          </div>
        </div>

        <div class="tlist">
          <template v-if="trainBuckets[trainTab].length">
            <div v-for="it in trainBuckets[trainTab]" :key="it.id" class="trow" @click="goTraining(it.id)">
              <div class="col flex-1">
                <span class="trow-name ellipsis">{{ it.name }}</span>
                <div v-if="trainTab === 'going'" class="tprog"><div class="tprog-fill" :style="{ width: it.pct + '%' }"></div></div>
                <span class="tiny">{{ trainSub(it) }}</span>
              </div>
              <span class="trow-badge" :class="trainTab">{{ trainBadge(trainTab) }}</span>
            </div>
          </template>
          <div v-else class="rec-empty tiny">{{ trainEmptyText }}</div>
        </div>

        <template v-if="recentSessions.length">
          <div class="sub-t">最近 {{ recentSessions.length }} 次 session</div>
          <div v-for="s in recentSessions" :key="s.date + s.planName" class="ts-rec">
            <span class="ts-rec-type" :style="{ background: s.color }">{{ s.typeName }}</span>
            <div class="col flex-1" style="margin-left: 6px">
              <span class="ts-rec-plan ellipsis">{{ s.planName }}</span>
              <span class="tiny">{{ s.date }} · {{ s.duration }}min · {{ s.distance }}km · ↑{{ s.ascent }}m</span>
            </div>
            <span v-if="s.rpe" class="ts-rec-rpe">RPE {{ s.rpe }}</span>
          </div>
        </template>
        <div class="btn btn-block" style="margin-top: 14px" @click="go('/training')">查看全部训练 ›</div>
      </div>

      <!-- ============ 身体指标 ============ -->
      <div class="sec-title">
        身体指标
        <span class="st-sub">仅本地存储 · 用于消耗与负重评估</span>
      </div>
      <div v-if="body" class="card">
        <div class="metric-grid">
          <div class="metric-cell"><span class="metric-num" :style="{ color: body.bmiColor }">{{ body.bmi }}</span><span class="metric-label">BMI · {{ body.bmiLevel }}</span></div>
          <div class="metric-cell"><span class="metric-num">{{ body.bmr }}</span><span class="metric-label">BMR 基础代谢</span></div>
          <div class="metric-cell"><span class="metric-num">{{ body.tdee }}</span><span class="metric-label">TDEE 日消耗</span></div>
          <div class="metric-cell"><span class="metric-num">{{ body.vo2max }}</span><span class="metric-label">VO₂max · {{ body.vo2Level }}</span></div>
          <div class="metric-cell"><span class="metric-num">{{ body.hrmax }}</span><span class="metric-label">最大心率</span></div>
          <div class="metric-cell"><span class="metric-num">{{ body.restingHR }}</span><span class="metric-label">静息心率</span></div>
        </div>

        <div class="zone-list">
          <div v-for="z in body.zones" :key="z.key" class="zone-row">
            <span class="zone-name">{{ z.name }}</span>
            <span class="zone-range">{{ z.lo }} - {{ z.hi }} bpm</span>
          </div>
        </div>

        <div v-if="bodyTrend" class="trend-row">
          <span class="trend-l">近 7 日活动强度</span>
          <div class="trend-bar">
            <div class="trend-fill" :style="{ width: trendPct + '%', background: bodyTrend.intensityColor }"></div>
          </div>
          <span class="trend-level" :style="{ color: bodyTrend.intensityColor }">{{ bodyTrend.intensityLevel }}</span>
        </div>
        <div v-if="bodyTrend" class="trend-meta">
          <span v-if="bodyTrend.sessions7d > 0" class="trend-chip"><TIcon name="dumbbell" /> {{ bodyTrend.sessions7d }} 次训练</span>
          <span v-if="bodyTrend.avgHR" class="trend-chip"><TIcon name="heart" /> 平均 HR {{ bodyTrend.avgHR }}</span>
          <span v-if="bodyTrend.avgFatigue != null" class="trend-chip"><TIcon name="brain" /> 疲劳 {{ bodyTrend.avgFatigue }}/10</span>
        </div>

        <div class="row" style="margin-top: 12px">
          <div class="btn btn-sm" @click="startEditBody">{{ editingBody ? '收起' : '更新指标' }}</div>
        </div>

        <template v-if="editingBody">
          <div class="hr"></div>
          <div class="row" style="gap: 8px">
            <div class="col flex-1">
              <div class="form-label">性别</div>
              <select v-model.number="genderIndex" @change="onGenderChange">
                <option v-for="(g, i) in genderNames" :key="g" :value="i">{{ g }}</option>
              </select>
            </div>
            <div class="col flex-1">
              <div class="form-label">日常活动量</div>
              <select v-model.number="activityIndex" @change="onActivityChange">
                <option v-for="(a, i) in activityNames" :key="a" :value="i">{{ a }}</option>
              </select>
            </div>
          </div>
          <div class="row" style="gap: 8px">
            <div class="col flex-1"><div class="form-label">年龄</div><input v-model="bodyForm.age" type="number" inputmode="numeric" /></div>
            <div class="col flex-1"><div class="form-label">身高 cm</div><input v-model="bodyForm.heightCm" type="number" inputmode="decimal" /></div>
          </div>
          <div class="row" style="gap: 8px">
            <div class="col flex-1"><div class="form-label">体重 kg</div><input v-model="bodyForm.weightKg" type="number" inputmode="decimal" /></div>
            <div class="col flex-1"><div class="form-label">静息心率</div><input v-model="bodyForm.restingHR" type="number" inputmode="numeric" /></div>
          </div>
          <div class="row" style="gap: 8px">
            <div class="col flex-1"><div class="form-label">体脂率 %（可选）</div><input v-model="bodyForm.bodyFatPct" type="number" inputmode="decimal" /></div>
            <div class="col flex-1"><div class="form-label">骨骼肌 kg（可选）</div><input v-model="bodyForm.muscleMassKg" type="number" inputmode="decimal" /></div>
          </div>
          <div class="btn-primary btn-block" style="margin-top: 12px" @click="saveBody">保存身体指标</div>
        </template>
      </div>

      <!-- ============ 体能登记 ============ -->
      <template v-if="physio.length">
        <div class="sec-title">
          体能登记
          <span class="st-sub">活动中的心率/疲劳记录 · 仅本地存储</span>
        </div>
        <div class="card physio-card">
          <div v-if="physioAvg" class="physio-avg">
            <div class="pa-cell"><span class="pa-v">{{ physioAvg.hr || '—' }}</span><span class="pa-l">平均心率 bpm</span></div>
            <div class="pa-cell"><span class="pa-v">{{ physioAvg.fatigue != null ? physioAvg.fatigue : '—' }}</span><span class="pa-l">平均疲劳 /10</span></div>
            <div class="pa-cell"><span class="pa-v">{{ physioAvg.total }}</span><span class="pa-l">总登记数</span></div>
          </div>
          <div v-for="p in physio" :key="p.id" class="physio-row">
            <span class="ph-time">{{ p.timeShort }}</span>
            <span class="ph-cell"><span class="ph-k">HR</span><span class="ph-v hr-color">{{ p.heartRate || '—' }}</span></span>
            <span class="ph-cell"><span class="ph-k">疲劳</span><span class="ph-v fatigue-color">{{ p.fatigue || '—' }}</span></span>
            <span v-if="p.feeling" class="ph-feel ellipsis">{{ p.feeling }}</span>
          </div>
        </div>
      </template>

      <!-- ============ 数据管理 ============ -->
      <div class="sec-title">数据</div>
      <div class="card">
        <div class="row-between about-row">
          <div class="col">
            <span>本地存储</span>
            <span class="tiny">{{ storageView.keyCount }} 项 · 已用 {{ storageView.usedKb }} KB / {{ storageView.limitKb }} KB</span>
          </div>
          <span class="tiny">{{ storageView.pct }}%</span>
        </div>
        <div v-if="storageView.warn" class="bk-warn">存储接近上限，建议先导出备份并清理旧记录</div>
        <div class="bk-tip">数据只存在本机。换手机、卸载 App 或清理缓存都会全部丢失，建议定期导出备份。</div>

        <div class="btn-primary btn-block" @click="exportBackup">导出备份到剪贴板</div>
        <div v-if="backupText" class="bk-done">已复制 {{ backupText.length }} 字符 · 请粘贴到备忘录保存</div>

        <div v-if="!showRestore" class="btn btn-block op-gap" @click="showRestore = true">从备份恢复</div>
        <template v-else>
          <textarea v-model="restoreInput" class="bk-area" placeholder="把之前导出的备份内容整段粘贴到这里"></textarea>
          <div class="row" style="gap: 8px; margin-top: 10px">
            <div v-if="!restoreInput" class="btn btn-sm flex-1" @click="pasteFromClipboard">从剪贴板读取</div>
            <div class="btn btn-sm flex-1" @click="closeRestore">取消</div>
            <div v-if="restoreInput" class="btn-primary btn-sm flex-1" @click="restoreBackup">确认恢复</div>
          </div>
        </template>

        <div class="btn btn-block op-gap" @click="loadDemoContent">装载示例数据</div>
      </div>

      <!-- ============ 退出 ============ -->
      <div class="card ops">
        <div class="btn-danger btn-block" @click="doLogout">退出登录</div>

        <div v-if="showResetDemo" class="btn btn-block op-gap" @click="resetDemo">重置演示数据</div>
      </div>

      <!-- ============ 外观 ============ -->
      <div class="sec-title">外观</div>
      <ThemePicker />

      <!-- ============ 公益与资质 ============ -->
      <div class="sec-title">公益与资质</div>
      <div class="card">
        <div class="row-between about-row" @click="go('/carbon')">
          <span><TIcon name="leaf" /> 碳足迹 · 绿叶值</span>
          <span class="tiny">减碳 {{ totalCo2 }}kg · {{ balance }} 分 ›</span>
        </div>
        <div class="row-between about-row" @click="go('/certificate')">
          <span><TIcon name="trophy" /> 我的减碳证书</span>
          <span class="tiny">{{ green.certs.length }} 张 ›</span>
        </div>
        <div class="row-between about-row" @click="go('/points')">
          <span><TIcon name="ticket" /> 绿叶值兑换</span>
          <span class="tiny">助农路餐 · 公益捐赠 ›</span>
        </div>
        <div class="row-between about-row" @click="go('/cert-training')">
          <span><TIcon name="card" /> 证书培训与资质</span>
          <span class="tiny">
            {{ topTitle ? topTitle.name + ' · 可带 ' + leadLimit.lead + ' 分' : '去考一张 ›' }}
          </span>
        </div>
      </div>

      <!-- ============ 关于 ============ -->
      <div class="sec-title">关于</div>
      <div class="card">
        <div class="row-between about-row" @click="go('/handbook')">
          <span class="about-l"><TIcon name="book" :size="19" /> 户外知识手册</span>
          <span class="tiny">离线百科 · {{ handbookCount }} 条 ›</span>
        </div>
        <div class="row-between about-row" @click="go('/firstaid')">
          <span class="about-l"><TIcon name="firstaid" :size="19" /> 急救应急 / 高反自检</span>
          <span class="tiny">路易斯湖评分 · 10 类急救 ›</span>
        </div>
        <div class="row-between about-row" @click="go('/about')">
          <span>隐私政策 · 用户协议 · 免责声明</span>
          <span class="tiny">›</span>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
/**
 * 我的 —— 微信版 pages/me 的 1:1 迁移（未登录态 / 等级卡 / 编辑资料 / 通知中心 /
 * 路程记录三栏 / 训练记录三栏 / 身体指标 / 体能登记 / 数据管理 / 退出 / 外观 / 关于）。
 *
 * 与微信版刻意的差异只有一处：微信版的「云同步」区块（utils/cloud.js + 云函数）在
 * 安卓端没有对应后端，留着只会让用户点出一个"用不了的功能"，所以这里删掉，
 * 换手机的迁移能力由「数据 → 导出备份 / 从备份恢复」承担（功能等价，路径更短）。
 */
import { computed, reactive, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  biz as bizMod, body as bodyMod, plan as planMod, training as trainMod,
  physio as physioMod, handbook as handbookMod, notif as notifMod,
  backup as backupMod, seed as seedMod, security as secMod, media as mediaMod,
  dao as daoMod, util as utilMod, call,
} from '../bridge.js'
import { refresh as refreshStore, logout as storeLogout } from '../store.js'
import { ticon } from '../utils/ticon.js'
import ThemePicker from '../components/ThemePicker.vue'
import TIcon from '../components/TIcon.vue'
import { green, totalCo2, balance } from '../store/green.js'
import { topTitle, leadLimit } from '../store/creds.js'

const router = useRouter()
const go = (p) => router.push(p)

const AVATAR_OPTIONS = ['🏔️', '⛺', '🐈', '🦌', '🛵', '🌊', '🌲', '🧗', '🥾', '🎒', '🚵', '🏕️', '🐕', '🦊', '🐻', '🦉']

/* ── 状态 ── */
const me = ref(null)
const meView = ref({ nickname: '', city: '', avatar: '', avatarImage: '', avatarLetter: '?', avatarColor: 'var(--card-2)' })
const levelView = ref({ name: '—', exp: 0, nextName: '—', nextMin: 0, progress: 0 })
const handbookCount = ref(0)
const showResetDemo = ref(true)

const editing = ref(false)
const editForm = reactive({ nickname: '', city: '', avatar: '', avatarImage: '' })
const avatarOptions = AVATAR_OPTIONS
const avatarIndex = ref(0)

const notifTop3 = ref([])
const notifUnread = ref(0)

const routeTab = ref('done')
const routeTabNames = [
  { key: 'planned', name: '计划中', icon: 'calendar' },
  { key: 'going', name: '进行中', icon: 'rocket' },
  { key: 'done', name: '已完成', icon: 'check' },
]
const routeBuckets = reactive({ planned: [], going: [], done: [] })
const routeTotals = reactive({ km: 0, ascent: 0, count: 0 })
const routeCounts = computed(() => ({
  planned: routeBuckets.planned.length,
  going: routeBuckets.going.length,
  done: routeBuckets.done.length,
}))
const routeEmptyText = computed(() => ({
  done: '还没有完成的行程 —— 把行程标记为完成，就会出现在这里',
  going: '当前没有进行中的行程 —— 在「出发」页启动一个 session 即开始实时记录',
  planned: '还没有计划中的行程 —— 在「行程」页创建你的下一条路线',
}[routeTab.value]))

const trainTab = ref('done')
const trainTabNames = [
  { key: 'draft', name: '草稿', icon: 'edit' },
  { key: 'going', name: '进行中', icon: 'run' },
  { key: 'done', name: '已完成', icon: 'trophy' },
]
const trainBuckets = reactive({ draft: [], going: [], done: [] })
const trainCounts = computed(() => ({
  draft: trainBuckets.draft.length,
  going: trainBuckets.going.length,
  done: trainBuckets.done.length,
}))
const trainEmptyText = computed(() => ({
  done: '还没有完成的训练计划',
  going: '没有进行中的训练计划 —— 在「训练」新建一个开始',
  draft: '没有草稿状态的训练计划',
}[trainTab.value]))
function trainSub(it) {
  if (trainTab.value === 'done') return `${it.sessions} 次 session · 达成 ${it.achieved ? '✓' : it.pct + '%'}`
  if (trainTab.value === 'going') return `${it.done}/${it.total} 次 · ${it.pct}%`
  return `${it.sessions} 次已规划 · 还未开始`
}
const trainBadge = (k) => ({ done: '已完成', going: '进行中', draft: '草稿' }[k])

const trainingStats = reactive({ plans: 0, doneSessions: 0, achieved: 0, distanceKm: 0, ascentM: 0, durationH: 0 })
const recentSessions = ref([])

const body = ref(null)
const bodyProfile = ref(null)
const editingBody = ref(false)
const bodyForm = reactive({ age: '', heightCm: '', weightKg: '', restingHR: '', bodyFatPct: '', muscleMassKg: '' })
const genderNames = ['男', '女']
const genderIndex = ref(0)
const activityNames = ref([])
const activityIndex = ref(2)
const bodyTrend = ref(null)
const trendPct = computed(() => {
  const l = bodyTrend.value && bodyTrend.value.intensityLevel
  return l === '高' ? 88 : l === '中' ? 52 : 22
})

const physio = ref([])
const physioAvg = ref(null)

const storageView = reactive({ keyCount: 0, usedKb: 0, limitKb: 0, pct: 0, warn: false })
const backupText = ref('')
const showRestore = ref(false)
const restoreInput = ref('')

onMounted(() => {
  activityNames.value = (call(() => bodyMod.ACTIVITY_FACTORS, []) || []).map((a) => a.name)
  refresh()
})

/* =============== 主刷新 =============== */
function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function getSession() {
  try {
    const s = wx.getStorageSync('activity_session')
    return s && s.startedAt ? s : null
  } catch (e) {
    return null
  }
}

/** 微信版 me.js 的 planToView：已结束的行程优先用 actual（实际完成）值 */
function planToView(p) {
  const r = p.rating || {}
  const a = p.status === 'done' && p.actual ? p.actual : null
  return {
    id: p.id,
    name: p.name,
    icon: ticon(call(planMod.activityIcon, 'boot', p.activityType)),
    date: (a && a.endedAt ? String(a.endedAt).slice(0, 10) : (p.plannedDate || (p.updatedAt || '').slice(0, 10))) || '—',
    km: a ? Math.round((a.km || 0) * 10) / 10 : (p.distanceKm || 0),
    ascent: a ? Math.round(a.ascentM || 0) : (p.ascentM || 0),
    hours: a ? Math.round((a.movingMs || 0) / 36000) / 100 : (p.planHours || 0),
    ratingEn: r.levelEn || '',
    ratingColor: r.levelColor || '#9AA0AA',
    status: p.status || 'ready',
    teamOnly: !!p.teamOnly,
  }
}

function refresh() {
  const u = call(bizMod.currentUser, null)
  me.value = u || null
  if (!u) {
    routeBuckets.planned = []
    routeBuckets.going = []
    routeBuckets.done = []
    trainBuckets.draft = []
    trainBuckets.going = []
    trainBuckets.done = []
    return
  }

  /* —— 个人资料与等级 —— */
  const lv = call(bizMod.getLevelInfo, null, u.id) || { exp: 0, cur: { name: '—', min: 0 }, next: null, progress: 0 }
  meView.value = {
    nickname: u.nickname || u.username || '户外用户',
    avatar: u.avatar || '',
    avatarImage: u.avatarImage || '',
    avatarLetter: (u.nickname || u.username || '?').charAt(0),
    avatarColor: call(utilMod.avatarColor, 'var(--card-2)', u.id),
    city: u.city || '未填写',
  }
  levelView.value = {
    name: lv.cur.name,
    exp: lv.exp,
    nextName: lv.next ? lv.next.name : '已满级',
    nextMin: lv.next ? lv.next.min : lv.exp,
    progress: lv.progress,
  }
  handbookCount.value = call(handbookMod.count, 0)

  /* —— 路程三栏 —— */
  const allPlans = call(planMod.planList, [], u.id) || []
  const active = getSession()
  const b = { planned: [], going: [], done: [] }
  let km = 0, asc = 0, done = 0
  allPlans.forEach((p) => {
    const v = planToView(p)
    const isActive = p.status === 'inProgress' || (active && active.planId === p.id && (active.status === 'active' || !active.status))
    let isPlanned = p.status === 'ready' && (!p.plannedDate || p.plannedDate >= todayStr())
    if (p.status === 'ready' && p.plannedDate && p.plannedDate < todayStr()) {
      v.overdue = true
      isPlanned = true
    }
    if (isActive) {
      v.active = true
      b.going.push(v)
    } else if (p.status === 'done') {
      b.done.push(v)
      km += v.km; asc += v.ascent; done++
    } else if (isPlanned) {
      b.planned.push(v)
    }
  })

  /* —— 自由活动（快速开始，无 planId）只存在于 activity_history —— */
  try {
    const hist = wx.getStorageSync('activity_history') || []
    hist.forEach((h) => {
      if (!h || h.planId) return
      const a = h.actual || {}
      b.done.push({
        id: h.id,
        name: h.name || '自由活动',
        icon: ticon(h.icon || 'boot'),
        date: (h.endedAt || h.startedAt || '').slice(0, 10),
        km: Math.round((a.km || 0) * 10) / 10,
        ascent: Math.round(a.ascentM || 0),
        hours: Math.round((a.movingMs || 0) / 36000) / 100,
        ratingEn: '',
        ratingColor: '#9AA0AA',
      })
      km += a.km || 0; asc += a.ascentM || 0; done++
    })
  } catch (e) {}

  b.going.sort((x, y) => ((y.date || '') > (x.date || '') ? 1 : -1))
  b.planned.sort((x, y) => (x.date || '9999').localeCompare(y.date || '9999'))
  b.done.sort((x, y) => (y.date || '').localeCompare(x.date || ''))
  routeBuckets.planned = b.planned
  routeBuckets.going = b.going
  routeBuckets.done = b.done
  routeTotals.km = Math.round(km * 10) / 10
  routeTotals.ascent = asc
  routeTotals.count = done

  /* —— 训练三栏 + 统计 —— */
  const allTrain = call(trainMod.trainingList, [], u.id, {}) || []
  const tb = { draft: [], going: [], done: [] }
  allTrain.forEach((t) => {
    const prog = call(trainMod.calcProgress, { pct: 0, done: 0, total: 0 }, t) || { pct: 0, done: 0, total: 0 }
    const view = {
      id: t.id,
      name: t.name || '训练',
      pct: prog.pct || 0,
      done: prog.done || 0,
      total: prog.total || 0,
      achieved: !!prog.achieved,
      sessions: (t.sessions || []).length,
      updatedAt: t.updatedAt || '',
    }
    if (t.status === 'done') tb.done.push(view)
    else if (t.status === 'inProgress') tb.going.push(view)
    else tb.draft.push(view)
  })
  tb.done.sort((x, y) => (y.updatedAt || '').localeCompare(x.updatedAt || ''))
  tb.going.sort((x, y) => (y.updatedAt || '').localeCompare(x.updatedAt || ''))
  trainBuckets.draft = tb.draft
  trainBuckets.going = tb.going
  trainBuckets.done = tb.done

  const SESSION_TYPES = call(() => trainMod.SESSION_TYPES, []) || []
  let dKm = 0, dAsc = 0, dMin = 0, dCount = 0, achieved = 0
  const flat = []
  allTrain.forEach((t) => {
    const prog = call(trainMod.calcProgress, null, t)
    if (prog && prog.achieved) achieved++
    ;(t.sessions || []).forEach((s) => {
      if (!(s.actual && s.actual.completed)) return
      dCount++
      /* 口径与微信版一致：一律取 actual（实际完成值），不是课表计划值 */
      dKm += Number(s.actual.distanceKm) || 0
      dAsc += Number(s.actual.ascentM) || 0
      dMin += Number(s.actual.durationMin) || 0
      const st = SESSION_TYPES.find((x) => x.key === s.type) || SESSION_TYPES[0]
      flat.push({
        planName: t.name || '训练',
        typeName: st ? st.name : '耐力',
        color: st ? st.color : '#FFB020',
        date: (s.actual.completedAt || '').slice(0, 10),
        duration: s.actual.durationMin || 0,
        distance: s.actual.distanceKm || 0,
        ascent: s.actual.ascentM || 0,
        rpe: s.actual.rpe || 0,
      })
    })
  })
  flat.sort((x, y) => ((y.date || '') > (x.date || '') ? 1 : -1))
  recentSessions.value = flat.slice(0, 5)
  trainingStats.plans = allTrain.length
  trainingStats.doneSessions = dCount
  trainingStats.achieved = achieved
  trainingStats.distanceKm = Math.round(dKm * 10) / 10
  trainingStats.ascentM = Math.round(dAsc)
  trainingStats.durationH = Math.round(dMin / 60 * 10) / 10

  refreshBody()
  refreshBodyTrend()
  refreshPhysio()
  refreshNotifications()
  refreshStorage()
}

/* =============== 身体指标 =============== */
function refreshBody() {
  const p = call(() => bodyMod.loadProfile(), null)
  const m = p ? call(bodyMod.computeMetrics, null, p) : null
  bodyProfile.value = p
  if (!p || !m) {
    body.value = null
    return
  }
  body.value = {
    bmi: m.bmi.bmi, bmiLevel: m.bmi.level, bmiColor: m.bmi.color,
    bmr: m.bmr, tdee: m.tdee,
    vo2max: m.vo2max, vo2Level: m.vo2Level, hrmax: m.hrmax,
    restingHR: m.restingHR, zones: m.zones,
  }
  genderIndex.value = p.gender === 'female' ? 1 : 0
  const af = call(() => bodyMod.ACTIVITY_FACTORS, []) || []
  activityIndex.value = Math.max(0, af.findIndex((a) => a.key === p.activityKey))
}

/** 近 7 日活动强度：physio 登记 + 训练 session 双来源 */
function refreshBodyTrend() {
  const all = call(physioMod.physioList, []) || []
  const recent = all.filter((r) => r.time && Date.now() - new Date(r.time).getTime() <= 7 * 86400000)
  let avgHR = null, avgFatigue = null
  if (recent.length) {
    let sh = 0, nh = 0, sf = 0, nf = 0
    recent.forEach((r) => {
      if (r.heartRate > 0) { sh += r.heartRate; nh++ }
      if (r.fatigueScore > 0) { sf += r.fatigueScore; nf++ }
    })
    avgHR = nh ? Math.round(sh / nh) : null
    avgFatigue = nf ? Math.round(sf / nf * 10) / 10 : null
  }
  const u = me.value
  const allT = u ? call(trainMod.trainingList, [], u.id, {}) || [] : []
  let sessions7d = 0
  allT.forEach((t) => {
    ;(t.sessions || []).forEach((s) => {
      if (s.actual && s.actual.completed && s.actual.completedAt &&
          Date.now() - new Date(s.actual.completedAt).getTime() <= 7 * 86400000) sessions7d++
    })
  })
  let level = '低', color = '#FF6B00'
  if (sessions7d >= 5 || (avgFatigue && avgFatigue >= 6)) { level = '高'; color = '#FF5A5F' }
  else if (sessions7d >= 3 || (avgFatigue && avgFatigue >= 4)) { level = '中'; color = '#FFB020' }
  bodyTrend.value = { avgHR, avgFatigue, sessions7d, intensityLevel: level, intensityColor: color }
}

function startEditBody() {
  const p = bodyProfile.value || {}
  editingBody.value = !editingBody.value
  Object.assign(bodyForm, {
    age: String(p.age || 30),
    heightCm: String(p.heightCm || 170),
    weightKg: String(p.weightKg || 65),
    restingHR: String(p.restingHR || 60),
    bodyFatPct: p.bodyFatPct ? String(p.bodyFatPct) : '',
    muscleMassKg: p.muscleMassKg ? String(p.muscleMassKg) : '',
  })
}
function onGenderChange() {
  call(() => bodyMod.saveProfile({ gender: genderIndex.value === 1 ? 'female' : 'male' }), null)
  refreshBody()
}
function onActivityChange() {
  const af = (call(() => bodyMod.ACTIVITY_FACTORS, []) || [])[activityIndex.value]
  if (af) {
    call(() => bodyMod.saveProfile({ activityKey: af.key }), null)
    refreshBody()
  }
}
function saveBody() {
  call(() => bodyMod.saveProfile({
    age: Number(bodyForm.age) || 30,
    heightCm: Number(bodyForm.heightCm) || 170,
    weightKg: Number(bodyForm.weightKg) || 65,
    restingHR: Number(bodyForm.restingHR) || 60,
    bodyFatPct: Number(bodyForm.bodyFatPct) || 0,
    muscleMassKg: Number(bodyForm.muscleMassKg) || 0,
  }), null)
  wx.showToast({ title: '身体指标已更新', icon: 'success' })
  editingBody.value = false
  refreshBody()
  refreshBodyTrend()
}

/* =============== 体能登记 =============== */
function refreshPhysio() {
  const all = call(physioMod.physioList, []) || []
  all.sort((a, b) => ((b.time || '') > (a.time || '') ? 1 : -1))
  physio.value = all.slice(0, 5).map((r) => {
    const full = (r.time || '').slice(0, 16).replace('T', ' ')
    return {
      id: r.id,
      timeShort: full.length >= 16 ? full.slice(5) : full,
      heartRate: r.heartRate || 0,
      fatigue: r.fatigueScore || 0,
      feeling: r.feeling || '',
    }
  })
  let hr = null, f = null
  if (all.length) {
    let sh = 0, nh = 0, sf = 0, nf = 0
    all.forEach((r) => {
      if (r.heartRate > 0) { sh += r.heartRate; nh++ }
      if (r.fatigueScore > 0) { sf += r.fatigueScore; nf++ }
    })
    hr = nh ? Math.round(sh / nh) : null
    f = nf ? Math.round(sf / nf * 10) / 10 : null
  }
  physioAvg.value = { hr, fatigue: f, total: all.length }
}

/* =============== 通知中心 =============== */
function refreshNotifications() {
  const r = call(notifMod.refresh, { unread: 0 }, { setBadge: true }) || { unread: 0 }
  notifTop3.value = call(notifMod.top, [], 3) || []
  notifUnread.value = r.unread || 0
}
function markNotifRead(n) {
  call(notifMod.markReadAndGo, null, n.id, n.link || '', n.linkId || '')
  setTimeout(refreshNotifications, 80)
}
function markAllNotifRead() {
  call(notifMod.markAllRead, null)
  refreshNotifications()
  wx.showToast({ title: '全部已读', icon: 'none' })
}
function dismissNotif(id) {
  call(notifMod.dismiss, null, id)
  refreshNotifications()
}

/* =============== 编辑资料 =============== */
function startEdit() {
  if (editing.value) { editing.value = false; return }
  const u = me.value
  if (!u) return
  const idx = AVATAR_OPTIONS.indexOf(u.avatar || '')
  Object.assign(editForm, {
    nickname: u.nickname || '',
    city: u.city || '',
    avatar: u.avatar || AVATAR_OPTIONS[0],
    avatarImage: u.avatarImage || '',
  })
  avatarIndex.value = idx < 0 ? 0 : idx
  editing.value = true
}
function cancelEdit() { editing.value = false }
function pickAvatar(i) {
  avatarIndex.value = i
  editForm.avatarImage = ''
}
function onAvatarUpload() {
  call(() => {
    mediaMod.pickAvatar().then((path) => { if (path) editForm.avatarImage = path }).catch(() => {})
  }, null)
}

/** 昵称/城市会被队友看到 → 先过内容安全（本地词表 + 云端，云端不可用时按本地结果放行） */
function saveProfile() {
  const u = me.value
  if (!u) return
  const nickname = (editForm.nickname || '').trim()
  if (!nickname) return wx.showToast({ title: '昵称不能为空', icon: 'none' })
  const patch = {
    nickname,
    city: (editForm.city || '').trim() || '未填写',
    avatar: AVATAR_OPTIONS[avatarIndex.value] || '🏔️',
    avatarImage: editForm.avatarImage || '',
  }
  const done = () => {
    call(() => daoMod.daoUser.updateProfile(u.id, patch), null)
    wx.showToast({ title: '已保存', icon: 'success' })
    editing.value = false
    refreshStore()
    refresh()
  }
  const local = call(secMod.localCheck, { ok: true }, nickname + ' ' + patch.city)
  if (local && !local.ok) return wx.showToast({ title: local.msg, icon: 'none' })
  wx.showLoading({ title: '检测中', mask: true })
  const p = call(secMod.checkText, null, nickname + ' ' + patch.city)
  if (!p || typeof p.then !== 'function') {
    wx.hideLoading()
    return done()
  }
  p.then((sc) => {
    wx.hideLoading()
    if (sc && !sc.ok) return wx.showToast({ title: sc.msg, icon: 'none' })
    done()
  }).catch(() => {
    wx.hideLoading()
    done()
  })
}

/* =============== 数据管理 =============== */
function refreshStorage() {
  const s = call(backupMod.summary, null)
  if (s) Object.assign(storageView, s)
}
function exportBackup() {
  let text = ''
  try {
    text = call(backupMod.exportText, '')
  } catch (e) {
    return wx.showToast({ title: '导出失败', icon: 'none' })
  }
  if (!text) return wx.showToast({ title: '导出失败', icon: 'none' })
  const kb = Math.round(text.length / 1024 * 10) / 10
  wx.setClipboardData({
    data: text,
    success: () => {
      backupText.value = text
      wx.showModal({
        title: '备份已复制',
        content: `共 ${kb} KB。请立刻粘贴到备忘录等地方保存 —— 这是把数据带走的唯一方式。`,
        showCancel: false,
        confirmText: '知道了',
      })
    },
    fail: () => wx.showToast({ title: '复制失败，请重试', icon: 'none' }),
  })
}
function closeRestore() { showRestore.value = false; restoreInput.value = '' }
function pasteFromClipboard() {
  wx.getClipboardData({
    success: (r) => {
      const t = (r && r.data) || ''
      restoreInput.value = t
      const p = call(backupMod.parse, { ok: false, msg: '内容不是备份' }, t)
      wx.showToast({ title: p.ok ? '已读取，请点「确认恢复」' : (p.msg || '内容不是备份'), icon: 'none' })
    },
    fail: () => wx.showToast({ title: '读取剪贴板失败', icon: 'none' }),
  })
}
function restoreBackup() {
  const p = call(backupMod.parse, { ok: false, msg: '内容无效' }, restoreInput.value)
  if (!p.ok) return wx.showToast({ title: p.msg || '内容无效', icon: 'none' })
  const when = String(p.exportedAt || '').slice(0, 16).replace('T', ' ')
  wx.showModal({
    title: '确认恢复？',
    content: `将覆盖当前全部数据（${p.keyCount} 项）。\n备份时间：${when || '未知'}\n此操作不可撤销。`,
    confirmText: '覆盖恢复',
    success: (r) => {
      if (!r.confirm) return
      const res = call(backupMod.restore, { ok: false }, restoreInput.value, {
        replace: true,
        reload: () => call(daoMod.dbLoad, null),
      })
      if (!res || !res.ok) return wx.showToast({ title: (res && res.msg) || '恢复失败', icon: 'none' })
      showRestore.value = false
      restoreInput.value = ''
      backupText.value = ''
      refreshStore()
      refresh()
      wx.showToast({ title: `已恢复 ${res.written} 项`, icon: 'success' })
    },
  })
}
function loadDemoContent() {
  wx.showModal({
    title: '装载示例数据',
    content: '会切换到示例账号（含 9 件装备、1 个行囊、2 条行程、1 个训练计划），方便演示查看。你原有的数据不会被删除。',
    confirmText: '装载',
    success: (r) => {
      if (!r.confirm) return
      const res = call(seedMod.useDemoAccount, { added: 0 })
      wx.showToast({ title: res && res.added > 0 ? `已装载 ${res.added} 条示例` : '示例内容已存在', icon: 'none' })
      refreshStore()
      refresh()
    },
  })
}

/* =============== 退出 / 重置 =============== */
function doLogout() {
  wx.showModal({
    title: '退出登录',
    content: '确定退出当前账号吗？',
    success: (r) => {
      if (!r.confirm) return
      call(bizMod.doLogout, null)
      storeLogout()
      wx.showToast({ title: '已退出登录', icon: 'none' })
      me.value = null
      router.replace('/login')
    },
  })
}
function resetDemo() {
  wx.showModal({
    title: '重置演示数据',
    content: '将清空全部本地数据并重新种入演示数据，确定继续吗？',
    success: (r) => {
      if (!r.confirm) return
      call(daoMod.dbReset, null)
      call(daoMod.dbLoad, null)
      call(seedMod.seedDemoData, null)
      call(seedMod.seedDemoContent, null, 'u1')
      wx.showToast({ title: '已重置为演示数据', icon: 'none' })
      refreshStore()
      refresh()
    },
  })
}

function goRoute(id) { if (id) router.push('/plan-edit?id=' + id) }
function goTraining(id) { if (id) router.push('/training-sessions?id=' + id) }
</script>

<style scoped>
/* 本页用到、但全局没提供的几个小工具类（其他页面各自也定义了同名 scoped 版本，无冲突） */
.avatar { width: 42px; height: 42px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 20px; overflow: hidden; flex: none; }
.avatar-lg { width: 56px; height: 56px; font-size: 26px; }
.avatar-img { width: 100%; height: 100%; object-fit: cover; }
.row-between { display: flex; align-items: center; justify-content: space-between; }
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.center { text-align: center; }
.small { font-size: 12px; color: var(--txt-3); line-height: 1.6; }

.empty { text-align: center; padding: 70px 20px; }
.empty-emoji { font-size: 62px; }
.empty-t { margin: 12px 0 18px; color: var(--txt-2); }
.login-btn { display: inline-block; padding: 10px 30px; }

.head .avatar { margin-right: 12px; }
.head-info { gap: 3px; }
.nickname { font-size: 17px; font-weight: 700; }
/* 资质头衔：头像卡上最小的一个色块，却是组队时最有分量的一行字 */
.cert-chip {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: 8px;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  vertical-align: 2px;
}
.level-line { display: flex; align-items: center; gap: 7px; margin-top: 5px; }
.level-name { font-size: 12px; color: var(--accent); font-weight: 700; flex: none; }
.level-bar { flex: 1; height: 5px; border-radius: 99px; background: var(--card-2); overflow: hidden; }
.level-fill { height: 100%; background: var(--accent); border-radius: inherit; }
.next-level { margin-top: 8px; }
.head-actions { margin-top: 8px; }
.btn-sm { padding: 6px 13px; font-size: 13px; border-radius: 9px; }
.btn-block { display: block; text-align: center; }
.btn-danger { background: #ff5a5f; border: 1px solid #ff5a5f; color: #fff; border-radius: 10px; padding: 11px; text-align: center; font-weight: 600; }
.op-gap { margin-top: 9px; }

/* —— 编辑资料 —— */
.avatar-row { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
.emoji-grid { display: grid; grid-template-columns: repeat(8, 1fr); gap: 6px; margin: 4px 0 10px; }
.emoji-cell { text-align: center; font-size: 19px; padding: 5px 0; border: 1px solid var(--line); border-radius: 9px; background: var(--card-2); }
.emoji-cell.on { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent) inset; }
.form-label { font-size: 12px; color: var(--txt-2); margin: 9px 0 5px; }
input, select, textarea { width: 100%; border: 1px solid var(--line); background: var(--card-2); border-radius: 9px; padding: 10px; color: var(--txt-1); font-size: 14px; }

/* —— 通知中心 —— */
.notif-head { display: flex; align-items: center; justify-content: space-between; }
.notif-tools { display: flex; align-items: center; gap: 8px; }
.notif-unread { font-size: 12px; color: var(--accent); font-weight: 600; }
.notif-all-read { font-size: 12px; color: var(--txt-2); border: 1px solid var(--line); border-radius: 99px; padding: 2px 9px; }
.notif-row { display: flex; align-items: flex-start; gap: 8px; padding: 10px 0; border-bottom: 1px solid var(--line); }
.notif-row:last-child { border-bottom: 0; }
.notif-row.read { opacity: 0.55; }
.notif-icon { font-size: 19px; flex: none; }
.notif-body { gap: 2px; }
.notif-title { font-size: 14px; font-weight: 600; }
.notif-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); margin-top: 6px; flex: none; }
.notif-x { color: var(--txt-3); padding: 0 4px; font-size: 17px; line-height: 1; flex: none; }
.notif-row.lvl-danger .notif-title { color: #ff5a5f; }
.notif-row.lvl-warn .notif-title { color: #ffb020; }

/* —— 路程记录 —— */
.stats { display: flex; align-items: center; margin: 10px 0; }
.stat-cell { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 1px; }
.stat-num { font-size: 21px; font-weight: 700; color: var(--accent); }
.stat-unit { font-size: 11px; color: var(--txt-3); }
.stat-divider { width: 1px; height: 30px; background: var(--line); }

.tab-bar { display: flex; gap: 6px; margin: 10px 0; }
.tab-cell { flex: 1; display: flex; align-items: center; justify-content: center; gap: 4px; padding: 8px 4px; border: 1px solid var(--line); border-radius: 10px; background: var(--card); font-size: 13px; }
.tab-cell.on { border-color: var(--accent); color: var(--accent); font-weight: 600; }
.tab-badge { font-size: 11px; background: var(--accent); color: var(--accent-ink); border-radius: 99px; padding: 0 5px; }
.rec-row { display: flex; align-items: center; gap: 9px; padding: 10px 0; border-bottom: 1px solid var(--line); }
.rec-row:last-child { border-bottom: 0; }
.rec-icon { font-size: 19px; flex: none; }
.rec-name { font-size: 14px; font-weight: 600; }
.rec-badge { font-size: 12px; font-weight: 700; flex: none; }
.rec-empty { padding: 16px 0; text-align: center; line-height: 1.6; }
.team-mark { font-size: 10px; border: 1px solid var(--accent); color: var(--accent); border-radius: 4px; padding: 0 3px; margin-right: 4px; }
.overdue-mark { font-size: 10px; background: #ffb020; color: #241a00; border-radius: 4px; padding: 0 4px; margin-right: 4px; }
.active-pulse { color: #3fc970; margin-right: 5px; }

/* —— 训练记录 —— */
.tsum { display: flex; text-align: center; }
.tsum-cell { flex: 1; display: flex; flex-direction: column; gap: 2px; }
.tsum-v { font-size: 19px; font-weight: 700; }
.tsum-l { font-size: 11px; color: var(--txt-3); }
.kv-row { display: flex; gap: 14px; justify-content: center; margin-top: 10px; }
.kv { font-size: 12px; color: var(--txt-2); }
.tlist { margin-top: 4px; }
.trow { display: flex; align-items: center; gap: 8px; padding: 10px 0; border-bottom: 1px solid var(--line); }
.trow:last-child { border-bottom: 0; }
.trow-name { font-size: 14px; font-weight: 600; }
.tprog { height: 5px; border-radius: 99px; background: var(--card-2); overflow: hidden; margin: 5px 0 3px; }
.tprog-fill { height: 100%; background: var(--accent); border-radius: inherit; }
.trow-badge { font-size: 11px; padding: 2px 8px; border-radius: 99px; flex: none; }
.trow-badge.done { background: rgba(63, 201, 112, 0.16); color: #2f9d5c; }
.trow-badge.going { background: var(--accent-soft); color: var(--accent); }
.trow-badge.draft { background: var(--card-2); color: var(--txt-3); }
.sub-t { font-size: 13px; font-weight: 600; margin: 16px 0 8px; }
.ts-rec { display: flex; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--line); }
.ts-rec:last-of-type { border-bottom: 0; }
.ts-rec-type { font-size: 11px; color: #fff; border-radius: 6px; padding: 2px 7px; flex: none; }
.ts-rec-plan { font-size: 13px; }
.ts-rec-rpe { font-size: 12px; color: var(--txt-2); flex: none; }

/* —— 身体指标 —— */
.metric-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.metric-cell { display: flex; flex-direction: column; align-items: center; gap: 1px; }
.metric-num { font-size: 18px; font-weight: 700; }
.metric-label { font-size: 10.5px; color: var(--txt-3); text-align: center; }
.zone-list { margin-top: 12px; border-top: 1px solid var(--line); padding-top: 9px; }
.zone-row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 12.5px; }
.zone-name { color: var(--txt-2); }
.zone-range { color: var(--txt-3); }
.trend-row { display: flex; align-items: center; gap: 9px; margin-top: 12px; }
.trend-l { font-size: 12px; color: var(--txt-2); flex: none; }
.trend-bar { flex: 1; height: 7px; border-radius: 99px; background: var(--card-2); overflow: hidden; }
.trend-fill { height: 100%; border-radius: inherit; }
.trend-level { font-size: 12px; font-weight: 700; flex: none; }
.trend-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
.trend-chip { font-size: 11.5px; background: var(--card-2); border-radius: 99px; padding: 3px 9px; color: var(--txt-2); }

/* —— 体能登记 —— */
.physio-avg { display: flex; text-align: center; margin-bottom: 10px; }
.pa-cell { flex: 1; display: flex; flex-direction: column; gap: 1px; }
.pa-v { font-size: 18px; font-weight: 700; color: var(--accent); }
.pa-l { font-size: 10.5px; color: var(--txt-3); }
.physio-row { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-top: 1px solid var(--line); }
.ph-time { font-size: 12px; color: var(--txt-2); flex: none; width: 78px; }
.ph-cell { display: flex; align-items: baseline; gap: 4px; flex: none; }
.ph-k { font-size: 10.5px; color: var(--txt-3); }
.ph-v { font-size: 14px; font-weight: 600; }
.hr-color { color: #ff5a5f; }
.fatigue-color { color: #ffb020; }
.ph-feel { font-size: 12px; color: var(--txt-2); flex: 1; text-align: right; }

/* —— 数据 / 关于 —— */
.about-row { display: flex; align-items: center; justify-content: space-between; padding: 11px 0; border-bottom: 1px solid var(--line); }
/* 行首图标与文字垂直居中（图标是 SVG，靠 baseline 对齐会偏上） */
.about-l { display: inline-flex; align-items: center; gap: 7px; }
.about-row:last-child { border-bottom: 0; }
.bk-warn { margin-top: 8px; font-size: 12px; color: var(--down); background: rgba(255, 90, 95, 0.1); border-radius: 8px; padding: 8px 10px; }
.bk-tip { font-size: 11.5px; color: var(--txt-3); line-height: 1.6; margin: 9px 0 12px; }
.bk-done { font-size: 11.5px; color: var(--accent); margin-top: 8px; line-height: 1.5; }
.bk-area { min-height: 96px; margin-top: 9px; font-size: 12px; line-height: 1.5; }
.ops { margin-top: 12px; }
/* 资质徽章：跟在昵称后面，别人才一眼看到你持证 */
.cert-chip {
  display: inline-block;
  margin-left: 6px;
  padding: 2px 8px;
  border-radius: 9px;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  vertical-align: middle;
}
.sec-title { display: flex; align-items: baseline; gap: 8px; font-size: 14px; font-weight: 700; margin: 18px 2px 9px; }
.st-sub { font-size: 11.5px; font-weight: 400; color: var(--txt-3); }
</style>
