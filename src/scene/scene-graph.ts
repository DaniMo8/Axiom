import type { DecodedGltfScene, LoadedGltfScene, SceneMaterial } from "../assets/glb-scene.ts";
export interface SceneGraph {
    readonly nodeCount: number;
    readonly parents: Int32Array;
    readonly order: Uint32Array;
    readonly localMatrices: Float32Array;
    readonly worldMatrices: Float32Array;
}
/** AX-SCN-001 */
export function createSceneGraph(scene: LoadedGltfScene): SceneGraph {
    const nodeCount = scene.nodes.length;
    if (nodeCount < 1 || nodeCount > 65535)
        throw new RangeError("scene graph node count is invalid");
    const parents = new Int32Array(nodeCount),
    localMatrices = new Float32Array(nodeCount * 16), worldMatrices = new Float32Array(nodeCount * 16), order = new Uint32Array(nodeCount);
    const children: number[][] = Array.from({ length: nodeCount }, () => []);
    const roots: number[] = [];
    for (let node = 0; node < nodeCount; node += 1) {
        const source = scene.nodes[node]!;
        if (!Number.isInteger(source.parent) || source.parent < -1 || source.parent >= nodeCount || source.parent === node || source.localMatrix.length < 16)
            throw new RangeError("scene node is invalid");
        parents[node] = source.parent;
        localMatrices.set(source.localMatrix.subarray(0, 16), node * 16);
        if (source.parent < 0)
            roots.push(node);
        else
            children[source.parent]!.push(node);
    }
    let count = 0;
    const stack = roots.slice().reverse();
    while (stack.length > 0) {
        const node = stack.pop()!;
        order[count++] = node;
        const nodeChildren = children[node]!;
        for (let i = nodeChildren.length - 1; i >= 0; i -= 1)
            stack.push(nodeChildren[i]!);
    }
    if (count !== nodeCount)
        throw new Error("scene graph hierarchy is cyclic");
    return { nodeCount, parents, order, localMatrices, worldMatrices };
}
function multiplyAt(output: Float32Array, outputOffset: number, left: Float32Array, leftOffset: number, right: Float32Array, rightOffset: number): void {
    const a00 = left[leftOffset]!, a01
    = left[leftOffset + 1]!, a02 = left[leftOffset + 2]!, a03 = left[leftOffset + 3]!, a10 = left[leftOffset + 4]!, a11 = left[leftOffset + 5]!, a12
    = left[leftOffset + 6]!, a13 = left[leftOffset + 7]!, a20 = left[leftOffset + 8]!, a21 = left[leftOffset + 9]!, a22 = left[leftOffset + 10]!, a23
    = left[leftOffset + 11]!, a30 = left[leftOffset + 12]!, a31 = left[leftOffset + 13]!, a32 = left[leftOffset + 14]!, a33 = left[leftOffset + 15]!;
    for (let column = 0; column < 4; column += 1) {
        const i = rightOffset + column * 4, b0 = right[i]!, b1 = right[i + 1]!, b2 = right[i + 2]!, b3 = right[i + 3]!, o = outputOffset + column * 4;
        output[o] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        output[o + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        output[o + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        output[o + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    }
}
/** AX-SCN-002 */
export function updateSceneWorldTransforms(graph: SceneGraph): SceneGraph {
    if (graph.nodeCount < 1 || graph.parents.length !== graph.nodeCount || graph
        .order.length !== graph.nodeCount || graph.localMatrices.length !== graph.nodeCount * 16 || graph.worldMatrices.length !== graph.nodeCount * 16)
        throw new RangeError("scene graph storage is invalid");
    for (let orderIndex = 0; orderIndex < graph.nodeCount; orderIndex += 1) {
        const node = graph.order[orderIndex]!, offset = node * 16, parent = graph.parents[node]!;
        if (parent < 0)
            for (let component = 0; component < 16; component += 1)
                graph.worldMatrices[offset + component] = graph.localMatrices[offset + component]!;
        else
            multiplyAt(graph.worldMatrices, offset, graph.worldMatrices, parent * 16, graph.localMatrices, offset);
    }
    return graph;
}
/** AX-SCN-003 */
export function createReferenceGridScene(halfExtent = 20, spacing = 1): DecodedGltfScene {
    if (!Number.isFinite(halfExtent) || !Number.isFinite(spacing) || halfExtent < 1 || halfExtent > 1000
        || spacing < .05 || spacing > halfExtent || !Number.isInteger(halfExtent / spacing) || halfExtent / spacing > 100)
        throw new RangeError("reference grid dimensions are invalid");
    const divisions = halfExtent / spacing, minorLineCount = divisions * 4;
    const minorVertices = new Float32Array(minorLineCount * 4 * 8), minorIndices = new Uint16Array(minorLineCount * 6);
    let line = 0;
    for (let step = -divisions; step <= divisions; step += 1) {
        if (step === 0)
            continue;
        const coordinate = step * spacing, width = step % 5 === 0 ? .018 : .008;
        for (const axis of [0, 1] as const) {
            const vertex = line * 4, offset = vertex * 8;
            const corners = axis === 0
                ? [[-halfExtent, -.002, coordinate - width], [halfExtent, -.002, coordinate - width],
                    [halfExtent, -.002, coordinate + width], [-halfExtent, -.002, coordinate + width]]
                : [[coordinate - width, -.002, -halfExtent], [coordinate + width, -.002, -halfExtent],
                    [coordinate + width, -.002, halfExtent], [coordinate - width, -.002, halfExtent]];
            for (let corner = 0; corner < 4; corner += 1) {
                const target = offset + corner * 8;
                minorVertices.set(corners[corner]!, target);
                minorVertices.set([0, 1, 0, 0, 0], target + 3);
            }
            minorIndices.set([vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3], line * 6);
            line += 1;
        }
    }
    const axisVertices = new Float32Array(8 * 8), axisIndices = new Uint16Array(12), axisWidth = .035;
    const axisCorners = [[[-halfExtent, 0, -axisWidth], [halfExtent, 0, -axisWidth], [halfExtent, 0, axisWidth], [-halfExtent, 0, axisWidth]],
        [[-axisWidth, 0, -halfExtent], [axisWidth, 0, -halfExtent], [axisWidth, 0, halfExtent], [-axisWidth, 0, halfExtent]]] as const;
    for (let axis = 0; axis < 2; axis += 1) {
        for (let corner = 0; corner < 4; corner += 1) {
            const target = (axis * 4 + corner) * 8;
            axisVertices.set(axisCorners[axis]![corner]!, target);
            axisVertices.set([0, 1, 0, 0, 0], target + 3);
        }
        const vertex = axis * 4;
        axisIndices.set([vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3], axis * 6);
    }
    const material = (red: number, green: number, blue: number): SceneMaterial => Object.freeze({
        baseColorFactor: new Float32Array([red, green, blue, 1]), metallicFactor: 0, roughnessFactor: 1,
        baseColorImage: -1, metallicRoughnessImage: -1, normalImage: -1, baseColorSampler: -1,
        metallicRoughnessSampler: -1, normalSampler: -1, occlusionImage: -1, occlusionSampler: -1,
        emissiveImage: -1, emissiveSampler: -1, normalScale: 1, occlusionStrength: 1,
        emissiveFactor: new Float32Array([0, 0, 0]), alphaMode: "OPAQUE", alphaCutoff: .5, doubleSided: true
    });
    const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    return Object.freeze({ meshes: Object.freeze([Object.freeze({ primitives: Object.freeze([
                    Object.freeze({ vertices: minorVertices, indices: minorIndices, material: 0, boundingCenter: new Float32Array(3),
                        boundingRadius: Math.SQRT2 * halfExtent }),
                    Object.freeze({ vertices: axisVertices.subarray(0, 32), indices: axisIndices.subarray(0, 6), material: 1,
                        boundingCenter: new Float32Array(3), boundingRadius: halfExtent }),
                    Object.freeze({ vertices: axisVertices.subarray(32), indices: new Uint16Array([0, 1, 2, 0, 2, 3]), material: 2,
                        boundingCenter: new Float32Array(3), boundingRadius: halfExtent })
                ]) })]),
        nodes: Object.freeze([Object.freeze({ parent: -1, mesh: 0, skin: -1, localMatrix: identity,
                translation: new Float32Array(3), rotation: new Float32Array([0, 0, 0, 1]), scale: new Float32Array([1, 1, 1]) })]),
        roots: new Uint32Array([0]), materials: Object.freeze([material(.16, .22, .27), material(.75, .16, .12), material(.12, .38, .8)]),
        images: Object.freeze([]), samplers: Object.freeze([]), primitiveCount: 3, skins: Object.freeze([]), animations: Object.freeze([]),
        decodedImages: Object.freeze([]) });
}
