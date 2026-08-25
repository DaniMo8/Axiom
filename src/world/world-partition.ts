export interface WorldPartitionDefinition {
    readonly originX: number;
    readonly originZ: number;
    readonly bounds: Readonly<{
        minimumX: number;
        minimumZ: number;
        maximumX: number;
        maximumZ: number;
    }>;
    readonly layers: readonly Readonly<{
        id: string;
        enabled: boolean;
    }>[];
    readonly cells: readonly Readonly<{
        id: string;
        minimumX: number;
        minimumZ: number;
        maximumX: number;
        maximumZ: number;
        layerId: string;
        entityIds: readonly string[];
    }>[];
}
export interface WorldPartition {
    readonly cellCount: number;
    readonly entityReferenceCount: number;
    readonly closed: boolean;
}
export interface WorldPartitionQuery {
    readonly focusX: number;
    readonly focusZ: number;
    readonly radius: number;
    readonly layerIds: readonly string[];
    readonly maximumCells: number;
    readonly maximumEntities: number;
}
export interface WorldPartitionWindow {
    readonly cellIds: readonly string[];
    readonly entityCount: number;
    readonly saturated: boolean;
}
interface State {
    cells: WorldPartitionDefinition["cells"];
    layers: Set<string>;
    references: number;
    closed: boolean;
}
const states = new WeakMap<WorldPartition, State>(), name = /^[a-z][a-z0-9._-]{0,63}$/u;
/** AX-WLD-032 */
export function compileWorldPartition(definition: WorldPartitionDefinition): WorldPartition {
    if (typeof definition !== "object" || definition === null || !Object.isFrozen(definition) || !Object.isFrozen(definition.bounds)
        || !Array.isArray(definition.layers) || !Object.isFrozen(definition.layers) || definition.layers.length < 1 || definition.layers.length > 256
        || !Array.isArray(definition.cells) || !Object.isFrozen(definition.cells) || definition.cells.length > 65536
        || ![definition.originX, definition.originZ, definition.bounds.minimumX, definition.bounds.minimumZ,
            definition.bounds.maximumX, definition.bounds.maximumZ].every(Number.isFinite)
        || definition.bounds.minimumX >= definition.bounds.maximumX || definition.bounds.minimumZ >= definition.bounds.maximumZ)
        throw new RangeError("world partition definition is invalid");
    const layers = new Set<string>();
    for (const layer of definition.layers) {
        if (!Object.isFrozen(layer) || !name.test(layer.id) || layers.has(layer.id)
            || typeof layer.enabled !== "boolean")
            throw new RangeError("world partition layer is invalid");
        if (layer.enabled)
            layers.add(layer.id);
    }
    const ids = new Set<string>(), entities = new Set<string>();
    let references = 0;
    for (const cell of definition.cells) {
        if (!Object.isFrozen(cell) || !name.test(cell.id) || ids.has(cell.id) || !layers.has(cell.layerId)
            || ![cell.minimumX, cell.minimumZ, cell.maximumX, cell.maximumZ].every(Number.isFinite) || cell.minimumX >= cell.maximumX
            || cell.minimumZ >= cell.maximumZ || cell.minimumX < definition.bounds.minimumX || cell.maximumX > definition.bounds.maximumX
            || cell.minimumZ < definition.bounds.minimumZ || cell.maximumZ > definition.bounds.maximumZ || !Array.isArray(cell.entityIds)
            || !Object.isFrozen(cell.entityIds) || cell.entityIds.length > 65536)
            throw new RangeError("world partition cell is invalid");
        ids.add(cell.id);
        for (const id of cell.entityIds) {
            if (typeof id !== "string" || entities.has(id))
                throw new RangeError("world partition entity membership is invalid");
            entities.add(id);
            references += 1;
        }
    }
    const cells = Object.freeze(definition.cells.map(cell => Object.freeze({ ...cell, entityIds: Object.freeze([...cell.entityIds]) })));
    const state: State = { cells, layers, references, closed: false }, facade = Object.freeze(Object.defineProperties({}, {
        cellCount: { enumerable: true, get: () => state.closed ? 0 : state.cells.length }, entityReferenceCount: { enumerable: true,
            get: () => state.closed ? 0 : state.references }, closed: { enumerable: true, get: () => state.closed }
    })) as WorldPartition;
    states.set(facade, state);
    return facade;
}
/** AX-WLD-033 */
export function queryWorldPartitionCells(partition: WorldPartition, query: WorldPartitionQuery): WorldPartitionWindow {
    const state = states.get(partition);
    if (state === undefined || state.closed || !Object.isFrozen(partition))
        throw new TypeError("world partition is unavailable");
    if (!Object.isFrozen(query) || !Number.isFinite(query.focusX) || !Number.isFinite(query.focusZ) || !Number.isFinite(query.radius)
        || query.radius < 0 || query.radius > 1000000 || !Array.isArray(query.layerIds) || !Object.isFrozen(query.layerIds)
        || !Number.isInteger(query.maximumCells) || query.maximumCells < 1 || query.maximumCells > 65536
        || !Number.isInteger(query.maximumEntities) || query.maximumEntities < 0 || query.maximumEntities > 1000000)
        throw new RangeError("world partition query is invalid");
    const layers = new Set(query.layerIds.length === 0 ? state.layers : query.layerIds), radiusSquared = query.radius * query.radius;
    const candidates = state.cells.map(cell => {
        const dx = query.focusX < cell.minimumX ? cell.minimumX - query.focusX
            : query.focusX > cell.maximumX ? query.focusX - cell.maximumX : 0, dz = query.focusZ < cell.minimumZ ? cell.minimumZ - query.focusZ
            : query.focusZ > cell.maximumZ ? query.focusZ - cell.maximumZ : 0;
        return { cell, distance: dx * dx + dz * dz };
    })
        .filter(value => layers.has(value.cell.layerId) && value.distance <= radiusSquared)
        .sort((left, right) => left.distance - right.distance || left.cell.id.localeCompare(right.cell.id));
    const cellIds: string[] = [];
    let entityCount = 0;
    for (const candidate of candidates) {
        if (cellIds.length >= query.maximumCells
            || entityCount + candidate.cell.entityIds.length > query.maximumEntities)
            break;
        cellIds.push(candidate.cell.id);
        entityCount += candidate.cell.entityIds.length;
    }
    return Object.freeze({ cellIds: Object.freeze(cellIds), entityCount, saturated: cellIds.length < candidates.length });
}
/** AX-WLD-034 */
export function destroyWorldPartition(partition: WorldPartition): void {
    const state = states.get(partition);
    if (state === undefined || !Object.isFrozen(partition))
        throw new TypeError("world partition is foreign");
    if (state.closed)
        return;
    state.cells = Object.freeze([]);
    state.layers.clear();
    state.references = 0;
    state.closed = true;
}
