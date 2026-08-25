import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
import { projectStableIdKey, validateProjectStableId, type ProjectStableId } from "./project-domain-identity.ts";
export type ProjectCommandDomain = "game" | "scene" | "asset" | "data";
export interface ProjectDomainQuerySnapshot {
    readonly format: "AXDOMAINQUERY1";
    readonly domain: ProjectCommandDomain;
    readonly revision: number;
    readonly normalizedQuery: unknown;
    readonly resultIds: readonly ProjectStableId[];
    readonly queryDigest: string;
    readonly snapshotDigest: string;
}
export interface ProjectDomainMutationCommand {
    readonly format: "AXDOMAINCOMMAND1";
    readonly domain: ProjectCommandDomain;
    readonly commandId: ProjectStableId;
    readonly expectedRevision: number;
    readonly operation: string;
    readonly affectedIds: readonly ProjectStableId[];
    readonly payload: unknown;
    readonly commandDigest: string;
}
export interface ProjectDomainMutationReceipt {
    readonly format: "AXDOMAINRECEIPT1";
    readonly domain: ProjectCommandDomain;
    readonly commandId: ProjectStableId;
    readonly receiptId: ProjectStableId;
    readonly expectedRevision: number;
    readonly resultingRevision: number;
    readonly changedIds: readonly ProjectStableId[];
    readonly unchangedIds: readonly ProjectStableId[];
    readonly commandDigest: string;
    readonly receiptDigest: string;
}
const LIMITS = { maximumDepth: 32, maximumNodes: 300000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 } as const;
const OPERATION = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
function integer(value: number, label: string): number {
    if (!Number.isSafeInteger(value) || value < 0)
        throw new RangeError(`${label} is invalid`);
    return value;
}
function owns(domain: ProjectCommandDomain, id: ProjectStableId): boolean {
    return domain === "game" ? id.kind === "game-document"
        : domain === "scene" ? id.kind === "scene" || id.kind === "entity" || id.kind === "component"
            : domain === "asset" ? id.kind === "asset" : id.kind === "data-schema" || id.kind === "data-record";
}
function ids(domain: ProjectCommandDomain, values: readonly ProjectStableId[], label: string): readonly ProjectStableId[] {
    if (!Object.isFrozen(values) || values.length > 300000)
        throw new RangeError(`${label} are invalid`);
    const owned = values.map(validateProjectStableId).sort((a, b) => projectStableIdKey(a).localeCompare(projectStableIdKey(b)));
    if (owned.some((id, index) => !owns(domain, id) || index > 0
        && projectStableIdKey(id) === projectStableIdKey(owned[index - 1]!)))
        throw new RangeError(`${label} cross domains or duplicate identity`);
    return Object.freeze(owned);
}
function value(input: unknown): unknown {
    return decodeCanonicalProjectValue(new TextEncoder().encode(canonicalizeProjectValue(input, LIMITS)), LIMITS);
}
async function digest(input: unknown, adapter: ProjectSha256Adapter): Promise<string> {
    if (typeof adapter !== "function")
        throw new TypeError("project domain digest adapter is invalid");
    return sha256ProjectBytes(new TextEncoder().encode(canonicalizeProjectValue(input, LIMITS)), adapter);
}
/** AX-PRJ-175 */
export async function createProjectDomainQuerySnapshot(domain: ProjectCommandDomain, revision:
number, normalizedQuery: unknown, resultIds: readonly ProjectStableId[], adapter: ProjectSha256Adapter): Promise<ProjectDomainQuerySnapshot> {
    if (!["game", "scene", "asset", "data"].includes(domain))
        throw new RangeError("project query domain is invalid");
    const ownedRevision = integer(revision, "project query revision"),
    query = value(normalizedQuery), ownedIds = ids(domain, resultIds, "project query result IDs"), queryDigest = await digest({ domain, revision:
    ownedRevision, normalizedQuery: query }, adapter), body = Object.freeze({ format: "AXDOMAINQUERY1" as const, domain, revision: ownedRevision,
        normalizedQuery: query, resultIds: ownedIds, queryDigest }), snapshotDigest = await digest(body, adapter);
    return Object.freeze({ ...body, snapshotDigest });
}
/** AX-PRJ-176 */
export async function createProjectDomainMutationCommand(domain: ProjectCommandDomain, commandId: ProjectStableId, expectedRevision: number,
operation: string, affectedIds: readonly ProjectStableId[], payload: unknown, adapter: ProjectSha256Adapter): Promise<ProjectDomainMutationCommand> {
    if (!["game", "scene", "asset", "data"].includes(domain) || typeof operation !== "string" || !OPERATION.test(operation))
        throw new RangeError("project domain command identity is invalid");
    const ownedCommandId = validateProjectStableId(commandId);
    if (ownedCommandId.kind !== "receipt")
        throw new RangeError("project domain command ID must use receipt identity");
    const body = Object.freeze({ format: "AXDOMAINCOMMAND1" as const, domain, commandId: ownedCommandId,
        expectedRevision: integer(expectedRevision, "project command revision"), operation,
        affectedIds: ids(domain, affectedIds, "project command affected IDs"), payload: value(payload) });
    return Object.freeze({ ...body, commandDigest: await digest(body, adapter) });
}
/** AX-PRJ-177 */
export async function createProjectDomainMutationReceipt(command:
ProjectDomainMutationCommand, receiptId: ProjectStableId, resultingRevision: number, changedIds:
readonly ProjectStableId[], unchangedIds: readonly ProjectStableId[], adapter: ProjectSha256Adapter): Promise<ProjectDomainMutationReceipt> {
    if (!Object.isFrozen(command) || command.format !== "AXDOMAINCOMMAND1"
        || await digest({ format: command.format, domain: command.domain, commandId: command.commandId,
            expectedRevision: command.expectedRevision, operation: command.operation, affectedIds: command.affectedIds,
            payload: command.payload }, adapter) !== command.commandDigest)
        throw new Error("project domain command evidence is invalid");
    const ownedReceiptId = validateProjectStableId(receiptId), revision = integer(resultingRevision, "project receipt revision"), changed
    = ids(command.domain, changedIds, "project receipt changed IDs"), unchanged = ids(command.domain, unchangedIds, "project receipt unchanged IDs");
    if (ownedReceiptId.kind !== "receipt" || ownedReceiptId.value === command.commandId.value
        || revision !== command.expectedRevision + (changed.length === 0 ? 0 : 1))
        throw new RangeError("project domain receipt identity or revision is invalid");
    const partition = [...changed, ...unchanged].map(projectStableIdKey).sort(), affected = command.affectedIds.map(projectStableIdKey).sort();
    if (partition.length !== affected.length || new Set(partition).size !== partition.length
        || partition.some((key, index) => key !== affected[index]))
        throw new Error("project receipt does not partition affected IDs");
    const body = Object.freeze({ format: "AXDOMAINRECEIPT1" as const, domain: command.domain,
        commandId: command.commandId, receiptId: ownedReceiptId, expectedRevision: command.expectedRevision,
        resultingRevision: revision, changedIds: changed, unchangedIds: unchanged, commandDigest: command.commandDigest });
    return Object.freeze({ ...body, receiptDigest: await digest(body, adapter) });
}
