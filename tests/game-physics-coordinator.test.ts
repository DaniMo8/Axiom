import assert from "node:assert/strict";
import test from "node:test";
import { advanceGamePhysicsCoordinator, createGamePhysicsCoordinator,
destroyGamePhysicsCoordinator, readGamePhysicsCoordinatorSnapshot, resetGamePhysicsCoordinatorProject } from "../src/app/game-physics-coordinator.ts";
test("AX-APP-107–109 create, step, impulse, and project independent physics", () => {
    const owner = createGamePhysicsCoordinator(), initial = readGamePhysicsCoordinatorSnapshot(owner),
    stepped = advanceGamePhysicsCoordinator(owner, "step"), impulse = advanceGamePhysicsCoordinator(owner, "impulse");
    assert.equal(initial.tick, 0);
    assert.equal(stepped.tick, 1);
    assert.ok(stepped.positionY < initial.positionY);
    assert.equal(impulse.tick, 2);
    assert.ok(impulse.velocityY > 0);
    assert.ok(impulse.ownedBytes > 0);
    assert.throws(() => advanceGamePhysicsCoordinator(owner, "bad" as "step"), /action/u);
});
test("AX-APP-110 resets candidate-first and AX-APP-111 closes idempotently", () => {
    const owner = createGamePhysicsCoordinator();
    advanceGamePhysicsCoordinator(owner, "step");
    const generation = owner.generation;
    resetGamePhysicsCoordinatorProject(owner);
    const snapshot = readGamePhysicsCoordinatorSnapshot(owner);
    assert.equal(snapshot.tick, 0);
    assert.ok(snapshot.generation > generation);
    assert.equal(snapshot.positionY, 2);
    destroyGamePhysicsCoordinator(owner);
    destroyGamePhysicsCoordinator(owner);
    assert.equal(owner.closed, true);
    assert.throws(() => readGamePhysicsCoordinatorSnapshot(owner), /closed/u);
});
