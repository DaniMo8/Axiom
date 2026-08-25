import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createReferenceGridScene } from "../src/scene/scene-graph.ts";
test("AX-SCN-003 creates only a bounded ground-level editor grid", () => {
    const scene = createReferenceGridScene(10, 1);
    assert.equal(scene.nodes.length, 1);
    assert.equal(scene.primitiveCount, 3);
    assert.equal(scene.animations.length, 0);
    assert.equal(scene.images.length, 0);
    assert.equal(scene.decodedImages.length, 0);
    for (const primitive of scene.meshes[0]!.primitives)
        for (let vertex = 1; vertex < primitive.vertices.length; vertex += 8)
            assert.ok(Math.abs(primitive.vertices[vertex]!) <= .0021);
    assert.throws(() => createReferenceGridScene(10, .3), RangeError);
});
test("new project presentation is neutral and desktop menus occupy separate columns", async () => {
    const [main, runtime, styles, todo] = await Promise.all([readFile("src/app/main.ts", "utf8"),
        readFile("src/app/scene-runtime.ts", "utf8"), readFile("styles.css", "utf8"), readFile("TODO.md", "utf8")]);
    assert.match(main, /const defaultScene = createReferenceGridScene\(\)/u);
    assert.match(main, /enabledControl\.checked = false/u);
    assert.equal(/const defaultScene = createEdgeCollapsedSceneLod/u.test(main), false);
    assert.match(main, /writeEnclosingWorldSphere[\s\S]+setSceneOrbitCamera\(replacement/u);
    assert.match(runtime, /event\.movementX \* 1\.5/u);
    assert.match(runtime, /Math\.min\(300, engine\.distance/u);
    assert.match(styles, /min-width:1025px[^}]+control-panel\{left:296px\}/u);
    assert.match(todo, /# Phase 1 — minimal functioning engine/u);
    assert.match(todo, /## 4\. Scene workspace/u);
});
