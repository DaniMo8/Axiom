import assert from "node:assert/strict";
import test from "node:test";
import { createCosmeticParticleRenderer, destroyCosmeticParticleRenderer, drawCosmeticParticleInstances } from "../src/gpu/cosmetic-particle-renderer.ts";
class GL {
    readonly VERTEX_SHADER = 1;
    readonly FRAGMENT_SHADER = 2;
    readonly COMPILE_STATUS = 3;
    readonly LINK_STATUS = 4;
    readonly ARRAY_BUFFER = 5;
    readonly DYNAMIC_DRAW = 6;
    readonly FLOAT = 7;
    readonly DEPTH_TEST = 8;
    readonly BLEND = 9;
    readonly SRC_ALPHA = 10;
    readonly ONE_MINUS_SRC_ALPHA = 11;
    readonly POINTS = 12;
    deletedShaders = 0;
    deletedPrograms = 0;
    deletedBuffers = 0;
    deletedArrays = 0;
    draws = 0;
    uploads = 0;
    missing = "";
    createShader() { return {}; }
    shaderSource() { }
    compileShader() { }
    getShaderParameter() { return true; }
    getShaderInfoLog() { return ""; }
    deleteShader() { this.deletedShaders += 1; }
    createProgram() { return {}; }
    attachShader() { }
    linkProgram() { }
    getProgramParameter() { return true; }
    getProgramInfoLog() { return ""; }
    getUniformLocation(_program: unknown, name: string) { return name === this.missing ? null : { name }; }
    createBuffer() { return {}; }
    createVertexArray() { return {}; }
    bindVertexArray() { }
    bindBuffer() { }
    bufferData() { }
    enableVertexAttribArray() { }
    vertexAttribPointer() { }
    deleteVertexArray() { this.deletedArrays += 1; }
    deleteBuffer() { this.deletedBuffers += 1; }
    deleteProgram() { this.deletedPrograms += 1; }
    useProgram() { }
    uniformMatrix4fv() { }
    uniform4fv() { }
    uniform3f() { }
    bufferSubData() { this.uploads += 1; }
    enable() { }
    depthMask() { }
    blendFunc() { }
    disable() { }
    drawArrays() { this.draws += 1; }
}
const context = (value: GL) => value as unknown as WebGL2RenderingContext;
test("AX-GPU-031–033 own, draw, skip zero, and destroy one point population", () => {
    const fake = new GL(), renderer = createCosmeticParticleRenderer(context(fake), 4), instances
    = new Float32Array(16), matrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), color = new Float32Array([.4, .7, 1, .5]);
    assert.equal(renderer.estimatedBytes, 64);
    drawCosmeticParticleInstances(context(fake), renderer, instances, 4, matrix, color);
    assert.equal(fake.draws, 1);
    assert.equal(fake.uploads, 1);
    drawCosmeticParticleInstances(context(fake), renderer, instances, 0, matrix, color);
    assert.equal(fake.draws, 1);
    destroyCosmeticParticleRenderer(context(fake), renderer);
    destroyCosmeticParticleRenderer(context(fake), renderer);
    assert.equal(fake.deletedArrays, 1);
    assert.equal(fake.deletedBuffers, 1);
    assert.equal(fake.deletedPrograms, 1);
});
test("AX-GPU-031 cleans partial allocation and AX-GPU-032 rejects before draw", () => {
    const failed = new GL();
    failed.missing = "color";
    assert.throws(() => createCosmeticParticleRenderer(context(failed), 4), /uniforms/u);
    assert.equal(failed.deletedPrograms, 1);
    const fake = new GL(), renderer = createCosmeticParticleRenderer(context(fake), 4), matrix = new Float32Array(16), color = new Float32Array([1, 1, 1, 2]);
    assert.throws(() => drawCosmeticParticleInstances(context(fake), renderer, new Float32Array(16), 4, matrix, color), /draw input/u);
    assert.equal(fake.draws, 0);
    destroyCosmeticParticleRenderer(context(fake), renderer);
});
