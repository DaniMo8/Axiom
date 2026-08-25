import assert from "node:assert/strict";
import test from "node:test";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace, createProjectWorkspace } from "../src/project/project-workspace.ts";
import { createGameDataCoordinator,
destroyGameDataCoordinator, setGameDataCoordinatorMode, writeGameDataCoordinatorStat } from "../src/app/game-data-coordinator.ts";
import { createGameTriggerCoordinator,
destroyGameTriggerCoordinator, drainGameTriggerCoordinatorIntents, persistGameTriggerCoordinator, publishGameTriggerStatChange,
readGameTriggerCoordinatorSnapshot, resetGameTriggerCoordinatorProject, setGameTriggerCoordinatorMode } from "../src/app/game-trigger-coordinator.ts";
const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
const entropy = (bytes: Uint8Array): Uint8Array => bytes.fill(11);
async function owners() {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(),
    entropy, "Triggers"), data = await createGameDataCoordinator(workspace), triggers = createGameTriggerCoordinator(data, workspace);
    return { workspace, data, triggers };
}
test("AX-APP-087/089/091/092 publish critical-health and defeated objective outcomes", async () => {
    const value = await owners();
    writeGameDataCoordinatorStat(value.data, "health", 25);
    const critical = publishGameTriggerStatChange(value.triggers, "health", 25), first = readGameTriggerCoordinatorSnapshot(value.triggers);
    assert.equal(critical.effects, 1);
    assert.deepEqual(first.runtime.pendingIntents.map(intent => intent.kind), ["event"]);
    assert.equal(first.runtime.objectives[0]!.state, "active");
    writeGameDataCoordinatorStat(value.data, "health", 0);
    publishGameTriggerStatChange(value.triggers, "health", 0);
    const defeated = readGameTriggerCoordinatorSnapshot(value.triggers);
    assert.equal(defeated.runtime.objectives[0]!.state, "failed");
    assert.deepEqual(defeated.runtime.pendingIntents.map(intent => intent.kind), ["event", "ending"]);
    assert.equal(defeated.causal.records.length, 2);
    assert.equal(drainGameTriggerCoordinatorIntents(value.triggers).intents.length, 2);
    destroyGameTriggerCoordinator(value.triggers);
    destroyGameDataCoordinator(value.data);
    closeProjectWorkspace(value.workspace);
});
test("AX-APP-090 forks trigger and game data for Play then discards both", async () => {
    const value = await owners();
    setGameDataCoordinatorMode(value.data, "play");
    setGameTriggerCoordinatorMode(value.triggers, "play");
    writeGameDataCoordinatorStat(value.data, "health", 0);
    publishGameTriggerStatChange(value.triggers, "health", 0);
    assert.equal(readGameTriggerCoordinatorSnapshot(value.triggers).runtime.objectives[0]!.state, "failed");
    setGameDataCoordinatorMode(value.data, "edit");
    setGameTriggerCoordinatorMode(value.triggers, "edit");
    assert.equal(readGameTriggerCoordinatorSnapshot(value.triggers).runtime.objectives[0]!.state, "active");
    assert.equal(readGameTriggerCoordinatorSnapshot(value.triggers).runtime.pendingIntents.length, 0);
    destroyGameTriggerCoordinator(value.triggers);
    destroyGameDataCoordinator(value.data);
    closeProjectWorkspace(value.workspace);
});
test("AX-APP-093/094 replace project trigger authority and close idempotently", async () => {
    const value = await owners();
    writeGameDataCoordinatorStat(value.data, "health", 0);
    publishGameTriggerStatChange(value.triggers, "health", 0);
    resetGameTriggerCoordinatorProject(value.triggers, value.workspace);
    const snapshot = readGameTriggerCoordinatorSnapshot(value.triggers);
    assert.equal(snapshot.mode, "edit");
    assert.equal(snapshot.runtime.objectives[0]!.state, "active");
    assert.equal(snapshot.runtime.pendingIntents.length, 0);
    assert.equal(snapshot.causal.records.length, 0);
    destroyGameTriggerCoordinator(value.triggers);
    destroyGameTriggerCoordinator(value.triggers);
    assert.equal(value.triggers.closed, true);
    assert.throws(() => readGameTriggerCoordinatorSnapshot(value.triggers), TypeError);
    destroyGameDataCoordinator(value.data);
    closeProjectWorkspace(value.workspace);
});
test("AX-APP-098 persists authoring trigger authority and restores it after project Open", async () => {
    const value = await owners();
    writeGameDataCoordinatorStat(value.data, "health", 0);
    publishGameTriggerStatChange(value.triggers, "health", 0);
    await persistGameTriggerCoordinator(value.triggers, 1100);
    const restoredData = await createGameDataCoordinator(value
        .workspace), restored = createGameTriggerCoordinator(restoredData, value.workspace), snapshot = readGameTriggerCoordinatorSnapshot(restored);
    assert.equal(snapshot.runtime.objectives[0]!.state, "failed");
    assert.deepEqual(snapshot.runtime.pendingIntents.map(intent => intent.kind), ["event", "ending"]);
    setGameTriggerCoordinatorMode(value.triggers, "play");
    await assert.rejects(() => persistGameTriggerCoordinator(value.triggers, 1101), /persistence input/u);
    destroyGameTriggerCoordinator(restored);
    destroyGameDataCoordinator(restoredData);
    destroyGameTriggerCoordinator(value.triggers);
    destroyGameDataCoordinator(value.data);
    closeProjectWorkspace(value.workspace);
});
