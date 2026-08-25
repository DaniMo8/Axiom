import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { abortNativeProjectV2BlobSetBinding, bindNativeProjectV2BlobSetOwner,
    consumeNativeProjectV2BlobSetBinding, copyNativeProjectV2BlobBytes, destroyNativeProjectV2BlobSetOwner,
    issueNativeProjectV2BlobSetOwner, type NativeBlobChunkHasherFactory,
    type NativeProjectV2BlobInput } from "./native-project-v2-blob-set-owner.ts";

const project = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", frozen = Object.freeze;
const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const hasher: NativeBlobChunkHasherFactory = () => { const state = createHash("sha256"); return {
    update: chunk => { state.update(chunk); }, digest: () => state.digest("hex") }; };
const authored = (bytes: Uint8Array, sourceId: string): NativeProjectV2BlobInput => frozen({ bytes, sha256: digest(bytes),
    byteLength: bytes.byteLength, mime: "application/octet-stream", role: "authored" as const,
    provenance: frozen({ classification: "authored" as const, sourceId, sourceHash: digest(bytes) }) });
const derived = (bytes: Uint8Array, sourceId: string): NativeProjectV2BlobInput => frozen({ bytes, sha256: digest(bytes),
    byteLength: bytes.byteLength, mime: "image/png", role: "derived" as const,
    provenance: frozen({ classification: "derived" as const, recipeId: `recipe:${sourceId}`, recipeVersion: 1,
        toolId: "axiom:baker", toolVersion: "1.0.0", inputDigest: digest(bytes) }) });
const corpus = () => frozen([authored(new Uint8Array([1, 2, 3]), "source:a"), derived(new Uint8Array([4, 5, 6, 7]), "b")]);
const reachable = (values: readonly NativeProjectV2BlobInput[]) => frozen(values.map(value => value.sha256).reverse());

test("BlobSetOwner owns exact bytes, sorted reachability, metadata, provenance, and one-use transfer", async () => {
    const values = corpus(), owner = await issueNativeProjectV2BlobSetOwner(project, 4, reachable(values), values, hasher);
    assert.equal(owner.count, 2); assert.equal(owner.totalBytes, 7); assert.match(owner.setDigest, /^[0-9a-f]{64}$/u);
    const binding = bindNativeProjectV2BlobSetOwner(owner, project, 4, reachable(values), owner.setDigest);
    const consumed = consumeNativeProjectV2BlobSetBinding(owner, binding);
    assert.equal(owner.consumed, true); assert.equal(consumed.consumed, true);
    assert.deepEqual(copyNativeProjectV2BlobBytes(consumed, values[0].sha256), values[0].bytes);
    assert.throws(() => copyNativeProjectV2BlobBytes(owner, values[0].sha256), /consumed-source/u);
    destroyNativeProjectV2BlobSetOwner(owner);
    assert.deepEqual(copyNativeProjectV2BlobBytes(consumed, values[0].sha256), values[0].bytes);
    assert.throws(() => consumeNativeProjectV2BlobSetBinding(owner, binding), /replayed|unavailable/u);
});

test("BlobSetOwner snapshots mutation and transfer detachment before asynchronous hashing", async () => {
    const bytes = new Uint8Array([9, 8, 7, 6]), value = authored(bytes, "source:mutable"), values = frozen([value]);
    const pending = issueNativeProjectV2BlobSetOwner(project, 1, reachable(values), values, hasher);
    bytes.fill(0); structuredClone(bytes.buffer, { transfer: [bytes.buffer] });
    const owner = await pending, binding = bindNativeProjectV2BlobSetOwner(owner, project, 1, reachable(values), owner.setDigest);
    const consumed = consumeNativeProjectV2BlobSetBinding(owner, binding);
    assert.deepEqual([...copyNativeProjectV2BlobBytes(consumed, value.sha256)!], [9, 8, 7, 6]);
});

test("BlobSetOwner rejects missing, extra, duplicate, collision, and byte/hash disagreement", async () => {
    const values = corpus();
    await assert.rejects(issueNativeProjectV2BlobSetOwner(project, 1, frozen([values[0].sha256]), values, hasher), /missing or extra/u);
    await assert.rejects(issueNativeProjectV2BlobSetOwner(project, 1, frozen([...reachable(values), "f".repeat(64)]), values, hasher), /missing or extra/u);
    await assert.rejects(issueNativeProjectV2BlobSetOwner(project, 1, frozen([values[0].sha256, values[0].sha256]),
        frozen([values[0], values[0]]), hasher), /reachable.*duplicated/u);
    const collision = frozen({ ...values[1], sha256: values[0].sha256 });
    await assert.rejects(issueNativeProjectV2BlobSetOwner(project, 1, frozen([values[0].sha256, values[0].sha256]),
        frozen([values[0], collision]), hasher), /reachable.*duplicated/u);
    const mismatch = frozen({ ...values[0], bytes: new Uint8Array([99, 2, 3]) });
    await assert.rejects(issueNativeProjectV2BlobSetOwner(project, 1, frozen([values[0].sha256]), frozen([mismatch]), hasher), /disagrees/u);
});

test("BlobSetOwner bind and consume failures are atomic and abort restores binding availability", async () => {
    const values = corpus(), owner = await issueNativeProjectV2BlobSetOwner(project, 7, reachable(values), values, hasher);
    assert.throws(() => bindNativeProjectV2BlobSetOwner(owner, project, 8, reachable(values), owner.setDigest), /fence/u);
    assert.equal(owner.consumed, false);
    const first = bindNativeProjectV2BlobSetOwner(owner, project, 7, reachable(values), owner.setDigest);
    assert.throws(() => consumeNativeProjectV2BlobSetBinding(owner, frozen({})), /foreign|unavailable/u);
    assert.equal(owner.consumed, false);
    abortNativeProjectV2BlobSetBinding(owner, first);
    const second = bindNativeProjectV2BlobSetOwner(owner, project, 7, reachable(values), owner.setDigest);
    consumeNativeProjectV2BlobSetBinding(owner, second);
});

test("BlobSetOwner rejects forged owners and hostile accessors without invocation", async () => {
    let invoked = false;
    const foreign = Object.defineProperty({}, "setDigest", { get: () => { invoked = true; return "a".repeat(64); } });
    assert.throws(() => bindNativeProjectV2BlobSetOwner(foreign as never, project, 1, frozen([]), "a".repeat(64)), /foreign/u);
    assert.equal(invoked, false);
    const bytes = new Uint8Array([1]), base = authored(bytes, "source:hostile");
    const hostile = Object.freeze(Object.defineProperty({ ...base }, "byteLength", { enumerable: true,
        get: () => { invoked = true; return 1; } }));
    await assert.rejects(issueNativeProjectV2BlobSetOwner(project, 1, frozen([base.sha256]), frozen([hostile]), hasher), /fields/u);
    assert.equal(invoked, false);
});

test("BlobSetOwner rejects reachable and input array index accessors with getter-count zero", async () => {
    let reachableGets = 0, inputGets = 0;
    const value = authored(new Uint8Array([1, 4, 9]), "source:array-accessor");
    const hostileReachable = [value.sha256];
    Object.defineProperty(hostileReachable, "0", { enumerable: true, configurable: false,
        get: () => { reachableGets += 1; return value.sha256; } });
    Object.freeze(hostileReachable);
    await assert.rejects(issueNativeProjectV2BlobSetOwner(project, 1, hostileReachable,
        frozen([value]), hasher), /data properties/u);
    assert.equal(reachableGets, 0);
    const hostileInputs = [value];
    Object.defineProperty(hostileInputs, "0", { enumerable: true, configurable: false,
        get: () => { inputGets += 1; return value; } });
    Object.freeze(hostileInputs);
    await assert.rejects(issueNativeProjectV2BlobSetOwner(project, 1, frozen([value.sha256]),
        hostileInputs, hasher), /data properties/u);
    assert.equal(inputGets, 0);
});

test("BlobSetOwner never lends mutable private byte views to the asynchronous hasher", async () => {
    const bytes = new Uint8Array([11, 12, 13]), value = authored(bytes, "source:adapter-isolation"), values = frozen([value]);
    const retaining: Uint8Array[] = [], destructiveHasher: NativeBlobChunkHasherFactory = () => {
        const state = createHash("sha256"); return { update: async chunk => { state.update(chunk); retaining.push(chunk); chunk.fill(255); },
            digest: () => state.digest("hex") };
    };
    const owner = await issueNativeProjectV2BlobSetOwner(project, 1, reachable(values), values, destructiveHasher);
    for (const retained of retaining) retained.fill(0);
    const consumed = consumeNativeProjectV2BlobSetBinding(owner,
        bindNativeProjectV2BlobSetOwner(owner, project, 1, reachable(values), owner.setDigest));
    assert.deepEqual([...copyNativeProjectV2BlobBytes(consumed, value.sha256)!], [11, 12, 13]);
});

test("BlobSetOwner returns copies and destruction invalidates the consumed owner without aliasing", async () => {
    const values = corpus(), source = await issueNativeProjectV2BlobSetOwner(project, 2, reachable(values), values, hasher);
    const consumed = consumeNativeProjectV2BlobSetBinding(source,
        bindNativeProjectV2BlobSetOwner(source, project, 2, reachable(values), source.setDigest));
    const copy = copyNativeProjectV2BlobBytes(consumed, values[0].sha256)!; copy[0] = 255;
    assert.equal(copyNativeProjectV2BlobBytes(consumed, values[0].sha256)![0], 1);
    destroyNativeProjectV2BlobSetOwner(consumed); destroyNativeProjectV2BlobSetOwner(consumed);
    assert.throws(() => copyNativeProjectV2BlobBytes(consumed, values[0].sha256), /destroyed/u);
});
