import type { ProjectCheckpointGeneration, ProjectCheckpointHead } from "../project/project-checkpoint-selection.ts";
import type { ProjectPersistenceAdapter } from "../project/project-checkpoint-commit.ts";
import type { ProjectFenceCompareAndSwap, ProjectWriterFence } from "../project/project-writer-fence.ts";
const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const digest = /^[0-9a-f]{64}$/u, token = /^[0-9a-f]{32}$/u, databaseNamePattern = /^[\x20-\x7e]{1,64}$/u;
const STORE_NAMES = ["generations", "heads", "leases"] as const;
class ProjectFenceError extends Error {
    constructor() { super("project writer fence is stale"); this.name = "ProjectFenceError"; }
}
export interface IndexedDbProjectStore {
    readonly strictDurability: boolean;
    readonly closed: boolean;
    readHead(projectId: string, signal?: AbortSignal): Promise<ProjectCheckpointHead | null>;
    readGeneration(projectId: string, generation: number, maximumBytes: number, signal?: AbortSignal): Promise<ProjectCheckpointGeneration | null>;
    readFence(projectId: string, signal?: AbortSignal): Promise<ProjectWriterFence | null>;
    readBlob(projectId: string, sha256: string, maximumBytes: number, signal?: AbortSignal): Promise<Readonly<{
        sha256: string;
        byteLength: number;
        mime: string;
        bytes: Uint8Array;
    }> | null>;
    compareAndSwapFence: ProjectFenceCompareAndSwap;
}
interface StoreState {
    readonly db: IDBDatabase;
    closed: boolean;
    strictDurability: boolean;
}
const stores = new WeakMap<IndexedDbProjectStore, StoreState>();
function indexedObject(value: unknown, label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
        || Object.getOwnPropertySymbols(value).length !== 0)
        throw new TypeError(`${label} must be a plain object`);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (Object.values(descriptors).some(entry => !("value" in entry) || !entry.enumerable))
        throw new TypeError(`${label} has invalid properties`);
    return value as Record<string, unknown>;
}
function indexedExact(value: Record<string, unknown>, keys: readonly string[], label: string): void {
    const actual = Object.keys(value).sort(), expected = [...keys].sort();
    if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index]))
        throw new TypeError(`${label} fields are invalid`);
}
function indexedText(value: unknown, label: string, pattern: RegExp): string {
    if (typeof value !== "string" || !pattern.test(value))
        throw new TypeError(`${label} is invalid`);
    return value;
}
function indexedInteger(value: unknown, label: string, minimum: number, maximum: number): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum || value > maximum)
        throw new RangeError(`${label} is invalid`);
    return value;
}
function cloneIndexedBytes(value: unknown, minimum: number, maximum: number, label: string): Uint8Array {
    if (!(value instanceof Uint8Array) || value.byteLength < minimum || value.byteLength > maximum
        || value.buffer.byteLength < value.byteOffset + value.byteLength)
        throw new RangeError(`${label} is invalid`);
    return value.slice();
}
function requireIndexedStore(value: IndexedDbProjectStore): StoreState {
    const state = stores.get(value);
    if (state === undefined || state.closed || !Object.isFrozen(value))
        throw new TypeError("IndexedDB project store is closed or foreign");
    return state;
}
function requestPromise<T>(request: IDBRequest<T>, signal: AbortSignal | undefined, label: string): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        let settled = false;
        const cleanup = () => signal?.removeEventListener("abort", abort);
        const finish = (callback: () => void) => {
            if (!settled) {
                settled = true;
                cleanup();
                callback();
            }
        };
        const abort = () => finish(() => reject(new DOMException(`${label} aborted`, "AbortError")));
        request.addEventListener("success", () => finish(() => resolve(request.result)), { once: true });
        request.addEventListener("error", () => finish(() => reject(new DOMException(`${label} failed`, "UnknownError"))), { once: true });
        signal?.addEventListener("abort", abort, { once: true });
        if (signal?.aborted)
            abort();
    });
}
function transactionPromise(transaction: IDBTransaction, signal: AbortSignal | undefined, label: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
        let settled = false;
        const cleanup = () => signal?.removeEventListener("abort", abort);
        const finish = (callback: () => void) => {
            if (!settled) {
                settled = true;
                cleanup();
                callback();
            }
        };
        const abort = () => {
            try {
                transaction.abort();
            }
            catch (_failure) { /* already settled */ }
            finish(() => reject(new DOMException(`${label} aborted`, "AbortError")));
        };
        transaction.addEventListener("complete", () => finish(resolve), { once: true });
        transaction.addEventListener("abort", () => finish(() => reject(new DOMException(`${label} aborted`, "AbortError"))), { once: true });
        transaction.addEventListener("error", () => finish(() => reject(new DOMException(`${label} failed`, "UnknownError"))), { once: true });
        signal?.addEventListener("abort", abort, { once: true });
        if (signal?.aborted)
            abort();
    });
}
function openProjectTransaction(state: StoreState, names: readonly string[], mode: IDBTransactionMode, signal?: AbortSignal): {
    transaction: IDBTransaction;
    strict: boolean;
} {
    if (state.closed || signal?.aborted)
        throw new DOMException("project transaction aborted", "AbortError");
    if (mode === "readonly")
        return { transaction: state.db.transaction(names, mode), strict: state.strictDurability };
    try {
        const transaction = state.db.transaction(names, mode, { durability: "strict" });
        state.strictDurability = true;
        return { transaction, strict: true };
    }
    catch (failure) {
        if (!(failure instanceof TypeError))
            throw failure;
        state.strictDurability = false;
        return { transaction: state.db.transaction(names, mode), strict: false };
    }
}
function storedHead(value: unknown, projectId: string): ProjectCheckpointHead | null {
    if (value === undefined || value === null)
        return null;
    const source = indexedObject(value, "stored head");
    indexedExact(source, ["projectId", "currentGeneration", "currentRevision",
        "currentHash", "previousGeneration", "previousRevision", "previousHash"], "stored head");
    if (indexedText(source["projectId"], "stored head projectId", uuidV7) !== projectId)
        throw new TypeError("stored head project mismatch");
    const allNull = source["previousGeneration"] === null && source["previousRevision"] === null && source["previousHash"] === null;
    const anyNull = source["previousGeneration"] === null || source["previousRevision"] === null || source["previousHash"] === null;
    if (!allNull && anyNull)
        throw new TypeError("stored previous head is incomplete");
    return Object.freeze({ projectId, currentGeneration: indexedInteger(source["currentGeneration"], "current generation", 0, Number.MAX_SAFE_INTEGER),
        currentRevision: indexedInteger(source["currentRevision"], "current revision", 0, Number.MAX_SAFE_INTEGER),
        currentHash: indexedText(source["currentHash"], "current hash", digest),
        previousGeneration: allNull ? null : indexedInteger(source["previousGeneration"], "previous generation", 0, Number.MAX_SAFE_INTEGER),
        previousRevision: allNull ? null : indexedInteger(source["previousRevision"], "previous revision", 0, Number.MAX_SAFE_INTEGER),
        previousHash: allNull ? null : indexedText(source["previousHash"], "previous hash", digest) });
}
function storedGeneration(value: unknown, projectId: string, expectedGeneration: number, maximumBytes: number): ProjectCheckpointGeneration | null {
    if (value === undefined || value === null)
        return null;
    const source = indexedObject(value, "stored generation");
    indexedExact(source, ["projectId", "generation", "revision", "hash", "bytes"], "stored generation");
    if (indexedText(source["projectId"], "generation projectId", uuidV7) !== projectId
        || indexedInteger(source["generation"], "generation", 0, Number.MAX_SAFE_INTEGER) !== expectedGeneration)
        throw new TypeError("stored generation identity mismatch");
    return { generation: expectedGeneration, revision: indexedInteger(source["revision"], "generation revision", 0, Number.MAX_SAFE_INTEGER),
        hash: indexedText(source["hash"], "generation hash", digest), bytes: cloneIndexedBytes(source["bytes"], 2, maximumBytes, "generation bytes") };
}
function storedFence(value: unknown, projectId: string): ProjectWriterFence | null {
    if (value === undefined || value === null)
        return null;
    const source = indexedObject(value, "stored fence");
    indexedExact(source, ["projectId", "ownerToken", "epoch", "expiresAt"], "stored fence");
    if (indexedText(source["projectId"], "fence projectId", uuidV7) !== projectId)
        throw new TypeError("stored fence project mismatch");
    return Object.freeze({ projectId, ownerToken: indexedText(source["ownerToken"], "fence owner token", token),
        epoch: indexedInteger(source["epoch"], "fence epoch", 1, Number.MAX_SAFE_INTEGER),
        expiresAt: indexedInteger(source["expiresAt"], "fence expiry", 0, Number.MAX_SAFE_INTEGER) });
}
function storedBlob(value: unknown, projectId: string, expectedSha256: string, maximumBytes: number): Readonly<{
    sha256: string;
    byteLength: number;
    mime: string;
    bytes: Uint8Array;
}> | null {
    if (value === undefined || value === null)
        return null;
    const source = indexedObject(value, "stored blob");
    indexedExact(source, ["projectId", "sha256", "byteLength", "mime", "bytes"], "stored blob");
    if (indexedText(source["projectId"], "blob projectId", uuidV7) !== projectId
        || indexedText(source["sha256"], "blob sha256", digest) !== expectedSha256)
        throw new TypeError("stored blob identity mismatch");
    const byteLength = indexedInteger(source["byteLength"], "blob byteLength", 0, 268435456);
    const mime = indexedText(source["mime"], "blob MIME", /^[a-z0-9][a-z0-9!#$&^_.+-]{0,62}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,62}$/u);
    const bytes = cloneIndexedBytes(source["bytes"], 0, maximumBytes, "blob bytes");
    if (bytes.byteLength !== byteLength)
        throw new RangeError("stored blob length mismatch");
    return Object.freeze({ sha256: expectedSha256, byteLength, mime, bytes });
}
function sameStoredHead(left: ProjectCheckpointHead | null, right: ProjectCheckpointHead | null): boolean {
    return left === null || right === null ? left === right : left.projectId === right.projectId
        && left.currentGeneration === right.currentGeneration && left.currentRevision === right.currentRevision
        && left.currentHash === right.currentHash && left.previousGeneration === right.previousGeneration
        && left.previousRevision === right.previousRevision && left.previousHash === right.previousHash;
}
function sameFence(left: ProjectWriterFence | null, right: ProjectWriterFence | null): boolean {
    return left === null || right === null ? left === right : left.projectId === right.projectId && left.ownerToken === right.ownerToken
        && left.epoch === right.epoch && left.expiresAt === right.expiresAt;
}
function requireWriterFence(stored: ProjectWriterFence | null, expected: ProjectWriterFence): void {
    if (stored === null || stored.projectId !== expected.projectId || stored.ownerToken !== expected.ownerToken || stored.epoch !== expected.epoch)
        throw new ProjectFenceError();
}
/** AX-PRJ-015 */
export async function openIndexedDbProjectStore(factory:
IDBFactory, databaseName: string, schemaVersion: 1, signal?: AbortSignal): Promise<IndexedDbProjectStore> {
    if (typeof factory?.open !== "function" || !databaseNamePattern.test(databaseName) || schemaVersion !== 1)
        throw new TypeError("IndexedDB project store input is invalid");
    if (signal?.aborted)
        throw new DOMException("database open aborted", "AbortError");
    const request = factory.open(databaseName, schemaVersion);
    request.addEventListener("upgradeneeded", event => {
        if ((event as IDBVersionChangeEvent).oldVersion !== 0) {
            request.transaction?.abort();
            return;
        }
        for (const name of STORE_NAMES)
            request.result.createObjectStore(name);
    });
    const db = await requestPromise(request, signal, "database open");
    const actualStores = Array.from(db.objectStoreNames).sort();
    if (db.version !== 1 || actualStores.length !== STORE_NAMES.length || actualStores.some((name, index) => name !== STORE_NAMES[index])) {
        db.close();
        throw new TypeError("IndexedDB project schema is invalid");
    }
    const state: StoreState = { db, closed: false, strictDurability: true };
    const readHead = async (projectIdValue: string, readSignal?: AbortSignal): Promise<ProjectCheckpointHead | null> => {
        const projectId = indexedText(projectIdValue, "projectId", uuidV7), owner = requireIndexedStore(facade);
        const { transaction } = openProjectTransaction(owner, ["heads"], "readonly", readSignal);
        const completion = transactionPromise(transaction, readSignal, "head read");
        const value = await requestPromise(transaction.objectStore("heads").get(projectId), readSignal, "head read");
        await completion;
        return storedHead(value, projectId);
    };
    const readGeneration = async (projectIdValue:
    string, generationValue: number, maximumBytesValue: number, readSignal?: AbortSignal): Promise<ProjectCheckpointGeneration | null> => {
        const projectId = indexedText(projectIdValue, "projectId", uuidV7);
        const generation = indexedInteger(generationValue, "generation", 0, Number.MAX_SAFE_INTEGER);
        const maximumBytes = indexedInteger(maximumBytesValue, "maximumBytes", 2, 67108864), owner = requireIndexedStore(facade);
        const { transaction } = openProjectTransaction(owner, ["generations"], "readonly", readSignal);
        const completion = transactionPromise(transaction, readSignal, "generation read");
        const request = transaction.objectStore("generations").get([projectId, generation]);
        const value = await requestPromise(request, readSignal, "generation read");
        await completion;
        return storedGeneration(value, projectId, generation, maximumBytes);
    };
    const compareAndSwapFence: ProjectFenceCompareAndSwap = async (projectIdValue, expectedValue, nextValue) => {
        const projectId = indexedText(projectIdValue, "projectId", uuidV7), expected = storedFence(expectedValue, projectId);
        const next = storedFence(nextValue, projectId);
        if (next === null)
            throw new TypeError("next fence is required");
        const owner = requireIndexedStore(facade), { transaction } = openProjectTransaction(owner, ["leases"], "readwrite");
        const completion = transactionPromise(transaction, undefined, "fence CAS"), store = transaction.objectStore("leases");
        const current = storedFence(await requestPromise(store.get(projectId), undefined, "fence read"), projectId);
        if (!sameFence(current, expected)) {
            await completion;
            return false;
        }
        await requestPromise(store.put(next, projectId), undefined, "fence write");
        await completion;
        return true;
    };
    const readFence = async (projectIdValue: string, readSignal?: AbortSignal): Promise<ProjectWriterFence | null> => {
        const projectId = indexedText(projectIdValue, "projectId", uuidV7), owner = requireIndexedStore(facade);
        const { transaction } = openProjectTransaction(owner, ["leases"], "readonly", readSignal);
        const completion = transactionPromise(transaction, readSignal, "fence read");
        const value = await requestPromise(transaction.objectStore("leases").get(projectId), readSignal, "fence read");
        await completion;
        return storedFence(value, projectId);
    };
    const readBlob = async (projectIdValue: string, sha256Value: string, maximumBytesValue: number, readSignal?: AbortSignal) => {
        const projectId = indexedText(projectIdValue, "projectId", uuidV7), sha256 = indexedText(sha256Value, "sha256", digest);
        const maximumBytes = indexedInteger(maximumBytesValue, "maximumBytes", 0, 268435456), owner = requireIndexedStore(facade);
        const { transaction } = openProjectTransaction(owner, ["generations"], "readonly", readSignal);
        const completion = transactionPromise(transaction, readSignal, "blob read");
        const value = await requestPromise(transaction.objectStore("generations").get([projectId, "blob", sha256]), readSignal, "blob read");
        await completion;
        return storedBlob(value, projectId, sha256, maximumBytes);
    };
    const facade = Object.freeze(Object.defineProperties({ readHead, readGeneration, readFence, readBlob, compareAndSwapFence }, {
        strictDurability: { enumerable: true, get: () => state.strictDurability }, closed: { enumerable: true, get: () => state.closed },
    })) as IndexedDbProjectStore;
    stores.set(facade, state);
    db.addEventListener("versionchange", () => {
        if (!state.closed) {
            state.closed = true;
            db.close();
        }
    });
    return facade;
}
/** AX-PRJ-016 */
export function bindIndexedDbProjectWriter(store: IndexedDbProjectStore, fenceValue: ProjectWriterFence): ProjectPersistenceAdapter {
    requireIndexedStore(store);
    const fence = storedFence(fenceValue, fenceValue.projectId);
    if (fence === null)
        throw new TypeError("writer fence is required");
    return Object.freeze({
        readHead: (projectId: string, signal?: AbortSignal) => store.readHead(projectId, signal),
        readGeneration: async (projectId: string, generation: number, maximumBytes: number, signal?: AbortSignal) => {
            const result = await store.readGeneration(projectId, generation, maximumBytes, signal);
            if (result === null)
                throw new TypeError("generation is absent");
            return result;
        },
        stageGeneration: async (record: ProjectCheckpointGeneration, signal?: AbortSignal) => {
            const generation = storedGeneration({ ...record, projectId: fence.projectId }, fence.projectId, record.generation, 67108864);
            if (generation === null)
                throw new TypeError("generation is required");
            const owner = requireIndexedStore(store), { transaction } = openProjectTransaction(owner, ["generations", "leases"], "readwrite", signal);
            const completion = transactionPromise(transaction, signal, "generation stage"), leaseStore = transaction.objectStore("leases");
            requireWriterFence(storedFence(await requestPromise(leaseStore.get(fence.projectId), signal, "fence read"), fence.projectId), fence);
            await requestPromise(transaction.objectStore("generations")
                .put({ ...generation, projectId: fence.projectId }, [fence.projectId, generation.generation]), signal, "generation stage");
            await completion;
        },
        publishHead: async (expectedValue: ProjectCheckpointHead | null, nextValue: ProjectCheckpointHead, signal?: AbortSignal) => {
            const expected = storedHead(expectedValue, fence.projectId), next = storedHead(nextValue, fence.projectId);
            if (next === null)
                throw new TypeError("new head is required");
            const owner = requireIndexedStore(store), { transaction } = openProjectTransaction(owner, ["heads", "leases"], "readwrite", signal);
            const completion = transactionPromise(transaction, signal, "head publication"), headStore = transaction.objectStore("heads");
            const stored = await requestPromise(transaction.objectStore("leases").get(fence.projectId), signal, "fence read");
            requireWriterFence(storedFence(stored, fence.projectId), fence);
            const current = storedHead(await requestPromise(headStore.get(fence.projectId), signal, "head read"), fence.projectId);
            if (!sameStoredHead(current, expected)) {
                await completion;
                return false;
            }
            await requestPromise(headStore.put(next, fence.projectId), signal, "head publication");
            await completion;
            return true;
        },
        cleanupGeneration: async (projectIdValue: string, generationValue: number, signal?: AbortSignal) => {
            const projectId = indexedText(projectIdValue, "projectId", uuidV7);
            if (projectId !== fence.projectId)
                throw new TypeError("cleanup project mismatch");
            const generation = indexedInteger(generationValue, "generation", 0, Number.MAX_SAFE_INTEGER), owner = requireIndexedStore(store);
            const { transaction } = openProjectTransaction(owner, ["heads", "generations", "leases"], "readwrite", signal);
            const completion = transactionPromise(transaction, signal, "generation cleanup");
            requireWriterFence(storedFence(await requestPromise(transaction.objectStore("leases").get(projectId), signal, "fence read"), projectId), fence);
            const head = storedHead(await requestPromise(transaction.objectStore("heads").get(projectId), signal, "head read"), projectId);
            if (head?.currentGeneration !== generation && head?.previousGeneration !== generation)
                await requestPromise(transaction.objectStore("generations").delete([projectId, generation]), signal, "generation cleanup");
            await completion;
        },
        stageBlob: async (projectIdValue:
        string, sha256Value: string, byteLengthValue: number, mimeValue: string, bytesValue: Uint8Array, signal?: AbortSignal) => {
            const projectId = indexedText(projectIdValue, "projectId", uuidV7);
            if (projectId !== fence.projectId)
                throw new TypeError("blob project mismatch");
            const sha256 = indexedText(sha256Value, "sha256", digest);
            const byteLength = indexedInteger(byteLengthValue, "blob byteLength", 0, 268435456);
            const mime = indexedText(mimeValue, "blob MIME", /^[a-z0-9][a-z0-9!#$&^_.+-]{0,62}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,62}$/u);
            const bytes = cloneIndexedBytes(bytesValue, 0, 268435456, "blob bytes");
            if (bytes.byteLength !== byteLength)
                throw new RangeError("blob length mismatch");
            const owner = requireIndexedStore(store), { transaction } = openProjectTransaction(owner, ["generations", "leases"], "readwrite", signal);
            const completion = transactionPromise(transaction, signal, "blob stage"), records = transaction.objectStore("generations");
            requireWriterFence(storedFence(await requestPromise(transaction.objectStore("leases").get(projectId), signal, "fence read"), projectId), fence);
            const key: IDBValidKey = [projectId, "blob", sha256];
            const priorValue = await requestPromise(records.get(key), signal, "blob read");
            const prior = storedBlob(priorValue, projectId, sha256, 268435456);
            if (prior !== null && (prior.byteLength !== byteLength || prior.mime !== mime
                || prior.bytes.some((value, index) => value !== bytes[index])))
                throw new TypeError("stored blob conflicts");
            if (prior === null)
                await requestPromise(records.put({ projectId, sha256, byteLength, mime, bytes }, key), signal, "blob stage");
            await completion;
        },
    });
}
/** AX-PRJ-017 */
export function closeIndexedDbProjectStore(store: IndexedDbProjectStore): void {
    const state = stores.get(store);
    if (state === undefined || !Object.isFrozen(store))
        throw new TypeError("IndexedDB project store is foreign");
    if (!state.closed) {
        state.closed = true;
        state.db.close();
    }
}
