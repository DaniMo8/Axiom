import { compileHudDataBindings, destroyHudDataBindings, type HudDataBindings, type HudPresentation } from "../ui/hud-data-binding.ts";
import { compileHudLayout, destroyHudLayout, type HudLayout, type HudLayoutWidget } from "../ui/hud-layout.ts";
export interface HudBindingUi {
    readonly bindingCount: number;
    readonly closed: boolean;
}
export interface HudBindingDraft {
    readonly id: string;
    readonly ownerId: string;
    readonly definitionId: string;
    readonly widgetId: string;
    readonly presentation: HudPresentation;
    readonly minimum: number | null;
    readonly maximum: number | null;
}
export interface HudBindingDraftReceipt {
    readonly bindingCount: number;
    readonly widgetId: string;
    readonly presentation: HudPresentation;
}
interface State {
    inputs: readonly HTMLInputElement[];
    presentation: HTMLSelectElement;
    apply: HTMLButtonElement;
    layoutInputs: readonly HTMLInputElement[];
    layoutRole: HTMLSelectElement;
    layoutCanvas: HTMLElement;
    layoutApply: HTMLButtonElement;
    status: HTMLOutputElement;
    bindings: HudDataBindings | null;
    layout: HudLayout | null;
    click: () => void;
    layoutClick: () => void;
    closed: boolean;
}
const states = new WeakMap<HudBindingUi, State>();
/** AX-APP-357 */
export function applyHudLayoutDraft(ui: HudBindingUi, draft: HudLayoutWidget): Readonly<{
    readonly widgetCount: number;
    readonly widgetId: string;
    readonly focusOrder: number;
    readonly localizationKey: string;
}> {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || !Object.isFrozen(draft))
        throw new TypeError("HUD layout draft is invalid");
    const candidate = compileHudLayout(Object.freeze([draft])), prior = state.layout;
    state.layout = candidate;
    if (prior !== null)
        destroyHudLayout(prior);
    return Object.freeze({ widgetCount: candidate.widgetCount,
        widgetId: draft.id, focusOrder: draft.focusOrder, localizationKey: draft.localizationKey });
}
/** AX-APP-354 */
export function applyHudBindingDraft(ui: HudBindingUi, draft: HudBindingDraft): HudBindingDraftReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || !Object.isFrozen(draft))
        throw new TypeError("HUD binding draft is invalid");
    const candidate = compileHudDataBindings(Object.freeze([Object.freeze({ ...draft })]));
    const prior = state.bindings;
    state.bindings = candidate;
    if (prior !== null)
        destroyHudDataBindings(prior);
    return Object.freeze({ bindingCount: candidate.bindingCount, widgetId: draft.widgetId, presentation: draft.presentation });
}
/** AX-APP-243 */
export function initializeHudBindingUi(root: Document): HudBindingUi {
    const inputs = ["hud-binding-id", "hud-owner-id", "hud-definition-id", "hud-widget-id", "hud-minimum", "hud-maximum"]
        .map(id => root.getElementById(id)), presentation = root.getElementById("hud-presentation"),
        layoutInputs = ["hud-layout-anchor-x", "hud-layout-anchor-y", "hud-layout-width", "hud-layout-height", "hud-layout-focus",
        "hud-layout-locale-key", "hud-layout-label"].map(id => root.getElementById(id)),
        layoutApply = root.getElementById("hud-layout-apply"), layoutRole = root.getElementById("hud-layout-role"), layoutCanvas = root
        .getElementById("hud-layout-canvas"), apply = root.getElementById("hud-binding-apply"), status = root.getElementById("hud-binding-status");
    if (inputs.some(value => !(value instanceof HTMLInputElement)) || !(presentation instanceof HTMLSelectElement)
        || layoutInputs.some(value => !(value instanceof HTMLInputElement)) || !(layoutApply instanceof HTMLButtonElement)
        || !(layoutRole instanceof HTMLSelectElement) || !(layoutCanvas instanceof HTMLElement)
        || !(apply instanceof HTMLButtonElement) || !(status instanceof HTMLOutputElement))
        throw new TypeError("HUD binding UI ports are invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperties({}, { bindingCount: { enumerable: true,
            get: () => state.bindings?.bindingCount ?? 0 }, closed: { enumerable: true, get: () => state.closed } })) as HudBindingUi, click = () => {
        try {
            const [id, ownerId, definitionId, widgetId, minimum, maximum]
            = state.inputs, kind = state.presentation.value as HudPresentation, progress = kind === "progress", receipt = applyHudBindingDraft(owner,
            Object.freeze({ id: id!.value.trim(), ownerId: ownerId!.value.trim(), definitionId: definitionId!.value.trim(),
                widgetId: widgetId!.value.trim(), presentation: kind, minimum: progress ? minimum!.valueAsNumber : null,
                maximum: progress ? maximum!.valueAsNumber : null }));
            state.status.textContent = `HUD binding valid · ${receipt.presentation}`;
        }
        catch (error) {
            state.status.textContent = `HUD binding rejected: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }, layoutClick = () => {
        try {
            const [x, y, width, height, focus, locale, label]
            = state.layoutInputs, receipt = applyHudLayoutDraft(owner, Object.freeze({ id: state.inputs[3]!.value.trim(), anchorX: x!.valueAsNumber,
                anchorY: y!.valueAsNumber, width: width!.valueAsNumber, height: height!.valueAsNumber,
                focusOrder: focus!.valueAsNumber, localizationKey: locale!.value.trim(), localizedLabel: label!.value,
                role: state.layoutRole.value as "status" | "menu" | "inventory" | "prompt" }));
            const preview = document.createElement("button");
            preview.type = "button";
            preview.textContent = label!.value;
            preview.dataset["widgetRole"] = state.layoutRole.value;
            preview.setAttribute("aria-label", label!.value);
            preview.style.position = "absolute";
            preview.style.left = `${x!.valueAsNumber * 100}%`;
            preview.style.top = `${y!.valueAsNumber * 100}%`;
            preview.style.width = `${width!.valueAsNumber * 100}%`;
            preview.style.height = `${height!.valueAsNumber * 100}%`;
            state.layoutCanvas.replaceChildren(preview);
            state.status.textContent = `HUD layout valid · ${receipt.localizationKey} · focus ${receipt.focusOrder}`;
        }
        catch (error) {
            state.status.textContent = `HUD layout rejected: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    state = { inputs: inputs as HTMLInputElement[], presentation, apply, layoutInputs: layoutInputs as HTMLInputElement[],
        layoutRole, layoutCanvas, layoutApply,
        status, bindings: null, layout: null, click, layoutClick, closed: false };
    states.set(owner, state);
    apply.addEventListener("click", click);
    layoutApply.addEventListener("click", layoutClick);
    return owner;
}
/** AX-APP-244 */
export function destroyHudBindingUi(ui: HudBindingUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("HUD binding UI is foreign");
    if (!state.closed) {
        state.apply.removeEventListener("click", state.click);
        state.layoutApply.removeEventListener("click", state.layoutClick);
        if (state.bindings !== null)
            destroyHudDataBindings(state.bindings);
        if (state.layout !== null)
            destroyHudLayout(state.layout);
        state.bindings = null;
        state.layout = null;
        state.closed = true;
    }
}
