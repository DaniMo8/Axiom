export interface ControllerIntentMapping {
    readonly moveOffset: number;
    readonly lookOffset: number;
    readonly jumpOffset: number;
    readonly interactOffset: number;
    readonly moveSpeed: number;
    readonly lookSensitivity: number;
}
export interface ControllerIntent {
    readonly moveX: number;
    readonly moveZ: number;
    readonly lookYaw: number;
    readonly lookPitch: number;
    readonly jump: boolean;
    readonly interact: boolean;
}
function exact(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value) && Object.isFrozen(value)
        && Object.keys(value).sort().join("\0") === "interactOffset\0jumpOffset\0lookOffset\0lookSensitivity\0moveOffset\0moveSpeed";
}
function canonical(value: number): number {
    const result = Math.fround(value);
    return Object.is(result, -0) ? 0 : result;
}
/** AX-CTL-001 */
export function composeControllerIntent(mapping:
ControllerIntentMapping, values: Float32Array, cameraYaw: number, deltaSeconds: number, grounded: boolean): ControllerIntent {
    if (!exact(mapping) || !(values instanceof Float32Array) || !Number.isFinite(cameraYaw) || Math.abs(cameraYaw) > 1e12
        || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0 || deltaSeconds > 1 || typeof grounded !== "boolean"
        || !Number.isFinite(mapping.moveSpeed) || mapping.moveSpeed <= 0 || mapping.moveSpeed > 100
        || !Number.isFinite(mapping.lookSensitivity) || mapping.lookSensitivity <= 0 || mapping.lookSensitivity > 20)
        throw new RangeError("controller intent input is invalid");
    const offsets = [mapping.moveOffset, mapping.moveOffset + 1, mapping.lookOffset, mapping.lookOffset + 1,
        mapping.jumpOffset, mapping.interactOffset];
    if (offsets.some(offset => !Number.isInteger(offset) || offset < 0 || offset >= values.length) || new Set(offsets).size !== offsets.length)
        throw new RangeError("controller intent offsets are invalid");
    for (const value of values)
        if (!Number.isFinite(value) || value < -1 || value > 1)
            throw new RangeError("controller semantic value is invalid");
    let localX = values[mapping.moveOffset]!, localZ = values[mapping.moveOffset + 1]!;
    const magnitude = Math.hypot(localX, localZ);
    if (magnitude > 1) {
        localX /= magnitude;
        localZ /= magnitude;
    }
    const distance = mapping.moveSpeed * deltaSeconds, sine = Math.sin(cameraYaw), cosine = Math.cos(cameraYaw);
    return Object.freeze({ moveX: canonical((localX * cosine + localZ * sine) * distance),
        moveZ: canonical((-localX * sine + localZ * cosine) * distance),
        lookYaw: canonical(values[mapping.lookOffset]! * mapping.lookSensitivity * deltaSeconds),
        lookPitch: canonical(values[mapping.lookOffset + 1]! * mapping.lookSensitivity * deltaSeconds),
        jump: grounded && values[mapping.jumpOffset]! >= .5, interact: values[mapping.interactOffset]! >= .5 });
}
