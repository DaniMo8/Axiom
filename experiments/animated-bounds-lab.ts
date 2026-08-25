/* Non-production Milestone 10 approval lab. */
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { createJointInfluenceBounds, updateJointInfluenceBound } from "../src/animation/bounds.ts";
import { createAnimationPlayer, createJointPalette, sampleAnimationPlayer, updateJointPalette } from "../src/animation/player.ts";
import { parseGlb, parseGltfScene } from "../src/assets/glb-scene.ts";
import { createSceneGraph, updateSceneWorldTransforms } from "../src/scene/scene-graph.ts";
const bytes
= await readFile("human-rigged.glb"), source = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), container = parseGlb(source),
scene = parseGltfScene(container.document, container.binary), graph = createSceneGraph(scene), player = createAnimationPlayer(scene, graph, 0);
const nodeIndex = scene.nodes.findIndex((node) => node.skin >= 0), node = scene.nodes[nodeIndex]!;
assert.ok(nodeIndex >= 0 && node.mesh >= 0);
const skin = scene.skins[node
    .skin]!, primitive = scene.meshes[node.mesh]!.primitives[0]!, palette = createJointPalette(skin, graph, nodeIndex), center = new Float32Array(3);
const preprocessStart = performance.now(), bounds = createJointInfluenceBounds(primitive, skin), preprocessMilliseconds = performance.now() - preprocessStart;
const sampleCount = Math.ceil(player.duration * 120) + 1, ratios = new Float64Array(sampleCount),
random = (() => { let state = 0xA710B00D; return (): number => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296); })();
let containmentFailures = 0, falsePlaneRejections = 0, maximumOverflow = 0, boundMilliseconds = 0, bruteMilliseconds = 0;
for (let sample = 0; sample < sampleCount; sample += 1) {
    const time = sample === sampleCount - 1 ? player.duration : sample / 120;
    sampleAnimationPlayer(player, time + (sample === sampleCount - 1 ? player.duration * 1000000 : 0));
    updateSceneWorldTransforms(graph);
    updateJointPalette(palette);
    let start = performance.now();
    const radius = updateJointInfluenceBound(center, bounds, palette.matrices);
    boundMilliseconds += performance.now() - start;
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity, maxDistance = 0;
    start = performance.now();
    for (let vertex = 0; vertex < primitive.vertices.length / 8; vertex += 1) {
        const vo = vertex * 8, x = primitive.vertices[vo]!, y = primitive.vertices[vo + 1]!, z = primitive.vertices[vo + 2]!, io = vertex * 4;
        let sx = 0, sy = 0, sz = 0;
        for (let influence = 0; influence < 4; influence += 1) {
            const weight = primitive.skinAttributes!.weights[io + influence]!;
            if (weight === 0)
                continue;
            const joint = primitive.skinAttributes!.joints[io + influence]!, mo = joint * 16, m = palette.matrices;
            sx += weight * (m[mo]! * x + m[mo + 4]! * y + m[mo + 8]! * z + m[mo + 12]!);
            sy += weight * (m[mo + 1]! * x + m[mo + 5]! * y + m[mo + 9]! * z + m[mo + 13]!);
            sz += weight * (m[mo + 2]! * x + m[mo + 6]! * y + m[mo + 10]! * z + m[mo + 14]!);
        }
        minX = Math.min(minX, sx);
        minY = Math.min(minY, sy);
        minZ = Math.min(minZ, sz);
        maxX = Math.max(maxX, sx);
        maxY = Math.max(maxY, sy);
        maxZ = Math.max(maxZ, sz);
        maxDistance = Math.max(maxDistance, Math.hypot(sx - center[0]!, sy - center[1]!, sz - center[2]!));
    }
    bruteMilliseconds += performance.now() - start;
    const overflow = maxDistance - radius;
    maximumOverflow = Math.max(maximumOverflow, overflow);
    if (overflow > 1e-5 * Math.max(1, radius))
        containmentFailures += 1;
    const exactRadius = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) * .5;
    ratios[sample] = exactRadius > 1e-12 ? (radius / exactRadius) ** 3 : 1;
    const exactCenter = [(minX + maxX) * .5, (minY + maxY) * .5, (minZ + maxZ) * .5], half = [(maxX - minX) * .5, (maxY - minY) * .5, (maxZ - minZ) * .5];
    for (let plane = 0; plane < 32; plane += 1) {
        let nx = random() * 2 - 1, ny = random() * 2 - 1, nz = random() * 2 - 1;
        const length = Math.hypot(nx, ny, nz);
        nx /= length;
        ny /= length;
        nz /= length;
        const d = (random() * 2 - 1) * radius * 2, boundSupport = nx * center[0]! + ny * center[1]! + nz * center[2]! + d
            + radius, exactSupport = nx * exactCenter[0]! + ny * exactCenter[1]! + nz * exactCenter[2]! + d
            + Math.abs(nx) * half[0]! + Math.abs(ny) * half[1]! + Math.abs(nz) * half[2]!;
        if (exactSupport >= 0 && boundSupport < 0)
            falsePlaneRejections += 1;
    }
}
ratios.sort();
const percentile = (fraction: number): number => ratios[Math.floor((ratios.length - 1) * fraction)]!;
const result = { asset: "human-rigged.glb", vertices: primitive.vertices.length / 8, joints: skin.joints.length, samples: sampleCount,
    containmentFailures, falsePlaneRejections, maximumOverflow, preprocessMilliseconds, storageBytes: bounds.centers.byteLength + bounds.radii.byteLength
        + bounds.used.byteLength, boundMillisecondsPerPose: boundMilliseconds / sampleCount, bruteMillisecondsPerPose: bruteMilliseconds / sampleCount,
    speedup: bruteMilliseconds / boundMilliseconds, volumeRatio: { median: percentile(.5), p95: percentile(.95), maximum: percentile(1) } };
assert.equal(containmentFailures, 0);
assert.equal(falsePlaneRejections, 0);
await writeFile("Research/MILESTONE10_ANIMATED_BOUNDS_RESULTS.json", `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify(result, null, 2));
