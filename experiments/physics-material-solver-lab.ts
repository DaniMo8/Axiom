export interface MaterialSolverMetrics {
    readonly maximumPenetration: number;
    readonly finalEnergy: number;
    readonly restingBodies: number;
    readonly stateHash: number;
    readonly milliseconds: number;
    readonly persistentBytes: number;
}
export interface MaterialSolverComparison {
    readonly bodyCount: number;
    readonly tickCount: number;
    readonly sequential: MaterialSolverMetrics;
    readonly xpbd: MaterialSolverMetrics;
}
const STEP = 1 / 60;
function hashState(x: Float64Array, y: Float64Array, vx: Float64Array, vy: Float64Array): number {
    let hash = 2166136261;
    for (let index = 0; index < x.length; index += 1) {
        for (const value of [x[index]!, y[index]!, vx[index]!, vy[index]!]) {
            hash = Math.imul(hash ^ Math.round(value * 1e6), 16777619) >>> 0;
        }
    }
    return hash;
}
function createState(bodyCount: number): {
    x: Float64Array;
    y: Float64Array;
    vx: Float64Array;
    vy: Float64Array;
    inverseMass: Float64Array;
} {
    const x = new Float64Array(bodyCount), y = new Float64Array(bodyCount);
    const vx = new Float64Array(bodyCount), vy = new Float64Array(bodyCount);
    const inverseMass = new Float64Array(bodyCount);
    const masses = [0.01, 0.1, 1, 10, 100, 10000] as const;
    for (let body = 0; body < bodyCount; body += 1) {
        x[body] = body % 32;
        y[body] = 0.25 + (body % 13) * 0.3;
        vx[body] = ((body % 7) - 3) * 0.4;
        vy[body] = body % 5 === 0 ? -5 : 0;
        inverseMass[body] = 1 / masses[body % masses.length]!;
    }
    return { x, y, vx, vy, inverseMass };
}
function finish(state: ReturnType<typeof createState>, maximumPenetration: number, milliseconds: number, persistentBytes: number): MaterialSolverMetrics {
    let finalEnergy = 0, restingBodies = 0;
    for (let body = 0; body < state.x.length; body += 1) {
        const mass = 1 / state.inverseMass[body]!;
        finalEnergy += 0.5 * mass * (state.vx[body]! ** 2 + state.vy[body]! ** 2) + mass * 9.81 * state.y[body]!;
        if (state.y[body] === 0 && Math.hypot(state.vx[body]!, state.vy[body]!) < 1e-4)
            restingBodies += 1;
    }
    return Object.freeze({ maximumPenetration, finalEnergy, restingBodies,
        stateHash: hashState(state.x, state.y, state.vx, state.vy), milliseconds, persistentBytes });
}
function applyFriction(velocity: number, coefficient: number): number {
    const reduction = coefficient * 9.81 * STEP;
    return Math.sign(velocity) * Math.max(0, Math.abs(velocity) - reduction);
}
function runSequential(bodyCount: number, tickCount: number): MaterialSolverMetrics {
    const state = createState(bodyCount);
    let maximumPenetration = 0;
    const started = typeof performance === "object" ? performance.now() : Date.now();
    for (let tick = 0; tick < tickCount; tick += 1)
        for (let body = 0; body < bodyCount; body += 1) {
            state.vy[body] -= 9.81 * STEP;
            state.x[body] += state.vx[body]! * STEP;
            state.y[body] += state.vy[body]! * STEP;
            if (state.y[body]! < 0) {
                maximumPenetration = Math.max(maximumPenetration, -state.y[body]!);
                state.y[body] = 0;
                state.vy[body] = state.vy[body]! < -0.5 ? -state.vy[body]! * 0.35 : 0;
                state.vx[body] = applyFriction(state.vx[body]!, 0.6);
            }
        }
    const milliseconds = (typeof performance === "object" ? performance.now() : Date.now()) - started;
    return finish(state, maximumPenetration,
    milliseconds, state.x.byteLength + state.y.byteLength + state.vx.byteLength + state.vy.byteLength + state.inverseMass.byteLength);
}
function runXpbd(bodyCount: number, tickCount: number): MaterialSolverMetrics {
    const state = createState(bodyCount);
    const previousY = new Float64Array(bodyCount), impactVelocity = new Float64Array(bodyCount);
    let maximumPenetration = 0;
    const compliance = 1e-8 / (STEP * STEP);
    const started = typeof performance === "object" ? performance.now() : Date.now();
    for (let tick = 0; tick < tickCount; tick += 1) {
        previousY.set(state.y);
        for (let body = 0; body < bodyCount; body += 1) {
            state.vy[body] -= 9.81 * STEP;
            impactVelocity[body] = state.vy[body]!;
            state.x[body] += state.vx[body]! * STEP;
            state.y[body] += state.vy[body]! * STEP;
            if (state.y[body]! < 0) {
                maximumPenetration = Math.max(maximumPenetration, -state.y[body]!);
                const inverseMass = state.inverseMass[body]!;
                state.y[body] += inverseMass * (-state.y[body]!) / (inverseMass + compliance);
            }
        }
        for (let body = 0; body < bodyCount; body += 1) {
            state.vy[body] = (state.y[body]! - previousY[body]!) / STEP;
            if (state.y[body]! < 1e-6) {
                state.y[body] = 0;
                state.vy[body] = impactVelocity[body]! < -0.5 ? -impactVelocity[body]! * 0.35 : 0;
                state.vx[body] = applyFriction(state.vx[body]!, 0.6);
            }
        }
    }
    const milliseconds = (typeof performance === "object" ? performance.now() : Date.now()) - started;
    return finish(state, maximumPenetration, milliseconds, state.x.byteLength + state.y.byteLength
        + state.vx.byteLength + state.vy.byteLength + state.inverseMass.byteLength
        + previousY.byteLength + impactVelocity.byteLength);
}
export function compareMaterialSolvers(bodyCount = 256, tickCount = 1800): MaterialSolverComparison {
    if (!Number.isSafeInteger(bodyCount) || bodyCount < 1 || bodyCount > 2048)
        throw new RangeError("bodyCount");
    if (!Number.isSafeInteger(tickCount) || tickCount < 1 || tickCount > 36000)
        throw new RangeError("tickCount");
    return Object.freeze({ bodyCount, tickCount,
        sequential: runSequential(bodyCount, tickCount), xpbd: runXpbd(bodyCount, tickCount) });
}
