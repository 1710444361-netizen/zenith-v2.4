<template>
  <div class="tp">
    <div class="tp-head">
      <span class="tp-title">主题配色</span>
      <span class="tiny">{{ curName }}</span>
    </div>

    <!-- 推荐搭配 -->
    <div class="tp-grid">
      <div
        v-for="t in THEMES"
        :key="t.id"
        class="tp-card"
        :class="{ on: themeId === t.id }"
        @click="pick(t)"
      >
        <div class="sw" :style="{ background: t.swatch[0], borderColor: shade(t.swatch[0]) }">
          <span class="sw-bar" :style="{ background: t.swatch[1] }"></span>
          <span class="sw-l1" :style="{ background: t.swatch[2] }"></span>
          <span class="sw-l2" :style="{ background: t.swatch[3] }"></span>
          <span class="sw-dot" :style="{ background: t.swatch[1] }"></span>
        </div>
        <div class="tp-nm">{{ t.name }}</div>
        <div class="tp-ds">{{ t.desc }}</div>
        <span v-if="themeId === t.id" class="tp-tick"><TIcon name="check" /></span>
      </div>
    </div>

    <!-- 完全自选 -->
    <div v-if="themeId === 'custom'" class="tpc">
      <div class="tiny" style="margin-bottom: 8px">快速起手</div>
      <div class="tpc-chips">
        <span
          v-for="p in CUSTOM_PRESETS"
          :key="p.name"
          class="tpc-chip"
          @click="setCustom({ accent: p.accent, bg: p.bg, txt: '' })"
        >
          <i :style="{ background: p.bg }"><b :style="{ background: p.accent }"></b></i>{{ p.name }}
        </span>
      </div>

      <div class="tpc-row">
        <span class="tpc-lb">主色</span>
        <input type="color" :value="custom.accent" @input="onAccent" />
        <code>{{ custom.accent }}</code>
      </div>
      <div class="tpc-row">
        <span class="tpc-lb">背景色</span>
        <input type="color" :value="custom.bg" @input="onBg" />
        <code>{{ custom.bg }}</code>
      </div>
      <div class="tpc-row">
        <span class="tpc-lb">文字色</span>
        <input type="color" :value="custom.txt || autoTxt" @input="onTxt" />
        <code>{{ custom.txt || '自动' }}</code>
      </div>

      <!-- 实时预览 -->
      <div class="pv" :style="pvStyle">
        <div class="pv-card" :style="{ background: d.vars['--card'], borderColor: d.vars['--line'] }">
          <div class="pv-t" :style="{ color: d.vars['--txt-1'] }">示例卡片标题</div>
          <div class="pv-s" :style="{ color: d.vars['--txt-2'] }">次要说明文字 · 12px 灰阶</div>
          <div class="pv-btn" :style="{ background: d.vars['--accent'], color: d.vars['--accent-ink'] }">
            主按钮
          </div>
        </div>
      </div>

      <div v-if="warn" class="tpc-warn"><TIcon name="alert" /> {{ warn }}</div>

      <div class="tpc-foot">
        <span class="tiny">点色块即可改</span>
        <span class="btn" style="padding: 6px 12px; font-size: 13px" @click="resetCustom()">恢复默认</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import TIcon from './TIcon.vue'
import { computed } from 'vue'
import {
  THEMES, CUSTOM_PRESETS, custom, themeId, setTheme, setCustom, resetCustom,
  derive, contrast, mix, lum,
} from '../theme.js'

const d = computed(() => derive(custom.value))
const curName = computed(() => (THEMES.find((t) => t.id === themeId.value) || {}).name || '')
const autoTxt = computed(() =>
  lum(custom.value.bg) < 0.42 ? mix(custom.value.bg, '#ffffff', 0.9) : mix(custom.value.bg, '#000000', 0.87),
)

/* 主色压在自己的浅底上是否看得清 —— 常见翻车点 */
const warn = computed(() => {
  const a = custom.value.accent
  const bg = custom.value.bg
  if (contrast(a, bg) < 2) return '主色和背景太接近，按钮和图标会糊在一起，建议拉开明度。'
  if (contrast(d.value.vars['--accent-ink'], a) < 3) return '主色上的文字对比不足，换个更深或更浅的主色。'
  return ''
})

const pvStyle = computed(() => ({ background: d.value.vars['--bg'] }))

function pick(t) {
  setTheme(t.id)
}
function onAccent(e) {
  setCustom({ accent: e.target.value })
}
function onBg(e) {
  setCustom({ bg: e.target.value })
}
function onTxt(e) {
  setCustom({ txt: e.target.value })
}
function shade(c) {
  return contrast(c, '#ffffff') > 2.2 ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.22)'
}
</script>

<style scoped>
.tp {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 14px;
  margin-top: 16px;
}
.tp-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 12px;
}
.tp-title {
  font-weight: 600;
  font-size: 15px;
}
.tp-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.tp-card {
  position: relative;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 8px;
  background: var(--card-2);
  transition: border-color 0.2s, transform 0.12s;
}
.tp-card:active {
  transform: scale(0.97);
}
.tp-card.on {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent) inset;
}
.sw {
  position: relative;
  height: 46px;
  border-radius: 8px;
  border: 1px solid;
  overflow: hidden;
  margin-bottom: 7px;
}
.sw-bar {
  position: absolute;
  left: 8px;
  right: 8px;
  top: 8px;
  height: 6px;
  border-radius: 3px;
}
.sw-l1 {
  position: absolute;
  left: 8px;
  right: 26px;
  top: 20px;
  height: 4px;
  border-radius: 2px;
  opacity: 0.75;
}
.sw-l2 {
  position: absolute;
  left: 8px;
  right: 40px;
  top: 29px;
  height: 4px;
  border-radius: 2px;
  opacity: 0.5;
}
.sw-dot {
  position: absolute;
  right: 8px;
  bottom: 7px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
}
.tp-nm {
  font-size: 13px;
  font-weight: 600;
}
.tp-ds {
  font-size: 11px;
  color: var(--txt-3);
  margin-top: 1px;
}
.tp-tick {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--accent);
  color: var(--accent-ink);
  font-size: 11px;
  line-height: 16px;
  text-align: center;
  font-weight: 700;
}

/* —— 自选区 —— */
.tpc {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.tpc-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.tpc-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  padding: 5px 10px 5px 6px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card-2);
}
.tpc-chip i {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.tpc-chip i b {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: block;
}
.tpc-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 0;
}
.tpc-lb {
  width: 52px;
  font-size: 13px;
  color: var(--txt-2);
  flex: none;
}
.tpc-row input[type='color'] {
  width: 46px;
  height: 32px;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--card-2);
  flex: none;
}
.tpc-row code {
  font-size: 12px;
  color: var(--txt-3);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.pv {
  margin-top: 10px;
  border-radius: 12px;
  padding: 12px;
  border: 1px solid var(--line);
}
.pv-card {
  border: 1px solid;
  border-radius: 10px;
  padding: 10px 12px;
}
.pv-t {
  font-size: 14px;
  font-weight: 600;
}
.pv-s {
  font-size: 12px;
  margin-top: 2px;
}
.pv-btn {
  margin-top: 9px;
  border-radius: 8px;
  padding: 7px 14px;
  font-size: 13px;
  font-weight: 600;
  display: inline-block;
}
.tpc-warn {
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--warn);
  background: var(--accent-soft);
  border-radius: 8px;
  padding: 8px 10px;
}
.tpc-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
}
</style>
