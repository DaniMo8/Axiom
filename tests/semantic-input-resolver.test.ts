import test from "node:test";
import assert from "node:assert/strict";
import { captureSemanticPhysical, createSemanticInputResolver,
destroySemanticInputResolver, readSemanticInputSnapshot, releaseAllSemanticPhysical, remapSemanticBinding, setSemanticContext,
writeSemanticInputSnapshot, type SemanticActionDefinition, type SemanticBindingDefinition } from "../src/input/semantic-input-resolver.ts";
const jump = "1".repeat(32), move = "2".repeat(32);
const actions = Object.freeze([Object.freeze({ id: jump, kind: "boolean" as const }), Object.freeze({ id: move, kind: "vec2" as const })]);
const bindings = Object.freeze([Object.freeze({ actionId: jump, component: 0, physical: "Key:Space", scale: 1, contextRank: 0 }),
    Object.freeze({ actionId: jump, component: 0, physical: "Key:Enter", scale: 1, contextRank: 2 }),
    Object.freeze({ actionId: move, component: 0, physical: "Pad:0:Axis:0", scale: 1, contextRank: 0 }),
    Object.freeze({ actionId: move, component: 1, physical: "Pad:0:Axis:1", scale: -1, contextRank: 0 })]);
test("AX-INP-005–012 resolve contexts, edges, axes, release, remap, and lifecycle", () => {
    const owner = createSemanticInputResolver(actions, bindings), values = new Float32Array(3), pressed = new Uint8Array(3), released = new Uint8Array(3);
    captureSemanticPhysical(owner, "Key:Space", 1);
    captureSemanticPhysical(owner, "Pad:0:Axis:0", .25);
    captureSemanticPhysical(owner, "Pad:0:Axis:1", .5);
    writeSemanticInputSnapshot(owner, 0, values, pressed, released);
    assert.deepEqual([...values], [1, .25, -.5]);
    assert.deepEqual([...pressed], [1, 0, 0]);
    setSemanticContext(owner, 2, true);
    captureSemanticPhysical(owner, "Key:Enter", 0);
    writeSemanticInputSnapshot(owner, 1, values, pressed, released);
    assert.equal(values[0], 0);
    assert.equal(released[0], 1);
    setSemanticContext(owner, 2, false);
    writeSemanticInputSnapshot(owner, 2, values, pressed, released);
    assert.equal(pressed[0], 1);
    remapSemanticBinding(owner, 0, "Key:KeyJ", 1, 0);
    assert.equal(captureSemanticPhysical(owner, "Key:Space", 1), false);
    captureSemanticPhysical(owner, "Key:KeyJ", 1);
    releaseAllSemanticPhysical(owner);
    writeSemanticInputSnapshot(owner, 3, values, pressed, released);
    assert.deepEqual([...values], [0, 0, 0]);
    const snapshot = readSemanticInputSnapshot(owner);
    assert.equal(snapshot.remapGeneration, 1);
    assert.equal(snapshot.releaseGeneration, 1);
    destroySemanticInputResolver(owner);
    destroySemanticInputResolver(owner);
    assert.equal(owner.byteLength, 0);
});
test("AX-INP-005/008 reject malformed definitions and conflicts before publication", () => {
    const duplicate = Object.freeze([
        bindings[0]!, Object.freeze({ actionId: move, component: 0, physical: "Key:Space", scale: 1, contextRank: 0 })
    ]);
    assert.throws(() => createSemanticInputResolver(actions, duplicate), /conflict/u);
    const owner = createSemanticInputResolver(actions, bindings), before = readSemanticInputSnapshot(owner);
    assert.throws(() => remapSemanticBinding(owner, 2, "Key:KeyJ", 0, 0), /invalid/u);
    assert.deepEqual(readSemanticInputSnapshot(owner), before);
    assert.throws(() => setSemanticContext(owner, 0, false), /invalid/u);
    destroySemanticInputResolver(owner);
});
test("AX-INP-010 is output-atomic on rejection and constructs no warm typed storage", () => {
    const owner = createSemanticInputResolver(actions,
    bindings), values = new Float32Array([7, 7, 7]), pressed = new Uint8Array([7, 7, 7]), released = new Uint8Array([7, 7, 7]);
    assert.throws(() => writeSemanticInputSnapshot(owner, -1, values, pressed, released), /invalid/u);
    assert.deepEqual([...values], [7, 7, 7]);
    const NativeInt8Array = globalThis.Int8Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Int8Array", { configurable: true, value: class extends NativeInt8Array {
            constructor(...args: ConstructorParameters<typeof Int8Array>) { super(...args); constructions += 1; }
        } });
    try {
        for (let tick = 0; tick < 10000; tick += 1)
            writeSemanticInputSnapshot(owner, tick, values, pressed, released);
    }
    finally {
        Object.defineProperty(globalThis, "Int8Array", { configurable: true, value: NativeInt8Array });
    }
    assert.equal(constructions, 0);
    destroySemanticInputResolver(owner);
});
test("AX-INP-005 accepts maximum declared dimensions within bounded ownership", () => {
    const maximumActions: SemanticActionDefinition[] = [], maximumBindings: SemanticBindingDefinition[] = [];
    for (let index = 0; index < 256; index += 1) {
        const id = index.toString(16).padStart(32, "0");
        maximumActions.push(Object.freeze({ id, kind: "boolean" }));
        for (let context = 0; context < 4; context += 1)
            maximumBindings.push(Object.freeze({ actionId: id, component: 0, physical: `Key:${index}:${context}`, scale: 1, contextRank: context }));
    }
    const owner = createSemanticInputResolver(Object.freeze(maximumActions), Object.freeze(maximumBindings));
    assert.equal(owner.componentCount, 256);
    assert.equal(readSemanticInputSnapshot(owner).bindingCount, 1024);
    destroySemanticInputResolver(owner);
});
test("AX-INP-005/010 combine same-context alternatives and signed composites", () => {
    const owner = createSemanticInputResolver(actions,
    Object.freeze([Object.freeze({ actionId: jump, component: 0, physical: "Key:Space", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: jump, component: 0, physical: "Pad:0:Button:0", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: move, component: 0, physical: "Key:KeyA", scale: -1, contextRank: 0 }),
        Object.freeze({ actionId: move, component: 0,
            physical: "Key:KeyD", scale: 1, contextRank: 0 })])), values = new Float32Array(3), pressed = new Uint8Array(3), released = new Uint8Array(3);
    captureSemanticPhysical(owner, "Pad:0:Button:0", 1);
    captureSemanticPhysical(owner, "Key:KeyA", 1);
    captureSemanticPhysical(owner, "Key:KeyD", .25);
    writeSemanticInputSnapshot(owner, 0, values, pressed, released);
    assert.deepEqual([...values], [1, -.75, 0]);
    destroySemanticInputResolver(owner);
});
