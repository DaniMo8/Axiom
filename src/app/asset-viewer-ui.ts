import { loadGlbFile, type DecodedGltfScene } from "../assets/glb-scene.ts";
import { analyzeAssetArtifactBudget, analyzeAssetSceneBudget, evaluateAssetSceneBudget } from "../assets/asset-budget-analysis.ts";
import { decodeMaterialOverrideArtifact, encodeMaterialOverrideArtifact, type MaterialFactorOverrideRecord } from "../assets/material-override-artifact.ts";
import { bakeTextureChannels, copyBakedTexturePixels,
destroyBakedTexture, encodeBakedTextureArtifact, generateProceduralTexture, type BakedTexture } from "../assets/texture-baker.ts";
import { createSceneEngine, destroySceneEngine, setSceneAnimationPaused, startSceneEngine, seekSceneAnimation, setSceneAmbientHemisphere,
setSceneClearColor, setSceneDirectionalLightIntensity, transitionSceneAnimationClip, type SceneEngine } from "./scene-engine.ts";
import { setSceneMaterialFactorOverride } from "./scene-engine.ts";
export interface AssetViewerUi {
    readonly visible: boolean;
    readonly hasAsset: boolean;
    readonly closed: boolean;
}
export type AssetViewerTexturePublisher = (bytes: Uint8Array, displayName: string) => Promise<void>;
export interface AssetViewerDiagnosticSnapshot {
    readonly nodeCount: number;
    readonly primitiveCount: number;
    readonly materialCount: number;
    readonly animationCount: number;
    readonly warningCount: number;
    readonly warnings: readonly string[];
}
interface State {
    root: HTMLElement | null;
    documentValue: Document | null;
    canvas: HTMLCanvasElement | null;
    file: HTMLInputElement | null;
    animation: HTMLSelectElement | null;
    play: HTMLButtonElement | null;
    timeline: HTMLInputElement | null;
    material: HTMLSelectElement | null;
    materialStatus: HTMLOutputElement | null;
    baseColor: HTMLInputElement | null;
    metallic: HTMLInputElement | null;
    roughness: HTMLInputElement | null;
    emissive: HTMLInputElement | null;
    applyMaterial: HTMLButtonElement | null;
    importMaterial: HTMLInputElement | null;
    importMaterialAction: HTMLButtonElement | null;
    exportMaterial: HTMLButtonElement | null;
    bakeOrm: HTMLButtonElement | null;
    texturePreview: HTMLCanvasElement | null;
    proceduralTexture: HTMLButtonElement | null;
    exportTexture: HTMLButtonElement | null;
    previewEnvironment: HTMLSelectElement | null;
    publishTexture: HTMLButtonElement | null;
    close: HTMLButtonElement | null;
    status: HTMLOutputElement | null;
    diagnostics: HTMLElement | null;
    engine: SceneEngine | null;
    listeners: Array<readonly [
        EventTarget,
        string,
        EventListener
    ]>;
    visible: boolean;
    loading: boolean;
    paused: boolean;
    diagnosticSnapshot: AssetViewerDiagnosticSnapshot | null;
    durations: readonly number[];
    materials: DecodedGltfScene["materials"];
    materialOverrides: Map<number, MaterialFactorOverrideRecord>;
    assetName: string;
    decodedImages: DecodedGltfScene["decodedImages"];
    bakedTexture: BakedTexture | null;
    texturePublisher: AssetViewerTexturePublisher | null;
    overlay: HTMLCanvasElement | null;
    overlayScene: DecodedGltfScene | null;
    overlayToggles: readonly HTMLInputElement[];
    closed: boolean;
}
function drawAssetViewerOverlay(state: State): void {
    const canvas = state.overlay, scene = state.overlayScene;
    if (canvas === null)
        return;
    const context = canvas.getContext("2d");
    if (context === null)
        return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (scene === null)
        return;
    const [skeleton, weights, lod, collision] = state.overlayToggles.map(input => input.checked);
    const point = (node: DecodedGltfScene["nodes"][number]) => [canvas.width / 2 + node.translation[0]! * 24,
        canvas.height / 2 - node.translation[2]! * 24] as const;
    if (skeleton) {
        context.strokeStyle = "#54e6ff";
        context.fillStyle = "#d9fbff";
        context.lineWidth = 2;
        scene.nodes.forEach((node, index) => {
            const [x, y] = point(node);
            if (node.parent >= 0) {
                const [px, py] = point(scene.nodes[node.parent]!);
                context.beginPath();
                context.moveTo(px, py);
                context.lineTo(x, y);
                context.stroke();
            }
            context.beginPath();
            context.arc(x, y, node.skin >= 0 ? 4 : 2, 0, Math.PI * 2);
            context.fill();
            if (index < 32)
                context.fillText(String(index), x + 4, y - 4);
        });
    }
    if (weights) {
        context.fillStyle = "rgba(255,100,40,.55)";
        scene.meshes.forEach((mesh, meshIndex) => {
            const count = mesh.primitives.reduce((sum, primitive) => sum + (primitive.skinAttributes?.weights.length ?? 0) / 4, 0);
            if (count > 0) {
                context.beginPath();
                context.arc(35 + meshIndex * 18, 24, Math.min(14, 3 + Math.log2(count)), 0, Math.PI * 2);
                context.fill();
            }
        });
    }
    const radius = scene.meshes.reduce((maximum, mesh) => Math.max(maximum, ...mesh.primitives.map(primitive => primitive.boundingRadius)), 0) * 24;
    if (lod) {
        context.strokeStyle = "#d6ff62";
        context.setLineDash([5, 4]);
        for (const scale of [1, .6, .3]) {
            context.beginPath();
            context.arc(canvas.width / 2, canvas.height / 2, radius * scale, 0, Math.PI * 2);
            context.stroke();
        }
    }
    if (collision) {
        context.strokeStyle = "#ff4f85";
        context.setLineDash([]);
        context.strokeRect(canvas.width / 2 - radius, canvas.height / 2 - radius, radius * 2, radius * 2);
    }
}
const states = new WeakMap<AssetViewerUi, State>();
function requireUi(ui: AssetViewerUi): State {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Asset Viewer UI is closed or foreign");
    return state;
}
function closeDecoded(scene: DecodedGltfScene): void {
    for (const image of scene.decodedImages)
        image.close?.();
}
function releaseAsset(state: State): void {
    if (state.engine !== null) {
        destroySceneEngine(state.engine);
        state.engine = null;
    }
    state.animation!.replaceChildren();
    state.animation!.disabled = true;
    state.play!.disabled = true;
    state.timeline!.disabled = true;
    state.timeline!.value = "0";
    state.material!.disabled = true;
    state.material!.replaceChildren();
    state.applyMaterial!.disabled = true;
    state.importMaterialAction!.disabled = true;
    state.exportMaterial!.disabled = true;
    state.bakeOrm!.disabled = true;
    state.proceduralTexture!.disabled = true;
    state.exportTexture!.disabled = true;
    state.publishTexture!.disabled = true;
    if (state.bakedTexture !== null) {
        destroyBakedTexture(state.bakedTexture);
        state.bakedTexture = null;
    }
    state.materialOverrides.clear();
    state.assetName = "";
    state.materialStatus!.textContent = "No material selected.";
    state.durations = Object.freeze([]);
    state.materials = Object.freeze([]);
    state.file!.value = "";
    state.paused = false;
    state.overlayScene = null;
    drawAssetViewerOverlay(state);
}
function publishScene(state: State, scene: DecodedGltfScene, name: string, sourceBytes: number): void {
    if (state.bakedTexture !== null) {
        destroyBakedTexture(state.bakedTexture);
        state.bakedTexture = null;
    }
    state.exportTexture!.disabled = true;
    const candidateCanvas = state.documentValue!.createElement("canvas"), diagnostics = state.documentValue!.createElement("output");
    candidateCanvas.id = "asset-viewer-canvas";
    candidateCanvas.setAttribute("aria-label", "Asset Viewer 3D preview");
    const candidate = createSceneEngine(candidateCanvas, diagnostics, scene, null, null, "bfc07ea4def2158201609c66121eb078");
    try {
        startSceneEngine(candidate);
    }
    catch (error) {
        destroySceneEngine(candidate);
        throw error;
    }
    const priorEngine = state.engine, priorCanvas = state.canvas!;
    priorCanvas.replaceWith(candidateCanvas);
    state.canvas = candidateCanvas;
    state.engine = candidate;
    if (priorEngine !== null)
        destroySceneEngine(priorEngine);
    const fragment = state.documentValue!.createDocumentFragment();
    scene.animations.forEach((clip, index) => {
        const option = state.documentValue!.createElement("option");
        option.value = String(index);
        option.textContent = clip.name;
        fragment.append(option);
    });
    state.animation!.replaceChildren(fragment);
    state.animation!.disabled = scene.animations.length === 0;
    state.play!.disabled = scene.animations.length === 0;
    state.timeline!.disabled = scene.animations.length === 0;
    state.durations = Object.freeze(scene.animations.map(value => value.duration));
    state.materials = scene.materials;
    state.material!.replaceChildren(...scene.materials.map((_, index) => {
        const option = state.documentValue!.createElement("option");
        option.value = String(index);
        option.textContent = `Material ${index + 1}`;
        return option;
    }));
    state.material!.disabled = scene.materials.length === 0;
    state.applyMaterial!.disabled = scene.materials.length === 0;
    state.importMaterialAction!.disabled = scene.materials.length === 0;
    state.exportMaterial!.disabled = scene.materials.length === 0;
    state.bakeOrm!.disabled = scene.materials.length === 0;
    state.proceduralTexture!.disabled = false;
    state.assetName = name;
    state.materialOverrides.clear();
    state.overlayScene = scene;
    drawAssetViewerOverlay(state);
    state.decodedImages = scene.decodedImages;
    state.status!.textContent = `${name} · ${scene.nodes.length} nodes · ${scene.meshes.length} meshes · ${scene.animations.length} animations`;
    const roots = Array.from(scene.roots), hierarchy = scene.nodes.map((node, index) => `${index}: parent ${node.parent} · mesh ${node.mesh} · skin ${node.skin}`), primitiveCount = scene.meshes.reduce((sum, mesh) => sum + mesh.primitives.length, 0), vertices = scene.meshes.reduce((sum, mesh) => sum + mesh.primitives.reduce((count, primitive) => count + primitive.vertices.length / 8, 0), 0), indices = scene.meshes.reduce((sum, mesh) => sum + mesh.primitives.reduce((count, primitive) => count + primitive.indices.length, 0), 0), radius = scene.meshes.reduce((maximum, mesh) => Math.max(maximum, ...mesh.primitives.map(primitive => primitive.boundingRadius)), 0), normals = scene.meshes.reduce((sum, mesh) => sum
        + mesh.primitives.filter(primitive => primitive.vertices.length >= 8).length, 0), skinned = scene.meshes.reduce((sum, mesh) => sum
        + mesh.primitives.filter(primitive => primitive.skinAttributes !== undefined).length, 0), tangentPrimitives = scene.meshes.reduce((sum, mesh) => sum
        + mesh.primitives.filter(primitive => primitive.tangents !== undefined).length, 0), morphTargets = scene.meshes.reduce((sum, mesh) => sum
        + mesh.primitives.reduce((count, primitive) => count + (primitive.morphTargets?.length ?? 0), 0), 0);
    state.diagnostics!.textContent = [`Roots: ${roots.join(", ") || "none"}`, `Hierarchy (${hierarchy.length}):`, ...hierarchy.slice(0, 128),
        `Primitives: ${primitiveCount} · vertices: ${vertices} · indices: ${indices}`,
        `Materials: ${scene.materials.length} · images: ${scene.images.length} · samplers: ${scene.samplers?.length ?? 0}`,
        `Bounds max radius: ${radius.toFixed(3)} · normal/UV primitives: ${normals} · skinned primitives: ${skinned}`,
        `Tangent primitives: ${tangentPrimitives} · morph targets: ${morphTargets}`].join("\n");
    const warnings: string[] = [];
    scene.materials.forEach((material, index) => {
        if (material.alphaMode === "BLEND")
            warnings.push(`Material ${index}: alpha blending`);
        if (material.normalImage >= scene.images.length)
            warnings.push(`Material ${index}: missing normal image`);
    });
    scene.animations.forEach((animation, index) => {
        if (animation.duration <= 0)
            warnings.push(`Animation ${index}: zero duration`);
        if (animation.channels.length === 0)
            warnings.push(`Animation ${index}: no channels`);
    });
    const budget = analyzeAssetSceneBudget(scene), evaluation = evaluateAssetSceneBudget(budget, Object.freeze({
        maximumDecodedCpuBytes: 268435456, maximumEstimatedGpuBytes: 134217728, maximumDrawCalls: 256,
        maximumTexturePixels: 16777216, maximumAnimationKeyframes: 1000000, maximumSkinJoints: 512
    }));
    state.diagnostics!.textContent += `\nBudget: ${(budget.decodedCpuBytes / 1048576).toFixed(2)} MiB decoded CPU · `
        + `${(budget.estimatedGpuBytes / 1048576).toFixed(2)} MiB estimated GPU · ${budget.drawCalls} draws · `
        + `${budget.texturePixels.toLocaleString()} texture pixels · ${budget.animationKeyframes.toLocaleString()} animation keys`;
    for (const violation of evaluation.violations)
        warnings.push(`Budget exceeded: ${violation}`);
    const artifact = analyzeAssetArtifactBudget(scene, sourceBytes, Object.freeze([budget.triangleCount]), null);
    state.diagnostics!.textContent += `\nSource: ${(artifact.sourceBytes / 1048576).toFixed(2)} MiB · `
        + `${artifact.findings.join(" · ") || "LOD and collision coverage present"}`;
    warnings.push(...artifact.findings);
    state.diagnosticSnapshot = Object.freeze({ nodeCount: scene.nodes.length, primitiveCount, materialCount: scene.materials.length,
        animationCount: scene.animations.length, warningCount: warnings.length, warnings: Object.freeze(warnings) });
}
/** AX-APP-196 */
export function initializeAssetViewerUi(documentValue: Document): AssetViewerUi {
    const root = documentValue.getElementById("asset-viewer"), canvas = documentValue.getElementById("asset-viewer-canvas"),
    file = documentValue.getElementById("asset-viewer-file"), animation = documentValue.getElementById("asset-viewer-animation"),
    play = documentValue.getElementById("asset-viewer-play"), timeline = documentValue.getElementById("asset-viewer-timeline"),
    material = documentValue.getElementById("asset-viewer-material"), materialStatus = documentValue.getElementById("asset-viewer-material-status"),
    baseColor = documentValue.getElementById("asset-viewer-base-color"), metallic = documentValue.getElementById("asset-viewer-metallic"),
    roughness = documentValue.getElementById("asset-viewer-roughness"), emissive = documentValue.getElementById("asset-viewer-emissive"),
    applyMaterial = documentValue.getElementById("asset-viewer-apply-material"), importMaterial = documentValue
        .getElementById("asset-viewer-import-material"), importMaterialAction = documentValue.getElementById("asset-viewer-import-material-action"),
        exportMaterial = documentValue.getElementById("asset-viewer-export-material"), bakeOrm = documentValue.getElementById("asset-viewer-bake-orm"),
        texturePreview = documentValue.getElementById("asset-viewer-texture-preview"), close = documentValue.getElementById("asset-viewer-close"),
        status = documentValue.getElementById("asset-viewer-status"), diagnostics = documentValue.getElementById("asset-viewer-diagnostics");
    if (!(root instanceof HTMLElement) || !(canvas instanceof HTMLCanvasElement) || !(file instanceof HTMLInputElement)
        || !(animation instanceof HTMLSelectElement) || !(play instanceof HTMLButtonElement) || !(close instanceof HTMLButtonElement)
        || !(timeline instanceof HTMLInputElement) || !(material instanceof HTMLSelectElement)
        || !(baseColor instanceof HTMLInputElement) || !(metallic instanceof HTMLInputElement)
        || !(roughness instanceof HTMLInputElement) || !(emissive instanceof HTMLInputElement)
        || !(applyMaterial instanceof HTMLButtonElement) || !(materialStatus instanceof HTMLOutputElement)
        || !(importMaterial instanceof HTMLInputElement) || !(importMaterialAction instanceof HTMLButtonElement)
        || !(exportMaterial instanceof HTMLButtonElement)
        || !(bakeOrm instanceof HTMLButtonElement) || !(texturePreview instanceof HTMLCanvasElement)
        || !(status instanceof HTMLOutputElement) || !(diagnostics instanceof HTMLElement)
        || [root, canvas, file, animation, play, close, status, diagnostics].some(port => !port.isConnected))
        throw new Error("Asset Viewer UI ports are invalid");
    const proceduralTexture = documentValue.createElement("button");
    proceduralTexture.type = "button";
    proceduralTexture.textContent = "Generate noise texture";
    proceduralTexture.disabled = true;
    materialStatus.before(proceduralTexture);
    const exportTexture = documentValue.createElement("button");
    exportTexture.type = "button";
    exportTexture.textContent = "Export baked texture";
    exportTexture.disabled = true;
    materialStatus.before(exportTexture);
    const previewEnvironment = documentValue.createElement("select");
    for (const [value, label] of [["studio", "Studio environment"], ["outdoor", "Outdoor environment"],
        ["night", "Night environment"]] as const) {
        const option = documentValue.createElement("option");
        option.value = value;
        option.textContent = label;
        previewEnvironment.append(option);
    }
    materialStatus.before(previewEnvironment);
    const publishTexture = documentValue.createElement("button");
    publishTexture.type = "button";
    publishTexture.textContent = "Add baked texture to project";
    publishTexture.disabled = true;
    materialStatus.before(publishTexture);
    const overlay = documentValue.createElement("canvas");
    overlay.width = 420;
    overlay.height = 220;
    overlay.className = "asset-viewer-overlay";
    overlay.setAttribute("aria-label", "Selected model debug overlays");
    canvas.after(overlay);
    const overlayControls = documentValue.createElement("fieldset");
    overlayControls.className = "asset-viewer-overlay-controls";
    const overlayToggles = ["Skeleton", "Skin weights", "LOD", "Collision"].map(label => {
        const input = documentValue.createElement("input");
        input.type = "checkbox";
        const wrapper = documentValue.createElement("label");
        wrapper.append(input, ` ${label}`);
        overlayControls.append(wrapper);
        return input;
    });
    diagnostics.before(overlayControls);
    const state: State = { root, documentValue, canvas, file, animation, play, timeline, material, materialStatus,
        baseColor, metallic, roughness, emissive, applyMaterial,
        importMaterial, importMaterialAction, exportMaterial,
        bakeOrm, texturePreview,
        proceduralTexture,
        exportTexture,
        previewEnvironment,
        publishTexture,
        close, status, diagnostics,
        engine: null, listeners: [], visible: false,
        loading: false, paused: false, diagnosticSnapshot: null, durations: Object.freeze([]), materials: Object.freeze([]),
        materialOverrides: new Map(), assetName: "", decodedImages: Object.freeze([]), bakedTexture: null,
        texturePublisher: null, overlay, overlayScene: null, overlayToggles: Object.freeze(overlayToggles), closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { visible: { enumerable: true, get: () => state.visible },
        hasAsset: { enumerable: true, get: () => state.engine !== null }, closed: { enumerable: true, get: () => state.closed } })) as AssetViewerUi;
    states.set(facade, state);
    const onFile = (() => {
        const selected = state.file!.files?.[0];
        if (selected === undefined || state.loading)
            return;
        state.loading = true;
        state.status!.textContent = `Validating ${selected.name}…`;
        void loadGlbFile(selected).then(scene => {
            if (state.closed || !state.visible) {
                closeDecoded(scene);
                return;
            }
            try {
                publishScene(state, scene, selected.name, selected.size);
            }
            catch (error) {
                closeDecoded(scene);
                throw error;
            }
        }).catch(error => {
            if (!state.closed)
                state.status!.textContent = `Asset rejected · ${error instanceof Error ? error.message : "invalid GLB"}`;
        }).finally(() => { state.loading = false; });
    }) as EventListener;
    const onAnimation = (() => {
        if (state.engine !== null) {
            transitionSceneAnimationClip(state.engine, Number(state.animation!.value), .15);
            state.timeline!.value = "0";
        }
    }) as EventListener;
    const onPlay = (() => {
        if (state.engine === null)
            return;
        state.paused = !state.paused;
        setSceneAnimationPaused(state.engine, state.paused);
        state.play!.textContent = state.paused ? "Play" : "Pause";
    }) as EventListener;
    const onTimeline = (() => {
        if (state.engine !== null) {
            const duration = state.durations[Number(state.animation!.value)] ?? 0;
            seekSceneAnimation(state.engine, duration * state.timeline!.valueAsNumber);
        }
    }) as EventListener;
    const onMaterial = (() => {
        const value = state.materials[Number(state.material!.value)];
        if (value !== undefined) {
            const metallic = value.metallicFactor.toFixed(2), roughness = value.roughnessFactor.toFixed(2);
            state.baseColor!.value = Array.from(value.baseColorFactor).join(" ");
            state.metallic!.value = String(value.metallicFactor);
            state.roughness!.value = String(value.roughnessFactor);
            state.emissive!.value = Array.from(value.emissiveFactor).join(" ");
            state.materialStatus!.textContent = `Metallic ${metallic} · roughness ${roughness} · ${value.alphaMode}`;
        }
    }) as EventListener;
    const onApplyMaterial = (() => {
        try {
            if (state.engine === null)
                return;
            const color = state.baseColor!.value.trim().split(/\s+/u).map(Number), glow = state.emissive!.value.trim().split(/\s+/u).map(Number);
            if (color.length !== 4 || glow.length !== 3)
                throw new RangeError("Material vectors require RGBA and RGB values");
            setSceneMaterialFactorOverride(state.engine, Number(state.material!.value), Object.freeze(color) as unknown as readonly [
                number,
                number,
                number,
                number
            ], state.metallic!.valueAsNumber, state.roughness!.valueAsNumber, Object.freeze(glow) as unknown as readonly [
                number,
                number,
                number
            ]);
            const materialIndex = Number(state.material!.value);
            state.materialOverrides.set(materialIndex, Object.freeze({ materialIndex,
                baseColor: Object.freeze(color) as unknown as readonly [
                    number,
                    number,
                    number,
                    number
                ],
                metallic: state.metallic!.valueAsNumber, roughness: state.roughness!.valueAsNumber,
                emissive: Object.freeze(glow) as unknown as readonly [
                    number,
                    number,
                    number
                ] }));
            state.materialStatus!.textContent = "Non-destructive material override applied to preview.";
        }
        catch (error) {
            state.materialStatus!.textContent = error instanceof Error ? error.message : "Material override failed";
        }
    }) as EventListener;
    const onImportMaterialAction = (() => state.importMaterial!.click()) as EventListener;
    const onImportMaterial = (() => {
        const file = state.importMaterial!.files?.[0];
        if (file === undefined || state.engine === null)
            return;
        void file.arrayBuffer().then(buffer => {
            const artifact = decodeMaterialOverrideArtifact(new Uint8Array(buffer));
            if (artifact.sourceName !== state.assetName || artifact.records.some(record => record.materialIndex >= state.materials.length))
                throw new RangeError("Material override source or slot does not match this asset");
            for (const record of artifact.records)
                setSceneMaterialFactorOverride(state.engine!, record.materialIndex, record.baseColor, record.metallic, record.roughness, record.emissive);
            state.materialOverrides = new Map(artifact.records.map(record => [record.materialIndex, record]));
            state.materialStatus!.textContent = `${artifact.records.length} material overrides imported.`;
        }).catch(error => { state.materialStatus!.textContent = error instanceof Error ? error.message : "Override import failed"; });
    }) as EventListener;
    const onExportMaterial = (() => {
        if (state.assetName === "" || state.materialOverrides.size === 0) {
            state.materialStatus!.textContent = "Apply at least one override before export.";
            return;
        }
        const records = Object.freeze([...state.materialOverrides.values()].sort((left, right) => left.materialIndex - right.materialIndex));
        const bytes = encodeMaterialOverrideArtifact(Object.freeze({ sourceName: state.assetName, records }));
        const url = URL.createObjectURL(new Blob([bytes.slice().buffer as ArrayBuffer], { type: "application/json" }));
        const anchor = state.documentValue!.createElement("a");
        anchor.href = url;
        anchor.download = `${state.assetName.replace(/\.[^.]+$/u, "")}.axiom-material.json`;
        anchor.click();
        URL.revokeObjectURL(url);
        state.materialStatus!.textContent = `${records.length} material overrides exported.`;
    }) as EventListener;
    const onBakeOrm = (() => {
        try {
            const material = state.materials[Number(state.material!.value)];
            if (material === undefined)
                throw new Error("Select a material slot first");
            const occlusion = state.decodedImages[material.occlusionImage], mr = state.decodedImages[material.metallicRoughnessImage];
            if (occlusion?.rgbaPixels === undefined || mr?.rgbaPixels === undefined)
                throw new Error("Selected material does not expose CPU occlusion and metallic-roughness pixels");
            const sources = Object.freeze([Object.freeze({ width: occlusion.width, height: occlusion.height, pixels: occlusion.rgbaPixels }),
                Object.freeze({ width: mr.width, height: mr.height, pixels: mr.rgbaPixels })]);
            const map = (source: number | null, channel: 0 | 1 | 2 | 3, constant: number) => Object.freeze({ source, channel, constant, invert: false });
            const owner = bakeTextureChannels(sources, Object.freeze([map(0, 0, 255), map(1,
            1, 255), map(1, 2, 0), map(null, 3, 255)]), "linear", Object.freeze({ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }));
            try {
                const canvas = state.texturePreview!, context = canvas.getContext("2d");
                if (context === null)
                    throw new Error("Texture preview unavailable");
                canvas.width = owner.width;
                canvas.height = owner.height;
                context.putImageData(new ImageData(new Uint8ClampedArray(copyBakedTexturePixels(owner)), owner.width, owner.height), 0, 0);
                if (state.bakedTexture !== null)
                    destroyBakedTexture(state.bakedTexture);
                state.bakedTexture = owner;
                state.exportTexture!.disabled = false;
                state.publishTexture!.disabled = state.texturePublisher === null;
                state.materialStatus!.textContent = `Packed ${owner.width}×${owner.height} linear ORM texture preview.`;
            }
            catch (error) {
                destroyBakedTexture(owner);
                throw error;
            }
        }
        catch (error) {
            state.materialStatus!.textContent = error instanceof Error ? error.message : "Texture bake failed";
        }
    }) as EventListener;
    const onProceduralTexture = (() => {
        try {
            const owner = generateProceduralTexture(128,
            128, 0xa71055, 8, "noise", "srgb", Object.freeze({ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }));
            try {
                const canvas = state.texturePreview!, context = canvas.getContext("2d");
                if (context === null)
                    throw new Error("Texture preview unavailable");
                canvas.width = owner.width;
                canvas.height = owner.height;
                context.putImageData(new ImageData(new Uint8ClampedArray(copyBakedTexturePixels(owner)), owner.width, owner.height), 0, 0);
                if (state.bakedTexture !== null)
                    destroyBakedTexture(state.bakedTexture);
                state.bakedTexture = owner;
                state.exportTexture!.disabled = false;
                state.publishTexture!.disabled = state.texturePublisher === null;
                state.materialStatus!.textContent = "Generated deterministic 128×128 sRGB noise texture preview.";
            }
            catch (error) {
                destroyBakedTexture(owner);
                throw error;
            }
        }
        catch (error) {
            state.materialStatus!.textContent = error instanceof Error ? error.message : "Texture generation failed";
        }
    }) as EventListener;
    const onExportTexture = (() => {
        if (state.bakedTexture === null)
            return;
        const bytes = encodeBakedTextureArtifact(state.bakedTexture);
        const url = URL.createObjectURL(new Blob([bytes.slice().buffer as ArrayBuffer], { type: "application/vnd.axiom.texture" }));
        const anchor = state.documentValue!.createElement("a");
        anchor.href = url;
        anchor.download = "baked.axtexture";
        anchor.click();
        URL.revokeObjectURL(url);
        state.materialStatus!.textContent = "Canonical baked texture exported.";
    }) as EventListener;
    const onPreviewEnvironment = (() => {
        if (state.engine === null)
            return;
        const preset = state.previewEnvironment!.value;
        if (preset === "night") {
            setSceneClearColor(state.engine, .005, .008, .02, 1);
            setSceneAmbientHemisphere(state.engine, .03, .05, .12, .005, .008, .015);
            setSceneDirectionalLightIntensity(state.engine, .25);
        }
        else if (preset === "outdoor") {
            setSceneClearColor(state.engine, .18, .28, .42, 1);
            setSceneAmbientHemisphere(state.engine, .4, .55, .8, .12, .1, .08);
            setSceneDirectionalLightIntensity(state.engine, 4);
        }
        else {
            setSceneClearColor(state.engine, .025, .025, .03, 1);
            setSceneAmbientHemisphere(state.engine, .25, .27, .3, .04, .04, .045);
            setSceneDirectionalLightIntensity(state.engine, 2);
        }
        state.materialStatus!.textContent = `${preset} preview environment applied.`;
    }) as EventListener;
    const onPublishTexture = (() => {
        if (state.bakedTexture === null || state.texturePublisher === null)
            return;
        const bytes = encodeBakedTextureArtifact(state.bakedTexture), name = `${state.assetName || "Generated"} Texture`;
        const button = state.publishTexture, publisher = state.texturePublisher;
        button!.disabled = true;
        state.materialStatus!.textContent = "Publishing baked texture…";
        void publisher(bytes, name).then(() => {
            if (!state.closed)
                state.materialStatus!.textContent = "Baked texture added to project.";
        }, error => {
            if (!state.closed)
                state.materialStatus!.textContent = error instanceof Error ? error.message : "Texture publication failed";
        })
            .finally(() => {
            if (!state.closed)
                state.publishTexture!.disabled = state.bakedTexture === null || state.texturePublisher === null;
        });
    }) as EventListener;
    const onClose = (() => closeAssetViewerUi(facade)) as EventListener;
    const onOverlay = (() => drawAssetViewerOverlay(state)) as EventListener;
    for (const [port, eventType, listener] of [[file, "change", onFile], [animation, "change", onAnimation], [play, "click", onPlay],
        [timeline, "input", onTimeline], [material, "change", onMaterial], [applyMaterial, "click", onApplyMaterial],
        [importMaterialAction, "click", onImportMaterialAction], [importMaterial, "change", onImportMaterial],
        [exportMaterial, "click", onExportMaterial],
        [bakeOrm, "click", onBakeOrm],
        [proceduralTexture, "click", onProceduralTexture],
        [exportTexture, "click", onExportTexture],
        [previewEnvironment, "change", onPreviewEnvironment],
        [publishTexture, "click", onPublishTexture],
        ...overlayToggles.map(input => [input, "change", onOverlay] as const),
        [close, "click", onClose]] as const) {
        port.addEventListener(eventType, listener);
        state.listeners.push([port, eventType, listener]);
    }
    return facade;
}
/** AX-APP-197 */
export function openAssetViewerUi(ui: AssetViewerUi): void {
    const state = requireUi(ui);
    state.visible = true;
    state.root!.hidden = false;
    state.file!.focus();
}
/** AX-APP-198 */
export function closeAssetViewerUi(ui: AssetViewerUi): void {
    const state = requireUi(ui);
    if (!state.visible)
        return;
    state.visible = false;
    state.root!.hidden = true;
    releaseAsset(state);
    state.status!.textContent = "Choose a GLB model";
    state.diagnostics!.textContent = "No model loaded.";
    state.diagnosticSnapshot = null;
}
/** AX-APP-199 */
export function destroyAssetViewerUi(ui: AssetViewerUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("Asset Viewer UI is foreign");
    if (state.closed)
        return;
    if (state.visible)
        closeAssetViewerUi(ui);
    else
        releaseAsset(state);
    for (const [port, eventType, listener] of state.listeners)
        port.removeEventListener(eventType, listener);
    state.listeners.length = 0;
    state.root = null;
    state.documentValue = null;
    state.canvas = null;
    state.file = null;
    state.animation = null;
    state.play = null;
    state.timeline = null;
    state.material = null;
    state.materialStatus = null;
    state.baseColor = null;
    state.metallic = null;
    state.roughness = null;
    state.emissive = null;
    state.applyMaterial = null;
    state.importMaterial = null;
    state.importMaterialAction = null;
    state.exportMaterial = null;
    state.materialOverrides.clear();
    state.bakeOrm = null;
    state.texturePreview = null;
    state.decodedImages = Object.freeze([]);
    state.proceduralTexture = null;
    if (state.bakedTexture !== null)
        destroyBakedTexture(state.bakedTexture);
    state.bakedTexture = null;
    state.exportTexture = null;
    state.previewEnvironment = null;
    state.publishTexture = null;
    state.texturePublisher = null;
    state.overlay?.remove();
    state.overlay = null;
    state.overlayScene = null;
    state.overlayToggles = Object.freeze([]);
    state.close = null;
    state.status = null;
    state.diagnostics = null;
    state.closed = true;
}
/** AX-APP-337 */
export function copyAssetViewerDiagnostics(ui: AssetViewerUi): AssetViewerDiagnosticSnapshot | null {
    const state = requireUi(ui), value = state.diagnosticSnapshot;
    return value === null ? null : Object.freeze({ ...value, warnings: Object.freeze([...value.warnings]) });
}
/** AX-APP-404 */
export function setAssetViewerTexturePublisher(ui: AssetViewerUi, publisher: AssetViewerTexturePublisher | null): void {
    const state = requireUi(ui);
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("Asset Viewer texture publisher is invalid");
    state.texturePublisher = publisher;
    state.publishTexture!.disabled = publisher === null || state.bakedTexture === null;
}
/** AX-APP-443 */
export function setAssetViewerDebugOverlay(ui: AssetViewerUi, overlay: "skeleton" | "weights" | "lod" | "collision", enabled: boolean): void {
    const state = requireUi(ui), index = ["skeleton", "weights", "lod", "collision"].indexOf(overlay);
    if (index < 0 || typeof enabled !== "boolean")
        throw new RangeError("Asset Viewer overlay request is invalid");
    state.overlayToggles[index]!.checked = enabled;
    drawAssetViewerOverlay(state);
}
