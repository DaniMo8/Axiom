export type AssetResidencyStage = "gpu" | "cpu" | "source";
export interface AssetResidentRecord {
    readonly assetId: string;
    readonly stage: AssetResidencyStage;
    readonly bytes: number;
    readonly rebuildMicroseconds: number;
    readonly pinned: boolean;
    readonly referenceCount: number;
}
export interface AssetResidencySnapshotRecord extends AssetResidentRecord {
    readonly lastUseGeneration: number;
}
export interface AssetResidencySnapshot {
    readonly generation: number;
    readonly retainedBytes: number;
    readonly records: readonly AssetResidencySnapshotRecord[];
}
export interface AssetResidencySweepReport {
    readonly releasedCount: number;
    readonly releasedBytes: number;
    readonly releaseFailures: number;
    readonly budgetSatisfied: boolean;
}
export interface AssetResidencyReleaseReport {
    readonly releasedBytes: number;
    readonly releaseFailed: boolean;
}
export interface AssetResidencyManager {
    readonly entryCount: number;
    readonly retainedBytes: number;
    readonly evictionCount: number;
    readonly releaseFailureCount: number;
    readonly generation: number;
    readonly lowWatermarkBytes: number;
    readonly highWatermarkBytes: number;
    readonly maximumReleasesPerSweep: number;
    readonly closed: boolean;
}
interface ResidentState {
    readonly assetId: string;
    readonly stage: AssetResidencyStage;
    readonly bytes: number;
    readonly rebuildMicroseconds: number;
    pinned: boolean;
    referenceCount: number;
    readonly key: string;
    readonly release: () => void;
    lastUseGeneration: number;
}
interface ResidencyState {
    readonly maximumEntries: number;
    readonly lowWatermarkBytes: number;
    readonly highWatermarkBytes: number;
    readonly maximumReleasesPerSweep: number;
    readonly entries: Map<string, ResidentState>;
    retainedBytes: number;
    evictionCount: number;
    releaseFailureCount: number;
    generation: number;
    pressure: boolean;
    busy: boolean;
    closed: boolean;
}
const residencyStates = new WeakMap<AssetResidencyManager, ResidencyState>();
const RESIDENCY_ID = /^[0-9a-f]{32}$/u;
const STAGE_ORDER: Readonly<Record<AssetResidencyStage, number>> = Object.freeze({ gpu: 0, cpu: 1, source: 2 });
function requireAssetResidencyManager(manager: AssetResidencyManager): ResidencyState {
    const state = residencyStates.get(manager);
    if (state === undefined || !Object.isFrozen(manager) || state.closed || state.busy) {
        throw new TypeError("asset residency manager is closed, busy, or foreign");
    }
    return state;
}
function copyAssetResidentRecord(input: AssetResidentRecord): AssetResidentRecord {
    if (input === null || typeof input !== "object" || Object.getPrototypeOf(input) !== Object.prototype || !Object.isFrozen(input)) {
        throw new TypeError("asset resident record must be a frozen plain object");
    }
    for (const field of ["assetId", "stage", "bytes", "rebuildMicroseconds", "pinned", "referenceCount"] as const) {
        const descriptor = Object.getOwnPropertyDescriptor(input, field);
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError("asset resident fields must be data properties");
    }
    const { assetId, stage, bytes, rebuildMicroseconds, pinned, referenceCount } = input;
    if (typeof assetId !== "string" || !RESIDENCY_ID.test(assetId) || !(stage in STAGE_ORDER)
        || !Number.isSafeInteger(bytes) || bytes < 1 || bytes > 1073741824
        || !Number.isSafeInteger(rebuildMicroseconds) || rebuildMicroseconds < 0 || rebuildMicroseconds > 3600000000
        || typeof pinned !== "boolean" || !Number.isInteger(referenceCount) || referenceCount < 0 || referenceCount > 65535) {
        throw new RangeError("asset resident metadata is invalid");
    }
    return Object.freeze({ assetId, stage, bytes, rebuildMicroseconds, pinned, referenceCount });
}
function selectAssetResidencyVictim(state: ResidencyState): ResidentState | undefined {
    let victim: ResidentState | undefined;
    for (const candidate of state.entries.values()) {
        if (candidate.pinned || candidate.referenceCount > 0)
            continue;
        if (victim === undefined || STAGE_ORDER[candidate.stage] < STAGE_ORDER[victim.stage]
            || STAGE_ORDER[candidate.stage] === STAGE_ORDER[victim.stage]
                && (candidate.lastUseGeneration < victim.lastUseGeneration
                    || candidate.lastUseGeneration === victim.lastUseGeneration && candidate.assetId < victim.assetId))
            victim = candidate;
    }
    return victim;
}
/** AX-ADB-021 */
export function createAssetResidencyManager(maximumEntries:
number, lowWatermarkBytes: number, highWatermarkBytes: number, maximumReleasesPerSweep: number): AssetResidencyManager {
    if (!Number.isInteger(maximumEntries) || maximumEntries < 1 || maximumEntries > 12288
        || !Number.isSafeInteger(lowWatermarkBytes) || !Number.isSafeInteger(highWatermarkBytes)
        || lowWatermarkBytes < 1 || lowWatermarkBytes >= highWatermarkBytes || highWatermarkBytes > 1073741824
        || !Number.isInteger(maximumReleasesPerSweep) || maximumReleasesPerSweep < 1 || maximumReleasesPerSweep > 256) {
        throw new RangeError("asset residency limits are invalid");
    }
    const state: ResidencyState = { maximumEntries, lowWatermarkBytes, highWatermarkBytes, maximumReleasesPerSweep,
        entries: new Map(), retainedBytes: 0, evictionCount: 0, releaseFailureCount: 0, generation: 0,
        pressure: false, busy: false, closed: false };
    let facade: AssetResidencyManager;
    facade = Object.freeze(Object.defineProperties({}, {
        entryCount: { enumerable: true, get: () => state.closed ? 0 : state.entries.size },
        retainedBytes: { enumerable: true, get: () => state.closed ? 0 : state.retainedBytes },
        evictionCount: { enumerable: true, get: () => state.evictionCount },
        releaseFailureCount: { enumerable: true, get: () => state.releaseFailureCount },
        generation: { enumerable: true, get: () => state.closed ? 0 : state.generation },
        lowWatermarkBytes: { enumerable: true, value: lowWatermarkBytes }, highWatermarkBytes: { enumerable: true, value: highWatermarkBytes },
        maximumReleasesPerSweep: { enumerable: true, value: maximumReleasesPerSweep }, closed: { enumerable: true, get: () => state.closed },
    })) as AssetResidencyManager;
    residencyStates.set(facade, state);
    return facade;
}
/** AX-ADB-022 */
export function adoptAssetResident(manager: AssetResidencyManager, input: AssetResidentRecord, release: () => void): void {
    const state = requireAssetResidencyManager(manager), record = copyAssetResidentRecord(input);
    if (typeof release !== "function")
        throw new TypeError("asset resident release callback is invalid");
    const key = `${record.assetId}:${record.stage}`;
    if (state.entries.has(key) || state.entries.size >= state.maximumEntries || record.bytes > 1073741824 - state.retainedBytes
        || state.generation >= Number.MAX_SAFE_INTEGER)
        throw new RangeError("asset residency adoption exceeds ownership limits");
    state.generation += 1;
    state.entries.set(key, { ...record, key, release, lastUseGeneration: state.generation });
    state.retainedBytes += record.bytes;
}
/** AX-ADB-023 */
export function touchAssetResident(manager: AssetResidencyManager, assetId: string, stage: AssetResidencyStage): number {
    const state = requireAssetResidencyManager(manager);
    if (typeof assetId !== "string" || !RESIDENCY_ID.test(assetId) || !(stage in STAGE_ORDER)
        || state.generation >= Number.MAX_SAFE_INTEGER)
        throw new RangeError("asset residency touch is invalid");
    const entry = state.entries.get(`${assetId}:${stage}`);
    if (entry === undefined)
        throw new RangeError("asset resident owner is missing");
    state.generation += 1;
    entry.lastUseGeneration = state.generation;
    return state.generation;
}
/** AX-ADB-024 */
export function setAssetResidentProtection(manager:
AssetResidencyManager, assetId: string, stage: AssetResidencyStage, pinned: boolean, referenceCount: number): void {
    const state = requireAssetResidencyManager(manager);
    if (typeof assetId !== "string" || !RESIDENCY_ID.test(assetId) || !(stage in STAGE_ORDER) || typeof pinned !== "boolean"
        || !Number.isInteger(referenceCount) || referenceCount < 0 || referenceCount > 65535) {
        throw new RangeError("asset resident protection is invalid");
    }
    const entry = state.entries.get(`${assetId}:${stage}`);
    if (entry === undefined)
        throw new RangeError("asset resident owner is missing");
    entry.pinned = pinned;
    entry.referenceCount = referenceCount;
}
/** AX-ADB-025 */
export function sweepAssetResidency(manager: AssetResidencyManager): AssetResidencySweepReport {
    const state = requireAssetResidencyManager(manager);
    if (!state.pressure && state.retainedBytes <= state.highWatermarkBytes) {
        return Object.freeze({ releasedCount: 0, releasedBytes: 0, releaseFailures: 0, budgetSatisfied: true });
    }
    state.pressure = true;
    state.busy = true;
    let releasedCount = 0, releasedBytes = 0, releaseFailures = 0;
    try {
        while (state.retainedBytes > state.lowWatermarkBytes && releasedCount < state.maximumReleasesPerSweep) {
            const victim = selectAssetResidencyVictim(state);
            if (victim === undefined)
                break;
            state.entries.delete(victim.key);
            state.retainedBytes -= victim.bytes;
            state.evictionCount += 1;
            releasedCount += 1;
            releasedBytes += victim.bytes;
            try {
                victim.release();
            }
            catch {
                releaseFailures += 1;
                state.releaseFailureCount += 1;
            }
        }
    }
    finally {
        state.busy = false;
        state.pressure = state.retainedBytes > state.lowWatermarkBytes;
    }
    return Object.freeze({ releasedCount, releasedBytes, releaseFailures, budgetSatisfied: state.retainedBytes <= state.lowWatermarkBytes });
}
/** AX-ADB-026 */
export function readAssetResidencySnapshot(manager: AssetResidencyManager): AssetResidencySnapshot {
    const state = requireAssetResidencyManager(manager);
    const records = Array.from(state.entries.values()).sort((left, right) => STAGE_ORDER[left.stage] - STAGE_ORDER[right.stage]
        || left.assetId.localeCompare(right.assetId)).map((entry) => Object.freeze({ assetId: entry.assetId, stage: entry.stage,
        bytes: entry.bytes, rebuildMicroseconds: entry.rebuildMicroseconds, pinned: entry.pinned,
        referenceCount: entry.referenceCount, lastUseGeneration: entry.lastUseGeneration }));
    return Object.freeze({ generation: state.generation, retainedBytes: state.retainedBytes, records: Object.freeze(records) });
}
/** AX-ADB-031 */
export function releaseAssetResident(manager: AssetResidencyManager, assetId: string, stage: AssetResidencyStage): AssetResidencyReleaseReport {
    const state = requireAssetResidencyManager(manager);
    if (typeof assetId !== "string" || !RESIDENCY_ID.test(assetId) || !(stage in STAGE_ORDER)) {
        throw new RangeError("asset resident release key is invalid");
    }
    const key = `${assetId}:${stage}`, entry = state.entries.get(key);
    if (entry === undefined)
        throw new RangeError("asset resident owner is missing");
    state.entries.delete(key);
    state.retainedBytes -= entry.bytes;
    state.busy = true;
    let releaseFailed = false;
    try {
        entry.release();
    }
    catch {
        releaseFailed = true;
        state.releaseFailureCount += 1;
    }
    finally {
        state.busy = false;
    }
    return Object.freeze({ releasedBytes: entry.bytes, releaseFailed });
}
/** AX-ADB-027 */
export function destroyAssetResidencyManager(manager: AssetResidencyManager): void {
    const state = residencyStates.get(manager);
    if (state === undefined || !Object.isFrozen(manager) || state.busy)
        throw new TypeError("asset residency manager is busy or foreign");
    if (state.closed)
        return;
    state.busy = true;
    const entries = Array.from(state.entries.values()).sort((left, right) => STAGE_ORDER[left.stage] - STAGE_ORDER[right.stage]
        || left.assetId.localeCompare(right.assetId));
    state.entries.clear();
    state.retainedBytes = 0;
    state.generation = 0;
    state.pressure = false;
    for (const entry of entries)
        try {
            entry.release();
        }
        catch {
            state.releaseFailureCount += 1;
        }
    state.busy = false;
    state.closed = true;
}
