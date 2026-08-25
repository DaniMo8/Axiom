import type { EntityDescriptor } from "./entity-world.ts";
export interface PrefabLocalDescriptor {
    readonly localId: string;
    readonly parentLocalId: string | null;
    readonly componentMask: number;
    readonly translation: readonly [
        number,
        number,
        number
    ];
}
export interface PrefabIdentityMapping {
    readonly localId: string;
    readonly entityId: string;
}
export type PrefabOverrideField = "componentMask" | "translation.x" | "translation.y" | "translation.z";
export interface PrefabOverride {
    readonly localId: string;
    readonly field: PrefabOverrideField;
    readonly value: number;
}
export interface PrefabTemplate {
    readonly prefabId: string;
    readonly entityCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface PrefabInstantiation {
    readonly descriptors: readonly EntityDescriptor[];
    readonly consumedOverrides: readonly string[];
}
interface State {
    prefabId: string;
    localIds: string[];
    parents: Int32Array;
    masks: Uint32Array;
    translations: Float32Array;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<PrefabTemplate, State>();
const LOCAL_ID = /^[0-9a-f]{32}$/u;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const FIELDS = new Set<PrefabOverrideField>(["componentMask", "translation.x", "translation.y", "translation.z"]);
function exactKeys(value: unknown, expected: readonly string[], label: string): void {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value) || Array.isArray(value)
        || JSON.stringify(Object.keys(value)) !== JSON.stringify(expected))
        throw new RangeError(`${label} is invalid`);
}
function validateTranslation(value: readonly number[]): void {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length !== 3)
        throw new RangeError("prefab translation is invalid");
    for (const component of value)
        if (!Number.isFinite(component) || component < -100000 || component > 100000)
            throw new RangeError("prefab translation is invalid");
}
function requireTemplate(template: PrefabTemplate): State {
    const state = states.get(template);
    if (state === undefined || state.closed || !Object.isFrozen(template))
        throw new TypeError("prefab template is unavailable");
    return state;
}
/** AX-ENT-005 */
export function createPrefabTemplate(prefabId: string, descriptors: readonly PrefabLocalDescriptor[]): PrefabTemplate {
    if (!LOCAL_ID.test(prefabId) || !Array.isArray(descriptors) || !Object.isFrozen(descriptors)
        || descriptors.length < 1 || descriptors.length > 10000)
        throw new RangeError("prefab template inputs are invalid");
    const sorted = descriptors.slice();
    for (const descriptor of sorted) {
        exactKeys(descriptor, ["localId", "parentLocalId", "componentMask", "translation"], "prefab descriptor");
        if (!LOCAL_ID.test(descriptor.localId) || descriptor.parentLocalId !== null && !LOCAL_ID.test(descriptor.parentLocalId)
            || !Number.isSafeInteger(descriptor.componentMask) || descriptor.componentMask < 0 || descriptor.componentMask > 0xffffff)
            throw new RangeError("prefab descriptor value is invalid");
        validateTranslation(descriptor.translation);
    }
    sorted.sort((left, right) => left.localId < right.localId ? -1 : left.localId > right.localId ? 1 : 0);
    const count = sorted.length, localIds = new Array<string>(count), index = new Map<string, number>();
    for (let slot = 0; slot < count; slot += 1) {
        if (slot > 0 && sorted[slot]!.localId === sorted[slot - 1]!.localId)
            throw new RangeError("prefab local identity is duplicated");
        localIds[slot] = sorted[slot]!.localId;
        index.set(localIds[slot]!, slot);
    }
    const parents = new Int32Array(count), masks = new Uint32Array(count), translations = new Float32Array(count * 3);
    for (let slot = 0; slot < count; slot += 1) {
        const descriptor = sorted[slot]!, parent = descriptor.parentLocalId === null ? -1 : index.get(descriptor.parentLocalId);
        if (parent === undefined || parent === slot)
            throw new RangeError("prefab parent is invalid");
        parents[slot] = parent;
        masks[slot] = descriptor.componentMask;
        for (let axis = 0; axis < 3; axis += 1)
            translations[slot * 3 + axis] = Math.fround(descriptor.translation[axis] === 0 ? 0 : descriptor.translation[axis]);
    }
    const depth = new Int16Array(count);
    depth.fill(-1);
    const visiting = new Uint32Array(count);
    for (let origin = 0; origin < count; origin += 1) {
        if (depth[origin]! >= 0)
            continue;
        const path: number[] = [];
        let cursor = origin;
        while (cursor >= 0 && depth[cursor]! < 0) {
            if (visiting[cursor] === origin + 1)
                throw new RangeError("prefab hierarchy is cyclic");
            visiting[cursor] = origin + 1;
            path.push(cursor);
            cursor = parents[cursor]!;
            if (path.length > 1025)
                throw new RangeError("prefab hierarchy is too deep");
        }
        let value = cursor < 0 ? -1 : depth[cursor]!;
        for (let pathIndex = path.length - 1; pathIndex >= 0; pathIndex -= 1) {
            value += 1;
            if (value > 1024)
                throw new RangeError("prefab hierarchy is too deep");
            depth[path[pathIndex]!] = value;
        }
    }
    const byteLength = parents.byteLength + masks.byteLength + translations.byteLength
        + localIds.reduce((sum, id) => sum + id.length * 2, 0);
    const state: State = { prefabId, localIds, parents, masks, translations, byteLength, closed: false };
    let facade: PrefabTemplate;
    facade = Object.freeze(Object.defineProperties({}, { prefabId: { enumerable: true, get: () => state.closed ? "" : state.prefabId },
        entityCount: { enumerable: true, get: () => state.closed ? 0 : count }, byteLength: { enumerable: true,
            get: () => state.closed ? 0 : state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as PrefabTemplate;
    states.set(facade, state);
    return facade;
}
/** AX-ENT-006 */
export function instantiatePrefab(template:
PrefabTemplate, mappings: readonly PrefabIdentityMapping[], sceneParentId: string | null, overrides: readonly PrefabOverride[]): PrefabInstantiation {
    const state = requireTemplate(template);
    if (!Array.isArray(mappings) || !Object.isFrozen(mappings) || mappings.length !== state.localIds.length
        || sceneParentId !== null && !UUID.test(sceneParentId) || !Array.isArray(overrides) || !Object.isFrozen(overrides)
        || overrides.length > state.localIds.length * 4)
        throw new RangeError("prefab instance inputs are invalid");
    const entityIds = new Array<string>(state.localIds.length), seenEntities = new Set<string>();
    for (let slot = 0; slot < mappings.length; slot += 1) {
        const mapping = mappings[slot]!;
        exactKeys(mapping, ["localId", "entityId"], "prefab identity mapping");
        if (mapping.localId !== state.localIds[slot] || !UUID.test(mapping.entityId) || seenEntities.has(mapping.entityId))
            throw new RangeError("prefab identity mapping is invalid");
        seenEntities.add(mapping.entityId);
        entityIds[slot] = mapping.entityId;
    }
    const masks = state.masks.slice(), translations = state.translations.slice(), consumed: string[] = [];
    let prior = "";
    for (const override of overrides) {
        exactKeys(override, ["localId", "field", "value"], "prefab override");
        const key = `${override.localId}:${override.field}`;
        if (!LOCAL_ID.test(override.localId) || !FIELDS.has(override.field) || key <= prior || !Number.isFinite(override.value))
            throw new RangeError("prefab override is invalid");
        prior = key;
        let low = 0, high = state.localIds.length - 1, slot = -1;
        while (low <= high) {
            const middle = low + high >>> 1, value = state.localIds[middle]!;
            if (value === override.localId) {
                slot = middle;
                break;
            }
            if (value < override.localId)
                low = middle + 1;
            else
                high = middle - 1;
        }
        if (slot < 0)
            throw new RangeError("prefab override target is stale");
        if (override.field === "componentMask") {
            if (!Number.isSafeInteger(override.value) || override.value < 0 || override.value > 0xffffff)
                throw new RangeError("prefab component override is invalid");
            masks[slot] = override.value;
        }
        else {
            if (override.value < -100000 || override.value > 100000)
                throw new RangeError("prefab translation override is invalid");
            const axis = override.field === "translation.x" ? 0 : override.field === "translation.y" ? 1 : 2;
            translations[slot * 3 + axis] = Math.fround(override.value === 0 ? 0 : override.value);
        }
        consumed.push(key);
    }
    const descriptors = state.localIds.map((_localId, slot) => Object.freeze({ id: entityIds[slot]!,
        parentId: state.parents[slot]! < 0 ? sceneParentId : entityIds[state.parents[slot]!]!, componentMask: masks[slot]!,
        translation: Object.freeze(Array.from(translations.slice(slot * 3, slot * 3 + 3))) }) as EntityDescriptor);
    return Object.freeze({ descriptors: Object.freeze(descriptors), consumedOverrides: Object.freeze(consumed) });
}
/** AX-ENT-007 */
export function readPrefabTemplateSnapshot(template: PrefabTemplate): readonly PrefabLocalDescriptor[] {
    const state = requireTemplate(template);
    return Object.freeze(state.localIds.map((localId, slot) => Object.freeze({ localId,
        parentLocalId: state.parents[slot]! < 0 ? null : state.localIds[state.parents[slot]!]!, componentMask: state.masks[slot]!,
        translation: Object.freeze(Array.from(state.translations.slice(slot * 3, slot * 3 + 3))) }) as PrefabLocalDescriptor));
}
/** AX-ENT-008 */
export function destroyPrefabTemplate(template: PrefabTemplate): void {
    const state = states.get(template);
    if (state === undefined || !Object.isFrozen(template))
        throw new TypeError("prefab template is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.prefabId = "";
    state.localIds = [];
    state.parents = new Int32Array(0);
    state.masks = new Uint32Array(0);
    state.translations = new Float32Array(0);
    state.byteLength = 0;
}
