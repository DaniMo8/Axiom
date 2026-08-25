import { createWorldEntity, readWorldSceneSessionDocument, type WorldSceneSession } from "../world/world-scene-session.ts";
import { composeViewportSpatialDraft, type ViewportPoint } from "../world/viewport-spatial-draft.ts";
import { setViewportWorldPointPublisher, type ViewportSelectionBinding } from "./viewport-selection.ts";
export interface ViewportSpatialAuthoringUi {
    readonly pointCount: number;
    readonly closed: boolean;
}
interface State {
    mode: "volume" | "path";
    points: ViewportPoint[];
    binding: ViewportSelectionBinding;
    session: WorldSceneSession;
    eventReference: HTMLInputElement;
    status: HTMLOutputElement;
    buttons: readonly HTMLButtonElement[];
    listeners: readonly EventListener[];
    idFactory: () => string;
    closed: boolean;
}
const states = new WeakMap<ViewportSpatialAuthoringUi, State>();
/** AX-APP-260 */
export function initializeViewportSpatialAuthoringUi(root:
Document, binding: ViewportSelectionBinding, session: WorldSceneSession, idFactory: () => string): ViewportSpatialAuthoringUi {
    const volume = root.querySelector<HTMLButtonElement>("#viewport-capture-volume"),
    path = root.querySelector<HTMLButtonElement>("#viewport-capture-path"), finish = root.querySelector<HTMLButtonElement>("#viewport-capture-finish"),
    cancel = root.querySelector<HTMLButtonElement>("#viewport-capture-cancel"), eventReference
    = root.querySelector<HTMLInputElement>("#event-condition-key"), status = root.querySelector<HTMLOutputElement>("#viewport-capture-status");
    if (volume === null || path === null || finish === null || cancel === null || eventReference === null || status === null
        || binding.closed || session.closed || !Object.isFrozen(idFactory))
        throw new TypeError("Viewport spatial UI inputs are invalid");
    let state: State;
    const publish = Object.freeze((x: number, y: number, z: number) => {
        if (state.mode === "volume" && state.points.length >= 2)
            return;
        state.points.push(Object.freeze([x, y, z]));
        state.status.textContent = `${state.mode} capture · ${state.points.length} point${state.points.length === 1 ? "" : "s"}`;
    }), beginVolume = () => {
        state.mode = "volume";
        state.points = [];
        state.status.textContent = "Volume capture · click two corners";
    }, beginPath = () => {
        state.mode = "path";
        state.points = [];
        state.status.textContent = "Path capture · click two or more points";
    }, abort = () => { state.points = []; state.status.textContent = "Viewport capture cancelled"; }, commit = () => {
        try {
            const draft = composeViewportSpatialDraft(state.mode, Object.freeze([...state.points])), id = state.idFactory(), documentValue
            = readWorldSceneSessionDocument(state.session), componentKind = draft.kind === "volume" ? "trigger.volume" : "navigation.path";
            const entityName = draft.kind === "volume" ? "Trigger Volume" : "Navigation Path";
            createWorldEntity(state.session, state.session.revision, Object.freeze({ id, name: entityName,
                parentId: null, siblingOrder: documentValue.entities.filter(entity => entity.parentId === null).length,
                enabled: true, visible: true, locked: false, components: Object.freeze([Object.freeze({ kind: componentKind, version: 1,
                        payload: Object.freeze({ points: JSON.stringify(draft.points), minimum: JSON.stringify(draft.minimum),
                            maximum: JSON.stringify(draft.maximum) }) })]) }));
            state.eventReference.value = id.replaceAll("-", "");
            state.points = [];
            state.status.textContent = `${componentKind} committed · Event reference selected`;
        }
        catch (error) {
            state.status.textContent = `Capture rejected: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    const buttons = [volume, path, finish, cancel] as const, listeners = [beginVolume, beginPath, commit, abort] as const;
    state = { mode: "volume", points: [], binding, session, eventReference, status, buttons, listeners, idFactory, closed: false };
    buttons.forEach((button, index) => button.addEventListener("click", listeners[index]!));
    setViewportWorldPointPublisher(binding, publish);
    const owner = Object.freeze(Object.defineProperties({}, { pointCount: { enumerable: true, get: () => state.points.length },
        closed: { enumerable: true, get: () => state.closed } })) as ViewportSpatialAuthoringUi;
    states.set(owner, state);
    return owner;
}
/** AX-APP-261 */
export function destroyViewportSpatialAuthoringUi(owner: ViewportSpatialAuthoringUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Viewport spatial UI is foreign");
    if (state.closed)
        return;
    state.buttons.forEach((button, index) => button.removeEventListener("click", state.listeners[index]!));
    setViewportWorldPointPublisher(state.binding, null);
    state.points = [];
    state.closed = true;
}
