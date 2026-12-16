<template>
  <div class="page">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div><div class="pgt">穿戴设备</div></div>
    <p class="lead">接入后，心率、海拔、位置自动进入监测，减少行中手动录入。</p>
    <div class="card">
      <div class="kv"><span>心率</span><span :style="{ color: hr ? 'var(--accent)' : 'var(--txt-3)' }">{{ hr ? hr + ' bpm' : '未接入' }}</span></div>
      <div class="kv"><span>海拔</span><span>{{ alt ? alt + ' m' : '未接入' }}</span></div>
      <div class="kv"><span>配速</span><span>{{ pace || '未接入' }}</span></div>
    </div>
    <div class="btn" style="text-align:center" @click="pair">配对设备</div>
    <p class="lead" style="margin-top:14px">说明：App 版可通过系统健康数据 / 蓝牙设备接入；未接入时全部指标仍支持手动录入，功能不降级。</p>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
const router = useRouter()
const back = () => safeBack('/toolbox')
import { ref } from 'vue'
const hr = ref('')
const alt = ref('')
const pace = ref('')
function pair() { wx.showToast({ title: '设备配对开发中', icon: 'none' }) }
</script>

<style scoped>
.back { color: var(--txt-2); }
.card { margin-bottom: 12px; }
.kv:last-child { border-bottom: 0; }
.lead { color: var(--txt-2); font-size: 13px; line-height: 1.7; margin: 0 0 14px; }
</style>
