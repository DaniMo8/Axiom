import type { VisibilityQueue } from "./visibility-queue.ts";
export interface MaterialPassQueues {
    readonly capacity: number;
    opaqueCount: number;
    blendCount: number;
    readonly opaque: Uint32Array;
    readonly blend: Uint32Array;
    readonly blendDistance: Float64Array;
    readonly scratchIndices: Uint32Array;
    readonly scratchDistance: Float64Array;
}
/** AX-REN-004 */
export function createMaterialPassQueues(capacity: number): MaterialPassQueues {
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 1048575)
        throw new RangeError("material pass capacity is invalid");
    return { capacity, opaqueCount: 0, blendCount: 0, opaque: new Uint32Array(capacity), blend: new Uint32Array(capacity),
        blendDistance: new Float64Array(capacity), scratchIndices: new Uint32Array(capacity), scratchDistance: new Float64Array(capacity) };
}
/** AX-REN-005 */
export function buildMaterialPassQueues(output:
MaterialPassQueues, visible: VisibilityQueue, modes: Uint8Array, centers: Float32Array, camera: Float32Array): void {
    if (visible
        .count < 0 || visible.count > visible.indices.length || visible.count > output.capacity || modes.length * 3 > centers.length || camera.length < 3)
        throw new RangeError("material pass storage is invalid");
    for (let c = 0; c < 3; c += 1)
        if (!Number.isFinite(camera[c]))
            throw new RangeError("camera position is invalid");
    for (let q = 0; q < visible.count; q += 1) {
        const instance = visible.indices[q]!;
        if (instance >= modes.length)
            throw new RangeError("visible instance is invalid");
        const mode = modes[instance]!;
        if (mode > 2)
            throw new RangeError("material mode is invalid");
        const o = instance * 3, x = centers[o]!, y = centers[o + 1]!, z = centers[o + 2]!;
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z))
            throw new RangeError("material center is invalid");
    }
    let opaqueCount = 0, blendCount = 0;
    for (let q = 0; q < visible.count; q += 1) {
        const instance = visible.indices[q]!;
        if (modes[instance] !== 2)
            output.opaque[opaqueCount++] = instance;
        else {
            const o = instance * 3, dx = centers[o]! - camera[0]!, dy = centers[o + 1]! - camera[1]!, dz = centers[o + 2]! - camera[2]!;
            output.blend[blendCount] = instance;
            output.blendDistance[blendCount++] = dx * dx + dy * dy + dz * dz;
        }
    }
    for (let width = 1; width < blendCount; width *= 2) {
        for (let start = 0; start < blendCount; start += width * 2) {
            const middle = Math.min(start + width, blendCount), end = Math.min(start + width * 2, blendCount);
            let left = start, right = middle, out = start;
            while (left < middle || right < end) {
                const takeLeft = right >= end || left < middle && (output.blendDistance[left]! > output
                    .blendDistance[right]! || output.blendDistance[left] === output.blendDistance[right]! && output.blend[left]! < output.blend[right]!);
                const source = takeLeft ? left++ : right++;
                output.scratchIndices[out] = output.blend[source]!;
                output.scratchDistance[out++] = output.blendDistance[source]!;
            }
            for (let i = start; i < end; i++) {
                output.blend[i] = output.scratchIndices[i]!;
                output.blendDistance[i] = output.scratchDistance[i]!;
            }
        }
    }
    output.opaqueCount = opaqueCount;
    output.blendCount = blendCount;
}
