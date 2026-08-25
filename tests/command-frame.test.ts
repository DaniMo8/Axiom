import assert from "node:assert/strict";
import test from "node:test";
import { calculateCommandFrameLength, readCommandFrame, writeCommandFrame } from "../src/network/command-frame.ts";
function oracleHash(bytes: Uint8Array, end: number): number {
    let hash = 2166136261;
    for (let index = 0; index < end; index += 1)
        hash = Math.imul(hash ^ bytes[index]!, 16777619) >>> 0;
    return hash;
}
test("AX-NET-001–003 round-trip empty, ordinary, and maximum canonical frames", () => {
    for (const length of [0, 3, 65536]) {
        const payload = Uint8Array.from({ length }, (_, index) => index * 73 & 255), frame = new Uint8Array(calculateCommandFrameLength(length));
        assert.equal(writeCommandFrame(frame, 65535, 4294967295, 65535, 4294967295, payload), length + 28);
        payload.fill(0);
        const output = new Uint8Array(length), header = readCommandFrame(frame, output);
        assert.deepEqual(header, { kind: 65535, tick: 4294967295, ownerSlot: 65535, sequence: 4294967295, payloadLength: length });
        assert.equal(oracleHash(frame, frame.length - 4), (frame[frame.length - 4]! | frame[frame.length - 3]! << 8
            | frame[frame.length - 2]! << 16 | frame[frame.length - 1]! << 24) >>> 0);
        if (length > 0)
            assert.equal(output[length - 1], (length - 1) * 73 & 255);
    }
});
test("command frames reject every header/checksum corruption before payload mutation", () => {
    const payload = new Uint8Array([1, 2, 3]), frame = new Uint8Array(31);
    writeCommandFrame(frame, 1, 2, 3, 4, payload);
    for (const offset of [...Array(24).keys(), 27, 28, 29, 30]) {
        const corrupt = frame.slice();
        corrupt[offset] ^= 1;
        const output = new Uint8Array(3).fill(9);
        assert.throws(() => readCommandFrame(corrupt, output));
        assert.deepEqual(output, new Uint8Array([9, 9, 9]));
    }
    assert.throws(() => readCommandFrame(frame.subarray(0, 30), new Uint8Array(3)));
    assert.throws(() => readCommandFrame(Uint8Array.from([...frame, 0]), new Uint8Array(3)));
});
test("frame writers validate integer bounds, exact storage, and aliases atomically", () => {
    assert.throws(() => calculateCommandFrameLength(-1));
    assert.throws(() => calculateCommandFrameLength(65537));
    const payload = new Uint8Array([1]), output = new Uint8Array(29).fill(7), before = output.slice();
    assert.throws(() => writeCommandFrame(output, 0, 0, 0, 1, payload));
    assert.deepEqual(output, before);
    assert.throws(() => writeCommandFrame(output, 1, 0, 0, 0, payload));
    const shared = new Uint8Array(40);
    assert.throws(() => writeCommandFrame(shared.subarray(0, 29), 1, 0, 0, 1, shared.subarray(30, 31)));
    assert.throws(() => readCommandFrame(output, output.subarray(0, 1)));
});
test("one million empty frames replay deterministically without warm typed construction", () => {
    const Original = globalThis.Uint8Array;
    let constructions = 0;
    class Count8 extends Original {
        constructor(length: number) { super(length); constructions += 1; }
    }
    Object.assign(globalThis, { Uint8Array: Count8 });
    try {
        const payload = new Count8(0), output = new Count8(28);
        constructions = 0;
        for (let sequence = 1; sequence <= 1000000; sequence += 1)
            writeCommandFrame(output, 1, sequence >>> 0, 0, sequence, payload);
        assert.equal(constructions, 0);
        const decoded = new Count8(0);
        constructions = 0;
        const header = readCommandFrame(output, decoded);
        assert.equal(header.sequence, 1000000);
        assert.equal(constructions, 0);
    }
    finally {
        Object.assign(globalThis, { Uint8Array: Original });
    }
});
