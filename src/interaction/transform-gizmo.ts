/** AX-GIZ-001 */
export function writeRayAxisClosestParameters(rayOrigin: Float32Array,
rayDirection: Float32Array, axisOrigin: Float32Array, axisDirection: Float32Array, parallelTolerance: number, out: Float64Array): boolean {
    if (!(rayOrigin instanceof Float32Array) || !(rayDirection instanceof Float32Array) || !(axisOrigin instanceof Float32Array)
        || !(axisDirection instanceof Float32Array) || !(out instanceof Float64Array) || rayOrigin.length < 3 || rayDirection.length < 3
        || axisOrigin.length < 3 || axisDirection.length < 3 || out.length < 2 || out.buffer === rayOrigin.buffer
        || out.buffer === rayDirection.buffer || out.buffer === axisOrigin.buffer || out.buffer === axisDirection.buffer
        || !Number.isFinite(parallelTolerance) || parallelTolerance < 1e-8 || parallelTolerance > .25)
        throw new RangeError("invalid ray-axis inputs");
    const ox = rayOrigin[0]!, oy = rayOrigin[1]!, oz = rayOrigin[2]!, dx = rayDirection[0]!, dy = rayDirection[1]!, dz = rayDirection[2]!,
    ax = axisOrigin[0]!, ay = axisOrigin[1]!, az = axisOrigin[2]!, ux = axisDirection[0]!, uy = axisDirection[1]!, uz = axisDirection[2]!;
    if (![ox, oy, oz, dx, dy, dz, ax, ay, az, ux, uy, uz].every(Number.isFinite)
        || Math.abs(dx * dx + dy * dy + dz * dz - 1) > 1e-4 || Math.abs(ux * ux + uy * uy + uz * uz - 1) > 1e-4)
        throw new RangeError("ray-axis vectors must be finite and normalized");
    const wx = ox - ax, wy = oy - ay, wz = oz - az, dot = dx * ux + dy * uy + dz * uz, denominator = 1 - dot * dot;
    if (denominator <= parallelTolerance)
        return false;
    const rayProjection
    = dx * wx + dy * wy + dz * wz, axisProjection = ux * wx + uy * wy + uz * wz, rayParameter = (dot * axisProjection - rayProjection) / denominator;
    if (rayParameter < 0) {
        out[0] = 0;
        out[1] = axisProjection;
    }
    else {
        out[0] = rayParameter;
        out[1] = axisProjection + dot * rayParameter;
    }
    return true;
}
/** AX-GIZ-002 */
export function constantScreenWorldSize(depth: number, verticalFov: number, viewportHeight: number, pixels: number): number {
    if (!Number.isFinite(depth) || depth < .001 || depth > 1e9 || !Number.isFinite(verticalFov) || verticalFov <= 0
        || verticalFov >= Math.PI || !Number.isInteger(viewportHeight) || viewportHeight < 1 || viewportHeight > 32768
        || !Number.isFinite(pixels) || pixels < 1 || pixels > 1024)
        throw new RangeError("invalid screen-world size inputs");
    const size = 2 * depth * Math.tan(verticalFov * .5) * pixels / viewportHeight;
    if (!Number.isFinite(size) || size <= 0)
        throw new RangeError("screen-world size overflow");
    return size;
}
/** AX-GIZ-003 */
export function writeWorldPointViewport(out:
Float64Array, viewProjection: Float32Array, x: number, y: number, z: number, width: number, height: number): boolean {
    if (!(out instanceof Float64Array) || !(viewProjection instanceof Float32Array) || out.length < 3 || viewProjection.length < 16
        || out.buffer === viewProjection.buffer || ![x, y, z].every(Number.isFinite) || Math.abs(x) > 1e9 || Math.abs(y) > 1e9
        || Math.abs(z) > 1e9 || !Number.isInteger(width) || width < 1 || width > 32768 || !Number.isInteger(height) || height < 1
        || height > 32768)
        throw new RangeError("invalid world viewport projection inputs");
    for (let index = 0; index < 16; index += 1)
        if (!Number.isFinite(viewProjection[index]))
            throw new RangeError("view projection matrix must be finite");
    const clipX = viewProjection[0]! * x
        + viewProjection[4]! * y + viewProjection[8]! * z + viewProjection[12]!, clipY = viewProjection[1]! * x + viewProjection[5]! * y
        + viewProjection[9]! * z + viewProjection[13]!, clipZ = viewProjection[2]! * x + viewProjection[6]! * y + viewProjection[10]! * z
        + viewProjection[14]!, clipW = viewProjection[3]! * x + viewProjection[7]! * y + viewProjection[11]! * z + viewProjection[15]!;
    if (!Number.isFinite(clipX) || !Number.isFinite(clipY) || !Number.isFinite(clipZ) || !Number.isFinite(clipW) || clipW <= 1e-8)
        return false;
    out[0] = (clipX / clipW * .5 + .5) * width;
    out[1] = (.5 - clipY / clipW * .5) * height;
    out[2] = clipZ / clipW;
    return Number.isFinite(out[0]) && Number.isFinite(out[1]) && Number.isFinite(out[2]);
}
