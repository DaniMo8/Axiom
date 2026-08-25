import type { DecodedGltfScene } from "../assets/glb-scene.ts";
import { createEditorDocumentSession, destroyEditorDocumentSession, setEditorPlayModePaused,
startEditorPlayMode, stopEditorPlayMode, type EditorDocumentMode, type EditorDocumentSession } from "../editor/editor-document-session.ts";
import { moveEditorHierarchyFocus, projectEditorHierarchy, selectEditorHierarchyNode, setEditorHierarchyExpanded } from "../editor/editor-hierarchy.ts";
import { beginEditorTransform, cancelEditorTransform,
commitEditorTransform, createEditorTransformHistory, destroyEditorTransformHistory, previewEditorTranslation as previewTransformTranslation,
readEditorTranslation, redoEditorTransform, undoEditorTransform, type EditorTransformHistory } from "../editor/editor-transform-history.ts";
export interface EditorShellCallbacks {
    readonly modeChanged: (mode: EditorDocumentMode) => void;
    readonly selectionChanged: (nodeIndex: number) => void;
    readonly translationChanged: (nodeIndex: number, x: number, y: number, z: number) => void;
}
export interface EditorShell {
    readonly session: EditorDocumentSession;
    readonly scene: DecodedGltfScene;
    readonly visibleCount: number;
    readonly selectedNode: number;
    readonly mode: EditorDocumentMode;
    readonly closed: boolean;
}
interface ShellSession {
    session: EditorDocumentSession;
    indices: Uint32Array;
    levels: Uint16Array;
    positions: Uint32Array;
    setSizes: Uint32Array;
    hasChildren: Uint8Array;
    expanded: Uint8Array;
    nodeMap: Uint32Array;
    sourceToHierarchy: Int32Array;
    parents: Int32Array;
    transformHistory: EditorTransformHistory;
    transformOut: Float32Array;
}
interface ShellState extends ShellSession {
    readonly root: Document;
    readonly callbacks: EditorShellCallbacks;
    readonly play: HTMLButtonElement;
    readonly pause: HTMLButtonElement;
    readonly stop: HTMLButtonElement;
    readonly filter: HTMLInputElement;
    readonly tree: HTMLElement;
    readonly inspector: readonly [
        HTMLElement,
        HTMLElement,
        HTMLElement,
        HTMLElement,
        HTMLElement
    ];
    readonly status: HTMLOutputElement;
    readonly transformInputs: readonly [
        HTMLInputElement,
        HTMLInputElement,
        HTMLInputElement
    ];
    readonly snap: HTMLInputElement;
    readonly undo: HTMLButtonElement;
    readonly redo: HTMLButtonElement;
    scene: DecodedGltfScene;
    visibleCount: number;
    closed: boolean;
    readonly onPlay: () => void;
    readonly onPause: () => void;
    readonly onStop: () => void;
    readonly onFilter: () => void;
    readonly onTreeClick: (event: MouseEvent) => void;
    readonly onTreeKey: (event: KeyboardEvent) => void;
    readonly onTransformChange: () => void;
    readonly onUndo: () => void;
    readonly onRedo: () => void;
    readonly onShortcut: (event: KeyboardEvent) => void;
}
const shellStates = new WeakMap<EditorShell, ShellState>();
function requireEditorShell(shell: EditorShell): ShellState {
    const state = shellStates.get(shell);
    if (state === undefined || state.closed || !Object.isFrozen(shell))
        throw new TypeError("editor shell is closed or foreign");
    return state;
}
function createEditorShellSession(scene: DecodedGltfScene): ShellSession {
    if (!Array.isArray(scene.nodes) || scene.nodes.length < 1 || scene.nodes.length > 4096)
        throw new RangeError("editor scene node count is invalid");
    const count = scene.nodes.length, children = Array.from({ length: count }, () => [] as number[]), roots: number[] = [];
    for (let index = 0; index < count; index += 1) {
        const parent = scene.nodes[index]!.parent;
        if (!Number.isInteger(parent) || parent < -1 || parent >= count || parent === index)
            throw new RangeError("editor scene topology is invalid");
        if (parent < 0)
            roots.push(index);
        else
            children[parent]!.push(index);
    }
    const nodeMap = new Uint32Array(count), stack = roots.slice().reverse();
    let orderedCount = 0;
    while (stack.length > 0) {
        const original = stack.pop()!;
        nodeMap[orderedCount++] = original;
        const ownedChildren = children[original]!;
        for (let index = ownedChildren.length - 1; index >= 0; index -= 1)
            stack.push(ownedChildren[index]!);
    }
    if (orderedCount !== count)
        throw new RangeError("editor scene topology contains a cycle");
    const parents = new Int32Array(count), labels = new Array<string>(count), components = new Float32Array(count * 16), translations
    = new Float32Array(count * 3), hasChildren = new Uint8Array(count), expanded = new Uint8Array(count), originalToOrder = new Int32Array(count);
    originalToOrder.fill(-1);
    for (let index = 0; index < count; index += 1)
        originalToOrder[nodeMap[index]!] = index;
    for (let index = 0; index < count; index += 1) {
        const original = nodeMap[index]!;
        const sceneNode: DecodedGltfScene["nodes"][number] = scene.nodes[original]!;
        const orderedParent = sceneNode.parent < 0 ? -1 : originalToOrder[sceneNode.parent]!;
        parents[index] = orderedParent;
        if (orderedParent < 0)
            expanded[index] = 1;
        if (orderedParent >= 0)
            hasChildren[orderedParent] = 1;
        const traits = `${sceneNode.mesh >= 0 ? " · Mesh" : ""}${sceneNode.skin >= 0 ? " · Skin" : ""}`;
        labels[index] = `Node ${original}${traits}`;
        components.set(sceneNode.localMatrix, index * 16);
        translations.set(sceneNode.translation, index * 3);
    }
    return { session: createEditorDocumentSession(parents, labels, components, 256), indices: new Uint32Array(count),
        levels: new Uint16Array(count), positions: new Uint32Array(count), setSizes: new Uint32Array(count),
        hasChildren, expanded, nodeMap, sourceToHierarchy: originalToOrder, parents,
        transformHistory: createEditorTransformHistory(translations, 512), transformOut: new Float32Array(3) };
}
function syncEditorTransformControls(state: ShellState): void {
    const selected = state.session.hierarchy.selectedNode, enabled = selected >= 0 && state.session.mode === "edit";
    if (selected >= 0) {
        readEditorTranslation(state.transformHistory, selected, state.transformOut);
        for (let axis = 0; axis < 3; axis += 1)
            state.transformInputs[axis]!.value = String(state.transformOut[axis]);
        state.inspector[4].textContent = `${state.transformOut[0]!.toFixed(3)}, ${state.transformOut[1]!.toFixed(3)}, ${state.transformOut[2]!.toFixed(3)}`;
    }
    else
        for (const input of state.transformInputs)
            input.value = "";
    for (const input of state.transformInputs)
        input.disabled = !enabled;
    state.undo.disabled = state.session.mode !== "edit" || state.transformHistory.undoCount === 0;
    state.redo.disabled = state.session.mode !== "edit" || state.transformHistory.redoCount === 0;
}
function publishEditorTransformChange(state: ShellState, hierarchyNode: number): void {
    readEditorTranslation(state.transformHistory, hierarchyNode, state.transformOut);
    state.callbacks.translationChanged(state.nodeMap[hierarchyNode]!, state.transformOut[0]!, state.transformOut[1]!, state.transformOut[2]!);
}
function syncEditorInspector(state: ShellState): void {
    const selected = state.session.hierarchy.selectedNode;
    if (selected < 0) {
        state.inspector[0].textContent = "No selection";
        for (let index = 1; index < state.inspector.length; index += 1)
            state.inspector[index]!.textContent = "—";
        syncEditorTransformControls(state);
        return;
    }
    const original = state.nodeMap[selected]!, node = state.scene.nodes[original]!;
    state.inspector[0].textContent = state.session.hierarchy.labels[selected]!;
    state.inspector[1].textContent = node.parent < 0 ? "Root" : `Node ${node.parent}`;
    state.inspector[2].textContent = node.mesh < 0 ? "None" : String(node.mesh);
    state.inspector[3].textContent = node.skin < 0 ? "None" : String(node.skin);
    state.inspector[4].textContent = `${node.translation[0]!.toFixed(3)}, ${node.translation[1]!.toFixed(3)}, ${node.translation[2]!.toFixed(3)}`;
    syncEditorTransformControls(state);
}
function renderEditorHierarchy(state: ShellState): void {
    state.visibleCount = projectEditorHierarchy(state.session.hierarchy, state.filter.value, state.indices, state.levels, state.positions, state.setSizes);
    const fragment = state.root.createDocumentFragment(), selected = state.session.hierarchy.selectedNode, focused = state.session.hierarchy.focusedNode;
    for (let position = 0; position < state.visibleCount; position += 1) {
        const nodeIndex = state.indices[position]!, row = state.root.createElement("div");
        row.className = "tree-row";
        row.id = `scene-node-${nodeIndex}`;
        row.dataset["node"] = String(nodeIndex);
        row.dataset["focused"] = String(nodeIndex === focused);
        row.setAttribute("role", "treeitem");
        row.setAttribute("aria-level", String(state.levels[position]));
        row.setAttribute("aria-posinset", String(state.positions[position]));
        row.setAttribute("aria-setsize", String(state.setSizes[position]));
        row.setAttribute("aria-selected", String(nodeIndex === selected));
        if (state.hasChildren[nodeIndex] === 1)
            row.setAttribute("aria-expanded", String(state.expanded[nodeIndex] === 1));
        row.tabIndex = nodeIndex === focused || (focused < 0 && position === 0) ? 0 : -1;
        row.style.paddingInlineStart = `${7 + Math.min(12, state.levels[position]! - 1) * 12}px`;
        row.textContent = `${state.hasChildren[nodeIndex] === 1 ? "▸ " : "· "}${state.session.hierarchy.labels[nodeIndex]}`;
        fragment.append(row);
    }
    state.tree.replaceChildren(fragment);
    state.tree.setAttribute("aria-activedescendant", focused >= 0 ? `scene-node-${focused}` : "");
}
function setEditorShellMode(state: ShellState, mode: EditorDocumentMode): void {
    try {
        if (mode === "play")
            startEditorPlayMode(state.session);
        else if (mode === "paused")
            setEditorPlayModePaused(state.session, true);
        else
            stopEditorPlayMode(state.session);
        state.callbacks.modeChanged(mode);
        state.status.textContent = mode === "edit" ? "Edit mode — Play changes discarded" : mode === "paused" ? "Play mode paused" : "Isolated Play mode";
    }
    catch (error) {
        stopEditorPlayMode(state.session);
        state.status.textContent = `Mode change failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
    const current = state.session.mode;
    state.play.disabled = current === "play";
    state.pause.disabled = current === "edit";
    state.stop.disabled = current === "edit";
    state.play.setAttribute("aria-pressed", String(current === "play"));
    state.pause.setAttribute("aria-pressed", String(current === "paused"));
    state.stop.setAttribute("aria-pressed", String(current === "edit"));
    syncEditorTransformControls(state);
}
/** AX-APP-028 */
export function setEditorShellTranslation(shell: EditorShell, x: number, y: number, z: number, snapStep: number): boolean {
    const state = requireEditorShell(shell), node = state.session.hierarchy.selectedNode;
    if (state.session.mode !== "edit" || node < 0)
        throw new TypeError("editor translation requires an edit selection");
    beginEditorTransform(state.transformHistory, node);
    try {
        previewTransformTranslation(state.transformHistory, x, y, z, snapStep, state.transformOut);
        const changed = commitEditorTransform(state.transformHistory);
        if (changed)
            publishEditorTransformChange(state, node);
        syncEditorTransformControls(state);
        return changed;
    }
    catch (error) {
        if (state.transformHistory.transactionActive)
            cancelEditorTransform(state.transformHistory);
        else if (state.transformHistory.undoCount > 0)
            undoEditorTransform(state.transformHistory);
        syncEditorTransformControls(state);
        throw error;
    }
}
/** AX-APP-029 */
export function undoEditorShellTransform(shell: EditorShell): number {
    const state = requireEditorShell(shell);
    if (state.session.mode !== "edit")
        throw new TypeError("editor transform undo requires edit mode");
    const node = undoEditorTransform(state.transformHistory);
    if (node < 0)
        return -1;
    try {
        publishEditorTransformChange(state, node);
    }
    catch (error) {
        redoEditorTransform(state.transformHistory);
        throw error;
    }
    syncEditorTransformControls(state);
    return state.nodeMap[node]!;
}
/** AX-APP-030 */
export function redoEditorShellTransform(shell: EditorShell): number {
    const state = requireEditorShell(shell);
    if (state.session.mode !== "edit")
        throw new TypeError("editor transform redo requires edit mode");
    const node = redoEditorTransform(state.transformHistory);
    if (node < 0)
        return -1;
    try {
        publishEditorTransformChange(state, node);
    }
    catch (error) {
        undoEditorTransform(state.transformHistory);
        throw error;
    }
    syncEditorTransformControls(state);
    return state.nodeMap[node]!;
}
/** AX-APP-031 */
export function readEditorShellTranslation(shell: EditorShell, sourceNode: number, out: Float32Array): Float32Array {
    const state = requireEditorShell(shell);
    if (!Number.isInteger(sourceNode) || sourceNode < 0 || sourceNode >= state.sourceToHierarchy.length)
        throw new RangeError("editor source node is invalid");
    return readEditorTranslation(state.transformHistory, state.sourceToHierarchy[sourceNode]!, out);
}
/** AX-APP-034 */
export function selectEditorShellSourceNode(shell: EditorShell, sourceNode: number): void {
    const state = requireEditorShell(shell);
    if (state.session.mode !== "edit")
        throw new TypeError("viewport selection requires edit mode");
    if (!Number.isInteger(sourceNode) || sourceNode < 0 || sourceNode >= state.sourceToHierarchy.length)
        throw new RangeError("editor source node is invalid");
    state.callbacks.selectionChanged(sourceNode);
    const node = state.sourceToHierarchy[sourceNode]!;
    state.filter.value = "";
    for (let parent = state.parents[node]!; parent >= 0; parent = state.parents[parent]!) {
        setEditorHierarchyExpanded(state.session.hierarchy, parent, true);
        state.expanded[parent] = 1;
    }
    selectEditorHierarchyNode(state.session.hierarchy, node);
    syncEditorInspector(state);
    renderEditorHierarchy(state);
    state.root.getElementById(`scene-node-${node}`)?.focus();
}
/** AX-APP-042 */
export function beginEditorShellTransformPreview(shell: EditorShell): number {
    const state = requireEditorShell(shell), node = state.session.hierarchy.selectedNode;
    if (state.session.mode !== "edit" || node < 0)
        throw new TypeError("transform preview requires an edit selection");
    beginEditorTransform(state.transformHistory, node);
    return state.nodeMap[node]!;
}
/** AX-APP-043 */
export function previewEditorShellTranslation(shell: EditorShell, x: number, y: number, z: number, snapStep: number): void {
    const state = requireEditorShell(shell), node = state.session.hierarchy.selectedNode;
    if (state.session.mode !== "edit" || node < 0 || !state.transformHistory.transactionActive)
        throw new TypeError("transform preview is inactive");
    previewTransformTranslation(state.transformHistory, x, y, z, snapStep, state.transformOut);
    try {
        publishEditorTransformChange(state, node);
    }
    catch (error) {
        cancelEditorTransform(state.transformHistory);
        try {
            publishEditorTransformChange(state, node);
        }
        catch { /* Preserve the initiating callback error. */ }
        syncEditorTransformControls(state);
        throw error;
    }
    syncEditorTransformControls(state);
}
/** AX-APP-044 */
export function commitEditorShellTransformPreview(shell: EditorShell): boolean {
    const state = requireEditorShell(shell);
    if (state.session.mode !== "edit" || !state.transformHistory.transactionActive)
        throw new TypeError("transform preview is inactive");
    const changed = commitEditorTransform(state.transformHistory);
    syncEditorTransformControls(state);
    return changed;
}
/** AX-APP-045 */
export function cancelEditorShellTransformPreview(shell: EditorShell): void {
    const state = requireEditorShell(shell), node = state.session.hierarchy.selectedNode;
    if (state.session.mode !== "edit" || node < 0 || !state.transformHistory.transactionActive)
        throw new TypeError("transform preview is inactive");
    cancelEditorTransform(state.transformHistory);
    try {
        publishEditorTransformChange(state, node);
    }
    finally {
        syncEditorTransformControls(state);
    }
}
/** AX-APP-025 */
export function initializeEditorShell(root: Document, scene: DecodedGltfScene, callbacks: EditorShellCallbacks): EditorShell {
    if (!(root instanceof Document) || !Object.isFrozen(callbacks) || typeof callbacks.modeChanged !== "function"
        || typeof callbacks.selectionChanged !== "function" || typeof callbacks.translationChanged !== "function")
        throw new TypeError("editor shell input is invalid");
    const play = root.querySelector<HTMLButtonElement>("#editor-play"), pause = root.querySelector<HTMLButtonElement>("#editor-pause"),
    stop = root.querySelector<HTMLButtonElement>("#editor-stop"), filter = root.querySelector<HTMLInputElement>("#hierarchy-filter"),
    tree = root.querySelector<HTMLElement>("#scene-hierarchy"), status = root.querySelector<HTMLOutputElement>("#editor-status");
    const inspectorName = root
        .getElementById("inspector-name"),
        inspectorParent = root.getElementById("inspector-parent"), inspectorMesh = root.getElementById("inspector-mesh"),
        inspectorSkin = root.getElementById("inspector-skin"), inspectorTranslation = root.getElementById("inspector-translation");
    const transformX = root.querySelector<HTMLInputElement>("#inspector-x"), transformY = root.querySelector<HTMLInputElement>("#inspector-y"),
    transformZ = root.querySelector<HTMLInputElement>("#inspector-z"), snap = root.querySelector<HTMLInputElement>("#transform-snap"),
    undo = root.querySelector<HTMLButtonElement>("#transform-undo"), redo = root.querySelector<HTMLButtonElement>("#transform-redo");
    if (play === null || pause === null || stop === null || filter === null || tree === null || status === null
        || inspectorName === null || inspectorParent === null || inspectorMesh === null || inspectorSkin === null
        || inspectorTranslation === null || transformX === null || transformY === null || transformZ === null || snap === null
        || undo === null || redo === null)
        throw new Error("editor shell controls are missing");
    const inspector: ShellState["inspector"] = [inspectorName, inspectorParent, inspectorMesh, inspectorSkin, inspectorTranslation];
    const owned = createEditorShellSession(scene);
    let facade: EditorShell;
    const state = { ...owned, root, callbacks, play, pause, stop, filter, tree,
        inspector, status, transformInputs: [transformX, transformY, transformZ], snap, undo, redo,
        scene, visibleCount: 0, closed: false,
        onPlay: () => setEditorShellMode(state, "play"), onPause: () => setEditorShellMode(state, "paused"),
        onStop: () => setEditorShellMode(state, "edit"), onFilter: () => renderEditorHierarchy(state),
        onTreeClick: (event: MouseEvent) => {
            const target = event.target, row = target instanceof Element ? target.closest<HTMLElement>("[data-node]") : null;
            if (row === null || !state.tree.contains(row))
                return;
            const node = Number(row.dataset["node"]);
            selectEditorHierarchyNode(state.session.hierarchy, node);
            try {
                state.callbacks.selectionChanged(state.nodeMap[node]!);
            }
            catch (error) {
                state.status.textContent = `Selection failed: ${error instanceof Error ? error.message : "unknown error"}`;
            }
            syncEditorInspector(state);
            renderEditorHierarchy(state);
            state.root.getElementById(`scene-node-${node}`)?.focus();
        },
        onTreeKey: (event: KeyboardEvent) => {
            const command = event.key === "ArrowUp" ? "previous" : event.key === "ArrowDown" ? "next"
                : event.key === "Home" ? "first" : event.key === "End" ? "last" : event.key === "Enter" || event.key === " " ? "activate" : null;
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                const node = state.session.hierarchy.focusedNode < 0 ? state.indices[0]! : state.session.hierarchy.focusedNode;
                const changed = setEditorHierarchyExpanded(state.session.hierarchy, node, event.key === "ArrowRight");
                if (changed)
                    state.expanded[node] = event.key === "ArrowRight" ? 1 : 0;
                if (!changed)
                    moveEditorHierarchyFocus(state.session.hierarchy, state.indices, state.visibleCount, event.key === "ArrowRight" ? "child" : "parent");
            }
            else if (command !== null) {
                const node = moveEditorHierarchyFocus(state.session.hierarchy, state.indices, state.visibleCount, command);
                if (command === "activate" && node >= 0) {
                    try {
                        state.callbacks.selectionChanged(state.nodeMap[node]!);
                    }
                    catch (error) {
                        state.status.textContent = `Selection failed: ${error instanceof Error ? error.message : "unknown error"}`;
                    }
                    syncEditorInspector(state);
                }
            }
            else
                return;
            event.preventDefault();
            renderEditorHierarchy(state);
            const focused = state.session.hierarchy.focusedNode;
            if (focused >= 0)
                state.root.getElementById(`scene-node-${focused}`)?.focus();
        },
        onTransformChange: () => {
            const values = state.transformInputs.map(input => input.valueAsNumber), step = state.snap.valueAsNumber;
            if (values.some(value => !Number.isFinite(value)) || !Number.isFinite(step)) {
                state.status.textContent = "Translation requires finite X, Y, Z, and snap values";
                return;
            }
            try {
                setEditorShellTranslation(facade, values[0]!, values[1]!, values[2]!, step);
                state.status.textContent = "Translation updated";
            }
            catch (error) {
                state.status.textContent = `Translation failed: ${error instanceof Error ? error.message : "unknown error"}`;
            }
        },
        onUndo: () => {
            try {
                undoEditorShellTransform(facade);
            }
            catch (error) {
                state.status.textContent = `Undo failed: ${error instanceof Error ? error.message : "unknown error"}`;
            }
        },
        onRedo: () => {
            try {
                redoEditorShellTransform(facade);
            }
            catch (error) {
                state.status.textContent = `Redo failed: ${error instanceof Error ? error.message : "unknown error"}`;
            }
        },
        onShortcut: (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey) || event.key.toLocaleLowerCase() !== "z"
                || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)
                return;
            event.preventDefault();
            if (event.shiftKey)
                state.onRedo();
            else
                state.onUndo();
        },
    } satisfies ShellState;
    facade = Object.freeze(Object.defineProperties({}, {
        session: { enumerable: true, get: () => state.session }, scene: { enumerable: true, get: () => state.scene },
        visibleCount: { enumerable: true, get: () => state.visibleCount },
        selectedNode: { enumerable: true, get: () => state.session.hierarchy.selectedNode < 0 ? -1
                : state.nodeMap[state.session.hierarchy.selectedNode]! },
        mode: { enumerable: true, get: () => state.session.mode }, closed: { enumerable: true, get: () => state.closed },
    })) as EditorShell;
    shellStates.set(facade, state);
    play.addEventListener("click", state.onPlay);
    pause.addEventListener("click", state.onPause);
    stop.addEventListener("click", state.onStop);
    filter.addEventListener("input", state.onFilter);
    tree.addEventListener("click", state.onTreeClick);
    tree.addEventListener("keydown", state.onTreeKey);
    for (const input of state.transformInputs)
        input.addEventListener("change", state.onTransformChange);
    undo.addEventListener("click", state.onUndo);
    redo.addEventListener("click", state.onRedo);
    root.addEventListener("keydown", state.onShortcut);
    renderEditorHierarchy(state);
    syncEditorInspector(state);
    setEditorShellMode(state, "edit");
    return facade;
}
/** AX-APP-026 */
export function replaceEditorShellScene(shell: EditorShell, scene: DecodedGltfScene): void {
    const state = requireEditorShell(shell), replacement = createEditorShellSession(scene), prior = state.session, priorTransforms = state.transformHistory;
    Object.assign(state, replacement);
    state.scene = scene;
    state.filter.value = "";
    state.visibleCount = 0;
    destroyEditorDocumentSession(prior);
    destroyEditorTransformHistory(priorTransforms);
    renderEditorHierarchy(state);
    syncEditorInspector(state);
    setEditorShellMode(state, "edit");
}
/** AX-APP-027 */
export function destroyEditorShell(shell: EditorShell): void {
    const state = shellStates.get(shell);
    if (state === undefined || !Object.isFrozen(shell))
        throw new TypeError("editor shell is foreign");
    if (!state.closed) {
        state.play.removeEventListener("click", state.onPlay);
        state.pause.removeEventListener("click", state.onPause);
        state.stop.removeEventListener("click", state.onStop);
        state.filter.removeEventListener("input", state.onFilter);
        state.tree.removeEventListener("click", state.onTreeClick);
        state.tree.removeEventListener("keydown", state.onTreeKey);
        for (const input of state.transformInputs)
            input.removeEventListener("change", state.onTransformChange);
        state.undo.removeEventListener("click", state.onUndo);
        state.redo.removeEventListener("click", state.onRedo);
        state.root.removeEventListener("keydown", state.onShortcut);
        destroyEditorDocumentSession(state.session);
        destroyEditorTransformHistory(state.transformHistory);
        state.tree.replaceChildren();
        state.closed = true;
    }
}
