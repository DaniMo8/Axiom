import assert from "node:assert/strict";
import test from "node:test";
import { sha256ProjectBytes } from "../src/project/project-digest.ts";
test("AX-PRJ-005 produces standard SHA-256 text through an injected browser-compatible adapter", async () => {
    const source = new TextEncoder().encode("abc"), before = source.slice();
    const digest = await sha256ProjectBytes(source, async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer));
    assert.equal(digest, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    assert.deepEqual(source, before);
});
test("AX-PRJ-005 isolates caller bytes from adapter mutation and rejects malformed/failing adapters", async () => {
    const source = new Uint8Array([1, 2, 3]);
    const digest = await sha256ProjectBytes(source, async (bytes) => { bytes.fill(9); return new Uint8Array(32); });
    assert.equal(digest, "0".repeat(64));
    assert.deepEqual([...source], [1, 2, 3]);
    await assert.rejects(() => sha256ProjectBytes(source, async () => new Uint8Array(31)), /invalid/);
    await assert.rejects(() => sha256ProjectBytes(source, async () => { throw new Error("digest failure"); }), /digest failure/);
});
