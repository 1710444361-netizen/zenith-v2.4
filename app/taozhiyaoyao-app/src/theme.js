/** 主题管理
 *  两种模式：
 *   1) 推荐搭配（THEMES 里的固定 palette）
 *   2) 完全自选（用户挑主色 / 背景色 / 文字色，其余色阶由 derive() 自动推导）
 *  持久化在 localStorage：tzyy:theme（当前主题 id）、tzyy:theme-custom（自选基色）
 */
import { ref, computed } from 'vue'

const KEY = 'tzyy:theme'
const CKEY = 'tzyy:theme-custom'

/* ==================== 颜色工具 ==================== */
function hex2rgb(h) {
  h = String(h || '').trim().replace('#', '')
  if (h.length === 3)
    h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]
  const n = parseInt(h.slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function rgb2hex(r) {
  return '#' + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
}
/** WCAG 相对亮度 0~1 */
export function lum(hex) {
  const [r, g, b] = hex2rgb(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** 对比度 1~21 */
export function contrast(a, b) {
  const la = lum(a)
  const lb = lum(b)
  const hi = Math.max(la, lb)
  const lo = Math.min(la, lb)
  return (hi + 0.05) / (lo + 0.05)
}
/** t=0 取 a，t=1 取 b */
export function mix(a, b, t) {
  const A = hex2rgb(a)
  const B = hex2rgb(b)
  return rgb2hex(A.map((v, i) => v + (B[i] - v) * t))
}
const lift = (c, t) => mix(c, '#ffffff', t)
const sink = (c, t) => mix(c, '#000000', t)
/** 压在这个底色上的文字用黑还是白 */
export function bestInk(bg) {
  return contrast(bg, '#ffffff') >= contrast(bg, '#111111') ? '#ffffff' : '#111111'
}
const rgba = (hex, a) => {
  const [r, g, b] = hex2rgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${a})`
}
export const isHex = (v) => /^#?[0-9a-f]{6}$/i.test(String(v || '').trim())

/* ==================== 由 2~3 个基色推导整套 ==================== */
export function derive(c) {
  const accent = isHex(c.accent) ? normalHex(c.accent) : '#f5c518'
  const bg = isHex(c.bg) ? normalHex(c.bg) : '#0a0a0a'
  const dark = lum(bg) < 0.42
  const txt1 = isHex(c.txt)
    ? normalHex(c.txt)
    : dark
      ? lift(bg, 0.9)
      : sink(bg, 0.87)

  const accent2 = dark ? sink(accent, 0.14) : sink(accent, 0.18)
  return {
    dark,
    vars: {
      '--accent': accent,
      '--accent-2': accent2,
      '--accent-ink': bestInk(accent),
      '--accent-soft': rgba(accent, dark ? 0.16 : 0.12),
      /* 主按钮 .btn-primary 优先取 --accent-grad / --accent-shadow，若 derive 不覆盖，
         自定义主题下这两个变量仍沿用 day-green 基底的绿色渐变 → 按钮「始终是绿色改不了」。
         这里按 accent/accent-2 现推导一份，让自定义主色真正穿透到主按钮。 */
      '--accent-grad': `linear-gradient(135deg, ${accent2} 0%, ${accent} 100%)`,
      '--accent-shadow': `0 2px 8px ${rgba(accent, 0.22)}, 0 3px 12px ${rgba(accent, 0.16)}`,
      /* 强调瓷砖底（引导条/宽瓷砖）同样会残留主题基底色，一并推导覆盖 */
      '--accent-tile': dark ? sink(bg, 0.08) : rgba(accent, 0.12),
      '--ink': dark ? '#0a0a0a' : sink(bg, 0.8),
      '--bg': bg,
      '--bg-2': dark ? lift(bg, 0.05) : lift(bg, 0.8),
      '--card': dark ? lift(bg, 0.075) : lift(bg, 0.78),
      '--card-2': dark ? lift(bg, 0.135) : sink(bg, 0.035),
      '--txt-1': txt1,
      '--txt-2': mix(bg, txt1, 0.62),
      '--txt-3': mix(bg, txt1, 0.42),
      '--line': dark ? rgba(accent, 0.16) : rgba(txt1, 0.12),
      '--line-strong': dark ? rgba(accent, 0.3) : rgba(txt1, 0.24),
      '--warn': dark ? '#f0a020' : '#b8730f',
      '--warn-ink': dark ? '#14140f' : '#ffffff',
      '--danger': dark ? '#ff5a5f' : '#c0392b',
      '--danger-ink': '#ffffff',
      '--info': dark ? '#4aa8d8' : '#1f6fa8',
      '--shadow': dark ? '0 6px 20px rgba(0,0,0,.5)' : '0 4px 14px rgba(0,0,0,.1)',
      '--scheme': dark ? 'dark' : 'light',
      '--statusbar': bg,
    },
  }
}
function normalHex(v) {
  let h = String(v).trim()
  if (h[0] !== '#') h = '#' + h
  if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]
  return h.toLowerCase()
}

/* ==================== 推荐搭配 ==================== */
export const THEMES = [
  {
    id: 'auto',
    name: '跟随系统',
    desc: '白天白绿 · 夜里黄黑',
    swatch: ['#f2f6f3', '#1a7f46', '#0a0a0a', '#f5c518'],
    auto: true,
  },
  {
    id: 'night-gold',
    name: '夜间 · 黄黑',
    desc: '纯黑底 + 高亮黄',
    swatch: ['#0a0a0a', '#f5c518', '#161614', '#a8a69c'],
    dark: true,
  },
  {
    id: 'day-green',
    name: '日间 · 白绿',
    desc: '白底深绿宝石（与微信版一致，默认）',
    swatch: ['#ffffff', '#1f8a4d', '#0e5c3a', '#5dd16e'],
    dark: false,
  },
  {
    id: 'night-green',
    name: '夜间 · 松绿',
    desc: '原版深绿夜行色',
    swatch: ['#0f1a14', '#1f8a4d', '#17251d', '#a9b7ae'],
    dark: true,
  },
  {
    id: 'day-warm',
    name: '日间 · 暖白',
    desc: '米白底 + 土黄',
    swatch: ['#f9f6ef', '#a4760a', '#f4efe1', '#6b6350'],
    dark: false,
  },
  {
    id: 'custom',
    name: '完全自选',
    desc: '自己调主色与底色',
    swatch: ['#1b1b2b', '#7c9cf5', '#232338', '#b9bdd0'],
    custom: true,
  },
]

const AUTO_DAY = 'day-green'
const AUTO_NIGHT = 'night-gold'

/** 自选配色默认值 + 几个起手方案 */
export const CUSTOM_PRESETS = [
  { name: '曜石黄', accent: '#f5c518', bg: '#0a0a0a' },
  { name: '深海蓝', accent: '#4aa8d8', bg: '#0a1220' },
  { name: '霞光橙', accent: '#ff7a3d', bg: '#140d08' },
  { name: '苔原绿', accent: '#3fc970', bg: '#08140d' },
  { name: '雪线青', accent: '#1a7f46', bg: '#f2f6f3' },
  { name: '纸质棕', accent: '#a4760a', bg: '#f9f6ef' },
]

export const DEFAULT_CUSTOM = { accent: '#7c9cf5', bg: '#1b1b2b', txt: '' }

/* ==================== 状态 ==================== */
// 默认白绿：品牌主视觉是「白底 + 户外绿」，夜间主题留给用户在设置里手动选。
// 之前回退到 night-gold 是历史遗留 —— 新装用户开局一片黑黄，与产品定位相悖。
export const themeId = ref('day-green')
export const systemDark = ref(false)
export const custom = ref({ ...DEFAULT_CUSTOM })

let mq = null

function readId() {
  try {
    const v = localStorage.getItem(KEY)
    return v && THEMES.some((t) => t.id === v) ? v : 'day-green'
  } catch (e) {
    return 'day-green'
  }
}
function readCustom() {
  try {
    const v = JSON.parse(localStorage.getItem(CKEY) || 'null')
    return v && typeof v === 'object' ? { ...DEFAULT_CUSTOM, ...v } : { ...DEFAULT_CUSTOM }
  } catch (e) {
    return { ...DEFAULT_CUSTOM }
  }
}

export function resolve(id = themeId.value) {
  if (id === 'auto') return systemDark.value ? AUTO_NIGHT : AUTO_DAY
  return id
}
export const current = computed(() => THEMES.find((t) => t.id === resolve()) || THEMES[1])
export const isDark = computed(() =>
  themeId.value === 'custom' ? derive(custom.value).dark : !!current.value.dark,
)

/* ==================== 应用 ==================== */
let applied = []

function clearVars(html) {
  applied.forEach((k) => html.style.removeProperty(k))
  applied = []
}

function paint() {
  const html = document.documentElement
  const id = themeId.value

  if (id === 'custom') {
    const d = derive(custom.value)
    // 用推荐主题当基底（warn/danger 等未覆盖项有值可依），再逐项覆盖
    html.setAttribute('data-theme', d.dark ? 'night-gold' : 'day-green')
    clearVars(html)
    Object.entries(d.vars).forEach(([k, v]) => {
      html.style.setProperty(k, v)
      applied.push(k)
    })
    syncMeta(d.vars['--bg'])
    html.style.background = d.vars['--bg']
    syncSystemIcons(d.dark)
    return
  }

  const real = resolve(id)
  clearVars(html)
  if (html.getAttribute('data-theme') !== real) html.setAttribute('data-theme', real)
  const t = THEMES.find((x) => x.id === real) || THEMES[1]
  const bg = t.swatch[0]
  syncMeta(bg)
  html.style.background = bg
  syncSystemIcons(!!t.dark)
}

/** 状态栏图标深浅跟随主题：浅色页面用深图标，深色页面用浅图标。
 *  走原生桥（MainActivity 暴露的 TzyyInsets.setLightIcons），非安卓容器下静默跳过。 */
function syncSystemIcons(dark) {
  try {
    const b = window.TzyyInsets
    if (b && typeof b.setLightIcons === 'function') b.setLightIcons(!dark)
  } catch (e) {}
}

function syncMeta(bg) {
  let meta = document.querySelector('meta[name="theme-color"]')
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute('name', 'theme-color')
    document.head.appendChild(meta)
  }
  meta.setAttribute('content', bg)
}

export function setTheme(id) {
  themeId.value = id
  try {
    localStorage.setItem(KEY, id)
  } catch (e) {}
  paint()
}

/** 改自选配色（会自动切到 custom 主题） */
export function setCustom(patch) {
  custom.value = { ...custom.value, ...patch }
  try {
    localStorage.setItem(CKEY, JSON.stringify(custom.value))
  } catch (e) {}
  if (themeId.value !== 'custom') themeId.value = 'custom'
  try {
    localStorage.setItem(KEY, 'custom')
  } catch (e) {}
  paint()
}

export function resetCustom() {
  setCustom({ ...DEFAULT_CUSTOM })
}

export function initTheme() {
  themeId.value = readId()
  custom.value = readCustom()
  try {
    mq = window.matchMedia('(prefers-color-scheme: dark)')
    systemDark.value = mq.matches
    const on = (e) => {
      systemDark.value = e.matches
      if (themeId.value === 'auto') paint()
    }
    mq.addEventListener ? mq.addEventListener('change', on) : mq.addListener(on)
  } catch (e) {}
  paint()
}

/** 导出当前 palette 供预览 / 调试 */
export function snapshot() {
  return themeId.value === 'custom' ? derive(custom.value).vars : null
}
