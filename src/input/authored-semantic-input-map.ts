import { createSemanticInputResolver, destroySemanticInputResolver, type SemanticActionDefinition,
type SemanticActionKind, type SemanticBindingDefinition, type SemanticInputResolver } from "./semantic-input-resolver.ts";
export interface AuthoredSemanticBinding {
    readonly component: number;
    readonly physical: string;
    readonly scale: number;
    readonly contextRank: number;
}
export interface AuthoredSemanticAction {
    readonly id: string;
    readonly durableId: string;
    readonly kind: SemanticActionKind;
    readonly bindings: readonly AuthoredSemanticBinding[];
}
export interface AuthoredSemanticActionLayout {
    readonly id: string;
    readonly durableId: string;
    readonly kind: SemanticActionKind;
    readonly componentOffset: number;
    readonly componentWidth: number;
}
export interface CompiledAuthoredSemanticInputMap {
    readonly resolver: SemanticInputResolver;
    readonly actions: readonly AuthoredSemanticActionLayout[];
}
const DURABLE_ID = /^[0-9a-f]{32}$/u;
const READABLE_ID = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/u;
function exactRecord(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const own = Reflect.ownKeys(value);
    return own.length === keys.length && own.every(key => typeof key === "string" && keys.includes(key))
        && keys.every(key => {
            const descriptor = Object.getOwnPropertyDescriptor(value, key);
            return descriptor !== undefined && "value" in descriptor && descriptor.enumerable;
        });
}
function exactArray(value: unknown, minimum: number, maximum: number): value is readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length < minimum || value.length > maximum
        || Reflect.ownKeys(value).length !== value.length + 1)
        return false;
    for (let index = 0; index < value.length; index += 1)
        if (!Object.prototype.hasOwnProperty.call(value, index))
            return false;
    return true;
}
function bindingOrder(left: AuthoredSemanticBinding, right: AuthoredSemanticBinding): number {
    return left.contextRank - right.contextRank || left.physical.localeCompare(right.physical)
        || left.component - right.component || left.scale - right.scale;
}
/** AX-INP-019 */
export function compileAuthoredSemanticInputMap(actions: readonly AuthoredSemanticAction[]): CompiledAuthoredSemanticInputMap {
    if (!exactArray(actions, 1, 256))
        throw new RangeError("authored semantic action collection is invalid");
    const runtimeActions: SemanticActionDefinition[]
    = [], runtimeBindings: SemanticBindingDefinition[] = [], layouts: AuthoredSemanticActionLayout[] = [], durableIds = new Set<string>();
    let previousId = "", componentOffset = 0;
    for (const unknownAction of actions) {
        if (!exactRecord(unknownAction, ["id", "durableId", "kind", "bindings"]))
            throw new TypeError("authored semantic action is invalid");
        const action = unknownAction as unknown as AuthoredSemanticAction;
        if (typeof action.id !== "string" || action.id.length > 96 || action.id !== action.id.normalize("NFC")
            || !READABLE_ID.test(action.id) || action.id <= previousId || typeof action.durableId !== "string"
            || !DURABLE_ID.test(action.durableId) || durableIds.has(action.durableId)
            || action.kind !== "boolean" && action.kind !== "scalar" && action.kind !== "vec2"
            || !exactArray(action.bindings, 1, 32))
            throw new TypeError("authored semantic action is invalid or non-canonical");
        const width = action.kind === "vec2" ? 2 : 1;
        let previousBinding: AuthoredSemanticBinding | null = null;
        for (const unknownBinding of action.bindings) {
            if (!exactRecord(unknownBinding, ["component", "physical", "scale", "contextRank"]))
                throw new TypeError("authored semantic binding is invalid");
            const binding = unknownBinding as unknown as AuthoredSemanticBinding;
            if (previousBinding !== null && bindingOrder(previousBinding, binding) >= 0)
                throw new TypeError("authored semantic bindings are non-canonical");
            runtimeBindings.push(Object.freeze({ actionId: action.durableId, component: binding.component,
                physical: binding.physical, scale: binding.scale, contextRank: binding.contextRank }));
            previousBinding = binding;
        }
        runtimeActions.push(Object.freeze({ id: action.durableId, kind: action.kind }));
        layouts.push(Object.freeze({ id: action.id, durableId: action.durableId, kind: action.kind, componentOffset, componentWidth: width }));
        durableIds.add(action.durableId);
        previousId = action.id;
        componentOffset += width;
    }
    const resolver = createSemanticInputResolver(Object.freeze(runtimeActions), Object.freeze(runtimeBindings));
    return Object.freeze({ resolver, actions: Object.freeze(layouts) });
}
function ownActions(actions: readonly AuthoredSemanticAction[]): readonly AuthoredSemanticAction[] {
    return Object.freeze(actions
        .map(action =>
        Object.freeze({ id: action.id, durableId: action.durableId, kind: action.kind, bindings: Object.freeze(action.bindings.map(binding =>
        Object.freeze({ component: binding.component, physical: binding.physical, scale: binding.scale, contextRank: binding.contextRank }))) })));
}
/** AX-INP-020 */
export function encodeAuthoredSemanticInputMap(actions: readonly AuthoredSemanticAction[]): Uint8Array {
    const compiled = compileAuthoredSemanticInputMap(actions);
    destroySemanticInputResolver(compiled.resolver);
    const bytes = new TextEncoder().encode(JSON.stringify(actions));
    if (bytes.byteLength > 1048576)
        throw new RangeError("Input map bytes exceed limit");
    return bytes;
}
/** AX-INP-021 */
export function decodeAuthoredSemanticInputMap(bytes: Uint8Array): readonly AuthoredSemanticAction[] {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > 1048576)
        throw new RangeError("Input map bytes are invalid");
    let parsed: unknown;
    try {
        parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
    }
    catch {
        throw new RangeError("Input map encoding is invalid");
    }
    const candidate = ownActions(parsed as readonly AuthoredSemanticAction[]), compiled = compileAuthoredSemanticInputMap(candidate);
    destroySemanticInputResolver(compiled.resolver);
    return candidate;
}
/** AX-INP-022 */
export function composeAuthoredSemanticAccessibilityAlternative(actions:
readonly AuthoredSemanticAction[], actionId: string, alternative: AuthoredSemanticBinding): readonly AuthoredSemanticAction[] {
    if (typeof actionId !== "string" || !READABLE_ID.test(actionId)
        || !exactRecord(alternative, ["component", "physical", "scale", "contextRank"]))
        throw new TypeError("Accessibility alternative is invalid");
    let found = false;
    const candidate = Object.freeze(actions.map(action => {
        if (action.id !== actionId)
            return action;
        found = true;
        if (action.bindings.some(binding => binding.physical === alternative.physical && binding.component === alternative.component))
            throw new RangeError("Accessibility alternative is duplicated");
        const bindings = [...action.bindings, Object.freeze({ ...alternative })]
            .sort(bindingOrder);
        return Object.freeze({ ...action, bindings: Object.freeze(bindings) });
    }));
    if (!found)
        throw new RangeError("Accessibility action is missing");
    const compiled = compileAuthoredSemanticInputMap(candidate);
    destroySemanticInputResolver(compiled.resolver);
    return ownActions(candidate);
}
