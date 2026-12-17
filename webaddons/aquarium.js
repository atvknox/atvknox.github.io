(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const pre = $('stage'), status = $('status');
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const SWAP = { '(': ')', ')': '(', '<': '>', '>': '<', '/': '\\', '\\': '/', '[': ']', ']': '[', '`': "'", "'": '`' };
  const pad = art => { const w = Math.max(...art.map(l => l.length)); return art.map(l => l.padEnd(w)); };
  const flip = art => pad(art).map(l => [...l].reverse().map(c => SWAP[c] || c).join(''));

  // right-facing art; left-facing is mirrored automatically
  const TYPES = [
    { art: ['><>'], v: [9, 15], n: 2 },
    { art: ['><(((o>'], v: [6, 10], n: 2 },
    { art: ['  ,--.', '><(  o)>', "  `--'"], v: [4, 7], n: 1 },
    { art: ['     __,--.__', '><(   .     o  )>', "     `--..--'"], v: [2.5, 4.5], n: 1, min: 60 },
  ];

  let size, cols, rows, fish, bubbles, food, weeds, sand, fed = 0, clock = 0, clickFeed = true;

  function spawn(t) {
    const r = pad(t.art), spd = rnd(...t.v);
    const f = { r, l: flip(t.art), w: r[0].length, h: r.length, spd, vx: spd * (Math.random() < .5 ? -1 : 1), ph: rnd(0, 6.28), amp: rnd(.3, 1.1), wob: rnd(.4, .9) };
    f.x = rnd(0, Math.max(1, cols - f.w));
    f.base = rnd(2, Math.max(3, rows - 3 - f.h));
    f.y = f.base;
    return f;
  }

  function setStatus() { status.textContent = `${fish.length} fish, fed ${fed} ${fed === 1 ? 'time' : 'times'}`; }

  function init() {
    size = PG.size(pre); cols = size.cols; rows = size.rows;
    fish = []; bubbles = []; food = [];
    for (const t of TYPES) { if (t.min && cols < t.min) continue; for (let i = 0; i < t.n; i++) fish.push(spawn(t)); }
    weeds = Array.from({ length: Math.floor(cols / 12) }, () => ({ x: Math.floor(rnd(1, cols - 2)), h: Math.floor(rnd(2, 5)) }));
    sand = Array.from({ length: cols }, () => '._.,:'[Math.floor(Math.random() * 5)]);
    setStatus();
  }

  function bubble(x, y) { if (bubbles.length < 40) bubbles.push({ x, y, vy: rnd(3, 6), ph: rnd(0, 6.3), c: '.oO'[Math.floor(rnd(0, 3))] }); }

  function step(dt) {
    clock += dt;
    for (const o of food) { if (o.y < rows - 2) o.y += o.vy * dt; else o.ttl -= dt; }
    food = food.filter(o => o.ttl > 0);

    for (const f of fish) {
      let target = null, best = 1e9;
      for (const o of food) {
        const d = Math.abs(o.x - (f.x + f.w / 2)) + Math.abs(o.y - (f.y + f.h / 2)) * 2;
        if (d < best) { best = d; target = o; }
      }
      if (target) {
        f.vx = (Math.sign(target.x - (f.x + f.w / 2)) || 1) * f.spd * 1.8;
        f.base += clamp(target.y - (f.y + f.h / 2), -1, 1) * 6 * dt;
      } else {
        f.vx = (Math.sign(f.vx) || 1) * f.spd;
        if (Math.random() < dt * .04) f.vx = -f.vx;
      }
      f.x += f.vx * dt;
      if (f.x < 0) { f.x = 0; f.vx = Math.abs(f.vx); }
      else if (f.x + f.w > cols) { f.x = cols - f.w; f.vx = -Math.abs(f.vx); }
      f.base = clamp(f.base, 2, rows - 3 - f.h);
      f.y = clamp(f.base + Math.sin(clock * f.wob + f.ph) * f.amp, 1, rows - 2 - f.h);
      if (Math.random() < dt * .15) bubble(f.vx > 0 ? f.x + f.w : f.x, f.y);
    }

    for (const f of fish) for (let i = food.length - 1; i >= 0; i--) {
      const o = food[i];
      if (o.x >= f.x - 1 && o.x <= f.x + f.w && o.y >= f.y - 1 && o.y <= f.y + f.h) {
        food.splice(i, 1); fed++; bubble(f.vx > 0 ? f.x + f.w : f.x, f.y); setStatus();
      }
    }

    if (Math.random() < dt * cols / 60) bubble(rnd(1, cols - 2), rows - 2);
    for (const b of bubbles) b.y -= b.vy * dt;
    bubbles = bubbles.filter(b => b.y > 1);
  }

  function render() {
    const g = PG.grid(cols, rows);
    for (let c = 0; c < cols; c++) { g[0][c] = (c + (clock * 3 | 0)) % 5 < 3 ? '~' : '-'; g[rows - 1][c] = sand[c]; }
    for (const w of weeds) for (let i = 0; i < w.h; i++) {
      const s = Math.sin(clock * 1.6 + w.x * .7 + i * .6) > 0;
      const c = w.x + (s ? 1 : 0);
      if (c < cols) g[rows - 2 - i][c] = (i % 2 === 0) === s ? '(' : ')';
    }
    for (const f of fish) (f.vx > 0 ? f.r : f.l).forEach((line, j) => PG.put(g, Math.round(f.y) + j, Math.round(f.x), line));
    for (const o of food) PG.put(g, Math.round(o.y), Math.round(o.x), '*');
    for (const b of bubbles) PG.put(g, Math.round(b.y), Math.round(b.x + Math.sin(clock * 2 + b.ph) * .8), b.c);
    PG.draw(pre, g);
  }

  function feed(col) {
    for (let i = 0; i < 5; i++) food.push({ x: clamp(col + rnd(-3, 3), 0, cols - 1), y: rnd(1, 2.5), vy: rnd(2.5, 4.5), ttl: 7 });
    if (food.length > 60) food.splice(0, food.length - 60);
    if (loop.paused) { loop.play(); sync(); }
  }

  let loop, sync;
  init();
  loop = PG.loop(dt => { step(dt); render(); }, 30, true);
  PG.watch(pre, () => { init(); render(); });

  // the tank *is* the control: click to feed, f/Enter/Space to feed
  pre.addEventListener('pointerdown', e => feed(PG.cellAt(pre, e, size).c));
  pre.addEventListener('keydown', e => {
    if (e.key === 'f' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      feed(Math.floor(rnd(cols * .2, cols * .8)));
    }
  });
})();
