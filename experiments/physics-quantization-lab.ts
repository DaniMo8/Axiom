export interface PhysicsQuantizationMeasurement {
    readonly tickCount: number;
    readonly grid: number;
    readonly finalPositionError: number;
    readonly maximumPositionError: number;
    readonly baselineEnergyDrift: number;
    readonly quantizedEnergyDrift: number;
    readonly additionalEnergyDriftFraction: number;
    readonly unchangedPositionTicks: number;
    readonly stateHash: number;
}
function quantize(value: number, grid: number): number {
    return Math.round(value / grid) * grid;
}
export function measurePhysicsQuantization(tickCount = 36000, grid = 1e-6, timestep = 1 / 60): PhysicsQuantizationMeasurement {
    if (!Number.isSafeInteger(tickCount) || tickCount < 1 || tickCount > 1000000) {
        throw new RangeError("tickCount");
    }
    if (!Number.isFinite(grid) || grid <= 0 || grid > 0.01)
        throw new RangeError("grid");
    if (!Number.isFinite(timestep) || timestep <= 0 || timestep > 0.1) {
        throw new RangeError("timestep");
    }
    let baselinePosition = 1;
    let baselineVelocity = 0;
    let quantizedPosition = 1;
    let quantizedVelocity = 0;
    let maximumPositionError = 0;
    let unchangedPositionTicks = 0;
    let hash = 2166136261;
    for (let tick = 0; tick < tickCount; tick += 1) {
        baselineVelocity += -baselinePosition * timestep;
        baselinePosition += baselineVelocity * timestep;
        const previousPosition = quantizedPosition;
        quantizedVelocity = quantize(quantizedVelocity - quantizedPosition * timestep, grid);
        quantizedPosition = quantize(quantizedPosition + quantizedVelocity * timestep, grid);
        if (Object.is(previousPosition, quantizedPosition))
            unchangedPositionTicks += 1;
        maximumPositionError = Math.max(maximumPositionError, Math.abs(quantizedPosition - baselinePosition));
        hash = Math.imul(hash ^ Math.round(quantizedPosition / grid), 16777619) >>> 0;
        hash = Math.imul(hash ^ Math.round(quantizedVelocity / grid), 16777619) >>> 0;
    }
    const initialEnergy = 0.5;
    const baselineEnergy = 0.5 * (baselinePosition * baselinePosition + baselineVelocity * baselineVelocity);
    const quantizedEnergy = 0.5 * (quantizedPosition * quantizedPosition + quantizedVelocity * quantizedVelocity);
    const baselineEnergyDrift = Math.abs(baselineEnergy - initialEnergy);
    const quantizedEnergyDrift = Math.abs(quantizedEnergy - initialEnergy);
    return Object.freeze({
        tickCount,
        grid,
        finalPositionError: Math.abs(quantizedPosition - baselinePosition),
        maximumPositionError,
        baselineEnergyDrift,
        quantizedEnergyDrift,
        additionalEnergyDriftFraction: (quantizedEnergyDrift - baselineEnergyDrift)
            / Math.max(baselineEnergyDrift, Number.EPSILON),
        unchangedPositionTicks,
        stateHash: hash
    });
}
