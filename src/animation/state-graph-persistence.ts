import { compileAnimationStateGraph, type AnimationStateGraphDefinition } from "./state-graph.ts";
const LIMIT = 4 * 1024 * 1024;
function canonical(definition: AnimationStateGraphDefinition): AnimationStateGraphDefinition {
    const parameters = Object.freeze(Object.fromEntries(Object.entries(definition.parameters).sort(([a], [b]) => a.localeCompare(b))));
    const states = Object.freeze([...definition.states].sort((a, b) => a.id.localeCompare(b.id)).map(value => Object.freeze({ ...value })));
    const transitions = Object.freeze([...definition.transitions].sort((a, b) => a.id.localeCompare(b.id)).map(value => Object.freeze({ ...value })));
    return Object.freeze({ version: 1, initialState: definition.initialState, parameters, states, transitions });
}
/** AX-AGR-008 */
export function encodeAnimationStateGraph(definition: AnimationStateGraphDefinition): Uint8Array {
    compileAnimationStateGraph(definition);
    const bytes = new TextEncoder().encode(JSON.stringify(canonical(definition)));
    if (bytes.byteLength > LIMIT)
        throw new RangeError("animation state graph persistence limit exceeded");
    return bytes;
}
function freeze(value: unknown): unknown {
    if (Array.isArray(value)) {
        value.forEach(freeze);
        return Object.freeze(value);
    }
    if (typeof value === "object" && value !== null) {
        Object.values(value).forEach(freeze);
        return Object.freeze(value);
    }
    return value;
}
/** AX-AGR-009 */
export function decodeAnimationStateGraph(bytes: Uint8Array): AnimationStateGraphDefinition {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 1 || bytes.byteLength > LIMIT)
        throw new RangeError("animation state graph bytes are invalid");
    let parsed: unknown;
    try {
        parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    }
    catch {
        throw new TypeError("animation state graph encoding is invalid");
    }
    const definition = freeze(parsed) as AnimationStateGraphDefinition;
    compileAnimationStateGraph(definition);
    const canonicalBytes = encodeAnimationStateGraph(definition);
    if (canonicalBytes.length !== bytes.length || canonicalBytes.some((value, index) => value !== bytes[index]))
        throw new TypeError("animation state graph encoding is noncanonical");
    return definition;
}
