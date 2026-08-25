import assert from "node:assert/strict";
import test from "node:test";
import { compileEntityWorld, destroyEntityWorld, readEntityWorldSnapshot, resolveEntityHandle, type EntityDescriptor } from "../src/entity/entity-world.ts";
const entity = (id: string, parentId: string | null = null, x = 0): EntityDescriptor => Object.freeze({ id, parentId,
    componentMask: 3, translation: Object.freeze([x, 0, 0]) }) as EntityDescriptor;
const a = "017f22e2-79b0-7000-8000-000000000001", b = "017f22e2-79b0-7000-8000-000000000002";
test("M23 entity compiler is input-order invariant and parent-first", () => {
    const left = compileEntityWorld(Object.freeze([entity(b, a, 2), entity(a, null, -0)]), 4);
    const right = compileEntityWorld(Object.freeze([entity(a, null, 0), entity(b, a, 2)]), 4);
    assert.deepEqual(readEntityWorldSnapshot(left), readEntityWorldSnapshot(right));
    assert.ok(left.byteLength > 0);
    assert.equal(left.byteLength, right.byteLength);
    assert.ok(resolveEntityHandle(left, a) > 0);
    assert.equal(resolveEntityHandle(left, "017f22e2-79b0-7000-8000-000000000003"), 0);
    assert.equal(Object.is(readEntityWorldSnapshot(left)[0]!.translation[0], -0), false);
    destroyEntityWorld(left);
    destroyEntityWorld(left);
    assert.equal(left.closed, true);
    assert.equal(left.byteLength, 0);
    destroyEntityWorld(right);
});
test("M23 entity compiler rejects duplicates, missing parents, cycles, and mutable records", () => {
    assert.throws(() => compileEntityWorld(Object.freeze([entity(a), entity(a)]), 2), RangeError);
    assert.throws(() => compileEntityWorld(Object.freeze([entity(a, b)]), 1), RangeError);
    assert.throws(() => compileEntityWorld(Object.freeze([entity(a, b), entity(b, a)]), 2), RangeError);
    assert.throws(() => compileEntityWorld(Object.freeze([{ ...entity(a) }]), 1), RangeError);
});
test("M23 entity compiler owns a deterministic 100,000-entity flat world", () => {
    const descriptors = Object
        .freeze(Array.from({ length: 100000 }, (_, index) => entity(`017f22e2-79b0-7000-8000-${index.toString(16).padStart(12, "0")}`, null, index % 97)));
    const started = performance.now(), world = compileEntityWorld(descriptors, 100000), elapsed = performance.now() - started;
    const snapshot = readEntityWorldSnapshot(world);
    assert.equal(snapshot.length, 100000);
    assert.ok(elapsed < 5000);
    const first = snapshot[0]!.translation as number[];
    assert.throws(() => { first[0] = 99; }, TypeError);
    destroyEntityWorld(world);
    assert.throws(() => resolveEntityHandle(world, a), TypeError);
});
test("M23 entity compiler accepts depth 4096 and rejects 4097", () => {
    const chain = (count: number) => Object.freeze(Array.from({ length: count }, (_, index) => {
        const id = `017f22e2-79b0-7000-8001-${index.toString(16).padStart(12, "0")}`;
        const parent = index === 0 ? null : `017f22e2-79b0-7000-8001-${(index - 1).toString(16).padStart(12, "0")}`;
        return entity(id, parent);
    }));
    const accepted = compileEntityWorld(chain(4097), 4097);
    assert.equal(accepted.entityCount, 4097);
    assert.throws(() => compileEntityWorld(chain(4098), 4098), RangeError);
    destroyEntityWorld(accepted);
});
