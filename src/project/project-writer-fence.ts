const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const ownerTokenPattern = /^[0-9a-f]{32}$/;
export interface ProjectWriterFence {
    readonly projectId: string;
    readonly ownerToken: string;
    readonly epoch: number;
    readonly expiresAt: number;
}
export type ProjectFenceCompareAndSwap = (projectId: string, expected: ProjectWriterFence | null, next: ProjectWriterFence) => Promise<boolean>;
export type ProjectFenceAcquisition = Readonly<{
    writable: true;
    fence: ProjectWriterFence;
} | {
    writable: false;
    fence: null;
}>;
function fenceInteger(value: unknown, label: string, minimum: number, maximum: number): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum || value > maximum)
        throw new RangeError(`${label} is invalid`);
    return value;
}
function string(value: unknown, label: string, pattern: RegExp): string {
    if (typeof value !== "string" || !pattern.test(value))
        throw new TypeError(`${label} is invalid`);
    return value;
}
function fenceLease(value: unknown, projectId: string): ProjectWriterFence | null {
    if (value === null)
        return null;
    if (typeof value !== "object" || Array.isArray(value)
        || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
        || Object.getOwnPropertySymbols(value).length !== 0)
        throw new TypeError("lease must be a plain object");
    const descriptors = Object.getOwnPropertyDescriptors(value), keys = Object.keys(value).sort();
    const expected = ["epoch", "expiresAt", "ownerToken", "projectId"];
    if (keys.length !== expected.length || keys.some((key, index) => key !== expected[index])
        || Object.values(descriptors).some(entry => !("value" in entry) || !entry.enumerable))
        throw new TypeError("lease fields are invalid");
    const source = value as Record<string, unknown>;
    if (string(source["projectId"], "lease.projectId", uuidV7) !== projectId)
        throw new TypeError("lease belongs to another project");
    return Object.freeze({ projectId, ownerToken: string(source["ownerToken"], "lease.ownerToken", ownerTokenPattern),
        epoch: fenceInteger(source["epoch"], "lease.epoch", 1, Number.MAX_SAFE_INTEGER),
        expiresAt: fenceInteger(source["expiresAt"], "lease.expiresAt", 0, Number.MAX_SAFE_INTEGER) });
}
/** AX-PRJ-013 */
export async function acquireProjectWriterFence(projectIdValue: string, currentLease: unknown,
ownerTokenValue: string, nowMs: number, leaseDurationMs: number, compareAndSwap: ProjectFenceCompareAndSwap): Promise<ProjectFenceAcquisition> {
    const projectId = string(projectIdValue, "projectId", uuidV7), ownerToken = string(ownerTokenValue, "ownerToken", ownerTokenPattern);
    const now = fenceInteger(nowMs, "nowMs", 0, Number.MAX_SAFE_INTEGER);
    const duration = fenceInteger(leaseDurationMs, "leaseDurationMs", 1000, 30000);
    if (typeof compareAndSwap !== "function" || duration > Number.MAX_SAFE_INTEGER - now)
        throw new TypeError("fence dependency or expiry is invalid");
    const prior = fenceLease(currentLease, projectId);
    if (prior !== null && prior.ownerToken !== ownerToken && prior.expiresAt > now)
        return Object.freeze({ writable: false, fence: null });
    const epoch = prior === null ? 1 : prior.ownerToken === ownerToken ? prior.epoch
        : fenceInteger(prior.epoch + 1, "next epoch", 1, Number.MAX_SAFE_INTEGER);
    const next = Object.freeze({ projectId, ownerToken, epoch, expiresAt: now + duration });
    const acquired = await compareAndSwap(projectId, prior, next);
    if (typeof acquired !== "boolean")
        throw new TypeError("fence compare-and-swap result is invalid");
    return acquired ? Object.freeze({ writable: true, fence: next }) : Object.freeze({ writable: false, fence: null });
}
