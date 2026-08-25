import { performance } from "node:perf_hooks";
import { canonicalizeProjectValue } from "../../src/project/project-canonical.ts";
import { sha256ProjectBytes } from "../../src/project/project-digest.ts";
import { consumeDomainSnapshotReservation, createDomainSnapshotOwner, domainSnapshotDocumentBytes,
    inspectDomainSnapshotOwner, reserveDomainSnapshotOwners } from "./native-domain-snapshot-owner.ts";

const project = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", scene = "01890f72-7b2c-7cc8-98c4-dc0c0c07398f";
const limits = { maximumDepth: 128, maximumNodes: 4000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 };
const sha = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const p95 = (values: readonly number[]) => [...values].sort((left, right) => left - right)[Math.ceil(values.length * .95) - 1]!;
const uuid = (index: number) => `00000000-0000-4000-8000-${index.toString(16).padStart(12, "0")}`;

async function corpus(count: number) {
    const bytes = new TextEncoder().encode(canonicalizeProjectValue({ enabled: true, tags: ["benchmark"] }, limits));
    const payloadHash = await sha256ProjectBytes(bytes, sha), documents = [{ id: { kind: "scene", value: scene }, schemaId: "axiom:scene",
        schemaVersion: 1, revision: 10, generation: 10, payloadHash, byteLength: bytes.byteLength, canonicalBytes: bytes }];
    for (let index = 1; index < count; index++) documents.push({ id: { kind: index % 2 === 0 ? "entity" : "component", value: uuid(index) },
        schemaId: "axiom:scene-node", schemaVersion: 1, revision: 10, generation: 10,
        payloadHash, byteLength: bytes.byteLength, canonicalBytes: bytes } as never);
    return { projectId: project, domain: "scene", revision: 10, generation: 10,
        rootIds: [{ kind: "scene", value: scene }], documents, schemas: [
            { schemaId: "axiom:scene", schemaVersion: 1, domain: "scene", documentKinds: ["scene"] },
            { schemaId: "axiom:scene-node", schemaVersion: 1, domain: "scene", documentKinds: ["entity", "component"] }
        ] };
}

const results = [];
for (const count of [1000, 10000]) {
    const input = await corpus(count), samples = count === 1000 ? 10 : 3;
    const creation: number[] = [], warm: number[] = [], reservation: number[] = [];
    for (let sample = 0; sample < samples; sample++) {
        let started = performance.now(); const owner = await createDomainSnapshotOwner(input, sha);
        creation.push(performance.now() - started);
        started = performance.now();
        for (let index = 1; index <= 4096; index++)
            domainSnapshotDocumentBytes(owner, { kind: index % 2 === 0 ? "entity" : "component", value: uuid(index % count || 1) });
        warm.push((performance.now() - started) / 4096);
        const inspection = inspectDomainSnapshotOwner(owner, { projectId: owner.projectId, domain: owner.domain,
            revision: owner.revision, generation: owner.generation, indexDigest: owner.indexDigest });
        started = performance.now(); const reserved = reserveDomainSnapshotOwners([{ owner, inspection }]);
        consumeDomainSnapshotReservation(reserved); reservation.push(performance.now() - started);
    }
    results.push({ documents: count, canonicalPayloadBytesPerDocument: input.documents[0]!.byteLength, samples,
        p95Ms: { createAndHashOwner: p95(creation), reserveAndConsumeWithIndependentByteCopies: p95(reservation),
            warmLookupPerOperation: p95(warm) } });
}
console.log(JSON.stringify({ format: "AXDOMAINSNAPSHOTOWNERBENCH1", status: "preliminary-unregistered",
    sampling: "same-process repeated corpus; source construction excluded; identical small canonical payloads; no worker or memory evidence",
    results }, null, 2));
