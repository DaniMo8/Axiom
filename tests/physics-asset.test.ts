import assert from "node:assert/strict";
import test from "node:test";
import { compilePhysicsAsset, decodePhysicsAsset, encodePhysicsAsset } from "../src/assets/physics-asset.ts";
const document = { name: "Hero ragdoll", shapes: [{ id: 0, kind: "capsule", position: [0, 1, 0],
            rotation: [0, 0, 0, 1], parameters: [.3, 1.2] }], body: { mass: 70, centerOfMass: [0, 1, 0],
        inertia: [8, 4, 8], friction: .6, restitution: .1 }, constraints: [{ id: 0, kind: "ball", bodyA: 0,
            bodyB: 1, minimum: -45, maximum: 45 }], ragdoll: [{ joint: 0, shape: 0, constraint: 0 }] };
test("AX-ADB-078..080 canonicalize compound physics assets", () => {
    const compiled = compilePhysicsAsset(document), bytes = encodePhysicsAsset(document);
    assert.deepEqual(decodePhysicsAsset(bytes), compiled);
    assert.ok(Object.isFrozen(compiled.shapes));
    const malformed = structuredClone(document);
    malformed.body.inertia[0] = 0;
    assert.throws(() => compilePhysicsAsset(malformed), /number/u);
});
