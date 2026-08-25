import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
export type BlockoutPrimitiveKind = "box" | "sphere" | "capsule" | "plane";
export interface BlockoutPrimitiveRecipe { readonly kind: BlockoutPrimitiveKind; readonly size: readonly [number, number, number]; }
export interface AssetColliderRecipe {
    readonly mode: "automatic" | "manual";
    readonly kind: "box" | "sphere" | "capsule";
    readonly parameters: readonly number[];
}
export interface AssetSupplementalMetadata {
    readonly assetId: string;
    readonly origin: "created" | "generated" | "third-party";
    readonly creator: string;
    readonly sourceUri: string | null;
    readonly license: string;
    readonly attribution: string | null;
    readonly primitive: BlockoutPrimitiveRecipe | null;
    readonly collider: AssetColliderRecipe | null;
}
const ID = /^[0-9a-f]{32}$/u, CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;
const limits = Object.freeze({ maximumDepth: 12, maximumNodes: 100000, maximumStringCodeUnits: 1048576,
    maximumOutputBytes: 4194304 });
function text(value: unknown, maximum: number, nullable = false): string | null {
    if (nullable && value === null) return null;
    if (typeof value !== "string" || value.length < 1 || value.length > maximum || value.trim() !== value
        || value !== value.normalize("NFC") || CONTROL.test(value)) throw new RangeError("Asset supplemental text is invalid");
    return value;
}
function size(value: unknown): readonly [number, number, number] {
    if (!Array.isArray(value) || value.length !== 3 || value.some(item => typeof item !== "number" || !Number.isFinite(item)
        || item <= 0 || item > 100000)) throw new RangeError("Blockout size is invalid");
    return Object.freeze([value[0]!, value[1]!, value[2]!]);
}
/** AX-AST-145 */
export function deriveAutomaticAssetCollider(primitive: BlockoutPrimitiveRecipe): AssetColliderRecipe {
    const dimensions = size(primitive.size);
    if (!Object.isFrozen(primitive) || !["box", "sphere", "capsule", "plane"].includes(primitive.kind))
        throw new RangeError("Blockout primitive is invalid");
    if (primitive.kind === "sphere") return Object.freeze({ mode: "automatic", kind: "sphere",
        parameters: Object.freeze([Math.max(...dimensions) / 2, Math.max(...dimensions) / 2]) });
    if (primitive.kind === "capsule") return Object.freeze({ mode: "automatic", kind: "capsule",
        parameters: Object.freeze([Math.max(dimensions[0], dimensions[2]) / 2, dimensions[1]]) });
    return Object.freeze({ mode: "automatic", kind: "box", parameters: dimensions });
}
/** AX-AST-146 */
export function createAssetSupplementalMetadata(input: AssetSupplementalMetadata): AssetSupplementalMetadata {
    if (!Object.isFrozen(input) || !ID.test(input.assetId) || !["created", "generated", "third-party"].includes(input.origin))
        throw new RangeError("Asset supplemental identity is invalid");
    const creator = text(input.creator, 256)!, sourceUri = text(input.sourceUri, 2048, true), license = text(input.license, 256)!,
        attribution = text(input.attribution, 4096, true);
    if (sourceUri !== null && !/^(?:https:\/\/|urn:)[^\s]+$/u.test(sourceUri)) throw new RangeError("Asset source URI is invalid");
    const primitive = input.primitive === null ? null : Object.freeze({ kind: input.primitive.kind, size: size(input.primitive.size) });
    if (primitive !== null && !["box", "sphere", "capsule", "plane"].includes(primitive.kind))
        throw new RangeError("Blockout primitive kind is invalid");
    let collider = input.collider;
    if (collider === null && primitive !== null) collider = deriveAutomaticAssetCollider(primitive);
    if (collider !== null && (!Object.isFrozen(collider) || !["automatic", "manual"].includes(collider.mode)
        || !["box", "sphere", "capsule"].includes(collider.kind) || !Array.isArray(collider.parameters)
        || !Object.isFrozen(collider.parameters) || collider.parameters.length < 2 || collider.parameters.length > 3
        || collider.parameters.some(value => !Number.isFinite(value) || value <= 0 || value > 100000)))
        throw new RangeError("Asset collider recipe is invalid");
    const ownedCollider = collider === null ? null : Object.freeze({ mode: collider.mode, kind: collider.kind,
        parameters: Object.freeze([...collider.parameters]) });
    return Object.freeze({ assetId: input.assetId, origin: input.origin, creator, sourceUri, license, attribution,
        primitive, collider: ownedCollider });
}
/** AX-AST-147 */
export function encodeAssetSupplementalMetadata(input: readonly AssetSupplementalMetadata[]): Uint8Array {
    if (!Array.isArray(input) || !Object.isFrozen(input) || input.length > 100000) throw new RangeError("Asset supplemental list is invalid");
    const records = Object.freeze(input.map(createAssetSupplementalMetadata).sort((a, b) => a.assetId.localeCompare(b.assetId)));
    if (records.some((record, index) => index > 0 && records[index - 1]!.assetId === record.assetId))
        throw new RangeError("Asset supplemental identity is duplicated");
    return new TextEncoder().encode(canonicalizeProjectValue(Object.freeze({ format: "AXASSETSUPPLEMENTAL1", records }), limits));
}
/** AX-AST-148 */
export function decodeAssetSupplementalMetadata(bytes: Uint8Array): readonly AssetSupplementalMetadata[] {
    const value = decodeCanonicalProjectValue(bytes, limits) as Record<string, unknown>;
    if (value["format"] !== "AXASSETSUPPLEMENTAL1" || !Array.isArray(value["records"]))
        throw new TypeError("Asset supplemental document is invalid");
    const records = Object.freeze(value["records"].map(record => {
        const item = record as AssetSupplementalMetadata;
        return createAssetSupplementalMetadata(Object.freeze({ ...item,
            primitive: item.primitive === null ? null : (Object.freeze({ ...item.primitive,
                size: Object.freeze([...item.primitive.size]) }) as BlockoutPrimitiveRecipe),
            collider: item.collider === null ? null : Object.freeze({ ...item.collider,
                parameters: Object.freeze([...item.collider.parameters]) }) }));
    }));
    const canonical = encodeAssetSupplementalMetadata(records);
    if (canonical.length !== bytes.length || canonical.some((byte, index) => byte !== bytes[index]))
        throw new TypeError("Asset supplemental document is not canonical");
    return records;
}
