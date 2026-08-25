import assert from "node:assert/strict";
import test from "node:test";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace, createProjectWorkspace, exportWorkspaceProject, openWorkspaceProject } from "../src/project/project-workspace.ts";
import { createGameDataCoordinator, destroyGameDataCoordinator, persistGameDataCoordinator, readGameDataCoordinatorSnapshot,
replaceGameDataCoordinatorProject, setGameDataCoordinatorMode, writeGameDataCoordinatorStat } from "../src/app/game-data-coordinator.ts";
const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
const entropy = (bytes: Uint8Array): Uint8Array => bytes.fill(9);
async function workspace(name: string) {
    return createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, name);
}
test("AX-APP-074/077/078 owns canonical default stats and bounded writes", async () => {
    const project = await workspace("Stats"), owner = await createGameDataCoordinator(project);
    assert.deepEqual(readGameDataCoordinatorSnapshot(owner), { mode: "edit", health: 100, mana: 100, ammo: 0, armor: 0, generation: 2 });
    assert.equal(writeGameDataCoordinatorStat(owner, "health", 42.5), 42);
    assert.equal(writeGameDataCoordinatorStat(owner, "ammo", 20000), 9999);
    assert.deepEqual(readGameDataCoordinatorSnapshot(owner), { mode: "edit", health: 42, mana: 100, ammo: 9999, armor: 0, generation: 4 });
    assert.throws(() => writeGameDataCoordinatorStat(owner, "health", Number.NaN), TypeError);
    assert.equal(writeGameDataCoordinatorStat(owner, "mana", 25), 25);
    destroyGameDataCoordinator(owner);
    closeProjectWorkspace(project);
});
test("AX-APP-076 forks Play exactly and discards all Play writes", async () => {
    const project = await workspace("Play"), owner = await createGameDataCoordinator(project);
    writeGameDataCoordinatorStat(owner, "health", 80);
    assert.equal(setGameDataCoordinatorMode(owner, "play"), "play");
    assert.equal(readGameDataCoordinatorSnapshot(owner).health, 80);
    writeGameDataCoordinatorStat(owner, "health", 5);
    assert.equal(setGameDataCoordinatorMode(owner, "paused"), "paused");
    assert.equal(readGameDataCoordinatorSnapshot(owner).health, 5);
    assert.equal(setGameDataCoordinatorMode(owner, "edit"), "edit");
    assert.equal(readGameDataCoordinatorSnapshot(owner).health, 80);
    assert.equal(setGameDataCoordinatorMode(owner, "edit"), "edit");
    destroyGameDataCoordinator(owner);
    closeProjectWorkspace(project);
});
test("AX-APP-075/079 persist, export, Open, and atomically replace authority", async () => {
    const first = await workspace("First"), owner = await createGameDataCoordinator(first);
    writeGameDataCoordinatorStat(owner, "armor", 73);
    await persistGameDataCoordinator(owner, 2000);
    const portable = exportWorkspaceProject(first).bytes, second = await workspace("Second");
    await openWorkspaceProject(second, portable, 2001);
    await replaceGameDataCoordinatorProject(owner, second);
    assert.equal(readGameDataCoordinatorSnapshot(owner).armor, 73);
    await persistGameDataCoordinator(owner, 2002);
    assert.equal(second.project.data.filter(value => value.kind === "axiom.game-data").length, 1);
    setGameDataCoordinatorMode(owner, "play");
    await assert.rejects(persistGameDataCoordinator(owner, 2003), RangeError);
    assert.equal(readGameDataCoordinatorSnapshot(owner).armor, 73);
    destroyGameDataCoordinator(owner);
    closeProjectWorkspace(first);
    closeProjectWorkspace(second);
});
test("AX-APP-080 is idempotent and rejects foreign coordinators", async () => {
    const project = await workspace("Close"), owner = await createGameDataCoordinator(project);
    destroyGameDataCoordinator(owner);
    destroyGameDataCoordinator(owner);
    assert.equal(owner.closed, true);
    assert.throws(() => readGameDataCoordinatorSnapshot(owner), TypeError);
    assert.throws(() => destroyGameDataCoordinator(Object.freeze({ mode: "edit", closed: false })), TypeError);
    closeProjectWorkspace(project);
});
