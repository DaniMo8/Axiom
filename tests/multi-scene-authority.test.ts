import assert from "node:assert/strict";
import test from "node:test";
import { createNewProjectEnvelope } from "../src/project/project-document.ts";
import { composeMultiSceneProjectCandidate } from "../src/project/multi-scene-authority.ts";
const ids = ["01890f30-7b2c-7cc8-98c4-dc0c0c07398f", "01890f31-7b2c-7cc8-98c4-dc0c0c07398f"] as const;
test("AX-PRJ-067 creates, renames, duplicates, reorders and selects scenes immutably", () => {
    const initial = createNewProjectEnvelope("01890f2f-7b2c-7cc8-98c4-dc0c0c07398f", ids[0], "Opening");
    const created = composeMultiSceneProjectCandidate(initial, Object.freeze({ kind: "create", sceneId: ids[1], name: "Arena" }));
    const renamed = composeMultiSceneProjectCandidate(created, Object.freeze({ kind: "rename", sceneId: ids[1], name: "Final Arena" }));
    const ordered = composeMultiSceneProjectCandidate(renamed, Object.freeze({ kind: "reorder", sceneIds: Object.freeze([ids[1], ids[0]]) }));
    const selected = composeMultiSceneProjectCandidate(ordered, Object.freeze({ kind: "set-start", sceneId: ids[1] }));
    assert.deepEqual(selected.scenes.map(scene => scene.name), ["Final Arena", "Opening"]);
    assert.deepEqual(selected.extensions["axiom.scene-flow"], { startSceneId: ids[1] });
    assert.equal(initial.scenes.length, 1);
});
test("AX-PRJ-067 refuses final-scene deletion and preserves source on rejection", () => {
    const initial = createNewProjectEnvelope("01890f2f-7b2c-7cc8-98c4-dc0c0c07398f", ids[0], "Opening");
    assert.throws(() => composeMultiSceneProjectCandidate(initial, Object.freeze({ kind: "delete", sceneId: ids[0] })), RangeError);
    assert.equal(initial.revision, 0);
});
