<template>
  <div class="page no-tab crt">
    <div class="pghd">
      <div class="pgb" @click="back">‹ 返回</div>
      <div class="pgt">证书培训 · 资质</div>
      <div class="pgb" @click="showWhy = !showWhy">为什么</div>
    </div>

    <!-- 为什么：一句话讲清资质为什么是硬通货 -->
    <div v-if="showWhy" class="card why">
      <div class="wh-t">把「他说他当过领队」变成可核验的事实</div>
      <div class="wh-l">
        <b>① 考得</b>：对接中国登山协会、红十字会、AHA 等体系，一键预约期次。
      </div>
      <div class="wh-l">
        <b>② 亮得</b>：取证后自动公示在个人主页、组队卡与成员列表，带核验编号，谁都能查。
      </div>
      <div class="wh-l">
        <b>③ 顶用</b>：资质直接决定能发多高强度的队、能不能商业带队 —— 不靠自称，靠编号。
      </div>
      <div class="wh-l">
        <b>④ 换钱</b>：持证领队可接单带队、开课教学，绿叶值还能抵培训费。
      </div>
    </div>

    <!-- 我的资质 -->
    <div class="card my-cert">
      <div class="mc-h">
        <div class="mc-t">我的资质</div>
        <span class="mc-add" @click="showAdd = !showAdd">{{ showAdd ? '收起' : '＋ 登记已有证书' }}</span>
      </div>

      <div v-if="topTitle" class="mc-top">
        <span class="mt-badge" :style="{ background: topTitle.color }">{{ topTitle.name }}</span>
        <span class="mt-limit">可带队强度上限 {{ leadLimit.lead }} 分 · {{ leadLimit.biz ? '可商业带队' : '仅自发约伴' }}</span>
      </div>
      <div v-else class="mt-none">
        还没有已核验的资质。无资质时只能发起强度 ≤ {{ leadLimit.lead }} 分的自发约伴，不能收费带队。
      </div>

      <div v-if="creds.myCerts.length" class="mc-list">
        <div v-for="c in creds.myCerts" :key="c.id" class="mc-i">
          <div class="mi-l">
            <div class="mi-n">{{ c.name }}</div>
            <div class="tiny">编号 {{ c.no }} · 有效期至 {{ fmtDate(c.validUntil) }}</div>
          </div>
          <div class="mi-r">
            <span v-if="c.status === 'verified'" class="mi-v">已核验</span>
            <span v-else class="mi-p" @click="verify(c.id)">核验中 · 点此通过</span>
            <span class="mi-x" @click="remove(c.id)">×</span>
          </div>
        </div>
      </div>

      <!-- 登记已有证书：手上有证就登记，不必重考 -->
      <div v-if="showAdd" class="add">
        <div class="form-label">证书类型</div>
        <select v-model="form.titleId">
          <option v-for="(t, k) in TITLES" :key="k" :value="k">{{ t.name }}</option>
        </select>
        <div class="form-label">证书编号</div>
        <input v-model="form.no" placeholder="如 2025-012345" />
        <div class="form-label">发证机构</div>
        <input v-model="form.org" placeholder="如 中国登山协会" />
        <div class="form-label">发证日期</div>
        <input v-model="form.date" type="date" />
        <div class="btn btn-primary btn-block" style="margin-top: 12px" @click="submitManual">
          提交核验
        </div>
        <div class="tiny" style="margin-top: 8px">
          提交后进入核验队列（1–3 个工作日），核验通过才会公开展示。演示环境可点上面的「核验中」直接通过。
        </div>
      </div>
    </div>

    <!-- 我的培训 -->
    <div class="sect">
      <span class="st">我的培训</span>
      <span class="sa">{{ creds.bookings.length }} 条</span>
    </div>
    <div v-if="creds.bookings.length" class="list">
      <div v-for="b in creds.bookings" :key="b.id" class="bk">
        <div class="bk-l">
          <div class="bk-n">{{ b.title }}</div>
          <div class="tiny">{{ orgName(b.org) }} · {{ b.city }} · {{ b.start }} 至 {{ b.end }}</div>
          <div class="tiny">{{ b.venue }} · {{ b.hours }} 学时 · ¥{{ b.fee }}</div>
        </div>
        <div class="bk-r">
          <span v-if="b.status === 'booked'" class="bk-s">已预约</span>
          <span v-if="b.status === 'booked'" class="bk-p" @click="pass(b.id)">考核通过</span>
          <span v-else class="bk-s done">已取证</span>
          <span class="bk-x" @click="cancel(b.id)">取消</span>
        </div>
      </div>
    </div>
    <div v-else class="card empty-c">
      <div class="ec-i">🎓</div>
      <div class="ec-t">还没报名任何培训</div>
      <div class="tiny">下面挑一期，一键预约。取证后自动进入上面的资质列表。</div>
    </div>

    <!-- 课程 -->
    <div class="sect"><span class="st">可报名课程</span><span class="sa">{{ COURSES.length }} 类</span></div>
    <div class="chiprow">
      <span class="c" :class="{ on: org === 'all' }" @click="org = 'all'">全部机构</span>
      <span v-for="o in ORGS" :key="o.id" class="c" :class="{ on: org === o.id }" @click="org = o.id">
        {{ o.short }}
      </span>
    </div>

    <div v-for="c in courses" :key="c.id" class="card course">
      <div class="cs-h">
        <span class="cs-g">{{ c.glyph }}</span>
        <div class="flex-1">
          <div class="cs-n">{{ c.title }}</div>
          <div class="tiny">{{ orgName(c.org) }} · {{ c.level }} · {{ c.hours }} 学时 / {{ c.days }} 天</div>
        </div>
        <div class="cs-f">¥{{ c.fee }}</div>
      </div>
      <div class="cs-d">{{ c.desc }}</div>
      <div class="cs-meta">
        <span class="cm">授予：{{ titleName(c.titleId) }}</span>
        <span class="cm">带队上限 {{ leadOf(c.titleId) }} 分</span>
        <span class="cm">{{ c.verify }}</span>
      </div>

      <!-- 期次 -->
      <div class="cs-sess">
        <div
          v-for="s in c.sessions"
          :key="s.id"
          class="ss"
          :class="{ on: picked[c.id] === s.id }"
          @click="pick(c, s)"
        >
          <div class="ss-c">{{ s.city }}</div>
          <div class="tiny">{{ s.start }}</div>
          <div class="tiny">{{ s.venue }}</div>
          <div class="ss-left" :class="{ few: s.left <= 6 }">余 {{ s.left }} / {{ s.seats }}</div>
        </div>
      </div>

      <div v-if="booking === c.id" class="bk-form">
        <div class="row two">
          <div class="flex-1">
            <div class="form-label">姓名</div>
            <input v-model="bform.name" placeholder="真实姓名（证件一致）" />
          </div>
          <div class="flex-1">
            <div class="form-label">手机号</div>
            <input v-model="bform.phone" inputmode="numeric" placeholder="11 位手机号" />
          </div>
        </div>
        <div class="btn btn-primary btn-block" style="margin-top: 12px" @click="submitBook(c)">
          确认预约 · ¥{{ c.fee }}
        </div>
      </div>
      <div v-else class="btn btn-primary btn-block" style="margin-top: 10px" @click="startBook(c)">
        一键预约报名
      </div>
    </div>

    <!-- 权限映射：资质换权限，写清楚 -->
    <div class="sect"><span class="st">资质换权限</span><span class="sa">能带什么强度的队</span></div>
    <div class="card">
      <div v-for="(t, k) in TITLES" :key="k" class="pm-row">
        <span class="pm-n">{{ t.name }}</span>
        <span class="pm-l">≤ {{ t.lead }} 分</span>
        <span class="pm-b" :class="{ yes: t.biz }">{{ t.biz ? '可商业带队' : '仅自发约伴' }}</span>
      </div>
      <div class="pm-row">
        <span class="pm-n">无资质</span>
        <span class="pm-l">≤ {{ NO_CERT_LIMIT.lead }} 分</span>
        <span class="pm-b">仅自发约伴</span>
      </div>
      <div class="tiny" style="margin-top: 8px">
        强度分取行程的 I·T·R 总分。发起超过自身资质上限的队伍时，系统会拦下来并提示先取证。
      </div>
    </div>

    <div class="tiny foot">
      课程、期次、价格与余位为产品设计样例，实际开班信息以各发证机构官方公告为准；
      本页仅提供报名入口与资质公示，不代办、不发假证。
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { safeBack } from '../utils/navigation.js'
import {
  ORGS,
  ORG_BY_ID,
  COURSES,
  TITLES,
  NO_CERT_LIMIT,
} from '../data/certs.js'
import {
  creds,
  topTitle,
  leadLimit,
  bookCourse,
  cancelBooking,
  markPassed,
  addManualCert,
  verifyCert,
  removeCert,
} from '../store/creds.js'
import { fmtDate } from '../utils/carbon.js'
import { toast } from '../wx/toast.js'

const router = useRouter()
const back = () => safeBack('/leader')

const showWhy = ref(true)
const showAdd = ref(false)
const org = ref('all')
const booking = ref('')
const picked = reactive({})
const bform = reactive({ name: '', phone: '' })
const form = reactive({ titleId: 'guide-junior', no: '', org: '', date: '' })

const courses = computed(() =>
  org.value === 'all' ? COURSES : COURSES.filter((c) => c.org === org.value),
)
const orgName = (id) => (ORG_BY_ID[id] && ORG_BY_ID[id].name) || id
const titleName = (id) => (TITLES[id] && TITLES[id].name) || id
const leadOf = (id) => (TITLES[id] && TITLES[id].lead) || 0

function pick(c, s) {
  picked[c.id] = s.id
}

function startBook(c) {
  booking.value = c.id
  if (!picked[c.id] && c.sessions[0]) picked[c.id] = c.sessions[0].id
}

function submitBook(c) {
  if (!bform.name.trim() || !/^\d{11}$/.test(bform.phone.trim())) {
    toast({ title: '请填写真实姓名与 11 位手机号', icon: 'none' })
    return
  }
  const r = bookCourse({
    courseId: c.id,
    sessionId: picked[c.id],
    name: bform.name.trim(),
    phone: bform.phone.trim(),
  })
  if (!r || !r.ok) {
    toast({ title: (r && r.msg) || '本期名额已满', icon: 'none' })
    return
  }
  booking.value = ''
  toast({ title: '预约成功 · 开班前 3 天提醒', icon: 'success' })
}

function pass(id) {
  const cert = markPassed(id)
  if (!cert) return
  toast({ title: `已取证并公示 · ${cert.name}`, icon: 'success' })
}

function cancel(id) {
  cancelBooking(id)
  toast({ title: '已取消预约', icon: 'none' })
}

function submitManual() {
  if (!form.no.trim() || !form.org.trim()) {
    toast({ title: '请填写证书编号与发证机构', icon: 'none' })
    return
  }
  addManualCert({
    titleId: form.titleId,
    no: form.no.trim(),
    org: form.org.trim(),
    issuedAt: form.date,
  })
  form.no = ''
  form.org = ''
  form.date = ''
  showAdd.value = false
  toast({ title: '已提交，等待核验（1–3 个工作日）', icon: 'success' })
}

function verify(id) {
  const c = verifyCert(id)
  if (c) toast({ title: `核验通过 · ${c.name} 已公示`, icon: 'success' })
}

function remove(id) {
  removeCert(id)
  toast({ title: '已移除该资质', icon: 'none' })
}
</script>

<style scoped>
.crt .pghd .pgt {
  font-size: 16px;
  font-weight: 700;
}
.why .wh-t {
  font-size: 15px;
  font-weight: 700;
  color: var(--accent);
}
.wh-l {
  font-size: 13px;
  line-height: 1.7;
  color: var(--txt-2);
  padding: 5px 0;
  border-top: 1px solid var(--line);
}
.wh-l b {
  color: var(--txt-1);
}

.my-cert .mc-h {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.mc-t {
  font-size: 15px;
  font-weight: 700;
}
.mc-add {
  font-size: 13px;
  color: var(--accent);
}
.mc-top {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  flex-wrap: wrap;
}
.mt-badge {
  padding: 4px 12px;
  border-radius: 10px;
  color: #fff;
  font-size: 14px;
  font-weight: 800;
}
.mt-limit {
  font-size: 13px;
  color: var(--txt-2);
}
.mt-none {
  font-size: 13px;
  color: var(--txt-2);
  line-height: 1.7;
  margin-top: 8px;
}
.mc-list {
  margin-top: 10px;
}
.mc-i {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-top: 1px solid var(--line);
}
.mi-n {
  font-size: 14px;
  font-weight: 700;
}
.mi-r {
  display: flex;
  align-items: center;
  gap: 8px;
}
.mi-v {
  font-size: 12px;
  color: var(--accent);
  font-weight: 700;
}
.mi-p {
  font-size: 12px;
  color: var(--warn);
  border: 1px solid var(--warn);
  border-radius: 8px;
  padding: 2px 6px;
}
.mi-x {
  color: var(--txt-3);
  font-size: 16px;
}

.add .form-label,
.bk-form .form-label {
  font-size: 12px;
  color: var(--txt-3);
  margin: 8px 0 4px;
}
.add input,
.add select,
.bk-form input {
  width: 100%;
  background: var(--bg-2);
  border: 1px solid var(--line);
  border-radius: 9px;
  padding: 9px 10px;
  color: var(--txt-1);
  font-size: 14px;
}
.two {
  gap: 10px;
}
.btn-block {
  display: block;
  width: 100%;
}

.bk {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.bk:last-child {
  border-bottom: 0;
}
.bk-n {
  font-size: 14px;
  font-weight: 700;
}
.bk-r {
  text-align: right;
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-end;
}
.bk-s {
  font-size: 12px;
  color: var(--txt-3);
}
.bk-s.done {
  color: var(--accent);
  font-weight: 700;
}
.bk-p {
  font-size: 12px;
  color: var(--accent);
  border: 1px solid var(--accent);
  border-radius: 8px;
  padding: 2px 6px;
}
.bk-x {
  font-size: 12px;
  color: var(--txt-3);
}

.course .cs-h {
  display: flex;
  align-items: center;
  gap: 10px;
}
.cs-g {
  font-size: 26px;
}
.cs-n {
  font-size: 15px;
  font-weight: 700;
}
.cs-f {
  font-size: 17px;
  font-weight: 800;
  color: var(--accent);
}
.cs-d {
  font-size: 13px;
  line-height: 1.7;
  color: var(--txt-2);
  margin-top: 8px;
}
.cs-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.cm {
  font-size: 11px;
  background: var(--accent-soft);
  color: var(--accent);
  border-radius: 8px;
  padding: 3px 8px;
}
.cs-sess {
  display: flex;
  gap: 8px;
  margin-top: 10px;
  overflow-x: auto;
  padding-bottom: 2px;
}
.ss {
  flex: none;
  width: 128px;
  border-radius: 10px;
  border: 1px solid var(--line);
  padding: 8px;
  background: var(--bg-2);
}
.ss.on {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.ss-c {
  font-size: 14px;
  font-weight: 700;
}
.ss-left {
  font-size: 11px;
  color: var(--accent);
  margin-top: 3px;
}
.ss-left.few {
  color: var(--danger);
  font-weight: 700;
}

.pm-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 0;
  border-top: 1px solid var(--line);
  font-size: 13px;
}
.pm-n {
  flex: 1;
  font-weight: 700;
}
.pm-l {
  color: var(--accent);
  font-weight: 700;
}
.pm-b {
  font-size: 11px;
  color: var(--txt-3);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 2px 6px;
}
.pm-b.yes {
  color: var(--accent);
  border-color: var(--accent);
}

.empty-c {
  text-align: center;
}
.ec-i {
  font-size: 30px;
}
.ec-t {
  font-size: 15px;
  font-weight: 700;
  margin: 4px 0;
}
.foot {
  margin: 14px 2px 0;
  line-height: 1.7;
}
</style>
