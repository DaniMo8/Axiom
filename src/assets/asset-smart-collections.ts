export type AssetSmartCollectionScope = "all" | "favorites" | "modified" | "attention" | "trash" | "imported" | "recent" | "unused";
export interface AssetSmartCollectionQuery {
    readonly search: string;
    readonly builtInScope: AssetSmartCollectionScope;
    readonly folderScope: string | null;
    readonly type: string | null;
    readonly sourceStatus: string | null;
    readonly includeTrash: boolean;
}
export interface AssetSmartCollection {
    readonly collectionId: string;
    readonly name: string;
    readonly query: AssetSmartCollectionQuery;
}
export interface AssetSmartCollectionSnapshot {
    readonly revision: number;
    readonly collections: readonly AssetSmartCollection[];
}
export interface AssetSmartCollectionAuthority {
    readonly revision: number;
    readonly count: number;
    readonly closed: boolean;
}
export interface AssetSmartCollectionReceipt {
    readonly operation: number;
    readonly action: "create" | "rename" | "replace-query" | "duplicate" | "delete";
    readonly collectionId: string;
    readonly revision: number;
    readonly collection: AssetSmartCollection | null;
}
export interface AssetSmartCollectionRecord {
    readonly assetId: string;
    readonly name: string;
    readonly kind: string;
    readonly folder: string | null;
    readonly tags: readonly string[];
    readonly sourceName: string | null;
    readonly sourceStatus: "clean" | "modified" | "conflict";
    readonly favorite: boolean;
    readonly trashed: boolean;
    readonly importedOrder: number;
    readonly usedByCount: number;
    readonly searchText: string;
}
export interface AssetSmartCollectionResult {
    readonly collectionId: string;
    readonly queryDigest: string;
    readonly catalogGeneration: number;
    readonly totalCount: number;
    readonly assetIds: readonly string[];
}
interface State {
    revision: number;
    operation: number;
    closed: boolean;
    readonly maximum: number;
    collections: readonly AssetSmartCollection[];
}
const states = new WeakMap<AssetSmartCollectionAuthority, State>();
const ID = /^[0-9a-f]{32}$/u, TOKEN = /^[a-z0-9][a-z0-9._-]{0,63}$/u;
const SCOPES = new Set<AssetSmartCollectionScope>(["all", "favorites", "modified", "attention", "trash", "imported", "recent", "unused"]);
function exact(value: unknown, keys: readonly string[], label: string): void {
    if (value === null || typeof value !== "object" || Array.isArray(value) || !Object.isFrozen(value))
        throw new TypeError(`${label} must be a frozen object`);
    const actual = Object.keys(value).sort(), expected = [...keys].sort();
    if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index]))
        throw new RangeError(`${label} fields are not canonical`);
    for (const key of actual) {
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError(`${label} accessors are forbidden`);
    }
}
function text(value: unknown, label: string, maximum: number): string {
    if (typeof value !== "string" || value.trim() !== value || value.length < 1 || value.length > maximum)
        throw new TypeError(`${label} is invalid`);
    return value;
}
function optionalToken(value: unknown, label: string): string | null {
    if (value === null)
        return null;
    const result = text(value, label, 64).toLocaleLowerCase();
    if (!TOKEN.test(result))
        throw new RangeError(`${label} is invalid`);
    return result;
}
function normalizeFolder(value: unknown): string | null {
    if (value === null)
        return null;
    const result = text(value, "folder scope", 255).replaceAll("\\", "/");
    const parts = result.split("/");
    if (parts.some(part => part.length < 1 || part === "." || part === ".."))
        throw new RangeError("folder scope is invalid");
    return parts.join("/");
}
function ownQuery(value: unknown): AssetSmartCollectionQuery {
    exact(value, ["search", "builtInScope", "folderScope", "type", "sourceStatus", "includeTrash"], "smart collection query");
    const source = value as Record<string, unknown>;
    if (typeof source["search"] !== "string" || source["search"].trim() !== source["search"] || source["search"].length > 128
        || typeof source["builtInScope"] !== "string" || !SCOPES.has(source["builtInScope"] as AssetSmartCollectionScope)
        || typeof source["includeTrash"] !== "boolean")
        throw new RangeError("smart collection query is invalid");
    return Object.freeze({ search: source["search"].toLocaleLowerCase(), builtInScope: source["builtInScope"] as AssetSmartCollectionScope,
        folderScope: normalizeFolder(source["folderScope"]), type: optionalToken(source["type"], "asset type"),
        sourceStatus: optionalToken(source["sourceStatus"], "source status"), includeTrash: source["includeTrash"] });
}
function ownCollection(value: unknown): AssetSmartCollection {
    exact(value, ["collectionId", "name", "query"], "smart collection");
    const source = value as Record<string, unknown>, collectionId = text(source["collectionId"], "collection ID", 32);
    if (!ID.test(collectionId))
        throw new RangeError("collection ID is invalid");
    return Object.freeze({ collectionId, name: text(source["name"], "collection name", 80), query: ownQuery(source["query"]) });
}
function requireState(authority: AssetSmartCollectionAuthority): State {
    const state = states.get(authority);
    if (state === undefined || !Object.isFrozen(authority) || state.closed)
        throw new TypeError("smart collection authority is closed or foreign");
    return state;
}
function digestQuery(query: AssetSmartCollectionQuery): string {
    const source = JSON.stringify(query);
    let hash = 14695981039346656037n;
    for (let index = 0; index < source.length; index++) {
        hash ^= BigInt(source.charCodeAt(index));
        hash = BigInt.asUintN(64, hash * 1099511628211n);
    }
    return hash.toString(16).padStart(16, "0");
}
/** AX-AST-109 */
export function createAssetSmartCollectionAuthority(maximum = 256): AssetSmartCollectionAuthority {
    if (!Number.isSafeInteger(maximum) || maximum < 1 || maximum > 4096)
        throw new RangeError("smart collection capacity is invalid");
    const state: State = { revision: 0, operation: 0, closed: false, maximum, collections: Object.freeze([]) };
    const authority = Object.freeze(Object.defineProperties({}, {
        revision: { enumerable: true, get: () => state.closed ? 0 : state.revision },
        count: { enumerable: true, get: () => state.closed ? 0 : state.collections.length },
        closed: { enumerable: true, get: () => state.closed }
    })) as AssetSmartCollectionAuthority;
    states.set(authority, state);
    return authority;
}
/** AX-AST-110 */
export function requestAssetSmartCollectionCommand(authority:
AssetSmartCollectionAuthority, request: Readonly<Record<string, unknown>>): AssetSmartCollectionReceipt {
    const state = requireState(authority);
    if (request === null || typeof request !== "object" || !Object.isFrozen(request) || typeof request["action"] !== "string")
        throw new TypeError("smart collection command is invalid");
    const action = request["action"], prior = state.collections;
    let next: readonly AssetSmartCollection[], collection: AssetSmartCollection | null = null, collectionId: string;
    if (action === "create") {
        exact(request, ["action", "collection"], "create smart collection command");
        collection = ownCollection(request["collection"]);
        if (prior.length >= state.maximum || prior.some(value => value.collectionId === collection!.collectionId
            || value.name.toLocaleLowerCase() === collection!.name.toLocaleLowerCase()))
            throw new RangeError("smart collection identity already exists or capacity is full");
        collectionId = collection.collectionId;
        next = [...prior, collection];
    }
    else if (action === "rename") {
        exact(request, ["action", "collectionId", "name"], "rename smart collection command");
        collectionId = text(request["collectionId"], "collection ID", 32);
        const name = text(request["name"], "collection name", 80);
        const current = prior.find(value => value.collectionId === collectionId);
        if (current === undefined || prior.some(value => value.collectionId !== collectionId
            && value.name.toLocaleLowerCase() === name.toLocaleLowerCase()))
            throw new RangeError("smart collection rename is invalid");
        collection = Object.freeze({ ...current, name });
        next = prior.map(value => value.collectionId === collectionId ? collection! : value);
    }
    else if (action === "replace-query") {
        exact(request, ["action", "collectionId", "query"], "replace smart collection query command");
        collectionId = text(request["collectionId"], "collection ID", 32);
        const query = ownQuery(request["query"]);
        const current = prior.find(value => value.collectionId === collectionId);
        if (current === undefined)
            throw new RangeError("smart collection does not exist");
        collection = Object.freeze({ ...current, query });
        next = prior.map(value => value.collectionId === collectionId ? collection! : value);
    }
    else if (action === "duplicate") {
        exact(request, ["action", "collectionId", "newCollectionId", "name"], "duplicate smart collection command");
        collectionId = text(request["newCollectionId"], "new collection ID", 32);
        const sourceId = text(request["collectionId"],
        "collection ID", 32), name = text(request["name"], "collection name", 80), current = prior.find(value => value.collectionId === sourceId);
        if (!ID.test(collectionId) || current === undefined || prior.length >= state.maximum || prior.some(value => value.collectionId === collectionId
            || value.name.toLocaleLowerCase() === name.toLocaleLowerCase()))
            throw new RangeError("smart collection duplicate is invalid");
        collection = Object.freeze({ collectionId, name, query: current.query });
        next = [...prior, collection];
    }
    else if (action === "delete") {
        exact(request, ["action", "collectionId"], "delete smart collection command");
        collectionId = text(request["collectionId"], "collection ID", 32);
        if (!prior.some(value => value.collectionId === collectionId))
            throw new RangeError("smart collection does not exist");
        next = prior.filter(value => value.collectionId !== collectionId);
    }
    else
        throw new RangeError("smart collection action is unsupported");
    state.collections = Object.freeze([...next].sort((left, right) => left.name.localeCompare(right.name, "en")
        || left.collectionId.localeCompare(right.collectionId, "en")));
    state.revision++;
    return Object.freeze({ operation: ++state.operation, action: action as AssetSmartCollectionReceipt["action"],
        collectionId, revision: state.revision, collection });
}
/** AX-AST-111 */
export function copyAssetSmartCollectionSnapshot(authority: AssetSmartCollectionAuthority): AssetSmartCollectionSnapshot {
    const state = requireState(authority);
    return Object.freeze({ revision: state.revision, collections: Object.freeze(state.collections.map(value => Object.freeze({
            collectionId: value.collectionId, name: value.name, query: Object.freeze({ ...value.query })
        }))) });
}
/** AX-AST-112 */
export function resolveAssetSmartCollection(collection:
AssetSmartCollection, records: readonly AssetSmartCollectionRecord[], catalogGeneration: number): AssetSmartCollectionResult {
    const owned = ownCollection(collection);
    if (!Array.isArray(records) || !Object.isFrozen(records) || records.length > 1000000
        || !Number.isSafeInteger(catalogGeneration) || catalogGeneration < 0)
        throw new RangeError("smart collection resolution inputs are invalid");
    const terms = owned.query.search.split(/\s+/u).filter(Boolean), ids: string[] = [];
    let newestImport = 0;
    for (const record of records) {
        exact(record, ["assetId", "name", "kind", "folder", "tags", "sourceName", "sourceStatus", "favorite",
            "trashed", "importedOrder", "usedByCount", "searchText"], "smart collection record");
        if (!ID.test(text(record.assetId, "asset ID", 32)) || !Array.isArray(record.tags) || !Object.isFrozen(record.tags)
            || typeof record.favorite !== "boolean" || typeof record.trashed !== "boolean" || !Number.isSafeInteger(record.importedOrder)
            || record.importedOrder < 0 || !Number.isSafeInteger(record.usedByCount) || record.usedByCount < 0
            || typeof record.folder !== "string" && record.folder !== null
            || typeof record.sourceName !== "string" && record.sourceName !== null
            || record.tags.length > 64 || record.tags.some((value: unknown) => typeof value !== "string"
            || value.trim() !== value || value.length > 64)
            || typeof record.searchText !== "string" || record.searchText.trim() !== record.searchText
            || record.searchText.length > 4096)
            throw new RangeError("smart collection record is invalid");
        text(record.name, "asset name", 256);
        optionalToken(record.kind, "asset kind");
        if (!["clean", "modified", "conflict"].includes(record.sourceStatus))
            throw new RangeError("smart collection source status is invalid");
        newestImport = Math.max(newestImport, record.importedOrder);
    }
    const recentFloor = Math.max(0, newestImport - 49);
    for (const record of records) {
        const query = owned.query, status = text(record.sourceStatus, "source status", 16);
        if (record.trashed !== (query.includeTrash || query.builtInScope === "trash"))
            continue;
        if (query.builtInScope === "favorites" && !record.favorite || query.builtInScope === "modified" && status !== "modified"
            || query.builtInScope === "attention" && status !== "conflict" || query.builtInScope === "unused" && record.usedByCount !== 0
            || query.builtInScope === "recent" && record.importedOrder < recentFloor)
            continue;
        if (query.folderScope !== null && record.folder !== query.folderScope && !record.folder?.startsWith(`${query.folderScope}/`))
            continue;
        if (query.type !== null && record.kind !== query.type || query.sourceStatus !== null && status !== query.sourceStatus)
            continue;
        const haystack = (`${record.name} ${record.assetId} ${record.folder ?? ""} ${record.sourceName ?? ""} `
            + `${record.tags.join(" ")} ${status} ${record.searchText}`).toLocaleLowerCase();
        if (terms.every(term => haystack.includes(term)))
            ids.push(record.assetId);
    }
    ids.sort();
    return Object.freeze({ collectionId: owned.collectionId, queryDigest: digestQuery(owned.query), catalogGeneration,
        totalCount: ids.length, assetIds: Object.freeze(ids) });
}
/** AX-AST-113 */
export function encodeAssetSmartCollections(snapshot: AssetSmartCollectionSnapshot): Uint8Array {
    exact(snapshot, ["revision", "collections"], "smart collection snapshot");
    if (!Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0 || !Array.isArray(snapshot.collections)
        || !Object.isFrozen(snapshot.collections) || snapshot.collections.length > 4096)
        throw new RangeError("smart collection snapshot is invalid");
    const collections = snapshot.collections.map(ownCollection);
    if (new Set(collections.map(value => value.collectionId)).size !== collections.length)
        throw new RangeError("smart collection IDs are duplicate");
    return new TextEncoder().encode(`${JSON.stringify({ format: "AXSMARTCOL1", revision: snapshot.revision, collections })}\n`);
}
/** AX-AST-114 */
export function decodeAssetSmartCollections(bytes: Uint8Array): AssetSmartCollectionSnapshot {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 1 || bytes.byteLength > 1048576)
        throw new RangeError("smart collection bytes are invalid");
    const raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (raw === null || typeof raw !== "object" || Array.isArray(raw) || raw.format !== "AXSMARTCOL1"
        || !Number.isSafeInteger(raw.revision) || raw.revision < 0 || !Array.isArray(raw.collections))
        throw new RangeError("smart collection document is invalid");
    const collections = raw.collections.map((value: unknown) => {
        if (value === null || typeof value !== "object" || Array.isArray(value))
            throw new RangeError("smart collection document is invalid");
        const record = value as Record<string, unknown>, queryValue = record["query"];
        if (queryValue === null || typeof queryValue !== "object" || Array.isArray(queryValue))
            throw new RangeError("smart collection document is invalid");
        const query = Object.freeze({ ...(queryValue as Record<string, unknown>) });
        return ownCollection(Object.freeze({ ...record, query }));
    });
    return Object.freeze({ revision: raw.revision, collections: Object.freeze(collections.sort((left: AssetSmartCollection,
    right: AssetSmartCollection) => left.name.localeCompare(right.name, "en") || left.collectionId.localeCompare(right.collectionId, "en"))) });
}
/** AX-AST-115 */
export function replaceAssetSmartCollections(authority: AssetSmartCollectionAuthority, snapshot: AssetSmartCollectionSnapshot): void {
    const state = requireState(authority), owned = decodeAssetSmartCollections(encodeAssetSmartCollections(snapshot));
    if (owned.collections.length > state.maximum)
        throw new RangeError("smart collection replacement exceeds capacity");
    state.collections = owned.collections;
    state.revision = owned.revision;
    state.operation = 0;
}
/** AX-AST-116 */
export function destroyAssetSmartCollectionAuthority(authority: AssetSmartCollectionAuthority): void {
    const state = states.get(authority);
    if (state === undefined || !Object.isFrozen(authority))
        throw new TypeError("smart collection authority is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.revision = 0;
    state.operation = 0;
    state.collections = Object.freeze([]);
}
