import assert from "node:assert/strict";
import test from "node:test";
import { compileRuntimeDocumentLaunch,
copyRuntimeDocumentLaunchSnapshot, composeRuntimeDocumentPlayReceipt, copyRuntimeDocumentPlayData, createRuntimeDocumentPlayFork,
destroyRuntimeDocumentLaunch, destroyRuntimeDocumentPlayFork, serviceRuntimeDocumentEntry } from "../src/app/runtime-document-launch.ts";
const entry = "10000000000000000000000000000001", definition = "20000000000000000000000000000001", ownerId = "30000000000000000000000000000001";
const events = Object.freeze([Object.freeze({ id: entry, typeId: "scene.start", targetEntityId: null, nextIds: Object.freeze([]) })]);
const data = Object.freeze({ definitions: Object.freeze([Object.freeze({ id: definition, label: "Health", kind: "number" as const,
            scope: "entity" as const,
            minimum: 0, maximum: 100, defaultValue: 100 })]), owners: Object.freeze([Object.freeze({ id: ownerId, label: "Player" })]),
    values: Object.freeze({ [ownerId]: Object.freeze({ [definition]: 100 }) }) });
test("AX-APP-300/301 compile one owned cross-document launch", () => {
    const launch = compileRuntimeDocumentLaunch(events,
    Object.freeze([Object.freeze({ id: entry, kind: "dialogue" as const, text: "Ready", nextIds: Object.freeze([]),
            eventNodeId: entry, dataDefinitionId: definition, dataOwnerId: ownerId })]), data, entry);
    const snapshot = copyRuntimeDocumentLaunchSnapshot(launch);
    assert.equal(snapshot.entryEventId, entry);
    assert.notEqual(snapshot.data, data);
    destroyRuntimeDocumentLaunch(launch);
    assert.equal(launch.closed, true);
});
test("AX-APP-303–306 fork Data/Event/Narrative, service entry once and discard", () => {
    const narrative = Object.freeze([Object.freeze({ id: entry, kind: "dialogue" as const, text: "Ready", nextIds: Object.freeze([]),
            eventNodeId: entry, dataDefinitionId: definition, dataOwnerId: ownerId })]);
    const launch = compileRuntimeDocumentLaunch(events, narrative, data, entry), fork = createRuntimeDocumentPlayFork(launch);
    destroyRuntimeDocumentLaunch(launch);
    assert.deepEqual(serviceRuntimeDocumentEntry(fork), { eventTypeId: "scene.start", sourceNodeId: entry,
        narrativeText: "Ready", tick: 0 });
    assert.throws(() => serviceRuntimeDocumentEntry(fork), RangeError);
    assert.notEqual(copyRuntimeDocumentPlayData(fork), data);
    destroyRuntimeDocumentPlayFork(fork);
    assert.equal(fork.closed, true);
});
test("AX-APP-300 rejects missing entry and dangling narrative references", () => {
    assert.throws(() => compileRuntimeDocumentLaunch(events, Object.freeze([]), data, "f0000000000000000000000000000000"), RangeError);
    assert.throws(() => compileRuntimeDocumentLaunch(events, Object.freeze([Object.freeze({ id: entry, kind: "dialogue" as const,
            text: "Bad", nextIds: Object.freeze([]), eventNodeId: null, dataDefinitionId: definition, dataOwnerId: null })]), data, entry));
});
test("AX-APP-326 correlates a serviced Play fork to project revision", () => {
    const narrative = Object.freeze([Object.freeze({ id: entry, kind: "dialogue" as const, text: "Ready",
            nextIds: Object.freeze([]), eventNodeId: entry, dataDefinitionId: definition, dataOwnerId: ownerId })]);
    const launch = compileRuntimeDocumentLaunch(events, narrative, data, entry);
    const fork = createRuntimeDocumentPlayFork(launch), receipt = serviceRuntimeDocumentEntry(fork);
    const play = composeRuntimeDocumentPlayReceipt(7, "40000000000000000000000000000001", 12, fork, receipt);
    assert.equal(play.operation, 7);
    assert.equal(play.projectRevision, 12);
    assert.equal(play.forkEntryEventId, entry);
    assert.ok(Object.isFrozen(play));
    assert.throws(() => composeRuntimeDocumentPlayReceipt(8,
    "40000000000000000000000000000001", 12, fork, Object.freeze({ ...receipt, sourceNodeId: "50000000000000000000000000000001" })), RangeError);
    destroyRuntimeDocumentPlayFork(fork);
    destroyRuntimeDocumentLaunch(launch);
});
