import { parseGlb, parseGltfScene } from "../src/assets/glb-scene.ts";
import { assignHumanoidWeights, createHumanoidSkeleton, createIdleAnimation } from "./rigging-core.ts";
import { writeRiggedGlb } from "./rigging-glb.ts";
/** AX-TOOL-RIG-003 */
export function buildRiggedHumanAsset(source: ArrayBuffer): ArrayBuffer {
    const container = parseGlb(source);
    const scene = parseGltfScene(container.document, container.binary);
    const primitive = scene.meshes[0]?.primitives[0];
    if (primitive === undefined)
        throw new Error("human asset requires a mesh primitive");
    const vertexCount = primitive.vertices.length / 8;
    const positions = new Float32Array(vertexCount * 3);
    const min: [
        number,
        number,
        number
    ] = [Infinity, Infinity, Infinity];
    const max: [
        number,
        number,
        number
    ] = [-Infinity, -Infinity, -Infinity];
    for (let vertex = 0; vertex < vertexCount; vertex += 1) {
        for (let component = 0; component < 3; component += 1) {
            const value = primitive.vertices[vertex * 8 + component]!;
            positions[vertex * 3 + component] = value;
            min[component] = Math.min(min[component], value);
            max[component] = Math.max(max[component], value);
        }
    }
    const skeleton = createHumanoidSkeleton({ min, max });
    const weights = assignHumanoidWeights(positions, skeleton);
    const animation = createIdleAnimation(skeleton);
    return writeRiggedGlb(source, skeleton, weights, animation);
}
