export interface StateHashTree {
    readonly pageCount: number;
    readonly closed: boolean;
}
export interface StateHashTreeSnapshot {
    readonly pageCount: number;
    readonly pageBytes: number;
    readonly generation: number;
    readonly rootLaneA: number;
    readonly rootLaneB: number;
    readonly treeBytes: number;
    readonly closed: boolean;
}
export interface StateDifference {
    readonly pageIndex: number | null;
    readonly digestComparisons: number;
    readonly pageByteComparisons: number;
}
interface TreeState {
    pages: Uint8Array[] | null;
    laneA: Uint32Array | null;
    laneB: Uint32Array | null;
    readonly leafBase: number;
    pageBytes: number;
    generation: number;
    closed: boolean;
}
const trees = new WeakMap<StateHashTree, TreeState>();
function requireStateHashTree(owner: StateHashTree): TreeState {
    const state = trees.get(owner);
    if (state === undefined || state.closed
        || !Object.isFrozen(owner) || state.pages === null || state.laneA === null || state.laneB === null)
        throw new TypeError("state hash tree is closed or foreign");
    return state;
}
function hashStatePage(bytes: Uint8Array, seed: number): number {
    let hash = seed;
    for (let shift = 0; shift < 32; shift += 8)
        hash = Math.imul(hash ^ (bytes.byteLength >>> shift & 255), 16777619) >>> 0;
    for (const byte of bytes)
        hash = Math.imul(hash ^ byte, 16777619) >>> 0;
    return hash;
}
function mixStateHash(left: number, right: number, seed: number): number {
    let hash = seed;
    for (const word of [left, right])
        for (let shift = 0; shift < 32; shift += 8)
            hash = Math.imul(hash ^ (word >>> shift & 255), 16777619) >>> 0;
    return hash;
}
function equalStateBytes(left: Uint8Array, right: Uint8Array): boolean {
    if (left.byteLength !== right.byteLength)
        return false;
    for (let index = 0; index < left.byteLength; index += 1)
        if (left[index] !== right[index])
            return false;
    return true;
}
function rebuildStateHashPath(state: TreeState, pageIndex: number): void {
    let node = state.leafBase + pageIndex;
    state.laneA![node] = hashStatePage(state.pages![pageIndex]!, 2166136261);
    state.laneB![node] = hashStatePage(state.pages![pageIndex]!, 2246822507);
    while (node > 1) {
        node >>>= 1;
        state.laneA![node] = mixStateHash(state.laneA![node << 1]!, state.laneA![node << 1 | 1]!, 3266489909);
        state.laneB![node] = mixStateHash(state.laneB![node << 1]!, state.laneB![node << 1 | 1]!, 668265263);
    }
}
function copyStatePages(pages: readonly Uint8Array[]): {
    pages: Uint8Array[];
    bytes: number;
    leafBase: number;
} {
    if (!Array.isArray(pages)
        || !Object.isFrozen(pages) || pages.length < 1 || pages.length > 65536)
        throw new TypeError("state hash pages are invalid");
    const copied: Uint8Array[] = [], buffers = new Set<ArrayBufferLike>();
    let bytes = 0, leafBase = 1;
    while (leafBase < pages.length)
        leafBase <<= 1;
    for (let index = 0; index < pages.length; index += 1) {
        if (!(index in pages))
            throw new TypeError("state hash page list is sparse");
        const page = pages[index];
        if (!(page instanceof Uint8Array) || page.byteLength > 1048576 || buffers.has(page.buffer))
            throw new RangeError("state hash page is invalid");
        buffers.add(page.buffer);
        bytes += page.byteLength;
        if (bytes > 8388608)
            throw new RangeError("state hash page budget exceeded");
        copied.push(page.slice());
    }
    if (bytes + leafBase * 16 + pages.length * 16 > 16777216)
        throw new RangeError("state hash tree budget exceeded");
    return { pages: copied, bytes, leafBase };
}
/** AX-DIA-010 */
export function createStateHashTree(pages: readonly Uint8Array[]): StateHashTree {
    const copied = copyStatePages(pages), laneA = new Uint32Array(copied.leafBase * 2), laneB = new Uint32Array(copied.leafBase * 2);
    let state: TreeState;
    const owner = Object.freeze(Object.defineProperties({}, {
        pageCount: { enumerable: true, value: copied.pages.length }, closed: { enumerable: true, get: () => state.closed }
    })) as StateHashTree;
    state = { pages: copied.pages, laneA, laneB, leafBase: copied.leafBase, pageBytes: copied.bytes, generation: 1, closed: false };
    trees.set(owner, state);
    for (let index = 0; index < owner.pageCount; index += 1)
        rebuildStateHashPath(state, index);
    return owner;
}
/** AX-DIA-011 */
export function replaceStateHashPage(owner: StateHashTree, pageIndex: number, bytes: Uint8Array): boolean {
    const state = requireStateHashTree(owner);
    if (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= owner.pageCount || !(bytes instanceof Uint8Array) || bytes.byteLength > 1048576)
        throw new RangeError("state hash replacement is invalid");
    const candidate = bytes.slice(), previous = state.pages![pageIndex]!;
    if (equalStateBytes(previous, candidate))
        return false;
    const nextBytes = state.pageBytes - previous.byteLength + candidate.byteLength;
    if (nextBytes > 8388608)
        throw new RangeError("state hash page budget exceeded");
    state.pages![pageIndex] = candidate;
    state.pageBytes = nextBytes;
    rebuildStateHashPath(state, pageIndex);
    state.generation = state.generation === 4294967295 ? 1 : state.generation + 1;
    return true;
}
/** AX-DIA-012 */
export function locateFirstStateDifference(left: StateHashTree, right: StateHashTree): StateDifference {
    const leftState = requireStateHashTree(left), rightState = requireStateHashTree(right);
    if (left.pageCount !== right.pageCount)
        throw new RangeError("state hash page counts differ");
    let digestComparisons = 1, pageByteComparisons = 0;
    if (leftState.laneA![1] === rightState.laneA![1]
        && leftState.laneB![1] === rightState.laneB![1]) {
        for (let index = 0; index < left.pageCount; index += 1) {
            pageByteComparisons += 1;
            if (!equalStateBytes(leftState.pages![index]!, rightState.pages![index]!))
                return Object.freeze({ pageIndex: index, digestComparisons,
                    pageByteComparisons });
        }
        return Object.freeze({ pageIndex: null, digestComparisons, pageByteComparisons });
    }
    let node = 1;
    while (node < leftState.leafBase) {
        const child = node << 1;
        digestComparisons += 1;
        if (leftState.laneA![child] !== rightState.laneA![child] || leftState.laneB![child] !== rightState.laneB![child])
            node = child;
        else
            node = child | 1;
    }
    const candidate = node - leftState.leafBase;
    if (candidate < left.pageCount) {
        pageByteComparisons += 1;
        if (!equalStateBytes(leftState.pages![candidate]!, rightState.pages![candidate]!))
            return Object.freeze({ pageIndex: candidate,
                digestComparisons, pageByteComparisons });
    }
    for (let index = 0; index < left.pageCount; index += 1) {
        pageByteComparisons += 1;
        if (!equalStateBytes(leftState.pages![index]!, rightState.pages![index]!))
            return Object.freeze({ pageIndex: index, digestComparisons,
                pageByteComparisons });
    }
    return Object.freeze({ pageIndex: null, digestComparisons, pageByteComparisons });
}
/** AX-DIA-013 */
export function readStateHashTreeSnapshot(owner: StateHashTree): StateHashTreeSnapshot {
    const state = requireStateHashTree(owner);
    return Object.freeze({ pageCount: owner.pageCount, pageBytes: state.pageBytes, generation: state.generation, rootLaneA: state.laneA![1]!,
        rootLaneB: state.laneB![1]!, treeBytes: state.laneA!.byteLength + state.laneB!.byteLength, closed: state.closed });
}
/** AX-DIA-014 */
export function copyStateHashPage(owner: StateHashTree, pageIndex: number, output: Uint8Array): number {
    const state = requireStateHashTree(owner);
    if (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= owner.pageCount || !(output instanceof Uint8Array)
        || output.byteLength !== state.pages![pageIndex]!.byteLength || output.buffer === state.pages![pageIndex]!.buffer)
        throw new RangeError("state hash page output is invalid");
    output.set(state.pages![pageIndex]!);
    return output.byteLength;
}
/** AX-DIA-015 */
export function destroyStateHashTree(owner: StateHashTree): void {
    const state = trees.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("state hash tree is foreign");
    if (state.closed)
        return;
    state.pages = null;
    state.laneA = null;
    state.laneB = null;
    state.pageBytes = 0;
    state.closed = true;
}
