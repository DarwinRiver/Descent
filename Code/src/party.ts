// The Party page (the robots that go down together, as cards), the Deck (cards
// to choose from, on shelves) and the workshop (the code of one card in the
// party). The party itself is `slots`, in main.ts.

/** The card open in the workshop. */
let editing: Slot | null = null;
/** Its code when it was opened, for Undo changes. */
let openedCode = '';
const EDITING_STORE = 'descent.editing';   // (session) which card, so a reload reopens it

// ----------------------------------------------------------- card pictures

interface CardPicture { url: string, blob: Blob }
const pictures = new Map<string, Promise<CardPicture>>();
const MAX_PICTURES = 60;

/** A robot's card, both sides on one picture (the front is its left half). */
function cardPicture(code: string, index = 0): Promise<CardPicture> {
    const colour = programField(code, 'colour').toLowerCase() || DEFAULT_COLOURS[index % DEFAULT_COLOURS.length];
    const record = bestRecord(code);
    const key = `${colour}|${JSON.stringify(record)}|${code}`;
    let picture = pictures.get(key);
    if (!picture) {
        picture = (async () => {
            const canvas = document.createElement('canvas');
            await Cards.draw(canvas, code, { record, colour });
            const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
            if (!blob) throw new Error("The card couldn't be made.");
            return { url: URL.createObjectURL(blob), blob };
        })();
        picture.catch(() => pictures.delete(key));
        pictures.set(key, picture);
        // Typing in the workshop makes many: let the oldest go (a picture on the page has loaded by then).
        if (pictures.size > MAX_PICTURES) {
            const [oldest, old] = pictures.entries().next().value!;
            pictures.delete(oldest);
            old.then(p => URL.revokeObjectURL(p.url), () => {});
        }
    }
    return picture;
}

/** A card's front, which turns to its back (the code): on hover with a mouse, on a tap without one. */
function cardView(name: string, picture: string | Promise<CardPicture>): HTMLElement {
    const view = document.createElement('button');
    view.type = 'button';
    view.className = 'card-view';
    view.title = 'The back of the card holds its code';
    view.setAttribute('aria-label', `Turn over the card ${name}`);
    const img = document.createElement('img');
    img.alt = `${name} robot card`;
    img.loading = 'lazy';
    if (typeof picture === 'string') img.src = picture;
    else picture.then(p => { img.src = p.url; }, e => { img.alt = `${name}: ${(e as Error).message}`; });
    view.append(img);
    view.addEventListener('click', () => { if (!matchMedia('(hover: hover)').matches) view.classList.toggle('back'); });
    return view;
}

function makeButton(text: string, label: string, act: () => void, className = ''): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text; b.className = className; b.title = label;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', act);
    return b;
}

function download(blob: Blob, filename: string) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
const fileName = (name: string, fallback: string) => name.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || fallback;

async function saveCard(code: string, index: number) {
    if (!code.trim()) throw new Error('There is no code to put on a card.');
    download((await cardPicture(code, index)).blob, `${fileName(robotName(code, index), 'robot')}-card.png`);
    PlayStats.track('card_save', { language: isPython(code) ? 'python' : 'javascript' });
}

function say(id: string, text: string, bad = false) {
    $(id).textContent = text;
    $(id).className = bad ? 'error' : 'muted';
}

// --------------------------------------------------------------- the party

const newSlot = (code: string, fromCard = false): Slot => ({ code, error: '', loaded: code, fromCard });
const languageOf = (code: string) => !code.trim() ? '' : isPython(code) ? 'Python' : 'JavaScript';

/** Shows the party's cards again, on whichever page is open. */
function renderSlots() {
    showCrew();
    if (currentScreen === 'party') renderParty();
    else if (currentScreen === 'workshop') renderWorkshop();
    else if (currentScreen === 'deck') markDeck();
}

function renderParty() {
    const names = slotNames();
    $('party').replaceChildren(...slots.map((slot, i) => {
        const li = document.createElement('li');
        li.className = 'party-card';
        li.style.setProperty('--slot-colour', slotColour(i));
        const head = document.createElement('div');
        head.className = 'party-head';
        const name = document.createElement('strong');
        name.textContent = names[i];
        const language = document.createElement('span');
        language.className = 'language';
        language.textContent = languageOf(slot.code);
        head.append(name, language);
        const tools = document.createElement('div');
        tools.className = 'card-tools';
        tools.append(
            makeButton('Edit', `Edit ${names[i]}'s code in the workshop`, () => openWorkshop(slot), 'edit'),
            makeButton('Save card', `Download ${names[i]} as a card picture, with its code in it`, () => {
                saveCard(slot.code, i).then(() => { slot.loaded = slot.code; saveSlots(); }, e => say('party-note', (e as Error).message, true));
            }, 'save-card'),
            makeButton('Remove', `Remove ${names[i]} from the party`, () => { if (removeFromParty(slot)) { say('party-note', ''); renderSlots(); } }, 'remove'));
        if (slot.code.trim()) li.append(cardView(names[i], cardPicture(slot.code, i)));
        else {
            const blank = document.createElement('p');
            blank.className = 'card-blank muted';
            blank.textContent = "This card has no code, so it won't go down. Edit it, or remove it.";
            li.append(blank);
        }
        li.append(head, tools);
        if (slot.error) {
            const error = document.createElement('div');
            error.className = 'error';
            error.textContent = slot.error;
            li.append(error);
        }
        return li;
    }));
    $('party-add').hidden = slots.length >= MAX_ROBOTS;
}

/** Puts a robot in the party. False if the party is full. */
function addToParty(code: string, fromCard = false): boolean {
    if (slots.length >= MAX_ROBOTS) return false;
    slots.push(newSlot(code, fromCard));
    saveSlots();
    return true;
}

/** Takes a robot out of the party, asking first if its code has unsaved changes. */
function removeFromParty(slot: Slot): boolean {
    const i = slots.indexOf(slot);
    if (i < 0) return false;
    if (slot.code.trim() && slot.code !== slot.loaded
        && !confirm(`Remove ${robotName(slot.code, i)}? Your changes to its code will be lost. (Save card first to keep them.)`)) return false;
    slots.splice(i, 1);
    if (editing === slot) editing = null;
    saveSlots();
    return true;
}

/** Reads robot card pictures. Gives each one's code, and says which couldn't be read. */
async function readCards(files: File[]): Promise<{ codes: string[], problems: string[] }> {
    const codes: string[] = [], problems: string[] = [];
    for (const file of files) {
        const card = await loadCard(file);
        PlayStats.track('card_load', { ok: card.ok });
        if (card.ok) codes.push(card.code); else problems.push(`${file.name}: ${card.reason}`);
    }
    return { codes, problems };
}

/** The files picked in a file box, which is emptied so the same file can be picked again. */
function pickedFiles(event: Event): File[] {
    const box = event.target as HTMLInputElement, files = [...(box.files || [])];
    box.value = '';
    return files;
}

async function importToParty(files: File[]) {
    if (!files.length) return;
    const { codes, problems } = await readCards(files);
    const added = codes.filter(code => addToParty(code, true)).length;
    if (added < codes.length) problems.push(`Only ${added} of ${codes.length} cards fit: a party holds ${MAX_ROBOTS} robots.`);
    say('party-note', problems.join(' ') || `Added ${added === 1 ? robotName(codes[0], 0) : `${added} robots`}.`, problems.length > 0);
    renderSlots();
}

const NEW_ROBOT = {
    py: `# My robot
#
# @name New robot
# @description Say what your robot does.
# @designer
# @version 1
from descent import *

def run(my):
    return gear_up(my) or recharge(my) or head_down(my)
`,
    js: `// My robot
//
// @name New robot
// @description Say what your robot does.
// @designer
// @version 1

function run(myData) {
    return gearUp(myData) || recharge(myData) || headDown(myData);
}
`,
};

// ---- the whole party: the sample one, and party files

/** Replaces the whole party, asking first if any robot has unsaved changes. */
function replaceParty(codes: string[], name: string): boolean {
    const edited = slots.filter(s => s.code.trim() && s.code !== s.loaded).map(s => robotName(s.code, slots.indexOf(s)));
    if (edited.length && !confirm(`Replace your party? Your changes to ${edited.join(' and ')} will be lost. (Save card first to keep them.)`)) return false;
    slots = codes.slice(0, MAX_ROBOTS).map(code => newSlot(code));
    editing = null;
    setPartyName(name);
    saveSlots(); renderSlots();
    return true;
}

const PARTY_NAME_STORE = 'descent.partyName';
function setPartyName(name: string) {
    ($('party-name') as HTMLInputElement).value = name;
    try { localStorage.setItem(PARTY_NAME_STORE, name); } catch (e) { /* storage may be off */ }
}

async function loadSampleParty() {
    try {
        const codes = await Promise.all(TEAM_ROLES.map(([file]) => fetchSample(`Samples/team/${file}.py`)));
        if (replaceParty(codes, 'Sample party')) say('party-note', 'The sample party is ready: press Launch.');
    } catch (e) { say('party-note', `${(e as Error).message} (open the game from its web site, or a local web server, not from a file)`, true); }
}

function saveParty() {
    const codes = crew().map(s => s.code);
    if (!codes.length) { say('party-note', 'Add a robot first.', true); return; }
    const name = ($('party-name') as HTMLInputElement).value.trim() || 'My party';
    download(new Blob([JSON.stringify({ game: 'Descent', kind: 'party', name, robots: codes }, null, 1)], { type: 'application/json' }), `${fileName(name, 'party')}.party.json`);
    for (const s of slots) s.loaded = s.code;
    saveSlots();
}

async function openParty(file: File | undefined) {
    if (!file) return;
    let party: any = null;
    try { party = JSON.parse(await file.text()); } catch (e) { /* not a party file */ }
    const robots = party?.game === 'Descent' && party.kind === 'party' && Array.isArray(party.robots)
        ? party.robots.filter((code: any) => typeof code === 'string' && code.trim()) : [];
    if (!robots.length) { say('party-note', `${file.name} isn't a Descent party file.`, true); return; }
    const name = String(party.name || 'My party').slice(0, 60);
    if (replaceParty(robots, name)) say('party-note', `Opened ${name}. Read the code of robots you didn't write before you launch them.`);
}

// ------------------------------------------------------------ the workshop

/** Opens a card of the party in the workshop. */
function openWorkshop(slot: Slot) {
    editing = slot;
    openedCode = slot.code;
    try { sessionStorage.setItem(EDITING_STORE, String(slots.indexOf(slot))); } catch (e) { /* storage may be off */ }
    if (currentScreen === 'workshop') renderWorkshop(); else location.hash = 'workshop';
}

/** The card to edit when the workshop is opened by a link or a reload: the last one open, or the only one. */
function findEditing(): boolean {
    if (editing && slots.includes(editing)) return true;
    let last = -1;
    try { last = Number(sessionStorage.getItem(EDITING_STORE) ?? -1); } catch (e) { /* storage may be off */ }
    editing = slots[last] || (slots.length === 1 ? slots[0] : null);
    if (editing) openedCode = editing.code;
    return !!editing;
}

let previewTimer = 0;
function drawPreview(slot: Slot) {
    const i = slots.indexOf(slot);
    if (!slot.code.trim()) { $('ws-preview').replaceChildren(); return; }
    const picture = cardPicture(slot.code, i);
    picture.then(() => { if (editing === slot) $('ws-preview').replaceChildren(cardView(robotName(slot.code, i), picture)); },
        e => { if (editing === slot) $('ws-preview').textContent = (e as Error).message; });
}

function renderWorkshop() {
    const slot = editing;
    if (!slot) return;
    const i = slots.indexOf(slot);
    const box = $('ws-editor'), error = $('ws-error');
    box.style.setProperty('--slot-colour', slotColour(i));
    const text = document.createElement('textarea');
    text.setAttribute('aria-label', 'Robot code');
    text.placeholder = 'Empty: write a program, or load a sample or a robot card.';
    text.value = slot.code;
    box.replaceChildren(text);
    box.replaceChildren(CodeEditor.attach(text));   // attach() moves the textarea into the editor
    const showHead = () => {
        $('ws-name').textContent = robotName(slot.code, i);
        $('ws-language').textContent = languageOf(slot.code);
        ($('ws-undo') as HTMLButtonElement).disabled = slot.code === openedCode;
    };
    showHead();
    drawPreview(slot);
    error.textContent = slot.error;
    const errorLine = /\bline (\d+)\b/.exec(slot.error);
    if (errorLine) requestAnimationFrame(() => CodeEditor.goToLine(text, +errorLine[1]));   // show the line the error names
    text.addEventListener('input', () => {
        slot.code = text.value; slot.error = ''; error.textContent = '';
        if (!slots.some(s => s.code.trim() && s.error)) launchNote('', '');   // its "can't play" summary is out of date
        showHead();
        box.style.setProperty('--slot-colour', slotColour(i));
        saveSlots();
        clearTimeout(previewTimer);
        previewTimer = window.setTimeout(() => drawPreview(slot), 500);
    });
}

/** Puts other code in the card open in the workshop, asking first if its own has unsaved changes. */
function replaceEdited(code: string, fromCard: boolean) {
    const slot = editing;
    if (!slot) return;
    slot.code = slot.loaded = code;
    slot.fromCard = fromCard;
    slot.error = '';
    saveSlots(); renderSlots();
}

function setUpWorkshop() {
    const sample = $('ws-sample') as HTMLSelectElement;
    sample.insertAdjacentHTML('beforeend', sampleOptions());
    sample.addEventListener('change', async () => {
        const file = sample.value;
        sample.value = '';
        if (!file || !editing || !okToReplace(editing)) return;
        PlayStats.track('sample_load', { sample: file.replace(/^Samples\//, '') });
        try { replaceEdited(await fetchSample(file), false); }
        catch (e) { $('ws-error').textContent = `${(e as Error).message} (open the game from its web site, or a local web server, not from a file)`; }
    });
    $('ws-load').addEventListener('change', async event => {
        const [file] = pickedFiles(event);
        if (!file || !editing || !okToReplace(editing)) return;
        const card = await loadCard(file);
        PlayStats.track('card_load', { ok: card.ok });
        if (card.ok) replaceEdited(card.code, true); else $('ws-error').textContent = card.reason;
    });
    $('ws-save').addEventListener('click', () => {
        const slot = editing;
        if (slot) saveCard(slot.code, slots.indexOf(slot)).then(() => { slot.loaded = slot.code; saveSlots(); }, e => { $('ws-error').textContent = (e as Error).message; });
    });
    $('ws-undo').addEventListener('click', () => {
        if (!editing || !confirm('Undo every change since you opened this card?')) return;
        editing.code = openedCode; editing.error = '';
        saveSlots(); renderSlots();
    });
    $('ws-launch').addEventListener('click', () => launch());
}

// ---------------------------------------------------------------- the deck

const TEAM_ROLES: [string, string][] = [['scout', 'Scout'], ['fighter', 'Fighter'], ['hauler', 'Hauler'], ['supplier', 'Supplier']];
interface Shelf { id: string, name: string, about: string, files: string[] }
/** (A function: LESSONS is in main.ts, which loads after this.) */
const deckShelves = (): Shelf[] => [
    { id: 'team', name: 'Team roles', about: 'Each does one job for the party, and answers its calls. All four together make the sample party.', files: TEAM_ROLES.map(([f]) => `Samples/team/${f}`) },
    { id: 'all-round', name: 'All-rounders', about: 'Robots that can go down alone, each with its own way of doing it.', files: ['delver', 'diver', 'sneak', 'brawler', 'first-steps'].map(f => `Samples/${f}`) },
    { id: 'lessons', name: 'Lessons', about: 'Start here to write a robot of your own. Each lesson is the one before it plus one new skill.', files: LESSONS.map(([f]) => `Samples/lessons/${f}`) },
];

const MINE_STORE = 'descent.myCards';
function myCards(): string[] {
    try { const kept = JSON.parse(localStorage.getItem(MINE_STORE) || '[]'); return Array.isArray(kept) ? kept.filter(c => typeof c === 'string') : []; } catch (e) { return []; }
}
function keepMyCards(codes: string[]): boolean {
    try { localStorage.setItem(MINE_STORE, JSON.stringify(codes)); return true; } catch (e) { return false; }
}
/** Puts cards on the player's own shelf; a card already there isn't added twice. */
function addToMine(codes: string[]): string {
    const kept = myCards(), fresh = [...new Set(codes)].filter(c => c.trim() && !kept.includes(c));
    if (!fresh.length) return 'Already in My cards.';
    if (!keepMyCards([...kept, ...fresh])) return "This browser couldn't keep the card: its storage is full or turned off. Save the card to your computer instead.";
    return `Added ${fresh.length === 1 ? robotName(fresh[0], 0) : `${fresh.length} cards`} to My cards.`;
}

const LANGUAGE_STORE = 'descent.deckLanguage';
let deckLanguage: 'py' | 'js' = 'py';
let deckShelf = '';                       // the shelf picked ('' for all)
let deckWhere: '' | 'in' | 'out' = '';    // only cards in the party, or only those not in it

const nameOnCard = (code: string) => robotName(code, 0);
const inParty = (name: string) => slots.filter(s => s.code.trim() && nameOnCard(s.code) === name);

function deckCard(code: string, shelf: string, picture: string | Promise<CardPicture>, extra: HTMLElement[]): HTMLElement {
    const info = Cards.describe(code), name = nameOnCard(code);
    const li = document.createElement('li');
    li.className = 'deck-card';
    li.dataset.name = name;
    li.dataset.text = [name, info.fields.description || info.tagline, info.fields.designer, shelf, ...info.traits].join(' ').toLowerCase();
    const title = document.createElement('h4');
    title.textContent = name;
    const about = document.createElement('p');
    about.textContent = info.fields.description || info.tagline || '';
    const tools = document.createElement('div');
    tools.className = 'card-tools';
    tools.append(
        makeButton('Add to party', `Add ${name} to your party`, () => {
            const ok = addToParty(code, shelf === 'My cards');
            say('deck-note', ok ? `Added ${name}: ${slots.length} of ${MAX_ROBOTS} in your party.` : `Your party is full (${MAX_ROBOTS} robots). Remove one first.`, !ok);
            markDeck();
        }, 'primary add'),
        makeButton('Remove from party', `Remove ${name} from your party`, () => {
            const slot = inParty(name).pop();
            if (slot && removeFromParty(slot)) say('deck-note', `Removed ${name} from your party.`);
            markDeck();
        }, 'take-out'),
        ...extra);
    li.append(cardView(name, picture), title, about, tools);
    return li;
}

function shelfBox(id: string, name: string, about: string): { box: HTMLElement, row: HTMLElement } {
    const box = document.createElement('section');
    box.className = 'shelf';
    box.dataset.shelf = id;
    const title = document.createElement('h3'), note = document.createElement('p'), row = document.createElement('ol');
    title.textContent = name;
    note.className = 'muted'; note.textContent = about;
    row.className = 'card-row';
    box.append(title, note, row);
    return { box, row };
}

function drawMine() {
    $('mine-row').replaceChildren(...myCards().map(code => deckCard(code, 'My cards', cardPicture(code), [
        makeButton('Save card', `Download ${nameOnCard(code)} as a card picture`, () => { saveCard(code, 0).catch(e => say('deck-note', (e as Error).message, true)); }),
        makeButton('Delete', `Delete ${nameOnCard(code)} from My cards`, () => {
            if (!confirm(`Delete ${nameOnCard(code)} from My cards? This can't be undone. (Save card first to keep a copy.)`)) return;
            keepMyCards(myCards().filter(c => c !== code));
            drawMine(); markDeck();
        }),
    ])));
}

let deckDrawn = '';   // the language the shelves were drawn in
async function drawDeck() {
    drawMine(); markDeck();
    const language = deckLanguage;
    if (deckDrawn === language) return;
    deckDrawn = language;
    try {
        const shelves = await Promise.all(deckShelves().map(async shelf => {
            const codes = await Promise.all(shelf.files.map(f => fetchSample(`${f}.${language}`)));
            const { box, row } = shelfBox(shelf.id, shelf.name, shelf.about);
            row.append(...codes.map((code, i) => {
                const file = shelf.files[i], source = document.createElement('a');
                source.className = 'button'; source.href = `${file}.${language}`; source.target = '_blank'; source.rel = 'noopener';
                source.textContent = 'Read code';
                // The pictures in Samples/cards are the Python robots'; a JavaScript card is drawn here.
                const picture = language === 'py' ? `Samples/cards/${file.split('/').pop()}-card.png` : cardPicture(code);
                return deckCard(code, shelf.name, picture, [source]);
            }));
            return box;
        }));
        if (deckLanguage !== language) return;   // changed while loading
        $('deck-shelves').replaceChildren(...shelves);
        markDeck();
    } catch (e) {
        deckDrawn = '';
        say('deck-note', `${(e as Error).message} (open the game from its web site, or a local web server, not from a file)`, true);
    }
}

/** Marks the cards in the party, and shows those that match the search and the filters. */
function markDeck() {
    const words = ($('deck-search') as HTMLInputElement).value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    document.querySelectorAll<HTMLElement>('#screen-deck .shelf').forEach(shelf => {
        let here = 0;
        shelf.querySelectorAll<HTMLElement>('.deck-card').forEach(card => {
            const count = inParty(card.dataset.name!).length;
            card.classList.toggle('in-party', count > 0);
            card.querySelector('.add')!.textContent = count ? 'Add another' : 'Add to party';
            card.querySelector('.take-out')!.toggleAttribute('hidden', !count);
            card.hidden = !words.every(w => card.dataset.text!.includes(w)) || (deckWhere === 'in' && !count) || (deckWhere === 'out' && count > 0);
            if (!card.hidden) here++;
        });
        const mine = shelf.dataset.shelf === 'mine' && !words.length && !deckWhere;   // shown empty, for its buttons
        shelf.hidden = (!!deckShelf && shelf.dataset.shelf !== deckShelf) || (!here && !mine);
        if (!shelf.hidden) shown++;
    });
    $('mine-empty').hidden = myCards().length > 0;
    $('deck-none').hidden = shown > 0 || !deckDrawn;
    const press = (selector: string, value: string) => document.querySelectorAll<HTMLElement>(`${selector} button`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === value)));
    press('#deck-shelf', deckShelf); press('#deck-where', deckWhere); press('#deck-language', deckLanguage);
    const keep = $('mine-keep') as HTMLSelectElement;
    keep.replaceChildren(new Option('Keep a card from your party…', ''), ...slots.map((s, i) => new Option(slotNames()[i], String(i))).filter((o, i) => slots[i].code.trim()));
    keep.disabled = !crew().length;
}

function setUpDeck() {
    try { if (localStorage.getItem(LANGUAGE_STORE) === 'js') deckLanguage = 'js'; } catch (e) { /* storage may be off */ }
    const choose = (id: string, set: (value: string) => void) => $(id).addEventListener('click', event => {
        const b = (event.target as HTMLElement).closest('button');
        if (b) set(b.dataset.value || '');
    });
    choose('deck-shelf', v => { deckShelf = v; markDeck(); });
    choose('deck-where', v => { deckWhere = v as typeof deckWhere; markDeck(); });
    choose('deck-language', v => {
        deckLanguage = v as typeof deckLanguage;
        try { localStorage.setItem(LANGUAGE_STORE, v); } catch (e) { /* storage may be off */ }
        drawDeck();
    });
    $('deck-search').addEventListener('input', markDeck);
    $('mine-add').addEventListener('change', async event => {
        const files = pickedFiles(event);
        if (!files.length) return;
        const { codes, problems } = await readCards(files);
        say('deck-note', [codes.length ? addToMine(codes) : '', ...problems].join(' ').trim(), problems.length > 0);
        drawMine(); markDeck();
    });
    $('mine-keep').addEventListener('change', () => {
        const slot = slots[Number(($('mine-keep') as HTMLSelectElement).value)];
        if (slot) { say('deck-note', addToMine([slot.code])); if (myCards().includes(slot.code)) { slot.loaded = slot.code; saveSlots(); } }
        drawMine(); markDeck();
    });
}

function setUpParty() {
    try { ($('party-name') as HTMLInputElement).value = localStorage.getItem(PARTY_NAME_STORE) || ''; } catch (e) { /* storage may be off */ }
    $('party-name').addEventListener('input', () => setPartyName(($('party-name') as HTMLInputElement).value));
    $('party-sample').addEventListener('click', loadSampleParty);
    $('party-save').addEventListener('click', saveParty);
    $('party-open').addEventListener('change', event => { openParty(pickedFiles(event)[0]); });
    $('party-import').addEventListener('change', event => { importToParty(pickedFiles(event)); });
    for (const language of ['py', 'js'] as const) $(`new-${language}`).addEventListener('click', () => {
        if (addToParty(NEW_ROBOT[language])) openWorkshop(slots[slots.length - 1]);
    });
}
