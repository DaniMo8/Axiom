declare const process: {
    readonly argv: readonly string[];
};
export interface AssetResidencyExperimentReport {
    readonly entryCount: number;
    readonly requestCount: number;
    readonly budgetBytes: number;
    readonly lruP95StallMicroseconds: number;
    readonly valueP95StallMicroseconds: number;
    readonly stallImprovementRatio: number;
    readonly lruEvictions: number;
    readonly valueEvictions: number;
    readonly evictionChurnRatio: number;
    readonly adopted: boolean;
}
interface SimulationResult {
    readonly p95: number;
    readonly evictions: number;
}
function simulateResidency(bytes: Uint32Array, rebuild: Uint32Array, requests: Uint32Array, budget: number, valuePolicy: boolean): SimulationResult {
    const resident = new Uint8Array(bytes.length), lastUse = new Uint32Array(bytes.length), stalls: number[] = [];
    let retained = 0, generation = 0, evictions = 0;
    for (const requested of requests) {
        generation += 1;
        if (resident[requested] === 0) {
            stalls.push(rebuild[requested]!);
            retained += bytes[requested]!;
            resident[requested] = 1;
            while (retained > budget) {
                let victim = -1;
                for (let candidate = 0; candidate < resident.length; candidate += 1) {
                    if (resident[candidate] === 0 || candidate === requested)
                        continue;
                    if (victim < 0) {
                        victim = candidate;
                        continue;
                    }
                    if (valuePolicy) {
                        const left = bytes[candidate]! * rebuild[victim]!, right = bytes[victim]! * rebuild[candidate]!;
                        if (left > right || left === right && (lastUse[candidate]! < lastUse[victim]!
                            || lastUse[candidate] === lastUse[victim] && candidate < victim))
                            victim = candidate;
                    }
                    else if (lastUse[candidate]! < lastUse[victim]!
                        || lastUse[candidate] === lastUse[victim] && candidate < victim)
                        victim = candidate;
                }
                if (victim < 0)
                    throw new RangeError("residency budget cannot contain requested asset");
                resident[victim] = 0;
                retained -= bytes[victim]!;
                evictions += 1;
            }
        }
        lastUse[requested] = generation;
    }
    stalls.sort((left, right) => left - right);
    return Object.freeze({ p95: stalls[Math.max(0, Math.ceil(stalls.length * .95) - 1)] ?? 0, evictions });
}
/** Research-only M22 deterministic residency-policy comparison. */
export function runAssetResidencyExperiment(entryCount: number, requestCount: number, budgetBytes: number): AssetResidencyExperimentReport {
    if (!Number.isInteger(entryCount) || entryCount < 32 || entryCount > 4096 || !Number.isInteger(requestCount)
        || requestCount < entryCount || requestCount > 1000000 || !Number.isSafeInteger(budgetBytes)
        || budgetBytes < 1048576 || budgetBytes > 1073741824)
        throw new RangeError("residency experiment limits are invalid");
    const bytes = new Uint32Array(entryCount), rebuild = new Uint32Array(entryCount), requests = new Uint32Array(requestCount);
    for (let asset = 0; asset < entryCount; asset += 1) {
        const expensive = asset % 16 === 0;
        bytes[asset] = expensive ? 262144 : 1048576 + asset % 4 * 262144;
        rebuild[asset] = expensive ? 12000 + asset % 7 * 500 : 300 + asset % 11 * 30;
    }
    let random = 0x6d2b79f5;
    for (let request = 0; request < requestCount; request += 1) {
        random ^= random << 13;
        random ^= random >>> 17;
        random ^= random << 5;
        const hot = request % 5 !== 0;
        requests[request] = hot ? ((random >>> 0) % Math.max(2, Math.floor(entryCount / 8)))
            : ((random >>> 0) % entryCount);
    }
    const lru = simulateResidency(bytes, rebuild, requests, budgetBytes, false);
    const value = simulateResidency(bytes, rebuild, requests, budgetBytes, true);
    const stallImprovementRatio = lru.p95 === 0 ? 0 : (lru.p95 - value.p95) / lru.p95;
    const evictionChurnRatio = lru.evictions === 0 ? 0 : (value.evictions - lru.evictions) / lru.evictions;
    return Object.freeze({ entryCount, requestCount, budgetBytes, lruP95StallMicroseconds: lru.p95,
        valueP95StallMicroseconds: value.p95, stallImprovementRatio, lruEvictions: lru.evictions,
        valueEvictions: value.evictions, evictionChurnRatio, adopted: stallImprovementRatio >= .25 && evictionChurnRatio <= .05 });
}
if (process.argv[1]?.endsWith("asset-residency-lab.ts"))
    console.log(JSON.stringify(runAssetResidencyExperiment(512, 50000, 33554432), null, 2));
