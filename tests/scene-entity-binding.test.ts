import assert from "node:assert/strict";
import test from "node:test";
import { compileEntityWorld, destroyEntityWorld, resolveEntityHandle, type EntityDescriptor } from "../src/entity/entity-world.ts";
import { createSceneEntityBinding, destroySceneEntityBinding,
resolveSceneNodeEntityHandle, resolveSceneNodeEntityOrder, type SceneEntityNodeDescriptor } from "../src/entity/scene-entity-binding.ts";
const uuid = (value: number): string => `017f22e2-79b0-7000-8000-${value.toString(16).padStart(12, "0")}`;
const node = (parent: number, mesh = false, skin = false, x = 0): SceneEntityNodeDescriptor => Object.freeze({ parent, mesh, skin,
    translation: Object.freeze([x, 0, 0]) }) as SceneEntityNodeDescriptor;
test("ENT-013/014 bind node-order handles to deterministic compiled entity identity", () => {
    const nodes = Object.freeze([node(-1), node(0, true), node(0, true, true, -0)]), ids = Object.freeze([uuid(30), uuid(10), uuid(20)]);
    const binding = createSceneEntityBinding(nodes, ids, 8);
    const expectedDescriptors = Object.freeze(nodes.map((source, index) => Object.freeze({ id: ids[index]!,
        parentId: source.parent < 0 ? null : ids[source.parent]!, componentMask: 1 | (source.mesh ? 2 : 0) | (source.skin ? 4 : 0),
        translation: Object.freeze(Array.from(source.translation)) }) as EntityDescriptor));
    const world = compileEntityWorld(expectedDescriptors, 8);
    assert.equal(binding.entityCount, 3);
    assert.equal(binding.capacity, 8);
    assert.ok(binding.byteLength > 24);
    for (let index = 0; index < nodes.length; index += 1)
        assert.equal(resolveSceneNodeEntityHandle(binding, index), resolveEntityHandle(world, ids[index]!));
    assert.deepEqual([0, 1, 2].map(index => resolveSceneNodeEntityOrder(binding, index)), [2, 0, 1]);
    destroyEntityWorld(world);
    destroySceneEntityBinding(binding);
    assert.equal(binding.byteLength, 0);
    assert.equal(binding.entityCount, 0);
    assert.throws(() => resolveSceneNodeEntityHandle(binding, 0), TypeError);
    destroySceneEntityBinding(binding);
});
test("ENT-013 rejects mutable, incomplete, duplicate, cyclic, malformed, and out-of-range candidates", () => {
    const valid = node(-1), id = uuid(1);
    assert.throws(() => createSceneEntityBinding([valid], Object.freeze([id]), 1), RangeError);
    assert.throws(() => createSceneEntityBinding(Object.freeze([valid]), [id], 1), RangeError);
    assert.throws(() => createSceneEntityBinding(Object.freeze([valid]), Object.freeze([id, uuid(2)]), 2), RangeError);
    assert.throws(() => createSceneEntityBinding(Object.freeze([valid, node(0)]), Object.freeze([id, id]), 2), RangeError);
    assert.throws(() => createSceneEntityBinding(Object.freeze([node(1), node(0)]), Object.freeze([id, uuid(2)]), 2), RangeError);
    assert.throws(() => createSceneEntityBinding(Object.freeze([node(1)]), Object.freeze([id]), 1), RangeError);
    assert.throws(() => createSceneEntityBinding(Object.freeze([node(-1, false, false, 100001)]), Object.freeze([id]), 1), RangeError);
    assert.throws(() => createSceneEntityBinding(Object.freeze([{ ...valid }]), Object.freeze([id]), 1), RangeError);
    assert.throws(() => destroySceneEntityBinding(Object.freeze({}) as never), TypeError);
});
test("ENT-013 owns inputs and ENT-014 validates without mutation", () => {
    const translation = Object.freeze([1, 2, 3]) as readonly [
        number,
        number,
        number
    ];
    const nodes = Object.freeze([Object.freeze({ parent: -1, mesh: true, skin: false, translation })]);
    const ids = Object.freeze([uuid(1)]), binding = createSceneEntityBinding(nodes, ids, 1), handle = resolveSceneNodeEntityHandle(binding, 0);
    assert.ok(handle > 0);
    assert.throws(() => resolveSceneNodeEntityHandle(binding, -1), RangeError);
    assert.throws(() => resolveSceneNodeEntityHandle(binding, 1), RangeError);
    assert.equal(resolveSceneNodeEntityHandle(binding, 0), handle);
    assert.equal(resolveSceneNodeEntityOrder(binding, 0), 0);
    assert.throws(() => resolveSceneNodeEntityOrder(binding, 1), RangeError);
    destroySceneEntityBinding(binding);
});
test("ENT-013 compiles 100000 nodes within the contract and ENT-014 remains fast", () => {
    const nodes = Object.freeze(Array.from({ length: 100000 }, (_, index) => node(index === 0 ? -1 : 0, (index & 1) !== 0, (index & 2) !== 0, index % 1000)));
    const ids = Object.freeze(Array.from({ length: 100000 }, (_, index) => uuid(index + 1)));
    const started = performance.now(), binding = createSceneEntityBinding(nodes, ids, 100000), elapsed = performance.now() - started;
    assert.ok(elapsed < 5000, `100000-node binding took ${elapsed} ms`);
    assert.equal(binding.entityCount, 100000);
    let checksum = 0;
    for (let index = 0; index < 100000; index += 1)
        checksum += resolveSceneNodeEntityHandle(binding, index);
    assert.ok(Number.isSafeInteger(checksum));
    destroySceneEntityBinding(binding);
});
