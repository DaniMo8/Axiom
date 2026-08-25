import assert from "node:assert/strict";
import test from "node:test";
import { allocatePhysicsBody, applyPhysicsBodyImpulse, createPhysicsShapeCatalog, createPhysicsWorld,
destroyPhysicsShapeCatalog, destroyPhysicsWorld, overlapPhysicsSphere, raycastPhysicsWorld, readPhysicsBodyState, readPhysicsWorldSnapshot,
releasePhysicsBody, resolvePhysicsBodyHandle, shiftPhysicsOrigin, stepPhysicsWorld, teleportPhysicsBody } from "../src/physics/physics-world.ts";
const id = (value: number): string => value.toString(16).padStart(32, "0");
const shapes = () => createPhysicsShapeCatalog(Object.freeze([
    Object.freeze({ id: id(1), kind: "sphere", radius: 0.5 }),
    Object.freeze({ id: id(2), kind: "plane", normalX: 0, normalY: 1, normalZ: 0, offset: 0 }),
]));
const world = (capacity = 16, pairs = 64, contacts = 64, gravity = -9.81) => {
    const catalog = shapes();
    return { catalog, owner: createPhysicsWorld(catalog, capacity, pairs, contacts, 0, gravity, 0, 8, 3, 0.03, 20) };
};
const body = (value: number, type: "static" | "dynamic" | "kinematic", shapeId: string, y: number, options: Readonly<{
    velocityY?: number;
    mass?: number;
    restitution?: number;
    sensor?: boolean;
    bullet?: boolean;
}> = {}) => Object.freeze({ id: id(value), shapeId, type, positionX: 0, positionY: y, positionZ: 0, velocityX: 0,
    velocityY: options.velocityY ?? 0, velocityZ: 0, mass: options.mass ?? (type === "dynamic" ? 1 : 0), friction: 0.5,
    restitution: options.restitution ?? 0, bullet: options.bullet ?? false, sensor: options.sensor ?? false });
test("AX-PHY-001–004 validate shape authority and invalidate released generations", () => {
    assert.throws(() => createPhysicsShapeCatalog(Object.freeze([Object.freeze({ id: id(1), kind: "sphere", radius: 0 })])), /sphere/u);
    const fixture = world(2), handle = allocatePhysicsBody(fixture.owner, body(10, "dynamic", id(1), 1));
    releasePhysicsBody(fixture.owner, handle);
    assert.throws(() => applyPhysicsBodyImpulse(fixture.owner, handle, 1, 0, 0), /stale/u);
    assert.notEqual(allocatePhysicsBody(fixture.owner, body(11, "dynamic", id(1), 1)), handle);
    destroyPhysicsWorld(fixture.owner);
    destroyPhysicsWorld(fixture.owner);
    destroyPhysicsShapeCatalog(fixture.catalog);
});
test("AX-PHY-008 resolves falling sphere-plane contacts and deterministic rest", () => {
    const fixture = world();
    allocatePhysicsBody(fixture.owner, body(1, "static", id(2), 0));
    allocatePhysicsBody(fixture.owner, body(2, "dynamic", id(1), 2));
    let contacts = 0;
    for (let tick = 1; tick <= 240; tick += 1)
        contacts += stepPhysicsWorld(fixture.owner, tick).contacts;
    const sphere = readPhysicsWorldSnapshot(fixture.owner).bodies.find(value => value.id === id(2))!;
    assert.ok(contacts > 0);
    assert.ok(Math.abs(sphere.position[1]! - 0.5) < 0.02);
    assert.ok(Math.abs(sphere.velocity[1]!) < 0.2);
});
test("AX-PHY-008 preserves reorder-invariant hashes and sensor non-response", () => {
    const left = world(), right = world();
    const definitions = [body(9, "dynamic", id(1), 1, { velocityY: -1 }), body(3, "static", id(2), 0),
        body(7, "dynamic", id(1), 3, { sensor: true })];
    for (const definition of definitions)
        allocatePhysicsBody(left.owner, definition);
    for (const definition of [...definitions].reverse())
        allocatePhysicsBody(right.owner, definition);
    for (let tick = 1; tick <= 90; tick += 1)
        assert.equal(stepPhysicsWorld(left.owner, tick).stateHash, stepPhysicsWorld(right.owner, tick).stateHash);
    const sensor = readPhysicsWorldSnapshot(left.owner).bodies.find(value => value.id === id(7))!;
    assert.ok(sensor.position[1]! < 1);
});
test("AX-PHY-008 rolls back authority on pair exhaustion and clamps bullet-plane CCD", () => {
    const limited = world(4, 1, 4, 0);
    allocatePhysicsBody(limited.owner, body(1, "dynamic", id(1), 0));
    allocatePhysicsBody(limited.owner, body(2, "dynamic", id(1), 0));
    allocatePhysicsBody(limited.owner, body(3, "dynamic", id(1), 0));
    const before = readPhysicsWorldSnapshot(limited.owner);
    assert.throws(() => stepPhysicsWorld(limited.owner, 1), /pair capacity/u);
    assert.deepEqual(readPhysicsWorldSnapshot(limited.owner), before);
    const fast = world(4, 8, 8, 0);
    allocatePhysicsBody(fast.owner, body(4, "static", id(2), 0));
    allocatePhysicsBody(fast.owner, body(5, "dynamic", id(1), 2, { velocityY: -200, bullet: true }));
    assert.equal(stepPhysicsWorld(fast.owner, 1).ccdClamps, 1);
    assert.ok(readPhysicsWorldSnapshot(fast.owner).bodies.find(value => value.id === id(5))!.position[1]! >= 0.49);
});
test("AX-PHY-010–012 query translated planes, reject behind rays, and preserve shifted geometry", () => {
    const fixture = world(4, 8, 8, 0), plane = allocatePhysicsBody(fixture.owner, body(1, "static", id(2), 2));
    allocatePhysicsBody(fixture.owner, Object.freeze({ ...body(2, "dynamic", id(1), 4), positionX: 3 }));
    const ray = new Float64Array(4);
    assert.equal(raycastPhysicsWorld(fixture.owner, 0, 4, 0, 0, 1, 0, 10, ray), 0);
    assert.equal(raycastPhysicsWorld(fixture.owner, 0, 4, 0, 0, -1, 0, 10, ray), plane);
    assert.equal(ray[0], 2);
    assert.equal(overlapPhysicsSphere(fixture.owner, 0, 2, 0, 0.1, new Float64Array(0)), 1);
    shiftPhysicsOrigin(fixture.owner, 0, 1, 0);
    assert.equal(raycastPhysicsWorld(fixture.owner, 0, 3, 0, 0, -1, 0, 10, ray), plane);
    assert.equal(ray[0], 2);
});
test("AX-PHY-005–008 wake, teleport, and warm stepping construct no typed arrays", () => {
    const fixture = world(4, 8, 8, 0), handle = allocatePhysicsBody(fixture.owner, body(1, "dynamic", id(1), 2));
    teleportPhysicsBody(fixture.owner, handle, 0, 3, 0, true);
    applyPhysicsBodyImpulse(fixture.owner, handle, 0, 1, 0);
    stepPhysicsWorld(fixture.owner, 1);
    const names = ["Uint8Array", "Uint16Array", "Uint32Array", "Float64Array"] as const, originals = names.map(name => [name, globalThis[name]] as const);
    let constructions = 0;
    for (const [name, original] of originals)
        Object.defineProperty(globalThis, name, { configurable: true, writable: true,
            value: new Proxy(original, { construct(target, argumentsList, newTarget) {
                    constructions += 1;
                    return Reflect.construct(target, argumentsList, newTarget);
                } }) });
    try {
        for (let tick = 2; tick <= 101; tick += 1)
            stepPhysicsWorld(fixture.owner, tick);
    }
    finally {
        for (const [name, original] of originals)
            Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
});
test("AX-PHY-052 resolves current durable IDs without exposing stale handles", () => {
    const fixture = world(4, 8, 8, 0), handle = allocatePhysicsBody(fixture.owner, body(3, "dynamic", id(1), 2));
    assert.equal(resolvePhysicsBodyHandle(fixture.owner, id(3)), handle);
    assert.equal(resolvePhysicsBodyHandle(fixture.owner, id(4)), 0);
    releasePhysicsBody(fixture.owner, handle);
    assert.equal(resolvePhysicsBodyHandle(fixture.owner, id(3)), 0);
    assert.throws(() => resolvePhysicsBodyHandle(fixture.owner, "bad"), RangeError);
});
test("AX-PHY-068 writes allocation-free body type, position, and velocity", () => {
    const fixture
    = world(4, 8, 8, 0), handle = allocatePhysicsBody(fixture.owner, body(3, "dynamic", id(1), 2, { velocityY: 4 })), output = new Float64Array(7);
    readPhysicsBodyState(fixture.owner, handle, output);
    assert.deepEqual(output, new Float64Array([2, 0, 2, 0, 0, 4, 0]));
    assert.throws(() => readPhysicsBodyState(fixture.owner, handle, new Float64Array(6)), RangeError);
});
