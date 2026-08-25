import assert from "node:assert/strict";
import test from "node:test";
import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
import { createProjectV1MigrationPlan, reconstructProjectEnvelopeV1, verifyProjectV1MigrationPlan } from "../src/project/project-v1-migration-plan.ts";
const hash = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const ids = Array.from({ length: 7 }, (_, index) => `01890f7${index}-7b2c-7cc8-98c4-dc0c0c07398f`);
const entry = (index: number, kind: string, payload: unknown) => ({ id: ids[index]!, name: `Entry ${index}`, kind, payload });
const source = () => validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1, projectId: ids[0], revision: 4,
    worlds: [entry(1, "world", { terrain: true })], assets: [entry(2, "model", { assetId: "a".repeat(32) })],
    scenes: [entry(3, "scene", { roots: [] })], gameplay: [entry(4, "game", { startSceneId: ids[3] })],
    data: [entry(5, "schema", { rows: ["sword"] })], extensions: { "axiom.project": { name: "Migration" } },
    blobs: [{ sha256: "b".repeat(64), byteLength: 42, mime: "model/gltf-binary" }] });
test("AX-PRJ-142/143 preserve every v1 section, extension, blob, payload, and ID", async () => {
    const envelope = source(), first = await createProjectV1MigrationPlan(envelope, hash), second = await createProjectV1MigrationPlan(envelope, hash);
    assert.equal(first.receipt.sourceHash, second.receipt.sourceHash);
    assert.equal(first.receipt.resultHash, second.receipt.resultHash);
    assert.equal(first.documents.length, 5);
    assert.deepEqual(first.receipt.preservedIds, ids.slice(1, 6).sort());
    assert.equal(first.receipt.extensionCount, 1);
    assert.equal(first.receipt.blobCount, 1);
    assert.equal(first.receipt.blobBytes, 42);
    assert.deepEqual(first.documents.find(value => value.sourceSection === "worlds")?.payload, { terrain: true });
    assert.deepEqual(first.blockers, ["reference-closure-required"]);
    await verifyProjectV1MigrationPlan(envelope, first, hash);
});
test("AX-PRJ-162 reconstructs exact source section order and hash", async () => {
    const original = validateProjectEnvelope({ ...source(), scenes: [entry(6, "scene", { order: 0 }),
            entry(3, "scene", {
                order: 1
            })] }), plan = await createProjectV1MigrationPlan(original, hash), reconstructed = await reconstructProjectEnvelopeV1(plan, hash);
    assert.deepEqual(reconstructed, original);
    assert.deepEqual(plan.documents.filter(value => value.sourceSection === "scenes")
        .map(value => value.sourceIndex), [0, 1]);
});
test("AX-PRJ-142 records incomplete build configuration without inventing an ID", async () => {
    const envelope = validateProjectEnvelope({ ...source(), gameplay: [] }), plan = await createProjectV1MigrationPlan(envelope, hash);
    assert.deepEqual(plan.blockers, ["reference-closure-required", "build-entry-required"]);
});
test("AX-PRJ-142 preserves legacy World subtypes as Scene documents and AX-PRJ-143 rejects altered evidence", async () => {
    const ambiguous = validateProjectEnvelope({ ...source(), worlds: [entry(1, "generator", {})] });
    const migrated = await createProjectV1MigrationPlan(ambiguous, hash);
    assert.equal(migrated.documents[0]!.id.kind, "scene");
    assert.equal(migrated.documents[0]!.kind, "generator");
    const envelope = source(), plan = await createProjectV1MigrationPlan(envelope, hash), altered = Object.freeze({ ...plan,
        receipt: Object.freeze({ ...plan.receipt, blobBytes: 43 }) });
    await assert.rejects(verifyProjectV1MigrationPlan(envelope, altered, hash), /does not match/u);
});
