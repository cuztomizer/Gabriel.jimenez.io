/* ==========================================================================
   PURPLE DEPTH — gabrieljimenez.io concept
   Vanilla JS, classic script, no dependencies. Works from file://.
   - Content is fully visible without this file (it only adds motion + email).
   - All motion is transform/opacity, driven from one requestAnimationFrame loop.
   - Parallax/pinned scenes only on wide screens; nothing moves under
     prefers-reduced-motion.
   ========================================================================== */
(function () {
  'use strict';

  var win = window;
  var doc = document;
  var root = doc.documentElement;

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function round3(v) { return Math.round(v * 1000) / 1000; }

  /* ------------------------------------------------------------------
     1 · Email: assembled at runtime so the address never sits in the HTML.
         Without JS the same links fall back to LinkedIn.
     ------------------------------------------------------------------ */
  var EMAIL = ['jimenez', 'gabe'].join('.') + '@' + ['gmail', 'com'].join('.');
  $$('[data-email]').forEach(function (a) {
    a.setAttribute('href', 'mailto:' + EMAIL);
    a.removeAttribute('target');
    a.removeAttribute('rel');
    var label = a.querySelector('[data-email-label]');
    if (label) label.textContent = label.getAttribute('data-email-label');
    var k = a.querySelector('[data-email-k]');
    if (k) k.textContent = 'Email';
    var v = a.querySelector('[data-email-v]');
    if (v) v.textContent = EMAIL;
  });
  $$('[data-email-text]').forEach(function (el) { el.textContent = EMAIL; });

  /* 2 · "Download résumé" prints the page through the print stylesheet */
  $$('.js-print').forEach(function (b) {
    b.addEventListener('click', function () { win.print(); });
  });

  /* 3 · Footer year */
  $$('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

  /* ------------------------------------------------------------------
     4 · Mobile menu
     ------------------------------------------------------------------ */
  var nav = $('#nav');
  var toggle = $('.nav__toggle');
  function setMenu(open) {
    if (!nav || !toggle) return;
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    var l = toggle.querySelector('.nav__toggle-label');
    if (l) l.textContent = open ? 'Close' : 'Menu';
  }
  if (nav && toggle) {
    toggle.addEventListener('click', function () { setMenu(!nav.classList.contains('is-open')); });
    $$('#nav-menu a, #nav-menu button').forEach(function (a) {
      a.addEventListener('click', function () { setMenu(false); });
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
    });
  }

  /* ------------------------------------------------------------------
     5 · Capability modes
         motion : animations allowed (no reduced-motion preference)
         fx     : scroll-linked depth (wide screens, realistic viewport height)
         pin    : sticky "keynote" scenes
         spot   : cursor spotlight (mouse / trackpad only — never on touch)
     ------------------------------------------------------------------ */
  function mq(q) {
    return win.matchMedia ? win.matchMedia(q) : { matches: false };
  }
  var mqReduce = mq('(prefers-reduced-motion: reduce)');
  var mqWide = mq('(min-width: 900px)');
  var mqFine = mq('(hover: hover) and (pointer: fine)');
  var mode = { motion: false, fx: false, pin: false, spot: false };

  function computeModes() {
    var vh = win.innerHeight;
    /* A viewport taller than any real screen (poster / full-page capture)
       gets the finished, static composition: no reveals, no count-ups. */
    var poster = vh > 1400;
    root.classList.toggle('poster', poster);
    mode.motion = !mqReduce.matches && !poster;
    mode.fx = mode.motion && mqWide.matches && vh >= 520 && vh <= 1400;
    mode.pin = mode.fx && vh >= 620;
    mode.spot = mode.motion && mqFine.matches;
    root.classList.toggle('motion', mode.motion);
    root.classList.toggle('fx', mode.fx);
    root.classList.toggle('pin', mode.pin);
    root.classList.toggle('spot', mode.spot);
  }

  /* ------------------------------------------------------------------
     6 · Reveal on enter (content is visible by default; only hidden
         while .motion is on and the element hasn't been reached yet)
     ------------------------------------------------------------------ */
  function revealAll() {
    $$('.rv').forEach(function (e) { e.classList.add('in'); });
    var m = $('.map');
    if (m) m.classList.add('draw');
  }

  function setupReveal() {
    var items = $$('.rv');
    if (!mode.motion || !('IntersectionObserver' in win)) { revealAll(); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    items.forEach(function (e) { io.observe(e); });
  }

  function formatNum(n) {
    return Math.round(n).toLocaleString('en-US');
  }

  /* Stats that move.
     Product and App Store counts are the product cards (data-product), so
     they stay tied to the list the products section renders.
     Years are full years since July 2009, when he joined American Express.
     Commits and Synapse numbers are read from data/github-stats.json, which
     a daily Action fills from the GitHub API. If that file is missing or the
     request fails, the numbers already in the HTML stay. */
  function setStat(name, value, text) {
    var shown = text != null ? text : formatNum(value);
    $$('[data-stat="' + name + '"]').forEach(function (el) {
      if (el.hasAttribute('data-count')) el.setAttribute('data-count', String(Math.round(value)));
      el.textContent = shown;
    });
  }
  function applyLocalStats() {
    var products = $$('[data-product]').length;
    var onStore = $$('[data-product][data-app-store]').length;
    if (products > 0) setStat('products', products);
    if (onStore > 0) setStat('app-store', onStore);
    var now = new Date();
    var years = now.getFullYear() - 2009;
    if (now.getMonth() < 6) years -= 1;
    if (years > 0) setStat('years', years);
  }
  function applyGithubStats(data) {
    if (!data || typeof data !== 'object') return;
    var commits = data.commitsLast12Months;
    if (typeof commits === 'number' && isFinite(commits) && commits > 0) setStat('commits', commits);
    var syn = data.synapse;
    if (!syn || typeof syn !== 'object') return;
    if (typeof syn.authorCommits === 'number' && syn.authorCommits > 0) setStat('synapse-author', syn.authorCommits);
    if (typeof syn.totalCommits === 'number' && syn.totalCommits > 0) setStat('synapse-total', syn.totalCommits);
    if (typeof syn.rank === 'number' && syn.rank > 0) setStat('synapse-rank', syn.rank, '#' + syn.rank);
  }
  function loadGithubStats() {
    if (!win.fetch) return;
    fetch('data/github-stats.json', { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) throw new Error('stats');
      return res.json();
    }).then(applyGithubStats).catch(function () { /* HTML fallbacks stay */ });
  }

  /* 7 · Counters animate up to the numbers in the HTML (or just applied). */
  function setupCounters() {
    var items = $$('[data-count]');
    if (!mode.motion || !('IntersectionObserver' in win)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        countUp(en.target);
      });
    }, { threshold: 0.5 });
    items.forEach(function (e) { io.observe(e); });
  }
  function countUp(el) {
    var to = parseFloat(el.getAttribute('data-count'));
    if (!isFinite(to)) return;
    var dur = 1100 + Math.min(600, Math.log(to + 1) * 60);
    var t0 = null;
    function step(now) {
      if (t0 === null) t0 = now;
      var k = clamp((now - t0) / dur, 0, 1);
      var target = parseFloat(el.getAttribute('data-count'));
      if (!isFinite(target)) target = to;
      var val = Math.round(target * (1 - Math.pow(1 - k, 4)));
      el.textContent = val.toLocaleString('en-US');
      if (k < 1) win.requestAnimationFrame(step);
      else el.textContent = formatNum(target);
    }
    el.textContent = '0';
    win.requestAnimationFrame(step);
  }

  /* 8 · Active section → nav highlight + depth gauge readout */
  function setupActive() {
    var sections = $$('main > section[id]');
    var links = $$('.nav__menu a[href^="#"], .rail a[href^="#"]');
    var num = $('.rail__num');
    var index = {};
    sections.forEach(function (s, i) { index[s.id] = i; });
    function setActive(id) {
      links.forEach(function (a) {
        if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
      if (num && index[id] !== undefined) num.textContent = (index[id] < 9 ? '0' : '') + (index[id] + 1);
    }
    if (!('IntersectionObserver' in win)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setActive(en.target.id); });
    }, { rootMargin: '-45% 0px -54% 0px', threshold: 0 });
    sections.forEach(function (s) { io.observe(s); });
  }

  /* ------------------------------------------------------------------
     9 · The depth engine: one rAF loop, transform/opacity only
     ------------------------------------------------------------------ */
  var fleet = $('.fleet');
  var spotlight = $('.spotlight');
  var progress = $('.nav__progress');
  var planes = [];  // fixed star layers
  var layers = [];  // [data-depth] parallax elements
  var scenes = [];  // [data-scene] pinned keynote scenes
  var scrubs = [];  // [data-scrub] enter/track progress
  var S = { vh: 0, docH: 0, px: -1, py: -1, sx: -1, sy: -1, tx: 0, ty: 0, lastH: -1, lastTilt: '' };
  var ticking = false;

  function measure() {
    var y = win.scrollY || win.pageYOffset || 0;
    S.vh = win.innerHeight;
    S.docH = root.scrollHeight;
    function box(el) { var r = el.getBoundingClientRect(); return { top: r.top + y, h: r.height }; }
    planes = $$('.space__layer').map(function (el) {
      return { el: el, speed: parseFloat(el.getAttribute('data-speed')) || 0, tile: parseFloat(el.getAttribute('data-tile')) || 0, last: '' };
    });
    layers = $$('[data-depth]').map(function (el) {
      var b = box(el.parentElement); /* the host is never transformed by us */
      return { el: el, d: parseFloat(el.getAttribute('data-depth')) || 0, top: b.top, h: b.h, last: '' };
    });
    scenes = $$('[data-scene]').map(function (el) {
      var b = box(el);
      return { el: el, name: el.getAttribute('data-scene'), top: b.top, h: b.h, last: -1 };
    });
    scrubs = $$('[data-scrub]').map(function (el) {
      var b = box(el);
      return { el: el, track: el.getAttribute('data-scrub') === 'track', top: b.top, h: b.h, last: -1 };
    });
  }

  function resetInline() {
    planes.concat(layers).forEach(function (o) { o.el.style.transform = ''; o.last = ''; });
    scrubs.forEach(function (s) { s.el.style.removeProperty('--t'); s.last = -1; });
    scenes.forEach(function (s) { s.el.style.removeProperty('--fan'); s.el.style.removeProperty('--p'); s.last = -1; });
    if (fleet) { ['--h', '--px', '--py'].forEach(function (p) { fleet.style.removeProperty(p); }); }
    S.lastH = -1; S.lastTilt = '';
  }

  function tick() {
    if (!ticking) { ticking = true; win.requestAnimationFrame(frame); }
  }

  function frame() {
    ticking = false;
    var y = win.scrollY || win.pageYOffset || 0;
    var vh = S.vh;
    var again = false;
    var i, o, v;

    if (progress) progress.style.setProperty('--progress', (y / Math.max(1, S.docH - vh)).toFixed(4));

    if (mode.fx) {
      /* Far planes: stars move slower than the page and wrap on their tile */
      for (i = 0; i < planes.length; i++) {
        o = planes[i];
        v = (-(o.tile ? (y * o.speed) % o.tile : y * o.speed)).toFixed(1);
        if (v !== o.last) { o.el.style.transform = 'translate3d(0,' + v + 'px,0)'; o.last = v; }
      }
      /* Mid / near planes: offset relative to the viewport centre */
      for (i = 0; i < layers.length; i++) {
        o = layers[i];
        var c = (o.top + o.h / 2) - (y + vh / 2);
        if (Math.abs(c) > vh * 1.6 + o.h / 2) continue;
        v = (-c * o.d).toFixed(1);
        if (v !== o.last) { o.el.style.transform = 'translate3d(0,' + v + 'px,0)'; o.last = v; }
      }
      /* Scrubbed elements get a 0→1 --t */
      for (i = 0; i < scrubs.length; i++) {
        o = scrubs[i];
        var t = o.track
          ? clamp((y + vh * 0.62 - o.top) / Math.max(1, o.h), 0, 1)
          : easeOut(clamp((y + vh - o.top) / (vh * 0.8), 0, 1));
        t = round3(t);
        if (t !== o.last) { o.el.style.setProperty('--t', t); o.last = t; }
      }
      /* Hero fleet stands up as you leave the hero */
      if (fleet) {
        var h = round3(easeOut(clamp(y / (vh * 0.9), 0, 1)));
        if (h !== S.lastH) { fleet.style.setProperty('--h', h); S.lastH = h; }
      }
    }

    if (mode.pin) {
      for (i = 0; i < scenes.length; i++) {
        o = scenes[i];
        var span = o.h - vh;
        var p = span > 0 ? clamp((y - o.top) / span, 0, 1) : 1;
        var val = o.name === 'strategiz'
          ? easeInOut(clamp((p - 0.03) / 0.66, 0, 1))
          : easeInOut(clamp((p - 0.02) / 0.72, 0, 1));
        val = round3(val);
        if (val !== o.last) { o.el.style.setProperty(o.name === 'strategiz' ? '--fan' : '--p', val); o.last = val; }
      }
    }

    /* Pointer: smoothed spotlight + subtle tilt of the hero devices */
    if (mode.spot && S.px >= 0) {
      if (S.sx < 0) { S.sx = S.px; S.sy = S.py; }
      S.sx += (S.px - S.sx) * 0.14;
      S.sy += (S.py - S.sy) * 0.14;
      if (spotlight) spotlight.style.transform = 'translate3d(' + S.sx.toFixed(1) + 'px,' + S.sy.toFixed(1) + 'px,0)';
      if (Math.abs(S.px - S.sx) > 0.4 || Math.abs(S.py - S.sy) > 0.4) again = true;

      if (fleet && mode.fx && y < vh * 1.2) {
        var tx = (S.sx / win.innerWidth - 0.5) * 2;
        var ty = (S.sy / vh - 0.5) * 2;
        var key = tx.toFixed(3) + ',' + ty.toFixed(3);
        if (key !== S.lastTilt) {
          fleet.style.setProperty('--px', tx.toFixed(3));
          fleet.style.setProperty('--py', ty.toFixed(3));
          S.lastTilt = key;
        }
      }
    }

    if (again) tick();
  }

  /* Cursor glow on glass cards (desktop pointers only) */
  doc.addEventListener('pointermove', function (e) {
    if (!mode.spot || e.pointerType === 'touch') return;
    S.px = e.clientX; S.py = e.clientY;
    tick();
    var g = e.target && e.target.closest ? e.target.closest('.glass') : null;
    if (g) {
      var r = g.getBoundingClientRect();
      g.style.setProperty('--mx', Math.round(e.clientX - r.left) + 'px');
      g.style.setProperty('--my', Math.round(e.clientY - r.top) + 'px');
    }
  }, { passive: true });

  /* ------------------------------------------------------------------
     10 · Platform system map (graft from the Blueprint concept)
          Routes draft out of Cidadel once the figure is in view, then
          request packets travel hub -> product and the product pings on
          arrival. Hover or focus a product to light its route.
          Decorative only: no numbers, no fake telemetry.
     ------------------------------------------------------------------ */
  var SVGNS = 'http://www.w3.org/2000/svg';
  var mapFig = $('.map');
  var M = { svg: null, layer: null, routes: [], packets: [], raf: 0, timer: 0, running: false, armed: false, drawn: false, visible: false, last: 0 };

  function mapDraw() { if (mapFig) mapFig.classList.add('draw'); }

  function visibleMap() {
    var svgs = mapFig ? $$('svg.sysmap', mapFig) : [];
    for (var i = 0; i < svgs.length; i++) { if (svgs[i].getBoundingClientRect().width > 0) return svgs[i]; }
    return null;
  }
  function mapBind() {
    var svg = visibleMap();
    M.svg = svg;
    M.layer = svg ? $('.m-packets', svg) : null;
    M.routes = svg ? $$('.route', svg).map(function (p) {
      var key = p.getAttribute('data-node');
      return { p: p, len: p.getTotalLength(), ping: svg.querySelector('.m-node[data-node="' + key + '"] .m-ping') };
    }) : [];
    return !!M.layer && M.routes.length > 0;
  }
  function mapClear() {
    M.packets.forEach(function (k) { if (k.g.parentNode) k.g.parentNode.removeChild(k.g); });
    M.packets = [];
  }
  function dot(cls, r) {
    var c = doc.createElementNS(SVGNS, 'circle');
    c.setAttribute('class', cls);
    c.setAttribute('r', r);
    return c;
  }
  function spawn(now) {
    var route = M.routes[(Math.random() * M.routes.length) | 0];
    var g = doc.createElementNS(SVGNS, 'g');
    g.appendChild(dot('pkt-glow', 7));
    g.appendChild(dot('pkt-dot', 3));
    M.layer.appendChild(g);
    M.packets.push({ g: g, r: route, t0: now, dur: 650 + route.len * 3.2 });
  }
  function ping(el) {
    if (!el || !el.animate) return;
    el.animate(
      [{ opacity: 0.9, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.12, 1.4)' }],
      { duration: 900, easing: 'cubic-bezier(.16, 1, .3, 1)' }
    );
  }
  function mapFrame(now) {
    M.raf = 0;
    if (!M.running) return;
    if (now - M.last > 380 && M.packets.length < 6) { spawn(now); M.last = now; }
    for (var i = M.packets.length - 1; i >= 0; i--) {
      var k = M.packets[i];
      var t = (now - k.t0) / k.dur;
      if (t >= 1) {
        if (k.g.parentNode) k.g.parentNode.removeChild(k.g);
        M.packets.splice(i, 1);
        ping(k.r.ping);
        continue;
      }
      var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      var pt = k.r.p.getPointAtLength(e * k.r.len);
      k.g.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ')');
    }
    M.raf = win.requestAnimationFrame(mapFrame);
  }
  function mapStart() {
    if (M.running || !M.armed || !M.visible || doc.hidden || !mode.motion) return;
    if (!M.svg && !mapBind()) return;
    M.running = true;
    M.raf = win.requestAnimationFrame(mapFrame);
  }
  function mapStop() {
    M.running = false;
    if (M.raf) { win.cancelAnimationFrame(M.raf); M.raf = 0; }
    mapClear();
  }

  function setupMap() {
    if (!mapFig) return;
    $$('.sysmap .m-node', mapFig).forEach(function (node) {
      var key = node.getAttribute('data-node');
      var svg = node.closest ? node.closest('svg') : node.ownerSVGElement;
      var lit = svg ? $$('.route[data-node="' + key + '"]', svg) : [];
      function on() { node.classList.add('is-hot'); lit.forEach(function (r) { r.classList.add('is-hot'); }); }
      function off() { node.classList.remove('is-hot'); lit.forEach(function (r) { r.classList.remove('is-hot'); }); }
      node.addEventListener('pointerenter', on);
      node.addEventListener('pointerleave', off);
      node.addEventListener('focus', on);
      node.addEventListener('blur', off);
    });
    if (!mode.motion || !('IntersectionObserver' in win)) { mapDraw(); M.armed = true; }
    if (!('IntersectionObserver' in win)) return;
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        M.visible = en.isIntersecting;
        if (!M.drawn && (!mode.motion || en.intersectionRatio >= 0.28)) {
          M.drawn = true;
          mapDraw();
          /* traffic starts once the drafting sequence has finished */
          M.timer = setTimeout(function () { M.armed = true; mapStart(); }, mode.motion ? 2300 : 0);
        }
        if (M.visible) mapStart(); else mapStop();
      });
    }, { threshold: [0, 0.28] }).observe(mapFig);
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) mapStop(); else mapStart(); });
  }
  function mapRebind() {
    if (M.svg && visibleMap() !== M.svg) { mapStop(); M.svg = null; mapStart(); }
  }

  /* ------------------------------------------------------------------
     11 · Boot
     ------------------------------------------------------------------ */
  function onModeChange() {
    computeModes();
    resetInline();
    if (!mode.motion) { revealAll(); mapStop(); }
    else mapStart();
    measure();
    tick();
  }

  computeModes();
  applyLocalStats();
  loadGithubStats();
  setupReveal();
  setupCounters();
  setupActive();
  setupMap();
  measure();
  frame();
  win.__depthReady = true;

  win.addEventListener('scroll', tick, { passive: true });

  var resizeTimer = 0;
  win.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var before = mode.fx + '|' + mode.pin;
      computeModes();
      if (before !== mode.fx + '|' + mode.pin) resetInline();
      measure();
      tick();
      mapRebind();
    }, 120);
  }, { passive: true });

  /* Opening or closing an "All N concepts" panel changes the page height:
     re-measure so the parallax, the timeline and the pinned scenes below stay in step.
     (toggle doesn't bubble, so listen in the capture phase.) */
  var remeasure = 0;
  doc.addEventListener('toggle', function (e) {
    if (!e.target || e.target.tagName !== 'DETAILS' || remeasure) return;
    remeasure = win.requestAnimationFrame(function () { remeasure = 0; measure(); tick(); });
  }, true);

  win.addEventListener('load', function () { measure(); tick(); });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { measure(); tick(); });

  [mqReduce, mqWide, mqFine].forEach(function (m) {
    if (m.addEventListener) m.addEventListener('change', onModeChange);
    else if (m.addListener) m.addListener(onModeChange);
  });

  /* Printing never shows half-revealed content */
  win.addEventListener('beforeprint', function () { revealAll(); setMenu(false); });
})();
