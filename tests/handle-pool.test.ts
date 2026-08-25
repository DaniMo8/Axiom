import test from "node:test";
import assert from "node:assert/strict";
import { acquireHandle, createHandlePool, isHandleAlive, releaseHandle } from "../src/core/handle-pool.ts";
test("HND-001 validates capacity and preallocates an empty pool", () => {
    assert.throws(() => createHandlePool(0), RangeError);
    assert.throws(() => createHandlePool(1.5), RangeError);
    assert.throws(() => createHandlePool(1048576), RangeError);
    const pool = createHandlePool(3);
    assert.equal(pool.capacity, 3);
    assert.equal(pool.liveCount, 0);
});
test("HND-002 acquires unique handles and reports exhaustion", () => {
    const pool = createHandlePool(2);
    const first = acquireHandle(pool);
    const second = acquireHandle(pool);
    assert.ok(first > 0 && second > 0 && first !== second);
    assert.equal(acquireHandle(pool), 0);
    assert.equal(pool.liveCount, 2);
    assert.equal(isHandleAlive(pool, first), true);
    assert.equal(isHandleAlive(pool, second), true);
});
test("HND-003 invalidates stale copies and safely reuses slots", () => {
    const pool = createHandlePool(1);
    const stale = acquireHandle(pool);
    assert.equal(releaseHandle(pool, stale), true);
    assert.equal(releaseHandle(pool, stale), false);
    assert.equal(isHandleAlive(pool, stale), false);
    const replacement = acquireHandle(pool);
    assert.notEqual(replacement, stale);
    assert.equal(isHandleAlive(pool, replacement), true);
    assert.equal(isHandleAlive(pool, stale), false);
});
test("HND-003 and HND-004 reject malformed and foreign handles", () => {
    const left = createHandlePool(2);
    const right = createHandlePool(1);
    acquireHandle(left);
    const leftSecond = acquireHandle(left);
    const rightFirst = acquireHandle(right);
    assert.equal(isHandleAlive(right, leftSecond), false);
    assert.equal(releaseHandle(right, leftSecond), false);
    assert.equal(isHandleAlive(left, rightFirst), true, "numeric handles are world-local by contract");
    for (const invalid of [0, -1, NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
        assert.equal(isHandleAlive(left, invalid), false);
        assert.equal(releaseHandle(left, invalid), false);
    }
});
test("HND pool remains consistent across non-LIFO release order", () => {
    const pool = createHandlePool(4);
    const handles = [acquireHandle(pool), acquireHandle(pool), acquireHandle(pool), acquireHandle(pool)];
    assert.equal(releaseHandle(pool, handles[1]), true);
    assert.equal(releaseHandle(pool, handles[3]), true);
    const a = acquireHandle(pool);
    const b = acquireHandle(pool);
    assert.ok(a !== b && isHandleAlive(pool, a) && isHandleAlive(pool, b));
    assert.equal(pool.liveCount, 4);
});
