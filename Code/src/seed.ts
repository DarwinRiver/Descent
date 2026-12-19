/**
 * Seeds. A seed is any text (a word, a phrase or a number). The same seed
 * always makes the same dungeon. Each level is made from the seed and its
 * depth alone, so it doesn't depend on what the robot did before.
 */

/** Turns seed text into a 32-bit number (FNV-1a, then mixed). */
function hashSeed(text: string): number {
    let h = 0x811c9dc5;
    const s = String(text).trim().toLowerCase();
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

const SEED_WORDS_A = ['ember', 'iron', 'hollow', 'silent', 'copper', 'sunken', 'molten', 'broken', 'deep', 'pale',
    'rusted', 'crystal', 'shadow', 'amber', 'frozen', 'hidden', 'ancient', 'twisted', 'glowing', 'lost'];
const SEED_WORDS_B = ['falls', 'vault', 'mine', 'forge', 'crypt', 'well', 'gate', 'spire', 'pit', 'hall',
    'tunnel', 'shaft', 'cavern', 'warren', 'reach', 'hold', 'depths', 'works', 'core', 'maze'];

/** A new random seed, easy to read out and type: such as "ember-falls-417". */
function randomSeedText(random: () => number = Math.random): string {
    const a = SEED_WORDS_A[Math.floor(random() * SEED_WORDS_A.length)];
    const b = SEED_WORDS_B[Math.floor(random() * SEED_WORDS_B.length)];
    return `${a}-${b}-${100 + Math.floor(random() * 900)}`;
}

/** A short hash of a program's text, to tell versions apart. */
function codeHash(code: string): number {
    return hashSeed(code.replace(/\s+/g, ' '));
}
