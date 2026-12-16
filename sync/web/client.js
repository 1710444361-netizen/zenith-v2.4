// The browser and Capacitor use the same wire format and durable outbox.
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const bits = crypto.getRandomValues(new Uint8Array(1))[0] & 15;
    return (c === "x" ? bits : (bits & 3) | 8).toString(16);
  });
}
export async function request(endpoint, input, token) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(input),
      signal: controller.signal,
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
    });
    const result = await res.json();
    if (res.status === 409 && result.conflict) return result;
    if (!res.ok)
      throw Object.assign(Error(result.error || "同步请求失败"), {
        status: res.status,
      });
    return result;
  } finally {
    clearTimeout(timer);
  }
}
function openStore() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("zenith-expedition-v1", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("accounts");
    r.onerror = () => reject(r.error);
    r.onsuccess = () => resolve(r.result);
  });
}
export const version = (row) => row?.operation || String(row?.rev ?? 0);
export function createClient(endpoint, session) {
  const db = openStore();
  const key = [endpoint, session.id];
  async function transact(update) {
    const connection = await db;
    return new Promise((resolve, reject) => {
      const tx = connection.transaction(
        "accounts",
        update ? "readwrite" : "readonly",
      );
      const store = tx.objectStore("accounts");
      const read = store.get(key);
      let state;
      read.onsuccess = () => {
        state = read.result || {};
        if (update) {
          try {
            update(state);
            store.put(state, key);
          } catch (err) {
            tx.abort();
            reject(err);
          }
        }
      };
      tx.oncomplete = () => resolve(state);
      tx.onabort = () => reject(tx.error || Error("本机存储失败"));
    });
  }
  function save(body, id = uuid(), expected = "0") {
    return transact((state) => {
      if (version(state[id]) !== expected || state[id]?.conflict)
        throw Error("记录已有更新，请重新打开核对");
      state[id] = { id, body, rev: state[id]?.rev ?? 0, operation: uuid() };
    });
  }
  function resolveConflict(id, operation, keep) {
    return transact((state) => {
      const row = state[id];
      if (!row?.conflict || row.operation !== operation)
        throw Error("冲突已变化，请刷新");
      if (keep && row.body) {
        const copy = uuid();
        state[copy] = {
          id: copy,
          rev: 0,
          body: { ...row.body, title: row.body.title.slice(0, 92) + " · 副本" },
          operation: uuid(),
        };
      }
      state[id] = row.conflict;
    });
  }
  async function exchange() {
    const send = (input) => request(endpoint, input, session.token);
    const local = await transact();
    const rejected = [];
    for (const row of Object.values(local)) {
      if (!row.operation || row.conflict) continue;
      const { id, rev: base, body, operation } = row;
      let result;
      try {
        result = await send({
          action: "push",
          change: { id, base, body, operation },
        });
      } catch (e) {
        if (![400, 422, 413].includes(e.status)) throw e;
        rejected.push(e.message);
        continue;
      }
      if (result.conflict) continue;
      if (!Number.isInteger(result.rev)) throw Error("服务返回异常");
      await transact((state) => {
        const latest = state[id];
        if (latest?.operation === operation)
          state[id] = { id, body, rev: result.rev };
        else if (latest?.rev === base && latest.operation)
          latest.rev = result.rev;
      });
    }
    const known = Object.fromEntries(
      Object.values(await transact()).map((row) => [row.id, row.rev]),
    );
    const { items } = await send({ action: "pull", known });
    if (!Array.isArray(items)) throw Error("服务返回异常");
    await transact((state) => {
      for (const remote of items) {
        const row = state[remote.id];
        if (!row) {
          state[remote.id] = remote;
          continue;
        }
        if (row.rev >= remote.rev) continue;
        if (row.operation) {
          if (!row.conflict || row.conflict.rev < remote.rev)
            row.conflict = remote;
        } else state[remote.id] = remote;
      }
    });
    if (rejected.length) throw Error(rejected[0]);
  }
  let running;
  function sync() {
    if (!running)
      running = exchange().finally(() => {
        running = null;
      });
    return running;
  }
  return {
    read: () => transact(),
    save,
    resolveConflict,
    sync,
    close: async () => {
      (await db).close();
    },
  };
}
