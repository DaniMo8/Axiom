export type AssetValidationOutcome = "valid" | "warning" | "invalid";
export interface AssetValidationDiagnostic {
    readonly code: string;
    readonly message: string;
}
export interface AssetValidationEvidenceRecord {
    readonly assetId: string;
    readonly sourceHash: string;
    readonly artifactKey: string;
    readonly validatorId: string;
    readonly validatorVersion: string;
    readonly outcome: AssetValidationOutcome;
    readonly diagnostics: readonly AssetValidationDiagnostic[];
}
export interface AssetValidationEvidenceSnapshot {
    readonly revision: number;
    readonly records: readonly AssetValidationEvidenceRecord[];
}
export interface AssetValidationEvidenceAuthority {
    readonly revision: number;
    readonly recordCount: number;
    readonly closed: boolean;
}
export interface AssetValidationEvidenceReceipt {
    readonly revision: number;
    readonly changedAssetIds: readonly string[];
}
interface State {
    revision: number;
    records: Map<string, AssetValidationEvidenceRecord>;
    current: Map<string, AssetValidationEvidenceRecord>;
    closed: boolean;
}
const states = new WeakMap<AssetValidationEvidenceAuthority, State>(), ID = /^[0-9a-f]{32}$/u, HASH = /^[0-9a-f]{64}$/u,
VALIDATOR = /^AX-[A-Z]{3}-[0-9]{3}$/u, VERSION = /^(?:0|[1-9][0-9]{0,8})(?:\.(?:0|[1-9][0-9]{0,8})){0,2}$/u, CODE = /^[A-Z][A-Z0-9_]{0,63}$/u,
CONTROL = /[\u0000-\u001f\u007f-\u009f]/u, SURROGATE = /[\ud800-\udfff]/u, MAX_RECORDS = 16384, MAX_ENCODED_BYTES = 16777216;
const compareAscii = (left: string, right: string): number => left < right ? -1 : left > right ? 1 : 0;
function requireAuthority(authority: AssetValidationEvidenceAuthority): State {
    const state = states.get(authority);
    if (state === undefined || state.closed || !Object.isFrozen(authority))
        throw new TypeError("Asset validation evidence authority is closed or foreign");
    return state;
}
function recordKey(record: Pick<AssetValidationEvidenceRecord, "assetId" | "sourceHash" | "artifactKey" | "validatorId" | "validatorVersion">): string {
    return `${record.assetId}:${record.sourceHash}:${record.artifactKey}:${record.validatorId}:${record.validatorVersion}`;
}
function queryKey(record: Pick<AssetValidationEvidenceRecord, "assetId" | "sourceHash" | "artifactKey">): string {
    return `${record.assetId}:${record.sourceHash}:${record.artifactKey}`;
}
function dataValues(value: object, fields: readonly string[], label: string): Record<string, unknown> {
    const output: Record<string, unknown> = {};
    for (const field of fields) {
        const descriptor = Object.getOwnPropertyDescriptor(value, field);
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError(`${label} accessors are forbidden`);
        output[field] = descriptor.value;
    }
    return output;
}
function denseFrozenArray(value: unknown, maximum: number, label: string): readonly unknown[] {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || !Object.isFrozen(value) || value.length > maximum)
        throw new RangeError(`${label} is invalid`);
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || key !== "length" && !/^(?:0|[1-9][0-9]*)$/u.test(key)
        || typeof key === "string" && key !== "length" && Number(key) >= value.length))
        throw new RangeError(`${label} has extra properties`);
    const owned: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError(`${label} accessors or holes are forbidden`);
        owned.push(descriptor.value);
    }
    return Object.freeze(owned);
}
function compareVersion(left: string, right: string): number {
    const a = left.split(".").map(Number), b = right.split(".").map(Number);
    for (let index = 0; index < 3; index += 1) {
        const difference = (a[index] ?? 0) - (b[index] ?? 0);
        if (difference !== 0)
            return difference;
    }
    return 0;
}
function preferCurrent(left: AssetValidationEvidenceRecord, right: AssetValidationEvidenceRecord): AssetValidationEvidenceRecord {
    const version = compareVersion(left.validatorVersion, right.validatorVersion);
    if (version !== 0)
        return version > 0 ? left : right;
    return compareAscii(left.validatorId, right.validatorId) <= 0 ? left : right;
}
function createCurrentIndex(records: ReadonlyMap<string, AssetValidationEvidenceRecord>): Map<string, AssetValidationEvidenceRecord> {
    const current = new Map<string, AssetValidationEvidenceRecord>();
    for (const record of records.values()) {
        const key = queryKey(record), prior = current.get(key);
        current.set(key, prior === undefined ? record : preferCurrent(prior, record));
    }
    return current;
}
function ownRecord(input: AssetValidationEvidenceRecord): AssetValidationEvidenceRecord {
    if (input === null || typeof input !== "object" || Object.getPrototypeOf(input) !== Object.prototype || !Object.isFrozen(input))
        throw new TypeError("Asset validation evidence must be a frozen plain object");
    const values = dataValues(input, ["assetId", "sourceHash", "artifactKey", "validatorId", "validatorVersion", "outcome",
        "diagnostics"], "Asset validation evidence"), diagnosticsInput = denseFrozenArray(values["diagnostics"], 128, "Asset validation diagnostics");
    if (typeof values["assetId"] !== "string" || !ID.test(values["assetId"]) || typeof values["sourceHash"] !== "string"
        || !HASH.test(values["sourceHash"]) || typeof values["artifactKey"] !== "string" || !HASH.test(values["artifactKey"])
        || typeof values["validatorId"] !== "string" || !VALIDATOR.test(values["validatorId"])
        || typeof values["validatorVersion"] !== "string" || !VERSION.test(values["validatorVersion"])
        || typeof values["outcome"] !== "string" || !["valid", "warning", "invalid"].includes(values["outcome"]))
        throw new RangeError("Asset validation evidence is invalid");
    const diagnostics: AssetValidationDiagnostic[] = [], seen = new Set<string>();
    for (const item of diagnosticsInput) {
        if (item === null || typeof item !== "object" || Object.getPrototypeOf(item) !== Object.prototype || !Object.isFrozen(item))
            throw new TypeError("Asset validation diagnostic must be a frozen plain object");
        const itemValues = dataValues(item, ["code", "message"], "Asset validation diagnostic"), code = itemValues["code"], message = itemValues["message"];
        if (typeof code !== "string" || !CODE.test(code) || seen.has(code) || typeof message !== "string"
            || message !== message.normalize("NFC") || message.trim() !== message || message.length < 1
            || Array.from(message).length > 512 || CONTROL.test(message) || SURROGATE.test(message))
            throw new RangeError("Asset validation diagnostic is invalid");
        seen.add(code);
        diagnostics.push(Object.freeze({ code, message }));
    }
    diagnostics.sort((a, b) => compareAscii(a.code, b.code));
    return Object.freeze({ assetId: values["assetId"], sourceHash: values["sourceHash"], artifactKey: values["artifactKey"],
        validatorId: values["validatorId"], validatorVersion: values["validatorVersion"],
        outcome: values["outcome"] as AssetValidationOutcome,
        diagnostics: Object.freeze(diagnostics) });
}
function ownSnapshot(input: AssetValidationEvidenceSnapshot): AssetValidationEvidenceSnapshot {
    if (input === null || typeof input !== "object" || Object.getPrototypeOf(input) !== Object.prototype || !Object.isFrozen(input))
        throw new RangeError("Asset validation evidence snapshot is invalid");
    const values = dataValues(input, ["revision", "records"],
    "Asset validation evidence snapshot"), inputRecords = denseFrozenArray(values["records"], MAX_RECORDS, "Asset validation evidence records");
    if (!Number.isSafeInteger(values["revision"]) || (values["revision"] as number) < 0)
        throw new RangeError("Asset validation evidence snapshot is invalid");
    const records = inputRecords.map(value => ownRecord(value as AssetValidationEvidenceRecord))
        .sort((a, b) => compareAscii(recordKey(a), recordKey(b)));
    if (new Set(records.map(recordKey)).size !== records.length)
        throw new RangeError("Asset validation evidence is duplicated");
    return Object.freeze({ revision: values["revision"] as number, records: Object.freeze(records) });
}
function encodedLength(snapshot: AssetValidationEvidenceSnapshot): number {
    let length = new TextEncoder().encode(`{"format":"AXASSETVALIDATION1","revision":${snapshot.revision},"records":[`).byteLength + 2;
    for (const [index, record] of snapshot.records.entries()) {
        length += new TextEncoder().encode(JSON.stringify(record)).byteLength;
        if (index > 0)
            length += 1;
        if (length > MAX_ENCODED_BYTES)
            throw new RangeError("Asset validation artifact is too large");
    }
    return length;
}
/** AX-AST-119 */
export function createAssetValidationEvidenceAuthority(): AssetValidationEvidenceAuthority {
    const state: State = { revision: 0,
        records: new Map(), current: new Map(), closed: false }, authority = Object.freeze(Object.defineProperties({}, {
        revision: { enumerable: true, get: () => state.closed ? 0 : state.revision },
        recordCount: { enumerable: true, get: () => state.closed ? 0 : state.records.size },
        closed: { enumerable: true, get: () => state.closed }
    })) as AssetValidationEvidenceAuthority;
    states.set(authority, state);
    return authority;
}
/** AX-AST-120 */
export function commitAssetValidationEvidence(authority:
AssetValidationEvidenceAuthority, expectedRevision: number, records: readonly AssetValidationEvidenceRecord[]): AssetValidationEvidenceReceipt {
    const state = requireAuthority(authority);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== state.revision)
        throw new RangeError("Asset validation evidence commit is stale or invalid");
    const inputs = denseFrozenArray(records, 4096, "Asset validation evidence commit records");
    if (inputs.length < 1)
        throw new RangeError("Asset validation evidence commit is stale or invalid");
    const owned = inputs.map(value => ownRecord(value as AssetValidationEvidenceRecord)), keys = owned.map(recordKey);
    if (new Set(keys).size !== keys.length || state.revision === Number.MAX_SAFE_INTEGER)
        throw new RangeError("Asset validation evidence commit is invalid");
    const next = new Map(state.records), changed = new Set<string>();
    for (const record of owned) {
        next.set(recordKey(record), record);
        changed.add(record.assetId);
    }
    if (next.size > MAX_RECORDS)
        throw new RangeError("Asset validation evidence authority capacity is exceeded");
    const snapshot = ownSnapshot(Object.freeze({ revision: state.revision + 1, records: Object.freeze([...next.values()]) }));
    encodedLength(snapshot);
    state.records = next;
    state.current = createCurrentIndex(next);
    state.revision += 1;
    return Object.freeze({ revision: state.revision, changedAssetIds: Object.freeze([...changed].sort()) });
}
/** AX-AST-121 */
export function copyAssetValidationEvidence(authority: AssetValidationEvidenceAuthority): AssetValidationEvidenceSnapshot {
    const state = requireAuthority(authority);
    return ownSnapshot(Object.freeze({ revision: state.revision,
        records: Object.freeze([...state.records.values()]) }));
}
/** AX-AST-122 */
export function resolveCurrentAssetValidationEvidence(authority:
AssetValidationEvidenceAuthority, assetId: string, sourceHash: string, artifactKey: string): AssetValidationEvidenceRecord | null {
    const state = requireAuthority(authority);
    if (typeof assetId !== "string" || typeof sourceHash !== "string" || typeof artifactKey !== "string"
        || !ID.test(assetId) || !HASH.test(sourceHash) || !HASH.test(artifactKey))
        throw new RangeError("Asset validation evidence query is invalid");
    const value = state.current.get(`${assetId}:${sourceHash}:${artifactKey}`);
    return value === undefined ? null : ownRecord(value);
}
/** AX-AST-123 */
export function encodeAssetValidationEvidence(snapshot: AssetValidationEvidenceSnapshot): Uint8Array {
    const owned = ownSnapshot(snapshot);
    encodedLength(owned);
    return new TextEncoder().encode(JSON.stringify({ format: "AXASSETVALIDATION1", revision: owned.revision, records: owned.records }));
}
/** AX-AST-124 */
export function decodeAssetValidationEvidence(bytes: Uint8Array): AssetValidationEvidenceSnapshot {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > 16777216)
        throw new RangeError("Asset validation artifact is invalid");
    const ownedBytes = new Uint8Array(bytes.byteLength);
    ownedBytes.set(bytes);
    let root: {
        format?: unknown;
        revision?: unknown;
        records?: unknown;
    };
    try {
        root = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(ownedBytes)) as typeof root;
    }
    catch {
        throw new TypeError("Asset validation JSON is invalid");
    }
    if (root.format !== "AXASSETVALIDATION1")
        throw new RangeError("Asset validation format is invalid");
    if (!Array.isArray(root.records))
        throw new RangeError("Asset validation records are invalid");
    const records = Object.freeze(root.records.map(value => {
        if (value === null || typeof value !== "object" || Array.isArray(value))
            throw new TypeError("Asset validation record JSON is invalid");
        const item = value as Record<string, unknown>;
        if (!Array.isArray(item["diagnostics"]))
            throw new TypeError("Asset validation diagnostics JSON is invalid");
        const diagnostics = Object.freeze(item["diagnostics"].map(diagnostic => {
            if (diagnostic === null
                || typeof diagnostic !== "object" || Array.isArray(diagnostic))
                throw new TypeError("Asset validation diagnostic JSON is invalid");
            return Object.freeze(diagnostic) as AssetValidationDiagnostic;
        }));
        return Object.freeze({ ...item, diagnostics }) as unknown as AssetValidationEvidenceRecord;
    }));
    const snapshot = ownSnapshot(Object.freeze({ revision: root.revision as number, records }));
    if (new TextDecoder().decode(ownedBytes) !== new TextDecoder().decode(encodeAssetValidationEvidence(snapshot)))
        throw new RangeError("Asset validation artifact is not canonical");
    return snapshot;
}
/** AX-AST-125 */
export function replaceAssetValidationEvidence(authority: AssetValidationEvidenceAuthority, snapshot: AssetValidationEvidenceSnapshot): void {
    const state = requireAuthority(authority), owned = ownSnapshot(snapshot);
    encodedLength(owned);
    const records = new Map(owned.records.map(value => [recordKey(value), value]));
    state.records = records;
    state.current = createCurrentIndex(records);
    state.revision = owned.revision;
}
/** AX-AST-126 */
export function destroyAssetValidationEvidenceAuthority(authority: AssetValidationEvidenceAuthority): void {
    const state = states.get(authority);
    if (state === undefined || !Object.isFrozen(authority))
        throw new TypeError("Asset validation evidence authority is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.records.clear();
    state.current.clear();
    state.revision = 0;
}
