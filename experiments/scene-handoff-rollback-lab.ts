export type HandoffFailureStage = "load" | "cancelLoading" | "validate" | "cancelReady" | "commit" | "firstTick" | "cleanup" | null;
export interface HandoffResult {
    readonly publishedScene: number;
    readonly globalFlags: number;
    readonly sourceAlive: boolean;
    readonly targetAlive: boolean;
    readonly rolledBack: boolean;
    readonly cleanupPending: boolean;
    readonly peakBytes: number;
    readonly allowedPeakBytes: number;
}
export function simulateSceneHandoff(failureStage: HandoffFailureStage, sourceBytes = 100, targetBytes = 90): HandoffResult {
    if (!Number.isSafeInteger(sourceBytes) || sourceBytes < 1 || sourceBytes > 1000000000) {
        throw new RangeError("sourceBytes");
    }
    if (!Number.isSafeInteger(targetBytes) || targetBytes < 1 || targetBytes > 1000000000) {
        throw new RangeError("targetBytes");
    }
    if (failureStage !== null && failureStage !== "load" && failureStage !== "validate"
        && failureStage !== "cancelLoading" && failureStage !== "cancelReady"
        && failureStage !== "commit" && failureStage !== "firstTick"
        && failureStage !== "cleanup") {
        throw new RangeError("failureStage");
    }
    const allowedPeakBytes = sourceBytes + targetBytes + Math.ceil((sourceBytes + targetBytes) * 0.1);
    let publishedScene = 1;
    let globalFlags = 0b0011;
    let sourceAlive = true;
    let targetAlive = false;
    let rolledBack = false;
    let cleanupPending = false;
    let peakBytes = sourceBytes;
    if (failureStage === "load") {
        return Object.freeze({
            publishedScene, globalFlags, sourceAlive, targetAlive,
            rolledBack: true, cleanupPending, peakBytes, allowedPeakBytes
        });
    }
    targetAlive = true;
    peakBytes = sourceBytes + targetBytes;
    if (failureStage === "cancelLoading" || failureStage === "validate"
        || failureStage === "cancelReady") {
        targetAlive = false;
        return Object.freeze({
            publishedScene, globalFlags, sourceAlive, targetAlive,
            rolledBack: true, cleanupPending, peakBytes, allowedPeakBytes
        });
    }
    const sourceSnapshot = publishedScene;
    const globalSnapshot = globalFlags;
    publishedScene = 2;
    globalFlags |= 0b0100;
    if (failureStage === "commit" || failureStage === "firstTick") {
        publishedScene = sourceSnapshot;
        globalFlags = globalSnapshot;
        targetAlive = false;
        rolledBack = true;
    }
    else if (failureStage === "cleanup") {
        cleanupPending = true;
    }
    else {
        sourceAlive = false;
    }
    return Object.freeze({
        publishedScene, globalFlags, sourceAlive, targetAlive,
        rolledBack, cleanupPending, peakBytes, allowedPeakBytes
    });
}
export function verifyAllHandoffFailures(): boolean {
    for (const stage of [
        "load", "cancelLoading", "validate", "cancelReady", "commit", "firstTick"
    ] as const) {
        const result = simulateSceneHandoff(stage);
        if (!result.rolledBack || result.publishedScene !== 1 || result.globalFlags !== 0b0011
            || !result.sourceAlive || result.targetAlive || result.cleanupPending
            || result.peakBytes > result.allowedPeakBytes) {
            return false;
        }
    }
    const success = simulateSceneHandoff(null);
    return success.publishedScene === 2 && success.globalFlags === 0b0111
        && !success.sourceAlive && success.targetAlive && !success.rolledBack
        && !success.cleanupPending && success.peakBytes <= success.allowedPeakBytes;
}
