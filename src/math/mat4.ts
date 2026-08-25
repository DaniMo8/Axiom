function requireMatrix(matrix: Float32Array): void {
    if (matrix.length < 16)
        throw new RangeError("matrix length must be at least 16");
}
/** AX-MAT-001 */
export function mat4Identity(output: Float32Array): Float32Array {
    requireMatrix(output);
    output.fill(0, 0, 16);
    output[0] = 1;
    output[5] = 1;
    output[10] = 1;
    output[15] = 1;
    return output;
}
/** AX-MAT-002 */
export function mat4Perspective(output: Float32Array, verticalFovRadians: number, aspectRatio: number, near: number, far: number): Float32Array {
    requireMatrix(output);
    if (!Number.isFinite(verticalFovRadians) || verticalFovRadians <= 0 || verticalFovRadians >= Math.PI ||
        !Number.isFinite(aspectRatio) || aspectRatio <= 0 ||
        !Number.isFinite(near) || near <= 0 ||
        !Number.isFinite(far) || far <= near) {
        throw new RangeError("invalid finite perspective volume");
    }
    const focal = 1 / Math.tan(verticalFovRadians * 0.5);
    const depth = 1 / (near - far);
    output[0] = focal / aspectRatio;
    output[1] = 0;
    output[2] = 0;
    output[3] = 0;
    output[4] = 0;
    output[5] = focal;
    output[6] = 0;
    output[7] = 0;
    output[8] = 0;
    output[9] = 0;
    output[10] = (far + near) * depth;
    output[11] = -1;
    output[12] = 0;
    output[13] = 0;
    output[14] = 2 * far * near * depth;
    output[15] = 0;
    return output;
}
/** AX-MAT-003 */
export function mat4Multiply(output: Float32Array, left: Float32Array, right: Float32Array): Float32Array {
    requireMatrix(output);
    requireMatrix(left);
    requireMatrix(right);
    const a00 = left[0]!, a01 = left[1]!, a02 = left[2]!, a03 = left[3]!;
    const a10 = left[4]!, a11 = left[5]!, a12 = left[6]!, a13 = left[7]!;
    const a20 = left[8]!, a21 = left[9]!, a22 = left[10]!, a23 = left[11]!;
    const a30 = left[12]!, a31 = left[13]!, a32 = left[14]!, a33 = left[15]!;
    let b0 = right[0]!, b1 = right[1]!, b2 = right[2]!, b3 = right[3]!;
    output[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    output[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    output[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    output[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    b0 = right[4]!;
    b1 = right[5]!;
    b2 = right[6]!;
    b3 = right[7]!;
    output[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    output[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    output[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    output[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    b0 = right[8]!;
    b1 = right[9]!;
    b2 = right[10]!;
    b3 = right[11]!;
    output[8] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    output[9] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    output[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    output[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    b0 = right[12]!;
    b1 = right[13]!;
    b2 = right[14]!;
    b3 = right[15]!;
    output[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    output[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    output[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    output[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    return output;
}
/** AX-MAT-004 */
export function mat4LookAt(output: Float32Array, eye: Float32Array, target: Float32Array, up: Float32Array): Float32Array {
    requireMatrix(output);
    if (eye.length < 3 || target.length < 3 || up.length < 3 || output === eye || output === target || output === up) {
        throw new RangeError("mat4LookAt requires non-aliased vectors of length >= 3");
    }
    const ex = eye[0]!, ey = eye[1]!, ez = eye[2]!;
    const tx = target[0]!, ty = target[1]!, tz = target[2]!;
    const ux = up[0]!, uy = up[1]!, uz = up[2]!;
    if (![ex, ey, ez, tx, ty, tz, ux, uy, uz].every(Number.isFinite)) {
        throw new RangeError("mat4LookAt vectors must be finite");
    }
    let zx = ex - tx, zy = ey - ty, zz = ez - tz;
    const zLengthSquared = zx * zx + zy * zy + zz * zz;
    if (!Number.isFinite(zLengthSquared) || zLengthSquared <= 1e-20)
        throw new RangeError("eye and target are too close");
    let inverseLength = 1 / Math.sqrt(zLengthSquared);
    zx *= inverseLength;
    zy *= inverseLength;
    zz *= inverseLength;
    let xx = uy * zz - uz * zy, xy = uz * zx - ux * zz, xz = ux * zy - uy * zx;
    const xLengthSquared = xx * xx + xy * xy + xz * xz;
    if (!Number.isFinite(xLengthSquared) || xLengthSquared <= 1e-20)
        throw new RangeError("up is parallel to view direction");
    inverseLength = 1 / Math.sqrt(xLengthSquared);
    xx *= inverseLength;
    xy *= inverseLength;
    xz *= inverseLength;
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    output[0] = xx;
    output[1] = yx;
    output[2] = zx;
    output[3] = 0;
    output[4] = xy;
    output[5] = yy;
    output[6] = zy;
    output[7] = 0;
    output[8] = xz;
    output[9] = yz;
    output[10] = zz;
    output[11] = 0;
    output[12] = -(xx * ex + xy * ey + xz * ez);
    output[13] = -(yx * ex + yy * ey + yz * ez);
    output[14] = -(zx * ex + zy * ey + zz * ez);
    output[15] = 1;
    return output;
}
/** AX-MAT-005 */
export function mat4FromYRotation(output: Float32Array, radians: number): Float32Array {
    requireMatrix(output);
    if (!Number.isFinite(radians) || Math.abs(radians) > 1e12)
        throw new RangeError("invalid Y rotation");
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);
    output[0] = cosine;
    output[1] = 0;
    output[2] = -sine;
    output[3] = 0;
    output[4] = 0;
    output[5] = 1;
    output[6] = 0;
    output[7] = 0;
    output[8] = sine;
    output[9] = 0;
    output[10] = cosine;
    output[11] = 0;
    output[12] = 0;
    output[13] = 0;
    output[14] = 0;
    output[15] = 1;
    return output;
}
/** AX-MAT-006 */
export function mat4FromTrs(out: Float32Array, translation: Float32Array, rotation: Float32Array, scale: Float32Array): Float32Array {
    if (out.length < 16 || translation.length < 3 || rotation.length < 4 || scale.length < 3)
        throw new RangeError("invalid TRS storage");
    const tx = translation[0]!, ty = translation[1]!,
    tz = translation[2]!, x = rotation[0]!, y = rotation[1]!, z = rotation[2]!, w = rotation[3]!, sx = scale[0]!, sy = scale[1]!, sz = scale[2]!;
    if (!Number.isFinite(tx)
        || !Number.isFinite(ty) || !Number.isFinite(tz) || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(w)
        || !Number.isFinite(sx) || !Number.isFinite(sy) || !Number.isFinite(sz) || Math.abs(sx) > 1e12 || Math.abs(sy) > 1e12 || Math.abs(sz) > 1e12)
        throw new RangeError("TRS components are invalid");
    const length = Math.hypot(x, y, z, w);
    if (length <= 1e-12)
        throw new RangeError("rotation quaternion length is zero");
    const qx = x / length, qy = y / length, qz = z / length, qw = w / length, x2 = qx + qx, y2 = qy
        + qy, z2 = qz + qz, xx = qx * x2, xy = qx * y2, xz = qx * z2, yy = qy * y2, yz = qy * z2, zz = qz * z2, wx = qw * x2, wy = qw * y2, wz = qw * z2;
    out[0] = (1 - (yy + zz)) * sx;
    out[1] = (xy + wz) * sx;
    out[2] = (xz - wy) * sx;
    out[3] = 0;
    out[4] = (xy - wz) * sy;
    out[5] = (1 - (xx + zz)) * sy;
    out[6] = (yz + wx) * sy;
    out[7] = 0;
    out[8] = (xz + wy) * sz;
    out[9] = (yz - wx) * sz;
    out[10] = (1 - (xx + yy)) * sz;
    out[11] = 0;
    out[12] = tx;
    out[13] = ty;
    out[14] = tz;
    out[15] = 1;
    return out;
}
/** AX-MAT-007 */
export function mat4InvertAffine(out: Float32Array, matrix: Float32Array): Float32Array {
    if (out.length < 16 || matrix.length < 16)
        throw new RangeError("invalid affine inverse storage");
    const a00
    = matrix[0]!, a01 = matrix[1]!, a02 = matrix[2]!, a03 = matrix[3]!, a10 = matrix[4]!, a11 = matrix[5]!, a12 = matrix[6]!, a13 = matrix[7]!,
    a20 = matrix[8]!, a21 = matrix[9]!, a22 = matrix[10]!, a23 = matrix[11]!, tx = matrix[12]!, ty = matrix[13]!, tz = matrix[14]!, a33 = matrix[15]!;
    if (!Number.isFinite(a00) || !Number.isFinite(a01) || !Number.isFinite(a02)
        || !Number.isFinite(a03) || !Number.isFinite(a10) || !Number.isFinite(a11) || !Number.isFinite(a12) || !Number.isFinite(a13) || !Number
        .isFinite(a20) || !Number.isFinite(a21) || !Number.isFinite(a22) || !Number.isFinite(a23) || !Number.isFinite(tx) || !Number.isFinite(ty) || !Number
        .isFinite(tz) || !Number.isFinite(a33) || Math.abs(a03) > 1e-6 || Math.abs(a13) > 1e-6 || Math.abs(a23) > 1e-6 || Math.abs(a33 - 1) > 1e-6)
        throw new RangeError("matrix is not finite affine");
    const b01 = a22 * a11 - a12 * a21, b11 = -a22 * a10 + a12 * a20, b21 = a21 * a10 - a11 * a20, det = a00 * b01 + a01 * b11 + a02 * b21;
    if (!Number.isFinite(det) || Math.abs(det) <= 1e-12)
        throw new RangeError("affine matrix is singular");
    const inverse = 1 / det;
    const r0 = b01 * inverse,
    r1 = (-a22 * a01 + a02 * a21) * inverse, r2 = (a12 * a01 - a02 * a11) * inverse, r4 = b11 * inverse, r5 = (a22 * a00 - a02 * a20) * inverse,
    r6 = (-a12 * a00 + a02 * a10) * inverse, r8 = b21 * inverse, r9 = (-a21 * a00 + a01 * a20) * inverse, r10 = (a11 * a00 - a01 * a10) * inverse;
    out[0] = r0;
    out[1] = r1;
    out[2] = r2;
    out[3] = 0;
    out[4] = r4;
    out[5] = r5;
    out[6] = r6;
    out[7] = 0;
    out[8] = r8;
    out[9] = r9;
    out[10] = r10;
    out[11] = 0;
    out[12] = -(r0 * tx + r4 * ty + r8 * tz);
    out[13] = -(r1 * tx + r5 * ty + r9 * tz);
    out[14] = -(r2 * tx + r6 * ty + r10 * tz);
    out[15] = 1;
    return out;
}
