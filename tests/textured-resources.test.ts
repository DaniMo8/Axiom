import test from "node:test";
import assert from "node:assert/strict";
import { createSceneIndexedMesh, createSkinnedSceneIndexedMesh } from "../src/gpu/textured-resources.ts";
import { destroyIndexedMesh } from "../src/gpu/webgl-resources.ts";
class GL {
    readonly VERTEX_SHADER = 1;
    readonly FRAGMENT_SHADER = 2;
    readonly COMPILE_STATUS = 3;
    readonly LINK_STATUS = 4;
    readonly ARRAY_BUFFER = 5;
    readonly ELEMENT_ARRAY_BUFFER = 6;
    readonly STATIC_DRAW = 7;
    readonly FLOAT = 8;
    readonly UNSIGNED_INT = 9;
    readonly UNSIGNED_SHORT = 10;
    allocation = 0;
    failAt = 0;
    deletedBuffers = 0;
    deletedVaos = 0;
    deletedShaders = 0;
    deletedPrograms = 0;
    pointers: any[][] = [];
    private make() { this.allocation += 1; return this.allocation === this.failAt ? null : { id: this.allocation }; }
    createVertexArray() { return this.make(); }
    createBuffer() { return this.make(); }
    bindVertexArray() { }
    bindBuffer() { }
    bufferData() { }
    enableVertexAttribArray() { }
    vertexAttribPointer(...args: any[]) { this.pointers.push(args); }
    vertexAttribIPointer(...args: any[]) { this.pointers.push(args); }
    deleteBuffer() { this.deletedBuffers += 1; }
    deleteVertexArray() { this.deletedVaos += 1; }
    createShader() { return this.make(); }
    shaderSource() { }
    compileShader() { }
    getShaderParameter() { return true; }
    getShaderInfoLog() { return ""; }
    deleteShader() { this.deletedShaders += 1; }
    createProgram() { return this.make(); }
    attachShader() { }
    linkProgram() { }
    getProgramParameter() { return true; }
    getProgramInfoLog() { return ""; }
    deleteProgram() { this.deletedPrograms += 1; }
    getUniformLocation(_p: unknown, name: string) { return { name }; }
}
const gl = (fake: GL) => fake as unknown as WebGL2RenderingContext;
test("GPU-012 preserves 16- and 32-bit index ownership", () => {
    for (const indices of [new Uint16Array([0, 0, 0]), new Uint32Array([0, 0, 0])]) {
        const fake = new GL(), mesh = createSceneIndexedMesh(gl(fake), new Float32Array([0, 0, 0, 0, 0, 1, 0, 0]), indices);
        assert.equal(mesh.indexType, indices instanceof Uint32Array ? fake.UNSIGNED_INT : fake.UNSIGNED_SHORT);
        assert.equal(mesh.estimatedBytes, 32 + indices.byteLength);
    }
});
test("GPU-012 validates before allocation and cleans partial ownership", () => {
    const fake = new GL();
    assert.throws(() => createSceneIndexedMesh(gl(fake), new Float32Array(8), new Uint32Array([1, 1, 1])), RangeError);
    assert.equal(fake.allocation, 0);
    fake.failAt = 3;
    assert.throws(() => createSceneIndexedMesh(gl(fake), new Float32Array([0, 0, 0, 0, 0, 1, 0, 0]), new Uint32Array([0, 0, 0])));
    assert.equal(fake.deletedBuffers, 1);
    assert.equal(fake.deletedVaos, 1);
});
test("GPU-022 owns validated joint and weight buffers", () => {
    const fake = new GL(), mesh = createSkinnedSceneIndexedMesh(gl(fake),
    new Float32Array([0, 0, 0, 0, 0, 1, 0, 0]), new Uint16Array([0, 0, 0]), new Uint16Array([0, 0, 0, 0]), new Float32Array([1, 0, 0, 0]));
    assert.equal(mesh.estimatedBytes, 32 + 6 + 8 + 16);
    assert.equal(fake.allocation, 5);
    destroyIndexedMesh(gl(fake), mesh);
    destroyIndexedMesh(gl(fake), mesh);
    assert.equal(fake.deletedBuffers, 4);
    assert.equal(fake.deletedVaos, 1);
    assert.throws(() => createSkinnedSceneIndexedMesh(gl(new GL()),
    new Float32Array(8), new Uint16Array([0, 0, 0]), new Uint16Array([96, 0, 0, 0]), new Float32Array([1, 0, 0, 0])), RangeError);
    const failed = new GL();
    failed.failAt = 5;
    assert.throws(() => createSkinnedSceneIndexedMesh(gl(failed), new Float32Array([0, 0, 0, 0, 0, 1, 0, 0]), new Uint16Array([0,
        0, 0]), new Uint16Array(4), new Float32Array([1, 0, 0, 0])));
    assert.equal(failed.deletedBuffers, 3);
    assert.equal(failed.deletedVaos, 1);
});
