/* ============================================================================
   DARK WOODS: ESCAPE — ENGINE (один движок для всех глав)
   #1 утилиты   #2 ввод   #3 звук   #4 текстуры   #5 декор   #6 сборка мира
   Тайл = 64 px. Данные уровня — в тайлах, мир — в пикселях.
   Публичный API: DW.LEVELS · DW.build · DW.In · DW.Sfx · DW.tex · DW.prop · DW.pal
   ========================================================================== */
const DW = (window.DW = {});
DW.T = 64;
DW.LEVELS = {};
DW.pal = {};

/* ==== #1 утилиты ========================================================= */
DW.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
DW.lerp = (a, b, t) => a + (b - a) * t;
DW.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
DW.hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
DW.rng = (seed) => { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
DW.angLerp = (a, b, t) => a + (((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * t;

/* ==== #2 ввод ============================================================ */
DW.In = {
  keys: {}, hits: new Set(), mx: 0, my: 0, lmb: false, rmb: false,
  init(cvs) {
    addEventListener('keydown', (e) => {
      if (!e.repeat) this.hits.add(e.code);
      this.keys[e.code] = true;
      if (['Space', 'KeyE', 'KeyF', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; this.lmb = this.rmb = false; });
    cvs.addEventListener('mousemove', (e) => {
      const r = cvs.getBoundingClientRect();
      this.mx = e.clientX - r.left; this.my = e.clientY - r.top;
    });
    cvs.addEventListener('mousedown', (e) => {
      DW.Sfx.init();
      if (e.button === 0) this.lmb = true;
      if (e.button === 2) this.rmb = true;
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.lmb = false;
      if (e.button === 2) this.rmb = false;
    });
    cvs.addEventListener('contextmenu', (e) => e.preventDefault());
  },
  down(...c) { return c.some((k) => this.keys[k]); },
  hit(c) { return this.hits.has(c); },
  flush() { this.hits.clear(); }
};

/* ==== #3 звук (процедурный, без файлов) ================================= */
DW.Sfx = {
  on: true, ac: null,
  init() {
    if (!this.ac) { try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ac = null; } }
  },
  tone(f1, f2, dur, type, vol) {
    const ac = this.ac; if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.03);
  },
  noise(dur, vol, freq) {
    const ac = this.ac; if (!ac) return;
    const t = ac.currentTime, n = Math.floor(ac.sampleRate * dur);
    const b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ac.createBufferSource(); s.buffer = b;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ac.createGain(); g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(ac.destination); s.start(t);
  },
  play(k) {
    if (!this.on || !this.ac) return;
    switch (k) {
      case 'shot': this.tone(420, 60, .09, 'square', .16); this.noise(.12, .22, 2200); break;
      case 'shotgun': this.tone(220, 40, .18, 'sawtooth', .2); this.noise(.26, .3, 1500); break;
      case 'eshot': this.tone(320, 70, .08, 'square', .09); break;
      case 'swing': this.noise(.09, .1, 900); break;
      case 'hit': this.noise(.08, .18, 700); this.tone(160, 60, .08, 'triangle', .1); break;
      case 'hurt': this.tone(180, 70, .16, 'sawtooth', .12); break;
      case 'die': this.noise(.3, .26, 500); this.tone(120, 40, .3, 'sawtooth', .13); break;
      case 'pick': this.tone(660, 1200, .09, 'square', .1); break;
      case 'open': this.tone(300, 520, .12, 'triangle', .09); break;
      case 'deny': this.tone(140, 110, .12, 'square', .08); break;
      case 'win': [0, 1, 2].forEach((i) => setTimeout(() => this.tone(440 * Math.pow(1.26, i), 440 * Math.pow(1.26, i), .18, 'square', .1), i * 140)); break;
    }
  }
};

/* ==== #4 текстуры (процедурные, кэш в canvas) =========================== */
DW.tex = {
  cv: {}, pt: {},
  pat(ctx, name) {
    if (this.pt[name]) return this.pt[name];
    return (this.pt[name] = ctx.createPattern(this.make(name), 'repeat'));
  },
  make(name) {
    if (this.cv[name]) return this.cv[name];
    const S = 128, cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const x = cv.getContext('2d');
    let seed = 9;
    for (let i = 0; i < name.length; i++) seed = seed * 31 + name.charCodeAt(i);
    const R = DW.rng(seed), rnd = (a, b) => a + R() * (b - a);
    const base = {
      forest: '#0e1d14', dirt: '#211a12', asphalt: '#24282d', concrete: '#34383e',
      wood: '#43291a', metal: '#2b313a', lab: '#e8eef4', labwall: '#dde6ef',
      fence: '#191c20', grain: 'rgba(0,0,0,0)'
    }[name] || '#1b1e23';
    x.fillStyle = base; x.fillRect(0, 0, S, S);

    const speck = (n, r1, r2, cols, al) => {
      for (let i = 0; i < n; i++) {
        x.globalAlpha = rnd(al * .25, al);
        x.fillStyle = cols[(R() * cols.length) | 0];
        x.beginPath(); x.arc(rnd(0, S), rnd(0, S), rnd(r1, r2), 0, 6.283); x.fill();
      }
      x.globalAlpha = 1;
    };
    const cracks = (n, col) => {
      for (let i = 0; i < n; i++) {
        x.strokeStyle = col; x.lineWidth = rnd(.7, 1.8);
        let px = rnd(0, S), py = rnd(0, S);
        x.beginPath(); x.moveTo(px, py);
        for (let s = 0; s < 5; s++) { px += rnd(-18, 18); py += rnd(-18, 18); x.lineTo(px, py); }
        x.stroke();
      }
    };

    if (name === 'forest') {
      speck(140, 6, 20, ['#132a1c', '#0c1f15', '#173220'], .65);
      speck(220, 1, 2.6, ['#1e4a2b', '#2a6136', '#183a25'], .5);
      for (let i = 0; i < 90; i++) {
        x.strokeStyle = `rgba(${40 + R() * 40 | 0},${90 + R() * 70 | 0},${50 + R() * 40 | 0},.5)`;
        x.lineWidth = rnd(.6, 1.5);
        const px = rnd(0, S), py = rnd(0, S);
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + rnd(-4, 4), py - rnd(4, 11)); x.stroke();
      }
    } else if (name === 'dirt') {
      speck(260, 2, 7, ['#2b2117', '#171009', '#382a1d'], .6);
      speck(90, 1, 2, ['#4a3826', '#120d08'], .5);
      cracks(4, 'rgba(0,0,0,.35)');
    } else if (name === 'asphalt') {
      speck(420, .8, 2.4, ['#2c3036', '#1b1e22', '#383d44'], .55);
      speck(40, 5, 13, ['#202429', '#1a1d21'], .35);
      cracks(5, 'rgba(10,12,14,.55)');
      for (let i = 0; i < 3; i++) {
        x.fillStyle = 'rgba(120,140,160,.05)';
        x.beginPath(); x.ellipse(rnd(0, S), rnd(0, S), rnd(14, 34), rnd(8, 20), rnd(0, 3), 0, 6.283); x.fill();
      }
    } else if (name === 'concrete') {
      speck(300, 1, 5, ['#3b4046', '#2b2f34', '#474d55'], .5);
      speck(50, 6, 16, ['#31353a'], .3);
      cracks(3, 'rgba(15,17,20,.5)');
    } else if (name === 'wood') {
      for (let y = 0; y < S; y += 32) {
        x.fillStyle = ['#442b1b', '#3d2617', '#4a2f1e'][(y / 32) % 3 | 0];
        x.fillRect(0, y, S, 30);
        x.strokeStyle = 'rgba(12,8,5,.75)'; x.lineWidth = 2;
        x.beginPath(); x.moveTo(0, y + 31); x.lineTo(S, y + 31); x.stroke();
        for (let i = 0; i < 8; i++) {
          x.strokeStyle = 'rgba(90,60,36,.25)'; x.lineWidth = 1;
          const py = y + rnd(3, 27);
          x.beginPath(); x.moveTo(rnd(0, S), py); x.lineTo(rnd(0, S), py + rnd(-1, 1)); x.stroke();
        }
        x.fillStyle = 'rgba(20,14,9,.8)';
        x.beginPath(); x.arc(12, y + 15, 2, 0, 6.283); x.fill();
        x.beginPath(); x.arc(S - 14, y + 15, 2, 0, 6.283); x.fill();
      }
    } else if (name === 'metal') {
      for (let y = 0; y < S; y += 64) for (let px = 0; px < S; px += 64) {
        x.fillStyle = 'rgba(255,255,255,.03)'; x.fillRect(px, y, 62, 62);
        x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 2; x.strokeRect(px, y, 64, 64);
        x.fillStyle = 'rgba(160,180,200,.25)';
        for (let i = 4; i < 64; i += 12) { x.beginPath(); x.arc(px + i, y + 6, 1.6, 0, 6.283); x.fill(); }
      }
      speck(60, 2, 9, ['#2f353d', '#1d2228'], .35);
    } else if (name === 'lab') {
      x.fillStyle = '#dfe7ee'; x.fillRect(0, 0, S, S);
      for (let ty = 0; ty < S; ty += 32) for (let tx = 0; tx < S; tx += 32) {
        x.fillStyle = ['#eef4f9', '#e9f0f6', '#f2f7fb', '#e6edf4'][(R() * 4) | 0];
        x.fillRect(tx + 1, ty + 1, 30, 30);
        x.strokeStyle = 'rgba(150,168,184,.55)'; x.lineWidth = 1.4;
        x.strokeRect(tx + .5, ty + .5, 31, 31);
      }
      speck(70, .6, 1.8, ['#c9d5e0', '#b9c7d4'], .3);
      const sheen = x.createLinearGradient(0, 0, S, S);
      sheen.addColorStop(0, 'rgba(255,255,255,.5)');
      sheen.addColorStop(.45, 'rgba(255,255,255,0)');
      sheen.addColorStop(1, 'rgba(180,205,225,.18)');
      x.fillStyle = sheen; x.fillRect(0, 0, S, S);
    } else if (name === 'labwall') {
      x.fillStyle = '#e3eaf1'; x.fillRect(0, 0, S, S);
      for (let ty = 0; ty < S; ty += 64) for (let tx = 0; tx < S; tx += 64) {
        x.fillStyle = 'rgba(255,255,255,.65)'; x.fillRect(tx + 2, ty + 2, 60, 60);
        x.strokeStyle = 'rgba(140,158,175,.6)'; x.lineWidth = 2;
        x.strokeRect(tx + 1, ty + 1, 62, 62);
      }
      x.fillStyle = 'rgba(120,140,160,.18)'; x.fillRect(0, 0, S, 6);
      speck(40, 1, 4, ['#cfdae5'], .3);
    } else if (name === 'fence') {
      x.fillStyle = '#14171b'; x.fillRect(0, 0, S, S);
      speck(120, 2, 9, ['#1b1f24', '#101317'], .4);
    } else if (name === 'grain') {
      for (let i = 0; i < 900; i++) {
        x.globalAlpha = rnd(.08, .35);
        x.fillStyle = R() > .5 ? '#ffffff' : '#000000';
        x.fillRect(rnd(0, S), rnd(0, S), 1, 1);
      }
      x.globalAlpha = 1;
    }
    this.cv[name] = cv;
    return cv;
  }
};

/* ==== #5 декор (все объекты рисуются кодом) ============================= */
/* Радиусы коллизий: 0 = проходимо. */
DW.SOLID = {
  tree: 16, pine: 15, rock: 15, stump: 12, barrel: 13, crate: 17,
  container: 38, car: 30, dumpster: 23, table: 22, shelf: 24, tank: 17,
  monitor: 12, locker: 18, machine: 25, cart: 17, plant: 9, chair: 7,
  lamp: 5, bush: 0, cone: 0, puddle: 0, pipe: 0, fence: 0
};

const SH = (c, rx, ry, a = .32) => {
  c.fillStyle = `rgba(0,0,0,${a})`;
  c.beginPath(); c.ellipse(0, 3, rx, ry, 0, 0, 6.283); c.fill();
};

DW.prop = {
  tree(c, p) {
    const h = DW.hash(p.x | 0, p.y | 0), k = .85 + h * .4;
    SH(c, 24 * k, 11 * k);
    c.fillStyle = '#241a10'; c.fillRect(-4 * k, -6 * k, 8 * k, 15 * k);
    const cols = ['#102a1a', '#173a24', '#1e4d2e'];
    for (let l = 0; l < 3; l++) {
      c.fillStyle = cols[l];
      const rr = (25 - l * 7) * k;
      for (let a = 0; a < 6; a++) {
        const ang = a / 6 * 6.283 + h * 2;
        c.beginPath();
        c.arc(Math.cos(ang) * rr * .55, -14 * k + Math.sin(ang) * rr * .42, rr, 0, 6.283);
        c.fill();
      }
    }
    c.fillStyle = 'rgba(140,230,170,.09)';
    c.beginPath(); c.arc(-7 * k, -26 * k, 9 * k, 0, 6.283); c.fill();
  },
  pine(c, p) {
    const h = DW.hash(p.x | 0, p.y | 0), k = .85 + h * .4;
    SH(c, 18 * k, 8 * k);
    c.fillStyle = '#241a10'; c.fillRect(-3 * k, -4, 6 * k, 10 * k);
    for (let l = 0; l < 3; l++) {
      c.fillStyle = ['#0e2a1a', '#153a23', '#1c4c2d'][l];
      const w = (30 - l * 8) * k, y = -2 - l * 12 * k;
      c.beginPath();
      c.moveTo(0, y - 28 * k); c.lineTo(w, y + 16 * k); c.lineTo(-w, y + 16 * k);
      c.closePath(); c.fill();
    }
  },
  bush(c, p) {
    const h = DW.hash(p.x | 0, p.y | 0), k = .8 + h * .5;
    SH(c, 16 * k, 7 * k, .25);
    for (let i = 0; i < 5; i++) {
      const ang = i / 5 * 6.283 + h * 3;
      c.fillStyle = i % 2 ? '#1a3d25' : '#12301d';
      c.beginPath();
      c.arc(Math.cos(ang) * 8 * k, Math.sin(ang) * 5 * k, 9 * k, 0, 6.283);
      c.fill();
    }
  },
  rock(c, p) {
    const h = DW.hash(p.x | 0, p.y | 0), k = .8 + h * .6;
    SH(c, 14 * k, 7 * k);
    c.fillStyle = '#3a3f45';
    c.beginPath();
    for (let i = 0; i < 7; i++) {
      const ang = i / 7 * 6.283, rr = (11 + h * 6) * k * (i % 2 ? .82 : 1);
      c[i ? 'lineTo' : 'moveTo'](Math.cos(ang) * rr, Math.sin(ang) * rr * .75);
    }
    c.closePath(); c.fill();
    c.fillStyle = 'rgba(200,210,220,.16)';
    c.beginPath(); c.ellipse(-3 * k, -4 * k, 5 * k, 3 * k, -.4, 0, 6.283); c.fill();
  },
  stump(c) {
    SH(c, 13, 6);
    c.fillStyle = '#31220f'; c.beginPath(); c.arc(0, 0, 12, 0, 6.283); c.fill();
    c.strokeStyle = '#5b4023'; c.lineWidth = 2;
    c.beginPath(); c.arc(0, 0, 8, 0, 6.283); c.stroke();
    c.beginPath(); c.arc(0, 0, 4, 0, 6.283); c.stroke();
  },
  barrel(c) {
    SH(c, 14, 7);
    c.fillStyle = '#7f1d1d'; c.beginPath(); c.arc(0, 0, 13, 0, 6.283); c.fill();
    c.strokeStyle = '#ef4444'; c.lineWidth = 2;
    c.beginPath(); c.arc(0, 0, 13, 0, 6.283); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(0, 0, 8, 0, 6.283); c.stroke();
    c.fillStyle = '#fbbf24'; c.beginPath(); c.arc(0, 0, 3.5, 0, 6.283); c.fill();
  },
  crate(c) {
    SH(c, 17, 8);
    c.fillStyle = '#5a3a20'; c.fillRect(-16, -16, 32, 32);
    c.strokeStyle = '#2a1a0d'; c.lineWidth = 2; c.strokeRect(-16, -16, 32, 32);
    c.strokeStyle = 'rgba(150,105,60,.8)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-16, -16); c.lineTo(16, 16); c.moveTo(16, -16); c.lineTo(-16, 16); c.stroke();
    c.strokeRect(-16, -16, 32, 32);
  },
  container(c, p) {
    const blue = DW.hash(p.x, p.y) > .5;
    SH(c, 40, 18, .34);
    c.fillStyle = blue ? '#1e3a52' : '#4a2c1e';
    c.fillRect(-38, -22, 76, 44);
    c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 2; c.strokeRect(-38, -22, 76, 44);
    for (let i = -30; i < 38; i += 8) {
      c.fillStyle = 'rgba(255,255,255,.055)'; c.fillRect(i, -20, 3, 40);
    }
    c.fillStyle = 'rgba(0,0,0,.32)'; c.fillRect(-38, -22, 76, 6);
    c.fillStyle = '#94a3b8'; c.fillRect(29, -18, 3, 36);
    c.fillStyle = 'rgba(200,120,60,.25)';
    c.beginPath(); c.ellipse(-24, 12, 10, 6, .3, 0, 6.283); c.fill();
  },
  car(c, p) {
    const hue = DW.hash(p.x, p.y);
    SH(c, 30, 14);
    c.save();
    c.rotate(hue > .5 ? 0 : 1.5708);
    c.fillStyle = '#0b1220'; c.beginPath(); c.roundRect(-30, -18, 60, 36, 8); c.fill();
    c.fillStyle = hue > .7 ? '#1d4ed8' : hue > .4 ? '#b91c1c' : '#334155';
    c.beginPath(); c.roundRect(-30, -18, 60, 36, 8); c.fill();
    c.strokeStyle = 'rgba(226,232,240,.45)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = 'rgba(8,15,26,.9)';
    c.fillRect(-14, -14, 28, 10); c.fillRect(-14, 4, 28, 10);
    c.fillStyle = '#fde68a'; c.fillRect(25, -14, 5, 5); c.fillRect(25, 9, 5, 5);
    c.restore();
  },
  dumpster(c) {
    SH(c, 23, 10);
    c.fillStyle = '#14532d'; c.fillRect(-22, -15, 44, 30);
    c.strokeStyle = '#166534'; c.lineWidth = 3; c.strokeRect(-22, -15, 44, 30);
    c.fillStyle = '#22c55e'; c.globalAlpha = .5; c.fillRect(-22, -15, 44, 7); c.globalAlpha = 1;
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(-22, 8, 44, 4);
  },
  cone(c) {
    SH(c, 8, 4, .25);
    c.fillStyle = '#f97316';
    c.beginPath(); c.moveTo(0, -14); c.lineTo(7, 8); c.lineTo(-7, 8); c.closePath(); c.fill();
    c.fillStyle = '#f8fafc'; c.fillRect(-4.5, -3, 9, 3);
    c.fillStyle = '#c2410c'; c.fillRect(-9, 8, 18, 3);
  },
  puddle(c, p) {
    const h = DW.hash(p.x, p.y), k = .8 + h * .5;
    c.fillStyle = 'rgba(20,32,42,.55)';
    c.beginPath(); c.ellipse(0, 0, 22 * k, 13 * k, h * 2, 0, 6.283); c.fill();
    c.fillStyle = 'rgba(120,190,230,.14)';
    c.beginPath(); c.ellipse(-5, -4, 9 * k, 4 * k, h * 2, 0, 6.283); c.fill();
  },
  lamp(c) {
    SH(c, 9, 4, .3);
    c.fillStyle = '#334155'; c.fillRect(-3, -26, 6, 28);
    c.fillStyle = '#94a3b8'; c.beginPath(); c.arc(0, -28, 7, 0, 6.283); c.fill();
    c.save();
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(0, -28, 2, 0, -28, 120);
    g.addColorStop(0, 'rgba(255,225,160,.30)');
    g.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, -28, 120, 0, 6.283); c.fill();
    c.restore();
  },
  table(c) {
    SH(c, 30, 18, .28);
    c.fillStyle = '#8fa3b5'; c.fillRect(-30, -20, 60, 40);
    c.fillStyle = '#c7d6e2'; c.fillRect(-29, -19, 58, 6);
    c.strokeStyle = 'rgba(60,76,90,.8)'; c.lineWidth = 2; c.strokeRect(-30, -20, 60, 40);
    for (let i = -18; i < 18; i += 14) {
      c.fillStyle = ['#38bdf8', '#a855f7', '#22c55e', '#f97316'][(DW.hash(i, 3) * 4) | 0];
      c.globalAlpha = .85;
      c.fillRect(i, 4, 5, 9);
      c.globalAlpha = 1;
    }
  },
  shelf(c) {
    SH(c, 24, 10);
    c.fillStyle = '#94a3b8'; c.fillRect(-23, -22, 46, 44);
    c.fillStyle = '#5b6675'; c.fillRect(-21, -20, 42, 40);
    for (let r = 0; r < 3; r++) {
      c.fillStyle = '#cbd5e1'; c.fillRect(-21, -20 + r * 13, 42, 4);
      for (let i = 0; i < 5; i++) {
        c.fillStyle = ['#22d3ee', '#f472b6', '#4ade80', '#fbbf24'][(DW.hash(i, r) * 4) | 0];
        c.fillRect(-19 + i * 8, -16 + r * 13, 4, 7);
      }
    }
  },
  tank(c) {
    SH(c, 18, 8);
    c.fillStyle = 'rgba(190,230,250,.22)';
    c.beginPath(); c.roundRect(-14, -26, 28, 50, 9); c.fill();
    c.fillStyle = 'rgba(74,222,128,.45)';
    c.beginPath(); c.roundRect(-13, -3, 26, 26, 6); c.fill();
    c.strokeStyle = 'rgba(230,245,255,.75)'; c.lineWidth = 2;
    c.beginPath(); c.roundRect(-14, -26, 28, 50, 9); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.fillRect(-10, -20, 3, 30);
    c.fillStyle = '#cbd5e1'; c.fillRect(-16, -30, 32, 6);
  },
  monitor(c) {
    SH(c, 11, 6, .25);
    c.fillStyle = '#1e293b'; c.fillRect(-11, -12, 22, 20);
    c.fillStyle = '#052e2b'; c.fillRect(-9, -10, 18, 13);
    c.fillStyle = 'rgba(34,211,238,.55)';
    for (let i = 0; i < 4; i++) c.fillRect(-8, -9 + i * 3, 8 + DW.hash(i, 1) * 8, 1);
    c.fillStyle = '#0f172a'; c.fillRect(-4, 8, 8, 4);
  },
  cart(c) {
    SH(c, 18, 8, .28);
    c.fillStyle = '#aab8c6'; c.fillRect(-17, -14, 34, 22);
    c.fillStyle = '#dbe4ec'; c.fillRect(-17, -14, 34, 4);
    c.strokeStyle = 'rgba(60,76,90,.7)'; c.lineWidth = 1.6; c.strokeRect(-17, -14, 34, 22);
    c.strokeStyle = '#94a3b8'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-12, -14); c.lineTo(-12, -26); c.moveTo(12, -14); c.lineTo(12, -26); c.stroke();
    c.beginPath(); c.moveTo(-12, -26); c.lineTo(12, -26); c.stroke();
    c.fillStyle = '#0f172a';
    c.beginPath(); c.arc(-11, 10, 3, 0, 6.283); c.fill();
    c.beginPath(); c.arc(11, 10, 3, 0, 6.283); c.fill();
  },
  plant(c) {
    SH(c, 10, 5, .25);
    c.fillStyle = '#b45309'; c.fillRect(-8, 0, 16, 12);
    c.fillStyle = '#78350f'; c.fillRect(-9, -1, 18, 4);
    for (let i = 0; i < 6; i++) {
      const ang = -1.6 + i * .35;
      c.fillStyle = i % 2 ? '#15803d' : '#166534';
      c.beginPath();
      c.ellipse(Math.cos(ang) * 10, -8 + Math.sin(ang) * 8, 10, 4, ang, 0, 6.283);
      c.fill();
    }
  },
  locker(c) {
    SH(c, 19, 9);
    c.fillStyle = '#0f766e'; c.fillRect(-18, -22, 36, 44);
    c.strokeStyle = '#14b8a6'; c.lineWidth = 2; c.strokeRect(-18, -22, 36, 44);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-1, -22, 2, 44);
    c.fillStyle = '#0b3b38';
    c.fillRect(-15, -18, 10, 2); c.fillRect(-15, -13, 10, 2);
    c.fillRect(5, -18, 10, 2); c.fillRect(5, -13, 10, 2);
    c.fillStyle = '#e2e8f0'; c.fillRect(-5, -2, 3, 8); c.fillRect(3, -2, 3, 8);
  },
  pipe(c) {
    c.fillStyle = '#5b6675'; c.fillRect(-32, -8, 64, 16);
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(-32, -8, 64, 4);
    c.strokeStyle = 'rgba(20,26,34,.7)'; c.lineWidth = 2; c.strokeRect(-32, -8, 64, 16);
    c.fillStyle = '#94a3b8'; c.fillRect(-6, -11, 12, 22);
    c.fillStyle = '#ef4444'; c.beginPath(); c.arc(0, 0, 4, 0, 6.283); c.fill();
  },
  machine(c) {
    SH(c, 26, 12);
    c.fillStyle = '#334155'; c.fillRect(-25, -20, 50, 38);
    c.fillStyle = '#475569'; c.fillRect(-23, -18, 46, 8);
    c.strokeStyle = '#0f172a'; c.lineWidth = 2; c.strokeRect(-25, -20, 50, 38);
    c.fillStyle = '#052e2b'; c.fillRect(-18, -6, 22, 14);
    c.fillStyle = 'rgba(34,211,238,.6)';
    for (let i = 0; i < 3; i++) c.fillRect(-17, -4 + i * 4, 12 + DW.hash(i, 5) * 8, 1.5);
    c.fillStyle = '#ef4444'; c.beginPath(); c.arc(15, -2, 3, 0, 6.283); c.fill();
    c.fillStyle = '#22c55e'; c.beginPath(); c.arc(15, 8, 3, 0, 6.283); c.fill();
  },
  chair(c) {
    SH(c, 9, 5, .25);
    c.fillStyle = '#94a3b8'; c.fillRect(-8, -8, 16, 14);
    c.fillStyle = '#64748b'; c.fillRect(-8, -14, 16, 5);
    c.fillStyle = '#475569'; c.fillRect(-7, 6, 3, 4); c.fillRect(4, 6, 3, 4);
  },
  fence(c) {
    c.fillStyle = '#4a2f1c'; c.fillRect(-32, -4, 64, 6);
    c.fillStyle = '#5a3a20'; c.fillRect(-32, -14, 64, 5);
    for (let i = -28; i <= 28; i += 14) {
      c.fillStyle = '#3d2614'; c.fillRect(i - 2, -18, 5, 32);
    }
  }
};

/* ==== #6 сборка мира из данных уровня =================================== */
DW.build = function (d) {
  const w = d.w, h = d.h, grid = new Uint8Array(w * h);
  const put = (r, v) => {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        grid[y * w + x] = v;
      }
    }
  };
  (d.areas || []).forEach((r) => put(r, 1));
  (d.holes || []).forEach((r) => put(r, 0));

  const L = Object.assign({}, d, { grid, w, h });
  L.isFloor = (tx, ty) => tx >= 0 && ty >= 0 && tx < w && ty < h && grid[ty * w + tx] === 1;
  L.floorAt = (px, py) => L.isFloor(Math.floor(px / DW.T), Math.floor(py / DW.T));
  L.spawnPx = { x: (d.spawn.x + .5) * DW.T, y: (d.spawn.y + .5) * DW.T };
  L.props = (d.props || []).map((p) => ({
    t: p.t,
    x: (p.x + .5) * DW.T + (p.dx || 0),
    y: (p.y + .5) * DW.T + (p.dy || 0),
    r: DW.SOLID[p.t] || 0
  }));

  if (d.exit) {
    L.exitBox = {
      x: d.exit.x * DW.T, y: d.exit.y * DW.T,
      w: d.exit.w * DW.T, h: d.exit.h * DW.T, to: d.exit.to
    };
  }

  if (d.scatter && d.scatter.length) {
    const R = DW.rng(w * 131 + h * 17 + 7);
    const edge = [];
    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) {
        if (L.isFloor(tx, ty)) continue;
        if (L.isFloor(tx - 1, ty) || L.isFloor(tx + 1, ty) || L.isFloor(tx, ty - 1) || L.isFloor(tx, ty + 1)) edge.push([tx, ty]);
      }
    }
    d.scatter.forEach((s) => {
      for (let i = 0; i < s.n && edge.length; i++) {
        const cell = edge[(R() * edge.length) | 0];
        const jx = (R() - .5) * .7, jy = (R() - .5) * .7;
        L.props.push({
          t: s.t,
          x: (cell[0] + .5 + jx) * DW.T,
          y: (cell[1] + .5 + jy) * DW.T,
          r: 0
        });
      }
    });
  }
  L.props.sort((a, b) => a.y - b.y);
  return L;
};
