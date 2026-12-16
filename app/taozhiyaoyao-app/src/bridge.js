/**
 * 小程序 utils → App 的桥接
 * utils 是 CommonJS，插件转换后可能包一层 default，这里统一拆壳，页面只面对一个形状。
 * 任何 utils 抛错都要被兜住：App 版是独立实现，不能因为某个老模块不兼容就白屏。
 */
import planMod from './utils/plan.js'
import trainingMod from './utils/training.js'
import gearMod from './utils/gear.js'
import handbookMod from './utils/handbook.js'
import firstaidMod from './utils/firstaid.js'
import quantMod from './utils/quant.js'
import daoMod from './utils/dao.js'
import expMod from './utils/expedition.js'
import physioMod from './utils/physio.js'
import trackMod from './utils/track3d.js'
import safeMod from './utils/safe.js'
import proMod from './utils/pro.js'
import bodyMod from './utils/body.js'
import gpxMod from './utils/gpx.js'
import difficultyMod from './utils/difficulty.js'
import bizMod from './utils/biz.js'
import constantsMod from './utils/constants.js'
import utilMod from './utils/util.js'
import notifMod from './utils/notif.js'
import backupMod from './utils/backup.js'
import seedMod from './utils/seed.js'
import securityMod from './utils/security.js'
import mediaMod from './utils/media.js'
import themeMod from './utils/theme.js'
import privacyMod from './utils/privacy.js'
import gearVolumeMod from './utils/gear-volume.js'
import emojiMapMod from './utils/emoji-map.js'

function unwrap(m) {
  if (!m) return {}
  if (m.default && typeof m.default === 'object') {
    const d = m.default
    // default 才是真身（插件把 module.exports 挂在 default 上）
    return d.default && typeof d.default === 'object' ? d.default : d
  }
  return m
}

export const plan = unwrap(planMod)
export const training = unwrap(trainingMod)
export const gear = unwrap(gearMod)
export const handbook = unwrap(handbookMod)
export const firstaid = unwrap(firstaidMod)
export const quant = unwrap(quantMod)
export const dao = unwrap(daoMod)
export const expedition = unwrap(expMod)
export const physio = unwrap(physioMod)
export const track3d = unwrap(trackMod)
export const safe = unwrap(safeMod)
export const pro = unwrap(proMod)
export const body = unwrap(bodyMod)
export const gpx = unwrap(gpxMod)
export const difficulty = unwrap(difficultyMod)
export const biz = unwrap(bizMod)
export const constants = unwrap(constantsMod)
export const util = unwrap(utilMod)
export const notif = unwrap(notifMod)
export const backup = unwrap(backupMod)
export const seed = unwrap(seedMod)
export const security = unwrap(securityMod)
export const media = unwrap(mediaMod)
export const theme = unwrap(themeMod)
export const privacy = unwrap(privacyMod)
export const gearVolume = unwrap(gearVolumeMod)
export const emojiMap = unwrap(emojiMapMod)

/** 安全调用：老模块不兼容时返回兜底值，不打断页面 */
export function call(fn, fallback = null, ...args) {
  try {
    if (typeof fn !== 'function') return fallback
    const r = fn(...args)
    return r === undefined ? fallback : r
  } catch (e) {
    console.warn('[bridge] 调用失败，已降级:', e && e.message)
    return fallback
  }
}
