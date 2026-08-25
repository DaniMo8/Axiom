import { createEditorHierarchy, type EditorHierarchy } from "./editor-hierarchy.ts";
import { createPlayComponentFork,
destroyPlayComponentFork, readPlayComponentValue, writePlayComponentValue, type PlayComponentFork } from "./play-component-fork.ts";
export type EditorDocumentMode = "edit" | "play" | "paused";
export interface EditorDocumentSession {
    readonly hierarchy: EditorHierarchy;
    readonly componentLength: number;
    readonly mode: EditorDocumentMode;
    readonly playTouchedPages: number;
    readonly playTouchedBytes: number;
    readonly generation: number;
    readonly closed: boolean;
}
interface SessionState {
    authoring: Float32Array | null;
    playFork: PlayComponentFork | null;
    readonly pageSize: number;
    mode: EditorDocumentMode;
    generation: number;
    closed: boolean;
}
const sessionStates = new WeakMap<EditorDocumentSession, SessionState>();
function requireEditorDocumentSession(session: EditorDocumentSession): SessionState {
    const state = sessionStates.get(session);
    if (state === undefined || state.closed || state.authoring === null || !Object.isFrozen(session))
        throw new TypeError("editor document session is closed or foreign");
    return state;
}
/** AX-EDT-010 */
export function createEditorDocumentSession(parents:
Int32Array, labels: readonly string[], authoringComponents: Float32Array, playPageSize: number): EditorDocumentSession {
    if (!(authoringComponents instanceof Float32Array) || authoringComponents.length < 1
        || authoringComponents.length > 12000000 || !Number.isInteger(playPageSize) || playPageSize < 16
        || playPageSize > 4096 || (playPageSize & (playPageSize - 1)) !== 0)
        throw new RangeError("editor document session input is invalid");
    for (let index = 0; index < authoringComponents.length; index += 1)
        if (!Number.isFinite(authoringComponents[index]))
            throw new RangeError("authoring component is non-finite");
    const hierarchy = createEditorHierarchy(parents, labels), authoring = authoringComponents.slice();
    const state: SessionState = { authoring, playFork: null, pageSize: playPageSize,
        mode: "edit", generation: 0, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, {
        hierarchy: { enumerable: true, value: hierarchy }, componentLength: { enumerable: true, value: authoring.length },
        mode: { enumerable: true, get: () => state.mode },
        playTouchedPages: { enumerable: true, get: () => state.playFork?.touchedPages ?? 0 },
        playTouchedBytes: { enumerable: true, get: () => state.playFork?.touchedBytes ?? 0 },
        generation: { enumerable: true, get: () => state.generation },
        closed: { enumerable: true, get: () => state.closed },
    })) as EditorDocumentSession;
    sessionStates.set(facade, state);
    return facade;
}
/** AX-EDT-011 */
export function startEditorPlayMode(session: EditorDocumentSession): "play" {
    const state = requireEditorDocumentSession(session);
    if (state.mode === "edit")
        state.playFork = createPlayComponentFork(state.authoring!, state.pageSize);
    if (state.mode !== "play") {
        state.mode = "play";
        state.generation += 1;
    }
    return "play";
}
/** AX-EDT-012 */
export function setEditorPlayModePaused(session: EditorDocumentSession, paused: boolean): "play" | "paused" {
    const state = requireEditorDocumentSession(session);
    if (typeof paused !== "boolean" || state.mode === "edit")
        throw new TypeError("editor Play pause input is invalid");
    const mode = paused ? "paused" : "play";
    if (state.mode !== mode) {
        state.mode = mode;
        state.generation += 1;
    }
    return mode;
}
/** AX-EDT-013 */
export function stopEditorPlayMode(session: EditorDocumentSession): "edit" {
    const state = requireEditorDocumentSession(session);
    if (state.mode !== "edit") {
        destroyPlayComponentFork(state.playFork!);
        state.playFork = null;
        state.mode = "edit";
        state.generation += 1;
    }
    return "edit";
}
/** AX-EDT-014 */
export function readEditorDocumentValue(session: EditorDocumentSession, index: number): number {
    const state = requireEditorDocumentSession(session), authoring = state.authoring!;
    if (!Number.isInteger(index) || index < 0 || index >= authoring.length)
        throw new RangeError("editor document value index is invalid");
    return state.mode === "edit" ? authoring[index]! : readPlayComponentValue(state.playFork!, index);
}
/** AX-EDT-015 */
export function writeEditorPlayValue(session: EditorDocumentSession, index: number, value: number): number {
    const state = requireEditorDocumentSession(session);
    if (state.mode === "edit")
        throw new TypeError("editor document is not in Play mode");
    return writePlayComponentValue(state.playFork!, index, value);
}
/** AX-EDT-016 */
export function destroyEditorDocumentSession(session: EditorDocumentSession): void {
    const state = sessionStates.get(session);
    if (state === undefined || !Object.isFrozen(session))
        throw new TypeError("editor document session is foreign");
    if (!state.closed) {
        if (state.playFork !== null)
            destroyPlayComponentFork(state.playFork);
        state.playFork = null;
        state.authoring = null;
        state.mode = "edit";
        state.closed = true;
        state.generation += 1;
    }
}
