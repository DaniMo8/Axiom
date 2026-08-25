import assert from "node:assert/strict";
import test from "node:test";
import { canonicalizeProjectValue } from "../../src/project/project-canonical.ts";
import { sha256ProjectBytes } from "../../src/project/project-digest.ts";
import { consumeDomainSnapshotReservation, createDomainSnapshotOwner, destroyDomainSnapshotOwner,
    domainSnapshotDocumentBytes, inspectDomainSnapshotOwner, releaseDomainSnapshotReservation,
    reserveDomainSnapshotOwners } from "./native-domain-snapshot-owner.ts";

const project = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", scene = "01890f72-7b2c-7cc8-98c4-dc0c0c07398f";
const entity = "01890f73-7b2c-4cc8-98c4-dc0c0c07398f", component = "01890f74-7b2c-4cc8-98c4-dc0c0c07398f";
const limits = { maximumDepth: 128, maximumNodes: 4000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 };
const sha = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const canonical = (value: unknown) => new TextEncoder().encode(canonicalizeProjectValue(value, limits));
async function document(id: { kind: "scene" | "entity" | "component"; value: string }, value: unknown, generation = 3) {
    const bytes = canonical(value);
    return { id, schemaId: id.kind === "scene" ? "axiom:scene" : "axiom:scene-node", schemaVersion: 1,
        revision: 4, generation, payloadHash: await sha256ProjectBytes(bytes, sha), byteLength: bytes.byteLength, canonicalBytes: bytes };
}
async function input() {
    return { projectId: project, domain: "scene", revision: 4, generation: 3,
        rootIds: [{ kind: "scene", value: scene }], documents: [
            await document({ kind: "component", value: component }, { enabled: true, type: "camera" }),
            await document({ kind: "scene", value: scene }, { name: "Start", roots: [entity] }),
            await document({ kind: "entity", value: entity }, { components: [component], name: "Player" })
        ], schemas: [
            { schemaId: "axiom:scene", schemaVersion: 1, domain: "scene", documentKinds: ["scene"] },
            { schemaId: "axiom:scene-node", schemaVersion: 1, domain: "scene", documentKinds: ["entity", "component"] }
        ] };
}
function fence(owner: Awaited<ReturnType<typeof createDomainSnapshotOwner>>) {
    return { projectId: owner.projectId, domain: owner.domain, revision: owner.revision,
        generation: owner.generation, indexDigest: owner.indexDigest };
}

test("DomainSnapshotOwner preserves exact canonical root and non-root document bytes", async () => {
    const source = await input(), before = source.documents.map(item => item.canonicalBytes.slice());
    const owner = await createDomainSnapshotOwner(source, sha);
    assert.equal(owner.rootCount, 1); assert.equal(owner.documentCount, 3);
    assert.deepEqual(domainSnapshotDocumentBytes(owner, { kind: "scene", value: scene }), before[1]);
    assert.deepEqual(domainSnapshotDocumentBytes(owner, { kind: "entity", value: entity }), before[2]);
    const inspection = inspectDomainSnapshotOwner(owner, fence(owner));
    const reservation = reserveDomainSnapshotOwners([{ owner, inspection }]);
    const [consumed] = consumeDomainSnapshotReservation(reservation);
    assert.deepEqual(consumed.roots.map(id => id.value), [scene]);
    assert.deepEqual(consumed.documents.map(item => item.canonicalBytes), [before[0], before[2], before[1]]);
    assert.throws(() => domainSnapshotDocumentBytes(owner, { kind: "scene", value: scene }), /consumed/u);
});

test("DomainSnapshotOwner recomputes payload digest and byte length", async () => {
    const badHash = await input(); badHash.documents[0]!.payloadHash = "0".repeat(64);
    await assert.rejects(createDomainSnapshotOwner(badHash, sha), /digest or length disagrees/u);
    const badLength = await input(); badLength.documents[1]!.byteLength += 1;
    await assert.rejects(createDomainSnapshotOwner(badLength, sha), /digest or length disagrees/u);
});

test("DomainSnapshotOwner rejects noncanonical bytes, unsupported schema/kind, missing roots and duplicate raw IDs", async () => {
    const noncanonical = await input(); noncanonical.documents[0]!.canonicalBytes = new TextEncoder().encode("{ \"enabled\":true}");
    await assert.rejects(createDomainSnapshotOwner(noncanonical, sha), /canonical/u);
    const schema = await input(); schema.documents[0]!.schemaVersion = 2;
    await assert.rejects(createDomainSnapshotOwner(schema, sha), /schema/u);
    const missing = await input(); missing.documents = missing.documents.filter(item => item.id.kind !== "scene");
    await assert.rejects(createDomainSnapshotOwner(missing, sha), /root does not resolve/u);
    const collision = await input(); collision.documents[0]!.id = { kind: "component", value: entity };
    await assert.rejects(createDomainSnapshotOwner(collision, sha), /identity/u);
});

test("DomainSnapshotOwner hostile scan never invokes object, array, or byte-property accessors", async () => {
    let invoked = 0;
    const objectAccessor = Object.defineProperty(await input(), "revision", { enumerable: true,
        get: () => { invoked++; return 4; } });
    await assert.rejects(createDomainSnapshotOwner(objectAccessor, sha), /fields/u); assert.equal(invoked, 0);
    const arrayAccessor = await input(); Object.defineProperty(arrayAccessor.documents, "0", { enumerable: true,
        get: () => { invoked++; return null; } });
    await assert.rejects(createDomainSnapshotOwner(arrayAccessor, sha), /data properties/u); assert.equal(invoked, 0);
    const bytesAccessor = await input(); Object.defineProperty(bytesAccessor.documents[0]!, "canonicalBytes", {
        enumerable: true, get: () => { invoked++; return new Uint8Array(); } });
    await assert.rejects(createDomainSnapshotOwner(bytesAccessor, sha), /fields/u); assert.equal(invoked, 0);
});

test("DomainSnapshotOwner rejects symbols, prototypes, sparse/adorned arrays, extra fields, and invalid UTF-8", async () => {
    await assert.rejects(createDomainSnapshotOwner({ ...await input(), [Symbol("hidden")]: true }, sha), /fields/u);
    const prototype = await input(); Object.setPrototypeOf(prototype, { inherited: true });
    await assert.rejects(createDomainSnapshotOwner(prototype, sha), /plain/u);
    const sparse = await input(); sparse.documents = new Array(2) as never;
    await assert.rejects(createDomainSnapshotOwner(sparse, sha), /sparse|data properties/u);
    const adorned = await input(); Object.defineProperty(adorned.rootIds, "note", { enumerable: false, value: true });
    await assert.rejects(createDomainSnapshotOwner(adorned, sha), /adorned/u);
    const extra = await input(); Object.defineProperty(extra.documents[0]!, "secret", { enumerable: false, value: "hidden" });
    await assert.rejects(createDomainSnapshotOwner(extra, sha), /fields/u);
    const utf8 = await input(); utf8.documents[0]!.canonicalBytes = new Uint8Array([0xc3, 0x28]);
    await assert.rejects(createDomainSnapshotOwner(utf8, sha), /UTF-8|encoded data/u);
});

test("DomainSnapshotOwner copies bytes before await and resists mutation/reentrant adapter observation", async () => {
    const source = await input(), expected = source.documents[0]!.canonicalBytes.slice();
    let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; });
    let calls = 0;
    const delayed = async (bytes: Uint8Array) => { calls++; await gate; return sha(bytes); };
    const pending = createDomainSnapshotOwner(source, delayed);
    source.documents[0]!.canonicalBytes.fill(32); release();
    const owner = await pending;
    assert.ok(calls >= 4);
    assert.deepEqual(domainSnapshotDocumentBytes(owner, { kind: "component", value: component }), expected);
});

test("DomainSnapshotOwner inspection failures and adapter failures consume or publish nothing", async () => {
    const source = await input();
    await assert.rejects(createDomainSnapshotOwner(source, async () => { throw new Error("injected digest failure"); }), /injected/u);
    const owner = await createDomainSnapshotOwner(source, sha);
    assert.throws(() => inspectDomainSnapshotOwner(owner, { ...fence(owner), revision: 3 }), /stale/u);
    assert.deepEqual(domainSnapshotDocumentBytes(owner, { kind: "scene", value: scene }), source.documents[1]!.canonicalBytes);
    const inspection = inspectDomainSnapshotOwner(owner, fence(owner));
    assert.throws(() => reserveDomainSnapshotOwners([{ owner: Object.freeze({ ...owner }), inspection }]), /foreign/u);
    assert.deepEqual(domainSnapshotDocumentBytes(owner, { kind: "scene", value: scene }), source.documents[1]!.canonicalBytes);
});

test("DomainSnapshotOwner rejects foreign, destroyed, replayed owner and inspection authority", async () => {
    const owner = await createDomainSnapshotOwner(await input(), sha);
    assert.throws(() => inspectDomainSnapshotOwner(Object.freeze({ ...owner }), fence(owner)), /foreign/u);
    const forgedInspection = Object.freeze(fence(owner));
    assert.throws(() => reserveDomainSnapshotOwners([{ owner, inspection: forgedInspection }]), /foreign/u);
    const inspection = inspectDomainSnapshotOwner(owner, fence(owner));
    const reservation = reserveDomainSnapshotOwners([{ owner, inspection }]);
    consumeDomainSnapshotReservation(reservation);
    assert.throws(() => consumeDomainSnapshotReservation(reservation), /closed/u);
    const destroyed = await createDomainSnapshotOwner(await input(), sha);
    destroyDomainSnapshotOwner(destroyed);
    assert.throws(() => inspectDomainSnapshotOwner(destroyed, fence(destroyed)), /destroyed/u);
});

test("DomainSnapshotOwner batch reservation is all-or-none and release restores every owner", async () => {
    const first = await createDomainSnapshotOwner(await input(), sha), second = await createDomainSnapshotOwner(await input(), sha);
    const firstInspection = inspectDomainSnapshotOwner(first, fence(first));
    const badSecondInspection = inspectDomainSnapshotOwner(second, fence(second));
    const badRequest = [{ owner: first, inspection: firstInspection },
        { owner: Object.freeze({ ...second }), inspection: badSecondInspection }];
    assert.throws(() => reserveDomainSnapshotOwners(badRequest), /foreign/u);
    assert.ok(domainSnapshotDocumentBytes(first, { kind: "scene", value: scene }));
    assert.ok(domainSnapshotDocumentBytes(second, { kind: "scene", value: scene }));

    const secondInspection = inspectDomainSnapshotOwner(second, fence(second));
    const reservation = reserveDomainSnapshotOwners([{ owner: first, inspection: firstInspection },
        { owner: second, inspection: secondInspection }]);
    assert.throws(() => domainSnapshotDocumentBytes(first, { kind: "scene", value: scene }), /reserved/u);
    assert.throws(() => destroyDomainSnapshotOwner(second), /reserved/u);
    releaseDomainSnapshotReservation(reservation);
    assert.ok(domainSnapshotDocumentBytes(first, { kind: "scene", value: scene }));
    assert.ok(domainSnapshotDocumentBytes(second, { kind: "scene", value: scene }));

    const retry = reserveDomainSnapshotOwners([{ owner: first, inspection: firstInspection },
        { owner: second, inspection: secondInspection }]);
    assert.equal(consumeDomainSnapshotReservation(retry).length, 2);
    assert.throws(() => domainSnapshotDocumentBytes(first, { kind: "scene", value: scene }), /consumed/u);
    assert.throws(() => domainSnapshotDocumentBytes(second, { kind: "scene", value: scene }), /consumed/u);
});

test("DomainSnapshotOwner canonical index is order-independent and revision/generation-bound", async () => {
    const firstInput = await input(), secondInput = await input(); secondInput.documents.reverse(); secondInput.schemas.reverse();
    const first = await createDomainSnapshotOwner(firstInput, sha), second = await createDomainSnapshotOwner(secondInput, sha);
    assert.equal(first.indexDigest, second.indexDigest);
    const future = await input(); future.generation = 5;
    await assert.rejects(createDomainSnapshotOwner(future, sha), /exceeds revision/u);
});
