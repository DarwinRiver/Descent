"use strict";
/** The Tutorials and Bestiary pages: each fills its one box from library.ts. */
(() => {
    const tutorials = document.getElementById('tutorials-body');
    if (tutorials) {
        renderTutorials(tutorials);
        noteTutorialsRead();
    }
    const bestiary = document.getElementById('bestiary-body');
    if (bestiary) {
        renderBestiary(bestiary);
        loadMonsters().then(() => renderBestiary(bestiary), () => { bestiary.innerHTML = '<p class="error">The monsters could not be loaded (open the game from its web site, or a local web server).</p>'; });
    }
    const switcher = document.getElementById('reference-lang');
    if (switcher)
        showReferenceIn(tutorialLanguageIsPython());
    switcher?.querySelectorAll('.tutorial-lang').forEach(b => b.addEventListener('click', () => {
        const python = b.dataset.lang === 'py';
        try {
            localStorage.setItem(TUTORIAL_LANGUAGE_STORE, python ? 'py' : 'js');
        }
        catch (e) { /* storage may be off */ }
        showReferenceIn(python);
    }));
    markNewTutorials();
})();
/** The Reference page is written in JavaScript: in Python, each bit of code is shown with Python's names. */
function showReferenceIn(python) {
    document.querySelectorAll('#reference-lang .tutorial-lang').forEach(b => b.classList.toggle('on', (b.dataset.lang === 'py') === python));
    document.querySelectorAll('.reference-body code').forEach(c => {
        if (c.dataset.js === undefined)
            c.dataset.js = c.textContent || '';
        c.textContent = python ? pythonize(c.dataset.js) : c.dataset.js;
    });
}
