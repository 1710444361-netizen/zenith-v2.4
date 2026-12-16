<template>
  <div class="page no-tab">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">装备严选</div>
      <div class="pgb" @click="go('/cart')">
        购物车<span v-if="cartCount" class="cart-dot">{{ cartCount }}</span>
      </div>
    </div>

    <!-- 按行程配装备：这是本板块与普通电商的区别 -->
    <div v-if="plan" class="hero rec">
      <div class="rec-h">
        <span class="rec-t">按行程配装备</span>
        <span class="rec-s" @click="go('/plan')">换一条 ›</span>
      </div>
      <div class="rec-plan">
        <span class="rp-name">{{ plan.name }}</span>
        <span
          v-if="plan.rating"
          class="rp-lv"
          :style="{ background: plan.rating.levelColor }"
        >{{ plan.rating.levelName }} {{ plan.rating.score }}</span>
      </div>
      <div class="tiny rec-meta">
        {{ plan.distanceKm }}km · 爬升 {{ plan.ascentM }}m · {{ planDays(plan) }} 天
      </div>
      <div class="rec-tags">
        <span class="tint">本次强度必备 {{ must.length }} 件</span>
        <span class="tint">通用常备 {{ good.length }} 件</span>
      </div>
    </div>

    <div v-else class="hero rec empty">
      <div class="rec-t">按行程配装备</div>
      <div class="tiny" style="margin: 6px 0 10px">
        先有一条行程，装备清单才对得上。系统会按坡度、爬升、天数算出这条线真正需要什么。
      </div>
      <div class="row">
        <div class="btn" @click="go('/plan-edit')">创建行程</div>
        <div class="btn btn-primary" @click="seed">载入演示行程</div>
      </div>
    </div>

    <!-- 助农路餐入口：装备板块旁边的另一条线，钱不进平台 -->
    <div class="aid-entry" @click="go('/trailfood')">
      <div class="ae-ic">🌾</div>
      <div class="flex-1">
        <div class="ae-t">助农路餐 · 平台 0 利润</div>
        <div class="ae-s">按行程算热量缺口，收益全额结算给合作社农户</div>
      </div>
      <div class="ae-go">去配 ›</div>
    </div>

    <!-- 搜索 + 分类 -->
    <div class="tools">
      <input v-model="kw" placeholder="搜索装备、品牌" />
      <div class="chiprow" style="margin-top: 10px">
        <span
          v-for="c in SHOP_CATS"
          :key="c.id"
          class="c"
          :class="{ on: cat === c.id }"
          @click="cat = c.id"
        >{{ c.name }}</span>
      </div>
    </div>

    <!-- 推荐分组（未筛选时） -->
    <template v-if="!filtering">
      <div v-if="must.length" class="sect">
        <span class="st">本次强度必备</span>
        <span class="sa">这条线才用得上的</span>
      </div>
      <div v-if="must.length" class="grid">
        <div v-for="it in must" :key="it.id" class="gi" @click="go('/shop-item?id=' + it.id)">
          <div class="gi-img">
            <img v-if="it.photo" :src="it.photo" loading="lazy" :alt="it.name" />
            <span v-else class="gi-glyph">{{ it.glyph }}</span>
            <span class="gi-match">{{ it.match }}%</span>
          </div>
          <div class="gi-name">{{ it.name }}</div>
          <div class="gi-price">¥{{ it.price }}<s v-if="it.orig">¥{{ it.orig }}</s></div>
          <div class="gi-add" @click.stop="add(it)">加入购物车</div>
        </div>
      </div>

      <div class="sect"><span class="st">通用常备</span></div>
      <div class="grid">
        <div v-for="it in good" :key="it.id" class="gi" @click="go('/shop-item?id=' + it.id)">
          <div class="gi-img">
            <img v-if="it.photo" :src="it.photo" loading="lazy" :alt="it.name" />
            <span v-else class="gi-glyph">{{ it.glyph }}</span>
          </div>
          <div class="gi-name">{{ it.name }}</div>
          <div class="gi-price">¥{{ it.price }}<s v-if="it.orig">¥{{ it.orig }}</s></div>
          <div class="gi-add" @click.stop="add(it)">加入购物车</div>
        </div>
      </div>
    </template>

    <!-- 筛选结果 -->
    <template v-else>
      <div class="sect">
        <span class="st">筛选结果</span>
        <span class="sa">{{ list.length }} 件</span>
      </div>
      <div v-if="list.length" class="grid">
        <div v-for="it in list" :key="it.id" class="gi" @click="go('/shop-item?id=' + it.id)">
          <div class="gi-img">
            <img v-if="it.photo" :src="it.photo" loading="lazy" :alt="it.name" />
            <span v-else class="gi-glyph">{{ it.glyph }}</span>
          </div>
          <div class="gi-name">{{ it.name }}</div>
          <div class="gi-price">¥{{ it.price }}<s v-if="it.orig">¥{{ it.orig }}</s></div>
          <div class="gi-add" @click.stop="add(it)">加入购物车</div>
        </div>
      </div>
      <div v-else class="card muted">没有匹配的装备，换个关键词试试。</div>
    </template>

    <!-- 严选标准（商业可信度） -->
    <div class="sect"><span class="st">严选标准</span></div>
    <div class="list">
      <div v-for="s in STANDARDS" :key="s.t" class="lrow">
        <div class="lic">{{ s.i }}</div>
        <div class="lmain">
          <div class="lt">{{ s.t }}</div>
          <div class="ls">{{ s.s }}</div>
        </div>
      </div>
    </div>
    <div class="tiny foot">
      装备页面里的每件商品都挂了对应的教学条目，买之前能先看懂怎么用 —— 这是我们与传统装备电商最大的不同。
    </div>
  </div>
</template>

<script setup>
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { SHOP_CATS, SHOP_ITEMS, recommend } from '../data/shop.js'
import { planDays } from '../utils/trip.js'
import { store, seedDemo, refresh as refreshStore } from '../store.js'
import { addToCart, cartCount } from '../store/commerce.js'
import { toast } from '../wx/toast.js'
import { mark } from '../utils/progress.js'

const router = useRouter()
const go = (p) => router.push(p)
const back = () => safeBack('/gear')

const kw = ref('')
const cat = ref('all')

const STANDARDS = [
  { i: '证', t: '认证可查', s: '绳索 / 头盔 / 锁具必须提供 CE、UIAA 或 GB 认证编号' },
  { i: '教', t: '配套教学', s: '每件装备挂靠知识手册或装备教学条目，先看懂再买' },
  { i: '退', t: '15 天可退', s: '未使用、吊牌齐全即可退换，运费平台承担' },
  { i: '救', t: '救援联动', s: '在我站购买的装备可登记入救援档案，出事时说清带了什么' },
]

const plan = computed(() => store.plans.find((p) => p.rating) || store.plans[0] || null)

const rec = computed(() =>
  recommend({
    score: (plan.value && plan.value.rating && plan.value.rating.score) || 20,
    days: planDays(plan.value),
  }),
)
const must = computed(() => rec.value.filter((x) => x.fit === 'must'))
const good = computed(() => rec.value.filter((x) => x.fit === 'good'))

const filtering = computed(() => cat.value !== 'all' || kw.value.trim() !== '')
const list = computed(() => {
  const k = kw.value.trim().toLowerCase()
  return SHOP_ITEMS.filter((it) => {
    if (cat.value !== 'all' && it.cat !== cat.value) return false
    if (!k) return true
    return (
      it.name.toLowerCase().includes(k) ||
      it.brand.toLowerCase().includes(k) ||
      (it.spec || '').toLowerCase().includes(k)
    )
  })
})

function add(it) {
  addToCart(it.id, 1)
  toast({ title: `已加入购物车 · ${it.name}`, icon: 'success' })
}

function seed() {
  seedDemo()
  toast({ title: '已载入演示行程', icon: 'success' })
}

onMounted(() => {
  // 冷启动直接进本页时 store 还是空的，装备推荐会拿不到行程
  refreshStore()
  mark('shop')
})
</script>

<style scoped>
.cart-dot {
  display: inline-block;
  min-width: 18px;
  height: 18px;
  line-height: 18px;
  text-align: center;
  border-radius: 9px;
  background: var(--accent);
  color: var(--accent-ink);
  font-size: 11px;
  font-weight: 700;
  margin-left: 6px;
  padding: 0 5px;
}

/* 行程推荐 */
.rec-h {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.rec-t {
  font-size: 13px;
  font-weight: 600;
  color: var(--txt-2);
}
.rec-s {
  font-size: 12px;
  color: var(--accent);
}
.rec-plan {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 7px 0 2px;
}
.rp-name {
  font-size: 17px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rp-lv {
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  border-radius: 999px;
  padding: 2px 9px;
  flex: none;
}
.rec-meta {
  margin-bottom: 10px;
}
.rec-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.rec.empty .rec-t {
  font-size: 15px;
  color: var(--txt-1);
}

.tools {
  margin: 18px 0 0;
}

/* 商品网格 */
.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.gi {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-card);
  overflow: hidden;
  transition: border-color 0.15s, transform 0.12s;
}
.gi:active {
  transform: scale(0.985);
  border-color: var(--line-strong);
}
.gi-img {
  position: relative;
  aspect-ratio: 3 / 2;
  background: var(--bg-2);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.gi-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.gi-glyph {
  font-size: 30px;
  font-weight: 700;
  color: var(--accent);
}
.gi-match {
  position: absolute;
  top: 6px;
  left: 6px;
  font-size: 10px;
  font-weight: 700;
  background: var(--accent);
  color: var(--accent-ink);
  border-radius: 6px;
  padding: 2px 6px;
}
.gi-name {
  font-size: 13px;
  font-weight: 600;
  padding: 9px 10px 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 44px;
}
.gi-price {
  font-size: 15px;
  font-weight: 700;
  color: var(--accent);
  padding: 3px 10px 8px;
}
.gi-price s {
  font-size: 11px;
  font-weight: 400;
  color: var(--txt-3);
  margin-left: 5px;
}
.gi-add {
  font-size: 12px;
  text-align: center;
  padding: 8px 0;
  border-top: 1px solid var(--line);
  color: var(--txt-2);
}
.gi-add:active {
  background: var(--accent-soft);
  color: var(--accent);
}

.foot {
  margin: 14px 2px 0;
  line-height: 1.6;
}

/* 助农路餐入口：绿到底，与装备板块视觉上明确分开 */
.aid-entry {
  display: flex;
  align-items: center;
  gap: 10px;
  background: linear-gradient(150deg, rgba(31, 138, 77, 0.92) 0%, rgba(10, 74, 46, 0.96) 100%);
  border-radius: 14px;
  padding: 13px 14px;
  margin-bottom: 12px;
  color: #fff;
  box-shadow: 0 6px 18px rgba(10, 74, 46, 0.24);
}
.ae-ic { font-size: 24px; }
.ae-t { font-size: 15px; font-weight: 800; }
.ae-s { font-size: 12px; opacity: 0.92; margin-top: 2px; }
.ae-go { font-size: 13px; font-weight: 700; }
.aid-entry:active { transform: scale(0.985); }
</style>
