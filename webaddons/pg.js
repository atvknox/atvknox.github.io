/* pg.js: the few helpers every experiment shares. */
(() => {
  'use strict';
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const PG = (window.PG = { reduced: mq.matches });
  mq.addEventListener('change', e => { PG.reduced = e.matches; });

  // size of one character cell in px
  PG.cell = pre => {
    const s = document.createElement('span');
    s.style.cssText = 'position:absolute;visibility:hidden;display:inline-block;white-space:pre';
    s.textContent = 'M'.repeat(20);
    pre.appendChild(s);
    const r = s.getBoundingClientRect();
    s.remove();
    return { w: r.width / 20, h: r.height };
  };

  // how many columns/rows fit in a <pre>. fixedRows pins the height.
  PG.size = (pre, fixedRows) => {
    const c = PG.cell(pre);
    if (fixedRows) pre.style.height = Math.ceil(fixedRows * c.h) + "px";
  else pre.style.height = "";
    return {
      cols: Math.max(24, Math.floor(pre.clientWidth / c.w)),
      rows: fixedRows || Math.max(8, Math.floor(pre.clientHeight / c.h)),
      cw: c.w, ch: c.h,
    };
  };

  PG.grid = (cols, rows, fill = ' ') => Array.from({ length: rows }, () => Array(cols).fill(fill));

  // write a string into the grid; spaces are transparent unless solid
  PG.put = (g, r, c, s, solid) => {
    const row = g[r];
    if (!row) return;
    for (let i = 0; i < s.length; i++) {
      const x = c + i;
      if (x >= 0 && x < row.length && (solid || s[i] !== ' ')) row[x] = s[i];
    }
  };

  // only touch the DOM when the picture actually changed
  PG.draw = (pre, g) => {
    const t = g.map(r => r.join('')).join('\n');
    if (t !== pre._t) pre.textContent = pre._t = t;
  };

  PG.cellAt = (pre, e, s) => {
    const r = pre.getBoundingClientRect();
    return { c: Math.floor((e.clientX - r.left) / s.cw), r: Math.floor((e.clientY - r.top) / s.ch) };
  };

  // rAF loop: capped fps, stops when the tab is hidden, starts paused under
  // prefers-reduced-motion unless force is set (for things the user starts).
  PG.loop = (fn, fps = 30, force = false) => {
    let id = 0, last = 0, on = false, user = true;
    const gap = 1000 / fps - 1;
    const tick = t => {
      id = requestAnimationFrame(tick);
      const d = t - last;
      if (d < gap) return;
      last = t;
      fn(Math.min(d, 100) / 1000, t);
    };
    const start = () => { if (on) return; on = true; last = performance.now(); id = requestAnimationFrame(tick); };
    const stop = () => { on = false; cancelAnimationFrame(id); };
    const api = {
      get paused() { return !user; },
      play() { user = true; if (!document.hidden) start(); },
      pause() { user = false; stop(); },
      toggle() { user ? api.pause() : api.play(); },
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (user) start(); });
    if (PG.reduced && !force) { user = false; fn(0, 0); } else api.play();
    return api;
  };

  PG.bindPause = (btn, loop, note) => {
    const sync = () => { btn.textContent = loop.paused ? 'play' : 'pause'; btn.setAttribute('aria-pressed', String(loop.paused)); };
    btn.addEventListener('click', () => { loop.toggle(); sync(); });
    if (PG.reduced && note) note.hidden = false;
    sync();
    return sync;
  };

  // re-run fn (debounced) when the element's size really changes
  PG.watch = (el, fn) => {
    let w = el.clientWidth, h = el.clientHeight, t;
    new ResizeObserver(() => {
      if (el.clientWidth === w && el.clientHeight === h) return;
      clearTimeout(t);
      t = setTimeout(() => { fn(); w = el.clientWidth; h = el.clientHeight; }, 120);
    }).observe(el);
  };
})();
