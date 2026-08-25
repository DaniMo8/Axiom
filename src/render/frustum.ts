/** AX-CUL-001 */
export function extractFrustumPlanes(output: Float32Array, matrix: Float32Array): Float32Array {
    if (output.length < 24 || matrix.length < 16)
        throw new RangeError("invalid frustum storage");
    for (let index = 0; index < 16; index += 1)
        if (!Number.isFinite(matrix[index]))
            throw new RangeError("frustum matrix must be finite");
    for (let plane = 0; plane < 6; plane += 1) {
        const row = plane < 2 ? 0 : plane < 4 ? 1 : 2, sign = (plane & 1) === 0 ? 1 : -1;
        const a = matrix[3]! + sign * matrix[row]!,
        b = matrix[7]! + sign * matrix[4 + row]!, c = matrix[11]! + sign * matrix[8 + row]!, d = matrix[15]! + sign * matrix[12 + row]!;
        const length = Math.hypot(a, b, c);
        if (!Number.isFinite(length) || length <= 1e-20)
            throw new RangeError("degenerate frustum plane");
    }
    for (let plane = 0; plane < 6; plane += 1) {
        const row = plane < 2 ? 0 : plane < 4 ? 1 : 2, sign = (plane & 1) === 0 ? 1 : -1, offset = plane * 4;
        const a = matrix[3]! + sign * matrix[row]!, b = matrix[7]! + sign * matrix[4
            + row]!, c = matrix[11]! + sign * matrix[8 + row]!, d = matrix[15]! + sign * matrix[12 + row]!, inverse = 1 / Math.hypot(a, b, c);
        output[offset] = a * inverse;
        output[offset + 1] = b * inverse;
        output[offset + 2] = c * inverse;
        output[offset + 3] = d * inverse;
    }
    return output;
}
/** AX-CUL-002 */
export function sphereIntersectsFrustum(planes: Float32Array, x: number, y: number, z: number, radius: number): boolean {
    if (planes.length < 24 || ![x, y, z, radius].every(Number.isFinite) || radius < 0 || radius > 1e12)
        throw new RangeError("invalid frustum sphere");
    for (let offset = 0; offset < 24; offset += 4) {
        const a = planes[offset]!, b = planes[offset + 1]!, c = planes[offset + 2]!, d = planes[offset + 3]!;
        if (![a, b, c, d].every(Number.isFinite) || Math.abs(a * a + b * b + c * c - 1) > 1e-3)
            throw new RangeError("planes must be normalized");
        if (a * x + b * y + c * z + d < -radius)
            return false;
    }
    return true;
}
