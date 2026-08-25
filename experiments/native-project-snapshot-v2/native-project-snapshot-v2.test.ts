import assert from "node:assert/strict";
import test from "node:test";
import { createNativeSnapshotDescriptorAuthority, decodeNativeProjectSnapshotV2,
    encodeNativeProjectSnapshotV2, validateNativeProjectSnapshotV2, computeNativeDomainIndexDigest } from "./native-project-snapshot-v2.ts";
import { projectV2BlobDescriptors, projectV2DescriptorDomain } from "../candidates/AX-REQ-20260824-PRJDOC01/candidate/project-v2-descriptor-authority.ts";

const project = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", game = "01890f71-7b2c-7cc8-98c4-dc0c0c07398f";
const scene = "01890f72-7b2c-7cc8-98c4-dc0c0c07398f", asset = "a".repeat(32), data = "items:weapons";
const hash = (character: string) => character.repeat(64);
const sha = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const id = (kind: "game-document" | "scene" | "asset" | "data-schema", value: string) => ({ kind, value });
function descriptor(kind: "game-document" | "scene" | "asset" | "data-schema", value: string, revision: number, character: string) {
    return { id: id(kind, value), schemaId: `axiom:${kind}`, schemaVersion: 1, revision,
        payloadHash: hash(character), byteLength: revision + 10, blobIndexDigest: null, referenceIndexDigest: hash("e") };
}
async function snapshot() {
    const value = { format: "AXPROJECTSNAPSHOT2", schemaVersion: 2, project: { id: project, revision: 7,
        parentCheckpointDigest: hash("f") }, domains: {
        game: { revision: 7, indexDigest: hash("1"), rootIds: [id("game-document", game)], documents: [descriptor("game-document", game, 7, "1")] },
        scene: { revision: 6, indexDigest: hash("2"), rootIds: [id("scene", scene)], documents: [descriptor("scene", scene, 6, "2")] },
        asset: { revision: 5, indexDigest: hash("3"), rootIds: [id("asset", asset)], documents: [descriptor("asset", asset, 5, "3")] },
        data: { revision: 4, indexDigest: hash("4"), rootIds: [id("data-schema", data)], documents: [descriptor("data-schema", data, 4, "4")] }
    }, blobs: { generation: 3, totalBytes: 12, records: [
        { sha256: hash("a"), byteLength: 5, mime: "model/gltf-binary", role: "source" },
        { sha256: hash("b"), byteLength: 7, mime: "image/png", role: "derived" }
    ] }, settings: { revision: 2, title: "Native Project", slug: "native-project", entryGameId: game,
        startSceneId: scene, target: "web", quality: "balanced", offline: true }, capabilities: {
        revision: 2, requirementRevision: 3, requirementDigest: hash("c"), locks: [
            { contractId: "AX-PRJ-127", version: "2.0.0", evidenceHash: hash("d") }
        ] }, references: { digest: hash("e"), domainRevisions: { game: 7, scene: 6, asset: 5, data: 4 } },
        migration: { sourceSchemaVersion: 2, sourceHash: null, migrationReceiptDigest: null } };
    for (const name of ["game", "scene", "asset", "data"] as const)
        value.domains[name].indexDigest = await computeNativeDomainIndexDigest(value.domains[name] as never, sha);
    return value;
}

test("AXPROJECTSNAPSHOT2 canonically owns and round-trips all native authorities", async () => {
    const first = await validateNativeProjectSnapshotV2(await snapshot(), sha), bytes = await encodeNativeProjectSnapshotV2(first, sha),
        second = await decodeNativeProjectSnapshotV2(bytes, sha);
    assert.deepEqual(second, first);
    assert.deepEqual(await encodeNativeProjectSnapshotV2(second, sha), bytes);
    assert.equal(Object.isFrozen(second.domains.asset.documents), true);
    assert.equal(second.capabilities.requirementRevision, 3);
    assert.equal(second.blobs.generation, 3);
    assert.equal("migrationPlan" in second, false);
});

test("AXPROJECTSNAPSHOT2 canonicalizes root, descriptor, and lock input order", async () => {
    const source = await snapshot(), extraAsset = "b".repeat(32);
    source.domains.asset.rootIds.push(id("asset", extraAsset));
    source.domains.asset.documents.push(descriptor("asset", extraAsset, 5, "6"));
    source.domains.asset.rootIds.reverse(); source.domains.asset.documents.reverse();
    source.capabilities.locks.push({ contractId: "AX-AST-129", version: "1.0.0", evidenceHash: hash("9") });
    source.capabilities.locks.reverse();
    source.domains.asset.indexDigest = await computeNativeDomainIndexDigest(source.domains.asset as never, sha);
    const first = await encodeNativeProjectSnapshotV2(source, sha);
    source.domains.asset.rootIds.reverse(); source.domains.asset.documents.reverse(); source.capabilities.locks.reverse();
    assert.deepEqual(await encodeNativeProjectSnapshotV2(source, sha), first);
});

test("AXPROJECTSNAPSHOT2 composes the nominal PRJDOC descriptor authority", async () => {
    const owner = await createNativeSnapshotDescriptorAuthority(await snapshot(), sha);
    assert.deepEqual(projectV2DescriptorDomain(owner, "game").map(value => value.id.value), [game]);
    assert.deepEqual(projectV2DescriptorDomain(owner, "asset").map(value => value.id.value), [asset]);
    assert.deepEqual(projectV2BlobDescriptors(owner).map(value => value.sha256), [hash("a"), hash("b")]);
});

test("AXPROJECTSNAPSHOT2 retains non-root same-domain document descriptors without promoting them to roots", async () => {
    const source = await snapshot(), entity = "01890f73-7b2c-4cc8-98c4-dc0c0c07398f";
    source.domains.scene.documents.push(descriptor("scene", scene, 6, "2") as never);
    source.domains.scene.documents[1] = { ...source.domains.scene.documents[1]!,
        id: { kind: "entity", value: entity }, schemaId: "axiom:scene-entity", payloadHash: hash("7") } as never;
    source.domains.scene.indexDigest = await computeNativeDomainIndexDigest(source.domains.scene as never, sha);
    const owned = await validateNativeProjectSnapshotV2(source, sha);
    assert.equal(owned.domains.scene.rootIds.length, 1);
    assert.equal(owned.domains.scene.documents.length, 2);
    const owner = await createNativeSnapshotDescriptorAuthority(owned, sha);
    assert.equal(projectV2DescriptorDomain(owner, "scene").length, 1);
});

test("AXPROJECTSNAPSHOT2 rejects v1 migrationPlan authority and noncanonical bytes", async () => {
    await assert.rejects(validateNativeProjectSnapshotV2({ ...await snapshot(), migrationPlan: { format: "AXV1MIGRATIONPLAN1" } }, sha), /fields/u);
    const bytes = await encodeNativeProjectSnapshotV2(await snapshot(), sha), text = new TextDecoder().decode(bytes);
    await assert.rejects(decodeNativeProjectSnapshotV2(new TextEncoder().encode(`${text} `), sha), /canonical/u);
});

test("AXPROJECTSNAPSHOT2 rejects hostile accessors, symbols, sparse arrays, prototypes, and duplicate raw IDs", async () => {
    let invoked = false;
    const accessor = Object.defineProperty(await snapshot(), "project", { enumerable: true,
        get: () => { invoked = true; return {}; } });
    await assert.rejects(validateNativeProjectSnapshotV2(accessor, sha), /canonical|data/u); assert.equal(invoked, false);
    const arrayAccessor = await snapshot(), records = [...arrayAccessor.blobs.records];
    Object.defineProperty(records, "0", { enumerable: true, configurable: true,
        get: () => { invoked = true; return arrayAccessor.blobs.records[0]; } });
    arrayAccessor.blobs.records = records;
    await assert.rejects(validateNativeProjectSnapshotV2(arrayAccessor, sha), /canonical|data/u); assert.equal(invoked, false);
    await assert.rejects(validateNativeProjectSnapshotV2({ ...await snapshot(), [Symbol("hidden")]: true }, sha), /symbol/u);
    const sparse = await snapshot(); sparse.blobs.records = new Array(2) as never;
    await assert.rejects(validateNativeProjectSnapshotV2(sparse, sha), /dense|invalid/u);
    const foreign = await snapshot(); foreign.project = Object.assign(Object.create({ inherited: true }), foreign.project);
    await assert.rejects(validateNativeProjectSnapshotV2(foreign, sha), /plain/u);
    const collision = await snapshot(); collision.domains.data.rootIds[0] = id("data-schema", asset);
    collision.domains.data.documents[0]!.id = id("data-schema", asset);
    await assert.rejects(validateNativeProjectSnapshotV2(collision, sha), /collides/u);
});

test("AXPROJECTSNAPSHOT2 rejects stale revisions, incomplete roots, blob disagreement, bad entry and provenance", async () => {
    const forgedIndex = await snapshot(); forgedIndex.domains.asset.indexDigest = hash("0");
    await assert.rejects(validateNativeProjectSnapshotV2(forgedIndex, sha), /index digest disagrees/u);
    const futureGeneration = await snapshot(); futureGeneration.blobs.generation = 8;
    await assert.rejects(validateNativeProjectSnapshotV2(futureGeneration, sha), /generation exceeds/u);
    const stale = await snapshot(); stale.references.domainRevisions.asset = 4;
    await assert.rejects(validateNativeProjectSnapshotV2(stale, sha), /stale/u);
    const missing = await snapshot(); missing.domains.scene.documents = [];
    await assert.rejects(validateNativeProjectSnapshotV2(missing, sha), /resolve/u);
    const blob = await snapshot(); blob.blobs.totalBytes = 13;
    await assert.rejects(validateNativeProjectSnapshotV2(blob, sha), /disagrees/u);
    const entry = await snapshot(); entry.settings.entryGameId = "01890f73-7b2c-7cc8-98c4-dc0c0c07398f";
    await assert.rejects(validateNativeProjectSnapshotV2(entry, sha), /settings/u);
    const provenance = await snapshot(); provenance.migration.sourceSchemaVersion = 1;
    await assert.rejects(validateNativeProjectSnapshotV2(provenance, sha), /provenance/u);
});
