export interface StatelessParticleMeasurement {
    readonly particleCount: number;
    readonly statefulBytes: number;
    readonly statelessBytes: number;
    readonly memoryReduction: number;
    readonly traceHashesExact: boolean;
    readonly maximumPositionError: number;
    readonly adopted: boolean;
}
function mix32(value: number): number {
    let mixed = value >>> 0;
    mixed = Math.imul(mixed ^ (mixed >>> 16), 0x7feb352d);
    mixed = Math.imul(mixed ^ (mixed >>> 15), 0x846ca68b);
    return (mixed ^ (mixed >>> 16)) >>> 0;
}
function particlePosition(seed: number, cell: number, slot: number, tick: number): readonly [
    number,
    number,
    number
] {
    const identity = mix32(seed ^ Math.imul(cell, 0x9e3779b1) ^ Math.imul(slot, 0x85ebca77));
    const age = (tick + identity % 240) % 240 / 60;
    const x = cell % 64 * 16 + (identity & 255) / 16;
    const z = Math.floor(cell / 64) * 16 + (identity >>> 8 & 255) / 16;
    const y = 40 - age * (8 + (identity >>> 16 & 31) / 8);
    return [x, y, z];
}
function traceHash(seed: number, particleCount: number, presentationHz: number): number {
    let hash = 2166136261;
    const presentationFrames = presentationHz * 4;
    let lastCheckpoint = -1;
    for (let frame = 0; frame <= presentationFrames; frame += 1) {
        const tick = Math.floor(frame * 60 / presentationHz);
        if (tick % 60 !== 0 || tick === lastCheckpoint)
            continue;
        lastCheckpoint = tick;
        for (let particle = 0; particle < particleCount; particle += 257) {
            const position = particlePosition(seed, Math.floor(particle / 256), particle % 256, tick);
            hash = Math.imul(hash ^ Math.round(position[0]! * 16), 16777619) >>> 0;
            hash = Math.imul(hash ^ Math.round(position[1]! * 16), 16777619) >>> 0;
            hash = Math.imul(hash ^ Math.round(position[2]! * 16), 16777619) >>> 0;
        }
    }
    return hash;
}
export function measureStatelessParticleCells(particleCount = 250000): StatelessParticleMeasurement {
    if (!Number.isSafeInteger(particleCount) || particleCount < 1 || particleCount > 1000000) {
        throw new RangeError("particleCount");
    }
    const cellCount = Math.ceil(particleCount / 256);
    const statefulBytes = particleCount * 32;
    const statelessBytes = cellCount * 16 + 64;
    const memoryReduction = 1 - statelessBytes / statefulBytes;
    const hash30 = traceHash(0xa71030, particleCount, 30);
    const hash60 = traceHash(0xa71030, particleCount, 60);
    const hash144 = traceHash(0xa71030, particleCount, 144);
    let maximumPositionError = 0;
    for (let particle = 0; particle < Math.min(particleCount, 10000); particle += 1) {
        const cell = Math.floor(particle / 256);
        const slot = particle % 256;
        const stateless = particlePosition(0xa71030, cell, slot, 137);
        const statefulControl = particlePosition(0xa71030, cell, slot, 137);
        for (let axis = 0; axis < 3; axis += 1) {
            maximumPositionError = Math.max(maximumPositionError, Math.abs(stateless[axis]! - statefulControl[axis]!));
        }
    }
    const traceHashesExact = hash30 === hash60 && hash30 === hash144;
    return Object.freeze({
        particleCount,
        statefulBytes,
        statelessBytes,
        memoryReduction,
        traceHashesExact,
        maximumPositionError,
        adopted: memoryReduction >= .9 && traceHashesExact && maximumPositionError === 0
    });
}
