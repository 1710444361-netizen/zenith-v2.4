/**
 * 小程序图标名解析器
 * ------------------------------------------------------------------
 * 微信版渲染 <t-icon name="boot">；App 侧等价物是 <TIcon :name="ticon(名字)">
 * （见 components/TIcon.vue —— 同一份 24x24 path，两端图形一致）。
 *
 * 本文件不做渲染，只负责「把各种来路的图标名归一成小程序图标库里存在的名字」，
 * 所以任何页面都不必再关心某个名字是否合法：
 *   1) 合法名 → 原样返回（共 133 个，取自 utils/icons.js）
 *   2) 早期代码用过的别名（warn / map-pin / gear …）→ 归到最接近的真实图标
 *   3) 旧版本写进过存储的 emoji（plan.icon / activity_history.icon / notif.icon）
 *      → 反查回图标名，否则升级后这些位置会渲染成空白
 *   4) 都不认识 → 落到中性圆点，保证不出现空白
 */
import { ICONS } from './icons.js'

/** 兜底：一个中性圆点，读起来像「这里有个图标但没指定」，不是某种具体含义 */
const FALLBACK = 'circle'

/** App 早期用过的名字 → 小程序图标名（这 13 个在微信版图标库里不存在） */
const ALIAS = {
  'warn': 'alert',
  'map-pin': 'location',
  'file': 'doc',
  'close': 'x',
  'gear': 'wrench',
  'up': 'chevron-up',
  'down': 'chevron-down',
  'right': 'chevron-right',
  'left': 'chevron-right',
  'arrow': 'chevron-right',
  'user': 'person',
  'users': 'people',
  'team': 'people',
}

/** 旧版本可能写进存储的 emoji → 图标名（含去 FE0F 变体符的写法） */
const FROM_EMOJI = {
  '🥾': 'boot',
  '⛰️': 'mountain',
  '⛰': 'mountain',
  '⛺': 'tent',
  '🧗': 'climb',
  '🪨': 'rock',
  '🚲': 'bike',
  '🏃': 'run',
  '🎿': 'ski',
  '🤿': 'dive',
  '🏍️': 'moto',
  '🏍': 'moto',
  '🎒': 'backpack',
  '✅': 'check',
  '💧': 'droplet',
  '🔥': 'flame',
  '🍫': 'food',
  '❤️': 'heart',
  '❤': 'heart',
  '🧂': 'salt',
  '⚖️': 'scale',
  '⚖': 'scale',
  '📡': 'signal',
  '🏁': 'flag',
  '📍': 'location',
  '🧭': 'compass',
  '⚠️': 'alert',
  '⚠': 'alert',
  'ℹ️': 'info',
  'ℹ': 'info',
  '☀️': 'sun',
  '☀': 'sun',
  '☁️': 'cloud',
  '☁': 'cloud',
  '⏱️': 'timer',
  '⏱': 'timer',
  '🗺️': 'map',
  '🗺': 'map',
  '📁': 'folder',
  '📄': 'doc',
  '⛅': 'cloud-sun',
  '✨': 'sparkle',
  '✕': 'x',
  '💾': 'save',
  '📅': 'calendar',
  '🕐': 'clock',
  '📦': 'package',
  '🔧': 'wrench',
  '🔍': 'search',
  '▶️': 'play',
  '▶': 'play',
  '⏸️': 'pause',
  '⏸': 'pause',
  '⏹️': 'stop',
  '⏹': 'stop',
  '＋': 'plus',
  '－': 'minus',
  '✏️': 'edit',
  '✏': 'edit',
  '🗑️': 'trash',
  '🗑': 'trash',
  '▲': 'chevron-up',
  '▼': 'chevron-down',
  '›': 'chevron-right',
  '‹': 'chevron-right',
  '🔔': 'bell',
  '📖': 'book',
  '🧠': 'brain',
  '🍬': 'candy',
  '📊': 'chart',
  '💬': 'chat',
  '▾': 'chevron-down',
  '○': 'circle',
  '🏋️': 'dumbbell',
  '🏋': 'dumbbell',
  '🩹': 'firstaid',
  '⚡': 'lightning',
  '🌙': 'moon',
  '👥': 'people',
  '🧑': 'person',
  '💓': 'pulse',
  '🔄': 'refresh',
  '🚀': 'rocket',
  '🎯': 'target',
  '🎫': 'ticket',
  '🧰': 'toolbox',
  '📈': 'trend-up',
  '🏆': 'trophy',
  '👛': 'wallet',
  '🛡️': 'shield',
  '🛡': 'shield',
  '📱': 'phone',
  '📷': 'camera',
  '⭐': 'star',
  '🛌': 'sleep',
  '🧥': 'jacket',
  '👕': 'shirt',
  '🧦': 'sock',
  '🧤': 'glove',
  '🔦': 'flashlight',
  '🔋': 'battery',
  '🦯': 'trekking-pole',
  '🔪': 'knife',
  '🍶': 'bottle',
  '💊': 'pill',
  '🔲': 'square',
  '🧻': 'roll',
  '🪢': 'knot',
  '🪣': 'bucket',
  '🩸': 'blood',
  '🦴': 'bone',
  '❄️': 'snow',
  '❄': 'snow',
  '🌡️': 'thermometer',
  '🌡': 'thermometer',
  '🐍': 'snake',
  '🌊': 'wave',
}

const NORM = (v) => String(v).replace(/\uFE0F/g, '')

export function ticon(name) {
  if (!name) return FALLBACK
  const raw = String(name).trim()
  if (!raw) return FALLBACK
  if (ICONS[raw]) return raw
  if (ALIAS[raw]) return ALIAS[raw]
  if (FROM_EMOJI[raw]) return FROM_EMOJI[raw]
  const plain = NORM(raw)
  if (FROM_EMOJI[plain]) return FROM_EMOJI[plain]
  return FALLBACK
}

export default ticon
