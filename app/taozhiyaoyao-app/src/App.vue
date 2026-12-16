<template>
  <router-view v-slot="{ Component }">
    <component :is="Component" />
  </router-view>
  <TabBar v-if="showTab" />
  <Onboarding v-if="showOb" @done="showOb = false" />
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import TabBar from './components/TabBar.vue'
import Onboarding from './components/Onboarding.vue'
import { isOnboarded } from './utils/progress.js'
import { loadCommerce } from './store/commerce.js'
import { loadGreen } from './store/green.js'
import { loadCreds } from './store/creds.js'

const route = useRoute()
const showTab = computed(() => route.meta.tab === true)
const showOb = ref(false)

onMounted(() => {
  loadCommerce()
  /* 碳账户与资质必须在启动时就 load：晚于第一次 addRecord 会把已落盘的数据冲掉 */
  loadGreen()
  loadCreds()
  // 首次打开自动走一遍引导；单独访问 /onboarding 时不再叠加
  if (!isOnboarded() && route.path !== '/onboarding') showOb.value = true
})
</script>
