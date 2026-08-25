import type { ProjectSha256Adapter } from "./project-digest.ts";
import { decodeProjectFile, encodeProjectFile } from "./project-document.ts";
import type { ProjectEnvelopeV1 } from "./project-envelope.ts";
import { commitPreparedProjectV2Checkpoint,
commitProjectCheckpoint, type ProjectCheckpointReceipt, type ProjectPersistenceAdapter } from "./project-checkpoint-commit.ts";
import { acquireProjectWriterFence } from "./project-writer-fence.ts";
import { bindIndexedDbProjectWriter, type IndexedDbProjectStore } from "../platform/indexeddb-project-store.ts";
import { sha256ProjectBytes } from "./project-digest.ts";
import type { ProjectBlobRecord } from "./project-blob-store.ts";
import { reconstructProjectEnvelopeV1 } from "./project-v1-migration-plan.ts";
import type { PreparedProjectV2PersistenceSnapshot, ProjectV2PersistenceContext } from "./project-v2-persistence-snapshot.ts";
export interface ProjectSession {
    readonly project: ProjectEnvelopeV1;
    readonly writable: boolean;
    readonly closed: boolean;
    readonly strictDurability: boolean;
    readonly lastCheckpoint: ProjectCheckpointReceipt | null;
    readonly v2Context: ProjectV2PersistenceContext | null;
}
interface SessionState {
    readonly store: IndexedDbProjectStore;
    readonly sha256Adapter: ProjectSha256Adapter;
    project: ProjectEnvelopeV1;
    writer: ProjectPersistenceAdapter | null;
    lastCheckpoint: ProjectCheckpointReceipt | null;
    v2Context: ProjectV2PersistenceContext | null;
    closed: boolean;
}
const sessions = new WeakMap<ProjectSession, SessionState>();
function requireProjectSession(session: ProjectSession): SessionState {
    const state = sessions.get(session);
    if (state === undefined || state.closed || !Object.isFrozen(session) || state.store.closed
        || (state.writer === null) !== (session.writable === false))
        throw new TypeError("project session is closed or foreign");
    return state;
}
/** AX-PRJ-021 */
export async function createProjectSession(envelope: ProjectEnvelopeV1, store: IndexedDbProjectStore,
ownerToken: string, nowMs: number, leaseDurationMs: number, sha256Adapter: ProjectSha256Adapter, signal?: AbortSignal): Promise<ProjectSession> {
    if (typeof sha256Adapter !== "function" || store.closed)
        throw new TypeError("project session dependencies are invalid");
    const project = decodeProjectFile(encodeProjectFile(envelope));
    const currentFence = await store.readFence(project.projectId, signal);
    const acquisition = await acquireProjectWriterFence(project.projectId, currentFence, ownerToken, nowMs, leaseDurationMs, store.compareAndSwapFence);
    let writer: ProjectPersistenceAdapter | null = null, lastCheckpoint: ProjectCheckpointReceipt | null = null;
    if (acquisition.writable) {
        writer = bindIndexedDbProjectWriter(store, acquisition.fence);
        lastCheckpoint = await commitProjectCheckpoint(project, project.revision, writer, sha256Adapter, signal);
    }
    const state: SessionState = { store, sha256Adapter, project, writer, lastCheckpoint, v2Context: null, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, {
        project: { enumerable: true, get: () => state.project }, writable: { enumerable: true, get: () => state.writer !== null },
        closed: { enumerable: true, get: () => state.closed }, strictDurability: { enumerable: true, get: () => state.store.strictDurability },
        lastCheckpoint: { enumerable: true, get: () => state.lastCheckpoint },
        v2Context: { enumerable: true, get: () => state.v2Context },
    })) as ProjectSession;
    sessions.set(facade, state);
    return facade;
}
/** AX-PRJ-168 */
export async function createProjectSessionV2(envelope: ProjectEnvelopeV1, snapshot: PreparedProjectV2PersistenceSnapshot, store: IndexedDbProjectStore,
ownerToken: string, nowMs: number, leaseDurationMs: number, sha256Adapter: ProjectSha256Adapter, signal?: AbortSignal): Promise<ProjectSession> {
    if (typeof sha256Adapter !== "function" || store.closed || !Object.isFrozen(snapshot))
        throw new TypeError("project v2 session dependencies are invalid");
    const project = decodeProjectFile(encodeProjectFile(envelope)),
    reconstructed = await reconstructProjectEnvelopeV1(snapshot.packageV2.migrationPlan, sha256Adapter);
    const projectBytes = encodeProjectFile(project), reconstructedBytes = encodeProjectFile(reconstructed);
    if (projectBytes.byteLength !== reconstructedBytes.byteLength
        || projectBytes.some((byte, index) => byte !== reconstructedBytes[index])
        || project.projectId !== snapshot.projectId || project.revision !== snapshot.projectRevision)
        throw new Error("project v2 session snapshot does not match its normalized project");
    const currentFence = await store.readFence(project.projectId, signal),
    acquisition = await acquireProjectWriterFence(project.projectId, currentFence, ownerToken, nowMs, leaseDurationMs, store.compareAndSwapFence);
    let writer: ProjectPersistenceAdapter | null = null, lastCheckpoint: ProjectCheckpointReceipt | null = null;
    if (acquisition.writable) {
        writer = bindIndexedDbProjectWriter(store, acquisition.fence);
        lastCheckpoint = await commitPreparedProjectV2Checkpoint(snapshot, writer, sha256Adapter, signal);
    }
    const v2Context = Object.freeze({ format: "AXIOMV2CONTEXT1" as const, projectId: snapshot.projectId,
        projectRevision: snapshot.projectRevision, blobGeneration: snapshot.blobGeneration,
        buildSettings: snapshot.packageV2.manifest.buildSettings, referenceClosure: snapshot.packageV2.referenceClosure }), state: SessionState
        = { store, sha256Adapter, project, writer, lastCheckpoint, v2Context, closed: false }, facade = Object.freeze(Object.defineProperties({}, {
        project: { enumerable: true, get: () => state.project }, writable: { enumerable: true, get: () => state.writer !== null },
        closed: { enumerable: true, get: () => state.closed }, strictDurability: { enumerable: true, get: () => state.store.strictDurability },
        lastCheckpoint: { enumerable: true, get: () => state.lastCheckpoint }, v2Context: { enumerable: true, get: () => state.v2Context },
    })) as ProjectSession;
    sessions.set(facade, state);
    return facade;
}
/** AX-PRJ-022 */
export async function checkpointProjectSession(session: ProjectSession, envelope: ProjectEnvelopeV1, signal?: AbortSignal): Promise<ProjectCheckpointReceipt> {
    const state = requireProjectSession(session), writer = state.writer;
    if (writer === null)
        throw new TypeError("project session is read-only");
    if (state.v2Context !== null)
        throw new Error("legacy Project writer is retired for v2-backed authority");
    const project = decodeProjectFile(encodeProjectFile(envelope));
    if (project.projectId !== state.project.projectId || project.revision <= (state.lastCheckpoint?.revision ?? state.project.revision))
        throw new RangeError("project checkpoint identity or revision is invalid");
    const receipt = await commitProjectCheckpoint(project, project.revision, writer, state.sha256Adapter, signal);
    state.project = project;
    state.lastCheckpoint = receipt;
    return receipt;
}
/** AX-PRJ-169 */
export async function checkpointProjectSessionV2(session:
ProjectSession, envelope: ProjectEnvelopeV1, snapshot: PreparedProjectV2PersistenceSnapshot, signal?: AbortSignal): Promise<ProjectCheckpointReceipt> {
    const state = requireProjectSession(session), writer = state.writer;
    if (writer === null)
        throw new TypeError("project session is read-only");
    const project = decodeProjectFile(encodeProjectFile(envelope));
    if (project.projectId !== state.project.projectId || project.projectId !== snapshot.projectId
        || project.revision !== snapshot.projectRevision || project.revision <= (state.lastCheckpoint?.revision ?? state.project.revision))
        throw new RangeError("project v2 checkpoint identity or revision is invalid");
    const receipt = await commitPreparedProjectV2Checkpoint(snapshot, writer, state.sha256Adapter, signal);
    state.project = project;
    state.lastCheckpoint = receipt;
    state.v2Context = Object.freeze({ format: "AXIOMV2CONTEXT1", projectId: snapshot.projectId,
        projectRevision: snapshot.projectRevision, blobGeneration: snapshot.blobGeneration,
        buildSettings: snapshot.packageV2.manifest.buildSettings, referenceClosure: snapshot.packageV2.referenceClosure });
    return receipt;
}
/** AX-PRJ-023 */
export function snapshotProjectSession(session: ProjectSession): ProjectEnvelopeV1 {
    return requireProjectSession(session).project;
}
/** AX-PRJ-024 */
export function closeProjectSession(session: ProjectSession): void {
    const state = sessions.get(session);
    if (state === undefined || !Object.isFrozen(session))
        throw new TypeError("project session is foreign");
    if (!state.closed) {
        state.closed = true;
        state.writer = null;
    }
}
/** AX-PRJ-045 */
export async function stageProjectSessionBlob(session: ProjectSession, descriptor: ProjectBlobRecord, bytes: Uint8Array, signal?: AbortSignal): Promise<void> {
    const state = requireProjectSession(session), writer = state.writer;
    if (writer === null || typeof writer.stageBlob !== "function")
        throw new TypeError("project session blob storage is unavailable");
    if (descriptor === null || typeof descriptor !== "object" || Object.getPrototypeOf(descriptor) !== Object.prototype
        || !Object.isFrozen(descriptor) || Object.keys(descriptor).sort().join(",") !== "byteLength,mime,sha256"
        || !(bytes instanceof Uint8Array) || bytes.byteLength !== descriptor.byteLength || bytes.byteLength > 268435456
        || typeof descriptor.sha256 !== "string" || !/^[0-9a-f]{64}$/u.test(descriptor.sha256)
        || typeof descriptor.mime !== "string"
        || !/^[a-z0-9][a-z0-9!#$&^_.+-]{0,62}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,62}$/u.test(descriptor.mime))
        throw new RangeError("project session blob input is invalid");
    if (signal?.aborted)
        throw new DOMException("blob stage aborted", "AbortError");
    const owned = bytes.slice(), actual = await sha256ProjectBytes(owned, state.sha256Adapter);
    if (actual !== descriptor.sha256)
        throw new Error("project session blob digest mismatch");
    if (signal?.aborted)
        throw new DOMException("blob stage aborted", "AbortError");
    await writer.stageBlob(state.project.projectId, descriptor.sha256, descriptor.byteLength, descriptor.mime, owned, signal);
}
