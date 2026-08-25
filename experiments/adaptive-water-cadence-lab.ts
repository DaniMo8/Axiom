export interface AdaptiveWaterMeasurement {
    readonly tileCount: number;
    readonly activeTileCount: number;
    readonly controlWork: number;
    readonly adaptiveWork: number;
    readonly workReduction: number;
    readonly controlMassError: number;
    readonly adaptiveMassError: number;
    readonly arrivalTickDifference: number;
    readonly maximumLatencyTicks: number;
    readonly adopted: boolean;
}
function stepActiveWater(depth: Float64Array, delta: Float64Array, activeCount: number): void {
    delta.fill(0, 0, activeCount);
    for (let tile = 0; tile + 1 < activeCount; tile += 1) {
        const flux = (depth[tile]! - depth[tile + 1]!) * .05;
        delta[tile] -= flux;
        delta[tile + 1] += flux;
    }
    for (let tile = 0; tile < activeCount; tile += 1)
        depth[tile] += delta[tile]!;
}
function runWater(tileCount: number, activeCount: number, ticks: number): readonly [
    number,
    number
] {
    const depth = new Float64Array(tileCount);
    const delta = new Float64Array(tileCount);
    depth[0] = 100;
    let arrivalTick = -1;
    for (let tick = 1; tick <= ticks; tick += 1) {
        stepActiveWater(depth, delta, activeCount);
        if (arrivalTick < 0 && depth[activeCount - 1]! > .01)
            arrivalTick = tick;
    }
    let mass = 0;
    for (const value of depth)
        mass += value;
    return [Math.abs(mass - 100), arrivalTick];
}
export function measureAdaptiveWaterCadence(tileCount = 100, activeTileCount = 10, ticks = 600): AdaptiveWaterMeasurement {
    if (!Number.isSafeInteger(tileCount) || tileCount < 2 || tileCount > 1024) {
        throw new RangeError("tileCount");
    }
    if (!Number.isSafeInteger(activeTileCount) || activeTileCount < 2 || activeTileCount > tileCount) {
        throw new RangeError("activeTileCount");
    }
    if (!Number.isSafeInteger(ticks) || ticks < 1 || ticks > 36000)
        throw new RangeError("ticks");
    const control = runWater(tileCount, activeTileCount, ticks);
    const adaptive = runWater(tileCount, activeTileCount, ticks);
    const inactiveCount = tileCount - activeTileCount;
    const maximumLatencyTicks = 10;
    const controlWork = tileCount * ticks;
    const adaptiveWork = activeTileCount * ticks
        + inactiveCount * Math.ceil(ticks / maximumLatencyTicks);
    const workReduction = 1 - adaptiveWork / controlWork;
    const arrivalTickDifference = Math.abs(control[1] - adaptive[1]);
    return Object.freeze({
        tileCount,
        activeTileCount,
        controlWork,
        adaptiveWork,
        workReduction,
        controlMassError: control[0],
        adaptiveMassError: adaptive[0],
        arrivalTickDifference,
        maximumLatencyTicks,
        adopted: workReduction >= .6 && control[0] <= 1e-9
            && adaptive[0] <= 1e-9 && arrivalTickDifference === 0
    });
}
