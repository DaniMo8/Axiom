import assert from "node:assert/strict";
import test from "node:test";
import { decodeProjectManifestV2, encodeProjectManifestV2, validateProjectManifestV2 } from "../../../../src/project/project-manifest-v2.ts";
import { createProjectV2DescriptorAuthority, createProjectV2DescriptorAuthorityFromManifestOwner,
destroyProjectV2DescriptorAuthority, projectV2BlobDescriptor,
projectV2BlobDescriptors, projectV2DescriptorDomain, projectV2DocumentDescriptor } from "./project-v2-descriptor-authority.ts";
import { consumeProjectV2NominalManifestOwner, destroyProjectV2NominalManifestOwner,
issueProjectV2NominalManifestOwner } from "./project-v2-nominal-manifest-owner.ts";
const project = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f",
game = "01890f71-7b2c-7cc8-98c4-dc0c0c07398f", scene = "01890f72-7b2c-7cc8-98c4-dc0c0c07398f", asset = "a".repeat(32), data = "items";
const hash = (character: string) => character.repeat(64);
const manifest = () => validateProjectManifestV2({ magic: "AXIOM_MANIFEST", schemaVersion: 2, projectId: project,
    projectRevision: 7, game: { rootIds: [{ kind: "game-document", value: game }] },
    scene: { rootIds: [{ kind: "scene", value: scene }] }, asset: { rootIds: [{ kind: "asset", value: asset }] },
    data: { rootIds: [{ kind: "data-schema", value: data }] }, blobAuthority: {
        algorithm: "sha256", blobIds: [hash("a"), hash("b")], totalBytes: 12
    }, buildSettings: { target: "web", entryGameId: game, startSceneId: scene, capabilityLock: [],
        quality: "balanced", offline: true }, migration: { sourceSchemaVersion: 2, sourceHash: null,
        migratedAtRevision: 0 }, referenceClosure: { digest: hash("c"), domainRevisions: {
            game: 7, scene: 7, asset: 7, data: 7
        } } });
const documents = () => Object.freeze([
    Object.freeze({ id: Object.freeze({ kind: "scene" as const, value: scene }), payloadHash: hash("2"), revision: 4 }),
    Object.freeze({ id: Object.freeze({ kind: "data-schema" as const, value: data }), payloadHash: hash("4"), revision: 6 }),
    Object.freeze({ id: Object.freeze({ kind: "game-document" as const, value: game }), payloadHash: hash("1"), revision: 3 }),
    Object.freeze({ id: Object.freeze({ kind: "asset" as const, value: asset }), payloadHash: hash("3"), revision: 5 })
]);
const blobs = () => Object.freeze([Object.freeze({ sha256: hash("b"), byteLength: 7, mime: "image/png" }),
    Object.freeze({ sha256: hash("a"), byteLength: 5, mime: "model/gltf-binary" })]);
test("PRJDOC01 creates deterministic typed descriptor authority without payloads", () => {
    const first = createProjectV2DescriptorAuthority(manifest(),
    documents(), blobs()), second = createProjectV2DescriptorAuthority(decodeProjectManifestV2(encodeProjectManifestV2(manifest())),
    Object.freeze([...documents()].reverse()), Object.freeze([...blobs()].reverse()));
    assert.deepEqual(first, second);
    assert.deepEqual(projectV2DescriptorDomain(first, "game").map(value => value.id.value), [game]);
    assert.deepEqual(projectV2BlobDescriptors(first).map(value => value.sha256), [hash("a"), hash("b")]);
    assert.equal(first.documentCount, 4);
    assert.equal(first.blobBytes, 12);
    assert.ok(Object.isFrozen(first) && Object.isFrozen(projectV2BlobDescriptors(first))
        && Object.isFrozen(projectV2DescriptorDomain(first, "game")));
    assert.equal("payload" in projectV2DescriptorDomain(first, "game")[0]!, false);
    assert.equal(projectV2DocumentDescriptor(first, { kind: "scene", value: scene })?.payloadHash, hash("2"));
    assert.equal(projectV2BlobDescriptor(first, hash("b"))?.mime, "image/png");
});
test("PRJDOC01 rejects missing, extra, duplicate, wrong-kind, stale, sparse, and accessor documents", () => {
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(), Object.freeze(documents().slice(1)), blobs()), /omit/u);
    const extra = Object.freeze({ id: Object.freeze({ kind: "asset" as const, value: "b".repeat(32) }),
        payloadHash: hash("5"), revision: 1 });
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(), Object.freeze([...documents(), extra]), blobs()), /exactly/u);
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(), Object.freeze([...documents(), documents()[0]!]), blobs()), /exactly/u);
    const wrong = Object.freeze({ ...documents()[0]!, id: Object.freeze({ kind: "asset" as const, value: scene }) });
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(), Object.freeze([wrong, ...documents().slice(1)]), blobs()));
    const stale = Object.freeze({ ...documents()[0]!, revision: 8 });
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(), Object.freeze([stale, ...documents().slice(1)]), blobs()), /exactly/u);
    const sparse = documents().slice() as unknown[];
    delete sparse[1];
    Object.freeze(sparse);
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(), sparse as never, blobs()), /array/u);
    const accessor = Object.freeze(Object.defineProperty({ id: documents()[0]!.id, revision: 1 }, "payloadHash", { enumerable: true, get: () => hash("2") }));
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(), Object.freeze([accessor as never, ...documents().slice(1)]), blobs()), /fields/u);
    const symbolDocument = { ...documents()[0]! } as Record<PropertyKey, unknown>;
    symbolDocument[Symbol("foreign")] = true;
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(),
        Object.freeze([Object.freeze(symbolDocument) as never, ...documents().slice(1)]), blobs()), /fields/u);
    const symbolArray = documents().slice() as unknown[] & Record<PropertyKey, unknown>;
    symbolArray[Symbol("foreign")] = true;
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(), Object.freeze(symbolArray) as never, blobs()), /array/u);
});
test("PRJDOC01 rejects incomplete, duplicate, mismatched, unsafe, and malformed blob closure", () => {
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(), documents(), Object.freeze(blobs().slice(1))), /close/u);
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(), documents(), Object.freeze([blobs()[0]!, blobs()[0]!])), /duplicated/u);
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(), documents(), Object.freeze([
        Object.freeze({ ...blobs()[0]!, byteLength: 6 }), blobs()[1]!
    ])), /close/u);
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(), documents(), Object.freeze([
        Object.freeze({ ...blobs()[0]!, byteLength: Number.MAX_SAFE_INTEGER }), blobs()[1]!
    ])), /unsafe/u);
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(), documents(), Object.freeze([
        Object.freeze({ ...blobs()[0]!, mime: "PNG" }), blobs()[1]!
    ])), /invalid/u);
});
test("PRJDOC01 leaves all inputs unchanged on success and failure", () => {
    const inputDocuments = documents(), inputBlobs = blobs(), beforeDocuments = JSON.stringify(inputDocuments), beforeBlobs = JSON.stringify(inputBlobs);
    createProjectV2DescriptorAuthority(manifest(), inputDocuments, inputBlobs);
    assert.throws(() => createProjectV2DescriptorAuthority(manifest(),
    inputDocuments, Object.freeze([Object.freeze({ ...inputBlobs[0]!, byteLength: 999 }), inputBlobs[1]!])), /close/u);
    assert.equal(JSON.stringify(inputDocuments), beforeDocuments);
    assert.equal(JSON.stringify(inputBlobs), beforeBlobs);
});
test("PRJDOC01 owns canonical order across Manifest encode/decode round trips", () => {
    const roundTrip = decodeProjectManifestV2(encodeProjectManifestV2(manifest()));
    const owner = createProjectV2DescriptorAuthority(roundTrip, Object.freeze([...documents()].reverse()), Object.freeze([...blobs()].reverse()));
    assert.deepEqual(["game", "scene", "asset", "data"].flatMap(domain => projectV2DescriptorDomain(owner, domain as "game")
        .map(value => `${value.id.kind}:${value.id.value}`)), [`game-document:${game}`, `scene:${scene}`, `asset:${asset}`, `data-schema:${data}`]);
    assert.deepEqual(projectV2BlobDescriptors(owner).map(value => value.sha256), [hash("a"), hash("b")]);
});
test("PRJDOC01 rejects foreign owners without invoking their accessors", () => {
    let invoked = false;
    const foreign = Object.defineProperty({}, "format", { get: () => { invoked = true; return "AXPRJDESCAUTH2"; } });
    assert.throws(() => projectV2BlobDescriptors(foreign as never), /foreign/u);
    assert.throws(() => destroyProjectV2DescriptorAuthority(foreign as never), /foreign/u);
    assert.equal(invoked, false);
});
test("PRJDOC01 lifecycle is explicit, destruction is idempotent, and every accessor rejects destroyed owners", () => {
    const owner = createProjectV2DescriptorAuthority(manifest(), documents(), blobs());
    destroyProjectV2DescriptorAuthority(owner);
    destroyProjectV2DescriptorAuthority(owner);
    assert.throws(() => projectV2DescriptorDomain(owner, "asset"), /destroyed/u);
    assert.throws(() => projectV2DocumentDescriptor(owner, { kind: "asset", value: asset }), /destroyed/u);
    assert.throws(() => projectV2BlobDescriptor(owner, hash("a")), /destroyed/u);
    assert.throws(() => projectV2BlobDescriptors(owner), /destroyed/u);
});
test("PRJDOC01 accessors reject invalid keys and return null for valid absent keys", () => {
    const owner = createProjectV2DescriptorAuthority(manifest(), documents(), blobs());
    assert.throws(() => projectV2DescriptorDomain(owner, "world" as never), /domain/u);
    assert.throws(() => projectV2BlobDescriptor(owner, "A".repeat(64)), /digest/u);
    assert.equal(projectV2DocumentDescriptor(owner, { kind: "asset", value: "b".repeat(32) }), null);
    assert.equal(projectV2BlobDescriptor(owner, hash("d")), null);
});

test("PRJDOC01 nominal Manifest owner is opaque, revision-bound, one-use, and byte exact", () => {
    const value = manifest(), projectionOwner = issueProjectV2NominalManifestOwner(value);
    assert.deepEqual(Reflect.ownKeys(projectionOwner), []);
    assert.equal(Object.isFrozen(projectionOwner), true);
    const consumed = consumeProjectV2NominalManifestOwner(projectionOwner, project, 7);
    assert.deepEqual(consumed.canonicalBytes, encodeProjectManifestV2(value));
    assert.throws(() => consumeProjectV2NominalManifestOwner(projectionOwner, project, 7), /already consumed/u);

    const wrongRevision = issueProjectV2NominalManifestOwner(value);
    assert.throws(() => createProjectV2DescriptorAuthorityFromManifestOwner(
        wrongRevision, project, 8, documents(), blobs()), /revision binding/u);
    const owner = issueProjectV2NominalManifestOwner(value);
    const authority = createProjectV2DescriptorAuthorityFromManifestOwner(
        owner, project, 7, documents(), blobs());
    assert.equal(authority.projectRevision, 7);
    assert.throws(() => createProjectV2DescriptorAuthorityFromManifestOwner(
        owner, project, 7, documents(), blobs()), /already consumed/u);
});

test("PRJDOC01 nominal Manifest owner rejects foreign, accessor, symbol, and destroyed impostors", () => {
    let invoked = false;
    const accessor = Object.defineProperty({}, "projectRevision", {
        enumerable: true, get: () => { invoked = true; return 7; }
    });
    assert.throws(() => createProjectV2DescriptorAuthorityFromManifestOwner(
        accessor, project, 7, documents(), blobs()), /foreign/u);
    assert.equal(invoked, false);
    assert.throws(() => createProjectV2DescriptorAuthorityFromManifestOwner(
        Object.freeze({ [Symbol("authority")]: true }), project, 7, documents(), blobs()), /foreign/u);

    const owner = issueProjectV2NominalManifestOwner(manifest());
    destroyProjectV2NominalManifestOwner(owner);
    assert.throws(() => createProjectV2DescriptorAuthorityFromManifestOwner(
        owner, project, 7, documents(), blobs()), /destroyed/u);
});

test("PRJDOC01 raw-object entry retains complete hostile Manifest validation", () => {
    const symbolManifest = { ...manifest(), [Symbol("hidden")]: true };
    assert.throws(() => createProjectV2DescriptorAuthority(
        symbolManifest as never, documents(), blobs()), /symbol|unsupported|canonical/u);
    let invoked = false;
    const accessorManifest = Object.defineProperty({ ...manifest() }, "projectRevision", {
        enumerable: true, get: () => { invoked = true; return 7; }
    });
    assert.throws(() => createProjectV2DescriptorAuthority(
        accessorManifest as never, documents(), blobs()), /accessor|data propert|canonical/u);
    assert.equal(invoked, false);
});
