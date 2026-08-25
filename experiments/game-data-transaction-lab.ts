export interface LabModifier {
    readonly target: number;
    readonly operation: "add" | "multiply";
    readonly value: number;
    readonly priority: number;
    readonly source: number;
    readonly sequence: number;
}
export interface ModifierCacheResult {
    readonly targetCount: number;
    readonly modifierCount: number;
    readonly cacheBytes: number;
    readonly scanChecksum: number;
    readonly cachedChecksum: number;
    readonly scanMilliseconds: number;
    readonly cachedMilliseconds: number;
}
export interface ModifierChurnResult {
    readonly samples: number;
    readonly scanP99Milliseconds: number;
    readonly rebuildP99Milliseconds: number;
    readonly rebuildToScanRatio: number;
    readonly removalExact: boolean;
    readonly expiryExact: boolean;
    readonly adopted: boolean;
}
export interface LabChange {
    readonly owner: number;
    readonly key: number;
    readonly oldValue: number;
    readonly newValue: number;
}
export interface CoalescedChange {
    readonly owner: number;
    readonly key: number;
    readonly oldValue: number;
    readonly newValue: number;
}
export type ChangeBatch = {
    readonly kind: "changes";
    readonly records: readonly CoalescedChange[];
} | {
    readonly kind: "resync";
    readonly requiredRecords: number;
};
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function compareModifier(left: LabModifier, right: LabModifier): number {
    return left.priority - right.priority || left.source - right.source || left.sequence - right.sequence;
}
function validateModifier(modifier: LabModifier, targetCount: number): void {
    if (!Number.isSafeInteger(modifier.target) || modifier.target < 0 || modifier.target >= targetCount) {
        throw new RangeError("target");
    }
    if (modifier.operation !== "add" && modifier.operation !== "multiply")
        throw new TypeError("operation");
    if (!Number.isFinite(modifier.value))
        throw new RangeError("value");
    if (!Number.isSafeInteger(modifier.priority)
        || !Number.isSafeInteger(modifier.source)
        || !Number.isSafeInteger(modifier.sequence))
        throw new RangeError("order");
}
function reduceOrderedModifierList(base: number, modifiers: readonly LabModifier[]): number {
    let additive = 0;
    let multiplier = 1;
    for (const modifier of modifiers) {
        if (modifier.operation === "add")
            additive += modifier.value;
        else
            multiplier *= modifier.value;
    }
    return (base + additive) * multiplier;
}
export function reduceModifierControl(base: number, target: number, modifiers: readonly LabModifier[]): number {
    if (!Number.isFinite(base))
        throw new RangeError("base");
    const ordered = modifiers.filter((modifier) => modifier.target === target).slice().sort(compareModifier);
    return reduceOrderedModifierList(base, ordered);
}
export function buildModifierCache(targetCount: number, modifiers: readonly LabModifier[]): Float64Array {
    if (!Number.isSafeInteger(targetCount) || targetCount < 1 || targetCount > 1000000) {
        throw new RangeError("targetCount");
    }
    const ordered = modifiers.slice();
    for (const modifier of ordered)
        validateModifier(modifier, targetCount);
    ordered.sort((left, right) => left.target - right.target || compareModifier(left, right));
    const cache = new Float64Array(targetCount * 2);
    for (let target = 0; target < targetCount; target += 1)
        cache[target * 2 + 1] = 1;
    for (const modifier of ordered) {
        const offset = modifier.target * 2 + (modifier.operation === "add" ? 0 : 1);
        if (modifier.operation === "add")
            cache[offset] += modifier.value;
        else
            cache[offset] *= modifier.value;
    }
    return cache;
}
export function applyModifierCache(base: number, target: number, cache: Float64Array): number {
    if (!Number.isFinite(base))
        throw new RangeError("base");
    if (!Number.isSafeInteger(target) || target < 0 || target * 2 + 1 >= cache.length)
        throw new RangeError("target");
    return (base + cache[target * 2]!) * cache[target * 2 + 1]!;
}
export function measureModifierCache(targetCount = 1000, modifiersPerTarget = 8, rounds = 10): ModifierCacheResult {
    if (!Number.isSafeInteger(modifiersPerTarget) || modifiersPerTarget < 0 || modifiersPerTarget > 64) {
        throw new RangeError("modifiersPerTarget");
    }
    if (!Number.isSafeInteger(rounds) || rounds < 1 || rounds > 1000)
        throw new RangeError("rounds");
    const modifiers: LabModifier[] = [];
    const grouped: LabModifier[][] = Array.from({ length: targetCount }, () => []);
    for (let target = 0; target < targetCount; target += 1) {
        for (let index = 0; index < modifiersPerTarget; index += 1) {
            const modifier = Object.freeze({
                target,
                operation: index % 2 === 0 ? "add" as const : "multiply" as const,
                value: index % 2 === 0 ? 0.5 : 1.01,
                priority: index % 3,
                source: index,
                sequence: index
            });
            modifiers.push(modifier);
            grouped[target]!.push(modifier);
        }
        grouped[target]!.sort(compareModifier);
    }
    const cache = buildModifierCache(targetCount, modifiers);
    let scanChecksum = 0;
    const scanStart = nowMilliseconds();
    for (let round = 0; round < rounds; round += 1) {
        for (let target = 0; target < targetCount; target += 1) {
            scanChecksum += reduceOrderedModifierList(target, grouped[target]!);
        }
    }
    const scanMilliseconds = nowMilliseconds() - scanStart;
    let cachedChecksum = 0;
    const cachedStart = nowMilliseconds();
    for (let round = 0; round < rounds; round += 1) {
        for (let target = 0; target < targetCount; target += 1) {
            cachedChecksum += applyModifierCache(target, target, cache);
        }
    }
    const cachedMilliseconds = nowMilliseconds() - cachedStart;
    return Object.freeze({
        targetCount, modifierCount: modifiers.length, cacheBytes: cache.byteLength,
        scanChecksum, cachedChecksum, scanMilliseconds, cachedMilliseconds
    });
}
function percentile99(values: readonly number[]): number {
    return [...values].sort((left, right) => left - right)[Math.ceil(values.length * 0.99) - 1]!;
}
export function measureModifierChurn(samples = 100, modifiersPerTarget = 8): ModifierChurnResult {
    if (!Number.isSafeInteger(samples) || samples < 10 || samples > 10000)
        throw new RangeError("samples");
    if (!Number.isSafeInteger(modifiersPerTarget) || modifiersPerTarget < 1 || modifiersPerTarget > 64) {
        throw new RangeError("modifiersPerTarget");
    }
    const source: LabModifier[] = Array.from({ length: modifiersPerTarget }, (_, sequence) => ({
        target: 0,
        operation: sequence % 2 === 0 ? "add" as const : "multiply" as const,
        value: sequence % 2 === 0 ? 0.25 : 1.01,
        priority: sequence % 3,
        source: sequence,
        sequence
    }));
    const scanTimes: number[] = [];
    const rebuildTimes: number[] = [];
    let removalExact = true;
    let expiryExact = true;
    for (let sample = 0; sample < samples; sample += 1) {
        const removed = sample % modifiersPerTarget;
        const live = source.filter((_, index) => index !== removed);
        let started = nowMilliseconds();
        const control = reduceModifierControl(10, 0, live);
        scanTimes.push(nowMilliseconds() - started);
        started = nowMilliseconds();
        const cache = buildModifierCache(1, live);
        const cached = applyModifierCache(10, 0, cache);
        rebuildTimes.push(nowMilliseconds() - started);
        removalExact &&= Object.is(control, cached);
        const expired = source.filter(modifier => modifier.sequence > sample % modifiersPerTarget);
        expiryExact &&= Object.is(reduceModifierControl(10, 0, expired), applyModifierCache(10, 0, buildModifierCache(1, expired)));
    }
    const scanP99Milliseconds = percentile99(scanTimes);
    const rebuildP99Milliseconds = percentile99(rebuildTimes);
    const rebuildToScanRatio = scanP99Milliseconds === 0
        ? Number.POSITIVE_INFINITY
        : rebuildP99Milliseconds / scanP99Milliseconds;
    return Object.freeze({ samples, scanP99Milliseconds, rebuildP99Milliseconds,
        rebuildToScanRatio, removalExact, expiryExact,
        adopted: removalExact && expiryExact && rebuildP99Milliseconds <= scanP99Milliseconds });
}
export function coalesceCommittedChanges(changes: readonly LabChange[], capacity: number): ChangeBatch {
    if (!Number.isSafeInteger(capacity) || capacity < 0 || capacity > 1000000)
        throw new RangeError("capacity");
    const records: CoalescedChange[] = [];
    const indices = new Map<string, number>();
    for (const change of changes) {
        if (!Number.isSafeInteger(change.owner) || change.owner < 0
            || !Number.isSafeInteger(change.key) || change.key < 0)
            throw new RangeError("identity");
        if (!Number.isFinite(change.oldValue) || !Number.isFinite(change.newValue))
            throw new RangeError("value");
        const identity = `${change.owner}:${change.key}`;
        const existing = indices.get(identity);
        if (existing === undefined) {
            indices.set(identity, records.length);
            records.push({ owner: change.owner, key: change.key, oldValue: change.oldValue, newValue: change.newValue });
        }
        else {
            const previous = records[existing]!;
            if (!Object.is(previous.newValue, change.oldValue))
                throw new Error("noncontiguous change chain");
            records[existing] = {
                owner: previous.owner, key: previous.key,
                oldValue: previous.oldValue, newValue: change.newValue
            };
        }
    }
    if (records.length > capacity)
        return Object.freeze({ kind: "resync", requiredRecords: records.length });
    return Object.freeze({ kind: "changes", records: Object.freeze(records.map((record) => Object.freeze(record))) });
}
