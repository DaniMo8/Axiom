export type AssetPlatformTier = "safe" | "balanced" | "showcase";
export type AssetCompressionRecipe = "none" | "rle";
export interface AssetVariantRecipe {
    readonly platform: AssetPlatformTier;
    readonly compression: AssetCompressionRecipe;
    readonly textureScale: number;
    readonly geometryScale: number;
}
export interface AssetDerivedCache {
    readonly entryCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface AssetDerivedCacheReceipt {
    readonly key: string;
    readonly sourceHash: string;
    readonly recipe: AssetVariantRecipe;
    readonly sourceBytes: number;
    readonly artifactBytes: number;
}
interface RecordState extends AssetDerivedCacheReceipt {
    bytes: Uint8Array;
}
interface State {
    records: Map<string, RecordState>;
    budget: number;
    bytes: number;
    closed: boolean;
}
const states = new WeakMap<AssetDerivedCache, State>(), HASH = /^[0-9a-f]{64}$/u;
function requireCache(owner: AssetDerivedCache): State {
    const value = states.get(owner);
    if (value === undefined || value.closed)
        throw new TypeError("derived cache is closed or foreign");
    return value;
}
/** AX-ADB-081 */
export function compileAssetVariantRecipe(platform: AssetPlatformTier, compression: AssetCompressionRecipe): AssetVariantRecipe {
    if (!["safe", "balanced", "showcase"].includes(platform) || !["none", "rle"].includes(compression))
        throw new RangeError("asset variant recipe is invalid");
    const scale = platform === "safe" ? .5 : platform === "balanced" ? .75 : 1;
    return Object.freeze({ platform, compression, textureScale: scale, geometryScale: scale });
}
/** AX-ADB-082 */
export function deriveAssetVariant(source: Uint8Array, recipe: AssetVariantRecipe): Uint8Array {
    compileAssetVariantRecipe(recipe.platform, recipe.compression);
    if (!(source instanceof Uint8Array) || source.length < 1 || source.length > 268435456)
        throw new RangeError("asset variant source is invalid");
    if (recipe.compression === "none")
        return source.slice();
    const output = new Uint8Array(source.length * 2);
    let write = 0;
    for (let read = 0; read < source.length;) {
        const byte = source[read]!, start = read++;
        while (read < source.length && source[read] === byte && read - start < 255)
            read += 1;
        output[write++] = read - start;
        output[write++] = byte;
    }
    return output.slice(0, write);
}
/** AX-ADB-083 */
export function createAssetDerivedCache(byteBudget: number): AssetDerivedCache {
    if (!Number.isSafeInteger(byteBudget) || byteBudget < 1 || byteBudget > 1073741824)
        throw new RangeError("derived cache budget is invalid");
    const value: State = { records: new Map(), budget: byteBudget, bytes: 0, closed: false };
    const owner = Object.freeze(Object.defineProperties({}, { entryCount: { enumerable: true, get: () => value.closed ? 0 : value.records.size },
        byteLength: { enumerable: true, get: () => value.closed ? 0 : value.bytes },
        closed: { enumerable: true, get: () => value.closed } })) as AssetDerivedCache;
    states.set(owner, value);
    return owner;
}
/** AX-ADB-084 */
export function putAssetDerivedCache(owner: AssetDerivedCache, sourceHash: string, recipe: AssetVariantRecipe, source: Uint8Array): AssetDerivedCacheReceipt {
    const value = requireCache(owner);
    if (!HASH.test(sourceHash))
        throw new RangeError("derived source hash is invalid");
    const compiled = compileAssetVariantRecipe(recipe.platform, recipe.compression), artifact = deriveAssetVariant(source, compiled), key = `${sourceHash}:${compiled.platform}:${compiled.compression}`, prior = value.records.get(key), nextBytes = value.bytes - (prior?.bytes.length ?? 0) + artifact.length;
    if (nextBytes > value.budget)
        throw new RangeError("derived cache budget exceeded");
    const receipt = Object.freeze({ key, sourceHash, recipe: compiled, sourceBytes: source.length, artifactBytes: artifact.length });
    value.records.set(key, { ...receipt, bytes: artifact });
    value.bytes = nextBytes;
    return receipt;
}
/** AX-ADB-085 */
export function copyAssetDerivedCacheEntry(owner: AssetDerivedCache, key: string): Uint8Array | null {
    const value = requireCache(owner);
    if (typeof key !== "string" || key.length > 128)
        throw new RangeError("cache key is invalid");
    return value.records.get(key)?.bytes.slice() ?? null;
}
/** AX-ADB-086 */
export function copyAssetDerivedCacheReceipts(owner: AssetDerivedCache): readonly AssetDerivedCacheReceipt[] {
    return Object.freeze([...requireCache(owner).records.values()].sort((a, b) => a.key.localeCompare(b.key)).map(item => Object.freeze({
        key: item.key, sourceHash: item.sourceHash, recipe: item.recipe, sourceBytes: item.sourceBytes, artifactBytes: item.artifactBytes
    })));
}
/** AX-ADB-087 */
export function encodeAssetDerivedCache(owner: AssetDerivedCache): Uint8Array {
    const value = requireCache(owner), records = [...value.records.values()]
        .sort((a, b) => a.key.localeCompare(b.key)).map(item => ({ key: item.key, sourceHash: item.sourceHash, recipe: item.recipe,
        sourceBytes: item.sourceBytes, bytes: Array.from(item.bytes) }));
    return new TextEncoder().encode(JSON.stringify({ format: "AXDDC1", records }));
}
/** AX-ADB-089 */
export function decodeAssetDerivedCache(bytes: Uint8Array, byteBudget: number): AssetDerivedCache {
    if (!(bytes instanceof Uint8Array) || bytes.length < 2 || bytes.length > 268435456)
        throw new RangeError("derived cache artifact is invalid");
    let parsed: unknown;
    try {
        parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    }
    catch {
        throw new TypeError("derived cache JSON is invalid");
    }
    const root = parsed as {
        format?: unknown;
        records?: unknown;
    };
    if (root.format !== "AXDDC1" || !Array.isArray(root.records) || root.records.length > 65536)
        throw new RangeError("derived cache envelope is invalid");
    const owner = createAssetDerivedCache(byteBudget), value = requireCache(owner);
    try {
        for (const candidate of root.records) {
            const item = candidate as Record<string, unknown>, recipeValue = item["recipe"] as Record<string, unknown>,
            recipe = compileAssetVariantRecipe(recipeValue?.["platform"] as AssetPlatformTier, recipeValue?.["compression"] as AssetCompressionRecipe),
            sourceHash = item["sourceHash"], key = item["key"], sourceBytes = item["sourceBytes"], data = item["bytes"];
            if (typeof sourceHash !== "string" || !HASH.test(sourceHash) || key !== `${sourceHash}:${recipe.platform}:${recipe.compression}`
                || !Number.isSafeInteger(sourceBytes) || (sourceBytes as number) < 1 || !Array.isArray(data) || data.length < 1
                || data.some(byte => !Number.isSafeInteger(byte) || byte < 0 || byte > 255) || value.records.has(key as string))
                throw new RangeError("derived cache record is invalid");
            const artifact = new Uint8Array(data as number[]);
            value.bytes += artifact.length;
            if (value.bytes > value.budget)
                throw new RangeError("derived cache budget exceeded");
            value.records.set(key as string, { key: key as string, sourceHash, recipe, sourceBytes: sourceBytes as number,
                artifactBytes: artifact.length, bytes: artifact });
        }
        if (new TextDecoder().decode(bytes) !== new TextDecoder().decode(encodeAssetDerivedCache(owner)))
            throw new RangeError("derived cache artifact is not canonical");
        return owner;
    }
    catch (error) {
        destroyAssetDerivedCache(owner);
        throw error;
    }
}
/** AX-ADB-088 */
export function destroyAssetDerivedCache(owner: AssetDerivedCache): void {
    const value = states.get(owner);
    if (value === undefined)
        throw new TypeError("derived cache is foreign");
    value.closed = true;
    value.records.clear();
    value.bytes = 0;
}
