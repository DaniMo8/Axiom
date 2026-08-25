import assert from "node:assert/strict";
import test from "node:test";
import { executeAdvancedJointStep } from "../src/physics/advanced-joint-runtime.ts";
import { createCoreSceneComponentRecord } from "../src/world/core-scene-components.ts";
const entityId = "01890f72-7b2c-7cc8-98c4-dc0c0c073990";
test("AX-PHY-103 deterministically executes authored hinge, slider, and motor joints", () => {
    for (const kind of ["hinge", "slider", "motor"] as const) {
        const component = createCoreSceneComponentRecord("world.physics-joint", Object.freeze({ jointType: kind,
            connectedEntityId: entityId, minimumLimit: -1, maximumLimit: 1, motorSpeed: 2, maximumForce: 100 }));
        assert.equal((component.payload as Readonly<Record<string, unknown>>)["jointType"], kind);
        const request = Object.freeze({ jointId: `joint.${kind}`, kind, position: .95, velocity: 2,
            minimumLimit: -1, maximumLimit: 1, motorSpeed: 2, maximumForce: 100, stepSeconds: .1 });
        assert.deepEqual(executeAdvancedJointStep(request), executeAdvancedJointStep(request));
        assert.deepEqual(executeAdvancedJointStep(request), Object.freeze({ jointId: `joint.${kind}`, kind,
            position: 1, velocity: 0, limited: true }));
    }
});
test("AX-PHY-103 remains bounded on a representative hot path", () => {
    const request = Object.freeze({ jointId: "joint.motor", kind: "motor" as const, position: 0, velocity: 0,
        minimumLimit: -10, maximumLimit: 10, motorSpeed: 4, maximumForce: 50, stepSeconds: 1 / 60 });
    const started = performance.now();
    for (let index = 0; index < 10000; index += 1) executeAdvancedJointStep(request);
    assert.ok(performance.now() - started < 1000);
});
