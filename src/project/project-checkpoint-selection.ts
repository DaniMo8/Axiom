import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
import type { ProjectEnvelopeV1 } from "./project-envelope.ts";
const limits = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const digest = /^[0-9a-f]{64}$/;
const encoder = new TextEncoder();
export interface ProjectCheckpointHead {
    readonly projectId: string;
    readonly currentGeneration: number;
    readonly currentRevision: number;
    readonly currentHash: string;
    readonly previousGeneration: number | null;
    readonly previousRevision: number | null;
    readonly previousHash: string | null;
}
export interface ProjectCheckpointGeneration {
    readonly generation: number;
    readonly revision: number;
    readonly hash: string;
    readonly bytes: Uint8Array;
}
export type ProjectCheckpointDecoder = (bytes: Uint8Array) => unknown;
export type ProjectCheckpointValidator = (value: unknown) => ProjectEnvelopeV1;
export interface ProjectCheckpointDiagnostic {
    readonly generation: number;
    readonly reason: string;
}
export interface ProjectCheckpointSelection {
    readonly checkpoint: ProjectEnvelopeV1 | null;
    readonly hash: string | null;
    readonly generation: number | null;
    readonly diagnostics: readonly ProjectCheckpointDiagnostic[];
}
function checkpointObject(value: unknown, label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
        || Object.getOwnPropertySymbols(value).length !== 0)
        throw new TypeError(`${label} must be a plain object`);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (Object.values(descriptors).some(entry => !("value" in entry) || !entry.enumerable))
        throw new TypeError(`${label} must contain enumerable data properties`);
    return value as Record<string, unknown>;
}
function checkpointExactKeys(value: Record<string, unknown>, expected: readonly string[], label: string): void {
    const actual = Object.keys(value).sort(), wanted = [...expected].sort();
    if (actual.length !== wanted.length || actual.some((key, index) => key !== wanted[index]))
        throw new TypeError(`${label} has unknown or missing fields`);
}
function integer(value: unknown, label: string): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
        throw new RangeError(`${label} is invalid`);
    return value;
}
function text(value: unknown, label: string, pattern: RegExp): string {
    if (typeof value !== "string" || !pattern.test(value))
        throw new TypeError(`${label} is invalid`);
    return value;
}
function checkpointRecords(value: unknown): readonly unknown[] {
    if (!Array.isArray(value) || value.length > 2)
        throw new RangeError("checkpoint records are invalid");
    const descriptors = Object.getOwnPropertyDescriptors(value), keys = Object.keys(value);
    if (keys.length !== value.length || keys.some((key, index) => key !== String(index))
        || Reflect.ownKeys(descriptors).length !== value.length + 1
        || keys.some(key => !("value" in descriptors[key]!) || !descriptors[key]!.enumerable))
        throw new TypeError("checkpoint records must be dense own data");
    return value;
}
function freezeGraph(value: unknown): unknown {
    if (typeof value !== "object" || value === null || Object.isFrozen(value))
        return value;
    for (const child of Object.values(value))
        freezeGraph(child);
    return Object.freeze(value);
}
function checkpointDiagnostic(generation: number): ProjectCheckpointDiagnostic {
    return Object.freeze({ generation, reason: "checkpoint verification failed" });
}
/** AX-PRJ-011 */
export async function selectProjectCheckpoint(headValue: unknown, recordsValue: unknown,
decoder: ProjectCheckpointDecoder, validator: ProjectCheckpointValidator, sha256Adapter: ProjectSha256Adapter): Promise<ProjectCheckpointSelection> {
    if (typeof decoder !== "function" || typeof validator !== "function" || typeof sha256Adapter !== "function")
        throw new TypeError("checkpoint dependencies are invalid");
    const sourceRecords = checkpointRecords(recordsValue);
    if (headValue === null) {
        if (sourceRecords.length !== 0)
            throw new TypeError("checkpoint records require a head");
        return Object.freeze({ checkpoint: null, hash: null, generation: null, diagnostics: Object.freeze([]) });
    }
    const head = checkpointObject(headValue, "head");
    checkpointExactKeys(head, ["projectId", "currentGeneration", "currentRevision", "currentHash", "previousGeneration",
        "previousRevision", "previousHash"], "head");
    const projectId = text(head["projectId"], "head.projectId", uuidV7);
    const current = { generation: integer(head["currentGeneration"], "head.currentGeneration"),
        revision: integer(head["currentRevision"], "head.currentRevision"), hash: text(head["currentHash"], "head.currentHash", digest) };
    const priorNull = head["previousGeneration"] === null && head["previousRevision"] === null && head["previousHash"] === null;
    const priorAnyNull = head["previousGeneration"] === null || head["previousRevision"] === null || head["previousHash"] === null;
    if (!priorNull && priorAnyNull)
        throw new TypeError("previous checkpoint descriptor is incomplete");
    const previous = priorNull ? null : { generation: integer(head["previousGeneration"], "head.previousGeneration"),
        revision: integer(head["previousRevision"], "head.previousRevision"), hash: text(head["previousHash"], "head.previousHash", digest) };
    if (previous !== null && previous.generation === current.generation)
        throw new TypeError("checkpoint generations must differ");
    const records = new Map<number, ProjectCheckpointGeneration>();
    for (let index = 0; index < sourceRecords.length; index += 1) {
        const source = checkpointObject(sourceRecords[index], `records[${index}]`);
        checkpointExactKeys(source, ["generation", "revision", "hash", "bytes"], `records[${index}]`);
        const generation = integer(source["generation"], `records[${index}].generation`);
        const revision = integer(source["revision"], `records[${index}].revision`);
        const hash = text(source["hash"], `records[${index}].hash`, digest), bytes = source["bytes"];
        if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > 67108864
            || bytes.buffer.byteLength < bytes.byteOffset + bytes.byteLength)
            throw new RangeError(`records[${index}].bytes is invalid`);
        if (records.has(generation))
            throw new TypeError("checkpoint generation is duplicated");
        if (generation !== current.generation && generation !== previous?.generation)
            throw new TypeError("checkpoint generation is not listed by head");
        records.set(generation, { generation, revision, hash, bytes: bytes.slice() });
    }
    const diagnostics: ProjectCheckpointDiagnostic[] = [];
    for (const descriptor of [current, previous]) {
        if (descriptor === null)
            continue;
        try {
            const record = records.get(descriptor.generation);
            if (record === undefined || record.revision !== descriptor.revision || record.hash !== descriptor.hash
                || await sha256ProjectBytes(record.bytes, sha256Adapter) !== descriptor.hash)
                throw new TypeError("metadata mismatch");
            const decoded = decoder(record.bytes.slice()), validated = validator(decoded);
            const canonical = canonicalizeProjectValue(validated, limits);
            const checkpoint = freezeGraph(validator(decodeCanonicalProjectValue(encoder.encode(canonical), limits))) as ProjectEnvelopeV1;
            if (checkpoint.projectId !== projectId || checkpoint.revision !== descriptor.revision)
                throw new TypeError("identity mismatch");
            return Object.freeze({ checkpoint, hash: descriptor.hash, generation: descriptor.generation,
                diagnostics: Object.freeze(diagnostics.slice()) });
        }
        catch (_failure) {
            diagnostics.push(checkpointDiagnostic(descriptor.generation));
        }
    }
    throw new TypeError("no head-consistent checkpoint could be verified");
}
