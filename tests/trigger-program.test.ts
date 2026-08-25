import assert from "node:assert/strict";
import test from "node:test";
import { collectTriggerCandidates, collectTriggerCandidatesByKeyBuffer,
createTriggerProgram, destroyTriggerProgram, readTriggerProgramSnapshot, type TriggerDefinition } from "../src/gameplay/trigger-program.ts";
const id = (value: number): string => value.toString(16).padStart(32, "0");
const dependency = (triggerId: string, delayed = false) => Object.freeze({ triggerId, delayed });
const definition = (value: number, readKeys: readonly number[], dependencies: readonly ReturnType<typeof dependency>[] = []) => Object.freeze({
    id: id(value), readKeys: Object.freeze([...readKeys]), instantDependencies: Object.freeze([...dependencies]),
}) satisfies TriggerDefinition;
test("AX-TRG-001 compiles canonical rank, reverse reads, and instant order independent of authoring order", () => {
    const a = definition(3, [1, 4], [dependency(id(1))]), b = definition(1, [0]), c = definition(2, [1], [dependency(id(3),
    true)]), forward = createTriggerProgram(Object.freeze([a, b, c]), 5), reverse = createTriggerProgram(Object.freeze([c, b, a]), 5);
    const left = readTriggerProgramSnapshot(forward), right = readTriggerProgramSnapshot(reverse);
    assert.deepEqual(left, right);
    assert.deepEqual(left.definitions.map(value => value.id), [id(1), id(2), id(3)]);
    assert.deepEqual(left.instantOrder, [0, 1, 2]);
    assert.equal(left.readEdgeCount, 4);
    destroyTriggerProgram(forward);
    destroyTriggerProgram(reverse);
});
test("AX-TRG-002 deduplicates changed keys/readers and emits canonical ranks", () => {
    const program = createTriggerProgram(Object.freeze([
        definition(5, [1, 3]), definition(1, [0, 3]), definition(9, [2]), definition(3, [1]),
    ]), 4), output = new Uint32Array(program.triggerCount);
    assert.equal(collectTriggerCandidates(program, Object.freeze([3, 1, 3]), output), 3);
    assert.deepEqual(Array.from(output.subarray(0, 3)), [0, 1, 2]);
    assert.equal(collectTriggerCandidates(program, Object.freeze([]), output), 0);
    assert.equal(collectTriggerCandidates(program, "resync", output), 4);
    assert.deepEqual(Array.from(output), [0, 1, 2, 3]);
    assert.equal(collectTriggerCandidatesByKeyBuffer(program, new Uint16Array([3, 1, 3, 99]), 3, output), 3);
    assert.deepEqual(Array.from(output.subarray(0, 3)), [0, 1, 2]);
    destroyTriggerProgram(program);
});
test("AX-TRG-001 reports exact canonical instant cycle and accepts delayed return", () => {
    const cycle = Object.freeze([
        definition(1, [0], [dependency(id(3))]), definition(2, [0], [dependency(id(1))]), definition(3, [0], [dependency(id(2))]),
    ]);
    assert.throws(() => createTriggerProgram(cycle, 1), new RegExp(`instant trigger cycle:${id(1)}>${id(2)}>${id(3)}>${id(1)}`));
    const delayed = createTriggerProgram(Object.freeze([
        definition(1, [0], [dependency(id(2), true)]), definition(2, [0], [dependency(id(1))]),
    ]), 1);
    assert.deepEqual(readTriggerProgramSnapshot(delayed).instantOrder, [0, 1]);
    destroyTriggerProgram(delayed);
});
test("AX-TRG-001/002 reject hostile definitions before publication or output mutation", () => {
    assert.throws(() => createTriggerProgram([definition(1, [0])] as readonly TriggerDefinition[], 1), RangeError);
    assert.throws(() => createTriggerProgram(Object.freeze([definition(1, [1, 1])]), 2), RangeError);
    assert.throws(() => createTriggerProgram(Object.freeze([definition(1, [0]), definition(1, [1])]), 2), /duplicate/);
    assert.throws(() => createTriggerProgram(Object.freeze([definition(1, [0], [dependency(id(9))])]), 1), /unknown/);
    const program = createTriggerProgram(Object.freeze([definition(1, [0])]), 1), output = new Uint32Array([0xdeadbeef]);
    assert.throws(() => collectTriggerCandidates(program, Object.freeze([1]), output), RangeError);
    assert.equal(output[0], 0xdeadbeef);
    destroyTriggerProgram(program);
});
test("AX-TRG-003 snapshots are independent and AX-TRG-004 closes idempotently", () => {
    const program = createTriggerProgram(Object
        .freeze([definition(1, [0])]), 1), first = readTriggerProgramSnapshot(program), second = readTriggerProgramSnapshot(program);
    assert.notEqual(first.definitions, second.definitions);
    assert.ok(Object.isFrozen(first) && Object.isFrozen(first.definitions) && Object.isFrozen(first.definitions[0]!.readKeys));
    destroyTriggerProgram(program);
    destroyTriggerProgram(program);
    assert.equal(program.closed, true);
    assert.equal(program.byteLength, 0);
    assert.throws(() => readTriggerProgramSnapshot(program), TypeError);
    assert.throws(() => destroyTriggerProgram(Object.freeze({ triggerCount: 0, keyCount: 0, readEdgeCount: 0, byteLength: 0,
        generation: 0, closed: false })), TypeError);
});
test("AX-TRG-001 handles a 100,000-trigger chain without recursion", () => {
    const count = 100000, definitions: TriggerDefinition[] = [];
    for (let rank = count - 1; rank >= 0; rank -= 1)
        definitions.push(definition(rank + 1, [rank & 255], rank === 0 ? [] : [dependency(id(rank))]));
    const program = createTriggerProgram(Object.freeze(definitions), 256), snapshot = readTriggerProgramSnapshot(program);
    assert.equal(snapshot.triggerCount, count);
    assert.equal(snapshot.instantOrder[0], 0);
    assert.equal(snapshot.instantOrder[count - 1], count - 1);
    destroyTriggerProgram(program);
});
test("AX-TRG-002 matches an independent set oracle across 2,000 randomized change lists", () => {
    const definitions = Object.freeze(Array.from({ length:
    2048 }, (_, rank) => definition(rank + 1, [...new Set([rank % 257, Math.imul(rank + 3, 97) % 257, Math.imul(rank + 11, 193) % 257])].sort((a,
    b) => a - b)))), program = createTriggerProgram(definitions, 257), snapshot = readTriggerProgramSnapshot(program), output = new Uint32Array(2048);
    let seed = 0x12345678;
    for (let round = 0; round < 2000; round += 1) {
        const length = round % 33, changed: number[] = [];
        for (let index = 0; index < length; index += 1) {
            seed = Math.imul(seed ^ seed >>> 15, 2246822519) >>> 0;
            changed.push(seed % 257);
        }
        const expected: number[] = [];
        for (let rank = 0; rank < snapshot.definitions.length; rank += 1)
            if (snapshot.definitions[rank]!.readKeys.some(key => changed.includes(key)))
                expected.push(rank);
        const count = collectTriggerCandidates(program, Object.freeze(changed), output);
        assert.deepEqual(Array.from(output.subarray(0, count)), expected);
    }
    destroyTriggerProgram(program);
});
