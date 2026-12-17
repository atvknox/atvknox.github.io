(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const pre = $('stage'), status = $('status'), muteBtn = $('mute');
  const ROWS = 13;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const calm = () => PG.reduced; // no wandering or floating bits

  let size, cols, clock = 0, pets = 0, recent = [], lastTouch = 0, muted = false, parts = [], nextZ = 0;
  const cat = { x: 2, tx: 2, state: 'idle', until: 0, pose: 'sit', blinkUntil: 0, nextBlink: 2, nextAct: 6, swishUntil: 0 };

  /* ---------- sprite ---------- */
  function sprite() {
    const s = cat.state;
    const e = s === 'happy' ? '^.^' : s === 'sleep' ? '-.-' : s === 'annoyed' ? 'ò_ó' : clock < cat.blinkUntil ? '-.-' : 'o.o';
    const m = s === 'happy' ? 'w' : s === 'annoyed' ? '-' : s === 'sleep' ? '.' : '^';
    const rate = s === 'annoyed' ? 8 : s === 'happy' || clock < cat.swishUntil ? 4 : 1.2;
    const f = Math.floor(clock * rate) % 2;
    const tail = s === 'sleep' ? '~' : s === 'annoyed' ? ['!', '~'][f] : ['~', '-'][f];
    if (cat.pose === 'loaf' || s === 'sleep') return ['  /\\_/\\  ', ` ( ${e} ) `, `(_______)${tail}`];
    const walking = Math.abs(cat.tx - cat.x) > .05;
    const legs = walking && Math.floor(clock * 6) % 2 ? '(_/_\\_)' : '(_|_|_)';
    return [' /\\_/\\ ', `( ${e} )`, ` > ${m} < `, '/|   |\\', legs + tail];
  }
  const box = () => { const l = sprite(); return { x: Math.round(cat.x), y: ROWS - 1 - l.length, w: 10, h: l.length, l }; };

  /* ---------- sound (only ever after a click, never on load) ---------- */
  let ac = null;
  function ctx() {
    if (muted) return null;
    if (!ac) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ac = new AC(); }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function purr() {
    const c = ctx(); if (!c) return;
    const t = c.currentTime, d = 1.8;
    const n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), data = b.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    n.buffer = b;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
    const am = c.createGain(); am.gain.value = .5;
    const lfo = c.createOscillator(); lfo.frequency.value = 24;
    const depth = c.createGain(); depth.gain.value = .45;
    lfo.connect(depth).connect(am.gain);
    const out = c.createGain();
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(1.4, t + .25); out.gain.linearRampToValueAtTime(0, t + d);
    n.connect(lp).connect(am).connect(out).connect(c.destination);
    n.start(t); lfo.start(t); n.stop(t + d); lfo.stop(t + d);
  }
  function meow(low) {
    const c = ctx(); if (!c) return;
    const t = c.currentTime, d = low ? .5 : .55, k = low ? .75 : 1;
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(420 * k, t); o.frequency.linearRampToValueAtTime(820 * k, t + .14); o.frequency.linearRampToValueAtTime(480 * k, t + d);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 4;
    bp.frequency.setValueAtTime(900, t); bp.frequency.linearRampToValueAtTime(1800, t + .14); bp.frequency.linearRampToValueAtTime(1000, t + d);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + .05); g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(bp).connect(g).connect(c.destination);
    o.start(t); o.stop(t + d + .02);
  }

  /* ---------- behaviour ---------- */
  function hearts() {
    const b = box();
    for (let i = 0; i < 3; i++) parts.push({ x: b.x + rnd(1, 7), y: b.y - 1, vx: calm() ? 0 : rnd(-1, 1), vy: calm() ? 0 : -rnd(2.5, 4), ch: '♥', ttl: 1.1 + rnd(0, .4) });
  }
  function setState(s, dur = 0) {
    cat.state = s; cat.until = clock + dur;
    if (s === 'annoyed') { const b = box(); parts.push({ x: b.x + 8, y: b.y, vx: 0, vy: 0, ch: '#', ttl: .9 }); }
  }
  function pet() {
    recent = recent.filter(t => clock - t < 3); recent.push(clock); lastTouch = clock; pets++;
    let msg;
    if (cat.state === 'sleep') {
      cat.pose = 'sit';
      if (Math.random() < .5) { setState('annoyed', 2.2); msg = 'the cat was sleeping.'; meow(true); }
      else { setState('happy', 2.8); hearts(); msg = 'one eye opens. mrrp.'; purr(); }
    } else if (recent.length > 6 && Math.random() < .6) {
      setState('annoyed', 2.4); msg = pick(['okay. that is enough.', 'the tail says no.', 'too much.']); meow(true);
      if (!calm()) cat.tx = cat.x < cols / 2 ? cols - 12 : 2;
    } else {
      setState('happy', 2.8); hearts();
      const r = Math.random();
      if (r < .6) { msg = pick(['prrrrr', 'purr purr', 'prrrp']); purr(); }
      else if (r < .85) { msg = pick(['mew.', 'mrrp?', 'meow.']); meow(); }
      else msg = pick(['*slow blink*', '*leans into your hand*']);
    }
    status.textContent = `${msg} (pets: ${pets})`;
  }

  function step(dt) {
    clock += dt;
    const dx = cat.tx - cat.x;
    if (Math.abs(dx) > .05) cat.x += Math.sign(dx) * Math.min(Math.abs(dx), 9 * dt);
    if ((cat.state === 'happy' || cat.state === 'annoyed') && clock > cat.until) setState('idle');
    if (cat.state === 'idle') {
      if (clock > cat.nextBlink) { cat.blinkUntil = clock + .18; cat.nextBlink = clock + rnd(2, 5); }
      if (clock > cat.nextAct) {
        cat.nextAct = clock + rnd(5, 10);
        const r = Math.random();
        if (r < .35) cat.pose = cat.pose === 'sit' ? 'loaf' : 'sit';
        else if (r < .65) { if (!calm()) cat.tx = Math.round(rnd(1, Math.max(2, cols - 12))); }
        else cat.swishUntil = clock + 2;
      }
      if (clock - lastTouch > 25) { setState('sleep'); cat.pose = 'loaf'; }
    }
    if (cat.state === 'sleep' && clock > nextZ) {
      const b = box(); nextZ = clock + 1.3;
      parts.push({ x: b.x + 9, y: b.y, vx: calm() ? 0 : .8, vy: calm() ? 0 : -1.2, ch: Math.random() < .5 ? 'z' : 'Z', ttl: 2 });
    }
    for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.ttl -= dt; }
    parts = parts.filter(p => p.ttl > 0);
  }

  function render() {
    const g = PG.grid(cols, ROWS);
    for (let c = 0; c < cols; c++) g[ROWS - 1][c] = '-';
    if (cols > 34) PG.put(g, ROWS - 2, cols - 8, '(@)');
    const b = box();
    b.l.forEach((line, j) => PG.put(g, b.y + j, b.x, line, false));
    for (const p of parts) PG.put(g, Math.round(p.y), Math.round(p.x), p.ch);
    PG.draw(pre, g);
  }

  /* ---------- wiring ---------- */
  size = PG.size(pre, ROWS); cols = size.cols; cat.tx = cat.x = Math.round(cols / 2 - 5);
  const loop = PG.loop(dt => { step(dt); render(); }, 12, true);
  PG.watch(pre, () => { size = PG.size(pre, ROWS); cols = size.cols; cat.tx = cat.x = Math.min(cat.x, cols - 12); render(); });

  const poke = () => pet();
  pre.addEventListener('pointerdown', e => {
    const { r } = PG.cellAt(pre, e, size);
    // generous vertical hitbox — the cat lives in the bottom rows of the stage
    if (r >= ROWS - 7) poke();
    else status.textContent = 'the cat watches you click nothing.';
  });
  pre.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); poke(); } });
})();
