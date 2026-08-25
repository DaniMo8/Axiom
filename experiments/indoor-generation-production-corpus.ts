import { createIndoorGenerationRecipe,
createIndoorScenePlan, destroyIndoorScenePlan, generateIndoorLayout, verifyIndoorLayout } from "../src/generation/indoor-generation.ts";
const freezeRecords = <T>(values: T[]): readonly Readonly<T>[] => Object.freeze(values.map(value => Object.freeze(value)));
const archetypes = freezeRecords([{ id: "room.all", capabilities: 0xffffffff, socketMask: 63 }]);
const branchNodes = freezeRecords(Array.from({ length: 7 }, (_, index) => ({ id: `branch.${index}`,
    requiredCapabilities: 0, acquiredKey: -1, requiredKey: -1 })));
const branchEdges = freezeRecords([{ from: 0, to: 1 }, { from: 0, to: 2 }, { from: 1, to: 3 },
    { from: 2, to: 3 }, { from: 3, to: 4 }, { from: 3, to: 5 }, { from: 4, to: 6 }, { from: 5, to: 6 }]);
const maximumNodes = freezeRecords(Array.from({ length: 128 }, (_, index) => ({ id: `maximum.${index.toString().padStart(3, "0")}`,
    requiredCapabilities: 0, acquiredKey: -1, requiredKey: -1 })));
const maximumEdges = freezeRecords(Array.from({ length: 127 }, (_, index) => ({ from: index, to: index + 1 })));
export interface IndoorGenerationProductionMeasurement {
    readonly seedCount: number;
    readonly solved: number;
    readonly verified: number;
    readonly controlSolved: number;
    readonly checksum: number;
    readonly replayExact: boolean;
    readonly solveRate: number;
    readonly controlRate: number;
    readonly p95Milliseconds: number;
    readonly productP95Milliseconds: number;
}
function now(): number { return typeof performance === "object" ? performance.now() : Date.now(); }
function p95(samples: Float64Array): number { samples.sort(); return samples[Math.ceil(samples.length * .95) - 1]!; }
function hashLayout(values: readonly ArrayLike<number>[]): number {
    let hash = 2166136261;
    for (const valuesColumn of values)
        for (let index = 0; index < valuesColumn.length; index += 1)
            hash = Math.imul(hash ^ valuesColumn[index]!, 16777619) >>> 0;
    return hash;
}
function geometryFirstControl(seed: number): boolean {
    const x = new Int8Array(7), y = new Int8Array(7), z = new Int8Array(7);
    let state = seed >>> 0;
    for (let node = 1; node < 7; node += 1) {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        state >>>= 0;
        const parent = branchEdges.find(edge => edge.to === node)?.from ?? 0, direction = state % 6;
        const delta = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]][direction]!;
        x[node] = x[parent]! + delta[0]!;
        y[node] = y[parent]! + delta[1]!;
        z[node] = z[parent]! + delta[2]!;
    }
    const occupied = new Set<string>();
    for (let node = 0; node < 7; node += 1) {
        const key = `${x[node]}:${y[node]}:${z[node]}`;
        if (occupied.has(key))
            return false;
        occupied.add(key);
    }
    return branchEdges.every(edge => Math.abs(x[edge.from]! - x[edge.to]!) + Math.abs(y[edge.from]! - y[edge.to]!)
        + Math.abs(z[edge.from]! - z[edge.to]!) === 1);
}
export function measureIndoorGenerationProduction(seedCount = 100000): Readonly<IndoorGenerationProductionMeasurement> {
    if (!Number.isSafeInteger(seedCount) || seedCount < 1 || seedCount > 100000)
        throw new RangeError("seed count");
    const branchRecipe = createIndoorGenerationRecipe(branchNodes, branchEdges, archetypes, Object.freeze([]), 0, 6);
    let solved = 0, verified = 0, controlSolved = 0, checksum = 0;
    for (let seed = 0; seed < seedCount; seed += 1) {
        const result = generateIndoorLayout(branchRecipe, seed);
        if (result.status === "solved") {
            solved += 1;
            if (verifyIndoorLayout(branchRecipe, result))
                verified += 1;
            checksum = (checksum + hashLayout([result.x, result.y, result.z, result.archetypes, result.orientations])) >>> 0;
        }
        if (geometryFirstControl(seed))
            controlSolved += 1;
    }
    const maximumRecipe = createIndoorGenerationRecipe(maximumNodes, maximumEdges, archetypes, Object.freeze([]), 0, 127);
    const timings = new Float64Array(Math.min(seedCount, 2000));
    const productTimings = new Float64Array(Math.min(seedCount, 200));
    let replayExact = true;
    for (let seed = 0; seed < timings.length; seed += 1) {
        const start = now(), first = generateIndoorLayout(maximumRecipe, seed);
        timings[seed] = now() - start;
        const second = generateIndoorLayout(maximumRecipe, seed);
        replayExact &&= hashLayout([first.x, first.y, first.z, first.archetypes, first.orientations])
            === hashLayout([second.x, second.y, second.z, second.archetypes, second.orientations]);
    }
    const mappings = freezeRecords([{ archetypeId: "room.all", prefabId: "0123456789abcdef0123456789abcdef" }]);
    for (let seed = 0; seed < productTimings.length; seed += 1) {
        const layout = generateIndoorLayout(maximumRecipe, seed), start = now();
        const plan = createIndoorScenePlan(maximumRecipe, layout, mappings);
        productTimings[seed] = now() - start;
        destroyIndoorScenePlan(plan);
    }
    return Object.freeze({ seedCount, solved, verified, controlSolved, checksum, replayExact,
        solveRate: solved / seedCount, controlRate: controlSolved / seedCount, p95Milliseconds: p95(timings),
        productP95Milliseconds: p95(productTimings) });
}
