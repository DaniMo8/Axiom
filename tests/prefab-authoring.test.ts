import assert from "node:assert/strict";
import test from "node:test";
import { commitPrefabAuthoringOverride, copyPrefabAuthoringSnapshot, createPrefabAuthoringSession,
destroyPrefabAuthoringSession, instantiateAuthoredPrefab, revertPrefabAuthoringOverride } from "../src/entity/prefab-authoring.ts";
import { createPrefabTemplate, destroyPrefabTemplate } from "../src/entity/prefab-template.ts";
const local = "10000000000000000000000000000001", entity = "10000000-0000-4000-8000-000000000001";
function fixture() {
    const template = createPrefabTemplate("20000000000000000000000000000001", Object.freeze([Object.freeze({
            localId: local, parentLocalId: null, componentMask: 1, translation: Object.freeze([1, 2, 3] as const)
        })]));
    const owner = createPrefabAuthoringSession(template, Object.freeze([Object.freeze({ localId: local, entityId: entity })]), null);
    return { template, owner };
}
test("AX-ENT-017..021 apply, replace and revert sparse prefab overrides", () => {
    const { template, owner } = fixture();
    const first = commitPrefabAuthoringOverride(owner, Object.freeze({ localId: local, field: "translation.x" as const, value: 7 }));
    assert.equal(first.overrides.length, 1);
    assert.equal(instantiateAuthoredPrefab(owner).descriptors[0]!.translation[0], 7);
    commitPrefabAuthoringOverride(owner, Object.freeze({ localId: local, field: "translation.x" as const, value: 9 }));
    assert.equal(owner.overrideCount, 1);
    assert.equal(copyPrefabAuthoringSnapshot(owner).overrides[0]!.value, 9);
    assert.equal(revertPrefabAuthoringOverride(owner, local, "translation.x").overrides.length, 0);
    assert.equal(instantiateAuthoredPrefab(owner).descriptors[0]!.translation[0], 1);
    destroyPrefabAuthoringSession(owner);
    destroyPrefabTemplate(template);
});
test("AX-ENT-018/019 reject invalid candidates without changing active overrides", () => {
    const { template, owner } = fixture();
    commitPrefabAuthoringOverride(owner, Object.freeze({ localId: local, field: "componentMask" as const, value: 3 }));
    assert.throws(() => commitPrefabAuthoringOverride(owner, Object.freeze({ localId: local, field: "componentMask" as const, value: -1 })), RangeError);
    assert.equal(copyPrefabAuthoringSnapshot(owner).overrides[0]!.value, 3);
    assert.throws(() => revertPrefabAuthoringOverride(owner, local, "translation.y"), RangeError);
    destroyPrefabAuthoringSession(owner);
    destroyPrefabTemplate(template);
});
test("AX-ENT-022 closes exactly once and preserves borrowed template", () => {
    const { template, owner } = fixture();
    destroyPrefabAuthoringSession(owner);
    destroyPrefabAuthoringSession(owner);
    assert.equal(owner.closed, true);
    assert.equal(template.closed, false);
    assert.throws(() => copyPrefabAuthoringSnapshot(owner), TypeError);
    destroyPrefabTemplate(template);
});
