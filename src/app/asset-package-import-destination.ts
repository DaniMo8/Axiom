import { createAssetPackageImportReceipt } from "../assets/asset-package-import-receipt.ts";
import type { AssetPackageImportPlan } from "../assets/asset-package-import-plan.ts";
import { sha256AssetBytes, type AssetSha256Adapter } from "../assets/asset-source-store.ts";
import { abortPreparedAssetImportBatch,
commitPreparedAssetImportBatch, prepareAssetImportBatch, readAssetImportSnapshot, readPreparedAssetImportBatch, type AssetBatchImportEntry,
type AssetImportManager, type AssetImportValidator, type PreparedAssetImportBatch } from "../assets/asset-import-manager.ts";
import { prepareWorkspaceAssetPackageImport, type ProjectWorkspace, type PreparedWorkspaceAssetPackageImport } from "../project/project-workspace.ts";
import type { AssetCatalogRecord } from "../assets/asset-catalog.ts";
import type { AssetPackageImportDestination, AssetPackageImportSource } from "./asset-package-import-transaction.ts";
export interface AssetPackageImportDestinationContext {
    readonly manager: AssetImportManager;
    readonly workspace: ProjectWorkspace;
    readonly plan: AssetPackageImportPlan;
    readonly packageBytes: Uint8Array;
    readonly rightsEvidenceBytes: Uint8Array;
    readonly digest: AssetSha256Adapter;
    readonly validator: AssetImportValidator;
    readonly generateProjectId: () => string;
}
const MIME = Object.freeze({ model: "model/gltf-binary", image: "application/vnd.axiom.texture",
    animation: "application/vnd.axiom.rig+json", scene: "application/vnd.axiom.physics+json" });
/** AX-APP-508 */
export function createAssetPackageImportDestinationAdapter(context: AssetPackageImportDestinationContext): AssetPackageImportDestination<string, string> {
    if (context === null || typeof context !== "object" || !Object.isFrozen(context)
        || typeof context.digest !== "function" || typeof context.validator !== "function"
        || typeof context.generateProjectId !== "function" || !(context.packageBytes instanceof Uint8Array)
        || !(context.rightsEvidenceBytes instanceof Uint8Array))
        throw new TypeError("Asset package import destination context is invalid");
    const packageBytes = context.packageBytes.slice(), rightsBytes = context.rightsEvidenceBytes.slice();
    const sourceToken = `package-source:${context.plan.packagePlanId}`, catalogToken = `package-catalog:${context.plan.packagePlanId}`;
    let sources: readonly AssetPackageImportSource[] | null = null, batch: PreparedAssetImportBatch | null = null;
    let workspaceParticipant: PreparedWorkspaceAssetPackageImport | null = null, sourceUsed = false;
    const sourceParticipant = Object.freeze({ name: "project" as const, commit: async (): Promise<string> => {
            if (sourceUsed)
                throw new Error("Asset package source participant is spent");
            if (batch !== null)
                commitPreparedAssetImportBatch(batch);
            sourceUsed = true;
            return sourceToken;
        }, rollback: async (): Promise<void> => { throw new Error("Committed runtime package projection cannot be rolled back directly"); },
        abort: (): void => {
            if (sourceUsed)
                return;
            sourceUsed = true;
            if (batch !== null)
                abortPreparedAssetImportBatch(batch);
        } });
    return Object.freeze({ snapshot: () => readAssetImportSnapshot(context.manager),
        prepareCatalog: async (expectedGeneration: number, records: readonly AssetCatalogRecord[]) => {
            if (sources === null || workspaceParticipant !== null)
                throw new Error("Asset package destination preparation order is invalid");
            const byId = new Map(sources.map(value => [value.assetId, value] as const));
            const entries: AssetBatchImportEntry[] = records.map(record => {
                const source = byId.get(record.assetId);
                if (source === undefined || source.sourceHash !== record.sourceHash)
                    throw new RangeError("Asset package staged source differs from catalog record");
                if (!(record.kind in MIME))
                    throw new RangeError(`Asset package kind is not persistently supported: ${record.kind}`);
                return Object.freeze({ request: Object.freeze({ assetId: record.assetId, displayName: record.displayName,
                        kind: record.kind, recipeHash: record.recipeHash, dependencyIds: record.dependencyIds }),
                    sourceBytes: source.bytes.slice() });
            });
            if (entries.length > 0) {
                batch = await prepareAssetImportBatch(context.manager, expectedGeneration, Object.freeze(entries), context.digest, context.validator);
                const projected = readPreparedAssetImportBatch(batch).records;
                if (JSON.stringify(projected) !== JSON.stringify(records)) {
                    abortPreparedAssetImportBatch(batch);
                    batch = null;
                    throw new RangeError("Asset package derived catalog differs from the durable import plan");
                }
            }
            const receipt = await createAssetPackageImportReceipt(Object.freeze({ packagePlanId: context.plan.packagePlanId,
                packageHash: await sha256AssetBytes(packageBytes, context.digest),
                rightsEvidenceHash: await sha256AssetBytes(rightsBytes, context.digest),
                destinationGenerationBefore: expectedGeneration,
                destinationGenerationAfter: expectedGeneration + (entries.length > 0 ? 1 : 0),
                sourceCommitToken: sourceToken, catalogCommitToken: catalogToken,
                records: Object.freeze(context.plan.records.map(value => Object.freeze({
                    packageAssetId: value.packageAssetId, destinationAssetId: value.destinationAssetId,
                    action: value.action === "import" ? "imported" as const : "reused-identical" as const
                }))) }), context.digest);
            const receiptEntry = context.workspace.project.assets.find(value => value.kind === "axiom.asset-package-import-receipts");
            workspaceParticipant = await prepareWorkspaceAssetPackageImport(context.workspace, Object.freeze({
                expectedProjectRevision: context.workspace.project.revision,
                entries: Object.freeze(records.map(record => Object.freeze({ record,
                    sourceBytes: byId.get(record.assetId)!.bytes.slice(), mime: MIME[record.kind as keyof typeof MIME],
                    projectAssetId: context.generateProjectId() }))), receipt,
                receiptEntryId: receiptEntry?.id ?? context.generateProjectId(), commandId: context.generateProjectId(),
                rollbackCommandId: context.generateProjectId(), commitToken: catalogToken
            }));
            return workspaceParticipant;
        }, prepareSources: async (values: readonly AssetPackageImportSource[]) => {
            if (sources !== null)
                throw new Error("Asset package source preparation is duplicated");
            sources = Object.freeze(values.map(value => Object.freeze({ ...value, bytes: value.bytes.slice() })));
            return sourceParticipant;
        } });
}
