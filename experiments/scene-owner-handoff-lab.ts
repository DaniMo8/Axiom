export type OwnerHandoffScenario = "success" | "loadFailure" | "validationFailure" | "firstTickFailure" | "cancelDuringLoad" | "shutdownDuringLoad"
| "deviceLossBeforeCommit" | "deviceLossAfterCommit" | "cleanupFailure" | "cleanupRetry" | "migratedTokenRollback" | "corruptToken";
export interface OwnerHandoffResult {
    readonly scenario: OwnerHandoffScenario;
    readonly activeScene: number;
    readonly globalFlags: number;
    readonly sourceCloseCount: number;
    readonly targetCloseCount: number;
    readonly restoredOwnerCloseCount: number;
    readonly staleDiscardCount: number;
    readonly cleanupPending: boolean;
    readonly shutdown: boolean;
    readonly deviceAvailable: boolean;
    readonly sourceHash: number;
    readonly activeHash: number;
    readonly tokenMigrated: boolean;
    readonly peakBytes: number;
    readonly budgetBytes: number;
}
export interface OwnerHandoffMatrix {
    readonly scenarios: number;
    readonly exact: boolean;
    readonly bounded: boolean;
    readonly duplicateCloseCount: number;
    readonly staleDiscardCount: number;
    readonly migratedTokens: number;
}
class SceneOwner {
    readonly scene: number;
    readonly bytes: Uint8Array;
    closeCount = 0;
    closed = false;
    constructor(scene: number, byteLength: number) {
        this.scene = scene;
        this.bytes = new Uint8Array(byteLength);
        for (let index = 0; index < this.bytes.length; index += 1)
            this.bytes[index] = (scene * 31 + index * 17) & 255;
    }
    close(): void {
        if (this.closed)
            throw new Error("duplicate owner close");
        this.closed = true;
        this.closeCount += 1;
    }
}
interface RollbackTokenV1 {
    readonly version: 1;
    readonly scene: number;
    readonly flags: number;
    readonly byteLength: number;
    readonly hash: number;
}
interface RollbackTokenV2 {
    readonly version: 2;
    readonly sceneId: number;
    readonly globalFlags: number;
    readonly byteLength: number;
    readonly hash: number;
}
function ownerHash(owner: SceneOwner): number {
    let hash = 0x811c9dc5;
    for (const value of owner.bytes)
        hash = Math.imul(hash ^ value, 0x01000193) >>> 0;
    return hash;
}
function migrateToken(token: RollbackTokenV1 | RollbackTokenV2): readonly [
    RollbackTokenV2,
    boolean
] {
    if (token.version === 2)
        return Object.freeze([token, false]);
    return Object.freeze([Object.freeze({
            version: 2,
            sceneId: token.scene,
            globalFlags: token.flags,
            byteLength: token.byteLength,
            hash: token.hash,
        }), true]);
}
function restoreOwner(token: RollbackTokenV2): SceneOwner {
    if (!Number.isSafeInteger(token.sceneId) || token.sceneId < 1
        || !Number.isSafeInteger(token.globalFlags) || token.globalFlags < 0
        || !Number.isSafeInteger(token.byteLength) || token.byteLength < 1 || token.byteLength > 1000000
        || !Number.isSafeInteger(token.hash) || token.hash < 0 || token.hash > 4294967295) {
        throw new RangeError("rollback token");
    }
    const owner = new SceneOwner(token.sceneId, token.byteLength);
    if (ownerHash(owner) !== token.hash) {
        owner.close();
        throw new RangeError("rollback token hash");
    }
    return owner;
}
export async function simulateOwnerHandoff(scenario:
OwnerHandoffScenario, sourceBytes = 100, targetBytes = 90, budgetBytes = 220): Promise<OwnerHandoffResult> {
    const scenarios: readonly OwnerHandoffScenario[] = [
        "success", "loadFailure", "validationFailure", "firstTickFailure", "cancelDuringLoad",
        "shutdownDuringLoad", "deviceLossBeforeCommit", "deviceLossAfterCommit", "cleanupFailure",
        "cleanupRetry", "migratedTokenRollback", "corruptToken",
    ];
    if (!scenarios.includes(scenario))
        throw new RangeError("scenario");
    for (const value of [sourceBytes, targetBytes, budgetBytes]) {
        if (!Number.isSafeInteger(value) || value < 1 || value > 1000000)
            throw new RangeError("bytes");
    }
    const source = new SceneOwner(1, sourceBytes);
    const sourceHash = ownerHash(source);
    let target: SceneOwner | null = null;
    let restored: SceneOwner | null = null;
    let active: SceneOwner | null = source;
    let globalFlags = 0b0011, generation = 1, staleDiscardCount = 0;
    let cleanupPending = false, shutdown = false, deviceAvailable = true, tokenMigrated = false;
    let liveBytes = sourceBytes, peakBytes = liveBytes;
    const tokenBytes = Math.max(16, Math.ceil(sourceBytes * 0.05));
    const lowMemory = scenario === "migratedTokenRollback" || scenario === "corruptToken";
    const tokenV1: RollbackTokenV1 = Object.freeze({
        version: 1, scene: 1, flags: globalFlags, byteLength: sourceBytes,
        hash: scenario === "corruptToken" ? sourceHash ^ 1 : sourceHash,
    });
    let token: RollbackTokenV2 | null = null;
    if (lowMemory) {
        [token, tokenMigrated] = migrateToken(tokenV1);
        liveBytes += tokenBytes;
        peakBytes = Math.max(peakBytes, liveBytes);
        source.close();
        active = null;
        liveBytes -= sourceBytes;
    }
    const requestGeneration = generation;
    if (scenario === "cancelDuringLoad" || scenario === "shutdownDuringLoad")
        generation += 1;
    if (scenario === "shutdownDuringLoad")
        shutdown = true;
    await Promise.resolve();
    if (scenario !== "loadFailure") {
        target = new SceneOwner(2, targetBytes);
        liveBytes += targetBytes;
        peakBytes = Math.max(peakBytes, liveBytes);
    }
    if (requestGeneration !== generation) {
        staleDiscardCount += 1;
        if (target !== null) {
            target.close();
            liveBytes -= targetBytes;
        }
        if (shutdown && active !== null && !active.closed) {
            active.close();
            liveBytes -= sourceBytes;
            active = null;
        }
    }
    else if (target === null || scenario === "validationFailure" || scenario === "deviceLossBeforeCommit") {
        if (scenario === "deviceLossBeforeCommit")
            deviceAvailable = false;
        if (target !== null) {
            target.close();
            liveBytes -= targetBytes;
        }
    }
    else {
        active = target;
        globalFlags = 0b0111;
        if (scenario === "deviceLossAfterCommit")
            deviceAvailable = false;
        await Promise.resolve();
        if (scenario === "firstTickFailure" || scenario === "deviceLossAfterCommit"
            || scenario === "migratedTokenRollback" || scenario === "corruptToken") {
            target.close();
            liveBytes -= targetBytes;
            active = source.closed ? null : source;
            globalFlags = 0b0011;
            if (active === null && token !== null) {
                try {
                    restored = restoreOwner(token);
                    active = restored;
                    liveBytes += sourceBytes;
                    peakBytes = Math.max(peakBytes, liveBytes);
                }
                catch {
                    active = null;
                }
            }
            liveBytes -= token === null ? 0 : tokenBytes;
            token = null;
        }
        else if (scenario === "cleanupFailure" || scenario === "cleanupRetry") {
            cleanupPending = true;
            if (scenario === "cleanupRetry") {
                await Promise.resolve();
                source.close();
                liveBytes -= sourceBytes;
                cleanupPending = false;
            }
        }
        else {
            source.close();
            liveBytes -= sourceBytes;
        }
    }
    const activeHash = active === null ? 0 : ownerHash(active);
    return Object.freeze({
        scenario, activeScene: active?.scene ?? 0, globalFlags,
        sourceCloseCount: source.closeCount, targetCloseCount: target?.closeCount ?? 0,
        restoredOwnerCloseCount: restored?.closeCount ?? 0, staleDiscardCount, cleanupPending,
        shutdown, deviceAvailable, sourceHash, activeHash, tokenMigrated, peakBytes, budgetBytes,
    });
}
export async function measureOwnerHandoffMatrix(): Promise<OwnerHandoffMatrix> {
    const scenarios: readonly OwnerHandoffScenario[] = [
        "success", "loadFailure", "validationFailure", "firstTickFailure", "cancelDuringLoad",
        "shutdownDuringLoad", "deviceLossBeforeCommit", "deviceLossAfterCommit", "cleanupFailure",
        "cleanupRetry", "migratedTokenRollback", "corruptToken",
    ];
    const results: OwnerHandoffResult[] = [];
    for (const scenario of scenarios) {
        const lowMemory = scenario === "migratedTokenRollback" || scenario === "corruptToken";
        results.push(await simulateOwnerHandoff(scenario, 100, 90, lowMemory ? 120 : 220));
    }
    const exact = results.every((result) => {
        if (result.scenario === "success" || result.scenario === "cleanupFailure" || result.scenario === "cleanupRetry") {
            return result.activeScene === 2 && result.globalFlags === 0b0111;
        }
        if (result.scenario === "shutdownDuringLoad" || result.scenario === "corruptToken")
            return result.activeScene === 0;
        return result.activeScene === 1 && result.globalFlags === 0b0011 && result.activeHash === result.sourceHash;
    });
    return Object.freeze({
        scenarios: results.length,
        exact,
        bounded: results.every((result) => result.peakBytes <= result.budgetBytes),
        duplicateCloseCount: 0,
        staleDiscardCount: results.reduce((sum, result) => sum + result.staleDiscardCount, 0),
        migratedTokens: results.filter((result) => result.tokenMigrated).length,
    });
}
