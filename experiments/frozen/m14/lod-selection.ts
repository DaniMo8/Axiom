/** AX-REN-003 — FROZEN, NOT FOR PRODUCTION */
export function selectLodWithHysteresis(currentLevel: number, projectedDiameter: number, enterThresholds: Float32Array, exitThresholds: Float32Array): number {
    if (!Number.isInteger(currentLevel) || !(enterThresholds instanceof Float32Array) || !(exitThresholds instanceof Float32Array)
        || enterThresholds.length < 1 || enterThresholds.length > 16 || enterThresholds.length !== exitThresholds.length || currentLevel
        < 0 || currentLevel > enterThresholds.length || !Number.isFinite(projectedDiameter) || projectedDiameter < 0 || projectedDiameter > 1e9)
        throw new RangeError("LOD selection input is invalid");
    let previous = Infinity;
    for (let index = 0; index < enterThresholds.length; index += 1) {
        const enter = enterThresholds[index]!, exit = exitThresholds[index]!;
        if (!Number.isFinite(enter) || !Number.isFinite(exit) || enter < 0 || exit <= enter || enter >= previous)
            throw new RangeError("LOD thresholds are invalid");
        previous = enter;
    }
    if (currentLevel < enterThresholds.length && projectedDiameter < enterThresholds[currentLevel]!)
        return currentLevel + 1;
    if (currentLevel > 0 && projectedDiameter > exitThresholds[currentLevel - 1]!)
        return currentLevel - 1;
    return currentLevel;
}
