import assert from "node:assert/strict";
import test from "node:test";
import { createSaveProfileAuthority, listProfileSlots } from "../src/game-data/save-profile-authority.ts";
import { createSaveProfileAutosavePolicy, destroySaveProfileAutosavePolicy, serviceSaveProfileAutosave } from "../src/game-data/save-profile-autosave.ts";
const digest = async (): Promise<Uint8Array> => new Uint8Array(32), validator = (value: unknown): unknown => value;
test("AX-SAV-009–011 bound cadence and rotate exact recovery slots", async () => {
    const authority = createSaveProfileAuthority(2,
    1, validator, digest), policy = createSaveProfileAutosavePolicy(10000, 2), value = Object.freeze({ schemaVersion: 1, hp: 10 });
    assert.equal((await serviceSaveProfileAutosave(policy, authority, value, 0)).slotId, "autosave.1");
    assert.equal((await serviceSaveProfileAutosave(policy, authority, value, 9999)).status, "not-due");
    assert.equal((await serviceSaveProfileAutosave(policy, authority, value, 10000)).slotId, "autosave.2");
    assert.equal((await serviceSaveProfileAutosave(policy, authority, value, 20000)).slotId, "autosave.1");
    assert.deepEqual(listProfileSlots(authority).map(slot => slot.id), ["autosave.1", "autosave.2"]);
    destroySaveProfileAutosavePolicy(policy);
    await assert.rejects(serviceSaveProfileAutosave(policy, authority, value, 30000));
});
