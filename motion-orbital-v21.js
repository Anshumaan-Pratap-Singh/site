/* OrbiTrading: UI motion layer (23 Nov 2026).
   Adds motion without touching the React code. Timings match motion.css:
   fast 150ms (hover, colour), base 250ms (movement), pop-ups in 200ms / out 150ms.
   - top tabs: a pill that slides to the selected tab
   - page change (tab or sub-tab): the whole page fades in at once, numbers count up,
     readiness rings fill and skill bars grow
   - search / filter results: new rows and cards fade in
   - accordions (Tracker, Formula sheet, <details> such as "How it's graded"): slide open and closed
   - pop-ups (modals, theme menu, filter dropdowns, toasts): short exit instead of vanishing
   - question window: next / previous question fades in
   */
(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  var EASE = 'cubic-bezier(.3,.7,.3,1)', FAST = 150, BASE = 250, IN = 200, OUT = 150;
  var pageBusy = false;   // true while a page entrance is running, so list fades don't double up

  function rise(el, delay, dist) {
    return el.animate([{ opacity: 0, transform: 'translateY(' + (dist || 8) + 'px)' }, { opacity: 1, transform: 'none' }],
      { duration: BASE, delay: delay || 0, easing: EASE, fill: 'backwards' });
  }

  /* ---------- sliding tab pill ----------
     A real element moved with the Web Animations API (24 Nov). The old ::before pill moved by
     CSS transitions on custom properties; Safari slid it but snapped its width at the end,
     so the pill looked like it jumped when it landed. */
  function placePill(tabs, animate) {
    var pill = tabs.__pill;
    var on = tabs.querySelector('.tab.on');
    if (!pill) return;
    if (!on) { pill.style.opacity = '0'; tabs.__pr = null; return; }
    var r = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
    var p0 = tabs.__pr;
    if (p0 && p0.x === r.x && p0.y === r.y && p0.w === r.w && p0.h === r.h) return;
    if (pill.__anim) { pill.__anim.cancel(); pill.__anim = null; }
    pill.style.transform = 'translate(' + r.x + 'px,' + r.y + 'px)';
    pill.style.width = r.w + 'px';
    pill.style.height = r.h + 'px';
    pill.style.opacity = '1';
    tabs.__pr = r;
    if (!animate || !p0 || !pill.animate) return;
    pill.__anim = pill.animate([
      { transform: 'translate(' + p0.x + 'px,' + p0.y + 'px)', width: p0.w + 'px', height: p0.h + 'px' },
      { transform: 'translate(' + r.x + 'px,' + r.y + 'px)', width: r.w + 'px', height: r.h + 'px' }
    ], { duration: BASE, easing: EASE });
    pill.__anim.onfinish = function () { pill.__anim = null; };
  }
  var tabsSeen = new WeakSet();
  function hookTabs() {
    document.querySelectorAll('.top .tabs').forEach(function (tabs) {
      if (tabsSeen.has(tabs)) return;
      tabsSeen.add(tabs);
      // The orbital shell uses the visible halo, never the hidden legacy pill.
      if(tabs.matches('#root .app>.top .tabs')){tabs.classList.add('has-pill','has-pill2');return;}
      var pill = document.createElement('span');
      pill.className = 'mo-pill';
      pill.setAttribute('aria-hidden', 'true');
      tabs.appendChild(pill);
      tabs.__pill = pill;
      tabs.classList.add('has-pill', 'has-pill2');
      placePill(tabs, false);
      new MutationObserver(function () {
        if (!pill.isConnected) tabs.appendChild(pill);   // React re-rendered the row: put the pill back
        placePill(tabs, true);
      }).observe(tabs, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
      if (window.ResizeObserver) new ResizeObserver(function () { placePill(tabs, false); }).observe(tabs);
    });
  }

  /* ---------- numbers count up, rings fill, bars grow ---------- */
  var NUM = /^(\d{1,6})$/;
  function countUp(el) {
    var t = el.firstChild;
    if (!t || t.nodeType !== 3 || el.childNodes.length !== 1) return;
    var m = t.nodeValue.trim().match(NUM);
    if (!m) return;
    var end = +m[1];
    if (end < 2) return;
    var t0 = performance.now(), last = '0', dur = 600;
    t.nodeValue = '0';
    (function step(now) {
      if (!t.isConnected || t.nodeValue !== last) return;            // React changed it: stop
      var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      last = String(Math.round(end * e));
      if(t.nodeValue!==last)t.nodeValue = last;
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  function fillRing(c) {
    var d = (c.getAttribute('stroke-dasharray') || '').split(/[ ,]+/);
    if (d.length < 2 || !(+d[0] > 0)) return;
    c.animate([{ strokeDasharray: '0 ' + d[1] }, { strokeDasharray: d[0] + ' ' + d[1] }], { duration: 700, easing: EASE });
  }
  function growBar(i) {
    var w = i.style.width;
    if (!w || w === '0%') return;
    i.animate([{ width: '0%' }, { width: w }], { duration: 600, easing: EASE });
  }
  function dressUp(root) {
    root.querySelectorAll('.rd-num, .stat-big, .rd-ring > div').forEach(countUp);
    root.querySelectorAll('circle.rd-arc').forEach(fillRing);
    root.querySelectorAll('.rd-bar > i, .tip-wbar > i').forEach(growBar);
  }

  /* ---------- page entrance: one quick fade of the whole page (24 Nov) ----------
     Before, the page rose in and its cards were staggered up to ~0.4 s apart, so some pages
     arrived in pieces and others at once. Now every page fades in whole, the same way. */
  function enter(nodes) {
    pageBusy = true;
    nodes.forEach(function (el) {
      // Orbital dashboard owns its entrance once the viewport fit is ready.
      if (el.matches('.view:has(>.hero),.fbar,.tf-row,.orb-lessons-tools') || el.closest('.fbar,.tf-row,.orb-lessons-tools')) return;
      if(el.querySelector('.fbar,.tf-row,.orb-lessons-tools')) return;
      if (el.__fade) el.__fade.cancel();
      el.__fade = el.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: IN, easing: EASE });
    });
    nodes.forEach(dressUp);
    setTimeout(function () { pageBusy = false; }, IN + 150);
  }
  function pageIn() {
    var app = document.querySelector('.app');
    if (!app) return;
    enter(Array.prototype.filter.call(app.children, function (el) { return el.tagName !== 'HEADER'; }));
  }
  /* Fade the new page the moment React puts it in (the observer below runs before the next paint),
     so it never shows at full strength for a frame first. Two frames after a hash change with no
     new page seen, fade what is there. */
  var armedAt = 0;
  function arm() { armedAt = performance.now(); }
  function viewSwapped() {
    if (!armedAt || performance.now() - armedAt > 1000) return false;
    armedAt = 0; pageIn(); return true;
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('.top .tabs .tab')) arm();
  }, true);
  window.addEventListener('hashchange', function () {
    arm();
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (armedAt) { armedAt = 0; pageIn(); } }); });
  });
  /* sub-tabs (Firms > Tracker etc.) don't change the address: animate what follows the switcher */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.tip-seg button');
    if (!b || b.classList.contains('on')) return;
    var seg = b.closest('.tip-seg');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        var row = seg.isConnected ? seg : null;
        while (row && row.parentElement && !row.parentElement.classList.contains('view') && row.parentElement !== document.body) row = row.parentElement;
        if (!row) { pageIn(); return; }
        var after = [], n = row.nextElementSibling;
        while (n) { after.push(n); n = n.nextElementSibling; }
        if (after.length) enter(after); else pageIn();
      });
    });
  }, true);

  /* ---------- accordions slide open and closed ---------- */
  var BODY = '.trk-accp, .trk-fl, .trk2-body'; /* the formula sheet slides with CSS (tip.css .tip-sheet-wrap) */
  function slide(el, open, done) {
    var h = el.scrollHeight;
    el.style.overflow = 'hidden';
    var a = el.animate(open
      ? [{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }]
      : [{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }],
      { duration: BASE, easing: EASE });
    a.onfinish = a.oncancel = function () { el.style.overflow = ''; if (done) done(); };
  }
  /* every native <details> (Tracker by month, "How it's graded", reviews) */
  document.addEventListener('click', function (e) {
    var sum = e.target.closest && e.target.closest('details > summary');
    if (!sum || e.target.closest('a, button, select, input')) return;
    var det = sum.parentNode;
    e.preventDefault();
    if (det.__anim) return;
    var startH = det.offsetHeight;
    det.__anim = true;
    det.style.overflow = 'hidden';
    if (det.open) {
      var a = det.animate([{ height: startH + 'px' }, { height: sum.offsetHeight + 'px' }], { duration: BASE, easing: EASE });
      a.onfinish = a.oncancel = function () { det.open = false; det.style.overflow = ''; det.__anim = false; };
    } else {
      det.open = true;
      var endH = det.offsetHeight;
      var b = det.animate([{ height: startH + 'px' }, { height: endH + 'px' }], { duration: BASE, easing: EASE });
      b.onfinish = b.oncancel = function () { det.style.overflow = ''; det.__anim = false; };
    }
  }, true);

  /* ---------- pop-ups: exit animation ---------- */
  var POP = '.scrim, .theme-menu, .tf-pop, .oa-pop, .toast';
  function putBack(node, parent, next) {
    try {
      if (next && next.parentNode === parent) parent.insertBefore(node, next); else parent.appendChild(node);
      return true;
    } catch (_) { return false; }
  }
  function exitPop(node) {
    node.style.pointerEvents = 'none';
    // Outgoing DOM is visual only: never expose a second dialog or retain focus.
    node.inert = true;
    node.setAttribute('aria-hidden', 'true');
    var inner = node.classList.contains('scrim') ? node.firstElementChild : null;
    if (inner) inner.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96)' }], { duration: OUT, easing: 'ease-in', fill: 'forwards' });
    var a = node.animate(inner
      ? [{ opacity: 1 }, { opacity: 0 }]
      : node.classList.contains('toast')
        ? [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(6px) scale(.98)' }]
        : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96) translateY(-4px)' }],
      { duration: OUT, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = a.oncancel = function () { if (node.parentNode) node.parentNode.removeChild(node); };
  }

  /* ---------- list rows / cards that appear after a search or filter change ---------- */
  var ROW = '.qrow, .tcard, .trk-acc, .trk2-r, .trk-det, .tip-gloss-sec, .trk2-sec, .trk-month';
  var queued = new Set(), qTimer = 0;
  function queueRow(n) {
    if (pageBusy) return;
    queued.add(n);
    if (!qTimer) qTimer = requestAnimationFrame(function () {
      var k = 0, vh = window.innerHeight;
      var visible = Array.from(queued).filter(function (el) {
        if (!el.isConnected) return false;
        var r = el.getBoundingClientRect();
        return r.top <= vh && r.bottom >= 0;
      });
      visible.forEach(function (el) {
        el.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
          { duration: IN, delay: Math.min(k++, 10) * 18, easing: EASE, fill: 'backwards' });
      });
      queued.clear(); qTimer = 0;
    });
  }

  /* one observer for everything that enters or leaves */
  new MutationObserver(function (muts) {
    muts.forEach(function (m) {
      m.addedNodes.forEach(function (n) {
        if (n.nodeType !== 1 || n.__leaving) return;
        if (armedAt && n.parentElement && n.parentElement.classList.contains('app') && n.tagName !== 'HEADER' && viewSwapped()) return;
        if (n.matches(BODY)) { slide(n, true); dressUp(n); }
        else if (n.matches(ROW)) { queueRow(n); dressUp(n); }
        else if (m.target.closest && m.target.closest('.scrim') && !n.matches('.scrim') && !m.target.closest('.prob, .katex')) {
          /* maths inside a question is skipped: a redraw re-inserts its nodes and the fade made the numbers blink (24 Nov) */
          /* question window: content swapped for the next / previous question */
          n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: IN, easing: EASE });
        }
        if (n.matches('.tabs') || n.querySelector('.top .tabs')) hookTabs();
      });
      m.removedNodes.forEach(function (n) {
        if (n.nodeType !== 1 || n.__leaving || !m.target.isConnected) return;
        if (n.matches(BODY)) {
          n.__leaving = true;
          if (!putBack(n, m.target, m.nextSibling)) return;
          n.style.pointerEvents = 'none';
          slide(n, false, function () { if (n.parentNode) n.parentNode.removeChild(n); });
        } else if (n.matches(POP)) {
          n.__leaving = true;
          // An exam replacing another exam must not reinsert the old React
          // dialog above the new one. The incoming modal supplies the transition.
          if (n.matches('.scrim.orb-exam-session') && m.target.querySelector(':scope > .scrim.orb-exam-session')) return;
          if (putBack(n, m.target, m.nextSibling)) exitPop(n);
        }
      });
    });
  }).observe(document.body, { childList: true, subtree: true });

  hookTabs();
  if (document.querySelector('.app .view')) pageIn();
  else {
    var first = new MutationObserver(function () {
      if (document.querySelector('.app .view')) { first.disconnect(); hookTabs(); pageIn(); }
    });
    first.observe(document.body, { childList: true, subtree: true });
  }
})();

/* SVG artwork: observe only new illustrations; keep offscreen SVG clocks paused. */
(function () {
  if (!('IntersectionObserver' in window)) return;
  var vis = new Set(), scrolling = false, t = 0;
  var seen = new WeakSet();
  function apply(s) { try { if (vis.has(s) && !scrolling && !document.hidden) s.unpauseAnimations(); else s.pauseAnimations(); } catch (_) { } }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting && e.target.isConnected) vis.add(e.target); else vis.delete(e.target);
      apply(e.target);
    });
  }, { threshold: 0.5 });
  var animationSelector='animate, animateTransform, animateMotion, set';
  function register(el) {
    var s=el.ownerSVGElement;
    while(s && s.ownerSVGElement) s=s.ownerSVGElement;
    if(!s || !s.isConnected || seen.has(s)) return;
    seen.add(s);
    try{s.pauseAnimations()}catch(_){}
    io.observe(s);
  }
  function scan(node) {
    if(node.nodeType===1 && node.matches(animationSelector)) register(node);
    if(node.querySelectorAll) node.querySelectorAll(animationSelector).forEach(register);
  }
  var pending=false, added=new Set(), removed=new Set();
  function flush(){
    pending=false;
    removed.forEach(function(node){
      if(node.isConnected)return;
      function forget(s){if(seen.has(s)&&!s.isConnected){io.unobserve(s);vis.delete(s);seen.delete(s);apply(s)}}
      if(node.matches('svg'))forget(node);
      node.querySelectorAll('svg').forEach(forget);
    });
    added.forEach(function(node){if(node.isConnected)scan(node)});
    added.clear();removed.clear();
  }
  new MutationObserver(function(records){
    records.forEach(function(m){
      m.addedNodes.forEach(function(n){if(n.nodeType===1)added.add(n)});
      m.removedNodes.forEach(function(n){if(n.nodeType===1)removed.add(n)});
    });
    if(!pending&&(added.size||removed.size)){pending=true;requestAnimationFrame(flush)}
  }).observe(document.documentElement,{childList:true,subtree:true});
  scan(document);
  document.addEventListener('visibilitychange',function(){vis.forEach(apply)});
  window.addEventListener('scroll',function(){
    if(!scrolling){scrolling=true;vis.forEach(apply)}
    clearTimeout(t);
    t=setTimeout(function(){scrolling=false;vis.forEach(apply)},160);
  },{passive:true,capture:true});
})();
