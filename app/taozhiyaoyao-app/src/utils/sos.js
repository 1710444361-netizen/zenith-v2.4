/**
 * utils/sos.js —— 紧急联系人 + 求救信息 + 一键调起短信
 * ------------------------------------------------------------------
 * 之前这套逻辑散在两处：SOS 页里写了一份（且只把短信发给第一位联系人），
 * 「进行中」页要用就得再抄一遍。这里收成一处，两页共用同一份文案与同一个号码表。
 *
 * 关于「一键发送」的边界，说清楚不装：
 *   本文件做的是「一次点击 → 系统短信里收件人与正文都已经填好 → 你按一下发送」。
 *   真正的后台静默发送需要 SEND_SMS 危险权限 + 原生代码，本条链路不做 ——
 *   拿不到那条权限时，Android 只会静默失败，用户以为发出去了、其实没发，这比多点一下危险得多。
 *   所以这里的「一键」= 一键备好，最后一下交给系统短信，且失败时明确提示而不是假装成功。
 */

/* 与 SOS 页历史数据同一个 key（存的是完整 key，不走 wx 的 tzyy: 前缀包装） */
const CONTACT_KEY = 'tzyy:sos_contacts'
const COPY_CACHE_KEY = 'tzyy:sos_last_copied'

const DEFAULT_CONTACTS = [{ name: '示例联系人', phone: '13800000000' }]

/* ============================================================
 * 一、紧急联系人
 * ========================================================== */

/** 去掉空格 / 横杠 / 括号 —— 从通讯录复制来的号码常常带这些，直接塞进 sms: 会被截断 */
export function normalizePhone(v) {
  return String(v == null ? '' : v)
    .replace(/[\s\-()（）]/g, '')
    .trim()
}

/** 至少 5 位数字才算号码；不看国家码前缀（+86 / 0086 / 本地号都放行） */
export function isUsablePhone(v) {
  const p = normalizePhone(v)
  return (p.match(/\d/g) || []).length >= 5 && /^[+\d]+$/.test(p)
}

/**
 * 读取紧急联系人。
 * 存的是脏数据（手动改过 localStorage / 老版本格式）时做一次清洗，
 * 而不是把非法号码原样塞进 sms: 让整条短信发不出去。
 * @returns {Array<{name:string, phone:string}>}
 */
export function getContacts() {
  let list = null
  try {
    list = JSON.parse(localStorage.getItem(CONTACT_KEY) || 'null')
  } catch (e) {
    list = null
  }
  if (!Array.isArray(list)) return DEFAULT_CONTACTS.slice()
  const clean = list
    .map((c) => ({
      name: String((c && c.name) || '').trim() || '未命名',
      phone: normalizePhone(c && c.phone),
    }))
    .filter((c) => isUsablePhone(c.phone))
  return clean
}

export function setContacts(list) {
  const clean = (Array.isArray(list) ? list : [])
    .map((c) => ({
      name: String((c && c.name) || '').trim() || '未命名',
      phone: normalizePhone(c && c.phone),
    }))
    .filter((c) => isUsablePhone(c.phone))
  try {
    localStorage.setItem(CONTACT_KEY, JSON.stringify(clean))
  } catch (e) {}
  return clean
}

export function addContact(name, phone) {
  const list = getContacts()
  const n = String(name || '').trim()
  const p = normalizePhone(phone)
  if (!n || !isUsablePhone(p)) return { ok: false, msg: '姓名或号码不完整' }
  if (list.some((c) => c.phone === p)) return { ok: false, msg: '这个号码已经添加过了' }
  list.push({ name: n, phone: p })
  setContacts(list)
  return { ok: true, list }
}

export function removeContact(index) {
  const list = getContacts()
  list.splice(Number(index) || 0, 1)
  return setContacts(list)
}

/** 收件人号码数组（去重，保留添加顺序） */
export function contactNumbers() {
  const seen = {}
  const out = []
  getContacts().forEach((c) => {
    if (seen[c.phone]) return
    seen[c.phone] = 1
    out.push(c.phone)
  })
  return out
}

/* ============================================================
 * 二、求救文案
 * ========================================================== */

function pad2(n) {
  return String(n).padStart(2, '0')
}

function fmtTime(d) {
  const t = d instanceof Date && !isNaN(d.getTime()) ? d : new Date()
  return (
    t.getFullYear() +
    '-' +
    pad2(t.getMonth() + 1) +
    '-' +
    pad2(t.getDate()) +
    ' ' +
    pad2(t.getHours()) +
    ':' +
    pad2(t.getMinutes())
  )
}

/** 位置一行：坐标 + 海拔 + 精度。拿不到坐标时明说「未能定位」，不留空让人猜。 */
export function locationLine(pos) {
  if (!pos || !isFinite(Number(pos.latitude)) || !isFinite(Number(pos.longitude))) {
    return '位置未知（未能定位）'
  }
  const lat = Number(pos.latitude)
  const lon = Number(pos.longitude)
  const parts = [`纬度 ${lat.toFixed(5)}`, `经度 ${lon.toFixed(5)}`]
  if (isFinite(Number(pos.altitude)) && Number(pos.altitude) !== 0) {
    parts.push(`海拔 ${Math.round(pos.altitude)}m`)
  }
  if (isFinite(Number(pos.accuracy))) parts.push(`精度 ±${Math.round(pos.accuracy)}m`)
  return parts.join('，')
}

/**
 * 地图链接。救援队拿到一串坐标还要手动输，给个能点的链接省一次抄错的机会。
 * 用高德（国内救援力量更常用），坐标系为 WGS-84 直接带参，落在 GCJ-02 底图上
 * 会有几十到一百多米的偏移 —— 所以坐标数字仍然照给，链接只是辅助，不能替代。
 */
export function mapLink(pos) {
  if (!pos || !isFinite(Number(pos.latitude)) || !isFinite(Number(pos.longitude))) return ''
  return `https://uri.amap.com/marker?position=${Number(pos.longitude).toFixed(5)},${Number(pos.latitude).toFixed(5)}`
}

/**
 * 拼求救短信正文。
 * @param {Object} o
 *   pos        当前定位 {latitude, longitude, altitude, accuracy}
 *   plan       { name, km, ascentM, days } | null
 *   people     随行人数
 *   note       情况描述
 *   selfName   求救者姓名
 *   track      轨迹摘要文案（如「GPS 已记录 3.2km / 128 点」）
 *   at         时间（Date | ms | ISO），默认现在
 *   link       是否附地图链接（默认 true）
 * @returns {string}
 */
export function buildMessage(o) {
  const x = o || {}
  const pos = x.pos
  const lines = []
  lines.push('【求救信息 · 逃之幺幺】')
  lines.push(
    x.selfName ? `我是 ${x.selfName}，需要救援。` : '我需要救援，请帮我联系救援力量。'
  )
  lines.push(`时间：${fmtTime(x.at ? new Date(x.at) : new Date())}`)
  lines.push(`位置：${locationLine(pos)}`)

  const link = x.link === false ? '' : mapLink(pos)
  if (link) lines.push(`地图：${link}`)

  if (x.plan && x.plan.name) {
    const p = x.plan
    const meta = [
      isFinite(Number(p.km)) && Number(p.km) > 0 ? `${Number(p.km)}km` : '',
      isFinite(Number(p.ascentM)) && Number(p.ascentM) > 0 ? `爬升${Number(p.ascentM)}m` : '',
      isFinite(Number(p.days)) && Number(p.days) > 0 ? `${Number(p.days)}天` : '',
    ].filter(Boolean)
    lines.push(`行程：${p.name}${meta.length ? '（' + meta.join('，') + '）' : ''}`)
  } else {
    lines.push('行程：未记录')
  }

  lines.push(`人数：${Math.max(1, Math.round(Number(x.people) || 1))} 人`)
  lines.push(`情况：${String(x.note || '').trim() || '（未填写）'}`)
  if (x.track) lines.push(`轨迹：${x.track}`)
  lines.push('请尽快联系当地救援力量（110 / 119 / 120），或把本条短信转给救援队。')
  return lines.join('\n')
}

/* ============================================================
 * 三、发出去
 * ========================================================== */

/**
 * 拼 sms: 链接。
 * 收件人用逗号分隔（不能用 encodeURIComponent，否则逗号会变成 %2C，
 * 系统短信认不出分隔符，会把整串当成一个号码）。
 * 单个号码时退回 sms:<号码>，兼容性最好。
 */
export function smsUrl(numbers, text) {
  const nums = (Array.isArray(numbers) ? numbers : [numbers])
    .map(normalizePhone)
    .filter(isUsablePhone)
  const body = encodeURIComponent(String(text || ''))
  const to = nums.join(',')
  // Android 用 '?'，iOS 用 '&'；'?' 在两边都能被识别为 body 分隔符，统一用它
  return `sms:${to}${body ? '?' + body : ''}`
}

/**
 * 调起系统短信。走 location.href —— Capacitor 的 BridgeWebViewClient 对非本域
 * scheme 一律转成 ACTION_VIEW Intent 交给系统，短信 App 会带着收件人与正文打开。
 * @returns {{ok:boolean, url:string, count:number, msg:string}}
 */
export function openSms(numbers, text) {
  const nums = (Array.isArray(numbers) ? numbers : [numbers])
    .map(normalizePhone)
    .filter(isUsablePhone)
  if (!nums.length) {
    return { ok: false, url: '', count: 0, msg: '还没有可用的紧急联系人号码，先在「一键救援」里添加' }
  }
  const url = smsUrl(nums, text)
  try {
    window.location.href = url
  } catch (e) {
    return { ok: false, url, count: nums.length, msg: '调起短信应用失败' }
  }
  return { ok: true, url, count: nums.length, msg: '' }
}

/** 拨号：与 wx.makePhoneCall 同一条链路（tel: → ACTION_VIEW） */
export function callPhone(number) {
  const n = normalizePhone(number || '110')
  try {
    window.location.href = `tel:${n}`
    return true
  } catch (e) {
    return false
  }
}

/** 复制到剪贴板：剪贴板 API 在非安全上下文拿不到，退回 textarea + execCommand */
export function copyText(text) {
  const s = String(text || '')
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(s)
      return true
    }
  } catch (e) {}
  try {
    const ta = document.createElement('textarea')
    ta.value = s
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch (e) {
    return false
  }
}

/** 记一下最近复制过的内容与时间，页面可用来提示「刚复制过」 */
export function rememberCopied(text) {
  try {
    localStorage.setItem(
      COPY_CACHE_KEY,
      JSON.stringify({ at: Date.now(), text: String(text || '').slice(0, 4000) })
    )
  } catch (e) {}
}

export function lastCopied() {
  try {
    return JSON.parse(localStorage.getItem(COPY_CACHE_KEY) || 'null')
  } catch (e) {
    return null
  }
}

/** 行程天数：dao / seed 存的行程没有 days 字段，天数靠 segments[].dayIndex 表达 */
export function planDays(plan) {
  if (!plan) return 0
  if (Number(plan.days)) return Number(plan.days)
  const segs = Array.isArray(plan.segments) ? plan.segments : []
  if (segs.length) return segs.reduce((a, s) => Math.max(a, Number(s.dayIndex) || 1), 1)
  return 0
}

export default {
  normalizePhone,
  isUsablePhone,
  getContacts,
  setContacts,
  addContact,
  removeContact,
  contactNumbers,
  locationLine,
  mapLink,
  buildMessage,
  smsUrl,
  openSms,
  callPhone,
  copyText,
  rememberCopied,
  lastCopied,
  planDays,
}
