export type ReferenceDomain = "world" | "event" | "data" | "narrative" | "ai" | "hud" | "asset" | "localization" | "audio";
export interface TypedReferenceEdge {
    readonly sourceDomain: ReferenceDomain;
    readonly sourceId: string;
    readonly field: string;
    readonly targetDomain: ReferenceDomain;
    readonly targetId: string;
}
export interface ReferenceTargetCatalog {
    readonly domain: ReferenceDomain;
    readonly ids: readonly string[];
}
export interface ReferenceFinder {
    readonly edgeCount: number;
    readonly unresolvedCount: number;
    readonly closed: boolean;
}
interface State {
    edges: readonly TypedReferenceEdge[];
    incoming: Map<string, TypedReferenceEdge[]>;
    outgoing: Map<string, TypedReferenceEdge[]>;
    unresolved: readonly TypedReferenceEdge[];
    closed: boolean;
}
const states = new WeakMap<ReferenceFinder, State>(), idPattern = /^[a-z0-9][a-z0-9_.:-]{0,255}$/u;
const domains: readonly ReferenceDomain[] = Object.freeze([
    "world", "event", "data", "narrative", "ai", "hud", "asset",
    "localization", "audio",
]);
function key(domain: ReferenceDomain, id: string): string { return `${domain}\u0000${id}`; }
function requireFinder(owner: ReferenceFinder): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("reference finder is closed or foreign");
    return state;
}
function copyEdges(edges: readonly TypedReferenceEdge[]): readonly TypedReferenceEdge[] {
    return Object.freeze(edges.map(edge => Object.freeze({ ...edge })));
}
/** AX-REF-001 */
export function compileReferenceFinder(edges: readonly TypedReferenceEdge[], catalogs: readonly ReferenceTargetCatalog[]): ReferenceFinder {
    if (!Object.isFrozen(edges) || edges.length > 1000000 || !Object.isFrozen(catalogs) || catalogs.length < 1 || catalogs.length > 9)
        throw new RangeError("reference finder input is invalid");
    const known = new Set<string>(), catalogDomains = new Set<ReferenceDomain>();
    for (const catalog of catalogs) {
        if (!Object.isFrozen(catalog) || !domains.includes(catalog.domain) || catalogDomains.has(catalog.domain)
            || !Object.isFrozen(catalog.ids) || catalog.ids.length > 1000000) {
            throw new TypeError("reference catalog is invalid");
        }
        catalogDomains.add(catalog.domain);
        for (const id of catalog.ids) {
            if (!idPattern.test(id) || known.has(key(catalog.domain, id)))
                throw new RangeError("reference target is invalid");
            known.add(key(catalog.domain, id));
        }
    }
    const unique = new Set<string>(), owned: TypedReferenceEdge[]
    = [], incoming = new Map<string, TypedReferenceEdge[]>(), outgoing = new Map<string, TypedReferenceEdge[]>(), unresolved: TypedReferenceEdge[] = [];
    for (const edge of edges) {
        if (!Object.isFrozen(edge) || !domains.includes(edge.sourceDomain) || !domains.includes(edge.targetDomain)
            || !idPattern.test(edge.sourceId) || !idPattern.test(edge.targetId) || !idPattern.test(edge.field))
            throw new TypeError("reference edge is invalid");
        const identity = `${key(edge.sourceDomain, edge.sourceId)}\u0000${edge.field}\u0000${key(edge.targetDomain, edge.targetId)}`;
        if (unique.has(identity))
            throw new Error("reference edge is duplicated");
        unique.add(identity);
        const copy = Object.freeze({ ...edge });
        owned.push(copy);
        const sourceKey = key(edge.sourceDomain, edge.sourceId), targetKey = key(edge.targetDomain, edge.targetId);
        (outgoing.get(sourceKey) ?? (outgoing.set(sourceKey, []), outgoing.get(sourceKey)!)).push(copy);
        (incoming.get(targetKey) ?? (incoming.set(targetKey, []), incoming.get(targetKey)!)).push(copy);
        if (!known.has(targetKey))
            unresolved.push(copy);
    }
    const sort = (list: TypedReferenceEdge[]) => list.sort((a, b) => `${a.sourceDomain}:${a.sourceId}:${a.field}:${a.targetDomain}:${a.targetId}`
        .localeCompare(`${b.sourceDomain}:${b.sourceId}:${b.field}:${b.targetDomain}:${b.targetId}`));
    for (const list of incoming.values())
        sort(list);
    for (const list of outgoing.values())
        sort(list);
    sort(unresolved);
    const state: State = { edges: Object.freeze(sort(owned)), incoming, outgoing, unresolved: Object.freeze(unresolved), closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { edgeCount: { enumerable: true, value: owned.length },
        unresolvedCount: { enumerable: true, value: unresolved.length }, closed: { enumerable: true, get: () => state.closed } })) as ReferenceFinder;
    states.set(facade, state);
    return facade;
}
/** AX-REF-002 */
export function queryIncomingReferences(owner: ReferenceFinder, domain: ReferenceDomain, id: string): readonly TypedReferenceEdge[] {
    if (!domains.includes(domain) || !idPattern.test(id))
        throw new RangeError("incoming reference query is invalid");
    return copyEdges(requireFinder(owner).incoming.get(key(domain, id)) ?? []);
}
/** AX-REF-003 */
export function queryOutgoingReferences(owner: ReferenceFinder, domain: ReferenceDomain, id: string): readonly TypedReferenceEdge[] {
    if (!domains.includes(domain) || !idPattern.test(id))
        throw new RangeError("outgoing reference query is invalid");
    return copyEdges(requireFinder(owner).outgoing.get(key(domain, id)) ?? []);
}
/** AX-REF-004 */
export function queryUnresolvedReferences(owner: ReferenceFinder): readonly TypedReferenceEdge[] { return copyEdges(requireFinder(owner).unresolved); }
/** AX-REF-005 */
export function destroyReferenceFinder(owner: ReferenceFinder): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("reference finder is foreign");
    if (state.closed)
        return;
    state.incoming.clear();
    state.outgoing.clear();
    state.closed = true;
}
