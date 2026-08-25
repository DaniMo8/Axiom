import assert from "node:assert/strict";
import test from "node:test";
import { applyStableSceneSelectionHit, type StableSceneSelectionBinding } from "../src/interaction/stable-scene-selection.ts";
const a = "10000000000000000000000000000001", b = "10000000000000000000000000000002";
const bindings = Object.freeze([
    Object.freeze({ sourceNode: 2, entityId: a, selectable: true }),
    Object.freeze({ sourceNode: 4, entityId: a, selectable: true }),
    Object.freeze({ sourceNode: 9, entityId: b, selectable: true }),
    Object.freeze({ sourceNode: 12, entityId: b, selectable: false }),
]) satisfies readonly StableSceneSelectionBinding[];
test("AX-SEL-001 maps transient source nodes into replace/add/toggle stable selections", () => {
    const replace = applyStableSceneSelectionHit(bindings, Object.freeze([]), 2, "replace");
    assert.deepEqual(replace, { selection: [a], changed: true, diagnostic: null });
    const sameEntity = applyStableSceneSelectionHit(bindings, replace.selection, 4, "add");
    assert.deepEqual(sameEntity, { selection: [a], changed: false, diagnostic: null });
    const added = applyStableSceneSelectionHit(bindings, sameEntity.selection, 9, "add");
    assert.deepEqual(added.selection, [a, b]);
    assert.deepEqual(applyStableSceneSelectionHit(bindings, added.selection, 2, "toggle").selection, [b]);
    assert.deepEqual(applyStableSceneSelectionHit(bindings, Object.freeze([b]), 2, "toggle").selection, [a, b]);
});
test("AX-SEL-001 handles misses, unknown and non-selectable hits without ambiguous mutation", () => {
    assert.deepEqual(applyStableSceneSelectionHit(bindings, Object.freeze([a]), -1, "replace"), { selection: [], changed: true, diagnostic: null });
    assert.deepEqual(applyStableSceneSelectionHit(bindings, Object.freeze([a]), -1, "add"), { selection: [a], changed: false, diagnostic: null });
    assert.equal(applyStableSceneSelectionHit(bindings, Object.freeze([a]), 7, "replace").diagnostic, "unknown-source-node");
    assert.equal(applyStableSceneSelectionHit(bindings, Object.freeze([a]), 12, "replace").diagnostic, "not-selectable");
});
test("AX-SEL-001 produces frozen independent deterministic results", () => {
    const current = Object
        .freeze([a]), first = applyStableSceneSelectionHit(bindings, current, 9, "add"), second = applyStableSceneSelectionHit(bindings, current, 9, "add");
    assert.deepEqual(first, second);
    assert.notEqual(first.selection, current);
    assert.ok(Object.isFrozen(first) && Object.isFrozen(first.selection));
    assert.deepEqual(current, [a]);
});
test("AX-SEL-001 rejects malformed ownership and non-canonical inputs", () => {
    assert.throws(() => applyStableSceneSelectionHit(structuredClone(bindings), Object.freeze([]), 2, "replace"), RangeError);
    assert.throws(() => applyStableSceneSelectionHit(Object.freeze([...bindings].reverse()), Object.freeze([]), 2, "replace"), TypeError);
    assert.throws(() => applyStableSceneSelectionHit(bindings, Object.freeze([b, a]), 2, "replace"), TypeError);
    assert.throws(() => applyStableSceneSelectionHit(bindings, Object.freeze([]), -2, "replace"), RangeError);
});
test("AX-SEL-001 preserves a full selection and reports capacity", () => {
    const full = Object.freeze(Array.from({ length: 4096 }, (_, index) => (index + 16).toString(16).padStart(32, "0")));
    const report = applyStableSceneSelectionHit(bindings, full, 2, "add");
    assert.equal(report.diagnostic, "selection-capacity");
    assert.deepEqual(report.selection, full);
});
