/**
 * The page: the workshop (robots and the seed), and the arena, where one
 * robot's expedition, or a race of up to four, plays out side by side.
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

// ------------------------------------------------------- calm dungeons
// A calm dungeon has no monsters and no traps (the same layout and loot),
// for the first lessons. A sample's "@dungeon calm" line picks it.
const CALM_STORE = 'descent.calm';
function isCalm(): boolean { return ($('dungeon') as HTMLSelectElement).value === 'calm'; }
function setCalm(calm: boolean, note: string = '') {
    ($('dungeon') as HTMLSelectElement).value = calm ? 'calm' : 'normal';
    try { localStorage.setItem(CALM_STORE, calm ? 'calm' : 'normal'); } catch (e) { /* storage may be off */ }
    $('dungeon-note').textContent = note;
}

// ------------------------------------------------------- shared dungeons
const MODE_STORE = 'descent.mode';
function isShared(): boolean { return ($('mode') as HTMLSelectElement).value === 'shared'; }
function showMode() {
    try { localStorage.setItem(MODE_STORE, isShared() ? 'shared' : 'race'); } catch (e) { /* storage may be off */ }
}
/** The arena's shared dungeon, if it's playing one. */
function sharedWorld(): World | null {
    const w = runners.length ? runners[0].expedition.dungeon : null;
    return w && w.shared ? w : null;
}
function setModeParams(url: URL, shared: boolean) {
    if (shared) url.searchParams.set('mode', 'shared'); else url.searchParams.delete('mode');
    url.searchParams.delete('rivals');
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
                <label class="button" title="Load a robot from a .py or .js file, or from a robot card image">Load file<input type="file" accept=".js,.py,.txt,.png,.jpg,.jpeg,.webp,image/*" hidden></label>
                <button class="save-file" title="Download this robot's code as a .py or .js file">Save file</button>
                <button class="card" title="Download this robot as a card image, with its code stored in the card's code strip">Save card</button>
                <button class="trial" title="Run this robot on the trial seeds and compare it with its previous version">Run trials</button>
                <button class="remove danger">Remove</button>
            </div>
            <textarea spellcheck="false" autocomplete="off" aria-label="Robot code"></textarea>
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
        text.addEventListener('input', () => {
            slot.code = text.value; slot.error = ''; error.textContent = '';
            name.textContent = robotName(slot.code, i);
            showLanguage();
            div.style.setProperty('--slot-colour', robotColour(slot.code, i));
            saveSlots();
        });
        text.addEventListener('keydown', (event) => {
            if (event.key !== 'Tab') return;
            event.preventDefault();
            const at = text.selectionStart;
            text.setRangeText('    ', at, text.selectionEnd, 'end');
            text.dispatchEvent(new Event('input'));
        });
        (div.querySelector('.sample') as HTMLSelectElement).addEventListener('change', async (event) => {
            const file = (event.target as HTMLSelectElement).value;
            if (!file) return;
            try {
                slot.code = await fetchSample(file); slot.error = '';
                const calm = programField(slot.code, 'dungeon').toLowerCase() === 'calm';
                if (calm !== isCalm()) setCalm(calm, calm ? `${robotName(slot.code, i)} plays in a calm dungeon: no monsters or traps.` : `${robotName(slot.code, i)} plays in a normal dungeon, with monsters and traps.`);
            }
            catch (e) { slot.error = `${(e as Error).message} (open the game from its web site, or a local web server, not from a file)`; }
            saveSlots(); renderSlots();
        });
        (div.querySelector('input[type=file]') as HTMLInputElement).addEventListener('change', async (event) => {
            const file = (event.target as HTMLInputElement).files?.[0];
            if (!file) return;
            (event.target as HTMLInputElement).value = '';
            if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)) {
                const loaded = await loadCard(file);
                if (loaded.ok) { slot.code = loaded.code; slot.error = ''; }
                else slot.error = loaded.reason;
            } else { slot.code = await file.text(); slot.error = ''; }
            saveSlots(); renderSlots();
        });
        (div.querySelector('.save-file') as HTMLButtonElement).addEventListener('click', () => {
            if (!slot.code.trim()) { error.textContent = 'There is no code to save.'; return; }
            downloadText(`${fileStem(slot.code, i)}.${isPython(slot.code) ? 'py' : 'js'}`, slot.code, 'text/plain');
        });
        (div.querySelector('.card') as HTMLButtonElement).addEventListener('click', async () => {
            try { await saveCard(slot.code, i); slot.error = ''; }
            catch (e) { slot.error = (e as Error).message; }
            error.textContent = slot.error;
        });
        (div.querySelector('.trial') as HTMLButtonElement).addEventListener('click', () => startTrials(i));
        (div.querySelector('.remove') as HTMLButtonElement).addEventListener('click', () => {
            slots.splice(i, 1); saveSlots(); renderSlots();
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
    slots.push({ code: code || 'function run(myData) {\n    return gearUp(myData) || headDown(myData);\n}\n', error: '' });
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

/** A file name for a robot: its @name (and @version), made safe. */
function fileStem(code: string, index: number): string {
    const version = programField(code, 'version');
    const name = robotName(code, index) + (version ? `-v${version}` : '');
    return name.replace(/[^\p{L}\p{N}_.-]+/gu, '-').replace(/^-+|-+$/g, '') || 'robot';
}

/** Downloads text as a file. */
function downloadText(name: string, text: string, type: string) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type }));
    link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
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
    scrollsSeen?: number;   // how many of its scrolls the arena has handled
}

let runners: Runner[] = [];
let seedText = '';
let target = 0;           // the tick the arena is playing to
let paused = false;
let busy = false;
let stopped = true;
let skipUntil: number[] | null = null;
let lastFrame = 0;
let lastOnly: number | null = null;     // the slot launched on its own (from Trials), or null for all

async function launch(only: number | null = null) {
    $('launch-error').textContent = '';
    const typed = ($('seed') as HTMLInputElement).value.trim();
    seedText = typed || randomSeedText();
    const url = new URL(location.href);
    url.searchParams.set('seed', seedText);
    if (isCalm()) url.searchParams.set('dungeon', 'calm'); else url.searchParams.delete('dungeon');
    const ready0 = slots.filter((s, i) => s.code.trim() && (only === null || i === only)).length;
    const shared = isShared() && only === null && ready0 > 1;
    setModeParams(url, shared);
    history.replaceState(null, '', url.toString());
    const calm = isCalm();
    const world = shared ? new World(seedText, { calm }) : null;

    const ready = slots.filter(s => s.code.trim());
    if (ready.length === 0) { $('launch-error').textContent = 'Add a robot first.'; return; }
    ($('launch') as HTMLButtonElement).disabled = true;
    $('launch-error').textContent = 'Starting…';
    try { await monstersReady; } catch (e) { $('launch-error').textContent = `${(e as Error).message} (open the game from its web site, or a local web server)`; ($('launch') as HTMLButtonElement).disabled = false; return; }
    stopAll();
    const names = new Map<string, number>();
    const loaded: Runner[] = [];
    for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (!slot.code.trim() || (only !== null && i !== only)) continue;
        try {
            const bot = await SandboxedBot.load(slot.code, hashSeed(seedText));
            let name = robotName(slot.code, i);
            const count = (names.get(name) || 0) + 1;
            names.set(name, count);
            if (count > 1) name += ` (${count})`;
            const expedition = new Expedition(name, seedText, bot, world ? { dungeon: world } : { calm });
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
    lastOnly = only;
    startArena(loaded);
}

function startArena(list: Runner[]) {
    runners = list;
    target = 0; paused = false; stopped = false; skipUntil = null; busy = false;
    scrollQueue = []; scrollsShownThisRace = new Set(); closeScroll(true);
    $('pause').textContent = 'Pause';
    const w = runners[0]?.expedition.dungeon;
    $('arena-seed').textContent = seedText + [runners[0]?.expedition.calm ? 'calm' : '', w && w.shared ? 'shared' : ''].filter(Boolean).map(t => ` (${t})`).join('');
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
    checkScrolls();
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
    for (const r of runners) noteRecord(r.code, { depth: r.expedition.depth, banked: r.expedition.wealth, score: r.expedition.score, seed: seedText, calm: r.expedition.calm });
    const sorted = [...runners].sort((a, b) => b.expedition.score - a.expedition.score);
    const box = $('results');
    box.innerHTML = `<h3>${runners.length > 1 ? `${escapeHTML(sorted[0].expedition.name)} wins` : 'Expedition over'} on seed <code>${escapeHTML(seedText)}</code>${runners[0]?.expedition.calm ? ' (calm dungeon)' : ''}</h3>
        <table><tr><th></th><th>Robot</th><th>Depth</th><th>Banked</th><th>Score</th><th>How it ended</th></tr>
        ${sorted.map((r, i) => `<tr><td>${i + 1}</td><td>${escapeHTML(r.expedition.name)}</td><td>${r.expedition.depth}</td><td>${r.expedition.wealth}</td><td><strong>${r.expedition.score}</strong></td><td>${escapeHTML(r.expedition.ended!.text)}</td></tr>`).join('')}</table>
        <div class="row"><button id="again" class="primary">Again on the same seed</button><button id="again-new">Again on a new seed</button><button id="results-back">Back to the workshop</button></div>`;
    box.hidden = false;
    $('again').addEventListener('click', () => { ($('seed') as HTMLInputElement).value = seedText; launch(lastOnly); });
    $('again-new').addEventListener('click', () => { ($('seed') as HTMLInputElement).value = ''; launch(lastOnly); });
    $('results-back').addEventListener('click', backToWorkshop);
}

function backToWorkshop() {
    stopAll();
    closeScroll(true);
    $('arena').hidden = true;
    $('setup').hidden = false;
}

// ------------------------------------------------------------------ trials

let trialsRunning = false;
let trialsStop = false;

/** The trial phrase: the one the player chose, else a random one kept from now on. */
function storedTrialPhrase(): string {
    let phrase = '';
    try { phrase = localStorage.getItem(TRIAL_PHRASE_STORE) || ''; } catch (e) { /* storage may be off */ }
    if (!phrase) {
        phrase = randomSeedText();
        try { localStorage.setItem(TRIAL_PHRASE_STORE, phrase); } catch (e) { /* storage may be off */ }
    }
    return phrase;
}

function setTrialButtons(disabled: boolean) {
    document.querySelectorAll<HTMLButtonElement>('#slots button.trial').forEach(b => { b.disabled = disabled; });
}

async function startTrials(index: number) {
    if (trialsRunning) return;
    const slot = slots[index];
    if (!slot || !slot.code.trim()) return;
    const phraseBox = $('trial-phrase') as HTMLInputElement;
    if (!phraseBox.value.trim()) { phraseBox.value = randomSeedText(); phraseBox.dispatchEvent(new Event('change')); }
    const phrase = phraseBox.value.trim();
    const count = Number(($('trial-count') as HTMLSelectElement).value);
    const name = robotName(slot.code, index), code = slot.code;
    const seeds = trialSeeds(phrase, count);
    const calm = isCalm();

    const box = $('trials');
    box.hidden = false;
    box.innerHTML = `<h3>Trials: ${escapeHTML(name)} on ${count} ${calm ? 'calm ' : ''}seeds from <code>${escapeHTML(phrase)}</code></h3>
        <div class="row"><progress max="${count}" value="0"></progress><span class="trial-status muted">Starting${isPython(code) ? ' Python' : ''}…</span><button class="danger trial-stop">Stop</button></div>
        <div class="trial-report"></div>`;
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const progress = box.querySelector('progress') as HTMLProgressElement;
    const status = box.querySelector('.trial-status') as HTMLElement;
    (box.querySelector('.trial-stop') as HTMLButtonElement).addEventListener('click', () => { trialsStop = true; status.textContent = 'Stopping…'; });

    trialsRunning = true; trialsStop = false;
    await monstersReady;
    setTrialButtons(true);
    const started = performance.now();
    try {
        const results = await runTrials(code, name, seeds, (done, result) => {
            if (result.met) noteMet(result.met);
            progress.value = done;
            status.textContent = `${done} of ${count} expeditions`;
        }, () => trialsStop, calm);
        if (trialsStop || results.some(r => !r)) {
            status.textContent = 'Stopped: nothing was saved.';
            renderTrialReport(index, name, phrase, results.filter(r => r), null, false, calm);
            return;
        }
        const run: TrialRun = { name, phrase, count, calm, codeHash: codeHash(code), when: Date.now(), results };
        for (const r of results) noteRecord(code, { depth: r.depth, banked: r.wealth, score: r.score, seed: r.seed, calm });
        const previous = storeTrialRun(run);
        status.textContent = `Done in ${((performance.now() - started) / 1000).toFixed(1)} s.`;
        renderTrialReport(index, name, phrase, results, previous, true, calm);
    } catch (e) {
        status.textContent = '';
        (box.querySelector('.trial-report') as HTMLElement).innerHTML = `<div class="error">${escapeHTML(name)} can't play: ${escapeHTML((e as Error).message)}</div>`;
    } finally {
        trialsRunning = false;
        setTrialButtons(false);
        (box.querySelector('.trial-stop') as HTMLButtonElement).hidden = true;
    }
}

const END_WORDS: Record<EndReason, string> = { stranded: 'stranded', destroyed: 'destroyed', halted: 'program stopped', time: 'out of time' };

function renderTrialReport(index: number, name: string, phrase: string, results: TrialResult[], previous: TrialRun | null, complete: boolean, calm: boolean = false) {
    const report = $('trials').querySelector('.trial-report') as HTMLElement;
    if (results.length === 0) { report.innerHTML = ''; return; }
    const sum = summarize(results);
    const n = (x: number) => Math.round(x).toLocaleString();
    const endings = [...sum.endings].map(([reason, count]) => `${END_WORDS[reason]} ${count}`).join(', ');
    let comparison = '';
    if (previous && complete) {
        const c = compareTrials(results, previous.results);
        const when = new Date(previous.when).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
        comparison = c.better + c.worse === 0
            ? `<p class="verdict">Compared with the version run on ${escapeHTML(when)}: ${c.verdict}.</p>`
            : `<p class="verdict">Compared with the version run on ${escapeHTML(when)} (average ${n(summarize(previous.results).mean)}): better on <strong>${c.better}</strong> of ${results.length} seeds, worse on <strong>${c.worse}</strong>; ` +
              `average ${c.meanDifference >= 0 ? '+' : '−'}${n(Math.abs(c.meanDifference))} ± ${n(c.error)}: <strong>${c.verdict}</strong>.</p>`;
    } else if (complete) {
        comparison = `<p class="muted">Change the code and run the trials again: you'll see, seed by seed, whether the new version does better.</p>`;
    }
    const before = previous && complete ? previous.results : null;
    report.innerHTML = `
        <p class="trial-summary">Average score <strong>${n(sum.mean)}</strong> ± ${n(sum.error)} · depth <strong>${sum.depth.toFixed(1)}</strong> · banked <strong>${n(sum.wealth)}</strong> · ${escapeHTML(endings)}</p>
        ${comparison}
        <table class="trial-table">
            <tr><th>Seed</th><th>Depth</th><th>Banked</th><th>Score</th>${before ? '<th>Before</th><th>Change</th>' : ''}<th>How it ended</th><th></th></tr>
            ${results.map((r, i) => {
                const change = before ? r.score - before[i].score : 0;
                return `<tr><td><code>${escapeHTML(r.seed)}</code></td><td>${r.depth}</td><td>${n(r.wealth)}</td><td><strong>${n(r.score)}</strong></td>` +
                    (before ? `<td>${n(before[i].score)}</td><td class="${change > 0 ? 'up' : change < 0 ? 'down' : ''}">${change > 0 ? '+' : change < 0 ? '−' : ''}${change ? n(Math.abs(change)) : 'same'}</td>` : '') +
                    `<td>${escapeHTML(r.text)}${r.errors ? ` <span class="error">${r.errors} error${r.errors === 1 ? '' : 's'}: ${escapeHTML(r.firstError)}</span>` : ''}</td>` +
                    `<td><button class="watch" data-seed="${escapeHTML(r.seed)}">Watch</button></td></tr>`;
            }).join('')}
        </table>`;
    report.querySelectorAll<HTMLButtonElement>('button.watch').forEach(b => b.addEventListener('click', () => {
        ($('seed') as HTMLInputElement).value = b.dataset.seed!;
        if (calm !== isCalm()) setCalm(calm);
        launch(slots[index] && robotName(slots[index].code, index) === name ? index : null);
    }));
}

function escapeHTML(text: string): string {
    return text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

// ------------------------------------------------------------------ bestiary

const BESTIARY_STORE = 'descent.bestiary';

function metKinds(): Set<string> {
    try { return new Set(JSON.parse(localStorage.getItem(BESTIARY_STORE) || '[]')); } catch (e) { return new Set(); }
}

/** Remembers the kinds of monster a robot met, and redraws the Bestiary. */
function noteMet(kinds: Iterable<string>) {
    const met = metKinds();
    const before = met.size;
    for (const k of kinds) met.add(k);
    if (met.size === before) return;
    try { localStorage.setItem(BESTIARY_STORE, JSON.stringify([...met])); } catch (e) { /* storage may be off */ }
    renderBestiary();
}

function renderBestiary() {
    const met = metKinds();
    const box = $('bestiary-body');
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
    box.innerHTML = `<p>Monsters are programs too, written with the same kind of <code>run(my)</code> function as your robot. Each sees only what it has seen and heard. Once one of your robots meets a kind of monster, its entry and its full code appear here: read it to find its weaknesses. <span class="muted">${known.length} of ${MONSTER_KINDS.length} met.</span></p>` +
        MONSTER_KINDS.map(k => {
            const look = monsterLook(k.name);
            if (!met.has(k.name)) return `<div class="beast unknown"><span class="beast-glyph" style="background:#444">?</span> <strong>Not met yet</strong> <span class="muted">(${depths(k)})</span></div>`;
            return `<div class="beast"><span class="beast-glyph" style="background:${look.colour}">${escapeHTML(look.letter)}</span> <strong>${escapeHTML(k.name)}</strong>
                <span class="muted">${depths(k)}${k.pack[1] > 1 ? ` · packs of ${k.pack[0]}–${k.pack[1]}` : ''}</span>
                <p>${escapeHTML(k.description)}</p>
                <table class="beast-stats"><tr><td>Armor ${k.armor}</td><td>Attack ${escapeHTML(sums(k.attack))}${k.range ? `, range ${k.range}` : ''}</td><td>Shield ${escapeHTML(sums(k.shield))}</td>
                <td>Speed ${k.bulk} ticks${k.stationary ? ' (never moves)' : ''}</td><td>Sight ${k.sight}, hearing ${k.hearing}</td><td>Drops ${escapeHTML(k.loot.join(', ').replace(/\bitem\b/g, 'an item').replace(/\bdevice\b/, 'a rare device') || 'nothing')}</td>${extras(k)}</tr></table>
                <p class="muted">Stronger by ${Math.round(100 * DescentRules.monsterScalePerLevel)}% for each level below Depth ${k.depthMin}.</p>
                <details><summary>Its code</summary><pre>${escapeHTML(k.source)}</pre></details></div>`;
        }).join('');
}

// ------------------------------------------------------------- tournament

const TOURNAMENT_STORE = 'descent.tournament';
const TOURNAMENT_PHRASE_STORE = 'descent.tournamentPhrase';
let tournament: TournamentEntry[] = [];
let tournamentRunning = false, tournamentStop = false;
let tournamentRows: TournamentRow[] = [];

function saveTournament() {
    try { localStorage.setItem(TOURNAMENT_STORE, JSON.stringify(tournament.map(e => ({ name: e.name, designer: e.designer, file: e.file, code: e.code })))); }
    catch (e) { $('tour-status').textContent = 'Too many robots to keep in this browser: they stay until the page is closed.'; }
}

function addTournamentEntry(code: string, file: string): string {
    if (!/\brun\b/.test(code)) return `${file}: no run function found`;
    const hash = codeHash(code);
    if (tournament.some(e => codeHash(e.code) === hash)) return `${file}: already in the tournament`;
    let name = programField(code, 'name').slice(0, 30) || file.replace(/\.[^.]*$/, '') || `Robot ${tournament.length + 1}`;
    const taken = new Set(tournament.map(e => e.name));
    for (let k = 2; taken.has(name); k++) name = `${programField(code, 'name').slice(0, 30) || file} (${k})`;
    tournament.push({ name, designer: programField(code, 'designer').slice(0, 40), file, code, results: [] });
    return '';
}

function renderTournamentEntries() {
    const box = $('tour-entries');
    if (!tournament.length) { box.innerHTML = '<p class="muted">No robots yet.</p>'; return; }
    box.innerHTML = `<p class="muted">${tournament.length} robot${tournament.length > 1 ? 's' : ''}:</p><div class="tour-list">` + tournament.map((e, i) =>
        `<span class="tour-entry">${escapeHTML(e.name)}${e.designer ? ` <span class="muted">by ${escapeHTML(e.designer)}</span>` : ''} <span class="muted">${isPython(e.code) ? 'Python' : 'JavaScript'}</span>
        <button class="tour-remove" data-i="${i}" title="Remove" ${tournamentRunning ? 'disabled' : ''}>×</button></span>`).join('') + '</div>';
    box.querySelectorAll<HTMLButtonElement>('.tour-remove').forEach(b => b.addEventListener('click', () => {
        tournament.splice(Number(b.dataset.i), 1); saveTournament(); renderTournamentEntries();
    }));
}

async function addTournamentFiles(files: FileList) {
    const problems: string[] = [];
    for (const file of Array.from(files)) {
        let code = '';
        if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)) {
            const loaded = await loadCard(file);
            if (!loaded.ok) { problems.push(`${file.name}: ${loaded.reason}`); continue; }
            code = loaded.code;
        } else code = await file.text();
        const problem = addTournamentEntry(code, file.name);
        if (problem) problems.push(problem);
    }
    saveTournament(); renderTournamentEntries();
    $('tour-status').textContent = problems.join('; ');
}

async function runTournament() {
    if (tournamentRunning || trialsRunning) return;
    if (!tournament.length) { $('tour-status').textContent = 'Add some robots first.'; return; }
    const phraseBox = $('tour-phrase') as HTMLInputElement;
    if (!phraseBox.value.trim()) phraseBox.value = randomSeedText();
    const phrase = phraseBox.value.trim();
    try { localStorage.setItem(TOURNAMENT_PHRASE_STORE, phrase); } catch (e) { /* storage may be off */ }
    const count = Number(($('tour-count') as HTMLSelectElement).value);
    const seeds = trialSeeds(phrase, count), calm = isCalm();
    const total = tournament.length * count;
    tournamentRunning = trialsRunning = true; tournamentStop = false;
    setTrialButtons(true);
    ($('tour-run') as HTMLButtonElement).disabled = true;
    $('tour-stop').hidden = false;
    renderTournamentEntries();
    await monstersReady;
    const started = performance.now();
    let finished = 0;
    for (const e of tournament) { e.results = []; e.error = undefined; }
    try {
        for (const e of tournament) {
            if (tournamentStop) break;
            $('tour-status').textContent = `${e.name}… (${finished} of ${total} expeditions)`;
            try {
                const live: TrialResult[] = [];
                e.results = live;
                let shown = 0;
                e.results = await runTrials(e.code, e.name, seeds, (done, result) => {
                    if (result.met) noteMet(result.met);
                    // The leaderboard updates as each expedition ends (at most a few times a second).
                    if (result) live.push(result);
                    $('tour-status').textContent = `${e.name}: ${done} of ${count} (${finished + done} of ${total} expeditions)`;
                    if (performance.now() - shown > 300 || done === count) { shown = performance.now(); renderTournamentResults(phrase, count, calm, false); }
                }, () => tournamentStop, calm);
                if (!tournamentStop) finished += count;
            } catch (err) { e.results = []; e.error = `can't play: ${(err as Error).message}`; finished += count; }
            renderTournamentResults(phrase, count, calm, false);
        }
        $('tour-status').textContent = tournamentStop ? 'Stopped: the ranking shows the robots that finished.' : `Done: ${total} expeditions in ${((performance.now() - started) / 1000).toFixed(0)} s.`;
        if (tournamentStop) for (const e of tournament) if (e.results.some(r => !r) || e.results.length < count) e.results = [];
        renderTournamentResults(phrase, count, calm, !tournamentStop);
    } finally {
        tournamentRunning = trialsRunning = false;
        setTrialButtons(false);
        ($('tour-run') as HTMLButtonElement).disabled = false;
        $('tour-stop').hidden = true;
        renderTournamentEntries();
    }
}

function renderTournamentResults(phrase: string, count: number, calm: boolean, complete: boolean) {
    tournamentRows = rankTournament(tournament.filter(e => e.results.some(r => r) || e.error));
    const n = (x: number) => Math.round(x).toLocaleString();
    const box = $('tour-results');
    if (!tournamentRows.length) { box.innerHTML = ''; return; }
    box.innerHTML = `<h4>${complete ? 'Results' : 'So far'}: ${count} ${calm ? 'calm ' : ''}seeds from <code>${escapeHTML(phrase)}</code></h4>
        <table class="tour-table"><tr><th>Rank</th><th>Robot</th><th>Average score</th><th>Depth</th><th>Banked</th><th>How expeditions ended</th><th>Program errors</th></tr>` +
        tournamentRows.map(r => `<tr><td>${r.played ? r.rank : '–'}</td><td><strong>${escapeHTML(r.name)}</strong>${r.designer ? `<br><span class="muted">${escapeHTML(r.designer)}</span>` : ''}${!complete && r.played && r.played < count ? `<br><span class="muted">${r.played} of ${count} played</span>` : ''}</td>
            <td>${r.played ? `<strong>${n(r.mean)}</strong> ± ${n(r.error)}` : '–'}</td><td>${r.played ? r.depth.toFixed(1) : '–'}</td><td>${r.played ? n(r.wealth) : '–'}</td>
            <td>${[...r.endings].map(([reason, k]) => `${END_WORDS[reason]} ${k}`).join(', ')}</td>
            <td>${!r.played || r.programErrors ? `${r.played ? r.programErrors : '<strong>Can\'t play</strong>'}${r.firstError ? `<br><span class="muted">${escapeHTML(r.firstError.slice(0, 120))}</span>` : ''}` : '0'}</td></tr>`).join('') +
        `</table>${complete ? `<div class="row"><button id="tour-csv">Download ranking (CSV)</button><button id="tour-csv-all">Download every expedition (CSV)</button>
        <span class="muted">"±" is the uncertainty of each average: two robots whose averages differ by less than about twice it may swap places on other seeds. Run 50 seeds to settle close places.</span></div>` : ''}`;
    if (!complete) return;
    const download = (name: string, text: string) => downloadText(name, text, 'text/csv');
    const stem = `descent-tournament-${phrase.replace(/[^\p{L}\p{N}_-]+/gu, '-')}`;
    $('tour-csv').addEventListener('click', () => download(`${stem}.csv`, tournamentCSV(tournamentRows)));
    $('tour-csv-all').addEventListener('click', () => download(`${stem}-expeditions.csv`, expeditionsCSV(tournament)));
}

function setUpTournament() {
    try {
        const stored = JSON.parse(localStorage.getItem(TOURNAMENT_STORE) || '[]');
        if (Array.isArray(stored)) tournament = stored.filter((e: any) => e && typeof e.code === 'string').map((e: any) => ({ name: String(e.name), designer: String(e.designer || ''), file: String(e.file || ''), code: e.code, results: [] }));
        ($('tour-phrase') as HTMLInputElement).value = localStorage.getItem(TOURNAMENT_PHRASE_STORE) || '';
    } catch (e) { tournament = []; }
    renderTournamentEntries();
    $('tour-files').addEventListener('change', async (event) => {
        const input = event.target as HTMLInputElement;
        if (input.files && input.files.length) await addTournamentFiles(input.files);
        input.value = '';
    });
    $('tour-add-slots').addEventListener('click', () => {
        const problems = slots.filter(s => s.code.trim()).map((s, i) => addTournamentEntry(s.code, `workshop robot ${i + 1}`)).filter(Boolean);
        saveTournament(); renderTournamentEntries();
        $('tour-status').textContent = problems.join('; ');
    });
    $('tour-clear').addEventListener('click', () => {
        if (tournamentRunning || !tournament.length || !confirm(`Remove all ${tournament.length} robots from the tournament?`)) return;
        tournament = []; saveTournament(); renderTournamentEntries(); $('tour-results').innerHTML = '';
    });
    $('tour-new-phrase').addEventListener('click', () => { ($('tour-phrase') as HTMLInputElement).value = randomSeedText(); });
    $('tour-run').addEventListener('click', () => runTournament());
    $('tour-stop').addEventListener('click', () => { tournamentStop = true; $('tour-status').textContent = 'Stopping…'; });
}

// ------------------------------------------------------------------ scrolls

const SCROLL_STORE = 'descent.scrolls';
const SCROLL_PAUSE_STORE = 'descent.scrollPause';
const SCROLL_LANGUAGE_STORE = 'descent.scrollLanguage';
let scrollQueue: { scroll: Scroll, robot: string, python: boolean }[] = [];
let scrollsShownThisRace = new Set<string>();
let pausedForScroll = false;

function foundScrolls(): Set<string> {
    try { return new Set(JSON.parse(localStorage.getItem(SCROLL_STORE) || '[]')); } catch (e) { return new Set(); }
}

/** Remembers scrolls a robot found, and redraws the library. */
function noteScrolls(ids: Iterable<string>) {
    const found = foundScrolls();
    const before = found.size;
    for (const id of ids) found.add(id);
    if (found.size === before) return;
    try { localStorage.setItem(SCROLL_STORE, JSON.stringify([...found])); } catch (e) { /* storage may be off */ }
    renderScrollLibrary();
}

/** A scroll, ready to read, with its code in one language. */
function scrollHTML(s: Scroll, python: boolean): string {
    const say = (text: string) => escapeHTML(python ? pythonize(text) : text);
    const label = s.kind === 'warden' ? 'Warden briefing' : s.kind === 'supplies' ? 'Supplies' : 'New challenge';
    return `<div class="scroll-head"><span class="scroll-depth">Depth ${s.depth}</span> <span class="muted">${label}</span></div>
        <h3>${escapeHTML(s.title)}</h3>
        <div class="scroll-arrives">${s.arrives.map(a => `<span>${escapeHTML(a)}</span>`).join('')}</div>
        <p>${say(s.intro)}</p>
        ${s.techniques.map(t => `<div class="scroll-technique"><strong>${say(t.name)}</strong> <span>${say(t.text)}</span>
            <pre>${escapeHTML(python ? t.py : t.js)}</pre></div>`).join('')}
        <p class="scroll-try"><strong>Try this:</strong> ${say(s.tryThis)}</p>
        ${s.lesson ? `<p class="muted">See it in full: ${escapeHTML(s.lesson)} in the samples.</p>` : ''}`;
}

/** Notes new scrolls and, unless the player turned it off, pauses the race to show them. */
function checkScrolls() {
    const fast = speedSetting() === 'max' || skipUntil !== null;
    const wantPause = ($('scroll-pause') as HTMLInputElement).checked && !fast;
    for (const r of runners) {
        const e = r.expedition;
        const seen = r.scrollsSeen || 0;
        if (e.scrolls.length === seen) continue;
        const fresh = e.scrolls.slice(seen);
        r.scrollsSeen = e.scrolls.length;
        // Pause only for scrolls this browser hasn't shown before: the rest are in the Scrolls library.
        const known = foundScrolls();
        noteScrolls(fresh);
        for (const id of fresh) {
            if (scrollsShownThisRace.has(id) || known.has(id)) continue;
            scrollsShownThisRace.add(id);
            const scroll = SCROLLS.find(s => s.id === id);
            if (scroll && wantPause) scrollQueue.push({ scroll, robot: e.name, python: isPython(r.code) });
        }
    }
    if (scrollQueue.length && $('scroll-overlay').hidden) showNextScroll();
}

function showNextScroll() {
    const next = scrollQueue.shift();
    if (!next) return;
    if (!paused) { paused = true; pausedForScroll = true; $('pause').textContent = 'Resume'; }
    $('scroll-body').innerHTML = `<p class="muted">${escapeHTML(next.robot)} found a scroll.</p>` + scrollHTML(next.scroll, next.python);
    $('scroll-continue').textContent = scrollQueue.length ? 'Next scroll' : 'Continue';
    $('scroll-overlay').hidden = false;
    ($('scroll-continue') as HTMLButtonElement).focus();
}

/** Closes the scroll (or shows the next one) and resumes the race if a scroll paused it. */
function closeScroll(all = false) {
    if (all) scrollQueue = [];
    if (scrollQueue.length) { showNextScroll(); return; }
    $('scroll-overlay').hidden = true;
    if (pausedForScroll) {
        pausedForScroll = false;
        paused = false;
        if (!stopped) $('pause').textContent = 'Pause';
        lastFrame = performance.now();
    }
}

function scrollLanguage(): boolean {
    try { return localStorage.getItem(SCROLL_LANGUAGE_STORE) !== 'js'; } catch (e) { return true; }
}

function renderScrollLibrary() {
    const box = $('scrolls-body');
    const found = foundScrolls();
    const python = scrollLanguage();
    const ladder = SCROLLS.map(s => {
        const have = found.has(s.id);
        const tag = s.kind === 'warden' ? 'Briefing' : s.kind === 'supplies' ? 'Supplies' : 'Challenge';
        if (!have) return `<details class="scroll-entry locked"><summary><span class="scroll-depth">Depth ${s.depth}</span> ${tag}: <em>not found yet</em> <span class="muted">(reach Depth ${s.depth}${s.calm ? '' : ' in a normal dungeon'})</span></summary></details>`;
        return `<details class="scroll-entry"><summary><span class="scroll-depth">Depth ${s.depth}</span> ${tag}: <strong>${escapeHTML(s.title)}</strong></summary><div class="scroll">${scrollHTML(s, python)}</div></details>`;
    }).join('');
    box.innerHTML = `<p>Every other level of the dungeon brings one new challenge, and it stays from then on; the level after it is a chance to practise. Robots find a scroll on arrival that explains the new challenge and the code that handles it. Scrolls your robots have found are kept here. <span class="muted">${SCROLLS.filter(s => found.has(s.id)).length} of ${SCROLLS.length} found.</span></p>
        <p class="row">Code in <button class="scroll-lang${python ? ' on' : ''}" data-lang="py">Python</button><button class="scroll-lang${python ? '' : ' on'}" data-lang="js">JavaScript</button></p>` + ladder;
    box.querySelectorAll('.scroll-lang').forEach(b => b.addEventListener('click', () => {
        try { localStorage.setItem(SCROLL_LANGUAGE_STORE, (b as HTMLElement).dataset.lang!); } catch (e) { /* storage may be off */ }
        renderScrollLibrary();
    }));
}

// ------------------------------------------------------------------ start

// The monster programs, loaded once (Expeditions need them).
const monstersReady: Promise<void> = loadMonsters();
monstersReady.then(renderBestiary, () => { $('bestiary-body').innerHTML = '<p class="error">The monsters could not be loaded.</p>'; });

async function start() {
    const fromURL = new URL(location.href).searchParams.get('seed');
    if (fromURL) ($('seed') as HTMLInputElement).value = fromURL;
    let storedCalm = false;
    try { storedCalm = localStorage.getItem(CALM_STORE) === 'calm'; } catch (e) { /* storage may be off */ }
    const dungeonParam = new URL(location.href).searchParams.get('dungeon');
    setCalm(dungeonParam ? dungeonParam === 'calm' : storedCalm);
    $('dungeon').addEventListener('change', () => setCalm(isCalm()));
    try {
        ($('mode') as HTMLSelectElement).value = localStorage.getItem(MODE_STORE) === 'shared' ? 'shared' : 'race';
    } catch (e) { /* storage may be off */ }
    const params = new URL(location.href).searchParams;
    if (params.get('mode')) ($('mode') as HTMLSelectElement).value = params.get('mode') === 'shared' ? 'shared' : 'race';
    showMode();
    $('mode').addEventListener('change', showMode);
    try {
        const stored = JSON.parse(localStorage.getItem(STORE) || 'null');
        if (Array.isArray(stored)) slots = stored.filter((c: any) => typeof c === 'string').slice(0, MAX_ROBOTS).map((code: string) => ({ code, error: '' }));
    } catch (e) { slots = []; }
    renderSlots();
    if (slots.length === 0) await addRobot();

    $('add-robot').addEventListener('click', addRobot);
    $('new-seed').addEventListener('click', () => { ($('seed') as HTMLInputElement).value = randomSeedText(); });
    $('launch').addEventListener('click', () => launch());
    const phrase = $('trial-phrase') as HTMLInputElement;
    phrase.value = storedTrialPhrase();
    phrase.addEventListener('change', () => { try { localStorage.setItem(TRIAL_PHRASE_STORE, phrase.value.trim()); } catch (e) { /* storage may be off */ } });
    $('new-trial-phrase').addEventListener('click', () => { phrase.value = randomSeedText(); phrase.dispatchEvent(new Event('change')); });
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
        else if (ev.key === ' ' && t.tagName !== 'BUTTON') { if (!$('scroll-overlay').hidden) closeScroll(); else ($('pause') as HTMLButtonElement).click(); ev.preventDefault(); }
        else if (ev.key === 'Escape' && !$('scroll-overlay').hidden) { closeScroll(); ev.preventDefault(); }
    });
    $('stop').addEventListener('click', () => {
        for (const r of runners) if (!r.expedition.ended) r.expedition.bot.stop();
        stopped = true;
        $('pause').textContent = 'Stopped';
    });
    $('back').addEventListener('click', backToWorkshop);
    $('skip-level').addEventListener('click', () => { skipUntil = runners.map(r => r.expedition.depth + 1); });
    $('show-plans').addEventListener('change', render);
    const scrollPause = $('scroll-pause') as HTMLInputElement;
    try { scrollPause.checked = localStorage.getItem(SCROLL_PAUSE_STORE) !== 'off'; } catch (e) { /* storage may be off */ }
    scrollPause.addEventListener('change', () => { try { localStorage.setItem(SCROLL_PAUSE_STORE, scrollPause.checked ? 'on' : 'off'); } catch (e) { /* storage may be off */ } });
    $('scroll-continue').addEventListener('click', () => closeScroll());
    renderScrollLibrary();
    setUpTournament();
    $('copy-link').addEventListener('click', async () => {
        const url = new URL(location.href);
        url.searchParams.set('seed', seedText);
        if (runners[0]?.expedition.calm) url.searchParams.set('dungeon', 'calm'); else url.searchParams.delete('dungeon');
        const w = runners[0]?.expedition.dungeon;
        setModeParams(url, !!w && w.shared);
        try { await navigator.clipboard.writeText(url.toString()); $('copy-link').textContent = 'Copied'; }
        catch (e) { prompt('Copy this link:', url.toString()); }
        setTimeout(() => { $('copy-link').textContent = 'Copy link'; }, 1500);
    });
}

start();
