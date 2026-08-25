import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { buildProjectRuntimeClosure } from "../tools/build-project-runtime-closure.mjs";
import { validateProjectRuntimeBundle } from "../dist/src/project/project-runtime-bundle.js";
const projectId = "0198f040-1000-7000-8000-000000000001";
test("AX-TOOL-BLD-004 deterministically closes the graphical Summit entry and reachable GLB", async () => {
    const bytes = new Uint8Array(await readFile(new URL("../assets/workbench/summit_rush.glb", import.meta.url)));
    const blob = Object.freeze({ id: createHash("sha256").update(bytes).digest("hex"), mime: "model/gltf-binary", bytes });
    const first = await buildProjectRuntimeClosure(process.cwd(), projectId,
        "dist/src/project/summit-rush-standalone-entry.js", Object.freeze([blob]));
    const second = await buildProjectRuntimeClosure(process.cwd(), projectId,
        "dist/src/project/summit-rush-standalone-entry.js", Object.freeze([blob]));
    assert.deepEqual(first, second);
    const validated = validateProjectRuntimeBundle(first), ids = new Set(validated.modules.map(module => module.id));
    assert.ok(ids.has("axiom/dist/src/app/scene-runtime.js"));
    assert.ok(ids.has("axiom/dist/src/assets/glb-scene.js"));
    assert.ok(ids.has("axiom/dist/src/gameplay/summit-rush.js"));
    assert.equal(validated.blobs[0]?.bytes.byteLength, bytes.byteLength);
    for (const module of validated.modules)
        for (const match of module.source.matchAll(/(?:from\s*|import\s*\()(["'])(axiom\/[^"']+)\1/gu))
            assert.ok(ids.has(match[2]), `${module.id} misses ${match[2]}`);
    assert.equal(validated.modules.some(module => /(?:from\s*|import\s*\()(["'])\.\.?\//u.test(module.source)), false);
});
test("AX-TOOL-BLD-004 rejects missing entry modules", async () => {
    await assert.rejects(buildProjectRuntimeClosure(process.cwd(), projectId,
        "dist/src/project/missing-entry.js", Object.freeze([])), /missing/u);
});
