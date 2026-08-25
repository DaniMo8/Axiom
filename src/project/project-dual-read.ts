import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { decodeProjectBundle } from "./project-bundle.ts";
import { decodeProjectBundleV2, hasProjectBundleV2Magic } from "./project-bundle-v2.ts";
import { destroyProjectBlobStore } from "./project-blob-store.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
import { decodeProjectPackageV2 } from "./project-package-v2.ts";
import { createProjectV1MigrationPlan, type ProjectV2MigrationDocument } from "./project-v1-migration-plan.ts";
import type { ProjectBlobDescriptor } from "./project-envelope.ts";
export interface NormalizedProjectDocument {
    readonly format: "AXNORMALPROJECT1";
    readonly sourceSchemaVersion: 1 | 2;
    readonly projectId: string;
    readonly projectRevision: number;
    readonly documents: readonly ProjectV2MigrationDocument[];
    readonly extensions: Readonly<Record<string, unknown>>;
    readonly blobs: readonly ProjectBlobDescriptor[];
    readonly migrationSourceHash: string;
    readonly inputHash: string;
}
const LIMITS = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 1073741824 } as const;
function normalized(version:
1 | 2, projectId: string, projectRevision: number, documents: readonly ProjectV2MigrationDocument[], extensions: Readonly<Record<string,
unknown>>, blobs: readonly ProjectBlobDescriptor[], migrationSourceHash: string, inputHash: string): NormalizedProjectDocument {
    return Object.freeze({ format: "AXNORMALPROJECT1", sourceSchemaVersion: version, projectId, projectRevision,
        documents, extensions, blobs, migrationSourceHash, inputHash });
}
/** AX-PRJ-148 */
export async function readProjectDocumentDual(bytes: Uint8Array, adapter: ProjectSha256Adapter): Promise<NormalizedProjectDocument> {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > LIMITS.maximumOutputBytes
        || typeof adapter !== "function")
        throw new RangeError("dual project read input is invalid");
    const owned = bytes.slice(), inputHash = await sha256ProjectBytes(owned, adapter);
    let decoded: unknown;
    try {
        decoded = decodeCanonicalProjectValue(owned, { ...LIMITS, maximumOutputBytes: 67108864 });
    }
    catch {
        decoded = null;
    }
    if (typeof decoded === "object" && decoded !== null && (decoded as Record<string, unknown>)["magic"] === "AXIOM_PROJECT_V2") {
        const packageV2 = await decodeProjectPackageV2(owned, adapter), plan = packageV2.migrationPlan;
        return normalized(2, plan.projectId, plan.projectRevision, plan.documents, plan.extensions, plan.blobs, plan.receipt.sourceHash, inputHash);
    }
    if (hasProjectBundleV2Magic(owned)) {
        const bundle = await decodeProjectBundleV2(owned, adapter);
        try {
            const plan = bundle.packageV2.migrationPlan;
            return normalized(2, plan.projectId, plan.projectRevision, plan.documents, plan.extensions, plan.blobs, plan.receipt.sourceHash, inputHash);
        }
        finally {
            destroyProjectBlobStore(bundle.blobs);
        }
    }
    const bundle = await decodeProjectBundle(owned, adapter);
    try {
        const plan = await createProjectV1MigrationPlan(bundle.envelope, adapter);
        return normalized(1, plan.projectId, plan.projectRevision, plan.documents, plan.extensions, plan.blobs, plan.receipt.sourceHash, inputHash);
    }
    finally {
        destroyProjectBlobStore(bundle.blobs);
    }
}
/** AX-PRJ-149 */
export async function deriveNormalizedProjectTrace(value: NormalizedProjectDocument, adapter: ProjectSha256Adapter): Promise<string> {
    if (!Object.isFrozen(value) || value.format !== "AXNORMALPROJECT1" || !Object.isFrozen(value.documents)
        || !Object.isFrozen(value.extensions) || !Object.isFrozen(value.blobs))
        throw new TypeError("normalized project trace input is invalid");
    const trace = { projectId: value.projectId, projectRevision: value.projectRevision,
        documents: value.documents.map(document => ({ sourceSection: document.sourceSection, sourceIndex: document.sourceIndex, id: document.id,
            name: document.name, kind: document.kind, payloadHash: document.payloadHash })),
        extensions: value.extensions, blobs: value.blobs };
    return sha256ProjectBytes(new TextEncoder().encode(canonicalizeProjectValue(trace, { ...LIMITS, maximumOutputBytes: 67108864 })), adapter);
}
