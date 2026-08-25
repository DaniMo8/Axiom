import { readPhysicsBodyState, resolvePhysicsBodyHandle, teleportPhysicsBody, type PhysicsWorld } from "./physics-world.ts";
const DURABLE = /^[0-9a-f]{32}$/u, LIMIT = 10000;
export interface PhysicsSceneBinding {
    readonly capacity: number;
    readonly count: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface PhysicsSceneBindingSnapshot {
    readonly count: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly pairs: readonly Readonly<{
        entityId: string;
        bodyId: string;
    }>[];
}
interface State {
    entityIds: (string | null)[] | null;
    bodyIds: (string | null)[] | null;
    entitySlots: Map<string, number> | null;
    bodySlots: Map<string, number> | null;
    occupied: Uint8Array | null;
    handles: Float64Array | null;
    requestHandles: Float64Array | null;
    staging: Float64Array | null;
    bodyState: Float64Array | null;
    capacity: number;
    count: number;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<PhysicsSceneBinding, State>();
function requireSceneBinding(owner: PhysicsSceneBinding): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.entityIds === null
        || !Object.isFrozen(owner))
        throw new TypeError("physics scene binding is closed or foreign");
    return state;
}
function validateSceneRequests(entityIds: readonly string[], count: number, storage: Float64Array): void {
    if (!Array.isArray(entityIds) || !Number.isInteger(count)
        || count < 0 || count > 65536 || entityIds.length < count || !(storage instanceof Float64Array) || storage.length < count * 3)
        throw new RangeError("physics scene request storage is invalid");
    for (let index = 0; index < count; index += 1) {
        if (typeof entityIds[index] !== "string"
            || !DURABLE.test(entityIds[index]!))
            throw new RangeError("physics scene entity ID is invalid");
        for (let prior = 0; prior < index; prior += 1)
            if (entityIds[prior] === entityIds[index])
                throw new RangeError("physics scene request is duplicate");
    }
}
function findSceneBinding(state: State, entityId: string): number { return state.entitySlots!.get(entityId) ?? -1; }
/** AX-PHY-061 */
export function createPhysicsSceneBinding(capacity: number): PhysicsSceneBinding {
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 65536)
        throw new RangeError("physics scene binding capacity is invalid");
    const entityIds = Array<string
    | null>(capacity).fill(null), bodyIds = Array<string | null>(capacity).fill(null), entitySlots = new Map<string, number>(), bodySlots
    = new Map<string, number>(), occupied = new Uint8Array(capacity), handles = new Float64Array(capacity), requestHandles = new Float64Array(capacity),
    staging = new Float64Array(capacity * 3), bodyState = new Float64Array(7), arrays = [occupied, handles, requestHandles, staging, bodyState], state:
    State = { entityIds, bodyIds, entitySlots, bodySlots, occupied, handles, requestHandles, staging, bodyState, capacity, count: 0, generation: 0,
        byteLength: arrays.reduce((sum, array) => sum + array.byteLength, 0), closed: false };
    const owner
    = Object.freeze(Object.defineProperties({}, { capacity: { enumerable: true, value: capacity }, count: { enumerable: true, get: () => state.count },
        generation: { enumerable: true, get: () => state.generation }, byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as PhysicsSceneBinding;
    states.set(owner, state);
    return owner;
}
/** AX-PHY-062 */
export function bindPhysicsSceneEntity(owner: PhysicsSceneBinding, world: PhysicsWorld, entityId: string, bodyId: string): void {
    const state = requireSceneBinding(owner);
    if (typeof entityId !== "string" || !DURABLE.test(entityId) || typeof bodyId !== "string" || !DURABLE.test(bodyId))
        throw new RangeError("physics scene pair is invalid");
    if (state.entitySlots!.has(entityId) || state.bodySlots!.has(bodyId))
        throw new RangeError("physics scene pair is duplicate");
    const handle = resolvePhysicsBodyHandle(world, bodyId);
    if (handle === 0)
        throw new RangeError("physics scene body is missing");
    readPhysicsBodyState(world, handle, state.bodyState!);
    const slot = state.occupied!.indexOf(0);
    if (slot < 0)
        throw new RangeError("physics scene binding capacity is exhausted");
    state.entityIds![slot] = entityId;
    state.bodyIds![slot] = bodyId;
    state.handles![slot] = handle;
    state.occupied![slot] = 1;
    state.entitySlots!.set(entityId, slot);
    state.bodySlots!.set(bodyId, slot);
    state.count += 1;
    state.generation += 1;
    state.byteLength += (entityId.length + bodyId.length) * 2;
}
/** AX-PHY-063 */
export function unbindPhysicsSceneEntity(owner: PhysicsSceneBinding, entityId: string): boolean {
    const state = requireSceneBinding(owner);
    if (typeof entityId !== "string" || !DURABLE.test(entityId))
        throw new RangeError("physics scene entity ID is invalid");
    const slot = findSceneBinding(state, entityId);
    if (slot < 0)
        return false;
    state.byteLength -= (state.entityIds![slot]!.length + state.bodyIds![slot]!.length) * 2;
    state.entitySlots!.delete(entityId);
    state.bodySlots!.delete(state.bodyIds![slot]!);
    state.entityIds![slot] = null;
    state.bodyIds![slot] = null;
    state.occupied![slot] = 0;
    state.handles![slot] = 0;
    state.count -= 1;
    state.generation += 1;
    return true;
}
/** AX-PHY-064 */
export function stagePhysicsKinematicTransforms(owner:
PhysicsSceneBinding, world: PhysicsWorld, entityIds: readonly string[], positions: Float64Array, count: number): void {
    const state = requireSceneBinding(owner);
    validateSceneRequests(entityIds, count, positions);
    if (count > state.capacity)
        throw new RangeError("physics scene request exceeds binding capacity");
    for (let index = 0; index < count * 3; index += 1)
        if (!Number.isFinite(positions[index]) || Math.abs(positions[index]!) > LIMIT)
            throw new RangeError("physics scene kinematic position is invalid");
    for (let index = 0; index < count; index += 1) {
        const slot = findSceneBinding(state, entityIds[index]!);
        if (slot < 0)
            throw new RangeError("physics scene entity is unbound");
        const handle = state.handles![slot]!;
        readPhysicsBodyState(world, handle, state.bodyState!);
        if (state.bodyState![0] !== 3)
            throw new RangeError("physics scene body is not kinematic");
        state.requestHandles![index] = handle;
    }
    for (let index = 0; index < count; index += 1) {
        const offset = index * 3;
        teleportPhysicsBody(world, state.requestHandles![index]!, positions[offset]!, positions[offset + 1]!, positions[offset + 2]!, false);
    }
    state.generation += 1;
}
/** AX-PHY-065 */
export function writePhysicsDynamicTransforms(owner:
PhysicsSceneBinding, world: PhysicsWorld, entityIds: readonly string[], output: Float64Array, count: number): number {
    const state = requireSceneBinding(owner);
    validateSceneRequests(entityIds, count, output);
    if (count > state.capacity)
        throw new RangeError("physics scene request exceeds binding capacity");
    for (let index = 0; index < count; index += 1) {
        const slot = findSceneBinding(state, entityIds[index]!);
        if (slot < 0)
            throw new RangeError("physics scene entity is unbound");
        const handle = state.handles![slot]!;
        readPhysicsBodyState(world, handle, state.bodyState!);
        if (state.bodyState![0] !== 2)
            throw new RangeError("physics scene body is not dynamic");
        const offset = index * 3;
        state.staging![offset] = state.bodyState![1]!;
        state.staging![offset + 1] = state.bodyState![2]!;
        state.staging![offset + 2] = state.bodyState![3]!;
    }
    for (let index = 0; index < count * 3; index += 1)
        output[index] = state.staging![index]!;
    return count;
}
/** AX-PHY-066 */
export function readPhysicsSceneBindingSnapshot(owner: PhysicsSceneBinding): PhysicsSceneBindingSnapshot {
    const state = requireSceneBinding(owner), pairs: {
        entityId: string;
        bodyId: string;
    }[] = [];
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.occupied![slot] === 1)
            pairs.push(Object.freeze({ entityId: state.entityIds![slot]!, bodyId: state.bodyIds![slot]! }));
    pairs.sort((a, b) => a.entityId < b.entityId ? -1 : a.entityId > b.entityId ? 1 : 0);
    return Object.freeze({ count: state.count, generation: state.generation, byteLength: state.byteLength, pairs: Object.freeze(pairs) });
}
/** AX-PHY-067 */
export function destroyPhysicsSceneBinding(owner: PhysicsSceneBinding): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("physics scene binding is foreign");
    if (state.closed)
        return;
    state.entitySlots!.clear();
    state.bodySlots!.clear();
    state.entityIds = null;
    state.bodyIds = null;
    state.entitySlots = null;
    state.bodySlots = null;
    state.occupied = null;
    state.handles = null;
    state.requestHandles = null;
    state.staging = null;
    state.bodyState = null;
    state.count = 0;
    state.byteLength = 0;
    state.closed = true;
}
