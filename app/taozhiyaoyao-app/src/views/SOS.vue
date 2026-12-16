<template>
  <div class="page no-tab">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div><div class="pgt">一键救援</div></div>

    <div class="alert">
      <div class="a-t">仅在真实紧急情况下使用</div>
      <div class="a-s">信息会打包成一条短信，可直接发给救援队或紧急联系人</div>
    </div>

    <div class="card">
      <div class="row" style="justify-content: space-between">
        <b>当前位置</b>
        <span class="btn" @click="locate">{{ locating ? '定位中…' : '重新定位' }}</span>
      </div>
      <div v-if="pos" class="pos">
        <div class="g2">
          <div><span class="tiny">纬度</span><b>{{ pos.latitude.toFixed(5) }}</b></div>
          <div><span class="tiny">经度</span><b>{{ pos.longitude.toFixed(5) }}</b></div>
          <div><span class="tiny">海拔</span><b>{{ Math.round(pos.altitude || 0) }} m</b></div>
          <div><span class="tiny">精度</span><b>±{{ Math.round(pos.accuracy || 0) }} m</b></div>
        </div>
      </div>
      <div v-else class="tiny" style="margin-top: 8px">
        {{ locating ? '正在获取位置…' : (locErr || '尚未定位。') }}
      </div>
    </div>

    <div class="card">
      <label>随行人数</label>
      <input v-model.number="people" type="number" min="1" />
      <label>情况描述</label>
      <textarea v-model="note" rows="3" placeholder="例如：1 人膝盖扭伤无法行走，其余 3 人体力尚可，物资充足"></textarea>
    </div>

    <div class="card">
      <div class="row" style="justify-content: space-between">
        <b>紧急联系人</b>
        <span class="btn" @click="addContact">＋ 添加</span>
      </div>
      <div v-if="!contacts.length" class="tiny" style="margin-top: 8px">建议至少添加 1 名紧急联系人</div>
      <div v-for="(c, i) in contacts" :key="c.phone + i" class="contact">
        <div class="col flex-1">
          <b>{{ c.name }}</b>
          <span class="tiny">{{ c.phone }}</span>
        </div>
        <span class="del" @click="delContact(i)">删除</span>
      </div>
      <div v-if="contacts.length > 1" class="tiny" style="margin-top: 8px">
        「发短信」会把上面 {{ contacts.length }} 位全部填进收件人，一次发出去
      </div>
    </div>

    <div class="card">
      <b>求救信息预览</b>
      <pre class="msg">{{ message }}</pre>
      <div class="acts">
        <div class="btn" @click="copy">复制</div>
        <div class="btn" @click="sms">发短信（{{ contacts.length }} 人）</div>
        <div class="btn sos" @click="call110">拨打 110</div>
      </div>
      <div class="tiny" style="margin-top: 8px; line-height: 1.6">
        点「发短信」会打开系统短信，收件人与正文都已填好，你确认后按发送 ——
        App 无权代你静默发送，这一步必须在你手上。
      </div>
    </div>

    <!-- 救援锁定：把上面的信息一次交接出去 -->
    <div class="sect"><span class="st">更快的做法</span><span class="sa">会员服务</span></div>
    <div class="list">
      <div class="lrow" @click="go('/rescue-lock')">
        <div class="lic">锁</div>
        <div class="lmain">
          <div class="lt">开启救援锁定</div>
          <div class="ls">
            坐标 · 行程 · 身体档案 · 保单一次交接，免去电话口述坐标的误差
          </div>
        </div>
        <div class="lgo">›</div>
      </div>
      <div class="lrow" @click="go('/insurance')">
        <div class="lic">保</div>
        <div class="lmain">
          <div class="lt">救援费用谁来出</div>
          <div class="ls">山地救援费用险可报销直升机与搜救出勤费用</div>
        </div>
        <div class="lgo">›</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import { store } from '../store.js'
import { mark } from '../utils/progress.js'
// 联系人 / 求救文案 / 调起短信都收在 utils/sos.js 里，与「进行中」页共用同一份 ——
// 这个页面原来自己写了一套发送逻辑，且只把短信发给第一位联系人，第二位等于白填
import * as SOS from '../utils/sos.js'
import * as GEO from '../utils/geo.js'

const router = useRouter()
const pos = ref(null)
const locating = ref(false)
const locErr = ref('')
const people = ref(1)
const note = ref('')
const contacts = ref(SOS.getContacts())
/** 定位停在页面里时要收掉监听，否则离开页面后手机还在后台找星 */
let watchId = null

onMounted(() => {
  locate()
  startWatch()
})

onUnmounted(() => {
  if (watchId != null) GEO.clearWatch(watchId)
  watchId = null
})

/**
 * 页面停留期间持续跟踪位置：求救页面写短信可能要几分钟，
 * 只取一次的话，写句子这段时间里人可能已经移动了几百米。
 */
function startWatch() {
  if (watchId != null) return
  const id = GEO.watchPosition(
    (p) => {
      pos.value = p
      locErr.value = ''
      locating.value = false
    },
    (err) => {
      // 持续监听报错不弹 toast（会一直弹）；首屏那次定位才负责提示
      locErr.value = GEO.locErrorText(err)
      locating.value = false
    }
  )
  if (id != null) watchId = id
}

function locate() {
  locating.value = true
  wx.getLocation({
    type: 'wgs84',
    success: (r) => {
      pos.value = r
      locErr.value = ''
      locating.value = false
    },
    fail: (err) => {
      locating.value = false
      // 权限被永久拒绝后系统不再弹窗（Android 上第二次拒绝即视为永久拒绝），
      // 此时唯一出路是让用户自己去系统设置里打开，所以文案必须说清楚去哪开。
      // 反过来，如果是真的没信号，指去系统设置只会让人白折腾。
      locErr.value = GEO.locErrorText(err)
      wx.showToast({ title: err && err.code === 1 ? '定位权限未开启' : '定位失败', icon: 'none' })
    },
  })
}

function addContact() {
  wx.showModal({
    title: '紧急联系人姓名',
    editable: true,
    placeholderText: '如：老王',
    success(r1) {
      if (!r1.confirm) return
      const name = String(r1.content || '').trim()
      if (!name) return
      wx.showModal({
        title: `「${name}」的手机号`,
        editable: true,
        placeholderText: '如：13800000000',
        success(r2) {
          if (!r2.confirm) return
          const out = SOS.addContact(name, r2.content)
          if (!out.ok) {
            wx.showToast({ title: out.msg, icon: 'none' })
            return
          }
          contacts.value = out.list
          wx.showToast({ title: '已添加', icon: 'success' })
        },
      })
    },
  })
}

function delContact(i) {
  contacts.value = SOS.removeContact(i)
  wx.showToast({ title: '已删除', icon: 'none' })
}

const lastPlan = computed(() => {
  const list = store.plans || []
  return list.find((p) => p.status === 'inProgress') || list[0] || null
})

const message = computed(() =>
  SOS.buildMessage({
    pos: pos.value,
    plan: lastPlan.value
      ? {
          name: lastPlan.value.name,
          km: lastPlan.value.distanceKm,
          ascentM: lastPlan.value.ascentM,
          // 行程天数在 dao / seed 里不是 days 字段，靠 segments[].dayIndex 表达
          days: SOS.planDays(lastPlan.value),
        }
      : null,
    people: people.value,
    note: note.value,
  })
)

function copy() {
  const ok = SOS.copyText(message.value)
  SOS.rememberCopied(message.value)
  wx.showToast({ title: ok ? '已复制' : '复制失败，请长按选中', icon: 'none' })
}

/** 发短信：收件人带全部紧急联系人，不再只发第一位 */
function sms() {
  const r = SOS.openSms(SOS.contactNumbers(), message.value)
  if (!r.ok) {
    wx.showToast({ title: r.msg, icon: 'none', duration: 2600 })
    return
  }
  SOS.rememberCopied(message.value)
}

function call110() {
  SOS.callPhone('110')
}

const back = () => safeBack('/toolbox')
const go = (p) => router.push(p)

onMounted(() => mark('sos'))
</script>

<style scoped>
.alert {
  background: rgba(192, 57, 43, 0.16);
  border: 1px solid rgba(192, 57, 43, 0.5);
  border-radius: 12px;
  padding: 12px 14px;
  margin-bottom: 12px;
}
.a-t {
  font-weight: 700;
  color: #ff8a7a;
}
.a-s {
  font-size: 12px;
  color: var(--txt-2);
}
.g2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 10px;
}
.g2 span {
  display: block;
}
.g2 b {
  font-size: 15px;
}
.contact {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.del {
  color: var(--danger);
  font-size: 13px;
}
.msg {
  white-space: pre-wrap;
  background: var(--bg-2);
  border-radius: 10px;
  padding: 12px;
  font-size: 12.5px;
  line-height: 1.7;
  margin: 10px 0 0;
  font-family: inherit;
}
.acts {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}
.acts .btn {
  flex: 1;
  text-align: center;
}
.acts .sos {
  background: var(--danger);
  border-color: var(--danger);
  color: var(--danger-ink, #fff);
  font-weight: 700;
}
</style>
