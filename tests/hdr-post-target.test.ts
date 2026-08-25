import assert from "node:assert/strict";
import test from "node:test";
import { bindHdrPostTarget, createHdrPostTarget, destroyHdrPostTarget, resolveHdrPostTarget } from "../src/gpu/hdr-post-target.ts";
class GL {
    readonly TEXTURE_2D = 1;
    readonly RGBA16F = 2;
    readonly TEXTURE_MIN_FILTER = 3;
    readonly TEXTURE_MAG_FILTER = 4;
    readonly LINEAR = 5;
    readonly TEXTURE_WRAP_S = 6;
    readonly TEXTURE_WRAP_T = 7;
    readonly CLAMP_TO_EDGE = 8;
    readonly RENDERBUFFER = 9;
    readonly DEPTH_COMPONENT24 = 10;
    readonly FRAMEBUFFER = 11;
    readonly COLOR_ATTACHMENT0 = 12;
    readonly DEPTH_ATTACHMENT = 13;
    readonly FRAMEBUFFER_COMPLETE = 14;
    readonly VERTEX_SHADER = 15;
    readonly FRAGMENT_SHADER = 16;
    readonly COMPILE_STATUS = 17;
    readonly LINK_STATUS = 18;
    readonly DEPTH_TEST = 19;
    readonly COLOR_BUFFER_BIT = 1;
    readonly DEPTH_BUFFER_BIT = 2;
    readonly BLEND = 20;
    readonly TEXTURE0 = 21;
    readonly TRIANGLES = 22;
    draws = 0;
    deletes = 0;
    createTexture() { return {}; }
    createRenderbuffer() { return {}; }
    createFramebuffer() { return {}; }
    createVertexArray() { return {}; }
    bindTexture() { }
    texStorage2D() { }
    texParameteri() { }
    bindRenderbuffer() { }
    renderbufferStorage() { }
    bindFramebuffer() { }
    framebufferTexture2D() { }
    framebufferRenderbuffer() { }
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
    deleteShader() { this.deletes += 1; }
    deleteProgram() { this.deletes += 1; }
    deleteVertexArray() { this.deletes += 1; }
    deleteFramebuffer() { this.deletes += 1; }
    deleteRenderbuffer() { this.deletes += 1; }
    deleteTexture() { this.deletes += 1; }
    viewport() { }
    enable() { }
    disable() { }
    clearColor() { }
    clear() { }
    useProgram() { }
    bindVertexArray() { }
    activeTexture() { }
    uniform1i() { }
    uniform1f() { }
    drawArrays() { this.draws += 1; }
}
const gl = (value: GL) => value as unknown as WebGL2RenderingContext;
test("AX-GPU-035–038 own, bind, resolve and destroy HDR post state", () => {
    const fake = new GL(), target = createHdrPostTarget(gl(fake), 64, 32);
    assert.equal(target.estimatedBytes, 22528);
    bindHdrPostTarget(gl(fake), target, new Float32Array([0, 0, 0, 1]));
    resolveHdrPostTarget(gl(fake), target, 1.5);
    assert.equal(fake.draws, 1);
    destroyHdrPostTarget(gl(fake), target);
    destroyHdrPostTarget(gl(fake), target);
    assert.equal(target.closed, true);
    assert.equal(fake.deletes, 7);
    assert.throws(() => bindHdrPostTarget(gl(fake), target, new Float32Array([0, 0, 0, 1])), TypeError);
});
test("AX-GPU-035/037 reject dimensions and exposure atomically", () => {
    const fake = new GL();
    assert.throws(() => createHdrPostTarget(gl(fake), 0, 1), RangeError);
    const target = createHdrPostTarget(gl(fake), 1, 1);
    assert.throws(() => resolveHdrPostTarget(gl(fake), target, 0), RangeError);
    assert.equal(fake.draws, 0);
});
