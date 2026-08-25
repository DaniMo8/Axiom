import { compileEntityWorld, destroyEntityWorld, type EntityDescriptor, type EntityWorld } from "../entity/entity-world.ts";
import type { WorldSceneDocument } from "./world-scene-document.ts";
export interface WorldRuntimeProblem {
    readonly severity: "warning";
    readonly entityId: string;
    readonly componentKind: string;
    readonly message: string;
}
export interface WorldRuntimeProjection {
    readonly sceneId: string;
    readonly sourceRevision: number;
    readonly world: EntityWorld | null;
    readonly componentKinds: readonly string[];
    readonly problems: readonly WorldRuntimeProblem[];
    readonly closed: boolean;
}
interface State {
    world: EntityWorld | null;
    kinds: string[];
    problems: WorldRuntimeProblem[];
    closed: boolean;
}
const states = new WeakMap<WorldRuntimeProjection, State>();
/** AX-WLD-025 */
export function compileWorldRuntimeProjection(documentValue: WorldSceneDocument): WorldRuntimeProjection {
    if (!Object.isFrozen(documentValue))
        throw new TypeError("World runtime source is invalid");
    const enabled = documentValue.entities.filter(entity => entity.enabled), enabledIds = new Set(enabled.map(entity => entity.id));
    const kinds = [...new Set(enabled.flatMap(entity => entity.components.filter(component => component.known).map(component => component.kind)))].sort();
    if (kinds.length > 24)
        throw new RangeError("World runtime component mask capacity is exceeded");
    const kindBits = new Map(kinds.map((kind, index) => [kind, 1 << index])), problems: WorldRuntimeProblem[] = [];
    const descriptors: EntityDescriptor[] = enabled.map(entity => {
        let componentMask = 0;
        for (const component of entity.components) {
            if (!component.known) {
                problems.push(Object.freeze({ severity: "warning", entityId: entity.id, componentKind: component.kind,
                    message: "Component implementation is unavailable; preserved for authoring." }));
                continue;
            }
            componentMask |= kindBits.get(component.kind)!;
        }
        const transform = entity.components.find(component => component.kind === "world.transform")!.payload as Record<string, unknown>;
        const translation = Object.freeze([Number(transform["positionX"]), Number(transform["positionY"]), Number(transform["positionZ"])] as const);
        return Object.freeze({ id: entity.id, parentId: entity.parentId !== null && enabledIds.has(entity.parentId) ? entity.parentId : null,
            componentMask, translation });
    });
    problems.sort((left, right) => `${left.entityId}\0${left.componentKind}`.localeCompare(`${right.entityId}\0${right.componentKind}`));
    const world = descriptors
        .length === 0 ? null : compileEntityWorld(Object.freeze(descriptors), descriptors.length), state: State = { world, kinds, problems, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, {
        sceneId: { enumerable: true, value: documentValue.sceneId }, sourceRevision: { enumerable: true, value: documentValue.revision },
        world: { enumerable: true, get: () => state.closed ? null : state.world }, componentKinds: { enumerable: true,
            get: () => state.closed ? Object.freeze([]) : Object.freeze([...state.kinds]) }, problems: { enumerable: true,
            get: () => state.closed ? Object.freeze([]) : Object.freeze([...state.problems]) }, closed: { enumerable: true, get: () => state.closed }
    })) as WorldRuntimeProjection;
    states.set(facade, state);
    return facade;
}
/** AX-WLD-026 */
export function destroyWorldRuntimeProjection(projection: WorldRuntimeProjection): void {
    const state = states.get(projection);
    if (state === undefined || !Object.isFrozen(projection))
        throw new TypeError("World runtime projection is foreign");
    if (state.closed)
        return;
    if (state.world !== null)
        destroyEntityWorld(state.world);
    state.world = null;
    state.kinds = [];
    state.problems = [];
    state.closed = true;
}
/** AX-WLD-043 */
export function replaceWorldRuntimeProjection(current: WorldRuntimeProjection, documentValue: WorldSceneDocument): WorldRuntimeProjection {
    const state = states.get(current);
    if (state === undefined || state.closed || !Object.isFrozen(current))
        throw new TypeError("World runtime projection replacement owner is invalid");
    const candidate = compileWorldRuntimeProjection(documentValue);
    destroyWorldRuntimeProjection(current);
    return candidate;
}
