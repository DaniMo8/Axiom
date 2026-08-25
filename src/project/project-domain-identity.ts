import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
export const PROJECT_STABLE_ID_KINDS = Object.freeze(["project", "game-document", "scene", "entity", "asset",
    "data-schema", "data-record", "component", "receipt"] as const);
export type ProjectStableIdKind = typeof PROJECT_STABLE_ID_KINDS[number];
export interface ProjectStableId {
    readonly kind: ProjectStableIdKind;
    readonly value: string;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const HEX32 = /^[0-9a-f]{32}$/u, SHA256 = /^[0-9a-f]{64}$/u;
const SEMANTIC = /^[a-z][a-z0-9]*(?:[.:-][a-z0-9]+)*$/u;
const LIMITS = { maximumDepth: 4, maximumNodes: 8, maximumStringCodeUnits: 256, maximumOutputBytes: 512 } as const;
function exactIdentity(value: unknown): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null))
        throw new TypeError("stable ID must be a plain object");
    const record = value as Record<string, unknown>, descriptors = Object.getOwnPropertyDescriptors(record);
    if (Object.keys(record).join(",") !== "kind,value" || Object.values(descriptors)
        .some(descriptor => !("value" in descriptor) || !descriptor.enumerable))
        throw new TypeError("stable ID fields are invalid");
    return record;
}
function validValue(kind: ProjectStableIdKind, value: string): boolean {
    if (kind === "project" || kind === "game-document")
        return UUID_V7.test(value);
    if (kind === "scene" || kind === "entity" || kind === "component")
        return UUID.test(value);
    if (kind === "asset")
        return HEX32.test(value) || UUID_V7.test(value);
    if (kind === "receipt")
        return SHA256.test(value) || UUID_V7.test(value);
    return value.length <= 128 && (UUID_V7.test(value) || HEX32.test(value) || SEMANTIC.test(value));
}
/** AX-PRJ-136 */
export function validateProjectStableId(value: unknown): ProjectStableId {
    const record = exactIdentity(value), kind = record["kind"], raw = record["value"];
    if (typeof kind !== "string" || !PROJECT_STABLE_ID_KINDS.includes(kind as ProjectStableIdKind)
        || typeof raw !== "string" || raw !== raw.normalize("NFC") || !validValue(kind as ProjectStableIdKind, raw))
        throw new RangeError("stable ID kind or value is invalid");
    return Object.freeze({ kind: kind as ProjectStableIdKind, value: raw });
}
/** AX-PRJ-137 */
export function projectStableIdKey(value: ProjectStableId): string {
    const owned = validateProjectStableId(value);
    return `${owned.kind}:${owned.value}`;
}
/** AX-PRJ-138 */
export function encodeProjectStableId(value: ProjectStableId): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(validateProjectStableId(value), LIMITS));
}
/** AX-PRJ-139 */
export function decodeProjectStableId(bytes: Uint8Array): ProjectStableId {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > LIMITS.maximumOutputBytes)
        throw new RangeError("stable ID bytes are invalid");
    const owned = bytes.slice(), decoded = decodeCanonicalProjectValue(owned, LIMITS), result = validateProjectStableId(decoded);
    const canonical = encodeProjectStableId(result);
    if (canonical.byteLength !== owned.byteLength || canonical.some((byte, index) => byte !== owned[index]))
        throw new TypeError("stable ID bytes are not canonical");
    return result;
}
