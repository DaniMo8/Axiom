import { selectProjectCheckpoint, type ProjectCheckpointGeneration, type ProjectCheckpointSelection } from "./project-checkpoint-selection.ts";
import type { ProjectSha256Adapter } from "./project-digest.ts";
import { decodeProjectFile } from "./project-document.ts";
import { validateProjectEnvelope } from "./project-envelope.ts";
import type { IndexedDbProjectStore } from "../platform/indexeddb-project-store.ts";
import { createProjectBlobStore, destroyProjectBlobStore, publishProjectBlob, type ProjectBlobStore } from "./project-blob-store.ts";
import { decodeProjectPackageV2 } from "./project-package-v2.ts";
import { reconstructProjectEnvelopeV1 } from "./project-v1-migration-plan.ts";
import { sha256ProjectBytes } from "./project-digest.ts";
import type { ProjectV2PersistenceContext } from "./project-v2-persistence-snapshot.ts";
export interface ProjectV2StoreRecovery {
    readonly project: import("./project-envelope.ts").ProjectEnvelopeV1;
    readonly context: ProjectV2PersistenceContext;
    readonly hash: string;
    readonly generation: number;
    readonly diagnostics: readonly Readonly<{
        generation: number;
        reason: "v2 checkpoint verification failed";
    }>[];
}
export interface ProjectWorkspaceStoreRecovery {
    readonly project: import("./project-envelope.ts").ProjectEnvelopeV1;
    readonly context: ProjectV2PersistenceContext | null;
    readonly hash: string;
    readonly generation: number;
    readonly sourceSchemaVersion: 1 | 2;
    readonly diagnostics: readonly Readonly<{
        generation: number;
        reason: "checkpoint verification failed";
    }>[];
}
/** AX-PRJ-025 */
export async function restoreProjectFromStore(store:
IndexedDbProjectStore, projectId: string, sha256Adapter: ProjectSha256Adapter, signal?: AbortSignal): Promise<ProjectCheckpointSelection> {
    if (typeof sha256Adapter !== "function" || store.closed)
        throw new TypeError("project restore dependencies are invalid");
    const head = await store.readHead(projectId, signal);
    if (head === null)
        return selectProjectCheckpoint(null, [], decodeProjectFile, validateProjectEnvelope, sha256Adapter);
    const records: ProjectCheckpointGeneration[] = [];
    for (const generation of [head.currentGeneration, head.previousGeneration]) {
        if (generation === null)
            continue;
        try {
            const record = await store.readGeneration(projectId, generation, 67108864, signal);
            if (record !== null)
                records.push(record);
        }
        catch (failure) {
            if (failure instanceof DOMException && failure.name === "AbortError")
                throw failure;
        }
    }
    return selectProjectCheckpoint(head, records, decodeProjectFile, validateProjectEnvelope, sha256Adapter);
}
/** AX-PRJ-170 */
export async function restoreProjectV2FromStore(store:
IndexedDbProjectStore, projectId: string, sha256Adapter: ProjectSha256Adapter, signal?: AbortSignal): Promise<ProjectV2StoreRecovery | null> {
    if (typeof sha256Adapter !== "function" || store.closed)
        throw new TypeError("project v2 restore dependencies are invalid");
    const head = await store.readHead(projectId, signal);
    if (head === null)
        return null;
    const descriptors = Object.freeze([
        Object.freeze({ generation: head.currentGeneration, revision: head.currentRevision, hash: head.currentHash }),
        ...(head.previousGeneration === null ? [] : [Object.freeze({ generation: head.previousGeneration,
                revision: head.previousRevision!, hash: head.previousHash! })]),
    ]), diagnostics: Readonly<{
        generation: number;
        reason: "v2 checkpoint verification failed";
    }>[] = [];
    for (const descriptor of descriptors) {
        try {
            const record = await store.readGeneration(projectId, descriptor.generation, 67108864, signal);
            if (record === null || record.generation !== descriptor.generation || record.revision !== descriptor.revision
                || record.hash !== descriptor.hash || await sha256ProjectBytes(record.bytes, sha256Adapter) !== descriptor.hash)
                throw new Error("v2 checkpoint descriptor mismatch");
            const packageV2 = await decodeProjectPackageV2(record
                .bytes, sha256Adapter), project = await reconstructProjectEnvelopeV1(packageV2.migrationPlan, sha256Adapter);
            if (project.projectId !== projectId || project.revision !== descriptor.revision)
                throw new Error("v2 checkpoint project identity mismatch");
            const context = Object.freeze({ format: "AXIOMV2CONTEXT1" as const, projectId,
                projectRevision: project.revision, blobGeneration: packageV2.migrationPlan.blobs.length,
                buildSettings: packageV2.manifest.buildSettings, referenceClosure: packageV2.referenceClosure });
            return Object.freeze({ project, context, hash: descriptor.hash, generation: descriptor.generation,
                diagnostics: Object.freeze(diagnostics) });
        }
        catch (failure) {
            if (failure instanceof DOMException && failure.name === "AbortError")
                throw failure;
            diagnostics.push(Object.freeze({ generation: descriptor.generation,
                reason: "v2 checkpoint verification failed" as const }));
        }
    }
    return null;
}
/** AX-PRJ-171 */
export async function restoreProjectWorkspaceFromStore(store:
IndexedDbProjectStore, projectId: string, sha256Adapter: ProjectSha256Adapter, signal?: AbortSignal): Promise<ProjectWorkspaceStoreRecovery | null> {
    if (typeof sha256Adapter !== "function" || store.closed)
        throw new TypeError("project workspace restore dependencies are invalid");
    const head = await store.readHead(projectId, signal);
    if (head === null)
        return null;
    const descriptors = Object.freeze([
        Object.freeze({ generation: head.currentGeneration, revision: head.currentRevision, hash: head.currentHash }),
        ...(head.previousGeneration === null ? [] : [Object.freeze({ generation: head.previousGeneration,
                revision: head.previousRevision!, hash: head.previousHash! })]),
    ]), diagnostics: Readonly<{
        generation: number;
        reason: "checkpoint verification failed";
    }>[] = [];
    for (const descriptor of descriptors) {
        try {
            const record = await store.readGeneration(projectId, descriptor.generation, 67108864, signal);
            if (record === null || record.revision !== descriptor.revision || record.hash !== descriptor.hash
                || await sha256ProjectBytes(record.bytes, sha256Adapter) !== descriptor.hash)
                throw new Error("workspace checkpoint descriptor mismatch");
            try {
                const packageV2 = await decodeProjectPackageV2(record
                    .bytes, sha256Adapter), project = await reconstructProjectEnvelopeV1(packageV2.migrationPlan, sha256Adapter);
                if (project.projectId !== projectId || project.revision !== descriptor.revision)
                    throw new Error();
                const context = Object.freeze({ format: "AXIOMV2CONTEXT1" as const, projectId,
                    projectRevision: project.revision, blobGeneration: packageV2.migrationPlan.blobs.length,
                    buildSettings: packageV2.manifest.buildSettings, referenceClosure: packageV2.referenceClosure });
                return Object.freeze({ project, context, hash: descriptor.hash, generation: descriptor.generation,
                    sourceSchemaVersion: 2 as const, diagnostics: Object.freeze(diagnostics) });
            }
            catch (failure) {
                if (failure instanceof DOMException && failure.name === "AbortError")
                    throw failure;
                const project = decodeProjectFile(record.bytes);
                if (project.projectId !== projectId || project.revision !== descriptor.revision)
                    throw new Error();
                return Object.freeze({ project, context: null, hash: descriptor.hash, generation: descriptor.generation,
                    sourceSchemaVersion: 1 as const, diagnostics: Object.freeze(diagnostics) });
            }
        }
        catch (failure) {
            if (failure instanceof DOMException && failure.name === "AbortError")
                throw failure;
            diagnostics.push(Object.freeze({ generation: descriptor.generation,
                reason: "checkpoint verification failed" as const }));
        }
    }
    throw new TypeError("no head-consistent workspace checkpoint could be verified");
}
/** AX-PRJ-046 */
export async function restoreProjectBlobStore(store:
IndexedDbProjectStore, envelopeValue: unknown, sha256Adapter: ProjectSha256Adapter, signal?: AbortSignal): Promise<ProjectBlobStore> {
    if (typeof sha256Adapter !== "function" || store.closed)
        throw new TypeError("project blob restore dependencies are invalid");
    const envelope = validateProjectEnvelope(envelopeValue), candidate = createProjectBlobStore(262144, 1073741824);
    try {
        for (const descriptor of envelope.blobs) {
            if (signal?.aborted)
                throw new DOMException("project blob restore aborted", "AbortError");
            const stored = await store.readBlob(envelope.projectId, descriptor.sha256, descriptor.byteLength, signal);
            if (stored === null || stored.byteLength !== descriptor.byteLength || stored.mime !== descriptor.mime)
                throw new Error("project blob sidecar is missing or inconsistent");
            const actual = await publishProjectBlob(candidate, candidate.generation, stored.bytes, stored.mime, sha256Adapter);
            if (actual !== descriptor.sha256)
                throw new Error("project blob sidecar digest mismatch");
        }
        return candidate;
    }
    catch (error) {
        destroyProjectBlobStore(candidate);
        throw error;
    }
}
