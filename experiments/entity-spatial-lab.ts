export interface EntitySpatialExperimentResult {
    readonly entityCount: number;
    readonly dynamicCount: number;
    readonly iterations: number;
    readonly typedMilliseconds: number;
    readonly sparseMilliseconds: number;
    readonly packedMilliseconds: number;
    readonly typedBytes: number;
    readonly sparseBytes: number;
    readonly packedBytes: number;
    readonly checksum: number;
    readonly bruteMilliseconds: number;
    readonly gridMilliseconds: number;
    readonly bruteVisits: number;
    readonly gridVisits: number;
    readonly matches: boolean;
}
function now(): number { return performance.now(); }
/** Research-only M23 storage/spatial control. */
export function runEntitySpatialExperiment(entityCount: number, dynamicPercent: number, iterations: number): EntitySpatialExperimentResult {
    if (!Number.isInteger(entityCount) || entityCount < 1 || entityCount > 100000 || !Number.isInteger(dynamicPercent)
        || dynamicPercent < 0 || dynamicPercent > 100 || !Number.isInteger(iterations) || iterations < 5 || iterations > 100)
        throw new RangeError("entity spatial experiment inputs are invalid");
    const dynamicCount = Math.floor(entityCount * dynamicPercent / 100), position = new Float32Array(entityCount * 3);
    const velocity = new Float32Array(entityCount * 3), componentMask = new Uint8Array(entityCount);
    const sparse = new Int32Array(entityCount);
    sparse.fill(-1);
    const denseEntities = new Uint32Array(dynamicCount);
    const denseVelocity = new Float32Array(dynamicCount * 3), packedPosition = new Float32Array(dynamicCount * 3);
    for (let entity = 0; entity < entityCount; entity += 1) {
        const offset = entity * 3, x = entity % 317, z = Math.floor(entity / 317);
        position[offset] = x;
        position[offset + 1] = entity % 11 * .1;
        position[offset + 2] = z;
        if (entity < dynamicCount) {
            componentMask[entity] = 1;
            sparse[entity] = entity;
            denseEntities[entity] = entity;
            velocity[offset] = denseVelocity[offset] = (entity % 7 - 3) * .01;
            velocity[offset + 2] = denseVelocity[offset + 2] = (entity % 5 - 2) * .01;
            packedPosition.set(position.subarray(offset, offset + 3), offset);
        }
    }
    let checksumTyped = 0, started = now();
    for (let iteration = 0; iteration < iterations; iteration += 1)
        for (let entity = 0; entity < entityCount; entity += 1)
            if (componentMask[entity] !== 0) {
                const offset = entity * 3;
                checksumTyped += position[offset]! + velocity[offset]!;
            }
    const typedMilliseconds = now() - started;
    let checksumSparse = 0;
    started = now();
    for (let iteration = 0; iteration < iterations; iteration += 1)
        for (let dense = 0; dense < dynamicCount; dense += 1) {
            const entity = denseEntities[dense]!, offset = entity * 3, denseOffset = dense * 3;
            checksumSparse += position[offset]! + denseVelocity[denseOffset]!;
        }
    const sparseMilliseconds = now() - started;
    let checksumPacked = 0;
    started = now();
    for (let iteration = 0; iteration < iterations; iteration += 1)
        for (let dense = 0; dense < dynamicCount; dense += 1) {
            const offset = dense * 3;
            checksumPacked += packedPosition[offset]! + denseVelocity[offset]!;
        }
    const packedMilliseconds = now() - started;
    const columns = 32, rows = Math.ceil(317 / 10), layers = Math.ceil(Math.ceil(entityCount / 317) / 10);
    const heads = new Int32Array(columns * Math.max(1, layers));
    heads.fill(-1);
    const next = new Int32Array(entityCount);
    for (let entity = 0; entity < entityCount; entity += 1) {
        const offset = entity * 3, cellX = Math.floor(position[offset]! / 10), cellZ = Math.floor(position[offset + 2]! / 10);
        const cell = cellZ * columns + cellX;
        next[entity] = heads[cell]!;
        heads[cell] = entity;
    }
    const minimumX = 123, maximumX = 143, minimumZ = 73, maximumZ = 93, brute: number[] = [], grid: number[] = [];
    started = now();
    for (let entity = 0; entity < entityCount; entity += 1) {
        const offset = entity * 3, x = position[offset]!, z = position[offset + 2]!;
        if (x + .5 >= minimumX && x - .5 <= maximumX && z + .5 >= minimumZ && z - .5 <= maximumZ)
            brute.push(entity);
    }
    const bruteMilliseconds = now() - started;
    let gridVisits = 0;
    started = now();
    for (let cellZ = Math.max(0, Math.floor((minimumZ - .5) / 10)); cellZ <= Math.min(layers - 1, Math.floor((maximumZ + .5) / 10)); cellZ += 1)
        for (let cellX = Math.max(0, Math.floor((minimumX - .5) / 10)); cellX <= Math.min(rows - 1, Math.floor((maximumX + .5) / 10)); cellX += 1)
            for (let entity = heads[cellZ * columns + cellX]!; entity >= 0; entity = next[entity]!) {
                gridVisits += 1;
                const offset = entity * 3, x = position[offset]!, z = position[offset + 2]!;
                if (x + .5 >= minimumX && x - .5 <= maximumX && z + .5 >= minimumZ && z - .5 <= maximumZ)
                    grid.push(entity);
            }
    grid.sort((left, right) => left - right);
    const gridMilliseconds = now() - started;
    const matches = brute.length === grid.length && brute.every((value, index) => value === grid[index]);
    if (Math.abs(checksumTyped - checksumSparse) > .001 || Math.abs(checksumTyped - checksumPacked) > .001)
        throw new Error("entity storage controls diverged");
    return Object.freeze({ entityCount, dynamicCount, iterations, typedMilliseconds, sparseMilliseconds, packedMilliseconds,
        typedBytes: position.byteLength + velocity.byteLength + componentMask.byteLength,
        sparseBytes: position.byteLength + sparse.byteLength + denseEntities.byteLength + denseVelocity.byteLength,
        packedBytes: packedPosition.byteLength + denseEntities.byteLength + denseVelocity.byteLength,
        checksum: checksumTyped, bruteMilliseconds, gridMilliseconds, bruteVisits: entityCount, gridVisits, matches });
}
