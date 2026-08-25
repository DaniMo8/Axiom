import { createAccumulatedContactCoordinator,
destroyAccumulatedContactCoordinator, solveAccumulatedContact, type AccumulatedContactCoordinator } from "./accumulated-contact-coordinator.ts";
import { generateCompoundChildContact } from "./compound-manifold-generator.ts";
import type { CompoundBodyObservation, CompoundChild } from "./compound-contact-observation.ts";
import { destroyRigidComBody, readRigidComBodySnapshot, stepRigidComBody, type RigidComBody } from "./rigid-com-body.ts";
import { applyRigidComImpulse, resolveRigidComBodyRotation } from "./rigid-com-body.ts";
import { applyRotationalBodyTorque } from "./rotational-body.ts";
import { updatePhysicsEventStream, type PhysicsEventStream } from "./physics-event-stream.ts";
export interface CompoundRigidBodyBinding {
    readonly id: string;
    readonly body: RigidComBody;
    readonly children: readonly CompoundChild[];
}
export interface CompoundRigidSimulation {
    readonly bodyCount: number;
    readonly tick: number;
    readonly closed: boolean;
}
export interface CompoundRigidStepReceipt {
    readonly tick: number;
    readonly contactCount: number;
    readonly eventCount: number;
}
export type PhysicsBudgetTier = "low" | "medium" | "high";
export interface CompoundDistanceConstraint {
    readonly id: string;
    readonly bodyA: string;
    readonly bodyB: string;
    readonly restLength: number;
    readonly stiffness: number;
}
export interface CompoundRigidBudgetReceipt extends CompoundRigidStepReceipt {
    readonly tier: PhysicsBudgetTier;
    readonly substeps: number;
    readonly constraintCount: number;
    readonly deterministicHash: number;
}
export interface CompoundRigidDebugBody {
    readonly id: string;
    readonly position: readonly number[];
    readonly linearVelocity: readonly number[];
    readonly orientation: readonly number[];
    readonly angularVelocity: readonly number[];
    readonly sleeping: boolean;
    readonly static: boolean;
    readonly childCount: number;
}
export interface CompoundRigidDebugSnapshot {
    readonly tick: number;
    readonly contactCount: number;
    readonly eventCount: number;
    readonly cachedManifoldCount: number;
    readonly bodies: readonly CompoundRigidDebugBody[];
}
interface State {
    bindings: readonly CompoundRigidBodyBinding[];
    cache: AccumulatedContactCoordinator;
    events: PhysicsEventStream;
    constraints: readonly CompoundDistanceConstraint[];
    tier: PhysicsBudgetTier;
    ownsBodies: boolean;
    tick: number;
    lastContactCount: number;
    lastEventCount: number;
    closed: boolean;
}
const states = new WeakMap<CompoundRigidSimulation, State>(), idPattern = /^[0-9a-f]{32}$/u;
function requireSimulation(owner: CompoundRigidSimulation): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("compound simulation is closed or foreign");
    return state;
}
function observation(binding: CompoundRigidBodyBinding): CompoundBodyObservation {
    const snapshot = readRigidComBodySnapshot(binding.body);
    return Object.freeze({ id: binding.id, position: snapshot.position as readonly [
            number,
            number,
            number
        ],
        orientation: snapshot.rotation.orientation, sleeping: snapshot.rotation.sleeping, children: binding.children });
}
/** AX-PHY-096 */
export function createCompoundRigidSimulation(bindings:
readonly CompoundRigidBodyBinding[], events: PhysicsEventStream, ownsBodies: boolean): CompoundRigidSimulation {
    if (!Array.isArray(bindings) || !Object.isFrozen(bindings) || bindings.length < 1 || bindings.length > 128 || typeof ownsBodies !== "boolean")
        throw new RangeError("compound simulation bindings are invalid");
    const ordered = [...bindings].sort((a, b) => a.id.localeCompare(b.id));
    let previous = "";
    for (const binding of ordered) {
        if (!Object.isFrozen(binding) || !idPattern.test(binding.id) || binding.id <= previous
            || !Array.isArray(binding.children) || !Object.isFrozen(binding.children) || binding.children.length < 1 || binding.children.length > 16)
            throw new TypeError("compound simulation binding is invalid");
        readRigidComBodySnapshot(binding.body);
        previous = binding.id;
    }
    const state: State = { bindings: Object.freeze(ordered), cache: createAccumulatedContactCoordinator(4096), events,
        constraints: Object.freeze([]), tier:
        "medium", ownsBodies, tick: 0, lastContactCount: 0, lastEventCount: 0, closed: false }, facade = Object.freeze(Object.defineProperties({}, {
        bodyCount: { enumerable: true, value: ordered.length }, tick: { enumerable: true, get: () => state.tick },
        closed: { enumerable: true, get: () => state.closed },
    })) as CompoundRigidSimulation;
    states.set(facade, state);
    return facade;
}
/** AX-PHY-097 */
export function stepCompoundRigidSimulation(owner: CompoundRigidSimulation, restitution: number, friction: number, bias: number): CompoundRigidStepReceipt {
    const state = requireSimulation(owner), tick = state.tick + 1, bodies = state.bindings.map(observation), contacts: {
        readonly bodyA: string;
        readonly bodyB: string;
    }[] = [];
    for (let ai = 0; ai < bodies.length; ai += 1)
        for (let bi = ai + 1; bi < bodies.length; bi += 1) {
            const a = bodies[ai]!, b = bodies[bi]!;
            let selected: Float64Array | null = null;
            for (const ac of a.children)
                for (const bc of b.children) {
                    const candidate = new Float64Array(8);
                    if (generateCompoundChildContact(a, ac, b, bc, candidate) === 1 && (selected === null || candidate[3]! > selected[3]!))
                        selected = candidate;
                }
            if (selected !== null) {
                contacts.push(Object.freeze({ bodyA: a.id, bodyB: b.id }));
                const key = `${a.id}${b.id}:${Math.trunc(selected[7]!).toString()}`;
                solveAccumulatedContact(state.cache, tick, key, state.bindings[ai]!.body, state.bindings[bi]!.body, selected, restitution, friction, bias);
            }
        }
    for (const binding of state.bindings)
        stepRigidComBody(binding.body);
    const sleep = state.bindings.map(binding => Object.freeze({ bodyId: binding.id,
        sleeping: readRigidComBodySnapshot(binding.body).rotation.sleeping }));
    const eventCount = updatePhysicsEventStream(state.events, tick, Object.freeze(contacts), Object.freeze(sleep));
    state.tick = tick;
    state.lastContactCount = contacts.length;
    state.lastEventCount = eventCount;
    return Object.freeze({ tick, contactCount: contacts.length, eventCount });
}
/** AX-PHY-100 */
export function configureCompoundRigidSimulation(owner:
CompoundRigidSimulation, tier: PhysicsBudgetTier, constraints: readonly CompoundDistanceConstraint[]): void {
    const state = requireSimulation(owner);
    if (!["low", "medium", "high"].includes(tier) || !Object.isFrozen(constraints) || constraints.length > 256)
        throw new RangeError("compound simulation configuration is invalid");
    const bodyIds = new Set(state.bindings.map(value => value.id));
    const ordered = [...constraints].sort((a, b) => a.id.localeCompare(b.id));
    let prior = "";
    for (const item of ordered) {
        if (!Object.isFrozen(item) || !idPattern.test(item.id) || item.id <= prior || item.bodyA === item.bodyB
            || !bodyIds.has(item.bodyA) || !bodyIds.has(item.bodyB) || !Number.isFinite(item.restLength) || item.restLength < 0
            || item.restLength > 10000 || !Number.isFinite(item.stiffness) || item.stiffness < 0 || item.stiffness > 1)
            throw new RangeError("compound distance constraint is invalid");
        prior = item.id;
    }
    state.tier = tier;
    state.constraints = Object.freeze(ordered);
}
/** AX-PHY-101 */
export function applyCompoundRigidBodyTorque(owner: CompoundRigidSimulation, bodyId: string, x: number, y: number, z: number): void {
    const state = requireSimulation(owner), binding = state.bindings.find(value => value.id === bodyId);
    if (binding === undefined)
        throw new RangeError("compound torque body is missing");
    applyRotationalBodyTorque(resolveRigidComBodyRotation(binding.body), x, y, z);
}
/** AX-PHY-102 */
export function stepCompoundRigidSimulationBudgeted(owner:
CompoundRigidSimulation, restitution: number, friction: number, bias: number): CompoundRigidBudgetReceipt {
    const state = requireSimulation(owner), substeps = state.tier === "low" ? 1 : state.tier === "medium" ? 2 : 4;
    let receipt: CompoundRigidStepReceipt = Object.freeze({ tick: state.tick, contactCount: 0, eventCount: 0 });
    for (let pass = 0; pass < substeps; pass += 1) {
        for (const constraint of state.constraints) {
            const a = state.bindings.find(value => value.id === constraint.bodyA)!, b = state.bindings.find(value =>
            value.id === constraint.bodyB)!, sa = readRigidComBodySnapshot(a.body), sb = readRigidComBodySnapshot(b.body), dx = sb.position[0]! - sa
                .position[0]!, dy = sb.position[1]! - sa.position[1]!, dz = sb.position[2]! - sa.position[2]!, length = Math.hypot(dx, dy, dz);
            if (length > 1e-9) {
                const impulse = (length - constraint.restLength) * constraint.stiffness / substeps, scale = impulse / length;
                applyRigidComImpulse(a.body, dx * scale, dy * scale, dz * scale);
                applyRigidComImpulse(b.body, -dx * scale, -dy * scale, -dz * scale);
            }
        }
        receipt = stepCompoundRigidSimulation(owner, restitution, friction, bias);
    }
    const snapshot = readCompoundRigidSimulationDebugSnapshot(owner);
    let hash = 2166136261;
    for (const body of snapshot.bodies)
        for (const value of [...body.position, ...body.orientation])
            hash = Math.imul(hash ^ Math.trunc(value * 1000000), 16777619) >>> 0;
    return Object.freeze({ ...receipt, tier: state.tier, substeps, constraintCount: state.constraints.length, deterministicHash: hash });
}
/** AX-PHY-099 */
export function readCompoundRigidSimulationDebugSnapshot(owner: CompoundRigidSimulation): CompoundRigidDebugSnapshot {
    const state = requireSimulation(owner), bodies = state.bindings.map(binding => {
        const snapshot = readRigidComBodySnapshot(binding.body);
        return Object.freeze({ id: binding.id, position: Object.freeze([...snapshot.position]),
            linearVelocity: Object.freeze([...snapshot.linearVelocity]), orientation: Object.freeze([...snapshot.rotation.orientation]),
            angularVelocity: Object.freeze([...snapshot.rotation.angularVelocity]), sleeping: snapshot.rotation.sleeping,
            static: snapshot.inverseMass === 0, childCount: binding.children.length });
    });
    return Object.freeze({ tick: state.tick, contactCount: state.lastContactCount, eventCount: state.lastEventCount,
        cachedManifoldCount: state.cache.count, bodies: Object.freeze(bodies) });
}
/** AX-PHY-098 */
export function destroyCompoundRigidSimulation(owner: CompoundRigidSimulation): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("compound simulation is foreign");
    if (state.closed)
        return;
    destroyAccumulatedContactCoordinator(state.cache);
    if (state.ownsBodies)
        for (const binding of state.bindings)
            destroyRigidComBody(binding.body);
    state.closed = true;
}
