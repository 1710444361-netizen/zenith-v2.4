/* 装备教学数据 —— App 侧扩展（不改小程序 handbook 源）
 * 条目结构与 handbook.js 完全一致，页面上与 gear 分类条目合并展示。
 * sport 字段用于二级分组：basic 基础 / trad 传统攀 / sport 运动攀 / aid 器械攀 / ice 攀冰 / alpine 高山结组
 */
export const GEAR_SPORTS = [
  { key: 'basic', name: '基础通用' },
  { key: 'trad', name: '传统攀' },
  { key: 'sport', name: '运动攀' },
  { key: 'aid', name: '器械攀' },
  { key: 'ice', name: '攀冰' },
  { key: 'alpine', name: '高山结组' },
]

/* 条目主图：优先 public/gear 下的实拍照片（维基共享资源，授权见 src/data/photo-credits.js）；
   本文件 17 个装备条目均已配照片，线稿仅作缺图兜底。 */
const G = (k) => (PHOTO.has(k) ? `/gear/${k}.jpg` : `/kb/${k}.svg`)
const PHOTO = new Set([
  'gear-aid-ladder',
  'gear-alpine-arrest',
  'gear-alpine-coil',
  'gear-alpine-glacier',
  'gear-alpine-rappel',
  'gear-alpine-rope',
  'gear-alpine-snow-anchor',
  'gear-ascender',
  'gear-grigri',
  'gear-ice-anchor',
  'gear-ice-screw',
  'gear-ice-vthread',
  'gear-quickdraw',
  'gear-trad-anchor',
  'gear-trad-cam',
  'gear-trad-nut',
  'gear-trad-sling',
])

export const GEAR_COURSE = [
  /* ============ 传统攀 ============ */
  {
    key: 'gear-trad-cam', cat: 'gear', sport: 'trad', name: '机械塞（Cam）',
    color: '#FFB020', image: G('gear-trad-cam'),
    tags: ['机械塞', 'Cam', 'Friends', '传统攀', '保护点'],
    brief: '可变直径的主动保护装置：拉动机械塞扳机使凸轮张开，塞入岩缝后受力时凸轮外撑锁死。传统攀的核心装备。',
    sections: [
      { title: '放置步骤', type: 'steps', items: [
        '目测岩缝宽度，选一半径范围匹配的机械塞（每个塞标有适用范围）',
        '扣住扳机收缩凸轮，塞入岩缝至凸轮两侧都接触岩壁',
        '松开扳机让凸轮回弹撑紧，抽拉测试：四个凸轮至少三个贴实岩壁',
        '连接扁带，方向与预计受力方向一致，轻拉确认不翻转',
      ] },
      { title: '检查', type: 'warn', items: [
        '凸轮未贴实（晃动 / 翻转）= 无效保护点，受力可能拔出',
        '避免放在喇叭口张开的缝里——受力方向会把塞往外拉',
        '软岩、冰蚀缝、湿缝可靠性大打折扣，宁可多放一个',
      ] },
    ],
    related: ['gear-trad-nut', 'gear-trad-anchor', 'gear-harness'],
  },
  {
    key: 'gear-trad-nut', cat: 'gear', sport: 'trad', name: '岩石塞（Nut）',
    color: '#FFB020', image: G('gear-trad-nut'),
    tags: ['岩石塞', 'Nut', '螺母塞', '被动保护', '传统攀'],
    brief: '无活动部件的被动保护：楔形金属块卡进岩缝缩口处，靠受力方向的楔紧作用固定。轻、便宜、不依赖机械结构。',
    sections: [
      { title: '放置步骤', type: 'steps', items: [
        '找缝宽变化的缩口（缝由宽变窄处），这是楔紧的关键',
        '选尺寸匹配的塞，塞入后向下、向缝内侧方向顶到位',
        '轻抖测试：塞不晃、不脱出；沿受力方向预拉一次',
        '连接扁带并整理走向，避免受力时被缝缘割伤或翻转',
      ] },
      { title: '检查', type: 'warn', items: [
        '放在扩张缝（缝口张开）等于没放，受力会顺着缝拔出',
        '受力方向必须指向缩口，横向受力会翻转失效',
        '同一处塞两个不同尺寸、受力方向互补，可靠性更高',
      ] },
    ],
    related: ['gear-trad-cam', 'gear-trad-anchor'],
  },
  {
    key: 'gear-trad-sling', cat: 'gear', sport: 'trad', name: '扁带（Sling）',
    color: '#FFB020', image: G('gear-trad-sling'),
    tags: ['扁带', 'Sling', '延长', '保护点', '树保护'],
    brief: '环形织带，用于延长保护点、绕树 / 岩柱建立保护站、搭建均衡。120cm 与 240cm 各带几条。',
    sections: [
      { title: '使用要点', type: 'steps', items: [
        '绕树 / 岩柱：用环穿过后收短，树径大于 20cm 才可靠',
        '延长保护点：把扁带一端套入塞 / 凸轮，另一端收进主锁',
        '角度控制：两个保护点扁带夹角 ≤60°，夹角越大分力越大',
      ] },
      { title: '检查', type: 'warn', items: [
        '磨损、起毛、白芯的扁带立即退役，尼龙怕紫外线与酸',
        '受力方向上扁带不能横跨锋利岩缘，必须加护垫或换路线',
        'Dyneema 扁带打结强度下降明显，尽量用缝制环而非打结',
      ] },
    ],
    related: ['gear-trad-anchor', 'gear-rope'],
  },
  {
    key: 'gear-trad-anchor', cat: 'gear', sport: 'trad', name: '传统保护站',
    color: '#FFB020', image: G('gear-trad-anchor'),
    tags: ['保护站', 'Anchor', '均衡', 'EAM', '三点站'],
    brief: '多个保护点用绳 / 扁带连成的主锚点。核心原则：冗余（≥2 点）、均衡受力、方向正确、绳不脱落。',
    sections: [
      { title: '搭建步骤', type: 'steps', items: [
        '放置 2~3 个独立可靠的保护点，方向都朝向受力方向',
        '用长绳或扁带连接各点：优先「绳测均衡」（动态均衡，任一点失效可自动转移）',
        '主受力点打结（如 8 字结 / 反手结），只留一个主锁挂点',
        '主锁锁门反向、大开口朝外，挂绳后做整体拉拽测试',
        '设置副受力方向（上拉 / 横拉）的第二个挂点，防意外方向受力',
      ] },
      { title: '检查', type: 'warn', items: [
        '任何单点失效都可能导致整体失效 = 站不合格，重新搭',
        '夹角过大（>90°）每点分力超过总载荷，禁止',
        '保护站下方是坠落区——搭站时确保自身先有保护',
      ] },
    ],
    related: ['gear-trad-cam', 'gear-trad-nut', 'gear-belay'],
  },

  /* ============ 运动攀 ============ */
  {
    key: 'gear-quickdraw', cat: 'gear', sport: 'sport', name: '快挂（Quickdraw）',
    color: '#FFB020', image: G('gear-quickdraw'),
    tags: ['快挂', 'Quickdraw', '挂片', '运动攀', '背扣'],
    brief: '两条丝门锁用扁带连成的连接件，把绳挂进岩壁挂片。直门端挂挂片，弯门端挂绳——方向错了会脱绳。',
    sections: [
      { title: '使用步骤', type: 'steps', items: [
        '直门端扣入挂片（Bolt Hanger），锁门朝下、开口背离行进方向',
        '弯门端挂绳：绳必须从保护者一侧穿出、朝攀爬方向进绳',
        '检查无「背扣」（rope 被锁门压住的错误交叉）再继续攀',
        '横移段快挂长扁带款，减少绳的磨阻与甩出风险',
      ] },
      { title: '检查', type: 'warn', items: [
        '背扣（Zipper / Back-clip）受力瞬间会把绳从锁里顶出 = 冲坠直接脱保',
        '锁门不能朝岩面，岩石磕碰可能撞开锁门',
        '落地 / 大冲坠过的快挂（尤其扁带）需检查更换',
      ] },
    ],
    related: ['gear-belay', 'gear-climb'],
  },
  {
    key: 'gear-grigri', cat: 'gear', sport: 'sport', name: 'GRIGRI 保护器',
    color: '#FFB020', image: G('gear-grigri'),
    tags: ['GRIGRI', '保护器', '自锁', '运动攀', '下降'],
    brief: '带凸轮自锁机构的保护器：冲坠时凸轮挤压绳自动制动，常用于运动攀顶绳 / 先锋保护。仍是主动装置，制动端手不离绳。',
    sections: [
      { title: '使用步骤', type: 'steps', items: [
        '绳按图示方向穿入（画有「攀爬端 / 制动端」标记），扣进主锁并反锁',
        '制动端手始终握绳，另一手控制释放杆（手柄）',
        '给绳：握住制动端把释放杆轻抬起同时送绳——幅度小、即松即回',
        '冲坠时什么都不用做，凸轮自动锁；接住后慢慢给绳',
        '下降放绳：轻抬手柄 + 制动端控制速度，手柄抬得越多放得越快',
      ] },
      { title: '检查', type: 'warn', items: [
        '手柄抬过头 = 完全失去制动，是 GRIGRI 事故的第一原因',
        '细绳（<9.4mm）与湿绳制动性能下降，先在顶绳上试',
        '只适用于单绳，双绳操作禁止',
      ] },
    ],
    related: ['gear-belay', 'gear-quickdraw'],
  },

  /* ============ 器械攀 ============ */
  {
    key: 'gear-ascender', cat: 'gear', sport: 'aid', name: '上升器（Ascender）',
    color: '#FFB020', image: G('gear-ascender'),
    tags: ['上升器', 'Ascender', 'Jumar', '器械攀', '沿绳上升'],
    brief: '单向咬绳的机械装置，沿单绳上升的核心装备。器械攀与救援都靠它，通常成对使用（手升 + 胸升）。',
    sections: [
      { title: '上升步骤', type: 'steps', items: [
        '手升扣在主绳（受力方向朝上），连接牛尾与脚环',
        '站起：脚环承重，手升沿绳上推 30~50cm',
        '坐回：体重转到手升，把下方胸升 / 抓结沿绳上推跟上',
        '交替重复，保持一个装置永远咬住绳（两装置不同时脱绳）',
      ] },
      { title: '检查', type: 'warn', items: [
        '过绳结 / 挂片时先挂上方备份抓结，再过结——顺序不能反',
        '上升器装反 = 滑绳，每次安装后向下拽测试咬绳',
        '冰绳 / 泥绳咬合力差，备份抓结必须有',
      ] },
    ],
    related: ['gear-belay', 'knot-prusik'],
  },
  {
    key: 'gear-aid-ladder', cat: 'gear', sport: 'aid', name: '器械梯（Aider）',
    color: '#FFB020', image: G('gear-aid-ladder'),
    tags: ['器械梯', 'Aider', 'Etrier', '器械攀', '天梯'],
    brief: '多级绳梯，器械攀（Aid）中踩踏上升；大岩壁与离线清洗也用。配合 Fifi 钩挂承重。',
    sections: [
      { title: '使用步骤', type: 'steps', items: [
        '梯顶扣入刚放置的 protection（塞 / 凸轮 / 钩）',
        'Fifi 钩挂到保护站顶部先承重，腾出手放置下一件',
        '踩最低级先试受力，逐级上踩，动作小步慢上',
        '到位后 Fifi 钩转移承重，收梯子跟上来',
      ] },
      { title: '检查', type: 'warn', items: [
        '新放的器械件必须先「软测试」再全力踩——假放置器械攀会直接脱落',
        '梯级承重有限，禁止跳跃式猛踩',
      ] },
    ],
    related: ['gear-ascender', 'gear-trad-cam'],
  },

  /* ============ 攀冰 ============ */
  {
    key: 'gear-ice-screw', cat: 'gear', sport: 'ice', name: '冰锥（Ice Screw）',
    color: '#FFB020', image: G('gear-ice-screw'),
    tags: ['冰锥', 'Ice Screw', '攀冰', '保护点', '冰洞'],
    brief: '空心管螺纹结构，旋入质量良好的冰面形成保护点。冰况决定一切：好冰 > 15cm、无气泡夹层的冰锥才可靠。',
    sections: [
      { title: '旋入步骤', type: 'steps', items: [
        '清掉表面碎冰与脆壳，选均质、致密的冰面（敲击声清脆）',
        '起齿：锥尖斜压进冰面转半圈咬住，再摆正轴线',
        '匀速旋入，保持与受力方向相反的夹角（略朝下拉 / 朝上倾 10~15°）',
        '完全旋入（锥筒没入冰面），挂扁带并预拉测试',
      ] },
      { title: '检查', type: 'warn', items: [
        '水冰（Blue ice）最好；白冰 / 泡冰 / 低温脆冰强度骤降，加长锥深',
        '旋入时阻力骤减 = 后面是空腔或气泡，退出换位置',
        '阳光直射的冰面下午强度下降，早上打的锥傍晚要复查',
      ] },
    ],
    related: ['gear-crampon', 'gear-axe', 'gear-ice-vthread'],
  },
  {
    key: 'gear-ice-vthread', cat: 'gear', sport: 'ice', name: '冰洞（V-thread）',
    color: '#FFB020', image: G('gear-ice-vthread'),
    tags: ['冰洞', 'V-thread', 'Abalakov', '下降', '冰上保护站'],
    brief: '用细杆在冰里钻两个斜孔使其交汇成 V 形，穿入辅绳即成保护 / 下降站。不留下装备，多段冰线下降的标配。',
    sections: [
      { title: '制作步骤', type: 'steps', items: [
        '选厚实均质冰面（>25cm），两孔入冰点相距 10~15cm',
        '两孔以约 60° 夹角朝同一交汇点钻，贯通确认（碎冰从对面喷出）',
        '穿引器把 6~7mm 辅绳穿过 V 孔，打平结 / 渔人结成环',
        '预拉测试：全力拉一次不松动、不切割冰面',
      ] },
      { title: '检查', type: 'warn', items: [
        '冰厚不足 20cm、日落后的再冻结冰面不可用',
        '绳环是唯一承重件——必须用辅绳而非扁带直穿（扁带难抽换）',
      ] },
    ],
    related: ['gear-ice-screw', 'gear-alpine-rappel'],
  },
  {
    key: 'gear-ice-anchor', cat: 'gear', sport: 'ice', name: '冰上保护站',
    color: '#FFB020', image: G('gear-ice-anchor'),
    tags: ['冰上保护站', '攀冰', '双锥站', 'V-thread'],
    brief: '两颗冰锥（或冰锥 + V-thread）做均衡站。冰面点可靠性个体差异大，冗余比岩石站更重要。',
    sections: [
      { title: '搭建步骤', type: 'steps', items: [
        '两锥水平间距 ≥50cm，位置分别独立评估冰况',
        '两锥受力角度略朝下（10~15°），旋入至筒身没入',
        '扁带 / 长绳做均衡连接，主点打结只留一个主锁',
        '加一个 V-thread 作第三点备份（可稍偏离受力方向）',
      ] },
      { title: '检查', type: 'warn', items: [
        '锥与锥之间冰面有裂纹贯通 = 两点同时失效风险，重选位置',
        '禁止把两锥挂在同一片冰柱 / 冰挂上',
      ] },
    ],
    related: ['gear-ice-screw', 'gear-ice-vthread', 'gear-trad-anchor'],
  },

  /* ============ 高山结组 ============ */
  {
    key: 'gear-alpine-rope', cat: 'gear', sport: 'alpine', name: '结组绳连接',
    color: '#FFB020', image: G('gear-alpine-rope'),
    tags: ['结组', '结组绳', '八字结', '蝴蝶结', '高山'],
    brief: '冰川 与刃脊行进的绳队连接：首位反穿八字，队中蝴蝶结挂牛尾，间距 8~12m，绳尾收短背起。',
    sections: [
      { title: '连接步骤', type: 'steps', items: [
        '首位：绳端反穿八字结连接安全带（同攀岩直连方式）',
        '队中：在对应位置打蝴蝶结做出绳环，用主锁 + 牛尾连到安全带',
        '间距按地形定：冰川 10~12m，刃脊可短至 6~8m',
        '末位反穿八字连接，多余绳收短背在包上（或盘绳挂包）',
        '彼此互检每个结 + 锁门反锁，出发前完成',
      ] },
      { title: '检查', type: 'warn', items: [
        '冰川上绳必须绷紧（微张力）——松绳会在坠入冰裂缝时加倍下坠距离',
        '刃脊上绳要略松并贴地面，便于滑坠时抓住',
        '三人以上必须会「制动解脱」：被拖住的人能快速固定绳并脱身',
      ] },
    ],
    related: ['knot-fig8-follow', 'knot-butterfly', 'gear-alpine-glacier'],
  },
  {
    key: 'gear-alpine-glacier', cat: 'gear', sport: 'alpine', name: '冰川行进',
    color: '#FFB020', image: G('gear-alpine-glacier'),
    tags: ['冰川', '冰裂缝', '结组', '探杆', ' crampon'],
    brief: '冰川的杀手是暗裂缝。结组、探杆、间距、速度构成完整防护链，任何一环缺失都可能致命。',
    sections: [
      { title: '行进要点', type: 'steps', items: [
        '全程结组、绳保持微张力，禁止任何时刻脱绳自由走动',
        '领队持探杆（或冰镐柄）在可疑区域逐点前探',
        '踩前人脚印可降低风险，但绝不盲从——脚印旁可能就是裂缝边缘',
        '雪桥通过：逐人过、杖先探、快速通过不停留',
      ] },
      { title: '坠入裂缝', type: 'warn', items: [
        '结组立即全体趴低制动（自我 arrest），同时大声喊「固定！」',
        '固定绳后：用普鲁士 / 上升器建立 3:1 滑轮系统施救',
        '救援前先确认裂缝深度与被救者状态，盲目拖拽可能二次伤害',
      ] },
    ],
    related: ['gear-alpine-rope', 'gear-alpine-arrest', 'knot-prusik'],
  },
  {
    key: 'gear-alpine-arrest', cat: 'gear', sport: 'alpine', name: '滑坠制动（Ice Axe Arrest）',
    color: '#FFB020', image: G('gear-alpine-arrest'),
    tags: ['滑坠制动', '冰镐自救', 'Self Arrest', '雪坡', '高山'],
    brief: '硬雪坡上滑坠后的最后防线：用冰镐鹤嘴切入雪面，配合身体姿态把动势止住。必须练习到肌肉记忆。',
    sections: [
      { title: '动作步骤', type: 'steps', items: [
        '立刻转成俯卧，头朝下坡、镐在山上侧手（安全面朝上）',
        '镐柄斜过胸口，一只手压柄头贴肩，另一只手握镐颈',
        '鹤嘴压入雪面，肘部 / 肩部 / 膝盖同时下压增加接触面',
        '蹬鞋尖（冰爪），重心往镐上压，逐渐把速度吃掉',
        '速度停稳后先自我确认状态，再检查绳队与装备',
      ] },
      { title: '检查', type: 'warn', items: [
        '冰爪朝上翻滚时先把脚抬离雪面——冰爪挂雪会翻滚加重伤害',
        '制动成功 ≠ 安全：硬冰面上制动几乎无效，预防大于补救',
        '每个雪季开季前都要在安全坡练 3~5 次（含仰姿 / 倒姿转体）',
      ] },
    ],
    related: ['gear-axe', 'gear-alpine-glacier'],
  },
  {
    key: 'gear-alpine-snow-anchor', cat: 'gear', sport: 'alpine', name: '雪锥 / 雪锚',
    color: '#FFB020', image: G('gear-alpine-snow-anchor'),
    tags: ['雪锥', '雪锚', 'Deadman', '雪地保护站', '高山'],
    brief: '雪地保护点的三种形态：垂直埋雪锥（Picket）、斜埋雪锥（45° 受力最优）、水平埋雪锚（Deadman）。',
    sections: [
      { title: '埋设步骤', type: 'steps', items: [
        '挖小坑测试雪层：坚实、无空洞、无层间弱面才可设站',
        '雪锥与受力方向呈 40~45° 斜埋，深度埋入 2/3 以上',
        '雪锚（Deadman）：扁带系在锚中部，水平埋入并压实雪面',
        '踩实周围雪面（增加雪的被动抗剪），轻拉测试再全拉',
      ] },
      { title: '检查', type: 'warn', items: [
        '粉雪 / 新雪 24h 内可靠性极差，改用冰锥或岩石点',
        '受力方向改变（风向变化 / 撤退路线不同）= 重埋，雪锚方向单一',
        '回暖的雪面下午变软，上午的站下午复查后再用',
      ] },
    ],
    related: ['gear-alpine-rappel', 'gear-trad-anchor'],
  },
  {
    key: 'gear-alpine-rappel', cat: 'gear', sport: 'alpine', name: '多段下降',
    color: '#FFB020', image: G('gear-alpine-rappel'),
    tags: ['多段下降', 'Rappel', '撤退', '备份抓结', '第三只手'],
    brief: '撤退的核心技术，也是高山事故高发环节。每一段下降都要过四道检查：站、绳、备份、终点。',
    sections: [
      { title: '操作步骤', type: 'steps', items: [
        '确认保护站合格（冗余 + 副方向），双绳中点过环（或单绳 + 环回）',
        '拉绳测试能顺滑抽动——确认下降端没有绕石、卡缝',
        '两绳结（双渔人 / EDK）靠紧锚点，绳尾各留 ≥30cm + 打防脱结',
        '装下降器 + 备份抓结（第三只手）挂在下方主绳',
        '同点双绳尾对齐收好，下方人先降并目视终点',
      ] },
      { title: '检查', type: 'warn', items: [
        '绳尾够不够长看不见 = 不降。盲降是高山死亡第一原因',
        '备份抓结过长会顶住下降器失效——调短到够不着嘴的位置',
        '降完抽绳前喊话确认下方无人，绳脱卡后再收',
      ] },
    ],
    related: ['gear-alpine-snow-anchor', 'gear-ice-vthread', 'knot-edk'],
  },
  {
    key: 'gear-alpine-coil', cat: 'gear', sport: 'alpine', name: '背绳（Coil）',
    color: '#FFB020', image: G('gear-alpine-coil'),
    tags: ['背绳', '盘绳', 'Coil', '高山', '携带'],
    brief: '徒步段把绳子盘成圈背在肩上。盘得好坏直接影响舒适度和放绳速度——高山每天都在用。',
    sections: [
      { title: '盘绳步骤', type: 'steps', items: [
        '从一端开始，双臂展绳往肩上盘，每圈长度一致（肩颈绕圈法）',
        '盘到剩 2~3m 时改用绳尾在圈上部绕 3~4 圈收束',
        '绳尾穿过顶圈拉紧成背带，套双肩背在包外',
        '到位放绳：套肩拉环即整串散开，理顺即可连结组',
      ] },
      { title: '检查', type: 'warn', items: [
        '圈数不齐会在行进中不断松圈，摔倒时容易被圈绊住',
        '湿绳 / 冰绳先理顺冻结段再盘，硬折会伤绳芯',
      ] },
    ],
    related: ['gear-alpine-rope', 'gear-rope'],
  },
]

export default GEAR_COURSE
