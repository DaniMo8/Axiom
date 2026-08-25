export type CandidateDataResourceType = "schema" | "table" | "item" | "equipment" | "stat" | "flag" | "save-profile" | "localization" |
    "narrative" | "derived-value";
export type CandidateDataIdentityKind = "data-schema" | "data-record";
export interface CandidateDataResource { readonly id: string; readonly identityKind: CandidateDataIdentityKind;
    readonly resourceType: CandidateDataResourceType; readonly name: string; readonly schemaId: string | null;
    readonly validation: "valid" | "warning" | "error" }
export interface CandidateDataUsage { readonly sourceDomain: "game" | "scene" | "asset" | "data"; readonly sourceId: string;
    readonly field: string; readonly targetKind: CandidateDataIdentityKind; readonly targetId: string }
export interface CandidateDataBrowser { readonly resourceCount: number; readonly usageCount: number }
export interface CandidateDataBrowserQuery { readonly search: string; readonly resourceTypes: readonly CandidateDataResourceType[];
    readonly validation: readonly CandidateDataResource["validation"][]; readonly offset: number; readonly limit: number }
export interface CandidateDataPickerQuery { readonly search: string; readonly identityKinds: readonly CandidateDataIdentityKind[];
    readonly resourceTypes: readonly CandidateDataResourceType[]; readonly schemaId: string | null; readonly offset: number; readonly limit: number }
export interface CandidateDataBrowserWindow { readonly total: number; readonly rows: readonly CandidateDataResource[] }
type Entry = Readonly<{ resource: CandidateDataResource; search: string }>;
type UsageIndexValue = CandidateDataUsage | readonly CandidateDataUsage[];
interface State { entries: readonly Entry[]; byIdentity: Map<string, CandidateDataResource>; usages: Map<string, UsageIndexValue>;
    byType: Map<CandidateDataResourceType, readonly Entry[]>; bySchema: Map<string, readonly Entry[]>; closed: boolean }
const states = new WeakMap<CandidateDataBrowser, State>();
const idPattern = /^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+)*$/u, fieldPattern = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/u;
const types = Object.freeze(["schema", "table", "item", "equipment", "stat", "flag", "save-profile", "localization", "narrative",
    "derived-value"] as const);
const kinds = Object.freeze(["data-schema", "data-record"] as const), validations = Object.freeze(["valid", "warning", "error"] as const),
    domains = Object.freeze(["game", "scene", "asset", "data"] as const);
const key = (kind: CandidateDataIdentityKind, id: string): string => `${kind}\0${id}`;
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;
const normalize = (value: string): string => value.normalize("NFKC").toLowerCase().trim();
const asciiPattern = /^[\x00-\x7f]*$/u;
const normalizeSearch = (value: string): string => asciiPattern.test(value) ? value.toLowerCase() : value.normalize("NFKC").toLowerCase();
function ownValues(value: object, properties: readonly string[], label: string): readonly unknown[] {
    if (!Object.isFrozen(value)) throw new TypeError(`candidate Data ${label} is invalid`);
    const result = new Array<unknown>(properties.length);
    for (let i = 0; i < properties.length; i += 1) { const descriptor = Object.getOwnPropertyDescriptor(value, properties[i]!); if (descriptor
    === undefined || !("value" in descriptor) || !descriptor.enumerable) throw new TypeError(`candidate Data ${label}
    is invalid`); result[i] = descriptor.value }
    return result;
}
function ownValue(value: object, property: string, label: string): unknown { const descriptor = Object.getOwnPropertyDescriptor(value, property);
    if (descriptor === undefined || !("value" in descriptor) || !descriptor.enumerable) throw new TypeError(`candidate Data ${label} is invalid`);
    return descriptor.value }
function denseArrayLength(value: readonly unknown[], maximum: number, label: string): number { if (!Array.isArray(value) ||
    !Object.isFrozen(value)) throw new TypeError(`candidate Data ${label} is invalid`); const descriptor = Object.getOwnPropertyDescriptor(value,
    "length"); if (descriptor === undefined || !("value" in descriptor) || !Number.isSafeInteger(descriptor.value) || descriptor.value < 0 ||
    descriptor.value > maximum) throw new RangeError(`candidate Data ${label} is invalid`); return descriptor.value as number }
function denseArrayValue(value: readonly unknown[], index: number, label: string): unknown { const descriptor = Object.getOwnPropertyDescriptor(value,
    index); if (descriptor === undefined || !("value" in descriptor) || !descriptor.enumerable) throw new TypeError(
        `candidate Data ${label} is invalid`); return descriptor.value }
function isTrimmed(value: string): boolean { const first = value.charCodeAt(0), last = value.charCodeAt(value.length - 1); return first > 32 &&
    first < 127 && last > 32 && last < 127 || value.trim() === value }
function requireOwner(owner: CandidateDataBrowser): State { const state = states.get(owner); if (state === undefined || state.closed ||
    !Object.isFrozen(owner)) throw new TypeError("candidate Data browser is closed, destroyed, or foreign"); return state }
function validateWindow(offset: number, limit: number): void { if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit)
    || limit < 1 || limit > 512) throw new RangeError("candidate Data browser window is invalid") }
function tokens(search: string): readonly string[] { if (typeof search !== "string" || search.length > 256) throw new RangeError(
    "candidate Data browser search is invalid"); return normalize(search).split(/\s+/u).filter(Boolean) }
function contains(search: string, values: readonly string[]): boolean { for (let i = 0; i < values.length; i += 1)if (search.indexOf(values[i]!)
    < 0) return false; return true }
function exactSet<T extends string>(values: readonly T[], allowed: readonly T[], label: string): ReadonlySet<T> { const length = denseArrayLength(
    values, allowed.length, `browser ${label}`), result = new Set<T>(); for (let index = 0; index < length; index += 1) { const value =
    denseArrayValue(values, index, `browser ${label}`) as T; if (!allowed.includes(value) || result.has(value)) throw new TypeError(
        `candidate Data browser ${label} is invalid`); result.add(value) } return result }
const acceptAll = (_resource: CandidateDataResource): boolean => true;
function project(entries: readonly Entry[], search: readonly string[], offset: number, limit: number, predicate: (resource:
    CandidateDataResource) => boolean): CandidateDataBrowserWindow {
    if (search.length === 0 && predicate === acceptAll) return Object.freeze({ total: entries.length, rows: Object.freeze(entries.slice(offset,
    offset + limit).map(entry => entry.resource)) });
    let total = 0; const rows: CandidateDataResource[] = []; for (let i = 0; i < entries.length; i += 1) { const entry = entries[i]!; if
    (!predicate(entry.resource) || !contains(entry.search, search)) continue; if (total >= offset && rows.length < limit)
    rows.push(entry.resource); total += 1 } return Object.freeze({ total, rows: Object.freeze(rows) })
}
/** Validate-once immutable indexed owner. Caller arrays/objects and accessors are never retained. */
export function candidateCompileDataResourceBrowser(resources: readonly CandidateDataResource[], usages: readonly CandidateDataUsage[]):
    CandidateDataBrowser {
    let resourceCount: number, usageCount: number; try { resourceCount = denseArrayLength(resources, 100000, "browser input"); usageCount =
    denseArrayLength(usages, 1000000, "browser input") } catch { throw new RangeError("candidate Data browser input is invalid") }
    const byIdentity = new Map<string, CandidateDataResource>(), prepared: Entry[] = [];
    const schemaIds = new Set<string>(), referencedSchemaIds = new Set<string>();
    for (let resourceIndex = 0; resourceIndex < resourceCount; resourceIndex += 1) { const source = denseArrayValue(resources, resourceIndex,
        "browser input");
        if (typeof source !== "object" || source === null || !Object.isFrozen(source)) throw new TypeError(
            "candidate Data resource is invalid"); const id = ownValue(source, "id", "resource"), kind = ownValue(source, "identityKind",
    "resource"), type = ownValue(source, "resourceType", "resource"), name = ownValue(source, "name", "resource"), schemaId = ownValue(source,
    "schemaId", "resource"), validation = ownValue(source, "validation", "resource");
        if (typeof id !== "string" || id.length > 256 || !idPattern.test(id) || !kinds.includes(kind as CandidateDataIdentityKind) ||
    !types.includes(type as CandidateDataResourceType) || typeof name !== "string" || name.length < 1 || name.length > 256 || !isTrimmed(name) ||
    !validations.includes(validation as CandidateDataResource["validation"]) || schemaId !== null && (typeof schemaId !== "string" ||
    schemaId.length > 256) || (type === "schema") !== (kind === "data-schema") || type === "schema" && schemaId !==
    null) throw new TypeError("candidate Data resource is invalid");
        const identity = key(kind as CandidateDataIdentityKind, id); if (byIdentity.has(identity)) throw new Error(
            "candidate Data resource identity is duplicated"); const owned = Object.freeze({ id, identityKind: kind, resourceType: type,
            name, schemaId, validation }) as
    CandidateDataResource; byIdentity.set(identity, owned); if (type === "schema")
    schemaIds.add(id as string); else if (schemaId !== null) referencedSchemaIds.add(schemaId as string); prepared.push({ resource: owned,
        search: normalizeSearch(schemaId === null ? `${name} ${id} ${type}` : `${name} ${id} ${type} ${schemaId}`) });
    }
    for (const schemaId of referencedSchemaIds) if (!schemaIds.has(schemaId)) {
        throw new RangeError("candidate Data resource schema is missing");
    }
    const usageIndex = new Map<string, UsageIndexValue>(), unique = new Set<string>(), validFields = new Set<string>();
    for (let usageIndexOrdinal = 0; usageIndexOrdinal < usageCount; usageIndexOrdinal += 1) { const source = denseArrayValue(usages,
        usageIndexOrdinal, "browser input");
        if (typeof source !== "object" || source === null || !Object.isFrozen(source)) throw new TypeError(
            "candidate Data usage is invalid"); const domain = ownValue(source, "sourceDomain", "usage"), sourceId = ownValue(source,
    "sourceId", "usage"), field = ownValue(source, "field", "usage"), targetKind = ownValue(source, "targetKind", "usage"), targetId =
    ownValue(source, "targetId", "usage");
        if (!domains.includes(domain as CandidateDataUsage["sourceDomain"]) || typeof sourceId !== "string" || sourceId.length > 256 ||
    !idPattern.test(sourceId) || typeof field !== "string" || field.length > 128 || validFields.has(field) === false &&
    !fieldPattern.test(field) || !kinds.includes(targetKind as CandidateDataIdentityKind) || typeof targetId !== "string" ||
    targetId.length > 256) throw new
    TypeError("candidate Data usage is invalid");
        validFields.add(field as string);
        const target = key(targetKind as CandidateDataIdentityKind, targetId), identity =
            `${domain}\0${sourceId}\0${field}\0${target}`; if (!byIdentity.has(target)) throw new RangeError(
                "candidate Data usage target is missing"); if (unique.has(identity)) throw new
    Error("candidate Data usage is duplicated"); unique.add(identity); const value = Object.freeze({ sourceDomain: domain, sourceId, field,
    targetKind, targetId }) as CandidateDataUsage, current = usageIndex.get(target); if (current === undefined) usageIndex.set(target, value); else
    if (Array.isArray(current)) (current as CandidateDataUsage[]).push(value); else usageIndex.set(target, [current as CandidateDataUsage, value]);
    }
    for (const [identity, value] of usageIndex) if (Array.isArray(value)) { const values = value as CandidateDataUsage[]; values.sort((a, b) =>
    compare(a.sourceDomain, b.sourceDomain) || compare(a.sourceId, b.sourceId) || compare(a.field, b.field)); usageIndex.set(identity,
    Object.freeze(values)) }
    prepared.sort((a, b) => compare(a.resource.resourceType, b.resource.resourceType) || compare(a.resource.id, b.resource.id)); const entries =
    Object.freeze(prepared), mt = new Map<CandidateDataResourceType, Entry[]>(), ms = new Map<string, Entry[]>();
    for (const entry of entries) { let tb = mt.get(entry.resource.resourceType); if (tb === undefined) { tb = [];
    mt.set(entry.resource.resourceType, tb) } tb.push(entry); if (entry.resource.schemaId !== null) { let sb = ms.get(entry.resource.schemaId);
    if (sb === undefined) { sb = []; ms.set(entry.resource.schemaId, sb) } sb.push(entry) } }
    const byType = new Map<CandidateDataResourceType, readonly Entry[]>(), bySchema = new Map<string, readonly Entry[]>(); for (const [type,
    values] of mt) byType.set(type, Object.freeze(values)); for (const [schema, values] of ms) bySchema.set(schema, Object.freeze(values));
    const state: State = { entries, byIdentity, usages: usageIndex, byType, bySchema, closed: false }, owner = Object.freeze({ resourceCount:
    entries.length, usageCount }); states.set(owner, state); return owner;
}
export function candidateQueryDataResourceBrowser(owner: CandidateDataBrowser, query: CandidateDataBrowserQuery): CandidateDataBrowserWindow {
    const state = requireOwner(owner); if (typeof query !== "object" || query === null) throw new TypeError(
        "candidate Data browser query is invalid"); const [search, typeValues, validationValues, offset, limit] = ownValues(query,
        ["search", "resourceTypes", "validation",
    "offset", "limit"], "browser query"); validateWindow(offset as number, limit as number); const searchTokens = tokens(search as string),
    selectedTypes = exactSet(typeValues as readonly CandidateDataResourceType[], types, "resource types"), selectedValidation =
    exactSet(validationValues as readonly CandidateDataResource["validation"][], validations, "validation filter"); let entries = state.entries;
    if (selectedTypes.size === 1) entries = state.byType.get(selectedTypes.values().next().value as CandidateDataResourceType) ?? []; const
    predicate = selectedTypes.size === 0 && selectedValidation.size === 0 ? acceptAll : (resource: CandidateDataResource) => (selectedTypes.size
    === 0 || selectedTypes.has(resource.resourceType)) && (selectedValidation.size === 0 || selectedValidation.has(resource.validation));
    return project(entries, searchTokens, offset as number, limit as number, predicate)
}
export function candidateQueryDataResourcePicker(owner: CandidateDataBrowser, query: CandidateDataPickerQuery): CandidateDataBrowserWindow {
    const state = requireOwner(owner); if (typeof query !== "object" || query === null) throw new TypeError(
        "candidate Data picker query is invalid"); const [search, kindValues, typeValues, schemaId, offset, limit] = ownValues(query,
        ["search", "identityKinds", "resourceTypes",
    "schemaId", "offset", "limit"], "picker query"); validateWindow(offset as number, limit as number); const searchTokens = tokens(search as
    string), selectedKinds = exactSet(kindValues as readonly CandidateDataIdentityKind[], kinds, "identity kinds"), selectedTypes =
    exactSet(typeValues as readonly CandidateDataResourceType[], types, "resource types"); if (selectedKinds.size < 1 || schemaId !== null &&
    (typeof schemaId !== "string" || schemaId.length > 256 || !idPattern.test(schemaId)) || selectedTypes.has("schema") &&
    !selectedKinds.has("data-schema") || [...selectedTypes].some(type => type !== "schema") && !selectedKinds.has("data-record") || schemaId !==
    null && (selectedKinds.has("data-schema") || selectedTypes.has("schema"))) throw new RangeError(
        "candidate Data picker constraint is invalid"); let entries = state.entries;
    if (schemaId !== null) entries = state.bySchema.get(schemaId as string) ?? []; else if
    (selectedTypes.size === 1) entries = state.byType.get(selectedTypes.values().next().value as CandidateDataResourceType) ?? [];
    return project(entries, searchTokens, offset as number, limit as number, resource => selectedKinds.has(resource.identityKind)
        && (selectedTypes.size === 0 || selectedTypes.has(resource.resourceType)) && (schemaId === null || resource.schemaId === schemaId))
}
export function candidateFindDataResourceUsages(owner: CandidateDataBrowser, kind: CandidateDataIdentityKind, id: string): readonly
    CandidateDataUsage[] { const state = requireOwner(owner); if (!kinds.includes(kind) || typeof id !== "string" || id.length > 256 ||
    !idPattern.test(id)) throw new RangeError("candidate Data usage query is invalid"); const identity = key(kind, id); if
    (!state.byIdentity.has(identity)) throw new RangeError("candidate Data resource is missing"); const value = state.usages.get(identity); if
    (value === undefined) return Object.freeze([]); if (Array.isArray(value)) return value as readonly CandidateDataUsage[]; const result =
    Object.freeze([value as CandidateDataUsage]); state.usages.set(identity, result); return result }
export function candidateCopyDataResourceId(owner: CandidateDataBrowser, kind: CandidateDataIdentityKind, id: string): string { const state =
    requireOwner(owner); if (!kinds.includes(kind) || typeof id !== "string" || id.length > 256 || !idPattern.test(id) ||
    !state.byIdentity.has(key(kind, id))) throw new RangeError("candidate Data resource is missing"); return `${kind}:${id}` }
export function candidateDataResourceBrowserIsDestroyed(owner: CandidateDataBrowser): boolean { const state = states.get(owner); if (state ===
    undefined || !Object.isFrozen(owner)) throw new TypeError("candidate Data browser is foreign"); return state.closed }
export function candidateDestroyDataResourceBrowser(owner: CandidateDataBrowser): void { const state = states.get(owner); if (state ===
    undefined || !Object.isFrozen(owner)) throw new TypeError("candidate Data browser is foreign"); if (state.closed) return; state.entries =
    Object.freeze([]); state.byIdentity.clear(); state.usages.clear(); state.byType.clear(); state.bySchema.clear(); state.closed = true }
