<template>
  <div class="page">
    <!-- ============ 未登录 ============ -->
    <div v-if="notLoggedIn" class="empty">
      <div class="empty-ico"><TIcon :name="ticon('hike')" /></div>
      <div class="empty-t">逃之幺幺 · 户外工具箱</div>
      <div class="empty-s">装备 / 行程 / 训练 / 组队<br />完全离线 · 无广告 · 无追踪</div>
      <div class="btn-row">
        <div class="btn-primary" @click="go('/login')">登录 / 注册</div>
        <div class="btn-ghost" @click="go('/toolbox')">先逛逛</div>
      </div>
    </div>

    <!-- ============ 已登录 ============ -->
    <template v-else>
      <div class="pghd">
        <div class="pgb" @click="back">‹ 返回</div>
        <div class="pgt">概览</div>
      </div>

      <!-- 顶部用户条 -->
      <div class="me-strip">
        <div class="avatar" :style="{ background: meView.avatarColor }">{{ meView.avatarLetter }}</div>
        <div class="me-info">
          <div class="me-nick">{{ meView.nickname }}</div>
          <div class="me-sub">{{ levelView.name }} · 进度 {{ levelView.progress }}%</div>
        </div>
        <div class="me-go" @click="go('/me')">我的 ›</div>
      </div>

      <!-- 进行中 -->
      <div v-if="inProgress" class="active-bar" @click="goActivity">
        <span class="ab-dot">●</span>
        <span class="ab-t">进行中：{{ inProgress.name }}</span>
        <span class="ab-go">进入 ›</span>
      </div>

      <!-- 急救 + 手册 双卡（醒目）—— 图标与微信版同款：急救用 firstaid、手册用 book，
           颜色沿用微信版 home.wxml 的取色（急救 var(--danger) / 手册 var(--accent)） -->
      <div class="emergency-row">
        <div class="em-tile em-firstaid" @click="go('/firstaid')">
          <div class="em-ico"><TIcon name="firstaid" :size="30" color="var(--danger)" /></div>
          <div class="em-t">急救手册</div>
          <div class="em-s">受伤 / 中暑 / 失温 / 高反</div>
        </div>
        <div class="em-tile em-handbook" @click="go('/handbook')">
          <div class="em-ico"><TIcon name="book" :size="30" color="var(--accent)" /></div>
          <div class="em-t">知识手册</div>
          <div class="em-s">装备 / 路线 / 天气 · 收录 {{ handbookCount }} 篇</div>
        </div>
      </div>

      <!-- 最近行程 -->
      <div v-if="recent" class="recent-card" @click="go('/toolbox')">
        <div class="rc-left">
          <span class="rc-ico"><TIcon :name="ticon(recent.icon)" /></span>
          <div class="rc-meta">
            <div class="rc-t">最近行程</div>
            <div class="rc-s">{{ recent.name }}</div>
          </div>
        </div>
        <span class="rc-go">全部 ›</span>
      </div>

      <!-- 主要 4 入口 -->
      <div class="quick-row">
        <div class="q-tile" @click="go('/start')">
          <div class="q-ico"><TIcon :name="ticon('play')" /></div>
          <div>开始活动</div>
        </div>
        <div class="q-tile" @click="go('/gear')">
          <div class="q-ico"><TIcon :name="ticon('backpack')" /></div>
          <div>装备</div>
        </div>
        <div class="q-tile" @click="go('/team-v3')">
          <div class="q-ico"><TIcon :name="ticon('people')" /></div>
          <div>组队</div>
        </div>
        <div class="q-tile" @click="go('/toolbox')">
          <div class="q-ico"><TIcon :name="ticon('toolbox')" /></div>
          <div>工具</div>
        </div>
      </div>

      <!-- 重置演示数据（非 RELEASE 显示） -->
      <div v-if="showResetDemo" class="demo-row">
        <div class="demo-btn" @click="resetDemo">重置演示数据</div>
      </div>

      <div class="bottom-blank"></div>
    </template>
  </div>
</template>

<script setup>
/**
 * pages/home —— 微信版「极简概览」页 1:1 迁移
 * ------------------------------------------------------------------
 * 定位与微信版一致：不是 tabBar 第一项，作为可选入口保留。
 * 内容：急救 + 手册双卡 + 当前段位 + 快速开始 + 最近一次行程。
 * 全局去社交：只看自己的数据，不展示任何队员 / 他人 / 排行。
 */
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import TIcon from '../components/TIcon.vue'
import { safeBack } from '../utils/navigation.js'
import { ticon } from '../utils/ticon.js'
import {
  biz as bizMod, plan as planMod, handbook as H, dao as daoMod,
  constants as C, util as utilMod, seed as seedMod, call,
} from '../bridge.js'

const router = useRouter()
const go = (p) => router.push(p)
const back = () => safeBack('/toolbox')

const wxToast = (title) => { try { window.wx.showToast({ title: title, icon: 'none' }) } catch (e) {} }
const wxModal = (opts) => { try { return window.wx.showModal(opts) } catch (e) { return null } }

const notLoggedIn = ref(false)
const meView = ref({ nickname: '', avatarLetter: '?', avatarColor: 'var(--card-2)' })
const levelView = ref({ name: '—', progress: 0, exp: 0, nextName: '已满级' })
const handbookCount = ref(0)
const recent = ref(null)
const inProgress = ref(null)
const showResetDemo = ref(!call(() => C.RELEASE, true))

function findInProgress() {
  const cached = call(() => window.wx.getStorageSync('activity_session'), null)
  if (cached && cached.status === 'inProgress') {
    return { name: cached.route || cached.planName || '当前活动', planId: cached.planId }
  }
  return null
}

function findRecent(me) {
  if (!me) return null
  const plans = call(() => planMod.planList(me.id, {}), [])
  const list = Array.isArray(plans) ? plans : []
  if (!list.length) return null
  const r = list[0]
  return {
    id: r.id,
    name: r.name,
    icon: call(() => planMod.activityIcon(r.activityType), 'boot'),
    status: r.status,
  }
}

function refresh() {
  const me = call(() => bizMod.currentUser(), null)
  if (!me) {
    notLoggedIn.value = true
    meView.value = { nickname: '', avatarLetter: '?', avatarColor: 'var(--card-2)' }
    levelView.value = { name: '—', progress: 0, exp: 0, nextName: '已满级' }
    inProgress.value = null
    recent.value = null
    return
  }
  notLoggedIn.value = false
  const lv = call(() => bizMod.getLevelInfo(me.id), null) || { cur: { name: '—' }, progress: 0, exp: 0, next: null }
  const nick = me.nickname || me.username || '我'
  meView.value = {
    nickname: nick,
    avatarLetter: nick.charAt(0),
    avatarColor: call(() => utilMod.avatarColor(me.id), 'var(--card-2)'),
  }
  levelView.value = {
    name: lv.cur ? lv.cur.name : '—',
    progress: lv.progress || 0,
    exp: lv.exp || 0,
    nextName: lv.next ? lv.next.name : '已满级',
  }
  const st = call(() => H.stats(), null)
  handbookCount.value = (st && st.total) || 0
  inProgress.value = findInProgress()
  recent.value = findRecent(me)
}

function goActivity() {
  const s = inProgress.value
  router.push({ path: '/activity', query: s && s.planId ? { planId: s.planId } : {} })
}

function resetDemo() {
  wxModal({
    title: '重置演示数据',
    content: '清空全部本地数据并重新种入演示数据，确定继续吗？',
    confirmColor: '#FF5A5F',
    success: function (res) {
      if (!res || !res.confirm) return
      call(() => daoMod.dbReset(), null)
      call(() => daoMod.dbLoad(), null)
      call(() => seedMod.seedDemoData(), null)
      wxToast('已重置为演示数据')
      refresh()
    },
  })
}

onMounted(refresh)
</script>

<style scoped>
/* ---------- 未登录 ---------- */
.empty {
  padding: 64px 24px; text-align: center;
  display: flex; flex-direction: column; align-items: center; gap: 8px;
}
.empty-ico { font-size: 62px; line-height: 1; }
.empty-t { font-size: 17px; font-weight: 700; color: var(--txt-1); }
.empty-s { font-size: 12.5px; color: var(--txt-3); line-height: 1.7; }
.btn-row { margin-top: 14px; width: 100%; display: flex; flex-direction: column; gap: 10px; }
.btn-primary, .btn-ghost {
  text-align: center; padding: 12px 0; border-radius: 11px; font-size: 14.5px;
}
.btn-primary { background: var(--accent); color: var(--accent-ink); font-weight: 600; }
.btn-ghost { background: var(--card-2); color: var(--txt-1); border: 1px solid var(--line); }

/* ---------- 用户条 ---------- */
.me-strip {
  display: flex; align-items: center; gap: 12px;
  padding: 14px 15px; margin-bottom: 12px;
  background: var(--card); border-radius: 16px; box-shadow: var(--card-shadow);
}
.avatar {
  width: 42px; height: 42px; border-radius: 50%; flex: 0 0 auto;
  display: flex; align-items: center; justify-content: center;
  font-size: 17px; font-weight: 700; color: #fff;
}
.me-info { flex: 1; min-width: 0; }
.me-nick { font-size: 16px; font-weight: 700; color: var(--txt-1); }
.me-sub { font-size: 12px; color: var(--txt-3); margin-top: 3px; }
.me-go { font-size: 13px; color: var(--accent); font-weight: 600; flex: 0 0 auto; }

/* ---------- 进行中 ---------- */
.active-bar {
  display: flex; align-items: center; gap: 8px;
  padding: 12px 15px; margin-bottom: 12px; border-radius: 14px;
  background: var(--accent-soft);
}
.ab-dot { color: var(--accent); font-size: 12px; }
.ab-t { flex: 1; font-size: 13px; font-weight: 600; color: var(--accent); }
.ab-go { font-size: 12.5px; color: var(--accent); }

/* ---------- 急救 / 手册 双卡 ---------- */
.emergency-row { display: flex; gap: 12px; margin-bottom: 12px; }
.em-tile {
  flex: 1; padding: 16px 14px; border-radius: 16px;
  background: var(--card); box-shadow: var(--card-shadow);
  display: flex; flex-direction: column; gap: 4px;
}
.em-ico { font-size: 30px; line-height: 1; margin-bottom: 4px; }
.em-t { font-size: 15px; font-weight: 700; color: var(--txt-1); }
.em-s { font-size: 11.5px; color: var(--txt-3); line-height: 1.5; }
.em-firstaid { border-left: 3px solid var(--danger); }
.em-handbook { border-left: 3px solid var(--accent); }

/* ---------- 最近行程 ---------- */
.recent-card {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 14px 15px; margin-bottom: 12px;
  background: var(--card); border-radius: 16px; box-shadow: var(--card-shadow);
}
.rc-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
.rc-ico { font-size: 26px; line-height: 1; flex: 0 0 auto; }
.rc-meta { min-width: 0; }
.rc-t { font-size: 11.5px; color: var(--txt-3); }
.rc-s { font-size: 14.5px; font-weight: 600; color: var(--txt-1); margin-top: 3px; }
.rc-go { font-size: 12.5px; color: var(--accent); flex: 0 0 auto; }

/* ---------- 4 入口 ---------- */
.quick-row { display: flex; gap: 10px; }
.q-tile {
  flex: 1; padding: 14px 6px; border-radius: 14px;
  background: var(--card); box-shadow: var(--card-shadow);
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  font-size: 12.5px; color: var(--txt-2);
}
.q-ico { font-size: 24px; line-height: 1; }

/* ---------- 重置演示 ---------- */
.demo-row { margin-top: 16px; }
.demo-btn {
  text-align: center; padding: 11px 0; border-radius: 11px; font-size: 13px;
  background: var(--card-2); color: var(--txt-3); border: 1px solid var(--line);
}
.bottom-blank { height: 16px; }
</style>
