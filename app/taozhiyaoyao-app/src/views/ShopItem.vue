<template>
  <div class="page no-tab detail-page">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgb" @click="go('/cart')">
        购物车<span v-if="cartCount" class="cart-dot">{{ cartCount }}</span>
      </div>
    </div>

    <template v-if="it">
      <div class="shot">
        <img v-if="it.photo" :src="it.photo" :alt="it.name" />
        <span v-else class="glyph">{{ it.glyph }}</span>
      </div>

      <div class="head">
        <div class="brand">{{ isFood ? it.origin : it.brand }}</div>
        <div class="name">{{ it.name }}</div>
        <div class="price-row">
          <span class="price">¥{{ it.price }}</span>
          <s v-if="it.orig" class="orig">¥{{ it.orig }}</s>
          <span class="save" v-if="it.orig">省 ¥{{ it.orig - it.price }}</span>
          <span v-if="isFood && it.aid" class="save">助农 · 农户得 ¥{{ it.farmerCut }}</span>
        </div>
        <div v-if="isFood" class="tiny">
          已售 {{ it.sold }} 份 · 库存 {{ it.stock }} · 每份 {{ it.netG }}g · {{ it.kcalPer100 }}kcal/100g
        </div>
        <div v-else class="tiny">评分 {{ it.rating }} · 已售 {{ it.sold }} 件 · 库存 {{ it.stock }}</div>
      </div>

      <!-- 为什么推荐：把商品和行程绑在一起 -->
      <div class="card why">
        <div class="why-t">
          <span class="dot"></span>
          为什么给你推荐
          <span v-if="plan" class="why-fit" :style="{ color: plan.rating && plan.rating.levelColor }">
            匹配度 {{ matchPct }}%
          </span>
        </div>
        <div class="why-s">{{ it.why }}</div>
        <div v-if="plan" class="why-plan">
          当前行程：<b>{{ plan.name }}</b>
          <span v-if="plan.rating">（{{ plan.rating.levelName }} {{ plan.rating.score }} 分）</span>
        </div>
        <div v-else class="why-plan">还没有行程，先去创建一条，推荐会更准。</div>
      </div>

      <!-- 关键参数：路餐看营养与保质期，装备看规格与认证 -->
      <div class="sect"><span class="st">关键参数</span></div>
      <div v-if="isFood" class="list">
        <div class="lrow">
          <div class="lmain"><div class="lt">规格</div></div>
          <div class="tiny">{{ it.unit }}</div>
        </div>
        <div class="lrow">
          <div class="lmain"><div class="lt">每份热量</div></div>
          <div class="tiny">{{ perPack.kcal }} kcal</div>
        </div>
        <div class="lrow">
          <div class="lmain"><div class="lt">蛋白 / 碳水 / 脂肪</div></div>
          <div class="tiny">{{ perPack.p }}g / {{ perPack.c }}g / {{ perPack.f }}g</div>
        </div>
        <div class="lrow">
          <div class="lmain"><div class="lt">保质期</div></div>
          <div class="tiny">{{ it.shelf }}</div>
        </div>
        <div v-if="it.aid" class="lrow">
          <div class="lmain">
            <div class="lt">价格构成</div>
            <div class="ls">售价 ¥{{ it.price }} − 物流包材 ¥{{ it.packCost }}</div>
          </div>
          <div class="tiny fc">农户得 ¥{{ it.farmerCut }}</div>
        </div>
      </div>
      <div v-else class="list">
        <div class="lrow">
          <div class="lmain"><div class="lt">规格</div></div>
          <div class="tiny">{{ it.spec }}</div>
        </div>
        <div class="lrow">
          <div class="lmain"><div class="lt">认证</div></div>
          <div class="tiny">{{ it.cert }}</div>
        </div>
        <div v-for="(p, i) in it.picks" :key="i" class="lrow">
          <div class="lic">✓</div>
          <div class="lmain"><div class="lt">{{ p }}</div></div>
        </div>
      </div>

      <!-- 助农商品的产地故事：必须能追到村和人 -->
      <template v-if="isFood && it.aid">
        <div class="sect"><span class="st">这块地、这些人</span><span class="sa">助农直供</span></div>
        <div class="card why">
          <div class="why-t"><span class="dot"></span>{{ it.coop }}</div>
          <div class="why-s">{{ it.story }}</div>
          <div class="why-plan">带动农户：{{ it.farmer }} · 产地：{{ it.origin }}</div>
        </div>
      </template>

      <!-- 配套教学：商城与知识库打通 -->
      <div v-if="!isFood" class="sect"><span class="st">配套教学</span><span class="sa">买之前先看懂</span></div>
      <div v-if="!isFood" class="list">
        <div v-if="it.gearId" class="lrow" @click="go('/gear-detail?id=' + it.gearId)">
          <div class="lic">教</div>
          <div class="lmain">
            <div class="lt">这件装备怎么用</div>
            <div class="ls">重量 · 建议仓位 · 使用要点</div>
          </div>
          <div class="lgo">›</div>
        </div>
        <div class="lrow" @click="go('/handbook')">
          <div class="lic">册</div>
          <div class="lmain">
            <div class="lt">知识手册相关条目</div>
            <div class="ls">三层穿衣 / 失温预防 / 装备检查</div>
          </div>
          <div class="lgo">›</div>
        </div>
        <div class="lrow" @click="go('/pack')">
          <div class="lic">包</div>
          <div class="lmain">
            <div class="lt">放进背包试试</div>
            <div class="ls">看它该放哪个仓位、会不会超重</div>
          </div>
          <div class="lgo">›</div>
        </div>
      </div>

      <div class="tiny foot">
        本页为竞赛演示的商品页，价格与库存为示例数据，不构成真实销售要约。
      </div>
    </template>

    <div v-else class="card muted">商品不存在或已下架。</div>

    <!-- 底部操作条 -->
    <div v-if="it" class="bar">
      <div class="bar-l" @click="go('/cart')">
        <span class="bl-i">🛒</span>
        <span class="bl-t">购物车</span>
      </div>
      <div class="btn bar-b" @click="add">加入购物车</div>
      <div class="btn btn-primary bar-b" @click="buyNow">立即购买</div>
    </div>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { recommend } from '../data/shop.js'
import { perPack as perPackRaw } from '../data/trailfood.js'
import { planDays } from '../utils/trip.js'
import { store } from '../store.js'
import { addToCart, cartCount, ALL_BY_ID } from '../store/commerce.js'
import { toast } from '../wx/toast.js'

const router = useRouter()
const back = () => safeBack('/shop')
const go = (p) => router.push(p)

/* 装备 / 助农路餐 / 山区农家乐三种商品共用这个详情页。
   农家乐没有 kcalPer100、origin 这些字段，硬按路餐口径渲染会显示成
   「undefinedg · undefinedkcal」——所以它不进这里，直接转到住宿页。
   判定用 village（农家乐独有字段），不是用 aid：aid 三种里占了两种。 */
const it = computed(() => ALL_BY_ID[String(router.currentRoute.value.query.id || '')] || null)
const isStay = computed(() => !!(it.value && it.value.village))
const isFood = computed(() => !!(it.value && it.value.aid !== undefined && !isStay.value))

watch(
  isStay,
  (v) => {
    if (v) router.replace('/stay')
  },
  { immediate: true },
)
const perPack = computed(() => (isFood.value ? perPackRaw(it.value) : { kcal: 0, p: 0, c: 0, f: 0 }))
const plan = computed(() => store.plans.find((p) => p.rating) || store.plans[0] || null)

const matchPct = computed(() => {
  if (!it.value || !plan.value || isFood.value) return 0
  const r = recommend({
    score: (plan.value.rating && plan.value.rating.score) || 20,
    days: planDays(plan.value),
  })
  const hit = r.find((x) => x.id === it.value.id)
  return hit ? hit.match : 0
})

function add() {
  addToCart(it.value.id, 1)
  toast({
    title: isFood.value && it.value.aid ? `已加入 · 农户得 ¥${it.value.farmerCut}` : '已加入购物车',
    icon: 'success',
  })
}

function buyNow() {
  addToCart(it.value.id, 1)
  router.push('/cart')
}
</script>

<style scoped>
.detail-page {
  padding-bottom: calc(76px + var(--safe-b));
}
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

.shot {
  aspect-ratio: 3 / 2;
  border-radius: var(--r-card);
  overflow: hidden;
  background: var(--bg-2);
  border: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 14px;
}
.shot img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.shot .glyph {
  font-size: 52px;
  font-weight: 700;
  color: var(--accent);
}

.head {
  margin-bottom: 14px;
}
.brand {
  font-size: 11px;
  letter-spacing: 1px;
  color: var(--txt-3);
}
.name {
  font-size: 20px;
  font-weight: 700;
  margin: 3px 0 8px;
  line-height: 1.35;
}
.price-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 4px;
}
.price {
  font-size: 24px;
  font-weight: 700;
  color: var(--accent);
}
.orig {
  font-size: 13px;
  color: var(--txt-3);
}
.save {
  font-size: 11px;
  background: var(--accent-soft);
  color: var(--accent);
  border-radius: 6px;
  padding: 2px 7px;
}

.why {
  margin-bottom: 0;
}
.why-t {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 600;
  color: var(--txt-2);
}
.why-t .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent);
}
.why-fit {
  margin-left: auto;
  font-weight: 700;
}
.why-s {
  font-size: 14px;
  line-height: 1.65;
  margin: 8px 0;
}
.why-plan {
  font-size: 12px;
  color: var(--txt-3);
}

.foot {
  margin: 14px 2px 0;
  line-height: 1.6;
}

.fc {
  color: var(--accent);
  font-size: 14px;
  font-weight: 700;
}

.bar-l {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 10px;
  color: var(--txt-3);
  flex: none;
  padding: 0 4px;
}
.bl-i {
  font-size: 17px;
  line-height: 1.1;
}
.bar-b {
  flex: 1;
}
</style>
