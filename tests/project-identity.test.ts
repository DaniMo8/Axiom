import assert from "node:assert/strict";
import test from "node:test";
import { createProjectIdGenerator, generateProjectUuidV7 } from "../src/project/project-identity.ts";
test("AX-PRJ-001/002 reproduce the RFC 9562 UUIDv7 layout vector", () => {
    const state = createProjectIdGenerator(1645557742000, 0xcc2);
    const entropy = new Uint8Array([0x18, 0xc4, 0xdc, 0x0c, 0x0c, 0x07, 0x39, 0x8f]);
    const id = generateProjectUuidV7(state, 1645557742000, output => output.set(entropy));
    assert.equal(id, "017f22e2-79b0-7cc3-98c4-dc0c0c07398f");
    assert.equal(state.lastTimestampMs, 1645557742000);
    assert.equal(state.sequence, 0xcc3);
    assert.deepEqual([...entropy], [0x18, 0xc4, 0xdc, 0x0c, 0x0c, 0x07, 0x39, 0x8f]);
});
test("AX-PRJ-002 is monotonic across equal and regressing clocks and resets on advance", () => {
    const state = createProjectIdGenerator();
    const entropy = (output: Uint8Array): void => { output.fill(0); };
    const first = generateProjectUuidV7(state, 1000, entropy);
    const equal = generateProjectUuidV7(state, 1000, entropy);
    const regressed = generateProjectUuidV7(state, 999, entropy);
    const advanced = generateProjectUuidV7(state, 1001, entropy);
    assert.ok(first < equal && equal < regressed && regressed < advanced);
    assert.equal(state.sequence, 0);
});
test("AX-PRJ-001/002 reject invalid, foreign, exhausted, and reentrant state atomically", () => {
    assert.throws(() => createProjectIdGenerator(1), /invalid/);
    assert.throws(() => createProjectIdGenerator(-1, 0), /invalid/);
    const exhausted = createProjectIdGenerator(10, 4095);
    assert.throws(() => generateProjectUuidV7(exhausted, 10, output => output.fill(0)), /exhausted/);
    assert.deepEqual([exhausted.lastTimestampMs, exhausted.sequence], [10, 4095]);
    const state = createProjectIdGenerator();
    assert.throws(() => generateProjectUuidV7(state, 10, () => { throw new Error("entropy failed"); }), /entropy failed/);
    assert.deepEqual([state.lastTimestampMs, state.sequence], [-1, -1]);
    assert.throws(() => generateProjectUuidV7(state, 10, output => { output.fill(1); state.sequence = 2; }), /changed/);
    assert.equal(state.lastTimestampMs, -1);
    assert.throws(() => generateProjectUuidV7({ lastTimestampMs: -1, sequence: -1, entropy: new Uint8Array(8) }, 1, output => output.fill(0)), /invalid/);
});
test("AX-PRJ-002 generates one million unique ordered identifiers", () => {
    const state = createProjectIdGenerator(), ids = new Set<string>();
    let previous = "";
    for (let index = 0; index < 1000000; index += 1) {
        const id = generateProjectUuidV7(state, 1700000000000 + Math.floor(index / 4096), output => {
            let seed = index + 1;
            for (let byte = 0; byte < output.length; byte += 1) {
                seed = Math.imul(seed ^ seed >>> 16, 2246822507) >>> 0;
                output[byte] = seed & 255;
            }
        });
        assert.ok(id > previous);
        ids.add(id);
        previous = id;
    }
    assert.equal(ids.size, 1000000);
});
