export type ConditionDigest = (bytes: Uint8Array) => number;
export interface InternedConditions {
    readonly bytes: Uint8Array;
    readonly offsets: Uint32Array;
    readonly ruleCondition: Uint32Array;
    readonly uniqueCount: number;
    readonly collisionComparisons: number;
}
function defaultDigest(bytes: Uint8Array): number {
    let digest = 0x811c9dc5;
    for (const byte of bytes)
        digest = Math.imul(digest ^ byte, 0x01000193) >>> 0;
    return digest;
}
function equalRecord(flat: Uint8Array, offset: number, candidate: Uint8Array): boolean {
    if (flat.length - offset < candidate.length)
        return false;
    for (let index = 0; index < candidate.length; index += 1) {
        if (flat[offset + index] !== candidate[index])
            return false;
    }
    return true;
}
export function compileInternedConditions(records: readonly Uint8Array[], conditionBytes: number, digest: ConditionDigest = defaultDigest): InternedConditions {
    if (!Number.isSafeInteger(conditionBytes) || conditionBytes < 1 || conditionBytes > 4096)
        throw new RangeError("conditionBytes");
    if (records.length > 2000000)
        throw new RangeError("recordCount");
    const buckets = new Map<number, number[]>();
    const unique: Uint8Array[] = [];
    const ruleCondition = new Uint32Array(records.length);
    let collisionComparisons = 0;
    for (let rule = 0; rule < records.length; rule += 1) {
        const record = records[rule]!;
        if (!(record instanceof Uint8Array) || record.length !== conditionBytes)
            throw new RangeError("condition record");
        const key = digest(record) >>> 0;
        const candidates = buckets.get(key) ?? [];
        let selected = -1;
        for (const candidate of candidates) {
            collisionComparisons += 1;
            if (equalRecord(unique[candidate]!, 0, record)) {
                selected = candidate;
                break;
            }
        }
        if (selected < 0) {
            selected = unique.length;
            unique.push(record.slice());
            candidates.push(selected);
            buckets.set(key, candidates);
        }
        ruleCondition[rule] = selected;
    }
    const bytes = new Uint8Array(unique.length * conditionBytes);
    const offsets = new Uint32Array(unique.length + 1);
    for (let index = 0; index < unique.length; index += 1) {
        const offset = index * conditionBytes;
        bytes.set(unique[index]!, offset);
        offsets[index] = offset;
    }
    offsets[unique.length] = bytes.length;
    return Object.freeze({ bytes, offsets, ruleCondition, uniqueCount: unique.length, collisionComparisons });
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
export interface ConditionCompileMeasurement {
    readonly ruleCount: number;
    readonly uniqueCount: number;
    readonly copyMilliseconds: number;
    readonly internMilliseconds: number;
    readonly compileRatio: number;
    readonly savedFraction: number;
    readonly exactReferences: boolean;
    readonly collisionGuardExact: boolean;
    readonly adopted: boolean;
}
export function measureConditionCompile(ruleCount = 1000000, uniqueCount = 1000, conditionBytes = 32): ConditionCompileMeasurement {
    if (!Number.isSafeInteger(ruleCount) || ruleCount < 1 || ruleCount > 2000000)
        throw new RangeError("ruleCount");
    if (!Number.isSafeInteger(uniqueCount) || uniqueCount < 1 || uniqueCount > ruleCount)
        throw new RangeError("uniqueCount");
    const unique = Array.from({ length: uniqueCount }, (_, id) => {
        const bytes = new Uint8Array(conditionBytes);
        for (let index = 0; index < conditionBytes; index += 1)
            bytes[index] = (id * 31 + index * 17) & 255;
        bytes[0] = id & 255;
        bytes[1] = id >>> 8;
        return bytes;
    });
    const records = Array.from({ length: ruleCount }, (_, rule) => unique[rule % uniqueCount]!);
    let started = nowMilliseconds();
    const copied = new Uint8Array(ruleCount * conditionBytes);
    for (let rule = 0; rule < ruleCount; rule += 1)
        copied.set(records[rule]!, rule * conditionBytes);
    const copyMilliseconds = nowMilliseconds() - started;
    started = nowMilliseconds();
    const interned = compileInternedConditions(records, conditionBytes);
    const internMilliseconds = nowMilliseconds() - started;
    const exactReferences = interned.ruleCondition.every((id, rule) => id === rule % uniqueCount);
    const collisionProbe = compileInternedConditions(unique.slice(0, Math.min(32, unique.length)), conditionBytes, () => 1);
    const collisionGuardExact = collisionProbe.uniqueCount === Math.min(32, unique.length);
    const internedBytes = interned.bytes.byteLength + interned.offsets.byteLength + interned.ruleCondition.byteLength;
    const savedFraction = 1 - internedBytes / copied.byteLength;
    const compileRatio = copyMilliseconds === 0 ? Number.POSITIVE_INFINITY : internMilliseconds / copyMilliseconds;
    return Object.freeze({ ruleCount, uniqueCount: interned.uniqueCount, copyMilliseconds, internMilliseconds,
        compileRatio, savedFraction, exactReferences, collisionGuardExact,
        adopted: savedFraction >= 0.3 && compileRatio <= 1.5 && exactReferences && collisionGuardExact });
}
export interface TypedTraceMeasurement {
    readonly capacity: number;
    readonly bookkeepingBytes: number;
    readonly bytesPerRecord: number;
    readonly parentExact: boolean;
    readonly truncationExplicit: boolean;
    readonly adopted: boolean;
}
export function measureTypedCausalTrace(capacity = 65536): TypedTraceMeasurement {
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 1000000)
        throw new RangeError("capacity");
    const sequence = new Uint32Array(capacity);
    const parent = new Int32Array(capacity);
    const triggerAndFlags = new Uint32Array(capacity);
    for (let index = 0; index < capacity; index += 1) {
        sequence[index] = index;
        parent[index] = index === 0 ? -1 : index - 1;
        triggerAndFlags[index] = (index & 16777215) | (index === capacity - 1 ? 2147483648 : 0);
    }
    const parentExact = parent.every((value, index) => value === (index === 0 ? -1 : index - 1));
    const truncationExplicit = (triggerAndFlags[capacity - 1]! & 2147483648) !== 0;
    const bookkeepingBytes = sequence.byteLength + parent.byteLength + triggerAndFlags.byteLength;
    const bytesPerRecord = bookkeepingBytes / capacity;
    return Object.freeze({ capacity, bookkeepingBytes, bytesPerRecord, parentExact, truncationExplicit,
        adopted: bytesPerRecord <= 16 && parentExact && truncationExplicit });
}
