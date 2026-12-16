/**
 * utils/geo.js —— GPS 定位记录与里程计算
 * ------------------------------------------------------------------
 * 解决的问题：把「手机实时定位」变成「能直接喂给立体轨迹的轨迹数据」。
 *
 * 三件必须在这里做完、不能留给页面的事：
 *   1) 脏点过滤。navigator.geolocation 每隔一两秒吐一个点，静止时会左右飘 ±10m，
 *      逐点累加的话「坐在石头上喝水」也能走出两公里。这里按 精度 / 最小位移 / 跳变
 *      三道闸门挡掉，剩下的点才是真的位移。
 *   2) 爬升去噪。GPS 高程抖 ±5m 是常态，逐点累加会把爬升放大 2~3 倍。
 *      口径与 utils/gpx.js 的 computeStats 对齐（3 点平滑 + 3m 阈值），
 *      这样「导入的 GPX」和「自己记的轨迹」两个数字才可比。
 *   3) 存储封顶。轨迹落 localStorage，超过上限按隔点抽稀，避免长线徒步把配额写满
 *      （抽稀会把弯道拉直，里程因而略偏低 —— 和 track3d 页面对 GPX 的说明同源）。
 *
 * 纯逻辑 + 一个 watchPosition 薄封装，不依赖任何 UI，可在 Node 下用假点回归。
 */

/* ============================================================
 * 常量与存储
 * ========================================================== */

const TRACK_KEY = 'tzyy:gps_track'
const SETTINGS_KEY = 'tzyy:gps_settings'

/** 默认闸门。页面可通过 saveSettings 覆盖其中任意项。 */
export const DEFAULTS = {
  /** 精度差于这个值（米）的点直接丢：信号没锁住时的点比不用还糟 */
  maxAccM: 100,
  /** 相对上一个保留点的最小位移（米）。小于它视为静止抖动，不计入里程 */
  minMoveM: 6,
  /** 隐含速度上限（m/s）。超过它视为定位跳变（如隧道口重定位），丢弃 */
  maxSpeedMs: 45,
  /** 轨迹点上限，超出后隔点抽稀 */
  maxPoints: 1500,
}

const R_EARTH = 6371008.8 // 平均地球半径（米）
const M_PER_LAT = 110574
const M_PER_LON = 111320
const DEG = Math.PI / 180

const toRad = (x) => x * DEG
const round = (v, n) => (isFinite(v) ? Math.round(v * Math.pow(10, n)) / Math.pow(10, n) : 0)

/**
 * 「这一项真的有数」判定。
 *
 * ⚠️ 绝不要用裸 `isFinite(v)` 判断可选字段 —— `isFinite(null) === true`，
 * 因为 `Number(null)` 是 0。而本文件偏偏用 `null` 表示「这一项缺数据」，海拔最典型：
 * 安卓机在纯网络定位 / 室内常常给 `altitude = null`。裸 isFinite 会把
 * 「定位没给海拔」当成「海拔 0 米」，于是整条轨迹被拉出一个上千公里的假爬升。
 * 实测踩过：`trackStats().hasEle` 恒为 true，界面上把「没有高程」显示成 0 m。
 */
const hasNum = (v) => v != null && v !== '' && isFinite(Number(v))
const num = (v) => (hasNum(v) ? Number(v) : NaN)

/* ============================================================
 * 一、几何
 * ========================================================== */

/** 两点球面距离（米）。参数接受 {lat,lon} 或 {latitude,longitude}。 */
export function metersBetween(a, b) {
  const la1 = num(a && (a.lat != null ? a.lat : a.latitude))
  const lo1 = num(a && (a.lon != null ? a.lon : a.longitude))
  const la2 = num(b && (b.lat != null ? b.lat : b.latitude))
  const lo2 = num(b && (b.lon != null ? b.lon : b.longitude))
  if (![la1, lo1, la2, lo2].every(isFinite)) return 0
  const dLat = toRad(la2 - la1)
  const dLon = toRad(lo2 - lo1)
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(la1)) * Math.cos(toRad(la2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  return 2 * R_EARTH * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s))
}

/**
 * 找出离 (lat,lon) 最近的轨迹点。
 * 返回 { index, distanceM, point }；轨迹为空返回 null。
 * 只用来「把当前位置标到轨迹上」，不是地图匹配，所以直接线性扫 —— 点数封顶 1500，
 * 一次扫描 1500 次乘除，比引入任何空间索引都划算。
 */
export function nearestIndex(points, lat, lon) {
  const pts = points || []
  if (!pts.length || !isFinite(lat) || !isFinite(lon)) return null
  let best = -1
  let bestD = Infinity
  for (let i = 0; i < pts.length; i++) {
    const d = metersBetween({ lat, lon }, pts[i])
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  if (best < 0) return null
  return { index: best, distanceM: bestD, point: pts[best] }
}

/* ============================================================
 * 二、存储
 * ========================================================== */

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    const o = raw ? JSON.parse(raw) : null
    return Object.assign({}, DEFAULTS, o && typeof o === 'object' ? o : {})
  } catch (e) {
    return Object.assign({}, DEFAULTS)
  }
}

export function saveSettings(patch) {
  const next = Object.assign(loadSettings(), patch || {})
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
  } catch (e) {}
  return next
}

/** 新建一条空轨迹 */
export function createTrack(name) {
  const now = new Date().toISOString()
  return {
    id: 'gps_' + Date.now(),
    name: String(name || 'GPS 轨迹').slice(0, 40),
    startedAt: now,
    updatedAt: now,
    points: [],
  }
}

export function loadTrack() {
  try {
    const raw = localStorage.getItem(TRACK_KEY)
    const t = raw ? JSON.parse(raw) : null
    if (!t || !Array.isArray(t.points)) return null
    /**
     * 兼容修复：旧版本把「没有海拔」记成了 0（安卓 Location 无海拔时 getAltitude() 返回 0）。
     * 整条轨迹恰好全 0 米，现实里不可能，判为「没有高程数据」而不是「一路都在海平面」。
     * 只改读回来的这一份，**不写回存储** —— 不在没有用户动作的情况下动他的数据，
     * 下一次真正记录时会用新口径覆盖。
     */
    if (t.points.length && t.points.every((p) => p.ele == null || Number(p.ele) === 0)) {
      t.points.forEach((p) => {
        p.ele = null
      })
    }
    return t
  } catch (e) {
    return null
  }
}

export function saveTrack(track) {
  if (!track) return false
  try {
    localStorage.setItem(TRACK_KEY, JSON.stringify(track))
    return true
  } catch (e) {
    // 配额满：把轨迹砍半再存一次，宁可精度降级也不要丢整条记录
    try {
      track.points = (track.points || []).filter((_, i) => i % 2 === 0 || i === track.points.length - 1)
      localStorage.setItem(TRACK_KEY, JSON.stringify(track))
      return true
    } catch (e2) {
      return false
    }
  }
}

export function clearTrack() {
  try {
    localStorage.removeItem(TRACK_KEY)
  } catch (e) {}
}

/* ============================================================
 * 三、写入：闸门 + 抽稀
 * ========================================================== */

/** 点数超上限时隔点抽稀，末点必留（末点决定总里程） */
function thin(track, maxPoints) {
  const pts = track.points
  const keep = []
  for (let i = 0; i < pts.length; i += 2) keep.push(pts[i])
  const last = pts[pts.length - 1]
  if (keep[keep.length - 1] !== last) keep.push(last)
  track.points = keep
  track.thinned = (Number(track.thinned) || 0) + 1
}

/**
 * 尝试写入一个定位点。
 * @param {Object} track createTrack 的返回值
 * @param {Object} raw   navigator.geolocation 的 coords + timestamp，
 *                       也接受 {lat,lon,ele,acc,t}
 * @param {Object} [opt] 覆盖 DEFAULTS 中的闸门
 * @returns {{ok:boolean, reason:string, movedM?:number, point?:Object, km?:number}}
 *          reason 取值：no-track / bad-fix / low-accuracy / jitter / jump / ok
 */
export function pushPoint(track, raw, opt) {
  if (!track || !Array.isArray(track.points)) return { ok: false, reason: 'no-track' }
  const cfg = Object.assign(loadSettings(), opt || {})

  const lat = num(raw && (raw.latitude != null ? raw.latitude : raw.lat))
  const lon = num(raw && (raw.longitude != null ? raw.longitude : raw.lon))
  // (0,0) 是定位失败的经典特征值（几内亚湾），不是用户的位置
  if (!isFinite(lat) || !isFinite(lon) || (Math.abs(lat) < 1e-6 && Math.abs(lon) < 1e-6)) {
    return { ok: false, reason: 'bad-fix' }
  }

  const acc = num(raw && (raw.accuracy != null ? raw.accuracy : raw.acc))
  if (isFinite(acc) && acc > cfg.maxAccM) {
    return { ok: false, reason: 'low-accuracy' }
  }

  const eleRaw = num(raw && (raw.altitude != null ? raw.altitude : raw.ele))
  /**
   * 安卓的 Location 在没有海拔时 `getAltitude()` 返回 **0**（靠 `hasAltitude()` 区分），
   * 经 WebView 桥过来就是 `altitude === 0`，不是 null。所以 0 要当「没有」：
   * 真在 0 米海拔徒步的场景对这款 App 可以忽略，而把 0 当真值会毁掉整条高程
   * （起步 0 米、后面 1400 米 → 凭空一段 1400 m 爬升）。
   * 同一个判据在 Activity.vue 的展示层也用过一次，两边保持一致。
   */
  const eleOk = hasNum(eleRaw) && Math.abs(Number(eleRaw)) >= 1
  const t = num(raw && (raw.time || raw.t || raw.timestamp)) || Date.now()

  const last = track.points[track.points.length - 1]
  if (last) {
    const moved = metersBetween(last, { lat, lon })
    if (moved < cfg.minMoveM) return { ok: false, reason: 'jitter', movedM: moved }
    const dtMs = Math.max(1, t - Number(last.t || t))
    if (moved / (dtMs / 1000) > cfg.maxSpeedMs) {
      return { ok: false, reason: 'jump', movedM: moved }
    }
  }

  const point = {
    lat: round(lat, 6),
    lon: round(lon, 6),
    // 很多安卓机不给海拔时是 altitude = 0（见上面 eleOk 的注释），也有给 null 的。
    // 两种都存 null —— 0 会被当成真实海拔参与爬升计算，把整条轨迹的高程带歪。
    ele: eleOk ? Math.round(Number(eleRaw) * 10) / 10 : null,
    acc: hasNum(acc) ? Math.round(Number(acc)) : null,
    t: Math.round(t),
  }
  track.points.push(point)
  if (track.points.length > cfg.maxPoints) thin(track, cfg.maxPoints)
  track.updatedAt = new Date(t).toISOString()
  if (!track.startedAt) track.startedAt = track.updatedAt

  return { ok: true, reason: 'ok', point, km: trackStats(track).km }
}

/* ============================================================
 * 四、统计
 * ========================================================== */

/**
 * 缺失海拔用前一个有效值补齐；全缺则返回全 null 数组（调用方自行决定退化成平地）。
 *
 * 开头那几个「还没有高程」的点要**回填**成第一个有效值。
 * 不能留着 null：滑动平均那步是 `(a + v + b) / 3`，而 `null + 500` 在 JS 里等于 500，
 * 于是 `(null + null + null)/3` 是 0 —— 起步没高程会被算成一次从 0 米到真实海拔的爬升。
 * （实测：模拟器 geo fix 不给海拔，整条轨迹全是 null，爬升会凭空变成 0；
 *   而前半段没高程、后半段有的真实轨迹，会凭空多出第一个海拔值的爬升量。）
 */
function fillEle(pts) {
  const out = new Array(pts.length)
  let last = null
  for (let i = 0; i < pts.length; i++) {
    const e = pts[i].ele
    if (hasNum(e)) last = Number(e)
    out[i] = last
  }
  const first = out.find((v) => v != null)
  if (first != null) {
    for (let i = 0; i < out.length && out[i] == null; i++) out[i] = first
  }
  return out
}

/**
 * 轨迹统计。
 * @returns {{km:number, ascentM:number, descentM:number, points:number,
 *            startedAt:string, updatedAt:string, movedMs:number,
 *            minEle:number|null, maxEle:number|null, hasEle:boolean}}
 */
export function trackStats(track) {
  const pts = (track && track.points) || []
  let km = 0
  for (let i = 1; i < pts.length; i++) km += metersBetween(pts[i - 1], pts[i])

  const ele = fillEle(pts)
  // 从原始点判断有没有高程，而不是从补齐后的数组 —— 补齐后的数组在全缺时是
  // 一串 null，看着像有值；用原始点更直白，也顺手绕开 isFinite(null) 那个坑
  const hasEle = pts.some((p) => hasNum(p.ele))
  let gain = 0
  let loss = 0
  let minEle = null
  let maxEle = null
  if (hasEle) {
    // 3 点滑动平均只在点数够时做：两三个点时平滑没有意义，反而把第一个峰抹掉
    let series = ele.slice()
    if (pts.length >= 20) {
      series = ele.map((v, i) => {
        const a = i > 0 ? ele[i - 1] : v
        const b = i < ele.length - 1 ? ele[i + 1] : v
        return (a + v + b) / 3
      })
    }
    const TH = pts.length >= 20 ? 3 : 1
    let ref = null
    for (let i = 0; i < series.length; i++) {
      const e = series[i]
      if (!hasNum(e)) continue
      if (ref == null) {
        ref = e
        minEle = e
        maxEle = e
        continue
      }
      if (e > maxEle) maxEle = e
      if (e < minEle) minEle = e
      const d = e - ref
      if (d >= TH) {
        gain += d
        ref = e
      } else if (d <= -TH) {
        loss += -d
        ref = e
      }
    }
  }

  const first = pts[0]
  const last = pts[pts.length - 1]
  const movedMs = first && last ? Math.max(0, Number(last.t || 0) - Number(first.t || 0)) : 0

  return {
    km: Math.round(km) / 1000,
    ascentM: Math.round(gain),
    descentM: Math.round(loss),
    points: pts.length,
    startedAt: (track && track.startedAt) || '',
    updatedAt: (track && track.updatedAt) || '',
    movedMs,
    minEle: minEle == null ? null : Math.round(minEle),
    maxEle: maxEle == null ? null : Math.round(maxEle),
    hasEle,
  }
}

/** 最近一个定位点（用来填「当前位置」卡片，不用等下一次推送） */
export function lastPoint(track) {
  const pts = (track && track.points) || []
  return pts.length ? pts[pts.length - 1] : null
}

/* ============================================================
 * 五、转成绘制器要的形状
 * ========================================================== */

/**
 * → 幕帘点集 [{km, ele, x, y}]（utils/track3d.js 的入参口径）
 * x/y = 相对起点的局部米坐标（等距投影），有它幕帘才画得出真实走向；
 * 只有 {km,ele} 时渲染器会退化成一条横着的剖面。
 * @param {Object} track
 * @param {{baseEle?:number, max?:number}} [opt] baseEle：没有高程数据时用的平地海拔
 * @returns {{pts:Array, axisKm:number, minEle:number, maxEle:number, planar:boolean}|null}
 */
export function toCurtain(track, opt) {
  const o = opt || {}
  const pts = (track && track.points) || []
  if (pts.length < 2) return null
  const max = Number(o.max) > 0 ? Math.floor(Number(o.max)) : 400
  const step = Math.max(1, Math.ceil(pts.length / max))
  const picked = pts.filter((_, i) => i % step === 0 || i === pts.length - 1)

  const lat0 = picked[0].lat
  const lon0 = picked[0].lon
  const mPerLon = M_PER_LON * Math.cos(toRad(lat0))
  const baseEle = hasNum(o.baseEle) ? Number(o.baseEle) : 0

  let km = 0
  // 起点就缺高程时，用它**后面第一个有效值**打底，而不是用 baseEle。
  // 用 baseEle（默认 0）会造出一段「从 0 米升到真实海拔」的假爬升 ——
  // 三维场景是按这些点的 ele 自己算爬升的，所以那个假爬升会直接出现在 HUD 上。
  const firstEle = picked.find((p) => hasNum(p.ele))
  let lastEle = firstEle ? Number(firstEle.ele) : baseEle
  const out = []
  let mn = Infinity
  let mx = -Infinity
  picked.forEach((p, i) => {
    if (i) km += metersBetween(picked[i - 1], p) / 1000
    const e = hasNum(p.ele) ? Number(p.ele) : lastEle
    lastEle = e
    if (e < mn) mn = e
    if (e > mx) mx = e
    out.push({
      km: Math.round(km * 100) / 100,
      ele: Math.round(e),
      x: Math.round((p.lon - lon0) * mPerLon * 10) / 10,
      y: Math.round((p.lat - lat0) * M_PER_LAT * 10) / 10,
    })
  })
  return {
    pts: out,
    axisKm: Math.round(km * 10) / 10,
    minEle: Math.round(mn),
    maxEle: Math.round(mx),
    planar: true,
  }
}

/** → 三维场景点集 [{lon, lat, ele, time}]（three/track3d.js 的 setTrack 入参口径） */
export function toScene(track, opt) {
  const o = opt || {}
  const pts = (track && track.points) || []
  if (pts.length < 2) return []
  const max = Number(o.max) > 0 ? Math.floor(Number(o.max)) : 400
  const step = Math.max(1, Math.ceil(pts.length / max))
  const picked = pts.filter((_, i) => i % step === 0 || i === pts.length - 1)
  const baseEle = hasNum(o.baseEle) ? Number(o.baseEle) : 0
  // 同 toCurtain：起点缺高程用它后面第一个有效值打底，别用 baseEle ——
  // 三维场景是按这些点的 ele 自己算爬升的，用 0 打底会凭空多出一整段爬升
  const firstEle = picked.find((p) => hasNum(p.ele))
  let lastEle = firstEle ? Number(firstEle.ele) : baseEle
  return picked.map((p) => {
    const e = hasNum(p.ele) ? Number(p.ele) : lastEle
    lastEle = e
    return { lon: p.lon, lat: p.lat, ele: e, time: Number(p.t) || 0 }
  })
}

/**
 * 平面点集 [{km, ele, x, y}] → 三维场景点集。
 * 行程里导入的 GPX 只留了局部米坐标 x/y（正东 / 正北），没有经纬度；
 * 三维场景本身也不需要真实经纬度（它只用相对几何 + 米做尺度），
 * 所以选一个任意原点做反投影即可 —— 图是对的，只是不对应地球上某个真实位置。
 * 时间戳按名义速度铺开，仅仅为了让「速度」配色不塌成全零。
 */
export function planeToScene(points, opt) {
  const o = opt || {}
  const pts = (points || []).filter((p) => p && isFinite(Number(p.km)))
  if (pts.length < 2) return []
  const originLat = 39.9
  const originLon = 116.4
  const mPerLon = M_PER_LON * Math.cos(toRad(originLat))
  const speedMs = Math.max(0.5, Number(o.nominalSpeedKmh) || 4) / 3.6
  const t0 = Date.now() - (Number(pts[pts.length - 1].km) || 0) * 1000 / speedMs
  return pts.map((p) => ({
    lon: originLon + (Number(p.x) || 0) / mPerLon,
    lat: originLat + (Number(p.y) || 0) / M_PER_LAT,
    ele: Number(p.ele) || 0,
    time: Math.round(t0 + ((Number(p.km) || 0) * 1000) / speedMs),
  }))
}

/* ============================================================
 * 六、定位订阅
 * ========================================================== */

export function isSupported() {
  return typeof navigator !== 'undefined' && !!navigator.geolocation
}

/**
 * 开一路持续定位。
 * @param {(pos:Object)=>void} onPos {latitude, longitude, altitude, accuracy, speed, heading, time}
 * @param {(err:Object)=>void} onErr
 * @param {Object} [opt] 透传给 getCurrentPosition/watchPosition 的选项
 * @returns {number|null} watch id（null 表示没开起来）
 */
export function watchPosition(onPos, onErr, opt) {
  if (!isSupported()) {
    onErr && onErr({ code: 0, message: '当前环境不支持定位' })
    return null
  }
  const options = Object.assign(
    { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 },
    opt || {}
  )
  try {
    return navigator.geolocation.watchPosition(
      (pos) => {
        const c = pos.coords || {}
        onPos &&
          onPos({
            latitude: c.latitude,
            longitude: c.longitude,
            altitude: c.altitude,
            accuracy: c.accuracy,
            speed: c.speed,
            heading: c.heading,
            time: pos.timestamp || Date.now(),
          })
      },
      (err) => onErr && onErr(err),
      options
    )
  } catch (e) {
    onErr && onErr({ code: 2, message: String((e && e.message) || e) })
    return null
  }
}

export function clearWatch(id) {
  if (id == null || !isSupported()) return
  try {
    navigator.geolocation.clearWatch(id)
  } catch (e) {}
}

/** 取一次当前位置（Promise） */
export function getPosition(opt) {
  return new Promise((resolve, reject) => {
    if (!isSupported()) {
      reject({ code: 0, message: '当前环境不支持定位' })
      return
    }
    const options = Object.assign(
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      opt || {}
    )
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const c = pos.coords || {}
        resolve({
          latitude: c.latitude,
          longitude: c.longitude,
          altitude: c.altitude,
          accuracy: c.accuracy,
          speed: c.speed,
          heading: c.heading,
          time: pos.timestamp || Date.now(),
        })
      },
      (err) => reject(err),
      options
    )
  })
}

/**
 * 把定位错误翻成人话，且区分「权限被关」和「暂时没信号」——
 * 两者给用户的下一步动作相反（一个去系统设置、一个换地方），压成一句会把人指错方向。
 * navigator.geolocation 的 error.code：1=权限被拒 2=位置不可用 3=超时 0=环境不支持。
 */
export function locErrorText(err) {
  const code = err && Number(err.code)
  if (code === 0) return '当前环境不支持定位（需要 HTTPS 或本机 localhost 页面）。'
  if (code === 1) {
    return '定位权限被关闭。请到「设置 › 应用 › 逃之幺幺 › 权限」里允许定位，再重试。'
  }
  if (code === 3) return '定位超时。到开阔地或高处再试，室内和峡谷里很难锁星。'
  return '暂时拿不到位置。请移到开阔地或高处再试。'
}

export default {
  DEFAULTS,
  metersBetween,
  nearestIndex,
  loadSettings,
  saveSettings,
  createTrack,
  loadTrack,
  saveTrack,
  clearTrack,
  pushPoint,
  trackStats,
  lastPoint,
  toCurtain,
  toScene,
  planeToScene,
  isSupported,
  watchPosition,
  clearWatch,
  getPosition,
  locErrorText,
}
