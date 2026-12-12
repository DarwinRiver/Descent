/**
 * The page: the workshop (robots and the seed), and the arena, where one
 * robot's expedition, or a race of up to four, plays out side by side.
 */

interface SampleRobot { file: string, label: string }
const SAMPLES: SampleRobot[] = [
    { file: 'Samples/delver.js', label: 'Delver (explores while it can afford to)' },
    { file: 'Samples/diver.js', label: 'Diver (goes for depth)' },
    { file: 'Samples/first-steps.js', label: 'First steps (the simplest robot)' },
];
const MAX_ROBOTS = 4;
const TICKS_PER_SECOND = 60;     // at 1×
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
                <select class="sample"><option value="">Load sample…</option>${SAMPLES.map(s => `<option value="${s.file}">${s.label}</option>`).join('')}</select>
                <label class="button">Load file<input type="file" accept=".js,.txt" hidden></label>
                <button class="remove danger">Remove</button>
            </div>
            <textarea spellcheck="false" autocomplete="off" aria-label="Robot code"></textarea>
            <div class="error"></div>`;
        const name = div.querySelector('.slot-name') as HTMLElement;
        const text = div.querySelector('textarea') as HTMLTextAreaElement;
        const error = div.querySelector('.error') as HTMLElement;
        name.textContent = robotName(slot.code, i);
        text.value = slot.code;
        error.textContent = slot.error;
        text.addEventListener('input', () => {
            slot.code = text.value; slot.error = ''; error.textContent = '';
            name.textContent = robotName(slot.code, i);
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
            try { slot.code = await fetchSample(file); slot.error = ''; }
            catch (e) { slot.error = `${(e as Error).message} (open the game from its web site, or a local web server, not from a file)`; }
            saveSlots(); renderSlots();
        });
        (div.querySelector('input[type=file]') as HTMLInputElement).addEventListener('change', async (event) => {
            const file = (event.target as HTMLInputElement).files?.[0];
            if (!file) return;
            slot.code = await file.text(); slot.error = '';
            saveSlots(); renderSlots();
        });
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

// ---------------------------------------------------------------- the arena

interface Runner {
    expedition: Expedition;
    colour: string;
    view: HTMLElement;
}

let runners: Runner[] = [];
let seedText = '';
let target = 0;           // the tick the arena is playing to
let paused = false;
let busy = false;
let stopped = true;
let skipUntil: number[] | null = null;
let lastFrame = 0;

async function launch() {
    $('launch-error').textContent = '';
    const typed = ($('seed') as HTMLInputElement).value.trim();
    seedText = typed || randomSeedText();
    const url = new URL(location.href);
    url.searchParams.set('seed', seedText);
    history.replaceState(null, '', url.toString());

    const ready = slots.filter(s => s.code.trim());
    if (ready.length === 0) { $('launch-error').textContent = 'Add a robot first.'; return; }
    ($('launch') as HTMLButtonElement).disabled = true;
    $('launch-error').textContent = 'Starting…';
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
            loaded.push({ expedition: new Expedition(name, seedText, bot), colour: robotColour(slot.code, i), view: document.createElement('div') });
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
    const speed = ($('speed') as HTMLSelectElement).value;
    const fast = speed === 'max' || skipUntil !== null;
    const slowest = Math.min(...alive.map(e => e.time));
    if (fast) target = slowest + 3000;
    else target = Math.max(target, slowest) + dt / 1000 * TICKS_PER_SECOND * Number(speed);
    const deadline = performance.now() + 30;
    await Promise.all(alive.map(async e => {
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
    drawLevel(v.querySelector('canvas.level') as HTMLCanvasElement, e, r.colour, showPlans);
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
        `Speed ${stats.bulk} ticks/step · Banked <strong>${e.wealth}</strong> · Score <strong>${e.score}</strong>`;
    (v.querySelector('.feed') as HTMLElement).innerHTML = e.feed.slice(-4).reverse()
        .map(f => `<div class="${f.kind}">${f.time.toLocaleString()}: ${escapeHTML(f.text)}</div>`).join('');
    (v.querySelector('.log') as HTMLElement).innerHTML = e.log.slice(-8).reverse()
        .map(l => `<div>${l.time.toLocaleString()} ${escapeHTML(l.text)}</div>`).join('');

    const recap = v.querySelector('.recap') as HTMLElement;
    if (e.ended && recap.hidden) {
        const { lines, tip } = e.recap();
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
    $('arena').hidden = true;
    $('setup').hidden = false;
}

function escapeHTML(text: string): string {
    return text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

// ------------------------------------------------------------------ start

async function start() {
    const fromURL = new URL(location.href).searchParams.get('seed');
    if (fromURL) ($('seed') as HTMLInputElement).value = fromURL;
    try {
        const stored = JSON.parse(localStorage.getItem(STORE) || 'null');
        if (Array.isArray(stored)) slots = stored.filter((c: any) => typeof c === 'string').slice(0, MAX_ROBOTS).map((code: string) => ({ code, error: '' }));
    } catch (e) { slots = []; }
    renderSlots();
    if (slots.length === 0) await addRobot();

    $('add-robot').addEventListener('click', addRobot);
    $('new-seed').addEventListener('click', () => { ($('seed') as HTMLInputElement).value = randomSeedText(); });
    $('launch').addEventListener('click', launch);
    $('pause').addEventListener('click', () => { paused = !paused; $('pause').textContent = paused ? 'Resume' : 'Pause'; lastFrame = performance.now(); });
    $('stop').addEventListener('click', () => {
        for (const r of runners) if (!r.expedition.ended) r.expedition.bot.stop();
        stopped = true;
        $('pause').textContent = 'Stopped';
    });
    $('back').addEventListener('click', backToWorkshop);
    $('skip-level').addEventListener('click', () => { skipUntil = runners.map(r => r.expedition.depth + 1); });
    $('show-plans').addEventListener('change', render);
    $('copy-link').addEventListener('click', async () => {
        const url = new URL(location.href);
        url.searchParams.set('seed', seedText);
        try { await navigator.clipboard.writeText(url.toString()); $('copy-link').textContent = 'Copied'; }
        catch (e) { prompt('Copy this link:', url.toString()); }
        setTimeout(() => { $('copy-link').textContent = 'Copy link'; }, 1500);
    });
}

start();
