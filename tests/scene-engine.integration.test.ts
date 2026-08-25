import assert from "node:assert/strict";
import test from "node:test";
import type { DecodedGltfScene } from "../src/assets/glb-scene.ts";
import { calculateScenePreparationBytes,
createSceneEngine, destroySceneEngine, prepareSceneFrame, readSceneCosmeticParticleSnapshot, runSceneEngineFrame, seekSceneAnimation,
setSceneAnimationPaused, setSceneCosmeticParticleField, startSceneEngine, transitionSceneAnimationClip } from "../src/app/scene-engine.ts";
import { createCosmeticParticleField } from "../src/particles/cosmetic-particle-field.ts";
import { commitSceneEngineReplacement } from "../src/app/scene-engine.ts";
import { commitSceneFlowEngineReplacement, createSceneFlowState, destroySceneFlowState, readSceneFlowState } from "../src/scene-flow/scene-flow-state.ts";
import { setSceneSelectedNode } from "../src/app/scene-engine.ts";
import { submitSceneFrame } from "../src/app/scene-submission.ts";
import { clearScenePortalVisibility, configureScenePortalVisibility, setScenePortalRoom } from "../src/app/scene-portal-configuration.ts";
class IntegrationGL {
    readonly constants: Record<string,
    number> = { VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4, ARRAY_BUFFER: 5, ELEMENT_ARRAY_BUFFER: 6, STATIC_DRAW:
    7, FLOAT: 8, UNSIGNED_INT: 9, UNSIGNED_SHORT: 10, MAX_VIEWPORT_DIMS: 11, MAX_TEXTURE_SIZE: 12, TEXTURE_2D: 13, SRGB8_ALPHA8: 14, RGBA8: 15, RGBA:
    16, UNSIGNED_BYTE: 17, TEXTURE_MIN_FILTER: 18, TEXTURE_MAG_FILTER: 19, TEXTURE_WRAP_S: 20, TEXTURE_WRAP_T: 21, LINEAR_MIPMAP_LINEAR: 22, LINEAR:
    23, REPEAT: 24, UNPACK_FLIP_Y_WEBGL: 25, UNPACK_PREMULTIPLY_ALPHA_WEBGL: 26, DEPTH_TEST: 27, CULL_FACE: 28, COLOR_BUFFER_BIT: 1, DEPTH_BUFFER_BIT:
    2, TRIANGLES: 29, TEXTURE0: 30, TEXTURE1: 31, TEXTURE2: 32, BLEND: 33, SRC_ALPHA: 34, ONE_MINUS_SRC_ALPHA: 35, MAX_RENDERBUFFER_SIZE: 36,
        MAX_VERTEX_UNIFORM_VECTORS: 37, DYNAMIC_DRAW: 38, STENCIL_TEST: 39, STENCIL_BUFFER_BIT: 4, ALWAYS: 40, NOTEQUAL: 41,
        KEEP: 42, REPLACE: 43, LEQUAL: 44, LESS: 45, MAX_FRAGMENT_UNIFORM_VECTORS: 46, MAX_COMBINED_TEXTURE_IMAGE_UNITS: 47,
        MAX_VERTEX_ATTRIBS: 48, MAX_VARYING_VECTORS: 49, MAX_COLOR_ATTACHMENTS: 50, MAX_DRAW_BUFFERS: 51, MAX_SAMPLES: 52,
        MAX_3D_TEXTURE_SIZE: 53, MAX_ARRAY_TEXTURE_LAYERS: 54 };
    draws = 0;
    instancedDraws = 0;
    lastInstanceCount = 0;
    createdPrograms = 0;
    deletedPrograms = 0;
    createdTextures = 0;
    deletedTextures = 0;
    createdSamplers = 0;
    deletedSamplers = 0;
    createdBuffers = 0;
    deletedBuffers = 0;
    createdVaos = 0;
    deletedVaos = 0;
    failBuffers = false;
    readonly context: WebGL2RenderingContext;
    constructor() {
        this
            .context = new Proxy(this as unknown as WebGL2RenderingContext, { get: (_target, key) => {
                if (typeof key === "string" && key in this.constants)
                    return this.constants[key];
                const value = (this as unknown as Record<PropertyKey, unknown>)[key];
                return typeof value === "function" ? value.bind(this) : value;
            } });
    }
    createShader() { return {}; }
    shaderSource() { }
    compileShader() { }
    getShaderParameter() { return true; }
    getShaderInfoLog() { return ""; }
    deleteShader() { }
    createProgram() { this.createdPrograms += 1; return {}; }
    attachShader() { }
    linkProgram() { }
    getProgramParameter() { return true; }
    getProgramInfoLog() { return ""; }
    deleteProgram() { this.deletedPrograms += 1; }
    getUniformLocation() { return {}; }
    createTexture() { this.createdTextures += 1; return {}; }
    deleteTexture() { this.deletedTextures += 1; }
    bindTexture() { }
    bindFramebuffer() { }
    texStorage2D() { }
    texSubImage2D() { }
    texParameteri() { }
    generateMipmap() { }
    pixelStorei() { }
    createSampler() { this.createdSamplers += 1; return {}; }
    samplerParameteri() { }
    deleteSampler() { this.deletedSamplers += 1; }
    bindSampler() { }
    blendFunc() { }
    depthMask() { }
    depthFunc() { }
    colorMask() { }
    stencilMask() { }
    stencilFunc() { }
    stencilOp() { }
    createVertexArray() { this.createdVaos += 1; return {}; }
    deleteVertexArray() { this.deletedVaos += 1; }
    bindVertexArray() { }
    createBuffer() { this.createdBuffers += 1; return this.failBuffers ? null : {}; }
    deleteBuffer() { this.deletedBuffers += 1; }
    bindBuffer() { }
    bufferData() { }
    bufferSubData() { }
    enableVertexAttribArray() { }
    vertexAttribPointer() { }
    vertexAttribIPointer() { }
    vertexAttribDivisor() { }
    getParameter(parameter: number) {
        if (parameter === this.constants["MAX_VIEWPORT_DIMS"])
            return new Int32Array([4096, 4096]);
        if (parameter === this.constants["MAX_TEXTURE_SIZE"] || parameter === this.constants["MAX_RENDERBUFFER_SIZE"])
            return 8192;
        if (parameter === this.constants["MAX_VERTEX_UNIFORM_VECTORS"])
            return 256;
        if (parameter === this.constants["MAX_FRAGMENT_UNIFORM_VECTORS"])
            return 224;
        if (parameter === this.constants["MAX_COMBINED_TEXTURE_IMAGE_UNITS"])
            return 32;
        if (parameter === this.constants["MAX_VERTEX_ATTRIBS"] || parameter === this.constants["MAX_VARYING_VECTORS"])
            return 16;
        if (parameter === this.constants["MAX_COLOR_ATTACHMENTS"] || parameter === this.constants["MAX_DRAW_BUFFERS"])
            return 8;
        if (parameter === this.constants["MAX_SAMPLES"])
            return 4;
        if (parameter === this.constants["MAX_3D_TEXTURE_SIZE"])
            return 2048;
        if (parameter === this.constants["MAX_ARRAY_TEXTURE_LAYERS"])
            return 256;
        return false;
    }
    getExtension() { return null; }
    viewport() { }
    enable() { }
    disable() { }
    clearColor() { }
    clear() { }
    useProgram() { }
    uniformMatrix4fv() { }
    uniform3f() { }
    uniform4f() { }
    uniform4fv() { }
    uniform1f() { }
    uniform1i() { }
    uniform2f() { }
    cullFace() { }
    activeTexture() { }
    drawElements() { this.draws += 1; }
    drawArrays() { this.draws += 1; }
    drawElementsInstanced(_mode: number, _count: number, _type: number, _offset: number, instances: number) {
        this.draws += 1;
        this.instancedDraws += 1;
        this.lastInstanceCount = instances;
    }
}
class IntegrationCanvas {
    width = 1;
    height = 1;
    clientWidth = 640;
    clientHeight = 360;
    added = 0;
    removed = 0;
    readonly listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
    readonly gl: WebGL2RenderingContext;
    constructor(gl: WebGL2RenderingContext) { this.gl = gl; }
    getContext() { return this.gl; }
    setPointerCapture() { }
    hasPointerCapture() { return false; }
    releasePointerCapture() { }
    addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
        let set = this.listeners.get(type);
        if (set === undefined) {
            set = new Set();
            this.listeners.set(type, set);
        }
        set.add(listener);
        this.added += 1;
    }
    removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
        if (this.listeners.get(type)?.delete(listener))
            this.removed += 1;
    }
    dispatch(type: string, event: Event) {
        for (const listener of this.listeners.get(type) ?? [])
            typeof listener === "function" ? listener(event) : listener.handleEvent(event);
    }
}
const identity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function asset(close?: () => void): DecodedGltfScene {
    return { meshes: [{ primitives: [{ vertices: new Float32Array([-.5,
                            -.5, 0, 0, 0, 1, 0, 0, .5, -.5, 0, 0, 0, 1, 1, 0, 0, .5, 0, 0, 0, 1, .5, 1]), indices: new Uint16Array([0, 1, 2]), material: -1,
                        boundingCenter: new Float32Array([0, 0, 0]), boundingRadius:
                        1 }] }], nodes: [{ parent: -1, mesh: 0, skin: -1, localMatrix: identity(), translation: new Float32Array(3), rotation:
                        new Float32Array([0, 0, 0, 1]), scale: new Float32Array([1, 1, 1]) }], roots: new Uint32Array([0]), materials: [], images:
                        [], decodedImages: close === undefined ? [] : [{ width: 1, height: 1, close }], primitiveCount: 1, skins: [], animations: [] };
}
function repeatedPrimitiveAsset(): DecodedGltfScene {
    const result = asset(), primitive = result.meshes[0]!.primitives[0]!;
    return { ...result, meshes: [{ primitives: [primitive, { ...primitive, material: -1 }] }], primitiveCount: 2 };
}
function fourInstanceAsset(): DecodedGltfScene {
    const result = asset(), nodes = Array.from({ length: 4 }, () => ({ ...result.nodes[0]!, localMatrix: identity() }));
    return { ...result, nodes, roots: new Uint32Array([0, 1, 2, 3]) };
}
function threeInstanceAsset(): DecodedGltfScene {
    const result = asset(), nodes = Array.from({ length: 3 }, () => ({ ...result.nodes[0]!, localMatrix: identity() }));
    return { ...result, nodes, roots: new Uint32Array([0, 1, 2]) };
}
function animatedAsset(): DecodedGltfScene {
    const result = asset(), make = (name: string, x: number) => ({ name, duration: 1, samplers:
    [{ times: new Float32Array([0, 1]), values: new Float32Array([x, 0, 0, x, 0, 0]), components: 3 as const, interpolation: "LINEAR" as const }],
        channels: [{ sampler: 0, node: 0, path: "translation" as const }] });
    return { ...result, animations: [make("Origin", 0), make("Right", 10)] };
}
function movingAnimatedAsset(): DecodedGltfScene {
    const result = animatedAsset(), moving = { ...result.animations[1]!, samplers: [{ ...result
                    .animations[1]!.samplers[0]!, values: new Float32Array([10, 0, 0, 20, 0, 0]) }] };
    return { ...result, animations: [result.animations[0]!, moving] };
}
function multipleSkinAsset(): DecodedGltfScene {
    const result = asset(), primitive = result.meshes[0]!.primitives[0]!, skinned = { ...primitive,
        skinAttributes: { joints: new Uint16Array(12), weights: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]) } }, second = identity();
    second[12] = 10;
    const makeNode = (matrix: Float32Array, skin: number) => ({ parent: -1, mesh: 0, skin, localMatrix: matrix, translation: new Float32Array([matrix[12]!,
            0, 0]), rotation: new Float32Array([0, 0, 0, 1]), scale: new Float32Array([1, 1, 1]) });
    return { ...result, meshes: [{ primitives:
    [skinned] }], nodes: [makeNode(identity(), 0), makeNode(second, 1)], roots: new Uint32Array([0, 1]), skins: [{ joints: new Uint32Array([0]),
                inverseBindMatrices: identity(), skeleton: 0 }, { joints: new Uint32Array([1]), inverseBindMatrices: identity(), skeleton: 1 }] };
}
test("AX-APP-062 publishes a real first frame and transfers running ownership", () => {
    const originals = { window: globalThis.window, document: globalThis.document,
        requestAnimationFrame: globalThis.requestAnimationFrame, cancelAnimationFrame: globalThis.cancelAnimationFrame };
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context);
    let frames = 0, sourceClosed = 0, targetClosed = 0;
    Object.defineProperties(globalThis, { window: { value: { devicePixelRatio: 1 }, configurable: true },
        document: { value: { activeElement: null }, configurable: true },
        requestAnimationFrame: { value: () => ++frames, configurable: true },
        cancelAnimationFrame: { value: () => undefined, configurable: true } });
    try {
        const source = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, asset(() => { sourceClosed += 1; }));
        const target = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, asset(() => { targetClosed += 1; }));
        startSceneEngine(source);
        assert.equal(commitSceneEngineReplacement(source, target, 16), target);
        assert.equal(source.destroyed, true);
        assert.equal(target.destroyed, false);
        assert.equal(target.running, true);
        assert.equal(gl.draws, 1);
        assert.equal(sourceClosed, 1);
        assert.equal(targetClosed, 0);
        destroySceneEngine(target);
        assert.equal(targetClosed, 1);
    }
    finally {
        Object.defineProperties(globalThis, { window: { value: originals.window, configurable: true },
            document: { value: originals.document, configurable: true },
            requestAnimationFrame: { value: originals.requestAnimationFrame, configurable: true },
            cancelAnimationFrame: { value: originals.cancelAnimationFrame, configurable: true } });
    }
});
test("AX-APP-062 restores the source and closes a failed target exactly once", () => {
    const originals = { window: globalThis.window, document: globalThis.document,
        requestAnimationFrame: globalThis.requestAnimationFrame, cancelAnimationFrame: globalThis.cancelAnimationFrame };
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context);
    let sourceClosed = 0, targetClosed = 0;
    Object.defineProperties(globalThis, { window: { value: { devicePixelRatio: 1 }, configurable: true },
        document: { value: { activeElement: null }, configurable: true }, requestAnimationFrame: { value: () => 1, configurable: true },
        cancelAnimationFrame: { value: () => undefined, configurable: true } });
    try {
        const source = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, asset(() => { sourceClosed += 1; }));
        const target = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, asset(() => { targetClosed += 1; }));
        startSceneEngine(source);
        target.pitch = Math.PI;
        assert.throws(() => commitSceneEngineReplacement(source, target, 16), /camera state/u);
        assert.equal(source.running, true);
        assert.equal(source.destroyed, false);
        assert.equal(target.destroyed, true);
        assert.equal(sourceClosed, 0);
        assert.equal(targetClosed, 1);
        destroySceneEngine(source);
        assert.equal(sourceClosed, 1);
    }
    finally {
        Object.defineProperties(globalThis, { window: { value: originals.window, configurable: true },
            document: { value: originals.document, configurable: true },
            requestAnimationFrame: { value: originals.requestAnimationFrame, configurable: true },
            cancelAnimationFrame: { value: originals.cancelAnimationFrame, configurable: true } });
    }
});
test("AX-APP-063 atomically publishes engine and global scene-flow state", () => {
    const originals = { window: globalThis.window, document: globalThis.document,
        requestAnimationFrame: globalThis.requestAnimationFrame, cancelAnimationFrame: globalThis.cancelAnimationFrame };
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context);
    Object.defineProperties(globalThis, { window: { value: { devicePixelRatio: 1 }, configurable: true },
        document: { value: { activeElement: null }, configurable: true }, requestAnimationFrame: { value: () => 1, configurable: true },
        cancelAnimationFrame: { value: () => undefined, configurable: true } });
    const firstScene = "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f", secondScene = "01890f3f-7b2c-7cc8-98c4-dc0c0c07398f";
    const originalFlags = Object.freeze([Object.freeze({ id: "quest.open", value: false })]);
    const targetFlags = Object.freeze([Object.freeze({ id: "quest.open", value: true })]);
    try {
        const state = createSceneFlowState(firstScene, 4, originalFlags), rollback = readSceneFlowState(state);
        const source = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, asset());
        const target = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, asset());
        startSceneEngine(source);
        assert.throws(() => commitSceneFlowEngineReplacement(state, 3, secondScene, targetFlags, source, target, 15), /stale/u);
        assert.equal(source.running, true);
        assert.equal(target.destroyed, false);
        const result = commitSceneFlowEngineReplacement(state, 4, secondScene, targetFlags, source, target, 16);
        assert.equal(result.rollbackToken, rollback);
        assert.equal(result.currentToken, readSceneFlowState(state));
        assert.equal(result.currentToken.generation, 5);
        assert.equal(result.currentToken.sceneId, secondScene);
        assert.deepEqual(result.currentToken.flags, targetFlags);
        assert.equal(result.engine, target);
        assert.equal(source.destroyed, true);
        assert.equal(target.running, true);
        assert.throws(() => commitSceneFlowEngineReplacement(state, 4, firstScene, originalFlags, target, target, 17), /stale/u);
        destroySceneEngine(target);
        destroySceneFlowState(state);
    }
    finally {
        Object.defineProperties(globalThis, { window: { value: originals.window, configurable: true },
            document: { value: originals.document, configurable: true },
            requestAnimationFrame: { value: originals.requestAnimationFrame, configurable: true },
            cancelAnimationFrame: { value: originals.cancelAnimationFrame, configurable: true } });
    }
});
test("AX-APP-063 preserves token identity and source scheduling on first-frame failure", () => {
    const originals = { window: globalThis.window, document: globalThis.document,
        requestAnimationFrame: globalThis.requestAnimationFrame, cancelAnimationFrame: globalThis.cancelAnimationFrame };
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context), sceneId = "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f";
    Object.defineProperties(globalThis, { window: { value: { devicePixelRatio: 1 }, configurable: true },
        document: { value: { activeElement: null }, configurable: true }, requestAnimationFrame: { value: () => 1, configurable: true },
        cancelAnimationFrame: { value: () => undefined, configurable: true } });
    try {
        const empty = Object.freeze([]), state = createSceneFlowState(sceneId, 0, empty), before = readSceneFlowState(state);
        const source = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, asset());
        const target = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, asset());
        startSceneEngine(source);
        const exhausted = createSceneFlowState(sceneId, Number.MAX_SAFE_INTEGER, empty);
        assert.throws(() => commitSceneFlowEngineReplacement(exhausted, Number.MAX_SAFE_INTEGER, sceneId, empty, source, target, 15), /exhausted/u);
        assert.equal(source.running, true);
        assert.equal(target.destroyed, false);
        destroySceneFlowState(exhausted);
        target.pitch = Math.PI;
        assert.throws(() => commitSceneFlowEngineReplacement(state, 0, sceneId, empty, source, target, 16), /camera state/u);
        assert.equal(readSceneFlowState(state), before);
        assert.equal(source.running, true);
        assert.equal(source.destroyed, false);
        assert.equal(target.destroyed, true);
        destroySceneEngine(source);
        destroySceneFlowState(state);
    }
    finally {
        Object.defineProperties(globalThis, { window: { value: originals.window, configurable: true },
            document: { value: originals.document, configurable: true },
            requestAnimationFrame: { value: originals.requestAnimationFrame, configurable: true },
            cancelAnimationFrame: { value: originals.cancelAnimationFrame, configurable: true } });
    }
});
test("APP-013 through APP-017 create, draw, restore, and destroy production ownership", () => {
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context), diagnostics = { textContent: "" }, originals = { window: globalThis.window,
        document: globalThis.document, requestAnimationFrame: globalThis.requestAnimationFrame, cancelAnimationFrame: globalThis.cancelAnimationFrame };
    let nextFrame = 0, cancelled = 0, closed = 0;
    Object.defineProperties(globalThis, { window:
    { value: { devicePixelRatio: 1 }, configurable: true }, document: { value: { activeElement: null }, configurable: true }, requestAnimationFrame:
    { value: () => ++nextFrame, configurable: true }, cancelAnimationFrame: { value: () => { cancelled += 1; }, configurable: true } });
    try {
        const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement,
        diagnostics as HTMLElement, asset(() => { closed += 1; })), gpuBytes = engine.gpuBytes;
        assert.ok(gpuBytes > 0);
        assert.ok(engine.preparationBytes > 0);
        assert.equal(engine.preparationBytes, calculateScenePreparationBytes(engine));
        assert.equal(canvas.added, 8);
        startSceneEngine(engine);
        runSceneEngineFrame(engine, 16);
        assert.equal(engine.gpuBytes, gpuBytes);
        assert.equal(gl.draws, 1);
        assert.match(diagnostics.textContent, /1\/1 visible/);
        canvas.dispatch("webglcontextlost", { preventDefault() { } } as Event);
        assert.equal(engine.gpuBytes, 0);
        canvas.dispatch("webglcontextrestored", new Event("webglcontextrestored"));
        assert.equal(engine.gpuBytes, gpuBytes);
        assert.equal(engine.preparationBytes, calculateScenePreparationBytes(engine));
        runSceneEngineFrame(engine, 32);
        assert.equal(gl.draws, 2);
        assert.equal(gl.createdPrograms, 4);
        destroySceneEngine(engine);
        destroySceneEngine(engine);
        assert.equal(engine.gpuBytes, 0);
        assert.equal(canvas.removed, 8);
        assert.equal(closed, 1);
        assert.equal(cancelled, 1);
        assert.equal(gl.deletedPrograms, 2);
        assert.equal(gl.deletedTextures, 3);
        assert.equal(gl.deletedBuffers, 3);
        assert.equal(gl.deletedVaos, 1);
    }
    finally {
        Object.defineProperties(globalThis, { window:
        { value: originals.window, configurable: true }, document: { value: originals.document, configurable: true }, requestAnimationFrame: { value:
        originals.requestAnimationFrame, configurable: true }, cancelAnimationFrame: { value: originals.cancelAnimationFrame, configurable: true } });
    }
});
test("APP-013 binds compiled entity handles across repeated primitives and rolls back bad identity", () => {
    const originalWindow = globalThis.window, gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context);
    Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
    try {
        const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement,
        { textContent: "" } as HTMLElement, repeatedPrimitiveAsset(), null, null, "1234567890abcdef1234567890abcdef");
        assert.equal(engine.instanceEntityHandles.length, 2);
        assert.ok(engine.instanceEntityHandles[0]! > 0);
        assert.equal(engine.instanceEntityHandles[0], engine.instanceEntityHandles[1]);
        prepareSceneFrame(engine, 0);
        assert.equal(engine.workEntityOrder[0], engine.instanceEntityOrders[0]);
        const binding = engine.entityBinding;
        destroySceneEngine(engine);
        assert.equal(binding.closed, true);
        assert.equal(binding.byteLength, 0);
        let closed = 0;
        assert.throws(() => createSceneEngine(canvas as unknown as HTMLCanvasElement,
        { textContent: "" } as HTMLElement, asset(() => { closed += 1; }), null, null, "bad"), RangeError);
        assert.equal(closed, 1);
    }
    finally {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
    }
});
test("AX-APP-059–061 integrate authored rooms with spatial/frustum visibility and legacy fallback", () => {
    const originalWindow = globalThis.window, gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context);
    Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
    try {
        const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, fourInstanceAsset());
        const assignments = Object.freeze(engine.instanceEntityIds!.map((entityId, index) => Object.freeze({
            entityId, room: index % 2,
        })));
        configureScenePortalVisibility(engine, 2, Object.freeze([]), assignments, 0, 8, 8, 8);
        prepareSceneFrame(engine, 0);
        assert.equal(engine.visibility.count, 2);
        assert.deepEqual(Array.from(engine.visibility.indices.slice(0, 2)), [0, 2]);
        assert.equal(setScenePortalRoom(engine, 1), true);
        prepareSceneFrame(engine, 1);
        assert.equal(engine.visibility.count, 2);
        assert.deepEqual(Array.from(engine.visibility.indices.slice(0, 2)), [1, 3]);
        assert.equal(clearScenePortalVisibility(engine), true);
        prepareSceneFrame(engine, 2);
        assert.equal(engine.visibility.count, 4);
        assert.deepEqual(Array.from(engine.visibility.indices.slice(0, 4)), [0, 1, 2, 3]);
        destroySceneEngine(engine);
        assert.equal(engine.portalVisibilityGraph, null);
    }
    finally {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
    }
});
test("APP-013 rolls back program, texture, images, and partial mesh allocation", () => {
    const gl = new IntegrationGL();
    gl.failBuffers
        = true;
    const canvas = new IntegrationCanvas(gl.context);
    let closed = 0;
    assert.throws(() =>
    createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, asset(() => { closed += 1; })), /allocation/);
    assert.equal(gl.deletedPrograms, 2);
    assert.equal(gl.deletedTextures, 0);
    assert.equal(gl.deletedVaos, 0);
    assert.equal(canvas.removed, 8);
    assert.equal(closed, 1);
});
test("APP-021 submits four compatible rigid instances in one core instanced draw", () => {
    const originalWindow = globalThis.window, gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context);
    Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
    try {
        const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, fourInstanceAsset());
        prepareSceneFrame(engine, 0);
        const output = new Float64Array(2);
        submitSceneFrame(engine, output);
        assert.equal(gl.draws, 1);
        assert.equal(gl.instancedDraws, 1);
        assert.equal(gl.lastInstanceCount, 4);
        assert.equal(output[0], 4);
        destroySceneEngine(engine);
    }
    finally {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
    }
});
test("APP-021 preserves ordinary submission below the measured four-item threshold", () => {
    const originalWindow = globalThis.window, gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context);
    Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
    try {
        const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, threeInstanceAsset());
        prepareSceneFrame(engine, 0);
        const output = new Float64Array(2);
        submitSceneFrame(engine, output);
        assert.equal(gl.draws, 3);
        assert.equal(gl.instancedDraws, 0);
        assert.equal(output[0], 3);
        destroySceneEngine(engine);
    }
    finally {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
    }
});
test("APP-021 renders a selected visible node through two outline stages without changing triangle totals", () => {
    const originalWindow = globalThis.window, gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context);
    Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
    try {
        const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, asset());
        setSceneSelectedNode(engine, 0);
        prepareSceneFrame(engine, 0);
        const output = new Float64Array(2);
        submitSceneFrame(engine, output);
        assert.equal(gl.draws, 3);
        assert.equal(output[0], 1);
        destroySceneEngine(engine);
    }
    finally {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
    }
});
test("APP-013 closes transferred images on pre-owner validation failure", () => {
    let closed = 0;
    const invalid = { ...asset(() => { closed += 1; }), primitiveCount: 0 };
    assert.throws(() => createSceneEngine({} as HTMLCanvasElement, { textContent: "" } as HTMLElement, invalid), /primitive/);
    assert.equal(closed, 1);
});
test("APP-013 excludes mesh nodes outside the selected glTF scene", () => {
    const gl = new IntegrationGL(),
    canvas = new IntegrationCanvas(gl.context), source = asset(), offScene = { ...source, nodes: [source.nodes[0]!, { ...source.nodes[0]!,
                parent: -1 }], primitiveCount: 1 };
    const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, offScene);
    assert.equal(engine.visibility.indices.length, 1);
    assert.deepEqual(Array.from(engine.instanceNodes), [0]);
    destroySceneEngine(engine);
});
test("APP-013 accepts negative non-uniform affine node scale for rendering", () => {
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context), source = asset();
    const localMatrix = new Float32Array([-2, 0, 0, 0, 0, .5, 0, 0, 0, 0, 3, 0, 4, -2, 7, 1]);
    const nodes = [{ ...source.nodes[0]!, localMatrix, translation: new Float32Array([4, -2, 7]),
            rotation: new Float32Array([0, 0, 1, 0]), scale: new Float32Array([2, .5, 3]) }];
    const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, { ...source, nodes });
    assert.deepEqual(Array.from(engine.graph.worldMatrices.subarray(0, 16)), Array.from(localMatrix));
    assert.equal(engine.instanceNodes.length, 1);
    assert.equal(gl.createdPrograms, 2);
    destroySceneEngine(engine);
});
test("APP-013 deduplicates immutable sampler descriptors and destroys owners once", () => {
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context), source = asset(), descriptor = { magFilter: 9728 as const,
        minFilter: 9728 as const, wrapS: 33071 as const, wrapT: 33071 as const }, withSamplers = { ...source, samplers: [descriptor, descriptor] };
    const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, withSamplers);
    assert.equal(gl.createdSamplers, 2);
    assert.equal(engine.textureSamplers[0], engine.textureSamplers[1]);
    destroySceneEngine(engine);
    assert.equal(gl.deletedSamplers, 2);
});
test("APP-013 accepts 4,097 hierarchical instances and rejects 100,001 before GPU allocation", () => {
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl
        .context), source = asset(), nodes = Array.from({ length: 4097 }, () => ({ ...source.nodes[0]!, localMatrix: identity(), translation:
        new Float32Array(3), rotation: new Float32Array([0, 0, 0, 1]), scale: new Float32Array([1, 1, 1]) })), roots = Uint32Array.from(nodes.keys());
    const accepted = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, { ...source, nodes, roots });
    assert.equal(accepted.instanceNodes.length, 4097);
    destroySceneEngine(accepted);
    const excessivePrimitives = new Array(100001).fill(source.meshes[0]!.primitives[0]!);
    assert.throws(() => createSceneEngine(canvas as unknown as HTMLCanvasElement,
    { textContent: "" } as HTMLElement, { ...source, primitiveCount: 100001, meshes: [{ primitives: excessivePrimitives }] }), /instance count/);
    assert.equal(gl.createdPrograms, 2);
});
test("ANI-014/015 integrate independent bounds for multiple off-origin skinned nodes and skins", () => {
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl
        .context), engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, multipleSkinAsset());
    assert.equal(engine.jointBounds
        .length, 2);
    assert.ok(engine.jointBounds.every(bound => bound !== null));
    assert.ok(engine.radii.every(radius => radius > 0 && radius < 10));
    assert.deepEqual([...engine.centers], [0, 0, 0, 0, 0, 0]);
    assert.equal(engine.graph.worldMatrices[16 + 12], 10);
    destroySceneEngine(engine);
});
test("ANI-013 advances, survives context reconstruction, and publishes its target", () => {
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context), originals = { window: globalThis.window, document: globalThis.document,
        requestAnimationFrame: globalThis.requestAnimationFrame, cancelAnimationFrame: globalThis.cancelAnimationFrame };
    Object.defineProperties(globalThis,
    { window: { value: { devicePixelRatio: 1 }, configurable: true }, document: { value: { activeElement: null }, configurable:
    true }, requestAnimationFrame: { value: () => 1, configurable: true }, cancelAnimationFrame: { value: () => { }, configurable: true } });
    try {
        const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, animatedAsset());
        startSceneEngine(engine);
        runSceneEngineFrame(engine, 0);
        transitionSceneAnimationClip(engine, 1, .2);
        runSceneEngineFrame(engine, 100);
        assert.ok(Math.abs(engine.graph.localMatrices[12]! - 5) < 1e-5);
        canvas.dispatch("webglcontextlost", { preventDefault() { } } as Event);
        canvas.dispatch("webglcontextrestored", new Event("webglcontextrestored"));
        runSceneEngineFrame(engine, 200);
        assert.equal(engine.activeAnimationClip, 1);
        assert.equal(engine.animationBlend?.active, false);
        assert.ok(Math.abs(engine.graph.localMatrices[12]! - 10) < 1e-5);
        destroySceneEngine(engine);
    }
    finally {
        Object.defineProperties(globalThis, { window:
        { value: originals.window, configurable: true }, document: { value: originals.document, configurable: true }, requestAnimationFrame: { value:
        originals.requestAnimationFrame, configurable: true }, cancelAnimationFrame: { value: originals.cancelAnimationFrame, configurable: true } });
    }
});
test("ANI-013 publishes completed clips into the rendered graph", () => {
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context), originals = { window: globalThis.window, document: globalThis.document,
        requestAnimationFrame: globalThis.requestAnimationFrame, cancelAnimationFrame: globalThis.cancelAnimationFrame };
    Object.defineProperties(globalThis,
    { window: { value: { devicePixelRatio: 1 }, configurable: true }, document: { value: { activeElement: null }, configurable:
    true }, requestAnimationFrame: { value: () => 1, configurable: true }, cancelAnimationFrame: { value: () => { }, configurable: true } });
    try {
        const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, movingAnimatedAsset());
        startSceneEngine(engine);
        runSceneEngineFrame(engine, 0);
        transitionSceneAnimationClip(engine, 1, .2);
        runSceneEngineFrame(engine, 100);
        runSceneEngineFrame(engine, 200);
        const endpoint = engine.graph.localMatrices[12]!;
        assert.equal(engine.activeAnimationClip, 1);
        assert.equal(engine.animationBlend?.active, false);
        assert.equal(engine.animationPlayer?.matrixViews[0]!.buffer, engine.graph.localMatrices.buffer);
        runSceneEngineFrame(engine, 300);
        assert.ok(engine.graph.localMatrices[12]! > endpoint + .5);
        destroySceneEngine(engine);
    }
    finally {
        Object.defineProperties(globalThis, { window:
        { value: originals.window, configurable: true }, document: { value: originals.document, configurable: true }, requestAnimationFrame: { value:
        originals.requestAnimationFrame, configurable: true }, cancelAnimationFrame: { value: originals.cancelAnimationFrame, configurable: true } });
    }
});
test("APP-020 skips unchanged work and invalidates exact dependency cones", () => {
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context), originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
    try {
        const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, animatedAsset());
        engine.diagnosticCountdown = 5;
        assert.equal(prepareSceneFrame(engine, 0), 63);
        assert.equal(prepareSceneFrame(engine, 1), 0);
        engine.yaw += .1;
        assert.equal(prepareSceneFrame(engine, 2), 56);
        setSceneAnimationPaused(engine, true);
        seekSceneAnimation(engine, .5);
        assert.equal(prepareSceneFrame(engine, 3), 55);
        assert.equal(prepareSceneFrame(engine, 20), 0);
        setSceneAnimationPaused(engine, false);
        assert.equal(prepareSceneFrame(engine, 40), 55);
        destroySceneEngine(engine);
    }
    finally {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
    }
});
test("APP-021 submits only prepared live state and publishes caller-owned totals", () => {
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context), originalWindow = globalThis.window, originalDocument = globalThis.document;
    Object.defineProperties(globalThis, {
        window: { value: { devicePixelRatio: 1 }, configurable: true },
        document: { value: { activeElement: null }, configurable: true }
    });
    try {
        const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, asset()), output = new Float64Array(2);
        assert.throws(() => submitSceneFrame(engine, output), /stale/u);
        assert.deepEqual(output, new Float64Array(2));
        prepareSceneFrame(engine, 0);
        assert.equal(submitSceneFrame(engine, output), output);
        assert.deepEqual(output, new Float64Array([1, engine.gpuBytes]));
        assert.equal(gl.draws, 1);
        engine.cameraGeneration += 1;
        assert.throws(() => submitSceneFrame(engine, output), /stale/u);
        assert.deepEqual(output, new Float64Array([1, engine.gpuBytes]));
        engine.contextLost = true;
        assert.equal(submitSceneFrame(engine, output), output);
        assert.deepEqual(output, new Float64Array(2));
        assert.throws(() => submitSceneFrame(engine, new Float64Array(1)), RangeError);
        destroySceneEngine(engine);
    }
    finally {
        Object.defineProperties(globalThis, {
            window: { value: originalWindow, configurable: true },
            document: { value: originalDocument, configurable: true }
        });
    }
});
test("APP-020 resets exhausted generations and rejects atomically", () => {
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context), originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
    try {
        const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, asset());
        engine.diagnosticCountdown = 5;
        prepareSceneFrame(engine, 0);
        engine.cameraGeneration = Number.MAX_SAFE_INTEGER;
        engine.preparedCameraGeneration = Number.MAX_SAFE_INTEGER;
        engine.yaw += .1;
        assert.equal(prepareSceneFrame(engine, 1), 63);
        assert.equal(engine.cameraGeneration, 1);
        assert.equal(engine.poseGeneration, 1);
        const before
        = [engine.poseGeneration, engine.cameraGeneration, engine.preparedPoseGeneration, engine.preparedCameraGeneration, canvas.width, canvas.height];
        assert.throws(() => prepareSceneFrame(engine, Number.NaN), RangeError);
        assert.deepEqual([engine
                .poseGeneration, engine.cameraGeneration, engine.preparedPoseGeneration, engine.preparedCameraGeneration, canvas.width, canvas.height], before);
        engine.contextLost = true;
        assert.equal(prepareSceneFrame(engine, 2), 0);
        destroySceneEngine(engine);
    }
    finally {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
    }
});
test("APP-020 preserves prepared queues without warm typed-array allocation", () => {
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl
        .context), originalWindow = globalThis.window, constructors = { Float32Array: globalThis.Float32Array, Float64Array: globalThis.Float64Array,
        Uint32Array: globalThis.Uint32Array };
    Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
    try {
        const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement, { textContent: "" } as HTMLElement, asset());
        engine.diagnosticCountdown = 5;
        prepareSceneFrame(engine, 0);
        const visible = engine.visibility.indices.slice(0, engine
            .visibility.count), opaque = engine.materialPasses.opaque.slice(0, engine.materialPasses.opaqueCount), world = engine.graph.worldMatrices.slice();
        let allocations = 0;
        for (const [name, constructor] of Object.entries(constructors))
            Object.defineProperty(globalThis, name, { value:
            new Proxy(constructor, { construct(target, args) { allocations += 1; return Reflect.construct(target, args); } }), configurable: true });
        try {
            for (let frame = 1; frame <= 1000; frame += 1)
                assert.equal(prepareSceneFrame(engine, frame), 0);
        }
        finally {
            for (const [name, constructor] of Object.entries(constructors))
                Object.defineProperty(globalThis, name, { value: constructor, configurable: true });
        }
        assert.equal(allocations, 0);
        assert.deepEqual(engine.visibility.indices.slice(0, engine.visibility.count), visible);
        assert.deepEqual(engine.materialPasses.opaque.slice(0, engine.materialPasses.opaqueCount), opaque);
        assert.deepEqual(engine.graph.worldMatrices, world);
        destroySceneEngine(engine);
    }
    finally {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
    }
});
test("AX-APP-123/124 transfer, submit, recover, replace, and clear cosmetic weather", () => {
    const gl = new IntegrationGL(), canvas = new IntegrationCanvas(gl.context), originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", { value: { devicePixelRatio: 1 }, configurable: true });
    try {
        const engine = createSceneEngine(canvas as unknown as HTMLCanvasElement,
        { textContent: "" } as HTMLElement, asset()), field = createCosmeticParticleField(Object.freeze({
            kind: "rain" as const,
            seed: 7, columns: 2, rows: 2, slotsPerCell: 4, cellSize: 4, verticalSpan: 20, lifetimeTicks: 120, speed: 8, windX: 1, windZ: 0
        }));
        setSceneCosmeticParticleField(engine, field, Object.freeze([.6, .8, 1, .4]));
        assert.deepEqual(readSceneCosmeticParticleSnapshot(engine), Object.freeze({ enabled: true, capacity: 16, tick: 0, cpuBytes: 368, gpuBytes: 256 }));
        engine.onLost({ preventDefault() { } } as unknown as Event);
        assert.equal(engine.particleRenderer, null);
        engine.onRestored();
        assert.equal(readSceneCosmeticParticleSnapshot(engine).gpuBytes, 256);
        prepareSceneFrame(engine, 0);
        submitSceneFrame(engine, new Float64Array(2));
        assert.equal(gl.draws, 2);
        setSceneCosmeticParticleField(engine, null, Object.freeze([0, 0, 0, 0]));
        assert.equal(field.closed, true);
        assert.equal(readSceneCosmeticParticleSnapshot(engine).enabled, false);
        destroySceneEngine(engine);
    }
    finally {
        Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
    }
});
