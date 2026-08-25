import assert from "node:assert/strict";
import test from "node:test";
import { beginDirectionalShadowPass, createDirectionalShadowTarget, destroyDirectionalShadowTarget,
drawDirectionalShadowCaster, endDirectionalShadowPass, writeDirectionalShadowMatrix } from "../src/gpu/directional-shadow.ts";
class GL {
    readonly TEXTURE_2D = 1;
    readonly DEPTH_COMPONENT24 = 2;
    readonly TEXTURE_MIN_FILTER = 3;
    readonly TEXTURE_MAG_FILTER = 4;
    readonly LINEAR = 5;
    readonly TEXTURE_WRAP_S = 6;
    readonly TEXTURE_WRAP_T = 7;
    readonly CLAMP_TO_EDGE = 8;
    readonly TEXTURE_COMPARE_MODE = 9;
    readonly COMPARE_REF_TO_TEXTURE = 10;
    readonly TEXTURE_COMPARE_FUNC = 11;
    readonly LEQUAL = 12;
    readonly FRAMEBUFFER = 13;
    readonly DEPTH_ATTACHMENT = 14;
    readonly NONE = 15;
    readonly FRAMEBUFFER_COMPLETE = 16;
    readonly VERTEX_SHADER = 17;
    readonly FRAGMENT_SHADER = 18;
    readonly COMPILE_STATUS = 19;
    readonly LINK_STATUS = 20;
    readonly DEPTH_BUFFER_BIT = 1;
    readonly DEPTH_TEST = 21;
    readonly CULL_FACE = 22;
    readonly FRONT = 23;
    readonly BACK = 24;
    readonly POLYGON_OFFSET_FILL = 25;
    readonly TRIANGLES = 26;
    draws = 0;
    deletes = 0;
    createTexture() { return {}; }
    createFramebuffer() { return {}; }
    bindTexture() { }
    texStorage2D() { }
    texParameteri() { }
    bindFramebuffer() { }
    framebufferTexture2D() { }
    drawBuffers() { }
    readBuffer() { }
    checkFramebufferStatus() { return this.FRAMEBUFFER_COMPLETE; }
    createShader() { return {}; }
    shaderSource() { }
    compileShader() { }
    getShaderParameter() { return true; }
    getShaderInfoLog() { return ""; }
    createProgram() { return {}; }
    attachShader() { }
    linkProgram() { }
    getProgramParameter() { return true; }
    getProgramInfoLog() { return ""; }
    getUniformLocation(_program: unknown, name: string) { return { name }; }
    deleteShader() { }
    deleteProgram() { this.deletes += 1; }
    deleteFramebuffer() { this.deletes += 1; }
    deleteTexture() { this.deletes += 1; }
    viewport() { }
    clear() { }
    enable() { }
    disable() { }
    cullFace() { }
    polygonOffset() { }
    useProgram() { }
    uniformMatrix4fv() { }
    uniform1i() { }
    bindVertexArray() { }
    drawElements() { this.draws += 1; }
}
const gl = (value: GL) => value as unknown as WebGL2RenderingContext;
test("AX-GPU-039/041–044 own and submit a shadow depth caster", () => {
    const fake = new GL(), target = createDirectionalShadowTarget(gl(fake), 512), matrix = new Float32Array(16);
    writeDirectionalShadowMatrix(new Float32Array([.4, -1, .35]), new Float32Array([0, 1, 0]), 20, 512, matrix);
    beginDirectionalShadowPass(gl(fake), target, matrix);
    drawDirectionalShadowCaster(gl(fake), target, { vertexArray: {}, indexCount: 3, indexType: 1,
        estimatedBytes: 1 } as never, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), 0, null);
    endDirectionalShadowPass(gl(fake));
    assert.equal(fake.draws, 1);
    assert.equal(target.estimatedBytes, 786432);
    destroyDirectionalShadowTarget(gl(fake), target);
    destroyDirectionalShadowTarget(gl(fake), target);
    assert.equal(fake.deletes, 3);
    assert.throws(() => beginDirectionalShadowPass(gl(fake), target, matrix), TypeError);
});
test("AX-GPU-040 is deterministic, finite, and texel stable", () => {
    const direction = new Float32Array([.4, -1, .35]), center = new Float32Array([10, 2, -3]), first = new Float32Array(16), second = new Float32Array(16);
    assert.equal(writeDirectionalShadowMatrix(direction, center, 32, 1024, first), 16);
    writeDirectionalShadowMatrix(direction, center, 32, 1024, second);
    assert.deepEqual([...first], [...second]);
    assert.ok(first.every(Number.isFinite));
    const shifted = new Float32Array([center[0] + .001, center[1], center[2]]);
    writeDirectionalShadowMatrix(direction, shifted, 32, 1024, second);
    assert.ok(Math.abs(first[12]! - second[12]!) <= 2 / 1024);
});
test("AX-GPU-039–042 reject hostile inputs atomically", () => {
    const fake = new GL();
    assert.throws(() => createDirectionalShadowTarget(gl(fake), 300), RangeError);
    const output = new Float32Array(16).fill(7);
    assert.throws(() => writeDirectionalShadowMatrix(new Float32Array(3), new Float32Array(3), 20, 512, output), RangeError);
    assert.deepEqual([...output], new Array(16).fill(7));
});
