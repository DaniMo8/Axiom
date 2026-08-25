import { compileAnimationAsset,
encodeAnimationAssetArtifact, sampleAnimationAssetTrack, type AnimationAssetDefinition } from "../animation/animation-asset-authority.ts";
export interface AnimationAssetEditorUi {
    readonly closed: boolean;
}
interface State {
    source: HTMLTextAreaElement;
    apply: HTMLButtonElement;
    exportButton: HTMLButtonElement;
    sheet: HTMLElement;
    curves: HTMLElement;
    status: HTMLOutputElement;
    asset: AnimationAssetDefinition | null;
    publisher: ((asset: AnimationAssetDefinition) => Promise<void>) | null;
    click: () => void;
    exportClick: () => void;
    closed: boolean;
}
const states = new WeakMap<AnimationAssetEditorUi, State>();
/** AX-APP-421 */
export function initializeAnimationAssetEditorUi(root: Document): AnimationAssetEditorUi {
    const source = root.getElementById("animation-asset-source"), apply = root.getElementById("animation-asset-apply"),
    exportButton = root.getElementById("animation-asset-export"), sheet = root.getElementById("animation-asset-dope-sheet"),
    curves = root.getElementById("animation-asset-curves"), status = root.getElementById("animation-asset-status");
    if (!(source instanceof HTMLTextAreaElement) || !(apply instanceof HTMLButtonElement)
        || !(exportButton instanceof HTMLButtonElement) || !(sheet instanceof HTMLElement) || !(curves instanceof HTMLElement)
        || !(status instanceof HTMLOutputElement))
        throw new TypeError("Animation Asset editor ports are invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as AnimationAssetEditorUi, click = () => {
        try {
            const candidate = compileAnimationAsset(JSON.parse(source.value) as AnimationAssetDefinition);
            state.asset = candidate;
            sheet.replaceChildren(...candidate.clips.flatMap(clip => clip.tracks.flatMap(track => track.keys.map(keyframe => {
                const marker = document.createElement("button");
                marker.type = "button";
                marker.textContent = `${clip.name} · ${track.binding} · ${keyframe.time}s`;
                marker.dataset["curve"] = keyframe.curve;
                return marker;
            }))));
            curves.textContent = candidate.clips.map(clip => `${clip.name}: ${clip.tracks.length} curves, ${clip.events.length} events, `
                + `${Object.keys(clip.mask).length} masks${clip.additive ? ", additive" : ""}, root ${clip.rootMotionAxes}, `
                + `blend ${clip.blendSeconds}s`).join("\n");
            const first = candidate.clips[0]!, track = first.tracks[0], preview = track === undefined ? ""
                : ` · preview ${sampleAnimationAssetTrack(candidate, first.id, track.binding, first.trimStart)}`;
            status.textContent = `Animation asset valid · ${candidate.clips.length} clips${preview}`;
            if (state.publisher !== null)
                void state.publisher(candidate).then(() => { status.textContent += " · published"; })
                    .catch(error => { status.textContent = `Animation publication failed · ${error instanceof Error ? error.message : "unknown"}`; });
        }
        catch (error) {
            status.textContent = `Animation asset rejected · ${error instanceof Error ? error.message : "invalid JSON"}`;
        }
    }, exportClick = () => {
        if (state.asset === null) {
            status.textContent = "Validate an Animation asset before export.";
            return;
        }
        const bytes = encodeAnimationAssetArtifact(state.asset), link = document.createElement("a");
        link.download = "animation.axanim";
        link.href = URL.createObjectURL(new Blob([bytes.slice().buffer], { type: "application/vnd.axiom.animation+json" }));
        link.click();
        URL.revokeObjectURL(link.href);
        status.textContent = `Animation artifact exported · ${bytes.byteLength} bytes`;
    };
    state = { source, apply, exportButton, sheet, curves, status, asset: null, publisher: null, click, exportClick, closed: false };
    states.set(owner, state);
    apply.addEventListener("click", click);
    exportButton.addEventListener("click", exportClick);
    return owner;
}
/** AX-APP-427 */
export function readAnimationAssetEditorDefinition(ui: AnimationAssetEditorUi): AnimationAssetDefinition | null {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Animation Asset editor is unavailable");
    return state.asset === null ? null : compileAnimationAsset(state.asset);
}
/** AX-APP-428 */
export function replaceAnimationAssetEditorDefinition(ui: AnimationAssetEditorUi, asset: AnimationAssetDefinition): void {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Animation Asset editor is unavailable");
    const candidate = compileAnimationAsset(asset), publisher = state.publisher;
    state.source.value = JSON.stringify(candidate);
    state.asset = candidate;
    state.publisher = null;
    try {
        state.click();
    }
    finally {
        state.publisher = publisher;
    }
}
/** AX-APP-429 */
export function setAnimationAssetEditorPublisher(ui: AnimationAssetEditorUi, publisher: ((asset: AnimationAssetDefinition) => Promise<void>) | null): void {
    const state = states.get(ui);
    if (state === undefined || state.closed || publisher !== null && typeof publisher !== "function")
        throw new TypeError("Animation Asset publisher is invalid");
    state.publisher = publisher;
}
/** AX-APP-422 */
export function destroyAnimationAssetEditorUi(ui: AnimationAssetEditorUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("Animation Asset editor is foreign");
    if (state.closed)
        return;
    state.apply.removeEventListener("click", state.click);
    state.exportButton.removeEventListener("click", state.exportClick);
    state.asset = null;
    state.publisher = null;
    state.sheet.replaceChildren();
    state.curves.replaceChildren();
    state.closed = true;
}
