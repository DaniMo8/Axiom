import { canonicalizeProjectValue } from "./project-canonical.ts";
import { deriveNormalizedProjectTrace, type NormalizedProjectDocument } from "./project-dual-read.ts";
import { validateProjectStableId, type ProjectStableId } from "./project-domain-identity.ts";
import { assertProjectReferenceRepairPlan, type ProjectReferenceRepairPlan,
    type ProjectReferenceRewrite } from "./project-reference-repair-plan.ts";
import type { ProjectReferenceEdge, ProjectReferenceResource } from "./project-reference-closure.ts";
import type { ProjectSha256Adapter } from "./project-digest.ts";
import { createProjectV2PersistenceContext, type ProjectV2PersistenceContext } from "./project-v2-persistence-snapshot.ts";
import type { ProjectEnvelopeV1 } from "./project-envelope.ts";
import type { ProjectManifestBuildSettingsV2 } from "./project-manifest-v2.ts";

export type ProjectTransactionDomain = "data" | "asset" | "scene" | "game";
export interface ProjectSchemaDocument {
    readonly id: ProjectStableId;
    readonly revision: number;
    readonly references: readonly { readonly fieldPath: string; readonly target: ProjectStableId }[];
}
export interface ProjectSchemaReferenceEnumeration {
    readonly resources: readonly ProjectReferenceResource[];
    readonly edges: readonly ProjectReferenceEdge[];
}
export interface ProjectTransactionPort<Token = unknown> {
    readonly domain: ProjectTransactionDomain;
    readonly prepare: () => Token;
    readonly commit: (token: Token) => void;
    readonly rollback: (token: Token) => void;
    readonly reconcile: (token: Token) => "committed" | "not-committed" | "unknown";
}
export interface PreparedProjectTransaction {
    readonly closed: boolean;
}
export interface ProjectTransactionReceipt {
    readonly outcome: "committed" | "rolled-back" | "unknown";
    readonly preparedDomains: readonly ProjectTransactionDomain[];
    readonly committedDomains: readonly ProjectTransactionDomain[];
    readonly uncertainDomain: ProjectTransactionDomain | null;
}
interface TransactionState { ports: readonly ProjectTransactionPort[]; tokens: unknown[]; committed: number; closed: boolean }
const transactionStates = new WeakMap<PreparedProjectTransaction, TransactionState>();

/** AX-PRJ-227 */
export function enumerateProjectSchemaReferences(documents: readonly ProjectSchemaDocument[]): ProjectSchemaReferenceEnumeration {
    if (!Object.isFrozen(documents) || documents.length > 300000)
        throw new RangeError("project schema documents are invalid");
    const resources: ProjectReferenceResource[] = [], edges: ProjectReferenceEdge[] = [], seen = new Set<string>();
    for (const document of documents) {
        if (!Object.isFrozen(document) || !Object.isFrozen(document.references))
            throw new TypeError("project schema document is mutable");
        const id = validateProjectStableId(document.id), identity = `${id.kind}:${id.value}`;
        if (!Number.isSafeInteger(document.revision) || document.revision < 0)
            throw new RangeError("project schema document revision is invalid");
        if (seen.has(identity)) throw new RangeError("project schema document identity is duplicated");
        seen.add(identity); resources.push(Object.freeze({ id, revision: document.revision }));
        for (const reference of document.references) {
            if (!Object.isFrozen(reference) || !/^\/(?:[A-Za-z0-9_.:-]+)(?:\/(?:[A-Za-z0-9_.:-]+))*$/u.test(reference.fieldPath))
                throw new RangeError("project schema reference field is invalid");
            edges.push(Object.freeze({ source: id, fieldPath: reference.fieldPath, target: validateProjectStableId(reference.target) }));
        }
    }
    resources.sort((a, b) => `${a.id.kind}:${a.id.value}`.localeCompare(`${b.id.kind}:${b.id.value}`));
    edges.sort((a, b) => `${a.source.kind}:${a.source.value}@${a.fieldPath}`.localeCompare(`${b.source.kind}:${b.source.value}@${b.fieldPath}`));
    return Object.freeze({ resources: Object.freeze(resources), edges: Object.freeze(edges) });
}

/** AX-PRJ-234 */
export async function createSchemaOwnedProjectV2PersistenceContext(project: ProjectEnvelopeV1, blobGeneration: number,
documents: readonly ProjectSchemaDocument[], buildSettings: ProjectManifestBuildSettingsV2,
adapter: ProjectSha256Adapter): Promise<ProjectV2PersistenceContext> {
    const enumeration = enumerateProjectSchemaReferences(documents);
    if (enumeration.resources.some(resource => resource.revision !== project.revision))
        throw new Error("project schema reference enumeration is stale");
    return createProjectV2PersistenceContext(project, blobGeneration,
        Object.freeze(enumeration.resources.map(resource => resource.id)), enumeration.edges, buildSettings, adapter);
}

/** AX-PRJ-228 */
export function prepareProjectDomainTransaction(ports: readonly ProjectTransactionPort[]): PreparedProjectTransaction {
    if (!Object.isFrozen(ports) || ports.length < 1 || ports.length > 4)
        throw new RangeError("project transaction ports are invalid");
    const order = ["data", "asset", "scene", "game"] as const, sorted = [...ports].sort((a, b) => order.indexOf(a.domain) - order.indexOf(b.domain));
    if (sorted.some((port, index) => !Object.isFrozen(port) || !order.includes(port.domain)
        || [port.prepare, port.commit, port.rollback, port.reconcile].some(value => typeof value !== "function")
        || index > 0 && port.domain === sorted[index - 1]!.domain)) throw new TypeError("project transaction port is invalid or duplicated");
    const tokens: unknown[] = [];
    try { for (const port of sorted) tokens.push(port.prepare()); }
    catch (error) { for (let index = tokens.length - 1; index >= 0; index -= 1) sorted[index]!.rollback(tokens[index]); throw error; }
    const state: TransactionState = { ports: Object.freeze(sorted), tokens, committed: 0, closed: false };
    const owner = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as PreparedProjectTransaction;
    transactionStates.set(owner, state); return owner;
}

/** AX-PRJ-229 */
export function commitProjectDomainTransaction(owner: PreparedProjectTransaction): ProjectTransactionReceipt {
    const state = transactionStates.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner)) throw new TypeError("project transaction is closed or foreign");
    const domains = Object.freeze(state.ports.map(port => port.domain));
    try { for (; state.committed < state.ports.length; state.committed += 1) state.ports[state.committed]!.commit(state.tokens[state.committed]); }
    catch (error) {
        const index = state.committed, disposition = state.ports[index]!.reconcile(state.tokens[index]);
        if (disposition === "unknown") { state.closed = true; return Object.freeze({ outcome: "unknown", preparedDomains: domains,
            committedDomains: Object.freeze(domains.slice(0, index)), uncertainDomain: domains[index]! }); }
        const rollbackFrom = disposition === "committed" ? index : index - 1;
        for (let cursor = rollbackFrom; cursor >= 0; cursor -= 1) state.ports[cursor]!.rollback(state.tokens[cursor]);
        state.closed = true; return Object.freeze({ outcome: "rolled-back", preparedDomains: domains,
            committedDomains: Object.freeze([]), uncertainDomain: null });
    }
    state.closed = true; return Object.freeze({ outcome: "committed", preparedDomains: domains,
        committedDomains: domains, uncertainDomain: null });
}

/** AX-PRJ-230 */
export function abortProjectDomainTransaction(owner: PreparedProjectTransaction): void {
    const state = transactionStates.get(owner);
    if (state === undefined || !Object.isFrozen(owner)) throw new TypeError("project transaction is foreign");
    if (state.closed) return;
    for (let index = state.tokens.length - 1; index >= 0; index -= 1) state.ports[index]!.rollback(state.tokens[index]);
    state.closed = true;
}

export type ProjectRepairPort = Readonly<{ domain: ProjectTransactionDomain;
    apply: (rewrites: readonly ProjectReferenceRewrite[]) => () => void }>;
/** AX-PRJ-231 */
export async function applyProjectReferenceRepairPlan(plan: ProjectReferenceRepairPlan, closure: Parameters<typeof assertProjectReferenceRepairPlan>[1],
ports: readonly ProjectRepairPort[], adapter: ProjectSha256Adapter): Promise<ProjectTransactionReceipt> {
    await assertProjectReferenceRepairPlan(plan, closure, adapter);
    if (plan.blockers.length > 0) throw new Error("project reference repair plan has unresolved blockers");
    const grouped = new Map<ProjectTransactionDomain, ProjectReferenceRewrite[]>();
    for (const rewrite of plan.rewrites) {
        const domain = rewrite.source.kind === "game-document" ? "game" : ["scene", "entity", "component"].includes(rewrite.source.kind)
            ? "scene" : rewrite.source.kind === "asset" ? "asset" : "data";
        const list = grouped.get(domain) ?? []; list.push(rewrite); grouped.set(domain, list);
    }
    const transactionPorts = Object.freeze(ports.filter(port => grouped.has(port.domain)).map(port => {
        let undo: (() => void) | null = null;
        return Object.freeze({ domain: port.domain, prepare: () => Object.freeze([...(grouped.get(port.domain) ?? [])]),
            commit: (token: unknown) => { undo = port.apply(token as readonly ProjectReferenceRewrite[]); },
            rollback: () => { undo?.(); }, reconcile: () => undo === null ? "not-committed" as const : "committed" as const });
    }));
    if (transactionPorts.length !== grouped.size) throw new Error("project reference repair domain port is missing");
    return commitProjectDomainTransaction(prepareProjectDomainTransaction(transactionPorts));
}

export interface ProjectSemanticRebaseline {
    readonly format: "AXPROJECTSEMANTICREBASE1"; readonly legacyTrace: string; readonly currentTrace: string;
    readonly semanticallyEqual: boolean; readonly historicalByteEquality: "not-claimed";
}
/** AX-PRJ-232 */
export async function createProjectSemanticRebaseline(legacy: NormalizedProjectDocument, current: NormalizedProjectDocument,
adapter: ProjectSha256Adapter): Promise<ProjectSemanticRebaseline> {
    const legacyTrace = await deriveNormalizedProjectTrace(legacy, adapter), currentTrace = await deriveNormalizedProjectTrace(current, adapter);
    return Object.freeze({ format: "AXPROJECTSEMANTICREBASE1", legacyTrace, currentTrace,
        semanticallyEqual: legacyTrace === currentTrace, historicalByteEquality: "not-claimed" });
}

/** AX-PRJ-233 */
export function assertLegacyProjectWriterRetired(sourceSchemaVersion: 1 | 2, rebaseline: ProjectSemanticRebaseline): void {
    if (!Object.isFrozen(rebaseline) || rebaseline.format !== "AXPROJECTSEMANTICREBASE1"
        || canonicalizeProjectValue(rebaseline, { maximumDepth: 4, maximumNodes: 16, maximumStringCodeUnits: 128, maximumOutputBytes: 1024 }).length < 2)
        throw new TypeError("project semantic rebaseline is invalid");
    if (sourceSchemaVersion === 2) throw new Error("legacy Project writer is retired for v2-backed authority");
    if (!rebaseline.semanticallyEqual) throw new Error("legacy Project migration semantic parity is not established");
}
