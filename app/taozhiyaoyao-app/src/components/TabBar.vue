<template>
  <nav class="tabbar">
    <button
      v-for="t in tabs"
      :key="t.path"
      class="tab"
      :class="{ on: isOn(t.path) }"
      @click="go(t.path)"
    >
      <span class="ico"><TIcon :name="t.icon" :size="22" /></span>
      <span class="lb">{{ t.text }}</span>
      <!-- 未读小红点：对应微信版 notif.setTabBarBadge({ index: 4 })，即「我的」tab -->
      <span v-if="t.path === '/me' && unread > 0" class="dot">{{ unread > 99 ? '99+' : unread }}</span>
    </button>
  </nav>
</template>

<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TIcon from './TIcon.vue'
import { notif as notifMod, call } from '../bridge.js'

const route = useRoute()
const router = useRouter()

/* 图标名与微信版 custom-tab-bar/index.js 的 list 完全一致
   （toolbox / package / play / people / person），图形取自同一份 icons.js。
   这几个在 utils/ticon.js 里是合法名，所以页面侧不必再过一遍归一。 */
const tabs = [
  { path: '/toolbox', text: '工具', icon: 'toolbox' },
  { path: '/gear', text: '装备', icon: 'package' },
  { path: '/start', text: '出发', icon: 'play' },
  { path: '/team-v3', text: '组队', icon: 'people' },
  { path: '/me', text: '我的', icon: 'person' },
]

const isOn = (p) => route.path === p
const go = (p) => router.push(p)

/* ---------- 「我的」tab 未读角标 ----------
   微信版由 notif.js 调 wx.setTabBarBadge({ index: 4 }) 画在原生 tabBar 上；
   App 是自绘 tabBar（wx.setTabBarBadge 在 wx/index.js 里是空实现），
   所以这里自己读 notif 的未读数画出来。
   refresh 内部有 3s 节流，切换路由时反复调不会重建通知列表。 */
const unread = ref(0)
function refreshBadge() {
  const r = call(notifMod.refresh, { unread: 0 }, { setBadge: false })
  unread.value = Number(r && r.unread) || 0
}
onMounted(() => {
  refreshBadge()
  /* 对应微信版 app.js 的 onShow：切回前台重算未读（内部 3s 节流） */
  document.addEventListener('visibilitychange', onVis)
})
onUnmounted(() => document.removeEventListener('visibilitychange', onVis))
function onVis() {
  if (!document.hidden) refreshBadge()
}
watch(() => route.path, refreshBadge)
</script>

<style scoped>
.tabbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  max-width: 480px;
  margin: 0 auto;
  height: calc(var(--tab-h) + var(--safe-b));
  padding-bottom: var(--safe-b);
  display: flex;
  /* 底色跟随主题，别写死深绿：黄黑 / 白绿两套主题都要正确 */
  background: var(--card);
  background: color-mix(in srgb, var(--card) 93%, transparent);
  backdrop-filter: blur(12px);
  border-top: 1px solid var(--line);
  z-index: 100;
}
.tab {
  flex: 1;
  background: none;
  border: 0;
  color: var(--txt-3);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 11px;
  padding: 0;
  position: relative;
}
/* 未读角标：数字版，与微信原生 setTabBarBadge 的呈现一致（>99 显示 99+） */
.tab .dot {
  position: absolute;
  top: 2px;
  left: 50%;
  margin-left: 4px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  box-sizing: border-box;
  border-radius: 8px;
  background: var(--danger, #ff5a5f);
  color: #fff;
  font-size: 10px;
  line-height: 16px;
  font-weight: 700;
  text-align: center;
}
.tab .ico {
  display: flex;
  /* Keep 式：选中时图标做一次弹性弹跳 */
  transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
  transform-origin: center bottom;
}
.tab .lb {
  transition: color 0.18s ease, font-weight 0.18s ease;
}
.tab.on {
  color: var(--accent);
}
.tab.on .ico {
  transform: scale(1.14);
}
.tab.on .lb {
  font-weight: 700;
}
@media (prefers-reduced-motion: reduce) {
  .tab .ico {
    transition: none;
  }
  .tab.on .ico {
    transform: none;
  }
}
</style>
