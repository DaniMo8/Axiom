import assert from "node:assert/strict";
import test from "node:test";
import { createSaveProfileAuthority, copyProfileStorageRecords, destroySaveProfileAuthority, listProfileSlots,
loadProfileSlot, removeProfileSlot, replaceProfileStorageRecords, saveProfileSlot, } from "../src/game-data/save-profile-authority.ts";
const digest = async (bytes: Uint8Array): Promise<Uint8Array> => {
    const output = new Uint8Array(32);
    bytes.forEach((value, index) => { output[index % 32] ^= value; });
    return output;
};
const validator = (value: unknown, version: number): unknown => {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || (value as Record<string, unknown>)["schemaVersion"] !== version) {
        throw new TypeError("invalid profile");
    }
    return value;
};
test("save slots publish canonically, revise and load owned values", async () => {
    const owner = createSaveProfileAuthority(2, 2, validator, digest);
    const migration = Object.freeze([Object.freeze({
            fromVersion: 1,
            toVersion: 2,
            migrate: (value: unknown) => ({
                ...(value as Record<string, unknown>), schemaVersion: 2,
            }),
        })]);
    const first = await saveProfileSlot(owner, "manual.one", Object.freeze({ schemaVersion: 2, health: 10 }), 100);
    assert.equal(first.revision, 1);
    const loaded = await loadProfileSlot(owner, "manual.one", Object.freeze([]));
    assert.deepEqual(loaded, { health: 10, schemaVersion: 2 });
    await saveProfileSlot(owner, "manual.one", Object.freeze({ schemaVersion: 2, health: 9 }), 200);
    assert.equal(listProfileSlots(owner)[0]!.revision, 2);
    assert.equal(migration.length, 1);
    assert.equal(removeProfileSlot(owner, "manual.one"), true);
    destroySaveProfileAuthority(owner);
    assert.equal(owner.closed, true);
});
test("storage records roundtrip owned bytes and preserve validator-approved unknown fields", async () => {
    const source = createSaveProfileAuthority(2, 1, validator, digest), restored = createSaveProfileAuthority(2, 1, validator, digest);
    await saveProfileSlot(source, "manual.one", Object.freeze({ schemaVersion: 1, future: Object.freeze({ mode: "kept" }) }), 5);
    const records = copyProfileStorageRecords(source);
    assert.ok(Object.isFrozen(records));
    assert.ok(Object.isFrozen(records[0]));
    await replaceProfileStorageRecords(restored, records);
    assert.deepEqual(await loadProfileSlot(restored, "manual.one", Object.freeze([])), { future: { mode: "kept" }, schemaVersion: 1 });
    records[0]!.bytes.fill(0);
    assert.deepEqual(await loadProfileSlot(restored, "manual.one", Object.freeze([])), { future: { mode: "kept" }, schemaVersion: 1 });
    const corrupt = copyProfileStorageRecords(source).map(record => Object.freeze({ ...record, bytes: record.bytes.slice() }));
    corrupt[0]!.bytes[0] ^= 1;
    await assert.rejects(replaceProfileStorageRecords(restored, Object.freeze(corrupt)));
    assert.equal(listProfileSlots(restored)[0]!.id, "manual.one");
});
test("save failure preserves the previously published slot", async () => {
    const owner = createSaveProfileAuthority(1, 1, validator, digest);
    await saveProfileSlot(owner, "autosave", Object.freeze({ schemaVersion: 1, score: 5 }), 1);
    await assert.rejects(saveProfileSlot(owner, "autosave", Object.freeze({ schemaVersion: 2, score: 6 }), 2));
    assert.equal(listProfileSlots(owner)[0]!.revision, 1);
    assert.deepEqual(await loadProfileSlot(owner, "autosave", Object.freeze([])), { schemaVersion: 1, score: 5 });
});
test("save slots enforce capacity, IDs and complete migrations", async () => {
    const owner = createSaveProfileAuthority(1, 2, validator, digest);
    await saveProfileSlot(owner, "slot.one", Object.freeze({ schemaVersion: 2 }), 0);
    await assert.rejects(saveProfileSlot(owner, "slot.two", Object.freeze({ schemaVersion: 2 }), 0));
    await assert.rejects(loadProfileSlot(owner, "slot.one", Object.freeze([Object.freeze({
            fromVersion: 1, toVersion: 2, migrate: (value: unknown) => value,
        })])));
    assert.throws(() => removeProfileSlot(owner, "Bad slot"));
});
