import assert from "node:assert/strict";
import test from "node:test";
import { createEditorDocumentSession, destroyEditorDocumentSession, readEditorDocumentValue,
setEditorPlayModePaused, startEditorPlayMode, stopEditorPlayMode, writeEditorPlayValue } from "../src/editor/editor-document-session.ts";
test("EDT-010 through EDT-016 isolate Play writes and roll back exactly", () => {
    const source = new Float32Array(64);
    source[17] = 4;
    const session = createEditorDocumentSession(new Int32Array([-1, 0]), ["World", "Hero"], source, 16);
    source[17] = 99;
    assert.equal(readEditorDocumentValue(session, 17), 4);
    assert.equal(startEditorPlayMode(session), "play");
    assert.equal(startEditorPlayMode(session), "play");
    assert.equal(session.generation, 1);
    assert.equal(writeEditorPlayValue(session, 17, 8), 8);
    assert.equal(session.playTouchedPages, 1);
    assert.equal(session.playTouchedBytes, 64);
    assert.equal(setEditorPlayModePaused(session, true), "paused");
    assert.equal(readEditorDocumentValue(session, 17), 8);
    assert.equal(setEditorPlayModePaused(session, false), "play");
    assert.equal(stopEditorPlayMode(session), "edit");
    assert.equal(readEditorDocumentValue(session, 17), 4);
    assert.equal(session.playTouchedBytes, 0);
    assert.equal(stopEditorPlayMode(session), "edit");
});
test("EDT session validates mode and ownership atomically", () => {
    const session = createEditorDocumentSession(new Int32Array([-1]), ["World"], new Float32Array(16), 16);
    assert.throws(() => setEditorPlayModePaused(session, true), TypeError);
    assert.throws(() => writeEditorPlayValue(session, 0, 1), TypeError);
    assert.equal(readEditorDocumentValue(session, 0), 0);
    destroyEditorDocumentSession(session);
    destroyEditorDocumentSession(session);
    assert.equal(session.closed, true);
    assert.throws(() => startEditorPlayMode(session), TypeError);
    assert.throws(() => destroyEditorDocumentSession({} as never), TypeError);
});
test("EDT session rejects malformed components and page size before publication", () => {
    assert.throws(() => createEditorDocumentSession(new Int32Array([-1]), ["World"], new Float32Array([Number.NaN]), 16), RangeError);
    assert.throws(() => createEditorDocumentSession(new Int32Array([-1]), ["World"], new Float32Array(16), 24), RangeError);
});
