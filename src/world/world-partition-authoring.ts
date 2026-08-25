import type { WorldPartitionDefinition } from "./world-partition.ts";
export interface WorldPartitionPortal {
    readonly id: string;
    readonly fromCellId: string;
    readonly toCellId: string;
}
export interface WorldPartitionReferenceStatus {
    readonly unloadedEntityIds: readonly string[];
    readonly missingEntityIds: readonly string[];
}
const name = /^[a-z][a-z0-9._-]{0,63}$/u;
/** AX-WLD-052 */
export function paintWorldPartitionLayer(definition:
WorldPartitionDefinition, x: number, z: number, radius: number, layerId: string): WorldPartitionDefinition {
    if (!Object.isFrozen(definition) || !Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius)
        || radius < 0 || radius > 1000000 || !name.test(layerId)
        || !definition.layers.some(layer => layer.id === layerId && layer.enabled))
        throw new RangeError("world partition paint input is invalid");
    const radiusSquared = radius * radius;
    let changed = 0;
    const cells = Object.freeze(definition.cells.map(cell => {
        const dx = x < cell.minimumX ? cell.minimumX
            - x : x > cell.maximumX ? x - cell.maximumX : 0, dz = z < cell.minimumZ ? cell.minimumZ - z : z > cell.maximumZ ? z - cell.maximumZ : 0;
        if (dx * dx + dz * dz > radiusSquared || cell.layerId === layerId)
            return cell;
        changed += 1;
        return Object.freeze({ ...cell, layerId });
    }));
    if (changed === 0)
        throw new RangeError("world partition paint stroke changed no cells");
    return Object.freeze({ ...definition, bounds: Object.freeze({ ...definition.bounds }),
        layers: Object.freeze(definition.layers.map(layer => Object.freeze({ ...layer }))), cells });
}
/** AX-WLD-053 */
export function composeWorldPartitionPortals(definition:
WorldPartitionDefinition, portals: readonly WorldPartitionPortal[]): Readonly<Record<string, readonly string[]>> {
    if (!Object.isFrozen(definition) || !Array.isArray(portals) || !Object.isFrozen(portals) || portals.length > 65536)
        throw new RangeError("world partition portal input is invalid");
    const cells = new Set(definition.cells.map(cell => cell.id)), ids = new Set<string>(), adjacency = new Map<string, Set<string>>();
    for (const portal of portals) {
        if (!Object.isFrozen(portal) || !name.test(portal.id) || ids.has(portal.id) || !cells.has(portal.fromCellId)
            || !cells.has(portal.toCellId) || portal.fromCellId === portal.toCellId)
            throw new RangeError("world partition portal is invalid");
        ids.add(portal.id);
        for (const [from, to] of [[portal.fromCellId, portal.toCellId], [portal.toCellId, portal.fromCellId]] as const) {
            const targets = adjacency.get(from) ?? new Set<string>();
            targets.add(to);
            adjacency.set(from, targets);
        }
    }
    return Object.freeze(Object.fromEntries([...adjacency].sort(([left], [right]) => left.localeCompare(right))
        .map(([cellId, targets]) => [cellId, Object.freeze([...targets].sort())])));
}
/** AX-WLD-054 */
export function resolveWorldPartitionReferences(definition:
WorldPartitionDefinition, loadedCellIds: readonly string[], availableEntityIds: readonly string[]): WorldPartitionReferenceStatus {
    if (!Object.isFrozen(definition) || !Array.isArray(loadedCellIds) || !Object.isFrozen(loadedCellIds)
        || !Array.isArray(availableEntityIds) || !Object.isFrozen(availableEntityIds)
        || new Set(loadedCellIds).size !== loadedCellIds.length || new Set(availableEntityIds).size !== availableEntityIds.length)
        throw new RangeError("world partition reference input is invalid");
    const cells = new Map(definition.cells.map(cell => [cell.id, cell]));
    if (loadedCellIds.some(id => !cells.has(id)))
        throw new RangeError("world partition loaded cell is missing");
    const loaded = new Set(loadedCellIds), available = new Set(availableEntityIds), unloaded = new Set<string>(), missing = new Set<string>();
    for (const cell of definition.cells)
        for (const entityId of cell.entityIds)
            if (!loaded.has(cell.id))
                unloaded.add(entityId);
            else if (!available.has(entityId))
                missing.add(entityId);
    return Object.freeze({ unloadedEntityIds: Object.freeze([...unloaded].sort()), missingEntityIds: Object.freeze([...missing].sort()) });
}
