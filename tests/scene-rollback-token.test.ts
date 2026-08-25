import assert from "node:assert/strict";
import test from "node:test";
import { canonicalizeProjectValue } from "../src/project/project-canonical.ts";
import { createSceneRollbackToken, decodeSceneRollbackToken, encodeSceneRollbackToken } from "../src/scene-flow/scene-rollback-token.ts";
const sceneId = "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f";
const adapter = async (bytes: Uint8Array): Promise<ArrayBuffer> => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const flag = (id: string, value: boolean) => Object.freeze({ id, value });
const canonicalLimits = { maximumDepth: 8, maximumNodes: 262150,
    maximumStringCodeUnits: 128, maximumOutputBytes: 1048576 } as const;
test("AX-FLW-001/002/003 own, sort, encode, and round-trip exact canonical state", async () => {
    const source = Object.freeze([flag("world.z", false), flag("quest.open", true)]);
    const token = createSceneRollbackToken(sceneId, 42, source);
    assert.deepEqual(token.flags.map(value => value.id), ["quest.open", "world.z"]);
    assert.ok(Object.isFrozen(token) && Object.isFrozen(token.flags) && Object.isFrozen(token.flags[0]));
    const first = await encodeSceneRollbackToken(token, adapter), second = await encodeSceneRollbackToken(token, adapter);
    assert.deepEqual(first, second);
    const decoded = await decodeSceneRollbackToken(first, adapter);
    assert.deepEqual(decoded, token);
    first.fill(0);
    assert.deepEqual(decoded, token);
});
test("AX-FLW-003 deterministically migrates canonical v1 bytes", async () => {
    const payload = { flags: [{ id: "quest.open", value: true }], magic: "AXIOM_SCENE_ROLLBACK",
        sceneId, schemaVersion: 1 };
    const payloadText = canonicalizeProjectValue(payload, canonicalLimits);
    const digest = Array.from(new Uint8Array(await adapter(new TextEncoder().encode(payloadText))), value => value.toString(16).padStart(2, "0")).join("");
    const envelope = { digest, magic: "AXIOM_SCENE_ROLLBACK_TOKEN", payload };
    const bytes = new TextEncoder().encode(canonicalizeProjectValue(envelope, canonicalLimits));
    const migrated = await decodeSceneRollbackToken(bytes, adapter);
    assert.equal(migrated.schemaVersion, 2);
    assert.equal(migrated.generation, 0);
    assert.deepEqual(migrated.flags, [flag("quest.open", true)]);
    assert.deepEqual(await encodeSceneRollbackToken(migrated, adapter), await encodeSceneRollbackToken(migrated, adapter));
});
test("AX-FLW-001 rejects malformed, duplicate, accessor, and unfrozen inputs atomically", () => {
    assert.throws(() => createSceneRollbackToken("bad", 0, Object.freeze([])), RangeError);
    assert.throws(() => createSceneRollbackToken(sceneId, -1, Object.freeze([])), RangeError);
    assert.throws(() => createSceneRollbackToken(sceneId, 0, [flag("ok", true)]), TypeError);
    assert.throws(() => createSceneRollbackToken(sceneId, 0, Object.freeze([flag("same", true), flag("same", false)])), /duplicated/u);
    const accessor = Object.freeze(Object.defineProperty({}, "id", { enumerable: true, get: () => "bad" }));
    assert.throws(() => createSceneRollbackToken(sceneId, 0, Object.freeze([accessor as never])), TypeError);
    assert.throws(() => createSceneRollbackToken(sceneId, 0, Object.freeze([Object.freeze({ id: "Upper", value: true })])), RangeError);
});
test("AX-FLW-003 rejects corruption, noncanonical bytes, mutation, and adapter failures", async () => {
    const token = createSceneRollbackToken(sceneId, 1, Object.freeze([flag("quest.open", true)]));
    const bytes = await encodeSceneRollbackToken(token, adapter), text = new TextDecoder().decode(bytes);
    const corrupted = new TextEncoder().encode(text.replace("quest.open", "quest.shut"));
    await assert.rejects(() => decodeSceneRollbackToken(corrupted, adapter), /digest mismatch/u);
    await assert.rejects(() => decodeSceneRollbackToken(new TextEncoder().encode(` ${text}`), adapter), /not canonical/u);
    await assert.rejects(() => decodeSceneRollbackToken(new Uint8Array([0xff, 0xff]), adapter), TypeError);
    await assert.rejects(() => encodeSceneRollbackToken(token, async () => new Uint8Array(31)), TypeError);
    const mutable = bytes.slice(), pending = decodeSceneRollbackToken(mutable, async (input) => {
        mutable.fill(0);
        return adapter(input);
    });
    assert.deepEqual(await pending, token);
});
test("AX-FLW-001 enforces the 65,535 flag ceiling and AX-FLW-002 enforces bytes", async () => {
    const maximum = Object.freeze(Array.from({ length: 65535 }, (_, index) => flag(`f${index.toString(36).padStart(4, "0")}`, (index & 1) === 0)));
    const token = createSceneRollbackToken(sceneId, Number.MAX_SAFE_INTEGER, maximum);
    assert.equal(token.flags.length, 65535);
    await assert.rejects(() => encodeSceneRollbackToken(token, adapter), /byte limit/u);
    const excessive = Object.freeze([...maximum, flag("overflow", true)]);
    assert.throws(() => createSceneRollbackToken(sceneId, 0, excessive), /bounded dense array/u);
});
