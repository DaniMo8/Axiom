import assert from "node:assert/strict";
import test from "node:test";
import { assignIndoorSceneEntityIds, createIndoorGenerationRecipe, createIndoorScenePlan, applyIndoorSceneProjectEdit,
createIndoorBlockoutProjectEdit, createIndoorBlockoutScene, createIndoorPrefabDecodedScene, createIndoorPrefabDecodedSourcePlan,
createIndoorPrefabEntityMappings, createIndoorPrefabProjectEdit, createIndoorPrefabResidentScene, createIndoorPrefabSceneInstantiation,
createIndoorPrefabSceneInstantiationWithOverrides, createIndoorSceneProjectEdit, destroyIndoorBlockoutScene, destroyIndoorPrefabDecodedScene,
destroyIndoorPrefabDecodedSourcePlan, destroyIndoorPrefabResidentScene, destroyIndoorPrefabSceneInstantiation, destroyIndoorScenePlan,
destroyIndoorSceneProjectEdit, generateIndoorLayout, readIndoorPrefabInstanceOverrides, readIndoorPrefabSceneSnapshot, takeIndoorPrefabResidentScene,
readIndoorScenePlanSnapshot, readIndoorSceneProjectCommand, verifyIndoorLayout } from "../src/generation/indoor-generation.ts";
import { compileEntityWorld, destroyEntityWorld } from "../src/entity/entity-world.ts";
import { createPrefabTemplate, destroyPrefabTemplate } from "../src/entity/prefab-template.ts";
import { createNestedPrefabPlan, destroyNestedPrefabPlan, readNestedPrefabPlanSnapshot } from "../src/entity/nested-prefab-plan.ts";
import { createPortalVisibilityGraph } from "../src/render/portal-visibility.ts";
import { encodeProjectFile } from "../src/project/project-document.ts";
import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
import { appendProjectCommand, createProjectJournal } from "../src/project/project-journal.ts";
const frozen = <T>(values: T[]): readonly Readonly<T>[] => Object.freeze(values.map(value => Object.freeze(value)));
const archetypes = frozen([{ id: "room.all", capabilities: 0xffffffff, socketMask: 63 }]);
const nodes = frozen([
    { id: "start", requiredCapabilities: 1, acquiredKey: 0, requiredKey: -1 },
    { id: "gate", requiredCapabilities: 2, acquiredKey: -1, requiredKey: 0 },
    { id: "goal", requiredCapabilities: 4, acquiredKey: -1, requiredKey: -1 },
]);
const edges = frozen([{ from: 0, to: 1 }, { from: 1, to: 2 }]);
test("AX-GEN-001–003 generate and independently verify deterministic keyed layouts", () => {
    const recipe = createIndoorGenerationRecipe(nodes, edges, archetypes, Object.freeze([]), 0, 2);
    const first = generateIndoorLayout(recipe, 42), second = generateIndoorLayout(recipe, 42);
    assert.equal(first.status, "solved");
    assert.equal(verifyIndoorLayout(recipe, first), true);
    assert.deepEqual(first.x, second.x);
    assert.deepEqual(first.y, second.y);
    assert.deepEqual(first.z, second.z);
    assert.deepEqual(first.archetypes, second.archetypes);
    assert.deepEqual(first.orientations, second.orientations);
    assert.equal(first.acquiredKeys[0], 1);
    assert.equal(first.acquiredKeys[1], 1);
    assert.ok(first.x.every(value => Number.isInteger(value) && Math.abs(value * 8000) <= 262144000));
});
test("AX-GEN-002 preserves compatible overrides and reports explicit conflicts", () => {
    const override = frozen([{ nodeId: "start", archetypeId: "room.all", expectedSignature: "room.all:63",
            x: 7, y: -2, z: 3, orientation: 2 }]);
    const recipe = createIndoorGenerationRecipe(nodes, edges, archetypes, override, 0, 2);
    const result = generateIndoorLayout(recipe, 7);
    assert.equal(result.status, "solved");
    assert.equal(result.x[0], 7);
    assert.equal(result.y[0], -2);
    assert.equal(result.z[0], 3);
    assert.equal(result.orientations[0], 2);
    assert.equal(result.conflicts.length, 0);
    const conflictOverride = frozen([{ nodeId: "missing", archetypeId: "room.all", expectedSignature: "room.all:63",
            x: 0, y: 0, z: 0, orientation: 0 }]);
    const conflictRecipe = createIndoorGenerationRecipe(nodes, edges, archetypes, conflictOverride, 0, 2);
    const conflicted = generateIndoorLayout(conflictRecipe, 7);
    assert.deepEqual(conflicted.conflicts, [{ nodeId: "missing", reason: "missing-node" }]);
    assert.equal(verifyIndoorLayout(conflictRecipe, conflicted), true);
});
test("AX-GEN-001 rejects bypassable gates and AX-GEN-002 exhausts impossible geometry", () => {
    const bypassNodes = frozen([
        { id: "start", requiredCapabilities: 0, acquiredKey: -1, requiredKey: -1 },
        { id: "key", requiredCapabilities: 0, acquiredKey: 0, requiredKey: -1 },
        { id: "bypass", requiredCapabilities: 0, acquiredKey: -1, requiredKey: -1 },
        { id: "gate", requiredCapabilities: 0, acquiredKey: -1, requiredKey: 0 },
    ]);
    const bypassEdges = frozen([{ from: 0, to: 1 }, { from: 1, to: 3 }, { from: 0, to: 2 }, { from: 2, to: 3 }]);
    assert.throws(() => createIndoorGenerationRecipe(bypassNodes, bypassEdges, archetypes, Object.freeze([]), 0, 3), /dominate/u);
    const completeNodes = frozen(Array.from({ length: 4 }, (_, index) => ({ id: `node.${index}`,
        requiredCapabilities: 0, acquiredKey: -1, requiredKey: -1 })));
    const completeEdges = frozen([{ from: 0, to: 1 }, { from: 0, to: 2 }, { from: 0, to: 3 },
        { from: 1, to: 2 }, { from: 1, to: 3 }, { from: 2, to: 3 }]);
    const impossible = createIndoorGenerationRecipe(completeNodes, completeEdges, archetypes, Object.freeze([]), 0, 3, 2, 1000);
    const result = generateIndoorLayout(impossible, 1);
    assert.equal(result.status, "exhausted");
    assert.equal(verifyIndoorLayout(impossible, result), false);
    assert.equal(result.x.length, 0);
    assert.ok(result.searchNodes <= 1001);
});
test("AX-GEN-001/003 reject hostile structure and mutated output", () => {
    assert.throws(() => createIndoorGenerationRecipe([...nodes], edges, archetypes, Object.freeze([]), 0, 2), TypeError);
    assert.throws(() => createIndoorGenerationRecipe(nodes, frozen([{ from: 1, to: 0 }]), archetypes, Object.freeze([]), 0, 2), /cyclic/u);
    const recipe = createIndoorGenerationRecipe(nodes, edges, archetypes, Object.freeze([]), 0, 2);
    const result = generateIndoorLayout(recipe, 0);
    result.x[0] = 99;
    assert.throws(() => verifyIndoorLayout(recipe, result), /mutated/u);
    assert.throws(() => verifyIndoorLayout(Object.freeze({ kind: "axiom-indoor-generation-recipe" }), result), /foreign/u);
});
test("AX-GEN-002 verifies branch, spatial-cycle, multi-floor, and 128-room corpora", () => {
    const corpusNodes = frozen(Array.from({ length: 7 }, (_, index) => ({ id: `branch.${index}`,
        requiredCapabilities: 0, acquiredKey: -1, requiredKey: -1 })));
    const corpusEdges = frozen([{ from: 0, to: 1 }, { from: 0, to: 2 }, { from: 1, to: 3 },
        { from: 2, to: 3 }, { from: 3, to: 4 }, { from: 3, to: 5 }, { from: 4, to: 6 }, { from: 5, to: 6 }]);
    const recipe = createIndoorGenerationRecipe(corpusNodes, corpusEdges, archetypes, Object.freeze([]), 0, 6);
    let solved = 0, vertical = 0;
    for (let seed = 0; seed < 1000; seed += 1) {
        const result = generateIndoorLayout(recipe, seed);
        if (result.status === "solved") {
            solved += 1;
            assert.equal(verifyIndoorLayout(recipe, result), true);
            if (result.y.some(value => value !== result.y[0]))
                vertical += 1;
        }
    }
    assert.ok(solved >= 900);
    assert.ok(vertical > 0);
    const maximumNodes = frozen(Array.from({ length: 128 }, (_, index) => ({ id: `maximum.${index.toString().padStart(3, "0")}`,
        requiredCapabilities: 0, acquiredKey: -1, requiredKey: -1 })));
    const maximumEdges = frozen(Array.from({ length: 127 }, (_, index) => ({ from: index, to: index + 1 })));
    const maximumRecipe = createIndoorGenerationRecipe(maximumNodes, maximumEdges, archetypes, Object.freeze([]), 0, 127);
    const maximum = generateIndoorLayout(maximumRecipe, 123456789);
    assert.equal(maximum.status, "solved");
    assert.equal(maximum.x.length, 128);
    assert.equal(verifyIndoorLayout(maximumRecipe, maximum), true);
});
test("AX-GEN-001–003 preserve all sixteen ordered key gates", () => {
    const keyedNodes = [];
    for (let key = 0; key < 16; key += 1) {
        keyedNodes.push({ id: `key.${key}`, requiredCapabilities: 0, acquiredKey: key, requiredKey: -1 });
        keyedNodes.push({ id: `gate.${key}`, requiredCapabilities: 0, acquiredKey: -1, requiredKey: key });
    }
    keyedNodes.push({ id: "goal", requiredCapabilities: 0, acquiredKey: -1, requiredKey: -1 });
    const keyedEdges = Array.from({ length: keyedNodes.length - 1 }, (_, index) => ({ from: index, to: index + 1 }));
    const recipe = createIndoorGenerationRecipe(frozen(keyedNodes), frozen(keyedEdges), archetypes, Object.freeze([]), 0, 32);
    const result = generateIndoorLayout(recipe, 0xffffffff);
    assert.equal(result.status, "solved");
    assert.equal(verifyIndoorLayout(recipe, result), true);
    assert.equal(result.acquiredKeys[31], 0xffff);
    assert.equal(result.acquiredKeys[32], 0xffff);
});
test("AX-GEN-004–007 compile proof-linked portal products and durable assignments", () => {
    const recipe = createIndoorGenerationRecipe(nodes, edges, archetypes, Object.freeze([]), 0, 2);
    const result = generateIndoorLayout(recipe, 42), mappings = frozen([
        { archetypeId: "room.all", prefabId: "0123456789abcdef0123456789abcdef" },
    ]);
    const plan = createIndoorScenePlan(recipe, result, mappings), snapshot = readIndoorScenePlanSnapshot(plan);
    assert.equal(snapshot.rooms.length, 3);
    assert.equal(snapshot.portals.length, 4);
    assert.equal(snapshot.navigation.length, 2);
    assert.equal(snapshot.roomBounds.length, 18);
    assert.equal(createPortalVisibilityGraph(3, snapshot.portals).portalCount, 4);
    const assignments = Object.freeze(snapshot.rooms.map((room, index) => Object.freeze({ provenance: room.provenance,
        entityId: `00000000-0000-4000-8000-${index.toString().padStart(12, "0")}` })));
    const assigned = assignIndoorSceneEntityIds(plan, assignments);
    assert.equal(assigned.planHash, snapshot.planHash);
    assert.equal(assigned.rooms.length, 3);
    assert.deepEqual(assigned.roomAssignments.map(value => value.room), [0, 1, 2]);
    assert.deepEqual(assigned.roomAssignments.map(value => value.entityId), assignments.map(value => value.entityId));
    snapshot.roomBounds.fill(99);
    assert.notDeepEqual(readIndoorScenePlanSnapshot(plan).roomBounds, snapshot.roomBounds);
    const replay = createIndoorScenePlan(recipe, generateIndoorLayout(recipe, 42), mappings);
    assert.equal(replay.planHash, plan.planHash);
    destroyIndoorScenePlan(replay);
    destroyIndoorScenePlan(plan);
    destroyIndoorScenePlan(plan);
    assert.equal(plan.closed, true);
    assert.equal(plan.roomCount, 0);
    assert.throws(() => readIndoorScenePlanSnapshot(plan), /closed/u);
});
test("AX-GEN-004/005 reject mappings and durable identity before publication", () => {
    const recipe = createIndoorGenerationRecipe(nodes, edges, archetypes, Object.freeze([]), 0, 2);
    const result = generateIndoorLayout(recipe, 1);
    assert.throws(() => createIndoorScenePlan(recipe, result, frozen([{ archetypeId: "wrong", prefabId: "0123456789abcdef0123456789abcdef" }])), /mapping/u);
    const plan = createIndoorScenePlan(recipe, result, frozen([{ archetypeId: "room.all", prefabId: "0123456789abcdef0123456789abcdef" }]));
    const snapshot = readIndoorScenePlanSnapshot(plan);
    const duplicate = Object.freeze(snapshot.rooms.map(room => Object.freeze({ provenance: room.provenance,
        entityId: "00000000-0000-4000-8000-000000000000" })));
    assert.throws(() => assignIndoorSceneEntityIds(plan, duplicate), /assignment/u);
    assert.equal(plan.closed, false);
    destroyIndoorScenePlan(plan);
});
async function projectEditFixture() {
    const recipe = createIndoorGenerationRecipe(nodes, edges, archetypes, Object.freeze([]), 0, 2);
    const result = generateIndoorLayout(recipe,
    4), plan = createIndoorScenePlan(recipe, result, frozen([{ archetypeId: "room.all", prefabId: "0123456789abcdef0123456789abcdef" }]));
    const snapshot = readIndoorScenePlanSnapshot(plan);
    const assignments = Object.freeze(snapshot.rooms.map((room, index) => Object.freeze({ provenance: room.provenance,
        entityId: `${(0x01891000 + index).toString(16).padStart(8, "0")}-7b2c-7cc8-98c4-dc0c0c07398f` })));
    return { plan, assigned: assignIndoorSceneEntityIds(plan, assignments) };
}
test("AX-GEN-008–011 create one journal-ready exact undoable project edit", async () => {
    const { plan, assigned } = await projectEditFixture(), projectId = "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f";
    const initialSceneId = "01890f3f-7b2c-7cc8-98c4-dc0c0c07398f", assetId = "01890f40-7b2c-7cc8-98c4-dc0c0c07398f";
    const sceneId = "01890f41-7b2c-7cc8-98c4-dc0c0c07398f", commandId = "01890f42-7b2c-7cc8-98c4-dc0c0c07398f";
    const project = validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1, projectId, revision: 0,
        worlds: [], assets: [{ id: assetId, name: "Room", kind: "prefab",
                payload: { sourceKey: "0123456789abcdef0123456789abcdef" } }],
        scenes: [{ id: initialSceneId, name: "Initial", kind: "scene", payload: { roots: [] } }],
        gameplay: [], data: [], extensions: {}, blobs: [] });
    const digest = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
    const edit = await createIndoorSceneProjectEdit(project, assigned, sceneId, "Generated", commandId, digest);
    const forward = applyIndoorSceneProjectEdit(edit, "forward"), inverse = applyIndoorSceneProjectEdit(edit, "inverse");
    assert.equal(forward.revision, 1);
    assert.equal(forward.scenes.length, 2);
    assert.deepEqual(encodeProjectFile(inverse), encodeProjectFile(project));
    assert.deepEqual(encodeProjectFile(applyIndoorSceneProjectEdit(edit, "forward")), encodeProjectFile(forward));
    const command = readIndoorSceneProjectCommand(edit);
    assert.deepEqual(command.readIds, [assetId]);
    assert.deepEqual(command.writeIds, [sceneId, ...assigned.rooms.map(value => value.entityId)].sort());
    const journal = createProjectJournal(projectId, 0, command.previousHash, 4, 1048576);
    assert.equal(appendProjectCommand(journal, command), 1);
    destroyIndoorSceneProjectEdit(edit);
    destroyIndoorSceneProjectEdit(edit);
    assert.equal(edit.closed, true);
    assert.throws(() => applyIndoorSceneProjectEdit(edit, "forward"), /closed/u);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-008 rejects missing prefab and detects assigned mutation during digest", async () => {
    const { plan, assigned } = await projectEditFixture();
    const project = validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1,
        projectId: "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f", revision: 0, worlds: [], assets: [],
        scenes: [{ id: "01890f3f-7b2c-7cc8-98c4-dc0c0c07398f", name: "Initial", kind: "scene", payload: {} }],
        gameplay: [], data: [], extensions: {}, blobs: [] });
    const sceneId = "01890f41-7b2c-7cc8-98c4-dc0c0c07398f", commandId = "01890f42-7b2c-7cc8-98c4-dc0c0c07398f";
    const digest = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
    await assert.rejects(() => createIndoorSceneProjectEdit(project, assigned, sceneId, "Generated", commandId, digest), /missing/u);
    const withAsset = validateProjectEnvelope({ ...project, assets: [{ id: "01890f40-7b2c-7cc8-98c4-dc0c0c07398f",
                name: "Room", kind: "prefab", payload: { sourceKey: "0123456789abcdef0123456789abcdef" } }] });
    let calls = 0;
    await assert.rejects(() => createIndoorSceneProjectEdit(withAsset, assigned, sceneId, "Generated", commandId, async (bytes) => {
        calls += 1;
        if (calls === 1)
            assigned.roomBounds[0] = 999;
        return digest(bytes);
    }), /changed during/u);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-008–011 fail closed for hostile identities, revisions, adapters, directions, and owners", async () => {
    const { plan, assigned } = await projectEditFixture();
    const assetId = "01890f40-7b2c-7cc8-98c4-dc0c0c07398f";
    const base = validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1,
        projectId: "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f", revision: 0, worlds: [],
        assets: [{ id: assetId, name: "Room", kind: "prefab",
                payload: { sourceKey: "0123456789abcdef0123456789abcdef" } }], scenes: [], gameplay: [], data: [],
        extensions: {}, blobs: [] });
    const sceneId = "01890f41-7b2c-7cc8-98c4-dc0c0c07398f", commandId = "01890f42-7b2c-7cc8-98c4-dc0c0c07398f";
    const digest = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
    await assert.rejects(() =>
    createIndoorSceneProjectEdit({ ...base, revision: Number.MAX_SAFE_INTEGER }, assigned, sceneId, "Generated", commandId, digest), /exhausted/u);
    await assert.rejects(() => createIndoorSceneProjectEdit(base, assigned, sceneId, "", commandId, digest));
    await assert.rejects(() => createIndoorSceneProjectEdit(base, assigned, sceneId, "Generated", sceneId, digest), /identity/u);
    await assert.rejects(() => createIndoorSceneProjectEdit(base,
    assigned, sceneId, "Generated", commandId, async () => { throw new Error("digest unavailable"); }), /digest unavailable/u);
    assert.throws(() => applyIndoorSceneProjectEdit(Object.freeze({ kind: "foreign" }) as never, "forward"), /foreign/u);
    assert.throws(() => readIndoorSceneProjectCommand(Object.freeze({ kind: "foreign" }) as never), /foreign/u);
    assert.throws(() => destroyIndoorSceneProjectEdit(Object.freeze({ kind: "foreign" }) as never), /foreign/u);
    const edit = await createIndoorSceneProjectEdit(base, assigned, sceneId, "Generated", commandId, digest);
    assert.throws(() => applyIndoorSceneProjectEdit(edit, "sideways" as never), /direction/u);
    const first = readIndoorSceneProjectCommand(edit);
    assert.throws(() => { (first.payload as Record<string, unknown>)["operation"] = "tampered"; }, TypeError);
    assert.equal((readIndoorSceneProjectCommand(edit).payload as Record<string, unknown>)["operation"], "add-generated-indoor-scene");
    destroyIndoorSceneProjectEdit(edit);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-012–014 compile shared prefab hierarchies under durable room anchors", async () => {
    const { plan, assigned } = await projectEditFixture(), prefabId = "0123456789abcdef0123456789abcdef";
    const template = createPrefabTemplate(prefabId, frozen([
        { localId: "10000000000000000000000000000000", parentLocalId: null, componentMask: 1,
            translation: Object.freeze([1, 0, 0]) },
        { localId: "20000000000000000000000000000000", parentLocalId: "10000000000000000000000000000000",
            componentMask: 2, translation: Object.freeze([0, 2, 0]) },
    ]));
    const nested = createNestedPrefabPlan(prefabId, Object.freeze([template]), Object.freeze([]));
    const occurrenceKeys = readNestedPrefabPlanSnapshot(nested).map(value => value.key);
    let identity = 0x01893000;
    const mappings = Object.freeze(assigned.rooms.flatMap(room => occurrenceKeys.map(key => Object.freeze({
        provenance: room.provenance, key,
        entityId: `${(identity++).toString(16).padStart(8, "0")}-7b2c-8cc8-98c4-dc0c0c07398f`,
    }))));
    const owner = createIndoorPrefabSceneInstantiation(assigned, frozen([{ prefabId, plan: nested }]), mappings);
    assert.deepEqual(readIndoorPrefabInstanceOverrides(owner), []);
    assert.equal(owner.roomCount, assigned.rooms.length);
    assert.equal(owner.entityCount, assigned.rooms.length * 3);
    const snapshot = readIndoorPrefabSceneSnapshot(owner);
    assert.equal(snapshot.descriptors.length, owner.entityCount);
    assert.equal(snapshot.occurrences.length, mappings.length);
    for (let room = 0; room < assigned.rooms.length; room += 1) {
        const anchor = snapshot.descriptors[room * 3]!, root = snapshot.descriptors[room * 3 + 1]!, child = snapshot.descriptors[room * 3 + 2]!;
        assert.equal(anchor.id, assigned.rooms[room]!.entityId);
        assert.equal(anchor.parentId, null);
        assert.equal(root.parentId, anchor.id);
        assert.equal(child.parentId, root.id);
    }
    const world = compileEntityWorld(snapshot.descriptors, snapshot.descriptors.length);
    destroyEntityWorld(world);
    assert.throws(() => { (snapshot.descriptors[0]!.translation as unknown as number[])[0] = 999; }, TypeError);
    assert.equal(readIndoorPrefabSceneSnapshot(owner).descriptors[0]!.translation[0], assigned.rooms[0]!.translation[0]);
    destroyIndoorPrefabSceneInstantiation(owner);
    destroyIndoorPrefabSceneInstantiation(owner);
    assert.equal(owner.closed, true);
    assert.equal(owner.entityCount, 0);
    assert.throws(() => readIndoorPrefabSceneSnapshot(owner), /closed/u);
    assert.equal(nested.closed, false);
    assert.equal(template.closed, false);
    destroyNestedPrefabPlan(nested);
    destroyPrefabTemplate(template);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-018 allocates exact durable child mappings for direct compiler consumption", async () => {
    const { plan, assigned } = await projectEditFixture(), prefabId = "0123456789abcdef0123456789abcdef";
    const template = createPrefabTemplate(prefabId, frozen([
        { localId: "10000000000000000000000000000000", parentLocalId: null, componentMask: 1,
            translation: Object.freeze([0, 0, 0]) },
        { localId: "20000000000000000000000000000000", parentLocalId: "10000000000000000000000000000000",
            componentMask: 2, translation: Object.freeze([1, 0, 0]) },
    ]));
    const nested = createNestedPrefabPlan(prefabId, Object.freeze([template]), Object.freeze([]));
    const calls: Array<readonly [
        string,
        string,
        number
    ]> = [];
    const mappings = createIndoorPrefabEntityMappings(assigned, frozen([{ prefabId, plan: nested }]), (provenance, key, ordinal) => {
        calls.push([provenance, key, ordinal]);
        return `${(0x04000000 + ordinal).toString(16).padStart(8, "0")}-7b2c-8cc8-98c4-dc0c0c07398f`;
    });
    assert.equal(Object.isFrozen(mappings), true);
    assert.equal(mappings.length, assigned.rooms.length * 2);
    assert.deepEqual(calls.map(value => value[2]), Array.from({ length: mappings.length }, (_value, index) => index));
    assert.deepEqual(mappings.map(value => [value.provenance, value.key]), calls.map(value => [value[0], value[1]]));
    const owner = createIndoorPrefabSceneInstantiation(assigned, frozen([{ prefabId, plan: nested }]), mappings);
    assert.equal(owner.entityCount, assigned.rooms.length * 3);
    destroyIndoorPrefabSceneInstantiation(owner);
    assert.throws(() => createIndoorPrefabEntityMappings(assigned, frozen([{ prefabId, plan: nested }]), () => assigned.rooms[0]!.entityId), /duplicated/u);
    assert.throws(() =>
    createIndoorPrefabEntityMappings(assigned, frozen([{ prefabId, plan: nested }]), () => "04000000-7b2c-8cc8-98c4-dc0c0c07398f"), /duplicated/u);
    destroyNestedPrefabPlan(nested);
    destroyPrefabTemplate(template);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-018 rejects callback-time nested-plan closure without partial publication", async () => {
    const { plan, assigned } = await projectEditFixture(), prefabId = "0123456789abcdef0123456789abcdef";
    const template = createPrefabTemplate(prefabId, frozen([{ localId: "10000000000000000000000000000000",
            parentLocalId: null, componentMask: 0, translation: Object.freeze([0, 0, 0]) }]));
    const nested = createNestedPrefabPlan(prefabId, Object.freeze([template]), Object.freeze([]));
    let calls = 0;
    assert.throws(() => createIndoorPrefabEntityMappings(assigned, frozen([{ prefabId, plan: nested }]), (_provenance, _key, ordinal) => {
        calls += 1;
        if (ordinal === 0)
            destroyNestedPrefabPlan(nested);
        return `${(0x05000000 + ordinal).toString(16).padStart(8, "0")}-7b2c-8cc8-98c4-dc0c0c07398f`;
    }), /unavailable/u);
    assert.equal(calls, assigned.rooms.length);
    destroyNestedPrefabPlan(nested);
    destroyPrefabTemplate(template);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-019–021 compile sparse overrides and persist exact prefab project transactions", async () => {
    const { plan, assigned } = await projectEditFixture(), prefabId = "0123456789abcdef0123456789abcdef";
    const template = createPrefabTemplate(prefabId, frozen([
        { localId: "10000000000000000000000000000000", parentLocalId: null, componentMask: 1,
            translation: Object.freeze([1, 0, 0]) },
        { localId: "20000000000000000000000000000000", parentLocalId: "10000000000000000000000000000000",
            componentMask: 2, translation: Object.freeze([0, 2, 0]) },
    ]));
    const nested = createNestedPrefabPlan(prefabId, Object.freeze([template]), Object.freeze([]));
    let identity = 0x018a0000;
    const bindings = frozen([{ prefabId, plan: nested }]);
    const mappings = createIndoorPrefabEntityMappings(assigned, bindings, () => `${(identity++).toString(16).padStart(8, "0")}-7b2c-7cc8-98c4-dc0c0c07398f`);
    const target = mappings[0]!, overrides = frozen([{ provenance: target.provenance, key: target.key,
            field: "translation.x" as const, value: 7 }]);
    const compiled = createIndoorPrefabSceneInstantiationWithOverrides(assigned, bindings, mappings, overrides);
    const snapshot = readIndoorPrefabSceneSnapshot(compiled), descriptor = snapshot.descriptors.find(value => value.id === target.entityId)!;
    assert.equal(descriptor.translation[0], 7);
    const ledger = readIndoorPrefabInstanceOverrides(compiled);
    assert.deepEqual(ledger, overrides);
    assert.equal(Object.isFrozen(ledger), true);
    assert.notEqual(ledger, overrides);
    const assetId = "01890f40-7b2c-7cc8-98c4-dc0c0c07398f", sceneId = "01890f41-7b2c-7cc8-98c4-dc0c0c07398f";
    const commandId = "01890f42-7b2c-7cc8-98c4-dc0c0c07398f";
    const project = validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1,
        projectId: "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f", revision: 0, worlds: [],
        assets: [{ id: assetId, name: "Room", kind: "prefab", payload: { sourceKey: prefabId } }],
        scenes: [{ id: "01890f3f-7b2c-7cc8-98c4-dc0c0c07398f", name: "Initial", kind: "scene", payload: {} }],
        gameplay: [], data: [], extensions: {}, blobs: [] });
    const digest = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
    const edit = await createIndoorPrefabProjectEdit(project, assigned, compiled, sceneId, "Prefab Generated", commandId, digest);
    const forward = applyIndoorSceneProjectEdit(edit, "forward"), scene = forward.scenes.at(-1)!;
    assert.equal(scene.kind, "generated-indoor-prefab");
    const payload = scene.payload as {
        mappings: readonly unknown[];
        overrides: readonly unknown[];
    };
    assert.equal(payload.mappings.length, mappings.length);
    assert.deepEqual(payload.overrides, overrides);
    assert.deepEqual(encodeProjectFile(applyIndoorSceneProjectEdit(edit, "inverse")), encodeProjectFile(project));
    const command = readIndoorSceneProjectCommand(edit);
    assert.deepEqual(command.readIds, [assetId]);
    assert.deepEqual(command.writeIds, [sceneId, ...snapshot.descriptors.map(value => value.id)].sort());
    destroyIndoorSceneProjectEdit(edit);
    destroyIndoorPrefabSceneInstantiation(compiled);
    assert.deepEqual(ledger, overrides);
    assert.throws(() => readIndoorPrefabInstanceOverrides(compiled), /closed/u);
    destroyNestedPrefabPlan(nested);
    destroyPrefabTemplate(template);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-019/021 reject stale overrides and mismatched compiled ownership", async () => {
    const first = await projectEditFixture(), second = await projectEditFixture(), prefabId = "0123456789abcdef0123456789abcdef";
    const template = createPrefabTemplate(prefabId, frozen([{ localId: "10000000000000000000000000000000",
            parentLocalId: null, componentMask: 1, translation: Object.freeze([0, 0, 0]) }]));
    const nested = createNestedPrefabPlan(prefabId, Object.freeze([template]), Object.freeze([])), bindings = frozen([{ prefabId, plan: nested }]);
    let identity = 0x018b0000;
    const mappings
    = createIndoorPrefabEntityMappings(first.assigned, bindings, () => `${(identity++).toString(16).padStart(8, "0")}-7b2c-7cc8-98c4-dc0c0c07398f`);
    assert.throws(() => createIndoorPrefabSceneInstantiationWithOverrides(first
        .assigned, bindings, mappings, frozen([{ provenance: first.assigned.rooms[0]!.provenance, key: `${mappings[0]!.key}f`,
            field: "translation.x", value: 1 }])), /domain/u);
    const validKey = mappings[0]!.key, provenance = mappings[0]!.provenance;
    assert.throws(() => createIndoorPrefabSceneInstantiationWithOverrides(first
        .assigned, bindings, mappings, frozen([{ provenance, key: validKey, field: "translation.x", value: 2 },
        { provenance, key: validKey, field: "componentMask", value: 1 }])), /order/u);
    assert.throws(() => createIndoorPrefabSceneInstantiationWithOverrides(first
        .assigned, bindings, mappings, frozen([{ provenance, key: validKey, field: "componentMask", value: 0x1000000 }])), /value/u);
    const compiled = createIndoorPrefabSceneInstantiationWithOverrides(first.assigned, bindings, mappings, Object.freeze([]));
    const project = validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1,
        projectId: "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f", revision: 0, worlds: [],
        assets: [{ id: "01890f40-7b2c-7cc8-98c4-dc0c0c07398f", name: "Room", kind: "prefab", payload: { sourceKey: prefabId } }],
        scenes: [], gameplay: [], data: [], extensions: {}, blobs: [] });
    const digest = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
    second.assigned.roomBounds[0] = 999;
    await assert.rejects(() => createIndoorPrefabProjectEdit(project,
    second.assigned, compiled, "01890f41-7b2c-7cc8-98c4-dc0c0c07398f", "Mismatch", "01890f42-7b2c-7cc8-98c4-dc0c0c07398f", digest), /mismatched/u);
    const ambiguous = validateProjectEnvelope({ ...project, assets: [...project.assets,
            { id: "01890f43-7b2c-7cc8-98c4-dc0c0c07398f", name: "Duplicate", kind: "prefab", payload: { sourceKey: prefabId } }] });
    await assert.rejects(() => createIndoorPrefabProjectEdit(ambiguous,
    first.assigned, compiled, "01890f41-7b2c-7cc8-98c4-dc0c0c07398f", "Ambiguous", "01890f42-7b2c-7cc8-98c4-dc0c0c07398f", digest), /ambiguous/u);
    let digestCalls = 0;
    await assert.rejects(() => createIndoorPrefabProjectEdit(project,
    first.assigned, compiled, "01890f41-7b2c-7cc8-98c4-dc0c0c07398f", "Mutation", "01890f42-7b2c-7cc8-98c4-dc0c0c07398f", async (bytes) => {
        digestCalls += 1;
        if (digestCalls === 1)
            destroyIndoorPrefabSceneInstantiation(compiled);
        return digest(bytes);
    }), /closed|changed/u);
    destroyIndoorPrefabSceneInstantiation(compiled);
    destroyNestedPrefabPlan(nested);
    destroyPrefabTemplate(template);
    destroyIndoorScenePlan(first.plan);
    destroyIndoorScenePlan(second.plan);
});
test("AX-GEN-022–023 compose static prefab scenes without duplicating geometry", async () => {
    const { plan, assigned } = await projectEditFixture(), prefabId = "0123456789abcdef0123456789abcdef";
    const template = createPrefabTemplate(prefabId, frozen([
        { localId: "10000000000000000000000000000000", parentLocalId: null, componentMask: 1,
            translation: Object.freeze([1, 0, 0]) },
        { localId: "20000000000000000000000000000000", parentLocalId: "10000000000000000000000000000000",
            componentMask: 2, translation: Object.freeze([0, 2, 0]) },
    ]));
    const nested = createNestedPrefabPlan(prefabId, Object.freeze([template]), Object.freeze([]));
    const bindings = frozen([{ prefabId, plan: nested }]);
    let identity = 0x06000000;
    const mappings = createIndoorPrefabEntityMappings(assigned, bindings, () => `${(identity++).toString(16).padStart(8, "0")}-7b2c-8cc8-98c4-dc0c0c07398f`);
    const compiled = createIndoorPrefabSceneInstantiation(assigned, bindings, mappings);
    const blockout = createIndoorBlockoutScene(assigned), sourceScene = blockout.scene!;
    const keys = readNestedPrefabPlanSnapshot(nested).map(value => value.key);
    const source = Object.freeze({ sourceKey: prefabId, scene: sourceScene,
        renderables: frozen(keys.map(key => ({ key, mesh: 0 }))) });
    const owner = createIndoorPrefabDecodedScene(compiled, Object.freeze([source])), scene = owner.scene!;
    assert.equal(owner.sourceCount, 1);
    assert.equal(owner.occurrenceCount, mappings.length);
    assert.equal(scene.nodes.length, compiled.entityCount);
    assert.equal(scene.roots.length, assigned.rooms.length);
    assert.equal(scene.meshes.length, 1);
    assert.equal(scene.materials.length, sourceScene.materials.length);
    assert.equal(scene.meshes[0]!.primitives[0]!.vertices, sourceScene.meshes[0]!.primitives[0]!.vertices);
    assert.equal(scene.meshes[0]!.primitives[0]!.indices, sourceScene.meshes[0]!.primitives[0]!.indices);
    const snapshot = readIndoorPrefabSceneSnapshot(compiled);
    for (let index = 0; index < scene.nodes.length; index += 1) {
        const descriptor = snapshot.descriptors[index]!, node = scene.nodes[index]!;
        assert.deepEqual([...node.translation], descriptor.translation.map(Math.fround));
        assert.equal(node.parent, descriptor.parentId === null ? -1
            : snapshot.descriptors.findIndex(value => value.id === descriptor.parentId));
        assert.equal(node.mesh, descriptor.parentId === null ? -1 : 0);
    }
    assert.throws(() => createIndoorPrefabDecodedScene(compiled, Object.freeze([Object.freeze({ ...source,
            renderables: frozen([{ key: keys[0]!, mesh: 0 }]) })])), /unresolved/u);
    assert.throws(() => createIndoorPrefabDecodedScene(compiled, Object.freeze([Object.freeze({ ...source,
            sourceKey: "1123456789abcdef0123456789abcdef" })])), /unresolved|unused/u);
    assert.throws(() => destroyIndoorPrefabDecodedScene(Object.freeze({ kind: "foreign" }) as never), /foreign/u);
    destroyIndoorPrefabDecodedScene(owner);
    destroyIndoorPrefabDecodedScene(owner);
    assert.equal(owner.closed, true);
    assert.equal(owner.scene, null);
    assert.equal(sourceScene.meshes[0]!.primitives[0]!.vertices.length, 192);
    destroyIndoorBlockoutScene(blockout);
    destroyIndoorPrefabSceneInstantiation(compiled);
    destroyNestedPrefabPlan(nested);
    destroyPrefabTemplate(template);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-024–028 preserve full source transforms and transfer image ownership exactly", async () => {
    const { plan, assigned } = await projectEditFixture(), sourceKey = "0123456789abcdef0123456789abcdef";
    const blockout = createIndoorBlockoutScene(assigned), base = blockout.scene!, primitive = base.meshes[0]!.primitives[0]!;
    const rootTranslation = new Float32Array([2, 3, 4]), rootRotation = new Float32Array([0, 0, 0, 1]);
    const rootScale = new Float32Array([1, 1, 1]), rootMatrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0,
        0, 0, 1, 0, 2, 3, 4, 1]);
    const childTranslation = new Float32Array([5, 6, 7]);
    const childRotation = new Float32Array([0, 0, Math.SQRT1_2, Math.SQRT1_2]);
    const childScale = new Float32Array([-1, 2, 3]), childMatrix = new Float32Array([0, -1, 0, 0, -2, 0, 0, 0,
        0, 0, 3, 0, 5, 6, 7, 1]);
    let closes = 0;
    const decoded = Object.freeze({ width: 1, height: 1, close: () => { closes += 1; } });
    const material = Object.freeze({ ...base.materials[0]!, baseColorImage: 0, baseColorSampler: 0 });
    const sourceScene = Object.freeze({ ...base,
        nodes: Object.freeze([
            Object.freeze({ parent: -1, mesh: -1, skin: -1, localMatrix: rootMatrix,
                translation: rootTranslation, rotation: rootRotation, scale: rootScale }),
            Object.freeze({ parent: 0, mesh: 0, skin: -1, localMatrix: childMatrix,
                translation: childTranslation, rotation: childRotation, scale: childScale }),
        ]), roots: new Uint32Array([0]), materials: Object.freeze([material]),
        images: Object.freeze([Object.freeze({ mimeType: "image/png" as const, bytes: new Uint8Array([1]) })]),
        samplers: Object.freeze([Object.freeze({ magFilter: 9729 as const, minFilter: 9729 as const,
                wrapS: 10497 as const, wrapT: 10497 as const })]), decodedImages: Object.freeze([decoded]) });
    const source = createIndoorPrefabDecodedSourcePlan(sourceKey, sourceScene);
    assert.equal(source.nodeCount, 2);
    assert.equal(source.transferred, false);
    assert.ok(source.plan !== null);
    let identity = 0x07000000;
    const bindings = frozen([{ prefabId: sourceKey, plan: source.plan! }]);
    const mappings = createIndoorPrefabEntityMappings(assigned, bindings, () => `${(identity++).toString(16).padStart(8, "0")}-7b2c-8cc8-98c4-dc0c0c07398f`);
    const compiled = createIndoorPrefabSceneInstantiation(assigned, bindings, mappings);
    const resident = createIndoorPrefabResidentScene(compiled, Object.freeze([source])), residentScene = resident.scene!;
    assert.equal(source.transferred, true);
    assert.equal(resident.nodeCount, assigned.rooms.length * 3);
    assert.equal(residentScene.images.length, 1);
    assert.equal(residentScene.decodedImages[0], decoded);
    assert.equal(residentScene.meshes[0]!.primitives[0]!.vertices, primitive.vertices);
    const compiledSnapshot = readIndoorPrefabSceneSnapshot(compiled);
    for (let room = 0; room < assigned.rooms.length; room += 1) {
        const root = residentScene.nodes[room * 3 + 1]!, child = residentScene.nodes[room * 3 + 2]!;
        assert.deepEqual([...root.localMatrix.slice(0, 12)], [...rootMatrix.slice(0, 12)]);
        assert.deepEqual([...child.rotation], [...childRotation]);
        assert.deepEqual([...child.scale], [...childScale]);
        assert.deepEqual([...child.localMatrix.slice(0, 12)], [...childMatrix.slice(0, 12)]);
        assert.deepEqual([...child.translation], compiledSnapshot.descriptors[room * 3 + 2]!.translation.map(Math.fround));
    }
    const taken = takeIndoorPrefabResidentScene(resident);
    assert.equal(taken, residentScene);
    assert.equal(resident.taken, true);
    assert.equal(resident.scene, null);
    assert.throws(() => takeIndoorPrefabResidentScene(resident), /unavailable/u);
    destroyIndoorPrefabResidentScene(resident);
    destroyIndoorPrefabDecodedSourcePlan(source);
    assert.equal(closes, 0);
    taken.decodedImages[0]!.close?.();
    assert.equal(closes, 1);
    let rollbackCloses = 0;
    const rollbackScene = Object.freeze({ ...sourceScene, decodedImages: Object.freeze([
            Object.freeze({ width: 1, height: 1, close: () => { rollbackCloses += 1; } })
        ]) });
    const rollbackSource = createIndoorPrefabDecodedSourcePlan(sourceKey, rollbackScene);
    const rollbackBindings = frozen([{ prefabId: sourceKey, plan: rollbackSource.plan! }]);
    identity = 0x08000000;
    const rollbackMappings
    = createIndoorPrefabEntityMappings(assigned, rollbackBindings, () => `${(identity++).toString(16).padStart(8, "0")}-7b2c-8cc8-98c4-dc0c0c07398f`);
    const rollbackCompiled = createIndoorPrefabSceneInstantiation(assigned, rollbackBindings, rollbackMappings);
    const rollbackResident = createIndoorPrefabResidentScene(rollbackCompiled, Object.freeze([rollbackSource]));
    destroyIndoorPrefabResidentScene(rollbackResident);
    destroyIndoorPrefabDecodedSourcePlan(rollbackSource);
    assert.equal(rollbackCloses, 1);
    const aliasedScene = Object.freeze({ ...sourceScene, images: Object.freeze([sourceScene.images[0]!, sourceScene.images[0]!]),
        decodedImages: Object.freeze([decoded, decoded]) });
    assert.throws(() => createIndoorPrefabDecodedSourcePlan(sourceKey, aliasedScene), /aliased/u);
    let trailingClose = 0;
    const throwingScene = Object.freeze({ ...sourceScene,
        images: Object.freeze([sourceScene.images[0]!, sourceScene.images[0]!]),
        decodedImages: Object.freeze([
            Object.freeze({ width: 1, height: 1, close: () => { throw new Error("close injected"); } }),
            Object.freeze({ width: 1, height: 1, close: () => { trailingClose += 1; } }),
        ]) });
    const throwingSource = createIndoorPrefabDecodedSourcePlan(sourceKey, throwingScene);
    assert.throws(() => destroyIndoorPrefabDecodedSourcePlan(throwingSource), /close injected/u);
    assert.equal(throwingSource.closed, true);
    assert.equal(trailingClose, 1);
    destroyIndoorPrefabDecodedSourcePlan(throwingSource);
    assert.throws(() => destroyIndoorPrefabResidentScene(Object.freeze({ kind: "foreign" }) as never), /foreign/u);
    destroyIndoorPrefabSceneInstantiation(rollbackCompiled);
    destroyIndoorPrefabSceneInstantiation(compiled);
    destroyIndoorBlockoutScene(blockout);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-012 rejects stale, duplicate, foreign, and closed prefab ownership", async () => {
    const { plan, assigned } = await projectEditFixture(), prefabId = "0123456789abcdef0123456789abcdef";
    const template = createPrefabTemplate(prefabId, frozen([{ localId: "10000000000000000000000000000000",
            parentLocalId: null, componentMask: 1, translation: Object.freeze([0, 0, 0]) }]));
    const nested = createNestedPrefabPlan(prefabId, Object.freeze([template]), Object.freeze([]));
    const key = readNestedPrefabPlanSnapshot(nested)[0]!.key;
    const mappings = Object.freeze(assigned.rooms.map((room, index) => Object.freeze({ provenance: room.provenance, key,
        entityId: `${(0x01894000 + index).toString(16).padStart(8, "0")}-7b2c-8cc8-98c4-dc0c0c07398f` })));
    assert.throws(() =>
    createIndoorPrefabSceneInstantiation(assigned, frozen([{ prefabId, plan: nested }]), Object.freeze(mappings.slice(1))), /invalid|stale/u);
    const duplicate = Object.freeze(mappings.map(value => Object.freeze({ ...value, entityId: mappings[0]!.entityId })));
    assert.throws(() => createIndoorPrefabSceneInstantiation(assigned, frozen([{ prefabId, plan: nested }]), duplicate), /invalid|stale/u);
    assert.throws(() => readIndoorPrefabSceneSnapshot(Object.freeze({ kind: "foreign" }) as never), /foreign/u);
    destroyNestedPrefabPlan(nested);
    assert.throws(() => createIndoorPrefabSceneInstantiation(assigned, frozen([{ prefabId, plan: nested }]), mappings), /unavailable/u);
    destroyPrefabTemplate(template);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-012 accepts the exact 100000-entity ceiling with bounded ownership", () => {
    const prefabId = "0123456789abcdef0123456789abcdef";
    const maximumNodes = frozen(Array.from({ length: 10 }, (_, index) => ({ id: `ceiling.${index}`,
        requiredCapabilities: 0, acquiredKey: -1, requiredKey: -1 })));
    const maximumEdges = frozen(Array.from({ length: 9 }, (_, index) => ({ from: index, to: index + 1 })));
    const recipe = createIndoorGenerationRecipe(maximumNodes, maximumEdges, archetypes, Object.freeze([]), 0, 9);
    const result = generateIndoorLayout(recipe, 7), plan = createIndoorScenePlan(recipe, result, frozen([{ archetypeId: "room.all", prefabId }]));
    const planSnapshot = readIndoorScenePlanSnapshot(plan);
    const assigned = assignIndoorSceneEntityIds(plan, Object.freeze(planSnapshot.rooms.map((room, index) => Object.freeze({
        provenance: room.provenance,
        entityId: `${(0x01900000 + index).toString(16).padStart(8, "0")}-7b2c-7cc8-98c4-dc0c0c07398f`,
    }))));
    const prefabDescriptors = Array.from({ length: 10000 }, (_, index) => ({
        localId: index.toString(16).padStart(32, "0"), parentLocalId: null, componentMask: index & 255,
        translation: Object.freeze([index % 10, 0, 0]) as readonly [
            number,
            number,
            number
        ],
    }));
    const template = createPrefabTemplate(prefabId, frozen(prefabDescriptors.slice(0, 9999)));
    const nested = createNestedPrefabPlan(prefabId, Object.freeze([template]), Object.freeze([]));
    let identity = 0x02000000, allocationStart = performance.now();
    const mappings = createIndoorPrefabEntityMappings(assigned,
    frozen([{ prefabId, plan: nested }]), () => `${(identity++).toString(16).padStart(8, "0")}-7b2c-8cc8-98c4-dc0c0c07398f`);
    assert.equal(mappings.length, 99990);
    assert.ok(performance.now() - allocationStart < 5000);
    const start = performance.now();
    const owner = createIndoorPrefabSceneInstantiation(assigned, frozen([{ prefabId, plan: nested }]), mappings);
    assert.equal(owner.entityCount, 100000);
    assert.ok(owner.byteLength > 0 && owner.byteLength <= 67108864);
    assert.ok(performance.now() - start < 5000);
    destroyIndoorPrefabSceneInstantiation(owner);
    destroyNestedPrefabPlan(nested);
    destroyPrefabTemplate(template);
    const excessiveTemplate = createPrefabTemplate(prefabId, frozen(prefabDescriptors));
    const excessivePlan = createNestedPrefabPlan(prefabId, Object.freeze([excessiveTemplate]), Object.freeze([]));
    identity = 0x03000000;
    assert.throws(() => createIndoorPrefabEntityMappings(assigned,
    frozen([{ prefabId, plan: excessivePlan }]), () => `${(identity++).toString(16).padStart(8, "0")}-7b2c-8cc8-98c4-dc0c0c07398f`), /capacity/u);
    destroyNestedPrefabPlan(excessivePlan);
    destroyPrefabTemplate(excessiveTemplate);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-015–016 own exact image-free cube blockouts and release independently", async () => {
    const { plan, assigned } = await projectEditFixture(), roomCount = assigned.rooms.length;
    const owner = createIndoorBlockoutScene(assigned), scene = owner.scene!;
    assert.equal(owner.roomCount, assigned.rooms.length);
    assert.ok(owner.byteLength > 0 && owner.byteLength <= 131072);
    assert.equal(scene.meshes.length, 1);
    assert.equal(scene.meshes[0]!.primitives.length, 1);
    assert.equal(scene.nodes.length, assigned.rooms.length);
    assert.deepEqual([scene.images.length, scene.decodedImages.length, scene.skins.length, scene.animations.length], [0, 0, 0, 0]);
    const primitive = scene.meshes[0]!.primitives[0]!;
    assert.equal(primitive.vertices.length, 192);
    assert.equal(primitive.indices.length, 36);
    assert.deepEqual([...primitive.boundingCenter], [0, 0, 0]);
    assert.equal(primitive.boundingRadius, Math.hypot(3.9, 1.9, 3.9));
    for (let face = 0; face < 6; face += 1) {
        const first = primitive.indices[face * 6]!, second = primitive.indices[face * 6 + 1]!, third = primitive.indices[face * 6 + 2]!;
        const a = first * 8, b = second * 8, c = third * 8;
        const ab = [primitive.vertices[b]! - primitive.vertices[a]!, primitive.vertices[b + 1]! - primitive.vertices[a + 1]!,
            primitive.vertices[b + 2]! - primitive.vertices[a + 2]!];
        const ac = [primitive.vertices[c]! - primitive.vertices[a]!, primitive.vertices[c + 1]! - primitive.vertices[a + 1]!,
            primitive.vertices[c + 2]! - primitive.vertices[a + 2]!];
        const cross = [ab[1]! * ac[2]! - ab[2]! * ac[1]!, ab[2]! * ac[0]! - ab[0]! * ac[2]!,
            ab[0]! * ac[1]! - ab[1]! * ac[0]!];
        assert.ok(cross[0]! * primitive.vertices[a + 3]! + cross[1]! * primitive.vertices[a + 4]!
            + cross[2]! * primitive.vertices[a + 5]! > 0);
    }
    for (let index = 0; index < scene.nodes.length; index += 1) {
        assert.deepEqual([...scene.nodes[index]!.translation], assigned.rooms[index]!.translation.map(Math.fround));
        assert.deepEqual([...scene.nodes[index]!.scale], [1, 1, 1]);
        assert.equal(scene.roots[index], index);
    }
    assert.throws(() => destroyIndoorBlockoutScene(Object.freeze({ kind: "foreign" }) as never), /foreign/u);
    destroyIndoorBlockoutScene(owner);
    destroyIndoorBlockoutScene(owner);
    assert.equal(owner.closed, true);
    assert.equal(owner.scene, null);
    assert.equal(assigned.rooms.length, roomCount);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-015 creates the 128-room ceiling within its cold budget", () => {
    const maximumNodes = frozen(Array.from({ length: 128 }, (_, index) => ({ id: `blockout.${index.toString().padStart(3, "0")}`,
        requiredCapabilities: 0, acquiredKey: -1, requiredKey: -1 })));
    const maximumEdges = frozen(Array.from({ length: 127 }, (_, index) => ({ from: index, to: index + 1 })));
    const recipe = createIndoorGenerationRecipe(maximumNodes, maximumEdges, archetypes, Object.freeze([]), 0, 127);
    const layout = generateIndoorLayout(recipe,
    19), plan = createIndoorScenePlan(recipe, layout, frozen([{ archetypeId: "room.all", prefabId: "0123456789abcdef0123456789abcdef" }]));
    const snapshot = readIndoorScenePlanSnapshot(plan),
    assigned = assignIndoorSceneEntityIds(plan, Object.freeze(snapshot.rooms.map((room, index) => Object.freeze({ provenance: room.provenance,
        entityId: `${(0x01910000 + index).toString(16).padStart(8, "0")}-7b2c-7cc8-98c4-dc0c0c07398f` }))));
    const start = performance.now(), owner = createIndoorBlockoutScene(assigned), elapsed = performance.now() - start;
    assert.equal(owner.roomCount, 128);
    assert.equal(owner.scene!.nodes.length, 128);
    assert.ok(owner.byteLength < 131072);
    assert.ok(elapsed < 50);
    destroyIndoorBlockoutScene(owner);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-017 creates an exact asset-free journal-ready blockout edit", async () => {
    const { plan, assigned } = await projectEditFixture(), project = validateProjectEnvelope({ magic: "AXIOM_PROJECT",
        schemaVersion: 1, projectId: "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f", revision: 0, worlds: [], assets: [], scenes: [],
        gameplay: [], data: [], extensions: {}, blobs: [] });
    const sceneId = "01890f61-7b2c-7cc8-98c4-dc0c0c07398f", commandId = "01890f62-7b2c-7cc8-98c4-dc0c0c07398f";
    const digest = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
    const edit = await createIndoorBlockoutProjectEdit(project, assigned, sceneId, "Blockout", commandId, digest);
    const forward = applyIndoorSceneProjectEdit(edit, "forward"), inverse = applyIndoorSceneProjectEdit(edit, "inverse");
    assert.equal(forward.revision, 1);
    assert.equal(forward.scenes.length, 1);
    assert.equal(forward.scenes[0]!.kind, "generated-indoor-blockout");
    assert.deepEqual(encodeProjectFile(inverse), encodeProjectFile(project));
    const command = readIndoorSceneProjectCommand(edit);
    assert.deepEqual(command.readIds, []);
    assert.deepEqual(command.writeIds, [sceneId, ...assigned.rooms.map(room => room.entityId)].sort());
    assert.equal((command.payload as {
        operation: string;
    }).operation, "add-generated-indoor-blockout-scene");
    const journal = createProjectJournal(project.projectId, 0, command.previousHash, 1, 67108864);
    assert.equal(appendProjectCommand(journal, command), 1);
    assert.equal(journal.currentHash, command.resultHash);
    destroyIndoorSceneProjectEdit(edit);
    destroyIndoorScenePlan(plan);
});
test("AX-GEN-017 rejects identity and detects assigned mutation during hashing", async () => {
    const { plan, assigned } = await projectEditFixture(), project = validateProjectEnvelope({ magic: "AXIOM_PROJECT",
        schemaVersion: 1, projectId: "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f", revision: 0, worlds: [], assets: [], scenes: [],
        gameplay: [], data: [], extensions: {}, blobs: [] });
    const sceneId = "01890f61-7b2c-7cc8-98c4-dc0c0c07398f", commandId = "01890f62-7b2c-7cc8-98c4-dc0c0c07398f";
    const digest = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
    await assert.rejects(() => createIndoorBlockoutProjectEdit(project, assigned, sceneId, "Blockout", sceneId, digest), /identity/u);
    let calls = 0;
    await assert.rejects(() => createIndoorBlockoutProjectEdit(project, assigned, sceneId, "Blockout", commandId, async (bytes) => {
        calls += 1;
        if (calls === 1)
            assigned.roomBounds[1] = -999;
        return digest(bytes);
    }), /changed during/u);
    destroyIndoorScenePlan(plan);
});
