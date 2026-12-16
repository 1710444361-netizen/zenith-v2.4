<template>
  <div class="page">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">领队认证</div>
      <div class="pgb" @click="go('/cert-training')">课程 ›</div>
    </div>
    <p class="lead">四层可信，递进准入：前一层不过，后一层自动受限。不能核验的信任，等于没有信任。</p>

    <div class="card" v-for="l in layers" :key="l.k">
      <div class="kv">
        <span><b>{{ l.k }}</b></span>
        <span :style="{ color: l.done ? 'var(--accent)' : 'var(--txt-3)' }">{{ l.done ? '已通过' : '未通过' }}</span>
      </div>
      <div class="tiny" style="margin-top:4px">{{ l.desc }}</div>
    </div>

    <!-- 资质现状：不是一句「已通过」，而是能带什么队 -->
    <div class="sect"><span class="st">我现在的带队权限</span></div>
    <div class="card limits">
      <div class="lm">
        <b>{{ leadLimit.lead }}</b><i>分</i><span>可发起的行程强度上限</span>
      </div>
      <div class="lm-b" :class="{ yes: leadLimit.biz }">
        {{ leadLimit.biz ? '可商业带队 / 接单' : '仅可发起自发约伴，不可收费' }}
      </div>
      <div class="tiny" v-if="topTitle">
        依据：{{ topTitle.name }}（编号 {{ myCertNo }}）
      </div>
      <div class="tiny" v-else>还没有已核验的资质，先去考一张或登记已有证书。</div>
    </div>

    <div class="btn btn-primary" style="text-align:center" @click="go('/cert-training')">
      {{ topTitle ? '管理我的资质' : '报名培训 / 登记证书' }}
    </div>
    <div class="tiny tip">
      中国登山协会户外指导员、红十字救护员、AHA、LNT、WAFA 等体系均可在此预约报名与公示，
      取证后自动生效于组队权限。
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { creds, topTitle, leadLimit } from '../store/creds.js'
import { store } from '../store.js'

const router = useRouter()
const go = (p) => router.push(p)
const back = () => safeBack('/team-v3')

const layers = computed(() => [
  { k: '① 实名认证', done: true, desc: '身份可溯，告别匿名野团' },
  { k: '② 等级认证', done: true, desc: '与 I·T·R 评级打通，能力有统一标尺' },
  { k: '③ 评价体系', done: false, desc: '组队互评，口碑与劣迹一起沉淀' },
  {
    k: '④ 资质公示',
    done: creds.myCerts.some((c) => c.status === 'verified'),
    desc: '领队与急救资质透明，持证上岗不靠自称',
  },
])

const myCertNo = computed(() => {
  const c = creds.myCerts.find((x) => x.status === 'verified' && x.titleId === (topTitle.value && topTitle.value.id))
  return (c && c.no) || (store.me ? '已核验' : '')
})
</script>

<style scoped>
.back { color: var(--txt-2); }
.card { margin-bottom: 12px; }
.kv:last-child { border-bottom: 0; }
.lead { color: var(--txt-2); font-size: 13px; line-height: 1.7; margin: 0 0 14px; }
.limits { text-align: center; }
.limits .lm b { font-size: 30px; color: var(--accent); }
.limits .lm i { font-style: normal; font-size: 13px; color: var(--txt-3); margin-left: 3px; }
.limits .lm span { display: block; font-size: 12px; color: var(--txt-2); margin-top: 2px; }
.lm-b {
  margin-top: 10px;
  font-size: 13px;
  font-weight: 700;
  color: var(--txt-3);
  border: 1px solid var(--line);
  border-radius: 9px;
  padding: 7px 10px;
}
.lm-b.yes { color: var(--accent); border-color: var(--accent); }
.tip { margin: 10px 2px 0; line-height: 1.7; }
</style>
