window.LEVELS[2] = {
    init: function(game) {
        game.bridgeY = -10500;
        game.gasCollected = 0; game.gateOpen = false;

        for (let i = 0; i < 400; i++) {
            const roll = Math.random(); let type = 'swamp_grass';
            if (roll < 0.3) type = 'puddle'; else if (roll < 0.6) type = 'moss'; else type = 'rock';
            game.groundDetails.push({ x: (Math.random() - 0.5) * game.worldWidth, y: 260 - Math.random() * (Math.abs(game.bridgeY) + 950), type, size: 5 + Math.random() * 15, rot: Math.random() * Math.PI * 2, shade: Math.random() });
        }

        const houseConfigs = [{ x: -340, y: -1500, hasGas: true }, { x: 360, y: -3200, hasGas: true }, { x: -390, y: -5000, hasGas: false }, { x: 350, y: -6800, hasGas: true }, { x: -380, y: -8500, hasGas: false }];
        houseConfigs.forEach((c, idx) => {
            game.cabins.push({ id: idx, x: c.x, y: c.y, w: 268, h: 216, doorSide: idx % 2 === 0 ? 'right' : 'left', hingeX: idx % 2 === 0 ? c.x + 127 : c.x - 127, hingeY: c.y - 34, doorLength: 68, doorAngle: 0, doorTargetAngle: 0, doorCreakCd: 0, chests: [{ x: c.x, y: c.y, opened: false, isGas: c.hasGas }], innerWalls: [], playerInside: false });
        });

        game.traders = [{ id: 0, x: 250, y: -2400, stock: game.createTraderStock() }];
        [-800, -2200, -4100, -7500].forEach((by, i) => game.barrels.push({ id: i, x: (Math.random() - 0.5) * 500, y: by, radius: 17, hp: 25, exploded: false }));
        [-1200, -3500, -6000].forEach((ay, i) => game.ambushZones.push({ id: i, y: ay, triggered: false }));

        for(let i=0; i<30; i++) game.traps.push({ x: (Math.random() - 0.5) * 800, y: -1000 - (Math.random() * 8500), radius: 18, active: true });

        for (let i = 0; i < 600; i++) {
            const tx = (Math.random() - 0.5) * (game.worldWidth - 100); const ty = 260 - Math.random() * (Math.abs(game.bridgeY) + 1100);
            if (Math.abs(tx) < 120) continue;
            if (ty < game.bridgeY + 260 && Math.abs(tx) < 380) continue;
            game.trees.push({ x: tx, y: ty, trunkRadius: 15, crownRadius: 40 + Math.random() * 20, isPine: false, rot: 0, choppable: false, hp: 3, fallen: false, fallAngle: 0 });
        }

        game.generator = { x: 0, y: game.bridgeY + 200 };
        game.exitGate = { x: 0, y: game.bridgeY - 300 };
    }
};
