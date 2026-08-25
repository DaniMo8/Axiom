/** AX-INT-001 */
export function pickWorldSphereNode(origin: Float32Array,
direction: Float32Array, worldCenters: Float32Array, radii: Float32Array, sourceNodes: Uint32Array, instanceCount: number, out: Float64Array): number {
    if (!(origin instanceof Float32Array) || !(direction instanceof Float32Array) || !(worldCenters instanceof Float32Array)
        || !(radii instanceof Float32Array) || !(sourceNodes instanceof Uint32Array) || !(out instanceof Float64Array)
        || origin.length < 3 || direction.length < 3 || out.length < 2 || origin.buffer === out.buffer || direction.buffer === out.buffer
        || worldCenters.buffer === out.buffer || radii.buffer === out.buffer || !Number.isInteger(instanceCount) || instanceCount < 0
        || instanceCount > 1000000 || worldCenters.length < instanceCount * 3 || radii.length < instanceCount
        || sourceNodes.length < instanceCount)
        throw new RangeError("invalid world sphere picking inputs");
    const ox = origin[0]!,
    oy = origin[1]!, oz = origin[2]!, dx = direction[0]!, dy = direction[1]!, dz = direction[2]!, directionLength = dx * dx + dy * dy + dz * dz;
    if (![ox, oy, oz, dx, dy, dz].every(Number.isFinite) || Math.abs(directionLength - 1) > 1e-4)
        throw new RangeError("picking ray must be finite and normalized");
    for (let instance = 0; instance < instanceCount; instance += 1) {
        const center = instance * 3, radius = radii[instance]!;
        if (!Number.isFinite(worldCenters[center]) || !Number.isFinite(worldCenters[center + 1])
            || !Number.isFinite(worldCenters[center + 2]) || !Number.isFinite(radius) || radius < 0 || radius > 1e9)
            throw new RangeError("world sphere picking data is invalid");
    }
    let bestDistance = Infinity, bestNode = -1, bestInstance = -1;
    for (let instance = 0; instance < instanceCount; instance += 1) {
        const radius = radii[instance]!;
        if (radius === 0)
            continue;
        const center = instance * 3, mx = ox - worldCenters[center]!, my = oy - worldCenters[center + 1]!, mz = oz - worldCenters[center
            + 2]!, projected = mx * dx + my * dy + mz * dz, discriminant = projected * projected - (mx * mx + my * my + mz * mz - radius * radius);
        if (discriminant < 0)
            continue;
        const root = Math.sqrt(discriminant),
        near = -projected - root, far = -projected + root, distance = near >= 0 ? near : far >= 0 ? far : Infinity, node = sourceNodes[instance]!;
        if (distance < bestDistance || distance === bestDistance && (bestNode < 0 || node < bestNode
            || node === bestNode && instance < bestInstance)) {
            bestDistance = distance;
            bestNode = node;
            bestInstance = instance;
        }
    }
    out[0] = bestDistance;
    out[1] = bestInstance;
    return bestNode;
}
