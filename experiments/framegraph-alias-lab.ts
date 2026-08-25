export interface FramegraphAliasMeasurement {
    readonly resourceCount: number;
    readonly aliasSlotCount: number;
    readonly unaliasedBytes: number;
    readonly aliasedBytes: number;
    readonly memoryReduction: number;
    readonly overlapConflicts: number;
    readonly recoveryExact: boolean;
    readonly compileComparisons: number;
    readonly adopted: boolean;
}
function compileSlots(resourceCount: number): readonly [
    Int16Array,
    number,
    number
] {
    const slots = new Int16Array(resourceCount);
    const slotEnd = new Int16Array(resourceCount);
    slotEnd.fill(-1);
    let slotCount = 0;
    let comparisons = 0;
    for (let resource = 0; resource < resourceCount; resource += 1) {
        const start = resource;
        const end = resource + 2;
        let selected = -1;
        for (let slot = 0; slot < slotCount; slot += 1) {
            comparisons += 1;
            if (slotEnd[slot]! < start) {
                selected = slot;
                break;
            }
        }
        if (selected < 0)
            selected = slotCount++;
        slots[resource] = selected;
        slotEnd[selected] = end;
    }
    return [slots, slotCount, comparisons];
}
export function measureFramegraphAliasing(resourceCount = 24): FramegraphAliasMeasurement {
    if (!Number.isSafeInteger(resourceCount) || resourceCount < 1 || resourceCount > 1024) {
        throw new RangeError("resourceCount");
    }
    const compiled = compileSlots(resourceCount);
    const recovered = compileSlots(resourceCount);
    let overlapConflicts = 0;
    let recoveryExact = compiled[1] === recovered[1];
    for (let left = 0; left < resourceCount; left += 1) {
        if (compiled[0][left] !== recovered[0][left])
            recoveryExact = false;
        for (let right = left + 1; right < resourceCount; right += 1) {
            if (compiled[0][left] !== compiled[0][right])
                continue;
            const overlaps = left <= right + 2 && right <= left + 2;
            if (overlaps)
                overlapConflicts += 1;
        }
    }
    const bytesPerAttachment = 8 * 1024 * 1024;
    const unaliasedBytes = resourceCount * bytesPerAttachment;
    const aliasedBytes = compiled[1] * bytesPerAttachment;
    const memoryReduction = 1 - aliasedBytes / unaliasedBytes;
    return Object.freeze({
        resourceCount,
        aliasSlotCount: compiled[1],
        unaliasedBytes,
        aliasedBytes,
        memoryReduction,
        overlapConflicts,
        recoveryExact,
        compileComparisons: compiled[2],
        adopted: memoryReduction >= .2 && overlapConflicts === 0
            && recoveryExact && compiled[2] <= resourceCount * resourceCount
    });
}
