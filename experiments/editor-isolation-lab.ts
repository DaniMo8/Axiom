declare const process: {
    readonly argv: readonly string[];
};
export interface EditorIsolationExperimentReport {
    readonly entityCount: number;
    readonly mutationCount: number;
    readonly hierarchyMatches: number;
    readonly hierarchyFilterP50Milliseconds: number;
    readonly hierarchyFilterP95Milliseconds: number;
    readonly deepCloneMilliseconds: number;
    readonly copyOnWriteForkMilliseconds: number;
    readonly deepCloneRetainedBytes: number;
    readonly copyOnWriteRetainedBytes: number;
    readonly copyOnWritePages: number;
    readonly stateHashesEqual: boolean;
    readonly selectedFork: "copy-on-write" | "deep-clone";
}
/** Research-only M21 hierarchy and Play-fork experiment. */
export function runEditorIsolationExperiment(entityCount: number, mutationCount: number, sampleCount: number): EditorIsolationExperimentReport {
    if (!Number.isInteger(entityCount) || entityCount < 1 || entityCount > 100000
        || !Number.isInteger(mutationCount) || mutationCount < 0 || mutationCount > entityCount
        || !Number.isInteger(sampleCount) || sampleCount < 5 || sampleCount > 100)
        throw new RangeError("editor isolation experiment input is invalid");
    const labels = new Array<string>(entityCount);
    for (let index = 0; index < entityCount; index += 1)
        labels[index] = `Entity ${index.toString().padStart(6, "0")}`;
    const query = "999";
    const filterSamples = new Float64Array(sampleCount);
    let matches = 0;
    for (let sample = 0; sample < sampleCount; sample += 1) {
        const started = performance.now();
        let count = 0;
        for (let index = 0; index < entityCount; index += 1)
            if (labels[index]!.includes(query))
                count += 1;
        filterSamples[sample] = performance.now() - started;
        matches = count;
    }
    filterSamples.sort();
    const componentsPerEntity = 12, pageEntities = 256;
    const source = new Float32Array(entityCount * componentsPerEntity);
    for (let index = 0; index < source.length; index += 1)
        source[index] = (index % 997) / 997;
    let started = performance.now();
    const cloned = source.slice();
    const cloneMilliseconds = performance.now() - started;
    const cloneMutationStep = Math.max(1, Math.floor(entityCount / Math.max(1, mutationCount)));
    for (let edit = 0, entity = 0; edit < mutationCount; edit += 1, entity = (entity + cloneMutationStep) % entityCount)
        cloned[entity * componentsPerEntity] = edit + 0.25;
    started = performance.now();
    const pages = new Map<number, Float32Array>();
    const copyOnWriteForkMilliseconds = performance.now() - started;
    for (let edit = 0, entity = 0; edit < mutationCount; edit += 1, entity = (entity + cloneMutationStep) % entityCount) {
        const pageIndex = Math.floor(entity / pageEntities);
        let page = pages.get(pageIndex);
        if (page === undefined) {
            const first = pageIndex * pageEntities * componentsPerEntity;
            page = source.slice(first, Math.min(first + pageEntities * componentsPerEntity, source.length));
            pages.set(pageIndex, page);
        }
        page[(entity % pageEntities) * componentsPerEntity] = edit + 0.25;
    }
    let cloneHash = 2166136261, cowHash = 2166136261;
    for (let entity = 0; entity < entityCount; entity += 1) {
        const offset = entity * componentsPerEntity;
        const cloneBits = Math.fround(cloned[offset]!) * 1000000;
        const page = pages.get(Math.floor(entity / pageEntities));
        const cowValue = page === undefined ? source[offset]! : page[(entity % pageEntities) * componentsPerEntity]!;
        cloneHash = Math.imul(cloneHash ^ cloneBits, 16777619);
        cowHash = Math.imul(cowHash ^ (Math.fround(cowValue) * 1000000), 16777619);
    }
    const deepBytes = cloned.byteLength;
    let cowBytes = 0;
    for (const page of pages.values())
        cowBytes += page.byteLength;
    const latencyRatio = cloneMilliseconds / Math.max(copyOnWriteForkMilliseconds, Number.EPSILON);
    const byteSaving = 1 - cowBytes / deepBytes;
    const hashesEqual = cloneHash === cowHash;
    const selected = hashesEqual && (latencyRatio >= 2 || byteSaving >= 0.25) ? "copy-on-write" : "deep-clone";
    return Object.freeze({ entityCount, mutationCount, hierarchyMatches: matches,
        hierarchyFilterP50Milliseconds: filterSamples[Math.floor(sampleCount * 0.5)]!,
        hierarchyFilterP95Milliseconds: filterSamples[Math.min(sampleCount - 1, Math.floor(sampleCount * 0.95))]!,
        deepCloneMilliseconds: cloneMilliseconds, copyOnWriteForkMilliseconds,
        deepCloneRetainedBytes: deepBytes, copyOnWriteRetainedBytes: cowBytes,
        copyOnWritePages: pages.size, stateHashesEqual: hashesEqual, selectedFork: selected });
}
if (process.argv[1]?.endsWith("editor-isolation-lab.ts"))
    console.log(JSON.stringify(runEditorIsolationExperiment(100000, 1000, 25)));
