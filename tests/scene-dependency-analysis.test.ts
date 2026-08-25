import test from "node:test";
import assert from "node:assert/strict";
import { analyzeSceneDependencies, composeSceneStreamingPlan } from "../src/project/scene-dependency-analysis.ts";
import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
const projectId = "01890f30-7b2c-7cc8-98c4-dc0c0c07398f", sceneId = "01890f31-7b2c-7cc8-98c4-dc0c0c07398f";
const assetId = "01890f32-7b2c-7cc8-98c4-dc0c0c07398f", missing = "01890f33-7b2c-7cc8-98c4-dc0c0c07398f";
test("AX-PRJ-093 resolves durable/source asset identities and reports missing cross-scene targets", () => {
    const project = validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1, projectId, revision: 0,
        worlds: [], assets: [{ id: assetId, name: "Prefab", kind: "axiom.prefab", payload: { format: "AXPFB1",
                    prefabId: "10000000000000000000000000000000" } }], scenes: [{ id: sceneId, name: "Start",
                kind: "axiom.scene-document", payload: { entities: [{ assetId: "10000000000000000000000000000000" }],
                    route: { targetSceneId: missing } } }], gameplay: [], data: [], extensions: {}, blobs: [] });
    assert.deepEqual(analyzeSceneDependencies(project), [{ sceneId, path: "$.route.targetSceneId",
            kind: "scene", targetId: missing }]);
});
test("AX-PRJ-094 produces stable active/preload asset residency plans", () => {
    const second = "01890f34-7b2c-7cc8-98c4-dc0c0c07398f";
    const project = validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1, projectId, revision: 0,
        worlds: [], assets: [{ id: assetId, name: "Model", kind: "model.gltf", payload: {
                    sourceKey: "10000000000000000000000000000000"
                } }], scenes: [
            { id: sceneId, name: "Start", kind: "axiom.scene-document", payload: { assetId } },
            { id: second, name: "Next", kind: "axiom.scene-document",
                payload: { assetId: "10000000000000000000000000000000" } }
        ],
        gameplay: [], data: [], extensions: {}, blobs: [] });
    assert.deepEqual(composeSceneStreamingPlan(project, sceneId, Object.freeze([second]), 1), {
        sceneIds: [sceneId, second], assetEntryIds: [assetId], unresolved: []
    });
    assert.throws(() => composeSceneStreamingPlan(project, sceneId, Object.freeze([second]), 0), /budget/u);
});
