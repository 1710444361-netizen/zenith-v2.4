/** 保险业务：险种、保障责任、费率试算
 *
 *  费率模型不追求精算精度，但结构是真实的：日费率 × 天数 × 人数 × 风险系数。
 *  风险系数来自行程评分（与 App 里的行程评价同源），所以「越难的线，保费越高」
 *  这件事在产品里是可解释的——这正是保险公司愿意分佣的原因。
 */

export const INS_PLANS = [
  {
    id: 'ins-basic',
    name: '户外意外基础险',
    insurer: '合作财险 · 户外专项条款',
    coverAmount: 300000,
    icon: '基',
    tagline: '3 元 / 天起',
    dayRate: 3,
    minPremium: 6,
    levelCap: 45,
    levelName: '休闲 / 徒步',
    cover: [
      { k: '意外身故 / 伤残', v: '30 万' },
      { k: '意外医疗（0 免赔）', v: '3 万' },
      { k: '紧急医疗运送', v: '5 万' },
      { k: '住院津贴', v: '50 元 / 天' },
    ],
    exclude: ['海拔 3500m 以上区域', '专业竞技赛事', '无向导的技术型攀登'],
    hot: false,
  },
  {
    id: 'ins-high',
    name: '高原专项保障险',
    insurer: '合作财险 · 高原附加条款',
    coverAmount: 500000,
    icon: '高',
    tagline: '8 元 / 天起',
    dayRate: 8,
    minPremium: 16,
    levelCap: 75,
    levelName: '高海拔徒步 / 雪山',
    cover: [
      { k: '意外身故 / 伤残', v: '50 万' },
      { k: '急性高反 / 肺水肿 / 脑水肿', v: '15 万' },
      { k: '高压氧舱与转运', v: '20 万' },
      { k: '高原病后续治疗', v: '5 万' },
    ],
    exclude: ['海拔 6000m 以上', '未报备的独行'],
    hot: true,
  },
  {
    id: 'ins-rescue',
    name: '山地救援费用险',
    insurer: '合作财险 × 救援联盟',
    coverAmount: 300000,
    icon: '救',
    tagline: '12 元 / 天起',
    dayRate: 12,
    minPremium: 24,
    levelCap: 100,
    levelName: '技术型攀登 / 全地形',
    cover: [
      { k: '直升机救援费用', v: '30 万' },
      { k: '搜救队出勤费用', v: '10 万' },
      { k: '遗体运送', v: '8 万' },
      { k: '第三方搜救补偿', v: '5 万' },
    ],
    exclude: ['明知恶劣天气强行进山', '违规进入保护区'],
    hot: true,
    withRescue: true,
  },
  {
    id: 'ins-gear',
    name: '装备财产险',
    insurer: '合作财险 · 动产附加',
    coverAmount: 50000,
    icon: '装',
    tagline: '申报价值 1.5%',
    dayRate: 0,
    rateOnValue: 0.015,
    minPremium: 12,
    levelCap: 100,
    levelName: '不限',
    cover: [
      { k: '装备丢失 / 被盗', v: '最高 5 万' },
      { k: '运输损坏', v: '最高 2 万' },
      { k: '雪崩 / 落石掩埋', v: '最高 5 万' },
      { k: '免赔额', v: '200 元 / 次' },
    ],
    exclude: ['人为遗落', '正常磨损', '二手交易纠纷'],
    hot: false,
  },
  {
    id: 'ins-lead',
    name: '领队责任险',
    insurer: '合作财险 · 责任条款',
    coverAmount: 1000000,
    icon: '责',
    tagline: '199 元 / 次',
    dayRate: 199,
    flat: true,
    minPremium: 199,
    levelCap: 100,
    levelName: '持证领队 / 商业队',
    cover: [
      { k: '第三方人身伤亡责任', v: '100 万' },
      { k: '第三方财产损失', v: '20 万' },
      { k: '法律费用', v: '5 万' },
      { k: '单次活动保期', v: '最长 15 天' },
    ],
    exclude: ['超范围经营', '无证带队', '隐瞒风险告知'],
    hot: false,
  },
]

export const INS_BY_ID = INS_PLANS.reduce((m, p) => ((m[p.id] = p), m), {})

export const INS_FLOW = [
  { t: '填行程', s: '从已有行程或手填日期、路线、人数' },
  { t: '出方案', s: '按强度匹配险种，给出报价与责任清单' },
  { t: '实名投保', s: '被保人信息核验（本 App 内演示流程）' },
  { t: '出电子保单', s: '保单号 + 保障责任 + 救援联动词条' },
]

/** 保费试算：日费率 × 天数 × 人数 × 风险系数 */
export function quote({ planId, days = 2, people = 1, score = 20, value = 0 } = {}) {
  const p = INS_BY_ID[planId] || INS_PLANS[0]
  const d = Math.max(1, Math.min(30, Math.round(days) || 1))
  const n = Math.max(1, Math.min(20, Math.round(people) || 1))

  if (p.flat) {
    const premium = p.minPremium * n
    return {
      plan: p,
      premium,
      unit: p.minPremium,
      days: d,
      people: n,
      risk: 1,
      lines: [
        { k: '单次活动保费', v: `¥${p.minPremium} × ${n} 人` },
        { k: '保期', v: '最长 15 天（一次性）' },
      ],
      warn: '',
    }
  }

  if (p.rateOnValue) {
    const v = Math.max(0, Number(value) || 0)
    const premium = Math.max(p.minPremium, Math.round(v * p.rateOnValue))
    return {
      plan: p,
      premium,
      unit: 0,
      days: d,
      people: n,
      risk: 1,
      lines: [
        { k: '申报价值', v: `¥${v.toLocaleString('zh-CN')}` },
        { k: '费率', v: '1.5%' },
        { k: '保费', v: `¥${premium}（最低 ¥${p.minPremium}）` },
      ],
      warn: v <= 0 ? '填写要保的装备总价值后计算' : '',
    }
  }

  // 风险系数：行程评分越高，保费越高（20 分以下不打折也不加价）
  const risk = +(1 + Math.max(0, score - 20) / 100).toFixed(2)
  const unit = +(p.dayRate * risk).toFixed(1)
  const premium = Math.max(p.minPremium, Math.round(unit * d * n))
  const warn =
    score > p.levelCap
      ? `该行程强度（${score} 分）超出本险种承保范围（≤${p.levelCap} 分），建议升级到「${
          INS_PLANS.find((x) => x.levelCap >= score)?.name || '山地救援费用险'
        }」。`
      : ''
  return {
    plan: p,
    premium,
    unit,
    days: d,
    people: n,
    risk,
    lines: [
      { k: '日费率', v: `¥${p.dayRate}` },
      { k: '风险系数', v: `×${risk}（行程强度 ${score} 分）` },
      { k: '人数 × 天数', v: `${n} 人 × ${d} 天` },
      { k: '合计', v: `¥${premium}` },
    ],
    warn,
  }
}

/** 按行程自动推荐险种组合 */
export function suggestPlans({ score = 0, days = 1, hasGear = false } = {}) {
  const out = []
  if (score >= 55) out.push('ins-rescue')
  if (score >= 30) out.push('ins-high')
  out.push('ins-basic')
  if (hasGear) out.push('ins-gear')
  return [...new Set(out)].map((id) => INS_BY_ID[id]).filter(Boolean)
}
