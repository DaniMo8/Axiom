import type { AssetSha256Adapter } from "../assets/asset-source-store.ts";
import type { DecodedGltfScene } from "../assets/gltf-types.ts";
import { createSceneSkeletonBinding,
deriveSceneSkeletonSignatures, destroySceneSkeletonBinding, type SceneSkeletonBinding } from "../assets/scene-skeleton-binding.ts";
import { createRigAnimationOverrideLayer, destroyRigAnimationOverrideLayer,
readRigAnimationOverrideSnapshot, removeAnimationEventMarker, setAnimationClipOverride, setAnimationEventMarker, setAnimationJointMask,
setRigJointOverride, type RigAnimationOverrideLayer, type RigAnimationOverrideSnapshot } from "../assets/rig-animation-override.ts";
import { encodeRigAnimationOverrideArtifact } from "../assets/rig-animation-artifact.ts";
import { analyzeSceneRig } from "../assets/rig-validation.ts";
import { createRigProfile, destroyRigProfile, encodeRigProfile,
readRigProfile, setRigHumanoidMapping, setRigJointConstraint, setRigRetargetProfile, type RigProfile } from "../assets/rig-profile.ts";
export interface AssetOverrideUi {
    readonly bound: boolean;
    readonly generation: number;
    readonly closed: boolean;
}
interface OverrideElements {
    readonly joint: HTMLSelectElement;
    readonly jointName: HTMLInputElement;
    readonly translation: HTMLInputElement;
    readonly rotation: HTMLInputElement;
    readonly scale: HTMLInputElement;
    readonly applyJoint: HTMLButtonElement;
    readonly profileSlot: HTMLInputElement;
    readonly profileJoint: HTMLSelectElement;
    readonly profileMap: HTMLButtonElement;
    readonly profileOrientation: HTMLInputElement;
    readonly profileMinimum: HTMLInputElement;
    readonly profileMaximum: HTMLInputElement;
    readonly profileLimit: HTMLButtonElement;
    readonly profileHeight: HTMLInputElement;
    readonly profileScale: HTMLSelectElement;
    readonly profileRetarget: HTMLButtonElement;
    readonly profileExport: HTMLButtonElement;
    readonly clip: HTMLSelectElement;
    readonly trimStart: HTMLInputElement;
    readonly trimEnd: HTMLInputElement;
    readonly loop: HTMLInputElement;
    readonly rootAxes: HTMLSelectElement;
    readonly applyClip: HTMLButtonElement;
    readonly maskJoint: HTMLSelectElement;
    readonly maskWeight: HTMLInputElement;
    readonly applyMask: HTMLButtonElement;
    readonly eventName: HTMLInputElement;
    readonly eventTime: HTMLInputElement;
    readonly addEvent: HTMLButtonElement;
    readonly events: HTMLSelectElement;
    readonly removeEvent: HTMLButtonElement;
    readonly exportArtifact: HTMLButtonElement;
    readonly status: HTMLOutputElement;
}
interface OverrideUiState {
    readonly document: Document;
    readonly digest: AssetSha256Adapter;
    readonly elements: OverrideElements;
    readonly listeners: (() => void)[];
    binding: SceneSkeletonBinding | null;
    layer: RigAnimationOverrideLayer | null;
    profile: RigProfile | null;
    clipNames: readonly string[];
    clipDurations: Float32Array;
    operation: number;
    nextEvent: number;
    rigSummary: string;
    publisher: ((snapshot: RigAnimationOverrideSnapshot | null) => void) | null;
    profilePublisher: ((bytes: Uint8Array, name: string) => Promise<void>) | null;
    closed: boolean;
}
const overrideUiStates = new WeakMap<AssetOverrideUi, OverrideUiState>();
function requireAssetOverrideUi(owner: AssetOverrideUi): OverrideUiState {
    const state = overrideUiStates.get(owner);
    if (state === undefined || !Object.isFrozen(owner) || state.closed)
        throw new TypeError("asset override UI is closed or foreign");
    return state;
}
function parseVector(value: string, count: number): number[] {
    const values = value.trim().split(/\s+/u).map(Number);
    if (values.length !== count || values.some(component => !Number.isFinite(component)))
        throw new RangeError("vector value is invalid");
    return values;
}
function syncAssetOverrideUi(state: OverrideUiState): void {
    const { elements } = state, layer = state.layer;
    const disabled = layer === null;
    for (const element of [elements.joint, elements.jointName, elements.translation, elements.rotation, elements.scale,
        elements.applyJoint, elements.profileSlot, elements.profileJoint, elements.profileMap,
        elements.profileOrientation, elements.profileMinimum, elements.profileMaximum, elements.profileLimit,
        elements.profileHeight, elements.profileScale, elements.profileRetarget, elements.profileExport,
        elements.clip, elements.trimStart, elements.trimEnd, elements.loop, elements.rootAxes,
        elements.applyClip, elements.maskJoint, elements.maskWeight, elements.applyMask, elements.eventName,
        elements.eventTime, elements.addEvent, elements.events, elements.removeEvent, elements.exportArtifact])
        element.disabled = disabled;
    if (layer === null)
        return;
    const snapshot = readRigAnimationOverrideSnapshot(layer), clip = Number(elements.clip.value || 0);
    const policy = snapshot.clips.find(entry => entry.clip === clip);
    elements.trimStart.value = String(policy?.startSeconds ?? 0);
    elements.trimEnd.value = String(policy?.endSeconds ?? state.clipDurations[clip] ?? 0);
    elements.loop.checked = policy?.loop ?? false;
    elements.rootAxes.value = String(policy?.rootMotionAxes ?? 0);
    elements.events.replaceChildren();
    for (const event of snapshot.events) {
        const option = state.document.createElement("option");
        option.value = event.eventId;
        option.textContent = `${state.clipNames[event.clip] ?? event.clip}: ${event.name} @ ${event.timeSeconds}s`;
        elements.events.append(option);
    }
    elements.status.textContent = `${state.rigSummary} Override generation ${snapshot.generation}; ${snapshot.events.length} event(s).`;
}
function applyAssetOverrideUiEdit(state: OverrideUiState, edit: "joint" | "clip" | "mask" | "addEvent" | "removeEvent"): void {
    if (state.layer === null)
        throw new TypeError("asset override UI is not bound");
    const element = state.elements;
    try {
        const clip = Number(element.clip.value), joint = Number(element.joint.value);
        if (edit === "joint") {
            const translation = parseVector(element.translation.value, 3), rotation = parseVector(element.rotation.value, 4);
            const scale = parseVector(element.scale.value, 3);
            setRigJointOverride(state.layer, joint, element.jointName.value, translation[0]!,
            translation[1]!, translation[2]!, rotation[0]!, rotation[1]!, rotation[2]!, rotation[3]!, scale[0]!, scale[1]!, scale[2]!);
        }
        else if (edit === "clip") {
            setAnimationClipOverride(state
                .layer, clip, Number(element.trimStart.value), Number(element.trimEnd.value), element.loop.checked, Number(element.rootAxes.value));
        }
        else if (edit === "mask") {
            setAnimationJointMask(state.layer, clip, Number(element.maskJoint.value), Number(element.maskWeight.value));
        }
        else if (edit === "addEvent") {
            if (state.nextEvent >= 0xffffffff)
                throw new RangeError("event identity capacity exhausted");
            const eventId = state.nextEvent.toString(16).padStart(32, "0");
            setAnimationEventMarker(state.layer, eventId, clip, Number(element.eventTime.value), element.eventName.value);
            state.nextEvent += 1;
        }
        else {
            removeAnimationEventMarker(state.layer, element.events.value);
        }
        syncAssetOverrideUi(state);
        state.publisher?.(readRigAnimationOverrideSnapshot(state.layer));
    }
    catch (error) {
        element.status.textContent = error instanceof Error ? error.message : "Override edit failed";
    }
}
function overrideElement<T extends Element>(documentValue: Document, selector: string, constructor: {
    new (): T;
}): T {
    const element = documentValue.querySelector(selector);
    if (!(element instanceof constructor))
        throw new Error(`asset override control ${selector} is missing`);
    return element;
}
/** AX-APP-052 */
export function initializeAssetOverrideUi(documentValue: Document, digest: AssetSha256Adapter): AssetOverrideUi {
    if (typeof digest !== "function")
        throw new TypeError("asset override digest adapter is invalid");
    const elements: OverrideElements = {
        joint: overrideElement(documentValue, "#override-joint", HTMLSelectElement),
        jointName: overrideElement(documentValue, "#override-joint-name", HTMLInputElement),
        translation: overrideElement(documentValue, "#override-translation", HTMLInputElement),
        rotation: overrideElement(documentValue, "#override-rotation", HTMLInputElement),
        scale: overrideElement(documentValue, "#override-scale", HTMLInputElement),
        applyJoint: overrideElement(documentValue, "#override-apply-joint", HTMLButtonElement),
        profileSlot: overrideElement(documentValue, "#rig-profile-slot", HTMLInputElement),
        profileJoint: overrideElement(documentValue, "#rig-profile-joint", HTMLSelectElement),
        profileMap: overrideElement(documentValue, "#rig-profile-map", HTMLButtonElement),
        profileOrientation: overrideElement(documentValue, "#rig-profile-orientation", HTMLInputElement),
        profileMinimum: overrideElement(documentValue, "#rig-profile-minimum", HTMLInputElement),
        profileMaximum: overrideElement(documentValue, "#rig-profile-maximum", HTMLInputElement),
        profileLimit: overrideElement(documentValue, "#rig-profile-limit", HTMLButtonElement),
        profileHeight: overrideElement(documentValue, "#rig-profile-height", HTMLInputElement),
        profileScale: overrideElement(documentValue, "#rig-profile-scale", HTMLSelectElement),
        profileRetarget: overrideElement(documentValue, "#rig-profile-retarget", HTMLButtonElement),
        profileExport: overrideElement(documentValue, "#rig-profile-export", HTMLButtonElement),
        clip: overrideElement(documentValue, "#override-clip", HTMLSelectElement),
        trimStart: overrideElement(documentValue, "#override-trim-start", HTMLInputElement),
        trimEnd: overrideElement(documentValue, "#override-trim-end", HTMLInputElement),
        loop: overrideElement(documentValue, "#override-loop", HTMLInputElement),
        rootAxes: overrideElement(documentValue, "#override-root-axes", HTMLSelectElement),
        applyClip: overrideElement(documentValue, "#override-apply-clip", HTMLButtonElement),
        maskJoint: overrideElement(documentValue, "#override-mask-joint", HTMLSelectElement),
        maskWeight: overrideElement(documentValue, "#override-mask-weight", HTMLInputElement),
        applyMask: overrideElement(documentValue, "#override-apply-mask", HTMLButtonElement),
        eventName: overrideElement(documentValue, "#override-event-name", HTMLInputElement),
        eventTime: overrideElement(documentValue, "#override-event-time", HTMLInputElement),
        addEvent: overrideElement(documentValue, "#override-add-event", HTMLButtonElement),
        events: overrideElement(documentValue, "#override-events", HTMLSelectElement),
        removeEvent: overrideElement(documentValue, "#override-remove-event", HTMLButtonElement),
        exportArtifact: overrideElement(documentValue, "#override-export", HTMLButtonElement),
        status: overrideElement(documentValue, "#override-status", HTMLOutputElement),
    };
    const state: OverrideUiState = { document: documentValue, digest, elements, listeners: [], binding: null, layer: null,
        clipNames: Object.freeze([]), clipDurations: new Float32Array(0), operation: 0, nextEvent: 1, profile: null,
        rigSummary: "", publisher: null, profilePublisher: null, closed: false };
    const listen = (target: EventTarget, type: string, callback: EventListener) => {
        target.addEventListener(type, callback);
        state.listeners.push(() => target.removeEventListener(type, callback));
    };
    listen(elements.applyJoint, "click", () => applyAssetOverrideUiEdit(state, "joint"));
    listen(elements.profileMap, "click", () => {
        if (state.profile === null)
            return;
        try {
            setRigHumanoidMapping(state.profile, elements.profileSlot.value, Number(elements.profileJoint.value));
            elements.status.textContent = `Mapped ${elements.profileSlot.value}.`;
        }
        catch (error) {
            elements.status.textContent = error instanceof Error ? error.message : "Mapping failed";
        }
    });
    listen(elements.profileLimit, "click", () => {
        if (state.profile === null)
            return;
        try {
            setRigJointConstraint(state.profile, Number(elements.profileJoint.value), parseVector(elements
                .profileOrientation.value, 4), parseVector(elements.profileMinimum.value, 3), parseVector(elements.profileMaximum.value, 3));
            elements.status.textContent = "Joint limits updated.";
        }
        catch (error) {
            elements.status.textContent = error instanceof Error ? error.message : "Limit edit failed";
        }
    });
    listen(elements.profileRetarget, "click", () => {
        if (state.profile === null)
            return;
        try {
            setRigRetargetProfile(state.profile, Number(elements.profileHeight.value), elements.profileScale.value as "none" | "uniform");
            elements.status.textContent = "Retarget profile updated.";
        }
        catch (error) {
            elements.status.textContent = error instanceof Error ? error.message : "Retarget edit failed";
        }
    });
    listen(elements.profileExport, "click", () => {
        if (state.profile === null)
            return;
        const bytes = encodeRigProfile(state.profile), name = `${readRigProfile(state.profile).topologyHash.slice(0, 12)}.axiom-rig.json`;
        if (state.profilePublisher !== null) {
            void state.profilePublisher(bytes.slice(), name);
            return;
        }
        const url = URL.createObjectURL(new Blob([bytes.slice().buffer as ArrayBuffer], { type: "application/vnd.axiom.rig+json" }));
        const anchor = state.document.createElement("a");
        anchor.href = url;
        anchor.download = name;
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
    });
    listen(elements.applyClip, "click", () => applyAssetOverrideUiEdit(state, "clip"));
    listen(elements.applyMask, "click", () => applyAssetOverrideUiEdit(state, "mask"));
    listen(elements.addEvent, "click", () => applyAssetOverrideUiEdit(state, "addEvent"));
    listen(elements.removeEvent, "click", () => applyAssetOverrideUiEdit(state, "removeEvent"));
    listen(elements.exportArtifact, "click", () => {
        if (state.layer === null)
            return;
        const snapshot = readRigAnimationOverrideSnapshot(state.layer);
        void encodeRigAnimationOverrideArtifact(snapshot, state.digest).then(artifact => {
            if (state.closed || state.layer === null || state.layer.generation !== snapshot.generation)
                return;
            const url = URL.createObjectURL(new Blob([artifact.bytes.slice().buffer as ArrayBuffer], { type: "application/vnd.axiom.animation+json" }));
            const anchor = state.document.createElement("a");
            anchor.href = url;
            anchor.download = artifact.fileName;
            anchor.hidden = true;
            state.document.body.append(anchor);
            anchor.click();
            anchor.remove();
            setTimeout(() => URL.revokeObjectURL(url), 0);
            elements.status.textContent = `Exported ${artifact.fileName}`;
        }).catch(error => {
            if (!state.closed)
                elements.status.textContent = error instanceof Error ? error.message : "Export failed";
        });
    });
    listen(elements.clip, "change", () => syncAssetOverrideUi(state));
    let facade: AssetOverrideUi;
    facade = Object.freeze(Object.defineProperties({}, {
        bound: { enumerable: true, get: () => !state.closed && state.layer !== null },
        generation: { enumerable: true, get: () => state.closed || state.layer === null ? 0 : state.layer.generation },
        closed: { enumerable: true, get: () => state.closed },
    })) as AssetOverrideUi;
    overrideUiStates.set(facade, state);
    syncAssetOverrideUi(state);
    return facade;
}
/** AX-APP-053 */
export async function bindAssetOverrideScene(owner: AssetOverrideUi, scene: DecodedGltfScene, assetId: string, skinIndex: number): Promise<void> {
    const state = requireAssetOverrideUi(owner), operation = ++state.operation;
    if (!Array.isArray(scene.animations) || scene.animations.length < 1)
        throw new RangeError("asset has no animation clips");
    const binding = createSceneSkeletonBinding(scene, skinIndex);
    const report = analyzeSceneRig(scene, skinIndex);
    let layer: RigAnimationOverrideLayer | null = null;
    try {
        const signatures = await deriveSceneSkeletonSignatures(binding, state.digest);
        const durations = new Float32Array(scene.animations.length);
        for (let index = 0; index < durations.length; index += 1)
            durations[index] = scene.animations[index]!.duration;
        layer = createRigAnimationOverrideLayer(assetId, signatures.topologyHash, signatures.restHash, binding.jointCount, durations);
        if (state.closed || operation !== state.operation)
            throw new Error("asset override binding was superseded");
        state.publisher?.(readRigAnimationOverrideSnapshot(layer));
        if (state.layer !== null)
            destroyRigAnimationOverrideLayer(state.layer);
        if (state.binding !== null)
            destroySceneSkeletonBinding(state.binding);
        state.binding = binding;
        state.layer = layer;
        if (state.profile !== null)
            destroyRigProfile(state.profile);
        state.profile = createRigProfile(signatures.topologyHash, signatures.restHash, binding.jointCount);
        state.clipDurations = durations;
        state.clipNames = Object.freeze(scene.animations.map(animation => animation.name));
        state.nextEvent = 1;
        state.rigSummary = `Rig ${report.valid ? "valid" : "needs repair"}: ${report.jointCount} joints, `
            + `${report.rootJointCount} roots, ${report.zeroWeightVertexCount} zero-weight, `
            + `${report.nonNormalizedVertexCount} non-normalized.`;
        state.elements.joint.replaceChildren();
        state.elements.maskJoint.replaceChildren();
        state.elements.profileJoint.replaceChildren();
        for (let joint = 0; joint < binding.jointCount; joint += 1) {
            for (const select of [state.elements.joint, state.elements.maskJoint]) {
                const option = state.document.createElement("option");
                option.value = String(joint);
                option.textContent = `Joint ${joint}`;
                select.append(option);
            }
            const profileOption = state.document.createElement("option");
            profileOption.value = String(joint);
            profileOption.textContent = `Joint ${joint}`;
            state.elements.profileJoint.append(profileOption);
        }
        state.elements.clip.replaceChildren();
        for (let clip = 0; clip < state.clipNames.length; clip += 1) {
            const option = state.document.createElement("option");
            option.value = String(clip);
            option.textContent = state.clipNames[clip]!;
            state.elements.clip.append(option);
        }
        layer = null;
        syncAssetOverrideUi(state);
    }
    finally {
        if (layer !== null)
            destroyRigAnimationOverrideLayer(layer);
        if (state.binding !== binding)
            destroySceneSkeletonBinding(binding);
    }
}
/** AX-APP-054 */
export function readAssetOverrideSnapshot(owner: AssetOverrideUi): RigAnimationOverrideSnapshot {
    const state = requireAssetOverrideUi(owner);
    if (state.layer === null)
        throw new TypeError("asset override UI is not bound");
    return readRigAnimationOverrideSnapshot(state.layer);
}
/** AX-APP-056 */
export function clearAssetOverrideScene(owner: AssetOverrideUi, reason: string): void {
    const state = requireAssetOverrideUi(owner);
    if (typeof reason !== "string" || reason.trim() !== reason || reason.length < 1
        || Array.from(reason).length > 128 || /[\u0000-\u001f\u007f-\u009f]/u.test(reason)) {
        throw new RangeError("asset override clear reason is invalid");
    }
    state.publisher?.(null);
    state.operation += 1;
    if (state.layer !== null)
        destroyRigAnimationOverrideLayer(state.layer);
    if (state.binding !== null)
        destroySceneSkeletonBinding(state.binding);
    if (state.profile !== null)
        destroyRigProfile(state.profile);
    state.layer = null;
    state.binding = null;
    state.profile = null;
    state.clipDurations = new Float32Array(0);
    state.clipNames = Object.freeze([]);
    state.rigSummary = "";
    state.elements.joint.replaceChildren();
    state.elements.maskJoint.replaceChildren();
    state.elements.profileJoint.replaceChildren();
    state.elements.clip.replaceChildren();
    state.elements.events.replaceChildren();
    syncAssetOverrideUi(state);
    state.elements.status.textContent = reason;
}
/** AX-APP-057 */
export function setAssetOverridePublisher(owner: AssetOverrideUi, publisher: ((snapshot: RigAnimationOverrideSnapshot | null) => void) | null): void {
    const state = requireAssetOverrideUi(owner);
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("asset override publisher is invalid");
    if (publisher !== null)
        publisher(state.layer === null ? null : readRigAnimationOverrideSnapshot(state.layer));
    state.publisher = publisher;
}
/** AX-APP-420 */
export function setAssetRigProfilePublisher(owner: AssetOverrideUi, publisher: ((bytes: Uint8Array, name: string) => Promise<void>) | null): void {
    const state = requireAssetOverrideUi(owner);
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("rig profile publisher is invalid");
    state.profilePublisher = publisher;
}
/** AX-APP-055 */
export function destroyAssetOverrideUi(owner: AssetOverrideUi): void {
    const state = overrideUiStates.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("asset override UI is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.operation += 1;
    for (const remove of state.listeners)
        remove();
    state.listeners.length = 0;
    if (state.layer !== null)
        destroyRigAnimationOverrideLayer(state.layer);
    if (state.binding !== null)
        destroySceneSkeletonBinding(state.binding);
    if (state.profile !== null)
        destroyRigProfile(state.profile);
    state.layer = null;
    state.binding = null;
    state.profile = null;
    state.publisher = null;
    state.profilePublisher = null;
    state.clipDurations = new Float32Array(0);
    state.clipNames = Object.freeze([]);
    state.rigSummary = "";
    state.elements.joint.replaceChildren();
    state.elements.maskJoint.replaceChildren();
    state.elements.profileJoint.replaceChildren();
    state.elements.clip.replaceChildren();
    state.elements.events.replaceChildren();
    state.elements.status.textContent = "Rig override editor closed.";
}
