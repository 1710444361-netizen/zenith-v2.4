<template>
  <div class="page">
    <div class="pghd">
      <div class="pgb" @click="onDisagree">‹ 返回</div>
      <div class="pgt">隐私授权</div>
    </div>

    <div class="pa-card card">
      <div class="pa-title">用户隐私保护指引</div>

      <div class="pa-lead">
        在使用「上传头像 / 出行凭证 / 轨迹截图」等涉及图片的功能前，需要你先确认下面的说明。其余功能不受影响，可以不授权继续使用。
      </div>

      <div class="pa-list">
        <div class="pa-li">
          <span class="pa-dot">·</span>
          <span class="pa-txt"><span class="pa-k">相册（读取）</span>：仅在你主动点击「上传」时才调用，一次只拿到你选中的那张图，不会扫描或读取相册里的其他内容。</span>
        </div>
        <div class="pa-li">
          <span class="pa-dot">·</span>
          <span class="pa-txt"><span class="pa-k">设备存储（写入）</span>：把选好的图片存到本应用的私有目录，用于下次打开还能看到。清除应用数据或卸载应用即随之清除。</span>
        </div>
        <div class="pa-li">
          <span class="pa-dot">·</span>
          <span class="pa-txt"><span class="pa-k">数据存放</span>：本应用为纯本地实现 —— 账号、装备、行程、训练记录与图片一律只存在你的设备上，<span class="pa-k">不上传服务器、不做跨设备同步</span>。</span>
        </div>
        <div class="pa-li">
          <span class="pa-dot">·</span>
          <span class="pa-txt"><span class="pa-k">明确不采集</span>：位置、手机号、通讯录、穿戴设备数据——本应用不具备也没有申请这些能力。</span>
        </div>
      </div>

      <div class="pa-link" @click="gotoPolicy">查看完整《隐私政策 · 用户协议 · 免责声明》</div>

      <button class="pa-btn pa-primary" type="button" @click="onAgree">同意并使用</button>
      <div class="pa-btn pa-ghost" @click="onDisagree">暂不同意</div>

      <div class="pa-foot">拒绝后仍可正常使用除「上传图片」以外的全部功能，随时可以在「我的 → 关于」里重新确认。</div>
    </div>
  </div>
</template>

<script setup>
/**
 * pages/privacy-auth —— 微信版《用户隐私保护指引》授权页 1:1 迁移
 * ------------------------------------------------------------------
 * 微信版这一页是「被基础库推出来的」：utils/privacy.js 注册的
 * wx.onNeedPrivacyAuthorization 触发时才跳过来，所以它的按钮语义是
 * 「兑现那个悬着的 Promise」——同意/拒绝都必须调 settle()，否则 Promise 一直悬着。
 *
 * App 端没有基础库那套隐私授权流程（window.wx 未实现 onNeedPrivacyAuthorization，
 * privacy.supported() 返回 false），privacy.settle() 在无 pending 时安全空返回。
 * 因此本页保留完全一致的四条说明与两个按钮，并在同意/拒绝后都调一次 settle()：
 * 将来若接入原生隐私弹窗，这一页无需改动即可直接承接。
 */
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { privacy as privacyMod, call } from '../bridge.js'

const router = useRouter()

const wxToast = (title) => { try { window.wx.showToast({ title: title, icon: 'none' }) } catch (e) {} }

/** 「同意并使用」：兑现 pending resolve（无 pending 时空返回） */
function onAgree() {
  call(() => privacyMod.settle(true), false)
  safeBack('/toolbox')
}

/** 「暂不同意」：同样要兑现（传 false），否则那个 Promise 会一直悬着 */
function onDisagree() {
  call(() => privacyMod.settle(false), false)
  wxToast('未同意，图片相关功能暂不可用')
  setTimeout(() => safeBack('/toolbox'), 700)
}

function gotoPolicy() {
  router.push('/about')
}
</script>

<style scoped>
.pa-card { padding: 22px 18px; }
.pa-title { font-size: 19px; font-weight: 800; color: var(--txt-1); text-align: center; }
.pa-lead {
  font-size: 12.5px; line-height: 1.78; color: var(--txt-2);
  margin-top: 14px; text-align: justify;
}
.pa-list { margin-top: 16px; display: flex; flex-direction: column; gap: 12px; }
.pa-li { display: flex; gap: 7px; }
.pa-dot { color: var(--accent); font-weight: 700; line-height: 1.7; flex: 0 0 auto; }
.pa-txt { font-size: 12.5px; line-height: 1.78; color: var(--txt-2); text-align: justify; }
.pa-k { color: var(--txt-1); font-weight: 600; }

.pa-link {
  margin-top: 16px; font-size: 12.5px; color: var(--accent);
  font-weight: 600; text-decoration: underline;
}
.pa-btn {
  margin-top: 18px; text-align: center; padding: 13px 0;
  border-radius: 12px; font-size: 15px; font-family: inherit;
  width: 100%; box-sizing: border-box; border: 0; cursor: pointer;
}
.pa-primary { background: var(--accent); color: var(--accent-ink); font-weight: 700; }
.pa-ghost { background: var(--card-2); color: var(--txt-2); border: 1px solid var(--line); margin-top: 10px; }
.pa-foot {
  margin-top: 14px; font-size: 11.5px; line-height: 1.7;
  color: var(--txt-3); text-align: center;
}
</style>
