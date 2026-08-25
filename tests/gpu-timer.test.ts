import test from "node:test";
import assert from "node:assert/strict";
import { beginGpuTimer, createGpuTimerPool, destroyGpuTimerPool, endGpuTimer, resolveGpuTimer } from "../src/diagnostics/gpu-timer.ts";
function mockGl(options: {
    unsupported?: boolean;
    failAt?: number;
} = {}) {
    let created = 0;
    const deleted: object[] = [], begun: object[] = [], ended: number[] = [];
    const available = new Map<object, boolean>(), results = new Map<object, number>();
    let disjoint = false;
    const extension = { TIME_ELAPSED_EXT: 88, GPU_DISJOINT_EXT: 89 };
    const gl = {
        QUERY_RESULT_AVAILABLE: 1, QUERY_RESULT: 2,
        getExtension: () => options.unsupported === true ? null : extension,
        createQuery: () => { const index = created++; return index === options.failAt ? null : { index }; },
        deleteQuery: (query: object) => deleted.push(query),
        beginQuery: (_target: number, query: object) => begun.push(query),
        endQuery: (target: number) => ended.push(target),
        getParameter: () => disjoint,
        getQueryParameter: (query: object, property: number) => property === 1 ? (available.get(query) ?? false) : results.get(query),
    } as unknown as WebGL2RenderingContext;
    return { gl, deleted, begun, ended, available, results, setDisjoint: (value: boolean) => { disjoint = value; } };
}
test("GPU-017 validates, degrades when unsupported, and cleans partial allocation", () => {
    assert.throws(() => createGpuTimerPool(mockGl().gl, 1), RangeError);
    assert.equal(createGpuTimerPool(mockGl({ unsupported: true }).gl, 2), null);
    const failed = mockGl({ failAt: 2 });
    assert.throws(() => createGpuTimerPool(failed.gl, 4), /allocation/);
    assert.equal(failed.deleted.length, 2);
});
test("GPU-018 through GPU-020 form a bounded asynchronous ring", () => {
    const mock = mockGl(), pool = createGpuTimerPool(mock.gl, 2)!;
    assert.equal(beginGpuTimer(mock.gl, pool), true);
    assert.equal(beginGpuTimer(mock.gl, pool), false);
    assert.equal(endGpuTimer(mock.gl, pool), true);
    assert.equal(endGpuTimer(mock.gl, pool), false);
    assert.ok(Number.isNaN(resolveGpuTimer(mock.gl, pool)));
    const first = pool.queries[0]!;
    mock.available.set(first, true);
    mock.results.set(first, 2500000);
    assert.equal(resolveGpuTimer(mock.gl, pool), 2.5);
    assert.equal(beginGpuTimer(mock.gl, pool), true);
    assert.equal(endGpuTimer(mock.gl, pool), true);
});
test("GPU-020 discards disjoint pending results without reading them", () => {
    const mock = mockGl(), pool = createGpuTimerPool(mock.gl, 2)!;
    beginGpuTimer(mock.gl, pool);
    endGpuTimer(mock.gl, pool);
    mock.setDisjoint(true);
    assert.ok(Number.isNaN(resolveGpuTimer(mock.gl, pool)));
    assert.deepEqual(Array.from(pool.states), [0, 0]);
});
test("GPU-021 ends active work and destroys every query exactly once", () => {
    const mock = mockGl(), pool = createGpuTimerPool(mock.gl, 3)!;
    beginGpuTimer(mock.gl, pool);
    destroyGpuTimerPool(mock.gl, pool);
    destroyGpuTimerPool(mock.gl, pool);
    assert.equal(mock.ended.length, 1);
    assert.equal(mock.deleted.length, 3);
    assert.equal(beginGpuTimer(mock.gl, pool), false);
    assert.ok(Number.isNaN(resolveGpuTimer(mock.gl, pool)));
});
