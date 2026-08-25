import assert from "node:assert/strict";
import test from "node:test";
import { applyReviewedAssetPackageImport,
destroyAssetPackageImportUi, initializeAssetPackageImportUi, reviewAssetPackageImport } from "../src/app/asset-package-import-ui.ts";
import { composeAssetExportPlan, prepareAssetExportPackage } from "../src/assets/asset-export-package.ts";
import { createAssetPackageRightsEvidence } from "../src/assets/asset-package-rights-evidence.ts";
import { createAssetProvenanceManifest } from "../src/assets/asset-provenance-manifest.ts";
import { sha256AssetBytes, type AssetSha256Adapter } from "../src/assets/asset-source-store.ts";
import type { AssetCatalogRecord, AssetCatalogSnapshot } from "../src/assets/asset-catalog.ts";
class FakeElement extends EventTarget {
    value = "";
    textContent: string | null = "";
    disabled = false;
    hidden = false;
    type = "";
    maxLength = 0;
    pattern = "";
    files?: File[];
    children: FakeElement[] = [];
    readonly dataset: Record<string, string> = {};
    focused = false;
    readonly ownerDocument: FakeDocument;
    constructor(ownerDocument: FakeDocument) { super(); this.ownerDocument = ownerDocument; }
    replaceChildren(): void { this.children.length = 0; }
    append(...children: FakeElement[]): void { this.children.push(...children); }
    setAttribute(): void { }
    focus(): void { this.focused = true; }
    querySelectorAll<T>(): T[] { return [] as T[]; }
}
class FakeDocument {
    readonly elements = new Map<string, FakeElement>();
    querySelector<T>(selector: string): T | null { return (this.elements.get(selector) ?? null) as T | null; }
    createElement(): FakeElement { return new FakeElement(this); }
}
const adapter: AssetSha256Adapter = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const id = (digit: string): string => digit.repeat(32), hash = (digit: string): string => digit.repeat(64);
function documentFixture(): FakeDocument {
    const document = new FakeDocument();
    for (const selector of ["#asset-package-import-file", "#asset-package-rights-file", "#asset-package-import-review",
        "#asset-package-import-apply", "#asset-package-import-cancel", "#asset-package-import-remaps",
        "#asset-package-import-review-region", "#asset-package-import-summary", "#asset-package-import-details",
        "#asset-package-import-status"])
        document.elements.set(selector, new FakeElement(document));
    return document;
}
async function packageFixture() {
    const dependencySource = new Uint8Array([1, 2]), source = new Uint8Array([3, 4, 5]);
    const dependency: AssetCatalogRecord = Object.freeze({ assetId: id("1"), displayName: "Shared material", kind: "material",
        sourceHash: await sha256AssetBytes(dependencySource, adapter), recipeHash: hash("a"), artifactKey: hash("b"), dependencyIds: Object.freeze([]) });
    const record: AssetCatalogRecord = Object.freeze({ assetId: id("2"), displayName: "Hero", kind: "model",
        sourceHash: await sha256AssetBytes(source, adapter), recipeHash: hash("c"), artifactKey: hash("d"),
        dependencyIds: Object.freeze([dependency.assetId]) });
    const catalog: AssetCatalogSnapshot = Object.freeze({ generation: 2, records: Object.freeze([dependency, record]) });
    const plan = composeAssetExportPlan(catalog, Object.freeze({ assetIds: Object.freeze([record.assetId]),
        dependencyPolicy: "include-required" as const, maximumPackageBytes: 65536 }));
    const prepared = await prepareAssetExportPackage(plan, catalog, assetId => assetId === dependency.assetId ? dependencySource : source, adapter);
    const provenance = createAssetProvenanceManifest(7, Object.freeze([dependency, record].map(value => Object.freeze({
        assetId: value.assetId, sourceHash: value.sourceHash, origin: "created" as const, creator: "Studio",
        sourceUri: null, licenseKind: "spdx" as const, licenseExpression: "CC0-1.0", attribution: null,
        redistributable: true, modificationsAllowed: true
    }))));
    return { prepared, rights: await createAssetPackageRightsEvidence(prepared.bytes, provenance, adapter), record };
}
test("AX-APP-504 shows full IDs, dependency inclusion, rights, and a disabled reason before apply", async () => {
    const { prepared } = await packageFixture(), document = documentFixture();
    const destination: AssetCatalogSnapshot = Object.freeze({ generation: 1, records: Object.freeze([]) });
    const ui = initializeAssetPackageImportUi(document as unknown as Document, () => destination, adapter);
    const review = await reviewAssetPackageImport(ui, prepared.bytes, null, Object.freeze([]));
    assert.equal(review.plan?.records.length, 2);
    assert.equal(review.rights, "missing");
    assert.equal(review.applyEnabled, false);
    assert.match(review.disabledReasons.join(" "), /Rights evidence missing/u);
    assert.match(review.disabledReasons.join(" "), /Transactional package import is not available/u);
    const rendered = document.elements.get("#asset-package-import-details")!.children.map(value => value.textContent).join("\n");
    assert.match(rendered, new RegExp(id("1"), "u"));
    assert.match(rendered, new RegExp(id("2"), "u"));
    assert.match(rendered, /Dependencies included/u);
    assert.equal(document.elements.get("#asset-package-import-review-region")!.focused, true);
    await assert.rejects(applyReviewedAssetPackageImport(ui), /Rights evidence missing/u);
    destroyAssetPackageImportUi(ui);
});
test("AX-APP-504/505 requires explicit collision remap then commits only the reviewed current plan", async () => {
    const { prepared, rights, record } = await packageFixture(), document = documentFixture();
    let destination: AssetCatalogSnapshot = Object.freeze({ generation: 4, records: Object.freeze([
            Object.freeze({ ...record, sourceHash: hash("e"), dependencyIds: Object.freeze([]) })
        ]) });
    const commits: string[][] = [], committedRights: Uint8Array[] = [];
    const ui = initializeAssetPackageImportUi(document as unknown as Document, () => destination, adapter, async (_bytes, evidence, plan) => {
        committedRights.push(evidence);
        commits.push(plan.records.map(value => value.destinationAssetId));
    });
    const collision = await reviewAssetPackageImport(ui, prepared.bytes, rights, Object.freeze([]));
    assert.equal(collision.plan, null);
    assert.deepEqual(collision.collisionAssetIds, [id("2")]);
    assert.equal(collision.applyEnabled, false);
    const review = await reviewAssetPackageImport(ui, prepared.bytes, rights, Object.freeze([
        Object.freeze({ packageAssetId: id("2"), destinationAssetId: id("3") })
    ]));
    assert.equal(review.rights, "verified");
    assert.equal(review.applyEnabled, true);
    assert.deepEqual(review.plan?.records.map(value => [value.packageAssetId, value.destinationAssetId]), [[id("1"), id("1")], [id("2"), id("3")]]);
    await applyReviewedAssetPackageImport(ui);
    assert.deepEqual(commits, [[id("1"), id("3")]]);
    assert.deepEqual(committedRights, [rights]);
    assert.notEqual(committedRights[0], rights);
    const second = await reviewAssetPackageImport(ui, prepared.bytes, rights, Object.freeze([
        Object.freeze({ packageAssetId: id("2"), destinationAssetId: id("3") })
    ]));
    assert.equal(second.applyEnabled, true);
    destination = Object.freeze({ ...destination, generation: 5 });
    await assert.rejects(applyReviewedAssetPackageImport(ui), /stale/u);
    assert.equal(commits.length, 1);
    destroyAssetPackageImportUi(ui);
});
