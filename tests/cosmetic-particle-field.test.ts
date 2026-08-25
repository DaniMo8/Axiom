import assert from "node:assert/strict";
import test from "node:test";
import { createCosmeticParticleField, destroyCosmeticParticleField, hashCosmeticParticleInstances, readCosmeticParticleFieldSnapshot,
setCosmeticParticleWind, writeCosmeticParticleInstances, type CosmeticParticleKind } from "../src/particles/cosmetic-particle-field.ts";
const definition = (kind: CosmeticParticleKind = "rain") => Object.freeze({ kind, seed: 0xa71030, columns: 8, rows: 8, slotsPerCell: 32,
    cellSize: 16, verticalSpan: 40, lifetimeTicks: 240, speed: 10, windX: 2, windZ: -1 });
test("AX-PAR-001–006 reconstruct deterministic fixed-tick weather", () => {
    for (const kind of [
        "rain", "snow", "dust", "embers", "fire", "smoke", "splash", "fog", "grass"
    ] as const) {
        const left = createCosmeticParticleField(definition(kind)),
        right = createCosmeticParticleField(definition(kind)), a = new Float32Array(left.capacity * 4), b = new Float32Array(right.capacity * 4);
        assert.equal(writeCosmeticParticleInstances(left, 137, a), 2048);
        writeCosmeticParticleInstances(right, 137, b);
        assert.deepEqual(a, b);
        assert.equal(hashCosmeticParticleInstances(left, 137), hashCosmeticParticleInstances(right, 137));
        assert.ok(a.every(Number.isFinite));
        destroyCosmeticParticleField(left);
        destroyCosmeticParticleField(right);
    }
});
test("AX-PAR-002 publishes wind atomically and exact repeated values are quiet", () => {
    const field = createCosmeticParticleField(definition()), before = field.generation;
    setCosmeticParticleWind(field, 4, -3);
    assert.equal(field.generation, before + 1);
    setCosmeticParticleWind(field, 4, -3);
    assert.equal(field.generation, before + 1);
    const snapshot = readCosmeticParticleFieldSnapshot(field);
    assert.equal(snapshot.windX, 4);
    assert.equal(snapshot.windZ, -3);
    assert.throws(() => setCosmeticParticleWind(field, Infinity, 0), /wind/u);
    assert.deepEqual(readCosmeticParticleFieldSnapshot(field), snapshot);
    destroyCosmeticParticleField(field);
    destroyCosmeticParticleField(field);
    assert.equal(field.closed, true);
});
test("AX-PAR-003/004 warm publication and hashes construct no typed storage", () => {
    const field = createCosmeticParticleField(definition()), output = new Float32Array(field.capacity * 4), original = globalThis.Float32Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float32Array", { configurable: true, writable: true, value: new Proxy(original, { construct(target, args, newTarget) {
                constructions += 1;
                return Reflect.construct(target, args, newTarget);
            } }) });
    try {
        for (let tick = 0; tick < 100; tick += 1) {
            writeCosmeticParticleInstances(field, tick, output);
            hashCosmeticParticleInstances(field, tick);
        }
    }
    finally {
        Object.defineProperty(globalThis, "Float32Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
    destroyCosmeticParticleField(field);
});
test("AX-PAR-001/003 enforce maximum ownership and failure-atomic output", () => {
    assert.throws(() => createCosmeticParticleField(Object.freeze({
        ...definition(), columns: 256, rows: 256, slotsPerCell: 1024
    })), /200000/u);
    const field = createCosmeticParticleField(definition()), output = new Float32Array([7]);
    assert.throws(() => writeCosmeticParticleInstances(field, -1, output), /input/u);
    assert.deepEqual(output, new Float32Array([7]));
    destroyCosmeticParticleField(field);
    assert.throws(() => destroyCosmeticParticleField(Object.freeze({}) as never), TypeError);
});
