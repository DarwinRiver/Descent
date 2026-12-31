"use strict";
/**
 * Draws an expedition as its robot knows it: only the tiles it has charted
 * (dimmer where it has only felt them, not scanned), the loot and monsters
 * it has seen, the traps it has found, the noises it heard, the robot and
 * its plan, and the depth gauge.
 */
const COLOURS = {
    red: '#e5484d', vermilion: '#f0643c', orange: '#f5932a', gold: '#e9c03c', lime: '#a3d93f', green: '#4cc471',
    teal: '#2fc2b0', cyan: '#3cc8e6', sky: '#5aaaf5', blue: '#4a7cf0', indigo: '#7468f0', violet: '#a35cf0',
    magenta: '#df5ad0', pink: '#f27ba8',
};
const DEFAULT_COLOURS = ['teal', 'vermilion', 'gold', 'violet'];
const TILE_PX = 16;
// Each kind of monster has a letter and a colour on the map.
const MONSTER_LOOKS = {
    'Rust Mite': { letter: 'm', colour: '#d9822b' },
    'Sentry Turret': { letter: 'T', colour: '#e5484d' },
    'Scavenger': { letter: 's', colour: '#8bc34a' },
    'Rust Hound': { letter: 'H', colour: '#c2563a' },
    'Leech Drone': { letter: 'L', colour: '#5aaaf5' },
    'Mimic': { letter: 'M', colour: '#e9c03c' },
    'Brood Mother': { letter: 'B', colour: '#d9822b' },
    'Slag Golem': { letter: 'G', colour: '#f0643c' },
    'Wisp': { letter: 'w', colour: '#b48cff' },
    'Archive Spider': { letter: 'A', colour: '#9aa1ab' },
    // Wardens: white-edged (see drawLevel).
    'The Foreman': { letter: 'F', colour: '#f5932a' },
    'The Teller': { letter: 'T', colour: '#3cc8e6' },
    'Crucible': { letter: 'C', colour: '#ff5a3c' },
    'The Archivist': { letter: 'R', colour: '#a35cf0' },
};
function monsterLook(name) { return MONSTER_LOOKS[name] || { letter: name[0] || '?', colour: '#d0d0d0' }; }
// ---------------------------------------------------------------- sprites
// Graphics/sprites.png (made by tools/sprites.py): tiles in four variants for each
// depth band, items, robots. Until it loads (or where there are no images, as in
// the headless tools) the map is drawn with plain shapes instead.
const SPRITE_SHEET = typeof Image === 'undefined' ? null : new Image();
let spritesReady = false;
if (SPRITE_SHEET) {
    SPRITE_SHEET.onload = () => { spritesReady = true; };
    SPRITE_SHEET.src = 'Graphics/sprites.png';
}
function sprite(g, name, X, Y, size = TILE_PX) {
    const at = SPRITE_INDEX[name];
    if (!spritesReady || !at)
        return false;
    g.drawImage(SPRITE_SHEET, at[0], at[1], TILE_PX, TILE_PX, X, Y, size, size);
    return true;
}
/** A number from a tile's place, the same every time: picks its variant. */
function tileHash(x, y, depth) {
    let h = (x * 374761393 + y * 668265263 + depth * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
}
/** A tile's variant: mostly the plain ones, now and then a special one. */
function variantOf(x, y, depth) {
    const h = tileHash(x, y, depth) % 100;
    return h < 40 ? 0 : h < 68 ? 1 : h < 86 ? 2 : 3;
}
/** A robot's sprite, tinted to its colour (kept once made). */
const tintedRobots = new Map();
function robotSprite(variant, colour) {
    const name = `robot-${variant}`, at = SPRITE_INDEX[name];
    if (!spritesReady || !at || typeof document === 'undefined')
        return null;
    const key = name + colour;
    let c = tintedRobots.get(key);
    if (!c) {
        c = document.createElement('canvas');
        c.width = TILE_PX;
        c.height = TILE_PX;
        const t = c.getContext('2d');
        t.drawImage(SPRITE_SHEET, at[0], at[1], TILE_PX, TILE_PX, 0, 0, TILE_PX, TILE_PX);
        if (variant !== 'wreck') {
            t.globalCompositeOperation = 'multiply';
            t.fillStyle = colour;
            t.fillRect(0, 0, TILE_PX, TILE_PX);
            t.globalCompositeOperation = 'destination-in';
            t.drawImage(SPRITE_SHEET, at[0], at[1], TILE_PX, TILE_PX, 0, 0, TILE_PX, TILE_PX);
        }
        tintedRobots.set(key, c);
    }
    return c;
}
function robotVariant(name) {
    let h = 0;
    for (const ch of name)
        h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
    return (h >>> 0) % 4;
}
/** Draws a known tile from the sprite sheet; false if the sheet isn't ready. */
/** A Twin Door: two blue leaves, each with a light, for the two robots it needs. */
function twinDoor(g, X, Y, across, seen) {
    const px = TILE_PX, half = px / 2;
    for (const k of [0, 1]) {
        const [x, y, w, h] = across ? [X + half - 3, Y + 1 + k * half, 6, half - 2] : [X + 1 + k * half, Y + half - 3, half - 2, 6];
        g.fillStyle = seen ? '#3f8fd9' : '#2c5f8f';
        g.fillRect(x, y, w, h);
        g.fillStyle = '#ffd34d';
        g.fillRect(x + w / 2 - 1, y + h / 2 - 1, 2, 2);
    }
}
function drawTileSprite(g, e, x, y, tile, seen) {
    if (!spritesReady)
        return false;
    const X = x * TILE_PX, Y = y * TILE_PX, band = bandOf(e.depth) - 1, v = variantOf(x, y, e.depth);
    const two = tileHash(y, x, e.depth) % 2;
    const across = () => knownWalkable(e, x - 1, y) || knownWalkable(e, x + 1, y);
    if (tile === WALL)
        sprite(g, `wall-${band}-${v}`, X, Y);
    else {
        sprite(g, `floor-${band}-${v}`, X, Y);
        if (tile === TWIN)
            twinDoor(g, X, Y, across(), true); // (dimmed below when it's only remembered)
        else if (tile === LOCKED)
            sprite(g, `locked-${across() ? 'across' : 'along'}`, X, Y);
        else if (tile === DOOR)
            sprite(g, `door-${band >= 2 ? 1 : 0}-${across() ? 'across' : 'along'}`, X, Y);
        else if (tile === LANDING)
            sprite(g, `landing-${two}`, X, Y);
        else if (tile === SHAFT)
            sprite(g, `shaft-${two}`, X, Y);
        else if (tile === STATION)
            sprite(g, `station-${two}`, X, Y);
        else if (tile === SHOP)
            sprite(g, `shop-${two}`, X, Y);
        else if (tile === WATER)
            sprite(g, `water-${tileHash(x, y, e.depth) % 3}`, X, Y);
        else if (tile === VENT)
            sprite(g, `vent-${two}`, X, Y);
        else if (tile === PAD)
            sprite(g, (e.level.padCharge.get(`${x},${y}`) || 0) > 0 ? 'pad-on' : 'pad-off', X, Y);
    }
    if (!seen) {
        g.fillStyle = 'rgba(8, 10, 14, 0.5)';
        g.fillRect(X, Y, TILE_PX, TILE_PX);
    } // remembered, not seen
    return true;
}
const SHOT_TICKS = 14; // how long a shot stays drawn
const NOISE_TICKS = 24; // ... and a noise ring
/**
 * Where to draw the robot at display time `at`. The arena plays each robot a
 * turn or so ahead of the time it shows, so this finds the step under way at
 * `at` and draws the robot partway along it: at slow speeds it glides.
 */
function robotDrawPos(e, at) {
    if (e.ended || !Number.isFinite(at))
        return e.pos;
    for (const m of e.recentMoves) {
        if (at < m.start)
            return m.from; // this step hasn't started yet
        if (at < m.end) {
            const f = (at - m.start) / (m.end - m.start);
            return { x: m.from.x + (m.to.x - m.from.x) * f, y: m.from.y + (m.to.y - m.from.y) * f };
        }
    }
    return e.pos;
}
function drawLevel(canvas, e, colour, showPlan, at = Infinity, showLabels = true) {
    const drawn = robotDrawPos(e, at);
    const n = e.level.size;
    const px = TILE_PX;
    if (canvas.width !== n * px) {
        canvas.width = n * px;
        canvas.height = n * px;
    }
    const g = canvas.getContext('2d');
    g.fillStyle = '#0b0d10';
    g.fillRect(0, 0, canvas.width, canvas.height);
    for (let x = 0; x < n; x++)
        for (let y = 0; y < n; y++) {
            const tile = e.tileMap[x][y];
            if (tile < 0)
                continue; // not charted: dark
            const seen = e.scanTime[x][y] >= 0;
            const X = x * px, Y = y * px;
            if (tile === WALL) {
                // Only walls that touch open ground it knows are drawn, so rooms stand out.
                let edge = false;
                for (let dx = -1; dx <= 1 && !edge; dx++)
                    for (let dy = -1; dy <= 1; dy++)
                        if (knownWalkable(e, x + dx, y + dy)) {
                            edge = true;
                            break;
                        }
                if (edge && !drawTileSprite(g, e, x, y, tile, seen)) {
                    g.fillStyle = seen ? '#4a5260' : '#2b3038';
                    g.fillRect(X, Y, px, px);
                }
                continue;
            }
            if (drawTileSprite(g, e, x, y, tile, seen))
                continue;
            g.fillStyle = seen ? '#2a3039' : '#171b21';
            g.fillRect(X, Y, px, px);
            if (tile === TWIN)
                twinDoor(g, X, Y, knownWalkable(e, x - 1, y) || knownWalkable(e, x + 1, y), seen);
            else if (tile === LOCKED) {
                // A Locked Door: a red bar with a keyhole.
                g.fillStyle = '#c0392b';
                const across = knownWalkable(e, x - 1, y) || knownWalkable(e, x + 1, y);
                if (across)
                    g.fillRect(X + px / 2 - 3, Y + 1, 6, px - 2);
                else
                    g.fillRect(X + 1, Y + px / 2 - 3, px - 2, 6);
                g.fillStyle = '#ffd34d';
                g.fillRect(X + px / 2 - 1, Y + px / 2 - 1, 2, 2);
            }
            else if (tile === DOOR) {
                // A door: a bar across the gap, along the wall it's set in.
                g.fillStyle = seen ? '#9a6b3c' : '#5a4330';
                const across = knownWalkable(e, x - 1, y) || knownWalkable(e, x + 1, y);
                if (across)
                    g.fillRect(X + px / 2 - 2, Y + 1, 4, px - 2);
                else
                    g.fillRect(X + 1, Y + px / 2 - 2, px - 2, 4);
            }
            else if (tile === LANDING) {
                arrow(g, X, Y, -1, '#8fb8ff');
            }
            else if (tile === SHAFT) {
                g.fillStyle = '#000';
                g.fillRect(X + 1, Y + 1, px - 2, px - 2);
                arrow(g, X, Y, 1, '#ffcf5a');
            }
            else if (tile === STATION) {
                g.fillStyle = '#3cc8e6';
                g.beginPath();
                g.moveTo(X + px / 2, Y + 1);
                g.lineTo(X + px - 1, Y + px / 2);
                g.lineTo(X + px / 2, Y + px - 1);
                g.lineTo(X + 1, Y + px / 2);
                g.closePath();
                g.fill();
            }
            else if (tile === SHOP) {
                g.fillStyle = '#1d4a3d';
                g.fillRect(X + 1, Y + 1, px - 2, px - 2);
                glyph(g, '$', X, Y, '#7fe0c0');
            }
            else if (tile === WATER) {
                g.fillStyle = seen ? '#1d3f66' : '#142a44';
                g.fillRect(X, Y, px, px);
                g.strokeStyle = '#4a86c8';
                g.lineWidth = 1;
                g.beginPath();
                g.moveTo(X + 3, Y + px / 2);
                g.quadraticCurveTo(X + px / 4 + 1, Y + px / 2 - 3, X + px / 2, Y + px / 2);
                g.quadraticCurveTo(X + 3 * px / 4 - 1, Y + px / 2 + 3, X + px - 3, Y + px / 2);
                g.stroke();
            }
            else if (tile === VENT) {
                g.fillStyle = '#3a2218';
                g.fillRect(X + 1, Y + 1, px - 2, px - 2);
                g.fillStyle = '#ff7a3c';
                for (let i = 0; i < 3; i++)
                    g.fillRect(X + 3, Y + 4 + i * 3, px - 6, 1.5);
            }
            else if (tile === PAD) {
                const charge = e.level.padCharge.get(`${x},${y}`) || 0;
                g.fillStyle = '#17361f';
                g.fillRect(X + 1, Y + 1, px - 2, px - 2);
                g.fillStyle = charge > 0 ? '#4cc471' : '#3a4a3f';
                g.fillRect(X + 3, Y + 4, px - 6, 2);
                g.fillRect(X + 3, Y + px - 6, px - 6, 2);
                g.fillStyle = '#4cc471';
                g.globalAlpha = 0.5;
                g.fillRect(X + 3, Y + 7, (px - 6) * charge / e.rules.padCapacity, 2);
                g.globalAlpha = 1;
            }
        }
    // Traps the robot has found (a sprung one is crossed out).
    for (const t of e.level.traps) {
        if (!e.knownTraps.has(e.trapKey(t.x, t.y)))
            continue;
        const X = t.x * px, Y = t.y * px;
        g.globalAlpha = t.sprung ? 0.5 : 1;
        g.strokeStyle = '#ff7a59';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(X + px / 2, Y + 3);
        g.lineTo(X + px - 3, Y + px - 3);
        g.lineTo(X + 3, Y + px - 3);
        g.closePath();
        g.stroke();
        g.font = 'bold 8px monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#ff7a59';
        g.fillText(t.kind[0], X + px / 2, Y + px / 2 + 2);
        if (t.sprung) {
            g.beginPath();
            g.moveTo(X + 2, Y + 2);
            g.lineTo(X + px - 2, Y + px - 2);
            g.stroke();
        }
    }
    g.globalAlpha = 1;
    g.textAlign = 'start';
    g.textBaseline = 'alphabetic';
    // Mines the robot has laid.
    for (const m of e.level.mines) {
        const cx = m.x * px + px / 2, cy = m.y * px + px / 2;
        g.fillStyle = '#e5484d';
        g.beginPath();
        g.arc(cx, cy, 3.5, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#fff';
        g.lineWidth = 1;
        g.stroke();
    }
    // Loot, as the robot last saw it.
    const loot = e.knownItems();
    for (let x = 0; x < n; x++)
        for (let y = 0; y < n; y++) {
            const items = loot[x][y];
            if (items.length === 0)
                continue;
            const treasure = items.some(i => i.isTreasure);
            const cx = x * px + px / 2, cy = y * px + px / 2;
            const best = items.reduce((a, b) => b.stats.worth > a.stats.worth ? b : a);
            if (sprite(g, 'item-' + best.name, x * px, y * px)) {
                // (drawn from the sprite sheet: the pile's most valuable item)
            }
            else if (treasure) {
                // Treasure: a gold coin (not a diamond, which is the Station's shape).
                g.fillStyle = '#ffd34d';
                g.beginPath();
                g.arc(cx, cy, 4.5, 0, Math.PI * 2);
                g.fill();
                g.strokeStyle = '#a07c10';
                g.lineWidth = 1;
                g.beginPath();
                g.arc(cx, cy, 2.5, 0, Math.PI * 2);
                g.stroke();
            }
            else if (items.some(i => i.isDevice || i.name === UNKNOWN_DEVICE)) {
                // Devices: a circle (an Unknown Device has a question mark).
                const unknown = items.some(i => i.name === UNKNOWN_DEVICE);
                g.fillStyle = unknown ? '#b48cff' : '#5fd3a8';
                g.beginPath();
                g.arc(cx, cy, 4, 0, Math.PI * 2);
                g.fill();
                if (unknown) {
                    g.fillStyle = '#111';
                    g.font = 'bold 8px monospace';
                    g.textAlign = 'center';
                    g.textBaseline = 'middle';
                    g.fillText('?', cx, cy + 1);
                    g.textAlign = 'start';
                    g.textBaseline = 'alphabetic';
                }
            }
            else {
                g.fillStyle = '#b9c2cf';
                g.fillRect(cx - 3, cy - 3, 6, 6);
            }
            if (items.length > 1) {
                g.fillStyle = '#fff';
                g.font = '9px system-ui';
                g.fillText(String(items.length), x * px + px - 6, y * px + 9);
            }
        }
    if (showLabels)
        drawLabels(g, e, canvas.width);
    // Noises: rings that fade (the robot's in its colour, monsters' in grey).
    // (Only the noises it made or heard.)
    for (const noise of e.noises) {
        const age = e.time - noise.time;
        if (age < 0 || age > NOISE_TICKS)
            continue;
        if (noise.source !== e.noiseSource && Math.hypot(noise.x - e.pos.x, noise.y - e.pos.y) > noise.loudness)
            continue;
        g.globalAlpha = 0.5 * (1 - age / NOISE_TICKS);
        g.strokeStyle = noise.source === e.noiseSource ? colour : noise.source < 0 ? colourOfRobot(e, -1 - noise.source, colour) : '#c8c8c8';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(noise.x * px + px / 2, noise.y * px + px / 2, Math.max(2, noise.loudness * px * Math.min(1, age / 8 + 0.2)), 0, Math.PI * 2);
        g.stroke();
    }
    g.globalAlpha = 1;
    // Monsters the robot knows of, where it last saw them (faded once that's
    // a while ago).
    for (const info of e.knownMonsters.values()) {
        if (!info.isAlive || !info.pos)
            continue;
        const look = monsterLook(info.kind);
        const fresh = info.lastSeen - e.gameTime <= 60;
        const X = info.pos.x * px, Y = info.pos.y * px;
        g.globalAlpha = fresh ? 1 : 0.45;
        g.fillStyle = look.colour;
        g.fillRect(X + 1, Y + 1, px - 2, px - 2);
        if (info.warden) {
            g.strokeStyle = '#fff';
            g.lineWidth = 2;
            g.strokeRect(X + 1, Y + 1, px - 2, px - 2);
        }
        glyph(g, look.letter, X, Y, '#111');
        if (info.stats.armor < info.stats.maxArmor) {
            g.fillStyle = '#000';
            g.fillRect(X + 1, Y + px - 3, px - 2, 2);
            g.fillStyle = '#ff6b6b';
            g.fillRect(X + 1, Y + px - 3, (px - 2) * Math.max(0, info.stats.armor) / info.stats.maxArmor, 2);
        }
        g.globalAlpha = 1;
    }
    // Shots.
    for (const shot of e.shots) {
        const age = e.time - shot.time;
        if (age < 0 || age > SHOT_TICKS)
            continue;
        g.globalAlpha = 1 - age / SHOT_TICKS;
        if (shot.flare) {
            // Crucible's heat: a 3 × 3 blaze.
            g.fillStyle = '#ff7a3c';
            g.globalAlpha *= 0.6;
            g.fillRect((shot.to.x - 1) * px, (shot.to.y - 1) * px, 3 * px, 3 * px);
            continue;
        }
        g.strokeStyle = shot.byRobot ? colourOfRobot(e, shot.robot ?? e.index, colour) : '#ff5a5a';
        g.lineWidth = shot.hit ? 2.5 : 1.5;
        g.beginPath();
        g.moveTo(shot.from.x * px + px / 2, shot.from.y * px + px / 2);
        g.lineTo(shot.to.x * px + px / 2, shot.to.y * px + px / 2);
        g.stroke();
        if (shot.hit) {
            g.fillStyle = '#fff';
            g.beginPath();
            g.arc(shot.to.x * px + px / 2, shot.to.y * px + px / 2, 3, 0, Math.PI * 2);
            g.fill();
        }
    }
    g.globalAlpha = 1;
    // The robot's plan: its route and note.
    if (showPlan && e.shown && e.shown.target && !e.ended) {
        let route = [];
        try {
            route = findPath(e.myData(), e.shown.target);
        }
        catch (err) {
            route = [];
        }
        g.strokeStyle = colour;
        g.lineWidth = 2;
        g.setLineDash([3, 4]);
        g.beginPath();
        g.moveTo(drawn.x * px + px / 2, drawn.y * px + px / 2);
        for (const p of route)
            g.lineTo(p.x * px + px / 2, p.y * px + px / 2);
        g.stroke();
        g.setLineDash([]);
        g.beginPath();
        g.arc(e.shown.target.x * px + px / 2, e.shown.target.y * px + px / 2, 5, 0, Math.PI * 2);
        g.stroke();
    }
    // Other robots it has seen on this level (shared dungeons): smaller, in their colours, faded once seen a while ago.
    for (const [i, info] of e.knownRobots) {
        const other = e.dungeon.robots[i];
        if (!other || !info.pos)
            continue;
        const age = info.lastSeen - e.gameTime;
        const ox = info.pos.x * px + px / 2, oy = info.pos.y * px + px / 2;
        g.globalAlpha = other.ended && other.depth === e.depth ? 0.8 : Math.max(0.35, 1 - age / 300);
        const otherLook = robotSprite(other.ended ? 'wreck' : robotVariant(other.name), colourOfRobot(e, i, '#ccc'));
        if (otherLook)
            g.drawImage(otherLook, ox - px / 2 + 1, oy - px / 2 + 1, px - 2, px - 2);
        else {
            g.fillStyle = other.ended ? '#555' : colourOfRobot(e, i, '#ccc');
            g.beginPath();
            g.arc(ox, oy, px / 2 - 2.5, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = '#fff';
            g.lineWidth = 1;
            g.stroke();
        }
        g.globalAlpha = 1;
    }
    // The robot.
    const rx = drawn.x * px + px / 2, ry = drawn.y * px + px / 2;
    const look = robotSprite(e.ended ? 'wreck' : robotVariant(e.name), colour);
    if (look) {
        // A ring on the floor in its colour, then the robot.
        g.strokeStyle = e.ended ? '#555' : colour;
        g.lineWidth = 1.5;
        g.globalAlpha = 0.8;
        g.beginPath();
        g.ellipse(rx, ry + px / 2 - 2, px / 2 - 1, 3, 0, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
        g.drawImage(look, rx - px / 2, ry - px / 2 - 1, px, px);
    }
    else {
        g.fillStyle = e.ended ? '#555' : colour;
        g.beginPath();
        g.arc(rx, ry, px / 2 - 1, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#000';
        g.lineWidth = 1.5;
        g.stroke();
    }
    if (e.ended) {
        g.strokeStyle = '#ff6b6b';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(rx - 5, ry - 5);
        g.lineTo(rx + 5, ry + 5);
        g.moveTo(rx + 5, ry - 5);
        g.lineTo(rx - 5, ry + 5);
        g.stroke();
    }
    if (showPlan && e.shown && e.shown.note && !e.ended) {
        g.font = '11px system-ui';
        const w = g.measureText(e.shown.note).width + 8;
        const bx = Math.min(Math.max(rx - w / 2, 2), canvas.width - w - 2), by = Math.max(ry - px - 12, 2);
        g.fillStyle = 'rgba(0,0,0,0.75)';
        g.fillRect(bx, by, w, 15);
        g.fillStyle = '#fff';
        g.fillText(e.shown.note, bx + 4, by + 11);
    }
}
/**
 * Names on the map for what the robot knows of: each item pile (its most valuable
 * item, and how many more), the Station and the Shop. A label goes under its tile,
 * or above it if that's taken; one that fits neither way is left out.
 */
function drawLabels(g, e, width) {
    const px = TILE_PX, n = e.level.size;
    const loot = e.knownItems();
    const labels = [];
    for (let x = 0; x < n; x++)
        for (let y = 0; y < n; y++) {
            const tile = e.tileMap[x][y];
            if (tile === STATION)
                labels.push({ x, y, text: 'Station', colour: '#3cc8e6', rank: 0 });
            else if (tile === SHOP)
                labels.push({ x, y, text: 'Shop', colour: '#7fe0c0', rank: 0 });
            const items = loot[x][y];
            if (items.length === 0)
                continue;
            const best = items.reduce((a, b) => (b.stats.worth > a.stats.worth ? b : a));
            const text = best.name + (items.length > 1 ? ` +${items.length - 1}` : '');
            const colour = best.isTreasure ? '#ffd34d' : best.name === UNKNOWN_DEVICE ? '#b48cff' : best.isDevice ? '#5fd3a8' : '#d5dbe3';
            labels.push({ x, y, text, colour, rank: best.isTreasure ? 1 : 2 });
        }
    // The team's calls for help on this level.
    if (e.dungeon.team)
        for (const c of e.dungeon.openCalls())
            if (c.depth === e.depth && c.kind !== 'scout')
                labels.push({ x: c.pos.x, y: c.pos.y, text: `${c.name}: ${c.kind}${'!'.repeat(c.priority)}`, colour: '#ff8fa3', rank: -1 });
    labels.sort((a, b) => a.rank - b.rank); // Station and Shop first, then treasure
    g.font = '9px system-ui';
    g.textBaseline = 'middle';
    const placed = [];
    const overlaps = (box) => placed.some(p => box.l < p.r && box.r > p.l && box.t < p.b && box.b > p.t);
    for (const label of labels) {
        const w = Math.ceil(g.measureText(label.text).width) + 4, h = 11;
        const l = Math.min(Math.max(label.x * px + px / 2 - w / 2, 0), width - w);
        for (const t of [label.y * px + px, label.y * px - h]) {
            const box = { l, t, r: l + w, b: t + h };
            if (t < 0 || box.b > width || overlaps(box))
                continue;
            placed.push(box);
            g.fillStyle = 'rgba(0,0,0,0.7)';
            g.fillRect(l, t, w, h);
            g.fillStyle = label.colour;
            g.fillText(label.text, l + 2, t + h / 2 + 0.5);
            break;
        }
    }
    g.textBaseline = 'alphabetic';
}
/** The arena colour of robot i in e's dungeon. */
function colourOfRobot(e, i, fallback) {
    const r = e.dungeon.robots[i];
    return r && r.colour ? r.colour : fallback;
}
/** True if the robot knows (x, y) is a tile it could walk on. */
function knownWalkable(e, x, y) {
    if (x < 0 || y < 0 || x >= e.level.size || y >= e.level.size)
        return false;
    const t = e.tileMap[x][y];
    return t >= 0 && WALKABLE.includes(TILES[t].name);
}
/** A shaft arrow: up (-1) for the Landing the robot came down, down (1) for the Drop Shaft. */
function arrow(g, X, Y, dir, colour) {
    const p = TILE_PX, cx = X + p / 2, tip = Y + p / 2 + dir * (p / 2 - 2), base = Y + p / 2 - dir * (p / 2 - 2);
    const head = tip - dir * (p * 0.42);
    g.fillStyle = colour;
    g.fillRect(cx - p * 0.1, Math.min(base, head), p * 0.2, Math.abs(head - base));
    g.beginPath();
    g.moveTo(cx, tip);
    g.lineTo(cx + p * 0.38, head);
    g.lineTo(cx - p * 0.38, head);
    g.closePath();
    g.fill();
}
function glyph(g, text, X, Y, colour) {
    g.fillStyle = colour;
    g.font = `bold ${TILE_PX - 2}px monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, X + TILE_PX / 2, Y + TILE_PX / 2 + 1);
    g.textAlign = 'start';
    g.textBaseline = 'alphabetic';
}
/** The depth gauge: every level reached, with Stations, how much of each was seen, and where the robot is. */
function drawGauge(canvas, e, colour) {
    const height = canvas.height, width = canvas.width;
    const g = canvas.getContext('2d');
    g.fillStyle = '#0b0d10';
    g.fillRect(0, 0, width, height);
    const shown = Math.max(10, Math.ceil((e.depth + 2) / 5) * 5);
    const row = height / shown;
    for (let d = 1; d <= shown; d++) {
        const y = (d - 1) * row;
        const record = e.levels.find(l => l.depth === d);
        g.fillStyle = record ? '#2a3039' : '#15181d';
        g.fillRect(14, y + 1, width - 16, row - 2);
        // Each band has its own tint at the gauge's edge.
        g.fillStyle = ['', '#6b5a45', '#2f6aa8', '#c05a2a', '#7a5ab8', '#8a2a3a'][bandOf(d)];
        g.fillRect(width - 3, y + 1, 2, row - 2);
        if (record) {
            const explored = d === e.depth ? e.exploredShare() : record.explored;
            g.fillStyle = colour;
            g.globalAlpha = 0.55;
            g.fillRect(14, y + 1, (width - 16) * explored, row - 2);
            g.globalAlpha = 1;
        }
        if (isStationDepth(d)) {
            g.fillStyle = '#3cc8e6';
            const cy = y + row / 2;
            g.beginPath();
            g.moveTo(6, cy - 4);
            g.lineTo(10, cy);
            g.lineTo(6, cy + 4);
            g.lineTo(2, cy);
            g.closePath();
            g.fill();
        }
        if (e.shopsFound.includes(d)) {
            g.fillStyle = '#7fe0c0';
            g.font = 'bold 9px system-ui';
            g.fillText('$', 3, y + row / 2 + 3);
        }
        if (d === e.depth) {
            g.strokeStyle = e.ended ? '#ff6b6b' : '#fff';
            g.lineWidth = 2;
            g.strokeRect(14, y + 1, width - 16, row - 2);
        }
    }
    g.fillStyle = '#9aa1ab';
    g.font = '10px system-ui';
    g.fillText(`D${e.depth}`, 14, height - 3);
}
