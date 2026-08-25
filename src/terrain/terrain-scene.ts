import type { DecodedGltfScene, SceneMaterial, SceneNode, ScenePrimitive } from "../assets/glb-scene.ts";
import { readTerrainWorldSnapshot, sampleTerrainHeight, writeTerrainChunkHeights, type TerrainWorld } from "./terrain-world.ts";
import { createHeightfieldTriangleCollision, type StaticTriangleCollision } from "../physics/static-triangle-collision.ts";
import { createTerrainSurfaceMap, destroyTerrainSurfaceMap, writeTerrainSurfacePixels } from "./terrain-surface.ts";
import { bakeProceduralBiomePreview, type ProceduralBiomeGraph } from "./procedural-biome-graph.ts";
export interface TerrainChunkScene {
    readonly scene: DecodedGltfScene | null;
    readonly chunkX: number;
    readonly chunkZ: number;
    readonly sampleCount: number;
    readonly triangleCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface State {
    scene: DecodedGltfScene | null;
    chunkX: number;
    chunkZ: number;
    sampleCount: number;
    triangleCount: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<TerrainChunkScene, State>();
function terrainNeighbor(world: TerrainWorld, chunkX: number, chunkZ: number, x: number, z: number): number {
    const edge = world.resolution - 1;
    let targetX = chunkX, targetZ = chunkZ, localX = x, localZ = z;
    if (localX < 0) {
        targetX -= 1;
        localX += edge;
    }
    else if (localX > edge) {
        targetX += 1;
        localX -= edge;
    }
    if (localZ < 0) {
        targetZ -= 1;
        localZ += edge;
    }
    else if (localZ > edge) {
        targetZ += 1;
        localZ -= edge;
    }
    return sampleTerrainHeight(world, targetX, targetZ, localX, localZ);
}
/** AX-TER-009 */
export function createTerrainChunkScene(world: TerrainWorld, handle: number): TerrainChunkScene {
    const snapshot = readTerrainWorldSnapshot(world), chunk = snapshot.chunks.find(value => value.handle === handle);
    if (chunk === undefined)
        throw new RangeError("terrain scene chunk handle is stale");
    const resolution = world
        .resolution, sampleCount = resolution * resolution, triangleCount = (resolution - 1) * (resolution - 1) * 2, heights = new Int32Array(sampleCount);
    writeTerrainChunkHeights(world, handle, heights);
    const vertices
    = new Float32Array(sampleCount * 8), indices = sampleCount <= 65535 ? new Uint16Array(triangleCount * 3) : new Uint32Array(triangleCount * 3);
    let minimum = Infinity, maximum = -Infinity;
    for (let z = 0; z < resolution; z += 1)
        for (let x = 0; x < resolution; x += 1) {
            const vertex = z * resolution + x, offset = vertex * 8,
            height = heights[vertex]! / 1000, west = terrainNeighbor(world, chunk.chunkX, chunk.chunkZ, x - 1, z), east = terrainNeighbor(world,
            chunk.chunkX, chunk.chunkZ, x + 1, z), north = terrainNeighbor(world, chunk.chunkX, chunk.chunkZ, x, z - 1), south = terrainNeighbor(world,
            chunk.chunkX, chunk.chunkZ, x, z + 1), nx = west - east, ny = 2 * world.spacing, nz = north - south, length = Math.hypot(nx, ny, nz);
            vertices[offset] = Math.fround(x * world.spacing);
            vertices[offset + 1] = Math.fround(height);
            vertices[offset + 2] = Math.fround(z * world.spacing);
            vertices[offset + 3] = Math.fround(nx / length);
            vertices[offset + 4] = Math.fround(ny / length);
            vertices[offset + 5] = Math.fround(nz / length);
            vertices[offset + 6] = x / (resolution - 1);
            vertices[offset + 7] = z / (resolution - 1);
            minimum = Math.min(minimum, height);
            maximum = Math.max(maximum, height);
        }
    let at = 0;
    for (let z = 0; z < resolution - 1; z += 1)
        for (let x = 0; x < resolution - 1; x += 1) {
            const a = z * resolution + x, b = a + 1, c = a + resolution, d = c + 1;
            indices[at++] = a;
            indices[at++] = c;
            indices[at++] = b;
            indices[at++] = b;
            indices[at++] = c;
            indices[at++] = d;
        }
    const half = (resolution - 1) * world.spacing * .5, vertical = (maximum - minimum) * .5, boundingCenter = new Float32Array([half,
        (minimum + maximum) * .5, half]), primitive: ScenePrimitive = Object.freeze({ vertices, indices, material: 0, boundingCenter,
        boundingRadius: Math.hypot(half, vertical, half) }), translation
        = new Float32Array(3), rotation = new Float32Array([0, 0, 0, 1]), scale = new Float32Array([1, 1, 1]), localMatrix = new Float32Array([1,
        0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), node: SceneNode = Object.freeze({ parent: -1, mesh: 0, skin: -1, localMatrix,
        translation, rotation, scale }), surface = createTerrainSurfaceMap(world, handle, 64), surfacePixels = new Uint8Array(surface.byteLength);
    writeTerrainSurfacePixels(surface, surfacePixels);
    destroyTerrainSurfaceMap(surface);
    const material: SceneMaterial = Object.freeze({ baseColorFactor: new Float32Array([1, 1, 1, 1]), metallicFactor: 0,
        roughnessFactor: .9, baseColorImage: 0, metallicRoughnessImage: -1, normalImage: -1, baseColorSampler: 0,
        metallicRoughnessSampler: -1, normalSampler: -1, occlusionImage: -1, occlusionSampler: -1, emissiveImage: -1, emissiveSampler: -1,
        normalScale: 1, occlusionStrength: 1, emissiveFactor: new Float32Array(3), alphaMode: "OPAQUE", alphaCutoff: .5, doubleSided:
        false }), scene: DecodedGltfScene = Object.freeze({ meshes: Object.freeze([Object.freeze({ primitives: Object.freeze([primitive]) })]),
        nodes: Object.freeze([node]), roots: new Uint32Array([0]), materials: Object.freeze([material]), images: Object.freeze([
            Object.freeze({ mimeType: "image/png" as const, bytes: new Uint8Array(0) })
        ]), samplers: Object.freeze([Object.freeze({ magFilter: 9729 as const,
                minFilter: 9987 as const,
                wrapS: 33071 as const, wrapT: 33071 as const })]), primitiveCount: 1, skins: Object.freeze([]), animations: Object.freeze([]),
        decodedImages: Object.freeze([Object.freeze({ width: 64, height: 64, rgbaPixels: surfacePixels })]) }), byteLength = vertices.byteLength
        + indices.byteLength + boundingCenter.byteLength + translation.byteLength + rotation.byteLength + scale.byteLength + localMatrix.byteLength
        + material.baseColorFactor.byteLength + material.emissiveFactor.byteLength + scene.roots.byteLength + surfacePixels.byteLength;
    if (byteLength > 33554432)
        throw new RangeError("terrain scene exceeds the 32 MiB product limit");
    const state: State = { scene, chunkX: chunk.chunkX,
        chunkZ:
        chunk.chunkZ, sampleCount, triangleCount, byteLength, closed: false }, owner = Object.freeze(Object.defineProperties({}, { scene: { enumerable:
        true, get: () => state.scene }, chunkX: { enumerable: true, value: state.chunkX }, chunkZ: { enumerable: true, value: state.chunkZ },
        sampleCount: { enumerable: true, get: () => state.closed ? 0 : state.sampleCount },
        triangleCount: { enumerable: true, get: () => state.closed ? 0 : state.triangleCount },
        byteLength: { enumerable:
        true, get: () => state.closed ? 0 : state.byteLength }, closed: { enumerable: true, get: () => state.closed } })) as TerrainChunkScene;
    states.set(owner, state);
    return owner;
}
/** AX-TER-036 */
export function applyTerrainChunkBiomeMaterial(owner: TerrainChunkScene, world: TerrainWorld, handle: number, graph: ProceduralBiomeGraph): number {
    const state = states.get(owner), snapshot = readTerrainWorldSnapshot(world), chunk = snapshot.chunks.find(value => value.handle === handle);
    if (state === undefined || state.closed || state.scene === null || !Object.isFrozen(owner) || chunk === undefined
        || chunk.chunkX !== state.chunkX || chunk.chunkZ !== state.chunkZ || graph.closed)
        throw new TypeError("terrain biome material inputs are unavailable");
    const pixels = state.scene.decodedImages[0]?.rgbaPixels;
    const textureResolution = pixels instanceof Uint8Array ? Math.sqrt(pixels.length / 4) : 0;
    if (!(pixels instanceof Uint8Array) || !Number.isInteger(textureResolution) || textureResolution < 2 || textureResolution > 257)
        throw new RangeError("terrain biome material target is invalid");
    const count = textureResolution * textureResolution, heights = new Int32Array(count), slopes
    = new Uint16Array(count), edge = world.resolution - 1, local = (value: number): number => Math.round(value * edge / (textureResolution - 1));
    for (let z = 0; z < textureResolution; z += 1)
        for (let x = 0; x < textureResolution; x += 1)
            heights[z * textureResolution + x] = sampleTerrainHeight(world, chunk.chunkX, chunk.chunkZ, local(x), local(z));
    for (let z = 0; z < textureResolution; z += 1)
        for (let x = 0; x < textureResolution; x += 1) {
            const center = z * textureResolution + x, west = heights[z * textureResolution
                + Math
                    .max(0, x - 1)]!, east = heights[z * textureResolution + Math.min(textureResolution - 1, x + 1)]!, north = heights[Math
                .max(0, z - 1) * textureResolution + x]!, south = heights[Math.min(textureResolution - 1, z + 1) * textureResolution + x]!;
            slopes[center] = Math.min(16000, Math.round(Math.hypot(east - west, south - north) / (2 * world.spacing)));
        }
    return bakeProceduralBiomePreview(graph, chunk.chunkX * textureResolution, chunk.chunkZ * textureResolution, textureResolution, 1, heights, slopes, pixels);
}
/** AX-TER-010 */
export function destroyTerrainChunkScene(owner: TerrainChunkScene): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("terrain chunk scene is foreign");
    if (state.closed)
        return;
    state.scene = null;
    state.sampleCount = 0;
    state.triangleCount = 0;
    state.byteLength = 0;
    state.closed = true;
}
/** AX-TER-011 */
export function createTerrainChunkCollision(world: TerrainWorld, handle: number): StaticTriangleCollision {
    const count = world.resolution * world.resolution, millimetres = new Int32Array(count), heights = new Float64Array(count);
    writeTerrainChunkHeights(world, handle, millimetres);
    for (let index = 0; index < count; index += 1)
        heights[index] = millimetres[index]! / 1000;
    return createHeightfieldTriangleCollision(world.resolution, world.resolution, world.spacing, world.spacing, heights, "alternating");
}
