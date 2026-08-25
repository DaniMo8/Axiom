export type PathStatus = "complete" | "partial" | "out-of-nodes" | "unreachable";
export interface NavigationPath {
    readonly status: PathStatus;
    readonly nodes: Int32Array;
    readonly cost: number;
    readonly expanded: number;
}
export interface OffMeshLink {
    readonly from: number;
    readonly to: number;
    readonly cost: number;
}
function heuristic(node: number, goal: number, width: number): number {
    return Math.abs(node % width - goal % width) + Math.abs(Math.floor(node / width) - Math.floor(goal / width));
}
export function findGridPath(width: number, height:
number, blocked: Uint8Array, costs: Float64Array, start: number, goal: number, nodeLimit: number, links: readonly OffMeshLink[] = []): NavigationPath {
    const nodeCount = width * height;
    if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1
        || width > 256 || height > 256 || !Number.isSafeInteger(nodeCount))
        throw new RangeError("dimensions");
    if (blocked.length !== nodeCount || costs.length !== nodeCount)
        throw new RangeError("grid buffers");
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(goal) || start < 0 || goal < 0
        || start >= nodeCount || goal >= nodeCount)
        throw new RangeError("endpoint");
    if (!Number.isSafeInteger(nodeLimit) || nodeLimit < 1 || nodeLimit > nodeCount)
        throw new RangeError("nodeLimit");
    for (const cost of costs)
        if (!Number.isFinite(cost) || cost < 0)
            throw new RangeError("cost");
    const linkTargets: number[][] = Array.from({ length: nodeCount }, () => []);
    const linkCosts: number[][] = Array.from({ length: nodeCount }, () => []);
    for (const link of links) {
        if (!Number.isSafeInteger(link.from) || !Number.isSafeInteger(link.to) || link.from < 0 || link.to < 0
            || link.from >= nodeCount || link.to >= nodeCount || !Number.isFinite(link.cost) || link.cost < 0) {
            throw new RangeError("link");
        }
        linkTargets[link.from]!.push(link.to);
        linkCosts[link.from]!.push(link.cost);
    }
    for (let source = 0; source < nodeCount; source += 1) {
        const ordered = linkTargets[source]!.map((to, index) => ({ to, cost: linkCosts[source]![index]! }))
            .sort((left, right) => left.to - right.to || left.cost - right.cost);
        linkTargets[source] = ordered.map(link => link.to);
        linkCosts[source] = ordered.map(link => link.cost);
    }
    const g = new Float64Array(nodeCount);
    g.fill(Number.POSITIVE_INFINITY);
    g[start] = 0;
    const parent = new Int32Array(nodeCount);
    parent.fill(-1);
    const open = new Uint8Array(nodeCount);
    open[start] = 1;
    const closed = new Uint8Array(nodeCount);
    let expanded = 0;
    let best = start;
    while (true) {
        let current = -1;
        let currentF = Number.POSITIVE_INFINITY;
        let currentH = Number.POSITIVE_INFINITY;
        for (let node = 0; node < nodeCount; node += 1) {
            if (open[node] === 0)
                continue;
            const h = links.length === 0 ? heuristic(node, goal, width) : 0;
            const f = g[node]! + h;
            if (f < currentF || (f === currentF && (h < currentH || (h === currentH && node < current)))) {
                current = node;
                currentF = f;
                currentH = h;
            }
        }
        if (current < 0)
            return Object.freeze({ status: "unreachable", nodes: new Int32Array(0), cost: Number.POSITIVE_INFINITY, expanded });
        if (currentH < heuristic(best, goal, width) || (currentH === heuristic(best, goal, width) && g[current]! < g[best]!))
            best = current;
        if (current === goal)
            best = goal;
        open[current] = 0;
        closed[current] = 1;
        expanded += 1;
        if (current === goal || expanded === nodeLimit) {
            const path: number[] = [];
            for (let node = best; node >= 0; node = parent[node]!)
                path.push(node);
            path.reverse();
            const status: PathStatus = current === goal ? "complete" : expanded === nodeLimit ? "out-of-nodes" : "partial";
            return Object.freeze({ status, nodes: Int32Array.from(path), cost: g[best]!, expanded });
        }
        const x = current % width;
        const y = Math.floor(current / width);
        const neighbors: number[] = [];
        if (x > 0)
            neighbors.push(current - 1);
        if (x + 1 < width)
            neighbors.push(current + 1);
        if (y > 0)
            neighbors.push(current - width);
        if (y + 1 < height)
            neighbors.push(current + width);
        const neighborCosts = neighbors.map(node => 1 + costs[node]!);
        neighbors.push(...linkTargets[current]!);
        neighborCosts.push(...linkCosts[current]!);
        for (let index = 0; index < neighbors.length; index += 1) {
            const neighbor = neighbors[index]!;
            if (blocked[neighbor] !== 0 || closed[neighbor] !== 0)
                continue;
            const next = g[current]! + neighborCosts[index]!;
            if (next < g[neighbor]!) {
                g[neighbor] = next;
                parent[neighbor] = current;
                open[neighbor] = 1;
            }
        }
    }
}
export interface TileSnapshot {
    readonly generations: Uint32Array;
    readonly blocked: Uint8Array;
}
export function publishTileRebuild(source: TileSnapshot, tile: number, failStage = -1): TileSnapshot {
    if (!Number.isSafeInteger(tile) || tile < 0 || tile >= source.generations.length)
        throw new RangeError("tile");
    if (!Number.isSafeInteger(failStage) || failStage < -1 || failStage > 2)
        throw new RangeError("failStage");
    if (failStage === 0)
        throw new Error("staged rebuild failure");
    const generations = source.generations.slice();
    const blocked = source.blocked.slice();
    blocked[tile] ^= 1;
    if (failStage === 1)
        throw new Error("validation failure");
    generations[tile] = (generations[tile]! + 1) >>> 0;
    if (generations[tile] === 0)
        throw new Error("generation exhausted");
    if (failStage === 2)
        throw new Error("prepublication failure");
    return Object.freeze({ generations, blocked });
}
export function corridorIsCurrent(snapshot: TileSnapshot, tiles: Int32Array, generations: Uint32Array): boolean {
    if (tiles.length !== generations.length)
        throw new RangeError("corridor generations");
    for (let index = 0; index < tiles.length; index += 1) {
        const tile = tiles[index]!;
        if (tile < 0 || tile >= snapshot.generations.length || snapshot.generations[tile] !== generations[index])
            return false;
    }
    return true;
}
export interface NavigationTileMeasurement {
    readonly gridPathExact: boolean;
    readonly tiledPathExact: boolean;
    readonly offMeshCostSelected: boolean;
    readonly poolExhaustionExplicit: boolean;
    readonly staleRejected: boolean;
    readonly rollbackExact: boolean;
    readonly reorderExact: boolean;
    readonly randomizedOracleExact: boolean;
}
export function measureNavigationTiles(): NavigationTileMeasurement {
    const width = 32, height = 32, count = width * height;
    const blocked = new Uint8Array(count);
    for (let y = 0; y < height - 1; y += 1)
        if (y !== 17)
            blocked[y * width + 15] = 1;
    const costs = new Float64Array(count);
    for (let x = 3; x < 12; x += 1)
        costs[10 * width + x] = 2;
    const control = findGridPath(width, height, blocked, costs, 0, count - 1, count);
    const tiled = findGridPath(width, height, blocked, costs, 0, count - 1, count, [{ from: count - 1, to: count - 1, cost: 0 }]);
    const reverseLinks: OffMeshLink[] = [{ from: 0, to: count - 1, cost: 2 }, { from: 1, to: 2, cost: 99 }];
    const linked = findGridPath(width, height, blocked, costs, 0, count - 1, count, reverseLinks);
    const reordered = findGridPath(width, height, blocked, costs, 0, count - 1, count, [...reverseLinks].reverse());
    const exhausted = findGridPath(width, height, blocked, costs, 0, count - 1, 8);
    const source = Object.freeze({ generations: new Uint32Array([1, 2, 3, 4]), blocked: new Uint8Array(4) });
    const corridorTiles = new Int32Array([0, 2]);
    const corridorGenerations = new Uint32Array([1, 3]);
    const rebuilt = publishTileRebuild(source, 2);
    let rollbackExact = true;
    for (let stage = 0; stage <= 2; stage += 1) {
        try {
            publishTileRebuild(source, 2, stage);
        }
        catch {
            rollbackExact &&= source.generations[2] === 3 && source.blocked[2] === 0;
        }
    }
    let randomState = 0x26a57a11;
    let randomizedOracleExact = true;
    for (let seed = 0; seed < 100; seed += 1) {
        const randomBlocked = new Uint8Array(256);
        const randomCosts = new Float64Array(256);
        for (let node = 1; node < 255; node += 1) {
            randomState = Math.imul(randomState ^ node ^ seed, 16777619) >>> 0;
            randomBlocked[node] = randomState % 10 === 0 ? 1 : 0;
            randomCosts[node] = (randomState >>> 8) % 4;
        }
        const astar = findGridPath(16, 16, randomBlocked, randomCosts, 0, 255, 256);
        const dijkstra = findGridPath(16, 16, randomBlocked, randomCosts, 0, 255, 256, [{ from: 255, to: 255, cost: 0 }]);
        randomizedOracleExact &&= astar.status === dijkstra.status && Object.is(astar.cost, dijkstra.cost);
    }
    return Object.freeze({
        gridPathExact: control.status === "complete" && control.nodes[0] === 0 && control.nodes.at(-1) === count - 1,
        tiledPathExact: control.status === tiled.status && control.cost === tiled.cost,
        offMeshCostSelected: linked.status === "complete" && linked.cost === 2 && linked.nodes.length === 2,
        poolExhaustionExplicit: exhausted.status === "out-of-nodes" && exhausted.nodes.length > 0,
        staleRejected: corridorIsCurrent(source, corridorTiles, corridorGenerations) && !corridorIsCurrent(rebuilt, corridorTiles, corridorGenerations),
        rollbackExact,
        reorderExact: linked.cost === reordered.cost && linked.nodes.every((node, index) => node === reordered.nodes[index]),
        randomizedOracleExact
    });
}
