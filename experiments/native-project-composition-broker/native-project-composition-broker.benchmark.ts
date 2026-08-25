import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { canonicalizeProjectValue } from "../../src/project/project-canonical.ts";
import { sha256ProjectBytes } from "../../src/project/project-digest.ts";
import { createDomainSnapshotOwner, type DomainSnapshotName } from "../native-domain-snapshot-owner/native-domain-snapshot-owner.ts";
import { issueNativeProjectV2BlobSetOwner, type NativeBlobChunkHasherFactory } from "../native-project-snapshot-v2/native-project-v2-blob-set-owner.ts";
import { commitNativeProjectComposition, copyComposedProjectDocumentBytes, inspectNativeProjectComposition,
    prepareNativeProjectComposition, releaseNativeProjectComposition } from "./native-project-composition-broker.ts";

const project = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", frozen = Object.freeze;
const ids = { game: "01890f71-7b2c-7cc8-98c4-dc0c0c07398f", scene: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f",
    asset: "a".repeat(32), data: "items:weapons" } as const;
const kinds = { game: "game-document", scene: "scene", asset: "asset", data: "data-schema" } as const;
const limits = { maximumDepth: 16, maximumNodes: 10000, maximumStringCodeUnits: 10000, maximumOutputBytes: 1000000 };
const sha = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const hasher: NativeBlobChunkHasherFactory = () => { const state = createHash("sha256"); return {
    update: chunk => { state.update(chunk); }, digest: () => state.digest("hex") }; };
async function domainOwner(domain: DomainSnapshotName) {
    const bytes = new TextEncoder().encode(canonicalizeProjectValue({ domain }, limits));
    return createDomainSnapshotOwner({ projectId: project, domain, revision: 5, generation: 4,
        rootIds: [{ kind: kinds[domain], value: ids[domain] }], documents: [{ id: { kind: kinds[domain], value: ids[domain] },
            schemaId: `axiom:${domain}`, schemaVersion: 1, revision: 5, generation: 4,
            payloadHash: await sha256ProjectBytes(bytes, sha), byteLength: bytes.byteLength, canonicalBytes: bytes }],
        schemas: [{ schemaId: `axiom:${domain}`, schemaVersion: 1, domain, documentKinds: [kinds[domain]] }] }, sha);
}
const owners = await Promise.all((["game", "scene", "asset", "data"] as const).map(domain => domainOwner(domain)));
const blobBytes = new Uint8Array([1, 2, 3]), blobHash = createHash("sha256").update(blobBytes).digest("hex");
const blobInput = frozen({ bytes: blobBytes, sha256: blobHash, byteLength: 3, mime: "application/octet-stream",
    role: "authored" as const, provenance: frozen({ classification: "authored" as const,
        sourceId: "source:test", sourceHash: blobHash }) });
const blobOwner = await issueNativeProjectV2BlobSetOwner(project, 5, frozen([blobHash]), frozen([blobInput]), hasher);
const request = () => ({ projectId: project, projectRevision: 6, projectGeneration: 5,
    domains: owners.map(owner => ({ owner, expectedDomain: owner.domain,
        expectedRevision: owner.revision, expectedGeneration: owner.generation,
        expectedIndexDigest: owner.indexDigest })), blobOwner, expectedBlobGeneration: 5,
    expectedBlobSetDigest: blobOwner.setDigest, expectedReachableBlobDigests: frozen([blobHash]), failAfterDomainReservation: false });
const samples = [], operations = 1000;
for (let run = 0; run < 20; run++) {
    const started = performance.now();
    for (let index = 0; index < operations; index++) {
        const prepared = prepareNativeProjectComposition(request()); releaseNativeProjectComposition(prepared);
    }
    samples.push((performance.now() - started) / operations);
}
const prepared = prepareNativeProjectComposition(request()), started = performance.now();
const composed = commitNativeProjectComposition(prepared), commitMs = performance.now() - started;
const warm = [], warmOperations = 10000;
for (let run = 0; run < 20; run++) {
    const began = performance.now();
    for (let index = 0; index < warmOperations; index++) {
        inspectNativeProjectComposition(composed);
        copyComposedProjectDocumentBytes(composed, "game", { kind: "game-document", value: ids.game });
    }
    warm.push((performance.now() - began) / (warmOperations * 2));
}
const p95 = (values: number[]) => [...values].sort((left, right) => left - right)[Math.ceil(values.length * .95) - 1]!;
console.log(JSON.stringify({ format: "AXPROJECTCOMPOSITIONBROKERBENCH1", status: "preliminary-unregistered",
    corpus: { domains: 4, documents: 4, blobs: 1 }, samples: 20,
    p95Ms: { prepareAndReleasePerOperation: p95(samples), warmInspectOrCopiedLookupPerOperation: p95(warm) },
    oneCommitMs: commitMs, exclusions: ["subordinate creation", "hashing", "typed closure", "schema enumeration",
        "worker", "cancellation", "memory", "fresh-process", "cross-platform"] }, null, 2));
