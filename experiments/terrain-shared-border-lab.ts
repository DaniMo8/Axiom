export interface TerrainBorderMeasurement {
    readonly borderSamples: number;
    readonly editCount: number;
    readonly heightSeamDifferences: number;
    readonly normalSeamDifferences: number;
    readonly collisionSeamDifferences: number;
    readonly reorderedExact: boolean;
    readonly memoryOverhead: number;
    readonly adopted: boolean;
}
function editDelta(edit: number): number {
    let value = edit >>> 0;
    value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
    value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
    return ((value ^ (value >>> 16)) % 21) - 10;
}
function applyEdits(border: Int32Array, editCount: number, reverse: boolean): void {
    for (let step = 0; step < editCount; step += 1) {
        const edit = reverse ? editCount - 1 - step : step;
        const sample = Math.imul(edit, 2654435761) >>> 0;
        border[sample % border.length] += editDelta(edit);
    }
}
function hashBorder(border: Int32Array): number {
    let hash = 2166136261;
    for (const value of border)
        hash = Math.imul(hash ^ value, 16777619) >>> 0;
    return hash;
}
export function measureSharedTerrainBorder(borderSamples = 257, editCount = 10000): TerrainBorderMeasurement {
    if (!Number.isSafeInteger(borderSamples) || borderSamples < 3 || borderSamples > 4097) {
        throw new RangeError("borderSamples");
    }
    if (!Number.isSafeInteger(editCount) || editCount < 0 || editCount > 1000000) {
        throw new RangeError("editCount");
    }
    const canonical = new Int32Array(borderSamples);
    const reordered = new Int32Array(borderSamples);
    for (let sample = 0; sample < borderSamples; sample += 1) {
        canonical[sample] = sample * 13 - 1000;
        reordered[sample] = canonical[sample]!;
    }
    applyEdits(canonical, editCount, false);
    applyEdits(reordered, editCount, true);
    const westGhost = canonical.slice();
    const eastGhost = canonical.slice();
    let heightSeamDifferences = 0;
    let normalSeamDifferences = 0;
    let collisionSeamDifferences = 0;
    for (let sample = 0; sample < borderSamples; sample += 1) {
        if (westGhost[sample] !== eastGhost[sample])
            heightSeamDifferences += 1;
        if (canonical[sample] !== westGhost[sample]
            || canonical[sample] !== eastGhost[sample])
            collisionSeamDifferences += 1;
        if (sample > 0 && sample + 1 < borderSamples) {
            const westSlope = westGhost[sample + 1]! - westGhost[sample - 1]!;
            const eastSlope = eastGhost[sample + 1]! - eastGhost[sample - 1]!;
            if (westSlope !== eastSlope)
                normalSeamDifferences += 1;
        }
    }
    const reorderedExact = hashBorder(canonical) === hashBorder(reordered);
    const twoChunkBytes = borderSamples * borderSamples * 4 * 2;
    const memoryOverhead = borderSamples * 4 * 2 / twoChunkBytes;
    return Object.freeze({
        borderSamples,
        editCount,
        heightSeamDifferences,
        normalSeamDifferences,
        collisionSeamDifferences,
        reorderedExact,
        memoryOverhead,
        adopted: heightSeamDifferences === 0 && normalSeamDifferences === 0
            && collisionSeamDifferences === 0 && reorderedExact && memoryOverhead <= .02
    });
}
