import { abortNativeProjectV2BlobSetBinding, assertNativeProjectV2BlobSetBindingReady, bindNativeProjectV2BlobSetOwner,
    commitNativeProjectV2BlobSetBindingForBroker, copyNativeProjectV2BlobBytes, destroyNativeProjectV2BlobSetOwner,
    previewNativeProjectV2BlobSetBindingForBroker,
    type ConsumedNativeProjectV2BlobSetOwner, type NativeProjectV2BlobSetBinding,
    type NativeProjectV2BlobSetOwner } from "../native-project-snapshot-v2/native-project-v2-blob-set-owner.ts";
import { assertDomainSnapshotReservationReady, commitDomainSnapshotReservationForBroker, inspectDomainSnapshotOwner,
    previewDomainSnapshotReservationForBroker,
    releaseDomainSnapshotReservation, reserveDomainSnapshotOwners,
    type ConsumedDomainSnapshotCandidate, type DomainSnapshotName,
    type DomainSnapshotOwnerCandidate, type DomainSnapshotReservationCandidate } from "../native-domain-snapshot-owner/native-domain-snapshot-owner.ts";
import type { ProjectStableId } from "../../src/project/project-domain-identity.ts";

export interface NativeProjectCompositionPreparationCandidate {}
export interface NativeProjectCompositionOwnerCandidate {}
export interface NativeProjectCompositionBindingCandidate {
    readonly projectId: string; readonly projectRevision: number; readonly projectGeneration: number;
    readonly domainIndexDigests: Readonly<Record<DomainSnapshotName, string>>;
    readonly blobSetDigest: string; readonly documentCount: number; readonly blobCount: number;
}
export interface DomainCompositionRequestCandidate {
    readonly owner: DomainSnapshotOwnerCandidate;
    readonly expectedDomain: DomainSnapshotName;
    readonly expectedRevision: number;
    readonly expectedGeneration: number;
    readonly expectedIndexDigest: string;
}
export interface NativeProjectCompositionRequestCandidate {
    readonly projectId: string; readonly projectRevision: number; readonly projectGeneration: number;
    readonly domains: readonly DomainCompositionRequestCandidate[];
    readonly blobOwner: NativeProjectV2BlobSetOwner;
    readonly expectedBlobGeneration: number;
    readonly expectedBlobSetDigest: string;
    readonly expectedReachableBlobDigests: readonly string[];
    readonly failAfterDomainReservation?: boolean;
}

interface PreparationState {
    status: "prepared" | "committed" | "released";
    readonly request: Readonly<Omit<NativeProjectCompositionRequestCandidate, "failAfterDomainReservation">>;
    readonly domainReservation: DomainSnapshotReservationCandidate;
    readonly blobBinding: NativeProjectV2BlobSetBinding;
    readonly compositionOwner: NativeProjectCompositionOwnerCandidate;
    readonly compositionState: CompositionState;
}
interface CompositionState {
    active: boolean;
    binding: NativeProjectCompositionBindingCandidate;
    domains: Map<DomainSnapshotName, ConsumedDomainSnapshotCandidate>;
    documentIndex: Map<DomainSnapshotName, Map<string, Uint8Array>>;
    blobOwner: ConsumedNativeProjectV2BlobSetOwner | null;
}

const preparations = new WeakMap<NativeProjectCompositionPreparationCandidate, PreparationState>();
const compositions = new WeakMap<NativeProjectCompositionOwnerCandidate, CompositionState>();
const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const SHA = /^[0-9a-f]{64}$/u, domains = ["game", "scene", "asset", "data"] as const;

function exact(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || Object.getPrototypeOf(value) !== Object.prototype)
        throw new TypeError(`${label} must be a plain record`);
    const descriptors = Object.getOwnPropertyDescriptors(value), names = Reflect.ownKeys(descriptors);
    if (names.some(name => typeof name === "symbol") || names.some(name => typeof name === "string" && !keys.includes(name))
        || keys.some(key => { const descriptor = descriptors[key]; return descriptor === undefined
            || !("value" in descriptor) || !descriptor.enumerable; }))
        throw new TypeError(`${label} fields are invalid`);
    return Object.fromEntries(keys.map(key => [key, descriptors[key]!.value]));
}
function integer(value: unknown, label: string): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
        throw new RangeError(`${label} is invalid`);
    return value;
}
function dense(value: unknown, length: number, label: string): readonly unknown[] {
    if (!Array.isArray(value) || value.length !== length) throw new RangeError(`${label} length is invalid`);
    const descriptors = Object.getOwnPropertyDescriptors(value), own = Reflect.ownKeys(descriptors);
    if (own.length !== length + 1 || !own.includes("length")) throw new TypeError(`${label} is sparse or adorned`);
    const result = [];
    for (let index = 0; index < length; index++) {
        const descriptor = descriptors[String(index)];
        if (descriptor === undefined || !("value" in descriptor) || !descriptor.enumerable)
            throw new TypeError(`${label} entries must be data properties`);
        result.push(descriptor.value);
    }
    return result;
}
function copyDenseFrozen(value: unknown, maximum: number, label: string): readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > maximum)
        throw new TypeError(`${label} must be a bounded frozen array`);
    return dense(value, value.length, label);
}
function stateOf(preparation: NativeProjectCompositionPreparationCandidate): PreparationState {
    if (typeof preparation !== "object" || preparation === null)
        throw new TypeError("composition preparation is foreign");
    const state = preparations.get(preparation);
    if (state === undefined) throw new TypeError("composition preparation is foreign");
    if (state.status !== "prepared") throw new Error(`composition preparation is ${state.status}`);
    return state;
}
function compositionState(owner: NativeProjectCompositionOwnerCandidate): CompositionState {
    if (typeof owner !== "object" || owner === null) throw new TypeError("composition owner is foreign");
    const state = compositions.get(owner);
    if (state === undefined) throw new TypeError("composition owner is foreign");
    if (!state.active) throw new Error("composition owner is destroyed");
    return state;
}

export function prepareNativeProjectComposition(value: unknown): NativeProjectCompositionPreparationCandidate {
    const request = exact(value, ["projectId", "projectRevision", "projectGeneration", "domains", "blobOwner",
        "expectedBlobGeneration", "expectedBlobSetDigest", "expectedReachableBlobDigests", "failAfterDomainReservation"], "composition request");
    if (typeof request["projectId"] !== "string" || !UUID7.test(request["projectId"]))
        throw new RangeError("composition Project ID is invalid");
    const projectId = request["projectId"] as string, projectRevision = integer(request["projectRevision"], "Project revision");
    const projectGeneration = integer(request["projectGeneration"], "Project generation");
    if (projectGeneration > projectRevision) throw new RangeError("Project generation exceeds revision");
    const domainRequests = dense(request["domains"], 4, "composition domain requests");
    const seen = new Set<DomainSnapshotName>(), reservationRequests = [], copiedDomains: DomainCompositionRequestCandidate[] = [];
    for (const raw of domainRequests) {
        const item = exact(raw, ["owner", "expectedDomain", "expectedRevision", "expectedGeneration",
            "expectedIndexDigest"], "domain composition request");
        const owner = item["owner"] as DomainSnapshotOwnerCandidate;
        const expectedDomain = item["expectedDomain"] as DomainSnapshotName;
        const expectedRevision = integer(item["expectedRevision"], "domain expected revision");
        const expectedGeneration = integer(item["expectedGeneration"], "domain expected generation");
        if (owner === null || typeof owner !== "object" || !domains.includes(expectedDomain)
            || seen.has(expectedDomain) || expectedRevision > projectRevision
            || expectedGeneration > projectGeneration || typeof item["expectedIndexDigest"] !== "string"
            || !SHA.test(item["expectedIndexDigest"]))
            throw new RangeError("domain composition relationship is invalid");
        const inspection = inspectDomainSnapshotOwner(owner, { projectId, domain: expectedDomain,
            revision: expectedRevision, generation: expectedGeneration, indexDigest: item["expectedIndexDigest"] });
        seen.add(expectedDomain); reservationRequests.push(Object.freeze({ owner, inspection }));
        copiedDomains.push(Object.freeze({ owner, expectedDomain, expectedRevision, expectedGeneration,
            expectedIndexDigest: item["expectedIndexDigest"] }));
    }
    if (domains.some(domain => !seen.has(domain))) throw new RangeError("composition domain set is incomplete");
    const blobOwner = request["blobOwner"] as NativeProjectV2BlobSetOwner;
    const expectedBlobGeneration = integer(request["expectedBlobGeneration"], "expected blob generation");
    if (blobOwner === null || typeof blobOwner !== "object"
        || expectedBlobGeneration !== projectGeneration
        || typeof request["expectedBlobSetDigest"] !== "string" || !SHA.test(request["expectedBlobSetDigest"]))
        throw new RangeError("BlobSet composition relationship is invalid");
    const reachable = Object.freeze(copyDenseFrozen(request["expectedReachableBlobDigests"], 262144,
        "expected reachable blob digests") as string[]);
    const domainReservation = reserveDomainSnapshotOwners(reservationRequests);
    let blobBinding: NativeProjectV2BlobSetBinding;
    try {
        if (request["failAfterDomainReservation"] === true) throw new Error("injected late composition failure");
        blobBinding = bindNativeProjectV2BlobSetOwner(blobOwner, projectId, expectedBlobGeneration,
            reachable, request["expectedBlobSetDigest"]);
    }
    catch (error) {
        releaseDomainSnapshotReservation(domainReservation);
        throw error;
    }
    try {
        const consumedDomains = previewDomainSnapshotReservationForBroker(domainReservation);
        const consumedBlobOwner = previewNativeProjectV2BlobSetBindingForBroker(blobOwner, blobBinding);
        const byDomain = new Map(consumedDomains.map(domain => [domain.binding.domain, domain]));
        const documentIndex = new Map<DomainSnapshotName, Map<string, Uint8Array>>();
        for (const domain of domains) documentIndex.set(domain, new Map(byDomain.get(domain)!.documents.map(document =>
            [`${document.descriptor.id.kind}:${document.descriptor.id.value}`, document.canonicalBytes])));
        const domainIndexDigests = Object.freeze(Object.fromEntries(domains.map(domain =>
            [domain, byDomain.get(domain)!.binding.indexDigest])) as Record<DomainSnapshotName, string>);
        const binding = Object.freeze({ projectId, projectRevision, projectGeneration, domainIndexDigests,
            blobSetDigest: consumedBlobOwner.setDigest,
            documentCount: consumedDomains.reduce((sum, domain) => sum + domain.descriptors.length, 0),
            blobCount: consumedBlobOwner.count });
        const compositionOwner = Object.freeze({}) as NativeProjectCompositionOwnerCandidate;
        const compositionStateRecord: CompositionState = { active: false, binding, domains: byDomain,
            documentIndex, blobOwner: consumedBlobOwner };
        compositions.set(compositionOwner, compositionStateRecord);
        const preparation = Object.freeze({}) as NativeProjectCompositionPreparationCandidate;
        preparations.set(preparation, { status: "prepared", domainReservation, blobBinding,
            compositionOwner, compositionState: compositionStateRecord,
            request: Object.freeze({ projectId, projectRevision, projectGeneration,
                domains: Object.freeze(copiedDomains), blobOwner, expectedBlobGeneration,
                expectedBlobSetDigest: request["expectedBlobSetDigest"], expectedReachableBlobDigests: reachable }) });
        return preparation;
    }
    catch (error) {
        abortNativeProjectV2BlobSetBinding(blobOwner, blobBinding);
        releaseDomainSnapshotReservation(domainReservation);
        throw error;
    }
}

export function releaseNativeProjectComposition(preparation: NativeProjectCompositionPreparationCandidate): void {
    const state = stateOf(preparation);
    // Both release operations are guaranteed by the private prepared state.
    abortNativeProjectV2BlobSetBinding(state.request.blobOwner, state.blobBinding);
    releaseDomainSnapshotReservation(state.domainReservation);
    state.compositionState.domains.clear(); state.compositionState.documentIndex.clear();
    state.compositionState.blobOwner = null;
    state.status = "released";
}

/** No callback, await, allocation authority, or injected failpoint exists after this entry point. */
export function commitNativeProjectComposition(preparation: NativeProjectCompositionPreparationCandidate):
NativeProjectCompositionOwnerCandidate {
    const state = stateOf(preparation);
    // Cross-type preflight happens before either irreversible state transition.
    assertDomainSnapshotReservationReady(state.domainReservation);
    assertNativeProjectV2BlobSetBindingReady(state.request.blobOwner, state.blobBinding);
    commitDomainSnapshotReservationForBroker(state.domainReservation);
    commitNativeProjectV2BlobSetBindingForBroker(state.request.blobOwner, state.blobBinding);
    state.compositionState.active = true;
    state.status = "committed";
    return state.compositionOwner;
}

export function inspectNativeProjectComposition(owner: NativeProjectCompositionOwnerCandidate):
NativeProjectCompositionBindingCandidate { return compositionState(owner).binding; }

export function copyComposedProjectDocumentBytes(owner: NativeProjectCompositionOwnerCandidate,
domain: DomainSnapshotName, id: ProjectStableId): Uint8Array | null {
    const state = compositionState(owner), index = state.documentIndex.get(domain);
    if (index === undefined) throw new RangeError("composition domain is invalid");
    return index.get(`${id.kind}:${id.value}`)?.slice() ?? null;
}
export function copyComposedProjectBlobBytes(owner: NativeProjectCompositionOwnerCandidate, digest: string): Uint8Array | null {
    const blobOwner = compositionState(owner).blobOwner!;
    return copyNativeProjectV2BlobBytes(blobOwner, digest);
}
export function destroyNativeProjectComposition(owner: NativeProjectCompositionOwnerCandidate): void {
    if (typeof owner !== "object" || owner === null) throw new TypeError("composition owner is foreign");
    const state = compositions.get(owner);
    if (state === undefined) throw new TypeError("composition owner is foreign");
    if (!state.active) return;
    destroyNativeProjectV2BlobSetOwner(state.blobOwner!);
    state.blobOwner = null; state.domains.clear(); state.documentIndex.clear(); state.active = false;
}
