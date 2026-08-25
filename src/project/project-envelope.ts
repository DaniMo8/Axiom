import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
export interface ProjectSectionEntry {
    readonly id: string;
    readonly name: string;
    readonly kind: string;
    readonly payload: unknown;
}
export interface ProjectBlobDescriptor {
    readonly sha256: string;
    readonly byteLength: number;
    readonly mime: string;
}
export interface ProjectEnvelopeV1 {
    readonly magic: "AXIOM_PROJECT";
    readonly schemaVersion: 1;
    readonly projectId: string;
    readonly revision: number;
    readonly worlds: readonly ProjectSectionEntry[];
    readonly assets: readonly ProjectSectionEntry[];
    readonly scenes: readonly ProjectSectionEntry[];
    readonly gameplay: readonly ProjectSectionEntry[];
    readonly data: readonly ProjectSectionEntry[];
    readonly extensions: Readonly<Record<string, unknown>>;
    readonly blobs: readonly ProjectBlobDescriptor[];
}
const canonicalLimits = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const digest = /^[0-9a-f]{64}$/u;
const kind = /^[a-z][a-z0-9._-]{0,63}$/u;
const extensionKey = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9-]*)+$/u;
const mime = /^[a-z0-9][a-z0-9!#$&^_.+-]{0,62}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,62}$/u;
function projectObject(value: unknown, label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
        || Object.getOwnPropertySymbols(value).length !== 0)
        throw new TypeError(`${label} must be a plain object`);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    for (const descriptor of Object.values(descriptors))
        if (!("value" in descriptor) || !descriptor.enumerable)
            throw new TypeError(`${label} must contain enumerable data properties`);
    return value as Record<string, unknown>;
}
function projectArray(value: unknown, label: string, maximumLength: number): unknown[] {
    if (!Array.isArray(value) || value.length > maximumLength || Object.keys(value).length !== value.length
        || Reflect.ownKeys(Object.getOwnPropertyDescriptors(value)).length !== value.length + 1)
        throw new TypeError(`${label} must be a bounded dense array`);
    return value;
}
function projectString(value: unknown, label: string, minimum: number, maximum: number, pattern?: RegExp): string {
    if (typeof value !== "string" || value.length < minimum || value.length > maximum || (pattern !== undefined && !pattern.test(value)))
        throw new RangeError(`${label} is invalid`);
    for (let index = 0; index < value.length; index += 1) {
        const unit = value.charCodeAt(index);
        if (unit >= 0xd800 && unit <= 0xdbff) {
            const low = value.charCodeAt(index + 1);
            if (!(low >= 0xdc00 && low <= 0xdfff))
                throw new RangeError(`${label} contains invalid Unicode`);
            index += 1;
        }
        else if (unit >= 0xdc00 && unit <= 0xdfff)
            throw new RangeError(`${label} contains invalid Unicode`);
    }
    return value;
}
function cloneCanonicalOwner(value: unknown): unknown {
    const text = canonicalizeProjectValue(value, canonicalLimits);
    return decodeCanonicalProjectValue(new TextEncoder().encode(text), canonicalLimits);
}
function freezeProjectGraph(value: unknown): unknown {
    if (typeof value !== "object" || value === null || Object.isFrozen(value))
        return value;
    for (const child of Object.values(value))
        freezeProjectGraph(child);
    return Object.freeze(value);
}
function exactKeys(value: Record<string, unknown>, expected: readonly string[], label: string): void {
    const actual = Object.keys(value).sort(), sortedExpected = [...expected].sort();
    if (actual.length !== sortedExpected.length || actual.some((key, index) => key !== sortedExpected[index]))
        throw new Error(`${label} fields are invalid`);
}
/** AX-PRJ-006 */
export function validateProjectEnvelope(value: unknown, expectedSha256?: string, actualSha256?: string): ProjectEnvelopeV1 {
    if ((expectedSha256 === undefined) !== (actualSha256 === undefined))
        throw new Error("project digest pair is incomplete");
    if (expectedSha256 !== undefined && (!digest.test(expectedSha256) || !digest.test(actualSha256!) || expectedSha256 !== actualSha256))
        throw new Error("project digest mismatch");
    const owned = projectObject(cloneCanonicalOwner(value), "project envelope");
    exactKeys(owned,
    ["magic", "schemaVersion", "projectId", "revision", "worlds", "assets", "scenes", "gameplay", "data", "extensions", "blobs"], "project envelope");
    if (owned["magic"] !== "AXIOM_PROJECT" || owned["schemaVersion"] !== 1)
        throw new Error("project schema is unsupported");
    projectString(owned["projectId"], "project ID", 36, 36, uuidV7);
    if (!Number.isSafeInteger(owned["revision"]) || typeof owned["revision"] !== "number" || owned["revision"] < 0)
        throw new RangeError("project revision is invalid");
    const ids = new Set<string>();
    for (const sectionName of ["worlds", "assets", "scenes", "gameplay", "data"] as const) {
        const section = projectArray(owned[sectionName], sectionName, 65535);
        for (const entryValue of section) {
            const entry = projectObject(entryValue, `${sectionName} entry`);
            exactKeys(entry, ["id", "name", "kind", "payload"], `${sectionName} entry`);
            const id = projectString(entry["id"], `${sectionName} ID`, 36, 36, uuidV7);
            if (ids.has(id))
                throw new Error("project contains duplicate durable ID");
            ids.add(id);
            projectString(entry["name"], `${sectionName} name`, 1, 256);
            projectString(entry["kind"], `${sectionName} kind`, 1, 64, kind);
        }
    }
    const extensions = projectObject(owned["extensions"], "project extensions");
    if (Object.keys(extensions).length > 1024)
        throw new RangeError("too many project extensions");
    for (const key of Object.keys(extensions))
        projectString(key, "project extension key", 3, 128, extensionKey);
    for (const descriptorValue of projectArray(owned["blobs"], "project blobs", 262144)) {
        const descriptor = projectObject(descriptorValue, "project blob");
        exactKeys(descriptor, ["sha256", "byteLength", "mime"], "project blob");
        projectString(descriptor["sha256"], "project blob digest", 64, 64, digest);
        if (!Number.isSafeInteger(descriptor["byteLength"]) || typeof descriptor["byteLength"] !== "number"
            || descriptor["byteLength"] < 0 || descriptor["byteLength"] > 4294967295)
            throw new RangeError("project blob length is invalid");
        projectString(descriptor["mime"], "project blob MIME", 3, 127, mime);
    }
    return freezeProjectGraph(owned) as ProjectEnvelopeV1;
}
