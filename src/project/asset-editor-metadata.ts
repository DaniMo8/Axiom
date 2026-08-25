import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
export interface AssetEditorMetadata {
    readonly assetId: string;
    readonly tags: readonly string[];
    readonly sourceName: string | null;
    readonly folder: string | null;
    readonly favorite: boolean;
    readonly trashed: boolean;
}
const id = /^[0-9a-f]{32}$/u, tag = /^[a-z0-9][a-z0-9._-]{0,31}$/u, control = /[\u0000-\u001f\u007f-\u009f]/u,
limits = { maximumDepth: 8, maximumNodes: 262144, maximumStringCodeUnits: 1048576, maximumOutputBytes: 2097152 } as const;
function own(values: readonly AssetEditorMetadata[]): readonly AssetEditorMetadata[] {
    if (!Array.isArray(values) || !Object.isFrozen(values) || values.length > 4095)
        throw new RangeError("Asset metadata is invalid");
    let prior = "";
    return Object.freeze(values.map(value => {
        if (typeof value !== "object" || value === null || !Object.isFrozen(value)
            || !id.test(value.assetId) || value.assetId <= prior || !Array.isArray(value.tags) || !Object.isFrozen(value.tags)
            || value.tags.length > 32 || value.tags.some((item: string, index: number) => !tag.test(item) || index > 0 && item <= value.tags[index - 1]!)
            || value.sourceName !== null && (typeof value.sourceName !== "string" || value.sourceName !== value.sourceName.normalize("NFC")
                || Array.from(value.sourceName).length < 1 || Array.from(value.sourceName).length > 255 || control.test(value.sourceName)))
            throw new RangeError("Asset metadata record is invalid");
        prior = value.assetId;
        if (value.folder !== null && (typeof value.folder !== "string" || value.folder !== value.folder.normalize("NFC")
            || value.folder.trim() !== value.folder || value.folder.length < 1 || value.folder.length > 255 || control.test(value.folder)
            || value.folder.split("/").some((part: string) => !/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,63}$/u.test(part)))
            || typeof value.favorite !== "boolean" || typeof value.trashed !== "boolean")
            throw new RangeError("Asset organization metadata is invalid");
        return Object.freeze({ assetId: value.assetId, tags: Object.freeze([...value.tags]), sourceName: value.sourceName,
            folder: value.folder, favorite: value.favorite, trashed: value.trashed });
    }));
}
/** AX-PRJ-087 */
export function encodeAssetEditorMetadata(values: readonly AssetEditorMetadata[]): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(Object.freeze({ format: "AXASSETMETA2", values: own(values) }), limits));
}
/** AX-PRJ-088 */
export function decodeAssetEditorMetadata(bytes: Uint8Array): readonly AssetEditorMetadata[] {
    const value = decodeCanonicalProjectValue(bytes, limits);
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || !["AXASSETMETA1", "AXASSETMETA2"].includes((value as Record<string, unknown>)["format"] as string))
        throw new TypeError("Asset metadata envelope is invalid");
    const records = (value as Record<string, unknown>)["values"];
    if (!Array.isArray(records))
        throw new TypeError("Asset metadata records are invalid");
    const frozen = Object.freeze(records.map(record => {
        const item = record as Record<string, unknown>;
        const legacy = (value as Record<string, unknown>)["format"] === "AXASSETMETA1";
        if (typeof record !== "object" || record === null || Array.isArray(record) || !Array.isArray(item["tags"])
            || Object.keys(item).sort().join("\0") !== (legacy ? "assetId\0sourceName\0tags" : "assetId\0favorite\0folder\0sourceName\0tags\0trashed"))
            throw new TypeError("Asset metadata record fields are invalid");
        return Object.freeze({ assetId: item["assetId"], tags: Object.freeze([...(item["tags"] as string[])]),
            sourceName: item["sourceName"], folder: legacy ? null : item["folder"], favorite: legacy ? false : item["favorite"],
            trashed: legacy ? false : item["trashed"] });
    })) as readonly AssetEditorMetadata[];
    return own(frozen);
}
