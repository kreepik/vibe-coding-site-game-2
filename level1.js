window.LEVELS = window.LEVELS || {};
window.LEVELS[1] = {
    init: function(game) {
        game.bridgeY = -10500;
        game.hasAxe = false; game.treesChopped = 0; game.bridgeRepaired = false;

        for (let i = 0; i < 480; i++) {
            const roll = Math.random(); let type = 'grass';
            if (roll < 0.24) type = 'moss'; else if (roll < 0.44) type = 'fern'; else if (roll < 0.62) type = 'bush'; else if (roll < 0.76) type = 'leaf'; else if (roll < 0.88) type = 'rock'; else type = 'stump';
            game.groundDetails.push({ x: (Math.random() - 0.5) * game.worldWidth, y: 260 - Math.random() * (Math.abs(game.bridgeY) + 950), type, size: 5 + Math.random() * 11, rot: Math.random() * Math.PI * 2, shade: Math.random() });
        }

        const houseConfigs = [{ x: -340, y: -1100 }, { x: 360, y: -2500 }, { x: -390, y: -4200 }, { x: 350, y: -6000 }, { x: -380, y: -7800 }, { x: 340, y: -9300 }];
        houseConfigs.forEach((c, idx) => {
            const dims = { w: 268, h: 216, doorLen: 68 };
            game.cabins.push({ id: idx, x: c.x, y: c.y, w: dims.w, h: dims.h, doorSide: idx % 2 === 0 ? 'right' : 'left', hingeX: idx % 2 === 0 ? c.x + dims.w/2 - 7 : c.x - dims.w/2 + 7, hingeY: c.y - 34, doorLength: 68, doorAngle: 0, doorTargetAngle: 0, doorCreakCd: 0, chests: [{ x: c.x, y: c.y, opened: false }], innerWalls: [], playerInside: false });
        });

        game.traders = [{ id: 0, x: 250, y: -1750, stock: game.createTraderStock() }, { id: 1, x: -260, y: -5100, stock: game.createTraderStock() }];
        [-720, -2950, -6650].forEach((by, i) => game.barrels.push({ id: i, x: 50, y: by, radius: 17, hp: 25, exploded: false }));
        [-1950, -4450, -7550].forEach((ay, i) => game.ambushZones.push({ id: i, y: ay, triggered: false }));

        for (let i = 0; i < 650; i++) {
            const tx = (Math.random() - 0.5) * (game.worldWidth - 100); const ty = 260 - Math.random() * (Math.abs(game.bridgeY) + 1100);
            if (Math.abs(tx - Math.sin(ty * 0.0018) * 90) < 115) continue;
            if (ty < game.bridgeY + 260 && ty > game.bridgeY - 450 && Math.abs(tx) < 380) continue;
            let blocked = false;
            for (const cab of game.cabins) if (Math.abs(tx - cab.x) < cab.w * 0.8 && Math.abs(ty - cab.y) < cab.h * 0.8) blocked = true;
            for (const tr of game.traders) if (Math.hypot(tx - tr.x, ty - tr.y) < 185) blocked = true;
            if (blocked) continue;
            game.trees.push({ x: tx, y: ty, trunkRadius: 15, crownRadius: 48 + Math.random() * 24, isPine: Math.random() > 0.45, rot: 0, choppable: false, hp: 3, fallen: false, fallAngle: 0 });
        }

        [{ x: -210, y: game.bridgeY + 150 }, { x: 220, y: game.bridgeY + 140 }, { x: -260, y: game.bridgeY + 290 }, { x: 250, y: game.bridgeY + 280 }, { x: -160, y: game.bridgeY + 410 }].forEach(pt => game.trees.push({ x: pt.x, y: pt.y, trunkRadius: 18, crownRadius: 56, isPine: false, rot: 0, choppable: true, hp: 3, fallen: false, fallAngle: 0 }));
        
        game.axeItem = { x: 115, y: game.bridgeY + 75, collected: false };
        game.escapeCar = { x: 0, y: game.bridgeY - 360 };
    }
};
