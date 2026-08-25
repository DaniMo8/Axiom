export type ArchiveEntryKind = "recoverable" | "evidence-only";
export interface WorkspaceArchiveEntry {
    readonly id: string;
    readonly originalPath: string | null;
    readonly archivedPath: string;
    readonly kind: ArchiveEntryKind;
    readonly fileCount: number;
    readonly byteLength: number;
    readonly aggregateSha256: string;
    readonly reason: string;
}
export interface WorkspaceArchiveManifest {
    readonly format: "AXWORKSPACEARCHIVE1";
    readonly createdAt: string;
    readonly entries: readonly WorkspaceArchiveEntry[];
}
export interface ArchivePathObservation {
    readonly path: string;
    readonly exists: boolean;
    readonly fileCount: number;
    readonly byteLength: number;
    readonly aggregateSha256: string | null;
}
export interface ArchiveEntryVerification {
    readonly entryId: string;
    readonly state: "archived" | "original" | "missing" | "conflict" | "corrupt" | "evidence-only";
    readonly restorable: boolean;
    readonly message: string;
}
export interface ArchiveTransferPlan {
    readonly format: "AXARCHIVETRANSFER1";
    readonly entryId: string;
    readonly direction: "archive" | "restore";
    readonly sourcePath: string;
    readonly destinationPath: string;
    readonly fileCount: number;
    readonly byteLength: number;
    readonly aggregateSha256: string;
}
const HASH = /^[0-9a-f]{64}$/u, ID = /^[a-z0-9](?:[a-z0-9.-]{0,62}[a-z0-9])?$/u;
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;
function path(value: unknown): string {
    if (typeof value !== "string" || value.length < 1 || value.length > 1024 || value !== value.normalize("NFC")
        || value.trim() !== value || CONTROL.test(value) || value.includes("\\") || value.startsWith("/")
        || /^[A-Za-z]:/u.test(value) || value.endsWith("/")
        || value.split("/").some(segment => segment === "" || segment === "." || segment === ".."))
        throw new RangeError("Archive path is invalid");
    return value;
}
function ownEntry(input: WorkspaceArchiveEntry): WorkspaceArchiveEntry {
    if (!Object.isFrozen(input) || Object.getPrototypeOf(input) !== Object.prototype
        || Object.keys(input).join(",") !== "id,originalPath,archivedPath,kind,fileCount,byteLength,aggregateSha256,reason")
        throw new TypeError("Archive entry must be an exact frozen plain object");
    const originalPath = input.originalPath === null ? null : path(input.originalPath), archivedPath = path(input.archivedPath);
    if (!ID.test(input.id) || !["recoverable", "evidence-only"].includes(input.kind)
        || (input.kind === "recoverable") !== (originalPath !== null) || originalPath === archivedPath
        || !Number.isSafeInteger(input.fileCount) || input.fileCount < 0
        || !Number.isSafeInteger(input.byteLength) || input.byteLength < 0 || !HASH.test(input.aggregateSha256)
        || typeof input.reason !== "string" || input.reason.length < 1 || input.reason.length > 512
        || input.reason !== input.reason.normalize("NFC") || input.reason.trim() !== input.reason || CONTROL.test(input.reason))
        throw new RangeError("Archive entry is invalid");
    return Object.freeze({ ...input, originalPath, archivedPath });
}
/** AX-PRJ-130 */
export function createWorkspaceArchiveManifest(createdAt: string, entries: readonly WorkspaceArchiveEntry[]): WorkspaceArchiveManifest {
    if (typeof createdAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(createdAt)
        || new Date(createdAt).toISOString() !== createdAt || !Array.isArray(entries) || !Object.isFrozen(entries)
        || entries.length < 1 || entries.length > 4096)
        throw new RangeError("Archive manifest input is invalid");
    const owned = entries.map(ownEntry).sort((a, b) => a.id.localeCompare(b.id));
    const identities = new Set<string>(), paths = new Set<string>();
    for (const entry of owned) {
        if (identities.has(entry.id) || paths.has(entry.archivedPath)
            || (entry.originalPath !== null && paths.has(entry.originalPath)))
            throw new RangeError("Archive manifest contains duplicate identity or path");
        identities.add(entry.id);
        paths.add(entry.archivedPath);
        if (entry.originalPath !== null)
            paths.add(entry.originalPath);
    }
    return Object.freeze({ format: "AXWORKSPACEARCHIVE1" as const, createdAt, entries: Object.freeze(owned) });
}
/** AX-PRJ-131 */
export function encodeWorkspaceArchiveManifest(manifest: WorkspaceArchiveManifest): Uint8Array {
    const owned = createWorkspaceArchiveManifest(manifest.createdAt, manifest.entries);
    if (!Object.isFrozen(manifest) || manifest.format !== owned.format
        || Object.keys(manifest).join(",") !== "format,createdAt,entries")
        throw new RangeError("Archive manifest is invalid");
    return new TextEncoder().encode(`${JSON.stringify(owned)}\n`);
}
/** AX-PRJ-132 */
export function decodeWorkspaceArchiveManifest(bytes: Uint8Array): WorkspaceArchiveManifest {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 128 || bytes.byteLength > 16777216)
        throw new RangeError("Archive manifest bytes are invalid");
    let value: WorkspaceArchiveManifest;
    try {
        value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.slice())) as WorkspaceArchiveManifest;
    }
    catch {
        throw new TypeError("Archive manifest JSON is invalid");
    }
    if (value === null || typeof value !== "object" || !Array.isArray(value.entries))
        throw new RangeError("Archive manifest document is invalid");
    const manifest = createWorkspaceArchiveManifest(value.createdAt, Object.freeze(value.entries.map(entry => Object.freeze(entry))));
    const canonical = encodeWorkspaceArchiveManifest(manifest);
    if (value.format !== manifest.format || canonical.length !== bytes.length
        || canonical.some((byte, index) => byte !== bytes[index]))
        throw new RangeError("Archive manifest document is not canonical");
    return manifest;
}
function observation(input: ArchivePathObservation, expectedPath: string): ArchivePathObservation {
    if (!Object.isFrozen(input) || Object.keys(input).join(",") !== "path,exists,fileCount,byteLength,aggregateSha256"
        || path(input.path) !== expectedPath || typeof input.exists !== "boolean" || !Number.isSafeInteger(input.fileCount)
        || input.fileCount < 0 || !Number.isSafeInteger(input.byteLength) || input.byteLength < 0
        || (input.exists ? !HASH.test(input.aggregateSha256 ?? "") : input.fileCount !== 0 || input.byteLength !== 0
            || input.aggregateSha256 !== null))
        throw new RangeError("Archive path observation is invalid");
    return input;
}
/** AX-PRJ-133 */
export function verifyWorkspaceArchiveEntry(manifest:
WorkspaceArchiveManifest, entryId: string, original: ArchivePathObservation | null, archived: ArchivePathObservation): ArchiveEntryVerification {
    const authority = createWorkspaceArchiveManifest(manifest.createdAt, manifest.entries);
    const entry = authority.entries.find(value => value.id === entryId);
    if (!entry)
        throw new RangeError("Archive entry identity is unknown");
    const archiveValue = observation(archived, entry.archivedPath);
    if (entry.kind === "evidence-only") {
        const exactEvidence = archiveValue.exists && archiveValue.fileCount === entry.fileCount
            && archiveValue.byteLength === entry.byteLength && archiveValue.aggregateSha256 === entry.aggregateSha256;
        return Object.freeze({ entryId, state: exactEvidence ? "evidence-only" as const
                : archiveValue.exists ? "corrupt" as const : "missing" as const, restorable: false,
            message: exactEvidence ? "Original path was not recorded; this intact entry is retained as evidence only."
                : archiveValue.exists ? "Evidence content does not match the manifest." : "Evidence content is missing." });
    }
    const originalValue = observation(original!, entry.originalPath!);
    const exact = (value: ArchivePathObservation): boolean => value.exists && value.fileCount === entry.fileCount
        && value.byteLength === entry.byteLength && value.aggregateSha256 === entry.aggregateSha256;
    let state: ArchiveEntryVerification["state"], message: string;
    if (originalValue.exists && archiveValue.exists) {
        state = "conflict";
        message = "Both paths exist; no transfer is safe.";
    }
    else if (!originalValue.exists && !archiveValue.exists) {
        state = "missing";
        message = "Neither path exists.";
    }
    else if (originalValue.exists && !exact(originalValue)) {
        state = "corrupt";
        message = "Original content does not match the manifest.";
    }
    else if (archiveValue.exists && !exact(archiveValue)) {
        state = "corrupt";
        message = "Archived content does not match the manifest.";
    }
    else if (archiveValue.exists) {
        state = "archived";
        message = "Archived content is intact and restorable.";
    }
    else {
        state = "original";
        message = "Original content is intact and archivable.";
    }
    return Object.freeze({ entryId, state, restorable: state === "archived", message });
}
/** AX-PRJ-134 */
export function prepareWorkspaceArchiveTransfer(manifest: WorkspaceArchiveManifest,
entryId: string, direction: "archive" | "restore", original: ArchivePathObservation, archived: ArchivePathObservation): ArchiveTransferPlan {
    if (direction !== "archive" && direction !== "restore")
        throw new RangeError("Archive transfer direction is invalid");
    const authority = createWorkspaceArchiveManifest(manifest.createdAt, manifest.entries);
    const entry = authority.entries.find(value => value.id === entryId);
    if (!entry || entry.kind !== "recoverable")
        throw new RangeError("Archive entry is not recoverable");
    const result = verifyWorkspaceArchiveEntry(authority, entryId, original, archived), required = direction === "restore" ? "archived" : "original";
    if (result.state !== required)
        throw new RangeError(`Archive transfer requires exact ${required} state`);
    return Object.freeze({ format: "AXARCHIVETRANSFER1" as const, entryId, direction,
        sourcePath: direction === "restore" ? entry.archivedPath : entry.originalPath!,
        destinationPath: direction === "restore" ? entry.originalPath! : entry.archivedPath,
        fileCount: entry.fileCount, byteLength: entry.byteLength, aggregateSha256: entry.aggregateSha256 });
}
