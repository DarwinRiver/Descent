/**
 * The Tutorials and the Bestiary: what the player's robots have learned and
 * met, kept in this browser. Each has its own page (tutorials.html,
 * bestiary.html); the arena adds to them as robots go deeper.
 *
 * A tutorial unlocks once one of the player's robots has reached its depth.
 * (In the engine a tutorial is still a "scroll": scrolls.ts.)
 */

const BESTIARY_STORE = 'descent.bestiary';
const DEEPEST_STORE = 'descent.deepest';
const TUTORIALS_SHOWN_STORE = 'descent.scrolls';          // scrolls found before tutorials unlocked by depth
const TUTORIAL_LANGUAGE_STORE = 'descent.scrollLanguage';
const TUTORIALS_READ_STORE = 'descent.tutorialsRead';     // how many tutorials were unlocked when the page was last opened

function escapeHTML(text: string): string {
    return text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function readSet(key: string): Set<string> {
    try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch (e) { return new Set(); }
}
function writeSet(key: string, set: Set<string>) {
    try { localStorage.setItem(key, JSON.stringify([...set])); } catch (e) { /* storage may be off */ }
}

// ---------------------------------------------------------------- bestiary

function metKinds(): Set<string> { return readSet(BESTIARY_STORE); }

/** Remembers the kinds of monster a robot met. */
function noteMet(kinds: Iterable<string>) {
    const met = metKinds();
    for (const k of kinds) met.add(k);
    writeSet(BESTIARY_STORE, met);
}

function renderBestiary(box: HTMLElement) {
    // Met, or close: a robot that has reached the level above a monster's first depth can read up on it first.
    const seen = metKinds(), deepest = deepestDepth();
    const met = { has: (name: string) => seen.has(name) || MONSTER_KINDS.some(k => k.name === name && deepest >= k.depthMin - 1) };
    if (MONSTER_KINDS.length === 0) { box.innerHTML = '<p class="muted">Loading the monsters…</p>'; return; }
    const elements = ['kinetic', 'thermal', 'EM'];
    const sums = (v: number[]) => v.map((n, i) => n ? `${elements[i]} ${n}` : '').filter(Boolean).join(', ') || 'none';
    const known = MONSTER_KINDS.filter(k => met.has(k.name));
    const depths = (k: MonsterKind) => k.warden ? `Warden of Depth ${k.depthMin}` : Number.isFinite(k.depthMax) ? `Depths ${k.depthMin}–${k.depthMax} (and The Deep)` : `from Depth ${k.depthMin}`;
    const extras = (k: MonsterKind) => [
        k.drain ? `<td>Drains ${k.drain} energy a hit</td>` : '',
        k.immune.length ? `<td>Immune to ${k.immune.map(e => elements[e]).join(' and ')}</td>` : '',
        k.cloaked ? '<td>Cloaked</td>' : '',
        k.disguise ? `<td>Looks like ${escapeHTML(k.disguise)}</td>` : '',
        k.where === 'nest' ? '<td>Only in nests</td>' : '',
    ].join('');
    const order = [...MONSTER_KINDS].sort((a, b) => a.depthMin - b.depthMin);
    box.innerHTML = `<p class="muted">${known.length} of ${MONSTER_KINDS.length} known. A monster's entry and its code appear once one of your robots has met it, or has reached the level above where it first lives.</p>` +
        order.map(k => {
            const look = monsterLook(k.name);
            if (!met.has(k.name)) return `<div class="beast unknown"><span class="beast-glyph" style="background:#444">?</span> <strong>Not known yet</strong> <span class="muted">(${depths(k)})</span></div>`;
            return `<div class="beast"><span class="beast-glyph" style="background:${look.colour}">${escapeHTML(look.letter)}</span> <strong>${escapeHTML(k.name)}</strong>
                <span class="muted">${depths(k)}${k.pack[1] > 1 ? ` · packs of ${k.pack[0]}–${k.pack[1]}` : ''}</span>
                <p>${escapeHTML(k.description)}</p>
                <table class="beast-stats"><tr><td>Armor ${k.armor}</td><td>Attack ${escapeHTML(sums(k.attack))}${k.range ? `, range ${k.range}` : ''}</td><td>Shield ${escapeHTML(sums(k.shield))}</td>
                <td>Speed ${k.bulk} ticks${k.stationary ? ' (never moves)' : ''}</td><td>Sight ${k.sight}, hearing ${k.hearing}</td><td>Drops ${escapeHTML(k.loot.join(', ').replace(/\bitem\b/g, 'an item').replace(/\bdevice\b/, 'a rare device') || 'nothing')}</td>${extras(k)}</tr></table>
                <p class="muted">Stronger by ${Math.round(100 * DescentRules.monsterScalePerLevel)}% for each level below Depth ${k.depthMin}.</p>
                <details><summary>Its code</summary><pre class="code-view">${CodeEditor.highlight(k.source)}</pre></details></div>`;
        }).join('');
}

// --------------------------------------------------------------- tutorials

/** The deepest level any of the player's robots has reached in this browser. */
function deepestDepth(): number {
    let deepest = 0;
    try { deepest = Number(localStorage.getItem(DEEPEST_STORE)) || 0; } catch (e) { /* storage may be off */ }
    // Players from before tutorials unlocked by depth: what their found scrolls show.
    for (const id of shownTutorials()) {
        const s = SCROLLS.find(t => t.id === id);
        if (s) deepest = Math.max(deepest, s.depth);
    }
    return Math.max(1, deepest);
}

function noteDepth(depth: number) {
    if (depth <= deepestDepth()) return;
    try { localStorage.setItem(DEEPEST_STORE, String(depth)); } catch (e) { /* storage may be off */ }
}

function shownTutorials(): Set<string> { return readSet(TUTORIALS_SHOWN_STORE); }

function tutorialLanguageIsPython(): boolean {
    try { return localStorage.getItem(TUTORIAL_LANGUAGE_STORE) !== 'js'; } catch (e) { return true; }
}

/** A tutorial, ready to read, with its code in one language. */
function tutorialHTML(s: Scroll, python: boolean): string {
    const say = (text: string) => escapeHTML(python ? pythonize(text) : text);
    const label = s.kind === 'warden' ? 'Warden briefing' : s.kind === 'supplies' ? 'Supplies' : 'New challenge';
    const code = (t: ScrollTechnique) => python ? CodeEditor.highlightPython(t.py) : CodeEditor.highlight(t.js);
    return `<div class="scroll-head"><span class="scroll-depth">Depth ${s.depth}</span> <span class="muted">${label}</span></div>
        <h3>${escapeHTML(s.title)}</h3>
        <div class="scroll-arrives">${s.arrives.map(a => `<span>${escapeHTML(a)}</span>`).join('')}</div>
        <p>${say(s.intro)}</p>
        ${s.techniques.map(t => `<div class="scroll-technique"><strong>${say(t.name)}</strong> <span>${say(t.text)}</span>
            <pre class="code-view">${code(t)}</pre></div>`).join('')}
        <p class="scroll-try"><strong>Try this:</strong> ${say(s.tryThis)}</p>
        ${s.lesson ? `<p class="muted">See it in full: ${escapeHTML(s.lesson)} in the samples.</p>` : ''}`;
}

function renderTutorials(box: HTMLElement) {
    const deepest = deepestDepth();
    const python = tutorialLanguageIsPython();
    const list = [...SCROLLS].sort((a, b) => a.depth - b.depth);
    const open = list.filter(s => s.depth <= deepest).length;
    box.innerHTML = `<div class="row">Code in <button class="tutorial-lang${python ? ' on' : ''}" data-lang="py">Python</button><button class="tutorial-lang${python ? '' : ' on'}" data-lang="js">JavaScript</button>
        <span class="muted">${open} of ${list.length} unlocked · deepest so far: Depth ${deepest}</span></div>` +
        list.map(s => {
            const tag = s.kind === 'warden' ? 'Briefing' : s.kind === 'supplies' ? 'Supplies' : 'Challenge';
            if (s.depth > deepest) return `<div class="scroll-entry locked"><span class="scroll-depth">Depth ${s.depth}</span> ${tag} <span class="muted">· reach Depth ${s.depth} to unlock</span></div>`;
            return `<details class="scroll-entry"><summary><span class="scroll-depth">Depth ${s.depth}</span> ${tag}: <strong>${escapeHTML(s.title)}</strong></summary><div class="scroll">${tutorialHTML(s, python)}</div></details>`;
        }).join('');
    box.querySelectorAll('.tutorial-lang').forEach(b => b.addEventListener('click', () => {
        try { localStorage.setItem(TUTORIAL_LANGUAGE_STORE, (b as HTMLElement).dataset.lang!); } catch (e) { /* storage may be off */ }
        renderTutorials(box);
    }));
}

/** How many tutorials the player's robots have unlocked. */
function unlockedTutorials(): number {
    const deepest = deepestDepth();
    return SCROLLS.filter(s => s.depth <= deepest).length;
}

/** Puts a dot on the header's Tutorials link while there are tutorials the player hasn't opened the page to see. */
function markNewTutorials() {
    const link = document.querySelector('.topbar nav a[href="tutorials.html"]');
    if (!link) return;
    let read = 0;
    try { read = Number(localStorage.getItem(TUTORIALS_READ_STORE)) || 0; } catch (e) { /* storage may be off */ }
    const fresh = unlockedTutorials() > read;
    link.classList.toggle('has-new', fresh);
    link.setAttribute('title', fresh ? 'New tutorials unlocked' : 'Tutorials');
}

/** The Tutorials page has been opened: nothing is new any more. */
function noteTutorialsRead() {
    try { localStorage.setItem(TUTORIALS_READ_STORE, String(unlockedTutorials())); } catch (e) { /* storage may be off */ }
}
