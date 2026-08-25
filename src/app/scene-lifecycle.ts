import type { SceneEngine } from "./scene-runtime.ts";
/** AX-APP-014 */
export function startSceneEngine(engine: SceneEngine): void {
    if (engine.destroyed)
        throw new Error("cannot start destroyed engine");
    if (!engine.running) {
        engine.running = true;
        engine.previous = NaN;
        engine.simulationClock.previousTimestampMs = Number.NaN;
        engine.simulationClock.accumulatorSeconds = 0;
        engine.frame = requestAnimationFrame(engine.onFrame);
    }
}
/** AX-APP-015 */
export function stopSceneEngine(engine: SceneEngine): void {
    if (engine.running) {
        engine.running = false;
        cancelAnimationFrame(engine.frame);
        engine.frame = 0;
    }
}
/** AX-APP-018 */
export function testSceneContextRecovery(engine: SceneEngine, delayMs: number): boolean {
    if (!Number.isInteger(delayMs) || delayMs < 0 || delayMs > 5000)
        throw new RangeError("invalid restore delay");
    if (engine.destroyed || engine.contextLost)
        return false;
    const extension = engine.gl.getExtension("WEBGL_lose_context");
    if (extension === null)
        return false;
    extension.loseContext();
    setTimeout(() => extension.restoreContext(), delayMs);
    return true;
}
