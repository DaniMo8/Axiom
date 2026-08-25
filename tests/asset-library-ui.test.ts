import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createAssetImportManager, destroyAssetImportManager, importAssetSource } from "../src/assets/asset-import-manager.ts";
import { applyAssetLibrarySelectionOperation, destroyAssetLibraryUi, importAssetLibraryFile, copyAssetLibrarySmartCollections,
initializeAssetLibraryUi, publishAssetLibraryThumbnail, replaceAssetLibraryImportManager, replaceAssetLibrarySmartCollections,
requestAssetLibrarySmartCollection, createAssetLibraryQuerySelectionSnapshot, copyAssetLibraryMetadata } from "../src/app/asset-library-ui.ts";
import { previewAssetLibrarySelectionOperation } from "../src/app/asset-library-ui.ts";
import { copyAssetLibraryReimportDifferences } from "../src/app/asset-library-ui.ts";
import { applyAssetLibraryReimport, exportAssetLibrarySelection, previewAssetLibraryContentOperation,
previewAssetLibraryReimport, validateAssetLibrarySelection, copyAssetLibraryValidationEvidence, encodeAssetLibraryValidationEvidence,
replaceAssetLibraryValidationEvidence, previewAssetLibraryPackageExport, exportAssetLibraryPackage } from "../src/app/asset-library-ui.ts";
import type { AssetSha256Adapter } from "../src/assets/asset-source-store.ts";
class FakeElement extends EventTarget {
    value = "";
    textContent: string | null = "";
    disabled = false;
    hidden = false;
    checked = false;
    type = "";
    className = "";
    title = "";
    readonly dataset: Record<string, string> = {};
    files?: File[];
    children: FakeElement[] = [];
    get options(): FakeElement[] { return this.children; }
    width = 128;
    height = 128;
    drawn: Uint8ClampedArray | undefined;
    readonly ownerDocument: FakeDocument;
    constructor(owner: FakeDocument) { super(); this.ownerDocument = owner; }
    replaceChildren(): void { this.children.length = 0; }
    append(...children: FakeElement[]): void {
        this.children.push(...children);
        if (this.value === "")
            this.value = children[0]?.value ?? "";
    }
    before(...children: FakeElement[]): void { this.ownerDocument.inserted.push(...children); }
    remove(): void { }
    setAttribute(): void { }
    click(): void { this.dispatchEvent(new Event("click")); }
    getContext(): {
        clearRect: () => void;
        createImageData: (width: number, height: number) => ImageData;
        putImageData: (image: ImageData) => void;
    } {
        return { clearRect: () => { this.drawn = undefined; },
            createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4),
                colorSpace: "srgb" }) as ImageData,
            putImageData: image => { this.drawn = image.data.slice(); } };
    }
}
class FakeDocument {
    readonly elements = new Map<string, FakeElement>();
    readonly inserted: FakeElement[] = [];
    createElement(): FakeElement { return new FakeElement(this); }
    querySelector<T>(selector: string): T | null { return (this.elements.get(selector) ?? null) as T | null; }
}
function fixture(): {
    document: FakeDocument;
    status: FakeElement;
    select: FakeElement;
} {
    const document = new FakeDocument();
    for (const selector of ["#asset-import", "#asset-library", "#asset-library-browser", "#asset-library-search",
        "#asset-library-collection", "#asset-library-folder-scope", "#asset-library-type-filter", "#asset-library-source-filter",
        "#asset-library-sort", "#asset-library-view", "#asset-library-tags",
        "#asset-column-name", "#asset-column-type", "#asset-column-id", "#asset-column-folder",
        "#asset-column-tags", "#asset-column-source", "#asset-column-validation",
        "#asset-smart-collection", "#asset-smart-collection-name", "#asset-smart-collection-save",
        "#asset-smart-collection-update", "#asset-smart-collection-rename", "#asset-smart-collection-duplicate",
        "#asset-smart-collection-delete", "#asset-smart-collection-reset", "#asset-smart-collection-status",
        "#asset-library-selection-bar", "#asset-library-selection-count", "#asset-library-selection-move",
        "#asset-library-selection-tag",
        "#asset-library-selection-favorite", "#asset-library-selection-trash", "#asset-library-selection-copy",
        "#asset-library-selection-validate", "#asset-library-selection-reimport", "#asset-library-selection-export",
        "#asset-library-selection-package",
        "#asset-library-reimport-files",
        "#asset-library-selection-all-matching", "#asset-library-selection-visible", "#asset-library-selection-clear",
        "#asset-library-bulk-review", "#asset-library-bulk-review-title", "#asset-library-bulk-review-summary",
        "#asset-library-bulk-review-details",
        "#asset-library-bulk-review-apply", "#asset-library-bulk-review-cancel",
        "#asset-library-tags-apply", "#asset-library-folder", "#asset-library-folder-apply", "#asset-library-favorite",
        "#asset-library-trash", "#asset-library-show-trash", "#asset-library-dependencies", "#asset-dependency-old", "#asset-dependency-new",
        "#asset-library-name", "#asset-library-type", "#asset-library-validation", "#asset-library-id",
        "#asset-library-source", "#asset-library-copy-id",
        "#asset-dependency-repair", "#asset-import-progress", "#asset-import-cancel", "#asset-load", "#asset-reimport",
        "#asset-import-allow-duplicate", "#asset-delete-preview", "#asset-delete-commit", "#asset-thumbnail", "#asset-status"])
        document.elements.set(selector, new FakeElement(document));
    for (const selector of ["#asset-column-name", "#asset-column-type", "#asset-column-id",
        "#asset-column-source", "#asset-column-validation"])
        document.elements.get(selector)!.checked = true;
    return { document, status: document.elements.get("#asset-status")!, select: document.elements.get("#asset-library")! };
}
const digest: AssetSha256Adapter = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
test("AX-AST-144 composes image import without pretending a 3D preview exists", async () => {
    const { document, status } = fixture(), manager = createAssetImportManager(4, 4, 5, 67108864);
    let activations = 0, created = 0, revoked = 0;
    const createUrl = URL.createObjectURL, revokeUrl = URL.revokeObjectURL;
    URL.createObjectURL = () => `blob:test-${++created}`;
    URL.revokeObjectURL = () => { revoked += 1; };
    const ui = initializeAssetLibraryUi(document as unknown as Document, manager, () => "9".repeat(32), digest,
        async () => { activations += 1; });
    const png = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], "Tile.png", { type: "image/png" });
    const receipt = await importAssetLibraryFile(ui, png, false);
    assert.equal(receipt.assetId, "9".repeat(32));
    assert.equal(manager.assetCount, 1);
    assert.equal(activations, 0);
    assert.match(status.textContent ?? "", /specialized preview unavailable/u);
    destroyAssetLibraryUi(ui); destroyAssetImportManager(manager);
    assert.deepEqual([created, revoked], [1, 1]);
    URL.createObjectURL = createUrl; URL.revokeObjectURL = revokeUrl;
});
test("APP-048/050 import, reimport, load, and project stable native options", async () => {
    const { document, status, select } = fixture(), manager = createAssetImportManager(4, 4, 5, 67108864);
    const activations: Uint8Array[] = [], ids = ["1".repeat(32), "2".repeat(32)];
    const ui = initializeAssetLibraryUi(document as unknown as Document, manager, () => ids.shift()!, digest, async (bytes) => { activations.push(bytes); });
    const bytes = await readFile("assets/workbench/axiom_pool_workbench.glb");
    const receipt = await importAssetLibraryFile(ui, new File([bytes], "Material.glb", { type: "model/gltf-binary" }), false);
    assert.deepEqual([receipt.operation,
        receipt.assetId, receipt.displayName, receipt.sourceByteLength, receipt.reimported], [1, "1".repeat(32), "Material", bytes.byteLength, false]);
    assert.equal(Object.isFrozen(receipt), true);
    assert.deepEqual([manager.assetCount, select.children.length, select.value, activations.length], [1, 1, "1".repeat(32), 1]);
    assert.equal(document.elements.get("#asset-library-name")!.textContent, "Material");
    assert.equal(document.elements.get("#asset-library-id")!.textContent, "1".repeat(32));
    assert.equal(document.elements.get("#asset-library-browser")!.children.length, 1);
    document.elements.get("#asset-library-view")!.value = "list";
    document.elements.get("#asset-library-view")!.dispatchEvent(new Event("change"));
    const sourceColumn = document.elements.get("#asset-column-source")!;
    sourceColumn.checked = false;
    sourceColumn.dispatchEvent(new Event("change"));
    const sourceCell = document.elements.get("#asset-library-browser")!.children[0]!.children
        .find(child => child.dataset["column"] === "source")! as FakeElement & {
        hidden: boolean;
    };
    assert.equal(sourceCell.hidden, true);
    const typeColumn = document.elements.get("#asset-column-type")!, validationColumn = document.elements.get("#asset-column-validation")!;
    validationColumn.checked = false;
    validationColumn.dispatchEvent(new Event("change"));
    typeColumn.checked = false;
    typeColumn.dispatchEvent(new Event("change"));
    assert.equal(typeColumn.checked, true);
    document.elements.get("#asset-library-copy-id")!.click();
    assert.match(status.textContent ?? "", /Copied Asset ID/u);
    publishAssetLibraryThumbnail(ui, "1".repeat(32), new Uint8Array([1, 2, 3, 255, 5, 6, 7, 255,
        9, 10, 11, 255, 13, 14, 15, 255]), 2, 2, 100);
    assert.deepEqual(Array.from(document.elements.get("#asset-thumbnail")!.drawn ?? []), [9, 10, 11, 255, 13, 14, 15, 255,
        1, 2, 3, 255, 5, 6, 7, 255]);
    await importAssetLibraryFile(ui, new File([bytes], "Replacement.glb", { type: "model/gltf-binary" }), true);
    assert.deepEqual([manager.assetCount, manager.sourceCount, select.children.length, activations.length], [1, 1, 1, 2]);
    document.elements.get("#asset-load")!.click();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(activations.length, 3);
    assert.match(status.textContent ?? "", /loaded/i);
    destroyAssetLibraryUi(ui);
    destroyAssetImportManager(manager);
});
test("APP-050 contains validation and activation failures with exact status", async () => {
    const { document, status } = fixture(), manager = createAssetImportManager(2, 1, 3, 67108864);
    const ui = initializeAssetLibraryUi(document as unknown as Document, manager, () => "1".repeat(32), digest, async () => { throw new Error("GPU denied"); });
    await assert.rejects(importAssetLibraryFile(ui, new File([new Uint8Array(20)], "broken.glb"), false));
    assert.equal(manager.assetCount, 0);
    assert.match(status.textContent ?? "", /Import failed/);
    const bytes = await readFile("assets/workbench/axiom_pool_workbench.glb");
    await assert.rejects(importAssetLibraryFile(ui, new File([bytes], "valid.glb"), false), /GPU denied/);
    assert.equal(manager.assetCount, 1);
    assert.match(status.textContent ?? "", /GPU denied/);
    destroyAssetLibraryUi(ui);
    destroyAssetImportManager(manager);
});
test("AX-APP-477 atomically applies stable-ID selection metadata", async () => {
    const { document } = fixture(), manager = createAssetImportManager(4, 4, 5, 67108864), ids = ["1".repeat(32), "2".repeat(32), "3".repeat(32)];
    const ui = initializeAssetLibraryUi(document as unknown as Document, manager, () => ids.shift()!, digest, async () => undefined);
    const bytes = await readFile("assets/workbench/axiom_pool_workbench.glb");
    await importAssetLibraryFile(ui, new File([bytes], "One.glb", { type: "model/gltf-binary" }), false);
    document.elements.get("#asset-import-allow-duplicate")!.checked = true;
    await importAssetLibraryFile(ui, new File([bytes], "Two.glb", { type: "model/gltf-binary" }), false);
    const key = new Event("keydown");
    Object.defineProperties(key, { key: { value: "a" }, ctrlKey: { value: true }, metaKey: { value: false } });
    document.elements.get("#asset-library-browser")!.dispatchEvent(key);
    assert.equal(ui.selectedAssetIds.length, 2);
    assert.equal(createAssetLibraryQuerySelectionSnapshot(ui).totalCount, 2);
    document.elements.get("#asset-library-selection-all-matching")!.click();
    assert.match(document.elements.get("#asset-library-selection-count")!.textContent ?? "", /All 2 matching assets/u);
    await importAssetLibraryFile(ui, new File([bytes], "Three.glb", { type: "model/gltf-binary" }), false);
    assert.deepEqual([ui.selectedAssetIds.length, createAssetLibraryQuerySelectionSnapshot(ui).totalCount], [2, 3]);
    document.elements.get("#asset-library-selection-favorite")!.click();
    assert.equal(document.elements.get("#asset-library-bulk-review")!.hidden, false);
    assert.equal(copyAssetLibraryMetadata(ui).filter(value => value.favorite).length, 0);
    document.elements.get("#asset-library-bulk-review-apply")!.click();
    assert.equal(copyAssetLibraryMetadata(ui).filter(value => value.favorite).length, 2);
    document.elements.get("#asset-library-tags")!.value = "hero, playable";
    document.elements.get("#asset-library-selection-tag")!.click();
    document.elements.get("#asset-library-bulk-review-apply")!.click();
    assert.equal(copyAssetLibraryMetadata(ui).filter(value => value.tags.join(",") === "hero,playable").length, 2);
    const selected = Object.freeze(["2".repeat(32), "1".repeat(32)]);
    const preview
    = previewAssetLibrarySelectionOperation(ui, selected, Object.freeze({ action: "move", folder: "Characters/Heroes", enabled: null, tags: null }));
    assert.deepEqual(preview.readyIds, ["1".repeat(32), "2".repeat(32)]);
    const receipt = applyAssetLibrarySelectionOperation(ui, preview.previewId);
    assert.deepEqual(receipt.changedIds, ["1".repeat(32), "2".repeat(32)]);
    assert.throws(() => applyAssetLibrarySelectionOperation(ui, preview.previewId), /stale/);
    assert.equal(receipt.folder, "Characters/Heroes");
    assert.throws(() => previewAssetLibrarySelectionOperation(ui,
    selected, Object.freeze({ action: "favorite", folder: "invalid", enabled: true, tags: null })), /invalid/);
    const stale = previewAssetLibrarySelectionOperation(ui, selected, Object.freeze({ action: "favorite", folder: null, enabled: true, tags: null }));
    document.elements.get("#asset-library")!.value = "3".repeat(32);
    document.elements.get("#asset-library")!.dispatchEvent(new Event("change"));
    assert.throws(() => applyAssetLibrarySelectionOperation(ui, stale.previewId), /stale/);
    destroyAssetLibraryUi(ui);
    destroyAssetImportManager(manager);
});
test("AX-APP-483–487 preview exact validation, source export, and last-valid reimport", async () => {
    const { document } = fixture(), manager = createAssetImportManager(2, 2, 3, 67108864), assetId = "1".repeat(32);
    const ui = initializeAssetLibraryUi(document as unknown as Document, manager, () => assetId, digest, async () => undefined);
    const bytes = new Uint8Array(await readFile("assets/workbench/axiom_pool_workbench.glb"));
    await importAssetLibraryFile(ui, new File([bytes], "Hero.glb", { type: "model/gltf-binary" }), false);
    assert.equal(document.elements.get("#asset-library-validation")!.textContent, "Not validated");
    const key = new Event("keydown");
    Object.defineProperties(key, { key: { value: "a" }, ctrlKey: { value: true }, metaKey: { value: false } });
    document.elements.get("#asset-library-browser")!.dispatchEvent(key);
    const selected = Object.freeze([assetId]), validation = previewAssetLibraryContentOperation(ui, selected, "validate");
    assert.deepEqual(validateAssetLibrarySelection(ui, validation.previewId).validatedIds, selected);
    assert.equal(document.elements.get("#asset-library-validation")!.textContent, "Valid");
    assert.equal(copyAssetLibraryValidationEvidence(ui).records.length, 1);
    const evidenceBytes = encodeAssetLibraryValidationEvidence(ui);
    assert.throws(() => validateAssetLibrarySelection(ui, validation.previewId), /stale/u);
    const exportPreview = previewAssetLibraryContentOperation(ui, selected, "export"), exported = exportAssetLibrarySelection(ui, exportPreview.previewId);
    assert.equal(exported.products[0]?.sourceHash.length, 64);
    exported.products[0]!.bytes[0] ^= 255;
    const exportedAgain = exportAssetLibrarySelection(ui, previewAssetLibraryContentOperation(ui, selected, "export").previewId);
    assert.equal(exportedAgain.products[0]!.bytes[0], bytes[0]);
    const packagePlan = previewAssetLibraryPackageExport(ui,
    selected, "include-required", 16777216), packageReceipt = await exportAssetLibraryPackage(ui, packagePlan.planId);
    assert.deepEqual(packageReceipt.packagedAssetIds, selected);
    assert.equal(packageReceipt.selfContained, true);
    assert.equal(new TextDecoder().decode(packageReceipt.bytes.slice(0, 8)), "AXAPKG1\n");
    await assert.rejects(exportAssetLibraryPackage(ui, packagePlan.planId), /stale/u);
    const generation = manager.generation, invalid = Object.freeze([Object.freeze({ assetId, sourceBytes: new Uint8Array([1, 2, 3]) })]);
    const rejected = previewAssetLibraryReimport(ui, invalid);
    assert.equal(rejected.readyIds.length, 0);
    assert.equal((await applyAssetLibraryReimport(ui, rejected.previewId)).changedIds.length, 0);
    assert.equal(manager.generation, generation);
    const changedBytes = bytes.slice(), marker = new TextEncoder().encode("Blender");
    let markerOffset = -1;
    for (let index = 0; index <= changedBytes.length - marker.length && markerOffset < 0; index += 1)
        if (marker.every((value, lane) => changedBytes[index + lane] === value))
            markerOffset = index;
    assert.ok(markerOffset >= 0);
    changedBytes[markerOffset + marker.length - 1] = "R".charCodeAt(0);
    const ready = previewAssetLibraryReimport(ui, Object.freeze([Object.freeze({ assetId, sourceBytes: changedBytes })]));
    const differences = copyAssetLibraryReimportDifferences(ui, ready.previewId);
    assert.equal(differences[0]?.assetId, assetId);
    assert.equal(differences[0]?.identityPreserved, true);
    assert.equal(differences[0]?.meshCountBefore, differences[0]?.meshCountAfter);
    assert.deepEqual(differences[0]?.unavailableComparisons, ["collision", "metadata", "usages", "overrides"]);
    const receipt = await applyAssetLibraryReimport(ui, ready.previewId);
    assert.throws(() => copyAssetLibraryReimportDifferences(ui, ready.previewId), /stale|unavailable/u);
    assert.deepEqual(receipt.changedIds, selected);
    assert.equal(manager.generation, generation + 1);
    assert.equal(document.elements.get("#asset-library-validation")!.textContent, "Not validated");
    replaceAssetLibraryValidationEvidence(ui, evidenceBytes);
    assert.equal(document.elements.get("#asset-library-validation")!.textContent, "Not validated");
    destroyAssetLibraryUi(ui);
    destroyAssetImportManager(manager);
});
test("Asset bulk review UI validates, exports, matches replacements, and blocks unmatched files", async () => {
    const { document, status } = fixture(), manager = createAssetImportManager(2, 2, 3, 67108864), assetId = "1".repeat(32);
    const ui = initializeAssetLibraryUi(document as unknown as Document, manager, () => assetId, digest, async () => undefined);
    const bytes = new Uint8Array(await readFile("assets/workbench/axiom_pool_workbench.glb"));
    await importAssetLibraryFile(ui, new File([bytes], "Hero.glb", { type: "model/gltf-binary" }), false);
    const key = new Event("keydown");
    Object.defineProperties(key, { key: { value: "a" }, ctrlKey: { value: true }, metaKey: { value: false } });
    document.elements.get("#asset-library-browser")!.dispatchEvent(key);
    document.elements.get("#asset-library-selection-validate")!.click();
    assert.equal(document.elements.get("#asset-library-bulk-review")!.hidden, false);
    assert.match(document.elements.get("#asset-library-bulk-review-apply")!.textContent ?? "", /Validate 1/u);
    document.elements.get("#asset-library-bulk-review-apply")!.click();
    assert.match(status.textContent ?? "", /1 assets passed validation/u);
    document.elements.get("#asset-library-selection-export")!.click();
    document.elements.get("#asset-library-bulk-review-apply")!.click();
    assert.match(status.textContent ?? "", /not a standalone game/u);
    document.elements.get("#asset-library-selection-package")!.click();
    assert.match(document.elements.get("#asset-library-bulk-review-summary")!.textContent ?? "", /self-contained/u);
    document.elements.get("#asset-library-bulk-review-apply")!.click();
    for (let turn = 0; turn < 30 && !(status.textContent ?? "").includes("Verified self-contained"); turn += 1)
        await new Promise<void>(resolve => setTimeout(resolve, 0));
    assert.match(status.textContent ?? "", /not a standalone game/u);
    const replacementInput = document.elements.get("#asset-library-reimport-files")!;
    replacementInput.files = [new File([bytes], "Hero.glb", { type: "model/gltf-binary" })];
    replacementInput.dispatchEvent(new Event("change"));
    for (let turn = 0; turn < 20 && !(document.elements.get("#asset-library-bulk-review-title")!.textContent ?? "").includes("Reimport"); turn += 1)
        await new Promise<void>(resolve => setTimeout(resolve, 0));
    const reviewText = document.elements.get("#asset-library-bulk-review-details")!.children
        .map(child => child.textContent ?? "").join("\n");
    assert.match(reviewText, /Asset ID/u);
    assert.match(reviewText, /Not compared yet/u);
    const generation = manager.generation;
    document.elements.get("#asset-library-bulk-review-apply")!.click();
    for (let turn = 0; turn < 20 && manager.generation === generation; turn += 1)
        await new Promise<void>(resolve => setTimeout(resolve, 0));
    assert.equal(manager.generation, generation + 1);
    replacementInput.files = [new File([bytes], "Unknown.glb", { type: "model/gltf-binary" })];
    replacementInput.dispatchEvent(new Event("change"));
    for (let turn = 0; turn < 20 && (status.textContent ?? "").includes("Reading"); turn += 1)
        await new Promise<void>(resolve => setTimeout(resolve, 0));
    assert.equal(document.elements.get("#asset-library-bulk-review-apply")!.disabled, true);
    assert.match(status.textContent ?? "", /need review/u);
    destroyAssetLibraryUi(ui);
    destroyAssetImportManager(manager);
});
test("AX-APP-478–480 share governed saved-search commands and project replacement", () => {
    const { document } = fixture(), manager = createAssetImportManager(2, 2, 3, 67108864);
    const ui = initializeAssetLibraryUi(document as unknown as Document, manager, () => "1".repeat(32), digest, async () => undefined);
    document.elements.get("#asset-library-search")!.value = "player";
    document.elements.get("#asset-smart-collection-name")!.value = "Playable";
    document.elements.get("#asset-smart-collection-save")!.click();
    assert.equal(copyAssetLibrarySmartCollections(ui).collections[0]?.name, "Playable");
    const query = Object.freeze({ search: "hero", builtInScope: "all" as const, folderScope: null,
        type: "glb", sourceStatus: null, includeTrash: false });
    const receipt = requestAssetLibrarySmartCollection(ui, Object.freeze({ action: "create", collection: Object.freeze({
            collectionId: "a".repeat(32), name: "Heroes", query
        }) }));
    assert.equal(receipt.collection?.name, "Heroes");
    assert.equal(document.elements.get("#asset-smart-collection")!.children.length, 3);
    const snapshot = copyAssetLibrarySmartCollections(ui);
    assert.equal(snapshot.collections.find(value => value.collectionId === "a".repeat(32))?.query.search, "hero");
    replaceAssetLibrarySmartCollections(ui, Object.freeze({ revision: 4, collections: Object.freeze([]) }));
    assert.equal(copyAssetLibrarySmartCollections(ui).revision, 4);
    assert.equal(document.elements.get("#asset-smart-collection")!.children.length, 1);
    destroyAssetLibraryUi(ui);
    destroyAssetImportManager(manager);
});
test("APP-049 invalidates pending UI publication and rejects foreign owners", async () => {
    const { document } = fixture(), manager = createAssetImportManager(2, 1, 3, 67108864);
    let resume: (() => void) | undefined;
    const ui = initializeAssetLibraryUi(document as unknown as Document,
    manager, () => "1".repeat(32), digest, () => new Promise(resolve => { resume = resolve; }));
    const bytes = await readFile("assets/workbench/axiom_pool_workbench.glb");
    const pending = importAssetLibraryFile(ui, new File([bytes], "valid.glb"), false);
    for (let turn = 0; turn < 20 && resume === undefined; turn += 1)
        await Promise.resolve();
    destroyAssetLibraryUi(ui);
    resume?.();
    await assert.rejects(pending, /closed/);
    assert.equal(ui.closed, true);
    destroyAssetLibraryUi(ui);
    assert.throws(() => destroyAssetLibraryUi(Object.freeze({}) as typeof ui), TypeError);
    destroyAssetImportManager(manager);
});
test("AX-APP-048 delegates production import to the supplied coordinator exactly once", async () => {
    const { document } = fixture(), manager = createAssetImportManager(2, 1, 3, 67108864);
    let calls = 0;
    const ui = initializeAssetLibraryUi(document as unknown as Document,
    manager, () => "1".repeat(32), digest, async () => undefined, async (generation, request, bytes, validator) => {
        calls += 1;
        return importAssetSource(manager, generation, request, bytes, digest, validator);
    });
    const bytes = await readFile("assets/workbench/axiom_pool_workbench.glb");
    await importAssetLibraryFile(ui, new File([bytes], "coordinated.glb", { type: "model/gltf-binary" }), false);
    assert.equal(calls, 1);
    assert.equal(manager.assetCount, 1);
    destroyAssetLibraryUi(ui);
    destroyAssetImportManager(manager);
});
test("AX-APP-073 atomically replaces the project catalog and clears stale UI state", async () => {
    const { document, select } = fixture(), first = createAssetImportManager(2, 1, 3, 67108864);
    const second = createAssetImportManager(2, 1, 3, 67108864);
    await importAssetSource(second, 0, Object.freeze({ assetId: "2".repeat(32), displayName: "Restored", kind: "model",
        recipeHash: "3".repeat(64), dependencyIds: Object.freeze([]) }), new Uint8Array([1]), digest, async () => undefined);
    const ui = initializeAssetLibraryUi(document as unknown as Document, first, () => "1".repeat(32), digest, async () => undefined);
    assert.equal(replaceAssetLibraryImportManager(ui, second), first);
    assert.equal(select.value, "2".repeat(32));
    assert.equal(select.children.length, 1);
    assert.throws(() => replaceAssetLibraryImportManager(ui, second), /invalid/u);
    destroyAssetLibraryUi(ui);
    destroyAssetImportManager(first);
    destroyAssetImportManager(second);
});
