import assert from "node:assert/strict";
import test from "node:test";
import { createProjectDomainMutationCommand,
createProjectDomainMutationReceipt, createProjectDomainQuerySnapshot } from "../src/project/project-domain-command.ts";
const hash = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer));
const stable = (kind: "game-document" | "scene" | "entity" | "asset" | "data-schema" | "data-record"
| "receipt", value: string) => Object.freeze({ kind, value }), commandId = stable("receipt", "01890f70-7b2c-7cc8-98c4-dc0c0c07398f"), receiptId
= stable("receipt", "01890f71-7b2c-7cc8-98c4-dc0c0c07398f"), assetA = stable("asset", "a".repeat(32)), assetB = stable("asset", "b".repeat(32));
test("AX-PRJ-175 creates reorder-stable owned query snapshots for every domain", async () => {
    const cases = [
        ["game", [stable("game-document", "01890f72-7b2c-7cc8-98c4-dc0c0c07398f")]],
        ["scene", [stable("entity", "01890f73-7b2c-7cc8-98c4-dc0c0c07398f"), stable("scene", "01890f74-7b2c-7cc8-98c4-dc0c0c07398f")]],
        ["asset", [assetB, assetA]], ["data", [stable("data-record", "items.sword"), stable("data-schema", "items")]],
    ] as const;
    for (const [domain, values] of cases) {
        const ids
        = Object.freeze([...values]), first = await createProjectDomainQuerySnapshot(domain, 7, Object.freeze({ text: "hero", page: 0 }), ids, hash),
        second = await createProjectDomainQuerySnapshot(domain, 7, Object.freeze({ text: "hero", page: 0 }), Object.freeze([...ids].reverse()), hash);
        assert.equal(first.snapshotDigest, second.snapshotDigest);
        assert.deepEqual(first, second);
        assert.ok(Object.isFrozen(first) && Object.isFrozen(first.resultIds));
    }
});
test("AX-PRJ-176/177 bind one command to an exact revision and affected-ID partition", async () => {
    const command = await createProjectDomainMutationCommand("asset", commandId, 4, "asset.rename", Object.freeze([assetB, assetA]), Object.freeze({
        name: "Hero"
    }), hash), receipt = await createProjectDomainMutationReceipt(command, receiptId, 5, Object.freeze([assetA]), Object.freeze([assetB]),
    hash), repeated = await createProjectDomainMutationReceipt(command, receiptId, 5, Object.freeze([assetA]), Object.freeze([assetB]), hash);
    assert.deepEqual(receipt, repeated);
    assert.equal(receipt.commandDigest, command.commandDigest);
    assert.deepEqual(receipt.changedIds, [assetA]);
    assert.deepEqual(receipt.unchangedIds, [assetB]);
    assert.ok(Object.isFrozen(command) && Object.isFrozen(receipt));
});
test("AX-PRJ-175–177 reject cross-domain IDs, duplicates, mutation, and stale revisions", async () => {
    await assert.rejects(createProjectDomainQuerySnapshot("asset", 0, {}, Object.freeze([stable("data-schema", "items")]), hash), /cross domains/u);
    await assert.rejects(createProjectDomainMutationCommand("asset", commandId, 0, "asset.rename", Object.freeze([assetA, assetA]), {}, hash), /duplicate/u);
    const command = await createProjectDomainMutationCommand("asset", commandId, 4, "asset.rename", Object.freeze([assetA]), {}, hash);
    await assert.rejects(createProjectDomainMutationReceipt(command, receiptId, 4, Object.freeze([assetA]), Object.freeze([]), hash), /revision/u);
    await assert.rejects(createProjectDomainMutationReceipt(command, receiptId, 4, Object.freeze([]), Object.freeze([]), hash), /partition/u);
    await assert.rejects(createProjectDomainMutationReceipt(Object
        .freeze({ ...command, commandDigest: "0".repeat(64) }), receiptId, 5, Object.freeze([assetA]), Object.freeze([]), hash), /evidence/u);
});
