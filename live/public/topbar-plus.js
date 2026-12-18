/*! ZENITH topbar-plus
 * 1) 美化右上角功能栏（应用壳顶栏右侧区、旧版静态页头部、商城页头部）。
 * 2) 在功能栏加入「AI 助手」入口：应用壳页打开已有的 React「ZENITH 探险向导」；
 *    没有向导的页面（静态页/商城页）新建一个同款探险向导，调用真实 /api/knowledge/ask，
 *    绝不伪造回答。
 * 零侵入：不改 Next 编译产物；兼容 React 水合重建（MutationObserver 自愈）与旧版静态页。
 */
(function () {
  'use strict';

  var STYLE_ID = 'zn-topbar-plus-style';
  var AI_ATTR = 'data-zn-ai';

  var BOT_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="3"></rect>' +
    '<path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg>';

  var COMPASS_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="10"></circle>' +
    '<path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"></path></svg>';

  var SPARK_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"></path>' +
    '<path d="M20 2v4"></path><path d="M22 4h-4"></path><circle cx="4" cy="20" r="2"></circle></svg>';

  var X_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>';

  var SEND_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="m5 12 7-7 7 7"></path><path d="M12 19V5"></path></svg>';

  var CHAT_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"></path></svg>';

  var SPIN_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="zn-guide-spin" aria-hidden="true">' +
    '<path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>';

  var CSS =
    /* ---- shared AI entry pill ---- */
    '.zn-ai-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;padding:0 13px;' +
    'border-radius:999px;border:1px solid transparent;background:var(--primary,#f0ff24);color:var(--primary-foreground,#08090a);' +
    'font-family:inherit;font-size:12.5px;font-weight:700;letter-spacing:.01em;line-height:1;white-space:nowrap;cursor:pointer;' +
    'text-decoration:none;user-select:none;box-shadow:0 6px 18px rgba(0,0,0,.18);' +
    'transition:transform .18s cubic-bezier(.22,1,.36,1),filter .18s ease,box-shadow .18s ease;}' +
    '.zn-ai-btn:hover{transform:translateY(-1px);filter:brightness(1.05);box-shadow:0 10px 24px rgba(0,0,0,.24);}' +
    '.zn-ai-btn:active{transform:translateY(0) scale(.98);}' +
    '.zn-ai-btn:focus-visible{outline:2px solid var(--foreground,#f5f5f0);outline-offset:2px;}' +
    '.zn-ai-btn svg{width:15px;height:15px;flex:none;}' +
    '@media(max-width:480px){.zn-ai-btn{padding:0 10px;}.zn-ai-btn .zn-ai-label{display:none;}}' +

    /* ---- app-shell topbar ---- */
    'header.app-shell-topbar .zn-right-cluster,header.app-shell-topbar > div > div.flex.shrink-0.items-center.gap-2{' +
    'gap:6px;padding:4px 6px;border-radius:999px;border:1px solid var(--z-hairline,rgba(255,255,255,.08));' +
    'background:var(--z-tile-raised,#1d1d1d);background:color-mix(in srgb,var(--z-tile-raised,#1d1d1d) 76%,transparent);' +
   'box-shadow:0 8px 26px rgba(0,0,0,.22);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);}' +
    'header.app-shell-topbar .zn-right-cluster [role="group"][aria-label="外观主题"],header.app-shell-topbar [role="group"][aria-label="外观主题"]{' +
    'border-color:transparent!important;background:transparent!important;border-radius:999px!important;padding:0!important;gap:2px!important;}' +
    'header.app-shell-topbar [role="group"][aria-label="外观主题"] button{width:28px!important;height:28px!important;border-radius:999px!important;}' +
    'header.app-shell-topbar [role="group"][aria-label="外观主题"] button:not([aria-pressed="true"]):hover{background:var(--z-tile-elevated,#292929)!important;color:var(--foreground,#f5f5f0)!important;}' +
    'header.app-shell-topbar .zn-right-cluster > a.z-btn-round{width:34px;height:34px;border-color:transparent;background:transparent;}' +
    'header.app-shell-topbar .zn-right-cluster > a.z-btn-round:hover{background:var(--z-tile-elevated,#292929);color:var(--foreground,#f5f5f0);}' +
    'header.app-shell-topbar .zn-right-cluster > a.z-avatar{width:34px;height:34px;font-size:12px;' +
    'box-shadow:0 0 0 2px var(--z-frame,#08090a),0 0 0 3.5px var(--z-hairline-strong,rgba(255,255,255,.14));}' +
    'header.app-shell-topbar nav[aria-label="主导航"] .z-pill{transition:color .2s var(--z-ease,cubic-bezier(.22,1,.36,1)),background-color .2s var(--z-ease,cubic-bezier(.22,1,.36,1)),transform .2s var(--z-ease,cubic-bezier(.22,1,.36,1)),box-shadow .2s var(--z-ease,cubic-bezier(.22,1,.36,1));}' +
    'header.app-shell-topbar nav[aria-label="主导航"] .z-pill:hover{transform:translateY(-1px);box-shadow:0 6px 16px rgba(0,0,0,.25);}' +
    'header.app-shell-topbar nav[aria-label="主导航"] .z-pill--active{box-shadow:0 6px 18px rgba(0,0,0,.32);}' +
    'header.app-shell-topbar [role="menu"]{border-radius:22px;border:1px solid var(--z-hairline,rgba(255,255,255,.08));box-shadow:0 24px 60px rgba(0,0,0,.45);}' +
    'header.app-shell-topbar [role="menu"] a[role="menuitem"]{border-radius:14px;}' +

    /* ---- legacy static headers ---- */
    'header.zn-legacy-header .zn-ai-btn{background:#ddfb83;color:#142219;border-color:rgba(221,251,131,.45);box-shadow:0 8px 22px rgba(221,251,131,.12);}' +
    'header.zn-legacy-header .zn-legacy-links{gap:8px!important;}' +
    'header.zn-legacy-header .zn-legacy-links > a:not(.zn-ai-btn){padding:6px 13px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);color:#eef3ec;font-size:14px;line-height:1.25;text-decoration:none;transition:border-color .18s,color .18s,background .18s;}' +
    'header.zn-legacy-header .zn-legacy-links > a:not(.zn-ai-btn):hover{border-color:rgba(221,251,131,.6);background:rgba(221,251,131,.08);color:#ddfb83;}' +
    'header.zn-legacy-header details > summary{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;padding:0;border-radius:999px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.05);color:#eef3ec;cursor:pointer;transition:border-color .18s,color .18s,background .18s;}' +
    'header.zn-legacy-header details > summary:hover{border-color:rgba(221,251,131,.55);color:#ddfb83;background:rgba(221,251,131,.08);}' +
    'header.zn-legacy-header details nav{border-radius:20px;background:rgba(18,32,28,.95);border:1px solid rgba(255,255,255,.16);box-shadow:0 22px 50px rgba(0,0,0,.5);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);padding:10px;gap:6px;}' +
    'header.zn-legacy-header details nav a{border-radius:12px;background:rgba(255,255,255,.05);color:#e9f1ea;transition:background .16s,color .16s;}' +
    'header.zn-legacy-header details nav a:hover{background:rgba(221,251,131,.12);color:#ddfb83;}' +

    /* ---- shop header ---- */
    'header.zs-top .zn-ai-btn{background:#f0ff24;color:#08090a;height:32px;padding:0 12px;font-size:12px;}' +

    /* ---- vanilla assistant widget (new on legacy / shop pages) ---- */
    '.zn-guide{position:fixed;right:16px;left:auto;bottom:16px;z-index:60;width:min(560px,calc(100vw - 32px));pointer-events:none;' +
    'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif;color:#f3f7f1;' +
    '--zg-raised:rgba(30,51,45,.96);--zg-elev:#263d36;--zg-line:rgba(255,255,255,.14);--zg-line-strong:rgba(255,255,255,.24);' +
    '--zg-ink:#f3f7f1;--zg-muted:#a9beb4;--zg-accent:#ddfb83;--zg-accent-ink:#142219;--zg-warn:#ffcb95;--zg-danger:#ff9d8a;}' +
    '@media(min-width:640px){.zn-guide{left:auto;right:24px;bottom:24px;}}' +
    '.zn-guide>*{pointer-events:auto;}' +
    '.zn-guide svg{width:16px;height:16px;background:transparent!important;border-radius:0!important;max-height:none!important;}' +
    '.zn-guide-launch{display:inline-flex;align-items:center;gap:10px;padding:8px 16px 8px 8px;border-radius:999px;' +
    'border:1px solid var(--zg-line-strong);background:var(--zg-raised);color:var(--zg-ink);font:inherit;font-size:13px;font-weight:600;' +
    'line-height:1;cursor:pointer;box-shadow:0 12px 40px rgba(0,0,0,.5);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);' +
    'transition:transform .2s,box-shadow .2s,border-color .2s;}' +
    '.zn-guide-launch:hover{transform:translateY(-2px);border-color:rgba(221,251,131,.55);box-shadow:0 16px 44px rgba(0,0,0,.55);}' +
    '.zn-guide-avatar{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:999px;' +
    'background:var(--zg-accent);color:var(--zg-accent-ink);flex:none;}' +
    '.zn-guide-head .zn-guide-avatar{width:36px;height:36px;}' +
    '.zn-guide-head .zn-guide-avatar svg{width:18px;height:18px;}' +
    '.zn-guide-spark{width:14px!important;height:14px!important;color:var(--zg-accent);flex:none;}' +
    '.zn-guide-panel{overflow:hidden;border-radius:26px;border:1px solid var(--zg-line-strong);background:var(--zg-raised);' +
    'box-shadow:0 20px 60px rgba(0,0,0,.55);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);' +
    'animation:zn-guide-in .28s cubic-bezier(.22,1,.36,1) both;}' +
    '@keyframes zn-guide-in{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}' +
    '.zn-guide-head{display:flex;align-items:center;gap:12px;padding:14px 16px 0;}' +
    '.zn-guide-titlebox{min-width:0;flex:1;}' +
    '.zn-guide-title{margin:0!important;font-size:13px;font-weight:650;line-height:1.25;color:var(--zg-ink);}' +
    '.zn-guide-sub{margin:2px 0 0!important;font-size:10px;line-height:1.4;color:var(--zg-muted);letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.zn-guide-close{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:999px;' +
    'border:1px solid var(--zg-line);background:rgba(255,255,255,.04);color:var(--zg-muted);cursor:pointer;flex:none;padding:0;' +
    'transition:color .18s,background .18s;}' +
    '.zn-guide-close:hover{color:var(--zg-ink);background:var(--zg-elev);}' +
    '.zn-guide-msgs{margin-top:8px;max-height:46vh;overflow-y:auto;padding:12px 16px;display:flex;flex-direction:column;gap:12px;scrollbar-width:thin;}' +
    '.zn-guide-row{display:flex;}' +
    '.zn-guide-row.is-user{justify-content:flex-end;}' +
    '.zn-guide-bubble{max-width:88%;border-radius:16px;padding:10px 14px;font-size:13px;line-height:1.6;white-space:pre-wrap;word-break:break-word;}' +
    '.zn-guide-row.is-user .zn-guide-bubble{background:#f3f7f1;color:#10201c;}' +
    '.zn-guide-row.is-ai .zn-guide-bubble{background:var(--zg-elev);color:var(--zg-ink);}' +
    '.zn-guide-meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;}' +
    '.zn-guide-tag{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;border:1px solid var(--zg-line);' +
    'background:rgba(255,255,255,.03);font-size:11px;line-height:1.4;color:var(--zg-muted);}' +
    '.zn-guide-tag.ok{color:#ddfb83;border-color:rgba(221,251,131,.4);}' +
    '.zn-guide-tag.warn{color:#ffcb95;border-color:rgba(255,203,149,.4);}' +
    '.zn-guide-tag.bad{color:#ff9d8a;border-color:rgba(255,157,138,.4);}' +
    '.zn-guide-note{margin:6px 0 0!important;font-size:11px;line-height:1.5;color:var(--zg-warn);}' +
    '.zn-guide-quick{display:flex;flex-wrap:wrap;gap:6px;padding-top:4px;}' +
    '.zn-guide-chip{cursor:pointer;border:1px solid var(--zg-line);background:rgba(255,255,255,.03);color:var(--zg-muted);' +
    'font:inherit;font-size:11px;line-height:1.4;padding:3px 9px;border-radius:999px;transition:border-color .16s,color .16s;}' +
    '.zn-guide-chip:hover{border-color:rgba(221,251,131,.5);color:var(--zg-ink);}' +
    '.zn-guide-busy{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--zg-muted);}' +
    '.zn-guide-busy svg{width:14px;height:14px;color:var(--zg-accent);}' +
    '.zn-guide-spin{animation:zn-guide-spin .9s linear infinite;}' +
    '@keyframes zn-guide-spin{to{transform:rotate(360deg)}}' +
    '.zn-guide-form{display:flex;align-items:center;gap:8px;padding:10px 12px 14px;}' +
    '.zn-guide-field{display:flex;flex:1;min-width:0;align-items:center;gap:8px;border:1px solid var(--zg-line);background:rgba(13,23,21,.75);border-radius:999px;padding:9px 14px;}' +
    '.zn-guide-field svg{color:var(--zg-muted);flex:none;}' +
    '.zn-guide-input{flex:1;min-width:0;border:none!important;background:transparent!important;color:var(--zg-ink)!important;font:inherit;font-size:13px;padding:0!important;outline:none;box-shadow:none!important;}' +
    '.zn-guide-input::placeholder{color:var(--zg-muted);}' +
    '.zn-guide-send{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:999px;border:none;' +
    'background:var(--zg-accent);color:var(--zg-accent-ink);cursor:pointer;flex:none;padding:0;transition:transform .18s,filter .18s,opacity .18s;}' +
    '.zn-guide-send:hover{transform:translateY(-1px);filter:brightness(1.05);}' +
    '.zn-guide-send:disabled{opacity:.4;cursor:not-allowed;}' +
    '.zn-guide-send svg{width:20px;height:20px;}';

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ------------------------------------------------------------------ *
   * Vanilla "ZENITH 探险向导" — built only when a page has no React dock
   * ------------------------------------------------------------------ */
  var GUIDE_INTRO = '我是 ZENITH 探险向导。可以问我装备、风险、地形或路线规划的问题——我会基于知识库真实检索并标注来源，不替你做安全判定。';
  var GUIDE_QUICK = [
    '高原徒步怎么预防急性高山病？',
    '雷暴天气在山上该躲到哪里？',
    '失温的早期症状和现场处置？',
    '过碎石坡如何保护脚踝和膝盖？'
  ];
  var guide = null; // { root, msgs: [...], busy: false, open: false, built: false }

  function ensureGuideState() {
    if (!guide) guide = { root: null, msgs: null, busy: false, open: false, built: false };
    return guide;
  }

  function buildGuideDock() {
    var g = ensureGuideState();
    if (g.built) return g;
    var root = document.getElementById('zn-guide-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'zn-guide-root';
      root.className = 'zn-guide';
      document.body.appendChild(root);
    }
    root.addEventListener('keydown',e=>{if(e.key==='Escape') root.querySelector('.zn-guide-close')?.click();});
    g.root = root;
    g.msgs = [{ role: 'assistant', content: GUIDE_INTRO }];
    g.built = true;
    g.open = false;
    renderGuide();
    return g;
  }

  function renderGuide() {
    var g = ensureGuideState();
    if (!g.root) return;
    if (!g.open) {
      g.root.innerHTML =
        '<button type="button" class="zn-guide-launch" data-zn-ai aria-label="展开 ZENITH 探险向导">' +
        '<span class="zn-guide-avatar">' + COMPASS_ICON + '</span>' +
        '<span>ZENITH 探险向导</span>' +
        '<span class="zn-guide-spark">' + SPARK_ICON + '</span></button>';
      return;
    }

    var html =
      '<div class="zn-guide-panel" role="dialog" aria-label="ZENITH 探险向导">' +
      '<div class="zn-guide-head">' +
      '<span class="zn-guide-avatar">' + COMPASS_ICON + '</span>' +
      '<div class="zn-guide-titlebox">' +
      '<p class="zn-guide-title">ZENITH 探险向导</p>' +
      '<p class="zn-guide-sub">教学资料 · 每次独立检索 · 本页保留 20 轮</p>' +
      '</div>' +
      '<button type="button" class="zn-guide-close" data-zn-guide-close aria-label="收起向导">' + X_ICON + '</button>' +
      '</div>' +
      '<div class="zn-guide-msgs" role="log" aria-live="polite"></div>' +
      '<form class="zn-guide-form" novalidate>' +
      '<div class="zn-guide-field">' + CHAT_ICON +
      '<input class="zn-guide-input" type="text" placeholder="问路线、风险、装备、地形…" aria-label="向 ZENITH 探险向导提问" autocomplete="off">' +
      '</div>' +
      '<button type="submit" class="zn-guide-send" aria-label="发送问题" disabled>' + SEND_ICON + '</button>' +
      '</form>' +
      '</div>';
    g.root.innerHTML = html;
    const panel=g.root.querySelector('.zn-guide-panel');
    panel.style.display='flex';
    panel.style.flexDirection='column';
    panel.style.maxHeight='calc(100dvh - 106px)';
    const tasks=document.createElement('div');
    tasks.style.cssText='display:flex;gap:12px;flex-wrap:wrap;padding:8px 16px;font-size:13px';
    const id=new URLSearchParams(location.search).get('route');
    const suffix=id?'?route='+encodeURIComponent(id):'';
    const latest=[...g.msgs].reverse().find(m=>m.role==='user')?.content || '';
    const links=[['找路线','/routes.html'],['做计划','/plan.html'+suffix],['天气与通行',id?'/routes.html'+suffix+'#weather':'/intelligence'],['装备','/shop.html']];
    for(const [text,href] of links){
      const a=document.createElement('a'); a.textContent=text;a.href=href;a.style.color='inherit';
      tasks.append(a);
    }
    if(latest && !g.busy){
      const search=document.createElement('a');
      search.textContent='按关键词查路线';search.href='/routes.html?q='+encodeURIComponent(latest);search.style.color='inherit';
      tasks.append(search);
      const last=g.msgs.at(-1);
      if(last.meta?.status==='unavailable'){
        const retry=document.createElement('button');
        retry.type='button';retry.textContent='重试';retry.onclick=()=>askGuide(latest);
        tasks.append(retry);
      }
      const clear=document.createElement('button');
      clear.type='button';clear.textContent='清空对话';clear.onclick=()=>{g.msgs=g.msgs.slice(0,1);g.draft='';renderGuide()};
      tasks.append(clear);
    }
    panel.querySelector('form').before(tasks);

    var msgsEl = g.root.querySelector('.zn-guide-msgs');
    var input = g.root.querySelector('.zn-guide-input');
    var sendBtn = g.root.querySelector('.zn-guide-send');

    input.maxLength=200;
    input.value=g.draft||'';
    input.minLength=2;
    g.msgs.forEach(function (m) {
      var row = document.createElement('div');
      row.className = 'zn-guide-row ' + (m.role === 'user' ? 'is-user' : 'is-ai');
      var bub = document.createElement('div');
      bub.className = 'zn-guide-bubble';
      var txt = document.createElement('span');
      txt.textContent = m.content;
      bub.appendChild(txt);
      if (m.meta) {
        var meta = document.createElement('div');
        meta.className = 'zn-guide-meta';
        var statusMap = {
          empty:{label:'未找到依据',cls:'warn'},
          ok: { label: '知识库引用', cls: 'ok' },
          degraded: { label: '摘录模式 · 未用生成模型', cls: 'warn' },
          unavailable: { label: '不可用 · 未编造', cls: 'bad' }
        };
        var st = statusMap[m.meta.status];
        if (st) meta.appendChild(makeTag(st.label, st.cls));
        if (typeof m.meta.hits === 'number') meta.appendChild(makeTag('检索 ' + m.meta.hits + ' 条'));
        if (typeof m.meta.citations === 'number') meta.appendChild(makeTag('引用 ' + m.meta.citations + ' 处'));
        if (m.meta.sourceName) meta.appendChild(makeTag('来源：' + m.meta.sourceName));
        if (meta.childNodes.length) bub.appendChild(meta);
        if (m.meta.note) {
          var note = document.createElement('p');
          note.className = 'zn-guide-note';
          note.textContent = m.meta.note;
          bub.appendChild(note);
        }
      }
      row.appendChild(bub);
      msgsEl.appendChild(row);
    });

    if (g.busy) {
      var busy = document.createElement('div');
      busy.className = 'zn-guide-busy';
      busy.innerHTML = SPIN_ICON + '<span>ZENITH 正在真实检索知识库…</span>';
      msgsEl.appendChild(busy);
    }

    if (g.msgs.length <= 1) {
      var quick = document.createElement('div');
      quick.className = 'zn-guide-quick';
      GUIDE_QUICK.forEach(function (q) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'zn-guide-chip';
        b.setAttribute('data-zn-guide-q', q);
        b.textContent = q;
        quick.appendChild(b);
      });
      msgsEl.appendChild(quick);
    }

    msgsEl.scrollTop = msgsEl.scrollHeight;
    sendBtn.disabled = g.busy || input.value.trim().length<2;

    input.addEventListener('input', function () {
      g.draft=input.value;
      sendBtn.disabled = g.busy || input.value.trim().length<2;
    });
    g.root.querySelector('.zn-guide-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      askGuide(input.value);
    });
    g.root.querySelector('.zn-guide-close').addEventListener('click', function () {
      g.open = false;
      renderGuide();
      g.root.querySelector('.zn-guide-launch').focus();
    });
    msgsEl.addEventListener('click', function (ev) {
      var chip = ev.target && ev.target.closest ? ev.target.closest('[data-zn-guide-q]') : null;
      if (chip) askGuide(chip.getAttribute('data-zn-guide-q'));
    });
    input.focus({preventScroll:true});
  }

  function makeTag(text, cls) {
    var s = document.createElement('span');
    s.className = 'zn-guide-tag' + (cls ? ' ' + cls : '');
    s.textContent = text;
    return s;
  }

  function askGuide(text) {
    var g = ensureGuideState();
    var q = String(text || '').trim();
    if (q.length<2 || g.busy) return;
    g.draft="";
    g.open = true;
    if (!g.msgs) g.msgs = [{ role: 'assistant', content: GUIDE_INTRO }];
    if(g.msgs.length>39) g.msgs.splice(1,2);
    g.msgs.push({ role: 'user', content: q });
    g.busy = true;
    renderGuide();

    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 25000) : null;

    function finish(content, meta) {
      if (timer) clearTimeout(timer);
      g.msgs.push({ role: 'assistant', content: content, meta: meta });
      g.busy = false;
      if(g.open) renderGuide();
    }

    function request() {
      return fetch('/api/knowledge/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, top_k: 5 }),
        signal: ctrl ? ctrl.signal : undefined
      });
    }

    try {
      request().then(function (res) {
        if (!res.ok) {
          finish('知识库服务暂时返回异常（HTTP ' + res.status + '）。请稍后重试。', { status: 'unavailable' });
          return;
        }
        return res.json().then(function (x) {
          var d = x && x.data ? x.data : {};
          var ans = d.answer || {};
          var content = ans.text || '';
          var citations = ans.citations || [];
          var hits = d.hits ? d.hits.length : 0;
          var mode = ans.mode;
          var grounded = ans.grounded === true;
          var status = x && x.status === 'unavailable' ? 'unavailable' : (x && x.status === 'degraded' ? 'degraded' : 'ok');
          var note = status === 'unavailable'
            ? '知识库暂不可用，无法提供有出处的回答。'
            : mode === 'extractive'
              ? '未配置生成模型，已切换为原文摘录模式（不编造回答）。'
              : status === 'degraded'
                ? '服务降级，结果可能不完整。'
                : undefined;
          var display = content && content.trim().length > 0
            ? content
            : (grounded
                ? '检索完成，但没有生成可展示的回答文本。'
                : '没有检索到可支撑该问题的来源，按「无出处不展示结论」未生成回答。');
          finish(display, {
            status: status==='unavailable'?status:!grounded?'empty':mode==='extractive'?'degraded':status,
            sourceName: x && x.source ? x.source.name : undefined,
            hits: hits,
            citations: citations.length,
            note: note
          });
        });
      }).catch(function (err) {
        var aborted = (typeof DOMException !== 'undefined' && err instanceof DOMException && err.name === 'AbortError');
        finish(
          aborted
            ? '知识库请求超过 25 秒未响应，已中止。我没有使用模拟数据替代，也未生成放行结论——可能是网络或供应商不可达。'
            : '知识库请求失败（网络不可达）。我没有使用任何模拟值替代，也未生成结论。',
          { status: 'unavailable' }
        );
      });
    } catch (e) {
      finish('知识库请求失败（网络不可达）。我没有使用任何模拟值替代，也未生成结论。', { status: 'unavailable' });
    }
  }

  function openGuideWidget() {
    var g = buildGuideDock();
    if (!g.open) {
      g.open = true;
      renderGuide();
    } else {
      var inp = g.root ? g.root.querySelector('.zn-guide-input') : null;
      if (inp) { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }
    }
  }

  /* ------------------------------------------------------------------ *
   * Topbar wiring
   * ------------------------------------------------------------------ */
  function focusReactGuideInput() {
    setTimeout(function () {
      var dock = document.querySelector('.app-shell-dock');
      if (!dock) return;
      var el = dock.querySelector('input,textarea');
      if (el && typeof el.focus === 'function') {
        try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
      }
    }, 80);
  }

  function openAssistant() {
    var expand = document.querySelector('.app-shell-dock button[aria-label="展开 ZENITH 探险向导"]');
    if (expand) {
      expand.click();
      focusReactGuideInput();
      return;
    }
    var reactDock = document.querySelector('.app-shell-dock');
    if (reactDock) {
      focusReactGuideInput();
      return;
    }
    openGuideWidget();
  }

  document.addEventListener('click', function (e) {
    var trigger = e.target && e.target.closest ? e.target.closest('[' + AI_ATTR + ']') : null;
    if (!trigger) return;
    e.preventDefault();
    openAssistant();
  }, false);

  function makeAiButton(tag) {
    var b = document.createElement(tag || 'button');
    b.className = 'zn-ai-btn';
    b.setAttribute(AI_ATTR, '');
    b.setAttribute('aria-label', '打开 AI 助手（ZENITH 探险向导）');
    b.title = 'AI 助手 · ZENITH 探险向导（真实知识库检索）';
    if (tag === 'a') b.setAttribute('href', '#');
    if (tag === 'button') b.type = 'button';
    b.innerHTML = BOT_ICON + '<span class="zn-ai-label">AI 助手</span>';
    return b;
  }

  function injectAppShell() {
    var header = document.querySelector('header.app-shell-topbar');
    if (!header) return false;
    var cluster = header.querySelector('div.flex.shrink-0.items-center.gap-2');
    if (!cluster) return false;
    cluster.classList.add('zn-right-cluster');
    if (!cluster.querySelector('[' + AI_ATTR + ']')) {
      cluster.insertBefore(makeAiButton('button'), cluster.firstChild);
    }
    return true;
  }

  function injectLegacy() {
    var header = document.querySelector('header');
    if (!header || header.classList.contains('app-shell-topbar') || header.classList.contains('zs-top')) return false;
    header.classList.add('zn-legacy-header');
    var links = header.querySelector('.links') || header.querySelector('.flex');
    if (!links) return false;
    links.classList.add('zn-legacy-links');
    var details = links.querySelector('details');
    var aiBtn = links.querySelector('[' + AI_ATTR + ']');
    if (!aiBtn) {
      aiBtn = makeAiButton('a');
      links.appendChild(aiBtn);
    }
    if (details && details.parentNode === links) {
      // 商城入口可能由 commerce/nav.js 稍后追加到 details 之前；AI 助手保持在它后面、details 之前
      if (aiBtn.nextElementSibling !== details) links.insertBefore(aiBtn, details);
    } else if (links.lastElementChild !== aiBtn) {
      links.appendChild(aiBtn);
    }
    // index 页面移动端菜单里也补一个入口（移动端 .links>a 会隐藏）
    var menu = header.querySelector('details nav');
    if (menu && !menu.querySelector('[' + AI_ATTR + ']')) {
      menu.insertBefore(makeAiButton('a'), menu.firstChild);
    }
    return true;
  }

  function injectShop() {
    var header = document.querySelector('header.zs-top');
    if (!header) return false;
    var nav = header.querySelector('.zs-nav') || header.querySelector('.zs-top-in');
    if (!nav) return false;
    if (!nav.querySelector('[' + AI_ATTR + ']')) nav.appendChild(makeAiButton('a'));
    return true;
  }

  function injectAll() {
    if (document.getElementById('zn-rail')) return;
    try { injectAppShell(); } catch (e) {}
    try { injectLegacy(); } catch (e) {}
    try { injectShop(); } catch (e) {}
  }

  /* ------------------------------------------------------------------ *
   * Boot: inject style, topbar button, and (when missing) the guide dock.
   * React pages re-render their header; MutationObserver + timers re-add.
   * ------------------------------------------------------------------ */
  var running = false;
  var timer = null;

  function safeInject() {
    if (running) return;
    running = true;
    try { injectAll(); } catch (e) {}
    running = false;
  }

  function schedule() {
    if (timer) return;
    timer = setTimeout(function () { timer = null; safeInject(); }, 40);
  }

  function watch() {
    injectStyle();
    var isAppShell = !!document.querySelector('header.app-shell-topbar');
    var hasReactDock = !!document.querySelector('.app-shell-dock');

    // 旧版静态页 / 商城页没有 React 向导：新建一个同款悬浮向导
    if (!isAppShell && !hasReactDock) {
      try {
        if (document.body) buildGuideDock();
      } catch (e) {}
    }

    safeInject();

    var header = document.querySelector('header');
    if (header && window.MutationObserver) {
      var observer = new MutationObserver(function () {
        if (!document.querySelector('header [' + AI_ATTR + ']')) schedule();
      });
      observer.observe(header, { childList: true, subtree: true });
    }
    setTimeout(schedule, 350);
    setTimeout(schedule, 1200);
    if (document.readyState !== 'complete') {
      window.addEventListener('load', function () { schedule(); setTimeout(schedule, 600); });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
  else watch();
})();
