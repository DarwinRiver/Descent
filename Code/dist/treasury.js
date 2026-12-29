"use strict";
/**
 * The Treasury: every kind of item the player's robots have spotted, picked up
 * or bought, kept in this browser like the Bestiary (treasury.html). Each entry
 * shows the item's picture, what it's worth, its bulk, where it's found and what
 * it does. Entries found since the page was last opened are marked New.
 */
const TREASURY_STORE = 'descent.treasury';
const TREASURY_READ_STORE = 'descent.treasuryRead'; // the items known when the page was last opened
function foundItems() {
    const found = readSet(TREASURY_STORE);
    found.add('Scanner'); // every robot starts with one
    return found;
}
/** Remembers the kinds of item a robot came across. */
function noteFound(names) {
    const found = readSet(TREASURY_STORE);
    for (const n of names)
        found.add(n);
    writeSet(TREASURY_STORE, found);
}
/** What each item does (the numbers come from the rules, so they stay true). */
function itemText(name) {
    const r = DescentRules;
    const texts = {
        // Treasure
        'Ancient Coin': 'A coin from before the dungeon was sealed. Small and light: worth picking up on the way past.',
        'Pearl Necklace': 'A string of pearls, still bright.',
        'Ruby': 'A deep red gem. Light for what it is worth.',
        'Meteorite Shard': 'A heavy lump of star-iron. Worth a fair amount, but it weighs a robot down.',
        'Crystal Skull': 'A skull carved from clear crystal.',
        'Jeweled Crown': 'A crown set with stones, from whoever ruled the Upper Workings.',
        'Golden Statue': 'Solid gold, and very heavy: carrying it slows a robot a lot. Bank it at a Station, or sell it at a Shop, as soon as you can.',
        'Ancient AI Core': 'The mind of an old machine. Valuable and small: one of the best finds for its bulk.',
        'Dragon Egg': 'The most valuable common treasure, and the heaviest. Something laid it...',
        'Drowned Ledger': 'An account book from the Flooded Vaults, waterlogged but readable.',
        'Sunken Bullion': 'Gold bars from the Flooded Vaults. Heavy.',
        'Forge Seal': 'A bronze seal from the Foundry. Small and valuable.',
        'Molten Heart': 'A core of the Foundry, still warm. Valuable but very heavy.',
        'Memory Crystal': 'A crystal full of data from the Data Crypts. One of the best finds for its bulk.',
        'Sealed Archive': 'A whole vault of records from the Data Crypts. The most valuable treasure, and the heaviest.',
        // Salvage
        'Scrap': 'What is left of a destroyed monster. Not worth much, but it sells.',
        'Warden Core': `The heart of a Warden, dropped when it is destroyed: worth ${r.wardenCoreWorth} times the band it guarded.`,
        // Weapons
        'Blaster': 'A thermal pistol: the first weapon most robots find. Medium range and cheap to fire.',
        'Railgun': 'A kinetic rifle with the longest range. Each shot costs more energy.',
        'Ion Gun': 'An EM pistol. Weak and short-ranged, but the cheapest to fire, and EM slows what it hits.',
        'Arc Welder': 'A thermal cutter: hits hard, but only two tiles away.',
        'Pulse Cannon': 'Kinetic and EM at once. Strong, heavy and hungry for energy.',
        'Plasma Lance': 'The strongest thermal weapon, with a long reach.',
        // Shields
        'Thermal Shield': 'Takes some of the damage of each thermal (heat) hit.',
        'Kinetic Shield': 'Takes some of the damage of each kinetic (impact) hit.',
        'EM Shield': 'Takes some of the damage of each EM hit.',
        // Armor
        'Armor': 'Plates that absorb damage until they wear through. A Repair Kit or a Station mends them.',
        'Heavy Plating': 'Much more armor, but much more bulk.',
        'Reactive Armor': `Armor that halves the first hit it takes every ${r.reactiveEvery} ticks.`,
        'Insulated Hull': `Shrugs off Shock Plates, and stops Water doubling EM damage (${r.waterEMFactor}× without it).`,
        // Scanners
        'Scanner': 'Lets the robot see the dungeon. Every robot starts with one; without a Scanner it can only feel the tiles next to it.',
        'Long-range Scanner': 'Sees further than the starting Scanner. Equip only one Scanner: a second adds nothing.',
        'Deep Scanner': 'The furthest-seeing Scanner.',
        // Devices
        'Sensor': 'While equipped, scanning also finds hidden traps.',
        'Capacitor': 'A bigger battery while equipped. One waits in the supply cache on Depth 5.',
        'Cargo Rack': 'Lets the robot carry more items while equipped.',
        'Servo Pack': 'Makes every action quicker while equipped.',
        'Muffler': 'Halves the noise of moving and shooting while equipped, so monsters hear less.',
        'Analyzer': 'While equipped, scanning identifies Unknown Devices and sees through Mimics.',
        'Battery Cell': `Use it to add ${r.batteryCharge} energy (up to a full battery). Shops sell them for ${r.cellMarkup}× their worth.`,
        'Repair Kit': `Use it to mend ${r.repairKitArmor} armor on the most worn piece.`,
        'Keycard': 'Use it next to a Locked Door to open the vault behind it.',
        'Mine': `Use it to lay a Mine where the robot stands: a monster that steps on it takes ${r.mineDamage} damage.`,
        'Decoy': `Throw it up to ${r.decoyRange} tiles away: it makes a racket that draws monsters to it.`,
        'Sonar': 'Use it to learn where every monster on the level is.',
        'EMP Charge': `Use it to hit every monster within ${r.empRange} tiles with ${r.empDamage} EM damage and stun them for ${r.empStun} ticks.`,
        'Cargo Beacon': 'Use it to send everything the robot carries (but has not equipped) straight up to the vault, wherever it is.',
        'Grapple': `Use it again and again to jump to a tile up to ${r.grappleRange} away, over gaps and past monsters (${r.grappleEnergy} extra energy a jump).`,
        'Unknown Device': `A device nobody has identified, found from Depth ${r.unknownFrom}. An Analyzer tells what it is; about 1 in 6 is faulty.`,
    };
    return texts[name] || '';
}
/** An item's effect on the robot, worked out from the item itself. */
function itemEffect(kind) {
    if (!kind.set)
        return '';
    const s = new Stats(), base = new Stats();
    kind.set(s);
    const elements = ['kinetic', 'thermal', 'EM'];
    const parts = [];
    const attack = s.attack.map((n, i) => n ? `${elements[i]} ${n}` : '').filter(Boolean);
    if (attack.length)
        parts.push(`Attack ${attack.join(' + ')}, range ${s.range}, ${s.shotEnergy} energy a shot`);
    const shield = s.shield.map((n, i) => n ? `${elements[i]} ${n}` : '').filter(Boolean);
    if (shield.length)
        parts.push(`Shield ${shield.join(', ')}`);
    if (s.maxArmor !== base.maxArmor)
        parts.push(`Armor ${s.maxArmor}`);
    if (s.scanRange !== base.scanRange)
        parts.push(`Sees ${s.scanRange} tiles`);
    if (s.maxEnergy !== base.maxEnergy)
        parts.push(`+${s.maxEnergy} battery`);
    if (s.maxCarry !== base.maxCarry)
        parts.push(`Carry ${s.maxCarry} more`);
    if (s.speed !== base.speed)
        parts.push(`Actions ${-s.speed} ticks quicker`);
    return parts.join(' · ');
}
function itemGroup(kind) {
    const n = kind.name;
    if (n === 'Scrap' || n === 'Warden Core')
        return 'Salvage';
    if (kind.treasure)
        return 'Treasure';
    if (kind.device || n === UNKNOWN_DEVICE)
        return 'Devices';
    if (/Scanner/.test(n))
        return 'Scanners';
    if (/Shield/.test(n))
        return 'Shields';
    const s = new Stats();
    kind.set?.(s);
    if (s.attack.some(a => a > 0))
        return 'Weapons';
    return 'Armor';
}
/** The first depth an item is found at (for sorting). */
function itemFrom(kind) {
    if (kind.name === 'Warden Core')
        return 20;
    if (kind.band)
        return 11 + 5 * kind.band;
    return kind.from || 1;
}
function itemWhere(kind) {
    if (kind.name === 'Scrap')
        return 'dropped by monsters';
    if (kind.name === 'Warden Core')
        return 'dropped by Wardens';
    if (kind.name === UNKNOWN_DEVICE)
        return `from Depth ${DescentRules.unknownFrom}`;
    if (kind.band)
        return `in ${['', 'the Upper Workings', 'the Flooded Vaults', 'the Foundry', 'the Data Crypts'][kind.band]} (Depths ${11 + 5 * kind.band}–${15 + 5 * kind.band}) and The Deep`;
    return kind.from && kind.from > 1 ? `from Depth ${kind.from}` : 'from Depth 1';
}
function itemSpriteHTML(name) {
    const at = SPRITE_INDEX['item-' + name];
    return at ? `<i class="spr item-spr" style="background-position:-${2 * at[0]}px -${2 * at[1]}px"></i>` : '<span class="beast-glyph" style="background:#444">?</span>';
}
function renderTreasury(box) {
    const found = foundItems();
    const read = readSet(TREASURY_READ_STORE);
    const firstVisit = (() => { try {
        return localStorage.getItem(TREASURY_READ_STORE) === null;
    }
    catch (e) {
        return true;
    } })();
    const kinds = [...ALL_KINDS, { name: UNKNOWN_DEVICE, worth: 0, bulk: 1, device: true, from: DescentRules.unknownFrom }];
    const groups = ['Treasure', 'Weapons', 'Shields', 'Armor', 'Scanners', 'Devices', 'Salvage'];
    const total = kinds.reduce((sum, k) => sum + (found.has(k.name) ? 1 : 0), 0);
    box.innerHTML = `<p class="muted">${total} of ${kinds.length} found. An item's entry appears once one of your robots has spotted it, picked it up or bought it. Worth is the base: an item found on Depth <i>d</i> is worth (1 + ${DescentRules.depthWorthBonus} × <i>d</i>) times as much.</p>` +
        groups.map(group => {
            const list = kinds.filter(k => itemGroup(k) === group).sort((a, b) => itemFrom(a) - itemFrom(b) || a.worth - b.worth);
            const have = list.filter(k => found.has(k.name)).length;
            return `<h3 class="treasury-group">${group} <span class="muted">${have} of ${list.length}</span></h3>` + list.map(k => {
                if (!found.has(k.name))
                    return `<div class="beast unknown"><span class="beast-glyph" style="background:#333">?</span> <strong>Not found yet</strong> <span class="muted">(${itemWhere(k)})</span></div>`;
                const fresh = !firstVisit && !read.has(k.name);
                const worth = k.name === 'Warden Core' ? `${DescentRules.wardenCoreWorth} × the band` : k.name === UNKNOWN_DEVICE ? 'unknown' : String(k.worth);
                const effect = itemEffect(k);
                const use = k.use === 'consumable' ? 'Used up when used' : k.use === 'active' ? 'Used again and again' : k.device || (!k.treasure && k.set) ? 'Equip it' : '';
                return `<div class="beast item">${itemSpriteHTML(k.name)} <strong>${escapeHTML(k.name)}</strong>${fresh ? ' <span class="new-tag">New</span>' : ''}
                    <span class="muted">${itemWhere(k)}</span>
                    <p>${escapeHTML(itemText(k.name))}</p>
                    <table class="beast-stats"><tr><td>Worth ${worth}</td><td>Bulk ${k.bulk}</td>${effect ? `<td>${escapeHTML(effect)}</td>` : ''}${use ? `<td>${use}</td>` : ''}</tr></table></div>`;
            }).join('');
        }).join('');
}
/** The Treasury page has been opened: what's there now isn't new any more. */
function noteTreasuryRead() { writeSet(TREASURY_READ_STORE, foundItems()); }
/** Puts a dot on the header's Treasury link while it has items the player hasn't seen there. */
function markNewTreasury() {
    const link = document.querySelector('.topbar nav a[href="treasury.html"]');
    if (!link)
        return;
    let fresh = false;
    try {
        const read = readSet(TREASURY_READ_STORE);
        fresh = localStorage.getItem(TREASURY_READ_STORE) !== null && [...foundItems()].some(n => !read.has(n));
    }
    catch (e) { /* storage may be off */ }
    link.classList.toggle('has-new', fresh);
    link.setAttribute('title', fresh ? 'New items found' : 'Treasury');
}
