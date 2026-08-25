import { applyTerrainDocumentCommand,
compileTerrainDocument, type TerrainDocument, type TerrainDocumentCommand } from "../terrain/terrain-document-authority.ts";
export interface TerrainDocumentUi {
    readonly closed: boolean;
}
interface State {
    source: HTMLTextAreaElement;
    apply: HTMLButtonElement;
    status: HTMLOutputElement;
    document: TerrainDocument;
    publisher: ((document: TerrainDocument) => Promise<void>) | null;
    click: () => void;
    closed: boolean;
}
const states = new WeakMap<TerrainDocumentUi, State>();
/** AX-APP-460 */
export function initializeTerrainDocumentUi(root: Document): TerrainDocumentUi {
    const source = root.getElementById("terrain-document-command"),
    apply = root.getElementById("terrain-document-apply"), status = root.getElementById("terrain-document-status");
    if (!(source instanceof HTMLTextAreaElement) || !(apply instanceof HTMLButtonElement) || !(status instanceof HTMLOutputElement))
        throw new TypeError("terrain document UI ports are invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as TerrainDocumentUi, click = () => {
        try {
            const command = Object.freeze(JSON.parse(source.value) as TerrainDocumentCommand), result = applyTerrainDocumentCommand(state.document, command);
            state.document = result.document;
            status.textContent = `${result.receipt.operation} · generation ${result.receipt.generation} · `
                + `${result.receipt.dirtyChunks.length} LOD-aware chunks · receipt ${result.receipt.productHash}`;
            if (state.publisher !== null)
                void state.publisher(result.document);
        }
        catch (error) {
            status.textContent = `Terrain command rejected · ${error instanceof Error ? error.message : "invalid JSON"}`;
        }
    };
    state = { source, apply, status, document: compileTerrainDocument(Object.freeze({ version: 1, source: "created",
            commands: Object.freeze([]) })), publisher: null, click, closed: false };
    states.set(owner, state);
    apply.addEventListener("click", click);
    return owner;
}
/** AX-APP-461 */
export function setTerrainDocumentPublisher(ui: TerrainDocumentUi, publisher: ((document: TerrainDocument) => Promise<void>) | null): void {
    const state = states.get(ui);
    if (state === undefined || state.closed || publisher !== null && typeof publisher !== "function")
        throw new TypeError("terrain document publisher is invalid");
    state.publisher = publisher;
}
/** AX-APP-463 */
export function replaceTerrainDocument(ui: TerrainDocumentUi, document: TerrainDocument): void {
    const state = states.get(ui);
    if (state === undefined || state.closed)
        throw new TypeError("terrain document UI is unavailable");
    state.document = compileTerrainDocument(document);
    state.status.textContent = `Terrain document restored · generation ${state.document.commands.length}`;
}
/** AX-APP-462 */
export function destroyTerrainDocumentUi(ui: TerrainDocumentUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("terrain document UI is foreign");
    if (state.closed)
        return;
    state.apply.removeEventListener("click", state.click);
    state.publisher = null;
    state.closed = true;
}
