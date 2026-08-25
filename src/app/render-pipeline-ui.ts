import { compileRenderPipelineProfile,
generateRendererTexture, planRenderPipelineFrame, type RenderPipelineProfile } from "../render/render-pipeline-authority.ts";
export interface RenderPipelineUi {
    readonly closed: boolean;
}
interface State {
    source: HTMLTextAreaElement;
    apply: HTMLButtonElement;
    status: HTMLOutputElement;
    click: () => void;
    closed: boolean;
}
const states = new WeakMap<RenderPipelineUi, State>();
/** AX-APP-440 */
export function initializeRenderPipelineUi(root: Document): RenderPipelineUi {
    const source = root.getElementById("render-pipeline-source"),
    apply = root.getElementById("render-pipeline-apply"), status = root.getElementById("render-pipeline-status");
    if (!(source instanceof HTMLTextAreaElement) || !(apply instanceof HTMLButtonElement) || !(status instanceof HTMLOutputElement))
        throw new TypeError("render pipeline UI ports are invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as RenderPipelineUi, click = () => {
        try {
            const draft = JSON.parse(source.value) as RenderPipelineProfile;
            const profile = compileRenderPipelineProfile(Object.freeze({ ...draft, lodDistances: Object
                    .freeze([...draft.lodDistances]) })), plan = planRenderPipelineFrame(profile, Object.freeze({ frameMs: 17, memoryMb: 512, visibleObjects: 3,
                occludedObjects: 1, cameraDistances: Object.freeze([5, 30, 200]) })), texture = generateRendererTexture(profile, 1);
            status.textContent = `${plan.tier} · LOD ${plan.lodLevels.join("/")} · ${plan.culledCount} culled · ${plan.reflectionMode} · `
                + `${plan.postProcessPasses.join("+")} · scale ${plan.qualityScale} · ${texture.byteLength} preview bytes · receipt ${plan.receiptHash}`;
        }
        catch (error) {
            status.textContent = `Render profile rejected · ${error instanceof Error ? error.message : "invalid JSON"}`;
        }
    };
    state = { source, apply, status, click, closed: false };
    states.set(owner, state);
    apply.addEventListener("click", click);
    click();
    return owner;
}
/** AX-APP-441 */
export function applyRenderPipelineProfile(ui: RenderPipelineUi): void {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("render pipeline UI is unavailable");
    state.click();
}
/** AX-APP-442 */
export function destroyRenderPipelineUi(ui: RenderPipelineUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("render pipeline UI is foreign");
    if (state.closed)
        return;
    state.apply.removeEventListener("click", state.click);
    state.closed = true;
}
