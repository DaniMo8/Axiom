import { compileAuthoredMediaAssets, encodeAuthoredMediaAssets, previewAuthoredMediaAsset, type AuthoredMediaAsset } from "../assets/authored-media-asset.ts";
export interface AuthoredMediaAssetUi {
    readonly closed: boolean;
}
interface State {
    source: HTMLTextAreaElement;
    apply: HTMLButtonElement;
    exportButton: HTMLButtonElement;
    status: HTMLOutputElement;
    assets: readonly AuthoredMediaAsset[] | null;
    publisher: ((assets: readonly AuthoredMediaAsset[]) => Promise<void>) | null;
    click: () => void;
    exportClick: () => void;
    closed: boolean;
}
const states = new WeakMap<AuthoredMediaAssetUi, State>();
function freezeDraft<T>(value: T): T {
    if (Array.isArray(value)) {
        value.forEach(freezeDraft);
        return Object.freeze(value);
    }
    if (typeof value === "object" && value !== null) {
        Object.values(value).forEach(freezeDraft);
        return Object.freeze(value);
    }
    return value;
}
function requireState(ui: AuthoredMediaAssetUi): State {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Media Asset editor is unavailable");
    return state;
}
/** AX-APP-434 */
export function initializeAuthoredMediaAssetUi(root: Document): AuthoredMediaAssetUi {
    const source = root.getElementById("media-asset-source"), apply = root
        .getElementById("media-asset-apply"), exportButton = root.getElementById("media-asset-export"), status = root.getElementById("media-asset-status");
    if (!(source instanceof HTMLTextAreaElement) || !(apply instanceof HTMLButtonElement)
        || !(exportButton instanceof HTMLButtonElement) || !(status instanceof HTMLOutputElement))
        throw new TypeError("Media Asset editor ports are invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as AuthoredMediaAssetUi, click = () => {
        try {
            const candidate = compileAuthoredMediaAssets(freezeDraft(JSON.parse(source.value) as AuthoredMediaAsset[]));
            state.assets = candidate;
            const previews = candidate.map(previewAuthoredMediaAsset);
            status.textContent = `Media assets valid · ${previews.map(value => value.summary).join("; ")}`;
            if (state.publisher !== null)
                void state.publisher(candidate).then(() => { status.textContent += " · published"; })
                    .catch(error => { status.textContent = `Media publication failed · ${error instanceof Error ? error.message : "unknown"}`; });
        }
        catch (error) {
            status.textContent = `Media assets rejected · ${error instanceof Error ? error.message : "invalid JSON"}`;
        }
    }, exportClick = () => {
        if (state.assets === null) {
            status.textContent = "Validate media assets before export.";
            return;
        }
        const bytes = encodeAuthoredMediaAssets(state.assets), link = document.createElement("a");
        link.download = "media.axmedia";
        link.href = URL.createObjectURL(new Blob([bytes.slice().buffer], { type: "application/vnd.axiom.media+json" }));
        link.click();
        URL.revokeObjectURL(link.href);
        status.textContent = `Media artifact exported · ${bytes.byteLength} bytes`;
    };
    state = { source, apply, exportButton, status, assets: null, publisher: null, click, exportClick, closed: false };
    states.set(owner, state);
    apply.addEventListener("click", click);
    exportButton.addEventListener("click", exportClick);
    return owner;
}
/** AX-APP-435 */
export function replaceAuthoredMediaAssets(ui: AuthoredMediaAssetUi, assets: readonly AuthoredMediaAsset[]): void {
    const state = requireState(ui), candidate = compileAuthoredMediaAssets(assets), publisher = state.publisher;
    state.source.value = JSON.stringify(candidate);
    state.publisher = null;
    try {
        state.click();
    }
    finally {
        state.publisher = publisher;
    }
}
/** AX-APP-436 */
export function setAuthoredMediaAssetPublisher(ui: AuthoredMediaAssetUi, publisher: ((assets: readonly AuthoredMediaAsset[]) => Promise<void>) | null): void {
    const state = requireState(ui);
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("Media Asset publisher is invalid");
    state.publisher = publisher;
}
/** AX-APP-437 */
export function destroyAuthoredMediaAssetUi(ui: AuthoredMediaAssetUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("Media Asset editor is foreign");
    if (state.closed)
        return;
    state.apply.removeEventListener("click", state.click);
    state.exportButton.removeEventListener("click", state.exportClick);
    state.assets = null;
    state.publisher = null;
    state.closed = true;
}
