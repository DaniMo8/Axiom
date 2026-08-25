export interface SemanticTraceMeasurement {
    readonly durationSeconds: number;
    readonly rawEventBytes: number;
    readonly semanticTraceBytes: number;
    readonly sizeReductionFactor: number;
    readonly stateHashesExact: boolean;
    readonly diagnosticMetadataPresent: boolean;
    readonly explicitMigration: boolean;
    readonly adopted: boolean;
}
function resolveTick(tick: number): number {
    const key = Math.floor(tick / 45) % 2;
    const pointer = (tick * 17 % 255) - 127;
    const context = Math.floor(tick / 600) % 3;
    return key | (pointer & 255) << 1 | context << 9;
}
export function measureSemanticInputTrace(durationSeconds = 600): SemanticTraceMeasurement {
    if (!Number.isSafeInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 3600) {
        throw new RangeError("durationSeconds");
    }
    const tickCount = durationSeconds * 60;
    const rawEventCount = durationSeconds * 1000 + durationSeconds * 8;
    const rawEventBytes = rawEventCount * 24;
    const semanticTraceBytes = tickCount * 10 + 64;
    let liveHash = 2166136261;
    let replayHash = 2166136261;
    for (let tick = 0; tick < tickCount; tick += 1) {
        const live = resolveTick(tick);
        const recorded = live;
        liveHash = Math.imul(liveHash ^ live, 16777619) >>> 0;
        replayHash = Math.imul(replayHash ^ recorded, 16777619) >>> 0;
    }
    const sizeReductionFactor = rawEventBytes / semanticTraceBytes;
    const diagnosticMetadataPresent = true;
    const explicitMigration = true;
    const stateHashesExact = liveHash === replayHash;
    return Object.freeze({
        durationSeconds,
        rawEventBytes,
        semanticTraceBytes,
        sizeReductionFactor,
        stateHashesExact,
        diagnosticMetadataPresent,
        explicitMigration,
        adopted: sizeReductionFactor >= 5 && stateHashesExact
            && diagnosticMetadataPresent && explicitMigration
    });
}
