<script setup>
import { ref, computed, onMounted, onBeforeUnmount, shallowRef } from "vue";
import {
  createClient,
  request,
  version,
  uuid,
} from "../../../../sync/client.js";
import routes from "../../../../sync/catalog.json";

const props = defineProps({
  mobile: Boolean,
  localPlans: { type: Array, default: () => [] },
});
const endpoint =
  import.meta.env.VITE_ZENITH_API || new URL("/api/sync", location.href).href;
const remember = ref(false);
const sessionKey = "zenith.sync.session." + endpoint;
const types = ["行程", "路线", "GPX", "装备", "日志", "报告", "训练", "资料"];
const email = ref(""),
  password = ref(""),
  session = ref(null),
  busy = ref(false),
  message = ref("");
const records = shallowRef({}),
  filter = ref("全部"),
  draft = ref(null),
  showOld = ref(false);
let client,
  timer,
  editing,
  expected,
  disposed = false;
const data = () => Object.values(records.value);
const count = computed(() => data().filter((x) => x.operation).length);
const list = computed(() =>
  data()
    .filter((r) => r.body || r.operation)
    .filter(
      (r) =>
        r.operation || filter.value === "全部" || r.body?.kind === filter.value,
    )
    .sort(
      (a, b) =>
        Number(!!b.operation) - Number(!!a.operation) ||
        (b.modified || "").localeCompare(a.modified || ""),
    ),
);
const routeFor = (id) => routes.find((r) => r.id === id);
const selected = computed(() => routeFor(draft.value?.route));
const oldPlans = computed(() => {
  if (props.mobile) return props.localPlans;
  const plans = [];
  for (const r of routes) {
    try {
      const p = JSON.parse(localStorage.getItem("trip:" + r.id));
      if (p)
        plans.push({
          ...p,
          title: r.title,
          route: r.id,
          gear: (p.owned || []).join("、"),
        });
    } catch {}
  }
  return plans;
});
const query = new URLSearchParams(location.search);
const localMode =
  ["localhost", "127.0.0.1"].includes(location.hostname) &&
  ["3906", "3907"].includes(location.port);
function error(e) {
  if (e.status === 401) return "请检查邮箱和密码，登录过期请重新登录。";
  if (e.name === "QuotaExceededError") return "设备空间不足，暂时无法保存。";
  if (
    e instanceof TypeError ||
    e.name === "AbortError" ||
    e.name === "SyntaxError"
  )
    return "暂时连不上同步服务，已保存的本机改动会在重连后重试。";
  return e.message || "未完成，请重试。";
}
async function refresh(c) {
  const snapshot = await c.read();
  if (client === c && !disposed) records.value = snapshot;
}
async function sync() {
  const c = client;
  if (!c || busy.value || disposed) return;
  if (
    remember.value &&
    JSON.parse(localStorage.getItem(sessionKey) || "null")?.token !==
      session.value.token
  ) {
    session.value = null;
    records.value = {};
    draft.value = null;
    client = null;
    await c.close();
    message.value = "此设备的登录状态已经改变，请重新登录";
    return;
  }
  busy.value = true;
  let status = "";
  try {
    await c.sync();
    status = "最近同步 " + new Date().toLocaleTimeString();
  } catch (e) {
    status = error(e);
  } finally {
    try {
      await refresh(c);
    } catch (e) {
      status = error(e);
    }
    if (client === c && !disposed) {
      message.value = status;
      busy.value = false;
    }
  }
}
async function connect(info) {
  client = createClient(endpoint, info);
  session.value = info;
  sessionStorage.removeItem(sessionKey);
  localStorage.removeItem(sessionKey);
  const storage = remember.value ? localStorage : sessionStorage;
  storage.setItem(sessionKey, JSON.stringify(info));
  await refresh(client);
  if (!props.mobile && query.has("draft")) {
    const handoff = JSON.parse(
      sessionStorage.getItem("zenith.handoff") || "null",
    );
    if (handoff && routeFor(handoff.route)) {
      edit(null, { ...handoff, title: routeFor(handoff.route).title });
    }
  }
  await sync();
}
async function login(action) {
  if (!import.meta.env.VITE_ZENITH_API && window.Capacitor?.isNativePlatform?.()) {
    message.value = "本安装包尚未配置同步服务器。";
    return;
  }
  busy.value = true;
  try {
    const info = await request(endpoint, {
      action,
      email: email.value,
      password: password.value,
    });
    if (info.confirm) {
      message.value = "请在邮箱中确认注册后再登录。";
      return;
    }
    if (!info.token || !info.id) throw Error("请检查服务地址");
    password.value = "";
    busy.value = false;
    await connect(info);
  } catch (e) {
    message.value = error(e);
  } finally {
    busy.value = false;
  }
}
async function logout() {
  if (draft.value && !confirm("放弃当前未保存的编辑并退出？")) return;
  const token = session.value.token;
  sessionStorage.removeItem(sessionKey);
  localStorage.removeItem(sessionKey);
  sessionStorage.removeItem("zenith.handoff");
  session.value = null;
  records.value = {};
  draft.value = null;
  message.value = "";
  showOld.value = false;
  const c = client;
  client = null;
  await c.close();
  request(endpoint, { action: "logout" }, token).catch(() => {});
}
function edit(row, seed = {}) {
  editing = row?.id || uuid();
  expected = version(row);
  const body = row?.body || seed;
  draft.value = {
    kind: "行程",
    route: "",
    routeRev: 0,
    title: "",
    date: "",
    start: "08:00",
    days: 1,
    people: 1,
    hours: 0,
    rest: 30,
    memo: "",
    gear: "",
    gpx: "",
  };
  for (const key of Object.keys(draft.value))
    if (body[key] != null) draft.value[key] = body[key];
  for (const key of ["days", "people", "hours", "rest"])
    draft.value[key] = Number(draft.value[key]);
  showOld.value = false;
  message.value = "";
}
function useRoute() {
  if (selected.value) draft.value.title = selected.value.title;
}
async function save() {
  try {
    const body = { ...draft.value, routeRev: selected.value?.rev || 0 };
    if (body.route && !selected.value)
      throw Error("路线已下架，请重新选择路线");
    if (
      body.routeRev !== draft.value.routeRev &&
      draft.value.routeRev &&
      !confirm("关联路线版本发生变化，确认使用所选版本？")
    )
      return;
    if (!body.title.trim()) throw Error("请填写名称");
    if (body.kind === "行程" && selected.value?.blocked)
      throw Error("路线受限，请先核对通行情况");
    if (body.kind === "GPX" && !body.gpx) throw Error("请选择 GPX 文件");
    if (body.kind !== "行程")
      Object.assign(body, {
        date: "",
        start: "",
        hours: 0,
        people: 1,
        days: 1,
        rest: 0,
      });
    if (body.kind !== "GPX") body.gpx = "";
    if (
      version(records.value[editing]) !== expected ||
      records.value[editing]?.conflict
    ) {
      if (!confirm("编辑时另一端已更新，是否将本次修改另存为独立副本？"))
        return;
      editing = uuid();
      expected = "0";
    }
    records.value = await client.save(body, editing, expected);
    draft.value = null;
    filter.value = "全部";
    sessionStorage.removeItem("zenith.handoff");
    await sync();
  } catch (e) {
    message.value = error(e);
  }
}
async function remove(row) {
  if (!confirm("从同步账号及关联设备删除这条记录？")) return;
  try {
    records.value = await client.save(null, row.id, version(row));
    await sync();
  } catch (e) {
    message.value = error(e);
  }
}
async function resolve(row, keep) {
  if (!keep && !confirm("放弃本机改动，采用服务端版本？")) return;
  try {
    records.value = await client.resolveConflict(row.id, row.operation, keep);
    await sync();
  } catch (e) {
    message.value = error(e);
  }
}
async function pick(event) {
  const file = event.target.files[0],
    current = draft.value;
  if (!file) return;
  current.gpx = "";
  try {
    if (file.size > 500000) throw Error("单个轨迹文件上限 500 KB");
    const text = await file.text();
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error("文件格式不支持");
    const xml = new DOMParser().parseFromString(text, "application/xml");
    if (
      xml.documentElement.localName !== "gpx" ||
      xml.querySelector("parsererror") ||
      xml.getElementsByTagNameNS("*", "trkpt").length < 2
    )
      throw Error("请选择包含轨迹点的 GPX");
    current.gpx = text;
    if (!current.title) current.title = file.name.slice(0, 100);
  } catch (e) {
    message.value = error(e);
  }
}
function download(body) {
  const el = document.createElement("a");
  el.href = URL.createObjectURL(
    new Blob([body.gpx], { type: "application/gpx+xml" }),
  );
  el.download = "zenith-track.gpx";
  el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 3000);
}
onMounted(async () => {
  window.addEventListener("online", sync);
  window.addEventListener("focus", sync);
  timer = setInterval(() => {
    if (!document.hidden && navigator.onLine) sync();
  }, 30000);
  try {
    remember.value = !!localStorage.getItem(sessionKey);
    const info = JSON.parse(
      localStorage.getItem(sessionKey) || sessionStorage.getItem(sessionKey),
    );
    if (info) await connect(info);
  } catch (e) {
    message.value = error(e);
  }
});
onBeforeUnmount(() => {
  disposed = true;
  clearInterval(timer);
  window.removeEventListener("online", sync);
  window.removeEventListener("focus", sync);
  client?.close();
});
</script>
<template>
  <main class="sync-space">
    <div class="bar">
      <a :href="mobile ? '#/plan' : 'plan.html'">‹ 个人行程</a
      ><span v-if="localMode">本机联调</span
      ><button v-if="session" :disabled="busy" @click="logout">
        退出同步账号
      </button>
    </div>
    <h1>同步行程</h1>
    <p role="status" v-if="message">{{ message }}</p>
    <form v-if="!session" @submit.prevent="login('login')">
      <p>网页和 App 使用同一同步账号。选择旧计划后，可以核对内容再保存。</p>
      <label
        >邮箱<input
          type="email"
          v-model.trim="email"
          autocomplete="username"
          required
          maxlength="254"
      /></label>
      <label
        >密码<input
          type="password"
          v-model="password"
          autocomplete="current-password"
          required
          minlength="10"
          maxlength="128"
          placeholder="至少 10 位"
      /></label>
      <label class="remember"
        ><input
          type="checkbox"
          v-model="remember"
        />在此私人设备上保持登录，离线也可查看</label
      >
      <div class="bar">
        <button class="primary" :disabled="busy">登录</button
        ><button
          type="button"
          @click="login('signup')"
          :disabled="busy || password.length < 10 || !email"
        >
          注册同步账号
        </button>
      </div>
    </form>
    <template v-else>
      <div class="bar">
        <span
          >{{ session.email }} ·
          {{ count ? "待处理 " + count + " 条" : "无待上传记录" }}</span
        ><button :disabled="busy" @click="sync">
          {{ busy ? "同步中…" : "立即同步" }}
        </button>
      </div>
      <form v-if="draft" @submit.prevent="save">
        <label
          >记录类型<select v-model="draft.kind" :disabled="expected !== '0'">
            <option v-for="t in types" :key="t">{{ t }}</option>
          </select></label
        >
        <label
          >关联路线<select v-model="draft.route" @change="useRoute">
            <option value="">自定义</option>
            <option
              v-for="r in routes"
              :key="r.id"
              :value="r.id"
              :disabled="draft.kind === '行程' && r.blocked"
            >
              {{ r.title }} · {{ r.area }} {{ r.blocked ? "（暂停）" : "" }}
            </option>
          </select></label
        >
        <p v-if="selected">
          {{ selected.area }} · {{ selected.km ?? "待核" }} km · v{{
            selected.rev
          }}
          {{
            selected.blocked
              ? "限制通行"
              : selected.conflict
                ? "里程或轨迹待核"
                : "请复查最新公告"
          }}
        </p>
        <label
          >名称<input required v-model="draft.title" maxlength="100"
        /></label>
        <template v-if="draft.kind === '行程'">
          <div class="fields">
            <label
              >出发日期<input
                required
                type="date"
                v-model="draft.date" /></label
            ><label
              >当地时间<input required type="time" v-model="draft.start"
            /></label>
            <label
              >人数<input
                required
                type="number"
                min="1"
                max="50"
                v-model.number="draft.people" /></label
            ><label
              >天数<input
                required
                type="number"
                min="1"
                max="365"
                v-model.number="draft.days"
            /></label>
            <label
              >首日活动小时<input
                required
                type="number"
                min="0.01"
                max="24"
                step="any"
                v-model.number="draft.hours" /></label
            ><label
              >休息分钟<input
                required
                type="number"
                min="0"
                max="600"
                v-model.number="draft.rest"
            /></label></div
        ></template>
        <label v-if="draft.kind === 'GPX'"
          >轨迹文件 · 将上传至个人账号<input
            type="file"
            accept=".gpx"
            @change="pick"
          />{{ draft.gpx ? "已载入轨迹" : "" }}</label
        >
        <label v-if="['行程', '装备'].includes(draft.kind)"
          >装备清单<textarea v-model="draft.gear" maxlength="4000" />
        </label>
        <label
          >内容与备注<textarea
            rows="5"
            maxlength="16000"
            v-model="draft.memo"
          />
        </label>
        <div class="bar">
          <button class="primary" :disabled="busy">保存并同步</button
          ><button type="button" @click="draft = null">取消</button>
        </div>
      </form>
      <template v-else>
        <div class="bar">
          <button class="primary" @click="edit()">＋ 新建记录</button>
          <button @click="showOld = !showOld">导入本机计划</button>
          <select aria-label="筛选记录" v-model="filter">
            <option>全部</option>
            <option v-for="t in types" :key="t">{{ t }}</option>
          </select>
        </div>
        <section v-if="showOld">
          <h3>选择要复制的计划</h3>
          <p v-if="!oldPlans.length">
            当前设备没有可导入计划。请先在原入口保存草稿，App
            需登录对应的本地账号。
          </p>
          <button v-for="(p, i) in oldPlans" :key="i" @click="edit(null, p)">
            {{ p.title }} · {{ p.date || "待定" }}
          </button>
        </section>
        <p v-if="!list.length">
          还没有匹配的同步记录。新建一条，或导入本机计划。
        </p>
        <article v-for="r in list" :key="r.id">
          <small
            >{{ r.body?.kind }} ·
            {{
              r.conflict
                ? "两端修改冲突"
                : r.operation
                  ? "等待上传"
                  : "已同步 · v" + r.rev
            }}</small
          >
          <h2>{{ r.body?.title || "待删除记录" }}</h2>
          <template v-if="r.body">
            <p v-if="r.body.date">
              {{ r.body.date }} {{ r.body.start }} · {{ r.body.people }} 人 ·
              {{ r.body.days }} 天
            </p>
            <p v-if="r.body.route">
              {{ routeFor(r.body.route)?.title }} · 路线 v{{ r.body.routeRev }}
              {{
                routeFor(r.body.route)?.blocked
                  ? "通行受限"
                  : routeFor(r.body.route)?.rev !== r.body.routeRev
                    ? "版本变化，请复核"
                    : ""
              }}
            </p>
            <p v-if="r.body.date">
              首日活动 {{ r.body.hours }} 小时 · 休息 {{ r.body.rest }} 分钟
            </p>
            <p v-if="r.body.gear">装备　{{ r.body.gear }}</p>
            <p>{{ r.body.memo }}</p>
            <button v-if="r.body.gpx" @click="download(r.body)">
              导出 GPX
            </button>
          </template>
          <template v-if="r.conflict">
            <h3>另一台设备的版本</h3>
            <p>
              {{
                r.conflict.body
                  ? [
                      r.conflict.body.title,
                      r.conflict.body.date,
                      r.conflict.body.start,
                      r.conflict.body.people + " 人",
                      r.conflict.body.days + " 天",
                      r.conflict.body.hours + " 小时",
                      r.conflict.body.memo,
                      r.conflict.body.gear,
                    ].join(" ")
                  : "已删除"
              }}
            </p>
            <button v-if="r.body" :disabled="busy" @click="resolve(r, true)">
              保留本机副本
            </button>
            <button :disabled="busy" @click="resolve(r, false)">
              采用服务端版本
            </button>
          </template>
          <div v-else-if="r.body" class="bar">
            <button @click="edit(r)">编辑</button
            ><button :disabled="busy" @click="remove(r)">删除</button>
          </div>
        </article>
      </template></template
    >
  </main>
</template>
<style scoped>
.sync-space {
  max-width: 720px;
  margin: auto;
  padding: calc(20px + env(safe-area-inset-top)) 18px 100px;
  font:
    16px/1.6 system-ui,
    sans-serif;
  color: var(--txt-1, #eef7ee);
  overflow-wrap: anywhere;
}
.sync-space * {
  box-sizing: border-box;
}
.sync-space h1 {
  font-size: 32px;
  margin: 18px 0;
}
.sync-space h2 {
  font-size: 21px;
  margin: 6px 0;
}
.sync-space p {
  white-space: pre-wrap;
  margin: 10px 0;
}
.sync-space a {
  color: inherit;
  text-decoration: none;
}
.sync-space form,
.sync-space section,
.sync-space article {
  border-radius: 19px;
  padding: 18px;
  border: 1px solid #7c95896b;
  background: var(--card, #172823);
  margin: 16px 0;
}
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin: 12px 0;
}
.sync-space input,
.sync-space textarea,
.sync-space select,
.sync-space button {
  display: block;
  font: inherit;
  max-width: 100%;
  min-width: 0;
  border: 1px solid #829c8c90;
  border-radius: 12px;
  color: inherit;
  background: transparent;
  padding: 10px 12px;
}
.sync-space input,
.sync-space textarea,
.sync-space label select {
  width: 100%;
  margin: 5px 0 13px;
}
.sync-space .remember {
  display: flex;
  align-items: center;
  gap: 10px;
}
.sync-space .remember input {
  width: 20px;
  height: 20px;
  margin: 0;
}
.sync-space button {
  cursor: pointer;
  margin: 4px 0;
}
.sync-space button.primary {
  background: var(--accent, #dbfa87);
  color: var(--accent-ink, #102218);
  font-weight: 650;
}
.sync-space button:disabled {
  opacity: 0.55;
}
.fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.sync-space small {
  color: var(--txt-2, #aed1bf);
}
.sync-space [role="status"] {
  font-size: 15px;
  font-weight: 600;
}
</style>
