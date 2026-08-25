export interface PlayComponentFork {
    readonly length: number;
    readonly pageSize: number;
    readonly touchedPages: number;
    readonly touchedBytes: number;
    readonly closed: boolean;
}
interface ForkState {
    source: Float32Array | null;
    pages: (Float32Array | null)[];
    readonly pageSize: number;
    touchedPages: number;
    touchedBytes: number;
    closed: boolean;
}
const forkStates = new WeakMap<PlayComponentFork, ForkState>();
function requirePlayComponentFork(fork: PlayComponentFork): ForkState {
    const state = forkStates.get(fork);
    if (state === undefined || state.closed || state.source === null || !Object.isFrozen(fork))
        throw new TypeError("Play component fork is closed or foreign");
    return state;
}
/** AX-EDT-006 */
export function createPlayComponentFork(source: Float32Array, pageSize: number): PlayComponentFork {
    if (!(source instanceof Float32Array) || source.length < 1 || source.length > 12000000
        || !Number.isInteger(pageSize) || pageSize < 16 || pageSize > 4096 || (pageSize & (pageSize - 1)) !== 0)
        throw new RangeError("Play component fork input is invalid");
    for (let index = 0; index < source.length; index += 1)
        if (!Number.isFinite(source[index]))
            throw new RangeError("Play component source is non-finite");
    const state: ForkState = { source, pages: new Array<Float32Array | null>(Math.ceil(source.length / pageSize)).fill(null),
        pageSize, touchedPages: 0, touchedBytes: 0, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, {
        length: { enumerable: true, value: source.length }, pageSize: { enumerable: true, value: pageSize },
        touchedPages: { enumerable: true, get: () => state.touchedPages },
        touchedBytes: { enumerable: true, get: () => state.touchedBytes },
        closed: { enumerable: true, get: () => state.closed },
    })) as PlayComponentFork;
    forkStates.set(facade, state);
    return facade;
}
/** AX-EDT-007 */
export function readPlayComponentValue(fork: PlayComponentFork, index: number): number {
    const state = requirePlayComponentFork(fork), source = state.source!;
    if (!Number.isInteger(index) || index < 0 || index >= source.length)
        throw new RangeError("Play component read index is invalid");
    const page = state.pages[Math.floor(index / state.pageSize)] ?? null;
    return page === null ? source[index]! : page[index % state.pageSize]!;
}
/** AX-EDT-008 */
export function writePlayComponentValue(fork: PlayComponentFork, index: number, value: number): number {
    const state = requirePlayComponentFork(fork), source = state.source!;
    if (!Number.isInteger(index) || index < 0 || index >= source.length || !Number.isFinite(value))
        throw new RangeError("Play component write input is invalid");
    const rounded = Math.fround(value), pageIndex = Math.floor(index / state.pageSize);
    let page = state.pages[pageIndex] ?? null;
    if (page === null) {
        const start = pageIndex * state.pageSize;
        page = source.slice(start, Math.min(start + state.pageSize, source.length));
        state.pages[pageIndex] = page;
        state.touchedPages += 1;
        state.touchedBytes += page.byteLength;
    }
    page[index % state.pageSize] = rounded;
    return rounded;
}
/** AX-EDT-009 */
export function destroyPlayComponentFork(fork: PlayComponentFork): void {
    const state = forkStates.get(fork);
    if (state === undefined || !Object.isFrozen(fork))
        throw new TypeError("Play component fork is foreign");
    if (!state.closed) {
        state.closed = true;
        state.source = null;
        state.pages = [];
        state.touchedPages = 0;
        state.touchedBytes = 0;
    }
}
