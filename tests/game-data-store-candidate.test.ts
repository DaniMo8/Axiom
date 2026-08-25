import assert from "node:assert/strict";
import test from "node:test";
import { candidateAbortGameDataTransaction, candidateAllocateGameDataOwner, candidateBeginGameDataTransaction, candidateCommitGameDataTransaction,
candidateCreateGameDataSchema, candidateCreateGameDataStore, candidateDestroyGameDataSchema, candidateDestroyGameDataStore,
candidateMutateGameDataInventory, candidateReadGameDataOwnerSnapshot, candidateReleaseGameDataOwner, candidateSetGameDataBaseValue,
candidateWriteGameDataBlackboard, candidateUpsertGameDataModifier, candidateRemoveGameDataModifier, candidateEncodePersistentGameData,
candidateRestorePersistentGameData, type CandidateGameDataModifier } from "../experiments/game-data-schema-candidate.ts";
const healthId = "a".repeat(32), itemId = "b".repeat(32), targetId = "c".repeat(32);
function schema() {
    return candidateCreateGameDataSchema(Object.freeze([Object.freeze({ id: healthId, kind: "i32" as const,
            scope: "campaign" as const, minimum: 0, maximum: 100, defaultValue: 10, rounding: "truncate" as const })]),
            Object.freeze([Object.freeze({ id: itemId, maximumStack: 20, scope: "campaign" as const })]), Object.freeze([Object.freeze({ id: targetId,
            kind: "entity" as const, defaultValue: null, scope: "profile" as const })]));
}
test("M24 store candidate atomically commits numeric inventory and blackboard writes", () => {
    const definition = schema(), store = candidateCreateGameDataStore(definition, 4, 16, 4, 8, 8);
    const owner = candidateAllocateGameDataOwner(store, "d".repeat(32)), transaction = candidateBeginGameDataTransaction(store, 7);
    candidateSetGameDataBaseValue(transaction, owner, healthId, 150);
    candidateMutateGameDataInventory(transaction, owner, itemId, 4);
    candidateMutateGameDataInventory(transaction, owner, itemId, 3);
    candidateWriteGameDataBlackboard(transaction, owner, targetId, "e".repeat(32));
    const commit = candidateCommitGameDataTransaction(transaction), snapshot = candidateReadGameDataOwnerSnapshot(store, owner);
    assert.equal(snapshot.numericBase[healthId], 100);
    assert.equal(snapshot.numericCurrent[healthId], 100);
    assert.equal(snapshot.inventory[itemId], 7);
    assert.equal(snapshot.blackboard[targetId], "e".repeat(32));
    assert.equal(commit.tick, 7);
    assert.equal(commit.changes.kind, "changes");
    if (commit.changes.kind === "changes")
        assert.equal(commit.changes.records.length, 3);
    candidateDestroyGameDataStore(store);
    candidateDestroyGameDataSchema(definition);
});
test("M24 store candidate rolls back a capacity failure and closes its transaction", () => {
    const definition = schema(), store = candidateCreateGameDataStore(definition, 1, 16, 0, 4, 0);
    const owner = candidateAllocateGameDataOwner(store, "d".repeat(32)), transaction = candidateBeginGameDataTransaction(store, 0);
    candidateSetGameDataBaseValue(transaction, owner, healthId, 20);
    candidateMutateGameDataInventory(transaction, owner, itemId, 1);
    assert.throws(() => candidateCommitGameDataTransaction(transaction), /stack capacity/);
    assert.equal(transaction.closed, true);
    const snapshot = candidateReadGameDataOwnerSnapshot(store, owner);
    assert.equal(snapshot.numericBase[healthId], 10);
    assert.equal(snapshot.numericCurrent[healthId], 10);
    assert.deepEqual(snapshot.inventory, {});
    candidateDestroyGameDataStore(store);
    candidateDestroyGameDataSchema(definition);
});
test("M24 store candidate publishes explicit resync and generation-safe reused handles", () => {
    const definition = schema(), store = candidateCreateGameDataStore(definition, 1, 16, 1, 4, 0);
    const first = candidateAllocateGameDataOwner(store, "d".repeat(32)), transaction = candidateBeginGameDataTransaction(store, 1);
    candidateSetGameDataBaseValue(transaction, first, healthId, 11);
    assert.deepEqual(candidateCommitGameDataTransaction(transaction).changes, { kind: "resync", requiredRecords: 1 });
    candidateReleaseGameDataOwner(store, first);
    const second = candidateAllocateGameDataOwner(store, "e".repeat(32));
    assert.notEqual(first, second);
    assert.throws(() => candidateReadGameDataOwnerSnapshot(store, first), /stale/);
    candidateDestroyGameDataStore(store);
    candidateDestroyGameDataSchema(definition);
});
test("M24 store candidate fences transactions and aborts without mutation", () => {
    const definition = schema(), store = candidateCreateGameDataStore(definition, 1, 16, 1, 1, 1);
    const owner = candidateAllocateGameDataOwner(store, "d".repeat(32)), transaction = candidateBeginGameDataTransaction(store, 2);
    assert.throws(() => candidateBeginGameDataTransaction(store, 2), /transaction/);
    candidateSetGameDataBaseValue(transaction, owner, healthId, 50);
    candidateAbortGameDataTransaction(transaction);
    candidateAbortGameDataTransaction(transaction);
    assert.equal(candidateReadGameDataOwnerSnapshot(store, owner).numericCurrent[healthId], 10);
    candidateDestroyGameDataStore(store);
    candidateDestroyGameDataStore(store);
    candidateDestroyGameDataSchema(definition);
});
test("M24 schema lease prevents premature close", () => {
    const definition = schema(), store = candidateCreateGameDataStore(definition, 1, 16, 1, 1, 1);
    assert.throws(() => candidateDestroyGameDataSchema(definition), /leases/);
    candidateDestroyGameDataStore(store);
    candidateDestroyGameDataSchema(definition);
});
test("M24 store candidate applies canonical modifiers, removal, expiry, and base/current separation", () => {
    const definition = schema(), store = candidateCreateGameDataStore(definition, 1, 4, 1, 8, 8);
    const owner = candidateAllocateGameDataOwner(store, "d".repeat(32));
    const modifier = (id: string, operation: CandidateGameDataModifier["operation"],
    value: number, expiryTick: number | null = null): CandidateGameDataModifier => Object.freeze({ id, targetId: healthId,
        sourceId: "f".repeat(32), operation, value, priority: 0, expiryTick });
    let transaction = candidateBeginGameDataTransaction(store, 1);
    candidateUpsertGameDataModifier(transaction, owner, modifier("1".repeat(32), "add", 5));
    candidateUpsertGameDataModifier(transaction, owner, modifier("2".repeat(32), "multiply", 2));
    candidateCommitGameDataTransaction(transaction);
    let snapshot = candidateReadGameDataOwnerSnapshot(store, owner);
    assert.equal(snapshot.numericBase[healthId], 10);
    assert.equal(snapshot.numericCurrent[healthId], 30);
    transaction = candidateBeginGameDataTransaction(store, 2);
    assert.equal(candidateRemoveGameDataModifier(transaction, owner, "1".repeat(32)), true);
    assert.equal(candidateRemoveGameDataModifier(transaction, owner, "1".repeat(32)), false);
    candidateUpsertGameDataModifier(transaction, owner, modifier("3".repeat(32), "override", 20, 2));
    candidateCommitGameDataTransaction(transaction);
    snapshot = candidateReadGameDataOwnerSnapshot(store, owner);
    assert.equal(snapshot.numericCurrent[healthId], 20);
    candidateDestroyGameDataStore(store);
    candidateDestroyGameDataSchema(definition);
});
test("M24 modifier capacity failure preserves all authoritative values", () => {
    const definition = schema(), store = candidateCreateGameDataStore(definition, 1, 0, 1, 4, 4);
    const owner = candidateAllocateGameDataOwner(store, "d".repeat(32)), transaction = candidateBeginGameDataTransaction(store, 1);
    candidateSetGameDataBaseValue(transaction, owner, healthId, 40);
    candidateUpsertGameDataModifier(transaction, owner, Object.freeze({ id: "1".repeat(32), targetId: healthId,
        sourceId: "f".repeat(32), operation: "add", value: 2, priority: 0, expiryTick: null }));
    assert.throws(() => candidateCommitGameDataTransaction(transaction), /modifier capacity/);
    const snapshot = candidateReadGameDataOwnerSnapshot(store, owner);
    assert.equal(snapshot.numericBase[healthId], 10);
    assert.equal(snapshot.numericCurrent[healthId], 10);
    candidateDestroyGameDataStore(store);
    candidateDestroyGameDataSchema(definition);
});
test("M24 staged-write failure injection preserves authority at every boundary", () => {
    const definitions = Object.freeze(Array.from({ length: 64 }, (_, index) => Object.freeze({
        id: index.toString(16).padStart(32, "0"), kind: "i32" as const, scope: "entity" as const,
        minimum: 0, maximum: 100, defaultValue: 0, rounding: "truncate" as const,
    })));
    for (let capacity = 1; capacity < definitions.length; capacity += 1) {
        const definition = candidateCreateGameDataSchema(definitions, Object.freeze([]), Object.freeze([]));
        const store = candidateCreateGameDataStore(definition, 1, 0, 0, capacity, capacity);
        const owner = candidateAllocateGameDataOwner(store, "d".repeat(32)), transaction = candidateBeginGameDataTransaction(store, capacity);
        for (let index = 0; index < capacity; index += 1)
            candidateSetGameDataBaseValue(transaction, owner, definitions[index]!.id, index + 1);
        assert.throws(() => candidateSetGameDataBaseValue(transaction, owner, definitions[capacity]!.id, 1), /capacity/);
        candidateAbortGameDataTransaction(transaction);
        assert.ok(Object.values(candidateReadGameDataOwnerSnapshot(store, owner).numericCurrent).every(value => value === 0));
        candidateDestroyGameDataStore(store);
        candidateDestroyGameDataSchema(definition);
    }
});
test("M24 modifier publication is permutation invariant", () => {
    const modifiers = Object.freeze([
        Object.freeze({ id: "1".repeat(32), targetId: healthId, sourceId: "9".repeat(32), operation: "add" as const,
            value: 5, priority: 1, expiryTick: null }),
        Object.freeze({ id: "2".repeat(32), targetId: healthId, sourceId: "8".repeat(32), operation: "multiply" as const,
            value: 2, priority: 0, expiryTick: null }),
        Object.freeze({ id: "3".repeat(32), targetId: healthId, sourceId: "7".repeat(32), operation: "override" as const,
            value: 20, priority: 0, expiryTick: null }),
    ]);
    const outcomes: number[] = [];
    for (const order of [modifiers, Object.freeze([...modifiers].reverse()), Object.freeze([modifiers[1]!, modifiers[2]!, modifiers[0]!])]) {
        const definition = schema(), store = candidateCreateGameDataStore(definition, 1, 4, 0, 4, 4);
        const owner = candidateAllocateGameDataOwner(store, "d".repeat(32)), transaction = candidateBeginGameDataTransaction(store, 1);
        for (const modifier of order)
            candidateUpsertGameDataModifier(transaction, owner, modifier);
        candidateCommitGameDataTransaction(transaction);
        outcomes.push(candidateReadGameDataOwnerSnapshot(store, owner).numericCurrent[healthId]!);
        candidateDestroyGameDataStore(store);
        candidateDestroyGameDataSchema(definition);
    }
    assert.deepEqual(outcomes, [50, 50, 50]);
});
test("M24 persistent candidate round-trips canonical scoped authority", () => {
    const definition = schema(), source = candidateCreateGameDataStore(definition, 1, 4, 2, 8, 8);
    const entityId = "d".repeat(32), sourceOwner = candidateAllocateGameDataOwner(source, entityId);
    const transaction = candidateBeginGameDataTransaction(source, 1);
    candidateSetGameDataBaseValue(transaction, sourceOwner, healthId, 77);
    candidateMutateGameDataInventory(transaction, sourceOwner, itemId, 9);
    candidateWriteGameDataBlackboard(transaction, sourceOwner, targetId, "e".repeat(32));
    candidateCommitGameDataTransaction(transaction);
    const bytes = candidateEncodePersistentGameData(source, Object.freeze([entityId]));
    assert.deepEqual(bytes, candidateEncodePersistentGameData(source, Object.freeze([entityId])));
    const target = candidateCreateGameDataStore(definition, 1, 4, 2, 8, 8), targetOwner = candidateAllocateGameDataOwner(target, entityId);
    const report = candidateRestorePersistentGameData(target, bytes, id => id === entityId ? targetOwner : null);
    assert.equal(report.restoredOwners, 1);
    assert.equal(report.restoredValues, 3);
    const restored = candidateReadGameDataOwnerSnapshot(target, targetOwner);
    assert.equal(restored.numericBase[healthId], 77);
    assert.equal(restored.inventory[itemId], 9);
    assert.equal(restored.blackboard[targetId], "e".repeat(32));
    assert.deepEqual(candidateEncodePersistentGameData(target, Object.freeze([entityId])), bytes);
    candidateDestroyGameDataStore(source);
    candidateDestroyGameDataStore(target);
    candidateDestroyGameDataSchema(definition);
});
test("M24 persistent restore rejects canonical hostile values without partial publication", () => {
    const definition = schema(), store = candidateCreateGameDataStore(definition, 1, 4, 2, 8, 8);
    const entityId = "d".repeat(32), owner = candidateAllocateGameDataOwner(store, entityId);
    const source = candidateCreateGameDataStore(definition, 1, 4, 2, 8, 8), sourceOwner = candidateAllocateGameDataOwner(source, entityId);
    const bytes = candidateEncodePersistentGameData(source, Object.freeze([entityId]));
    assert.throws(() =>
    candidateRestorePersistentGameData(store, new TextEncoder().encode(` ${new TextDecoder().decode(bytes)}`), () => owner), /noncanonical/);
    const hostile = JSON.parse(new TextDecoder().decode(bytes));
    hostile.owners[0][1][0][1] = 55;
    hostile.owners[0][2] = [[itemId, 999]];
    assert.throws(() => candidateRestorePersistentGameData(store, new TextEncoder().encode(JSON.stringify(hostile)), () => owner), /quantity/);
    const snapshot = candidateReadGameDataOwnerSnapshot(store, owner);
    assert.equal(snapshot.numericBase[healthId], 10);
    assert.deepEqual(snapshot.inventory, {});
    candidateDestroyGameDataStore(source);
    candidateDestroyGameDataStore(store);
    candidateDestroyGameDataSchema(definition);
});
