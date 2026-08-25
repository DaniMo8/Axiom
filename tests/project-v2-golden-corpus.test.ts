import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createProjectBlobStore, destroyProjectBlobStore, publishProjectBlob } from "../src/project/project-blob-store.ts";
import { encodeProjectBundle } from "../src/project/project-bundle.ts";
import { encodeProjectBundleV2, decodeProjectBundleV2 } from "../src/project/project-bundle-v2.ts";
import { encodeProjectFile } from "../src/project/project-document.ts";
import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
import { createProjectV1MigrationPlan } from "../src/project/project-v1-migration-plan.ts";
import { createProjectReferenceClosure } from "../src/project/project-reference-closure.ts";
import { finalizeProjectPackageV2 } from "../src/project/project-package-v2.ts";
import { deriveNormalizedProjectTrace, readProjectDocumentDual } from "../src/project/project-dual-read.ts";
import { deriveProjectRuntimeInputTrace } from "../src/project/project-runtime-input-trace.ts";
import { createNormalizedProjectPlayFork,
destroyNormalizedProjectPlayFork, serviceNormalizedProjectPlayEntry } from "../src/project/project-normalized-play.ts";
import { compileGameIr } from "../src/project/compiled-game-ir.ts";
import { buildStandaloneGameHtml } from "../src/project/standalone-game-html.ts";
const hash = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
interface Case {
    name: string;
    world: boolean;
    scene: boolean;
    game: boolean;
    asset: boolean;
    data: boolean;
    blob: boolean;
    expectedSha256: string;
    expectedRuntimeSha256: string;
    expectedStandaloneSha256: string | null;
}
const corpusPath = decodeURIComponent(new URL("./fixtures/projects/v2/corpus.json", import.meta.url).pathname.replace(/^\//u, ""));
const corpus = JSON.parse(await readFile(corpusPath, "utf8")) as {
    format: string;
    valid: Case[];
    corrupt: string[];
};
const migrationPath
= decodeURIComponent(new URL("../Documentation/PROJECT_MANIFEST_V2_BUILD_AUTHORITY_HASH_MIGRATION.json", import.meta.url).pathname.replace(/^\//u, ""));
const migration = JSON.parse(await readFile(migrationPath, "utf8")) as {
    format: string;
    reason: string;
    changes: {
        name: string;
        previousSha256: string;
        nextSha256: string;
    }[];
};
const standaloneMigrationPath
= decodeURIComponent(new URL("../Documentation/COMPILED_IR_CAPABILITY_LOCK_HASH_MIGRATION.json", import.meta.url).pathname.replace(/^\//u, ""));
const standaloneMigration = JSON.parse(await readFile(standaloneMigrationPath, "utf8")) as {
    format: string;
    changes: {
        name: string;
        previousSha256: string;
        nextSha256: string;
    }[];
};
const uuid = (caseIndex: number, item: number) => `0189${caseIndex.toString(16).padStart(4, "0")}-${item.toString(16)
    .padStart(4, "0")}-7cc8-98c4-dc0c0c07398f`;
const entry = (id: string, name: string, kind: string, payload: unknown) => ({ id, name, kind, payload });
async function build(candidate: Case, index: number) {
    const projectId = uuid(index + 1, 1), sceneId = uuid(index + 1, 2), gameId = uuid(index + 1, 3), assetId = uuid(index + 1, 4), dataId = uuid(index + 1, 5), worldId = uuid(index + 1, 6), blobBytes = new TextEncoder().encode(`golden:${candidate.name}`), digestBytes = new Uint8Array(await hash(blobBytes)), digest = Array.from(digestBytes, value => value.toString(16).padStart(2, "0")).join(""), blobDescriptors = candidate.blob
        ? [{ sha256: digest, byteLength: blobBytes.length,
                mime: "application/octet-stream" }] : [], source = validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1, projectId, revision: 1,
        worlds: candidate.world ? [entry(worldId, `${candidate.name} World`, "world", { profile: candidate.name })] : [],
        assets: candidate.asset ?
            [entry(assetId, `${candidate.name} Asset`, "model", candidate.blob ? { blobSha256: digest } : { source: `${candidate.name}.glb` })] : [],
        scenes: candidate.scene ? [entry(sceneId, `${candidate.name} Scene`, "scene", { roots: [] })] : [],
        gameplay: candidate.game ? [entry(gameId, `${candidate.name} Game`, "game", { startSceneId: sceneId })] : [],
        data: candidate.data ? [entry(dataId, `${candidate.name} Data`, "schema", { profile: candidate.name })] : [],
        extensions: { "axiom.project": { name: candidate.name } }, blobs: blobDescriptors }), plan = await createProjectV1MigrationPlan(source,
        hash), resources = Object.freeze(plan.documents.map(document => Object.freeze({ id: document.id, revision: 1 }))), gameDocument
        = plan.documents.find(document => document.id.kind === "game-document"), edges = Object.freeze(gameDocument === undefined ? [] : plan.documents
        .filter(document => document !== gameDocument).map((document, edgeIndex) => Object.freeze({ source: gameDocument.id, target: document.id,
        fieldPath: document.id.kind === "scene" && document.id.value === sceneId ? "/startSceneId" : `/reachable/${edgeIndex}` }))), closure = await createProjectReferenceClosure(Object.freeze({ game: 1, scene: 1, asset: 1, data: 1 }), resources, edges, hash), packageV2 = await finalizeProjectPackageV2(plan, closure, Object.freeze({ target: "web", entryGameId: candidate.game ? gameId : null,
        startSceneId: candidate.game ? sceneId : null, capabilityLock: Object
            .freeze([]), quality: "balanced", offline: true }), hash), v1Store = createProjectBlobStore(2, 1024), v2Store = createProjectBlobStore(2, 1024);
    if (candidate.blob) {
        await publishProjectBlob(v1Store, v1Store.generation, blobBytes, "application/octet-stream", hash);
        await publishProjectBlob(v2Store, v2Store.generation, blobBytes, "application/octet-stream", hash);
    }
    const v1Bytes = candidate.blob ? encodeProjectBundle(source,
    v1Store, v1Store.generation) : encodeProjectFile(source), v2Bytes = await encodeProjectBundleV2(packageV2, v2Store, v2Store.generation, hash);
    return { source, packageV2, v1Bytes, v2Bytes, v1Store, v2Store };
}
test("R1 golden corpus proves canonical v1/v2 parity and byte-identical v2 rebuilds", async () => {
    assert.equal(corpus.format, "AXIOM_V2_GOLDEN_CORPUS_1");
    assert.equal(corpus.valid.length, 8);
    for (const [index, candidate] of corpus.valid.entries()) {
        const first = await build(candidate, index), second = await build(candidate,
        index), v1 = await readProjectDocumentDual(first.v1Bytes, hash), v2 = await readProjectDocumentDual(first.v2Bytes, hash);
        const bundleHash = Array.from(new Uint8Array(await hash(first.v2Bytes)), value => value.toString(16).padStart(2, "0")).join("");
        assert.equal(bundleHash, candidate.expectedSha256, candidate.name);
        assert.equal(await deriveNormalizedProjectTrace(v1, hash), await deriveNormalizedProjectTrace(v2, hash), candidate.name);
        const v1Runtime = await deriveProjectRuntimeInputTrace(v1, candidate.game ?
            uuid(index + 1, 3) : null, hash), v2Runtime = await deriveProjectRuntimeInputTrace(v2, candidate.game ? uuid(index + 1, 3) : null, hash);
        assert.deepEqual(v1Runtime, v2Runtime, candidate.name);
        assert.equal(v1Runtime.launchable, candidate.game, candidate.name);
        assert.equal(v1Runtime.digest, candidate.expectedRuntimeSha256, candidate.name);
        if (candidate.game) {
            const firstFork
            = await createNormalizedProjectPlayFork(v1, uuid(index + 1, 3), hash), secondFork = await createNormalizedProjectPlayFork(v2, uuid(index
                + 1, 3), hash), firstReceipt = serviceNormalizedProjectPlayEntry(firstFork), secondReceipt = serviceNormalizedProjectPlayEntry(secondFork);
            assert.deepEqual(firstReceipt, secondReceipt, candidate.name);
            destroyNormalizedProjectPlayFork(firstFork);
            destroyNormalizedProjectPlayFork(secondFork);
            assert.equal(firstFork.closed, true);
            assert.equal(secondFork.closed, true);
            const firstIr
            = await compileGameIr(v1, first.packageV2.referenceClosure, first.packageV2.manifest.buildSettings, Object.freeze([]),
            hash), secondIr = await compileGameIr(v2, first.packageV2.referenceClosure, first.packageV2.manifest.buildSettings, Object.freeze([]),
            hash), standalone = await buildStandaloneGameHtml(firstIr, hash), repeatedStandalone = await buildStandaloneGameHtml(secondIr, hash);
            assert.deepEqual(firstIr, secondIr, candidate.name);
            assert.deepEqual(standalone, repeatedStandalone, candidate.name);
            assert.equal(standalone.digest, candidate.expectedStandaloneSha256, candidate.name);
        }
        else
            assert.equal(candidate.expectedStandaloneSha256, null, candidate.name);
        assert.deepEqual(first.v2Bytes, second.v2Bytes, candidate.name);
        assert.deepEqual(first.v1Bytes, second.v1Bytes, candidate.name);
        destroyProjectBlobStore(first.v1Store);
        destroyProjectBlobStore(first.v2Store);
        destroyProjectBlobStore(second.v1Store);
        destroyProjectBlobStore(second.v2Store);
    }
});
test("R1 compiled capability-lock hash migration is explicit and reviewable", () => {
    assert.equal(standaloneMigration.format, "AXIOM_REVIEWED_COMPILED_IR_HASH_MIGRATION_1");
    const launchable = corpus.valid.filter(candidate => candidate.game);
    assert.deepEqual(standaloneMigration.changes.map(change => change.name), launchable.map(candidate => candidate.name));
    for (const [index, change] of standaloneMigration.changes.entries()) {
        assert.match(change.previousSha256, /^[a-f0-9]{64}$/u);
        assert.match(change.nextSha256, /^[a-f0-9]{64}$/u);
        assert.notEqual(change.previousSha256, change.nextSha256);
        assert.equal(change.nextSha256, launchable[index].expectedStandaloneSha256);
    }
});
test("R1 manifest authority hash migration is explicit and reviewable", () => {
    assert.equal(migration.format, "AXIOM_REVIEWED_GOLDEN_HASH_MIGRATION_1");
    assert.match(migration.reason, /startSceneId.*capabilityLock/u);
    assert.deepEqual(migration.changes.map(change => change.name), corpus.valid.map(candidate => candidate.name));
    for (const [index, change] of migration.changes.entries()) {
        assert.match(change.previousSha256, /^[a-f0-9]{64}$/u);
        assert.match(change.nextSha256, /^[a-f0-9]{64}$/u);
        assert.notEqual(change.previousSha256, change.nextSha256);
        assert.equal(change.nextSha256, corpus.valid[index].expectedSha256);
    }
});
test("R1 corrupt corpus names distinct required rejection boundaries", async () => {
    assert.deepEqual(corpus.corrupt, ["wrong-id-kind", "illegal-dependency", "missing-target", "truncated-bundle", "corrupt-blob"]);
    const built
    = await build(corpus.valid.find(value => value.name === "blender")!, 7), truncated = built.v2Bytes.slice(0, -1), corrupt = built.v2Bytes.slice();
    corrupt[corrupt.length - 8] ^= 1;
    await assert.rejects(decodeProjectBundleV2(truncated, hash));
    await assert.rejects(decodeProjectBundleV2(corrupt, hash));
    destroyProjectBlobStore(built.v1Store);
    destroyProjectBlobStore(built.v2Store);
});
