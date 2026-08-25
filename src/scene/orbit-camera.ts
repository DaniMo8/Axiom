/** AX-CAM-001 */
export function writeOrbitCamera(position: Float32Array, target: Float32Array, yaw: number, pitch: number, distance: number): Float32Array {
    if (position.length < 3 || target.length < 3 || position === target ||
        !Number.isFinite(yaw) || Math.abs(yaw) > 1e12 ||
        !Number.isFinite(pitch) || pitch < -Math.PI / 2 + 0.001 || pitch > Math.PI / 2 - 0.001 ||
        !Number.isFinite(distance) || distance < 0.05 || distance > 1e7 ||
        !Number.isFinite(target[0]) || !Number.isFinite(target[1]) || !Number.isFinite(target[2])) {
        throw new RangeError("invalid orbit camera inputs");
    }
    const horizontal = Math.cos(pitch) * distance;
    const x = target[0]! + Math.sin(yaw) * horizontal;
    const y = target[1]! + Math.sin(pitch) * distance;
    const z = target[2]! + Math.cos(yaw) * horizontal;
    position[0] = x;
    position[1] = y;
    position[2] = z;
    return position;
}
/** AX-CAM-002 */
export function panOrbitTarget(target: Float32Array,
yaw: number, pitch: number, distance: number, deltaX: number, deltaY: number, viewportHeight: number, verticalFov: number): Float32Array {
    if (target.length < 3 || !Number.isFinite(target[0]) || !Number.isFinite(target[1]) || !Number.isFinite(target[2])
        || !Number.isFinite(yaw) || Math.abs(yaw) > 1e12 || !Number.isFinite(pitch) || pitch <= -Math.PI / 2 || pitch >= Math.PI / 2 || !Number
        .isFinite(distance) || distance < .05 || distance > 1e7 || !Number.isFinite(deltaX) || !Number.isFinite(deltaY) || !Number.isFinite(viewportHeight)
        || viewportHeight < 1 || viewportHeight > 1e7 || !Number.isFinite(verticalFov) || verticalFov <= .01 || verticalFov >= Math.PI - .01)
        throw new RangeError("invalid orbit pan inputs");
    const scale = 2 * distance * Math.tan(verticalFov * .5) / viewportHeight, rightX
    = Math.cos(yaw), rightZ = -Math.sin(yaw), upX = -Math.sin(yaw) * Math.sin(pitch), upY = Math.cos(pitch), upZ = -Math.cos(yaw) * Math.sin(pitch);
    target[0] = Math.max(-100000, Math.min(100000, target[0]! - rightX * deltaX * scale + upX * deltaY * scale));
    target[1] = Math.max(-100000, Math.min(100000, target[1]! + upY * deltaY * scale));
    target[2] = Math.max(-100000, Math.min(100000, target[2]! - rightZ * deltaX * scale + upZ * deltaY * scale));
    return target;
}
