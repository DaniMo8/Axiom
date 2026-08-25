import { submitSceneFrame } from "./scene-submission.ts";
import { destroySceneEngine, prepareSceneFrame, type SceneEngine } from "./scene-runtime.ts";
import { startSceneEngine, stopSceneEngine } from "./scene-lifecycle.ts";
function handoffError(primary: unknown, secondary: unknown[]): never {
    if (secondary.length === 0)
        throw primary;
    throw new AggregateError([primary, ...secondary], "scene handoff rollback failed");
}
/** AX-APP-062 */
export function commitSceneEngineReplacement(source: SceneEngine, target: SceneEngine, time: number): SceneEngine {
    if (source === null || target === null || typeof source !== "object" || typeof target !== "object")
        throw new TypeError("scene handoff owners are invalid");
    if (source === target)
        throw new TypeError("scene handoff owners must be distinct");
    if (source.canvas !== target.canvas)
        throw new TypeError("scene handoff canvas does not match");
    if (source.asset === target.asset)
        throw new TypeError("scene handoff assets must have distinct ownership");
    if (!Number.isFinite(time) || time < 0)
        throw new RangeError("scene handoff time is invalid");
    if (source.destroyed || target.destroyed)
        throw new Error("scene handoff owner is destroyed");
    if (target.running)
        throw new Error("scene handoff target must be stopped");
    if (target.contextLost)
        throw new Error("scene handoff target context is lost");
    const resumeSource = source.running;
    if (resumeSource)
        stopSceneEngine(source);
    try {
        prepareSceneFrame(target, time);
        submitSceneFrame(target, target.submissionResult);
    }
    catch (error) {
        const rollbackErrors: unknown[] = [];
        try {
            destroySceneEngine(target);
        }
        catch (cleanupError) {
            rollbackErrors.push(cleanupError);
        }
        if (resumeSource && !source.destroyed)
            try {
                startSceneEngine(source);
            }
            catch (restartError) {
                rollbackErrors.push(restartError);
            }
        handoffError(error, rollbackErrors);
    }
    if (resumeSource)
        startSceneEngine(target);
    try {
        destroySceneEngine(source);
    }
    catch (error) {
        const cleanupErrors: unknown[] = [];
        try {
            destroySceneEngine(target);
        }
        catch (cleanupError) {
            cleanupErrors.push(cleanupError);
        }
        handoffError(error, cleanupErrors);
    }
    return target;
}
