import assert from "node:assert/strict";
import test from "node:test";
import { compileCinematicSequence, destroyCinematicSequence,
exportCinematicSequence, sampleCinematicInterpolation, sampleCinematicSequence } from "../src/gameplay/cinematic-sequence.ts";
const id = (value: string) => value.repeat(32), key = (track:
string, kind: "camera" | "subtitle", time: number, payload: string) => Object.freeze({ trackId: id(track), bindingId: id("f"), kind, time, payload });
test("AX-CIN-001..003 compile and sample latest key per typed track", () => {
    const owner = compileCinematicSequence(5, Object.freeze([
        key("a", "camera", 0, "wide"), key("b", "subtitle", 0, "Hello"), key("a", "camera", 2, "close")
    ]));
    assert.deepEqual(sampleCinematicSequence(owner, 1).map(value => value.payload), ["wide", "Hello"]);
    assert.deepEqual(sampleCinematicSequence(owner, 3).map(value => value.payload), ["close", "Hello"]);
    destroyCinematicSequence(owner);
    assert.equal(owner.closed, true);
});
test("AX-CIN-004/005 expose exact interpolation and canonical export", () => {
    const owner = compileCinematicSequence(4, Object.freeze([
        key("a", "camera", 0, "wide"), key("a", "camera", 4, "close")
    ])), span = sampleCinematicInterpolation(owner, id("a"), 1);
    assert.equal(span.alpha, .25);
    assert.equal(span.previous.payload, "wide");
    assert.equal(span.next.payload, "close");
    assert.match(new TextDecoder().decode(exportCinematicSequence(owner)), /^\{"duration":4,"keys":/u);
    destroyCinematicSequence(owner);
});
test("AX-CIN-001 rejects noncanonical and out-of-range keys", () => {
    assert.throws(() => compileCinematicSequence(1, Object.freeze([key("a", "camera", 2, "late")])), /key/u);
    assert.throws(() => compileCinematicSequence(1, Object.freeze([key("b", "subtitle", 0, "b"), key("a", "camera", 0, "a")])), /noncanonical/u);
});
test("AX-CIN-004 evaluates property curves and typed cut defaults", () => {
    const smooth = compileCinematicSequence(4, Object.freeze([
        Object.freeze({ ...key("a", "camera", 0, "wide"), curve: "smooth" as const }), key("a", "camera", 4, "close")
    ]));
    assert.equal(sampleCinematicInterpolation(smooth, id("a"), 1).alpha, .15625);
    destroyCinematicSequence(smooth);
    const cut = compileCinematicSequence(4, Object.freeze([key("b", "subtitle", 0, "one"), key("b", "subtitle", 4, "two")]));
    assert.equal(sampleCinematicInterpolation(cut, id("b"), 2).alpha, 0);
    destroyCinematicSequence(cut);
});
