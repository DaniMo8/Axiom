import assert from "node:assert/strict";
import test from "node:test";
import { composeFirstUseChecklist } from "../src/app/first-use-checklist.ts";
test("AX-APP-286 derives guidance only from real authority snapshot fields", () => {
    const steps = composeFirstUseChecklist(Object.freeze({ projectName: "Adventure", worldEntityCount: 2,
        hasImportedAsset: false, eventNodeCount: 1 }));
    assert.deepEqual(steps.map(step => step.complete), [true, true, false, false]);
    assert.deepEqual(steps.map(step => step.actionId), ["project.save", "workspace.world", "workspace.assets", "workspace.game"]);
});
test("AX-APP-286 rejects mutable or out-of-range snapshots", () => {
    assert.throws(() => composeFirstUseChecklist({ projectName: "A", worldEntityCount: 0,
        hasImportedAsset: false, eventNodeCount: 0 }), RangeError);
});
