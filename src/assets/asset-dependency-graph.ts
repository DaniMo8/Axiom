export interface AssetDependencyGraph {
    readonly nodeCount: number;
    readonly edgeCount: number;
    readonly closed: boolean;
}
interface GraphState {
    offsets: Uint32Array;
    dependencies: Uint32Array;
    reverseOffsets: Uint32Array;
    reverseEdges: Uint32Array;
    topological: Uint32Array;
    queue: Uint32Array;
    marks: Uint32Array;
    markGeneration: number;
    busy: boolean;
    closed: boolean;
}
const graphStates = new WeakMap<AssetDependencyGraph, GraphState>();
function requireAssetDependencyGraph(graph: AssetDependencyGraph): GraphState {
    const state = graphStates.get(graph);
    if (state === undefined || !Object.isFrozen(graph) || state.closed)
        throw new TypeError("asset dependency graph is closed or foreign");
    return state;
}
/** AX-ADB-001 */
export function createAssetDependencyGraph(nodeCount: number, offsets: Uint32Array, dependencies: Uint32Array): AssetDependencyGraph {
    if (!Number.isInteger(nodeCount) || nodeCount < 1 || nodeCount > 100000 || !(offsets instanceof Uint32Array)
        || offsets.length !== nodeCount + 1 || !(dependencies instanceof Uint32Array) || dependencies.length > 1000000
        || offsets[0] !== 0 || offsets[nodeCount] !== dependencies.length)
        throw new RangeError("asset dependency graph inputs are invalid");
    for (let node = 0; node < nodeCount; node += 1) {
        const begin = offsets[node]!, end = offsets[node + 1]!;
        if (begin > end || end > dependencies.length)
            throw new RangeError("asset dependency offsets are invalid");
        let previous = -1;
        for (let edge = begin; edge < end; edge += 1) {
            const dependency = dependencies[edge]!;
            if (dependency >= nodeCount || dependency === node || dependency <= previous)
                throw new RangeError("asset dependency edge is invalid");
            previous = dependency;
        }
    }
    const ownedOffsets = offsets.slice(), ownedDependencies = dependencies.slice(), reverseOffsets = new Uint32Array(nodeCount + 1);
    for (const dependency of ownedDependencies)
        reverseOffsets[dependency + 1] = reverseOffsets[dependency + 1]! + 1;
    for (let node = 0; node < nodeCount; node += 1)
        reverseOffsets[node + 1] = reverseOffsets[node + 1]! + reverseOffsets[node]!;
    const reverseEdges = new Uint32Array(dependencies.length), cursors = reverseOffsets.slice(0, nodeCount);
    for (let node = 0; node < nodeCount; node += 1)
        for (let edge = ownedOffsets[node]!; edge < ownedOffsets[node + 1]!; edge += 1) {
            const dependency = ownedDependencies[edge]!;
            reverseEdges[cursors[dependency]!] = node;
            cursors[dependency] = cursors[dependency]! + 1;
        }
    const remaining = new Uint32Array(nodeCount), queue = new Uint32Array(nodeCount), topological = new Uint32Array(nodeCount);
    let tail = 0;
    for (let node = 0; node < nodeCount; node += 1) {
        remaining[node] = ownedOffsets[node + 1]! - ownedOffsets[node]!;
        if (remaining[node] === 0)
            queue[tail++] = node;
    }
    let head = 0, ordered = 0;
    while (head < tail) {
        const node = queue[head++]!;
        topological[ordered++] = node;
        for (let edge = reverseOffsets[node]!; edge < reverseOffsets[node + 1]!; edge += 1) {
            const dependent = reverseEdges[edge]!;
            remaining[dependent] = remaining[dependent]! - 1;
            if (remaining[dependent] === 0)
                queue[tail++] = dependent;
        }
    }
    if (ordered !== nodeCount)
        throw new RangeError("asset dependency graph contains a cycle");
    const state: GraphState = { offsets: ownedOffsets, dependencies: ownedDependencies, reverseOffsets, reverseEdges, topological,
        queue, marks: new Uint32Array(nodeCount), markGeneration: 0, busy: false, closed: false };
    let facade: AssetDependencyGraph;
    facade = Object.freeze(Object.defineProperties({}, {
        nodeCount: { enumerable: true, get: () => state.closed ? 0 : state.topological.length },
        edgeCount: { enumerable: true, get: () => state.closed ? 0 : state.dependencies.length },
        closed: { enumerable: true, get: () => state.closed },
    })) as AssetDependencyGraph;
    graphStates.set(facade, state);
    return facade;
}
/** AX-ADB-002 */
export function writeAssetTopologicalOrder(graph: AssetDependencyGraph, out: Uint32Array): Uint32Array {
    const state = requireAssetDependencyGraph(graph);
    if (!(out instanceof Uint32Array) || out.length < state.topological.length)
        throw new RangeError("asset topology output is invalid");
    out.set(state.topological);
    return out;
}
/** AX-ADB-003 */
export function collectAssetInvalidation(graph: AssetDependencyGraph, changedNode: number, out: Uint32Array): number {
    const state = requireAssetDependencyGraph(graph), count = state.topological.length;
    if (!Number.isInteger(changedNode) || changedNode < 0 || changedNode >= count || !(out instanceof Uint32Array) || out.length < count)
        throw new RangeError("asset invalidation inputs are invalid");
    if (state.busy)
        throw new TypeError("asset dependency graph is already traversing");
    state.busy = true;
    try {
        if (state.markGeneration === 0xffffffff) {
            state.marks.fill(0);
            state.markGeneration = 1;
        }
        else
            state.markGeneration += 1;
        const generation = state.markGeneration, queue = state.queue;
        let head = 0, tail = 1;
        queue[0] = changedNode;
        state.marks[changedNode] = generation;
        while (head < tail) {
            const node = queue[head++]!;
            for (let edge = state.reverseOffsets[node]!; edge < state.reverseOffsets[node + 1]!; edge += 1) {
                const dependent = state.reverseEdges[edge]!;
                if (state.marks[dependent] !== generation) {
                    state.marks[dependent] = generation;
                    queue[tail++] = dependent;
                }
            }
        }
        for (let index = 0; index < tail; index += 1)
            out[index] = queue[index]!;
        return tail;
    }
    finally {
        state.busy = false;
    }
}
/** AX-ADB-004 */
export function destroyAssetDependencyGraph(graph: AssetDependencyGraph): void {
    const state = graphStates.get(graph);
    if (state === undefined || !Object.isFrozen(graph))
        throw new TypeError("asset dependency graph is foreign");
    if (state.closed)
        return;
    state.offsets = new Uint32Array(0);
    state.dependencies = new Uint32Array(0);
    state.reverseOffsets = new Uint32Array(0);
    state.reverseEdges = new Uint32Array(0);
    state.topological = new Uint32Array(0);
    state.queue = new Uint32Array(0);
    state.marks = new Uint32Array(0);
    state.busy = false;
    state.closed = true;
}
