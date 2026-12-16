import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  { path: '/sync', component: () => import('../views/SyncPage.vue'), meta: { title: '同步行程', noTab: true } },
  { path: '/', redirect: '/toolbox' },
  // —— 五个主 tab ——
  { path: '/toolbox', component: () => import('../views/Toolbox.vue'), meta: { tab: true, title: '工具' } },
  { path: '/gear', component: () => import('../views/Gear.vue'), meta: { tab: true, title: '装备' } },
  { path: '/start', component: () => import('../views/Start.vue'), meta: { tab: true, title: '出发' } },
  { path: '/team-v3', component: () => import('../views/Team.vue'), meta: { tab: true, title: '组队' } },
  { path: '/me', component: () => import('../views/Me.vue'), meta: { tab: true, title: '我的' } },
  // —— 二级页 ——
  { path: '/home', component: () => import('../views/Home.vue'), meta: { title: '首页' } },
  { path: '/plan', component: () => import('../views/Plan.vue'), meta: { title: '个人行程' } },
  { path: '/plan-edit', component: () => import('../views/PlanEdit.vue'), meta: { title: '编辑行程' } },
  { path: '/activity', component: () => import('../views/Activity.vue'), meta: { title: '进行中' } },
  { path: '/team-state', component: () => import('../views/TeamState.vue'), meta: { title: '队伍状态' } },
  { path: '/firstaid', component: () => import('../views/FirstAid.vue'), meta: { title: '急救手册' } },
  { path: '/handbook', component: () => import('../views/Handbook.vue'), meta: { title: '知识手册' } },
  { path: '/gearcourse', component: () => import('../views/GearCourse.vue'), meta: { title: '装备教学' } },
  { path: '/training', component: () => import('../views/Training.vue'), meta: { title: '训练计划' } },
  { path: '/training-sessions', component: () => import('../views/TrainingSessions.vue'), meta: { title: '训练记录' } },
  { path: '/gear-detail', component: () => import('../views/GearDetail.vue'), meta: { title: '装备详情' } },
  { path: '/pack-detail', component: () => import('../views/PackDetail.vue'), meta: { title: '行囊详情' } },
  { path: '/pack', component: () => import('../views/Packing.vue'), meta: { title: '装包', noTab: true } },
  { path: '/about', component: () => import('../views/About.vue'), meta: { title: '关于' } },
  { path: '/login', component: () => import('../views/Login.vue'), meta: { title: '登录', noTab: true } },
  { path: '/privacy-auth', component: () => import('../views/PrivacyAuth.vue'), meta: { title: '隐私授权' } },
  // —— App 版新增（扩大体量） ——
  { path: '/sos', component: () => import('../views/SOS.vue'), meta: { title: '一键救援' } },
  { path: '/track3d', component: () => import('../views/Track3D.vue'), meta: { title: '立体轨迹' } },
  { path: '/track', component: () => import('../views/Track.vue'), meta: { title: '轨迹社区' } },
  { path: '/leader', component: () => import('../views/Leader.vue'), meta: { title: '领队认证' } },
  { path: '/wearable', component: () => import('../views/Wearable.vue'), meta: { title: '穿戴设备' } },

  // —— 商业板块 ——
  { path: '/guide', component: () => import('../views/Guide.vue'), meta: { title: '新手指引' } },
  { path: '/onboarding', component: () => import('../components/Onboarding.vue'), meta: { title: '新手引导', noTab: true } },
  { path: '/shop', component: () => import('../views/Shop.vue'), meta: { title: '装备严选' } },
  { path: '/trailfood', component: () => import('../views/TrailFood.vue'), meta: { title: '助农路餐' } },
  { path: '/stay', component: () => import('../views/Stay.vue'), meta: { title: '住宿与交通' } },
  { path: '/carbon', component: () => import('../views/Carbon.vue'), meta: { title: '碳足迹' } },
  { path: '/certificate', component: () => import('../views/Certificate.vue'), meta: { title: '减碳证书' } },
  { path: '/points', component: () => import('../views/PointsMall.vue'), meta: { title: '绿叶值兑换' } },
  { path: '/cert-training', component: () => import('../views/CertTraining.vue'), meta: { title: '证书培训' } },
  { path: '/shop-item', component: () => import('../views/ShopItem.vue'), meta: { title: '商品详情' } },
  { path: '/cart', component: () => import('../views/Cart.vue'), meta: { title: '购物车' } },
  { path: '/travel', component: () => import('../views/Travel.vue'), meta: { title: '户外旅行' } },
  { path: '/travel-list', component: () => import('../views/TravelList.vue'), meta: { title: '预订' } },
  { path: '/travel-item', component: () => import('../views/TravelItem.vue'), meta: { title: '预订详情' } },
  { path: '/insurance', component: () => import('../views/Insurance.vue'), meta: { title: '户外保险' } },
  { path: '/rescue-lock', component: () => import('../views/RescueLock.vue'), meta: { title: '救援锁定' } },
  { path: '/orders', component: () => import('../views/Orders.vue'), meta: { title: '我的订单' } },
  /* 兜底：对应微信版 app.js 的 onPageNotFound —— 旧链接 / 手输错路径时
     跳回工具页，而不是渲染一片空白（微信版也是 switchTab 到 toolbox）。 */
  { path: '/:pathMatch(.*)*', redirect: '/toolbox' },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

router.afterEach((to) => {
  if (to.meta && to.meta.title) document.title = to.meta.title + ' · 逃之幺幺'
})

export default router
