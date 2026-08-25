/** AX-CAM-003 */
export function writeEnclosingWorldSphere(output: Float64Array, centers: Float32Array, radii: Float32Array, count: number): Float64Array {
    if (!(output instanceof Float64Array) || output.length < 4 || !(centers instanceof Float32Array) || !(radii instanceof Float32Array)
        || !Number.isInteger(count) || count < 1 || count > 1000000 || centers.length < count * 3 || radii.length < count
        || centers.buffer === output.buffer || radii.buffer === output.buffer)
        throw new RangeError("world-sphere inputs are invalid");
    for (let index = 0; index < count; index += 1)
        if (!Number.isFinite(radii[index]) || radii[index]! < 0 || radii[index]! > 1e9
            || ![centers[index * 3], centers[index * 3 + 1], centers[index * 3 + 2]].every(value => Number.isFinite(value) && Math.abs(value!) <= 1e9))
            throw new RangeError("world-sphere source is invalid");
    let x = centers[0]!, y = centers[1]!, z = centers[2]!, radius = radii[0]!;
    for (let index = 1; index < count; index += 1) {
        const px = centers[index * 3]!, py = centers[index * 3 + 1]!, pz = centers[index * 3 + 2]!, pr = radii[index]!;
        const dx = px - x, dy = py - y, dz = pz - z, distance = Math.hypot(dx, dy, dz);
        if (distance + pr <= radius)
            continue;
        if (distance + radius <= pr) {
            x = px;
            y = py;
            z = pz;
            radius = pr;
            continue;
        }
        const next = (radius + distance + pr) * .5, shift = distance === 0 ? 0 : (next - radius) / distance;
        x += dx * shift;
        y += dy * shift;
        z += dz * shift;
        radius = next;
    }
    output[0] = x;
    output[1] = y;
    output[2] = z;
    output[3] = radius;
    return output;
}
/** AX-CAM-004 */
export function writePerspectiveSphereFit(output: Float64Array, sphere: Float64Array, verticalFov: number, aspect: number, padding: number): Float64Array {
    if (!(output instanceof Float64Array) || output.length < 6 || !(sphere instanceof Float64Array) || sphere.length < 4
        || output.buffer === sphere.buffer || !sphere.every(Number.isFinite) || sphere[3]! < 0 || sphere[3]! > 1e9
        || !Number.isFinite(verticalFov) || verticalFov < Math.PI / 9 || verticalFov > Math.PI / 2
        || !Number.isFinite(aspect) || aspect < .1 || aspect > 10 || !Number.isFinite(padding) || padding < 1.02 || padding > 2)
        throw new RangeError("perspective sphere-fit inputs are invalid");
    const radius = Math.max(sphere[3]!, 1e-6) * padding, vertical = verticalFov * .5;
    const limiting = Math.min(vertical, Math.atan(Math.tan(vertical) * aspect)), distance = radius / Math.sin(limiting);
    const near = Math.max(.001, distance - radius * 1.1), far = Math.max(near + .001, distance + radius * 1.1);
    output[0] = sphere[0]!;
    output[1] = sphere[1]!;
    output[2] = sphere[2]!;
    output[3] = distance;
    output[4] = near;
    output[5] = far;
    return output;
}
/** AX-CAM-005 */
export function sampleOrbitShowcaseTrack(output: Float64Array, base: Float64Array, elapsedSeconds: number, reducedMotion: boolean): Float64Array {
    if (!(output instanceof Float64Array) || output.length < 6 || !(base instanceof Float64Array) || base.length < 6 || output.buffer === base.buffer
        || !base.every(Number.isFinite) || base[2]! <= 0 || !Number.isFinite(elapsedSeconds) || Math.abs(elapsedSeconds) > 1e12
        || typeof reducedMotion !== "boolean")
        throw new RangeError("showcase track inputs are invalid");
    output.set(base.subarray(0, 6));
    if (!reducedMotion) {
        const phase = (elapsedSeconds % 24) * Math.PI / 12;
        output[0] = base[0]! + .1 * Math.sin(phase);
        output[1] = base[1]! + .012 * Math.sin(phase * 2);
        output[2] = base[2]! * (1 + .0125 * (1 - Math.cos(phase)));
    }
    return output;
}
