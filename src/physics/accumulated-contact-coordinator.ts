import { applyRigidComPointImpulse, readRigidComBodySnapshot, resolveRigidComBodyRotation, type RigidComBody, } from "./rigid-com-body.ts";
import { writeRotationalBodyInverseInertiaWorld } from "./rotational-body.ts";
export interface AccumulatedContactCoordinator {
    readonly capacity: number;
    readonly count: number;
    readonly tick: number;
    readonly closed: boolean;
}
export interface AccumulatedContactReceipt {
    readonly normalLambda: number;
    readonly tangentLambda: number;
    readonly warmStarted: boolean;
}
interface Entry {
    normal: number;
    tangent: number;
    tangentAxis: number[];
    tick: number;
}
interface State {
    entries: Map<string, Entry>;
    capacity: number;
    tick: number;
    closed: boolean;
}
const states = new WeakMap<AccumulatedContactCoordinator, State>();
const keyPattern = /^[0-9a-f]{64}:[0-9]{1,2}$/u;
const cross = (a: ArrayLike<number>, b: ArrayLike<number>): number[] => [
    a[1]! * b[2]! - a[2]! * b[1]!,
    a[2]! * b[0]! - a[0]! * b[2]!,
    a[0]! * b[1]! - a[1]! * b[0]!,
];
const dot = (a: ArrayLike<number>, b: ArrayLike<number>): number => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
function requireOwner(owner: AccumulatedContactCoordinator): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("accumulated coordinator is closed or foreign");
    return state;
}
function pointVelocity(body: RigidComBody, point: Float64Array): number[] {
    const snapshot = readRigidComBodySnapshot(body);
    const arm = point.map((value, index) => value - snapshot.position[index]!);
    const spin = cross(snapshot.rotation.angularVelocity, arm);
    return snapshot.linearVelocity.map((value, index) => value + spin[index]!);
}
function effective(body: RigidComBody, point: Float64Array, axis: number[]): number {
    const snapshot = readRigidComBodySnapshot(body);
    const arm = point.map((value, index) => value - snapshot.position[index]!);
    const momentArm = cross(arm, axis);
    const inertia = new Float64Array(9);
    writeRotationalBodyInverseInertiaWorld(resolveRigidComBodyRotation(body), inertia);
    const transformed = [
        inertia[0]! * momentArm[0]! + inertia[1]! * momentArm[1]! + inertia[2]! * momentArm[2]!,
        inertia[3]! * momentArm[0]! + inertia[4]! * momentArm[1]! + inertia[5]! * momentArm[2]!,
        inertia[6]! * momentArm[0]! + inertia[7]! * momentArm[1]! + inertia[8]! * momentArm[2]!,
    ];
    return body.inverseMass + dot(cross(transformed, arm), axis);
}
function applyPair(a: RigidComBody, b: RigidComBody, point: Float64Array, impulse: number[]): void {
    applyRigidComPointImpulse(a, point, new Float64Array(impulse.map(value => -value)));
    applyRigidComPointImpulse(b, point, new Float64Array(impulse));
}
/** AX-PHY-094 */
export function createAccumulatedContactCoordinator(capacity: number): AccumulatedContactCoordinator {
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 4096)
        throw new RangeError("accumulated coordinator capacity is invalid");
    const state: State = {
        entries: new Map(),
        capacity,
        tick: 0,
        closed: false,
    };
    const facade = Object.freeze(Object.defineProperties({}, {
        capacity: { enumerable: true, value: capacity },
        count: { enumerable: true, get: () => state.entries.size },
        tick: { enumerable: true, get: () => state.tick },
        closed: { enumerable: true, get: () => state.closed },
    })) as AccumulatedContactCoordinator;
    states.set(facade, state);
    return facade;
}
/** AX-PHY-084 */
export function solveAccumulatedContact(owner: AccumulatedContactCoordinator, tick: number,
key: string, a: RigidComBody, b: RigidComBody, contact: Float64Array, restitution: number, friction: number, bias: number): AccumulatedContactReceipt {
    const state = requireOwner(owner);
    const scalarInvalid = !Number.isFinite(restitution) || restitution < 0 || restitution > 1
        || !Number.isFinite(friction) || friction < 0 || friction > 10
        || !Number.isFinite(bias) || bias < 0 || bias > 1;
    if (!Number.isSafeInteger(tick) || tick < state.tick || tick > state.tick + 1
        || !keyPattern.test(key) || !(contact instanceof Float64Array)
        || contact.length < 8 || scalarInvalid)
        throw new RangeError("accumulated solve input is invalid");
    if (tick > state.tick) {
        for (const [entryKey, entry] of state.entries)
            if (entry.tick + 1 < tick)
                state.entries.delete(entryKey);
        state.tick = tick;
    }
    let entry = state.entries.get(key);
    if (entry === undefined) {
        if (state.entries.size >= state.capacity)
            throw new RangeError("accumulated coordinator capacity is exhausted");
        entry = { normal: 0, tangent: 0, tangentAxis: [0, 0, 0], tick };
        state.entries.set(key, entry);
    }
    const normal = [contact[0]!, contact[1]!, contact[2]!];
    const point = new Float64Array([contact[4]!, contact[5]!, contact[6]!]);
    const warmStarted = entry.normal !== 0 || entry.tangent !== 0;
    if (warmStarted) {
        const warmImpulse = normal.map((value, index) => value * entry!.normal + entry!.tangentAxis[index]! * entry!.tangent);
        applyPair(a, b, point, warmImpulse);
    }
    const velocityA = pointVelocity(a, point);
    const velocityB = pointVelocity(b, point);
    const relative = velocityB.map((value, index) => value - velocityA[index]!);
    const normalVelocity = dot(relative, normal);
    const normalMass = effective(a, point, normal) + effective(b, point, normal);
    const oldNormal = entry.normal;
    const normalDelta = normalMass > 0
        ? (-(1 + restitution) * normalVelocity + bias * 60 * contact[3]!) / normalMass
        : 0;
    const nextNormal = Math.max(0, oldNormal + normalDelta);
    const tangentRaw = relative.map((value, index) => value - normalVelocity * normal[index]!);
    const tangentLength = Math.hypot(...tangentRaw);
    const tangent = tangentLength > 1e-12
        ? tangentRaw.map(value => value / tangentLength)
        : entry.tangentAxis;
    const tangentMass = effective(a, point, tangent) + effective(b, point, tangent);
    const tangentDelta = tangentMass > 0 ? -dot(relative, tangent) / tangentMass : 0;
    const limit = friction * nextNormal;
    const nextTangent = Math.max(-limit, Math.min(limit, entry.tangent + tangentDelta));
    const impulse = normal.map((value, index) => value * (nextNormal - oldNormal) + tangent[index]! * (nextTangent - entry!.tangent));
    applyPair(a, b, point, impulse);
    entry.normal = nextNormal;
    entry.tangent = nextTangent;
    entry.tangentAxis = [...tangent];
    entry.tick = tick;
    return Object.freeze({
        normalLambda: nextNormal,
        tangentLambda: nextTangent,
        warmStarted,
    });
}
/** AX-PHY-095 */
export function destroyAccumulatedContactCoordinator(owner: AccumulatedContactCoordinator): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("accumulated coordinator is foreign");
    if (state.closed)
        return;
    state.entries.clear();
    state.closed = true;
}
