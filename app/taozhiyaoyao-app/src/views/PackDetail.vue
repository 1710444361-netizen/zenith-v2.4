<template>
  <div class="page pd">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">行囊详情</div>
    </div>

    <template v-if="pack">
      <!-- ── 头部 ── -->
      <div class="pd-head">
        <div class="pd-name">{{ pack.name }}</div>
        <div class="pd-sub">
          {{ pack.tripTypeName }}<span v-if="pack.daysToGo != null"> · 还有 {{ pack.daysToGo }} 天</span> · 共 {{ itemCount }} 项
        </div>
      </div>

      <!-- ── 背负总览：Headspace 风 3 块大色块瓷砖 ── -->
      <div class="pd-load-grid">
        <div class="pd-load-hero">
          <div class="ld-cap">总负重</div>
          <div class="ld-num">{{ totalWeightKg }}<span class="ld-unit">kg</span></div>
          <div class="ld-sub">{{ itemCount }} 件装备 · {{ pack.tripTypeName }}</div>
          <div class="ld-bar"><div class="ld-bar-fill" :style="barStyle"></div></div>
        </div>
        <div class="pd-load-tiles">
          <div class="plt tile-mint">
            <div class="plt-cap">基础 + 补给</div>
            <div class="plt-num">{{ baseSuppliesKg }}<span class="plt-unit">kg</span></div>
            <div class="plt-sub">不含穿戴{{ wornWeightKg !== '0.00' ? ' · 穿戴 ' + wornWeightKg + 'kg' : '' }}</div>
          </div>
          <div class="plt tile-sky">
            <div class="plt-cap">收纳体积</div>
            <div class="plt-num">{{ packCapacity }}<span class="plt-unit">L</span></div>
            <div class="plt-sub">当前 {{ capacityPct }}%</div>
          </div>
        </div>
      </div>

      <!-- ── 手动装包 ── -->
      <div class="card pd-pack-card">
        <div class="row-between">
          <div class="pd-sec-title"><TIcon name="backpack" /> 手动装包</div>
          <button class="btn btn-ghost btn-sm" type="button" @click="resetZones">重置分区</button>
        </div>

        <div class="pd-pack-meta">
          <button class="meta-cell" type="button" @click="editCapacity">
            <span class="meta-num">{{ packCapacity }}</span>
            <span class="meta-unit">L 容量</span>
          </button>
          <button class="meta-cell" type="button" @click="editBodyWeight">
            <span class="meta-num">{{ bodyWeightKg }}</span>
            <span class="meta-unit">kg 体重</span>
          </button>
        </div>

        <!-- 折叠收纳体积 -->
        <div v-if="volumeTotalL > 0" class="pd-volume">
          <div class="row-between">
            <div class="vol-title">折叠收纳体积</div>
            <div class="vol-cap" :class="{ warn: capacityWarn }">{{ capacityPct }}% · {{ capacityStatus }}</div>
          </div>
          <div class="vol-bar">
            <div class="vol-fill" :class="{ warn: capacityWarn }" :style="{ width: Math.min(100, capacityPct) + '%' }"></div>
          </div>
          <div class="vol-num">
            {{ volumeTotalL }} L<span v-if="volumeUnknownCount > 0" class="vol-est"> · 估算 {{ volumeUnknownCount }} 项</span>
          </div>
          <div v-if="volumeBreakdown.length" class="vol-list">
            <div v-for="b in volumeBreakdown" :key="b.name" class="vol-row">
              <span class="vol-name ellipsis">{{ b.name }} ×{{ b.qty }}</span>
              <span class="vol-sub">{{ b.subText }}</span>
            </div>
          </div>
        </div>

        <div class="pd-pack-hint">
          <span class="ph-icon">i</span>
          <span class="ph-text">点装备可查看／编辑详情；点右侧分区标签快速分配。系统只给文字建议，装包由你决定。</span>
        </div>

        <!-- 7 个分区（点击分区也可直接把这件装备放进去） -->
        <div class="pack-canvas">
          <div class="pack-back"></div>
          <div
            v-for="z in zones"
            :key="z.key"
            class="pack-zone"
            :class="{ 'has-items': z.count > 0, hot: hoverZone === z.key }"
            :data-drop="z.key"
            :style="{ left: z.x + '%', top: z.y + '%', width: z.w + '%', height: z.h + '%', borderColor: z.color }"
            @click="tapZoneCell(z.key)"
          >
            <span class="pz-name" :style="{ color: z.color }">{{ z.name }}</span>
            <div class="pz-stats">
              <span class="pz-count">{{ z.count }} 件</span>
              <span class="pz-weight">{{ z.weightG }}g</span>
              <span v-if="z.capL > 0" class="pz-cap" :class="{ over: z.over }">{{ z.usedL }}/{{ z.capL }}L · {{ z.fillPct }}%</span>
              <span v-else-if="z.usedL > 0" class="pz-cap">{{ z.usedL }}L</span>
            </div>
            <span class="pz-use">{{ z.use }}</span>
          </div>
        </div>

        <!-- 重心尺（Packing 版同款：动态标记 + 理想区间 35%~60%） -->
        <div class="pd-balance">
          <div class="row cg-top">
            <span class="pd-balance-label">重心</span>
            <span class="cg-v" :class="cgLv.cls">{{ cgLv.txt }}</span>
            <button class="cg-auto" type="button" @click="autoBalance">⚡ 一键调节重心</button>
          </div>
          <div class="cg-bar">
            <span class="cg-good"></span>
            <span class="cg-mark" :style="{ left: cgPct + '%' }"></span>
          </div>
          <div class="cg-ax"><span>上</span><span>底</span></div>
          <div class="pd-balance-note">{{ balanceNote }}</div>
        </div>
      </div>

      <!-- ── 装备列表 ── -->
      <div class="card pd-tray-card">
        <div class="row-between pd-tray-head">
          <div class="pd-sec-title"><TIcon name="package" /> 装备（点 ▼ 分配到分区）</div>
          <span class="pd-small">{{ items.length }} 件 · 未分配 {{ unassignedCount }}</span>
        </div>
        <div class="pd-tray" data-drop="unassigned" :class="{ hot: hoverZone === 'unassigned' }">
          <div
            v-for="it in items"
            :key="it.id"
            class="item-pill"
            :class="{ unassigned: it.zone === 'unassigned', picked: selectedId === it.id, ghosting: dragging && dragging.id === it.id }"
            @pointerdown="dragDown($event, it)"
          >
            <div class="ip-left" @click.stop="goGear(it.id)">
              <div class="ip-name"><span class="ip-emoji">{{ it.iconEmoji }}</span> {{ it.name }}<span v-if="it.qty > 1" class="pd-small"> ×{{ it.qty }}</span></div>
              <div class="ip-meta">{{ it.weightG }}g · {{ it.volumeMl }}ml</div>
            </div>
            <button class="ip-worn" type="button" :class="{ on: it.worn }" @click.stop="toggleWorn(it.id)">{{ it.worn ? '穿戴' : '背负' }}</button>
            <button class="ip-zone" type="button" :style="{ background: it.zoneColor }" @click.stop="openZonePicker(it.id)">{{ it.zoneName }} ▾</button>
            <button class="ip-rm" type="button" title="从行囊移除" @click.stop="removeItem(it)">×</button>
          </div>
          <div v-if="!items.length" class="pd-empty-tray">还没有装备，请从下方添加</div>
        </div>
      </div>

      <!-- ── 清单进度 ── -->
      <div class="card">
        <div class="row-between pd-tray-head">
          <span class="pd-sec-title">清单进度 {{ progress }}%</span>
          <button class="btn btn-ghost btn-sm" type="button" @click="resetPack">重置清点</button>
        </div>
        <div class="pd-progress"><div class="pd-progress-fill" :style="{ width: progress + '%' }"></div></div>
        <div class="pd-stats">
          <span class="pd-stat ok">已打包 {{ stats.packed }}</span>
          <span class="pd-stat">待处理 {{ stats.pending }}</span>
          <span v-if="stats.buy_local" class="pd-stat">当地买 {{ stats.buy_local }}</span>
          <span v-if="stats.arranged" class="pd-stat">已安排 {{ stats.arranged }}</span>
          <span v-if="stats.missing" class="pd-stat warn">缺失 {{ stats.missing }}</span>
        </div>
      </div>

      <!-- ── 分组清单 ── -->
      <div v-for="gr in groups" :key="gr.key" class="card pd-group">
        <div class="row-between pd-group-head">
          <div class="row">
            <span class="legend-dot" :style="{ background: gr.color }"></span>
            <span class="pd-group-name">{{ gr.name }}</span>
          </div>
          <span class="pd-small">{{ gr.weightKg }}kg</span>
        </div>
        <div v-for="it in gr.items" :key="it.gearId" class="pd-item">
          <button class="pd-check" type="button" :class="{ on: it.checked }" @click="toggleCheck(it.gearId)"><TIcon v-if="it.checked" name="check" :size="15" /></button>
          <span class="pd-item-emoji" @click="goGear(it.gearId)">{{ it.iconEmoji }}</span>
          <div class="col flex-1" @click="goGear(it.gearId)">
            <div class="pd-item-name">{{ it.name }}<span v-if="it.qty > 1" class="pd-small"> ×{{ it.qty }}</span></div>
            <div class="pd-small">{{ it.brand }} · {{ it.weightG }}g</div>
          </div>
          <span class="pd-item-status" :style="{ color: it.statusColor }">{{ it.statusName }}</span>
        </div>
      </div>

      <!-- ── 添加装备 ── -->
      <button class="btn btn-block pd-add" type="button" @click="openPicker">＋ 添加装备</button>
      <div class="foot-blank"></div>
    </template>

    <div v-else class="card muted">
      行囊不存在或已删除。<span class="lnk" @click="back">返回装备页 ›</span>
    </div>

    <!-- ── 添加装备弹层 ── -->
    <Teleport to="body">
      <div v-if="showPicker" class="pd-mask" @click.self="closePicker">
        <div class="picker-sheet">
          <div class="row-between picker-head">
            <span class="pd-sec-title">从我的装备库添加</span>
            <button class="pd-small close-txt" type="button" @click="closePicker">关闭</button>
          </div>
          <div class="picker-list">
            <div v-for="g in availableGear" :key="g.id" class="picker-item" @click="pickGear(g.id)">
              <span class="pd-item-emoji">{{ g.iconEmoji }}</span>
              <div class="col flex-1">
                <div class="pd-item-name">{{ g.name }}</div>
                <div class="pd-small">{{ g.brand }} · {{ g.weightG }}g</div>
              </div>
              <span class="chip chip-accent">＋ 加入</span>
            </div>
            <div v-if="!availableGear.length" class="pd-empty-tray">我的装备库已全部加入行囊</div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ── 分区选择弹层 ── -->
    <Teleport to="body">
      <div v-if="zonePickerShow" class="pd-mask" @click.self="closeZonePicker">
        <div class="picker-sheet">
          <div class="zpicker-title">分配到分区</div>
          <div class="zpicker-grid">
            <button
              v-for="z in zones"
              :key="z.key"
              class="zpicker-cell"
              type="button"
              :class="{ on: zonePickerCurrent === z.key }"
              @click="pickZone(z.key)"
            >
              <span class="zp-dot" :style="{ background: z.color }"></span>
              <span class="zp-name">{{ z.name }}</span>
              <span class="zp-use">{{ z.use }}</span>
              <span v-if="zonePickerCurrent === z.key" class="zp-cur">当前 · 点此取消</span>
            </button>
          </div>
          <div v-if="zonePickerCurrent !== 'unassigned'" class="zpicker-clear" @click="clearZone">取消该装备的分区分配</div>
          <div class="zpicker-cancel" @click="closeZonePicker">取消</div>
        </div>
      </div>
    </Teleport>

    <!-- ── 拖拽幽灵 ── -->
    <Teleport to="body">
      <div v-if="dragging" class="ghost" :class="{ back: returning }" :style="ghostStyle">
        <i>{{ dragging.iconEmoji }}</i>{{ dragging.name }}
      </div>
    </Teleport>
  </div>
</template>

<script setup>
/**
 * 1:1 复刻微信版 pages/pack-detail（wxml 216 行 / js 482 行）。
 *
 * 与微信版对齐的三件事：
 *   1. 入口带 id —— 微信版 gear.js 有 4 处 navigateTo(`pack-detail?id=`)，App 侧
 *      同样从 /pack-detail?id=<packId> 进入，数据读 dao.daoGearPack.findById。
 *   2. 数据模型走真身 —— dao.daoGearPack（items:[{gearId,qty,status}] / wornItems[] /
 *      zoneAssignments{}），而不是 App 早先自创的 tzyy:pack 扁平映射。
 *      这样穿戴不计背负、清点五态、分区持久化才与微信版口径一致。
 *   3. 弹层一律 Teleport 到 body：.page 的 page-in 动画结束后会残留 transform，
 *      会让 position:fixed 后代改以 .page 为包含块，弹层就会跟着滚走。
 */
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { dao, gear, gearVolume, util, emojiMap, biz, call } from '../bridge.js'
import TIcon from '../components/TIcon.vue'

const route = useRoute()
const router = useRouter()
const back = () => safeBack('/gear')
const goGear = (id) => router.push('/gear-detail?id=' + id + '&packId=' + packId.value)

/* ── 背包装箱分区（与微信版 pack-detail.js:16 PACK_ZONES 逐字段一致） ── */
const ZONES_DEF = [
  { key: 'bottom', name: '底部睡袋仓', color: '#FB923C', share: 0.18, use: '轻而蓬松的睡袋、羽绒服，先塞底并压实', x: 15, y: 81, w: 70, h: 17 },
  { key: 'core', name: '核心贴背区', color: '#FF5A5F', share: 0.26, use: '重物贴背偏上（水、食物、炉具、技术装备），让重心贴近背部', x: 15, y: 35, w: 70, h: 23 },
  { key: 'mid', name: '主仓中部', color: '#FACC15', share: 0.2, use: '中等重量的备用衣物、炊具，用来填满重物的空隙', x: 15, y: 60, w: 70, h: 19 },
  { key: 'top', name: '主仓上部', color: '#3FC970', share: 0.16, use: '途中常用：雨衣、保暖层、零食；怕压的电子设备也放这里', x: 15, y: 15, w: 70, h: 18 },
  { key: 'lid', name: '顶包', color: '#3FC970', share: 0.1, use: '随手取用：证件、手机、钥匙、能量胶、头灯、急救小包', x: 18, y: 2, w: 64, h: 11 },
  { key: 'outside', name: '外挂', color: '#FB923C', share: 0, use: '硬物、尖锐、潮湿件：防潮垫、冰爪、登山杖、绳索、湿帐篷', x: 88, y: 42, w: 11, h: 32 },
  { key: 'hipbelt', name: '腰包 / 肩带', color: '#00A844', share: 0, use: '行进中取用：手机、能量胶、相机、纸巾', x: 2, y: 64, w: 11, h: 13 },
]
const ZONE_COLORS = {}
ZONES_DEF.forEach((z) => { ZONE_COLORS[z.key] = z.color })
ZONE_COLORS.unassigned = '#5C6270'
const zoneNameOf = (k) => {
  if (!k || k === 'unassigned') return '未分配'
  const z = ZONES_DEF.find((x) => x.key === k)
  return z ? z.name : '未分配'
}

/* ── 状态 ── */
const packId = ref('')
const pack = ref(null)
const items = ref([])
const zones = ref(ZONES_DEF.map((z) => ({ ...z, count: 0, weightG: 0, volumeL: 0, usedL: 0, capL: 0, fillPct: 0, over: false })))
const groups = ref([])
const stats = ref({ packed: 0, pending: 0, buy_local: 0, arranged: 0, missing: 0, total: 0 })
const progress = ref(0)
const itemCount = ref(0)
const unassignedCount = ref(0)
const totalWeightKg = ref('0.00')
const baseSuppliesKg = ref('0.00')
const wornWeightKg = ref('0.00')
const barStyle = ref({ background: 'var(--card-3)', width: '0%' })
const balanceVerdict = ref('待分配')
const balanceNote = ref('拖动下方装备到背包分区来评估重心')

const capacityPct = ref(0)
const capacityStatus = ref('')
const capacityWarn = ref(false)
const volumeTotalL = ref(0)
const volumeBreakdown = ref([])
const volumeUnknownCount = ref(0)

const packCapacity = ref(65)
const bodyWeightKg = ref(70)
const settings = reactive({ packCapacityL: 0, bodyWeightKg: 0 })

const showPicker = ref(false)
const availableGear = ref([])
const zonePickerShow = ref(false)
const zonePickerItemId = ref(null)
const zonePickerCurrent = ref('unassigned')

/* ── 拖拽 / 点选 / 重心（移植自 Packing.vue，口径一致） ── */
const dragging = ref(null)
const returning = ref(false)
const hoverZone = ref('')
const selectedId = ref(null)
const cgValue = ref(0)          // 0=最上 1=最底；理想区间 0.35~0.6

/* 各分区的高度权重：与构造图 y 坐标对应的物理重心位置 */
const ZONE_CG = { lid: 0.06, top: 0.2, core: 0.38, mid: 0.62, bottom: 0.88, outside: 0.55, hipbelt: 0.5 }

function haptic() {
  try { navigator.vibrate && navigator.vibrate(12) } catch (e) {}
}

/* ── wx 小工具（与其它页同形态，全部兜底） ── */
const wxToast = (title) => { try { window.wx.showToast({ title: title, icon: 'none' }) } catch (e) {} }
const wxModal = (opts) => { try { return window.wx.showModal(opts) } catch (e) { return Promise.resolve({ confirm: false }) } }
const readSettings = () => {
  try { return window.wx.getStorageSync('settings') || {} } catch (e) { return {} }
}
const writeSettings = (patch) => {
  try {
    const s = Object.assign({}, readSettings(), patch)
    window.wx.setStorageSync('settings', s)
  } catch (e) {}
}
const asList = (v, dft) => (Array.isArray(v) && v.length ? v : dft)

/* ── 装载 ── */
function loadPack() {
  const p = call(() => dao.daoGearPack.findById(packId.value), null)
  if (!p) { pack.value = null; return }
  pack.value = {
    name: p.name || '未命名行囊',
    tripTypeName: call(() => util.activityOf(p.tripType).name, '徒步', p.tripType),
    daysToGo: p.daysToGo != null ? p.daysToGo : null,
  }

  const totalG = call(() => gear.packTotalWeightG(p), 0)
  const segments = call(() => gear.packGroupWeight(p), []) || []
  const suppliesSeg = segments.find((s) => s.key === 'supplies')
  const suppliesG = suppliesSeg ? suppliesSeg.weightG : 0

  /* 穿戴：pack.wornItems 里的装备不计入背负（微信版同口径） */
  const wornItems = Array.isArray(p.wornItems) ? p.wornItems : []
  let wornG = 0
  ;(p.items || []).forEach((row) => {
    if (wornItems.indexOf(row.gearId) < 0) return
    const g = call(() => dao.daoGearItem.findById(row.gearId), null)
    if (g) wornG += (g.weightG || 0) * (row.qty || 1)
  })

  const saved = p.zoneAssignments || {}
  items.value = (p.items || [])
    .map((row) => {
      const g = call(() => dao.daoGearItem.findById(row.gearId), null)
      if (!g) return null
      const zk = saved[g.id] || 'unassigned'
      const catIcon = call(() => gear.categoryOf(g.category).icon, 'backpack', g.category)
      const iconName = call(() => emojiMap.toIcon(g.iconName || g.emoji), null) || catIcon
      return {
        id: g.id,
        name: g.name,
        iconName: iconName,
        iconEmoji: call(() => emojiMap.toEmoji(iconName), '🎒', iconName),
        weightG: g.weightG || 0,
        volumeMl: g.volumeMl || 0,
        category: g.category || '',
        packGroup: g.packGroup || '',
        qty: row.qty || g.qty || 1,
        worn: wornItems.indexOf(g.id) >= 0,
        zone: zk,
        zoneName: zoneNameOf(zk),
        zoneColor: ZONE_COLORS[zk] || ZONE_COLORS.unassigned,
      }
    })
    .filter(Boolean)

  /* 折叠收纳体积 */
  const allGear = call(() => dao.daoGearItem.list(), []) || []
  const vol = call(() => gearVolume.calcPackVolume(p.items, allGear), { totalL: 0, breakdown: [], unknownCount: 0 }) || {}
  volumeTotalL.value = Math.round((vol.totalL || 0) * 10) / 10
  volumeUnknownCount.value = vol.unknownCount || 0
  volumeBreakdown.value = (vol.breakdown || []).map((b) => ({
    ...b,
    subText: b.subMl < 1000 ? b.subMl + ' ml' : (b.subMl / 1000).toFixed(1) + ' L',
  }))
  const capEval = call(() => gearVolume.evaluateCapacity(vol.totalL || 0, packCapacity.value), { pct: 0, status: '', warn: false }) || {}
  capacityPct.value = capEval.pct || 0
  capacityStatus.value = capEval.status || ''
  capacityWarn.value = !!capEval.warn

  totalWeightKg.value = ((totalG - wornG) / 1000).toFixed(2)
  baseSuppliesKg.value = ((totalG - wornG) / 1000).toFixed(2)
  wornWeightKg.value = (wornG / 1000).toFixed(2)
  barStyle.value = buildBarStyle(segments, totalG)

  itemCount.value = (p.items || []).length
  progress.value = call(() => gear.packProgress(p), 0)
  stats.value = call(() => gear.packStats(p), stats.value) || stats.value
  groups.value = call(() => gear.packGroupedItems(p), []) || []

  recomputeZoneStats()
  recomputeBalance()
}

/** 山海轻行式横向分段占比条：按分组颜色画出整条负重构成 */
function buildBarStyle(segments, totalG) {
  if (!segments.length || !totalG) return { background: 'var(--card-3)', width: '0%' }
  let acc = 0
  const stops = segments.map((s) => {
    const start = acc / totalG * 100
    acc += s.weightG
    const end = acc / totalG * 100
    return `${s.color} ${start.toFixed(2)}% ${end.toFixed(2)}%`
  })
  return { background: `linear-gradient(90deg, ${stops.join(',')})`, width: '100%' }
}

function recomputeZoneStats() {
  const zs = ZONES_DEF.map((z) => ({ ...z, count: 0, weightG: 0, volumeL: 0 }))
  let un = 0
  items.value.forEach((it) => {
    if (it.zone === 'unassigned') { un++; return }
    const z = zs.find((x) => x.key === it.zone)
    if (!z) return
    z.count += 1
    z.weightG += it.weightG
    z.volumeL += (it.volumeMl || 0) / 1000
  })
  const cap = packCapacity.value
  zs.forEach((z) => {
    z.usedL = Math.round(z.volumeL * 10) / 10
    z.capL = z.share > 0 ? Math.round(z.share * cap * 10) / 10 : 0
    z.fillPct = z.capL > 0 ? Math.round(z.volumeL / z.capL * 100) : 0
    z.over = z.capL > 0 && z.volumeL > z.capL
  })
  zones.value = zs
  unassignedCount.value = un
}

function recomputeBalance() {
  const acc = {}
  let total = 0
  items.value.forEach((it) => {
    if (it.zone === 'unassigned') return
    acc[it.zone] = (acc[it.zone] || 0) + it.weightG
    total += it.weightG
  })
  if (total === 0) {
    cgValue.value = 0
    balanceVerdict.value = '待分配'
    balanceNote.value = '拖动下方装备到背包分区来评估重心'
    return
  }
  /* 物理重心：按分区高度权重加权平均（0=顶 1=底），理想 0.35~0.6 */
  let weighted = 0
  Object.keys(acc).forEach((zk) => { weighted += acc[zk] * (ZONE_CG[zk] != null ? ZONE_CG[zk] : 0.5) })
  cgValue.value = weighted / total

  const corePct = Math.round((acc.core || 0) / total * 100)
  const topPct = Math.round(((acc.top || 0) + (acc.lid || 0) + (acc.hipbelt || 0)) / total * 100)
  const bottomPct = Math.round((acc.bottom || 0) / total * 100)
  const midPct = Math.round((acc.mid || 0) / total * 100)
  const c = cgValue.value
  if (c < 0.35) {
    balanceVerdict.value = '重心偏高'
    balanceNote.value = `上部 ${topPct}% 偏重，技术地形易后仰，把重物下移到核心贴背区`
  } else if (c > 0.6) {
    balanceVerdict.value = '重心偏低'
    balanceNote.value = `底部 ${bottomPct}% 偏重，平路稳但爬坡费劲，重物上移贴近背部`
  } else if (corePct < 35) {
    balanceVerdict.value = '重物偏散'
    balanceNote.value = `贴背区仅 ${corePct}%，背包会晃动，把水／食物／炉具集中到核心贴背区`
  } else if (corePct > 75) {
    balanceVerdict.value = '贴背过满'
    balanceNote.value = `贴背区 ${corePct}%，可能有硬物顶背，尖锐件改外挂`
  } else {
    balanceVerdict.value = '重心良好'
    balanceNote.value = `贴背 ${corePct}% / 上 ${topPct}% / 中 ${midPct}% / 下 ${bottomPct}%，分布合理`
  }
}

const cgPct = computed(() => Math.round(Math.min(1, Math.max(0, cgValue.value)) * 100))
const cgLv = computed(() => {
  /* 一件都没分配分区时谈不上重心，与文字评估「待分配」保持一致 */
  const assigned = items.value.some((it) => it.zone !== 'unassigned')
  if (!items.value.length || !assigned) return { txt: '待分配', cls: '' }
  const c = cgValue.value
  if (c < 0.35) return { txt: '偏高', cls: 'hi' }
  if (c > 0.6) return { txt: '偏低', cls: 'lo' }
  return { txt: '居中', cls: 'ok' }
})

/* ── 一键调节重心：容量约束内的贪心搬移，把 cg 拉回 0.35~0.6 ── */
function autoBalance() {
  const assigned = items.value.filter((it) => it.zone !== 'unassigned')
  if (!assigned.length) { wxToast('先给装备分配分区'); return }
  const capOf = (zk) => {
    const z = zones.value.find((x) => x.key === zk)
    return z && z.capL > 0 ? z.capL : Infinity
  }
  const usedOf = (list) => {
    const u = {}
    list.forEach((it) => { if (it.zone !== 'unassigned') u[it.zone] = (u[it.zone] || 0) + (it.volumeMl || 0) / 1000 })
    return u
  }
  let list = assigned.map((it) => ({ ...it }))
  const cgOf = (l) => {
    const acc = {}
    let total = 0
    l.forEach((it) => { acc[it.zone] = (acc[it.zone] || 0) + it.weightG; total += it.weightG })
    if (!total) return 0.5
    let w = 0
    Object.keys(acc).forEach((zk) => { w += acc[zk] * (ZONE_CG[zk] != null ? ZONE_CG[zk] : 0.5) })
    return w / total
  }
  /* 重物优先搬：影响重心的总是大件 */
  const order = () => list.slice().sort((a, b) => b.weightG - a.weightG)
  const DOWN = ['lid', 'top', 'hipbelt']        // 偏高时：从上往下搬
  const UP = ['bottom', 'mid']                  // 偏低时：从下往上搬
  let moved = 0
  for (let step = 0; step < 16; step++) {
    const cg = cgOf(list)
    if (cg >= 0.35 && cg <= 0.6) break
    const used = usedOf(list)
    const fits = (it, zk) => (used[zk] || 0) + (it.volumeMl || 0) / 1000 <= capOf(zk) + 0.001
    let done = false
    if (cg < 0.35) {
      /* 重心偏高：把上部最重的件往核心/中部挪 */
      for (const it of order()) {
        if (DOWN.indexOf(it.zone) < 0) continue
        for (const to of ['core', 'mid', 'bottom']) {
          if (to === it.zone) continue
          if (!fits(it, to)) continue
          used[it.zone] -= (it.volumeMl || 0) / 1000
          it.zone = to
          used[to] = (used[to] || 0) + (it.volumeMl || 0) / 1000
          moved++; done = true
          break
        }
        if (done) break
      }
    } else {
      /* 重心偏低：把底部最重的件往核心/上部挪 */
      for (const it of order()) {
        if (UP.indexOf(it.zone) < 0) continue
        for (const to of ['core', 'top', 'lid']) {
          if (to === it.zone) continue
          if (!fits(it, to)) continue
          used[it.zone] -= (it.volumeMl || 0) / 1000
          it.zone = to
          used[to] = (used[to] || 0) + (it.volumeMl || 0) / 1000
          moved++; done = true
          break
        }
        if (done) break
      }
    }
    if (!done) break   // 没有一件能再搬：容量约束到头了
  }
  if (!moved) { wxToast('已经是最优分布'); return }
  items.value = items.value.map((it) => {
    const nm = list.find((x) => x.id === it.id)
    return nm ? { ...it, zone: nm.zone, zoneName: zoneNameOf(nm.zone), zoneColor: ZONE_COLORS[nm.zone] || ZONE_COLORS.unassigned } : it
  })
  recomputeZoneStats()
  recomputeBalance()
  persistZones()
  haptic()
  const c = cgValue.value
  wxToast(c >= 0.35 && c <= 0.6 ? '重心已调回理想区间' : '已尽量优化：重心 ' + cgPct.value + '%')
}

/* ── 穿戴标记 ── */
function toggleWorn(gearId) {
  const p = call(() => dao.daoGearPack.findById(packId.value), null)
  if (!p) return
  const worn = Array.isArray(p.wornItems) ? p.wornItems.slice() : []
  const i = worn.indexOf(gearId)
  if (i >= 0) worn.splice(i, 1)
  else worn.push(gearId)
  call(() => dao.daoGearPack.update(p.id, { wornItems: worn }), null)
  loadPack()
}

/* ── 分区分配 ── */
function openZonePicker(itemId) {
  const cur = items.value.find((it) => it.id === itemId)
  zonePickerItemId.value = itemId
  zonePickerCurrent.value = cur && cur.zone ? cur.zone : 'unassigned'
  zonePickerShow.value = true
}
function closeZonePicker() {
  zonePickerShow.value = false
  zonePickerItemId.value = null
}
function assignZone(itemId, zk) {
  items.value = items.value.map((it) => (it.id === itemId
    ? { ...it, zone: zk, zoneName: zoneNameOf(zk), zoneColor: ZONE_COLORS[zk] || ZONE_COLORS.unassigned }
    : it))
  zonePickerShow.value = false
  zonePickerItemId.value = null
  recomputeZoneStats()
  recomputeBalance()
  persistZones()
}
/** 点当前已选的那个分区 = 取消分配（微信版明确定义的"选了还能反悔"） */
function pickZone(zk) {
  const itemId = zonePickerItemId.value
  if (!itemId) return
  if (zk && zk === zonePickerCurrent.value) zk = 'unassigned'
  assignZone(itemId, zk)
}
function clearZone() {
  const itemId = zonePickerItemId.value
  if (!itemId) return
  assignZone(itemId, 'unassigned')
  wxToast('已取消分区')
}
/** 点构造图上的分区：把选中的装备放进去（拖拽点选两用） */
function tapZoneCell(zk) {
  const itemId = zonePickerItemId.value || selectedId.value
  if (!itemId) { wxToast('先点一件装备，再点分区'); return }
  selectedId.value = null
  assignZone(itemId, zk)
}
function persistZones() {
  const map = {}
  items.value.forEach((it) => { if (it.zone && it.zone !== 'unassigned') map[it.id] = it.zone })
  call(() => dao.daoGearPack.update(packId.value, { zoneAssignments: map }), null)
}

/* ── 拖拽（Pointer Events，移植自 Packing.vue：命中判定只用可见矩形） ── */
let dragRaf = 0
let autoRaf = 0
let autoDir = 0
let startX = 0
let startY = 0
let movedDist = 0

function autoTick() {
  if (!dragging.value || !autoDir) { autoRaf = 0; return }
  window.scrollBy(0, autoDir * 11)
  autoRaf = requestAnimationFrame(autoTick)
}
function setAutoScroll(y) {
  const h = window.innerHeight
  autoDir = y > h - 84 ? 1 : y < 104 ? -1 : 0
  if (autoDir && !autoRaf) autoRaf = requestAnimationFrame(autoTick)
}
function dragDown(e, item) {
  if (e.button && e.button !== 0) return
  const el = e.currentTarget
  const r = el.getBoundingClientRect()
  startX = e.clientX
  startY = e.clientY
  movedDist = 0
  dragging.value = {
    id: item.id, name: item.name, iconEmoji: item.iconEmoji,
    x: e.clientX, y: e.clientY,
    dx: e.clientX - r.left, dy: e.clientY - r.top,
    w: Math.max(96, r.width), sx: r.left, sy: r.top,
  }
  returning.value = false
  window.addEventListener('pointermove', dragMove, { passive: true })
  window.addEventListener('pointerup', dragUp)
  window.addEventListener('pointercancel', dragAbort)
}
function dragAbort() {
  dragOff()
  dragging.value = null
  hoverZone.value = ''
}
function dragOff() {
  autoDir = 0
  cancelAnimationFrame(autoRaf)
  autoRaf = 0
  window.removeEventListener('pointermove', dragMove)
  window.removeEventListener('pointerup', dragUp)
  window.removeEventListener('pointercancel', dragAbort)
}
function dragMove(e) {
  const d = dragging.value
  if (!d) return
  /* 明显横滑（翻列表）而不是竖向拖拽：放弃本次拖拽 */
  const ax = Math.abs(e.clientX - startX)
  const ay = Math.abs(e.clientY - startY)
  if (ay < 8 && ax > 12) return dragAbort()
  d.x = e.clientX
  d.y = e.clientY
  setAutoScroll(d.y)
  movedDist = Math.max(movedDist, ax + ay)
  if (dragRaf) return
  dragRaf = requestAnimationFrame(() => {
    dragRaf = 0
    hoverZone.value = dragHit(d.x, d.y)
  })
}
function dragDropRects() {
  const rootEl = document.querySelector('.page.pd')
  const zones = []
  let un = null
  if (rootEl) {
    rootEl.querySelectorAll('[data-drop]').forEach((el) => {
      const t = el.getAttribute('data-drop') || ''
      const r = el.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) return
      const cs = window.getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return
      const box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      if (t === 'unassigned') un = box
      else zones.push({ t, box, area: r.width * r.height })
    })
  }
  return { zones, un }
}
const insideBox = (b, x, y) => b && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom
function dragHit(x, y) {
  const { zones, un } = dragDropRects()
  const hit = zones.filter((z) => insideBox(z.box, x, y)).sort((a, b) => a.area - b.area)
  if (un && insideBox(un, x, y)) return hit.length ? hit[0].t : 'unassigned'
  return hit.length ? hit[0].t : ''
}
function dragUp() {
  dragOff()
  const d = dragging.value
  if (!d) return
  /* 位移太小＝点选：选中它，下一步点分区落位 */
  if (movedDist < 7) {
    dragging.value = null
    hoverZone.value = ''
    selectedId.value = selectedId.value === d.id ? null : d.id
    return
  }
  const z = dragHit(d.x, d.y)
  dragging.value = null
  hoverZone.value = ''
  if (z) {
    assignZone(d.id, z)
    selectedId.value = null
    haptic()
  } else {
    /* 放到空处：回弹 */
    returning.value = true
    setTimeout(() => { returning.value = false }, 200)
  }
}
const ghostStyle = computed(() => {
  const d = dragging.value
  if (!d) return {}
  if (returning.value) {
    return { transform: `translate3d(${d.sx}px, ${d.sy}px, 0) scale(1)`, width: d.w + 'px' }
  }
  return {
    transform: `translate3d(${d.x - d.dx}px, ${d.y - d.dy}px, 0) scale(1.06) rotate(-1.5deg)`,
    width: d.w + 'px',
  }
})

/* ── 从行囊移除装备 ── */
async function removeItem(it) {
  const r = await wxModal({
    title: '移除装备',
    content: `把「${it.name}」从行囊移除？装备库里的这条装备不会被删除。`,
    confirmColor: '#FF5A5F',
  })
  if (!r || !r.confirm) return
  call(() => gear.removeItemFromPack(packId.value, it.id), null)
  wxToast('已移除')
  loadPack()
}
async function resetZones() {
  const r = await wxModal({
    title: '重置分区',
    content: '把所有装备的分区分配恢复为「未分配」？',
    confirmColor: '#FF5A5F',
  })
  if (!r || !r.confirm) return
  items.value = items.value.map((it) => ({ ...it, zone: 'unassigned', zoneName: '未分配', zoneColor: ZONE_COLORS.unassigned }))
  recomputeZoneStats()
  recomputeBalance()
  persistZones()
}

/* ── 清点 ── */
function toggleCheck(gearId) {
  call(() => gear.toggleCheck(packId.value, gearId), null)
  loadPack()
}
async function resetPack() {
  const r = await wxModal({ title: '重置清点', content: '将所有装备状态重置为「待处理」？', confirmColor: '#FF5A5F' })
  if (!r || !r.confirm) return
  call(() => gear.resetPack(packId.value), null)
  loadPack()
}

/* ── 添加装备 ── */
function refreshAvailable() {
  const p = call(() => dao.daoGearPack.findById(packId.value), null)
  if (!p) { availableGear.value = []; return }
  const inPack = (p.items || []).map((it) => it.gearId)
  const me = call(() => biz.currentUser(), null)
  /* 行囊没写 ownerId 时退回当前登录用户；都没有就退到全量装备库，
     免得弹层永远空着（微信版这里直接 return，弹层会白） */
  const ownerId = p.ownerId || (me && me.id)
  const mine = ownerId
    ? call(() => dao.daoGearItem.listByOwner(ownerId), [])
    : call(() => dao.daoGearItem.list(), [])
  availableGear.value = asList(mine, [])
    .filter((g) => inPack.indexOf(g.id) < 0)
    .map((g) => call(() => gear.gearCard(g), null))
    .filter(Boolean)
}
function openPicker() { refreshAvailable(); showPicker.value = true }
function closePicker() { showPicker.value = false }
function pickGear(gearId) {
  call(() => gear.addItemToPack(packId.value, gearId), null)
  showPicker.value = false
  loadPack()
}

/* ── 设置：容量 / 体重 ── */
async function editCapacity() {
  const r = await wxModal({
    title: '设置背包容量',
    content: '请输入背包容积（升），用于装包评估',
    editable: true,
    placeholderText: '如 65',
  })
  if (!r || !r.confirm) return
  const n = Number(r.content)
  if (!n || n <= 0) { wxToast('请输入有效数字'); return }
  writeSettings({ packCapacityL: n })
  packCapacity.value = n
  loadPack()
}
async function editBodyWeight() {
  const r = await wxModal({
    title: '设置体重',
    content: '请输入体重（kg），用于负重评估',
    editable: true,
    placeholderText: '如 70',
  })
  if (!r || !r.confirm) return
  const n = Number(r.content)
  if (!n || n <= 0) { wxToast('请输入有效数字'); return }
  writeSettings({ bodyWeightKg: n })
  bodyWeightKg.value = n
  loadPack()
}

/* ── 初始化 ── */
function init() {
  packId.value = String(route.query.id || '')
  const s = readSettings()
  let cap = 65
  let bw = 70
  if (s.packCapacityL) cap = Number(s.packCapacityL) || cap
  if (s.bodyWeightKg) bw = Number(s.bodyWeightKg) || bw
  packCapacity.value = cap
  bodyWeightKg.value = bw
  showPicker.value = false
  zonePickerShow.value = false
  zonePickerItemId.value = null
  loadPack()
}
onMounted(init)
/* 同一路由只变 query（连着看两个行囊）时组件会被复用，onMounted 不会再跑。 */
watch(() => route.query.id, init)
</script>

<style scoped>
.row-between { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.pd-small { font-size: 12.5px; color: var(--txt-3); }
.lnk { color: var(--accent); }

/* ── 头部 ── */
.pd-head { padding: 4px 2px 12px; }
.pd-name { font-size: 22px; font-weight: 800; color: var(--txt-1); letter-spacing: 0.5px; }
.pd-sub { margin-top: 6px; font-size: 13px; color: var(--txt-3); }
.pd-sec-title { font-size: 14.5px; font-weight: 700; color: var(--txt-1); }

/* ── 背负总览 3 瓷砖 ── */
.pd-load-grid { display: flex; flex-direction: column; gap: 10px; margin-bottom: 12px; }
.pd-load-hero {
  border-radius: 16px; padding: 18px 18px 14px;
  background: linear-gradient(135deg, #FF6B35, #E85A26);
  color: #fff; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
}
.ld-cap { font-size: 12.5px; letter-spacing: 3px; font-weight: 700; opacity: 0.88; }
.ld-num { display: flex; align-items: baseline; font-size: 44px; font-weight: 800; line-height: 1.08; letter-spacing: -1px; }
.ld-unit { font-size: 15px; font-weight: 700; margin-left: 6px; opacity: 0.9; }
.ld-sub { font-size: 12.5px; opacity: 0.85; margin: 6px 0 12px; }
.ld-bar { height: 6px; border-radius: 999px; background: rgba(255, 255, 255, 0.25); overflow: hidden; }
.ld-bar-fill { height: 100%; border-radius: 999px; transition: width 0.4s ease; }

.pd-load-tiles { display: flex; gap: 10px; }
.plt { flex: 1; border-radius: 14px; padding: 16px 14px; color: #fff; min-height: 92px; }
.tile-mint { background: linear-gradient(135deg, #3FC970, #1F8A4D); }
.tile-sky { background: linear-gradient(135deg, #0E5C3A, #1F8A4D); }
.plt-cap { font-size: 12px; letter-spacing: 2px; font-weight: 700; opacity: 0.85; }
.plt-num { display: flex; align-items: baseline; font-size: 30px; font-weight: 800; line-height: 1.1; letter-spacing: -1px; margin-top: 2px; }
.plt-unit { font-size: 14px; font-weight: 700; margin-left: 4px; opacity: 0.85; }
.plt-sub { font-size: 12px; opacity: 0.82; margin-top: 4px; }

/* ── 手动装包 ── */
.pd-pack-card { padding: 14px; }
.pd-pack-meta { display: flex; gap: 8px; margin: 12px 0; }
.meta-cell {
  flex: 1; background: var(--card-2); border: 1px solid var(--line);
  border-radius: 11px; padding: 10px 6px; text-align: center;
  font-family: inherit; color: inherit;
}
.meta-cell:active { border-color: var(--accent); }
.meta-num { display: block; font-size: 17px; font-weight: 800; color: var(--accent); }
.meta-unit { display: block; font-size: 12px; color: var(--txt-3); margin-top: 2px; }

.pd-volume { margin-bottom: 10px; padding: 12px; background: var(--card-2); border-radius: 11px; }
.vol-title { font-size: 13.5px; font-weight: 700; color: var(--txt-1); }
.vol-cap {
  padding: 3px 9px; border-radius: 8px; background: var(--accent);
  color: var(--accent-ink, #fff); font-size: 12px; font-weight: 700;
}
.vol-cap.warn { background: var(--danger); color: #fff; }
.vol-bar { height: 7px; background: var(--bg); border-radius: 4px; overflow: hidden; margin-top: 7px; }
.vol-fill { height: 100%; background: linear-gradient(90deg, #FF6B00, #3FC970); transition: width 0.4s; }
.vol-fill.warn { background: linear-gradient(90deg, #FFB020, #FF5A5F); }
.vol-num { font-size: 12.5px; color: var(--txt-1); margin-top: 5px; font-weight: 700; }
.vol-est { color: var(--txt-3); font-weight: 400; }
.vol-list { margin-top: 6px; }
.vol-row { display: flex; justify-content: space-between; gap: 8px; font-size: 12.5px; color: var(--txt-2); padding: 2px 0; }
.vol-name { flex: 1; min-width: 0; }
.vol-sub { color: var(--txt-3); flex: none; }

.pd-pack-hint {
  display: flex; align-items: flex-start; gap: 7px;
  padding: 9px 10px; background: var(--accent-soft, rgba(91, 123, 158, 0.12));
  border-left: 3px solid var(--accent); border-radius: 8px; margin-bottom: 12px;
}
.ph-icon {
  width: 16px; height: 16px; border-radius: 50%; flex: none;
  background: var(--accent); color: var(--accent-ink, #fff);
  font-size: 12px; font-weight: 800;
  display: flex; align-items: center; justify-content: center;
}
.ph-text { font-size: 12.5px; color: var(--txt-2); line-height: 1.5; }

/* 7 分区构造图 */
.pack-canvas {
  position: relative; width: 100%; height: 380px;
  background: var(--card-3); border: 1px solid var(--line);
  border-radius: 12px; overflow: hidden; margin-bottom: 12px;
}
.pack-back { position: absolute; inset: 5px; border: 1.5px dashed var(--line); border-radius: 10px; pointer-events: none; }
.pack-zone {
  position: absolute; border: 1.5px dashed; border-radius: 8px; padding: 4px 5px;
  display: flex; flex-direction: column; overflow: hidden;
  background: transparent; transition: background 0.15s, border-style 0.15s;
}
.pack-zone.has-items { border-style: solid; background: var(--zone-fill-on, var(--accent-soft, rgba(91, 123, 158, 0.1))); }
.pack-zone:active { background: var(--accent-soft, rgba(91, 123, 158, 0.16)); }
.pz-name { font-size: 12px; font-weight: 800; line-height: 1.2; }
.pz-stats { display: flex; flex-wrap: wrap; gap: 3px; margin: 1px 0; }
.pz-count, .pz-weight { font-size: 11px; color: var(--txt-2); }
.pz-weight { font-weight: 700; }
.pz-cap { font-size: 11px; color: var(--txt-3); }
.pz-cap.over { color: var(--danger); font-weight: 700; }
.pz-use { font-size: 11px; color: var(--txt-3); line-height: 1.3; }

.pd-balance { padding: 12px; background: var(--card-2); border-radius: 11px; }
.pd-balance-label { font-size: 13.5px; color: var(--txt-2); font-weight: 700; }
.pd-balance-verdict { font-size: 13.5px; color: var(--accent); font-weight: 800; margin-left: 8px; }
.pd-balance-note { margin-top: 5px; font-size: 12.5px; color: var(--txt-3); line-height: 1.5; }

/* ── 重心尺（Packing 版同款） ── */
.cg-top { justify-content: flex-start; }
.cg-v { font-size: 13.5px; font-weight: 800; margin-left: 8px; }
.cg-v.ok { color: var(--accent, #3FC970); }
.cg-v.hi, .cg-v.lo { color: var(--danger, #FF5A5F); }
.cg-auto {
  margin-left: auto; padding: 5px 11px; border: none; border-radius: 999px;
  background: var(--accent); color: var(--accent-ink, #fff);
  font-size: 12px; font-weight: 700; font-family: inherit;
}
.cg-auto:active { opacity: 0.85; }
.cg-bar { position: relative; height: 10px; border-radius: 999px; background: var(--card-3); margin-top: 10px; overflow: visible; }
.cg-good {
  position: absolute; left: 35%; width: 25%; top: 0; bottom: 0;
  border-radius: 999px; background: rgba(63, 201, 112, 0.35);
}
.cg-mark {
  position: absolute; top: 50%; width: 16px; height: 16px;
  margin: -8px 0 0 -8px; border-radius: 50%;
  background: var(--accent); border: 2.5px solid var(--card);
  box-shadow: 0 1px 5px rgba(0, 0, 0, 0.35);
  transition: left 0.35s cubic-bezier(0.34, 1.3, 0.64, 1);
}
.cg-ax { display: flex; justify-content: space-between; font-size: 11px; color: var(--txt-3); margin-top: 4px; }

/* ── 拖拽态 ── */
.pack-zone.hot { background: var(--accent-soft, rgba(91, 123, 158, 0.18)); border-style: solid; }
.pd-tray.hot { outline: 2px dashed var(--accent); outline-offset: 3px; border-radius: 10px; }
.item-pill.picked { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
.item-pill.ghosting { opacity: 0.35; }
.ip-rm {
  flex: none; width: 24px; height: 24px; border-radius: 50%;
  border: 1px solid var(--line); background: var(--card-3, var(--card));
  color: var(--danger); font-size: 15px; line-height: 1;
  font-family: inherit; display: flex; align-items: center; justify-content: center;
}
.ip-rm:active { background: var(--danger); color: #fff; }

/* ── 装备列表 ── */
.pd-tray-card { padding: 14px; }
.pd-tray-head { margin-bottom: 10px; }
.pd-tray { display: flex; flex-direction: column; gap: 7px; max-height: 46vh; overflow-y: auto; }
.item-pill {
  display: flex; align-items: center; gap: 7px;
  padding: 9px 10px; background: var(--card-2);
  border: 1px solid var(--line); border-radius: 10px;
}
.item-pill.unassigned { border-style: dashed; border-color: var(--txt-3); }
.ip-left { flex: 1; min-width: 0; }
.ip-emoji { font-size: 15px; line-height: 1; margin-right: 2px; }
.ip-name { font-size: 13.5px; color: var(--txt-1); font-weight: 600; }
.ip-meta { font-size: 12px; color: var(--txt-3); margin-top: 2px; }
.ip-worn {
  flex: none; padding: 4px 9px; border-radius: 999px;
  background: var(--card-3, var(--card)); color: var(--txt-2);
  font-size: 12px; font-weight: 700; font-family: inherit;
  border: 1px solid var(--line);
}
.ip-worn.on { background: var(--accent); color: var(--accent-ink, #fff); border-color: transparent; }
.ip-zone {
  flex: none; padding: 4px 8px; border-radius: 8px;
  font-size: 12px; color: #000; font-weight: 700;
  font-family: inherit; border: none;
}
.pd-empty-tray { padding: 22px 0; text-align: center; font-size: 12.5px; color: var(--txt-3); }

/* ── 清单进度 ── */
.pd-progress { height: 8px; background: var(--card-2); border-radius: 4px; overflow: hidden; margin-bottom: 8px; }
.pd-progress-fill { height: 100%; background: var(--accent); transition: width 0.4s; }
.pd-stats { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12.5px; }
.pd-stat { color: var(--txt-2); }
.pd-stat.ok { color: var(--accent); font-weight: 700; }
.pd-stat.warn { color: var(--danger); font-weight: 700; }

/* ── 分组清单 ── */
.pd-group { padding: 0; overflow: hidden; }
.pd-group-head { padding: 11px 14px; border-bottom: 1px solid var(--line); }
.legend-dot { width: 9px; height: 9px; border-radius: 50%; flex: none; }
.pd-group-name { font-size: 14px; font-weight: 700; color: var(--txt-1); margin-left: 7px; }
.pd-item { display: flex; align-items: center; gap: 8px; padding: 9px 14px; border-top: 1px solid var(--line); }
.pd-item:first-of-type { border-top: none; }
.pd-check {
  width: 19px; height: 19px; border-radius: 50%; flex: none;
  border: 1.5px solid var(--line); background: transparent;
  color: var(--accent-ink, #fff); font-size: 12px; line-height: 1; font-family: inherit;
  display: flex; align-items: center; justify-content: center;
}
.pd-check.on { background: var(--accent); border-color: var(--accent); }
.pd-item-emoji { font-size: 18px; flex: none; }
.pd-item-name { font-size: 13.5px; color: var(--txt-1); font-weight: 600; }
.pd-item-status { font-size: 12.5px; font-weight: 700; flex: none; }

/* ── 按钮 ── */
.btn-ghost { background: var(--card-2); color: var(--txt-1); border: 1px solid var(--line); }
.btn-sm { padding: 5px 10px; font-size: 12.5px; }
.btn-block { display: block; width: 100%; text-align: center; }
.pd-add {
  margin-top: 4px; padding: 13px 0; border: none;
  background: linear-gradient(135deg, var(--accent), #FF6B00);
  color: var(--accent-ink, #fff); font-size: 15px; font-weight: 700;
  font-family: inherit; border-radius: 11px;
}

/* ── 弹层 ── */
.pd-mask {
  position: fixed; inset: 0; z-index: 9000;
  background: rgba(0, 0, 0, 0.55);
  display: flex; align-items: flex-end;
}
.picker-sheet {
  width: 100%; max-height: 72vh; box-sizing: border-box;
  background: var(--card); border-radius: 18px 18px 0 0;
  padding: 14px 14px 20px; display: flex; flex-direction: column;
  padding-bottom: calc(20px + env(safe-area-inset-bottom, 0px));
}
.picker-head { margin-bottom: 8px; }
.close-txt { color: var(--txt-2); background: none; border: none; font-family: inherit; }
.picker-list { overflow-y: auto; }
.picker-item { display: flex; align-items: center; gap: 8px; padding: 10px 0; border-bottom: 1px solid var(--line); }
.chip { padding: 4px 9px; border-radius: 8px; font-size: 12px; flex: none; }
.chip-accent { background: var(--accent); color: var(--accent-ink, #fff); font-weight: 700; }

.zpicker-title { font-size: 15px; font-weight: 800; color: var(--txt-1); margin-bottom: 10px; }
.zpicker-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 7px; }
.zpicker-cell {
  padding: 10px; background: var(--card-2); border: 1.5px solid transparent;
  border-radius: 11px; display: flex; flex-direction: column; gap: 2px;
  text-align: left; font-family: inherit; color: inherit;
}
.zpicker-cell.on { border-color: var(--accent); background: var(--accent-soft, rgba(91, 123, 158, 0.12)); }
.zp-dot { width: 11px; height: 11px; border-radius: 50%; margin-bottom: 3px; }
.zp-name { font-size: 13.5px; color: var(--txt-1); font-weight: 700; }
.zp-use { font-size: 12px; color: var(--txt-3); line-height: 1.4; }
.zp-cur { font-size: 12px; color: var(--accent); font-weight: 700; margin-top: 2px; }
.zpicker-clear {
  margin-top: 8px; padding: 11px 0; text-align: center;
  background: var(--card-2); border: 1px solid var(--line);
  color: var(--danger); border-radius: 11px; font-size: 13.5px;
}
.zpicker-cancel {
  margin-top: 8px; padding: 11px 0; text-align: center;
  background: transparent; border: 1px solid var(--line);
  color: var(--txt-2); border-radius: 11px; font-size: 13.5px;
}
.foot-blank { height: 24px; }
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>

<style>
/* 拖拽幽灵（Teleport 到 body，不能用 scoped）—— Packing 版同款 */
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
.ghost i { font-style: normal; font-size: 11px; opacity: 0.75; }
.ghost.back {
  transition: transform 0.2s cubic-bezier(0.34, 1.4, 0.64, 1);
  opacity: 0.6;
}
</style>
