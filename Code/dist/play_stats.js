"use strict";
// Gameplay counts and feedback for Darwin River. The counting itself lives in
// https://darwinriver.github.io/feedback/dr-feedback.js (window.DR), which
// index.html loads; when it hasn't loaded (offline, or the page opened from a
// file), every call here does nothing. What is recorded, and how players turn
// it off, is explained at https://darwinriver.github.io/privacy.html.
//
// Robots are described without their names unless their code is exactly a
// sample or lesson, since players often name robots after themselves.
var PlayStats;
(function (PlayStats) {
    // Code fetched from Samples/, by its exact text: the sample's file name.
    const samples = new Map();
    function noteSample(file, code) {
        samples.set(code, file.replace(/^Samples\//, '').replace(/\.(py|js)$/, ''));
    }
    PlayStats.noteSample = noteSample;
    function sampleOf(code) { return samples.get(code) || null; }
    PlayStats.sampleOf = sampleOf;
    function dr() { return window.DR; }
    function track(event, props = {}) {
        try {
            dr()?.track(event, props);
        }
        catch (e) { /* counting must never break the game */ }
    }
    PlayStats.track = track;
    // Offers the feedback panel at a natural pause; dr-feedback.js decides
    // whether to show it (rarely, and never after "Don't ask me again").
    function askFeedback(context, question) {
        try {
            dr()?.askFeedback({ context: context, question: question });
        }
        catch (e) { /* as above */ }
    }
    PlayStats.askFeedback = askFeedback;
    function describeRobots(codes, isPy) {
        const known = codes.map(sampleOf).filter((s) => !!s);
        return { robots: codes.length, python: codes.filter(isPy).length, known: known.length, known_names: known, own: codes.length - known.length };
    }
    PlayStats.describeRobots = describeRobots;
})(PlayStats || (PlayStats = {}));
