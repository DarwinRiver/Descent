// Robot cards in a browser: every sample robot is drawn on a card and read
// back, from the PNG, from a re-compressed JPEG, from a half-size copy and from
// the back of the card alone; then the Party, Deck and workshop pages are used
// as a player would.
// Usage: node tools/cards-test.js [--write]   (--write saves the sample cards
// to Samples/cards/, one per lesson and sample robot, in Python)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { serve } = require('./pyparity.js');

const ROOT = path.join(__dirname, '..');
const write = process.argv.includes('--write');

(async () => {
    const server = await serve();
    const port = server.address().port;
    const browser = await chromium.launch();
    const page = await browser.newPage({ acceptDownloads: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${port}/index.html#workshop`);
    await page.waitForFunction(() => typeof Cards !== 'undefined');

    const files = [];
    for (const dir of ['Samples', 'Samples/lessons', 'Samples/team'])
        for (const f of fs.readdirSync(path.join(ROOT, dir)).sort()) if (/\.(js|py)$/.test(f)) files.push(path.join(dir, f));
    let failed = 0;
    for (const file of files) {
        const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
        // Sample cards are saved without a record line (they haven't played yet).
        const out = await page.evaluate(async ({ code, write }) => {
            const canvas = document.createElement('canvas');
            const record = write ? null : { depth: 14, banked: 3120, score: 5400, seed: 'ember-falls', calm: true };
            await Cards.draw(canvas, code, { record });
            const results = {};
            const readURL = async (url) => {
                const img = new Image(); img.src = url; await img.decode();
                const r = await Cards.read(img);
                return r.ok ? (r.code === code ? 'ok' : 'different code') : r.reason;
            };
            results.png = await readURL(canvas.toDataURL('image/png'));
            results.jpeg = await readURL(canvas.toDataURL('image/jpeg', 0.8));
            const half = document.createElement('canvas'); half.width = canvas.width / 2; half.height = canvas.height / 2;
            half.getContext('2d').drawImage(canvas, 0, 0, half.width, half.height);
            results.half = await readURL(half.toDataURL('image/png'));
            const back = document.createElement('canvas'); back.width = Cards.SIDE; back.height = Cards.HEIGHT;
            back.getContext('2d').drawImage(canvas, -Cards.SIDE, 0);
            results.back = await readURL(back.toDataURL('image/png'));
            return { results, png: canvas.toDataURL('image/png'), name: Cards.describe(code).name, traits: Cards.describe(code).traits };
        }, { code, write });
        const bad = Object.entries(out.results).filter(([, v]) => v !== 'ok');
        if (bad.length) failed++;
        console.log(`${bad.length ? 'FAIL' : 'ok  '} ${file}: ${out.name} [${out.traits.join(', ')}]${bad.length ? ' ' + JSON.stringify(Object.fromEntries(bad)) : ''}`);
        if (write && (file.endsWith('.py'))) {
            fs.mkdirSync(path.join(ROOT, 'Samples/cards'), { recursive: true });
            const name = path.basename(file, '.py') + '-card.png';
            fs.writeFileSync(path.join(ROOT, 'Samples/cards', name), Buffer.from(out.png.split(',')[1], 'base64'));
        }
    }

    // A foreign image and a blank image are refused with a reason.
    const blank = await page.evaluate(async () => {
        const c = document.createElement('canvas'); c.width = 800; c.height = 600;
        c.getContext('2d').fillRect(0, 0, 800, 600);
        return (await Cards.read(c)).reason;
    });
    console.log(`blank image: ${blank}`);
    if (!/No Descent code strip/.test(blank)) failed++;

    // The site: the first robot, the workshop's Save card and Load card, the Party and the Deck.
    const check = (what, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
    const until = f => page.waitForFunction(f, null, { timeout: 20000 }).then(() => true, () => false);
    const goTo = async screen => { await page.evaluate(s => { location.hash = s; }, screen); await page.waitForSelector(`#screen-${screen}:not([hidden])`); };
    const names = () => page.$$eval('.party-card .party-head strong', all => all.map(n => n.textContent));
    const code = () => page.$eval('#ws-editor textarea', t => t.value);
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.reload();
    await page.waitForSelector('#ws-editor textarea');
    const before = await code();
    check('a new player has Lesson 0, open in the workshop', /Lesson 0/.test(before));
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#ws-save')]);
    const saved = path.join(require('os').tmpdir(), download.suggestedFilename());
    await download.saveAs(saved);
    await page.fill('#ws-editor textarea', '// emptied');
    page.once('dialog', d => d.accept());     // the code was edited, so loading a card asks first
    await page.setInputFiles('#ws-load', saved);
    await page.waitForFunction(code => document.querySelector('#ws-editor textarea').value === code, before, { timeout: 20000 }).catch(() => {});
    check(`workshop: ${download.suggestedFilename()} loads back the same code`, await code() === before);

    await goTo('party');
    await page.setInputFiles('#party-import', [saved, path.join(ROOT, 'Samples/cards/scout-card.png')]);
    check('party: loads two cards at once', await until(() => document.querySelectorAll('.party-card').length === 3));
    await page.click('.party-card:nth-child(2) .remove');
    check('party: Remove takes out that robot', JSON.stringify(await names()) === JSON.stringify(['Lesson 0: First steps', 'Scout (Python)']));
    await page.click('.party-card:nth-child(2) .edit');
    await page.waitForSelector('#screen-workshop:not([hidden])');
    check('party: Edit opens that robot', /@name Scout/.test(await code()));
    await page.reload();
    await page.waitForSelector('#ws-editor textarea');
    check('a reload keeps the party and the card being edited', /@name Scout/.test(await code()));

    await goTo('deck');
    check('deck: a card for every sample robot', await until(() => document.querySelectorAll('#deck-shelves .deck-card').length === 15));
    const card = name => `#deck-shelves .deck-card[data-name="${name}"]`;
    check('deck: marks the cards in the party', await page.$$eval('.deck-card.in-party', all => all.map(c => c.dataset.name).sort().join()) === 'Lesson 0: First steps,Scout (Python)');
    await page.fill('#deck-search', 'battery cells teamwork');
    check('deck: search', await page.$$eval('#deck-shelves .deck-card', all => all.filter(c => c.offsetParent).map(c => c.dataset.name).join()) === 'Supplier (Python)');
    await page.click(`${card('Supplier (Python)')} .add`); await page.click(`${card('Supplier (Python)')} .add`); await page.click(`${card('Supplier (Python)')} .add`);
    check('deck: a full party refuses a fifth robot', /full/.test(await page.textContent('#deck-note')) && await page.evaluate(() => slots.length) === 4);
    await page.click(`${card('Supplier (Python)')} .take-out`);
    await page.fill('#deck-search', '');
    await page.click('#deck-language [data-value=js]');
    check('deck: JavaScript cards', await until(() => document.querySelector('#deck-shelves a').getAttribute('href').endsWith('.js')));
    await page.click(`${card('Hauler')} .add`);
    check('deck: adds the JavaScript robot', await page.evaluate(() => slots.length === 4 && !isPython(slots[3].code)));
    await page.selectOption('#mine-keep', '1');
    await page.setInputFiles('#mine-add', path.join(ROOT, 'Samples/cards/delver-card.png'));
    check('deck: My cards keeps a card from the party and one from a file', await until(() => document.querySelectorAll('#mine-row .deck-card').length === 2));

    await goTo('party');
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#party-save')]);
    const partyFile = path.join(require('os').tmpdir(), file.suggestedFilename());
    await file.saveAs(partyFile);
    const party = await names();
    await page.click('#party-sample');
    check('party: the sample party', await until(() => slots.map(s => robotName(s.code, 0)).join() === 'Scout (Python),Fighter (Python),Hauler (Python),Supplier (Python)'));
    await page.setInputFiles('#party-open', partyFile);
    check('party: a saved party opens again', await until(() => slots[0].code.includes('Lesson 0')) && JSON.stringify(await names()) === JSON.stringify(party));
    for (let i = 0; i < 4; i++) await page.click('.party-card .remove');
    await page.reload();
    check('party: an emptied party stays empty', await until(() => !document.getElementById('party-add').hidden && /empty/.test(document.getElementById('crew').textContent)));
    await page.click('#new-js');
    await page.waitForSelector('#ws-editor textarea');
    await page.fill('#ws-editor textarea', 'function run(myData) {\n    return headDown(myData);\n');
    await page.click('#ws-launch');
    check('a syntax error at Launch shows in the workshop', await until(() => /can't play/.test(document.getElementById('ws-error').textContent)));

    console.log(errors.length ? `page errors: ${errors.join('; ')}` : 'no page errors');
    await browser.close(); server.close();
    process.exit(failed || errors.length ? 1 : 0);
})();
