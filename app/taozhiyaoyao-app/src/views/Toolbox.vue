<template>
  <div class="page">
    <!-- 登录用户条（仅登录可见） -->
    <template v-if="me">
      <div class="me-strip">
        <div class="avatar">{{ initial }}</div>
        <div class="col flex-1">
          <div class="nick">{{ me.nickname }}</div>
          <div class="tiny">已登录 · 行程与训练已同步到本地</div>
        </div>
        <span class="go" @click="logout">退出 ›</span>
      </div>
    </template>

    <!-- 未登录：紧凑提示（离线功能不受限） -->
    <div v-if="!me" class="guest-bar">
      <div class="col flex-1">
        <b>游客模式</b>
        <!-- 原为「登录后可使用行程、训练与云同步」：三处都不实。
             行程/训练本来就不需要登录（没有路由守卫，utils/biz.js 里按登录 gate 的
             全是组队类操作）；而「云同步」在 App 版做不到 —— App 端 wx.cloud 是
             本地适配层，未配 CFG.cloud.endpoint 时数据只在本机。 -->
        <span class="tiny">登录后可组队与一键救援</span>
      </div>
      <span class="btn" @click="go('/login')">登录</span>
    </div>

    <!-- SOS（需登录） -->
    <template v-if="me">
      <div class="sos-bar" @click="go('/sos')">
        <div class="sos-dot"></div>
        <div class="col flex-1">
          <div class="sos-t">一键救援 SOS</div>
        </div>
        <div class="sos-go">进入 ›</div>
      </div>
    </template>

    <!-- 新手指引：未走完时置顶提示 -->
    <div v-if="!guideAllDone" class="guide-bar" @click="go('/guide')">
      <div class="gb-ic">导</div>
      <div class="gb-b">
        <div class="gb-t">第一次来？{{ guideDone }} / {{ guideTotal }} 步上手</div>
      </div>
      <div class="gb-go">开始 ›</div>
    </div>

    <!-- 离线可用（无需登录）—— 照搬微信版双大瓷砖：红=急救 绿=知识手册。
         三色阶渐变 + 内高光 + 柔光斑 + tint 投影，与微信版 toolbox 同款。 -->
    <div class="sect"><span class="st">离线可用</span><span class="sa">不需要登录</span></div>
    <div class="emergency-row">
      <div class="em-tile em-firstaid" @click="go('/firstaid')">
        <div class="em-ico"><TIcon name="firstaid" :size="30" color="#ffffff" /></div>
        <div>
          <div class="em-cap">急救手册</div>
          <div class="em-sub">受伤 / 中暑 / 失温 / 高反</div>
        </div>
      </div>
      <div class="em-tile em-handbook" @click="go('/handbook')">
        <div class="em-ico"><TIcon name="book" :size="30" color="#ffffff" /></div>
        <div>
          <div class="em-cap">知识手册</div>
          <div class="em-sub">装备 / 路线 / 天气</div>
        </div>
      </div>
    </div>

    <!-- 快捷入口 -->
    <div class="sect"><span class="st">快捷入口</span></div>
    <div class="chiprow">
      <span class="c" @click="go('/pack')">装包</span>
      <span class="c" @click="go('/handbook?cat=knots')">绳结图解</span>
      <span class="c" @click="go('/gearcourse')">装备教学</span>
      <span class="c" @click="go('/track3d')">立体轨迹</span>
      <span class="c" @click="go('/track')">轨迹社区</span>
      <span class="c" @click="go('/leader')">领队认证</span>
      <span class="c" @click="go('/wearable')">穿戴设备</span>
      <span class="c" @click="go('/carbon')">碳足迹</span>
      <span class="c" @click="go('/cert-training')">证书培训</span>
      <span class="c" @click="go('/trailfood')">助农路餐</span>
    </div>

    <!-- 户外服务（商业板块）：功能之后、有需求再往下。与功能板块分离 ——
         平时不打扰，需要订吃住行票 / 配装备保险时找得到。 -->
    <div class="sect">
      <span class="st">户外服务</span>
      <span class="sa">装备 · 吃住行票 · 保险 · 救援</span>
    </div>
    <div class="biz">
      <div class="bz wide" @click="go('/travel')">
        <div class="bz-b">
          <div class="bz-t">户外旅行</div>
          <div class="bz-s">营地 · 山屋 · 接送 · 门票</div>
        </div>
        <div class="bz-g">›</div>
      </div>
      <div class="bz" @click="go('/shop')">
        <div class="bz-t">装备严选</div>
        <div class="bz-s">按行程强度推荐</div>
      </div>
      <div class="bz" @click="go('/trailfood')">
        <div class="bz-t">助农路餐</div>
        <div class="bz-s">平台 0 利润 · 收益归农户</div>
      </div>
      <div class="bz" @click="go('/insurance')">
        <div class="bz-t">户外保险</div>
        <div class="bz-s">按强度配险种</div>
      </div>
      <div class="bz" @click="go('/rescue-lock')">
        <div class="bz-t">救援锁定</div>
        <div class="bz-s">会员 · 自动预警</div>
      </div>
    </div>

    <!-- 个人内容（需登录） -->
    <button class="btn btn-primary btn-block" @click="go('/sync')">同步行程</button>
    <template v-if="me">
      <!-- 个人行程 -->
      <div class="sec">
        <div class="sec-head">
          <div class="sec-t">个人行程</div>
          <div class="sec-tools">
            <span v-if="plans.length" class="sec-count">{{ plans.length }}</span>
            <span class="sec-go" @click="go('/plan')">全部 ›</span>
            <span class="sec-new" @click="go('/plan-edit')">＋ 新建</span>
          </div>
        </div>

        <div v-if="!plans.length" class="empty-mini">
          还没行程，先创建一个吧
          <div class="btn" style="margin-top: 10px" @click="seed">载入演示行程</div>
        </div>

        <div
          v-for="p in plans"
          :key="p.id"
          class="plan-card"
          :class="{ open: openPlan === p.id }"
          @click="openPlan = openPlan === p.id ? '' : p.id"
        >
          <div class="pc-head">
            <div class="pc-ico"><TIcon :name="activityIcon(p.activityType)" /></div>
            <div class="col flex-1">
              <div class="pc-line1">
                <span class="pc-name">{{ p.name }}</span>
                <span v-if="p.rating" class="badge" :style="{ background: p.rating.levelColor }">
                  {{ p.rating.levelEn }} {{ p.rating.score }}
                </span>
              </div>
              <div class="tiny">
                {{ p.distanceKm }}km · 爬升{{ p.ascentM }}m · {{ planDays(p) }}天
              </div>
              <div v-if="p.plannedDate" class="tiny">{{ p.plannedDate }}</div>
            </div>
            <div class="caret">{{ openPlan === p.id ? '收起 ▴' : '展开 ▾' }}</div>
          </div>

          <div v-if="openPlan === p.id" class="pc-body">
            <div v-if="p.rating" class="itr-row">
              <div class="itr">
                <span class="k">强度 I</span>
                <div class="meter"><i :style="{ width: pct(p.rating.I, 40) + '%', background: 'var(--accent)' }"></i></div>
                <span class="v">{{ p.rating.I }}/40</span>
              </div>
              <div class="itr">
                <span class="k">技术 T</span>
                <div class="meter"><i :style="{ width: pct(p.rating.T, 35) + '%', background: 'var(--warn)' }"></i></div>
                <span class="v">{{ p.rating.T }}/35</span>
              </div>
              <div class="itr">
                <span class="k">风险 R</span>
                <div class="meter"><i :style="{ width: pct(p.rating.R, 25) + '%', background: 'var(--danger)' }"></i></div>
                <span class="v">{{ p.rating.R }}/25</span>
              </div>
            </div>
            <div v-else class="tiny">非量化行程，按所选难度等级展示</div>

            <div class="hero-grid">
              <div class="hcell"><b>{{ p.distanceKm }}</b><i>km</i><span>距离</span></div>
              <div class="hcell"><b>{{ p.ascentM }}</b><i>m</i><span>爬升</span></div>
              <div class="hcell"><b>{{ planDays(p) }}</b><i>天</i><span>天数</span></div>
              <div class="hcell"><b>{{ p.planHours }}</b><i>h</i><span>计划</span></div>
            </div>

            <div class="acts">
              <span class="act" @click.stop="go('/plan-edit?id=' + p.id)">编辑</span>
              <span class="act go" @click.stop="go('/start?plan=' + p.id)">开始 ›</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 训练计划 -->
      <div class="sec">
        <div class="sec-head">
          <div class="sec-t">训练计划</div>
          <div class="sec-tools">
            <span v-if="trainings.length" class="sec-count">{{ trainings.length }}</span>
            <span class="sec-go" @click="go('/training')">全部 ›</span>
          </div>
        </div>
        <div v-if="!trainings.length" class="empty-mini">暂无训练计划，去训练页新建一个</div>
        <div v-for="t in trainings" :key="t.id" class="card" @click="go('/training-sessions?id=' + t.id)">
          <div class="row">
            <div class="col flex-1">
              <div class="pc-line1">{{ t.name }}</div>
              <div class="tiny">{{ t.goalLabel || '体能训练' }} · 已完成 {{ t.doneCount || 0 }}/{{ t.sessionsTotal || 0 }} 次</div>
              <div class="meter" style="margin-top: 6px"><i :style="{ width: (t.pct || 0) + '%', background: 'var(--accent)' }"></i></div>
            </div>
            <div class="pct-n">{{ t.pct || 0 }}%</div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import TIcon from '../components/TIcon.vue'
import { planDays } from '../utils/trip.js'
import { store, refresh, seedDemo, logout } from '../store.js'
import { commerce } from '../store/commerce.js'
import { isDone } from '../utils/progress.js'
import { plan as planMod, call } from '../bridge.js'
import { ticon } from '../utils/ticon.js'

const router = useRouter()
const me = computed(() => store.me)
const plans = computed(() => store.plans)
const trainings = computed(() => store.trainings)
const openPlan = ref('')

onMounted(() => {
  refresh()
})

const initial = computed(() => ((me.value && me.value.nickname) || '户').slice(0, 1))
const go = (d) => router.push(d)

/* 指引进度：与「新手指引」页同一套判定口径 */
const guideTotal = 6
const guideDone = computed(() => {
  let n = 0
  if (store.plans.length) n++
  if (isDone('pack')) n++
  if (isDone('kb')) n++
  if (isDone('shop')) n++
  if (commerce.policies.length) n++
  if (commerce.member) n++
  return n
})
const guideAllDone = computed(() => guideDone.value >= guideTotal)
const pct = (d, t) => Math.max(0, Math.min(100, Math.round(((d || 0) / t) * 100)))
const seed = () => {
  seedDemo()
  refresh()
  if (window.wx && wx.showToast) wx.showToast({ title: '已载入演示行程', icon: 'none' })
}
/* 活动类型图标：直接用桥接里那份与微信版同一张表（utils/plan.js 的 ACTIVITY_ICONS）。
   本地原先那张表的键是 hiking / trek / climbing，而真实 activityType 是 hike_day /
   hike_alpine / scrambling… —— 两边对不上，于是每张行程卡都落到兜底的指北针。 */
const activityIcon = (d) => ticon(call(planMod.activityIcon, 'boot', d))
</script>

<style scoped>
/* ===== 急救/知识手册 双大瓷砖（照搬微信版 toolbox）=====
   三色阶渐变 + 顶部内高光 + tint 投影 + 右上柔光斑。 */
.emergency-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 4px;
}
.em-tile {
  border-radius: 12px;
  padding: 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 90px;
  justify-content: space-between;
  position: relative;
  overflow: hidden;
  /* Keep 式按压回弹 */
  transition: transform 0.16s cubic-bezier(0.34, 1.4, 0.64, 1), box-shadow 0.16s ease;
}
.em-tile:active {
  transform: scale(0.97);
}
/* 急救：深红→鲜红→亮红 三色阶 + 内高光 + 红 tint 投影 */
.em-firstaid {
  background: linear-gradient(135deg, #b8252c 0%, #e0454b 55%, #ff6b6b 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    inset 0 -1px 0 rgba(0, 0, 0, 0.1),
    0 4px 12px rgba(192, 51, 58, 0.3);
}
/* 手册：深绿→主绿→鲜绿 三色阶 + 内高光 + 绿 tint 投影 */
.em-handbook {
  background: linear-gradient(135deg, #0e5c3a 0%, #1f8a4d 55%, #3fc970 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    inset 0 -1px 0 rgba(0, 0, 0, 0.1),
    0 4px 12px rgba(31, 138, 77, 0.3);
}
/* 右上角柔光斑（伪高光增加立体感） */
.em-tile::before {
  content: '';
  position: absolute;
  top: -15px;
  right: -15px;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.18) 0%, transparent 70%);
  pointer-events: none;
}
.em-ico {
  font-size: 26px;
  line-height: 1;
  position: relative;
  z-index: 1;
}
.em-cap {
  font-size: 16px;
  font-weight: 800;
  color: #ffffff;
  position: relative;
  z-index: 1;
  letter-spacing: 0.5px;
}
.em-sub {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.88);
  position: relative;
  z-index: 1;
  margin-top: 2px;
}

/* 新手指引条 */
.guide-bar {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 12px 16px;
  border-radius: 16px;
  /* 实色浅强调底（--accent-tile），替代半透明 wash + 描边 */
  background: var(--accent-tile, var(--accent-soft));
  box-shadow: var(--card-shadow, none);
  margin-bottom: 4px;
}
.gb-ic {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: var(--accent);
  color: var(--accent-ink);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  font-weight: 700;
  flex: none;
}
.gb-b {
  flex: 1;
  min-width: 0;
}
.gb-t {
  font-size: 14px;
  font-weight: 600;
}
.gb-s {
  font-size: 11.5px;
  color: var(--txt-2);
  margin-top: 2px;
  line-height: 1.5;
}
.gb-go {
  font-size: 12px;
  font-weight: 600;
  color: var(--accent);
  flex: none;
}

/* 商业服务入口 */
.biz {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 9px;
}
.bz {
  background: var(--card-grad, var(--card));
  border: 1px solid var(--line);
  box-shadow: var(--card-shadow, none);
  border-radius: 16px;
  padding: 12px;
  transition: transform 0.12s, filter 0.15s;
}
.bz:active {
  transform: scale(0.985);
  filter: brightness(0.97);
}
.bz.wide {
  grid-column: span 2;
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--accent-tile, var(--accent-soft));
}
.bz-b {
  flex: 1;
  min-width: 0;
}
.bz-t {
  font-size: 15px;
  font-weight: 700;
}
.bz-s {
  font-size: 11.5px;
  color: var(--txt-2);
  margin-top: 3px;
  line-height: 1.5;
}
.bz-g {
  font-size: 18px;
  color: var(--accent);
  flex: none;
}
.guest-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--card-grad, var(--card));
  border: 1px solid var(--line);
  box-shadow: var(--card-shadow, none);
  border-radius: 16px;
  padding: 12px 16px;
  margin-bottom: 14px;
}
.guest-bar .btn {
  background: var(--accent);
  color: var(--accent-ink);
  padding: 6px 16px;
  border-radius: 18px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}
.guest-bar b {
  font-size: 14px;
}
/* .go 已由全局 .me-strip .go 统一，这里只管页内的次级动作 */
.sec-go,
.sec-new,
.caret {
  color: var(--txt-2);
  font-size: 13px;
}

.sos-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border-radius: 16px;
  border: 1px solid var(--line);
  /* 白卡 + 浅描边 + 投影。紧急语义靠红色点缀 ——
     脉冲红点、红标题、红 CTA。白底上红色依旧醒目，危急时刻找得到。 */
  background: var(--card-grad, var(--card));
  box-shadow: var(--card-shadow, none);
  margin-bottom: 12px;
}
.sos-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--danger);
  box-shadow: 0 0 0 4px rgba(255, 90, 95, 0.18);
  animation: pulse 1.6s infinite;
}
@keyframes pulse {
  50% {
    opacity: 0.35;
  }
}
.sos-t {
  font-weight: 700;
  color: var(--danger);
}
.sos-s {
  font-size: 12px;
  color: var(--txt-2);
}
.sos-go {
  font-size: 13px;
  color: var(--danger);
  font-weight: 600;
}

.sec {
  margin-bottom: 8px;
}
.sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 16px 0 10px;
}
.sec-t {
  font-weight: 700;
  font-size: 16px;
}
.sec-tools {
  display: flex;
  gap: 12px;
  align-items: center;
}
.sec-count {
  font-size: 12px;
  color: var(--txt-3);
}
.sec-new {
  color: var(--accent);
}

.empty-mini {
  background: var(--card);
  border: 1px dashed var(--line);
  border-radius: 12px;
  padding: 16px;
  text-align: center;
  color: var(--txt-3);
  font-size: 13px;
}

.card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 12px;
  margin-bottom: 10px;
}

.plan-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  margin-bottom: 10px;
  overflow: hidden;
}
.pc-head {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 12px;
}
.pc-ico {
  font-size: 22px;
}
.pc-line1 {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pc-name {
  font-weight: 600;
}
.badge {
  font-size: 11px;
  padding: 1px 7px;
  border-radius: 10px;
  color: #fff;
  font-weight: 700;
}
.pc-body {
  padding: 0 12px 12px;
  border-top: 1px solid var(--line);
  padding-top: 12px;
}
.itr-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}
.itr {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.itr .k {
  width: 48px;
  color: var(--txt-2);
}
.itr .v {
  width: 46px;
  text-align: right;
  color: var(--txt-3);
}
.hero-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin-bottom: 12px;
}
.hcell {
  background: var(--bg-2);
  border-radius: 10px;
  padding: 8px 4px;
  text-align: center;
}
.hcell b {
  font-size: 17px;
}
.hcell i {
  font-style: normal;
  font-size: 11px;
  color: var(--txt-2);
  margin-left: 1px;
}
.hcell span {
  display: block;
  font-size: 11px;
  color: var(--txt-3);
}
.acts {
  display: flex;
  gap: 10px;
}
.act {
  flex: 1;
  text-align: center;
  padding: 8px 0;
  border-radius: 10px;
  background: var(--bg-2);
  font-size: 13px;
  color: var(--txt-2);
}
.act.go {
  background: var(--accent);
  color: var(--accent-ink);
  font-weight: 600;
}
.pct-n {
  font-weight: 700;
  color: var(--accent);
}
</style>
