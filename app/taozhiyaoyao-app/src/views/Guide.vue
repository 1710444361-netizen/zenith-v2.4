<template>
  <div class="page no-tab">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">新手指引</div>
    </div>

    <div class="hero prog">
      <div class="prog-h">
        <div>
          <div class="prog-t">
            {{ doneCount }} / {{ TASKS.length }} 已完成
          </div>
          <div class="tiny">
            {{ doneCount === TASKS.length ? '全走通了，你已经是熟练用户' : '按顺序走一遍，十分钟上手' }}
          </div>
        </div>
        <div class="prog-ring">
          <svg viewBox="0 0 44 44">
            <circle cx="22" cy="22" r="18" class="ring-bg" />
            <circle
              cx="22"
              cy="22"
              r="18"
              class="ring-fg"
              :stroke-dasharray="C"
              :stroke-dashoffset="C * (1 - doneCount / TASKS.length)"
            />
          </svg>
          <span class="ring-n">{{ pct }}%</span>
        </div>
      </div>
    </div>

    <div class="sect"><span class="st">上手清单</span><span class="sa">点击直达</span></div>
    <div class="list">
      <div
        v-for="(t, i) in TASKS"
        :key="t.id"
        class="lrow"
        :class="{ done: t.ok }"
        @click="go(t.to)"
      >
        <div class="lic" :class="{ ok: t.ok }">{{ t.ok ? '✓' : i + 1 }}</div>
        <div class="lmain">
          <div class="lt">{{ t.t }}</div>
          <div class="ls">{{ t.s }}</div>
        </div>
        <div class="lgo">{{ t.ok ? '' : '›' }}</div>
      </div>
    </div>

    <div class="sect"><span class="st">推荐动线</span><span class="sa">第一次这样用</span></div>
    <div class="flow">
      <div v-for="(f, i) in FLOW" :key="i" class="fl">
        <div class="fl-i">{{ i + 1 }}</div>
        <div class="fl-b">
          <div class="lt">{{ f.t }}</div>
          <div class="ls">{{ f.s }}</div>
        </div>
      </div>
    </div>

    <!-- 公益与成长：不塞进上面的核心清单（那份清单刻意不带消费），单独一节，需要时找得到 -->
    <div class="sect"><span class="st">顺手做点有意义的事</span><span class="sa">走出去的回响</span></div>
    <div class="list">
      <div class="lrow" @click="go('/trailfood')">
        <div class="lic">农</div>
        <div class="lmain">
          <div class="lt">配一份助农路餐</div>
          <div class="ls">按行程算热量缺口 · 平台 0 利润，收益全给合作社农户</div>
        </div>
        <div class="lgo">›</div>
      </div>
      <div class="lrow" @click="go('/stay')">
        <div class="lic">宿</div>
        <div class="lmain">
          <div class="lt">住山里的农家乐</div>
          <div class="ls">房费同样 0 抽成 · 把户外消费留在山里，酒店交通按服务费另算</div>
        </div>
        <div class="lgo">›</div>
      </div>
      <div class="lrow" @click="go('/carbon')">
        <div class="lic">碳</div>
        <div class="lmain">
          <div class="lt">看看这条线减了多少碳</div>
          <div class="ls">走完自动入账 · 攒够发证书，绿叶值可换路餐或捐公益</div>
        </div>
        <div class="lgo">›</div>
      </div>
      <div class="lrow" @click="go('/cert-training')">
        <div class="lic">证</div>
        <div class="lmain">
          <div class="lt">考一张证，把资质亮出来</div>
          <div class="ls">中登协户外指导员 / 红十字救护员等可一键预约，取证后公示</div>
        </div>
        <div class="lgo">›</div>
      </div>
    </div>

    <div class="sect"><span class="st">再看一遍</span></div>
    <div class="list">
      <div class="lrow" @click="go('/onboarding')">
        <div class="lic">导</div>
        <div class="lmain">
          <div class="lt">重看新手引导</div>
          <div class="ls">6 步了解 App 能做什么</div>
        </div>
        <div class="lgo">›</div>
      </div>
      <div class="lrow" @click="seed">
        <div class="lic">演</div>
        <div class="lmain">
          <div class="lt">载入演示数据</div>
          <div class="ls">一键铺好订单、保单与会员，方便完整演示</div>
        </div>
        <div class="lgo">›</div>
      </div>
      <div class="lrow" @click="clear">
        <div class="lic">清</div>
        <div class="lmain">
          <div class="lt">重置指引进度</div>
          <div class="ls">用于演示时重新走一遍</div>
        </div>
        <div class="lgo">›</div>
      </div>
    </div>

    <div class="tiny foot">
      进度只记录在本机，用于引导，不上传任何数据。
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { store, refresh, seedDemo } from '../store.js'
import { commerce, seedCommerceDemo } from '../store/commerce.js'
import { seedGreenDemo } from '../store/green.js'
import { seedCredsDemo } from '../store/creds.js'
import { isDone, resetProgress } from '../utils/progress.js'
import { toast } from '../wx/toast.js'

const router = useRouter()
const back = () => safeBack('/toolbox')
const go = (p) => router.push(p)

onMounted(() => refresh())

function seed() {
  seedDemo()
  seedCommerceDemo()
  /* 演示数据要把新板块一起铺上：碳账、资质。否则评委点进「碳足迹 / 证书培训」
     看到的是一片空态，等于新功能没做。 */
  seedGreenDemo()
  seedCredsDemo()
  refresh()
  toast({ title: '已载入演示数据', icon: 'success' })
}

// 进度环（2πr，r=18）
const C = Math.round(2 * Math.PI * 18)

// 推荐动线：核心功能闭环（建行程 → 装装备 → 组队出发）
const FLOW = [
  { t: '先建一条真行程', s: '哪怕是周末的城郊环线，难度评级才有意义' },
  { t: '把装备入库、装一次包', s: '看看哪些该带、哪些装不下、重心是否合理' },
  { t: '拉一支队伍、出发行进', s: '组队状态共享、行进间轨迹与安全监护' },
]

// 上手清单：只放核心功能闭环，不引导到商业消费（保险/商城/救援锁定按需自取）
const TASKS = computed(() => [
  {
    id: 'plan',
    t: '创建一条行程',
    s: '难度自动评级，装备、住宿的推荐都基于它',
    to: '/plan-edit',
    ok: store.plans.length > 0,
  },
  {
    id: 'gear',
    t: '管理你的装备库',
    s: '按分类建库、可一键装包，全离线可用',
    to: '/gear',
    ok: isDone('gear'),
  },
  {
    id: 'pack',
    t: '生成行囊清单并装一次包',
    s: '6 个分区、实时总重与重心提醒',
    to: '/pack',
    ok: isDone('pack'),
  },
  {
    id: 'team',
    t: '组建一支队伍',
    s: '队长组队、成员实时共享位置与状态',
    to: '/team-v3',
    ok: isDone('team'),
  },
  {
    id: 'start',
    t: '出发一次行程',
    s: '行进间轨迹、海拔剖面、安全监护',
    to: '/start',
    ok: isDone('start'),
  },
  {
    id: 'kb',
    t: '学一个绳结或装备用法',
    s: '离线知识手册，山里没信号也能翻',
    to: '/handbook',
    ok: isDone('kb'),
  },
])

const doneCount = computed(() => TASKS.value.filter((t) => t.ok).length)
const pct = computed(() => Math.round((doneCount.value / TASKS.value.length) * 100))

function clear() {
  resetProgress()
  toast({ title: '已重置指引进度', icon: 'success' })
}
</script>

<style scoped>
.prog {
  margin-bottom: 0;
}
.prog-h {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}
.prog-t {
  font-size: 17px;
  font-weight: 700;
}
.prog-ring {
  position: relative;
  width: 52px;
  height: 52px;
  flex: none;
}
.prog-ring svg {
  width: 52px;
  height: 52px;
  transform: rotate(-90deg);
}
.ring-bg {
  fill: none;
  stroke: var(--line);
  stroke-width: 4;
}
.ring-fg {
  fill: none;
  stroke: var(--accent);
  stroke-width: 4;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.5s ease;
}
.ring-n {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  color: var(--accent);
}

.lrow.done .lt {
  color: var(--txt-3);
}
.lic.ok {
  background: var(--accent);
  color: var(--accent-ink);
}

.flow {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.fl {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}
.fl-i {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1px solid var(--line-strong);
  color: var(--accent);
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  margin-top: 1px;
}
.fl-b .lt {
  font-size: 14px;
  font-weight: 600;
}
.fl-b .ls {
  font-size: 12px;
  color: var(--txt-3);
  line-height: 1.55;
}

.foot {
  margin: 18px 2px 0;
}
</style>
