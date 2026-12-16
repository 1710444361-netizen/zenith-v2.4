<template>
  <div class="page no-tab ct-page">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">减碳证书</div>
      <div class="pgb" @click="go('/carbon')">全部 ›</div>
    </div>

    <template v-if="c">
      <!-- 证书本体 -->
      <div class="cert-sheet" :style="{ '--cc': c.color }">
        <div class="cs-inner">
          <div class="cs-top">
            <div class="cs-emblem">🏔️</div>
            <div class="cs-org">逃之幺幺 · 碳足迹计划</div>
          </div>
          <div class="cs-caption">CERTIFICATE OF CARBON REDUCTION</div>
          <div class="cs-title">{{ c.name }}</div>
          <div class="cs-en">{{ c.en }}</div>
          <div class="cs-who">{{ who }}</div>
          <div class="cs-line"></div>
          <div class="cs-desc">{{ c.desc }}。以下数据由出行记录累计得出，未经人工修饰。</div>
          <div class="cs-grid">
            <div><b>{{ c.co2 }}</b><i>kg CO₂e</i><span>累计减碳</span></div>
            <div><b>{{ c.km }}</b><i>km</i><span>累计里程</span></div>
            <div><b>{{ c.trips }}</b><i>次</i><span>完成出行</span></div>
          </div>
          <div class="cs-foot">
            <div class="cs-no">证书编号 {{ c.no }}</div>
            <div class="cs-date">发证日期 {{ fmtDate(c.at) }}</div>
          </div>
        </div>
      </div>

      <div class="row acts">
        <div class="btn flex-1" @click="makeImage">生成图片</div>
        <div class="btn btn-primary flex-1" @click="go('/points')">用积分做点事 ›</div>
      </div>
      <div class="tiny cs-tip">
        生成的图片可长按保存。证书编号可在「我的 · 碳足迹」里回溯到每一条出行记录。
      </div>

      <div v-if="imgSrc" class="shot-wrap">
        <img :src="imgSrc" alt="减碳证书" />
        <a class="btn btn-primary btn-block" :href="imgSrc" download="tzyy-carbon-cert.png">
          下载证书图片
        </a>
      </div>

      <!-- 这张证书是怎么来的 -->
      <div class="sect"><span class="st">这张证书的来路</span></div>
      <div class="card">
        <div class="rule-line">
          <b>入账口径</b>：每完成一次出行，按里程 × 0.171 kg CO₂e/km（替代燃油乘用车）+ 爬升 × 0.0002 kg 计入减碳量。
        </div>
        <div class="rule-line">
          <b>门槛</b>：累计达到 {{ c.tierId === 'c1' ? '5' : tierMin }}kg 即自动签发，同一等级只发一次。
        </div>
        <div class="rule-line">
          <b>可核验</b>：编号 {{ c.no }} 对应 {{ c.trips }} 条出行记录，逐条可查，不做赠送、不做补发。
        </div>
        <div class="tiny" style="margin-top: 8px">
          本证书为平台内部的公益激励凭证，用于个人记录与社区展示，不等同于核证减排量（CER / CCER）。
        </div>
      </div>
    </template>

    <div v-else class="card empty-c">
      <div class="ec-i">🏅</div>
      <div class="ec-t">还没有证书</div>
      <div class="tiny">先完成一次出行，减碳量入账后跨过门槛就发证。</div>
      <div class="btn" style="margin-top: 10px" @click="go('/carbon')">去碳足迹 ›</div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { fmtDate, CERT_TIERS } from '../utils/carbon.js'
import { green, totalCo2 } from '../store/green.js'
import { store } from '../store.js'

const router = useRouter()
const go = (p) => router.push(p)
const back = () => safeBack('/carbon')

const imgSrc = ref('')

const c = computed(() => {
  const id = String(router.currentRoute.value.query.id || '')
  return green.certs.find((x) => x.id === id) || green.certs[0] || null
})
const who = computed(() => (store.me && store.me.nickname) || '户外用户')
const tierMin = computed(() => {
  const t = CERT_TIERS.find((x) => x.id === (c.value && c.value.tierId))
  return t ? t.min : 5
})

/** 手绘一份 1200×800 的证书图：不引三方库，纯 Canvas 2D */
function makeImage() {
  const cert = c.value
  if (!cert) return
  const cv = document.createElement('canvas')
  cv.width = 1200
  cv.height = 800
  const g = cv.getContext('2d')

  // 背景
  const bg = g.createLinearGradient(0, 0, 1200, 800)
  bg.addColorStop(0, '#0b3b26')
  bg.addColorStop(1, '#072016')
  g.fillStyle = bg
  g.fillRect(0, 0, 1200, 800)

  // 远山剪影
  g.fillStyle = 'rgba(255,255,255,0.06)'
  g.beginPath()
  g.moveTo(0, 800)
  g.lineTo(0, 560)
  g.lineTo(220, 430)
  g.lineTo(430, 600)
  g.lineTo(680, 380)
  g.lineTo(900, 560)
  g.lineTo(1200, 420)
  g.lineTo(1200, 800)
  g.closePath()
  g.fill()

  // 双线边框
  g.strokeStyle = 'rgba(255,255,255,0.55)'
  g.lineWidth = 3
  g.strokeRect(48, 48, 1104, 704)
  g.strokeStyle = 'rgba(255,255,255,0.22)'
  g.lineWidth = 1
  g.strokeRect(66, 66, 1068, 668)

  const center = 600
  g.textAlign = 'center'

  g.fillStyle = 'rgba(255,255,255,0.7)'
  g.font = '600 22px -apple-system, "PingFang SC", sans-serif'
  g.fillText('逃之幺幺 · 碳足迹计划', center, 130)

  g.fillStyle = 'rgba(255,255,255,0.45)'
  g.font = '400 18px -apple-system, sans-serif'
  g.fillText('CERTIFICATE OF CARBON REDUCTION', center, 168)

  g.fillStyle = '#ffffff'
  g.font = '800 64px -apple-system, "PingFang SC", sans-serif'
  g.fillText(cert.name, center, 280)

  g.fillStyle = 'rgba(255,255,255,0.6)'
  g.font = '400 22px -apple-system, sans-serif'
  g.fillText(cert.en, center, 318)

  g.fillStyle = '#ffe9a8'
  g.font = '700 34px -apple-system, "PingFang SC", sans-serif'
  g.fillText(who.value, center, 400)

  g.fillStyle = 'rgba(255,255,255,0.75)'
  g.font = '400 22px -apple-system, "PingFang SC", sans-serif'
  g.fillText(cert.desc, center, 448)

  // 三项数据
  const data = [
    { v: String(cert.co2), u: 'kg CO₂e', l: '累计减碳' },
    { v: String(cert.km), u: 'km', l: '累计里程' },
    { v: String(cert.trips), u: '次', l: '完成出行' },
  ]
  data.forEach((d, i) => {
    const x = 300 + i * 300
    g.fillStyle = '#8ef0b4'
    g.font = '800 46px -apple-system, sans-serif'
    g.fillText(d.v, x, 560)
    g.fillStyle = 'rgba(255,255,255,0.55)'
    g.font = '400 18px -apple-system, sans-serif'
    g.fillText(d.u, x, 590)
    g.fillStyle = 'rgba(255,255,255,0.8)'
    g.font = '400 20px -apple-system, "PingFang SC", sans-serif'
    g.fillText(d.l, x, 622)
  })

  g.fillStyle = 'rgba(255,255,255,0.5)'
  g.font = '400 18px -apple-system, sans-serif'
  g.fillText('证书编号  ' + cert.no, 120, 720)
  g.textAlign = 'right'
  g.fillText('发证日期  ' + fmtDate(cert.at), 1080, 720)

  imgSrc.value = cv.toDataURL('image/png')
}
</script>

<style scoped>
.cert-sheet {
  background: linear-gradient(160deg, var(--cc) 0%, #0b2f1f 130%);
  border-radius: 18px;
  padding: 22px 18px;
  color: #fff;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
  margin-bottom: 14px;
}
.cs-inner {
  border: 1px solid rgba(255, 255, 255, 0.45);
  border-radius: 12px;
  padding: 18px 14px;
  text-align: center;
}
.cs-top {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.cs-emblem {
  font-size: 22px;
}
.cs-org {
  font-size: 13px;
  letter-spacing: 1px;
  opacity: 0.85;
}
.cs-caption {
  margin-top: 12px;
  font-size: 10px;
  letter-spacing: 2px;
  opacity: 0.6;
}
.cs-title {
  font-size: 30px;
  font-weight: 800;
  margin-top: 6px;
}
.cs-en {
  font-size: 12px;
  opacity: 0.7;
  letter-spacing: 1px;
}
.cs-who {
  margin-top: 14px;
  font-size: 20px;
  font-weight: 700;
  color: #ffe9a8;
}
.cs-line {
  height: 1px;
  background: rgba(255, 255, 255, 0.35);
  margin: 14px 30px;
}
.cs-desc {
  font-size: 13px;
  line-height: 1.7;
  opacity: 0.85;
}
.cs-grid {
  display: flex;
  margin-top: 14px;
}
.cs-grid > div {
  flex: 1;
}
.cs-grid b {
  display: block;
  font-size: 26px;
  font-weight: 800;
  color: #8ef0b4;
}
.cs-grid i {
  font-style: normal;
  font-size: 11px;
  opacity: 0.6;
}
.cs-grid span {
  display: block;
  font-size: 12px;
  opacity: 0.8;
  margin-top: 2px;
}
.cs-foot {
  display: flex;
  justify-content: space-between;
  margin-top: 16px;
  font-size: 11px;
  opacity: 0.65;
}
.acts {
  gap: 10px;
}
.cs-tip {
  margin: 10px 2px 0;
  line-height: 1.6;
}
.shot-wrap {
  margin-top: 14px;
}
.shot-wrap img {
  width: 100%;
  border-radius: 12px;
  display: block;
  margin-bottom: 10px;
}
.rule-line {
  font-size: 13px;
  line-height: 1.7;
  color: var(--txt-2);
  padding: 6px 0;
  border-top: 1px solid var(--line);
}
.rule-line b {
  color: var(--txt-1);
}
.empty-c {
  text-align: center;
}
.ec-i {
  font-size: 30px;
}
.ec-t {
  font-size: 15px;
  font-weight: 700;
  margin: 4px 0;
}
.btn-block {
  display: block;
  width: 100%;
}
</style>
