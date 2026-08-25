/** AX-RAY-001 */
export function writeCameraRay(origin: Float32Array, direction: Float32Array, cameraPosition:
Float32Array, cameraTarget: Float32Array, up: Float32Array, ndcX: number, ndcY: number, verticalFov: number, aspect: number): Float32Array {
    if (origin.length < 3 || direction.length < 3 || cameraPosition.length < 3 || cameraTarget.length < 3 || up.length < 3 ||
        origin === direction || !Number.isFinite(ndcX) || ndcX < -1 || ndcX > 1 ||
        !Number.isFinite(ndcY) || ndcY < -1 || ndcY > 1 ||
        !Number.isFinite(verticalFov) || verticalFov <= 0 || verticalFov >= Math.PI ||
        !Number.isFinite(aspect) || aspect <= 0)
        throw new RangeError("invalid camera ray inputs");
    const px = cameraPosition[0]!, py = cameraPosition[1]!, pz = cameraPosition[2]!;
    let fx = cameraTarget[0]! - px, fy = cameraTarget[1]! - py, fz = cameraTarget[2]! - pz;
    const ux = up[0]!, uy = up[1]!, uz = up[2]!;
    if (![px, py, pz, fx, fy, fz, ux, uy, uz].every(Number.isFinite))
        throw new RangeError("camera ray vectors must be finite");
    let lengthSquared = fx * fx + fy * fy + fz * fz;
    if (!Number.isFinite(lengthSquared) || lengthSquared <= 1e-20)
        throw new RangeError("invalid camera forward vector");
    let inverse = 1 / Math.sqrt(lengthSquared);
    fx *= inverse;
    fy *= inverse;
    fz *= inverse;
    let rx = fy * uz - fz * uy, ry = fz * ux - fx * uz, rz = fx * uy - fy * ux;
    lengthSquared = rx * rx + ry * ry + rz * rz;
    if (!Number.isFinite(lengthSquared) || lengthSquared <= 1e-20)
        throw new RangeError("invalid camera up vector");
    inverse = 1 / Math.sqrt(lengthSquared);
    rx *= inverse;
    ry *= inverse;
    rz *= inverse;
    const trueUpX = ry * fz - rz * fy, trueUpY = rz * fx - rx * fz, trueUpZ = rx * fy - ry * fx;
    const scale = Math.tan(verticalFov * 0.5);
    let dx = fx + rx * ndcX * scale * aspect + trueUpX * ndcY * scale;
    let dy = fy + ry * ndcX * scale * aspect + trueUpY * ndcY * scale;
    let dz = fz + rz * ndcX * scale * aspect + trueUpZ * ndcY * scale;
    inverse = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
    dx *= inverse;
    dy *= inverse;
    dz *= inverse;
    origin[0] = px;
    origin[1] = py;
    origin[2] = pz;
    direction[0] = dx;
    direction[1] = dy;
    direction[2] = dz;
    return direction;
}
/** AX-RAY-002 */
export function intersectRaySphere(origin: Float32Array, direction: Float32Array, center: Float32Array, radius: number): number {
    if (origin.length < 3 || direction.length < 3 || center.length < 3 || !Number.isFinite(radius) || radius <= 0 || radius > 1e12) {
        throw new RangeError("invalid ray sphere inputs");
    }
    const ox = origin[0]!, oy = origin[1]!, oz = origin[2]!;
    const dx = direction[0]!, dy = direction[1]!, dz = direction[2]!;
    const cx = center[0]!, cy = center[1]!, cz = center[2]!;
    if (![ox, oy, oz, dx, dy, dz, cx, cy, cz].every(Number.isFinite))
        throw new RangeError("ray sphere vectors must be finite");
    const directionLengthSquared = dx * dx + dy * dy + dz * dz;
    if (Math.abs(directionLengthSquared - 1) > 1e-4)
        throw new RangeError("ray direction must be normalized");
    const mx = ox - cx, my = oy - cy, mz = oz - cz;
    const projected = mx * dx + my * dy + mz * dz;
    const constant = mx * mx + my * my + mz * mz - radius * radius;
    const discriminant = projected * projected - constant;
    if (discriminant < 0)
        return Infinity;
    const root = Math.sqrt(discriminant);
    const near = -projected - root;
    if (near >= 0)
        return near;
    const far = -projected + root;
    return far >= 0 ? far : Infinity;
}
