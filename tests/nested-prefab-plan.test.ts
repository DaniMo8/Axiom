import assert from "node:assert/strict";
import test from "node:test";
import { createNestedPrefabPlan, destroyNestedPrefabPlan, instantiateNestedPrefabPlan, readNestedPrefabPlanSnapshot,
type NestedPrefabMapping, type NestedPrefabOverride, type NestedPrefabPlacement } from "../src/entity/nested-prefab-plan.ts";
import { createPrefabTemplate, destroyPrefabTemplate, type PrefabLocalDescriptor, type PrefabTemplate } from "../src/entity/prefab-template.ts";
const id = (value: number) => value.toString(16).padStart(32, "0"), uuid = (value: number) => `017f22e2-79b0-7000-8000-${value.toString(16).padStart(12, "0")}`;
const descriptor = (localId: string, parentLocalId: string | null, x = 0): PrefabLocalDescriptor => Object.freeze({ localId, parentLocalId,
    componentMask: 3, translation: Object.freeze([x, 0, 0]) }) as PrefabLocalDescriptor;
const template = (prefab: number, locals: readonly PrefabLocalDescriptor[]
= [descriptor(id(1000 + prefab), null)]): PrefabTemplate => createPrefabTemplate(id(prefab), Object.freeze(Array.from(locals)));
const placement = (owner: number, place: number, child: number, parent: number): NestedPrefabPlacement => Object.freeze({ ownerPrefabId: id(owner),
    placementId: id(place), childPrefabId: id(child), parentLocalId: id(parent) });
const mapping = (key: string, entityId: string): NestedPrefabMapping => Object.freeze({ key, entityId });
const override = (key: string, field: NestedPrefabOverride["field"], value: number): NestedPrefabOverride => Object.freeze({ key, field, value });
test("ENT-009/010 flatten a diamond with explicit paths, attachments, mappings, and override ledger", () => {
    const a = template(1, [descriptor(id(101), null), descriptor(id(102), id(101))]), b = template(2), c = template(3), d = template(4);
    const placements = Object.freeze([placement(3, 13, 4, 1003), placement(1, 12, 3, 102),
        placement(2, 14, 4, 1002), placement(1, 11, 2, 101)]);
    const plan = createNestedPrefabPlan(id(1), Object.freeze([d, b, a, c]), placements), snapshot = readNestedPrefabPlanSnapshot(plan);
    assert.equal(plan.templateCount, 4);
    assert.equal(plan.placementCount, 4);
    assert.equal(plan.entityCount, 6);
    assert.equal(snapshot.filter(record => record.prefabId === id(4)).length, 2);
    const mappings = Object.freeze(snapshot.map((record, index) => mapping(record.key, uuid(index + 1))));
    const target = snapshot.find(record => record.prefabId === id(4))!;
    const result = instantiateNestedPrefabPlan(plan, mappings, null, Object.freeze([override(target.key, "translation.x", 7)]));
    assert.deepEqual(result.consumedOverrides, [`${target.key}:translation.x`]);
    assert.equal(result.descriptors[snapshot.indexOf(target)]!.translation[0], 7);
    for (const record of snapshot)
        if (record.parentKey !== null) {
            const slot = snapshot.findIndex(candidate => candidate.key === record.parentKey);
            assert.equal(result.descriptors[snapshot.indexOf(record)]!.parentId, result.descriptors[slot]!.id);
        }
    for (const owner of [a, b, c, d])
        destroyPrefabTemplate(owner);
    assert.equal(readNestedPrefabPlanSnapshot(plan).length, 6);
    destroyNestedPrefabPlan(plan);
    destroyNestedPrefabPlan(plan);
});
test("ENT-009 is invariant to template and placement input order", () => {
    const a = template(1), b = template(2), c = template(3), placements = [placement(1, 11, 2, 1001), placement(1, 12, 3, 1001)];
    const first = createNestedPrefabPlan(id(1), Object.freeze([a, b, c]), Object.freeze(placements));
    const second = createNestedPrefabPlan(id(1), Object.freeze([c, a, b]), Object.freeze(placements.slice().reverse()));
    assert.deepEqual(readNestedPrefabPlanSnapshot(first), readNestedPrefabPlanSnapshot(second));
    destroyNestedPrefabPlan(first);
    destroyNestedPrefabPlan(second);
    for (const owner of [a, b, c])
        destroyPrefabTemplate(owner);
});
test("ENT-009 rejects missing, duplicate, self, cyclic, and excessive-depth dependencies", () => {
    const a = template(1), b = template(2);
    assert.throws(() => createNestedPrefabPlan(id(1), Object.freeze([a]), Object.freeze([placement(1, 11, 2, 1001)])), RangeError);
    assert.throws(() => createNestedPrefabPlan(id(1), Object.freeze([a, b]), Object.freeze([
        placement(1, 11, 2, 1001), placement(1, 11, 2, 1001)
    ])), RangeError);
    assert.throws(() => createNestedPrefabPlan(id(1), Object.freeze([a]), Object.freeze([placement(1, 11, 1, 1001)])), RangeError);
    assert.throws(() => createNestedPrefabPlan(id(1), Object.freeze([a, b]), Object.freeze([
        placement(1, 11, 2, 1001), placement(2, 12, 1, 1002)
    ])), RangeError);
    destroyPrefabTemplate(a);
    destroyPrefabTemplate(b);
    const chain = Object.freeze(Array.from({ length: 66 }, (_, index) => template(index + 1)));
    const acceptedLinks = Object.freeze(Array.from({ length: 64 }, (_, index) => placement(index + 1, 100 + index, index + 2, 1001 + index)));
    const accepted = createNestedPrefabPlan(id(1), Object.freeze(chain.slice(0, 65)), acceptedLinks);
    assert.equal(accepted.entityCount, 65);
    destroyNestedPrefabPlan(accepted);
    const rejectedLinks = Object.freeze(Array.from({ length: 65 }, (_, index) => placement(index + 1, 100 + index, index + 2, 1001 + index)));
    assert.throws(() => createNestedPrefabPlan(id(1), chain, rejectedLinks), RangeError);
    for (const owner of chain)
        destroyPrefabTemplate(owner);
});
test("ENT-010 rejects incomplete, reordered, duplicate UUID, stale, and unsorted overrides atomically", () => {
    const a = template(1, [descriptor(id(101), null), descriptor(id(102), id(101))]);
    const plan = createNestedPrefabPlan(id(1), Object.freeze([a]), Object.freeze([]));
    const snapshot = readNestedPrefabPlanSnapshot(plan);
    const mappings = Object.freeze(snapshot.map((record, index) => mapping(record.key, uuid(index + 1))));
    assert.throws(() => instantiateNestedPrefabPlan(plan, Object.freeze([]), null, Object.freeze([])), RangeError);
    assert.throws(() => instantiateNestedPrefabPlan(plan, Object.freeze([mapping("bad", uuid(1))]), null, Object.freeze([])), RangeError);
    assert.throws(() => instantiateNestedPrefabPlan(plan, Object.freeze([
        mapping(snapshot[0]!.key, uuid(1)), mapping(snapshot[1]!.key, uuid(1))
    ]), null, Object.freeze([])), RangeError);
    assert.throws(() => instantiateNestedPrefabPlan(plan, Object.freeze(mappings.slice().reverse()), null, Object.freeze([])), RangeError);
    assert.throws(() => instantiateNestedPrefabPlan(plan, mappings, null, Object.freeze([override(`${snapshot[0]!.key}f`, "translation.x", 1)])), RangeError);
    assert.throws(() => instantiateNestedPrefabPlan(plan, mappings, null, Object.freeze([
        override(snapshot[0]!.key, "translation.y", 1), override(snapshot[0]!.key, "translation.x", 1)
    ])), RangeError);
    destroyNestedPrefabPlan(plan);
    destroyPrefabTemplate(a);
});
test("ENT-009 accepts exactly 100000 occurrences and rejects 100001", () => {
    const locals = Object.freeze(Array.from({ length: 1000 }, (_, index) => descriptor(id(2000 + index), null)));
    const root = template(1, locals), child = template(2, locals);
    const acceptedPlacements = Object.freeze(Array.from({ length: 99 }, (_, index) => placement(1, 3000 + index, 2, 2000)));
    const accepted = createNestedPrefabPlan(id(1), Object.freeze([root, child]), acceptedPlacements);
    assert.equal(accepted.entityCount, 100000);
    assert.ok(accepted.byteLength > 0);
    destroyNestedPrefabPlan(accepted);
    const rejectedPlacements = Object.freeze(Array.from({ length: 100 }, (_, index) => placement(1, 3000 + index, 2, 2000)));
    assert.throws(() => createNestedPrefabPlan(id(1), Object.freeze([root, child]), rejectedPlacements), RangeError);
    destroyPrefabTemplate(root);
    destroyPrefabTemplate(child);
});
test("ENT-009/011 preserve multi-root attachment, immutable snapshots, lifecycle, and provenance", () => {
    const root = template(1), child = template(2, [descriptor(id(201), null), descriptor(id(202), null)]);
    const plan = createNestedPrefabPlan(id(1), Object.freeze([root, child]), Object.freeze([placement(1, 11, 2, 1001)]));
    const snapshot = readNestedPrefabPlanSnapshot(plan), nested = snapshot.filter(record => record.prefabId === id(2));
    assert.equal(nested.length, 2);
    assert.equal(nested[0]!.parentKey, `${id(1)}/${id(1001)}`);
    assert.equal(nested[1]!.parentKey, `${id(1)}/${id(1001)}`);
    assert.ok(Object.isFrozen(snapshot));
    assert.ok(Object.isFrozen(snapshot[0]));
    const bytes = plan.byteLength;
    assert.ok(bytes > 0);
    assert.throws(() => destroyNestedPrefabPlan(Object.freeze({}) as never), TypeError);
    destroyNestedPrefabPlan(plan);
    assert.equal(plan.entityCount, 0);
    assert.equal(plan.byteLength, 0);
    assert.throws(() => readNestedPrefabPlanSnapshot(plan), TypeError);
    destroyNestedPrefabPlan(plan);
    destroyPrefabTemplate(root);
    destroyPrefabTemplate(child);
});
