import assert from "node:assert/strict";
import test from "node:test";
import { createGameDataSchema, destroyGameDataSchema } from "../src/game-data/game-data-schema.ts";
import { candidateAbortTypedGameDataTransaction, candidateAllocateTypedGameDataOwner,
candidateBeginTypedGameDataTransaction, candidateCommitTypedGameDataTransaction, candidateCreateTypedGameDataStore,
candidateDestroyTypedGameDataStore, candidateDecodeDurableGameDataId, candidateEncodeDurableGameDataId, candidateEncodePersistentTypedGameData,
candidateMutateTypedGameDataInventory, candidateReadTypedGameDataBlackboard, candidateReadTypedGameDataInventory,
candidateReadTypedGameDataNumeric, candidateReadTypedGameDataNumericByKey, candidateReadTypedGameDataOwnerSnapshot,
candidateReleaseTypedGameDataOwner, candidateRemoveTypedGameDataModifier, candidateResolveTypedGameDataNumericKey,
candidateSetTypedGameDataBaseValue, candidateRestorePersistentTypedGameData, candidateUpsertTypedGameDataModifier,
candidateWriteTypedGameDataBlackboard, candidateSetTypedGameDataBaseValueByKey } from "../experiments/game-data-typed-store-candidate.ts";
import { candidateAllocateGameDataOwner as allocateOracleOwner, candidateBeginGameDataTransaction as beginOracleTransaction,
candidateCommitGameDataTransaction as commitOracleTransaction, candidateCreateGameDataSchema as createOracleSchema,
candidateCreateGameDataStore as createOracleStore, candidateDestroyGameDataSchema as destroyOracleSchema,
candidateDestroyGameDataStore as destroyOracleStore, candidateMutateGameDataInventory as mutateOracleInventory,
candidateReadGameDataOwnerSnapshot as readOracleSnapshot, candidateRemoveGameDataModifier as removeOracleModifier,
candidateSetGameDataBaseValue as setOracleBase, candidateUpsertGameDataModifier as upsertOracleModifier,
candidateWriteGameDataBlackboard as writeOracleBlackboard } from "../experiments/game-data-schema-candidate.ts";
const id = (index: number) => index.toString(16).padStart(32, "0");
function schema(count = 4) {
    return createGameDataSchema(Object.freeze(Array.from({ length: count }, (_, index) => Object.freeze({ id: id(index),
        kind: "f64" as const, scope:
        "entity" as const, minimum: -1000, maximum: 1000, defaultValue: 0, rounding: "truncate" as const }))), Object.freeze([]), Object.freeze([]));
}
test("M24 typed blackboards preserve numeric defaults, null, and the valid all-zero entity ID", () => {
    const definition = createGameDataSchema(Object.freeze([]), Object.freeze([]), Object.freeze([
        Object.freeze({ id: id(1), kind: "boolean" as const, defaultValue: true, scope: "entity" as const }),
        Object.freeze({ id: id(2), kind: "i32" as const, defaultValue: -7, scope: "scene" as const }),
        Object.freeze({ id: id(3), kind: "entity" as const, defaultValue: null, scope: "campaign" as const }),
        Object.freeze({ id: id(4), kind: "entity" as const, defaultValue: "0".repeat(32), scope: "profile" as const })
    ]));
    const store = candidateCreateTypedGameDataStore(definition, 1, 0, 0, 1, 0), owner = candidateAllocateTypedGameDataOwner(store, "f".repeat(32));
    assert.equal(candidateReadTypedGameDataBlackboard(store, owner, id(1)), true);
    assert.equal(candidateReadTypedGameDataBlackboard(store, owner, id(2)), -7);
    assert.equal(candidateReadTypedGameDataBlackboard(store, owner, id(3)), null);
    assert.equal(candidateReadTypedGameDataBlackboard(store, owner, id(4)), "0".repeat(32));
    candidateDestroyTypedGameDataStore(store);
    destroyGameDataSchema(definition);
});
test("M24 typed inventory coalesces, deletes, reclaims rows, and rolls back exhaustion", () => {
    const definition = createGameDataSchema(Object.freeze([]), Object.freeze([
        Object.freeze({ id: id(10), maximumStack: 9, scope: "entity" as const }),
        Object.freeze({ id: id(11), maximumStack: 20, scope: "campaign" as const })
    ]), Object.freeze([]));
    const store = candidateCreateTypedGameDataStore(definition, 1, 0, 1, 4, 8), owner = candidateAllocateTypedGameDataOwner(store, "e".repeat(32));
    let transaction = candidateBeginTypedGameDataTransaction(store, 1);
    candidateMutateTypedGameDataInventory(transaction, owner, id(10), 3);
    candidateMutateTypedGameDataInventory(transaction, owner, id(10), 2);
    candidateCommitTypedGameDataTransaction(transaction);
    assert.equal(candidateReadTypedGameDataInventory(store, owner, id(10)), 5);
    transaction = candidateBeginTypedGameDataTransaction(store, 2);
    candidateMutateTypedGameDataInventory(transaction, owner, id(11), 1);
    assert.throws(() => candidateCommitTypedGameDataTransaction(transaction), /capacity/);
    assert.equal(candidateReadTypedGameDataInventory(store, owner, id(10)), 5);
    assert.equal(candidateReadTypedGameDataInventory(store, owner, id(11)), 0);
    transaction = candidateBeginTypedGameDataTransaction(store, 3);
    candidateMutateTypedGameDataInventory(transaction, owner, id(10), -5);
    candidateCommitTypedGameDataTransaction(transaction);
    assert.equal(candidateReadTypedGameDataInventory(store, owner, id(10)), 0);
    transaction = candidateBeginTypedGameDataTransaction(store, 4);
    candidateMutateTypedGameDataInventory(transaction, owner, id(11), 7);
    candidateCommitTypedGameDataTransaction(transaction);
    assert.equal(candidateReadTypedGameDataInventory(store, owner, id(11)), 7);
    candidateReleaseTypedGameDataOwner(store, owner);
    const replacement = candidateAllocateTypedGameDataOwner(store, "c".repeat(32));
    transaction = candidateBeginTypedGameDataTransaction(store, 5);
    candidateMutateTypedGameDataInventory(transaction, replacement, id(10), 9);
    candidateCommitTypedGameDataTransaction(transaction);
    assert.equal(candidateReadTypedGameDataInventory(store, replacement, id(10)), 9);
    candidateDestroyTypedGameDataStore(store);
    destroyGameDataSchema(definition);
});
test("M24 typed blackboard transaction preserves exact entity identity and rejects wrong types atomically", () => {
    const definition = createGameDataSchema(Object.freeze([]), Object.freeze([]), Object.freeze([
        Object.freeze({ id: id(20), kind: "boolean" as const, defaultValue: false, scope: "entity" as const }),
        Object.freeze({ id: id(21), kind: "entity" as const, defaultValue: null, scope: "scene" as const })
    ]));
    const store = candidateCreateTypedGameDataStore(definition, 1, 0, 0, 2, 8), owner = candidateAllocateTypedGameDataOwner(store, "d".repeat(32));
    let transaction = candidateBeginTypedGameDataTransaction(store, 1);
    candidateWriteTypedGameDataBlackboard(transaction, owner, id(20), true);
    candidateWriteTypedGameDataBlackboard(transaction, owner, id(21), "0".repeat(32));
    candidateCommitTypedGameDataTransaction(transaction);
    assert.equal(candidateReadTypedGameDataBlackboard(store, owner, id(20)), true);
    assert.equal(candidateReadTypedGameDataBlackboard(store, owner, id(21)), "0".repeat(32));
    transaction = candidateBeginTypedGameDataTransaction(store, 2);
    assert.throws(() => candidateWriteTypedGameDataBlackboard(transaction, owner, id(20), 1), /boolean/);
    candidateWriteTypedGameDataBlackboard(transaction, owner, id(21), null);
    candidateAbortTypedGameDataTransaction(transaction);
    assert.equal(candidateReadTypedGameDataBlackboard(store, owner, id(21)), "0".repeat(32));
    candidateDestroyTypedGameDataStore(store);
    destroyGameDataSchema(definition);
});
test("M24 typed modifiers reduce canonically, expire, remove, and preserve authority on capacity failure", () => {
    const definition = createGameDataSchema(Object.freeze([Object.freeze({ id: id(30), kind: "f64" as const, scope: "entity" as const,
            minimum: -1000, maximum: 1000, defaultValue: 10, rounding: "truncate" as const })]), Object.freeze([]), Object.freeze([]));
    const store = candidateCreateTypedGameDataStore(definition, 1, 2, 0, 8, 8), owner = candidateAllocateTypedGameDataOwner(store, "b".repeat(32));
    const add = Object.freeze({ id: id(31), targetId: id(30), sourceId: "a".repeat(31) + "0", operation: "add" as const,
        value: 5, priority: 0, expiryTick: null }), multiply = Object.freeze({ id: id(32), targetId: id(30),
        sourceId: "a".repeat(31) + "1", operation: "multiply" as const, value: 2, priority: 0, expiryTick: null });
    let transaction = candidateBeginTypedGameDataTransaction(store, 1);
    candidateUpsertTypedGameDataModifier(transaction, owner, multiply);
    candidateUpsertTypedGameDataModifier(transaction, owner, add);
    candidateCommitTypedGameDataTransaction(transaction);
    assert.equal(candidateReadTypedGameDataNumeric(store, owner, id(30)), 30);
    transaction = candidateBeginTypedGameDataTransaction(store, 2);
    assert.equal(candidateRemoveTypedGameDataModifier(transaction, owner, id(31)), true);
    candidateCommitTypedGameDataTransaction(transaction);
    assert.equal(candidateReadTypedGameDataNumeric(store, owner, id(30)), 20);
    const expiring = Object.freeze({ ...add, id: id(33), expiryTick: 3 });
    transaction = candidateBeginTypedGameDataTransaction(store, 2);
    candidateUpsertTypedGameDataModifier(transaction, owner, expiring);
    candidateCommitTypedGameDataTransaction(transaction);
    assert.equal(candidateReadTypedGameDataNumeric(store, owner, id(30)), 30);
    transaction = candidateBeginTypedGameDataTransaction(store, 3);
    candidateCommitTypedGameDataTransaction(transaction);
    assert.equal(candidateReadTypedGameDataNumeric(store, owner, id(30)), 20);
    const third = Object.freeze({ ...add, id: id(34) });
    transaction = candidateBeginTypedGameDataTransaction(store, 4);
    candidateUpsertTypedGameDataModifier(transaction, owner, add);
    candidateUpsertTypedGameDataModifier(transaction, owner, third);
    assert.throws(() => candidateCommitTypedGameDataTransaction(transaction), /capacity/);
    assert.equal(candidateReadTypedGameDataNumeric(store, owner, id(30)), 20);
    candidateDestroyTypedGameDataStore(store);
    destroyGameDataSchema(definition);
});
test("M24 typed modifier permutation is invariant and overflow leaves authority byte-equivalent", () => {
    const definition = createGameDataSchema(Object.freeze([Object.freeze({ id: id(40), kind: "f64" as const, scope: "entity" as const,
            minimum: -Number.MAX_VALUE, maximum: Number.MAX_VALUE, defaultValue: 4, rounding: "truncate" as const })]), Object.freeze([]), Object.freeze([]));
    const modifiers = [Object.freeze({ id: id(41), targetId: id(40), sourceId: id(50), operation: "override" as const, value: 7,
            priority: -1, expiryTick: null }), Object.freeze({ id: id(42), targetId: id(40), sourceId: id(51), operation: "add" as const,
            value: 3, priority: 2, expiryTick: null }), Object.freeze({ id: id(43), targetId: id(40), sourceId: id(52),
            operation: "multiply" as const, value: 5, priority: 0, expiryTick: null })];
    const results: number[] = [];
    for (const order of [[0, 1, 2], [2, 0, 1], [1, 2, 0], [2, 1, 0]]) {
        const store = candidateCreateTypedGameDataStore(definition, 1, 4, 0, 4, 4), owner = candidateAllocateTypedGameDataOwner(store, id(60));
        const transaction = candidateBeginTypedGameDataTransaction(store, 1);
        for (const index of order)
            candidateUpsertTypedGameDataModifier(transaction, owner, modifiers[index]!);
        candidateCommitTypedGameDataTransaction(transaction);
        results.push(candidateReadTypedGameDataNumeric(store, owner, id(40)));
        const overflow = candidateBeginTypedGameDataTransaction(store, 2);
        candidateUpsertTypedGameDataModifier(overflow, owner, Object.freeze({ ...modifiers[2]!, id: id(44), value: Number.MAX_VALUE }));
        assert.throws(() => candidateCommitTypedGameDataTransaction(overflow), /overflow/);
        assert.equal(candidateReadTypedGameDataNumeric(store, owner, id(40)), 50);
        candidateDestroyTypedGameDataStore(store);
    }
    assert.deepEqual(results, [50, 50, 50, 50]);
    destroyGameDataSchema(definition);
});
test("M24 typed authority matches the independent semantic oracle across mixed randomized transactions", () => {
    const numeric = Object.freeze([Object.freeze({ id: id(70), kind: "f64" as const, scope: "entity" as const, minimum: -100,
            maximum: 100, defaultValue: 2, rounding: "truncate" as const }), Object.freeze({ id: id(71), kind: "i32" as const,
            scope: "campaign" as const, minimum: -50, maximum: 50, defaultValue: 1, rounding:
            "nearest-even" as const })]), items = Object.freeze([Object.freeze({ id: id(72), maximumStack: 100, scope: "campaign" as const })]),
            blackboard = Object.freeze([Object.freeze({ id: id(73), kind: "boolean" as const, defaultValue: false, scope: "entity" as const }),
        Object.freeze({ id: id(74), kind: "entity" as const, defaultValue: null, scope: "scene" as const })]);
    const definition = createGameDataSchema(numeric,
    items, blackboard), oracleDefinition = createOracleSchema(numeric, items, blackboard), store = candidateCreateTypedGameDataStore(definition,
    1, 8, 2, 8, 16), oracle = createOracleStore(oracleDefinition, 1, 8, 2, 8, 16), ownerId = id(80), owner = candidateAllocateTypedGameDataOwner(store,
    ownerId), oracleOwner = allocateOracleOwner(oracle, ownerId), modifierIds = [id(81), id(82), id(83), id(84)];
    let random = 0x9e3779b9, quantity = 0;
    const next = () => { random ^= random << 13; random ^= random >>> 17; random ^= random << 5; return random >>> 0; };
    for (let tick = 0; tick < 500; tick += 1) {
        const transaction = candidateBeginTypedGameDataTransaction(store, tick), oracleTransaction = beginOracleTransaction(oracle, tick), choice = next() % 6;
        if (choice === 0) {
            const key = next() % 2, value = (next() % 241 - 120) / (key === 0 ? 3 : 2);
            candidateSetTypedGameDataBaseValue(transaction, owner, id(70 + key), value);
            setOracleBase(oracleTransaction, oracleOwner, id(70 + key), value);
        }
        else if (choice === 1) {
            const maximumDelta
            = Math.min(5, 100 - quantity), minimumDelta = -Math.min(5, quantity), delta = minimumDelta + next() % (maximumDelta - minimumDelta + 1);
            quantity += delta;
            candidateMutateTypedGameDataInventory(transaction, owner, id(72), delta);
            mutateOracleInventory(oracleTransaction, oracleOwner, id(72), delta);
        }
        else if (choice === 2) {
            const value = (next() & 1) !== 0;
            candidateWriteTypedGameDataBlackboard(transaction, owner, id(73), value);
            writeOracleBlackboard(oracleTransaction, oracleOwner, id(73), value);
        }
        else if (choice === 3) {
            const value = (next() & 1) === 0 ? null : id(90 + next() % 4);
            candidateWriteTypedGameDataBlackboard(transaction, owner, id(74), value);
            writeOracleBlackboard(oracleTransaction, oracleOwner, id(74), value);
        }
        else if (choice === 4) {
            const modifierIndex = next() % modifierIds.length, operationIndex
            = next() % 3, modifier = Object.freeze({ id: modifierIds[modifierIndex]!, targetId: id(70 + next() % 2), sourceId: id(100 + next() % 3),
                operation: (operationIndex === 0 ? "override" : operationIndex === 1 ? "add" : "multiply") as "override" | "add" | "multiply",
                value: operationIndex === 2 ? .5 + next() % 3 : next() % 11 - 5, priority: next() % 7 - 3, expiryTick: null });
            candidateUpsertTypedGameDataModifier(transaction, owner, modifier);
            upsertOracleModifier(oracleTransaction, oracleOwner, modifier);
        }
        else {
            const modifierId = modifierIds[next() % modifierIds.length]!, typedRemoved = candidateRemoveTypedGameDataModifier(transaction,
            owner, modifierId), oracleRemoved = removeOracleModifier(oracleTransaction, oracleOwner, modifierId);
            assert.equal(typedRemoved, oracleRemoved);
        }
        commitOracleTransaction(oracleTransaction);
        candidateCommitTypedGameDataTransaction(transaction);
        assert.deepEqual(candidateReadTypedGameDataOwnerSnapshot(store, owner), readOracleSnapshot(oracle, oracleOwner));
    }
    candidateDestroyTypedGameDataStore(store);
    destroyOracleStore(oracle);
    destroyGameDataSchema(definition);
    destroyOracleSchema(oracleDefinition);
});
test("M24 typed AXDAT1 round-trips persistent scopes and hostile restore is publication-atomic", () => {
    const definition = createGameDataSchema(Object.freeze([
        Object.freeze({ id: id(110), kind: "f64" as const, scope: "campaign" as const, minimum: 0, maximum: 100,
            defaultValue: 1, rounding: "truncate" as const }),
        Object.freeze({ id: id(111), kind: "f64" as const, scope: "entity" as const, minimum: 0, maximum: 100,
            defaultValue: 2, rounding: "truncate" as const })
    ]), Object.freeze([Object.freeze({ id: id(112), maximumStack: 9, scope:
    "profile" as const })]), Object.freeze([Object.freeze({ id: id(113), kind: "entity" as const, defaultValue: null, scope: "campaign" as const }),
        Object.freeze({ id: id(114), kind: "boolean" as const, defaultValue: false, scope: "transient" as const })]));
    const ownerId = id(120), source = candidateCreateTypedGameDataStore(definition, 1,
    0, 2, 8, 8), sourceOwner = candidateAllocateTypedGameDataOwner(source, ownerId), transaction = candidateBeginTypedGameDataTransaction(source, 1);
    candidateSetTypedGameDataBaseValue(transaction, sourceOwner, id(110), 44);
    candidateSetTypedGameDataBaseValue(transaction, sourceOwner, id(111), 55);
    candidateMutateTypedGameDataInventory(transaction, sourceOwner, id(112), 7);
    candidateWriteTypedGameDataBlackboard(transaction, sourceOwner, id(113), "0".repeat(32));
    candidateWriteTypedGameDataBlackboard(transaction, sourceOwner, id(114), true);
    candidateCommitTypedGameDataTransaction(transaction);
    const bytes
    = candidateEncodePersistentTypedGameData(source, Object.freeze([ownerId])), target = candidateCreateTypedGameDataStore(definition, 1, 0, 2, 8,
    8), targetOwner = candidateAllocateTypedGameDataOwner(target, ownerId), report = candidateRestorePersistentTypedGameData(target, bytes, value => {
        assert.equal(value, ownerId);
        assert.throws(() => candidateDestroyTypedGameDataStore(target), /during restore/);
        return targetOwner;
    });
    assert.deepEqual(report, { restoredOwners: 1, restoredValues: 3, skippedOwners: 0 });
    const restored = candidateReadTypedGameDataOwnerSnapshot(target, targetOwner);
    assert.equal(restored.numericBase[id(110)], 44);
    assert.equal(restored.numericBase[id(111)], 2);
    assert.equal(restored.inventory[id(112)], 7);
    assert.equal(restored.blackboard[id(113)], "0".repeat(32));
    assert.equal(restored.blackboard[id(114)], false);
    assert.deepEqual(candidateEncodePersistentTypedGameData(target, Object.freeze([ownerId])), bytes);
    const hostile = JSON.parse(new TextDecoder().decode(bytes));
    hostile.owners[0][2][0][1] = 99;
    const hostileBytes = new TextEncoder().encode(JSON.stringify(hostile)), empty = candidateCreateTypedGameDataStore(definition, 1,
    0, 2, 8, 8), emptyOwner = candidateAllocateTypedGameDataOwner(empty, ownerId), before = candidateReadTypedGameDataOwnerSnapshot(empty, emptyOwner);
    assert.throws(() => candidateRestorePersistentTypedGameData(empty, hostileBytes, () => emptyOwner), /quantity/);
    assert.deepEqual(candidateReadTypedGameDataOwnerSnapshot(empty, emptyOwner), before);
    candidateDestroyTypedGameDataStore(source);
    candidateDestroyTypedGameDataStore(target);
    candidateDestroyTypedGameDataStore(empty);
    destroyGameDataSchema(definition);
});
test("M24 typed Safe ownership remains within the 24 MiB CPU ceiling", () => {
    const numeric = Object.freeze(Array.from({ length: 32 }, (_, index) => Object.freeze({ id: id(200 + index), kind: "f64" as const,
        scope: "entity" as const, minimum: -1000, maximum:
        1000, defaultValue: 0, rounding: "truncate" as const }))), blackboard = Object.freeze(Array.from({ length: 16 }, (_, index) => index < 12
        ? Object.freeze({ id: id(300 + index), kind: "f64" as const, defaultValue: 0, scope: "scene" as const })
        : Object.freeze({ id: id(300 + index), kind: "entity" as const, defaultValue: null, scope:
        "scene" as const }))), items = Object.freeze(Array.from({ length: 16 }, (_, index) => Object.freeze({ id: id(400 + index), maximumStack: 999,
        scope: "campaign" as const }))), definition
        = createGameDataSchema(numeric, items, blackboard), store = candidateCreateTypedGameDataStore(definition, 10000, 80000, 20000, 4096, 4096);
    assert.ok(store.byteLength <= 24 * 1024 * 1024, `Safe store owns ${store.byteLength} bytes`);
    candidateDestroyTypedGameDataStore(store);
    destroyGameDataSchema(definition);
});
test("M24 durable ID words round-trip exact boundaries, prefixes, and randomized pairs", () => {
    const words = new Uint32Array(8), fixtures = ["0".repeat(32), "f".repeat(32), "0123456789abcdeffedcba9876543210",
        "aaaaaaaaaaaaaaaa0000000000000000", "aaaaaaaaaaaaaaaaffffffffffffffff"];
    for (const value of fixtures) {
        candidateEncodeDurableGameDataId(value, words, 2);
        assert.equal(candidateDecodeDurableGameDataId(words, 2), value);
    }
    let random = 0x6d2b79f5;
    for (let sample = 0; sample < 100000; sample += 1) {
        let value = "";
        for (let word = 0; word < 4; word += 1) {
            random ^= random << 13;
            random ^= random >>> 17;
            random ^= random << 5;
            value += (random >>> 0).toString(16).padStart(8, "0");
        }
        candidateEncodeDurableGameDataId(value, words, 0);
        assert.equal(candidateDecodeDurableGameDataId(words, 0), value);
    }
    assert.throws(() => candidateEncodeDurableGameDataId("A".repeat(32), words, 0), /invalid/);
    assert.throws(() => candidateDecodeDurableGameDataId(words, 5), /invalid/);
});
test("M24 typed store stages, coalesces, commits, aborts, and rejects stale handles", () => {
    const definition = schema(), store = candidateCreateTypedGameDataStore(definition, 2, 4, 4, 8, 8);
    const owner = candidateAllocateTypedGameDataOwner(store, "a".repeat(32)), transaction = candidateBeginTypedGameDataTransaction(store, 1);
    candidateSetTypedGameDataBaseValue(transaction, owner, id(0), 2);
    candidateSetTypedGameDataBaseValue(transaction, owner, id(0), 3);
    const key = candidateResolveTypedGameDataNumericKey(store, id(1));
    candidateSetTypedGameDataBaseValueByKey(transaction, owner, key, 4);
    assert.equal(transaction.stagedCount, 2);
    const commit = candidateCommitTypedGameDataTransaction(transaction);
    assert.equal(commit.changes.kind, "changes");
    assert.equal(candidateReadTypedGameDataNumeric(store, owner, id(0)), 3);
    assert.equal(candidateReadTypedGameDataNumericByKey(store, owner, key), 4);
    const aborted = candidateBeginTypedGameDataTransaction(store, 2);
    candidateSetTypedGameDataBaseValue(aborted, owner, id(0), 9);
    candidateAbortTypedGameDataTransaction(aborted);
    assert.equal(candidateReadTypedGameDataNumeric(store, owner, id(0)), 3);
    candidateReleaseTypedGameDataOwner(store, owner);
    assert.throws(() => candidateReadTypedGameDataNumeric(store, owner, id(0)), /stale/);
    candidateDestroyTypedGameDataStore(store);
    destroyGameDataSchema(definition);
});
test("M24 typed store fixed hash exactly matches a Map oracle over randomized writes", () => {
    const definition = schema(32), store = candidateCreateTypedGameDataStore(definition, 100, 0, 0, 4096, 4096), handles: number[] = [];
    for (let owner = 0; owner < 100; owner += 1)
        handles.push(candidateAllocateTypedGameDataOwner(store, id(owner + 1000)));
    const transaction = candidateBeginTypedGameDataTransaction(store, 7), oracle = new Map<string, number>();
    let random = 0x12345678;
    for (let write = 0; write < 10000; write += 1) {
        random ^= random << 13;
        random ^= random >>> 17;
        random ^= random << 5;
        const owner = (random >>> 0) % 100;
        random ^= random << 13;
        random ^= random >>> 17;
        random ^= random << 5;
        const key = (random >>> 0) % 32, value = write / 10;
        candidateSetTypedGameDataBaseValue(transaction, handles[owner]!, id(key), value);
        oracle.set(`${owner}:${key}`, value);
    }
    candidateCommitTypedGameDataTransaction(transaction);
    for (const [key, value] of oracle) {
        const [owner, definitionIndex] = key.split(":").map(Number);
        assert.equal(candidateReadTypedGameDataNumeric(store, handles[owner]!, id(definitionIndex!)), value);
    }
    candidateDestroyTypedGameDataStore(store);
    destroyGameDataSchema(definition);
});
test("M24 typed store rejects product/capacity and preserves authority on staging failure", () => {
    const definition = schema(4), store = candidateCreateTypedGameDataStore(definition,
    1, 0, 0, 1, 0), owner = candidateAllocateTypedGameDataOwner(store, "a".repeat(32)), transaction = candidateBeginTypedGameDataTransaction(store, 0);
    candidateSetTypedGameDataBaseValue(transaction, owner, id(0), 1);
    assert.throws(() => candidateSetTypedGameDataBaseValue(transaction, owner, id(1), 2), /capacity/);
    candidateAbortTypedGameDataTransaction(transaction);
    assert.equal(candidateReadTypedGameDataNumeric(store, owner, id(0)), 0);
    candidateDestroyTypedGameDataStore(store);
    destroyGameDataSchema(definition);
    const large = schema(1000);
    assert.throws(() => candidateCreateTypedGameDataStore(large, 20000, 0, 0, 1, 1), /cell ceiling/);
    destroyGameDataSchema(large);
});
