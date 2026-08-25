/** AX-QUA-001 */
export function quatSlerp(out: Float32Array, left: Float32Array, right: Float32Array, alpha: number): Float32Array {
    if (out.length < 4 || left.length < 4 || right.length < 4 || !Number.isFinite(alpha) || alpha < 0 || alpha > 1)
        throw new RangeError("invalid quaternion interpolation storage or alpha");
    let lx = left[0]!, ly = left[1]!, lz = left[2]!, lw = left[3]!, rx = right[0]!, ry = right[1]!, rz = right[2]!, rw = right[3]!;
    if (!Number.isFinite(lx) || !Number.isFinite(ly)
        || !Number.isFinite(lz) || !Number.isFinite(lw) || !Number.isFinite(rx) || !Number.isFinite(ry) || !Number.isFinite(rz) || !Number.isFinite(rw))
        throw new RangeError("quaternion components must be finite");
    const leftLength = Math.hypot(lx, ly, lz, lw), rightLength = Math.hypot(rx, ry, rz, rw);
    if (leftLength <= 1e-12 || rightLength <= 1e-12)
        throw new RangeError("quaternion length is zero");
    lx /= leftLength;
    ly /= leftLength;
    lz /= leftLength;
    lw /= leftLength;
    rx /= rightLength;
    ry /= rightLength;
    rz /= rightLength;
    rw /= rightLength;
    let dot = lx * rx + ly * ry + lz * rz + lw * rw;
    if (dot < 0) {
        dot = -dot;
        rx = -rx;
        ry = -ry;
        rz = -rz;
        rw = -rw;
    }
    let x: number, y: number, z: number, w: number;
    if (dot > 0.9995) {
        x = lx + alpha * (rx - lx);
        y = ly + alpha * (ry - ly);
        z = lz + alpha * (rz - lz);
        w = lw + alpha * (rw - lw);
    }
    else {
        const angle = Math.acos(Math.min(1,
        dot)), sinAngle = Math.sin(angle), leftWeight = Math.sin((1 - alpha) * angle) / sinAngle, rightWeight = Math.sin(alpha * angle) / sinAngle;
        x = lx * leftWeight + rx * rightWeight;
        y = ly * leftWeight + ry * rightWeight;
        z = lz * leftWeight + rz * rightWeight;
        w = lw * leftWeight + rw * rightWeight;
    }
    const length = Math.hypot(x, y, z, w);
    out[0] = x / length;
    out[1] = y / length;
    out[2] = z / length;
    out[3] = w / length;
    return out;
}
