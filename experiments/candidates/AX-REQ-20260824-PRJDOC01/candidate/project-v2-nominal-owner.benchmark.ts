import { spawnSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { argv, execPath } from "node:process";
import { createProjectV2DescriptorAuthorityFromManifestOwner,
    destroyProjectV2DescriptorAuthority, projectV2BlobDescriptor,
    projectV2DescriptorDomain, projectV2DocumentDescriptor,
    type ProjectV2BlobDescriptorCandidate,
    type ProjectV2DocumentDescriptorCandidate } from "./project-v2-descriptor-authority.ts";
import { issueProjectV2NominalManifestOwner } from "./project-v2-nominal-manifest-owner.ts";

type Ratio = "90:10" | "50:50" | "10:90";
const projectId = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f";
const gameId = "01890f71-7b2c-7cc8-98c4-dc0c0c07398f";
const sceneId = "01890f72-7b2c-7cc8-98c4-dc0c0c07398f";
const hash = (value: number): string => value.toString(16).padStart(64, "0");
const assetId = (value: number): string => value.toString(16).padStart(32, "0");

function corpus(total: number, ratio: Ratio) {
    const documentFraction = ratio === "90:10" ? .9 : ratio === "50:50" ? .5 : .1;
    const documentCount = Math.max(4, Math.floor(total * documentFraction));
    const blobCount = total - documentCount;
    const remaining = documentCount - 2;
    const assetCount = Math.floor(remaining / 2), dataCount = remaining - assetCount;
    const assets = Array.from({ length: assetCount }, (_, index) =>
        Object.freeze({ kind: "asset" as const, value: assetId(index + 1) }));
    const data = Array.from({ length: dataCount }, (_, index) =>
        Object.freeze({ kind: "data-schema" as const, value: `table:${index.toString(36)}` }));
    const roots = [Object.freeze({ kind: "game-document" as const, value: gameId }),
        Object.freeze({ kind: "scene" as const, value: sceneId }), ...assets, ...data];
    const documents: ProjectV2DocumentDescriptorCandidate[] = roots.map((id, index) => Object.freeze({
        id, payloadHash: hash(total + blobCount + index + 1), revision: index % 17
    }));
    documents.reverse();
    const mimes = ["application/octet-stream", "image/png", "model/gltf-binary", "audio/ogg"];
    const blobs: ProjectV2BlobDescriptorCandidate[] = Array.from({ length: blobCount }, (_, index) => Object.freeze({
        sha256: hash(index + 1), byteLength: (index % 8191) + 1, mime: mimes[index % mimes.length]!
    }));
    const totalBytes = blobs.reduce((sum, blob) => sum + blob.byteLength, 0);
    blobs.reverse();
    const manifest = Object.freeze({ magic: "AXIOM_MANIFEST" as const, schemaVersion: 2 as const,
        projectId, projectRevision: 16, game: Object.freeze({ rootIds: Object.freeze([roots[0]!]) }),
        scene: Object.freeze({ rootIds: Object.freeze([roots[1]!]) }),
        asset: Object.freeze({ rootIds: Object.freeze(assets) }), data: Object.freeze({ rootIds: Object.freeze(data) }),
        blobAuthority: Object.freeze({ algorithm: "sha256" as const,
            blobIds: Object.freeze(Array.from({ length: blobCount }, (_, index) => hash(index + 1))), totalBytes }),
        buildSettings: Object.freeze({ target: "web" as const, entryGameId: gameId, startSceneId: sceneId,
            capabilityLock: Object.freeze([Object.freeze({ contractId: "AX-PRJ-127", version: "2.0.0",
                evidenceHash: "e".repeat(64) })]), quality: "balanced" as const, offline: true }),
        migration: Object.freeze({ sourceSchemaVersion: 2 as const, sourceHash: null, migratedAtRevision: 0 }),
        referenceClosure: Object.freeze({ digest: "f".repeat(64), domainRevisions: Object.freeze({
            game: 16, scene: 15, asset: 14, data: 13 }) }) });
    return { manifest, documents: Object.freeze(documents), blobs: Object.freeze(blobs) };
}

function percentile95(values: readonly number[]): number {
    return [...values].sort((left, right) => left - right)[Math.ceil(values.length * .95) - 1]!;
}

if (argv.includes("--sample")) {
    const total = Number(argv[argv.indexOf("--sample") + 1]), ratio = argv[argv.indexOf("--sample") + 2] as Ratio;
    const value = corpus(total, ratio), coldStarted = performance.now();
    const owner = issueProjectV2NominalManifestOwner(value.manifest);
    const validationComplete = performance.now();
    const authority = createProjectV2DescriptorAuthorityFromManifestOwner(owner, projectId, 16,
        value.documents, value.blobs);
    const authorityComplete = performance.now();
    const operations = Math.min(8192, value.documents.length), warmSamples: number[] = [];
    for (let run = 0; run < 20; run++) {
        const started = performance.now();
        for (let index = 0; index < operations; index++) {
            const document = value.documents[index]!;
            projectV2DocumentDescriptor(authority, document.id);
            if (value.blobs.length > 0)
                projectV2BlobDescriptor(authority, value.blobs[index % value.blobs.length]!.sha256);
            if ((index & 511) === 0)
                projectV2DescriptorDomain(authority, "asset");
        }
        warmSamples.push((performance.now() - started) / (operations * 2 + Math.ceil(operations / 512)));
    }
    destroyProjectV2DescriptorAuthority(authority);
    console.log(JSON.stringify({ manifestValidationMs: validationComplete - coldStarted,
        authenticOwnerConsumptionMs: authorityComplete - validationComplete,
        coldEndToEndMs: authorityComplete - coldStarted, warmLookupMsPerOpP95: percentile95(warmSamples) }));
} else {
    const samplesArgument = argv.indexOf("--samples"), sampleCount = samplesArgument < 0 ? 30 : Number(argv[samplesArgument + 1]);
    if (!Number.isSafeInteger(sampleCount) || sampleCount < 1 || sampleCount > 30)
        throw new RangeError("sample count must be from 1 through 30");
    const cells = [];
    for (const total of [1000, 10000, 100000]) for (const ratio of ["90:10", "50:50", "10:90"] as const) {
        const samples: { manifestValidationMs: number; authenticOwnerConsumptionMs: number;
            coldEndToEndMs: number; warmLookupMsPerOpP95: number }[] = [];
        for (let sample = 0; sample < sampleCount; sample++) {
            const child = spawnSync(execPath, ["--experimental-strip-types", argv[1]!, "--sample", String(total), ratio],
                { encoding: "utf8", windowsHide: true });
            if (child.status !== 0)
                throw new Error(`nominal-owner sample failed for ${total}/${ratio}: ${child.stderr}`);
            samples.push(JSON.parse(child.stdout.trim()) as typeof samples[number]);
        }
        const p95 = (key: keyof typeof samples[number]) => percentile95(samples.map(sample => sample[key]));
        cells.push({ totalRecords: total, documentBlobRatio: ratio, samples: sampleCount,
            p95Ms: { manifestValidation: p95("manifestValidationMs"),
                authenticOwnerConsumption: p95("authenticOwnerConsumptionMs"),
                coldEndToEnd: p95("coldEndToEndMs"), warmLookupPerOperation: p95("warmLookupMsPerOpP95") },
            existingWorkerCeilingMs: total === 1000 ? 60 : total === 10000 ? 450 : 4500,
            coldWithinExistingTier: p95("coldEndToEndMs") <= (total === 1000 ? 60 : total === 10000 ? 450 : 4500),
            warmWithinRetainedBudget: p95("warmLookupMsPerOpP95") <= .05,
            rawSamples: samples });
    }
    console.log(JSON.stringify({ format: "AXPRJDOCNOMINALBENCH1", status: "experimental",
        sampling: "one heterogeneous corpus and one raw-to-owner-to-PRJDOC pipeline per fresh Node process",
        cells }, null, 2));
}
