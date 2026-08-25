import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../../src/project/project-canonical.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "../../src/project/project-digest.ts";
import { validateProjectStableId, type ProjectStableId, type ProjectStableIdKind } from "../../src/project/project-domain-identity.ts";

export type DomainSnapshotName = "game" | "scene" | "asset" | "data";
export interface DomainDocumentInputCandidate {
    readonly id: ProjectStableId;
    readonly schemaId: string;
    readonly schemaVersion: number;
    readonly revision: number;
    readonly generation: number;
    readonly payloadHash: string;
    readonly byteLength: number;
    readonly canonicalBytes: Uint8Array;
}
export interface DomainSchemaPolicyCandidate {
    readonly schemaId: string;
    readonly schemaVersion: number;
    readonly domain: DomainSnapshotName;
    readonly documentKinds: readonly ProjectStableIdKind[];
}
export interface DomainSnapshotInputCandidate {
    readonly projectId: string;
    readonly domain: DomainSnapshotName;
    readonly revision: number;
    readonly generation: number;
    readonly rootIds: readonly ProjectStableId[];
    readonly documents: readonly DomainDocumentInputCandidate[];
    readonly schemas: readonly DomainSchemaPolicyCandidate[];
}
export interface DomainDocumentDescriptorCandidate {
    readonly id: ProjectStableId;
    readonly schemaId: string;
    readonly schemaVersion: number;
    readonly revision: number;
    readonly generation: number;
    readonly payloadHash: string;
    readonly byteLength: number;
}
export interface DomainSnapshotOwnerCandidate {
    readonly projectId: string;
    readonly domain: DomainSnapshotName;
    readonly revision: number;
    readonly generation: number;
    readonly indexDigest: string;
    readonly rootCount: number;
    readonly documentCount: number;
}
export interface DomainSnapshotInspectionCandidate {
    readonly projectId: string;
    readonly domain: DomainSnapshotName;
    readonly revision: number;
    readonly generation: number;
    readonly indexDigest: string;
}
export interface ConsumedDomainSnapshotCandidate {
    readonly binding: DomainSnapshotInspectionCandidate;
    readonly roots: readonly ProjectStableId[];
    readonly descriptors: readonly DomainDocumentDescriptorCandidate[];
    readonly documents: readonly Readonly<{ descriptor: DomainDocumentDescriptorCandidate; canonicalBytes: Uint8Array }>[];
}
export interface DomainSnapshotReservationCandidate {}

interface OwnerState {
    status: "live" | "reserved" | "consumed" | "destroyed";
    reservation: DomainSnapshotReservationCandidate | null;
    readonly roots: readonly ProjectStableId[];
    readonly descriptors: readonly DomainDocumentDescriptorCandidate[];
    readonly bytes: ReadonlyMap<string, Uint8Array>;
}
interface InspectionState { readonly owner: DomainSnapshotOwnerCandidate; consumed: boolean }
interface ReservationState { active: boolean; readonly owners: readonly DomainSnapshotOwnerCandidate[];
    readonly states: readonly OwnerState[]; readonly consumed: readonly ConsumedDomainSnapshotCandidate[] }

const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const SHA = /^[0-9a-f]{64}$/u, SCHEMA = /^[a-z][a-z0-9.-]{0,63}:[a-z][a-z0-9._-]{0,63}$/u;
const LIMITS = Object.freeze({ maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 });
const ownerStates = new WeakMap<DomainSnapshotOwnerCandidate, OwnerState>();
const inspectionStates = new WeakMap<DomainSnapshotInspectionCandidate, InspectionState>();
const reservationStates = new WeakMap<DomainSnapshotReservationCandidate, ReservationState>();

function ordinal(left: string, right: string): number { return left < right ? -1 : left > right ? 1 : 0; }
function key(id: ProjectStableId): string { return `${id.kind}:${id.value}`; }
function exact(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || Object.getPrototypeOf(value) !== Object.prototype)
        throw new TypeError(`${label} must be a plain object`);
    const descriptors = Object.getOwnPropertyDescriptors(value), names = Reflect.ownKeys(descriptors);
    if (names.some(name => typeof name === "symbol") || names.length !== keys.length)
        throw new TypeError(`${label} fields are invalid`);
    const result: Record<string, unknown> = {};
    for (const field of keys) {
        const descriptor = descriptors[field];
        if (descriptor === undefined || !("value" in descriptor) || !descriptor.enumerable)
            throw new TypeError(`${label} fields are invalid`);
        result[field] = descriptor.value;
    }
    return result;
}
function dense(value: unknown, maximum: number, label: string): readonly unknown[] {
    if (!Array.isArray(value) || value.length > maximum) throw new RangeError(`${label} is invalid`);
    const descriptors = Object.getOwnPropertyDescriptors(value), keys = Reflect.ownKeys(descriptors);
    if (keys.some(field => typeof field === "symbol") || keys.length !== value.length + 1 || !keys.includes("length"))
        throw new TypeError(`${label} is adorned or sparse`);
    const result: unknown[] = [];
    for (let index = 0; index < value.length; index++) {
        const descriptor = descriptors[String(index)];
        if (descriptor === undefined || !("value" in descriptor) || !descriptor.enumerable)
            throw new TypeError(`${label} entries must be enumerable data properties`);
        result.push(descriptor.value);
    }
    return result;
}
function integer(value: unknown, label: string): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
        throw new RangeError(`${label} is invalid`);
    return value;
}
function domainFor(kind: ProjectStableIdKind): DomainSnapshotName | null {
    if (kind === "game-document") return "game";
    if (kind === "scene" || kind === "entity" || kind === "component") return "scene";
    if (kind === "asset") return "asset";
    if (kind === "data-schema" || kind === "data-record") return "data";
    return null;
}
function topLevelKind(domain: DomainSnapshotName): ProjectStableIdKind {
    return domain === "game" ? "game-document" : domain === "scene" ? "scene"
        : domain === "asset" ? "asset" : "data-schema";
}
function authenticState(owner: DomainSnapshotOwnerCandidate): OwnerState {
    if (typeof owner !== "object" || owner === null) throw new TypeError("domain snapshot owner is foreign");
    const state = ownerStates.get(owner);
    if (state === undefined) throw new TypeError("domain snapshot owner is foreign");
    return state;
}
function stateOf(owner: DomainSnapshotOwnerCandidate): OwnerState {
    const state = authenticState(owner);
    if (state.status === "consumed") throw new Error("domain snapshot owner is consumed");
    if (state.status === "destroyed") throw new Error("domain snapshot owner is destroyed");
    if (state.status === "reserved") throw new Error("domain snapshot owner is reserved");
    return state;
}

/** Copies every hostile input, including bytes, before the first digest await. */
export async function createDomainSnapshotOwner(value: unknown,
adapter: ProjectSha256Adapter): Promise<DomainSnapshotOwnerCandidate> {
    const root = exact(value, ["projectId", "domain", "revision", "generation", "rootIds", "documents", "schemas"], "domain snapshot");
    if (typeof root["projectId"] !== "string" || !UUID7.test(root["projectId"])
        || !["game", "scene", "asset", "data"].includes(root["domain"] as string))
        throw new RangeError("domain snapshot identity is invalid");
    const projectId = root["projectId"] as string, domain = root["domain"] as DomainSnapshotName;
    const revision = integer(root["revision"], "domain revision"), generation = integer(root["generation"], "domain generation");
    if (generation > revision) throw new RangeError("domain generation exceeds revision");
    const schemaPolicies = new Map<string, Readonly<{ domain: DomainSnapshotName; kinds: ReadonlySet<ProjectStableIdKind> }>>();
    for (const raw of dense(root["schemas"], 1024, "schema policies")) {
        const item = exact(raw, ["schemaId", "schemaVersion", "domain", "documentKinds"], "schema policy");
        if (typeof item["schemaId"] !== "string" || !SCHEMA.test(item["schemaId"])
            || item["domain"] !== domain) throw new RangeError("schema policy is invalid");
        const schemaVersion = integer(item["schemaVersion"], "schema policy version"), kinds = new Set<ProjectStableIdKind>();
        if (schemaVersion < 1) throw new RangeError("schema policy version is invalid");
        for (const kind of dense(item["documentKinds"], 16, "schema document kinds")) {
            if (typeof kind !== "string" || domainFor(kind as ProjectStableIdKind) !== domain || kinds.has(kind as ProjectStableIdKind))
                throw new RangeError("schema document kind is invalid");
            kinds.add(kind as ProjectStableIdKind);
        }
        if (kinds.size < 1 || schemaPolicies.has(`${item["schemaId"]}@${schemaVersion}`))
            throw new RangeError("schema policy is empty or duplicated");
        schemaPolicies.set(`${item["schemaId"]}@${schemaVersion}`, Object.freeze({ domain, kinds }));
    }
    const roots: ProjectStableId[] = [], rootKeys = new Set<string>(), rawValues = new Set<string>();
    for (const raw of dense(root["rootIds"], 65535, "domain roots")) {
        const id = validateProjectStableId(raw), idKey = key(id);
        if (id.kind !== topLevelKind(domain) || rootKeys.has(idKey) || rawValues.has(id.value))
            throw new RangeError("domain root identity is invalid or duplicated");
        rootKeys.add(idKey); rawValues.add(id.value); roots.push(id);
    }
    roots.sort((left, right) => ordinal(key(left), key(right)));
    const pending: Readonly<{ descriptor: Omit<DomainDocumentDescriptorCandidate, "payloadHash" | "byteLength">;
        expectedHash: string; expectedLength: number; bytes: Uint8Array }>[] = [];
    const documentKeys = new Set<string>();
    for (const raw of dense(root["documents"], 262144, "domain documents")) {
        const item = exact(raw, ["id", "schemaId", "schemaVersion", "revision", "generation", "payloadHash", "byteLength",
            "canonicalBytes"], "domain document"), id = validateProjectStableId(item["id"]), idKey = key(id);
        const schemaId = item["schemaId"], schemaVersion = integer(item["schemaVersion"], "document schema version");
        const policy = typeof schemaId === "string" ? schemaPolicies.get(`${schemaId}@${schemaVersion}`) : undefined;
        if (typeof schemaId !== "string" || !SCHEMA.test(schemaId) || policy === undefined || !policy.kinds.has(id.kind)
            || domainFor(id.kind) !== domain || documentKeys.has(idKey)
            || rawValues.has(id.value) && !rootKeys.has(idKey))
            throw new RangeError("domain document identity or schema is invalid");
        const documentRevision = integer(item["revision"], "document revision");
        const documentGeneration = integer(item["generation"], "document generation");
        if (documentRevision > revision || documentGeneration > generation || documentGeneration > documentRevision
            || typeof item["payloadHash"] !== "string" || !SHA.test(item["payloadHash"])
            || !(item["canonicalBytes"] instanceof Uint8Array))
            throw new RangeError("domain document revision, digest, or bytes are invalid");
        const bytes = item["canonicalBytes"].slice();
        if (bytes.byteLength < 2 || bytes.byteLength > LIMITS.maximumOutputBytes)
            throw new RangeError("canonical document byte length is invalid");
        decodeCanonicalProjectValue(bytes, LIMITS);
        documentKeys.add(idKey); rawValues.add(id.value);
        pending.push(Object.freeze({ descriptor: Object.freeze({ id, schemaId, schemaVersion,
            revision: documentRevision, generation: documentGeneration }), expectedHash: item["payloadHash"],
            expectedLength: integer(item["byteLength"], "document byte length"), bytes }));
    }
    if ([...rootKeys].some(rootKey => !documentKeys.has(rootKey)))
        throw new RangeError("domain root does not resolve to a document");
    pending.sort((left, right) => ordinal(key(left.descriptor.id), key(right.descriptor.id)));
    const descriptors: DomainDocumentDescriptorCandidate[] = [], bytes = new Map<string, Uint8Array>();
    for (const item of pending) {
        const payloadHash = await sha256ProjectBytes(item.bytes, adapter), byteLength = item.bytes.byteLength;
        if (payloadHash !== item.expectedHash || byteLength !== item.expectedLength)
            throw new RangeError("domain document digest or length disagrees with canonical bytes");
        const descriptor = Object.freeze({ ...item.descriptor, payloadHash, byteLength });
        descriptors.push(descriptor); bytes.set(key(descriptor.id), item.bytes);
    }
    const indexBody = { projectId, domain, revision, generation, rootIds: roots, documents: descriptors };
    const indexDigest = await sha256ProjectBytes(new TextEncoder().encode(canonicalizeProjectValue(indexBody, LIMITS)), adapter);
    const owner = Object.freeze({ projectId, domain, revision, generation, indexDigest,
        rootCount: roots.length, documentCount: descriptors.length });
    ownerStates.set(owner, { status: "live", reservation: null, roots: Object.freeze(roots),
        descriptors: Object.freeze(descriptors), bytes });
    return owner;
}

export function inspectDomainSnapshotOwner(owner: DomainSnapshotOwnerCandidate,
expected: Readonly<{ projectId: string; domain: DomainSnapshotName; revision: number;
generation: number; indexDigest: string }>): DomainSnapshotInspectionCandidate {
    stateOf(owner);
    const expectedRecord = exact(expected, ["projectId", "domain", "revision", "generation", "indexDigest"], "domain inspection fence");
    if (owner.projectId !== expectedRecord["projectId"] || owner.domain !== expectedRecord["domain"]
        || owner.revision !== expectedRecord["revision"] || owner.generation !== expectedRecord["generation"]
        || owner.indexDigest !== expectedRecord["indexDigest"])
        throw new RangeError("domain snapshot inspection fence is stale or foreign");
    const inspection = Object.freeze({ projectId: owner.projectId, domain: owner.domain,
        revision: owner.revision, generation: owner.generation, indexDigest: owner.indexDigest });
    inspectionStates.set(inspection, { owner, consumed: false });
    return inspection;
}

export function domainSnapshotDocumentBytes(owner: DomainSnapshotOwnerCandidate,
idValue: ProjectStableId): Uint8Array | null {
    const state = stateOf(owner), id = validateProjectStableId(idValue), bytes = state.bytes.get(key(id));
    return bytes?.slice() ?? null;
}

/**
 * Future composition-broker seam: checks the complete set before reserving any
 * owner. No individual owner has a public irreversible consume operation.
 */
export function reserveDomainSnapshotOwners(requestsValue: unknown): DomainSnapshotReservationCandidate {
    const requests = dense(requestsValue, 4, "domain snapshot reservation requests");
    if (requests.length < 1) throw new RangeError("domain snapshot reservation is empty");
    const owners: DomainSnapshotOwnerCandidate[] = [], states: OwnerState[] = [], seen = new Set<DomainSnapshotOwnerCandidate>();
    for (const raw of requests) {
        const request = exact(raw, ["owner", "inspection"], "domain snapshot reservation request");
        const owner = request["owner"] as DomainSnapshotOwnerCandidate;
        const inspection = request["inspection"] as DomainSnapshotInspectionCandidate;
        const state = stateOf(owner), inspected = inspectionStates.get(inspection);
        if (inspected === undefined || inspected.owner !== owner || inspected.consumed || seen.has(owner)
            || inspection.projectId !== owner.projectId || inspection.domain !== owner.domain
            || inspection.revision !== owner.revision || inspection.generation !== owner.generation
            || inspection.indexDigest !== owner.indexDigest)
            throw new TypeError("domain snapshot reservation binding is foreign, stale, or duplicated");
        seen.add(owner); owners.push(owner); states.push(state);
    }
    const reservation = Object.freeze({}) as DomainSnapshotReservationCandidate;
    // Preallocate every independent transfer result before reserving anything.
    const consumed = Object.freeze(owners.map((owner, index) => {
        const state = states[index]!, inspection = Object.freeze({ projectId: owner.projectId, domain: owner.domain,
            revision: owner.revision, generation: owner.generation, indexDigest: owner.indexDigest });
        const documents = Object.freeze(state.descriptors.map(descriptor => Object.freeze({ descriptor,
            canonicalBytes: state.bytes.get(key(descriptor.id))!.slice() })));
        return Object.freeze({ binding: inspection, roots: state.roots, descriptors: state.descriptors, documents });
    }));
    // The only state transition occurs after the complete request has passed.
    for (const state of states) { state.status = "reserved"; state.reservation = reservation; }
    reservationStates.set(reservation, { active: true, owners: Object.freeze(owners),
        states: Object.freeze(states), consumed });
    return reservation;
}

export function releaseDomainSnapshotReservation(reservation: DomainSnapshotReservationCandidate): void {
    const reserved = reservationStates.get(reservation);
    if (reserved === undefined || !reserved.active) throw new TypeError("domain snapshot reservation is foreign or closed");
    const states = reserved.states;
    if (states.some(state => state.status !== "reserved" || state.reservation !== reservation))
        throw new Error("domain snapshot reservation ownership changed");
    for (const state of states) { state.status = "live"; state.reservation = null; }
    reserved.active = false;
}

export function assertDomainSnapshotReservationReady(reservation: DomainSnapshotReservationCandidate): void {
    const reserved = reservationStates.get(reservation);
    if (reserved === undefined || !reserved.active
        || reserved.states.some(state => state.status !== "reserved" || state.reservation !== reservation))
        throw new TypeError("domain snapshot reservation is foreign, closed, or changed");
}

/** Trusted inter-module preparation primitive; the opaque reservation remains the authority. */
export function previewDomainSnapshotReservationForBroker(reservation: DomainSnapshotReservationCandidate):
readonly ConsumedDomainSnapshotCandidate[] {
    assertDomainSnapshotReservationReady(reservation);
    return reservationStates.get(reservation)!.consumed;
}

/** Trusted no-throw/no-allocation broker commit primitive. Preflight must already have succeeded. */
export function commitDomainSnapshotReservationForBroker(reservation: DomainSnapshotReservationCandidate):
readonly ConsumedDomainSnapshotCandidate[] {
    const reserved = reservationStates.get(reservation)!;
    for (const state of reserved.states) { state.status = "consumed"; state.reservation = null; }
    reserved.active = false;
    return reserved.consumed;
}

export function consumeDomainSnapshotReservation(reservation: DomainSnapshotReservationCandidate):
readonly ConsumedDomainSnapshotCandidate[] {
    assertDomainSnapshotReservationReady(reservation);
    return commitDomainSnapshotReservationForBroker(reservation);
}

export function destroyDomainSnapshotOwner(owner: DomainSnapshotOwnerCandidate): void {
    if (typeof owner !== "object" || owner === null || !ownerStates.has(owner))
        throw new TypeError("domain snapshot owner is foreign");
    const state = ownerStates.get(owner)!;
    if (state.status === "consumed") throw new Error("domain snapshot owner is consumed");
    if (state.status === "reserved") throw new Error("domain snapshot owner is reserved");
    state.status = "destroyed";
}
