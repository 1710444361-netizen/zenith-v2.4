<template>
  <svg
    class="ti"
    :style="size ? { width: size + 'px', height: size + 'px' } : null"
    viewBox="0 0 24 24"
    fill="none"
    :stroke="color"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="d" />
  </svg>
</template>

<script setup>
/**
 * TIcon —— 微信版 <t-icon> 的 App 端等价物
 * ------------------------------------------------------------------
 * 微信版那个组件把 24x24 path 烘成 PNG data-uri 再当 background-image 用，
 * 是因为微信渲染层不支持 mask-image（详见 components/icon/icon.wxss 的注释）。
 * App 端是真实浏览器，直接画 SVG：矢量清晰、颜色用 currentColor 自动跟主题，
 * 不必像 PNG 方案那样为每个颜色档各烘一张。
 *
 * 路径取自 utils/icons.js（与小程序同一份），所以图形与「最新版小程序同款」。
 *
 * 尺寸：**不传 size 就跟父级 font-size 走**（CSS 里 1em）。
 * 这样从 emoji 换成矢量图标时，原来那些给 emoji 定的 font-size 全部照旧生效，
 * 不必去每个页面把字号抄一遍；需要精确尺寸时再显式传 size（px）。
 */
import { computed } from 'vue'
import { ICONS } from '../utils/icons.js'

const props = defineProps({
  name: { type: String, required: true },
  /**
   * 边长（px）。缺省 null = 继承父级 font-size。
   * 微信版传的是 rpx，换算到 App 大致 = rpx ÷ 2。
   */
  size: { type: [Number, String], default: null },
  /** 默认继承父级 color —— 这样放在哪个主题、哪个色块里都自动协调 */
  color: { type: String, default: 'currentColor' },
})

// 名字不认识时返回空路径：画成空白，而不是兜底成别的图标让人认错含义。
// 页面侧统一走 utils/ticon.js 归一，正常不会走到这里。
const d = computed(() => ICONS[props.name] || '')
</script>

<style scoped>
/* display:inline-block + 负基线偏移：既能直接跟在文字里当行内图标用
   （「<TIcon name="book"/> 户外知识手册」这类），放进 flex 容器时会被自动 blockify，也照样居中。
   width/height 的 1em 写在 CSS 里而不是 width 属性上 —— CSS 的几何属性优先级高于属性，
   显式传 size 时靠行内 style 覆盖回来。 */
.ti {
  display: inline-block;
  vertical-align: -0.14em;
  width: 1em;
  height: 1em;
  flex: none;
}
</style>
