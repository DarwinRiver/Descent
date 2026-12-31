/**
 * The workshop (robots and the seed) and the arena, where the robots go down
 * the dungeon: each in its own copy of the seed's dungeon (a fair comparison),
 * or, with Share one dungeon ticked, up to four together in one dungeon, or,
 * with Expedition team ticked, as a team there: one map, radio and one score.
 */

interface SampleRobot { file: string, label: string, group: string }
const LESSONS = [
    ['lesson0-first-steps', 'Lesson 0: First steps'],
    ['lesson1-recharger', 'Lesson 1: Recharger'],
    ['lesson2-outfitter', 'Lesson 2: Outfitter'],
    ['lesson3-trader', 'Lesson 3: Trader'],
    ['lesson4-survivor', 'Lesson 4: Survivor'],
    ['lesson5-warden-breaker', 'Lesson 5: Warden-breaker'],
];
const SAMPLES: SampleRobot[] = [
    ...['js', 'py'].flatMap(ext => [
        { file: `Samples/delver.${ext}`, label: 'Delver (explores while it can afford to)', group: ext },
        { file: `Samples/diver.${ext}`, label: 'Diver (goes for depth)', group: ext },
        { file: `Samples/sneak.${ext}`, label: 'Sneak (avoids fights)', group: ext },
        { file: `Samples/brawler.${ext}`, label: 'Brawler (hunts monsters)', group: ext },
        { file: `Samples/first-steps.${ext}`, label: 'First steps (the simplest robot)', group: ext },
    ]),
    ...['py', 'js'].flatMap(ext => [
        { file: `Samples/team/scout.${ext}`, label: 'Scout (finds the way)', group: `team-${ext}` },
        { file: `Samples/team/fighter.${ext}`, label: 'Fighter (beats Wardens with the Scout)', group: `team-${ext}` },
        { file: `Samples/team/hauler.${ext}`, label: 'Hauler (collects loot)', group: `team-${ext}` },
        { file: `Samples/team/supplier.${ext}`, label: 'Supplier (keeps the team charged)', group: `team-${ext}` },
    ]),
    ...['py', 'js'].flatMap(ext => LESSONS.map(([file, label]) => ({ file: `Samples/lessons/${file}.${ext}`, label, group: `lessons-${ext}` }))),
];
const SAMPLE_GROUPS: [string, string][] = [['lessons-py', 'Lessons (Python)'], ['lessons-js', 'Lessons (JavaScript)'], ['py', 'Samples (Python)'], ['js', 'Samples (JavaScript)'],
    ['team-py', 'Expedition team (Python)'], ['team-js', 'Expedition team (JavaScript)']];
const FIRST_ROBOT = 'Samples/lessons/lesson0-first-steps.py';

function sampleOptions(): string {
    return SAMPLE_GROUPS.map(([group, title]) => `<optgroup label="${title}">${SAMPLES.filter(s => s.group === group)
        .map(s => `<option value="${s.file}">${s.label}</option>`).join('')}</optgroup>`).join('');
}

const MAX_ROBOTS = 4;
const TICKS_PER_SECOND = 60;     // at 1×

// The speed slider is logarithmic: its value v gives 10^(v/100)×, from 0.05× to 200×;
// at the far right it's Max (as fast as the computer can go), and at the far left it pauses.
const SPEED_STORE = 'descent.speed1';   // renamed when the default became 1×, so everyone starts there
const SPEED_MAX_FROM = 235;
const SPEED_PAUSE_TO = -135;   // this and below (the slider's left end): paused
function speedSetting(): number | 'max' {
    const v = Number(($('speed') as HTMLInputElement).value);
    return v >= SPEED_MAX_FROM ? 'max' : v <= SPEED_PAUSE_TO ? 0 : Math.pow(10, v / 100);
}
const isPaused = () => speedSetting() === 0;
let resumeAt = '0';   // the slider's last moving position, for space to resume
function speedText(speed: number | 'max'): string {
    if (speed === 'max') return 'Max';
    if (speed === 0) return 'Paused';
    return speed < 10 ? `${parseFloat(speed.toPrecision(2))}×` : `${Math.round(speed)}×`;
}
function showSpeed() {
    const speed = speedSetting();
    // No label beside the slider: its tooltip and screen readers still say the speed.
    const slider = $('speed') as HTMLInputElement;
    slider.setAttribute('aria-valuetext', speedText(speed));
    slider.title = `Speed: ${speedText(speed)}. Drag left to slow down, all the way left to pause, right to speed up. Keys: - and + (or [ and ]), space to pause and resume.`;
    lastFrame = performance.now();
    if (speed === 0) return;   // a pause isn't remembered for next time
    resumeAt = ($('speed') as HTMLInputElement).value;
    try { localStorage.setItem(SPEED_STORE, resumeAt); } catch (e) { /* storage may be off */ }
}
/** Moves the slider by `steps` (30 is about twice as fast or slow). */
function nudgeSpeed(steps: number) {
    const box = $('speed') as HTMLInputElement;
    box.value = String(Math.max(Number(box.min), Math.min(Number(box.max), Number(box.value) + steps)));
    showSpeed();
}
const STORE = 'descent.robots';

interface Slot {
    code: string;
    error: string;
    loaded: string;       // the code as it was loaded (a sample or a card): edits since then are unsaved
    fromCard: boolean;    // loaded from a robot card
}
const META_STORE = 'descent.robotsMeta';

const $ = (id: string) => document.getElementById(id)!;
let slots: Slot[] = [];

// ------------------------------------------------------------- the workshop

function saveSlots() {
    try {
        localStorage.setItem(STORE, JSON.stringify(slots.map(s => s.code)));
        localStorage.setItem(META_STORE, JSON.stringify(slots.map(s => ({ loaded: s.loaded, fromCard: s.fromCard }))));
    } catch (e) { /* storage may be off */ }
}

/** Asks before replacing code the player has changed since it was loaded. */
function okToReplace(slot: Slot): boolean {
    if (!slot.code.trim() || slot.code === slot.loaded) return true;
    return confirm(`Replace ${robotName(slot.code, slots.indexOf(slot))}? Your changes to its code will be lost. (Save card first to keep them.)`);
}

async function fetchSample(file: string): Promise<string> {
    const response = await fetch(file);
    if (!response.ok) throw new Error(`couldn't load ${file}`);
    const code = await response.text();
    PlayStats.noteSample(file, code);
    return code;
}

function robotName(code: string, index: number): string {
    return programField(code, 'name').slice(0, 30) || `Robot ${index + 1}`;
}

/** Each robot's colour: its @colour, unless an earlier robot already has it; then a free one. */
function slotColour(index: number): string {
    const taken = new Set<string>();
    let mine = '';
    for (let i = 0; i <= index && i < slots.length; i++) {
        const named = programField(slots[i].code, 'colour').toLowerCase();
        const want = COLOURS[named] ? named : DEFAULT_COLOURS[i % DEFAULT_COLOURS.length];
        const free = [want, ...DEFAULT_COLOURS, ...Object.keys(COLOURS)].find(c => !taken.has(c)) || want;
        taken.add(free);
        mine = free;
    }
    return COLOURS[mine];
}

/** The names robots race under: a copy of another slot's robot is told apart by its version or as the saved card. */
function slotNames(): string[] {
    const names = slots.map((s, i) => robotName(s.code, i));
    return names.map((name, i) => {
        const twins = names.map((n, j) => n === name && slots[j].code.trim() ? j : -1).filter(j => j >= 0);
        if (twins.length < 2) return name;
        const version = programField(slots[i].code, 'version');
        if (version && twins.every(j => j === i || programField(slots[j].code, 'version') !== version)) return `${name} v${version}`;
        if (slots[i].fromCard && twins.filter(j => slots[j].fromCard).length === 1) return `${name} (saved card)`;
        return `${name} (${twins.indexOf(i) + 1})`;
    });
}

function renderSlots() {
    const box = $('slots');
    box.innerHTML = '';
    slots.forEach((slot, i) => {
        const div = document.createElement('div');
        div.className = 'slot';
        div.style.setProperty('--slot-colour', slotColour(i));
        div.innerHTML = `
            <div class="slot-head">
                <span class="slot-name"></span>
                <span class="language"></span>
                <select class="sample"><option value="">Load sample…</option>${sampleOptions()}</select>
                <label class="button" title="Load a robot from a robot card image">Load card<input type="file" accept=".png,.jpg,.jpeg,.webp,image/*" hidden></label>
                <button class="card" title="Download this robot as a card image, with its code stored in the card's code strip">Save card</button>
            </div>
            <textarea aria-label="Robot code" placeholder="Empty: load a sample or a robot card. An empty robot doesn't play."></textarea>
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
        const errorLine = /\bline (\d+)\b/.exec(slot.error);
        if (errorLine) requestAnimationFrame(() => CodeEditor.goToLine(text, +errorLine[1]));   // show the line the error names
        text.addEventListener('input', () => {
            slot.code = text.value; slot.error = ''; error.textContent = '';
            if (!slots.some(s => s.code.trim() && s.error)) $('launch-error').textContent = '';   // its "can't play" summary is out of date
            name.textContent = robotName(slot.code, i);
            showLanguage();
            document.querySelectorAll<HTMLElement>('#slots .slot').forEach((d, k) => d.style.setProperty('--slot-colour', slotColour(k)));
            saveSlots();
        });
        (div.querySelector('.sample') as HTMLSelectElement).addEventListener('change', async (event) => {
            const file = (event.target as HTMLSelectElement).value;
            if (!file) return;
            if (!okToReplace(slot)) { (event.target as HTMLSelectElement).value = ''; return; }
            PlayStats.track('sample_load', { sample: file.replace(/^Samples\//, '') });
            try { slot.code = await fetchSample(file); slot.loaded = slot.code; slot.fromCard = false; slot.error = ''; }
            catch (e) { slot.error = `${(e as Error).message} (open the game from its web site, or a local web server, not from a file)`; }
            saveSlots(); renderSlots();
        });
        (div.querySelector('input[type=file]') as HTMLInputElement).addEventListener('change', async (event) => {
            const file = (event.target as HTMLInputElement).files?.[0];
            if (!file) return;
            (event.target as HTMLInputElement).value = '';
            if (!okToReplace(slot)) return;
            const loaded = await loadCard(file);
            if (loaded.ok) { slot.code = loaded.code; slot.loaded = slot.code; slot.fromCard = true; slot.error = ''; }
            else slot.error = loaded.reason;
            PlayStats.track('card_load', { ok: loaded.ok });
            saveSlots(); renderSlots();
        });
        (div.querySelector('.card') as HTMLButtonElement).addEventListener('click', async () => {
            try { await saveCard(slot.code, i); slot.error = ''; PlayStats.track('card_save', { language: isPython(slot.code) ? 'python' : 'javascript' }); }
            catch (e) { slot.error = (e as Error).message; }
            error.textContent = slot.error;
        });
        box.appendChild(div);
    });
    ($('add-robot') as HTMLButtonElement).disabled = slots.length >= MAX_ROBOTS;
}

/** Adds an empty robot slot, to load a sample or a card into. The very first robot is Lesson 0, in Python. */
async function addRobot() {
    if (slots.length >= MAX_ROBOTS) return;
    let code = '';
    if (slots.length === 0) { try { code = await fetchSample(FIRST_ROBOT); } catch (e) { code = ''; } }
    slots.push({ code, error: '', loaded: code, fromCard: false });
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
}

let runners: Runner[] = [];
let seedText = '';
let target = 0;           // the tick the arena is playing to
let busy = false;
let stopped = true;
let lastFrame = 0;

/** The arena's shared dungeon, if more than one robot is playing. */
function sharedWorld(): World | null {
    const w = runners.length ? runners[0].expedition.dungeon : null;
    return w && w.shared ? w : null;
}

const TOGETHER_STORE = 'descent.together';
const TEAM_STORE = 'descent.team';
let together = false;   // how the robots on screen were launched: in one dungeon ...
let team = false;       // ... and as an expedition team

/**
 * Plays every robot in the workshop. Each robot has its own copy of the
 * seed's dungeon, the same for every robot whatever its slot, so the scores
 * compare the programs alone. With Share one dungeon ticked, two or more go
 * down one dungeon together, on one clock; with Expedition team ticked, they
 * also share one map, a radio and one score.
 */
async function launch() {
    again = seed => { ($('seed') as HTMLInputElement).value = seed; launch(); };
    watching = false;
    $('launch-error').textContent = '';
    const typed = ($('seed') as HTMLInputElement).value.trim();
    seedText = typed || randomSeedText();
    const url = new URL(location.href);
    url.searchParams.delete('seed'); url.searchParams.set('dungeon', seedText);
    for (const old of ['mode', 'rivals']) url.searchParams.delete(old);
    const share = ($('together') as HTMLInputElement).checked;
    const asTeam = ($('team') as HTMLInputElement).checked;
    if (share) url.searchParams.set('together', '1'); else url.searchParams.delete('together');
    if (asTeam) url.searchParams.set('team', '1'); else url.searchParams.delete('team');
    history.replaceState(null, '', url.toString());

    const ready = slots.filter(s => s.code.trim());
    if (ready.length === 0) { $('launch-error').textContent = 'Add a robot first.'; location.hash = 'workshop'; return; }
    if (asTeam && ready.length < 2) { $('launch-error').textContent = 'An expedition team needs two or more robots: add another, or untick Expedition team.'; location.hash = 'workshop'; return; }
    team = asTeam;
    together = team || share && ready.length > 1;
    const world = together ? new World(seedText, { team }) : null;
    ($('launch') as HTMLButtonElement).disabled = true;
    $('launch-error').textContent = ''; $('launch-status').textContent = 'Starting…';
    try { await monstersReady; } catch (e) { $('launch-status').textContent = ''; $('launch-error').textContent = `${(e as Error).message} (open the game from its web site, or a local web server)`; ($('launch') as HTMLButtonElement).disabled = false; location.hash = 'workshop'; return; }
    stopAll();
    const loaded: Runner[] = [];
    for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (!slot.code.trim()) continue;
        try {
            const bot = await SandboxedBot.load(slot.code, hashSeed(seedText));
            const name = slotNames()[i];   // now: a sample may have finished loading while the bots before it started
            const expedition = new Expedition(name, seedText, bot, world ? { dungeon: world } : {});
            expedition.colour = slotColour(i);
            loaded.push({ expedition, code: slot.code, colour: expedition.colour, view: document.createElement('div') });
            slot.error = '';
        } catch (e) {
            slot.error = `${robotName(slot.code, i)} can't play: ${(e as Error).message}`;
        }
    }
    renderSlots();
    ($('launch') as HTMLButtonElement).disabled = false;
    $('launch-error').textContent = ''; $('launch-status').textContent = '';
    if (loaded.length === 0) { $('launch-error').textContent = 'No robot could start: see the messages above.'; location.hash = 'workshop'; return; }
    // A race with a robot that can't play would quietly leave it out: fix it first.
    const broken = slots.filter(s => s.code.trim() && s.error);
    if (broken.length) {
        for (const r of loaded) r.expedition.bot.stop();
        const names = broken.map(s => robotName(s.code, slots.indexOf(s)));
        $('launch-error').textContent = `${names.join(' and ')} can't play (see ${broken.length > 1 ? 'their messages' : 'its message'} above). Fix ${broken.length > 1 ? 'them' : 'it'}, or clear ${broken.length > 1 ? 'their' : 'its'} code, then Launch again.`;
        location.hash = 'workshop';
        return;
    }
    startArena(loaded);
    location.hash = 'dungeon';
}

/** Launches the race again: the workshop's robots, or the sample robots after Watch a descent. */
let again: (seed: string) => void = () => {};
/** True while the arena shows the sample robots (they unlock no tutorials and keep no records). */
let watching = false;
const WATCH_SAMPLES = ['Samples/lessons/lesson5-warden-breaker.js', 'Samples/delver.js', 'Samples/sneak.js', 'Samples/brawler.js'];
const WATCH_COLOURS = ['#4cc9f0', '#f4a261', '#b5e48c', '#e76f51'];

/** Watch a descent: four sample robots, each in its own copy of a new dungeon, leaving the workshop as it is. */
async function watchSamples(seed = '') {
    again = s => watchSamples(s);
    seedText = seed || randomSeedText();
    location.hash = 'dungeon';
    $('arena-empty').hidden = true;
    $('arena-status').hidden = false;
    $('arena-status').textContent = 'Starting the sample robots…';
    try {
        await monstersReady;
        const codes = await Promise.all(WATCH_SAMPLES.map(fetchSample));
        stopAll();
        const loaded: Runner[] = [];
        for (let i = 0; i < codes.length; i++) {
            const bot = await SandboxedBot.load(codes[i], hashSeed(seedText));
            const expedition = new Expedition(robotName(codes[i], i), seedText, bot, {});
            expedition.colour = WATCH_COLOURS[i];
            expedition.tutorialsInFeed = false;
            loaded.push({ expedition, code: codes[i], colour: expedition.colour, view: document.createElement('div') });
        }
        watching = true;
        together = team = false;
        startArena(loaded);
    } catch (e) {
        $('arena-status').innerHTML = `The sample robots could not start: ${escapeHTML((e as Error).message)} (open the game from its web site, or a local web server). <a href="#workshop">Back to the workshop</a>`;
    }
}

function startArena(list: Runner[]) {
    runners = list;
    runStarted = performance.now();
    PlayStats.track('run_start', { kind: watching ? 'sample' : 'workshop', together: together,
        ...PlayStats.describeRobots(list.map(r => r.code), isPython) });
    target = 0; stopped = false; busy = false;
    // A new race doesn't start paused.
    if (isPaused()) { ($('speed') as HTMLInputElement).value = resumeAt; showSpeed(); }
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
    $('arena-empty').hidden = true;
    $('arena-status').hidden = true;
    $('arena').hidden = false;
    showRaceControls();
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
    // Paused at the slider's left end, or while another screen is shown.
    if (busy || isPaused() || currentScreen !== 'dungeon') return;
    busy = true;
    advance(dt).then(() => { busy = false; render(); });
}

async function advance(dt: number) {
    const alive = runners.filter(r => !r.expedition.ended).map(r => r.expedition);
    if (alive.length === 0) return;
    const speed = speedSetting();
    const fast = speed === 'max';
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
        while (!world.ended && world.time < target && performance.now() < deadline) await world.step();
    } else await Promise.all(alive.map(async e => {
        while (!e.ended && e.time < target && performance.now() < deadline) await e.step();
    }));
}

function render() {
    const showPlans = true, showLabels = true;
    const shownTick = runners.length ? Math.min(...runners.map(r => r.expedition.ended ? Infinity : r.expedition.time)) : 0;
    $('tick').textContent = Number.isFinite(shownTick) ? `Tick ${Math.round(shownTick).toLocaleString()}` : 'Finished';
    for (const r of runners) renderView(r, showPlans, showLabels);
    checkTutorials();
    renderLeaderboard();
    const finished = runners.length > 0 && runners.every(r => r.expedition.ended);
    for (const id of ['stop']) ($(id) as HTMLButtonElement).disabled = finished;
    if (finished && $('results').hidden) showResults();
}

function statusOf(e: Expedition): string {
    if (e.ended) return { stranded: 'Stranded', destroyed: 'Destroyed', halted: 'Program stopped', stuck: 'Stuck', time: 'Out of time' }[e.ended.reason];
    if (e.onStation) return 'On a Station';
    return `Depth ${e.depth}`;
}

function renderView(r: Runner, showPlans: boolean, showLabels: boolean) {
    const e = r.expedition, v = r.view;
    const fast = speedSetting() === 'max';
    drawLevel(v.querySelector('canvas.level') as HTMLCanvasElement, e, r.colour, showPlans, fast ? Infinity : target, showLabels);
    drawGauge(v.querySelector('canvas.gauge') as HTMLCanvasElement, e, r.colour);
    const say = (text: string) => isPython(r.code) ? pythonize(text) : text;
    const status = v.querySelector('.status') as HTMLElement;
    const last = e.log[e.log.length - 1];
    status.textContent = e.ended ? say(e.ended.text)
        : `${e.shown && e.shown.note ? `${e.shown.note} · ` : ''}${last ? say(last.text) : 'Starting'} · next Station: Depth ${e.nextStation}`;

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
        `Armor <strong>${stats.armor}</strong> · Speed ${stats.bulk} ticks/step · Banked <strong>${e.wealth}</strong>` +
        (e.credits || e.trade.sold ? ` · Credits <strong>${e.credits}</strong>` : '') + (team ? '' : ` · Score <strong>${e.score}</strong>`) +
        (e.kills.length ? ` · ${e.kills.length} monster${e.kills.length > 1 ? 's' : ''} destroyed` : '');
    (v.querySelector('.feed') as HTMLElement).innerHTML = e.feed.slice(-4).reverse()
        .map(f => `<div class="${f.kind}">${f.time.toLocaleString()}: ${escapeHTML(say(f.text))}</div>`).join('');
    (v.querySelector('.log') as HTMLElement).innerHTML = e.log.slice(-8).reverse()
        .map(l => `<div>${l.time.toLocaleString()} ${escapeHTML(say(l.text))}</div>`).join('');

    const recap = v.querySelector('.recap') as HTMLElement;
    if (e.ended && recap.hidden) {
        const { lines, tip: jsTip } = e.recap();
        const tip = isPython(r.code) ? pythonize(jsTip) : jsTip;
        recap.innerHTML = `<div class="ended">${escapeHTML(say(e.ended.text))}</div>
            <div>Depth <strong>${e.depth}</strong> · Banked <strong>${e.wealth}</strong>${team ? '' : ` · Score <strong>${e.score}</strong> (${e.wealth} + ${e.rules.depthScore} × ${e.deepest}²${e.wardensPassed ? ` + ${e.rules.wardenBonus} × ${e.wardensPassed} Warden${e.wardensPassed > 1 ? 's' : ''} passed` : ''})${e.unpaidWarden ? ` <span class="muted">· no Warden bonus for ${escapeHTML(e.unpaidWarden.names)} (Depth ${e.unpaidWarden.depth}): it didn't reach the Station below it, on Depth ${e.unpaidWarden.station}</span>` : ''}`}</div>
            ${lines.map(l => `<div>${escapeHTML(l)}</div>`).join('')}
            <div class="tip">Tip: ${escapeHTML(tip)}</div>`;
        recap.hidden = false;
    }
}

function renderLeaderboard() {
    if (team) return renderTeam();
    const sorted = [...runners].sort((a, b) => b.expedition.score - a.expedition.score);
    $('leaderboard').innerHTML = `<tr><th>Robot</th><th>Depth</th><th>Energy</th><th>Carrying</th><th>Banked</th><th>Score</th><th>Status</th></tr>` +
        sorted.map(r => {
            const e = r.expedition;
            return `<tr><td><span class="swatch" style="background:${r.colour}"></span>${escapeHTML(e.name)}</td><td>${e.depth}</td><td>${e.energy}</td><td>${e.carriedWorth}</td><td>${e.wealth}</td><td><strong>${e.score}</strong></td><td>${statusOf(e)}</td></tr>`;
        }).join('');
}

/** An expedition team's table: one score, and what each robot has done for it. */
function renderTeam() {
    const w = runners[0].expedition.dungeon;
    $('leaderboard').innerHTML = `<tr><th>Robot</th><th>Depth</th><th>Energy</th><th>Carrying</th><th>Banked</th><th>Team score</th><th>Status</th></tr>` +
        runners.map(r => {
            const e = r.expedition;
            return `<tr><td><span class="swatch" style="background:${r.colour}"></span>${escapeHTML(e.name)}</td><td>${e.depth}</td><td>${e.energy}</td><td>${e.carriedWorth}</td><td>${e.wealth}</td><td></td><td>${statusOf(e)}</td></tr>`;
        }).join('') +
        `<tr class="team"><td>The team</td><td>${w.teamDepth}</td><td></td><td></td><td>${w.teamWealth}</td><td>${w.teamScore}</td><td></td></tr>`;
}

/** How a team's score adds up. */
function teamSum(w: World): string {
    const r = DescentRules, n = w.teamWardensPassed;
    return `${w.teamWealth} banked + ${r.depthScore} × ${w.teamDepth}² for the deepest robot${n ? ` + ${r.wardenBonus} × ${n} Warden${n > 1 ? 's' : ''} passed` : ''}`;
}

let runStarted = 0;   // when the race started (performance.now()), for PlayStats

function showResults() {
    const ends: { [reason: string]: number } = {};
    for (const r of runners) { const why = r.expedition.ended ? r.expedition.ended.reason : 'unknown'; ends[why] = (ends[why] || 0) + 1; }
    PlayStats.track('run_end', { kind: watching ? 'sample' : 'workshop', together: together, robots: runners.length,
        depths: runners.map(r => r.expedition.depth).sort((a, b) => b - a),
        scores: runners.map(r => r.expedition.score).sort((a, b) => b - a),
        ...ends, seconds: Math.round((performance.now() - runStarted) / 1000) });
    PlayStats.askFeedback('run_end', watching ? 'How was watching that descent?' : 'How did that descent go?');
    if (!watching) for (const r of runners) noteMet(r.expedition.metKinds);
    if (!watching) for (const r of runners) noteFound([...r.expedition.itemsSeen, ...r.expedition.items.map(i => i.name), ...r.expedition.vault.map(i => i.name)]);
    markNewTreasury();
    // A robot's record is its own work: a team run, on a shared map, doesn't count.
    if (!watching && !team) for (const r of runners) noteRecord(r.code, { depth: r.expedition.depth, banked: r.expedition.wealth, score: r.expedition.score, seed: seedText, calm: false });
    const sorted = [...runners].sort((a, b) => b.expedition.score - a.expedition.score);
    const box = $('results');
    const top = sorted.filter(r => r.expedition.score === sorted[0].expedition.score);
    const w = runners[0].expedition.dungeon;
    const headline = team ? `The team scored ${w.teamScore}` : runners.length < 2 ? 'Expedition over' : top.length > 1 ? `A tie: ${top.map(r => escapeHTML(r.expedition.name)).join(' and ')}` : `${escapeHTML(sorted[0].expedition.name)} wins`;
    const how = team ? `${teamSum(w)}.` : runners.length < 2 ? '' : together ? 'They shared one dungeon: who went where first counts too.' : 'Each robot had its own copy of the dungeon, so this compares the programs alone.';
    const table = team
        ? `<table><tr><th>Robot</th><th>Depth</th><th>Banked</th><th>How it ended</th></tr>
        ${runners.map(r => `<tr><td>${escapeHTML(r.expedition.name)}</td><td>${r.expedition.depth}</td><td>${r.expedition.wealth}</td><td>${escapeHTML(endedBrief(r))}</td></tr>`).join('')}</table>`
        : `<table><tr><th></th><th>Robot</th><th>Depth</th><th>Banked</th><th>Score</th><th>How it ended</th></tr>
        ${sorted.map(r => `<tr><td>${1 + sorted.filter(o => o.expedition.score > r.expedition.score).length}</td><td>${escapeHTML(r.expedition.name)}</td><td>${r.expedition.depth}</td><td>${r.expedition.wealth}</td><td><strong>${r.expedition.score}</strong></td><td>${escapeHTML(endedBrief(r))}</td></tr>`).join('')}</table>`;
    box.innerHTML = `<h3>${headline} in <strong>${escapeHTML(seedText)}</strong></h3>${how ? `<p class="muted">${how}</p>` : ''}
        ${table}
        <div class="row"><button id="again" class="primary">Again in the same dungeon</button><button id="again-new">Again in a new dungeon</button></div>`;
    box.hidden = false;
    $('again').addEventListener('click', () => again(seedText));
    $('again-new').addEventListener('click', () => again(''));
}

/** How a run ended, for the results table: a program error is only named (its robot's summary below quotes it). */
function endedBrief(r: Runner): string {
    const e = r.expedition, line = /\bline (\d+)\b/.exec(e.lastFailure);
    if (e.ended!.reason === 'halted') return `Stopped on Depth ${e.depth}: a program error${line ? ` on line ${line[1]}` : ''}, every turn (see its summary)`;
    return isPython(r.code) ? pythonize(e.ended!.text) : e.ended!.text;
}

/** The race waits while another screen is shown; a robot's program error shows under its code in the workshop. */
function leftDungeon() {
    // A robot whose program raised an error: show the error under its code, at the line it names.
    let shown = false;
    for (const r of runners) {
        const e = r.expedition, error = e.ended?.reason === 'halted' ? e.lastFailure : e.firstError;
        const slot = slots.find(s => s.code === r.code);
        if (slot && error && /\bline \d+\b/.test(error)) { slot.error = `${e.name}: ${error}`; shown = true; }
    }
    if (shown) renderSlots();
}

// --------------------------------------------------------------- tutorials
// Arriving on a new challenge's depth unlocks that part of the Tutorials
// page: the deepest level any of the player's robots has reached.

function checkTutorials() {
    if (watching) return;
    const before = deepestDepth();
    for (const r of runners) noteDepth(r.expedition.depth);
    if (deepestDepth() !== before) markNewTutorials();
}

// ---------------------------------------------------------------- screens
// The page has four screens, picked by the address bar's #home, #workshop,
// #dungeon or #help (or the id of something on one, such as a heading of How to play).

const SCREENS = ['home', 'workshop', 'dungeon', 'help'];
let currentScreen = '';

function showScreen() {
    const hash = decodeURIComponent(location.hash.slice(1));
    let name = SCREENS.includes(hash) ? hash : hash === 'arena' ? 'dungeon' : '';
    const target = !name && hash ? document.getElementById(hash) : null;
    if (target) name = (target.closest('.screen') as HTMLElement | null)?.id.replace('screen-', '') || '';
    if (!name) name = new URL(location.href).searchParams.has('dungeon') || new URL(location.href).searchParams.has('seed') ? 'workshop' : 'home';
    if (currentScreen === 'dungeon' && name !== 'dungeon') leftDungeon();
    document.querySelectorAll<HTMLElement>('.screen').forEach(s => s.hidden = s.id !== 'screen-' + name);
    document.querySelectorAll<HTMLAnchorElement>('.site-nav a[data-screen]').forEach(a => a.toggleAttribute('aria-current', a.dataset.screen === name));
    if (name === 'dungeon') { $('arena-empty').hidden = runners.length > 0 || !$('arena-status').hidden; $('arena').hidden = !runners.length; }
    const changed = name !== currentScreen;
    if (changed) PlayStats.track('screen', { name: name });
    currentScreen = name;
    showRaceControls();
    if (target) target.scrollIntoView();
    else if (changed) window.scrollTo(0, 0);
}

/** The race controls ride in the floating header, under the tabs, while The Dungeon shows a race. */
function showRaceControls() {
    const bar = $('race-controls'), header = document.querySelector('.topbar');
    if (header && bar.parentElement !== header) header.appendChild(bar);
    bar.hidden = currentScreen !== 'dungeon' || !runners.length;
}

// ------------------------------------------------------------------ start

// The monster programs, loaded once (Expeditions need them).
const monstersReady: Promise<void> = loadMonsters();

async function start() {
    markNewTutorials();
    markNewTreasury();
    addEventListener('hashchange', showScreen);
    showScreen();
    $('watch').addEventListener('click', () => watchSamples());
    $('watch-empty').addEventListener('click', ev => { ev.preventDefault(); watchSamples(); });
    const params = new URL(location.href).searchParams;
    const fromURL = params.get('dungeon') || params.get('seed');
    if (fromURL) ($('seed') as HTMLInputElement).value = fromURL;
    $('dice').addEventListener('click', () => { ($('seed') as HTMLInputElement).value = randomSeedText(); });
    const box = $('together') as HTMLInputElement;
    try { box.checked = params.has('together') ? params.get('together') === '1' : localStorage.getItem(TOGETHER_STORE) === '1'; } catch (e) { /* storage may be off */ }
    const teamBox = $('team') as HTMLInputElement;
    try { teamBox.checked = params.has('team') ? params.get('team') === '1' : !params.has('together') && localStorage.getItem(TEAM_STORE) === '1'; } catch (e) { /* storage may be off */ }
    if (teamBox.checked) box.checked = false;
    // The two are different ways to share a dungeon: ticking one unticks the other.
    const keepModes = () => { try { localStorage.setItem(TOGETHER_STORE, box.checked ? '1' : '0'); localStorage.setItem(TEAM_STORE, teamBox.checked ? '1' : '0'); } catch (e) { /* storage may be off */ } };
    box.addEventListener('change', () => { if (box.checked) teamBox.checked = false; keepModes(); });
    teamBox.addEventListener('change', () => { if (teamBox.checked) box.checked = false; keepModes(); });
    try {
        const stored = JSON.parse(localStorage.getItem(STORE) || 'null');
        // Empty robots don't play, and aren't kept between visits.
        const meta = JSON.parse(localStorage.getItem(META_STORE) || '[]');
        if (Array.isArray(stored)) slots = stored.map((code: any, i: number) => ({ code, error: '', loaded: meta?.[i]?.loaded ?? code, fromCard: !!meta?.[i]?.fromCard }))
            .filter((s: Slot) => typeof s.code === 'string' && s.code.trim()).slice(0, MAX_ROBOTS);
    } catch (e) { slots = []; }
    renderSlots();
    if (slots.length === 0) await addRobot();

    $('add-robot').addEventListener('click', addRobot);
    $('launch').addEventListener('click', () => launch());
    try { const v = localStorage.getItem(SPEED_STORE); if (v !== null && v !== '') ($('speed') as HTMLInputElement).value = v; } catch (e) { /* storage may be off */ }
    showSpeed();
    $('speed').addEventListener('input', showSpeed);
    document.addEventListener('keydown', ev => {
        if ($('screen-dungeon').hidden || $('arena').hidden || ev.ctrlKey || ev.metaKey || ev.altKey) return;
        const t = ev.target as HTMLElement;
        if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range'))) return;
        if (ev.key === '-' || ev.key === '[') { nudgeSpeed(-30); ev.preventDefault(); }
        else if (ev.key === '+' || ev.key === '=' || ev.key === ']') { nudgeSpeed(30); ev.preventDefault(); }
        else if (ev.key === ' ' && t.tagName !== 'BUTTON') {   // space: pause (the slider's left end), or back to the speed before
            const box = $('speed') as HTMLInputElement;
            box.value = isPaused() ? resumeAt : box.min;
            showSpeed(); ev.preventDefault();
        }
    });
    $('stop').addEventListener('click', () => {
        for (const r of runners) if (!r.expedition.ended) r.expedition.bot.stop();
        stopped = true;
    });
}

start();
