class AudioEngine {
    constructor() { this.ctx = null; this.muted = false; }
    init() { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); }
    toggleMute() { this.muted = !this.muted; return this.muted; }
    noise(duration, freq, type = 'lowpass', vol = 0.2) {
        if (this.muted || !this.ctx) return;
        try {
            const len = Math.floor(this.ctx.sampleRate * duration); const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate); const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
            const src = this.ctx.createBufferSource(); src.buffer = buf; const filter = this.ctx.createBiquadFilter(); filter.type = type; filter.frequency.setValueAtTime(freq, this.ctx.currentTime);
            const gain = this.ctx.createGain(); gain.gain.setValueAtTime(vol, this.ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
            src.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination); src.start();
        } catch (e) {}
    }
    tone(f1, f2, duration, type = 'sawtooth', vol = 0.15) {
        if (this.muted || !this.ctx) return;
        try {
            const osc = this.ctx.createOscillator(); const gain = this.ctx.createGain();
            osc.type = type; osc.frequency.setValueAtTime(f1, this.ctx.currentTime); osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), this.ctx.currentTime + duration);
            gain.gain.setValueAtTime(vol, this.ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
            osc.connect(gain); gain.connect(this.ctx.destination); osc.start(); osc.stop(this.ctx.currentTime + duration);
        } catch (e) {}
    }
    step(onWood = false) { if (onWood) this.tone(150, 75, 0.05, 'triangle', 0.09); else this.noise(0.06, 520, 'bandpass', 0.07); }
    doorCreak() { this.tone(190, 125, 0.16, 'triangle', 0.12); this.noise(0.11, 650, 'bandpass', 0.08); }
    flashlight() { this.tone(1350, 850, 0.035, 'square', 0.07); }
    slash(heavy = false) { this.noise(heavy ? 0.24 : 0.13, heavy ? 850 : 1500, 'bandpass', heavy ? 0.25 : 0.16); this.tone(heavy ? 280 : 420, 65, heavy ? 0.22 : 0.12, 'triangle', 0.14); }
    pistol() { this.noise(0.16, 2400, 'lowpass', 0.35); this.tone(340, 55, 0.14, 'sawtooth', 0.24); }
    shotgun() { this.noise(0.48, 1200, 'lowpass', 0.7); this.tone(155, 25, 0.4, 'sawtooth', 0.5); }
    throwBall() { this.tone(240, 540, 0.12, 'sine', 0.15); }
    ballHit() { this.tone(180, 80, 0.1, 'sine', 0.2); }
    gore() { this.noise(0.24, 680, 'lowpass', 0.32); this.tone(130, 42, 0.18, 'square', 0.16); }
    ripKill() { this.noise(0.32, 1650, 'bandpass', 0.46); this.noise(0.22, 420, 'lowpass', 0.38); this.tone(260, 48, 0.26, 'sawtooth', 0.28); }
    explosion() { this.noise(0.85, 400, 'lowpass', 0.9); this.tone(80, 15, 0.8, 'sawtooth', 0.6); }
    enemySound(isMonster) { if (isMonster) this.tone(88, 36, 0.38, 'sawtooth', 0.22); else this.tone(185, 92, 0.22, 'sawtooth', 0.15); }
    playerHurt() { this.tone(125, 42, 0.26, 'sawtooth', 0.34); this.noise(0.16, 620, 'lowpass', 0.25); }
    coin() { this.tone(1040, 1560, 0.11, 'sine', 0.14); }
    chest() { this.tone(330, 660, 0.24, 'triangle', 0.18); }
    heal() { this.tone(440, 880, 0.28, 'sine', 0.16); }
    chop() { this.noise(0.15, 820, 'bandpass', 0.36); this.tone(175, 62, 0.13, 'square', 0.24); }
    treeFall() { this.noise(0.75, 310, 'lowpass', 0.45); this.tone(105, 28, 0.72, 'sawtooth', 0.3); }
    carStart() { this.tone(65, 190, 0.9, 'sawtooth', 0.35); setTimeout(() => this.tone(120, 260, 0.7, 'sawtooth', 0.3), 400); }
    hookShot() { this.tone(800, 1200, 0.1, 'square', 0.1); this.noise(0.15, 2000, 'highpass', 0.1); }
    spiderSpit() { this.tone(400, 150, 0.12, 'sine', 0.2); }
    trapSnap() { this.noise(0.1, 3000, 'bandpass', 0.4); this.tone(400, 80, 0.15, 'square', 0.3); }
}

const ITEMS = {
    knife: { id: 'knife', name: 'Складной нож', category: 'weapon', kind: 'melee', rarity: 'common', rarityName: 'СТАРТОВОЕ', icon: '🔪', damage: 38, cooldown: 0.32, range: 64, arc: 1.1, desc: 'Острый стальной клинок.', stats: 'Урон: 38' },
    kerambit: { id: 'kerambit', name: 'Керамбит «Коготь»', category: 'weapon', kind: 'melee', rarity: 'epic', rarityName: 'ЭПИЧЕСКОЕ', icon: '🪝', damage: 65, cooldown: 0.20, range: 68, arc: 1.6, desc: 'Изогнутый клинок.', stats: 'Урон: 65' },
    katana: { id: 'katana', name: 'Катана', category: 'weapon', kind: 'melee', rarity: 'legendary', rarityName: 'ЛЕГЕНДАРНОЕ', icon: '🗡️', damage: 170, cooldown: 0.28, range: 105, arc: 2.3, cleave: true, desc: 'Легендарная сталь.', stats: 'Урон: 170' },
    pistol: { id: 'pistol', name: 'Пистолет 9мм', category: 'weapon', kind: 'gun', rarity: 'rare', rarityName: 'РЕДКОЕ', icon: '🔫', damage: 48, cooldown: 0.25, pellets: 1, spread: 0.04, ammoCost: 1, desc: 'Полуавтоматический.', stats: 'Урон: 48' },
    shotgun: { id: 'shotgun', name: 'Двустволка', category: 'weapon', kind: 'gun', rarity: 'legendary', rarityName: 'ЛЕГЕНДАРНОЕ', icon: '💥', damage: 36, cooldown: 0.68, pellets: 8, spread: 0.28, ammoCost: 2, desc: 'Разрывает в клочья.', stats: 'Урон: 36x8' },
    ball: { id: 'ball', name: 'Тяжёлый мяч', category: 'weapon', kind: 'ball', rarity: 'rare', rarityName: 'РЕДКОЕ', icon: '🏀', damage: 25, cooldown: 0.55, desc: 'Отскакивает.', stats: 'Стан' },
    axe: { id: 'axe', name: 'Лесорубный топор', category: 'weapon', kind: 'axe', rarity: 'legendary', rarityName: 'КВЕСТОВОЕ', icon: '🪓', damage: 95, cooldown: 0.48, range: 78, arc: 1.5, desc: 'Рубит деревья.', stats: 'Урон: 95' },
    grenade: { id: 'grenade', name: 'Граната-липучка', category: 'weapon', kind: 'grenade', rarity: 'mythic', rarityName: 'МИФИЧЕСКОЕ', icon: '💣', damage: 250, radius: 180, cooldown: 1.0, desc: 'Прилипает и взрывает всё.', stats: 'Урон: 250 • Радиус 180', count: 0 },
    hook: { id: 'hook', name: 'Крюк-кошка', category: 'weapon', kind: 'hook', rarity: 'legendary', rarityName: 'ЛЕГЕНДАРНОЕ', icon: '🪝', cooldown: 0.5, range: 450, desc: 'Притягивает к стенам.', stats: 'Рывок к цели' },
    syringe: { id: 'syringe', name: 'Био-стимулятор', category: 'consumable', heal: 10, maxHpBonus: 10, rarity: 'epic', rarityName: 'ЭПИЧЕСКОЕ', icon: '💉', desc: 'Навсегда +10 к макс. HP.', stats: '+10 Макс HP' },
    costume_hunter: { id: 'costume_hunter', name: 'Костюм Охотника', category: 'costume', rarity: 'rare', rarityName: 'РЕДКОЕ', icon: '🧥', desc: 'Увеличивает урон от оружия.', stats: '+20% Урон' },
    costume_ninja: { id: 'costume_ninja', name: 'Костюм Ниндзя', category: 'costume', rarity: 'epic', rarityName: 'ЭПИЧЕСКОЕ', icon: '🥷', desc: 'Увеличивает скорость.', stats: '+15% Скорость' },
    bandage: { id: 'bandage', name: 'Бинт', category: 'consumable', heal: 33, rarity: 'common', rarityName: 'ОБЫЧНОЕ', icon: '🩹', desc: 'Восстанавливает HP.', stats: '+33 HP' },
    medkit: { id: 'medkit', name: 'Аптечка', category: 'consumable', heal: 66, rarity: 'uncommon', rarityName: 'НЕОБЫЧНОЕ', icon: '🧰', desc: 'Восстанавливает HP.', stats: '+66 HP' },
    ammo_pack: { id: 'ammo_pack', name: 'Патроны', category: 'ammo', amount: 12, rarity: 'uncommon', rarityName: 'НЕОБЫЧНОЕ', icon: '📦', desc: '+12 патронов.', stats: '+12' },
    gas_can: { id: 'gas_can', name: 'Канистра с бензином', category: 'quest', rarity: 'legendary', rarityName: 'КВЕСТ', icon: '⛽', desc: 'Нужна для генератора.', stats: 'Квестовый предмет' }
};

class DarkWoodsGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.audio = new AudioEngine();
        this.currentLevel = 1;
        this.worldWidth = 2400;
        this.bridgeY = -10500;
        this.state = 'INTRO';
        this.startTime = 0; this.pauseAccumulated = 0; this.pauseStartedAt = 0; this.elapsedSec = 0;
        this.hasAxe = false; this.treesChopped = 0; this.treesNeeded = 5; this.bridgeRepaired = false;
        this.gasCollected = 0; this.gasNeeded = 3; this.gateOpen = false;
        this.godMode = false; this.adminBuffer = ""; this.currentCostume = null;
        this.player = { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, radius: 18, hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, coins: 35, ammo: 16, kills: 0, invuln: 0, flashlightOn: true, hasBhop: false, hasSprintBuff: false, z: 0, vz: 0, bhopSpeedBonus: 0, walkCycle: 0, stepTimer: 0, swingTimer: 0, swingDuration: 0.25, swingHitDone: false, recoil: 0, muzzleFlash: 0, attackCd: 0, poisonTimer: 0, trapTimer: 0 };
        this.inventory = new Array(9).fill(null);
        this.inventory[0] = ITEMS.knife;
        this.activeSlot = 0;
        this.camera = { x: 0, y: 0, shake: 0 };
        this.mouse = { screenX: 0, screenY: 0, worldX: 0, worldY: 0, down: false };
        this.keys = {};
        this.spawnTimer = 2.0; this.nearbyInteract = null; this.pendingLoot = null; this.toastTimer = null;
        this.resetLevelArrays();
        this.initLevel(1);
    }

    resetLevelArrays() {
        this.groundDetails = []; this.trees = []; this.cabins = []; this.traders = []; this.barrels = []; this.ambushZones = [];
        this.enemies = []; this.bullets = []; this.shells = []; this.balls = []; this.grenades = []; this.coinsDrops = []; this.particles = []; this.goreChunks = [];
        this.stuckBlood = []; this.bloodPools = []; this.slashEffects = []; this.traps = [];
    }

    initLevel(level) {
        this.currentLevel = level;
        this.resetLevelArrays();
        this.player.x = 0; this.player.y = 0;
        if (window.LEVELS[level]) {
            window.LEVELS[level].init(this);
        } else {
            console.error("Уровень " + level + " не найден!");
        }
    }

    rollChestItem(isGas = false) {
        if (isGas) return ITEMS.gas_can;
        const r = Math.random() * 100;
        if (r < 20) return Math.random() < 0.5 ? ITEMS.bandage : ITEMS.ammo_pack;
        if (r < 40) return ITEMS.medkit; if (r < 60) return ITEMS.pistol; if (r < 75) return ITEMS.syringe;
        if (r < 85) return ITEMS.grenade; if (r < 95) return ITEMS.hook;
        return Math.random() < 0.5 ? ITEMS.costume_hunter : ITEMS.costume_ninja;
    }

    createTraderStock() {
        const base = [{ item: ITEMS.bandage, price: 15 }, { item: ITEMS.medkit, price: 32 }, { item: ITEMS.ammo_pack, price: 22 }];
        const specials = [{ item: ITEMS.pistol, price: 50 }, { item: ITEMS.ball, price: 45 }, { item: ITEMS.grenade, price: 100 }, { item: ITEMS.hook, price: 120 }, { item: ITEMS.syringe, price: 80 }, { item: ITEMS.shotgun, price: 135 }, { item: ITEMS.katana, price: 140 }].sort(() => Math.random() - 0.5);
        return [...base, specials[0], specials[1]];
    }

    grantItem(item) {
        if (item.category === 'coins') { this.player.coins += item.amount; this.audio.coin(); }
        else if (item.category === 'ammo') { this.player.ammo += item.amount; this.audio.coin(); }
        else if (item.category === 'quest') { this.gasCollected++; this.showToast(`Канистра найдена! (${this.gasCollected}/3)`); this.updateHUD(); }
        else if (item.category === 'costume') { this.currentCostume = item.id; this.showToast(`Надет: ${item.name}`); }
        else if (item.id === 'grenade') {
            const slot = this.inventory.findIndex(it => it && it.id === 'grenade');
            if (slot !== -1) { this.inventory[slot].count += 3; } else { const empty = this.inventory.findIndex(s => s === null); if (empty !== -1) { const g = {...ITEMS.grenade}; g.count = 3; this.inventory[empty] = g; } }
            this.showToast(`+3 Гранаты`);
        } else if (item.id === 'syringe') { this.player.maxHp += item.maxHpBonus; this.player.hp += item.maxHpBonus; this.audio.heal(); this.showToast(`Макс. HP увеличено!`); }
        else { let slot = this.inventory.findIndex(s => s === null); if (slot === -1) slot = this.activeSlot; this.inventory[slot] = item; this.activeSlot = slot; this.audio.coin(); }
        this.renderHotbar(); this.updateHUD();
    }

    renderHotbar() {
        const container = document.getElementById('hotbarContainer'); container.innerHTML = '';
        for (let i = 0; i < 9; i++) {
            const item = this.inventory[i]; const active = i === this.activeSlot;
            const div = document.createElement('div');
            div.className = `hotbar-slot w-11 h-11 sm:w-12 sm:h-12 rounded-xl border-2 flex flex-col items-center justify-center cursor-pointer ${active ? 'active' : 'border-zinc-800 bg-zinc-900/90 hover:border-zinc-600'}`;
            let countText = item && item.count > 1 ? `<span class="absolute bottom-0 right-1 text-[10px] font-bold text-white">${item.count}</span>` : '';
            div.innerHTML = `<span class="absolute top-0.5 left-1.5 text-[9px] font-mono text-zinc-500">${i + 1}</span><span class="text-lg sm:text-xl">${item ? item.icon : ''}</span>${countText}`;
            div.addEventListener('click', () => { this.activeSlot = i; this.renderHotbar(); });
            container.appendChild(div);
        }
    }

    showToast(msg) { const el = document.getElementById('toastBanner'); el.textContent = msg; el.style.opacity = '1'; clearTimeout(this.toastTimer); this.toastTimer = setTimeout(() => { el.style.opacity = '0'; }, 2400); }
    resizeCanvas() { this.canvas.width = window.innerWidth; this.canvas.height = window.innerHeight; }
    togglePause() {
        if (this.state === 'PLAYING') { this.state = 'PAUSED'; this.pauseStartedAt = performance.now(); this.mouse.down = false; document.getElementById('pauseModal').classList.remove('hidden'); document.getElementById('pauseModal').classList.add('flex'); }
        else if (this.state === 'PAUSED') { this.pauseAccumulated += performance.now() - this.pauseStartedAt; this.state = 'PLAYING'; document.getElementById('pauseModal').classList.add('hidden'); document.getElementById('pauseModal').classList.remove('flex'); }
    }

    bindEvents() {
        window.addEventListener('resize', () => this.resizeCanvas());
        document.getElementById('startGameBtn').addEventListener('click', () => { this.audio.init(); document.getElementById('introScreen').classList.add('hidden'); document.getElementById('hudOverlay').classList.remove('hidden'); this.state = 'PLAYING'; this.startTime = performance.now(); });
        document.getElementById('pauseBtn').addEventListener('click', () => this.togglePause());
        document.getElementById('resumeGameBtn').addEventListener('click', () => { if (this.state === 'PAUSED') this.togglePause(); });
        document.getElementById('restartFromPauseBtn').addEventListener('click', () => window.location.reload());
        document.getElementById('soundToggleBtn').addEventListener('click', () => { const muted = this.audio.toggleMute(); document.getElementById('soundToggleBtn').textContent = muted ? '🔇 ВЫКЛ' : '🔊 ЗВУК'; });
        document.getElementById('claimLootBtn').addEventListener('click', () => { if (this.pendingLoot) { this.grantItem(this.pendingLoot); this.pendingLoot = null; } document.getElementById('lootModal').classList.add('hidden'); document.getElementById('lootModal').classList.remove('flex'); this.state = 'PLAYING'; });
        document.getElementById('continueBtn').addEventListener('click', () => { document.getElementById('transitionModal').classList.add('hidden'); document.getElementById('transitionModal').classList.remove('flex'); this.initLevel(this.currentLevel + 1); this.state = 'PLAYING'; this.showToast('Уровень ' + this.currentLevel); });
        document.getElementById('restartBtn').addEventListener('click', () => window.location.reload());

        window.addEventListener('mousemove', (e) => { this.mouse.screenX = e.clientX; this.mouse.screenY = e.clientY; });
        window.addEventListener('mousedown', (e) => { if (this.state !== 'PLAYING' || e.target.closest('button') || e.target.closest('.hotbar-slot')) return; if (e.button === 0) { this.mouse.down = true; this.performPrimaryAction(); } });
        window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.down = false; });
        window.addEventListener('wheel', (e) => { if (this.state !== 'PLAYING') return; this.activeSlot = (this.activeSlot + (e.deltaY > 0 ? 1 : -1) + 9) % 9; this.renderHotbar(); });
        
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
            if (e.key.length === 1) {
                this.adminBuffer += e.key.toLowerCase(); if (this.adminBuffer.length > 5) this.adminBuffer = this.adminBuffer.slice(-5);
                if (this.adminBuffer === 'admin') { this.state = 'ADMIN'; this.mouse.down = false; document.getElementById('adminModal').classList.remove('hidden'); document.getElementById('adminModal').classList.add('flex'); this.adminBuffer = ""; }
            }
            if (e.code === 'Escape' || e.code === 'KeyP') { if (this.state === 'PLAYING' || this.state === 'PAUSED') { e.preventDefault(); this.togglePause(); return; } }
            if (this.state === 'PLAYING') {
                if (e.code === 'KeyF') { this.player.flashlightOn = !this.player.flashlightOn; this.audio.flashlight(); document.getElementById('flashlightHudState').textContent = this.player.flashlightOn ? 'ВКЛ' : 'ВЫКЛ'; }
                if (e.code === 'KeyE') this.interact();
                if (e.code === 'KeyQ' || e.code === 'KeyH') this.quickHeal();
                if (e.code === 'Space') { e.preventDefault(); this.jump(); }
                if (e.code.startsWith('Digit')) { const n = parseInt(e.code.replace('Digit', ''), 10); if (n >= 1 && n <= 9) { this.activeSlot = n - 1; this.renderHotbar(); } }
            }
        });
        window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    }

    jump() { const p = this.player; if (p.z > 0.1) return; p.vz = 260; if (p.hasBhop) { const speed = Math.hypot(p.vx, p.vy); if (speed > 140) p.bhopSpeedBonus = Math.min(340, p.bhopSpeedBonus + 65); } }
    
    quickHeal() {
        if (this.player.hp >= this.player.maxHp) return this.showToast('Здоровье уже полное!');
        const idx = this.inventory.findIndex(it => it && it.category === 'consumable' && it.heal);
        if (idx === -1) return this.showToast('Нет бинтов!');
        const item = this.inventory[idx]; this.player.hp = Math.min(this.player.maxHp, this.player.hp + item.heal); this.inventory[idx] = null; this.audio.heal(); this.showToast(`Использовано: ${item.name}`); this.renderHotbar(); this.updateHUD();
    }

    performPrimaryAction() {
        const p = this.player; if (p.attackCd > 0) return; const item = this.inventory[this.activeSlot]; if (!item) return;
        if (item.category === 'consumable') {
            if (p.hp >= p.maxHp) return this.showToast('Здоровье полное!');
            p.hp = Math.min(p.maxHp, p.hp + item.heal); this.inventory[this.activeSlot] = null; this.activeSlot = 0; this.audio.heal(); this.showToast(`+${item.heal} HP!`); this.renderHotbar(); this.updateHUD(); return;
        }
        p.attackCd = item.cooldown;
        if (item.kind === 'melee' || item.kind === 'axe') {
            p.swingTimer = item.cooldown * 0.85; p.swingDuration = p.swingTimer; p.swingHitDone = false; this.audio.slash(item.id === 'katana' || item.id === 'axe');
            this.slashEffects.push({ x: p.x, y: p.y, angle: p.angle, range: item.range, arc: item.arc, color: '#38bdf8', life: 0.18, maxLife: 0.18 });
        } else if (item.kind === 'gun') {
            if (p.ammo < item.ammoCost) { this.showToast('Нет патронов!'); this.audio.flashlight(); return; }
            p.ammo -= item.ammoCost; this.updateHUD(); p.recoil = item.id === 'shotgun' ? 16 : 9; p.muzzleFlash = 0.065;
            if (item.id === 'pistol') this.audio.pistol(); if (item.id === 'shotgun') { this.audio.shotgun(); this.camera.shake = 16; } else this.camera.shake = 5;
            for (let i = 0; i < item.pellets; i++) { const a = p.angle + (Math.random() - 0.5) * item.spread; this.bullets.push({ x: p.x + Math.cos(p.angle) * 38, y: p.y + Math.sin(p.angle) * 38, vx: Math.cos(a) * (item.id === 'shotgun' ? 980 : 1250), vy: Math.sin(a) * (item.id === 'shotgun' ? 980 : 1250), damage: item.damage, weaponId: item.id, isShotgun: item.id === 'shotgun', life: item.id === 'shotgun' ? 0.34 : 0.65 }); }
        } else if (item.kind === 'grenade') {
            if (item.count <= 0) return; item.count--; if (item.count <= 0) this.inventory[this.activeSlot] = null; this.renderHotbar(); this.audio.throwBall();
            this.grenades.push({ x: p.x + Math.cos(p.angle) * 30, y: p.y + Math.sin(p.angle) * 30, vx: Math.cos(p.angle) * 600, vy: Math.sin(p.angle) * 600, timer: 1.5, radius: item.radius, damage: item.damage });
        } else if (item.kind === 'hook') {
            this.audio.hookShot(); let target = null; let minDist = item.range;
            for (const tree of this.trees) { if (tree.fallen) continue; const dx = tree.x - p.x; const dy = tree.y - p.y; const dist = Math.hypot(dx, dy); if (dist < minDist) { const diff = Math.abs(this.normalizeAngle(Math.atan2(dy, dx) - p.angle)); if (diff < 0.2) { minDist = dist; target = tree; } } }
            if (target) { p.vx += (target.x - p.x) * 5; p.vy += (target.y - p.y) * 5; p.invuln = 0.5; this.showToast('Рывок!'); }
        } else if (item.kind === 'ball') {
            p.swingTimer = 0.22; p.swingDuration = 0.22; this.audio.throwBall(); this.balls.push({ x: p.x + Math.cos(p.angle) * 32, y: p.y + Math.sin(p.angle) * 32, vx: Math.cos(p.angle) * 640, vy: Math.sin(p.angle) * 640, bounces: 5, life: 3.0 });
        }
    }

    resolveMeleeHit() {
        const p = this.player; const item = this.inventory[this.activeSlot]; if (!item) return;
        if (item.kind === 'axe') {
            for (const tree of this.trees) {
                if (!tree.choppable || tree.fallen) continue;
                const dx = tree.x - p.x, dy = tree.y - p.y, dist = Math.hypot(dx, dy);
                if (dist <= item.range + tree.trunkRadius && Math.abs(this.normalizeAngle(Math.atan2(dy, dx) - p.angle)) <= 0.85) {
                    tree.hp--; this.audio.chop(); this.camera.shake = 7; this.spawnParticles(tree.x, tree.y, '#d97706', 12, 160);
                    if (tree.hp <= 0) { tree.fallen = true; this.treesChopped++; this.audio.treeFall(); this.camera.shake = 12; this.showToast(`Дерево срублено! (${this.treesChopped}/${this.treesNeeded})`); if (this.treesChopped >= this.treesNeeded && !this.bridgeRepaired) { this.bridgeRepaired = true; this.audio.heal(); this.showToast('МОСТ ПОЧИНЕН!'); } this.updateHUD(); }
                    return;
                }
            }
        }
        let hitAny = false;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const en = this.enemies[i]; const dx = en.x - p.x, dy = en.y - p.y, dist = Math.hypot(dx, dy);
            if (dist <= item.range + en.radius && Math.abs(this.normalizeAngle(Math.atan2(dy, dx) - p.angle)) <= item.arc * 0.65) {
                const isCrit = item.id === 'katana' && Math.random() < 0.35; this.hurtEnemy(i, isCrit ? item.damage * 1.5 : item.damage, p.angle, item.id, false); hitAny = true; if (!item.cleave) break;
            }
        }
        if (hitAny) { this.audio.gore(); this.camera.shake = item.id === 'katana' ? 9 : 4; }
    }

    normalizeAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

    interact() {
        if (!this.nearbyInteract) return; const act = this.nearbyInteract;
        if (act.type === 'chest') { act.data.opened = true; this.audio.chest(); this.openLootCard(this.rollChestItem(act.data.isGas)); }
        else if (act.type === 'axe') { this.axeItem.collected = true; this.hasAxe = true; this.grantItem(ITEMS.axe); this.updateHUD(); }
        else if (act.type === 'generator') {
            if (this.gasCollected >= this.gasNeeded && !this.gateOpen) { this.gateOpen = true; this.audio.carStart(); this.showToast('ГЕНЕРАТОР ЗАПУЩЕН! ВОРОТА ОТКРЫТЫ!'); this.updateHUD(); }
        }
        else if (act.type === 'car' || act.type === 'exit_gate') { 
            this.audio.carStart(); this.state = 'TRANSITION'; 
            document.getElementById('transitionModal').classList.remove('hidden'); document.getElementById('transitionModal').classList.add('flex'); document.getElementById('hudOverlay').classList.add('hidden'); 
        }
    }

    openLootCard(item) {
        this.pendingLoot = item; this.state = 'MODAL'; this.mouse.down = false;
        const card = document.getElementById('lootCard'); card.className = `max-w-md w-full bg-zinc-900 border-4 rounded-2xl p-6 text-center rarity-${item.rarity}`;
        const badge = document.getElementById('lootRarityBadge'); badge.textContent = item.rarityName;
        const colors = { common: 'bg-zinc-700 text-zinc-200', uncommon: 'bg-emerald-500/25 text-emerald-300', rare: 'bg-blue-500/25 text-blue-300', epic: 'bg-purple-500/25 text-purple-300', legendary: 'bg-yellow-500/25 text-yellow-300', mythic: 'bg-rose-500/25 text-rose-300' };
        badge.className = `inline-block px-3.5 py-1 rounded-full text-[10px] font-pixel uppercase tracking-wider mb-3 ${colors[item.rarity]}`;
        document.getElementById('lootIcon').textContent = item.icon; document.getElementById('lootTitle').textContent = item.name; document.getElementById('lootDesc').textContent = item.desc; document.getElementById('lootStats').textContent = item.stats;
        document.getElementById('lootModal').classList.remove('hidden'); document.getElementById('lootModal').classList.add('flex');
    }

    spawnEnemy(customDist = null) {
        if (this.player.y < this.bridgeY + 120) return;
        const angle = Math.random() * Math.PI * 2; const dist = customDist !== null ? customDist : (520 + Math.random() * 220);
        const ex = Math.max(-this.worldWidth / 2 + 80, Math.min(this.worldWidth / 2 - 80, this.player.x + Math.cos(angle) * dist));
        const ey = Math.max(this.bridgeY + 150, Math.min(200, this.player.y + Math.sin(angle) * dist));
        let type = this.currentLevel === 2 ? (Math.random() < 0.5 ? 'snake' : 'spider') : (Math.random() < 0.33 ? 'monster' : 'wolf');
        const stats = { wolf: { hp: 75, damage: 17, speed: 228, radius: 18, isMonster: false }, monster: { hp: 145, damage: 25, speed: 162, radius: 25, isMonster: true }, snake: { hp: 45, damage: 12, speed: 280, radius: 14, isMonster: true }, spider: { hp: 90, damage: 20, speed: 180, radius: 22, isMonster: true } }[type];
        this.enemies.push({ x: ex, y: ey, vx: 0, vy: 0, angle: 0, type, ...stats, maxHp: stats.hp, attackCd: 0, stunTimer: 0, runCycle: Math.random() * 10, spitCd: type === 'spider' ? 2.0 : 0 });
    }

    hurtEnemy(idx, damage, hitAngle, weaponId = 'knife', isExplosion = false) {
        const en = this.enemies[idx]; if (!en) return;
        en.hp -= damage; en.vx += Math.cos(hitAngle) * 140; en.vy += Math.sin(hitAngle) * 140;
        if (en.hp <= 0) { this.enemies.splice(idx, 1); this.player.kills++; this.updateHUD(); }
    }

    spawnParticles(x, y, color, count, maxSpeed) { for (let i = 0; i < count; i++) { const a = Math.random() * Math.PI * 2; const spd = 40 + Math.random() * maxSpeed; this.particles.push({ type: 'spark', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, size: 3 + Math.random() * 4, color, life: 0.35 + Math.random() * 0.3 }); } }

    update(dt) {
        if (this.state !== 'PLAYING') return;
        const p = this.player;
        if (p.attackCd > 0) p.attackCd -= dt; if (this.camera.shake > 0) this.camera.shake = Math.max(0, this.camera.shake - dt * 55);
        
        let ix = 0, iy = 0;
        if (this.keys['KeyW'] || this.keys['ArrowUp']) iy -= 1; if (this.keys['KeyS'] || this.keys['ArrowDown']) iy += 1; if (this.keys['KeyA'] || this.keys['ArrowLeft']) ix -= 1; if (this.keys['KeyD'] || this.keys['ArrowRight']) ix += 1;
        const moving = ix !== 0 || iy !== 0; if (moving) { const len = Math.hypot(ix, iy); ix /= len; iy /= len; }
        const sprinting = (this.keys['ShiftLeft'] || this.keys['ShiftRight']) && moving;
        const finalSpeed = sprinting ? 310 : 205;
        p.vx += (ix * finalSpeed - p.vx) * Math.min(1, 14 * dt); p.vy += (iy * finalSpeed - p.vy) * Math.min(1, 14 * dt);
        p.x += p.vx * dt; p.y += p.vy * dt; p.x = Math.max(-this.worldWidth / 2 + 40, Math.min(this.worldWidth / 2 - 40, p.x)); p.y = Math.max(this.bridgeY - 460, Math.min(260, p.y));
        
        const lookAheadX = (this.mouse.screenX - this.canvas.width / 2) * 0.16; const lookAheadY = (this.mouse.screenY - this.canvas.height / 2) * 0.16;
        this.camera.x += (p.x + lookAheadX - this.camera.x) * Math.min(1, 9 * dt); this.camera.y += (p.y + lookAheadY - this.camera.y) * Math.min(1, 9 * dt);
        this.mouse.worldX = this.camera.x - this.canvas.width / 2 + this.mouse.screenX; this.mouse.worldY = this.camera.y - this.canvas.height / 2 + this.mouse.screenY;
        p.angle = Math.atan2(this.mouse.worldY - p.y, this.mouse.worldX - p.x);

        if (p.swingTimer > 0) { p.swingTimer = Math.max(0, p.swingTimer - dt); if (p.swingTimer <= p.swingDuration * 0.5 && !p.swingHitDone) { p.swingHitDone = true; this.resolveMeleeHit(); } }
        
        this.spawnTimer -= dt; if (this.spawnTimer <= 0 && this.enemies.length < 12) { this.spawnEnemy(); this.spawnTimer = 3.2 + Math.random() * 2.0; }
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const en = this.enemies[i]; if (en.attackCd > 0) en.attackCd -= dt;
            const dx = p.x - en.x; const dy = p.y - en.y; const dist = Math.hypot(dx, dy);
            if (dist < 760 && dist > 1) { en.angle = Math.atan2(dy, dx); en.vx += (Math.cos(en.angle) * en.speed - en.vx) * Math.min(1, 8 * dt); en.vy += (Math.sin(en.angle) * en.speed - en.vy) * Math.min(1, 8 * dt); }
            en.x += en.vx * dt; en.y += en.vy * dt;
            if (dist < p.radius + en.radius + 8 && en.attackCd <= 0 && p.invuln <= 0) {
                p.hp -= en.damage; p.invuln = 0.6; en.attackCd = 1.05; this.camera.shake = 11; this.audio.playerHurt();
                if (p.hp <= 0) { this.finishGame(false); return; }
            }
        }
        this.checkInteractions(); this.updateHUD();
    }

    checkInteractions() {
        const p = this.player; let found = null;
        for (const cab of this.cabins) { for (const ch of cab.chests) { if (!ch.opened && Math.hypot(p.x - ch.x, p.y - ch.y) < 58) { found = { type: 'chest', data: ch, label: `Открыть сундук` }; break; } } if (found) break; }
        if (!found && this.axeItem && !this.axeItem.collected && Math.hypot(p.x - this.axeItem.x, p.y - this.axeItem.y) < 68) found = { type: 'axe', data: this.axeItem, label: 'Подобрать топор' };
        if (!found && this.currentLevel === 1 && this.bridgeRepaired && Math.hypot(p.x - this.escapeCar.x, p.y - this.escapeCar.y) < 110) found = { type: 'car', data: this.escapeCar, label: 'Сесть в машину и уехать!' };
        if (!found && this.currentLevel === 2) { if (Math.hypot(p.x - this.generator.x, p.y - this.generator.y) < 100) found = { type: 'generator', data: this.generator, label: 'Заправить генератор (3 канистры)' }; if (this.gateOpen && Math.hypot(p.x - this.exitGate.x, p.y - this.exitGate.y) < 150) found = { type: 'exit_gate', data: this.exitGate, label: 'Пройти через ворота (Конец игры)' }; }
        this.nearbyInteract = found;
        const banner = document.getElementById('interactBanner');
        if (found) { document.getElementById('interactLabel').textContent = found.label; banner.classList.remove('hidden'); } else banner.classList.add('hidden');
    }

    updateHUD() {
        const p = this.player;
        document.getElementById('hpText').textContent = `${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp}`; document.getElementById('hpBar').style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
        document.getElementById('coinsText').textContent = p.coins; document.getElementById('ammoText').textContent = p.ammo; document.getElementById('killsText').textContent = p.kills;
    }

    finishGame(victory) {
        this.state = 'ENDED'; this.mouse.down = false; document.getElementById('hudOverlay').classList.add('hidden');
        document.getElementById('endScreen').classList.remove('hidden'); document.getElementById('endScreen').classList.add('flex');
    }

    render() {
        const ctx = this.ctx; const w = this.canvas.width; const h = this.canvas.height;
        const shakeX = this.state === 'PLAYING' ? (Math.random() - 0.5) * this.camera.shake : 0; const shakeY = this.state === 'PLAYING' ? (Math.random() - 0.5) * this.camera.shake : 0;
        const camLeft = this.camera.x - w / 2 + shakeX; const camTop = this.camera.y - h / 2 + shakeY;
        ctx.fillStyle = this.currentLevel === 1 ? '#0c1610' : '#0f1715'; ctx.fillRect(0, 0, w, h);
        ctx.save(); ctx.translate(-camLeft, -camTop);
        
        // Рисуем простые заглушки для наглядности
        for (const d of this.groundDetails) { ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2); ctx.fill(); }
        for (const cab of this.cabins) { ctx.fillStyle = '#593319'; ctx.fillRect(cab.x - cab.w/2, cab.y - cab.h/2, cab.w, cab.h); }
        for (const tree of this.trees) { ctx.fillStyle = '#064e3b'; ctx.beginPath(); ctx.arc(tree.x, tree.y, tree.crownRadius, 0, Math.PI * 2); ctx.fill(); }
        
        // Игрок
        ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(this.player.x, this.player.y, this.player.radius, 0, Math.PI * 2); ctx.fill();

        ctx.restore();
    }
}
