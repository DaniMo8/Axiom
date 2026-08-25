export type AssetSha256Adapter = (bytes: Uint8Array) => Promise<ArrayBuffer | Uint8Array>;
export interface AssetSourceStore {
    readonly sourceCount: number;
    readonly retainedBytes: number;
    readonly leaseCount: number;
    readonly maximumSources: number;
    readonly byteBudget: number;
    readonly closed: boolean;
}
export interface AssetSourceLease {
    readonly verifiedHash: string;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface SourceEntry {
    readonly hash: string;
    readonly bytes: Uint8Array;
    references: number;
}
interface SourceStoreState {
    readonly maximumSources: number;
    readonly byteBudget: number;
    readonly sources: Map<string, SourceEntry>;
    readonly leases: Set<SourceLeaseState>;
    retainedBytes: number;
    closed: boolean;
}
interface SourceLeaseState {
    readonly store: SourceStoreState;
    readonly entry: SourceEntry;
    closed: boolean;
}
const MAXIMUM_SOURCE_BYTES = 268435456;
const storeStates = new WeakMap<AssetSourceStore, SourceStoreState>();
const leaseStates = new WeakMap<AssetSourceLease, SourceLeaseState>();
function requireAssetSourceStore(store: AssetSourceStore): SourceStoreState {
    const state = storeStates.get(store);
    if (state === undefined || !Object.isFrozen(store) || state.closed) {
        throw new TypeError("asset source store is closed or foreign");
    }
    return state;
}
function requireAssetSourceLease(lease: AssetSourceLease): SourceLeaseState {
    const state = leaseStates.get(lease);
    if (state === undefined || !Object.isFrozen(lease) || state.closed || state.store.closed
        || state.entry.references < 1 || state.store.sources.get(state.entry.hash) !== state.entry
        || !state.store.leases.has(state)) {
        throw new TypeError("asset source lease is closed or foreign");
    }
    return state;
}
function assetDigestHex(digest: Uint8Array): string {
    let result = "";
    for (let index = 0; index < digest.length; index += 1)
        result += digest[index]!.toString(16).padStart(2, "0");
    return result;
}
function requireSourceBytes(bytes: Uint8Array): void {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 1 || bytes.byteLength > MAXIMUM_SOURCE_BYTES) {
        throw new RangeError("asset source bytes are invalid");
    }
}
function bytesEqual(left: Uint8Array, right: Uint8Array): boolean {
    if (left.byteLength !== right.byteLength)
        return false;
    for (let index = 0; index < left.byteLength; index += 1)
        if (left[index] !== right[index])
            return false;
    return true;
}
function createLease(state: SourceStoreState, entry: SourceEntry): AssetSourceLease {
    const leaseState: SourceLeaseState = { store: state, entry, closed: false };
    let facade: AssetSourceLease;
    facade = Object.freeze(Object.defineProperties({}, {
        verifiedHash: { enumerable: true, get: () => leaseState.closed || state.closed ? "" : entry.hash },
        byteLength: { enumerable: true, get: () => leaseState.closed || state.closed ? 0 : entry.bytes.byteLength },
        closed: { enumerable: true, get: () => leaseState.closed || state.closed },
    })) as AssetSourceLease;
    leaseStates.set(facade, leaseState);
    state.leases.add(leaseState);
    return facade;
}
/** AX-ADB-005 */
export async function sha256AssetBytes(bytes: Uint8Array, adapter: AssetSha256Adapter): Promise<string> {
    requireSourceBytes(bytes);
    if (typeof adapter !== "function")
        throw new TypeError("asset digest adapter is invalid");
    const adapterInput = bytes.slice();
    const output = await adapter(adapterInput);
    let digest: Uint8Array;
    if (output instanceof Uint8Array) {
        if (output.byteLength !== 32 || output.byteOffset !== 0 || output.buffer.byteLength !== 32) {
            throw new RangeError("asset digest view is invalid");
        }
        digest = output.slice();
    }
    else if (output instanceof ArrayBuffer) {
        if (output.byteLength !== 32)
            throw new RangeError("asset digest length is invalid");
        digest = new Uint8Array(output.slice(0));
    }
    else {
        throw new TypeError("asset digest output is invalid");
    }
    return assetDigestHex(digest);
}
/** AX-ADB-006 */
export function createAssetSourceStore(maximumSources: number, byteBudget: number): AssetSourceStore {
    if (!Number.isInteger(maximumSources) || maximumSources < 1 || maximumSources > 4096
        || !Number.isSafeInteger(byteBudget) || byteBudget < 1 || byteBudget > 1073741824) {
        throw new RangeError("asset source store limits are invalid");
    }
    const state: SourceStoreState = {
        maximumSources, byteBudget, sources: new Map(), leases: new Set(), retainedBytes: 0, closed: false,
    };
    let facade: AssetSourceStore;
    facade = Object.freeze(Object.defineProperties({}, {
        sourceCount: { enumerable: true, get: () => state.closed ? 0 : state.sources.size },
        retainedBytes: { enumerable: true, get: () => state.closed ? 0 : state.retainedBytes },
        leaseCount: { enumerable: true, get: () => state.closed ? 0 : state.leases.size },
        maximumSources: { enumerable: true, value: maximumSources },
        byteBudget: { enumerable: true, value: byteBudget },
        closed: { enumerable: true, get: () => state.closed },
    })) as AssetSourceStore;
    storeStates.set(facade, state);
    return facade;
}
/** AX-ADB-007 */
export async function acquireAssetSource(store: AssetSourceStore, bytes: Uint8Array, adapter: AssetSha256Adapter): Promise<AssetSourceLease> {
    const initialState = requireAssetSourceStore(store);
    requireSourceBytes(bytes);
    const ownedBytes = bytes.slice();
    const hash = await sha256AssetBytes(ownedBytes, adapter);
    const state = requireAssetSourceStore(store);
    if (state !== initialState)
        throw new TypeError("asset source store ownership changed");
    const existing = state.sources.get(hash);
    if (existing !== undefined) {
        if (!bytesEqual(existing.bytes, ownedBytes))
            throw new Error("asset source digest collision");
        existing.references += 1;
        return createLease(state, existing);
    }
    if (state.sources.size >= state.maximumSources || ownedBytes.byteLength > state.byteBudget - state.retainedBytes) {
        throw new RangeError("asset source store capacity exceeded");
    }
    const entry: SourceEntry = { hash, bytes: ownedBytes, references: 1 };
    state.sources.set(hash, entry);
    state.retainedBytes += ownedBytes.byteLength;
    return createLease(state, entry);
}
/** AX-ADB-008 */
export function copyAssetSourceBytes(lease: AssetSourceLease): Uint8Array {
    return requireAssetSourceLease(lease).entry.bytes.slice();
}
/** AX-ADB-009 */
export function releaseAssetSource(lease: AssetSourceLease): void {
    const state = leaseStates.get(lease);
    if (state === undefined || !Object.isFrozen(lease))
        throw new TypeError("asset source lease is foreign");
    if (state.closed)
        return;
    if (state.store.closed || state.entry.references < 1 || !state.store.leases.has(state)
        || state.store.sources.get(state.entry.hash) !== state.entry) {
        throw new TypeError("asset source lease ownership is invalid");
    }
    state.closed = true;
    state.store.leases.delete(state);
    state.entry.references -= 1;
    if (state.entry.references === 0) {
        state.store.sources.delete(state.entry.hash);
        state.store.retainedBytes -= state.entry.bytes.byteLength;
    }
}
/** AX-ADB-010 */
export function destroyAssetSourceStore(store: AssetSourceStore): void {
    const state = storeStates.get(store);
    if (state === undefined || !Object.isFrozen(store))
        throw new TypeError("asset source store is foreign");
    if (state.closed)
        return;
    state.closed = true;
    for (const lease of state.leases)
        lease.closed = true;
    state.leases.clear();
    state.sources.clear();
    state.retainedBytes = 0;
}
