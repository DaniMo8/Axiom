import { parseGlb, type JsonObject } from "../src/assets/glb-scene.ts";
import type { HumanoidSkeleton, RigWeights, ToolAnimation } from "./rigging-core.ts";
const MAX_BYTES = 268435456;
function obj(value: unknown, label: string): JsonObject {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new TypeError(`${label} must be an object`);
    return value as JsonObject;
}
function arr(value: unknown, label: string): unknown[] {
    if (!Array.isArray(value))
        throw new TypeError(`${label} must be an array`);
    return value;
}
function pad4(n: number): number { return (n + 3) & ~3; }
/** AX-TOOL-GLB-001 */
export function writeRiggedGlb(source: ArrayBuffer, skeleton: HumanoidSkeleton, rig: RigWeights, animation: ToolAnimation): ArrayBuffer {
    if (!(source instanceof ArrayBuffer) || skeleton.names.length !== 19 || rig.joints.length !== rig.weights.length || rig.joints.length % 4 !== 0)
        throw new RangeError("rigged GLB input is invalid");
    const parsed = parseGlb(source), document = structuredClone(parsed.document), meshes = arr(document["meshes"], "meshes");
    if (meshes.length !== 1)
        throw new Error("rigging requires exactly one mesh");
    const primitives = arr(obj(meshes[0], "mesh")["primitives"], "primitives");
    if (primitives.length !== 1)
        throw new Error("rigging requires exactly one primitive");
    const primitive = obj(primitives[0], "primitive"), attributes = obj(primitive["attributes"],
    "attributes"), accessors = arr(document["accessors"], "accessors"), position = obj(accessors[Number(attributes["POSITION"])], "POSITION accessor");
    const vertexCount = position["count"];
    if (!Number.isInteger(vertexCount) || vertexCount !== rig.joints.length / 4)
        throw new RangeError("rig weights do not match POSITION count");
    const nodes = arr(document["nodes"], "nodes"), meshNode = nodes.findIndex(n => obj(n, "node")["mesh"] === 0);
    if (meshNode < 0)
        throw new Error("mesh node is missing");
    const bufferViews = document["bufferViews"]
        === undefined ? [] : arr(document["bufferViews"], "bufferViews"), binaryParts: Uint8Array[] = [new Uint8Array(parsed.binary)];
    let offset = parsed.binary.byteLength;
    const append = (data: ArrayBufferView, target?: number): number => {
        const aligned = pad4(offset), padding = aligned - offset;
        if (padding > 0)
            binaryParts.push(new Uint8Array(padding));
        const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        binaryParts.push(bytes.slice());
        const index = bufferViews.length;
        bufferViews.push({ buffer: 0, byteOffset: aligned, byteLength: bytes.byteLength, ...(target === undefined ? {} : { target }) });
        offset = aligned + bytes.byteLength;
        return index;
    };
    const addAccessor = (view: number, componentType: number, count: number, type: string, extra: JsonObject = {
    }): number => { const i = accessors.length; accessors.push({ bufferView: view, byteOffset: 0, componentType, count, type, ...extra }); return i; };
    const jointsAccessor = addAccessor(append(rig.joints,
    34962), 5123, vertexCount as number, "VEC4"), weightsAccessor = addAccessor(append(rig.weights, 34962), 5126, vertexCount as number, "VEC4");
    attributes["JOINTS_0"] = jointsAccessor;
    attributes["WEIGHTS_0"] = weightsAccessor;
    const ibmAccessor = addAccessor(append(skeleton.inverseBindMatrices), 5126, 19, "MAT4");
    const jointBase = nodes.length;
    for (let i = 0; i < 19; i += 1) {
        const children: number[] = [];
        for (let c = i + 1; c < 19; c += 1)
            if (skeleton.parents[c] === i)
                children.push(jointBase + c);
        const o = i * 3;
        nodes.push({ name: skeleton.names[i], translation: [skeleton
                    .localTranslations[o], skeleton.localTranslations[o + 1], skeleton.localTranslations[o + 2]], ...(children.length ? { children } : {}) });
    }
    const skins = document["skins"] === undefined ? [] : arr(document["skins"], "skins");
    if (skins.length !== 0)
        throw new Error("source already contains skins");
    skins.push({ name: "AxiomHumanoid", inverseBindMatrices: ibmAccessor, skeleton: jointBase, joints: Array.from({ length: 19 }, (_, i) => jointBase + i) });
    obj(nodes[meshNode], "mesh node")["skin"] = 0;
    const scenes = arr(document["scenes"], "scenes"), sceneIndex = typeof document["scene"]
        === "number" ? document["scene"] : 0, scene = obj(scenes[sceneIndex as number], "scene"), sceneNodes = arr(scene["nodes"], "scene nodes");
    sceneNodes.push(jointBase);
    const timeAccessor = addAccessor(append(animation.times), 5126, animation.times.length, "SCALAR",
    { min: [animation.times[0]], max: [animation.times[animation.times.length - 1]] }), samplers: JsonObject[] = [], channels: JsonObject[] = [];
    for (const track of animation.tracks) {
        if (track.joint < 0 || track.joint >= 19)
            throw new RangeError("animation joint is invalid");
        const components = track.path === "rotation" ? 4 : 3;
        if (track.values.length !== animation.times.length * components)
            throw new RangeError("animation output count is invalid");
        const output = addAccessor(append(track.values), 5126, animation.times.length, components === 4 ? "VEC4" : "VEC3");
        const sampler = samplers.length;
        samplers.push({ input: timeAccessor, output, interpolation: "LINEAR" });
        channels.push({ sampler, target: { node: jointBase + track.joint, path: track.path } });
    }
    const animations = document["animations"] === undefined ? [] : arr(document["animations"], "animations");
    if (animations.length !== 0)
        throw new Error("source already contains animations");
    animations.push({ name: animation.name, samplers, channels });
    document["bufferViews"] = bufferViews;
    document["accessors"] = accessors;
    document["skins"] = skins;
    document["animations"] = animations;
    obj(arr(document["buffers"], "buffers")[0], "buffer")["byteLength"] = offset;
    const jsonRaw = new TextEncoder()
        .encode(JSON.stringify(document)), jsonLength = pad4(jsonRaw.length), binLength = pad4(offset), total = 12 + 8 + jsonLength + 8 + binLength;
    if (total > MAX_BYTES)
        throw new RangeError("rigged GLB exceeds 256 MiB");
    const output = new ArrayBuffer(total), view = new DataView(output), bytes = new Uint8Array(output);
    view.setUint32(0, 0x46546c67, true);
    view.setUint32(4, 2, true);
    view.setUint32(8, total, true);
    view.setUint32(12, jsonLength, true);
    view.setUint32(16, 0x4e4f534a, true);
    bytes.fill(0x20, 20, 20 + jsonLength);
    bytes.set(jsonRaw, 20);
    const binHeader = 20 + jsonLength;
    view.setUint32(binHeader, binLength, true);
    view.setUint32(binHeader + 4, 0x004e4942, true);
    let write = binHeader + 8;
    for (const part of binaryParts) {
        bytes.set(part, write);
        write += part.length;
    }
    return output;
}
