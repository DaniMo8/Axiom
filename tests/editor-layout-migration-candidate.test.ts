import assert from "node:assert/strict";
import test from "node:test";
import { candidateCommitEditorLayoutChange, candidateCreateDefaultEditorLayout, candidateDecodeEditorLayout,
    candidateMigrateEditorLayout, candidatePreviewEditorLayoutChange, candidateProjectEditorLayout,
    candidateSaveEditorLayout, type CandidateLayoutStorage }
    from "../experiments/editor-layout-migration-candidate.ts";

const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value);
const projectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" });
class MemoryStorage implements CandidateLayoutStorage {
    readonly values = new Map<string, string>();
    readonly reads: string[] = [];
    readonly writes: string[] = [];
    getItem(key: string): string | null {
        this.reads.push(key);
        return this.values.get(key) ?? null;
    }
    setItem(key: string, value: string): void {
        this.writes.push(key);
        this.values.set(key, value);
    }
}

test("legacy v2 migrates canonical route and explicit disclosures once", () => {
    const storage = new MemoryStorage(), legacy = JSON.stringify({ version: 2, domain: "world", disclosures: [
        { key: "assets.model-editors", open: true }, { key: "assets.physics-editor", open: false },
        { key: "world.imported-node", open: true }
    ] });
    storage.values.set("axiom.workbench.layout.v1", legacy);
    const first = candidateMigrateEditorLayout(storage, projectId);
    assert.equal(first.layout.project.route, "scene");
    assert.deepEqual(first.layout.project.disclosures, ["asset.model-editor"]);
    assert.deepEqual(first.report.discardedDisclosures, ["world.imported-node"]);
    assert.equal(first.report.wroteAndVerified, true);
    assert.equal(storage.values.get("axiom.workbench.layout.v1"), legacy);
    storage.reads.length = 0;
    const second = candidateMigrateEditorLayout(storage, projectId);
    assert.equal(second.report.source, "modern");
    assert.equal(second.report.wroteAndVerified, false);
    assert.equal(storage.reads.includes("axiom.workbench.layout.v1"), false);
});

test("legacy v1 maps only the four recognized route tokens", () => {
    for (const [legacyRoute, canonical] of [["world", "scene"], ["assets", "asset"], ["game", "game"],
        ["data", "data"]] as const) {
        const storage = new MemoryStorage();
        storage.values.set("axiom.workbench.layout.v1", JSON.stringify({ version: 1, domain: legacyRoute }));
        assert.equal(candidateMigrateEditorLayout(storage, projectId).layout.project.route, canonical);
    }
    const storage = new MemoryStorage();
    storage.values.set("axiom.workbench.layout.v1", JSON.stringify({ version: 1, domain: "worlds" }));
    assert.throws(() => candidateMigrateEditorLayout(storage, projectId), /route/u);
    assert.equal(storage.writes.length, 0);
});

test("modern record contains presentation only and rejects authority leakage", () => {
    const storage = new MemoryStorage(), defaults = candidateCreateDefaultEditorLayout(projectId),
        saved = candidateSaveEditorLayout(storage, defaults, projectId);
    assert.deepEqual(saved, defaults);
    const encoded = storage.values.get("axiom.editor.layout.v1:" + projectId.value)!,
        decoded = JSON.parse(encoded) as Record<string, unknown>;
    assert.deepEqual(Object.keys(decoded).sort(), ["device", "format", "project", "version"]);
    for (const forbidden of ["selection", "receipt", "runtime", "owner", "play", "documentBytes"]) {
        const hostile = JSON.stringify({ ...decoded, [forbidden]: {} });
        assert.throws(() => candidateDecodeEditorLayout(hostile, projectId), /layout/u);
    }
});

test("bounded splits, vocabulary, duplicate disclosures and cross-Project records fail closed", () => {
    const defaults = candidateCreateDefaultEditorLayout(projectId);
    assert.throws(() => candidateSaveEditorLayout(new MemoryStorage(), frozen({
        ...defaults, device: frozen({ ...defaults.device, browserBasisPoints: 9 })
    }), projectId), /browser split/u);
    assert.throws(() => candidateSaveEditorLayout(new MemoryStorage(), frozen({
        ...defaults, project: frozen({ ...defaults.project, disclosures: frozen(["asset.model-editor", "asset.model-editor"]) })
    }), projectId), /duplicates/u);
    const otherProject = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07397f" });
    assert.throws(() => candidateSaveEditorLayout(new MemoryStorage(), defaults, otherProject), /another Project/u);
});

test("malformed, oversized and noncanonical modern bytes never restore", () => {
    const storage = new MemoryStorage(), key = "axiom.editor.layout.v1:" + projectId.value;
    storage.values.set(key, "{");
    assert.throws(() => candidateMigrateEditorLayout(storage, projectId), /invalid|malformed/u);
    storage.values.set(key, " ".repeat(65_537));
    assert.throws(() => candidateMigrateEditorLayout(storage, projectId), /invalid/u);
    const canonical = JSON.stringify(candidateCreateDefaultEditorLayout(projectId));
    storage.values.set(key, canonical.replace('{"format"', '{ "format"'));
    assert.throws(() => candidateMigrateEditorLayout(storage, projectId), /canonical/u);
});

test("failed or corrupt migration write preserves the complete legacy recovery record", () => {
    const legacy = JSON.stringify({ version: 1, domain: "assets" }),
        throwing = new MemoryStorage();
    throwing.values.set("axiom.workbench.layout.v1", legacy);
    throwing.setItem = () => { throw new Error("quota"); };
    assert.throws(() => candidateMigrateEditorLayout(throwing, projectId), /quota/u);
    assert.equal(throwing.values.get("axiom.workbench.layout.v1"), legacy);
    const corrupting = new MemoryStorage();
    corrupting.values.set("axiom.workbench.layout.v1", legacy);
    corrupting.setItem = (key, value) => corrupting.values.set(key, value.slice(0, -1));
    assert.throws(() => candidateMigrateEditorLayout(corrupting, projectId), /malformed|verified/u);
    assert.equal(corrupting.values.get("axiom.workbench.layout.v1"), legacy);
    assert.equal(corrupting.values.has("axiom.editor.layout.v1:" + projectId.value), false);
});

test("invalid modern bytes recover only through the preserved verified legacy source", () => {
    const storage = new MemoryStorage(), key = "axiom.editor.layout.v1:" + projectId.value;
    storage.values.set(key, "{broken");
    storage.values.set("axiom.workbench.layout.v1", JSON.stringify({ version: 1, domain: "assets" }));
    const recovered = candidateMigrateEditorLayout(storage, projectId);
    assert.equal(recovered.layout.project.route, "asset");
    assert.equal(recovered.report.recoveredInvalidModern, true);
    const noRecovery = new MemoryStorage();
    noRecovery.values.set(key, "{broken");
    assert.throws(() => candidateMigrateEditorLayout(noRecovery, projectId), /malformed/u);
    assert.equal(noRecovery.writes.length, 0);
});

test("responsive projection uses logical sides and never rewrites saved preferences", () => {
    const layout = candidateCreateDefaultEditorLayout(projectId),
        wide = candidateProjectEditorLayout(layout, frozen({
            viewportCssWidth: 1440, zoomPercent: 100, textScalePercent: 100, direction: "ltr"
        })), narrow = candidateProjectEditorLayout(layout, frozen({
            viewportCssWidth: 320, zoomPercent: 100, textScalePercent: 100, direction: "rtl"
        })), zoomed = candidateProjectEditorLayout(layout, frozen({
            viewportCssWidth: 1280, zoomPercent: 400, textScalePercent: 100, direction: "rtl"
        }));
    assert.equal(wide.mode, "wide");
    assert.equal(wide.browserPresentation, "pane");
    assert.equal(narrow.mode, "single-column");
    assert.equal(narrow.browserPresentation, "drawer");
    assert.equal(narrow.inspectorPresentation, "drawer");
    assert.equal(narrow.logicalBrowserSide, "start");
    assert.equal(narrow.logicalInspectorSide, "end");
    assert.equal(zoomed.mode, "single-column");
    assert.equal(layout.device.browserBasisPoints, 2200);
});

test("preset and reset previews list exact presentation fields before generation-fenced commit", () => {
    const storage = new MemoryStorage(), current = candidateCreateDefaultEditorLayout(projectId),
        preview = candidatePreviewEditorLayoutChange(current, frozen({
            action: "apply-preset", preset: "review", expectedGeneration: 7
        }));
    assert.deepEqual(preview.changedFields, ["device.browserBasisPoints", "device.density", "device.drawerBasisPoints",
        "device.drawerOpen", "device.inspectorPlacement", "device.preset"]);
    assert.equal(preview.before.device.preset, "default");
    assert.equal(preview.after.device.preset, "review");
    const receipt = candidateCommitEditorLayoutChange(preview, 7, storage);
    assert.equal(receipt.generationBefore, 7);
    assert.equal(receipt.generationAfter, 8);
    assert.equal(receipt.layout.device.preset, "review");
    assert.throws(() => candidateCommitEditorLayoutChange(preview, 7, storage), /consumed/u);
});

test("stale, effect-free, foreign and malformed layout changes fail without publication", () => {
    const storage = new MemoryStorage(), current = candidateCreateDefaultEditorLayout(projectId),
        preview = candidatePreviewEditorLayoutChange(current, frozen({
            action: "apply-preset", preset: "authoring", expectedGeneration: 2
        }));
    assert.throws(() => candidateCommitEditorLayoutChange(preview, 3, storage), /stale/u);
    assert.equal(storage.writes.length, 0);
    assert.throws(() => candidateCommitEditorLayoutChange(frozen({ ...preview }), 2, storage), /foreign/u);
    const noEffects = candidatePreviewEditorLayoutChange(current, frozen({
        action: "reset-all", preset: null, expectedGeneration: 2
    }));
    assert.throws(() => candidateCommitEditorLayoutChange(noEffects, 2, storage), /no effects/u);
    assert.throws(() => candidatePreviewEditorLayoutChange(current, frozen({
        action: "reset-device", preset: "review", expectedGeneration: 2
    })), /request/u);
});

test("10,000 responsive projections stay within a provisional capacity ceiling", () => {
    const layout = candidateCreateDefaultEditorLayout(projectId), environment = frozen({
        viewportCssWidth: 320, zoomPercent: 400, textScalePercent: 200, direction: "rtl" as const
    }), start = performance.now();
    for (let index = 0; index < 10_000; index += 1) candidateProjectEditorLayout(layout, environment);
    assert.ok(performance.now() - start <= 750);
});

test("10,000 canonical modern decodes stay within a provisional capacity ceiling", () => {
    const encoded = JSON.stringify(candidateCreateDefaultEditorLayout(projectId)), start = performance.now();
    for (let index = 0; index < 10_000; index += 1) candidateDecodeEditorLayout(encoded, projectId);
    assert.ok(performance.now() - start <= 1_500);
});
