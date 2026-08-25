import assert from "node:assert/strict";
import test from "node:test";
import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../src/project/project-canonical.ts";
import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
import { selectProjectCheckpoint } from "../src/project/project-checkpoint-selection.ts";
const projectId = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f", entityId = "017f22e2-79b0-7000-8000-000000000001";
const limits = { maximumDepth: 128, maximumNodes: 4000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 };
const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
const hex = (bytes: Uint8Array): string => Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
const encode = (value: unknown): Uint8Array => new TextEncoder().encode(canonicalizeProjectValue(value, limits));
const decoder = (bytes: Uint8Array): unknown => decodeCanonicalProjectValue(bytes, limits);
function state(revision: number): Record<string, unknown> {
    return { magic: "AXIOM_PROJECT", schemaVersion: 1, projectId, revision, worlds: [], assets: [],
        scenes: [{ id: entityId, name: `Scene ${revision}`, kind: "scene", payload: {} }], gameplay: [], data: [], extensions: {}, blobs: [] };
}
async function generation(id: number, revision: number): Promise<{
    generation: number;
    revision: number;
    hash: string;
    bytes: Uint8Array;
}> {
    const bytes = encode(state(revision));
    return { generation: id, revision, hash: hex(await sha(bytes)), bytes };
}
function head(current: {
    generation: number;
    revision: number;
    hash: string;
}, previous: {
    generation: number;
    revision: number;
    hash: string;
} | null): Record<string, unknown> {
    return { projectId, currentGeneration: current.generation, currentRevision: current.revision, currentHash: current.hash,
        previousGeneration: previous?.generation ?? null, previousRevision: previous?.revision ?? null, previousHash: previous?.hash ?? null };
}
test("AX-PRJ-011 selects verified current and independently owns it", async () => {
    const prior = await generation(6, 6), current = await generation(7, 7), source = head(current, prior);
    const result = await selectProjectCheckpoint(source, [prior, current], decoder, validateProjectEnvelope, sha);
    assert.equal(result.generation, 7);
    assert.equal(result.checkpoint!.revision, 7);
    assert.deepEqual(result.diagnostics, []);
    assert.ok(Object.isFrozen(result) && Object.isFrozen(result.checkpoint) && Object.isFrozen(result.diagnostics));
    current.bytes.fill(0);
    source["currentRevision"] = 99;
    assert.equal(result.checkpoint!.revision, 7);
});
test("AX-PRJ-011 falls back only to exact previous generation and reports current", async () => {
    const prior = await generation(4, 4), current = await generation(5, 5), descriptor = head(current, prior);
    current.bytes[0] ^= 1;
    const result = await selectProjectCheckpoint(descriptor, [current, prior], decoder, validateProjectEnvelope, sha);
    assert.equal(result.generation, 4);
    assert.equal(result.checkpoint!.revision, 4);
    assert.deepEqual(result.diagnostics, [{ generation: 5, reason: "checkpoint verification failed" }]);
});
test("AX-PRJ-011 returns explicit empty only for wholly empty storage", async () => {
    const result = await selectProjectCheckpoint(null, [], decoder, validateProjectEnvelope, sha);
    assert.deepEqual(result, { checkpoint: null, hash: null, generation: null, diagnostics: [] });
    const current = await generation(1, 1);
    await assert.rejects(selectProjectCheckpoint(null, [current], decoder, validateProjectEnvelope, sha));
    await assert.rejects(selectProjectCheckpoint(head(current, null), [], decoder, validateProjectEnvelope, sha));
});
test("AX-PRJ-011 rejects duplicate, unlisted, hybrid, accessor, and excess generation records", async () => {
    const prior = await generation(1, 1), current = await generation(2, 2), extra = await generation(3, 3), descriptor = head(current, prior);
    await assert.rejects(selectProjectCheckpoint(descriptor, [current, current], decoder, validateProjectEnvelope, sha));
    await assert.rejects(selectProjectCheckpoint(descriptor, [extra], decoder, validateProjectEnvelope, sha));
    await assert.rejects(selectProjectCheckpoint({ ...descriptor, previousHash: null }, [current], decoder, validateProjectEnvelope, sha));
    await assert.rejects(selectProjectCheckpoint(descriptor, [prior, current, extra], decoder, validateProjectEnvelope, sha));
    let calls = 0;
    const hostile = { ...current };
    Object.defineProperty(hostile, "bytes", { enumerable: true, get() { calls += 1; return current.bytes; } });
    await assert.rejects(selectProjectCheckpoint(descriptor, [hostile], decoder, validateProjectEnvelope, sha));
    assert.equal(calls, 0);
});
test("AX-PRJ-011 never selects a forged higher previous revision over valid current", async () => {
    const current = await generation(8, 8), forged = await generation(7, 99), descriptor = head(current, forged);
    const result = await selectProjectCheckpoint(descriptor, [forged, current], decoder, validateProjectEnvelope, sha);
    assert.equal(result.generation, 8);
    assert.equal(result.checkpoint!.revision, 8);
});
