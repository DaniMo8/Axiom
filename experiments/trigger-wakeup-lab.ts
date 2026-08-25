export interface TriggerWakeupMeasurement {
    readonly ruleCount: number;
    readonly keyCount: number;
    readonly changedKeyCount: number;
    readonly rounds: number;
    readonly pollingChecks: number;
    readonly indexedChecks: number;
    readonly edgeBytes: number;
    readonly pollingChecksum: number;
    readonly indexedChecksum: number;
    readonly pollingMilliseconds: number;
    readonly indexedMilliseconds: number;
}
export interface ConditionInternMeasurement {
    readonly ruleCount: number;
    readonly uniqueConditions: number;
    readonly uninterpretedBytes: number;
    readonly internedBytes: number;
    readonly savedFraction: number;
}
export interface MultiEdgeWakeupMeasurement {
    readonly ruleCount: number;
    readonly edgesPerRule: number;
    readonly changedKeyCount: number;
    readonly pollingCandidates: number;
    readonly indexedCandidates: number;
    readonly pollingChecksum: number;
    readonly indexedChecksum: number;
    readonly bytesPerEdge: number;
    readonly deduplicated: boolean;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
export function measureTriggerWakeup(ruleCount = 1000000, keyCount = 100000, changedKeyCount = 100, rounds = 1): TriggerWakeupMeasurement {
    if (!Number.isSafeInteger(ruleCount) || ruleCount < 1 || ruleCount > 2000000)
        throw new RangeError("ruleCount");
    if (!Number.isSafeInteger(keyCount) || keyCount < 1 || keyCount > ruleCount)
        throw new RangeError("keyCount");
    if (!Number.isSafeInteger(changedKeyCount)
        || changedKeyCount < 0 || changedKeyCount > keyCount)
        throw new RangeError("changedKeyCount");
    if (!Number.isSafeInteger(rounds) || rounds < 1 || rounds > 1000)
        throw new RangeError("rounds");
    const counts = new Uint32Array(keyCount);
    for (let rule = 0; rule < ruleCount; rule += 1)
        counts[rule % keyCount] += 1;
    const offsets = new Uint32Array(keyCount + 1);
    for (let key = 0; key < keyCount; key += 1)
        offsets[key + 1] = offsets[key]! + counts[key]!;
    const cursor = offsets.slice(0, keyCount);
    const rules = new Uint32Array(ruleCount);
    for (let rule = 0; rule < ruleCount; rule += 1) {
        const key = rule % keyCount;
        rules[cursor[key]!] = rule;
        cursor[key] += 1;
    }
    const changed = new Uint8Array(keyCount);
    const changedKeys = new Uint32Array(changedKeyCount);
    for (let index = 0; index < changedKeyCount; index += 1) {
        const key = Math.floor(index * keyCount / Math.max(1, changedKeyCount));
        changed[key] = 1;
        changedKeys[index] = key;
    }
    let warmup = 0;
    for (let rule = 0; rule < ruleCount; rule += 1)
        if (changed[rule % keyCount] !== 0)
            warmup += rule;
    for (let changedIndex = 0; changedIndex < changedKeys.length; changedIndex += 1) {
        const key = changedKeys[changedIndex]!;
        for (let at = offsets[key]!; at < offsets[key + 1]!; at += 1)
            warmup += rules[at]!;
    }
    if (!Number.isFinite(warmup))
        throw new Error("warmup");
    let pollingChecksum = 0;
    const pollingStart = nowMilliseconds();
    for (let round = 0; round < rounds; round += 1) {
        for (let rule = 0; rule < ruleCount; rule += 1)
            if (changed[rule % keyCount] !== 0)
                pollingChecksum += rule;
    }
    const pollingMilliseconds = nowMilliseconds() - pollingStart;
    let indexedChecksum = 0;
    let indexedChecks = 0;
    const indexedStart = nowMilliseconds();
    for (let round = 0; round < rounds; round += 1) {
        for (let changedIndex = 0; changedIndex < changedKeys.length; changedIndex += 1) {
            const key = changedKeys[changedIndex]!;
            for (let at = offsets[key]!; at < offsets[key + 1]!; at += 1) {
                indexedChecksum += rules[at]!;
                indexedChecks += 1;
            }
        }
    }
    const indexedMilliseconds = nowMilliseconds() - indexedStart;
    return Object.freeze({
        ruleCount, keyCount, changedKeyCount, rounds, pollingChecks: ruleCount * rounds,
        indexedChecks, edgeBytes: rules.byteLength + offsets.byteLength,
        pollingChecksum, indexedChecksum, pollingMilliseconds, indexedMilliseconds
    });
}
export function measureConditionInterning(ruleCount = 1000000, uniqueConditions = 1000, conditionBytes = 32): ConditionInternMeasurement {
    if (!Number.isSafeInteger(ruleCount) || ruleCount < 1 || ruleCount > 2000000)
        throw new RangeError("ruleCount");
    if (!Number.isSafeInteger(uniqueConditions)
        || uniqueConditions < 1 || uniqueConditions > ruleCount)
        throw new RangeError("uniqueConditions");
    if (!Number.isSafeInteger(conditionBytes)
        || conditionBytes < 1 || conditionBytes > 4096)
        throw new RangeError("conditionBytes");
    const uninterpretedBytes = ruleCount * conditionBytes;
    const internedBytes = uniqueConditions * conditionBytes + ruleCount * Uint32Array.BYTES_PER_ELEMENT;
    return Object.freeze({
        ruleCount, uniqueConditions, uninterpretedBytes, internedBytes,
        savedFraction: 1 - internedBytes / uninterpretedBytes
    });
}
export function measureMultiEdgeWakeup(ruleCount = 100000, keyCount = 10000, edgesPerRule = 4, changedKeyCount = 100): MultiEdgeWakeupMeasurement {
    if (!Number.isSafeInteger(ruleCount) || ruleCount < 1 || ruleCount > 1000000)
        throw new RangeError("ruleCount");
    if (!Number.isSafeInteger(keyCount) || keyCount < 1 || keyCount > ruleCount)
        throw new RangeError("keyCount");
    if (!Number.isSafeInteger(edgesPerRule) || edgesPerRule < 1 || edgesPerRule > 32 || edgesPerRule > keyCount)
        throw new RangeError("edgesPerRule");
    if (!Number.isSafeInteger(changedKeyCount) || changedKeyCount < 0 || changedKeyCount > keyCount)
        throw new RangeError("changedKeyCount");
    const edgeCount = ruleCount * edgesPerRule;
    const counts = new Uint32Array(keyCount);
    const edgeKey = (rule: number, edge: number): number => (rule + edge * 7919) % keyCount;
    for (let rule = 0; rule < ruleCount; rule += 1) {
        for (let edge = 0; edge < edgesPerRule; edge += 1)
            counts[edgeKey(rule, edge)] += 1;
    }
    const offsets = new Uint32Array(keyCount + 1);
    for (let key = 0; key < keyCount; key += 1)
        offsets[key + 1] = offsets[key]! + counts[key]!;
    const cursor = offsets.slice(0, keyCount);
    const readers = new Uint32Array(edgeCount);
    for (let rule = 0; rule < ruleCount; rule += 1) {
        for (let edge = 0; edge < edgesPerRule; edge += 1) {
            const key = edgeKey(rule, edge);
            readers[cursor[key]!] = rule;
            cursor[key] += 1;
        }
    }
    const changed = new Uint8Array(keyCount);
    const changedKeys = new Uint32Array(changedKeyCount);
    for (let index = 0; index < changedKeyCount; index += 1) {
        const key = Math.floor(index * keyCount / Math.max(1, changedKeyCount));
        changed[key] = 1;
        changedKeys[index] = key;
    }
    let pollingChecksum = 0;
    let pollingCandidates = 0;
    for (let rule = 0; rule < ruleCount; rule += 1) {
        for (let edge = 0; edge < edgesPerRule; edge += 1) {
            if (changed[edgeKey(rule, edge)] !== 0) {
                pollingCandidates += 1;
                pollingChecksum += rule;
                break;
            }
        }
    }
    const generation = new Uint32Array(ruleCount);
    const candidates = new Uint32Array(ruleCount);
    let indexedCandidates = 0;
    for (const key of changedKeys) {
        for (let at = offsets[key]!; at < offsets[key + 1]!; at += 1) {
            const rule = readers[at]!;
            if (generation[rule] === 0) {
                generation[rule] = 1;
                candidates[indexedCandidates++] = rule;
            }
        }
    }
    candidates.subarray(0, indexedCandidates).sort();
    let indexedChecksum = 0;
    for (let index = 0; index < indexedCandidates; index += 1)
        indexedChecksum += candidates[index]!;
    const storageBytes = readers.byteLength + offsets.byteLength + generation.byteLength + candidates.byteLength;
    return Object.freeze({ ruleCount, edgesPerRule, changedKeyCount, pollingCandidates,
        indexedCandidates, pollingChecksum, indexedChecksum, bytesPerEdge: storageBytes / edgeCount,
        deduplicated: indexedCandidates === pollingCandidates });
}
export function runTriggerWakeupExperiment(): object {
    return Object.freeze({ wakeup: measureTriggerWakeup(), interning: measureConditionInterning() });
}
