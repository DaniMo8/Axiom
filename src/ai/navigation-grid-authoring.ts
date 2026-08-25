import { createNavigationMesh, type NavigationEdgeDefinition, type NavigationMesh, type NavigationNodeDefinition } from "./navigation-mesh.ts";
function nodeId(seed: number, cell: number): string {
    const left = (BigInt(seed) << 32n | BigInt(cell + 1)).toString(16).padStart(16, "0");
    return `${left}${left}`;
}
/** AX-NAV-014 */
export function createAuthoredNavigationGrid(originX:
number, originY: number, originZ: number, columns: number, rows: number, cellSize: number, blocked: Uint8Array, seed: number): NavigationMesh {
    if (![originX, originY, originZ].every(value => Number.isFinite(value) && Math.abs(value) <= 1e9)
        || !Number.isInteger(columns) || columns < 1 || columns > 2048 || !Number.isInteger(rows) || rows < 1 || rows > 2048
        || columns * rows > 1048576 || !Number.isFinite(cellSize) || cellSize < .01 || cellSize > 10000
        || !(blocked instanceof Uint8Array) || blocked.length !== columns * rows || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff)
        throw new RangeError("authored navigation grid is invalid");
    const nodes: NavigationNodeDefinition[] = [], ranks = new Int32Array(blocked.length);
    ranks.fill(-1);
    for (let cell = 0; cell < blocked.length; cell += 1) {
        if (blocked[cell]! > 1)
            throw new RangeError("authored navigation occupancy is invalid");
        if (blocked[cell] === 1)
            continue;
        ranks[cell] = nodes.length;
        nodes.push(Object.freeze({ id: nodeId(seed, cell), x: originX + cell % columns * cellSize, y: originY,
            z: originZ + Math.floor(cell / columns) * cellSize, tile: 0, tileGeneration: 1 }));
    }
    if (nodes.length === 0)
        throw new RangeError("authored navigation grid has no walkable cell");
    const edges: NavigationEdgeDefinition[] = [];
    for (let cell = 0; cell < blocked.length; cell += 1) {
        const source = ranks[cell]!;
        if (source < 0)
            continue;
        const column = cell % columns;
        for (const adjacent of [column + 1 < columns ? cell + 1 : -1, cell + columns < blocked.length ? cell + columns : -1]) {
            if (adjacent < 0 || ranks[adjacent]! < 0)
                continue;
            const target = ranks[adjacent]!;
            edges.push(Object.freeze({
                source, target, cost: cellSize, offMesh: false
            }), Object.freeze({ source: target, target: source, cost: cellSize, offMesh: false }));
        }
    }
    return createNavigationMesh(Object.freeze(nodes), Object.freeze(edges), 1);
}
export interface AuthoredNavigationLink {
    readonly sourceCell: number;
    readonly targetCell: number;
    readonly cost: number;
    readonly bidirectional: boolean;
}
/** AX-NAV-015 */
export function createCostedNavigationGrid(originX: number, originY: number, originZ: number, columns:
number, rows: number, cellSize: number, traversalCosts: Float64Array, links: readonly AuthoredNavigationLink[], seed: number): NavigationMesh {
    if (![originX, originY, originZ].every(value => Number.isFinite(value) && Math.abs(value) <= 1e9)
        || !Number.isInteger(columns) || columns < 1 || columns > 2048 || !Number.isInteger(rows) || rows < 1 || rows > 2048
        || columns * rows > 1048576 || !Number.isFinite(cellSize) || cellSize < .01 || cellSize > 10000
        || !(traversalCosts instanceof Float64Array) || traversalCosts.length !== columns * rows
        || !Array.isArray(links) || !Object.isFrozen(links) || links.length > 65536
        || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff)
        throw new RangeError("costed navigation grid is invalid");
    const nodes: NavigationNodeDefinition[] = [], ranks = new Int32Array(traversalCosts.length);
    ranks.fill(-1);
    for (let cell = 0; cell < traversalCosts.length; cell += 1) {
        const cost = traversalCosts[cell]!;
        if (!Number.isFinite(cost) || cost < 0 || cost > 1000000)
            throw new RangeError("navigation traversal cost is invalid");
        if (cost === 0)
            continue;
        ranks[cell] = nodes.length;
        nodes.push(Object.freeze({ id: nodeId(seed, cell), x: originX + cell % columns * cellSize, y: originY,
            z: originZ + Math.floor(cell / columns) * cellSize, tile: 0, tileGeneration: 1 }));
    }
    if (nodes.length === 0)
        throw new RangeError("costed navigation grid has no walkable cell");
    const edges: NavigationEdgeDefinition[] = [];
    for (let cell = 0; cell < traversalCosts.length; cell += 1) {
        const source = ranks[cell]!;
        if (source < 0)
            continue;
        const column = cell % columns;
        for (const adjacent of [column + 1 < columns ? cell + 1 : -1,
            cell + columns < traversalCosts.length ? cell + columns : -1]) {
            if (adjacent < 0 || ranks[adjacent]! < 0)
                continue;
            const target = ranks[adjacent]!;
            edges.push(Object.freeze({ source, target, cost: cellSize * traversalCosts[adjacent]!,
                offMesh: false }), Object.freeze({ source: target, target: source, cost: cellSize * traversalCosts[cell]!, offMesh: false }));
        }
    }
    const pairs = new Set<string>();
    for (const link of links) {
        if (!Object.isFrozen(link) || !Number.isInteger(link.sourceCell) || !Number.isInteger(link.targetCell)
            || link.sourceCell < 0 || link.sourceCell >= ranks.length || link.targetCell < 0 || link.targetCell >= ranks.length
            || link.sourceCell === link.targetCell || ranks[link.sourceCell]! < 0 || ranks[link.targetCell]! < 0
            || !Number.isFinite(link.cost) || link.cost < cellSize || link.cost > 1e12 || typeof link.bidirectional !== "boolean")
            throw new RangeError("navigation off-mesh link is invalid");
        const key = `${link.sourceCell}>${link.targetCell}`;
        if (pairs.has(key) || link.bidirectional && pairs.has(`${link.targetCell}>${link.sourceCell}`))
            throw new RangeError("navigation off-mesh link is duplicated");
        pairs.add(key);
        edges.push(Object.freeze({ source: ranks[link.sourceCell]!, target: ranks[link.targetCell]!, cost: link.cost, offMesh: true }));
        if (link.bidirectional)
            edges.push(Object.freeze({ source: ranks[link.targetCell]!, target: ranks[link.sourceCell]!, cost: link.cost, offMesh: true }));
    }
    return createNavigationMesh(Object.freeze(nodes), Object.freeze(edges), 1);
}
