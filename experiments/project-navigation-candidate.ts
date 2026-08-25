import { projectStableIdKey, validateProjectStableId, type ProjectStableId } from "../src/project/project-domain-identity.ts";
import { candidateValidateProjectMultiSelection, type CandidateProjectMultiSelection,
    type CandidateSelectionPathSegment } from "./project-selection-descriptor-candidate.ts";

export type CandidateNavigationSource = "activity-rail" | "browser" | "viewport" | "graph" | "table" | "inspector"
    | "problem" | "receipt" | "breadcrumb" | "palette" | "deep-link" | "history" | "agent";
export type CandidateNavigationMode = "open" | "locate" | "reveal" | "return";
export type CandidateFocusIntent = "preserve" | "route-heading" | "resource-heading" | "primary-selection"
    | "property-control" | "problem-row";
export type CandidateHistoryIntent = "push" | "replace" | "none";
export type CandidateNavigationAvailability = "ready" | "unloaded" | "missing" | "forbidden" | "blocked";
export interface CandidateNavigationEffects {
    readonly activateRoute: boolean;
    readonly openDocument: boolean;
    readonly reveal: boolean;
    readonly select: boolean;
}
export interface CandidateNavigationSnapshot {
    readonly projectId: ProjectStableId;
    readonly projectRevision: number;
    readonly routeRegistryGeneration: number;
    readonly selectionGeneration: number;
    readonly activeRouteId: string;
    readonly activeDocumentId: ProjectStableId;
    readonly activeDocumentRevision: number;
}
export interface CandidateNavigationRequest {
    readonly requestId: ProjectStableId;
    readonly source: CandidateNavigationSource;
    readonly mode: CandidateNavigationMode;
    readonly projectId: ProjectStableId;
    readonly expectedProjectRevision: number;
    readonly expectedRouteRegistryGeneration: number;
    readonly expectedSelectionGeneration: number;
    readonly routeId: string;
    readonly documentId: ProjectStableId;
    readonly expectedDocumentRevision: number;
    readonly selection: CandidateProjectMultiSelection | null;
    readonly effects: CandidateNavigationEffects;
    readonly focusIntent: CandidateFocusIntent;
    readonly historyIntent: CandidateHistoryIntent;
    readonly returnTrailId: ProjectStableId | null;
}
export interface CandidateSemanticFocusTarget {
    readonly kind: Exclude<CandidateFocusIntent, "preserve">;
    readonly projectId: ProjectStableId;
    readonly routeId: string;
    readonly resourceId: ProjectStableId | null;
    readonly propertyPath: readonly CandidateSelectionPathSegment[];
}
export interface CandidateNavigationResolution {
    readonly availability: CandidateNavigationAvailability;
    readonly reasonCode: string | null;
    readonly reason: string | null;
    readonly resolvedDocumentRevision: number;
    readonly focusTarget: CandidateSemanticFocusTarget | null;
}
export interface CandidateNavigationPreview {
    readonly format: "AXNAVPREVIEW1";
    readonly intentDigest: string;
    readonly requestId: ProjectStableId;
    readonly projectId: ProjectStableId;
    readonly projectRevision: number;
    readonly routeRegistryGeneration: number;
    readonly selectionGeneration: number;
    readonly routeId: string;
    readonly documentId: ProjectStableId;
    readonly documentRevision: number;
    readonly selection: CandidateProjectMultiSelection | null;
    readonly effects: CandidateNavigationEffects;
    readonly availability: CandidateNavigationAvailability;
    readonly reasonCode: string | null;
    readonly reason: string | null;
    readonly focusTarget: CandidateSemanticFocusTarget | null;
    readonly historyIntent: CandidateHistoryIntent;
    readonly returnTrailId: ProjectStableId | null;
}
export type CandidateNavigationOutcome = "navigated" | "unavailable" | "blocked" | "superseded" | "failed";
export interface CandidateNavigationPublication {
    readonly outcome: CandidateNavigationOutcome;
    readonly receiptId: ProjectStableId;
    readonly projectRevision: number;
    readonly routeId: string;
    readonly selectionGeneration: number;
    readonly diagnosticId: ProjectStableId | null;
}
export interface CandidateNavigationReceipt extends CandidateNavigationPublication {
    readonly format: "AXNAVRECEIPT1";
    readonly intentDigest: string;
    readonly requestId: ProjectStableId;
    readonly projectId: ProjectStableId;
    readonly selection: CandidateProjectMultiSelection | null;
    readonly availability: CandidateNavigationAvailability;
    readonly reasonCode: string | null;
    readonly reason: string | null;
    readonly focusTarget: CandidateSemanticFocusTarget | null;
    readonly returnTrailId: ProjectStableId | null;
}
export interface CandidateNavigationAcknowledgement {
    readonly format: "AXNAVACK1";
    readonly intentDigest: string;
    readonly receiptId: ProjectStableId;
    readonly subscriberId: ProjectStableId;
    readonly selectionGeneration: number;
}
export interface CandidateNavigationCoordinator {
    readonly publish: (preview: CandidateNavigationPreview) => CandidateNavigationPublication;
    readonly lookup: (intentDigest: string) => CandidateNavigationPublication | null;
}
export type CandidateNavigationDigest = (bytes: Uint8Array) => Promise<string>;
export type CandidateNavigationResolver = (request: CandidateNavigationRequest) => CandidateNavigationResolution;

const ROUTE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+){0,7}$/u, HASH = /^[0-9a-f]{64}$/u,
    CODE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+){0,7}$/u,
    PATH_KIND = /^[a-z][a-z0-9]*(?:-[a-z0-9]+){0,7}$/u,
    PATH_VALUE = /^(?:[a-z][a-z0-9]*(?:[.:-][a-z0-9]+)*|[0-9a-f]{32}|[0-9a-f]{64}|[0-9a-f]{8}-[0-9a-f-]{27,28})$/u;
const sources = new Set<CandidateNavigationSource>(["activity-rail", "browser", "viewport", "graph", "table", "inspector",
    "problem", "receipt", "breadcrumb", "palette", "deep-link", "history", "agent"]);
const modes = new Set<CandidateNavigationMode>(["open", "locate", "reveal", "return"]);
const focuses = new Set<CandidateFocusIntent>(["preserve", "route-heading", "resource-heading", "primary-selection",
    "property-control", "problem-row"]);
const histories = new Set<CandidateHistoryIntent>(["push", "replace", "none"]);
const availabilities = new Set<CandidateNavigationAvailability>(["ready", "unloaded", "missing", "forbidden", "blocked"]);
const authenticPreviews = new WeakMap<CandidateNavigationPreview, CandidateNavigationRequest>();
const consumedPreviews = new WeakSet<CandidateNavigationPreview>();
const receiptAcknowledgements = new WeakMap<CandidateNavigationReceipt, Set<string>>();

function exact(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value)) throw new TypeError(label + " is invalid");
    const descriptors = Object.getOwnPropertyDescriptors(value), prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null
        || Object.keys(descriptors).sort().join("|") !== [...keys].sort().join("|")) throw new TypeError(label + " is invalid");
    const output: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
        const descriptor = descriptors[key];
        if (descriptor === undefined || !("value" in descriptor) || descriptor.get !== undefined || descriptor.set !== undefined
            || descriptor.writable || descriptor.configurable || !descriptor.enumerable) throw new TypeError(label + " is invalid");
        output[key] = descriptor.value;
    }
    return output;
}
function id(value: unknown, label: string, kind?: string): ProjectStableId {
    const row = exact(value, ["kind", "value"], label),
        owned = validateProjectStableId(Object.freeze({ kind: row["kind"], value: row["value"] }));
    if (kind !== undefined && owned.kind !== kind) throw new TypeError(label + " has the wrong kind");
    return owned;
}
function integer(value: unknown, label: string): number {
    if (!Number.isSafeInteger(value) || (value as number) < 0 || (value as number) > 0xffff_ffff)
        throw new RangeError(label + " is invalid");
    return value as number;
}
function safeText(value: unknown, label: string): string {
    if (typeof value !== "string" || value.length < 1 || value.length > 256 || value.trim() !== value
        || value !== value.normalize("NFC") || /[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(value))
        throw new TypeError(label + " is invalid");
    for (let index = 0; index < value.length; index += 1) {
        const unit = value.charCodeAt(index);
        if (unit >= 0xd800 && unit <= 0xdbff) {
            if (index + 1 >= value.length) throw new TypeError(label + " is invalid");
            const next = value.charCodeAt(index + 1);
            if (next < 0xdc00 || next > 0xdfff) throw new TypeError(label + " is invalid");
            index += 1;
        } else if (unit >= 0xdc00 && unit <= 0xdfff) throw new TypeError(label + " is invalid");
    }
    return value;
}
function ownEffects(value: unknown): CandidateNavigationEffects {
    const row = exact(value, ["activateRoute", "openDocument", "reveal", "select"], "navigation effects");
    for (const field of Object.values(row)) if (typeof field !== "boolean") throw new TypeError("navigation effects are invalid");
    return Object.freeze({ activateRoute: row["activateRoute"] as boolean, openDocument: row["openDocument"] as boolean,
        reveal: row["reveal"] as boolean, select: row["select"] as boolean });
}
function ownSnapshot(value: unknown): CandidateNavigationSnapshot {
    const row = exact(value, ["projectId", "projectRevision", "routeRegistryGeneration", "selectionGeneration", "activeRouteId",
        "activeDocumentId", "activeDocumentRevision"], "navigation snapshot"), activeRouteId = row["activeRouteId"];
    if (typeof activeRouteId !== "string" || !ROUTE.test(activeRouteId)) throw new TypeError("active route is invalid");
    return Object.freeze({ projectId: id(row["projectId"], "snapshot Project ID", "project"),
        projectRevision: integer(row["projectRevision"], "Project revision"),
        routeRegistryGeneration: integer(row["routeRegistryGeneration"], "route registry generation"),
        selectionGeneration: integer(row["selectionGeneration"], "selection generation"), activeRouteId,
        activeDocumentId: id(row["activeDocumentId"], "active document ID"),
        activeDocumentRevision: integer(row["activeDocumentRevision"], "active document revision") });
}
function ownRequest(value: unknown): CandidateNavigationRequest {
    const keys = ["requestId", "source", "mode", "projectId", "expectedProjectRevision", "expectedRouteRegistryGeneration",
        "expectedSelectionGeneration", "routeId", "documentId", "expectedDocumentRevision", "selection", "effects",
        "focusIntent", "historyIntent", "returnTrailId"];
    const row = exact(value, keys, "navigation request"), source = row["source"], mode = row["mode"], routeId = row["routeId"],
        focusIntent = row["focusIntent"], historyIntent = row["historyIntent"], rawSelection = row["selection"],
        selection = rawSelection === null ? null : candidateValidateProjectMultiSelection(rawSelection);
    if (typeof source !== "string" || !sources.has(source as CandidateNavigationSource)
        || typeof mode !== "string" || !modes.has(mode as CandidateNavigationMode)
        || typeof routeId !== "string" || !ROUTE.test(routeId)
        || typeof focusIntent !== "string" || !focuses.has(focusIntent as CandidateFocusIntent)
        || typeof historyIntent !== "string" || !histories.has(historyIntent as CandidateHistoryIntent))
        throw new TypeError("navigation request vocabulary is invalid");
    const projectId = id(row["projectId"], "request Project ID", "project"),
        returnTrailId = row["returnTrailId"] === null ? null : id(row["returnTrailId"], "return trail ID");
    if (selection !== null && projectStableIdKey(selection.projectId) !== projectStableIdKey(projectId))
        throw new TypeError("navigation selection belongs to another Project");
    return Object.freeze({ requestId: id(row["requestId"], "navigation request ID", "receipt"),
        source: source as CandidateNavigationSource, mode: mode as CandidateNavigationMode, projectId,
        expectedProjectRevision: integer(row["expectedProjectRevision"], "expected Project revision"),
        expectedRouteRegistryGeneration: integer(row["expectedRouteRegistryGeneration"], "expected route registry generation"),
        expectedSelectionGeneration: integer(row["expectedSelectionGeneration"], "expected selection generation"), routeId,
        documentId: id(row["documentId"], "navigation document ID"),
        expectedDocumentRevision: integer(row["expectedDocumentRevision"], "expected document revision"), selection,
        effects: ownEffects(row["effects"]), focusIntent: focusIntent as CandidateFocusIntent,
        historyIntent: historyIntent as CandidateHistoryIntent, returnTrailId });
}
function ownPath(value: unknown): readonly CandidateSelectionPathSegment[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > 16)
        throw new TypeError("semantic focus path is invalid");
    return Object.freeze(value.map((item, index) => {
        const row = exact(item, ["kind", "value"], "semantic focus path segment"), kind = row["kind"], raw = row["value"];
        if (typeof kind !== "string" || !PATH_KIND.test(kind) || typeof raw !== "string" || raw.length > 128
            || raw !== raw.normalize("NFC") || !PATH_VALUE.test(raw))
            throw new TypeError("semantic focus path " + index + " is invalid");
        return Object.freeze({ kind, value: raw });
    }));
}
function ownFocus(value: unknown, request: CandidateNavigationRequest): CandidateSemanticFocusTarget | null {
    if (value === null) return null;
    const row = exact(value, ["kind", "projectId", "routeId", "resourceId", "propertyPath"], "semantic focus target"),
        kind = row["kind"], routeId = row["routeId"], propertyPath = ownPath(row["propertyPath"]);
    if (typeof kind !== "string" || kind === "preserve" || !focuses.has(kind as CandidateFocusIntent)
        || kind !== request.focusIntent || routeId !== request.routeId)
        throw new TypeError("semantic focus target is incompatible");
    const projectId = id(row["projectId"], "focus Project ID", "project"),
        resourceId = row["resourceId"] === null ? null : id(row["resourceId"], "focus resource ID");
    if (projectStableIdKey(projectId) !== projectStableIdKey(request.projectId)) throw new TypeError("focus Project differs");
    const primary = request.selection?.selections.find(item => item.selectionKey === request.selection?.primaryKey) ?? null,
        resourceMatchesPrimary = primary !== null && resourceId !== null
            && projectStableIdKey(primary.resourceId) === projectStableIdKey(resourceId);
    if (kind === "route-heading" && (resourceId !== null || propertyPath.length !== 0)
        || kind === "resource-heading" && (resourceId === null || propertyPath.length !== 0)
        || kind === "primary-selection" && !resourceMatchesPrimary
        || kind === "property-control" && (!resourceMatchesPrimary || propertyPath.length === 0)
        || kind === "problem-row" && propertyPath.length !== 0)
        throw new TypeError("semantic focus target shape is invalid");
    return Object.freeze({ kind: kind as Exclude<CandidateFocusIntent, "preserve">, projectId, routeId,
        resourceId, propertyPath });
}
function ownResolution(value: unknown, request: CandidateNavigationRequest): CandidateNavigationResolution {
    const row = exact(value, ["availability", "reasonCode", "reason", "resolvedDocumentRevision", "focusTarget"],
        "navigation resolution"), availability = row["availability"], reasonCode = row["reasonCode"], reason = row["reason"];
    if (typeof availability !== "string" || !availabilities.has(availability as CandidateNavigationAvailability))
        throw new TypeError("navigation availability is invalid");
    const ready = availability === "ready";
    if (ready !== (reason === null && reasonCode === null)
        || reasonCode !== null && (typeof reasonCode !== "string" || !CODE.test(reasonCode))
        || reason !== null && safeText(reason, "navigation reason") !== reason) throw new TypeError("navigation reason is invalid");
    const focusTarget = ownFocus(row["focusTarget"], request);
    if (ready && (request.focusIntent === "preserve") !== (focusTarget === null) || !ready && focusTarget !== null)
        throw new TypeError("navigation focus outcome is invalid");
    return Object.freeze({ availability: availability as CandidateNavigationAvailability,
        reasonCode: reasonCode as string | null, reason: reason as string | null,
        resolvedDocumentRevision: integer(row["resolvedDocumentRevision"], "resolved document revision"), focusTarget });
}
function canonical(request: CandidateNavigationRequest, resolution: CandidateNavigationResolution): Uint8Array {
    const selection = request.selection?.selections.map(item => [item.resourceId.kind, item.resourceId.value,
        item.path.map(segment => [segment.kind, segment.value])]) ?? null;
    const body = { requestId: projectStableIdKey(request.requestId), source: request.source, mode: request.mode,
        projectId: projectStableIdKey(request.projectId), projectRevision: request.expectedProjectRevision,
        routeRegistryGeneration: request.expectedRouteRegistryGeneration, selectionGeneration: request.expectedSelectionGeneration,
        routeId: request.routeId, documentId: projectStableIdKey(request.documentId),
        documentRevision: request.expectedDocumentRevision, selection, primary: request.selection?.primaryKey ?? null,
        anchor: request.selection?.anchorKey ?? null, effects: request.effects, focusIntent: request.focusIntent,
        historyIntent: request.historyIntent, returnTrailId: request.returnTrailId === null
            ? null : projectStableIdKey(request.returnTrailId), availability: resolution.availability,
        reasonCode: resolution.reasonCode };
    return new TextEncoder().encode(JSON.stringify(body));
}

/** Isolated R3 navigation candidate. It is not production-importable or approved. */
export async function candidatePrepareNavigation(snapshotInput: CandidateNavigationSnapshot,
requestInput: CandidateNavigationRequest, resolver: CandidateNavigationResolver,
digest: CandidateNavigationDigest): Promise<CandidateNavigationPreview> {
    if (typeof resolver !== "function" || typeof digest !== "function") throw new TypeError("navigation adapters are invalid");
    const snapshot = ownSnapshot(snapshotInput), request = ownRequest(requestInput);
    if (projectStableIdKey(snapshot.projectId) !== projectStableIdKey(request.projectId)
        || snapshot.projectRevision !== request.expectedProjectRevision
        || snapshot.routeRegistryGeneration !== request.expectedRouteRegistryGeneration
        || snapshot.selectionGeneration !== request.expectedSelectionGeneration
        || request.selection !== null && request.selection.generation !== snapshot.selectionGeneration)
        throw new Error("navigation authority is stale");
    const resolution = ownResolution(resolver(request), request);
    if (resolution.resolvedDocumentRevision !== request.expectedDocumentRevision)
        throw new Error("navigation document revision is stale");
    const intentDigest = await digest(canonical(request, resolution));
    if (typeof intentDigest !== "string" || !HASH.test(intentDigest)) throw new TypeError("navigation digest is invalid");
    const preview = Object.freeze({ format: "AXNAVPREVIEW1" as const, intentDigest, requestId: request.requestId,
        projectId: request.projectId, projectRevision: request.expectedProjectRevision,
        routeRegistryGeneration: request.expectedRouteRegistryGeneration,
        selectionGeneration: request.expectedSelectionGeneration, routeId: request.routeId,
        documentId: request.documentId, documentRevision: request.expectedDocumentRevision,
        selection: request.selection, effects: request.effects, availability: resolution.availability,
        reasonCode: resolution.reasonCode, reason: resolution.reason, focusTarget: resolution.focusTarget,
        historyIntent: request.historyIntent, returnTrailId: request.returnTrailId });
    authenticPreviews.set(preview, request);
    return preview;
}
function publication(value: unknown): CandidateNavigationPublication {
    const row = exact(value, ["outcome", "receiptId", "projectRevision", "routeId", "selectionGeneration", "diagnosticId"],
        "navigation publication"), outcome = row["outcome"], routeId = row["routeId"];
    if (outcome !== "navigated" && outcome !== "unavailable" && outcome !== "blocked"
        && outcome !== "superseded" && outcome !== "failed" || typeof routeId !== "string" || !ROUTE.test(routeId))
        throw new TypeError("navigation publication is invalid");
    return Object.freeze({ outcome, receiptId: id(row["receiptId"], "navigation receipt ID", "receipt"),
        projectRevision: integer(row["projectRevision"], "published Project revision"), routeId,
        selectionGeneration: integer(row["selectionGeneration"], "published selection generation"),
        diagnosticId: row["diagnosticId"] === null ? null : id(row["diagnosticId"], "navigation diagnostic ID") });
}

/** Commits one authentic preview once; unknown coordinator outcomes require authoritative lookup. */
export function candidateCommitNavigation(preview: CandidateNavigationPreview, currentInput: CandidateNavigationSnapshot,
coordinator: CandidateNavigationCoordinator): CandidateNavigationReceipt {
    const request = authenticPreviews.get(preview);
    if (request === undefined || consumedPreviews.has(preview) || !Object.isFrozen(preview))
        throw new TypeError("navigation preview is foreign or consumed");
    if (typeof coordinator !== "object" || coordinator === null || typeof coordinator.publish !== "function"
        || typeof coordinator.lookup !== "function") throw new TypeError("navigation coordinator is invalid");
    const current = ownSnapshot(currentInput);
    if (projectStableIdKey(current.projectId) !== projectStableIdKey(preview.projectId)
        || current.projectRevision !== preview.projectRevision
        || current.routeRegistryGeneration !== preview.routeRegistryGeneration
        || current.selectionGeneration !== preview.selectionGeneration
        || projectStableIdKey(current.activeDocumentId) !== projectStableIdKey(preview.documentId)
        || current.activeDocumentRevision !== preview.documentRevision) throw new Error("navigation preview is stale");
    consumedPreviews.add(preview);
    let result: CandidateNavigationPublication;
    try {
        result = publication(coordinator.publish(preview));
    } catch (error) {
        const known = coordinator.lookup(preview.intentDigest);
        if (known === null) throw error;
        result = publication(known);
    }
    if (result.outcome === "navigated" && preview.availability !== "ready"
        || result.outcome === "unavailable" && preview.availability === "ready")
        throw new Error("navigation coordinator outcome is incompatible");
    const expectedGeneration = result.outcome === "navigated" && preview.effects.select
        ? preview.selectionGeneration + 1 : preview.selectionGeneration;
    if (result.projectRevision !== preview.projectRevision || result.selectionGeneration !== expectedGeneration
        || preview.effects.activateRoute && result.routeId !== preview.routeId)
        throw new Error("navigation coordinator publication broke atomic fences");
    const receipt = Object.freeze({ format: "AXNAVRECEIPT1" as const, ...result, intentDigest: preview.intentDigest,
        requestId: request.requestId, projectId: request.projectId, selection: preview.selection,
        availability: preview.availability, reasonCode: preview.reasonCode, reason: preview.reason,
        focusTarget: result.outcome === "navigated" ? preview.focusTarget : null, returnTrailId: preview.returnTrailId });
    receiptAcknowledgements.set(receipt, new Set<string>());
    return receipt;
}

/** Bounded process-local acknowledgement; adapters must not republish selection in response. */
export function candidateAcknowledgeNavigation(receipt: CandidateNavigationReceipt, subscriberInput: ProjectStableId,
expectedSelectionGeneration: number): CandidateNavigationAcknowledgement {
    const acknowledgements = receiptAcknowledgements.get(receipt);
    if (acknowledgements === undefined || !Object.isFrozen(receipt)) throw new TypeError("navigation receipt is foreign");
    const subscriberId = id(subscriberInput, "navigation subscriber ID", "receipt"),
        subscriberKey = projectStableIdKey(subscriberId);
    if (!Number.isSafeInteger(expectedSelectionGeneration)
        || expectedSelectionGeneration !== receipt.selectionGeneration) throw new Error("acknowledgement generation is stale");
    if (acknowledgements.has(subscriberKey)) throw new Error("navigation receipt was already acknowledged by subscriber");
    if (acknowledgements.size >= 64) throw new RangeError("navigation acknowledgement subscriber capacity exceeded");
    acknowledgements.add(subscriberKey);
    return Object.freeze({ format: "AXNAVACK1", intentDigest: receipt.intentDigest, receiptId: receipt.receiptId,
        subscriberId, selectionGeneration: receipt.selectionGeneration });
}
