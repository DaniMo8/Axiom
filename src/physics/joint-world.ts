const DURABLE = /^[0-9a-f]{32}$/u, LIMIT = 10000;
export interface PhysicsJointWorld {
    readonly maximumJoints: number;
    readonly maximumBodies: number;
    readonly count: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface PhysicsJointSnapshot {
    readonly id: string;
    readonly handle: number;
    readonly bodyA: number;
    readonly bodyB: number;
    readonly restLength: number;
    readonly compliance: number;
    readonly maximumForce: number;
    readonly lambda: number;
}
export interface PhysicsJointWorldSnapshot {
    readonly count: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly joints: readonly PhysicsJointSnapshot[];
}
interface State {
    ids: (string | null)[] | null;
    generations: Uint32Array | null;
    occupied: Uint8Array | null;
    bodyA: Uint32Array | null;
    bodyB: Uint32Array | null;
    rest: Float64Array | null;
    compliance: Float64Array | null;
    force: Float64Array | null;
    lambda: Float64Array | null;
    stagedLambda: Float64Array | null;
    stagedPositions: Float64Array | null;
    order: Uint32Array | null;
    maximumJoints: number;
    maximumBodies: number;
    maximumCorrection: number;
    count: number;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<PhysicsJointWorld, State>();
function requireJointWorld(owner: PhysicsJointWorld): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.ids === null
        || !Object.isFrozen(owner))
        throw new TypeError("joint world is closed or foreign");
    return state;
}
function decodeJointHandle(state: State, handle: number): number {
    if (!Number.isSafeInteger(handle) || handle < 1)
        throw new TypeError("joint handle is invalid");
    const slot = (handle - 1) % state.maximumJoints, generation = Math.floor((handle - 1) / state.maximumJoints);
    if (state.occupied![slot] !== 1 || state.generations![slot] !== generation)
        throw new TypeError("joint handle is stale");
    return slot;
}
function siftJointOrder(state: State, root: number, size: number): void {
    for (;;) {
        let child = root * 2 + 1;
        if (child >= size)
            return;
        if (child + 1 < size && state.ids![state.order![child]!]! < state.ids![state.order![child + 1]!]!)
            child += 1;
        if (state.ids![state.order![root]!]! >= state.ids![state.order![child]!]!)
            return;
        const swap = state.order![root]!;
        state.order![root] = state.order![child]!;
        state.order![child] = swap;
        root = child;
    }
}
function sortJointOrder(state: State): number {
    let count = 0;
    for (let slot = 0; slot < state.maximumJoints; slot += 1)
        if (state.occupied![slot] === 1)
            state.order![count++] = slot;
    for (let root = (count >>> 1) - 1; root >= 0; root -= 1)
        siftJointOrder(state, root, count);
    for (let end = count - 1; end > 0; end -= 1) {
        const swap = state.order![0]!;
        state.order![0] = state.order![end]!;
        state.order![end] = swap;
        siftJointOrder(state, 0, end);
    }
    return count;
}
/** AX-PHY-039 */
export function createPhysicsJointWorld(maximumJoints: number, maximumBodies: number, maximumCorrection: number): PhysicsJointWorld {
    if (!Number.isInteger(maximumJoints) || maximumJoints < 1 || maximumJoints > 16384 || !Number.isInteger(maximumBodies) || maximumBodies < 2
        || maximumBodies > 65536 || !Number.isFinite(maximumCorrection) || maximumCorrection < 1e-6 || maximumCorrection > 10)
        throw new RangeError("joint world limits are invalid");
    const ids
    = Array<string | null>(maximumJoints).fill(null), generations = new Uint32Array(maximumJoints), occupied = new Uint8Array(maximumJoints),
    bodyA = new Uint32Array(maximumJoints), bodyB = new Uint32Array(maximumJoints), rest = new Float64Array(maximumJoints),
    compliance = new Float64Array(maximumJoints), force = new Float64Array(maximumJoints), lambda = new Float64Array(maximumJoints),
    stagedLambda = new Float64Array(maximumJoints), stagedPositions = new Float64Array(maximumBodies * 3), order = new Uint32Array(maximumJoints);
    generations.fill(1);
    const arrays = [generations, occupied, bodyA, bodyB, rest, compliance, force, lambda, stagedLambda, stagedPositions, order],
    state: State = { ids, generations, occupied, bodyA, bodyB, rest, compliance, force, lambda, stagedLambda, stagedPositions, order, maximumJoints,
        maximumBodies, maximumCorrection, count: 0, generation: 0, byteLength: arrays.reduce((sum, array) => sum + array.byteLength, 0), closed: false };
    const owner = Object.freeze(Object.defineProperties({}, { maximumJoints: { enumerable: true, value: maximumJoints }, maximumBodies: { enumerable: true,
            value: maximumBodies }, count: { enumerable: true, get: () => state.count }, generation: { enumerable: true, get: () => state.generation },
        byteLength: { enumerable:
        true, get: () => state.closed ? 0 : state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as PhysicsJointWorld;
    states.set(owner, state);
    return owner;
}
/** AX-PHY-040 */
export function allocatePhysicsDistanceJoint(owner:
PhysicsJointWorld, id: string, bodyA: number, bodyB: number, restLength: number, compliance: number, maximumForce: number): number {
    const state = requireJointWorld(owner);
    if (typeof id !== "string" || !DURABLE.test(id) || state.ids!.includes(id)
        || !Number.isInteger(bodyA)
        || bodyA < 0 || bodyA >= state.maximumBodies || !Number.isInteger(bodyB) || bodyB < 0 || bodyB >= state.maximumBodies || bodyA === bodyB
        || !Number.isFinite(restLength) || restLength < 0 || restLength > LIMIT || !Number.isFinite(compliance) || compliance < 0 || compliance > 1
        || !Number.isFinite(maximumForce) || maximumForce < 0 || maximumForce > 1e9)
        throw new RangeError("distance joint definition is invalid");
    const slot = state.occupied!.indexOf(0);
    if (slot < 0)
        throw new RangeError("joint capacity is exhausted");
    const handle = state.generations![slot]! * state.maximumJoints + slot + 1;
    if (!Number.isSafeInteger(handle))
        throw new RangeError("joint handle is exhausted");
    state.ids![slot] = id;
    state.occupied![slot] = 1;
    state.bodyA![slot] = bodyA;
    state.bodyB![slot] = bodyB;
    state.rest![slot] = restLength;
    state.compliance![slot] = compliance;
    state.force![slot] = maximumForce;
    state.lambda![slot] = 0;
    state.count += 1;
    state.generation += 1;
    state.byteLength += id.length * 2;
    return handle;
}
/** AX-PHY-041 */
export function releasePhysicsDistanceJoint(owner: PhysicsJointWorld, handle: number): void {
    const state = requireJointWorld(owner), slot = decodeJointHandle(state, handle), id = state.ids![slot]!;
    state.ids![slot] = null;
    state.occupied![slot] = 0;
    state.bodyA![slot] = 0;
    state.bodyB![slot] = 0;
    state.rest![slot] = 0;
    state.compliance![slot] = 0;
    state.force![slot] = 0;
    state.lambda![slot] = 0;
    state.count -= 1;
    state.byteLength -= id.length * 2;
    state.generation += 1;
    if (state.generations![slot] === 0xffffffff) {
        state.generations![slot] = 0;
        state.occupied![slot] = 2;
    }
    else
        state.generations![slot] = state.generations![slot]! + 1;
}
/** AX-PHY-042 */
export function solvePhysicsDistanceJoints(owner: PhysicsJointWorld,
positions: Float64Array, inverseMasses: Float64Array, bodyCount: number, stepSeconds: number, iterations: number, output: Float64Array): void {
    const state = requireJointWorld(owner);
    if (!(positions instanceof Float64Array) || !(inverseMasses instanceof Float64Array) || !Number.isInteger(bodyCount) || bodyCount < 2
        || bodyCount > state.maximumBodies || positions.length < bodyCount * 3 || inverseMasses.length < bodyCount || !Number.isFinite(stepSeconds)
        || stepSeconds <= 0 || stepSeconds > .25 || !Number.isInteger(iterations) || iterations < 1 || iterations > 32 || !(output instanceof Float64Array)
        || output.length < 4)
        throw new RangeError("joint solve inputs are invalid");
    for (let index = 0; index < bodyCount * 3; index += 1)
        if (!Number.isFinite(positions[index]) || Math.abs(positions[index]!) > LIMIT)
            throw new RangeError("joint position is invalid");
    for (let index = 0; index < bodyCount; index += 1)
        if (!Number.isFinite(inverseMasses[index]) || inverseMasses[index]! < 0 || inverseMasses[index]! > 1e6)
            throw new RangeError("joint inverse mass is invalid");
    const count = sortJointOrder(state);
    for (let rank = 0; rank < count; rank += 1) {
        const slot = state.order![rank]!;
        if (state.bodyA![slot]! >= bodyCount || state.bodyB![slot]! >= bodyCount)
            throw new RangeError("joint body is outside the solve prefix");
    }
    for (let index = 0; index < bodyCount * 3; index += 1)
        state.stagedPositions![index] = positions[index]!;
    state.stagedLambda!.set(state.lambda!);
    let maximumError = 0;
    const inverseStepSquared = 1 / (stepSeconds * stepSeconds);
    for (let iteration = 0; iteration < iterations; iteration += 1)
        for (let rank = 0; rank < count; rank += 1) {
            const slot = state.order![rank]!, a = state.bodyA![slot]!, b = state.bodyB![slot]!,
            ao = a * 3, bo = b * 3, dx = state.stagedPositions![bo]! - state.stagedPositions![ao]!, dy = state.stagedPositions![bo + 1]! - state
                .stagedPositions![ao
                + 1]!, dz = state.stagedPositions![bo + 2]! - state.stagedPositions![ao + 2]!, length = Math.hypot(dx, dy, dz), error
                = length - state.rest![slot]!, wa = inverseMasses[a]!, wb = inverseMasses[b]!, alpha = state.compliance![slot]! * inverseStepSquared;
            maximumError = Math.max(maximumError, Math.abs(error));
            if (wa + wb + alpha === 0)
                continue;
            const nx = length > 1e-15 ? dx / length : 1, ny = length > 1e-15 ? dy / length : 0, nz = length > 1e-15 ? dz / length : 0;
            let delta = (-error - alpha * state.stagedLambda![slot]!) / (wa + wb + alpha), limit = state.force![slot]! * stepSeconds * stepSeconds;
            if (state.force![slot] !== 0) {
                const next = Math.max(-limit, Math.min(limit, state.stagedLambda![slot]! + delta));
                delta = next - state.stagedLambda![slot]!;
            }
            const correction = Math.max(wa, wb) * Math.abs(delta);
            if (correction > state.maximumCorrection)
                delta *= state.maximumCorrection / correction;
            state.stagedLambda![slot] = state.stagedLambda![slot]! + delta;
            state.stagedPositions![ao] = state.stagedPositions![ao]! - wa * delta * nx;
            state.stagedPositions![ao + 1] = state.stagedPositions![ao + 1]! - wa * delta * ny;
            state.stagedPositions![ao + 2] = state.stagedPositions![ao + 2]! - wa * delta * nz;
            state.stagedPositions![bo] = state.stagedPositions![bo]! + wb * delta * nx;
            state.stagedPositions![bo + 1] = state.stagedPositions![bo + 1]! + wb * delta * ny;
            state.stagedPositions![bo + 2] = state.stagedPositions![bo + 2]! + wb * delta * nz;
        }
    for (let index = 0; index < bodyCount * 3; index += 1)
        if (!Number.isFinite(state.stagedPositions![index]) || Math.abs(state.stagedPositions![index]!) > LIMIT)
            throw new RangeError("joint solution exceeds coordinate limits");
    for (let index = 0; index < bodyCount * 3; index += 1)
        positions[index] = state.stagedPositions![index]!;
    state.lambda!.set(state.stagedLambda!);
    state.generation += 1;
    output[0] = count;
    output[1] = maximumError;
    output[2] = iterations;
    output[3] = state.generation;
}
/** AX-PHY-043 */
export function readPhysicsJointWorldSnapshot(owner: PhysicsJointWorld): PhysicsJointWorldSnapshot {
    const state = requireJointWorld(owner), count = sortJointOrder(state), joints: PhysicsJointSnapshot[] = [];
    for (let rank = 0; rank < count; rank += 1) {
        const slot = state.order![rank]!;
        joints.push(Object.freeze({ id: state.ids![slot]!,
            handle: state.generations![slot]! * state
                .maximumJoints + slot + 1, bodyA: state.bodyA![slot]!, bodyB: state.bodyB![slot]!, restLength: state.rest![slot]!,
            compliance: state.compliance![slot]!, maximumForce: state.force![slot]!, lambda: state.lambda![slot]! }));
    }
    return Object.freeze({ count, generation: state.generation, byteLength: state.byteLength, joints: Object.freeze(joints) });
}
/** AX-PHY-044 */
export function clearPhysicsJointLambdas(owner: PhysicsJointWorld): void {
    const state = requireJointWorld(owner);
    for (let slot = 0; slot < state.maximumJoints; slot += 1)
        if (state.occupied![slot] === 1)
            state.lambda![slot] = 0;
    state.generation += 1;
}
/** AX-PHY-045 */
export function destroyPhysicsJointWorld(owner: PhysicsJointWorld): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("joint world is foreign");
    if (state.closed)
        return;
    state.ids = null;
    state.generations = null;
    state.occupied = null;
    state.bodyA = null;
    state.bodyB = null;
    state.rest = null;
    state.compliance = null;
    state.force = null;
    state.lambda = null;
    state.stagedLambda = null;
    state.stagedPositions = null;
    state.order = null;
    state.byteLength = 0;
    state.count = 0;
    state.closed = true;
}
