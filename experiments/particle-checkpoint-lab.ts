export interface ParticleCheckpointMeasurement {
    readonly emitterCount: number;
    readonly checkpointBytes: number;
    readonly liveGpuBytes: number;
    readonly checkpointFraction: number;
    readonly replayTicks: number;
    readonly reconstructionExact: boolean;
    readonly adopted: boolean;
}
function advanceEmitters(state: Uint32Array, tickCount: number): void {
    for (let tick = 0; tick < tickCount; tick += 1) {
        for (let emitter = 0; emitter < state.length; emitter += 1) {
            state[emitter] = Math.imul(state[emitter]!, 1664525) + 1013904223 >>> 0;
        }
    }
}
export function measureParticleCheckpoint(emitterCount = 1024, particleCount = 250000, replayTicks = 120): ParticleCheckpointMeasurement {
    if (!Number.isSafeInteger(emitterCount) || emitterCount < 1 || emitterCount > 65536) {
        throw new RangeError("emitterCount");
    }
    if (!Number.isSafeInteger(particleCount) || particleCount < 1 || particleCount > 1000000) {
        throw new RangeError("particleCount");
    }
    if (!Number.isSafeInteger(replayTicks) || replayTicks < 0 || replayTicks > 120) {
        throw new RangeError("replayTicks");
    }
    const uninterrupted = new Uint32Array(emitterCount);
    for (let emitter = 0; emitter < emitterCount; emitter += 1)
        uninterrupted[emitter] = emitter + 1;
    advanceEmitters(uninterrupted, 480);
    const checkpoint = uninterrupted.slice();
    advanceEmitters(uninterrupted, replayTicks);
    const reconstructed = checkpoint.slice();
    advanceEmitters(reconstructed, replayTicks);
    let reconstructionExact = true;
    for (let emitter = 0; emitter < emitterCount; emitter += 1) {
        if (uninterrupted[emitter] !== reconstructed[emitter])
            reconstructionExact = false;
    }
    const checkpointBytes = checkpoint.byteLength + 32;
    const liveGpuBytes = particleCount * 32;
    const checkpointFraction = checkpointBytes / liveGpuBytes;
    return Object.freeze({
        emitterCount,
        checkpointBytes,
        liveGpuBytes,
        checkpointFraction,
        replayTicks,
        reconstructionExact,
        adopted: checkpointFraction <= .1 && replayTicks <= 120 && reconstructionExact
    });
}
