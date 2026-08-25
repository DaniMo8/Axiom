import { projectStableIdKey, validateProjectStableId, type ProjectStableId } from "../src/project/project-domain-identity.ts";

export type CandidateSelectionOrigin = "browser" | "viewport" | "graph" | "table" | "inspector" | "problem" | "agent";
export type CandidateSelectionAvailability = "available" | "unloaded" | "missing" | "forbidden";
export interface CandidateSelectionPathSegment { readonly kind: string; readonly value: string; }
export interface CandidateProjectSelectionInput {
    readonly projectId: ProjectStableId;
    readonly resourceId: ProjectStableId;
    readonly path: readonly CandidateSelectionPathSegment[];
    readonly generation: number;
    readonly origin: CandidateSelectionOrigin;
    readonly availability: CandidateSelectionAvailability;
    readonly unavailableReason: string | null;
}
export interface CandidateProjectSelection {
    readonly projectId: ProjectStableId;
    readonly resourceId: ProjectStableId;
    readonly path: readonly CandidateSelectionPathSegment[];
    readonly generation: number;
    readonly origin: CandidateSelectionOrigin;
    readonly availability: CandidateSelectionAvailability;
    readonly unavailableReason: string | null;
    readonly resourceKey: string;
    readonly selectionKey: string;
    readonly breadcrumbs: readonly string[];
}
export interface CandidateProjectMultiSelection {
    readonly projectId: ProjectStableId;
    readonly generation: number;
    readonly selections: readonly CandidateProjectSelection[];
    readonly primaryKey: string;
    readonly anchorKey: string;
}
const origins = new Set<CandidateSelectionOrigin>(["browser", "viewport", "graph", "table", "inspector", "problem", "agent"]);
const availabilities = new Set<CandidateSelectionAvailability>(["available", "unloaded", "missing", "forbidden"]);
const authenticSelections = new WeakSet<CandidateProjectSelection>();
const authenticMultiSelections = new WeakSet<CandidateProjectMultiSelection>();
const KIND = /^[a-z][a-z0-9]*(?:-[a-z0-9]+){0,7}$/u;
const VALUE = /^(?:[a-z][a-z0-9]*(?:[.:-][a-z0-9]+)*|[0-9a-f]{32}|[0-9a-f]{64}|[0-9a-f]{8}-[0-9a-f-]{27,28})$/u;
function frozenRecord(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value)) throw new TypeError(`${label} is invalid`);
    const prototype = Object.getPrototypeOf(value), descriptors = Object.getOwnPropertyDescriptors(value);
    if (prototype !== Object.prototype && prototype !== null || Object.keys(descriptors).sort().join("|") !== [...keys].sort().join("|"))
        throw new TypeError(`${label} is invalid`);
    const output: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
        const descriptor = descriptors[key];
        if (descriptor === undefined || !("value" in descriptor) || descriptor.get !== undefined || descriptor.set !== undefined
            || !descriptor.enumerable || descriptor.configurable || descriptor.writable) throw new TypeError(`${label} contains an accessor`);
        output[key] = descriptor.value;
    }
    return output;
}
function ownedId(value: unknown, label: string): ProjectStableId {
    const record = frozenRecord(value, ["kind", "value"], label);
    return validateProjectStableId(Object.freeze({ kind: record["kind"], value: record["value"] }));
}
function pathSegment(value: unknown, index: number): CandidateSelectionPathSegment {
    const record = frozenRecord(value, ["kind", "value"], `selection path ${index}`), kind = record["kind"], raw = record["value"];
    if (typeof kind !== "string" || !KIND.test(kind) || typeof raw !== "string" || raw !== raw.normalize("NFC")
        || raw.length > 128 || !VALUE.test(raw)) throw new RangeError(`selection path ${index} is invalid`);
    return Object.freeze({ kind, value: raw });
}
function hasUnpairedSurrogate(value: string): boolean {
    for (let index = 0; index < value.length; index += 1) {
        const unit = value.charCodeAt(index);
        if (unit >= 0xd800 && unit <= 0xdbff) {
            if (index + 1 >= value.length) return true;
            const next = value.charCodeAt(index + 1);
            if (next < 0xdc00 || next > 0xdfff) return true;
            index += 1;
        } else if (unit >= 0xdc00 && unit <= 0xdfff) return true;
    }
    return false;
}
function unavailableReason(value: unknown): string | null {
    if (value === null) return null;
    if (typeof value !== "string" || value.length < 1 || value.length > 256 || value.trim() !== value
        || /[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(value) || hasUnpairedSurrogate(value))
        throw new TypeError("selection unavailable reason is invalid");
    return value.normalize("NFC");
}

/** Isolated R3 candidate. It is not production-importable or approved. */
export function candidateProjectSelectionDescriptor(input: CandidateProjectSelectionInput): CandidateProjectSelection {
    const record = frozenRecord(input, ["projectId", "resourceId", "path", "generation", "origin", "availability", "unavailableReason"],
        "selection input"),
        projectId = ownedId(record["projectId"], "selection Project ID"), resourceId = ownedId(record["resourceId"], "selection resource ID"),
        generation = record["generation"], origin = record["origin"], availability = record["availability"], sourcePath = record["path"],
        reason = unavailableReason(record["unavailableReason"]);
    if (projectId.kind !== "project") throw new TypeError("selection Project ID has the wrong kind");
    if (resourceId.kind === "project" || resourceId.kind === "receipt") throw new TypeError("selection resource ID has the wrong kind");
    if (!Number.isSafeInteger(generation) || (generation as number) < 0 || (generation as number) > 0xffff_ffff)
        throw new RangeError("selection generation is invalid");
    if (typeof origin !== "string" || !origins.has(origin as CandidateSelectionOrigin)) throw new TypeError("selection origin is invalid");
    if (typeof availability !== "string" || !availabilities.has(availability as CandidateSelectionAvailability)
        || (availability === "available") !== (reason === null)) throw new TypeError("selection availability is invalid");
    if (!Array.isArray(sourcePath) || !Object.isFrozen(sourcePath) || sourcePath.length > 16) throw new TypeError("selection path is invalid");
    const path = Object.freeze(sourcePath.map((segment, index) => pathSegment(segment, index))),
        resourceKey = projectStableIdKey(resourceId), segmentKeys = path.map(segment => `${segment.kind}:${segment.value}`),
        selectionKey = [projectStableIdKey(projectId), resourceKey, ...segmentKeys].join("/");
    const output = Object.freeze({ projectId, resourceId, path, generation: generation as number, origin: origin as CandidateSelectionOrigin,
        availability: availability as CandidateSelectionAvailability, unavailableReason: reason,
        resourceKey, selectionKey, breadcrumbs: Object.freeze([resourceKey, ...segmentKeys]) });
    authenticSelections.add(output);
    return output;
}

/** Isolated R3 stale-generation guard shared by visible and agent navigation experiments. */
export function candidateAdvanceProjectSelection(current: CandidateProjectSelection, next: CandidateProjectSelectionInput,
expectedGeneration: number): CandidateProjectSelection {
    if (!authenticSelections.has(current) || !Object.isFrozen(current)) throw new TypeError("current selection is foreign");
    const ownedCurrent = current, ownedNext = candidateProjectSelectionDescriptor(next);
    if (!Number.isSafeInteger(expectedGeneration) || expectedGeneration !== ownedCurrent.generation)
        throw new Error("selection generation is stale");
    if (projectStableIdKey(ownedCurrent.projectId) !== projectStableIdKey(ownedNext.projectId))
        throw new Error("selection belongs to another Project");
    if (ownedNext.generation !== ownedCurrent.generation + 1) throw new Error("selection generation is not contiguous");
    return ownedNext;
}

/** Isolated R3 bounded multi-selection candidate. */
export function candidateProjectMultiSelection(selections: readonly CandidateProjectSelection[], primaryKey: string, anchorKey: string,
expectedGeneration: number): CandidateProjectMultiSelection {
    if (!Array.isArray(selections) || !Object.isFrozen(selections) || selections.length < 1 || selections.length > 4096)
        throw new TypeError("multi-selection is invalid");
    if (typeof primaryKey !== "string" || typeof anchorKey !== "string" || !Number.isSafeInteger(expectedGeneration)
        || expectedGeneration < 0) throw new TypeError("multi-selection authority is invalid");
    const projectKey = projectStableIdKey(selections[0]!.projectId), byKey = new Map<string, CandidateProjectSelection>();
    for (const selection of selections) {
        if (!authenticSelections.has(selection) || selection.generation !== expectedGeneration
            || projectStableIdKey(selection.projectId) !== projectKey) throw new Error("multi-selection Project or generation is stale");
        if (byKey.has(selection.selectionKey)) throw new Error("multi-selection contains a duplicate target");
        byKey.set(selection.selectionKey, selection);
    }
    if (!byKey.has(primaryKey) || !byKey.has(anchorKey)) throw new Error("multi-selection primary or anchor is absent");
    const compare = (left: CandidateProjectSelection, right: CandidateProjectSelection): number =>
        left.selectionKey < right.selectionKey ? -1 : left.selectionKey > right.selectionKey ? 1 : 0;
    const owned = Object.freeze([...byKey.values()].sort(compare)),
        output = Object.freeze({ projectId: selections[0]!.projectId, generation: expectedGeneration,
            selections: owned, primaryKey, anchorKey });
    authenticMultiSelections.add(output);
    return output;
}

/** Process-local authenticity check for isolated R3 composition experiments. */
export function candidateValidateProjectMultiSelection(value: unknown): CandidateProjectMultiSelection {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value)
        || !authenticMultiSelections.has(value as CandidateProjectMultiSelection))
        throw new TypeError("multi-selection is foreign");
    return value as CandidateProjectMultiSelection;
}
