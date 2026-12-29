/** The Tutorials and Bestiary pages: each fills its one box from library.ts. */
(() => {
    const tutorials = document.getElementById('tutorials-body');
    if (tutorials) { renderTutorials(tutorials); noteTutorialsRead(); }
    const bestiary = document.getElementById('bestiary-body');
    if (bestiary) {
        renderBestiary(bestiary);
        loadMonsters().then(() => renderBestiary(bestiary),
            () => { bestiary.innerHTML = '<p class="error">The monsters could not be loaded (open the game from its web site, or a local web server).</p>'; });
    }
    const treasury = document.getElementById('treasury-body');
    if (treasury) { renderTreasury(treasury); noteTreasuryRead(); }
    const switcher = document.getElementById('reference-lang');
    if (switcher) showReferenceIn(tutorialLanguageIsPython());
    switcher?.querySelectorAll('.tutorial-lang').forEach(b => b.addEventListener('click', () => {
        const python = (b as HTMLElement).dataset.lang === 'py';
        try { localStorage.setItem(TUTORIAL_LANGUAGE_STORE, python ? 'py' : 'js'); } catch (e) { /* storage may be off */ }
        showReferenceIn(python);
    }));
    markNewTutorials();
    markNewTreasury();
})();

/**
 * The Dictionary page (reference.html) is written in JavaScript: in Python, each bit of code is
 * shown with Python's names (except code marked data-keep, which shows one
 * language on purpose), and the prose around it says None, True and my.
 */
function showReferenceIn(python: boolean) {
    document.querySelectorAll<HTMLElement>('#reference-lang .tutorial-lang').forEach(b => b.classList.toggle('on', (b.dataset.lang === 'py') === python));
    document.querySelectorAll<HTMLElement>('.reference-body code').forEach(c => {
        if (c.dataset.keep !== undefined) return;
        if (c.dataset.js === undefined) c.dataset.js = c.textContent || '';
        c.textContent = python ? pythonProse(pythonize(c.dataset.js)) : c.dataset.js;
    });
    document.querySelectorAll<HTMLElement>('.reference-body').forEach(body => {
        const walk = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement?.closest('code, a') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
        for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
            const original = (node as any).jsText ?? ((node as any).jsText = node.data);   // the text as written (in JavaScript)
            node.data = python ? pythonProse(original) : original;
        }
    });
}

/** Prose words that differ in Python: null → None, true → True, myData → my, and the helpers' camelCase options. */
function pythonProse(text: string): string {
    return text.replace(/\b[Nn]ull\b/g, 'None').replace(/\btrue\b/g, 'True').replace(/\bfalse\b/g, 'False')
        .replace(/\bmyData\b/g, 'my')
        .replace(/\b(maxSteps|maxAge|minWorth|upTo|keepBest|maxCarry)\b/g, w => w === 'maxCarry' ? w : w.replace(/[A-Z]/g, c => '_' + c.toLowerCase()));
}
