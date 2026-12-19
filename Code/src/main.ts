/**
 * The workshop (robots and the seed) and the arena, where the robots go down
 * the dungeon: one alone, or up to four together in the same dungeon.
 */

interface SampleRobot { file: string, label: string, group: string }
const LESSONS = [
    ['lesson0-first-steps', 'Lesson 0: First steps'],
    ['lesson1-recharger', 'Lesson 1: Recharger'],
    ['lesson2-collector', 'Lesson 2: Collector'],
    ['lesson3-banker', 'Lesson 3: Banker'],
    ['lesson4-budgeter', 'Lesson 4: Budgeter'],
    ['lesson5-survivor', 'Lesson 5: Survivor'],
    ['lesson6-quartermaster', 'Lesson 6: Quartermaster'],
    ['lesson7-trader', 'Lesson 7: Trader'],
    ['lesson8-warden-breaker', 'Lesson 8: Warden-breaker'],
];
const SAMPLES: SampleRobot[] = [
    ...['js', 'py'].flatMap(ext => [
        { file: `Samples/delver.${ext}`, label: 'Delver (explores while it can afford to)', group: ext },
        { file: `Samples/diver.${ext}`, label: 'Diver (goes for depth)', group: ext },
        { file: `Samples/sneak.${ext}`, label: 'Sneak (avoids fights)', group: ext },
        { file: `Samples/brawler.${ext}`, label: 'Brawler (hunts monsters)', group: ext },
        { file: `Samples/first-steps.${ext}`, label: 'First steps (the simplest robot)', group: ext },
    ]),
    ...['py', 'js'].flatMap(ext => LESSONS.map(([file, label]) => ({ file: `Samples/lessons/${file}.${ext}`, label, group: `lessons-${ext}` }))),
];
const SAMPLE_GROUPS: [string, string][] = [['js', 'Samples (JavaScript)'], ['py', 'Samples (Python)'], ['lessons-py', 'Lessons (Python)'], ['lessons-js', 'Lessons (JavaScript)']];

function sampleOptions(): string {
    return SAMPLE_GROUPS.map(([group, title]) => `<optgroup label="${title}">${SAMPLES.filter(s => s.group === group)
        .map(s => `<option value="${s.file}">${s.label}</option>`).join('')}</optgroup>`).join('');
}

const MAX_ROBOTS = 4;
const TICKS_PER_SECOND = 60;     // at 1×

// The speed slider is logarithmic: its value v gives 10^(v/100)×, from 0.05× to 200×;
// at the far right it's Max (as fast as the computer can go).
const SPEED_STORE = 'descent.speed';
const SPEED_MAX_FROM = 235;
function speedSetting(): number | 'max' {
    const v = Number(($('speed') as HTMLInputElement).value);
    return v >= SPEED_MAX_FROM ? 'max' : Math.pow(10, v / 100);
}
function speedText(speed: number | 'max'): string {
    if (speed === 'max') return 'Max';
    return speed < 10 ? `${parseFloat(speed.toPrecision(2))}×` : `${Math.round(speed)}×`;
}
function showSpeed() {
    const speed = speedSetting();
    let text = speedText(speed);
    // At slow speeds, say how long one robot step (11 ticks) takes on screen.
    if (speed !== 'max' && speed < 1) text += ` · a step every ~${(11 / (TICKS_PER_SECOND * speed)).toFixed(1)} s`;
    $('speed-label').textContent = text;
    try { localStorage.setItem(SPEED_STORE, ($('speed') as HTMLInputElement).value); } catch (e) { /* storage may be off */ }
}
/** Moves the slider by `steps` (30 is about twice as fast or slow). */
function nudgeSpeed(steps: number) {
    const box = $('speed') as HTMLInputElement;
    box.value = String(Math.max(Number(box.min), Math.min(Number(box.max), Number(box.value) + steps)));
    showSpeed();
}
const STORE = 'descent.robots';

interface Slot { code: string, error: string }

const $ = (id: string) => document.getElementById(id)!;
let slots: Slot[] = [];

// ------------------------------------------------------------- the workshop

function saveSlots() {
    try { localStorage.setItem(STORE, JSON.stringify(slots.map(s => s.code))); } catch (e) { /* storage may be off */ }
}

async function fetchSample(file: string): Promise<string> {
    const response = await fetch(file);
    if (!response.ok) throw new Error(`couldn't load ${file}`);
    return response.text();
}

function robotName(code: string, index: number): string {
    return programField(code, 'name').slice(0, 30) || `Robot ${index + 1}`;
}

function robotColour(code: string, index: number): string {
    const named = programField(code, 'colour').toLowerCase();
    return COLOURS[named] || COLOURS[DEFAULT_COLOURS[index % DEFAULT_COLOURS.length]];
}

function renderSlots() {
    const box = $('slots');
    box.innerHTML = '';
    slots.forEach((slot, i) => {
        const div = document.createElement('div');
        div.className = 'slot';
        div.style.setProperty('--slot-colour', robotColour(slot.code, i));
        div.innerHTML = `
            <div class="slot-head">
                <span class="slot-name"></span>
                <span class="language"></span>
                <select class="sample"><option value="">Load sample…</option>${sampleOptions()}</select>
                <label class="button" title="Load a robot from a robot card image">Load card<input type="file" accept=".png,.jpg,.jpeg,.webp,image/*" hidden></label>
                <button class="card" title="Download this robot as a card image, with its code stored in the card's code strip">Save card</button>
            </div>
            <textarea aria-label="Robot code" placeholder="An empty robot stays in the workshop"></textarea>
            <div class="error"></div>`;
        const name = div.querySelector('.slot-name') as HTMLElement;
        const text = div.querySelector('textarea') as HTMLTextAreaElement;
        const error = div.querySelector('.error') as HTMLElement;
        const language = div.querySelector('.language') as HTMLElement;
        const showLanguage = () => { language.textContent = slot.code.trim() ? (isPython(slot.code) ? 'Python' : 'JavaScript') : ''; };
        showLanguage();
        name.textContent = robotName(slot.code, i);
        text.value = slot.code;
        error.textContent = slot.error;
        div.insertBefore(CodeEditor.attach(text), error);   // attach() moves the textarea into the editor
        text.addEventListener('input', () => {
            slot.code = text.value; slot.error = ''; error.textContent = '';
            name.textContent = robotName(slot.code, i);
            showLanguage();
            div.style.setProperty('--slot-colour', robotColour(slot.code, i));
            saveSlots();
        });
        (div.querySelector('.sample') as HTMLSelectElement).addEventListener('change', async (event) => {
            const file = (event.target as HTMLSelectElement).value;
            if (!file) return;
            try { slot.code = await fetchSample(file); slot.error = ''; }
            catch (e) { slot.error = `${(e as Error).message} (open the game from its web site, or a local web server, not from a file)`; }
            saveSlots(); renderSlots();
        });
        (div.querySelector('input[type=file]') as HTMLInputElement).addEventListener('change', async (event) => {
            const file = (event.target as HTMLInputElement).files?.[0];
            if (!file) return;
            (event.target as HTMLInputElement).value = '';
            const loaded = await loadCard(file);
            if (loaded.ok) { slot.code = loaded.code; slot.error = ''; }
            else slot.error = loaded.reason;
            saveSlots(); renderSlots();
        });
        (div.querySelector('.card') as HTMLButtonElement).addEventListener('click', async () => {
            try { await saveCard(slot.code, i); slot.error = ''; }
            catch (e) { slot.error = (e as Error).message; }
            error.textContent = slot.error;
        });
        box.appendChild(div);
    });
    ($('add-robot') as HTMLButtonElement).disabled = slots.length >= MAX_ROBOTS;
}

async function addRobot() {
    if (slots.length >= MAX_ROBOTS) return;
    // A new slot starts with a sample the others don't use yet.
    const used = new Set(slots.map(s => programField(s.code, 'name')));
    let code = '';
    for (const sample of SAMPLES) {
        try { const c = await fetchSample(sample.file); if (!used.has(programField(c, 'name'))) { code = c; break; } if (!code) code = c; }
        catch (e) { break; }
    }
    slots.push({ code: code || 'function run(myData) {\n    return gearUp(myData) || fetchGear(myData) || headDown(myData);\n}\n', error: '' });
    saveSlots(); renderSlots();
}

// ------------------------------------------------------------ robot cards
// Each robot's best expedition (by score) is remembered for its card's record
// line, keyed by its code: editing the code starts a new record.
const RECORD_STORE = 'descent.records';
function loadRecords(): { [hash: string]: Cards.Record } {
    try { return JSON.parse(localStorage.getItem(RECORD_STORE) || '{}') || {}; } catch (e) { return {}; }
}
function bestRecord(code: string): Cards.Record | null {
    return loadRecords()[String(codeHash(code))] || null;
}
function noteRecord(code: string, record: Cards.Record) {
    if (!code.trim()) return;
    const records = loadRecords(), key = String(codeHash(code));
    const old = records[key];
    if (old && (old.score > record.score || (old.score === record.score && old.depth >= record.depth))) return;
    records[key] = record;
    try { localStorage.setItem(RECORD_STORE, JSON.stringify(records)); } catch (e) { /* storage may be off */ }
}

async function saveCard(code: string, index: number) {
    if (!code.trim()) throw new Error('There is no code to put on a card.');
    const canvas = document.createElement('canvas');
    const colour = programField(code, 'colour').toLowerCase() || DEFAULT_COLOURS[index % DEFAULT_COLOURS.length];
    await Cards.draw(canvas, code, { record: bestRecord(code), colour });
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error("The card couldn't be made.");
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${robotName(code, index).replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'robot'}-card.png`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

async function loadCard(file: Blob): Promise<Cards.ReadResult> {
    let image: ImageBitmap;
    try { image = await createImageBitmap(file); }
    catch (e) { return { ok: false, reason: "This image couldn't be opened." }; }
    const result = await Cards.read(image);
    image.close();
    return result;
}

// ---------------------------------------------------------------- the arena

interface Runner {
    expedition: Expedition;
    code: string;
    colour: string;
    view: HTMLElement;
    scrollsSeen?: number;   // how many of its tutorials the arena has handled
}

let runners: Runner[] = [];
let seedText = '';
let target = 0;           // the tick the arena is playing to
let paused = false;
let busy = false;
let stopped = true;
let skipUntil: number[] | null = null;
let lastFrame = 0;

/** The arena's shared dungeon, if more than one robot is playing. */
function sharedWorld(): World | null {
    const w = runners.length ? runners[0].expedition.dungeon : null;
    return w && w.shared ? w : null;
}

/**
 * Plays every robot in the workshop. One robot has the dungeon to itself;
 * two or more go down the same dungeon together, on one clock.
 */
async function launch() {
    $('launch-error').textContent = '';
    const typed = ($('seed') as HTMLInputElement).value.trim();
    seedText = typed || randomSeedText();
    const url = new URL(location.href);
    url.searchParams.set('seed', seedText);
    for (const old of ['dungeon', 'mode', 'rivals']) url.searchParams.delete(old);
    history.replaceState(null, '', url.toString());

    const ready = slots.filter(s => s.code.trim());
    if (ready.length === 0) { $('launch-error').textContent = 'Add a robot first.'; return; }
    const world = ready.length > 1 ? new World(seedText, {}) : null;
    ($('launch') as HTMLButtonElement).disabled = true;
    $('launch-error').textContent = 'Starting…';
    try { await monstersReady; } catch (e) { $('launch-error').textContent = `${(e as Error).message} (open the game from its web site, or a local web server)`; ($('launch') as HTMLButtonElement).disabled = false; return; }
    stopAll();
    const names = new Map<string, number>();
    const loaded: Runner[] = [];
    for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (!slot.code.trim()) continue;
        try {
            const bot = await SandboxedBot.load(slot.code, hashSeed(seedText));
            let name = robotName(slot.code, i);
            const count = (names.get(name) || 0) + 1;
            names.set(name, count);
            if (count > 1) name += ` (${count})`;
            const expedition = new Expedition(name, seedText, bot, world ? { dungeon: world } : {});
            expedition.colour = robotColour(slot.code, i);
            loaded.push({ expedition, code: slot.code, colour: expedition.colour, view: document.createElement('div') });
            slot.error = '';
        } catch (e) {
            slot.error = `${robotName(slot.code, i)} can't play: ${(e as Error).message}`;
        }
    }
    renderSlots();
    ($('launch') as HTMLButtonElement).disabled = false;
    $('launch-error').textContent = '';
    if (loaded.length === 0) { $('launch-error').textContent = 'No robot could start: see the messages above.'; return; }
    startArena(loaded);
}

function startArena(list: Runner[]) {
    runners = list;
    target = 0; paused = false; stopped = false; skipUntil = null; busy = false;
    tutorialQueue = []; tutorialsShownThisRace = new Set(); closeTutorial(true);
    $('pause').textContent = 'Pause';
    $('arena-seed').textContent = seedText;
    $('results').hidden = true;
    const views = $('views');
    views.innerHTML = '';
    for (const r of runners) {
        r.view.className = 'view';
        r.view.style.setProperty('--view-colour', r.colour);
        r.view.innerHTML = `
            <h3></h3>
            <div class="status"></div>
            <div class="board"><canvas class="level" width="480" height="480"></canvas><canvas class="gauge" width="56" height="480"></canvas></div>
            <div class="energy" title="Energy. The white line is about what it needs to reach the next Station."><div class="fill"></div><div class="marker"></div></div>
            <div class="stats"></div>
            <div class="feed"></div>
            <div class="log"></div>
            <div class="recap" hidden></div>`;
        (r.view.querySelector('h3') as HTMLElement).textContent = r.expedition.name;
        views.appendChild(r.view);
    }
    $('setup').hidden = true;
    $('arena').hidden = false;
    lastFrame = performance.now();
    render();
    requestAnimationFrame(frame);
}

function stopAll() {
    stopped = true;
    for (const r of runners) r.expedition.bot.stop();
}

function frame(now: number) {
    if (stopped) return;
    requestAnimationFrame(frame);
    const dt = Math.min(100, now - lastFrame);
    lastFrame = now;
    if (busy || paused) return;
    busy = true;
    advance(dt).then(() => { busy = false; render(); });
}

async function advance(dt: number) {
    const alive = runners.filter(r => !r.expedition.ended).map(r => r.expedition);
    if (alive.length === 0) return;
    const speed = speedSetting();
    const fast = speed === 'max' || skipUntil !== null;
    const slowest = Math.min(...alive.map(e => e.time));
    if (fast) target = slowest + 3000;
    else {
        // The arena's clock follows the slider exactly; robots are played up to it.
        // While every robot is just waiting (charging on a Station, say), it skips ahead 20 times as fast.
        const idle = alive.every(e => e.lastWait.start <= target && target < e.lastWait.end);
        target += dt / 1000 * TICKS_PER_SECOND * (speed as number) * (idle ? 20 : 1);
    }
    const deadline = performance.now() + 30;
    const world = sharedWorld();
    if (world) {
        // One dungeon, one clock: the world plays every robot and monster turn in order.
        while (!world.ended && world.time < target && performance.now() < deadline) {
            await world.step();
            if (skipUntil && runners.every((r, i) => r.expedition.ended || r.expedition.depth >= skipUntil![i])) break;
        }
    } else await Promise.all(alive.map(async e => {
        while (!e.ended && e.time < target && performance.now() < deadline) {
            await e.step();
            if (skipUntil && e.depth >= skipUntil[runners.findIndex(r => r.expedition === e)]) break;
        }
    }));
    if (skipUntil && runners.every((r, i) => r.expedition.ended || r.expedition.depth >= skipUntil![i])) {
        skipUntil = null;
        target = Math.min(...runners.map(r => r.expedition.time));
    }
}

function render() {
    const showPlans = ($('show-plans') as HTMLInputElement).checked;
    const shownTick = runners.length ? Math.min(...runners.map(r => r.expedition.ended ? Infinity : r.expedition.time)) : 0;
    $('tick').textContent = Number.isFinite(shownTick) ? `Tick ${Math.round(shownTick).toLocaleString()}` : 'Finished';
    for (const r of runners) renderView(r, showPlans);
    checkTutorials();
    renderLeaderboard();
    if (runners.length && runners.every(r => r.expedition.ended) && $('results').hidden) showResults();
}

function statusOf(e: Expedition): string {
    if (e.ended) return { stranded: 'Stranded', destroyed: 'Destroyed', halted: 'Program stopped', time: 'Out of time' }[e.ended.reason];
    if (e.onStation) return 'On a Station';
    return `Depth ${e.depth}`;
}

function renderView(r: Runner, showPlans: boolean) {
    const e = r.expedition, v = r.view;
    const fast = speedSetting() === 'max' || skipUntil !== null;
    drawLevel(v.querySelector('canvas.level') as HTMLCanvasElement, e, r.colour, showPlans, fast ? Infinity : target);
    drawGauge(v.querySelector('canvas.gauge') as HTMLCanvasElement, e, r.colour);
    const status = v.querySelector('.status') as HTMLElement;
    const last = e.log[e.log.length - 1];
    status.textContent = e.ended ? e.ended.text
        : `${e.shown && e.shown.note ? `${e.shown.note} · ` : ''}${last ? last.text : 'Starting'} · next Station: Depth ${e.nextStation}`;

    const data = e.myData();
    const max = data.maxEnergy;
    let need = 0;
    try { need = energyToStation(data); } catch (err) { need = 0; }
    (v.querySelector('.energy .fill') as HTMLElement).style.width = `${100 * e.energy / max}%`;
    (v.querySelector('.energy .fill') as HTMLElement).style.background = e.energy < need ? '#e5484d' : e.energy < 1.3 * need ? '#e9c03c' : '#4cc471';
    const marker = v.querySelector('.energy .marker') as HTMLElement;
    marker.style.left = `${Math.min(100, 100 * need / max)}%`;
    marker.hidden = !Number.isFinite(need) || !!e.ended;
    const stats = e.stats();
    const carried = e.items.filter(i => !i.isEquipped);
    (v.querySelector('.stats') as HTMLElement).innerHTML =
        `Depth <strong>${e.depth}</strong> · Energy <strong>${e.energy}</strong>/${max} · ` +
        `Carrying <strong>${e.carriedWorth}</strong> (${carried.length} item${carried.length === 1 ? '' : 's'}) · ` +
        `Armor <strong>${stats.armor}</strong> · Speed ${stats.bulk} ticks/step · Banked <strong>${e.wealth}</strong> · ` +
        (e.credits || e.trade.sold ? `Credits <strong>${e.credits}</strong> · ` : '') + `Score <strong>${e.score}</strong>` +
        (e.kills.length ? ` · ${e.kills.length} monster${e.kills.length > 1 ? 's' : ''} destroyed` : '');
    (v.querySelector('.feed') as HTMLElement).innerHTML = e.feed.slice(-4).reverse()
        .map(f => `<div class="${f.kind}">${f.time.toLocaleString()}: ${escapeHTML(f.text)}</div>`).join('');
    (v.querySelector('.log') as HTMLElement).innerHTML = e.log.slice(-8).reverse()
        .map(l => `<div>${l.time.toLocaleString()} ${escapeHTML(l.text)}</div>`).join('');

    const recap = v.querySelector('.recap') as HTMLElement;
    if (e.ended && recap.hidden) {
        const { lines, tip: jsTip } = e.recap();
        const tip = isPython(r.code) ? pythonize(jsTip) : jsTip;
        recap.innerHTML = `<div class="ended">${escapeHTML(e.ended.text)}</div>
            <div>Depth <strong>${e.depth}</strong> · Banked <strong>${e.wealth}</strong> · Score <strong>${e.score}</strong> (${e.wealth} + ${e.rules.depthScore} × ${e.depth}²)</div>
            ${lines.map(l => `<div>${escapeHTML(l)}</div>`).join('')}
            <div class="tip">Tip: ${escapeHTML(tip)}</div>`;
        recap.hidden = false;
    }
}

function renderLeaderboard() {
    const sorted = [...runners].sort((a, b) => b.expedition.score - a.expedition.score);
    $('leaderboard').innerHTML = `<tr><th>Robot</th><th>Depth</th><th>Energy</th><th>Carrying</th><th>Banked</th><th>Score</th><th>Status</th></tr>` +
        sorted.map(r => {
            const e = r.expedition;
            return `<tr><td><span class="swatch" style="background:${r.colour}"></span>${escapeHTML(e.name)}</td><td>${e.depth}</td><td>${e.energy}</td><td>${e.carriedWorth}</td><td>${e.wealth}</td><td><strong>${e.score}</strong></td><td>${statusOf(e)}</td></tr>`;
        }).join('');
}

function showResults() {
    for (const r of runners) noteMet(r.expedition.metKinds);
    for (const r of runners) noteRecord(r.code, { depth: r.expedition.depth, banked: r.expedition.wealth, score: r.expedition.score, seed: seedText, calm: false });
    const sorted = [...runners].sort((a, b) => b.expedition.score - a.expedition.score);
    const box = $('results');
    box.innerHTML = `<h3>${runners.length > 1 ? `${escapeHTML(sorted[0].expedition.name)} wins` : 'Expedition over'} on seed <code>${escapeHTML(seedText)}</code></h3>
        <table><tr><th></th><th>Robot</th><th>Depth</th><th>Banked</th><th>Score</th><th>How it ended</th></tr>
        ${sorted.map((r, i) => `<tr><td>${i + 1}</td><td>${escapeHTML(r.expedition.name)}</td><td>${r.expedition.depth}</td><td>${r.expedition.wealth}</td><td><strong>${r.expedition.score}</strong></td><td>${escapeHTML(r.expedition.ended!.text)}</td></tr>`).join('')}</table>
        <div class="row"><button id="again" class="primary">Again on the same seed</button><button id="again-new">Again on a new seed</button><button id="results-back">Back to the workshop</button></div>`;
    box.hidden = false;
    $('again').addEventListener('click', () => { ($('seed') as HTMLInputElement).value = seedText; launch(); });
    $('again-new').addEventListener('click', () => { ($('seed') as HTMLInputElement).value = ''; launch(); });
    $('results-back').addEventListener('click', backToWorkshop);
}

function backToWorkshop() {
    stopAll();
    closeTutorial(true);
    $('arena').hidden = true;
    $('setup').hidden = false;
}

// --------------------------------------------------------------- tutorials
// Arriving on a new challenge's depth unlocks its tutorial. The first time
// this browser sees one, the arena pauses to show it (unless the player turned
// that off); every unlocked tutorial is on the Tutorials page.

const TUTORIAL_PAUSE_STORE = 'descent.scrollPause';
let tutorialQueue: { scroll: Scroll, robot: string, python: boolean }[] = [];
let tutorialsShownThisRace = new Set<string>();
let pausedForTutorial = false;

/** Notes new tutorials and depths and, unless the player turned it off, pauses the race to show new tutorials. */
function checkTutorials() {
    const fast = speedSetting() === 'max' || skipUntil !== null;
    const wantPause = ($('scroll-pause') as HTMLInputElement).checked && !fast;
    for (const r of runners) {
        const e = r.expedition;
        noteDepth(e.depth);
        const seen = r.scrollsSeen || 0;
        if (e.scrolls.length === seen) continue;
        const fresh = e.scrolls.slice(seen);
        r.scrollsSeen = e.scrolls.length;
        const shown = shownTutorials();
        noteShown(fresh);
        for (const id of fresh) {
            if (tutorialsShownThisRace.has(id) || shown.has(id)) continue;
            tutorialsShownThisRace.add(id);
            const scroll = SCROLLS.find(s => s.id === id);
            if (scroll && wantPause) tutorialQueue.push({ scroll, robot: e.name, python: isPython(r.code) });
        }
    }
    if (tutorialQueue.length && $('scroll-overlay').hidden) showNextTutorial();
}

function showNextTutorial() {
    const next = tutorialQueue.shift();
    if (!next) return;
    if (!paused) { paused = true; pausedForTutorial = true; $('pause').textContent = 'Resume'; }
    $('scroll-body').innerHTML = `<p class="muted">${escapeHTML(next.robot)} unlocked a tutorial.</p>` + tutorialHTML(next.scroll, next.python);
    $('scroll-continue').textContent = tutorialQueue.length ? 'Next tutorial' : 'Continue';
    $('scroll-overlay').hidden = false;
    ($('scroll-continue') as HTMLButtonElement).focus();
}

/** Closes the tutorial (or shows the next one) and resumes the race if a tutorial paused it. */
function closeTutorial(all = false) {
    if (all) tutorialQueue = [];
    if (tutorialQueue.length) { showNextTutorial(); return; }
    $('scroll-overlay').hidden = true;
    if (pausedForTutorial) {
        pausedForTutorial = false;
        paused = false;
        if (!stopped) $('pause').textContent = 'Pause';
        lastFrame = performance.now();
    }
}

// ------------------------------------------------------------------ start

// The monster programs, loaded once (Expeditions need them).
const monstersReady: Promise<void> = loadMonsters();

async function start() {
    const fromURL = new URL(location.href).searchParams.get('seed');
    if (fromURL) ($('seed') as HTMLInputElement).value = fromURL;
    try {
        const stored = JSON.parse(localStorage.getItem(STORE) || 'null');
        // Empty robots don't play, and aren't kept between visits.
        if (Array.isArray(stored)) slots = stored.filter((c: any) => typeof c === 'string' && c.trim()).slice(0, MAX_ROBOTS).map((code: string) => ({ code, error: '' }));
    } catch (e) { slots = []; }
    renderSlots();
    if (slots.length === 0) await addRobot();

    $('add-robot').addEventListener('click', addRobot);
    $('launch').addEventListener('click', () => launch());
    $('pause').addEventListener('click', () => { paused = !paused; $('pause').textContent = paused ? 'Resume' : 'Pause'; lastFrame = performance.now(); });
    try { const v = localStorage.getItem(SPEED_STORE); if (v !== null && v !== '') ($('speed') as HTMLInputElement).value = v; } catch (e) { /* storage may be off */ }
    showSpeed();
    $('speed').addEventListener('input', showSpeed);
    document.addEventListener('keydown', ev => {
        if ($('arena').hidden || ev.ctrlKey || ev.metaKey || ev.altKey) return;
        const t = ev.target as HTMLElement;
        if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range'))) return;
        if (ev.key === '-' || ev.key === '[') { nudgeSpeed(-30); ev.preventDefault(); }
        else if (ev.key === '+' || ev.key === '=' || ev.key === ']') { nudgeSpeed(30); ev.preventDefault(); }
        else if (ev.key === ' ' && t.tagName !== 'BUTTON') { if (!$('scroll-overlay').hidden) closeTutorial(); else ($('pause') as HTMLButtonElement).click(); ev.preventDefault(); }
        else if (ev.key === 'Escape' && !$('scroll-overlay').hidden) { closeTutorial(); ev.preventDefault(); }
    });
    $('stop').addEventListener('click', () => {
        for (const r of runners) if (!r.expedition.ended) r.expedition.bot.stop();
        stopped = true;
        $('pause').textContent = 'Stopped';
    });
    $('back').addEventListener('click', backToWorkshop);
    $('skip-level').addEventListener('click', () => { skipUntil = runners.map(r => r.expedition.depth + 1); });
    $('show-plans').addEventListener('change', render);
    const tutorialPause = $('scroll-pause') as HTMLInputElement;
    try { tutorialPause.checked = localStorage.getItem(TUTORIAL_PAUSE_STORE) !== 'off'; } catch (e) { /* storage may be off */ }
    tutorialPause.addEventListener('change', () => { try { localStorage.setItem(TUTORIAL_PAUSE_STORE, tutorialPause.checked ? 'on' : 'off'); } catch (e) { /* storage may be off */ } });
    $('scroll-continue').addEventListener('click', () => closeTutorial());
    $('copy-link').addEventListener('click', async () => {
        const url = new URL(location.href);
        url.searchParams.set('seed', seedText);
        try { await navigator.clipboard.writeText(url.toString()); $('copy-link').textContent = 'Copied'; }
        catch (e) { prompt('Copy this link:', url.toString()); }
        setTimeout(() => { $('copy-link').textContent = 'Copy link'; }, 1500);
    });
}

start();
