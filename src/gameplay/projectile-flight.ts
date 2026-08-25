export interface ProjectileFlight {
    readonly closed: boolean;
}
export interface ProjectileStepReceipt {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly age: number;
    readonly hitTargetIndex: number;
    readonly hitDistance: number;
    readonly expired: boolean;
}
interface State {
    p: Float64Array;
    v: Float64Array;
    gravity: number;
    radius: number;
    lifetime: number;
    age: number;
    closed: boolean;
}
const states = new WeakMap<ProjectileFlight, State>();
function vector(value: Float64Array): Float64Array {
    if (!(value instanceof Float64Array) || value.length < 3
        || [...value.slice(0, 3)].some(item => !Number.isFinite(item) || Math.abs(item) > 1e6))
        throw new RangeError("Projectile vector is invalid");
    return value.slice(0, 3);
}
/** AX-CBT-003 */
export function createProjectileFlight(position: Float64Array, velocity: Float64Array, gravity: number, radius: number, lifetime: number): ProjectileFlight {
    const p = vector(position), v = vector(velocity);
    if (!Number.isFinite(gravity) || gravity < 0
        || gravity > 100 || !Number.isFinite(radius) || radius <= 0 || radius > 100 || !Number.isFinite(lifetime)
        || lifetime <= 0 || lifetime > 3600)
        throw new RangeError("Projectile definition is invalid");
    const state: State = { p, v, gravity, radius, lifetime, age:
    0, closed: false }, owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as ProjectileFlight;
    states.set(owner, state);
    return owner;
}
/** AX-CBT-004 */
export function stepProjectileFlight(owner: ProjectileFlight, deltaSeconds: number, targets: Float64Array, targetCount: number): ProjectileStepReceipt {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner)
        || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0 || deltaSeconds > .25 || !(targets instanceof Float64Array)
        || !Number.isInteger(targetCount) || targetCount < 0 || targetCount > 4096 || targets.length < targetCount * 4)
        throw new RangeError("Projectile step is invalid");
    const start = state.p.slice();
    state.v[1] = state.v[1]! - state.gravity * deltaSeconds;
    for (let axis = 0; axis < 3; axis += 1)
        state.p[axis] = state.p[axis]! + state.v[axis]! * deltaSeconds;
    state.age += deltaSeconds;
    let hitTargetIndex = -1, hitDistance = Number.POSITIVE_INFINITY;
    const dx = state.p[0]! - start[0]!, dy = state.p[1]! - start[1]!, dz = state.p[2]! - start[2]!, length = Math.hypot(dx, dy, dz), length2 = length * length;
    for (let index = 0; index < targetCount; index += 1) {
        const offset
        = index * 4, radius = targets[offset + 3]! + state.radius, px = targets[offset]! - start[0]!, py = targets[offset + 1]! - start[1]!,
        pz = targets[offset + 2]! - start[2]!, t = length2 === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / length2)), distance
        = Math.hypot(start[0]! + dx * t - targets[offset]!, start[1]! + dy * t - targets[offset + 1]!, start[2]! + dz * t - targets[offset + 2]!);
        if (distance <= radius && t * length < hitDistance) {
            hitTargetIndex = index;
            hitDistance = t * length;
        }
    }
    return Object.freeze({ x: state.p[0]!, y: state.p[1]!, z: state.p[2]!, age: state.age, hitTargetIndex,
        hitDistance, expired: state.age >= state.lifetime || hitTargetIndex >= 0 });
}
/** AX-CBT-005 */
export function destroyProjectileFlight(owner: ProjectileFlight): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Projectile flight is foreign");
    if (!state.closed) {
        state.p.fill(0);
        state.v.fill(0);
        state.closed = true;
    }
}
