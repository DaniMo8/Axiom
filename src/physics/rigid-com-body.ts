import { applyRotationalBodyAngularImpulse,
destroyRotationalBody, readRotationalBodySnapshot, stepRotationalBody, type RotationalBody, type RotationalBodySnapshot } from "./rotational-body.ts";
export interface RigidComBody {
    readonly tick: number;
    readonly generation: number;
    readonly inverseMass: number;
    readonly closed: boolean;
}
export interface RigidComBodySnapshot {
    readonly position: readonly number[];
    readonly linearVelocity: readonly number[];
    readonly rotation: RotationalBodySnapshot;
    readonly inverseMass: number;
    readonly tick: number;
    readonly generation: number;
}
interface State {
    position: Float64Array;
    velocity: Float64Array;
    inverseMass: number;
    rotation: RotationalBody;
    ownsRotation: boolean;
    tick: number;
    generation: number;
    closed: boolean;
}
const states = new WeakMap<RigidComBody, State>(), LIMIT = 10000;
function requireBody(owner: RigidComBody): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("rigid COM body is closed or foreign");
    return state;
}
function vector(value: Float64Array): Float64Array {
    if (!(value instanceof Float64Array) || value.length < 3
        || [...value.slice(0, 3)].some(item => !Number.isFinite(item) || Math.abs(item) > LIMIT))
        throw new RangeError("rigid COM vector is invalid");
    return value.slice(0, 3);
}
/** AX-PHY-085 */
export function createRigidComBody(position:
Float64Array, velocity: Float64Array, inverseMass: number, rotation: RotationalBody, ownsRotation: boolean): RigidComBody {
    const p = vector(position), v = vector(velocity);
    readRotationalBodySnapshot(rotation);
    if (!Number.isFinite(inverseMass) || inverseMass < 0 || inverseMass > 1e9 || typeof ownsRotation !== "boolean")
        throw new RangeError("rigid COM body definition is invalid");
    const state: State = { position: p, velocity: v, inverseMass, rotation, ownsRotation, tick: 0, generation: 0, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { tick: { enumerable: true, get: () => state.tick },
        generation: { enumerable: true, get: () => state.generation }, inverseMass: { enumerable: true, value: inverseMass },
        closed: { enumerable: true, get: () => state.closed } })) as RigidComBody;
    states.set(facade, state);
    return facade;
}
/** AX-PHY-086 */
export function applyRigidComImpulse(owner: RigidComBody, x: number, y: number, z: number): void {
    const state = requireBody(owner), impulse = [x, y, z];
    if (impulse.some(value => !Number.isFinite(value) || Math.abs(value) > 1e9))
        throw new RangeError("rigid COM impulse is invalid");
    for (let axis = 0; axis < 3; axis += 1)
        state.velocity[axis] = state.velocity[axis]! + impulse[axis]! * state.inverseMass;
    state.generation += 1;
}
/** AX-PHY-087 */
export function stepRigidComBody(owner: RigidComBody): void {
    const state = requireBody(owner);
    for (let axis = 0; axis < 3; axis += 1)
        state.position[axis] = state.position[axis]! + state.velocity[axis]! / 60;
    stepRotationalBody(state.rotation);
    state.tick += 1;
    state.generation += 1;
}
/** AX-PHY-088 */
export function readRigidComBodySnapshot(owner: RigidComBody): RigidComBodySnapshot {
    const state = requireBody(owner);
    return Object.freeze({ position: Object.freeze([...state.position]), linearVelocity: Object.freeze([...state.velocity]),
        rotation: readRotationalBodySnapshot(state.rotation), inverseMass: state.inverseMass, tick: state.tick, generation: state.generation });
}
/** AX-PHY-089 */
export function destroyRigidComBody(owner: RigidComBody): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("rigid COM body is foreign");
    if (state.closed)
        return;
    state.position.fill(0);
    state.velocity.fill(0);
    if (state.ownsRotation)
        destroyRotationalBody(state.rotation);
    state.closed = true;
}
/** AX-PHY-090 */
export function writeRigidComBodyState(owner: RigidComBody, position: Float64Array, velocity: Float64Array): void {
    const state = requireBody(owner);
    if (!(position instanceof Float64Array) || position.length < 3 || !(velocity instanceof Float64Array) || velocity.length < 3)
        throw new RangeError("rigid COM state output is invalid");
    position.set(state.position);
    velocity.set(state.velocity);
}
/** AX-PHY-091 */
export function setRigidComBodyLinearVelocity(owner: RigidComBody, velocity: Float64Array): void {
    const state = requireBody(owner);
    state.velocity.set(vector(velocity));
    state.generation += 1;
}
/** AX-PHY-092 */
export function resolveRigidComBodyRotation(owner: RigidComBody): RotationalBody { return requireBody(owner).rotation; }
/** AX-PHY-093 */
export function applyRigidComPointImpulse(owner: RigidComBody, point: Float64Array, impulse: Float64Array): void {
    const state = requireBody(owner),
    p = vector(point), j = vector(impulse), arm = [p[0]! - state.position[0]!, p[1]! - state.position[1]!, p[2]! - state.position[2]!];
    applyRigidComImpulse(owner, j[0]!, j[1]!, j[2]!);
    const world = [arm[1]! * j[2]! - arm[2]! * j[1]!, arm[2]! * j[0]! - arm[0]! * j[2]!, arm[0]! * j[1]! - arm[1]! * j[0]!],
    q = readRotationalBodySnapshot(state.rotation).orientation, [x, y, z, w] = q, tx = 2 * (-y * world[2]! + z * world[1]!),
    ty = 2 * (-z * world[0]! + x * world[2]!), tz = 2 * (-x * world[1]! + y * world[0]!), local = [world[0]! + w * tx - y * tz + z * ty,
        world[1]! + w * ty - z * tx + x * tz, world[2]! + w * tz - x * ty + y * tx];
    applyRotationalBodyAngularImpulse(state.rotation, local[0]!, local[1]!, local[2]!);
}
