/** 极简状态：不引 Pinia，够用就行，且便于离线持久化 */
import { reactive } from 'vue'
import { plan, training, call } from './bridge.js'

export const store = reactive({
  me: null,
  plans: [],
  trainings: [],
  ready: false,
})

function readMe() {
  try {
    return JSON.parse(localStorage.getItem('tzyy:me') || 'null')
  } catch (e) {
    return null
  }
}

export function refresh() {
  store.me = readMe()
  const uid = (store.me && (store.me.id || store.me.uid)) || ''
  store.plans = call(plan.planList, [], uid) || []
  store.trainings = call(training.trainingList, [], uid) || []
  store.ready = true
}

export function setMe(u) {
  const user = { id: u.id || 'u_' + Date.now(), nickname: u.nickname || '户外用户', ...u }
  localStorage.setItem('tzyy:me', JSON.stringify(user))
  store.me = user
  refresh()
  return user
}

export function logout() {
  localStorage.removeItem('tzyy:me')
  store.me = null
}

/** 演示数据：用于空状态下一键体验，不污染真实数据（带 demo 标记） */
export function seedDemo() {
  const now = Date.now()
  const demo = [
    {
      id: 'demo_1',
      name: '鳌太线南坡穿越（演示）',
      demo: true,
      activityType: 'hiking',
      distanceKm: 42,
      ascentM: 2600,
      days: 3,
      planHours: 26,
      status: 'ready',
      plannedDate: '2026-10-02',
      rating: { I: 32, T: 27, R: 21, score: 80, levelName: '极难', levelEn: 'EXTREME', levelColor: '#c0392b' },
      createdAt: now,
    },
    {
      id: 'demo_2',
      name: '城郊休闲环线（演示）',
      demo: true,
      activityType: 'hiking',
      distanceKm: 8.5,
      ascentM: 320,
      days: 1,
      planHours: 3.5,
      status: 'ready',
      plannedDate: '2026-09-27',
      rating: { I: 10, T: 6, R: 4, score: 20, levelName: '容易', levelEn: 'EASY', levelColor: '#1f8a4d' },
      createdAt: now,
    },
  ]
  store.plans = demo.concat(store.plans.filter((p) => !p.demo))
  return store.plans.length
}

export default store
