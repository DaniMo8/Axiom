import { PROJECT_STABLE_ID_KINDS, projectStableIdKey, validateProjectStableId,
    type ProjectStableId } from "../src/project/project-domain-identity.ts";
import type { CandidateNavigationRequest, CandidateNavigationResolution, CandidateNavigationResolver,
    CandidateSemanticFocusTarget } from "./project-navigation-candidate.ts";

export type CandidateAuthoringDomain = "game" | "scene" | "asset" | "data";
export interface CandidateRouteDescriptorInput {
    readonly routeId: string;
    readonly domain: CandidateAuthoringDomain;
    readonly viewId: string;
    readonly acceptedResourceKinds: readonly string[];
    readonly legacyAliases: readonly string[];
}
export interface CandidateRouteDescriptor extends CandidateRouteDescriptorInput {}
export interface CandidateRouteRegistry {
    readonly format: "AXROUTEREGISTRY1";
    readonly generation: number;
    readonly routes: readonly CandidateRouteDescriptor[];
}
export interface CandidateResourceRouteInput {
    readonly resourceId: ProjectStableId;
    readonly documentId: ProjectStableId;
    readonly documentRevision: number;
    readonly routeId: string;
    readonly availability: "ready" | "unloaded" | "missing" | "forbidden";
    readonly reasonCode: string | null;
    readonly reason: string | null;
    readonly displayLabel: string | null;
}
export interface CandidateProjectRouteIndex {
    readonly format: "AXPROJECTROUTEINDEX1";
    readonly projectId: ProjectStableId;
    readonly projectRevision: number;
    readonly routeRegistryGeneration: number;
    readonly entryCount: number;
}
export interface CandidateResolvedRoute {
    readonly route: CandidateRouteDescriptor;
    readonly usedLegacyAlias: boolean;
}

const TOKEN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+){0,7}$/u, CODE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+){0,7}$/u;
const domains = new Set<CandidateAuthoringDomain>(["game", "scene", "asset", "data"]);
const stableKinds = new Set<string>(PROJECT_STABLE_ID_KINDS);
const registries = new WeakMap<CandidateRouteRegistry, ReadonlyMap<string, CandidateResolvedRoute>>();
const indexes = new WeakMap<CandidateProjectRouteIndex, ReadonlyMap<string, CandidateResourceRouteInput>>();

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
function integer(value: unknown, label: string): number {
    if (!Number.isSafeInteger(value) || (value as number) < 0 || (value as number) > 0xffff_ffff)
        throw new RangeError(label + " is invalid");
    return value as number;
}
function id(value: unknown, label: string, kind?: string): ProjectStableId {
    const row = exact(value, ["kind", "value"], label),
        owned = validateProjectStableId(Object.freeze({ kind: row["kind"], value: row["value"] }));
    if (kind !== undefined && owned.kind !== kind) throw new TypeError(label + " has the wrong kind");
    return owned;
}
function text(value: unknown, label: string, maximum = 128): string {
    if (typeof value !== "string" || value.length < 1 || value.length > maximum || value.trim() !== value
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
function tokenList(value: unknown, label: string, maximum: number): readonly string[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > maximum)
        throw new TypeError(label + " is invalid");
    const output = value.map(item => {
        if (typeof item !== "string" || !TOKEN.test(item)
            || label === "accepted resource kinds" && !stableKinds.has(item)) throw new TypeError(label + " is invalid");
        return item;
    });
    if (new Set(output).size !== output.length) throw new TypeError(label + " contains duplicates");
    return Object.freeze(output);
}
function route(value: unknown): CandidateRouteDescriptor {
    const row = exact(value, ["routeId", "domain", "viewId", "acceptedResourceKinds", "legacyAliases"], "route descriptor"),
        routeId = row["routeId"], domain = row["domain"], viewId = row["viewId"],
        acceptedResourceKinds = tokenList(row["acceptedResourceKinds"], "accepted resource kinds", 64),
        legacyAliases = tokenList(row["legacyAliases"], "legacy route aliases", 4);
    if (typeof routeId !== "string" || !TOKEN.test(routeId) || typeof viewId !== "string" || !TOKEN.test(viewId)
        || typeof domain !== "string" || !domains.has(domain as CandidateAuthoringDomain))
        throw new TypeError("route vocabulary is invalid");
    if (legacyAliases.some(alias => alias !== "world" && alias !== "assets")
        || routeId === "scene" && legacyAliases.some(alias => alias !== "world")
        || routeId === "asset" && legacyAliases.some(alias => alias !== "assets")
        || routeId !== "scene" && routeId !== "asset" && legacyAliases.length !== 0)
        throw new TypeError("legacy route alias is not a bounded migration token");
    return Object.freeze({ routeId, domain: domain as CandidateAuthoringDomain, viewId,
        acceptedResourceKinds, legacyAliases });
}

/** Isolated immutable route registry candidate; no descriptor owns DOM or authored state. */
export function candidateCreateRouteRegistry(generationInput: number,
routeInputs: readonly CandidateRouteDescriptorInput[]): CandidateRouteRegistry {
    const generation = integer(generationInput, "route registry generation");
    if (!Array.isArray(routeInputs) || !Object.isFrozen(routeInputs) || routeInputs.length < 4 || routeInputs.length > 256)
        throw new TypeError("route registry input is invalid");
    const routes = Object.freeze(routeInputs.map(route)), lookup = new Map<string, CandidateResolvedRoute>(),
        required = new Set<CandidateAuthoringDomain>();
    for (const descriptor of routes) {
        if (lookup.has(descriptor.routeId)) throw new TypeError("route ID is duplicated");
        lookup.set(descriptor.routeId, Object.freeze({ route: descriptor, usedLegacyAlias: false }));
        required.add(descriptor.domain);
        for (const alias of descriptor.legacyAliases) {
            if (lookup.has(alias)) throw new TypeError("route alias collides");
            lookup.set(alias, Object.freeze({ route: descriptor, usedLegacyAlias: true }));
        }
    }
    if (required.size !== 4) throw new TypeError("route registry must expose all four authoring domains");
    const registry = Object.freeze({ format: "AXROUTEREGISTRY1" as const, generation, routes });
    registries.set(registry, lookup);
    return registry;
}

export function candidateResolveRoute(registry: CandidateRouteRegistry, routeHint: string): CandidateResolvedRoute {
    const lookup = registries.get(registry);
    if (lookup === undefined || !Object.isFrozen(registry)) throw new TypeError("route registry is foreign");
    if (typeof routeHint !== "string" || !TOKEN.test(routeHint)) throw new TypeError("route hint is invalid");
    const resolved = lookup.get(routeHint);
    if (resolved === undefined) throw new RangeError("route is not registered");
    return resolved;
}
function resourceEntry(value: unknown, registry: CandidateRouteRegistry): CandidateResourceRouteInput {
    const row = exact(value, ["resourceId", "documentId", "documentRevision", "routeId", "availability", "reasonCode",
        "reason", "displayLabel"], "resource route entry"), routeId = row["routeId"], availability = row["availability"],
        reasonCode = row["reasonCode"], reason = row["reason"], displayLabel = row["displayLabel"];
    if (typeof routeId !== "string" || candidateResolveRoute(registry, routeId).usedLegacyAlias
        || availability !== "ready" && availability !== "unloaded" && availability !== "missing" && availability !== "forbidden")
        throw new TypeError("resource route entry vocabulary is invalid");
    const descriptor = candidateResolveRoute(registry, routeId).route,
        resourceId = id(row["resourceId"], "indexed resource ID"), documentId = id(row["documentId"], "indexed document ID");
    if (!descriptor.acceptedResourceKinds.includes(resourceId.kind))
        throw new TypeError("route does not accept indexed resource kind");
    if ((availability === "ready") !== (reasonCode === null && reason === null)
        || reasonCode !== null && (typeof reasonCode !== "string" || !CODE.test(reasonCode))
        || reason !== null && text(reason, "resource unavailable reason", 256) !== reason
        || displayLabel !== null && text(displayLabel, "authorized display label", 128) !== displayLabel)
        throw new TypeError("resource route availability is invalid");
    return Object.freeze({ resourceId, documentId, documentRevision: integer(row["documentRevision"], "document revision"),
        routeId, availability, reasonCode: reasonCode as string | null, reason: reason as string | null,
        displayLabel: displayLabel as string | null });
}

/** Builds an O(1) Project-bound index from exact typed resource IDs. */
export function candidateCreateProjectRouteIndex(projectIdInput: ProjectStableId, projectRevisionInput: number,
registry: CandidateRouteRegistry, entryInputs: readonly CandidateResourceRouteInput[]): CandidateProjectRouteIndex {
    if (!registries.has(registry)) throw new TypeError("route registry is foreign");
    if (!Array.isArray(entryInputs) || !Object.isFrozen(entryInputs) || entryInputs.length > 262_144)
        throw new TypeError("Project route index entries are invalid");
    const projectId = id(projectIdInput, "route index Project ID", "project"), entries = new Map<string, CandidateResourceRouteInput>();
    for (const input of entryInputs) {
        const entry = resourceEntry(input, registry), key = projectStableIdKey(entry.resourceId);
        if (entries.has(key)) throw new TypeError("Project route index contains duplicate resource ID");
        entries.set(key, entry);
    }
    const index = Object.freeze({ format: "AXPROJECTROUTEINDEX1" as const, projectId,
        projectRevision: integer(projectRevisionInput, "route index Project revision"),
        routeRegistryGeneration: registry.generation, entryCount: entries.size });
    indexes.set(index, entries);
    return index;
}

function focus(request: CandidateNavigationRequest, resourceId: ProjectStableId): CandidateSemanticFocusTarget | null {
    if (request.focusIntent === "preserve") return null;
    const primary = request.selection?.selections.find(item => item.selectionKey === request.selection?.primaryKey) ?? null,
        propertyPath = request.focusIntent === "property-control" && primary !== null ? primary.path : Object.freeze([]);
    return Object.freeze({ kind: request.focusIntent, projectId: request.projectId, routeId: request.routeId,
        resourceId: request.focusIntent === "route-heading" ? null : resourceId, propertyPath });
}

/** Stable-ID-only resolver for the shared navigation preview boundary. */
export function candidateCreateProjectNavigationResolver(registry: CandidateRouteRegistry,
index: CandidateProjectRouteIndex): CandidateNavigationResolver {
    const routes = registries.get(registry), resources = indexes.get(index);
    if (routes === undefined || resources === undefined || index.routeRegistryGeneration !== registry.generation)
        throw new TypeError("route resolver authorities are invalid");
    return Object.freeze((request: CandidateNavigationRequest): CandidateNavigationResolution => {
        if (projectStableIdKey(request.projectId) !== projectStableIdKey(index.projectId)
            || request.expectedProjectRevision !== index.projectRevision
            || request.expectedRouteRegistryGeneration !== registry.generation) throw new Error("route resolver authority is stale");
        const resolvedRoute = candidateResolveRoute(registry, request.routeId);
        if (resolvedRoute.usedLegacyAlias) throw new TypeError("navigation requests must use canonical route IDs");
        const primary = request.selection?.selections.find(item => item.selectionKey === request.selection?.primaryKey) ?? null,
            targetId = primary?.resourceId ?? request.documentId, entry = resources.get(projectStableIdKey(targetId));
        if (entry === undefined) return Object.freeze({ availability: "missing", reasonCode: "TARGET_NOT_INDEXED",
            reason: "The exact target is not present in this Project revision.", resolvedDocumentRevision:
                request.expectedDocumentRevision, focusTarget: null });
        if (entry.routeId !== resolvedRoute.route.routeId
            || projectStableIdKey(entry.documentId) !== projectStableIdKey(request.documentId))
            throw new Error("indexed target belongs to another route or document");
        return Object.freeze({ availability: entry.availability, reasonCode: entry.reasonCode, reason: entry.reason,
            resolvedDocumentRevision: entry.documentRevision,
            focusTarget: entry.availability === "ready" ? focus(request, targetId) : null });
    });
}
