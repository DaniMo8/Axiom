import assert from "node:assert/strict";
import test from "node:test";
import { compileAuthoredSemanticInputMap,
composeAuthoredSemanticAccessibilityAlternative, type AuthoredSemanticAction } from "../src/input/authored-semantic-input-map.ts";
import { captureSemanticPhysical, destroySemanticInputResolver, writeSemanticInputSnapshot } from "../src/input/semantic-input-resolver.ts";
const actions = Object.freeze([
    Object.freeze({ id: "player.fire", durableId: "10000000000000000000000000000001", kind: "boolean" as const,
        bindings: Object.freeze([
            Object.freeze({ component: 0, physical: "Gamepad:Button:7", scale: 1, contextRank: 0 }),
            Object.freeze({ component: 0, physical: "Pointer:Primary", scale: 1, contextRank: 0 }),
        ]) }),
    Object.freeze({ id: "player.move", durableId: "10000000000000000000000000000002", kind: "vec2" as const,
        bindings: Object.freeze([
            Object.freeze({ component: 0, physical: "Gamepad:Axis:0", scale: 1, contextRank: 0 }),
            Object.freeze({ component: 1, physical: "Gamepad:Axis:1", scale: -1, contextRank: 0 }),
        ]) }),
]) satisfies readonly AuthoredSemanticAction[];
test("AX-INP-019 compiles readable FPS/RTS-style actions into the generic resolver", () => {
    const compiled = compileAuthoredSemanticInputMap(actions);
    assert.deepEqual(compiled.actions, [
        { id: "player.fire", durableId: "10000000000000000000000000000001", kind: "boolean", componentOffset: 0, componentWidth: 1 },
        { id: "player.move", durableId: "10000000000000000000000000000002", kind: "vec2", componentOffset: 1, componentWidth: 2 },
    ]);
    captureSemanticPhysical(compiled.resolver, "Pointer:Primary", 1);
    captureSemanticPhysical(compiled.resolver, "Gamepad:Axis:0", .25);
    captureSemanticPhysical(compiled.resolver, "Gamepad:Axis:1", .5);
    const values = new Float32Array(3), pressed = new Uint8Array(3), released = new Uint8Array(3);
    writeSemanticInputSnapshot(compiled.resolver, 0, values, pressed, released);
    assert.deepEqual([...values], [1, .25, -.5]);
    assert.deepEqual([...pressed], [1, 0, 0]);
    assert.ok(Object.isFrozen(compiled) && Object.isFrozen(compiled.actions) && compiled.actions.every(Object.isFrozen));
    destroySemanticInputResolver(compiled.resolver);
});
test("AX-INP-019 is deterministic and retains no caller arrays", () => {
    const first = compileAuthoredSemanticInputMap(actions), second = compileAuthoredSemanticInputMap(actions);
    assert.deepEqual(first.actions, second.actions);
    assert.notEqual(first.actions, second.actions);
    destroySemanticInputResolver(first.resolver);
    destroySemanticInputResolver(second.resolver);
});
test("AX-INP-019 rejects malformed ownership, order, identities and conflicts", () => {
    assert.throws(() => compileAuthoredSemanticInputMap(structuredClone(actions)), RangeError);
    const reversed = Object.freeze([...actions].reverse());
    assert.throws(() => compileAuthoredSemanticInputMap(reversed), TypeError);
    const duplicateId = Object.freeze([actions[0]!, Object.freeze({ ...actions[1]!, durableId: actions[0]!.durableId })]);
    assert.throws(() => compileAuthoredSemanticInputMap(duplicateId), TypeError);
    const reversedBindings = Object.freeze([Object.freeze({ ...actions[0]!, bindings: Object.freeze([...actions[0]!.bindings].reverse()) }), actions[1]!]);
    assert.throws(() => compileAuthoredSemanticInputMap(reversedBindings), TypeError);
    const conflict = Object.freeze([Object.freeze({ ...actions[0]!, bindings: Object.freeze([
                Object.freeze({ component: 0, physical: "Pointer:Primary", scale: 1, contextRank: 0 }),
                Object.freeze({ component: 0, physical: "Pointer:Primary", scale: 1, contextRank: 1 }),
            ]) }), Object.freeze({ ...actions[1]!, bindings: Object.freeze([
                Object.freeze({ component: 0, physical: "Pointer:Primary", scale: 1, contextRank: 0 }),
            ]) })]);
    assert.throws(() => compileAuthoredSemanticInputMap(conflict), /conflict/u);
});
test("AX-INP-019 delegates component and numeric range validation atomically", () => {
    const invalid = Object.freeze([Object.freeze({ ...actions[0]!, bindings: Object.freeze([
                Object.freeze({ component: 1, physical: "Pointer:Primary", scale: 1, contextRank: 0 }),
            ]) }), actions[1]!]);
    assert.throws(() => compileAuthoredSemanticInputMap(invalid), /invalid/u);
    const zeroScale = Object.freeze([Object.freeze({ ...actions[0]!, bindings: Object.freeze([
                Object.freeze({ component: 0, physical: "Pointer:Primary", scale: 0, contextRank: 0 }),
            ]) }), actions[1]!]);
    assert.throws(() => compileAuthoredSemanticInputMap(zeroScale), /invalid/u);
});
test("AX-INP-022 composes an equivalent accessible source without mutating the map", () => {
    const alternative = Object.freeze({ component: 0, physical: "Keyboard:Space", scale: 1, contextRank: 0 });
    const candidate = composeAuthoredSemanticAccessibilityAlternative(actions, "player.fire", alternative);
    assert.equal(candidate[0]!.bindings.length, 3);
    assert.equal(actions[0]!.bindings.length, 2);
    assert.ok(Object.isFrozen(candidate) && Object.isFrozen(candidate[0]!.bindings));
    assert.throws(() => composeAuthoredSemanticAccessibilityAlternative(candidate, "player.fire", alternative), /duplicated/u);
    assert.throws(() => composeAuthoredSemanticAccessibilityAlternative(actions, "player.missing", alternative), /missing/u);
});
