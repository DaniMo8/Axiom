import { publishAssetCatalogRecord, type AssetCatalog, type AssetCatalogRecord } from "../assets/asset-catalog.ts";
import { commitDataTableRow, type DataTable, type DataTableRow } from "../game-data/data-table.ts";
import { renameWorldEntity, type WorldSceneSession } from "../world/world-scene-session.ts";
import { canonicalizeProjectValue } from "./project-canonical.ts";
import { createProjectDomainMutationReceipt, type ProjectDomainMutationCommand, type ProjectDomainMutationReceipt } from "./project-domain-command.ts";
import type { ProjectSha256Adapter } from "./project-digest.ts";
import type { ProjectStableId } from "./project-domain-identity.ts";
const LIMITS = { maximumDepth: 32, maximumNodes: 300000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 } as const;
function exactPayload(command: ProjectDomainMutationCommand, operation: string, payload: unknown): void {
    if (command.operation !== operation || canonicalizeProjectValue(command.payload, LIMITS)
        !== canonicalizeProjectValue(payload, LIMITS))
        throw new Error("project domain mutation payload does not match command");
}
function oneAffected(command: ProjectDomainMutationCommand, kind: ProjectStableId["kind"], value: string): ProjectStableId {
    if (command.affectedIds.length !== 1 || command.affectedIds[0]!.kind !== kind || command.affectedIds[0]!.value !== value)
        throw new Error("project domain mutation target does not match command");
    return command.affectedIds[0]!;
}
/** AX-PRJ-182 */
export async function renameProjectSceneEntity(session: WorldSceneSession, command: ProjectDomainMutationCommand,
receiptId: ProjectStableId, entityId: string, name: string, adapter: ProjectSha256Adapter): Promise<ProjectDomainMutationReceipt> {
    if (command.domain !== "scene" || command.expectedRevision !== session.revision)
        throw new Error("Scene mutation command is stale or belongs to another domain");
    exactPayload(command, "scene.entity.rename", Object.freeze({ entityId, name }));
    const target = oneAffected(command, "entity", entityId), receipt
    = await createProjectDomainMutationReceipt(command, receiptId, command.expectedRevision + 1, Object.freeze([target]), Object.freeze([]), adapter);
    renameWorldEntity(session, command.expectedRevision, entityId, name);
    return receipt;
}
/** AX-PRJ-183 */
export async function publishProjectAssetCatalogRecord(catalog: AssetCatalog, command: ProjectDomainMutationCommand,
receiptId: ProjectStableId, record: AssetCatalogRecord, adapter: ProjectSha256Adapter): Promise<ProjectDomainMutationReceipt> {
    if (command.domain !== "asset" || command.expectedRevision !== catalog.generation)
        throw new Error("Asset mutation command is stale or belongs to another domain");
    exactPayload(command, "asset.catalog.publish", record);
    const target = oneAffected(command, "asset", record.assetId), receipt
    = await createProjectDomainMutationReceipt(command, receiptId, command.expectedRevision + 1, Object.freeze([target]), Object.freeze([]), adapter);
    publishAssetCatalogRecord(catalog, command.expectedRevision, record);
    return receipt;
}
/** AX-PRJ-184 */
export async function upsertProjectDataTableRow(table: DataTable, schemaId: string, command:
ProjectDomainMutationCommand, receiptId: ProjectStableId, row: DataTableRow, adapter: ProjectSha256Adapter): Promise<ProjectDomainMutationReceipt> {
    if (command.domain !== "data" || command.expectedRevision !== table.generation)
        throw new Error("Data mutation command is stale or belongs to another domain");
    exactPayload(command, "data.table.upsert", Object.freeze({ schemaId, row }));
    const target = oneAffected(command, "data-record", `${schemaId}.${row.id}`), receipt = await createProjectDomainMutationReceipt(command, receiptId, command.expectedRevision + 1, Object.freeze([target]), Object.freeze([]), adapter);
    commitDataTableRow(table, command.expectedRevision, row);
    return receipt;
}
