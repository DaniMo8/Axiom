import assert from "node:assert/strict";
import test from "node:test";
import { allocateAiAgent, createAiScheduler, createAiStateProgram, destroyAiScheduler,
destroyAiStateProgram, publishAiEvent, readAiSchedulerSnapshot, releaseAiAgent, serviceAiScheduler } from "../src/ai/ai-state-scheduler.ts";
const id = (value: number): string => value.toString(16).padStart(32, "0");
const state = (value: number, parent: number, initialChild = -1) => Object.freeze({ id: id(value), parent, initialChild });
const transition = (value:
number, source: number, target: number, eventKind: number, priority = 0) => Object.freeze({ id: id(value), source, target, eventKind, priority });
function program() {
    return createAiStateProgram(Object.freeze([state(10, -1, 1), state(11, 0), state(12, 0), state(13, 0)]), Object.freeze([
        transition(101, 1, 2, 0), transition(102, 2, 1, 1), transition(103, 0, 3, 2, 10),
    ]), 3);
}
test("AX-AI-001–007 service hierarchical events by depth, priority, durable identity, and budget", () => {
    const definition = program(),
    scheduler = createAiScheduler(definition, 4, 8, 4), first = allocateAiAgent(scheduler, id(1000)), second = allocateAiAgent(scheduler, id(999));
    assert.deepEqual(readAiSchedulerSnapshot(scheduler).agents.map(value => value.stateId), [id(11), id(11)]);
    publishAiEvent(scheduler, first, 0, 1);
    publishAiEvent(scheduler, second, 0, 1);
    publishAiEvent(scheduler, first, 0, 1);
    const receipt = serviceAiScheduler(scheduler, 1, 1);
    assert.equal(receipt.transitions, 1);
    assert.equal(receipt.eventsConsumed, 1);
    assert.equal(receipt.deferredEvents, 1);
    const after = readAiSchedulerSnapshot(scheduler);
    assert.equal(after.agents.find(value => value.id === id(999))!.stateId, id(12));
    assert.equal(after.agents.find(value => value.id === id(1000))!.stateId, id(11));
    serviceAiScheduler(scheduler, 1, 4);
    publishAiEvent(scheduler, first, 2, 2);
    serviceAiScheduler(scheduler, 2, 4);
    assert.equal(readAiSchedulerSnapshot(scheduler).agents.find(value => value.id === id(1000))!.stateId, id(13));
    destroyAiScheduler(scheduler);
    destroyAiStateProgram(definition);
});
test("AX-AI-003–005 generation handles, coalescing, queue limits, and lifecycle reject stale authority", () => {
    const definition = program(), scheduler = createAiScheduler(definition, 1, 1, 1), handle = allocateAiAgent(scheduler, id(1));
    publishAiEvent(scheduler, handle, 0, 0);
    publishAiEvent(scheduler, handle, 0, 0);
    assert.equal(scheduler.pendingEventCount, 1);
    assert.throws(() => publishAiEvent(scheduler, handle, 1, 0), /capacity/u);
    releaseAiAgent(scheduler, handle);
    assert.equal(scheduler.pendingEventCount, 0);
    assert.throws(() => publishAiEvent(scheduler, handle, 0, 0), /stale/u);
    const replacement = allocateAiAgent(scheduler, id(2));
    assert.notEqual(replacement, handle);
    destroyAiScheduler(scheduler);
    destroyAiScheduler(scheduler);
    assert.equal(scheduler.closed, true);
    assert.equal(definition.closed, false);
    assert.throws(() => readAiSchedulerSnapshot(scheduler), TypeError);
    destroyAiStateProgram(definition);
    destroyAiStateProgram(definition);
});
test("AX-AI-001 rejects cycles, malformed children, duplicate identities, and mutable definitions", () => {
    assert.throws(() => createAiStateProgram([state(1, -1)] as never, Object.freeze([]), 1), /input/u);
    assert.throws(() => createAiStateProgram(Object.freeze([state(1, 1), state(2, 0)]), Object.freeze([]), 1), /cycle|root/u);
    assert.throws(() => createAiStateProgram(Object.freeze([state(1, -1, 1), state(2, -1)]), Object.freeze([]), 1), /child|root/u);
    assert.throws(() => createAiStateProgram(Object.freeze([state(1, -1), state(1, 0)]), Object.freeze([]), 1), /state/u);
});
test("AX-AI-006 performs 10,000 warmed services without typed-array construction", () => {
    const definition = program(),
    scheduler = createAiScheduler(definition, 1, 1, 1), handle = allocateAiAgent(scheduler, id(7)), constructors = ["Uint8Array", "Uint16Array",
        "Uint32Array", "Int16Array", "Int32Array", "Float64Array"] as const, originals = constructors.map(name => [name, globalThis[name]] as const);
    let constructions = 0;
    for (const [name, original] of originals)
        Object.defineProperty(globalThis, name, { configurable: true, writable: true,
            value: new Proxy(original, { construct(target, argumentsList, newTarget) {
                    constructions += 1;
                    return Reflect.construct(target, argumentsList, newTarget);
                } }) });
    try {
        for (let tick = 0; tick < 10000; tick += 1) {
            publishAiEvent(scheduler, handle, tick & 1, tick);
            serviceAiScheduler(scheduler, tick, 1);
        }
    }
    finally {
        for (const [name, original] of originals)
            Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
    destroyAiScheduler(scheduler);
    destroyAiStateProgram(definition);
});
test("AX-AI-001/006 match a randomized flat-state transition oracle across definition order", () => {
    let random = 0x26a10f5d;
    for (let seed = 0; seed < 200; seed += 1) {
        const next = (): number => {
            random = Math.imul(random ^ seed, 1664525) + 1013904223 >>> 0;
            return random;
        }, leafCount = 2 + next() % 14, stateRows = [state(1000 + seed * 32, -1, 1)], transitionRows = [] as ReturnType<typeof transition>[];
        for (let leaf = 0; leaf < leafCount; leaf += 1)
            stateRows.push(state(1001 + seed * 32 + leaf, 0));
        for (let source = 0; source < leafCount; source += 1)
            for (let kind = 0; kind < 4; kind += 1) {
                const target = next() % leafCount;
                transitionRows.push(transition(100000 + seed * 1024 + source * 4 + kind, source + 1, target + 1, kind, next() % 17 - 8));
            }
        const definition = createAiStateProgram(Object.freeze(stateRows),
        Object.freeze(transitionRows), 4), scheduler = createAiScheduler(definition, 1, 8, 4), handle = allocateAiAgent(scheduler, id(900000 + seed));
        let oracle = 0;
        for (let tick = 0; tick < 50; tick += 1) {
            const kind = next() % 4;
            publishAiEvent(scheduler, handle, kind, tick);
            serviceAiScheduler(scheduler, tick, 1);
            const eligible = transitionRows.filter(value => value.source === oracle + 1 && value.eventKind === kind)
                .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))[0]!;
            oracle = eligible.target - 1;
            assert.equal(readAiSchedulerSnapshot(scheduler).agents[0]!.stateId, stateRows[oracle + 1]!.id);
        }
        destroyAiScheduler(scheduler);
        destroyAiStateProgram(definition);
    }
});
test("AX-AI-001/006 enter nested initial leaves and choose depth before priority", () => {
    const definition = createAiStateProgram(Object.freeze([
        state(1, -1, 1), state(2, 0, 2), state(3, 1), state(4, 1), state(5, 0), state(6, 0, 6), state(7, 5),
    ]), Object.freeze([
        transition(10, 0, 4, 0, 32767), transition(11, 1, 5, 0, -32768),
        transition(12, 5, 1, 1, 0),
    ]), 2), scheduler = createAiScheduler(definition, 1, 4, 2), handle = allocateAiAgent(scheduler, id(500));
    assert.equal(readAiSchedulerSnapshot(scheduler).agents[0]!.stateId, id(3));
    publishAiEvent(scheduler, handle, 0, 0);
    serviceAiScheduler(scheduler, 0, 1);
    assert.equal(readAiSchedulerSnapshot(scheduler).agents[0]!.stateId, id(7));
    publishAiEvent(scheduler, handle, 1, 1);
    serviceAiScheduler(scheduler, 1, 1);
    assert.equal(readAiSchedulerSnapshot(scheduler).agents[0]!.stateId, id(3));
    destroyAiScheduler(scheduler);
    destroyAiStateProgram(definition);
});
