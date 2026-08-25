import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
import type { ProjectEnvelopeV1 } from "./project-envelope.ts";
import { appendProjectCommand, createProjectJournal, snapshotProjectJournal, type ProjectCommandRecord } from "./project-journal.ts";
const limits = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
const digest = /^[0-9a-f]{64}$/;
const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const encoder = new TextEncoder();
export type ProjectCommandApplier = (envelope: ProjectEnvelopeV1, command: ProjectCommandRecord) => unknown;
export type ProjectRecoveryValidator = (value: unknown) => ProjectEnvelopeV1;
export interface ProjectRecoveryQuarantine {
    readonly startIndex: number;
    readonly count: number;
    readonly commandId: string | null;
    readonly reason: string;
}
export interface ProjectRecoveryResult {
    readonly envelope: ProjectEnvelopeV1;
    readonly verifiedCount: number;
    readonly hash: string;
    readonly quarantine: ProjectRecoveryQuarantine | null;
}
function recoveryRecords(value: unknown): readonly unknown[] {
    if (!Array.isArray(value) || value.length > 65536)
        throw new RangeError("recovery records are invalid");
    const descriptors = Object.getOwnPropertyDescriptors(value), keys = Object.keys(value);
    if (keys.length !== value.length || keys.some((key, index) => key !== String(index))
        || Reflect.ownKeys(descriptors).length !== value.length + 1)
        throw new TypeError("recovery records must be dense and unadorned");
    for (const key of keys) {
        const descriptor = descriptors[key]!;
        if (!("value" in descriptor) || !descriptor.enumerable)
            throw new TypeError("recovery records must contain data properties");
    }
    return value;
}
function freezeRecoveryGraph(value: unknown): unknown {
    if (typeof value !== "object" || value === null || Object.isFrozen(value))
        return value;
    for (const child of Object.values(value))
        freezeRecoveryGraph(child);
    return Object.freeze(value);
}
function cloneRecoveryEnvelope(value: unknown, validator: ProjectRecoveryValidator): {
    envelope: ProjectEnvelopeV1;
    bytes: Uint8Array;
} {
    const firstText = canonicalizeProjectValue(value, limits);
    const isolated = freezeRecoveryGraph(decodeCanonicalProjectValue(encoder.encode(firstText), limits));
    const validated = validator(isolated);
    const finalText = canonicalizeProjectValue(validated, limits), bytes = encoder.encode(finalText);
    const envelope = freezeRecoveryGraph(decodeCanonicalProjectValue(bytes, limits)) as ProjectEnvelopeV1;
    return { envelope, bytes };
}
function recoveryCommandId(value: unknown): string | null {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        return null;
    const descriptor = Object.getOwnPropertyDescriptor(value, "id");
    return descriptor !== undefined && "value" in descriptor && typeof descriptor.value === "string" && uuidV7.test(descriptor.value)
        ? descriptor.value : null;
}
function recoveryReason(_failure: unknown): string {
    return "record verification failed";
}
/** AX-PRJ-010 */
export async function recoverProjectJournal(checkpoint: unknown, checkpointHash: string, recordsValue:
unknown, applier: ProjectCommandApplier, validator: ProjectRecoveryValidator, sha256Adapter: ProjectSha256Adapter): Promise<ProjectRecoveryResult> {
    if (typeof checkpointHash !== "string" || !digest.test(checkpointHash) || typeof applier !== "function"
        || typeof validator !== "function" || typeof sha256Adapter !== "function")
        throw new TypeError("recovery dependencies are invalid");
    const records = recoveryRecords(recordsValue), initial = cloneRecoveryEnvelope(checkpoint, validator);
    if (await sha256ProjectBytes(initial.bytes, sha256Adapter) !== checkpointHash)
        throw new TypeError("checkpoint hash mismatch");
    if (!Number.isSafeInteger(initial.envelope.revision) || initial.envelope.revision < 0 || !uuidV7.test(initial.envelope.projectId))
        throw new TypeError("validated checkpoint identity is invalid");
    const journal = createProjectJournal(initial.envelope.projectId, initial.envelope.revision, checkpointHash, 65536, 67108864);
    let current = initial.envelope, currentHash = checkpointHash, verifiedCount = 0;
    for (let index = 0; index < records.length; index += 1) {
        try {
            appendProjectCommand(journal, records[index] as ProjectCommandRecord);
            const ownedCommand = snapshotProjectJournal(journal, index, 1)[0]!;
            const next = cloneRecoveryEnvelope(applier(current, ownedCommand), validator);
            if (next.envelope.projectId !== current.projectId || next.envelope.revision !== ownedCommand.resultRevision)
                throw new TypeError("replayed envelope identity or revision diverged");
            const actualHash = await sha256ProjectBytes(next.bytes, sha256Adapter);
            if (actualHash !== ownedCommand.resultHash)
                throw new TypeError("replayed result hash mismatch");
            current = next.envelope;
            currentHash = actualHash;
            verifiedCount += 1;
        }
        catch (failure) {
            return Object.freeze({ envelope: current, verifiedCount, hash: currentHash,
                quarantine: Object.freeze({ startIndex: index, count: records.length - index,
                    commandId: recoveryCommandId(records[index]), reason: recoveryReason(failure) }) });
        }
    }
    return Object.freeze({ envelope: current, verifiedCount, hash: currentHash, quarantine: null });
}
