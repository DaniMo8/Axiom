import test from "node:test";
import assert from "node:assert/strict";
import { detectRendererCapabilities, selectInitialQualityTier } from "../src/platform/renderer-capabilities.ts";
class CapabilityGL {
    readonly MAX_TEXTURE_SIZE = 1;
    readonly MAX_RENDERBUFFER_SIZE = 2;
    readonly MAX_VERTEX_UNIFORM_VECTORS = 3;
    readonly MAX_FRAGMENT_UNIFORM_VECTORS = 4;
    readonly MAX_COMBINED_TEXTURE_IMAGE_UNITS = 5;
    readonly MAX_VERTEX_ATTRIBS = 6;
    readonly MAX_VARYING_VECTORS = 7;
    readonly MAX_COLOR_ATTACHMENTS = 8;
    readonly MAX_DRAW_BUFFERS = 9;
    readonly MAX_SAMPLES = 10;
    readonly MAX_3D_TEXTURE_SIZE = 11;
    readonly MAX_ARRAY_TEXTURE_LAYERS = 12;
    values = [8192, 8192, 256, 224, 32, 16, 15, 8, 8, 4, 2048, 256];
    extensions = new Set<string>();
    getParameter(p: number) { return this.values[p - 1]; }
    getExtension(name: string) { return this.extensions.has(name) ? {} : null; }
}
const gl = (v: CapabilityGL) => v as unknown as WebGL2RenderingContext;
test("PLT-003 captures limits and extension presence without retaining objects", () => {
    const fake = new CapabilityGL();
    fake.extensions.add("WEBGL_multi_draw");
    fake.extensions.add("EXT_color_buffer_float");
    const caps = detectRendererCapabilities(gl(fake));
    assert.equal(caps.multiDraw, true);
    assert.equal(caps.timerQuery, false);
    assert.equal(caps.floatColorBuffer, true);
    assert.equal(caps.maxCombinedTextureUnits, 32);
    assert.equal(caps.maxSamples, 4);
    assert.ok(Object.isFrozen(caps));
});
test("PLT-003 rejects malformed host limits",
() => { const fake = new CapabilityGL(); fake.values[0] = 0; assert.throws(() => detectRendererCapabilities(gl(fake)), RangeError); });
test("REN-006 selects exact tier thresholds", () => {
    const base = { maxTextureSize: 8192, maxRenderbufferSize:
    8192, maxVertexUniformVectors: 256, maxFragmentUniformVectors: 224, maxCombinedTextureUnits: 32, maxVertexAttributes: 16, maxVaryingVectors: 15,
        maxColorAttachments: 8, maxDrawBuffers: 8, maxSamples: 4, max3dTextureSize: 2048, maxArrayTextureLayers: 256, timerQuery: false,
        parallelShaderCompile:
        false, multiDraw: false, anisotropicFiltering: false, floatColorBuffer: false, floatLinearFiltering: false, floatBlending: false };
    assert.equal(selectInitialQualityTier(base), 2);
    assert.equal(selectInitialQualityTier({ ...base, maxTextureSize: 4096 }), 1);
    assert.equal(selectInitialQualityTier({
        ...base, maxVertexUniformVectors: 255
    }), 0);
    assert.throws(() => selectInitialQualityTier({ ...base, maxTextureSize: 0 }), RangeError);
});
