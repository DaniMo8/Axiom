export interface SolverMetrics {
    readonly maximumPenetration: number;
    readonly maximumJointDrift: number;
    readonly finalKineticEnergy: number;
    readonly milliseconds: number;
    readonly persistentBytes: number;
    readonly stateHash: number;
}
export interface SolverComparison {
    readonly bodyCount: number;
    readonly tickCount: number;
    readonly sequentialImpulses: SolverMetrics;
    readonly xpbd: SolverMetrics;
}
const STEP_SECONDS = 1 / 60;
const GRAVITY = -9.81;
const SPACING = 1;
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function hashState(position: Float64Array, velocity: Float64Array): number {
    let hash = 2166136261;
    for (let index = 0; index < position.length; index += 1) {
        const positionCell = Math.round(position[index]! * 1e6);
        const velocityCell = Math.round(velocity[index]! * 1e6);
        hash = Math.imul(hash ^ positionCell, 16777619) >>> 0;
        hash = Math.imul(hash ^ velocityCell, 16777619) >>> 0;
    }
    return hash;
}
function measureState(position: Float64Array, velocity: Float64Array, milliseconds: number, persistentBytes: number): SolverMetrics {
    let maximumPenetration = Math.max(0, -position[0]!);
    let maximumJointDrift = 0;
    let finalKineticEnergy = 0;
    for (let index = 0; index < position.length; index += 1) {
        finalKineticEnergy += 0.5 * velocity[index]! * velocity[index]!;
        if (index > 0) {
            maximumPenetration = Math.max(maximumPenetration, Math.max(0, SPACING - (position[index]! - position[index - 1]!)));
            maximumJointDrift = Math.max(maximumJointDrift, Math.abs(position[index]! - position[index - 1]! - SPACING));
        }
    }
    return Object.freeze({
        maximumPenetration,
        maximumJointDrift,
        finalKineticEnergy,
        milliseconds,
        persistentBytes,
        stateHash: hashState(position, velocity)
    });
}
function initialState(bodyCount: number): readonly [
    Float64Array,
    Float64Array
] {
    const position = new Float64Array(bodyCount);
    const velocity = new Float64Array(bodyCount);
    for (let index = 0; index < bodyCount; index += 1) {
        position[index] = index * SPACING + (index % 3 === 0 ? 0.025 : 0);
    }
    return [position, velocity];
}
function runSequentialImpulses(bodyCount: number, tickCount: number): SolverMetrics {
    const [position, velocity] = initialState(bodyCount);
    const start = nowMilliseconds();
    for (let tick = 0; tick < tickCount; tick += 1) {
        for (let index = 0; index < bodyCount; index += 1)
            velocity[index] += GRAVITY * STEP_SECONDS;
        for (let iteration = 0; iteration < 16; iteration += 1) {
            if (velocity[0]! < 0 && position[0]! <= 0.02)
                velocity[0] = 0;
            for (let index = 1; index < bodyCount; index += 1) {
                const relativeVelocity = velocity[index]! - velocity[index - 1]!;
                const distance = position[index]! - position[index - 1]!;
                const bias = 0.2 * (distance - SPACING) / STEP_SECONDS;
                const impulse = -(relativeVelocity + bias) * 0.5;
                velocity[index - 1] -= impulse;
                velocity[index] += impulse;
            }
        }
        for (let index = 0; index < bodyCount; index += 1)
            position[index] += velocity[index]! * STEP_SECONDS;
        for (let iteration = 0; iteration < 4; iteration += 1) {
            if (position[0]! < 0)
                position[0] = 0;
            for (let index = 1; index < bodyCount; index += 1) {
                const error = position[index]! - position[index - 1]! - SPACING;
                position[index - 1] += error * 0.5;
                position[index] -= error * 0.5;
            }
        }
    }
    return measureState(position, velocity, nowMilliseconds() - start, position.byteLength + velocity.byteLength);
}
function runXpbd(bodyCount: number, tickCount: number): SolverMetrics {
    const [position, velocity] = initialState(bodyCount);
    const previous = new Float64Array(bodyCount);
    const lambda = new Float64Array(bodyCount - 1);
    const compliance = 1e-7 / (STEP_SECONDS * STEP_SECONDS);
    const start = nowMilliseconds();
    for (let tick = 0; tick < tickCount; tick += 1) {
        previous.set(position);
        lambda.fill(0);
        for (let index = 0; index < bodyCount; index += 1) {
            velocity[index] += GRAVITY * STEP_SECONDS;
            position[index] += velocity[index]! * STEP_SECONDS;
        }
        for (let iteration = 0; iteration < 20; iteration += 1) {
            if (position[0]! < 0)
                position[0] = 0;
            for (let index = 1; index < bodyCount; index += 1) {
                const constraint = position[index]! - position[index - 1]! - SPACING;
                const delta = (-constraint - compliance * lambda[index - 1]!) / (2 + compliance);
                lambda[index - 1] += delta;
                position[index - 1] -= delta;
                position[index] += delta;
            }
        }
        for (let index = 0; index < bodyCount; index += 1) {
            velocity[index] = (position[index]! - previous[index]!) / STEP_SECONDS;
        }
    }
    return measureState(position, velocity, nowMilliseconds() - start, position.byteLength + velocity.byteLength + previous.byteLength + lambda.byteLength);
}
export function comparePhysicsSolvers(bodyCount = 64, tickCount = 600): SolverComparison {
    if (!Number.isSafeInteger(bodyCount) || bodyCount < 2 || bodyCount > 2048) {
        throw new RangeError("bodyCount");
    }
    if (!Number.isSafeInteger(tickCount) || tickCount < 1 || tickCount > 36000) {
        throw new RangeError("tickCount");
    }
    return Object.freeze({
        bodyCount,
        tickCount,
        sequentialImpulses: runSequentialImpulses(bodyCount, tickCount),
        xpbd: runXpbd(bodyCount, tickCount)
    });
}
