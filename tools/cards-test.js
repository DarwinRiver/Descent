// Robot cards in a browser: every sample robot is drawn on a card and read
// back, from the PNG, from a re-compressed JPEG, from a half-size copy and from
// the back of the card alone; then a card is saved and loaded in the workshop.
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

    // The workshop: Save card downloads a card, Load card reads it back into a slot.
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector('.slot .card');
    const before = await page.$eval('.slot textarea', t => t.value);
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('.slot .card')]);
    const saved = path.join(require('os').tmpdir(), download.suggestedFilename());
    await download.saveAs(saved);
    await page.$eval('.slot textarea', t => { t.value = '// emptied'; t.dispatchEvent(new Event('input')); });
    page.once('dialog', d => d.accept());     // the code was edited, so loading a card asks first
    await page.setInputFiles('.slot input[type=file]', saved);
    await page.waitForFunction((code) => document.querySelector('.slot textarea').value === code, before, { timeout: 20000 }).catch(() => {});
    const after = await page.$eval('.slot textarea', t => t.value);
    const loaded = after === before;
    console.log(`workshop: saved ${download.suggestedFilename()}, loaded back ${loaded ? 'the same code' : 'DIFFERENT code'}`);
    if (!loaded) failed++;

    console.log(errors.length ? `page errors: ${errors.join('; ')}` : 'no page errors');
    await browser.close(); server.close();
    process.exit(failed || errors.length ? 1 : 0);
})();
