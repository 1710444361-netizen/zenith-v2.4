<template>
  <div class="page pk" :class="{ 'packing-drag': !!dragging }">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">装包</div>
      <div class="pgr">
        <span class="mini" @click="autoPack">一键装包</span>
        <span class="mini" :class="{ dis: !state.count }" @click="clearAll">清空</span>
      </div>
    </div>

    <!-- ── 概览 ── -->
    <div class="ov">
      <div class="ov-nums">
        <div class="n">
          <b>{{ (shownW / 1000).toFixed(1) }}</b><i>kg</i>
          <span>负重</span>
        </div>
        <div class="n">
          <b>{{ Math.round(state.totalV) }}</b><i>/{{ state.cap }}L</i>
          <span>容积</span>
        </div>
        <div class="n">
          <b>{{ packedCount }}</b><i>件</i>
          <span>已装</span>
        </div>
      </div>

      <!-- 重心尺 -->
      <div class="cg">
        <div class="cg-top">
          <span>重心</span>
          <span class="cg-v" :class="cgLv.cls">{{ cgLv.txt }}</span>
        </div>
        <div class="cg-bar">
          <span class="cg-good"></span>
          <span class="cg-mark" :style="{ left: cgPct + '%' }"></span>
        </div>
        <div class="cg-ax"><span>上</span><span>底</span></div>
      </div>
    </div>

    <!-- ── 装备库（吸顶：拖着不丢视野） ── -->
    <div class="lib" data-drop="__lib__" :class="{ hot: hoverZone === '__lib__' }">
      <div class="lib-top">
        <span>装备库</span>
        <span class="tiny">{{ libLeft.length }} 件未装 · 拖进仓里，或点一下再点仓</span>
      </div>
      <div class="lib-wrap">
      <div class="lib-row">
        <span
          v-for="it in libLeft"
          :key="it.id"
          class="gchip"
          :class="{ picked: selected === it.id, ghosting: dragging && dragging.id === it.id }"
          :data-gear="it.id"
          @pointerdown="down($event, it)"
          @click="tapGear(it)"
        >
          <i>{{ it.g }}</i>
          <em>{{ it.name }}</em>
        </span>
        <span v-if="!libLeft.length" class="tiny" style="padding: 8px 2px">装备都装进包里了</span>
      </div>
      </div>
    </div>

    <!-- ── 背包构造图：微信版同款二维分区布局，保留 App 拖拽装包交互 ── -->
    <div class="pack-diagram">
      <div class="pack-diagram-head">
        <span>背包构造图</span>
        <span class="tiny">拖动装备或点击分区</span>
      </div>
      <div class="pack-shell" data-drop="diagram">
        <div class="pack-backpack"></div>
        <div
          v-for="z in diagramZones"
          :key="'diagram-' + z.key"
          class="pack-zone"
          :class="{ hot: isOver(z.target), filled: diagramStat(z.target).count, far: z.far }"
          :style="zoneStyle(z.key)"
          :data-drop="z.target"
          @click="tapZone(z.target)"
        >
          <b>{{ z.name }}</b>
          <span>{{ diagramStat(z.target).count }} 件 · {{ (diagramStat(z.target).weightG / 1000).toFixed(1) }}kg</span>
          <small>{{ z.use }}</small>
        </div>
      </div>
    </div>

    <!-- ── 背包分区明细 ── -->
    <div class="bag">
      <div
        v-for="z in PACK_ZONES"
        :key="z.id"
        class="zone"
        :class="{
          over: isOver(z.id),
          hot: hoverZone === z.id,
          bump: bumpZone === z.id,
          far: z.far,
        }"
        :data-drop="z.id"
        @click="tapZone(z.id)"
      >
        <div class="z-l">
          <span class="z-nm">{{ z.name }}</span>
          <span class="z-sub">{{ z.sub }}</span>
        </div>
        <div class="z-r">
          <span class="z-w">{{ (state.zones[z.id].weightG / 1000).toFixed(1) }}kg</span>
          <span class="z-cap">
            <i :style="{ width: capPct(z.id) + '%' }"></i>
          </span>
        </div>

        <TransitionGroup name="gitem" tag="div" class="z-items" v-if="inZone(z.id).length">
          <span
            v-for="it in inZone(z.id)"
            :key="it.id"
            class="gpill"
            :class="{ picked: selected === it.id }"
            :data-gear="it.id"
            @pointerdown.stop="down($event, it)"
            @click.stop="tapGear(it)"
          >{{ it.g }} {{ it.name }}</span>
        </TransitionGroup>
        <div v-else class="z-empty">拖到这里</div>
      </div>
    </div>

    <!-- ── 装备清点：微信版同款穿戴/背负与逐件勾选 ── -->
    <div class="card checklist-card">
      <div class="row-between">
        <b>装备清点</b>
        <span class="tiny">{{ checkedCount }}/{{ packedCount }} 已打包</span>
      </div>
      <div class="check-progress"><i :style="{ width: checklistPct + '%' }"></i></div>
      <div class="check-stats">
        <span>已打包 {{ checkedCount }}</span><span>待处理 {{ Math.max(0, packedCount - checkedCount) }}</span><span v-if="leftCount">未装 {{ leftCount }}</span>
      </div>
      <div v-for="it in packedItems" :key="'check-' + it.id" class="check-row">
        <button class="check-box" type="button" :class="{ on: checked[it.id] }" @click="toggleChecked(it.id)">{{ checked[it.id] ? '✓' : '' }}</button>
        <span class="check-emoji">{{ it.emoji || it.g }}</span>
        <span class="check-name">{{ it.name }}</span>
        <button class="wear-toggle" type="button" :class="{ on: worn[it.id] }" @click="toggleWorn(it.id)">{{ worn[it.id] ? '穿戴' : '背负' }}</button>
        <button class="zone-toggle" type="button" @click="openZonePicker(it)">{{ zoneLabel(it.id) }} ▾</button>
      </div>
      <div v-if="!packedItems.length" class="tiny check-empty">先把装备放入分区，再进行清点</div>
    </div>

    <!-- ── 提示 ── -->
    <div class="tips">
      <div v-for="(t, i) in state.tips" :key="i" class="tip" :class="t.lv">
        <span class="dot"></span><span>{{ t.t }}</span>
      </div>
    </div>

    <div v-if="pickerItem" class="picker-mask" @click.self="pickerItem = null">
      <div class="picker-sheet">
        <div class="row-between"><b>分配到分区</b><button class="mini" type="button" @click="pickerItem = null">关闭</button></div>
        <button v-for="z in PACK_ZONES" :key="z.id" class="picker-zone" type="button" @click="assignPicker(z.id)">{{ z.name }}<span>{{ z.sub }}</span></button>
        <button class="picker-clear" type="button" @click="assignPicker('')">取消该装备的分区分配</button>
      </div>
    </div>

    <!-- ── 拖拽幽灵 ── -->
    <Teleport to="body">
      <div
        v-if="dragging"
        class="ghost"
        :class="{ back: returning }"
        :style="ghostStyle"
      >
        <i>{{ GEAR_BY_ID[dragging.id].g }}</i>{{ GEAR_BY_ID[dragging.id].name }}
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { PACK_ZONES, PACK_GEAR, GEAR_BY_ID, analyzePack, suggestPack } from '../data/pack.js'
import { mark } from '../utils/progress.js'
import { safeBack } from '../utils/navigation.js'

const KEY = 'tzyy:pack'
const back = () => safeBack('/gear')

/* ── 状态 ── */
const place = ref(loadPlace())
const dragging = ref(null)
const returning = ref(false)
const hoverZone = ref('')
const bumpZone = ref('')
const selected = ref('')
const shownW = ref(0)
const checked = ref(loadMap('tzyy:pack-checked'))
const worn = ref(loadMap('tzyy:pack-worn'))
const pickerItem = ref(null)
function loadMap(key) {
  try { return JSON.parse(localStorage.getItem(key) || '{}') || {} } catch (e) { return {} }
}
function saveMap(key, value) { localStorage.setItem(key, JSON.stringify(value)) }

let bumpTimer = 0
let tweenRaf = 0

function loadPlace() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    return v && typeof v === 'object' ? v : {}
  } catch (e) {
    return {}
  }
}

const state = computed(() => analyzePack(place.value))
const packedCount = computed(() => Object.keys(place.value).length)
const packedItems = computed(() => PACK_GEAR.filter((x) => place.value[x.id]))
const leftCount = computed(() => PACK_GEAR.filter((x) => !place.value[x.id]).length)
const checkedCount = computed(() => packedItems.value.filter((x) => checked.value[x.id]).length)
const checklistPct = computed(() => packedCount.value ? Math.round(checkedCount.value / packedCount.value * 100) : 0)
const libLeft = computed(() => PACK_GEAR.filter((x) => !place.value[x.id]))
function toggleChecked(id) { checked.value[id] = !checked.value[id]; saveMap('tzyy:pack-checked', checked.value) }
function toggleWorn(id) { worn.value[id] = !worn.value[id]; saveMap('tzyy:pack-worn', worn.value) }
function zoneLabel(id) { return (PACK_ZONES.find((z) => z.id === place.value[id]) || {}).name || '未分配' }
function openZonePicker(it) { pickerItem.value = it }
function assignPicker(zid) {
  if (pickerItem.value) {
    if (zid) place.value[pickerItem.value.id] = zid
    else delete place.value[pickerItem.value.id]
    persist()
  }
  pickerItem.value = null
}
const inZone = (zid) => PACK_GEAR.filter((x) => place.value[x.id] === zid)
const isOver = (zid) => state.value.overload.includes(PACK_ZONES.find((z) => z.id === zid).name)
const capPct = (zid) => {
  const z = PACK_ZONES.find((x) => x.id === zid)
  return Math.min(100, Math.round((state.value.zones[zid].volumeL / z.capL) * 100))
}

/* 重心：理想 35%~60% */
const diagramZones = [
  { key: 'bottom', target: 'sleep', name: '底部睡袋仓', use: '轻而蓬松', left: '15%', top: '81%', width: '70%', height: '17%', far: false },
  { key: 'core', target: 'lower', name: '核心贴背区', use: '重物贴背', left: '15%', top: '35%', width: '70%', height: '23%', far: false },
  { key: 'mid', target: 'upper', name: '主仓中部', use: '填补空隙', left: '15%', top: '60%', width: '70%', height: '19%', far: false },
  { key: 'top', target: 'upper', name: '主仓上部', use: '途中常用', left: '15%', top: '15%', width: '70%', height: '18%', far: false },
  { key: 'lid', target: 'lid', name: '顶包', use: '随手取用', left: '18%', top: '2%', width: '64%', height: '11%', far: false },
  { key: 'outside', target: 'ext', name: '外挂', use: '硬物潮湿件', left: '88%', top: '42%', width: '11%', height: '32%', far: true },
  { key: 'hipbelt', target: 'side', name: '腰包 / 肩带', use: '行进中取用', left: '2%', top: '64%', width: '13%', height: '13%', far: false },
]
function zoneStyle(key) {
  const z = diagramZones.find((item) => item.key === key)
  return z ? { left: z.left, top: z.top, width: z.width, height: z.height } : {}
}
function diagramStat(target) {
  return state.value.zones[target] || { count: 0, weightG: 0 }
}

const cgPct = computed(() => Math.round(Math.min(1, Math.max(0, state.value.cg)) * 100))
const cgLv = computed(() => {
  if (!state.value.totalW) return { txt: '未装', cls: '' }
  const c = state.value.cg
  if (c < 0.35) return { txt: '偏高', cls: 'hi' }
  if (c > 0.6) return { txt: '偏低', cls: 'lo' }
  return { txt: '居中', cls: 'ok' }
})
const ghostStyle = computed(() => {
  const d = dragging.value
  if (!d) return {}
  if (returning.value) {
    return {
      transform: `translate3d(${d.sx}px, ${d.sy}px, 0) scale(1)`,
      width: d.w + 'px',
    }
  }
  return {
    transform: `translate3d(${d.x - d.dx}px, ${d.y - d.dy}px, 0) scale(1.06) rotate(-1.5deg)`,
    width: d.w + 'px',
  }
})

/* ── 落位 ── */
function commit(id, zid) {
  if (!zid) return                                   // 没命中任何分区：回弹，不改状态
  if (zid === '__lib__') {
    delete place.value[id]
  } else if (PACK_ZONES.some((z) => z.id === zid)) {
    place.value[id] = zid
  } else {
    return                                           // 非法分区 id：直接忽略（曾经会把装备写成孤儿）
  }
  persist()
  haptic()
  if (zid !== '__lib__') {
    bumpZone.value = zid
    clearTimeout(bumpTimer)
    bumpTimer = setTimeout(() => (bumpZone.value = ''), 420)
  }
}
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(place.value))
  } catch (e) {}
}
function haptic() {
  try {
    navigator.vibrate && navigator.vibrate(12)
  } catch (e) {}
}

/* ── 拖拽（Pointer Events：鼠标 / 触摸通用） ── */
let raf = 0
let autoRaf = 0
let autoDir = 0
let startX = 0
let startY = 0
let moved = 0

/** 拖到屏幕上下边缘时自动滚页：否则底下几个分区拖不到 */
function autoTick() {
  if (!dragging.value || !autoDir) {
    autoRaf = 0
    return
  }
  window.scrollBy(0, autoDir * 11)
  autoRaf = requestAnimationFrame(autoTick)
}
function setAutoScroll(y) {
  const h = window.innerHeight
  autoDir = y > h - 84 ? 1 : y < 104 ? -1 : 0
  if (autoDir && !autoRaf) autoRaf = requestAnimationFrame(autoTick)
}

function down(e, item) {
  if (e.button && e.button !== 0) return
  const el = e.currentTarget
  const r = el.getBoundingClientRect()
  startX = e.clientX
  startY = e.clientY
  moved = 0
  dragging.value = {
    id: item.id,
    from: place.value[item.id] || '',
    x: e.clientX,
    y: e.clientY,
    dx: e.clientX - r.left,
    dy: e.clientY - r.top,
    w: Math.max(96, r.width),
    sx: r.left,
    sy: r.top,
  }
  returning.value = false
  window.addEventListener('pointermove', move, { passive: true })
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', abort)
}

/** 横滑翻装备时浏览器接管手势，这里直接放弃本次拖拽 */
function abort() {
  off()
  if (dragging.value) {
    dragging.value = null
    hoverZone.value = ''
  }
}

function off() {
  autoDir = 0
  cancelAnimationFrame(autoRaf)
  autoRaf = 0
  window.removeEventListener('pointermove', move)
  window.removeEventListener('pointerup', up)
  window.removeEventListener('pointercancel', abort)
}

function move(e) {
  const d = dragging.value
  if (!d) return
  // 明显是横滑（翻装备条）而不是竖向拖拽，放弃本次拖拽
  const ax = Math.abs(e.clientX - startX)
  const ay = Math.abs(e.clientY - startY)
  if (ay < 8 && ax > 12) return abort()
  d.x = e.clientX
  d.y = e.clientY
  setAutoScroll(d.y)
  moved = Math.max(moved, Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY))
  if (raf) return
  raf = requestAnimationFrame(() => {
    raf = 0
    hoverZone.value = hitTest(d.x, d.y)
  })
}

/**
 * 命中判定：几何判定（不用 elementFromPoint）。
 *
 * 为什么换掉 elementFromPoint：它返回的是「视觉最上层」的元素。
 * 装备库是 position:sticky + z-index:5，吸在视口顶部；页面往下滚之后，
 * 背包构造图的上半部分会被压在装备库底下 —— 此时往上拖，指针一进入顶部
 * 就命中装备库（= 取下装备），构造图上那几个分区永远够不着，
 * 于是表现成「只能往下拖，不能往上拖」。
 *
 * 现在的口径：只认可见的投放区矩形，分区优先于装备库，
 * 被吸顶装备库遮住的分区不参与命中（用户看不见的地方不该接住装备）。
 */
function dropRects() {
  const rootEl = document.querySelector('.page.pk')
  if (!rootEl) return { zones: [], lib: null }
  const zones = []
  let lib = null
  rootEl.querySelectorAll('[data-drop]').forEach((el) => {
    const t = el.getAttribute('data-drop') || ''
    // 背包外壳（diagram）不是有效分区：以前落到它上面会写成非法分区，装备就"消失"了
    if (!t || t === 'diagram') return
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) return
    const cs = window.getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return
    const box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
    if (t === '__lib__') lib = box
    else zones.push({ t, box, area: r.width * r.height })
  })
  return { zones, lib }
}
const inside = (b, x, y) => b && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom
/** 两块矩形在垂直方向是否有重叠（用来判断分区是否被吸顶装备库压住） */
const vOverlap = (a, b) => a.top < b.bottom && a.bottom > b.top

function hitTest(x, y) {
  const { zones, lib } = dropRects()
  // 小矩形优先：构造图里的分区比整行列表更精确
  const hit = zones.filter((z) => inside(z.box, x, y)).sort((a, b) => a.area - b.area)
  if (lib && inside(lib, x, y)) {
    // 指针落在装备库上：只有当没有任何分区露在库底下沿之外时才判为"取下装备"
    const free = hit.filter((z) => !vOverlap(z.box, lib))
    return free.length ? free[0].t : '__lib__'
  }
  return hit.length ? hit[0].t : ''
}

function up() {
  off()
  const d = dragging.value
  if (!d) return

  // 位移太小当作点击（点选模式）
  if (moved < 7) {
    dragging.value = null
    hoverZone.value = ''
    tapGear(GEAR_BY_ID[d.id])
    return
  }

  // 拖拽中只在 rAF 里更新高亮；松手这一刻必须按最终坐标同步复算一次，
  // 否则快速甩手会丢掉落点（rAF 还没跑）。
  const z = hitTest(d.x, d.y)
  if (z) {
    commit(d.id, z)
    dragging.value = null
    hoverZone.value = ''
    return
  }
  // 放到空处：回弹
  returning.value = true
  setTimeout(() => {
    returning.value = false
    dragging.value = null
  }, 200)
  hoverZone.value = ''
}

/* ── 点选模式：点装备 → 点仓 ── */
function tapGear(it) {
  selected.value = selected.value === it.id ? '' : it.id
}
function tapZone(zid) {
  if (!selected.value) return
  commit(selected.value, zid)
  selected.value = ''
}

/* ── 一键装包（按建议落位，错开动画） ── */
function autoPack() {
  const { place: plan } = suggestPack()
  // 只补没装的，已装的不动
  const todo = PACK_GEAR.filter((it) => !place.value[it.id] && plan[it.id])
  if (!todo.length) return
  todo.forEach((it, i) => {
    setTimeout(() => {
      place.value[it.id] = plan[it.id]
      persist()
      if (i === todo.length - 1) {
        haptic()
        bumpZone.value = plan[it.id]
        clearTimeout(bumpTimer)
        bumpTimer = setTimeout(() => (bumpZone.value = ''), 700)
      }
    }, i * 45)
  })
}
function clearAll() {
  place.value = {}
  selected.value = ''
  checked.value = {}
  worn.value = {}
  persist()
  saveMap('tzyy:pack-checked', checked.value)
  saveMap('tzyy:pack-worn', worn.value)
  haptic()
}

/* ── 负重数字缓动 ── */
function tween() {
  const target = state.value.totalW
  const cur = shownW.value
  if (Math.abs(target - cur) > 1) shownW.value = cur + (target - cur) * 0.18
  else shownW.value = target
  tweenRaf = requestAnimationFrame(tween)
}

onMounted(() => {
  shownW.value = state.value.totalW
  tweenRaf = requestAnimationFrame(tween)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(tweenRaf)
  clearTimeout(bumpTimer)
  off()
})

onMounted(() => mark('pack'))
</script>

<style scoped>
/* ── 微信版行囊清点与分区弹层 ── */
.checklist-card { margin: 0 0 12px; }
.check-progress { height: 6px; border-radius: 99px; background: var(--card-2); overflow: hidden; margin: 12px 0 7px; }
.check-progress i { display: block; height: 100%; background: var(--accent); border-radius: inherit; transition: width .2s; }
.check-stats { display: flex; gap: 12px; color: var(--txt-2); font-size: 11px; margin-bottom: 8px; }
.check-row { display: flex; align-items: center; gap: 7px; min-height: 38px; border-top: 1px solid var(--line); }
.check-box { width: 22px; height: 22px; border: 1px solid var(--line-strong); border-radius: 6px; background: var(--card-2); color: var(--accent); font-weight: 800; }
.check-box.on { background: var(--accent-soft); border-color: var(--accent); }
.check-emoji { font-size: 19px; }
.check-name { flex: 1; min-width: 0; font-size: 12px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.wear-toggle, .zone-toggle { border: 0; border-radius: 7px; padding: 5px 7px; font-size: 10px; color: var(--txt-2); background: var(--card-2); white-space: nowrap; }
.wear-toggle.on { color: var(--accent); background: var(--accent-soft); }
.zone-toggle { color: var(--accent); }
.picker-mask { position: fixed; inset: 0; z-index: 80; display: flex; align-items: flex-end; background: rgba(0,0,0,.35); }
.picker-sheet { width: 100%; max-width: 480px; margin: 0 auto; background: var(--card); border-radius: 18px 18px 0 0; padding: 18px 16px calc(18px + var(--safe-b)); box-shadow: 0 -8px 30px rgba(0,0,0,.16); }
.picker-zone, .picker-clear { width: 100%; display: flex; justify-content: space-between; align-items: center; border: 0; border-bottom: 1px solid var(--line); background: transparent; color: var(--txt-1); padding: 13px 2px; text-align: left; }
.picker-zone span { font-size: 11px; color: var(--txt-3); }
.picker-clear { color: var(--danger); justify-content: center; margin-top: 6px; }

/* ── 顶栏 ── */
.mini {
  font-size: 12px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--line-strong);
  color: var(--accent);
  background: var(--accent-soft);
}
.mini.dis {
  opacity: 0.35;
}

/* ── 概览 ── */
.ov {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  padding: 13px 14px 12px;
  margin-bottom: 12px;
}
.ov-nums {
  display: flex;
  gap: 6px;
}
.ov-nums .n {
  flex: 1;
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 1px;
}
.ov-nums b {
  font-size: 23px;
  font-weight: 700;
  letter-spacing: -0.5px;
  font-variant-numeric: tabular-nums;
}
.ov-nums i {
  font-style: normal;
  font-size: 12px;
  color: var(--txt-3);
  margin-left: 1px;
}
.ov-nums span {
  width: 100%;
  font-size: 11px;
  color: var(--txt-2);
}

.cg {
  margin-top: 12px;
  padding-top: 11px;
  border-top: 1px solid var(--line);
}
.cg-top {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--txt-2);
  margin-bottom: 6px;
}
.cg-v {
  font-weight: 600;
}
.cg-v.ok {
  color: var(--accent);
}
.cg-v.hi,
.cg-v.lo {
  color: var(--warn);
}
.cg-bar {
  position: relative;
  height: 6px;
  border-radius: 3px;
  background: var(--card-2);
  overflow: visible;
}
.cg-good {
  position: absolute;
  left: 35%;
  width: 25%;
  top: 0;
  bottom: 0;
  background: var(--accent-soft);
  border-radius: 3px;
}
.cg-mark {
  position: absolute;
  top: -3px;
  width: 3px;
  height: 12px;
  border-radius: 2px;
  background: var(--accent);
  margin-left: -1.5px;
  transition: left 0.32s cubic-bezier(0.34, 1.3, 0.64, 1);
  box-shadow: 0 0 0 3px var(--card);
}
.cg-ax {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: var(--txt-3);
  margin-top: 4px;
}

/* ── 微信版同款背包构造图 ── */
.pack-diagram {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  padding: 13px 14px 15px;
  margin-bottom: 12px;
}
.pack-diagram-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 10px;
  font-size: 14px;
  font-weight: 700;
}
.pack-shell {
  position: relative;
  height: 310px;
  overflow: hidden;
  border-radius: 16px;
  background: var(--card-2);
}
.pack-backpack {
  position: absolute;
  left: 18%;
  top: 3%;
  width: 64%;
  height: 88%;
  border-radius: 30% 30% 24% 24% / 12% 12% 10% 10%;
  background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 18%, var(--card)), color-mix(in srgb, var(--accent) 5%, var(--card-2)));
  border: 2px solid color-mix(in srgb, var(--accent) 45%, transparent);
  box-shadow: inset 0 0 0 8px color-mix(in srgb, var(--accent) 5%, transparent), 0 8px 18px color-mix(in srgb, var(--accent) 12%, transparent);
}
.pack-backpack::before,
.pack-backpack::after {
  content: '';
  position: absolute;
  top: 15%;
  width: 12%;
  height: 60%;
  border: 2px solid color-mix(in srgb, var(--accent) 30%, transparent);
  border-radius: 999px;
}
.pack-backpack::before { left: -8%; }
.pack-backpack::after { right: -8%; }
.pack-zone {
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border: 1px dashed color-mix(in srgb, var(--accent) 65%, transparent);
  border-radius: 8px;
  color: var(--txt-1);
  background: color-mix(in srgb, var(--card) 72%, transparent);
  text-align: center;
  transition: background .16s, border-color .16s, transform .16s;
  cursor: pointer;
}
.pack-zone b { font-size: 10px; line-height: 1.2; }
.pack-zone span,
.pack-zone small { font-size: 9px; color: var(--txt-2); line-height: 1.15; }
.pack-zone small { color: var(--txt-3); }
.pack-zone.filled { background: color-mix(in srgb, var(--accent-soft) 72%, var(--card)); }
.pack-zone.hot { border-color: var(--accent); background: var(--accent-soft); transform: scale(1.025); }
.pack-zone.far { border-color: var(--warning, var(--accent)); }

/* ── 背包分区明细 ── */
.bag {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 12px;
}
.zone {
  position: relative;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--card);
  padding: 10px 12px;
  transition: border-color 0.16s, background 0.16s, transform 0.14s;
  overflow: hidden;
}
.zone.far {
  border-style: dashed;
}
.zone.hot {
  border-color: var(--accent);
  background: var(--accent-soft);
  transform: scale(1.012);
}
.zone.over {
  border-color: var(--danger);
}
.zone.bump {
  animation: bump 0.42s cubic-bezier(0.34, 1.4, 0.64, 1);
}
@keyframes bump {
  0% {
    transform: scale(1);
  }
  35% {
    transform: scale(1.028);
    border-color: var(--accent);
  }
  100% {
    transform: scale(1);
  }
}
.z-l {
  display: flex;
  align-items: baseline;
  gap: 7px;
}
.z-nm {
  font-size: 14px;
  font-weight: 600;
}
.z-sub {
  font-size: 11px;
  color: var(--txt-3);
}
.z-r {
  position: absolute;
  top: 10px;
  right: 12px;
  display: flex;
  align-items: center;
  gap: 7px;
}
.z-w {
  font-size: 12px;
  color: var(--txt-2);
  font-variant-numeric: tabular-nums;
}
.z-cap {
  display: block;
  width: 34px;
  height: 3px;
  border-radius: 2px;
  background: var(--card-2);
  overflow: hidden;
}
.z-cap i {
  display: block;
  height: 100%;
  background: var(--accent);
  border-radius: 2px;
  transition: width 0.3s ease;
}
.zone.over .z-cap i {
  background: var(--danger);
}
.z-items {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 9px;
}
.z-empty {
  font-size: 11px;
  color: var(--txt-3);
  margin-top: 7px;
  opacity: 0.65;
}
.zone.hot .z-empty {
  color: var(--accent);
  opacity: 1;
}

/* 包内小药丸 */
.gpill {
  font-size: 11px;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--card-2);
  border: 1px solid var(--line);
  color: var(--txt-1);
  cursor: grab;
  touch-action: none;
  transition: transform 0.12s, border-color 0.12s;
}
.gpill.picked {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}
.gpill:active {
  transform: scale(0.94);
}

/* 装备库：吸顶，拖着不丢视野。拖拽期间取消吸顶 —— 否则它会压住背包构造图的上半部分，
   往上拖全部落空（详见 hitTest 注释）。取消吸顶不改变文档高度，不会引起跳版。 */
.packing-drag .lib {
  position: relative;
  top: auto;
  z-index: 0;
}
.lib {
  position: sticky;
  top: calc(var(--safe-t) + 4px);
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  padding: 9px 11px 10px;
  transition: border-color 0.16s, background 0.16s;
  z-index: 5;
  margin-bottom: 10px;
  box-shadow: var(--shadow);
}
.lib-wrap {
  position: relative;
}
.lib-wrap::after {
  content: '';
  position: absolute;
  right: 0;
  top: 0;
  bottom: 2px;
  width: 26px;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, var(--card));
  border-radius: 0 8px 8px 0;
}
.lib.hot .lib-wrap::after {
  background: linear-gradient(90deg, transparent, var(--card));
}
.lib.hot {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.lib-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 7px;
}
.lib-top .tiny {
  font-weight: 400;
}
.lib-row {
  display: flex;
  flex-wrap: nowrap;
  gap: 5px;
  overflow-x: auto;
  overflow-y: hidden;
  padding-bottom: 2px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.lib-row::-webkit-scrollbar {
  display: none;
}
.gchip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px 3px 4px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card-2);
  font-size: 11px;
  line-height: 1.5;
  cursor: grab;
  flex: none;
  /* 横向手势交给浏览器滚动装备条，竖向留给我们拖拽装包 */
  touch-action: pan-x;
  transition: transform 0.12s, border-color 0.12s, opacity 0.15s;
  user-select: none;
  -webkit-user-select: none;
}
.gchip i {
  width: 15px;
  height: 15px;
  border-radius: 4px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 9px;
  font-weight: 700;
  font-style: normal;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.gchip em {
  font-style: normal;
}
.gchip.picked {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}
.gchip.ghosting {
  opacity: 0.3;
}
.gchip:active {
  transform: scale(0.94);
}

/* 列表进出场 */
.gitem-enter-active {
  animation: pop 0.3s cubic-bezier(0.34, 1.5, 0.64, 1);
}
.gitem-leave-active {
  animation: pop 0.16s reverse;
  position: absolute;
}
@keyframes pop {
  0% {
    opacity: 0;
    transform: scale(0.5) translateY(6px);
  }
  100% {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

/* 提示 */
.tips {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.tip {
  display: flex;
  gap: 8px;
  font-size: 12px;
  line-height: 1.6;
  padding: 9px 11px;
  border-radius: 10px;
  background: var(--card);
  border: 1px solid var(--line);
  color: var(--txt-2);
}
.tip .dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  margin-top: 7px;
  flex: none;
  background: var(--txt-3);
}
.tip.warn {
  border-color: var(--line-strong);
  color: var(--txt-1);
}
.tip.warn .dot {
  background: var(--warn);
}
.tip.ok .dot {
  background: var(--accent);
}
.tip.ok {
  color: var(--txt-1);
}
</style>

<style>
/* 拖拽幽灵（Teleport 到 body，不能用 scoped） */
.ghost {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 9999;
  pointer-events: none;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--accent);
  color: var(--accent-ink);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.42);
  will-change: transform;
  display: flex;
  align-items: center;
  gap: 6px;
}
.ghost i {
  font-style: normal;
  font-size: 11px;
  opacity: 0.75;
}
.ghost.back {
  transition: transform 0.2s cubic-bezier(0.34, 1.4, 0.64, 1);
  opacity: 0.6;
}
</style>
