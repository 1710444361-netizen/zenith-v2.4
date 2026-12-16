/**
 * emoji → iconName 映射表
 *
 * 用途：
 *  1. 旧数据迁移：localStorage / 云端历史数据里装备等记录的 emoji 字段值，
 *     读取时经 toIcon() 转成图标名（emoji → iconName 替换工程的配套）
 *  2. 兜底渲染：任何数据源出现漏网的 emoji 时尽量落到正确图标
 *  3. **反向渲染**：装备图标曾用 iconName 这套线性图标，用户反馈辨识度差
 *     （帐篷/睡袋/急救包挤在小尺寸下几乎分不出来），列表与卡片改回 emoji。
 *     toEmoji() 就是给渲染层用的 —— **数据层仍然存 iconName，别把 emoji 写回库**。
 *
 * 维护约定：
 *  - 新代码一律直接存 iconName，不要再写入 emoji 值
 *  - 新增映射时保持 key 为「完整 emoji 序列」（含 FE0F 变体符），查询侧已做归一化
 */
'use strict';

var EMOJI_TO_ICON = {
  /* 活动 / 运动 */
  '🥾': 'boot', '👢': 'boot',
  '🧗': 'climb',
  '🏃': 'run',
  '🤿': 'dive',
  '🚴': 'bike', '🚲': 'bike', '🚵': 'bike',
  '🏍️': 'moto', '🏍': 'moto',
  '🎿': 'ski', '⛷️': 'ski', '⛷': 'ski',
  '⛺': 'tent', '🏕️': 'tent', '🏕': 'tent',
  '🎯': 'target',
  '🏔️': 'mountain', '🏔': 'mountain', '⛰️': 'mountain', '⛰': 'mountain',
  '🏔': 'mountain',

  /* 导航 / 角色 */
  '🧭': 'compass',
  '🗺️': 'map', '🗺': 'map',
  '📷': 'camera',
  '👑': 'crown',
  '🚩': 'flag', '🏁': 'flag',
  '💰': 'wallet',

  /* 装备 */
  '🎒': 'backpack', '📦': 'package',
  '📱': 'phone', '🔋': 'battery',
  '🔦': 'flashlight',
  '🧥': 'jacket', '👕': 'shirt',
  '🧤': 'glove',
  '💧': 'droplet', '🍶': 'bottle', '🧴': 'bottle',
  '🛌': 'sleep',
  '🍫': 'food', '🍞': 'food', '🍚': 'food', '🍬': 'candy',
  '🥢': 'trekking-pole',
  '🔪': 'knife',
  '💊': 'pill', '🩹': 'firstaid', '⛑️': 'firstaid', '⛑': 'firstaid',
  '🧻': 'roll', '🪣': 'bucket',
  '🧊': 'snow', '❄️': 'snow', '❄': 'snow', '🌨️': 'snow', '🌨': 'snow',
  '👕': 'shirt', '🧦': 'sock',
  '🪢': 'knot',
  '🧺': 'bucket',

  /* 天气 / 自然 */
  '☀️': 'sun', '☀': 'sun',
  '🌤️': 'cloud-sun', '🌤': 'cloud-sun', '🌦️': 'cloud-sun', '🌦': 'cloud-sun',
  '☁️': 'cloud', '☁': 'cloud',
  '💨': 'wind',
  '🌧️': 'rain', '🌧': 'rain',
  '🌫️': 'fog', '🌫': 'fog',
  '🌡️': 'thermometer', '🌡': 'thermometer',
  '🌊': 'wave',
  '🌲': 'tree', '🌳': 'tree',
  '🪨': 'rock',
  '🍄': 'leaf', '🍃': 'leaf',
  '🏜️': 'desert', '🏜': 'desert',
  '⚡': 'lightning',

  /* 急救 / 生理 */
  '🩸': 'blood',
  '🦴': 'bone',
  '🫁': 'lungs',
  '🧠': 'brain',
  '🩺': 'pulse',
  '🐍': 'snake',
  '🐛': 'bug',
  '🐗': 'paw', '🐾': 'paw',
  '🔥': 'flame',
  '🥶': 'snow',
  '🥵': 'flame',
  '❤️': 'heart', '❤': 'heart',
  '🚨': 'alert',
  '⚠️': 'alert', '⚠': 'alert',
  '🛑': 'stop',

  /* 通知 / 状态 */
  '📅': 'calendar', '🗓️': 'calendar', '🗓': 'calendar',
  '📋': 'doc', '📝': 'edit', '✏️': 'edit', '✏': 'edit',
  '📊': 'chart', '📈': 'trend-up',
  '🔔': 'bell',
  '🏋️': 'dumbbell', '🏋': 'dumbbell', '💪': 'dumbbell',
  '⚖️': 'scale', '⚖': 'scale',
  '🧂': 'salt',
  '🏆': 'trophy', '🎉': 'trophy',
  '🚀': 'rocket',
  '🔭': 'search', '🔎': 'search', '🔍': 'search',
  '🔁': 'refresh',
  '🔗': 'link',
  '📌': 'pin',
  '📂': 'folder', '📁': 'folder', '🗂️': 'folder', '🗂': 'folder',
  '💾': 'save',
  '🕒': 'clock', '⏰': 'clock', '⌚': 'watch',
  '🎫': 'ticket',
  '💬': 'chat', '🤖': 'sparkle', '✨': 'sparkle',
  '🛰️': 'signal', '🛰': 'signal', '📡': 'signal',
  '🪪': 'card',
  '📞': 'call',
  '📚': 'book', '📖': 'book',
  '🔧': 'wrench', '🛠️': 'wrench', '🛠': 'wrench',
  '🧹': 'trash',
  '⚫': 'circle', '⚪': 'circle', '🔴': 'circle', '🟡': 'circle', '🟢': 'circle', '🟠': 'circle',
  '⭐': 'star', '🌟': 'star',
  '🌙': 'moon',
  '🎵': 'play', '🎬': 'play',
  '🎧': 'play',
  '🏃‍➡️': 'run',
  '🔝': 'chevron-up', '⬆️': 'chevron-up', '⬆': 'chevron-up',
  '➡️': 'chevron-right', '➡': 'chevron-right',
  '✔️': 'check', '✔': 'check', '☑️': 'check', '☑': 'check', '✅': 'check',
  '❌': 'x', '✖️': 'x', '✖': 'x',
  '❓': 'help', '⁉️': 'help', '❕': 'help',
  '💡': 'sparkle',
  '🪪': 'card',

  /* 补充：手册 / 装备场景 */
  '📍': 'pin',
  '👥': 'people', '👤': 'person',
  '🧪': 'filter',
  '🦺': 'harness',
  '🤐': 'zipper',
  '🟨': 'square', '🟦': 'square', '🟥': 'square',
  '🛏️': 'sleep', '🛏': 'sleep',
  '🚙': 'car', '🚗': 'car',
  '😰': 'help',
  '🎛️': 'anchor', '🎛': 'anchor',
  '⛏️': 'axe', '⛏': 'axe',

  /* 动物头像 */
  '🐈': 'cat', '🐱': 'cat',
  '🦌': 'deer',
  '🐕': 'dog', '🐶': 'dog',
  '🦊': 'fox',
  '🐻': 'bear',
  '🦉': 'owl',

  /* 补充：无 FE0F 也属于彩色 emoji 的符号（U+2xxx / U+26xx / U+27xx）
   * 注意 → 这些与 → ↑ ✓ 等文本符号不同，它们在界面上会渲染成彩色图标，必须替换 */
  '⌚': 'watch',                 // 手表
  '⛺': 'tent',                  // 帐篷
  '⛰': 'mountain', '⛰️': 'mountain',
  '⏱': 'timer', '⏱️': 'timer',     // 秒表
  '⏸': 'pause', '⏸️': 'pause',     // 暂停
  '✅': 'check',                 // 对勾（彩色版，区别于文本符号 ✓）
  '☑': 'check', '☑️': 'check',
  '❌': 'x', '❎': 'x',
  'ℹ': 'info', 'ℹ️': 'info',      // 信息
  '✨': 'sparkle',               // 提示/新功能
  '⭐': 'star', '🌟': 'star',
  '❤': 'heart', '❤️': 'heart',
};

/* ============================================================
 * 反向：iconName → emoji（渲染层用）
 *
 * 为什么不全复用上面的表自动反转：
 *  同一个 iconName 常有好几个 emoji（如 sleeping → 🛌/🛏️），自动反转取到哪个
 *  取决于书写顺序，换个顺序界面就跟着变，不可控。所以装备实际会用到的那些
 *  先在这里人工钉死，其余再回落到自动反转。
 * ========================================================== */
var ICON_TO_EMOJI = {
  /* 装备详情里可选的 24 个图标项（pages/gear-detail ICON_OPTIONS） */
  backpack: '🎒', tent: '⛺', sleep: '🛌', boot: '🥾',
  jacket: '🧥', shirt: '👕', sock: '🧦', glove: '🧤',
  flashlight: '🔦', battery: '🔋', phone: '📱', camera: '📷',
  signal: '📡', 'trekking-pole': '🥢', knife: '🔪', droplet: '💧',
  bottle: '🍶', food: '🍫', firstaid: '🩹', pill: '💊',
  square: '🟦', roll: '🧻', knot: '🪢', bucket: '🪣',

  /* 分类图标等其它常见项，同样钉死便于维护 */
  water: '💧', snow: '❄️', header: '⛰️', mountain: '⛰️',
  package: '📦', card: '🪪', harness: '🦺', axe: '⛏️',
};

/* 自动反转兜底表：先出现的优先（多条 emoji 指向同一图标时取第一个） */
var AUTO_REVERSE = (function () {
  var out = {};
  Object.keys(EMOJI_TO_ICON).forEach(function (emo) {
    var icon = EMOJI_TO_ICON[emo];
    if (!icon) return;
    if (out[icon]) return;                       // 已被更早的一条占住
    if (/^[a-z][a-z0-9-]*$/.test(icon) === false) return;
    out[icon] = emo;
  });
  return out;
})();

var GEAR_FALLBACK_EMOJI = '🎒';

module.exports = {
  map: EMOJI_TO_ICON,
  reverseMap: ICON_TO_EMOJI,

  /** emoji 序列归一化：剥离 FE0F 变体符后查询 */
  toIcon: function (v) {
    if (!v) return '';
    if (EMOJI_TO_ICON[v]) return EMOJI_TO_ICON[v];
    var plain = String(v).replace(/\uFE0F/g, '');
    if (EMOJI_TO_ICON[plain]) return EMOJI_TO_ICON[plain];
    // 已经是 iconName（字母/连字符）则原样返回
    if (/^[a-z][a-z0-9-]*$/.test(plain)) return plain;
    return '';
  },

  /**
   * iconName → emoji，仅用于**渲染**（装备卡片 / 列表 / 图标选择器）。
   * 数据层务必继续存 iconName —— 一旦把 emoji 写回库，
   * 又要多一轮"旧数据迁移"，而且 lucide 图标名对还未替换的图片 Shadow 更稳定。
   * 查不到时返回 🎒 兜底（总比把英文字面量显示出来强：早期版本就出现过
   * `<text>渲染会把 "mountain" 当文字显示成字母` 的事故）。
   */
  toEmoji: function (v) {
    if (!v) return GEAR_FALLBACK_EMOJI;
    var key = String(v).trim();
    if (ICON_TO_EMOJI[key]) return ICON_TO_EMOJI[key];
    if (AUTO_REVERSE[key]) return AUTO_REVERSE[key];
    /* 传入的本身就是 emoji（老数据 / 未迁移字段）→ 原样用 */
    if (!/^[a-z][a-z0-9-]*$/.test(key)) return key;
    return GEAR_FALLBACK_EMOJI;
  },
};
