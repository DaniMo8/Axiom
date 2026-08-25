import { captureSemanticPhysical, createSemanticInputResolver, destroySemanticInputResolver,
releaseAllSemanticPhysical, remapSemanticBinding, writeSemanticInputSnapshot, type SemanticInputResolver } from "../input/semantic-input-resolver.ts";
import type { SemanticActionDefinition, SemanticBindingDefinition } from "../input/semantic-input-resolver.ts";
import { appendSemanticInputTrace, createSemanticInputTrace, destroySemanticInputTrace, type SemanticInputTrace } from "../input/semantic-input-trace.ts";
import { createPlayControllerOwner, destroyPlayControllerOwner } from "../editor/play-controller-owner.ts";
import { createPhysicsCharacterController, destroyPhysicsCharacterController } from "../physics/character-controller.ts";
import type { PlayControllerFactory } from "./controller-play-lifecycle.ts";
export interface SemanticInputUi {
    readonly closed: boolean;
}
interface State {
    remapInput: HTMLInputElement;
    remapButton: HTMLButtonElement;
    status: HTMLOutputElement;
    resolver: SemanticInputResolver;
    actions: readonly SemanticActionDefinition[];
    bindings: readonly SemanticBindingDefinition[];
    values: Float32Array | null;
    pressed: Uint8Array | null;
    released: Uint8Array | null;
    tick: number;
    signature: string;
    timer: number;
    keyDown: (event: KeyboardEvent) => void;
    keyUp: (event: KeyboardEvent) => void;
    pointerMove: (event: PointerEvent) => void;
    release: () => void;
    remap: () => void;
    trace: SemanticInputTrace;
    traceCount: number;
    playLeased: boolean;
    closed: boolean;
}
const states = new WeakMap<SemanticInputUi, State>(), ids = ["3", "4", "5", "6", "7"].map(value => value.repeat(32));
function semanticUiElement<T extends Element>(value: T, constructor: {
    new (...args: never[]): T;
}, seen: Set<Element>): T {
    if (!(value instanceof constructor) || !value.isConnected || seen.has(value))
        throw new TypeError("semantic input UI element is invalid");
    seen.add(value);
    return value;
}
function semanticPhysicalCode(code: string): string | null { return typeof code === "string" && /^[A-Za-z0-9]{1,32}$/u.test(code) ? `Key:${code}` : null; }
function serviceSemanticUi(state: State): void {
    if (state.closed || state.playLeased)
        return;
    const pad = navigator.getGamepads?.()[0];
    if (pad !== null && pad !== undefined) {
        captureSemanticPhysical(state.resolver, "Pad:0:Button:0", pad.buttons[0]?.value ?? 0);
        for (let axis = 0; axis < 2; axis += 1) {
            const raw = pad.axes[axis] ?? 0, value = Math.abs(raw) <= .12 ? 0 : Math.sign(raw) * (Math.abs(raw) - .12) / .88;
            captureSemanticPhysical(state.resolver, `Pad:0:Axis:${axis}`, Math.max(-1, Math.min(1, value)));
        }
    }
    const tick = state.tick++;
    writeSemanticInputSnapshot(state.resolver, tick, state.values!, state.pressed!, state.released!);
    captureSemanticPhysical(state.resolver, "Pointer:Delta:X", 0);
    captureSemanticPhysical(state.resolver, "Pointer:Delta:Y", 0);
    if (state.traceCount < state.trace.capacity) {
        appendSemanticInputTrace(state.trace, tick, state.values!, 1, 0);
        state.traceCount += 1;
    }
    const active: string[] = [];
    if (state.values![4] !== 0)
        active.push("Jump");
    if (state.values![0] !== 0 || state.values![1] !== 0)
        active.push(`Move ${state.values![0]!.toFixed(2)}, ${state.values![1]!.toFixed(2)}`);
    const signature = active.join(" · ");
    if (signature === state.signature)
        return;
    state.signature = signature;
    state.status.textContent = signature.length === 0
        ? "Semantic input ready · no actions" : `Semantic input · ${signature}`;
}
/** AX-APP-133 */
export function initializeSemanticInputUi(remapInput: HTMLInputElement, remapButton: HTMLButtonElement, status: HTMLOutputElement): SemanticInputUi {
    const seen = new Set<Element>();
    semanticUiElement(remapInput, HTMLInputElement, seen);
    semanticUiElement(remapButton, HTMLButtonElement, seen);
    semanticUiElement(status, HTMLOutputElement, seen);
    if (remapInput.type !== "text")
        throw new TypeError("semantic remap control type is invalid");
    const actions = Object.freeze([
        Object.freeze({ id: ids[0]!, kind: "vec2" as const }), Object.freeze({ id: ids[1]!, kind: "vec2" as const }),
        Object.freeze({ id: ids[2]!, kind: "boolean" as const }), Object.freeze({ id: ids[3]!, kind: "boolean" as const })
    ]), bindings = Object.freeze([Object.freeze({ actionId: ids[2]!, component: 0, physical: "Key:Space", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[2]!, component: 0, physical: "Pad:0:Button:0", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[0]!, component: 0, physical: "Key:KeyA", scale: -1, contextRank: 0 }),
        Object.freeze({ actionId: ids[0]!, component: 0, physical: "Key:KeyD", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[0]!, component: 1, physical: "Key:KeyW", scale: -1, contextRank: 0 }),
        Object.freeze({ actionId: ids[0]!, component: 1, physical: "Key:KeyS", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[0]!, component: 0, physical: "Pad:0:Axis:0", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[0]!, component: 1, physical: "Pad:0:Axis:1", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[1]!, component: 0, physical: "Pointer:Delta:X", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[1]!, component: 1, physical: "Pointer:Delta:Y", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[0]!, component: 0, physical: "Touch:Move:X", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId:
        ids[0]!, component: 1, physical: "Touch:Move:Y", scale: 1, contextRank: 0 })]), resolver = createSemanticInputResolver(actions, bindings);
    let state: State;
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as SemanticInputUi;
    const capture = (event: KeyboardEvent, value: number) => {
        const tag = (event.target as {
            readonly tagName?: string;
        } | null)?.tagName;
        if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA")
            return;
        const physical = semanticPhysicalCode(event.code);
        if (physical !== null)
            captureSemanticPhysical(state.resolver, physical, value);
    }, keyDown = (event: KeyboardEvent) => capture(event, 1), keyUp = (event: KeyboardEvent) => capture(event, 0), pointerMove = (event: PointerEvent) => {
        if (event.buttons === 0 && document.pointerLockElement === null)
            return;
        captureSemanticPhysical(resolver, "Pointer:Delta:X", Math.max(-1, Math.min(1, event.movementX / 100)));
        captureSemanticPhysical(resolver, "Pointer:Delta:Y", Math.max(-1, Math.min(1, event.movementY / 100)));
    }, release = () => releaseAllSemanticPhysical(state.resolver), remap = () => {
        const physical = semanticPhysicalCode(remapInput.value.trim());
        if (physical === null) {
            status.textContent = "Enter a valid key code.";
            return;
        }
        try {
            remapSemanticBinding(state.resolver, 0, physical, 1, 0);
            status.textContent = `Jump remapped to ${remapInput.value.trim()}.`;
        }
        catch (error) {
            status.textContent = `Remap failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    state = { remapInput, remapButton, status, resolver, actions, bindings, values: new Float32Array(6), pressed: new Uint8Array(6),
        released: new Uint8Array(6),
        tick: 0, signature: "", timer: 0, keyDown, keyUp, pointerMove, release, remap, trace: createSemanticInputTrace(6, 36000), traceCount: 0,
        playLeased: false, closed: false };
    states.set(owner, state);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("pointermove", pointerMove);
    window.addEventListener("blur", release);
    window.addEventListener("gamepaddisconnected", release);
    document.addEventListener("visibilitychange", release);
    remapButton.addEventListener("click", remap);
    state.timer = window.setInterval(() => serviceSemanticUi(state), 1000 / 60);
    status.textContent = "Semantic input ready · no actions";
    return owner;
}
/** AX-APP-220 */
export function createSemanticPlayControllerFactory(ui: SemanticInputUi): PlayControllerFactory {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("semantic input UI is closed or foreign");
    return Object.freeze(config => {
        if (state.closed || state.playLeased)
            throw new TypeError("semantic input UI is closed or already leased");
        state.playLeased = true;
        const controller = createPhysicsCharacterController(0, 2, 0, .4, .8, .02, .7, .3, .2, 4);
        try {
            const owner = createPlayControllerOwner(state
                .resolver, controller, config.mapping, config.yaw, config.pitch, config.gravity, config.jumpSpeed, config.pitchLimit);
            let closed = false;
            return Object.freeze({ owner, nextTick: () => {
                    if (closed)
                        throw new TypeError("semantic Play binding is closed");
                    return state.tick++;
                }, destroy: () => {
                    if (closed)
                        return;
                    destroyPlayControllerOwner(owner);
                    destroyPhysicsCharacterController(controller);
                    releaseAllSemanticPhysical(state.resolver);
                    state.playLeased = false;
                    closed = true;
                } });
        }
        catch (error) {
            destroyPhysicsCharacterController(controller);
            state.playLeased = false;
            throw error;
        }
    });
}
/** AX-APP-240 */
export function setSemanticInputBinding(ui: SemanticInputUi, bindingIndex: number, physical: string, scale: number, contextRank: number): void {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || !Number.isInteger(bindingIndex) || bindingIndex < 0
        || bindingIndex >= state.bindings.length
        || typeof physical !== "string" || physical.length < 3 || physical.length > 96 || !Number.isFinite(scale) || scale < -16 || scale > 16
        || !Number.isInteger(contextRank) || contextRank < 0 || contextRank > 31)
        throw new RangeError("semantic binding edit is invalid");
    remapSemanticBinding(state.resolver, bindingIndex, physical, scale, contextRank);
    const prior = state.bindings[bindingIndex]!;
    state.bindings = Object.freeze(state.bindings.map((binding, index) => index === bindingIndex
        ? Object.freeze({ ...prior, physical, scale, contextRank }) : binding));
}
/** AX-APP-417 */
export function readSemanticInputBindings(ui: SemanticInputUi): readonly SemanticBindingDefinition[] {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("semantic input UI is closed or foreign");
    return Object.freeze(state.bindings.map(binding => Object.freeze({ ...binding })));
}
/** AX-APP-372 */
export function addSemanticInputAlternative(ui: SemanticInputUi, sourceBindingIndex: number, physical: string, scale: number, contextRank: number): void {
    const state = states.get(ui);
    if (state === undefined || state.closed || state.playLeased || !Number.isInteger(sourceBindingIndex) || sourceBindingIndex < 0
        || sourceBindingIndex >= state.bindings.length)
        throw new RangeError("semantic alternative edit is invalid");
    const source = state.bindings[sourceBindingIndex]!, candidateBindings = Object.freeze([...state.bindings,
        Object.freeze({ actionId: source.actionId, component: source.component, physical, scale, contextRank })]);
    const candidate = createSemanticInputResolver(state.actions, candidateBindings), previous = state.resolver;
    state.resolver = candidate;
    state.bindings = candidateBindings;
    destroySemanticInputResolver(previous);
}
/** AX-APP-376 */
export function captureSemanticUiPhysical(ui: SemanticInputUi, physical: string, value: number): boolean {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("semantic input UI is closed or foreign");
    return captureSemanticPhysical(state.resolver, physical, value);
}
/** AX-APP-134 */
export function destroySemanticInputUi(owner: SemanticInputUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("semantic input UI is foreign");
    if (state.closed)
        return;
    releaseAllSemanticPhysical(state.resolver);
    state.closed = true;
    window.removeEventListener("keydown", state.keyDown);
    window.removeEventListener("keyup", state.keyUp);
    window.removeEventListener("pointermove", state.pointerMove);
    window.removeEventListener("blur", state.release);
    window.removeEventListener("gamepaddisconnected", state.release);
    document.removeEventListener("visibilitychange", state.release);
    state.remapButton.removeEventListener("click", state.remap);
    clearInterval(state.timer);
    destroySemanticInputTrace(state.trace);
    destroySemanticInputResolver(state.resolver);
    state.values = null;
    state.pressed = null;
    state.released = null;
}
