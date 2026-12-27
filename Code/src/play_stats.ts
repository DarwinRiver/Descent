// Gameplay counts and feedback for Darwin River. The counting itself lives in
// https://darwinriver.github.io/feedback/dr-feedback.js (window.DR), which
// index.html loads; when it hasn't loaded (offline, or the page opened from a
// file), every call here does nothing. What is recorded, and how players turn
// it off, is explained at https://darwinriver.github.io/privacy.html.
//
// Robots are described without their names unless their code is exactly a
// sample or lesson, since players often name robots after themselves.
namespace PlayStats {
    type Value = number | string | boolean | (number | string)[];
    export type Props = { [key: string]: Value };

    // Code fetched from Samples/, by its exact text: the sample's file name.
    const samples = new Map<string, string>();
    export function noteSample(file: string, code: string) {
        samples.set(code, file.replace(/^Samples\//, '').replace(/\.(py|js)$/, ''));
    }
    export function sampleOf(code: string): string | null { return samples.get(code) || null; }

    function dr(): any { return (window as any).DR; }

    export function track(event: string, props: Props = {}) {
        try { dr()?.track(event, props); } catch (e) { /* counting must never break the game */ }
    }

    // Offers the feedback panel at a natural pause; dr-feedback.js decides
    // whether to show it (rarely, and never after "Don't ask me again").
    export function askFeedback(context: string, question: string) {
        try { dr()?.askFeedback({ context: context, question: question }); } catch (e) { /* as above */ }
    }

    export function describeRobots(codes: string[], isPy: (code: string) => boolean): Props {
        const known = codes.map(sampleOf).filter((s): s is string => !!s);
        return { robots: codes.length, python: codes.filter(isPy).length, known: known.length, known_names: known, own: codes.length - known.length };
    }
}
