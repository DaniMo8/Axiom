import { loadGlbScene, type DecodedGltfScene } from "../assets/glb-scene.ts";
import { createCosmeticParticleField } from "../particles/cosmetic-particle-field.ts";
import { writeOrbitPointLightRig } from "../render/point-light-rig.ts";
import { sampleOrbitShowcaseTrack, writeEnclosingWorldSphere, writePerspectiveSphereFit } from "../scene/showcase-camera.ts";
import { createSceneEngine, destroySceneEngine, setSceneAmbientHemisphere, setSceneCosmeticParticleField, setSceneCameraProjection,
setSceneClearColor, setSceneCosmeticParticleTranslation, setSceneDirectionalLightIntensity, setSceneDistanceFog, setSceneExposure,
setSceneOrbitCamera, setScenePointLightRig, setSceneViewportInteractionEnabled, startSceneEngine, type SceneEngine } from "./scene-engine.ts";
export interface FrontendHub {
    readonly closed: boolean;
    readonly visible: boolean;
    readonly ready: boolean;
}
export type FrontendHubAssetViewerPublisher = () => void;
interface FrontendHubState {
    root: HTMLElement | null;
    workbench: HTMLElement | null;
    document: Document | null;
    status: HTMLElement | null;
    engine: SceneEngine | null;
    pendingScene: DecodedGltfScene | null;
    listeners: Array<readonly [
        EventTarget,
        string,
        EventListener
    ]>;
    closed: boolean;
    visible: boolean;
    ready: boolean;
    animationFrame: number;
    animationStart: number;
    reducedMotion: boolean;
    lightRig: Float32Array;
    cameraBase: Float64Array;
    cameraPose: Float64Array;
    assetViewerPublisher: FrontendHubAssetViewerPublisher | null;
}
const hubs = new WeakMap<FrontendHub, FrontendHubState>();
function hubElement<T extends Element>(documentValue: Document, selector: string): T {
    const element = documentValue.querySelector<T>(selector);
    if (element === null || !element.isConnected)
        throw new Error(`frontend Hub is missing ${selector}`);
    return element;
}
function closePendingScene(state: FrontendHubState): void {
    if (state.pendingScene === null)
        return;
    for (const image of state.pendingScene.decodedImages)
        image.close?.();
    state.pendingScene = null;
}
function dismissFrontendHub(state: FrontendHubState): void {
    if (!state.visible)
        return;
    state.visible = false;
    state.root?.setAttribute("hidden", "");
    state.root?.setAttribute("inert", "");
    state.workbench?.removeAttribute("inert");
    state.workbench?.removeAttribute("aria-hidden");
    state.document?.documentElement.classList.remove("axiom-hub-open");
    if (state.engine !== null) {
        cancelAnimationFrame(state.animationFrame);
        state.animationFrame = 0;
        destroySceneEngine(state.engine);
        state.engine = null;
        state.pendingScene = null;
    }
    else
        closePendingScene(state);
}
async function loadFrontendHubShowcase(state: FrontendHubState, assetUrl: string): Promise<void> {
    try {
        const scene = await loadGlbScene(assetUrl);
        if (state.closed || !state.visible) {
            state.pendingScene = scene;
            closePendingScene(state);
            return;
        }
        state.pendingScene = scene;
        const canvas = hubElement<HTMLCanvasElement>(state.document!, "#axiom-hub-canvas");
        const engineDiagnostics = state.document!.createElement("output");
        const engine = createSceneEngine(canvas, engineDiagnostics, scene, null, null, "bfc07ea4def2158201609c66121eb078");
        state.engine = engine;
        state.pendingScene = null;
        setSceneExposure(engine, 1.25);
        setSceneClearColor(engine, 0, 0, 0, 1);
        setSceneAmbientHemisphere(engine, 0, 0, 0, 0, 0, 0);
        setSceneDistanceFog(engine, 0, 0, 0, 0);
        setSceneDirectionalLightIntensity(engine, 0);
        const sphere = writeEnclosingWorldSphere(new Float64Array(4), engine.centers, engine.radii, engine.radii.length);
        const fit = writePerspectiveSphereFit(new Float64Array(6),
        sphere, 38 * Math.PI / 180, Math.max(.1, Math.min(10, canvas.clientWidth / Math.max(1, canvas.clientHeight))), 1.06);
        setSceneCameraProjection(engine, 38, fit[4]!, fit[5]!);
        state.cameraBase.set([.45, .12, fit[3]!, fit[0]!, fit[1]!, fit[2]!]);
        setSceneOrbitCamera(engine, ...state.cameraBase as unknown as [
            number,
            number,
            number,
            number,
            number,
            number
        ]);
        setSceneViewportInteractionEnabled(engine, false);
        const field = createCosmeticParticleField(Object.freeze({ kind: "dust", seed: 0xa7106d, columns: 2, rows: 2,
            slotsPerCell: state.reducedMotion ? 1 : 32, cellSize: Math.max(.5, sphere[3]!), verticalSpan: Math.max(1, sphere[3]! * 2),
            lifetimeTicks: 360, speed: .08, windX: .04, windZ: -.02 }));
        setSceneCosmeticParticleField(engine, field, Object.freeze([.32, .65, .82, state.reducedMotion ? .08 : .16]));
        setSceneCosmeticParticleTranslation(engine, sphere[0]! - Math.sin(.45) * sphere[3]!, sphere[1]!, sphere[2]! - Math.cos(.45) * sphere[3]!);
        const animate = (time: number): void => {
            if (state.closed || !state.visible || state.engine !== engine)
                return;
            if (!state.document!.hidden) {
                if (!Number.isFinite(state.animationStart))
                    state.animationStart = time;
                const elapsed = (time - state.animationStart) / 1000;
                sampleOrbitShowcaseTrack(state.cameraPose, state.cameraBase, elapsed, state.reducedMotion);
                setSceneOrbitCamera(engine, ...state.cameraPose as unknown as [
                    number,
                    number,
                    number,
                    number,
                    number,
                    number
                ]);
                writeOrbitPointLightRig(state.lightRig, sphere[0]!, sphere[1]!, sphere[2]!, Math.max(.1, sphere[3]! * 1.3), elapsed, state.reducedMotion);
                setScenePointLightRig(engine, state.lightRig, 2);
            }
            state.animationFrame = requestAnimationFrame(animate);
        };
        startSceneEngine(engine);
        state.animationFrame = requestAnimationFrame(animate);
        state.status!.textContent = "Showcase ready";
    }
    catch (error) {
        closePendingScene(state);
        if (!state.closed && state.status !== null)
            state.status.textContent = `Static showcase · ${error instanceof Error ? error.message : "renderer unavailable"}`;
    }
}
/** AX-APP-142 */
export function initializeFrontendHub(documentValue: Document, assetUrl: string | null = null): FrontendHub {
    if (documentValue === null || typeof documentValue !== "object" || typeof documentValue.querySelector !== "function"
        || typeof documentValue.createElement !== "function" || assetUrl !== null
        && (typeof assetUrl !== "string" || assetUrl.length < 1 || assetUrl.length > 2048))
        throw new TypeError("frontend Hub inputs are invalid");
    const root = hubElement<HTMLElement>(documentValue, "#axiom-hub"), workbench = hubElement<HTMLElement>(documentValue, "#creator-workbench"),
    status = hubElement<HTMLElement>(documentValue, "#axiom-hub-status");
    const newButton
    = hubElement<HTMLButtonElement>(documentValue, "#hub-new-project"), openButton = hubElement<HTMLButtonElement>(documentValue, "#hub-open-project"),
    viewerButton = hubElement<HTMLButtonElement>(documentValue, "#hub-asset-viewer"), projectNew = hubElement<HTMLButtonElement>(documentValue,
    "#new-project"), projectOpen = hubElement<HTMLButtonElement>(documentValue, "#open-project"), projectInput
    = hubElement<HTMLInputElement>(documentValue, "#project-open-input"), assetInput = hubElement<HTMLInputElement>(documentValue, "#asset-import");
    const controls = [newButton, openButton, viewerButton, projectNew, projectOpen, projectInput, assetInput];
    if (new Set(controls).size !== controls.length)
        throw new TypeError("frontend Hub controls are aliased");
    const state: FrontendHubState = { root, workbench, document: documentValue, status, engine: null, pendingScene: null,
        listeners: [], closed: false, visible: true, ready: false, animationFrame: 0, animationStart: Number.NaN,
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches, lightRig: new Float32Array(24),
        cameraBase: new Float64Array(6), cameraPose: new Float64Array(6), assetViewerPublisher: null };
    const onNew = (() => { if (state.ready) projectNew.click(); }) as EventListener;
    const onOpen = (() => { if (state.ready) projectOpen.click(); }) as EventListener;
    const onAssetViewer = (() => {
        if (!state.ready) return;
        dismissFrontendHub(state);
        if (state.assetViewerPublisher === null)
            assetInput.click();
        else
            state.assetViewerPublisher();
    }) as EventListener;
    for (const binding of [[newButton, "click", onNew], [openButton, "click", onOpen], [viewerButton, "click", onAssetViewer]] as const) {
        binding[0].addEventListener(binding[1], binding[2]);
        state.listeners.push(binding);
    }
    documentValue.documentElement.classList.add("axiom-hub-open");
    workbench.setAttribute("inert", "");
    workbench.setAttribute("aria-hidden", "true");
    root.removeAttribute("inert");
    root.removeAttribute("hidden");
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed },
        visible: { enumerable: true, get: () => state.visible }, ready: { enumerable: true, get: () => state.ready } })) as FrontendHub;
    hubs.set(facade, state);
    if (assetUrl === null)
        status.textContent = "Starting Axiom…";
    else
        void loadFrontendHubShowcase(state, assetUrl);
    return facade;
}
/** AX-APP-605 */
export function setFrontendHubReady(hub: FrontendHub): void {
    const state = hubs.get(hub);
    if (state === undefined || state.closed || !Object.isFrozen(hub))
        throw new TypeError("frontend Hub readiness owner is invalid");
    if (state.ready)
        return;
    state.ready = true;
    for (const selector of ["#hub-new-project", "#hub-open-project", "#hub-asset-viewer"])
        hubElement<HTMLButtonElement>(state.document!, selector).disabled = false;
    state.status!.textContent = "Ready";
}
/** AX-APP-201 */
export function commitFrontendHubProjectRoute(hub: FrontendHub): void {
    const state = hubs.get(hub);
    if (state === undefined || state.closed || !Object.isFrozen(hub))
        throw new TypeError("frontend Hub project route owner is invalid");
    dismissFrontendHub(state);
}
/** AX-APP-200 */
export function setFrontendHubAssetViewerPublisher(hub: FrontendHub, publisher: FrontendHubAssetViewerPublisher | null): void {
    const state = hubs.get(hub);
    if (state === undefined || state.closed || !Object.isFrozen(hub) || publisher !== null && typeof publisher !== "function")
        throw new TypeError("frontend Hub Asset Viewer publisher is invalid");
    state.assetViewerPublisher = publisher;
}
/** AX-APP-143 */
export function destroyFrontendHub(hub: FrontendHub): void {
    const state = hubs.get(hub);
    if (state === undefined || !Object.isFrozen(hub))
        throw new TypeError("frontend Hub is foreign");
    if (state.closed)
        return;
    state.closed = true;
    dismissFrontendHub(state);
    for (const [target, type, listener] of state.listeners)
        target.removeEventListener(type, listener);
    state.listeners.length = 0;
    state.root = null;
    state.workbench = null;
    state.status = null;
    state.document = null;
    state.assetViewerPublisher = null;
}
