import assert from "node:assert/strict";
import test from "node:test";
import { beginEditorTransform, cancelEditorTransform, commitEditorTransform, createEditorTransformHistory, destroyEditorTransformHistory,
previewEditorTranslation, readEditorTranslation, redoEditorTransform, undoEditorTransform } from "../src/editor/editor-transform-history.ts";
test("EDT-017 through EDT-025 preview, cancel, commit, undo, and redo exact Float32 values", () => {
    const source = new Float32Array([1, 2, 3, 4, 5, 6]), out = new Float32Array(3);
    const history = createEditorTransformHistory(source, 4);
    source.fill(99);
    assert.deepEqual([...readEditorTranslation(history, 0, out)], [1, 2, 3]);
    beginEditorTransform(history, 0);
    previewEditorTranslation(history, 2.24, -0, 3.76, .5, out);
    assert.deepEqual([...out], [2, 0, 4]);
    assert.equal(Object.is(out[1], -0), false);
    cancelEditorTransform(history);
    assert.deepEqual([...readEditorTranslation(history, 0, out)], [1, 2, 3]);
    beginEditorTransform(history, 0);
    previewEditorTranslation(history, 7, 8, 9, 0, out);
    assert.equal(commitEditorTransform(history), true);
    assert.equal(history.undoCount, 1);
    assert.equal(undoEditorTransform(history), 0);
    assert.deepEqual([...readEditorTranslation(history, 0, out)], [1, 2, 3]);
    assert.equal(redoEditorTransform(history), 0);
    assert.deepEqual([...readEditorTranslation(history, 0, out)], [7, 8, 9]);
});
test("EDT transform history truncates redo, evicts oldest, and ignores no-op commits", () => {
    const history = createEditorTransformHistory(new Float32Array([0, 0, 0]), 2), out = new Float32Array(3);
    for (const value of [1, 2, 3]) {
        beginEditorTransform(history, 0);
        previewEditorTranslation(history, value, 0, 0, 0, out);
        assert.equal(commitEditorTransform(history), true);
    }
    assert.equal(history.undoCount, 2);
    assert.equal(undoEditorTransform(history), 0);
    assert.equal(undoEditorTransform(history), 0);
    assert.equal(undoEditorTransform(history), -1);
    assert.equal(readEditorTranslation(history, 0, out)[0], 1);
    assert.equal(redoEditorTransform(history), 0);
    beginEditorTransform(history, 0);
    previewEditorTranslation(history, 4, 0, 0, 0, out);
    commitEditorTransform(history);
    assert.equal(history.redoCount, 0);
    assert.equal(redoEditorTransform(history), -1);
    beginEditorTransform(history, 0);
    previewEditorTranslation(history, 4, 0, 0, 0, out);
    assert.equal(commitEditorTransform(history), false);
});
test("EDT transform history validates transactions atomically and closes exactly once", () => {
    assert.throws(() => createEditorTransformHistory(new Float32Array([0, 0]), 1), RangeError);
    assert.throws(() => createEditorTransformHistory(new Float32Array([0, Number.NaN, 0]), 1), RangeError);
    const history = createEditorTransformHistory(new Float32Array([0, 0, 0]), 1), out = new Float32Array(3);
    assert.throws(() => previewEditorTranslation(history, 0, 0, 0, 0, out), RangeError);
    beginEditorTransform(history, 0);
    assert.throws(() => beginEditorTransform(history, 0), RangeError);
    assert.throws(() => previewEditorTranslation(history, Number.NaN, 0, 0, 0, out), RangeError);
    assert.deepEqual([...readEditorTranslation(history, 0, out)], [0, 0, 0]);
    assert.throws(() => undoEditorTransform(history), TypeError);
    cancelEditorTransform(history);
    destroyEditorTransformHistory(history);
    destroyEditorTransformHistory(history);
    assert.throws(() => readEditorTranslation(history, 0, out), TypeError);
    assert.throws(() => destroyEditorTransformHistory({} as never), TypeError);
});
test("EDT-019 performs 10,000 previews without typed-array construction", () => {
    const history = createEditorTransformHistory(new Float32Array([0, 0, 0]), 1), out = new Float32Array(3);
    beginEditorTransform(history, 0);
    const original = globalThis.Float32Array;
    let constructions = 0;
    globalThis.Float32Array = new Proxy(original, { construct(target, args, newTarget) {
            constructions += 1;
            return Reflect.construct(target, args, newTarget);
        } });
    try {
        for (let index = 0; index < 10000; index += 1)
            previewEditorTranslation(history, index % 100, 0, 0, .25, out);
    }
    finally {
        globalThis.Float32Array = original;
    }
    assert.equal(constructions, 0);
});
