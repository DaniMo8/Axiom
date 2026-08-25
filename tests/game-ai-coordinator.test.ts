import assert from "node:assert/strict";
import test from "node:test";
import { advanceGameAiCoordinator, createGameAiCoordinator,
destroyGameAiCoordinator, readGameAiCoordinatorSnapshot, resetGameAiCoordinatorProject } from "../src/app/game-ai-coordinator.ts";
import { setGameAiCoordinatorSchedulingBudget } from "../src/app/game-ai-coordinator.ts";
test("AX-APP-099–101 patrol, chase, calm, and defeated events coordinate AI/perception/navigation", () => {
    const owner = createGameAiCoordinator(), initial = readGameAiCoordinatorSnapshot(owner);
    assert.equal(initial.state, "Patrol");
    const patrol = advanceGameAiCoordinator(owner, "none", 1);
    assert.equal(patrol.patrolWaypoint, 1);
    assert.equal(patrol.pathStatus, "complete");
    assert.equal(patrol.corridorCount, 2);
    assert.equal(patrol.perceptionRequests, 1);
    const chase = advanceGameAiCoordinator(owner, "alert", 2);
    assert.equal(chase.state, "Chase");
    assert.equal(chase.corridorCount, patrol.corridorCount);
    assert.equal(advanceGameAiCoordinator(owner, "calm", 3).state, "Patrol");
    const dead = advanceGameAiCoordinator(owner, "defeated", 4);
    assert.equal(dead.state, "Dead");
    assert.equal(dead.corridorCount, 0);
    assert.throws(() => advanceGameAiCoordinator(owner, "none", 4), /advance/u);
    destroyGameAiCoordinator(owner);
});
test("AX-APP-102 closes every owned subsystem idempotently", () => {
    const owner = createGameAiCoordinator();
    destroyGameAiCoordinator(owner);
    destroyGameAiCoordinator(owner);
    assert.equal(owner.closed, true);
    assert.throws(() => readGameAiCoordinatorSnapshot(owner), TypeError);
});
test("AX-APP-106 replaces project AI authority candidate-first", () => {
    const owner = createGameAiCoordinator();
    advanceGameAiCoordinator(owner, "defeated", 1);
    const generation = owner.generation;
    resetGameAiCoordinatorProject(owner);
    const snapshot = readGameAiCoordinatorSnapshot(owner);
    assert.equal(snapshot.state, "Patrol");
    assert.equal(snapshot.tick, 0);
    assert.equal(snapshot.generation, generation + 1);
    assert.equal(snapshot.corridorCount, 0);
    destroyGameAiCoordinator(owner);
});
test("AX-APP-380 validates and publishes the live scheduling budget", () => {
    const owner = createGameAiCoordinator();
    const receipt = setGameAiCoordinatorSchedulingBudget(owner, 12);
    assert.equal(receipt.schedulingBudget, 12);
    assert.equal(readGameAiCoordinatorSnapshot(owner).schedulingBudget, 12);
    assert.throws(() => setGameAiCoordinatorSchedulingBudget(owner, 0), /budget/u);
    destroyGameAiCoordinator(owner);
});
