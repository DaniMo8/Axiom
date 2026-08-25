import assert from "node:assert/strict";
import test from "node:test";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { createNewProjectEnvelope, encodeProjectFile } from "../src/project/project-document.ts";
import { sha256ProjectBytes } from "../src/project/project-digest.ts";
import { validateProjectEnvelope, type ProjectEnvelopeV1 } from "../src/project/project-envelope.ts";
import type { ProjectCommandRecord } from "../src/project/project-journal.ts";
import { closeIndexedDbProjectStore, openIndexedDbProjectStore } from "../src/platform/indexeddb-project-store.ts";
import { closeProjectWorkspace, commitWorkspaceGameData,
commitWorkspaceProjectAssetImport, commitWorkspaceAuthoredAuthorities, commitWorkspaceProjectCommand, commitWorkspaceProjectCommandV2,
commitWorkspaceProjectCommandV2UnchangedReferences, commitWorkspaceTriggerState, commitWorkspaceWorldScene, copyWorkspaceWorldScene,
commitWorkspaceMultiSceneEdit, commitWorkspaceDerivedValues, copyWorkspaceDerivedValues, commitWorkspaceDataTable, copyWorkspaceDataTable,
commitWorkspaceGenericSchema, copyWorkspaceGenericSchema, commitWorkspaceDeclaredScopes, copyWorkspaceDeclaredScopes, copyWorkspaceAuthoredAuthorities,
copyWorkspaceGameData, copyWorkspaceProjectBlob, copyWorkspaceTriggerState, createProjectWorkspace, exportWorkspaceProject, newWorkspaceProject,
openWorkspaceProject, adoptWorkspaceCapabilityV2, renameWorkspaceProjectV2, saveWorkspaceProjectV2 } from "../src/project/project-workspace.ts";
import { decodeProjectBundleV2 } from "../src/project/project-bundle-v2.ts";
import { createProjectV1MigrationPlan } from "../src/project/project-v1-migration-plan.ts";
import { FakeIndexedDbFactory } from "./support/fake-indexeddb.ts";
import { commitDataTableRow, createDataTable, destroyDataTable, readDataTableWindow } from "../src/game-data/data-table.ts";
const projectId = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f", sceneId = "017f22e2-79b0-7000-8000-000000000001";
const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
const hex = (bytes: Uint8Array): string => Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
const entropy = (bytes: Uint8Array) => bytes.fill(7);
const dataId = "01890f50-7b2c-7cc8-98c4-dc0c0c07398f", commandId = "01890f51-7b2c-7cc8-98c4-dc0c0c07398f";
const authoredData = Object.freeze({ definitions: Object.freeze([Object.freeze({ id: "00000000000000000000000000000001",
            label: "Health", kind: "number" as const, scope: "campaign" as const, minimum: 0, maximum: 100, defaultValue: 100 })]),
    owners: Object.freeze([Object.freeze({ id: "10000000000000000000000000000000", label: "Player" })]),
    values: Object.freeze({ "10000000000000000000000000000000": Object.freeze({ "00000000000000000000000000000001": 75 }) }) });
const authoredEvents = Object.freeze([Object.freeze({ id: "10000000000000000000000000000000", typeId: "input.activate",
        targetEntityId: null, nextIds: Object.freeze([]) })]);
async function workspaceCommand(current: ProjectEnvelopeV1): Promise<{
    next: ProjectEnvelopeV1;
    command: ProjectCommandRecord;
}> {
    const next = validateProjectEnvelope({ ...current, revision: current.revision + 1,
        data: [...current.data, { id: dataId, name: "Generated", kind: "flag", payload: { value: true } }] });
    const previousHash = await sha256ProjectBytes(encodeProjectFile(current), sha);
    const resultHash = await sha256ProjectBytes(encodeProjectFile(next), sha);
    return { next, command: Object.freeze({ id: commandId, baseRevision: current.revision,
            resultRevision: next.revision, previousHash, resultHash, payload: Object.freeze({ operation: "add-data", id: dataId }),
            inverse: Object.freeze({ operation: "remove-data", id: dataId }), checkpointBarrier: false,
            readIds: Object.freeze([]), writeIds: Object.freeze([dataId]) }) };
}
test("AX-PRJ-026 restores or creates and checkpoints a writable workspace", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Workspace Restore", 1);
    const first = await createProjectWorkspace(store, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Untitled Project");
    const projectIdValue = first.projectId;
    assert.equal(first.autosaveState, "saved");
    assert.equal(first.lastCheckpoint!.revision, 0);
    closeProjectWorkspace(first);
    const restored = await createProjectWorkspace(store, projectIdValue, "aa".repeat(16), 1001, 5000, sha, createProjectIdGenerator(), entropy, "Unused");
    assert.equal(restored.projectId, projectIdValue);
    assert.equal(restored.projectName, "Untitled Project");
    assert.equal(restored.autosaveState, "saved");
});
test("AX-PRJ-026 supports storage-unavailable and live-owner read-only states", async () => {
    const fallback = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Offline");
    assert.equal(fallback.autosaveState, "unavailable");
    assert.equal(fallback.projectName, "Offline");
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Workspace Readonly", 1);
    const first = await createProjectWorkspace(store, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Owned");
    const second = await createProjectWorkspace(store, first.projectId, "bb".repeat(16), 1001, 5000, sha, createProjectIdGenerator(), entropy, "Unused");
    assert.equal(second.autosaveState, "read-only");
    assert.equal(second.projectId, first.projectId);
});
test("AX-PRJ-027 atomically creates a distinct named project", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "First");
    const prior = workspace.projectId, project = await newWorkspaceProject(workspace, "Second 😀", 1001);
    assert.notEqual(project.projectId, prior);
    assert.equal(workspace.projectName, "Second 😀");
    assert.equal(workspace.project, project);
    await assert.rejects(newWorkspaceProject(workspace, "", 1002));
    assert.equal(workspace.project, project);
});
test("AX-PRJ-028 opens canonical project bytes and preserves former state on rejection", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "First");
    const imported = createNewProjectEnvelope(projectId, sceneId, "Imported");
    await openWorkspaceProject(workspace, encodeProjectFile(imported), 1001);
    assert.equal(workspace.projectId, projectId);
    assert.equal(workspace.projectName, "Imported");
    const prior = workspace.project;
    await assert.rejects(openWorkspaceProject(workspace, new Uint8Array([1, 2]), 1002));
    assert.equal(workspace.project, prior);
});
test("AX-PRJ-029 emits independent bytes and portable bounded filenames", async () => {
    const workspace
    = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "  Bad<>:\"/\\|?* Name.  ");
    const first = exportWorkspaceProject(workspace), second = exportWorkspaceProject(workspace);
    assert.equal(first.fileName, "Bad- Name.axiom");
    assert.notEqual(first.bytes, second.bytes);
    assert.deepEqual(first.bytes, second.bytes);
    first.bytes.fill(0);
    assert.notEqual(second.bytes[0], 0);
});
test("AX-PRJ-053 failure-atomically replaces the current World scene payload", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "World");
    const currentSceneId = workspace.project.scenes[0]!.id, sceneCommand = "01890f52-7b2c-7cc8-98c4-dc0c0c07398f";
    await commitWorkspaceWorldScene(workspace, currentSceneId, Object.freeze({ sceneId: currentSceneId, revision: 0,
        entities: Object.freeze([]) }), sceneCommand);
    assert.equal(workspace.project.revision, 1);
    assert.equal(workspace.project.scenes[0]!.kind, "axiom.scene-document");
    const retained = workspace.project;
    await assert.rejects(commitWorkspaceWorldScene(workspace, currentSceneId, Object.freeze({}), currentSceneId));
    assert.equal(workspace.project, retained);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-066 preserves an independently owned World scene through Save/Open", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Scene");
    const sceneId = workspace.project.scenes[0]!.id, payload = Object.freeze({ sceneId, revision: 7,
        entities: Object.freeze([Object.freeze({ id: "019b86c7-4100-7000-8000-000000000002", name: "Saved" })]) });
    await commitWorkspaceWorldScene(workspace, sceneId, payload, "01890f52-7b2c-7cc8-98c4-dc0c0c07398f");
    const portable = exportWorkspaceProject(workspace),
    reopened = await createProjectWorkspace(null, null, "bb".repeat(16), 1001, 5000, sha, createProjectIdGenerator(), entropy, "Replacement");
    await openWorkspaceProject(reopened, portable.bytes, 1002);
    const copy = copyWorkspaceWorldScene(reopened, sceneId);
    assert.deepEqual(copy.payload, payload);
    assert.notEqual(copy.payload, payload);
    closeProjectWorkspace(reopened);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-068 journal-publishes multi-scene edits and preserves state on rejection", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Scenes");
    const second = "01890f31-7b2c-7cc8-98c4-dc0c0c07398f", command = "01890f32-7b2c-7cc8-98c4-dc0c0c07398f";
    await commitWorkspaceMultiSceneEdit(workspace, Object.freeze({ kind: "create", sceneId: second, name: "Arena" }), command);
    assert.equal(workspace.project.scenes.length, 2);
    const retained = workspace.project;
    await assert.rejects(commitWorkspaceMultiSceneEdit(workspace, Object.freeze({ kind: "delete", sceneId: "bad" }), command));
    assert.equal(workspace.project, retained);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-058/059 atomically save, export, open and copy paired authored authorities", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Authored");
    await commitWorkspaceAuthoredAuthorities(workspace, authoredData,
    authoredEvents, "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", "01890f71-7b2c-7cc8-98c4-dc0c0c07398f", "01890f72-7b2c-7cc8-98c4-dc0c0c07398f");
    assert.equal(workspace.project.revision, 1);
    const copy = copyWorkspaceAuthoredAuthorities(workspace)!;
    assert.deepEqual(copy.data, authoredData);
    assert.deepEqual(copy.events, authoredEvents);
    const portable = exportWorkspaceProject(workspace),
    reopened = await createProjectWorkspace(null, null, "bb".repeat(16), 1001, 5000, sha, createProjectIdGenerator(), entropy, "Replacement");
    await openWorkspaceProject(reopened, portable.bytes, 1002);
    assert.deepEqual(copyWorkspaceAuthoredAuthorities(reopened), copy);
    closeProjectWorkspace(reopened);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-058 rejects either hostile candidate without partial project publication", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Atomic authored");
    const retained = workspace.project, hostile = structuredClone(authoredData) as {
        values: Record<string, Record<string, number>>;
    };
    hostile.values["10000000000000000000000000000000"]!["00000000000000000000000000000001"] = 101;
    await assert.rejects(() => commitWorkspaceAuthoredAuthorities(workspace, Object.freeze(hostile) as typeof authoredData,
    authoredEvents, "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", "01890f71-7b2c-7cc8-98c4-dc0c0c07398f", "01890f72-7b2c-7cc8-98c4-dc0c0c07398f"));
    assert.equal(workspace.project, retained);
    assert.deepEqual(workspace.project.data, retained.data);
    assert.deepEqual(workspace.project.gameplay, retained.gameplay);
    assert.equal(workspace.project.data[0]!.kind, "axiom.data-root");
    assert.equal(workspace.project.gameplay[0]!.kind, "axiom.game-document");
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-043–044 atomically own, export, open, copy, and replace project asset bytes", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Portable assets");
    const sourceKey = "0123456789abcdef0123456789abcdef";
    const projectAssetId = "01890f60-7b2c-7cc8-98c4-dc0c0c07398f";
    const bytes = new Uint8Array([1, 3, 3, 7]), hash = hex(await sha(bytes));
    const record = Object.freeze({ assetId: sourceKey, displayName: "Hero", kind: "model" as const,
        sourceHash: hash, recipeHash: "2".repeat(64), artifactKey: "3".repeat(64), dependencyIds: Object.freeze([]) });
    assert.equal(await commitWorkspaceProjectAssetImport(workspace,
    record, bytes, "model/gltf-binary", projectAssetId, "01890f61-7b2c-7cc8-98c4-dc0c0c07398f"), null);
    assert.equal(workspace.project.revision, 1);
    assert.deepEqual(copyWorkspaceProjectBlob(workspace, hash), bytes);
    const portable = exportWorkspaceProject(workspace);
    assert.deepEqual(portable.bytes.slice(0, 8), new TextEncoder().encode("AXIOMPKG"));
    const reopened = await createProjectWorkspace(null, null, "bb".repeat(16), 1001, 5000, sha, createProjectIdGenerator(), entropy, "Replacement");
    await openWorkspaceProject(reopened, portable.bytes, 1002);
    assert.deepEqual(copyWorkspaceProjectBlob(reopened, hash), bytes);
    const nextBytes = new Uint8Array([8, 5, 4, 2, 1]), nextHash = hex(await sha(nextBytes));
    const replacement = Object.freeze({ ...record, sourceHash: nextHash, artifactKey: "4".repeat(64) });
    await commitWorkspaceProjectAssetImport(reopened, replacement, nextBytes, "model/gltf-binary", projectAssetId, "01890f62-7b2c-7cc8-98c4-dc0c0c07398f");
    assert.deepEqual(copyWorkspaceProjectBlob(reopened, nextHash), nextBytes);
    assert.throws(() => copyWorkspaceProjectBlob(reopened, hash), /missing/u);
    closeProjectWorkspace(reopened);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-043 preserves project and blob authority on hostile import failure", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Atomic assets");
    const before = workspace.project, bytes = new Uint8Array([1]);
    const invalid = Object.freeze({ assetId: "0".repeat(32), displayName: "Bad", kind: "model" as const,
        sourceHash: "f".repeat(64), recipeHash: "2".repeat(64), artifactKey: "3".repeat(64), dependencyIds: Object.freeze([]) });
    await assert.rejects(() => commitWorkspaceProjectAssetImport(workspace,
    invalid, bytes, "model/gltf-binary", "01890f63-7b2c-7cc8-98c4-dc0c0c07398f", "01890f64-7b2c-7cc8-98c4-dc0c0c07398f"));
    assert.equal(workspace.project, before);
    assert.equal(workspace.project.blobs.length, 0);
    assert.throws(() => copyWorkspaceProjectBlob(workspace, "f".repeat(64)), /missing/u);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-049–050 atomically commit, replace, export, open, and copy canonical AXDAT1", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy,
    "Game data"), entryId = "01890f69-7b2c-7cc8-98c4-dc0c0c07398f", first = new TextEncoder().encode('{"format":"AXDAT1","schema":[],"owners":[]}');
    assert.equal(await commitWorkspaceGameData(workspace, first, entryId, "01890f6a-7b2c-7cc8-98c4-dc0c0c07398f"), null);
    const copied = copyWorkspaceGameData(workspace);
    assert.equal(copied?.entryId, entryId);
    assert.deepEqual(copied?.bytes, first);
    copied!.bytes.fill(0);
    assert.deepEqual(copyWorkspaceGameData(workspace)?.bytes, first);
    const portable = exportWorkspaceProject(workspace),
    reopened = await createProjectWorkspace(null, null, "bb".repeat(16), 1001, 5000, sha, createProjectIdGenerator(), entropy, "Replacement");
    await openWorkspaceProject(reopened, portable.bytes, 1002);
    assert.deepEqual(copyWorkspaceGameData(reopened)?.bytes, first);
    const priorDigest = reopened.project.blobs[0]!.sha256, second = new TextEncoder().encode('{"format":"AXDAT1","schema":[[]],"owners":[]}');
    await commitWorkspaceGameData(reopened, second, entryId, "01890f6b-7b2c-7cc8-98c4-dc0c0c07398f");
    assert.deepEqual(copyWorkspaceGameData(reopened)?.bytes, second);
    assert.throws(() => copyWorkspaceProjectBlob(reopened, priorDigest), /missing/u);
    closeProjectWorkspace(reopened);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-049 preserves workspace and blobs on noncanonical or invalid game data", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy,
    "Atomic data"), before = workspace.project, entryId = "01890f6c-7b2c-7cc8-98c4-dc0c0c07398f", command = "01890f6d-7b2c-7cc8-98c4-dc0c0c07398f";
    await assert.rejects(() =>
    commitWorkspaceGameData(workspace, new TextEncoder().encode('{ "format":"AXDAT1","schema":[],"owners":[]}'), entryId, command), /canonical/u);
    await assert.rejects(() =>
    commitWorkspaceGameData(workspace, new TextEncoder().encode('{"format":"NOPE","schema":[],"owners":[]}'), entryId, command), /document/u);
    assert.equal(workspace.project, before);
    assert.equal(workspace.project.blobs.length, 0);
    assert.equal(copyWorkspaceGameData(workspace), null);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-049–050 restore exact game-data sidecars after IndexedDB reload", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Workspace Game Data Sidecar",
    1), workspace = await createProjectWorkspace(store, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy,
    "Durable data"), bytes = new TextEncoder().encode('{"format":"AXDAT1","schema":[],"owners":[]}'), entryId = "01890f6e-7b2c-7cc8-98c4-dc0c0c07398f";
    await commitWorkspaceGameData(workspace, bytes, entryId, "01890f6f-7b2c-7cc8-98c4-dc0c0c07398f");
    const id = workspace.projectId;
    closeProjectWorkspace(workspace);
    const restored = await createProjectWorkspace(store, id, "bb".repeat(16), 7000, 5000, sha, createProjectIdGenerator(), entropy, "Unused");
    assert.equal(restored.project.data.find(entry => entry.kind === "axiom.game-data")?.id, entryId);
    assert.deepEqual(copyWorkspaceGameData(restored)?.bytes, bytes);
    closeProjectWorkspace(restored);
    closeIndexedDbProjectStore(store);
});
test("AX-PRJ-051–052 commit, replace, export, open, and independently copy AXTRG1", async () => {
    const workspace = await createProjectWorkspace(null,
    null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Triggers"), entryId = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f",
    first = new TextEncoder().encode('{"format":"AXTRG1","generation":0,"intents":[],"lastTick":-1,"objectives":[],"triggers":[]}');
    assert.equal(await commitWorkspaceTriggerState(workspace, first, entryId, "01890f71-7b2c-7cc8-98c4-dc0c0c07398f"), null);
    const copy = copyWorkspaceTriggerState(workspace);
    assert.equal(copy?.entryId, entryId);
    assert.deepEqual(copy?.bytes, first);
    copy!.bytes.fill(0);
    assert.deepEqual(copyWorkspaceTriggerState(workspace)?.bytes, first);
    const portable = exportWorkspaceProject(workspace),
    reopened = await createProjectWorkspace(null, null, "bb".repeat(16), 1001, 5000, sha, createProjectIdGenerator(), entropy, "Replacement");
    await openWorkspaceProject(reopened, portable.bytes, 1002);
    assert.deepEqual(copyWorkspaceTriggerState(reopened)?.bytes, first);
    const second = new TextEncoder().encode('{"format":"AXTRG1","generation":1,"intents":[],"lastTick":2,"objectives":[],"triggers":[]}');
    await commitWorkspaceTriggerState(reopened, second, entryId, "01890f72-7b2c-7cc8-98c4-dc0c0c07398f");
    assert.equal(reopened.project.gameplay.find(entry => entry.kind === "axiom.trigger-state")?.id, entryId);
    assert.deepEqual(copyWorkspaceTriggerState(reopened)?.bytes, second);
    closeProjectWorkspace(reopened);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-051 rejects noncanonical and colliding trigger state without publication", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy,
    "Atomic triggers"), before = workspace.project, entryId = "01890f73-7b2c-7cc8-98c4-dc0c0c07398f", command = "01890f74-7b2c-7cc8-98c4-dc0c0c07398f";
    await assert.rejects(() => commitWorkspaceTriggerState(workspace, new TextEncoder()
        .encode('{ "format":"AXTRG1","generation":0,"intents":[],"lastTick":-1,"objectives":[],"triggers":[]}'), entryId, command), /canonical/u);
    await assert.rejects(() => commitWorkspaceTriggerState(workspace, new TextEncoder()
        .encode('{"format":"NOPE","generation":0,"intents":[],"lastTick":-1,"objectives":[],"triggers":[]}'), entryId, command), /document/u);
    assert.equal(workspace.project, before);
    assert.equal(copyWorkspaceTriggerState(workspace), null);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-045–046 restore exact imported source bytes after IndexedDB reload", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Workspace Asset Sidecar", 1);
    const workspace = await createProjectWorkspace(store, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Durable assets");
    const bytes = new Uint8Array([9, 8, 7, 6, 5]), hash = hex(await sha(bytes));
    const record = Object.freeze({ assetId: "1123456789abcdef0123456789abcdef", displayName: "Durable Hero",
        kind: "model" as const, sourceHash: hash, recipeHash: "2".repeat(64), artifactKey: "3".repeat(64),
        dependencyIds: Object.freeze([]) });
    await commitWorkspaceProjectAssetImport(workspace,
    record, bytes, "model/gltf-binary", "01890f65-7b2c-7cc8-98c4-dc0c0c07398f", "01890f66-7b2c-7cc8-98c4-dc0c0c07398f");
    const id = workspace.projectId;
    closeProjectWorkspace(workspace);
    const restored = await createProjectWorkspace(store, id, "bb".repeat(16), 7000, 5000, sha, createProjectIdGenerator(), entropy, "Unused");
    assert.equal(restored.project.assets.filter(entry => entry.kind !== "axiom.asset-library").length, 1);
    assert.equal(restored.project.assets[0]!.kind, "axiom.asset-library");
    assert.deepEqual(copyWorkspaceProjectBlob(restored, hash), bytes);
    closeProjectWorkspace(restored);
    closeIndexedDbProjectStore(store);
});
test("AX-PRJ-046 rejects a corrupted or missing source sidecar before workspace publication", async () => {
    const factory = new FakeIndexedDbFactory(), store = await openIndexedDbProjectStore(factory as unknown as IDBFactory, "Workspace Corrupt Sidecar", 1);
    const workspace = await createProjectWorkspace(store, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Corrupt assets");
    const bytes = new Uint8Array([4, 2]), hash = hex(await sha(bytes));
    const record = Object.freeze({ assetId: "2123456789abcdef0123456789abcdef", displayName: "Source",
        kind: "model" as const, sourceHash: hash, recipeHash: "2".repeat(64), artifactKey: "3".repeat(64),
        dependencyIds: Object.freeze([]) });
    await commitWorkspaceProjectAssetImport(workspace,
    record, bytes, "model/gltf-binary", "01890f67-7b2c-7cc8-98c4-dc0c0c07398f", "01890f68-7b2c-7cc8-98c4-dc0c0c07398f");
    const id = workspace.projectId;
    closeProjectWorkspace(workspace);
    const key = JSON.stringify([id, "blob", hash]), records = factory.database!.records.get("generations")!;
    const stored = records.get(key) as Record<string, unknown>;
    records.set(key, { ...stored, bytes: new Uint8Array([0, 2]) });
    await assert.rejects(() => createProjectWorkspace(store, id, "bb".repeat(16), 7000, 5000, sha, createProjectIdGenerator(), entropy, "Unused"), /digest/u);
    records.delete(key);
    await assert.rejects(() => createProjectWorkspace(store, id, "cc".repeat(16), 7001, 5000, sha, createProjectIdGenerator(), entropy, "Unused"), /missing/u);
    closeIndexedDbProjectStore(store);
});
test("AX-PRJ-030 closes idempotently, rejects foreign owners, and leaves shared store open", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Workspace Close", 1);
    const workspace = await createProjectWorkspace(store, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Close");
    closeProjectWorkspace(workspace);
    closeProjectWorkspace(workspace);
    assert.equal(workspace.closed, true);
    assert.equal(store.closed, false);
    assert.throws(() => exportWorkspaceProject(workspace));
    assert.throws(() => closeProjectWorkspace({} as typeof workspace));
    closeIndexedDbProjectStore(store);
});
test("AX-PRJ-031 atomically adopts a validated command without persistence", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Portable");
    const prior = workspace.project, { next, command } = await workspaceCommand(prior);
    assert.equal(await commitWorkspaceProjectCommand(workspace, next, command), null);
    assert.equal(workspace.project.revision, 1);
    assert.deepEqual(encodeProjectFile(workspace.project), encodeProjectFile(next));
    const divergent = Object.freeze({ ...command, baseRevision: 1, resultRevision: 2,
        id: "01890f52-7b2c-7cc8-98c4-dc0c0c07398f" });
    await assert.rejects(() => commitWorkspaceProjectCommand(workspace, next, divergent), /revision/u);
    assert.equal(workspace.project.revision, 1);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-172 atomically adopts a command with explicit refreshed v2 authority", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(),
    entropy, "V2 Command"), { next, command } = await workspaceCommand(workspace.project), plan = await createProjectV1MigrationPlan(next, sha);
    const game = plan.documents.find(document => document.id.kind === "game-document")!.id;
    const scene = plan.documents.find(document => document.id.kind === "scene")!.id;
    await commitWorkspaceProjectCommandV2(workspace, next, command, Object.freeze(plan.documents.map(document =>
    document.id)), Object.freeze([Object.freeze({ source: game, target: scene, fieldPath: "/startSceneId" })]),
    Object.freeze({ target: "web", entryGameId: game.value, startSceneId: scene.value, capabilityLock: Object.freeze([]),
        quality: "balanced", offline: true }));
    assert.equal(workspace.project.revision, 1);
    assert.equal(workspace.v2PersistenceReady, true);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-173 preserves reviewed topology and routes legacy adapters through v2", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "V2 Unchanged",
    1), workspace = await createProjectWorkspace(store, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "V2 Unchanged");
    await saveWorkspaceProjectV2(workspace);
    const current = workspace.project, next = validateProjectEnvelope({ ...current, revision: 1,
        extensions: { ...current.extensions,
            "axiom.project":
            { name: "Renamed", createdWith: "0.1.0" } } }), previousHash = await sha256ProjectBytes(encodeProjectFile(current),
            sha), resultHash = await sha256ProjectBytes(encodeProjectFile(next), sha), command: ProjectCommandRecord = Object.freeze({
        id: commandId, baseRevision: 0, resultRevision: 1, previousHash, resultHash,
        payload: Object.freeze({ operation: "rename-project" }), inverse: Object.freeze({ operation: "restore-project-name" }),
        checkpointBarrier: false, readIds: Object.freeze([]), writeIds: Object.freeze([current.projectId])
    });
    await commitWorkspaceProjectCommandV2UnchangedReferences(workspace, next, command);
    assert.equal(workspace.projectName, "Renamed");
    assert.equal(workspace.v2PersistenceReady, true);
    const later = validateProjectEnvelope({ ...workspace.project, revision: 2 });
    const laterCommand = Object.freeze({ ...command, id: "01890f55-7b2c-7cc8-98c4-dc0c0c07398f", baseRevision: 1,
        resultRevision: 2, previousHash: await sha256ProjectBytes(encodeProjectFile(workspace.project), sha),
        resultHash: await sha256ProjectBytes(encodeProjectFile(later), sha) });
    await commitWorkspaceProjectCommand(workspace, later, laterCommand);
    assert.equal(workspace.v2PersistenceReady, true);
    closeProjectWorkspace(workspace);
    closeIndexedDbProjectStore(store);
});
test("AX-PRJ-174 renames a reviewed project through the unchanged-reference v2 path", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Before Rename");
    await saveWorkspaceProjectV2(workspace);
    await renameWorkspaceProjectV2(workspace, "After Rename", commandId);
    assert.equal(workspace.projectName, "After Rename");
    assert.equal(workspace.project.revision, 1);
    assert.equal(workspace.v2PersistenceReady, true);
    assert.equal((await saveWorkspaceProjectV2(workspace)).fileName, "After Rename.axiom2");
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-190 adopts exact approved capability evidence into portable project authority", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Capability Adoption");
    await saveWorkspaceProjectV2(workspace);
    const authorization = Object.freeze({ format: "AXPROJECTCAPADOPT1" as const, projectId: workspace.projectId,
        requestId: "AX-REQ-20260824-ADOPT1", contractId: "AX-WLD-001", version: "1.0.0",
        publicationHash: "a".repeat(64), artifactHash: "b".repeat(64), evidenceHash: "c".repeat(64),
        externalLockHash: "d".repeat(64) }), adoptionCommandId = "01890f57-7b2c-7cc8-98c4-dc0c0c07398f";
    const receipt = await adoptWorkspaceCapabilityV2(workspace, authorization, adoptionCommandId);
    assert.equal(receipt.changed, true);
    assert.equal(receipt.priorProjectRevision, 0);
    assert.equal(receipt.resultProjectRevision, 1);
    assert.match(receipt.receiptHash, /^[a-f0-9]{64}$/u);
    const saved = await saveWorkspaceProjectV2(workspace), decoded = await decodeProjectBundleV2(saved.bytes, sha);
    assert.deepEqual(decoded.packageV2.manifest.buildSettings.capabilityLock, [{ contractId: "AX-WLD-001", version: "1.0.0", evidenceHash: "c".repeat(64) }]);
    const repeat = await adoptWorkspaceCapabilityV2(workspace, authorization, "01890f58-7b2c-7cc8-98c4-dc0c0c07398f");
    assert.equal(repeat.changed, false);
    assert.equal(workspace.project.revision, 1);
    await assert.rejects(adoptWorkspaceCapabilityV2(workspace, Object.freeze({ ...authorization,
        version: "2.0.0" }), "01890f59-7b2c-7cc8-98c4-dc0c0c07398f"), /conflicts/u);
    assert.equal(workspace.project.revision, 1);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-031 checkpoints before publication and restores exact committed bytes", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Workspace Command", 1);
    const workspace = await createProjectWorkspace(store, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Persisted");
    const { next, command } = await workspaceCommand(workspace.project);
    const receipt = await commitWorkspaceProjectCommand(workspace, next, command);
    assert.equal(receipt?.revision, 1);
    assert.notEqual(workspace.lastCheckpoint?.hash, command.resultHash);
    const id = workspace.projectId;
    closeProjectWorkspace(workspace);
    const restored = await createProjectWorkspace(store, id, "bb".repeat(16), 7000, 5000, sha, createProjectIdGenerator(), entropy, "Unused");
    assert.deepEqual(encodeProjectFile(restored.project), encodeProjectFile(next));
    closeProjectWorkspace(restored);
    closeIndexedDbProjectStore(store);
});
test("AX-PRJ-031 fences concurrent workspace mutation and releases after failure", async () => {
    let release!: () => void, entered!: () => void;
    const enteredPromise = new Promise<void>(resolve => { entered = resolve; });
    const releasePromise = new Promise<void>(resolve => { release = resolve; });
    let calls = 0, armed = false;
    const gatedSha = async (bytes: Uint8Array): Promise<Uint8Array> => {
        calls += 1;
        if (armed && calls === 1) {
            entered();
            await releasePromise;
        }
        return sha(bytes);
    };
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, gatedSha, createProjectIdGenerator(), entropy, "Fenced");
    calls = 0; armed = true;
    const { next, command } = await workspaceCommand(workspace.project);
    const pending = commitWorkspaceProjectCommand(workspace, next, command);
    await enteredPromise;
    await assert.rejects(() => newWorkspaceProject(workspace, "Blocked", 1001), /progress/u);
    await assert.rejects(() => openWorkspaceProject(workspace, encodeProjectFile(next), 1001), /progress/u);
    await assert.rejects(() => commitWorkspaceProjectCommand(workspace, next, command), /progress/u);
    release();
    await pending;
    assert.equal(workspace.project.revision, 1);
    const invalid = validateProjectEnvelope({ ...workspace.project, revision: 2,
        data: [...workspace.project.data, { id: "01890f53-7b2c-7cc8-98c4-dc0c0c07398f", name: "Next", kind: "flag", payload: {} }] });
    await assert.rejects(() => commitWorkspaceProjectCommand(workspace,
    invalid, Object.freeze({ ...command, id: "01890f54-7b2c-7cc8-98c4-dc0c0c07398f", baseRevision: 1, resultRevision: 2 })), /diverges/u);
    await newWorkspaceProject(workspace, "Fence released", 1002);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-031 rejects read-only persistence and digest failure without publication", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Workspace Rejection", 1);
    const owner = await createProjectWorkspace(store, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Owner");
    const readOnly = await createProjectWorkspace(store, owner.projectId, "bb".repeat(16), 1001, 5000, sha, createProjectIdGenerator(), entropy, "Unused");
    const before = readOnly.project, { next, command } = await workspaceCommand(before);
    await assert.rejects(() => commitWorkspaceProjectCommand(readOnly, next, command), /read-only/u);
    assert.equal(readOnly.project, before);
    let rejectHash = false;
    const failing = await createProjectWorkspace(null,
    null, "cc".repeat(16), 1002, 5000, async bytes => rejectHash ? Promise.reject(new Error("hash failed")) : sha(bytes),
    createProjectIdGenerator(), entropy, "Failure");
    rejectHash = true;
    const candidate = validateProjectEnvelope({ ...failing.project, revision: 1,
        data: [{ id: dataId, name: "Generated", kind: "flag", payload: {} }] });
    await assert.rejects(() => commitWorkspaceProjectCommand(failing, candidate, command), /hash failed/u);
    assert.equal(failing.project.revision, 0);
    closeProjectWorkspace(failing);
    closeProjectWorkspace(readOnly);
    closeProjectWorkspace(owner);
    closeIndexedDbProjectStore(store);
});
test("AX-PRJ-069–070 atomically persist and independently copy derived values", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Derived");
    const definitions = Object.freeze([Object.freeze({ id: "score.total", expression: Object.freeze({ kind: "constant" as const, value: 10 }) })]);
    await commitWorkspaceDerivedValues(workspace, definitions, "01890f75-7b2c-7cc8-98c4-dc0c0c07398f", "01890f76-7b2c-7cc8-98c4-dc0c0c07398f");
    const copy = copyWorkspaceDerivedValues(workspace)!;
    assert.deepEqual(copy.definitions, definitions);
    assert.equal(Object.isFrozen(copy.definitions[0]!.expression), true);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-071–072 atomically persist and independently restore data tables", async () => {
    const workspace = await createProjectWorkspace(null,
    null, "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Tables"), table = createDataTable(Object.freeze([Object.freeze({
            id: "item.name", type: "string" as const, required: true
        })]), 100);
    commitDataTableRow(table, 0, Object.freeze({ id: "row.sword", values: Object.freeze({ "item.name": "Sword" }) }));
    await commitWorkspaceDataTable(workspace, table, "01890f77-7b2c-7cc8-98c4-dc0c0c07398f", "01890f78-7b2c-7cc8-98c4-dc0c0c07398f");
    const restored = copyWorkspaceDataTable(workspace)!;
    assert.equal(readDataTableWindow(restored.table, 0, 10)[0]!.values["item.name"], "Sword");
    destroyDataTable(restored.table);
    destroyDataTable(table);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-073–074 atomically persist and independently restore generic schemas", async () => {
    const workspace = await createProjectWorkspace(null, null,
    "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Schemas"), definition = Object.freeze({ id: "game.profile", version: 1,
        migrations: Object.freeze([]), root: Object.freeze({ kind: "boolean" as const, defaultValue: false, docs: "Unlocked" }) });
    await commitWorkspaceGenericSchema(workspace, definition, "01890f79-7b2c-7cc8-98c4-dc0c0c07398f", "01890f7a-7b2c-7cc8-98c4-dc0c0c07398f");
    assert.deepEqual(copyWorkspaceGenericSchema(workspace)!.definition, definition);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-075–076 atomically persist and independently restore declared scopes", async () => {
    const workspace = await createProjectWorkspace(null, null,
    "aa".repeat(16), 1000, 5000, sha, createProjectIdGenerator(), entropy, "Scopes"), definitions = Object.freeze([Object.freeze({ id: "game.profile",
            schemaId: "game.profile", scope: "profile" as const, reset: "profile" as const, version: 1, migrations: Object.freeze([]) })]);
    await commitWorkspaceDeclaredScopes(workspace, definitions, "01890f7b-7b2c-7cc8-98c4-dc0c0c07398f", "01890f7c-7b2c-7cc8-98c4-dc0c0c07398f");
    assert.deepEqual(copyWorkspaceDeclaredScopes(workspace)!.definitions, definitions);
    closeProjectWorkspace(workspace);
});
