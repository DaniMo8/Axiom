import { readFile, writeFile } from "node:fs/promises";
import { createAnimationPlayer, createJointPalette, sampleAnimationPlayer, updateJointPalette } from "../src/animation/player.ts";
import { parseGlb, parseGltfScene } from "../src/assets/glb-scene.ts";
import { createSkinAwarePrimitiveLod } from "./frozen/m14/skin-lod.ts";
import { measureSkinnedSurfaceLodError } from "./frozen/m14/surface-lod-error.ts";
import { createSceneGraph, updateSceneWorldTransforms } from "../src/scene/scene-graph.ts";
const bytes = await readFile("human-rigged.glb"), container = parseGlb(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes
    .byteLength)), scene = parseGltfScene(container.document, container.binary), meshNode = scene.nodes.findIndex(node => node.mesh >= 0 && node.skin >= 0);
if (meshNode < 0)
    throw new Error("reference asset has no skinned mesh node");
const node = scene.nodes[meshNode]!, source = scene.meshes[node.mesh]!.primitives[0]!;
const simplifyStart = performance.now(), candidate = createSkinAwarePrimitiveLod(source, .8, 1, .98, .08, .01, .15), simplifyMs = performance.now()
    - simplifyStart,
    graph = createSceneGraph(scene), player = createAnimationPlayer(scene, graph, 0), palette = createJointPalette(scene.skins[node.skin]!,
    graph, meshNode), poseTimes = [0, player.duration * .25, player.duration * .5, player.duration * .75], poses = [] as Array<Record<string, number>>;
console.log(JSON.stringify({ stage: "simplified", simplifyMs, sourceTriangles: source.indices.length / 3, candidateTriangles: candidate.indices.length / 3 }));
sampleAnimationPlayer(player, 0);
updateSceneWorldTransforms(graph);
updateJointPalette(palette);
const selfCandidate
= { ...source, sourceVertexCount: source.vertices.length / 8, sourceTriangleCount: source.indices.length / 3, removedDegenerateCount:
0, maximumPositionError: 0, passCount: 0, maximumCollapseDistance: 0 }, selfOutput = new Float64Array(6), selfStart = performance.now();
measureSkinnedSurfaceLodError(source, selfCandidate, palette.matrices, 0, selfOutput);
const selfBaseline = { validationMs: performance.now() - selfStart, positionUpperBound: selfOutput[0]!, normalRadians:
selfOutput[1]!, invalidTriangles: selfOutput[2]!, sourceToSelf: selfOutput[3]!, selfToSource: selfOutput[4]!, samplingCell: selfOutput[5]! };
console.log(JSON.stringify({ stage: "self-baseline", ...selfBaseline }));
for (const time of poseTimes) {
    sampleAnimationPlayer(player, time);
    updateSceneWorldTransforms(graph);
    updateJointPalette(palette);
    const output = new Float64Array(6), start = performance.now();
    measureSkinnedSurfaceLodError(source, candidate, palette.matrices, 0, output);
    poses.push({ time, validationMs: performance.now() - start, positionUpperBound:
    output[0]!, normalRadians: output[1]!, invalidTriangles: output[2]!, sourceToLod: output[3]!, lodToSource: output[4]!, samplingCell: output[5]! });
    console.log(JSON.stringify({ stage: "pose", ...poses.at(-1) }));
}
const result = { sourceVertices: source.vertices.length / 8, candidateVertices: candidate.vertices.length / 8, sourceTriangles: source.indices.length / 3,
    candidateTriangles: candidate.indices.length / 3, reduction: 1 - candidate.indices.length / source.indices.length, simplifyMs, selfBaseline, poses };
await writeFile("Research/MILESTONE14_SKIN_LOD_RESULTS.json", JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result));
