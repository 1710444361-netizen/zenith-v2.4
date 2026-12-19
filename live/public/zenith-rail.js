/*! ZENITH 统一功能栏（类似 Seller Center 的左侧图标导航）
 * 全站共用一个脚本：把散落在各页顶栏、下拉菜单里的功能统一收束到左侧竖排栏。
 * 只注入自己的 DOM 与样式，不改页面原有 DOM 结构，不干扰 React 水合与 topbar-plus.js。
 * 导航项均为站内真实存在的页面，不含虚构入口。
 */
(function () {
  'use strict';
  if (document.getElementById('zn-rail')) return;

  var ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    explore: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M11 8v6M8 11h6"/>',
    atlas: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
    routes: '<path d="M4 20c3-6 5-2 8-8s5-4 8-8"/><circle cx="4" cy="20" r="1.6"/><circle cx="20" cy="4" r="1.6"/>',
    expedition: '<path d="m12 2 2.6 6.4L21 11l-6.4 2.6L12 20l-2.6-6.4L3 11l6.4-2.6z"/>',
    plan: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M8 14h3M8 17h6"/>',
    simulation: '<path d="M4 18V6M10 18v-8M16 18V9M22 18H2"/>',
    risk: '<path d="M12 3 2.5 20h19z"/><path d="M12 9v5M12 17h.01"/>',
    gear: '<path d="M4 7h16l-1.2 13H5.2z"/><path d="M9 7V4h6v3M4 12h16"/>',
    shop: '<path d="M3 9h18l-1 12H4z"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/>',
    lodging: '<path d="M3 18v-7h18v7M3 14h18M5 11V7h5v4M14 11V7h5v4"/><path d="M3 18v2M21 18v2"/>',
    transport: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M8 21l2-4M16 21l-2-4M8.5 14.5h.01M15.5 14.5h.01"/>',
    knowledge: '<path d="M4 4h7a3 3 0 0 1 3 3v13a3 3 0 0 0-3-3H4z"/><path d="M20 4h-3a3 3 0 0 0-3 3v13a3 3 0 0 1 3-3h3z"/>',
    intelligence: '<path d="M12 3a6 6 0 0 0-6 6c0 3 2 4 2 7h8c0-3 2-4 2-7a6 6 0 0 0-6-6z"/><path d="M9 20h6M10 23h4"/>',
    ask: '<path d="M21 12a8 8 0 0 1-8 8H7l-4 2 1.5-4A8 8 0 1 1 21 12z"/><path d="M9.5 11.5h.01M14.5 11.5h.01"/>',
    agent: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4h-4M2 14h2M20 14h2M9 13v2M15 13v2"/><circle cx="4" cy="20" r="2"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/>',
    report: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
    workbench: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/>',
    admin: '<path d="M3 20h18M5 20V9l7-5 7 5v11"/><path d="M9 20v-5h6v5M9 11h.01M15 11h.01"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
  };
  function svg(k) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[k] || ICONS.home) + '</svg>';
  }

  var GROUPS = [
    { name: '探索', items: [
      { href: '/', label: '首页', icon: 'home' },
      { href: '/explore', label: '探索演示', icon: 'explore' },
      { href: '/atlas', label: '开放攻略', icon: 'atlas' },
      { href: '/routes.html', label: '路线库', icon: 'routes' },
    ]},
    { name: '规划', items: [
      { href: '/expedition', label: 'AI 探险规划', icon: 'expedition' },
      { href: '/plan.html', label: '行程规划', icon: 'plan' },
      { href: '/simulation', label: '模拟推演', icon: 'simulation' },
      { href: '/risk', label: '风险评估', icon: 'risk' },
    ]},
    { name: '商业', items: [
      { href: '/shop.html', label: '户外商城', icon: 'shop' },
      { href: '/lodging.html', label: '住宿餐饮', icon: 'lodging' },
      { href: '/transport.html', label: '交通出行', icon: 'transport' },
      { href: '/gear', label: '装备识别', icon: 'gear' },
    ]},
    { name: '知识', items: [
      { href: '/knowledge', label: '知识库', icon: 'knowledge' },
      { href: '/intelligence', label: '智能情报', icon: 'intelligence' },
      { href: '/ask.html', label: '问答', icon: 'ask' },
    ]},
    { name: '我的', items: [
      { href: '/profile', label: '个人档案', icon: 'profile' },
      { href: '/report', label: '报告', icon: 'report' },
      { href: '/workbench.html', label: '地图工作台', icon: 'workbench' },
      { href: '/admin/clicks.html', label: '转化看板', icon: 'admin' },
    ]},
  ];

  /* 参考「Seller Center」侧栏：白底 + 图标文字横排 + 当前项浅灰底青字。
   * 主题跟随 html[data-theme]（页面已有 light/dark/system 三态切换）；
   * 未设主题时按 prefers-color-scheme 走，与站点其它部分一致。 */
  /* ZENITH V2.4 双主题 Token：LIGHT 暖白+金 / DARK 近黑+荧光柠檬黄。
   * 品牌强调色集中在此，禁止各页面自行定义青绿/荧光绿。 */
  var CSS =
    ':root{--zn-rail-w:214px;--zn-rail-bg:#FFFFFF;--zn-rail-fg:#111111;--zn-rail-muted:#777777;' +
      '--zn-rail-line:#D6D7D2;--zn-rail-hover:#F9FAF5;--zn-rail-active-bg:#F3F4EF;--zn-rail-accent:#A98242;' +
      '--zn-rail-logo:#A98242;--zn-rail-tip-bg:#111111;--zn-rail-tip-fg:#fff}' +
    'html[data-theme="dark"]{--zn-rail-bg:#0A0A0A;--zn-rail-fg:#F5F5F5;--zn-rail-muted:#8A8A8A;' +
      '--zn-rail-line:#303030;--zn-rail-hover:#1D1D1D;--zn-rail-active-bg:#151515;--zn-rail-accent:#F0FF24;' +
      '--zn-rail-logo:#F0FF24;--zn-rail-tip-bg:#F5F5F5;--zn-rail-tip-fg:#0A0A0A}' +
    'html.zn-rail-collapsed{--zn-rail-w:64px}' +
    'body{padding-left:var(--zn-rail-w)!important;}' +
    '.zn-rail{position:fixed;top:0;left:0;bottom:0;width:var(--zn-rail-w);z-index:70;display:flex;flex-direction:column;' +
      'background:var(--zn-rail-bg);border-right:1px solid var(--zn-rail-line);color:var(--zn-rail-fg);' +
      'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;' +
      'transition:width .2s ease,background .2s,color .2s;overflow-y:auto;overflow-x:hidden;scrollbar-width:none}' +
    '.zn-rail::-webkit-scrollbar{display:none}' +
    '.zn-rail-head{height:64px;flex:none;display:flex;align-items:center;gap:11px;padding:0 18px;border-bottom:1px solid var(--zn-rail-line)}' +
    '.zn-rail-logo{width:27px;height:27px;flex:none;color:var(--zn-rail-logo)}' +
    '.zn-rail-logo svg{width:100%;height:100%}' +
    '.zn-rail-title{font-size:14px;font-weight:700;letter-spacing:.03em;white-space:nowrap;color:var(--zn-rail-fg)}' +
    '.zn-rail-title small{display:block;font-size:12px;font-weight:600;letter-spacing:.18em;color:var(--zn-rail-muted);margin-top:1px}' +
    '.zn-rail-nav{flex:1;padding:8px 12px 12px}' +
    '.zn-rail-group{margin:0 0 10px;padding-top:10px;border-top:1px solid var(--zn-rail-line)}' +
    '.zn-rail-group:first-child{margin-top:0;padding-top:0;border-top:0}' +
    '.zn-rail-gname{height:24px;display:flex;align-items:center;padding:0 8px;font-size:12px;font-weight:600;letter-spacing:.1em;color:var(--zn-rail-muted);white-space:nowrap}' +
    '.zn-rail-item{position:relative;display:flex;align-items:center;gap:13px;height:40px;padding:0 10px;margin:2px 0;border-radius:7px;' +
      'color:var(--zn-rail-fg);text-decoration:none;white-space:nowrap;transition:background .14s,color .14s}' +
    '.zn-rail-item svg{width:20px;height:20px;flex:none;stroke-width:1.7}' +
    '.zn-rail-label{font-size:13.5px;overflow:hidden;text-overflow:ellipsis}' +
    '.zn-rail-item:hover{background:var(--zn-rail-hover)}' +
    '.zn-rail-item.zn-active{background:var(--zn-rail-active-bg);color:var(--zn-rail-accent);font-weight:600}' +
    '.zn-rail-tip{display:none}' +
    '.zn-rail-foot{flex:none;padding:8px 12px 12px;border-top:1px solid var(--zn-rail-line)}' +
    '.zn-rail-toggle{width:100%;display:flex;align-items:center;gap:13px;height:36px;padding:0 10px;background:none;border:0;border-radius:7px;' +
      'color:var(--zn-rail-muted);cursor:pointer;font-size:12.5px;text-align:left}' +
    '.zn-rail-toggle:hover{background:var(--zn-rail-hover);color:var(--zn-rail-fg)}' +
    '.zn-rail-toggle svg{width:17px;height:17px;flex:none;transition:transform .2s}' +
    'html.zn-rail-collapsed .zn-rail-toggle svg{transform:rotate(180deg)}' +
    /* 折叠态：只留图标，隐藏文字与组名 */
    'html.zn-rail-collapsed .zn-rail-title,html.zn-rail-collapsed .zn-rail-gname,' +
      'html.zn-rail-collapsed .zn-rail-label{display:none}' +
    'html.zn-rail-collapsed .zn-rail-head{padding:0 18px}' +
    'html.zn-rail-collapsed .zn-rail-nav{padding:8px}' +
    'html.zn-rail-collapsed .zn-rail-item{padding:0 14px}' +
    'html.zn-rail-collapsed .zn-rail-group{padding-top:8px}' +
    '.zn-guide{left:auto!important;right:24px!important;bottom:24px!important}' +
    '.app-shell-dock.fixed{right:20px!important;left:auto!important;display:flex;justify-content:flex-end}' +
    '@media(max-width:820px){' +
      ':root,html.zn-rail-collapsed{--zn-rail-w:0px}' +
      'body{padding-left:0!important;padding-bottom:60px!important}' +
      '.zn-rail{top:auto;right:0;bottom:0;width:100%;height:58px;flex-direction:row;border-right:0;border-top:1px solid var(--zn-rail-line);overflow-x:auto;overflow-y:hidden}' +
      '.zn-rail-head,.zn-rail-gname,.zn-rail-tip,.zn-rail-foot{display:none}' +
      '.zn-rail-nav{display:flex;flex:none;padding:0}' +
      '.zn-rail-group{display:flex;margin:0;padding:0;border:0}' +
      '.zn-rail-item{height:58px;flex-direction:column;gap:3px;padding:8px 12px;margin:0;border-radius:0;border-left:0;border-bottom:2px solid transparent;min-width:64px;align-items:center;justify-content:center}' +
      '.zn-rail-item.zn-active{background:transparent;border-left:0;border-bottom-color:var(--zn-rail-accent)}' +
      'html.zn-rail-collapsed .zn-rail-label{display:block;font-size:12px}' +
      '.zn-guide{left:auto!important;right:16px!important;bottom:16px!important}.app-shell-dock.fixed{right:16px!important}' +
    '}';

  var style = document.createElement('style');
  style.id = 'zn-rail-style';
  style.textContent = CSS + `
    :root{--zn-focus:#A98242;--zn-gap:16px;--zn-radius:12px;
      --zn-bg:#F3F4EF;--zn-card:#FFFFFF;--zn-soft:#F9FAF5;--zn-line:#D6D7D2;
      --zn-fg:#111111;--zn-muted:#777777;--zn-brand:#A98242;
      --zn-on-brand:#FFFFFF;--zn-accent-soft:#F5EFE2}
    html[data-theme="dark"]{--zn-focus:#F0FF24;
      --zn-bg:#0A0A0A;--zn-card:#151515;--zn-soft:#1D1D1D;--zn-line:#303030;
      --zn-fg:#F5F5F5;--zn-muted:#8A8A8A;--zn-brand:#F0FF24;
      --zn-on-brand:#0A0A0A;--zn-accent-soft:#252A08}
    :focus-visible{outline:3px solid var(--zn-focus)!important;outline-offset:3px}
    /* 无障碍：跳到主内容链接，平时隐藏，键盘 Tab 到时显示（WCAG 2.4.1） */
    .zn-skip{position:fixed;top:-100px;left:12px;z-index:200;padding:10px 16px;border-radius:10px;background:var(--zn-brand,#A98242);color:var(--zn-on-brand,#fff);font:600 14px/1.4 system-ui,sans-serif;text-decoration:none;transition:top .15s}
    .zn-skip:focus{top:12px}
    #zn-rail{margin:0;padding:0;border-radius:0;max-width:none;box-shadow:none;backdrop-filter:none}
    #zn-rail svg,.zn-guide svg{background:transparent;border-radius:0}
    body:has(#zn-rail) :is(header.zn-legacy-header>.flex,header>.links,header .zs-nav,header.app-shell-topbar nav,header.app-shell-topbar a:is([href="/settings"],[href="/login"],[href="/register"])){display:none!important}
    header:has(>.brand){left:var(--zn-rail-w);color:white}
    .zn-tools{display:flex;align-items:center;gap:12px;font-size:14px}
    .zn-tools-row{justify-content:flex-end;margin:0 0 14px}
    header.app-shell-topbar>div:first-child>div.flex.shrink-0.items-center.gap-2{margin-left:auto}
    .zn-tools a{padding:8px 10px;background:var(--zn-rail-bg);color:var(--zn-rail-fg);border:1px solid var(--zn-rail-line);border-radius:10px;min-height:38px;flex:none;text-decoration:none}
    .zn-theme-group{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:12px;border:1px solid #D8D8D0;background:#FFFFFF;flex:none}
    .zn-theme-btn{width:24px;height:24px;padding:0;border:0;border-radius:4px;display:flex;align-items:center;justify-content:center;background:transparent;color:#555555;cursor:pointer;transition:background .15s,color .15s}
    .zn-theme-btn svg{width:14px;height:14px;display:block}
    .zn-theme-btn:hover{background:#F0F0EB;color:#111111}
    .zn-theme-btn[aria-pressed=true]{background:#1A1A1A;color:#F5F5F0}
    html[data-theme=dark] .zn-theme-group{border-color:#2A2A2A;background:#1D1D1D}
    html[data-theme=dark] .zn-theme-btn{color:#A0A0A0}
    html[data-theme=dark] .zn-theme-btn:hover{background:#262626;color:#F5F5F5}
    html[data-theme=dark] .zn-theme-btn[aria-pressed=true]{background:#F0FF24;color:#08090A}
    .zn-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
    @media(max-width:639px){header.app-shell-topbar span.hidden.sm\\:inline-flex{display:inline-flex!important}}
    #app{min-width:0}
    .zn-guide:has(.zn-guide-launch){width:auto}
    #zs-gear-grid>div,#zs-dest-grid>div{color:var(--zn-fg)}
    html[data-theme=light] #app #zs-gear-grid>div[style*="transparent"]{color:#111111}
    html[data-theme=light] #app :is(#zs-dest-services,#zs-gear-commerce)>:is(p,small) :is(b,strong){color:#A98242!important}
    html[data-theme=light] #app #zs-dest-services>p{color:#555555!important}
    .zn-guide-panel form,.zn-guide-head{flex:none}
    .zn-guide-panel button:not([class]){padding:4px 8px;color:var(--zn-fg);background:var(--zn-soft);border:1px solid var(--zn-line);border-radius:8px;cursor:pointer}
    .zn-rail-item{scroll-margin:8px}
    @media(max-width:500px){.app-shell-topbar>div:first-child{padding:9px 10px;gap:5px}.app-shell-topbar .zn-tools a{padding:6px;font-size:12px}.app-shell-topbar .zn-tools a:first-child{display:inline-flex}}
    @media(prefers-reduced-motion:reduce){#zn-rail,.zn-guide-panel,body{transition:none!important;animation:none!important}}
    body:has(>main#app){padding-left:calc(var(--zn-rail-w) + 4vw)!important;padding-right:4vw;max-width:calc(1080px + var(--zn-rail-w))}
    body:has(>main#app) header{margin-bottom:24px}
    html[data-theme=light] body:has(>main#app){color:#111111;background:#F3F4EF;--lime:#A98242;color-scheme:light}
    html[data-theme=light] #app :is(article,section,select,input,textarea,button:not(.main)){background:#FFFFFF;color:#111111!important;border-color:#D6D7D2!important}
    html[data-theme=light] body:has(>main#app) :is(.muted,small,footer,.zs-t3-sub,.zs-t3-empty){color:#777777!important}
    html[data-theme=light] #app .warn{color:#943f14}
    html[data-theme=light] #app :is(.btn,button.main){color:#FFFFFF}
    html[data-theme=light] #app .card{color:inherit}
    html[data-theme=light] #app a:not(.btn,.card,[style]){color:#A98242}
    #app .flex{row-gap:10px}
    @media(max-width:820px){
      #zn-rail{padding-bottom:env(safe-area-inset-bottom);height:calc(58px + env(safe-area-inset-bottom))}
      #zn-rail .zn-rail-label{font-size:12px;white-space:nowrap}
      .zn-guide,.app-shell-dock.fixed{bottom:calc(72px + env(safe-area-inset-bottom))!important}
      .zn-guide-panel{max-height:calc(100dvh - 92px - env(safe-area-inset-bottom))}
      .zn-guide-msgs{min-height:0}
      .zn-guide-launch>span:nth-child(2),.zn-guide-spark{display:none}
      .zn-guide-launch{padding:7px!important}
      .zn-tools{gap:6px;font-size:12px}
      .zn-tools a{padding:6px}
      .zn-theme-btn{width:22px;height:22px}
      body:has(>main#app){padding-bottom:125px!important}
    }
    /* V2.4 全站主题基底：静态页与 React 页统一走双主题 Token。
     * 页面内联 body{background:#0d1715/#fff} 用 !important 覆盖，品牌山景 SVG 插画不受影响。 */
    html[data-theme=light] body{background:#F3F4EF!important;color:#111111!important;--lime:#A98242;--sub:#6B6B6B;color-scheme:light}
    html[data-theme=dark] body{background:#0A0A0A!important;color:#F5F5F5!important;--lime:#F0FF24;--sub:#8A8A8A;color-scheme:dark}
    html[data-theme=light] body :is(a,p,span,div,li,td,th,h1,h2,h3,h4,label,small){scrollbar-color:#C9C9C2 #F3F4EF}
    html[data-theme=dark] body :is(a,p,span,div,li,td,th,h1,h2,h3,h4,label,small){scrollbar-color:#3A3A3A #0A0A0A}
    /* 荧光黄绿强调字（旧 --lime #defb81/#ddfb83）在新主题下改为金/荧光黄 */
    html[data-theme=light] body [style*="color:var(--lime)"],html[data-theme=light] body [style*="color: var(--lime)"]{color:#A98242!important}
    html[data-theme=dark] body [style*="color:var(--lime)"],html[data-theme=dark] body [style*="color: var(--lime)"]{color:#F0FF24!important}
    /* 首页 hero 是深色山景插画背景，两主题下标题均用浅字，避免 light 模式黑字压暗底 */
    #hero h1,#hero h2{color:#F8F8ED!important}
    #hero .cta{background:var(--zn-brand)!important;color:var(--zn-on-brand)!important}
    html[data-theme=dark] #hero .cta{color:#0A0A0A!important}
    `;
  document.head.appendChild(style);

  function norm(p) {
    p = (p || '').replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/$/, '');
    return p || '/';
  }
  var here = norm(location.pathname);
  function active(href) {
    var h = norm(href);
    return h === here || (h !== '/' && here.indexOf(h + '/') === 0);
  }

  // React 水合会重建它自己管理的 DOM（可能顺带移除注入的节点），因此功能栏需可自愈重建。
  function ensureRail() {
  if (document.getElementById('zn-rail')) return;
  if (!document.getElementById('zn-rail-style')) document.head.appendChild(style.cloneNode(true));
  var rail = document.createElement('nav');
  rail.id = 'zn-rail';
  rail.className = 'zn-rail';
  rail.setAttribute('aria-label', '全部功能');
  var html =
    '<div class="zn-rail-head"><span class="zn-rail-logo">' +
      '<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M2 25 10 12 13 16 M7 26 17 6 27 26 M21 16 24 12 32 25" stroke-width="2.4"/>' +
      '<path d="M4 29 Q11 25 17 28 T30 28" stroke-width="1.6"/></svg></span>' +
      '<span class="zn-rail-title">山外山<small>ZENITH</small></span></div><div class="zn-rail-nav">';
  GROUPS.forEach(function (g) {
    html += '<div class="zn-rail-group"><div class="zn-rail-gname">' + g.name + '</div>';
    g.items.forEach(function (it) {
      html += '<a class="zn-rail-item' + (active(it.href) ? ' zn-active' : '') + '" href="' + it.href + '"' +
        (active(it.href) ? ' aria-current="page"' : '') + '>' + svg(it.icon) +
        '<span class="zn-rail-label">' + it.label + '</span>' +
        '<span class="zn-rail-tip">' + it.label + '</span></a>';
    });
    html += '</div>';
  });
  html += '</div><div class="zn-rail-foot"><button type="button" class="zn-rail-toggle" aria-label="展开或收起功能栏">' +
    svg('chevron') + '<span class="zn-rail-label">展开功能栏</span><span class="zn-rail-tip">展开功能栏</span></button></div>';
  rail.innerHTML = html;
  document.body.appendChild(rail);

  var KEY = 'zenith_rail_collapsed_v1';
  try { if (localStorage.getItem(KEY) === '1') document.documentElement.classList.add('zn-rail-collapsed'); } catch (e) {}
  var btn = rail.querySelector('.zn-rail-toggle');
  btn.setAttribute('aria-expanded', String(!document.documentElement.classList.contains('zn-rail-collapsed')));
  btn.querySelectorAll('span').forEach(el=>el.textContent='收起功能栏');
  rail.querySelectorAll('a').forEach(a=>a.setAttribute('aria-label', a.querySelector('.zn-rail-label').textContent));
  btn.addEventListener('click' , function () {
    document.body.style.transition='padding-left .2s ease';
    var on = document.documentElement.classList.toggle('zn-rail-collapsed');
    btn.setAttribute('aria-expanded', String(!on));
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {}
    btn.querySelector('.zn-rail-label').textContent = on ? '展开功能栏' : '收起功能栏';
    btn.querySelector('.zn-rail-tip').textContent = on ? '展开功能栏' : '收起功能栏';
  });
  if (document.documentElement.classList.contains('zn-rail-collapsed')) {
    btn.querySelector('.zn-rail-label').textContent = '展开功能栏';
    btn.querySelector('.zn-rail-tip').textContent = '展开功能栏';
  }
  }

  /* 主题三态修正：system 模式实时跟随系统深浅色变化。
   * 站点原有逻辑只在页面加载时判定一次 system → light/dark，系统主题中途改变时页面不动，
   * 用户因此感觉「三种选项只有两种效果」。这里补 matchMedia 监听，写回真实生效的 data-theme。 */
  try {
    if (typeof window.matchMedia === 'function') {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onSysChange = function () {
        var mode = localStorage.getItem('zenith-theme') || 'system';
        if (mode !== 'system') return;
        document.documentElement.dataset.theme = mq.matches ? 'dark' : 'light';
      };
      if (mq.addEventListener) mq.addEventListener('change', onSysChange);
      else if (mq.addListener) mq.addListener(onSysChange);
    }
  } catch (e) {}

  // Allow the exported shell to hydrate before adding siblings to its toolbar.
  let ready = !document.querySelector('.app-shell-topbar');
  if (!ready) {
    const mounted = () => {ready=true; tools();};
    if(window.zenithShellMounted) mounted();
    else window.addEventListener("zenith-shell-mounted",mounted,{once:true});
  }
  /* 右上角主题切换统一：此前非 shell 静态页是 <select> 下拉，shell（React 导出）页是三态图标按钮组。
   * 现统一为与 shell 页一致的三态图标按钮组（暗色/跟随系统/浅色），结构、图标、Token 对齐。 */
  var THEME_MODES = [
    ['dark','暗色','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/></svg>'],
    ['system','跟随系统','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>'],
    ['light','浅色','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>']
  ];
  function themeGroup() {
    var g = document.createElement('div');
    g.className = 'zn-theme-group';
    g.setAttribute('role','group');
    g.setAttribute('aria-label','外观主题');
    var cur = 'system';
    try { cur = localStorage.getItem('zenith-theme') || 'system'; } catch (e) {}
    if (cur !== 'light' && cur !== 'dark' && cur !== 'system') cur = 'system';
    function paint(mode) {
      Array.prototype.forEach.call(g.querySelectorAll('.zn-theme-btn'), function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode));
      });
    }
    THEME_MODES.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'zn-theme-btn';
      b.title = o[1];
      b.setAttribute('data-mode', o[0]);
      b.setAttribute('aria-pressed', String(o[0] === cur));
      b.innerHTML = o[2] + '<span class="zn-sr">' + o[1] + '</span>';
      b.addEventListener('click', function () {
        try { localStorage.setItem('zenith-theme', o[0]); } catch (e) {}
        document.documentElement.dataset.theme = o[0] === 'system' ? (typeof mq !== 'undefined' && mq.matches ? 'dark' : 'light') : o[0];
        paint(o[0]);
      });
      g.appendChild(b);
    });
    return g;
  }
  function tools() {
    if (!ready) return;
    const header = document.querySelector('header');
    if (!header) {
      // 无 header 的页面（住宿餐饮 / 交通出行）：main 顶部插入右对齐工具条，主题切换与全站统一
      const main = document.querySelector('main') || document.body;
      if (!main || main.querySelector('.zn-tools')) return;
      const bar = document.createElement('div');
      bar.className = 'zn-tools zn-tools-row';
      bar.append(themeGroup());
      bar.insertAdjacentHTML('beforeend','<a href="/sync.html">同步中心</a>');
      main.insertBefore(bar, main.firstChild);
      return;
    }
    if (header.querySelector('.zn-tools')) return;
    const shell = header.matches('.app-shell-topbar');
    const target = header.querySelector('.zs-top-in') || (shell ? header.firstElementChild : header);
    if (!target || (!shell && !header.querySelector('.flex,.links,.zs-nav'))) return;
    const bar = document.createElement('div');
    bar.className='zn-tools';
    if (!shell) bar.append(themeGroup());
    bar.insertAdjacentHTML('beforeend','<a href="/sync.html">同步中心</a>');
    if (shell) bar.insertAdjacentHTML('afterbegin','<a href="/agent">决策助手</a>');
    target.append(bar);
  }
  try {
    const mode = localStorage.getItem('zenith-theme');
    document.documentElement.dataset.theme=['light','dark'].includes(mode)?mode:(mq.matches?'dark':'light');
  } catch {}
  ensureRail();
  tools();
  // The exported React router has no flight records for static pages.
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href]');
    if(!a || e.defaultPrevented || a.hasAttribute("download") || a.protocol!==location.protocol || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target || a.origin!==location.origin || !document.querySelector('.app-shell-topbar')) return;
    if(['/settings','/register','/login','/workbench'].includes(a.pathname)){
      e.preventDefault();e.stopPropagation();
      location.assign(a.pathname==='/settings'?'/settings.html':a.pathname==='/workbench'?'/workbench.html':'/sync.html');return;
    }
    if(a.pathname===location.pathname && a.search===location.search && a.hash) return;
    e.preventDefault();e.stopPropagation();
    location.assign(a.href);
  },true);

  const current=document.querySelector('#zn-rail .zn-active');
  if(current && innerWidth<=820) {
    const nav=document.getElementById("zn-rail");
    nav.scrollLeft=Math.max(0,current.getBoundingClientRect().left-nav.clientWidth/2+current.clientWidth/2);
  }
  // 无障碍：全站注入「跳到主内容」链接（WCAG 2.4.1），仅当页面已有主内容地标时。
  // 两个新页自带 .zn-skip，其余页面在此补；不影响 React 内容，只加一个链接。
  function ensureSkip() {
    if (!document.body || document.querySelector('.zn-skip')) return;
    var target = document.getElementById('app') || document.querySelector('main');
    if (!target) return;
    if (!target.id) target.id = 'zn-main';
    var a = document.createElement('a');
    a.className = 'zn-skip';
    a.href = '#' + target.id;
    a.textContent = '跳转到主要内容';
    document.body.insertBefore(a, document.body.firstChild);
  }
  ensureSkip();
  // Only repair our own mount. Source notices and React payloads must stay intact.
  new MutationObserver(function () {
    if(document.body) { tools(); ensureSkip(); }
    if (document.body && !document.getElementById('zn-rail')) ensureRail();
  }).observe(document.documentElement, {childList:true, subtree:true});
})();
