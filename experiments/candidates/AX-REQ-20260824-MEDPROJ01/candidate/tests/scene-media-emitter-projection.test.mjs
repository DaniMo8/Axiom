import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createSceneMediaEmitterProjectionCompiler } from "../src/world/scene-media-emitter-projection.ts";
const sceneId
= "019b86c7-4100-7000-8000-000000000001", audioId = "a".repeat(32), vfxId = "b".repeat(32), hash = "c".repeat(64), artifact = "d".repeat(64), digest
= Object.freeze(async (bytes) => createHash("sha256").update(bytes).digest("hex")), compiler = createSceneMediaEmitterProjectionCompiler(digest),
limits = Object.freeze({ maximumAudioEmitters: 16, maximumVfxEmitters: 16, maximumDecodedAudioBytes: 1000000, maximumParticleCapacity: 200000 }),
audioProduct = Object.freeze({ mime: "audio/ogg", encodedBytes: 100, decodedBytes: 1000, durationSeconds: 2, channels: 2, sampleRate: 48000 }),
vfxProduct = Object.freeze({ definition: Object.freeze({ kind: "smoke", seed: 1, columns: 2, rows: 2, slotsPerCell: 4, cellSize: 2, verticalSpan: 5,
        lifetimeTicks:
        60, speed: 1, windX: 0, windZ: 0 }), color: Object.freeze([1, .5, .25, 1]) }), record = (assetId, kind, product, overrides = {}) => Object
    .freeze({ assetId, kind, sourceHash: hash, artifactKey: artifact, validation: "valid", product, ...overrides }), component = (kind, payload) =>
    Object.freeze({ kind, payload }), transform = () => component("world.transform", Object.freeze({ positionX: 1, positionY: 2, positionZ: 3,
    rotationX:
    0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 })), intent = (assetId, kind) => component("world.placement-intent", Object.freeze({
    intentDigest: "e".repeat(64), assetId, assetKind: kind, placementIndex: 0, placementCount: 1, createdRevision: 1
})), audioConfig
= () => component("audio.source", Object.freeze({ enabled: true, autoplay: false, loop: false, bus: "effects", gain: 1, pitch: 1, spatialMode: "hrtf",
    referenceDistance:
    1, maximumDistance: 100 })), vfxConfig = () => component("vfx.emitter", Object.freeze({ enabled: true, autoplay: true, loop: true, intensity: 1,
    qualityPolicy: "game-default" })),
    entity = (id, assetId, kind, enabled = true) => Object.freeze({ id, enabled, components: Object.freeze([transform(), intent(assetId, kind),
        kind === "audio" ? audioConfig() : vfxConfig()]) }),
        scene = entities => Object.freeze({ sceneId, revision: 3, entities: Object.freeze(entities) }), assets = records => Object.freeze({
    generation: 7, records: Object.freeze(records)
});
test("projects separate deterministic Audio and VFX lanes with deduplicated resources", async () => {
    const one = entity("019b86c7-4100-7000-8000-000000000002", audioId, "audio"),
    two = entity("019b86c7-4100-7000-8000-000000000003", audioId, "audio"), three = entity("019b86c7-4100-7000-8000-000000000004", vfxId, "vfx"),
    a = await compiler.compile(scene([three, two, one]), assets([record(vfxId, "vfx", vfxProduct), record(audioId, "audio", audioProduct)]), limits),
    b = await compiler.compile(scene([one, two, three]), assets([record(audioId, "audio", audioProduct), record(vfxId, "vfx", vfxProduct)]), limits);
    assert.deepEqual(a, b);
    assert.equal(a.audio.length, 2);
    assert.equal(a.vfx.length, 1);
    assert.equal(a.resources.length, 2);
    assert.equal(a.playable, true);
    assert.ok(Object.isFrozen(a.audio));
    assert.ok(Object.isFrozen(a.vfx[0].definition));
});
test("binds every authoritative field into projection digest", async () => {
    const baseScene = scene([entity("019b86c7-4100-7000-8000-000000000002", audioId, "audio")]), baseAssets = assets([
        record(audioId, "audio", audioProduct)
    ]), base = await compiler.compile(baseScene, baseAssets, limits), variants = [Object.freeze({ ...baseScene, revision: 4 }), scene([
            Object.freeze({ ...baseScene.entities[0], components: Object
                    .freeze([component("world.transform", Object.freeze({ ...transform().payload, positionX: 9 })), intent(audioId, "audio"), audioConfig()]) })
        ])];
    for (const value of variants)
        assert.notEqual((await compiler.compile(value, baseAssets, limits)).projectionDigest, base.projectionDigest);
    assert.notEqual((await compiler.compile(baseScene,
    assets([record(audioId, "audio", Object.freeze({ ...audioProduct, decodedBytes: 1001 }))]), limits)).projectionDigest, base.projectionDigest);
});
test("returns exact missing, kind, validation, and product blockers", async () => {
    const id = "019b86c7-4100-7000-8000-000000000002", cases = [
        [assets([]), "MEDIA_ASSET_MISSING"], [assets([record(audioId, "vfx", vfxProduct)]), "MEDIA_KIND_MISMATCH"],
        [assets([record(audioId, "audio", audioProduct, { validation: "pending" })]), "MEDIA_ASSET_UNVALIDATED"],
        [assets([record(audioId, "audio", null)]), "AUDIO_PRODUCT_MISSING"]
    ];
    for (const [catalog, code] of cases) {
        const result = await compiler.compile(scene([entity(id, audioId, "audio")]), catalog, limits);
        assert.equal(result.blockers[0].code, code);
        assert.equal(result.playable, false);
        assert.equal(result.buildable, false);
        assert.ok(result.blockers[0].fix.length > 8);
    }
});
test("warnings remain visible without blocking", async () => {
    const result = await compiler.compile(scene([entity("019b86c7-4100-7000-8000-000000000002",
    audioId, "audio")]), assets([record(audioId, "audio", audioProduct, { validation: "warning" })]), limits);
    assert.equal(result.warnings[0].code, "MEDIA_ASSET_WARNING");
    assert.equal(result.playable, true);
});
test("enforces decoded Audio and aggregate particle budgets", async () => {
    const audioResult = await compiler.compile(scene([entity("019b86c7-4100-7000-8000-000000000002",
    audioId, "audio")]), assets([record(audioId, "audio", audioProduct)]), Object.freeze({ ...limits,
        maximumDecodedAudioBytes: 999 }));
    assert.equal(audioResult.blockers.at(-1).code, "AUDIO_DECODED_BUDGET_EXCEEDED");
    const vfxResult = await compiler.compile(scene([entity("019b86c7-4100-7000-8000-000000000003",
    vfxId, "vfx")]), assets([record(vfxId, "vfx", vfxProduct)]), Object.freeze({ ...limits,
        maximumParticleCapacity: 15 }));
    assert.equal(vfxResult.blockers.at(-1).code, "VFX_PARTICLE_BUDGET_EXCEEDED");
});
test("disabled emitters consume no lanes, resources, or budgets", async () => {
    const result = await compiler.compile(scene([entity("019b86c7-4100-7000-8000-000000000002",
    audioId, "audio", false)]), assets([record(audioId, "audio", audioProduct)]), limits);
    assert.equal(result.audio.length, 0);
    assert.equal(result.resources.length, 0);
    assert.equal(result.decodedAudioBytes, 0);
});
test("rejects hostile accessors, sparse arrays, duplicates, and mutable digest adapters", async () => {
    let invoked = false;
    const hostile = {};
    Object.defineProperty(hostile, "sceneId", { enumerable: true, get() { invoked = true; return sceneId; } });
    Object.defineProperty(hostile, "revision", { enumerable: true, value: 0 });
    Object.defineProperty(hostile, "entities", { enumerable: true, value: Object.freeze([]) });
    Object.freeze(hostile);
    await assert.rejects(compiler.compile(hostile, assets([]), limits), /shape/u);
    assert.equal(invoked, false);
    const sparse = [];
    sparse.length = 1;
    Object.freeze(sparse);
    await assert.rejects(compiler.compile(Object.freeze({ sceneId, revision: 0, entities: sparse }), assets([]), limits), /density/u);
    await assert.rejects(compiler.compile(scene([entity("019b86c7-4100-7000-8000-000000000002", audioId, "audio"),
        entity("019b86c7-4100-7000-8000-000000000002", audioId, "audio")]), assets([record(audioId, "audio", audioProduct)]), limits), /duplicated/u);
    assert.throws(() => createSceneMediaEmitterProjectionCompiler(async () => hash), /frozen/u);
});
test("rejects malformed normalized VFX products as an authored blocker", async () => {
    const bad = Object.freeze({ ...vfxProduct, definition: Object.freeze({ ...vfxProduct.definition,
            columns: 256, rows: 256, slotsPerCell: 1024 }) }), result = await compiler
        .compile(scene([entity("019b86c7-4100-7000-8000-000000000002", vfxId, "vfx")]), assets([record(vfxId, "vfx", bad)]), limits);
    assert.equal(result.blockers[0].code, "VFX_DEFINITION_INVALID");
});
test("is isolated from DOM, AudioContext, GPU, editor, and encoded source bytes", async () => {
    const source = await readFile(new URL("../src/world/scene-media-emitter-projection.ts", import.meta.url), "utf8");
    assert.doesNotMatch(source, /from\s+["']|document\.|AudioContext|WebGL|copyImportedAssetSource|Uint8Array\s*\[/u);
    assert.equal((source.match(/^export function /gmu) ?? []).length, 1);
});
