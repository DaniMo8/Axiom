import { readTerrainWorldSnapshot, sampleTerrainHeight, type TerrainWorld } from "./terrain-world.ts";
export interface TerrainSurfaceMap {
    readonly size: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface TerrainSurfaceSnapshot {
    readonly size: number;
    readonly byteLength: number;
    readonly contentHash: number;
    readonly chunkX: number;
    readonly chunkZ: number;
    readonly closed: boolean;
}
interface State {
    pixels: Uint8Array | null;
    readonly size: number;
    byteLength: number;
    readonly contentHash: number;
    readonly chunkX: number;
    readonly chunkZ: number;
    closed: boolean;
}
const states = new WeakMap<TerrainSurfaceMap, State>();
function surfaceHash(x: number, z: number, seed: number): number {
    let value = Math.imul(x, 0x9e3779b1) ^ Math.imul(z, 0x85ebca77) ^ seed;
    value ^= value >>> 16;
    value = Math.imul(value, 0x7feb352d);
    value ^= value >>> 15;
    value = Math.imul(value, 0x846ca68b);
    return (value ^ value >>> 16) >>> 0;
}
function contentHash(bytes: Uint8Array): number {
    let hash = 2166136261;
    for (let index = 0; index < bytes.length; index += 1) {
        hash ^= bytes[index]!;
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}
function requireSurface(owner: TerrainSurfaceMap): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("terrain surface map is closed or foreign");
    return state;
}
function byteChannel(value: number): number {
    return Math.max(0, Math.min(255, Math.round(value)));
}
function surfaceNeighbor(world: TerrainWorld, chunkX: number, chunkZ: number, x: number, z: number): number {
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
/** AX-TER-017 */
export function createTerrainSurfaceMap(world: TerrainWorld, handle: number, size: number): TerrainSurfaceMap {
    if (!Number.isInteger(size) || size < 16 || size > 512 || (size & size - 1) !== 0)
        throw new RangeError("terrain surface size must be a power of two in [16,512]");
    const snapshot = readTerrainWorldSnapshot(world), chunk = snapshot.chunks.find(value => value.handle === handle);
    if (chunk === undefined)
        throw new RangeError("terrain surface chunk handle is stale");
    const pixels = new Uint8Array(size * size * 4), edge = world.resolution - 1;
    for (let z = 0; z < size; z += 1)
        for (let x = 0; x < size; x += 1) {
            const localX = Math.round(x * edge / (size - 1)), localZ = Math.round(z * edge / (size
                - 1)), height
                = sampleTerrainHeight(world, chunk.chunkX, chunk.chunkZ, localX, localZ), west = surfaceNeighbor(world, chunk.chunkX, chunk.chunkZ,
                localX - 1, localZ), east = surfaceNeighbor(world, chunk.chunkX, chunk.chunkZ, localX + 1, localZ), north = surfaceNeighbor(world,
                chunk.chunkX, chunk.chunkZ, localX, localZ - 1), south = surfaceNeighbor(world, chunk.chunkX, chunk.chunkZ, localX, localZ + 1),
                slope = Math.min(1, Math.hypot(east - west, south - north) / (2 * world.spacing)), globalX = chunk.chunkX * edge + localX, globalZ
                = chunk.chunkZ * edge + localZ, variation = (surfaceHash(globalX, globalZ, snapshot.seed) & 15) - 7, elevation = Math.max(-20, Math
                .min(20, height * .1)), snow = Math.max(0, Math.min(1, (height - 80) / 120)), rock = Math.max(slope, snow), offset = (z * size + x) * 4;
            pixels[offset] = byteChannel(45 + variation + elevation + rock * 105);
            pixels[offset + 1] = byteChannel(105 + variation + elevation - rock * 25 + snow * 75);
            pixels[offset + 2] = byteChannel(42 + variation + elevation + rock * 75 + snow * 100);
            pixels[offset + 3] = byteChannel(235 - rock * 70);
        }
    const hash = contentHash(pixels);
    let state: State;
    const owner = Object.freeze(Object.defineProperties({}, {
        size: { enumerable: true, value: size }, byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed }
    })) as TerrainSurfaceMap;
    state = { pixels, size, byteLength: pixels.byteLength, contentHash: hash, chunkX: chunk.chunkX, chunkZ: chunk.chunkZ, closed: false };
    states.set(owner, state);
    return owner;
}
/** AX-TER-018 */
export function writeTerrainSurfacePixels(owner: TerrainSurfaceMap, output: Uint8Array): number {
    const state = requireSurface(owner);
    if (!(output instanceof Uint8Array) || output.length !== state.byteLength)
        throw new RangeError("terrain surface output length is invalid");
    output.set(state.pixels!);
    return state.byteLength;
}
/** AX-TER-019 */
export function readTerrainSurfaceSnapshot(owner: TerrainSurfaceMap): TerrainSurfaceSnapshot {
    const state = requireSurface(owner);
    return Object.freeze({ size: state.size, byteLength: state.byteLength, contentHash: state.contentHash, chunkX: state.chunkX,
        chunkZ: state.chunkZ, closed: false });
}
/** AX-TER-020 */
export function destroyTerrainSurfaceMap(owner: TerrainSurfaceMap): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("terrain surface map is foreign");
    if (state.closed)
        return;
    state.pixels = null;
    state.byteLength = 0;
    state.closed = true;
}
