<template>
  <div class="page no-tab">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">登录</div>
    </div>

    <div class="hero">
      <div class="hero-name">逃之幺幺</div>
    </div>

    <div class="card">
      <div class="tabs">
        <span class="tab" :class="{ on: mode === 'login' }" @click="switchMode('login')">账号登录</span>
        <span class="tab" :class="{ on: mode === 'register' }" @click="switchMode('register')">注册账号</span>
      </div>

      <div class="form-label">账号</div>
      <input v-model="form.username" placeholder="3-20 位字母/数字/下划线" autocapitalize="off" autocomplete="off" />

      <div class="form-label">密码</div>
      <input v-model="form.password" type="password" placeholder="6-32 位" />

      <template v-if="mode === 'register'">
        <div class="form-label">确认密码</div>
        <input v-model="form.password2" type="password" placeholder="再输一次" />
        <div class="form-label">昵称（可选）</div>
        <input v-model="form.nickname" placeholder="留空则自动取「山友_xxxx」" />
      </template>

      <div class="btn-primary btn-block submit" @click="submit">{{ mode === 'login' ? '登录' : '注册并登录' }}</div>

      <div class="wx-divider"><span>或</span></div>
      <div class="btn btn-block one-tap" @click="oneTap">一键体验（本机账号，不联网）</div>
    </div>

    <div class="tiny center agree-note">登录即表示你已阅读并同意《用户协议》与《隐私政策》。本工具所有数据仅保存在本机。</div>
  </div>
</template>

<script setup>
/**
 * 登录 / 注册 —— 与微信版 pages/login 同构：
 *   双模式（账号登录 / 注册账号）、同样的校验口径、同样走 biz.doLogin / biz.doRegister。
 *
 * 与微信版的两点必要差异：
 *   1. 「微信一键登录」在安卓端没有真实通道（wx.login 拿到的是本地桩 code），
 *      因此改为「一键体验」—— 本质就是微信版那种 openid 本地账号（biz.registerByOpenid），
 *      刻意不写成"微信登录"，免得用户点了一个用不了的东西。
 *   2. 登录成功后回退用 App 的路由，而不是 wx.navigateBack。
 */
import { reactive, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { biz as bizMod, call } from '../bridge.js'
import { refresh as refreshStore, setMe } from '../store.js'
import { safeBack } from '../utils/navigation.js'

const router = useRouter()
const route = useRoute()
const back = () => safeBack('/toolbox')

const mode = ref('register')   // 微信版默认进来就是注册：新产品没有老账号
const form = reactive({ username: '', password: '', password2: '', nickname: '' })
const submitting = ref(false)

function switchMode(m) {
  mode.value = m
  form.password2 = ''
  form.nickname = ''
}

/** 登录成功后的统一收尾：把 dao 里的用户同步进 App store，再回退/跳转 */
function afterLogin(user, tip) {
  if (user) setMe(user)
  refreshStore()
  call(() => wx.showToast({ title: tip, icon: 'none' }), null)
  const next = String(route.query.next || '')
  setTimeout(() => {
    if (next) router.replace('/' + next.replace(/^\//, ''))
    else back()
  }, 350)
}

function submit() {
  if (submitting.value) return
  const username = form.username.trim()
  const password = form.password

  if (mode.value === 'login') {
    submitting.value = true
    const res = call(bizMod.doLogin, { ok: false, msg: '登录模块不可用' }, username, password)
    submitting.value = false
    if (!res || !res.ok) return toast((res && res.msg) || '登录失败')
    afterLogin(res.user, '欢迎回来，' + (res.user.nickname || username))
    return
  }

  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return toast('账号需 3-20 位字母/数字/下划线')
  if (password.length < 6 || password.length > 32) return toast('密码需 6-32 位')
  if (password !== form.password2) return toast('两次密码不一致')

  submitting.value = true
  const reg = call(bizMod.doRegister, { ok: false, msg: '注册模块不可用' }, username, password, form.nickname.trim())
  submitting.value = false
  if (!reg || !reg.ok) return toast((reg && reg.msg) || '注册失败')
  afterLogin(reg.user, '注册成功，欢迎 ' + (reg.user.nickname || username))
}

/** 一键体验：同微信版的 openid 本地账号，不注册也能立刻用 */
function oneTap() {
  const openid = 'local_' + Math.random().toString(36).slice(2, 12)
  let u = call(bizMod.registerByOpenid, null, openid)
  if (u && !u.ok && u.user) u = { ok: true, user: u.user }
  if (!u || !u.ok) return toast((u && u.msg) || '登录失败')
  afterLogin(u.user, '欢迎，' + u.user.nickname)
}

function toast(title) {
  call(() => wx.showToast({ title, icon: 'none' }), null)
}
</script>

<style scoped>
.hero {
  padding: 40px 0 18px;
  text-align: center;
}
.hero-name {
  font-size: 36px;
  font-weight: 800;
  letter-spacing: 2px;
  background: linear-gradient(90deg, #3fc970, #ff6b00);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.tabs {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 6px;
}
.tab {
  font-size: 18px;
  font-weight: 700;
  color: var(--txt-3);
}
.tab.on {
  color: var(--txt-1);
}
.submit {
  margin-top: 18px;
}
.wx-divider {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 14px 0 10px;
  color: var(--txt-3);
  font-size: 12px;
}
.wx-divider::before,
.wx-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--line);
}
.one-tap {
  background: var(--card-2);
  border: 1px solid var(--line);
  color: var(--txt-1);
}
.agree-note {
  margin: 14px 12px 20px;
  line-height: 1.6;
}
</style>
