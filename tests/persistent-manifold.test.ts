import assert from "node:assert/strict";
import test from "node:test";
import { allocatePhysicsManifold, clearPhysicsManifold, createPhysicsManifoldPool, destroyPhysicsManifoldPool, readPhysicsManifoldSnapshot,
releasePhysicsManifold, setPhysicsManifoldImpulse, updatePhysicsManifold as updateRaw } from "../src/physics/persistent-manifold.ts";
const updateOutput = new Uint32Array(3), updatePhysicsManifold
= (pool: Parameters<typeof updateRaw>[0], handle: number, values: Float64Array, count: number, material: number, shape: number) =>
{ updateRaw(pool, handle, values, count, material, shape, updateOutput); return { pointCount: updateOutput[0], warmCount: updateOutput[1] }; };
const id = (v: number) => v.toString(16)
    .padStart(32, "0"), candidate = (feature: number, x: number, y: number, separation = -.1) => Object.freeze({ feature, x, y, z: 0, separation });
const packed = (values: readonly ReturnType<typeof candidate>[]) => Float64Array.from(values.flatMap(v => [v.feature, v.x, v.y, v.z, v.separation]));
test("AX-PHY-020–023 select depth/spread and retain exact warm impulses", () => {
    const pool = createPhysicsManifoldPool(4), handle = allocatePhysicsManifold(pool,
    id(1)), values = Object.freeze([candidate(9, 0, 0, -.5), candidate(2, 10, 0), candidate(7, 0, 10), candidate(4, 10, 10), candidate(6, 5, 5)]);
    assert.equal(updatePhysicsManifold(pool, handle, packed(values), values.length, 1, 1).pointCount, 4);
    const first = readPhysicsManifoldSnapshot(pool, handle);
    assert.ok(first.points.some(p => p.feature === 9));
    for (let rank = 0; rank < 4; rank += 1)
        setPhysicsManifoldImpulse(pool, handle, rank, rank + 1, .5, -.5);
    const receipt = updatePhysicsManifold(pool, handle, packed([...values].reverse()), values.length, 1, 1);
    assert.equal(receipt.warmCount, 4);
    assert.deepEqual(readPhysicsManifoldSnapshot(pool, handle).points.map(p => p.normalImpulse), [1, 2, 3, 4]);
    assert.equal(updatePhysicsManifold(pool, handle, packed(values), values.length, 2, 1).warmCount, 0);
});
test("AX-PHY-024–027 clear, release, stale rejection, ledgers and teardown", () => {
    const pool = createPhysicsManifoldPool(1), base = pool.byteLength, handle = allocatePhysicsManifold(pool, id(2));
    assert.equal(pool.byteLength, base + 64);
    updatePhysicsManifold(pool, handle, packed([candidate(1, 0, 0)]), 1, 1, 1);
    clearPhysicsManifold(pool, handle);
    assert.equal(readPhysicsManifoldSnapshot(pool, handle).points.length, 0);
    releasePhysicsManifold(pool, handle);
    assert.equal(pool.byteLength, base);
    assert.throws(() => readPhysicsManifoldSnapshot(pool, handle), /stale/u);
    destroyPhysicsManifoldPool(pool);
    destroyPhysicsManifoldPool(pool);
    assert.equal(pool.closed, true);
});
test("AX-PHY-022/023 reject duplicates and invalid impulses without mutation", () => {
    const pool = createPhysicsManifoldPool(1), handle = allocatePhysicsManifold(pool, id(3)), values = Object.freeze([candidate(1, 0, 0)]);
    updatePhysicsManifold(pool, handle, packed(values), values.length, 1, 1);
    const before = readPhysicsManifoldSnapshot(pool, handle);
    assert.throws(() => updatePhysicsManifold(pool, handle, packed([candidate(1, 0, 0), candidate(1, 1, 0)]), 2, 1, 1), /duplicate/u);
    assert.throws(() => setPhysicsManifoldImpulse(pool, handle, 0, -1, 0, 0), /impulse/u);
    assert.deepEqual(readPhysicsManifoldSnapshot(pool, handle), before);
});
function reference(values: readonly ReturnType<typeof candidate>[]) {
    const remaining = [...values].sort((a, b) => a.separation - b.separation || a.feature - b.feature), selected = [remaining.shift()!];
    while (selected.length < 4 && remaining.length > 0) {
        let best = 0, distance = -1;
        for (let index = 0; index < remaining.length; index += 1) {
            let minimum = Infinity;
            for (const old of selected) {
                const dx = remaining[index]!.x - old.x, dy = remaining[index]!.y - old.y;
                minimum = Math.min(minimum, dx * dx + dy * dy);
            }
            if (minimum > distance || (minimum === distance && remaining[index]!.feature < remaining[best]!.feature)) {
                best = index;
                distance = minimum;
            }
        }
        selected.push(remaining.splice(best, 1)[0]!);
    }
    return selected.sort((a, b) => a.feature - b.feature).map(value => value.feature);
}
test("AX-PHY-022 matches the randomized reference selector under complete reorder", () => {
    const pool = createPhysicsManifoldPool(1), handle = allocatePhysicsManifold(pool, id(10));
    let random = 0x27f00d;
    for (let set = 0; set < 10000; set += 1) {
        const count = 1 + (set % 16), values = [];
        for (let rank = 0; rank < count; rank += 1) {
            random = Math.imul(random ^ set ^ rank, 16777619) >>> 0;
            values.push(candidate(rank, (random & 255) / 17, ((random >>> 8) & 255) / 19, -((random >>> 16) & 255) / 1000));
        }
        const frozen = Object.freeze(values), expected = reference(frozen);
        updatePhysicsManifold(pool, handle, packed(frozen), frozen.length, 1, 1);
        assert.deepEqual(readPhysicsManifoldSnapshot(pool, handle).points.map(point => point.feature), expected);
        updatePhysicsManifold(pool, handle, packed([...values].reverse()), values.length, 1, 1);
        assert.deepEqual(readPhysicsManifoldSnapshot(pool, handle).points.map(point => point.feature), expected);
    }
});
test("AX-PHY-020 stays below 32 MiB at maximum capacity and hot updates construct no typed arrays", () => {
    const pool = createPhysicsManifoldPool(16384);
    assert.ok(pool.byteLength < 32 * 1024 * 1024);
    const handle = allocatePhysicsManifold(pool, id(11)), values = Object.freeze([candidate(1, 0, 0), candidate(2, 1, 0)]), packedValues
    = packed(values), names = ["Uint8Array", "Uint32Array", "Float64Array"] as const, originals = names.map(name => [name, globalThis[name]] as const);
    let constructions = 0;
    for (const [name, original] of originals)
        Object.defineProperty(globalThis, name, { configurable: true, writable: true, value:
        new Proxy(original, { construct(target, args, newTarget) { constructions += 1; return Reflect.construct(target, args, newTarget); } }) });
    try {
        for (let tick = 0; tick < 10000; tick += 1) {
            updatePhysicsManifold(pool, handle, packedValues, values.length, 1, 1);
            setPhysicsManifoldImpulse(pool, handle, 0, 1, .5, -.5);
        }
    }
    finally {
        for (const [name, original] of originals)
            Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
});
