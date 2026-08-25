export type AsyncHandoffScenario = "success" | "cancelBeforeLoad"
| "cancelAfterLoad" | "staleCompletion" | "firstTickFailure" | "cleanupFailure" | "cleanupRetry" | "lowMemorySuccess" | "lowMemoryFailure";
export interface AsyncHandoffResult {
    readonly scenario: AsyncHandoffScenario;
    readonly publishedScene: number;
    readonly globalFlags: number;
    readonly sourceAlive: boolean;
    readonly targetAlive: boolean;
    readonly reloadTokenAlive: boolean;
    readonly staleResultsDiscarded: number;
    readonly releases: number;
    readonly duplicateReleases: number;
    readonly cleanupPending: boolean;
    readonly peakBytes: number;
    readonly budgetBytes: number;
    readonly sourceHash: number;
    readonly restoredHash: number;
}
interface Owner {
    bytes: number;
    alive: boolean;
}
export async function simulateAsyncSceneHandoff(scenario:
AsyncHandoffScenario, sourceBytes = 100, targetBytes = 90, budgetBytes = 220): Promise<AsyncHandoffResult> {
    const scenarios: readonly AsyncHandoffScenario[] = ["success", "cancelBeforeLoad", "cancelAfterLoad",
        "staleCompletion", "firstTickFailure", "cleanupFailure", "cleanupRetry",
        "lowMemorySuccess", "lowMemoryFailure"];
    if (!scenarios.includes(scenario))
        throw new RangeError("scenario");
    for (const [label, value] of [["sourceBytes", sourceBytes], ["targetBytes", targetBytes], ["budgetBytes", budgetBytes]] as const) {
        if (!Number.isSafeInteger(value) || value < 1 || value > 1000000000)
            throw new RangeError(label);
    }
    let publishedScene = 1, globalFlags = 0b0011, generation = 1;
    const source: Owner = { bytes: sourceBytes, alive: true };
    const target: Owner = { bytes: targetBytes, alive: false };
    const token: Owner = { bytes: Math.max(16, Math.ceil(sourceBytes * 0.05)), alive: false };
    let liveBytes = sourceBytes, peakBytes = liveBytes, releases = 0, duplicateReleases = 0;
    let staleResultsDiscarded = 0, cleanupPending = false;
    const sourceHash = Math.imul(sourceBytes ^ 0xa710, 16777619) >>> 0;
    let restoredHash = sourceHash;
    const allocate = (owner: Owner): void => {
        if (!owner.alive) {
            owner.alive = true;
            liveBytes += owner.bytes;
            peakBytes = Math.max(peakBytes, liveBytes);
        }
    };
    const release = (owner: Owner): void => {
        if (!owner.alive) {
            duplicateReleases += 1;
            return;
        }
        owner.alive = false;
        liveBytes -= owner.bytes;
        releases += 1;
    };
    const lowMemory = scenario === "lowMemorySuccess" || scenario === "lowMemoryFailure";
    if (lowMemory) {
        allocate(token);
        release(source);
    }
    const requestGeneration = generation;
    if (scenario === "cancelBeforeLoad")
        generation += 1;
    await Promise.resolve();
    allocate(target);
    if (requestGeneration !== generation) {
        staleResultsDiscarded += 1;
        release(target);
        return Object.freeze({ scenario, publishedScene, globalFlags, sourceAlive: source.alive,
            targetAlive: target.alive, reloadTokenAlive: token.alive, staleResultsDiscarded,
            releases, duplicateReleases, cleanupPending, peakBytes, budgetBytes, sourceHash, restoredHash });
    }
    if (scenario === "cancelAfterLoad" || scenario === "staleCompletion") {
        generation += 1;
        await Promise.resolve();
        staleResultsDiscarded += 1;
        release(target);
        return Object.freeze({ scenario, publishedScene, globalFlags, sourceAlive: source.alive,
            targetAlive: target.alive, reloadTokenAlive: token.alive, staleResultsDiscarded,
            releases, duplicateReleases, cleanupPending, peakBytes, budgetBytes, sourceHash, restoredHash });
    }
    publishedScene = 2;
    globalFlags = 0b0111;
    await Promise.resolve();
    if (scenario === "firstTickFailure" || scenario === "lowMemoryFailure") {
        publishedScene = 1;
        globalFlags = 0b0011;
        release(target);
        if (!source.alive) {
            allocate(source);
            restoredHash = sourceHash;
        }
        if (token.alive)
            release(token);
    }
    else if (scenario === "cleanupFailure" || scenario === "cleanupRetry") {
        cleanupPending = true;
        if (scenario === "cleanupRetry") {
            await Promise.resolve();
            release(source);
            cleanupPending = false;
        }
    }
    else {
        if (source.alive)
            release(source);
        if (token.alive)
            release(token);
    }
    return Object.freeze({ scenario, publishedScene, globalFlags, sourceAlive: source.alive,
        targetAlive: target.alive, reloadTokenAlive: token.alive, staleResultsDiscarded,
        releases, duplicateReleases, cleanupPending, peakBytes, budgetBytes, sourceHash, restoredHash });
}
export interface AsyncHandoffMatrix {
    readonly scenarios: number;
    readonly exact: boolean;
    readonly bounded: boolean;
    readonly staleResultsDiscarded: number;
    readonly duplicateReleases: number;
}
export async function measureAsyncHandoffMatrix(): Promise<AsyncHandoffMatrix> {
    const scenarios: readonly AsyncHandoffScenario[] = ["success", "cancelBeforeLoad", "cancelAfterLoad",
        "staleCompletion", "firstTickFailure", "cleanupFailure", "cleanupRetry",
        "lowMemorySuccess", "lowMemoryFailure"];
    const results: AsyncHandoffResult[] = [];
    for (const scenario of scenarios) {
        const lowMemory = scenario === "lowMemorySuccess" || scenario === "lowMemoryFailure";
        results.push(await simulateAsyncSceneHandoff(scenario, 100, 90, lowMemory ? 120 : 220));
    }
    const exact = results.every(result => {
        if (result.scenario === "success" || result.scenario === "cleanupFailure" || result.scenario === "cleanupRetry"
            || result.scenario === "lowMemorySuccess")
            return result.publishedScene === 2 && result.globalFlags === 0b0111;
        return result.publishedScene === 1 && result.globalFlags === 0b0011
            && result.sourceAlive && result.restoredHash === result.sourceHash;
    });
    return Object.freeze({ scenarios: results.length, exact,
        bounded: results.every(result => result.peakBytes <= result.budgetBytes),
        staleResultsDiscarded: results.reduce((sum, result) => sum + result.staleResultsDiscarded, 0),
        duplicateReleases: results.reduce((sum, result) => sum + result.duplicateReleases, 0) });
}
