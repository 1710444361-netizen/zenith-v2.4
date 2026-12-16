<template>
  <div class="page">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">{{ mode === 'view' && gear ? gear.name : (mode === 'create' ? '新增装备' : '编辑装备') }}</div>
    </div>

    <!-- ============ 查看模式 ============ -->
    <template v-if="mode === 'view' && gear">
      <!-- 主视觉 + 缩略图 -->
      <div class="gd-hero">
        <div class="gd-emoji">{{ gear.iconEmoji }}</div>
        <div class="gd-thumbs">
          <div class="gd-thumb on"><span class="gd-thumb-emoji">{{ gear.iconEmoji }}</span></div>
          <div class="gd-thumb"><span class="gd-thumb-ico"><TIcon :name="ticon(gear.categoryIcon)" /></span></div>
          <div class="gd-thumb"><span class="gd-thumb-ico"><TIcon :name="ticon('backpack')" /></span></div>
        </div>
      </div>

      <!-- 属性卡 -->
      <div class="card">
        <div class="gd-title-row">
          <div class="gd-name">{{ gear.brand }} {{ gear.name }}</div>
          <span class="chip chip-accent">{{ gear.typeName }}</span>
        </div>
        <div class="gd-attr">
          <div class="gd-attr-row"><span class="gd-label">重量</span><span class="gd-value">{{ gear.weightG }} g</span></div>
          <div class="gd-attr-row"><span class="gd-label">数量</span><span class="gd-value">{{ gear.qty }}</span></div>
          <div class="gd-attr-row">
            <span class="gd-label">装备分类</span>
            <span class="gd-value inline"><span class="iic"><TIcon :name="ticon(gear.categoryIcon)" /></span>{{ gear.categoryName }}</span>
          </div>
          <div class="gd-attr-row"><span class="gd-label">包内分组</span><span class="gd-value">{{ gear.packGroupName }}</span></div>
          <div class="gd-attr-row"><span class="gd-label">类型</span><span class="gd-value">{{ gear.typeName }}</span></div>
          <div v-if="gear.note" class="gd-attr-row"><span class="gd-label">备注</span><span class="gd-value">{{ gear.note }}</span></div>
        </div>
      </div>

      <!-- 状态 5 态切换（行囊上下文） -->
      <div v-if="packId" class="card">
        <div class="gd-sec-title">装备状态</div>
        <div class="status-grid">
          <div
            v-for="s in statusOptions"
            :key="s.key"
            class="status-btn"
            :class="{ on: currentStatus === s.key }"
            :style="currentStatus === s.key ? { background: s.color, borderColor: s.color } : {}"
            @click="setStatus(s.key)"
          >{{ s.name }}</div>
        </div>
      </div>

      <!-- 管理操作（装备库上下文） -->
      <div v-if="!packId" class="card">
        <div class="row-between">
          <span class="muted">设为公共装备（队友可在公共装备库查看）</span>
          <div class="switch" :class="{ on: gear.isPublic }" @click="togglePublic">
            <div class="knob"></div>
          </div>
        </div>
        <div class="row gd-ops">
          <div class="btn btn-primary flex-1" @click="startEdit"><span class="iic"><TIcon :name="ticon('edit')" /></span> 编辑</div>
          <div v-if="isOthers" class="btn btn-ghost flex-1" @click="copyToMine"><span class="iic"><TIcon :name="ticon('doc')" /></span> 复制到我的</div>
        </div>
        <div class="btn btn-danger btn-block gd-del" @click="removeGear">删除装备</div>
      </div>
    </template>

    <!-- ============ 编辑 / 新建模式 ============ -->
    <template v-else>
      <div class="card">
        <div class="form-label">装备名称</div>
        <input class="input" placeholder="如：登山户外应急包" v-model="form.name" />
        <div class="form-label">品牌</div>
        <input class="input" placeholder="如：蓝湖医疗" v-model="form.brand" />
        <div class="row" style="gap:8px">
          <div class="flex-1">
            <div class="form-label">重量（克）</div>
            <input class="input" type="number" v-model="form.weightG" />
          </div>
          <div class="flex-1">
            <div class="form-label">数量</div>
            <input class="input" type="number" v-model="form.qty" />
          </div>
        </div>
        <div class="form-label">装备分类</div>
        <select class="picker-box" v-model.number="categoryIndex">
          <option v-for="(n, i) in categoryNames" :key="n" :value="i">{{ n }}</option>
        </select>
        <div class="form-label">包内分组</div>
        <select class="picker-box" v-model.number="packGroupIndex">
          <option v-for="(n, i) in packGroupNames" :key="n" :value="i">{{ n }}</option>
        </select>
        <div class="form-label">类型</div>
        <select class="picker-box" v-model.number="typeIndex">
          <option v-for="(n, i) in typeNames" :key="n" :value="i">{{ n }}</option>
        </select>
        <div class="form-label">图标</div>
        <div class="icon-picker">
          <div
            v-for="(em, i) in iconEmojis"
            :key="i"
            class="icon-cell"
            :class="{ on: iconIndex === i }"
            @click="iconIndex = i"
          ><span class="icon-cell-emoji">{{ em }}</span></div>
        </div>
        <div class="form-label">备注</div>
        <textarea class="textarea" placeholder="选填，如：防水指数、温标" v-model="form.note"></textarea>
        <div class="row-between" style="margin-top:10px">
          <span class="muted">设为公共装备</span>
          <div class="switch" :class="{ on: form.isPublic }" @click="form.isPublic = !form.isPublic">
            <div class="knob"></div>
          </div>
        </div>
        <div class="row" style="gap:8px;margin-top:14px">
          <div class="btn btn-primary flex-1" @click="saveEdit">保存</div>
          <div class="btn btn-ghost" @click="cancelEdit">取消</div>
        </div>
      </div>
    </template>

    <div class="foot-blank"></div>
  </div>
</template>

<script setup>
/**
 * pages/gear-detail —— 微信版「装备详情 / 新增编辑」页 1:1 迁移
 * ------------------------------------------------------------------
 * 三种上下文与微信版完全一致：
 *   1. 不带 id          → 新建装备（表单）
 *   2. 带 id 不带 packId → 装备库查看/编辑（公开开关、复制到我的、删除）
 *   3. 带 id 带 packId   → 行囊内查看 + 状态 5 态切换
 * 保存前自动调用 gear-volume.estimateVolumeByName 估算折叠后的体积，口径与微信版一致。
 */
import { reactive, ref, watch, onMounted } from 'vue'
import TIcon from '../components/TIcon.vue'
import { useRoute } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { ticon } from '../utils/ticon.js'
import {
  constants as C, dao as daoMod, biz as bizMod, gear as G,
  emojiMap as EM, gearVolume as VOL, call,
} from '../bridge.js'

const route = useRoute()
const back = () => safeBack('/gear')

const wxToast = (title) => { try { window.wx.showToast({ title: title, icon: 'none' }) } catch (e) {} }
const wxOk = (title) => { try { window.wx.showToast({ title: title, icon: 'success' }) } catch (e) {} }
const wxModal = (opts) => { try { return window.wx.showModal(opts) } catch (e) { return null } }

const ICON_OPTIONS = ['backpack', 'tent', 'sleep', 'boot', 'jacket', 'shirt', 'sock', 'glove', 'flashlight', 'battery', 'phone', 'camera', 'signal', 'trekking-pole', 'knife', 'droplet', 'bottle', 'food', 'firstaid', 'pill', 'square', 'roll', 'knot', 'bucket']

const asList = (v, dft) => (Array.isArray(v) && v.length ? v : dft)

const GEAR_CATEGORIES = asList(call(() => C.GEAR_CATEGORIES, null), [{ key: 'accessory', name: '配件', icon: 'backpack' }])
const PACK_GROUPS = asList(call(() => C.PACK_GROUPS, null), [{ key: 'tools', name: '工具与配件', color: '#0E5C3A' }])
const GEAR_TYPES = asList(call(() => C.GEAR_TYPES, null), [{ key: 'basic', name: '基础' }])
const statusOptions = asList(call(() => C.PACK_ITEM_STATUS, null), [{ key: 'pending', name: '待处理', color: '#9AA0AA' }])

const mode = ref('view')
const gearId = ref(null)
const packId = ref(null)
const gear = ref(null)
const isOthers = ref(false)
const currentStatus = ref('pending')

const form = reactive({ name: '', brand: '', weightG: '', qty: 1, note: '', isPublic: false })
const categoryNames = ref(GEAR_CATEGORIES.map((c) => c.name))
const packGroupNames = ref(PACK_GROUPS.map((p) => p.name))
const typeNames = ref(GEAR_TYPES.map((t) => t.name))
const categoryIndex = ref(0)
const packGroupIndex = ref(0)
const typeIndex = ref(0)
const iconEmojis = ref(ICON_OPTIONS.map((n) => call(() => EM.toEmoji(n), '🎒')))
const iconIndex = ref(0)

function loadGear(id, pid) {
  const g = call(() => daoMod.daoGearItem.findById(id), null)
  if (!g) {
    wxToast('装备不存在')
    setTimeout(() => back(), 600)
    return
  }
  const me = call(() => bizMod.currentUser(), null)
  gear.value = call(() => G.gearDetail(g), null) || g
  let status = 'pending'
  if (pid) {
    const it = call(() => daoMod.daoGearPack.itemOf(pid, id), null)
    if (it) status = it.status
  }
  mode.value = 'view'
  isOthers.value = !!(me && g.ownerId !== me.id)
  currentStatus.value = status
  packId.value = pid || null
}

/* ---------- 状态切换（行囊上下文） ---------- */
function setStatus(key) {
  const r = call(() => G.setItemStatus(packId.value, gearId.value, key), null)
  if (!r || !r.ok) { wxToast((r && r.msg) || '设置失败'); return }
  currentStatus.value = key
}

/* ---------- 公开开关 ---------- */
function togglePublic() {
  const r = call(() => daoMod.daoGearItem.togglePublic(gearId.value), null)
  if (!r || !r.ok) return
  gear.value = Object.assign({}, gear.value, { isPublic: r.isPublic })
  wxToast(r.isPublic ? '已公开到公共装备库' : '已取消公开')
}

/* ---------- 复制到我的（公共装备） ---------- */
function copyToMine() {
  const me = call(() => bizMod.currentUser(), null)
  const g = call(() => daoMod.daoGearItem.findById(gearId.value), null)
  if (!g || !me) return
  const clone = Object.assign({}, g, {
    id: undefined,
    ownerId: me.id,
    isPublic: false,
    createdAt: undefined,
  })
  call(() => daoMod.daoGearItem.add(clone), null)
  wxOk('已复制到我的装备库')
  setTimeout(() => back(), 600)
}

/* ---------- 删除 ---------- */
function removeGear() {
  wxModal({
    title: '删除装备',
    content: '确定删除该装备？将同时从所有行囊中移除。',
    confirmColor: '#FF5A5F',
    success: function (res) {
      if (!res || !res.confirm) return
      call(() => daoMod.daoGearItem.remove(gearId.value), null)
      wxToast('已删除')
      setTimeout(() => back(), 600)
    },
  })
}

/* ---------- 编辑 ---------- */
function startEdit() {
  const g = call(() => daoMod.daoGearItem.findById(gearId.value), null)
  if (!g) return
  form.name = g.name || ''
  form.brand = g.brand || ''
  form.weightG = String(g.weightG || '')
  form.qty = g.qty || 1
  form.note = g.note || ''
  form.isPublic = !!g.isPublic
  categoryIndex.value = Math.max(0, GEAR_CATEGORIES.findIndex((c) => c.key === g.category))
  packGroupIndex.value = Math.max(0, PACK_GROUPS.findIndex((p) => p.key === g.packGroup))
  typeIndex.value = Math.max(0, GEAR_TYPES.findIndex((t) => t.key === g.type))
  iconIndex.value = Math.max(0, ICON_OPTIONS.indexOf(g.iconName || ''))
  mode.value = 'edit'
}
function cancelEdit() {
  if (gearId.value) loadGear(gearId.value, packId.value)
  else back()
}

/* ---------- 保存 ---------- */
function saveEdit() {
  const name = String(form.name || '').trim()
  if (!name) { wxToast('请填写装备名称'); return }
  const payload = {
    name: name,
    brand: String(form.brand || '').trim(),
    category: (GEAR_CATEGORIES[categoryIndex.value] || GEAR_CATEGORIES[0]).key,
    packGroup: (PACK_GROUPS[packGroupIndex.value] || PACK_GROUPS[0]).key,
    weightG: Number(form.weightG) || 0,
    qty: Number(form.qty) || 1,
    type: (GEAR_TYPES[typeIndex.value] || GEAR_TYPES[0]).key,
    iconName: ICON_OPTIONS[iconIndex.value],
    note: String(form.note || '').trim(),
    isPublic: !!form.isPublic,
  }
  /* 自动估算体积（折叠收纳后） */
  const est = call(() => VOL.estimateVolumeByName(payload.name, payload.category, payload.brand), null)
  if (est) {
    payload.volumeMl = est.volumeMl
    payload.volumeLabel = est.label
    payload.volumeAuto = true
  }
  if (mode.value === 'create') {
    const me = call(() => bizMod.currentUser(), null)
    if (!me) { wxToast('请先登录'); return }
    payload.ownerId = me.id
    call(() => daoMod.daoGearItem.add(payload), null)
    wxOk('已添加')
  } else {
    call(() => daoMod.daoGearItem.update(gearId.value, payload), null)
    wxOk('已保存')
  }
  setTimeout(() => back(), 600)
}

function init() {
  gearId.value = route.query.id || null
  const pid = route.query.packId || null
  packId.value = pid || null
  if (gearId.value) {
    loadGear(gearId.value, pid)
  } else {
    mode.value = 'create'
    form.name = ''
    form.brand = ''
    form.weightG = ''
    form.qty = 1
    form.note = ''
    form.isPublic = false
    categoryIndex.value = 0
    packGroupIndex.value = 0
    typeIndex.value = 0
    iconIndex.value = 0
  }
}

onMounted(init)
/* 同一路由只变 query（例如连着打开两件装备）时组件会被复用，onMounted 不会再跑，
   必须监听 query 自己重新初始化，否则会拿着上一件的数据渲染。 */
watch(() => [route.query.id, route.query.packId], init)
</script>

<style scoped>
/* ---------- 主视觉 ---------- */
.gd-hero {
  padding: 20px 16px; margin-bottom: 12px; border-radius: 16px;
  background: var(--card); box-shadow: var(--card-shadow);
  display: flex; flex-direction: column; align-items: center; gap: 14px;
}
.gd-emoji { font-size: 64px; line-height: 1; }
.gd-thumbs { display: flex; gap: 10px; }
.gd-thumb {
  width: 52px; height: 52px; border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  background: var(--card-2); border: 1.5px solid transparent;
}
.gd-thumb.on { border-color: var(--accent); background: var(--accent-soft); }
.gd-thumb-emoji { font-size: 24px; }
.gd-thumb-ico { font-size: 20px; }

/* ---------- 属性 ---------- */
.gd-title-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.gd-name { font-size: 17px; font-weight: 700; color: var(--txt-1); flex: 1; min-width: 0; }
.chip {
  padding: 3px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 600;
  flex: 0 0 auto;
}
.chip-accent { background: var(--accent-soft); color: var(--accent); }
.gd-attr { margin-top: 14px; }
.gd-attr-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 8px 0; border-bottom: 1px solid var(--line);
}
.gd-attr-row:last-child { border-bottom: 0; }
.gd-label { font-size: 13px; color: var(--txt-2); }
.gd-value { font-size: 13.5px; font-weight: 600; color: var(--txt-1); }
.gd-value.inline { display: inline-flex; align-items: center; gap: 4px; }
.iic { font-size: 13px; line-height: 1; }

/* ---------- 状态 5 态 ---------- */
.gd-sec-title { font-size: 14px; font-weight: 700; color: var(--txt-1); margin-bottom: 12px; }
.status-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.status-btn {
  text-align: center; padding: 10px 4px; border-radius: 10px;
  font-size: 12.5px; background: var(--card-2); color: var(--txt-2);
  border: 1.5px solid var(--line);
}
.status-btn.on { color: var(--txt-1); font-weight: 700; }

/* ---------- 管理操作 ---------- */
.gd-ops { gap: 8px; margin-top: 14px; }
.gd-del { margin-top: 10px; }
.btn-block { width: 100%; text-align: center; }
.btn-ghost { background: var(--card-2); color: var(--txt-1); border: 1px solid var(--line); }
.btn-danger { background: rgba(255, 90, 95, .14); color: var(--danger); }
.muted { font-size: 12.5px; color: var(--txt-2); }

/* ---------- 开关 ---------- */
.switch {
  width: 46px; height: 27px; border-radius: 999px; flex: 0 0 auto;
  background: var(--card-2); border: 1px solid var(--line);
  position: relative; transition: background .18s;
}
.switch.on { background: var(--accent); border-color: transparent; }
.switch .knob {
  position: absolute; top: 1.5px; left: 2px;
  width: 22px; height: 22px; border-radius: 50%;
  background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .28);
  transition: transform .18s;
}
.switch.on .knob { transform: translateX(19px); }

/* ---------- 表单 ---------- */
.row-between { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.form-label { font-size: 12.5px; font-weight: 600; color: var(--txt-2); margin: 12px 0 6px; }
.form-label:first-child { margin-top: 0; }
.input, .textarea, .picker-box {
  width: 100%; box-sizing: border-box;
  padding: 11px 12px; border-radius: 11px; font-size: 14px; font-family: inherit;
  background: var(--card-2); border: 1px solid var(--line); color: var(--txt-1); outline: none;
}
.textarea { min-height: 82px; resize: vertical; line-height: 1.6; }
.picker-box { appearance: none; -webkit-appearance: none; }
.input::placeholder, .textarea::placeholder { color: var(--txt-3); }
.icon-picker {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(48px, 1fr)); gap: 8px;
}
.icon-cell {
  aspect-ratio: 1; border-radius: 11px;
  display: flex; align-items: center; justify-content: center;
  background: var(--card-2); border: 1.5px solid transparent;
}
.icon-cell.on { border-color: var(--accent); background: var(--accent-soft); }
.icon-cell-emoji { font-size: 22px; line-height: 1; }
.foot-blank { height: 16px; }
</style>
