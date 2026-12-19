"use strict";
/** The Tutorials and Bestiary pages: each fills its one box from library.ts. */
(() => {
    const tutorials = document.getElementById('tutorials-body');
    if (tutorials)
        renderTutorials(tutorials);
    const bestiary = document.getElementById('bestiary-body');
    if (bestiary) {
        renderBestiary(bestiary);
        loadMonsters().then(() => renderBestiary(bestiary), () => { bestiary.innerHTML = '<p class="error">The monsters could not be loaded (open the game from its web site, or a local web server).</p>'; });
    }
})();
