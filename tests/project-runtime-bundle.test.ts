import assert from "node:assert/strict";
import test from "node:test";
import { validateProjectRuntimeBundle } from "../src/project/project-runtime-bundle.ts";
test("AX-PRJ-192 owns a sorted portable module/blob closure", () => {
    const value = validateProjectRuntimeBundle(Object.freeze({ format: "AXRUNTIMEBUNDLE1", projectId: "project",
        entryModuleId: "runtime/main.js", modules: Object.freeze([Object.freeze({ id: "runtime/main.js",
                source: "export function start(){return 'running'}" })]), blobs: Object.freeze([Object.freeze({
                id: "a".repeat(64), mime: "model/gltf-binary", bytes: new Uint8Array([1, 2, 3]) })]) }));
    assert.ok(Object.isFrozen(value)); assert.deepEqual(value.blobs[0]?.bytes, new Uint8Array([1, 2, 3]));
});
test("AX-PRJ-192 rejects missing entries and editor-only runtime imports", () => {
    const base = { format: "AXRUNTIMEBUNDLE1" as const, projectId: "project", entryModuleId: "runtime/main.js", blobs: Object.freeze([]) };
    assert.throws(() => validateProjectRuntimeBundle(Object.freeze({ ...base, modules: Object.freeze([
        Object.freeze({ id: "runtime/other.js", source: "export{}" })]) })), /entry/u);
    assert.throws(() => validateProjectRuntimeBundle(Object.freeze({ ...base, modules: Object.freeze([
        Object.freeze({ id: "runtime/main.js", source: "import 'src/app/main.js'" })]) })), /editor-bound/u);
});
