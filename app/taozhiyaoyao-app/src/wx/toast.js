/** Toast / Loading / Modal —— 用 DOM 实现，样式对齐小程序观感 */
let toastEl = null
let loadingEl = null

function ensureToast() {
  if (toastEl) return toastEl
  toastEl = document.createElement('div')
  toastEl.className = 'wx-toast'
  document.body.appendChild(toastEl)
  return toastEl
}

export function toast(opts = {}) {
  const title = typeof opts === 'string' ? opts : opts.title || ''
  const icon = opts.icon || 'success'
  const duration = opts.duration || 1500
  const el = ensureToast()
  el.innerHTML = `${icon !== 'none' ? `<div class="wx-toast-icon">${icon === 'success' ? '✓' : '!'}</div>` : ''}<div>${title}</div>`
  el.classList.add('show')
  clearTimeout(el._t)
  el._t = setTimeout(() => el.classList.remove('show'), duration)
  if (opts.success) setTimeout(() => opts.success({ errMsg: 'showToast:ok' }), duration)
}

export function showLoading(opts = {}) {
  toast(opts) // 先兼容，避免旧代码依赖
  const el = ensureToast()
  el.innerHTML = `<div class="wx-toast-icon spin">◌</div><div>${opts.title || '加载中'}</div>`
  el.classList.add('show')
  if (loadingEl) clearTimeout(loadingEl)
}

export function hideLoading() {
  const el = ensureToast()
  el.classList.remove('show')
  clearTimeout(el._t)
}

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

let modalEl = null

function closeModal() {
  if (!modalEl) return
  const el = modalEl
  modalEl = null
  el.classList.remove('show')
  setTimeout(() => { try { el.remove() } catch (e) {} }, 180)
}

/**
 * wx.showModal —— DOM 弹窗（对齐小程序观感）
 * ------------------------------------------------------------------
 * 早先的实现直接调 window.confirm：在 Capacitor WebView 里弹的是系统原生对话框，
 * 既卡渲染线程、又和全站设计体系完全脱节（而且自动化测试会被阻塞）。
 * 这里改成非阻塞的 DOM 弹窗，回调 / Promise 语义与小程序一致：
 *   success({ confirm, cancel })、fail、complete，showCancel:false 只留确定。
 */
export function showModal(opts = {}) {
  return new Promise((resolve) => {
    if (modalEl) closeModal()

    const title = opts.title || ''
    const content = opts.content || ''
    const showCancel = opts.showCancel !== false
    const cancelText = opts.cancelText || '取消'
    const confirmText = opts.confirmText || '确定'
    const confirmColor = opts.confirmColor || 'var(--accent)'

    const el = document.createElement('div')
    el.className = 'wx-modal'
    el.innerHTML =
      '<div class="wx-modal-mask"></div>' +
      '<div class="wx-modal-box">' +
        (title ? `<div class="wx-modal-title">${escapeHtml(title)}</div>` : '') +
        (content ? `<div class="wx-modal-content">${escapeHtml(content)}</div>` : '') +
        '<div class="wx-modal-btns">' +
          (showCancel ? `<button type="button" class="wx-modal-btn cancel">${escapeHtml(cancelText)}</button>` : '') +
          `<button type="button" class="wx-modal-btn confirm" style="color:${confirmColor}">${escapeHtml(confirmText)}</button>` +
        '</div>' +
      '</div>'
    document.body.appendChild(el)
    modalEl = el
    requestAnimationFrame(() => el.classList.add('show'))

    let settled = false
    const done = (confirm) => {
      if (settled) return
      settled = true
      closeModal()
      const res = { confirm: confirm, cancel: !confirm, errMsg: 'showModal:ok' }
      if (confirm) {
        if (opts.success) opts.success(res)
      } else if (opts.fail) {
        opts.fail(res)
      }
      if (opts.complete) opts.complete(res)
      resolve(res)
    }

    el.querySelector('.wx-modal-mask').addEventListener('click', () => { if (showCancel) done(false) })
    const cb = el.querySelector('.wx-modal-btn.cancel')
    if (cb) cb.addEventListener('click', () => done(false))
    el.querySelector('.wx-modal-btn.confirm').addEventListener('click', () => done(true))
  })
}

/**
 * 可编辑弹窗（wx.showModal({ editable: true })）
 * 小程序用它当"单行输入框"用；这里同样用 DOM 弹窗 + 输入框，避免 window.prompt
 * 在 WebView 里的原生阻塞。用户点取消 → confirm:false，与小程序一致。
 */
export function showEditableModal(opts = {}) {
  return new Promise((resolve) => {
    if (modalEl) closeModal()

    const title = opts.title || '请输入'
    const placeholder = opts.placeholderText || ''
    const cancelText = opts.cancelText || '取消'
    const confirmText = opts.confirmText || '确定'
    const confirmColor = opts.confirmColor || 'var(--accent)'

    const el = document.createElement('div')
    el.className = 'wx-modal'
    el.innerHTML =
      '<div class="wx-modal-mask"></div>' +
      '<div class="wx-modal-box">' +
        (title ? `<div class="wx-modal-title">${escapeHtml(title)}</div>` : '') +
        `<input class="wx-modal-input" placeholder="${escapeHtml(placeholder)}" />` +
        '<div class="wx-modal-btns">' +
          `<button type="button" class="wx-modal-btn cancel">${escapeHtml(cancelText)}</button>` +
          `<button type="button" class="wx-modal-btn confirm" style="color:${confirmColor}">${escapeHtml(confirmText)}</button>` +
        '</div>' +
      '</div>'
    document.body.appendChild(el)
    modalEl = el
    requestAnimationFrame(() => el.classList.add('show'))

    const input = el.querySelector('.wx-modal-input')
    setTimeout(() => { try { input.focus() } catch (e) {} }, 60)

    let settled = false
    const done = (confirm) => {
      if (settled) return
      settled = true
      const text = confirm ? input.value : ''
      closeModal()
      const res = { confirm: confirm, cancel: !confirm, content: text, errMsg: 'showModal:ok' }
      if (confirm) {
        if (opts.success) opts.success(res)
      } else if (opts.fail) {
        opts.fail(res)
      }
      if (opts.complete) opts.complete(res)
      resolve(res)
    }

    el.querySelector('.wx-modal-mask').addEventListener('click', () => done(false))
    el.querySelector('.wx-modal-btn.cancel').addEventListener('click', () => done(false))
    el.querySelector('.wx-modal-btn.confirm').addEventListener('click', () => done(true))
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true) })
  })
}

/**
 * 动作面板（wx.showActionSheet）
 * 小程序里是底部弹出的选项列表，这里用同形态的 DOM 面板，保留 success/fail 回调语义。
 */
let sheetEl = null
export function showActionSheet(opts = {}) {
  return new Promise((resolve, reject) => {
    const items = Array.isArray(opts.itemList) ? opts.itemList : []
    if (!items.length) {
      const err = { errMsg: 'showActionSheet:fail itemList is empty' }
      opts.fail && opts.fail(err)
      reject(err)
      return
    }
    if (sheetEl) sheetEl.remove()
    sheetEl = document.createElement('div')
    sheetEl.className = 'wx-sheet'
    sheetEl.innerHTML =
      `<div class="wx-sheet-mask"></div><div class="wx-sheet-body">` +
      items.map((t, i) => `<button type="button" class="wx-sheet-item" data-i="${i}">${String(t)}</button>`).join('') +
      `<button type="button" class="wx-sheet-cancel">取消</button></div>`
    document.body.appendChild(sheetEl)

    const close = () => { if (sheetEl) { sheetEl.remove(); sheetEl = null } }
    sheetEl.querySelector('.wx-sheet-mask').onclick = cancel
    sheetEl.querySelector('.wx-sheet-cancel').onclick = cancel
    sheetEl.querySelectorAll('.wx-sheet-item').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.getAttribute('data-i'))
        close()
        const res = { tapIndex: idx, errMsg: 'showActionSheet:ok' }
        opts.success && opts.success(res)
        resolve(res)
      }
    })

    function cancel() {
      close()
      const err = { errMsg: 'showActionSheet:fail cancel' }
      opts.fail && opts.fail(err)
      reject(err)
    }
  })
}
