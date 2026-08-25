import { acquireHandle, createHandlePool, releaseHandle, type HandlePool } from "../core/handle-pool.ts";
export interface EntityDescriptor {
    readonly id: string;
    readonly parentId: string | null;
    readonly componentMask: number;
    readonly translation: readonly [
        number,
        number,
        number
    ];
}
export interface EntityWorld {
    readonly entityCount: number;
    readonly capacity: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface EntitySnapshot {
    readonly id: string;
    readonly parentId: string | null;
    readonly handle: number;
    readonly componentMask: number;
    readonly translation: readonly number[];
}
interface State {
    pool: HandlePool;
    ids: string[];
    handles: Float64Array;
    parents: Int32Array;
    masks: Uint32Array;
    translations: Float32Array;
    traversal: Uint32Array;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<EntityWorld, State>();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
function exactDescriptor(value: EntityDescriptor): void {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value)
        || JSON.stringify(Object.keys(value)) !== '["id","parentId","componentMask","translation"]'
        || !UUID.test(value.id) || value.parentId !== null && !UUID.test(value.parentId)
        || !Number.isSafeInteger(value.componentMask) || value.componentMask < 0 || value.componentMask > 0xffffff
        || !Array.isArray(value.translation) || !Object.isFrozen(value.translation) || value.translation.length !== 3)
        throw new RangeError("entity descriptor is invalid");
    for (const component of value.translation)
        if (!Number.isFinite(component) || component < -100000 || component > 100000)
            throw new RangeError("entity translation is invalid");
}
/** AX-ENT-001 */
export function compileEntityWorld(descriptors: readonly EntityDescriptor[], capacity: number): EntityWorld {
    if (!Array.isArray(descriptors) || !Object.isFrozen(descriptors) || descriptors.length < 1 || descriptors.length > 100000
        || !Number.isInteger(capacity) || capacity < descriptors.length || capacity > 100000)
        throw new RangeError("entity world inputs are invalid");
    const sorted = descriptors.slice();
    for (const descriptor of sorted)
        exactDescriptor(descriptor);
    sorted.sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
    const count = sorted.length, ids = new Array<string>(count), index = new Map<string, number>();
    for (let slot = 0; slot < count; slot += 1) {
        const descriptor = sorted[slot]!;
        if (slot > 0 && descriptor.id === sorted[slot - 1]!.id)
            throw new RangeError("entity identity is duplicated");
        ids[slot] = descriptor.id;
        index.set(descriptor.id, slot);
    }
    const parents = new Int32Array(count), masks = new Uint32Array(count), translations = new Float32Array(count * 3);
    for (let slot = 0; slot < count; slot += 1) {
        const descriptor = sorted[slot]!, parent = descriptor.parentId === null ? -1 : index.get(descriptor.parentId);
        if (parent === undefined || parent === slot)
            throw new RangeError("entity parent is invalid");
        parents[slot] = parent;
        masks[slot] = descriptor.componentMask;
        for (let axis = 0; axis < 3; axis += 1)
            translations[slot * 3 + axis] = Math.fround(descriptor.translation[axis] === 0 ? 0 : descriptor.translation[axis]);
    }
    const depths = new Int32Array(count);
    depths.fill(-1);
    const visiting = new Uint32Array(count);
    for (let origin = 0; origin < count; origin += 1) {
        if (depths[origin]! >= 0)
            continue;
        const path: number[] = [];
        let cursor = origin;
        while (cursor >= 0 && depths[cursor]! < 0) {
            if (visiting[cursor] === origin + 1)
                throw new RangeError("entity hierarchy is cyclic or too deep");
            visiting[cursor] = origin + 1;
            path.push(cursor);
            cursor = parents[cursor]!;
            if (path.length > 4097)
                throw new RangeError("entity hierarchy is cyclic or too deep");
        }
        let depth = cursor < 0 ? -1 : depths[cursor]!;
        for (let pathIndex = path.length - 1; pathIndex >= 0; pathIndex -= 1) {
            depth += 1;
            if (depth > 4096)
                throw new RangeError("entity hierarchy is cyclic or too deep");
            depths[path[pathIndex]!] = depth;
        }
    }
    const ordered = Array.from({ length: count }, (_, slot) => slot);
    ordered.sort((left, right) => depths[left]! - depths[right]! || (ids[left]! < ids[right]! ? -1 : 1));
    const traversal = Uint32Array.from(ordered);
    const pool = createHandlePool(capacity), handles = new Float64Array(count);
    for (let slot = 0; slot < count; slot += 1)
        handles[slot] = acquireHandle(pool);
    const byteLength = pool.generations.byteLength + pool.live.byteLength + pool.nextFree.byteLength + handles.byteLength
        + parents.byteLength + masks.byteLength + translations.byteLength + traversal.byteLength
        + ids.reduce((sum, id) => sum + id.length * 2, 0);
    const state: State = { pool, ids, handles, parents, masks, translations, traversal, byteLength, closed: false };
    let facade: EntityWorld;
    facade = Object.freeze(Object.defineProperties({}, { entityCount: { enumerable: true, get: () => state.closed ? 0 : count },
        capacity: { enumerable: true, get: () => state.closed ? 0 : capacity }, byteLength: { enumerable: true,
            get: () => state.closed ? 0 : state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as EntityWorld;
    states.set(facade, state);
    return facade;
}
/** AX-ENT-002 */
export function resolveEntityHandle(world: EntityWorld, id: string): number {
    const state = states.get(world);
    if (state === undefined || state.closed || !Object.isFrozen(world))
        throw new TypeError("entity world is unavailable");
    if (!UUID.test(id))
        throw new RangeError("entity identity is invalid");
    let low = 0, high = state.ids.length - 1;
    while (low <= high) {
        const middle = low + high >>> 1, value = state.ids[middle]!;
        if (value === id)
            return state.handles[middle]!;
        if (value < id)
            low = middle + 1;
        else
            high = middle - 1;
    }
    return 0;
}
/** AX-ENT-003 */
export function readEntityWorldSnapshot(world: EntityWorld): readonly EntitySnapshot[] {
    const state = states.get(world);
    if (state === undefined || state.closed || !Object.isFrozen(world))
        throw new TypeError("entity world is unavailable");
    return Object.freeze(state.ids.map((id, slot) => Object.freeze({ id, parentId: state.parents[slot]! < 0 ? null : state.ids[state.parents[slot]!]!,
        handle: state.handles[slot]!, componentMask: state.masks[slot]!,
        translation: Object.freeze(Array.from(state.translations.slice(slot * 3, slot * 3 + 3))) })));
}
/** AX-ENT-004 */
export function destroyEntityWorld(world: EntityWorld): void {
    const state = states.get(world);
    if (state === undefined || !Object.isFrozen(world))
        throw new TypeError("entity world is foreign");
    if (state.closed)
        return;
    for (const handle of state.handles)
        releaseHandle(state.pool, handle);
    state.closed = true;
    state.ids = [];
    state.handles = new Float64Array(0);
    state.parents = new Int32Array(0);
    state.masks = new Uint32Array(0);
    state.translations = new Float32Array(0);
    state.traversal = new Uint32Array(0);
    state.byteLength = 0;
}
