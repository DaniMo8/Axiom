import { instantiatePrefab,
type PrefabIdentityMapping, type PrefabInstantiation, type PrefabOverride, type PrefabOverrideField, type PrefabTemplate } from "./prefab-template.ts";
export interface PrefabAuthoringSession {
    readonly overrideCount: number;
    readonly closed: boolean;
}
export interface PrefabAuthoringSnapshot {
    readonly mappings: readonly PrefabIdentityMapping[];
    readonly sceneParentId: string | null;
    readonly overrides: readonly PrefabOverride[];
}
interface State {
    template: PrefabTemplate;
    mappings: readonly PrefabIdentityMapping[];
    sceneParentId: string | null;
    overrides: readonly PrefabOverride[];
    closed: boolean;
}
const states = new WeakMap<PrefabAuthoringSession, State>();
const localId = /^[0-9a-f]{32}$/u;
const fields = new Set<PrefabOverrideField>(["componentMask", "translation.x", "translation.y", "translation.z"]);
function requireSession(owner: PrefabAuthoringSession): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.template.closed || !Object.isFrozen(owner))
        throw new TypeError("Prefab authoring session is unavailable");
    return state;
}
function ownMappings(values: readonly PrefabIdentityMapping[]): readonly PrefabIdentityMapping[] {
    return Object.freeze(values.map(value => Object.freeze({ localId: value.localId, entityId: value.entityId })));
}
function ownOverrides(values: readonly PrefabOverride[]): readonly PrefabOverride[] {
    return Object.freeze(values.map(value => Object.freeze({ localId: value.localId, field: value.field, value: value.value })));
}
function key(value: Pick<PrefabOverride, "localId" | "field">): string { return `${value.localId}:${value.field}`; }
/** AX-ENT-017 */
export function createPrefabAuthoringSession(template:
PrefabTemplate, mappings: readonly PrefabIdentityMapping[], sceneParentId: string | null): PrefabAuthoringSession {
    if (template.closed || !Object.isFrozen(template) || !Array.isArray(mappings) || !Object.isFrozen(mappings))
        throw new TypeError("Prefab authoring input is invalid");
    const ownedMappings = ownMappings(mappings);
    instantiatePrefab(template, ownedMappings, sceneParentId, Object.freeze([]));
    const state: State = { template, mappings: ownedMappings, sceneParentId, overrides: Object.freeze([]), closed: false };
    const owner = Object.freeze(Object.defineProperties({}, {
        overrideCount: { enumerable: true, get: () => state.closed ? 0 : state.overrides.length },
        closed: { enumerable: true, get: () => state.closed }
    })) as PrefabAuthoringSession;
    states.set(owner, state);
    return owner;
}
/** AX-ENT-018 */
export function commitPrefabAuthoringOverride(owner: PrefabAuthoringSession, override: PrefabOverride): PrefabAuthoringSnapshot {
    const state = requireSession(owner);
    if (typeof override !== "object" || override === null || !Object.isFrozen(override)
        || !localId.test(override.localId) || !fields.has(override.field) || !Number.isFinite(override.value))
        throw new RangeError("Prefab authoring override is invalid");
    const candidate = [...state.overrides.filter(value => key(value) !== key(override)), Object.freeze({ ...override })]
        .sort((left, right) => key(left).localeCompare(key(right)));
    const frozen = ownOverrides(Object.freeze(candidate));
    instantiatePrefab(state.template, state.mappings, state.sceneParentId, frozen);
    state.overrides = frozen;
    return copyPrefabAuthoringSnapshot(owner);
}
/** AX-ENT-019 */
export function revertPrefabAuthoringOverride(owner: PrefabAuthoringSession, targetLocalId: string, field: PrefabOverrideField): PrefabAuthoringSnapshot {
    const state = requireSession(owner), target = `${targetLocalId}:${field}`;
    if (!localId.test(targetLocalId) || !fields.has(field) || !state.overrides.some(value => key(value) === target))
        throw new RangeError("Prefab authoring override is missing");
    const candidate = ownOverrides(Object.freeze(state.overrides.filter(value => key(value) !== target)));
    instantiatePrefab(state.template, state.mappings, state.sceneParentId, candidate);
    state.overrides = candidate;
    return copyPrefabAuthoringSnapshot(owner);
}
/** AX-ENT-020 */
export function instantiateAuthoredPrefab(owner: PrefabAuthoringSession): PrefabInstantiation {
    const state = requireSession(owner);
    return instantiatePrefab(state.template, state.mappings, state.sceneParentId, state.overrides);
}
/** AX-ENT-021 */
export function copyPrefabAuthoringSnapshot(owner: PrefabAuthoringSession): PrefabAuthoringSnapshot {
    const state = requireSession(owner);
    return Object.freeze({ mappings: ownMappings(state.mappings), sceneParentId: state.sceneParentId,
        overrides: ownOverrides(state.overrides) });
}
/** AX-ENT-022 */
export function destroyPrefabAuthoringSession(owner: PrefabAuthoringSession): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Prefab authoring session is foreign");
    if (state.closed)
        return;
    state.mappings = Object.freeze([]);
    state.overrides = Object.freeze([]);
    state.sceneParentId = null;
    state.closed = true;
}
