import assert from "node:assert/strict";
import test from "node:test";
import { createPlayComponentFork, destroyPlayComponentFork, readPlayComponentValue, writePlayComponentValue } from "../src/editor/play-component-fork.ts";
test("EDT-006 through EDT-009 share untouched data and copy only written pages", () => {
    const source = new Float32Array(40);
    for (let index = 0; index < source.length; index += 1)
        source[index] = index / 3;
    const fork = createPlayComponentFork(source, 16);
    assert.equal(readPlayComponentValue(fork, 17), source[17]);
    const rounded = writePlayComponentValue(fork, 17, 1 / 7);
    assert.equal(rounded, Math.fround(1 / 7));
    assert.equal(readPlayComponentValue(fork, 17), rounded);
    assert.notEqual(readPlayComponentValue(fork, 17), source[17]);
    assert.equal(fork.touchedPages, 1);
    assert.equal(fork.touchedBytes, 64);
    writePlayComponentValue(fork, 18, 4);
    assert.equal(fork.touchedPages, 1);
    writePlayComponentValue(fork, 39, 8);
    assert.equal(fork.touchedPages, 2);
    assert.equal(fork.touchedBytes, 96);
    destroyPlayComponentFork(fork);
    assert.equal(fork.closed, true);
    assert.equal(fork.touchedBytes, 0);
    destroyPlayComponentFork(fork);
    assert.throws(() => readPlayComponentValue(fork, 0), TypeError);
});
test("EDT Play fork rejects malformed values, limits, indices, and foreign owners atomically", () => {
    assert.throws(() => createPlayComponentFork(new Float32Array(0), 16), RangeError);
    assert.throws(() => createPlayComponentFork(new Float32Array([Number.NaN]), 16), RangeError);
    assert.throws(() => createPlayComponentFork(new Float32Array(16), 24), RangeError);
    const fork = createPlayComponentFork(new Float32Array(17), 16);
    assert.throws(() => writePlayComponentValue(fork, 17, 1), RangeError);
    assert.throws(() => writePlayComponentValue(fork, 0, Number.POSITIVE_INFINITY), RangeError);
    assert.equal(fork.touchedPages, 0);
    assert.throws(() => readPlayComponentValue({} as never, 0), TypeError);
    assert.throws(() => destroyPlayComponentFork({} as never), TypeError);
});
test("EDT Play fork matches a deep clone under deterministic sparse and dense mutation", () => {
    const source = new Float32Array(4097), deep = source.slice(), fork = createPlayComponentFork(source, 256);
    for (let index = 0; index < source.length; index += 7) {
        const value = Math.sin(index);
        deep[index] = value;
        writePlayComponentValue(fork, index, value);
    }
    for (let index = 0; index < source.length; index += 1)
        assert.equal(readPlayComponentValue(fork, index), deep[index]);
});
