/* ============================================================================
   DARK WOODS: ESCAPE — GAME (логика, рендер, переходы)
   #1 оболочка   #2 состояние   #3 предметы   #4 загрузка главы   #5 обновление
   #6 рендер     #7 HUD   #8 переходы/сохранение
   Зависит от js/engine.js и js/levels/*.js (подключать в этом порядке).
   ========================================================================== */
const cvs = document.getElementById('gameCanvas');
const ctx = cvs.getContext('2d');
const lcv = document.createElement('canvas');      /* слой освещения */
const lctx = lcv.getContext('2d');
const $ = (id) => document.getElementById(id);

let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cvs.width = Math.floor(W * DPR); cvs.height = Math.floor(H * DPR);
  lcv.width = cvs.width; lcv.height = cvs.height;
  cvs.style.width = W + 'px'; cvs.style.height = H + 'px';
}
window.addEventListener('resize', resize);
resize();
DW.In.init(cvs);

/* ==== #2 состояние ======================================================= */
const G = {
  chapter: 1, L: null, player: null,
  enemies: [], chests: [], bullets: [], parts: [], decals: [],
  cam: { x: 0, y: 0, shake: 0 },
  inv: new Array(9).fill(null), slot: 0, ammo: 36, hp: 100,
  kills: 0, time: 0, state: 'card', cardT: 0, fade: 1, fadeT: 0, hurt: 0,
  near: null, toastT: 0
};

/* ==== #3 предметы ======================================================== */
const ITEMS = {
  knife:   { name: 'НОЖ',        icon: '🔪', melee: 30, rate: .34, range: 58 },
  bat:     { name: 'БИТА',       icon: '🏏', melee: 42, rate: .52, range: 66 },
  pistol:  { name: 'ПИСТОЛЕТ',   icon: '🔫', gun: 1, dmg: 40, rate: .30, spread: .03, spd: 1050, sfx: 'shot' },
  shotgun: { name: 'ДРОБОВИК',   icon: '💥', gun: 1, dmg: 20, pellets: 6, rate: .78, spread: .18, spd: 900, sfx: 'shotgun' },
  uzi:     { name: 'УЗИ',        icon: '🧨', gun: 1, dmg: 16, rate: .09, spread: .10, spd: 980, sfx: 'shot' },
  medkit:  { name: 'АПТЕЧКА',    icon: '➕', heal: 45, use: 1 }
};
Object.keys(ITEMS).forEach((k) => { ITEMS[k].id = k; });

/* ==== #4 загрузка главы ================================================== */
function load(ch) {
  G.chapter = ch;
  const d = DW.LEVELS[ch];
  G.L = DW.build(d);

  G.player = {
    x: G.L.spawnPx.x, y: G.L.spawnPx.y, r: 15, ang: -1.57,
    hp: G.hp, cd: 0, swing: 0, walk: 0, flash: 0, muzzle: 0, step: 0
  };
  G.enemies = (d.enemies || []).map((e) => ({
    x: (e.x + .5) * DW.T, y: (e.y + .5) * DW.T, r: 15,
    t: e.t, ang: 0, hp: e.t === 'gunner' ? 46 : 62,
    cd: .8 + Math.random() * 1.4, alive: true, hurt: 0, walk: 0, mv: 0
  }));
  G.chests = (d.chests || []).map((c) => ({
    x: (c.x + .5) * DW.T, y: (c.y + .5) * DW.T, open: false, bob: Math.random() * 6
  }));
  G.total = G.enemies.length;
  G.bullets = []; G.parts = []; G.decals = []; G.cam.shake = 0;
  G.cam.x = G.player.x; G.cam.y = G.player.y;
  G.state = 'card'; G.cardT = 1.7; G.fade = 1;

  $('chapterNum').textContent = '0' + ch;
  $('chapterTitle').textContent = d.name;
  $('objective').textContent = d.objective;
  $('cardSub').textContent = d.sub;
  $('cardTitle').textContent = d.name;
  $('card').classList.remove('off');
  hud();
}

/* ==== хелперы ============================================================ */
const aliveCount = () => G.enemies.reduce((n, e) => n + (e.alive ? 1 : 0), 0);
const exitOpen = () => !!G.L.exitBox && aliveCount() === 0;

function canStand(x, y, r) {
  const k = r * .68;
  return G.L.floorAt(x - k, y - k) && G.L.floorAt(x + k, y - k) &&
         G.L.floorAt(x - k, y + k) && G.L.floorAt(x + k, y + k);
}
function los(ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 26);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (!G.L.floorAt(ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
  }
  return true;
}
function pushProps(e) {
  for (const p of G.L.props) {
    if (!p.r) continue;
    const dx = e.x - p.x, dy = e.y - p.y, md = e.r + p.r;
    if (Math.abs(dx) > md || Math.abs(dy) > md) continue;
    const d = Math.hypot(dx, dy) || 1;
    if (d < md) { e.x = p.x + (dx / d) * md; e.y = p.y + (dy / d) * md; }
  }
}
function moveEnt(e, dx, dy) {
  if (canStand(e.x + dx, e.y, e.r)) e.x += dx;
  if (canStand(e.x, e.y + dy, e.r)) e.y += dy;
  pushProps(e);
  e.walk = (e.walk || 0) + Math.hypot(dx, dy) * .06;
}
function particle(x, y, col, n, spd, life, size) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, s = spd * (.3 + Math.random());
    G.parts.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: life * (.6 + Math.random() * .8), max: life,
      col, size: size * (.5 + Math.random())
    });
  }
}
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('show'); G.toastT = 1.8;
}
function shake(v) { G.cam.shake = Math.min(22, G.cam.shake + v); }

/* ==== #5 обновление ====================================================== */
function update(dt) {
  G.time += dt;
  G.cam.shake *= Math.pow(.0015, dt);

  if (G.state === 'card') {
    G.cardT -= dt;
    G.fade = Math.max(0, Math.min(1, G.cardT / .9));
    if (G.cardT <= 0) { G.state = 'play'; $('card').classList.add('off'); }
  } else if (G.state === 'fade') {
    G.fadeT += dt;
    G.fade = Math.min(1, G.fadeT / .55);
    if (G.fadeT >= .75) {
      const to = G.L.exitBox.to;
      if (to === 'end') { endGame(true); }
      else { G.hp = Math.min(100, G.player.hp + 25); save(); load(to); }
    }
  }

  if (G.toastT > 0 && (G.toastT -= dt) <= 0) $('toast').classList.remove('show');
  if (G.state !== 'play') { DW.In.flush(); return; }

  const p = G.player;
  p.cd -= dt; p.swing -= dt; p.flash -= dt; p.muzzle -= dt;
  const ct = { x: G.cam.x - W / 2, y: G.cam.y - H / 2 };

  /* --- движение --- */
  let dx = 0, dy = 0;
  if (DW.In.down('KeyA', 'ArrowLeft')) dx--;
  if (DW.In.down('KeyD', 'ArrowRight')) dx++;
  if (DW.In.down('KeyW', 'ArrowUp')) dy--;
  if (DW.In.down('KeyS', 'ArrowDown')) dy++;
  const len = Math.hypot(dx, dy) || 1;
  const spd = 232;
  moveEnt(p, (dx / len) * spd * dt * (dx || dy ? 1 : 0), (dy / len) * spd * dt * (dx || dy ? 1 : 0));

  /* --- прицел --- */
  p.ang = DW.angLerp(p.ang, Math.atan2(DW.In.my - (p.y - ct.y), DW.In.mx - (p.x - ct.x)), .35);

  /* --- слоты --- */
  for (let i = 1; i <= 9; i++) if (DW.In.hit('Digit' + i)) { G.slot = i - 1; hud(); }
  if (DW.In.hit('KeyF')) useItem();

  /* --- стрельба / удар --- */
  if (DW.In.lmb && p.cd <= 0) attack();

  /* --- подбор: ближайший сундук --- */
  G.near = null;
  let bd = 78;
  for (const c of G.chests) {
    if (c.open) continue;
    const d = DW.dist(p.x, p.y, c.x, c.y);
    if (d < bd) { bd = d; G.near = c; }
  }
  if (G.near && DW.In.hit('KeyE')) openChest(G.near);

  /* --- враги --- */
  for (const e of G.enemies) if (e.alive) updateEnemy(e, dt);
  G.enemies = G.enemies.filter((e) => e.alive || (e.hurt > 0));

  /* --- пули --- */
  for (const b of G.bullets) updateBullet(b, dt);
  G.bullets = G.bullets.filter((b) => b.life > 0);

  /* --- частицы --- */
  for (const q of G.parts) {
    q.x += q.vx * dt; q.y += q.vy * dt;
    q.vx *= Math.pow(.06, dt); q.vy *= Math.pow(.06, dt);
    q.life -= dt;
  }
  G.parts = G.parts.filter((q) => q.life > 0);
  if (G.parts.length > 300) G.parts.splice(0, G.parts.length - 300);

  /* --- камера --- */
  G.cam.x = DW.lerp(G.cam.x, p.x, Math.min(1, 8 * dt));
  G.cam.y = DW.lerp(G.cam.y, p.y, Math.min(1, 8 * dt));

  /* --- выход --- */
  if (G.L.exitBox && exitOpen()) {
    const b = G.L.exitBox;
    if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) {
      G.state = 'fade'; G.fadeT = 0;
      DW.Sfx.play('pick');
    }
  }

  /* --- смерть --- */
  if (p.hp <= 0) { p.hp = 0; endGame(false); }

  hud();
  DW.In.flush();
}

function attack() {
  const p = G.player, it = G.inv[G.slot];
  if (!it) return;
  if (it.use) { useItem(); return; }
  if (it.gun) {
    if (G.ammo <= 0) { DW.Sfx.play('deny'); p.cd = .3; return; }
    G.ammo--;
    p.cd = it.rate; p.muzzle = .07; p.swing = .12;
    shake(2.2); DW.Sfx.play(it.sfx);
    const n = it.pellets || 1;
    for (let i = 0; i < n; i++) {
      const a = p.ang + (Math.random() - .5) * it.spread * 2;
      G.bullets.push({
        x: p.x + Math.cos(p.ang) * 20, y: p.y + Math.sin(p.ang) * 20,
        vx: Math.cos(a) * it.spd, vy: Math.sin(a) * it.spd,
        dmg: it.dmg, life: 1.1, own: 'p'
      });
    }
    particle(p.x + Math.cos(p.ang) * 24, p.y + Math.sin(p.ang) * 24, '#fde68a', 4, 90, .18, 2.4);
  } else if (it.melee) {
    p.cd = it.rate; p.swing = .22; DW.Sfx.play('swing');
    for (const e of G.enemies) {
      if (!e.alive) continue;
      const d = DW.dist(p.x, p.y, e.x, e.y);
      if (d > it.melee + e.r) continue;
      const a = Math.atan2(e.y - p.y, e.x - p.x);
      let diff = Math.abs(((a - p.ang + Math.PI * 3) % 6.283) - Math.PI);
      if (diff < 1.15) hurtEnemy(e, it.melee, a);
    }
  }
}

function useItem() {
  const p = G.player, it = G.inv[G.slot];
  if (!it) return;
  if (it.heal) {
    if (p.hp >= 100) { toast('ЗДОРОВЬЕ ПОЛНОЕ'); return; }
    p.hp = Math.min(100, p.hp + it.heal);
    G.inv[G.slot] = null; G.slot = 0; DW.Sfx.play('pick'); toast('+' + it.heal + ' HP'); hud();
  } else toast('ЭТО НЕ АПТЕЧКА');
}

function hurtEnemy(e, dmg, a) {
  e.hp -= dmg; e.hurt = .12;
  DW.Sfx.play('hit');
  particle(e.x, e.y, '#b91c1c', 6, 130, .45, 3);
  for (let i = 0; i < 3; i++) {
    G.decals.push({
      x: e.x + Math.cos(a + (Math.random() - .5)) * 26,
      y: e.y + Math.sin(a + (Math.random() - .5)) * 26,
      r: 5 + Math.random() * 9, a: .5
    });
  }
  if (e.hp <= 0) {
    e.alive = false; e.hurt = .5; G.kills++;
    DW.Sfx.play('die'); shake(7);
    particle(e.x, e.y, '#7f1d1d', 16, 200, .7, 4);
    G.decals.push({ x: e.x, y: e.y, r: 20 + Math.random() * 12, a: .62 });
  }
}

function updateEnemy(e, dt) {
  const p = G.player;
  e.hurt -= dt; e.cd -= dt; e.swing = (e.swing || 0) - dt;
  const d = DW.dist(e.x, e.y, p.x, p.y);
  const a = Math.atan2(p.y - e.y, p.x - e.x);
  e.ang = DW.angLerp(e.ang, a, Math.min(1, 6 * dt));
  const see = d < 620 && los(e.x, e.y, p.x, p.y);

  if (e.t === 'thug') {
    if (see && d < 420) moveEnt(e, Math.cos(a) * 122 * dt, Math.sin(a) * 122 * dt);
    else {
      e.mv = (e.mv || 0) + dt;
      const w = e.ang + Math.sin(e.mv * 1.4) * .7;
      moveEnt(e, Math.cos(w) * 46 * dt, Math.sin(w) * 46 * dt);
    }
    if (see && d < 34 && e.cd <= 0) {
      e.cd = 1.15; e.swing = .25;
      p.hp -= 12; G.hurt = .32; shake(6); DW.Sfx.play('hurt');
      particle(p.x, p.y, '#b91c1c', 8, 120, .4, 3);
    }
  } else {
    /* gunner: держит дистанцию и стреляет */
    if (see) {
      const want = 250;
      const dir = d < want - 60 ? -1 : d > want + 60 ? 1 : 0;
      if (dir) moveEnt(e, Math.cos(a) * dir * 66 * dt, Math.sin(a) * dir * 66 * dt);
      else moveEnt(e, Math.cos(a + 1.57) * 30 * dt, Math.sin(a + 1.57) * 30 * dt);
      if (d < 560 && e.cd <= 0) {
        e.cd = 1.25 + Math.random() * .7; e.muzzle = .06;
        const ang = a + (Math.random() - .5) * .14;
        G.bullets.push({
          x: e.x + Math.cos(ang) * 18, y: e.y + Math.sin(ang) * 18,
          vx: Math.cos(ang) * 640, vy: Math.sin(ang) * 640,
          dmg: 11, life: 1.4, own: 'e'
        });
        DW.Sfx.play('eshot');
      }
    } else {
      e.mv = (e.mv || 0) + dt;
      const w = e.ang + Math.sin(e.mv) * 1.2;
      moveEnt(e, Math.cos(w) * 34 * dt, Math.sin(w) * 34 * dt);
    }
  }
}

function updateBullet(b, dt) {
  const steps = 3, sx = b.vx * dt / steps, sy = b.vy * dt / steps;
  for (let i = 0; i < steps; i++) {
    b.x += sx; b.y += sy;
    if (!G.L.floorAt(b.x, b.y)) {
      b.life = 0; particle(b.x, b.y, '#cbd5e1', 4, 90, .25, 1.8); return;
    }
    if (b.own === 'p') {
      for (const e of G.enemies) {
        if (!e.alive) continue;
        if (DW.dist(b.x, b.y, e.x, e.y) < e.r + 3) {
          hurtEnemy(e, b.dmg, Math.atan2(b.vy, b.vx)); b.life = 0; return;
        }
      }
    } else if (DW.dist(b.x, b.y, G.player.x, G.player.y) < G.player.r + 3) {
      G.player.hp -= b.dmg; G.hurt = .3; shake(5); DW.Sfx.play('hurt');
      particle(b.x, b.y, '#b91c1c', 7, 120, .4, 3); b.life = 0; return;
    }
  }
  b.life -= dt;
}

function openChest(c) {
  c.open = true; DW.Sfx.play('open');
  const roll = Math.random();
  let msg = '';
  const free = G.inv.indexOf(null);
  if (roll < .30) { G.ammo += 18; msg = '+18 ПАТРОНОВ'; }
  else if (roll < .50) { G.player.hp = Math.min(100, G.player.hp + 25); msg = '+25 HP'; }
  else if (roll < .72) { if (free > -1) { G.inv[free] = ITEMS.medkit; msg = 'АПТЕЧКА'; } else { G.ammo += 12; msg = '+12 ПАТРОНОВ'; } }
  else {
    const pool = ['pistol', 'shotgun', 'uzi', 'bat'];
    const k = pool[(Math.random() * pool.length) | 0];
    if (free > -1) { G.inv[free] = ITEMS[k]; msg = ITEMS[k].name; }
    else { G.ammo += 20; msg = '+20 ПАТРОНОВ'; }
  }
  particle(c.x, c.y, '#fde68a', 10, 110, .6, 2.6);
  toast(msg); hud();
}

/* ==== #6 рендер ========================================================== */
function render() {
  const w = W, h = H;
  const sh = G.state === 'play' ? G.cam.shake : 0;
  const camL = G.cam.x - w / 2 + (Math.random() - .5) * sh;
  const camT = G.cam.y - h / 2 + (Math.random() - .5) * sh;

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = G.L.wallColor;
  ctx.fillRect(0, 0, w, h);

  /* пол: паттерн в экранных координатах (не «плывёт») */
  const pat = DW.tex.pat(ctx, G.L.floor);
  pat.setTransform(new DOMMatrix([1, 0, 0, 1, -(camL % 128), -(camT % 128)]));
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(-camL, -camT);

  drawWalls(camL, camT, w, h);
  for (const d of G.decals) {
    ctx.fillStyle = `rgba(120,16,22,${d.a})`;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill();
  }
  drawExit(camL, camT, w, h);

  /* сцена: декор + сущности сортируются по Y */
  const list = [];
  for (const p of G.L.props) {
    if (p.x < camL - 90 || p.x > camL + w + 90 || p.y < camT - 110 || p.y > camT + h + 90) continue;
    list.push({ y: p.y, f: () => { ctx.save(); ctx.translate(p.x, p.y); DW.prop[p.t] && DW.prop[p.t](ctx, p); ctx.restore(); } });
  }
  for (const c of G.chests) list.push({ y: c.y, f: () => drawChest(c) });
  for (const e of G.enemies) if (e.alive || e.hurt > 0) list.push({ y: e.y, f: () => drawEnemy(e) });
  list.push({ y: G.player.y, f: drawPlayer });
  list.sort((a, b) => a.y - b.y);
  for (const it of list) it.f();

  /* пули и частицы */
  for (const b of G.bullets) {
    ctx.strokeStyle = b.own === 'p' ? '#fde68a' : '#f87171';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * .012, b.y - b.vy * .012);
    ctx.stroke();
  }
  for (const q of G.parts) {
    ctx.globalAlpha = Math.max(0, q.life / q.max);
    ctx.fillStyle = q.col;
    ctx.beginPath(); ctx.arc(q.x, q.y, q.size, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  lighting(camL, camT, w, h);

  /* тонировка главы */
  if (G.L.tint) {
    ctx.globalAlpha = G.L.tint.a;
    ctx.fillStyle = G.L.tint.color;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
  /* урон / вспышка */
  if (G.hurt > 0) {
    G.hurt -= 1 / 60;
    ctx.fillStyle = `rgba(190,18,60,${Math.max(0, G.hurt) * .5})`;
    ctx.fillRect(0, 0, w, h);
  }
  /* затемнение переходов и карточки главы */
  if (G.fade > 0.01) {
    ctx.fillStyle = `rgba(3,5,8,${G.fade})`;
    ctx.fillRect(0, 0, w, h);
  }
  /* прицел */
  const cx = DW.In.mx, cy = DW.In.my;
  ctx.strokeStyle = 'rgba(253,164,175,.85)'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, 6.283);
  ctx.moveTo(cx - 14, cy); ctx.lineTo(cx - 4, cy);
  ctx.moveTo(cx + 4, cy); ctx.lineTo(cx + 14, cy);
  ctx.moveTo(cx, cy - 14); ctx.lineTo(cx, cy - 4);
  ctx.moveTo(cx, cy + 4); ctx.lineTo(cx, cy + 14);
  ctx.stroke();
}

function drawWalls(camL, camT, w, h) {
  const t0x = Math.floor(camL / DW.T), t1x = Math.ceil((camL + w) / DW.T);
  const t0y = Math.floor(camT / DW.T), t1y = Math.ceil((camT + h) / DW.T);
  for (let ty = t0y; ty <= t1y; ty++) {
    for (let tx = t0x; tx <= t1x; tx++) {
      if (G.L.isFloor(tx, ty)) continue;
      const x = tx * DW.T, y = ty * DW.T;
      const hn = DW.hash(tx, ty);
      ctx.fillStyle = G.L.wallColor;
      ctx.fillRect(x, y, DW.T, DW.T);
      ctx.fillStyle = `rgba(255,255,255,${.03 + hn * .05})`;
      ctx.fillRect(x + 2, y + 2, DW.T - 4, DW.T - 4);
      /* ребро: тень на пол */
      if (G.L.isFloor(tx, ty + 1)) {
        ctx.fillStyle = 'rgba(0,0,0,.42)';
        ctx.fillRect(x, y + DW.T, DW.T, 10);
      }
      if (G.L.isFloor(tx + 1, ty)) {
        ctx.fillStyle = 'rgba(0,0,0,.28)';
        ctx.fillRect(x + DW.T, y, 9, DW.T);
      }
      ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, DW.T - 2, DW.T - 2);
    }
  }
}

function drawExit(camL, camT, w, h) {
  const b = G.L.exitBox; if (!b) return;
  const open = exitOpen();
  const pulse = .5 + Math.sin(G.time * 4) * .5;
  ctx.fillStyle = open ? `rgba(34,197,94,${.14 + pulse * .14})` : `rgba(244,63,94,${.10 + pulse * .08})`;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = open ? '#22c55e' : '#f43f5e';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  ctx.lineDashOffset = -G.time * 40;
  ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
  ctx.setLineDash([]);
  ctx.fillStyle = open ? '#86efac' : '#fda4af';
  ctx.font = '10px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(open ? 'ВЫХОД' : 'ЗАКРЫТО: ' + aliveCount(), b.x + b.w / 2, b.y + b.h / 2 + 4);
  ctx.textAlign = 'left';
}

function drawChest(c) {
  ctx.save(); ctx.translate(c.x, c.y);
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(0, 4, 16, 7, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = c.open ? '#3f3f46' : '#7c4a1e';
  ctx.fillRect(-14, -10, 28, 20);
  ctx.strokeStyle = c.open ? '#52525b' : '#a16207';
  ctx.lineWidth = 2; ctx.strokeRect(-14, -10, 28, 20);
  ctx.fillStyle = c.open ? '#27272a' : '#eab308';
  ctx.fillRect(-4, -3, 8, 7);
  if (!c.open) {
    const g = .25 + Math.sin(G.time * 3 + c.bob) * .12;
    ctx.fillStyle = `rgba(234,179,8,${g})`;
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, 6.283); ctx.fill();
  }
  ctx.restore();
}

function drawPlayer() {
  const p = G.player;
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.beginPath(); ctx.ellipse(0, 5, 16, 8, 0, 0, 6.283); ctx.fill();
  const s = Math.sin(p.walk) * 5, it = G.inv[G.slot];

  /* ноги */
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-8 + s, -4, 6, 14); ctx.fillRect(2 - s, -4, 6, 14);

  ctx.rotate(p.ang);
  /* корпус */
  ctx.fillStyle = p.flash > 0 ? '#fecdd3' : '#e2e8f0';
  ctx.beginPath(); ctx.roundRect(-10, -11, 22, 22, 8); ctx.fill();
  ctx.strokeStyle = '#be123c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f43f5e'; ctx.fillRect(-7, -11, 14, 5);
  /* голова */
  ctx.fillStyle = '#fcd34d';
  ctx.beginPath(); ctx.arc(4, 0, 6, 0, 6.283); ctx.fill();

  /* оружие */
  if (it && it.gun) {
    ctx.fillStyle = '#111827'; ctx.fillRect(10, -3, 18, 6);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(24, -2, 4, 4);
  } else if (it && it.melee) {
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(10, -2, 16, 4);
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(24, -4, 10, 6);
  }
  /* замах / вспышка */
  if (p.swing > 0) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, p.swing * 4)})`;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 40, -.9, .9); ctx.stroke();
  }
  if (p.muzzle > 0) {
    ctx.fillStyle = 'rgba(253,224,71,.9)';
    ctx.beginPath(); ctx.arc(30, 0, 9, 0, 6.283); ctx.fill();
  }
  ctx.restore();
}

function drawEnemy(e) {
  ctx.save(); ctx.translate(e.x, e.y);
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.beginPath(); ctx.ellipse(0, 5, 16, 8, 0, 0, 6.283); ctx.fill();

  if (!e.alive) {           /* труп */
    ctx.globalAlpha = Math.max(0, e.hurt * 2);
    ctx.fillStyle = '#4c1d24';
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 11, e.ang, 0, 6.283); ctx.fill();
    ctx.restore(); return;
  }

  const s = Math.sin(e.walk) * 4;
  ctx.fillStyle = '#3f1d24';
  ctx.fillRect(-8 + s, -4, 6, 14); ctx.fillRect(2 - s, -4, 6, 14);

  ctx.rotate(e.ang);
  ctx.fillStyle = e.hurt > 0 ? '#fecaca' : (e.t === 'gunner' ? '#a16207' : '#9f1239');
  ctx.beginPath(); ctx.roundRect(-10, -11, 22, 22, 8); ctx.fill();
  ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#7f1d1d'; ctx.fillRect(-7, -11, 14, 5);
  ctx.fillStyle = '#fca5a5';
  ctx.beginPath(); ctx.arc(4, 0, 6, 0, 6.283); ctx.fill();

  if (e.t === 'gunner') { ctx.fillStyle = '#111827'; ctx.fillRect(10, -3, 16, 6); }
  else { ctx.fillStyle = '#78716c'; ctx.fillRect(10, -2, 14, 4); }

  if (e.muzzle > 0) {
    ctx.fillStyle = 'rgba(248,113,113,.85)';
    ctx.beginPath(); ctx.arc(28, 0, 7, 0, 6.283); ctx.fill();
    e.muzzle -= .016;
  }
  if (e.swing > 0) {
    ctx.strokeStyle = 'rgba(248,113,113,.7)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 34, -.8, .8); ctx.stroke();
  }
  /* полоска HP */
  ctx.restore();
  if (e.hp < (e.t === 'gunner' ? 46 : 62)) {
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(e.x - 16, e.y - 26, 32, 4);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(e.x - 16, e.y - 26, 32 * Math.max(0, e.hp / (e.t === 'gunner' ? 46 : 62)), 4);
  }
}

/* освещение: чёрный слой с «прорезанными» кругами света */
function lighting(camL, camT, w, h) {
  const d = G.L.dark;
  if (!d || d.a <= 0) return;
  lctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  lctx.clearRect(0, 0, w, h);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = d.color;
  lctx.globalAlpha = d.a;
  lctx.fillRect(0, 0, w, h);
  lctx.globalAlpha = 1;
  lctx.globalCompositeOperation = 'destination-out';

  const cut = (x, y, r, k) => {
    const g = lctx.createRadialGradient(x, y, r * .12, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${k})`);
    g.addColorStop(.55, `rgba(0,0,0,${k * .72})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath(); lctx.arc(x, y, r, 0, 6.283); lctx.fill();
  };

  cut(G.player.x - camL, G.player.y - camT, d.r, 1);
  for (const p of G.L.props) {
    if (p.t !== 'lamp' && p.t !== 'monitor' && p.t !== 'machine') continue;
    const sx = p.x - camL, sy = p.y - camT;
    if (sx < -160 || sx > w + 160 || sy < -160 || sy > h + 160) continue;
    cut(sx, sy - (p.t === 'lamp' ? 28 : 0), p.t === 'lamp' ? 150 : 78, .85);
  }
  /* вспышка выстрела подсвечивает */
  if (G.player.muzzle > 0) cut(G.player.x - camL, G.player.y - camT, 280, .9);

  lctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lcv, 0, 0, w, h);
}

/* ==== #7 HUD ============================================================= */
const slotsEl = $('slots');
for (let i = 0; i < 9; i++) {
  const d = document.createElement('div');
  d.className = 'slot';
  d.innerHTML = `<em>${i + 1}</em>`;
  slotsEl.appendChild(d);
}
let hudCache = '';
function hud() {
  const it = G.inv[G.slot];
  const sig = G.slot + '|' + G.ammo + '|' + Math.round(G.player ? G.player.hp : G.hp) + '|' +
    aliveCount() + '|' + G.inv.map((x) => (x ? x.id : '-')).join(',');
  if (sig === hudCache) return;
  hudCache = sig;

  const kids = slotsEl.children;
  for (let i = 0; i < 9; i++) {
    const slot = G.inv[i];
    kids[i].className = 'slot' + (i === G.slot ? ' on' : '');
    kids[i].innerHTML = `<em>${i + 1}</em>${slot ? slot.icon : ''}`;
  }
  $('ammoText').textContent = G.ammo;
  $('aliveText').textContent = aliveCount() + ' / ' + (G.total || G.enemies.length);
  $('hpText').textContent = Math.round(G.player ? G.player.hp : G.hp);
  $('hpFill').style.width = Math.max(0, Math.min(100, G.player ? G.player.hp : G.hp)) + '%';
  $('weaponName').textContent = it ? it.name : '—';
}

/* ==== #8 сохранение и переходы =========================================== */
const SAVE_KEY = 'dw.save.v1';

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      ch: G.chapter,
      inv: G.inv.map((i) => (i ? i.id : null)),
      slot: G.slot, ammo: G.ammo, kills: G.kills,
      hp: Math.max(1, Math.round(G.player ? G.player.hp : G.hp))
    }));
  } catch (e) { /* приватный режим — играем без сохранения */ }
}
function restore() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) { return null; }
}

function startChapter(ch) { hudCache = ''; load(ch); }

function newGame() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  G.hp = 100; G.ammo = 36; G.kills = 0;
  G.inv = new Array(9).fill(null);
  G.inv[0] = ITEMS.knife; G.inv[1] = ITEMS.pistol;
  G.slot = 0; G.time = 0;
  $('end').classList.add('hidden');
  startChapter(1);
}

function endGame(win) {
  G.state = 'over';
  $('end').classList.remove('hidden');
  $('endTitle').textContent = win ? 'ИГРА ПРОЙДЕНА' : 'ВЫ ПОГИБЛИ';
  $('endTitle').style.color = win ? '#22c55e' : '#f43f5e';
  $('endStats').innerHTML =
    `ГЛАВА: ${G.chapter} / 3<br>УБИТО: ${G.kills}<br>ПАТРОНЫ: ${G.ammo}`;
  try { if (win) localStorage.removeItem(SAVE_KEY); else save(); } catch (e) {}
}

/* --- кнопки --- */
$('endBtn').onclick = () => newGame();
$('resetBtn').onclick = () => { if (confirm('Начать заново с первой главы?')) newGame(); };
$('soundBtn').onclick = () => {
  DW.Sfx.init(); DW.Sfx.on = !DW.Sfx.on;
  $('soundBtn').textContent = 'ЗВУК: ' + (DW.Sfx.on ? 'ВКЛ' : 'ВЫКЛ');
};
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') $('soundBtn').click();
});

/* --- колесо мыши переключает слот --- */
cvs.addEventListener('wheel', (e) => {
  e.preventDefault();
  G.slot = (G.slot + (e.deltaY > 0 ? 1 : 8)) % 9;
  hud();
}, { passive: false });

/* ==== #9 старт =========================================================== */
const saved = restore();
if (saved && saved.inv) {
  G.inv = saved.inv.map((id) => (id && ITEMS[id] ? ITEMS[id] : null));
  G.slot = saved.slot | 0; G.ammo = saved.ammo | 0;
  G.hp = saved.hp || 100; G.kills = saved.kills | 0;
  startChapter(Math.min(3, Math.max(1, saved.ch | 0)));
} else {
  newGame();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
