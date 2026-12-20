/**
 * Seeds. A seed is any text (a word, a phrase or a number): the dungeon's
 * name in the workshop. The same seed always makes the same dungeon, and the
 * same robot in it always does the same: levels, monsters and the robot's own
 * Math.random all come from it. Each level is made from the seed and its
 * depth alone, so it doesn't depend on what the robot did before.
 */

/** The part of a seed that counts: letters and digits, in lower case ("Ember Falls!" is "emberfalls"). */
function seedKey(text: string): string {
    return String(text).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
}

/** Turns seed text into a 32-bit number (FNV-1a, then mixed). Case, spaces and punctuation don't matter. */
function hashSeed(text: string): number {
    let h = 0x811c9dc5;
    const s = seedKey(text);
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return mix32(h);
}

function mix32(h: number): number {
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d) >>> 0;
    h ^= h >>> 15; h = Math.imul(h, 0x846ca68b) >>> 0;
    h ^= h >>> 16;
    return h >>> 0;
}

/** The seed for one level (and one attempt at making it). */
function levelSeed(seed: number, depth: number, attempt: number = 0): number {
    return mix32((seed ^ Math.imul(depth + 1, 0x9e3779b1) ^ Math.imul(attempt + 1, 0x85ebca77)) >>> 0) || 1;
}

// Dungeon names: an adjective, a thing and a place, such as "Sunken Copper Crypt".
const SEED_WORDS_A = ['Silent', 'Sunken', 'Molten', 'Broken', 'Hollow', 'Rusted', 'Frozen', 'Hidden', 'Ancient', 'Twisted',
    'Glowing', 'Lost', 'Crooked', 'Whispering', 'Shattered', 'Forgotten', 'Burning', 'Drowned', 'Endless', 'Haunted',
    'Gilded', 'Smoking', 'Restless', 'Crumbling', 'Humming', 'Echoing', 'Bitter', 'Silver', 'Black', 'Grinning'];
const SEED_WORDS_B = ['Copper', 'Iron', 'Ember', 'Crystal', 'Shadow', 'Amber', 'Clockwork', 'Granite', 'Cobalt', 'Bone',
    'Lantern', 'Gear', 'Spider', 'Dragon', 'Moth', 'Raven', 'Serpent', 'Engine', 'Mirror', 'Thunder',
    'Salt', 'Ash', 'Velvet', 'Quartz', 'Ghost', 'Beetle', 'Owl', 'Wolf', 'Signal', 'Static'];
const SEED_WORDS_C = ['Crypt', 'Forge', 'Mine', 'Vault', 'Halls', 'Warren', 'Spire', 'Depths', 'Works', 'Maze',
    'Caverns', 'Pits', 'Tunnels', 'Hold', 'Keep', 'Labyrinth', 'Catacombs', 'Foundry', 'Mines', 'Abyss',
    'Sewers', 'Grotto', 'Archive', 'Barrows', 'Shafts', 'Reach', 'Undercroft', 'Workings', 'Galleries', 'Hollows'];

/** A new random dungeon name, easy to say and remember: such as "Sunken Copper Crypt" (27,000 of them). */
function randomSeedText(random: () => number = Math.random): string {
    const pick = (words: string[]) => words[Math.floor(random() * words.length)];
    return `${pick(SEED_WORDS_A)} ${pick(SEED_WORDS_B)} ${pick(SEED_WORDS_C)}`;
}

/** A short hash of a program's text, to tell versions apart. */
function codeHash(code: string): number {
    return hashSeed(code.replace(/\s+/g, ' '));
}
