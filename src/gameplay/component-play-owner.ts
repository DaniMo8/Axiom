import { createPlayControllerOwner,
destroyPlayControllerOwner, stepPlayControllerOwner, type PlayControllerOwner, type PlayControllerSnapshot } from "../editor/play-controller-owner.ts";
import { createSemanticInputResolver, destroySemanticInputResolver, type SemanticInputResolver } from "../input/semantic-input-resolver.ts";
import { createPhysicsCharacterController, destroyPhysicsCharacterController, type PhysicsCharacterController } from "../physics/character-controller.ts";
import type { SceneComponentRecord } from "../world/component-schema-registry.ts";
export interface ComponentPlayOwner {
    readonly capabilities: readonly string[];
    readonly closed: boolean;
    readonly step: (tick: number, deltaSeconds: number) => PlayControllerSnapshot;
}
interface State {
    play: PlayControllerOwner | null;
    resolver: SemanticInputResolver | null;
    controller: PhysicsCharacterController | null;
    capabilities: readonly string[];
    closed: boolean;
}
const states = new WeakMap<ComponentPlayOwner, State>(), ids = ["10000000000000000000000000000001",
    "10000000000000000000000000000002", "10000000000000000000000000000003", "10000000000000000000000000000004"] as const;
/** AX-PLY-005 */
export function createComponentPlayOwner(components: readonly SceneComponentRecord[]): ComponentPlayOwner {
    if (!Object.isFrozen(components) || components.some(component => !Object.isFrozen(component)))
        throw new TypeError("Component Play source is invalid");
    const byKind = new Map(components.map(component => [component.kind, component]));
    for (const required of ["input.semantic-controller", "physics.character-controller"])
        if (!byKind.has(required))
            throw new RangeError(`Component Play dependency is missing: ${required}`);
    const physics = byKind.get("physics.character-controller")!.payload as Record<string, unknown>, resolver = createSemanticInputResolver(Object.freeze([
        Object.freeze({ id: ids[0], kind: "vec2" as const }), Object.freeze({ id: ids[1], kind: "vec2" as const }),
        Object.freeze({ id: ids[2], kind: "boolean" as const }), Object.freeze({ id: ids[3], kind: "boolean" as const })
    ]), Object.freeze([
        Object.freeze({ actionId: ids[0], component: 0, physical: "move-x", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[0], component: 1, physical: "move-z", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[1], component: 0, physical: "look-x", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[1], component: 1, physical: "look-y", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[2], component: 0, physical: "jump", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[3], component: 0, physical: "interact", scale: 1, contextRank: 0 })
    ]));
    let controller: PhysicsCharacterController | null = null, play: PlayControllerOwner | null = null;
    try {
        const radius = Number(physics["radius"]), height = Number(physics["height"]), moveSpeed = Number(physics["moveSpeed"]);
        controller = createPhysicsCharacterController(0, height / 2 + radius, 0, radius, height / 2 - radius, .02, .7, .3, .2, 4);
        play = createPlayControllerOwner(resolver, controller, Object.freeze({ moveOffset: 0, lookOffset: 2, jumpOffset: 4,
            interactOffset: 5, moveSpeed, lookSensitivity: 2 }), 0, 0, 10, 5, 1.4);
    }
    catch (error) {
        destroySemanticInputResolver(resolver);
        if (controller !== null)
            destroyPhysicsCharacterController(controller);
        throw error;
    }
    const capabilities = Object.freeze([...(byKind.has("camera.first-person") ? ["camera.first-person"] : []),
        "input.player", "physics.character"]),
        state: State = { play, resolver, controller, capabilities, closed: false }, step = (tick: number, deltaSeconds: number) => {
        if (state.closed)
            throw new TypeError("Component Play owner is closed");
        return stepPlayControllerOwner(state.play!, tick, deltaSeconds, new Float64Array(0), 0, false);
    }, owner = Object.freeze(Object.defineProperties({}, {
        capabilities: { enumerable: true, get: () => state.closed ? Object.freeze([]) : state.capabilities },
        closed: { enumerable: true, get: () => state.closed }, step: { enumerable: true, value: step }
    })) as ComponentPlayOwner;
    states.set(owner, state);
    return owner;
}
/** AX-PLY-006 */
export function destroyComponentPlayOwner(owner: ComponentPlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Component Play owner is foreign");
    if (state.closed)
        return;
    destroyPlayControllerOwner(state.play!);
    destroySemanticInputResolver(state.resolver!);
    destroyPhysicsCharacterController(state.controller!);
    state.play = null;
    state.resolver = null;
    state.controller = null;
    state.closed = true;
}
