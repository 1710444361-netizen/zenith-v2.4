<template>
  <div class="page no-tab">
    <!-- ===== 详情 ===== -->
    <template v-if="cur">
      <div class="pghd">
        <span class="pgb" @click="cur = null">‹ 返回</span>
        <div class="pgt">{{ cur.name }}</div>
        <div class="pgr">
          <span class="fav" :class="{ on: isFav(cur.key) }" @click="toggleFav(cur.key)">{{ isFav(cur.key) ? '★' : '☆' }}</span>
        </div>
      </div>

      <div class="hero card">
        <img v-if="img(cur.key)" :src="img(cur.key)" class="hero-img" :class="{ cover: isPhoto(cur.key) }" :alt="cur.name">
        <div class="hero-meta">
          <span class="sport-chip" :style="{ color: cur.color, borderColor: cur.color }">{{ sportName(cur.sport) }}</span>
          <div class="brief">{{ cur.brief }}</div>
          <div class="tags"><span v-for="t in cur.tags" :key="t" class="tag">{{ t }}</span></div>
          <div v-if="mainCredit" class="credit">
            <a :href="mainCredit.source" target="_blank" rel="noopener">图 · {{ mainCredit.line }}</a>
          </div>
        </div>
      </div>

      <template v-for="(sec, si) in cur.sections" :key="si">
        <div v-if="sec.type === 'steps'" class="card">
          <div class="sec-title"><span class="dot" :style="{ background: cur.color }"></span>{{ sec.title }}</div>
          <div v-for="(it, ii) in sec.items" :key="ii" class="step">
            <div class="badge">{{ ii + 1 }}</div>
            <div class="step-body">
              <img v-if="stepImg(cur.key, ii)" :src="stepImg(cur.key, ii)" class="step-img" loading="lazy" :alt="`${cur.name} 第 ${ii + 1} 步`">
              <div class="txt">{{ it }}</div>
            </div>
          </div>
        </div>
        <div v-else-if="sec.type === 'warn'" class="card warn-card">
          <div class="sec-title warn"><TIcon name="alert" /> {{ sec.title }}</div>
          <div v-for="(it, ii) in sec.items" :key="ii" class="li">{{ it }}</div>
        </div>
        <div v-else class="card">
          <div class="sec-title"><span class="dot" :style="{ background: cur.color }"></span>{{ sec.title }}</div>
          <div v-for="(it, ii) in sec.items" :key="ii" class="li">{{ it }}</div>
        </div>
      </template>

      <!-- 实物参考图（多角度实拍，替代自绘步骤图） -->
      <div v-if="gallery.length" class="card">
        <div class="sec-title"><span class="dot" :style="{ background: cur.color }"></span>实物参考图</div>
        <div class="gal">
          <figure v-for="g in gallery" :key="g.src" class="gal-i">
            <img :src="g.src" loading="lazy" :alt="`${cur.name} 实拍`">
            <figcaption v-if="g.line">
              <a :href="g.source" target="_blank" rel="noopener">{{ g.line }}</a>
            </figcaption>
          </figure>
        </div>
        <div class="tiny src-note">
          图片来源：维基共享资源（Wikimedia Commons）。CC0 / 公有领域可自由使用；CC BY / CC BY-SA 已标注作者与授权。
        </div>
      </div>

      <div v-if="relList.length" class="card">
        <div class="sec-title"><span class="dot" :style="{ background: cur.color }"></span>相关条目</div>
        <div class="rel-row">
          <span v-for="r in relList" :key="r.key" class="rel" @click="open(r.key)">{{ r.name }}</span>
        </div>
      </div>
      <div class="tiny disclaimer">教学参考，不能替代正规培训。技术性操作请先在低风险环境练习。</div>
    </template>

    <!-- ===== 列表 ===== -->
    <template v-else>
      <div class="pghd">
        <span class="pgb" @click="back">‹ 返回</span>
        <div class="pgt">装备教学</div>
        <div class="pgr">
          <span class="pgmute">{{ all.length }} 条</span>
        </div>
      </div>

      <div class="chips">
        <span v-for="sp in sports" :key="sp.key" class="chip" :class="{ on: sport === sp.key }" @click="sport = sp.key">
          {{ sp.name }} <i>{{ countOf(sp.key) }}</i>
        </span>
      </div>

      <div class="cnt muted" v-if="list.length">{{ list.length }} 条</div>
      <div v-for="e in list" :key="e.key" class="entry card" @click="open(e.key)">
        <img v-if="img(e.key)" :src="img(e.key)" class="thumb" :class="{ contain: !isPhoto(e.key) }" loading="lazy" :alt="e.name">
        <div class="col flex-1">
          <b>{{ e.name }}</b>
          <span class="muted clamp2">{{ e.brief }}</span>
          <span class="tiny" :style="{ color: e.color }">{{ sportName(e.sport) }} · {{ stepCount(e) }} 步</span>
        </div>
      </div>
      <div style="height: 30px"></div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import TIcon from '../components/TIcon.vue'
import { useRouter } from 'vue-router'
import { handbook, call } from '../bridge.js'
import { GEAR_COURSE, GEAR_SPORTS } from '../data/gear-course.js'
import KB_IMG from '../utils/kb-images.js'
import CREDITS from '../data/photo-credits.js'
import { mark } from '../utils/progress.js'

const router = useRouter()
const sport = ref('all')
const cur = ref(null)
const favs = ref(JSON.parse(localStorage.getItem('tzyy:gc-fav') || '[]'))
const sports = [{ key: 'all', name: '全部' }].concat(GEAR_SPORTS)

/** 基础组 = handbook 的 gear 分类（登山杖/背包/帐篷等），其余组来自装备教学数据 */
const basicEntries = computed(() => call(handbook.byCat, [], 'gear') || [])
const all = computed(() => {
  const basics = basicEntries.value.map((e) => ({ ...e, sport: 'basic', color: e.color || '#FFB020' }))
  return GEAR_COURSE.concat(basics)
})

const list = computed(() => {
  if (sport.value === 'all') return all.value
  if (sport.value === 'basic') return all.value.filter((e) => !e.sport || e.sport === 'basic')
  return all.value.filter((e) => e.sport === sport.value)
})

function countOf(key) {
  if (key === 'all') return all.value.length
  if (key === 'basic') return all.value.filter((e) => !e.sport || e.sport === 'basic').length
  return all.value.filter((e) => e.sport === key).length
}
function sportName(k) {
  const s = GEAR_SPORTS.find((x) => x.key === k)
  return s ? s.name : k
}
function stepCount(e) {
  const st = (e.sections || []).find((s) => s.type === 'steps')
  return st ? st.items.length : 0
}
function img(key) {
  return (KB_IMG[key] && KB_IMG[key].main) || ''
}
/** 实拍照片条目：主图用 cover，步骤图解不再挂到文字步骤上 */
function isPhoto(key) {
  return img(key).startsWith('/gear/')
}
function stepImg(key, i) {
  if (isPhoto(key)) return ''          // 照片条目的多角度图放进「实物参考图」，不冒充分步图
  return (KB_IMG[key] && KB_IMG[key].steps[i]) || ''
}
function creditOf(key, src) {
  const name = String(src || '').split('/').pop()
  return (CREDITS[key] || []).find((r) => r.file === name) || null
}
const mainCredit = computed(() => (cur.value ? creditOf(cur.value.key, img(cur.value.key)) : null))
/** 实物参考图组（照片条目才有） */
const gallery = computed(() => {
  if (!cur.value || !isPhoto(cur.value.key)) return []
  return ((KB_IMG[cur.value.key] && KB_IMG[cur.value.key].steps) || []).map((src) => {
    const c = creditOf(cur.value.key, src)
    return { src, line: c ? c.line : '', source: c ? c.source : '' }
  })
})
function open(key) {
  const e = all.value.find((x) => x.key === key)
  if (e) {
    cur.value = e
    window.scrollTo(0, 0)
  }
}
function isFav(k) {
  return favs.value.includes(k)
}
function toggleFav(k) {
  const i = favs.value.indexOf(k)
  if (i >= 0) favs.value.splice(i, 1)
  else favs.value.push(k)
  localStorage.setItem('tzyy:gc-fav', JSON.stringify(favs.value))
}
/** related：教学数据内部互跳 + handbook 绳结条目 */
const relList = computed(() => {
  if (!cur.value) return []
  return (cur.value.related || [])
    .map((k) => {
      const inCourse = all.value.find((x) => x.key === k)
      if (inCourse) return inCourse
      const inHb = call(handbook.get, null, k)
      return inHb ? { ...inHb, _hb: true } : null
    })
    .filter(Boolean)
})

watch(sport, () => window.scrollTo(0, 0))

onMounted(() => {
  const k = router.currentRoute.value.query.key
  if (k) open(String(k))
})

onMounted(() => {
  const k = router.currentRoute.value.query.key
  if (k) open(String(k))
})

onMounted(() => mark('kb'))
</script>

<style scoped>
.chips { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 10px; scrollbar-width: none; }
.chips::-webkit-scrollbar { display: none; }
.chip { flex-shrink: 0; border: 1px solid var(--line); background: var(--card); border-radius: 999px; padding: 6px 13px; font-size: 13px; color: var(--txt-2); }
.chip.on { background: var(--accent); color: var(--accent-ink); border-color: var(--accent); }
.chip i { font-style: normal; opacity: 0.7; font-size: 11px; }
.cnt { margin: 2px 2px 8px; }
.entry { display: flex; gap: 12px; align-items: flex-start; cursor: pointer; }
.entry:active { opacity: 0.8; }
.thumb { width: 110px; height: 72px; object-fit: cover; border-radius: 8px; background: var(--bg-2); flex-shrink: 0; }
.thumb.contain { object-fit: contain; padding: 7px; }
.clamp2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
/* 详情 */
.hero { padding: 0; overflow: hidden; }
.hero-img { width: 100%; height: 210px; object-fit: contain; display: block; background: var(--bg-2); }
.hero-img.cover { object-fit: cover; background: var(--card-2); }
.hero-meta { padding: 12px 14px 14px; }
.sport-chip { display: inline-block; font-size: 11px; border: 1px solid; border-radius: 999px; padding: 2px 10px; margin-bottom: 8px; }
.brief { font-size: 14px; line-height: 1.7; }
.tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.tag { font-size: 11px; color: var(--txt-2); background: var(--bg-2); border-radius: 999px; padding: 2px 9px; }
.credit { margin-top: 10px; font-size: 11px; color: var(--txt-3); }
.credit a { color: var(--txt-3); text-decoration: none; }
.fav { font-size: 22px; color: var(--txt-3); }
.fav.on { color: #f5c542; }
.step { display: flex; gap: 10px; margin-bottom: 14px; }
.step:last-child { margin-bottom: 2px; }
.badge { flex-shrink: 0; width: 22px; height: 22px; border-radius: 50%; background: var(--accent); color: var(--accent-ink); font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; margin-top: 2px; }
.step-body { flex: 1; min-width: 0; }
.step-img { width: 100%; border-radius: 10px; background: var(--bg-2); display: block; margin-bottom: 7px; }
.txt { font-size: 14px; line-height: 1.7; }
/* 实物参考图组 */
.gal { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.gal-i { margin: 0; }
.gal-i img { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; border-radius: 8px; background: var(--bg-2); display: block; }
.gal-i figcaption { font-size: 10px; color: var(--txt-3); margin-top: 4px; line-height: 1.4; }
.gal-i figcaption a { color: var(--txt-3); text-decoration: none; }
.src-note { margin-top: 10px; line-height: 1.5; }
.li { font-size: 14px; line-height: 1.7; padding: 4px 0; }
.li::before { content: '·'; color: var(--txt-3); margin-right: 6px; }
/* 警示卡与普通卡同一套瓷砖，语义由红色标题文字承担 */
.rel-row { display: flex; flex-wrap: wrap; gap: 8px; }
.rel { font-size: 13px; background: var(--bg-2); border: 1px solid var(--line); border-radius: 999px; padding: 6px 13px; }
.disclaimer { text-align: center; padding: 12px 0 20px; }
</style>
