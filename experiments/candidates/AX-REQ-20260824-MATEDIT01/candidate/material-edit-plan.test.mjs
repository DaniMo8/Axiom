import assert from "node:assert/strict";
import test from "node:test";
import { performance } from "node:perf_hooks";
import { planMaterialAssetEdit } from "./material-edit-plan.ts";
const aid = "01890f32-7b2c-7cc8-98c4-dc0c0c07398f",
tex1 = "01890f32-7b2c-7cc8-98c4-dc0c0c073990", tex2 = "01890f32-7b2c-7cc8-98c4-dc0c0c073991", use = "01890f32-7b2c-7cc8-98c4-dc0c0c073992";
const freezeValues = (more = {}) => Object.freeze({ baseColor: Object.freeze([1, 1, 1, 1]), metallic: .2, roughness: .7, normalScale: 1,
    occlusionStrength: 1, emissive: Object.freeze([0, 0, 0]), alphaMode: "OPAQUE", alphaCutoff: .1, doubleSided: false,
    textures: Object.freeze({ "base-color": tex1, "metallic-roughness": null, normal: null, occlusion: null, emissive: null }), ...more });
const input = (more = {}) => Object.freeze({ assetId: aid, displayName: "Hero coat", slotKey: "body.coat", expectedAssetRevision: 7,
    expectedDependencyRevision: 9, current: freezeValues(), proposed: freezeValues({ roughness: .4, textures: Object.freeze({ "base-color": tex2,
            "metallic-roughness": null, normal: null, occlusion: null, emissive: null }) }), currentDependencies: Object.freeze([tex1]),
    availableTextures: Object.freeze([tex1, tex2]), usedBy: Object.freeze([use]), blenderAvailable: false, slotPresentAfterReimport: true, ...more });
test("binds stable identity, revisions, dependencies, Used By, preview and inverse", () => {
    const plan = planMaterialAssetEdit(input());
    assert.equal(plan.assetId, aid);
    assert.equal(plan.copyAssetIdText, aid);
    assert.deepEqual(plan.dependencies.added, [tex2]);
    assert.deepEqual(plan.dependencies.removed, [tex1]);
    assert.deepEqual(plan.usedBy, [use]);
    assert.equal(plan.preview.isolated, true);
    assert.equal(plan.preview.mutationAuthority, false);
    assert.equal(plan.undo.inverseValues.roughness, .7);
    assert.equal(plan.commitAuthority, false);
    assert.ok(Object.isFrozen(plan.validation.problems));
});
test("returns plain blockers and warnings without granting commit", () => {
    const proposed = freezeValues({ alphaMode: "BLEND", doubleSided: true, emissive: Object.freeze([20, 0, 0]), normalScale: 6,
        textures: Object.freeze({ "base-color": tex2, "metallic-roughness": tex2, normal: null, occlusion: null, emissive: null }) });
    const plan = planMaterialAssetEdit(input({ proposed }));
    assert.equal(plan.validation.commitEligible, false);
    assert.deepEqual(plan
        .validation.problems.map(p => p.code), ["texture-color-space-conflict", "high-emissive", "blend-cost", "double-sided-cost", "normal-scale"]);
});
test("preserves Asset ID and refuses silent index remap after reimport", () => {
    const plan = planMaterialAssetEdit(input({ slotPresentAfterReimport: false }));
    assert.equal(plan.reimport.preserveAssetId, true);
    assert.equal(plan.reimport.preserveBySlotKey, false);
    assert.equal(plan.reimport.silentIndexRemap, false);
    assert.equal(plan.reimport.priorGenerationRemainsActive, true);
    assert.equal(plan.validation.problems[0].code, "reimport-slot-missing");
});
test("discloses Blender and honest fallback actions", () => {
    const fallback = planMaterialAssetEdit(input()).blender;
    assert.match(fallback.limitation, /UV editing/u);
    assert.ok(fallback.actions.includes("replace-gltf"));
    const blender = planMaterialAssetEdit(input({ blenderAvailable: true })).blender;
    assert.deepEqual(blender.actions, ["open-source", "pull-through-staged-reimport"]);
});
test("has deterministic keyboard and contextual accessible projections", () => {
    const plan = planMaterialAssetEdit(input());
    assert.equal(plan.keyboardOrder[0], "copy-asset-id");
    assert.equal(plan.keyboardOrder.at(-1), "review-changes");
    assert.match(plan.accessibleNames.assetId, /Hero coat, slot body\.coat/u);
});
test("rejects hostile, mutable, unordered and self-referential inputs", () => {
    const cases = [{ ...input() }, input({ assetId: tex1, currentDependencies: Object.freeze([tex1]) }),
        input({ currentDependencies: Object.freeze([tex2, tex1]) }), input({ current: { ...freezeValues() } }), input({ displayName: " bad " })];
    for (const value of cases)
        assert.throws(() => planMaterialAssetEdit(value));
});
test("owns output and canonicalizes irrelevant cutoff", () => {
    const current = freezeValues({ alphaCutoff: .2 }), proposed = freezeValues({ alphaCutoff: .9 });
    const plan = planMaterialAssetEdit(input({ current, proposed }));
    assert.equal(plan.current.alphaCutoff, .5);
    assert.equal(plan.proposed.alphaCutoff, .5);
    assert.equal(plan.changed, false);
    assert.throws(() => { plan.proposed.textures.normal = tex2; }, TypeError);
});
test("plans 4,096 edits below amended 150 ms P95", () => {
    const run = () => {
        const start = performance.now();
        for (let i = 0; i < 4096; i++)
            planMaterialAssetEdit(input());
        return performance.now() - start;
    };
    for (let i = 0; i < 10; i++)
        run();
    const samples = Array.from({ length: 40 }, run).sort((a, b) => a - b), p95 = samples[Math.ceil(samples.length * .95) - 1];
    assert.ok(p95 < 150, `P95 ${p95.toFixed(4)} ms`);
});
