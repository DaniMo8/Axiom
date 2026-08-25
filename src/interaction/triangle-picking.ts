/** AX-RAY-003 */
export function intersectIndexedTriangleRay(origin: Float32Array, direction: Float32Array, vertices: Float32Array, indices: Uint16Array
| Uint32Array, triangle: number, stride: number, positionOffset: number, epsilon: number, cullMode: number, output: Float64Array): boolean {
    if (!(origin instanceof Float32Array) || origin.length < 3 || !(direction instanceof Float32Array) || direction.length < 3
        || !(vertices instanceof Float32Array) || !(indices instanceof Uint16Array || indices instanceof Uint32Array)
        || !Number.isInteger(triangle) || triangle < 0 || triangle * 3 + 2 >= indices.length || !Number.isInteger(stride)
        || stride < 3 || stride > 32 || !Number.isInteger(positionOffset) || positionOffset < 0 || positionOffset > stride - 3
        || !Number.isFinite(epsilon) || epsilon < 1e-12 || epsilon > 1e-3 || !Number.isInteger(cullMode)
        || cullMode < 0 || cullMode > 2 || !(output instanceof Float64Array) || output.length < 4
        || output.buffer === origin.buffer || output.buffer === direction.buffer || output.buffer === vertices.buffer
        || output.buffer === indices.buffer)
        throw new RangeError("indexed triangle ray inputs are invalid");
    const ox = origin[0]!, oy = origin[1]!, oz = origin[2]!, dx = direction[0]!, dy = direction[1]!, dz = direction[2]!;
    if (!Number.isFinite(ox) || !Number.isFinite(oy) || !Number.isFinite(oz) || !Number.isFinite(dx) || !Number.isFinite(dy)
        || !Number.isFinite(dz) || dx * dx + dy * dy + dz * dz <= epsilon * epsilon)
        throw new RangeError("indexed triangle ray is invalid");
    const i0 = indices[triangle * 3]! * stride + positionOffset, i1 = indices[triangle * 3 + 1]! * stride + positionOffset;
    const i2 = indices[triangle * 3 + 2]! * stride + positionOffset;
    if (i0 + 2 >= vertices.length || i1 + 2 >= vertices.length || i2 + 2 >= vertices.length)
        throw new RangeError("indexed triangle vertex is invalid");
    const ax = vertices[i0]!, ay = vertices[i0 + 1]!, az = vertices[i0 + 2]!, bx = vertices[i1]!, by = vertices[i1 + 1]!;
    const bz = vertices[i1 + 2]!, cx = vertices[i2]!, cy = vertices[i2 + 1]!, cz = vertices[i2 + 2]!;
    if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(az) || !Number.isFinite(bx) || !Number.isFinite(by)
        || !Number.isFinite(bz) || !Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cz))
        throw new RangeError("indexed triangle position is invalid");
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az, e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
    const determinant = e1x * px + e1y * py + e1z * pz;
    if (cullMode === 0 ? Math.abs(determinant) <= epsilon
        : cullMode === 1 ? determinant <= epsilon : determinant >= -epsilon)
        return false;
    const inverse = 1 / determinant, tx = ox - ax, ty = oy - ay, tz = oz - az;
    const u = (tx * px + ty * py + tz * pz) * inverse;
    if (u < -epsilon || u > 1 + epsilon)
        return false;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inverse;
    if (v < -epsilon || u + v > 1 + epsilon)
        return false;
    const parameter = (e2x * qx + e2y * qy + e2z * qz) * inverse;
    if (parameter < 0 || !Number.isFinite(parameter))
        return false;
    output[0] = parameter;
    output[1] = u;
    output[2] = v;
    output[3] = determinant > 0 ? 1 : -1;
    return true;
}
