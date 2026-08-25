import assert from "node:assert/strict";
import test from "node:test";
import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
const projectId = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f";
const sceneId = "017f22e2-79b0-7000-8000-000000000001";
const assetId = "017f22e2-79b0-7000-8000-000000000002";
const hash = "ab".repeat(32);
function fixture(): Record<string, unknown> {
    return { magic: "AXIOM_PROJECT", schemaVersion: 1, projectId, revision: 7,
        worlds: [], assets: [{ id: assetId, name: "Hero", kind: "model.gltf", payload: { source: hash } }],
        scenes: [{ id: sceneId, name: "Opening 😀", kind: "scene", payload: { roots: [] } }], gameplay: [], data: [],
        extensions: { "axiom.editor": { selected: sceneId } }, blobs: [{ sha256: hash, byteLength: 42, mime: "model/gltf-binary" }] };
}
test("AX-PRJ-006 validates, independently owns, and recursively freezes a v1 project", () => {
    const source = fixture(), envelope = validateProjectEnvelope(source, hash, hash);
    assert.equal(envelope.projectId, projectId);
    assert.equal(envelope.assets[0]!.id, assetId);
    assert.ok(Object.isFrozen(envelope) && Object.isFrozen(envelope.assets) && Object.isFrozen(envelope.assets[0]!.payload));
    (source["assets"] as Array<Record<string, unknown>>)[0]!["name"] = "Changed";
    assert.equal(envelope.assets[0]!.name, "Hero");
});
test("AX-PRJ-006 rejects schema, field, digest, duplicate ID, names, kinds, extensions, and blobs", () => {
    const mutations: Array<(value: Record<string, unknown>) => void> = [
        value => { value["magic"] = "OTHER"; }, value => { value["schemaVersion"] = 2; }, value => { value["extra"] = true; },
        value => { value["revision"] = -1; }, value => { ((value["assets"] as Record<string, unknown>[])[0]!)["id"] = sceneId; },
        value => { ((value["assets"] as Record<string, unknown>[])[0]!)["name"] = ""; },
        value => { ((value["assets"] as Record<string, unknown>[])[0]!)["kind"] = "Model"; },
        value => { value["extensions"] = { invalid: {} }; },
        value => { ((value["blobs"] as Record<string, unknown>[])[0]!)["sha256"] = "x"; },
        value => { ((value["blobs"] as Record<string, unknown>[])[0]!)["byteLength"] = 4294967296; },
        value => { ((value["blobs"] as Record<string, unknown>[])[0]!)["mime"] = "INVALID"; },
    ];
    for (const mutate of mutations) {
        const value = fixture();
        mutate(value);
        assert.throws(() => validateProjectEnvelope(value));
    }
    assert.throws(() => validateProjectEnvelope(fixture(), hash), /incomplete/);
    assert.throws(() => validateProjectEnvelope(fixture(), hash, "cd".repeat(32)), /mismatch/);
});
test("AX-PRJ-006 rejects accessors without invocation and leaves source untouched", () => {
    const value = fixture();
    let calls = 0;
    Object.defineProperty(value, "extra", { enumerable: true, get() { calls += 1; return true; } });
    assert.throws(() => validateProjectEnvelope(value));
    assert.equal(calls, 0);
    assert.equal((value["assets"] as unknown[]).length, 1);
});
