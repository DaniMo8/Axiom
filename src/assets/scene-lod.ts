import type { DecodedGltfScene, SceneMesh } from "./glb-scene.ts";
import { createEdgeCollapsePrimitiveLod } from "../geometry/primitive-lod.ts";
/** AX-AST-008 */
export function createEdgeCollapsedSceneLod(scene: DecodedGltfScene, targetTriangleRatio: number, maximumPasses:
number, minimumNormalDot: number, maximumUvDistance: number, maximumRelativeEdgeLength: number, minimumReductionRatio: number): DecodedGltfScene {
    if (!Number.isFinite(minimumReductionRatio) || minimumReductionRatio < 0 || minimumReductionRatio > .95)
        throw new RangeError("minimum edge-collapse reduction ratio is invalid");
    let primitiveCount = 0;
    const meshes: SceneMesh[] = scene.meshes.map(mesh => ({ primitives: mesh.primitives.map(primitive => {
            primitiveCount += 1;
            if (primitive.skinAttributes !== undefined)
                return primitive;
            const candidate = createEdgeCollapsePrimitiveLod(primitive,
            targetTriangleRatio, maximumPasses, minimumNormalDot, maximumUvDistance, maximumRelativeEdgeLength);
            return candidate.indices.length <= primitive.indices.length * (1 - minimumReductionRatio) ? candidate : primitive;
        }) }));
    return { meshes, nodes: scene.nodes, roots: scene.roots, materials: scene.materials, images: scene.images, ...(scene.samplers === undefined ?
            {} : { samplers: scene.samplers }), decodedImages: scene.decodedImages, primitiveCount, skins: scene.skins, animations: scene.animations };
}
