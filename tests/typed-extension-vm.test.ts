import assert from "node:assert/strict";
import test from "node:test";
import { destroyExtensionProgram,
executeExtensionProgram, readExtensionProgramSnapshot, takeExtensionEffects, validateExtensionProgram } from "../src/extensions/typed-extension-vm.ts";
test("typed VM stages deterministic i32 effects transactionally", () => {
    const bytes = new Uint8Array([2, 0, 0, 1, 2, 0, 0, 0, 3, 8, 1, 0, 0]);
    const owner = validateExtensionProgram(bytes, 1, 2, 2, 5, 1);
    bytes.fill(255);
    assert.equal(executeExtensionProgram(owner, new Int32Array([2147483647])), 1);
    assert.deepEqual(takeExtensionEffects(owner), new Int32Array([1, -2147483647]));
    assert.equal(takeExtensionEffects(owner), null);
    assert.equal(readExtensionProgramSnapshot(owner).generation, 1);
});
test("typed VM validates closed opcodes, stack, indices and quotas", () => {
    assert.throws(() => validateExtensionProgram(new Uint8Array([9, 0]), 0, 0, 1, 2, 0));
    assert.throws(() => validateExtensionProgram(new Uint8Array([3, 0]), 0, 0, 1, 2, 0));
    assert.throws(() => validateExtensionProgram(new Uint8Array([2, 1, 0, 0]), 1, 0, 1, 2, 0));
    assert.throws(() => validateExtensionProgram(new Uint8Array([0, 0]), 0, 0, 1, 2, 0));
});
test("typed VM preserves a prior transaction on rejected input and destroys exactly", () => {
    const owner = validateExtensionProgram(new Uint8Array([1, 7, 0, 0, 0, 8, 0, 0, 0]), 0, 1, 1, 3, 1);
    executeExtensionProgram(owner, new Int32Array());
    assert.throws(() => executeExtensionProgram(owner, new Int32Array([1])));
    assert.deepEqual(takeExtensionEffects(owner), new Int32Array([0, 7]));
    assert.equal(readExtensionProgramSnapshot(owner).failureCount, 1);
    destroyExtensionProgram(owner);
    destroyExtensionProgram(owner);
    assert.throws(() => readExtensionProgramSnapshot(owner));
});
