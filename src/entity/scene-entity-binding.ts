import { compileEntityWorld, destroyEntityWorld, resolveEntityHandle, type EntityDescriptor, type EntityWorld } from "./entity-world.ts";
export interface SceneEntityNodeDescriptor {
    readonly parent: number;
    readonly mesh: boolean;
    readonly skin: boolean;
    readonly translation: readonly [
        number,
        number,
        number
    ];
}
export interface SceneEntityBinding {
    readonly entityCount: number;
    readonly capacity: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface BindingState {
    world: EntityWorld;
    handles: Float64Array;
    orders: Uint32Array;
    closed: boolean;
}
const states = new WeakMap<SceneEntityBinding, BindingState>();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
function exactNode(value: SceneEntityNodeDescriptor, count: number): void {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value)
        || JSON.stringify(Object.keys(value)) !== '["parent","mesh","skin","translation"]'
        || !Number.isInteger(value.parent) || value.parent < -1 || value.parent >= count
        || typeof value.mesh !== "boolean" || typeof value.skin !== "boolean"
        || !Array.isArray(value.translation) || !Object.isFrozen(value.translation) || value.translation.length !== 3)
        throw new RangeError("scene entity node is invalid");
    for (const component of value.translation)
        if (!Number.isFinite(component) || component < -100000 || component > 100000)
            throw new RangeError("scene entity node translation is invalid");
}
function requireBinding(binding: SceneEntityBinding): BindingState {
    const state = states.get(binding);
    if (state === undefined || state.closed || !Object.isFrozen(binding))
        throw new TypeError("scene entity binding is unavailable");
    return state;
}
/** AX-ENT-013 */
export function createSceneEntityBinding(nodes: readonly SceneEntityNodeDescriptor[], entityIds: readonly string[], capacity: number): SceneEntityBinding {
    if (!Array.isArray(nodes) || !Object.isFrozen(nodes) || nodes.length < 1 || nodes.length > 100000
        || !Array.isArray(entityIds) || !Object.isFrozen(entityIds) || entityIds.length !== nodes.length
        || !Number.isInteger(capacity) || capacity < nodes.length || capacity > 100000)
        throw new RangeError("scene entity binding inputs are invalid");
    const count = nodes.length, descriptors = new Array<EntityDescriptor>(count);
    for (let node = 0; node < count; node += 1) {
        const source = nodes[node]!;
        exactNode(source, count);
        const id = entityIds[node]!;
        if (!UUID.test(id))
            throw new RangeError("scene entity identity is invalid");
        const translation = Object.freeze([source.translation[0]!, source.translation[1]!, source.translation[2]!]) as readonly [
            number,
            number,
            number
        ];
        descriptors[node] = Object.freeze({ id, parentId: source.parent < 0 ? null : entityIds[source.parent]!,
            componentMask: 1 | (source.mesh ? 2 : 0) | (source.skin ? 4 : 0), translation });
    }
    const world = compileEntityWorld(Object.freeze(descriptors), capacity);
    try {
        const handles = new Float64Array(count), orders = new Uint32Array(count);
        for (let node = 0; node < count; node += 1)
            handles[node] = resolveEntityHandle(world, entityIds[node]!);
        const sortedNodes = Array.from({ length: count }, (_, node) => node);
        sortedNodes.sort((left, right) => entityIds[left]! < entityIds[right]! ? -1 : entityIds[left]! > entityIds[right]! ? 1 : 0);
        for (let rank = 0; rank < count; rank += 1)
            orders[sortedNodes[rank]!] = rank;
        const state: BindingState = { world, handles, orders, closed: false };
        let facade: SceneEntityBinding;
        facade = Object.freeze(Object.defineProperties({}, { entityCount: { enumerable: true, get: () => state.closed ? 0 : state.handles.length },
            capacity: { enumerable: true, get: () => state.closed ? 0 : state.world.capacity }, byteLength: { enumerable: true,
                get: () => state.closed ? 0 : state.world.byteLength + state.handles.byteLength + state.orders.byteLength }, closed: { enumerable: true,
                get: () => state.closed } })) as SceneEntityBinding;
        states.set(facade, state);
        return facade;
    }
    catch (error) {
        destroyEntityWorld(world);
        throw error;
    }
}
/** AX-ENT-014 */
export function resolveSceneNodeEntityHandle(binding: SceneEntityBinding, node: number): number {
    const state = requireBinding(binding);
    if (!Number.isInteger(node) || node < 0 || node >= state.handles.length)
        throw new RangeError("scene entity node is out of range");
    return state.handles[node]!;
}
/** AX-ENT-016 */
export function resolveSceneNodeEntityOrder(binding: SceneEntityBinding, node: number): number {
    const state = requireBinding(binding);
    if (!Number.isInteger(node) || node < 0 || node >= state.orders.length)
        throw new RangeError("scene entity node is out of range");
    return state.orders[node]!;
}
/** AX-ENT-015 */
export function destroySceneEntityBinding(binding: SceneEntityBinding): void {
    const state = states.get(binding);
    if (state === undefined || !Object.isFrozen(binding))
        throw new TypeError("scene entity binding is foreign");
    if (state.closed)
        return;
    destroyEntityWorld(state.world);
    state.handles = new Float64Array(0);
    state.orders = new Uint32Array(0);
    state.closed = true;
}
