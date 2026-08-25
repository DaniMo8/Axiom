import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
export interface ProjectBlobRecord {
    readonly sha256: string;
    readonly byteLength: number;
    readonly mime: string;
}
export interface ProjectBlobStoreSnapshot {
    readonly generation: number;
    readonly byteLength: number;
    readonly blobs: readonly ProjectBlobRecord[];
}
export interface ProjectBlobStore {
    readonly generation: number;
    readonly blobCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface BlobState {
    readonly bytes: Uint8Array;
    readonly mime: string;
}
interface StoreState {
    readonly maximumBlobs: number;
    readonly byteBudget: number;
    readonly blobs: Map<string, BlobState>;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<ProjectBlobStore, StoreState>();
const DIGEST = /^[0-9a-f]{64}$/u;
const MIME = /^[a-z0-9][a-z0-9!#$&^_.+-]{0,62}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,62}$/u;
function requireStore(store: ProjectBlobStore): StoreState {
    const state = states.get(store);
    if (state === undefined || !Object.isFrozen(store) || state.closed)
        throw new TypeError("project blob store is closed or foreign");
    return state;
}
/** AX-PRJ-032 */
export function createProjectBlobStore(maximumBlobs: number, byteBudget: number): ProjectBlobStore {
    if (!Number.isInteger(maximumBlobs) || maximumBlobs < 1 || maximumBlobs > 262144
        || !Number.isSafeInteger(byteBudget) || byteBudget < 0 || byteBudget > 1073741824)
        throw new RangeError("project blob store limits are invalid");
    const state: StoreState = { maximumBlobs, byteBudget, blobs: new Map(), generation: 0, byteLength: 0, closed: false };
    let owner: ProjectBlobStore;
    owner = Object.freeze(Object.defineProperties({}, {
        generation: { enumerable: true, get: () => state.closed ? 0 : state.generation },
        blobCount: { enumerable: true, get: () => state.closed ? 0 : state.blobs.size },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed },
    })) as ProjectBlobStore;
    states.set(owner, state);
    return owner;
}
/** AX-PRJ-033 */
export async function publishProjectBlob(store:
ProjectBlobStore, expectedGeneration: number, bytes: Uint8Array, mime: string, adapter: ProjectSha256Adapter): Promise<string> {
    const initial = requireStore(store);
    if (!Number.isSafeInteger(expectedGeneration) || expectedGeneration !== initial.generation
        || !(bytes instanceof Uint8Array) || bytes.byteLength > 268435456
        || typeof mime !== "string" || !MIME.test(mime) || typeof adapter !== "function")
        throw new RangeError("project blob publication input is invalid");
    const candidate = bytes.slice(), sha256 = await sha256ProjectBytes(candidate, adapter);
    const state = requireStore(store);
    if (state !== initial || state.generation !== expectedGeneration)
        throw new RangeError("project blob publication is stale");
    const prior = state.blobs.get(sha256);
    if (prior !== undefined) {
        if (prior.mime !== mime || prior.bytes.length !== candidate.length
            || prior.bytes.some((value, index) => value !== candidate[index]))
            throw new Error("project blob digest collision or MIME mismatch");
        return sha256;
    }
    if (state.blobs.size >= state.maximumBlobs || state.byteLength + candidate.byteLength > state.byteBudget
        || state.generation === Number.MAX_SAFE_INTEGER)
        throw new RangeError("project blob store capacity is exceeded");
    state.blobs.set(sha256, { bytes: candidate, mime });
    state.byteLength += candidate.byteLength;
    state.generation += 1;
    return sha256;
}
/** AX-PRJ-034 */
export function copyProjectBlob(store: ProjectBlobStore, sha256: string): Uint8Array {
    const state = requireStore(store);
    if (typeof sha256 !== "string" || !DIGEST.test(sha256))
        throw new RangeError("project blob digest is invalid");
    const blob = state.blobs.get(sha256);
    if (blob === undefined)
        throw new RangeError("project blob is missing");
    return blob.bytes.slice();
}
/** AX-PRJ-035 */
export function readProjectBlobStoreSnapshot(store: ProjectBlobStore): ProjectBlobStoreSnapshot {
    const state = requireStore(store);
    const blobs = [...state.blobs].sort(([left], [right]) => left < right ? -1 : 1)
        .map(([sha256, blob]) => Object.freeze({ sha256, byteLength: blob.bytes.length, mime: blob.mime }));
    return Object.freeze({ generation: state.generation, byteLength: state.byteLength, blobs: Object.freeze(blobs) });
}
/** AX-PRJ-036 */
export function destroyProjectBlobStore(store: ProjectBlobStore): void {
    const state = states.get(store);
    if (state === undefined || !Object.isFrozen(store))
        throw new TypeError("project blob store is foreign");
    if (state.closed)
        return;
    state.blobs.clear();
    state.byteLength = 0;
    state.generation = 0;
    state.closed = true;
}
