export type AdvancedJointKind = "hinge" | "slider" | "motor";
export interface AdvancedJointStepRequest { readonly jointId: string; readonly kind: AdvancedJointKind; readonly position: number;
    readonly velocity: number; readonly minimumLimit: number; readonly maximumLimit: number; readonly motorSpeed: number;
    readonly maximumForce: number; readonly stepSeconds: number; }
export interface AdvancedJointStepReceipt { readonly jointId: string; readonly kind: AdvancedJointKind; readonly position: number;
    readonly velocity: number; readonly limited: boolean; }
const ID = /^[a-z][a-z0-9.-]{0,127}$/u;
/** AX-PHY-103 */
export function executeAdvancedJointStep(request: AdvancedJointStepRequest): AdvancedJointStepReceipt {
    if (!Object.isFrozen(request) || !ID.test(request.jointId) || !["hinge", "slider", "motor"].includes(request.kind)
        || !Number.isFinite(request.position) || !Number.isFinite(request.velocity) || !Number.isFinite(request.minimumLimit)
        || !Number.isFinite(request.maximumLimit) || request.minimumLimit > request.maximumLimit || !Number.isFinite(request.motorSpeed)
        || !Number.isFinite(request.maximumForce) || request.maximumForce < 0 || !Number.isFinite(request.stepSeconds)
        || request.stepSeconds <= 0 || request.stepSeconds > .25) throw new RangeError("advanced joint step is invalid");
    const drivenVelocity = request.kind === "motor" ? request.motorSpeed : request.velocity;
    const maximumDelta = request.maximumForce === 0 ? Number.POSITIVE_INFINITY : request.maximumForce * request.stepSeconds;
    const desiredDelta = Math.max(-maximumDelta, Math.min(maximumDelta, drivenVelocity * request.stepSeconds));
    const unbounded = request.position + desiredDelta;
    const position = Math.max(request.minimumLimit, Math.min(request.maximumLimit, unbounded));
    return Object.freeze({ jointId: request.jointId, kind: request.kind, position,
        velocity: position === unbounded ? drivenVelocity : 0, limited: position !== unbounded });
}
