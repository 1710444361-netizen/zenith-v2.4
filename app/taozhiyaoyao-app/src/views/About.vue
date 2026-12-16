<template>
  <div class="page">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">关于</div>
    </div>

    <div class="card logo-card">
      <img src="/brand/logo-256.png" alt="逃之幺幺" class="brand-logo" />
      <div class="brand-name">逃之幺幺</div>
      <div class="brand-sub">户外运动全流程量化管理与安全保障平台</div>
    </div>

    <template v-for="sec in sections" :key="sec.id">
      <div class="section-title">{{ sec.title }}</div>
      <div class="card">
        <div v-for="b in sec.blocks" :key="b.h" class="blk">
          <div class="block-h">{{ b.h }}</div>
          <div class="block-p">{{ b.p }}</div>
        </div>
      </div>
    </template>

    <div class="pauth-link" @click="goPrivacy">查看《用户隐私保护指引》 ›</div>

    <div class="muted center version">逃之幺幺 · 版本 1.0.0</div>
    <div class="foot-blank"></div>
  </div>
</template>

<script setup>
/**
 * pages/about —— 微信版「隐私政策 · 用户协议 · 免责声明」页 1:1 迁移
 * ------------------------------------------------------------------
 * 三大板块（隐私政策 10 条 / 用户协议 3 条 / 免责声明 4 条）逐字保留。
 *
 * 唯一的内容适配（原文写的是小程序形态，直接照搬会与事实不符）：
 *   · 「本小程序」→「本应用」；「在微信中删除本小程序」→「卸载本应用」
 *   · 云同步一节按 App 端真实形态改写：App 为纯本地实现、不开启云同步，
 *     与「我的」页删掉云同步区块的决定保持一致（有功能就写，没有就不写）。
 *   · 移除「微信运动 / 微信云开发 / 微信内反馈渠道」等平台专属表述。
 */
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'

const router = useRouter()
const back = () => safeBack('/toolbox')
const goPrivacy = () => router.push('/privacy-auth')

const sections = [
  {
    id: 'privacy',
    title: '隐私政策',
    blocks: [
      { h: '一、我们收集的信息', p: '仅两类：① 你注册时主动填写的内容——账号、密码、昵称、所在城市；② 你使用过程中创建的内容——装备清单、行囊分区、队伍与行程记录，以及你主动上传的头像、出行凭证等图片。除此之外不再索取任何信息。' },
      { h: '二、账号与密码', p: '账号密码仅保存在你的本机设备中，用于本机登录校验，不上传服务器、不上云、不向任何第三方提供，我们也没有能力查看或找回。请自行妥善保管。' },
      { h: '三、相册与剪贴板的用途', p: '相册：只有当你主动点击「上传头像 / 上传凭证 / 上传轨迹图」时，才会向系统申请读取相册，一次只取你选中的那张图，不会扫描相册里的其他内容。选好的图片会另存到本应用的私有目录，用于下次打开仍能显示；清除应用数据或卸载本应用即随之消失。剪贴板：仅在你主动点击「复制邀请码」「复制备份」时写入一次，方便你粘贴给同伴或存进备忘录；仅在你主动点击「粘贴」时读取一次。我们不在后台静默读写剪贴板，也不保存剪贴板内容。' },
      { h: '四、明确不采集的内容', p: '本应用不获取你的地理位置、手机号、通讯录、身份证号、运动手环等穿戴设备数据，也不使用人脸识别。以上能力本应用一概没有申请。' },
      { h: '五、数据存放位置', p: '本应用为纯本地实现：账号、装备清单、行囊分区、行程与训练记录、身体状况记录全部存放在你的本机设备中，不上传任何服务器，也不做跨设备同步。换设备请使用「我的 → 数据 → 导出备份 / 从备份恢复」自行迁移（备份文件由你本人保管与传递）。卸载本应用或清除应用数据将一并删除全部本地数据与本机缓存的图片。' },
      { h: '六、第三方共享与广告', p: '我们不与任何第三方共享你的个人信息，也不出售任何数据。应用内不含第三方统计、广告推送或其他商业 SDK。' },
      { h: '七、内容过滤', p: '为避免出现违规内容，队伍名称、集合地点、行程描述等文本在本机会先经过一层违规词过滤，命中后不予保存。所有文本均由你本人创建，我们不对其做人工审查，也不用于任何自动化分析。' },
      { h: '八、查看、修改与删除', p: '你可以随时在「我的」中修改昵称、头像等个人资料；删除方式有两种——使用「我的 → 数据 → 装载示例 / 重置」清空本机记录，或直接卸载本应用（将一并清除全部本地数据与本机缓存的图片）。' },
      { h: '九、未成年人保护', p: '本应用面向成年户外运动爱好者，不面向未满 18 周岁的未成年人提供组队服务。如你未满 18 周岁，请在监护人陪同下仅使用其中的工具类功能。' },
      { h: '十、政策更新与联系', p: '本政策随版本更新时会同步调整并在本页面公示。当前版本暂未开通在线客服入口，如有疑问可通过应用商店的反馈渠道留下你的问题。' },
    ],
  },
  {
    id: 'agreement',
    title: '用户协议',
    blocks: [
      { h: '账号规范', p: '请使用真实、文明的昵称，不得冒用他人身份。账号仅限本人使用，请妥善保管登录凭据。' },
      { h: '内容规范', p: '发布招募、留言、私聊等内容须遵守法律法规，不得发布违法违规、色情暴力、赌博诈骗、传销等信息，不得发布站外导流（如外部群号、二维码、转账信息）或商业广告。' },
      { h: '组队行为规范', p: '请诚实填写个人经验与资质，不虚报能力。尊重领队与队友，按时集合、守约出行。不得利用组队进行任何违法或侵害他人权益的活动。' },
    ],
  },
  {
    id: 'disclaimer',
    title: '免责声明',
    blocks: [
      { h: '户外运动风险', p: '户外运动（徒步、攀岩、高山攀登、骑行、滑雪、潜水、越野跑等）具有固有的自然风险与人身安全风险，可能因天气、地形、体能、装备等因素导致意外伤害。参与者须自行评估风险、量力而行。' },
      { h: 'AA 制非商业行为', p: '本应用仅提供信息发布与组队撮合，队伍中的「预估费用」仅为出行成本参考，应用不收取任何费用、不组织营利性活动、不承担商业带队责任。' },
      { h: '高危运动特别提示', p: '攀岩、高山攀登、滑雪、潜水、摩旅等属高风险运动，请确认你具备相应经验与资质（如潜水证书、攀岩保护能力），配备合格装备，并强烈建议自行购买相应的户外运动保险。' },
      { h: '责任边界', p: '本应用为队友间自主组队提供便利，队员之间基于自愿原则结伴出行，相关人身与财产安全责任由参与者自行承担。出行前请务必了解路线风险、做好应急预案。' },
    ],
  },
]
</script>

<style scoped>
.logo-card { text-align: center; padding: 22px 16px; }
.brand-logo {
  width: 88px; height: 88px; border-radius: 18px;
  margin: 0 auto 8px; display: block;
}
.brand-name { font-size: 20px; font-weight: 800; color: var(--txt-1); }
.brand-sub { font-size: 12.5px; color: var(--txt-3); margin-top: 5px; line-height: 1.6; }

.section-title {
  font-size: 15px; font-weight: 700; color: var(--txt-1);
  margin: 18px 2px 10px;
}
.blk { padding: 10px 0; border-bottom: 1px solid var(--line); }
.blk:first-child { padding-top: 0; }
.blk:last-child { border-bottom: 0; padding-bottom: 0; }
.block-h { font-size: 13.5px; font-weight: 600; color: var(--txt-1); }
.block-p {
  font-size: 12.5px; line-height: 1.78; color: var(--txt-2);
  margin-top: 6px; text-align: justify;
}
.version { font-size: 12px; color: var(--txt-3); text-align: center; margin: 18px 0 0; }
.pauth-link {
  margin-top: 16px; text-align: center; font-size: 12.5px;
  color: var(--accent); font-weight: 600;
}
.foot-blank { height: 18px; }
</style>
