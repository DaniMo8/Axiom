import { spawnSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { argv, execPath } from "node:process";
import { validateProjectManifestV2 } from "../../../../src/project/project-manifest-v2.ts";
import { createProjectV2DescriptorAuthority, destroyProjectV2DescriptorAuthority,
    profileProjectV2DescriptorAuthorityCreation, projectV2BlobDescriptor,
    projectV2DescriptorDomain, projectV2DocumentDescriptor,
    type ProjectV2DescriptorCreationProfileCandidate } from "./project-v2-descriptor-authority.ts";

const count = 4096;
const projectId = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f";
const hash = (value: number): string => value.toString(16).padStart(64, "0");
const ids = Array.from({ length: count }, (_, index) => index.toString(16).padStart(32, "0"));
const manifest = validateProjectManifestV2({ magic: "AXIOM_MANIFEST", schemaVersion: 2,
    projectId, projectRevision: 1, game: { rootIds: [] }, scene: { rootIds: [] },
    asset: { rootIds: ids.map(value => ({ kind: "asset", value })) }, data: { rootIds: [] },
    blobAuthority: { algorithm: "sha256", blobIds: ids.map((_, index) => hash(index + 1)),
        totalBytes: count }, buildSettings: { target: "web", entryGameId: null,
        startSceneId: null, capabilityLock: [], quality: "balanced", offline: true },
    migration: { sourceSchemaVersion: 2, sourceHash: null, migratedAtRevision: 0 },
    referenceClosure: { digest: "f".repeat(64), domainRevisions: {
        game: 1, scene: 1, asset: 1, data: 1 } } });
const documents = Object.freeze(ids.map((value, index) => Object.freeze({
    id: Object.freeze({ kind: "asset" as const, value }),
    payloadHash: hash(index + 8192), revision: 1 })));
const blobs = Object.freeze(ids.map((_, index) => Object.freeze({ sha256: hash(index + 1),
    byteLength: 1, mime: "application/octet-stream" })));
const percentile95 = (samples: number[]): number => [...samples]
    .sort((left, right) => left - right)[Math.ceil(samples.length * .95) - 1]!;

if (argv.includes("--fresh-sample")) {
    console.log(JSON.stringify(profileProjectV2DescriptorAuthorityCreation(manifest, documents, blobs)));
} else {
    const samples: ProjectV2DescriptorCreationProfileCandidate[] = [];
    for (let index = 0; index < 30; index++) {
        const child = spawnSync(execPath,
        ["--experimental-strip-types", argv[1]!, "--fresh-sample"],
        { encoding: "utf8", windowsHide: true });
        if (child.status !== 0)
            throw new Error(`PRJDOC01 fresh-process sample ${index + 1} failed: ${child.stderr}`);
        samples.push(JSON.parse(child.stdout.trim()) as ProjectV2DescriptorCreationProfileCandidate);
    }
    const phase = (key: keyof ProjectV2DescriptorCreationProfileCandidate): number =>
        percentile95(samples.map(sample => sample[key]));
    const owner = createProjectV2DescriptorAuthority(manifest, documents, blobs);
    const warmSamples: number[] = [], operations = 4096;
    for (let run = 0; run < 40; run++) {
        const started = performance.now();
        for (let index = 0; index < operations; index++) {
            projectV2DocumentDescriptor(owner, documents[index]!.id);
            projectV2BlobDescriptor(owner, blobs[index]!.sha256);
            if ((index & 255) === 0)
                projectV2DescriptorDomain(owner, "asset");
        }
        warmSamples.push((performance.now() - started) / (operations * 2 + operations / 256));
    }
    destroyProjectV2DescriptorAuthority(owner);
    const coldP95 = phase("total"), warmP95 = percentile95(warmSamples);
    const result = { format: "AXPRJDOCBENCH3", records: { documents: count, blobs: count }, samples: 30,
        sampling: "one authority creation per fresh Node process; setup excluded",
        cold: { scope: "hostile validation, clone, exact closure, sort, index and owner creation",
            unit: "ms", p95: coldP95, originalBaselineP95: 145.680, budgetP95: 25,
            passed: coldP95 <= 25 }, attributionP95Ms: {
            manifestValidationHashingAndCanonicalization: phase("manifestValidation"),
            topLevelDescriptorScanning: phase("topLevelDescriptorScanning"),
            manifestDescriptorIndex: phase("manifestClosureIndex"),
            documentScanningValidationIndexAndClosure: phase("documentValidationAndIndex"),
            documentSorting: phase("documentSorting"),
            blobScanningValidationIndexAndByteClosure: phase("blobValidationAndIndex"),
            blobSorting: phase("blobSorting"),
            finalClosureAndPublication: phase("closureAndPublication")
        }, warm: { scope: "owned lookup plus periodic domain projection", unit: "ms/op",
            p95: warmP95, budgetP95: .05, passed: warmP95 <= .05 } };
    console.log(JSON.stringify(result));
    if (coldP95 > 25)
        throw new Error(`PRJDOC01 cold P95 ${coldP95.toFixed(3)} ms exceeds the retained 25 ms budget`);
    if (warmP95 > .05)
        throw new Error(`PRJDOC01 warm P95 ${warmP95.toFixed(6)} ms exceeds the warm budget`);
}
