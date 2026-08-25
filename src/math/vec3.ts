/** AX-VEC-001 */
export function vec3Normalize(output: Float32Array, x: number, y: number, z: number): Float32Array {
    if (output.length < 3 || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        throw new RangeError("vec3Normalize requires finite components and output length >= 3");
    }
    const squaredLength = x * x + y * y + z * z;
    if (!Number.isFinite(squaredLength) || squaredLength <= 1e-20) {
        throw new RangeError("vec3Normalize vector length is outside the valid range");
    }
    const inverseLength = 1 / Math.sqrt(squaredLength);
    output[0] = x * inverseLength;
    output[1] = y * inverseLength;
    output[2] = z * inverseLength;
    return output;
}
