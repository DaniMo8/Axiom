/** BLENDPULL1 research experiment. Not approved production code. */
export type BlenderIdentityKind = "node" | "bone" | "clip";
export type BlenderIdentity = Readonly<{ kind: BlenderIdentityKind; id: string; assetId: string; name: string }>;
export type BlenderPullTask = Readonly<{
    schema: "AXBLENDTASK1"; taskId: string; sessionId: string; nonce: string; assetId: string;
    operation: "pull-changes"; baseRevision: number; baseDigest: string; issuedAt: number; expiresAt: number; authTag: string;
}>;
export type BlenderPullResult = Readonly<{
    schema: "AXBLENDRESULT1"; taskId: string; sessionId: string; assetId: string; baseRevision: number;
    baseDigest: string; blenderRevision: number; status: "ok" | "error"; errorCode: string | null;
    errorMessage: string | null; glbDigest: string | null; identities: readonly BlenderIdentity[]; authTag: string;
}>;
export type BlenderPullOwner = Readonly<{
    assetId: string; revision: number; digest: string; identities: readonly BlenderIdentity[];
}>;
export type BlenderPullDiff = Readonly<{ added: readonly string[]; retained: readonly string[]; removed: readonly string[] }>;
export type BlenderPullCandidate = Readonly<{
    schema: "AXBLENDPULLCAND1"; candidateId: string; taskId: string; assetId: string; baseRevision: number;
    baseDigest: string; nextRevision: number; nextDigest: string; glbBytes: Uint8Array;
    identities: readonly BlenderIdentity[]; diff: Readonly<Record<BlenderIdentityKind, BlenderPullDiff>>;
}>;
export type BlenderPullJournal = Readonly<{
    schema: "AXBLENDPULLJOURNAL1"; candidateId: string; taskId: string; priorRevision: number; priorDigest: string;
    nextRevision: number; nextDigest: string;
}>;
export type BlenderPullApply = Readonly<{ owner: BlenderPullOwner; journal: BlenderPullJournal }>;
export type BlenderPullJournalWriter = (journal: BlenderPullJournal) => void;
export type BlenderPullDependencies = Readonly<{
    verifyTask: (canonicalTask: string, authTag: string) => boolean | Promise<boolean>;
    verifyResult: (canonicalResult: string, authTag: string) => boolean | Promise<boolean>;
    sha256: (bytes: Uint8Array) => string | Promise<string>;
}>;

const id = /^[a-f0-9]{32}$/u, digest = /^[a-f0-9]{64}$/u, token = /^[A-Za-z0-9_-]{16,128}$/u;
const kinds = Object.freeze(["node", "bone", "clip"] as const);
const preparedCandidates = new WeakSet<object>(), applyingCandidates = new WeakSet<object>();
const cleanText = (value: string, max: number): boolean => typeof value === "string" && value.length > 0 && value.length <= max
    && !/[\u0000-\u001f\u007f]/u.test(value);
const taskStatement = (value: BlenderPullTask): string => [value.schema, value.taskId, value.sessionId, value.nonce,
    value.assetId, value.operation, value.baseRevision, value.baseDigest, value.issuedAt, value.expiresAt].join("\n");
const resultStatement = (value: BlenderPullResult): string => [value.schema, value.taskId, value.sessionId, value.assetId,
    value.baseRevision, value.baseDigest, value.blenderRevision, value.status, value.errorCode ?? "", value.errorMessage ?? "",
    value.glbDigest ?? "", ...value.identities.map(item => `${item.kind}:${item.id}:${item.assetId}:${item.name}`)].join("\n");

function validateTask(task: BlenderPullTask, now: number): void {
    if (!Object.isFrozen(task) || task.schema !== "AXBLENDTASK1" || !token.test(task.taskId) || !token.test(task.sessionId)
        || !token.test(task.nonce) || !id.test(task.assetId) || task.operation !== "pull-changes"
        || !Number.isSafeInteger(task.baseRevision) || task.baseRevision < 0 || !digest.test(task.baseDigest)
        || !Number.isSafeInteger(task.issuedAt) || !Number.isSafeInteger(task.expiresAt) || task.expiresAt <= task.issuedAt
        || task.expiresAt - task.issuedAt > 900_000 || now < task.issuedAt || now > task.expiresAt || !digest.test(task.authTag))
        throw new RangeError("blender.task.invalid-or-expired");
}
function ownIdentities(values: readonly BlenderIdentity[], assetId: string): readonly BlenderIdentity[] {
    if (!Object.isFrozen(values) || values.length > 100_000) throw new RangeError("blender.identities.invalid");
    const seen = new Set<string>();
    const owned = values.map(value => {
        if (!Object.isFrozen(value) || !kinds.includes(value.kind) || !id.test(value.id) || value.assetId !== assetId
            || !cleanText(value.name, 256) || seen.has(`${value.kind}:${value.id}`))
            throw new RangeError("blender.identity.invalid-or-duplicate");
        seen.add(`${value.kind}:${value.id}`);
        return Object.freeze({ ...value });
    }).sort((a, b) => a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id));
    return Object.freeze(owned);
}
function makeDiff(prior: readonly BlenderIdentity[], next: readonly BlenderIdentity[]): Readonly<Record<BlenderIdentityKind, BlenderPullDiff>> {
    const output = {} as Record<BlenderIdentityKind, BlenderPullDiff>;
    for (const kind of kinds) {
        const before = new Set(prior.filter(value => value.kind === kind).map(value => value.id));
        const after = new Set(next.filter(value => value.kind === kind).map(value => value.id));
        output[kind] = Object.freeze({ added: Object.freeze([...after].filter(value => !before.has(value)).sort()),
            retained: Object.freeze([...after].filter(value => before.has(value)).sort()),
            removed: Object.freeze([...before].filter(value => !after.has(value)).sort()) });
    }
    return Object.freeze(output);
}

export async function prepareBlenderPull(task: BlenderPullTask, result: BlenderPullResult, glb: Uint8Array,
owner: BlenderPullOwner, now: number, usedTaskIds: ReadonlySet<string>, dependencies: BlenderPullDependencies): Promise<BlenderPullCandidate> {
    // Snapshot caller storage before authentication introduces an await boundary.
    const snapshot = new Uint8Array(glb);
    validateTask(task, now);
    if (usedTaskIds.has(task.taskId)) throw new RangeError("blender.task.replayed");
    if (owner.assetId !== task.assetId || owner.revision !== task.baseRevision || owner.digest !== task.baseDigest)
        throw new RangeError("blender.owner.stale");
    if (!await dependencies.verifyTask(taskStatement(task), task.authTag)) throw new RangeError("blender.task.unauthenticated");
    if (!Object.isFrozen(result) || result.schema !== "AXBLENDRESULT1" || !["ok", "error"].includes(result.status)
        || result.taskId !== task.taskId
        || result.sessionId !== task.sessionId || result.assetId !== task.assetId || result.baseRevision !== task.baseRevision
        || result.baseDigest !== task.baseDigest || result.blenderRevision !== task.baseRevision + 1 || !digest.test(result.authTag))
        throw new RangeError("blender.result.mismatched");
    if (!await dependencies.verifyResult(resultStatement(result), result.authTag)) throw new RangeError("blender.result.unauthenticated");
    if (result.status === "error") {
        if (!cleanText(result.errorCode ?? "", 96) || !cleanText(result.errorMessage ?? "", 1024)
            || result.glbDigest !== null || result.identities.length !== 0 || snapshot.byteLength !== 0)
            throw new RangeError("blender.error-result.malformed");
        throw new Error(`${result.errorCode}:${result.errorMessage}`);
    }
    if (result.errorCode !== null || result.errorMessage !== null || result.glbDigest === null || !digest.test(result.glbDigest)
        || snapshot.byteLength < 20 || snapshot.byteLength > 1_073_741_824) throw new RangeError("blender.success-result.malformed");
    const actual = await dependencies.sha256(snapshot);
    if (actual !== result.glbDigest) throw new RangeError("blender.glb.digest-mismatch");
    const identities = ownIdentities(result.identities, task.assetId);
    if (!identities.some(value => value.kind === "node")) throw new RangeError("blender.identity.node-missing");
    const candidateSeed = new TextEncoder().encode([task.taskId, task.assetId, task.baseRevision, task.baseDigest,
        result.blenderRevision, actual, ...identities.map(value => `${value.kind}:${value.id}:${value.assetId}:${value.name}`)].join("\n"));
    const candidateId = await dependencies.sha256(candidateSeed);
    if (!digest.test(candidateId)) throw new RangeError("blender.candidate.digest-invalid");
    const candidate = Object.freeze({ schema: "AXBLENDPULLCAND1" as const, candidateId, taskId: task.taskId, assetId: task.assetId,
        baseRevision: task.baseRevision, baseDigest: task.baseDigest, nextRevision: result.blenderRevision, nextDigest: actual,
        glbBytes: snapshot, identities, diff: makeDiff(owner.identities, identities) });
    preparedCandidates.add(candidate);
    return candidate;
}

export function applyBlenderPull(candidate: BlenderPullCandidate, owner: BlenderPullOwner,
usedTaskIds: Set<string>, persistJournal: BlenderPullJournalWriter): BlenderPullApply {
    if (!Object.isFrozen(candidate) || !preparedCandidates.has(candidate)) throw new RangeError("blender.candidate.unauthorized");
    if (usedTaskIds.has(candidate.taskId) || applyingCandidates.has(candidate)) throw new RangeError("blender.candidate.used");
    if (owner.assetId !== candidate.assetId || owner.revision !== candidate.baseRevision || owner.digest !== candidate.baseDigest)
        throw new RangeError("blender.owner.stale-at-apply");
    const journal = Object.freeze({ schema: "AXBLENDPULLJOURNAL1" as const, candidateId: candidate.candidateId,
        taskId: candidate.taskId, priorRevision: owner.revision, priorDigest: owner.digest,
        nextRevision: candidate.nextRevision, nextDigest: candidate.nextDigest });
    // The adapter must durably persist or throw. Reentrant use is refused.
    applyingCandidates.add(candidate);
    try { persistJournal(journal); }
    finally { applyingCandidates.delete(candidate); }
    usedTaskIds.add(candidate.taskId);
    return Object.freeze({ owner: Object.freeze({ assetId: candidate.assetId, revision: candidate.nextRevision,
        digest: candidate.nextDigest, identities: candidate.identities }), journal });
}

export function reconcileBlenderPull(journal: BlenderPullJournal, owner: BlenderPullOwner): "prior" | "next" {
    if (!Object.isFrozen(journal) || journal.schema !== "AXBLENDPULLJOURNAL1") throw new RangeError("blender.journal.invalid");
    if (owner.revision === journal.priorRevision && owner.digest === journal.priorDigest) return "prior";
    if (owner.revision === journal.nextRevision && owner.digest === journal.nextDigest) return "next";
    throw new RangeError("blender.recovery.ambiguous");
}
