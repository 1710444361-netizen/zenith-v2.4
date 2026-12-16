/**
 * 立体 GPX 轨迹（三维幕帘）
 * ------------------------------------------------------------------
 * 构成：管道 tube + 垂帘 fill + 地面投影 shadow + 竖线 verticals
 * 生长：不重建几何 —— 管道按截面 setDrawRange，垂帘按顶点数截断
 * 数据来源参考自某户外 App 的实现思路，本文件为独立重写。
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

const XZ_SCALE = 8 // 场景坐标 ÷ 它 = 真实米
const GROUND_Y = -30
const TUBE_RADIAL = 8
const FILL_LAYERS = 4
const FILL_VERTS_PER_SPAN = FILL_LAYERS * 2 * 3 // 24
const INDICES_PER_RING = TUBE_RADIAL * 6
const VERTICAL_EVERY = 8

// 海拔色带：青 → 紫 → 橙
const ELEV_STOPS = [new THREE.Color(0x06b6d4), new THREE.Color(0x8b5cf6), new THREE.Color(0xf97316)]
// 速度色带：青 → 绿 → 黄 → 红
const SPEED_STOPS = [
  new THREE.Color(0x06b6d4),
  new THREE.Color(0x22c55e),
  new THREE.Color(0xeab308),
  new THREE.Color(0xef4444),
]

function rampColor(stops, t) {
  const x = Math.max(0, Math.min(1, t)) * (stops.length - 1)
  const i = Math.min(stops.length - 2, Math.floor(x))
  return stops[i].clone().lerp(stops[i + 1], x - i)
}

/* ----------------------------------------------------------------
 * 地面网格取色 —— 灰色细网格，跟着主题走，不写死。
 *
 * 历史：最早写死 0x2a3a32 / 0x1e2b25（一对墨绿）。画布 alpha 透明、底下透出
 * 页面自己的 --bg-2，于是同一对颜色在两种主题下各错一半：浅底上像压过幕帘的
 * 黑格子，暗底上又闷得看不出网格在哪。
 * 中间试过「在 --bg-2 ↔ --txt-3 之间插值」，仍然不对：插值出来的颜色带主题色偏
 * （黄黑主题发暖、绿主题发绿），而且对比度不可控 —— 实测只差 13 级亮度，日间
 * 主题下肉眼基本看不见。
 *
 * 现在按用户口径「灰色细网格」做成两条硬规则：
 *   1. 中性灰：R=G=B，不带任何主题色偏；
 *   2. 固定对比度：先取底色亮度，再朝亮/暗方向挪一个固定亮度差。
 * 明暗方向由底色亮度判断而不是主题名 —— 以后接第 5 套主题也不用改这里。
 * ---------------------------------------------------------------- */
const GRID_SEGS = 32 // 格子数，越大越细（用户要的「细网格」）
const GRID_OPACITY = 0.85 // 网格线材质透明度，grayAt 会按它折算所需色值

function cssVar(name, fallback) {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name)
    return String(v || '').trim() || fallback
  } catch (e) {
    return fallback
  }
}

/** '#rrggbb' → [r,g,b]；认不出来的写法（rgb()、变量名）一律返回 null */
function hex2rgb(hex) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex || '').trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** 感知亮度（0~255）。用它判断明暗主题，比看主题名稳。 */
const lumOf = (rgb) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]

/** 纯灰（R=G=B）→ 十六进制数值 */
function grayHex(l) {
  const v = Math.max(0, Math.min(255, Math.round(l)))
  return (v << 16) | (v << 8) | v
}

/**
 * 把「渲染后想要的亮度差」折算成线本身该涂的色值。
 * 线材质上还压着 opacity，画面上实际看到的是 lineColor 与底色按 opacity 混合的结果，
 * 所以线本身要比目标更狠一档（delta / opacity）——
 * 否则「设个 0.3 透明度让它别太抢戏」等于把对比度直接砍到三折，就变成看不见。
 */
const grayAt = (bgL, dir, delta, opacity) =>
  grayHex(bgL + dir * (delta / Math.max(0.05, opacity)))

/** @returns {{line:number, center:number, shadow:number, vertical:number}} 十六进制色值 */
function gridColors() {
  const bg = hex2rgb(cssVar('--bg-2', '#131312')) || [19, 19, 18]
  const L = lumOf(bg)
  const dir = L < 128 ? 1 : -1 // 暗底往上提亮，亮底往下压暗
  return {
    line: grayAt(L, dir, 30, GRID_OPACITY), // 细格：朴素一层，看得见但不抢戏
    center: grayAt(L, dir, 52, GRID_OPACITY), // 中线（原点）：重一档
    // 地面投影与竖线是「结构线」，各自带自己的透明度，delta 就按各自那档算
    shadow: grayAt(L, dir, 26, 0.34),
    vertical: grayAt(L, dir, 20, 0.3),
  }
}

export class Track3DScene {
  constructor(canvas) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(50, 1, 1, 100000)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.mode = 'elevation'
    this.playing = false
    this.speed = 1
    this.progress = 0
    this.durationMs = 20000
    this.group = new THREE.Group()
    this.scene.add(this.group)
    this._raf = null
    this._last = 0
    this.onTip = () => {}
    this._resize = () => this.resize()
    window.addEventListener('resize', this._resize)
  }

  resize() {
    const w = this.canvas.clientWidth || 320
    const h = this.canvas.clientHeight || 320
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  /** points: [{ lon, lat, ele, time(ms) }] */
  setTrack(points) {
    this.dispose()
    if (!points || points.length < 2) return
    const pts = points.filter((p) => isFinite(p.lon) && isFinite(p.lat))
    if (pts.length < 2) return

    let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity
    let minEle = Infinity, maxEle = -Infinity
    pts.forEach((p) => {
      minLon = Math.min(minLon, p.lon); maxLon = Math.max(maxLon, p.lon)
      minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat)
      const e = Number(p.ele) || 0
      minEle = Math.min(minEle, e); maxEle = Math.max(maxEle, e)
    })
    const cLon = (minLon + maxLon) / 2
    const cLat = (minLat + maxLat) / 2
    const latScale = 111000
    const lonScale = 111000 * Math.cos((cLat * Math.PI) / 180)
    const hSpan = Math.max((maxLon - minLon) * lonScale, (maxLat - minLat) * latScale) * XZ_SCALE
    const eleRange = maxEle - minEle || 1
    const ELE_SCALE = Math.min(60, Math.max(8, (hSpan * 0.18) / eleRange))
    const ELE_BASE = hSpan * 0.03

    const P = pts.map((p) => {
      const e = Number(p.ele) || 0
      return {
        x: (p.lon - cLon) * lonScale * XZ_SCALE,
        y: (e - minEle) * ELE_SCALE + ELE_BASE,
        z: -(p.lat - cLat) * latScale * XZ_SCALE,
        ele: e,
        time: p.time || 0,
        normEle: (e - minEle) / eleRange,
      }
    })
    // 累计里程（米）+ 速度（m/s）+ 速度归一化
    //
    // ⚠️ 不能用场景 y 反推长度：y = 海拔 × ELE_SCALE，而 ELE_SCALE 在 8~60 之间
    // 浮动（见上面那行），除以 XZ_SCALE 只在 ELE_SCALE 恰好等于 8 时才碰巧是米。
    // 其余情况海拔分量被放大到最多 7.5 倍 —— 表现为「速度」配色在陡坡段虚高。
    // 这里直接取原始 ele（本来就是米），与 stats() 的口径完全一致。
    P[0].dist = 0
    let maxSpeed = 0
    for (let i = 1; i < P.length; i++) {
      const dx = (P[i].x - P[i - 1].x) / XZ_SCALE
      const dz = (P[i].z - P[i - 1].z) / XZ_SCALE
      const dEle = P[i].ele - P[i - 1].ele
      const seg = Math.sqrt(dx * dx + dz * dz + dEle * dEle)
      P[i].dist = P[i - 1].dist + seg
      const dt = P[i].time && P[i - 1].time ? (P[i].time - P[i - 1].time) / 1000 : 0
      P[i].speed = dt > 0 ? seg / dt : 0
      maxSpeed = Math.max(maxSpeed, P[i].speed)
    }
    P[0].speed = P[1] ? P[1].speed : 0
    P.forEach((p) => (p.normSpeed = maxSpeed > 0 ? p.speed / maxSpeed : 0))

    this.points = P
    this.meta = { minEle, maxEle, ELE_SCALE, ELE_BASE, XZ_SCALE }

    // 包围盒与相机距离
    const box = new THREE.Box3()
    P.forEach((p) => box.expandByPoint(new THREE.Vector3(p.x, p.y, p.z)))
    const center = box.getCenter(new THREE.Vector3())
    const radius = box.getSize(new THREE.Vector3()).length() / 2 || 100
    this.center = center
    this.camDist = radius / Math.sin((this.camera.fov * Math.PI) / 360) * 1.1
    // 相机距离随轨迹规模自适应，但裁剪面原来是写死的（near 1 / far 100000）——
    // 于是 17km 级的真实轨迹（五台山大朝台，水平跨度 17.5km）camDist 会到 25 万，
    // 整个场景被 far 切掉，画布一片空白且连地面网格都不剩，而 HUD 的里程爬升还是对的。
    // 这里跟着 camDist 一起缩放，near 抬高一点以保住深度精度。
    this.camera.near = Math.max(1, this.camDist * 0.002)
    this.camera.far = this.camDist * 4
    this.camera.updateProjectionMatrix()

    this.curve = new THREE.CatmullRomCurve3(
      P.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
      false,
      'centripetal',
      0.5
    )
    this.curveSegs = Math.max(50, Math.min(2000, P.length * 12))
    this.tubeRadius = Math.max(8, radius * 2 * 0.003)

    this._buildTube()
    this._buildFill()
    this._buildShadow()
    this._buildVerticals()
    this._buildGrid(radius)
    this._buildMarker()

    this.controls.target.copy(center)
    this.overviewPos = center.clone().add(
      new THREE.Vector3(this.camDist * 0.6, this.camDist * 0.55, this.camDist * 0.6)
    )
    this.camera.position.copy(this.overviewPos)
    this.camera.lookAt(center)
    this.resize()
    this.setProgress(1) // 入场默认画全轨迹（远景全景），播放时再从零生长
    this.startRender()
  }

  _buildTube() {
    const geo = new THREE.TubeGeometry(this.curve, this.curveSegs, this.tubeRadius, TUBE_RADIAL, false)
    this._applyTubeColors(geo)
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
    )
    mesh.frustumCulled = false
    this.tubeGeo = geo
    this.tubeMesh = mesh
    this.group.add(mesh)
  }

  _applyTubeColors(geo) {
    const n = this.points.length
    const count = geo.attributes.position.count
    const colors = new Float32Array(count * 3)
    const rings = this.curveSegs + 1
    const perRing = TUBE_RADIAL + 1
    for (let r = 0; r < rings; r++) {
      const u = r / this.curveSegs
      const idx = Math.min(n - 1, Math.round(u * (n - 1)))
      const p = this.points[idx]
      const c = this.mode === 'speed' ? rampColor(SPEED_STOPS, p.normSpeed) : rampColor(ELEV_STOPS, p.normEle)
      for (let k = 0; k < perRing; k++) {
        const vi = r * perRing + k
        if (vi < count) {
          colors[vi * 3] = c.r
          colors[vi * 3 + 1] = c.g
          colors[vi * 3 + 2] = c.b
        }
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  }

  _buildFill() {
    const P = this.points
    const verts = []
    const colors = []
    for (let i = 0; i < P.length - 1; i++) {
      const p1 = P[i], p2 = P[i + 1]
      for (let li = 0; li < FILL_LAYERS; li++) {
        const tA = Math.pow(li / FILL_LAYERS, 0.45)
        const tB = Math.pow((li + 1) / FILL_LAYERS, 0.45)
        const y1A = p1.y + (GROUND_Y - p1.y) * tA
        const y1B = p1.y + (GROUND_Y - p1.y) * tB
        const y2A = p2.y + (GROUND_Y - p2.y) * tA
        const y2B = p2.y + (GROUND_Y - p2.y) * tB
        verts.push(p1.x, y1A, p1.z, p2.x, y2A, p2.z, p1.x, y1B, p1.z)
        verts.push(p2.x, y2A, p2.z, p2.x, y2B, p2.z, p1.x, y1B, p1.z)
        const c1 = this.mode === 'speed' ? rampColor(SPEED_STOPS, p1.normSpeed) : rampColor(ELEV_STOPS, p1.normEle)
        const c2 = this.mode === 'speed' ? rampColor(SPEED_STOPS, p2.normSpeed) : rampColor(ELEV_STOPS, p2.normEle)
        const base = this.mode === 'speed' ? c1 : rampColor(ELEV_STOPS, p1.normEle * 0.35)
        for (let v = 0; v < 6; v++) {
          const c = v % 2 === 0 ? base : c2
          colors.push(c.r, c.g, c.b)
        }
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      })
    )
    mesh.frustumCulled = false
    this.fillGeo = geo
    this.fillMesh = mesh
    this.group.add(mesh)
  }

  _buildShadow() {
    const P = this.points
    const curve = new THREE.CatmullRomCurve3(
      P.map((p) => new THREE.Vector3(p.x, GROUND_Y + 1, p.z)),
      false,
      'centripetal',
      0.5
    )
    const segs = Math.max(50, Math.min(1200, P.length * 3))
    const geo = new THREE.TubeGeometry(curve, segs, 2, 6, false)
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color: gridColors().shadow,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    )
    mesh.frustumCulled = false
    this.shadowGeo = geo
    this.shadowMesh = mesh
    this.group.add(mesh)
  }

  _buildVerticals() {
    const P = this.points
    const v = []
    P.forEach((p, i) => {
      if (i % VERTICAL_EVERY === 0) v.push(p.x, p.y, p.z, p.x, GROUND_Y + 1, p.z)
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    const lines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({
        color: gridColors().vertical,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      })
    )
    lines.frustumCulled = false
    this.vertGeo = geo
    this.vertLines = lines
    this.group.add(lines)
  }

  _buildGrid(radius) {
    const size = Math.max(200, radius * 3)
    const c = gridColors()
    const grid = new THREE.GridHelper(size, GRID_SEGS, c.center, c.line)
    // 网格是背景参照物，职责是「让人看出地面在哪」，不是主角：
    // 压一层透明度，再让它在透明队列里排到最前渲染（renderOrder = -1），
    // 这样后面画的垂帘/管道一定会盖在它上面，不会出现格子浮在幕帘之上。
    // 注意 opacity 不能压太小 —— grayAt 是按这个值折算线色的，改这里要一起看。
    grid.material.transparent = true
    grid.material.opacity = GRID_OPACITY
    grid.renderOrder = -1
    grid.position.y = GROUND_Y
    this.grid = grid
    this.gridSize = size
    this.group.add(grid)
  }

  /**
   * 主题切换后重新取色。
   * 网格/投影/竖线的颜色都是「打开页面那一刻按当时主题算出来的」，不重建就会
   * 一直停在旧主题上（浅底配深色格子）。GridHelper 把中心线与格子线烘进了顶点色，
   * 换不了 material.color，只能整个重建。
   */
  refreshTheme() {
    const c = gridColors()
    if (this.grid) {
      this.group.remove(this.grid)
      this.grid.geometry.dispose()
      this.grid.material.dispose()
      this.grid = null
      this._buildGrid((this.gridSize || 600) / 3)
    }
    if (this.shadowMesh) this.shadowMesh.material.color.setHex(c.shadow)
    if (this.vertLines) this.vertLines.material.color.setHex(c.vertical)
  }

  /**
   * 当前位置光标。
   *
   * 原来「走到哪」只能靠管道画到哪来暗示 —— 远看是一根断掉的管子，
   * 分不清是「终点在这」还是「还没走完」。加一个绿点 + 一条垂到地面的竖线后，
   * 位置在三维空间里有明确的锚点，配合地面竖线还能读出这一段有多高。
   * 半径跟着 tubeRadius 走，小轨迹（半径 8）和大轨迹（半径上百）都不会看着过小或过大。
   */
  _buildMarker() {
    const r = Math.max(5, this.tubeRadius * 2.2)
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(r, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    )
    mesh.frustumCulled = false
    mesh.renderOrder = 2
    this.marker = mesh
    this.group.add(mesh)

    const lineGeo = new THREE.BufferGeometry()
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3))
    const line = new THREE.LineSegments(
      lineGeo,
      new THREE.LineBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    )
    line.frustumCulled = false
    this.markerGeo = lineGeo
    this.markerLine = line
    this.group.add(line)
  }

  /** 把光标挪到进度 u 处（顺带更新垂线）；没有轨迹时整体隐藏 */
  _placeMarker() {
    if (!this.marker || !this.curve) return
    const t = Math.max(0, Math.min(1, this.progress))
    const at = this.curve.getPointAt(t)
    this.marker.position.copy(at)
    if (this.markerGeo) {
      const pos = this.markerGeo.attributes.position
      pos.setXYZ(0, at.x, at.y, at.z)
      pos.setXYZ(1, at.x, GROUND_Y + 1, at.z)
      pos.needsUpdate = true
    }
  }

  setMode(mode) {
    this.mode = mode
    if (this.tubeGeo) this._applyTubeColors(this.tubeGeo)
    if (this.points) {
      // 垂帘颜色随模式重建（填充色计算依赖模式）
      this.group.remove(this.fillMesh)
      this.fillGeo.dispose()
      this.fillMesh.material.dispose()
      this._buildFill()
      this.setProgress(this.progress)
    }
  }

  /** 0~1 */
  setProgress(u) {
    this.progress = Math.max(0, Math.min(1, u))
    const spans = this.points ? this.points.length - 1 : 0
    if (this.tubeGeo) {
      const rings = Math.max(1, Math.round(this.progress * this.curveSegs))
      this.tubeGeo.setDrawRange(0, rings * INDICES_PER_RING)
    }
    if (this.fillGeo) {
      const s = Math.round(this.progress * spans)
      this.fillGeo.setDrawRange(0, s * FILL_VERTS_PER_SPAN)
    }
    if (this.shadowGeo) {
      const rings = Math.max(1, Math.round(this.progress * (this.shadowGeo.parameters.tubularSegments || 1)))
      this.shadowGeo.setDrawRange(0, rings * 36)
    }
    if (this.vertGeo) {
      const n = Math.round(this.progress * Math.ceil((this.points ? this.points.length : 0) / VERTICAL_EVERY))
      this.vertGeo.setDrawRange(0, n * 2)
    }
    const idx = Math.min(spans, Math.round(this.progress * spans))
    const p = this.points && this.points[idx]
    if (p) this.onTip(idx, p)
    this._placeMarker()
    if (this.following) this._followCamera(this.progress)
  }

  _followCamera(u) {
    if (!this.curve) return
    const t = Math.max(0, Math.min(1, u))
    const at = this.curve.getPointAt(t)
    const ahead = this.curve.getPointAt(Math.min(1, t + 0.05))
    const d = this.camDist * 0.3
    const dir = new THREE.Vector3().subVectors(at, ahead).normalize()
    const pos = at.clone().add(dir.multiplyScalar(d)).add(new THREE.Vector3(0, d * 0.7, 0))
    pos.y = Math.max(pos.y, GROUND_Y + Math.abs(this.camDist) * 0.05)
    this.camera.position.lerp(pos, 0.15)
    this.controls.target.lerp(ahead, 0.15)
  }

  play() {
    if (!this.points) return
    this.playing = true
    this.following = true
    this._last = performance.now()
    if (this.progress >= 1) this.progress = 0
  }
  pause() {
    this.playing = false
  }
  toggle() {
    this.playing ? this.pause() : this.play()
  }
  setSpeed(x) {
    this.speed = x
  }
  reset() {
    this.playing = false
    this.following = false
    this.setProgress(0)
    if (this.overviewPos) {
      this.camera.position.copy(this.overviewPos)
      this.controls.target.copy(this.center)
    }
  }

  startRender() {
    if (this._raf) cancelAnimationFrame(this._raf)
    const loop = (now) => {
      const dt = Math.min(100, now - (this._last || now))
      this._last = now
      if (this.playing) {
        const du = (dt / this.durationMs) * this.speed
        let next = this.progress + du
        if (next >= 1) {
          next = 1
          this.playing = false
        }
        this.setProgress(next)
      }
      this.controls.update()
      this.renderer.render(this.scene, this.camera)
      this._raf = requestAnimationFrame(loop)
    }
    this._raf = requestAnimationFrame(loop)
  }

  dispose() {
    if (this._raf) cancelAnimationFrame(this._raf)
    this._raf = null
    while (this.group.children.length) {
      const c = this.group.children.pop()
      if (c.geometry) c.geometry.dispose()
      if (c.material) c.material.dispose()
    }
    this.points = null
  }

  destroy() {
    this.dispose()
    window.removeEventListener('resize', this._resize)
    this.renderer.dispose()
  }

  /** 累计里程（真实米）与爬升 */
  stats() {
    const P = this.points || []
    let gain = 0, loss = 0
    for (let i = 1; i < P.length; i++) {
      const dE = P[i].ele - P[i - 1].ele
      if (dE > 0) gain += dE
      else loss += -dE
    }
    // 里程直接取 setTrack 里累加好的值，不在这里重算 ——
    // 同一段路算两遍，迟早会因为口径漂移而对不上（HUD 与剖面图就会互相矛盾）
    const dist = P.length ? P[P.length - 1].dist || 0 : 0
    return { points: P.length, distanceKm: dist / 1000, ascentM: Math.round(gain), descentM: Math.round(loss) }
  }
}

export default Track3DScene
