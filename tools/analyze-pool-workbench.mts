import { readFile, writeFile } from "node:fs/promises";
import { parseGlb, parseGltfScene } from "../src/assets/glb-scene.ts";
import { assessPoolBudget } from "../src/integration/blender-pool-workbench.ts";
const path = "assets/workbench/axiom_pool_workbench.glb", bytes = await readFile(path), source
= bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), container = parseGlb(source), scene = parseGltfScene(container.document,
container.binary), primitives = scene.meshes.flatMap(mesh => mesh.primitives), triangles = primitives.reduce((total, primitive) => total + primitive
    .indices.length / 3, 0), geometryBytes = primitives.reduce((total, primitive) => total + primitive.vertices.byteLength + primitive.indices.byteLength
    + (primitive.skinAttributes?.joints.byteLength
        ?? 0) + (primitive.skinAttributes?.weights.byteLength ?? 0), 0), animationKeys = scene.animations.flatMap(animation => animation.samplers)
    .reduce((total,
    sampler) => total + sampler.times.length, 0), skinJoints = scene.skins.reduce((total, skin) => total + skin.joints.length, 0), textureBytes = scene
    .images.length * 1024 * 1024 * 4, measured = Object.freeze({ decodedCpuBytes: source.byteLength, estimatedGpuBytes: geometryBytes + textureBytes,
    drawCalls: primitives.length, vertexCount: primitives.reduce((total, primitive) => total + primitive.vertices.length / 8, 0),
    triangleCount: triangles, texturePixels: scene.images.length * 1024 * 1024, animationKeyframes: animationKeys,
    skinJointCount: skinJoints }), input = Object.freeze({ triangles, textureBytes: measured.estimatedGpuBytes,
    drawCalls: measured.drawCalls, skinJoints, animationKeys, waterPasses: 2 });
const report = Object.freeze({ schema: "axiom.pool-acceptance/1", generated: "2026-08-21", source: path,
    sourceBytes: bytes.byteLength, nodes: scene.nodes.length, meshes: scene.meshes.length, skins: scene.skins.length,
    animations: scene.animations.length, images: scene.images.length, measured,
    profiles: Object.freeze([assessPoolBudget("safe", input), assessPoolBudget("balanced", input),
        assessPoolBudget("showcase", input)]), caveat: "Asset memory and submission counts are measured from decoded Axiom owners; "
        + "interactive frame timing remains target-machine acceptance evidence." });
await writeFile("Documentation/POOL_WORKBENCH_ACCEPTANCE.json", `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report));
