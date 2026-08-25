export interface ResolutionController {
    readonly minimumScale: number;
    readonly maximumScale: number;
    readonly targetMs: number;
    readonly step: number;
    readonly overloadSamples: number;
    readonly headroomSamples: number;
    readonly cooldownSamples: number;
    scale: number;
    overloadStreak: number;
    headroomStreak: number;
    cooldown: number;
}
function quantizeScale(minimum: number, maximum: number, step: number, value: number): number {
    const steps = Math.round((value - minimum) / step);
    return Math.max(minimum, Math.min(maximum, minimum + steps * step));
}
/** AX-REN-001 */
export function createResolutionController(minimumScale: number, maximumScale: number, initialScale:
number, targetMs: number, step: number, overloadSamples: number, headroomSamples: number, cooldownSamples: number): ResolutionController {
    if (!Number.isFinite(minimumScale) || !Number.isFinite(maximumScale)
        || !Number.isFinite(initialScale) || minimumScale < .25 || maximumScale > 2 || minimumScale > initialScale || initialScale > maximumScale)
        throw new RangeError("invalid resolution scale range");
    if (!Number.isFinite(targetMs) || targetMs < 4 || targetMs > 100 || !Number.isFinite(step) || step <= 0 || step > maximumScale - minimumScale)
        throw new RangeError("invalid resolution timing configuration");
    if (!Number.isInteger(overloadSamples) || overloadSamples < 1 || overloadSamples > 60 || !Number.isInteger(headroomSamples)
        || headroomSamples < 2 || headroomSamples > 600 || !Number.isInteger(cooldownSamples) || cooldownSamples < 0 || cooldownSamples > 600)
        throw new RangeError("invalid resolution hysteresis configuration");
    return { minimumScale, maximumScale, targetMs, step, overloadSamples, headroomSamples,
        cooldownSamples, scale: quantizeScale(minimumScale, maximumScale, step, initialScale), overloadStreak: 0, headroomStreak: 0, cooldown: 0 };
}
/** AX-REN-002 */
export function updateResolutionController(controller: ResolutionController, frameP95Ms: number, gpuMs: number): number {
    if (!Number.isFinite(frameP95Ms)
        || frameP95Ms < 0 || frameP95Ms > 60000 || (!(Number.isNaN(gpuMs)) && (!Number.isFinite(gpuMs) || gpuMs < 0 || gpuMs > 60000)))
        throw new RangeError("invalid resolution timing sample");
    if (controller.cooldown > 0)
        controller.cooldown -= 1;
    const hasGpu = !Number.isNaN(gpuMs);
    const overloaded = frameP95Ms > controller.targetMs || (hasGpu && gpuMs > controller.targetMs);
    const headroom = frameP95Ms < controller.targetMs * .8 && (!hasGpu || gpuMs < controller.targetMs * .8);
    if (overloaded) {
        controller.overloadStreak += 1;
        controller.headroomStreak = 0;
    }
    else if (headroom) {
        controller.headroomStreak += 1;
        controller.overloadStreak = 0;
    }
    else {
        controller.overloadStreak = 0;
        controller.headroomStreak = 0;
    }
    if (controller.cooldown === 0 && controller.overloadStreak >= controller.overloadSamples) {
        controller.scale = quantizeScale(controller.minimumScale, controller.maximumScale, controller.step, controller.scale - controller.step);
        controller.overloadStreak = 0;
        controller.cooldown = controller.cooldownSamples;
    }
    else if (controller.cooldown === 0 && controller.headroomStreak >= controller.headroomSamples) {
        controller.scale = quantizeScale(controller.minimumScale, controller.maximumScale, controller.step, controller.scale + controller.step);
        controller.headroomStreak = 0;
        controller.cooldown = controller.cooldownSamples;
    }
    return controller.scale;
}
