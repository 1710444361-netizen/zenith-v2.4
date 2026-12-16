<template>
  <div class="page">
    <div class="pghd"><span class="pgt">装备</span></div>

    <!-- 一级胶囊分段：装备库 / 行囊（微信版 gear.wxml:3 同款） -->
    <div class="main-tabs">
      <div class="main-tab" :class="{ on: view === 'lib' }" @click="switchMain('lib')">装备库</div>
      <div class="main-tab" :class="{ on: view === 'pack' }" @click="switchMain('pack')">行囊</div>
    </div>

    <!-- ============ 未登录 ============ -->
    <template v-if="!me">
      <div class="empty gear-empty">
        <span class="ge-icon"><TIcon name="backpack" /></span>
        <span>请先登录</span>
        <button class="btn-primary login-btn" type="button" @click="go('/login')">去登录</button>
      </div>
    </template>

    <template v-else>
      <!-- ============ 装备库 ============ -->
      <template v-if="view === 'lib'">
        <div class="sub-tabs">
          <div class="sub-tab" :class="{ on: invTab === 'mine' }" @click="switchInv('mine')">我的装备库</div>
          <div class="sub-tab" :class="{ on: invTab === 'public' }" @click="switchInv('public')">公共装备库</div>
        </div>

        <!-- 分类横向胶囊（带图标 + 计数） -->
        <div class="cat-scroll">
          <div class="cat-row">
            <div
              v-for="c in categories"
              :key="c.key"
              class="cat-chip"
              :class="{ on: activeCat === c.key }"
              @click="activeCat = c.key"
            >
              <span class="cat-ic"><TIcon :name="ic(c.icon)" /></span>{{ c.name }}<span class="cat-count">({{ c.count }})</span>
            </div>
          </div>
        </div>

        <div v-if="!gearList.length" class="empty gear-empty">
          <span class="ge-icon"><TIcon name="backpack" /></span>
          <span>{{ invTab === 'public' ? '公共装备库暂无装备' : '还没有装备，点右下角 ＋ 添加' }}</span>
        </div>

        <div class="gear-grid">
          <div v-for="it in gearList" :key="it.id" class="gear-card" @click="go('/gear-detail?id=' + it.id)">
            <div class="thumb">
              <!-- emoji 图标（同微信版）：线性图标在缩略图尺寸下分不出帐篷/睡袋/急救包 -->
              <span class="glyph">{{ it.iconEmoji }}</span>
              <span v-if="it.qty > 1" class="qty-badge">×{{ it.qty }}</span>
              <span v-if="zoneOf(it.id)" class="zone-badge">{{ zoneOf(it.id) }}</span>
            </div>
            <div class="g-brand">{{ it.brand }}</div>
            <div class="g-name">{{ it.name }}</div>
            <div class="g-foot">
              <span class="g-weight">{{ it.weightG }}g</span>
              <span class="g-type">{{ it.typeName }}</span>
            </div>
          </div>
        </div>

        <button v-if="invTab === 'mine'" class="fab" type="button" @click="addGear">＋</button>
      </template>

      <!-- ============ 行囊 ============ -->
      <template v-else>
        <div class="pack-actions">
          <button class="pack-action" type="button" @click="createPack"><TIcon name="plus" /> 新建行囊</button>
          <button class="pack-action" type="button" @click="autoPack"><TIcon name="lightning" /> 一键打包</button>
          <button class="pack-action" type="button" @click="importPack"><TIcon name="chevron-down" /> 一键导入</button>
        </div>

        <div v-if="!packs.length" class="empty gear-empty">
          <span class="ge-icon"><TIcon name="backpack" /></span>
          <span>还没有行囊，新建后在行囊详情里手动拖动装备规划</span>
        </div>
        <div class="pack-hint"><TIcon name="pin" /> 创建行囊后，请在行囊详情里手动拖动装备到 7 个分区，系统不再自动装包</div>

        <div v-for="pk in packs" :key="pk.id" class="card pack-card" @click="openPack(pk.id)">
          <div class="row-between">
            <div class="col flex-1">
              <div class="pack-name">{{ pk.name }}</div>
              <div class="tiny">{{ pk.tripTypeName }}<template v-if="pk.daysToGo != null"> · 还有 {{ pk.daysToGo }} 天</template></div>
            </div>
            <div class="pack-weight">{{ pk.totalWeightKg }}<small>KG</small></div>
          </div>
          <div class="pack-meta">
            <span class="tiny">{{ pk.itemCount }} 项</span>
            <span class="pack-progress"><i :style="{ width: pk.progress + '%' }"></i></span>
            <span class="tiny">清点 {{ pk.progress }}%</span>
          </div>
          <div class="row-between pack-foot">
            <span class="tiny">{{ pk.relativeTime }}</span>
            <span class="btn btn-primary btn-sm">清点</span>
          </div>
        </div>

        <!-- App 侧保留的入口（微信版 gear 页没有这几行；但它同时是 /gearcourse 在全站
             唯一可达的入口，删掉会让装备教学页变成孤儿，所以按原位保留） -->
        <div class="sect"><span class="st">清单与教学</span></div>
        <div class="list">
          <div class="lrow" @click="openChecklist">
            <div class="lic" style="background: var(--tile-yellow-bg); color: var(--tile-yellow)">单</div>
            <div class="lmain">
              <div class="lt">行囊清单</div>
              <div class="ls">导出这次要带的清单，可直接粘贴到微信群</div>
            </div>
            <div class="lgo">›</div>
          </div>
          <div class="lrow" @click="go('/gearcourse')">
            <div class="lic" style="background: var(--tile-pink-bg); color: var(--tile-pink)">教</div>
            <div class="lmain">
              <div class="lt">装备教学</div>
              <div class="ls">传统攀 / 器械攀 / 攀冰 / 高山结组</div>
            </div>
            <div class="lgo">›</div>
          </div>
          <div class="lrow" @click="go('/handbook?cat=knots')">
            <div class="lic" style="background: var(--tile-yellow-bg); color: var(--tile-yellow)">结</div>
            <div class="lmain">
              <div class="lt">绳结图解</div>
              <div class="ls">14 种打法 · 分步图</div>
            </div>
            <div class="lgo">›</div>
          </div>
        </div>
      </template>
    </template>

    <!-- 购买（商业入口按分离原则沉底：功能用不上时不出现在视线里；不在任一 tab 分支内，两个页签都可见） -->
    <div class="sect"><span class="st">这些装备去哪买</span><span class="sa">按行程强度推荐</span></div>
    <div class="list">
      <div class="lrow" @click="go('/shop')">
        <div class="lic" style="background: var(--tile-orange-bg); color: var(--tile-orange)">选</div>
        <div class="lmain"><div class="lt">装备严选</div></div>
        <div class="lgo">›</div>
      </div>
      <div class="lrow" @click="go('/cart')">
        <div class="lic" style="background: var(--tile-mint-bg); color: var(--g1, var(--accent))">车</div>
        <div class="lmain">
          <div class="lt">购物车与结算</div>
          <div class="ls">满 999 免运费 · 会员 95 折</div>
        </div>
        <div class="lgo">›</div>
      </div>
      <div class="lrow" @click="go('/orders')">
        <div class="lic" style="background: var(--card-2); color: var(--txt-2)">单</div>
        <div class="lmain">
          <div class="lt">我的订单</div>
          <div class="ls">装备 · 住宿 · 交通 · 门票 · 保险 · 会员</div>
        </div>
        <div class="lgo">›</div>
      </div>
    </div>

    <div class="foot-blank"></div>
  </div>
</template>

<script setup>
/**
 * 1:1 复刻微信版 pages/gear（wxml 101 行 / js 175 行）。
 *
 * 早先这页的装备库读的是 data/pack.js 里硬编码的 PACK_GEAR（自建 id 体系 g-shoes…），
 * 而行囊详情页读的是 dao.daoGearPack —— 同一页里两套数据源，列表说一套、详情页说另一套。
 * 现在统一按微信版走 dao：装备库 daoGearItem，行囊 daoGearPack。
 */
import { ref, computed, onMounted } from 'vue'
import TIcon from '../components/TIcon.vue'
import { useRouter } from 'vue-router'
import { dao, gear, biz, call } from '../bridge.js'
import { ticon } from '../utils/ticon.js'
import { mark } from '../utils/progress.js'

const router = useRouter()
const go = (p) => router.push(p)

const view = ref('lib')      // lib（装备库）| pack（行囊）
const invTab = ref('mine')   // mine | public
const activeCat = ref('all')
const me = ref(null)

const ic = (name) => ticon(name)

/* 一键打包可选的行程类型（与微信版 gear.js:11 TRIP_OPTIONS 一致） */
const TRIP_OPTIONS = [
  { key: 'hike_day', name: '郊野徒步' },
  { key: 'hike_alpine', name: '高山穿越' },
  { key: 'hike_camping', name: '重装露营' },
]

const wxToast = (title) => { try { window.wx.showToast({ title: title, icon: 'none' }) } catch (e) {} }
const wxOk = (title) => { try { window.wx.showToast({ title: title, icon: 'success' }) } catch (e) {} }
const wxModal = (opts) => { try { return window.wx.showModal(opts) } catch (e) { return Promise.resolve({ confirm: false }) } }

/* ── 装备库 ── */
const rawList = computed(() => {
  if (!me.value) return []
  if (invTab.value === 'public') return call(() => dao.daoGearItem.listPublic(), []) || []
  return call(() => dao.daoGearItem.listByOwner(me.value.id), []) || []
})
const categories = computed(() => {
  const list = rawList.value
  const head = [{ key: 'all', name: '全部', icon: 'folder', count: list.length }]
  const rest = call(() => gear.categoriesCount(list), []) || []
  return head.concat(rest)
})
const gearList = computed(() => {
  const list = activeCat.value === 'all'
    ? rawList.value
    : rawList.value.filter((g) => g.category === activeCat.value)
  return list.map((g) => call(() => gear.gearCard(g), null)).filter(Boolean)
})

/* ── 行囊 ── */
const packs = computed(() => {
  if (!me.value) return []
  const list = call(() => dao.daoGearPack.listByOwner(me.value.id), []) || []
  return list
    .slice()
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .map((p) => call(() => gear.packCard(p), null))
    .filter(Boolean)
})

/* 装备卡上的分区小徽标：取自各表行囊的 zoneAssignments（与行囊详情页同源）。
   早先这里读的是 tzyy:pack 那套自建扁平映射（id 体系不同），切到 dao 装备后必然全空。 */
const ZONE_NAME = {
  bottom: '底部睡袋仓', core: '核心贴背区', mid: '主仓中部', top: '主仓上部',
  lid: '顶包', outside: '外挂', hipbelt: '腰包/肩带',
}
const zoneMap = computed(() => {
  const map = {}
  const packsRaw = call(() => dao.daoGearPack.list(), []) || []
  packsRaw.forEach((p) => {
    const za = p.zoneAssignments || {}
    Object.keys(za).forEach((gearId) => { map[gearId] = ZONE_NAME[za[gearId]] || '' })
  })
  return map
})
const zoneOf = (gearId) => zoneMap.value[gearId] || ''

/* ── 交互 ── */
function switchMain(v) {
  if (v === view.value) return
  view.value = v
}
function switchInv(t) {
  if (t === invTab.value) return
  invTab.value = t
  activeCat.value = 'all'
}
/** 新增装备：进 gear-detail 的新建态（微信版 addGear 即 navigateTo gear-detail 不带 id） */
function addGear() { go('/gear-detail') }

/** 行囊详情（微信版 gear.js 的 4 处入口统一走 pack-detail?id=） */
function openPack(id) { go('/pack-detail?id=' + id) }
/** 「行囊清单」快捷入口：已有行囊就进最近的，没有就先去新建 */
function openChecklist() {
  if (packs.value.length) return openPack(packs.value[0].id)
  createPack()
}

async function createPack() {
  const r = await wxModal({
    title: '新建行囊',
    editable: true,
    placeholderText: '给行囊起个名字，如：五台山-逆朝',
    confirmColor: '#3FC970',
  })
  if (!r || !r.confirm) return
  const name = (r.content || '').trim() || '新行囊'
  const pack = call(() => gear.createPack(me.value.id, name, 'hike_day'), null)
  if (!pack) { wxToast('创建失败'); return }
  openPack(pack.id)
}

async function autoPack() {
  /* showActionSheet 在用户取消时会 reject，必须自己接住，否则函数直接中断 */
  let res = null
  try {
    res = await window.wx.showActionSheet({
      itemList: TRIP_OPTIONS.map((t) => '按「' + t.name + '」生成'),
    })
  } catch (e) { return }
  if (!res || res.tapIndex == null) return
  const opt = TRIP_OPTIONS[res.tapIndex]
  if (!opt) return
  const pack = call(() => gear.autoPack(me.value.id, opt.key, opt.name + '·一键打包'), null)
  if (!pack) { wxToast('生成失败'); return }
  wxOk('已生成行囊')
  openPack(pack.id)
}

async function importPack() {
  const r = await wxModal({
    title: '一键导入',
    content: '将把公共装备库全部装备导入一个新行囊，确定吗？',
    confirmColor: '#3FC970',
  })
  if (!r || !r.confirm) return
  const pack = call(() => gear.importFromPublic(me.value.id, '公共库导入'), null)
  if (!pack) { wxToast('导入失败'); return }
  wxOk('已导入')
  openPack(pack.id)
}

onMounted(() => {
  me.value = call(() => biz.currentUser(), null)
  mark('gear')
})
</script>

<style scoped>
.row-between { display: flex; align-items: center; justify-content: space-between; gap: 10px; }

.main-tabs {
  display: flex;
  gap: 4px;
  background: var(--card-2);
  border-radius: 14px;
  padding: 4px;
  margin-bottom: 14px;
}
.main-tab {
  flex: 1;
  text-align: center;
  padding: 10px 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--txt-2);
  border-radius: 11px;
  transition: background-color 0.18s, color 0.18s, box-shadow 0.18s;
}
.main-tab.on {
  background: var(--card);
  color: var(--txt-1);
  box-shadow: 0 1px 4px rgba(15, 17, 21, 0.1);
}

.sub-tabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  margin-bottom: 10px;
  background: var(--card-2);
  border-radius: 12px;
}
.sub-tab {
  flex: 1;
  text-align: center;
  padding: 8px 0;
  border-radius: 9px;
  color: var(--txt-2);
  font-size: 13px;
}
.sub-tab.on {
  background: var(--card);
  color: var(--accent);
  font-weight: 700;
}

.pack-actions { display: flex; gap: 8px; margin-bottom: 12px; }
.pack-action { flex: 1; border: 1px solid var(--line); background: var(--card); color: var(--accent); border-radius: 10px; padding: 10px 4px; font-size: 12px; font-family: inherit; }
.pack-hint { font-size: 12px; color: var(--txt-3); line-height: 1.6; margin: 0 2px 12px; }
.pack-card { margin-bottom: 10px; }
.pack-name { font-weight: 700; font-size: 15px; }
.pack-weight { font-size: 21px; font-weight: 700; color: var(--accent); font-variant-numeric: tabular-nums; }
.pack-weight small { font-size: 10px; font-weight: 500; margin-left: 3px; }
.pack-meta { display: flex; align-items: center; gap: 10px; margin: 12px 0 8px; }
.pack-progress { flex: 1; height: 5px; border-radius: 99px; background: var(--card-2); overflow: hidden; }
.pack-progress i { display: block; height: 100%; border-radius: inherit; background: var(--accent); }
.pack-foot { padding-top: 2px; }
.zdot { display: block; width: 10px; height: 10px; border-radius: 50%; }

.cat-scroll {
  overflow-x: auto;
  scrollbar-width: none;
  margin: 0 -14px 12px;
  padding: 0 14px;
}
.cat-scroll::-webkit-scrollbar { display: none; }
.cat-row { display: inline-flex; gap: 8px; white-space: nowrap; }
.cat-chip {
  padding: 8px 15px;
  border-radius: 999px;
  background: var(--card-2);
  color: var(--txt-2);
  font-size: 13px;
  transition: background-color 0.18s, color 0.18s;
}
.cat-chip.on { background: var(--accent); color: var(--accent-ink); font-weight: 600; }
.cat-ic { margin-right: 4px; }
.cat-count { font-size: 11px; opacity: 0.75; margin-left: 2px; }

.gear-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.gear-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 10px 10px 12px;
  box-shadow: var(--card-shadow, none);
  transition: transform 0.16s cubic-bezier(0.34, 1.4, 0.64, 1), box-shadow 0.16s ease;
}
.gear-card:active {
  transform: scale(0.97);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06), 0 3px 10px rgba(0, 0, 0, 0.08);
}
.thumb {
  position: relative;
  height: 96px;
  border-radius: 12px;
  background: var(--card-2);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 9px;
}
/* emoji 图标（同微信版）：大字号全不透明，缩略图尺寸下也能一眼认出装备种类 */
.glyph { font-size: 44px; line-height: 1; }
.qty-badge {
  position: absolute; top: 7px; right: 7px;
  font-size: 10px; font-weight: 700; padding: 2px 6px;
  border-radius: 999px; background: var(--card-3, var(--card-2)); color: var(--txt-2);
}
.zone-badge {
  position: absolute; top: 7px; left: 7px;
  font-size: 10px; font-weight: 600; padding: 3px 8px;
  border-radius: 999px; background: rgba(31, 138, 77, 0.92); color: #fff;
}
.g-brand {
  font-size: 11px; color: var(--txt-3); line-height: 1.3;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.g-name {
  font-size: 13.5px; font-weight: 600; line-height: 1.35; margin-top: 2px;
  display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden;
}
.g-foot { display: flex; align-items: baseline; gap: 6px; margin-top: 4px; }
.g-weight { font-size: 13px; font-weight: 700; color: var(--accent); font-variant-numeric: tabular-nums; }
.g-type { font-size: 11px; color: var(--txt-3); }

.gear-empty { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 44px 0; }
.ge-icon { font-size: 52px; line-height: 1; opacity: 0.5; }
.empty { text-align: center; color: var(--txt-3); font-size: 13px; padding: 30px 0; }
.login-btn { border: none; font-family: inherit; padding: 10px 28px; margin-top: 4px; }

.fab {
  position: fixed; right: 20px; bottom: calc(var(--tab-h) + var(--safe-b) + 18px);
  width: 48px; height: 48px; border: 0; border-radius: 50%;
  background: var(--accent); color: var(--accent-ink); font-size: 26px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.16); z-index: 20;
}
.foot-blank { height: 24px; }
</style>
