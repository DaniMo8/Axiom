import { canonicalizeProjectValue, decodeCanonicalProjectValue, type ProjectCanonicalLimits } from "./project-canonical.ts";
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const encoder = new TextEncoder();
const limits: ProjectCanonicalLimits = Object.freeze({ maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 });
const COMMAND_KEYS = ["baseRevision", "checkpointBarrier", "id", "inverse", "payload", "previousHash", "readIds",
    "resultHash", "resultRevision", "writeIds"] as const;
export interface ProjectCommandRecord {
    readonly id: string;
    readonly baseRevision: number;
    readonly resultRevision: number;
    readonly previousHash: string;
    readonly resultHash: string;
    readonly payload: unknown;
    readonly inverse: unknown | null;
    readonly checkpointBarrier: boolean;
    readonly readIds: readonly string[];
    readonly writeIds: readonly string[];
}
export interface ProjectJournal {
    readonly projectId: string;
    readonly capacity: number;
    readonly byteCapacity: number;
    readonly count: number;
    readonly currentRevision: number;
    readonly currentHash: string;
    readonly retainedBytes: number;
}
interface JournalState {
    readonly projectId: string;
    readonly capacity: number;
    readonly byteCapacity: number;
    readonly slots: Array<ProjectCommandRecord | undefined>;
    readonly commandIds: Set<string>;
    count: number;
    currentRevision: number;
    currentHash: string;
    retainedBytes: number;
}
const journals = new WeakMap<ProjectJournal, JournalState>();
function journalString(value: unknown, label: string, pattern: RegExp): string {
    if (typeof value !== "string" || !pattern.test(value))
        throw new TypeError(`${label} is invalid`);
    return value;
}
function journalSafeInteger(value: unknown, label: string, minimum: number, maximum: number): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum || value > maximum)
        throw new RangeError(`${label} is invalid`);
    return value;
}
function journalObject(value: unknown, label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null))
        throw new TypeError(`${label} must be a plain object`);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (Object.getOwnPropertySymbols(value).length
        !== 0 || Reflect.ownKeys(descriptors).some(key => typeof key !== "string" || !("value" in descriptors[key]!) || !descriptors[key]!.enumerable))
        throw new TypeError(`${label} must contain enumerable data properties`);
    return value as Record<string, unknown>;
}
function journalExactKeys(value: Record<string, unknown>, expected: readonly string[], label: string): void {
    const actual = Object.keys(value).sort(), required = [...expected].sort();
    if (actual.length !== required.length || actual.some((key, index) => key !== required[index]))
        throw new TypeError(`${label} has unknown or missing fields`);
}
function journalIdArray(value: unknown, label: string): string[] {
    if (!Array.isArray(value) || value.length > 65535)
        throw new RangeError(`${label} is invalid`);
    const descriptors = Object.getOwnPropertyDescriptors(value), keys = Object.keys(value);
    if (keys.length !== value.length || keys.some((key, index) => key !== String(index))
        || Reflect.ownKeys(descriptors).length !== value.length + 1)
        throw new TypeError(`${label} must be dense and unadorned`);
    const result = new Array<string>(value.length);
    for (let index = 0; index < value.length; index += 1) {
        const descriptor = descriptors[String(index)]!;
        if (!("value" in descriptor) || !descriptor.enumerable)
            throw new TypeError(`${label} must contain data properties`);
        const id = journalString(descriptor.value, `${label}[${index}]`, UUID_V7);
        if (index > 0 && result[index - 1]! >= id)
            throw new RangeError(`${label} must be unique and ascending`);
        result[index] = id;
    }
    return result;
}
function cloneJournalValue(value: unknown): {
    value: unknown;
    bytes: number;
} {
    const text = canonicalizeProjectValue(value, limits);
    return { value: decodeCanonicalProjectValue(encoder.encode(text), limits), bytes: encoder.encode(text).byteLength };
}
function freezeJournalGraph(value: unknown): unknown {
    if (typeof value !== "object" || value === null || Object.isFrozen(value))
        return value;
    for (const child of Object.values(value))
        freezeJournalGraph(child);
    return Object.freeze(value);
}
function requireProjectJournal(value: ProjectJournal): JournalState {
    const state = journals.get(value);
    if (state === undefined || !Object.isFrozen(value) || state.slots.length !== state.capacity
        || state.count < 0 || state.count > state.capacity || state.commandIds.size !== state.count
        || state.retainedBytes < 0 || state.retainedBytes > state.byteCapacity
        || !Number.isSafeInteger(state.currentRevision) || !UUID_V7.test(state.projectId) || !SHA256.test(state.currentHash))
        throw new TypeError("project journal is invalid");
    return state;
}
/** AX-PRJ-008 */
export function createProjectJournal(projectId: string, baseRevision: number, baseHash: string, capacity: number, byteCapacity: number): ProjectJournal {
    const state: JournalState = { projectId: journalString(projectId, "projectId", UUID_V7),
        capacity: journalSafeInteger(capacity, "capacity", 1, 65536),
        byteCapacity: journalSafeInteger(byteCapacity, "byteCapacity", 1024, 67108864), slots: [], commandIds: new Set(),
        count: 0, currentRevision: journalSafeInteger(baseRevision, "baseRevision", 0, Number.MAX_SAFE_INTEGER),
        currentHash: journalString(baseHash, "baseHash", SHA256), retainedBytes: 0 };
    state.slots.length = state.capacity;
    const facade = Object.freeze(Object.defineProperties({}, {
        projectId: { enumerable: true, get: () => state.projectId }, capacity: { enumerable: true, get: () => state.capacity },
        byteCapacity: { enumerable: true, get: () => state.byteCapacity }, count: { enumerable: true, get: () => state.count },
        currentRevision: { enumerable: true, get: () => state.currentRevision },
        currentHash: { enumerable: true, get: () => state.currentHash }, retainedBytes: { enumerable: true, get: () => state.retainedBytes },
    })) as ProjectJournal;
    journals.set(facade, state);
    return facade;
}
/** AX-PRJ-009 */
export function appendProjectCommand(journal: ProjectJournal, command: ProjectCommandRecord): number {
    const state = requireProjectJournal(journal), source = journalObject(command, "command");
    journalExactKeys(source, COMMAND_KEYS, "command");
    const id = journalString(source["id"], "command.id", UUID_V7);
    const baseRevision = journalSafeInteger(source["baseRevision"], "command.baseRevision", 0, Number.MAX_SAFE_INTEGER);
    const resultRevision = journalSafeInteger(source["resultRevision"], "command.resultRevision", 1, Number.MAX_SAFE_INTEGER);
    const previousHash = journalString(source["previousHash"], "command.previousHash", SHA256);
    const resultHash = journalString(source["resultHash"], "command.resultHash", SHA256);
    if (typeof source["checkpointBarrier"] !== "boolean")
        throw new TypeError("command.checkpointBarrier is invalid");
    const checkpointBarrier = source["checkpointBarrier"];
    if (baseRevision !== state.currentRevision || resultRevision !== baseRevision + 1 || previousHash !== state.currentHash)
        throw new RangeError("command diverges from journal head");
    if (state.count >= state.capacity || state.commandIds.has(id))
        throw new RangeError("journal capacity or command ID is invalid");
    if ((checkpointBarrier && source["inverse"] !== null) || (!checkpointBarrier && source["inverse"] === null))
        throw new TypeError("command inverse does not match checkpoint barrier");
    const payload = cloneJournalValue(source["payload"]).value, inverse = cloneJournalValue(source["inverse"]).value;
    const owned: ProjectCommandRecord = { id, baseRevision, resultRevision, previousHash, resultHash, payload, inverse,
        checkpointBarrier, readIds: journalIdArray(source["readIds"], "command.readIds"),
        writeIds: journalIdArray(source["writeIds"], "command.writeIds") };
    const canonical = cloneJournalValue(owned), bytes = canonical.bytes;
    if (bytes > state.byteCapacity - state.retainedBytes)
        throw new RangeError("journal byte capacity exceeded");
    const frozen = freezeJournalGraph(canonical.value) as ProjectCommandRecord;
    state.slots[state.count] = frozen;
    state.commandIds.add(id);
    state.count += 1;
    state.currentRevision = resultRevision;
    state.currentHash = resultHash;
    state.retainedBytes += bytes;
    return state.count;
}
/** AX-PRJ-014 */
export function snapshotProjectJournal(journal: ProjectJournal, start: number, maximumEntries: number): readonly ProjectCommandRecord[] {
    const state = requireProjectJournal(journal);
    journalSafeInteger(start, "start", 0, state.count);
    journalSafeInteger(maximumEntries, "maximumEntries", 0, 65536);
    const end = Math.min(state.count, start + maximumEntries), result: ProjectCommandRecord[] = [];
    for (let index = start; index < end; index += 1)
        result.push(freezeJournalGraph(cloneJournalValue(state.slots[index]!).value) as ProjectCommandRecord);
    return Object.freeze(result);
}
