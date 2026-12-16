/** 新手进度：记录用户是否走过关键路径，用于「新手指引」的完成度判定。
 *  只写 localStorage，不联网，不影响任何业务流程。 */
const KEY = 'tzyy:progress'
const OB = 'tzyy:onboarded'

export function readProgress() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}')
  } catch (e) {
    return {}
  }
}

export function mark(k) {
  const p = readProgress()
  if (p[k]) return
  p[k] = Date.now()
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch (e) {
    /* 隐私模式下降级 */
  }
}

export function isDone(k) {
  return !!readProgress()[k]
}

export function isOnboarded() {
  try {
    return !!localStorage.getItem(OB)
  } catch (e) {
    return true
  }
}

export function setOnboarded() {
  try {
    localStorage.setItem(OB, '1')
  } catch (e) {
    /* 忽略 */
  }
}

export function resetProgress() {
  try {
    localStorage.removeItem(KEY)
    localStorage.removeItem(OB)
  } catch (e) {
    /* 忽略 */
  }
}
