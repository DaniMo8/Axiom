import { sha256AssetBytes, type AssetSha256Adapter } from "./asset-source-store.ts";
export type AssetCatalogKind = "model" | "image" | "animation" | "material" | "audio" | "scene";
export interface AssetCatalogRecord {
    readonly assetId: string;
    readonly displayName: string;
    readonly kind: AssetCatalogKind;
    readonly sourceHash: string;
    readonly recipeHash: string;
    readonly artifactKey: string;
    readonly dependencyIds: readonly string[];
}
export interface AssetCatalogSnapshot {
    readonly generation: number;
    readonly records: readonly AssetCatalogRecord[];
}
export interface AssetCatalog {
    readonly entryCount: number;
    readonly edgeCount: number;
    readonly generation: number;
    readonly maximumEntries: number;
    readonly maximumEdges: number;
    readonly closed: boolean;
}
interface CatalogState {
    readonly maximumEntries: number;
    readonly maximumEdges: number;
    records: readonly AssetCatalogRecord[];
    index: ReadonlyMap<string, number>;
    edgeCount: number;
    generation: number;
    closed: boolean;
}
const catalogStates = new WeakMap<AssetCatalog, CatalogState>();
const HASH_PATTERN = /^[0-9a-f]{64}$/u;
const ID_PATTERN = /^[0-9a-f]{32}$/u;
const CONTROL_PATTERN = /[\u0000-\u001f\u007f-\u009f]/u;
const KINDS = new Set<AssetCatalogKind>(["model", "image", "animation", "material", "audio", "scene"]);
function decodeCanonicalHash(value: unknown, length: number): Uint8Array {
    const pattern = length === 64 ? HASH_PATTERN : ID_PATTERN;
    if (typeof value !== "string" || value.length !== length || !pattern.test(value)) {
        throw new RangeError("asset hexadecimal identity is invalid");
    }
    const bytes = new Uint8Array(length >>> 1);
    for (let index = 0; index < bytes.length; index += 1)
        bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
    return bytes;
}
function requireAssetCatalog(catalog: AssetCatalog): CatalogState {
    const state = catalogStates.get(catalog);
    if (state === undefined || !Object.isFrozen(catalog) || state.closed)
        throw new TypeError("asset catalog is closed or foreign");
    return state;
}
function copyCatalogRecord(input: AssetCatalogRecord): AssetCatalogRecord {
    if (input === null || typeof input !== "object" || Object.getPrototypeOf(input) !== Object.prototype || !Object.isFrozen(input)) {
        throw new TypeError("asset catalog record must be a frozen plain object");
    }
    const fields = ["assetId", "displayName", "kind", "sourceHash", "recipeHash", "artifactKey", "dependencyIds"] as const;
    for (const field of fields) {
        const descriptor = Object.getOwnPropertyDescriptor(input, field);
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError("asset catalog record fields must be data properties");
    }
    const assetId = input.assetId, displayName = input.displayName, kind = input.kind;
    const sourceHash = input.sourceHash, recipeHash = input.recipeHash, artifactKey = input.artifactKey;
    const dependencies = input.dependencyIds;
    decodeCanonicalHash(assetId, 32);
    decodeCanonicalHash(sourceHash, 64);
    decodeCanonicalHash(recipeHash, 64);
    decodeCanonicalHash(artifactKey, 64);
    if (typeof displayName !== "string" || displayName !== displayName.normalize("NFC") || displayName.trim() !== displayName
        || CONTROL_PATTERN.test(displayName))
        throw new RangeError("asset display name is invalid");
    const scalarLength = Array.from(displayName).length;
    if (scalarLength < 1 || scalarLength > 128 || !KINDS.has(kind))
        throw new RangeError("asset record metadata is invalid");
    if (!Array.isArray(dependencies) || !Object.isFrozen(dependencies) || dependencies.length > 256) {
        throw new RangeError("asset dependency identifiers are invalid");
    }
    const ownedDependencies: string[] = [];
    const unique = new Set<string>();
    for (let index = 0; index < dependencies.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(dependencies, String(index));
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError("asset dependency identifiers must be dense data properties");
        const dependency = descriptor.value as unknown;
        decodeCanonicalHash(dependency, 32);
        if (unique.has(dependency as string))
            throw new RangeError("asset dependency identifiers must be unique");
        unique.add(dependency as string);
        ownedDependencies.push(dependency as string);
    }
    return Object.freeze({ assetId, displayName, kind, sourceHash, recipeHash, artifactKey,
        dependencyIds: Object.freeze(ownedDependencies) });
}
function validateCatalogTopology(records: readonly AssetCatalogRecord[], maximumEdges: number): number {
    const index = new Map<string, number>();
    let edges = 0;
    for (let node = 0; node < records.length; node += 1) {
        const record = records[node]!;
        index.set(record.assetId, node);
        edges += record.dependencyIds.length;
        if (edges > maximumEdges)
            throw new RangeError("asset catalog edge capacity exceeded");
    }
    const colors = new Uint8Array(records.length), nodes = new Uint32Array(records.length), positions = new Uint16Array(records.length);
    for (let root = 0; root < records.length; root += 1) {
        if (colors[root] !== 0)
            continue;
        let depth = 0;
        nodes[0] = root;
        while (depth >= 0) {
            const node = nodes[depth]!, record = records[node]!;
            if (colors[node] === 0)
                colors[node] = 1;
            const position = positions[depth]!;
            if (position >= record.dependencyIds.length) {
                colors[node] = 2;
                positions[depth] = 0;
                depth -= 1;
                continue;
            }
            positions[depth] = position + 1;
            const dependencyId = record.dependencyIds[position]!;
            const dependency = index.get(dependencyId);
            if (dependency === undefined)
                throw new RangeError("asset catalog dependency is missing");
            if (dependency === node || colors[dependency] === 1)
                throw new RangeError("asset catalog dependency cycle detected");
            if (colors[dependency] === 0) {
                depth += 1;
                nodes[depth] = dependency;
                positions[depth] = 0;
            }
        }
    }
    return edges;
}
/** AX-ADB-011 */
export async function deriveAssetArtifactKey(sourceHash:
string, recipeHash: string, dependencyArtifactKeys: readonly string[], adapter: AssetSha256Adapter): Promise<string> {
    const source = decodeCanonicalHash(sourceHash, 64), recipe = decodeCanonicalHash(recipeHash, 64);
    if (!Array.isArray(dependencyArtifactKeys) || !Object.isFrozen(dependencyArtifactKeys)
        || dependencyArtifactKeys.length > 256)
        throw new RangeError("asset artifact dependencies are invalid");
    const dependencies: Uint8Array[] = [];
    for (let index = 0; index < dependencyArtifactKeys.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(dependencyArtifactKeys, String(index));
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError("asset artifact dependencies must be dense data properties");
        dependencies.push(decodeCanonicalHash(descriptor.value, 64));
    }
    const prefix = new TextEncoder().encode("AXIOM-ARTIFACT-v1");
    const canonical = new Uint8Array(prefix.length + 66 + dependencies.length * 32);
    canonical.set(prefix, 0);
    canonical.set(source, prefix.length);
    canonical.set(recipe, prefix.length + 32);
    canonical[prefix.length + 64] = dependencies.length >>> 8;
    canonical[prefix.length + 65] = dependencies.length & 255;
    let offset = prefix.length + 66;
    for (const dependency of dependencies) {
        canonical.set(dependency, offset);
        offset += 32;
    }
    return sha256AssetBytes(canonical, adapter);
}
/** AX-ADB-012 */
export function createAssetCatalog(maximumEntries: number, maximumEdges: number): AssetCatalog {
    if (!Number.isInteger(maximumEntries) || maximumEntries < 1 || maximumEntries > 4096
        || !Number.isSafeInteger(maximumEdges) || maximumEdges < 0 || maximumEdges > 65536) {
        throw new RangeError("asset catalog limits are invalid");
    }
    const state: CatalogState = { maximumEntries, maximumEdges, records: Object.freeze([]), index: new Map(),
        edgeCount: 0, generation: 0, closed: false };
    let facade: AssetCatalog;
    facade = Object.freeze(Object.defineProperties({}, {
        entryCount: { enumerable: true, get: () => state.closed ? 0 : state.records.length },
        edgeCount: { enumerable: true, get: () => state.closed ? 0 : state.edgeCount },
        generation: { enumerable: true, get: () => state.closed ? 0 : state.generation },
        maximumEntries: { enumerable: true, value: maximumEntries }, maximumEdges: { enumerable: true, value: maximumEdges },
        closed: { enumerable: true, get: () => state.closed },
    })) as AssetCatalog;
    catalogStates.set(facade, state);
    return facade;
}
/** AX-ADB-013 */
export function publishAssetCatalogRecord(catalog: AssetCatalog, expectedGeneration: number, input: AssetCatalogRecord): number {
    const state = requireAssetCatalog(catalog);
    if (!Number.isSafeInteger(expectedGeneration) || expectedGeneration !== state.generation
        || state.generation >= Number.MAX_SAFE_INTEGER)
        throw new RangeError("asset catalog generation is stale or exhausted");
    const record = copyCatalogRecord(input), existing = state.index.get(record.assetId);
    if (existing === undefined && state.records.length >= state.maximumEntries)
        throw new RangeError("asset catalog capacity exceeded");
    const candidate = state.records.slice();
    if (existing === undefined)
        candidate.push(record);
    else
        candidate[existing] = record;
    const edges = validateCatalogTopology(candidate, state.maximumEdges);
    const index = new Map<string, number>();
    for (let position = 0; position < candidate.length; position += 1)
        index.set(candidate[position]!.assetId, position);
    state.records = Object.freeze(candidate);
    state.index = index;
    state.edgeCount = edges;
    state.generation += 1;
    return state.generation;
}
/** AX-ADB-090 */
export function publishAssetCatalogBatch(catalog: AssetCatalog, expectedGeneration: number, inputs: readonly AssetCatalogRecord[]): number {
    const state = requireAssetCatalog(catalog);
    if (!Number.isSafeInteger(expectedGeneration) || expectedGeneration !== state.generation
        || state.generation >= Number.MAX_SAFE_INTEGER)
        throw new RangeError("asset catalog generation is stale or exhausted");
    if (!Array.isArray(inputs) || !Object.isFrozen(inputs) || inputs.length < 1 || inputs.length > 256)
        throw new RangeError("asset catalog batch is invalid");
    const candidate = state.records.slice(), positions = new Map(state.index), batchIds = new Set<string>();
    for (let inputIndex = 0; inputIndex < inputs.length; inputIndex += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(inputs, String(inputIndex));
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError("asset catalog batch must contain dense data properties");
        const record = copyCatalogRecord(descriptor.value as AssetCatalogRecord);
        if (batchIds.has(record.assetId) || positions.has(record.assetId))
            throw new RangeError("asset catalog batch identities must be new and unique");
        if (candidate.length >= state.maximumEntries)
            throw new RangeError("asset catalog capacity exceeded");
        for (const dependencyId of record.dependencyIds) {
            if (!positions.has(dependencyId))
                throw new RangeError("asset catalog batch must be dependency-first");
        }
        positions.set(record.assetId, candidate.length);
        batchIds.add(record.assetId);
        candidate.push(record);
    }
    const edges = validateCatalogTopology(candidate, state.maximumEdges), index = new Map<string, number>();
    for (let position = 0; position < candidate.length; position += 1)
        index.set(candidate[position]!.assetId, position);
    state.records = Object.freeze(candidate);
    state.index = index;
    state.edgeCount = edges;
    state.generation += 1;
    return state.generation;
}
/** AX-ADB-014 */
export function readAssetCatalogSnapshot(catalog: AssetCatalog): AssetCatalogSnapshot {
    const state = requireAssetCatalog(catalog);
    const records = state.records.map((record) => copyCatalogRecord(record));
    return Object.freeze({ generation: state.generation, records: Object.freeze(records) });
}
/** AX-ADB-053 */
export function removeAssetCatalogRecord(catalog: AssetCatalog, expectedGeneration: number, assetId: string): number {
    const state = requireAssetCatalog(catalog);
    if (!Number.isSafeInteger(expectedGeneration) || expectedGeneration !== state.generation || !ID_PATTERN.test(assetId)
        || !state.index.has(assetId) || state.records.some(value => value.dependencyIds.includes(assetId)))
        throw new RangeError("asset catalog removal is stale, missing or referenced");
    const candidate = state.records
        .filter(value => value.assetId !== assetId), edges = validateCatalogTopology(candidate, state.maximumEdges), index = new Map<string, number>();
    candidate.forEach((value, position) => index.set(value.assetId, position));
    state.records = Object.freeze(candidate);
    state.index = index;
    state.edgeCount = edges;
    state.generation += 1;
    return state.generation;
}
/** AX-ADB-015 */
export function destroyAssetCatalog(catalog: AssetCatalog): void {
    const state = catalogStates.get(catalog);
    if (state === undefined || !Object.isFrozen(catalog))
        throw new TypeError("asset catalog is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.records = Object.freeze([]);
    state.index = new Map();
    state.edgeCount = 0;
    state.generation = 0;
}
