export type EditorHierarchyCommand = "previous" | "next" | "first" | "last" | "parent" | "child" | "activate";
export interface EditorHierarchy {
    readonly nodeCount: number;
    readonly labels: readonly string[];
    readonly selectedNode: number;
    readonly focusedNode: number;
    readonly generation: number;
}
interface HierarchyState {
    readonly parents: Int32Array;
    readonly labels: readonly string[];
    readonly childCounts: Uint32Array;
    readonly siblingPositions: Uint32Array;
    readonly levels: Uint16Array;
    readonly expanded: Uint8Array;
    readonly included: Uint8Array;
    readonly visible: Uint8Array;
    selected: number;
    focused: number;
    generation: number;
}
const hierarchyStates = new WeakMap<EditorHierarchy, HierarchyState>();
function isValidEditorLabel(value: unknown): boolean {
    if (typeof value !== "string" || value.length < 1 || value.length > 256)
        return false;
    for (let index = 0; index < value.length; index += 1) {
        const unit = value.charCodeAt(index);
        if (unit >= 0xd800 && unit <= 0xdbff) {
            if (index + 1 >= value.length)
                return false;
            const low = value.charCodeAt(index + 1);
            if (low < 0xdc00 || low > 0xdfff)
                return false;
            index += 1;
        }
        else if (unit >= 0xdc00 && unit <= 0xdfff)
            return false;
    }
    return true;
}
function requireEditorHierarchy(hierarchy: EditorHierarchy): HierarchyState {
    const state = hierarchyStates.get(hierarchy);
    if (state === undefined || !Object.isFrozen(hierarchy))
        throw new TypeError("editor hierarchy is foreign");
    return state;
}
/** AX-EDT-001 */
export function createEditorHierarchy(parents: Int32Array, labels: readonly string[]): EditorHierarchy {
    if (!(parents instanceof Int32Array) || parents.length < 1 || parents.length > 100000
        || !Array.isArray(labels) || labels.length !== parents.length)
        throw new RangeError("editor hierarchy dimensions are invalid");
    let textUnits = 0;
    const ownedLabels = new Array<string>(labels.length);
    for (let index = 0; index < parents.length; index += 1) {
        const parent = parents[index]!, label = labels[index];
        if (parent < -1 || parent >= index || !isValidEditorLabel(label))
            throw new RangeError("editor hierarchy node is invalid");
        textUnits += label.length;
        if (textUnits > 8388608)
            throw new RangeError("editor hierarchy labels exceed the limit");
        ownedLabels[index] = label;
    }
    const ownedParents = parents.slice(), childCounts = new Uint32Array(parents
        .length), siblingPositions = new Uint32Array(parents.length), levels = new Uint16Array(parents.length), expanded = new Uint8Array(parents
        .length), included = new Uint8Array(parents.length), visible = new Uint8Array(parents.length), rootCounter = new Uint32Array(1);
    for (let index = 0; index < ownedParents.length; index += 1) {
        const parent = ownedParents[index]!;
        if (parent < 0) {
            siblingPositions[index] = ++rootCounter[0]!;
            levels[index] = 1;
            expanded[index] = 1;
        }
        else {
            siblingPositions[index] = ++childCounts[parent]!;
            const level = levels[parent]! + 1;
            if (level > 65535)
                throw new RangeError("editor hierarchy depth exceeds the limit");
            levels[index] = level;
        }
    }
    const state: HierarchyState = { parents: ownedParents, labels: Object.freeze(ownedLabels), childCounts,
        siblingPositions, levels, expanded, included, visible, selected: -1, focused: -1, generation: 0 };
    const facade = Object.freeze(Object.defineProperties({}, {
        nodeCount: { enumerable: true, value: parents.length }, labels: { enumerable: true, value: state.labels },
        selectedNode: { enumerable: true, get: () => state.selected }, focusedNode: { enumerable: true, get: () => state.focused },
        generation: { enumerable: true, get: () => state.generation },
    })) as EditorHierarchy;
    hierarchyStates.set(facade, state);
    return facade;
}
/** AX-EDT-002 */
export function setEditorHierarchyExpanded(hierarchy: EditorHierarchy, nodeIndex: number, expanded: boolean): boolean {
    const state = requireEditorHierarchy(hierarchy);
    if (!Number.isInteger(nodeIndex) || nodeIndex < 0 || nodeIndex >= state.parents.length || typeof expanded !== "boolean")
        throw new RangeError("editor hierarchy expansion input is invalid");
    if (state.childCounts[nodeIndex] === 0)
        return false;
    const value = expanded ? 1 : 0;
    if (state.expanded[nodeIndex] === value)
        return false;
    state.expanded[nodeIndex] = value;
    state.generation += 1;
    return true;
}
/** AX-EDT-003 */
export function projectEditorHierarchy(hierarchy:
EditorHierarchy, filter: string, indices: Uint32Array, levels: Uint16Array, positions: Uint32Array, setSizes: Uint32Array): number {
    const state = requireEditorHierarchy(hierarchy), count = state.parents.length;
    if (typeof filter !== "string" || filter.length > 256 || (!isValidEditorLabel(filter) && filter.length !== 0)
        || !(indices instanceof Uint32Array) || !(levels instanceof Uint16Array)
        || !(positions instanceof Uint32Array) || !(setSizes instanceof Uint32Array)
        || indices.length < count || levels.length < count || positions.length < count || setSizes.length < count)
        throw new RangeError("editor hierarchy projection input is invalid");
    state.included.fill(0);
    state.visible.fill(0);
    if (filter.length === 0) {
        for (let index = 0; index < count; index += 1) {
            const parent = state.parents[index]!;
            state.visible[index] = parent < 0 || (state.visible[parent] === 1 && state.expanded[parent] === 1) ? 1 : 0;
        }
    }
    else {
        const query = filter.toLocaleLowerCase();
        for (let index = 0; index < count; index += 1) {
            if (!state.labels[index]!.toLocaleLowerCase().includes(query))
                continue;
            let cursor = index;
            while (cursor >= 0 && state.included[cursor] === 0) {
                state.included[cursor] = 1;
                cursor = state.parents[cursor]!;
            }
        }
        state.visible.set(state.included);
    }
    let outputCount = 0, rootCount = 0;
    for (let index = 0; index < count; index += 1)
        if (state.parents[index] === -1)
            rootCount += 1;
    for (let index = 0; index < count; index += 1) {
        if (state.visible[index] === 0)
            continue;
        const parent = state.parents[index]!;
        indices[outputCount] = index;
        levels[outputCount] = state.levels[index]!;
        positions[outputCount] = state.siblingPositions[index]!;
        setSizes[outputCount] = parent < 0 ? rootCount : state.childCounts[parent]!;
        outputCount += 1;
    }
    return outputCount;
}
/** AX-EDT-004 */
export function selectEditorHierarchyNode(hierarchy: EditorHierarchy, nodeIndex: number): number {
    const state = requireEditorHierarchy(hierarchy);
    if (!Number.isInteger(nodeIndex) || nodeIndex < -1 || nodeIndex >= state.parents.length)
        throw new RangeError("editor hierarchy selection is invalid");
    if (state.selected !== nodeIndex || (nodeIndex >= 0 && state.focused !== nodeIndex)) {
        state.selected = nodeIndex;
        if (nodeIndex >= 0)
            state.focused = nodeIndex;
        state.generation += 1;
    }
    return state.selected;
}
/** AX-EDT-005 */
export function moveEditorHierarchyFocus(hierarchy:
EditorHierarchy, visibleIndices: Uint32Array, visibleCount: number, command: EditorHierarchyCommand): number {
    const state = requireEditorHierarchy(hierarchy);
    const commands: readonly string[] = ["previous", "next", "first", "last", "parent", "child", "activate"];
    if (!(visibleIndices instanceof Uint32Array) || !Number.isInteger(visibleCount) || visibleCount < 0
        || visibleCount > visibleIndices.length || visibleCount > state.parents.length || !commands.includes(command))
        throw new RangeError("editor hierarchy focus input is invalid");
    let currentPosition = -1, previous = -1;
    for (let position = 0; position < visibleCount; position += 1) {
        const node = visibleIndices[position]!;
        if (node >= state.parents.length || node <= previous)
            throw new RangeError("editor hierarchy projection is invalid");
        if (node === state.focused)
            currentPosition = position;
        previous = node;
    }
    if (visibleCount === 0)
        return -1;
    if (currentPosition < 0)
        currentPosition = 0;
    let targetPosition = currentPosition;
    if (command === "previous")
        targetPosition = Math.max(0, currentPosition - 1);
    else if (command === "next")
        targetPosition = Math.min(visibleCount - 1, currentPosition + 1);
    else if (command === "first")
        targetPosition = 0;
    else if (command === "last")
        targetPosition = visibleCount - 1;
    else if (command === "parent") {
        const parent = state.parents[visibleIndices[currentPosition]!]!;
        for (let position = currentPosition - 1; position >= 0; position -= 1)
            if (visibleIndices[position] === parent) {
                targetPosition = position;
                break;
            }
    }
    else if (command === "child") {
        const current = visibleIndices[currentPosition]!;
        if (currentPosition + 1 < visibleCount && state.parents[visibleIndices[currentPosition + 1]!] === current)
            targetPosition = currentPosition + 1;
    }
    const target = visibleIndices[targetPosition]!;
    if (state.focused !== target) {
        state.focused = target;
        state.generation += 1;
    }
    if (command === "activate" && state.selected !== target) {
        state.selected = target;
        state.generation += 1;
    }
    return target;
}
