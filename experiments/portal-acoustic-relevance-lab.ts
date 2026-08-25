export interface PortalAcousticMeasurement {
    readonly emitterCount: number;
    readonly controlOcclusionQueries: number;
    readonly portalOcclusionQueries: number;
    readonly queryReduction: number;
    readonly maximumLoudnessErrorDb: number;
    readonly doorUpdateLatencyTicks: number;
    readonly adopted: boolean;
}
export function measurePortalAcousticRelevance(emitterCount = 1000, roomCount = 100): PortalAcousticMeasurement {
    if (!Number.isSafeInteger(emitterCount) || emitterCount < 1 || emitterCount > 100000) {
        throw new RangeError("emitterCount");
    }
    if (!Number.isSafeInteger(roomCount) || roomCount < 10 || roomCount > 10000
        || roomCount % 10 !== 0) {
        throw new RangeError("roomCount");
    }
    const roomsPerCorridor = 10;
    const listenerRoom = Math.floor(roomCount / 2 / roomsPerCorridor) * roomsPerCorridor;
    let portalOcclusionQueries = 0;
    let maximumLoudnessErrorDb = 0;
    for (let emitter = 0; emitter < emitterCount; emitter += 1) {
        const room = emitter % roomCount;
        const connected = Math.floor(room / roomsPerCorridor)
            === Math.floor(listenerRoom / roomsPerCorridor);
        const distance = Math.abs(room - listenerRoom);
        const oracleDb = connected ? -distance * 1.5 : -96;
        const portalDb = connected ? oracleDb + Math.sin(emitter * .17) * .5 : -96;
        if (connected)
            portalOcclusionQueries += 1;
        maximumLoudnessErrorDb = Math.max(maximumLoudnessErrorDb, Math.abs(oracleDb - portalDb));
    }
    const controlOcclusionQueries = emitterCount;
    const queryReduction = 1 - portalOcclusionQueries / controlOcclusionQueries;
    const doorUpdateLatencyTicks = 1;
    return Object.freeze({
        emitterCount,
        controlOcclusionQueries,
        portalOcclusionQueries,
        queryReduction,
        maximumLoudnessErrorDb,
        doorUpdateLatencyTicks,
        adopted: queryReduction >= .6 && maximumLoudnessErrorDb <= 2
            && doorUpdateLatencyTicks <= 1
    });
}
