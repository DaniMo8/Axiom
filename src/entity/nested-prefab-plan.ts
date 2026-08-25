import type { EntityDescriptor } from "./entity-world.ts";
import { readPrefabTemplateSnapshot, type PrefabOverrideField, type PrefabTemplate } from "./prefab-template.ts";
export interface NestedPrefabPlacement {
    readonly ownerPrefabId: string;
    readonly placementId: string;
    readonly childPrefabId: string;
    readonly parentLocalId: string;
}
export interface NestedPrefabMapping {
    readonly key: string;
    readonly entityId: string;
}
export interface NestedPrefabOverride {
    readonly key: string;
    readonly field: PrefabOverrideField;
    readonly value: number;
}
export interface NestedPrefabOccurrence {
    readonly key: string;
    readonly prefabId: string;
    readonly localId: string;
    readonly parentKey: string | null;
}
export interface NestedPrefabPlan {
    readonly templateCount: number;
    readonly placementCount: number;
    readonly entityCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface NestedPrefabInstantiation {
    readonly descriptors: readonly EntityDescriptor[];
    readonly consumedOverrides: readonly string[];
}
interface RecordCandidate extends NestedPrefabOccurrence {
    readonly componentMask: number;
    readonly translation: readonly number[];
}
interface State {
    templateCount: number;
    placementCount: number;
    keys: string[];
    prefabIds: string[];
    localIds: string[];
    parentKeys: (string | null)[];
    parents: Int32Array;
    masks: Uint32Array;
    translations: Float32Array;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<NestedPrefabPlan, State>(), HEX = /^[0-9a-f]{32}$/u;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const FIELDS = new Set<PrefabOverrideField>(["componentMask", "translation.x", "translation.y", "translation.z"]);
function exactKeys(value: unknown, keys: readonly string[], label: string): void {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value)
        || JSON.stringify(Object.keys(value)) !== JSON.stringify(keys))
        throw new RangeError(`${label} is invalid`);
}
function requirePlan(plan: NestedPrefabPlan): State {
    const state = states.get(plan);
    if (state === undefined || state.closed || !Object.isFrozen(plan))
        throw new TypeError("nested prefab plan is unavailable");
    return state;
}
/** AX-ENT-009 */
export function createNestedPrefabPlan(rootPrefabId:
string, templates: readonly PrefabTemplate[], placements: readonly NestedPrefabPlacement[]): NestedPrefabPlan {
    if (!HEX.test(rootPrefabId) || !Array.isArray(templates) || !Object.isFrozen(templates) || templates.length < 1 || templates.length > 256
        || !Array.isArray(placements) || !Object.isFrozen(placements) || placements.length > 10000)
        throw new RangeError("nested prefab plan inputs are invalid");
    const templateRows = templates.map(template => ({ id: template.prefabId, snapshot: readPrefabTemplateSnapshot(template) }));
    templateRows.sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
    const templateIndex = new Map<string, number>();
    for (let index = 0; index < templateRows.length; index += 1) {
        const row = templateRows[index]!;
        if (!HEX.test(row.id) || index > 0 && row.id === templateRows[index - 1]!.id)
            throw new RangeError("nested prefab template identity is invalid");
        templateIndex.set(row.id, index);
    }
    if (!templateIndex.has(rootPrefabId))
        throw new RangeError("nested prefab root is missing");
    const ownedPlacements = placements.slice();
    for (const placement of ownedPlacements) {
        exactKeys(placement, ["ownerPrefabId", "placementId", "childPrefabId", "parentLocalId"], "nested prefab placement");
        if (![placement.ownerPrefabId, placement.placementId, placement.childPrefabId, placement.parentLocalId].every(value => HEX.test(value))
            || !templateIndex.has(placement.ownerPrefabId) || !templateIndex.has(placement.childPrefabId))
            throw new RangeError("nested prefab placement identity is invalid");
        const owner = templateRows[templateIndex.get(placement.ownerPrefabId)!]!.snapshot;
        if (!owner.some(record => record.localId === placement.parentLocalId))
            throw new RangeError("nested prefab attachment is missing");
    }
    ownedPlacements.sort((left, right) => left.ownerPrefabId < right.ownerPrefabId ? -1 : left.ownerPrefabId > right.ownerPrefabId ? 1
        : left.placementId < right.placementId ? -1 : left.placementId > right.placementId ? 1 : 0);
    for (let index = 1; index < ownedPlacements.length; index += 1)
        if (ownedPlacements[index]!.ownerPrefabId === ownedPlacements[index - 1]!.ownerPrefabId
            && ownedPlacements[index]!.placementId === ownedPlacements[index - 1]!.placementId)
            throw new RangeError("nested prefab placement is duplicated");
    const indegree = new Uint16Array(templateRows.length), outgoing: number[][] = Array.from({ length: templateRows.length }, () => []);
    for (const placement of ownedPlacements) {
        const owner = templateIndex.get(placement.ownerPrefabId)!;
        const child = templateIndex.get(placement.childPrefabId)!;
        outgoing[owner]!.push(child);
        indegree[child] = indegree[child]! + 1;
    }
    const queue: number[] = [];
    for (let index = 0; index < indegree.length; index += 1)
        if (indegree[index] === 0)
            queue.push(index);
    let visited = 0;
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
        const owner = queue[cursor]!;
        visited += 1;
        for (const child of outgoing[owner]!) {
            indegree[child] = indegree[child]! - 1;
            if (indegree[child] === 0)
                queue.push(child);
        }
    }
    if (visited !== templateRows.length)
        throw new RangeError("nested prefab dependencies are cyclic");
    const byOwner = new Map<string, NestedPrefabPlacement[]>();
    for (const placement of ownedPlacements) {
        const list = byOwner.get(placement.ownerPrefabId) ?? [];
        list.push(placement);
        byOwner.set(placement.ownerPrefabId, list);
    }
    const records: RecordCandidate[] = [], stack: Array<{
        id: string;
        path: string;
        attach: string | null;
        depth: number;
    }> = [{ id: rootPrefabId, path: rootPrefabId, attach: null, depth: 0 }];
    while (stack.length > 0) {
        const occurrence = stack.pop()!, row = templateRows[templateIndex.get(occurrence.id)!]!;
        for (const local of row.snapshot) {
            const key = `${occurrence.path}/${local.localId}`;
            if (key.length > 4096 || records.length >= 100000)
                throw new RangeError("nested prefab expansion is excessive");
            records.push({ key, prefabId: occurrence.id, localId: local.localId,
                parentKey: local.parentLocalId === null ? occurrence.attach : `${occurrence.path}/${local.parentLocalId}`,
                componentMask: local.componentMask, translation: local.translation });
        }
        const children = byOwner.get(occurrence.id) ?? [];
        for (let index = children.length - 1; index >= 0; index -= 1) {
            const placement = children[index]!, depth = occurrence.depth + 1;
            if (depth > 64)
                throw new RangeError("nested prefab dependency depth is excessive");
            stack.push({ id: placement.childPrefabId, path: `${occurrence.path}/${placement.placementId}`,
                attach: `${occurrence.path}/${placement.parentLocalId}`, depth });
        }
    }
    records.sort((left, right) => left.key < right.key ? -1 : left.key > right.key ? 1 : 0);
    const count = records.length, keys = new Array<string>(count), prefabIds = new Array<string>(count), localIds = new Array<string>(count);
    const parentKeys = new Array<string | null>(count), parents = new Int32Array(count), masks = new Uint32Array(count);
    const translations = new Float32Array(count * 3), keyIndex = new Map<string, number>();
    for (let slot = 0; slot < count; slot += 1) {
        const record = records[slot]!;
        if (slot > 0 && record.key === records[slot - 1]!.key)
            throw new RangeError("nested prefab occurrence is duplicated");
        keys[slot] = record.key;
        prefabIds[slot] = record.prefabId;
        localIds[slot] = record.localId;
        parentKeys[slot] = record.parentKey;
        masks[slot] = record.componentMask;
        translations.set(record.translation, slot * 3);
        keyIndex.set(record.key, slot);
    }
    for (let slot = 0; slot < count; slot += 1) {
        const parentKey = parentKeys[slot];
        const parent = parentKey === null ? -1 : keyIndex.get(parentKey!);
        if (parent === undefined)
            throw new RangeError("nested prefab parent is unresolved");
        parents[slot] = parent;
    }
    const byteLength = parents.byteLength + masks.byteLength + translations.byteLength + keys.reduce((sum, key) => sum + key.length * 2, 0)
        + prefabIds.reduce((sum, id) => sum + id.length * 2, 0) + localIds.reduce((sum, id) => sum + id.length * 2, 0)
        + parentKeys.reduce((sum, key) => sum + (key?.length ?? 0) * 2, 0);
    const state: State = { templateCount: templateRows.length, placementCount: ownedPlacements.length, keys, prefabIds, localIds,
        parentKeys, parents, masks, translations, byteLength, closed: false };
    let facade: NestedPrefabPlan;
    facade = Object.freeze(Object.defineProperties({}, { templateCount: { enumerable: true, get: () => state.closed ? 0 : state.templateCount },
        placementCount: { enumerable: true, get: () => state.closed ? 0 : state.placementCount }, entityCount: { enumerable: true,
            get: () => state.closed ? 0 : state.keys.length }, byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as NestedPrefabPlan;
    states.set(facade, state);
    return facade;
}
/** AX-ENT-010 */
export function instantiateNestedPrefabPlan(plan: NestedPrefabPlan,
mappings: readonly NestedPrefabMapping[], sceneParentId: string | null, overrides: readonly NestedPrefabOverride[]): NestedPrefabInstantiation {
    const state = requirePlan(plan);
    if (!Array.isArray(mappings) || !Object.isFrozen(mappings) || mappings.length !== state.keys.length
        || sceneParentId !== null && !UUID.test(sceneParentId) || !Array.isArray(overrides) || !Object.isFrozen(overrides)
        || overrides.length > state.keys.length * 4)
        throw new RangeError("nested prefab instantiation inputs are invalid");
    const entityIds = new Array<string>(state.keys.length), seen = new Set<string>();
    for (let slot = 0; slot < mappings.length; slot += 1) {
        const mapping = mappings[slot]!;
        exactKeys(mapping, ["key", "entityId"], "nested prefab mapping");
        if (mapping.key !== state.keys[slot] || !UUID.test(mapping.entityId) || seen.has(mapping.entityId))
            throw new RangeError("nested prefab mapping is invalid");
        seen.add(mapping.entityId);
        entityIds[slot] = mapping.entityId;
    }
    const masks = state.masks.slice(), translations = state.translations.slice(), consumed: string[] = [];
    let prior = "";
    for (const override of overrides) {
        exactKeys(override, ["key", "field", "value"], "nested prefab override");
        const combined = `${override.key}:${override.field}`;
        if (override.key.length > 4096 || combined <= prior || !FIELDS.has(override.field) || !Number.isFinite(override.value))
            throw new RangeError("nested prefab override is invalid");
        prior = combined;
        let low = 0, high = state.keys.length - 1, slot = -1;
        while (low <= high) {
            const middle = low + high >>> 1, value = state.keys[middle]!;
            if (value === override.key) {
                slot = middle;
                break;
            }
            if (value < override.key)
                low = middle + 1;
            else
                high = middle - 1;
        }
        if (slot < 0)
            throw new RangeError("nested prefab override is stale");
        if (override.field === "componentMask") {
            if (!Number.isSafeInteger(override.value) || override.value < 0 || override.value > 0xffffff)
                throw new RangeError("nested prefab component override is invalid");
            masks[slot] = override.value;
        }
        else {
            if (override.value < -100000 || override.value > 100000)
                throw new RangeError("nested prefab translation override is invalid");
            const axis = override.field === "translation.x" ? 0 : override.field === "translation.y" ? 1 : 2;
            translations[slot * 3 + axis] = Math.fround(override.value === 0 ? 0 : override.value);
        }
        consumed.push(combined);
    }
    const descriptors = state.keys.map((_key, slot) => Object.freeze({ id: entityIds[slot]!, parentId: state.parents[slot]! < 0
            ? sceneParentId : entityIds[state.parents[slot]!]!, componentMask: masks[slot]!, translation: Object.freeze(Array
            .from(translations.slice(slot * 3, slot * 3 + 3))) }) as EntityDescriptor);
    return Object.freeze({ descriptors: Object.freeze(descriptors), consumedOverrides: Object.freeze(consumed) });
}
/** AX-ENT-011 */
export function readNestedPrefabPlanSnapshot(plan: NestedPrefabPlan): readonly NestedPrefabOccurrence[] {
    const state = requirePlan(plan);
    return Object.freeze(state.keys.map((key, slot) => Object.freeze({ key, prefabId: state.prefabIds[slot]!,
        localId: state.localIds[slot]!, parentKey: state.parentKeys[slot] }) as NestedPrefabOccurrence));
}
/** AX-ENT-012 */
export function destroyNestedPrefabPlan(plan: NestedPrefabPlan): void {
    const state = states.get(plan);
    if (state === undefined || !Object.isFrozen(plan))
        throw new TypeError("nested prefab plan is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.templateCount = 0;
    state.placementCount = 0;
    state.keys = [];
    state.prefabIds = [];
    state.localIds = [];
    state.parentKeys = [];
    state.parents = new Int32Array(0);
    state.masks = new Uint32Array(0);
    state.translations = new Float32Array(0);
    state.byteLength = 0;
}
