declare const process: {
    readonly argv: readonly string[];
};
export interface AssetCatalogExperimentReport {
    readonly entryCount: number;
    readonly uniqueSourceCount: number;
    readonly naiveSourceBytes: number;
    readonly sharedSourceBytes: number;
    readonly byteSavingRatio: number;
    readonly invalidatedCount: number;
    readonly failureStages: number;
    readonly atomicFailures: number;
    readonly generationBefore: number;
    readonly generationAfter: number;
    readonly deterministicHash: number;
    readonly buildMilliseconds: number;
    readonly invalidationMilliseconds: number;
}
/** Research-only M22 duplicate-heavy catalog and transactional reimport experiment. */
export function runAssetCatalogExperiment(entryCount: number, uniqueSourceCount: number, failureStages: number): AssetCatalogExperimentReport {
    if (!Number.isInteger(entryCount) || entryCount < 2 || entryCount > 100000 || !Number.isInteger(uniqueSourceCount)
        || uniqueSourceCount < 1 || uniqueSourceCount > entryCount || !Number.isInteger(failureStages) || failureStages < 1 || failureStages > 32)
        throw new RangeError("asset catalog experiment input is invalid");
    const started = performance.now(), sourceOwners = new Array<Uint8Array>(uniqueSourceCount), sourceByEntry = new Uint32Array(entryCount),
    parent = new Int32Array(entryCount), firstChild = new Int32Array(entryCount), nextSibling = new Int32Array(entryCount);
    firstChild.fill(-1);
    nextSibling.fill(-1);
    parent[0] = -1;
    for (let source = 0; source < uniqueSourceCount; source += 1) {
        const bytes = new Uint8Array(4096);
        bytes[0] = source & 255;
        bytes[1] = source >>> 8 & 255;
        sourceOwners[source] = bytes;
    }
    for (let entry = 0; entry < entryCount; entry += 1) {
        sourceByEntry[entry] = entry % uniqueSourceCount;
        if (entry > 0) {
            const dependency = Math.floor((entry - 1) / 2);
            parent[entry] = dependency;
            nextSibling[entry] = firstChild[dependency]!;
            firstChild[dependency] = entry;
        }
    }
    const buildMilliseconds = performance.now() - started, changed = 1, stack = new Uint32Array(entryCount);
    let stackCount = 1, invalidatedCount = 0;
    stack[0] = changed;
    const invalidationStarted = performance.now();
    while (stackCount > 0) {
        const entry = stack[--stackCount]!;
        invalidatedCount += 1;
        for (let child = firstChild[entry]!; child >= 0; child = nextSibling[child]!)
            stack[stackCount++] = child;
    }
    const invalidationMilliseconds = performance.now() - invalidationStarted;
    let authoritativeGeneration = 7, authoritativeHash = 2166136261, atomicFailures = 0;
    for (let entry = 0; entry < entryCount; entry += 1)
        authoritativeHash = Math.imul(authoritativeHash ^ sourceByEntry[entry]!, 16777619);
    const generationBefore = authoritativeGeneration, hashBefore = authoritativeHash;
    for (let failedStage = 0; failedStage < failureStages; failedStage += 1) {
        let candidateHash = authoritativeHash;
        for (let stage = 0; stage < failureStages; stage += 1) {
            candidateHash = Math.imul(candidateHash ^ (stage + 1), 16777619);
            if (stage === failedStage)
                break;
        }
        if (authoritativeGeneration === generationBefore && authoritativeHash === hashBefore && candidateHash !== 0)
            atomicFailures += 1;
    }
    let publishedHash = authoritativeHash;
    for (let stage = 0; stage < failureStages; stage += 1)
        publishedHash = Math.imul(publishedHash ^ (stage + 1), 16777619);
    authoritativeHash = publishedHash;
    authoritativeGeneration += 1;
    const naiveSourceBytes = entryCount * 4096, sharedSourceBytes = uniqueSourceCount * 4096;
    return Object.freeze({ entryCount, uniqueSourceCount, naiveSourceBytes, sharedSourceBytes,
        byteSavingRatio: 1 - sharedSourceBytes / naiveSourceBytes, invalidatedCount, failureStages, atomicFailures,
        generationBefore, generationAfter: authoritativeGeneration, deterministicHash: authoritativeHash >>> 0,
        buildMilliseconds, invalidationMilliseconds });
}
if (process.argv[1]?.endsWith("asset-catalog-lab.ts"))
    console.log(JSON.stringify(runAssetCatalogExperiment(100000, 1000, 16)));
