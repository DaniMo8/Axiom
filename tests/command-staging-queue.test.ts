import assert from "node:assert/strict";
import test from "node:test";
import { calculateCommandFrameLength, writeCommandFrame } from "../src/network/command-frame.ts";
import { createCommandStagingQueue, destroyCommandStagingQueue,
peekStagedCommand, readCommandStagingSnapshot, stageCommandFrame, takeStagedCommand } from "../src/network/command-staging-queue.ts";
function frame(tick: number, ownerSlot: number, sequence: number, value = sequence & 255): Uint8Array {
    const payload = new Uint8Array([value]), output = new Uint8Array(calculateCommandFrameLength(payload.length));
    writeCommandFrame(output, 1, tick, ownerSlot, sequence, payload);
    return output;
}
test("AX-NET-004–007 normalize by tick owner and sequence", () => {
    const queue = createCommandStagingQueue(8, 1024, 2, 64);
    for (const value of [frame(2, 1, 2), frame(1, 1, 1), frame(1, 0, 2), frame(1, 0, 1)])
        stageCommandFrame(queue, value);
    const observed: number[] = [];
    while (peekStagedCommand(queue) !== null) {
        const payload = new Uint8Array(1), header = takeStagedCommand(queue, payload)!;
        observed.push(header.tick, header.ownerSlot, header.sequence, payload[0]!);
    }
    assert.deepEqual(observed, [1, 0, 1, 1, 1, 0, 2, 2, 1, 1, 1, 1, 2, 1, 2, 2]);
    assert.equal(readCommandStagingSnapshot(queue).queuedBytes, 0);
});
test("replay bitmap accepts reordering once across word boundaries", () => {
    const queue = createCommandStagingQueue(8, 1024, 1, 64);
    stageCommandFrame(queue, frame(0, 0, 1));
    stageCommandFrame(queue, frame(0, 0, 33));
    stageCommandFrame(queue, frame(0, 0, 2));
    assert.throws(() => stageCommandFrame(queue, frame(0, 0, 1)), /duplicate/u);
    stageCommandFrame(queue, frame(0, 0, 100));
    assert.throws(() => stageCommandFrame(queue, frame(0, 0, 35)), /too old/u);
    const snapshot = readCommandStagingSnapshot(queue);
    assert.equal(snapshot.duplicateCount, 1);
    assert.equal(snapshot.tooOldCount, 1);
    destroyCommandStagingQueue(queue);
});
test("duplicate authority survives take and owners remain isolated", () => {
    const queue = createCommandStagingQueue(4, 512, 2, 8);
    stageCommandFrame(queue, frame(0, 0, 1));
    assert.deepEqual(takeStagedCommand(queue, new Uint8Array(1))?.sequence, 1);
    assert.throws(() => stageCommandFrame(queue, frame(0, 0, 1)), /duplicate/u);
    assert.equal(stageCommandFrame(queue, frame(0, 1, 1)).ownerSlot, 1);
    destroyCommandStagingQueue(queue);
});
test("capacity, bytes, malformed frames, and failed take preserve queue authority", () => {
    const queue = createCommandStagingQueue(1, 29, 1, 8), first = frame(0, 0, 1);
    stageCommandFrame(queue, first);
    assert.throws(() => stageCommandFrame(queue, frame(0, 0, 2)), /full/u);
    const before = readCommandStagingSnapshot(queue);
    assert.throws(() => takeStagedCommand(queue, new Uint8Array(0)));
    assert.equal(readCommandStagingSnapshot(queue).queuedMessages, before.queuedMessages);
    assert.equal(takeStagedCommand(queue, new Uint8Array(1))?.sequence, 1);
    const corrupt = frame(0, 0, 3);
    corrupt[0] ^= 1;
    assert.throws(() => stageCommandFrame(queue, corrupt));
    assert.equal(peekStagedCommand(queue), null);
    destroyCommandStagingQueue(queue);
});
test("loss duplicate and reversal shapes converge to the same accepted command hash", () => {
    const shapes = [
        [1, 2, 3, 4, 5], [5, 4, 3, 2, 1, 3, 5], [1, 3, 5, 2, 4]
    ];
    const hashes: number[] = [];
    for (const shape of shapes) {
        const queue = createCommandStagingQueue(16, 2048, 1, 16);
        for (const sequence of shape)
            try {
                stageCommandFrame(queue, frame(sequence, 0, sequence));
            }
            catch { /* duplicate transport delivery */ }
        let hash = 2166136261;
        while (peekStagedCommand(queue) !== null) {
            const payload = new Uint8Array(1), header = takeStagedCommand(queue, payload)!;
            hash = Math.imul(hash ^ header.sequence ^ payload[0]!, 16777619) >>> 0;
        }
        hashes.push(hash);
        destroyCommandStagingQueue(queue);
    }
    assert.deepEqual(hashes, [hashes[0], hashes[0], hashes[0]]);
});
test("staging lifecycle validates limits and closes exactly", () => {
    assert.throws(() => createCommandStagingQueue(0, 28, 1, 1));
    const queue = createCommandStagingQueue(1, 28, 1, 1);
    assert.equal(takeStagedCommand(queue, new Uint8Array(0)), null);
    assert.throws(() => takeStagedCommand(queue, new Uint8Array(1)));
    destroyCommandStagingQueue(queue);
    destroyCommandStagingQueue(queue);
    assert.throws(() => readCommandStagingSnapshot(queue));
});
test("maximum 4,096-message ownership retains exact byte ledger", () => {
    const queue = createCommandStagingQueue(4096, 8388608, 1, 1024);
    for (let sequence = 1; sequence <= 4096; sequence += 1)
        stageCommandFrame(queue, frame(sequence, 0, sequence));
    const snapshot = readCommandStagingSnapshot(queue);
    assert.equal(snapshot.queuedMessages, 4096);
    assert.equal(snapshot.queuedBytes, 4096 * 29);
    assert.throws(() => stageCommandFrame(queue, frame(4097, 0, 4097)), /full/u);
    destroyCommandStagingQueue(queue);
});
