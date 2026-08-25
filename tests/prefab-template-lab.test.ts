import assert from "node:assert/strict";
import test from "node:test";
import { createPrefabTemplate, destroyPrefabTemplate, instantiatePrefab,
readPrefabTemplateSnapshot, type PrefabIdentityMapping, type PrefabLocalDescriptor, type PrefabOverride } from "../src/entity/prefab-template.ts";
const localA = "1".repeat(32), localB = "2".repeat(32), prefabId = "a".repeat(32);
const entityA = "017f22e2-79b0-7000-8000-000000000001", entityB = "017f22e2-79b0-7000-8000-000000000002";
const descriptor = (localId: string, parentLocalId: string | null, x: number):
PrefabLocalDescriptor => Object.freeze({ localId, parentLocalId, componentMask: 3, translation: Object.freeze([x, 0, 0]) }) as PrefabLocalDescriptor;
const mapping = (localId: string, entityId: string): PrefabIdentityMapping => Object.freeze({ localId, entityId });
const override = (localId: string, field: PrefabOverride["field"], value: number): PrefabOverride => Object.freeze({ localId, field, value });
test("M23 prefab instantiation is order-invariant, explicit, and consumes every override once", () => {
    const template = createPrefabTemplate(prefabId, Object.freeze([descriptor(localB, localA, 2), descriptor(localA, null, -0)]));
    const result = instantiatePrefab(template, Object.freeze([mapping(localA,
    entityA), mapping(localB, entityB)]), null, Object.freeze([override(localA, "componentMask", 5), override(localB, "translation.x", 9)]));
    assert.deepEqual(result.consumedOverrides, [`${localA}:componentMask`, `${localB}:translation.x`]);
    assert.deepEqual(result.descriptors
        .map(value => [value.id, value.parentId, value.componentMask, value.translation[0]]), [[entityA, null, 5, 0], [entityB, entityA, 3, 9]]);
    assert.equal(Object.is(result.descriptors[0]!.translation[0], -0), false);
    assert.deepEqual(readPrefabTemplateSnapshot(template).map(value => value.translation[0]), [0, 2]);
    destroyPrefabTemplate(template);
    destroyPrefabTemplate(template);
    assert.equal(template.closed, true);
});
test("M23 prefab instantiation rejects stale, duplicate, extra, unsorted, and malformed ownership", () => {
    const template = createPrefabTemplate(prefabId, Object.freeze([descriptor(localA, null, 0), descriptor(localB, localA, 1)]));
    const mappings = Object.freeze([mapping(localA, entityA), mapping(localB, entityB)]);
    assert.throws(() => instantiatePrefab(template, mappings, null, Object.freeze([override("3".repeat(32), "translation.x", 1)])), RangeError);
    assert.throws(() => instantiatePrefab(template,
    mappings, null, Object.freeze([override(localB, "translation.x", 1), override(localA, "translation.x", 2)])), RangeError);
    assert.throws(() => instantiatePrefab(template, Object.freeze([mapping(localA, entityA), mapping(localB, entityA)]), null, Object.freeze([])), RangeError);
    assert.throws(() => instantiatePrefab(template, Object.freeze([mapping(localB, entityB), mapping(localA, entityA)]), null, Object.freeze([])), RangeError);
    destroyPrefabTemplate(template);
});
test("M23 prefab template owns the 10,000-entity flat boundary", () => {
    const descriptors = Object.freeze(Array.from({ length: 10000 }, (_, index) => descriptor(index.toString(16).padStart(32, "0"), null, index % 31)));
    const started = performance.now(), template = createPrefabTemplate(prefabId, descriptors), elapsed = performance.now() - started;
    assert.equal(template.entityCount, 10000);
    assert.ok(template.byteLength > 0);
    assert.ok(elapsed < 3000);
    const snapshot = readPrefabTemplateSnapshot(template);
    assert.equal(snapshot.length, 10000);
    assert.throws(() => { (snapshot[0]!.translation as unknown as number[])[0] = 4; }, TypeError);
    destroyPrefabTemplate(template);
});
test("M23 prefab template accepts depth 1024, rejects 1025, and maps root scene parents", () => {
    const chain = (count: number) => Object.freeze(Array.from({ length:
    count }, (_, index) => descriptor(index.toString(16).padStart(32, "0"), index === 0 ? null : (index - 1).toString(16).padStart(32, "0"), 0)));
    const accepted = createPrefabTemplate(prefabId, chain(1025));
    assert.throws(() => createPrefabTemplate(prefabId, chain(1026)), RangeError);
    const mappings = Object.freeze(Array.from({
        length: 1025
    }, (_, index) => mapping(index.toString(16).padStart(32, "0"), `017f22e2-79b0-7001-8000-${index.toString(16).padStart(12, "0")}`)));
    const parent = "017f22e2-79b0-7000-8000-000000000099";
    assert.equal(instantiatePrefab(accepted, mappings, parent, Object.freeze([])).descriptors[0]!.parentId, parent);
    destroyPrefabTemplate(accepted);
});
