import assert from "node:assert/strict";
import test from "node:test";
import { allocatePhysicsBody, applyPhysicsBodyImpulse, createPhysicsShapeCatalog, createPhysicsWorld, destroyPhysicsShapeCatalog,
destroyPhysicsWorld, readPhysicsWorldSnapshot, stepPhysicsWorld, teleportPhysicsBody } from "../src/physics/physics-world.ts";
import { appendPhysicsReplayCommand, clearPhysicsReplayTrace, createPhysicsReplayTrace, decodePhysicsReplayTrace,
destroyPhysicsReplayTrace, encodePhysicsReplayTrace, readPhysicsReplaySnapshot, replayPhysicsTrace } from "../src/physics/physics-replay.ts";
const id = (value: number) => value.toString(16).padStart(32, "0"), zero = id(0);
function fixture() {
    const catalog = createPhysicsShapeCatalog(Object.freeze([Object.freeze({ id: id(1), kind: "sphere", radius: .5 }),
        Object.freeze({ id: id(2), kind: "plane", normalX: 0, normalY: 1, normalZ: 0, offset: 0 })]));
    const world = createPhysicsWorld(catalog, 8, 32, 32, 0, -9.81, 0, 8, 3, .03, 20);
    allocatePhysicsBody(world, Object.freeze({ id: id(3), shapeId: id(2),
        type: "static", positionX: 0,
        positionY: 0, positionZ: 0, velocityX: 0, velocityY: 0, velocityZ: 0, mass: 0, friction: .6, restitution: 0, bullet: false, sensor: false }));
    const sphere = allocatePhysicsBody(world, Object.freeze({ id: id(4), shapeId: id(1), type: "dynamic", positionX: 0, positionY: 2, positionZ: 0,
        velocityX: 0, velocityY: 0, velocityZ: 0, mass: 1, friction: .6, restitution: .1, bullet: true, sensor: false }));
    return { catalog, world, sphere };
}
function close(value: ReturnType<typeof fixture>) { destroyPhysicsWorld(value.world); destroyPhysicsShapeCatalog(value.catalog); }
test("AX-PHY-053–060 encode, decode, and replay exact authoritative hashes", () => {
    const trace = createPhysicsReplayTrace(16), recording = fixture();
    applyPhysicsBodyImpulse(recording.world, recording.sphere, 1, 2, 0);
    appendPhysicsReplayCommand(trace, 1, "impulse", id(4), 1, 2, 0, 0);
    let receipt = stepPhysicsWorld(recording.world, 1);
    appendPhysicsReplayCommand(trace, 1, "step", zero, 0, 0, 0, receipt.stateHash);
    teleportPhysicsBody(recording.world, recording.sphere, 2, 3, 0, true);
    appendPhysicsReplayCommand(trace, 2, "teleport", id(4), 2, 3, 0, 0);
    receipt = stepPhysicsWorld(recording.world, 2);
    appendPhysicsReplayCommand(trace, 2, "step", zero, 0, 0, 0, receipt.stateHash);
    const bytes = encodePhysicsReplayTrace(trace), decoded = decodePhysicsReplayTrace(bytes), target = fixture(), output = new Uint32Array(4);
    replayPhysicsTrace(decoded, target.world, output);
    assert.equal(output[0], 4);
    assert.equal(output[1], 2);
    assert.equal(output[3], receipt.stateHash);
    assert.equal(readPhysicsWorldSnapshot(target.world).stateHash, readPhysicsWorldSnapshot(recording.world).stateHash);
    assert.deepEqual(encodePhysicsReplayTrace(decoded), bytes);
    close(recording);
    close(target);
    destroyPhysicsReplayTrace(decoded);
    destroyPhysicsReplayTrace(trace);
});
test("AX-PHY-054–057 reject incomplete, corrupt, missing-body and divergent traces explicitly", () => {
    const incomplete = createPhysicsReplayTrace(4);
    appendPhysicsReplayCommand(incomplete, 1, "impulse", id(4), 1, 0, 0, 0);
    assert.throws(() => encodePhysicsReplayTrace(incomplete), RangeError);
    appendPhysicsReplayCommand(incomplete, 1, "step", zero, 0, 0, 0, 1);
    const bytes = encodePhysicsReplayTrace(incomplete), corrupt = new Uint8Array(bytes);
    corrupt[20] ^= 1;
    assert.throws(() => decodePhysicsReplayTrace(corrupt), RangeError);
    const target = fixture();
    assert.throws(() => replayPhysicsTrace(incomplete, target.world, new Uint32Array(4)), /hash diverged/u);
    close(target);
    clearPhysicsReplayTrace(incomplete);
    assert.equal(incomplete.count, 0);
    destroyPhysicsReplayTrace(incomplete);
    destroyPhysicsReplayTrace(incomplete);
    assert.equal(incomplete.closed, true);
    assert.throws(() => destroyPhysicsReplayTrace(Object.freeze({}) as never), TypeError);
});
test("AX-PHY-053 bounded maximum ownership and append hot path construct no typed arrays", () => {
    const trace = createPhysicsReplayTrace(262144);
    assert.ok(trace.byteLength < 16 * 1024 * 1024);
    const original = globalThis.Uint32Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Uint32Array", { configurable: true, writable: true, value: new Proxy(original, { construct(target, args, newTarget) {
                constructions += 1;
                return Reflect.construct(target, args, newTarget);
            } }) });
    try {
        for (let tick = 1; tick <= 10000; tick += 1)
            appendPhysicsReplayCommand(trace, tick, "step", zero, 0, 0, 0, tick);
    }
    finally {
        Object.defineProperty(globalThis, "Uint32Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
    assert.equal(readPhysicsReplaySnapshot(trace).commands.length, 10000);
    destroyPhysicsReplayTrace(trace);
});
