export type AuthoredCameraRigKind = "attached" | "boom" | "overhead";
export interface AuthoredCameraRigDefinition {
    readonly kind: AuthoredCameraRigKind;
    readonly distance: number;
    readonly height: number;
    readonly pitch: number;
    readonly clearance: number;
}
/** AX-CAM-006 */
export function writeAuthoredCameraRig(definition:
AuthoredCameraRigDefinition, targetX: number, targetY: number, targetZ: number, yaw: number, obstructionDistance: number, output: Float64Array): void {
    if (typeof definition !== "object" || definition === null || !Object.isFrozen(definition)
        || definition.kind !== "attached" && definition.kind !== "boom" && definition.kind !== "overhead"
        || !Number.isFinite(definition.distance) || definition.distance < 0 || definition.distance > 100000
        || !Number.isFinite(definition.height) || Math.abs(definition.height) > 100000
        || !Number.isFinite(definition.pitch) || definition.pitch <= -Math.PI / 2 || definition.pitch >= Math.PI / 2
        || !Number.isFinite(definition.clearance) || definition.clearance < 0 || definition.clearance > 10
        || ![targetX, targetY, targetZ, yaw].every(value => Number.isFinite(value) && Math.abs(value) <= 1e9)
        || !Number.isFinite(obstructionDistance) || obstructionDistance < 0 || obstructionDistance > 100000
        || !(output instanceof Float64Array) || output.length < 9)
        throw new RangeError("authored camera rig is invalid");
    let distance = definition.kind === "attached" ? 0 : definition.distance;
    if (definition.kind !== "attached" && obstructionDistance > 0)
        distance = Math.min(distance, Math.max(0, obstructionDistance - definition.clearance));
    const pitch = definition.kind === "overhead" ? -Math.abs(definition.pitch) : definition.pitch, horizontal = Math.cos(pitch) * distance, lookY = targetY
        + definition.height, x = targetX - Math.sin(yaw) * horizontal, y = lookY - Math.sin(pitch) * distance, z = targetZ - Math.cos(yaw) * horizontal;
    output.set([x, y, z, targetX, lookY, targetZ, yaw, pitch, distance], 0);
}
