import assert from "node:assert/strict";
import test from "node:test";
import { createSaveProfileAuthority, loadProfileSlot, saveProfileSlot } from "../src/game-data/save-profile-authority.ts";
import { persistProfilesToLocalStorage, restoreProfilesFromLocalStorage } from "../src/app/save-profile-local-storage.ts";
const digest = async (bytes: Uint8Array): Promise<Uint8Array> => {
    const value = new Uint8Array(32);
    bytes.forEach((byte, index) => value[index % 32] ^= byte);
    return value;
};
const validate = (value: unknown, version: number): unknown => {
    if ((value as {
        schemaVersion?: number;
    }).schemaVersion !== version)
        throw new TypeError("invalid");
    return value;
};
test("AX-SLS-001/002 persist and restore owned forward-compatible slots", async () => {
    const source = createSaveProfileAuthority(2, 1, validate, digest), restored = createSaveProfileAuthority(2,
    1, validate, digest), values = new Map<string, string>(), adapter = { getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => { values.set(key, value); } };
    await saveProfileSlot(source, "autosave.one", Object.freeze({ schemaVersion: 1, future: "retained" }), 5);
    assert.ok(persistProfilesToLocalStorage(source, adapter, "axiom.save.project") > 0);
    assert.equal(await restoreProfilesFromLocalStorage(restored, adapter, "axiom.save.project"), true);
    assert.deepEqual(await loadProfileSlot(restored, "autosave.one", Object.freeze([])), { future: "retained", schemaVersion: 1 });
    values.set("axiom.save.project", "{}");
    await assert.rejects(restoreProfilesFromLocalStorage(restored, adapter, "axiom.save.project"));
});
