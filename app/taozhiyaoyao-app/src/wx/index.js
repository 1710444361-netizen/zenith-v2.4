/**
 * wx API 浏览器适配层
 * ------------------------------------------------------------------
 * 目的：让小程序里的纯逻辑（utils/*.js）一行不改地跑在 App / H5 上。
 * 设计原则与产品定位一致：离线优先、降级不报错。
 *   - 能本地做的（storage）永远本地做
 *   - 需要网络的（cloud / request）失败时静默降级为本地结果，绝不抛错打断流程
 */
import { toast, showLoading, hideLoading, showModal, showEditableModal, showActionSheet } from './toast.js'
import { cloud } from './cloud.js'

/**
 * wx.chooseMessageFile + wx.getFileSystemManager 的 Web 等价物。
 * 小程序那条路径是「从聊天记录里挑一个 .gpx 文件 → readFileSync 读成文本」；
 * Web / App 里用 <input type="file"> 选本地文件、FileReader 读文本，
 * 读到的内容先放进这个虚拟文件表，readFileSync 再按 path 取回来，
 * 这样页面逻辑（按内容校验 `<gpx`、失败给引导）可以一行不改地复用。
 */
const virtualFiles = new Map()
let fileSeq = 0

function chooseMessageFile(opts = {}) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.gpx,application/gpx+xml,application/xml,text/xml,text/plain'
  input.style.display = 'none'
  document.body.appendChild(input)
  let settled = false
  input.onchange = () => {
    const f = input.files && input.files[0]
    input.remove()
    if (!f) {
      opts.fail && opts.fail({ errMsg: 'chooseMessageFile:fail cancel' })
      return
    }
    const path = `web-file://${++fileSeq}`
    const reader = new FileReader()
    reader.onload = () => {
      virtualFiles.set(path, String(reader.result || ''))
      settled = true
      opts.success && opts.success({ tempFiles: [{ path, name: f.name, size: f.size }] })
    }
    reader.onerror = () => {
      input.remove()
      opts.fail && opts.fail({ errMsg: 'chooseMessageFile:fail read error' })
    }
    reader.readAsText(f)
  }
  // 用户直接关掉选择框时不会触发 change，给一个兜底失败（延迟判定）
  window.addEventListener('focus', function onFocus() {
    window.removeEventListener('focus', onFocus)
    setTimeout(() => {
      if (!settled && !input.files) {
        input.remove()
        opts.fail && opts.fail({ errMsg: 'chooseMessageFile:fail cancel' })
      }
    }, 400)
  }, { once: true })
  input.click()
}

const fileSystemManager = {
  readFileSync(path) {
    if (!virtualFiles.has(path)) throw new Error('readFileSync:fail no such file')
    return virtualFiles.get(path)
  },
  readFile(opts = {}) {
    try {
      const data = fileSystemManager.readFileSync(opts.filePath)
      opts.success && opts.success({ data })
    } catch (e) {
      opts.fail && opts.fail({ errMsg: 'readFile:fail' })
    }
  },
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v)

/** 同时支持 callback 风格与 Promise 风格，小程序两种都在用 */
function dual(promise, opts = {}) {
  const { success, fail, complete } = opts
  promise
    .then((res) => {
      success && success(res)
      complete && complete(res)
    })
    .catch((err) => {
      fail && fail(err)
      complete && complete(err)
    })
  if (opts.__promise) return promise
}

const storage = {
  _k: (k) => `tzyy:${k}`,
  setStorageSync(key, value) {
    try {
      localStorage.setItem(this._k(key), JSON.stringify({ v: value }))
    } catch (e) {
      /* 配额满或隐私模式：静默失败，产品是离线优先，不能因为存不下就崩 */
    }
  },
  getStorageSync(key) {
    try {
      const raw = localStorage.getItem(this._k(key))
      if (raw === null) return ''
      const parsed = JSON.parse(raw)
      return parsed && 'v' in parsed ? parsed.v : ''
    } catch (e) {
      return ''
    }
  },
  removeStorageSync(key) {
    try {
      localStorage.removeItem(this._k(key))
    } catch (e) {}
  },
  clearStorageSync() {
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('tzyy:'))
        .forEach((k) => localStorage.removeItem(k))
    } catch (e) {}
  },
  setStorage(opts) {
    this.setStorageSync(opts.key, opts.data)
    return dual(Promise.resolve({ errMsg: 'setStorage:ok' }), opts)
  },
  getStorage(opts) {
    const data = this.getStorageSync(opts.key)
    return dual(Promise.resolve({ data, errMsg: 'getStorage:ok' }), opts)
  },
  /** 存储概览：backup.summary() 靠它算「已用 / 上限」。
   *  小程序的 currentSize / limitSize 单位是 KB；这里按 localStorage 字符数折半估算
   *  （UTF-16 常见字符 2 字节 → 1KB≈512 字符），只用于给用户一个量级感，不求精确。 */
  getStorageInfoSync() {
    const keys = []
    let chars = 0
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith(this._k('')))
        .forEach((k) => {
          keys.push(k.slice(this._k('').length))
          chars += (localStorage.getItem(k) || '').length
        })
    } catch (e) {}
    return { keys, currentSize: Math.round(chars / 512), limitSize: 10240 }
  },
  getStorageInfo(opts = {}) {
    return dual(Promise.resolve({ ...this.getStorageInfoSync(), errMsg: 'getStorageInfo:ok' }), opts)
  },
}

let nav = null // 由 router 注入
export function injectRouter(router) {
  nav = router
}

function navigate(kind, opts = {}) {
  const url = String(opts.url || '').replace(/^\//, '')
  if (!nav) return
  switch (kind) {
    case 'navigateTo':
      nav.push('/' + url)
      break
    case 'redirectTo':
      nav.replace('/' + url)
      break
    case 'switchTab':
      nav.push('/' + url)
      break
    case 'navigateBack':
      nav.back()
      break
    case 'reLaunch':
      nav.replace('/' + url)
      break
  }
}

export const wx = {
  // —— 存储 ——
  ...storage,

  // —— 交互反馈 ——
  showToast: (opts) => toast(opts),
  showLoading: (opts) => showLoading(opts),
  hideLoading: () => hideLoading(),
  // 小程序用 editable:true 当单行输入框，这里分流到 prompt 实现
  showModal: (opts) => (opts && opts.editable ? showEditableModal(opts) : showModal(opts)),
  // 取消时内部 Promise 会 reject；页面普遍只挂 fail 回调不接 Promise，
  // 这里补一个空 catch，避免「用户点了取消」在控制台变成 unhandledrejection。
  showActionSheet: (opts) => {
    const p = showActionSheet(opts)
    p.catch(() => {})
    return p
  },
  hideToast: () => {},

  // —— 导航 ——
  navigateTo: (o) => navigate('navigateTo', o),
  redirectTo: (o) => navigate('redirectTo', o),
  switchTab: (o) => navigate('switchTab', o),
  navigateBack: (o) => navigate('navigateBack', o),
  reLaunch: (o) => navigate('reLaunch', o),
  setNavigationBarTitle: ({ title }) => {
    if (title) document.title = title
  },

  // —— 网络：统一走 fetch，失败静默降级 ——
  request(opts = {}) {
    const p = fetch(opts.url, {
      method: (opts.method || 'GET').toUpperCase(),
      headers: opts.header || opts.headers,
      body: opts.data ? JSON.stringify(opts.data) : undefined,
    })
      .then(async (r) => ({
        statusCode: r.status,
        data: await r.json().catch(() => null),
      }))
      .catch((err) => {
        throw err
      })
    return dual(p, opts)
  },

  // —— 云开发：有配置走 HTTP API，没配置走本地快照，绝不报错 ——
  cloud,

  // —— 设备与系统 ——
  getSystemInfoSync: () => ({
    platform: /iPhone|iPad|Android/i.test(navigator.userAgent) ? 'mobile' : 'devtools',
    system: navigator.userAgent,
    windowWidth: window.innerWidth,
    windowHeight: window.innerHeight,
    pixelRatio: window.devicePixelRatio || 1,
    SDKVersion: '3.0.0',
  }),
  getWindowInfo: () => ({
    pixelRatio: window.devicePixelRatio || 1,
    windowWidth: window.innerWidth,
    windowHeight: window.innerHeight,
    statusBarHeight: 0,
    safeArea: { top: 0, bottom: window.innerHeight },
  }),
  getNetworkType: (opts = {}) =>
    dual(Promise.resolve({ networkType: navigator.onLine ? 'wifi' : 'none' }), opts),
  onNetworkStatusChange: () => {},
  vibrateShort: () => navigator.vibrate && navigator.vibrate(15),
  makePhoneCall: ({ phoneNumber }) => {
    window.location.href = `tel:${phoneNumber}`
  },
  setClipboardData: ({ data }) => {
    navigator.clipboard && navigator.clipboard.writeText(String(data))
  },
  /** 恢复备份时「从剪贴板读取」。浏览器读剪贴板要用户手势 + 权限，
   *  失败时按小程序约定回调 fail，页面自己会提示「读取剪贴板失败」。 */
  getClipboardData: (opts = {}) => {
    const p = (navigator.clipboard && navigator.clipboard.readText
      ? navigator.clipboard.readText()
      : Promise.reject(new Error('clipboard unsupported'))
    )
      .then((data) => ({ data: String(data || '') }))
      .catch((e) => {
        toast({ title: '读取剪贴板失败，请手动粘贴', icon: 'none' })
        throw e
      })
    return dual(p, opts)
  },
  getLocation: (opts = {}) =>
    dual(
      new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            resolve({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
              altitude: pos.coords.altitude || 0,
            }),
          (err) => reject(err),
          { enableHighAccuracy: true, timeout: 10000 }
        )
      }),
      opts
    ),

  // —— 小程序专属、Web 无对等能力：给出可读提示而不是崩 ——
  scanCode: () => toast({ title: '当前环境不支持扫码', icon: 'none' }),
  chooseImage: (opts = {}) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = () => {
      const f = input.files[0]
      if (f) opts.success && opts.success({ tempFilePaths: [URL.createObjectURL(f)] })
    }
    input.click()
  },
  /** chooseMedia（上传头像用）：接口形状与 chooseImage 不同 —— 回的是 tempFiles */
  chooseMedia: (opts = {}) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = () => {
      const f = input.files[0]
      if (!f) return
      const url = URL.createObjectURL(f)
      opts.success && opts.success({
        tempFiles: [{ tempFilePath: url, size: f.size, fileType: 'image' }],
        type: 'image',
      })
    }
    input.click()
  },
  // 小程序文件系统里的「用户目录」在 Web 没有对等概念，给个虚拟前缀即可
  env: { USER_DATA_PATH: 'tzyy-user-data' },
  // TabBar 角标：App 用的是自绘 TabBar，没有原生角标，通知中心的未读数由页面自己渲染
  setTabBarBadge: () => {},
  removeTabBarBadge: () => {},
  setNavigationBarColor: () => {},
  setBackgroundColor: () => {},
  onThemeChange: () => {},
  offThemeChange: () => {},
  // —— 文件：GPX 轨迹导入走这条路径（对应小程序的"从聊天记录选文件"） ——
  chooseMessageFile,
  getFileSystemManager: () => fileSystemManager,
  canIUse: () => true,
  getApp: () => ({}),
  login: (opts = {}) => dual(Promise.resolve({ code: 'web-mock-code' }), opts),
  getUserProfile: (opts = {}) =>
    dual(Promise.resolve({ userInfo: { nickName: '户外用户', avatarUrl: '' } }), opts),
}

// 挂到 window，让直接引用全局 wx 的小程序代码也能跑
if (typeof window !== 'undefined') {
  window.wx = wx
}
export default wx
