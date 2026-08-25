import { loadGlbFile } from "../assets/glb-scene.ts";
import { createSceneEngine, setSceneNodeTranslation, setSceneOrbitCamera } from "../app/scene-runtime.ts";
import { startSceneEngine } from "../app/scene-lifecycle.ts";
import { evaluateSummitRushRuntimeFeedback, initializeCompiledSummitRushUi } from "../app/summit-rush-compiled-runtime.ts";
import type { SummitRushState } from "../gameplay/summit-rush.ts";
import { sampleSummitTerrain } from "../gameplay/summit-rush.ts";
import type { CompiledGameIr } from "./compiled-game-ir.ts";

export interface SummitStandaloneHost { readonly document: Document; readonly ir: CompiledGameIr;
    readonly blobs: Readonly<Record<string, string>>; }
function decodeDataUrl(value: string, windowValue: Window): Uint8Array {
    const comma = value.indexOf(",");
    if (!value.startsWith("data:") || comma < 0 || !value.slice(0, comma).endsWith(";base64"))
        throw new TypeError("Summit runtime blob URL is invalid");
    const binary = windowValue.atob(value.slice(comma + 1)), bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
}
/** AX-PRJ-193 */
export async function start(host: SummitStandaloneHost): Promise<void> {
    if (!Object.isFrozen(host) || host.document.defaultView === null) throw new TypeError("Summit standalone host is invalid");
    const source = Object.values(host.blobs)[0];
    if (source === undefined) throw new Error("Summit course Asset is unavailable");
    const documentValue = host.document, windowValue = host.document.defaultView, bytes = decodeDataUrl(source, windowValue);
    const style = documentValue.createElement("style");
    style.id = "summit-runtime-style";
    style.textContent = "html,body{width:100%;height:100%;margin:0;overflow:hidden;background:#071521}body>main{display:none}"
        + "#summit-runtime-canvas{position:fixed;z-index:1;inset:0;display:block;width:100vw;height:100vh;background:#a9cedd}"
        + ".summit-rush{position:fixed;z-index:2;inset:0;pointer-events:none;color:#fff;font-family:system-ui,sans-serif}"
        + ".summit-rush-hud{position:absolute;z-index:2;inset:0;padding:24px;pointer-events:none;text-shadow:0 2px 8px #001}"
        + ".summit-rush-hud output{display:flex;gap:28px}.summit-rush-hud output b{font:900 clamp(22px,3vw,42px)/.9 ui-monospace,monospace}"
        + ".summit-rush-hud output small{display:block;margin-top:7px;color:#9effe1;font:700 9px system-ui;letter-spacing:.15em}"
        + ".summit-rush-hud output span{position:absolute;left:24px;right:24px;bottom:42px;height:4px;"
        + "background:linear-gradient(90deg,#63ffda var(--progress),#ffffff30 0)}"
        + ".summit-rush-hud p{position:absolute;bottom:5px;left:24px;font:700 10px ui-monospace}"
        + ".summit-rush-exit{position:absolute;right:24px;top:20px;pointer-events:auto}"
        + ".summit-rush-message{position:absolute;z-index:1;inset:0;display:grid;place-content:center;text-align:center;background:#0017;pointer-events:auto}"
        + ".summit-rush-message[hidden],.summit-rush-powder,.summit-rush-qa[hidden]{display:none}.summit-rush-logo{display:grid;text-shadow:0 5px 30px #001}"
        + ".summit-rush-logo b{font:900 clamp(38px,8vw,100px)/.7 system-ui}"
        + ".summit-rush-logo strong{color:#70ffe0;font:1000 clamp(54px,12vw,150px)/.85 system-ui}"
        + ".summit-rush-start{justify-self:center;margin-top:28px;padding:14px 36px;border:1px solid #70ffe0;background:#0b6f74;color:#fff;font-weight:900}";
    documentValue.head.append(style);
    const canvas = documentValue.createElement("canvas"), pixelRatio = Math.max(1, Math.min(2, windowValue.devicePixelRatio || 1));
    canvas.id = "summit-runtime-canvas"; canvas.width = Math.max(1, Math.floor(windowValue.innerWidth * pixelRatio));
    canvas.height = Math.max(1, Math.floor(windowValue.innerHeight * pixelRatio)); canvas.setAttribute("aria-label", "Summit Rush 3D course");
    const diagnostics = documentValue.createElement("output"), hub = documentValue.createElement("div"); hub.id = "axiom-hub"; hub.hidden = true;
    documentValue.body.append(canvas, diagnostics, hub);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), jsonLength = view.getUint32(12, true);
    const gltf = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength))) as { nodes?: readonly { name?: string }[] };
    const owned = bytes.slice().buffer as ArrayBuffer;
    const loaded = await loadGlbFile(new File([owned], "summit_rush.glb", { type: "model/gltf-binary" }));
    const engine = createSceneEngine(canvas, diagnostics, loaded, null, null, "59000000000000000000000000000001");
    const rider = (gltf.nodes ?? []).findIndex(node => node.name === "Summit_Rider");
    let previous: SummitRushState | null = null;
    initializeCompiledSummitRushUi(documentValue, state => {
        if (rider >= 0) setSceneNodeTranslation(engine, rider, state.x, state.height, -state.z);
        setSceneOrbitCamera(engine, Math.PI + .7, .18, 4.2, state.x, sampleSummitTerrain(state.x, state.z) + .8, -state.z);
        const feedback = evaluateSummitRushRuntimeFeedback(previous, state, false);
        diagnostics.dataset["colliderContact"] = String(feedback.colliderContact);
        diagnostics.dataset["typedTrigger"] = feedback.typedTrigger ?? "";
        diagnostics.dataset["audioPolicy"] = feedback.audio;
        if (feedback.caption !== null) diagnostics.textContent = feedback.caption;
        previous = state;
    });
    startSceneEngine(engine);
    globalThis.__AX_SUMMIT_GRAPHICS_READY__ = true;
    (windowValue as Window & { __AX_SUMMIT_GRAPHICS_READY__?: boolean }).__AX_SUMMIT_GRAPHICS_READY__ = true;
}

declare global { var __AX_SUMMIT_GRAPHICS_READY__: boolean | undefined; }
