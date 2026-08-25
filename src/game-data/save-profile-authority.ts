import { canonicalizeProjectValue, decodeCanonicalProjectValue, } from "../project/project-canonical.ts";
import { migrateProjectEnvelope, type ProjectEnvelopeValidator, type ProjectMigration, } from "../project/project-migration.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter, } from "../project/project-digest.ts";
export interface SaveProfileAuthority {
    readonly count: number;
    readonly generation: number;
    readonly closed: boolean;
}
export interface SaveProfileSlotMetadata {
    readonly id: string;
    readonly revision: number;
    readonly schemaVersion: number;
    readonly savedAtMs: number;
    readonly byteLength: number;
    readonly digest: string;
}
export interface SaveProfileStorageRecord extends SaveProfileSlotMetadata {
    readonly bytes: Uint8Array;
}
interface Slot extends SaveProfileSlotMetadata {
    readonly bytes: Uint8Array;
}
interface State {
    slots: Map<string, Slot>;
    maximumSlots: number;
    targetVersion: number;
    validator: ProjectEnvelopeValidator | null;
    digest: ProjectSha256Adapter | null;
    generation: number;
    busy: boolean;
    closed: boolean;
}
const states = new WeakMap<SaveProfileAuthority, State>();
const slotId = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
const limits = Object.freeze({
    maximumDepth: 128,
    maximumNodes: 1000000,
    maximumStringCodeUnits: 1048576,
    maximumOutputBytes: 16777216,
});
function requireAuthority(owner: SaveProfileAuthority): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner)
        || state.validator === null || state.digest === null) {
        throw new TypeError("save profile authority is closed or foreign");
    }
    return state;
}
function validSlotId(id: string): boolean {
    return typeof id === "string" && id.length <= 64 && slotId.test(id);
}
function readVersion(value: unknown): number {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new TypeError("save profile payload must be an object");
    }
    const version = (value as Record<string, unknown>)["schemaVersion"];
    if (!Number.isSafeInteger(version) || (version as number) < 1
        || (version as number) > 256) {
        throw new RangeError("save profile schema version is invalid");
    }
    return version as number;
}
function metadata(slot: Slot): SaveProfileSlotMetadata {
    return Object.freeze({
        id: slot.id,
        revision: slot.revision,
        schemaVersion: slot.schemaVersion,
        savedAtMs: slot.savedAtMs,
        byteLength: slot.byteLength,
        digest: slot.digest,
    });
}
/** AX-SAV-001 */
export function createSaveProfileAuthority(maximumSlots:
number, targetVersion: number, validator: ProjectEnvelopeValidator, digest: ProjectSha256Adapter): SaveProfileAuthority {
    if (!Number.isSafeInteger(maximumSlots) || maximumSlots < 1 || maximumSlots > 32
        || !Number.isSafeInteger(targetVersion) || targetVersion < 1
        || targetVersion > 256 || typeof validator !== "function"
        || typeof digest !== "function") {
        throw new RangeError("save profile authority input is invalid");
    }
    const state: State = {
        slots: new Map(), maximumSlots, targetVersion, validator, digest,
        generation: 0, busy: false, closed: false,
    };
    const facade = Object.freeze(Object.defineProperties({}, {
        count: { enumerable: true, get: () => state.slots.size },
        generation: { enumerable: true, get: () => state.generation },
        closed: { enumerable: true, get: () => state.closed },
    })) as SaveProfileAuthority;
    states.set(facade, state);
    return facade;
}
/** AX-SAV-002 */
export async function saveProfileSlot(owner: SaveProfileAuthority, id: string, value: unknown, savedAtMs: number): Promise<SaveProfileSlotMetadata> {
    const state = requireAuthority(owner);
    if (state.busy)
        throw new Error("save profile operation is already in progress");
    if (!validSlotId(id) || !Number.isFinite(savedAtMs) || savedAtMs < 0) {
        throw new RangeError("save profile slot input is invalid");
    }
    if (!state.slots.has(id) && state.slots.size >= state.maximumSlots) {
        throw new RangeError("save profile slot capacity is exhausted");
    }
    state.busy = true;
    try {
        const validator = state.validator!;
        const digestAdapter = state.digest!;
        const validated = validator(value, state.targetVersion);
        if (readVersion(validated) !== state.targetVersion) {
            throw new RangeError("save profile target version is invalid");
        }
        const bytes = new TextEncoder().encode(canonicalizeProjectValue(validated, limits));
        const digest = await sha256ProjectBytes(bytes, digestAdapter);
        const prior = state.slots.get(id);
        const slot: Slot = Object.freeze({
            id,
            revision: (prior?.revision ?? 0) + 1,
            schemaVersion: state.targetVersion,
            savedAtMs,
            byteLength: bytes.byteLength,
            digest,
            bytes: bytes.slice(),
        });
        state.slots.set(id, slot);
        state.generation += 1;
        return metadata(slot);
    }
    finally {
        state.busy = false;
    }
}
/** AX-SAV-003 */
export async function loadProfileSlot(owner: SaveProfileAuthority, id: string, migrations: readonly ProjectMigration[]): Promise<unknown> {
    const state = requireAuthority(owner);
    if (state.busy)
        throw new Error("save profile operation is already in progress");
    if (!validSlotId(id) || !Object.isFrozen(migrations)) {
        throw new TypeError("save profile load input is invalid");
    }
    const slot = state.slots.get(id);
    if (slot === undefined)
        throw new RangeError("save profile slot is missing");
    state.busy = true;
    try {
        const digestAdapter = state.digest!;
        const validator = state.validator!;
        const bytes = slot.bytes.slice();
        if (await sha256ProjectBytes(bytes, digestAdapter) !== slot.digest) {
            throw new TypeError("save profile integrity verification failed");
        }
        const value = decodeCanonicalProjectValue(bytes, limits);
        return migrateProjectEnvelope(value, state.targetVersion, migrations, validator);
    }
    finally {
        state.busy = false;
    }
}
/** AX-SAV-004 */
export function listProfileSlots(owner: SaveProfileAuthority): readonly SaveProfileSlotMetadata[] {
    const slots = [...requireAuthority(owner).slots.values()]
        .sort((a, b) => a.id.localeCompare(b.id)).map(metadata);
    return Object.freeze(slots);
}
/** AX-SAV-005 */
export function removeProfileSlot(owner: SaveProfileAuthority, id: string): boolean {
    const state = requireAuthority(owner);
    if (!validSlotId(id))
        throw new RangeError("save profile slot ID is invalid");
    const removed = state.slots.delete(id);
    if (removed)
        state.generation += 1;
    return removed;
}
/** AX-SAV-007 */
export function copyProfileStorageRecords(owner: SaveProfileAuthority): readonly SaveProfileStorageRecord[] {
    return Object.freeze([...requireAuthority(owner).slots.values()].sort((a, b) => a.id.localeCompare(b.id)).map(slot => Object.freeze({
        ...metadata(slot), bytes: slot.bytes.slice(),
    })));
}
/** AX-SAV-008 */
export async function replaceProfileStorageRecords(owner: SaveProfileAuthority, records: readonly SaveProfileStorageRecord[]): Promise<void> {
    const state = requireAuthority(owner);
    if (state.busy || !Object.isFrozen(records) || records.length > state.maximumSlots)
        throw new TypeError("save profile records are invalid");
    state.busy = true;
    try {
        const candidate = new Map<string, Slot>();
        for (const record of records) {
            if (!Object.isFrozen(record) || !validSlotId(record.id) || candidate.has(record.id)
                || !Number.isSafeInteger(record.revision) || record.revision < 1 || record.schemaVersion !== state.targetVersion
                || !Number.isFinite(record.savedAtMs) || record.savedAtMs < 0 || !(record.bytes instanceof Uint8Array)
                || record.bytes.byteLength !== record.byteLength || record.byteLength < 1 || record.byteLength > limits.maximumOutputBytes)
                throw new RangeError("save profile storage record is invalid");
            const bytes = record.bytes.slice(), digest = await sha256ProjectBytes(bytes, state.digest!);
            if (digest !== record.digest)
                throw new TypeError("save profile storage integrity verification failed");
            const value = decodeCanonicalProjectValue(bytes, limits), validated = state.validator!(value, state.targetVersion);
            if (readVersion(validated) !== state.targetVersion)
                throw new RangeError("save profile storage version is invalid");
            candidate.set(record.id, Object.freeze({ ...metadata(record), bytes }));
        }
        for (const slot of state.slots.values())
            slot.bytes.fill(0);
        state.slots = candidate;
        state.generation += 1;
    }
    finally {
        state.busy = false;
    }
}
/** AX-SAV-006 */
export function destroySaveProfileAuthority(owner: SaveProfileAuthority): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner)) {
        throw new TypeError("save profile authority is foreign");
    }
    if (state.closed)
        return;
    for (const slot of state.slots.values())
        slot.bytes.fill(0);
    state.slots.clear();
    state.validator = null;
    state.digest = null;
    state.closed = true;
}
