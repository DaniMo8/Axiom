import assert from "node:assert/strict";
import test from "node:test";
import { createProjectReferenceClosure } from "../src/project/project-reference-closure.ts";
import { assertProjectReferenceRepairPlan, createProjectAssetRepairPlan,
createProjectReferenceRepairPlan, createProjectSceneDeleteRepairPlan } from "../src/project/project-reference-repair-plan.ts";
const hash = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto
    .subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer)), id = (kind: "game-document" | "scene" | "asset", value: string) => Object.freeze({
    kind, value
}), game = id("game-document", "01890f70-7b2c-7cc8-98c4-dc0c0c07398f"), scene = id("scene", "01890f71-7b2c-7cc8-98c4-dc0c0c07398f"),
assetA = id("asset", "a".repeat(32)), assetB = id("asset", "b".repeat(32)), revisions = Object.freeze({ game: 4, scene: 4, asset: 4, data: 4 });
async function closure() {
    const resources = Object.freeze([game, scene, assetA, assetB].map(value =>
    Object.freeze({ id: value, revision: 4 }))), edges = Object.freeze([Object.freeze({ source: game, target: assetA, fieldPath: "/icon" }),
        Object.freeze({ source: scene, target: assetA, fieldPath: "/entities/hero/model" })]);
    return createProjectReferenceClosure(revisions, resources, edges, hash);
}
test("AX-PRJ-186 deterministically plans replace and migrate rewrites", async () => {
    const evidence = await closure(), replace
    = await createProjectReferenceRepairPlan(evidence, "replace", assetA, assetB, hash), migrate = await createProjectReferenceRepairPlan(evidence,
    "migrate", assetA, assetB, hash), repeated = await createProjectReferenceRepairPlan(evidence, "replace", assetA, assetB, hash);
    assert.deepEqual(replace, repeated);
    assert.equal(replace.rewrites.length, 2);
    assert.deepEqual(replace.blockers, []);
    assert.deepEqual(replace.rewrites.map(value => value.fieldPath), ["/icon", "/entities/hero/model"]);
    assert.equal(migrate.rewrites.length, 2);
    await assertProjectReferenceRepairPlan(replace, evidence, hash);
    assert.ok(Object.isFrozen(replace) && Object.isFrozen(replace.rewrites));
});
test("AX-PRJ-186 makes trash and delete incoming references explicit blockers", async () => {
    const evidence = await closure();
    for (const action of ["trash", "delete"] as const) {
        const plan = await createProjectReferenceRepairPlan(evidence, action, assetA, null, hash);
        assert.equal(plan.rewrites.length, 0);
        assert.equal(plan.blockers.length, 2);
        assert.ok(plan.blockers.every(value => value.reason === "incoming-reference"));
    }
    const free = await createProjectReferenceRepairPlan(evidence, "delete", assetB, null, hash);
    assert.deepEqual(free.blockers, []);
});
test("AX-PRJ-186/187 reject missing, wrong-kind, stale, and altered evidence", async () => {
    const evidence = await closure();
    await assert.rejects(createProjectReferenceRepairPlan(evidence, "replace", assetA, scene, hash), /replacement/u);
    await assert.rejects(createProjectReferenceRepairPlan(evidence, "delete", id("asset", "c".repeat(32)), null, hash), /target/u);
    const plan = await createProjectReferenceRepairPlan(evidence, "replace", assetA, assetB, hash);
    await assert.rejects(assertProjectReferenceRepairPlan(Object.freeze({ ...plan, planDigest: "0".repeat(64) }), evidence, hash), /altered/u);
    const newer = await createProjectReferenceClosure(Object.freeze({ ...revisions, asset: 5 }), evidence.resources, evidence.edges, hash);
    await assert.rejects(assertProjectReferenceRepairPlan(plan, newer, hash), /stale|altered/u);
});
test("AX-PRJ-188/189 bind Scene delete previews and Asset review to typed plans", async () => {
    const entity = Object.freeze({ kind: "entity" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" }), resources = Object.freeze([
        Object.freeze({ id: scene, revision: 4 }), Object.freeze({ id: entity, revision: 4 }),
        Object.freeze({ id: assetA, revision: 4 }), Object.freeze({ id: assetB, revision: 4 })
    ]), edges = Object.freeze([
        Object.freeze({ source: entity, target: assetA, fieldPath: "/components/model" })
    ]), evidence = await createProjectReferenceClosure(revisions, resources, edges, hash), preview = Object.freeze({ sceneId: scene.value, revision: 4,
        rootEntityId: entity.value, deletedEntityIds:
        Object.freeze([entity.value]), externalReferences: Object.freeze([]) }), scenePlan = await createProjectSceneDeleteRepairPlan(evidence,
        preview, hash), assetPlan = await createProjectAssetRepairPlan(evidence, "replace", assetA.value, assetB.value, hash);
    assert.equal(scenePlan.target.kind, "entity");
    assert.deepEqual(scenePlan.blockers, []);
    assert.equal(assetPlan.rewrites.length, 1);
    assert.equal(assetPlan.replacement?.value, assetB.value);
});
