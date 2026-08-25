import type { GltfNodeData, JsonObject, SceneNode } from "./gltf-types.ts";
function nodeObject(value: unknown, label: string): JsonObject {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new TypeError(`${label} must be an object`);
    return value as JsonObject;
}
function nodeArray(value: unknown, label: string): unknown[] {
    if (!Array.isArray(value))
        throw new TypeError(`${label} must be an array`);
    return value;
}
function nodeIndex(value: unknown, length: number, label: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= length)
        throw new RangeError(`${label} is out of range`);
    return value;
}
function localMatrix(node: JsonObject): Float32Array {
    if (node["matrix"] !== undefined) {
        if (node["translation"] !== undefined || node["rotation"] !== undefined || node["scale"] !== undefined)
            throw new Error("node matrix and TRS are mutually exclusive");
        const values = nodeArray(node["matrix"], "node matrix");
        if (values.length !== 16 || values.some(value => typeof value !== "number" || !Number.isFinite(value)))
            throw new RangeError("node matrix must contain 16 finite values");
        return new Float32Array(values as number[]);
    }
    const translation = node["translation"] === undefined ? [0, 0, 0] : nodeArray(node["translation"], "translation");
    const rotation = node["rotation"] === undefined ? [0, 0, 0, 1] : nodeArray(node["rotation"], "rotation");
    const scale = node["scale"] === undefined ? [1, 1, 1] : nodeArray(node["scale"], "scale");
    if (translation.length !== 3 || rotation.length !== 4 || scale.length !== 3
        || [...translation, ...rotation, ...scale].some(value => typeof value !== "number" || !Number.isFinite(value)))
        throw new RangeError("node TRS is invalid");
    const [x, y, z, w] = rotation as number[];
    if (Math.abs(Math.hypot(x!, y!, z!, w!) - 1) > 1e-4)
        throw new RangeError("node quaternion must be normalized");
    const [sx, sy, sz] = scale as number[], [tx, ty, tz] = translation as number[];
    return new Float32Array([
        (1 - 2 * (y! * y! + z! * z!)) * sx!, (2 * (x! * y! + z! * w!)) * sx!, (2 * (x! * z! - y! * w!)) * sx!, 0,
        (2 * (x! * y! - z! * w!)) * sy!, (1 - 2 * (x! * x! + z! * z!)) * sy!, (2 * (y! * z! + x! * w!)) * sy!, 0,
        (2 * (x! * z! + y! * w!)) * sz!, (2 * (y! * z! - x! * w!)) * sz!, (1 - 2 * (x! * x! + y! * y!)) * sz!, 0,
        tx!, ty!, tz!, 1,
    ]);
}
function nodeComponents(node: JsonObject): {
    translation: Float32Array;
    rotation: Float32Array;
    scale: Float32Array;
} {
    if (node["matrix"] !== undefined)
        return { translation: new Float32Array(3), rotation: new Float32Array([0, 0, 0, 1]), scale: new Float32Array([1, 1, 1]) };
    const translation = node["translation"] === undefined ? [0, 0, 0] : nodeArray(node["translation"], "translation");
    const rotation = node["rotation"] === undefined ? [0, 0, 0, 1] : nodeArray(node["rotation"], "rotation");
    const scale = node["scale"] === undefined ? [1, 1, 1] : nodeArray(node["scale"], "scale");
    return { translation: new Float32Array(translation as number[]), rotation: new Float32Array(rotation as number[]),
        scale: new Float32Array(scale as number[]) };
}
/** AX-AST-018 */
export function parseGltfNodeData(document: JsonObject, meshCount: number, skinCount: number): GltfNodeData {
    if (!Number.isInteger(meshCount) || meshCount < 1 || meshCount > 65535
        || !Number.isInteger(skinCount) || skinCount < 0 || skinCount > 256)
        throw new RangeError("node reference counts are invalid");
    const source = nodeArray(document["nodes"], "nodes");
    if (source.length < 1 || source.length > 65535)
        throw new RangeError("node count is invalid");
    const parents = new Int32Array(source.length);
    parents.fill(-1);
    for (let parent = 0; parent < source.length; parent += 1) {
        const children = nodeObject(source[parent], "node")["children"];
        if (children === undefined)
            continue;
        for (const childValue of nodeArray(children, "node children")) {
            const child = nodeIndex(childValue, source.length, "child node");
            if (child === parent || parents[child] !== -1)
                throw new Error("node hierarchy is cyclic or has multiple parents");
            parents[child] = parent;
        }
    }
    const visit = new Uint8Array(source.length);
    function checkCycle(nodeNumber: number): void {
        if (visit[nodeNumber] === 1)
            throw new Error("node hierarchy contains a cycle");
        if (visit[nodeNumber] === 2)
            return;
        visit[nodeNumber] = 1;
        const parent = parents[nodeNumber]!;
        if (parent >= 0)
            checkCycle(parent);
        visit[nodeNumber] = 2;
    }
    for (let i = 0; i < source.length; i += 1)
        checkCycle(i);
    const nodes: SceneNode[] = source.map((entry, i) => {
        const node = nodeObject(entry, "node");
        let morphWeights: Float32Array | undefined;
        if (node["weights"] !== undefined) {
            const weights = nodeArray(node["weights"], "node morph weights");
            if (weights.length < 1 || weights.length > 256)
                throw new RangeError("node morph weight count is invalid");
            morphWeights = new Float32Array(weights.map(value => {
                if (typeof value !== "number" || !Number.isFinite(value))
                    throw new RangeError("node morph weight is invalid");
                return value;
            }));
        }
        const components = nodeComponents(node);
        return { parent: parents[i]!, mesh: node["mesh"] === undefined ? -1 : nodeIndex(node["mesh"], meshCount, "node mesh"),
            skin: node["skin"] === undefined ? -1 : nodeIndex(node["skin"], skinCount, "node skin"),
            localMatrix: localMatrix(node), ...components,
            ...(morphWeights === undefined ? {} : { morphWeights }) };
    });
    for (const node of nodes)
        if (node.skin >= 0 && node.mesh < 0)
            throw new Error("skinned node must reference a mesh");
    const scenes = nodeArray(document["scenes"], "scenes");
    const selected = document["scene"] === undefined ? 0 : nodeIndex(document["scene"], scenes.length, "default scene");
    const rootValues = nodeArray(nodeObject(scenes[nodeIndex(selected, scenes.length, "scene")], "scene")["nodes"], "scene nodes");
    const roots = new Uint32Array(rootValues.length);
    for (let i = 0; i < roots.length; i += 1) {
        const root = nodeIndex(rootValues[i], nodes.length, "scene root");
        if (parents[root] !== -1)
            throw new Error("scene root has a parent");
        roots[i] = root;
    }
    return { nodes, roots };
}
