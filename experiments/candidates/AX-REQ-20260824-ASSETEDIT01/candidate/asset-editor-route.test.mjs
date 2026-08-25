import assert from "node:assert/strict";
import test from "node:test";
import { performance } from "node:perf_hooks";
import { projectAssetEditorRoute } from "./asset-editor-route.ts";

const id = "01890f32-7b2c-7cc8-98c4-dc0c0c07398f";
const descriptor = (kind, more = {}) => ({ assetId: id, displayName: `${kind} asset`, kind, validation: "validated",
    sourceAvailable: true, runtimeReady: false, ...more });

test("routes all priority editors with complete visible identity", () => {
    for (const kind of ["model", "material", "rig", "animation", "physics", "vfx", "audio", "prefab"]) {
        const route = projectAssetEditorRoute(descriptor(kind));
        assert.equal(route.kind, kind);
        assert.equal(route.assetId, id);
        assert.deepEqual(route.identityActions, ["copy-asset-id"]);
        assert.equal(route.sections[0].id, "identity");
        assert.equal(Object.isFrozen(route), true);
        assert.equal(Object.isFrozen(route.sections), true);
        assert.equal(route.sections.every(Object.isFrozen), true);
    }
});

test("reports typed placement and honest media runtime blockers", () => {
    assert.deepEqual(projectAssetEditorRoute(descriptor("model")).placement, { eligible: true, target: "scene", reason: null });
    assert.equal(projectAssetEditorRoute(descriptor("material")).placement.target, "typed-assignment");
    for (const kind of ["audio", "vfx"]) {
        const blocked = projectAssetEditorRoute(descriptor(kind));
        assert.equal(blocked.placement.eligible, false);
        assert.match(blocked.placement.reason, /runtime materialization/u);
        assert.equal(blocked.sections.at(-1).state, "unavailable");
        assert.equal(projectAssetEditorRoute(descriptor(kind, { runtimeReady: true })).placement.eligible, true);
    }
});

test("keeps editing available while validation blocks placement", () => {
    const route = projectAssetEditorRoute(descriptor("prefab", { validation: "invalid" }));
    assert.equal(route.sections.length > 1, true);
    assert.equal(route.placement.eligible, false);
    assert.match(route.placement.reason, /Validate/u);
    assert.equal(route.sections[1].state, "read-only");
    assert.ok(route.sections[1].reason);
});

test("makes missing source and unknown kinds explicit", () => {
    const model = projectAssetEditorRoute(descriptor("model", { sourceAvailable: false }));
    assert.equal(model.sections.find(value => value.id === "preview").state, "unavailable");
    const other = projectAssetEditorRoute(descriptor("shader-graph"));
    assert.equal(other.kind, "other");
    assert.equal(other.editorLabel, "Asset Editor");
    assert.equal(other.placement.target, "none");
});

test("rejects hostile descriptors without retaining caller state", () => {
    for (const value of [null, [], Object.create(null), descriptor("model", { assetId: "bad" }), descriptor("MODEL"),
        descriptor("model", { displayName: " spaced " }), { ...descriptor("model"), surprise: true }])
        assert.throws(() => projectAssetEditorRoute(value));
    const input = descriptor("model"), route = projectAssetEditorRoute(input);
    input.displayName = "changed";
    assert.equal(route.displayName, "model asset");
    assert.throws(() => { route.sections[0].label = "changed"; }, TypeError);
});

test("projects 4,096 editor routes within the 25 ms P95 budget", () => {
    const kinds = ["model", "material", "rig", "animation", "physics", "vfx", "audio", "prefab", "texture"];
    const run = () => {
        const start = performance.now();
        for (let index = 0; index < 4096; index += 1) projectAssetEditorRoute(descriptor(kinds[index % kinds.length]));
        return performance.now() - start;
    };
    for (let warm = 0; warm < 10; warm += 1) run();
    const samples = Array.from({ length: 40 }, run).sort((a, b) => a - b), p95 = samples[Math.ceil(samples.length * .95) - 1];
    assert.ok(p95 < 25, `P95 ${p95.toFixed(4)} ms exceeds 25 ms`);
});

