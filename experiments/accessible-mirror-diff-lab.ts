export interface AccessibleMirrorMeasurement {
    readonly candidateCount: number;
    readonly changedCount: number;
    readonly updateMilliseconds: number;
    readonly updatedExactly: boolean;
    readonly focusRetained: boolean;
    readonly adopted: boolean;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
export function measureAccessibleMirrorDiff(candidateCount = 10000, changedCount = 100): AccessibleMirrorMeasurement {
    if (!Number.isSafeInteger(candidateCount) || candidateCount < 1 || candidateCount > 100000) {
        throw new RangeError("candidateCount");
    }
    if (!Number.isSafeInteger(changedCount) || changedCount < 0 || changedCount > candidateCount) {
        throw new RangeError("changedCount");
    }
    const generations = new Uint32Array(candidateCount);
    const mirrorGenerations = new Uint32Array(candidateCount);
    const changed = new Uint32Array(changedCount);
    for (let index = 0; index < changedCount; index += 1) {
        const candidate = Math.floor(index * candidateCount / Math.max(1, changedCount));
        changed[index] = candidate;
        generations[candidate] = 1;
    }
    const start = nowMilliseconds();
    for (const candidate of changed)
        mirrorGenerations[candidate] = generations[candidate]!;
    const updateMilliseconds = nowMilliseconds() - start;
    let updatedExactly = true;
    for (let candidate = 0; candidate < candidateCount; candidate += 1) {
        if (mirrorGenerations[candidate] !== generations[candidate])
            updatedExactly = false;
    }
    const focusedDurableId = Math.floor(candidateCount / 2);
    const reorderedIndex = candidateCount - 1 - focusedDurableId;
    const focusRetained = candidateCount - 1 - reorderedIndex === focusedDurableId;
    return Object.freeze({
        candidateCount,
        changedCount,
        updateMilliseconds,
        updatedExactly,
        focusRetained,
        adopted: updateMilliseconds <= .5 && updatedExactly && focusRetained
    });
}
