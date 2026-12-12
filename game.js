// --- Вставь сюда AudioEngine и ITEMS из прошлого сообщения ---

// Глобальный реестр уровней. Сюда будут добавлять свои данные level1.js, level2.js и т.д.
window.LEVELS = {};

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
        
        // ВОТ ГЛАВНАЯ МАГИЯ: Движок просит файл уровня (level1.js, level2.js) загрузить данные
        if (window.LEVELS[level]) {
            window.LEVELS[level].init(this);
        } else {
            console.error("Уровень " + level + " не найден!");
        }
    }

    // =====================================================================
    // 🟢 SECTION: UTILS, INVENTORY, TRADER
    // =====================================================================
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

    // =====================================================================
    // 🟢 SECTION: EVENT BINDING
    // =====================================================================
    bindEvents() {
        // ... (Весь код bindEvents из прошлого сообщения) ...
        // В методе interact() мы проверяем, куда ведет выход:
    }

    // =====================================================================
    // 🟢 SECTION: COMBAT & ACTIONS
    // =====================================================================
    jump() { const p = this.player; if (p.z > 0.1) return; p.vz = 260; if (p.hasBhop) { const speed = Math.hypot(p.vx, p.vy); if (speed > 140) p.bhopSpeedBonus = Math.min(340, p.bhopSpeedBonus + 65); } }
    
    quickHeal() {
        if (this.player.hp >= this.player.maxHp) return this.showToast('Здоровье уже полное!');
        const idx = this.inventory.findIndex(it => it && it.category === 'consumable' && it.heal);
        if (idx === -1) return this.showToast('Нет бинтов!');
        const item = this.inventory[idx]; this.player.hp = Math.min(this.player.maxHp, this.player.hp + item.heal); this.inventory[idx] = null; this.audio.heal(); this.showToast(`Использовано: ${item.name}`); this.renderHotbar(); this.updateHUD();
    }

    performPrimaryAction() {
        // ... (Код performPrimaryAction из прошлого сообщения) ...
    }

    resolveMeleeHit() {
        // ... (Код resolveMeleeHit из прошлого сообщения) ...
    }

    normalizeAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

    // =====================================================================
    // 🟢 SECTION: INTERACTION & UI
    // =====================================================================
    interact() {
        if (!this.nearbyInteract) return; const act = this.nearbyInteract;
        if (act.type === 'chest') { act.data.opened = true; this.audio.chest(); this.openLootCard(this.rollChestItem(act.data.isGas)); }
        else if (act.type === 'trader') this.openTraderDialog(act.data);
        else if (act.type === 'axe') { this.axeItem.collected = true; this.hasAxe = true; this.grantItem(ITEMS.axe); this.updateHUD(); }
        else if (act.type === 'generator') {
            if (this.gasCollected >= this.gasNeeded && !this.gateOpen) { this.gateOpen = true; this.audio.carStart(); this.showToast('ГЕНЕРАТОР ЗАПУЩЕН! ВОРОТА ОТКРЫТЫ!'); this.updateHUD(); }
        }
        else if (act.type === 'car') { 
            this.audio.carStart(); 
            this.state = 'TRANSITION'; 
            document.getElementById('transitionTitle').textContent = "УРОВЕНЬ 2";
            document.getElementById('transitionDesc').textContent = "Болотная лесопилка";
            document.getElementById('transitionModal').classList.remove('hidden'); 
            document.getElementById('transitionModal').classList.add('flex'); 
            document.getElementById('hudOverlay').classList.add('hidden'); 
        }
        else if (act.type === 'exit_gate') {
            if (this.currentLevel === 2) {
                this.state = 'TRANSITION';
                document.getElementById('transitionTitle').textContent = "УРОВЕНЬ 3";
                document.getElementById('transitionDesc').textContent = "Белая Лаборатория";
                document.getElementById('transitionModal').classList.remove('hidden'); 
                document.getElementById('transitionModal').classList.add('flex'); 
                document.getElementById('hudOverlay').classList.add('hidden');
            } else {
                this.finishGame(true);
            }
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

    openTraderDialog(trader) {
        this.state = 'MODAL'; this.mouse.down = false; document.getElementById('traderCoinsDisplay').textContent = this.player.coins;
        const list = document.getElementById('traderStockList'); list.innerHTML = '';
        trader.stock.forEach((offer) => {
            const canBuy = !offer.sold && this.player.coins >= offer.price;
            const row = document.createElement('div'); row.className = 'flex items-center justify-between bg-zinc-950/90 border border-zinc-800 p-3 rounded-xl';
            row.innerHTML = `<div class="flex items-center gap-3"><span class="text-2xl">${offer.item.icon}</span><div><div class="text-sm font-bold text-white">${offer.item.name}</div><div class="text-[11px] text-zinc-400">${offer.item.stats}</div></div></div><button class="px-3.5 py-2 rounded-lg font-pixel text-[10px] cursor-pointer transition ${offer.sold ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed' : canBuy ? 'bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold' : 'bg-zinc-800 text-rose-400 opacity-75 cursor-not-allowed'}">${offer.sold ? 'КУПЛЕНО' : `🪙 ${offer.price}`}</button>`;
            row.querySelector('button').addEventListener('click', () => { if (offer.sold || this.player.coins < offer.price) return; this.player.coins -= offer.price; offer.sold = true; this.grantItem(offer.item); this.openTraderDialog(trader); });
            list.appendChild(row);
        });
        document.getElementById('traderModal').classList.remove('hidden'); document.getElementById('traderModal').classList.add('flex');
    }

    // =====================================================================
    // 🟢 SECTION: ENEMY & GORE LOGIC
    // =====================================================================
    spawnEnemy(customDist = null) {
        // ... (Код spawnEnemy из прошлого сообщения) ...
    }

    explodeGrenade(grenade) {
        // ... (Код explodeGrenade из прошлого сообщения) ...
    }

    getWeaponGoreTier(weaponId, isExplosion = false) {
        // ... (Код getWeaponGoreTier из прошлого сообщения) ...
    }

    spawnGoreChunks(enemy, hitAngle, tier) {
        // ... (Код spawnGoreChunks из прошлого сообщения) ...
    }

    hurtEnemy(idx, damage, hitAngle, weaponId = 'knife', isExplosion = false) {
        // ... (Код hurtEnemy из прошлого сообщения) ...
    }

    spawnBloodSpray(x, y, dirAngle, count) {
        // ... (Код spawnBloodSpray из прошлого сообщения) ...
    }

    spawnParticles(x, y, color, count, maxSpeed) {
        // ... (Код spawnParticles из прошлого сообщения) ...
    }

    updateDoorsAndCabinCollisions(entity, isPlayer, dt) {
        // ... (Код updateDoorsAndCabinCollisions из прошлого сообщения) ...
    }

    // =====================================================================
    // 🟢 SECTION: MAIN UPDATE LOOP
    // =====================================================================
    update(dt) {
        // ... (Код update из прошлого сообщения) ...
        // В методе update() внутри спавна врагов нужно сделать проверку уровня:
        // let type = this.currentLevel === 2 ? (Math.random() < 0.5 ? 'snake' : 'spider') : (Math.random() < 0.33 ? 'monster' : 'wolf');
        // if (this.currentLevel === 3) type = 'lab_monster';
    }

    explodeBarrel(barrel) {
        // ... (Код explodeBarrel из прошлого сообщения) ...
    }

    checkInteractions() {
        // ... (Код checkInteractions из прошлого сообщения) ...
    }

    updateHUD() {
        // ... (Код updateHUD из прошлого сообщения) ...
    }

    finishGame(victory) {
        // ... (Код finishGame из прошлого сообщения) ...
    }

    // =====================================================================
    // 🟢 SECTION: RENDER
    // =====================================================================
    render() {
        // ... (Код render из прошлого сообщения) ...
    }

    drawTerrainAndPath(ctx, camLeft, camTop, w, h) {
        // ... (Код drawTerrainAndPath из прошлого сообщения) ...
    }

    drawSwampStructures(ctx) {
        // ... (Код drawSwampStructures из прошлого сообщения) ...
    }

    drawRiverBridgeAndCar(ctx) {
        // ... (Код drawRiverBridgeAndCar из прошлого сообщения) ...
    }

    drawGroundDetails(ctx, camLeft, camTop, w, h) {
        // ... (Код drawGroundDetails из прошлого сообщения) ...
    }

    drawBloodAndDrops(ctx) {
        // ... (Код drawBloodAndDrops из прошлого сообщения) ...
    }

    drawBarrels(ctx) {
        // ... (Код drawBarrels из прошлого сообщения) ...
    }

    drawCabinsBase(ctx) {
        // ... (Код drawCabinsBase из прошлого сообщения) ...
    }

    drawTraders(ctx) {
        // ... (Код drawTraders из прошлого сообщения) ...
    }

    drawAxePickup(ctx) {
        // ... (Код drawAxePickup из прошлого сообщения) ...
    }

    drawEnemies(ctx) {
        // ... (Код drawEnemies из прошлого сообщения) ...
    }

    drawPlayer(ctx) {
        // ... (Код drawPlayer из прошлого сообщения) ...
    }

    drawProjectilesAndSlashes(ctx) {
        // ... (Код drawProjectilesAndSlashes из прошлого сообщения) ...
    }

    drawCanopyAndRoofs(ctx, camLeft, camTop, w, h) {
        // ... (Код drawCanopyAndRoofs из прошлого сообщения) ...
    }

    drawParticles(ctx) {
        // ... (Код drawParticles из прошлого сообщения) ...
    }

    drawLightingAndDarkness(ctx, camLeft, camTop, w, h) {
        // ... (Код drawLightingAndDarkness из прошлого сообщения) ...
    }
}
