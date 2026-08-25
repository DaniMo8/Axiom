import { activateMultiSceneRuntime, type MultiSceneRuntimeActivationPorts } from "../app/multi-scene-runtime-activation.ts";
export interface SceneTransitionPlayOwner {
    readonly capabilities: readonly string[];
    readonly activeSceneId: string;
    readonly closed: boolean;
    readonly transition: (targetSceneId: string) => Promise<Readonly<{
        readonly priorSceneId: string;
        readonly activeSceneId: string;
    }>>;
}
interface State {
    active: string;
    scenes: Set<string>;
    closed: boolean;
}
const states = new WeakMap<SceneTransitionPlayOwner, State>(), uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
/** AX-PLY-013 */
export function createSceneTransitionPlayOwner<World, Renderer, Residency = unknown>(sceneIds:
readonly string[], activeSceneId: string, ports: MultiSceneRuntimeActivationPorts<World, Renderer, Residency>): SceneTransitionPlayOwner {
    if (!Object.isFrozen(sceneIds) || sceneIds.length < 2 || new Set(sceneIds).size !== sceneIds.length
        || sceneIds.some(id => !uuid.test(id)) || !sceneIds.includes(activeSceneId))
        throw new RangeError("Scene transition catalogue is invalid");
    const state: State = { active: activeSceneId, scenes: new Set(sceneIds), closed: false };
    let facade: SceneTransitionPlayOwner;
    const transition = async (targetSceneId: string) => {
        if (state.closed)
            throw new TypeError("Scene transition owner is closed");
        if (!state.scenes.has(targetSceneId) || targetSceneId === state.active)
            throw new RangeError("Scene transition target is invalid");
        const priorSceneId = state.active;
        await activateMultiSceneRuntime(targetSceneId, ports);
        state.active = targetSceneId;
        return Object.freeze({ priorSceneId, activeSceneId: state.active });
    };
    facade = Object.freeze(Object.defineProperties({}, { capabilities: { enumerable: true, value: Object.freeze(["flow.scene-transition"]) },
        activeSceneId: { enumerable: true, get: () => state.active }, closed: { enumerable: true, get: () => state.closed },
        transition: { enumerable: true, value: transition } })) as SceneTransitionPlayOwner;
    states.set(facade, state);
    return facade;
}
/** AX-PLY-014 */
export function destroySceneTransitionPlayOwner(owner: SceneTransitionPlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Scene transition owner is foreign");
    state.scenes.clear();
    state.closed = true;
}
