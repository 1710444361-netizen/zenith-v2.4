/** 资质与培训报名
 *
 *  两条来路：
 *   · 报名培训 → 考核通过 → 自动生成资质（verified，带证书编号，来源可查）
 *   · 已有证书 → 手动登记 → 进入核验队列（pending），核验通过后同样公示
 *
 *  资质不是装饰：它直接决定能发什么强度的队、能不能商业带队（见 data/certs.js 的 leadLimitOf）。
 */
import { reactive, computed } from 'vue'
import { COURSE_BY_ID, TITLES, leadLimitOf, topTitleOf } from '../data/certs.js'

const KEY = 'tzyy:creds'

export const creds = reactive({
  myCerts: [],
  bookings: [],
})

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ myCerts: creds.myCerts, bookings: creds.bookings }))
  } catch (e) {
    /* 隐私模式下退化为内存态 */
  }
}

export function loadCreds() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}')
    creds.myCerts = d.myCerts || []
    creds.bookings = d.bookings || []
  } catch (e) {
    creds.myCerts = []
    creds.bookings = []
  }
}

export function resetCreds() {
  creds.myCerts = []
  creds.bookings = []
  save()
}

/** 我的资质 id 列表（只算已核验的，待核验不算硬通货） */
export const verifiedIds = computed(() =>
  creds.myCerts.filter((c) => c.status === 'verified').map((c) => c.titleId),
)
export const pendingCerts = computed(() => creds.myCerts.filter((c) => c.status === 'pending'))
export const leadLimit = computed(() => leadLimitOf(verifiedIds.value))
export const topTitle = computed(() => topTitleOf(verifiedIds.value))
export const bookingCount = computed(() => creds.bookings.length)

function certNo(seed) {
  const s = String(seed) + Date.now()
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000000
  return `${String(new Date().getFullYear())}-${String(h).padStart(6, '0')}`
}

/** 一键预约报名 */
export function bookCourse({ courseId, sessionId, name = '', phone = '' } = {}) {
  const c = COURSE_BY_ID[courseId]
  if (!c) return null
  const s = (c.sessions || []).find((x) => x.id === sessionId) || (c.sessions || [])[0]
  if (!s) return null
  if (s.left <= 0) return { ok: false, msg: '本期名额已满' }
  const b = {
    id: 'bk' + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10),
    courseId,
    sessionId: s.id,
    title: c.title,
    titleId: c.titleId,
    org: c.org,
    hours: c.hours,
    fee: c.fee,
    city: s.city,
    venue: s.venue,
    start: s.start,
    end: s.end,
    name,
    phone,
    at: Date.now(),
    status: 'booked', // booked → studying → passed
  }
  creds.bookings.unshift(b)
  save()
  return { ok: true, booking: b }
}

export function cancelBooking(id) {
  const i = creds.bookings.findIndex((b) => b.id === id)
  if (i < 0) return false
  creds.bookings.splice(i, 1)
  save()
  return true
}

/** 考核通过：自动生成资质并公示 */
export function markPassed(bookingId) {
  const b = creds.bookings.find((x) => x.id === bookingId)
  if (!b) return null
  const t = TITLES[b.titleId]
  const years = (COURSE_BY_ID[b.courseId] || {}).validYears || 3
  const cert = {
    id: 'mc' + Date.now().toString(36),
    titleId: b.titleId,
    name: (t && t.name) || b.title,
    org: b.org,
    orgName: (COURSE_BY_ID[b.courseId] || {}).title || '',
    no: certNo(b.titleId),
    issuedAt: Date.now(),
    validUntil: Date.now() + years * 365 * 24 * 3600 * 1000,
    status: 'verified',
    source: 'course',
    bookingId,
  }
  creds.myCerts.unshift(cert)
  b.status = 'passed'
  save()
  return cert
}

/** 手上有证就登记：进核验队列 */
export function addManualCert({ titleId, no = '', org = '', issuedAt = '' } = {}) {
  if (!TITLES[titleId]) return null
  const years = 3
  const cert = {
    id: 'mc' + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10),
    titleId,
    name: TITLES[titleId].name,
    org: org || 'manual',
    orgName: org || '持证登记',
    no: no || '待填写',
    issuedAt: issuedAt ? new Date(issuedAt).getTime() : Date.now(),
    validUntil: (issuedAt ? new Date(issuedAt).getTime() : Date.now()) + years * 365 * 24 * 3600 * 1000,
    status: 'pending',
    source: 'manual',
  }
  creds.myCerts.unshift(cert)
  save()
  return cert
}

/** 核验通过（真实链路应由发证机构接口回填，这里做本地态迁移） */
export function verifyCert(id) {
  const c = creds.myCerts.find((x) => x.id === id)
  if (!c) return null
  c.status = 'verified'
  c.verifiedAt = Date.now()
  save()
  return c
}

export function removeCert(id) {
  const i = creds.myCerts.findIndex((c) => c.id === id)
  if (i < 0) return false
  creds.myCerts.splice(i, 1)
  save()
  return true
}

/** 演示：铺一条完整链路 —— 报名 → 已通过 → 已公示 */
export function seedCredsDemo() {
  if (creds.myCerts.length || creds.bookings.length) return
  const b = bookCourse({ courseId: 'rc-fa', sessionId: 's1', name: '本人', phone: '138****0000' })
  if (b && b.ok) {
    markPassed(b.booking.id)
    b.booking.start = '2026-04-12'
    b.booking.end = '2026-04-13'
  }
  bookCourse({ courseId: 'cmma-og1', sessionId: 's2', name: '本人', phone: '138****0000' })
  save()
}
