import { canonicalizeProjectValue } from "./project-canonical.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
import { encodeProjectFile } from "./project-document.ts";
import { validateProjectEnvelope, type ProjectBlobDescriptor, type ProjectEnvelopeV1, type ProjectSectionEntry } from "./project-envelope.ts";
import { validateProjectStableId, type ProjectStableId, type ProjectStableIdKind } from "./project-domain-identity.ts";
export type ProjectV1Section = "worlds" | "assets" | "scenes" | "gameplay" | "data";
export interface ProjectV2MigrationDocument {
    readonly sourceSection: ProjectV1Section;
    readonly sourceIndex: number;
    readonly id: ProjectStableId;
    readonly name: string;
    readonly kind: string;
    readonly payload: unknown;
    readonly payloadHash: string;
}
export interface ProjectV1MigrationReceipt {
    readonly format: "AXV1MIGRATIONRECEIPT1";
    readonly migratorId: "axiom.project.v1-to-v2";
    readonly migratorVersion: 1;
    readonly sourceHash: string;
    readonly resultHash: string;
    readonly preservedIds: readonly string[];
    readonly documentCount: number;
    readonly extensionCount: number;
    readonly blobCount: number;
    readonly blobBytes: number;
}
export interface ProjectV1MigrationPlan {
    readonly format: "AXV1MIGRATIONPLAN1";
    readonly projectId: string;
    readonly projectRevision: number;
    readonly documents: readonly ProjectV2MigrationDocument[];
    readonly extensions: Readonly<Record<string, unknown>>;
    readonly blobs: readonly ProjectBlobDescriptor[];
    readonly blockers: readonly ("reference-closure-required" | "build-entry-required")[];
    readonly receipt: ProjectV1MigrationReceipt;
}
const LIMITS = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
function targetKind(section: ProjectV1Section, entry: ProjectSectionEntry): ProjectStableIdKind {
    if (section === "gameplay")
        return "game-document";
    if (section === "assets")
        return "asset";
    if (section === "data")
        return "data-schema";
    if (section === "scenes")
        return "scene";
    // Legacy World records are preserved as Scene-domain documents regardless of
    // their historical subtype; the payload and original kind remain unchanged.
    return "scene";
}
function planBody(plan: Omit<ProjectV1MigrationPlan, "receipt">): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(plan, LIMITS));
}
async function mapDocument(section:
ProjectV1Section, sourceIndex: number, entry: ProjectSectionEntry, adapter: ProjectSha256Adapter): Promise<ProjectV2MigrationDocument> {
    const id = validateProjectStableId({
        kind: targetKind(section, entry), value: entry.id
    }), payloadBytes = new TextEncoder().encode(canonicalizeProjectValue(entry.payload, LIMITS));
    return Object.freeze({ sourceSection: section, sourceIndex, id, name: entry.name, kind: entry.kind, payload: entry.payload,
        payloadHash: await sha256ProjectBytes(payloadBytes, adapter) });
}
/** AX-PRJ-142 */
export async function createProjectV1MigrationPlan(source: ProjectEnvelopeV1, adapter: ProjectSha256Adapter): Promise<ProjectV1MigrationPlan> {
    if (typeof adapter !== "function")
        throw new TypeError("project migration digest adapter is invalid");
    const envelope = validateProjectEnvelope(source),
    sourceHash = await sha256ProjectBytes(encodeProjectFile(envelope), adapter), documents: ProjectV2MigrationDocument[] = [];
    for (const section of ["worlds", "assets", "scenes", "gameplay", "data"] as const)
        for (const [sourceIndex, entry] of envelope[section].entries())
            documents.push(await mapDocument(section, sourceIndex, entry, adapter));
    const blobs = Object.freeze([...envelope.blobs].sort((a, b) => a.sha256.localeCompare(b.sha256)));
    if (new Set(blobs.map(blob => blob.sha256)).size !== blobs.length)
        throw new Error("project migration blobs are duplicated");
    const blobBytes = blobs.reduce((sum, blob) => sum + blob.byteLength, 0);
    if (!Number.isSafeInteger(blobBytes))
        throw new RangeError("project migration blob byte total is unsafe");
    const blockers = Object.freeze(["reference-closure-required" as const,
        ...(envelope.gameplay.length === 0 ? ["build-entry-required" as const] : [])]);
    const body = Object.freeze({ format: "AXV1MIGRATIONPLAN1" as const, projectId: envelope.projectId,
        projectRevision: envelope.revision, documents: Object.freeze(documents), extensions: envelope.extensions,
        blobs, blockers }), resultHash
        = await sha256ProjectBytes(planBody(body), adapter), preservedIds = Object.freeze(documents.map(document => document.id.value).sort());
    const receipt = Object.freeze({ format: "AXV1MIGRATIONRECEIPT1" as const,
        migratorId: "axiom.project.v1-to-v2" as const, migratorVersion: 1 as const, sourceHash, resultHash, preservedIds,
        documentCount: documents.length, extensionCount: Object.keys(envelope.extensions).length,
        blobCount: blobs.length, blobBytes });
    return Object.freeze({ ...body, receipt });
}
/** AX-PRJ-143 */
export async function verifyProjectV1MigrationPlan(source: ProjectEnvelopeV1, plan: ProjectV1MigrationPlan, adapter: ProjectSha256Adapter): Promise<void> {
    if (!Object.isFrozen(plan) || plan.format !== "AXV1MIGRATIONPLAN1" || !Object.isFrozen(plan.receipt))
        throw new TypeError("project migration plan is mutable or foreign");
    const expected = await createProjectV1MigrationPlan(source, adapter);
    if (canonicalizeProjectValue(expected, LIMITS) !== canonicalizeProjectValue(plan, LIMITS))
        throw new Error("project migration plan or receipt does not match its source");
}
/** AX-PRJ-144 */
export async function verifyProjectV1MigrationPlanIntegrity(plan: ProjectV1MigrationPlan, adapter: ProjectSha256Adapter): Promise<void> {
    if (!Object.isFrozen(plan) || !Object.isFrozen(plan.documents) || !Object.isFrozen(plan.extensions)
        || !Object.isFrozen(plan.blobs) || !Object.isFrozen(plan.blockers) || !Object.isFrozen(plan.receipt)
        || plan.format !== "AXV1MIGRATIONPLAN1" || plan.receipt.format !== "AXV1MIGRATIONRECEIPT1"
        || plan.receipt.migratorId !== "axiom.project.v1-to-v2" || plan.receipt.migratorVersion !== 1)
        throw new TypeError("project migration plan integrity shape is invalid");
    const body = Object.freeze({ format: plan.format, projectId: plan.projectId, projectRevision: plan.projectRevision,
        documents: plan.documents, extensions: plan.extensions, blobs: plan.blobs, blockers: plan.blockers });
    if (await sha256ProjectBytes(planBody(body), adapter) !== plan.receipt.resultHash
        || plan.receipt.documentCount !== plan.documents.length
        || plan.receipt.extensionCount !== Object.keys(plan.extensions).length || plan.receipt.blobCount !== plan.blobs.length
        || plan.receipt.blobBytes !== plan.blobs.reduce((sum, blob) => sum + blob.byteLength, 0)
        || canonicalizeProjectValue(plan.receipt.preservedIds, LIMITS)
            !== canonicalizeProjectValue(plan.documents.map(document => document.id.value).sort(), LIMITS))
        throw new Error("project migration plan accounting or result hash is invalid");
    for (const document of plan.documents) {
        if (!Object.isFrozen(document) || !Object.isFrozen(document.id) || !Number.isSafeInteger(document.sourceIndex)
            || document.sourceIndex < 0
            || await sha256ProjectBytes(new TextEncoder().encode(canonicalizeProjectValue(document.payload, LIMITS)), adapter)
                !== document.payloadHash)
            throw new Error("project migration document payload hash is invalid");
    }
    for (const section of ["worlds", "assets", "scenes", "gameplay", "data"] as const) {
        const indexes = plan.documents.filter(document => document.sourceSection === section).map(document => document.sourceIndex).sort((a, b) => a - b);
        if (indexes.some((index, position) => index !== position))
            throw new Error("project migration source indexes are incomplete");
    }
}
/** AX-PRJ-162 */
export async function reconstructProjectEnvelopeV1(plan: ProjectV1MigrationPlan, adapter: ProjectSha256Adapter): Promise<ProjectEnvelopeV1> {
    await verifyProjectV1MigrationPlanIntegrity(plan, adapter);
    const entries = (section: ProjectV1Section) => plan.documents.filter(document => document.sourceSection === section)
        .sort((a, b) => a.sourceIndex - b.sourceIndex).map(document => Object.freeze({ id: document.id.value,
        name: document.name, kind: document.kind, payload: document.payload }));
    const envelope = validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1, projectId: plan.projectId,
        revision: plan.projectRevision, worlds: entries("worlds"), assets: entries("assets"), scenes: entries("scenes"),
        gameplay: entries("gameplay"), data: entries("data"),
        extensions: plan.extensions, blobs: plan.blobs }), sourceHash = await sha256ProjectBytes(encodeProjectFile(envelope), adapter);
    if (sourceHash !== plan.receipt.sourceHash)
        throw new Error("reconstructed v1 envelope does not match migration source");
    return envelope;
}
