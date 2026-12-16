<template>
  <div class="t3d-wrap" :style="{ height: height + 'px' }">
    <canvas ref="cv" class="t3d-cv"></canvas>
    <div v-if="!hasData" class="t3d-empty"><span class="t3d-empty-t">{{ placeholder }}</span></div>
  </div>
</template>

<script setup>
/**
 * 立体轨迹图容器 —— 微信版 components/track3d 的等价实现。
 * 画布内容完全交给 utils/track3d.js（build + draw），本组件只负责：
 *   · 取容器尺寸、按 DPR 放大画布、拿到 2d context
 *   · 点集 / 尺寸变化才重建几何，只改 progressKm 时仅重绘
 *   · 16ms 防抖 —— 里程输入框逐字符触发，不防抖会连打十几帧
 */
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import T from '../utils/track3d.js'

const props = defineProps({
  points: { type: Array, default: () => [] },
  progressKm: { type: Number, default: -1 },
  progressExact: { type: Boolean, default: true },
  theme: { type: String, default: 'light' },
  height: { type: Number, default: 165 },
  showPeak: { type: Boolean, default: true },
  showCurrent: { type: Boolean, default: true },
  placeholder: { type: String, default: '' },
})

const cv = ref(null)
const hasData = ref(false)
const T3 = T && T.default && T.default.build ? T.default : T

let ctx = null
let w = 0
let h = 0
let model = null
let sigCache = ''
let timer = 0
let ro = null
let tries = 0

function init() {
  const el = cv.value
  if (!el) return
  const box = el.parentElement
  const cw = box ? box.clientWidth : 0
  const ch = props.height
  if (!cw || !ch) {
    // 首帧可能还没量到尺寸，重试几次；仍失败就安静放弃（不阻塞页面）
    if (tries++ <= 4) setTimeout(init, 60)
    return
  }
  const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 2))
  w = cw
  h = ch
  el.width = Math.round(cw * dpr)
  el.height = Math.round(ch * dpr)
  el.style.width = cw + 'px'
  el.style.height = ch + 'px'
  ctx = el.getContext('2d')
  ctx.scale(dpr, dpr)
  draw()
}

function sig(pts) {
  const n = pts.length
  const a = pts[0] || {}
  const z = pts[n - 1] || {}
  return [n, w, h, Number(a.km) || 0, Number(z.km) || 0, Number(z.x) || 0, Number(z.y) || 0, Number(z.ele) || 0].join('|')
}

function draw() {
  if (!ctx) return
  const pts = props.points || []
  const ok = pts.length >= 2
  if (ok !== hasData.value) hasData.value = ok
  if (!ok) {
    ctx.clearRect(0, 0, w, h)
    model = null
    sigCache = ''
    return
  }
  const s = sig(pts)
  if (!model || sigCache !== s) {
    model = T3.build(pts, w, h, {})
    sigCache = s
  }
  if (!model) return
  const km = Number(props.progressKm)
  T3.draw(ctx, model, isFinite(km) && km >= 0 ? km : null, {
    theme: props.theme === 'dark' ? 'dark' : 'light',
    showPeak: props.showPeak !== false,
    showCurrent: props.showCurrent !== false,
    exact: props.progressExact !== false,
  })
}

function schedule() {
  if (timer) return
  timer = setTimeout(() => {
    timer = 0
    draw()
  }, 16)
}

watch(
  () => [props.points, props.progressKm, props.progressExact, props.theme, props.showPeak, props.showCurrent, props.height],
  () => nextTick(schedule),
  { deep: false }
)

onMounted(() => {
  nextTick(init)
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => {
      const el = cv.value
      if (!el || !el.parentElement) return
      if (Math.abs(el.parentElement.clientWidth - w) > 1) init()
    })
    if (cv.value && cv.value.parentElement) ro.observe(cv.value.parentElement)
  }
})

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
  if (ro) ro.disconnect()
  ctx = null
  model = null
})
</script>

<style scoped>
.t3d-wrap {
  position: relative;
  width: 100%;
  overflow: hidden;
}
.t3d-cv {
  display: block;
  width: 100%;
  height: 100%;
}
.t3d-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 20px;
}
.t3d-empty-t {
  font-size: 11.5px;
  line-height: 1.6;
  text-align: center;
  color: var(--txt-3);
}
</style>
