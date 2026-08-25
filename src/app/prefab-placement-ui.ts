import { composeWorldPrefabPlacementArray } from "../world/prefab-placement.ts";
import { commitWorldPrefabPositionOverride, createWorldEntities, readWorldSceneSessionDocument, type WorldSceneSession } from "../world/world-scene-session.ts";
export interface PrefabPlacementUi {
    readonly closed: boolean;
}
export interface PrefabPlacementDraft {
    readonly assetId: string;
    readonly name: string;
    readonly count: number;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly stepX: number;
    readonly stepY: number;
    readonly stepZ: number;
}
export interface PrefabPlacementReceipt {
    readonly firstEntityId: string;
    readonly entityIds: readonly string[];
    readonly entityCount: number;
    readonly revision: number;
}
export interface PrefabPlacementOverrideReceipt {
    readonly operation: "apply" | "revert";
    readonly entityId: string;
    readonly axis: "x" | "y" | "z";
    readonly value: number | null;
    readonly revision: number;
}
interface State {
    session: WorldSceneSession;
    inputs: readonly HTMLInputElement[];
    button: HTMLButtonElement;
    status: HTMLOutputElement;
    axis: HTMLSelectElement;
    overrideValue: HTMLInputElement;
    apply: HTMLButtonElement;
    revert: HTMLButtonElement;
    entityId: string | null;
    id: () => string;
    click: () => void;
    applyClick: () => void;
    revertClick: () => void;
    closed: boolean;
}
const states = new WeakMap<PrefabPlacementUi, State>();
/** AX-APP-234 */
export function initializePrefabPlacementUi(root: Document, session: WorldSceneSession, id: () => string): PrefabPlacementUi {
    const inputs = ["prefab-asset-id", "prefab-name", "prefab-x", "prefab-y", "prefab-z", "prefab-count",
        "prefab-step-x", "prefab-step-y", "prefab-step-z"]
        .map(key => root.getElementById(key)), button = root.getElementById("prefab-place"), status = root.getElementById("prefab-placement-status"),
        axis = root.getElementById("prefab-override-axis"), overrideValue = root.getElementById("prefab-override-value"),
        apply = root.getElementById("prefab-override-apply"), revert = root.getElementById("prefab-override-revert");
    if (session.closed || !Object.isFrozen(id) || inputs.some(value => !(value instanceof HTMLInputElement))
        || !(button instanceof HTMLButtonElement) || !(status instanceof HTMLOutputElement) || !(axis instanceof HTMLSelectElement)
        || !(overrideValue instanceof HTMLInputElement) || !(apply instanceof HTMLButtonElement)
        || !(revert instanceof HTMLButtonElement))
        throw new TypeError("prefab placement UI ports are invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as PrefabPlacementUi, click = () => {
        try {
            const [asset, name, x, y, z, count, stepX,
            stepY, stepZ] = state.inputs, receipt = requestPrefabPlacement(owner, Object.freeze({ assetId: asset!.value.trim(), name: name!.value,
                count: count!.valueAsNumber, x: x!.valueAsNumber, y: y!.valueAsNumber, z: z!.valueAsNumber,
                stepX: stepX!.valueAsNumber, stepY: stepY!.valueAsNumber, stepZ: stepZ!.valueAsNumber }));
            state.status.textContent = `Placed ${receipt.entityCount.toLocaleString()} prefab instance${receipt.entityCount === 1 ? "" : "s"}`;
        }
        catch (error) {
            state.status.textContent = `Placement failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }, applyClick = () => {
        try {
            applyPrefabPlacementPositionOverride(owner, axis.value as "x" | "y" | "z", overrideValue.valueAsNumber);
        }
        catch (error) {
            status.textContent = `Override failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }, revertClick = () => {
        try {
            revertPrefabPlacementPositionOverride(owner, axis.value as "x" | "y" | "z");
        }
        catch (error) {
            status.textContent = `Revert failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    state = { session, inputs: inputs as HTMLInputElement[], button, status, axis, overrideValue, apply, revert,
        entityId: null, id, click, applyClick, revertClick, closed: false };
    states.set(owner, state);
    button.addEventListener("click", click);
    apply.addEventListener("click", applyClick);
    revert.addEventListener("click", revertClick);
    return owner;
}
/** AX-APP-412 */
export function requestPrefabPlacement(ui: PrefabPlacementUi, draft: PrefabPlacementDraft): PrefabPlacementReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || !Object.isFrozen(draft)
        || !Number.isInteger(draft.count) || draft.count < 1 || draft.count > 4096)
        throw new RangeError("Prefab placement request is invalid");
    const document = readWorldSceneSessionDocument(state.session), siblingOrder = document.entities
        .filter(entity => entity.parentId
        === null).length, ids = Object.freeze(Array.from({ length: draft.count }, () => state.id())), entities = composeWorldPrefabPlacementArray(ids,
        draft.assetId, draft.name, siblingOrder, draft.x, draft.y, draft.z, draft.stepX, draft.stepY, draft.stepZ);
    createWorldEntities(state.session, state.session.revision, entities);
    state.entityId = entities[0]!.id;
    return Object.freeze({ firstEntityId: entities[0]!.id, entityIds: Object.freeze(entities.map(entity => entity.id)),
        entityCount: entities.length, revision: state.session.revision });
}
/** AX-APP-235 */
export function destroyPrefabPlacementUi(ui: PrefabPlacementUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("prefab placement UI is foreign");
    if (!state.closed) {
        state.button.removeEventListener("click", state.click);
        state.apply.removeEventListener("click", state.applyClick);
        state.revert.removeEventListener("click", state.revertClick);
        state.entityId = null;
        state.closed = true;
    }
}
/** AX-APP-239 */
export function setPrefabPlacementSelection(ui: PrefabPlacementUi, assetId: string, displayName: string): void {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || typeof assetId !== "string" || typeof displayName !== "string"
        || displayName.length < 1 || displayName.length > 128)
        throw new TypeError("prefab placement selection is invalid");
    state.inputs[0]!.value = assetId;
    state.inputs[1]!.value = displayName;
}
/** AX-APP-331 */
export function applyPrefabPlacementPositionOverride(ui: PrefabPlacementUi, axis: "x" | "y" | "z", value: number): PrefabPlacementOverrideReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || state.entityId === null)
        throw new TypeError("Prefab placement override is unavailable");
    commitWorldPrefabPositionOverride(state.session, state.session.revision, state.entityId, axis, value);
    state.status.textContent = `${axis.toUpperCase()} position override applied`;
    return Object.freeze({ operation: "apply", entityId: state.entityId, axis, value, revision: state.session.revision });
}
/** AX-APP-332 */
export function revertPrefabPlacementPositionOverride(ui: PrefabPlacementUi, axis: "x" | "y" | "z"): PrefabPlacementOverrideReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || state.entityId === null)
        throw new TypeError("Prefab placement override is unavailable");
    commitWorldPrefabPositionOverride(state.session, state.session.revision, state.entityId, axis, null);
    state.status.textContent = `${axis.toUpperCase()} position override reverted`;
    return Object.freeze({ operation: "revert", entityId: state.entityId, axis, value: null, revision: state.session.revision });
}
