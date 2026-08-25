import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { canonicalizeProjectValue } from "../../src/project/project-canonical.ts";
import { sha256ProjectBytes } from "../../src/project/project-digest.ts";
import { createDomainSnapshotOwner, destroyDomainSnapshotOwner, domainSnapshotDocumentBytes,
    commitDomainSnapshotReservationForBroker,
    type DomainSnapshotName, type DomainSnapshotOwnerCandidate } from "../native-domain-snapshot-owner/native-domain-snapshot-owner.ts";
import { abortNativeProjectV2BlobSetBinding, bindNativeProjectV2BlobSetOwner, destroyNativeProjectV2BlobSetOwner,
    commitNativeProjectV2BlobSetBindingForBroker, issueNativeProjectV2BlobSetOwner,
    type NativeBlobChunkHasherFactory } from "../native-project-snapshot-v2/native-project-v2-blob-set-owner.ts";
import { commitNativeProjectComposition, copyComposedProjectBlobBytes, copyComposedProjectDocumentBytes,
    destroyNativeProjectComposition, inspectNativeProjectComposition, prepareNativeProjectComposition,
    releaseNativeProjectComposition } from "./native-project-composition-broker.ts";

const project = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", frozen = Object.freeze;
const ids = { game: "01890f71-7b2c-7cc8-98c4-dc0c0c07398f", scene: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f",
    asset: "a".repeat(32), data: "items:weapons" } as const;
const kinds = { game: "game-document", scene: "scene", asset: "asset", data: "data-schema" } as const;
const limits = { maximumDepth: 32, maximumNodes: 10000, maximumStringCodeUnits: 10000, maximumOutputBytes: 1000000 };
const sha = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const hasher: NativeBlobChunkHasherFactory = () => { const state = createHash("sha256"); return {
    update: chunk => { state.update(chunk); }, digest: () => state.digest("hex") }; };

async function domainOwner(domain: DomainSnapshotName, projectId = project): Promise<DomainSnapshotOwnerCandidate> {
    const bytes = new TextEncoder().encode(canonicalizeProjectValue({ domain, value: 1 }, limits));
    return createDomainSnapshotOwner({ projectId, domain, revision: 5, generation: 4,
        rootIds: [{ kind: kinds[domain], value: ids[domain] }], documents: [{ id: { kind: kinds[domain], value: ids[domain] },
            schemaId: `axiom:${domain}`, schemaVersion: 1, revision: 5, generation: 4,
            payloadHash: await sha256ProjectBytes(bytes, sha), byteLength: bytes.byteLength, canonicalBytes: bytes }],
        schemas: [{ schemaId: `axiom:${domain}`, schemaVersion: 1, domain, documentKinds: [kinds[domain]] }] }, sha);
}
async function blobOwner(projectId = project) {
    const bytes = new Uint8Array([1, 2, 3]), hash = digest(bytes), input = frozen({ bytes, sha256: hash,
        byteLength: 3, mime: "application/octet-stream", role: "authored" as const,
        provenance: frozen({ classification: "authored" as const, sourceId: "source:test", sourceHash: hash }) });
    return { owner: await issueNativeProjectV2BlobSetOwner(projectId, 5, frozen([hash]), frozen([input]), hasher), hash, bytes };
}
async function fixture() {
    const owners = await Promise.all((["game", "scene", "asset", "data"] as const)
        .map(domain => domainOwner(domain))), blob = await blobOwner();
    const request = (overrides: Record<string, unknown> = {}) => ({ projectId: project, projectRevision: 6, projectGeneration: 5,
        domains: owners.map(owner => ({ owner, expectedDomain: owner.domain,
            expectedRevision: owner.revision, expectedGeneration: owner.generation,
            expectedIndexDigest: owner.indexDigest })), blobOwner: blob.owner, expectedBlobGeneration: 5,
        expectedBlobSetDigest: blob.owner.setDigest, expectedReachableBlobDigests: frozen([blob.hash]),
        failAfterDomainReservation: false, ...overrides });
    return { owners, blob, request };
}

test("composition broker jointly commits four domains and BlobSet into nominal authority", async () => {
    const value = await fixture(), prepared = prepareNativeProjectComposition(value.request());
    const owner = commitNativeProjectComposition(prepared), binding = inspectNativeProjectComposition(owner);
    assert.equal(binding.projectId, project); assert.equal(binding.documentCount, 4); assert.equal(binding.blobCount, 1);
    assert.deepEqual(Object.keys(binding.domainIndexDigests).sort(), ["asset", "data", "game", "scene"]);
    assert.ok(copyComposedProjectDocumentBytes(owner, "game", { kind: "game-document", value: ids.game }));
    assert.deepEqual(copyComposedProjectBlobBytes(owner, value.blob.hash), value.blob.bytes);
    assert.throws(() => inspectNativeProjectComposition(frozen({})), /foreign/u);
    assert.throws(() => commitNativeProjectComposition(prepared), /committed/u);
    destroyNativeProjectComposition(owner); destroyNativeProjectComposition(owner);
    assert.throws(() => inspectNativeProjectComposition(owner), /destroyed/u);
});

test("joint commit and trusted subordinate flips contain no post-transition allocation or throwing preflight", () => {
    const broker = commitNativeProjectComposition.toString();
    assert.equal(/new\s|Object\.freeze|Object\.fromEntries|\.map\(|\.reduce\(|compositions\.set/u.test(broker), false);
    const domain = commitDomainSnapshotReservationForBroker.toString();
    assert.equal(/new\s|Object\.|\.map\(|\.slice\(|throw\s|assertDomain/u.test(domain), false);
    const blob = commitNativeProjectV2BlobSetBindingForBroker.toString();
    assert.equal(/new\s|Object\.|\.map\(|\.slice\(|throw\s|assertNative/u.test(blob), false);
    assert.match(broker, /assertDomainSnapshotReservationReady[\s\S]*assertNativeProjectV2BlobSetBindingReady[\s\S]*commitDomain/u);
});

test("late invalid BlobSet binding releases every reserved domain owner", async () => {
    const value = await fixture();
    assert.throws(() => prepareNativeProjectComposition(value.request({ expectedBlobSetDigest: "f".repeat(64) })), /fence/u);
    for (const owner of value.owners)
        assert.ok(domainSnapshotDocumentBytes(owner, { kind: kinds[owner.domain], value: ids[owner.domain] }));
    const binding = bindNativeProjectV2BlobSetOwner(value.blob.owner, project, 5, frozen([value.blob.hash]), value.blob.owner.setDigest);
    abortNativeProjectV2BlobSetBinding(value.blob.owner, binding);
});

test("injected throw after domain reservation releases all domains and leaves BlobSet live", async () => {
    const value = await fixture();
    assert.throws(() => prepareNativeProjectComposition(value.request({ failAfterDomainReservation: true })), /injected late/u);
    for (const owner of value.owners)
        assert.ok(domainSnapshotDocumentBytes(owner, { kind: kinds[owner.domain], value: ids[owner.domain] }));
    const binding = bindNativeProjectV2BlobSetOwner(value.blob.owner, project, 5, frozen([value.blob.hash]), value.blob.owner.setDigest);
    abortNativeProjectV2BlobSetBinding(value.blob.owner, binding);
});

test("late-invalid fourth domain and duplicate domains reserve or consume none", async () => {
    const value = await fixture(), foreign = await domainOwner("data", "01890f79-7b2c-7cc8-98c4-dc0c0c07398f");
    const late = value.request(); late.domains[3] = { owner: foreign, expectedDomain: "data", expectedRevision: foreign.revision,
        expectedGeneration: foreign.generation, expectedIndexDigest: foreign.indexDigest };
    assert.throws(() => prepareNativeProjectComposition(late), /relationship|fence/u);
    for (const owner of value.owners)
        assert.ok(domainSnapshotDocumentBytes(owner, { kind: kinds[owner.domain], value: ids[owner.domain] }));
    const duplicate = value.request(); duplicate.domains[3] = duplicate.domains[2]!;
    assert.throws(() => prepareNativeProjectComposition(duplicate), /relationship|incomplete/u);
    for (const owner of value.owners)
        assert.ok(domainSnapshotDocumentBytes(owner, { kind: kinds[owner.domain], value: ids[owner.domain] }));
});

test("release-all restores every source and replay is rejected", async () => {
    const value = await fixture(), prepared = prepareNativeProjectComposition(value.request());
    releaseNativeProjectComposition(prepared);
    assert.throws(() => releaseNativeProjectComposition(prepared), /released/u);
    for (const owner of value.owners)
        assert.ok(domainSnapshotDocumentBytes(owner, { kind: kinds[owner.domain], value: ids[owner.domain] }));
    const retry = prepareNativeProjectComposition(value.request()); releaseNativeProjectComposition(retry);
});

test("destroyed and forged subordinate/preparation owners fail without partial consumption", async () => {
    const value = await fixture(); destroyDomainSnapshotOwner(value.owners[2]!);
    assert.throws(() => prepareNativeProjectComposition(value.request()), /destroyed/u);
    assert.ok(domainSnapshotDocumentBytes(value.owners[0]!, { kind: "game-document", value: ids.game }));
    assert.throws(() => commitNativeProjectComposition(frozen({})), /foreign/u);
    const fresh = await fixture(); destroyNativeProjectV2BlobSetOwner(fresh.blob.owner);
    assert.throws(() => prepareNativeProjectComposition(fresh.request()), /destroyed|live/u);
    for (const owner of fresh.owners)
        assert.ok(domainSnapshotDocumentBytes(owner, { kind: kinds[owner.domain], value: ids[owner.domain] }));
});

test("composition broker hostile domain array accessors are never invoked", async () => {
    const value = await fixture(), request = value.request(); let invoked = false;
    Object.defineProperty(request.domains, "3", { enumerable: true, get: () => { invoked = true; return null; } });
    assert.throws(() => prepareNativeProjectComposition(request), /data properties/u); assert.equal(invoked, false);
    for (const owner of value.owners)
        assert.ok(domainSnapshotDocumentBytes(owner, { kind: kinds[owner.domain], value: ids[owner.domain] }));
});

test("composition broker never reads scalar accessors from forged subordinate owners", async () => {
    const value = await fixture(); let invoked = false;
    const forgedDomain = Object.defineProperty({}, "domain", { get: () => { invoked = true; return "data"; } });
    const domainRequest = value.request(); domainRequest.domains[3] = { ...domainRequest.domains[3]!, owner: forgedDomain as never };
    assert.throws(() => prepareNativeProjectComposition(domainRequest), /foreign/u); assert.equal(invoked, false);
    for (const owner of value.owners)
        assert.ok(domainSnapshotDocumentBytes(owner, { kind: kinds[owner.domain], value: ids[owner.domain] }));
    const forgedBlob = Object.defineProperty({}, "projectId", { get: () => { invoked = true; return project; } });
    const blobRequest = value.request({ blobOwner: forgedBlob });
    assert.throws(() => prepareNativeProjectComposition(blobRequest), /foreign/u); assert.equal(invoked, false);
    for (const owner of value.owners)
        assert.ok(domainSnapshotDocumentBytes(owner, { kind: kinds[owner.domain], value: ids[owner.domain] }));
});
