import assert from "node:assert/strict";
import test from "node:test";
import { compileWorldRuntimeProjection, destroyWorldRuntimeProjection, replaceWorldRuntimeProjection } from "../src/world/world-runtime-projection.ts";
import type { WorldSceneDocument } from "../src/world/world-scene-document.ts";
const empty = (revision: number): WorldSceneDocument => Object.freeze({
    sceneId: "99999999-9999-4999-8999-999999999999", revision, entities: Object.freeze([]),
});
test("AX-WLD-043 adopts a complete candidate before releasing the current projection", () => {
    const current = compileWorldRuntimeProjection(empty(1));
    const replacement = replaceWorldRuntimeProjection(current, empty(2));
    assert.equal(current.closed, true);
    assert.equal(replacement.closed, false);
    assert.equal(replacement.sourceRevision, 2);
    destroyWorldRuntimeProjection(replacement);
});
test("AX-WLD-043 preserves the prior projection when candidate compilation fails", () => {
    const current = compileWorldRuntimeProjection(empty(1));
    assert.throws(() => replaceWorldRuntimeProjection(current, Object.freeze({ ...empty(2), entities: Object.freeze([
            Object.freeze({ enabled: true, components: Object.freeze([]) }),
        ]) }) as unknown as WorldSceneDocument));
    assert.equal(current.closed, false);
    assert.equal(current.sourceRevision, 1);
    destroyWorldRuntimeProjection(current);
});
