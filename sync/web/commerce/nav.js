/* ZENITH commerce nav entry. Adds a "商城" link to existing page headers at runtime
 * (after React hydration), for both the app-shell header and legacy static headers. */
(function () {
  if(document.querySelector('script[src="/zenith-rail.js"]'))return;
  var SELECTOR_NEW = 'a[href="/gear"]';
  var SHOP_HREF = '/shop';
  var LABEL = '商城';
  var running = false;

  function makeLink(src) {
    var a = src.cloneNode(false);
    a.removeAttribute('aria-current');
    a.classList.remove('z-pill--active');
    a.setAttribute('href', SHOP_HREF);
    a.setAttribute('data-zs-nav', 'shop');
    a.textContent = LABEL;
    return a;
  }

  function inject() {
    var header = document.querySelector('header');
    if (!header) return;
    // If the page already has a shop entry (e.g. shop page itself), do nothing.
    if (header.querySelector('a[href="/shop"]')) return;

    var shellAnchors = header.querySelectorAll(SELECTOR_NEW);
    if (shellAnchors.length && header.querySelector('.z-pill')) {
      Array.prototype.forEach.call(shellAnchors, function (gear) {
        var parent = gear.parentNode;
        if (!parent) return;
        // One shop entry per nav container.
        if (parent.querySelector('a[data-zs-nav="shop"]')) return;
        parent.insertBefore(makeLink(gear), gear.nextSibling);
      });
      return;
    }

    // Legacy static header: <header><a class="brand">…<div class="links">…<details>…</details></div></header>
    var links = header.querySelector('.links') || header.querySelector('.flex');
    if (links && !links.querySelector('a[href="/shop"]')) {
      var a = document.createElement('a');
      a.href = SHOP_HREF;
      a.textContent = LABEL;
      a.setAttribute('data-zs-nav', 'shop');
      var details = links.querySelector('details');
      if (details && details.parentNode === links) links.insertBefore(a, details);
      else links.appendChild(a);
    }
  }

  function safeInject() {
    if (running) return;
    running = true;
    try { inject(); } catch (e) {}
    running = false;
  }

  var timer = null;
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () { timer = null; safeInject(); }, 40);
  }

  function watch() {
    var header = document.querySelector('header');
    if (!header) return;
    if (window.MutationObserver) {
      var observer = new MutationObserver(function () {
        if (!header.querySelector('a[href="/shop"]')) schedule();
      });
      observer.observe(header, { childList: true, subtree: true });
    }
    schedule();
    setTimeout(schedule, 350);
    setTimeout(schedule, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
  else watch();
})();
