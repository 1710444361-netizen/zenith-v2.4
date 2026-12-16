/** 行程通用小工具
 *
 *  行程天数：dao / seed 里的行程**没有 `days` 字段**，
 *  天数只由分段 segments[].dayIndex 表达（微信版同此结构）。
 *  直接读 plan.days 会得到 undefined —— 页面上就是「· 天」这种空字段。
 *  多页共用，收口在这里，避免每个页面各写一遍再各错一遍。
 */

export function planDays(plan) {
  if (!plan) return 1
  if (typeof plan.days === 'number' && plan.days > 0) return plan.days
  const segs = Array.isArray(plan.segments) ? plan.segments : []
  if (segs.length) return segs.reduce((a, s) => Math.max(a, Number(s.dayIndex) || 1), 1)
  return 1
}
