import assert from "node:assert/strict";
import test from "node:test";
import { compileRenderPipelineProfile,
generateRendererTexture, planRenderPipelineFrame, type RenderPipelineProfile } from "../src/render/render-pipeline-authority.ts";
const profile: RenderPipelineProfile = Object.freeze({ tier: "balanced", textureSize: 512, lodDistances: Object.freeze([10, 50]),
    hlodDistance: 100, occlusion: true, reflections: "probe", probeCount: 4, bloom: .5, toneMapping: "aces",
    frameBudgetMs: 16.67, memoryBudgetMb: 256, materialCount: 3, proceduralTextureCount: 2 });
test("AX-REN-012–014 compile and plan the renderer deterministically", () => {
    const authority = compileRenderPipelineProfile(profile), demand = Object.freeze({ frameMs: 20, memoryMb: 128, visibleObjects: 3, occludedObjects: 1,
        cameraDistances: Object.freeze([5, 25, 150]) }), a = planRenderPipelineFrame(authority, demand), b = planRenderPipelineFrame(authority, demand);
    assert.deepEqual(a, b);
    assert.deepEqual(a.lodLevels, [0, 1, 2]);
    assert.equal(a.hlodCount, 1);
    assert.equal(a.culledCount, 1);
    assert.equal(a.frameOverBudget, true);
    assert.equal(a.reflectionMode, "probe");
    assert.equal(generateRendererTexture(authority, 7).length, 262144);
});
