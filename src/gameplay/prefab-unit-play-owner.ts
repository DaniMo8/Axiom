import { createPrefabTemplate, destroyPrefabTemplate, instantiatePrefab, type PrefabTemplate } from "../entity/prefab-template.ts";
export interface PrefabUnitPlayOwner {
    readonly capabilities: readonly string[];
    readonly closed: boolean;
    readonly instantiate: (entityId: string) => Readonly<{
        readonly entityCount: number;
        readonly entityId: string;
    }>;
}
interface State {
    template: PrefabTemplate | null;
    closed: boolean;
}
const states = new WeakMap<PrefabUnitPlayOwner, State>();
/** AX-PLY-022 */
export function createPrefabUnitPlayOwner(componentTypes: readonly string[]): PrefabUnitPlayOwner {
    if (!Object.isFrozen(componentTypes) || !componentTypes.includes("prefab.instance"))
        throw new RangeError("Prefab unit dependency is missing");
    const localId = "84000000000000000000000000000001", template = createPrefabTemplate("84000000000000000000000000000002", Object.freeze([Object.freeze({
            localId, parentLocalId: null, componentMask: 1, translation: Object.freeze([0, 0, 0] as const)
        })])), state: State = { template, closed: false };
    const instantiate = (entityId: string) => {
        if (state.closed)
            throw new TypeError("Prefab unit owner is closed");
        const result = instantiatePrefab(state.template!, Object.freeze([Object.freeze({ localId, entityId })]), null, Object.freeze([]));
        return Object.freeze({ entityCount: result.descriptors.length, entityId: result.descriptors[0]!.id });
    };
    const owner = Object.freeze(Object.defineProperties({}, { capabilities: { enumerable: true, value: Object.freeze(["prefab.units"]) },
        closed: { enumerable: true, get: () => state.closed }, instantiate: { enumerable: true, value: instantiate } })) as PrefabUnitPlayOwner;
    states.set(owner, state);
    return owner;
}
/** AX-PLY-023 */
export function destroyPrefabUnitPlayOwner(owner: PrefabUnitPlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Prefab unit owner is foreign");
    if (state.closed)
        return;
    destroyPrefabTemplate(state.template!);
    state.template = null;
    state.closed = true;
}
