export interface ExperimentCanonicalLimits {
    readonly maximumDepth: number;
    readonly maximumNodes: number;
    readonly maximumStringCodeUnits: number;
    readonly maximumOutputBytes: number;
}
declare const process: {
    readonly argv: readonly string[];
};
export interface ExperimentRecord {
    readonly revision: number;
    readonly previousHash: string;
    readonly payload: unknown;
    readonly payloadHash: string;
}
export interface ExperimentRecovery {
    readonly revision: number;
    readonly verifiedCount: number;
    readonly quarantinedCount: number;
    readonly finalHash: string;
}
export interface ExperimentReport {
    readonly uuidCount: number;
    readonly uuidUnique: boolean;
    readonly uuidOrdered: boolean;
    readonly canonicalVariants: number;
    readonly canonicalInvariant: boolean;
    readonly injectedCrashStages: number;
    readonly crashAtomic: boolean;
    readonly corruptionCases: number;
    readonly corruptionQuarantined: boolean;
    readonly elapsedMilliseconds: number;
}
/** Research-only M20 identity experiment. */
export function experimentUuidV7(timestampMs: number, sequence: number, entropy: Uint8Array): string {
    if (!Number.isSafeInteger(timestampMs) || timestampMs < 0 || timestampMs > 281474976710655
        || !Number.isInteger(sequence) || sequence < 0 || sequence > 4095 || !(entropy instanceof Uint8Array) || entropy.length !== 8)
        throw new RangeError("UUIDv7 experiment input is invalid");
    const bytes = new Uint8Array(16);
    let timestamp = timestampMs;
    for (let index = 5; index >= 0; index -= 1) {
        bytes[index] = timestamp % 256;
        timestamp = Math.floor(timestamp / 256);
    }
    bytes[6] = 0x70 | sequence >>> 8;
    bytes[7] = sequence & 255;
    bytes.set(entropy, 8);
    bytes[8] = (bytes[8]! & 0x3f) | 0x80;
    const hex = [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
/** Research-only M20 canonicalization experiment. */
export function experimentCanonicalize(value: unknown, limits: ExperimentCanonicalLimits): string {
    if (!Number.isSafeInteger(limits.maximumDepth) || limits.maximumDepth < 1 || !Number.isSafeInteger(limits.maximumNodes)
        || limits.maximumNodes < 1 || !Number.isSafeInteger(limits.maximumStringCodeUnits) || limits.maximumStringCodeUnits < 1
        || !Number.isSafeInteger(limits.maximumOutputBytes) || limits.maximumOutputBytes < 2)
        throw new RangeError("canonical limits are invalid");
    let nodes = 0;
    const active = new Set<object>();
    const encode = (entry: unknown, depth: number): string => {
        nodes += 1;
        if (nodes > limits.maximumNodes || depth > limits.maximumDepth)
            throw new RangeError("canonical structure limit exceeded");
        if (entry === null || typeof entry === "boolean")
            return String(entry);
        if (typeof entry === "string") {
            if (entry.length > limits.maximumStringCodeUnits)
                throw new RangeError("canonical string limit exceeded");
            return JSON.stringify(entry);
        }
        if (typeof entry === "number") {
            if (!Number.isFinite(entry))
                throw new RangeError("canonical number must be finite");
            return Object.is(entry, -0) ? "0" : JSON.stringify(entry);
        }
        if (typeof entry !== "object" || entry === undefined)
            throw new TypeError("unsupported canonical value");
        if (active.has(entry))
            throw new TypeError("canonical value is cyclic");
        active.add(entry);
        let result: string;
        if (Array.isArray(entry)) {
            if (Object.keys(entry).length !== entry.length)
                throw new TypeError("canonical arrays must be dense");
            result = `[${entry.map(item => encode(item, depth + 1)).join(",")}]`;
        }
        else {
            if (Object.getPrototypeOf(entry) !== Object.prototype && Object.getPrototypeOf(entry) !== null)
                throw new TypeError("canonical object must be plain");
            const fields = Object.keys(entry).sort().map(key => {
                const fieldValue = (entry as Record<string, unknown>)[key];
                return `${encode(key, depth + 1)}:${encode(fieldValue, depth + 1)}`;
            });
            result = `{${fields.join(",")}}`;
        }
        active.delete(entry);
        return result;
    };
    const output = encode(value, 1);
    if (new TextEncoder().encode(output).byteLength > limits.maximumOutputBytes)
        throw new RangeError("canonical byte limit exceeded");
    return output;
}
function experimentHash(text: string): string {
    let value = 2166136261;
    for (let index = 0; index < text.length; index += 1)
        value = Math.imul(value ^ text.charCodeAt(index), 16777619) >>> 0;
    return value.toString(16).padStart(8, "0");
}
/** Research-only M20 recovery experiment. */
export function experimentRecoverCheckpoint(records: readonly ExperimentRecord[]): ExperimentRecovery {
    if (!Array.isArray(records) || records.length > 1000000)
        throw new RangeError("recovery record count is invalid");
    let revision = 0, previousHash = "00000000", verifiedCount = 0;
    for (const record of records) {
        if (!Number.isSafeInteger(record.revision) || record.revision !== revision + 1 || record.previousHash !== previousHash)
            break;
        let canonical: string;
        try {
            canonical = experimentCanonicalize(record.payload, { maximumDepth: 128, maximumNodes: 4000000,
                maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 });
        }
        catch {
            break;
        }
        if (experimentHash(canonical) !== record.payloadHash)
            break;
        revision = record.revision;
        previousHash = record.payloadHash;
        verifiedCount += 1;
    }
    return { revision, verifiedCount, quarantinedCount: records.length - verifiedCount, finalHash: previousHash };
}
/** Research-only M20 experiment runner. */
export function runProjectPersistenceLab(): ExperimentReport {
    const started = performance.now(), uuidCount = 1000000, ids = new Set<string>();
    let previous = "", uuidOrdered = true;
    for (let index = 0; index < uuidCount; index += 1) {
        const entropy = new Uint8Array(8);
        let seed = (index * 2654435761) >>> 0;
        for (let byte = 0; byte < 8; byte += 1) {
            seed = Math.imul(seed ^ seed >>> 16, 2246822507) >>> 0;
            entropy[byte] = seed & 255;
        }
        const id = experimentUuidV7(1700000000000 + Math.floor(index / 4096), index % 4096, entropy);
        if (id <= previous)
            uuidOrdered = false;
        ids.add(id);
        previous = id;
    }
    const variants = [{ z: 3, a: [1, -0, "x"] }, { a: [1, 0, "x"], z: 3 }, Object.assign(Object.create(null), { z: 3, a: [1, 0, "x"] })];
    const limits = { maximumDepth: 128, maximumNodes: 1000, maximumStringCodeUnits: 1000, maximumOutputBytes: 10000 };
    const canonical = variants.map(value => experimentCanonicalize(value, limits));
    const records: ExperimentRecord[] = [];
    let prior = "00000000";
    for (let revision = 1; revision <= 32; revision += 1) {
        const payload = { revision, values: [revision, revision * 2] };
        const payloadHash = experimentHash(experimentCanonicalize(payload, limits));
        records.push({ revision, previousHash: prior, payload, payloadHash });
        prior = payloadHash;
    }
    let crashAtomic = true;
    for (let stage = 0; stage <= records.length; stage += 1) {
        const result = experimentRecoverCheckpoint(records.slice(0, stage));
        if (result.revision !== stage || result.quarantinedCount !== 0)
            crashAtomic = false;
    }
    let corruptionQuarantined = true, corruptionCases = 0;
    for (let index = 0; index < records.length; index += 1) {
        const corrupt = records.map(record => ({ ...record }));
        corrupt[index] = { ...corrupt[index]!, payloadHash: "ffffffff" };
        const result = experimentRecoverCheckpoint(corrupt);
        corruptionCases += 1;
        if (result.verifiedCount !== index || result.quarantinedCount !== records.length - index)
            corruptionQuarantined = false;
    }
    const report = { uuidCount, uuidUnique: ids.size === uuidCount, uuidOrdered, canonicalVariants: canonical.length,
        canonicalInvariant: new Set(canonical).size === 1, injectedCrashStages: records.length + 1, crashAtomic,
        corruptionCases, corruptionQuarantined, elapsedMilliseconds: performance.now() - started };
    if (!report.uuidUnique || !report.uuidOrdered || !report.canonicalInvariant || !report.crashAtomic || !report.corruptionQuarantined)
        throw new Error("project persistence experiment invariant failed");
    return report;
}
if (process.argv[1]?.endsWith("project-persistence-lab.ts"))
    console.log(JSON.stringify(runProjectPersistenceLab(), null, 2));
