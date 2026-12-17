// sync-web.js —— Web 端「行程草稿 → 同步账号」桥接层
//
// 目的：让 Web 静态页的行程草稿（原只存 localStorage `trip:<routeId>`）
//       也能登录同步账号、push 到云端、跨端恢复，与 App 共用同一数据。
//
// 设计约束（不引入新 bug）：
//  1. 不改 sync/client.js（App 与测试共用），只复用其 request/createClient。
//  2. 草稿始终先落 localStorage 再尝试同步；同步失败不丢本地数据，明确报错。
//  3. 未登录时点「同步」才弹登录框；登录态存 sessionStorage（关页即失效，安全）。
//  4. 端点复用约定：同源 /api/sync，若页面用绝对地址则由调用方注入。
//
// 用法（在 atlas-v3.js 中）：
//   import { attachSync } from "/sync-web.js";
//   attachSync({ endpoint: "/api/sync", getDraft, setMessage });

let client = null; // createClient 实例
let session = null; // { id, email, token }

const SESSION_KEY = "zenith.sync.session." + location.origin + "/api/sync";

function loadSession() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}
function persistSession(info) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(info));
}
function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

// 错误 → 用户可读中文，隐藏实现细节
function friendlyError(e) {
  const code = e?.status;
  if (code === 400) return "信息有误，请核对日期、时长与字段长度。";
  if (code === 401) return "登录失效或账号不可用，请重新登录。";
  if (code === 403) return "本机实例仅限本地访问。";
  if (code === 409) return "该记录在另一端已更新，已保留冲突待处理。";
  if (code === 413) return "内容过大，请精简后重试。";
  if (code === 422) return "路线受限或版本已变化，请复核后编辑。";
  if (code === 503) return "同步服务暂不可用，请稍后重试。";
  if (e?.name === "AbortError") return "请求超时，请检查网络后重试。";
  if (/failed to fetch|NetworkError|offline/i.test(String(e?.message || e)))
    return "网络不可用，本次仅保存到本机。";
  return e?.message || "同步失败，请稍后重试。";
}

async function login(action, email, password, remember) {
  const { request } = await import("./client.js");
  const info = await request("/api/sync", { action, email, password });
  if (info?.confirm) throw Object.assign(Error("请在邮箱中确认注册后再登录。"), { code: 401 });
  if (!info?.token || !info?.id) throw Error("请检查同步服务地址。");
  session = info;
  if (remember) {
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(info)); }
    catch { /* 隐私模式忽略 */ }
  }
  persistSession(info);
  return info;
}

async function ensureClient() {
  const mod = await import("./client.js");
  const info = session || loadSession();
  if (!info) return null;
  session = info;
  if (!client) client = mod.createClient("/api/sync", info);
  return client;
}

async function logout() {
  const mod = await import("./client.js");
  const token = session?.token;
  session = null;
  client = null;
  clearSession();
  try { localStorage.removeItem(SESSION_KEY); } catch {}
  if (token) mod.request("/api/sync", { action: "logout" }, token).catch(() => {});
}

// 把 Web 草稿字段映射为同步服务 kind:"行程" 的 body
export function toSyncBody(route, draft) {
  return {
    kind: "行程",
    title: route?.title || "",
    route: route?.id || "",
    routeRev: route?.rev || 0,
    date: draft.date || "",
    start: draft.start || "08:00",
    days: Number(draft.days) || 1,
    people: Number(draft.people) || 1,
    hours: Number(draft.hours) || 0,
    rest: Number(draft.rest) || 0,
    memo: draft.memo || "",
    gear: Array.isArray(draft.owned) ? draft.owned.join("、") : (draft.gear || ""),
    gpx: "",
  };
}

// 主入口：在行程草稿页挂载「同步到账号」能力
// opts: { getRoute, getDraft, setMessage } —— 由 atlas-v3.js 提供上下文
export async function attachSync(opts) {
  const mod = await import("./client.js");
  const existing = await ensureClient();
  return {
    mod,
    get session() { return session; },
    get loggedIn() { return !!(session || loadSession()); },
    async login(action, email, password, remember) {
      return login(action, email, password, remember);
    },
    async logout() { await logout(); },
    // 保存一次行程：先落本地（由调用方负责），再推云端。
    // 稳定 ID：同一路线复用同一 itemId，编辑走 expected=rev 更新，不产生重复记录。
    async push(route, draft) {
      const c = await ensureClient();
      if (!c) throw Object.assign(Error("请先登录同步账号。"), { needLogin: true });
      const body = toSyncBody(route, draft);
      const rid = route?.id || "";
      const TRIP_KEY = "zenith.sync.tripmap." + location.origin;
      let map = {};
      try { map = JSON.parse(localStorage.getItem(TRIP_KEY) || "{}"); } catch {}
      const entry = map[rid];
      const id = entry?.itemId || mod.uuid();
      const expected = entry?.rev != null ? String(entry.rev) : "0";
      // 内容未变时跳过推送，避免无意义版本递增。
      const bodyKey = JSON.stringify(body);
      if (entry?.itemId && entry.bodyKey === bodyKey) {
        return { id, rev: entry.rev, skipped: true };
      }
      await c.save(body, id, expected);
      await c.sync();
      const rows = await c.read();
      const rev = (rows[id] && rows[id].rev) || 0;
      map[rid] = { itemId: id, rev, bodyKey };
      try { localStorage.setItem(TRIP_KEY, JSON.stringify(map)); } catch {}
      return { id, rev, skipped: false };
    },
    async pullAll() {
      const c = await ensureClient();
      if (!c) return [];
      await c.sync();
      const rows = await c.read();
      return Object.values(rows)
        .filter((r) => r.body?.kind === "行程")
        .map((r) => ({ id: r.id, rev: r.rev, body: r.body, conflict: !!r.conflict }));
    },
    friendlyError,
  };
}

// 供 atlas-v3.js 同步引用 endpoint 常量
export const SYNC_ENDPOINT = "/api/sync";
