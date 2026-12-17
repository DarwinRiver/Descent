/**
 * Trials: one robot on 10 (or 50) seeds made from a seed phrase, at full
 * speed with nothing drawn, and a seed-by-seed comparison with the robot's
 * previous version on the same seeds. (Advolition's "Test against", for one
 * player.) The phrase stays fixed until the player changes it, so two
 * versions of a robot are always compared on the same dungeons.
 */

interface TrialResult {
    seed: string;
    depth: number;
    wealth: number;
    score: number;
    ended: EndReason;
    text: string;
    errors: number;
    firstError: string;
    met?: string[];           // the kinds of monster it met (for the Bestiary)
}

interface TrialRun {
    name: string;
    phrase: string;
    count: number;
    calm?: boolean;       // played in calm dungeons
    codeHash: number;
    when: number;         // Date.now()
    results: TrialResult[];
}

interface TrialSummary {
    mean: number;
    error: number;        // standard error of the mean
    depth: number;
    wealth: number;
    endings: Map<EndReason, number>;
}

interface TrialComparison {
    better: number;       // seeds where the new version scored higher
    worse: number;
    same: number;
    meanDifference: number;
    error: number;        // standard error of the mean difference (paired by seed)
    verdict: string;
}

const TRIAL_STORE = 'descent.trials';
const TRIAL_PHRASE_STORE = 'descent.trialPhrase';
const TRIAL_LANES = 3;    // expeditions run at once

/** The trial seeds made from a phrase, such as "ember-falls-417 #1". */
function trialSeeds(phrase: string, count: number): string[] {
    return Array.from({ length: count }, (_, i) => `${phrase.trim()} #${i + 1}`);
}

function summarize(results: TrialResult[]): TrialSummary {
    const n = results.length;
    const mean = results.reduce((s, r) => s + r.score, 0) / n;
    const variance = n > 1 ? results.reduce((s, r) => s + (r.score - mean) ** 2, 0) / (n - 1) : 0;
    const endings = new Map<EndReason, number>();
    for (const r of results) endings.set(r.ended, (endings.get(r.ended) || 0) + 1);
    return {
        mean, error: Math.sqrt(variance / n),
        depth: results.reduce((s, r) => s + r.depth, 0) / n,
        wealth: results.reduce((s, r) => s + r.wealth, 0) / n,
        endings,
    };
}

/**
 * Compares two runs on the same seeds. The verdict uses the paired
 * differences: a change is "clear" when the mean difference is more than
 * twice its standard error.
 */
function compareTrials(now: TrialResult[], before: TrialResult[]): TrialComparison {
    const differences = now.map((r, i) => r.score - before[i].score);
    const n = differences.length;
    const better = differences.filter(d => d > 0).length, worse = differences.filter(d => d < 0).length;
    const meanDifference = differences.reduce((s, d) => s + d, 0) / n;
    const variance = n > 1 ? differences.reduce((s, d) => s + (d - meanDifference) ** 2, 0) / (n - 1) : 0;
    const error = Math.sqrt(variance / n);
    let verdict: string;
    if (better + worse === 0) verdict = 'it played exactly as before on every seed';
    else if (meanDifference > 2 * error) verdict = 'a clear improvement';
    else if (meanDifference < -2 * error) verdict = 'clearly worse';
    else verdict = n < 50 ? 'no clear difference yet: run 50 trials to settle it' : 'no clear difference';
    return { better, worse, same: n - better - worse, meanDifference, error, verdict };
}

/** A short hash of a program's text, to tell versions apart. */
function codeHash(code: string): number {
    return hashSeed(code.replace(/\s+/g, ' '));
}

// Stored runs: for each robot name, phrase and count, the latest run and
// the one before it with different code.
interface StoredTrials { [key: string]: { latest: TrialRun, previous: TrialRun | null } }

function loadStoredTrials(): StoredTrials {
    try { return JSON.parse(localStorage.getItem(TRIAL_STORE) || '{}') || {}; } catch (e) { return {}; }
}

function trialKey(name: string, phrase: string, count: number, calm: boolean = false) {
    return `${name}\n${phrase.trim().toLowerCase()}\n${count}${calm ? '\ncalm' : ''}`;
}

/**
 * Stores a run and returns the run to compare it with: the previous version
 * of the robot on the same seeds (or, if the code hasn't changed, the
 * version before that), or null.
 */
function storeTrialRun(run: TrialRun): TrialRun | null {
    const stored = loadStoredTrials();
    const key = trialKey(run.name, run.phrase, run.count, !!run.calm);
    const old = stored[key];
    let previous: TrialRun | null = null;
    if (old) previous = old.latest.codeHash !== run.codeHash ? old.latest : old.previous;
    stored[key] = { latest: run, previous };
    // Keep the 40 most recent robots' runs.
    const keys = Object.keys(stored).sort((a, b) => stored[b].latest.when - stored[a].latest.when);
    for (const k of keys.slice(40)) delete stored[k];
    try { localStorage.setItem(TRIAL_STORE, JSON.stringify(stored)); } catch (e) { /* storage may be off */ }
    return previous;
}

/**
 * Runs the trials, TRIAL_LANES expeditions at a time. Each lane keeps its
 * sandbox between expeditions (quicker for Python). onProgress is called
 * after each expedition; shouldStop() ends the run early.
 */
async function runTrials(code: string, name: string, seeds: string[],
    onProgress: (done: number, result: TrialResult) => void, shouldStop: () => boolean = () => false, calm: boolean = false): Promise<TrialResult[]> {
    const results: TrialResult[] = new Array(seeds.length);
    let next = 0, done = 0;
    const lane = async () => {
        let bot: SandboxedBot | null = null;
        try {
            while (next < seeds.length && !shouldStop()) {
                const i = next++;
                const seed = seeds[i];
                bot = await SandboxedBot.again(bot, code, hashSeed(seed));
                const errors: string[] = [];
                const counted: Bot = {
                    decide: async (d: any) => { const r = await bot!.decide(d); if (r.error) errors.push(r.error); return r; },
                    stop: () => {},
                };
                const e = new Expedition(name, seed, counted, { calm });
                while (!e.ended && !shouldStop()) await e.run(e.time + 5000);
                if (!e.ended) break;
                results[i] = { seed, depth: e.depth, wealth: e.wealth, score: e.score, ended: e.ended.reason, text: e.ended.text, errors: errors.length, firstError: errors[0] || '', met: [...e.metKinds] };
                onProgress(++done, results[i]);
            }
        } finally {
            bot?.stop();
        }
    };
    await Promise.all(Array.from({ length: Math.min(TRIAL_LANES, seeds.length) }, lane));
    return results;
}

// ------------------------------------------------------------ tournaments
// A class tournament: every robot on the same seeds (made from a phrase the
// teacher types, so it can be re-run), ranked by average score.

interface TournamentEntry {
    name: string;
    designer: string;
    file: string;           // where it came from (a file name, or "workshop")
    code: string;
    results: TrialResult[];
    error?: string;         // it couldn't play at all
}

interface TournamentRow {
    rank: number;           // robots with the same average share a rank
    name: string;
    designer: string;
    file: string;
    mean: number;
    error: number;
    depth: number;
    wealth: number;
    endings: Map<EndReason, number>;
    programErrors: number;
    firstError: string;
    played: number;
}

/** The ranking: highest average score first. Robots that couldn't play come last. */
function rankTournament(entries: TournamentEntry[]): TournamentRow[] {
    const rows: TournamentRow[] = entries.map(e => {
        const played = e.results.filter(r => r);
        const sum = played.length ? summarize(played) : { mean: 0, error: 0, depth: 0, wealth: 0, endings: new Map<EndReason, number>() };
        return {
            rank: 0, name: e.name, designer: e.designer, file: e.file,
            mean: sum.mean, error: sum.error, depth: sum.depth, wealth: sum.wealth, endings: sum.endings,
            programErrors: played.reduce((s, r) => s + r.errors, 0),
            firstError: e.error || (played.find(r => r.firstError)?.firstError ?? ''),
            played: played.length,
        };
    });
    rows.sort((a, b) => (b.played > 0 ? 1 : 0) - (a.played > 0 ? 1 : 0) || b.mean - a.mean || b.depth - a.depth);
    rows.forEach((r, i) => { r.rank = i > 0 && rows[i - 1].mean === r.mean && rows[i - 1].played === r.played ? rows[i - 1].rank : i + 1; });
    return rows;
}

function csvCell(v: any): string {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** The ranking as CSV, one row per robot. */
function tournamentCSV(rows: TournamentRow[]): string {
    const head = ['rank', 'robot', 'designer', 'file', 'average score', 'uncertainty', 'average depth', 'average banked', 'expeditions', 'stranded', 'destroyed', 'program stopped', 'out of time', 'program errors', 'first error'];
    const lines = rows.map(r => [r.rank, r.name, r.designer, r.file, Math.round(r.mean), Math.round(r.error), r.depth.toFixed(1), Math.round(r.wealth), r.played,
        r.endings.get('stranded') || 0, r.endings.get('destroyed') || 0, r.endings.get('halted') || 0, r.endings.get('time') || 0, r.programErrors, r.firstError]);
    return [head, ...lines].map(l => l.map(csvCell).join(',')).join('\n') + '\n';
}

/** Every expedition as CSV, one row per robot and seed. */
function expeditionsCSV(entries: TournamentEntry[]): string {
    const head = ['robot', 'designer', 'seed', 'depth', 'banked', 'score', 'ended', 'how it ended', 'program errors'];
    const lines: any[][] = [];
    for (const e of entries) for (const r of e.results) if (r) lines.push([e.name, e.designer, r.seed, r.depth, r.wealth, r.score, r.ended, r.text, r.errors]);
    return [head, ...lines].map(l => l.map(csvCell).join(',')).join('\n') + '\n';
}
