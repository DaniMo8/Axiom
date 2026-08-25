import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
import { validateProjectEnvelope, type ProjectEnvelopeV1 } from "./project-envelope.ts";
import type { ProjectCheckpointGeneration, ProjectCheckpointHead } from "./project-checkpoint-selection.ts";
import { decodeProjectPackageV2 } from "./project-package-v2.ts";
import type { PreparedProjectV2PersistenceSnapshot } from "./project-v2-persistence-snapshot.ts";
const limits = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const digest = /^[0-9a-f]{64}$/;
const encoder = new TextEncoder();
export interface ProjectPersistenceAdapter {
    readHead(projectId: string, signal?: AbortSignal): Promise<unknown>;
    stageGeneration(record: ProjectCheckpointGeneration, signal?: AbortSignal): Promise<void>;
    readGeneration(projectId: string, generation: number, maximumBytes: number, signal?: AbortSignal): Promise<unknown>;
    publishHead(expectedHead: ProjectCheckpointHead | null, newHead: ProjectCheckpointHead, signal?: AbortSignal): Promise<boolean>;
    cleanupGeneration(projectId: string, generation: number, signal?: AbortSignal): Promise<void>;
    stageBlob?(projectId: string, sha256: string, byteLength: number, mime: string, bytes: Uint8Array, signal?: AbortSignal): Promise<void>;
}
export interface ProjectCheckpointReceipt {
    readonly revision: number;
    readonly hash: string;
    readonly generation: number;
}
function plain(value: unknown, label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
        || Object.getOwnPropertySymbols(value).length !== 0)
        throw new TypeError(`${label} must be a plain object`);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (Object.values(descriptors).some(entry => !("value" in entry) || !entry.enumerable))
        throw new TypeError(`${label} has invalid fields`);
    return value as Record<string, unknown>;
}
function exact(value: Record<string, unknown>, keys: readonly string[], label: string): void {
    const actual = Object.keys(value).sort(), expected = [...keys].sort();
    if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index]))
        throw new TypeError(`${label} fields are invalid`);
}
function integer(value: unknown, label: string): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
        throw new RangeError(`${label} is invalid`);
    return value;
}
function string(value: unknown, label: string, pattern: RegExp): string {
    if (typeof value !== "string" || !pattern.test(value))
        throw new TypeError(`${label} is invalid`);
    return value;
}
function commitAdapter(value: unknown): ProjectPersistenceAdapter {
    if (typeof value !== "object" || value === null)
        throw new TypeError("persistence adapter is invalid");
    for (const method of ["readHead", "stageGeneration", "readGeneration", "publishHead", "cleanupGeneration"])
        if (typeof (value as Record<string, unknown>)[method] !== "function")
            throw new TypeError(`adapter.${method} is invalid`);
    return value as ProjectPersistenceAdapter;
}
function commitHead(value: unknown, projectId: string): ProjectCheckpointHead | null {
    if (value === null)
        return null;
    const source = plain(value, "head");
    exact(source, ["projectId", "currentGeneration", "currentRevision", "currentHash",
        "previousGeneration", "previousRevision", "previousHash"], "head");
    if (string(source["projectId"], "head.projectId", uuidV7) !== projectId)
        throw new TypeError("head belongs to another project");
    const allNull = source["previousGeneration"] === null && source["previousRevision"] === null && source["previousHash"] === null;
    const anyNull = source["previousGeneration"] === null || source["previousRevision"] === null || source["previousHash"] === null;
    if (!allNull && anyNull)
        throw new TypeError("head previous descriptor is incomplete");
    return Object.freeze({ projectId, currentGeneration: integer(source["currentGeneration"], "head.currentGeneration"),
        currentRevision: integer(source["currentRevision"], "head.currentRevision"), currentHash: string(source["currentHash"], "head.currentHash", digest),
        previousGeneration: allNull ? null : integer(source["previousGeneration"], "head.previousGeneration"),
        previousRevision: allNull ? null : integer(source["previousRevision"], "head.previousRevision"),
        previousHash: allNull ? null : string(source["previousHash"], "head.previousHash", digest) });
}
function throwIfCommitAborted(signal: AbortSignal | undefined, published: boolean): void {
    if (!published && signal?.aborted)
        throw new DOMException("checkpoint commit aborted", "AbortError");
}
async function commitGenerationReadback(value: unknown, expected: ProjectCheckpointGeneration, sha256Adapter: ProjectSha256Adapter): Promise<Uint8Array> {
    const source = plain(value, "generation readback");
    exact(source, ["generation", "revision", "hash", "bytes"], "generation readback");
    const bytes = source["bytes"];
    if (integer(source["generation"], "readback.generation") !== expected.generation
        || integer(source["revision"], "readback.revision") !== expected.revision
        || string(source["hash"], "readback.hash", digest) !== expected.hash || !(bytes instanceof Uint8Array)
        || bytes.byteLength !== expected.bytes.byteLength || bytes.byteLength < 2 || bytes.byteLength > 67108864)
        throw new TypeError("generation readback metadata is invalid");
    const owned = bytes.slice();
    for (let index = 0; index < owned.length; index += 1)
        if (owned[index] !== expected.bytes[index])
            throw new TypeError("generation readback bytes differ");
    if (await sha256ProjectBytes(owned, sha256Adapter) !== expected.hash)
        throw new TypeError("generation readback digest differs");
    return owned;
}
/** AX-PRJ-012 */
export async function commitProjectCheckpoint(state: ProjectEnvelopeV1, journalCutoffRevision:
number, adapterValue: ProjectPersistenceAdapter, sha256Adapter: ProjectSha256Adapter, signal?: AbortSignal): Promise<ProjectCheckpointReceipt> {
    const adapter = commitAdapter(adapterValue);
    if (typeof sha256Adapter !== "function" || !Number.isSafeInteger(journalCutoffRevision) || journalCutoffRevision < 0)
        throw new TypeError("checkpoint commit input is invalid");
    const canonical = canonicalizeProjectValue(state, limits), bytes = encoder.encode(canonical);
    const envelope = validateProjectEnvelope(decodeCanonicalProjectValue(bytes, limits));
    if (envelope.revision !== journalCutoffRevision)
        throw new RangeError("journal cutoff must equal checkpoint revision");
    const hash = await sha256ProjectBytes(bytes, sha256Adapter);
    return commitCheckpointBytes(envelope.projectId, envelope.revision, bytes, hash, adapter, sha256Adapter, signal);
}
async function commitCheckpointBytes(projectId: string, revision: number, bytes: Uint8Array,
hash: string, adapter: ProjectPersistenceAdapter, sha256Adapter: ProjectSha256Adapter, signal?: AbortSignal): Promise<ProjectCheckpointReceipt> {
    throwIfCommitAborted(signal, false);
    const oldHead = commitHead(await adapter.readHead(projectId, signal), projectId);
    throwIfCommitAborted(signal, false);
    if (oldHead !== null && oldHead.currentGeneration === Number.MAX_SAFE_INTEGER)
        throw new RangeError("checkpoint generation exhausted");
    const generation = oldHead === null ? 0 : oldHead.currentGeneration + 1;
    const record: ProjectCheckpointGeneration = Object.freeze({ generation, revision, hash, bytes: bytes.slice() });
    await adapter.stageGeneration(record, signal);
    throwIfCommitAborted(signal, false);
    const readback = await adapter.readGeneration(projectId, generation, 67108864, signal);
    throwIfCommitAborted(signal, false);
    await commitGenerationReadback(readback, record, sha256Adapter);
    throwIfCommitAborted(signal, false);
    const newHead: ProjectCheckpointHead = Object.freeze({ projectId, currentGeneration: generation,
        currentRevision: revision, currentHash: hash, previousGeneration: oldHead?.currentGeneration ?? null,
        previousRevision: oldHead?.currentRevision ?? null, previousHash: oldHead?.currentHash ?? null });
    if (!await adapter.publishHead(oldHead, newHead, signal))
        throw new TypeError("checkpoint head changed concurrently");
    const receipt = Object.freeze({ revision, hash, generation });
    if (signal?.aborted || oldHead?.previousGeneration === null || oldHead?.previousGeneration === undefined)
        return receipt;
    try {
        await adapter.cleanupGeneration(projectId, oldHead.previousGeneration, signal);
    }
    catch (_failure) { /* advisory cleanup */ }
    return receipt;
}
/** AX-PRJ-167 */
export async function commitPreparedProjectV2Checkpoint(snapshot: PreparedProjectV2PersistenceSnapshot,
adapterValue: ProjectPersistenceAdapter, sha256Adapter: ProjectSha256Adapter, signal?: AbortSignal): Promise<ProjectCheckpointReceipt> {
    const adapter = commitAdapter(adapterValue);
    if (!Object.isFrozen(snapshot) || snapshot.format !== "AXIOMV2SNAPSHOT1" || !(snapshot.checkpointBytes instanceof Uint8Array)
        || typeof sha256Adapter !== "function")
        throw new TypeError("prepared project v2 checkpoint input is invalid");
    const bytes = snapshot.checkpointBytes.slice(), actualHash = await sha256ProjectBytes(bytes, sha256Adapter);
    if (actualHash !== snapshot.checkpointHash)
        throw new Error("prepared project v2 checkpoint hash is invalid");
    const packageV2 = await decodeProjectPackageV2(bytes, sha256Adapter);
    if (packageV2.manifest.projectId !== snapshot.projectId
        || packageV2.manifest.projectRevision !== snapshot.projectRevision)
        throw new Error("prepared project v2 checkpoint identity is invalid");
    return commitCheckpointBytes(snapshot.projectId, snapshot.projectRevision, bytes, actualHash, adapter, sha256Adapter, signal);
}
