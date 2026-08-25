import assert from "node:assert/strict";
import test from "node:test";
import { compileRuntimeDocumentLaunch, composeRuntimeDocumentSelectedChanges, createRuntimeDocumentPlayFork,
bindRuntimeDocumentPlayAuthorities, composeRuntimeDocumentSelectedAuthorityChanges, composeRuntimeDocumentSelectedGraphChanges,
destroyRuntimeDocumentLaunch, destroyRuntimeDocumentPlayFork, replaceRuntimeDocumentPlayAuthorities, reviewRuntimeDocumentAuthorityChanges,
reviewRuntimeDocumentGraphChanges, reviewRuntimeDocumentPlayChanges } from "../src/app/runtime-document-launch.ts";
import type { WorldSceneDocument } from "../src/world/world-scene-document.ts";
const id = (value: number) => value.toString(16).padStart(32, "0"), events = Object.freeze([Object.freeze({ id: id(1),
        typeId: "entry", targetEntityId: null, nextIds: Object.freeze([]) })]), narrative = Object.freeze([Object.freeze({ id: id(1),
        kind: "dialogue" as const, text: "Start", nextIds: Object.freeze([]), eventNodeId: id(1), dataDefinitionId: null, dataOwnerId: null })]);
const data = Object.freeze({ definitions: Object.freeze([Object.freeze({ id: id(2), label: "Health", kind: "number" as const,
            scope: "entity" as const, minimum: 0, maximum: 100, defaultValue: 10 })]), owners: Object.freeze([Object.freeze({ id: id(3), label: "Player" })]),
    values: Object.freeze({ [id(3)]: Object.freeze({ [id(2)]: 10 }) }) });
test("AX-APP-362/363 review and explicitly compose selected fork changes", () => {
    const launch = compileRuntimeDocumentLaunch(events, narrative, data, id(1)), fork = createRuntimeDocumentPlayFork(launch), current = Object
        .freeze({ ...data, values: Object.freeze({ [id(3)]: Object.freeze({ [id(2)]: 5 }) }) }), review = reviewRuntimeDocumentPlayChanges(fork, current);
    assert.equal(review[0]!.before, 5);
    assert.equal(review[0]!.after, 10);
    const candidate = composeRuntimeDocumentSelectedChanges(current, review, Object.freeze([review[0]!.id]));
    assert.equal(candidate.values[id(3)]![id(2)], 10);
    assert.equal(current.values[id(3)]![id(2)], 5);
    destroyRuntimeDocumentPlayFork(fork);
    destroyRuntimeDocumentLaunch(launch);
});
test("Play Review/Apply controls route through exact fork APIs", async () => {
    const source = await import("node:fs/promises").then(fs => fs.readFile("src/app/main.ts", "utf8"));
    assert.match(source, /reviewRuntimeDocumentPlayChanges\(runtimeDocumentPlayFork/u);
    assert.match(source, /reviewRuntimeDocumentGraphChanges\(runtimeDocumentPlayFork/u);
    assert.match(source, /composeRuntimeDocumentSelectedChanges/u);
    assert.match(source, /composeRuntimeDocumentSelectedGraphChanges/u);
    assert.match(source, /replaceDataAuthoringSnapshot\(dataAuthoringUi, dataCandidate\)/u);
    assert.match(source, /replaceEventAuthoringNodes\(eventAuthoringUi, graphCandidate\.events\)/u);
    assert.match(source, /replaceNarrativeAuthoringNodes\(narrativeAuthoringUi, graphCandidate\.narrative\)/u);
    assert.match(source, /input\[data-play-change-id\]:checked/u);
    assert.match(source, /reviewRuntimeDocumentAuthorityChanges\(runtimeDocumentPlayFork/u);
    assert.match(source, /replaceWorldSceneSessionDocument\(worldSceneSession, authorityCandidate\.world\)/u);
    assert.match(source, /replaceAssetLibraryMetadata\(assetLibraryUi, authorityCandidate\.assets\)/u);
});
test("AX-APP-365/366 review and compose selected Event/Narrative changes", () => {
    const launch = compileRuntimeDocumentLaunch(events, narrative, data, id(1)), fork = createRuntimeDocumentPlayFork(launch), changed
    = Object.freeze([Object.freeze({ ...events[0]!, typeId: "changed" })]), review = reviewRuntimeDocumentGraphChanges(fork, changed, narrative);
    assert.equal(review.length, 1);
    const candidate = composeRuntimeDocumentSelectedGraphChanges(fork, changed, narrative, review, Object.freeze([review[0]!.id]));
    assert.equal(candidate.events[0]!.typeId, "entry");
    destroyRuntimeDocumentPlayFork(fork);
    destroyRuntimeDocumentLaunch(launch);
});
test("AX-APP-368..371 bind, replace, review and select typed World/Asset records", () => {
    const launch
    = compileRuntimeDocumentLaunch(events, narrative, data, id(1)), fork = createRuntimeDocumentPlayFork(launch), entity = (name: string) =>
    Object.freeze({ id: "019c0000-0000-7000-8000-000000000001", name, parentId: null, siblingOrder: 0, enabled: true, visible: true, locked: false,
        components: Object.freeze([]) }), world = (name: string, revision: number) =>
        Object.freeze({ sceneId: "019c0000-0000-7000-8000-000000000002", revision, entities: Object.freeze([entity(name)]) }) as WorldSceneDocument,
        asset = (sourceName: string) => Object.freeze([Object.freeze({ assetId: id(8), tags: Object.freeze(["unit"]), sourceName,
            folder: null, favorite: false, trashed: false })]);
    bindRuntimeDocumentPlayAuthorities(fork, world("Before", 0), asset("before.glb"));
    replaceRuntimeDocumentPlayAuthorities(fork, world("After", 1), asset("after.glb"));
    const review = reviewRuntimeDocumentAuthorityChanges(fork, world("Before", 0), asset("before.glb"));
    assert.equal(review.length, 2);
    const selected = composeRuntimeDocumentSelectedAuthorityChanges(fork,
    world("Before", 0), asset("before.glb"), review, Object.freeze([review.find(change => change.domain === "world")!.id]));
    assert.equal(selected.world.entities[0]!.name, "After");
    assert.equal(selected.assets[0]!.sourceName, "before.glb");
    destroyRuntimeDocumentPlayFork(fork);
    destroyRuntimeDocumentLaunch(launch);
});
