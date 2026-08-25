export interface EditorTransformHistory {
    readonly nodeCount: number;
    readonly capacity: number;
    readonly undoCount: number;
    readonly redoCount: number;
    readonly transactionActive: boolean;
    readonly generation: number;
    readonly closed: boolean;
}
interface TransformState {
    translations: Float32Array | null;
    nodes: Uint32Array | null;
    before: Float32Array | null;
    after: Float32Array | null;
    readonly capacity: number;
    start: number;
    count: number;
    cursor: number;
    activeNode: number;
    readonly activeBefore: Float32Array;
    generation: number;
    closed: boolean;
}
const transformStates = new WeakMap<EditorTransformHistory, TransformState>();
function requireEditorTransformHistory(history: EditorTransformHistory): TransformState {
    const state = transformStates.get(history);
    if (state === undefined || state.closed || state.translations === null || state.nodes === null
        || state.before === null || state.after === null || !Object.isFrozen(history))
        throw new TypeError("editor transform history is closed or foreign");
    return state;
}
/** AX-EDT-017 */
export function createEditorTransformHistory(translations: Float32Array, capacity: number): EditorTransformHistory {
    if (!(translations instanceof Float32Array) || translations.length < 3 || translations.length > 300000
        || translations.length % 3 !== 0 || !Number.isInteger(capacity) || capacity < 1 || capacity > 4096)
        throw new RangeError("editor transform history input is invalid");
    for (let index = 0; index < translations.length; index += 1)
        if (!Number.isFinite(translations[index]))
            throw new RangeError("editor translation is non-finite");
    const state: TransformState = { translations: translations.slice(), nodes: new Uint32Array(capacity),
        before: new Float32Array(capacity * 3), after: new Float32Array(capacity * 3), capacity,
        start: 0, count: 0, cursor: 0, activeNode: -1, activeBefore: new Float32Array(3), generation: 0, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, {
        nodeCount: { enumerable: true, value: translations.length / 3 }, capacity: { enumerable: true, value: capacity },
        undoCount: { enumerable: true, get: () => state.cursor }, redoCount: { enumerable: true, get: () => state.count - state.cursor },
        transactionActive: { enumerable: true, get: () => state.activeNode >= 0 },
        generation: { enumerable: true, get: () => state.generation }, closed: { enumerable: true, get: () => state.closed },
    })) as EditorTransformHistory;
    transformStates.set(facade, state);
    return facade;
}
/** AX-EDT-018 */
export function beginEditorTransform(history: EditorTransformHistory, nodeIndex: number): void {
    const state = requireEditorTransformHistory(history), translations = state.translations!;
    if (state.activeNode >= 0 || !Number.isInteger(nodeIndex) || nodeIndex < 0 || nodeIndex * 3 >= translations.length)
        throw new RangeError("editor transform transaction input is invalid");
    state.activeNode = nodeIndex;
    state.activeBefore.set(translations.subarray(nodeIndex * 3, nodeIndex * 3 + 3));
}
/** AX-EDT-019 */
export function previewEditorTranslation(history: EditorTransformHistory, x: number, y: number, z: number, snapStep: number, out: Float32Array): Float32Array {
    const state = requireEditorTransformHistory(history);
    if (state.activeNode < 0 || !Number.isFinite(x) || x < -1e9 || x > 1e9 || !Number.isFinite(y) || y < -1e9
        || y > 1e9 || !Number.isFinite(z) || z < -1e9 || z > 1e9 || !Number.isFinite(snapStep) || snapStep < 0
        || snapStep > 1e6 || snapStep > 0 && snapStep < 1e-6 || !(out instanceof Float32Array) || out.length < 3)
        throw new RangeError("editor transform preview input is invalid");
    const translations = state.translations!, offset = state.activeNode * 3;
    const valueX = Math.fround(snapStep === 0 ? x : Math.round(x / snapStep) * snapStep) || 0;
    const valueY = Math.fround(snapStep === 0 ? y : Math.round(y / snapStep) * snapStep) || 0;
    const valueZ = Math.fround(snapStep === 0 ? z : Math.round(z / snapStep) * snapStep) || 0;
    if (translations[offset] !== valueX || translations[offset + 1] !== valueY || translations[offset + 2] !== valueZ) {
        translations[offset] = valueX;
        translations[offset + 1] = valueY;
        translations[offset + 2] = valueZ;
        state.generation += 1;
    }
    out[0] = valueX;
    out[1] = valueY;
    out[2] = valueZ;
    return out;
}
/** AX-EDT-020 */
export function commitEditorTransform(history: EditorTransformHistory): boolean {
    const state = requireEditorTransformHistory(history);
    if (state.activeNode < 0)
        throw new TypeError("editor transform transaction is inactive");
    const translations = state.translations!, node = state.activeNode, offset = node * 3;
    const changed = translations[offset] !== state.activeBefore[0] || translations[offset + 1] !== state.activeBefore[1]
        || translations[offset + 2] !== state.activeBefore[2];
    state.activeNode = -1;
    if (!changed)
        return false;
    state.count = state.cursor;
    let slot: number;
    if (state.count === state.capacity) {
        slot = state.start;
        state.start = (state.start + 1) % state.capacity;
    }
    else {
        slot = (state.start + state.count) % state.capacity;
        state.count += 1;
    }
    state.cursor = state.count;
    state.nodes![slot] = node;
    state.before!.set(state.activeBefore, slot * 3);
    state.after!.set(translations.subarray(offset, offset + 3), slot * 3);
    return true;
}
/** AX-EDT-021 */
export function cancelEditorTransform(history: EditorTransformHistory): void {
    const state = requireEditorTransformHistory(history);
    if (state.activeNode < 0)
        throw new TypeError("editor transform transaction is inactive");
    const offset = state.activeNode * 3, translations = state.translations!;
    if (translations[offset] !== state.activeBefore[0] || translations[offset + 1] !== state.activeBefore[1]
        || translations[offset + 2] !== state.activeBefore[2]) {
        translations.set(state.activeBefore, offset);
        state.generation += 1;
    }
    state.activeNode = -1;
}
/** AX-EDT-022 */
export function undoEditorTransform(history: EditorTransformHistory): number {
    const state = requireEditorTransformHistory(history);
    if (state.activeNode >= 0)
        throw new TypeError("editor transform transaction is active");
    if (state.cursor === 0)
        return -1;
    const slot = (state.start + state.cursor - 1) % state.capacity, node = state.nodes![slot]!;
    state.translations!.set(state.before!.subarray(slot * 3, slot * 3 + 3), node * 3);
    state.cursor -= 1;
    state.generation += 1;
    return node;
}
/** AX-EDT-023 */
export function redoEditorTransform(history: EditorTransformHistory): number {
    const state = requireEditorTransformHistory(history);
    if (state.activeNode >= 0)
        throw new TypeError("editor transform transaction is active");
    if (state.cursor === state.count)
        return -1;
    const slot = (state.start + state.cursor) % state.capacity, node = state.nodes![slot]!;
    state.translations!.set(state.after!.subarray(slot * 3, slot * 3 + 3), node * 3);
    state.cursor += 1;
    state.generation += 1;
    return node;
}
/** AX-EDT-024 */
export function readEditorTranslation(history: EditorTransformHistory, nodeIndex: number, out: Float32Array): Float32Array {
    const state = requireEditorTransformHistory(history), translations = state.translations!;
    if (!Number.isInteger(nodeIndex) || nodeIndex < 0 || nodeIndex * 3 >= translations.length
        || !(out instanceof Float32Array) || out.length < 3)
        throw new RangeError("editor translation read input is invalid");
    out.set(translations.subarray(nodeIndex * 3, nodeIndex * 3 + 3));
    return out;
}
/** AX-EDT-025 */
export function destroyEditorTransformHistory(history: EditorTransformHistory): void {
    const state = transformStates.get(history);
    if (state === undefined || !Object.isFrozen(history))
        throw new TypeError("editor transform history is foreign");
    if (!state.closed) {
        state.translations = null;
        state.nodes = null;
        state.before = null;
        state.after = null;
        state.activeNode = -1;
        state.count = 0;
        state.cursor = 0;
        state.closed = true;
    }
}
