import { readAssetCatalogSnapshot, type AssetCatalog, type AssetCatalogKind } from "../assets/asset-catalog.ts";
import { readDataTableWindow, type DataTable } from "../game-data/data-table.ts";
import { queryWorldHierarchyWindow, type WorldHierarchyQuery } from "../world/world-authoring-query.ts";
import type { WorldSceneDocument } from "../world/world-scene-document.ts";
import { createProjectDomainQuerySnapshot, type ProjectDomainQuerySnapshot } from "./project-domain-command.ts";
import type { ProjectSha256Adapter } from "./project-digest.ts";
import type { ProjectEnvelopeV1 } from "./project-envelope.ts";
const DATA_ID = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
export interface ProjectGameDocumentQuery {
    readonly kind: string | null;
}
export interface ProjectAssetQuery {
    readonly text: string;
    readonly kind: AssetCatalogKind | null;
}
/** AX-PRJ-178 */
export async function queryProjectGameDocuments(project:
ProjectEnvelopeV1, query: ProjectGameDocumentQuery, adapter: ProjectSha256Adapter): Promise<ProjectDomainQuerySnapshot> {
    if (!Object.isFrozen(project) || !Object.isFrozen(query) || query.kind !== null
        && (typeof query.kind !== "string" || query.kind.length < 1 || query.kind.length > 128))
        throw new TypeError("project Game document query is invalid");
    const matches = project.gameplay.filter(entry => query.kind === null || entry.kind === query.kind)
        .map(entry => Object.freeze({ kind: "game-document" as const, value: entry.id }));
    return createProjectDomainQuerySnapshot("game", project.revision, query, Object.freeze(matches), adapter);
}
/** AX-PRJ-179 */
export async function queryProjectSceneHierarchy(document:
WorldSceneDocument, query: WorldHierarchyQuery, adapter: ProjectSha256Adapter): Promise<ProjectDomainQuerySnapshot> {
    const window = queryWorldHierarchyWindow(document, query), ids = Object.freeze(window.rows.map(row => Object.freeze({
        kind: "entity" as const, value: row.entityId
    })));
    return createProjectDomainQuerySnapshot("scene", document.revision, Object.freeze({ query, total: window.total, rowStart: window.rowStart }), ids, adapter);
}
/** AX-PRJ-180 */
export async function queryProjectAssets(catalog: AssetCatalog, query: ProjectAssetQuery, adapter: ProjectSha256Adapter): Promise<ProjectDomainQuerySnapshot> {
    if (!Object.isFrozen(query) || typeof query.text !== "string" || query.text.length > 256
        || query.kind !== null && !["model", "image", "animation", "material", "audio", "scene"].includes(query.kind))
        throw new TypeError("project Asset query is invalid");
    const snapshot = readAssetCatalogSnapshot(catalog), needle = query.text.trim().toLocaleLowerCase(), ids = Object.freeze(snapshot.records
        .filter(record => (query.kind === null || record.kind === query.kind)
        && (needle.length === 0 || record.displayName.toLocaleLowerCase().includes(needle) || record.assetId.includes(needle)))
        .map(record => Object.freeze({ kind: "asset" as const, value: record.assetId })));
    return createProjectDomainQuerySnapshot("asset", snapshot.generation, query, ids, adapter);
}
/** AX-PRJ-181 */
export async function queryProjectDataTable(table:
DataTable, schemaId: string, offset: number, limit: number, adapter: ProjectSha256Adapter): Promise<ProjectDomainQuerySnapshot> {
    if (typeof schemaId !== "string" || !DATA_ID.test(schemaId) || schemaId.length > 128)
        throw new RangeError("project Data schema ID is invalid");
    const rows = readDataTableWindow(table, offset, limit), ids = Object.freeze(rows.map(row => Object.freeze({
        kind: "data-record" as const, value: `${schemaId}.${row.id}`
    })));
    return createProjectDomainQuerySnapshot("data", table.generation, Object.freeze({ schemaId, offset, limit, total: table.rowCount }), ids, adapter);
}
