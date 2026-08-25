import assert from "node:assert/strict";
import test from "node:test";
import { fpsProjectTemplate, rtsProjectTemplate } from "../src/project/acceptance-project-templates.ts";
import { assessAuthoredProjectConformance } from "../src/conformance/project-template-conformance.ts";
import { createEngineCapabilityRegistry, destroyEngineCapabilityRegistry } from "../src/gameplay/engine-capability-registry.ts";
test("AX-DMO-003 truthfully rebuilds FPS/RTS workflow against active authorities", () => {
    const registry = createEngineCapabilityRegistry(Object.freeze([Object.freeze({ authority: "project.workspace", apiVersion: 1,
            capabilities: Object.freeze([Object.freeze({ id: "data.checkpoint", minimumApiVersion: 1, maximumApiVersion: 1 })]) })]));
    const fps = assessAuthoredProjectConformance(registry, fpsProjectTemplate), rts = assessAuthoredProjectConformance(registry, rtsProjectTemplate);
    assert.deepEqual([fps.structurallyCreatable, rts.structurallyCreatable], [true, true]);
    assert.deepEqual([fps.playable, rts.playable], [false, false]);
    assert.deepEqual([fps.entityCount, fps.inputActionCount, fps.navigationCapabilityCount, fps.actionCapabilityCount], [4, 4, 1, 6]);
    assert.deepEqual([rts.entityCount, rts.inputActionCount, rts.navigationCapabilityCount, rts.actionCapabilityCount], [5, 4, 2, 6]);
    assert.equal(fps.missingCapabilities.length, 11);
    assert.equal(rts.missingCapabilities.length, 14);
    assert.deepEqual(fps.workflow, ["select-template", "create-project", "resolve-problems", "save-project", "open-project",
        "start-play", "complete-success-or-failure"]);
    destroyEngineCapabilityRegistry(registry);
});
