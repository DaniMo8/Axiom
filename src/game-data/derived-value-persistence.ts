import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
import { compileDerivedValueGraph, copyDerivedValueDefinitions, destroyDerivedValueGraph, type DerivedValueDefinition } from "./derived-value-graph.ts";
const limits = Object.freeze({ maximumDepth: 96, maximumNodes: 200000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 8388608 });
function freezeGraph(value: unknown): unknown {
    if (Array.isArray(value))
        return Object.freeze(value.map(freezeGraph));
    if (typeof value === "object" && value !== null) {
        const output: Record<string, unknown> = {};
        for (const [key, child] of Object.entries(value))
            output[key] = freezeGraph(child);
        return Object.freeze(output);
    }
    return value;
}
/** AX-DER-005 */
export function encodeDerivedValueDefinitions(definitions: readonly DerivedValueDefinition[]): Uint8Array {
    const graph = compileDerivedValueGraph(definitions);
    try {
        return new TextEncoder().encode(canonicalizeProjectValue(copyDerivedValueDefinitions(graph), limits));
    }
    finally {
        destroyDerivedValueGraph(graph);
    }
}
/** AX-DER-006 */
export function decodeDerivedValueDefinitions(bytes: Uint8Array): readonly DerivedValueDefinition[] {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 1 || bytes.byteLength > limits.maximumOutputBytes)
        throw new RangeError("derived definition bytes are invalid");
    const value = freezeGraph(decodeCanonicalProjectValue(bytes.slice(), limits));
    if (!Array.isArray(value))
        throw new TypeError("derived definition payload is invalid");
    const graph = compileDerivedValueGraph(value as unknown as readonly DerivedValueDefinition[]);
    try {
        return copyDerivedValueDefinitions(graph);
    }
    finally {
        destroyDerivedValueGraph(graph);
    }
}
