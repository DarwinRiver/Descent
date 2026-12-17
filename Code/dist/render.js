"use strict";
/**
 * Draws an expedition: the level as it really is (dimmed where the robot
 * hasn't scanned), its loot, the robot and its plan, and the depth gauge.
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
};
function monsterLook(name) { return MONSTER_LOOKS[name] || { letter: name[0] || '?', colour: '#d0d0d0' }; }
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
function drawLevel(canvas, e, colour, showPlan, at = Infinity) {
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
            const tile = e.level.tiles[x][y];
            const seen = e.scanTime[x][y] >= 0;
            const X = x * px, Y = y * px;
            if (tile === WALL) {
                // Only walls that touch open ground are drawn, so rooms stand out.
                let edge = false;
                for (let dx = -1; dx <= 1 && !edge; dx++)
                    for (let dy = -1; dy <= 1; dy++)
                        if (e.level.isWalkable(x + dx, y + dy)) {
                            edge = true;
                            break;
                        }
                if (edge) {
                    g.fillStyle = seen ? '#4a5260' : '#2b3038';
                    g.fillRect(X, Y, px, px);
                }
                continue;
            }
            g.fillStyle = seen ? '#2a3039' : '#171b21';
            g.fillRect(X, Y, px, px);
            if (tile === LOCKED) {
                // A Locked Door: a red bar with a keyhole.
                g.fillStyle = '#c0392b';
                const across = e.level.isWalkable(x - 1, y) || e.level.isWalkable(x + 1, y);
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
                const across = e.level.isWalkable(x - 1, y) || e.level.isWalkable(x + 1, y);
                if (across)
                    g.fillRect(X + px / 2 - 2, Y + 1, 4, px - 2);
                else
                    g.fillRect(X + 1, Y + px / 2 - 2, px - 2, 4);
            }
            else if (tile === LANDING) {
                glyph(g, '<', X, Y, '#8fb8ff');
            }
            else if (tile === SHAFT) {
                g.fillStyle = '#000';
                g.fillRect(X + 1, Y + 1, px - 2, px - 2);
                glyph(g, '>', X, Y, '#ffcf5a');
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
        }
    // Special rooms: a faint outline (vaults gold, shrines violet, turret rooms red).
    for (const room of e.level.rooms) {
        g.strokeStyle = room.kind === 'vault' ? 'rgba(255, 211, 77, 0.35)' : room.kind === 'shrine' ? 'rgba(180, 140, 255, 0.35)' : 'rgba(229, 72, 77, 0.35)';
        g.lineWidth = 1;
        g.strokeRect(room.x1 * px + 0.5, room.y1 * px + 0.5, (room.x2 - room.x1 + 1) * px - 1, (room.y2 - room.y1 + 1) * px - 1);
    }
    // Traps: dim where the robot doesn't know of them, bright once found; a sprung one is crossed out.
    for (const t of e.level.traps) {
        const known = e.knownTraps.has(e.trapKey(t.x, t.y));
        const X = t.x * px, Y = t.y * px;
        g.globalAlpha = t.sprung ? 0.5 : known ? 1 : 0.3;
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
    // Loot: what's really there. Faded where the robot hasn't seen it.
    for (let x = 0; x < n; x++)
        for (let y = 0; y < n; y++) {
            const items = e.level.items[x][y];
            if (items.length === 0)
                continue;
            const seen = e.itemMap[x][y].length > 0;
            const treasure = items.some(i => i.isTreasure);
            g.globalAlpha = seen ? 1 : 0.35;
            const cx = x * px + px / 2, cy = y * px + px / 2;
            if (treasure) {
                g.fillStyle = '#ffd34d';
                g.beginPath();
                g.moveTo(cx, cy - 5);
                g.lineTo(cx + 5, cy);
                g.lineTo(cx, cy + 5);
                g.lineTo(cx - 5, cy);
                g.closePath();
                g.fill();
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
            g.globalAlpha = 1;
        }
    // Noises: rings that fade (the robot's in its colour, monsters' in grey).
    for (const noise of e.noises) {
        const age = e.time - noise.time;
        if (age < 0 || age > NOISE_TICKS)
            continue;
        g.globalAlpha = 0.5 * (1 - age / NOISE_TICKS);
        g.strokeStyle = noise.source < 0 ? colour : '#c8c8c8';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(noise.x * px + px / 2, noise.y * px + px / 2, Math.max(2, noise.loudness * px * Math.min(1, age / 8 + 0.2)), 0, Math.PI * 2);
        g.stroke();
    }
    g.globalAlpha = 1;
    // Monsters, as they really are: dim ones the robot doesn't know about
    // (or hasn't seen for a while).
    for (const m of e.monsters) {
        if (!m.alive)
            continue;
        const look = monsterLook(m.kind.name);
        const info = e.knownMonsters.get(m.id);
        const known = !!info && e.gameTime - info.lastSeen <= 60;
        const X = m.pos.x * px, Y = m.pos.y * px;
        g.globalAlpha = known ? 1 : 0.4;
        g.fillStyle = look.colour;
        g.fillRect(X + 1, Y + 1, px - 2, px - 2);
        glyph(g, look.letter, X, Y, '#111');
        if (m.stats.armor < m.maxArmor) {
            g.fillStyle = '#000';
            g.fillRect(X + 1, Y + px - 3, px - 2, 2);
            g.fillStyle = '#ff6b6b';
            g.fillRect(X + 1, Y + px - 3, (px - 2) * Math.max(0, m.stats.armor) / m.maxArmor, 2);
        }
        g.globalAlpha = 1;
    }
    // Shots.
    for (const shot of e.shots) {
        const age = e.time - shot.time;
        if (age < 0 || age > SHOT_TICKS)
            continue;
        g.globalAlpha = 1 - age / SHOT_TICKS;
        g.strokeStyle = shot.byRobot ? colour : '#ff5a5a';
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
    // The robot.
    const rx = drawn.x * px + px / 2, ry = drawn.y * px + px / 2;
    g.fillStyle = e.ended ? '#555' : colour;
    g.beginPath();
    g.arc(rx, ry, px / 2 - 1, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#000';
    g.lineWidth = 1.5;
    g.stroke();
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
    const every = e.rules.stationEvery;
    for (let d = 1; d <= shown; d++) {
        const y = (d - 1) * row;
        const record = e.levels.find(l => l.depth === d);
        g.fillStyle = record ? '#2a3039' : '#15181d';
        g.fillRect(14, y + 1, width - 16, row - 2);
        if (record) {
            const explored = d === e.depth ? e.exploredShare() : record.explored;
            g.fillStyle = colour;
            g.globalAlpha = 0.55;
            g.fillRect(14, y + 1, (width - 16) * explored, row - 2);
            g.globalAlpha = 1;
        }
        if (d % every === 0) {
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
        if (d % every !== 0 && shopDepthIn(e.seed, d) === d && (record || d === e.nextShop)) {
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
