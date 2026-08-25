export type HudPresentation = "text" | "number" | "progress" | "visible";
export interface HudDataBinding {
    readonly id: string;
    readonly ownerId: string;
    readonly definitionId: string;
    readonly widgetId: string;
    readonly presentation: HudPresentation;
    readonly minimum: number | null;
    readonly maximum: number | null;
}
export interface HudDataBindings {
    readonly bindingCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface HudBindingUpdate {
    readonly widgetId: string;
    readonly presentation: HudPresentation;
    readonly value: string | number | boolean;
}
export interface HudBindingProblem {
    readonly bindingId: string;
    readonly message: string;
}
export interface HudBindingEvaluation {
    readonly updates: readonly HudBindingUpdate[];
    readonly problems: readonly HudBindingProblem[];
}
interface State {
    bindings: HudDataBinding[];
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<HudDataBindings, State>(), id = /^[0-9a-f]{32}$/u;
function requireBindings(bindings: HudDataBindings): State {
    const state = states.get(bindings);
    if (state === undefined || state.closed || !Object.isFrozen(bindings))
        throw new TypeError("HUD bindings are unavailable");
    return state;
}
/** AX-UI-001 */
export function compileHudDataBindings(source: readonly HudDataBinding[]): HudDataBindings {
    if (!Array.isArray(source) || !Object.isFrozen(source) || source.length < 1 || source.length > 4096)
        throw new RangeError("HUD binding source is invalid");
    const bindings: HudDataBinding[] = [], widgets = new Set<string>();
    let prior = "";
    for (const value of source) {
        if (!Object.isFrozen(value) || Object.keys(value).sort().join("\0") !== "definitionId\0id\0maximum\0minimum\0ownerId\0presentation\0widgetId"
            || !id.test(value.id) || value.id <= prior || !id.test(value.ownerId) || !id.test(value.definitionId) || !id.test(value.widgetId)
            || widgets.has(value.widgetId) || !["text", "number", "progress", "visible"].includes(value.presentation)
            || value.presentation === "progress" && (typeof value.minimum !== "number" || !Number.isFinite(value.minimum)
                || typeof value.maximum !== "number" || !Number.isFinite(value.maximum) || value.minimum >= value.maximum)
            || value.presentation !== "progress" && (value.minimum !== null || value.maximum !== null))
            throw new RangeError("HUD binding is invalid or noncanonical");
        prior = value.id;
        widgets.add(value.widgetId);
        bindings.push(Object.freeze({ ...value }));
    }
    const byteLength = bindings.length * 256, state: State = { bindings, byteLength, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { bindingCount: { enumerable: true,
            get: () => state.closed ? 0 : state.bindings.length }, byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as HudDataBindings;
    states.set(facade, state);
    return facade;
}
/** AX-UI-002 */
export function evaluateHudDataBindings(bindings:
HudDataBindings, values: Readonly<Record<string, Readonly<Record<string, boolean | number | string>>>>): HudBindingEvaluation {
    const state = requireBindings(bindings);
    if (typeof values !== "object" || values === null || !Object.isFrozen(values))
        throw new TypeError("HUD binding values are invalid");
    const updates: HudBindingUpdate[] = [], problems: HudBindingProblem[] = [];
    for (const binding of state.bindings) {
        const value = values[binding.ownerId]?.[binding.definitionId];
        if (value === undefined || typeof value === "number" && !Number.isFinite(value)
            || binding.presentation === "progress" && typeof value !== "number"
            || binding.presentation === "number" && typeof value !== "number"
            || binding.presentation === "visible" && typeof value !== "boolean") {
            problems.push(Object.freeze({ bindingId: binding.id, message: "HUD binding value is missing or has the wrong type." }));
            continue;
        }
        const output = binding
            .presentation === "progress" ? Math.max(0, Math.min(1, ((value as number) - binding.minimum!) / (binding.maximum! - binding.minimum!))) : value;
        updates.push(Object.freeze({ widgetId: binding.widgetId, presentation: binding.presentation, value: output }));
    }
    return Object.freeze({ updates: Object.freeze(updates), problems: Object.freeze(problems) });
}
/** AX-UI-003 */
export function destroyHudDataBindings(bindings: HudDataBindings): void {
    const state = states.get(bindings);
    if (state === undefined || !Object.isFrozen(bindings))
        throw new TypeError("HUD bindings are foreign");
    if (!state.closed) {
        state.bindings = [];
        state.byteLength = 0;
        state.closed = true;
    }
}
