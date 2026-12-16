<template>
  <div class="ob">
    <div class="ob-top">
      <span class="ob-brand"><img src="/brand/logo-64.png" alt="" class="ob-logo" />逃之幺幺</span>
      <button class="ob-skip" type="button" @click="skip">跳过教程</button>
    </div>

    <div
      class="ob-viewport"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <div class="ob-track" :style="{ transform: `translateX(${-step * 100}%)` }">
        <div v-for="(s, i) in STEPS" :key="i" class="ob-slide">
          <div class="ob-art"><CoverArt :art="s.art" /></div>
          <div class="ob-tag">{{ s.tag }}</div>
          <div class="ob-title">{{ s.title }}</div>
          <div class="ob-desc">{{ s.desc }}</div>
          <div class="ob-points">
            <div v-for="(p, j) in s.points" :key="j" class="ob-p">
              <span class="ob-pd">·</span>{{ p }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="ob-bot">
      <div class="ob-dots">
        <span
          v-for="(s, i) in STEPS"
          :key="i"
          class="ob-dot"
          :class="{ on: i === step }"
          @click="step = i"
        ></span>
      </div>
      <div class="btn btn-primary ob-go" @click="next">
        {{ step === STEPS.length - 1 ? '开始使用' : '下一步' }}
      </div>
      <div v-if="step < STEPS.length - 1" class="ob-hint">左右滑动查看</div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import CoverArt from './CoverArt.vue'
import { setOnboarded } from '../utils/progress.js'

const emit = defineEmits(['done'])
const router = useRouter()

const STEPS = [
  {
    art: 'peak',
    tag: '1 / 6 · 出发前',
    title: '出发前，先算一遍',
    desc: '把坡度、爬升、距离、天气和你的组队人数放进去，算出一个强度分。',
    points: ['强度分不是难度标签，是给这次行程的体检', '评分越准，后面推的装备和保险越对'],
  },
  {
    art: 'tent',
    tag: '2 / 6 · 行囊',
    title: '包里带什么，不用猜',
    desc: '按行程生成清单，再按 6 个分区装包，实时看总重和重心。',
    points: ['重的贴背、常用的放手边，重心偏了会提示', '装不下的会告诉你——不硬塞'],
  },
  {
    art: 'knot',
    tag: '3 / 6 · 会用',
    title: '会用，才算带对',
    desc: '绳结、急救、装备教学全部离线可用，山里没信号也能翻。',
    points: ['14 种绳结分步图解 · 急救处置流程', '装备实拍参考图与使用要点'],
  },
  {
    art: 'van',
    tag: '4 / 6 · 吃住行票',
    title: '吃住行票，一站订完',
    desc: '营地、山屋、登山口接送、补给餐饮、门票与保护区许可，跟行程一起安排。',
    points: ['所有位置的远近都相对登山口说清楚', '强度不匹配的线路会明确劝退'],
  },
  {
    art: 'shield',
    tag: '5 / 6 · 万一',
    title: '万一出事，位置不用你说',
    desc: '救援锁定把坐标、行程、身体档案和保单一次交接给就近救援力量。',
    points: ['超时未报平安会自动预警', '保险按行程强度配，含救援费用报销'],
  },  {
    art: 'leaf',
    tag: '6 / 6 · 走出去',
    title: '走完，还会留下点东西',
    desc: '同样一条线，除了轨迹还能换成减碳量与资质：路餐与住宿从山区直连，收益留给农户。',
    points: [
      '助农路餐按行程配，平台 0 利润，农户结算价写在页面上',
      '住山里的农家乐房费同样 0 抽成；酒店交通是平台服务费，两种账分开算',
      '走完自动记减碳量，攒够发证书，绿叶值可换路餐或捐公益',
      '中登协等认证可一键预约，取证后头衔公示，资质换带队权限',
    ],
  },

]

const step = ref(0)
let startX = 0

function onTouchStart(e) {
  startX = e.changedTouches[0].clientX
}
function onTouchEnd(e) {
  const dx = e.changedTouches[0].clientX - startX
  if (dx < -40) next()
  else if (dx > 40) step.value = Math.max(0, step.value - 1)
}

function next() {
  if (step.value >= STEPS.length - 1) finish()
  else step.value += 1
}

/** 走完 5 步后进新手指引，给一个「接下来做什么」的落点 */
function finish() {
  setOnboarded()
  emit('done')
  // 首次启动完成后进入新手指引；从教程页重看时也回到指引页
  router.replace('/guide')
}

/** 跳过：只关掉浮层，留在用户原本要看的那一页。
 *  之前和 finish() 共用，导致「跳过教程」会把用户带离当前页 —— 与「教程可跳过」的预期相反。 */
function skip() {
  setOnboarded()
  emit('done')
}
</script>

<style scoped>
.ob {
  position: fixed;
  inset: 0;
  max-width: 480px;
  margin: 0 auto;
  background: var(--bg);
  z-index: 200;
  display: flex;
  flex-direction: column;
  padding: calc(14px + var(--safe-t)) 0 calc(16px + var(--safe-b));
}
.ob-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 18px 6px;
}
.ob-brand {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--accent);
  display: flex;
  align-items: center;
  gap: 6px;
}
.ob-logo {
  width: 22px;
  height: 22px;
  border-radius: 5px;
}
.ob-skip {
  appearance: none;
  border: 0;
  background: transparent;
  font: inherit;
  font-size: 13px;
  color: var(--txt-3);
  padding: 7px 4px;
}

.ob-viewport {
  flex: 1;
  overflow: hidden;
}
.ob-track {
  display: flex;
  height: 100%;
  transition: transform 0.36s cubic-bezier(0.22, 0.9, 0.28, 1);
}
.ob-slide {
  width: 100%;
  flex: none;
  padding: 8px 24px 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.ob-art {
  height: 168px;
  border-radius: var(--r-card);
  overflow: hidden;
  border: 1px solid var(--line);
  margin-bottom: 20px;
}
.ob-tag {
  font-size: 11px;
  letter-spacing: 1px;
  color: var(--accent);
  font-weight: 600;
}
.ob-title {
  font-size: 24px;
  font-weight: 700;
  line-height: 1.35;
  margin: 8px 0 10px;
  letter-spacing: 0.3px;
}
.ob-desc {
  font-size: 14.5px;
  line-height: 1.75;
  color: var(--txt-2);
}
.ob-points {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.ob-p {
  font-size: 13px;
  line-height: 1.6;
  color: var(--txt-3);
  display: flex;
  gap: 8px;
}
.ob-pd {
  color: var(--accent);
  flex: none;
  font-weight: 700;
}

.ob-bot {
  padding: 14px 24px 0;
}
.ob-dots {
  display: flex;
  gap: 7px;
  justify-content: center;
  margin-bottom: 16px;
}
.ob-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--line-strong);
  transition: width 0.25s, background-color 0.25s;
}
.ob-dot.on {
  width: 22px;
  border-radius: 4px;
  background: var(--accent);
}
.ob-go {
  width: 100%;
  padding: 13px 0;
}
.ob-hint {
  text-align: center;
  font-size: 11px;
  color: var(--txt-3);
  margin-top: 10px;
}
</style>
