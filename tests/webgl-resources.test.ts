import test from "node:test";
import assert from "node:assert/strict";
import { compileShader, destroyIndexedMesh, linkProgram } from "../src/gpu/webgl-resources.ts";
class FakeGL {
    readonly VERTEX_SHADER = 1;
    readonly FRAGMENT_SHADER = 2;
    readonly COMPILE_STATUS = 3;
    readonly LINK_STATUS = 4;
    readonly ARRAY_BUFFER = 5;
    readonly ELEMENT_ARRAY_BUFFER = 6;
    readonly STATIC_DRAW = 7;
    readonly FLOAT = 8;
    compileSucceeds = true;
    linkSucceeds = true;
    allocationFailsAt = 0;
    allocationCount = 0;
    deletedShaders = 0;
    deletedPrograms = 0;
    deletedBuffers = 0;
    deletedVertexArrays = 0;
    uploads = 0;
    createShader(_type: number) { return this.allocate("shader"); }
    shaderSource(_shader: object, _source: string) { }
    compileShader(_shader: object) { }
    getShaderParameter(_shader: object, _parameter: number) { return this.compileSucceeds; }
    getShaderInfoLog(_shader: object) { return "synthetic compile failure"; }
    deleteShader(_shader: object) { this.deletedShaders += 1; }
    createProgram() { return this.allocate("program"); }
    attachShader(_program: object, _shader: object) { }
    linkProgram(_program: object) { }
    getProgramParameter(_program: object, _parameter: number) { return this.linkSucceeds; }
    getProgramInfoLog(_program: object) { return "synthetic link failure"; }
    deleteProgram(_program: object) { this.deletedPrograms += 1; }
    createVertexArray() { return this.allocate("vao"); }
    createBuffer() { return this.allocate("buffer"); }
    bindVertexArray(_value: object | null) { }
    bindBuffer(_target: number, _value: object | null) { }
    bufferData(_target: number, _data: ArrayBufferView, _usage: number) { this.uploads += 1; }
    enableVertexAttribArray(_index: number) { }
    vertexAttribPointer(_index: number, _size: number, _type: number, _normalized: boolean, _stride: number, _offset: number) { }
    deleteBuffer(_buffer: object) { this.deletedBuffers += 1; }
    deleteVertexArray(_vao: object) { this.deletedVertexArrays += 1; }
    getUniformLocation(_program: object, name: string) { return name.includes("missing") ? null : { name }; }
    private allocate(kind:
    string) { this.allocationCount += 1; return this.allocationFailsAt === this.allocationCount ? null : { kind, id: this.allocationCount }; }
}
const asGL = (fake: FakeGL) => fake as unknown as WebGL2RenderingContext;
test("GPU-001 compiles or cleans a failed shader", () => {
    const fake = new FakeGL();
    assert.ok(compileShader(asGL(fake), fake.VERTEX_SHADER, "void main(){}"));
    fake.compileSucceeds = false;
    assert.throws(() => compileShader(asGL(fake), fake.FRAGMENT_SHADER, "bad"), /synthetic compile failure/);
    assert.equal(fake.deletedShaders, 1);
    assert.throws(() => compileShader(asGL(fake), 999, "bad"), RangeError);
});
test("GPU-002 links or cleans a failed program", () => {
    const fake = new FakeGL();
    assert.ok(linkProgram(asGL(fake), {} as WebGLShader, {} as WebGLShader));
    fake.linkSucceeds = false;
    assert.throws(() => linkProgram(asGL(fake), {} as WebGLShader, {} as WebGLShader), /synthetic link failure/);
    assert.equal(fake.deletedPrograms, 1);
});
test("GPU-004 destroys every optional mesh allocation idempotently", () => {
    const fake = new FakeGL();
    const mesh = { vertexArray: {} as WebGLVertexArrayObject, vertexBuffer: {} as WebGLBuffer,
        indexBuffer: {} as WebGLBuffer, jointBuffer: {} as WebGLBuffer, weightBuffer: {} as WebGLBuffer, indexCount: 3, estimatedBytes: 64 };
    destroyIndexedMesh(asGL(fake), mesh);
    destroyIndexedMesh(asGL(fake), mesh);
    assert.equal(fake.deletedBuffers, 4);
    assert.equal(fake.deletedVertexArrays, 1);
});
