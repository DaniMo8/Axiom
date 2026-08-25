export interface DataSafetyPolicyDefinition {
    readonly id: string;
    readonly schemaId: string;
    readonly privacy: "public" | "personal" | "secret";
    readonly export: "include" | "redact" | "omit";
    readonly maximumSerializedBytes: number;
    readonly maximumNodes: number;
    readonly maximumStringCodeUnits: number;
    readonly maximumArrayLength: number;
    readonly maximumRecordKeys: number;
    readonly maximumResidentBytes: number;
}
export interface DataSafetyPolicy {
    readonly count: number;
    readonly closed: boolean;
}
export interface DataSafetyAudit {
    readonly valid: boolean;
    readonly nodeCount: number;
    readonly stringCodeUnits: number;
    readonly serializedBytes: number;
    readonly estimatedResidentBytes: number;
    readonly diagnostics: readonly string[];
}
export interface DataExportProjection {
    readonly included: boolean;
    readonly value: unknown;
    readonly redacted: boolean;
}
interface State {
    definitions: readonly DataSafetyPolicyDefinition[];
    byId: Map<string, DataSafetyPolicyDefinition>;
    closed: boolean;
}
const states = new WeakMap<DataSafetyPolicy, State>(), idPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
function requirePolicy(owner: DataSafetyPolicy): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("data safety policy is closed or foreign");
    return state;
}
function clone<T>(value: T): T {
    if (Array.isArray(value))
        return Object.freeze(value.map(clone)) as T;
    if (typeof value === "object" && value !== null) {
        const output: Record<string, unknown> = {};
        for (const [key, child] of Object.entries(value))
            output[key] = clone(child);
        return Object.freeze(output) as T;
    }
    return value;
}
/** AX-DSF-001 */
export function compileDataSafetyPolicy(definitions: readonly DataSafetyPolicyDefinition[]): DataSafetyPolicy {
    if (!Object.isFrozen(definitions) || definitions.length < 1 || definitions.length > 4096)
        throw new RangeError("data safety definitions are invalid");
    const byId = new Map<string, DataSafetyPolicyDefinition>();
    for (const definition of definitions) {
        const budgets = [definition.maximumSerializedBytes, definition.maximumNodes, definition.maximumStringCodeUnits,
            definition.maximumArrayLength, definition.maximumRecordKeys, definition.maximumResidentBytes];
        if (!Object.isFrozen(definition) || !idPattern.test(definition.id) || !idPattern.test(definition.schemaId) || byId.has(definition.id)
            || !["public", "personal", "secret"].includes(definition.privacy) || !["include", "redact", "omit"].includes(definition.export)
            || definition.privacy === "secret" && definition.export === "include" || budgets.some(value => !Number.isSafeInteger(value) || value < 1)
            || definition.maximumSerializedBytes > 67108864 || definition.maximumResidentBytes > 536870912
            || definition.maximumNodes > 4000000 || definition.maximumArrayLength > 1000000 || definition.maximumRecordKeys > 65536)
            throw new TypeError("data safety definition is invalid");
        byId.set(definition.id, Object.freeze({ ...definition }));
    }
    const owned = Object.freeze([...byId.values()].sort((a, b) => a.id.localeCompare(b.id))), state: State = { definitions: owned, byId, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { count: { enumerable: true, value: owned.length },
        closed: { enumerable: true, get: () => state.closed } })) as DataSafetyPolicy;
    states.set(facade, state);
    return facade;
}
/** AX-DSF-002 */
export function auditDataSafetyValue(owner: DataSafetyPolicy, id: string, value: unknown): DataSafetyAudit {
    const definition = requirePolicy(owner).byId.get(id);
    if (definition === undefined)
        throw new RangeError("data safety policy ID is missing");
    let nodes = 0, strings = 0, resident = 0;
    const diagnostics: string[] = [], seen = new Set<object>(), stack: Array<{
        value: unknown;
        depth: number;
    }> = [{ value, depth: 0 }];
    while (stack.length > 0 && diagnostics.length < 32) {
        const item = stack.pop()!;
        nodes += 1;
        resident += 16;
        if (item.depth > 128) {
            diagnostics.push("maximum depth exceeded");
            continue;
        }
        if (typeof item.value === "string") {
            strings += item.value.length;
            resident += item.value.length * 2;
            continue;
        }
        if (typeof item.value === "number" && !Number.isFinite(item.value)) {
            diagnostics.push("non-finite number");
            continue;
        }
        if (["function", "symbol", "bigint", "undefined"].includes(typeof item.value)) {
            diagnostics.push("unsupported value type");
            continue;
        }
        if (typeof item.value !== "object" || item.value === null)
            continue;
        if (seen.has(item.value)) {
            diagnostics.push("cycle detected");
            continue;
        }
        seen.add(item.value);
        const descriptors = Object.getOwnPropertyDescriptors(item.value), keys = Object.keys(descriptors);
        if (keys.some(key => !("value" in descriptors[key]!) || !descriptors[key]!.enumerable)) {
            diagnostics.push("accessor or hidden property");
            continue;
        }
        if (Array.isArray(item.value)) {
            if (keys.length !== item.value.length || item.value.length > definition.maximumArrayLength)
                diagnostics.push("array shape or length exceeded");
        }
        else if (keys.length > definition.maximumRecordKeys)
            diagnostics.push("record key budget exceeded");
        resident += keys.length * 24;
        for (const key of keys) {
            strings += key.length;
            stack.push({
                value: (item.value as Record<string, unknown>)[key],
                depth: item.depth + 1,
            });
        }
        if (nodes > definition.maximumNodes)
            diagnostics.push("node budget exceeded");
        if (strings > definition.maximumStringCodeUnits)
            diagnostics.push("string budget exceeded");
        if (resident > definition.maximumResidentBytes)
            diagnostics.push("resident memory budget exceeded");
    }
    let bytes = definition.maximumSerializedBytes + 1;
    try {
        bytes = new TextEncoder().encode(JSON.stringify(value)).byteLength;
    }
    catch {
        diagnostics.push("serialization failed");
    }
    if (bytes > definition.maximumSerializedBytes)
        diagnostics.push("serialized byte budget exceeded");
    return Object.freeze({ valid: diagnostics.length === 0, nodeCount: nodes, stringCodeUnits: strings, serializedBytes: bytes,
        estimatedResidentBytes: resident, diagnostics: Object.freeze([...new Set(diagnostics)]) });
}
/** AX-DSF-003 */
export function projectDataSafetyExport(owner: DataSafetyPolicy, id: string, value: unknown): DataExportProjection {
    const definition = requirePolicy(owner).byId.get(id);
    if (definition === undefined)
        throw new RangeError("data safety policy ID is missing");
    const audit = auditDataSafetyValue(owner, id, value);
    if (!audit.valid)
        throw new RangeError("data safety audit failed");
    if (definition.export === "omit")
        return Object.freeze({ included: false, value: null, redacted: false });
    if (definition.export === "redact")
        return Object.freeze({ included: true, value: "[REDACTED]", redacted: true });
    return Object.freeze({ included: true, value: clone(value), redacted: false });
}
/** AX-DSF-004 */
export function copyDataSafetyPolicies(owner: DataSafetyPolicy): readonly DataSafetyPolicyDefinition[] { return clone(requirePolicy(owner).definitions); }
/** AX-DSF-005 */
export function destroyDataSafetyPolicy(owner: DataSafetyPolicy): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("data safety policy is foreign");
    if (state.closed)
        return;
    state.byId.clear();
    state.closed = true;
}
