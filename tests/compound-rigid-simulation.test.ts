import assert from "node:assert/strict";
import test from "node:test";
import { createCompoundRigidSimulation,
destroyCompoundRigidSimulation, applyCompoundRigidBodyTorque, configureCompoundRigidSimulation, readCompoundRigidSimulationDebugSnapshot,
stepCompoundRigidSimulation, stepCompoundRigidSimulationBudgeted } from "../src/physics/compound-rigid-simulation.ts";
import { createPhysicsEventStream, readPhysicsEvents } from "../src/physics/physics-event-stream.ts";
import { createRigidComBody, readRigidComBodySnapshot } from "../src/physics/rigid-com-body.ts";
import { createRotationalBody } from "../src/physics/rotational-body.ts";
const rotation = () => createRotationalBody(Object.freeze({ orientation: Object.freeze([0, 0, 0, 1]) as readonly [
        number,
        number,
        number,
        number
    ],
    angularVelocity: Object.freeze([0, 0, 0]) as readonly [
        number,
        number,
        number
    ], inertia: Object.freeze([1, 1, 1]) as readonly [
        number,
        number,
        number
    ],
    damping: 0, sleepThreshold: 0, sleepTicks: 10 }));
const sphere = Object.freeze({ kind: "sphere" as const, offset: Object.freeze([0, 0, 0]) as readonly [
        number,
        number,
        number
    ], radius: 1 });
test("AX-PHY-096–098 detect, solve, integrate and publish generic rigid contacts", () => {
    const a = createRigidComBody(new Float64Array([-1, 0, 0]), new Float64Array([1, 0, 0]), 1, rotation(), true);
    const b = createRigidComBody(new Float64Array([1, 0, 0]), new Float64Array([-1, 0, 0]), 1, rotation(), true);
    const events = createPhysicsEventStream(8, 4), simulation = createCompoundRigidSimulation(Object.freeze([
        Object.freeze({ id: "a0000000000000000000000000000001", body: a, children: Object.freeze([sphere]) }),
        Object.freeze({ id: "b0000000000000000000000000000002", body: b, children: Object.freeze([sphere]) }),
    ]), events, true), receipt = stepCompoundRigidSimulation(simulation, 1, .5, .2);
    assert.equal(receipt.contactCount, 1);
    assert.equal(readPhysicsEvents(events)[0]!.kind, "contact-began");
    const debug = readCompoundRigidSimulationDebugSnapshot(simulation);
    assert.equal(debug.bodies.length, 2);
    assert.equal(debug.contactCount, 1);
    assert.equal(debug.cachedManifoldCount, 1);
    assert.equal(Object.isFrozen(debug.bodies[0]!.position), true);
    assert.ok(readRigidComBodySnapshot(a).linearVelocity[0]! < 0);
    assert.ok(readRigidComBodySnapshot(b).linearVelocity[0]! > 0);
    destroyCompoundRigidSimulation(simulation);
    assert.equal(a.closed, true);
});
test("AX-PHY-100–102 integrate constraints, torque, CCD substeps and budget receipts", () => {
    const a = createRigidComBody(new Float64Array([0,
        0, 0]), new Float64Array([3, 0, 0]), 1, rotation(), true), b = createRigidComBody(new Float64Array([3, 0, 0]), new Float64Array([-3,
        0, 0]), 1, rotation(), true), events = createPhysicsEventStream(16, 4), simulation = createCompoundRigidSimulation(Object.freeze([
        Object.freeze({ id: "a0000000000000000000000000000001", body: a, children: Object.freeze([sphere]) }),
        Object.freeze({ id: "b0000000000000000000000000000002", body: b, children: Object.freeze([sphere]) })
    ]), events, true);
    configureCompoundRigidSimulation(simulation, "high", Object.freeze([Object.freeze({ id: "c0000000000000000000000000000003",
            bodyA: "a0000000000000000000000000000001", bodyB: "b0000000000000000000000000000002", restLength: 2, stiffness: .1 })]));
    applyCompoundRigidBodyTorque(simulation, "a0000000000000000000000000000001", 0, 0, 1);
    const receipt = stepCompoundRigidSimulationBudgeted(simulation, 0, .5, .1);
    assert.equal(receipt.substeps, 4);
    assert.equal(receipt.constraintCount, 1);
    assert.ok(receipt.deterministicHash > 0);
    assert.ok(readCompoundRigidSimulationDebugSnapshot(simulation).bodies[0]!.angularVelocity[2]! > 0);
    destroyCompoundRigidSimulation(simulation);
});
