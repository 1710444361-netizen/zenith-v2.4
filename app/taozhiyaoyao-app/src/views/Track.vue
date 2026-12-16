<template>
  <div class="page">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">轨迹社区</div>
    </div>
    <p class="lead">让经验不再只留在小红书：上传 GPX，系统自动补上难度评级、风险标注与撤退点。</p>

    <div class="sect">
      <span class="st">我的轨迹</span>
      <span class="sa">{{ tracks.length }} 条 · {{ totalPts }} 个采样点</span>
    </div>

    <!-- 每张卡对应一份真实导出的 GPX，点进去看立体幕帘 -->
    <div class="card tk" v-for="t in tracks" :key="t.id" @click="open(t.id)">
      <div class="tk-top">
        <b>{{ t.name }}</b>
        <span class="tk-go">立体轨迹 ›</span>
      </div>
      <div class="tiny tk-meta">
        {{ t.date }} · {{ t.totalKm }} km · 爬升 {{ t.ascent }} m · 海拔 {{ t.minEle }}–{{ t.maxEle }} m
      </div>
      <div v-if="t.source" class="tiny tk-src">原始文件 {{ t.source }}</div>
    </div>

    <div class="btn" style="text-align:center" @click="importGpx">导入 GPX</div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
// 之前这里是 3 条硬编码的假路线（小五台南台往返 / 城郊休闲环线 / 海坨山穿越），
// 而 src/data/tracks.js 里真实导出的 GPX 一直没被任何页面引用。现在列表直接读真实记录。
import { TRACK_LIBRARY } from '../data/tracks.js'

const router = useRouter()
const back = () => safeBack('/toolbox')

const tracks = TRACK_LIBRARY
const totalPts = computed(() => tracks.reduce((n, t) => n + t.points.length, 0))

const open = (id) => router.push('/track3d?id=' + id)
// GPX 解析逻辑 3D 页里已经有了，这里不重复实现，带上参数让它自动拉起文件选择
const importGpx = () => router.push('/track3d?import=1')
</script>

<style scoped>
.card { margin-bottom: 12px; }
.lead { color: var(--txt-2); font-size: 13px; line-height: 1.7; margin: 0 0 14px; }
.tk-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.tk-top b { font-size: 15px; }
.tk-go { flex: none; font-size: 13px; color: var(--accent); }
.tk-meta { margin-top: 6px; line-height: 1.6; }
.tk-src { margin-top: 5px; color: var(--txt-3); }
</style>
