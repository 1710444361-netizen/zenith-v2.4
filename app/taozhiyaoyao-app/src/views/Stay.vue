<template>
  <div class="page no-tab sv">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">住宿与交通</div>
      <div class="pgb" @click="go('/cart')">
        购物车<span v-if="cartCount" class="cart-dot">{{ cartCount }}</span>
      </div>
    </div>

    <!-- 主张：这一栏存在的理由 -->
    <div class="aid-hero">
      <div class="ah-ic">🏔</div>
      <div class="ah-t">把户外经济力量注入大山深处</div>
      <div class="ah-s">
        登山客的钱，过去大多花在山下的县城。我们把住宿分成两类摆在一起：
        一类是山里的农家乐，平台一分不抽；一类是标准化的酒店与车队，平台按携程模式收服务费。
        哪一类在帮农民、哪一类在赚钱，页面上写清楚，不混着说。
      </div>
      <div class="ah-foot">
        示例 {{ FARMSTAYS.length }} 家农家乐 · 带动 <b>{{ AID_HOUSEHOLDS }}</b> 户 ·
        平台抽成 <b>0</b> 元
      </div>
    </div>

    <!-- 两种模式对照：这是本页的核心，不能只放一句口号 -->
    <div class="sect"><span class="st">同一趟出行，两种账</span><span class="sa">费率都公开</span></div>
    <div class="modes card">
      <div
        v-for="m in MODES"
        :key="m.id"
        class="md"
        :class="m.tone"
        @click="go(m.to)"
      >
        <div class="md-h">
          <span class="md-ic">{{ m.icon }}</span>
          <span class="md-n">{{ m.name }}</span>
          <span class="md-t">{{ m.tag }}</span>
        </div>
        <div class="md-s">{{ m.s }}</div>
      </div>
      <div class="tiny md-note">
        两类账分开计算、分开显示。助农订单的百分比只以农家乐房费为分母，
        不会用酒店的服务费去稀释它 —— 那样等于把做过的事说糊。
      </div>
    </div>

    <!-- 行程：先有行程，才知道住几晚 -->
    <div v-if="plan" class="card plan-card">
      <div class="rec-h">
        <span class="rec-t">按行程配落脚点</span>
        <span class="rec-s" @click="go('/plan')">换一条 ›</span>
      </div>
      <div class="rp-name">
        {{ plan.name }}
        <span
          v-if="plan.rating"
          class="rp-lv"
          :style="{ background: plan.rating.levelColor }"
        >{{ plan.rating.levelName }} {{ plan.rating.score }}</span>
      </div>
      <div class="tiny">{{ plan.distanceKm }}km · 爬升 {{ plan.ascentM }}m · {{ days }} 天</div>
      <div class="need">
        <div class="nd"><b>{{ rec.need.nights }}</b><i>晚</i><span>需要住</span></div>
        <div class="nd"><b>{{ rec.total.households }}</b><i>户</i><span>可带动</span></div>
        <div class="nd"><b>{{ rec.total.beds }}</b><i>床</i><span>可接待</span></div>
        <div class="nd"><b>{{ AID_RATIO }}%</b><i></i><span>房费归农户</span></div>
      </div>
      <div class="tiny nd-note">
        {{ rec.need.days }} 天的线按「天数 − 1」算住宿，一日线也常提前一晚住到登山口。
        住得离登山口越近，第二天越能多睡一会儿。
      </div>
    </div>

    <div v-else class="card empty-plan">
      <div class="rec-t">先有一条行程，落脚点才配得准</div>
      <div class="tiny" style="margin: 6px 0 10px">
        系统会按天数算出要住几晚，再按强度与「离登山口多远」排出沿线能接得住你的农家乐。
      </div>
      <div class="row">
        <div class="btn" @click="go('/plan-edit')">创建行程</div>
        <div class="btn btn-primary" @click="seed">载入演示行程</div>
      </div>
    </div>

    <!-- ① 山区农家乐：平台 0 抽成 -->
    <div class="sect">
      <span class="st">① 山区农家乐</span>
      <span class="sa">平台抽成 ¥0</span>
    </div>
    <div class="card pick" v-for="p in rec.picks" :key="p.item.id">
      <div class="pk-l">
        <span class="pk-g">{{ p.item.glyph }}</span>
        <span class="pk-aid">0 抽成</span>
      </div>
      <div class="pk-m flex-1">
        <div class="pk-n">
          {{ p.item.name }}
          <span class="pk-q">住 {{ p.nights }} 晚</span>
        </div>
        <div class="pk-o">📍{{ p.item.village }} · {{ p.item.host }}</div>
        <div class="pk-k">
          海拔 {{ p.item.altitude }}m · 距登山口 {{ p.item.distToTrailhead }}km ·
          {{ p.item.rooms }} 间 / {{ p.item.beds }} 床 · ⭐{{ p.item.rating }}
        </div>
        <div class="pk-k">{{ p.item.meals }}</div>
        <div class="pk-w">{{ p.item.why }}</div>
        <div class="pk-money">
          农户结算 <b>¥{{ p.item.farmerCut * p.nights }}</b>
          <span class="pk-split">
            （房费 ¥{{ p.item.price * p.nights }} − 布草耗材税 ¥{{ p.item.packCost * p.nights }}）
          </span>
        </div>
        <div class="pk-fac">
          <span v-for="f in p.item.facilities" :key="f" class="fac">{{ f }}</span>
        </div>
      </div>
      <div class="pk-r">
        <div class="pk-add" @click="add(p.item, p.nights)">＋</div>
      </div>
    </div>

    <div class="sum card" v-if="rec.picks.length">
      <div class="lrow">
        <div class="lt">住宿合计 {{ rec.total.nights }} 晚</div>
        <div class="ls">¥{{ rec.total.price }}</div>
      </div>
      <div class="lrow">
        <div class="lt">其中直接给农户</div>
        <div class="ls hl">¥{{ rec.total.farmerCut }}</div>
      </div>
      <div class="lrow">
        <div class="lt">平台抽成</div>
        <div class="ls">¥{{ rec.total.platform }}</div>
      </div>
      <div class="btn btn-primary btn-block" style="margin-top: 12px" @click="addAll">
        一键加入购物车 · 为农户带去 ¥{{ rec.total.farmerCut }}
      </div>
    </div>

    <!-- ② 酒店 / 交通：携程模式，平台收服务费 -->
    <div class="sect">
      <span class="st">② 酒店 / 交通</span>
      <span class="sa">平台服务费 5–12%</span>
    </div>
    <div class="tiny biz-note">
      这部分是平台自己的营收支柱，按携程模式向供应方收取服务费。费率同样公开，
      挂牌价、平台服务费、结算给酒店/车队各是多少，逐项列在下面。
    </div>
    <div class="card biz" v-for="it in bizList" :key="it.item.id">
      <div class="bz-h">
        <span class="bz-g">{{ settleIcon(it.item) }}</span>
        <div class="flex-1">
          <div class="bz-n">{{ it.item.name }}</div>
          <div class="tiny">{{ it.item.loc }} · {{ it.item.dist }}</div>
        </div>
        <span class="bz-rate">{{ Math.round(it.split.rate * 100) }}%</span>
      </div>
      <div class="bz-split">
        <div><b>¥{{ it.split.price }}</b><i>挂牌价</i></div>
        <div><b>¥{{ it.split.fee }}</b><i>平台服务费</i></div>
        <div><b>¥{{ it.split.settle }}</b><i>结算给{{ settleLabel(it.item) }}</i></div>
      </div>
      <div class="bz-tags">
        <span v-for="t in (it.item.tags || []).slice(0, 3)" :key="t" class="fac">{{ t }}</span>
      </div>
      <div class="bz-act">
        <span class="tiny">⭐{{ it.item.rating }} · 已售 {{ it.item.sold }}</span>
        <span class="btn btn-sm" @click="book(it.item)">去预订 ›</span>
      </div>
    </div>

    <!-- 农户故事 -->
    <div class="sect"><span class="st">山里的这一家</span><span class="sa">点开看农户的故事</span></div>
    <div
      v-for="it in FARMSTAYS"
      :key="it.id"
      class="card story"
      :class="{ open: openStory === it.id }"
      @click="openStory = openStory === it.id ? '' : it.id"
    >
      <div class="sr-h">
        <span class="sr-g">{{ it.glyph }}</span>
        <div class="flex-1">
          <div class="sr-n">{{ it.name }}</div>
          <div class="tiny">{{ it.village }} · {{ it.host }}</div>
        </div>
        <span class="sr-c">{{ openStory === it.id ? '收起 ▴' : '展开 ▾' }}</span>
      </div>
      <div v-if="openStory === it.id" class="sr-b">
        <div class="sr-t">{{ it.story }}</div>
        <div class="sr-cut">
          <div><b>{{ stayFarmerRatio(it) }}%</b><i>房费归农户</i></div>
          <div><b>¥{{ it.farmerCut }}</b><i>每间结算价</i></div>
          <div><b>{{ it.households }}</b><i>带动户数</i></div>
          <div><b>⭐{{ it.rating }}</b><i>{{ it.reviews }} 条评价</i></div>
        </div>
        <div class="tiny" v-if="it.sideline">淡季回头生意：{{ it.sideline }}</div>
        <div class="btn btn-sm" style="margin-top: 10px" @click.stop="add(it, 1)">
          加入购物车 · 农户得 ¥{{ it.farmerCut }}
        </div>
      </div>
    </div>

    <!-- 全部农家乐 -->
    <div class="sect">
      <span class="st">全部农家乐</span>
      <span class="sa">{{ FARMSTAYS.length }} 家 · 全部 0 抽成</span>
    </div>
    <div class="grid">
      <div v-for="it in FARMSTAYS" :key="it.id" class="gi">
        <div class="gi-img" @click="openStory = openStory === it.id ? '' : it.id">
          <span class="gi-glyph">{{ it.glyph }}</span>
          <span class="gi-aid">0 抽成</span>
        </div>
        <div class="gi-name">{{ it.name }}</div>
        <div class="gi-origin">{{ it.village }}</div>
        <div class="gi-meta">海拔 {{ it.altitude }}m · 距登山口 {{ it.distToTrailhead }}km</div>
        <div class="gi-price">¥{{ it.price }}<span class="gi-unit">/晚</span></div>
        <div class="gi-add" @click="add(it, 1)">加入购物车</div>
      </div>
    </div>

    <!-- 说清楚，别让用户猜 -->
    <div class="sect"><span class="st">关于这两种模式，把话说在明面上</span></div>
    <div class="card faq">
      <div v-for="f in FAQ" :key="f.q" class="fq">
        <div class="fq-q">{{ f.q }}</div>
        <div class="fq-a">{{ f.a }}</div>
      </div>
      <div class="tiny" style="margin-top: 8px">
        村庄、合作社与农户为产品设计样例，正式上线前替换为签约主体并公示结算凭证。
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import {
  FARMSTAYS,
  MODES,
  AID_RATIO,
  AID_HOUSEHOLDS,
  recommendFarmStay,
  stayFarmerRatio,
  splitTravel,
  settleLabel,
  settleIcon,
} from '../data/farmstay.js'
import { itemsOf } from '../data/travel.js'
import { planDays } from '../utils/trip.js'
import { store, seedDemo, refresh as refreshStore } from '../store.js'
import { addToCart, cartCount } from '../store/commerce.js'
import { toast } from '../wx/toast.js'

const router = useRouter()
const go = (p) => router.push(p)
const back = () => safeBack('/start')

const openStory = ref('')

const plan = computed(() => store.plans.find((p) => p.rating) || store.plans[0] || null)
const days = computed(() => planDays(plan.value))

const rec = computed(() =>
  recommendFarmStay({
    days: days.value,
    score: (plan.value && plan.value.rating && plan.value.rating.score) || 20,
  }),
)

/* 携程模式那半边：取酒店与接送交通里评价最好的几条，把费率算给用户看 */
const bizList = computed(() => {
  const pick = (type, n) =>
    itemsOf(type)
      .slice()
      .sort((a, b) => b.rating - a.rating || b.sold - a.sold)
      .slice(0, n)
      .map((item) => ({ item, split: splitTravel(item) }))
  return [...pick('stay', 2), ...pick('transport', 2)]
})

const FAQ = [
  {
    q: '农家乐一分不抽，平台靠什么活？',
    a: '靠酒店、交通、门票的服务费，以及装备与保险板块。农家乐这一栏是成本项而不是收入项 —— 我们想用它把户外消费留在山区，而不是从农户身上抽一层。',
  },
  {
    q: '为什么酒店就要收服务费？',
    a: '酒店、车队、票务是标准化供给，平台承担了比价、担保、退改与客服成本，按携程模式收 5–12% 服务费是这个行业的通行做法。我们没有把它包装成公益。',
  },
  {
    q: '两种模式会不会混在一起算？',
    a: '不会。助农比例只以农家乐房费为分母，酒店的房费与服务费完全不进这个分子分母。混算会让「农户占比」这个数字失去意义。',
  },
  {
    q: '怎么保证钱真的到了农户手里？',
    a: '房费按合作社为单位月结，客人退房且无投诉后 7 天内打款到合作社对公账户，由合作社按出房、出餐、出工二次分配到户。每笔订单在「我的订单」里都能看到这笔给农户带去多少。',
  },
  {
    q: '山区农家乐的卫生与安全怎么保障？',
    a: '入住三家硬门槛：热水淋浴、可锁房门、24 小时可联系到人。合作前实地走访一次，之后每季复查，连续两次不达标即下架。这条线不因为「助农」就放松。',
  },
]

function add(it, nights = 1) {
  addToCart(it.id, nights)
  toast({ title: `已加入 ${nights} 晚 · 农户得 ¥${it.farmerCut * nights}`, icon: 'success' })
}

function addAll() {
  rec.value.picks.forEach((p) => addToCart(p.item.id, p.nights))
  toast({
    title: `已加入 ${rec.value.total.nights} 晚 · 农户得 ¥${rec.value.total.farmerCut}`,
    icon: 'success',
  })
}

function book(it) {
  router.push('/travel-item?id=' + it.id)
}

onMounted(refreshStore)

function seed() {
  seedDemo()
  toast({ title: '已载入演示行程', icon: 'success' })
}
</script>

<style scoped>
.sv .pghd .pgt {
  font-size: 16px;
  font-weight: 700;
}

/* 主张卡 */
.aid-hero {
  background: linear-gradient(150deg, rgba(31, 138, 77, 0.9) 0%, rgba(14, 92, 58, 0.95) 100%);
  color: #fff;
  border-radius: 16px;
  padding: 16px;
  margin-bottom: 14px;
  box-shadow: 0 8px 24px rgba(14, 92, 58, 0.28);
}
.ah-ic {
  font-size: 26px;
}
.ah-t {
  font-size: 19px;
  font-weight: 800;
  margin: 4px 0 6px;
  letter-spacing: 0.5px;
}
.ah-s {
  font-size: 13px;
  line-height: 1.75;
  opacity: 0.94;
}
.ah-foot {
  margin-top: 10px;
  font-size: 13px;
}
.ah-foot b {
  font-size: 15px;
}

/* 模式对照 */
.modes {
  padding-bottom: 10px;
}
.md {
  border-radius: 12px;
  padding: 11px 12px;
  margin-bottom: 9px;
  background: var(--card-2);
  border-left: 4px solid var(--line-strong);
}
.md.aid {
  border-left-color: #1f8a4d;
  background: rgba(31, 138, 77, 0.1);
}
.md.biz {
  border-left-color: #c8892a;
  background: rgba(200, 137, 42, 0.1);
}
.md-h {
  display: flex;
  align-items: center;
  gap: 7px;
}
.md-ic {
  width: 22px;
  height: 22px;
  line-height: 22px;
  text-align: center;
  border-radius: 7px;
  background: var(--accent);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}
.md.biz .md-ic {
  background: #c8892a;
}
.md-n {
  font-size: 15px;
  font-weight: 700;
}
.md-t {
  margin-left: auto;
  font-size: 11px;
  font-weight: 700;
  color: var(--txt-2);
  background: var(--bg-2);
  border-radius: 6px;
  padding: 1px 6px;
}
.md-s {
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--txt-2);
  margin-top: 6px;
}
.md-note {
  line-height: 1.65;
  margin-top: 2px;
}

/* 行程卡 */
.plan-card .rec-h {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.rec-t {
  font-size: 14px;
  font-weight: 700;
}
.rec-s {
  font-size: 13px;
  color: var(--accent);
}
.rp-name {
  margin-top: 6px;
  font-size: 15px;
  font-weight: 700;
}
.rp-lv {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: 8px;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}
.need {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}
.nd {
  flex: 1;
  background: var(--card-2);
  border-radius: 10px;
  padding: 8px 4px;
  text-align: center;
}
.nd b {
  display: block;
  font-size: 17px;
  color: var(--accent);
}
.nd i {
  font-style: normal;
  font-size: 11px;
  color: var(--txt-3);
}
.nd span {
  display: block;
  font-size: 12px;
  color: var(--txt-2);
  margin-top: 2px;
}
.nd-note {
  margin-top: 8px;
  line-height: 1.6;
}

/* 农家乐推荐卡 */
.pick {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}
.pk-l {
  width: 46px;
  text-align: center;
}
.pk-g {
  font-size: 30px;
}
.pk-aid {
  display: inline-block;
  margin-top: 2px;
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  background: #1f8a4d;
  border-radius: 6px;
  padding: 1px 4px;
}
.pk-n {
  font-size: 15px;
  font-weight: 700;
}
.pk-q {
  color: var(--accent);
  font-weight: 800;
}
.pk-o {
  font-size: 12px;
  color: var(--txt-2);
  margin-top: 2px;
}
.pk-k {
  font-size: 12px;
  color: var(--txt-3);
  margin-top: 2px;
}
.pk-w {
  font-size: 13px;
  margin-top: 4px;
  line-height: 1.6;
}
.pk-money {
  margin-top: 6px;
  font-size: 13px;
  color: var(--accent);
}
.pk-split {
  color: var(--txt-3);
  font-size: 12px;
}
.pk-fac {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 6px;
}
.fac {
  font-size: 11px;
  color: var(--txt-2);
  background: var(--bg-2);
  border-radius: 6px;
  padding: 1px 6px;
}
.pk-add {
  width: 34px;
  height: 34px;
  line-height: 34px;
  text-align: center;
  border-radius: 10px;
  background: var(--accent-grad, var(--accent));
  color: var(--accent-ink, #fff);
  font-size: 20px;
  font-weight: 700;
}
.pk-add:active {
  transform: scale(0.92);
}

/* 汇总 */
.sum .lrow {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
}
.sum .lt {
  font-size: 14px;
}
.sum .ls {
  font-size: 15px;
  font-weight: 700;
}
.sum .ls.hl {
  color: var(--accent);
}
.btn-block {
  display: block;
  width: 100%;
}

/* 携程模式那半边 */
.biz-note {
  line-height: 1.65;
  margin-bottom: 9px;
}
.bz-h {
  display: flex;
  align-items: center;
  gap: 9px;
}
.bz-g {
  font-size: 24px;
}
.bz-n {
  font-size: 15px;
  font-weight: 700;
}
.bz-rate {
  font-size: 12px;
  font-weight: 700;
  color: #c8892a;
  background: rgba(200, 137, 42, 0.14);
  border-radius: 7px;
  padding: 2px 7px;
}
.bz-split {
  display: flex;
  gap: 8px;
  margin: 10px 0 0;
}
.bz-split > div {
  flex: 1;
  background: var(--card-2);
  border-radius: 10px;
  padding: 8px 4px;
  text-align: center;
}
.bz-split b {
  display: block;
  font-size: 15px;
}
.bz-split i {
  font-style: normal;
  font-size: 11px;
  color: var(--txt-3);
}
.bz-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 8px;
}
.bz-act {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
}

/* 故事 */
.story .sr-h {
  display: flex;
  align-items: center;
  gap: 10px;
}
.sr-g {
  font-size: 26px;
}
.sr-n {
  font-size: 15px;
  font-weight: 700;
}
.sr-c {
  font-size: 12px;
  color: var(--txt-3);
}
.sr-b {
  margin-top: 10px;
  border-top: 1px solid var(--line);
  padding-top: 10px;
}
.sr-t {
  font-size: 13px;
  line-height: 1.75;
  color: var(--txt-2);
}
.sr-cut {
  display: flex;
  gap: 8px;
  margin: 10px 0;
}
.sr-cut > div {
  flex: 1;
  background: var(--card-2);
  border-radius: 10px;
  padding: 8px 4px;
  text-align: center;
}
.sr-cut b {
  display: block;
  font-size: 15px;
  color: var(--accent);
}
.sr-cut i {
  font-style: normal;
  font-size: 11px;
  color: var(--txt-3);
}

/* 网格 */
.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.gi {
  background: linear-gradient(180deg, var(--card) 0%, var(--card-2) 100%);
  border-radius: 14px;
  padding: 10px;
  box-shadow: var(--shadow, none);
}
.gi-img {
  position: relative;
  height: 84px;
  border-radius: 10px;
  background: var(--bg-2);
  display: flex;
  align-items: center;
  justify-content: center;
}
.gi-glyph {
  font-size: 36px;
}
.gi-aid {
  position: absolute;
  left: 6px;
  top: 6px;
  background: var(--accent);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 6px;
}
.gi-name {
  font-size: 14px;
  font-weight: 700;
  margin-top: 6px;
}
.gi-origin {
  font-size: 11px;
  color: var(--txt-3);
  margin-top: 2px;
}
.gi-meta {
  font-size: 11px;
  color: var(--txt-3);
  margin-top: 2px;
}
.gi-price {
  font-size: 15px;
  font-weight: 800;
  color: var(--accent);
  margin-top: 4px;
}
.gi-unit {
  font-size: 11px;
  font-weight: 400;
  color: var(--txt-3);
}
.gi-add {
  margin-top: 6px;
  text-align: center;
  font-size: 12px;
  padding: 6px 0;
  border-radius: 8px;
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 700;
}
.gi-add:active {
  transform: scale(0.96);
}

/* FAQ */
.faq .fq {
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}
.faq .fq:last-child {
  border-bottom: 0;
}
.fq-q {
  font-size: 14px;
  font-weight: 700;
}
.fq-a {
  font-size: 13px;
  line-height: 1.7;
  color: var(--txt-2);
  margin-top: 4px;
}
.empty-plan .rec-t {
  font-size: 15px;
}
</style>
