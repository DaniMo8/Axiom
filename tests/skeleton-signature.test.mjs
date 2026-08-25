import assert from "node:assert/strict";
import test from "node:test";
import { createSkeletonSignatureDescriptor,
deriveSkeletonSignatures, destroySkeletonSignatureDescriptor, mapSkeletonRebase } from "../src/assets/skeleton-signature.ts";
const digest = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer);
function matrices(translations) {
    const output = new Float32Array(translations.length * 16);
    for (let joint = 0; joint < translations.length; joint += 1) {
        const offset = joint * 16, translation = translations[joint];
        output[offset] = 1;
        output[offset + 5] = 1;
        output[offset + 10] = 1;
        output[offset + 15] = 1;
        output[offset + 12] = translation[0];
        output[offset + 13] = translation[1];
        output[offset + 14] = translation[2];
    }
    return output;
}
test("ADB-032/033 own descriptors and derive fixed separate signature vectors", async () => {
    const parents = new Int16Array([-1, 0, 0]), rest = matrices([[0, 0, 0], [-1, 1, 0], [1, 1, 0]]);
    const descriptor = createSkeletonSignatureDescriptor(parents, rest);
    parents.fill(-1);
    rest.fill(99);
    const signatures = await deriveSkeletonSignatures(descriptor, digest);
    assert.deepEqual(signatures, { topologyHash: "59f2143c9513c67ed36605db56a3a4fc644c86168e0f8086f9cd8c7ce930a49d",
        restHash: "65945aaf42fac53e1cc87b352a4d11f05e772fe6759a0954c2dcc515b0af215f" });
    assert.equal(Object.isFrozen(signatures), true);
    destroySkeletonSignatureDescriptor(descriptor);
});
test("ADB-034 distinguishes exact and changed-rest ordinal rebases", () => {
    const parents = new Int16Array([-1, 0, 0]), rest = matrices([[0, 0, 0], [-1, 1, 0], [1, 1, 0]]);
    const base = createSkeletonSignatureDescriptor(parents, rest), exact = createSkeletonSignatureDescriptor(parents, rest);
    const changedRest = rest.slice();
    changedRest[29] = 1.25;
    const changed = createSkeletonSignatureDescriptor(parents, changedRest), output = new Uint16Array(3);
    assert.deepEqual(mapSkeletonRebase(base, exact, output), { status: "exact", restMismatchCount: 0 });
    assert.deepEqual(Array.from(output), [0, 1, 2]);
    assert.deepEqual(mapSkeletonRebase(base, changed, output), { status: "restChanged", restMismatchCount: 1 });
});
test("ADB-034 maps unique reordered paths and rejects missing or ambiguous targets atomically", () => {
    const base = createSkeletonSignatureDescriptor(new Int16Array([-1, 0, 0, 1, 2]), matrices([[0, 0, 0], [-1, 1, 0], [1, 1, 0], [0, -1, 0], [0, -1, 0]]));
    const reordered = createSkeletonSignatureDescriptor(new Int16Array([-1, 0, 1, 0, 3]), matrices([[0, 0, 0], [1, 1, 0], [0, -1, 0], [-1, 1, 0], [0, -1, 0]]));
    const output = new Uint16Array([99, 99, 99, 99, 99]);
    assert.deepEqual(mapSkeletonRebase(base, reordered, output), { status: "reordered", restMismatchCount: 0 });
    assert.deepEqual(Array.from(output), [0, 3, 1, 4, 2]);
    const missing = createSkeletonSignatureDescriptor(new Int16Array([-1]), matrices([[0, 0, 0]]));
    output.fill(99);
    assert.throws(() => mapSkeletonRebase(base, missing, output), RangeError);
    assert.deepEqual(Array.from(output), [99, 99, 99, 99, 99]);
    const ambiguousBase = createSkeletonSignatureDescriptor(new Int16Array([-1, 0, 0, 1, 2]), matrices(new Array(5).fill([0, 0, 0])));
    const ambiguousTarget = createSkeletonSignatureDescriptor(new Int16Array([-1, 0, 1, 0, 3]), matrices(new Array(5).fill([0, 0, 0])));
    assert.throws(() => mapSkeletonRebase(ambiguousBase, ambiguousTarget, output), /ambiguous/);
    assert.deepEqual(Array.from(output), [99, 99, 99, 99, 99]);
});
test("ADB-032 validates parent/matrix corruption and accepts maximum iterative depth", () => {
    assert.throws(() => createSkeletonSignatureDescriptor(new Int16Array([0]), matrices([[0, 0, 0]])), RangeError);
    const invalid = matrices([[0, 0, 0]]);
    invalid[3] = 1;
    assert.throws(() => createSkeletonSignatureDescriptor(new Int16Array([-1]), invalid), RangeError);
    const parents = new Int16Array(1024);
    parents[0] = -1;
    for (let joint = 1; joint < parents.length; joint += 1)
        parents[joint] = joint - 1;
    const descriptor = createSkeletonSignatureDescriptor(parents, matrices(new Array(1024).fill([0, 1, 0])));
    assert.equal(descriptor.jointCount, 1024);
    destroySkeletonSignatureDescriptor(descriptor);
});
test("ADB-033 contains adapter failure and close during hashing", async () => {
    const descriptor = createSkeletonSignatureDescriptor(new Int16Array([-1]), matrices([[0, 0, 0]]));
    await assert.rejects(deriveSkeletonSignatures(descriptor, async () => new Uint8Array(31)), RangeError);
    let resume;
    const pending = deriveSkeletonSignatures(descriptor, () => new Promise(resolve => { resume = resolve; }));
    await Promise.resolve();
    destroySkeletonSignatureDescriptor(descriptor);
    resume(new Uint8Array(32));
    await assert.rejects(pending, TypeError);
    destroySkeletonSignatureDescriptor(descriptor);
    assert.throws(() => mapSkeletonRebase(descriptor, descriptor, new Uint16Array(1)), TypeError);
    assert.throws(() => destroySkeletonSignatureDescriptor(Object.freeze({})), TypeError);
});
