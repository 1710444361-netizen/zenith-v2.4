<template>
  <div class="ele">
    <div class="ele-head">
      <span class="ele-title">海拔剖面</span>
      <!-- 没有真实高程数据时不报标高范围：那时点集的 ele 是调用方填的「起点海拔」，
           报出来会像一个测量值（例如全程「500 – 500 m」），而实际是「没测到」 -->
      <span v-if="geom && !noEle" class="ele-range">{{ geom.minEle }} – {{ geom.maxEle }} m</span>
      <span class="ele-axis">
        <span class="ax" :class="{ on: axis === 'dist' }" @click="axis = 'dist'">距离</span>
        <span v-if="hasTime" class="ax" :class="{ on: axis === 'time' }" @click="axis = 'time'">时间</span>
      </span>
    </div>

    <!--
      画布按 1000×100 的内部坐标画，再由 preserveAspectRatio="none" 拉满宽度：
      这样折线严格贴满，不受容器宽高比影响。代价是横向会被拉伸 ——
      所以文字和圆点都放在 SVG 外面用 HTML 定位，避免被拉变形；
      描边一律加 vector-effect="non-scaling-stroke" 保住线宽。
    -->
    <div
      ref="box"
      class="plot"
      :class="{ live: geom }"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    >
      <svg v-if="geom" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient :id="gid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style="stop-color: var(--accent); stop-opacity: 0.42" />
            <stop offset="1" style="stop-color: var(--accent); stop-opacity: 0.03" />
          </linearGradient>
        </defs>
        <path :d="geom.area" :fill="`url(#${gid})`" stroke="none" />
        <path
          :d="geom.line"
          fill="none"
          style="stroke: var(--accent)"
          stroke-width="1.6"
          stroke-linejoin="round"
          vector-effect="non-scaling-stroke"
        />
        <!-- 横向刻度线标的是海拔，没有高程数据时它们只是把唯一那个填充值画了几遍，全部撤掉 -->
        <line
          v-for="(y, i) in noEle ? [] : geom.gridY"
          :key="i"
          class="grid"
          x1="0"
          :y1="y"
          x2="1000"
          :y2="y"
        />
        <line
          v-if="progress > 0"
          class="prog"
          :x1="progress * 1000"
          y1="0"
          :x2="progress * 1000"
          y2="100"
        />
      </svg>
      <span v-if="!geom" class="empty">暂无轨迹</span>
      <span v-if="dot" class="dot" :style="{ left: dot.left + '%', top: dot.top + '%' }" />
    </div>

    <div v-if="geom" class="ele-foot">
      <span>0</span>
      <span>{{ midLabel }}</span>
      <span>{{ endLabel }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'

const props = defineProps({
  /** [{ d: 累计里程(米), e: 海拔(米), t: 时间戳(ms) }] */
  points: { type: Array, default: () => [] },
  /** 0~1 的进度，由播放/拖动驱动 */
  progress: { type: Number, default: 0 },
  /**
   * 这条轨迹没有真实高程数据。
   * 此时点集里的 e 是调用方为了画得出来而填的「起点海拔」，
   * 不是测量值 —— 标高范围与海拔刻度线都要撤掉，否则剖面会变成一句假话。
   * 折线本身留着：这个组件同时兼作进度条，撤掉就没法拖动定位了。
   */
  noEle: { type: Boolean, default: false },
})
const emit = defineEmits(['seek'])

const W = 1000
const H = 100
const PAD = 13 // 上下留白（内部坐标），让折线不贴边

const box = ref(null)
const axis = ref('dist')

// 渐变 id 必须全局唯一，否则同一页出现两个剖面时会互相抢定义
let seq = 0
const gid = `eleGrad${++seq}`

const hasTime = computed(() => {
  const p = props.points
  return p.length > 1 && p[p.length - 1].t > 0 && p[0].t > 0 && p[p.length - 1].t > p[0].t
})

// 导入的 GPX 常常没有 <time>：此时「时间」轴无意义，强行留在该轴会画出平线
watch(hasTime, (ok) => {
  if (!ok) axis.value = 'dist'
})

const geom = computed(() => {
  const pts = props.points
  if (pts.length < 2) return null

  let minEle = Infinity
  let maxEle = -Infinity
  for (const p of pts) {
    if (p.e < minEle) minEle = p.e
    if (p.e > maxEle) maxEle = p.e
  }
  const eSpan = maxEle - minEle || 1

  const useTime = axis.value === 'time' && hasTime.value
  // 轴上的量：里程取累计米数，时间取相对首点的毫秒数
  const coord = (p) => (useTime ? p.t - pts[0].t : p.d)
  const span = coord(pts[pts.length - 1])

  const xOf = (p) => (span > 0 ? (coord(p) / span) * W : 0)
  const yOf = (e) => PAD + (1 - (e - minEle) / eSpan) * (H - PAD * 2)

  let line = ''
  let area = ''
  for (let i = 0; i < pts.length; i++) {
    const x = xOf(pts[i]).toFixed(1)
    const y = yOf(pts[i].e).toFixed(1)
    line += `${i ? 'L' : 'M'}${x} ${y}`
    area += `${i ? 'L' : 'M'}${x} ${y}`
  }
  area += `L${W} ${H}L0 ${H}Z`

  // 横向参考线放在「整百米」的海拔上，比贴着最高/最低点更有刻度感
  const step = niceStep(eSpan, 3)
  const gridY = []
  for (let v = Math.ceil(minEle / step) * step; v <= maxEle; v += step) {
    gridY.push(Number(yOf(v).toFixed(1)))
  }

  return {
    line,
    area,
    gridY,
    minEle: Math.round(minEle),
    maxEle: Math.round(maxEle),
    // 原始值留给圆点用，避免它自己再扫一遍数组 —— 两处各算一遍迟早会分叉
    minEleRaw: minEle,
    maxEleRaw: maxEle,
    span,
    useTime,
  }
})

// 取一个「好看」的刻度间隔：1/2/2.5/5/10 × 10^n 里第一个 >= 理想值的
function niceStep(span, count) {
  const raw = span / count
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const mult = [1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) || 10
  return mult * mag
}

// 播放时进度每帧都在变，这里跟着算圆点位置；线性扫描 660 点可忽略不计
const dot = computed(() => {
  const g = geom.value
  if (!g) return null
  const pts = props.points
  const coord = (p) => (g.useTime ? p.t - pts[0].t : p.d)
  const target = props.progress * g.span

  let i = 0
  while (i < pts.length - 2 && coord(pts[i + 1]) < target) i++
  const c0 = coord(pts[i])
  const c1 = coord(pts[i + 1])
  const k = c1 > c0 ? (target - c0) / (c1 - c0) : 0
  const e = pts[i].e + (pts[i + 1].e - pts[i].e) * Math.min(1, Math.max(0, k))

  const eSpan = g.maxEleRaw - g.minEleRaw || 1
  const y = PAD + (1 - (e - g.minEleRaw) / eSpan) * (H - PAD * 2)
  return { left: props.progress * 100, top: y }
})

const midLabel = computed(() => {
  const g = geom.value
  if (!g) return ''
  const half = g.span / 2
  return g.useTime ? fmtDur(half) : `${(g.span / 2 / 1000).toFixed(1)} km`
})
const endLabel = computed(() => {
  const g = geom.value
  if (!g) return ''
  return g.useTime ? fmtDur(g.span) : `${(g.span / 1000).toFixed(1)} km`
})

function fmtDur(ms) {
  const m = Math.round(ms / 60000)
  const h = Math.floor(m / 60)
  return h > 0 ? `${h} 小时 ${m % 60} 分` : `${m} 分`
}

// —— 拖动预览位置 ——
let dragging = false
const ratioOf = (e) => {
  const r = box.value.getBoundingClientRect()
  const u = (e.clientX - r.left) / (r.width || 1)
  return Math.min(1, Math.max(0, u))
}
function onDown(e) {
  if (!geom.value) return
  dragging = true
  emit('seek', ratioOf(e))
  // 捕获指针，让手指滑出图表范围后仍能继续拖。
  // 必须放在 emit 之后：捕获在指针 id 不合法时会抛错，而它若先抛，
  // 这次点击的定位就会被整个吞掉 —— 点一下却没反应是最难查的那种坏。
  try {
    box.value.setPointerCapture(e.pointerId)
  } catch (_) {}
}
function onMove(e) {
  if (dragging) emit('seek', ratioOf(e))
}
function onUp(e) {
  if (!dragging) return
  dragging = false
  try {
    box.value.releasePointerCapture(e.pointerId)
  } catch (_) {}
}
</script>

<style scoped>
.ele {
  margin-bottom: 12px;
}
.ele-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.ele-title {
  font-size: 12px;
  color: var(--txt-2);
}
.ele-range {
  font-size: 11px;
  color: var(--txt-3);
}
.ele-axis {
  margin-left: auto;
  display: flex;
  gap: 6px;
}
.ax {
  font-size: 11px;
  line-height: 1;
  padding: 4px 9px;
  border-radius: 999px;
  border: 1px solid var(--line);
  color: var(--txt-3);
}
.ax.on {
  border-color: var(--accent);
  color: var(--accent);
}
.plot {
  position: relative;
  height: 78px;
  border-radius: 10px;
  background: var(--bg-2);
  border: 1px solid var(--line);
  overflow: hidden;
}
/* 只在有数据时接管手势，否则空态会把页面的滚动一起吃掉 */
.plot.live {
  touch-action: none;
}
.plot svg {
  display: block;
  width: 100%;
  height: 100%;
}
.grid {
  stroke: var(--line);
  stroke-width: 1;
  stroke-dasharray: 3 4;
  vector-effect: non-scaling-stroke;
}
.prog {
  stroke: var(--txt-2);
  stroke-width: 1;
  stroke-dasharray: 2 3;
  vector-effect: non-scaling-stroke;
}
.dot {
  position: absolute;
  width: 9px;
  height: 9px;
  margin: -4.5px 0 0 -4.5px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 0 2px var(--bg-2);
  pointer-events: none;
}
.empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--txt-3);
}
.ele-foot {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
  font-size: 11px;
  color: var(--txt-3);
}
</style>
