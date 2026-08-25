import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createViewportThumbnailReadPlan, destroyRuntimePageLifecycle, installRuntimePageLifecycle } from "../src/app/runtime-safety.ts";
test("AX-APP-139 bounds and centers thumbnail read ownership", () => {
    assert.deepEqual(createViewportThumbnailReadPlan(1920, 1080, 512), { x: 704, y: 284, width: 512, height: 512, byteLength: 1048576 });
    assert.deepEqual(createViewportThumbnailReadPlan(1, 32768, 1), { x: 0, y: 16383, width: 1, height: 1, byteLength: 4 });
    assert.deepEqual(createViewportThumbnailReadPlan(320, 200, 512), { x: 0, y: 0, width: 320, height: 200, byteLength: 256000 });
    for (const values of [[0, 1, 1], [1, 32769, 1], [1, 1, 0], [1, 1, 1025], [1.5, 1, 1]])
        assert.throws(() => createViewportThumbnailReadPlan(values[0]!, values[1]!, values[2]!), RangeError);
});
test("AX-APP-140/141 preserve bfcache and clean terminal navigation exactly once", () => {
    const target = new EventTarget();
    let cleanups = 0;
    const owner = installRuntimePageLifecycle(target, () => { cleanups += 1; });
    const persisted = new Event("pagehide");
    Object.defineProperty(persisted, "persisted", { value: true });
    target.dispatchEvent(persisted);
    assert.deepEqual([owner.closed, cleanups], [false, 0]);
    target.dispatchEvent(new Event("pagehide"));
    target.dispatchEvent(new Event("pagehide"));
    assert.deepEqual([owner.closed, cleanups], [true, 1]);
    destroyRuntimePageLifecycle(owner);
    assert.equal(cleanups, 1);
});
test("AX-APP-141 explicit release is idempotent and never invokes cleanup", () => {
    const target = new EventTarget();
    let cleanups = 0;
    const owner = installRuntimePageLifecycle(target, () => { cleanups += 1; });
    destroyRuntimePageLifecycle(owner);
    destroyRuntimePageLifecycle(owner);
    target.dispatchEvent(new Event("pagehide"));
    assert.deepEqual([owner.closed, cleanups], [true, 0]);
    assert.throws(() => destroyRuntimePageLifecycle(Object.freeze({ closed: false })), TypeError);
});
test("runtime bootstrap uses bounded non-authoritative thumbnails and owned page lifecycle", async () => {
    const source = await readFile("src/app/main.ts", "utf8");
    assert.equal(source.includes("createViewportThumbnailReadPlan(engine.gl.drawingBufferWidth, engine.gl.drawingBufferHeight, 512)"), true);
    assert.match(source, /createViewportThumbnailReadPlan\(/u);
    assert.equal(source.includes("an optional preview cannot revoke committed scene publication"), true);
    assert.equal(source.includes("installRuntimePageLifecycle(globalThis"), true);
    assert.match(source, /installRuntimePageLifecycle\(globalThis/u);
});
