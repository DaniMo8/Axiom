import type { DecodedGltfScene, ScenePrimitive } from "../assets/glb-scene.ts";
import { applyAdditiveAnimation, createAdditiveAnimationWorkspace, type AdditiveAnimationWorkspace } from "../animation/additive.ts";
import { beginAnimationBlend, createAnimationBlendWorkspace, sampleAnimationBlend, type AnimationBlendWorkspace } from "../animation/blend.ts";
import { createJointInfluenceBounds, updateJointInfluenceBound, type JointInfluenceBounds } from "../animation/bounds.ts";
import { createAnimationPlayer,
createJointPalette, sampleAnimationPlayer, updateJointPalette, type AnimationPlayer, type JointPalette } from "../animation/player.ts";
import { createRootMotionState, extractRootMotion, type RootMotionState } from "../animation/root-motion.ts";
import { createFrameHistory, recordFrameSample, type FrameHistory } from "../diagnostics/frame-history.ts";
import { createGpuTimerPool, destroyGpuTimerPool, resolveGpuTimer, type GpuTimerPool } from "../diagnostics/gpu-timer.ts";
import { createPbrProgram, destroyPbrProgram, type PbrProgram } from "../gpu/pbr-resources.ts";
import { createSceneIndexedMesh, createSkinnedSceneIndexedMesh, type SceneIndexedMesh } from "../gpu/textured-resources.ts";
import { createLinearTextureFromSource, createSrgbTexture2D, createSrgbTextureFromSource, destroyTexture2D, type OwnedTexture2D } from "../gpu/texture2d.ts";
import { createTextureSampler, destroyTextureSampler, type OwnedTextureSampler } from "../gpu/texture-sampler.ts";
import { destroyIndexedMesh } from "../gpu/webgl-resources.ts";
import { attachRigidInstanceAttributes,
createRigidInstanceBuffer, destroyRigidInstanceBuffer, type RigidInstanceBuffer } from "../gpu/rigid-instance-buffer.ts";
import { createSelectionOutlineProgram, destroySelectionOutlineProgram, type SelectionOutlineProgram } from "../gpu/selection-outline.ts";
import { createCosmeticParticleRenderer, destroyCosmeticParticleRenderer, type CosmeticParticleRenderer } from "../gpu/cosmetic-particle-renderer.ts";
import { destroyCosmeticParticleField, type CosmeticParticleField } from "../particles/cosmetic-particle-field.ts";
import { mat4InvertAffine, mat4LookAt, mat4Multiply, mat4Perspective } from "../math/mat4.ts";
import { acquireWebGL2Context, resizeDrawingBuffer } from "../platform/webgl-platform.ts";
import { advanceFixedClock, createFixedClock, type FixedClock } from "../platform/fixed-clock.ts";
import { detectRendererCapabilities, selectInitialQualityTier, type RendererCapabilities } from "../platform/renderer-capabilities.ts";
import { probeHdrFramebuffer } from "../gpu/hdr-framebuffer-probe.ts";
import { destroyHdrPostTarget, type HdrPostTarget } from "../gpu/hdr-post-target.ts";
import { destroyDirectionalShadowTarget, type DirectionalShadowTarget } from "../gpu/directional-shadow.ts";
import { extractFrustumPlanes } from "../render/frustum.ts";
import { createResolutionController, type ResolutionController } from "../render/resolution-controller.ts";
import { buildMaterialPassQueues, createMaterialPassQueues, type MaterialPassQueues } from "../render/material-pass-queues.ts";
import { buildCanonicalRenderWorkQueue,
createCanonicalRenderWorkQueue, destroyCanonicalRenderWorkQueue, type CanonicalRenderWorkQueue } from "../render/canonical-render-work.ts";
import { createVisibilityQueue, type VisibilityQueue } from "../render/visibility-queue.ts";
import { buildPortalRoomVisibility,
filterPortalVisibilityCandidates, type PortalVisibilityGraph, type PortalVisibilityWorkspace } from "../render/portal-visibility.ts";
import { createDynamicAabbTree, destroyDynamicAabbTree,
insertDynamicAabbProxy, moveDynamicAabbProxy, queryDynamicAabbTreeFrustum, type DynamicAabbTree } from "../spatial/dynamic-aabb-tree.ts";
import { createSceneEntityBinding, destroySceneEntityBinding, resolveSceneNodeEntityHandle,
resolveSceneNodeEntityOrder, type SceneEntityBinding, type SceneEntityNodeDescriptor } from "../entity/scene-entity-binding.ts";
import { panOrbitTarget, writeOrbitCamera } from "../scene/orbit-camera.ts";
import { writeCameraRay } from "../interaction/ray.ts";
import { createTriangleBvh, destroyTriangleBvh, intersectTriangleBvhRay, type TriangleBvh } from "../interaction/triangle-bvh.ts";
import { createSceneGraph, updateSceneWorldTransforms, type SceneGraph } from "../scene/scene-graph.ts";
import { submitSceneFrame } from "./scene-submission.ts";
import { startSceneEngine, stopSceneEngine } from "./scene-lifecycle.ts";
import { beginSceneAnimationOverrideTransition, commitSceneAnimationOverrideTransition, destroySceneAnimationOverride,
sampleSceneAnimationOverride, sampleSceneAnimationOverrideTransition, selectSceneAnimationOverrideClip } from "./scene-animation-override.ts";
interface PrimitiveResource {
    readonly source: ScenePrimitive;
    readonly pickingBvh: TriangleBvh;
    mesh: SceneIndexedMesh | null;
}
function worldSphereRayParameter(ox:
number, oy: number, oz: number, dx: number, dy: number, dz: number, cx: number, cy: number, cz: number, radius: number): number {
    if (radius <= 0)
        return Infinity;
    const mx = ox - cx, my = oy - cy, mz = oz - cz, projected = mx * dx + my * dy + mz * dz;
    const discriminant = projected * projected - (mx * mx + my * my + mz * mz - radius * radius);
    if (discriminant < 0)
        return Infinity;
    const root = Math.sqrt(discriminant), near = -projected - root, far = -projected + root;
    return near >= 0 ? near : far >= 0 ? far : Infinity;
}
function samplerDescriptorKey(descriptor: {
    readonly magFilter: number;
    readonly minFilter: number;
    readonly wrapS: number;
    readonly wrapT: number;
}): string { return `${descriptor.magFilter}:${descriptor.minFilter}:${descriptor.wrapS}:${descriptor.wrapT}`; }
export interface SceneEngine {
    readonly canvas: HTMLCanvasElement;
    readonly diagnostics: HTMLElement;
    readonly timeline: HTMLInputElement | null;
    readonly timeOutput: HTMLOutputElement | null;
    readonly gl: WebGL2RenderingContext;
    readonly asset: DecodedGltfScene;
    readonly graph: SceneGraph;
    animationPlayer: AnimationPlayer | null;
    readonly animationBlend: AnimationBlendWorkspace | null;
    additiveWorkspace: AdditiveAnimationWorkspace | null;
    additiveWeight: number;
    additiveTime: number;
    additiveMask: Float32Array | null;
    rootMotionState: RootMotionState | null;
    rootMotionInPlace: boolean;
    readonly rootMotionAccumulated: Float32Array;
    activeAnimationClip: number;
    readonly jointPalettes: readonly (JointPalette | null)[];
    readonly jointBounds: readonly (JointInfluenceBounds | null)[];
    readonly primitiveResources: PrimitiveResource[];
    readonly srgbTextures: (OwnedTexture2D | null)[];
    readonly linearTextures: (OwnedTexture2D | null)[];
    readonly textureSamplers: (OwnedTextureSampler | null)[];
    defaultSampler: OwnedTextureSampler | null;
    fallbackTexture: OwnedTexture2D | null;
    program: PbrProgram | null;
    outlineProgram: SelectionOutlineProgram | null;
    rigidInstanceBuffer: RigidInstanceBuffer | null;
    particleField: CosmeticParticleField | null;
    particleRenderer: CosmeticParticleRenderer | null;
    particleInstances: Float32Array | null;
    readonly particleColor: Float32Array;
    readonly particleTranslation: Float32Array;
    particleTick: number;
    readonly rigidInstanceMatrices: Float32Array;
    readonly instancePrimitives: Uint32Array;
    readonly instanceNodes: Uint32Array;
    readonly instanceEntityHandles: Uint32Array;
    readonly instanceEntityOrders: Uint32Array;
    readonly instanceEntityIds?: readonly string[];
    readonly entityBinding: SceneEntityBinding;
    readonly centers: Float32Array;
    readonly worldCenters: Float32Array;
    readonly worldRadii: Float32Array;
    readonly materialModes: Uint8Array;
    readonly materialFactorOverrides: Float32Array;
    readonly materialPasses: MaterialPassQueues;
    readonly canonicalWork: CanonicalRenderWorkQueue;
    readonly workPass: Uint32Array;
    readonly workProgram: Uint32Array;
    readonly workMaterial: Uint32Array;
    readonly workPrimitive: Uint32Array;
    readonly workEntityOrder: Uint32Array;
    readonly centerViews: readonly Float32Array[];
    readonly radii: Float32Array;
    readonly visibility: VisibilityQueue;
    readonly spatialTree: DynamicAabbTree;
    readonly spatialProxies: Float64Array;
    readonly spatialQueryProxies: Float64Array;
    readonly spatialQueryEntities: Float64Array;
    portalVisibilityGraph?: PortalVisibilityGraph | null;
    portalVisibilityWorkspace?: PortalVisibilityWorkspace | null;
    portalInstanceRooms?: Uint16Array | null;
    portalVisibleRooms?: Uint16Array | null;
    portalCamera?: Float64Array | null;
    portalCurrentRoom?: number;
    readonly planes: Float32Array;
    readonly projection: Float32Array;
    readonly view: Float32Array;
    readonly viewProjection: Float32Array;
    readonly cameraPosition: Float32Array;
    readonly cameraTarget: Float32Array;
    readonly up: Float32Array;
    readonly lightDirection: Float32Array;
    directionalLightIntensity: number;
    readonly clearColor: Float32Array;
    readonly pointLightData: Float32Array;
    pointLightCount: number;
    interactionEnabled: boolean;
    readonly history: FrameHistory;
    readonly statistics: Float32Array;
    readonly resolutionController: ResolutionController;
    readonly simulationClock: FixedClock;
    capabilities: RendererCapabilities;
    hdrFramebufferSupported: boolean;
    hdrPostTarget: HdrPostTarget | null;
    shadowTarget: DirectionalShadowTarget | null;
    shadowSupported: boolean;
    readonly shadowMatrix: Float32Array;
    qualityTier: 0 | 1 | 2;
    exposure: number;
    readonly ambientSky: Float32Array;
    readonly ambientGround: Float32Array;
    fogDensity: number;
    readonly fogColor: Float32Array;
    timerPool: GpuTimerPool | null;
    lastGpuMs: number;
    gpuBytes: number;
    readonly preparationBytes: number;
    poseGeneration: number;
    cameraGeneration: number;
    preparedPoseGeneration: number;
    preparedCameraGeneration: number;
    readonly preparedCameraValues: Float64Array;
    readonly submissionResult: Float64Array;
    readonly pickWorldMatrix: Float32Array;
    readonly pickInverseMatrix: Float32Array;
    readonly pickLocalOrigin: Float32Array;
    readonly pickLocalDirection: Float32Array;
    readonly pickTriangleHit: Float64Array;
    readonly maxWidth: number;
    readonly maxHeight: number;
    yaw: number;
    pitch: number;
    distance: number;
    verticalFov: number;
    nearPlane: number;
    farPlane: number;
    dragMode: 0 | 1 | 2;
    running: boolean;
    destroyed: boolean;
    contextLost: boolean;
    imagesClosed: boolean;
    frame: number;
    previous: number;
    diagnosticCountdown: number;
    animationTime: number;
    animationPaused: boolean;
    animationSpeed: number;
    selectedNode: number;
    onFrame: (time: number) => void;
    onDown: (event: PointerEvent) => void;
    onMove: (event: PointerEvent) => void;
    onUp: (event: PointerEvent) => void;
    onWheel: (event: WheelEvent) => void;
    onContextMenu: (event: MouseEvent) => void;
    onLost: (event: Event) => void;
    onRestored: () => void;
}
function destroyGpuResources(engine: SceneEngine): void {
    if (engine.hdrPostTarget !== null) {
        destroyHdrPostTarget(engine.gl, engine.hdrPostTarget);
        engine.hdrPostTarget = null;
    }
    if (engine.shadowTarget !== null) {
        destroyDirectionalShadowTarget(engine.gl, engine.shadowTarget);
        engine.shadowTarget = null;
    }
    if (engine.timerPool !== null) {
        destroyGpuTimerPool(engine.gl, engine.timerPool);
        engine.timerPool = null;
    }
    for (const texture of engine.srgbTextures)
        if (texture !== null)
            destroyTexture2D(engine.gl, texture);
    for (const texture of engine.linearTextures)
        if (texture !== null)
            destroyTexture2D(engine.gl, texture);
    const samplers = new Set<OwnedTextureSampler>();
    for (const sampler of engine.textureSamplers)
        if (sampler !== null)
            samplers.add(sampler);
    if (engine.defaultSampler !== null)
        samplers.add(engine.defaultSampler);
    for (const sampler of samplers)
        destroyTextureSampler(engine.gl, sampler);
    engine.textureSamplers.fill(null);
    engine.defaultSampler = null;
    engine.srgbTextures.fill(null);
    engine.linearTextures.fill(null);
    if (engine.fallbackTexture !== null) {
        destroyTexture2D(engine.gl, engine.fallbackTexture);
        engine.fallbackTexture = null;
    }
    for (const primitive of engine.primitiveResources)
        if (primitive.mesh !== null) {
            destroyIndexedMesh(engine.gl, primitive.mesh);
            primitive.mesh = null;
        }
    if (engine.rigidInstanceBuffer !== null) {
        destroyRigidInstanceBuffer(engine.gl, engine.rigidInstanceBuffer);
        engine.rigidInstanceBuffer = null;
    }
    if (engine.particleRenderer !== null) {
        destroyCosmeticParticleRenderer(engine.gl, engine.particleRenderer);
        engine.particleRenderer = null;
    }
    if (engine.program !== null) {
        destroyPbrProgram(engine.gl, engine.program);
        engine.program = null;
    }
    if (engine.outlineProgram !== null) {
        destroySelectionOutlineProgram(engine.gl, engine.outlineProgram);
        engine.outlineProgram = null;
    }
    engine.gpuBytes = 0;
}
function createGpuResources(engine: SceneEngine): void {
    engine.program = createPbrProgram(engine.gl);
    try {
        engine.outlineProgram = createSelectionOutlineProgram(engine.gl);
        engine.rigidInstanceBuffer = createRigidInstanceBuffer(engine.gl, engine.instanceNodes.length);
        engine.fallbackTexture = createSrgbTexture2D(engine.gl, 1, 1, new Uint8Array([255, 255, 255, 255]));
        const defaultDescriptor = { magFilter: 9729 as const, minFilter: 9987 as const, wrapS: 10497 as const, wrapT: 10497 as const };
        engine.defaultSampler = createTextureSampler(engine.gl, defaultDescriptor);
        const samplerOwners = new Map<string, OwnedTextureSampler>([[samplerDescriptorKey(defaultDescriptor), engine.defaultSampler]]);
        for (let sampler = 0; sampler < (engine.asset.samplers?.length ?? 0); sampler += 1) {
            const descriptor = engine.asset.samplers![sampler]!, key = samplerDescriptorKey(descriptor), existing = samplerOwners.get(key);
            if (existing !== undefined)
                engine.textureSamplers[sampler] = existing;
            else {
                const owner = createTextureSampler(engine.gl, descriptor);
                samplerOwners.set(key, owner);
                engine.textureSamplers[sampler] = owner;
            }
        }
        for (const primitive of engine.primitiveResources) {
            primitive.mesh = primitive.source.skinAttributes === undefined ?
                createSceneIndexedMesh(engine.gl, primitive.source.vertices, primitive.source.indices) : createSkinnedSceneIndexedMesh(engine
                .gl, primitive.source.vertices, primitive.source.indices, primitive.source.skinAttributes.joints, primitive.source.skinAttributes.weights);
            attachRigidInstanceAttributes(engine.gl, engine.rigidInstanceBuffer, primitive.mesh);
        }
        const srgbRequired = new Uint8Array(engine.asset.images.length), linearRequired = new Uint8Array(engine.asset.images.length);
        for (const material of engine.asset.materials) {
            if (material.baseColorImage >= 0)
                srgbRequired[material.baseColorImage] = 1;
            if (material.emissiveImage >= 0)
                srgbRequired[material.emissiveImage] = 1;
            if (material.metallicRoughnessImage >= 0)
                linearRequired[material.metallicRoughnessImage] = 1;
            if (material.normalImage >= 0)
                linearRequired[material.normalImage] = 1;
            if (material.occlusionImage >= 0)
                linearRequired[material.occlusionImage] = 1;
        }
        for (let image = 0; image < srgbRequired.length; image += 1)
            if (srgbRequired[image] !== 0) {
                const source = engine.asset.decodedImages[image]!;
                engine.srgbTextures[image] = source.rgbaPixels === undefined
                    ? createSrgbTextureFromSource(engine.gl, source.width, source.height, source as unknown as TexImageSource)
                    : createSrgbTexture2D(engine.gl, source.width, source.height, source.rgbaPixels);
            }
        for (let image = 0; image < linearRequired.length; image += 1)
            if (linearRequired[image] !== 0) {
                const source = engine.asset.decodedImages[image]!;
                engine.linearTextures[image] = createLinearTextureFromSource(engine.gl, source.width, source.height, source as unknown as TexImageSource);
            }
        engine.timerPool = createGpuTimerPool(engine.gl, 4);
        if (engine.particleField !== null)
            engine.particleRenderer = createCosmeticParticleRenderer(engine.gl, engine.particleField.capacity);
        engine.gpuBytes = calculateSceneGpuBytes(engine);
    }
    catch (error) {
        destroyGpuResources(engine);
        throw error;
    }
}
function closeImages(engine: SceneEngine): void {
    if (engine.imagesClosed)
        return;
    for (const image of engine.asset.decodedImages)
        image.close?.();
    engine.imagesClosed = true;
}
function advanceSceneGeneration(engine: SceneEngine, domain: "pose" | "camera"): number {
    const current = domain === "pose" ? engine.poseGeneration : engine.cameraGeneration;
    if (!Number.isSafeInteger(current) || current < 1)
        throw new RangeError("scene generation is invalid");
    if (current === Number.MAX_SAFE_INTEGER) {
        engine.poseGeneration = 1;
        engine.cameraGeneration = 1;
        engine.preparedPoseGeneration = 0;
        engine.preparedCameraGeneration = 0;
        return 1;
    }
    const next = current + 1;
    if (domain === "pose")
        engine.poseGeneration = next;
    else
        engine.cameraGeneration = next;
    return next;
}
function stepSceneAnimation(engine: SceneEngine, delta: number): void {
    if (engine.animationPlayer === null || delta === 0)
        return;
    if (engine.animationBlend?.active === true) {
        const overrideComplete = sampleSceneAnimationOverrideTransition(engine, engine.animationBlend, delta);
        const complete = overrideComplete ?? sampleAnimationBlend(engine.animationBlend, delta);
        engine.animationTime = engine.animationBlend.targetTime;
        if (complete) {
            const published = createAnimationPlayer(engine.asset, engine.graph, engine.animationBlend.targetClip);
            if (overrideComplete !== null)
                commitSceneAnimationOverrideTransition(engine, engine.animationBlend.targetClip, published);
            engine.animationPlayer = published;
            engine.activeAnimationClip = engine.animationBlend.targetClip;
            if (!sampleSceneAnimationOverride(engine, published, engine.animationTime))
                sampleAnimationPlayer(published, engine.animationTime);
            engine.animationBlend.active = false;
        }
    }
    else {
        engine.animationTime += delta;
        if (!sampleSceneAnimationOverride(engine, engine.animationPlayer, engine.animationTime))
            sampleAnimationPlayer(engine.animationPlayer, engine.animationTime);
        if (engine.additiveWorkspace !== null) {
            engine.additiveTime += delta;
            applyAdditiveAnimation(engine
                .additiveWorkspace, engine.animationPlayer, engine.additiveTime, engine.additiveWeight, engine.additiveMask ?? undefined);
        }
        if (engine.rootMotionState !== null) {
            const motion = extractRootMotion(engine.rootMotionState, engine.animationPlayer, engine.animationTime, engine.rootMotionInPlace);
            for (let component = 0; component < 3; component += 1)
                engine.rootMotionAccumulated[component] = engine.rootMotionAccumulated[component]! + motion[component]!;
        }
    }
}
function sampleScenePoseAtCurrentTime(engine: SceneEngine): void {
    const player = engine.animationPlayer;
    if (player === null)
        return;
    if (!sampleSceneAnimationOverride(engine, player, engine.animationTime))
        sampleAnimationPlayer(player, engine.animationTime);
    if (engine.additiveWorkspace !== null)
        applyAdditiveAnimation(engine.additiveWorkspace, player, engine.additiveTime, engine.additiveWeight, engine.additiveMask ?? undefined);
    updateSceneWorldTransforms(engine.graph);
    for (const palette of engine.jointPalettes)
        if (palette !== null)
            updateJointPalette(palette);
    for (let instance = 0; instance < engine.jointBounds.length; instance += 1) {
        const bounds = engine.jointBounds[instance]!;
        if (bounds !== null) {
            const palette = engine.jointPalettes[engine.instanceNodes[instance]!]!;
            engine.radii[instance] = updateJointInfluenceBound(engine.centerViews[instance]!, bounds, palette.matrices);
        }
    }
    advanceSceneGeneration(engine, "pose");
}
function createSceneRootMask(asset: DecodedGltfScene): Uint8Array {
    const mask = new Uint8Array(asset.nodes.length), children: number[][] = Array.from({ length: asset.nodes.length }, () => []);
    for (let node = 0; node < asset.nodes.length; node += 1) {
        const parent = asset.nodes[node]!.parent;
        if (parent >= 0)
            children[parent]!.push(node);
    }
    const stack = Array.from(asset.roots);
    while (stack.length > 0) {
        const node = stack.pop()!;
        if (mask[node] !== 0)
            continue;
        mask[node] = 1;
        for (const child of children[node]!)
            stack.push(child);
    }
    return mask;
}
function filterSpatialVisibility(engine: SceneEngine, candidateCount: number): void {
    let visibleCount = 0;
    for (let candidate = 0; candidate < candidateCount; candidate += 1) {
        const instance = engine.spatialQueryEntities[candidate]! - 1, center = instance * 3;
        const x = engine.worldCenters[center]!, y = engine.worldCenters[center + 1]!, z = engine.worldCenters[center + 2]!;
        const radius = engine.worldRadii[instance]!;
        let visible = true;
        for (let plane = 0; plane < 6; plane += 1) {
            const offset = plane * 4;
            if (engine.planes[offset]! * x + engine.planes[offset + 1]! * y + engine.planes[offset + 2]! * z
                + engine.planes[offset + 3]! < -radius) {
                visible = false;
                break;
            }
        }
        if (visible)
            engine.visibility.indices[visibleCount++] = instance;
    }
    engine.visibility.count = visibleCount;
}
function createPreviewSceneEntityIds(seed: string, count: number): readonly string[] {
    if (!/^[0-9a-f]{32}$/u.test(seed) || !Number.isInteger(count) || count < 1 || count > 100000)
        throw new RangeError("preview scene identity inputs are invalid");
    return Object.freeze(Array.from({ length: count }, (_, index) => {
        const hex = `${seed.slice(0, 20)}${index.toString(16).padStart(12, "0")}`;
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`;
    }));
}
/** AX-APP-013 */
export function createSceneEngine(canvas: HTMLCanvasElement, diagnostics: HTMLElement, asset: DecodedGltfScene, timeline:
HTMLInputElement | null = null, timeOutput: HTMLOutputElement | null = null, previewIdentitySeed = "00d80d51233660e8e40c074104afc657"): SceneEngine {
    let ownership: SceneEngine | null = null, entityBinding: SceneEntityBinding | null = null;
    const triangleBvhs: TriangleBvh[] = [];
    try {
        if (asset.primitiveCount < 1)
            throw new RangeError("scene must contain at least one primitive");
        const gl = acquireWebGL2Context(canvas), capabilities = detectRendererCapabilities(gl), qualityTier
        = selectInitialQualityTier(capabilities), maximum = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array, graph = createSceneGraph(asset);
        updateSceneWorldTransforms(graph);
        const entityNodes = Object.freeze(asset.nodes.map(node => Object.freeze({ parent: node.parent, mesh: node.mesh >= 0, skin: node.skin >= 0,
            translation: Object.freeze([node.localMatrix[12]!, node.localMatrix[13]!, node.localMatrix[14]!]) }) as SceneEntityNodeDescriptor));
        const nodeEntityIds = createPreviewSceneEntityIds(previewIdentitySeed, asset.nodes.length);
        entityBinding = createSceneEntityBinding(entityNodes, nodeEntityIds, asset.nodes.length);
        const animationPlayer = asset.animations.length > 0 ? createAnimationPlayer(asset,
        graph, 0) : null, animationBlend = animationPlayer === null ? null : createAnimationBlendWorkspace(asset, graph), jointPalettes: (JointPalette
        | null)[] = asset.nodes.map((node, nodeIndex) => node.skin >= 0 ? createJointPalette(asset.skins[node.skin]!, graph, nodeIndex) : null);
        for (const palette of jointPalettes)
            if (palette !== null)
                updateJointPalette(palette);
        const primitiveResources: PrimitiveResource[] = [];
        const primitiveLookup: number[][] = [];
        for (const mesh of asset.meshes) {
            const lookup: number[] = [];
            for (const primitive of mesh.primitives) {
                lookup.push(primitiveResources.length);
                const pickingBvh = createTriangleBvh(primitive.vertices, primitive.indices, 8, 0, 8);
                triangleBvhs.push(pickingBvh);
                primitiveResources.push({ source: primitive, pickingBvh, mesh: null });
            }
            primitiveLookup.push(lookup);
        }
        const sceneNodeMask = createSceneRootMask(asset);
        let instanceCount = 0;
        for (let nodeIndex = 0; nodeIndex < asset.nodes.length; nodeIndex += 1) {
            const node = asset.nodes[nodeIndex]!;
            if (sceneNodeMask[nodeIndex] !== 0 && node.mesh >= 0)
                instanceCount += asset.meshes[node.mesh]!.primitives.length;
        }
        if (instanceCount < 1 || instanceCount > 100000)
            throw new RangeError("scene instance count is invalid");
        const instancePrimitives = new Uint32Array(instanceCount),
        instanceNodes = new Uint32Array(instanceCount), instanceEntityHandles = new Uint32Array(instanceCount), instanceEntityOrders
        = new Uint32Array(instanceCount), instanceEntityIds = new Array<string>(instanceCount), centers = new Float32Array(instanceCount * 3),
        worldCenters = new Float32Array(instanceCount * 3), worldRadii = new Float32Array(instanceCount), materialModes
        = new Uint8Array(instanceCount), centerViews: Float32Array[] = Array.from({ length: instanceCount }, (_, index) => centers.subarray(index * 3,
        index * 3 + 3)), radii = new Float32Array(instanceCount), jointBounds: (JointInfluenceBounds | null)[] = new Array(instanceCount).fill(null);
        let instance = 0;
        for (let nodeIndex = 0; nodeIndex < asset.nodes.length; nodeIndex += 1) {
            const node = asset.nodes[nodeIndex]!, meshIndex = node.mesh;
            if (sceneNodeMask[nodeIndex] === 0 || meshIndex < 0)
                continue;
            const mesh = asset.meshes[meshIndex]!;
            for (let primitiveIndex = 0; primitiveIndex < mesh.primitives.length; primitiveIndex += 1) {
                const primitive = mesh.primitives[primitiveIndex]!;
                instancePrimitives[instance] = primitiveLookup[meshIndex]![primitiveIndex]!;
                instanceNodes[instance] = nodeIndex;
                instanceEntityHandles[instance] = resolveSceneNodeEntityHandle(entityBinding, nodeIndex);
                instanceEntityOrders[instance] = resolveSceneNodeEntityOrder(entityBinding, nodeIndex);
                instanceEntityIds[instance] = nodeEntityIds[nodeIndex]!;
                centers.set(primitive.boundingCenter, instance * 3);
                radii[instance] = primitive.boundingRadius;
                const material = primitive.material >= 0 ? asset.materials[primitive.material] : undefined;
                materialModes[instance] = material?.alphaMode === "BLEND" ? 2 : material?.alphaMode === "MASK" ? 1 : 0;
                if (node.skin >= 0) {
                    const bounds = createJointInfluenceBounds(primitive, asset.skins[node.skin]!);
                    jointBounds[instance] = bounds;
                    radii[instance] = updateJointInfluenceBound(centerViews[instance]!, bounds, jointPalettes[nodeIndex]!.matrices);
                }
                instance += 1;
            }
        }
        const engine = {
            canvas, diagnostics, timeline, timeOutput, gl, asset,
            graph,
            animationPlayer,
            animationBlend, additiveWorkspace: null, additiveWeight: 0, additiveTime: 0, additiveMask: null, rootMotionState:
            null, rootMotionInPlace: false, rootMotionAccumulated: new Float32Array(3), activeAnimationClip: animationPlayer === null ?
                -1 : 0, jointPalettes, jointBounds, primitiveResources, srgbTextures: new Array<OwnedTexture2D | null>(asset.images.length).fill(null),
            linearTextures:
            new Array<OwnedTexture2D | null>(asset.images.length).fill(null), textureSamplers: new Array<OwnedTextureSampler
            | null>(asset.samplers?.length ?? 0).fill(null), defaultSampler: null, fallbackTexture: null, program: null, instancePrimitives,
            instanceNodes, instanceEntityHandles, instanceEntityOrders, instanceEntityIds: Object.freeze(instanceEntityIds), entityBinding,
            centers, worldCenters, worldRadii, materialModes,
            materialFactorOverrides: new Float32Array(asset.materials.length * 9).fill(Number.NaN),
            materialPasses: createMaterialPassQueues(instanceCount),
            canonicalWork: createCanonicalRenderWorkQueue(instanceCount), workPass: new Uint32Array(instanceCount),
            workProgram: new Uint32Array(instanceCount), workMaterial: new Uint32Array(instanceCount),
            workPrimitive: new Uint32Array(instanceCount), workEntityOrder: new Uint32Array(instanceCount),
            centerViews, radii, visibility: createVisibilityQueue(instanceCount), planes: new Float32Array(24),
            spatialTree: createDynamicAabbTree(instanceCount, .05), spatialProxies: new Float64Array(instanceCount),
            spatialQueryProxies: new Float64Array(instanceCount), spatialQueryEntities: new Float64Array(instanceCount),
            portalVisibilityGraph: null, portalVisibilityWorkspace: null, portalInstanceRooms: null,
            portalVisibleRooms: null, portalCamera: null, portalCurrentRoom: -1,
            projection: new Float32Array(16), view: new Float32Array(16), viewProjection: new Float32Array(16),
            cameraPosition: new Float32Array(3),
            cameraTarget: new Float32Array([0, 0, 0]), up: new Float32Array([0, 1, 0]), lightDirection: new Float32Array([.4, -1, .35]),
            pointLightData: new Float32Array(24), pointLightCount: 0, interactionEnabled: true,
            directionalLightIntensity: 3, clearColor: new Float32Array([.018, .028, .052, 1]),
            history: createFrameHistory(120), statistics: new Float32Array(4),
            resolutionController: createResolutionController(.5, 2, 2, 16.67, .125, 2, 8, 4), simulationClock: createFixedClock(1 / 60, .25, 8),
            capabilities,
            qualityTier, hdrFramebufferSupported: probeHdrFramebuffer(gl, 1, 1).supported, hdrPostTarget: null, shadowTarget: null, shadowSupported: true,
            shadowMatrix: new Float32Array(16), exposure: 1, ambientSky: new Float32Array(3),
            ambientGround: new Float32Array(3), fogDensity: 0,
            fogColor: new Float32Array([.12, .16, .24]), timerPool:
            null, outlineProgram: null, rigidInstanceBuffer: null, rigidInstanceMatrices: new Float32Array(instanceCount * 16), lastGpuMs: Number.NaN,
            gpuBytes: 0, preparationBytes: 0, poseGeneration: 1, cameraGeneration: 1, preparedPoseGeneration: 0,
            preparedCameraGeneration: 0, preparedCameraValues: new Float64Array(11).fill(Number.NaN), submissionResult: new Float64Array(2),
            pickWorldMatrix: new Float32Array(16), pickInverseMatrix: new Float32Array(16), pickLocalOrigin: new Float32Array(3),
            pickLocalDirection: new Float32Array(3), pickTriangleHit: new Float64Array(5),
            maxWidth: maximum[0]!, maxHeight: maximum[1]!, yaw: .55, pitch: .2, distance: 3.2, verticalFov: Math.PI / 3, nearPlane: .05,
            particleField: null, particleRenderer: null, particleInstances: null, particleColor: new Float32Array([.62, .82, 1, .42]),
            particleTranslation: new Float32Array(3), particleTick: 0,
            farPlane: 100, dragMode: 0, running: false, destroyed: false, contextLost:
            false, imagesClosed: false, frame: 0, previous: NaN, diagnosticCountdown: 0, animationTime: 0, animationPaused: false, animationSpeed: 1,
            selectedNode: -1,
        } as unknown as SceneEngine;
        Object.defineProperty(engine, "preparationBytes", { value: calculateScenePreparationBytes(engine), enumerable: true });
        ownership = engine;
        engine.onFrame = (time) => runSceneEngineFrame(engine, time);
        engine.onDown = (event) => {
            if (!engine.interactionEnabled)
                return;
            if (event.button !== 0 && event.button !== 1)
                return;
            engine.dragMode = event.button === 1 ? 2 : 1;
            if (event.button === 1)
                event.preventDefault();
            canvas.setPointerCapture(event.pointerId);
        };
        engine.onMove = (event) => {
            if (!engine.interactionEnabled)
                return;
            if (engine.dragMode === 1) {
                engine.yaw -= event.movementX * .006;
                engine.pitch = Math.max(-1.45, Math.min(1.45, engine.pitch - event.movementY * .006));
            }
            else if (engine.dragMode === 2)
                panOrbitTarget(engine.cameraTarget, engine.yaw,
                engine.pitch, engine.distance, event.movementX * 1.5, event.movementY * 1.5, Math.max(1, canvas.clientHeight), engine.verticalFov);
        };
        engine.onUp = (event) => {
            engine.dragMode = 0;
            if (canvas.hasPointerCapture(event.pointerId))
                canvas.releasePointerCapture(event.pointerId);
        };
        engine.onWheel = (event) => {
            if (engine.interactionEnabled) {
                event.preventDefault();
                engine.distance = Math.max(1.5, Math.min(300, engine.distance * Math.exp(event.deltaY * .001)));
            }
        };
        engine.onContextMenu = event => {
            if (engine.interactionEnabled)
                event.preventDefault();
        };
        engine.onLost = (event) => {
            event.preventDefault();
            engine.contextLost = true;
            engine.program = null;
            engine.outlineProgram = null;
            engine.rigidInstanceBuffer = null;
            engine.particleRenderer = null;
            engine.hdrPostTarget = null;
            engine.shadowTarget = null;
            engine.timerPool
                = null;
            engine.lastGpuMs = Number.NaN;
            engine.gpuBytes = 0;
            engine.fallbackTexture = null;
            engine.defaultSampler = null;
            engine.textureSamplers
                .fill(null);
            engine.srgbTextures.fill(null);
            engine.linearTextures.fill(null);
            for (const primitive of engine.primitiveResources)
                primitive.mesh = null;
        };
        engine.onRestored = () => {
            engine.contextLost = false;
            try {
                engine.capabilities = detectRendererCapabilities(engine.gl);
                engine.hdrFramebufferSupported = probeHdrFramebuffer(engine.gl, 1, 1).supported;
                engine.shadowSupported = true;
                engine.qualityTier = selectInitialQualityTier(engine.capabilities);
                createGpuResources(engine);
                advanceSceneGeneration(engine, "pose");
                advanceSceneGeneration(engine, "camera");
            }
            catch (error) {
                engine.diagnostics.textContent = `Context restoration failed: ${error instanceof Error ? error.message : "unknown error"}`;
                stopSceneEngine(engine);
            }
        };
        canvas.addEventListener("pointerdown", engine.onDown);
        canvas.addEventListener("pointermove", engine.onMove);
        canvas.addEventListener("pointerup", engine.onUp);
        canvas.addEventListener("pointercancel", engine.onUp);
        canvas.addEventListener("wheel", engine.onWheel, { passive: false });
        canvas.addEventListener("contextmenu", engine.onContextMenu);
        canvas.addEventListener("webglcontextlost", engine.onLost);
        canvas.addEventListener("webglcontextrestored", engine.onRestored);
        try {
            createGpuResources(engine);
        }
        catch (error) {
            destroySceneEngine(engine);
            throw error;
        }
        return engine;
    }
    catch (error) {
        if (ownership !== null)
            destroySceneEngine(ownership);
        else {
            if (entityBinding !== null)
                destroySceneEntityBinding(entityBinding);
            for (const bvh of triangleBvhs)
                destroyTriangleBvh(bvh);
            for (const image of asset.decodedImages)
                image.close?.();
        }
        throw error;
    }
}
/** AX-APP-016 */
export function destroySceneEngine(engine: SceneEngine): void {
    if (engine.destroyed)
        return;
    stopSceneEngine(engine);
    const canvas = engine.canvas;
    canvas.removeEventListener("pointerdown", engine.onDown);
    canvas.removeEventListener("pointermove", engine.onMove);
    canvas.removeEventListener("pointerup", engine.onUp);
    canvas.removeEventListener("pointercancel", engine.onUp);
    canvas.removeEventListener("wheel", engine.onWheel);
    canvas.removeEventListener("contextmenu", engine.onContextMenu);
    canvas.removeEventListener("webglcontextlost", engine.onLost);
    canvas.removeEventListener("webglcontextrestored", engine.onRestored);
    if (!engine.contextLost)
        destroyGpuResources(engine);
    destroySceneAnimationOverride(engine);
    if (engine.particleField !== null) {
        destroyCosmeticParticleField(engine.particleField);
        engine.particleField = null;
        engine.particleInstances = null;
    }
    destroyCanonicalRenderWorkQueue(engine.canonicalWork);
    destroyDynamicAabbTree(engine.spatialTree);
    for (const resource of engine.primitiveResources)
        destroyTriangleBvh(resource.pickingBvh);
    destroySceneEntityBinding(engine.entityBinding);
    engine.portalVisibilityGraph = null;
    engine.portalVisibilityWorkspace = null;
    engine.portalInstanceRooms = null;
    engine.portalVisibleRooms = null;
    engine.portalCamera = null;
    engine.portalCurrentRoom = -1;
    closeImages(engine);
    engine.destroyed = true;
}
/** AX-APP-032 */
export function setSceneNodeTranslation(engine: SceneEngine, nodeIndex: number, x: number, y: number, z: number): void {
    if (engine.destroyed || engine.contextLost)
        throw new Error("cannot edit an unavailable scene engine");
    if (!Number.isInteger(nodeIndex) || nodeIndex < 0 || nodeIndex >= engine.asset.nodes.length
        || !Number.isFinite(x) || x < -1e9 || x > 1e9 || !Number.isFinite(y) || y < -1e9 || y > 1e9
        || !Number.isFinite(z) || z < -1e9 || z > 1e9)
        throw new RangeError("scene node translation is invalid");
    const offset = nodeIndex * 16, local = engine.graph.localMatrices;
    const valueX = Math.fround(x) || 0, valueY = Math.fround(y) || 0, valueZ = Math.fround(z) || 0;
    if (local[offset + 12] !== valueX || local[offset + 13] !== valueY || local[offset + 14] !== valueZ) {
        local[offset + 12] = valueX;
        local[offset + 13] = valueY;
        local[offset + 14] = valueZ;
        advanceSceneGeneration(engine, "pose");
    }
}
/** AX-APP-439 */
export function previewSceneNodeLocalMatrix(engine: SceneEngine, nodeIndex: number, matrix: Float32Array): Readonly<{
    readonly nodeIndex: number;
    readonly poseGeneration: number;
}> {
    if (engine.destroyed || engine.contextLost)
        throw new Error("cannot preview an unavailable scene engine");
    if (!Number.isInteger(nodeIndex) || nodeIndex < 0 || nodeIndex >= engine.asset.nodes.length
        || !(matrix instanceof Float32Array) || matrix.length < 16
        || Array.from(matrix.subarray(0, 16)).some(value => !Number.isFinite(value))
        || matrix[3] !== 0 || matrix[7] !== 0 || matrix[11] !== 0 || matrix[15] !== 1)
        throw new RangeError("scene node local matrix preview is invalid");
    const offset = nodeIndex * 16, local = engine.graph.localMatrices;
    let changed = false;
    for (let index = 0; index < 16; index += 1)
        if (local[offset + index] !== matrix[index]) {
            changed = true;
            break;
        }
    if (changed) {
        local.set(matrix.subarray(0, 16), offset);
        advanceSceneGeneration(engine, "pose");
    }
    return Object.freeze({ nodeIndex, poseGeneration: engine.poseGeneration });
}
/** AX-APP-033 */
export function pickSceneNode(engine: SceneEngine, ndcX: number, ndcY: number, origin: Float32Array, direction: Float32Array, out: Float64Array): number {
    if (engine.destroyed || engine.contextLost)
        throw new Error("scene picking requires a live prepared engine");
    if (!Number.isFinite(ndcX) || ndcX < -1 || ndcX > 1 || !Number.isFinite(ndcY) || ndcY < -1 || ndcY > 1
        || !(origin instanceof Float32Array) || !(direction instanceof Float32Array) || !(out instanceof Float64Array)
        || origin.length < 3 || direction.length < 3 || out.length < 2 || engine.canvas.width < 1 || engine.canvas.height < 1)
        throw new RangeError("scene picking inputs are invalid");
    if (engine.preparedPoseGeneration !== engine.poseGeneration || engine.preparedCameraGeneration !== engine.cameraGeneration)
        throw new Error("scene picking data is stale");
    writeCameraRay(origin,
    direction, engine.cameraPosition, engine.cameraTarget, engine.up, ndcX, ndcY, engine.verticalFov, engine.canvas.width / engine.canvas.height);
    const ox = origin[0]!, oy = origin[1]!, oz = origin[2]!, dx = direction[0]!, dy = direction[1]!, dz = direction[2]!;
    let best = Infinity, bestNode = -1, bestInstance = -1, bestTriangle = -1, bestOrder = Infinity;
    for (let instance = 0; instance < engine.instanceNodes.length; instance += 1) {
        const center = instance * 3, sphere = worldSphereRayParameter(ox, oy, oz,
        dx, dy, dz, engine.worldCenters[center]!, engine.worldCenters[center + 1]!, engine.worldCenters[center + 2]!, engine.worldRadii[instance]!);
        if (!Number.isFinite(sphere) || sphere > best)
            continue;
        const primitive = engine.primitiveResources[engine.instancePrimitives[instance]!]!, node = engine.instanceNodes[instance]!;
        let parameter = sphere, triangle = -1;
        if (primitive.source.skinAttributes === undefined) {
            const matrixOffset = node * 16;
            for (let component = 0; component < 16; component += 1)
                engine.pickWorldMatrix[component] = engine.graph.worldMatrices[matrixOffset + component]!;
            try {
                mat4InvertAffine(engine.pickInverseMatrix, engine.pickWorldMatrix);
                const inverse = engine.pickInverseMatrix;
                engine.pickLocalOrigin[0] = inverse[0]! * ox + inverse[4]! * oy + inverse[8]! * oz + inverse[12]!;
                engine.pickLocalOrigin[1] = inverse[1]! * ox + inverse[5]! * oy + inverse[9]! * oz + inverse[13]!;
                engine.pickLocalOrigin[2] = inverse[2]! * ox + inverse[6]! * oy + inverse[10]! * oz + inverse[14]!;
                engine.pickLocalDirection[0] = inverse[0]! * dx + inverse[4]! * dy + inverse[8]! * dz;
                engine.pickLocalDirection[1] = inverse[1]! * dx + inverse[5]! * dy + inverse[9]! * dz;
                engine.pickLocalDirection[2] = inverse[2]! * dx + inverse[6]! * dy + inverse[10]! * dz;
                if (!intersectTriangleBvhRay(primitive.pickingBvh, engine.pickLocalOrigin, engine.pickLocalDirection, 1e-8, 0, engine.pickTriangleHit))
                    continue;
                triangle = engine.pickTriangleHit[0]!;
                parameter = engine.pickTriangleHit[1]!;
            }
            catch (error) {
                if (!(error instanceof RangeError))
                    throw error;
            }
        }
        const order = engine.instanceEntityOrders[instance]!;
        if (parameter < best || parameter === best && (order < bestOrder || order === bestOrder && (instance < bestInstance
            || instance === bestInstance && triangle < bestTriangle))) {
            best = parameter;
            bestNode = node;
            bestInstance = instance;
            bestTriangle = triangle;
            bestOrder = order;
        }
    }
    out[0] = best;
    out[1] = bestInstance;
    return bestNode;
}
/** AX-APP-058 */
export function setSceneSelectedNode(engine: SceneEngine, nodeIndex: number): void {
    if (engine.destroyed)
        throw new Error("cannot select on a destroyed scene engine");
    if (!Number.isInteger(nodeIndex) || nodeIndex < -1 || nodeIndex >= engine.graph.nodeCount)
        throw new RangeError("selected scene node is invalid");
    engine.selectedNode = nodeIndex;
}
/** AX-APP-037 */
export function setSceneCameraProjection(engine: SceneEngine, verticalFovDegrees: number, nearPlane: number, farPlane: number): void {
    if (engine.destroyed || engine.contextLost)
        throw new Error("camera projection requires a live engine");
    if (!Number.isFinite(verticalFovDegrees) || verticalFovDegrees < 10 || verticalFovDegrees > 150 || !Number.isFinite(nearPlane)
        || nearPlane < .001 || nearPlane > 1000 || !Number.isFinite(farPlane) || farPlane <= nearPlane || farPlane > 1e7
        || farPlane / nearPlane > 1e7)
        throw new RangeError("camera projection inputs are invalid");
    const verticalFov = verticalFovDegrees * Math.PI / 180;
    if (engine.verticalFov === verticalFov && engine.nearPlane === nearPlane && engine.farPlane === farPlane)
        return;
    engine.verticalFov = verticalFov;
    engine.nearPlane = nearPlane;
    engine.farPlane = farPlane;
    advanceSceneGeneration(engine, "camera");
}
/** AX-APP-038 */
export function setSceneOrbitCamera(engine:
SceneEngine, yaw: number, pitch: number, distance: number, targetX: number, targetY: number, targetZ: number): void {
    if (engine.destroyed || engine.contextLost)
        throw new Error("orbit authoring requires a live engine");
    if (![yaw, pitch, distance, targetX, targetY, targetZ].every(Number.isFinite) || Math.abs(yaw) > 1e12 || Math.abs(pitch) > 1.45
        || distance < .05 || distance > 1e7 || Math.abs(targetX) > 1e9 || Math.abs(targetY) > 1e9 || Math.abs(targetZ) > 1e9)
        throw new RangeError("orbit camera inputs are invalid");
    yaw = Object.is(yaw, -0) ? 0 : yaw;
    pitch = Object.is(pitch, -0) ? 0 : pitch;
    targetX = Object.is(targetX, -0) ? 0 : targetX;
    targetY = Object.is(targetY, -0) ? 0 : targetY;
    targetZ = Object.is(targetZ, -0) ? 0 : targetZ;
    if (engine.yaw === yaw && engine.pitch === pitch && engine.distance === distance && engine.cameraTarget[0] === Math.fround(targetX)
        && engine.cameraTarget[1] === Math.fround(targetY) && engine.cameraTarget[2] === Math.fround(targetZ))
        return;
    engine.yaw = yaw;
    engine.pitch = pitch;
    engine.distance = distance;
    engine.cameraTarget[0] = targetX;
    engine.cameraTarget[1] = targetY;
    engine.cameraTarget[2] = targetZ;
    advanceSceneGeneration(engine, "camera");
}
/** AX-APP-039 */
export function setSceneLightDirection(engine: SceneEngine, x: number, y: number, z: number): void {
    if (engine.destroyed || engine.contextLost)
        throw new Error("world lighting requires a live engine");
    const lengthSquared = x * x + y * y + z * z;
    if (![x, y, z].every(Number.isFinite) || !Number.isFinite(lengthSquared) || lengthSquared < 1e-12 || lengthSquared > 1e18)
        throw new RangeError("light direction inputs are invalid");
    const inverse = 1 / Math.sqrt(lengthSquared), nx = Math.fround(x * inverse) || 0, ny = Math.fround(y * inverse) || 0, nz = Math.fround(z * inverse) || 0;
    if (engine.lightDirection[0] === nx && engine.lightDirection[1] === ny && engine.lightDirection[2] === nz)
        return;
    engine.lightDirection[0] = nx;
    engine.lightDirection[1] = ny;
    engine.lightDirection[2] = nz;
}
/** AX-APP-150 */
export function setSceneDirectionalLightIntensity(engine: SceneEngine, intensity: number): void {
    if (engine.destroyed || !Number.isFinite(intensity) || intensity < 0 || intensity > 100)
        throw new RangeError("scene directional-light intensity is invalid");
    engine.directionalLightIntensity = Math.fround(Object.is(intensity, -0) ? 0 : intensity);
}
/** AX-APP-388 */
export function setSceneMaterialFactorOverride(engine: SceneEngine, materialIndex: number, baseColor: readonly [
    number,
    number,
    number,
    number
] | null, metallic: number, roughness: number, emissive: readonly [
    number,
    number,
    number
]): void {
    if (engine.destroyed || !Number.isInteger(materialIndex) || materialIndex < 0 || materialIndex >= engine.asset.materials.length
        || baseColor !== null && (!Array.isArray(baseColor) || baseColor.length !== 4
            || baseColor.some(value => !Number.isFinite(value) || value < 0 || value > 1))
        || !Number.isFinite(metallic) || metallic < 0 || metallic > 1 || !Number.isFinite(roughness) || roughness < 0 || roughness > 1
        || !Array.isArray(emissive) || emissive.length !== 3 || emissive.some(value => !Number.isFinite(value) || value < 0 || value > 100))
        throw new RangeError("scene material factor override is invalid");
    const offset = materialIndex * 9;
    if (baseColor === null)
        engine.materialFactorOverrides.fill(Number.NaN, offset, offset + 9);
    else {
        engine.materialFactorOverrides.set(baseColor, offset);
        engine.materialFactorOverrides[offset + 4] = metallic;
        engine.materialFactorOverrides[offset + 5] = roughness;
        engine.materialFactorOverrides.set(emissive, offset + 6);
    }
    engine.cameraGeneration += 1;
}
/** AX-APP-151 */
export function setSceneClearColor(engine: SceneEngine, red: number, green: number, blue: number, alpha: number): void {
    const values = [red, green, blue, alpha];
    if (engine.destroyed || !values.every(value => Number.isFinite(value) && value >= 0 && value <= 1))
        throw new RangeError("scene clear color is invalid");
    for (let index = 0; index < 4; index += 1)
        engine.clearColor[index] = Math.fround(Object.is(values[index], -0) ? 0 : values[index]!);
}
/** AX-APP-147 */
export function setSceneViewportInteractionEnabled(engine: SceneEngine, enabled: boolean): void {
    if (engine.destroyed || typeof enabled !== "boolean")
        throw new TypeError("scene interaction policy is invalid");
    if (!enabled && engine.dragMode !== 0)
        engine.dragMode = 0;
    engine.interactionEnabled = enabled;
}
/** AX-APP-148 */
export function setScenePointLightRig(engine: SceneEngine, packed: Float32Array, count: number): void {
    if (engine.destroyed || !(packed instanceof Float32Array) || packed.length !== 24 || !Number.isInteger(count) || count < 0 || count > 3
        || !packed.every(Number.isFinite))
        throw new RangeError("scene point-light rig is invalid");
    for (let index = 0; index < 3; index += 1) {
        const offset = index * 4, colorOffset = 12 + offset;
        if (index < count) {
            if (packed[offset + 3]! <= 0 || packed[offset + 3]! > 1e6 || packed[colorOffset + 3]! < 0 || packed[colorOffset + 3]! > 1e7
                || [...packed.subarray(colorOffset, colorOffset + 3)].some(value => value < 0 || value > 1))
                throw new RangeError("scene point-light rig is invalid");
        }
        else if (packed.subarray(offset, offset + 4).some(value => value !== 0)
            || packed.subarray(colorOffset, colorOffset + 4).some(value => value !== 0))
            throw new RangeError("unused scene point-light slots must be zero");
    }
    engine.pointLightData.set(packed);
    engine.pointLightCount = count;
    engine.cameraGeneration += 1;
}
/** AX-APP-149 */
export function setSceneCosmeticParticleTranslation(engine: SceneEngine, x: number, y: number, z: number): void {
    if (engine.destroyed || ![x, y, z].every(value => Number.isFinite(value) && Math.abs(value) <= 1e9))
        throw new RangeError("scene particle translation is invalid");
    engine.particleTranslation[0] = Math.fround(Object.is(x, -0) ? 0 : x);
    engine.particleTranslation[1] = Math.fround(Object.is(y, -0) ? 0 : y);
    engine.particleTranslation[2] = Math.fround(Object.is(z, -0) ? 0 : z);
}
/** AX-APP-019 */
export function calculateSceneGpuBytes(engine: SceneEngine): number {
    const owners = new Set<object>();
    let total = 0;
    const add = (owner: {
        readonly estimatedBytes: number;
    } | null): void => {
        if (owner === null || owners.has(owner))
            return;
        if (!Number.isSafeInteger(owner.estimatedBytes) || owner.estimatedBytes < 0)
            throw new RangeError("GPU owner byte estimate is invalid");
        if (!Number.isSafeInteger(total + owner.estimatedBytes))
            throw new RangeError("scene GPU byte estimate exceeds safe integer range");
        owners.add(owner);
        total += owner.estimatedBytes;
    };
    if (engine.fallbackTexture?.texture !== null)
        add(engine.fallbackTexture);
    if (engine.rigidInstanceBuffer?.buffer !== null)
        add(engine.rigidInstanceBuffer);
    if (engine.particleRenderer != null && engine.particleRenderer.buffer !== null)
        add(engine.particleRenderer);
    if (engine.hdrPostTarget !== null)
        add(engine.hdrPostTarget);
    if (engine.shadowTarget !== null)
        add(engine.shadowTarget);
    for (const resource of engine.primitiveResources)
        if (resource.mesh?.vertexArray !== null)
            add(resource.mesh);
    for (const texture of engine.srgbTextures)
        if (texture?.texture !== null)
            add(texture);
    for (const texture of engine.linearTextures)
        if (texture?.texture !== null)
            add(texture);
    return total;
}
export interface SceneCosmeticParticleSnapshot {
    readonly enabled: boolean;
    readonly capacity: number;
    readonly tick: number;
    readonly cpuBytes: number;
    readonly gpuBytes: number;
}
/** AX-APP-123 */
export function setSceneCosmeticParticleField(engine: SceneEngine, field: CosmeticParticleField | null, color: readonly number[]): void {
    if (engine.destroyed || !Array.isArray(color) || !Object.isFrozen(color) || color.length !== 4
        || !color.every(value => Number.isFinite(value) && value >= 0 && value <= 1) || field !== null && (!Object.isFrozen(field) || field.closed
        || field === engine.particleField))
        throw new RangeError("scene cosmetic particle input is invalid");
    let instances: Float32Array | null = null, renderer: CosmeticParticleRenderer | null = null;
    try {
        if (field !== null) {
            instances = new Float32Array(field.capacity * 4);
            if (!engine.contextLost)
                renderer = createCosmeticParticleRenderer(engine.gl, field.capacity);
        }
    }
    catch (error) {
        if (renderer !== null)
            destroyCosmeticParticleRenderer(engine.gl, renderer);
        if (field !== null)
            destroyCosmeticParticleField(field);
        throw error;
    }
    if (engine.particleRenderer !== null)
        destroyCosmeticParticleRenderer(engine.gl, engine.particleRenderer);
    if (engine.particleField !== null)
        destroyCosmeticParticleField(engine.particleField);
    engine.particleField = field;
    engine.particleInstances = instances;
    engine.particleRenderer = renderer;
    engine.particleColor.set(color);
    engine.particleTick = 0;
    engine.gpuBytes = calculateSceneGpuBytes(engine);
}
/** AX-APP-124 */
export function readSceneCosmeticParticleSnapshot(engine: SceneEngine): SceneCosmeticParticleSnapshot {
    if (engine.destroyed)
        throw new Error("scene engine is destroyed");
    return Object.freeze({ enabled: engine.particleField !== null, capacity: engine.particleField?.capacity ?? 0,
        tick: engine.particleTick, cpuBytes: (engine.particleInstances?.byteLength ?? 0) + (engine.particleField?.byteLength ?? 0),
        gpuBytes: engine.particleRenderer?.estimatedBytes ?? 0 });
}
/** AX-APP-125 */
export function setScenePresentationScale(engine: SceneEngine, scale: number): number {
    if (engine.destroyed || !Number.isFinite(scale) || scale < .5 || scale > 1)
        throw new RangeError("scene presentation scale is invalid");
    const quantized = Math.round(scale / .125) * .125;
    engine.resolutionController.scale = quantized;
    engine.resolutionController.overloadStreak = 0;
    engine.resolutionController.headroomStreak = 0;
    engine.resolutionController.cooldown = 0;
    return quantized;
}
/** AX-APP-126 */
export function setSceneExposure(engine: SceneEngine, exposure: number): void {
    if (engine.destroyed || !Number.isFinite(exposure) || exposure < .0625 || exposure > 16)
        throw new RangeError("scene exposure is invalid");
    const value = Math.fround(exposure);
    if (value === engine.exposure)
        return;
    engine.exposure = value;
    engine.cameraGeneration += 1;
}
/** AX-APP-127 */
export function setSceneAmbientHemisphere(engine:
SceneEngine, skyR: number, skyG: number, skyB: number, groundR: number, groundG: number, groundB: number): void {
    const values = [skyR, skyG, skyB, groundR, groundG, groundB];
    if (engine.destroyed || !values.every(value => Number.isFinite(value) && value >= 0 && value <= 16))
        throw new RangeError("scene ambient hemisphere is invalid");
    let changed = false;
    for (let axis = 0; axis < 3; axis += 1) {
        const sky = Math.fround(values[axis]!), ground = Math.fround(values[axis + 3]!);
        if (engine.ambientSky[axis] !== sky || engine.ambientGround[axis] !== ground)
            changed = true;
    }
    if (!changed)
        return;
    for (let axis = 0; axis < 3; axis += 1) {
        engine.ambientSky[axis] = Math.fround(values[axis]!);
        engine.ambientGround[axis] = Math.fround(values[axis + 3]!);
    }
    engine.cameraGeneration += 1;
}
/** AX-APP-128 */
export function setSceneDistanceFog(engine: SceneEngine, density: number, red: number, green: number, blue: number): void {
    if (engine.destroyed || !Number
        .isFinite(density) || density < 0 || density > 1 || ![red, green, blue].every(value => Number.isFinite(value) && value >= 0 && value <= 16))
        throw new RangeError("scene distance fog is invalid");
    const nextDensity = Math.fround(density), nextRed = Math.fround(red), nextGreen = Math.fround(green), nextBlue = Math.fround(blue);
    if (engine.fogDensity === nextDensity && engine.fogColor[0] === nextRed
        && engine.fogColor[1] === nextGreen && engine.fogColor[2] === nextBlue)
        return;
    engine.fogDensity = nextDensity;
    engine.fogColor[0] = nextRed;
    engine.fogColor[1] = nextGreen;
    engine.fogColor[2] = nextBlue;
    engine.cameraGeneration += 1;
}
/** AX-APP-022 */
export function calculateScenePreparationBytes(engine: SceneEngine): number {
    const owners = new Set<ArrayBuffer>();
    let total = 0;
    const add = (view: ArrayBufferView): void => {
        if (!ArrayBuffer.isView(view) || !(view.buffer instanceof ArrayBuffer) || view.buffer.byteLength < 1)
            throw new RangeError("scene preparation owner is invalid");
        const owner = view.buffer;
        if (owners.has(owner))
            return;
        if (!Number.isSafeInteger(total + owner.byteLength))
            throw new RangeError("scene preparation bytes exceed safe integer range");
        owners.add(owner);
        total += owner.byteLength;
    };
    for (const view of [engine.graph.parents, engine.graph.order, engine.graph.localMatrices, engine
            .graph.worldMatrices, engine.instancePrimitives, engine.instanceNodes, engine.instanceEntityHandles, engine.instanceEntityOrders,
        engine.centers, engine.worldCenters,
        engine.worldRadii, engine.materialModes,
        engine.radii, engine.visibility.indices, engine.materialPasses.opaque, engine.materialPasses.blend, engine.materialPasses.blendDistance, engine
            .materialPasses.scratchIndices, engine.materialPasses.scratchDistance, engine.canonicalWork.indices, engine.workPass, engine.workProgram,
        engine.workMaterial, engine.workPrimitive, engine.workEntityOrder, engine.planes, engine.projection, engine.view, engine.viewProjection, engine
            .cameraPosition,
        engine.cameraTarget, engine.up, engine.lightDirection, engine.ambientSky, engine.ambientGround, engine.fogColor, engine.shadowMatrix,
        engine.history.samples, engine.history.scratch, engine.statistics,
        engine.spatialProxies, engine.spatialQueryProxies, engine.spatialQueryEntities, engine.preparedCameraValues,
        engine.submissionResult, engine.rigidInstanceMatrices, engine.pickWorldMatrix, engine.pickInverseMatrix, engine.pickLocalOrigin,
        engine.pickLocalDirection, engine.pickTriangleHit])
        add(view);
    const canonicalRemainder = engine.canonicalWork.byteLength - engine.canonicalWork.indices.byteLength;
    if (!Number.isSafeInteger(canonicalRemainder) || canonicalRemainder < 0 || !Number.isSafeInteger(total + canonicalRemainder))
        throw new RangeError("canonical render-work byte estimate is invalid");
    total += canonicalRemainder;
    if (!Number.isSafeInteger(engine.spatialTree.byteLength) || engine.spatialTree.byteLength < 0
        || !Number.isSafeInteger(total + engine.spatialTree.byteLength))
        throw new RangeError("spatial-tree byte estimate is invalid");
    total += engine.spatialTree.byteLength;
    if (!Number.isSafeInteger(engine.entityBinding.byteLength) || engine.entityBinding.byteLength < 0
        || !Number.isSafeInteger(total + engine.entityBinding.byteLength))
        throw new RangeError("entity-binding byte estimate is invalid");
    total += engine.entityBinding.byteLength;
    for (const resource of engine.primitiveResources) {
        if (!Number.isSafeInteger(resource.pickingBvh.byteLength) || resource.pickingBvh.byteLength < 0
            || !Number.isSafeInteger(total + resource.pickingBvh.byteLength))
            throw new RangeError("triangle BVH byte estimate is invalid");
        total += resource.pickingBvh.byteLength;
    }
    for (const palette of engine.jointPalettes)
        if (palette !== null) {
            add(palette.matrices);
            add(palette.meshInverse);
            add(palette.scratch);
        }
    for (const bounds of engine.jointBounds)
        if (bounds !== null) {
            add(bounds.centers);
            add(bounds.radii);
            add(bounds.used);
        }
    return total;
}
/** AX-APP-017 */
export function runSceneEngineFrame(engine: SceneEngine, time: number): void {
    if (!engine.running)
        return;
    engine.frame = requestAnimationFrame(engine.onFrame);
    if (engine.contextLost
        || engine.program?.program === null || engine.program === null || engine.fallbackTexture?.texture === null || engine.fallbackTexture === null)
        return;
    if (engine.timerPool !== null) {
        const gpuMs = resolveGpuTimer(engine.gl, engine.timerPool);
        if (Number.isFinite(gpuMs))
            engine.lastGpuMs = gpuMs;
    }
    const elapsed = Number.isFinite(engine.previous) ? Math.min(100, time - engine.previous) : 0;
    engine.previous = time;
    recordFrameSample(engine.history, elapsed);
    prepareSceneFrame(engine, time);
    submitSceneFrame(engine, engine.submissionResult);
}
/** AX-APP-020 */
export function prepareSceneFrame(engine: SceneEngine, time: number): number {
    if (!Number.isFinite(time) || time < 0 || !Number.isSafeInteger(engine.poseGeneration) || engine.poseGeneration
        < 1 || !Number.isSafeInteger(engine.cameraGeneration) || engine.cameraGeneration < 1 || !Number.isSafeInteger(engine.preparedPoseGeneration)
        || engine.preparedPoseGeneration < 0 || !Number.isSafeInteger(engine.preparedCameraGeneration) || engine.preparedCameraGeneration < 0)
        throw new RangeError("scene frame preparation state is invalid");
    if (engine.destroyed)
        throw new Error("cannot prepare destroyed engine");
    if (engine.contextLost)
        return 0;
    if (!Number.isFinite(engine.yaw) || Math.abs(engine.yaw) > 1e12 || !Number.isFinite(engine.pitch) || engine.pitch <= -Math
        .PI / 2 || engine.pitch >= Math.PI / 2 || !Number.isFinite(engine.distance) || engine.distance < .05 || engine.distance > 1e7 || engine.cameraTarget
        .length < 3 || !Number.isFinite(engine.cameraTarget[0]) || !Number.isFinite(engine.cameraTarget[1]) || !Number.isFinite(engine.cameraTarget[2]))
        throw new RangeError("scene camera state is invalid");
    const resized = resizeDrawingBuffer(engine
        .canvas, engine.resolutionController.scale, engine.maxWidth, engine.maxHeight), cameraValues = engine.preparedCameraValues;
    const cameraChanged = resized || cameraValues[0] !== engine.yaw || cameraValues[1]
        !== engine.pitch || cameraValues[2] !== engine.distance || cameraValues[3] !== engine.cameraTarget[0] || cameraValues[4] !== engine.cameraTarget[1]
        || cameraValues[5] !== engine.cameraTarget[2] || cameraValues[6] !== engine.canvas.width || cameraValues[7] !== engine.canvas.height
        || cameraValues[8] !== engine.verticalFov || cameraValues[9] !== engine.nearPlane || cameraValues[10] !== engine.farPlane;
    if (cameraChanged && engine.preparedCameraGeneration === engine.cameraGeneration)
        advanceSceneGeneration(engine, "camera");
    const simulationSteps = advanceFixedClock(engine.simulationClock, time);
    engine.particleTick += simulationSteps;
    if (engine.animationPlayer !== null && !engine.animationPaused && simulationSteps > 0) {
        for (let step = 0; step < simulationSteps; step += 1)
            stepSceneAnimation(engine, engine.simulationClock.stepSeconds * engine.animationSpeed);
        advanceSceneGeneration(engine, "pose");
    }
    const poseChanged
    = engine.preparedPoseGeneration !== engine.poseGeneration, cameraNeedsPreparation = engine.preparedCameraGeneration !== engine.cameraGeneration;
    let flags = 0;
    if (poseChanged) {
        updateSceneWorldTransforms(engine.graph);
        for (const palette of engine.jointPalettes)
            if (palette !== null)
                updateJointPalette(palette);
        for (let instance = 0; instance < engine.jointBounds.length; instance += 1) {
            const bounds = engine.jointBounds[instance];
            if (bounds != null) {
                const palette = engine.jointPalettes[engine.instanceNodes[instance]!]!;
                engine.radii[instance] = updateJointInfluenceBound(engine.centerViews[instance]!, bounds, palette.matrices);
            }
            const node = engine.instanceNodes[instance]!,
            matrix = node * 16, center = instance * 3, previousX = engine.worldCenters[center]!, previousY = engine.worldCenters[center + 1]!;
            const previousZ = engine.worldCenters[center + 2]!, x = engine.centers[center]!, y = engine.centers[center + 1]!;
            const z = engine.centers[center + 2]!, scaleX = Math
                .hypot(engine.graph.worldMatrices[matrix]!, engine.graph.worldMatrices[matrix + 1]!, engine.graph.worldMatrices[matrix + 2]!), scaleY = Math
                .hypot(engine
                .graph.worldMatrices[matrix + 4]!, engine.graph.worldMatrices[matrix + 5]!, engine.graph.worldMatrices[matrix + 6]!), scaleZ = Math
                .hypot(engine.graph.worldMatrices[matrix + 8]!, engine.graph.worldMatrices[matrix + 9]!, engine.graph.worldMatrices[matrix + 10]!);
            engine.worldCenters[center] = engine.graph.worldMatrices[matrix]! * x
                + engine.graph.worldMatrices[matrix + 4]! * y + engine.graph.worldMatrices[matrix + 8]! * z + engine.graph.worldMatrices[matrix + 12]!;
            engine.worldCenters[center + 1] = engine.graph.worldMatrices[matrix + 1]! * x
                + engine.graph.worldMatrices[matrix + 5]! * y + engine.graph.worldMatrices[matrix + 9]! * z + engine.graph.worldMatrices[matrix + 13]!;
            engine.worldCenters[center + 2] = engine.graph.worldMatrices[matrix + 2]! * x
                + engine.graph.worldMatrices[matrix + 6]! * y + engine.graph.worldMatrices[matrix + 10]! * z + engine.graph.worldMatrices[matrix + 14]!;
            engine.worldRadii[instance] = engine.radii[instance]! * Math.max(scaleX, scaleY, scaleZ);
            const worldX = engine.worldCenters[center]!, worldY = engine.worldCenters[center + 1]!;
            const worldZ = engine.worldCenters[center + 2]!, radius = engine.worldRadii[instance]!, proxy = engine.spatialProxies[instance]!;
            if (proxy === 0)
                engine.spatialProxies[instance] = insertDynamicAabbProxy(engine
                    .spatialTree, worldX - radius, worldY - radius, worldZ - radius, worldX + radius, worldY + radius, worldZ + radius, 1, instance + 1);
            else
                moveDynamicAabbProxy(engine.spatialTree, proxy, worldX - radius, worldY - radius,
                worldZ - radius, worldX + radius, worldY + radius, worldZ + radius, worldX - previousX, worldY - previousY, worldZ - previousZ);
        }
        flags |= 7;
    }
    if (cameraNeedsPreparation) {
        const aspect = engine.canvas.width / engine.canvas.height;
        writeOrbitCamera(engine.cameraPosition, engine.cameraTarget, engine.yaw, engine.pitch, engine.distance);
        mat4Perspective(engine.projection, engine.verticalFov, aspect, engine.nearPlane, engine.farPlane);
        mat4LookAt(engine.view, engine.cameraPosition, engine.cameraTarget, engine.up);
        mat4Multiply(engine.viewProjection, engine.projection, engine.view);
        extractFrustumPlanes(engine.planes, engine.viewProjection);
        flags |= 8;
    }
    if (poseChanged || cameraNeedsPreparation) {
        let candidates = queryDynamicAabbTreeFrustum(engine.spatialTree, engine.planes, engine.spatialQueryProxies, engine.spatialQueryEntities);
        if (engine.portalVisibilityGraph !== undefined && engine.portalVisibilityGraph !== null) {
            const workspace = engine.portalVisibilityWorkspace, instanceRooms = engine.portalInstanceRooms;
            const visibleRooms = engine.portalVisibleRooms, camera = engine.portalCamera, room = engine.portalCurrentRoom;
            if (workspace === undefined || workspace === null || instanceRooms === undefined || instanceRooms === null
                || visibleRooms === undefined || visibleRooms === null || camera === undefined || camera === null
                || room === undefined || room < 0)
                throw new Error("scene portal visibility state is incomplete");
            camera[0] = engine.cameraPosition[0]!;
            camera[1] = engine.cameraPosition[1]!;
            camera[2] = engine.cameraPosition[2]!;
            buildPortalRoomVisibility(engine.portalVisibilityGraph, room, camera, workspace, visibleRooms);
            candidates = filterPortalVisibilityCandidates(engine.spatialQueryEntities, candidates, instanceRooms, workspace.visible);
        }
        filterSpatialVisibility(engine, candidates);
        buildMaterialPassQueues(engine.materialPasses, engine.visibility, engine.materialModes, engine.worldCenters, engine.cameraPosition);
        for (let work = 0; work < engine.materialPasses.opaqueCount; work += 1) {
            const instance = engine.materialPasses.opaque[work]!, primitive = engine.instancePrimitives[instance]!;
            engine.workPass[work] = engine.materialModes[instance]!;
            engine.workProgram[work] = 0;
            const material = engine.primitiveResources[primitive]!.source.material;
            engine.workMaterial[work] = material < 0 ? 0 : Math.min(material + 1, 4095);
            engine.workPrimitive[work] = primitive;
            engine.workEntityOrder[work] = engine.instanceEntityOrders[instance]!;
        }
        buildCanonicalRenderWorkQueue(engine.canonicalWork,
        engine.materialPasses.opaqueCount, engine.workPass, engine.workProgram, engine.workMaterial, engine.workPrimitive, engine.workEntityOrder);
        flags |= 48;
    }
    if (poseChanged)
        engine.preparedPoseGeneration = engine.poseGeneration;
    if (cameraNeedsPreparation) {
        engine.preparedCameraGeneration = engine.cameraGeneration;
        cameraValues[0] = engine.yaw;
        cameraValues[1] = engine.pitch;
        cameraValues[2] = engine.distance;
        cameraValues[3] = engine.cameraTarget[0]!;
        cameraValues[4] = engine.cameraTarget[1]!;
        cameraValues[5] = engine.cameraTarget[2]!;
        cameraValues[6] = engine.canvas.width;
        cameraValues[7] = engine.canvas.height;
        cameraValues[8] = engine.verticalFov;
        cameraValues[9] = engine.nearPlane;
        cameraValues[10] = engine.farPlane;
    }
    if (engine.diagnosticCountdown <= 1)
        flags |= 64;
    return flags;
}
/** AX-ANI-006 */
export function setSceneAnimationPaused(engine: SceneEngine, paused: boolean): void {
    if (typeof paused !== "boolean")
        throw new TypeError("animation paused state must be boolean");
    if (engine.animationPlayer === null)
        throw new Error("scene has no animation");
    engine.animationPaused = paused;
}
/** AX-ANI-007 */
export function setSceneAnimationSpeed(engine: SceneEngine, speed: number): void {
    if (!Number.isFinite(speed) || speed < .1 || speed > 2)
        throw new RangeError("animation speed is invalid");
    if (engine.animationPlayer === null)
        throw new Error("scene has no animation");
    engine.animationSpeed = speed;
}
/** AX-ANI-008 */
export function seekSceneAnimation(engine: SceneEngine, normalizedTime: number): void {
    if (!Number.isFinite(normalizedTime) || normalizedTime < 0 || normalizedTime > 1)
        throw new RangeError("animation seek is invalid");
    if (engine.animationPlayer === null)
        throw new Error("scene has no animation");
    engine
        .animationTime = (normalizedTime === 1 ? 1 - Number.EPSILON : normalizedTime) * engine.animationPlayer.duration;
    if (engine.animationBlend !== null)
        engine.animationBlend.active = false;
    if (engine.rootMotionState !== null) {
        engine.rootMotionState.initialized = false;
        engine.rootMotionState.previousTime = engine.animationTime;
    }
    sampleScenePoseAtCurrentTime(engine);
}
/** AX-ANI-009 */
export function selectSceneAnimationClip(engine: SceneEngine, clipIndex: number): void {
    if (!Number.isInteger(clipIndex) || clipIndex < 0 || clipIndex >= engine.asset.animations.length)
        throw new RangeError("animation clip index is invalid");
    const player = createAnimationPlayer(engine.asset, engine.graph, clipIndex);
    selectSceneAnimationOverrideClip(engine, clipIndex, player);
    for (let node = 0; node < engine.asset.nodes.length; node += 1)
        engine.graph.localMatrices.set(engine.asset.nodes[node]!.localMatrix, node * 16);
    engine.animationPlayer = player;
    engine.activeAnimationClip = clipIndex;
    engine.animationTime = 0;
    engine.diagnosticCountdown = 0;
    if (engine.animationBlend != null) {
        engine.animationBlend.active = false;
        engine.animationBlend.targetPlayer = null;
        engine.animationBlend.targetGraph = null;
    }
    engine.rootMotionState = null;
    engine.rootMotionAccumulated?.fill(0);
    if (!sampleSceneAnimationOverride(engine, player, 0))
        sampleAnimationPlayer(player, 0);
    advanceSceneGeneration(engine, "pose");
}
/** AX-ANI-013 */
export function transitionSceneAnimationClip(engine: SceneEngine, targetClip: number, duration = .2, nodeMask?: Float32Array): void {
    if (engine.animationPlayer === null || engine.animationBlend === null)
        throw new Error("scene has no animation blending workspace");
    beginAnimationBlend(engine
        .animationBlend, engine.animationPlayer, engine.animationTime, targetClip, duration, nodeMask);
    try {
        beginSceneAnimationOverrideTransition(engine, targetClip, engine.animationBlend.targetPlayer!);
    }
    catch (error) {
        engine.animationBlend.active = false;
        engine.animationBlend.targetPlayer = null;
        engine.animationBlend.targetGraph = null;
        throw error;
    }
    engine.diagnosticCountdown = 0;
}
/** AX-ANI-020 */
export function configureSceneAdditiveLayer(engine:
SceneEngine, clipIndex: number | null, referenceClip: number, referenceTime: number, weight: number, nodeMask?: Float32Array): void {
    if (clipIndex === null) {
        engine.additiveWorkspace = null;
        engine.additiveMask = null;
        engine.additiveWeight = 0;
        engine.additiveTime = 0;
        return;
    }
    if (engine.animationPlayer === null)
        throw new Error("scene has no animation");
    if (!Number.isFinite(weight) || weight < 0 || weight > 1)
        throw new RangeError("additive layer weight is invalid");
    if (nodeMask !== undefined) {
        if (!(nodeMask instanceof Float32Array) || nodeMask.length !== engine.graph.nodeCount)
            throw new RangeError("additive layer mask is invalid");
        for (const value of nodeMask)
            if (!Number.isFinite(value) || value < 0 || value > 1)
                throw new RangeError("additive layer mask is invalid");
    }
    const replacement = createAdditiveAnimationWorkspace(engine.asset, engine.graph, clipIndex, referenceClip, referenceTime), mask = nodeMask?.slice()
        ?? null;
    engine.additiveWorkspace = replacement;
    engine.additiveMask = mask;
    engine.additiveWeight = weight;
    engine.additiveTime = 0;
}
/** AX-ANI-021 */
export function configureSceneRootMotion(engine: SceneEngine, rootNode: number | null, axisMask: Uint8Array, inPlace: boolean): void {
    if (rootNode === null) {
        engine.rootMotionState = null;
        engine.rootMotionAccumulated.fill(0);
        return;
    }
    if (engine.animationPlayer === null)
        throw new Error("scene has no animation");
    if (typeof inPlace !== "boolean")
        throw new TypeError("root motion mode is invalid");
    const replacement = createRootMotionState(engine.animationPlayer, rootNode, axisMask);
    engine.rootMotionState = replacement;
    engine.rootMotionInPlace = inPlace;
    engine.rootMotionAccumulated.fill(0);
}
/** AX-ANI-022 */
export function consumeSceneRootMotion(engine: SceneEngine, out: Float32Array): Float32Array {
    if (!(out instanceof Float32Array) || out.length < 3 || out.buffer === engine.rootMotionAccumulated.buffer)
        throw new RangeError("root motion output storage is invalid");
    out.set(engine.rootMotionAccumulated.subarray(0, 3));
    engine.rootMotionAccumulated.fill(0);
    return out;
}
