/**
 * wx.cloud 适配层（App / H5 端）
 * ------------------------------------------------------------------
 * 沿用小程序那套「单文档全量快照」口径，避免两套逻辑漂移：
 *   本地是真相源 → 云端是全量快照 → 启动时下拉合并
 * 与产品「离线优先」一致：没配云端端点就纯本地跑，不报错、不卡流程。
 *
 * 若要接真云端，在 src/config.js 里填 cloud.endpoint（CloudBase HTTP API 或自建网关），
 * 接口形状与小程序端完全一致，业务代码不用改。
 */
import { CFG } from '../config.js'

const SNAP_KEY = '__cloud_snapshot__'
const QUEUE_KEY = '__cloud_queue__'

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(`tzyy:${key}`)
    return raw ? JSON.parse(raw).v : fallback
  } catch (e) {
    return fallback
  }
}
function writeJSON(key, value) {
  try {
    localStorage.setItem(`tzyy:${key}`, JSON.stringify({ v: value }))
  } catch (e) {}
}

let env = ''
let ready = false

function snapshot() {
  return readJSON(SNAP_KEY, {})
}
function saveSnapshot(obj) {
  writeJSON(SNAP_KEY, obj)
}

/** 待上推队列：离线期间的写先排队，联网后重试 */
function enqueue(op) {
  // 端点为空时这个队列永远排不出去（flush 第一行就直接 return 0），
  // 只是让 localStorage 里堆一条越积越多、谁也发不出去的写记录。直接不排。
  if (!CFG.cloud.endpoint) return
  const q = readJSON(QUEUE_KEY, [])
  q.push({ ...op, at: Date.now() })
  writeJSON(QUEUE_KEY, q.slice(-50))
}

async function remoteCall(name, data) {
  if (!CFG.cloud.endpoint) return null
  try {
    const r = await fetch(CFG.cloud.endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ env, name, data }),
    })
    return await r.json()
  } catch (e) {
    return null // 网络失败：静默降级
  }
}

export const cloud = {
  init(opts = {}) {
    env = opts.env || CFG.cloud.env || ''
    ready = true
    // 有网就尝试清空待上推队列
    this.flush()
    return {}
  },
  /** 云函数调用：无端点时返回离线标记，业务侧按 ok=false 走本地分支 */
  callFunction(opts = {}) {
    const p = (async () => {
      const res = await remoteCall(opts.name, opts.data)
      if (res && res.result !== undefined) {
        return { result: res.result, errMsg: 'cloud.callFunction:ok' }
      }
      enqueue({ type: 'callFunction', name: opts.name, data: opts.data })
      return { result: { ok: false, offline: true }, errMsg: 'cloud.callFunction:offline' }
    })()
    return dual(p, opts)
  },
  database() {
    return {
      collection(name) {
        return {
          doc(id) {
            return {
              get(opts = {}) {
                const local = (snapshot()[name] || {})[id] || null
                // 未配端点 → 纯本地读缓存；配了端点 → 远端优先，失败回落本地。
                // ⚠️ 早期实现只读本地快照，导致跨设备拉取形同虚设：B 设备读到的
                // 只是「本机上次写入的镜像」，永远看不到 A 设备的新数据。
                if (!CFG.cloud.endpoint) {
                  return dual(Promise.resolve({ data: local, errMsg: 'document.get:local' }), opts)
                }
                return dual(
                  remoteCall('snapshotGet', { name, id })
                    .then((res) => {
                      const remote = res && res.result ? res.result.data : null
                      if (remote) {
                        const s = snapshot()
                        s[name] = s[name] || {}
                        s[name][id] = remote
                        saveSnapshot(s)
                        return { data: remote, errMsg: 'document.get:remote' }
                      }
                      return { data: local, errMsg: 'document.get:local-no-remote' }
                    })
                    .catch(() => ({ data: local, errMsg: 'document.get:local-fallback' })),
                  opts
                )
              },
              set(opts = {}) {
                const s = snapshot()
                s[name] = s[name] || {}
                s[name][id] = opts.data
                saveSnapshot(s)
                enqueue({ type: 'set', name, id, data: opts.data })
                remoteCall('snapshotSet', { name, id, data: opts.data })
                return dual(Promise.resolve({ errMsg: 'document.set:ok' }), opts)
              },
              update(opts = {}) {
                const s = snapshot()
                s[name] = s[name] || {}
                s[name][id] = { ...(s[name][id] || {}), ...opts.data }
                saveSnapshot(s)
                enqueue({ type: 'update', name, id, data: opts.data })
                remoteCall('snapshotUpdate', { name, id, data: opts.data })
                return dual(Promise.resolve({ errMsg: 'document.update:ok' }), opts)
              },
              remove(opts = {}) {
                const s = snapshot()
                if (s[name]) delete s[name][id]
                saveSnapshot(s)
                remoteCall('snapshotRemove', { name, id })
                return dual(Promise.resolve({ errMsg: 'document.remove:ok' }), opts)
              },
            }
          },
        }
      },
    }
  },
  /** 联网时把队列里的写重放一次；失败就留在队列里，下次再试 */
  async flush() {
    if (!CFG.cloud.endpoint) return 0
    const q = readJSON(QUEUE_KEY, [])
    if (!q.length) return 0
    let done = 0
    for (const op of q) {
      const res = await remoteCall(op.type === 'callFunction' ? op.name : 'snapshotOp', op)
      if (res) done++
      else break
    }
    writeJSON(QUEUE_KEY, q.slice(done))
    return done
  },
  isReady: () => ready,
  env: () => env,
  /**
   * 本适配层「究竟配没配云端」—— 判据只有 endpoint 一个，留空即纯本地。
   *
   * 必须对外暴露，因为上层 utils/cloud.js 的 isCloudEnabled() 只检查
   * 「wx.cloud 存在 + CLOUD_ENV 非空」。而 CLOUD_ENV 是**小程序**的环境 id，
   * 在 App 里同样有值 —— 两处判据不一致，会把「纯本地」误判成「已开通」。
   */
  isRemoteConfigured: () => !!CFG.cloud.endpoint,
}

function dual(promise, opts = {}) {
  const { success, fail, complete } = opts
  promise
    .then((r) => {
      success && success(r)
      complete && complete(r)
    })
    .catch((e) => {
      fail && fail(e)
      complete && complete(e)
    })
  return promise
}

export default cloud
