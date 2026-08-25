import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
const placementModule = await import("../src/assets/typed-asset-placement.ts")
    .catch(() => import("./typed-asset-placement.ts")), { createTypedAssetPlacementCapability } = placementModule;
const id = "0123456789abcdef0123456789abcdef", hash = "a".repeat(64), artifact = "b"
    .repeat(64), scene = "019b86c7-4100-7000-8000-000000000001",
    entity = "019b86c7-4100-7000-8000-000000000002", digest = Object.freeze(async (bytes) => createHash("sha256")
    .update(bytes).digest("hex")), draft = Object.freeze({ name: "Bridge", count: 1, x: 0, y: 0, z: 0, stepX: 0, stepY: 0, stepZ: 0 });
const record = (overrides = {}) => Object.freeze({ assetId: id, displayName: "Bridge", kind: "model", sourceHash: hash,
    artifactKey: artifact, validation: "valid", thumbnailRef: null, ...overrides });
const snapshot = (records, generation = 7) => Object.freeze({ generation, records: Object.freeze(records) });
const delegateReceipt = () => Object.freeze({ firstEntityId: entity, entityIds: Object.freeze([entity]), entityCount: 1, revision: 4 });
const capability = (operation = () => delegateReceipt()) => {
    const outcomes = new Map(), commit = Object.freeze((intent, asset, placement, sceneId, revision) => {
        const value = operation(intent, asset, placement, sceneId, revision);
        if (value !== null)
            outcomes.set(intent, value);
    }), lookup = Object.freeze(intent => outcomes.has(intent) ? Object.freeze({ status: "outcome", receipt: outcomes.get(intent) })
        : Object.freeze({ status: "no-outcome" }));
    return createTypedAssetPlacementCapability(digest, commit, lookup);
}, adapter = capability, createTypedAssetPlacementCommitAdapter = (commit, lookup) => createTypedAssetPlacementCapability(digest, commit,
lookup), prepareTypedAssetPlacement = (assetSnapshot, assetId, sceneId, revision, placementDraft) => capability(() => null).prepare(assetSnapshot,
assetId, sceneId, revision, placementDraft), commitTypedAssetPlacement = (preview, liveSnapshot, sceneId, revision, owner) => owner.commit(preview,
liveSnapshot, sceneId, revision), reconcileTypedAssetPlacement = (preview, sceneId, revision, owner) => owner.reconcile(preview, sceneId, revision);
test("prepares digest-bound stable identity and commits one canonical receipt", async () => {
    const preview = await prepareTypedAssetPlacement(snapshot([record()]), id, scene, 3, draft, digest);
    assert.equal(preview.canPlace, true);
    assert.equal(preview.assetId, id);
    assert.equal(preview.shortAssetId, id.slice(0, 8));
    assert.match(preview.intentDigest, /^[0-9a-f]{64}$/u);
    assert.ok(Object.isFrozen(preview));
    let calls = 0;
    const port = adapter(() => { calls += 1; return delegateReceipt(); }), receipt = commitTypedAssetPlacement(preview, snapshot([record()]), scene, 3, port);
    assert.equal(calls, 1);
    assert.equal(receipt.assetId, id);
    assert.equal(receipt.afterRevision, 4);
    assert.ok(Object.isFrozen(receipt.entityIds));
    assert.equal(commitTypedAssetPlacement(preview, snapshot([record()]), scene, 3, port), receipt);
    assert.equal(calls, 1);
});
test("returns actionable blockers for destination, validation, source, and no active Scene", async () => {
    const cases = [[{ kind: "material" }, /Material field/u], [{ kind: "animation" }, /Animation component/u],
        [{ kind: "physics" }, /Collider/u], [{ validation: "pending" }, /finish/u], [{ validation: "invalid" }, /Fix/u],
        [{ validation: "source-missing" }, /Reconnect/u], [{ validation: "modified" }, /Reimport/u]];
    for (const [change, message] of cases)
        assert.match((await prepareTypedAssetPlacement(snapshot([record(change)]), id, scene, 3, draft, digest)).blockers.join(" "), message);
    const noScene = await prepareTypedAssetPlacement(snapshot([record()]), id, null, null, draft, digest);
    assert.match(noScene.blockers[0], /Open or create/u);
    const warning = await prepareTypedAssetPlacement(snapshot([record({ validation: "warning" })]), id, scene, 3, draft, digest);
    assert.equal(warning.canPlace, true);
    assert.match(warning.notices[0], /warnings/u);
});
test("rejects stale Asset and Scene authority before delegation", async () => {
    const preview = await prepareTypedAssetPlacement(snapshot([record()]), id, scene, 3, draft, digest);
    let calls = 0, port = adapter(() => { calls += 1; return delegateReceipt(); });
    assert.throws(() => commitTypedAssetPlacement(preview, snapshot([record()], 8), scene, 3, port), /Asset changed/u);
    assert.throws(() => commitTypedAssetPlacement(preview, snapshot([record({ artifactKey: "c".repeat(64) })]), scene, 3, port), /Asset changed/u);
    assert.throws(() => commitTypedAssetPlacement(preview, snapshot([record()]), scene, 4, port), /Scene changed/u);
    assert.equal(calls, 0);
});
test("is deterministic across record and field order while rejecting hostile containers", async () => {
    const other = record({ assetId: "1123456789abcdef0123456789abcdef" }), a = await prepareTypedAssetPlacement(snapshot([other,
        record()]), id, scene, 3, draft, digest), b = await prepareTypedAssetPlacement(snapshot([record(), other]), id, scene, 3, draft, digest);
    assert.equal(a.intentDigest, b.intentDigest);
    const reordered = Object.freeze({ records: Object.freeze([record()]), generation: 7 });
    assert.equal((await prepareTypedAssetPlacement(reordered, id, scene, 3, draft, digest)).intentDigest, a.intentDigest);
    let invoked = false;
    const hostile = {};
    Object.defineProperty(hostile, "generation", { enumerable: true, get() { invoked = true; return 7; } });
    Object.defineProperty(hostile, "records", { enumerable: true, value: Object.freeze([]) });
    Object.freeze(hostile);
    await assert.rejects(prepareTypedAssetPlacement(hostile, id, scene, 3, draft, digest), /data properties/u);
    assert.equal(invoked, false);
    const sparse = [];
    sparse.length = 1;
    Object.freeze(sparse);
    await assert.rejects(prepareTypedAssetPlacement(Object.freeze({ generation: 7, records: sparse }), id, scene, 3, draft, digest), /density/u);
    await assert.rejects(prepareTypedAssetPlacement(snapshot([record(), record()]), id, scene, 3, draft, digest), /duplicate/u);
});
test("rejects forged previews and malformed delegate receipts", async () => {
    const preview = await prepareTypedAssetPlacement(snapshot([record()]), id, scene, 3, draft, digest);
    assert.throws(() => commitTypedAssetPlacement(Object.freeze({ ...preview }), snapshot([record()]), scene, 3, adapter()), /unavailable/u);
    assert.throws(() => commitTypedAssetPlacement(preview,
    snapshot([record()]), scene, 3, adapter(() => Object.freeze({ ...delegateReceipt(), revision: 5 }))), /unknown after commit/u);
});
test("retries a proven no-outcome failure and reconciles a thrown post-mutation outcome", async () => {
    const retryPreview = await prepareTypedAssetPlacement(snapshot([record()]),
    id, scene, 3, draft, digest), noOutcome = adapter(() => { throw new Error("before mutation"); });
    assert.throws(() => commitTypedAssetPlacement(retryPreview, snapshot([record()]), scene, 3, noOutcome), /before mutation/u);
    assert.throws(() => commitTypedAssetPlacement(retryPreview, snapshot([record()]), scene, 3, adapter()), /different commit authority/u);
    assert.throws(() => commitTypedAssetPlacement(retryPreview, snapshot([record()]), scene, 3, noOutcome), /before mutation/u);
    const reconciledPreview
    = await prepareTypedAssetPlacement(snapshot([record()]), id, scene, 3, draft, digest), outcomes = new Map(), commit = Object.freeze(intent => {
        outcomes.set(intent, delegateReceipt());
        throw new Error("lost response");
    }), lookup = Object.freeze(intent => outcomes.has(intent) ? Object.freeze({ status: "outcome", receipt: outcomes.get(intent) })
        : Object.freeze({ status: "no-outcome" })), reconciler = createTypedAssetPlacementCommitAdapter(commit, lookup);
    assert.equal(commitTypedAssetPlacement(reconciledPreview, snapshot([record()]), scene, 3, reconciler).entityCount, 1);
});
test("recovers delayed and failed lookups without reinvoking the command", async () => {
    for (const firstLookup of ["throw", "unknown"]) {
        const preview = await prepareTypedAssetPlacement(snapshot([record()]), id, scene, 3, draft, digest), outcomes = new Map();
        let calls = 0, lookups = 0;
        const commit = Object.freeze(intent => { calls += 1; outcomes.set(intent, delegateReceipt()); }), lookup = Object.freeze(intent => {
            lookups += 1;
            if (lookups === 1)
                return Object.freeze({ status: "no-outcome" });
            if (lookups === 2 && firstLookup === "throw")
                throw new Error("store unavailable");
            if (lookups === 2)
                return Object.freeze({ status: "unknown" });
            return Object.freeze({ status: "outcome", receipt: outcomes.get(intent) });
        }), port = createTypedAssetPlacementCommitAdapter(commit, lookup);
        assert.throws(() => commitTypedAssetPlacement(preview, snapshot([record()]), scene, 3, port), /unknown/u);
        const receipt = reconcileTypedAssetPlacement(preview, scene, 3, port);
        assert.equal(receipt.entityCount, 1);
        assert.equal(calls, 1);
        assert.equal(reconcileTypedAssetPlacement(preview, scene, 3, port), receipt);
    }
});
test("rejects reconciliation before attempt, different authority, and malformed tri-state outcomes", async () => {
    const preview = await prepareTypedAssetPlacement(snapshot([record()]), id, scene, 3, draft, digest);
    assert.throws(() => reconcileTypedAssetPlacement(preview, scene, 3, adapter()), /not been attempted/u);
    for (const hostile of [null, Object.freeze({ status: "no-outcome", extra: true }), Object.freeze({ status: "outcome" }),
        Object.freeze({ status: "forged" })]) {
        const next = await prepareTypedAssetPlacement(snapshot([record()]),
        id, scene, 3, draft, digest), port = createTypedAssetPlacementCommitAdapter(Object.freeze(() => { }), Object.freeze(() => hostile));
        assert.throws(() => commitTypedAssetPlacement(next, snapshot([record()]), scene, 3, port), /outcome/u);
    }
});
test("rejects lone surrogate names before digesting", async () => {
    await assert.rejects(prepareTypedAssetPlacement(snapshot([record({ displayName: "Bad\ud800" })]), id, scene, 3, draft, digest), /display name/u);
    await assert
        .rejects(prepareTypedAssetPlacement(snapshot([record()]), id, scene, 3, Object.freeze({ ...draft, name: "Bad\udc00" }), digest), /entity name/u);
});
test("supports every governed Scene-entity kind and separately guides image assignment", async () => {
    for (const kind of ["model", "prefab", "vfx", "audio"])
        assert.equal((await prepareTypedAssetPlacement(snapshot([record({ kind })]), id, scene, 3, draft, digest)).canPlace, true, kind);
    assert.match((await prepareTypedAssetPlacement(snapshot([record({ kind: "image" })]), id, scene, 3, draft, digest)).blockers[0], /Material field/u);
    assert.match((await prepareTypedAssetPlacement(snapshot([]), id, scene, 3, draft, digest)).blockers[0], /no longer/u);
});
test("binds every authority and draft field into the intent digest", async () => {
    const base = await prepareTypedAssetPlacement(snapshot([record()]), id, scene, 3, draft, digest), variants = [
        [snapshot([record()], 8), id, scene, 3, draft], [snapshot([record({ sourceHash: "c".repeat(64) })]), id, scene, 3, draft],
        [snapshot([record({ artifactKey: "d".repeat(64) })]), id, scene, 3, draft], [snapshot([record({ kind: "prefab" })]), id, scene, 3, draft],
        [snapshot([record({ validation: "warning" })]), id, scene, 3, draft], [snapshot([record()]), id,
            "019b86c7-4100-7000-8000-000000000009", 3, draft], [snapshot([record()]), id, scene, 4, draft],
        ...["name", "count", "x", "y", "z", "stepX", "stepY", "stepZ"].map(key => [snapshot([record()]), id, scene, 3,
            Object.freeze({ ...draft, [key]: key === "name" ? "Other" : key === "count" ? 2 : 1 })])
    ];
    for (const args of variants)
        assert.notEqual((await prepareTypedAssetPlacement(...args, digest)).intentDigest, base.intentDigest);
});
test("validates ordered multi-entity outcomes and rejects malformed identity sets", async () => {
    const second = "019b86c7-4100-7000-8000-000000000003",
    multiDraft = Object.freeze({ ...draft, count: 2 }), good = Object.freeze({ firstEntityId: entity, entityIds: Object.freeze([entity,
            second]), entityCount: 2, revision: 4 }), preview = await prepareTypedAssetPlacement(snapshot([record()]), id, scene, 3, multiDraft, digest);
    assert.deepEqual(commitTypedAssetPlacement(preview, snapshot([record()]), scene, 3, adapter(() => good)).entityIds, [entity, second]);
    const third = "019b86c7-4100-7000-8000-000000000004";
    for (const bad of [Object.freeze({ ...good, firstEntityId: second }), Object.freeze({ ...good, entityCount: 1 }),
        Object.freeze({ ...good, entityIds: Object.freeze([entity, entity]) }), delegateReceipt(),
        Object.freeze({ ...good, entityIds: Object.freeze([entity, second, third]), entityCount: 3 })]) {
        const next = await prepareTypedAssetPlacement(snapshot([record()]), id, scene, 3, multiDraft, digest);
        assert.throws(() => commitTypedAssetPlacement(next, snapshot([record()]), scene, 3, adapter(() => bad)), /unknown after commit/u);
    }
});
test("passes the bound Scene fence to the command port and actual-session drift creates nothing", async () => {
    const preview = await prepareTypedAssetPlacement(snapshot([record()]), id, scene, 3, draft, digest);
    let mutations = 0, actualRevision = 4;
    const port = adapter((_intent, _asset, _draft, requestedSceneId, requestedRevision) => {
        assert.equal(requestedSceneId, scene);
        assert.equal(requestedRevision, 3);
        if (requestedRevision !== actualRevision)
            throw new RangeError("Scene revision is stale");
        mutations += 1;
        return delegateReceipt();
    });
    assert.throws(() => commitTypedAssetPlacement(preview, snapshot([record()]), scene, 3, port), /Scene revision is stale/u);
    assert.equal(mutations, 0);
});
test("approved factory exposes the same frozen human and agent boundary", async () => {
    const outcomes = new Map(), command = Object.freeze((intent, _asset, _draft, sceneId, revision) => {
        assert.equal(sceneId, scene);
        assert.equal(revision, 3);
        outcomes.set(intent, delegateReceipt());
    }), lookup = Object.freeze(intent => outcomes.has(intent) ? Object.freeze({ status: "outcome", receipt: outcomes.get(intent) })
        : Object.freeze({ status: "no-outcome" })), capability = createTypedAssetPlacementCapability(digest, command, lookup), preview
        = await capability.prepare(snapshot([record()]), id, scene, 3, draft), receipt = capability.commit(preview, snapshot([record()]), scene, 3);
    assert.ok(Object.isFrozen(capability));
    assert.ok(Object.isFrozen(capability.prepare));
    assert.equal(receipt.entityCount, 1);
    assert.equal(capability.reconcile(preview, scene, 3), receipt);
});
