import type { TerrainEdit } from "./terrain-world.ts";
export type TerrainAuthoringStroke = Readonly<{
    kind: "height";
    edits: readonly TerrainEdit[];
}> | Readonly<{
    kind: "biome";
    biomeId: string;
    samples: readonly Readonly<{
        globalX: number;
        globalZ: number;
        weight: number;
    }>[];
}>;
export interface TerrainStrokeReceipt {
    readonly kind: "height" | "biome";
    readonly generation: number;
    readonly dirtyChunks: readonly string[];
}
export interface TerrainAuthoringSession {
    readonly strokeCount: number;
    readonly generation: number;
    readonly closed: boolean;
}
interface State {
    heights: Map<string, number>;
    biomes: Map<string, number>;
    history: Array<Readonly<{
        stroke: TerrainAuthoringStroke;
        prior: readonly Readonly<{
            key: string;
            value: number | null;
        }>[];
        dirty: readonly string[];
    }>>;
    chunkSize: number;
    capacity: number;
    generation: number;
    closed: boolean;
}
const states = new WeakMap<TerrainAuthoringSession, State>(), biome = /^[a-z][a-z0-9._-]{0,63}$/u;
function requireSession(session: TerrainAuthoringSession): State {
    const state = states.get(session);
    if (state === undefined || state.closed)
        throw new TypeError("terrain authoring session is unavailable");
    return state;
}
function key(x: number, z: number): string { return `${x},${z}`; }
/** AX-TER-022 */
export function createTerrainAuthoringSession(chunkSize: number, historyCapacity: number): TerrainAuthoringSession {
    if (!Number.isInteger(chunkSize) || chunkSize < 2 || chunkSize > 256 || !Number.isInteger(historyCapacity)
        || historyCapacity < 1 || historyCapacity > 4096)
        throw new RangeError("terrain authoring session definition is invalid");
    const state: State = { heights: new Map(), biomes: new Map(), history: [], chunkSize, capacity: historyCapacity, generation: 0, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { strokeCount: { enumerable: true, get: () => state.closed ? 0 : state.history.length },
        generation: { enumerable: true, get: () => state.generation }, closed: { enumerable: true, get: () => state.closed } })) as TerrainAuthoringSession;
    states.set(facade, state);
    return facade;
}
/** AX-TER-023 */
export function commitTerrainAuthoringStroke(session: TerrainAuthoringSession, stroke: TerrainAuthoringStroke): TerrainStrokeReceipt {
    const state = requireSession(session);
    if (!Object.isFrozen(stroke))
        throw new TypeError("terrain stroke is invalid");
    const values = stroke.kind === "height" ? stroke.edits : stroke.samples, target = stroke.kind === "height" ? state.heights : state.biomes;
    if (!Array.isArray(values) || !Object.isFrozen(values) || values.length < 1 || values.length > 65536
        || stroke.kind === "biome" && !biome.test(stroke.biomeId))
        throw new RangeError("terrain stroke values are invalid");
    const prior: Array<Readonly<{
        key: string;
        value: number | null;
    }>> = [], dirty = new Set<string>();
    for (const value of values) {
        if (!Object.isFrozen(value) || !Number.isInteger(value.globalX) || !Number.isInteger(value.globalZ))
            throw new RangeError("terrain stroke sample is invalid");
        const sampleKey = key(value.globalX, value.globalZ);
        const next = stroke.kind === "height" ? (target.get(sampleKey) ?? 0) + (value as TerrainEdit).deltaMillimetres
            : (value as {
                weight: number;
            }).weight;
        if (!Number.isInteger(next) || stroke.kind === "biome" && (next < 0 || next > 255))
            throw new RangeError("terrain stroke sample value is invalid");
        prior.push(Object.freeze({ key: sampleKey, value: target.get(sampleKey) ?? null }));
        if (next === 0)
            target.delete(sampleKey);
        else
            target.set(sampleKey, next);
        dirty.add(`${Math.floor(value.globalX / state.chunkSize)},${Math.floor(value.globalZ / state.chunkSize)}`);
    }
    const dirtyChunks = Object.freeze([...dirty].sort());
    state.history.push(Object.freeze({ stroke, prior: Object.freeze(prior), dirty: dirtyChunks }));
    if (state.history.length > state.capacity)
        state.history.shift();
    state.generation += 1;
    return Object.freeze({ kind: stroke.kind, generation: state.generation, dirtyChunks });
}
/** AX-TER-024 */
export function undoTerrainAuthoringStroke(session: TerrainAuthoringSession): TerrainStrokeReceipt | null {
    const state = requireSession(session), record = state.history.pop();
    if (record === undefined)
        return null;
    const target = record.stroke.kind === "height" ? state.heights : state.biomes;
    for (const prior of record.prior)
        if (prior.value === null)
            target.delete(prior.key);
        else
            target.set(prior.key, prior.value);
    state.generation += 1;
    return Object.freeze({ kind: record.stroke.kind, generation: state.generation, dirtyChunks: record.dirty });
}
/** AX-TER-025 */
export function destroyTerrainAuthoringSession(session: TerrainAuthoringSession): void {
    const state = states.get(session);
    if (state === undefined || !Object.isFrozen(session))
        throw new TypeError("terrain authoring session is foreign");
    if (state.closed)
        return;
    state.heights.clear();
    state.biomes.clear();
    state.history.length = 0;
    state.closed = true;
}
