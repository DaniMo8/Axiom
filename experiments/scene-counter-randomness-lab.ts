export interface CounterRandomnessMeasurement {
    readonly elementCount: number;
    readonly unaffectedExact: boolean;
    readonly bytesPerElement: number;
    readonly sequentialMilliseconds: number;
    readonly counterMilliseconds: number;
    readonly slowdown: number;
    readonly adopted: boolean;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function mix32(value: number): number {
    let mixed = value >>> 0;
    mixed = Math.imul(mixed ^ (mixed >>> 16), 0x21f0aaad);
    mixed = Math.imul(mixed ^ (mixed >>> 15), 0x735a2d97);
    return (mixed ^ (mixed >>> 15)) >>> 0;
}
function counterRandom(seed: number, domain: number, durableId: number): number {
    return mix32(seed ^ Math.imul(domain, 0x9e3779b1) ^ Math.imul(durableId, 0x85ebca77));
}
function fillSequential(output: Uint32Array, seed: number): void {
    let state = seed >>> 0;
    for (let index = 0; index < output.length; index += 1) {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        output[index] = state >>> 0;
    }
}
function fillCounter(output: Uint32Array, seed: number, insertedAt: number): void {
    for (let index = 0; index < output.length; index += 1) {
        const durableId = index < insertedAt ? index : index + 1;
        output[index] = counterRandom(seed, 7, durableId);
    }
}
export function measureCounterRandomness(elementCount = 100000): CounterRandomnessMeasurement {
    if (!Number.isSafeInteger(elementCount) || elementCount < 2 || elementCount > 1000000) {
        throw new RangeError("elementCount");
    }
    const seed = 0xa7105eed;
    const insertedAt = elementCount >>> 1;
    const baseline = new Uint32Array(elementCount);
    const edited = new Uint32Array(elementCount - 1);
    const sequential = new Uint32Array(elementCount);
    const warmup = new Uint32Array(Math.min(elementCount, 4096));
    fillSequential(warmup, seed);
    for (let index = 0; index < warmup.length; index += 1) {
        warmup[index] = counterRandom(seed, 7, index);
    }
    const counterStart = nowMilliseconds();
    for (let index = 0; index < elementCount; index += 1) {
        baseline[index] = counterRandom(seed, 7, index);
    }
    fillCounter(edited, seed, insertedAt);
    const counterMilliseconds = nowMilliseconds() - counterStart;
    let unaffectedExact = true;
    for (let index = 0; index < edited.length; index += 1) {
        const baselineIndex = index < insertedAt ? index : index + 1;
        if (edited[index] !== baseline[baselineIndex])
            unaffectedExact = false;
    }
    const sequentialStart = nowMilliseconds();
    fillSequential(sequential, seed);
    fillSequential(sequential, seed);
    const sequentialMilliseconds = nowMilliseconds() - sequentialStart;
    const normalizedCounterMilliseconds = counterMilliseconds;
    const slowdown = normalizedCounterMilliseconds / sequentialMilliseconds;
    const bytesPerElement = 4;
    return Object.freeze({
        elementCount,
        unaffectedExact,
        bytesPerElement,
        sequentialMilliseconds,
        counterMilliseconds: normalizedCounterMilliseconds,
        slowdown,
        adopted: unaffectedExact && bytesPerElement <= 16 && slowdown <= 1.25
    });
}
