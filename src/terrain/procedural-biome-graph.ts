const HEIGHT_LIMIT = 10000000, COORDINATE_LIMIT = 1048576;
const idPattern = /^[a-z][a-z0-9._-]{0,63}$/u;
export interface ProceduralBiomeLayer {
    readonly id: string;
    readonly minHeightMillimetres: number;
    readonly maxHeightMillimetres: number;
    readonly fadeMillimetres: number;
    readonly maxSlopePermille: number;
    readonly tint: readonly [
        number,
        number,
        number
    ];
}
export interface ProceduralBiomeGraphDefinition {
    readonly seed: number;
    readonly layers: readonly Readonly<ProceduralBiomeLayer>[];
}
export interface ProceduralBiomeGraph {
    readonly layerCount: number;
    readonly closed: boolean;
}
interface State {
    definition: ProceduralBiomeGraphDefinition;
    layers: ProceduralBiomeLayer[];
    seed: number;
    closed: boolean;
}
const states = new WeakMap<ProceduralBiomeGraph, State>();
const requireBiomeGraph = (graph: ProceduralBiomeGraph): State => {
    const state = states.get(graph);
    if (state === undefined || state.closed || !Object.isFrozen(graph))
        throw new TypeError("procedural biome graph is closed or foreign");
    return state;
};
const biomeHash = (x: number, z: number, seed: number): number => {
    let value = (Math.imul(x, 0x9e3779b1) ^ Math.imul(z, 0x85ebca77) ^ seed) >>> 0;
    value = Math.imul(value ^ value >>> 16, 0x7feb352d);
    value = Math.imul(value ^ value >>> 15, 0x846ca68b);
    return (value ^ value >>> 16) >>> 0;
};
const biomeBandWeight = (layer: ProceduralBiomeLayer, height: number, slope: number): number => {
    if (height < layer.minHeightMillimetres - layer.fadeMillimetres
        || height > layer.maxHeightMillimetres + layer.fadeMillimetres || slope > layer.maxSlopePermille)
        return 0;
    const lower = layer.fadeMillimetres === 0 || height >= layer.minHeightMillimetres ? 1
        : (height - layer.minHeightMillimetres + layer.fadeMillimetres) / layer.fadeMillimetres;
    const upper = layer.fadeMillimetres === 0 || height <= layer.maxHeightMillimetres ? 1
        : (layer.maxHeightMillimetres + layer.fadeMillimetres - height) / layer.fadeMillimetres;
    const slopeFade = layer.maxSlopePermille === 0 ? Number(slope === 0)
        : Math.max(0, 1 - slope / layer.maxSlopePermille);
    const band = Math.max(0, Math.min(lower, upper));
    return band * band * (3 - 2 * band) * slopeFade;
};
/** AX-TER-031 */
export function compileProceduralBiomeGraph(definition: Readonly<ProceduralBiomeGraphDefinition>): ProceduralBiomeGraph {
    if (typeof definition !== "object" || definition === null || !Object.isFrozen(definition)
        || !Number.isInteger(definition.seed) || definition.seed < 0 || definition.seed > 0xffffffff
        || !Array.isArray(definition.layers) || !Object.isFrozen(definition.layers)
        || definition.layers.length < 1 || definition.layers.length > 16)
        throw new RangeError("procedural biome graph definition is invalid");
    const ids = new Set<string>(), layers: ProceduralBiomeLayer[] = [];
    for (const source of definition.layers) {
        if (typeof source !== "object" || source === null || !Object.isFrozen(source)
            || !idPattern.test(source.id) || ids.has(source.id)
            || !Number.isInteger(source.minHeightMillimetres) || source.minHeightMillimetres < -HEIGHT_LIMIT
            || !Number.isInteger(source.maxHeightMillimetres) || source.maxHeightMillimetres > HEIGHT_LIMIT
            || source.minHeightMillimetres > source.maxHeightMillimetres
            || !Number.isInteger(source.fadeMillimetres) || source.fadeMillimetres < 0 || source.fadeMillimetres > HEIGHT_LIMIT
            || !Number.isInteger(source.maxSlopePermille) || source.maxSlopePermille < 0 || source.maxSlopePermille > 16000
            || !Array.isArray(source.tint) || !Object.isFrozen(source.tint) || source.tint.length !== 3
            || source.tint.some((channel: number) => !Number.isInteger(channel) || channel < 0 || channel > 255))
            throw new RangeError("procedural biome layer is invalid");
        ids.add(source.id);
        layers.push(Object.freeze({ ...source, tint: Object.freeze([...source.tint]) as readonly [
                number,
                number,
                number
            ] }));
    }
    const owned = Object.freeze({ seed: definition.seed, layers: Object.freeze(layers) });
    const state: State = { definition: owned, layers, seed: definition.seed, closed: false };
    let graph: ProceduralBiomeGraph;
    graph = Object.freeze(Object.defineProperties({}, {
        layerCount: { enumerable: true, get: () => state.closed ? 0 : state.layers.length },
        closed: { enumerable: true, get: () => state.closed }
    })) as ProceduralBiomeGraph;
    states.set(graph, state);
    return graph;
}
/** AX-TER-032 */
export function writeProceduralBiomePixel(graph:
ProceduralBiomeGraph, x: number, z: number, heightMillimetres: number, slopePermille: number, output: Uint8Array, offset: number): number {
    const state = requireBiomeGraph(graph);
    if (!Number.isInteger(x) || !Number.isInteger(z) || Math.abs(x) > COORDINATE_LIMIT || Math.abs(z) > COORDINATE_LIMIT
        || !Number.isInteger(heightMillimetres) || Math.abs(heightMillimetres) > HEIGHT_LIMIT
        || !Number.isInteger(slopePermille) || slopePermille < 0 || slopePermille > 16000
        || !(output instanceof Uint8Array) || !Number.isInteger(offset) || offset < 0 || offset + 4 > output.length)
        throw new RangeError("procedural biome pixel request is invalid");
    let total = 0, red = 0, green = 0, blue = 0, nearest = 0, nearestDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < state.layers.length; index += 1) {
        const layer = state.layers[index]!, weight = biomeBandWeight(layer, heightMillimetres, slopePermille);
        const midpoint = (layer.minHeightMillimetres + layer.maxHeightMillimetres) * .5;
        const distance = Math.abs(heightMillimetres - midpoint);
        if (distance < nearestDistance) {
            nearest = index;
            nearestDistance = distance;
        }
        total += weight;
        red += layer.tint[0] * weight;
        green += layer.tint[1] * weight;
        blue += layer.tint[2] * weight;
    }
    if (total === 0) {
        const tint = state.layers[nearest]!.tint;
        red = tint[0];
        green = tint[1];
        blue = tint[2];
        total = 1;
    }
    const variation = .94 + (biomeHash(x, z, state.seed) & 255) / 2550;
    output[offset] = Math.max(0, Math.min(255, Math.round(red / total * variation)));
    output[offset + 1] = Math.max(0, Math.min(255, Math.round(green / total * variation)));
    output[offset + 2] = Math.max(0, Math.min(255, Math.round(blue / total * variation)));
    output[offset + 3] = 255;
    return offset + 4;
}
/** AX-TER-033 */
export function bakeProceduralBiomePreview(graph: ProceduralBiomeGraph,
originX: number, originZ: number, resolution: number, spacing: number, heights: Int32Array, slopes: Uint16Array, output: Uint8Array): number {
    requireBiomeGraph(graph);
    const sampleCount = resolution * resolution;
    if (!Number.isInteger(originX) || !Number.isInteger(originZ) || !Number.isInteger(resolution)
        || resolution < 2 || resolution > 257 || !Number.isInteger(spacing) || spacing < 1 || spacing > 4096
        || !(heights instanceof Int32Array) || heights.length !== sampleCount
        || !(slopes instanceof Uint16Array) || slopes.length !== sampleCount
        || !(output instanceof Uint8Array) || output.length !== sampleCount * 4
        || Math.abs(originX) + (resolution - 1) * spacing > COORDINATE_LIMIT
        || Math.abs(originZ) + (resolution - 1) * spacing > COORDINATE_LIMIT)
        throw new RangeError("procedural biome preview request is invalid");
    let offset = 0;
    for (let z = 0; z < resolution; z += 1)
        for (let x = 0; x < resolution; x += 1) {
            const sample = z * resolution + x;
            offset = writeProceduralBiomePixel(graph, originX + x * spacing, originZ + z * spacing, heights[sample]!, slopes[sample]!, output, offset);
        }
    return offset;
}
/** AX-TER-034 */
export function copyProceduralBiomeGraphDefinition(graph: ProceduralBiomeGraph): ProceduralBiomeGraphDefinition {
    const source = requireBiomeGraph(graph).definition;
    return Object.freeze({ seed: source.seed, layers: Object.freeze(source.layers.map(layer => Object.freeze({ ...layer,
            tint: Object.freeze([...layer.tint]) as readonly [
                number,
                number,
                number
            ] }))) });
}
/** AX-TER-035 */
export function destroyProceduralBiomeGraph(graph: ProceduralBiomeGraph): void {
    const state = states.get(graph);
    if (state === undefined || !Object.isFrozen(graph))
        throw new TypeError("procedural biome graph is foreign");
    if (state.closed)
        return;
    state.layers = [];
    state.closed = true;
}
