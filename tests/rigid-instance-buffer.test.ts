import assert from "node:assert/strict";
import test from "node:test";
import { attachRigidInstanceAttributes,
createRigidInstanceBuffer, destroyRigidInstanceBuffer, uploadRigidInstanceMatrices } from "../src/gpu/rigid-instance-buffer.ts";
class GL {
    readonly ARRAY_BUFFER = 1;
    readonly DYNAMIC_DRAW = 2;
    readonly FLOAT = 3;
    failCreate = false;
    failData = false;
    deleted = 0;
    readonly bindings: unknown[] = [];
    readonly data: unknown[][] = [];
    readonly pointers: unknown[][] = [];
    readonly divisors: unknown[][] = [];
    createBuffer() { return this.failCreate ? null : { buffer: 1 }; }
    bindBuffer(...args: unknown[]) { this.bindings.push(args); }
    bufferData(...args: unknown[]) {
        if (this.failData)
            throw new Error("data failure");
        this.data.push(args);
    }
    bufferSubData(...args: unknown[]) { this.data.push(args); }
    deleteBuffer() { this.deleted += 1; }
    bindVertexArray(...args: unknown[]) { this.bindings.push(args); }
    enableVertexAttribArray() { }
    vertexAttribPointer(...args: unknown[]) { this.pointers.push(args); }
    vertexAttribDivisor(...args: unknown[]) { this.divisors.push(args); }
}
const context = (value: GL) => value as unknown as WebGL2RenderingContext;
const identity = (count: number) => {
    const matrices = new Float32Array(count * 16);
    for (let instance = 0; instance < count; instance += 1) {
        const offset = instance * 16;
        matrices[offset] = matrices[offset + 5] = matrices[offset + 10] = matrices[offset + 15] = 1;
    }
    return matrices;
};
test("GPU-025/026 own exact boundary bytes and upload without a subarray", () => {
    for (const capacity of [1, 100000]) {
        const fake = new GL(), owner = createRigidInstanceBuffer(context(fake), capacity);
        assert.ok(Object.isFrozen(owner));
        assert.equal(owner.estimatedBytes, capacity * 64);
        assert.equal(uploadRigidInstanceMatrices(context(fake), owner, identity(capacity), capacity), capacity * 64);
        const upload = fake.data.at(-1)!;
        assert.equal(upload[3], 0);
        assert.equal(upload[4], capacity * 16);
        destroyRigidInstanceBuffer(context(fake), owner);
        destroyRigidInstanceBuffer(context(fake), owner);
        assert.equal(fake.deleted, 1);
    }
});
test("GPU-027 attaches four divided matrix columns and restores bindings", () => {
    const fake = new GL(), owner = createRigidInstanceBuffer(context(fake), 4);
    attachRigidInstanceAttributes(context(fake), owner, { vertexArray: {} } as never);
    assert.deepEqual(fake
        .pointers.map(value => value.slice(0, 6)), [[5, 4, 3, false, 64, 0], [6, 4, 3, false, 64, 16], [7, 4, 3, false, 64, 32], [8, 4, 3, false, 64, 48]]);
    assert.deepEqual(fake.divisors, [[5, 1], [6, 1], [7, 1], [8, 1]]);
    assert.deepEqual(fake.bindings.at(-2), [null]);
    assert.deepEqual(fake.bindings.at(-1), [1, null]);
    destroyRigidInstanceBuffer(context(fake), owner);
});
test("GPU-025/026 validate and clean failure before publication or upload", () => {
    const invalid = new GL();
    assert.throws(() => createRigidInstanceBuffer(context(invalid), 0), RangeError);
    invalid.failData = true;
    assert.throws(() => createRigidInstanceBuffer(context(invalid), 1));
    assert.equal(invalid.deleted, 1);
    const fake = new GL(), owner = createRigidInstanceBuffer(context(fake), 2), before = fake.data.length;
    const malformed = identity(2);
    malformed[3] = 1;
    assert.throws(() => uploadRigidInstanceMatrices(context(fake), owner, malformed, 2), RangeError);
    assert.equal(fake.data.length, before);
    assert.throws(() => attachRigidInstanceAttributes(context(fake), owner, { vertexArray: null } as never), TypeError);
    assert.throws(() => destroyRigidInstanceBuffer(context(fake), {} as never), TypeError);
    destroyRigidInstanceBuffer(context(fake), owner);
});
test("GPU-026 performs 10000 warm uploads without typed-array construction", () => {
    const fake = new GL(), owner = createRigidInstanceBuffer(context(fake), 4), matrices = identity(4);
    const original = globalThis.Float32Array;
    let constructions = 0;
    (globalThis as unknown as {
        Float32Array: Float32ArrayConstructor;
    }).Float32Array = new Proxy(original,
    { construct(target, argumentsList, newTarget) { constructions += 1; return Reflect.construct(target, argumentsList, newTarget); } });
    try {
        for (let iteration = 0; iteration < 10000; iteration += 1)
            uploadRigidInstanceMatrices(context(fake), owner, matrices, 4);
    }
    finally {
        (globalThis as unknown as {
            Float32Array: Float32ArrayConstructor;
        }).Float32Array = original;
    }
    assert.equal(constructions, 0);
    destroyRigidInstanceBuffer(context(fake), owner);
});
