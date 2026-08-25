import assert from "node:assert/strict";
import test from "node:test";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { migrateWorldSceneDocumentV1, decodeWorldSceneAuthorityV2, encodeWorldSceneAuthorityV2,
createWorldSceneReferenceResources, queryWorldComponentIdentity, validateWorldSceneAuthorityV2 } from "../src/world/world-scene-authority-v2.ts";
import { encodeWorldSceneDocument, validateWorldSceneDocument } from "../src/world/world-scene-document.ts";
const projectId = "019d0000-0000-7000-8000-000000000001", sceneId = "019d0000-0000-7000-8000-000000000002", entityId = "019d0000-0000-7000-8000-000000000003";
const digest = async (bytes: Uint8Array) => {
    const result = new Uint8Array(32);
    let state = 2166136261;
    for (const byte of bytes)
        state = Math.imul(state ^ byte, 16777619) >>> 0;
    for (let index = 0; index < result.length; index += 1) {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        result[index] = state & 255;
    }
    return result;
};
function registry() {
    return createComponentSchemaRegistry(Object.freeze([
        Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([]) }),
        Object.freeze({ kind: "world.transform", version: 1, displayName: "Transform", fields: Object.freeze([]) })
    ]));
}
function scene(registryValue: ReturnType<typeof registry>, reverse = false) {
    const values = [Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({}) }),
        Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({}) })];
    if (reverse)
        values.reverse();
    return validateWorldSceneDocument(registryValue, Object.freeze({ sceneId, revision: 3, entities: Object.freeze([
            Object.freeze({ id: entityId, name: "Player", parentId: null, siblingOrder: 0, enabled: true, visible: true,
                locked: false, components: Object.freeze(values) })
        ]) }));
}
test("AX-WLD-062–066 migrate reproducibly and preserve legacy scene bytes", async () => {
    const schemas
    = registry(), source = scene(schemas), legacy = encodeWorldSceneDocument(source), first = await migrateWorldSceneDocumentV1(projectId,
    schemas, source, digest), second = await migrateWorldSceneDocumentV1(projectId, schemas, scene(schemas, true), digest);
    assert.deepEqual(encodeWorldSceneDocument(first.authority.document), legacy);
    assert.deepEqual(encodeWorldSceneAuthorityV2(schemas, first.authority), encodeWorldSceneAuthorityV2(schemas, second.authority));
    assert.deepEqual(first.receipt, second.receipt);
    const id = queryWorldComponentIdentity(first.authority, entityId, "world.transform");
    assert.equal(id?.kind, "component");
    assert.match(id!.value, /^[0-9a-f-]{36}$/u);
    assert.deepEqual(decodeWorldSceneAuthorityV2(schemas, encodeWorldSceneAuthorityV2(schemas, first.authority)), first.authority);
    const references = createWorldSceneReferenceResources(first.authority);
    assert.equal(references.resources.length, 4);
    assert.equal(references.edges.length, 3);
    assert.ok(references.edges.some(edge => edge.fieldPath.includes(id!.value)));
    destroyComponentSchemaRegistry(schemas);
});
test("AX-WLD-062 rejects incomplete, orphan, duplicate and wrong-kind ledgers", async () => {
    const schemas = registry(),
    migrated = await migrateWorldSceneDocumentV1(projectId, schemas, scene(schemas), digest), rows = migrated.authority.componentIdentities;
    assert.throws(() => validateWorldSceneAuthorityV2(schemas, { ...migrated.authority, componentIdentities: rows.slice(1) }), RangeError);
    assert.throws(() => validateWorldSceneAuthorityV2(schemas, { ...migrated.authority, componentIdentities: [...rows,
            { ...rows[0]!, entityId: "019d0000-0000-7000-8000-000000000099" }] }), RangeError);
    assert.throws(() => validateWorldSceneAuthorityV2(schemas, { ...migrated.authority, componentIdentities: [rows[0], rows[0]] }), RangeError);
    assert.throws(() => validateWorldSceneAuthorityV2(schemas, { ...migrated.authority, componentIdentities: [
            { ...rows[0]!, id: { kind: "entity", value: rows[0]!.id.value } }, rows[1]
        ] }), RangeError);
    destroyComponentSchemaRegistry(schemas);
});
test("AX-WLD-065 namespaces component IDs by project", async () => {
    const schemas = registry(), source = scene(schemas), first = await migrateWorldSceneDocumentV1(projectId,
    schemas, source, digest), second = await migrateWorldSceneDocumentV1("019d0000-0000-7000-8000-000000000009", schemas, source, digest);
    assert.notEqual(first.authority.componentIdentities[0]!.id.value, second.authority.componentIdentities[0]!.id.value);
    destroyComponentSchemaRegistry(schemas);
});
