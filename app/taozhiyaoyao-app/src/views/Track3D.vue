<template>
  <div class="page no-tab" style="padding: 0">
    <div class="stage">
      <!-- 全屏画布页没有页头，返回入口浮在画布左上角，否则在 App 里会变成死路 -->
      <div class="backbtn" @click="back">‹ 返回</div>
      <canvas ref="cv"></canvas>
      <div class="hud">
        <div class="hud-row">
          <span><b>{{ hasEle ? tip.ele : '—' }}</b> m 当前海拔</span>
          <span><b>{{ stats.distanceKm }}</b> km</span>
          <span><b>{{ hasEle ? stats.ascentM : '—' }}</b> m 爬升</span>
        </div>
      </div>
      <!-- 从「进行中」带着实时轨迹进来时标一下来源与实时里程；
           否则用户看到的是一张不知道属于谁的图 -->
      <div v-if="liveBadge" class="livebadge">
        <span class="lb-dot"></span>
        <span class="lb-t">{{ liveBadge }}</span>
      </div>
    </div>

    <div class="panel">
      <!-- 剖面图同时兼作进度条：拖动它就能定位到任意里程，比原来那条细线多了
           「爬升在哪一段」这个信息 —— 细线只能看出来「走了多少」，看不出地形。
           没有高程数据时也照常挂着（否则连拖动定位都一起没了），只是另外说明一句：
           那条贴底的直线是「没有数据」，不是「一路上都是平的」。 -->
      <ElevationProfile
        :points="profilePts"
        :progress="progress"
        :no-ele="!hasEle"
        @seek="onSeek"
      />
      <div v-if="!hasEle" class="tiny noele">
        这条轨迹没有高程数据（定位未返回海拔，行程里也没填），所以剖面是一条直线 ——
        它代表「没有数据」，不是「一路都是平的」。里程与当前位置不受影响。
      </div>

      <!-- 定位：把手机当前位置标到轨迹上。找不到轨迹点时照实说「离轨迹还有多远」，
           而不是硬拉一个最近点上去 —— 后者会让人以为「我就在路线上」。
           但计划轨迹那版的经纬度是反投影出来的（见 geo.planeToScene），对不上真实地点，
           所以这种情况下点击只会得到一句解释，不做匹配。 -->
      <div class="ctrls" style="margin-top: 12px">
        <span
          class="c-btn"
          :class="{ primary: !locateDisabled, off: locateDisabled }"
          @click="locateMe"
          >{{ locating ? '定位中…' : '定位到我的位置' }}</span
        >
        <span v-if="locateState" class="c-btn" :class="{ on: locateOk }">{{ locateState }}</span>
        <span v-if="locateState" class="c-btn" @click="clearLocate">清除定位</span>
      </div>

      <!-- 实时轨迹说明卡：只在 ?live=1 交接进来时出现 -->
      <div v-if="liveInfo" class="card tinfo">
        <div class="kv"><span>来源</span><span>{{ liveInfo.title || '进行中的行程' }}</span></div>
        <div class="kv"><span>轨迹点</span><span>{{ liveInfo.points.length }} 个（{{ liveInfo.srcLabel }}）</span></div>
        <div class="kv">
          <span>实时里程</span><span>{{ fmtKm(liveInfo.km) }} km / {{ fmtKm(stats.distanceKmRaw) }} km</span>
        </div>
        <div class="tiny src">
          <template v-if="liveInfo.srcKind === 'gps'">
            这条轨迹来自「进行中」页的定位记录：手机每隔一两秒上报一个点，
            精度差、位移小于 6 米、或速度明显跳变的点已经丢弃，里程只累加剩下的真位移。
            手机上记的里程会比纸面里程略短 —— GPS 走的是折线，弯道被切掉了一角。
          </template>
          <template v-else>
            这条轨迹是行程的计划 / 导入轨迹，不是手机定位实录 —— 这条行程还没开过定位，
            所以图上的「当前位置」只是按已填里程在计划线路上推算的位置。
            在「进行中」页开启定位后，这里会换成 GPS 实测轨迹。
          </template>
        </div>
        <div class="tiny src">
          {{
            liveInfo.srcKind === 'gps'
              ? '回到「进行中」页继续计时，这里的里程会随定位一起往前推。'
              : '这张图的方向与形状是对的，只是不对应地球上某个真实位置。'
          }}
        </div>
      </div>

      <!-- 真实轨迹库：tracks.js 里的 GPX 记录，切换即重新生成幕帘 -->
      <div class="sect">
        <span class="st">真实轨迹库</span>
        <span class="sa">{{ TRACK_LIBRARY.length }} 条 · 共 {{ totalPts }} 个采样点</span>
      </div>
      <div class="chiprow" style="margin-bottom: 12px">
        <span
          v-for="t in TRACK_LIBRARY"
          :key="t.id"
          class="c"
          :class="{ on: cur && cur.id === t.id }"
          @click="openTrack(t.id)"
        >{{ t.name }}</span>
      </div>

      <!-- 记录元数据来自原始 GPX 统计，和画布实时重算的数值互为印证 -->
      <div v-if="cur" class="card tinfo">
        <div class="kv"><span>记录日期</span><span>{{ cur.date }}</span></div>
        <div class="kv"><span>里程</span><span>{{ cur.totalKm }} km</span></div>
        <div class="kv"><span>累计爬升 / 下降</span><span>{{ cur.ascent }} / {{ cur.descent }} m</span></div>
        <div class="kv"><span>海拔区间</span><span>{{ cur.minEle }} – {{ cur.maxEle }} m</span></div>
        <div class="kv"><span>采样点</span><span>{{ cur.points.length }} 个（已抽稀）</span></div>
        <div class="tiny src">
          上表为原始 GPX 文件的统计值；画布按抽稀后的点实时重算，本次差值为
          里程 {{ stats.distanceKm }} km（{{ deltaKm }}）、爬升 {{ stats.ascentM }} m（{{ deltaAsc }}）。
          抽稀把弯道拉直，里程因而偏低；爬升的偏差方向随地形而定，
          不做换算，两个数都留着对照。
        </div>
        <div v-if="cur.source" class="tiny src">原始文件 {{ cur.source }}</div>
      </div>

      <div class="ctrls">
        <span class="c-btn primary" @click="toggle">{{ playing ? '暂停' : '播放' }}</span>
        <span class="c-btn" @click="reset">重置</span>
        <span class="c-btn" :class="{ on: speed === 0.5 }" @click="setSpeed(0.5)">0.5×</span>
        <span class="c-btn" :class="{ on: speed === 1 }" @click="setSpeed(1)">1×</span>
        <span class="c-btn" :class="{ on: speed === 2 }" @click="setSpeed(2)">2×</span>
        <span class="c-btn" :class="{ on: mode === 'elevation' }" @click="setMode('elevation')">海拔</span>
        <span class="c-btn" :class="{ on: mode === 'speed' }" @click="setMode('speed')">速度</span>
      </div>

      <div class="ctrls" style="margin-top: 8px">
        <span class="c-btn" @click="demo">生成示例轨迹</span>
        <span class="c-btn" @click="pick">导入 GPX</span>
        <span class="c-btn" @click="free">自由浏览</span>
      </div>

      <p class="tiny" style="margin-top: 12px; line-height: 1.7">
        立体幕帘 = 管道 + 垂帘 + 地面投影 + 竖线四层叠加。生长不重建几何：
        管道按截面推进，垂帘按顶点截断，所以长轨迹也能流畅播放。拖动可旋转视角。
      </p>
      <input ref="file" type="file" accept=".gpx" style="display: none" @change="onFile" />
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Track3DScene from '../three/track3d.js'
import ElevationProfile from '../components/ElevationProfile.vue'
import * as GEO from '../utils/geo.js'
// 真实 GPX 轨迹库。之前这个页面加载的是 demoTrack() 现场生成的假环线，
// 而 tracks.js 里 660 个真实轨迹点（五台山 / 济源骑行）从没被任何地方引用过。
import { TRACK_LIBRARY } from '../data/tracks.js'

/** 「进行中」页把当前轨迹交接过来时用的键（Activity.vue 里同名同值） */
const LIVE_KEY = 'tzyy:track3d_live'

const route = useRoute()
const router = useRouter()
// 直接进本页时 history 里没有上一跳，router.back() 会退出应用，所以兜底回轨迹社区
const back = () => (window.history.length > 1 ? router.back() : router.push('/track'))

const cv = ref(null)
const file = ref(null)
let scene = null
const progress = ref(0)
const playing = ref(false)
const speed = ref(1)
const mode = ref('elevation')
const tip = reactive({ ele: 0, idx: 0 })
const stats = reactive({ points: 0, distanceKm: '0.0', distanceKmRaw: 0, ascentM: 0, descentM: 0 })

/**
 * 里程的显示口径：1 km 以下给两位小数，否则一位。
 * HUD 那个「共 N km」用一位小数是合适的（真实轨迹都是几公里到几十公里），
 * 但「已走 0.25 / 共 0.2」并排出现时看着像 bug —— 其实是 0.2498 被 toFixed(1) 成了 0.2。
 * 短距离下多给一位就不会出现「已走的比总共还多」这种错觉。
 */
const fmtKm = (n) => {
  const v = Number(n) || 0
  return v < 1 ? v.toFixed(2) : v.toFixed(1)
}
/**
 * 这条轨迹到底有没有真实高程数据。
 * 没有的时候几何上必须给一个数（否则画不出幕帘），但**界面上不能把它当测量值报出来** ——
 * 「0 m 当前海拔」会让人以为自己在海平面，而实际情况是「这次定位没返回海拔」。
 * 实测：模拟器 `adb emu geo fix` 只给经纬度，GeolocationPosition.altitude 是 null，
 * 于是整条轨迹被 baseEle=0 填平，剖面也变成一条贴着底的直线。
 */
const hasEle = ref(true)
// 当前载入的真实轨迹记录（有元数据可展示），导入 GPX 时置空
const cur = ref(null)
// 剖面图数据。场景里的 points 带着场景坐标，这里只留剖面要用的三个量；
// 而且必须是普通数组 —— scene.points 挂在普通对象上，拿不到 Vue 的响应式。
const profilePts = ref([])
// 原始经纬度点集。WebGL 场景里的点只有场景坐标，没有经纬度，
// 而「定位到我的位置」要在经纬度上比较距离，所以在这里单独留一份。
const curPoints = ref([])
// 从「进行中」交接进来的实时轨迹信息（?live=1）
const liveInfo = ref(null)
const liveBadge = computed(() => {
  const l = liveInfo.value
  if (!l) return ''
  return `${l.title || '进行中'} · 已走 ${l.km} km`
})

/** 只有「手机定位实录」才有真实经纬度可比对；计划轨迹那版的经纬度是造出来的 */
const locateDisabled = computed(() => !!liveInfo.value && liveInfo.value.srcKind === 'plan')

/* 定位状态：把手机当前位置标到轨迹上 */
const locating = ref(false)
const locateState = ref('')
const locateOk = ref(false)

// 轨迹库里的时间字段叫 t，场景要的是 time，在这里统一转换
const toScene = (rec) => rec.points.map((p) => ({ lon: p.lon, lat: p.lat, ele: p.ele, time: p.t }))

// 轨迹库里所有记录的采样点总和，用于 page 上「共 N 个采样点」的说明
const totalPts = computed(() => TRACK_LIBRARY.reduce((n, t) => n + t.points.length, 0))

// 重算值相对原始 GPX 统计的偏差。刻意只报「本次实际差多少」，不写「一定偏高/偏低」——
// 实测两条轨迹方向相反（五台山爬升偏低 3.9%，济源偏高 10.1%），那是地形决定的，
// 任何固定方向的断言都会在其中一条上变成假话。
function signedPct(now, base) {
  if (!base) return '—'
  const p = ((now - base) / base) * 100
  return `${p >= 0 ? '+' : '−'}${Math.abs(p).toFixed(1)}%`
}
const deltaKm = computed(() =>
  cur.value ? signedPct(parseFloat(stats.distanceKm), cur.value.totalKm) : '—'
)
const deltaAsc = computed(() =>
  cur.value ? signedPct(stats.ascentM, cur.value.ascent) : '—'
)

function openTrack(id) {
  const rec = TRACK_LIBRARY.find((t) => t.id === id) || TRACK_LIBRARY[0]
  if (!rec) return
  cur.value = rec
  liveInfo.value = null // 从实时轨迹切到轨迹库，实时状态条必须撤掉
  load(toScene(rec))
}

function demoTrack() {
  // 模拟一段山脊环线：两个高程峰 + 缓下撤
  const pts = []
  const n = 220
  const t0 = Date.now() - 6 * 3600 * 1000
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const r = 0.012 + 0.004 * Math.sin(a * 3)
    const lon = 115.42 + Math.cos(a) * r
    const lat = 39.12 + Math.sin(a) * r * 0.8
    const ele = 1200 + 700 * Math.pow(Math.sin(a * 1.5), 2) + 120 * Math.sin(a * 7)
    pts.push({ lon, lat, ele, time: t0 + i * 95000 })
  }
  return pts
}

onMounted(() => {
  scene = new Track3DScene(cv.value)
  scene.onTip = (idx, p) => {
    tip.idx = idx
    tip.ele = Math.round(p.ele)
  }
  // 交接进来的实时轨迹优先：从「进行中」点「全屏立体轨迹」进来时带 ?live=1
  if (!openLive()) {
    // 默认进真实轨迹；从轨迹社区点进来时带 ?id=xxx，直接拉起「导入 GPX」时带 ?import=1
    openTrack(route.query.id)
  }
  if (route.query.import) setTimeout(() => pick(), 300)
})

/**
 * 读「进行中」页交接过来的轨迹。
 * 用 localStorage 而不是 query：轨迹动辄几百个点，塞进 hash 会超长且难调试。
 * 读不到（用户直接手敲地址）时返回 false，页面照常走默认轨迹库，不白屏。
 */
function openLive() {
  if (!route.query.live) return false
  let p = null
  try {
    p = JSON.parse(localStorage.getItem(LIVE_KEY) || 'null')
  } catch (e) {
    p = null
  }
  if (!p || !Array.isArray(p.points) || p.points.length < 2) {
    wx.showToast({ title: '还没有可看的实时轨迹，先在「进行中」开启定位', icon: 'none', duration: 2600 })
    return false
  }
  cur.value = null
  liveInfo.value = {
    title: String(p.title || '进行中的行程'),
    srcLabel: p.srcLabel || '定位记录',
    // 老版本写进来的载荷没有 srcKind，按 srcLabel 的中文兜一次底；
    // 读不出来就当作定位实录（那是默认主路径）
    srcKind:
      p.srcKind ||
      (String(p.srcLabel || '').indexOf('行程轨迹') === 0 ? 'plan' : 'gps'),
    km: p.km != null ? p.km : 0,
    points: p.points,
  }
  load(p.points, p.hasEle !== false)
  // 入场不停在全轨迹，而是停在「现在走到哪」——这是从进行中点进来时唯一想知道的事
  const total = scene ? scene.stats().distanceKm : 0
  if (p.km > 0 && total > 0) {
    const u = Math.max(0, Math.min(1, p.km / total))
    scene.setProgress(u)
    progress.value = u
  }
  return true
}

/**
 * 主题换了要重取网格颜色。
 * 网格/投影/竖线的色值是「建场景那一刻按当时主题算出来的」，换主题不重取就会出现
 * 「白底配深色格子」。ME 页换主题后返回本页，若组件被复用则 onMounted 不重跑，
 * 所以只能监听 <html> 上的属性变化。
 * 同时盯 data-theme 与 style：自选主题是把推导出的 CSS 变量写成 html 行内样式，
 * 明暗不翻的时候 data-theme 根本不变（theme.js applyTheme 的两条分支）。
 */
let themeObs = null
if (typeof MutationObserver !== 'undefined') {
  themeObs = new MutationObserver(() => {
    // 延到下一帧再读：属性刚改完时 getComputedStyle 有可能还是旧值
    requestAnimationFrame(() => scene && scene.refreshTheme())
  })
  themeObs.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'style'],
  })
}

onUnmounted(() => {
  if (themeObs) themeObs.disconnect()
  if (scene) scene.destroy()
})

// 同一条路由内只换 query 时 Vue 会复用组件，onMounted 不再执行 —— 缺这个监听会出现
// 「地址是济源、画布和元数据还是五台山」的错位。当前 UI 入口都是跨路由进本页，
// 触发不到，但深链/返回/以后加的相关推荐都会踩上。
watch(() => route.query.id, (id) => openTrack(id))

/**
 * @param {Array} points  {lon, lat, ele, time}
 * @param {boolean} [withEle] 轨迹是否带真实高程。缺省 true（轨迹库/示例/GPX 都有）。
 *   只有「手机定位实录」可能没有 —— 那时不传会把 baseEle 填出来的 0 当真实海拔显示。
 */
function load(points, withEle) {
  if (!scene) return
  hasEle.value = withEle !== false
  curPoints.value = points || []
  scene.setTrack(points)
  const s = scene.stats()
  stats.points = s.points
  stats.distanceKm = s.distanceKm.toFixed(1)
  stats.distanceKmRaw = s.distanceKm
  stats.ascentM = s.ascentM
  stats.descentM = s.descentM
  progress.value = 1 // 入场画全轨迹
  playing.value = false
  // 剖面数据在场景算完累计里程之后取，保证和 HUD 的里程同源
  profilePts.value = (scene.points || []).map((p) => ({ d: p.dist, e: p.ele, t: p.time }))
  // 换了一条轨迹，上一次的定位结论就失效了
  clearLocate()
}

/* ================= 定位到我的位置 ================= */
/**
 * 取一次手机当前坐标，找出轨迹上离它最近的点，把光标推过去。
 * 刻意不做「把坐标投影到线上」的地图匹配：
 * 那样无论人在哪都会给出一个路上的点，看着永远「在轨迹上」，
 * 反而丢掉了「我到底偏了多远」这个最该知道的信息。
 */
async function locateMe() {
  if (locating.value) return
  // 计划轨迹的经纬度是「按形状反投影」出来的，不对应地球上任何真实地点，
  // 拿手机实测位置去比最近点只会得到一个毫无意义的大数字 —— 直接说清楚，不装作能定位
  if (locateDisabled.value) {
    wx.showToast({
      title: '这条是计划轨迹，没有真实经纬度可比对。先在「进行中」开启定位',
      icon: 'none',
      duration: 3000,
    })
    return
  }
  if (!curPoints.value.length) {
    wx.showToast({ title: '先载入一条轨迹再定位', icon: 'none' })
    return
  }
  locating.value = true
  locateState.value = '定位中…'
  locateOk.value = false
  try {
    const pos = await GEO.getPosition()
    const hit = GEO.nearestIndex(curPoints.value, pos.latitude, pos.longitude)
    if (!hit) throw new Error('轨迹上没有可比对的点')
    const n = curPoints.value.length
    const u = n > 1 ? hit.index / (n - 1) : 0
    scene.setProgress(u)
    progress.value = u
    const d = Math.round(hit.distanceM)
    locateOk.value = d <= 30
    locateState.value = d <= 30 ? '已在轨迹上' : `距轨迹 ${d} m`
    wx.showToast({
      title: d <= 30 ? '已定位到轨迹上的位置' : `已定位 · 离轨迹 ${d} m`,
      icon: 'none',
      duration: 2400,
    })
  } catch (e) {
    locateState.value = GEO.locErrorText(e)
    wx.showToast({ title: locateState.value, icon: 'none', duration: 2800 })
  } finally {
    locating.value = false
  }
}

function clearLocate() {
  locateState.value = ''
  locateOk.value = false
}

const toggle = () => {
  if (!scene) return
  scene.toggle()
  playing.value = scene.playing
  sync()
}
const reset = () => {
  scene && scene.reset()
  progress.value = 0
  playing.value = false
}
const setSpeed = (x) => {
  speed.value = x
  scene && scene.setSpeed(x)
}
const setMode = (m) => {
  mode.value = m
  scene && scene.setMode(m)
}
// 现场生成的示例轨迹。留着是为了对比「模拟数据 vs 真实记录」，不是默认数据
const demo = () => {
  cur.value = null
  liveInfo.value = null
  load(demoTrack())
}
const pick = () => file.value && file.value.click()
const free = () => {
  if (!scene) return
  scene.following = false
  wx.showToast({ title: '已交还视角控制', icon: 'none' })
}

function sync() {
  if (!scene) return
  const tick = () => {
    progress.value = scene.progress
    if (scene.playing) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

// 剖面图直接给 0~1 的比例，不用再自己量元素宽度
function onSeek(u) {
  if (!scene) return
  scene.setProgress(u)
  progress.value = scene.progress
}

function onFile(e) {
  const f = e.target.files[0]
  if (!f) return
  const reader = new FileReader()
  reader.onload = () => {
    const pts = parseGpx(String(reader.result))
    if (!pts.length) {
      wx.showToast({ title: '未解析到轨迹点', icon: 'none' })
      return
    }
    load(pts)
    cur.value = null
    liveInfo.value = null
    wx.showToast({ title: `已载入 ${pts.length} 个点` })
  }
  reader.readAsText(f)
}

function parseGpx(xml) {
  const pts = []
  const re = /<trkpt[^>]*lat="([-\d.]+)"[^>]*lon="([-\d.]+)"[^>]*>([\s\S]*?)<\/trkpt>/g
  let m
  while ((m = re.exec(xml))) {
    const lat = parseFloat(m[1])
    const lon = parseFloat(m[2])
    const em = /<ele>([-\d.]+)<\/ele>/.exec(m[3])
    const tm = /<time>([^<]+)<\/time>/.exec(m[3])
    pts.push({
      lat,
      lon,
      ele: em ? parseFloat(em[1]) : 0,
      time: tm ? Date.parse(tm[1]) : 0,
    })
  }
  return pts
}
</script>

<style scoped>
.stage {
  position: relative;
  width: 100%;
  height: 58vh;
  background: var(--bg-2);
}
/* 浮在画布上的返回入口：画布是深色的，所以用卡片色底 + 描边保证在任何主题下都看得清 */
.backbtn {
  position: absolute;
  top: calc(10px + var(--safe-t));
  left: 12px;
  z-index: 5;
  font-size: 13px;
  line-height: 1;
  padding: 8px 13px;
  border-radius: 999px;
  background: var(--card);
  border: 1px solid var(--line);
  color: var(--txt-1);
}
canvas {
  width: 100%;
  height: 100%;
  display: block;
}
.hud {
  position: absolute;
  left: 12px;
  right: 12px;
  /* 让开左上角的返回按钮：按钮 top 10px + 高约 29px，这里从 48px 起 */
  top: calc(48px + var(--safe-t));
}
.hud-row {
  display: flex;
  gap: 14px;
  font-size: 12px;
  color: var(--txt-2);
}
.hud-row b {
  color: var(--txt-1);
  font-size: 15px;
  margin-right: 2px;
}
/* 实时轨迹标记：浮在画布左下角。用卡片底 + 描边，任何主题下都压得住 */
.livebadge {
  position: absolute;
  left: 12px;
  bottom: 12px;
  z-index: 5;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  border-radius: 999px;
  background: var(--card);
  border: 1px solid var(--line);
  font-size: 12px;
  color: var(--txt-1);
  max-width: calc(100% - 24px);
}
.lb-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #22c55e;
  flex: none;
}
.lb-t {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.panel {
  padding: 14px 14px calc(20px + var(--safe-b));
}
/* 轨迹元数据卡：行样式用全局 .kv，这里只管卡片自身间距与来源脚注 */
.tinfo {
  margin-bottom: 12px;
}
.tinfo .src {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
  color: var(--txt-3);
  line-height: 1.6;
}
.ctrls {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.c-btn {
  padding: 7px 12px;
  border-radius: 9px;
  background: var(--card);
  border: 1px solid var(--line);
  font-size: 13px;
  color: var(--txt-2);
}
.c-btn.primary {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-ink);
  font-weight: 600;
}
.c-btn.on {
  border-color: var(--accent);
  color: var(--accent);
}
/* 计划轨迹没有真实经纬度可比对：按钮留着（点了会解释为什么不能定位），
   但视觉上要弱化成「不可用」，不能看起来像主操作 */
.c-btn.off {
  opacity: 0.55;
}
/* 没有高程数据时贴在剖面下面的说明。用警示色不是为了吓人，
   而是因为那条直线很容易被误读成「一路平坦」，得让它一眼被注意到 */
.noele {
  margin-top: 6px;
  line-height: 1.6;
  color: var(--warn);
}
</style>
