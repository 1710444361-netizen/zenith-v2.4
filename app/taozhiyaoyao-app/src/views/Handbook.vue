<template>
  <div class="page no-tab">
    <!-- ===== 详情视图 ===== -->
    <template v-if="cur">
      <div class="pghd">
        <span class="pgb" @click="close">‹ 返回</span>
        <div class="pgt">{{ cur.name }}</div>
        <div class="pgr">
          <span class="fav" :class="{ on: isFav(cur.key) }" @click="toggleFav(cur.key)">{{ isFav(cur.key) ? '★' : '☆' }}</span>
        </div>
      </div>

      <div class="hero card">
        <img v-if="img(cur.key)" :src="img(cur.key)" :alt="cur.name" class="hero-img" :class="{ cover: isPhoto(cur.key) }">
        <div class="hero-meta">
          <span class="cat-chip" :style="{ color: cur.color, borderColor: cur.color }">{{ catName(cur.cat) }}</span>
          <div class="hero-brief">{{ cur.brief }}</div>
          <div class="tags">
            <span v-for="t in cur.tags" :key="t" class="tag" @click="q = t; cur = null">{{ t }}</span>
          </div>
          <div v-if="mainCredit" class="credit">
            <a :href="mainCredit.source" target="_blank" rel="noopener">图 · {{ mainCredit.line }}</a>
          </div>
        </div>
      </div>

      <template v-for="(sec, si) in cur.sections" :key="si">
        <div v-if="sec.type === 'steps'" class="card">
          <div class="sec-title"><span class="dot" :style="{ background: cur.color }"></span>{{ sec.title }}</div>
          <div v-for="(it, ii) in sec.items" :key="ii" class="step">
            <div class="step-badge">{{ ii + 1 }}</div>
            <div class="step-body">
              <img v-if="stepImg(cur.key, ii)" :src="stepImg(cur.key, ii)" class="step-img" loading="lazy" :alt="`${cur.name} 第 ${ii + 1} 步`">
              <div class="step-txt" v-html="hl(it)"></div>
            </div>
          </div>
        </div>
        <div v-else-if="sec.type === 'warn'" class="card warn-card">
          <div class="sec-title warn"><TIcon name="alert" /> {{ sec.title }}</div>
          <div v-for="(it, ii) in sec.items" :key="ii" class="li" v-html="hl(it)"></div>
        </div>
        <div v-else-if="sec.type === 'tips'" class="card tips-card">
          <div class="sec-title tips">✦ {{ sec.title }}</div>
          <div v-for="(it, ii) in sec.items" :key="ii" class="li" v-html="hl(it)"></div>
        </div>
        <div v-else class="card">
          <div class="sec-title"><span class="dot" :style="{ background: cur.color }"></span>{{ sec.title }}</div>
          <div v-for="(it, ii) in sec.items" :key="ii" class="li" v-html="hl(it)"></div>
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

      <div v-if="related.length" class="card">
        <div class="sec-title"><span class="dot" :style="{ background: cur.color }"></span>相关条目</div>
        <div class="rel-row">
          <span v-for="r in related" :key="r.key" class="rel" @click="open(r.key)">{{ r.name }}</span>
        </div>
      </div>

      <div class="disclaimer">应急参考内容，不能替代专业培训与医疗判断。</div>
    </template>

    <!-- ===== 列表视图 ===== -->
    <template v-else>
      <div class="pghd">
        <span class="pgb" @click="back">‹ 返回</span>
        <div class="pgt">知识手册</div>
        <div class="pgr">
          <span class="pgmute">{{ stat.total }} 条 · 离线</span>
        </div>
      </div>

      <div class="search-box">
        <input v-model="q" type="search" placeholder="搜索：失温 / 绳结 / 雪崩 / 止血…" enterkeyhint="search">
        <span v-if="q" class="clr" @click="q = ''">×</span>
      </div>

      <div class="chips">
        <span class="chip" :class="{ on: cat === 'all' }" @click="cat = 'all'">全部</span>
        <span v-for="c in cats" :key="c.key" class="chip" :class="{ on: cat === c.key }" @click="cat = c.key">
          {{ c.name }} <i>{{ countOf(c.key) }}</i>
        </span>
        <span v-if="favs.length" class="chip fav-chip" :class="{ on: cat === 'fav' }" @click="cat = 'fav'">★ 收藏</span>
      </div>

      <div v-if="!q" class="hot-row">
        <span class="tiny">热门：</span>
        <span v-for="h in hot" :key="h" class="hot" @click="q = h">{{ h }}</span>
      </div>

      <div v-if="!q && cat === 'all'" class="card featured">
        <div class="sec-title"><span class="dot"></span>急救速达</div>
        <div class="feat-row">
          <div v-for="f in featured" :key="f.key" class="feat" @click="open(f.key)">
            <img v-if="img(f.key)" :src="img(f.key)" class="feat-img" :class="{ contain: !isPhoto(f.key) }" loading="lazy">
            <span>{{ short(f.name) }}</span>
          </div>
        </div>
      </div>

      <div class="cnt muted" v-if="list.length">{{ list.length }} 条结果</div>
      <div v-for="e in list" :key="e.key" class="entry card" @click="open(e.key)">
        <img v-if="img(e.key)" :src="img(e.key)" class="thumb" :class="{ contain: !isPhoto(e.key) }" loading="lazy" :alt="e.name">
        <div class="col flex-1">
          <div class="row" style="justify-content: space-between">
            <b>{{ e.name }}</b>
            <span class="star" :class="{ on: isFav(e.key) }" @click.stop="toggleFav(e.key)">{{ isFav(e.key) ? '★' : '' }}</span>
          </div>
          <span class="muted clamp2">{{ e.brief }}</span>
          <span class="tiny" :style="{ color: e.color }">{{ catName(e.cat) }} · {{ secCount(e) }}</span>
        </div>
      </div>
      <div v-if="!list.length" class="empty muted">
        没有匹配「{{ q }}」的条目<span v-if="suggest.length">，试试：<b>{{ suggest.join(' / ') }}</b></span>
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
import KB_IMG from '../utils/kb-images.js'
import CREDITS from '../data/photo-credits.js'
import { mark } from '../utils/progress.js'

const router = useRouter()

const q = ref('')
const cat = ref('all')
const cur = ref(null)
const favs = ref(JSON.parse(localStorage.getItem('tzyy:kb-fav') || '[]'))

const cats = computed(() => call(() => handbook.HANDBOOK_CATS, []) || [])
const stat = computed(() => call(handbook.stats, { total: '—' }) || { total: '—' })
const hot = computed(() => call(() => handbook.HOT_KEYWORDS, []) || [])
const featured = computed(() => call(handbook.featured, []) || [])

const list = computed(() => {
  if (cat.value === 'fav') {
    return (call(handbook.all, []) || []).filter((e) => favs.value.includes(e.key))
  }
  if (!q.value.trim()) return cat.value === 'all' ? (call(handbook.all, []) || []) : (call(handbook.byCat, [], cat.value) || [])
  const scored = call(handbook.searchScored, [], q.value, cat.value === 'all' ? undefined : cat.value) || []
  return scored.map((x) => (x.entry ? x.entry : x)).filter(Boolean)
})

const suggest = computed(() => {
  if (!q.value.trim() || list.value.length) return []
  const s = call(handbook.suggest, null, q.value)
  return (s && s.suggestions) || []
})

const related = computed(() => {
  if (!cur.value) return []
  return (cur.value.related || []).map((k) => call(handbook.get, null, k)).filter(Boolean)
})

function short(n) {
  return n.replace(/（.*）/, '')
}
function countOf(key) {
  return (call(handbook.byCat, [], key) || []).length
}
function catName(key) {
  const c = cats.value.find((x) => x.key === key)
  return c ? c.name : key
}
function secCount(e) {
  const n = (e.sections || []).reduce((a, s) => a + (s.items || []).length, 0)
  return `${n} 要点`
}
function img(key) {
  return (KB_IMG[key] && KB_IMG[key].main) || ''
}
/** 实拍照片条目：主图 cover 裁切；线稿图解 contain 完整显示 */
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
const gallery = computed(() => {
  if (!cur.value || !isPhoto(cur.value.key)) return []
  return ((KB_IMG[cur.value.key] && KB_IMG[cur.value.key].steps) || []).map((src) => {
    const c = creditOf(cur.value.key, src)
    return { src, line: c ? c.line : '', source: c ? c.source : '' }
  })
})
function open(key) {
  cur.value = call(handbook.get, null, key)
  window.scrollTo(0, 0)
}
function close() {
  cur.value = null
}
function back() {
  router.back()
}
function isFav(k) {
  return favs.value.includes(k)
}
function toggleFav(k) {
  const i = favs.value.indexOf(k)
  if (i >= 0) favs.value.splice(i, 1)
  else favs.value.push(k)
  localStorage.setItem('tzyy:kb-fav', JSON.stringify(favs.value))
}
/** 关键词高亮 + **加粗** 渲染（先转义再注入，防 XSS） */
function hl(text) {
  let t = String(text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const kw = q.value.trim()
  if (kw && cur.value) {
    try {
      t = t.replace(new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), (m) => `<mark>${m}</mark>`)
    } catch (e) { /* ignore */ }
  }
  return t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
}

watch(cat, () => window.scrollTo(0, 0))
onMounted(() => {
  const key = router.currentRoute.value.query.key
  if (key) open(String(key))
  const cat0 = router.currentRoute.value.query.cat
  if (cat0) cat.value = String(cat0)
})

onMounted(() => mark('kb'))
</script>

<style scoped>
.search-box { position: relative; margin-bottom: 10px; }
.search-box input { padding-right: 34px; }
.clr { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); color: var(--txt-3); font-size: 20px; }
.chips { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 10px; scrollbar-width: none; }
.chips::-webkit-scrollbar { display: none; }
.chip { flex-shrink: 0; border: 1px solid var(--line); background: var(--card); border-radius: 999px; padding: 5px 12px; font-size: 13px; color: var(--txt-2); }
.chip.on { background: var(--accent); color: var(--accent-ink); border-color: var(--accent); }
.chip i { font-style: normal; opacity: 0.7; font-size: 11px; margin-left: 2px; }
.chip.fav-chip.on { background: #b8860b; border-color: #b8860b; }
.hot-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 12px; }
.hot { font-size: 12px; color: var(--accent); background: rgba(31, 138, 77, 0.12); border-radius: 999px; padding: 3px 10px; }
.feat-row { display: flex; gap: 10px; overflow-x: auto; padding-top: 4px; scrollbar-width: none; }
.feat-row::-webkit-scrollbar { display: none; }
.feat { flex-shrink: 0; width: 92px; display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 11px; color: var(--txt-2); }
.feat-img { width: 92px; height: 64px; object-fit: cover; border-radius: 8px; background: var(--bg-2); }
.cnt { margin: 2px 2px 8px; }
.entry { display: flex; gap: 12px; align-items: flex-start; cursor: pointer; }
.entry:active { opacity: 0.8; }
.thumb { width: 96px; height: 68px; object-fit: cover; border-radius: 8px; background: var(--bg-2); flex-shrink: 0; }
.thumb.contain { object-fit: contain; padding: 7px; }
.clamp2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.star { color: var(--txt-3); font-size: 16px; }
.star.on { color: #f5c542; }
.empty { text-align: center; padding: 40px 20px; }
/* —— 详情 —— */
.hero { padding: 0; overflow: hidden; }
.hero-img { width: 100%; height: 182px; object-fit: contain; display: block; background: var(--bg-2); }
.hero-img.cover { object-fit: cover; }
.hero-meta { padding: 12px 14px 14px; }
.cat-chip { display: inline-block; font-size: 11px; border: 1px solid; border-radius: 999px; padding: 2px 10px; margin-bottom: 8px; }
.hero-brief { font-size: 14px; line-height: 1.7; color: var(--txt-1); }
.tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.tag { font-size: 11px; color: var(--txt-2); background: var(--bg-2); border-radius: 999px; padding: 2px 9px; }
.credit { margin-top: 10px; font-size: 11px; color: var(--txt-3); }
.credit a { color: var(--txt-3); text-decoration: none; }
.gal { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.gal-i { margin: 0; }
.gal-i img { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; border-radius: 8px; background: var(--bg-2); display: block; }
.gal-i figcaption { font-size: 10px; color: var(--txt-3); margin-top: 4px; line-height: 1.4; }
.gal-i figcaption a { color: var(--txt-3); text-decoration: none; }
.src-note { margin-top: 10px; line-height: 1.5; }
.fav { font-size: 22px; color: var(--txt-3); cursor: pointer; }
.fav.on { color: #f5c542; }
.step { display: flex; gap: 10px; margin-bottom: 14px; }
.step:last-child { margin-bottom: 2px; }
.step-badge { flex-shrink: 0; width: 22px; height: 22px; border-radius: 50%; background: var(--accent); color: var(--accent-ink); font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; margin-top: 2px; }
.step-body { flex: 1; min-width: 0; }
.step-img { width: 100%; border-radius: 10px; background: var(--bg-2); display: block; margin-bottom: 7px; }
.step-txt { font-size: 14px; line-height: 1.7; }
.li { font-size: 14px; line-height: 1.7; padding: 4px 0; }
.li::before { content: '·'; color: var(--txt-3); margin-right: 6px; }
/* 警示/提示卡与普通卡同一套瓷砖，语义由标题文字颜色承担 */
.rel-row { display: flex; flex-wrap: wrap; gap: 8px; }
.rel { font-size: 13px; background: var(--bg-2); border: 1px solid var(--line); border-radius: 999px; padding: 6px 13px; color: var(--txt-1); }
.rel:active { background: var(--card-2); }
.disclaimer { text-align: center; font-size: 11px; color: var(--txt-3); padding: 12px 0 20px; }
mark { background: rgba(245, 197, 66, 0.35); color: inherit; border-radius: 2px; padding: 0 1px; }
strong { color: #f5c542; font-weight: 600; }
</style>
