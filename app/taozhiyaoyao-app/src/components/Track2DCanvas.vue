<template>
  <div class="t2d-wrap" :style="{ height: height + 'px' }">
    <canvas ref="cv" class="t2d-cv"></canvas>
    <div v-if="!hasData" class="t2d-empty"><span class="t2d-empty-t">{{ placeholder }}</span></div>
  </div>
</template>

<script setup>
/**
 * 2D 俯视轨迹图 —— 与 Track3DCanvas 同一套点集（{km, ele, x, y}，x/y 为
 * 相对起点的局部米坐标）的平面投影视图，供 Activity 页 3D/2D 切换。
 *   · 有 x/y：按真实平面形状画（等比缩放进画布）
 *   · 只有 {km, ele} 的旧数据：退化成一条直线，进度点仍可显示
 *   · 颜色按海拔渐变（低→高），当前位置圆点随 progressKm 实时移动
 */
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'

const props = defineProps({
  points: { type: Array, default: () => [] },
  progressKm: { type: Number, default: -1 },
  progressExact: { type: Boolean, default: true },
  theme: { type: String, default: 'light' },
  height: { type: Number, default: 165 },
  placeholder: { type: String, default: '' },
})

const cv = ref(null)
const hasData = ref(false)

let ctx = null
let w = 0
let h = 0
let timer = 0
let ro = null
let tries = 0

const num = (v, d) => (isFinite(Number(v)) ? Number(v) : d)

function init() {
  const el = cv.value
  if (!el) return
  const box = el.parentElement
  const cw = box ? box.clientWidth : 0
  const ch = props.height
  if (!cw || !ch) {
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

/* 进度公里数 → 最近点索引（当前定位显示用） */
function idxAtKm(pts, km) {
  if (!isFinite(km) || km < 0) return -1
  let lo = 0
  let hi = pts.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (num(pts[mid].km, 0) < km) lo = mid + 1
    else hi = mid
  }
  return lo
}

/* 海拔 → 颜色（低绿 → 高橙），无有效海拔时统一主题色 */
function eleColor(ele, minEle, maxEle, dark) {
  if (!isFinite(minEle) || maxEle - minEle < 1) return dark ? '#7FD8A4' : '#2E9E5B'
  const k = Math.max(0, Math.min(1, (ele - minEle) / (maxEle - minEle)))
  const r = Math.round(46 + k * 213)
  const g = Math.round(158 - k * 20)
  const b = Math.round(91 - k * 60)
  return `rgb(${r},${g},${b})`
}

function draw() {
  if (!ctx) return
  const pts = props.points || []
  const ok = pts.length >= 2
  if (ok !== hasData.value) hasData.value = ok
  ctx.clearRect(0, 0, w, h)
  if (!ok) return

  const dark = props.theme === 'dark'
  const withXY = pts.filter((p) => isFinite(Number(p.x)) && isFinite(Number(p.y)))
  /* 平面坐标：有真实 x/y 用之，否则退化为按里程的直线（横向铺满） */
  const useXY = withXY.length >= 2
  const proj = useXY
    ? (p) => ({ x: Number(p.x), y: Number(p.y) })
    : (p) => ({ x: num(p.km, 0) * 1000, y: 0 })

  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity
  pts.forEach((p) => {
    const q = proj(p)
    if (q.x < minX) minX = q.x
    if (q.x > maxX) maxX = q.x
    if (q.y < minY) minY = q.y
    if (q.y > maxY) maxY = q.y
  })
  const spanX = Math.max(1, maxX - minX)
  const spanY = Math.max(1, maxY - minY)
  const pad = 18
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY)
  const ox = (w - spanX * scale) / 2
  const oy = (h - spanY * scale) / 2
  const toPx = (p) => {
    const q = proj(p)
    return { x: ox + (q.x - minX) * scale, y: oy + (maxY - q.y) * scale }
  }

  let minEle = Infinity; let maxEle = -Infinity
  pts.forEach((p) => {
    const e = num(p.ele, NaN)
    if (isFinite(e)) {
      if (e < minEle) minEle = e
      if (e > maxEle) maxEle = e
    }
  })
  const hasEle = isFinite(minEle) && maxEle - minEle >= 1
  const baseColor = dark ? '#7FD8A4' : '#2E9E5B'

  /* 底图网格：四角十字，给俯视图一点空间感 */
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)'
  ctx.lineWidth = 1
  ;[[pad, pad], [w - pad, pad], [pad, h - pad], [w - pad, h - pad]].forEach(([cx, cy]) => {
    ctx.beginPath()
    ctx.moveTo(cx - 4, cy); ctx.lineTo(cx + 4, cy)
    ctx.moveTo(cx, cy - 4); ctx.lineTo(cx, cy + 4)
    ctx.stroke()
  })

  /* 轨迹：分小段上色（海拔渐变），外加一层同路径的浅色描边做衬托 */
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)'
  ctx.lineWidth = 5
  ctx.beginPath()
  pts.forEach((p, i) => {
    const q = toPx(p)
    if (i === 0) ctx.moveTo(q.x, q.y)
    else ctx.lineTo(q.x, q.y)
  })
  ctx.stroke()

  ctx.lineWidth = 2.4
  for (let i = 1; i < pts.length; i++) {
    const a = toPx(pts[i - 1])
    const b = toPx(pts[i])
    ctx.strokeStyle = hasEle
      ? eleColor((num(pts[i - 1].ele, minEle) + num(pts[i].ele, maxEle)) / 2, minEle, maxEle, dark)
      : baseColor
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
  }

  /* 起点（绿）/ 终点（深） */
  const s = toPx(pts[0])
  const e2 = toPx(pts[pts.length - 1])
  ctx.fillStyle = '#3FC970'
  ctx.beginPath(); ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = dark ? '#EAEDEF' : '#25332C'
  ctx.beginPath(); ctx.arc(e2.x, e2.y, 4.5, 0, Math.PI * 2); ctx.fill()

  /* 当前位置（按 progressKm 插值到的最近点） */
  const km = num(props.progressKm, -1)
  if (km >= 0) {
    const i = idxAtKm(pts, km)
    if (i >= 0) {
      const q = toPx(pts[i])
      ctx.fillStyle = props.progressExact === false ? 'rgba(255,90,95,0.75)' : '#FF5A5F'
      ctx.beginPath(); ctx.arc(q.x, q.y, 6, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'
      ctx.lineWidth = 2
      ctx.beginPath(); ctx.arc(q.x, q.y, 6, 0, Math.PI * 2); ctx.stroke()
    }
  }

  /* 角标：海拔范围（有真实高程才报，与微信版口径一致） */
  ctx.font = '10px sans-serif'
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.45)'
  ctx.textAlign = 'right'
  ctx.fillText(
    hasEle ? `${Math.round(minEle)} ~ ${Math.round(maxEle)} m` : `${Math.round(num(pts[pts.length - 1].km, 0) * 10) / 10} km`,
    w - 8,
    h - 8
  )
}

function schedule() {
  if (timer) return
  timer = setTimeout(() => { timer = 0; draw() }, 16)
}

watch(
  () => [props.points, props.progressKm, props.progressExact, props.theme, props.height],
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
})
</script>

<style scoped>
.t2d-wrap {
  position: relative;
  width: 100%;
  overflow: hidden;
}
.t2d-cv {
  display: block;
  width: 100%;
  height: 100%;
}
.t2d-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 20px;
}
.t2d-empty-t {
  font-size: 11.5px;
  line-height: 1.6;
  text-align: center;
  color: var(--txt-3);
}
</style>
