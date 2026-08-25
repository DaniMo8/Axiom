export type StableSelectionMode = "add" | "replace" | "toggle";
export interface StableSceneSelectionBinding {
    readonly sourceNode: number;
    readonly entityId: string;
    readonly selectable: boolean;
}
export type StableSelectionDiagnostic = "not-selectable" | "selection-capacity" | "unknown-source-node";
export interface StableSceneSelectionResult {
    readonly selection: readonly string[];
    readonly changed: boolean;
    readonly diagnostic: StableSelectionDiagnostic | null;
}
const ID = /^[0-9a-f]{32}$/u;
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
function result(selection: readonly string[], changed: boolean, diagnostic: StableSelectionDiagnostic | null): StableSceneSelectionResult {
    return Object.freeze({ selection: Object.freeze([...selection]), changed, diagnostic });
}
/** AX-SEL-001 */
export function applyStableSceneSelectionHit(bindings: readonly StableSceneSelectionBinding[],
currentSelection: readonly string[], hitSourceNode: number, mode: StableSelectionMode): StableSceneSelectionResult {
    if (!exactArray(bindings, 1, 1000000) || !exactArray(currentSelection, 0, 4096))
        throw new RangeError("stable selection ownership or capacity is invalid");
    let priorNode = -1;
    for (const unknownBinding of bindings) {
        if (!exactRecord(unknownBinding, ["sourceNode", "entityId", "selectable"]))
            throw new TypeError("stable selection binding is invalid");
        const binding = unknownBinding as unknown as StableSceneSelectionBinding;
        if (!Number.isInteger(binding.sourceNode) || binding.sourceNode < 0 || binding.sourceNode > 0xffffffff
            || binding.sourceNode <= priorNode || typeof binding.entityId !== "string" || !ID.test(binding.entityId)
            || typeof binding.selectable !== "boolean")
            throw new TypeError("stable selection bindings are non-canonical");
        priorNode = binding.sourceNode;
    }
    let priorId = "";
    for (const id of currentSelection) {
        if (typeof id !== "string" || !ID.test(id) || id <= priorId)
            throw new TypeError("stable current selection is non-canonical");
        priorId = id;
    }
    if (!Number.isInteger(hitSourceNode) || hitSourceNode < -1 || hitSourceNode > 0xffffffff
        || mode !== "replace" && mode !== "add" && mode !== "toggle")
        throw new RangeError("stable selection operation is invalid");
    if (hitSourceNode === -1)
        return mode === "replace" ? result([], currentSelection.length > 0, null) : result(currentSelection, false, null);
    let low = 0, high = bindings.length - 1, found: StableSceneSelectionBinding | undefined;
    while (low <= high) {
        const middle = low + high >>> 1, candidate = bindings[middle]!;
        if (candidate.sourceNode === hitSourceNode) {
            found = candidate;
            break;
        }
        if (candidate.sourceNode < hitSourceNode)
            low = middle + 1;
        else
            high = middle - 1;
    }
    if (found === undefined)
        return result(currentSelection, false, "unknown-source-node");
    if (!found.selectable)
        return result(currentSelection, false, "not-selectable");
    const rank = currentSelection.indexOf(found.entityId);
    if (mode === "replace")
        return currentSelection.length === 1 && rank === 0 ? result(currentSelection, false, null) : result([found.entityId], true, null);
    if (mode === "add") {
        if (rank >= 0)
            return result(currentSelection, false, null);
        if (currentSelection.length === 4096)
            return result(currentSelection, false, "selection-capacity");
        return result([...currentSelection, found.entityId].sort(), true, null);
    }
    if (rank < 0) {
        if (currentSelection.length === 4096)
            return result(currentSelection, false, "selection-capacity");
        return result([...currentSelection, found.entityId].sort(), true, null);
    }
    return result(currentSelection.filter(id => id !== found!.entityId), true, null);
}
