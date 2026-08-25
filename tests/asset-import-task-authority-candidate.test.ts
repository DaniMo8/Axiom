import assert from "node:assert/strict";
import test from "node:test";
import { candidateCreateAssetImportTaskBroker, candidateDestroyAssetImportTaskBroker,
    type CandidateAssetImportPrivateAdapter, type CandidateAssetProjectEvidence }
    from "../experiments/candidates/AX-REQ-20260825-ASIMPTASK1/runtime/asset-import-task-broker-candidate.ts";
import { candidateCancelAssetImportTask, candidateCreateAssetImportTask, candidateCreateAssetImportTaskAuthority,
    candidateDestroyAssetImportTaskAuthority, candidateObserveAssetImportTask, candidatePreviewAssetImportCancellation,
    candidateReadAssetImportTaskReceipt, candidateReconcileAssetImportTask, candidateRunAssetImportTask,
    type CandidateAssetImportTaskInput }
    from "../experiments/candidates/AX-REQ-20260825-ASIMPTASK1/runtime/asset-import-task-authority-candidate.ts";

const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value);
const projectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" });
const digest = "a".repeat(64), artifact = "b".repeat(64), sourceKey = "c".repeat(32);
const checkpoint = "01890f72-7b2c-7cc8-98c4-dc0c0c073991";
interface Deferred<T> { readonly promise: Promise<T>; readonly resolve: (value: T | PromiseLike<T>) => void;
    readonly reject: (reason?: unknown) => void; }
function deferred<T = void>(): Deferred<T> { let resolve!: (value: T | PromiseLike<T>) => void, reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }
interface Harness { adapter: CandidateAssetImportPrivateAdapter; read: Deferred<void>;
    duplicate: Deferred<void>; prepare: Deferred<void>; permission: Deferred<void>;
    project: Deferred<Readonly<{ projectResultRevision: number; checkpointReceiptId: string; blobDigest: string }>>;
    activation: Deferred<Readonly<{ productCount: number }>>; projectEvidence: CandidateAssetProjectEvidence;
    abortCount: number; managerCount: number; signal: AbortSignal | null; failManager: boolean; }
function harness(): Harness {
    const read = deferred(), duplicate = deferred(), prepare = deferred(), permission = deferred(),
        project = deferred<Readonly<{ projectResultRevision: number; checkpointReceiptId: string; blobDigest: string }>>(),
        activation = deferred<Readonly<{ productCount: number }>>(), state = { projectEvidence: "not-published" as CandidateAssetProjectEvidence,
            abortCount: 0, managerCount: 0, signal: null as AbortSignal | null, failManager: false };
    const adapter = frozen({
        readSource: async () => { await read.promise; return frozen({ sourceEvidenceDigest: digest, byteLength: 64 }); },
        checkDuplicate: async () => { await duplicate.promise; }, prepareManager: async () => { await prepare.promise; },
        awaitProjectCommitPermission: async () => { await permission.promise; }, abortPrepared: () => { state.abortCount++; return true; },
        commitProject: async (signal: AbortSignal) => { state.signal = signal; const proof = await project.promise;
            state.projectEvidence = "published"; return proof; }, observeProject: () => state.projectEvidence,
        commitManager: () => { state.managerCount++; if (state.failManager) throw new Error("private manager details");
            return frozen({ managerResultGeneration: 6, sourceKeyAssetId: sourceKey, sourceHash: digest,
                artifactKey: artifact, replaced: false }); }, activate: async () => await activation.promise
    });
    return Object.assign(state, { adapter, read, duplicate, prepare, permission, project, activation });
}
function input(taskId = "import.mesh", incarnation = 7): CandidateAssetImportTaskInput {
    return frozen({ projectId, projectRevision: 4, taskId, taskIncarnation: incarnation,
        importIntentId: "01890f72-7b2c-7cc8-98c4-dc0c0c073992", sourceGeneration: 2,
        recipeId: "asset.glb", recipeRevision: 1, managerGeneration: 5,
        projectAssetId: "01890f72-7b2c-7cc8-98c4-dc0c0c073993",
        projectCommandId: "01890f72-7b2c-7cc8-98c4-dc0c0c073994", targetAssetId: null,
        displayName: "Hero mesh", kind: "model", mime: "model/gltf-binary", declaredByteLength: 64 });
}
function fixture() { const h = harness(), broker = candidateCreateAssetImportTaskBroker(frozen([frozen({ taskId: "import.mesh", adapter: h.adapter })])),
    authority = candidateCreateAssetImportTaskAuthority(projectId, broker); candidateCreateAssetImportTask(authority, input());
    return { h, broker, authority }; }
async function phase(authority: ReturnType<typeof candidateCreateAssetImportTaskAuthority>, expected: string) {
    for (let index = 0; index < 20; index++) { const observation = candidateObserveAssetImportTask(authority, "import.mesh", 7);
        if (observation.phase === expected) return observation; await Promise.resolve(); }
    throw new Error(`phase ${expected} was not reached`);
}

test("success follows Project-before-manager publication and retains scalar receipts", async () => {
    const { h, authority } = fixture(), running = candidateRunAssetImportTask(authority, "import.mesh", 7);
    h.read.resolve(undefined); await phase(authority, "checking-duplicate"); h.duplicate.resolve(undefined); await phase(authority, "preparing-manager");
    h.prepare.resolve(undefined); await phase(authority, "prepared"); h.permission.resolve(undefined); await phase(authority, "committing-project");
    h.project.resolve(frozen({ projectResultRevision: 5, checkpointReceiptId: checkpoint, blobDigest: digest }));
    await phase(authority, "activating"); assert.equal(h.managerCount, 1); h.activation.resolve(frozen({ productCount: 3 }));
    const result = await running; assert.equal(result.phase, "succeeded"); assert.equal(result.projectPublication, "published");
    assert.equal(result.sourceKeyAssetId, sourceKey); const receipt = candidateReadAssetImportTaskReceipt(authority, result.receiptId!);
    assert.equal(receipt?.outcome, "succeeded"); assert.deepEqual(receipt?.limitations, ["DOES_NOT_ROLLBACK_PUBLISHED_ASSET"]);
    assert.equal("bytes" in (receipt as unknown as object), false);
});

test("prepared discard aborts the private candidate and proves no publication", async () => {
    const { h, authority } = fixture(), running = candidateRunAssetImportTask(authority, "import.mesh", 7);
    h.read.resolve(undefined); await phase(authority, "checking-duplicate"); h.duplicate.resolve(undefined); await phase(authority, "preparing-manager");
    h.prepare.resolve(undefined); await phase(authority, "prepared"); const preview = candidatePreviewAssetImportCancellation(authority, "import.mesh", 7);
    const requested = candidateCancelAssetImportTask(authority, preview); assert.equal(requested.cancellationRequested, true);
    h.permission.resolve(undefined); const result = await running; assert.equal(result.phase, "cancelled-before-publication");
    assert.equal(h.abortCount, 1); assert.equal(h.managerCount, 0); assert.equal(h.projectEvidence, "not-published");
});

test("cancellation racing Project commit requests abort and waits for nonpublication proof", async () => {
    const { h, authority } = fixture(), running = candidateRunAssetImportTask(authority, "import.mesh", 7);
    h.read.resolve(undefined); h.duplicate.resolve(undefined); h.prepare.resolve(undefined); h.permission.resolve(undefined);
    await phase(authority, "committing-project"); const preview = candidatePreviewAssetImportCancellation(authority, "import.mesh", 7);
    candidateCancelAssetImportTask(authority, preview); assert.equal(h.signal?.aborted, true);
    h.project.reject(new DOMException("cancelled", "AbortError")); const result = await running;
    assert.equal(result.phase, "cancelled-before-publication"); assert.equal(h.abortCount, 1);
});

test("Project publication winning the cancel race is never relabelled cancelled", async () => {
    const { h, authority } = fixture(), running = candidateRunAssetImportTask(authority, "import.mesh", 7);
    h.read.resolve(undefined); h.duplicate.resolve(undefined); h.prepare.resolve(undefined);
    h.permission.resolve(undefined); await phase(authority, "committing-project");
    candidateCancelAssetImportTask(authority, candidatePreviewAssetImportCancellation(authority, "import.mesh", 7));
    h.project.resolve(frozen({ projectResultRevision: 5, checkpointReceiptId: checkpoint, blobDigest: digest }));
    await phase(authority, "activating"); h.activation.resolve(frozen({ productCount: 1 })); const result = await running;
    assert.equal(result.phase, "succeeded"); assert.equal(result.cancellable, false);
});

test("manager and activation failures preserve the published Asset truth", async () => {
    const first = fixture(), runFirst = candidateRunAssetImportTask(first.authority, "import.mesh", 7);
    first.h.read.resolve(undefined); first.h.duplicate.resolve(undefined); first.h.prepare.resolve(undefined); first.h.permission.resolve(undefined);
    await phase(first.authority, "committing-project"); first.h.failManager = true;
    first.h.project.resolve(frozen({ projectResultRevision: 5, checkpointReceiptId: checkpoint, blobDigest: digest }));
    const managerFailure = await runFirst; assert.equal(managerFailure.phase, "published-manager-rebuild-required");
    assert.equal(managerFailure.projectPublication, "published"); assert.equal(managerFailure.managerPublication, "rebuild-required");
    const second = fixture(), runSecond = candidateRunAssetImportTask(second.authority, "import.mesh", 7);
    second.h.read.resolve(undefined); second.h.duplicate.resolve(undefined); second.h.prepare.resolve(undefined); second.h.permission.resolve(undefined);
    await phase(second.authority, "committing-project"); second.h.project.resolve(frozen({ projectResultRevision: 5,
        checkpointReceiptId: checkpoint, blobDigest: digest })); await phase(second.authority, "activating");
    second.h.activation.reject(new Error("private activation path C:\\secret")); const activationFailure = await runSecond;
    assert.equal(activationFailure.phase, "preparation-failed"); assert.equal(activationFailure.projectPublication, "published");
});

test("unknown Project outcome reconciles read-only to rebuild-required", async () => {
    const { h, authority } = fixture(), running = candidateRunAssetImportTask(authority, "import.mesh", 7);
    h.read.resolve(undefined); h.duplicate.resolve(undefined); h.prepare.resolve(undefined);
    h.permission.resolve(undefined); await phase(authority, "committing-project");
    h.projectEvidence = "unknown"; h.project.reject(new Error("socket closed")); const unknown = await running;
    assert.equal(unknown.phase, "unknown"); h.projectEvidence = "published";
    const reconciled = candidateReconcileAssetImportTask(authority, "import.mesh", 7, unknown.taskRevision);
    assert.equal(reconciled.phase, "published-manager-rebuild-required"); assert.equal(h.managerCount, 0);
});

test("stale cancellation preview is consumed without dispatch or optimistic mutation", async () => {
    const { h, authority } = fixture(), running = candidateRunAssetImportTask(authority, "import.mesh", 7);
    await phase(authority, "reading-source"); const preview = candidatePreviewAssetImportCancellation(authority, "import.mesh", 7);
    h.read.resolve(undefined); await phase(authority, "checking-duplicate"); const stale = candidateCancelAssetImportTask(authority, preview);
    assert.equal(stale.cancellationRequested, false); assert.throws(() => candidateCancelAssetImportTask(authority, preview), /consumed/u);
    h.duplicate.reject(new Error("stop test")); await running;
});

test("hostile public input fails without invoking accessors and task incarnation cannot replay", () => {
    const { authority } = fixture(); let invoked = false;
    const hostile = Object.freeze(Object.defineProperty({}, "projectId", { enumerable: true, get: () => { invoked = true; return projectId; } }));
    assert.throws(() => candidateCreateAssetImportTask(authority, hostile as never), /invalid/u); assert.equal(invoked, false);
    assert.throws(() => candidateCreateAssetImportTask(authority, frozen({ ...input("import.other", 7) })), /identity already/u);
    assert.throws(() => candidateCreateAssetImportTask(authority, frozen({ ...input("import.other", 8), displayName: "C:\\Users\\secret" })), /unsafe/u);
});

test("destroy releases coordinator references but never cancels private work", () => {
    const { h, broker, authority } = fixture(); candidateDestroyAssetImportTaskAuthority(authority);
    candidateDestroyAssetImportTaskAuthority(authority); assert.equal(authority.closed, true); assert.equal(h.abortCount, 0);
    candidateDestroyAssetImportTaskBroker(broker); assert.equal(broker.closed, true);
});
