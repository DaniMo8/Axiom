export interface RenderWorkSortExperimentResult {
    readonly itemCount: number;
    readonly comparisonMilliseconds: number;
    readonly radixMilliseconds: number;
    readonly radixBytes: number;
    readonly matches: boolean;
    readonly checksum: number;
}
function compareWork(left:
number, right: number, pass: Uint32Array, program: Uint32Array, material: Uint32Array, primitive: Uint32Array, entity: Uint32Array): number {
    return pass[left]! - pass[right]! || program[left]! - program[right]! || material[left]! - material[right]!
        || primitive[left]! - primitive[right]! || entity[left]! - entity[right]! || left - right;
}
function radixField(source: Uint32Array, target: Uint32Array, values: Uint32Array, counts: Uint32Array): void {
    for (let shift = 0; shift < 32; shift += 8) {
        counts.fill(0);
        for (let index = 0; index < source.length; index += 1)
            counts[values[source[index]!]! >>> shift & 255] += 1;
        let offset = 0;
        for (let bucket = 0; bucket < 256; bucket += 1) {
            const count = counts[bucket]!;
            counts[bucket] = offset;
            offset += count;
        }
        for (let index = 0; index < source.length; index += 1) {
            const item = source[index]!, bucket = values[item]! >>> shift & 255;
            target[counts[bucket]!] = item;
            counts[bucket] += 1;
        }
        source.set(target);
    }
}
/** Research-only M23 canonical render-work ordering control. */
export function runRenderWorkSortExperiment(itemCount: number): RenderWorkSortExperimentResult {
    if (!Number.isInteger(itemCount) || itemCount < 1 || itemCount > 100000)
        throw new RangeError("render-work experiment count is invalid");
    const pass = new Uint32Array(itemCount), program = new Uint32Array(itemCount), material = new Uint32Array(itemCount);
    const primitive = new Uint32Array(itemCount), entity = new Uint32Array(itemCount), stateKey = new Uint32Array(itemCount);
    let seed = 0x91e10da5;
    for (let item = 0; item < itemCount; item += 1) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        pass[item] = seed & 3;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        program[item] = seed & 31;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        material[item] = seed & 4095;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        primitive[item] = seed & 4095;
        entity[item] = item + 1;
        stateKey[item] = (pass[item]! << 29 | program[item]! << 24 | material[item]! << 12 | primitive[item]!) >>> 0;
    }
    const comparison = Array.from({ length: itemCount }, (_, index) => index), started = performance.now();
    comparison.sort((left, right) => compareWork(left, right, pass, program, material, primitive, entity));
    const comparisonMilliseconds = performance.now() - started, indices = new Uint32Array(itemCount), scratch = new Uint32Array(itemCount);
    for (let item = 0; item < itemCount; item += 1)
        indices[item] = item;
    const counts = new Uint32Array(256), radixStarted = performance.now();
    radixField(indices, scratch, entity, counts);
    radixField(indices, scratch, stateKey, counts);
    const radixMilliseconds = performance.now() - radixStarted;
    let matches = true, checksum = 0;
    for (let item = 0; item < itemCount; item += 1) {
        if (indices[item] !== comparison[item])
            matches = false;
        checksum = (checksum + Math.imul(indices[item]! + 1, item + 1)) >>> 0;
    }
    return Object.freeze({ itemCount, comparisonMilliseconds, radixMilliseconds,
        radixBytes: indices.byteLength + scratch.byteLength + stateKey.byteLength + counts.byteLength, matches, checksum });
}
