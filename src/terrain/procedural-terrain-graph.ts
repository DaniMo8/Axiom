const COORDINATE_LIMIT = 1048576;
const HEIGHT_LIMIT = 10000000;
const idPattern = /^[a-z][a-z0-9._-]{0,63}$/u;
export type ProceduralTerrainNode = Readonly<{
    id: string;
    kind: "constant";
    millimetres: number;
}> | Readonly<{
    id: string;
    kind: "noise";
    period: number;
    amplitudeMillimetres: number;
}> | Readonly<{
    id: string;
    kind: "add";
    a: string;
    b: string;
}> | Readonly<{
    id: string;
    kind: "multiply";
    input: string;
    permille: number;
}> | Readonly<{
    id: string;
    kind: "clamp";
    input: string;
    minMillimetres: number;
    maxMillimetres: number;
}> | Readonly<{
    id: string;
    kind: "terrace";
    input: string;
    stepMillimetres: number;
}>;
export interface ProceduralTerrainGraphDefinition {
    readonly seed: number;
    readonly output: string;
    readonly nodes: readonly ProceduralTerrainNode[];
}
export interface ProceduralTerrainGraph {
    readonly nodeCount: number;
    readonly closed: boolean;
}
interface CompiledNode {
    kind: ProceduralTerrainNode["kind"];
    first: number;
    second: number;
    p0: number;
    p1: number;
}
interface State {
    definition: ProceduralTerrainGraphDefinition;
    nodes: CompiledNode[];
    scratch: Float64Array | null;
    output: number;
    seed: number;
    closed: boolean;
}
const states = new WeakMap<ProceduralTerrainGraph, State>();
const requireGraph = (graph: ProceduralTerrainGraph): State => {
    const state = states.get(graph);
    if (state === undefined || state.closed || state.scratch === null || !Object.isFrozen(graph))
        throw new TypeError("procedural terrain graph is closed or foreign");
    return state;
};
const graphHash = (x: number, z: number, seed: number): number => {
    let value = (Math.imul(x, 0x9e3779b1) ^ Math.imul(z, 0x85ebca77) ^ seed) >>> 0;
    value = Math.imul(value ^ value >>> 16, 0x7feb352d);
    value = Math.imul(value ^ value >>> 15, 0x846ca68b);
    return (value ^ value >>> 16) >>> 0;
};
const graphNoise = (x: number, z: number, period: number, seed: number): number => {
    const cellX = Math.floor(x / period), cellZ = Math.floor(z / period);
    const fractionX = (x - cellX * period) / period, fractionZ = (z - cellZ * period) / period;
    const smoothX = fractionX * fractionX * (3 - 2 * fractionX);
    const smoothZ = fractionZ * fractionZ * (3 - 2 * fractionZ);
    const sample = (sampleX: number, sampleZ: number): number => ((graphHash(sampleX, sampleZ, seed) & 65535) / 32767.5) - 1;
    const north = sample(cellX, cellZ) * (1 - smoothX) + sample(cellX + 1, cellZ) * smoothX;
    const south = sample(cellX, cellZ + 1) * (1 - smoothX) + sample(cellX + 1, cellZ + 1) * smoothX;
    return north * (1 - smoothZ) + south * smoothZ;
};
const evaluateCompiled = (state: State, x: number, z: number): number => {
    const scratch = state.scratch!;
    for (let index = 0; index < state.nodes.length; index += 1) {
        const node = state.nodes[index]!;
        switch (node.kind) {
            case "constant":
                scratch[index] = node.p0;
                break;
            case "noise":
                scratch[index] = graphNoise(x, z, node.p0, state.seed ^ index) * node.p1;
                break;
            case "add":
                scratch[index] = scratch[node.first]! + scratch[node.second]!;
                break;
            case "multiply":
                scratch[index] = scratch[node.first]! * node.p0 / 1000;
                break;
            case "clamp":
                scratch[index] = Math.max(node.p0, Math.min(node.p1, scratch[node.first]!));
                break;
            case "terrace":
                scratch[index] = Math.round(scratch[node.first]! / node.p0) * node.p0;
                break;
        }
    }
    return Math.max(-HEIGHT_LIMIT, Math.min(HEIGHT_LIMIT, Math.round(scratch[state.output]!)));
};
/** AX-TER-026 */
export function compileProceduralTerrainGraph(definition: Readonly<ProceduralTerrainGraphDefinition>): ProceduralTerrainGraph {
    if (typeof definition !== "object" || definition === null || !Object.isFrozen(definition)
        || !Number.isInteger(definition.seed) || definition.seed < 0 || definition.seed > 0xffffffff
        || !idPattern.test(definition.output) || !Array.isArray(definition.nodes)
        || !Object.isFrozen(definition.nodes) || definition.nodes.length < 1 || definition.nodes.length > 128)
        throw new RangeError("procedural terrain graph definition is invalid");
    const ids = new Map<string, number>(), nodes: CompiledNode[] = [];
    const copied: ProceduralTerrainNode[] = [];
    for (const source of definition.nodes) {
        if (typeof source !== "object" || source === null || !Object.isFrozen(source)
            || !idPattern.test(source.id) || ids.has(source.id))
            throw new RangeError("procedural terrain node is invalid");
        const reference = (id: string): number => ids.get(id) ?? -1;
        let node: CompiledNode;
        if (source.kind === "constant" && Number.isInteger(source.millimetres)
            && Math.abs(source.millimetres) <= HEIGHT_LIMIT)
            node = { kind: source.kind, first: -1, second: -1, p0: source.millimetres, p1: 0 };
        else if (source.kind === "noise" && Number.isInteger(source.period) && source.period >= 1 && source.period <= 65536
            && Number.isInteger(source.amplitudeMillimetres) && Math.abs(source.amplitudeMillimetres) <= HEIGHT_LIMIT)
            node = { kind: source.kind, first: -1, second: -1, p0: source.period, p1: source.amplitudeMillimetres };
        else if (source.kind === "add" && reference(source.a) >= 0 && reference(source.b) >= 0)
            node = { kind: source.kind, first: reference(source.a), second: reference(source.b), p0: 0, p1: 0 };
        else if (source.kind === "multiply" && reference(source.input) >= 0 && Number.isInteger(source.permille)
            && Math.abs(source.permille) <= 16000)
            node = { kind: source.kind, first: reference(source.input), second: -1, p0: source.permille, p1: 0 };
        else if (source.kind === "clamp" && reference(source.input) >= 0 && Number.isInteger(source.minMillimetres)
            && Number.isInteger(source.maxMillimetres) && source.minMillimetres >= -HEIGHT_LIMIT
            && source.maxMillimetres <= HEIGHT_LIMIT && source.minMillimetres <= source.maxMillimetres)
            node = { kind: source.kind, first: reference(source.input), second: -1,
                p0: source.minMillimetres, p1: source.maxMillimetres };
        else if (source.kind === "terrace" && reference(source.input) >= 0 && Number.isInteger(source.stepMillimetres)
            && source.stepMillimetres >= 1 && source.stepMillimetres <= HEIGHT_LIMIT)
            node = { kind: source.kind, first: reference(source.input), second: -1, p0: source.stepMillimetres, p1: 0 };
        else
            throw new RangeError("procedural terrain node parameters or dependency are invalid");
        ids.set(source.id, nodes.length);
        nodes.push(node);
        copied.push(Object.freeze({ ...source }));
    }
    const output = ids.get(definition.output);
    if (output === undefined)
        throw new RangeError("procedural terrain output is missing");
    const ownedDefinition = Object.freeze({ seed: definition.seed, output: definition.output,
        nodes: Object.freeze(copied) });
    const state: State = { definition: ownedDefinition, nodes, scratch: new Float64Array(nodes.length),
        output, seed: definition.seed, closed: false };
    let graph: ProceduralTerrainGraph;
    graph = Object.freeze(Object.defineProperties({}, {
        nodeCount: { enumerable: true, get: () => state.closed ? 0 : state.nodes.length },
        closed: { enumerable: true, get: () => state.closed }
    })) as ProceduralTerrainGraph;
    states.set(graph, state);
    return graph;
}
/** AX-TER-027 */
export function evaluateProceduralTerrainGraph(graph: ProceduralTerrainGraph, x: number, z: number): number {
    const state = requireGraph(graph);
    if (!Number.isInteger(x) || !Number.isInteger(z) || Math.abs(x) > COORDINATE_LIMIT || Math.abs(z) > COORDINATE_LIMIT)
        throw new RangeError("procedural terrain coordinate is invalid");
    return evaluateCompiled(state, x, z);
}
/** AX-TER-028 */
export function bakeProceduralTerrainPreview(graph:
ProceduralTerrainGraph, originX: number, originZ: number, resolution: number, spacing: number, output: Int32Array): number {
    const state = requireGraph(graph);
    if (!Number.isInteger(originX) || !Number.isInteger(originZ) || !Number.isInteger(resolution)
        || resolution < 2 || resolution > 257 || !Number.isInteger(spacing) || spacing < 1 || spacing > 4096
        || !(output instanceof Int32Array) || output.length !== resolution * resolution
        || Math.abs(originX) + (resolution - 1) * spacing > COORDINATE_LIMIT
        || Math.abs(originZ) + (resolution - 1) * spacing > COORDINATE_LIMIT)
        throw new RangeError("procedural terrain preview request is invalid");
    let cursor = 0;
    for (let z = 0; z < resolution; z += 1)
        for (let x = 0; x < resolution; x += 1)
            output[cursor++] = evaluateCompiled(state, originX + x * spacing, originZ + z * spacing);
    return cursor;
}
/** AX-TER-029 */
export function copyProceduralTerrainGraphDefinition(graph: ProceduralTerrainGraph): ProceduralTerrainGraphDefinition {
    const source = requireGraph(graph).definition;
    return Object.freeze({ seed: source.seed, output: source.output,
        nodes: Object.freeze(source.nodes.map(node => Object.freeze({ ...node }))) });
}
/** AX-TER-030 */
export function destroyProceduralTerrainGraph(graph: ProceduralTerrainGraph): void {
    const state = states.get(graph);
    if (state === undefined || !Object.isFrozen(graph))
        throw new TypeError("procedural terrain graph is foreign");
    if (state.closed)
        return;
    state.nodes.length = 0;
    state.scratch = null;
    state.closed = true;
}
