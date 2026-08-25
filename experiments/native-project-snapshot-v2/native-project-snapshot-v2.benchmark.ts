import { performance } from "node:perf_hooks";
import { createNativeSnapshotDescriptorAuthority, decodeNativeProjectSnapshotV2,
    encodeNativeProjectSnapshotV2, validateNativeProjectSnapshotV2, computeNativeDomainIndexDigest } from "./native-project-snapshot-v2.ts";
import { destroyProjectV2DescriptorAuthority } from "../candidates/AX-REQ-20260824-PRJDOC01/candidate/project-v2-descriptor-authority.ts";

const project = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", game = "01890f71-7b2c-7cc8-98c4-dc0c0c07398f";
const scene = "01890f72-7b2c-7cc8-98c4-dc0c0c07398f";
const hash = (value: number) => value.toString(16).padStart(64, "0");
const sha = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const percentile95 = (samples: readonly number[]) => [...samples].sort((a, b) => a - b)[Math.ceil(samples.length * .95) - 1]!;

async function corpus(total: number) {
    const blobCount = Math.floor(total / 2), documentCount = total - blobCount, remaining = documentCount - 2;
    const assetCount = Math.floor(remaining / 2), dataCount = remaining - assetCount;
    const assetIds = Array.from({ length: assetCount }, (_, index) => ({ kind: "asset", value: (index + 1).toString(16).padStart(32, "0") }));
    const dataIds = Array.from({ length: dataCount }, (_, index) => ({ kind: "data-schema", value: `table:${index.toString(36)}` }));
    const authority = (revision: number, ids: readonly { kind: string; value: string }[], offset: number) => ({ revision,
        indexDigest: hash(offset), rootIds: ids, documents: ids.map((id, index) => ({ id,
            schemaId: `axiom:${id.kind}`, schemaVersion: 1, revision, payloadHash: hash(offset + index + 1),
            byteLength: 32 + index % 4096, blobIndexDigest: null, referenceIndexDigest: hash(999999) })) });
    const blobRecords = Array.from({ length: blobCount }, (_, index) => ({ sha256: hash(index + 1), byteLength: index % 4096 + 1,
        mime: ["application/octet-stream", "image/png", "audio/ogg", "model/gltf-binary"][index % 4],
        role: ["source", "authored", "derived"][index % 3] }));
    const value = { format: "AXPROJECTSNAPSHOT2", schemaVersion: 2, project: { id: project, revision: 10, parentCheckpointDigest: null },
        domains: { game: authority(10, [{ kind: "game-document", value: game }], 100),
            scene: authority(9, [{ kind: "scene", value: scene }], 200), asset: authority(8, assetIds, 300),
            data: authority(7, dataIds, 400) }, blobs: { generation: 4,
            totalBytes: blobRecords.reduce((sum, blob) => sum + blob.byteLength, 0), records: blobRecords },
        settings: { revision: 3, title: "Heterogeneous benchmark", slug: "heterogeneous-benchmark", entryGameId: game,
            startSceneId: scene, target: "web", quality: "balanced", offline: true },
        capabilities: { revision: 2, requirementRevision: 4, requirementDigest: hash(500), locks: [
            { contractId: "AX-PRJ-127", version: "2.0.0", evidenceHash: hash(501) },
            { contractId: "AX-PRJ-191", version: "1.0.0", evidenceHash: hash(502) }
        ] }, references: { digest: hash(600), domainRevisions: { game: 10, scene: 9, asset: 8, data: 7 } },
        migration: { sourceSchemaVersion: 2, sourceHash: null, migrationReceiptDigest: null } };
    for (const name of ["game", "scene", "asset", "data"] as const)
        value.domains[name].indexDigest = await computeNativeDomainIndexDigest(value.domains[name] as never, sha);
    return value;
}

const results = [];
for (const total of [1000, 10000, 100000]) {
    const input = await corpus(total), iterations = total === 1000 ? 10 : total === 10000 ? 5 : 1;
    const validation: number[] = [], encoding: number[] = [], decoding: number[] = [], descriptor: number[] = [];
    const bytes = await encodeNativeProjectSnapshotV2(input, sha);
    for (let index = 0; index < iterations; index++) {
        let started = performance.now(); await validateNativeProjectSnapshotV2(input, sha); validation.push(performance.now() - started);
        started = performance.now(); await encodeNativeProjectSnapshotV2(input, sha); encoding.push(performance.now() - started);
        started = performance.now(); await decodeNativeProjectSnapshotV2(bytes, sha); decoding.push(performance.now() - started);
        started = performance.now(); const owner = await createNativeSnapshotDescriptorAuthority(input, sha);
        descriptor.push(performance.now() - started); destroyProjectV2DescriptorAuthority(owner);
    }
    results.push({ totalRecords: total, documents: Math.ceil(total / 2), blobs: Math.floor(total / 2), iterations,
        canonicalBytes: bytes.byteLength, p95Ms: { hostileValidation: percentile95(validation), canonicalEncode: percentile95(encoding),
            canonicalDecodeAndReencodeVerification: percentile95(decoding), nativeValidationAndNominalDescriptorAuthority: percentile95(descriptor) } });
}
console.log(JSON.stringify({ format: "AXPROJECTSNAPSHOT2BENCH1", status: "preliminary-unregistered",
    sampling: "same-process heterogeneous 50/50 document/blob corpus; no I/O, payload hashing, transaction, or publication", results }, null, 2));
