export interface VisibilityQueue {
    readonly indices: Uint32Array;
    count: number;
}
/** AX-CUL-003 */
export function createVisibilityQueue(capacity: number): VisibilityQueue {
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 1048575)
        throw new RangeError("visibility capacity is invalid");
    return { indices: new Uint32Array(capacity), count: 0 };
}
/** AX-CUL-004 */
export function buildVisibilityQueue(queue: VisibilityQueue, planes:
Float32Array, centers: Float32Array, radii: Float32Array, worldMatrices: Float32Array, instanceNodes: Uint32Array, instanceCount: number): number {
    if (planes.length < 24 || !Number.isInteger(instanceCount) || instanceCount < 0 || instanceCount
        > queue.indices.length || centers.length < instanceCount * 3 || radii.length < instanceCount || instanceNodes.length < instanceCount)
        throw new RangeError("visibility input storage is invalid");
    queue.count = 0;
    for (let instance = 0; instance < instanceCount; instance += 1) {
        const node = instanceNodes[instance]!, matrixOffset = node * 16, centerOffset = instance * 3;
        if (matrixOffset + 15 >= worldMatrices.length)
            throw new RangeError("visibility node index is out of range");
        const x = centers[centerOffset]!, y = centers[centerOffset + 1]!, z = centers[centerOffset + 2]!, localRadius = radii[instance]!;
        const worldX = worldMatrices[matrixOffset]! * x
            + worldMatrices[matrixOffset + 4]! * y + worldMatrices[matrixOffset + 8]! * z + worldMatrices[matrixOffset + 12]!;
        const worldY = worldMatrices[matrixOffset
            + 1]! * x + worldMatrices[matrixOffset + 5]! * y + worldMatrices[matrixOffset + 9]! * z + worldMatrices[matrixOffset + 13]!;
        const worldZ = worldMatrices[matrixOffset
            + 2]! * x + worldMatrices[matrixOffset + 6]! * y + worldMatrices[matrixOffset + 10]! * z + worldMatrices[matrixOffset + 14]!;
        const scaleX = Math.hypot(worldMatrices[matrixOffset]!, worldMatrices[matrixOffset + 1]!, worldMatrices[matrixOffset + 2]!);
        const scaleY = Math.hypot(worldMatrices[matrixOffset + 4]!, worldMatrices[matrixOffset + 5]!, worldMatrices[matrixOffset + 6]!);
        const scaleZ = Math.hypot(worldMatrices[matrixOffset + 8]!, worldMatrices[matrixOffset + 9]!, worldMatrices[matrixOffset + 10]!);
        const radius = localRadius * Math.max(scaleX, scaleY, scaleZ);
        if (!Number.isFinite(worldX) || !Number.isFinite(worldY) || !Number.isFinite(worldZ) || !Number.isFinite(radius) || radius < 0)
            throw new RangeError("visibility sphere is invalid");
        let visible = true;
        for (let offset = 0; offset < 24; offset += 4)
            if (planes[offset]! * worldX + planes[offset + 1]! * worldY + planes[offset + 2]! * worldZ + planes[offset + 3]! < -radius) {
                visible = false;
                break;
            }
        if (visible)
            queue.indices[queue.count++] = instance;
    }
    return queue.count;
}
/** AX-CUL-005 */
export function buildWorldVisibilityQueue(queue:
VisibilityQueue, planes: Float32Array, worldCenters: Float32Array, worldRadii: Float32Array, instanceCount: number): number {
    if (!(planes instanceof Float32Array) || planes.length < 24 || !(worldCenters instanceof Float32Array) || !(worldRadii instanceof Float32Array)
        || !Number.isInteger(instanceCount) || instanceCount < 0 || instanceCount > queue.indices.length || worldCenters.length < instanceCount * 3
        || worldRadii.length < instanceCount || queue.indices.buffer === worldCenters.buffer || queue.indices.buffer === worldRadii.buffer)
        throw new RangeError("world visibility storage is invalid");
    for (let offset = 0; offset < 24; offset += 4) {
        const x = planes[offset]!, y = planes[offset + 1]!, z = planes[offset + 2]!, d = planes[offset + 3]!, length = Math.hypot(x, y, z);
        if (!Number.isFinite(d) || !Number.isFinite(length) || Math.abs(length - 1) > 1e-4)
            throw new RangeError("world visibility plane is invalid");
    }
    for (let instance = 0; instance < instanceCount; instance += 1) {
        const center = instance * 3, x = worldCenters[center]!, y = worldCenters[center + 1]!, z = worldCenters[center + 2]!, radius = worldRadii[instance]!;
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(radius) || radius < 0)
            throw new RangeError("world visibility sphere is invalid");
    }
    let count = 0;
    for (let instance = 0; instance < instanceCount; instance += 1) {
        const center = instance * 3, x = worldCenters[center]!, y = worldCenters[center + 1]!, z = worldCenters[center + 2]!, radius = worldRadii[instance]!;
        let visible = true;
        for (let offset = 0; offset < 24; offset += 4)
            if (planes[offset]! * x + planes[offset + 1]! * y + planes[offset + 2]! * z + planes[offset + 3]! < -radius) {
                visible = false;
                break;
            }
        if (visible)
            queue.indices[count++] = instance;
    }
    queue.count = count;
    return count;
}
