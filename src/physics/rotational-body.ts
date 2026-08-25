export interface RotationalBodyDefinition {
    readonly orientation: readonly [
        number,
        number,
        number,
        number
    ];
    readonly angularVelocity: readonly [
        number,
        number,
        number
    ];
    readonly inertia: readonly [
        number,
        number,
        number
    ];
    readonly damping: number;
    readonly sleepThreshold: number;
    readonly sleepTicks: number;
}
export interface RotationalBody {
    readonly tick: number;
    readonly generation: number;
    readonly sleeping: boolean;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface RotationalBodyStepReceipt {
    readonly tick: number;
    readonly sleeping: boolean;
    readonly settled: boolean;
    readonly generation: number;
}
export interface RotationalBodySnapshot {
    readonly orientation: readonly [
        number,
        number,
        number,
        number
    ];
    readonly angularVelocity: readonly [
        number,
        number,
        number
    ];
    readonly sleeping: boolean;
    readonly tick: number;
    readonly generation: number;
    readonly byteLength: number;
}
interface State {
    q: number[];
    w: number[];
    inverseInertia: number[];
    torque: number[];
    damping: number;
    threshold: number;
    sleepTicks: number;
    quietTicks: number;
    tick: number;
    generation: number;
    sleeping: boolean;
    closed: boolean;
}
const states = new WeakMap<RotationalBody, State>(), STEP = 1 / 60, BYTES = 14 * 8;
function requireBody(owner: RotationalBody): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("rotational body is closed or foreign");
    return state;
}
function tuple(value: unknown, length: number, limit: number, positive = false): number[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length !== length || Reflect.ownKeys(value).length !== length + 1)
        throw new TypeError("rotational tuple is invalid");
    return value.map(item => {
        if (typeof item !== "number" || !Number.isFinite(item) || Math.abs(item) > limit || positive && item < 1e-9)
            throw new RangeError("rotational scalar is invalid");
        return Object.is(item, -0) ? 0 : item;
    });
}
/** AX-PHY-069 */
export function createRotationalBody(definition: RotationalBodyDefinition): RotationalBody {
    const keys = ["angularVelocity", "damping", "inertia", "orientation", "sleepThreshold", "sleepTicks"];
    if (typeof definition !== "object" || definition === null || !Object.isFrozen(definition)
        || Object.keys(definition).sort().some((key, index) => key !== keys[index]) || Reflect.ownKeys(definition).length !== 6
        || !Number.isFinite(definition.damping) || definition.damping < 0 || definition.damping > 100
        || !Number.isFinite(definition.sleepThreshold) || definition.sleepThreshold < 0 || definition.sleepThreshold > 10
        || !Number.isSafeInteger(definition.sleepTicks) || definition.sleepTicks < 1 || definition.sleepTicks > 65535)
        throw new RangeError("rotational body definition is invalid");
    const q = tuple(definition.orientation, 4, 1e9), length = Math.hypot(...q);
    if (length < 1e-12)
        throw new RangeError("orientation is degenerate");
    for (let index = 0; index < 4; index += 1)
        q[index] = q[index]! / length;
    const w = tuple(definition.angularVelocity, 3, 1000), inertia = tuple(definition.inertia, 3, 1e9, true);
    const state: State = { q, w, inverseInertia: inertia.map(value => 1 / value), torque: [0, 0, 0], damping: definition.damping,
        threshold: definition.sleepThreshold, sleepTicks: definition.sleepTicks, quietTicks: 0, tick: 0, generation: 0,
        sleeping: false, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, {
        tick: { enumerable: true, get: () => state.tick }, generation: { enumerable: true, get: () => state.generation },
        sleeping: { enumerable: true, get: () => state.sleeping }, byteLength: { enumerable: true, get: () => state.closed ? 0 : BYTES },
        closed: { enumerable: true, get: () => state.closed },
    })) as RotationalBody;
    states.set(facade, state);
    return facade;
}
/** AX-PHY-070 */
export function applyRotationalBodyTorque(owner: RotationalBody, x: number, y: number, z: number): void {
    const state = requireBody(owner), values = [x, y, z];
    if (values.some(value => !Number.isFinite(value) || Math.abs(value) > 1e9))
        throw new RangeError("rotational torque is invalid");
    for (let axis = 0; axis < 3; axis += 1)
        state.torque[axis] = state.torque[axis]! + values[axis]!;
    if (x !== 0 || y !== 0 || z !== 0) {
        state.sleeping = false;
        state.quietTicks = 0;
    }
}
/** AX-PHY-071 */
export function stepRotationalBody(owner: RotationalBody): RotationalBodyStepReceipt {
    const state = requireBody(owner);
    let settled = false;
    if (!state.sleeping) {
        const damping = Math.exp(-state.damping * STEP);
        for (let axis = 0; axis < 3; axis += 1)
            state.w[axis] = (state.w[axis]! + state.torque[axis]! * state.inverseInertia[axis]! * STEP) * damping;
        const [x, y, z, w] = state.q, [wx, wy, wz] = state.w;
        state.q[0] = x! + .5 * (w! * wx! + y! * wz! - z! * wy!) * STEP;
        state.q[1] = y! + .5 * (w! * wy! + z! * wx! - x! * wz!) * STEP;
        state.q[2] = z! + .5 * (w! * wz! + x! * wy! - y! * wx!) * STEP;
        state.q[3] = w! - .5 * (x! * wx! + y! * wy! + z! * wz!) * STEP;
        const length = Math.hypot(...state.q);
        for (let index = 0; index < 4; index += 1)
            state.q[index] = state.q[index]! / length;
        state.quietTicks = Math.hypot(...state.w) <= state.threshold ? state.quietTicks + 1 : 0;
        if (state.quietTicks >= state.sleepTicks) {
            state.sleeping = true;
            state.w.fill(0);
            settled = true;
        }
    }
    state.torque.fill(0);
    state.tick += 1;
    state.generation += 1;
    return Object.freeze({ tick: state.tick, sleeping: state.sleeping, settled, generation: state.generation });
}
/** AX-PHY-072 */
export function readRotationalBodySnapshot(owner: RotationalBody): RotationalBodySnapshot {
    const state = requireBody(owner);
    return Object.freeze({ orientation: Object.freeze([...state.q]) as unknown as readonly [
            number,
            number,
            number,
            number
        ],
        angularVelocity: Object.freeze([...state.w]) as unknown as readonly [
            number,
            number,
            number
        ], sleeping: state.sleeping,
        tick: state.tick, generation: state.generation, byteLength: BYTES });
}
/** AX-PHY-073 */
export function destroyRotationalBody(owner: RotationalBody): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("rotational body is foreign");
    if (state.closed)
        return;
    state.q.fill(0);
    state.w.fill(0);
    state.inverseInertia.fill(0);
    state.torque.fill(0);
    state.closed = true;
}
/** AX-PHY-081 */
export function applyRotationalBodyAngularImpulse(owner: RotationalBody, x: number, y: number, z: number): void {
    const state = requireBody(owner), values = [x, y, z];
    if (values.some(value => !Number.isFinite(value) || Math.abs(value) > 1e9))
        throw new RangeError("rotational angular impulse is invalid");
    for (let axis = 0; axis < 3; axis += 1)
        state.w[axis] = state.w[axis]! + values[axis]! * state.inverseInertia[axis]!;
    if (x !== 0 || y !== 0 || z !== 0) {
        state.sleeping = false;
        state.quietTicks = 0;
    }
    state.generation += 1;
}
/** AX-PHY-082 */
export function writeRotationalBodyInverseInertiaWorld(owner: RotationalBody, output: Float64Array): void {
    const state = requireBody(owner);
    if (!(output instanceof Float64Array) || output.length < 9)
        throw new RangeError("inverse inertia output is invalid");
    const [x, y, z, w] = state.q, xx = x! * x!, yy = y! * y!, zz
    = z! * z!, xy = x! * y!, xz = x! * z!, yz = y! * z!, wx = w! * x!, wy = w! * y!, wz = w! * z!, r = [1 - 2 * (yy + zz), 2 * (xy - wz), 2 * (xz + wy),
        2 * (xy + wz), 1 - 2 * (xx + zz), 2 * (yz - wx), 2 * (xz - wy), 2 * (yz + wx), 1 - 2 * (xx + yy)];
    for (let row = 0; row < 3; row += 1)
        for (let column = 0; column < 3; column += 1) {
            let value = 0;
            for (let axis = 0; axis < 3; axis += 1)
                value += r[row * 3 + axis]! * state.inverseInertia[axis]! * r[column * 3 + axis]!;
            output[row * 3 + column] = value;
        }
}
