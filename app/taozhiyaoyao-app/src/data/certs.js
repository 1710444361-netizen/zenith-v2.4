/** 认证培训与资质体系
 *
 *  为什么要有这一块：户外圈最大的信息不对称是「他说他当过领队」。
 *  把资质做成可核验、可公示、还能换权限的东西，它才从一句自我介绍变成硬通货。
 *
 *  设计三件事：
 *   1) 一键预约报名 —— 课程有期次、有地点、有余位，报名生成预约单，进入「我的培训」。
 *   2) 认证成功即公示 —— 拿证后在个人主页、组队卡、成员列表上亮出来，带核验编号。
 *   3) 资质换权限 —— 不同资质对应不同的可带队强度上限（I·T·R 总分），
 *      没资质只能发起低强度自发活动，商业带队必须持证。这才叫硬通货。
 *
 *  数据性质：机构与证书名称对应真实存在的认证体系，期次/价格/余位为演示样例，
 *  页面上明确标注「以官方公告为准」，不做任何官方背书表述。
 */

export const ORGS = [
  { id: 'cmma', name: '中国登山协会', short: '中登协', tag: '国内登山与户外行业主管协会' },
  { id: 'redcross', name: '中国红十字会', short: '红十字', tag: '救护培训' },
  { id: 'aha', name: '美国心脏协会', short: 'AHA', tag: '心肺复苏与急救' },
  { id: 'lnt', name: 'Leave No Trace', short: 'LNT', tag: '无痕山林' },
  { id: 'wmai', name: 'WMAI 国际野外医学', short: 'WMAI', tag: '野外急救' },
]

export const ORG_BY_ID = ORGS.reduce((m, o) => ((m[o.id] = o), m), {})

/** 资质头衔：拿到手之后亮在哪、能干什么 */
export const TITLES = {
  'guide-junior': { name: '初级户外指导员', short: '初级指导员', color: '#1F8A4D', lead: 55, biz: false },
  'guide-mid': { name: '中级户外指导员', short: '中级指导员', color: '#0E5C3A', lead: 70, biz: true },
  'guide-senior': { name: '高级户外指导员', short: '高级指导员', color: '#8B5CF6', lead: 100, biz: true },
  rescue: { name: '山地救援技术员', short: '山地救援', color: '#DC2626', lead: 70, biz: true },
  climbing: { name: '攀岩指导员', short: '攀岩指导员', color: '#2FA8E0', lead: 80, biz: true },
  'firstaid-redcross': { name: '红十字救护员', short: '救护员', color: '#F97316', lead: 35, biz: false },
  'firstaid-aha': { name: 'AHA 急救员', short: 'AHA', color: '#EF4444', lead: 35, biz: false },
  lnt: { name: 'LNT 无痕山林讲师', short: 'LNT 讲师', color: '#65A30D', lead: 50, biz: false },
  wafa: { name: 'WAFA 野外急救员', short: 'WAFA', color: '#0EA5E9', lead: 60, biz: true },
}

/** 无资质时的默认带队上限：只能发起低强度自发约伴 */
export const NO_CERT_LIMIT = { lead: 20, biz: false }

export const COURSES = [
  {
    id: 'cmma-og1',
    org: 'cmma',
    title: '初级户外指导员',
    titleId: 'guide-junior',
    level: '初级',
    hours: 56,
    days: 7,
    fee: 2680,
    glyph: '🏔️',
    desc: '户外行业入门级资质。含绳结与保护站、地形图判读、队伍管理与风险预案、野外急救基础，考核含理论笔试 + 实操 + 带组演练。',
    verify: '中国登山协会官网证书编号可查',
    validYears: 3,
    requires: [],
    sessions: [
      { id: 's1', city: '北京', venue: '怀柔国家登山训练基地', start: '2026-10-12', end: '2026-10-18', seats: 32, left: 6 },
      { id: 's2', city: '成都', venue: '龙泉山户外运动学校', start: '2026-11-02', end: '2026-11-08', seats: 32, left: 11 },
      { id: 's3', city: '昆明', venue: '呈贡高原训练中心', start: '2026-12-07', end: '2026-12-13', seats: 32, left: 24 },
    ],
  },
  {
    id: 'cmma-og2',
    org: 'cmma',
    title: '中级户外指导员',
    titleId: 'guide-mid',
    level: '中级',
    hours: 80,
    days: 10,
    fee: 3980,
    glyph: '🧭',
    desc: '进阶资质。含多日线路规划、高海拔适应与高原病处置、冰雪地形行走、复杂地形救援组织。取证后可承接商业带队。',
    verify: '中国登山协会官网证书编号可查',
    validYears: 3,
    requires: ['guide-junior'],
    sessions: [
      { id: 's1', city: '成都', venue: '四姑娘山实训基地', start: '2026-10-25', end: '2026-11-03', seats: 24, left: 4 },
      { id: 's2', city: '西安', venue: '秦岭圭峰山基地', start: '2027-01-08', end: '2027-01-17', seats: 24, left: 15 },
    ],
  },
  {
    id: 'cmma-og3',
    org: 'cmma',
    title: '高级户外指导员',
    titleId: 'guide-senior',
    level: '高级',
    hours: 120,
    days: 14,
    fee: 6800,
    glyph: '🏅',
    desc: '含技术型线路（岩壁、冰雪、峡谷）带队能力与教学能力，取证后可担任培训班助教与考核组成员。',
    verify: '中国登山协会官网证书编号可查',
    validYears: 3,
    requires: ['guide-mid'],
    sessions: [
      { id: 's1', city: '北京', venue: '怀柔国家登山训练基地', start: '2027-03-15', end: '2027-03-28', seats: 18, left: 9 },
    ],
  },
  {
    id: 'cmma-rescue',
    org: 'cmma',
    title: '山地救援技术（初级）',
    titleId: 'rescue',
    level: '专项',
    hours: 48,
    days: 6,
    fee: 3200,
    glyph: '🚑',
    desc: '担架转运、绳索提吊、伤员固定与后送决策。救援队与领队的硬门槛，也是本平台一键救援的现场配合资质。',
    verify: '中国登山协会官网证书编号可查',
    validYears: 3,
    requires: [],
    sessions: [
      { id: 's1', city: '重庆', venue: '武隆山地救援实训场', start: '2026-10-18', end: '2026-10-23', seats: 28, left: 8 },
      { id: 's2', city: '杭州', venue: '临安天目山基地', start: '2026-11-15', end: '2026-11-20', seats: 28, left: 19 },
    ],
  },
  {
    id: 'cmma-climb',
    org: 'cmma',
    title: '攀岩指导员',
    titleId: 'climbing',
    level: '专项',
    hours: 40,
    days: 5,
    fee: 2980,
    glyph: '🧗',
    desc: '人工岩壁与天然岩壁保护技术、顶绳与先锋保护、教学组织与风险管控。岩馆执教与攀岩带队通用。',
    verify: '中国登山协会官网证书编号可查',
    validYears: 3,
    requires: [],
    sessions: [
      { id: 's1', city: '上海', venue: '攀岩工厂（浦东）', start: '2026-10-10', end: '2026-10-14', seats: 20, left: 3 },
      { id: 's2', city: '广州', venue: '大学城攀岩场', start: '2026-11-21', end: '2026-11-25', seats: 20, left: 12 },
    ],
  },
  {
    id: 'rc-fa',
    org: 'redcross',
    title: '红十字救护员证',
    titleId: 'firstaid-redcross',
    level: '急救',
    hours: 16,
    days: 2,
    fee: 380,
    glyph: '⛑️',
    desc: 'CPR、AED 使用、创伤四项技术、常见急症处置。绝大多数户外约伴的最低急救门槛，两天可取。',
    verify: '中国红十字会救护培训系统可查',
    validYears: 3,
    requires: [],
    sessions: [
      { id: 's1', city: '杭州', venue: '市红十字会培训中心', start: '2026-10-05', end: '2026-10-06', seats: 40, left: 17 },
      { id: 's2', city: '成都', venue: '青羊区培训点', start: '2026-10-19', end: '2026-10-20', seats: 40, left: 26 },
      { id: 's3', city: '深圳', venue: '福田区培训点', start: '2026-11-09', end: '2026-11-10', seats: 40, left: 31 },
    ],
  },
  {
    id: 'aha-hs',
    org: 'aha',
    title: 'AHA Heartsaver 急救',
    titleId: 'firstaid-aha',
    level: '急救',
    hours: 8,
    days: 1,
    fee: 680,
    glyph: '❤️',
    desc: '成人/儿童 CPR + AED + 窒息解除，国际通用，出境徒步与境外线路认可度高。',
    verify: 'AHA 全球证书库可查',
    validYears: 2,
    requires: [],
    sessions: [
      { id: 's1', city: '北京', venue: '朝阳急救培训中心', start: '2026-10-08', end: '2026-10-08', seats: 24, left: 9 },
      { id: 's2', city: '上海', venue: '徐汇培训点', start: '2026-10-26', end: '2026-10-26', seats: 24, left: 14 },
    ],
  },
  {
    id: 'lnt-trainer',
    org: 'lnt',
    title: 'LNT 无痕山林讲师',
    titleId: 'lnt',
    level: '专项',
    hours: 24,
    days: 3,
    fee: 1580,
    glyph: '🌿',
    desc: '七项原则的实地教学法、营地选址与废弃物管理、生态敏感期规避。做环保领队与亲子自然教育的加分项。',
    verify: 'LNT 中心讲师名册可查',
    validYears: 2,
    requires: [],
    sessions: [
      { id: 's1', city: '昆明', venue: '滇池湿地实训点', start: '2026-10-30', end: '2026-11-01', seats: 22, left: 7 },
      { id: 's2', city: '南京', venue: '紫金山国家森林公园', start: '2026-11-27', end: '2026-11-29', seats: 22, left: 15 },
    ],
  },
  {
    id: 'wmai-wafa',
    org: 'wmai',
    title: 'WAFA 野外高级急救',
    titleId: 'wafa',
    level: '急救',
    hours: 40,
    days: 5,
    fee: 4200,
    glyph: '🩺',
    desc: '远离医院的场景化处置：创伤评估、脊柱判断、高低温急症、长时间伤员看护与后送决策。远征与高海拔线路最认的一张。',
    verify: 'WMAI 国际证书编号可查',
    validYears: 3,
    requires: [],
    sessions: [
      { id: 's1', city: '成都', venue: '都江堰实训基地', start: '2026-11-11', end: '2026-11-15', seats: 20, left: 5 },
      { id: 's2', city: '大理', venue: '苍山户外中心', start: '2026-12-16', end: '2026-12-20', seats: 20, left: 12 },
    ],
  },
]

export const COURSE_BY_ID = COURSES.reduce((m, c) => ((m[c.id] = c), m), {})

/** 已有资质也能认证：手上有证就登记核验，不必重考 */
export function titleOf(id) {
  return TITLES[id] || null
}

/** 一组资质 → 可带队上限（取最强的一张） */
export function leadLimitOf(certIds = []) {
  let limit = NO_CERT_LIMIT.lead
  let biz = NO_CERT_LIMIT.biz
  ;(certIds || []).forEach((id) => {
    const t = TITLES[id]
    if (!t) return
    if (t.lead > limit) limit = t.lead
    if (t.biz) biz = true
  })
  return { lead: limit, biz }
}

/** 我的一组资质里最强的头衔（用于卡片徽章） */
export function topTitleOf(certIds = []) {
  let top = null
  ;(certIds || []).forEach((id) => {
    const t = TITLES[id]
    if (!t) return
    if (!top || t.lead > top.lead) top = { id, ...t }
  })
  return top
}
