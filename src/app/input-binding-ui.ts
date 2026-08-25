import { addSemanticInputAlternative,
captureSemanticUiPhysical, readSemanticInputBindings, setSemanticInputBinding, type SemanticInputUi } from "./semantic-input-ui.ts";
export interface InputBindingUi {
    readonly closed: boolean;
}
interface State {
    semantic: SemanticInputUi;
    index: HTMLSelectElement;
    physical: HTMLInputElement;
    scale: HTMLInputElement;
    context: HTMLInputElement;
    apply: HTMLButtonElement;
    alternative: HTMLButtonElement;
    touch: HTMLButtonElement;
    status: HTMLOutputElement;
    stick: HTMLElement;
    knob: HTMLElement;
    browser: HTMLElement;
    click: () => void;
    add: () => void;
    touchDown: () => void;
    touchUp: () => void;
    stickMove: (event: PointerEvent) => void;
    browserClick: (event: Event) => void;
    render: () => void;
    closed: boolean;
}
const states = new WeakMap<InputBindingUi, State>();
/** AX-APP-241 */
export function initializeInputBindingUi(root: Document, semantic: SemanticInputUi): InputBindingUi {
    const index = root.getElementById("input-binding-index"), physical = root.getElementById("input-binding-physical"),
    scale = root.getElementById("input-binding-scale"), context = root.getElementById("input-binding-context"),
    apply = root.getElementById("input-binding-apply"), alternative = root.getElementById("input-binding-alternative"), touch
    = root.getElementById("input-touch-action"), stick = root.getElementById("input-touch-stick"), knob = root.getElementById("input-touch-stick-knob"),
    browser = root.getElementById("input-conflict-browser"), status = root.getElementById("input-binding-status");
    if (semantic.closed || !(index instanceof HTMLSelectElement) || !(physical instanceof HTMLInputElement)
        || !(scale instanceof HTMLInputElement) || !(context instanceof HTMLInputElement) || !(apply instanceof HTMLButtonElement)
        || !(alternative instanceof HTMLButtonElement) || !(touch instanceof HTMLButtonElement)
        || !(stick instanceof HTMLElement) || !(knob instanceof HTMLElement) || !(browser instanceof HTMLElement)
        || !(status instanceof HTMLOutputElement))
        throw new TypeError("input binding UI ports are invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as InputBindingUi, render = () => {
        const bindings = readSemanticInputBindings(state.semantic), counts = new Map<string, number>();
        for (const binding of bindings)
            counts.set(binding.physical, (counts.get(binding.physical) ?? 0) + 1);
        for (let bindingIndex = state.index.options.length; bindingIndex < bindings.length; bindingIndex += 1) {
            const option = document.createElement("option");
            option.value = String(bindingIndex);
            option.textContent = `Alternative ${bindingIndex}`;
            state.index.append(option);
        }
        state.browser.replaceChildren(...bindings.map((binding, bindingIndex) => {
            const row = document.createElement("button");
            row.type = "button";
            row.dataset["bindingIndex"] = String(bindingIndex);
            row.setAttribute("role", "row");
            const conflict = (counts.get(binding.physical) ?? 0) > 1;
            row.dataset["conflict"] = String(conflict);
            row.textContent = `${bindingIndex} · ${binding.physical} · component ${binding.component} · scale ${binding.scale}`
                + ` · context ${binding.contextRank}${conflict ? " · shared" : ""}`;
            return row;
        }));
    }, click = () => {
        try {
            setSemanticInputBinding(state
                .semantic, Number(state.index.value), state.physical.value.trim(), state.scale.valueAsNumber, state.context.valueAsNumber);
            state.status.textContent = `Binding ${state.index.value} updated.`;
            state.render();
        }
        catch (error) {
            state.status.textContent = `Binding rejected: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }, add = () => {
        try {
            addSemanticInputAlternative(state.semantic, Number(state.index.value), state.physical.value.trim(), state.scale.valueAsNumber, state.context.valueAsNumber);
            state.status.textContent = "Accessible alternative added.";
            state.render();
        }
        catch (error) {
            state.status.textContent = `Alternative rejected: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }, touchDown = () => {
        if (!captureSemanticUiPhysical(state.semantic, "Touch:Primary", 1))
            state.status.textContent = "Bind an action to Touch:Primary before using the touch control.";
    }, touchUp = () => {
        captureSemanticUiPhysical(state.semantic, "Touch:Primary", 0);
        captureSemanticUiPhysical(state.semantic, "Touch:Move:X", 0);
        captureSemanticUiPhysical(state.semantic, "Touch:Move:Y", 0);
        state.knob.style.transform = "translate(0px, 0px)";
    }, stickMove = (event: PointerEvent) => {
        if (event.type === "pointerdown")
            state.stick.setPointerCapture(event.pointerId);
        if (event.type !== "pointerdown" && !state.stick.hasPointerCapture(event.pointerId))
            return;
        const bounds = state
            .stick.getBoundingClientRect(), radius = Math.max(1, Math.min(bounds.width, bounds.height) / 2), x = Math.max(-1, Math.min(1, (event.clientX
            - (bounds.left + bounds.width / 2)) / radius)), y = Math.max(-1, Math.min(1, (event.clientY - (bounds.top + bounds.height / 2)) / radius));
        captureSemanticUiPhysical(state.semantic, "Touch:Move:X", x);
        captureSemanticUiPhysical(state.semantic, "Touch:Move:Y", y);
        state.knob.style.transform = `translate(${x * radius * .6}px, ${y * radius * .6}px)`;
    }, browserClick = (event: Event) => {
        const target = event.target;
        if (!(target instanceof Element))
            return;
        const bindingIndex = target.closest<HTMLElement>("[data-binding-index]")?.dataset["bindingIndex"];
        if (bindingIndex === undefined)
            return;
        const binding = readSemanticInputBindings(state.semantic)[Number(bindingIndex)];
        if (binding === undefined)
            return;
        state.index.value = bindingIndex;
        state.physical.value = binding.physical;
        state.scale.value = String(binding.scale);
        state.context.value = String(binding.contextRank);
        state.status.textContent = `Binding ${bindingIndex} selected for conflict resolution.`;
    };
    state = { semantic, index, physical, scale, context, apply, alternative, touch, stick, knob, browser, status, click, add, touchDown,
        touchUp, stickMove, browserClick, render, closed: false };
    states.set(owner, state);
    apply.addEventListener("click", click);
    alternative.addEventListener("click", add);
    touch.addEventListener("pointerdown", touchDown);
    for (const type of ["pointerup", "pointercancel", "pointerleave"])
        touch.addEventListener(type, touchUp);
    stick.addEventListener("pointerdown", stickMove);
    stick.addEventListener("pointermove", stickMove);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
        stick.addEventListener(type, touchUp);
    browser.addEventListener("click", browserClick);
    render();
    return owner;
}
/** AX-APP-242 */
export function destroyInputBindingUi(ui: InputBindingUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("input binding UI is foreign");
    if (!state.closed) {
        state.apply.removeEventListener("click", state.click);
        state.alternative.removeEventListener("click", state.add);
        state.touch.removeEventListener("pointerdown", state.touchDown);
        for (const type of ["pointerup", "pointercancel", "pointerleave"])
            state.touch.removeEventListener(type, state.touchUp);
        state.stick.removeEventListener("pointerdown", state.stickMove);
        state.stick.removeEventListener("pointermove", state.stickMove);
        for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
            state.stick.removeEventListener(type, state.touchUp);
        state.browser.removeEventListener("click", state.browserClick);
        state.closed = true;
    }
}
