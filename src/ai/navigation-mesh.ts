const durable = /^[0-9a-f]{32}$/u;
export interface NavigationNodeDefinition {
    readonly id: string;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly tile: number;
    readonly tileGeneration: number;
}
export interface NavigationEdgeDefinition {
    readonly source: number;
    readonly target: number;
    readonly cost: number;
    readonly offMesh: boolean;
}
export interface NavigationMesh {
    readonly nodeCount: number;
    readonly edgeCount: number;
    readonly tileCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface NavigationQuery {
    readonly poolCapacity: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface NavigationWorld {
    readonly generation: number;
    readonly nodeCount: number;
    readonly edgeCount: number;
    readonly tileCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export type NavigationPathStatus = "complete" | "partial" | "out-of-nodes" | "unreachable";
export interface NavigationPathReceipt {
    readonly status: NavigationPathStatus;
    readonly corridorCount: number;
    readonly cost: number;
    readonly expanded: number;
}
export interface NavigationMeshSnapshot {
    readonly nodes: readonly Readonly<NavigationNodeDefinition>[];
    readonly edges: readonly Readonly<{
        readonly sourceId: string;
        readonly targetId: string;
        readonly cost: number;
        readonly offMesh: boolean;
    }>[];
    readonly tileGenerations: readonly number[];
    readonly byteLength: number;
}
interface MeshState {
    ids: readonly string[] | null;
    positions: Float64Array | null;
    tiles: Uint16Array | null;
    tileGenerations: Uint32Array | null;
    offsets: Uint32Array | null;
    targets: Uint32Array | null;
    costs: Float64Array | null;
    offMesh: Uint8Array | null;
    byteLength: number;
    closed: boolean;
}
interface QueryState {
    ids: readonly string[] | null;
    positions: Float64Array | null;
    tiles: Uint16Array | null;
    tileGenerations: Uint32Array | null;
    offsets: Uint32Array | null;
    targets: Uint32Array | null;
    costs: Float64Array | null;
    idRanks: Map<string, number> | null;
    poolNodes: Uint32Array | null;
    scores: Float64Array | null;
    heuristics: Float64Array | null;
    parents: Int32Array | null;
    closedNodes: Uint8Array | null;
    heap: Uint32Array | null;
    heapPositions: Int32Array | null;
    hashKeys: Uint32Array | null;
    hashValues: Uint32Array | null;
    hashMarks: Uint32Array | null;
    pathScratch: Uint32Array | null;
    poolCapacity: number;
    hashMask: number;
    mark: number;
    byteLength: number;
    closed: boolean;
}
const meshes = new WeakMap<NavigationMesh, MeshState>(), queries = new WeakMap<NavigationQuery, QueryState>();
interface WorldState {
    mesh: NavigationMesh | null;
    generation: number;
    closed: boolean;
}
const worlds = new WeakMap<NavigationWorld, WorldState>();
function exactArray(value: unknown, minimum: number, maximum: number): value is readonly unknown[] {
    return Array.isArray(value) && Object.isFrozen(value) && value.length >= minimum && value.length <= maximum
        && Reflect.ownKeys(value).length === value.length + 1;
}
function exactRecord(value: unknown, keys: readonly string[]): value is Readonly<Record<string, unknown>> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const actual = Object.keys(value).sort(), expected = [...keys].sort();
    return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}
function requireMesh(owner: NavigationMesh): MeshState {
    const state = meshes.get(owner);
    if (state === undefined || state.closed || state.ids === null || !Object.isFrozen(owner))
        throw new TypeError("navigation mesh is closed or foreign");
    return state;
}
function requireQuery(owner: NavigationQuery): QueryState {
    const state = queries.get(owner);
    if (state === undefined || state.closed || state.ids === null || !Object.isFrozen(owner))
        throw new TypeError("navigation query is closed or foreign");
    return state;
}
function distance(positions: Float64Array, left: number, right: number): number {
    const dx = positions[left * 3]! - positions[right * 3]!,
    dy = positions[left * 3 + 1]! - positions[right * 3 + 1]!, dz = positions[left * 3 + 2]! - positions[right * 3 + 2]!;
    return Math.hypot(dx, dy, dz);
}
/** AX-NAV-001 */
export function createNavigationMesh(nodes:
readonly NavigationNodeDefinition[], edges: readonly NavigationEdgeDefinition[], tileCount: number): NavigationMesh {
    if (!exactArray(nodes, 1, 1048576) || !exactArray(edges, 0, 4194304) || !Number.isSafeInteger(tileCount)
        || tileCount < 1 || tileCount > 2048)
        throw new TypeError("navigation mesh input is invalid");
    const order
    = nodes.map((_, index) => index).sort((left, right) => nodes[left]!.id < nodes[right]!.id ? -1 : 1), oldToNew = new Uint32Array(nodes.length), ids:
    string[] = [], positions = new Float64Array(nodes.length * 3), tiles = new Uint16Array(nodes.length), tileGenerations = new Uint32Array(tileCount);
    for (let rank = 0; rank < order.length; rank += 1)
        oldToNew[order[rank]!] = rank;
    for (let rank = 0; rank < order.length; rank += 1) {
        const value = nodes[order[rank]!]!;
        if (!exactRecord(value, ["id", "x", "y", "z", "tile", "tileGeneration"]) || typeof value.id !== "string" || !durable.test(value.id)
            || (rank > 0 && value.id === ids[rank - 1]) || !Number.isFinite(value.x) || !Number.isFinite(value.y) || !Number.isFinite(value.z)
            || Math.abs(value.x) > 1e9 || Math.abs(value.y) > 1e9 || Math.abs(value.z) > 1e9 || !Number.isInteger(value.tile)
            || value.tile < 0 || value.tile >= tileCount || !Number.isInteger(value.tileGeneration) || value.tileGeneration < 1
            || value.tileGeneration > 0xffffffff)
            throw new TypeError("navigation node is invalid");
        if (tileGenerations[value.tile] !== 0 && tileGenerations[value.tile] !== value.tileGeneration)
            throw new Error("navigation tile generation disagrees");
        ids.push(value.id);
        positions.set([value.x, value.y, value.z], rank * 3);
        tiles[rank] = value.tile;
        tileGenerations[value.tile] = value.tileGeneration;
    }
    for (const generation of tileGenerations)
        if (generation === 0)
            throw new Error("navigation tile has no node");
    const compiled = edges.map((value, index) => ({ value, index }));
    for (const item of compiled) {
        const value = item.value;
        if (!exactRecord(value, ["source", "target", "cost", "offMesh"]) || !Number.isInteger(value.source) || value.source < 0
            || value.source >= nodes.length || !Number.isInteger(value.target) || value.target < 0 || value.target >= nodes.length
            || !Number.isFinite(value.cost) || value.cost < 0 || value.cost > 1e12 || typeof value.offMesh !== "boolean"
            || value.cost < distance(positions, oldToNew[value.source]!, oldToNew[value.target]!))
            throw new TypeError("navigation edge is invalid");
    }
    compiled.sort((left, right) => oldToNew[left.value.source]! - oldToNew[right.value.source]!
        || oldToNew[left.value.target]! - oldToNew[right.value.target]! || left.value.cost - right.value.cost
        || Number(left.value.offMesh) - Number(right.value.offMesh));
    const offsets = new Uint32Array(nodes
        .length + 1), targets = new Uint32Array(edges.length), costs = new Float64Array(edges.length), offMesh = new Uint8Array(edges.length);
    let priorSource = -1, priorTarget = -1;
    for (let rank = 0; rank < compiled.length; rank += 1) {
        const value = compiled[rank]!.value, source = oldToNew[value.source]!, target = oldToNew[value.target]!;
        if (source === priorSource && target === priorTarget)
            throw new Error("navigation edge is duplicated");
        offsets[source + 1]! += 1;
        targets[rank] = target;
        costs[rank] = value.cost;
        offMesh[rank] = value.offMesh ? 1 : 0;
        priorSource = source;
        priorTarget = target;
    }
    for (let index = 1; index < offsets.length; index += 1)
        offsets[index]! += offsets[index - 1]!;
    const byteLength = positions.byteLength + tiles.byteLength + tileGenerations.byteLength + offsets.byteLength + targets.byteLength
        + costs.byteLength + offMesh.byteLength + ids.reduce((sum, id) => sum + id.length * 2, 0),
        state: MeshState = { ids: Object.freeze(ids), positions, tiles, tileGenerations, offsets, targets, costs, offMesh, byteLength, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { nodeCount: { enumerable: true, get: () => state.ids?.length ?? 0 },
        edgeCount: { enumerable: true, get: () => state.targets?.length ?? 0 }, tileCount: { enumerable: true, get: () => state.tileGenerations?.length ?? 0 },
        byteLength: { enumerable: true, get: () => state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as NavigationMesh;
    meshes.set(facade, state);
    return facade;
}
/** AX-NAV-002 */
export function createNavigationQuery(mesh: NavigationMesh, poolCapacity: number): NavigationQuery {
    const source = requireMesh(mesh);
    if (!Number.isSafeInteger(poolCapacity) || poolCapacity < 1 || poolCapacity > Math.min(source.ids!.length, 8192))
        throw new RangeError("navigation query capacity is invalid");
    let hashCapacity = 1;
    while (hashCapacity < poolCapacity * 2)
        hashCapacity *= 2;
    const ids = Object.freeze([...source.ids!]), positions = source.positions!.slice(), tiles = source.tiles!
        .slice(), tileGenerations = source.tileGenerations!.slice(), offsets = source.offsets!.slice(), targets = source.targets!.slice(), costs = source
        .costs!
        .slice(), poolNodes = new Uint32Array(poolCapacity), scores = new Float64Array(poolCapacity), heuristics = new Float64Array(poolCapacity),
        parents = new Int32Array(poolCapacity), closedNodes = new Uint8Array(poolCapacity), heap = new Uint32Array(poolCapacity),
        heapPositions = new Int32Array(poolCapacity), hashKeys = new Uint32Array(hashCapacity), hashValues = new Uint32Array(hashCapacity), hashMarks
        = new Uint32Array(hashCapacity), pathScratch = new Uint32Array(poolCapacity), idRanks = new Map(ids.map((id, rank) => [id, rank] as const));
    const byteLength = positions.byteLength + tiles.byteLength + tileGenerations.byteLength + offsets.byteLength + targets.byteLength
        + costs.byteLength + poolNodes.byteLength + scores.byteLength + heuristics.byteLength + parents.byteLength + closedNodes.byteLength
        + heap.byteLength + heapPositions.byteLength + hashKeys.byteLength + hashValues.byteLength + hashMarks.byteLength + pathScratch.byteLength
        + ids.reduce((sum, id) => sum + id.length * 2, 0), state: QueryState = { ids, positions, tiles, tileGenerations, offsets, targets, costs,
        idRanks, poolNodes, scores, heuristics, parents, closedNodes, heap, heapPositions, hashKeys, hashValues, hashMarks, pathScratch,
        poolCapacity, hashMask: hashCapacity - 1, mark: 0, byteLength, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { poolCapacity: { enumerable: true, value: poolCapacity },
        byteLength: { enumerable: true, get: () => state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as NavigationQuery;
    queries.set(facade, state);
    return facade;
}
function hashNode(state: QueryState, node: number): number { return Math.imul(node + 1, 0x9e3779b1) >>> 0 & state.hashMask; }
function findPool(state: QueryState, node: number): number {
    let index = hashNode(state, node);
    while (state.hashMarks![index] === state.mark) {
        if (state.hashKeys![index] === node)
            return state.hashValues![index]!;
        index = index + 1 & state.hashMask;
    }
    return ~index;
}
function heapLess(state: QueryState, leftPool: number, rightPool: number): boolean {
    const leftF = state.scores![leftPool]! + state.heuristics![leftPool]!, rightF = state.scores![rightPool]! + state.heuristics![rightPool]!;
    return leftF < rightF || (leftF === rightF && (state.heuristics![leftPool]! < state.heuristics![rightPool]!
        || (state.heuristics![leftPool] === state.heuristics![rightPool] && state.poolNodes![leftPool]! < state.poolNodes![rightPool]!)));
}
function heapUp(state: QueryState, position: number): void {
    const value = state.heap![position]!;
    while (position > 0) {
        const parent = Math.floor((position - 1) / 2);
        if (!heapLess(state, value, state.heap![parent]!))
            break;
        state.heap![position] = state.heap![parent]!;
        state.heapPositions![state.heap![position]!] = position;
        position = parent;
    }
    state.heap![position] = value;
    state.heapPositions![value] = position;
}
function heapDown(state: QueryState, position: number, size: number): void {
    const value = state.heap![position]!;
    while (position * 2 + 1 < size) {
        let child = position * 2 + 1;
        if (child + 1 < size && heapLess(state, state.heap![child + 1]!, state.heap![child]!))
            child += 1;
        if (!heapLess(state, state.heap![child]!, value))
            break;
        state.heap![position] = state.heap![child]!;
        state.heapPositions![state.heap![position]!] = position;
        position = child;
    }
    state.heap![position] = value;
    state.heapPositions![value] = position;
}
/** AX-NAV-003 */
export function findNavigationPath(query: NavigationQuery, startId: string, endId: string, expansionLimit: number, output: Uint32Array): NavigationPathReceipt {
    const state = requireQuery(query), start = state.idRanks!.get(startId), goal = state.idRanks!.get(endId);
    if (start === undefined || goal === undefined || !Number.isSafeInteger(expansionLimit) || expansionLimit < 1
        || expansionLimit > state.poolCapacity || !(output instanceof Uint32Array) || output.length < state.poolCapacity)
        throw new RangeError("navigation path input is invalid");
    state.mark += 1;
    if (state.mark > 0xffffffff) {
        state.hashMarks!.fill(0);
        state.mark = 1;
    }
    state.parents!.fill(-1);
    state.closedNodes!.fill(0);
    state.heapPositions!.fill(-1);
    let poolCount = 1, heapSize = 1, expanded = 0, bestPool = 0, exhausted = false;
    state.poolNodes![0] = start;
    state.scores![0] = 0;
    state.heuristics![0] = distance(state.positions!, start, goal);
    state.heap![0] = 0;
    state.heapPositions![0] = 0;
    const startHash = ~findPool(state, start);
    state.hashMarks![startHash] = state.mark;
    state.hashKeys![startHash] = start;
    state.hashValues![startHash] = 0;
    let found = -1;
    while (heapSize > 0 && expanded < expansionLimit) {
        const currentPool = state.heap![0]!, currentNode = state.poolNodes![currentPool]!;
        heapSize -= 1;
        if (heapSize > 0) {
            state.heap![0] = state.heap![heapSize]!;
            state.heapPositions![state.heap![0]!] = 0;
            heapDown(state, 0, heapSize);
        }
        state.heapPositions![currentPool] = -1;
        if (state.closedNodes![currentPool] !== 0)
            continue;
        state.closedNodes![currentPool] = 1;
        expanded += 1;
        if (state.heuristics![currentPool]! < state.heuristics![bestPool]! || (state.heuristics![currentPool] === state.heuristics![bestPool]
            && (state.scores![currentPool]! < state.scores![bestPool]! || (state.scores![currentPool] === state.scores![bestPool]
                && currentNode < state.poolNodes![bestPool]!))))
            bestPool = currentPool;
        if (currentNode === goal) {
            found = currentPool;
            break;
        }
        for (let edge = state.offsets![currentNode]!; edge < state.offsets![currentNode + 1]!; edge += 1) {
            const target = state.targets![edge]!;
            let targetPool = findPool(state, target);
            if (targetPool < 0) {
                if (poolCount >= state.poolCapacity) {
                    exhausted = true;
                    continue;
                }
                const hash = ~targetPool;
                targetPool = poolCount++;
                state.hashMarks![hash] = state.mark;
                state.hashKeys![hash] = target;
                state.hashValues![hash] = targetPool;
                state.poolNodes![targetPool] = target;
                state.scores![targetPool] = Number.POSITIVE_INFINITY;
                state.heuristics![targetPool] = distance(state.positions!, target, goal);
                state.parents![targetPool] = -1;
            }
            if (state.closedNodes![targetPool] !== 0)
                continue;
            const score = state.scores![currentPool]! + state.costs![edge]!;
            if (score >= state.scores![targetPool]!)
                continue;
            state.scores![targetPool] = score;
            state.parents![targetPool] = currentPool;
            const position = state.heapPositions![targetPool]!;
            if (position < 0) {
                state.heap![heapSize] = targetPool;
                state.heapPositions![targetPool] = heapSize;
                heapUp(state, heapSize);
                heapSize += 1;
            }
            else
                heapUp(state, position);
        }
    }
    const terminal = found >= 0 ? found : bestPool;
    let corridorCount = 0;
    for (let pool = terminal; pool >= 0; pool = state.parents![pool]!)
        state.pathScratch![corridorCount++] = state.poolNodes![pool]!;
    for (let index = 0; index < corridorCount; index += 1)
        output[index] = state.pathScratch![corridorCount - 1 - index]!;
    const status: NavigationPathStatus = found >= 0 ? "complete" : exhausted ? "out-of-nodes" : heapSize > 0 ? "partial" : "unreachable";
    return Object.freeze({ status, corridorCount, cost: status === "unreachable" ? Number.POSITIVE_INFINITY : state.scores![terminal]!, expanded });
}
/** AX-NAV-004 */
export function validateNavigationCorridor(mesh: NavigationMesh, nodes: Uint32Array, generations: Uint32Array, count: number): boolean {
    const state = requireMesh(mesh);
    if (!(nodes instanceof Uint32Array) || !(generations instanceof Uint32Array) || !Number.isSafeInteger(count) || count < 0
        || count > 8192 || count > nodes.length || count > generations.length)
        throw new RangeError("navigation corridor input is invalid");
    for (let index = 0; index < count; index += 1) {
        const node = nodes[index]!;
        if (node >= state.ids!.length)
            throw new RangeError("navigation corridor node is invalid");
        if (state.tileGenerations![state.tiles![node]!] !== generations[index])
            return false;
    }
    return true;
}
function area2(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}
/** AX-NAV-005 */
export function stringPullNavigationPortals(portals: Float64Array, output: Float64Array): number {
    if (!(portals instanceof Float64Array) || portals.length < 8 || portals.length > 32772 || portals.length % 4 !== 0
        || !(output instanceof Float64Array) || output.length < (portals.length / 4 + 1) * 2)
        throw new RangeError("navigation portal input is invalid");
    for (const value of portals)
        if (!Number.isFinite(value))
            throw new RangeError("navigation portal coordinate is invalid");
    const count = portals.length / 4;
    let out = 1, apexX = portals[0]!,
    apexY = portals[1]!, leftX = apexX, leftY = apexY, rightX = portals[2]!, rightY = portals[3]!, apexIndex = 0, leftIndex = 0, rightIndex = 0;
    output[0] = apexX;
    output[1] = apexY;
    for (let index = 1; index < count; index += 1) {
        const lx = portals[index * 4]!, ly = portals[index * 4 + 1]!, rx = portals[index * 4 + 2]!, ry = portals[index * 4 + 3]!;
        if (area2(apexX, apexY, rightX, rightY, rx, ry) <= 0) {
            if (apexX === rightX && apexY === rightY
                || area2(apexX, apexY, leftX, leftY, rx, ry) > 0) {
                rightX = rx;
                rightY = ry;
                rightIndex = index;
            }
            else {
                output[out * 2] = leftX;
                output[out * 2 + 1] = leftY;
                out += 1;
                apexX = leftX;
                apexY = leftY;
                apexIndex = leftIndex;
                leftX = apexX;
                leftY = apexY;
                rightX = apexX;
                rightY = apexY;
                leftIndex = apexIndex;
                rightIndex = apexIndex;
                index = apexIndex;
                continue;
            }
        }
        if (area2(apexX, apexY, leftX, leftY, lx, ly) >= 0) {
            if (apexX === leftX && apexY === leftY
                || area2(apexX, apexY, rightX, rightY, lx, ly) < 0) {
                leftX = lx;
                leftY = ly;
                leftIndex = index;
            }
            else {
                output[out * 2] = rightX;
                output[out * 2 + 1] = rightY;
                out += 1;
                apexX = rightX;
                apexY = rightY;
                apexIndex = rightIndex;
                leftX = apexX;
                leftY = apexY;
                rightX = apexX;
                rightY = apexY;
                leftIndex = apexIndex;
                rightIndex = apexIndex;
                index = apexIndex;
            }
        }
    }
    const endX = portals[(count - 1) * 4]!, endY = portals[(count - 1) * 4 + 1]!;
    if (output[(out - 1) * 2] !== endX || output[(out - 1) * 2 + 1] !== endY) {
        output[out * 2] = endX;
        output[out * 2 + 1] = endY;
        out += 1;
    }
    return out;
}
/** AX-NAV-006 */
export function readNavigationMeshSnapshot(mesh: NavigationMesh): NavigationMeshSnapshot {
    const state = requireMesh(mesh), nodes = state.ids!.map((id, rank) => Object.freeze({ id, x: state.positions![rank * 3]!,
        y: state.positions![rank * 3 + 1]!, z: state.positions![rank * 3 + 2]!, tile: state.tiles![rank]!,
        tileGeneration: state.tileGenerations![state.tiles![rank]!]! })), edges = [] as {
        sourceId: string;
        targetId: string;
        cost: number;
        offMesh: boolean;
    }[];
    for (let source = 0; source < state.ids!.length; source += 1)
        for (let edge = state.offsets![source]!; edge < state.offsets![source + 1]!; edge += 1)
            edges.push(Object.freeze({
                sourceId: state.ids![source]!, targetId: state.ids![state.targets![edge]!]!, cost: state.costs![edge]!,
                offMesh: state.offMesh![edge] !== 0
            }));
    return Object.freeze({ nodes: Object.freeze(nodes), edges: Object.freeze(edges),
        tileGenerations: Object.freeze(Array.from(state.tileGenerations!)), byteLength: state.byteLength });
}
/** AX-NAV-007 */
export function destroyNavigationQuery(query: NavigationQuery): void {
    const state = queries.get(query);
    if (state === undefined || !Object.isFrozen(query))
        throw new TypeError("navigation query is foreign");
    if (!state.closed) {
        state.ids = null;
        state.positions = null;
        state.tiles = null;
        state.tileGenerations = null;
        state.offsets = null;
        state.targets = null;
        state.costs = null;
        state.idRanks = null;
        state.poolNodes = null;
        state.scores = null;
        state.heuristics = null;
        state.parents = null;
        state.closedNodes = null;
        state.heap = null;
        state.heapPositions = null;
        state.hashKeys = null;
        state.hashValues = null;
        state.hashMarks = null;
        state.pathScratch = null;
        state.byteLength = 0;
        state.closed = true;
    }
}
/** AX-NAV-008 */
export function destroyNavigationMesh(mesh: NavigationMesh): void {
    const state = meshes.get(mesh);
    if (state === undefined || !Object.isFrozen(mesh))
        throw new TypeError("navigation mesh is foreign");
    if (!state.closed) {
        state.ids = null;
        state.positions = null;
        state.tiles = null;
        state.tileGenerations = null;
        state.offsets = null;
        state.targets = null;
        state.costs = null;
        state.offMesh = null;
        state.byteLength = 0;
        state.closed = true;
    }
}
function cloneNavigationMesh(mesh: NavigationMesh): NavigationMesh {
    const snapshot = readNavigationMeshSnapshot(mesh), ranks = new Map(snapshot.nodes.map((value, rank) => [value
            .id, rank] as const)), edges = snapshot.edges.map(value => Object.freeze({ source: ranks.get(value.sourceId)!, target: ranks.get(value.targetId)!,
        cost: value.cost, offMesh: value.offMesh }));
    return createNavigationMesh(snapshot.nodes, Object.freeze(edges), snapshot.tileGenerations.length);
}
function requireWorld(world: NavigationWorld): WorldState {
    const state = worlds.get(world);
    if (state === undefined || state.closed || state.mesh === null || !Object.isFrozen(world))
        throw new TypeError("navigation world is closed or foreign");
    return state;
}
/** AX-NAV-009 */
export function createNavigationWorld(mesh: NavigationMesh): NavigationWorld {
    const owned = cloneNavigationMesh(mesh), state: WorldState = { mesh: owned, generation: 0, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { generation: { enumerable: true, get: () => state.generation },
        nodeCount: { enumerable: true, get: () => state.mesh?.nodeCount ?? 0 }, edgeCount: { enumerable: true, get: () => state.mesh?.edgeCount ?? 0 },
        tileCount: { enumerable: true, get: () => state.mesh?.tileCount ?? 0 }, byteLength: { enumerable: true, get: () => state.mesh?.byteLength ?? 0 },
        closed: { enumerable: true, get: () => state.closed } })) as NavigationWorld;
    worlds.set(facade, state);
    return facade;
}
/** AX-NAV-010 */
export function publishNavigationWorldMesh(world: NavigationWorld, expectedGeneration: number, candidate: NavigationMesh): number {
    const state = requireWorld(world);
    if (!Number.isSafeInteger(expectedGeneration) || expectedGeneration < 0 || expectedGeneration !== state.generation
        || expectedGeneration >= Number.MAX_SAFE_INTEGER)
        throw new RangeError("navigation world generation is stale or exhausted");
    const owned = cloneNavigationMesh(candidate), displaced = state.mesh!;
    state.mesh = owned;
    state.generation += 1;
    destroyNavigationMesh(displaced);
    return state.generation;
}
export interface NavigationWorldQuery {
    readonly generation: number;
    readonly query: NavigationQuery;
}
/** AX-NAV-011 */
export function createNavigationWorldQuery(world: NavigationWorld, poolCapacity: number): NavigationWorldQuery {
    const state = requireWorld(world), generation = state.generation, query = createNavigationQuery(state.mesh!, poolCapacity);
    if (state.closed || state.generation !== generation) {
        destroyNavigationQuery(query);
        throw new Error("navigation world changed during query creation");
    }
    return Object.freeze({ generation, query });
}
/** AX-NAV-012 */
export function readNavigationWorldSnapshot(world: NavigationWorld): Readonly<{
    readonly generation: number;
    readonly nodeCount: number;
    readonly edgeCount: number;
    readonly tileCount: number;
    readonly byteLength: number;
}> {
    const state = requireWorld(world), mesh = state.mesh!;
    return Object.freeze({ generation: state.generation, nodeCount: mesh.nodeCount, edgeCount: mesh.edgeCount,
        tileCount: mesh.tileCount, byteLength: mesh.byteLength });
}
/** AX-NAV-013 */
export function destroyNavigationWorld(world: NavigationWorld): void {
    const state = worlds.get(world);
    if (state === undefined || !Object.isFrozen(world))
        throw new TypeError("navigation world is foreign");
    if (!state.closed) {
        destroyNavigationMesh(state.mesh!);
        state.mesh = null;
        state.closed = true;
    }
}
