import { openVerifiedAssetPackage } from "../assets/asset-export-package.ts";
import { verifyAssetPackageImportPlanCurrent, type AssetPackageImportPlan } from "../assets/asset-package-import-plan.ts";
import type { AssetCatalogRecord, AssetCatalogSnapshot } from "../assets/asset-catalog.ts";
import type { AssetSha256Adapter } from "../assets/asset-source-store.ts";
import { verifyAssetPackageRightsEvidence } from "../assets/asset-package-rights-evidence.ts";
import { abortAssetProjectReimportTransaction, commitAssetProjectReimportTransaction, prepareAssetProjectReimportTransaction,
type AssetProjectReimportTransaction, type PreparedReimportParticipant } from "./asset-project-reimport-transaction.ts";
export interface AssetPackageImportSource {
    readonly assetId: string;
    readonly sourceHash: string;
    readonly bytes: Uint8Array;
}
export interface AssetPackageImportDestination<CatalogToken, SourceToken> {
    readonly snapshot: () => AssetCatalogSnapshot;
    readonly prepareCatalog: (expectedGeneration: number, records: readonly AssetCatalogRecord[]) => Promise<PreparedReimportParticipant<CatalogToken>>;
    readonly prepareSources: (sources: readonly AssetPackageImportSource[]) => Promise<PreparedReimportParticipant<SourceToken>>;
}
export interface PreparedAssetPackageImport<CatalogToken, SourceToken> {
    readonly format: "AXASSETPACKAGEIMPORTPREPARED1";
    readonly packagePlanId: string;
    readonly destinationGeneration: number;
    readonly importedAssetIds: readonly string[];
    readonly reusedAssetIds: readonly string[];
    readonly transaction: AssetProjectReimportTransaction;
}
export interface AssetPackageImportCommitResult<CatalogToken, SourceToken> {
    readonly format: "AXASSETPACKAGEIMPORTCOMMIT1";
    readonly packagePlanId: string;
    readonly destinationGeneration: number;
    readonly importedAssetIds: readonly string[];
    readonly reusedAssetIds: readonly string[];
    readonly catalogToken: CatalogToken;
    readonly sourceToken: SourceToken;
}
interface PreparedState<C, S> {
    used: boolean;
    readonly catalog: PreparedReimportParticipant<C>;
    readonly sources: PreparedReimportParticipant<S>;
}
const preparedStates = new WeakMap<object, PreparedState<unknown, unknown>>();
function ownRecord(record: AssetCatalogRecord): AssetCatalogRecord {
    return Object.freeze({ assetId: record.assetId,
        displayName: record.displayName, kind: record.kind, sourceHash: record.sourceHash, recipeHash: record.recipeHash,
        artifactKey: record.artifactKey, dependencyIds: Object.freeze([...record.dependencyIds]) });
}
function destinationPort<C, S>(value: AssetPackageImportDestination<C, S>): void {
    if (value === null || typeof value !== "object" || !Object.isFrozen(value) || typeof value.snapshot !== "function"
        || typeof value.prepareCatalog !== "function" || typeof value.prepareSources !== "function"
        || Object.keys(value).join(",") !== "snapshot,prepareCatalog,prepareSources")
        throw new TypeError("Asset package import destination is invalid");
}
/** AX-APP-501 */
export async function prepareAssetPackageImport<C, S>(packageBytes: Uint8Array, rightsEvidenceBytes: Uint8Array, plan:
AssetPackageImportPlan, destination: AssetPackageImportDestination<C, S>, adapter: AssetSha256Adapter): Promise<PreparedAssetPackageImport<C, S>> {
    destinationPort(destination);
    const snapshot = destination.snapshot();
    verifyAssetPackageImportPlanCurrent(plan, snapshot);
    const rights = await verifyAssetPackageRightsEvidence(packageBytes, rightsEvidenceBytes, adapter);
    if (rights.planId !== plan.packagePlanId)
        throw new RangeError("Asset package rights evidence does not match the reviewed import plan");
    const opened = await openVerifiedAssetPackage(packageBytes, adapter);
    if (opened.receipt.planId !== plan.packagePlanId || opened.records.length !== plan.records.length)
        throw new RangeError("Asset package bytes do not match the reviewed import plan");
    const openedById = new Map(opened.records.map(record => [record.assetId, record] as const));
    const packageMap = new Map(plan.records.map(record => [record.packageAssetId, record.destinationAssetId] as const));
    const destinationIds = new Set(snapshot.records.map(record => record.assetId));
    const records: AssetCatalogRecord[] = [], sources: AssetPackageImportSource[] = [], imported: string[] = [], reused: string[] = [];
    for (const planned of plan.records) {
        const source = openedById.get(planned.packageAssetId);
        if (source === undefined || source.sourceHash !== planned.sourceHash || source.displayName !== planned.displayName
            || JSON.stringify(source.dependencyIds.map(id => packageMap.get(id) ?? id)) !== JSON.stringify(planned.dependencyIds))
            throw new RangeError("Asset package contents differ from the reviewed import plan");
        if (planned.dependencyIds
            .some(id => !destinationIds.has(id) && !plan.records.some(candidate => candidate.destinationAssetId === id && candidate.action === "import")))
            throw new RangeError("Asset package import dependency is unavailable at the destination");
        if (planned.action === "reuse-identical") {
            reused.push(planned.destinationAssetId);
            continue;
        }
        const record = ownRecord({ assetId: planned.destinationAssetId, displayName: source.displayName, kind: source.kind,
            sourceHash: source.sourceHash, recipeHash: source.recipeHash, artifactKey: source.artifactKey,
            dependencyIds: planned.dependencyIds });
        records.push(record);
        sources.push(Object.freeze({ assetId: planned.destinationAssetId,
            sourceHash: source.sourceHash, bytes: source.sourceBytes.slice() }));
        imported.push(planned.destinationAssetId);
        destinationIds.add(planned.destinationAssetId);
    }
    let sourceParticipant: PreparedReimportParticipant<S> | null = null;
    try {
        sourceParticipant = await destination.prepareSources(Object.freeze(sources));
        if (sourceParticipant.name !== "project")
            throw new TypeError("Asset package source participant must use the project lane");
        const catalogParticipant = await destination.prepareCatalog(snapshot.generation, Object.freeze(records));
        if (catalogParticipant.name !== "catalog")
            throw new TypeError("Asset package catalog participant is invalid");
        const transaction = prepareAssetProjectReimportTransaction(catalogParticipant, sourceParticipant);
        const facade = Object.freeze({ format: "AXASSETPACKAGEIMPORTPREPARED1" as const,
            packagePlanId: plan.packagePlanId, destinationGeneration: snapshot.generation,
            importedAssetIds: Object.freeze(imported), reusedAssetIds: Object.freeze(reused), transaction });
        preparedStates.set(facade, { used: false, catalog: catalogParticipant, sources: sourceParticipant } as PreparedState<unknown, unknown>);
        return facade;
    }
    catch (error) {
        sourceParticipant?.abort();
        throw error;
    }
}
/** AX-APP-502 */
export async function commitAssetPackageImport<C, S>(prepared: PreparedAssetPackageImport<C, S>): Promise<AssetPackageImportCommitResult<C, S>> {
    const state = preparedStates.get(prepared as object) as PreparedState<C, S> | undefined;
    if (state === undefined || !Object.isFrozen(prepared) || state.used)
        throw new TypeError("Prepared Asset package import is foreign or spent");
    state.used = true;
    const receipt = await commitAssetProjectReimportTransaction<C, S>(prepared.transaction);
    return Object.freeze({ format: "AXASSETPACKAGEIMPORTCOMMIT1" as const, packagePlanId: prepared.packagePlanId,
        destinationGeneration: prepared.destinationGeneration, importedAssetIds: prepared.importedAssetIds,
        reusedAssetIds: prepared.reusedAssetIds, catalogToken: receipt.catalogToken, sourceToken: receipt.projectToken });
}
/** AX-APP-503 */
export function abortAssetPackageImport<C, S>(prepared: PreparedAssetPackageImport<C, S>): void {
    const state = preparedStates.get(prepared as object);
    if (state === undefined || !Object.isFrozen(prepared))
        throw new TypeError("Prepared Asset package import is foreign");
    if (state.used)
        return;
    state.used = true;
    abortAssetProjectReimportTransaction(prepared.transaction);
}
