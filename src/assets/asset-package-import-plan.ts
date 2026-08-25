import { openVerifiedAssetPackage } from "./asset-export-package.ts";
import type { AssetCatalogRecord, AssetCatalogSnapshot } from "./asset-catalog.ts";
import type { AssetSha256Adapter } from "./asset-source-store.ts";
export interface AssetPackageIdentityRemap {
    readonly packageAssetId: string;
    readonly destinationAssetId: string;
}
export interface AssetPackageImportRequest {
    readonly remaps: readonly AssetPackageIdentityRemap[];
}
export interface AssetPackageImportRecord {
    readonly packageAssetId: string;
    readonly destinationAssetId: string;
    readonly displayName: string;
    readonly sourceHash: string;
    readonly dependencyIds: readonly string[];
    readonly action: "import" | "reuse-identical";
}
export interface AssetPackageImportPlan {
    readonly format: "AXASSETPACKAGEIMPORTPLAN1";
    readonly packagePlanId: string;
    readonly destinationGeneration: number;
    readonly records: readonly AssetPackageImportRecord[];
}
const ID = /^[0-9a-f]{32}$/u;
function samePackageRecord(left: AssetCatalogRecord, right: {
    readonly sourceHash: string;
    readonly recipeHash: string;
    readonly artifactKey: string;
    readonly dependencyIds: readonly string[];
}, mappedDependencies: readonly string[]): boolean {
    return left.sourceHash === right.sourceHash && left.recipeHash === right.recipeHash
        && left.artifactKey === right.artifactKey
        && JSON.stringify([...left.dependencyIds].sort()) === JSON.stringify([...mappedDependencies].sort());
}
/** AX-AST-137 */
export async function composeAssetPackageImportPlan(packageBytes:
Uint8Array, destination: AssetCatalogSnapshot, request: AssetPackageImportRequest, adapter: AssetSha256Adapter): Promise<AssetPackageImportPlan> {
    if (destination === null || typeof destination !== "object" || !Object.isFrozen(destination)
        || !Number.isSafeInteger(destination.generation) || destination.generation < 0
        || !Array.isArray(destination.records) || !Object.isFrozen(destination.records)
        || request === null || typeof request !== "object" || !Object.isFrozen(request)
        || !Array.isArray(request.remaps) || !Object.isFrozen(request.remaps)
        || request.remaps.length > 4096)
        throw new RangeError("Asset package import input is invalid");
    const opened = await openVerifiedAssetPackage(packageBytes, adapter), remaps = new Map<string, string>();
    for (const item of request.remaps) {
        if (!Object.isFrozen(item) || Object.keys(item).join(",") !== "packageAssetId,destinationAssetId"
            || !ID.test(item.packageAssetId) || !ID.test(item.destinationAssetId)
            || remaps.has(item.packageAssetId))
            throw new RangeError("Asset package identity remap is invalid or duplicated");
        remaps.set(item.packageAssetId, item.destinationAssetId);
    }
    const packageIds = new Set(opened.records.map(record => record.assetId));
    if ([...remaps.keys()].some(assetId => !packageIds.has(assetId)))
        throw new RangeError("Asset package identity remap targets a foreign package Asset ID");
    const mappedIds = opened.records.map(record => remaps.get(record.assetId) ?? record.assetId);
    if (new Set(mappedIds).size !== mappedIds.length)
        throw new RangeError("Asset package identity remaps collide with each other");
    const existing = new Map(destination.records.map(record => [record.assetId, record] as const)), result: AssetPackageImportRecord[] = [];
    for (const record of opened.records) {
        const destinationAssetId = remaps.get(record.assetId) ?? record.assetId;
        const dependencyIds = Object.freeze(record.dependencyIds.map(id => remaps.get(id) ?? id));
        const current = existing.get(destinationAssetId);
        if (current !== undefined && !samePackageRecord(current, record, dependencyIds))
            throw new RangeError(`Asset package destination collision requires an explicit unused remap: ${record.assetId}`);
        result.push(Object.freeze({ packageAssetId: record.assetId, destinationAssetId,
            displayName: record.displayName, sourceHash: record.sourceHash, dependencyIds,
            action: current === undefined ? "import" as const : "reuse-identical" as const }));
    }
    return Object.freeze({ format: "AXASSETPACKAGEIMPORTPLAN1" as const,
        packagePlanId: opened.receipt.planId, destinationGeneration: destination.generation,
        records: Object.freeze(result) });
}
/** AX-AST-138 */
export function verifyAssetPackageImportPlanCurrent(plan: AssetPackageImportPlan, destination: AssetCatalogSnapshot): void {
    if (plan === null || typeof plan !== "object" || !Object.isFrozen(plan)
        || plan.format !== "AXASSETPACKAGEIMPORTPLAN1"
        || destination === null || typeof destination !== "object" || !Object.isFrozen(destination)
        || plan.destinationGeneration !== destination.generation)
        throw new RangeError("Asset package import plan is stale or invalid");
    const existing = new Map(destination.records.map(record => [record.assetId, record] as const));
    for (const record of plan.records) {
        const current = existing.get(record.destinationAssetId);
        if ((record.action === "import" && current !== undefined)
            || (record.action === "reuse-identical" && (current === undefined
                || current.sourceHash !== record.sourceHash)))
            throw new RangeError("Asset package import destination changed after review");
    }
}
