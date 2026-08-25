import { applyRigidComImpulse, createRigidComBody, destroyRigidComBody, readRigidComBodySnapshot,
resolveRigidComBodyRotation, stepRigidComBody, type RigidComBody, type RigidComBodySnapshot } from "../physics/rigid-com-body.ts";
import { applyRotationalBodyAngularImpulse, createRotationalBody, type RotationalBodySnapshot } from "../physics/rotational-body.ts";
export interface VehiclePlayOwner {
    readonly closed: boolean;
    readonly rollbackAvailable: boolean;
}
export interface VehicleDriveReceipt {
    readonly operation: number;
    readonly throttle: number;
    readonly steering: number;
    readonly before: RigidComBodySnapshot;
    readonly after: RigidComBodySnapshot;
    readonly rollbackAvailable: true;
}
interface State {
    current: RigidComBody | null;
    prior: RigidComBody | null;
    operation: number;
    closed: boolean;
}
const states = new WeakMap<VehiclePlayOwner, State>();
function body(snapshot?: RigidComBodySnapshot): RigidComBody {
    const rotation: RotationalBodySnapshot | undefined = snapshot?.rotation,
    rotational = createRotationalBody(Object.freeze({ orientation: Object.freeze([...(rotation?.orientation ?? [0, 0, 0, 1])]) as readonly [
            number,
            number,
            number,
            number
        ], angularVelocity: Object.freeze([...(rotation?.angularVelocity ?? [0, 0, 0])]) as readonly [
            number,
            number,
            number
        ], inertia: Object.freeze([1, 1, 1] as const), damping: .2, sleepThreshold: .001, sleepTicks: 30 }));
    return createRigidComBody(new Float64Array(snapshot?.position
        ?? [0, 0, 0]), new Float64Array(snapshot?.linearVelocity ?? [0, 0, 0]), snapshot?.inverseMass ?? 1, rotational, true);
}
function requireOwner(owner: VehiclePlayOwner): State {
    const state = states.get(owner);
    if (state === undefined || state.closed
        || state.current === null || !Object.isFrozen(owner))
        throw new TypeError("Vehicle Play owner is closed or foreign");
    return state;
}
/** AX-PLY-036 */
export function createVehiclePlayOwner(): VehiclePlayOwner {
    const state: State = { current: body(), prior: null, operation:
    0, closed: false }, owner = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed }, rollbackAvailable: {
            enumerable: true, get: () => state.prior !== null
        } })) as VehiclePlayOwner;
    states.set(owner, state);
    return owner;
}
/** AX-PLY-037 */
export function driveVehiclePlayOwner(owner: VehiclePlayOwner, throttle: number, steering: number): VehicleDriveReceipt {
    const state = requireOwner(owner);
    if (!Number.isFinite(throttle) || Math.abs(throttle) > 1 || !Number.isFinite(steering)
        || Math.abs(steering) > 1)
        throw new RangeError("Vehicle control input is invalid");
    const before = readRigidComBodySnapshot(state.current!), candidate = body(before);
    try {
        applyRigidComImpulse(candidate, steering * 2, 0, throttle * 8);
        applyRotationalBodyAngularImpulse(resolveRigidComBodyRotation(candidate), 0, steering * .5, 0);
    }
    catch (error) {
        destroyRigidComBody(candidate);
        throw error;
    }
    stepRigidComBody(candidate);
    if (state.prior !== null)
        destroyRigidComBody(state.prior);
    state.prior = state.current;
    state.current = candidate;
    return Object.freeze({ operation: ++state.operation, throttle, steering, before, after: readRigidComBodySnapshot(candidate),
        rollbackAvailable: true as const });
}
/** AX-PLY-038 */
export function commitVehiclePlayOwner(owner: VehiclePlayOwner): RigidComBodySnapshot {
    const state = requireOwner(owner);
    if (state.prior !== null) {
        destroyRigidComBody(state.prior);
        state.prior = null;
    }
    return readRigidComBodySnapshot(state.current!);
}
/** AX-PLY-039 */
export function rollbackVehiclePlayOwner(owner: VehiclePlayOwner): RigidComBodySnapshot {
    const state = requireOwner(owner);
    if (state.prior === null)
        throw new RangeError("Vehicle rollback is unavailable");
    destroyRigidComBody(state.current!);
    state.current = state.prior;
    state.prior = null;
    return readRigidComBodySnapshot(state.current);
}
/** AX-PLY-040 */
export function destroyVehiclePlayOwner(owner: VehiclePlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Vehicle Play owner is foreign");
    if (state.closed)
        return;
    if (state.current !== null)
        destroyRigidComBody(state.current);
    if (state.prior !== null)
        destroyRigidComBody(state.prior);
    state.current = null;
    state.prior = null;
    state.closed = true;
}
