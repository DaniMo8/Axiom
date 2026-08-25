import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
export type DeclaredScope = "local" | "entity" | "scene" | "session" | "profile" | "campaign" | "application";
export type ScopeResetBoundary = "manual" | "entity" | "scene" | "session" | "profile" | "campaign" | "application";
export type ScopeMigrationOperation = Readonly<{
    kind: "rename";
    from: string;
    to: string;
}> | Readonly<{
    kind: "set-default";
    key: string;
    value: boolean | number | string | null;
}> | Readonly<{
    kind: "remove";
    key: string;
}>;
export interface ScopeMigrationStep {
    readonly fromVersion: number;
    readonly toVersion: number;
    readonly operations: readonly ScopeMigrationOperation[];
}
export interface DeclaredScopeDefinition {
    readonly id: string;
    readonly schemaId: string;
    readonly scope: DeclaredScope;
    readonly reset: ScopeResetBoundary;
    readonly version: number;
    readonly migrations: readonly ScopeMigrationStep[];
}
export interface DeclaredScopeAuthority {
    readonly count: number;
    readonly closed: boolean;
}
interface State {
    definitions: readonly DeclaredScopeDefinition[];
    byId: Map<string, DeclaredScopeDefinition>;
    closed: boolean;
}
const states = new WeakMap<DeclaredScopeAuthority, State>(), idPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
const order = ["local", "entity", "scene", "session", "profile", "campaign", "application"] as const;
const limits = Object.freeze({ maximumDepth: 32, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 });
function freeze<T>(value: T): T {
    if (Array.isArray(value))
        return Object.freeze(value.map(freeze)) as T;
    if (typeof value === "object" && value !== null) {
        const output: Record<string, unknown> = {};
        for (const [key, child] of Object.entries(value))
            output[key] = freeze(child);
        return Object.freeze(output) as T;
    }
    return value;
}
function requireAuthority(owner: DeclaredScopeAuthority): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("declared scopes are closed or foreign");
    return state;
}
function validateOperation(operation: ScopeMigrationOperation): void {
    if (!Object.isFrozen(operation)) {
        throw new TypeError("scope migration operation is mutable");
    }
    if (operation.kind === "rename") {
        if (!idPattern.test(operation.from) || !idPattern.test(operation.to) || operation.from === operation.to)
            throw new RangeError("scope rename is invalid");
        return;
    }
    if (!idPattern.test(operation.key))
        throw new RangeError("scope migration key is invalid");
    if (operation.kind === "set-default" && typeof operation.value === "number" && !Number.isFinite(operation.value))
        throw new RangeError("scope migration default is invalid");
}
/** AX-SCP-001 */
export function compileDeclaredScopes(definitions: readonly DeclaredScopeDefinition[]): DeclaredScopeAuthority {
    if (!Object.isFrozen(definitions) || definitions.length < 1 || definitions.length > 4096)
        throw new RangeError("declared scopes are invalid");
    const byId = new Map<string, DeclaredScopeDefinition>();
    for (const definition of definitions) {
        if (!Object.isFrozen(definition) || !idPattern.test(definition.id) || !idPattern.test(definition.schemaId) || byId.has(definition.id)
            || !order.includes(definition.scope) || !["manual", ...order].includes(definition.reset) || !Number.isSafeInteger(definition.version)
            || definition.version < 1 || definition.version > 256
            || !Object.isFrozen(definition.migrations)) {
            throw new TypeError("scope definition is invalid");
        }
        if (definition.reset !== "manual" && order.indexOf(definition.reset) > order.indexOf(definition.scope))
            throw new RangeError("scope reset boundary outlives scope");
        if (definition.migrations.length !== definition.version - 1)
            throw new Error("scope migration path is incomplete");
        for (let index = 0; index < definition.migrations.length; index += 1) {
            const step = definition.migrations[index]!;
            if (!Object.isFrozen(step) || step.fromVersion !== index + 1 || step.toVersion !== index + 2 || !Object.isFrozen(step.operations)
                || step.operations.length > 1024)
                throw new TypeError("scope migration step is invalid");
            step.operations.forEach(validateOperation);
        }
        byId.set(definition.id, freeze(definition));
    }
    const owned = Object.freeze([...byId.values()].sort((a, b) => a.id.localeCompare(b.id))), state: State = { definitions: owned, byId, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { count: { enumerable: true, value: owned.length },
        closed: { enumerable: true, get: () => state.closed } })) as DeclaredScopeAuthority;
    states.set(facade, state);
    return facade;
}
/** AX-SCP-002 */
export function copyDeclaredScopes(owner: DeclaredScopeAuthority): readonly DeclaredScopeDefinition[] { return freeze(requireAuthority(owner).definitions); }
/** AX-SCP-003 */
export function queryScopeReset(owner: DeclaredScopeAuthority, boundary: Exclude<ScopeResetBoundary, "manual">): readonly string[] {
    if (!order.includes(boundary))
        throw new RangeError("scope reset boundary is invalid");
    return Object.freeze(requireAuthority(owner).definitions.filter(value => value.reset === boundary).map(value => value.id));
}
/** AX-SCP-004 */
export function migrateDeclaredScopeRecord(owner:
DeclaredScopeAuthority, id: string, sourceVersion: number, value: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> {
    const definition = requireAuthority(owner).byId.get(id);
    if (definition === undefined || !Number.isSafeInteger(sourceVersion) || sourceVersion < 1 || sourceVersion > definition.version
        || !Object.isFrozen(value) || Array.isArray(value))
        throw new RangeError("scope migration input is invalid");
    let record = { ...value };
    for (let version = sourceVersion; version < definition.version; version += 1)
        for (const operation of definition.migrations[version - 1]!.operations) {
            if (operation.kind === "rename") {
                if (Object.hasOwn(record, operation.from) && !Object.hasOwn(record, operation.to)) {
                    record[operation.to] = record[operation.from];
                    delete record[operation.from];
                }
            }
            else if (operation.kind === "remove")
                delete record[operation.key];
            else if (!Object.hasOwn(record, operation.key))
                record[operation.key] = operation.value;
        }
    return freeze(record);
}
/** AX-SCP-005 */
export function encodeDeclaredScopes(owner: DeclaredScopeAuthority): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(copyDeclaredScopes(owner), limits));
}
/** AX-SCP-006 */
export function decodeDeclaredScopes(bytes: Uint8Array): DeclaredScopeAuthority {
    if (!(bytes instanceof Uint8Array)
        || bytes.byteLength < 1 || bytes.byteLength > limits.maximumOutputBytes)
        throw new RangeError("declared scope bytes are invalid");
    const value = freeze(decodeCanonicalProjectValue(bytes.slice(), limits));
    if (!Array.isArray(value)) {
        throw new TypeError("declared scope payload is invalid");
    }
    return compileDeclaredScopes(value as unknown as readonly DeclaredScopeDefinition[]);
}
/** AX-SCP-007 */
export function destroyDeclaredScopes(owner: DeclaredScopeAuthority): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("declared scopes are foreign");
    if (state.closed)
        return;
    state.byId.clear();
    state.closed = true;
}
